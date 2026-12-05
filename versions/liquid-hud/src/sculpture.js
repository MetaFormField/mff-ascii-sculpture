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
