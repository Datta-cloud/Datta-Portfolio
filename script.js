const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const svg = id => '<svg aria-hidden="true"><use href="#' + id + '"/></svg>';
const root = document.documentElement;
const theme = $('.theme');

function syncTheme() {
  const dark = root.dataset.theme === 'dark';
  theme.innerHTML = svg(dark ? 'sun' : 'moon');
  theme.setAttribute('aria-pressed', dark);
}
syncTheme();
theme.onclick = () => {
  root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  try { localStorage.setItem('dhTheme', root.dataset.theme); } catch {}
  syncTheme();
};

const menu = $('.menu');
function showMenu(open) {
  menu.setAttribute('aria-expanded', open);
  menu.innerHTML = svg(open ? 'x' : 'menu');
  $('#nav').classList.toggle('open', open);
}
menu.onclick = () => showMenu(menu.getAttribute('aria-expanded') === 'false');
document.addEventListener('click', event => {
  if (!menu.contains(event.target) && !event.composedPath().includes(menu)) showMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && $('#nav').classList.contains('open')) {
    showMenu(false);
    menu.focus();
  }
});

const sections = $$('#nav a, .tools a');
function highlight() {
  const current = sections.filter(a => $(a.hash).getBoundingClientRect().top < 155).pop();
  for (const link of sections) {
    if (link === current) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
}
window.addEventListener('scroll', highlight, { passive: true });
window.addEventListener('resize', highlight);
$('#year').textContent = new Date().getFullYear();

const projects = [
  {
    name: 'DocuMind AI', category: 'GenAI', art: 'docs',
    summary: 'Ask questions about a PDF and follow the page citations to check each answer.',
    stack: ['Python', 'LangChain', 'ChromaDB', 'Mistral', 'Gemini 2.5 Flash', 'Streamlit'],
    detail: 'I split uploaded PDFs into passages and indexed their Mistral embeddings in ChromaDB. The retriever balances relevance with variety so that similar passages don’t crowd out other useful context. Gemini uses the selected passages to answer, and the interface points back to the source pages.',
    repo: 'DocuMind-AI-RAG-', demo: 'https://ragchatbot7.streamlit.app/'
  },
  {
    name: 'Crop Recommendation', category: 'Machine learning', art: 'crop',
    summary: 'Rank three crops for a field using soil readings, climate data and a local 15-day forecast.',
    stack: ['FastAPI', 'Scikit-learn', 'Gemini', 'Open-Meteo', 'Pydantic', 'pytest'],
    detail: 'I trained a Random Forest on 2,200 samples across 22 crops. A second step checks whether the local forecast changes the order of the three candidates. If the forecast is unavailable or the AI suggests a crop outside the shortlist, the app keeps the original ranking. Sheti Mitra answers farming questions in Marathi and English.',
    repo: 'crop-recommendation-system', demo: 'https://crop-recommendation-system-js1c.onrender.com/'
  },
  {
    name: 'Mental Health Prediction', category: 'Machine learning', art: 'health',
    summary: 'Explore how survey responses and a configurable threshold affect a model’s prediction.',
    stack: ['Python', 'FastAPI', 'Pydantic', 'Pandas', 'Scikit-learn', 'Render'],
    detail: 'I built a questionnaire, validated its inputs with Pydantic and served a trained classifier through a FastAPI endpoint. Changing the threshold illustrates how the same score can produce different classifications. This is an educational machine learning demo and cannot diagnose a mental health condition.',
    repo: 'mental-health-prediction-system', demo: 'https://mental-health-prediction-system-1.onrender.com/'
  },
  {
    name: 'CampusGig AI', category: 'Web apps',
    summary: 'A freelance marketplace where students can describe a project, find help and track orders.',
    detail: 'I built separate workflows for students, freelancers and administrators. The platform includes an AI assistant for clarifying project requirements, file uploads, order tracking and referrals.',
    stack: ['React', 'FastAPI', 'PostgreSQL', 'Supabase', 'Gemini'],
    repo: 'campusgig', demo: 'https://campusgig-ai.vercel.app/'
  },
  {
    name: 'PayRecon AI', category: 'GenAI',
    summary: 'Compare payments with bank settlements to flag duplicates, missing refunds and rounding differences.',
    detail: 'The matching rules check records from two CSV files using a configurable rounding tolerance and settlement window. Gemini explains discrepancies, with template explanations available if the AI service fails.',
    stack: ['Python', 'Streamlit', 'Gemini'], repo: 'PayRecon-AI', demo: 'https://payreco-ai.streamlit.app/'
  },
  {
    name: 'AI Résumé Analyzer', category: 'GenAI',
    summary: 'Compare a résumé with a job description to find matching skills and gaps.',
    detail: 'The app reads PDF and DOCX files, extracts skills and calculates a match score. It then asks a language model for suggested edits. The score is an estimate for the applicant, independent of any employer’s screening system.',
    stack: ['Python', 'spaCy', 'Groq', 'Streamlit'], repo: 'resume-analyzer', demo: 'https://resume-checker-07.streamlit.app/'
  },
  {
    name: 'SmartTube AI', category: 'GenAI',
    summary: 'Turn a YouTube lesson into study notes, flashcards and a quiz.',
    detail: 'The study tool processes a video transcript and generates revision material. Students can download notes, answer timed questions and ask follow-up questions about the lesson.',
    stack: ['Python', 'Gemini', 'Streamlit'], repo: 'SmartTube-AI', demo: 'https://smart-tube.streamlit.app/'
  },
  {
    name: 'Sentiment Analysis', category: 'Web apps',
    summary: 'Classify text as positive, neutral or negative with a keyword-based approach.',
    detail: 'The app normalizes input text and applies keyword rules. It shows the predicted sentiment alongside a score. This simple approach also makes it easy to see where keyword matching misses context.',
    stack: ['Next.js', 'NLP', 'Tailwind CSS'], repo: 'sentiment-analysis', demo: 'https://sentiment-analysis-datta.vercel.app/'
  },
  {
    name: 'Steganography Studio', category: 'Web apps',
    summary: 'A media processing project that embeds and retrieves text in images and audio.',
    detail: 'I built a Flask interface for encoding and decoding messages in media files. The project explores how small changes to image pixels and audio samples affect the resulting files.',
    stack: ['Python', 'Flask', 'Pillow'], repo: 'steganography-studio', demo: 'https://steganography-studio.onrender.com/'
  },
  {
    name: 'Gemini Chatbot', category: 'GenAI',
    summary: 'A lightweight chat interface for asking Gemini questions in the browser.',
    detail: 'This project connects a Streamlit chat interface to the Gemini API. I used it to explore model requests and the steps involved in deploying a Python application to Streamlit Cloud.',
    stack: ['Python', 'Streamlit', 'Gemini'], repo: 'LLM-Gemini-Chatbot', demo: 'https://llm-gemini-chatbot.streamlit.app/'
  }
];

const tags = items => items.map(t => '<span>' + t + '</span>').join('');
const links = p => `
  <a href="${p.demo}" target="_blank" rel="noopener" aria-label="Open ${p.name} demo">Open demo ${svg('external')}</a>
  <a href="https://github.com/Datta-cloud/${p.repo}" target="_blank" rel="noopener" aria-label="${p.name} on GitHub">${svg('gh')} GitHub</a>`;

function card(p, index) {
  return `<article class="glass card">
    ${p.art ? `<img class="cover" src="assets/${p.art}.svg" alt="" width="420" height="228">` : ''}
    <div class="info">
      <h3><button data-id="${index}" aria-haspopup="dialog">${p.name} ${svg('arrow')}</button></h3>
      <p>${p.summary}</p>
      <div class="tags">${tags(p.stack.slice(0,3))}</div>
      <div class="links">${links(p)}</div>
    </div>
  </article>`;
}
const dialog = $('dialog');
function showDetails(p) {
  $('.details').innerHTML = `<small>${p.category}</small><h2 id="project-title">${p.name}</h2><p>${p.detail}</p>
    <div class="tags">${tags(p.stack)}</div><div class="links">${links(p)}</div>`;
  dialog.showModal();
  dialog.scrollTop = 0;
}
$('.close').onclick = () => dialog.close();
dialog.onclick = event => { if (event.target === dialog) dialog.close(); };
$('#projects').onclick = event => {
  const button = event.target.closest('[data-id]');
  if (button) showDetails(projects[button.dataset.id]);
};
const expand = $('.all');
const search = $('input[type=search]');
const groups = ['All', ...new Set(projects.map(p => p.category))];
let category = 'All';
function filter() {
  const query = search.value.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const results = projects.filter(p => (category === 'All' || category === p.category) &&
    [p.name, ...p.stack, p.category, p.summary, p.detail].join(' ').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(query));
  $('#archive').innerHTML = results.map(p => card(p, projects.indexOf(p))).join('');
  $('.empty').hidden = !!results.length;
  for (const b of $$('.categories button')) b.setAttribute('aria-pressed', b.textContent === category);
}
$('.categories').innerHTML = groups.map(group => '<button>' + group + '</button>').join('');
$('.categories').onclick = event => {
  if (event.target.matches('button')) { category = event.target.textContent; filter(); }
};
search.oninput = filter;
$('#featured').innerHTML = projects.slice(0, 3).map(card).join('');
expand.onclick = () => {
  const open = $('#extra').hidden;
  $('#extra').hidden = !open;
  $('#featured').hidden = open;
  expand.setAttribute('aria-expanded', open);
  expand.innerHTML = (open ? 'Show featured ' : 'View all projects ') + svg('arrow');
  $('#projects h2').innerHTML = (open ? 'All projects' : 'Selected projects') + '<span>.</span>';
  if (open) { category = 'All'; search.value = ''; filter(); }
};
highlight();
