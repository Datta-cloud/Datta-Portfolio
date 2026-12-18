const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const svg = id => '<svg aria-hidden="true"><use href="#' + id + '"/></svg>';
const root = document.documentElement;
const themes = $('.themes');
const themeColours = { dark: '#211834', light: '#f7e9db', mono: '#090909' };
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
    name: 'CropWise', category: 'Web apps', icon: 'layers', hue: 150,
    summary: 'Get three crop suggestions from seven readings and revisit past recommendations.',
    detail: 'I adapted my Python crop advisor to run in Node.js. The JavaScript version matched the Python model’s rankings and scores on all 440 test rows. Express validates the input and MongoDB stores the results, so you can restore an earlier shortlist in React.',
    stack: ['MongoDB', 'Express', 'React', 'Node.js', 'Random Forest', 'MERN'],
    repo: 'cropwise-mern', demo: 'https://github.com/Datta-cloud/cropwise-mern#demo', demoName: 'View screenshots'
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
    summary: 'Explore my work on an interactive 3D planet or browse a searchable text version.',
    detail: 'I used a 3D renderer built on the Canvas API to make a small planet you can turn and zoom. Individual projects have links you can share directly. The site adapts to different screen sizes and honors reduced motion preferences. GitHub updates deploy through Vercel.',
    stack: ['HTML', 'CSS', 'JavaScript', 'Canvas', 'Vercel'], repo: 'Datta-Portfolio', demo: '#home'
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

// Keep one copy of each section. This preserves form drafts, search and
// focus when moving between the planet view and the printable page.
const book = $('#book');
const chapters = $$('.chapters section');
const chapter = id => chapters.find(node=>node.id===id);
const prefersStill = matchMedia('(prefers-reduced-motion: reduce)');
const home = $('#world');
const panel = $('#reader');
const textMode = () => !root.classList.contains('explore');
let current,world,origin;
function route() {
  const hash = location.hash.slice(1);
  if (hash.startsWith('project/') && current !== undefined && (!world || !textMode())) return;
  const parts = hash.replace(/^\//,'').split('/');
  const text = !world || parts[0] === 'text';
  let id = (parts[0] === 'text' ? parts[1] : parts[0]) || 'home';
  if (id==='journey') id='education';
  if (id==='training') id='achievements';
  if (parts[0]==='project') id='projects';
  const target = chapter(id);
  const changed = id!==current || text!==textMode();
  current = id;
  root.classList.toggle('explore',!text);
  root.classList.toggle('reading',!!target && !text);
  home.hidden = text;
  book.hidden = !text;
  $('.contact-link').href = text?'#/text/contact':'#contact';
  if (panel.firstElementChild && (panel.firstElementChild!==target || text)) {
    for(const section of chapters) $('.chapters').append(section);
  }
  panel.hidden = text || !target;
  if (text) {
    world?.suspend();
    $$('.skills article').forEach(item=>item.hidden=false);
    if($('.skills-nav'))$('.skills-nav').hidden=true;
    if(target) {
      target.focus({preventScroll:true});
      target.scrollIntoView({block:'start'});
    } else window.scrollTo(0,0);
  } else {
    if($('.skills-nav'))$('.skills-nav').hidden=false;
    if (target) {
      if(!panel.firstElementChild) panel.append(target);
      if(changed) {
        target.focus({preventScroll:true});
        panel.scrollTop=0;
      }
    } else if(origin?.isConnected && !dialog.open) {
      origin.focus({preventScroll:true});
      origin=null;
    }
    if(changed)world.visit(target?.id);
  }
  for(const a of $$('[data-section]')){
    if(a.dataset.section===id)a.setAttribute('aria-current','location');
    else a.removeAttribute('aria-current');
  }
  $('.text-link-mode').href = '#/text' + (target?'/'+target.id:'');
  document.title = (target?$('h2',target).textContent+' · ':'') + 'Dattatray Hadke — AI & Data Science';
}
$('.print').onclick=()=>print();
function startPlanet(scene) {
  world=scene;
  root.classList.add('ready');
  route();
}
document.addEventListener('click',event=>{
  const a=event.target.closest('a');
  if(!a || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey)return;
  if(a.hasAttribute('data-section') && !root.classList.contains('reading'))origin=a;
  if(a.hash===location.hash && a.hash && !a.hash.startsWith('#project/'))route();
});
window.addEventListener('hashchange',route);
window.addEventListener('keydown',event=>{
  if(dialog.open || event.defaultPrevented)return;
  if(event.key==='Escape'&&!panel.hidden)location.hash='home';
});
let beforePrint;
window.addEventListener('beforeprint',()=>{
  beforePrint = panel.firstElementChild;
  if(beforePrint)for(const section of chapters) $('.chapters').append(section);
});
window.addEventListener('afterprint',()=>{if(beforePrint)panel.append(beforePrint)});
function launch(kind,trigger) {
  if(prefersStill.matches)return;
  const el=document.createElement('div');
  el.className='flight '+kind;
  el.setAttribute('aria-hidden','true');
  if(kind==='plane')el.innerHTML='<svg viewBox="0 0 64 52"><path fill="#fff1c8" d="M1 20 63 1 32 51 22 31Z"/><path fill="#e99c65" d="M22 31 63 1 28 37 18 43Z"/><path fill="#ba6659" d="M18 43 23 34 28 37Z"/></svg>';
  const rect=trigger.getBoundingClientRect();
  el.style.left=clampToViewport(rect.left+rect.width/2,innerWidth)+'px';
  el.style.top=clampToViewport(rect.top,innerHeight)+'px';
  document.body.append(el);
  el.onanimationend=()=>el.remove();
  setTimeout(()=>el.remove(),8000);
}
function clampToViewport(n,w){return Math.max(38,Math.min(w-38,n))}
function flyMail(){launch('plane',$('#message-form button'))}
let lanterns = 0;
try {lanterns=Number(localStorage.getItem('dhLanterns'))||0}catch {}
function lanternStatus(){
  if(lanterns)$('#lantern-status').textContent=lanterns+(lanterns===1?' lantern':' lanterns')+' from this device';
}
lanternStatus();
$('.lantern').onclick=event=>{
  launch('wish',event.currentTarget);
  lanterns++;
  try{localStorage.setItem('dhLanterns',lanterns)}catch {}
  lanternStatus();
  world?.release();
};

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
      flyMail();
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
route();
