import * as T from 'three';
import {build} from './models.js';
const $=s=>document.querySelector(s),lab=$('#lab'),canvas=$('#scene'),data=window.citadelData;
const local=data.source==='LOCAL SIMULATION',steps=data.steps;
const names=['Lambda','EventBridge','CloudWatch','Amazon S3','DynamoDB'];
const explain=[
'Guard checks all four S3 public access settings. Repair requires both an explicit switch and a scoped IAM permission. A second read confirms the result.',
'The proposed AWS schedule starts Guard once an hour. This local replay compresses the sequence. A short-lived change between scans could go unnoticed.',
'Guard emits a structured log for each completed scan. The infrastructure defines separate alarms for drift and Lambda errors. A quiet alarm alone cannot confirm a successful scan.',
'BlockPublicPolicy stops new public bucket policies. Disabling it does not, by itself, make any object public.',
'The AWS design records scan results in DynamoDB. The dashboard role can query history but cannot write to the table. The local replay uses an in-memory fixture.'
];
const labels=names.map((n,i)=>{const b=document.createElement('button');b.title='Inspect '+n;b.className='node';b.textContent=n;b.append(document.createElement('small'));b.onclick=()=>inspect(i);$('#labels').append(b);return b});
labels[0].lastChild.textContent='Guard';
const dialog=$('#info');
function inspect(i){
 pause();$('#kind').textContent=local?'SIMULATION  /  SERVICE DETAILS':'SCAN HISTORY';
 $('h2').textContent=names[i];$('p').textContent=explain[i];
 $('#evidence').textContent=local?steps.slice(0,index+1).map((s,k)=>'0'+(k+1)+'  '+s.status+(s.changed_controls.length?' · '+s.changed_controls.join(', '):'')).join('\n'):steps.slice().reverse().map(s=>s.at+' '+s.status+' '+s.changed_controls.join(', ')).join('\n');
 dialog.showModal()
}
$('.close').onclick=()=>dialog.close();dialog.onclick=e=>{if(e.target===dialog&&e.clientX<dialog.getBoundingClientRect().left)dialog.close()};
$('#readout').onclick=()=>inspect(3);
let renderer;
try{renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true})}catch{}
const scene=new T.Scene(),camera=new T.OrthographicCamera(),ray=new T.Raycaster(),root=new T.Group();
scene.add(root);
const {units,paint}=build(root);
scene.add(new T.HemisphereLight(0xe6eeff,0x52647f,1.47));
const key=new T.DirectionalLight(0xfff7e9,2.02);key.position.set(-6,10,4);key.castShadow=true;
Object.assign(key.shadow.camera,{left:-10,right:10,top:11,bottom:-11,near:.1,far:40});key.shadow.mapSize.set(2048,2048);key.shadow.normalBias=.012;key.shadow.bias=-.0002;scene.add(key);
const rim=new T.DirectionalLight(0xbbddff,1.7);rim.position.set(4,6,-7);scene.add(rim);
const floor=new T.Mesh(new T.PlaneGeometry(130,130),new T.ShadowMaterial({opacity:.22}));floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
const grid=new T.GridHelper(90,90,0x324a5e,0x324a5e);grid.material.transparent=true;grid.material.opacity=.28;grid.rotation.y=Math.PI/4;grid.position.y=-.02;root.add(grid);
lab.style.background='radial-gradient(ellipse at 49% 42%,#22303e 0%,#101c27 50%,#060c14 97%)';
const pad=document.createElement('canvas');pad.width=pad.height=128;
const ctx=pad.getContext('2d'),g=ctx.createRadialGradient(64,64,0,64,64,64);
g.addColorStop(0,'#000e');g.addColorStop(.52,'#0009');g.addColorStop(1,'#0000');ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
const shadow=new T.MeshBasicMaterial({map:new T.CanvasTexture(pad),transparent:true,depthWrite:false});
units.forEach((o,i)=>{const size=i?3.36:4.6;const m=new T.Mesh(new T.PlaneGeometry(size,size),shadow);m.rotation.x=-Math.PI/2;m.position.y=.002;o.add(m)});
const pipes=units.slice(1).map((unit,i)=>{
 const mat=new T.MeshBasicMaterial();
 const line=new T.Mesh(new T.CylinderGeometry(.022,.022,1,8),mat);
 const dot=new T.Mesh(new T.SphereGeometry(.055,12,8),new T.MeshBasicMaterial({color:0xffffff}));
 root.add(line,dot);const ports=[0,1].map(()=>{
  const p=new T.Group();
  for(const [width,h,d,c,z] of [[.29,.23,.24,0x18232d,0],[.22,.16,.055,0x444f59,.132],[.135,.067,.03,0x090e14,.17]]){
   const part=new T.Mesh(new T.BoxGeometry(width,h,d),new T.MeshStandardMaterial({color:c}));
   part.position.z=z;p.add(part)
  }
  root.add(p);return p
 });
 return {line,dot,unit,ports}
});
let W,H,scale,small,zoom=1,index=Math.max(0,steps.length-1),playing=false,clock,audio,enabled=false,angle=0;
let positions=[],focus=3;
const clamp=(v,l,u)=>Math.max(l,Math.min(v,u));
let replayToken=0;
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
function project(p){const v=p.clone().project(camera);return [(1+v.x)*W/2,(1-v.y)*H/2]}
function draw(){
 camera.zoom=zoom;camera.updateProjectionMatrix();root.rotation.y=angle;scene.updateMatrixWorld();
 if(renderer){renderer.render(scene,camera)}
 positions=units.map(o=>project(o.getWorldPosition(new T.Vector3())));
 const used=[];
 const lineStart=positions[3];
 labels.forEach((b,i)=>{
  const [x,y]=positions[i],s=scale*zoom;
  let cx=x,cy=y+s*.57,style='center';
  if(!small&&i){
   const right=x<.55*W;
   const space=i===1||i===2?.81:1.19;
   cx=x+(right?1:-1)*space*s;cy=y-s*.93;style=right?'':'right';
   if(i===2||i===4){cx=x+s*space;style=''}
   if(cx+b.offsetWidth>W-8&&style===''){cx=x-s*space;style='right'}
   if(i===3)cy=y-s*1.5;
  }
  if(!i)cy=y-(small?.1:.27)*s;
  b.className='node '+style;
  const half=style==='center'?b.offsetWidth/2:style==='right'?b.offsetWidth:0;
  cx=clamp(cx,half+4,W-b.offsetWidth+half-4);
  cy=clamp(cy,50,H-70);
  for(const [l,t,r] of used)if(cx-half<r&&cx-half+b.offsetWidth>l&&Math.abs(cy-t)<40)cy=t+42;
  used.push([cx-half,cy,cx-half+b.offsetWidth]);b.style.left=cx+'px';b.style.top=cy+'px'
 });
 const a=$('#readout').getBoundingClientRect(),sx=lineStart[0]+scale*.25*zoom,sy=lineStart[1]-scale*.5*zoom;
 const leader=$('#leader');leader.style.display=small||Math.abs(angle)>.16||zoom>1.1||!local||W<900?'none':'block';
leader.firstElementChild.setAttribute('d','M'+sx+' '+sy+' L'+(sx+a.top+16-sy)+' '+(a.top+16)+' H'+(a.left-15));
 const c=leader.lastElementChild;c.setAttribute('cx',sx);c.setAttribute('cy',sy);
 if(!renderer){leader.style.display='none';flat()}
}
function flat(){
 const el=$('#flat');el.classList.add('show');
 el.innerHTML=positions.slice(1).map(([x,y])=>'<line x1="'+positions[0][0]+'" y1="'+(positions[0][1]-scale*.9)+'" x2="'+x+'" y2="'+(y-scale*.9)+'" stroke="#5e8198" stroke-width="2"/>').join('')+positions.map(([x,y],i)=>'<circle cx="'+x+'" cy="'+(y-scale*.9)+'" r="'+scale*.43+'" fill="'+['#c76412','#78669b','#984067',steps[index]?.status==='DRIFT'?'#ab3740':'#1b7655','#24558b'][i]+'"/>').join('');
 labels.forEach((l,i)=>{l.style.left=positions[i][0]+'px';l.className='node center';l.style.top=positions[i][1]+'px'})
}
function resize(){
 W=lab.clientWidth;H=lab.clientHeight;small=W/H<.9;
 scale=small?Math.min(W/6.7,H/13.3):Math.min(W/16.1,H/8.55);
 if(renderer){renderer.setPixelRatio(Math.min(devicePixelRatio,1.8));renderer.setSize(W,H,false);renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true}
 Object.assign(camera,{left:-W/(2*scale),right:W/(2*scale),top:H/(2*scale),bottom:-H/(2*scale),near:.1,far:120});
 const k=.476;camera.position.set(0,k*40,Math.sqrt(1-k*k)*40);camera.lookAt(0,0,0);camera.updateMatrixWorld();
 const coords=small?[[.5,.471],[.238,.25],[.762,.25],[.238,.683],[.762,.683]]:[[.5,.572],[.232,.34],[.72,.34],[.185,.804],[.78,.804]];
 units.forEach((o,i)=>o.position.set((coords[i][0]-.5)*W/scale,0,(coords[i][1]-.5)*H/scale/k));
 units.forEach((o,i)=>o.scale.setScalar(small?1:!i?1.19:i>=3?1.13:1.04));
 for(const {line,unit,ports} of pipes){
  const dir=unit.position.clone().sub(units[0].position);
  line.position.copy(units[0].position).lerp(unit.position,.5);line.position.y=.22;
  ports.forEach((p,i)=>{
   const v=dir.clone().normalize().multiplyScalar(i?-1:1);
   const o=i?unit:units[0], size=i?(unit===units[1]||unit===units[2]?.81:.84):1.12;
   const inset=size*o.scale.x*Math.SQRT2/(Math.abs(v.x)+Math.abs(v.z));
   p.position.copy(o.position).addScaledVector(v,inset);p.position.y=.24;
   p.rotation.y=Math.atan2(v.x,v.z)
  });
  line.scale.y=dir.length();line.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize())
 }
 draw()
}
function reset(){angle=0;zoom=1;resize()}
$('#plus').onclick=()=>{zoom=Math.min(zoom+.12,1.36);draw()};
$('#minus').onclick=()=>{zoom=Math.max(zoom-.12,.64);draw()};$('#reset').onclick=reset;
let start;
canvas.onpointerdown=e=>{start=[e.clientX,e.clientY,angle];canvas.setPointerCapture(e.pointerId)};
canvas.onpointermove=e=>{if(!start)return;angle=clamp(start[2]+(e.clientX-start[0])/W*.85,-.53,.53);if(renderer)renderer.shadowMap.needsUpdate=true;draw()};
canvas.onpointercancel=()=>start=null;
canvas.onpointerup=e=>{
 if(!start)return;const diff=Math.hypot(e.clientX-start[0],e.clientY-start[1]);start=null;if(diff>6)return;
 ray.setFromCamera(new T.Vector2(e.clientX/W*2-1,1-e.clientY/H*2),camera);
 let o=ray.intersectObjects(units,true)[0]?.object;while(o&&!units.includes(o))o=o.parent;if(o)inspect(units.indexOf(o))
};
function tone(){
 if(!enabled||!audio)return;const osc=audio.createOscillator(),gain=audio.createGain(),now=audio.currentTime;
 osc.frequency.value=[370,220,495,660][index]||330;gain.gain.setValueAtTime(.055,now);gain.gain.exponentialRampToValueAtTime(.0001,now+.26);
 osc.connect(gain);gain.connect(audio.destination);osc.start();osc.stop(now+.27)
}
$('#sound').onclick=()=>{audio??=new AudioContext();audio.resume();enabled=!enabled;$('#sound').setAttribute('aria-pressed',enabled);$('#waves').setAttribute('d',enabled?'M16 8q4 4 0 8M19 4q8 8 0 16':'M16 9l6 6m0-6-6 6');tone()};
function renderStep(){
 const s=steps[index],bad=s?.status==='DRIFT';
 paint(bad);lab.style.setProperty('--a',bad?'#ff917e':'#83ffd1');
 const state=local?['Baseline','Drift detected','Restored','Verified'][index]:s?.status||'Awaiting scan';
 labels[3].lastChild.innerHTML='<span>●</span>';labels[3].lastChild.append(document.createTextNode(state));
 $('#control').textContent=local?'BlockPublicPolicy':s?.changed_controls?.join(', ')||'S3 access controls';
 $('#change').textContent=local?['true','true → false','false → true','false → true'][index]:state;
 $('#log').textContent=local?(index===3?'4 scans · '+data.writes+' repair':['01 / 04 · Baseline read','02 / 04 · Drift detected','03 / 04 · Repair verified'][index]):s?.at||'No recorded scan';
 focus=local?[1,3,3,3][index]:3;
 pipes.forEach(({line,dot},i)=>{line.material.color.setHex(i+1===focus?(bad?0xff694d:0x83ffd1):0x596879);dot.visible=false});
 draw();tone()
}
const button=$('#action');
function pause(){
 clearTimeout(clock);replayToken++;playing=false;button.classList.remove('playing');button.lastElementChild.textContent=index===steps.length-1?'Replay incident':'Resume';
 pipes.forEach(p=>p.dot.visible=false);draw()
}
function advance(){
 renderStep();if(index===steps.length-1){pause();return}
 const token=++replayToken,begin=performance.now(),duration=2250;
 function move(now){
  if(token!==replayToken||!playing||now-begin>duration)return;
  const p=pipes[focus-1];p.dot.visible=true;p.dot.position.copy(p.unit.position).lerp(units[0].position,index===2?1-(now-begin)/duration:(now-begin)/duration);p.dot.position.y=.25;
  renderer?.render(scene,camera);requestAnimationFrame(move)
 }
 if(!reduce)requestAnimationFrame(move);
 clock=setTimeout(()=>{index++;advance()},duration)
}
button.onclick=()=>{
 if(playing)return pause();
 if(index===steps.length-1)index=0;playing=true;button.classList.add('playing');button.lastElementChild.textContent='Pause';advance()
};
if(!local){$('#source').textContent='AWS HISTORY';button.remove();$('#sound').remove()}
window.addEventListener('resize',resize);resize();renderStep();
