const hudCanvas=document.createElement('canvas');
hudCanvas.style.cssText='position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:2';
hudCanvas.setAttribute('aria-hidden','true');document.body.appendChild(hudCanvas);
const hudCtx=hudCanvas.getContext('2d');
const hudTags=[];
let hudRevision=0,hudSuppressed=false;
let occupied=new Uint8Array(0),occupancySum=new Int32Array(0);
const hudBounds={left:0,right:0,top:0,bottom:0};
function clearHudOccupancy(){
 if(occupied.length!==cols*rows)occupied=new Uint8Array(cols*rows);else occupied.fill(0);
 Object.assign(hudBounds,{left:w,right:0,top:h,bottom:0});
}
function markHudGlyph(x,y,separation){
 const row=Math.floor(y/ch),left=Math.floor((x-separation)/cw),right=Math.floor((x+separation)/cw);
 if(row<0||row>=rows||right<0||left>=cols)return;
 occupied.fill(1,row*cols+Math.max(0,left),row*cols+Math.min(cols,right+1));
 hudBounds.left=Math.min(hudBounds.left,x-separation-cw/2);
 hudBounds.right=Math.max(hudBounds.right,x+separation+cw/2);
 hudBounds.top=Math.min(hudBounds.top,y-ch/2);
 hudBounds.bottom=Math.max(hudBounds.bottom,y+ch/2);
}
function sumHudOccupancy(){
 const stride=cols+1,size=stride*(rows+1);
 if(occupancySum.length!==size)occupancySum=new Int32Array(size);
 for(let y=0;y<rows;y++){
  let rowSum=0;
  for(let x=0;x<cols;x++){
   rowSum+=occupied[y*cols+x];
   occupancySum[(y+1)*stride+x+1]=occupancySum[y*stride+x+1]+rowSum;
  }
 }
}
function intersectsGlyphs({x,y,width,height}){
 const pad=12,stride=cols+1;
 const x0=clamp(Math.floor((x-pad)/cw),0,cols),x1=clamp(Math.ceil((x+width+pad)/cw),0,cols);
 const y0=clamp(Math.floor((y-pad)/ch),0,rows),y1=clamp(Math.ceil((y+height+pad)/ch),0,rows);
 return occupancySum[y1*stride+x1]-occupancySum[y0*stride+x1]-occupancySum[y1*stride+x0]+occupancySum[y0*stride+x0]>0;
}
function placeHudCard(cards,width,height,ax,ay,side){
 const margin=8,maxX=w-width-margin,maxY=h-height-margin;
 if(maxX<margin||maxY<margin)return null;
 const narrow=w<1000,preferredX=ax-width/2,preferredY=ay-height/2;
 const candidates=[];
 function offer(x,y,penalty){
  const rect={x:clamp(x,margin,maxX),y:clamp(y,margin,maxY),width,height};
  candidates.push({rect,score:penalty+Math.hypot(rect.x-preferredX,rect.y-preferredY)});
 }
 const top=hudBounds.top-height-20,bottom=hudBounds.bottom+20;
 const left=hudBounds.left-width-24,right=hudBounds.right+24;
 for(const x of [preferredX,margin,maxX,w/2-width/2,w/4-width/2,w*.75-width/2]){
  if(top>=margin)offer(x,top,narrow?0:35);
  if(bottom<=maxY)offer(x,bottom,narrow?0:35);
 }
 for(const y of [preferredY,margin,maxY,h/2-height/2,h/4-height/2,h*.75-height/2]){
  if(left>=margin)offer(left,y,(narrow?100:0)+(side<0?0:30));
  if(right<=maxX)offer(right,y,(narrow?100:0)+(side>0?0:30));
 }
 function available(rect){return !intersectsGlyphs(rect)&&!cards.some(c=>rect.x<c.x+c.width+8&&rect.x+rect.width+8>c.x&&rect.y<c.y+c.height+8&&rect.y+rect.height+8>c.y);}
 candidates.sort((a,b)=>a.score-b.score);
 const preferred=candidates.find(c=>available(c.rect));
 if(preferred)return preferred.rect;
 // Use clear pockets near the silhouette when the outer margins are too tight.
 let best=null,bestScore=Infinity;
 for(let y=margin;;y=Math.min(maxY,y+18)){
  for(let x=margin;;x=Math.min(maxX,x+18)){
   const score=Math.hypot(x-preferredX,y-preferredY);
   const rect={x,y,width,height};
   if(score<bestScore&&available(rect)){best=rect;bestScore=score;}
   if(x===maxX)break;
  }
  if(y===maxY)break;
 }
 return best;
}
function pickHudAnchor(tag){
 const graph=graphs[tag.gi];
 if(!graph.hudCandidates){
  graph.mesh.geometry.computeBoundingBox();
  const {min,max}=graph.mesh.geometry.boundingBox;
  graph.hudCandidates=[];
  graph.points.forEach((p,i)=>{if(p.z>40&&(p.x<min.x+35||p.x>max.x-35||p.y<min.y+35||p.y>max.y-35))graph.hudCandidates.push(i);});
 }
 const candidates=graph.hudCandidates;
 tag.idx=candidates[Math.floor(Math.random()*candidates.length)]??0;
 tag.side=Math.random()<.5?-1:1;
}
function placeTrackingText(cards,width,height,x,y){
 const reach=clamp(Math.min(w,h)*.085,28,112);
 const horizontal=x<w/2?1:-1,vertical=y<h/2?1:-1;
 const positions=[[horizontal,vertical],[-horizontal,vertical],[horizontal,-vertical],[-horizontal,-vertical]];
 const candidates=positions.map(([side,level])=>({
  x:clamp(x+(side>0?reach:-width-reach),8,Math.max(8,w-width-8)),
  y:clamp(y+(level>0?reach*.55:-height-reach*.55),8,Math.max(8,h-height-8)),width,height
 }));
 const clear=candidates.filter(r=>!cards.some(c=>r.x<c.x+c.width&&r.x+r.width>c.x&&r.y<c.y+c.height&&r.y+r.height>c.y));
 return clear.find(r=>!intersectsGlyphs(r))??clear[0]??candidates[0];
}
function drawReticle(c,x,y){
 const half=11,arm=5;
 c.beginPath();
 for(const dx of [-1,1])for(const dy of [-1,1]){
  c.moveTo(x+dx*(half-arm),y+dy*half);c.lineTo(x+dx*half,y+dy*half);c.lineTo(x+dx*half,y+dy*(half-arm));
 }
 c.stroke();
}
function drawHUD(now){
 if(hudCanvas.width!==canvas.width||hudCanvas.height!==canvas.height){hudCanvas.width=canvas.width;hudCanvas.height=canvas.height;}
 const c=hudCtx;c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,w,h);
 const cursorVisible=!hud.touch&&hud.x>=0&&hud.x<=w&&hud.y>=0&&hud.y<=h;
 canvas.style.cursor=cursorVisible?'none':'grab';
 if(cursorVisible){c.strokeStyle='#fff';c.lineWidth=1;c.globalAlpha=.85;drawReticle(c,hud.x,hud.y);}
 const suppress=cycle.stage==='chaos'||cycle.stage==='surface-recovery'||(cycle.stage==='escalating'&&cycle.level>.70);
 if(suppress){hudSuppressed=true;hud.active=false;hud.cards=[];return;}
 if(hudSuppressed){hudSuppressed=false;hudTags.forEach(t=>{t.visible=false;t.next=now+500+Math.random()*2400;});}
 if(now>hud.next&&!paused){
  hud.next=now+(reduced.matches?900:220);const chars='01ACF#<>/+';
  hud.chars=Array.from({length:10},()=>chars[Math.floor(Math.random()*chars.length)]).join('');
  hud.params=graphs.map(()=>({signal:(.88+Math.random()*.11).toFixed(3),phase:(Math.random()*360).toFixed(1)}));
 }
 if(!hudTags.length)graphs.forEach((_,gi)=>hudTags.push({gi,visible:false,next:now+200+Math.random()*1700}));
 sumHudOccupancy();
 const small=w<600,cards=[],segments=[];
 function connect(ax,ay,card,pointer=false,seed=0){
  const random=n=>{const v=Math.sin((seed+1)*127.1+n*311.7)*43758.5453;return v-Math.floor(v);};
  const ports=[
   {x:card.x+card.width/2,y:card.y,side:'top'},
   {x:card.x+card.width/2,y:card.y+card.height,side:'bottom'},
   {x:card.x,y:card.y+card.height/2,side:'left'},
   {x:card.x+card.width,y:card.y+card.height/2,side:'right'}
  ];
  const usable=ports.filter(p=>p.side==='top'?ay<=p.y:p.side==='bottom'?ay>=p.y:p.side==='left'?ax<=p.x:ax>=p.x);
  const ranked=(usable.length?usable:ports).sort((a,b)=>Math.hypot(ax-a.x,ay-a.y)-Math.hypot(ax-b.x,ay-b.y));
  const port=ranked[random(1)<.72?0:Math.min(1,ranked.length-1)];
  const {x,y}=port,dx=x-ax,dy=y-ay;
  const type=Math.abs(dx)<3?'vertical':Math.abs(dy)<3?'horizontal':random(2)<.22?'diagonal':['diagonal-horizontal','diagonal-vertical','horizontal-diagonal','vertical-diagonal'][Math.floor(random(3)*4)];
  const ratio=.36+random(4)*.28;
  const bend=type==='diagonal-horizontal'?{x:ax+dx*ratio,y}:type==='diagonal-vertical'?{x,y:ay+dy*ratio}:type==='horizontal-diagonal'?{x:ax+dx*ratio,y:ay}:type==='vertical-diagonal'?{x:ax,y:ay+dy*ratio}:null;
  segments.push({ax,ay,x,y,bend,pointer,type});
 }
 for(let i=0;i<hudTags.length;i++){
  const t=hudTags[i],graph=graphs[t.gi];
  if(!paused&&now>t.next){
   t.visible=!t.visible;t.next=now+(t.visible?2400+Math.random()*5100:650+Math.random()*2400);
   if(t.visible){pickHudAnchor(t);hudRevision++;}
  }
  if(!t.visible)continue;
  const point=graph.points[t.idx].clone().applyMatrix4(graph.mesh.matrixWorld).project(camera);
  const ax=(point.x+1)*w/2,ay=(1-point.y)*h/2;
  const card=placeHudCard(cards,148,38,ax,ay,t.side);
  if(!card)continue;
  const p=hud.params[i];
  const titles={'M-front':'M-FRONT / 1 Meta','F-small':'F-LARGE / 3 Field','F-large':'F-SMALL / 2 Form'};
  cards.push({...card,lines:[titles[graph.mesh.name],`SIG ${p?.signal||'.980'} P ${p?.phase||'0.0'}`]});
  connect(ax,ay,card,false,t.gi*100000+t.idx+hudRevision*1000);
 }
 const over=!!objectAt(Math.floor(hud.x/cw),Math.floor(hud.y/ch));
 hud.active=(over&&cursorVisible)||hud.engaged;
 if(hud.active){
  const card=placeTrackingText(cards,Math.min(w-16,172),76,hud.x,hud.y);
  cards.push({...card,pointer:true,lines:[hud.chars,`X ${Math.round(hud.x)} Y ${Math.round(hud.y)} PX`,`COLOR ${hud.color.toUpperCase()}`,`OPACITY ${hud.alpha.toFixed(2)}`]});
  connect(hud.x,hud.y,card,true,Math.floor(hud.x/90)*1000+Math.floor(hud.y/90));
  if(hud.touch){c.strokeStyle='#fff';c.globalAlpha=.85;drawReticle(c,hud.x,hud.y);}
 }
 c.lineWidth=.7;c.strokeStyle='#fff';c.font='12px "Courier New",monospace';c.textBaseline='top';c.textAlign='left';
 for(const s of segments){
  c.globalAlpha=s.pointer?.8:.38;c.beginPath();
  const first=s.bend??s,dx=first.x-s.ax,dy=first.y-s.ay,offset=s.pointer?11/Math.max(11,Math.abs(dx),Math.abs(dy)):0;
  c.moveTo(s.ax+dx*offset,s.ay+dy*offset);if(s.bend)c.lineTo(s.bend.x,s.bend.y);c.lineTo(s.x,s.y);c.stroke();
  if(!s.pointer)c.strokeRect(s.ax-3,s.ay-3,6,6);
 }
 for(const card of cards){
  c.globalAlpha=.8;c.fillStyle='rgba(0,0,0,.72)';c.fillRect(card.x,card.y,card.width,card.height);
  c.strokeStyle='rgba(255,255,255,.68)';c.lineWidth=.7;c.strokeRect(card.x+.5,card.y+.5,card.width-1,card.height-1);
  c.globalAlpha=card.pointer?.96:.86;c.fillStyle='#fff';
  card.lines.forEach((line,i)=>c.fillText(line,card.x+5,card.y+8+i*15,card.width-10));
 }
 hud.cards=cards.map(({lines,...card})=>card);
}
