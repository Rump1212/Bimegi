import * as THREE from 'three';

const root=document.getElementById('game');
const scene=new THREE.Scene();
scene.background=new THREE.Color(0x9eafb1);
scene.fog=new THREE.Fog(0x9eafb1,115,430);
const camera=new THREE.PerspectiveCamera(65,innerWidth/innerHeight,.1,700);
const renderer=new THREE.WebGLRenderer({antialias:false,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
renderer.setSize(innerWidth,innerHeight);
renderer.shadowMap.enabled=false;
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.15;
root.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xdcecff,0x59604b,2.1));
const sun=new THREE.DirectionalLight(0xffe6c6,2.6);sun.position.set(-100,150,80);scene.add(sun);
const fill=new THREE.DirectionalLight(0xb4d5ff,.7);fill.position.set(80,35,-90);scene.add(fill);
const mat=(color,rough=.8,metal=0)=>new THREE.MeshStandardMaterial({color,roughness:rough,metalness:metal,flatShading:false});
const groundMat=mat(0x667b55),roadMat=mat(0x343a3b,.96),lineMat=mat(0xe4dfc9),railMat=mat(0x92999a,.55,.65);
const ground=new THREE.Mesh(new THREE.PlaneGeometry(900,900),groundMat);ground.rotation.x=-Math.PI/2;ground.position.y=-.16;scene.add(ground);
const hillMat=mat(0x718264);
for(let i=0;i<34;i++){const a=i/34*Math.PI*2,r=205+Math.random()*90,h=18+Math.random()*48;const m=new THREE.Mesh(new THREE.ConeGeometry(22+Math.random()*25,h,7),hillMat);m.position.set(Math.cos(a)*r,h/2-2,Math.sin(a)*r);m.rotation.y=Math.random()*2;scene.add(m);}

const curve=new THREE.CatmullRomCurve3([
 new THREE.Vector3(0,0,-92),new THREE.Vector3(72,0,-78),new THREE.Vector3(112,0,-28),
 new THREE.Vector3(104,0,48),new THREE.Vector3(48,0,91),new THREE.Vector3(-43,0,91),
 new THREE.Vector3(-105,0,42),new THREE.Vector3(-112,0,-34),new THREE.Vector3(-62,0,-83)
],true,'catmullrom',.42);
const samples=curve.getPoints(360);
function roadStrip(offset,width,y,material){const positions=[],indices=[];for(let i=0;i<samples.length;i++){const p=samples[i],t=curve.getTangentAt(i/(samples.length-1)).normalize(),side=new THREE.Vector3(-t.z,0,t.x);for(const s of [-1,1]){positions.push(p.x+side.x*(offset+s*width/2),y,p.z+side.z*(offset+s*width/2));}}for(let i=0;i<samples.length-1;i++){const a=i*2,b=a+1,c=a+2,d=a+3;indices.push(a,c,b,b,c,d);}indices.push((samples.length-1)*2,0,(samples.length-1)*2+1, (samples.length-1)*2+1,0,1);const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setIndex(indices);g.computeVertexNormals();const mesh=new THREE.Mesh(g,material);scene.add(mesh);return mesh;}
roadStrip(0,17,.03,roadMat);roadStrip(-9.1,.35,.045,lineMat);roadStrip(9.1,.35,.045,lineMat);
for(let side of [-1,1]){const pts=[];for(let i=0;i<samples.length;i+=3){const p=samples[i],t=curve.getTangentAt(i/(samples.length-1)).normalize();pts.push(new THREE.Vector3(p.x-t.z*side*10,.9,p.z+t.x*side*10));}const railCurve=new THREE.CatmullRomCurve3(pts,true);const rail=new THREE.Mesh(new THREE.TubeGeometry(railCurve,400,.12,6,false),railMat);scene.add(rail);for(let i=0;i<samples.length;i+=12){const p=samples[i],t=curve.getTangentAt(i/(samples.length-1)).normalize(),post=new THREE.Mesh(new THREE.BoxGeometry(.13,1.1,.13),railMat);post.position.set(p.x-t.z*side*10,.42,p.z+t.x*side*10);scene.add(post);}}
for(let i=0;i<120;i++){const a=Math.random()*Math.PI*2,r=140+Math.random()*180,x=Math.cos(a)*r,z=Math.sin(a)*r;const h=5+Math.random()*9;const tree=new THREE.Group();tree.position.set(x,0,z);const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.35,.55,h*.45,6),mat(0x65503a));trunk.position.y=h*.22;tree.add(trunk);const crown=new THREE.Mesh(new THREE.ConeGeometry(2.4+Math.random()*2,h*.75,7),mat(i%3?0x405e3c:0x536e43));crown.position.y=h*.72;tree.add(crown);scene.add(tree);}

const carSpecs=[
{name:'SPORT COUPE',desc:'Задний привод · 320 л.с.',color:0xc9d1d2,power:1.0,grip:1.0,mass:1.0},
{name:'RALLY SEDAN',desc:'Полный привод · 280 л.с.',color:0xd9a52d,power:.88,grip:1.22,mass:1.12},
{name:'TRACK GT',desc:'Задний привод · 510 л.с.',color:0x9c3030,power:1.32,grip:1.15,mass:.94},
{name:'OFFROAD 4X4',desc:'Полный привод · 360 л.с.',color:0x647b50,power:1.08,grip:.9,mass:1.35}
];
let carIndex=0,car=null,wheels=[],wheelSteers=[],bodyPanels=[],damage=0;
const carRoot=new THREE.Group();scene.add(carRoot);
function buildCar(spec){
 while(carRoot.children.length)carRoot.remove(carRoot.children[0]);
 wheels=[];wheelSteers=[];bodyPanels=[];
 const paint=mat(spec.color,.34,.48),glass=mat(0x18272c,.2,.55),rubber=mat(0x111416,.96),rim=mat(0x9da6a6,.28,.8),lamp= new THREE.MeshStandardMaterial({color:0xfff0d2,emissive:0x8b7b55,emissiveIntensity:.7}),tail=new THREE.MeshStandardMaterial({color:0xb51e17,emissive:0x5d0c08,emissiveIntensity:.65});
 function box(name,w,h,d,x,y,z,material,group=carRoot){const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d,2,2,2),material);mesh.name=name;mesh.position.set(x,y,z);group.add(mesh);return mesh;}
 const chassis=new THREE.Group();carRoot.add(chassis);car=chassis;
 const shell=box('body-shell',2.05,.68,4.35,0,1.03,0,paint,chassis);bodyPanels.push(shell);
 const hood=box('hood',1.98,.16,1.28,0,1.42,-1.45,paint,chassis);bodyPanels.push(hood);
 const trunk=box('trunk',1.96,.17,.9,0,1.4,1.62,paint,chassis);bodyPanels.push(trunk);
 const cabin=new THREE.Group();chassis.add(cabin);
 const roof=box('roof',1.55,.16,1.75,0,2.12,.18,paint,cabin);
 const windshield=box('windshield',1.58,.72,.07,0,1.78,-.68,glass,cabin);windshield.rotation.x=-.22;
 const rearGlass=box('rear-glass',1.55,.64,.07,0,1.78,1.03,glass,cabin);rearGlass.rotation.x=.25;
 box('side-window-left',.07,.62,1.45,-.81,1.8,.18,glass,cabin);
 box('side-window-right',.07,.62,1.45,.81,1.8,.18,glass,cabin);
 box('front-bumper',2.12,.25,.22,0,.79,-2.16,paint,chassis);
 box('rear-bumper',2.12,.25,.22,0,.78,2.16,paint,chassis);
 box('front-grille',.9,.25,.035,0,.97,-2.28,mat(0x111719),chassis);
 for(const x of [-.72,.72]){box('headlight',.48,.2,.05,x,1.19,-2.2,lamp,chassis);box('taillight',.42,.19,.05,x,1.18,2.2,tail,chassis);box('mirror',.18,.13,.28,x*1.38,1.72,-.55,paint,chassis);}
 for(const x of [-.68,.68]){box('seat',.5,.7,.5,x,.98,.15,mat(0x202728),cabin);}
 const spoiler=box('spoiler',1.65,.08,.28,0,1.88,1.93,mat(0x171b1c),chassis);
 for(const x of [-1,1])for(const z of [-1.42,1.42]){
  const pivot=new THREE.Group();pivot.position.set(x*1.06,.62,z);chassis.add(pivot);
  const tire=new THREE.Mesh(new THREE.CylinderGeometry(.43,.43,.28,16,1),rubber);tire.rotation.z=Math.PI/2;pivot.add(tire);
  const hub=new THREE.Mesh(new THREE.CylinderGeometry(.23,.23,.295,12),rim);hub.rotation.z=Math.PI/2;pivot.add(hub);
  const disc=new THREE.Mesh(new THREE.CylinderGeometry(.16,.16,.3,12),mat(0x5a6264,.35,.7));disc.rotation.z=Math.PI/2;pivot.add(disc);
  for(let k=0;k<5;k++){const spoke=new THREE.Mesh(new THREE.BoxGeometry(.045,.31,.045),mat(0xd8dede,.25,.8));spoke.position.y=.0;spoke.rotation.x=k*Math.PI*2/5;pivot.add(spoke);}
  wheels.push({pivot,tire,z,front:z<0});
 }
 chassis.userData.spec=spec;chassis.userData.velocity=0;chassis.userData.yaw=0;chassis.userData.yawRate=0;chassis.userData.lateral=0;chassis.userData.vertical=0;
 damage=0;updateDamageUI();
}
function setCar(i){carIndex=(i+carSpecs.length)%carSpecs.length;document.getElementById('car-name').textContent=carSpecs[carIndex].name;document.getElementById('car-desc').textContent=carSpecs[carIndex].desc;buildCar(carSpecs[carIndex]);}
document.getElementById('prev-car').onclick=()=>setCar(carIndex-1);document.getElementById('next-car').onclick=()=>setCar(carIndex+1);setCar(0);\n// Show the selected vehicle as a slowly rotating showroom preview behind the main menu.\ncar.position.set(4.2,0,0);car.rotation.y=-0.55;

const obstacles=[];
function addBarrier(x,z,rot=0){const group=new THREE.Group();group.position.set(x,.5,z);group.rotation.y=rot;const block=new THREE.Mesh(new THREE.BoxGeometry(5,1,1),mat(0x9b9d96));group.add(block);for(let i=-2;i<=2;i++){const stripe=new THREE.Mesh(new THREE.BoxGeometry(.32,1.02,1.02),mat(0xd9d3bb));stripe.position.x=i*.95;group.add(stripe);}scene.add(group);obstacles.push({mesh:group,r:3.1,type:'barrier'});}
function addCone(x,z){const g=new THREE.Group();g.position.set(x,0,z);const base=new THREE.Mesh(new THREE.CylinderGeometry(.36,.4,.12,8),mat(0x222728));base.position.y=.06;g.add(base);const cone=new THREE.Mesh(new THREE.CylinderGeometry(.04,.25,.72,8),mat(0xe66a2c));cone.position.y=.46;g.add(cone);scene.add(g);obstacles.push({mesh:g,r:.75,type:'cone'});}
addBarrier(35,-74,.15);addBarrier(-46,83,-.4);addBarrier(106,0,1.5);
for(let i=0;i<22;i++){const p=curve.getPoint((i+.3)/22);const t=curve.getTangentAt((i+.3)/22);const s=new THREE.Vector3(-t.z,0,t.x);const side=i%2?1:-1;addCone(p.x+s.x*12*side,p.z+s.z*12*side);}

let started=false,paused=false,cameraMode=0,last=0,elapsed=0,toastTimeout=0;
const keys={};
const ui={menu:document.getElementById('menu'),hud:document.getElementById('hud'),pause:document.getElementById('pause'),speed:document.getElementById('speed'),gear:document.getElementById('gear'),rpm:document.getElementById('rpm-value'),rpmBar:document.getElementById('rpm-bar')};
function toast(text){const e=document.getElementById('toast');e.textContent=text;e.classList.add('show');clearTimeout(toastTimeout);toastTimeout=setTimeout(()=>e.classList.remove('show'),1900);}
function updateDamageUI(){const pct=Math.max(0,100-Math.round(damage));document.getElementById('condition').textContent=pct+'%';document.getElementById('condition-bar').style.width=pct+'%';}
function startGame(){started=true;paused=false;ui.menu.classList.add('hidden');ui.pause.classList.add('hidden');ui.hud.classList.remove('hidden');resetCar();renderer.domElement.requestPointerLock?.();}
function resetCar(){const p=curve.getPoint(.015),t=curve.getTangentAt(.015).normalize();car.position.set(p.x,0,p.z);car.userData.yaw=Math.atan2(-t.z,t.x)+Math.PI/2;car.rotation.y=car.userData.yaw;car.userData.velocity=0;car.userData.yawRate=0;damage=0;updateDamageUI();toast('Автомобиль восстановлен');}
function pauseGame(){if(!started)return;paused=true;ui.pause.classList.remove('hidden');document.exitPointerLock?.();}
function resumeGame(){paused=false;ui.pause.classList.add('hidden');renderer.domElement.requestPointerLock?.();}
function quitGame(){started=false;paused=false;ui.hud.classList.add('hidden');ui.pause.classList.add('hidden');ui.menu.classList.remove('hidden');car.position.set(4.2,0,0);car.rotation.y=-0.55;document.exitPointerLock?.();}
document.getElementById('start').onclick=startGame;document.getElementById('back-menu').onclick=pauseGame;document.getElementById('resume').onclick=resumeGame;document.getElementById('reset').onclick=resetCar;document.getElementById('quit').onclick=quitGame;
document.addEventListener('keydown',e=>{keys[e.code]=true;if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();if(e.code==='Escape'&&started){paused?resumeGame():pauseGame();}if(e.code==='KeyC'&&started&&!paused){cameraMode=(cameraMode+1)%3;toast(['КАМЕРА: ПОГОНЯ','КАМЕРА: ДАЛЬНЯЯ','КАМЕРА: КАПОТ'][cameraMode]);}});
document.addEventListener('keyup',e=>keys[e.code]=false);
renderer.domElement.addEventListener('click',()=>{if(started&&!paused)renderer.domElement.requestPointerLock?.();});

const clock=new THREE.Clock();
function nearestTrack(point){let best=1e9,bestP=null,bestT=null;for(let i=0;i<samples.length;i+=3){const p=samples[i],d=(p.x-point.x)**2+(p.z-point.z)**2;if(d<best){best=d;bestP=p;bestT=curve.getTangentAt(i/(samples.length-1));}}return {distance:Math.sqrt(best),point:bestP,tangent:bestT};}
function updateCar(dt){
 if(!started||paused)return;
 const u=car.userData,spec=u.spec;
 let v=u.velocity;
 const throttle=(keys.KeyW||keys.ArrowUp)?1:0,brake=(keys.KeyS||keys.ArrowDown)?1:0,hand=keys.Space?1:0;
 const steer=(keys.KeyA||keys.ArrowLeft?-1:0)+(keys.KeyD||keys.ArrowRight?1:0);
 const maxSpeed=spec.power*62;
 const accel=throttle?20*spec.power:0;
 if(throttle)v+=accel*dt/(spec.mass);
 if(brake){if(v>1)v-=Math.min(v,34*dt);else v-=12*dt;}
 if(!throttle&&!brake)v*=Math.max(0,1-(.34+(Math.abs(v)*.004))*dt);
 if(hand)v*=Math.max(0,1-1.6*dt);
 v=THREE.MathUtils.clamp(v,-18,maxSpeed);u.velocity=v;
 const speedFactor=THREE.MathUtils.clamp(Math.abs(v)/9,0,1);
 const steerAngle=steer*.48*speedFactor*(v<0?-1:1);
 const desiredYawRate=steerAngle*(.75+Math.abs(v)*.032)*(hand?1.35:1);
 u.yawRate=THREE.MathUtils.damp(u.yawRate,desiredYawRate,hand?2.8:5.5,dt);
 u.yaw+=u.yawRate*dt;
 const forward=new THREE.Vector3(Math.sin(u.yaw),0,-Math.cos(u.yaw));
 const side=new THREE.Vector3(Math.cos(u.yaw),0,Math.sin(u.yaw));
 const vel=new THREE.Vector3(forward.x*v,0,forward.z*v);
 const lateralForce=(steer*speedFactor*.16+ (hand?Math.sin(u.yawRate)*.5:0))*Math.abs(v);
 u.lateral=THREE.MathUtils.damp(u.lateral,lateralForce,hand?1.1:spec.grip*5,dt);
 car.position.addScaledVector(vel,dt);
 car.position.addScaledVector(side,u.lateral*dt);
 car.rotation.y=u.yaw;
 const track=nearestTrack(car.position);
 if(track.distance>12.5){u.velocity*=Math.max(0,1-1.7*dt);if(track.distance>45){car.position.lerp(track.point,.12);}}
 const bob=Math.sin(elapsed*13)*Math.min(.035,Math.abs(v)*.0007);car.position.y=bob;
 wheels.forEach(w=>{if(w.front)w.pivot.rotation.y=steerAngle*.72;w.tire.rotation.x-=v*dt/0.43;});
 // Collision response against road furniture and world edge.
 for(const o of obstacles){if(!o.mesh.visible)continue;const dx=car.position.x-o.mesh.position.x,dz=car.position.z-o.mesh.position.z,d=Math.hypot(dx,dz);if(d<o.r+1.15){const impact=Math.abs(v);if(impact>3){damage=Math.min(100,damage+impact*(o.type==='barrier'?.22:.1));updateDamageUI();u.velocity=-v*.22;u.yawRate+=(dx*.018-dz*.018)*Math.min(impact,35);toast('СТОЛКНОВЕНИЕ · ПОВРЕЖДЕНИЯ '+Math.round(damage)+'%');if(o.type==='cone')o.mesh.rotation.z+=.8;else o.mesh.position.add(new THREE.Vector3(dx,0,dz).normalize().multiplyScalar(.8));}car.position.x+=dx/(d||1)*.5;car.position.z+=dz/(d||1)*.5;}}
 const rpm=850+Math.abs(v)*88+(throttle?1200:0);
 const gear=Math.abs(v)<1?'N':Math.min(6,Math.max(1,Math.floor(Math.abs(v)/12)+1));
 ui.speed.textContent=String(Math.round(Math.abs(v)*3.6)).padStart(3,'0');
 ui.gear.textContent=v<-.5?'R':gear;
 ui.rpm.textContent=Math.round(Math.min(7200,rpm)).toLocaleString('en-US');
 ui.rpmBar.style.width=Math.min(100,rpm/7200*100)+'%';
}
const camTarget=new THREE.Vector3(),camPos=new THREE.Vector3();
function updateCamera(dt){
 if(!car)return;const u=car.userData,yaw=u.yaw;
 let offset,targetY;
 if(cameraMode===2){offset=new THREE.Vector3(Math.sin(yaw)*.2,2.15,-Math.cos(yaw)*.8);targetY=1.6;}
 else{const dist=cameraMode===1?12:7.3;offset=new THREE.Vector3(Math.sin(yaw)*dist,2.6+Math.abs(u.velocity)*.025,Math.cos(yaw)*dist);targetY=1.1;}
 camTarget.set(car.position.x,car.position.y+targetY,car.position.z);
 camPos.copy(car.position).add(offset);
 camera.position.lerp(camPos,1-Math.pow(.0008,dt));
 camera.lookAt(camTarget);
}
function animate(t){requestAnimationFrame(animate);const dt=Math.min(.04,(t-last)/1000||0);last=t;elapsed+=dt;updateCar(dt);if(!started){car.rotation.y+=dt*.22;camera.position.set(10,5.1,11);camera.lookAt(4.2,1.05,0);}else{updateCamera(dt);}renderer.render(scene,camera);}
camera.position.set(10,5.1,11);camera.lookAt(4.2,1.05,0);animate(0);
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));});
