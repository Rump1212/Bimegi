import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

// PRESIDENT GUARD — браузерный 3D-прототип. Все модели созданы из примитивов.
const $ = (id) => document.getElementById(id);
const container = $('game-container');
const hpValue = $('hp-value'), hpFill = $('hp-fill');
const phaseLabel = $('phase-label'), phaseSub = $('phase-sub');
const slowChip = $('slow-chip'), objective = $('objective');
const centerWarning = $('center-warning'), resultOverlay = $('result-overlay');
const resultTitle = $('result-title'), resultText = $('result-text');
const restartButton = $('restart-button'), loading = $('loading'), toast = $('toast');

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9ab8c2);
scene.fog = new THREE.Fog(0x9ab8c2, 28, 72);
const camera = new THREE.PerspectiveCamera(56, innerWidth / innerHeight, 0.1, 120);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.8));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
container.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xdff4ff, 0x53616a, 1.75));
const sun = new THREE.DirectionalLight(0xffedcf, 2.1);
sun.position.set(-12, 24, 10);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -28; sun.shadow.camera.right = 28;
sun.shadow.camera.top = 28; sun.shadow.camera.bottom = -28;
sun.shadow.camera.near = 1; sun.shadow.camera.far = 65;
scene.add(sun);

const mat = (color, roughness = 0.84, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const materials = {
  ground: mat(0x667b72), edge: mat(0x34464b), cover: mat(0x65757b), coverTop: mat(0x9ba8a9),
  guard: mat(0x167f83, 0.7), guardDark: mat(0x113f50), vip: mat(0xd5a63e, 0.72),
  vipDark: mat(0x664a1c), skin: mat(0xd9ad8b), red: mat(0xff514a, 0.45, 0.1),
  safe: new THREE.MeshStandardMaterial({ color: 0x45d69b, transparent: true, opacity: 0.3, emissive: 0x0d6845 }),
  safeRing: new THREE.MeshStandardMaterial({ color: 0x7affbb, emissive: 0x16a36d, emissiveIntensity: 0.8 })
};

function addBox(name, x, y, z, sx, sy, sz, material) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), material);
  mesh.name = name; mesh.position.set(x, y, z);
  mesh.castShadow = true; mesh.receiveShadow = true; scene.add(mesh);
  return mesh;
}
addBox('Ground', 0, -0.35, -8.5, 38, 0.6, 39, materials.ground);
const grid = new THREE.GridHelper(38, 38, 0x9eafa8, 0x7e948c);
grid.position.set(0, 0.01, -8.5); grid.material.transparent = true; grid.material.opacity = 0.18; scene.add(grid);
addBox('BorderNorth', 0, 0.8, -28, 38, 1.6, 0.7, materials.edge);
addBox('BorderSouth', 0, 0.8, 11, 38, 1.6, 0.7, materials.edge);
addBox('BorderWest', -19, 0.8, -8.5, 0.7, 1.6, 39, materials.edge);
addBox('BorderEast', 19, 0.8, -8.5, 0.7, 1.6, 39, materials.edge);

// Укрытия участвуют в проверке луча и не дают телохранителю проходить сквозь стены.
const covers = [], coverMeshes = [];
function makeCover(name, x, z, sx, sy, sz) {
  const base = addBox(name, x, sy / 2, z, sx, sy, sz, materials.cover);
  const top = addBox(name + '_Top', x, sy + 0.06, z, sx * 1.04, 0.12, sz * 1.04, materials.coverTop);
  covers.push({ x, z, sx, sz }); coverMeshes.push(base, top);
  addBox(name + '_Panel', x, sy * 0.55, z + sz / 2 + 0.02, sx * 0.48, sy * 0.12, 0.035, materials.edge);
}
makeCover('Cover_Left', -8.8, -16.1, 2.5, 4.4, 1.7);
makeCover('Cover_Right', 5.4, -12.8, 2.4, 2.4, 1.8);
makeCover('Cover_Front', 4.2, -4.8, 3.1, 1.65, 1.2);
makeCover('Cover_Back', -8.2, -5.5, 2.0, 2.6, 2.0);

// Зона эвакуации.
const safeZone = new THREE.Group(); safeZone.position.set(0, 0.045, -17.3); scene.add(safeZone);
const safeDisk = new THREE.Mesh(new THREE.CircleGeometry(2.1, 48), materials.safe);
safeDisk.rotation.x = -Math.PI / 2; safeDisk.position.y = 0.01; safeDisk.receiveShadow = true; safeZone.add(safeDisk);
const safeRing = new THREE.Mesh(new THREE.TorusGeometry(2.08, 0.085, 8, 64), materials.safeRing);
safeRing.rotation.x = Math.PI / 2; safeRing.position.y = 0.08; safeZone.add(safeRing);
const safeBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), materials.safeRing);
safeBeacon.position.set(0, 2.45, 0); safeZone.add(safeBeacon);

// Сигнальный излучатель — условная игровая угроза, не модель оружия.
const emitterPosition = new THREE.Vector3(-11, 4.8, -21.2);
const emitter = new THREE.Group(); emitter.position.copy(emitterPosition); scene.add(emitter);
const emitterBase = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.8, 2.6, 10), materials.edge);
emitterBase.position.y = -1; emitter.add(emitterBase);
const emitterOrb = new THREE.Mesh(new THREE.SphereGeometry(0.3, 18, 14),
  new THREE.MeshStandardMaterial({ color: 0xff514a, emissive: 0x8e1713, emissiveIntensity: 1.0 }));
emitterOrb.position.y = 0.48; emitter.add(emitterOrb);
const emitterHalo = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.045, 8, 32), materials.red);
emitterHalo.position.y = 0.48; emitterHalo.rotation.x = Math.PI / 2; emitter.add(emitterHalo);

function createCharacter(role) {
  const root = new THREE.Group(), visual = new THREE.Group();
  root.add(visual);
  const guard = role === 'bodyguard';
  const mainMat = guard ? materials.guard : materials.vip;
  const darkMat = guard ? materials.guardDark : materials.vipDark;
  const hitMeshes = [], limbs = {};
  function part(geometry, material, x, y, z, sx = 1, sy = 1, sz = 1, hit = true) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z); mesh.scale.set(sx, sy, sz);
    mesh.castShadow = true; mesh.userData.owner = role; visual.add(mesh);
    if (hit) hitMeshes.push(mesh);
    return mesh;
  }
  limbs.torso = part(new THREE.CapsuleGeometry(0.36, 0.72, 4, 8), mainMat, 0, 1.12, 0, 1, 1, 0.72);
  limbs.head = part(new THREE.SphereGeometry(0.255, 16, 12), materials.skin, 0, 1.93, 0);
  limbs.leftArm = part(new THREE.CapsuleGeometry(0.105, 0.48, 3, 7), mainMat, -0.46, 1.18, 0);
  limbs.rightArm = part(new THREE.CapsuleGeometry(0.105, 0.48, 3, 7), mainMat, 0.46, 1.18, 0);
  limbs.leftArm.rotation.z = -0.12; limbs.rightArm.rotation.z = 0.12;
  limbs.leftLeg = part(new THREE.CapsuleGeometry(0.14, 0.52, 3, 7), darkMat, -0.19, 0.48, 0);
  limbs.rightLeg = part(new THREE.CapsuleGeometry(0.14, 0.52, 3, 7), darkMat, 0.19, 0.48, 0);
  if (guard) {
    part(new THREE.BoxGeometry(0.48, 0.42, 0.08), mat(0x8fd4cc, 0.55), 0, 1.22, -0.265, 1, 1, 1, false);
  } else {
    part(new THREE.BoxGeometry(0.09, 0.32, 0.045), mat(0x71442b), 0, 1.2, -0.265, 1, 1, 1, false);
  }
  return { root, visual, hitMeshes, limbs };
}
const bodyguardModel = createCharacter('bodyguard'), vipModel = createCharacter('vip');
scene.add(bodyguardModel.root, vipModel.root);

const state = {
  running: true, outcome: null, vipHp: 100, timeScale: 1, phase: 'IDLE', phaseTimer: 0.8,
  warningTimer: 0, messageTimer: 0, vipRouteIndex: 0, bodyguardDownTimer: 0, dashTimer: 0,
  dashVelocity: new THREE.Vector3(), grounded: true, verticalVelocity: 0,
  moveVelocity: new THREE.Vector3(), walkClock: 0
};
const bodyguard = { position: new THREE.Vector3(-5.4, 0, -13.1), radius: 0.43, speed: 5.4 };
const vip = { position: new THREE.Vector3(0, 0, -9.7), speed: 1.28 };
const vipWaypoints = [new THREE.Vector3(0.5, 0, -13.4), new THREE.Vector3(0, 0, -17.3)];
bodyguardModel.root.position.copy(bodyguard.position); vipModel.root.position.copy(vip.position);

// Линия и полупрозрачная трубка визуализируют предупреждение.
const beamPositions = new Float32Array(6), beamGeometry = new THREE.BufferGeometry();
beamGeometry.setAttribute('position', new THREE.BufferAttribute(beamPositions, 3));
const beamLine = new THREE.Line(beamGeometry, new THREE.LineBasicMaterial({ color: 0xffd66b, transparent: true, opacity: 0.9 }));
scene.add(beamLine);
const beamTube = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 8, 1, true),
  new THREE.MeshBasicMaterial({ color: 0xffd66b, transparent: true, opacity: 0.28, depthWrite: false }));
scene.add(beamTube);

const raycaster = new THREE.Raycaster();
const rayTargets = [...coverMeshes, ...bodyguardModel.hitMeshes, ...vipModel.hitMeshes];
const up = new THREE.Vector3(0, 1, 0), temp = new THREE.Vector3();
const bounds = { minX: -17.5, maxX: 17.5, minZ: -26, maxZ: 8.8 };
const keys = Object.create(null), justPressed = new Set();
let rightMouseDown = false;

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) event.preventDefault();
  if (!keys[key]) justPressed.add(key);
  keys[key] = true;
});
window.addEventListener('keyup', (event) => { keys[event.key.toLowerCase()] = false; });
renderer.domElement.addEventListener('contextmenu', (event) => event.preventDefault());
renderer.domElement.addEventListener('pointerdown', (event) => { if (event.button === 2) rightMouseDown = true; });
window.addEventListener('pointerup', (event) => { if (event.button === 2) rightMouseDown = false; });
window.addEventListener('blur', () => { for (const key of Object.keys(keys)) keys[key] = false; rightMouseDown = false; });
restartButton.addEventListener('click', () => window.location.reload());

function showToast(message, duration = 1.3) {
  toast.textContent = message; toast.classList.add('show'); state.messageTimer = duration;
}
function setOutcome(won, title, text) {
  if (state.outcome) return;
  state.outcome = won ? 'win' : 'lose'; state.running = false;
  resultTitle.textContent = title; resultText.textContent = text;
  resultOverlay.classList.remove('hidden');
  objective.textContent = won ? 'VIP успешно эвакуирован.' : 'Задание провалено. Попробуйте ещё раз.';
}
function updateHud() {
  hpValue.textContent = String(Math.max(0, Math.ceil(state.vipHp))) + ' / 100';
  hpFill.style.width = Math.max(0, state.vipHp) + '%';
  hpFill.style.background = state.vipHp > 45
    ? 'linear-gradient(90deg, #32d49a, #a5e66e)' : 'linear-gradient(90deg, #ff625a, #ffb05c)';
  const labels = {
    IDLE: ['ОЖИДАНИЕ', 'Сигнальный излучатель перезаряжается'],
    AIMING: ['НАВЕДЕНИЕ', 'Следите за линией и займите позицию перехвата'],
    LOCKED: ['ЦЕЛЬ ЗАФИКСИРОВАНА', 'СЕЙЧАС! Нажмите E или SHIFT для перехвата'],
    COOLDOWN: ['ПЕРЕЗАРЯДКА', 'Продолжайте сопровождать VIP']
  };
  phaseLabel.textContent = labels[state.phase][0]; phaseSub.textContent = labels[state.phase][1];
  const dot = document.querySelector('.status-dot');
  dot.style.background = state.phase === 'LOCKED' ? '#ff5c55' : state.phase === 'AIMING' ? '#ffd16b' : '#75d8c8';
  slowChip.textContent = state.timeScale < 0.75 ? 'BULLET TIME: ' + Math.round(state.timeScale * 100) + '%' : 'BULLET TIME: OFF';
  slowChip.classList.toggle('active', state.timeScale < 0.75);
}
function getMoveDirection() {
  const direction = new THREE.Vector3();
  if (keys.w || keys.arrowup) direction.z -= 1;
  if (keys.s || keys.arrowdown) direction.z += 1;
  if (keys.d || keys.arrowright) direction.x += 1;
  if (keys.a || keys.arrowleft) direction.x -= 1;
  if (direction.lengthSq()) direction.normalize();
  return direction;
}
function resolveCoverCollision(position) {
  for (const cover of covers) {
    const cx = THREE.MathUtils.clamp(position.x, cover.x - cover.sx / 2, cover.x + cover.sx / 2);
    const cz = THREE.MathUtils.clamp(position.z, cover.z - cover.sz / 2, cover.z + cover.sz / 2);
    let dx = position.x - cx, dz = position.z - cz;
    const distSq = dx * dx + dz * dz;
    if (distSq < bodyguard.radius * bodyguard.radius) {
      if (distSq < 0.0001) { dx = 0.01; dz = 0.01; }
      const dist = Math.sqrt(dx * dx + dz * dz), push = (bodyguard.radius - dist) / dist;
      position.x += dx * push; position.z += dz * push;
    }
  }
  position.x = THREE.MathUtils.clamp(position.x, bounds.minX, bounds.maxX);
  position.z = THREE.MathUtils.clamp(position.z, bounds.minZ, bounds.maxZ);
}
function startInterceptDash() {
  if (state.bodyguardDownTimer > 0 || state.dashTimer > 0 || state.outcome) return;
  const direction = getMoveDirection();
  if (direction.lengthSq() < 0.01) {
    const vipTarget = vip.position.clone().add(new THREE.Vector3(0, 1.35, 0));
    const segment = vipTarget.clone().sub(emitterPosition);
    const player = bodyguard.position.clone().add(new THREE.Vector3(0, 1.1, 0));
    const t = THREE.MathUtils.clamp(player.clone().sub(emitterPosition).dot(segment) / segment.lengthSq(), 0.84, 0.92);
    const point = emitterPosition.clone().add(segment.multiplyScalar(t));
    point.y = bodyguard.position.y + 1.1;
    direction.copy(point.sub(player)); direction.y = 0;
    if (direction.lengthSq() < 0.08) direction.copy(vip.position).sub(bodyguard.position);
  }
  if (!direction.lengthSq()) return;
  const duration = 0.28, distance = 4.4;
  state.dashTimer = duration;
  state.dashVelocity.copy(direction).normalize().multiplyScalar(distance / duration);
  showToast('ПЕРЕХВАТ: РЫВОК!', 0.65);
}
function updateBodyguard(dt) {
  if (state.bodyguardDownTimer > 0) {
    state.bodyguardDownTimer -= dt;
    if (state.bodyguardDownTimer <= 0) {
      state.bodyguardDownTimer = 0; bodyguardModel.visual.rotation.set(0, 0, 0);
      showToast('Телохранитель поднялся.', 1);
    }
    bodyguardModel.root.position.copy(bodyguard.position); return;
  }
  if ((justPressed.has('e') || justPressed.has('shift')) && state.dashTimer <= 0) startInterceptDash();
  if (justPressed.has(' ') && state.grounded) { state.verticalVelocity = 7; state.grounded = false; }
  const direction = getMoveDirection();
  if (state.dashTimer > 0) {
    state.dashTimer -= dt; bodyguard.position.addScaledVector(state.dashVelocity, dt);
  } else {
    const desired = direction.clone().multiplyScalar(bodyguard.speed);
    const blend = Math.min(1, dt * 13);
    state.moveVelocity.x += (desired.x - state.moveVelocity.x) * blend;
    state.moveVelocity.z += (desired.z - state.moveVelocity.z) * blend;
    bodyguard.position.x += state.moveVelocity.x * dt; bodyguard.position.z += state.moveVelocity.z * dt;
  }
  state.verticalVelocity -= 18 * dt; bodyguard.position.y += state.verticalVelocity * dt;
  if (bodyguard.position.y <= 0) { bodyguard.position.y = 0; state.verticalVelocity = 0; state.grounded = true; }
  resolveCoverCollision(bodyguard.position); bodyguardModel.root.position.copy(bodyguard.position);
  if (direction.lengthSq() > 0.01) {
    bodyguardModel.visual.rotation.y = Math.atan2(direction.x, direction.z);
    state.walkClock += dt * 10;
    bodyguardModel.limbs.leftLeg.rotation.x = Math.sin(state.walkClock) * 0.42;
    bodyguardModel.limbs.rightLeg.rotation.x = -Math.sin(state.walkClock) * 0.42;
    bodyguardModel.limbs.leftArm.rotation.x = -Math.sin(state.walkClock) * 0.2;
    bodyguardModel.limbs.rightArm.rotation.x = Math.sin(state.walkClock) * 0.2;
  }
}
function updateVip(dt) {
  const target = vipWaypoints[state.vipRouteIndex];
  const direction = target.clone().sub(vip.position); direction.y = 0;
  const distance = direction.length();
  if (distance < 0.16) {
    if (state.vipRouteIndex < vipWaypoints.length - 1) state.vipRouteIndex++;
    else setOutcome(true, 'МИССИЯ ВЫПОЛНЕНА', 'VIP добрался до безопасной зоны. Отличная работа телохранителя!');
  } else {
    direction.normalize();
    const speed = state.phase === 'AIMING' || state.phase === 'LOCKED' ? vip.speed * 1.32 : vip.speed;
    vip.position.addScaledVector(direction, speed * dt);
    vipModel.visual.rotation.y = Math.atan2(direction.x, direction.z);
    state.walkClock += dt * 6.5;
    vipModel.limbs.leftLeg.rotation.x = Math.sin(state.walkClock) * 0.3;
    vipModel.limbs.rightLeg.rotation.x = -Math.sin(state.walkClock) * 0.3;
  }
  vipModel.root.position.copy(vip.position);
}
function updateBeam() {
  const target = vip.position.clone().add(new THREE.Vector3(0, 1.35, 0));
  beamPositions[0] = emitterPosition.x; beamPositions[1] = emitterPosition.y; beamPositions[2] = emitterPosition.z;
  beamPositions[3] = target.x; beamPositions[4] = target.y; beamPositions[5] = target.z;
  beamGeometry.attributes.position.needsUpdate = true; beamGeometry.computeBoundingSphere();
  const direction = target.clone().sub(emitterPosition), length = direction.length();
  beamTube.position.copy(emitterPosition).add(target).multiplyScalar(0.5);
  beamTube.quaternion.setFromUnitVectors(up, direction.normalize()); beamTube.scale.set(1, length, 1);
  const locked = state.phase === 'LOCKED';
  const color = locked ? 0xff4c45 : state.phase === 'AIMING' ? 0xffca62 : 0x9ee5d5;
  beamLine.material.color.setHex(color); beamTube.material.color.setHex(color);
  beamLine.material.opacity = locked ? 1 : 0.7; beamTube.material.opacity = locked ? 0.52 : 0.2;
  beamTube.visible = state.phase !== 'IDLE' && state.phase !== 'COOLDOWN';
  emitterOrb.material.emissiveIntensity = locked ? 2.2 : state.phase === 'AIMING' ? 1.25 : 0.65;
  emitterHalo.rotation.y += 0.025;
}
function resolvePulse() {
  scene.updateMatrixWorld(true);
  const target = vip.position.clone().add(new THREE.Vector3(0, 1.35, 0));
  const direction = target.clone().sub(emitterPosition).normalize();
  raycaster.set(emitterPosition, direction);
  raycaster.far = emitterPosition.distanceTo(target) + 0.2;
  const hits = raycaster.intersectObjects(rayTargets, false);
  const owner = hits.length ? hits[0].object.userData.owner : null;
  if (owner === 'bodyguard') {
    state.bodyguardDownTimer = 1.65;
    bodyguardModel.visual.rotation.z = 1.28; bodyguardModel.visual.rotation.x = 0.08;
    showToast('ТЕЛОХРАНИТЕЛЬ ПРИНЯЛ ИМПУЛЬС!', 1.5);
  } else if (owner === 'vip') {
    state.vipHp = Math.max(0, state.vipHp - 34);
    showToast('VIP ЗАДЕТ! НУЖНО ПЕРЕХВАТИТЬ СЛЕДУЮЩИЙ СИГНАЛ.', 1.8);
    if (state.vipHp <= 0) setOutcome(false, 'МИССИЯ ПРОВАЛЕНА', 'Здоровье VIP закончилось. Попробуйте перехватить предупреждающий луч раньше.');
  } else {
    showToast('УКРЫТИЕ ПЕРЕКРЫЛО ЛИНИЮ!', 1.3);
  }
  updateHud();
}
function updateEmitter(dt) {
  state.phaseTimer += dt;
  if (state.phase === 'IDLE' && state.phaseTimer >= 0.8) { state.phase = 'AIMING'; state.phaseTimer = 0; }
  else if (state.phase === 'AIMING' && state.phaseTimer >= 1.7) {
    state.phase = 'LOCKED'; state.phaseTimer = 0; state.warningTimer = 0.55;
    centerWarning.classList.add('show');
  } else if (state.phase === 'LOCKED' && state.phaseTimer >= 0.48) {
    resolvePulse(); state.phase = 'COOLDOWN'; state.phaseTimer = 0;
    state.warningTimer = 0; centerWarning.classList.remove('show');
  } else if (state.phase === 'COOLDOWN' && state.phaseTimer >= 1.8) { state.phase = 'IDLE'; state.phaseTimer = 0; }
  if (state.warningTimer > 0) {
    state.warningTimer -= dt;
    centerWarning.style.opacity = String(0.72 + Math.sin(performance.now() * 0.025) * 0.28);
  }
}
function updateCamera(realDt) {
  const desired = bodyguard.position.clone().add(new THREE.Vector3(0, 7, 10.5));
  camera.position.lerp(desired, Math.min(1, realDt * 3.8));
  camera.lookAt(bodyguard.position.clone().add(new THREE.Vector3(0, 1.15, -3.2)));
}
function updateTimeScale(realDt) {
  const target = (keys.control || keys.ctrl || rightMouseDown) ? 0.32 : 1;
  state.timeScale += (target - state.timeScale) * Math.min(1, realDt * 10);
  if (Math.abs(state.timeScale - target) < 0.015) state.timeScale = target;
}
function updateToast(realDt) {
  if (state.messageTimer > 0) {
    state.messageTimer -= realDt;
    if (state.messageTimer <= 0) toast.classList.remove('show');
  }
}
let lastTime = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const realDt = Math.min((now - lastTime) / 1000, 0.05); lastTime = now;
  updateTimeScale(realDt); updateToast(realDt);
  if (state.running) {
    const dt = realDt * state.timeScale;
    updateBodyguard(dt); updateVip(dt);
    if (state.running) updateEmitter(dt);
    updateBeam(); updateCamera(realDt); updateHud();
  }
  justPressed.clear(); renderer.render(scene, camera);
}
function onResize() {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
}
window.addEventListener('resize', onResize);
camera.position.set(bodyguard.position.x, 7.2, bodyguard.position.z + 10.8);
camera.lookAt(bodyguard.position.x, 1, bodyguard.position.z - 3);
updateBeam(); updateHud();
loading.classList.add('done');
setTimeout(() => loading.remove(), 400);
requestAnimationFrame(animate);