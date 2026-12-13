import { put } from '@vercel/blob';
import { randomUUID } from 'node:crypto';

// Short-lived per-instance burst control. No network address is stored with a message.
const bursts = new Map();
function limited(req) {
  const now = Date.now();
  const source = req.headers['x-real-ip'] || req.socket?.remoteAddress || 'local';
  for (const [key, value] of bursts) if (value.until < now) bursts.delete(key);
  const bucket = bursts.get(source) || { until: now + 60000, count: 0 };
  if (bursts.size > 5000 || bucket.count >= 4) return true;
  bucket.count++;
  bursts.set(source, bucket);
  return false;
}
const clean = value => typeof value === 'string' ? value.trim() : '';

export default async function contact(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).end();
  }
  if (!req.headers['content-type']?.startsWith('application/json')) return res.status(415).end();
  if (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin') return res.status(403).end();
  if (Number(req.headers['content-length']) > 12000) return res.status(413).end();
  if (limited(req)) return res.status(429).json({ error: 'Please wait a minute before trying again.' });

  const body = req.body || {};
  const name = clean(body.name);
  const email = clean(body.email);
  const message = clean(body.message);
  if (body.website || !name || name.length > 80 || /[\r\n\0]/.test(name) ||
      !message || message.length > 2500 || message.includes('\0') ||
      email.length > 254 || !/^[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Z0-9-]+(?:\.[A-Z0-9-]+)+$/i.test(email)) {
    return res.status(400).json({ error: 'Enter your name, a valid email and a message.' });
  }

  try {
    const now = Date.now();
    // A descending time key sorts the newest messages first without exposing identities.
    const key = 'messages/' + (9999999999999 - now) + '-' + randomUUID() + '.json';
    await put(key, JSON.stringify({ name, email, message, received: new Date(now).toISOString() }), {
      access: 'private', contentType: 'application/json', addRandomSuffix: false
    });
    return res.status(201).json({ saved: true });
  } catch {
    return res.status(503).json({ error: 'I couldn’t save your message. Please try again or reach me on LinkedIn.' });
  }
}
