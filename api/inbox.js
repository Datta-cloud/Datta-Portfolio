import { get, list } from '@vercel/blob';
import { createHmac, timingSafeEqual } from 'node:crypto';

const cookieName = '__Host-portfolio-inbox';
const duration = 60 * 60 * 12;
const cookieSettings = '; HttpOnly; Secure; SameSite=Strict; Path=/';
const sign = data => createHmac('sha256', process.env.PORTFOLIO_INBOX_PASSWORD).update(data).digest('hex');
const equal = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

function hasSession(req) {
  const cookies = (req.headers.cookie || '').split(';').map(item => item.trim());
  const value = cookies.find(item => item.startsWith(cookieName + '='))?.slice(cookieName.length + 1) || '';
  if (!/^\d{13}\.[a-f0-9]{64}$/.test(value)) return false;
  const [expiry, signature] = value.split('.');
  return Number(expiry) > Date.now() && equal(signature, sign('session:' + expiry));
}

export default async function inbox(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Vary', 'Cookie');
  if (!process.env.PORTFOLIO_INBOX_PASSWORD) return res.status(503).end();
  if (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin') return res.status(403).end();
  if (req.method === 'POST') {
    if (!req.headers['content-type']?.startsWith('application/json')) return res.status(415).end();
    if (req.body?.action === 'logout') {
      res.setHeader('Set-Cookie', cookieName + '=; Max-Age=0' + cookieSettings);
      return res.status(204).end();
    }
    const pwd = req.body?.password;
    if (typeof pwd !== 'string' || pwd.length > 256 ||
        !equal(sign('check:' + pwd), sign('check:' + process.env.PORTFOLIO_INBOX_PASSWORD))) {
      return res.status(401).end();
    }
    const expiry = String(Date.now() + duration * 1000);
    const token = expiry + '.' + sign('session:' + expiry);
    res.setHeader('Set-Cookie', cookieName + '=' + token + '; Max-Age=' + duration + cookieSettings);
    return res.status(204).end();
  }
  if (req.method !== 'GET') return res.status(405).end();
  if (!hasSession(req)) return res.status(401).end();

  try {
    const cursor = new URL(req.url, 'https://localhost').searchParams.get('cursor') || undefined;
    const page = await list({ prefix: 'messages/', limit: 10, cursor });
    const entries = await Promise.all(page.blobs.map(async item => {
      const result = await get(item.pathname, { access: 'private' });
      if (!result?.stream) throw new Error('Unavailable entry');
      const { name, email, message, received } = await new Response(result.stream).json();
      return { name, email, message, received };
    }));
    return res.status(200).json({ entries, next: page.hasMore ? page.cursor : null });
  } catch {
    return res.status(503).json({ error: 'Could not load your messages.' });
  }
}
