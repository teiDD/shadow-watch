// Renders all 11 current 3D models (7 shikigami + 4 enemies) on a clean neutral-gray
// studio background in Front / 3/4 / Side / Back views, plus full lineup sheets,
// with 1-click PNG download for direct input to Nano Banana.
import * as THREE from 'three';
import { createShikigamiModel, createEnemyModel } from './models.js';

const MODELS = [
  { id: 'dog',      kind: 'shiki', name: '01_玉犬・渾 (Divine Dog)',       heightHint: 1.3 },
  { id: 'toad',     kind: 'shiki', name: '02_蝦蟇 (Toad)',                  heightHint: 1.0 },
  { id: 'nue',      kind: 'shiki', name: '03_鵺 (Nue)',                     heightHint: 2.3 },
  { id: 'rabbit',   kind: 'shiki', name: '04_脱兎 (Rabbit Escape)',         heightHint: 1.1 },
  { id: 'elephant', kind: 'shiki', name: '05_満象 (Max Elephant)',          heightHint: 1.5 },
  { id: 'deer',     kind: 'shiki', name: '06_円鹿 (Round Deer)',            heightHint: 2.0 },
  { id: 'serpent',  kind: 'shiki', name: '07_大蛇 (Great Serpent)',         heightHint: 1.5 },
  { id: 'ox',       kind: 'shiki', name: '08_貫牛 (Piercing Ox)',           heightHint: 1.5 },
  { id: 'mahoraga', kind: 'shiki', name: '09_魔虚羅 (Mahoraga)',            heightHint: 3.5 },
  { id: 'melee',    kind: 'enemy', name: '10_近接呪霊 (Melee Curse)',       heightHint: 1.5 },
  { id: 'ranged',   kind: 'enemy', name: '11_遠距離呪霊 (Ranged Curse)',    heightHint: 1.7 },
  { id: 'fast',     kind: 'enemy', name: '12_高速突破呪霊 (Fast Curse)',    heightHint: 1.0 },
  { id: 'boss',     kind: 'enemy', name: '13_特級呪霊ボス (Special Boss)',  heightHint: 2.6 },
];

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;

function makeStudioScene() {
  const s = new THREE.Scene();
  s.background = new THREE.Color(0x7c828c);
  const hemi = new THREE.HemisphereLight(0xf2f6ff, 0x454a58, 1.35);
  const key = new THREE.DirectionalLight(0xfff5e6, 1.85);
  key.position.set(4, 7, 6);
  const rim = new THREE.DirectionalLight(0x8bb6ff, 0.9);
  rim.position.set(-5, 4, -5);
  s.add(hemi, key, rim);
  return s;
}

function buildModelInstance(spec) {
  const m = spec.kind === 'shiki' ? createShikigamiModel(spec.id) : createEnemyModel(spec.id);
  // Center bounding box cleanly at origin with bottom on y = 0
  m.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(m);
  const center = new THREE.Vector3();
  const size = new THREE.Vector3();
  box.getCenter(center);
  box.getSize(size);
  m.position.set(-center.x, -box.min.y, -center.z);
  const holder = new THREE.Group();
  holder.add(m);
  return { holder, size };
}

function renderTurntableCanvas(spec, cellW = 320, cellH = 360) {
  const views = [
    { label: '3/4 VIEW', yaw: -Math.PI * 0.22, pitch: 0.24 },
    { label: 'FRONT',    yaw: 0,               pitch: 0.08 },
    { label: 'SIDE',     yaw: -Math.PI * 0.5,  pitch: 0.08 },
    { label: 'BACK',     yaw: Math.PI,         pitch: 0.08 },
  ];
  const out = document.createElement('canvas');
  out.width = cellW * views.length;
  out.height = cellH + 46;
  const ctx = out.getContext('2d');
  ctx.fillStyle = '#7c828c';
  ctx.fillRect(0, 0, out.width, out.height);

  renderer.setSize(cellW, cellH, false);
  const scene = makeStudioScene();
  const { holder, size } = buildModelInstance(spec);
  scene.add(holder);

  const maxDim = Math.max(size.x, size.y, size.z, 1.0);
  const halfH = maxDim * 0.72;
  const aspect = cellW / cellH;
  const cam = new THREE.OrthographicCamera(-halfH * aspect, halfH * aspect, halfH, -halfH, 0.1, 40);

  views.forEach((v, i) => {
    const dist = 10;
    const cy = size.y * 0.48;
    cam.position.set(
      Math.sin(v.yaw) * Math.cos(v.pitch) * dist,
      cy + Math.sin(v.pitch) * dist,
      Math.cos(v.yaw) * Math.cos(v.pitch) * dist
    );
    cam.lookAt(0, cy, 0);
    renderer.render(scene, cam);
    ctx.drawImage(renderer.domElement, i * cellW, 46);

    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.strokeRect(i * cellW + 0.5, 46.5, cellW - 1, cellH - 1);
    ctx.fillStyle = 'rgba(18,22,32,0.72)';
    ctx.fillRect(i * cellW + 8, 54, 88, 22);
    ctx.fillStyle = '#edf2ff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText(v.label, i * cellW + 16, 69);
  });

  // Header strip
  ctx.fillStyle = '#141926';
  ctx.fillRect(0, 0, out.width, 46);
  ctx.fillStyle = '#f2f6ff';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText(`SHADOW WATCH 3D REFERENCE — ${spec.name}`, 16, 29);
  return out;
}

function renderLineupSheet(list, title, cols = 4, cellW = 320, cellH = 340) {
  const rows = Math.ceil(list.length / cols);
  const out = document.createElement('canvas');
  out.width = cols * cellW;
  out.height = rows * cellH + 50;
  const ctx = out.getContext('2d');
  ctx.fillStyle = '#7c828c';
  ctx.fillRect(0, 0, out.width, out.height);

  ctx.fillStyle = '#141926';
  ctx.fillRect(0, 0, out.width, 50);
  ctx.fillStyle = '#f2f6ff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(title, 18, 32);

  renderer.setSize(cellW, cellH, false);

  list.forEach((spec, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const ox = col * cellW;
    const oy = 50 + row * cellH;

    const scene = makeStudioScene();
    const { holder, size } = buildModelInstance(spec);
    scene.add(holder);

    const maxDim = Math.max(size.x, size.y, size.z, 1.0);
    const halfH = maxDim * 0.72;
    const aspect = cellW / cellH;
    const cam = new THREE.OrthographicCamera(-halfH * aspect, halfH * aspect, halfH, -halfH, 0.1, 40);
    const cy = size.y * 0.48;
    const yaw = -Math.PI * 0.22;
    const pitch = 0.24;
    cam.position.set(Math.sin(yaw) * Math.cos(pitch) * 10, cy + Math.sin(pitch) * 10, Math.cos(yaw) * Math.cos(pitch) * 10);
    cam.lookAt(0, cy, 0);
    renderer.render(scene, cam);

    ctx.drawImage(renderer.domElement, ox, oy);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.strokeRect(ox + 0.5, oy + 0.5, cellW - 1, cellH - 1);
    ctx.fillStyle = 'rgba(16,20,30,0.82)';
    ctx.fillRect(ox + 8, oy + cellH - 34, cellW - 16, 26);
    ctx.fillStyle = '#f2f6ff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(spec.name, ox + 16, oy + cellH - 17);
  });

  return out;
}

function downloadCanvas(canvas, filename) {
  const a = document.createElement('a');
  a.download = filename;
  a.href = canvas.toDataURL('image/png');
  a.click();
}

const app = document.getElementById('app');

// Lineup section (Shikigami 7 + Enemies 4)
const shikiList = MODELS.filter((m) => m.kind === 'shiki');
const enemyList = MODELS.filter((m) => m.kind === 'enemy');

const shikiSheet = renderLineupSheet(shikiList, 'TEN SHADOWS SHIKIGAMI (9 UNITS) — SCULPTED 3D', 5);
const enemySheet = renderLineupSheet(enemyList, 'CURSED SPIRIT ENEMIES (4 TYPES) — CURRENT LOW-POLY BASE', 4);

function addCard(title, canvas, filename, id) {
  const card = document.createElement('section');
  card.className = 'card';
  card.id = id;
  const bar = document.createElement('div');
  bar.className = 'bar';
  const h = document.createElement('strong');
  h.textContent = title;
  const btn = document.createElement('button');
  btn.textContent = `PNG保存 (${filename})`;
  btn.addEventListener('click', () => downloadCanvas(canvas, filename));
  bar.append(h, btn);
  card.append(bar, canvas);
  app.appendChild(card);
}

addCard('式神9体 一覧シート', shikiSheet, 'ref_shikigami_all9.png', 'sheet-shiki');
addCard('呪霊4体 一覧シート（Nano Banana 入力リファレンス用）', enemySheet, 'ref_enemies_all4.png', 'sheet-enemies');

const turntables = {};
for (const spec of MODELS) {
  const c = renderTurntableCanvas(spec);
  turntables[spec.id] = c;
  addCard(`4面ターンアラウンド — ${spec.name}`, c, `ref_${spec.id}_4view.png`, `turn-${spec.id}`);
}

document.getElementById('btnDownloadAll').addEventListener('click', () => {
  downloadCanvas(shikiSheet, 'ref_shikigami_all7.png');
  downloadCanvas(enemySheet, 'ref_enemies_all4.png');
  MODELS.forEach((m, i) => {
    setTimeout(() => downloadCanvas(turntables[m.id], `ref_${m.id}_4view.png`), (i + 1) * 220);
  });
});

// Expose data-URL exporter for automated PNG archiving
window.__exportKitPNGs = () => {
  const out = {
    'ref_shikigami_all7.png': shikiSheet.toDataURL('image/png'),
    'ref_enemies_all4.png': enemySheet.toDataURL('image/png'),
  };
  for (const m of MODELS) out[`ref_${m.id}_4view.png`] = turntables[m.id].toDataURL('image/png');
  return out;
};
