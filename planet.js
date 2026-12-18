(() => {
// Tiny mesh kit. Points are in planet radii. Each landmark gets its own
// tangent frame so its local Y axis always points away from the planet.
const PI = Math.PI, TAU = 2*PI, {sin,cos,sqrt,abs,min,max} = Math;
const clamp = (x,a,b) => min(b,max(a,x));
const mix = (a,b,k) => a+(b-a)*k;
const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross = ([a,b,c],[d,e,f]) => [b*f-c*e,c*d-a*f,a*e-b*d];
const add = (a,b) => [a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const sub = (a,b) => [a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const mul = (a,f) => [a[0]*f,a[1]*f,a[2]*f];
const norm = a => mul(a,1/(sqrt(dot(a,a))||1));
const blend = (a,b,k) => a.map((v,i)=>mix(v,b[i],k));
const rgb = c => Array.isArray(c) ? c : [c>>16,(c>>8)&255,c&255];
let seed = 39167;
function rand(){seed = (Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
const choose = a => a[Math.floor(rand()*a.length)];
const sphere = (lon,lat) => [sin(lon)*cos(lat),sin(lat),cos(lon)*cos(lat)];
function axes(up,rotation=0,ref=[0,1,0]) {
  const right = norm(cross(abs(dot(up,ref))>.9999?[0,0,-1]:ref,up));
  const east = add(mul(right,cos(rotation)),mul(cross(right,up),sin(rotation)));
  return [east,up,cross(east,up)];
}
function local(origin,up,rotation=0,scale=1) {
  const [X,Y,Z] = axes(up,rotation);
  return (x=0,y=0,z=0)=>[0,1,2].map(i=>origin[i]+(X[i]*x+Y[i]*y+Z[i]*z)*scale);
}
const faces = [], lights = [];
function tri(a,b,c,colour,glow=0) {
  let n = norm(cross(sub(b,a),sub(c,a)));
  // Back faces and front faces share the same flat material.
  faces.push(...a,...b,...c,...n,...rgb(colour),glow);
}
function quad(a,b,c,d,colour,k) {
  tri(a,b,c,colour,k);tri(c,d,a,colour,k);
}
function box(f,x,y,z,w,h,d,colour,k) {
  const p = Array.from({length:8},(_,i)=>f(x+(i&1?w:-w)/2,y+(i&2?h:-h)/2,z+(i&4?d:-d)/2));
  for(const [a,b,c,e] of [[0,2,3,1],[4,5,7,6],[0,4,6,2],[1,3,7,5],[2,6,7,3],[0,1,5,4]])
    quad(p[a],p[b],p[c],p[e],colour,k);
}
function ring(f,x,y,z,rx,rz,n,rotation=0) {
  return Array.from({length:n},(_,i)=>f(x+sin(i*TAU/n+rotation)*rx,y,z+cos(i*TAU/n+rotation)*rz));
}
function join(a,b,c,k) {
  for(let i=0;i<a.length;i++){
    const j=(i+1)%a.length;
    quad(a[i],a[j],b[j],b[i],c,k);
  }
}
function cap(a,center,c,k) {
  for(let i=0;i<a.length;i++)tri(a[i],a[(i+1)%a.length],center,c,k);
}
function cone(f,x,y,z,r1,r2,h,c,n=8,k=0,twist=0) {
  const a=ring(f,x,y,z,r1,r1,n,twist);
  if(r2>0){
    const b=ring(f,x,y+h,z,r2,r2,n,twist);
    join(a,b,c,k);cap(b,f(x,y+h,z),c,k);
  } else cap(a,f(x,y+h,z),c,k);
  cap(a,f(x,y,z),c,k);
}
function rod(a,b,r,c,n=5,k=0,r2=r) {
  const v=sub(b,a),len=sqrt(dot(v,v));
  cone(local(a,norm(v)),0,0,0,r,r2,len,c,n,k);
}
function gem(f,x,y,z,w,h,d,c,n=6,m=4,k=0) {
  let last;
  for(let i=1;i<m;i++) {
    const angle=PI*i/m;
    const row=ring(f,x,y+h*cos(angle),z,w*sin(angle),d*sin(angle),n,(i%2)*PI/n);
    if(last)join(last,row,c,k);
    else cap(row,f(x,y+h,z),c,k);
    last=row;
  }
  cap(last,f(x,y-h,z),c,k);
}
function glow(p,r,colour,strength=1){lights.push({p,r,colour,strength})}
// Eight landmarks, with roofs, windows and lights built from the same small
// set of primitives as the terrain. Sizes here are local to each island.
const tileRed=0xd05848,timber=0x6a3539,cream=0xffde99,roof=0x425071,brass=0xefab52,slate=0x454260;
const flame=0xffcb54, pearl=0xfff0c8;
function lamp(f,x,z,h=.36) {
  rod(f(x,0,z),f(x,h,z),.013,slate);
  box(f,x,h,z,.065,.1,.065,flame,1);
  cone(f,x,h+.05,z,.075,0,.06,timber,5);
  glow(f(x,h,z),.064,'#ff8633',.95);
}
function cabin(f,x,z,s=1,color=tileRed) {
  const p=(a,b,c)=>f(x+a*s,b*s,z+c*s);
  box(p,0,.16,0,.48,.34,.4,cream);
  for(const side of [-1,1]){
    tri(p(-.24,.33,side*.2),p(.24,.33,side*.2),p(0,.59,side*.2),cream);
    quad(p(side*.32,.29,-.27),p(side*.32,.29,.27),p(0,.61,.27),p(0,.61,-.27),color);
    rod(p(side*.32,.29,-.27),p(side*.32,.29,.27),.022,timber);
    rod(p(side*.32,.29,.27),p(0,.61,.27),.018,brass);
    box(p,side*.158,.18,.208,.092,.11,.024,timber);
    box(p,side*.158,.18,.222,.068,.088,.01,flame,1);
    box(p,side*.245,.19,0,.02,.105,.12,flame,1);
    glow(p(side*.158,.18,.247),.055*s,'#ff8327',.7);
    box(p,side*.231,.155,.205,.02,.31,.02,timber);
  }
  box(p,.14,.52,-.09,.085,.31,.09,timber);
  box(p,.14,.682,-.09,.108,.035,.114,tileRed);
  box(p,0,.115,.21,.112,.238,.03,timber);
  box(p,0,.025,.26,.16,.048,.11,slate);
  gem(p,0,.411,.21,.043,.043,.015,flame,7,4,1);
}
function cottage(f) {
  cabin(f,0,-.04,1.32);
  cabin(f,-.37,.06,.71,0x925488);
  for(const i of [-1,1]){
    for(let j=0;j<6;j++)box(f,i*(.16+.072*j),.068,.36,.032,.136,.026,cream);
    box(f,i*.35,.075,.36,.39,.026,.026,pearl);
  }
  lamp(f,.24,.43);
}
function college(f){
  box(f,0,.07,0,1,.15,.64,slate);
  for(let j=0;j<3;j++)box(f,0,.026+j*.04,.43-j*.05,.6,.053,.11,cream);
  for(let side of [-1,1]){
    box(f,side*.35,.31,0,.37,.41,.47,0xd98d58);
    box(f,side*.35,.53,0,.41,.06,.53,roof);
    for(let j=0;j<3;j++){
      box(f,side*(.25+.112*j),.323,.239,.065,.2,.016,flame,1);
      box(f,side*(.25+.112*j),.304,.251,.075,.017,.016,timber);
    }
  }
  box(f,0,.42,0,.32,.75,.51,cream);
  box(f,0,.29,.26,.24,.27,.04,timber);
  for(const i of [-1,1])rod(f(i*.148,.102,.305),f(i*.148,.524,.305),.035,pearl,8);
  box(f,0,.52,.23,.415,.044,.3,brass);
  box(f,0,.8,0,.399,.06,.58,roof);
  cone(f,0,.83,0,.284,0,.31,0x325f73,4,0,PI/4);
  rod(f(0,.671,.26),f(0,.671,.28),.105,slate,14);
  rod(f(0,.671,.28),f(0,.671,.29),.081,pearl,14,.85);
  rod(f(0,.671,.3),f(0,.735,.3),.01,slate);
  rod(f(0,.671,.3),f(.049,.655,.3),.01,slate);
  gem(f,0,1.15,0,.035,.08,.035,brass);
  glow(f(0,.67,.3),.064,'#ffa744',.55);
}
function mill(f){
  cone(f,0,0,0,.31,.18,.77,cream,9);
  cone(f,0,.73,0,.26,0,.32,tileRed,9);
  box(f,0,.134,.268,.14,.25,.065,timber);
  for(const i of [-1,1])box(f,i*.132,.389,.201,.063,.1,.033,flame,1);
  rod(f(0,.68,0),f(0,.68,.34),.06,timber);
  for(let i=0;i<4;i++){
    const a=i*PI/2+.60;
    const q=(r,v)=>f(cos(a)*r-sin(a)*v,.68+sin(a)*r+cos(a)*v,.34);
    rod(q(0,0),q(.66,0),.022,timber);
    quad(q(.18,.015),q(.65,.015),q(.65,.147),q(.18,.082),pearl,.2);
    for(let j=0;j<4;j++)rod(q(.21+j*.14,0),q(.21+j*.14,.09+j*.018),.008,brass);
  }
  gem(f,0,.68,.36,.079,.079,.05,brass);
  lamp(f,.31,.28);
}
function observatory(f){
  cone(f,0,0,0,.466,.466,.11,slate,14);
  cone(f,0,.11,0,.385,.385,.36,cream,14);
  for(let j=0;j<12;j++){
    const x=.383*sin(j*PI/6),z=.383*cos(j*PI/6);
    box(f,x,.29,z,.073,.148,.073,0xffab33,1);
    glow(f(x*1.08,.29,z*1.08),.057,'#ff7820',.62);
  }
  cone(f,0,.468,0,.445,.445,.074,brass,14);
  gem(f,0,.555,0,.392,.393,.392,0x466699,14,10);
  const a=f(-.066,.687,0),b=f(.545,1.065,.234);
  rod(a,b,.105,0x233860,10);
  for(const i of [.25,.48,.91])rod(blend(a,b,i),blend(a,b,i+.07),.141,brass,10);
  rod(b,blend(a,b,1.025),.102,0x72f3ff,10,1);
  glow(b,.089,'#5ccfff',.62);
}
const crystalColours=[0x54fadd,0xff6bbf,0x7c96ff,0xffac43];
const shards=[[-.39,.05,.51],[-.15,-.11,.88],[.143,0,.63],[.384,.085,.39]];
function crystals(f){
  for(let j=0;j<4;j++){
    const [x,z,h]=shards[j],c=crystalColours[j];
    const shift=x*.52;
    const a=ring(f,x,0,z,.089,.09,5);
    const b=ring(f,x+shift,h*.70,z,.141,.134,5,.12);
    const tip=f(x+shift*1.34,h,z);
    for(let i=0;i<5;i++){
      const k=(i+1)%5;
      quad(a[i],a[k],b[k],b[i],mul(rgb(c),.63+.09*i),.45);
      tri(b[i],b[k],tip,blend(rgb(c),[255,255,255],.18+i*.12),.8);
    }
    glow(f(x+shift,h*.61,z+.12),.124,'#'+c.toString(16),.62);
  }
  for(let j=0;j<12;j++) {
    const a=j*2.4;
    gem(f,.47*sin(a),.08,.29*cos(a),.077,.105,.085,choose([0x6645c3,0x974399,0x336bab]),5,3);
  }
}
function peak(f,x,z,r,h,c){
  const base=ring(f,x,-.04,z,r,r,7);
  const snow=ring(f,x,h*.65,z,r*.34,r*.34,7,.12);
  for(let j=0;j<7;j++){
    const k=(j+1)%7,mid=blend(base[j],base[k],.5);
    const p=blend(mid,f(x,h,z),j%2===0?.44:.56);
    tri(base[j],base[k],p,c);
    tri(base[j],p,snow[j],c);tri(base[k],p,snow[k],c);
    tri(snow[j],p,snow[k],0xd6ddff);
    tri(snow[j],snow[k],f(x,h,z),0xfff5ef,.25);
  }
}
function summit(f){
  peak(f,-.32,-.12,.38,.75,0x756491);
  peak(f,.084,0,.45,1,0x685484);
  peak(f,.4,.137,.28,.51,0x967193);
  rod(f(.084,1,0),f(.084,1.33,0),.012,brass);
  tri(f(.084,1.33,0),f(.084,1.137,0),f(.409,1.258,.02),0xff5432,.65);
}
function gallery(f){
  for(let i=0;i<3;i++){
    const x=(i-1)*.36,y=.25+(i===1?.12:0),z=i===1?.03:-.09;
    box(f,x,y,z,.331,.44,.04,timber);
    box(f,x,y,z+.027,.304,.409,.024,cream);
    box(f,x,y+.018,z+.045,.265,.329,.02,[0xed7799,0x8067ce,0x268b99][i],.4);
    gem(f,x+.045,y+.088,z+.064,.05,.05,.012,flame,8,4,.82);
    tri(f(x-.131,y-.14,z+.06),f(x-.026,y+.07,z+.06),f(x+.131,y-.14,z+.06),slate);
  }
  for(const i of [-1,1])lamp(f,i*.425,.113,.65);
}
function beacon(f){
  cone(f,0,0,0,.32,.29,.12,slate,12);
  for(let i=0;i<5;i++){
    const r=.248-i*.021;
    cone(f,0,.12+i*.16,0,r,r-.021,.16,i%2?tileRed:pearl,12);
  }
  box(f,0,.204,.232,.098,.18,.048,timber);
  cone(f,0,.92,0,.236,.236,.065,slate,12);
  cone(f,0,.985,0,.149,.149,.211,0xffd04a,10,1);
  for(let i=0;i<6;i++){
    const a=i*TAU/6;
    rod(f(.155*sin(a),.985,.155*cos(a)),f(.155*sin(a),1.201,.155*cos(a)),.013,slate);
  }
  cone(f,0,1.2,0,.224,0,.188,tileRed,10);
  gem(f,0,1.392,0,.035,.071,.035,brass);
  glow(f(0,1.08,.18),.163,'#ffb439',.95);
  glow(f(0,1.08,-.18),.163,'#ffb439',.95);
}
// Terrain and sea
const places = [
  ['about',cottage],['education',college],['experience',mill],['projects',observatory],
  ['skills',crystals],['achievements',summit],['gallery',gallery],['contact',beacon]
].map(([id,build],index)=>({id,build,lon:(index+.5)*PI/4,lat:.52}));
function sea(){
  const count=72,n=40;
  const rows=Array.from({length:n+1},(_,i)=>Array.from({length:count},(_,j)=>{
    const polar=i===0||i===n;
    const v=sphere((j+(i%2)*.5+(polar?0:rand()*.46))*TAU/count,PI*((i+(polar?0:rand()*.41))/n-.5));
    return mul(v,polar?1:.998+rand()*.009);
  }));
  function ocean(a,b,c){
    const base=blend([18,61,132],[32,159,184],clamp((a[1]+.38)*.66+.21*rand(),0,1));
    tri(a,b,c,mul(base,.88+.15*rand()),.11);
  }
  for(let i=1;i<=n;i++)for(let j=0;j<count;j++){
    const k=(j+1)%count;
    ocean(rows[i-1][j],rows[i][j],rows[i-1][k]);
    ocean(rows[i][j],rows[i][k],rows[i-1][k]);
  }
  for(let j=0;j<440;j++){
    const f=local([0,0,0],sphere(rand()*TAU,Math.asin(2*rand()-1)));
    const w=.011+.02*rand(),y=1.006;
    quad(f(-w,y,0),f(0,y,.004),f(w,y,0),f(0,y,-.004),choose([0x71cfc9,0x91dbe0,0x4bbfc4]),.38);
  }
}
function pine(f,x,z,h,autumn) {
  const c=autumn?choose([0xb7374e,0xe6632e,0xea913b,0xc35374]):choose([0x166469,0x147465,0x1e7e68,0x449461,0x205569]);
  cone(f,x,0,z,h*.075,h*.046,h*.34,timber,5);
  for(let i=0;i<3;i++)cone(f,x,(.17+i*.21)*h,z,(.302-i*.05)*h,0,h*.48,mul(rgb(c),.86+i*.18),6,0,i*.3);
}
function island(up,s,build,rotation=0,theme=0) {
  const f=local(mul(up,1.035),up,rotation,s);
  const n=23,edge=[],cliff=[],foot=[],shore=[];
  for(let i=0;i<n;i++){
    const a=i*TAU/n,r=.84+.2*rand(),x=r*cos(a),z=r*sin(a);
    edge.push(f(x,0,z));cliff.push(f(x*1.013,-.084-rand()*.055,z*1.013));
    foot.push(f(x*1.122,-.84,z*1.122));
    shore.push(f(x*1.107,-.043/s-r*r*s*.59,z*1.107));
  }
  const grass=[0x65ac64,0x84b55d,0xbbad54,0x62aa78,0x508890,0x738980,0xa1ae61,0x76b47a][theme];
  const row=ring(f,0,0,0,.52,.52,n);
  cap(row,f(0,0,0),grass);
  for(let i=0;i<n;i++) {
    const k=(i+1)%n;
    // The rim winds in the opposite direction to ring().
    const j=(n+Math.round(n/4)-i)%n;
    quad(edge[i],edge[k],row[(j+n-1)%n],row[j],mul(rgb(grass),.92+rand()*.16));
    quad(edge[i],edge[k],cliff[k],cliff[i],mul(rgb(grass),.69));
    tri(cliff[i],cliff[k],foot[i],choose([0xa67a64,0xae8076,0x7f6166]));
    tri(foot[i],cliff[k],foot[k],choose([0x775878,0x544d65]));
    quad(cliff[i],cliff[k],shore[k],shore[i],0xffc580);
  }
  // Cast a soft pool of shade beneath the focal object.
  if(build){
    cap(ring(f,.052,.003,.023,.543,.334,13),f(.052,.003,.023),mul(rgb(grass),.71));
    for(let i=0;i<4;i++)box(f,.031*sin(i*2),.006,.489+i*.101,.171,.009,.076,0xefd195);
    build(f);
  }
  for(let j=0;j<16;j++){
    const a=(j+rand()*.6)*TAU/16;
    if(build && abs(a-PI)<.52)continue;
    let d=build?.685+.107*rand():.75*sqrt(rand());
    const x=sin(a)*d,z=-cos(a)*d;
    if(build && z>.18 || rand()<.17){
      const h=rand()*.11+.067;
      gem(f,x,.045,z,h,h*.72,h*.934,choose([0x638958,0x91c659,0xeeb947,0x409168,0x99818c]),5,3);
    } else if(theme===6||rand()<.19){
      const h=.31+rand()*.27;
      cone(f,x,0,z,.037,.025,h*.69,timber,6);
      gem(f,x,h*.76,z,h*.367,h*.37,h*.41,choose(theme===6?[0xff969d,0xfeadd5,0xfc757e]:[0xc9c14e,0xff9541,0xef6d40]),6,4);
    } else pine(f,x,z,.29+rand()*.48,theme===2);
  }
  // Small flowers and golden path lights break up the silhouette.
  if(build)for(let i=0;i<23;i++){
    const x=(rand()-.5)*1.33,z=.35+rand()*.25;
    if(abs(x)<.18)continue;
    gem(f,x,.033,z,.026,.041,.026,choose([0xffd149,0xff7759,0xfff5bd]),4,2,.58);
  }
  if(build && theme!==6)lamp(f,-.496,.344,.28);
  return f;
}
function sailboat(lon,lat,rotation,scale){
  const u=sphere(lon,lat),f=local(mul(u,1.006),u,rotation,scale);
  box(f,0,0,0,.6,.145,.24,0xbe5f38);
  for(let j of [-1,1]) {
    tri(f(j*.29,.07,-.12),f(j*.29,.07,.12),f(j*.49,.07,0),0xf7b456);
    for(let k of [-1,1])tri(f(j*.295,.07,k*.12),f(j*.295,-.06,k*.12),f(j*.49,.07,0),tileRed);
  }
  rod(f(0,.06,0),f(0,.92,0),.019,timber);
  tri(f(-.02,.85,0),f(-.02,.17,0),f(-.38,.17,.06),0xffe4ac,.65);
  tri(f(.03,.713,0),f(.03,.17,0),f(.341,.17,.045),0xffa153,.55);
  tri(f(0,.97,0),f(0,.84,0),f(-.17,.93,0),tileRed);
}
function landscape(){
  sea();
  for(const [i,place] of places.entries()){
    const u=sphere(place.lon,place.lat);
    place.frame=island(u,.31,place.build,0,i);
    place.point=place.frame(0,.45,0);
  }
  for(let j=0;j<9;j++) {
    const lon=TAU*j/9;
    island(sphere(lon,-.28+rand()*.28),.22+rand()*.084,j%3===0?cabinlet:null,0,j%4);
    island(sphere(lon+.13,-.94+rand()*.3),.17+rand()*.133,j%2===1?mountains:null,0,j%6);
  }
  island([0,-1,0],.34,summit,0,5);
  island([0,1,0],.295,cottage,-.43,1);
  for(let j=0;j<6;j++)sailboat(j*TAU/6+.08,1+rand()*.15,rand()*PI,.116+.067*rand());
  for(let j=0;j<12;j++)sailboat(j*TAU/12,-.44+rand()*.06,rand()*PI,.15);
  function mountains(f){peak(f,-.13,0,.51,.79,0x695988);peak(f,.231,.181,.38,.548,0xad7c92)}
  function cabinlet(f){cabin(f,0,0,1.14,0x734088)}
}
// Orthographic 3D rasterizer. A depth buffer keeps overlapping islands,
// trees and paths in order even on phones with WebGL turned off.
function renderer(canvas,mesh) {
  const ctx=canvas.getContext('2d',{alpha:true});
  let pixels,zbuffer,frame,width,height;
  function fit(w,h) {
    if(width===w&&height===h)return;
    width=canvas.width=w;height=canvas.height=h;
    frame=ctx.createImageData(w,h);
    pixels=new Uint32Array(frame.data.buffer);
    zbuffer=new Float32Array(w*h);
  }
  function fill(x0,y0,z0,x1,y1,z1,x2,y2,z2,ink) {
    const minX=max(0,Math.ceil(min(x0,x1,x2))),maxX=min(width-1,Math.floor(max(x0,x1,x2)));
    const minY=max(0,Math.ceil(min(y0,y1,y2))),maxY=min(height-1,Math.floor(max(y0,y1,y2)));
    if(minX>maxX||minY>maxY)return;
    const ax=x1-x0,ay=y1-y0,bx=x2-x0,by=y2-y0,det=ax*by-bx*ay;
    if(abs(det)<.0001)return;
    const du=by/det,dv=-ay/det,fu=-bx/det,fv=ax/det;
    let u0=(minX-x0)*du+(minY-y0)*fu,v0=(minX-x0)*dv+(minY-y0)*fv;
    for(let y=minY;y<=maxY;y++,u0+=fu,v0+=fv){
      let u=u0,v=v0,i=y*width+minX;
      for(let x=minX;x<=maxX;x++,u+=du,v+=dv,i++) {
        if(u<-.00001||v<-.00001||u+v>1.00001)continue;
        const z=z0+u*(z1-z0)+v*(z2-z0);
        if(z>zbuffer[i]){zbuffer[i]=z;pixels[i]=ink}
      }
    }
  }
  function paint(view,fast=false) {
    const {w,h,cx,cy,R,right,up,front} = view;
    const dpr=min(fast?1:2.4, (fast?840:2050)/max(w,h));
    fit(Math.round(w*dpr),Math.round(h*dpr));
    pixels.fill(0);zbuffer.fill(-10);
    const scale=R*dpr,ox=cx*dpr,oy=cy*dpr;
    const [a,b,c]=right,[d,e,f]=up,[g,i,j]=front;
    for(let t=0;t<mesh.length;t+=16) {
      let x=mesh[t],y=mesh[t+1],z=mesh[t+2];
      let z0=g*x+i*y+j*z;
      const x0=ox+(a*x+b*y+c*z)*scale,y0=oy-(d*x+e*y+f*z)*scale;
      x=mesh[t+3];y=mesh[t+4];z=mesh[t+5];
      const x1=ox+(a*x+b*y+c*z)*scale,y1=oy-(d*x+e*y+f*z)*scale,z1=g*x+i*y+j*z;
      x=mesh[t+6];y=mesh[t+7];z=mesh[t+8];
      const x2=ox+(a*x+b*y+c*z)*scale,y2=oy-(d*x+e*y+f*z)*scale,z2=g*x+i*y+j*z;
      x=mesh[t+9];y=mesh[t+10];z=mesh[t+11];
      const nz=g*x+i*y+j*z,sgn=nz>0?1:-1;
      const nx=sgn*(a*x+b*y+c*z),ny=sgn*(d*x+e*y+f*z);
      const shine=mesh[t+15],diff=max(0,-nx*.55+ny*.73+abs(nz)*.4);
      const top=clamp((oy*3-y0-y1-y2)/scale/3,-1,1);
      const sun=.68+top*.11+.46*diff;
      const rim=(1-abs(nz))**3*.4;
      const r=min(255,mesh[t+12]*mix(sun,1,shine)+9+rim*53);
      const green=min(255,mesh[t+13]*mix(sun-.03,1,shine)+4+rim*28);
      const blue=min(255,mesh[t+14]*mix(.86+diff*.17,1,shine)+16-11*diff+rim*90);
      fill(x0,y0,z0,x1,y1,z1,x2,y2,z2,0xff000000|(blue<<16)|(green<<8)|r);
    }
    ctx.putImageData(frame,0,0);
    ctx.save();ctx.scale(dpr,dpr);ctx.globalCompositeOperation='lighter';
    for (const {p,r,colour,strength} of lights) {
      const x=cx+dot(p,right)*R,y=cy-dot(p,up)*R;
      const z=dot(p,front),sx=Math.round(x*dpr),sy=Math.round(y*dpr);
      if(sx<0||sx>=width||sy<0||sy>=height||z<zbuffer[sy*width+sx]-.025)continue;
      const radius=r*R;
      const halo=ctx.createRadialGradient(x,y,0,x,y,radius);
      halo.addColorStop(0,colour+'da');halo.addColorStop(.24,colour+'58');halo.addColorStop(1,colour+'00');
      ctx.globalAlpha=strength;ctx.fillStyle=halo;ctx.fillRect(x-radius,y-radius,radius*2,radius*2);
    }
    ctx.restore();
  }
  return paint;
}
// Paint the distant sky once. Only the stars in front of it need to move.
function sky(w,h,day){
  const canvas=$('#sky'),c=canvas.getContext('2d'),dpr=min(2,devicePixelRatio);
  canvas.width=w*dpr;canvas.height=h*dpr;c.scale(dpr,dpr);
  seed=2660;
  function haze(x,y,r,colour,amount) {
    const grad=c.createRadialGradient(x,y,0,x,y,r);
    grad.addColorStop(0,colour);grad.addColorStop(1,colour+'00');
    c.fillStyle=grad;c.globalAlpha=amount;c.fillRect(x-r,y-r,2*r,2*r);c.globalAlpha=1;
  }
  const grad=c.createLinearGradient(0,0,0,h);
  (day?['#98c7e4','#b8ddf4','#f9e4c7','#ffd3ae']:['#100e29','#241745','#55305e','#221633']).forEach((v,i)=>grad.addColorStop(i/3,v));
  c.fillStyle=grad;c.fillRect(0,0,w,h);
  haze(w*.72,h*.57,h*.72,day?'#ffffff':'#fa7050',.32);
  haze(w*.17,h*.53,h*.68,day?'#fbfaff':'#6855dd',.45);
  haze(w*.5,h*.65,h*.44,day?'#ffebb4':'#ed8649',.3);
  // A curved band of dust behind the far stars.
  for(let i=0;i<400;i++){
    const u=rand(),v=.58-u*.43+.15*sin(5*u)+(rand()+rand()-1)*.23;
    haze(u*w,v*h,(.025+rand()*.102)*h,choose(day?['#f6f8ff','#fff1c6']:['#917aff','#ff698a','#fa9987']),rand()*.063);
  }
  for(let i=0;i<w*h/590;i++){
    const x=rand()*w,y=rand()*h,r=.27+rand()**6*1.31;
    c.fillStyle=choose(day?['#fff','#fff8d1']:['#fff5cd','#ffe5c1','#e1dbff','#ffeada']);
    c.globalAlpha=.18+rand()*.73;
    if(i%39===0){
      const s=r*2.5+1.2;
      c.beginPath();c.moveTo(x,y-s*1.5);c.quadraticCurveTo(x,y,x+s,y);
      c.quadraticCurveTo(x,y,x,y+s*1.5);c.quadraticCurveTo(x,y,x-s,y);
      c.quadraticCurveTo(x,y,x,y-s*1.5);c.fill();haze(x,y,s*3,'#ffb35b',.4);
    }else{c.beginPath();c.arc(x,y,r,0,TAU);c.fill()}
  }
  c.globalAlpha=1;
  for(const [u,v,size] of [[.09,.32,.1],[.85,.15,.068],[.72,.82,.06]]) {
    const x=u*w,y=v*h,r=size*min(w,h);
    const tail=c.createLinearGradient(x,y,x+r*1.2,y-r*.62);
    tail.addColorStop(0,'#fff6d7cc');tail.addColorStop(1,'#ffffff00');
    c.fillStyle=tail;c.beginPath();c.moveTo(x,y);c.lineTo(x+1.2*r,y-.62*r);
    c.lineTo(x+2,y+1);c.fill();haze(x,y,6,'#ffdda6',.7);
  }
  // Distant ringed moon and its illuminated horizon.
  if(w>h*1.23 && h>535){
    c.save();
    c.translate(w*.166,h*.208);
    c.rotate(-.38);
    const r=min(w*.028,h*.042);
    haze(0,0,r*3,'#ffba88',.21);
    function orbit(start){
      c.beginPath();c.ellipse(0,0,r*1.89,r*.34,0,start,start+PI);
      c.lineWidth=r*.092;c.strokeStyle='#ffd8a6ce';c.stroke();
      c.beginPath();c.ellipse(0,0,r*2.1,r*.415,0,start,start+PI);
      c.lineWidth=.65;c.stroke();
    }
    orbit(PI);
    const surface=c.createRadialGradient(-r*.57,-r*.81,0,-r*.29,-r*.36,r*1.45);
    surface.addColorStop(0,'#fff1a0');surface.addColorStop(.32,'#f8a782');
    surface.addColorStop(.66,'#aa597e');surface.addColorStop(1,'#502c62');
    c.fillStyle=surface;c.beginPath();c.arc(0,0,r,0,TAU);c.fill();
    orbit(0);c.restore();
  }
  // Rounded cloud banks. Give each puff a continuous base.
  for(let i=0;i<5;i++){
    const level=i*.055;
    const colour=day?['#ffcea2','#ffe1b9','#ffe8d8','#fff3de','#fffafa'][i]:['#e38981','#aa5680','#713d76','#45285f','#281b47'][i];
    const light=day?'#fff9e9':['#ffd095','#ffad8e','#ea7781','#ad6388','#6c467a'][i];
    const bg=c.createLinearGradient(0,h*(.6+level),0,h*(1+level));
    bg.addColorStop(0,light);bg.addColorStop(.36,colour);bg.addColorStop(1,day?'#faf6ff':'#1d163b');
    c.fillStyle=bg;
    let x=-h*.05;
    while(x<w+h*.07) {
      const y=(.701+level+.156*sin(PI*x/w)+.034*sin(x*.012+2*i)+.016*rand())*h;
      const r=(.035+.069*rand())*min(h,w);
      c.beginPath();c.moveTo(x-r,h*1.4);c.lineTo(x-r,y);
      c.arc(x,y,r,PI,2*PI);c.bezierCurveTo(x+r,y+r*.53,x+r*.77,y+.66*r,x+.87*r,h*1.4);c.fill();
      x+=r*.89;
    }
  }
  haze(w*.46,h*.89,h*.45,day?'#fff5de':'#ed8677',.19);
}
function makePlanet(){
  const canvas=$('#globe'),stage=$('#stage'),overlay=$('#lights'),ctx=overlay.getContext('2d');
  landscape();
  const mesh=new Float32Array(faces);
  faces.length=0;
  const draw=renderer(canvas,mesh);
  const pins=$('#pins'),crystalPins=$('#crystal-pins'),skills=$$('.skills article');
  for(const p of places){
    p.title=$('h2',chapter(p.id)).textContent;
    p.pin=document.createElement('a');
    p.pin.className='pill';p.pin.href='#'+p.id;
    p.pin.dataset.section=p.id;
    p.pin.innerHTML=svg(chapter(p.id).dataset.icon)+p.title;
    pins.append(p.pin);
  }
  const gems=document.createElement('div');
  gems.className='skills-nav';gems.setAttribute('role','group');gems.setAttribute('aria-label','Select a skill group');
  $('.skills').before(gems);
  function selectCrystal(index) {
    skills.forEach((el,i)=>{
      el.hidden=i!==index;
      gems.children[i].setAttribute('aria-pressed',i===index);
      crystalPins.children[i].setAttribute('aria-pressed',i===index);
    });
  }
  skills.forEach((el,i)=>{
    const color='#'+crystalColours[i].toString(16);
    const label=$('h3',el).textContent;
    for(const container of [gems,crystalPins]){
      const button=document.createElement('button');
      button.title=label;button.setAttribute('aria-label',label);
      button.onclick=()=>selectCrystal(i);
      if(container===gems)button.innerHTML='<svg viewBox="0 0 32 48" style="color:'+color+'"><path fill="currentColor" d="M2 13 16 0 30 13 27 38 16 48 5 38Z"/><path fill="#fff9" d="M2 13 16 0 11 17Z"/><path fill="#fff5" d="M16 0 30 13 11 17Z"/><path fill="#22133e68" d="M30 13 27 38 16 48 20 35Z"/><path fill="#33125e50" d="M2 13 11 17 16 48 5 38Z"/></svg>';
      container.append(button);
    }
  });
  const sparks=$('#fireflies');
  for(let i=0;i<40;i++){
    const particle=document.createElement('i');
    particle.style.cssText='left:'+rand()*100+'%;top:'+rand()*96+'%;animation-delay:'+(-rand()*7)+'s;animation-duration:'+(3+rand()*6)+'s';
    sparks.append(particle);
  }
  function release(){
    const n=sparks.querySelectorAll('b').length;
    if(n>=10)sparks.querySelector('b').remove();
    const lantern=document.createElement('b');
    lantern.style.cssText='left:'+((n%2?74:4)+rand()*21)+'%;top:'+(10+rand()*47)+'%;animation-delay:'+(-rand()*9)+'s';
    sparks.append(lantern);
  }
  for(let i=0;i<min(lanterns,10);i++)release();
  const initial={lon:0,lat:1.32,zoom:1,focus:0};
  let camera={...initial},goal={...initial},animation=null,selected,view,slots=[];
  let width,height,short,mobile,day,ratio,redraw;
  const pointer=new Map();
  function measure(){
    width=stage.clientWidth;height=stage.clientHeight;
    short=height<561&&width>height;
    mobile=width<=800&&!short;
    day=root.dataset.theme==='light';
    ratio=min(2,devicePixelRatio);
    overlay.width=width*ratio;overlay.height=height*ratio;ctx.setTransform(ratio,0,0,ratio,0,0);
    sky(width,height,day);
  }
  const project=p=>[view.ox+view.R*dot(p,view.right),view.oy-view.R*dot(p,view.up),dot(p,view.front)];
  function render(fast){
    const {lon,lat,zoom,focus}=camera;
    if(home.hidden || !width || !height)return;
    const front=sphere(lon,lat),right=[cos(lon),0,-sin(lon)],up=cross(front,right);
    const r0=mobile?min(.329*width,.231*height):min(.256*height,.265*width);
    const r1=mobile?min(.81*width,.405*height):min(.735*width,.956*height);
    const R=mix(r0,r1,focus)*zoom;
    const ox=mix(width*.5,width*(mobile?.5:short?.24:.26),focus);
    const oy=mix(height*(mobile?.508:.535),height*(mobile?.225:.51)+.883*R,focus);
    // Crop the backing store as the camera closes in on one location.
    const left=max(0,Math.floor(ox-R*1.55)),top=max(0,Math.floor(oy-R*1.55));
    const w=min(width,Math.ceil(ox+R*1.55))-left,h=min(height,Math.ceil(oy+R*1.55))-top;
    view={front,right,up,ox,oy,R,cx:ox-left,cy:oy-top,w,h};
    canvas.style.transform='translate('+left+'px,'+top+'px)';
    canvas.style.width=w+'px';canvas.style.height=h+'px';
    draw(view,fast);
    placeLabels();
    details();
  }
  function placeLabels(){
    slots=[];
    if(selected){
      if(selected.id==='skills'){
        shards.forEach(([x,z,h],i)=>{
          const [a,b]=project(selected.frame(x*1.54,h*.72,z));
          crystalPins.children[i].style.transform='translate('+a+'px,'+b+'px)';
        });
      }
      return;
    }
    const {ox,oy}=view;
    const projs=places.map(p=>({p,v:project(p.point)}));
    // Distribute four labels per side. Sorting in screen space prevents
    // labels crossing each other and keeps all links reachable at any zoom.
    projs.sort((a,b)=>a.v[0]-b.v[0]);
    for(let side=0;side<2;side++){
      const group=projs.slice(side*4,side*4+4).sort((a,b)=>a.v[1]-b.v[1]);
      group.forEach(({v,p},i)=>{
        const edge=i===0||i===3;
        const sign=side?1:-1;
        const rr=mobile?min(width*.329,height*.231):min(height*.302,width*.265);
        const dx=mobile?(edge?.236:.368)*width:rr*(edge?1.08:1.43)+(edge?22:28);
        const dy=mobile?min(height*(height<740?.254:.277),width*.637):rr*(short?1.04:1.012);
        const half=p.pin.offsetWidth/2+9;
        const x=clamp(ox+sign*dx,half,width-half);
        const y=oy+dy*(edge?1:mobile?.648:.437)*(i>1?1:-1);
        p.pin.style.transform='translate('+x.toFixed(1)+'px,'+y.toFixed(1)+'px)';
        slots.push({p,v,x,y,sign});
      });
    }
  }
  function details(){
    ctx.clearRect(0,0,width,height);
    if(selected)return;
    for(const {p,v:[px,py,z],x,y,sign} of slots){
      const front=z>0;
      if(!front||px<0||px>width||py<0||py>height)continue;
      const active=p.pin.matches(':hover,:focus-visible');
      ctx.lineWidth=active?1.8:1;ctx.strokeStyle=day?'#462c55aa':active?'#fff3c9':'#ffe9b892';
      ctx.beginPath();ctx.moveTo(px,py);
      ctx.lineTo(px+(x-px)*.68,y);ctx.lineTo(x,y);ctx.stroke();
      ctx.beginPath();ctx.arc(px,py,active?8:5.8,0,TAU);ctx.fillStyle='#4d2c4d99';ctx.fill();ctx.stroke();
      ctx.beginPath();ctx.arc(px,py,active?4.2:3.2,0,TAU);ctx.fillStyle='#ffe59d';ctx.fill();
    }
  }
  function move(next,duration=750) {
    cancelAnimationFrame(animation);cancelAnimationFrame(redraw);
    const start={...camera};
    goal={...camera,...next};
    goal.lon=start.lon+Math.atan2(sin(goal.lon-start.lon),cos(goal.lon-start.lon));
    const then=performance.now();
    function animate(now){
      const k=prefersStill.matches||!duration?1:clamp((now-then)/duration,0,1);
      const ease=k<.5?4*k**3:1-(-2*k+2)**3/2;
      for(const key of Object.keys(start))camera[key]=mix(start[key],goal[key],ease);
      render(k<1);
      if(k<1)animation=requestAnimationFrame(animate);
      else {animation=null;crystalPins.hidden=selected?.id!=='skills'}
    }
    if(!duration||prefersStill.matches)animate(then);else animation=requestAnimationFrame(animate);
  }
  function visit(id,instant=false) {
    const place=places.find(p=>p.id===id);
    selected=place;
    crystalPins.hidden=true;
    if(home.hidden)return;
    if(!width || width!==stage.clientWidth || height!==stage.clientHeight || day!==(root.dataset.theme==='light'))measure();
    if(place) {
      const index=places.indexOf(place);
      for(const [el,step] of [[$('#previous'),-1],[$('#next'),1]]) {
        const dest=places[(index+step+8)%8];
        el.href='#'+dest.id;
        el.innerHTML=step<0?svg('arrow')+dest.title:dest.title+svg('arrow');
      }
      if(id==='skills')selectCrystal(0);
    }
    move(place?{lon:place.lon,lat:place.lat-1.03,zoom:1,focus:1}:initial,instant||!view?0:800);
  }
  function zoom(factor){
    const z=clamp(goal.zoom*factor,.58,2.15);
    if(z!==goal.zoom)move({zoom:z},205);
  }
  $('#in').onclick=()=>zoom(1.23);
  $('#out').onclick=()=>zoom(1/1.23);
  $('#reset').onclick=()=>move(initial,600);
  stage.onwheel=e=>{
    if(e.ctrlKey||e.metaKey||selected)return;
    e.preventDefault();zoom(Math.exp(-clamp(e.deltaY,-150,150)*.002));
  };
  stage.onkeydown=e=>{
    if(selected)return;
    const terms={ArrowLeft:[.27,0],ArrowRight:[-.27,0],ArrowUp:[0,.22],ArrowDown:[0,-.22]};
    if(Object.hasOwn(terms,e.key)){
      e.preventDefault();
      const [dx,dy]=terms[e.key];
      move({lon:goal.lon+dx,lat:clamp(goal.lat+dy,-1.52,1.53)},240);
    }
    if(e.key==='+'||e.key==='=')zoom(1.2);
    if(e.key==='-')zoom(1/1.2);
    if(e.key==='Home')move(initial);
  };
  let travel=0;
  const distance=()=>{const [a,b]=pointer.values();return Math.hypot(a.x-b.x,a.y-b.y)};
  stage.onpointerdown=e=>{
    if(selected||e.button!==0||camera.focus>0)return;
    cancelAnimationFrame(animation);
    stage.setPointerCapture(e.pointerId);
    if(!pointer.size)travel=0;
    pointer.set(e.pointerId,{x:e.clientX,y:e.clientY});
  };
  stage.onpointermove=e=>{
    if(!pointer.has(e.pointerId)||selected||!view)return;
    const prev=pointer.get(e.pointerId);
    const was=pointer.size===2?distance():0;
    pointer.set(e.pointerId,{x:e.clientX,y:e.clientY});
    const dx=e.clientX-prev.x,dy=e.clientY-prev.y;
    travel+=abs(dx)+abs(dy);
    if(was)camera.zoom=clamp(camera.zoom*distance()/was,.58,2.15);
    else {
      camera.lon-=dx/view.R*1.25;camera.lat=clamp(camera.lat+dy/view.R,-1.52,1.53);
    }
    goal={...camera};
    cancelAnimationFrame(redraw);
    redraw=requestAnimationFrame(()=>render(true));
  };
  stage.onpointercancel=stage.onpointerup=e=>{
    if(!pointer.delete(e.pointerId)||pointer.size||home.hidden)return;
    cancelAnimationFrame(redraw);
    if(travel<7 && e.type==='pointerup') {
      let best=.335*view.R,hit;
      for(const {v:[x,y,z],p} of slots) {
        const dist=Math.hypot(x-e.clientX,y-e.clientY);
        if(z>0 && dist<best){best=dist;hit=p}
      }
      if(hit)location.hash=hit.id;
    }
    render(false);
  };
  pins.onpointerover=pins.onpointerout=()=>details();
  function refresh(){
    if(home.hidden || !stage.clientWidth || !stage.clientHeight)return;
    measure();render(false);
  }
  window.addEventListener('resize',refresh);
  new MutationObserver(refresh).observe(root,{attributeFilter:['data-theme']});
  function suspend(){
    pointer.clear();cancelAnimationFrame(animation);cancelAnimationFrame(redraw);
    crystalPins.hidden=true;
  }
  document.fonts.ready.then(()=>{ if(view&&!home.hidden){placeLabels();details()} });
  return {visit,suspend,release};
}
if ($('#globe').getContext('2d')) startPlanet(makePlanet());
})();
