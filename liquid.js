// A rounded refraction map bends the view through each glass edge. Browsers
// without backdrop SVG support keep the frosted CSS highlight and blur.
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const ns = 'http://www.w3.org/2000/svg';
  const capsule = document.querySelector('nav');
  const filters = document.querySelector('.categories');
  const make = (type, attrs) => {
    const el = document.createElementNS(ns, type);
    for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value);
    return el;
  };
  function lensMap(width, height, radius) {
    const map = document.createElement('canvas');
    map.width = width;
    map.height = height;
    const context = map.getContext('2d');
    const img = context.createImageData(width, height);
    const pixels = img.data;
    const rim = Math.min(radius * .45, 12);
    for (let y=0; y<height; y++) {
      for (let x=0; x<width; x++) {
        const dx = x + .5 - width/2;
        const dy = y + .5 - height/2;
        const qx = Math.abs(dx) - width/2 + radius;
        const qy = Math.abs(dy) - height/2 + radius;
        const vx = Math.max(0,qx), vy = Math.max(0,qy);
        const distance = Math.sqrt(vx*vx + vy*vy);
        const t = Math.max(0,Math.min(1, (radius-distance)/rim));
        const amount = distance > 0 ? 118 * Math.sin(Math.PI * Math.sqrt(t)) / distance : 0;
        const i = (width*y+x)*4;
        pixels[i] = 128 - Math.sign(dx)*amount*vx;
        pixels[i+1] = 128 - Math.sign(dy)*amount*vy;
        pixels[i+3] = 255;
      }
    }
    context.putImageData(img,0,0);
    return map.toDataURL();
  }
  function installLenses() {
    if (!window.ResizeObserver || !CSS.supports('backdrop-filter','url(#lens)')) return;
    const svg = make('svg',{width:0,height:0,'aria-hidden':'true'});
    svg.style.position = 'absolute';
    const defs = make('defs',{});
    svg.append(defs);
    document.body.append(svg);
    const seen = new WeakMap();
    let count = 0;
    const observer = new ResizeObserver(entries => {
      for (const {target} of entries) {
        const w = target.offsetWidth, h = target.offsetHeight;
        if (!w || !h || h>160) { target.style.removeProperty('backdrop-filter'); continue; }
        const r = Math.min(h/2,parseFloat(getComputedStyle(target).borderRadius));
        const key = [w,h,r].join('-');
        if (seen.get(target)?.key !== key) {
          const id = 'glass-' + count++;
          const filter = make('filter',{id,x:'0%',y:'0%',width:'100%',height:'100%','color-interpolation-filters':'sRGB'});
          filter.append(make('feImage',{href:lensMap(w,h,r),result:'offsets',preserveAspectRatio:'none',width:'100%',height:'100%'}));
          filter.append(make('feDisplacementMap',{in:'SourceGraphic',in2:'offsets',scale:h>70 ? 30 : 17,xChannelSelector:'R',yChannelSelector:'G'}));
          defs.append(filter);
          seen.get(target)?.filter.remove();
          seen.set(target,{key,filter,id});
        }
        target.style.backdropFilter = 'blur('+(h>70 ? 14 : 9)+'px) saturate(150%) url(#'+seen.get(target).id+')';
      }
    });
    document.querySelectorAll('.lens').forEach(el => observer.observe(el));
  }

  // Slide the lens between destinations rather than switching a flat highlight.
  function trackSelection(group) {
    const move = () => {
      const selected = group.querySelector('[aria-current], [aria-pressed=true]');
      if (!selected || group.offsetHeight > 100 || !group.offsetWidth) {
        group.classList.remove('sliding');
        return;
      }
      group.style.setProperty('--left', selected.offsetLeft + 'px');
      group.style.setProperty('--top-offset', selected.offsetTop + 'px');
      group.style.setProperty('--size', selected.offsetWidth + 'px');
      group.style.setProperty('--height', selected.offsetHeight + 'px');
      group.classList.add('sliding');
    };
    new ResizeObserver(move).observe(group);
    new MutationObserver(move).observe(group,{attributes:true,subtree:true,attributeFilter:['aria-current','aria-pressed']});
    move();
  }
  if (window.ResizeObserver) [capsule,filters].forEach(trackSelection);
  if (matchMedia('(hover:hover)').matches) {
    document.addEventListener('pointermove', e => {
      if (reduce.matches) return;
      const el = e.target.closest('.glass');
      if (!el) return;
      const bounds = el.getBoundingClientRect();
      el.style.setProperty('--px', (e.clientX-bounds.left)+'px');
      el.style.setProperty('--py', (e.clientY-bounds.top)+'px');
    }, {passive:true});
  }

  // Water surface. Each contact sends a fading packet of capillary waves
  // across a shallow plane. The two sides of each crest catch different light.
  const canvas = document.querySelector('#surface');
  const ocean = canvas.parentElement;
  const ctx = canvas.getContext('2d');
  const hero = document.querySelector('.hero');
  const photo = ocean.querySelector('img');
  let waves = [], frame, lastTouch = 0;
  let width, height, originX, originY, scale;
  function sizeSurface() {
    const box = ocean.getBoundingClientRect(), img = photo.getBoundingClientRect();
    const dpr = Math.min(1.5,window.devicePixelRatio || 1);
    width = box.width;
    height = box.height;
    canvas.width = width*dpr;
    canvas.height = height*dpr;
    ctx.setTransform(dpr,0,0,dpr,0,0);
    const fit = Math.max(img.width/1672,img.height/941);
    scale = 1672*fit;
    originX = img.left-box.left + (img.width-scale)*.68 + .743*scale;
    originY = img.top-box.top + (img.height-941*fit)*.46 + 742*fit;
  }
  function draw(t) {
    ctx.clearRect(0,0,width,height);
    frame = 0;
    if (reduce.matches || document.hidden) { waves = []; return; }
    waves = waves.filter(w => (t-w.start) < 2450);
    for (const wave of waves) {
      const age = Math.max(0,(t-wave.start)/1000);
      const size = Math.min(400,scale*.25);
      ctx.save();
      ctx.translate(wave.x,wave.y);
      ctx.scale(1,wave.flatten);
      for (let j=0; j<4; j++) {
        const phase = age - j*.136;
        if (phase <= 0) continue;
        const radius = size * (1-Math.exp(-phase*.88));
        const a = Math.max(0,(1-age/2.45)**2) * Math.min(1,phase*7) * wave.gain * (1-j*.16);
        const y = Math.min(1,phase/.6);
        const light = ctx.createLinearGradient(-radius,0,radius,0);
        light.addColorStop(0,'#4cb9ff');
        light.addColorStop(.35,'#c0ffff');
        light.addColorStop(.65,'#ffffff');
        light.addColorStop(1,'#70dbff');
        for (const [offset,tint,thickness,mult] of [[3,'#002461',4,.6],[0,light,11,.17],[-1,light,2.6-y,1]]) {
          ctx.globalAlpha = a * mult;
          ctx.lineWidth = thickness;
          ctx.strokeStyle = tint;
          ctx.beginPath();
          ctx.arc(0,0,Math.max(.1,radius+offset),0,Math.PI*2);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
    if (waves.length) frame = requestAnimationFrame(draw);
  }
  function emit(x,y,flatten,gain) {
    if (reduce.matches || document.hidden) return;
    if (waves.length >= 5) waves.shift();
    waves.push({x,y,flatten,gain,start:performance.now()});
    if (!frame) frame = requestAnimationFrame(draw);
  }
  function touch(e) {
    if (e.target.closest('a,button,.metrics') || reduce.matches) return;
    const box = ocean.getBoundingClientRect();
    const x = e.clientX-box.left, y = e.clientY-box.top;
    const nearWater = y>originY - scale*.055;
    if (e.type==='pointermove' && (!nearWater || e.pointerType!=='mouse' || performance.now()-lastTouch < 440)) return;
    lastTouch = performance.now();
    if (nearWater) emit(x,y,.21,.79);
    else if (x > width*.45 || width<700) emit(originX,originY,.16,.96);
  }
  if (ctx) {
    sizeSurface();
    if (window.ResizeObserver) new ResizeObserver(sizeSurface).observe(ocean);
    window.addEventListener('resize',sizeSurface);
    hero.addEventListener('pointerdown',touch,{passive:true});
    hero.addEventListener('pointermove',touch,{passive:true});
    const ambient = () => {
      if (!reduce.matches && ocean.getBoundingClientRect().bottom>0) emit(originX,originY,.14,.48);
    };
    ambient();
    setInterval(ambient,4200);
  }
  installLenses();
})();
