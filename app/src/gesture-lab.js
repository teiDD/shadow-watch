// src/gesture-lab.js
// Shadow Watch — Ten Shadows Gesture Dojo & Calibration Lab
// Non-interrupting continuous hand-sign practice with a pre-allocated live 3D Shikigami altar frame.
// Uses the exact same scoreTenShadows / extractHandFeatures engine as the main game.
import * as THREE from 'three';
import { TEN_SHADOWS_GUIDE, scoreTenShadows, extractHandFeatures } from './hands.js';
import { SHIKIGAMI_MAP } from './config.js';
import { createShikigamiModel, animateShikigami } from './models.js';
import { SoundFX } from './sound.js';

const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

const SHIKIGAMI_LORE = {
  dog:      { en: 'DIVINE DOG: TOTALITY',         chant: '影法術・第一式', accent: 0xf4b95a, rim: 0x5ae2c0, cssAccent: '#f4b95a' },
  toad:     { en: 'TOAD · WELL’S UNKNOWN',        chant: '影法術・水棲拘束式', accent: 0x56d8c4, rim: 0xf2b56b, cssAccent: '#56d8c4' },
  nue:      { en: 'NUE · THUNDERWING',            chant: '影法術・雷翼式', accent: 0xffc857, rim: 0x7b96ff, cssAccent: '#ffc857' },
  rabbit:   { en: 'RABBIT ESCAPE',                chant: '影法術・群影撹乱式', accent: 0xdfe8f5, rim: 0x67e8c8, cssAccent: '#dfe8f5' },
  elephant: { en: 'MAX ELEPHANT',                 chant: '影法術・奔流巨象', accent: 0x62c8ff, rim: 0xf6b868, cssAccent: '#62c8ff' },
  deer:     { en: 'ROUND DEER · RCT SANCTUARY',   chant: '影法術・反転治癒式', accent: 0x5ef2b3, rim: 0xf5d08a, cssAccent: '#5ef2b3' },
  serpent:  { en: 'GREAT SERPENT · OROCHI',       chant: '影法術・大蛇咬撃', accent: 0x99f076, rim: 0xf4b259, cssAccent: '#99f076' },
  ox:       { en: 'PIERCING OX',                  chant: '影法術・直進穿貫式', accent: 0xff9254, rim: 0x67e0c2, cssAccent: '#ff9254' },
  mahoraga: { en: 'EIGHT-HANDLED SWORD MAHORAGA', chant: '布瑠部由良由良・八握剣異戒神将', accent: 0xffb347, rim: 0xff5a6e, cssAccent: '#ff8e53' },
};

// DOM references
const video = document.getElementById('camVideo');
const canvas = document.getElementById('labCanvas');
const ctx = canvas.getContext('2d');
const camWrap = document.getElementById('camWrap');
const camStatusPill = document.getElementById('camStatusPill');
const btnStart = document.getElementById('btnStart');
const btnSound = document.getElementById('btnSound');
const btnCaptureNow = document.getElementById('btnCaptureNow');
const btnCapture3s = document.getElementById('btnCapture3s');
const btnCopyJson = document.getElementById('btnCopyJson');
const btnClearCaptures = document.getElementById('btnClearCaptures');
const targetSelect = document.getElementById('targetSelect');
const thresholdSlider = document.getElementById('thresholdSlider');
const thresholdVal = document.getElementById('thresholdVal');
const holdSlider = document.getElementById('holdSlider');
const holdVal = document.getElementById('holdVal');
const strictTargetToggle = document.getElementById('strictTargetToggle');
const holdBarFill = document.getElementById('holdBarFill');
const holdSignLabel = document.getElementById('holdSignLabel');
const scoresGrid = document.getElementById('scoresGrid');
const telemetryEl = document.getElementById('telemetryBox');
const captureLog = document.getElementById('captureLog');
const countdownOverlay = document.getElementById('countdownOverlay');

// Header & Slider DOM
const masteryCountEl = document.getElementById('masteryCount');
const masteryPipsEl = document.getElementById('masteryPips');
const tipTargetName = document.getElementById('tipTargetName');
const tipShort = document.getElementById('tipShort');
const tipDetail = document.getElementById('tipDetail');
const shikigamiRange = document.getElementById('shikigamiRange');
const sliderIndexLabel = document.getElementById('sliderIndexLabel');
const btnSlidePrev = document.getElementById('btnSlidePrev');
const btnSlideNext = document.getElementById('btnSlideNext');

// Embedded 3D Altar Stage DOM (Pre-allocated, always on page — zero interruption)
const altarFrame = document.getElementById('altarFrame');
const altarCanvas = document.getElementById('altar3dCanvas');
const altarEmptyState = document.getElementById('altarEmptyState');
const altarOverlayTop = document.getElementById('altarOverlayTop');
const altarOverlayBottom = document.getElementById('altarOverlayBottom');
const altarChant = document.getElementById('altarChant');
const altarTitle = document.getElementById('altarTitle');
const altarEn = document.getElementById('altarEn');
const altarConfChip = document.getElementById('altarConfChip');
const altarStatsRow = document.getElementById('altarStatsRow');
const altarRoleLine = document.getElementById('altarRoleLine');
const btnAltarAttack = document.getElementById('btnAltarAttack');
const btnAltarClear = document.getElementById('btnAltarClear');

// State
const sound = new SoundFX();
let active = false;
let stream = null;
let landmarker = null;
let lastVideoTime = -1;
let smoothed = [];
let lastEval = { best: null, confidence: 0, scores: {}, handCount: 0 };
let holdSign = null;
let holdTime = 0;
let graceTime = 0;
let elephantCarry = 0;
let latchedSign = null; // Prevents re-trigger spam while continuously holding the same pose
let captures = [];
let countdownTimer = 0;
let currentTargetId = TEN_SHADOWS_GUIDE[0].id;
let manifestedId = null;
const masteredSet = new Set();

// =============================================================================
// Always-Mounted 3D Shikigami Altar Renderer
// =============================================================================
class ShikigamiAltar3D {
  constructor(canvasEl) {
    this.canvas = canvasEl;
    this.renderer = null;
    this.scene = null;
    this.camera = null;
    this.currentId = null;
    this.holder = null;
    this.mesh = null;
    this.sealOuter = null;
    this.sealInner = null;
    this.motes = null;
    this.keyLight = null;
    this.rimLight = null;
    this.orbLight = null;
    this.elapsed = 0;
    this.summonProgress = 1;
    this.attackAnim = 0;
    this.flashPulse = 0;
    this.orbitYaw = -0.32;
    this.targetYaw = -0.32;
    this.dragging = false;
    this.lastX = 0;
    this.baseCameraY = 1.6;
    this.baseLookY = 0.85;
    this.cameraDist = 4.0;

    this._init();
    this._bindDrag();
  }

  _bindDrag() {
    this.canvas.addEventListener('pointerdown', (e) => {
      this.dragging = true;
      this.lastX = e.clientX;
      this.canvas.setPointerCapture?.(e.pointerId);
    });
    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.dragging) return;
      const dx = e.clientX - this.lastX;
      this.lastX = e.clientX;
      this.targetYaw += dx * 0.011;
    });
    const endDrag = () => { this.dragging = false; };
    this.canvas.addEventListener('pointerup', endDrag);
    this.canvas.addEventListener('pointercancel', endDrag);
  }

  _init() {
    if (this.renderer) return true;
    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.18;

      this.scene = new THREE.Scene();
      this.scene.fog = new THREE.FogExp2(0x070b0f, 0.068);

      this.camera = new THREE.PerspectiveCamera(36, 4 / 3, 0.1, 40);

      // Cinderwatch nocturnal chiaroscuro lighting
      const hemi = new THREE.HemisphereLight(0xd9e8ff, 0x151a21, 0.92);
      this.keyLight = new THREE.DirectionalLight(0xffdfb0, 2.35);
      this.keyLight.position.set(3.8, 6.2, 4.8);
      this.rimLight = new THREE.DirectionalLight(0x5be6c5, 1.45);
      this.rimLight.position.set(-4.5, 3.6, -4.2);
      this.orbLight = new THREE.PointLight(0xf4b95a, 1.7, 9.5, 1.5);
      this.orbLight.position.set(0, 0.55, 0.45);
      this.scene.add(hemi, this.keyLight, this.rimLight, this.orbLight);

      // Dark stone shadow altar pedestal (always visible even when empty)
      const altarGroup = new THREE.Group();
      const baseGeo = new THREE.CylinderGeometry(1.52, 1.76, 0.24, 36);
      const baseMat = new THREE.MeshStandardMaterial({
        color: 0x10151c,
        roughness: 0.82,
        metalness: 0.2,
      });
      const base = new THREE.Mesh(baseGeo, baseMat);
      base.position.y = -0.13;
      altarGroup.add(base);

      const poolGeo = new THREE.CircleGeometry(1.4, 36);
      const poolMat = new THREE.MeshStandardMaterial({
        color: 0x05080b,
        roughness: 0.2,
        metalness: 0.58,
      });
      const pool = new THREE.Mesh(poolGeo, poolMat);
      pool.rotation.x = -Math.PI / 2;
      pool.position.y = 0.002;
      altarGroup.add(pool);

      // Glowing rotating Ten Shadows ritual seal rings
      const outerRingGeo = new THREE.RingGeometry(1.25, 1.32, 48);
      this.outerRingMat = new THREE.MeshBasicMaterial({
        color: 0xf4b95a,
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
      });
      this.sealOuter = new THREE.Mesh(outerRingGeo, this.outerRingMat);
      this.sealOuter.rotation.x = -Math.PI / 2;
      this.sealOuter.position.y = 0.012;
      altarGroup.add(this.sealOuter);

      const innerRingGeo = new THREE.RingGeometry(0.84, 0.89, 8);
      this.innerRingMat = new THREE.MeshBasicMaterial({
        color: 0x5ae2c0,
        transparent: true,
        opacity: 0.34,
        side: THREE.DoubleSide,
      });
      this.sealInner = new THREE.Mesh(innerRingGeo, this.innerRingMat);
      this.sealInner.rotation.x = -Math.PI / 2;
      this.sealInner.position.y = 0.015;
      altarGroup.add(this.sealInner);

      // Floating shadow/ember motes
      const moteCount = 44;
      const pos = new Float32Array(moteCount * 3);
      for (let i = 0; i < moteCount; i++) {
        const ang = (i / moteCount) * Math.PI * 2 + (i % 5) * 0.4;
        const rad = 0.5 + ((i * 37) % 100) / 100 * 1.45;
        pos[i * 3] = Math.cos(ang) * rad;
        pos[i * 3 + 1] = ((i * 23) % 100) / 100 * 2.55;
        pos[i * 3 + 2] = Math.sin(ang) * rad;
      }
      const moteGeo = new THREE.BufferGeometry();
      moteGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      this.moteMat = new THREE.PointsMaterial({
        color: 0xffd78a,
        size: 0.06,
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      this.motes = new THREE.Points(moteGeo, this.moteMat);
      altarGroup.add(this.motes);

      this.scene.add(altarGroup);
      this.resize();
      return true;
    } catch (err) {
      console.warn('WebGL 3D altar unavailable:', err);
      return false;
    }
  }

  clear() {
    if (this.holder && this.scene) {
      this.scene.remove(this.holder);
    }
    this.holder = null;
    this.mesh = null;
    this.currentId = null;
    if (this.outerRingMat) this.outerRingMat.opacity = 0.42;
    if (this.innerRingMat) this.innerRingMat.opacity = 0.34;
    if (this.moteMat) this.moteMat.opacity = 0.5;
    this.baseLookY = 0.72;
    this.baseCameraY = 1.65;
    this.cameraDist = 4.2;
  }

  manifest(id) {
    if (!this._init()) return;
    if (this.holder) {
      this.scene.remove(this.holder);
      this.holder = null;
      this.mesh = null;
    }

    const lore = SHIKIGAMI_LORE[id] || SHIKIGAMI_LORE.dog;
    this.outerRingMat.color.setHex(lore.accent);
    this.outerRingMat.opacity = 0.88;
    this.innerRingMat.color.setHex(lore.rim);
    this.innerRingMat.opacity = 0.72;
    this.orbLight.color.setHex(lore.accent);
    this.rimLight.color.setHex(lore.rim);
    this.moteMat.color.setHex(lore.accent);
    this.moteMat.opacity = 0.82;

    const m = createShikigamiModel(id);
    m.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(m);
    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    box.getCenter(center);
    box.getSize(size);

    m.position.set(-center.x, -box.min.y + 0.02, -center.z);
    const holder = new THREE.Group();
    holder.add(m);
    this.scene.add(holder);

    this.holder = holder;
    this.mesh = m;
    this.currentId = id;
    this.summonProgress = 0.04;
    this.attackAnim = 0.85;
    this.flashPulse = 1.0;
    this.orbitYaw = -0.42;
    this.targetYaw = -0.26;

    const maxDim = Math.max(size.x, size.y, size.z, 1.15);
    this.baseLookY = Math.max(0.55, size.y * 0.46);
    this.cameraDist = Math.max(3.2, maxDim * 2.18 + 0.65);
    this.baseCameraY = this.baseLookY + maxDim * 0.4 + 0.36;
  }

  triggerAttack() {
    this.attackAnim = 1.0;
    this.flashPulse = 0.75;
  }

  resize() {
    if (!this.renderer || !this.camera) return;
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(240, Math.round(rect.width || 560));
    const h = Math.max(200, Math.round(rect.height || 400));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.renderer.setSize(w, h, false);
    }
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  render(dt) {
    if (!this.renderer || !this.scene || !this.camera) return;
    this.resize();
    this.elapsed += dt;
    this.summonProgress = Math.min(1, this.summonProgress + dt * 1.85);
    if (this.attackAnim > 0) this.attackAnim = Math.max(0, this.attackAnim - dt * 1.45);
    if (this.flashPulse > 0) this.flashPulse = Math.max(0, this.flashPulse - dt * 2.4);

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!this.dragging && !reducedMotion) {
      this.targetYaw += dt * 0.42;
    }
    this.orbitYaw += (this.targetYaw - this.orbitYaw) * Math.min(1, dt * 8);

    if (this.mesh) {
      animateShikigami(this.mesh, dt, this.elapsed, {
        summonProgress: this.summonProgress,
        attackAnim: this.attackAnim,
        restraining: this.currentId === 'toad' && this.attackAnim > 0.2,
        targetDist: 2.0,
      });
    }
    if (this.holder) {
      this.holder.rotation.y = this.orbitYaw;
    }
    if (this.sealOuter && !reducedMotion) {
      this.sealOuter.rotation.z = this.elapsed * (this.mesh ? 0.52 : 0.2);
      this.sealInner.rotation.z = -this.elapsed * (this.mesh ? 0.85 : 0.32);
    }
    if (this.motes && !reducedMotion) {
      this.motes.rotation.y = this.elapsed * 0.24;
      const arr = this.motes.geometry.attributes.position.array;
      const rise = this.mesh ? 0.42 : 0.18;
      for (let i = 1; i < arr.length; i += 3) {
        arr[i] += dt * rise;
        if (arr[i] > 2.55) arr[i] = 0.08;
      }
      this.motes.geometry.attributes.position.needsUpdate = true;
    }

    const baseGlow = this.mesh ? 2.0 : 1.15;
    this.orbLight.intensity = baseGlow + Math.sin(this.elapsed * 3.2) * 0.35 + this.flashPulse * 2.4;

    this.camera.position.set(0, this.baseCameraY, this.cameraDist);
    this.camera.lookAt(0, this.baseLookY, 0);
    this.renderer.render(this.scene, this.camera);
  }
}

const altar3d = new ShikigamiAltar3D(altarCanvas);

// =============================================================================
// Seamless In-Frame Shikigami Manifestation (Zero Modal / Zero Interruption)
// =============================================================================
function manifestShikigami(id, { source = 'gesture', confidence = 1.0 } = {}) {
  const guide = TEN_SHADOWS_GUIDE.find((g) => g.id === id);
  const unit = SHIKIGAMI_MAP[id];
  const lore = SHIKIGAMI_LORE[id] || SHIKIGAMI_LORE.dog;
  if (!guide || !unit) return;

  manifestedId = id;
  if (source === 'gesture') {
    masteredSet.add(id);
  }

  altarFrame.classList.add('is-manifested');
  altarFrame.style.setProperty('--altar-accent', lore.cssAccent);
  // Retrigger subtle border sheen animation
  altarFrame.classList.remove('pulse-summon');
  void altarFrame.offsetWidth;
  altarFrame.classList.add('pulse-summon');

  altarEmptyState.classList.add('hidden');
  altarOverlayTop.classList.remove('hidden');
  altarOverlayBottom.classList.remove('hidden');

  altarChant.textContent = lore.chant;
  altarTitle.textContent = `${guide.icon} ${unit.name}`;
  altarEn.textContent = lore.en;
  altarConfChip.textContent = source === 'gesture' ? `✓ ${Math.round(confidence * 100)}%` : `KEY ${unit.key}`;
  altarConfChip.className = `altar-chip ${source === 'gesture' ? 'is-live' : 'is-preview'}`;

  const costLabel = unit.lifeCost ? `ライフ ${unit.lifeCost}` : `呪力 ${unit.cost}`;
  const atkLabel = unit.healAmount ? `回復 +${unit.healAmount}` : `攻撃 ${unit.damage}`;
  altarStatsRow.innerHTML = [
    costLabel,
    `HP ${unit.hp}`,
    atkLabel,
    `射程 ${unit.range}m`,
  ]
    .map((txt) => `<span class="altar-stat">${txt}</span>`)
    .join('');

  altarRoleLine.textContent = `${unit.role} ／ ${unit.terrainHint}`;

  altar3d.manifest(id);
  sound.playSummon(id === 'mahoraga');
  selectTarget(id);
  updateMasteryUI();
}

function clearAltar() {
  manifestedId = null;
  altar3d.clear();
  altarFrame.classList.remove('is-manifested', 'pulse-summon');
  altarEmptyState.classList.remove('hidden');
  altarOverlayTop.classList.add('hidden');
  altarOverlayBottom.classList.add('hidden');
  updateMasteryUI();
}

btnAltarAttack.addEventListener('click', () => {
  if (!manifestedId) return;
  altar3d.triggerAttack();
  sound.playAttack(manifestedId);
});
btnAltarClear.addEventListener('click', clearAltar);

// =============================================================================
// Mastery Tracker & 9 Shikigami Seal Roster
// =============================================================================
const scoreCards = {};
const masteryPips = {};

function buildUI() {
  for (let i = 0; i < TEN_SHADOWS_GUIDE.length; i++) {
    const g = TEN_SHADOWS_GUIDE[i];
    const lore = SHIKIGAMI_LORE[g.id] || SHIKIGAMI_LORE.dog;
    const keyNum = String(i + 1);

    const opt = document.createElement('option');
    opt.value = g.id;
    opt.textContent = `[${keyNum}] ${g.icon} ${g.name}（${g.short}）`;
    targetSelect.appendChild(opt);

    const pip = document.createElement('span');
    pip.className = 'mastery-pip';
    pip.title = `${g.name}：未習得`;
    masteryPipsEl.appendChild(pip);
    masteryPips[g.id] = pip;

    const card = document.createElement('article');
    card.className = `score-card${g.id === 'mahoraga' ? ' is-mahoraga' : ''}`;
    card.style.setProperty('--card-accent', lore.cssAccent);
    card.setAttribute('tabindex', '0');
    card.innerHTML = `
      <div class="sc-top">
        <div class="sc-title-wrap">
          <span class="sc-key">${keyNum}</span>
          <span class="sc-icon" aria-hidden="true">${g.icon}</span>
          <span class="sc-name">${g.name}</span>
        </div>
        <div class="sc-right">
          <span class="sc-mastered" aria-label="習得済">✓</span>
          <strong class="sc-pct">0%</strong>
        </div>
      </div>
      <div class="sc-bar" aria-hidden="true">
        <div class="sc-thresh"></div>
        <div class="sc-fill"></div>
      </div>
      <div class="sc-foot">
        <span class="sc-short">${g.short}</span>
        <button class="sc-preview-btn" type="button" title="${g.name}を右枠に顕現">顕現</button>
      </div>
    `;

    card.addEventListener('click', (e) => {
      if (e.target.closest('.sc-preview-btn')) return;
      selectTarget(g.id);
    });
    card.addEventListener('dblclick', () => {
      manifestShikigami(g.id, { source: 'preview', confidence: 1.0 });
    });
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') selectTarget(g.id);
    });
    card.querySelector('.sc-preview-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      manifestShikigami(g.id, { source: 'preview', confidence: 1.0 });
    });

    scoresGrid.appendChild(card);
    scoreCards[g.id] = {
      card,
      pct: card.querySelector('.sc-pct'),
      fill: card.querySelector('.sc-fill'),
      thresh: card.querySelector('.sc-thresh'),
    };
  }
}

function updateMasteryUI() {
  masteryCountEl.textContent = `${masteredSet.size} / ${TEN_SHADOWS_GUIDE.length}`;
  for (const g of TEN_SHADOWS_GUIDE) {
    const done = masteredSet.has(g.id);
    scoreCards[g.id].card.classList.toggle('is-mastered', done);
    scoreCards[g.id].card.classList.toggle('is-manifested-card', manifestedId === g.id);
    masteryPips[g.id].classList.toggle('done', done);
    masteryPips[g.id].title = `${g.name}：${done ? '習得済 ✓' : '未習得'}`;
  }
}

function selectTarget(id, { scroll = true } = {}) {
  currentTargetId = id;
  targetSelect.value = id;
  const idx = Math.max(0, TEN_SHADOWS_GUIDE.findIndex((g) => g.id === id));
  const guide = TEN_SHADOWS_GUIDE[idx];
  const lore = SHIKIGAMI_LORE[id] || SHIKIGAMI_LORE.dog;

  tipTargetName.textContent = `${guide.icon} ${guide.name}`;
  tipShort.textContent = guide.short;
  tipDetail.textContent = guide.tip;
  if (shikigamiRange) shikigamiRange.value = String(idx);
  if (sliderIndexLabel) sliderIndexLabel.textContent = `${idx + 1} / ${TEN_SHADOWS_GUIDE.length}`;
  document.documentElement.style.setProperty('--active-accent', lore.cssAccent);

  highlightTargetCard();

  if (scroll && scoreCards[id]?.card) {
    scoreCards[id].card.scrollIntoView({
      behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      inline: 'center',
      block: 'nearest',
    });
  }
}

function stepTarget(delta) {
  const idx = Math.max(0, TEN_SHADOWS_GUIDE.findIndex((g) => g.id === currentTargetId));
  const nextIdx = (idx + delta + TEN_SHADOWS_GUIDE.length) % TEN_SHADOWS_GUIDE.length;
  selectTarget(TEN_SHADOWS_GUIDE[nextIdx].id);
}

// Slider range scrubber, arrow buttons & wheel-to-horizontal scroll
if (shikigamiRange) {
  shikigamiRange.addEventListener('input', () => {
    const idx = Math.max(0, Math.min(TEN_SHADOWS_GUIDE.length - 1, Number(shikigamiRange.value)));
    selectTarget(TEN_SHADOWS_GUIDE[idx].id);
  });
}
if (btnSlidePrev) btnSlidePrev.addEventListener('click', () => stepTarget(-1));
if (btnSlideNext) btnSlideNext.addEventListener('click', () => stepTarget(1));
scoresGrid.addEventListener(
  'wheel',
  (e) => {
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      e.preventDefault();
      scoresGrid.scrollLeft += e.deltaY * 1.1;
    }
  },
  { passive: false }
);

function highlightTargetCard() {
  const threshPct = `${Number(thresholdSlider.value)}%`;
  for (const [id, c] of Object.entries(scoreCards)) {
    c.card.classList.toggle('is-target', id === currentTargetId);
    c.thresh.style.left = threshPct;
  }
}

// =============================================================================
// Calibration Controls, Telemetry & Pose Capture (Preserved 100%)
// =============================================================================
buildUI();
selectTarget(TEN_SHADOWS_GUIDE[0].id, { scroll: false });

targetSelect.addEventListener('change', () => selectTarget(targetSelect.value));
thresholdSlider.addEventListener('input', () => {
  thresholdVal.textContent = `${thresholdSlider.value}%`;
  highlightTargetCard();
});
holdSlider.addEventListener('input', () => {
  holdVal.textContent = `${Number(holdSlider.value).toFixed(2)}s`;
});

btnSound.addEventListener('click', () => {
  sound.muted = !sound.muted;
  btnSound.textContent = sound.muted ? '🔇 音 OFF' : '🔊 音 ON';
  btnSound.setAttribute('aria-pressed', String(!sound.muted));
});

function smoothHands(rawHands) {
  if (!rawHands || rawHands.length === 0) {
    smoothed = [];
    return [];
  }
  const ordered = rawHands.slice().sort((a, b) => a[0].x - b[0].x);
  if (smoothed.length !== ordered.length) {
    smoothed = ordered.map((h) => h.map((p) => ({ x: p.x, y: p.y, z: p.z || 0 })));
    return smoothed;
  }
  const alpha = 0.55;
  for (let hi = 0; hi < ordered.length; hi++) {
    for (let pi = 0; pi < ordered[hi].length; pi++) {
      smoothed[hi][pi].x += (ordered[hi][pi].x - smoothed[hi][pi].x) * alpha;
      smoothed[hi][pi].y += (ordered[hi][pi].y - smoothed[hi][pi].y) * alpha;
      smoothed[hi][pi].z += ((ordered[hi][pi].z || 0) - smoothed[hi][pi].z) * alpha;
    }
  }
  return smoothed;
}

function computeDiagnostics(hands) {
  if (!hands || hands.length === 0) {
    return { handCount: 0, text: '手未検出' };
  }
  const feats = hands.map((h) => extractHandFeatures(h));
  const fmt = (n) => Number(n).toFixed(2);
  const pct = (n) => `${Math.round(n * 100)}%`;

  const lines = [`検出手数: ${hands.length}手`];
  feats.forEach((f, idx) => {
    lines.push(
      `手${idx + 1}: 伸展[人${pct(f.index)} 中${pct(f.middle)} 薬${pct(f.ring)} 小${pct(f.pinky)}] | ` +
      `親指上:${pct(f.thumb.raisedUp)} 水平:${pct(f.horizontalness)} 蛇頭:${pct(f.serpentHead)} 指上:${pct(f.tipsPointUp)} 縦上:${pct(f.verticalUp)} 拳:${pct(f.fist)} 開:${pct(f.open)} 角:${pct(f.antlerCup)} 兎耳:${pct(f.bunnyEars)}`
    );
  });

  let pair = null;
  if (feats.length >= 2) {
    const a = feats[0];
    const b = feats[1];
    const S = Math.max(0.05, (a.palmSize + b.palmSize) * 0.5);
    const d2 = (p, q) => Math.hypot(p.x - q.x, p.y - q.y) / S;
    const wristDist = d2(a.wrist, b.wrist);
    const palmDist = d2(a.palmCenter, b.palmCenter);
    const topTipDist = Math.min(d2(a.lm[8], b.lm[8]), d2(a.lm[12], b.lm[12]), d2(a.lm[8], b.lm[12]), d2(a.lm[12], b.lm[8]));
    const midTipDist = d2(a.lm[12], b.lm[12]);
    const thumbTipDist = d2(a.lm[4], b.lm[4]);
    const dirDot = a.dir.x * b.dir.x + a.dir.y * b.dir.y;
    pair = {
      wristDist: +fmt(wristDist),
      palmDist: +fmt(palmDist),
      topTipDist: +fmt(topTipDist),
      midTipDist: +fmt(midTipDist),
      thumbTipDist: +fmt(thumbTipDist),
      dirDot: +fmt(dirDot),
    };
    lines.push(
      `両手関係(/掌サイズ): 手首距離=${fmt(wristDist)} 掌距離=${fmt(palmDist)} 指先距離=${fmt(topTipDist)} 中指先距離=${fmt(midTipDist)} 親指先距離=${fmt(thumbTipDist)} 向き内積=${fmt(dirDot)}`
    );
  }
  return {
    handCount: hands.length,
    text: lines.join('\n'),
    features: feats.map((f) => ({
      ext: [+fmt(f.index), +fmt(f.middle), +fmt(f.ring), +fmt(f.pinky)],
      thumbUp: +fmt(f.thumb.raisedUp),
      horiz: +fmt(f.horizontalness),
      serpentHead: +fmt(f.serpentHead),
      tipsUp: +fmt(f.tipsPointUp),
      diagUp: +fmt(f.diagonalUp),
      vertUp: +fmt(f.verticalUp),
      aligned: +fmt(f.fingersAligned),
      fist: +fmt(f.fist),
      open: +fmt(f.open),
      antlerCup: +fmt(f.antlerCup),
      bunnyEars: +fmt(f.bunnyEars),
      dir: [+fmt(f.dir.x), +fmt(f.dir.y)],
      palmSize: +fmt(f.palmSize),
    })),
    pair,
  };
}

function captureSample() {
  if (!active || smoothed.length === 0) return;
  const intended = targetSelect.value;
  const diag = computeDiagnostics(smoothed);
  const compactHands = smoothed.map((h) => h.map((p) => [+p.x.toFixed(4), +p.y.toFixed(4), +(p.z || 0).toFixed(4)]));
  const roundedScores = Object.fromEntries(
    Object.entries(lastEval.scores || {}).map(([k, v]) => [k, Math.round(v * 100)])
  );
  const sample = {
    intended,
    detected: lastEval.best,
    scoresPct: roundedScores,
    handCount: smoothed.length,
    pair: diag.pair,
    features: diag.features,
    landmarks: compactHands,
  };
  captures.push(sample);
  renderCaptureLog();
}

function renderCaptureLog() {
  btnCopyJson.textContent = `📋 記録データをコピー (${captures.length}件)`;
  if (captures.length === 0) {
    captureLog.textContent = '記録なし（Space または「⏱ 3秒後に記録」で保存）';
    return;
  }
  captureLog.innerHTML = captures
    .map((c, i) => {
      const ok = c.intended === c.detected;
      const top3 = Object.entries(c.scoresPct)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([k, v]) => `${k}:${v}%`)
        .join(' / ');
      return `<div class="cap-row ${ok ? 'ok' : 'ng'}"><span class="cap-badge">${ok ? '✓ 一致' : '✕ ズレ'}</span> #${i + 1} 意図: <b>${c.intended}</b> → 判定: <b>${c.detected || '未判定'}</b> (${c.handCount}手) | ${top3}</div>`;
    })
    .join('');
}

btnCaptureNow.addEventListener('click', captureSample);
btnCapture3s.addEventListener('click', () => {
  if (!active) return;
  countdownTimer = 3.0;
});
btnClearCaptures.addEventListener('click', () => {
  captures = [];
  renderCaptureLog();
});
btnCopyJson.addEventListener('click', async () => {
  if (captures.length === 0) return;
  const text = JSON.stringify(captures);
  try {
    await navigator.clipboard.writeText(text);
    btnCopyJson.textContent = `✅ コピー完了 (${captures.length}件)`;
  } catch {
    window.prompt('以下をコピーして貼り付けてください:', text);
  }
});

// Keyboard shortcuts: 1-9 & Left/Right select target, Space captures pose
window.addEventListener('keydown', (e) => {
  if (e.target && ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
  if (e.code === 'Space') {
    e.preventDefault();
    captureSample();
    return;
  }
  if (e.key === 'ArrowLeft') {
    e.preventDefault();
    stepTarget(-1);
    return;
  }
  if (e.key === 'ArrowRight') {
    e.preventDefault();
    stepTarget(1);
    return;
  }
  const num = Number(e.key);
  if (num >= 1 && num <= TEN_SHADOWS_GUIDE.length) {
    selectTarget(TEN_SHADOWS_GUIDE[num - 1].id);
  }
});

// =============================================================================
// Camera & MediaPipe HandLandmarker
// =============================================================================
async function startCamera() {
  if (active) {
    active = false;
    if (stream) stream.getTracks().forEach((t) => t.stop());
    stream = null;
    video.srcObject = null;
    smoothed = [];
    holdSign = null;
    holdTime = 0;
    latchedSign = null;
    btnStart.textContent = '📷 カメラ起動';
    btnStart.classList.remove('is-live');
    camWrap.classList.remove('is-live', 'is-charging');
    camStatusPill.textContent = '● 待機中';
    camStatusPill.classList.remove('is-live');
    holdBarFill.style.width = '0%';
    holdSignLabel.textContent = '—';
    return;
  }
  btnStart.textContent = '⏳ 読込中…';
  camStatusPill.textContent = '● モデル読込中';
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { width: 640, height: 480, facingMode: 'user' },
      audio: false,
    });
    video.srcObject = stream;
    await video.play();

    if (!landmarker) {
      const vision = await import('@mediapipe/tasks-vision');
      const wasmRoot = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.32/wasm';
      const fileset = await vision.FilesetResolver.forVisionTasks(wasmRoot);
      const modelUrl =
        'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
      try {
        landmarker = await vision.HandLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: modelUrl, delegate: 'GPU' },
          runningMode: 'VIDEO',
          numHands: 2,
          minHandDetectionConfidence: 0.32,
          minHandPresenceConfidence: 0.32,
          minTrackingConfidence: 0.32,
        });
      } catch {
        landmarker = await vision.HandLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: modelUrl, delegate: 'CPU' },
          runningMode: 'VIDEO',
          numHands: 2,
          minHandDetectionConfidence: 0.32,
          minHandPresenceConfidence: 0.32,
          minTrackingConfidence: 0.32,
        });
      }
    }
    active = true;
    btnStart.textContent = '⏹ カメラ停止';
    btnStart.classList.add('is-live');
    camWrap.classList.add('is-live');
    camStatusPill.textContent = '● 認識中';
    camStatusPill.classList.add('is-live');
  } catch (err) {
    console.error(err);
    btnStart.textContent = '📷 カメラ起動';
    camStatusPill.textContent = '● カメラエラー';
  }
}

btnStart.addEventListener('click', startCamera);

// =============================================================================
// Idle Dojo Mirror Seal & Continuous Main Loop
// =============================================================================
function drawIdleMirror(nowSec) {
  const w = canvas.width;
  const h = canvas.height;
  const cx = w * 0.5;
  const cy = h * 0.5;

  const bg = ctx.createRadialGradient(cx, cy, 16, cx, cy, w * 0.65);
  bg.addColorStop(0, '#121920');
  bg.addColorStop(0.58, '#0a0f14');
  bg.addColorStop(1, '#06080b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const rot = reducedMotion ? 0 : nowSec * 0.14;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.strokeStyle = 'rgba(232, 184, 108, 0.16)';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.arc(0, 0, 118, 0, Math.PI * 2);
  ctx.stroke();

  ctx.setLineDash([5, 10]);
  ctx.strokeStyle = 'rgba(88, 226, 191, 0.18)';
  ctx.beginPath();
  ctx.arc(0, 0, 92, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.strokeStyle = 'rgba(232, 184, 108, 0.25)';
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 96, Math.sin(a) * 96);
    ctx.lineTo(Math.cos(a) * 114, Math.sin(a) * 114);
    ctx.stroke();
  }
  ctx.restore();

  const guide = TEN_SHADOWS_GUIDE.find((g) => g.id === currentTargetId) || TEN_SHADOWS_GUIDE[0];
  ctx.textAlign = 'center';
  ctx.font = '44px "Apple Color Emoji", "Segoe UI Emoji", sans-serif';
  ctx.fillText(guide.icon, cx, cy + 12);

  ctx.fillStyle = '#efe8db';
  ctx.font = '600 17px "Shippori Mincho", "Yu Mincho", Georgia, serif';
  ctx.fillText(guide.name, cx, cy + 54);
  ctx.textAlign = 'left';
}

let prevT = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.max(0, Math.min(0.05, (now - prevT) / 1000));
  prevT = now;

  // Always animate the embedded 3D altar smoothly
  altar3d.render(dt);

  if (countdownTimer > 0) {
    countdownTimer -= dt;
    countdownOverlay.classList.remove('hidden');
    countdownOverlay.textContent = String(Math.max(1, Math.ceil(countdownTimer)));
    if (countdownTimer <= 0) {
      countdownOverlay.classList.add('hidden');
      captureSample();
    }
  }

  if (!active || !landmarker || video.readyState < 2) {
    drawIdleMirror(now * 0.001);
    return;
  }

  if (video.currentTime !== lastVideoTime) {
    lastVideoTime = video.currentTime;
    const res = landmarker.detectForVideo(video, performance.now());
    smoothHands(res.landmarks || []);
  }

  // Draw mirrored webcam feed with subtle dojo vignette
  const w = canvas.width;
  const h = canvas.height;
  ctx.save();
  ctx.scale(-1, 1);
  ctx.drawImage(video, -w, 0, w, h);
  ctx.restore();

  const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, h * 0.25, w * 0.5, h * 0.5, w * 0.65);
  vig.addColorStop(0, 'rgba(6, 10, 14, 0.06)');
  vig.addColorStop(1, 'rgba(5, 8, 12, 0.38)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);

  // Draw glowing jade (left) & lantern-gold (right) hand skeletons
  const lineCols = ['#56e6c5', '#f6b85a'];
  const dotCols = ['#e6fff8', '#fff2cc'];
  smoothed.forEach((lm, idx) => {
    ctx.strokeStyle = lineCols[idx % 2];
    ctx.lineWidth = 2.8;
    ctx.lineCap = 'round';
    for (const [a, b] of HAND_CONNECTIONS) {
      ctx.beginPath();
      ctx.moveTo((1 - lm[a].x) * w, lm[a].y * h);
      ctx.lineTo((1 - lm[b].x) * w, lm[b].y * h);
      ctx.stroke();
    }
    lm.forEach((p, pi) => {
      const px = (1 - p.x) * w;
      const py = p.y * h;
      ctx.fillStyle = dotCols[idx % 2];
      ctx.beginPath();
      ctx.arc(px, py, pi % 4 === 0 ? 4.6 : 2.6, 0, Math.PI * 2);
      ctx.fill();
    });
  });

  // Exact game classifier + occlusion lock for stacked Max Elephant
  const rawEval = scoreTenShadows(smoothed, { recentTwoHandElephant: elephantCarry });
  if (rawEval.elephantPrePose) {
    elephantCarry = 1.0;
  } else if (smoothed.length === 1 && rawEval.best === 'elephant' && elephantCarry > 0) {
    elephantCarry = Math.max(0.55, elephantCarry - dt * 0.35);
  } else {
    elephantCarry = Math.max(0, elephantCarry - dt * 1.35);
  }

  const customThresh = Number(thresholdSlider.value) / 100;
  const ranked = Object.entries(rawEval.scores || {}).sort((a, b) => b[1] - a[1]);
  const [topId, topVal] = ranked[0] || [null, 0];
  const secondVal = ranked[1] ? ranked[1][1] : 0;
  const accepted = topVal >= customThresh && (topVal - secondVal >= 0.06 || topVal >= 0.72);
  lastEval = {
    ...rawEval,
    best: accepted ? topId : null,
    confidence: topVal,
    topCandidate: topId,
  };

  camStatusPill.textContent = `● 認識中 · ${smoothed.length}手`;

  const strictOnly = strictTargetToggle?.checked;
  const effectiveMatch =
    lastEval.best && (!strictOnly || lastEval.best === currentTargetId)
      ? lastEval.best
      : null;

  const holdTarget = Number(holdSlider.value);

  // Continuous, non-interrupting hold logic
  if (effectiveMatch) {
    if (effectiveMatch === latchedSign && manifestedId === effectiveMatch) {
      // Already manifested and still holding the same pose: keep full bar calmly without re-triggering
      holdTime = holdTarget;
      graceTime = 0;
    } else if (effectiveMatch === holdSign) {
      graceTime = 0;
      holdTime += dt;
      if (holdTime >= holdTarget) {
        latchedSign = effectiveMatch;
        holdTime = holdTarget;
        manifestShikigami(effectiveMatch, { source: 'gesture', confidence: topVal });
      }
    } else {
      holdSign = effectiveMatch;
      latchedSign = null;
      holdTime = dt;
      graceTime = 0;
    }
  } else {
    graceTime += dt;
    if (graceTime > 0.16) {
      holdSign = null;
      latchedSign = null;
      holdTime = 0;
      graceTime = 0;
    }
  }

  const chargePct = Math.min(100, Math.round((holdTime / holdTarget) * 100));
  holdBarFill.style.width = `${chargePct}%`;
  camWrap.classList.toggle('is-charging', chargePct > 8 && chargePct < 100);

  if (effectiveMatch) {
    const meta = TEN_SHADOWS_GUIDE.find((g) => g.id === effectiveMatch);
    holdSignLabel.textContent = `${meta?.icon ?? ''} ${meta?.name ?? ''} ${Math.round(topVal * 100)}%`;
  } else if (topId && topVal >= 0.25) {
    const meta = TEN_SHADOWS_GUIDE.find((g) => g.id === topId);
    holdSignLabel.textContent = `${meta?.icon ?? ''} ${meta?.name ?? ''} ${Math.round(topVal * 100)}%`;
  } else {
    holdSignLabel.textContent = '—';
  }

  // Subtle circular charge indicator on camera bottom-left while charging a new pose
  if (chargePct > 4 && chargePct < 100 && holdSign) {
    const meta = TEN_SHADOWS_GUIDE.find((g) => g.id === holdSign);
    const rx = w - 52;
    const ry = h - 52;
    ctx.save();
    ctx.fillStyle = 'rgba(8, 12, 16, 0.72)';
    ctx.beginPath();
    ctx.arc(rx, ry, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(rx, ry, 24, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#f6c367';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(rx, ry, 24, -Math.PI / 2, -Math.PI / 2 + (chargePct / 100) * Math.PI * 2);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = '20px "Apple Color Emoji", "Segoe UI Emoji", sans-serif';
    ctx.fillText(meta?.icon || '✨', rx, ry + 7);
    ctx.restore();
  }

  // Update all 9 live score cards
  for (const g of TEN_SHADOWS_GUIDE) {
    const v = Math.round((lastEval.scores?.[g.id] || 0) * 100);
    const c = scoreCards[g.id];
    c.pct.textContent = `${v}%`;
    c.fill.style.width = `${v}%`;
    c.card.classList.toggle('is-matched', lastEval.best === g.id);
  }

  telemetryEl.textContent = computeDiagnostics(smoothed).text;
}

window.__shadowDojo = {
  manifestShikigami,
  clearAltar,
  selectTarget,
};

renderCaptureLog();
requestAnimationFrame(loop);
