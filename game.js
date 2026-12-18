import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

// BLOCKLANDS: процедурная воксельная песочница. Геометрия создаётся прямо в браузере.
const $ = (id) => document.getElementById(id);
const worldRoot = $('world');
const startScreen = $('start-screen');
const startButton = $('start-button');
const loadingScreen = $('loading');
const errorScreen = $('error-screen');
const errorText = $('error-text');
const inventoryPanel = $('inventory-panel');
const pausePanel = $('pause-panel');
const hotbarElement = $('hotbar');
const inventoryGrid = $('inventory-grid');
const toastElement = $('toast');
const targetInfo = $('target-info');
const breakProgress = $('break-progress');
const breakFill = $('break-fill');

const CHUNK_SIZE = 16;
const WORLD_HEIGHT = 40;
const WORLD_SEED = 38471;
const SAVE_KEY = 'blocklands_world_v1';

const BLOCKS = {
  1: { name: 'Трава', color: 0x78a94b, side: 0x8a7047, hardness: 0.38 },
  2: { name: 'Земля', color: 0x8b6846, hardness: 0.38 },
  3: { name: 'Камень', color: 0x818889, hardness: 0.78 },
  4: { name: 'Песок', color: 0xd8c17d, hardness: 0.32 },
  5: { name: 'Дерево', color: 0x8a5a32, side: 0x6d4528, hardness: 0.62 },
  6: { name: 'Листва', color: 0x4f8e43, hardness: 0.22 },
  7: { name: 'Доски', color: 0xb48751, hardness: 0.48 },
  8: { name: 'Угольная руда', color: 0x55595a, hardness: 0.92 },
  9: { name: 'Железная руда', color: 0xa77b62, hardness: 1.05 },
  10: { name: 'Бедрок', color: 0x363b3d, hardness: 99, unbreakable: true }
};
const BLOCK_IDS = [1, 2, 3, 7, 5, 6, 4, 8, 9];
const FACE_DEFS = [
  { n: [1,0,0], shade: .82, v: [[1,0,0],[1,1,0],[1,1,1],[1,0,1]] },
  { n: [-1,0,0], shade: .72, v: [[0,0,1],[0,1,1],[0,1,0],[0,0,0]] },
  { n: [0,1,0], shade: 1.0, v: [[0,1,1],[1,1,1],[1,1,0],[0,1,0]] },
  { n: [0,-1,0], shade: .55, v: [[0,0,0],[1,0,0],[1,0,1],[0,0,1]] },
  { n: [0,0,1], shade: .88, v: [[1,0,1],[1,1,1],[0,1,1],[0,0,1]] },
  { n: [0,0,-1], shade: .68, v: [[0,0,0],[0,1,0],[1,1,0],[1,0,0]] }
];

let scene, camera, renderer, sunLight, hemiLight, highlight;
let running = false;
let paused = false;
let pointerLocked = false;
let yaw = 0;
let pitch = 0;
let dayClock = 0.25;
let elapsed = 0;
let saveTimer = 0;
let toastTimer = 0;
let chunks = new Map();
let edits = new Map();
let heightCache = new Map();
let keys = Object.create(null);
let selectedSlot = 0;
let selectedBlock = BLOCK_IDS[0];
let inventory = {};
let hotbar = [...BLOCK_IDS];
let mining = false;
let miningTarget = '';
let miningTime = 0;
let lastTarget = null;
let player = { x: 0.5, y: 12, z: 0.5, vx: 0, vy: 0, vz: 0, grounded: false };
let lastFrame = 0;
let rayHit = null;
let fpsFrames = 0;
let fpsTimer = 0;

const blockMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });
const worldMaterialColors = {
  skyDay: new THREE.Color(0x91c6e8),
  skyNight: new THREE.Color(0x172b37),
  fogDay: new THREE.Color(0x91c6e8),
  fogNight: new THREE.Color(0x25313b)
};

function hash2(x, z) {
  const v = Math.sin(x * 127.1 + z * 311.7 + WORLD_SEED * 0.017) * 43758.5453123;
  return v - Math.floor(v);
}
function smooth(t) { return t * t * (3 - 2 * t); }
function valueNoise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = smooth(x - ix), fz = smooth(z - iz);
  const a = hash2(ix, iz), b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1);
  const ab = THREE.MathUtils.lerp(a, b, fx);
  const cd = THREE.MathUtils.lerp(c, d, fx);
  return THREE.MathUtils.lerp(ab, cd, fz);
}
function terrainHeight(x, z) {
  const key = x + ',' + z;
  if (heightCache.has(key)) return heightCache.get(key);
  const n = valueNoise(x * .055, z * .055) * .62
    + valueNoise(x * .14 + 31, z * .14 - 17) * .26
    + valueNoise(x * .31 - 8, z * .31 + 12) * .12;
  const h = Math.max(5, Math.min(15, 5 + Math.floor(n * 9)));
  heightCache.set(key, h);
  return h;
}
function treeBlockAt(x, y, z, groundHeight) {
  const cellX = Math.floor(x / 9), cellZ = Math.floor(z / 9);
  for (let cz = cellZ - 1; cz <= cellZ + 1; cz++) {
    for (let cx = cellX - 1; cx <= cellX + 1; cx++) {
      const chance = hash2(cx + 501, cz - 211);
      if (chance < .61) continue;
      const tx = cx * 9 + Math.floor(hash2(cx + 19, cz + 7) * 9);
      const tz = cz * 9 + Math.floor(hash2(cx - 4, cz + 83) * 9);
      if (Math.abs(x - tx) > 2 || Math.abs(z - tz) > 2) continue;
      const base = terrainHeight(tx, tz);
      if (base <= 6) continue;
      const trunkHeight = 4 + Math.floor(hash2(cx + 99, cz + 23) * 2);
      const top = base + trunkHeight;
      if (x === tx && z === tz && y >= base + 1 && y <= top) return 5;
      const dy = y - top;
      const radius = dy === 2 ? 1 : (dy >= -1 && dy <= 1 ? 2 : 0);
      if (radius && Math.abs(x - tx) <= radius && Math.abs(z - tz) <= radius) {
        if (x === tx && z === tz && y <= top) continue;
        return 6;
      }
    }
  }
  return 0;
}
function baseBlockAt(x, y, z) {
  if (y < 0) return 10;
  if (y >= WORLD_HEIGHT) return 0;
  if (y === 0) return 10;
  const h = terrainHeight(x, z);
  if (y > h) return treeBlockAt(x, y, z, h);
  if (y === h) return h <= 6 ? 4 : 1;
  if (y >= h - 3) return h <= 6 ? 4 : 2;
  const ore = hash2(x * 13 + y * 7, z * 17 - y * 3);
  if (y < h - 3 && ore > .985) return 8;
  if (y < h - 5 && ore < .012) return 9;
  return 3;
}
function blockAt(x, y, z) {
  const key = x + ',' + y + ',' + z;
  return edits.has(key) ? edits.get(key) : baseBlockAt(x, y, z);
}
function setBlock(x, y, z, id) {
  const key = x + ',' + y + ',' + z;
  if (id === baseBlockAt(x, y, z)) edits.delete(key);
  else edits.set(key, id);
  const cx = Math.floor(x / CHUNK_SIZE), cz = Math.floor(z / CHUNK_SIZE);
  rebuildChunk(cx, cz);
  const lx = x - cx * CHUNK_SIZE, lz = z - cz * CHUNK_SIZE;
  if (lx === 0) rebuildChunk(cx - 1, cz);
  if (lx === CHUNK_SIZE - 1) rebuildChunk(cx + 1, cz);
  if (lz === 0) rebuildChunk(cx, cz - 1);
  if (lz === CHUNK_SIZE - 1) rebuildChunk(cx, cz + 1);
}
function chunkKey(cx, cz) { return cx + ',' + cz; }

function initThree() {
  scene = new THREE.Scene();
  scene.background = worldMaterialColors.skyDay.clone();
  scene.fog = new THREE.Fog(worldMaterialColors.fogDay.clone(), 32, 90);
  camera = new THREE.PerspectiveCamera(76, innerWidth / innerHeight, .08, 150);
  camera.rotation.order = 'YXZ';
  renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(innerWidth, innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  worldRoot.appendChild(renderer.domElement);
  hemiLight = new THREE.HemisphereLight(0xe4f6ff, 0x53624a, 1.15);
  scene.add(hemiLight);
  sunLight = new THREE.DirectionalLight(0xfff0d7, 1.65);
  sunLight.position.set(-35, 45, 28);
  scene.add(sunLight);

  const outlineGeometry = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.012, 1.012, 1.012));
  highlight = new THREE.LineSegments(outlineGeometry, new THREE.LineBasicMaterial({ color: 0x182318, linewidth: 2 }));
  highlight.visible = false;
  scene.add(highlight);
}

function buildChunk(cx, cz) {
  const key = chunkKey(cx, cz);
  const old = chunks.get(key);
  if (old) { scene.remove(old); old.geometry.dispose(); chunks.delete(key); }
  const positions = [], colors = [], normals = [];
  const ox = cx * CHUNK_SIZE, oz = cz * CHUNK_SIZE;
  for (let lx = 0; lx < CHUNK_SIZE; lx++) {
    for (let lz = 0; lz < CHUNK_SIZE; lz++) {
      const wx = ox + lx, wz = oz + lz;
      for (let y = 0; y < WORLD_HEIGHT; y++) {
        const id = blockAt(wx, y, wz);
        if (!id) continue;
        const info = BLOCKS[id];
        for (const face of FACE_DEFS) {
          if (blockAt(wx + face.n[0], y + face.n[1], wz + face.n[2]) !== 0) continue;
          let colorHex = info.color;
          if (id === 1 && face.n[1] === 0) colorHex = info.side;
          if (id === 1 && face.n[1] === -1) colorHex = BLOCKS[2].color;
          const color = new THREE.Color(colorHex).multiplyScalar(face.shade);
          const order = [0, 1, 2, 0, 2, 3];
          for (const vi of order) {
            const v = face.v[vi];
            positions.push(lx + v[0], y + v[1], lz + v[2]);
            normals.push(face.n[0], face.n[1], face.n[2]);
            colors.push(color.r, color.g, color.b);
          }
        }
      }
    }
  }
  if (!positions.length) return;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeBoundingSphere();
  const mesh = new THREE.Mesh(geometry, blockMaterial);
  mesh.position.set(ox, 0, oz);
  mesh.frustumCulled = true;
  mesh.userData.chunk = key;
  scene.add(mesh);
  chunks.set(key, mesh);
}
function rebuildChunk(cx, cz) {
  const key = chunkKey(cx, cz);
  if (chunks.has(key)) buildChunk(cx, cz);
}
function loadChunksAroundPlayer() {
  const pcx = Math.floor(player.x / CHUNK_SIZE), pcz = Math.floor(player.z / CHUNK_SIZE);
  const radius = 2;
  for (let cx = pcx - radius; cx <= pcx + radius; cx++) {
    for (let cz = pcz - radius; cz <= pcz + radius; cz++) {
      if (!chunks.has(chunkKey(cx, cz))) buildChunk(cx, cz);
    }
  }
  for (const [key, mesh] of chunks) {
    const [cx, cz] = key.split(',').map(Number);
    if (Math.abs(cx - pcx) > radius + 1 || Math.abs(cz - pcz) > radius + 1) {
      scene.remove(mesh); mesh.geometry.dispose(); chunks.delete(key);
    }
  }
}

function showToast(message) {
  toastElement.textContent = message;
  toastElement.classList.add('show');
  toastTimer = 1.8;
}
function updateToast(dt) {
  if (toastTimer > 0) {
    toastTimer -= dt;
    if (toastTimer <= 0) toastElement.classList.remove('show');
  }
}
function makeBlockIcon(id) {
  const el = document.createElement('span');
  el.className = 'block-icon';
  el.style.background = '#' + BLOCKS[id].color.toString(16).padStart(6, '0');
  if (id === 1) el.style.background = 'linear-gradient(#78a94b 0 35%,#8a7047 35% 100%)';
  if (id === 5) el.style.background = 'repeating-linear-gradient(90deg,#8a5a32 0 5px,#6d4528 5px 7px)';
  if (id === 6) el.style.background = 'radial-gradient(circle at 30% 25%,#78b85a,#36723b)';
  if (id === 8) el.style.background = 'radial-gradient(circle at 30% 30%,#222 0 3px,transparent 4px),#666';
  if (id === 9) el.style.background = 'radial-gradient(circle at 70% 40%,#d1a18a 0 3px,transparent 4px),#858585';
  return el;
}
function renderHotbar() {
  hotbarElement.innerHTML = '';
  hotbar.forEach((id, index) => {
    const slot = document.createElement('button');
    slot.className = 'hot-slot' + (index === selectedSlot ? ' selected' : '');
    slot.type = 'button';
    slot.title = (index + 1) + ': ' + BLOCKS[id].name;
    const key = document.createElement('span'); key.className = 'slot-key'; key.textContent = index + 1;
    const count = document.createElement('span'); count.className = 'slot-count'; count.textContent = inventory[id] ?? 0;
    slot.append(key, makeBlockIcon(id), count);
    slot.addEventListener('click', () => selectSlot(index));
    hotbarElement.appendChild(slot);
  });
  selectedBlock = hotbar[selectedSlot];
}
function selectSlot(index) {
  selectedSlot = (index + hotbar.length) % hotbar.length;
  selectedBlock = hotbar[selectedSlot];
  renderHotbar();
  const info = $('selected-info');
  if (info) info.textContent = 'Ячейка ' + (selectedSlot + 1) + ': ' + BLOCKS[selectedBlock].name;
}
function renderInventory() {
  inventoryGrid.innerHTML = '';
  Object.keys(BLOCKS).filter(id => Number(id) !== 10).forEach(idString => {
    const id = Number(idString), item = document.createElement('button');
    item.type = 'button'; item.className = 'inventory-item';
    const name = document.createElement('span');
    const label = document.createElement('b'); label.textContent = BLOCKS[id].name;
    const count = document.createElement('small'); count.textContent = 'Количество: ' + (inventory[id] || 0);
    name.append(label, count); item.append(makeBlockIcon(id), name);
    item.addEventListener('click', () => {
      if ((inventory[id] || 0) < 1) { showToast('Сначала добудь этот блок.'); return; }
      hotbar[selectedSlot] = id; selectSlot(selectedSlot); renderInventory(); renderHotbar();
    });
    inventoryGrid.appendChild(item);
  });
}

function loadSavedGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    const data = JSON.parse(raw);
    if (data && data.edits && typeof data.edits === 'object') edits = new Map(Object.entries(data.edits).map(([k,v]) => [k, Number(v)]));
    if (data && data.player && Number.isFinite(data.player.x)) player = { ...player, ...data.player, vx: 0, vy: 0, vz: 0 };
    if (data && data.inventory) inventory = { ...inventory, ...data.inventory };
    if (Array.isArray(data.hotbar) && data.hotbar.length === 9) hotbar = data.hotbar.map(v => BLOCKS[v] ? v : 1);
    if (Number.isInteger(data.selectedSlot)) selectedSlot = THREE.MathUtils.clamp(data.selectedSlot, 0, 8);
    return true;
  } catch (error) {
    console.warn('Не удалось прочитать сохранение:', error);
    return false;
  }
}
function saveGame() {
  try {
    const data = {
      edits: Object.fromEntries(edits),
      player: { x: player.x, y: player.y, z: player.z },
      inventory, hotbar, selectedSlot, savedAt: Date.now()
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    showToast('Мир сохранён в этом браузере.');
    return true;
  } catch (error) {
    console.error('Ошибка сохранения:', error);
    showToast('Не удалось сохранить: возможно, закончилось место.');
    return false;
  }
}

function playerCollides(x, y, z) {
  const minX = Math.floor(x - .29), maxX = Math.floor(x + .29);
  const minZ = Math.floor(z - .29), maxZ = Math.floor(z + .29);
  const minY = Math.floor(y + .05), maxY = Math.floor(y + 1.78);
  for (let bx = minX; bx <= maxX; bx++) {
    for (let bz = minZ; bz <= maxZ; bz++) {
      for (let by = minY; by <= maxY; by++) {
        if (blockAt(bx, by, bz) !== 0) return true;
      }
    }
  }
  return false;
}
function isOnGround() {
  return playerCollides(player.x, player.y - .055, player.z);
}
function updatePlayer(dt) {
  const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
  const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
  const move = new THREE.Vector3();
  if (keys.KeyW || keys.ArrowUp) move.add(forward);
  if (keys.KeyS || keys.ArrowDown) move.sub(forward);
  if (keys.KeyD || keys.ArrowRight) move.add(right);
  if (keys.KeyA || keys.ArrowLeft) move.sub(right);
  if (move.lengthSq() > 0) move.normalize();
  const speed = keys.ShiftLeft || keys.ShiftRight ? 7.1 : 4.8;
  const targetVX = move.x * speed, targetVZ = move.z * speed;
  const accel = Math.min(1, dt * (player.grounded ? 13 : 4));
  player.vx += (targetVX - player.vx) * accel;
  player.vz += (targetVZ - player.vz) * accel;

  if ((keys.Space || keys.SpacePending) && player.grounded) {
    player.vy = 7.2; player.grounded = false;
    keys.SpacePending = false;
  }
  player.vy -= 19 * dt;
  const nextX = player.x + player.vx * dt;
  if (!playerCollides(nextX, player.y, player.z)) player.x = nextX;
  else player.vx = 0;
  const nextZ = player.z + player.vz * dt;
  if (!playerCollides(player.x, player.y, nextZ)) player.z = nextZ;
  else player.vz = 0;
  const nextY = player.y + player.vy * dt;
  if (!playerCollides(player.x, nextY, player.z)) {
    player.y = nextY; player.grounded = false;
  } else {
    if (player.vy < 0) player.grounded = true;
    player.vy = 0;
  }
  if (player.y < -10) {
    player.y = terrainHeight(Math.floor(player.x), Math.floor(player.z)) + 2;
    player.vy = 0;
  }
  camera.position.set(player.x, player.y + 1.62, player.z);
  camera.rotation.set(pitch, yaw, 0, 'YXZ');
}

function castVoxelRay(maxDistance = 6) {
  const origin = camera.position;
  const direction = new THREE.Vector3();
  camera.getWorldDirection(direction);
  let x = Math.floor(origin.x), y = Math.floor(origin.y), z = Math.floor(origin.z);
  const stepX = Math.sign(direction.x), stepY = Math.sign(direction.y), stepZ = Math.sign(direction.z);
  const deltaX = stepX === 0 ? Infinity : Math.abs(1 / direction.x);
  const deltaY = stepY === 0 ? Infinity : Math.abs(1 / direction.y);
  const deltaZ = stepZ === 0 ? Infinity : Math.abs(1 / direction.z);
  let maxX = stepX > 0 ? (x + 1 - origin.x) * deltaX : (origin.x - x) * deltaX;
  let maxY = stepY > 0 ? (y + 1 - origin.y) * deltaY : (origin.y - y) * deltaY;
  let maxZ = stepZ > 0 ? (z + 1 - origin.z) * deltaZ : (origin.z - z) * deltaZ;
  let previous = { x, y, z };
  for (let i = 0; i < 80; i++) {
    const id = blockAt(x, y, z);
    const distance = Math.min(maxX, maxY, maxZ);
    if (id !== 0 && distance <= maxDistance) return { x, y, z, id, previous, distance };
    previous = { x, y, z };
    if (maxX < maxY && maxX < maxZ) { x += stepX; maxX += deltaX; }
    else if (maxY < maxZ) { y += stepY; maxY += deltaY; }
    else { z += stepZ; maxZ += deltaZ; }
    if (Math.min(maxX, maxY, maxZ) > maxDistance) break;
  }
  return null;
}
function updateTarget() {
  rayHit = castVoxelRay();
  if (!rayHit) {
    highlight.visible = false; targetInfo.textContent = '';
    breakProgress.style.opacity = '0'; return;
  }
  highlight.visible = true;
  highlight.position.set(rayHit.x + .5, rayHit.y + .5, rayHit.z + .5);
  targetInfo.textContent = BLOCKS[rayHit.id].name;
  if (mining && miningTarget !== (rayHit.x + ',' + rayHit.y + ',' + rayHit.z)) {
    miningTarget = ''; miningTime = 0;
  }
}
function canPlaceAt(x, y, z) {
  if (y < 1 || y >= WORLD_HEIGHT - 1) return false;
  if (blockAt(x, y, z) !== 0) return false;
  const overlaps = x + 1 > player.x - .3 && x < player.x + .3
    && z + 1 > player.z - .3 && z < player.z + .3
    && y + 1 > player.y && y < player.y + 1.8;
  return !overlaps;
}
function placeBlock() {
  if (!rayHit) return;
  const p = rayHit.previous;
  if (!canPlaceAt(p.x, p.y, p.z)) { showToast('Здесь нельзя поставить блок.'); return; }
  if ((inventory[selectedBlock] || 0) <= 0) { showToast('Нет такого блока в инвентаре.'); return; }
  setBlock(p.x, p.y, p.z, selectedBlock);
  inventory[selectedBlock]--;
  renderHotbar();
  renderInventory();
}
function finishMining() {
  if (!rayHit) return;
  const { x, y, z, id } = rayHit;
  if (BLOCKS[id].unbreakable) { showToast('Этот блок невозможно сломать.'); return; }
  setBlock(x, y, z, 0);
  inventory[id] = (inventory[id] || 0) + 1;
  renderHotbar();
  renderInventory();
  showToast('Получено: ' + BLOCKS[id].name);
  miningTime = 0; miningTarget = '';
}
function updateMining(dt) {
  if (!mining || !rayHit || inventoryPanel.classList.contains('hidden') === false || paused) {
    miningTime = 0; breakProgress.style.opacity = '0'; return;
  }
  if (BLOCKS[rayHit.id].unbreakable) {
    targetInfo.textContent = 'Бедрок';
    breakProgress.style.opacity = '0'; return;
  }
  const targetKey = rayHit.x + ',' + rayHit.y + ',' + rayHit.z;
  if (targetKey !== miningTarget) { miningTarget = targetKey; miningTime = 0; }
  miningTime += dt;
  const ratio = Math.min(1, miningTime / BLOCKS[rayHit.id].hardness);
  breakProgress.style.opacity = '1';
  breakFill.style.width = (ratio * 100) + '%';
  if (ratio >= 1) finishMining();
}
function updateWorldLighting(dt) {
  dayClock = (dayClock + dt / 240) % 1;
  const angle = dayClock * Math.PI * 2;
  const daylight = Math.max(0, Math.sin(angle));
  const skyBlend = THREE.MathUtils.clamp(daylight * 1.15, 0, 1);
  scene.background.copy(worldMaterialColors.skyNight).lerp(worldMaterialColors.skyDay, skyBlend);
  scene.fog.color.copy(worldMaterialColors.fogNight).lerp(worldMaterialColors.fogDay, skyBlend);
  sunLight.position.set(Math.cos(angle) * 34, Math.sin(angle) * 42, Math.sin(angle + 1.1) * 30);
  sunLight.intensity = .18 + daylight * 1.55;
  hemiLight.intensity = .42 + daylight * .88;
  $('clock').textContent = daylight > .35 ? 'ДЕНЬ' : 'НОЧЬ';
}
function updateHud() {
  $('coordinates').textContent = Math.floor(player.x) + ', ' + Math.floor(player.y) + ', ' + Math.floor(player.z);
  $('health').textContent = '100';
}
function toggleInventory(force) {
  const open = typeof force === 'boolean' ? force : inventoryPanel.classList.contains('hidden');
  inventoryPanel.classList.toggle('hidden', !open);
  if (open) {
    if (document.pointerLockElement) document.exitPointerLock();
    renderInventory();
    $('selected-info').textContent = 'Ячейка ' + (selectedSlot + 1) + ': ' + BLOCKS[selectedBlock].name;
  }
}
function showPause() {
  paused = true; mining = false; breakProgress.style.opacity = '0';
  if (document.pointerLockElement) document.exitPointerLock();
  pausePanel.classList.remove('hidden');
  saveGame();
}
function resumeGame() {
  paused = false; pausePanel.classList.add('hidden');
  renderer.domElement.requestPointerLock?.();
}
function startGame() {
  loadingScreen.classList.remove('hidden');
  startScreen.classList.add('hidden');
  // Pointer Lock запрашивается прямо внутри клика пользователя.
  renderer?.domElement.requestPointerLock?.();
  setTimeout(() => {
    try {
      if (!renderer) initThree();
      inventory = { 1: 24, 2: 48, 3: 48, 4: 24, 5: 16, 6: 16, 7: 32, 8: 0, 9: 0 };
      const loaded = loadSavedGame();
      if (!loaded) {
        player.x = .5; player.z = .5; player.y = terrainHeight(0, 0) + 1.02;
      }
      loadChunksAroundPlayer();
      camera.position.set(player.x, player.y + 1.62, player.z);
      running = true; paused = false;
      loadingScreen.classList.add('hidden');
      renderHotbar(); renderInventory(); updateHud();
    } catch (error) {
      console.error(error);
      loadingScreen.classList.add('hidden');
      errorText.textContent = error.message || 'Ошибка при создании мира.';
      errorScreen.classList.remove('hidden');
    }
  }, 50);
}

startButton.addEventListener('click', startGame);
$('close-inventory').addEventListener('click', () => toggleInventory(false));
$('resume-button').addEventListener('click', resumeGame);
$('save-button').addEventListener('click', saveGame);
$('back-button').addEventListener('click', () => {
  saveGame(); paused = true; pausePanel.classList.add('hidden');
  startScreen.classList.remove('hidden'); running = false;
});
document.addEventListener('pointerlockchange', () => {
  pointerLocked = document.pointerLockElement === renderer?.domElement;
  if (!pointerLocked && running && !paused && inventoryPanel.classList.contains('hidden') && startScreen.classList.contains('hidden')) {
    // Потеря pointer lock по Esc открывает паузу.
    showPause();
  }
});
document.addEventListener('mousemove', (event) => {
  if (!pointerLocked || paused || !inventoryPanel.classList.contains('hidden')) return;
  yaw -= event.movementX * .0022;
  pitch -= event.movementY * .0022;
  pitch = THREE.MathUtils.clamp(pitch, -1.52, 1.52);
});
document.addEventListener('keydown', (event) => {
  if (['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(event.code)) event.preventDefault();
  keys[event.code] = true;
  if (!event.repeat && event.code.startsWith('Digit')) {
    const n = Number(event.code.slice(5));
    if (n >= 1 && n <= 9) selectSlot(n - 1);
  }
  if (!event.repeat && event.code === 'KeyE' && running && !paused) {
    if (inventoryPanel.classList.contains('hidden')) toggleInventory(true);
    else toggleInventory(false);
  }
  if (!event.repeat && event.code === 'Escape' && running) {
    if (!inventoryPanel.classList.contains('hidden')) toggleInventory(false);
    else if (paused) resumeGame();
  }
  if (event.code === 'Space') keys.SpacePending = true;
});
document.addEventListener('keyup', (event) => { keys[event.code] = false; });
window.addEventListener('blur', () => { keys = Object.create(null); mining = false; });

rendererSafeEvents();
function rendererSafeEvents() {
  worldRoot.addEventListener('contextmenu', event => event.preventDefault());
  worldRoot.addEventListener('mousedown', event => {
    if (!pointerLocked && running && !paused && inventoryPanel.classList.contains('hidden')) {
      renderer.domElement.requestPointerLock?.();
      return;
    }
    if (!pointerLocked || paused || !inventoryPanel.classList.contains('hidden')) return;
    if (event.button === 0) { mining = true; miningTime = 0; miningTarget = ''; }
    if (event.button === 2) { updateTarget(); placeBlock(); }
  });
  window.addEventListener('mouseup', event => { if (event.button === 0) { mining = false; miningTime = 0; breakProgress.style.opacity = '0'; } });
  worldRoot.addEventListener('wheel', event => {
    if (!running || paused) return;
    selectSlot(selectedSlot + (event.deltaY > 0 ? 1 : -1));
  }, { passive: true });
}

function animate(now) {
  requestAnimationFrame(animate);
  if (!renderer) return;
  const dt = Math.min((now - lastFrame) / 1000 || 0, .05);
  lastFrame = now;
  if (running && !paused) {
    elapsed += dt;
    updatePlayer(dt);
    loadChunksAroundPlayer();
    updateTarget();
    updateMining(dt);
    updateWorldLighting(dt);
    updateToast(dt);
    updateHud();
    saveTimer += dt;
    if (saveTimer >= 20) { saveTimer = 0; saveGameSilent(); }
    renderer.render(scene, camera);
  } else if (scene) {
    renderer.render(scene, camera);
  }
  fpsFrames++; fpsTimer += dt;
}
function saveGameSilent() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      edits: Object.fromEntries(edits), player: { x: player.x, y: player.y, z: player.z },
      inventory, hotbar, selectedSlot, savedAt: Date.now()
    }));
  } catch (error) { console.warn('Автосохранение не удалось:', error); }
}
window.addEventListener('beforeunload', saveGameSilent);
window.addEventListener('resize', () => {
  if (!camera || !renderer) return;
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

try {
  // Готовим Three.js заранее, но мир генерируем после нажатия «Начать игру».
  initThree();
  loadingScreen.classList.add('hidden');
  requestAnimationFrame(animate);
} catch (error) {
  console.error(error);
  errorText.textContent = error.message || 'Браузер не смог создать WebGL-сцену.';
  errorScreen.classList.remove('hidden');
}
