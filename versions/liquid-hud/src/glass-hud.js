// A real WebGL2 lens pass samples the live sculpture, not a CSS backdrop blur.
const glassCanvas=document.createElement('canvas'),hudCanvas=document.createElement('canvas');
for(const [i,c] of [glassCanvas,hudCanvas].entries()){
 c.style.cssText=`position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:${i+1}`;
 c.setAttribute('aria-hidden','true');document.body.appendChild(c);
}
const hudCtx=hudCanvas.getContext('2d');
const glass=glassCanvas.getContext('webgl2',{alpha:true,premultipliedAlpha:false,antialias:false});
if(!glass)throw new Error('Liquid glass requires WebGL2');
function compileGlass(type,source){const shader=glass.createShader(type);glass.shaderSource(shader,source);glass.compileShader(shader);if(!glass.getShaderParameter(shader,glass.COMPILE_STATUS))throw new Error(glass.getShaderInfoLog(shader));return shader;}
const glassProgram=glass.createProgram();
glass.attachShader(glassProgram,compileGlass(glass.VERTEX_SHADER,`#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.0-1.0,0,1);}`));
glass.attachShader(glassProgram,compileGlass(glass.FRAGMENT_SHADER,`#version 300 es
precision highp float;
uniform sampler2D uImage;
uniform vec2 uSize;
uniform float uDpr;
uniform int uCount;
uniform vec4 uCards[5];
out vec4 frag;
float sdf(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.0))+min(max(q.x,q.y),0.0)-r;}
float thickness(vec2 p,vec2 b){
 float d=max(0.0,-sdf(p,b,0.0));float t=clamp(d/13.0,0.0,1.0);
 // Circular convex edge cross-section, with a shallow convex central body.
 float rim=7.0*sqrt(max(0.0,1.0-(1.0-t)*(1.0-t)));
 vec2 e=p/max(b,vec2(1));return rim+2.4*max(0.0,1.0-dot(e,e)*0.45);
}
vec2 lensRay(vec3 n,float depth,float ior){
 vec3 inside=refract(vec3(0,0,-1),n,1.0/ior);
 vec3 exitRay=refract(inside,vec3(0,0,1),ior);
 return inside.xy*(depth/max(.16,-inside.z))+exitRay.xy*(12.0/max(.16,-exitRay.z));
}
void main(){
 vec2 screen=vec2(gl_FragCoord.x/uDpr,uSize.y-gl_FragCoord.y/uDpr);
 vec4 card=vec4(0);bool found=false;
 for(int i=0;i<5;i++){if(i>=uCount)break;vec4 c=uCards[i];if(sdf(screen-c.xy-c.zw*.5,c.zw*.5,0.0)<1.0){card=c;found=true;}}
 if(!found){frag=vec4(0);return;}
 vec2 halfSize=card.zw*.5,p=screen-card.xy-halfSize;float sd=sdf(p,halfSize,0.0);
 float depth=thickness(p,halfSize),eps=.35;
 vec2 gradient=vec2(thickness(p+vec2(eps,0),halfSize)-thickness(p-vec2(eps,0),halfSize),thickness(p+vec2(0,eps),halfSize)-thickness(p-vec2(0,eps),halfSize))/(2.0*eps);
 vec3 n=normalize(vec3(-gradient,1));
 // Snell refraction through front curved face and planar back, separate IORs.
 vec2 red=lensRay(n,depth,1.496),green=lensRay(n,depth,1.500),blue=lensRay(n,depth,1.504);
 vec3 color=vec3(texture(uImage,clamp((screen+red)/uSize,0.0,1.0)).r,texture(uImage,clamp((screen+green)/uSize,0.0,1.0)).g,texture(uImage,clamp((screen+blue)/uSize,0.0,1.0)).b);
 color*=.38;
 float fresnel=.04+.96*pow(1.0-n.z,5.0);
 float innerCos=normalize(vec3(-gradient*.55,1.0)).z;
 float innerFresnel=.04+.96*pow(1.0-innerCos,5.0);
 float outer=exp(-pow((sd+1.0)/.7,2.0)),inner=exp(-pow((sd+3.0)/.85,2.0));
 float directional=.30+.70*max(0.0,dot(n,normalize(vec3(-.5,-.8,.45))));
 vec3 spectral=vec3(.70+.30*sin(p.y*.027),.75+.25*sin(p.x*.022+2.1),.80+.20*sin(p.y*.019+4.2));
 color+=vec3(1.0)*(outer*(.24+fresnel*.65)+inner*(.10+innerFresnel*.45))*directional+spectral*fresnel*.16;
 frag=vec4(color,(1.0-smoothstep(-.7,.7,sd))*.88);
}`));
glass.linkProgram(glassProgram);if(!glass.getProgramParameter(glassProgram,glass.LINK_STATUS))throw new Error(glass.getProgramInfoLog(glassProgram));
const glassTexture=glass.createTexture();glass.bindTexture(glass.TEXTURE_2D,glassTexture);
glass.texParameteri(glass.TEXTURE_2D,glass.TEXTURE_MIN_FILTER,glass.LINEAR);glass.texParameteri(glass.TEXTURE_2D,glass.TEXTURE_MAG_FILTER,glass.LINEAR);
glass.texParameteri(glass.TEXTURE_2D,glass.TEXTURE_WRAP_S,glass.CLAMP_TO_EDGE);glass.texParameteri(glass.TEXTURE_2D,glass.TEXTURE_WRAP_T,glass.CLAMP_TO_EDGE);
const gu=Object.fromEntries(['uImage','uSize','uDpr','uCount','uCards[0]'].map(n=>[n,glass.getUniformLocation(glassProgram,n)]));
const hudTags=[];let hudLayoutAt=0,hudRevision=0,hudSuppressed=false;
function renderGlass(cards){
 for(const c of [glassCanvas,hudCanvas])if(c.width!==canvas.width||c.height!==canvas.height){c.width=canvas.width;c.height=canvas.height;}
 glass.viewport(0,0,glassCanvas.width,glassCanvas.height);glass.clearColor(0,0,0,0);glass.clear(glass.COLOR_BUFFER_BIT);
 glass.useProgram(glassProgram);glass.activeTexture(glass.TEXTURE0);glass.bindTexture(glass.TEXTURE_2D,glassTexture);
 glass.pixelStorei(glass.UNPACK_FLIP_Y_WEBGL,false);glass.texImage2D(glass.TEXTURE_2D,0,glass.RGBA,glass.RGBA,glass.UNSIGNED_BYTE,canvas);
 glass.uniform1i(gu.uImage,0);glass.uniform2f(gu.uSize,w,h);glass.uniform1f(gu.uDpr,dpr);glass.uniform1i(gu.uCount,cards.length);
 const data=new Float32Array(20);cards.forEach((c,i)=>data.set([c.x,c.y,c.width,c.height],i*4));glass.uniform4fv(gu['uCards[0]'],data);
 glass.drawArrays(glass.TRIANGLES,0,3);
}
function drawHUD(now){
 const suppress=cycle.stage==='chaos'||cycle.stage==='surface-recovery'||(cycle.stage==='escalating'&&cycle.level>.70);
 if(suppress){hudSuppressed=true;hud.active=false;canvas.style.cursor='grab';renderGlass([]);hudCtx.clearRect(0,0,hudCanvas.width,hudCanvas.height);hud.cards=[];return;}
 if(hudSuppressed){hudSuppressed=false;hudTags.forEach(t=>{t.visible=false;t.next=now+500+Math.random()*2400;});}
 if(now>hud.next&&!paused){hud.next=now+(reduced.matches?900:220);const chars='01ACF#<>/+';
  hud.chars=Array.from({length:10},()=>chars[Math.floor(Math.random()*chars.length)]).join('');
  hud.params=Array.from({length:4},()=>({signal:(.88+Math.random()*.11).toFixed(3),phase:(Math.random()*360).toFixed(1)}));
 }
 const small=w<600,bw=small?112:140;
 if(!hudTags.length){
  hudLayoutAt=now+2600+Math.random()*2100;hudRevision++;
  const count=3;hudTags.length=0;
  const used=new Set();
  for(let i=0;i<count;i++){
   const gi=(i+hudRevision)%3,graph=graphs[gi];let idx=0;
   // Randomly select from the outer, front-facing portion of each actual mesh.
   const box=graph.mesh.geometry.boundingBox||(graph.mesh.geometry.computeBoundingBox(),graph.mesh.geometry.boundingBox);
   let candidates=graph.hudCandidates;
   if(!candidates){candidates=[];graph.points.forEach((p,j)=>{if(p.z>40&&(p.x<box.min.x+35||p.x>box.max.x-35||p.y<box.min.y+35||p.y>box.max.y-35))candidates.push(j);});graph.hudCandidates=candidates;}
   do{idx=candidates[Math.floor(Math.random()*candidates.length)];}while(used.has(`${gi}/${idx}`));used.add(`${gi}/${idx}`);
   hudTags.push({gi,idx,side:Math.random()<.5?-1:1,dy:(Math.random()-.5)*60,visible:false,next:now+200+Math.random()*1700});
  }
 }
 const cards=[],segments=[];
 const bounds={left:w,right:0,top:h,bottom:0};
 if(w>=1000){for(let y=0;y<rows;y++)for(let x=0;x<cols;x++)if(objectAt(x,y)){bounds.left=Math.min(bounds.left,x*cw);bounds.right=Math.max(bounds.right,(x+1)*cw);bounds.top=Math.min(bounds.top,y*ch);bounds.bottom=Math.max(bounds.bottom,(y+1)*ch);}}
 for(let i=0;i<hudTags.length;i++){
  const t=hudTags[i],graph=graphs[t.gi];
  if(!paused&&now>t.next){t.visible=!t.visible;t.next=now+(t.visible?2400+Math.random()*5100:650+Math.random()*2400);if(t.visible){const a=graph.hudCandidates;t.idx=a[Math.floor(Math.random()*a.length)];t.side=Math.random()<.5?-1:1;t.dy=(Math.random()-.5)*90;hudRevision++;}}
  if(!t.visible)continue;
  const point=graph.points[t.idx].clone().applyMatrix4(graph.mesh.matrixWorld).project(camera);
  const ax=(point.x+1)*w/2,ay=(1-point.y)*h/2;
  let x=clamp(ax+(t.side>0?50:-bw-50),6,w-bw-6),y=clamp(ay-17+t.dy,6,h-45);
  if(w>=1000){
   if(bounds.left>bw+24||w-bounds.right>bw+24)x=t.side<0&&bounds.left>bw+24?bounds.left-bw-16:bounds.right+bw+24<w?bounds.right+16:bounds.left-bw-16;
   else y=i%2===0?Math.max(6,bounds.top-52):Math.min(h-44,bounds.bottom+16);
  }
  // Resolve collisions locally, while keeping the label close to its anchor.
  for(let tries=0;tries<5&&cards.some(c=>Math.abs(c.x-x)<bw+5&&Math.abs(c.y-y)<43);tries++)y=clamp(y+(i%2?44:-44),6,h-45);
  const p=hud.params[i];cards.push({x,y,width:bw,height:38,lines:[`${graph.mesh.name.toUpperCase()} / ${i+1}`,`SIG ${p?.signal||'.980'} P ${p?.phase||'0.0'}`]});
  segments.push({ax,ay,x:x+(ax>x+bw/2?bw:0),y:y+17});
 }
 const over=!!objectAt(Math.floor(hud.x/cw),Math.floor(hud.y/ch));hud.active=(over&&!hud.touch)||hud.engaged;canvas.style.cursor=hud.active?'none':'grab';
 if(hud.active){const width=small?150:174,x=clamp(hud.x+(hud.x<w*.58?30:-width-30),6,w-width-6),y=clamp(hud.y-85,6,h-79);
  cards.push({x,y,width,height:76,lines:[hud.chars,`X ${Math.round(hud.x)} Y ${Math.round(hud.y)} PX`,`COLOR ${hud.color.toUpperCase()}`,`OPACITY ${hud.alpha.toFixed(2)}`]});
  segments.push({ax:hud.x,ay:hud.y,x:x+(hud.x>x+width/2?width:0),y:y+14,pointer:true});
 }
 renderGlass(cards);
 const c=hudCtx;c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,w,h);c.lineWidth=.7;c.strokeStyle='#fff';c.fillStyle='#fff';c.font=`${small?9:10}px "Courier New",monospace`;c.textBaseline='top';c.textAlign='left';
 for(const s of segments){c.globalAlpha=s.pointer?.8:.38;c.beginPath();c.moveTo(s.ax,s.ay);c.lineTo(s.x+(s.x>s.ax?-8:8),s.y);c.lineTo(s.x,s.y);c.stroke();c.strokeRect(s.ax-(s.pointer?11:3),s.ay-(s.pointer?14:3),s.pointer?22:6,s.pointer?28:6);}
 c.globalAlpha=.86;for(const card of cards)card.lines.forEach((line,i)=>c.fillText(line,card.x+9,card.y+9+i*15));
 hud.cards=cards.map(({lines,...c})=>c);
}
