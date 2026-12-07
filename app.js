const $=selector=>document.querySelector(selector);
const root=document.documentElement;
const media=matchMedia('(prefers-reduced-motion: reduce)');
let moving=!media.matches;
let smooth=null,animations=null;
gsap.registerPlugin(ScrollTrigger);
// Keep the real words in flow and in the accessibility tree. Only the painted
// glyphs change, so typing cannot shift the layout or trigger live announcements.
const readouts = new Map();
let chapterObserver;
const glyphs = '0123456789/|:+=';
function playReadout(element, mode) {
 if (!element || !moving) return;
 readouts.get(element)?.();
 const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
 const originals = [];
 while (walker.nextNode()) if (walker.currentNode.textContent.trim()) originals.push(walker.currentNode);
 const words = [];
 const replacements = [];
 let length = 0;
 for (const original of originals) {
  const fragment = document.createDocumentFragment();
  for (const token of original.data.split(/(\s+)/).filter(Boolean)) {
   if (!token.trim()) { fragment.append(token); continue; }
   const span = document.createElement('span');
   span.className = 'readout-word';
   span.textContent = token;
   span.dataset.glyphs = '';
   words.push({span, token, offset:length});
   length += token.length;
   fragment.append(span);
  }
  const nodes = Array.from(fragment.childNodes);
  original.replaceWith(fragment);
  replacements.push({original,nodes});
 }
 if (!length) return;
 let frame, lastTick=-1;
 function finish() {
  cancelAnimationFrame(frame);
  for (const {original,nodes} of replacements) {
   nodes[0].replaceWith(original);
   nodes.slice(1).forEach(node=>node.remove());
  }
  readouts.delete(element);
 }
 readouts.set(element,finish);
 const start=performance.now();
 const duration=Math.min(6400,Math.max(2000,length*(mode==='type'?150:125)));
 function paint(now) {
  const elapsed=now-start;
  if(elapsed>=duration){finish();return}
  const tick=Math.floor(elapsed/100);
  if(tick!==lastTick){
   lastTick=tick;
   const locked=Math.floor(length*elapsed/duration);
   for(const {span,token,offset} of words){
    const count=Math.max(0,Math.min(token.length,locked-offset));
    const drum=mode==='decode'&&locked>=offset-2&&count<token.length;
    span.dataset.glyphs=token.slice(0,count)+(drum?glyphs[(tick+offset)%glyphs.length]:'');
    span.classList.toggle('typing-head',mode==='type'&&locked>=offset&&count<token.length);
   }
  }
  frame=requestAnimationFrame(paint);
 }
 paint(start);
}
function setEditorialMotion(on){
 chapterObserver?.disconnect();
 for(const stop of [...readouts.values()])stop();
 document.querySelectorAll('.scanning').forEach(el=>el.classList.remove('scanning'));
 if(!on)return;
 chapterObserver=new IntersectionObserver(entries=>{
  for(const entry of entries){
   if(!entry.isIntersecting)continue;
   const el=entry.target;
   chapterObserver.unobserve(el);
   if(el.matches('.art'))el.classList.add('scanning');
   else playReadout(el,el.matches('h1,h2')?'decode':'type');
  }
 },{threshold:.12});
 document.querySelectorAll('.hero h1,.hero .kicker,.chapter h2,.chapter>.rule>span:first-child,.project .art').forEach(el=>chapterObserver.observe(el));
}

function setupMotion(on){
 moving=on;root.dataset.motion=on?'on':'off';
 animations?.revert();smooth?.destroy();smooth=null;
 if(on){
  smooth=new Lenis({autoRaf:true,anchors:{offset:-88},smoothWheel:true,prevent:el=>el.closest('dialog')!==null});
  smooth.on('scroll',ScrollTrigger.update);
  animations=gsap.context(()=>{
   gsap.utils.toArray('[data-count]').forEach(el=>{const counter={value:0};gsap.to(counter,{value:Number(el.dataset.count),duration:1.3,onUpdate:()=>el.textContent=Math.round(counter.value).toLocaleString('en-US'),scrollTrigger:{trigger:el,start:'top 95%',once:true}})});
  });
 }else document.querySelectorAll('[data-count]').forEach(el=>el.textContent=Number(el.dataset.count).toLocaleString('en-US'));
 setEditorialMotion(on);
 window.dispatchEvent(new Event('motionchange'));
}
setupMotion(moving);
media.addEventListener('change',event=>setupMotion(!event.matches));
const menu=$('.menu-toggle'),nav=$('nav');
function closeMenu(){nav.classList.remove('open');menu.setAttribute('aria-expanded','false')}
menu.onclick=()=>menu.setAttribute('aria-expanded',String(nav.classList.toggle('open')));
nav.addEventListener('click',closeMenu);document.addEventListener('keydown',e=>{if(e.key==='Escape')closeMenu()});

addEventListener('scroll',()=>{const y=scrollY,max=root.scrollHeight-innerHeight;$('.progress').style.transform='scaleX('+(max>0?y/max:0)+')';},{passive:true});
const modes=[['Structure','Where I start.','I start with what someone needs to do, then follow that action through the interface, API, and data model.'],['Presence','What interests me.','In a shared room, two people can see different things at the same moment. I like working out how to bring their views back into sync.'],['Review','What earns my trust.','I want to know how code behaves when a request repeats, a dependency changes, or an assumption stops holding. That’s where I look for a useful test.']];
document.querySelectorAll('.signal-tabs button').forEach((button,index)=>button.onclick=()=>{
 readouts.get(document.querySelector('#signal-title'))?.();
 const [word,title,body]=modes[index];$('.signal').dataset.mode=index;$('#signal-index').textContent='0'+(index+1)+' / 03';$('#signal-word').textContent=word;$('#signal-title').textContent=title;$('#signal-body').textContent=body;
 document.querySelectorAll('.signal-tabs button').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
 playReadout(document.querySelector('#signal-title'),'type');
});
document.querySelectorAll('details').forEach(el=>el.addEventListener('toggle',()=>ScrollTrigger.refresh()));
$('#copy-email').onclick=async()=>{try{await navigator.clipboard.writeText('kanakchauhan9822@gmail.com');$('#copy-status').textContent='Email copied.'}catch{$('#copy-status').textContent='kanakchauhan9822@gmail.com'}};

// Offscreen labels use their static face. Hidden tabs suspend the readouts, too.
const wave = $('.signal-wave');
wave.pauseAnimations();
for (const [index, strand] of Array.from(wave.querySelectorAll('polyline')).entries()) {
 const frames = [];
 const steps = 24;
 for (let frame = 0; frame < steps; frame++) {
  const phase = 2 * Math.PI * frame / steps;
  const points = Array.from(strand.points, ({x}) => {
   const t = x / wave.viewBox.baseVal.width;
   const envelope = Math.sin(Math.PI * t) ** 1.4;
   const y = 91 + 56 * envelope * Math.sin(2 * Math.PI * t + index * .22 - phase);
   return x + ',' + y.toFixed(1);
  });
  frames.push(points.join(' '));
 }
 const flow = document.createElementNS(wave.namespaceURI, 'animate');
 flow.setAttribute('attributeName', 'points');
 flow.setAttribute('dur', '6s');
 flow.setAttribute('repeatCount', 'indefinite');
 flow.setAttribute('values', [...frames, frames[0]].join(';'));
 strand.append(flow);
}
let waveVisible = false;
function syncWave() {
 if (moving && waveVisible && !document.hidden) wave.unpauseAnimations();
 else wave.pauseAnimations();
}
new IntersectionObserver(([entry]) => {
 waveVisible = entry.isIntersecting;
 syncWave();
}).observe(wave);
window.addEventListener('motionchange', syncWave);
document.addEventListener('visibilitychange', syncWave);

const visibleReels = new Set();
function syncReels(){
 for(const reel of visibleReels) reel.classList.toggle('in-view',!document.hidden);
}
const reelObserver=new IntersectionObserver(entries=>{
 for(const {target,isIntersecting} of entries){
  if(isIntersecting)visibleReels.add(target);
  else{visibleReels.delete(target);target.classList.remove('in-view')}
 }
 syncReels();
});
document.querySelectorAll('.label-reel').forEach(reel=>reelObserver.observe(reel));
document.addEventListener('visibilitychange',syncReels);
