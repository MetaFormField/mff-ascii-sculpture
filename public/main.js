import * as THREE from './vendor/three.module.js';
const canvas=document.querySelector('canvas'),ctx=canvas.getContext('2d');
const bloomCanvas=document.createElement('canvas'),bloomCtx=bloomCanvas.getContext('2d');let emissiveCells=0;
let renderer;
try{renderer=new THREE.WebGLRenderer({antialias:false,alpha:false});}catch(e){document.querySelector('#error').style.display='block';document.querySelector('#error').textContent='需要支持 WebGL 的浏览器。';throw e;}
renderer.setClearColor(0x000000);renderer.outputColorSpace=THREE.LinearSRGBColorSpace;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
const scene=new THREE.Scene(), group=new THREE.Group();scene.add(group);
const camera=new THREE.PerspectiveCamera(29,1,10,6000);camera.position.set(0,0,2450);camera.lookAt(0,0,0);
scene.add(new THREE.AmbientLight(0xffffff,.065));
function light(x,y,z,p){const l=new THREE.DirectionalLight(0xffffff,p);l.position.set(x,y,z);scene.add(l);return l;}
const key=light(-500,900,1000,2.1);key.castShadow=true;key.shadow.mapSize.set(1024,1024);Object.assign(key.shadow.camera,{left:-850,right:850,top:850,bottom:-850,near:1,far:4000});key.shadow.bias=-.0003;key.shadow.normalBias=2;
light(700,-250,800,.24);light(200,500,-500,.9);
// Reference-space cubic outlines, measured in pixels in the supplied 1280 square.
// Three closed, separate solids. M is placed in front of the large F.
const outlines={
large:[[284,335],[335,246,557,151,687,155],[792,141,855,181,851,235],[853,305,798,319,733,296],[654,269,585,275,533,328],[489,374,510,428,570,419],[627,410,674,365,711,376],[767,393,756,449,703,465],[656,476,600,474,577,513],[548,569,607,625,641,696],[671,765,645,815,594,829],[521,851,455,791,435,718],[416,647,412,566,371,509],[337,460,249,407,284,335]],
small:[[713,602],[766,546,891,465,955,467],[1020,456,1061,494,1062,542],[1065,591,1034,615,987,599],[928,579,880,578,842,618],[811,651,824,704,867,707],[914,711,955,665,1006,676],[1058,686,1060,733,1021,755],[979,777,910,758,875,792],[842,826,855,866,862,910],[881,971,837,1024,773,1044],[714,1065,681,1047,702,985],[727,914,763,846,761,783],[760,715,690,655,713,602]],
m:[[188,624],[199,552,241,494,281,514],[337,526,375,619,404,677],[432,736,451,723,478,686],[521,624,561,657,600,710],[650,778,679,872,672,962],[668,1037,640,1077,569,1091],[501,1111,467,1081,486,1014],[506,947,548,861,523,823],[502,783,465,800,448,858],[430,916,429,972,410,982],[383,992,390,920,376,862],[365,814,350,762,323,768],[287,777,295,835,311,896],[330,966,321,975,286,952],[206,900,158,759,188,624]]};

function inflate(g,shape){
 const src=g.attributes.position, out=[],edge=shape.getPoints(80);
 function emit(a,b,c,depth=0){
  const flat=Math.abs(a[2]-42)<.01&&Math.abs(b[2]-42)<.01&&Math.abs(c[2]-42)<.01;
  if(depth<7&&Math.max(Math.hypot(a[0]-b[0],a[1]-b[1]),Math.hypot(b[0]-c[0],b[1]-c[1]),Math.hypot(c[0]-a[0],c[1]-a[1]))>28){
   const ab=a.map((v,i)=>(v+b[i])/2),bc=b.map((v,i)=>(v+c[i])/2),ca=c.map((v,i)=>(v+a[i])/2);
   emit(a,ab,ca,depth+1);emit(ab,b,bc,depth+1);emit(ca,bc,c,depth+1);emit(ab,bc,ca,depth+1);return;
  }
  for(const v of [a,b,c]){let z=v[2];if(flat){let d=Infinity;for(let j=0;j<edge.length-1;j++){const p=edge[j],q=edge[j+1],dx=q.x-p.x,dy=q.y-p.y,t=THREE.MathUtils.clamp(((v[0]-p.x)*dx+(v[1]-p.y)*dy)/(dx*dx+dy*dy||1),0,1);d=Math.min(d,Math.hypot(v[0]-p.x-t*dx,v[1]-p.y-t*dy));}z+=112*(1-Math.exp(-d/65));}out.push(v[0],v[1],z);}
 }
 for(let i=0;i<src.count;i+=3)emit([src.getX(i),src.getY(i),src.getZ(i)],[src.getX(i+1),src.getY(i+1),src.getZ(i+1)],[src.getX(i+2),src.getY(i+2),src.getZ(i+2)]);
 const result=new THREE.BufferGeometry();result.setAttribute('position',new THREE.Float32BufferAttribute(out,3));result.computeVertexNormals();
 const n=result.attributes.normal, sums=new Map(),keys=[];
 for(let i=0;i<out.length/3;i++){const k=out.slice(i*3,i*3+3).map(v=>v.toFixed(3)).join(',');keys.push(k);const sum=sums.get(k)||new THREE.Vector3();sum.add(new THREE.Vector3(n.getX(i),n.getY(i),n.getZ(i)));sums.set(k,sum);}
 for(let i=0;i<keys.length;i++){const v=sums.get(keys[i]).normalize();n.setXYZ(i,v.x,v.y,v.z);}g.dispose();return result;
}

function solid(name,commands,z){const s=new THREE.Shape();s.moveTo(commands[0][0]-640,640-commands[0][1]);for(const c of commands.slice(1))s.bezierCurveTo(c[0]-640,640-c[1],c[2]-640,640-c[3],c[4]-640,640-c[5]);s.closePath();const g=new THREE.ExtrudeGeometry(s,{depth:42,steps:2,bevelEnabled:true,bevelThickness:62,bevelSize:22,bevelSegments:18,curveSegments:28});g.computeVertexNormals();const mesh=new THREE.Mesh(inflate(g,s),new THREE.MeshPhongMaterial({color:0x999999,specular:0xffffff,shininess:64}));mesh.name=name;mesh.position.z=z;mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);return mesh;}
solid('F-large',outlines.large,-140);solid('F-small',outlines.small,-10);solid('M-front',outlines.m,135);
// Smooth inflated faces and rounded bevels; no fluid surface displacement.
const fluidUniforms={uFlowTime:{value:0},uFlowDrive:{value:0}};
group.children.forEach(mesh=>{mesh.material.shininess=48;});
// A second, unlit ID pass locates the actual moving M/F occlusion boundary.
const idMaterials=group.children.map((mesh,i)=>new THREE.MeshBasicMaterial({color:new THREE.Color((i+1)/255,0,0),toneMapped:false}));
const surfaceMaterials=group.children.map(mesh=>mesh.material);

const restPositions=group.children.map(mesh=>mesh.position.clone());
const target=new THREE.WebGLRenderTarget(1,1,{minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,depthBuffer:true});
let w,h,cols,rows,cw=7,ch=11,pixels,ids,contactField,scale=1,tx=0,ty=0,rx=0,ry=0,paused=matchMedia('(prefers-reduced-motion: reduce)').matches,time=0,last=0,frames=0,hover={x:-999,y:-999,strength:0},glowCount=0;
let mouseX=0,mouseY=0,followX=0,followY=0,drive=0,flowClock=0,moveAt=0,moveX=0,moveY=0,velocityX=0,velocityY=0,trailSerial=0,emittedTotal=0,peakDrive=0;
const trails=[];
function trackPointer(e){
 const at=performance.now(),elapsed=Math.max(16,at-moveAt);
 const dx=moveAt?e.clientX-moveX:0,dy=moveAt?e.clientY-moveY:0;
 velocityX=clamp(dx/elapsed,-2,2);velocityY=clamp(dy/elapsed,-2,2);
 drive=Math.min(1.8,Math.hypot(velocityX,velocityY)*3);peakDrive=Math.max(peakDrive,drive);
 mouseX=(e.clientX/w-.5)*2;mouseY=(e.clientY/h-.5)*2;
 if(false){
  for(let j=0;j<3;j++){const x=Math.floor(e.clientX/cw)+(j-1)*2,y=Math.floor(e.clientY/ch)+(j%2?1:-1);if(!objectAt(x,y))continue;
   const k=((rows-y-1)*cols+x)*4,l=pixels[k]/255;const char=ramp[Math.max(1,Math.min(ramp.length-1,Math.floor(Math.pow(l*2.15,.86)*(ramp.length-1))))];
   emittedTotal++;trails.push({x:x*cw,y:y*ch,vx:velocityX*65+Math.sin(trailSerial)*8,vy:velocityY*65-8,life:1.15,char,phase:trailSerial++});
  }if(trails.length>90)trails.splice(0,trails.length-90);
 }
 moveAt=at;moveX=e.clientX;moveY=e.clientY;
}
const pointers=new Map();let pinch=0;
const clamp=THREE.MathUtils.clamp;
function resize(){w=innerWidth;h=innerHeight;const d=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);ctx.setTransform(d,0,0,d,0,0);cw=w<600?4:6;ch=cw*1.6;cols=Math.ceil(w/cw);rows=Math.ceil(h/ch);target.setSize(cols,rows);pixels=new Uint8Array(cols*rows*4);ids=new Uint8Array(cols*rows*4);contactField=new Float32Array(cols*rows);const aspect=w/h,span=1260;camera.aspect=aspect;camera.fov=THREE.MathUtils.radToDeg(2*Math.atan(span*Math.max(1,1/aspect)/(2*2450)));camera.updateProjectionMatrix();ctx.font=`${ch}px "Courier New",monospace`;ctx.textBaseline='top';bloomCanvas.width=w;bloomCanvas.height=h;bloomCtx.font=ctx.font;bloomCtx.textBaseline='top';}
addEventListener('resize',resize);resize();
canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});hover={x:e.clientX,y:e.clientY,strength:1};if(pointers.size===2){const p=[...pointers.values()];pinch=Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y);}});
canvas.addEventListener('pointermove',e=>{trackPointer(e);hover={x:e.clientX,y:e.clientY,strength:1};const p=pointers.get(e.pointerId);if(!p)return;const dx=e.clientX-p.x,dy=e.clientY-p.y;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.size===2){const a=[...pointers.values()],n=Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y);if(pinch>0)scale=clamp(scale*n/pinch,.75,1.18);pinch=n;}else{ty=clamp(ty+dx*.002,-.27,.27);tx=clamp(tx+dy*.002,-.19,.19);}});
for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>{pointers.delete(e.pointerId);pinch=0;});canvas.addEventListener('pointerleave',()=>{hover.strength=0;mouseX=mouseY=0;moveAt=0;});
canvas.addEventListener('wheel',e=>{e.preventDefault();scale=clamp(scale*Math.exp(-e.deltaY*.001),.75,1.18);},{passive:false});
canvas.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown',' '].includes(e.key))e.preventDefault();if(e.key==='ArrowLeft')ty=clamp(ty-.04,-.27,.27);if(e.key==='ArrowRight')ty=clamp(ty+.04,-.27,.27);if(e.key==='ArrowUp')tx=clamp(tx-.04,-.19,.19);if(e.key==='ArrowDown')tx=clamp(tx+.04,-.19,.19);if(e.key===' ')paused=!paused;if(e.key.toLowerCase()==='r'){tx=ty=0;scale=1;}});
// Increasing ink coverage; no noise, particles, or random character choice.
const ramp=' .,:;!irsxaco235hMHGS#9B&@';
let seamCells=0;
function objectAt(x,y){if(x<0||y<0||x>=cols||y>=rows)return 0;return ids[((rows-y-1)*cols+x)*4];}
function updateContactField(){
 for(let y=0;y<rows;y++)for(let x=0;x<cols;x++)contactField[y*cols+x]=objectAt(x,y)===3?0:8;
 for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){const i=y*cols+x;let d=contactField[i];if(x)d=Math.min(d,contactField[i-1]+1);if(y)d=Math.min(d,contactField[i-cols]+1);if(x&&y)d=Math.min(d,contactField[i-cols-1]+1.414);if(y&&x<cols-1)d=Math.min(d,contactField[i-cols+1]+1.414);contactField[i]=d;}
 for(let y=rows-1;y>=0;y--)for(let x=cols-1;x>=0;x--){const i=y*cols+x;let d=contactField[i];if(x<cols-1)d=Math.min(d,contactField[i+1]+1);if(y<rows-1)d=Math.min(d,contactField[i+cols]+1);if(x<cols-1&&y<rows-1)d=Math.min(d,contactField[i+cols+1]+1.414);if(x&&y<rows-1)d=Math.min(d,contactField[i+cols-1]+1.414);contactField[i]=d;}
}

// Click energy is bounded in time and space; dragging does not fire a pulse.
const pulses=[];let pulseCount=0,lastPulseAt=-10000,clickStart=null,clickDragged=false,peakViolet=0,lastPulseOrigin=null;
canvas.addEventListener('pointerdown',e=>{clickStart={x:e.clientX,y:e.clientY};clickDragged=pointers.size>1;});
canvas.addEventListener('pointermove',e=>{if(clickStart&&Math.hypot(e.clientX-clickStart.x,e.clientY-clickStart.y)>7)clickDragged=true;});
canvas.addEventListener('click',e=>{
 const now=performance.now();if(clickDragged||paused||now-lastPulseAt<180)return;
 const x=e.clientX>=0?e.clientX:(clickStart?.x>=0?clickStart.x:w/2),y=e.clientY>=0?e.clientY:(clickStart?.y>=0?clickStart.y:h/2);
 pulses.push({x,y,start:now,radius:0,energy:1,age:0});if(pulses.length>3)pulses.shift();
 pulseCount++;lastPulseAt=now;lastPulseOrigin=[x,y];
});
function updatePulses(now){for(let i=pulses.length-1;i>=0;i--){const p=pulses[i];p.age=now-p.start;if(paused||p.age>1000){pulses.splice(i,1);continue;}
 const t=p.age/1000;p.radius=t*Math.max(w,h)*1.12;p.energy=Math.pow(1-t,1.25);}}
function pulseAt(x,y){let energy=0;for(const p of pulses){const d=Math.abs(Math.hypot(x-p.x,y-p.y)-p.radius);energy=Math.max(energy,Math.max(0,1-d/44)*p.energy);}return energy;}
// Brief, spatially limited signal faults. Quiet frames have no overlays or color.
const glitch={next:performance.now()+9000,start:-10000,duration:320,count:0,active:false,strength:0,band:0};
function updateGlitch(now){
 if(paused){glitch.active=false;glitch.strength=0;glitch.next=now+10000;return;}
 if(now>=glitch.next){glitch.start=now;glitch.count++;glitch.band=.24+((glitch.count*37)%43)/100;glitch.next=now+9000+((glitch.count*1741)%5000);}
 const age=now-glitch.start;
 glitch.active=age>=0&&age<glitch.duration;
 glitch.strength=glitch.active?Math.sin(Math.PI*age/glitch.duration):0;
}
function faultAt(x,y){
 if(!glitch.active||x<cols*.16||x>cols*.85)return false;
 return Math.abs(y/rows-glitch.band)<.027||Math.abs(y/rows-(glitch.band+.105))<.012;
}

function emitGlow(char,x,y,ink,color){
 const level=THREE.MathUtils.smoothstep(ink,.53,.94);if(level<=0)return;
 bloomCtx.globalAlpha=level*.9;bloomCtx.fillStyle=color;bloomCtx.fillText(char,x,y);emissiveCells++;
}
function compositeBloom(){
 ctx.save();ctx.globalCompositeOperation='screen';ctx.shadowBlur=0;
 ctx.filter='blur(11px)';ctx.globalAlpha=.72;ctx.drawImage(bloomCanvas,0,0,w,h);
 ctx.filter='blur(3px)';ctx.globalAlpha=.56;ctx.drawImage(bloomCanvas,0,0,w,h);ctx.restore();
}


function render(now){requestAnimationFrame(render);if(document.hidden){last=now;glitch.next=now+10000;return;}updateGlitch(now);updatePulses(now);const dt=Math.min((now-last)/1000,.05);last=now;if(!paused){time+=dt;drive*=Math.exp(-dt*2.4);flowClock+=dt*(.48+drive*2.5);}followX+=(mouseX-followX)*(1-Math.exp(-dt*4));followY+=(mouseY-followY)*(1-Math.exp(-dt*4));fluidUniforms.uFlowTime.value=flowClock;fluidUniforms.uFlowDrive.value=drive;rx+=(tx-rx)*.09;ry+=(ty-ry)*.09;group.rotation.set(rx-.035+followY*.13+Math.sin(time*.34)*.045,ry-.085+followX*.2+Math.sin(time*.29)*.085,-followX*.025+Math.sin(time*.15)*.012);group.position.set(followX*20,-followY*15,0);group.scale.setScalar(scale);
 group.children.forEach((mesh,i)=>{const phase=i*2.1,base=restPositions[i];mesh.position.set(base.x+Math.sin(time*.64+phase)*8,base.y+Math.sin(time*.8+phase)*16,base.z+Math.sin(time*.59+phase)*15);mesh.rotation.set(Math.sin(time*.48+phase)*.012,Math.sin(time*.53+phase)*.018,Math.sin(time*.56+phase)*.012);});
 renderer.setRenderTarget(target);renderer.render(scene,camera);renderer.readRenderTargetPixels(target,0,0,cols,rows,pixels);renderer.shadowMap.autoUpdate=false;group.children.forEach((mesh,i)=>mesh.material=idMaterials[i]);renderer.render(scene,camera);renderer.readRenderTargetPixels(target,0,0,cols,rows,ids);group.children.forEach((mesh,i)=>mesh.material=surfaceMaterials[i]);renderer.shadowMap.autoUpdate=true;updateContactField();renderer.setRenderTarget(null);ctx.shadowBlur=0;ctx.globalAlpha=1;ctx.fillStyle='#000';ctx.fillRect(0,0,w,h);ctx.fillStyle='#fff';bloomCtx.clearRect(0,0,w,h);emissiveCells=0;glowCount=0;seamCells=0;let violetCells=0;for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){const i=((rows-y-1)*cols+x)*4;let l=(pixels[i]*.2126+pixels[i+1]*.7152+pixels[i+2]*.0722)/255;if(l<.006)continue;
 const id=ids[i];let contact=8;
 if(id===1){contact=contactField[y*cols+x];if(contact<8){const t=clamp((contact-1)/7,0,1);l*=.04+.96*t*t*(3-2*t);seamCells++;}}
 // Sparse punctuation and restrained luminance make shadowed surfaces recede.
 let ink=clamp(Math.pow(l*2.15,.86),0,1);
 let char=ramp[Math.max(1,Math.min(ramp.length-1,Math.floor(ink*(ramp.length-1))))];
 if(id===1&&contact<=2.5)char=contact<1.5?'.':',';
 const pulseEnergy=pulseAt(x*cw,y*ch),pulseTick=Math.floor((now-lastPulseAt)/85);
 const fault=faultAt(x,y)||pulseEnergy>.08,signal=(x*73+y*31+glitch.count*17+(pulseEnergy>.08?pulseTick*19:0))%101;
 const faultPower=Math.max(glitch.strength,pulseEnergy);
 const violet=fault&&signal<(pulseEnergy>.08?14:8)&&Math.floor((now-(pulseEnergy>.08?lastPulseAt:glitch.start))/85)%2===0;
 if(violet)violetCells++;
 ctx.fillStyle='#fff';
 // A small missing packet stays in place for the duration of this burst.
 if(fault&&x>cols*(.32+(glitch.count%3)*.07)&&x<cols*(.40+(glitch.count%3)*.07)&&y/rows<glitch.band+.02)continue;
 if(fault&&signal<(pulseEnergy>.08?40:13))char='01/:+_#'[signal%7];
 
 ctx.globalAlpha=clamp(.32+Math.pow(ink,.6)*.68,.32,1);const px=x*cw,py=y*ch;ctx.shadowBlur=0;if(fault){
  const offset=(y%3===0?-1:1)*cw*(2.5+Math.sin(pulseTick*2.1)*pulseEnergy*2)*faultPower;
  ctx.shadowBlur=0;const alpha=ctx.globalAlpha;
  ctx.globalAlpha=alpha*.48*faultPower;ctx.fillStyle='#ff526e';ctx.fillText(char,px+offset+cw*.7,py);
  ctx.fillStyle='#55bfff';ctx.fillText(char,px+offset-cw*.7,py+.5);
  ctx.fillStyle=violet?'#6000e8':'#fff';ctx.globalAlpha=violet?1:alpha;ctx.fillText(char,px+offset,py);emitGlow(char,px+offset,py,ink,violet?'#6000e8':'#fff');
 }else {ctx.fillText(char,px,py);emitGlow(char,px,py,ink,'#fff');}}ctx.shadowBlur=0;compositeBloom();
 for(let i=trails.length-1;i>=0;i--){const p=trails[i];if(!paused){p.life-=dt;p.vx*=Math.exp(-dt*1.7);p.vy*=Math.exp(-dt*1.7);p.x+=p.vx*dt+Math.sin(flowClock+p.phase)*dt*5;p.y+=p.vy*dt;}if(p.life<=0){trails.splice(i,1);continue;}ctx.globalAlpha=Math.pow(p.life/1.15,2)*.65;ctx.fillText(p.life<.3?'.':p.life<.6?',':p.char,p.x,p.y);}
 if(glitch.active){ctx.shadowBlur=0;ctx.fillStyle='#000';ctx.globalAlpha=.6*glitch.strength;
 const scan=(glitch.band+(now-glitch.start)/glitch.duration*.05)*h;ctx.fillRect(w*.16,scan,w*.69,1.3);
 ctx.globalAlpha=.2*glitch.strength;ctx.fillStyle='#fff';ctx.fillRect(w*.24,scan+ch*1.5,w*.43,.6);}
 // A sparse electronic wave remains visible when it crosses empty space.
 ctx.shadowBlur=0;
 for(const p of pulses){ctx.fillStyle='#6000e8';ctx.globalAlpha=p.energy*.52;
  const samples=Math.min(120,Math.max(16,Math.floor(p.radius/5)));
  for(let k=0;k<samples;k++){if(k%4===0)continue;const a=k/samples*Math.PI*2;ctx.fillText(k%3===0?'+':'.',p.x+Math.cos(a)*p.radius,p.y+Math.sin(a)*p.radius);}
  // Three brief scan packets accompany the wave, then disappear.
  if(p.age%260<95){ctx.fillStyle='#000';ctx.globalAlpha=.6*p.energy;const sy=p.y+(p.age/1000-.25)*h*.45;ctx.fillRect(p.x-p.radius,sy,p.radius*2,1.5);
   ctx.fillStyle='#6000e8';ctx.globalAlpha=.36*p.energy;ctx.fillRect(p.x-p.radius*.7,sy+ch,p.radius*1.4,.8);}
 }
 peakViolet=Math.max(peakViolet,violetCells);
 ctx.fillStyle='#fff';ctx.globalAlpha=1;hover.strength*=.985;frames++;canvas.dataset.qa=JSON.stringify({frames,seamCells,glowCount,emissiveCells,scale,pulse:{count:pulseCount,active:pulses.length,origin:lastPulseOrigin,peakViolet},glitch:{active:glitch.active,count:glitch.count,duration:glitch.duration,nextIn:Math.round(glitch.next-now)},camera:camera.type,rotation:group.rotation.toArray().slice(0,3),time,flowClock,drive,peakDrive,emittedTotal,trails:trails.length,follow:[followX,followY],positions:group.children.map(m=>m.position.toArray())});}
requestAnimationFrame(render);
// Read-only diagnostics for QA, never drawn into the artwork.
window.mff={get state(){return {frames,cols,rows,scale,rotation:[group.rotation.x,group.rotation.y],target:[tx,ty],glowCount,seamCells,paused,meshes:group.children.map(o=>({name:o.name,position:o.position.toArray(),z:o.position.z,vertices:o.geometry.attributes.position.count})),webgl:renderer.getContext().getParameter(renderer.getContext().VERSION)};}};
