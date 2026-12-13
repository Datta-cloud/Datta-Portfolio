const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const svg = id => '<svg aria-hidden="true"><use href="#' + id + '"/></svg>';
const root = document.documentElement;
const themes = $('.themes');
const themeColours = { dark: '#051840', light: '#d3eeff', mono: '#090909' };
function applyTheme(choice) {
  root.dataset.theme = choice;
  themes.querySelector('input[value="' + choice + '"]').checked = true;
  $('meta[name=theme-color]').content = themeColours[choice];
}
applyTheme(root.dataset.theme || 'dark');
themes.addEventListener('change', event => {
  const choice = event.target.value;
  applyTheme(choice);
  try { localStorage.setItem('dhTheme', choice); } catch {}
});
window.addEventListener('storage', event => {
  if (event.key === 'dhTheme') {
    applyTheme(Object.hasOwn(themeColours, event.newValue) ? event.newValue : 'dark');
  }
});

const menu = $('.menu');
const nav = $('#nav');
function showMenu(open) {
  menu.setAttribute('aria-expanded', open);
  menu.innerHTML = svg(open ? 'x' : 'menu');
  nav.classList.toggle('open', open);
}
menu.onclick = () => showMenu(!nav.classList.contains('open'));
document.addEventListener('click', event => {
  if (nav.classList.contains('open') && !event.composedPath().includes(menu)) showMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && nav.classList.contains('open')) {
    showMenu(false);
    menu.focus();
  }
});
document.addEventListener('focusin', event => {
  if (nav.classList.contains('open') && !event.target.closest('header')) showMenu(false);
});
const sections = $$('#nav a, .tools a').map(link => [link, $(link.hash)]);
const header = $('header');
let active, pending;
function highlight() {
  pending = false;
  header.classList.toggle('scrolled', scrollY > 46);
  const current = innerHeight + scrollY >= root.scrollHeight - 4
    ? sections.at(-1)[0]
    : sections.filter(([,section]) => section.getBoundingClientRect().top < 160).pop()?.[0];
  if (current !== active) {
    active?.removeAttribute('aria-current');
    active = current;
    active?.setAttribute('aria-current', 'location');
  }
}
window.addEventListener('scroll', () => {
  if (!pending) requestAnimationFrame(highlight);
  pending = true;
}, {passive:true});
window.addEventListener('resize', highlight);
const time = new Intl.DateTimeFormat('en-IN', {timeZone:'Asia/Kolkata', hour:'numeric', minute:'2-digit'});
function now() {
  const date = new Date();
  $('time').textContent = time.format(date) + ' IST';
  $('time').dateTime = date.toISOString();
  $('#year').textContent = date.getFullYear();
}
now();
setInterval(now, 30000);

const projects = [
  {
    name: 'DocuMind AI', category: 'GenAI', art: 0,
    summary: 'Ask a question about a PDF, then follow the page citations to verify the answer.',
    stack: ['Python', 'LangChain', 'ChromaDB', 'Mistral', 'Gemini 2.5 Flash', 'Streamlit'],
    detail: 'I split uploaded PDFs into passages and indexed their Mistral embeddings in ChromaDB. The retriever balances relevance with variety so that similar passages don’t crowd out other useful context. Gemini uses the selected passages to answer, and the interface points back to the source pages.',
    repo: 'DocuMind-AI-RAG-', demo: 'https://ragchatbot7.streamlit.app/'
  },
  {
    name: 'Crop Recommendation', category: 'ML', art: 50,
    summary: 'Compare three crop choices using soil data, climate readings and a local 15-day forecast.',
    stack: ['FastAPI', 'Scikit-learn', 'Gemini', 'Open-Meteo', 'Pydantic', 'pytest'],
    detail: 'I trained a Random Forest on 2,200 samples across 22 crops. A second step checks whether the local forecast changes the order of the three candidates. If the forecast is unavailable or the AI suggests a crop outside the shortlist, the app keeps the original ranking. Sheti Mitra answers farming questions in Marathi and English.',
    repo: 'crop-recommendation-system', demo: 'https://crop-recommendation-system-js1c.onrender.com/'
  },
  {
    name: 'Mental Health Prediction', category: 'ML', icon: 'heart', hue: 339,
    summary: 'Explore how a classifier responds to survey answers and threshold changes.',
    stack: ['Python', 'FastAPI', 'Pydantic', 'Pandas', 'Scikit-learn', 'Render'],
    detail: 'I built a questionnaire, validated its inputs with Pydantic and served a trained classifier through a FastAPI endpoint. Changing the threshold illustrates how the same score can produce different classifications. This is an educational machine learning demo and cannot diagnose a mental health condition.',
    repo: 'mental-health-prediction-system', demo: 'https://mental-health-prediction-system-1.onrender.com/'
  },
  {
    name: 'CampusGig AI', category: 'Web apps', art: 100,
    summary: 'Students can define a project, discuss it with a mentor and track milestones in one workspace.',
    detail: 'I built a React workspace with separate student and administrator views. An AI assistant turns a rough idea into a clearer scope. The FastAPI backend tracks orders and file uploads, and a direct chat keeps the conversation alongside the project.',
    stack: ['React', 'FastAPI', 'TypeScript', 'PostgreSQL', 'Gemini'],
    repo: 'campusgig', demo: 'https://campusgig-ai.vercel.app/'
  },
  {
    name: 'PayRecon AI', category: 'GenAI',
    summary: 'Check payments against bank statements for duplicates and missing refunds.',
    detail: 'The matching rules check records from two CSV files using a configurable rounding tolerance and settlement window. Gemini explains discrepancies, with template explanations available if the AI service fails.',
    stack: ['Python', 'Streamlit', 'Gemini'], icon: 'money', hue: 156, repo: 'PayRecon-AI', demo: 'https://payreco-ai.streamlit.app/'
  },
  {
    name: 'AI Résumé Analyzer', category: 'GenAI',
    summary: 'Compare a résumé with a job description to find matching skills and gaps.',
    detail: 'The app reads PDF and DOCX files, extracts skills and calculates a match score. It then asks a language model for suggested edits. The score is an estimate for the applicant, independent of any employer’s screening system.',
    stack: ['Python', 'spaCy', 'Groq', 'Streamlit'], icon: 'doc', hue: 213, repo: 'resume-analyzer', demo: 'https://resume-checker-07.streamlit.app/'
  },
  {
    name: 'SmartTube AI', category: 'GenAI',
    summary: 'Turn a YouTube lesson into study notes, flashcards and a quiz.',
    detail: 'The study tool processes a video transcript and generates revision material. Students can download notes, answer timed questions and ask follow-up questions about the lesson.',
    stack: ['Python', 'Gemini', 'Streamlit'], icon: 'tube', hue: 355, repo: 'SmartTube-AI', demo: 'https://smart-tube.streamlit.app/'
  },
  {
    name: 'Sentiment Analysis', category: 'Web apps',
    summary: 'Classify text as positive, neutral or negative with a keyword-based approach.',
    detail: 'The app normalizes input text and applies keyword rules. It shows the predicted sentiment alongside a score. This simple approach also makes it easy to see where keyword matching misses context.',
    stack: ['Next.js', 'NLP', 'Tailwind CSS'], icon: 'sentiment', hue: 28, repo: 'sentiment-analysis', demo: 'https://sentiment-analysis-datta.vercel.app/'
  },
  {
    name: 'Steganography Studio', category: 'Web apps',
    summary: 'Embed and retrieve text in images and audio files.',
    detail: 'I built a Flask interface for encoding and decoding messages in media files. The project explores how small changes to image pixels and audio samples affect the resulting files.',
    stack: ['Python', 'Flask', 'Pillow'], icon: 'pic', hue: 256, repo: 'steganography-studio', demo: 'https://steganography-studio.onrender.com/'
  },
  {
    name: 'Gemini Chatbot', category: 'GenAI',
    summary: 'Chat with Gemini in a lightweight Streamlit app.',
    detail: 'This project connects a Streamlit chat interface to the Gemini API. I used it to explore model requests and the steps involved in deploying a Python application to Streamlit Cloud.',
    stack: ['Python', 'Streamlit', 'Gemini'], icon: 'chat', hue: 193, repo: 'LLM-Gemini-Chatbot', demo: 'https://llm-gemini-chatbot.streamlit.app/'
  },
  {
    name: 'Personal Portfolio', category: 'Web apps', icon: 'drop', hue: 221,
    summary: 'The site you’re on, with liquid glass controls and a searchable project collection.',
    detail: 'I built this site with HTML, CSS and JavaScript. Individual projects have links you can share directly. The site adapts to different screen sizes and honors reduced motion preferences. GitHub updates deploy through Vercel.',
    stack: ['HTML', 'CSS', 'JavaScript', 'Canvas', 'Vercel'], repo: 'Datta-Portfolio', demo: '#home'
  }
];

const tags = items => items.map(t => '<span>' + t + '</span>').join('');
const links = p => `
  <a href="${p.demo}" ${p.demo === '#home' ? '' : 'target="_blank" rel="noopener"'} aria-label="Open ${p.name}">${p.demo === '#home' ? 'Back to home' : 'Open demo'} ${svg('external')}</a>
  <a href="https://github.com/Datta-cloud/${p.repo}" target="_blank" rel="noopener" aria-label="${p.name} on GitHub">${svg('gh')} GitHub</a>`;
const artwork = p => `<div class="art" style="--position:${p.art}%" aria-hidden="true"></div>`;
function card(p) {
  const title = `<h3><a href="#project/${p.repo}" aria-haspopup="dialog">${p.name} ${svg('arrow')}</a></h3>`;
  if (p.art !== undefined) {
    return `<article class="glass card">${artwork(p)}
      <div class="info">${title}<p>${p.summary}</p>
        <div class="tags">${tags(p.stack.slice(0,3))}</div>
        <div class="links">${links(p)}</div>
      </div>
    </article>`;
  }
  return `<article class="glass card row">
    <span class="tile" style="--hue:${p.hue}">${svg(p.icon)}</span>
    <div>${title}<p>${p.summary}</p></div>
  </article>`;
}

const search = $('input[type=search]');
const filters = $('.categories');
let category = 'All';
const normalize = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const groups = ['All', ...new Set(projects.map(p => p.category))];
filters.innerHTML = groups.map(g => {
  const label = g === 'All' ? 'All (' + projects.length + ')' : g;
  return `<button data-group="${g}" aria-label="${g === 'ML' ? 'Machine learning' : label}">${label}</button>`;
}).join('');
function filter() {
  const query = normalize(search.value.trim());
  const results = projects.filter(p => (category === 'All' || category === p.category) &&
    normalize([p.name, p.repo, ...p.stack, p.category, p.category === 'ML' ? 'Machine learning' : '', p.summary].join(' ')).includes(query));
  $('#featured').innerHTML = results.filter(p => p.art !== undefined).map(card).join('');
  $('#archive').innerHTML = results.filter(p => p.art === undefined).map(card).join('');
  $('.empty').hidden = results.length > 0;
  $('#results').textContent = results.length + (results.length === 1 ? ' project' : ' projects');
  for (const button of $$('button',filters)) button.setAttribute('aria-pressed', button.dataset.group === category);
}
filters.onclick = event => {
  if (event.target.dataset.group) {
    category = event.target.dataset.group;
    filter();
  }
};
$('.empty button').onclick = () => {
  category = 'All';
  search.value = '';
  filter();
  search.focus();
};
search.oninput = filter;
filter();

// Project fragments also work when a recruiter follows a shared link.
const dialog = $('dialog');
let returnURL;
function openProject() {
  const p = projects.find(project => location.hash === '#project/' + project.repo);
  if (!p) {
    if (dialog.open) dialog.close();
    return;
  }
  if (!returnURL) returnURL = '#projects';
  $('.details').innerHTML = `
    ${p.art !== undefined ? artwork(p) : ''}
    <small>${p.category === 'ML' ? 'Machine learning' : p.category}</small>
    <h2 id="project-title">${p.name}</h2>
    <p>${p.detail}</p>
    <div class="tags">${tags(p.stack)}</div>
    <div class="links">${links(p)}</div>
    <button class="glass share" aria-live="polite">${svg('share')} Copy project link</button>`;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  const copy = $('.share');
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      copy.innerHTML = svg('check') + ' Link copied';
      setTimeout(() => { copy.innerHTML = svg('share') + ' Copy project link'; }, 2500);
    } catch {
      const input = document.createElement('input');
      input.readOnly = true;
      input.value = location.href;
      input.setAttribute('aria-label','Project link');
      copy.replaceWith(input);
      input.select();
    }
  };
}
document.addEventListener('click', event => {
  const target = event.target.closest('a[href^="#project/"]');
  if (target && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
    event.preventDefault();
    returnURL = location.href;
    history.pushState({project:true},'',target.hash);
    openProject();
  }
});
dialog.onclose = () => {
  if (location.hash.startsWith('#project/')) {
    if (history.state?.project && returnURL && returnURL !== '#projects') history.back();
    else location.replace('#projects');
  }
  returnURL = null;
};
$('.close').onclick = () => dialog.close();
dialog.onclick = event => { if (event.target === dialog) dialog.close(); };
window.addEventListener('hashchange', openProject);
openProject();
highlight();

const messageForm = $('#message-form');
messageForm.addEventListener('submit', async event => {
  event.preventDefault();
  const button = $('button', messageForm);
  if (button.disabled) return;
  const feedback = $('.feedback', messageForm);
  const values = Object.fromEntries(new FormData(messageForm));
  if (!values.name.trim() || !values.message.trim()) {
    feedback.textContent = 'Enter your name and message.';
    return;
  }
  feedback.textContent = '';
  button.disabled = true;
  $('span', button).textContent = 'Sending…';
  const fields = $$('input,textarea', messageForm);
  fields.forEach(field => field.readOnly = true);
  try {
    const response = await fetch(messageForm.action, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(values), signal: AbortSignal.timeout(20000)
    });
    const result = await response.json();
    if (response.status === 201 && result.saved) {
      messageForm.reset();
      feedback.textContent = 'Message sent. Thanks for reaching out!';
    } else {
      feedback.textContent = result.error || 'Please try again or contact me on LinkedIn.';
    }
  } catch {
    feedback.textContent = 'Delivery couldn’t be confirmed. Please try again or contact me on LinkedIn.';
  } finally {
    fields.forEach(field => field.readOnly = false);
    button.disabled = false;
    $('span', button).textContent = 'Send message';
  }
});
