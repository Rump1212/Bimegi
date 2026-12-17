import * as THREE from 'three';

const mount = document.getElementById('game');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9bc7c7);
scene.fog = new THREE.Fog(0x9bc7c7, 85, 235);
const camera = new THREE.PerspectiveCamera(68, innerWidth/innerHeight, .1, 350);
const renderer = new THREE.WebGLRenderer({antialias:false, powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.35));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = false;
renderer.outputColorSpace = THREE.SRGBColorSpace;
mount.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xd8efff,0x65724c,2.0));
const sun = new THREE.DirectionalLight(0xffe6bf,2.1);
sun.position.set(-55,90,35); scene.add(sun);

const mat=(color,rough=.95)=>new THREE.MeshStandardMaterial({color,roughness:rough,flatShading:true});
const sand=mat(0xc9b78c), grass=mat(0x66834b), darkGrass=mat(0x496b3c), rockMat=mat(0x777d78), trunkMat=mat(0x705039), leafMat=mat(0x416b43), leaf2=mat(0x557c48), waterMat=new THREE.MeshStandardMaterial({color:0x398f9d,roughness:.35,metalness:.05,transparent:true,opacity:.88});
const ocean=new THREE.Mesh(new THREE.CircleGeometry(260,64),waterMat); ocean.rotation.x=-Math.PI/2; ocean.position.y=-1.9; scene.add(ocean);

function heightAt(x,z){const r=Math.hypot(x,z);const edge=Math.max(0,1-r/126);return -1.5+Math.pow(edge,0.65)*10+Math.sin(x*.075)*.65+Math.cos(z*.06)*.55+Math.sin((x+z)*.12)*.28;}
const verts=[],colors=[],indices=[]; const seg=110, size=142;
for(let iz=0;iz<=seg;iz++){for(let ix=0;ix<=seg;ix++){const x=(ix/seg*2-1)*size,z=(iz/seg*2-1)*size,r=Math.hypot(x,z);const y=heightAt(x,z);verts.push(x,y,z);let c;if(r>119)c=new THREE.Color(0xc9b78c);else if(y>6)c=new THREE.Color(0x65704d);else c=new THREE.Color(0x63814b);const n=.94+((ix*17+iz*13)%11)/100;c.multiplyScalar(n);colors.push(c.r,c.g,c.b);}}
for(let iz=0;iz<seg;iz++)for(let ix=0;ix<seg;ix++){const a=iz*(seg+1)+ix,b=a+1,c=a+seg+1,d=c+1;indices.push(a,c,b,b,c,d);}
const terrainGeo=new THREE.BufferGeometry();terrainGeo.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));terrainGeo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));terrainGeo.setIndex(indices);terrainGeo.computeVertexNormals();
const terrain=new THREE.Mesh(terrainGeo,new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,flatShading:true}));scene.add(terrain);

const resourceObjects=[];
function addTree(x,z){const y=heightAt(x,z);const g=new THREE.Group();g.position.set(x,y,z);const h=2.8+Math.random()*1.7;const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.18,.28,h,5),trunkMat);trunk.position.y=h/2;g.add(trunk);for(let i=0;i<3;i++){const crown=new THREE.Mesh(new THREE.ConeGeometry(1.25-i*.18,2.1,6),i===1?leaf2:leafMat);crown.position.y=h*.68+i*.58;crown.rotation.y=Math.random()*2;g.add(crown);}scene.add(g);resourceObjects.push({group:g,type:'wood',amount:Math.floor(4+Math.random()*4),label:'Дерево'});}
function addRock(x,z){const y=heightAt(x,z);const g=new THREE.Group();g.position.set(x,y,z);const mesh=new THREE.Mesh(new THREE.DodecahedronGeometry(.8+Math.random()*.55,0),rockMat);mesh.scale.set(1.25,.78,1);mesh.rotation.set(Math.random(),Math.random()*2,Math.random());g.add(mesh);scene.add(g);resourceObjects.push({group:g,type:'stone',amount:Math.floor(3+Math.random()*4),label:'Камень'});}
for(let i=0;i<94;i++){const a=Math.random()*Math.PI*2,r=15+Math.random()*94,x=Math.cos(a)*r,z=Math.sin(a)*r;if(r<117)addTree(x,z);}
for(let i=0;i<48;i++){const a=Math.random()*Math.PI*2,r=12+Math.random()*100,x=Math.cos(a)*r,z=Math.sin(a)*r;if(r<116)addRock(x,z);}

const player=new THREE.Group();scene.add(player);
const body=new THREE.Mesh(new THREE.CapsuleGeometry(.43,.85,3,6),mat(0x9a9d8a));body.position.y=1.02;player.add(body);
const head=new THREE.Mesh(new THREE.SphereGeometry(.27,8,6),mat(0xb9a58e));head.position.y=1.83;player.add(head);
const pack=new THREE.Mesh(new THREE.BoxGeometry(.52,.62,.25),mat(0x4c5746));pack.position.set(0,1.05,.34);player.add(pack);
player.position.set(0,heightAt(0,0),0);

const keys={};let yaw=0,pitch=.18,started=false,inventoryOpen=false,selected=0,lastTime=0,toastTimer=0,elapsed=0,uiTimer=0;
const stats={health:100,food:100,water:100,wood:0,stone:0};
const prompt=document.getElementById('prompt');
const toast=document.getElementById('toast');
function notify(t){toast.textContent=t;toast.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.classList.remove('show'),1700);}
function updateUI(){for(const k of ['health','food','water']){document.getElementById(k).textContent=Math.round(stats[k]);document.getElementById(k+'-bar').style.width=stats[k]+'%';}document.getElementById('wood-count').textContent=stats.wood;document.getElementById('stone-count').textContent=stats.stone;renderInventory();}
function renderInventory(){const grid=document.getElementById('inventory-grid');grid.innerHTML='';[['🪨','Камень',stats.stone],['🪵','Дерево',stats.wood],['🔦','Факел',1],['🪓','Топор',0],['🥫','Консервы',0]].forEach(([icon,name,count])=>{const el=document.createElement('div');el.className='inv-item';el.innerHTML='<span>'+icon+'</span><b>'+name+' × '+count+'</b><small>РЕСУРС</small>';grid.appendChild(el);});}
function toggleInventory(){inventoryOpen=!inventoryOpen;document.getElementById('inventory').classList.toggle('hidden',!inventoryOpen);if(inventoryOpen)document.exitPointerLock?.();else if(started)renderer.domElement.requestPointerLock?.();}
function nearestResource(){let best=null,dist=3.5;for(const o of resourceObjects){if(!o.group.visible)continue;const d=Math.hypot(player.position.x-o.group.position.x,player.position.z-o.group.position.z);if(d<dist){dist=d;best=o;}}return best;}
function gather(){const o=nearestResource();if(!o){notify('Рядом нет ресурсов');return;}stats[o.type]+=o.amount;o.group.visible=false;notify('+'+o.amount+' '+(o.type==='wood'?'дерева':'камня'));updateUI();}
function start(){if(started)return;started=true;document.getElementById('start-screen').style.display='none';renderer.domElement.requestPointerLock?.();}
document.getElementById('start-btn').addEventListener('click',start);
document.getElementById('close-inventory').addEventListener('click',toggleInventory);
document.addEventListener('pointerlockchange',()=>{});
document.addEventListener('mousemove',e=>{if(document.pointerLockElement===renderer.domElement&&!inventoryOpen){yaw-=e.movementX*.0022;pitch=Math.max(-.15,Math.min(.72,pitch+e.movementY*.0018));}});
document.addEventListener('keydown',e=>{keys[e.code]=true;if(e.code==='Tab'){e.preventDefault();if(started)toggleInventory();}if(e.code==='KeyE'&&started&&!inventoryOpen)gather();if(/^Digit[1-5]$/.test(e.code)){selected=Number(e.code.slice(5))-1;document.querySelectorAll('.slot').forEach((el,i)=>el.classList.toggle('selected',i===selected));}});
document.addEventListener('keyup',e=>keys[e.code]=false);
document.querySelectorAll('.slot').forEach((el,i)=>el.addEventListener('click',()=>{selected=i;document.querySelectorAll('.slot').forEach((s,j)=>s.classList.toggle('selected',i===j));}));
renderer.domElement.addEventListener('click',()=>{if(started&&!inventoryOpen&&document.pointerLockElement!==renderer.domElement)renderer.domElement.requestPointerLock?.();});

function update(dt){if(!started||inventoryOpen)return;const forward=new THREE.Vector3(-Math.sin(yaw),0,-Math.cos(yaw));const right=new THREE.Vector3(Math.cos(yaw),0,-Math.sin(yaw));const move=new THREE.Vector3();if(keys.KeyW)move.add(forward);if(keys.KeyS)move.sub(forward);if(keys.KeyD)move.add(right);if(keys.KeyA)move.sub(right);if(move.lengthSq()>0){move.normalize();const speed=keys.ShiftLeft||keys.ShiftRight?9.5:5.7;player.position.addScaledVector(move,speed*dt);player.rotation.y=Math.atan2(-move.x,-move.z);}const r=Math.hypot(player.position.x,player.position.z);if(r>119){player.position.x*=119/r;player.position.z*=119/r;}player.position.y=heightAt(player.position.x,player.position.z);elapsed+=dt;stats.food=Math.max(0,stats.food-dt*.055);stats.water=Math.max(0,stats.water-dt*.085);if(stats.food<=0||stats.water<=0)stats.health=Math.max(0,stats.health-dt*.15);uiTimer+=dt;if(uiTimer>=1){uiTimer=0;updateUI();}const target=nearestResource();if(target){prompt.textContent='[ E ]  Собрать: '+target.label;prompt.classList.add('show');}else prompt.classList.remove('show');}
function cameraUpdate(dt){const target=new THREE.Vector3(player.position.x,player.position.y+1.35,player.position.z);const distance=6.4;const offset=new THREE.Vector3(Math.sin(yaw)*distance,2.4+pitch*3,Math.cos(yaw)*distance);const desired=target.clone().add(offset);camera.position.lerp(desired,1-Math.pow(.001,dt));camera.lookAt(target);}
function animate(t){requestAnimationFrame(animate);const dt=Math.min(.04,(t-lastTime)/1000||0);lastTime=t;update(dt);cameraUpdate(dt);renderer.render(scene,camera);document.getElementById('clock').textContent='ДЕНЬ 01 · '+String(8+Math.floor(elapsed/90)).padStart(2,'0')+':'+String(Math.floor(elapsed*2)%60).padStart(2,'0');}
updateUI();camera.position.set(0,8,9);camera.lookAt(0,0,0);animate(0);
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.35));});
