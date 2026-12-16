import * as THREE from 'three';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9bb8bd);
scene.fog = new THREE.Fog(0x9bb8bd, 45, 180);
const camera = new THREE.PerspectiveCamera(76, innerWidth / innerHeight, 0.1, 350);
camera.position.set(0, 2, 0);
const renderer = new THREE.WebGLRenderer({antialias:false, powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = false;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.querySelector('#game').prepend(renderer.domElement);

const hemi = new THREE.HemisphereLight(0xd9efff, 0x526044, 2.0); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffe6c2, 2.0); sun.position.set(-45,70,25); scene.add(sun);

const mat = (color, roughness=1)=>new THREE.MeshStandardMaterial({color,roughness});
const sandMat=mat(0xc5b58c), grassMat=mat(0x637b4c), rockMat=mat(0x777d78), trunkMat=mat(0x594532), leafMat=mat(0x385b3d), metalMat=mat(0x747c7a);
const islandRadius=105;
const groundGeo=new THREE.CircleGeometry(islandRadius,96);
const ground=new THREE.Mesh(groundGeo,grassMat); ground.rotation.x=-Math.PI/2; ground.position.y=-1.1; scene.add(ground);
const beach=new THREE.Mesh(new THREE.CircleGeometry(islandRadius+2,96),sandMat); beach.rotation.x=-Math.PI/2; beach.position.y=-1.25; scene.add(beach);
const ocean=new THREE.Mesh(new THREE.PlaneGeometry(1200,1200),mat(0x477f91,.65)); ocean.rotation.x=-Math.PI/2; ocean.position.y=-2.2; scene.add(ocean);

const resources=[];
function addTree(x,z,scale=1){
 const g=new THREE.Group(); g.position.set(x,-1,z); g.scale.setScalar(scale);
 const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.22,.38,3.8,6),trunkMat); trunk.position.y=1.9; g.add(trunk);
 const crown=new THREE.Mesh(new THREE.ConeGeometry(2.0,5.2,7),leafMat); crown.position.y=5.1; g.add(crown);
 const crown2=new THREE.Mesh(new THREE.ConeGeometry(1.55,3.7,7),leafMat); crown2.position.y=6.7; g.add(crown2);
 scene.add(g); resources.push({object:g,type:'wood',amount:Math.round(45*scale),label:'Дерево'});
}
function addRock(x,z,scale=1){
 const g=new THREE.Group(); g.position.set(x,-.8,z); g.scale.setScalar(scale);
 const mesh=new THREE.Mesh(new THREE.DodecahedronGeometry(1.35,0),rockMat); mesh.scale.set(1.25,.8,1); mesh.rotation.set(.2,.4,.1); g.add(mesh);
 const shard=new THREE.Mesh(new THREE.DodecahedronGeometry(.65,0),metalMat); shard.position.set(.9,.2,.3); g.add(shard);
 scene.add(g); resources.push({object:g,type:'stone',amount:Math.round(35*scale),label:'Камень'});
}
let seed=9321; function rand(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
for(let i=0;i<95;i++){const a=rand()*Math.PI*2,r=12+rand()*83;if(r<islandRadius-4)addTree(Math.cos(a)*r,Math.sin(a)*r,.7+rand()*.65)}
for(let i=0;i<43;i++){const a=rand()*Math.PI*2,r=8+rand()*86;addRock(Math.cos(a)*r,Math.sin(a)*r,.65+rand()*.65)}
// Low-poly ridges around the island
for(let i=0;i<24;i++){const a=i/24*Math.PI*2,r=95+rand()*5;const b=new THREE.Mesh(new THREE.DodecahedronGeometry(4+rand()*5,0),rockMat);b.position.set(Math.cos(a)*r,-.2,Math.sin(a)*r);b.scale.y=1.4;scene.add(b)}

const player={x:0,z:0,y:0,vy:0,health:100,food:100,water:100,wood:0,stone:0,metal:0};
const keys={}; let started=false,locked=false,near=null,lastTick=performance.now();
const raycaster=new THREE.Raycaster();
const center=new THREE.Vector2(0,0);
function updateUI(){
 for(const k of ['health','food','water']){document.getElementById(k).textContent=Math.round(player[k]);document.getElementById(k+'-fill').style.width=player[k]+'%'}
 for(const k of ['wood','stone','metal'])document.getElementById(k).textContent=player[k];
 document.getElementById('coords').textContent='ОСТРОВ · '+Math.round(player.x)+' / '+Math.round(player.z);
}
function notify(t){const n=document.querySelector('#notice');n.textContent=t;n.style.opacity=1;clearTimeout(notify.timer);notify.timer=setTimeout(()=>n.style.opacity=0,1700)}
function findResource(){
 raycaster.setFromCamera(center,camera);const hits=raycaster.intersectObjects(resources.map(r=>r.object),true);
 if(!hits.length)return null;
 const hit=hits[0];if(hit.distance>4.5)return null;
 return resources.find(r=>r.object===hit.object||r.object.children.includes(hit.object))||resources.find(r=>r.object===hit.object.parent);
}
function collect(){
 if(!locked)return;
 const item=findResource();
 if(!item){notify('Подойди ближе к дереву или камню');return}
 player[item.type]+=item.amount;scene.remove(item.object);resources.splice(resources.indexOf(item),1);
 notify('+'+item.amount+' · '+item.label);updateUI();
}
function onKey(e,down){keys[e.code]=down;if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();if(down&&e.code==='KeyE')collect();if(down&&e.code==='Escape'&&started){document.querySelector('#pause').style.display=locked?'grid':'none'}}
addEventListener('keydown',e=>onKey(e,true));addEventListener('keyup',e=>onKey(e,false));
renderer.domElement.addEventListener('click',()=>{if(started&&!locked)renderer.domElement.requestPointerLock()});
document.addEventListener('pointerlockchange',()=>{locked=document.pointerLockElement===renderer.domElement;if(!locked&&started)document.querySelector('#pause').style.display='grid';else document.querySelector('#pause').style.display='none'});
document.addEventListener('mousemove',e=>{if(!locked)return;camera.rotation.order='YXZ';camera.rotation.y-=e.movementX*.0022;camera.rotation.x-=e.movementY*.0022;camera.rotation.x=Math.max(-1.48,Math.min(1.48,camera.rotation.x))});
document.querySelector('#start').addEventListener('click',()=>{started=true;document.querySelector('#start-screen').style.display='none';renderer.domElement.requestPointerLock()});
document.querySelector('#resume').addEventListener('click',()=>renderer.domElement.requestPointerLock());

function update(dt){
 if(locked){
  const forward=new THREE.Vector3(-Math.sin(camera.rotation.y),0,-Math.cos(camera.rotation.y));
  const right=new THREE.Vector3(Math.cos(camera.rotation.y),0,-Math.sin(camera.rotation.y));
  const move=new THREE.Vector3();
  if(keys.KeyW)move.add(forward);if(keys.KeyS)move.sub(forward);if(keys.KeyD)move.add(right);if(keys.KeyA)move.sub(right);
  if(move.lengthSq()>0){move.normalize().multiplyScalar((keys.ShiftLeft||keys.ShiftRight?9:5)*dt);player.x+=move.x;player.z+=move.z}
  const dist=Math.hypot(player.x,player.z);if(dist>islandRadius-5){player.x*=((islandRadius-5)/dist);player.z*=((islandRadius-5)/dist)}
  if(keys.Space&&player.y<=0.001)player.vy=6.4;
 }
 player.vy-=18*dt;player.y=Math.max(0,player.y+player.vy*dt);if(player.y===0)player.vy=0;
 camera.position.set(player.x,1.65+player.y,player.z);
 player.food=Math.max(0,player.food-dt*.055);player.water=Math.max(0,player.water-dt*.085);
 if(player.food===0||player.water===0)player.health=Math.max(0,player.health-dt*.7);
 const target=findResource();const interaction=document.querySelector('#interaction');interaction.textContent=target?'[E] Собрать '+target.label:'';updateUI();
}
function animate(now){requestAnimationFrame(animate);const dt=Math.min((now-lastTick)/1000,.05);lastTick=now;if(started)update(dt);renderer.render(scene,camera)}
requestAnimationFrame(animate);
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
document.querySelector('#loading').style.display='none';
