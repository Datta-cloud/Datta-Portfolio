const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const svg = id => '<svg aria-hidden="true"><use href="#' + id + '"/></svg>';
const root = document.documentElement;
let world = null;
let current = null;
let drawerSuppressed = false;
let initialRouteDone = false;

// ═══════════ THEME MANAGEMENT ═══════════
const themes = $('.themes');
const themeColours = { dark: '#1a0b2e', light: '#f5e7da', mono: '#0e0e0e' };
function applyTheme(choice) {
  const valid = Object.hasOwn(themeColours, choice) ? choice : 'dark';
  root.dataset.theme = valid;
  const radio = themes?.querySelector('input[value="' + valid + '"]');
  if (radio) radio.checked = true;
  const meta = $('meta[name=theme-color]');
  if (meta) meta.content = themeColours[valid];
}
applyTheme(root.dataset.theme || 'dark');
themes?.addEventListener('change', event => {
  const choice = event.target.value;
  applyTheme(choice);
  try { localStorage.setItem('dhTheme', choice); } catch {}
});
window.addEventListener('storage', event => {
  if (event.key === 'dhTheme') {
    applyTheme(event.newValue || 'dark');
  }
});

// ═══════════ LIVE TIME ═══════════
const timeFmt = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' });
function updateClock() {
  const date = new Date();
  const timeEl = $('time');
  if (timeEl) {
    timeEl.textContent = timeFmt.format(date) + ' IST';
    timeEl.dateTime = date.toISOString();
  }
  const yearEl = $('#year');
  if (yearEl) yearEl.textContent = date.getFullYear();
}
updateClock();
setInterval(updateClock, 30000);

// ═══════════ 12 GITHUB PROJECTS DATA ═══════════
const projects = [
  {
    name: 'DocuMind AI', category: 'GenAI', art: 0,
    summary: 'Ask a question about a PDF, then follow the page citations to verify the answer.',
    stack: ['Python', 'LangChain', 'ChromaDB', 'Mistral', 'Gemini 2.5 Flash', 'Streamlit'],
    detail: 'I split uploaded PDFs into passages and indexed their Mistral embeddings in ChromaDB. The MMR retriever balances relevance with diversity so similar passages do not crowd out useful context. Gemini 2.5 Flash synthesizes grounded answers with explicit page and chunk citations.',
    repo: 'DocuMind-AI-RAG-', demo: 'https://ragchatbot7.streamlit.app/'
  },
  {
    name: 'Crop Recommendation', category: 'ML', art: 50,
    summary: 'Compare three crop choices using soil data, climate readings and a local 15-day forecast.',
    stack: ['FastAPI', 'Scikit-learn', 'Gemini', 'Open-Meteo', 'Pydantic', 'pytest'],
    detail: 'Trained a Random Forest classifier on 2,200 soil and climate samples across 22 crops (99.32% accuracy). A second step cross-checks live 15-day Open-Meteo forecasts with LangChain + Gemini, plus Sheti Mitra — a bilingual (English & Marathi) farming assistant backed by 16 automated pytest checks.',
    repo: 'crop-recommendation-system', demo: 'https://crop-recommendation-system-js1c.onrender.com/'
  },
  {
    name: 'CampusGig AI', category: 'Web apps', art: 100,
    summary: 'Students can define a project, discuss it with a mentor and track milestones in one workspace.',
    detail: 'Built a full-stack React + TypeScript workspace with separate student and admin dashboards, an AI scope refiner powered by Gemini, FastAPI + PostgreSQL backend for milestone tracking, and real-time 1-on-1 direct messaging.',
    stack: ['React', 'FastAPI', 'TypeScript', 'PostgreSQL', 'Gemini'],
    repo: 'campusgig', demo: 'https://frontend-delta-ashy-82.vercel.app'
  },
  {
    name: 'CropWise MERN', category: 'Web apps', icon: 'layers', hue: 150,
    summary: 'Get three crop suggestions from seven readings and revisit past recommendations.',
    detail: 'Adapted my Python crop advisor to run in Node.js matching the Python Random Forest model rankings and confidence scores across all 440 test rows. Express validates inputs and MongoDB persists recommendation history for React.',
    stack: ['MongoDB', 'Express', 'React', 'Node.js', 'Random Forest', 'MERN'],
    repo: 'cropwise-mern', demo: 'https://github.com/Datta-cloud/cropwise-mern#demo', demoName: 'View screenshots'
  },
  {
    name: 'Mental Health Prediction', category: 'ML', icon: 'heart', hue: 339,
    summary: 'Explore how a classifier responds to survey answers and threshold changes.',
    stack: ['Python', 'FastAPI', 'Pydantic', 'Pandas', 'Scikit-learn', 'Render'],
    detail: 'Built a questionnaire, validated inputs with Pydantic, and served a trained classifier via FastAPI. Adjusting the decision threshold demonstrates how identical probabilities produce different classifications in real time.',
    repo: 'mental-health-prediction-system', demo: 'https://mental-health-prediction-system-1.onrender.com/'
  },
  {
    name: 'PayRecon AI', category: 'GenAI',
    summary: 'Check payments against bank statements for duplicates, rounding gaps and missing refunds.',
    detail: 'Deterministic matching rules reconcile payment gateway logs against bank settlement CSVs with configurable rounding tolerance and settlement windows, while Gemini generates clear audit explanations with offline template fallbacks.',
    stack: ['Python', 'Streamlit', 'Gemini', 'Pandas'], icon: 'money', hue: 156, repo: 'PayRecon-AI', demo: 'https://payreco-ai.streamlit.app/'
  },
  {
    name: 'AI Résumé Analyzer', category: 'GenAI',
    summary: 'Compare a résumé with a job description to find matching skills and ATS gaps.',
    detail: 'Parses PDF and DOCX résumés with PyMuPDF and spaCy NLP, extracts skills, computes match percentages against job descriptions, and queries Groq LLaMA 3.1 for targeted improvement suggestions.',
    stack: ['Python', 'spaCy', 'Groq', 'LLaMA 3.1', 'Streamlit'], icon: 'doc', hue: 213, repo: 'resume-analyzer', demo: 'https://resume-checker-07.streamlit.app/'
  },
  {
    name: 'SmartTube AI', category: 'GenAI',
    summary: 'Turn any YouTube lecture into structured study notes, flashcards and a quiz.',
    detail: 'Processes video transcripts via YouTube API and transforms long lectures into clean textbook notes, flashcards, MCQ quizzes, and interactive Q&A using Google Gemini.',
    stack: ['Python', 'Gemini', 'Streamlit', 'YouTube API'], icon: 'tube', hue: 355, repo: 'SmartTube-AI', demo: 'https://smart-tube.streamlit.app/'
  },
  {
    name: 'Sentiment Analysis', category: 'Web apps',
    summary: 'Classify text as positive, neutral or negative with confidence metrics.',
    detail: 'Full-stack Next.js and Tailwind application that normalizes input text, performs keyword NLP scoring, and renders live sentiment predictions alongside confidence readouts.',
    stack: ['Next.js', 'TypeScript', 'NLP', 'Tailwind CSS'], icon: 'sentiment', hue: 28, repo: 'sentiment-analysis', demo: 'https://sentiment-analysis-datta.vercel.app/'
  },
  {
    name: 'Steganography Studio', category: 'Web apps',
    summary: 'Embed and retrieve secret messages inside images and WAV audio files.',
    detail: 'Flask web interface implementing Least Significant Bit (LSB) steganography across PNG images and WAV audio streams with QR code output for decoded payloads.',
    stack: ['Python', 'Flask', 'Pillow', 'LSB'], icon: 'pic', hue: 256, repo: 'steganography-studio', demo: 'https://steganography-studio.onrender.com/'
  },
  {
    name: 'Gemini Chatbot', category: 'GenAI',
    summary: 'Conversational AI assistant powered by Google Gemini in Streamlit.',
    detail: 'Clean Streamlit conversational interface wired to the Google Gemini API with streaming responses and secure secret management.',
    stack: ['Python', 'Streamlit', 'Gemini'], icon: 'chat', hue: 193, repo: 'LLM-Gemini-Chatbot', demo: 'https://llm-gemini-chatbot.streamlit.app/'
  },
  {
    name: 'Personal Portfolio', category: 'Web apps', icon: 'drop', hue: 221,
    summary: 'Interactive 3D steam train riding across a low-poly WebGL planet with searchable text view.',
    detail: 'Built with Three.js WebGL procedural terrain, a 3-car animated steam train, split-flap departure board, 9 custom station landmarks, crystal skills garden, and private Vercel Blob messaging.',
    stack: ['Three.js', 'HTML', 'CSS', 'JavaScript', 'Vercel'], repo: 'Datta-Portfolio', demo: '#home'
  }
];

const tags = items => items.map(t => '<span>' + t + '</span>').join('');
const links = p => `
  <a href="${p.demo}" ${p.demo === '#home' ? '' : 'target="_blank" rel="noopener"'} aria-label="Open ${p.name}">${p.demo === '#home' ? 'Back to home' : p.demoName || 'Open demo'} ${svg('external')}</a>
  <a href="https://github.com/Datta-cloud/${p.repo}" target="_blank" rel="noopener" aria-label="${p.name} on GitHub">${svg('gh')} GitHub</a>`;
const artwork = p => `<div class="art" style="--position:${p.art}%" aria-hidden="true"></div>`;
function card(p) {
  const title = `<h3><a href="#project/${p.repo}" aria-haspopup="dialog">${p.name} ${svg('arrow')}</a></h3>`;
  if (p.art !== undefined) {
    return `<article class="glass card">${artwork(p)}
      <div class="info">${title}<p>${p.summary}</p>
        <div class="tags">${tags(p.stack.slice(0, 3))}</div>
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
function filterProjects() {
  const query = normalize(search.value.trim());
  const results = projects.filter(p => (category === 'All' || category === p.category) &&
    normalize([p.name, p.repo, ...p.stack, p.category, p.category === 'ML' ? 'Machine learning' : '', p.summary].join(' ')).includes(query));
  $('#featured').innerHTML = results.filter(p => p.art !== undefined).map(card).join('');
  $('#archive').innerHTML = results.filter(p => p.art === undefined).map(card).join('');
  $('.empty').hidden = results.length > 0;
  $('#results').textContent = results.length + (results.length === 1 ? ' project' : ' projects');
  for (const button of $$('button', filters)) button.setAttribute('aria-pressed', button.dataset.group === category);
}
filters.onclick = event => {
  if (event.target.dataset.group) {
    category = event.target.dataset.group;
    filterProjects();
  }
};
$('.empty button').onclick = () => {
  category = 'All';
  search.value = '';
  filterProjects();
  search.focus();
};
search.oninput = filterProjects;
filterProjects();

// ═══════════ SKILLS CRYSTAL GARDEN UI ═══════════
const SKILL_GROUPS = [
  {
    idx: 0, title: 'AI & GenAI', color: '#54fadd',
    items: [
      { name: 'RAG Pipelines & ChromaDB', used: 'Used in: DocuMind AI' },
      { name: 'LangChain & LangGraph', used: 'Used in: DocuMind AI, Study Prep' },
      { name: 'Gemini & Groq (LLaMA 3.1)', used: 'Used in: SmartTube AI, PayRecon, Résumé' },
      { name: 'Scikit-learn, TensorFlow & NLP', used: 'Used in: Crop Advisor, Mental Health' },
    ]
  },
  {
    idx: 1, title: 'Languages & Backend', color: '#ff6bbf',
    items: [
      { name: 'Python & FastAPI / Flask', used: 'Used in: Crop Advisor, CampusGig, Stego' },
      { name: 'Pydantic & REST APIs', used: 'Used in: Mental Health, Crop Advisor' },
      { name: 'Java, C++ & SQL', used: 'Used in: 200+ LeetCode DSA' },
      { name: 'pytest & Git', used: 'Used in: Crop Recommendation (16 tests)' },
    ]
  },
  {
    idx: 2, title: 'Data & Storage', color: '#7c96ff',
    items: [
      { name: 'NumPy, Pandas & Visualization', used: 'Used in: PayRecon AI, Mental Health' },
      { name: 'PostgreSQL, MySQL & MongoDB', used: 'Used in: CampusGig AI, CropWise MERN' },
    ]
  },
  {
    idx: 3, title: 'Web & Deployment', color: '#ffac43',
    items: [
      { name: 'React, Next.js & TypeScript', used: 'Used in: CampusGig AI, Sentiment App' },
      { name: 'Three.js, Streamlit, Docker & Vercel', used: 'Used in: Portfolio, DocuMind, Render' },
    ]
  },
];

const gardenUi = $('#skills-garden-ui');
let activeCrystalIdx = 0;
if (gardenUi) {
  gardenUi.innerHTML = SKILL_GROUPS.map(grp => `
    <div class="skill-group">
      <div class="skill-group-header">
        <span class="skill-dot" style="background:${grp.color};box-shadow:0 0 8px ${grp.color}"></span>
        <span>${grp.title}</span>
      </div>
      <div class="skill-chips">
        ${grp.items.map(it => `
          <button type="button" class="skill-chip-btn" data-crystal-btn="${grp.idx}">
            <span class="skill-chip-name"><span style="color:${grp.color}">◆</span> ${it.name}</span>
            <span class="skill-chip-used">${it.used}</span>
          </button>
        `).join('')}
      </div>
    </div>
  `).join('');

  gardenUi.addEventListener('click', e => {
    const btn = e.target.closest('[data-crystal-btn]');
    if (btn) window.selectSkillCrystal(Number(btn.dataset.crystalBtn));
  });
}

window.selectSkillCrystal = function (idx) {
  activeCrystalIdx = idx;
  $$('[data-crystal-btn]').forEach(el => {
    el.classList.toggle('lit', Number(el.dataset.crystalBtn) === idx);
  });
  world?.setCrystal(idx);
};
window.selectSkillCrystal(0);

// ═══════════ SPLIT-FLAP DEPARTURE BOARD ═══════════
const STATION_ORDER = ['home', 'about', 'education', 'experience', 'projects', 'skills', 'achievements', 'gallery', 'contact'];
const STATION_META = {
  home:         { board: 'HOME STATION',  label: 'Home Station',  platform: 0 },
  about:        { board: 'ABOUT ME',      label: 'About me',      platform: 1 },
  education:    { board: 'EDUCATION',     label: 'Education',     platform: 2 },
  experience:   { board: 'EXPERIENCE',    label: 'Experience',    platform: 3 },
  projects:     { board: 'PROJECTS',      label: 'Projects',      platform: 4 },
  skills:       { board: 'SKILLS',        label: 'Skills',        platform: 5 },
  achievements: { board: 'ACHIEVEMENTS',  label: 'Achievements',  platform: 6 },
  gallery:      { board: 'GALLERY',       label: 'Gallery',       platform: 7 },
  contact:      { board: 'CONTACT',       label: 'Contact',       platform: 8 },
};
const FLAP_COLS = 15;
const flapNowEl = $('#flap-now');
const flapNextEl = $('#flap-next');

function initFlapRow(container) {
  if (!container) return [];
  container.innerHTML = '';
  const tiles = [];
  for (let i = 0; i < FLAP_COLS; i++) {
    const span = document.createElement('span');
    span.className = 'flap empty';
    span.textContent = ' ';
    container.appendChild(span);
    tiles.push(span);
  }
  return tiles;
}
const nowTiles = initFlapRow(flapNowEl);
const nextTiles = initFlapRow(flapNextEl);

function updateFlapRow(tiles, text) {
  const padded = (text || '').toUpperCase().slice(0, FLAP_COLS).padEnd(FLAP_COLS, ' ');
  tiles.forEach((tile, i) => {
    const ch = padded[i];
    if (tile.textContent !== ch) {
      setTimeout(() => {
        tile.textContent = ch;
        tile.classList.toggle('empty', ch === ' ');
        tile.classList.remove('flipping');
        void tile.offsetWidth;
        tile.classList.add('flipping');
      }, i * 24);
    }
  });
}

function setBoard(nowLabel, nextLabel) {
  updateFlapRow(nowTiles, nowLabel);
  updateFlapRow(nextTiles, nextLabel);
}

// ═══════════ ROUTING, DRAWER & TRAIN JOURNEY ═══════════
const book = $('#book');
const chapters = $$('.chapters section');
const chapter = id => chapters.find(node => node.id === id);
const prefersStill = matchMedia('(prefers-reduced-motion: reduce)');
const home = $('#world');
const panel = $('#reader');
const board = $('#board');
const platformBadge = $('#platform-badge');
const continueBtn = $('#continue-btn');
const closeDrawerBtn = $('#close-drawer-btn');
const orbitGuide = $('#orbit-guide');
const dockOverviewBtn = $('#dock-overview');
const textMode = () => !root.classList.contains('explore');
const visitedStations = new Set(['home']);

function updateDockState(activeId) {
  $$('#dock [data-section]').forEach(el => {
    const sec = el.dataset.section;
    if (sec === activeId && !world?.isOverview()) el.setAttribute('aria-current', 'location');
    else el.removeAttribute('aria-current');
    el.classList.toggle('visited', visitedStations.has(sec));
  });
  dockOverviewBtn?.classList.toggle('active-mode', Boolean(world?.isOverview()));
  if (orbitGuide) orbitGuide.hidden = !world?.isOverview();
}

function showDrawerFor(id) {
  const target = chapter(id);
  if (!target) return;
  for (const s of chapters) $('.chapters').append(s);
  panel.append(target);
  panel.hidden = false;
  panel.scrollTop = 0;

  const meta = STATION_META[id] || STATION_META.home;
  if (platformBadge) platformBadge.textContent = 'PLATFORM ' + meta.platform;

  const nextId = target.dataset.next || 'home';
  const nextLabel = target.dataset.nextLabel || 'Home Station';
  if (continueBtn) {
    continueBtn.innerHTML = `Continue journey to ${nextLabel} ${svg('arrow')}`;
    continueBtn.onclick = () => {
      drawerSuppressed = false;
      location.hash = '#' + nextId;
    };
  }

  if (!drawerSuppressed && !world?.isOverview()) {
    root.classList.add('reading');
    world?.setDrawerOpen(true);
  }
  visitedStations.add(id);
  updateDockState(id);
}

window.onTrainDepart = function (destId) {
  const meta = STATION_META[destId] || STATION_META.home;
  root.classList.remove('reading');
  panel.hidden = true;
  world?.setDrawerOpen(false);
  setBoard('DEPARTING', meta.board);
  updateDockState(destId);
};

window.onTrainArrive = function (destId) {
  const idx = STATION_ORDER.indexOf(destId);
  const nextId = STATION_ORDER[(idx + 1) % STATION_ORDER.length];
  const curMeta = STATION_META[destId] || STATION_META.home;
  const nextMeta = STATION_META[nextId] || STATION_META.home;
  setBoard(curMeta.board, nextMeta.board);
  showDrawerFor(destId);
  if (destId === 'skills') window.selectSkillCrystal(activeCrystalIdx);
};

function route() {
  const hash = location.hash.slice(1);
  if (hash.startsWith('project/') && current !== null && (!world || !textMode())) return;

  const parts = hash.replace(/^\//, '').split('/');
  const text = !world || parts[0] === 'text';
  let id = (parts[0] === 'text' ? parts[1] : parts[0]) || 'home';
  if (id === 'journey') id = 'education';
  if (id === 'training') id = 'achievements';
  if (parts[0] === 'project') id = 'projects';
  if (!STATION_META[id]) id = 'home';

  const prev = current;
  current = id;
  root.classList.toggle('explore', !text);
  home.hidden = text;
  if (board) board.hidden = text;
  book.hidden = !text;
  $('.contact-link').href = text ? '#/text/contact' : '#contact';

  if (text) {
    root.classList.remove('reading');
    world?.suspend();
    for (const s of chapters) $('.chapters').append(s);
    const target = chapter(id === 'home' ? 'about' : id);
    if (target) {
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: 'start' });
    } else {
      window.scrollTo(0, 0);
    }
  } else {
    world?.resume();
    drawerSuppressed = false;
    const instant = !initialRouteDone || prev === null || prev === id;
    initialRouteDone = true;
    world?.visit(id, instant);
  }

  $('.text-link-mode').href = '#/text' + (id && id !== 'home' ? '/' + id : '');
  const titleMeta = STATION_META[id];
  document.title = (id !== 'home' && titleMeta ? titleMeta.label + ' · ' : '') + 'Dattatray Hadke — AI & Data Science';
}

function stepStation(delta) {
  const idx = Math.max(0, STATION_ORDER.indexOf(current || 'home'));
  const nextIdx = (idx + delta + STATION_ORDER.length) % STATION_ORDER.length;
  drawerSuppressed = false;
  world?.setOverview(false);
  location.hash = '#' + STATION_ORDER[nextIdx];
}

$('#board-prev')?.addEventListener('click', () => stepStation(-1));
$('#board-next')?.addEventListener('click', () => stepStation(1));

closeDrawerBtn?.addEventListener('click', () => {
  drawerSuppressed = true;
  root.classList.remove('reading');
  world?.setDrawerOpen(false);
});

dockOverviewBtn?.addEventListener('click', () => {
  if (!world) return;
  const next = !world.isOverview();
  world.setOverview(next);
  if (next) {
    root.classList.remove('reading');
    world.setDrawerOpen(false);
    setBoard('PLANET ORBIT', (STATION_META[current || 'home'] || STATION_META.home).board);
  } else {
    drawerSuppressed = false;
    showDrawerFor(current || 'home');
    window.onTrainArrive(current || 'home');
  }
  updateDockState(current || 'home');
});

$('#dock-reset')?.addEventListener('click', () => {
  drawerSuppressed = false;
  world?.setOverview(false);
  if (location.hash === '#home' || !location.hash) {
    world?.visit('home', false);
    showDrawerFor('home');
  } else {
    location.hash = '#home';
  }
});

document.addEventListener('click', event => {
  const a = event.target.closest('a');
  if (!a || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
  if (a.dataset.section) {
    drawerSuppressed = false;
    world?.setOverview(false);
    if (a.hash === location.hash && a.hash) {
      event.preventDefault();
      showDrawerFor(a.dataset.section);
    }
  }
});

window.addEventListener('hashchange', route);
window.addEventListener('keydown', event => {
  if (event.defaultPrevented) return;
  if ($$('dialog').some(d => d.open)) return;
  const tag = document.activeElement?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') return;

  if (event.key === 'Escape' && root.classList.contains('reading')) {
    closeDrawerBtn?.click();
  } else if (!textMode()) {
    if (event.key === 'ArrowRight') { event.preventDefault(); stepStation(1); }
    else if (event.key === 'ArrowLeft') { event.preventDefault(); stepStation(-1); }
  }
});

$('.print')?.addEventListener('click', () => print());

function startPlanet(sceneAPI) {
  world = sceneAPI;
  root.classList.add('ready');
  route();
}
window.startPlanet = startPlanet;
if (window.__planetAPI) startPlanet(window.__planetAPI);

// ═══════════ EXPRESS 30-SECOND VERSION MODAL ═══════════
const expressDialog = $('#express-dialog');
$('#open-express')?.addEventListener('click', () => expressDialog?.showModal());
$('#start-tour-btn')?.addEventListener('click', () => {
  expressDialog?.close();
  drawerSuppressed = false;
  location.hash = '#about';
});

// ═══════════ GALLERY LIGHTBOX MODAL ═══════════
const GALLERY_ITEMS = [
  { src: 'assets/gallery-documind.jpg', title: 'DocuMind AI — RAG Pipeline', caption: 'Source-cited PDF retrieval built with LangChain, ChromaDB MMR search, Mistral embeddings, and Gemini 2.5 Flash.', href: '#project/DocuMind-AI-RAG-' },
  { src: 'assets/gallery-crop.jpg', title: 'Crop Recommendation & Weather Advisory', caption: '99.32% accuracy Random Forest classifier paired with live 15-day weather forecasts and bilingual Sheti Mitra.', href: '#project/crop-recommendation-system' },
  { src: 'assets/gallery-campusgig.jpg', title: 'CampusGig AI Workspace', caption: 'Student freelance platform with AI project scoping, milestone tracking, and real-time mentor messaging.', href: '#project/campusgig' },
  { src: 'assets/planet-preview.jpg', title: '3D Interactive Low-Poly World', caption: 'Custom WebGL & Canvas rendering experiments exploring procedural terrain and atmospheric lighting.', href: '#project/Datta-Portfolio' },
  { src: 'assets/preview.jpg', title: 'Liquid Glass Hero Concept', caption: 'Minimalist glass sphere hero study crafted for the portfolio design exploration.', href: '#project/Datta-Portfolio' },
  { src: 'assets/tide.webp', title: 'Liquid Glass Visual Design', caption: 'Experimental dark twilight glassmorphism and translucent shader-inspired portfolio study.', href: '#project/Datta-Portfolio' },
];

const galleryDialog = $('#gallery-dialog');
let galleryIdx = 0;
function showGalleryItem(idx) {
  galleryIdx = (idx + GALLERY_ITEMS.length) % GALLERY_ITEMS.length;
  const item = GALLERY_ITEMS[galleryIdx];
  $('#gallery-counter').textContent = `${galleryIdx + 1} / ${GALLERY_ITEMS.length}`;
  $('#gallery-lightbox-img').src = item.src;
  $('#gallery-lightbox-img').alt = item.title;
  $('#gallery-modal-title').textContent = item.title;
  $('#gallery-modal-caption').textContent = item.caption;
  $('#gallery-project-link').href = item.href;
}
$('#gallery-grid')?.addEventListener('click', e => {
  const btn = e.target.closest('[data-idx]');
  if (!btn) return;
  showGalleryItem(Number(btn.dataset.idx));
  galleryDialog?.showModal();
});
$('#open-gallery-btn')?.addEventListener('click', () => {
  showGalleryItem(0);
  galleryDialog?.showModal();
});
$('#gallery-prev')?.addEventListener('click', () => showGalleryItem(galleryIdx - 1));
$('#gallery-next')?.addEventListener('click', () => showGalleryItem(galleryIdx + 1));
$('#gallery-project-link')?.addEventListener('click', () => galleryDialog?.close());

// ═══════════ PROJECT DETAIL DIALOG ═══════════
const dialog = $('#project-dialog');
let returnURL;
function openProject() {
  const p = projects.find(project => location.hash === '#project/' + project.repo);
  if (!p) {
    if (dialog.open) dialog.close();
    return;
  }
  if (!returnURL) returnURL = '#projects';
  $('.details', dialog).innerHTML = `
    ${p.art !== undefined ? artwork(p) : ''}
    <small>${p.category === 'ML' ? 'Machine learning' : p.category}</small>
    <h2 id="project-title">${p.name}</h2>
    <p>${p.detail}</p>
    <div class="tags">${tags(p.stack)}</div>
    <div class="links">${links(p)}</div>
    <button class="glass share" aria-live="polite">${svg('share')} Copy project link</button>`;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  const copy = $('.share', dialog);
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      copy.innerHTML = svg('check') + ' Link copied';
      setTimeout(() => { copy.innerHTML = svg('share') + ' Copy project link'; }, 2500);
    } catch {
      const input = document.createElement('input');
      input.readOnly = true;
      input.value = location.href;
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
    history.pushState({ project: true }, '', target.hash);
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
$('.close', dialog).onclick = () => dialog.close();

// Close handlers for all <dialog> backdrops & close buttons
$$('dialog').forEach(d => {
  d.addEventListener('click', e => { if (e.target === d) d.close(); });
});
$$('[data-close-dialog]').forEach(btn => {
  btn.addEventListener('click', () => document.getElementById(btn.dataset.closeDialog)?.close());
});
window.addEventListener('hashchange', openProject);
openProject();

// ═══════════ PAPER PLANE & LANTERN FLIGHT FX ═══════════
function clampToViewport(n, w) { return Math.max(38, Math.min(w - 38, n)); }
function launch(kind, trigger) {
  if (prefersStill.matches || !trigger) return;
  const el = document.createElement('div');
  el.className = 'flight ' + kind;
  el.setAttribute('aria-hidden', 'true');
  if (kind === 'plane') el.innerHTML = '<svg viewBox="0 0 64 52"><path fill="#fff1c8" d="M1 20 63 1 32 51 22 31Z"/><path fill="#e99c65" d="M22 31 63 1 28 37 18 43Z"/><path fill="#ba6659" d="M18 43 23 34 28 37Z"/></svg>';
  const rect = trigger.getBoundingClientRect();
  el.style.left = clampToViewport(rect.left + rect.width / 2, innerWidth) + 'px';
  el.style.top = clampToViewport(rect.top, innerHeight) + 'px';
  document.body.append(el);
  el.onanimationend = () => el.remove();
  setTimeout(() => el.remove(), 5500);
}
function flyMail() {
  launch('plane', $('#message-form button'));
  world?.flyMailPlane();
}

// ═══════════ LANTERN HILL NOTES & INTERACTIVE MODAL ═══════════
const DEFAULT_LANTERNS = [
  { author: 'Aarav · Pune', note: 'Love the 3D steam train! DocuMind AI is super clean.' },
  { author: 'Recruiter', note: 'Great blend of FastAPI backend engineering and applied ML.' },
  { author: 'VIIT Senior', note: 'That cricket field next to the college building is awesome!' },
  { author: 'Sneha', note: 'Best interactive portfolio journey — smooth and creative!' },
];
let lanternNotes = [...DEFAULT_LANTERNS];
try {
  const saved = JSON.parse(localStorage.getItem('dhLanternNotes') || 'null');
  if (Array.isArray(saved) && saved.length) lanternNotes = saved;
} catch {}

function updateLanternCount() {
  const countEl = $('#lantern-count');
  if (countEl) countEl.textContent = String(10 + lanternNotes.length);
}
updateLanternCount();

const lanternDialog = $('#lantern-dialog');
const lanternForm = $('#lantern-form');
const lanternWall = $('#lantern-wall');
const tabWrite = $('#tab-write-lantern');
const tabRead = $('#tab-read-lantern');

function renderLanternWall() {
  if (!lanternWall) return;
  lanternWall.innerHTML = lanternNotes.map(item => `
    <div class="lantern-note">
      <p>“${item.note.replace(/[<>&]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c]))}”</p>
      <small>🏮 ${item.author.replace(/[<>&]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c]))}</small>
    </div>
  `).join('');
}

function switchLanternTab(tab) {
  const isWrite = tab === 'write';
  tabWrite?.setAttribute('aria-selected', String(isWrite));
  tabRead?.setAttribute('aria-selected', String(!isWrite));
  if (lanternForm) lanternForm.hidden = !isWrite;
  if (lanternWall) {
    lanternWall.hidden = isWrite;
    if (!isWrite) renderLanternWall();
  }
}

window.openLanternModal = function (tab = 'write') {
  switchLanternTab(tab);
  lanternDialog?.showModal();
};

$('#open-lantern-modal')?.addEventListener('click', () => window.openLanternModal('write'));
$('#read-lanterns-btn')?.addEventListener('click', () => window.openLanternModal('read'));
tabWrite?.addEventListener('click', () => switchLanternTab('write'));
tabRead?.addEventListener('click', () => switchLanternTab('read'));

lanternForm?.addEventListener('submit', e => {
  e.preventDefault();
  const fd = new FormData(lanternForm);
  const note = String(fd.get('note') || '').trim();
  const author = String(fd.get('author') || '').trim() || 'Fellow Traveler';
  if (!note) return;

  lanternNotes.unshift({ author, note });
  try { localStorage.setItem('dhLanternNotes', JSON.stringify(lanternNotes.slice(0, 30))); } catch {}
  updateLanternCount();
  lanternForm.reset();
  world?.releaseLantern();
  launch('wish', $('#open-lantern-modal'));
  $('#lantern-status').textContent = 'Your lantern is glowing on Lantern Hill!';
  switchLanternTab('read');
});

// ═══════════ CONTACT POSTCARD (/api/contact) ═══════════
const messageForm = $('#message-form');
messageForm?.addEventListener('submit', async event => {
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
      flyMail();
      feedback.textContent = 'Postcard sent! Mail plane is on its way.';
    } else {
      feedback.textContent = result.error || 'Please try again or contact me on LinkedIn.';
    }
  } catch {
    feedback.textContent = 'Delivery couldn’t be confirmed. Please try again or contact me on LinkedIn.';
  } finally {
    fields.forEach(field => field.readOnly = false);
    button.disabled = false;
    $('span', button).textContent = 'Send postcard';
  }
});

route();
