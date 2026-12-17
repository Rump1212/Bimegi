import * as THREE from 'three';
import { GLTFLoader } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/GLTFLoader.js';

// RAMP 0.2 — expanded island, procedural terrain and survival loop.
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9dbdc3);
scene.fog = new THREE.Fog(0x9dbdc3, 380, 1450);
const camera = new THREE.PerspectiveCamera(76, innerWidth / innerHeight, 0.1, 2200);
const renderer = new THREE.WebGLRenderer({antialias:false,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.35));
renderer.setSize(innerWidth,innerHeight);
renderer.outputColorSpace=THREE.SRGBColorSpace;
document.querySelector('#game').prepend(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xd9efff,0x59644b,2.1));
const sun=new THREE.DirectionalLight(0xffe6c2,2.1);sun.position.set(-450,800,250);scene.add(sun);
const material=(color,roughness=1)=>new THREE.MeshStandardMaterial({color,roughness});
const mats={
 grass:material(0x526d42),sand:material(0xc8b78e),rock:material(0x777e79),
 trunk:material(0x58432f),leaf:material(0x31543a),leaf2:material(0x466b42),
 metal:material(0x858b85),wood:material(0x76583a),roof:material(0x4d5148),
 water:material(0x397d91,.45)
};
const ISLAND_RADIUS=650;
const PLAY_RADIUS=625;
const resources=[];
const worldColliders=[];
const PLAYER_RADIUS=0.48;
const PLAYER_HEIGHT=1.8;
let seed=9321;
function rand(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
function terrainHeight(x,z){
 const r=Math.hypot(x,z), edge=Math.max(0,Math.min(1,(ISLAND_RADIUS-r)/115));
 const hills=Math.sin(x*.009)*13+Math.cos(z*.012)*10+Math.sin((x+z)*.018)*5;
 const central=24*Math.exp(-(r*r)/125000);
 return -3+edge*(hills+central+4);
}
// Radial terrain mesh with smooth slopes and vertex-coloured beach/grass.
const rings=72,segments=160,positions=[],colors=[],indices=[];
for(let ring=0;ring<=rings;ring++){
 const t=ring/rings,r=t*ISLAND_RADIUS;
 for(let s=0;s<segments;s++){
  const a=s/segments*Math.PI*2,x=Math.cos(a)*r,z=Math.sin(a)*r,y=terrainHeight(x,z);
  positions.push(x,y,z);
  const c=new THREE.Color(r>ISLAND_RADIUS-48?0xc2b38b:(y>23?0x66765a:0x587447));
  colors.push(c.r,c.g,c.b);
 }
}
for(let ring=0;ring<rings;ring++)for(let s=0;s<segments;s++){
 const a=ring*segments+s,b=ring*segments+(s+1)%segments,c=(ring+1)*segments+s,d=(ring+1)*segments+(s+1)%segments;
 indices.push(a,b,c,b,d,c);
}
const terrainGeo=new THREE.BufferGeometry();
terrainGeo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
terrainGeo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
terrainGeo.setIndex(indices);terrainGeo.computeVertexNormals();
const terrain=new THREE.Mesh(terrainGeo,new THREE.MeshStandardMaterial({vertexColors:true,roughness:1}));
scene.add(terrain);
const ocean=new THREE.Mesh(new THREE.PlaneGeometry(6000,6000),mats.water);
ocean.rotation.x=-Math.PI/2;ocean.position.y=-7;scene.add(ocean);

function addTree(x,z,scale=1){
 const groundY=terrainHeight(x,z);
 const g=new THREE.Group();g.position.set(x,groundY-1,z);g.scale.setScalar(scale);
 const collider={type:'circle',x,z,radius:0.95*scale,minY:groundY-1,maxY:groundY+7};worldColliders.push(collider);
 const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.65,.95,8,6),mats.trunk);trunk.position.y=4;g.add(trunk);
 const crown=new THREE.Mesh(new THREE.ConeGeometry(4.5,11,7),mats.leaf);crown.position.y=10;g.add(crown);
 const crown2=new THREE.Mesh(new THREE.ConeGeometry(3.4,8,7),mats.leaf2);crown2.position.y=15;g.add(crown2);
 scene.add(g);resources.push({object:g,collider,type:'wood',amount:Math.round(55*scale),label:'Дерево'});
}
function addRock(x,z,scale=1){
 const groundY=terrainHeight(x,z);
 const g=new THREE.Group();g.position.set(x,groundY,z);g.scale.setScalar(scale);
 const collider={type:'circle',x,z,radius:4.5*scale,minY:groundY-3*scale,maxY:groundY+3*scale};worldColliders.push(collider);
 const body=new THREE.Mesh(new THREE.DodecahedronGeometry(3.2,0),mats.rock);body.scale.set(1.35,.8,1);g.add(body);
 const shard=new THREE.Mesh(new THREE.DodecahedronGeometry(1.6,0),mats.metal);shard.position.set(3,.8,1);g.add(shard);
 scene.add(g);resources.push({object:g,collider,type:'stone',amount:Math.round(42*scale),label:'Камень'});
}
// Dense forests and separate rocky resource zones across the much larger island.
for(let i=0;i<430;i++){
 const a=rand()*Math.PI*2,r=35+Math.sqrt(rand())*(ISLAND_RADIUS-95);
 const x=Math.cos(a)*r,z=Math.sin(a)*r;
 // Keep trees on dry ground only; the ocean surface is at y = -7.
 const groundY=terrainHeight(x,z);
 const isDryLand=groundY>-6.2;
 if(isDryLand&&Math.hypot(x,z)<ISLAND_RADIUS-55)addTree(x,z,.75+rand()*.65);
}
for(let i=0;i<175;i++){
 const a=rand()*Math.PI*2,r=45+Math.sqrt(rand())*(ISLAND_RADIUS-100);
 const x=Math.cos(a)*r,z=Math.sin(a)*r;
 addRock(x,z,.7+rand()*.9);
}
// Distant ridgelines and large landmark rocks make the horizon feel less empty.
for(let i=0;i<54;i++){
 const a=i/54*Math.PI*2,r=ISLAND_RADIUS-35+rand()*30;
 const b=new THREE.Mesh(new THREE.DodecahedronGeometry(12+rand()*22,0),mats.rock);
 b.position.set(Math.cos(a)*r,terrainHeight(Math.cos(a)*r,Math.sin(a)*r)+8,Math.sin(a)*r);
 b.scale.y=1.6;b.rotation.y=rand()*Math.PI;scene.add(b);
}
// Small abandoned ranger outpost near the eastern coast.
function box(w,h,d,mat,x,y,z){
 const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);scene.add(m);
 worldColliders.push({type:'box',x,z,halfX:w/2,halfZ:d/2,minY:y-h/2,maxY:y+h/2});
 return m;
}
const campX=210,campZ=-155,campY=terrainHeight(campX,campZ);
box(25,1,20,mats.wood,campX,campY+1,campZ);
for(const [dx,dz] of [[-11,-8],[11,-8],[-11,8],[11,8]])box(1.4,10,1.4,mats.trunk,campX+dx,campY+6,campZ+dz);
const roof=box(28,1.5,23,mats.roof,campX,campY+12,campZ);roof.rotation.z=.08;
box(8,7,1,mats.wood,campX,campY+4,campZ+9);
const towerX=-290,towerZ=220,towerY=terrainHeight(towerX,towerZ);
for(const dx of [-5,5])for(const dz of [-5,5])box(.8,32,.8,mats.metal,towerX+dx,towerY+16,towerZ+dz);
box(13,1,13,mats.metal,towerX,towerY+32,towerZ);
box(1,9,1,mats.metal,towerX,towerY+37,towerZ);

 
// Distinct exploration landmarks distributed across the island.
function addWarehouse(x,z){
 const y=terrainHeight(x,z), wall=mats.metal, dark=mats.roof;
 // Four walls with a wide entrance on the front side.
 box(30,8,1.2,wall,x,y+4,z-10);
 box(1.2,8,20,wall,x-15,y+4,z);
 box(1.2,8,20,wall,x+15,y+4,z);
 box(10,8,1.2,wall,x-10,y+4,z+10);
 box(10,8,1.2,wall,x+10,y+4,z+10);
 box(32,1.2,22,dark,x,y+8.5,z);
 for(const dx of [-13,13])for(const dz of [-8,8]){
  const lamp=new THREE.Mesh(new THREE.BoxGeometry(.35,.35,.35),new THREE.MeshStandardMaterial({color:0xd6c18a,emissive:0x66502a}));
  lamp.position.set(x+dx,y+7.5,z+dz);scene.add(lamp);
 }
}
function addShack(x,z,rotation=0){
 const y=terrainHeight(x,z), g=new THREE.Group();
 const wood=new THREE.MeshStandardMaterial({color:0x66503a,roughness:1});
 const sheet=new THREE.MeshStandardMaterial({color:0x555d5b,roughness:1});
 const parts=[
  [0,1.5,-3,7,3,.35,wood],[0,1.5,3,7,3,.35,wood],
  [-3.5,1.5,0,.35,3,6,wood],[3.5,1.5,0,.35,3,6,wood],
  [0,3.2,0,8,.35,7,sheet],[0,.12,0,7,.2,6,wood]
 ];
 for(const [px,py,pz,w,h,d,mat] of parts){
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);
  mesh.position.set(px,py,pz);g.add(mesh);
 }
 g.position.set(x,y,z);g.rotation.y=rotation;scene.add(g);
 // Approximate solid collision footprint for the shack.
 worldColliders.push({type:'box',x,z,halfX:4,halfZ:3.5,minY:y,maxY:y+3.2});
}
function addRuins(x,z){
 const y=terrainHeight(x,z), stone=new THREE.MeshStandardMaterial({color:0x77766d,roughness:1});
 for(const [dx,dz,h,w] of [[-7,-5,5,1.3],[7,-5,3.5,1.3],[-7,5,4,1.3],[7,5,6,1.3]]){
  const p=new THREE.Mesh(new THREE.BoxGeometry(w,h,1.2),stone);
  p.position.set(x+dx,y+h/2,z+dz);scene.add(p);
  worldColliders.push({type:'box',x:x+dx,z:z+dz,halfX:w/2,halfZ:.6,minY:y,maxY:y+h});
 }
 const lintel=new THREE.Mesh(new THREE.BoxGeometry(15,1.2,1.4),stone);
 lintel.position.set(x,y+5.8,z-5);scene.add(lintel);
 worldColliders.push({type:'box',x,z:z-5,halfX:7.5,halfZ:.7,minY:y+5.2,maxY:y+6.4});
}
// Keep landmarks separated from the starting area and each other.
addWarehouse(365,115);
addShack(-390,-170,.35);
addShack(80,390,-.25);
addRuins(-110,-390);

const player={x:0,z:0,y:0,vy:0,health:100,food:100,water:100,wood:0,stone:0,metal:0};
const itemBag={rock:1,torch:1,axe:0,craftedTorch:0};
let selectedSlot=0;
// Simple low-poly first-person starter items, attached to the camera.
const viewItems=new THREE.Group();
camera.add(viewItems);
const heldRock=new THREE.Group();
const rockMesh=new THREE.Mesh(new THREE.DodecahedronGeometry(.16,0),new THREE.MeshStandardMaterial({color:0x858780,roughness:1}));
rockMesh.scale.set(1.15,.82,.72);heldRock.add(rockMesh);
heldRock.position.set(.42,-.34,-.72);heldRock.rotation.set(-.35,.2,-.25);viewItems.add(heldRock);
const heldTorch=new THREE.Group();
const torchHandle=new THREE.Mesh(new THREE.CylinderGeometry(.035,.045,.48,6),new THREE.MeshStandardMaterial({color:0x765034}));
torchHandle.rotation.x=-.25;torchHandle.position.y=-.16;heldTorch.add(torchHandle);
const torchCloth=new THREE.Mesh(new THREE.ConeGeometry(.075,.2,6),new THREE.MeshStandardMaterial({color:0x8c784b}));
torchCloth.position.set(0,.12,0);heldTorch.add(torchCloth);
const torchGlow=new THREE.PointLight(0xffa64a,0,5);torchGlow.position.set(0,.18,0);heldTorch.add(torchGlow);
heldTorch.position.set(.4,-.35,-.72);heldTorch.rotation.set(-.25,.1,-.12);viewItems.add(heldTorch);
const heldAxe=new THREE.Group();
const axeHandle=new THREE.Mesh(new THREE.CylinderGeometry(.025,.035,.55,6),new THREE.MeshStandardMaterial({color:0x765034}));
axeHandle.rotation.x=-.3;axeHandle.position.y=-.12;heldAxe.add(axeHandle);
const axeHead=new THREE.Mesh(new THREE.DodecahedronGeometry(.13,0),new THREE.MeshStandardMaterial({color:0x858780,roughness:1}));
axeHead.scale.set(1.35,.8,.65);axeHead.position.set(0,.12,0);heldAxe.add(axeHead);
heldAxe.position.set(.4,-.36,-.72);heldAxe.rotation.set(-.25,.1,-.12);viewItems.add(heldAxe);

function refreshHeldItem(){
 heldRock.visible=selectedSlot===0;
 heldTorch.visible=selectedSlot===1;
 heldAxe.visible=selectedSlot===2&&!!itemBag.axe;
 torchGlow.intensity=selectedSlot===1?1.2:0;
}
refreshHeldItem();
const keys={};let started=false,locked=false,inventoryOpen=false,lastTick=performance.now(),noticeTimer=0;
const raycaster=new THREE.Raycaster(),center=new THREE.Vector2(0,0);
let targetRefresh=0,currentTarget=null;
function updateUI(){
 for(const k of ['health','food','water']){
  document.getElementById(k).textContent=Math.round(player[k]);
  document.getElementById(k+'-fill').style.width=player[k]+'%';
  const hudValue=document.getElementById('hud-'+k);
  if(hudValue)hudValue.textContent=Math.round(player[k]);
  const hudFill=document.querySelector('#hud-vitals .'+k+' i b');
  if(hudFill)hudFill.style.width=Math.max(0,Math.min(100,player[k]))+'%';
 }
 for(const k of ['wood','stone','metal']){document.getElementById(k).textContent=player[k];document.getElementById('inv-'+k).textContent=player[k];}
 document.getElementById('coords').textContent='ОСТРОВ · '+Math.round(player.x)+' / '+Math.round(player.z);
}
function notify(message){
 const n=document.querySelector('#notice');n.textContent=message;n.style.opacity=1;
 clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>n.style.opacity=0,1800);
}
function findResource(){
 raycaster.setFromCamera(center,camera);
 const hits=raycaster.intersectObjects(resources.map(r=>r.object),true);
 if(!hits.length||hits[0].distance>5.5)return null;
 let obj=hits[0].object;
 while(obj&&!resources.some(r=>r.object===obj))obj=obj.parent;
 return resources.find(r=>r.object===obj)||null;
}
function collect(){
 if(!locked)return;
 const item=findResource();
 if(!item){notify('Подойди ближе к дереву или камню и наведи прицел');return}
 player[item.type]+=item.amount;scene.remove(item.object);
 const colliderIndex=worldColliders.indexOf(item.collider);if(colliderIndex!==-1)worldColliders.splice(colliderIndex,1);
 resources.splice(resources.indexOf(item),1);
 notify('+'+item.amount+' · '+item.label);updateUI();
}
function openInventory(){
 inventoryOpen=true;
 renderInventory();
 updateBelt();
 document.querySelector('#inventory-screen').style.display='grid';
 document.querySelector('#pause').style.display='none';
 if(document.pointerLockElement)document.exitPointerLock();
}
function closeInventory(){
 inventoryOpen=false;
 document.querySelector('#inventory-screen').style.display='none';
 if(started)renderer.domElement.requestPointerLock();
}
function toggleInventory(){if(inventoryOpen)closeInventory();else openInventory();}
function updateBelt(){
 const labels=[['🪨','КАМЕНЬ'],['🔥','ФАКЕЛ'],[itemBag.axe?'🪓':'—',itemBag.axe?'ТОПОР':'ПУСТО'],['—','ПУСТО'],['—','ПУСТО'],['—','ПУСТО']];
 document.querySelectorAll('.belt-slot').forEach((el,i)=>{
  el.classList.toggle('selected',i===selectedSlot);
  const label=labels[i];
  if(label){el.querySelector('span').textContent=label[0];el.querySelector('small').textContent=label[1];}
 });
 document.querySelectorAll('.hud-slot').forEach((el,i)=>{
  el.classList.toggle('selected',i===selectedSlot);
  const label=labels[i];if(label)el.querySelector('span').textContent=label[0];
 });
 refreshHeldItem();
}
updateBelt();
document.querySelector('#craft-axe').addEventListener('click',craftAxe);
document.querySelector('#craft-torch').addEventListener('click',craftTorch);
document.querySelector('#close-inventory').addEventListener('click',closeInventory);
function craftAxe(){
 if(itemBag.axe){notify('Каменный топор уже создан');return}
 if(player.wood<80||player.stone<35){notify('Нужно 80 дерева и 35 камня');return}
 player.wood-=80;player.stone-=35;itemBag.axe=1;notify('Каменный топор создан — слот 3');updateUI();renderInventory();updateBelt();
}
function craftTorch(){
 if(itemBag.craftedTorch){notify('Факел уже создан');return}
 if(player.wood<30){notify('Нужно 30 дерева (ткань добавим позже)');return}
 player.wood-=30;itemBag.craftedTorch=1;itemBag.torch++;notify('Факел создан и добавлен в пояс');updateUI();renderInventory();updateBelt();
}
function renderInventory(){
 const grid=document.querySelector('#rust-grid');
 const items=[];
 if(itemBag.rock>0)items.push(['🪨','КАМЕНЬ',itemBag.rock]);
 if(itemBag.torch>0)items.push(['🔥','ФАКЕЛ',itemBag.torch]);
 if(itemBag.axe>0)items.push(['🪓','КАМЕННЫЙ ТОПОР',itemBag.axe]);
 if(player.wood>0)items.push(['🪵','ДЕРЕВО',player.wood]);
 if(player.stone>0)items.push(['🪨','КАМЕНЬ РЕСУРС',player.stone]);
 if(player.metal>0)items.push(['⛓','МЕТАЛЛ',player.metal]);
 grid.innerHTML=items.slice(0,30).map(x=>'<div class="rust-slot"><span>'+x[0]+'</span><b>'+x[2]+'</b><small>'+x[1]+'</small></div>').join('')+
 Array.from({length:Math.max(0,30-Math.min(items.length,30))},()=>'<div class="rust-slot empty"></div>').join('');
}
function onKey(e,down){
 if(down&&e.code==='Tab'&&started){e.preventDefault();e.stopPropagation();toggleInventory();return}
 if(down&&e.code==='Escape'&&started){
  if(inventoryOpen){e.preventDefault();closeInventory();return}
  if(locked){document.exitPointerLock();document.querySelector('#pause').style.display='grid';}
  else if(document.querySelector('#pause').style.display==='grid'){renderer.domElement.requestPointerLock();}
  return;
 }
 if(down&&/^Digit[1-6]$/.test(e.code)){selectedSlot=Number(e.code.slice(5))-1;updateBelt();}
 keys[e.code]=down;
 if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();
 if(down&&e.code==='KeyE')collect();
 if(down&&e.code==='KeyC')craftAxe();
}
addEventListener('keydown',e=>onKey(e,true),true);addEventListener('keyup',e=>onKey(e,false));
renderer.domElement.addEventListener('click',()=>{if(started&&!locked)renderer.domElement.requestPointerLock()});
document.addEventListener('pointerlockchange',()=>{
 locked=document.pointerLockElement===renderer.domElement;
 if(locked){document.querySelector('#pause').style.display='none';}
 else if(started&&!inventoryOpen&&document.querySelector('#inventory-screen').style.display!=='grid'){
  document.querySelector('#pause').style.display='grid';
 }
});
document.addEventListener('mousemove',e=>{
 if(!locked)return;
 camera.rotation.order='YXZ';camera.rotation.y-=e.movementX*.0022;
 camera.rotation.x-=e.movementY*.0022;
 camera.rotation.x=Math.max(-1.48,Math.min(1.48,camera.rotation.x));
});
document.querySelector('#start').addEventListener('click',()=>{
 started=true;document.querySelector('#start-screen').style.display='none';
 renderer.domElement.requestPointerLock();
});
document.querySelector('#resume').addEventListener('click',()=>renderer.domElement.requestPointerLock());

function collidesAt(x,z){
 const baseY=terrainHeight(x,z)+player.y;
 const topY=baseY+PLAYER_HEIGHT;
 for(const obstacle of worldColliders){
  if(topY<=obstacle.minY||baseY>=obstacle.maxY)continue;
  if(obstacle.type==='circle'){
   const minDistance=PLAYER_RADIUS+obstacle.radius;
   const dx=x-obstacle.x,dz=z-obstacle.z;
   if(dx*dx+dz*dz<minDistance*minDistance)return true;
  }else{
   const nearestX=Math.max(obstacle.x-obstacle.halfX,Math.min(x,obstacle.x+obstacle.halfX));
   const nearestZ=Math.max(obstacle.z-obstacle.halfZ,Math.min(z,obstacle.z+obstacle.halfZ));
   const dx=x-nearestX,dz=z-nearestZ;
   if(dx*dx+dz*dz<PLAYER_RADIUS*PLAYER_RADIUS)return true;
  }
 }
 return false;
}
function movePlayer(dx,dz){
 const nextX=player.x+dx;
 if(!collidesAt(nextX,player.z))player.x=nextX;
 const nextZ=player.z+dz;
 if(!collidesAt(player.x,nextZ))player.z=nextZ;
}
function update(dt){
 if(locked){
  const forward=new THREE.Vector3(-Math.sin(camera.rotation.y),0,-Math.cos(camera.rotation.y));
  const right=new THREE.Vector3(Math.cos(camera.rotation.y),0,-Math.sin(camera.rotation.y));
  const move=new THREE.Vector3();
  if(keys.KeyW)move.add(forward);if(keys.KeyS)move.sub(forward);
  if(keys.KeyD)move.add(right);if(keys.KeyA)move.sub(right);
  if(move.lengthSq()>0){
   move.normalize().multiplyScalar((keys.ShiftLeft||keys.ShiftRight?15:8)*dt);
   movePlayer(move.x,move.z);
  }
  const dist=Math.hypot(player.x,player.z);
  if(dist>PLAY_RADIUS){player.x*=PLAY_RADIUS/dist;player.z*=PLAY_RADIUS/dist}
  if(keys.Space&&player.y<=.001)player.vy=8;
 }
 player.vy-=22*dt;player.y=Math.max(0,player.y+player.vy*dt);if(player.y===0)player.vy=0;
 camera.position.set(player.x,terrainHeight(player.x,player.z)+2.0+player.y,player.z);
 player.food=Math.max(0,player.food-dt*.025);
 player.water=Math.max(0,player.water-dt*.04);
 if(player.food===0||player.water===0)player.health=Math.max(0,player.health-dt*.7);
 const target=findResource();
 document.querySelector('#interaction').textContent=target?'[E] Собрать '+target.label:'';
 updateUI();
}
function animate(now){
 requestAnimationFrame(animate);const dt=Math.min((now-lastTick)/1000,.05);lastTick=now;
 if(started)update(dt);renderer.render(scene,camera);
}
requestAnimationFrame(animate);
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
document.querySelector('#loading').style.display='none';
