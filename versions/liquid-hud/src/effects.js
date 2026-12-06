// Fine, open-counter glyphs: dark punctuation, bright beaded highlights.
const clamp=THREE.MathUtils.clamp, reduced=matchMedia('(prefers-reduced-motion: reduce)');
const ramp=' .,:;!irsxaco235hMHGS#9B&@';
group.children.forEach(mesh=>{mesh.material.shininess=28;mesh.material.color.setHex(0x999999);});
const rest=group.children.map(m=>m.position.clone());
const surfaces=group.children.map(m=>m.material);
const waveUniforms={uAge:{value:new THREE.Vector3(-1,-1,-1)},uSpan:{value:new THREE.Vector3(1,1,1)},uGain:{value:new THREE.Vector3(1,1,1)},uMotion:{value:reduced.matches?0:1}};
reduced.addEventListener('change',()=>{waveUniforms.uMotion.value=reduced.matches?0:1;});
const waveGLSL=`
attribute vec3 aSurfaceDistance;
uniform vec3 uAge;
uniform vec3 uSpan;
uniform vec3 uGain;
uniform float uMotion;
varying float vWaveEnergy;
varying float vWaveHeight;
varying float vWaveRestore;
vec3 packet(float distance,float age,float span,float gain){
 if(age<0.0||age>3.1)return vec3(0.0);
 float t=clamp(age/2.75,0.0,1.0);
 float front=span*(1.0-pow(1.0-t,2.15));
 float q=(front-distance)/48.0;
 float envelope=exp(-q*q*0.9)*exp(-age*0.66);
 envelope*=smoothstep(0.0,0.065,age)*(1.0-smoothstep(2.6,3.1,age));
 // A compression trough, a rebound crest, then a smaller settling lobe.
 return vec3(-cos(q*2.9)*envelope*19.0*uMotion*gain,envelope*min(gain,1.8),gain>1.5?smoothstep(-.65,.65,q):0.0);
}
vec3 surfaceWave(){
 vec3 a=packet(aSurfaceDistance.x,uAge.x,uSpan.x,uGain.x);
 vec3 b=packet(aSurfaceDistance.y,uAge.y,uSpan.y,uGain.y);
 vec3 c=packet(aSurfaceDistance.z,uAge.z,uSpan.z,uGain.z);
 return vec3(clamp(a.x+b.x+c.x,-58.0,58.0),min(1.0,a.y+b.y+c.y),max(a.z,max(b.z,c.z)));
}
`;
function installWave(material){
 material.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,waveUniforms);
  shader.vertexShader=waveGLSL+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\nvec3 wave=surfaceWave(); transformed+=normalize(normal)*wave.x; vWaveEnergy=wave.y; vWaveHeight=wave.x; vWaveRestore=wave.z;');
  shader.fragmentShader='varying float vWaveEnergy;\nvarying float vWaveHeight;\n'+shader.fragmentShader
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition);
    vec3 r1=cross(q1,normal),r2=cross(normal,q0);
    float determinant=dot(q0,r1);
    vec3 waveGradient=sign(determinant)*(dFdx(vWaveHeight)*r1+dFdy(vWaveHeight)*r2);
    normal=normalize(abs(determinant)*normal-waveGradient*0.65);
   `)
   .replace('#include <opaque_fragment>',`
    outgoingLight+=vec3(vWaveEnergy*0.085);
    #include <opaque_fragment>`);
 };
 material.customProgramCacheKey=()=> 'mff-surface-packet-1';
}
// Weld the existing triangles into a weighted surface graph. Distances follow
// bevels and side walls; they cannot shortcut across a letter's negative space.
function buildGraph(mesh){
 const p=mesh.geometry.attributes.position,lookup=new Map(),points=[],links=[],map=new Uint32Array(p.count);
 for(let i=0;i<p.count;i++){
  const key=[p.getX(i),p.getY(i),p.getZ(i)].map(v=>v.toFixed(3)).join(',');
  let n=lookup.get(key);
  if(n===undefined){n=points.length;lookup.set(key,n);points.push(new THREE.Vector3(p.getX(i),p.getY(i),p.getZ(i)));links.push(new Map());}
  map[i]=n;
 }
 function edge(a,b){if(a===b||links[a].has(b))return;const length=points[a].distanceTo(points[b]);links[a].set(b,length);links[b].set(a,length);}
 for(let i=0;i<map.length;i+=3){edge(map[i],map[i+1]);edge(map[i+1],map[i+2]);edge(map[i+2],map[i]);}
 const distance=new THREE.Float32BufferAttribute(new Float32Array(p.count*3).fill(1e6),3);
 distance.setUsage(THREE.DynamicDrawUsage);mesh.geometry.setAttribute('aSurfaceDistance',distance);
 installWave(mesh.material);
 mesh.customDepthMaterial=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});installWave(mesh.customDepthMaterial);
 return {mesh,points,links:links.map(n=>[...n]),map,distance};
}
const graphs=group.children.map(buildGraph);
class MinHeap{
 constructor(){this.items=[];}
 push(node,distance){const a=this.items;let i=a.length;a.push([node,distance]);while(i){const p=(i-1)>>1;if(a[p][1]<=distance)break;a[i]=a[p];i=p;}a[i]=[node,distance];}
 pop(){const a=this.items,first=a[0],tail=a.pop();if(a.length){let i=0;while(i*2+1<a.length){let c=i*2+1;if(c+1<a.length&&a[c+1][1]<a[c][1])c++;if(a[c][1]>=tail[1])break;a[i]=a[c];i=c;}a[i]=tail;}return first;}
 get length(){return this.items.length;}
}
function surfaceDistances(graph,seeds,scale){
 const d=new Float32Array(graph.points.length).fill(Infinity),heap=new MinHeap();
 for(const [node,cost] of seeds){if(cost<d[node]){d[node]=cost;heap.push(node,cost);}}
 while(heap.length){const [node,cost]=heap.pop();if(cost>d[node]+.001)continue;
  for(const [next,length] of graph.links[node]){const alt=cost+length*scale;if(alt<d[next]){d[next]=alt;heap.push(next,alt);}}
 }return d;
}
const idMaterials=group.children.map((mesh,i)=>new THREE.ShaderMaterial({
 uniforms:{...waveUniforms,uId:{value:(i+1)/255}},
 vertexShader:waveGLSL+`void main(){vec3 wave=surfaceWave();vWaveEnergy=wave.y;vWaveHeight=wave.x;vWaveRestore=wave.z;gl_Position=projectionMatrix*modelViewMatrix*vec4(position+normal*wave.x,1.0);}`,
 fragmentShader:`uniform float uId;varying float vWaveEnergy;varying float vWaveHeight;varying float vWaveRestore;void main(){gl_FragColor=vec4(uId,vWaveEnergy,0.5+vWaveHeight/128.0,vWaveRestore);}`,
 toneMapped:false
}));
const target=new THREE.WebGLRenderTarget(1,1,{minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,depthBuffer:true});
const raycaster=new THREE.Raycaster(),ndc=new THREE.Vector2();
let w,h,cw,ch,cols,rows,pixels,ids,contactField,dpr;
let scale=1,tx=0,ty=0,rx=0,ry=0,mouseX=0,mouseY=0,followX=0,followY=0,centerShiftX=0;
let paused=false,time=0,last=0,frames=0,seamCells=0;
const pulses=[null,null,null];let pulseSerial=0,lastPulseAt=-10000;
const qa={pulseCount:0,peakWaveCells:0,peakViolet:0,minPressure:0,maxPressure:0,detour:0,unreachable:0};
function resize(){
 w=innerWidth;h=innerHeight;dpr=Math.min(devicePixelRatio||1,2);
 canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);
 ch=clamp(Math.min(w,h)/60,11,13);cw=ch/1.6;
 cols=Math.ceil(w/cw);rows=Math.ceil(h/ch);target.setSize(cols,rows);
 pixels=new Uint8Array(cols*rows*4);ids=new Uint8Array(cols*rows*4);contactField=new Float32Array(cols*rows);
 camera.aspect=w/h;camera.fov=THREE.MathUtils.radToDeg(2*Math.atan(1180*Math.max(1,h/w)/(2*2450)));camera.updateProjectionMatrix();
 // Measure the neutral silhouette, including perspective depth, rather than its origin.
 const rotation=new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-.035,-.085,0));
 function horizontalBounds(){
  let left=Infinity,right=-Infinity;
  for(let gi=0;gi<graphs.length;gi++)for(const point of graphs[gi].points){
   const p=point.clone().add(rest[gi]).applyMatrix4(rotation).project(camera);
   left=Math.min(left,p.x);right=Math.max(right,p.x);
  }
  return {left,right};
 }
 let bounds=horizontalBounds();
 const span=bounds.right-bounds.left;
 if(w<h&&span>1.76){camera.fov=THREE.MathUtils.radToDeg(2*Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov)/2)*span/1.76));camera.updateProjectionMatrix();bounds=horizontalBounds();}
 centerShiftX=-(bounds.left+bounds.right)*.5*2450*Math.tan(THREE.MathUtils.degToRad(camera.fov)/2)*camera.aspect;
 ctx.font=`${ch.toFixed(2)}px "Courier New",monospace`;ctx.textBaseline='middle';ctx.textAlign='center';
 bloomCanvas.width=Math.round(w*dpr);bloomCanvas.height=Math.round(h*dpr);bloomCtx.setTransform(dpr,0,0,dpr,0,0);
 bloomCtx.font=ctx.font;bloomCtx.textBaseline='middle';bloomCtx.textAlign='center';
}
addEventListener('resize',resize);resize();
function objectAt(x,y){return x<0||y<0||x>=cols||y>=rows?0:ids[((rows-y-1)*cols+x)*4];}
function updateContactField(){
 for(let y=0;y<rows;y++)for(let x=0;x<cols;x++)contactField[y*cols+x]=objectAt(x,y)===3?0:8;
 for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
  const i=y*cols+x;let d=contactField[i];if(x)d=Math.min(d,contactField[i-1]+1);if(y)d=Math.min(d,contactField[i-cols]+1);
  if(x&&y)d=Math.min(d,contactField[i-cols-1]+1.414);contactField[i]=d;
 }
 for(let y=rows-1;y>=0;y--)for(let x=cols-1;x>=0;x--){
  const i=y*cols+x;let d=contactField[i];if(x<cols-1)d=Math.min(d,contactField[i+1]+1);if(y<rows-1)d=Math.min(d,contactField[i+cols]+1);
  if(x<cols-1&&y<rows-1)d=Math.min(d,contactField[i+cols+1]+1.414);contactField[i]=d;
 }
}
function launchPulse(x,y,automatic=false){
 const now=performance.now();if(paused||(!automatic&&now-lastPulseAt<150))return;
 group.updateMatrixWorld(true);ndc.set(x/w*2-1,1-y/h*2);raycaster.setFromCamera(ndc,camera);
 const hit=raycaster.intersectObjects(group.children,false)[0];
 let source=hit?.point;
 // A background click couples into the nearest visible surface, without a flat ring.
 if(!source){let nearest=Infinity;for(const graph of graphs)for(let i=0;i<graph.points.length;i+=4){
  const world=graph.points[i].clone().applyMatrix4(graph.mesh.matrixWorld),p=world.clone().project(camera);
  const distance=Math.hypot((p.x+1)*w/2-x,(1-p.y)*h/2-y);
  if(distance<nearest){nearest=distance;source=world;}
 }}
 const slot=pulseSerial++%3,all=[];let maxDistance=0;
 for(const graph of graphs){
  const mesh=graph.mesh,worldScale=mesh.getWorldScale(new THREE.Vector3()).x,seeds=[];
  if(hit?.object===mesh){for(const index of [hit.face.a,hit.face.b,hit.face.c]){const node=graph.map[index];seeds.push([node,graph.points[node].clone().applyMatrix4(mesh.matrixWorld).distanceTo(source)]);}}
  else{let best=Infinity,index=0;graph.points.forEach((v,i)=>{const d=v.clone().applyMatrix4(mesh.matrixWorld).distanceTo(source);if(d<best){best=d;index=i;}});seeds.push([index,best]);}
  const distances=surfaceDistances(graph,seeds,worldScale);let unreachable=0;
  for(let i=0;i<distances.length;i++){
   const d=distances[i];if(!Number.isFinite(d)){unreachable++;continue;}
   maxDistance=Math.max(maxDistance,d);
   if(hit?.object===mesh){const chord=graph.points[i].clone().applyMatrix4(mesh.matrixWorld).distanceTo(source);if(chord>150)qa.detour=Math.max(qa.detour,d/chord);}
  }
  qa.unreachable=Math.max(qa.unreachable,unreachable);
  for(let i=0;i<graph.map.length;i++)graph.distance.array[i*3+slot]=distances[graph.map[i]];
  graph.distance.needsUpdate=true;all.push(distances);
 }
 const span=maxDistance*1.035;
 pulses[slot]={start:now,span,age:0,automatic,source:source.toArray(),mesh:hit?.object.name||'nearest-surface'};
 waveUniforms.uGain.value.setComponent(slot,automatic?2.8:1);
 waveUniforms.uSpan.value.setComponent(slot,span);waveUniforms.uAge.value.setComponent(slot,0);
 qa.pulseCount++;lastPulseAt=now;
 if(!automatic&&hit){
  clickXuan.mesh=hit.object;clickXuan.local=hit.object.worldToLocal(source.clone());clickXuan.start=now;clickXuan.count++;
 }
}
const hud={x:-100,y:-100,touch:false,engaged:false,active:false,next:0,chars:'',color:'#FFFFFF',alpha:1,params:[]};
function trackHUD(e){hud.x=e.clientX;hud.y=e.clientY;hud.touch=e.pointerType==='touch';}
const pointers=new Map();let pinch=0,clickStart=null,dragged=false;
canvas.addEventListener('pointerenter',trackHUD);
canvas.addEventListener('pointerdown',e=>{
 trackHUD(e);hud.engaged=!!objectAt(Math.floor(hud.x/cw),Math.floor(hud.y/ch));
 canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
 clickStart={x:e.clientX,y:e.clientY};dragged=pointers.size>1;
 if(pointers.size===2){const a=[...pointers.values()];pinch=Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y);}
});
canvas.addEventListener('pointermove',e=>{
 trackHUD(e);
 mouseX=(e.clientX/w-.5)*2;mouseY=(e.clientY/h-.5)*2;
 if(clickStart&&Math.hypot(e.clientX-clickStart.x,e.clientY-clickStart.y)>7)dragged=true;
 const p=pointers.get(e.pointerId);if(!p)return;const dx=e.clientX-p.x,dy=e.clientY-p.y;
 pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(pointers.size===2){const a=[...pointers.values()],n=Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y);if(pinch>0)scale=clamp(scale*n/pinch,.70,1.22);pinch=n;}
 else{ty=clamp(ty+dx*.002,-.30,.30);tx=clamp(tx+dy*.002,-.23,.23);}
});
canvas.addEventListener('pointerup',e=>{if(pointers.size===1&&!dragged)launchPulse(e.clientX,e.clientY);pointers.delete(e.pointerId);pinch=0;clickStart=null;if(!pointers.size)hud.engaged=false;if(hud.touch)hud.x=-100;});
for(const type of ['pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>{pointers.delete(e.pointerId);pinch=0;clickStart=null;hud.engaged=false;if(hud.touch)hud.x=-100;});
canvas.addEventListener('pointerleave',()=>{mouseX=mouseY=0;if(!pointers.size)hud.x=-100;});
canvas.addEventListener('wheel',e=>{e.preventDefault();scale=clamp(scale*Math.exp(-e.deltaY*.001),.70,1.22);},{passive:false});
canvas.addEventListener('keydown',e=>{
 if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown',' '].includes(e.key))e.preventDefault();
 if(e.key==='ArrowLeft')ty=clamp(ty-.04,-.30,.30);if(e.key==='ArrowRight')ty=clamp(ty+.04,-.30,.30);
 if(e.key==='ArrowUp')tx=clamp(tx-.04,-.23,.23);if(e.key==='ArrowDown')tx=clamp(tx+.04,-.23,.23);
 if(e.key===' ')paused=!paused;if(e.key.toLowerCase()==='r'){tx=ty=0;scale=1;}
 if(e.key==='Enter')launchPulse(w/2,h/2);
});
const glitch={next:performance.now()+5500,start:-10000,duration:280,count:0,strength:0,band:.4,mode:0,seed:0};
const cycle={start:performance.now(),elapsed:0,index:0,phase:0,level:0,stage:'quiet',emitted:-1,autoPulses:0};
const xuanFault={start:-1,x:-10,y:-10,count:0,cycleIndex:-1};
const clickXuan={start:-10000,mesh:null,local:null,x:-10,y:-10,count:0};
function updateClickXuan(now){
 clickXuan.x=clickXuan.y=-10;
 if(!clickXuan.mesh||now-clickXuan.start>=3480)return;
 const p=clickXuan.local.clone().applyMatrix4(clickXuan.mesh.matrixWorld).project(camera);
 const cx=Math.floor((p.x+1)*w/2/cw),cy=Math.floor((1-p.y)*h/2/ch),id=graphs.findIndex(g=>g.mesh===clickXuan.mesh)+1;
 let best=Infinity;
 for(let y=Math.max(0,cy-4);y<=Math.min(rows-1,cy+4);y++)for(let x=Math.max(0,cx-6);x<=Math.min(cols-4,cx+3);x++){
  if(![0,1,2,3].every(d=>objectAt(x+d,y)===id))continue;
  const distance=Math.hypot(x+1.5-cx,y-cy);
  if(distance<best){best=distance;clickXuan.x=x;clickXuan.y=y;}
 }
}
function updateXuanFault(now){
 if(reduced.matches||cycle.phase<3.5||cycle.phase>=9.7)return;
 if(!paused&&xuanFault.cycleIndex!==cycle.index){
  xuanFault.x=-10;xuanFault.y=-10;
  for(let attempt=0;attempt<60;attempt++){
   const x=Math.floor(cols*(.14+Math.random()*.72)),y=Math.floor(rows*(.16+Math.random()*.68));
   const id=ids[((rows-y-1)*cols+x)*4];
   if(id&&x+3<cols&&[1,2,3].every(d=>ids[((rows-y-1)*cols+x+d)*4]===id)){xuanFault.x=x;xuanFault.y=y;break;}
  }
  xuanFault.start=now;xuanFault.count++;xuanFault.cycleIndex=cycle.index;
 }
}
function updateCycle(now){
 if(reduced.matches){cycle.level=0;cycle.stage='reduced-motion';return;}
 cycle.elapsed=(now-cycle.start)/1000;cycle.index=Math.floor(cycle.elapsed/26);cycle.phase=cycle.elapsed%26;
 const p=cycle.phase;
 cycle.level=p<10?0:p<18?Math.pow((p-10)/8,1.65):p<21.55?1:0;
 cycle.stage=p<10||p>=21.55?'quiet':p<18?'escalating':p<18.45?'chaos':'surface-recovery';
 if(p>=18.45&&p<21.55&&cycle.emitted!==cycle.index){launchPulse(w/2,h/2,true);cycle.emitted=cycle.index;cycle.autoPulses++;}
}
function updateGlitch(now){
 if(paused||reduced.matches){glitch.strength=0;glitch.next=now+5500;return;}
 if(now>=glitch.next){glitch.start=now;glitch.count++;glitch.band=.24+Math.random()*.43;glitch.mode=(glitch.mode+1+Math.floor(Math.random()*4))%5;glitch.seed=Math.floor(Math.random()*997);glitch.duration=240+Math.random()*160;glitch.next=now+5500+Math.random()*3500;}
 const age=now-glitch.start;glitch.strength=age>=0&&age<glitch.duration?Math.sin(Math.PI*age/glitch.duration):0;
}
const scan={next:performance.now()+3800,start:-10000,count:0,segments:1,active:false,heads:[]};
function updateScan(now){
 if(paused||reduced.matches){scan.active=false;scan.heads=[];scan.next=now+6500;return;}
 if(now>=scan.next){scan.start=now;scan.count++;scan.segments=Math.random()<.55?1:2;scan.next=now+8500+Math.random()*5500;}
 scan.heads=[];
 for(let i=0;i<scan.segments;i++){const t=(now-scan.start-i*330)/2050;if(t>=0&&t<=1)scan.heads.push({y:-.06+1.12*t,fade:Math.sin(Math.PI*t)});}
 scan.active=scan.heads.length>0;
}
function scanAt(y){let strength=0;for(const head of scan.heads){const d=(y-head.y)/.021;strength=Math.max(strength,Math.exp(-d*d)*head.fade);}return strength;}
function glow(char,x,y,ink,color){
 const energy=THREE.MathUtils.smoothstep(ink,.22,.98);if(energy<=0)return;
 bloomCtx.globalAlpha=energy*.62;bloomCtx.fillStyle=color;bloomCtx.fillText(char,x,y);emissiveCells++;
}
const violets=['#6000e8','#730aee','#8a35ff','#5314cf','#a05cff'];
function faultMask(x,y){
 if(!glitch.strength)return false;
 const nx=x/cols,ny=y/rows;
 switch(glitch.mode){
  case 0:return Math.abs(ny-glitch.band)<.025||Math.abs(ny-glitch.band-.13)<.012;
  case 1:return (Math.floor(x/11)*7+Math.floor(y/5)*13+glitch.seed)%19<3;
  case 2:return Math.abs(nx-(.20+glitch.band*.65))<.035&&ny>.15&&ny<.88;
  case 3:return Math.abs(ny-glitch.band)<.075&&x%7<4;
  default:return (x*31+y*17+glitch.seed)%97<12;
 }
}
function signalNoise(x,y,step){
 const bits=Math.imul(x+1,73856093)^Math.imul(y+1,19349663)^Math.imul(step+1,83492791);
 return ((Math.imul(bits^(bits>>>13),1274126177)>>>8)&65535)/65536;
}
function render(now){
 requestAnimationFrame(render);const rawDt=last?(now-last)/1000:0;
 if(document.hidden){cycle.start+=rawDt*1000;last=now;return;}
 if(paused)cycle.start+=rawDt*1000;
 const dt=Math.min(rawDt,.05);last=now;
 if(!paused&&!reduced.matches)time+=dt;
 for(let i=0;i<3;i++){
  const p=pulses[i];if(!p)continue;if(paused)p.start+=dt*1000;
  p.age=(now-p.start)/1000;if(p.age>3.1){pulses[i]=null;waveUniforms.uAge.value.setComponent(i,-1);}else waveUniforms.uAge.value.setComponent(i,p.age);
 }
 updateGlitch(now);updateScan(now);if(!paused)updateCycle(now);
 const follow=reduced.matches?0:1-Math.exp(-dt*4.5);
 followX+=(mouseX-followX)*follow;followY+=(mouseY-followY)*follow;
 rx+=(tx-rx)*(1-Math.exp(-dt*9));ry+=(ty-ry)*(1-Math.exp(-dt*9));
 group.rotation.set(rx-.035+followY*.10+Math.sin(time*.34)*.035,ry-.085+followX*.15+Math.sin(time*.29)*.065,-followX*.018+Math.sin(time*.15)*.009);
 group.position.set(centerShiftX*scale+followX*16,-followY*12,0);group.scale.setScalar(scale);
 group.children.forEach((mesh,i)=>{const a=i*2.1,b=rest[i];mesh.position.set(b.x+Math.sin(time*.64+a)*18,b.y+Math.sin(time*.8+a)*32,b.z+Math.sin(time*.59+a)*26);mesh.rotation.set(Math.sin(time*.48+a)*.018,Math.sin(time*.53+a)*.025,Math.sin(time*.56+a)*.018);});
 renderer.setRenderTarget(target);renderer.render(scene,camera);renderer.readRenderTargetPixels(target,0,0,cols,rows,pixels);
 renderer.shadowMap.autoUpdate=false;group.children.forEach((m,i)=>m.material=idMaterials[i]);renderer.render(scene,camera);
 renderer.readRenderTargetPixels(target,0,0,cols,rows,ids);group.children.forEach((m,i)=>m.material=surfaces[i]);renderer.shadowMap.autoUpdate=true;
 renderer.setRenderTarget(null);updateContactField();
 ctx.globalAlpha=1;ctx.fillStyle='#000';ctx.fillRect(0,0,w,h);bloomCtx.clearRect(0,0,w,h);emissiveCells=seamCells=0;
 let waveCells=0,violetCells=0,visibleCells=0,windCells=0;const tick=Math.floor(now/110);
 updateXuanFault(now);
 updateClickXuan(now);
 clearHudOccupancy();
 for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
  const index=y*cols+x,i=((rows-y-1)*cols+x)*4,id=ids[i];if(!id)continue;
  let l=(pixels[i]*.2126+pixels[i+1]*.7152+pixels[i+2]*.0722)/255;
  if(id===1&&contactField[index]<6){const t=clamp(contactField[index]/6,0,1);l*=.12+.88*t*t*(3-2*t);seamCells++;}
  const scanEnergy=scanAt(y/rows);
  const ink=clamp(Math.pow(l*2.05,.86)+scanEnergy*.16,0,1);
  let char=ramp[Math.max(1,Math.min(ramp.length-1,Math.floor(ink*(ramp.length-1))))];
  const wave=ids[i+1]/255,pressure=(ids[i+2]/255-.5)*128;
  const restored=ids[i+3]/255,chaos=cycle.level*(1-restored);
  if(wave>.08){waveCells++;qa.minPressure=Math.min(qa.minPressure,pressure);qa.maxPressure=Math.max(qa.maxPressure,pressure);}
  // Lose horizontal sync in discrete runs, then let unstable glyphs drop out.
  const tearStep=Math.floor((now+37)/147),cellStep=Math.floor((now+y*3+x*5)/132);
  const band=Math.floor((y+(tearStep%5))/4);
  const bandNoise=signalNoise(0,band,tearStep),cellNoise=signalNoise(x,y,cellStep);
  const tearing=bandNoise<chaos*.92;
  // Each glyph has one launch time and a fixed destination per cycle.
  const windSeed=cycle.index*7+id;
  const launch=15.35+signalNoise(x,y,windSeed)*3.15;
  const duration=.65+signalNoise(x,y,windSeed+2)*.85;
  const windAge=cycle.level>0?clamp((cycle.phase-launch)/duration,0,1):0;
  const wind=windAge*(1-restored);
  const remaining=1-THREE.MathUtils.smoothstep(wind,.25,.99);
  if(remaining<=0)continue;
  if(wind>.02)windCells++;
  const burst=faultMask(x,y)||(chaos>.03&&(tearing||cellNoise<chaos*.7));
  const signal=(x*73+y*31+tick*19)%101;
  const clicked=y===clickXuan.y&&x>=clickXuan.x&&x<clickXuan.x+4&&now-clickXuan.start<3480;
  const fault=clicked?clickXuan:xuanFault;
  const xuanAge=now-fault.start,xuanIndex=x-fault.x;
  const xuanCell=(clicked||cycle.phase<9.7)&&y===fault.y&&xuanIndex>=0&&xuanIndex<4&&xuanAge>=0&&xuanAge<3480;
  const xuanPurple=xuanCell&&xuanAge<1480;
  const violet=xuanPurple||(!xuanCell&&((wave>.15&&signal<7)||(burst&&signal<48+chaos*22)||(glitch.strength>.25&&signal<8)));
  const violetColor=violets[(signal+glitch.seed+tick)%violets.length];
  if(violet)violetCells++;
  if(!xuanCell&&windAge===0&&burst&&signal<(glitch.mode===1?18:5))continue;
  if((wave>.18&&signal<6)||(burst&&signal<30+chaos*65))char='01:/_+<>#'[signal%9];
  if(xuanCell){const fixed=Math.min(4,Math.floor(xuanAge/120));const noise='01#%/\\<>_+';char=xuanIndex<fixed?'xuan'[xuanIndex]:noise[Math.floor(signalNoise(xuanIndex,Math.floor(xuanAge/62),fault.count)*noise.length)];}
  const rowShift=tearing?Math.round((signalNoise(1,band,tearStep)-.5)*cols*.52*chaos):0;
  const localShift=cellNoise<chaos*.24?Math.round((signalNoise(x,y,cellStep+31)-.5)*12*chaos):0;
  const stillOnScreen=1-THREE.MathUtils.smoothstep(cycle.phase,launch-.35,launch);
  const sync=cycle.level>0?Math.max(stillOnScreen,restored):1;
  const flicker=remaining*(1-THREE.MathUtils.smoothstep(chaos,.25,1)*.68*signalNoise(x,y,cellStep+59));
  const travel=wind*wind*(2-wind);
  const centerX=w*(.5+(signalNoise(x,y,windSeed+3)-.5)*.16);
  const centerY=h*(.5+(signalNoise(x,y,windSeed+4)-.5)*.15);
  const px=THREE.MathUtils.lerp((x+.5)*cw,centerX,travel)+(rowShift+localShift)*cw*sync;
  const py=THREE.MathUtils.lerp((y+.5)*ch,centerY,travel);
  // Local 3D compression already displaces the geometry in both render passes.
  // Only short residual signal slips remain; no screen-space circular overlay.
  const faultStrength=Math.max(glitch.strength,chaos);
  const slip=burst?(glitch.mode===2?Math.sin(y*.7+tick):y%3===0?-1:1)*cw*(glitch.mode===3?3.2:1.4)*faultStrength*sync:0;
  // Subpixel phosphor separation stays on silhouette and overlap boundaries.
  const edge=objectAt(x-1,y)!==id||objectAt(x+1,y)!==id||objectAt(x,y-1)!==id||objectAt(x,y+1)!==id;
  if(edge&&ink>.12){
   ctx.globalAlpha=(.14+ink*.13)*(1+scanEnergy*.35)*remaining;ctx.fillStyle='#ff7867';ctx.fillText(char,px+slip-.85,py);
   ctx.fillStyle='#79aaff';ctx.fillText(char,px+slip+.85,py+.15);
   ctx.globalAlpha=.08*remaining;ctx.fillStyle='#a3ffc7';ctx.fillText(char,px+slip,py-.4);
  }
  ctx.globalAlpha=clamp(.30+Math.pow(ink,.6)*.70+scanEnergy*.10,.30,1);ctx.fillStyle=xuanPurple?'#6000e8':violet?violetColor:'#ffffff';
  if(violet)ctx.globalAlpha=.9;
  ctx.globalAlpha*=flicker;
  if(burst){const alpha=ctx.globalAlpha;ctx.globalAlpha=alpha*.32*faultStrength;
   ctx.fillStyle='#ff526e';ctx.fillText(char,px+slip+cw*(.5+chaos*3),py);ctx.fillStyle='#55bfff';ctx.fillText(char,px+slip-cw*(.5+chaos*3),py);
   ctx.fillStyle=xuanPurple?'#6000e8':violet?violetColor:'#ffffff';ctx.globalAlpha=alpha;}
  if(x===Math.floor(hud.x/cw)&&y===Math.floor(hud.y/ch)){hud.color=xuanPurple?'#6000e8':violet?violetColor:'#ffffff';hud.alpha=ctx.globalAlpha;}
  markHudGlyph(px+slip,py,burst?cw*(.5+chaos*3):0);
  ctx.fillText(char,px+slip,py);visibleCells++;
 }
 drawHUD(now);
 ctx.globalAlpha=1;qa.peakWaveCells=Math.max(qa.peakWaveCells,waveCells);qa.peakViolet=Math.max(qa.peakViolet,violetCells);frames++;
 qa.waveCells=waveCells;qa.visibleCells=visibleCells;qa.violetCells=violetCells;qa.windCells=windCells;
}
requestAnimationFrame(render);
window.mff={get state(){return {frames,cols,rows,scale,paused,reducedMotion:reduced.matches,texture:'smooth-rounded',pulseMode:'mesh-geodesic-damped-wave',...qa,
 hud:{active:hud.active,engaged:hud.engaged,x:hud.x,y:hud.y,chars:hud.chars,color:hud.color,alpha:hud.alpha,defaultTags:hudTags.length},glitchMode:glitch.mode,
 cycle:{elapsed:cycle.elapsed,phase:cycle.phase,stage:cycle.stage,level:cycle.level,index:cycle.index,autoPulses:cycle.autoPulses},hudLayout:{count:hudTags.length,revision:hudRevision,cards:hud.cards},
 ambient:{bloom:'pure-white',chromaticEdges:true,glitchCount:glitch.count,glitchStrength:glitch.strength,scanCount:scan.count,scanActive:scan.active,segments:scan.segments,scanHeads:scan.heads.map(h=>h.y)},
 activePulses:pulses.filter(Boolean).map(p=>({age:p.age,span:p.span,source:p.source,mesh:p.mesh})),
 meshes:graphs.map(g=>({name:g.mesh.name,vertices:g.map.length,nodes:g.points.length})),seamCells,emissiveCells};}};
