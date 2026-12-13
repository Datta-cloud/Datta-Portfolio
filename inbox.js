const $ = selector => document.querySelector(selector);
const login = $('form'), panel = $('section'), mail = $('.mail-list');
const notice = $('#notice'), older = $('#older'), logout = $('#logout');
const displayTime = new Intl.DateTimeFormat('en-IN',{
  dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kolkata'
});
let next, generation = 0;
try {
  const theme = localStorage.getItem('dhTheme');
  if (['light','mono'].includes(theme)) document.documentElement.dataset.theme = theme;
} catch {}

function element(tag,text) {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}
function showEntry(entry) {
  const card = document.createElement('article');
  card.className = 'glass';
  const time = element('time',displayTime.format(new Date(entry.received)) + ' IST');
  const reply = element('a','Reply by email ↗');
  reply.className = 'text-link';
  reply.href = 'mailto:' + encodeURIComponent(entry.email).replace('%40','@') + '?subject=Re%3A%20Portfolio%20message';
  card.append(time,element('h2',entry.name),element('span',entry.email),element('p',entry.message),reply);
  mail.append(card);
}
function signInForm() {
  generation++;
  mail.replaceChildren();
  panel.hidden = logout.hidden = true;
  login.hidden = false;
  notice.textContent = '';
  login.reset();
  $('.sign-in .feedback').textContent = '';
}
async function load(append=false) {
  const request = ++generation;
  $('#refresh').disabled = older.disabled = true;
  notice.textContent = 'Loading messages…';
  try {
    const url = append && next ? '/api/inbox?cursor=' + encodeURIComponent(next) : '/api/inbox';
    const response = await fetch(url, { cache: 'no-store' });
    if (request !== generation) return;
    if (response.status === 401) return signInForm();
    if (!response.ok) throw new Error();
    const data = await response.json();
    if (request !== generation) return;
    panel.hidden = logout.hidden = false;
    login.hidden = true;
    if (!append) mail.replaceChildren();
    data.entries.forEach(showEntry);
    if (!mail.childElementCount) {
      const empty = document.createElement('div');
      empty.className = 'empty-state glass';
      empty.append(element('h2','No messages yet'),element('p','Visitors’ messages will appear here.'));
      mail.append(empty);
    }
    next = data.next;
    older.hidden = !next;
    notice.textContent = '';
  } catch {
    notice.textContent = 'Couldn’t load the inbox. Refresh this page to try again.';
  } finally {
    $('#refresh').disabled = older.disabled = false;
  }
}
const send = body => fetch('/api/inbox',{
  method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)
});
login.onsubmit = async event => {
  event.preventDefault();
  const button = $('form button'), feedback = $('.sign-in .feedback');
  button.disabled = true;
  feedback.textContent = 'Signing in…';
  try {
    const response = await send({password:login.elements.password.value});
    if (response.status === 401) { feedback.textContent = 'Incorrect password.'; return; }
    if (!response.ok) throw new Error();
    login.reset();
    feedback.textContent = '';
    await load();
  } catch { feedback.textContent = 'Sign-in unavailable. Please try again.'; }
  finally { button.disabled = false; }
};
logout.onclick = async () => {
  logout.disabled = true;
  try {
    if (!(await send({action:'logout'})).ok) throw new Error();
    signInForm();
  } catch { notice.textContent = 'Sign-out failed. Try again before leaving this device.'; }
  finally { logout.disabled = false; }
};
$('#refresh').onclick = () => load();
older.onclick = () => load(true);
window.addEventListener('pagehide', () => { mail.replaceChildren(); login.reset(); });
window.addEventListener('pageshow', event => { if (event.persisted) load(); });
load();
