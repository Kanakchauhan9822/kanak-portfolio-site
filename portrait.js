// The silhouette is traced around the supplied 400 × 400 photo. All facial detail
// comes from its original pixels, including in the non-WebGL rendering path.
const plane = document.querySelector('.portrait-plane');
const photo = plane.querySelector('img');
const dots = document.querySelector('#portrait-dots');
await photo.decode();
const sampler = document.createElement('canvas');
sampler.width = sampler.height = 400;
const context = sampler.getContext('2d', {willReadFrequently:true});
const outline = new Path2D(document.querySelector('#face-outline').getAttribute('d'));
context.clip(outline);
context.drawImage(photo,0,0,400,400);
const rgba = context.getImageData(0,0,400,400).data;
const fallback = dots.getContext('2d');
dots.width = dots.height = 800;
const positions=[], colors=[], seeds=[];
let randomSeed=221;
function random(){randomSeed=(Math.imul(randomSeed,1664525)+1013904223)>>>0;return randomSeed/4294967296;}
for(let row=0;row<400;row+=1.23){
 for(let col=0;col<400;col+=1.23){
  const x=col+(random()-.5)*.97,y=row+(random()-.5)*.97, ix=Math.floor(x), iy=Math.floor(y);
  if(ix<0||ix>=400||iy<0||iy>=400) continue;
  const i=4*(iy*400+ix);
  if(rgba[i+3]<140)continue;
  const lum=(rgba[i]*.28+rgba[i+1]*.62+rgba[i+2]*.1)/255;
  const strength=Math.min(1,(.08+Math.pow(lum,.9)*1.24)*(.43+.85*random()));
  const edge= ix>185 && rgba[i+2*4+3]<190;
  const color=edge?[strength*1.12,strength*.59,strength*.28]:[strength,strength*.975,strength*.94];
  positions.push((x-200)/200,(200-y)/200,0);
  colors.push(...color);seeds.push(random());
  fallback.fillStyle='rgb('+color.map(c=>Math.round(Math.min(c,1)*255)).join(',')+')';
  fallback.fillRect(x*2,y*2,1.5,1.5);
 }
}
const hero = plane.closest('.hero');
const clamp = value => Math.max(0, Math.min(1, value));
const smooth = value => value * value * (3 - 2 * value);

// Stable travel paths let scrolling reverse midway without restarting the effect.
const travel = new Float32Array(positions.length);
for (let i = 0; i < seeds.length; i++) {
 const angle = random() * Math.PI * 2;
 const distance = .45 + random() * 1.5;
 travel[i * 3] = Math.cos(angle) * distance;
 travel[i * 3 + 1] = Math.sin(angle) * distance + .22;
 travel[i * 3 + 2] = random() * Math.PI * 2;
}

function canvasParticles() {
 const canvas = document.createElement('canvas');
 canvas.width = canvas.height = 600;
 const original = document.querySelector('#portrait-gl');
 canvas.id = original.id;
 original.replaceWith(canvas);
 const ctx = canvas.getContext('2d');
 const samples = [];
 for (let i = 0; i < seeds.length; i += 7) {
  const j = i * 3;
  samples.push({x:positions[j],y:positions[j+1],dx:travel[j],dy:travel[j+1],angle:travel[j+2],
   color:'rgb('+colors.slice(j,j+3).map(c=>Math.round(255*Math.min(1,c))).join(',')+')'});
 }
 return ({spread}) => {
  ctx.clearRect(0,0,600,600);
  const bend = .12 * Math.sin(Math.PI * spread);
  for (const p of samples) {
   ctx.fillStyle = p.color;
   const x=p.x+p.dx*spread+bend*Math.cos(p.angle);
   const y=p.y+p.dy*spread+bend*Math.sin(p.angle);
   ctx.fillRect((1+x)*300,(1-y)*300,2.2,2.2);
  }
 };
}

async function gpuParticles() {
 const THREE = await import('./vendor/three.module.js');
 const canvas = document.querySelector('#portrait-gl');
 const renderer = new THREE.WebGLRenderer({canvas,alpha:true,powerPreference:'low-power'});
 const camera = new THREE.OrthographicCamera(-1,1,1,-1,.01,10);
 camera.position.z = 2;
 const geometry = new THREE.BufferGeometry();
 for(const [name,values,size] of [['position',positions,3],['color',colors,3],['seed',seeds,1],['travel',travel,3]])
  geometry.setAttribute(name,new THREE.Float32BufferAttribute(values,size));
 const uniforms = {spread:{value:1},size:{value:1},time:{value:0},motionAmount:{value:0}};
 const material = new THREE.ShaderMaterial({
  uniforms,transparent:true,vertexColors:true,depthWrite:false,
  vertexShader:`attribute float seed;
   attribute vec3 travel;
   uniform float spread,size,time,motionAmount;
   varying vec3 shade;
   void main(){
    vec2 p=position.xy + travel.xy*spread;
    p+=vec2(cos(travel.z),sin(travel.z))*.12*sin(3.14159*spread);
    p+=vec2(sin(time*.84+seed*12.),cos(time*.7+seed*19.))*.0028*motionAmount;
    shade=color*(.94+.12*sin(time*1.7+seed*8.)*motionAmount);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,0.,1.);
    gl_PointSize=size*(.82+.35*seed)*(1.-.2*spread);
   }`,
  fragmentShader:`varying vec3 shade; void main(){
   float d=length(gl_PointCoord-.5);if(d>.5)discard;
   gl_FragColor=vec4(shade,1.-smoothstep(.3,.5,d));}`
 });
 const scene=new THREE.Scene();
 scene.add(new THREE.Points(geometry,material));
 const resize=()=>{
  const w=plane.clientWidth,ratio=Math.min(devicePixelRatio,1.75);
  renderer.setPixelRatio(ratio);renderer.setSize(w,w,false);
  uniforms.size.value=w/400*ratio*.97;
  renderer.render(scene,camera);
 };
 new ResizeObserver(resize).observe(plane);resize();
 canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();draw=canvasParticles();schedule()},{once:true});
 return ({spread,time,moving})=>{
  uniforms.spread.value=spread;uniforms.time.value=time;uniforms.motionAmount.value=moving?1:0;
  renderer.render(scene,camera);
 };
}

let draw;
try {draw=await gpuParticles()}catch{draw=canvasParticles()}
const started=performance.now();
let frame=0,visible=true;
function render(now){
 frame=0;
 const moving=document.documentElement.dataset.motion==='on';
 const time=(now-started)/1000;
 const entrance=moving?1-smooth(clamp(time/3.8)):0;
 const scroll=clamp(-hero.getBoundingClientRect().top/(hero.clientHeight*.64));
 const scatter=moving?smooth(scroll):0;
 const spread=1-(1-entrance)*(1-scatter);
 const settled=1-smooth(clamp(spread/.14));
 const opacity=(1-smooth(clamp((scroll-.64)/.36)))*(moving?.28+.72*(1-entrance):1);
 plane.style.setProperty('--settled',settled.toFixed(4));
 plane.style.opacity=opacity.toFixed(4);
 dots.style.opacity=String(.54*settled);
 if(opacity>0)draw({spread,time,moving});
 if(moving && visible && opacity>0 && !document.hidden)schedule();
}
function schedule(){if(!frame&&!document.hidden)frame=requestAnimationFrame(render)}
render(started);
plane.classList.add('sampled','ready');
new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;if(visible)schedule()}).observe(hero);
addEventListener('scroll',schedule,{passive:true});
addEventListener('resize',schedule);addEventListener('motionchange',schedule);
document.addEventListener('visibilitychange',schedule);

