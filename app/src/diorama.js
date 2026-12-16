// Kamidani Pass (神谷関所) — Bonkei / Iwagumi Organic Cutaway Diorama (46x46)
// Built on Japanese miniature landscape principles (盆景・石組・遣水) & Cinderwatch's Mirefen terrain:
// - Continuous sculpted heightfield (奥高・手前低 asymmetric slope + rolling natural hills, NO boxy platforms)
// - Single graceful S-curve approach route (単一路線) winding from West Cliff Cave -> Wooden Arch Bridge -> Shrine Stairs
// - Winding Yarimizu mountain stream (遣水) with forced-perspective width, upper rocky cascade & front cutaway waterfall
// - 4 natural rainwater puddles (小さな水たまり) with wet glistening mud margins reflecting the Giant Beacon (Toad aquatic zones)
// - Giant shadow-casting Golden Beacon Watchtower atop the NE Sacred Shrine plateau + warm flickering braziers & cyan wisps
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FORMATION_SPOTS } from './config.js';
import {
  texturedMaterial,
  proceduralTextures,
  createNightWaterMaterial,
  createWaterfallMaterial,
  createRallyCircleMaterial,
  createAmbientParticlesMaterial,
  createBeaconFlameMaterial,
  createBeaconHaloMaterial,
} from './materials.js';

const BH = 22.8; // Half-size of 45.6x45.6 cutaway diorama slab

// Single graceful S-curve approach route (単一路線):
// West Cave -> Mossy Valley -> Southern Straight Avenue (Ox charge lane!) across Yarimizu Bridge -> East Climb -> Shrine Stairs
const PATH_XZ = [
  [-16.8, -4.4], // 0: 西崖の洞窟（出現口）
  [-14.2,  1.4], // 1: 苔谷の入り口
  [-11.4,  7.2], // 2: 西の苔水たまり脇
  [ -7.2, 11.8], // 3: 南の直線参道・入口
  [ -1.2, 12.4], // 4: 遣水（渓流）の木造反り橋
  [  5.8, 12.4], // 5: 南東の長い直線参道（貫牛の加速レーン◎）
  [ 11.6, 11.4], // 6: 東鳥居のカーブ
  [ 12.4,  5.4], // 7: 竹林の上り坂
  [  9.6,  0.4], // 8: 苔丘を回り込む緩やかな坂
  [  4.4, -2.0], // 9: 中央関所鳥居
  [  4.2, -5.8], // 10: 本殿下の石畳坂
  [  8.6, -6.4], // 11: 本殿石段下（防衛ライン＆式神出撃地点）
];

// All shikigami deploy from the NE Shrine Stairs Courtyard
export const SHRINE_SPAWN_XZ = { x: 8.6, z: -6.4 };

// Natural sculpted scenic hills / overlooks (replacing artificial square high-ground boxes!)
// Standing on these elevated natural slopes grants elevation-based High-Ground advantage (+35% range, +25% KB, melee-safe).
export const SCENIC_HILLS = [
  {
    id: 'west_knoll',
    name: '北西の岩見の丘',
    x: -2.2,
    z: -6.2,
    rx: 4.5,
    rz: 3.9,
    boost: 1.52,
  },
  {
    id: 'center_hill',
    name: '中央の苔むす段丘',
    x: 4.0,
    z: 5.0,
    rx: 4.9,
    rz: 4.3,
    boost: 1.62,
  },
  {
    id: 'east_ridge',
    name: '東の石組尾根',
    x: 16.4,
    z: 3.2,
    rx: 3.9,
    rz: 4.6,
    boost: 1.38,
  },
];

// Kept exported as HIGH_GROUNDS alias for compatibility with HUD/tests
export const HIGH_GROUNDS = SCENIC_HILLS;

// Winding Yarimizu (遣水) mountain stream: narrow spring at NW rock face -> wider valley pool -> bridge -> front cliff waterfall
const STREAM_CONTROL = [
  [-11.4, -15.6, 1.25], // [x, z, halfWidth] — narrow upper spring (forced perspective!)
  [-10.2, -11.4, 1.55], // rocky cascade plunge pool
  [ -8.6,  -6.4, 1.48], // upper S-bend
  [ -9.0,  -0.6, 1.75], // mossy valley bend
  [ -6.8,   5.0, 2.25], // serene mid-valley pool
  [ -3.2,   9.6, 1.72], // narrowing slightly toward the wooden arch bridge
  [ -2.0,  12.4, 1.62], // passing cleanly under the arched wooden bridge
  [ -2.2,  17.6, 1.78], // gentle lower S-curve
  [ -2.6,  22.8, 1.42], // spilling off the front cutaway slab as a delicate waterfall!
];

// 4 organic rainwater puddles (小さな水たまり) tucked beside the S-curve road so Toad can whip road enemies from EVERY puddle!
export const PUDDLES = [
  { id: 'west_puddle',  name: '西の苔水たまり',     x: -11.4, z:  2.8, rx: 2.00, rz: 1.70, seed: 11 },
  { id: 'mid_puddle',   name: '参道脇の雨溜まり',   x:   1.6, z: -1.4, rx: 2.10, rz: 1.72, seed: 23 },
  { id: 'east_puddle',  name: '東の蓮水たまり',     x:   8.6, z:  8.2, rx: 2.05, rz: 1.68, seed: 37 },
  { id: 'south_puddle', name: '南の滲み水たまり',   x:   2.2, z: 15.6, rx: 2.10, rz: 1.58, seed: 53 },
];

const SHRINE = { x: 14.6, z: -13.6, baseY: 3.35 };
const BELLTOWER = { x: 8.8, z: -14.8, baseY: 3.35 };

// --- Deterministic math & procedural noise helpers (Cinderwatch 31-terrain.js style) ---
function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smooth(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

function h2(ix, iz, s = 0) {
  let n = Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(s, 1442695041);
  n = (n ^ (n >>> 13)) | 0;
  n = Math.imul(n, 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function vnoise(x, z, s = 0) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = h2(ix, iz, s);
  const b = h2(ix + 1, iz, s);
  const c = h2(ix, iz + 1, s);
  const d = h2(ix + 1, iz + 1, s);
  return lerp(lerp(a, b, ux), lerp(c, d, ux), uz);
}

function fbm(x, z, s = 0, oct = 3) {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let fx = x;
  let fz = z;
  for (let i = 0; i < oct; i++) {
    sum += vnoise(fx, fz, s + i * 17) * amp;
    norm += amp;
    fx *= 2.04;
    fz *= 2.04;
    amp *= 0.5;
  }
  return sum / norm;
}

// --- Sample smooth splines for single S-curve road & winding Yarimizu stream ---
function sampleCatmullSpline(pts, samplesPerSeg = 8) {
  const out = [];
  const n = pts.length;
  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(n - 1, i + 2)];
    const steps = i === n - 2 ? samplesPerSeg + 1 : samplesPerSeg;
    for (let s = 0; s < steps; s++) {
      const t = s / samplesPerSeg;
      const t2 = t * t;
      const t3 = t2 * t;
      const interp = (a, b, c, d) =>
        0.5 *
        (2 * b +
          (-a + c) * t +
          (2 * a - 5 * b + 4 * c - d) * t2 +
          (-a + 3 * b - 3 * c + d) * t3);
      const row = [interp(p0[0], p1[0], p2[0], p3[0]), interp(p0[1], p1[1], p2[1], p3[1])];
      if (p1.length > 2) row.push(interp(p0[2], p1[2], p2[2], p3[2]));
      out.push(row);
    }
  }
  return out;
}

const ROAD_SAMPLES = sampleCatmullSpline(PATH_XZ, 10);
const STREAM_SAMPLES = sampleCatmullSpline(STREAM_CONTROL, 10);

// Precompute smooth downhill water elevation along the Yarimizu stream
const STREAM_WATER_Y = new Float32Array(STREAM_SAMPLES.length);
for (let i = 0; i < STREAM_SAMPLES.length; i++) {
  const u = i / (STREAM_SAMPLES.length - 1);
  // Crisp rocky waterfall drop right near the upper spring (u < 0.14), then gentle continuous downhill gradient
  const upperDrop = 0.88 * (1 - smooth(0.0, 0.14, u));
  const gentleFlow = lerp(0.54, -0.34, u);
  STREAM_WATER_Y[i] = gentleFlow + upperDrop;
}

// Base rolling Bonkei terrain slope (奥高・手前低 + organic fBm + 3 natural scenic hills)
function rawLandY(x, z) {
  // Golden-ratio Bonkei diagonal slope: rises gently from front-bottom (-X, +Z) toward back-top (+X, -Z)
  let h =
    0.72 * smooth(16.0, -14.0, z) +
    0.50 * smooth(-16.0, 14.0, x) +
    (fbm(x * 0.068 + 2.1, z * 0.068 + 4.7, 19, 3) - 0.5) * 0.92 +
    (fbm(x * 0.17 + 7.3, z * 0.17 + 1.9, 31, 2) - 0.5) * 0.28;

  // 3 sculpted organic scenic hills (natural terraced overlooks — no square boxes!)
  for (const hill of SCENIC_HILLS) {
    const nx = (x - hill.x) / hill.rx;
    const nz = (z - hill.z) / hill.rz;
    const warp = (vnoise(x * 0.24 + hill.x, z * 0.24 + hill.z, 77) - 0.5) * 0.22;
    const r = Math.hypot(nx, nz) + warp;
    if (r < 1.35) {
      // Smooth flattened-dome knoll crest so shikigami stand comfortably on top
      const dome = smooth(1.28, 0.18, r);
      h += hill.boost * dome;
    }
  }
  return h;
}

// Compute smooth elevation along the single S-curve road
const ROAD_Y = new Float32Array(ROAD_SAMPLES.length);
{
  const raw = new Float32Array(ROAD_SAMPLES.length);
  for (let i = 0; i < ROAD_SAMPLES.length; i++) {
    const u = i / (ROAD_SAMPLES.length - 1);
    const [rx, rz] = ROAD_SAMPLES[i];
    // Gently rises from valley cave entry (0.45) down slightly toward the stream bridge (0.35), then climbs to Shrine plaza (1.42)
    const gentleClimb = lerp(0.42, 1.38, smooth(0.32, 1.0, u));
    const micro = (fbm(rx * 0.07, rz * 0.07, 19, 2) - 0.5) * 0.24;
    raw[i] = gentleClimb + micro;
  }
  // Ensure the road smoothly arches over the Yarimizu stream crossing around (-2.0, 12.4)
  for (let i = 0; i < ROAD_SAMPLES.length; i++) {
    const [rx, rz] = ROAD_SAMPLES[i];
    const dBridge = Math.hypot(rx + 2.0, rz - 12.4);
    if (dBridge < 4.5) {
      raw[i] = Math.max(raw[i], 0.18 + 0.62 * smooth(4.5, 0.0, dBridge));
    }
  }
  // 2-pass smoothing filter (exact Cinderwatch 31-terrain.js line 62 technique)
  let a = raw;
  let b = new Float32Array(ROAD_SAMPLES.length);
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < ROAD_SAMPLES.length; i++) {
      let sum = 0;
      let cnt = 0;
      for (let k = -6; k <= 6; k++) {
        sum += a[clamp(i + k, 0, ROAD_SAMPLES.length - 1)];
        cnt++;
      }
      b[i] = sum / cnt;
    }
    const tmp = a;
    a = b;
    b = tmp;
  }
  ROAD_Y.set(a);
}

// Fast distance & nearest sample queries
function queryPolyline(samples, x, z) {
  let bestD2 = Infinity;
  let bestIdx = 0;
  for (let i = 0; i < samples.length; i++) {
    const dx = samples[i][0] - x;
    const dz = samples[i][1] - z;
    const d2 = dx * dx + dz * dz;
    if (d2 < bestD2) {
      bestD2 = d2;
      bestIdx = i;
    }
  }
  return { dist: Math.sqrt(bestD2), idx: bestIdx };
}

function distToPath(x, z) {
  return queryPolyline(ROAD_SAMPLES, x, z).dist;
}

// Noise-perturbed organic puddle distance (<= 1.0 is inside water surface!)
function puddleNormDist(p, x, z) {
  const dx = (x - p.x) / p.rx;
  const dz = (z - p.z) / p.rz;
  const angNoise = 0.84 + 0.32 * vnoise(x * 0.45 + p.seed, z * 0.45 - p.seed, 61);
  return Math.hypot(dx, dz) * angNoise;
}

// Compute each puddle's natural resting water surface elevation from its surrounding rim
const PUDDLE_WATER_Y = PUDDLES.map((p) => {
  let minRim = Infinity;
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    const sx = p.x + Math.cos(a) * (p.rx + 0.9);
    const sz = p.z + Math.sin(a) * (p.rz + 0.9);
    minRim = Math.min(minRim, rawLandY(sx, sz));
  }
  return Math.min(minRim, rawLandY(p.x, p.z)) - 0.14;
});

// Unified terrain height function (continuous sculpted heightfield + carved stream + puddles + cliff strata + shrine plateau)
function computeTerrainSample(x, z) {
  let h = rawLandY(x, z);
  let wet = 0.0;
  let cliff = 0.0;
  let isRoad = 0.0;

  const strQ = queryPolyline(STREAM_SAMPLES, x, z);
  const sw = STREAM_SAMPLES[strQ.idx][2];
  const swY = STREAM_WATER_Y[strQ.idx];
  const ds = strQ.dist;

  // Soft mossy embankment & carved Yarimizu stream bed
  if (ds < sw + 2.4) {
    const bankLift = smooth(sw + 2.4, sw + 0.7, ds) * smooth(sw * 0.55, sw + 0.3, ds);
    h = Math.max(h, lerp(h, swY + 0.28, bankLift * 0.45));
    const bedCarve = smooth(sw + 0.85, sw * 0.35, ds);
    h = lerp(h, swY - 0.46, bedCarve);
    wet = Math.max(wet, smooth(sw + 1.35, sw + 0.05, ds));
  }

  // Natural rainwater puddles (shallow depressions with glistening wet mud rim)
  for (let i = 0; i < PUDDLES.length; i++) {
    const p = PUDDLES[i];
    const nd = puddleNormDist(p, x, z);
    if (nd < 1.65) {
      const py = PUDDLE_WATER_Y[i];
      const carve = smooth(1.55, 0.38, nd);
      h = lerp(h, py - 0.30, carve);
      wet = Math.max(wet, smooth(1.42, 0.85, nd));
    }
  }

  // Single S-curve road softly graded into the hillside (never carved below the stream under the bridge!)
  const roadQ = queryPolyline(ROAD_SAMPLES, x, z);
  const dr = roadQ.dist;
  const rY = ROAD_Y[roadQ.idx];
  const ROAD_HALF = 1.68;
  if (dr < ROAD_HALF + 2.4) {
    // Allow stream channel to pass cleanly underneath the wooden bridge!
    const bridgeClear = smooth(sw * 0.72, sw + 0.85, ds);
    const roadBlend = smooth(ROAD_HALF + 2.4, ROAD_HALF + 0.15, dr) * bridgeClear;
    h = lerp(h, rY, roadBlend);
    if (dr < ROAD_HALF - 0.12 && ds > sw + 0.5) {
      h -= 0.05; // Subtle worn-in foot trail groove
      isRoad = smooth(ROAD_HALF, ROAD_HALF - 0.55, dr);
    }
  }

  // NE Sacred Shrine Fortress Plateau (stone-retained upper terrace at y = 3.35)
  const dkx = Math.max(0, Math.abs(x - 13.4) - 6.8);
  const dkz = Math.max(0, z + 9.4);
  const dk = Math.hypot(dkx, dkz);
  if (dk < 2.2) {
    h = lerp(h, SHRINE.baseY, smooth(2.2, 0.25, dk));
  }

  // Back-left & NW Craggy Mountain Ridge (quantized geological cliff strata like Cinderwatch 31-terrain.js!)
  const dcl = x + BH + (fbm(z * 0.20 + 1.7, x * 0.11, 41, 2) - 0.5) * 2.4;
  let c =
    smooth(6.2, 1.4, dcl) *
    (2.9 + 2.2 * fbm(x * 0.19, z * 0.19, 43, 2) + 1.2 * smooth(4.0, -14.0, z)) *
    smooth(9.5, 2.5, z); // Taper down cleanly toward the front-left corner
  const dbr = z + BH + (fbm(x * 0.20 + 4.3, z * 0.11, 47, 2) - 0.5) * 2.2;
  const c2 =
    smooth(5.8, 1.2, dbr) *
    (2.4 + 2.1 * fbm(x * 0.18 + 5.0, z * 0.18, 51, 2)) *
    smooth(4.8, 8.2, Math.abs(x - 13.4));
  c = Math.max(c, c2) + 1.4 * smooth(11.5, 1.5, Math.hypot(x + BH, z + BH));

  // Quantize into crisp geological strata shelves
  if (c > 0.04) {
    const v = c / 1.15;
    const f = Math.floor(v);
    c = (f + smooth(0.45, 0.90, v - f)) * 1.15;
  }
  // Carve cave entrance tunnel cleanly into the West cliff face at (-16.8, -4.4)
  if (x < -12.5) {
    const caveCut = smooth(3.4, 1.7, Math.abs(z + 4.4)) * smooth(-12.5, -14.2, x);
    c *= 1 - caveCut;
  }
  // Carve subtle gorge notch for the upper Yarimizu waterfall spring at (-11.4, -15.6)
  const springCut = smooth(3.4, 1.2, Math.hypot(x + 11.4, z + 15.6));
  c *= 1 - springCut * 0.65;

  cliff = c;
  h += c;

  return { h, wet, cliff, isRoad, roadY: rY, distRoad: dr, distStream: ds, streamHalfW: sw, streamWaterY: swY };
}

// --- Public Spatial & Gameplay Queries ---
function isWaterArea(x, z) {
  // Check Yarimizu stream channel (excluding crossing on top of the wooden bridge deck!)
  const strQ = queryPolyline(STREAM_SAMPLES, x, z);
  const sw = STREAM_SAMPLES[strQ.idx][2];
  const onBridge = Math.hypot(x + 2.0, z - 12.4) < 2.25;
  if (!onBridge && strQ.dist <= sw + 0.55) return true;

  // Check all 4 natural rainwater puddles (Toad can dart across puddles & stream!)
  for (const p of PUDDLES) {
    if (puddleNormDist(p, x, z) <= 1.18) return true;
  }
  return false;
}

function getGroundY(x, z) {
  // Wooden arched bridge deck over Yarimizu stream around (-2.0, 12.4)
  const dBridge = Math.hypot(x + 2.0, z - 12.4);
  if (dBridge < 2.9 && Math.abs(z - 12.4) < 2.2) {
    const arch = 0.25 + 0.68 * smooth(2.9, 0.0, dBridge);
    return arch;
  }
  const s = computeTerrainSample(x, z);
  // If standing inside water, feet rest lightly on the water surface (Toad swims/wades!)
  if (s.distStream <= s.streamHalfW + 0.1) {
    return Math.max(s.h, s.streamWaterY + 0.02);
  }
  for (let i = 0; i < PUDDLES.length; i++) {
    if (puddleNormDist(PUDDLES[i], x, z) <= 1.05) {
      return Math.max(s.h, PUDDLE_WATER_Y[i] + 0.02);
    }
  }
  return s.h;
}

// Elevation-based High Ground detection (NO square boxes — purely natural terrain height & vantage!)
function getHighGroundAt(x, z, _pad = 0.0) {
  if (Math.abs(x) > 19.6 || Math.abs(z) > 19.6) return null;
  if (x > 6.2 && z < -8.0) return null; // Inside upper Shrine building fortress
  if (isWaterArea(x, z)) return null;
  const s = computeTerrainSample(x, z);
  if (s.distRoad < 2.25) return null; // On the sunken road itself
  if (s.cliff > 1.45) return null;    // Steep outer decorative cliff wall

  const elevGain = s.h - s.roadY;
  if (s.h >= 1.50 && elevGain >= 0.78) {
    // Pick nearest scenic hill name for atmospheric HUD feedback
    let bestHill = SCENIC_HILLS[0];
    let bestD = Infinity;
    for (const hill of SCENIC_HILLS) {
      const d = Math.hypot(x - hill.x, z - hill.z);
      if (d < bestD) {
        bestD = d;
        bestHill = hill;
      }
    }
    return {
      id: bestHill.id,
      name: bestD < 7.0 ? bestHill.name : '見晴らしの高み',
      x,
      z,
      topY: s.h,
      elevationGain: elevGain,
      natural: true,
    };
  }
  return null;
}

function isHighGround(x, z) {
  return getHighGroundAt(x, z, 0.0) !== null;
}

function describeZone(x, z) {
  const hg = getHighGroundAt(x, z, 0.0);
  if (hg) return `${hg.name}（高所+${hg.elevationGain.toFixed(1)}m：射程+35%・近接安全・満象◎）`;
  for (const p of PUDDLES) {
    if (puddleNormDist(p, x, z) <= 1.18) {
      return `${p.name}（水たまり・蝦蟇◎◎）`;
    }
  }
  if (isWaterArea(x, z)) return '神谷の遣水・渓流（水辺・蝦蟇◎◎）';
  if (x < -10.5 && z < 8.5) return '西崖の洞窟参道（大蛇待ち伏せ◎）';
  if (x >= -6.5 && x <= 11.5 && z >= 9.5 && z <= 15.2) return '南の直線参道（貫牛加速◎◎）';
  if (x > 2.5 && z < -3.5) return '本殿前・神谷関所';
  return '関所参道';
}

// Sculpted multi-layered light rig (12 balanced anchors — warm/cool contrast across the entire Bonkei diorama!):
// - #0 Primary Hero: Giant shadow-casting Golden Beacon atop the NE Watchtower (anchors upper fortress)
// - #1-#3 Secondary Hero Braziers (triangular composition: West Cave, Arched Bridge, East Torii — sculpt relief across the whole map!)
// - #4-#6 Midground Lanterns & Hill Watchfire (guide the eye along the single S-curve road & NW ridge)
// - #7-#9 Cool Mystical Counter-Lights (ethereal cyan-jade waterfall cascade, Yarimizu mid-pool, & indigo Shrine Summon Sigil!)
// - #10-#11 Shrine Eaves & Courtyard accents
const BONFIRES = [
  { x:  8.8,  z: -14.8, color: 0xff8a3a, kind: 'beacon',       intensity: 1260, distance: 80, decay: 2, mistGain: 23.0, castShadow: true },
  { x: -13.2, z:   4.6, color: 0xff8b3d, kind: 'majorBrazier', intensity: 285,  distance: 32, decay: 2, mistGain:  7.2 }, // 西崖・洞窟前大篝火
  { x:  -0.2, z:  11.4, color: 0xff9444, kind: 'majorBrazier', intensity: 315,  distance: 34, decay: 2, mistGain:  7.8 }, // 反り橋たもと・橋見大篝火
  { x:  11.2, z:   9.8, color: 0xff9a4a, kind: 'majorBrazier', intensity: 275,  distance: 32, decay: 2, mistGain:  7.0 }, // 東鳥居・関所大篝火
  { x:  -3.6, z:  -8.2, color: 0xff9040, kind: 'brazier',      intensity: 155,  distance: 24, decay: 2, mistGain:  4.4 }, // 北西の丘・見張り篝火
  { x:   5.2, z:  -2.6, color: 0xffa452, kind: 'lantern',      intensity: 145,  distance: 22, decay: 2, mistGain:  4.0 }, // 中央関所鳥居・石灯籠
  { x:  -6.4, z:  10.8, color: 0xff9c4a, kind: 'lantern',      intensity: 115,  distance: 20, decay: 2, mistGain:  3.2 }, // 南参道・橋西灯籠
  { x:  -9.8, z: -11.4, color: 0x56e4d0, kind: 'wisp',         intensity: 140,  distance: 24, decay: 2, mistGain:  5.2 }, // 冷光①：北西滝壺の霊気
  { x:  -6.4, z:   4.8, color: 0x58e6cc, kind: 'wisp',         intensity: 120,  distance: 22, decay: 2, mistGain:  4.6 }, // 冷光②：遣水中流プールの鬼火
  { x:   8.6, z:  -6.4, color: 0x72a8ff, kind: 'sigilLight',   intensity: 110,  distance: 18, decay: 2, mistGain:  3.8 }, // 冷光③：本殿前召喚陣の呪力光
  { x:  14.2, z:  -8.6, color: 0xff9644, kind: 'brazier',      intensity: 165,  distance: 24, decay: 2, mistGain:  4.6 }, // 本殿石段脇の篝火
  { x:  14.4, z: -12.4, color: 0xffb258, kind: 'shrine',       intensity: 145,  distance: 22, decay: 2, mistGain:  3.6 }, // 本殿軒先の暖光
];

class Batcher {
  constructor() {
    this.buckets = new Map();
  }
  add(geo, key, x, y, z, ry = 0, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0) {
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
      new THREE.Vector3(sx, sy, sz)
    );
    let g = geo.clone().applyMatrix4(m);
    if (g.index) g = g.toNonIndexed();
    const pos = g.attributes.position;
    const nor = g.attributes.normal;
    const uv = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      const ax = Math.abs(nor.getX(i));
      const ay = Math.abs(nor.getY(i));
      const az = Math.abs(nor.getZ(i));
      let u, v;
      if (ay >= ax && ay >= az) {
        u = pos.getX(i);
        v = pos.getZ(i);
      } else if (ax >= az) {
        u = pos.getZ(i);
        v = pos.getY(i);
      } else {
        u = pos.getX(i);
        v = pos.getY(i);
      }
      uv[i * 2] = u * 0.42;
      uv[i * 2 + 1] = v * 0.42;
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    if (!this.buckets.has(key)) this.buckets.set(key, []);
    this.buckets.get(key).push(g);
  }
  build(group, materials) {
    for (const [key, geos] of this.buckets) {
      const merged = mergeGeometries(geos, false);
      const mesh = new THREE.Mesh(merged, materials[key]);
      mesh.castShadow = !['shoji', 'waterfall', 'sealGlow', 'wispGlow', 'foam'].includes(key);
      mesh.receiveShadow = !['shoji', 'waterfall', 'sealGlow', 'wispGlow', 'foam'].includes(key);
      group.add(mesh);
      geos.forEach((g) => g.dispose());
    }
  }
}

// Build continuous, faceted, vertex-colored & wet-mapped Bonkei heightfield + 4 matching cutaway strata walls!
function buildSculptedTerrain(materials) {
  const N = 92; // 92x92 grid -> CELL = 0.496m
  const cell = (2 * BH) / N;
  const NV = N + 1;
  const VX = new Float32Array(NV * NV);
  const VY = new Float32Array(NV * NV);
  const VZ = new Float32Array(NV * NV);
  const VWET = new Float32Array(NV * NV);
  const VCLIFF = new Float32Array(NV * NV);
  const VROAD = new Float32Array(NV * NV);

  for (let j = 0; j < NV; j++) {
    for (let i = 0; i < NV; i++) {
      const o = j * NV + i;
      let x = -BH + i * cell;
      let z = -BH + j * cell;
      // Subtle Cinderwatch-style interior jitter so triangles read as hand-sculpted organic terrain
      if (i > 0 && i < N) x += (h2(i, j, 91) - 0.5) * cell * 0.36;
      if (j > 0 && j < N) z += (h2(i, j, 97) - 0.5) * cell * 0.36;
      const s = computeTerrainSample(x, z);
      VX[o] = x;
      VY[o] = s.h;
      VZ[o] = z;
      VWET[o] = s.wet;
      VCLIFF[o] = s.cliff;
      VROAD[o] = s.isRoad;
    }
  }

  // Mirefen / Bonkei linear palette helpers
  const colGrass = new THREE.Color(0x415a2d);
  const colGrassHi = new THREE.Color(0x526e38); // Sunlit mossy hilltop knolls
  const colMossDark = new THREE.Color(0x283d1f);
  const colEarth = new THREE.Color(0x6e604a);
  const colRoad = new THREE.Color(0x7d6d55);
  const colMud = new THREE.Color(0x2d2b1e);
  const colStone = new THREE.Color(0x5c6654);
  const colStoneDark = new THREE.Color(0x363f32);
  const tmpA = new THREE.Vector3();
  const tmpB = new THREE.Vector3();
  const tmpN = new THREE.Vector3();
  const tmpC = new THREE.Color();

  const triCount = N * N * 2;
  const positions = new Float32Array(triCount * 9);
  const normals = new Float32Array(triCount * 9);
  const uvs = new Float32Array(triCount * 6);
  const colors = new Float32Array(triCount * 9);
  const wets = new Float32Array(triCount * 3);

  let ptr = 0;
  let uvPtr = 0;
  let wPtr = 0;

  const pushTri = (ia, ib, ic) => {
    const ax = VX[ia], ay = VY[ia], az = VZ[ia];
    const bx = VX[ib], by = VY[ib], bz = VZ[ib];
    const cx = VX[ic], cy = VY[ic], cz = VZ[ic];

    tmpA.set(bx - ax, by - ay, bz - az);
    tmpB.set(cx - ax, cy - ay, cz - az);
    tmpN.crossVectors(tmpA, tmpB).normalize();

    const mx = (ax + bx + cx) / 3;
    const my = (ay + by + cy) / 3;
    const mz = (az + bz + cz) / 3;
    const mw = (VWET[ia] + VWET[ib] + VWET[ic]) / 3;
    const mc = Math.max(VCLIFF[ia], VCLIFF[ib], VCLIFF[ic]);
    const mr = (VROAD[ia] + VROAD[ib] + VROAD[ic]) / 3;
    const n1 = fbm(mx * 0.28 + 3.1, mz * 0.28 + 1.7, 13, 2);
    const facet = 0.90 + 0.20 * h2(Math.floor(mx * 2.5 + 99), Math.floor(mz * 2.5 + 99), 5);

    if (mc > 0.45 || tmpN.y < 0.78) {
      // Craggy layered cliff stone with moss growing on flatter rock shelves
      tmpC.copy(colStoneDark).lerp(colStone, 0.2 + 0.8 * n1);
      if (tmpN.y > 0.88 && n1 > 0.46) tmpC.lerp(colMossDark, 0.45);
    } else if (mr > 0.22) {
      // Warm packed earth single S-curve road
      tmpC.copy(colEarth).lerp(colRoad, mr * 0.85);
      if (mw > 0.15) tmpC.lerp(colMud, mw * 0.55);
    } else if (mw > 0.25) {
      // Glistening wet muddy stream bank & rainwater puddle margins
      tmpC.copy(colMossDark).lerp(colMud, smooth(0.25, 0.82, mw));
    } else {
      // Organic Mirefen moss blending to brighter sunlit moss on natural high-ground knolls!
      tmpC.copy(colMossDark).lerp(colGrass, smooth(0.32, 0.68, n1));
      const hillTint = smooth(1.35, 2.25, my);
      tmpC.lerp(colGrassHi, hillTint * 0.62);
      // Warm dirt edge softening next to road
      const nearR = smooth(3.3, 1.5, distToPath(mx, mz));
      tmpC.lerp(colEarth, nearR * 0.42);
    }
    tmpC.multiplyScalar(facet);

    // 3 vertices (flat-shaded per triangle for handcrafted miniature clay/moss beauty!)
    const ids = [ia, ib, ic];
    for (let k = 0; k < 3; k++) {
      const idx = ids[k];
      const vx = VX[idx], vy = VY[idx], vz = VZ[idx];
      positions[ptr] = vx;
      positions[ptr + 1] = vy;
      positions[ptr + 2] = vz;
      normals[ptr] = tmpN.x;
      normals[ptr + 1] = tmpN.y;
      normals[ptr + 2] = tmpN.z;
      colors[ptr] = tmpC.r;
      colors[ptr + 1] = tmpC.g;
      colors[ptr + 2] = tmpC.b;
      ptr += 3;

      uvs[uvPtr] = vx * 0.34;
      uvs[uvPtr + 1] = vz * 0.34;
      uvPtr += 2;

      wets[wPtr++] = VWET[idx];
    }
  };

  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const a = j * NV + i;
      const b = a + 1;
      const c = a + NV + 1;
      const d = a + NV;
      // Alternating diagonal triangulation eliminates grid striping
      if ((i + j) & 1) {
        pushTri(a, d, c);
        pushTri(a, c, b);
      } else {
        pushTri(a, d, b);
        pushTri(b, d, c);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setAttribute('aWet', new THREE.BufferAttribute(wets, 1));

  const terrainMesh = new THREE.Mesh(geo, materials.terrain);
  terrainMesh.receiveShadow = true;
  terrainMesh.castShadow = true;

  // --- 4 Airtight Geological Cutaway Skirt Walls matching the exact perimeter contour down to y = -4.2 ---
  const skirtGroup = new THREE.Group();
  skirtGroup.add(terrainMesh);

  const strataBands = [
    { yTop: 9.0,  yBot: -0.35, color: new THREE.Color(0x3a3b29) }, // Topsoil / root humus
    { yTop: -0.35, yBot: -1.25, color: new THREE.Color(0x5b5a42) }, // Sandstone band
    { yTop: -1.25, yBot: -2.25, color: new THREE.Color(0x2d3428) }, // Dark slate shale
    { yTop: -2.25, yBot: -3.25, color: new THREE.Color(0x4b4232) }, // Clay bedrock
    { yTop: -3.25, yBot: -4.25, color: new THREE.Color(0x1c2119) }, // Deep basalt base
  ];

  const sPos = [];
  const sNor = [];
  const sUv = [];
  const sCol = [];

  const addSkirtQuad = (ax, ay, az, bx, by, bz, nx, nz, col, distAlong) => {
    // 2 triangles facing outward (nx, 0, nz)
    const addV = (x, y, z, u, v, shade) => {
      sPos.push(x, y, z);
      sNor.push(nx, 0, nz);
      sUv.push(u * 0.35, v * 0.35);
      sCol.push(col.r * shade, col.g * shade, col.b * shade);
    };
    const topA = ay[0], botA = ay[1];
    const topB = by[0], botB = by[1];
    const shade = 0.88 + 0.20 * h2(Math.round(distAlong * 2), Math.round(botA * 4), 17);
    addV(ax, topA, az, distAlong, topA, shade);
    addV(ax, botA, az, distAlong, botA, shade * 0.92);
    addV(bx, botB, bz, distAlong + cell, botB, shade * 0.92);

    addV(ax, topA, az, distAlong, topA, shade);
    addV(bx, botB, bz, distAlong + cell, botB, shade * 0.92);
    addV(bx, topB, bz, distAlong + cell, topB, shade);
  };

  // Helper to emit one perimeter edge
  const emitSide = (getIdx, nx, nz) => {
    for (let k = 0; k < N; k++) {
      const ia = getIdx(k);
      const ib = getIdx(k + 1);
      const ax = VX[ia], az = VZ[ia], ha = VY[ia];
      const bx = VX[ib], bz = VZ[ib], hb = VY[ib];
      const dAlong = k * cell;
      for (const band of strataBands) {
        const ta = Math.min(ha, band.yTop);
        const tb = Math.min(hb, band.yTop);
        const ba = Math.min(ha, band.yBot);
        const bb = Math.min(hb, band.yBot);
        if (Math.max(ta - ba, tb - bb) <= 0.005) continue;
        addSkirtQuad(ax, [ta, ba], az, bx, [tb, bb], bz, nx, nz, band.color, dAlong);
      }
    }
  };

  // Front (+Z), Right (+X), Back (-Z), Left (-X) with outward winding
  emitSide((k) => N * NV + k, 0, 1);                  // +Z face (left -> right)
  emitSide((k) => (N - k) * NV + N, 1, 0);            // +X face (front -> back)
  emitSide((k) => N - k, 0, -1);                      // -Z face (right -> left)
  emitSide((k) => k * NV, -1, 0);                     // -X face (back -> front)

  const skirtGeo = new THREE.BufferGeometry();
  skirtGeo.setAttribute('position', new THREE.Float32BufferAttribute(sPos, 3));
  skirtGeo.setAttribute('normal', new THREE.Float32BufferAttribute(sNor, 3));
  skirtGeo.setAttribute('uv', new THREE.Float32BufferAttribute(sUv, 2));
  skirtGeo.setAttribute('color', new THREE.Float32BufferAttribute(sCol, 3));
  const skirtMesh = new THREE.Mesh(skirtGeo, materials.strata);
  skirtMesh.receiveShadow = true;
  skirtMesh.castShadow = true;
  skirtGroup.add(skirtMesh);

  // Dark underside cap so floating diorama never looks hollow
  const bottomCap = new THREE.Mesh(new THREE.PlaneGeometry(BH * 2, BH * 2), materials.caveDark);
  bottomCap.rotation.x = Math.PI / 2;
  bottomCap.position.y = -4.25;
  skirtGroup.add(bottomCap);

  return skirtGroup;
}

// Build continuous downhill flowing ribbon for the Yarimizu stream + front-edge delicate waterfall + 4 mirror puddles!
function buildWaterFeatures(materials) {
  const waterGroup = new THREE.Group();

  // 1) Winding Yarimizu stream ribbon following exact downhill STREAM_WATER_Y
  const sPos = [];
  const sNor = [];
  const sUv = [];
  const sIdx = [];
  const n = STREAM_SAMPLES.length;

  for (let i = 0; i < n; i++) {
    const [x, z, hw] = STREAM_SAMPLES[i];
    const y = STREAM_WATER_Y[i];
    const prev = STREAM_SAMPLES[Math.max(0, i - 1)];
    const next = STREAM_SAMPLES[Math.min(n - 1, i + 1)];
    const tx = next[0] - prev[0];
    const tz = next[1] - prev[1];
    const len = Math.hypot(tx, tz) || 1;
    // Left/right bank perpendicular
    const px = -tz / len;
    const pz = tx / len;
    const w = hw + 0.42; // Slightly tuck under carved mossy banks so zero gap appears

    sPos.push(x - px * w, y, z - pz * w);
    sPos.push(x + px * w, y, z + pz * w);
    sNor.push(0, 1, 0, 0, 1, 0);
    sUv.push(0, i / (n - 1), 1, i / (n - 1));

    if (i < n - 1) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      sIdx.push(a, c, b, b, c, d);
    }
  }

  const streamGeo = new THREE.BufferGeometry();
  streamGeo.setAttribute('position', new THREE.Float32BufferAttribute(sPos, 3));
  streamGeo.setAttribute('normal', new THREE.Float32BufferAttribute(sNor, 3));
  streamGeo.setAttribute('uv', new THREE.Float32BufferAttribute(sUv, 2));
  streamGeo.setIndex(sIdx);
  const streamMesh = new THREE.Mesh(streamGeo, materials.waterStream);
  streamMesh.renderOrder = 1;
  waterGroup.add(streamMesh);

  // 2) Delicate front-cutaway waterfall spilling off the diorama slab at (-2.6, 22.8) (Cinderwatch MAT.fall wisps!)
  const endY = STREAM_WATER_Y[n - 1];
  const fallH = endY + 4.85;
  const frontFall = new THREE.Mesh(new THREE.PlaneGeometry(2.15, fallH, 4, 8), materials.waterfall);
  frontFall.position.set(-2.6, endY - fallH * 0.5 + 0.06, BH + 0.08);
  frontFall.renderOrder = 3;
  waterGroup.add(frontFall);

  // Upper rocky cascade sheet where the Yarimizu springs out of the NW cliff (-11.4, -15.6 -> -10.2, -11.4)
  const upperFall = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 3.2, 4, 6), materials.waterfall);
  upperFall.position.set(-10.85, 1.45, -13.6);
  upperFall.rotation.x = -0.62;
  upperFall.rotation.y = 0.25;
  upperFall.renderOrder = 3;
  waterGroup.add(upperFall);

  // 3) 4 Glassy Mirror-Still Rainwater Puddles (organic noise-shaped discs tucked into natural hollows!)
  for (let i = 0; i < PUDDLES.length; i++) {
    const p = PUDDLES[i];
    const py = PUDDLE_WATER_Y[i];
    const segs = 28;
    const pPos = [0, 0, 0];
    const pNor = [0, 1, 0];
    const pUv = [0.5, 0.5];
    const pIdx = [];

    for (let k = 0; k <= segs; k++) {
      const a = (k / segs) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const wx = p.x + ca * p.rx * 1.15;
      const wz = p.z + sa * p.rz * 1.15;
      const jitter = 0.86 + 0.28 * vnoise(wx * 0.45 + p.seed, wz * 0.45 - p.seed, 61);
      const lx = (ca * p.rx * 1.18) / jitter;
      const lz = (sa * p.rz * 1.18) / jitter;
      pPos.push(lx, 0, lz);
      pNor.push(0, 1, 0);
      pUv.push(0.5 + ca * 0.5, 0.5 + sa * 0.5);
      if (k > 0) pIdx.push(0, k + 1, k);
    }

    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.Float32BufferAttribute(pPos, 3));
    pGeo.setAttribute('normal', new THREE.Float32BufferAttribute(pNor, 3));
    pGeo.setAttribute('uv', new THREE.Float32BufferAttribute(pUv, 2));
    pGeo.setIndex(pIdx);
    const pMesh = new THREE.Mesh(pGeo, materials.waterPuddle);
    pMesh.position.set(p.x, py, p.z);
    pMesh.renderOrder = 1;
    waterGroup.add(pMesh);
  }

  return waterGroup;
}

export function createShrineDiorama() {
  const group = new THREE.Group();
  const rand = mulberry(20261212);

  const tex = (kind, color, rough = 0.86, bumpScale = 1.8, shaderOpts = {}, extra = {}) => {
    const t = proceduralTextures(kind);
    return texturedMaterial(
      {
        color,
        map: t.map,
        bumpMap: t.bump,
        bumpScale,
        roughness: rough,
        metalness: 0.04,
        ...extra,
      },
      shaderOpts
    );
  };

  const shojiTex = proceduralTextures('shoji');
  const materials = {
    // Vertex-colored + wet-mapped continuous sculpted terrain (Cinderwatch Mirefen moss/mud/stone!)
    terrain: tex('moss', 0xffffff, 0.93, 2.4, { wet: 0.14, vertexWet: true }, { vertexColors: true }),
    strata: tex('stone', 0xffffff, 0.95, 2.7, {}, { vertexColors: true }),
    cobble: tex('cobble', 0x867e72, 0.80, 3.0, { wet: 0.42, rim: 0.08 }),
    ishigaki: tex('ishigaki', 0x5c6858, 0.88, 3.4, { wet: 0.25, rim: 0.12 }),
    rockLight: tex('stone', 0x66705a, 0.90, 3.3, { rim: 0.14 }),
    rockDark: tex('stone', 0x394335, 0.94, 3.5, { rim: 0.10 }),
    caveDark: new THREE.MeshStandardMaterial({ color: 0x070a0b, roughness: 0.98 }),
    stone: tex('stone', 0x787d72, 0.86, 2.5, { wet: 0.28, rim: 0.12 }),
    sealGlow: new THREE.MeshStandardMaterial({
      color: 0xd4a45a,
      emissive: 0xc26e24,
      emissiveIntensity: 0.82,
      roughness: 0.35,
    }),
    wispGlow: new THREE.MeshStandardMaterial({
      color: 0x8ef2ff,
      emissive: 0x45c8d8,
      emissiveIntensity: 1.45,
      roughness: 0.25,
    }),
    ofuda: new THREE.MeshStandardMaterial({
      color: 0xe4dcc6,
      emissive: 0x352e20,
      emissiveIntensity: 0.18,
      roughness: 0.85,
    }),
    foam: new THREE.MeshStandardMaterial({
      color: 0xb8d4d0,
      emissive: 0x2c5658,
      emissiveIntensity: 0.22,
      roughness: 0.44,
      transparent: true,
      opacity: 0.56,
    }),
    torii: tex('wood', 0xa8382a, 0.64, 1.3, { rim: 0.14 }),
    wood: tex('wood', 0x6c4f35, 0.86, 1.8, { rim: 0.08 }),
    woodDark: tex('wood', 0x3d2c1e, 0.90, 1.6, { rim: 0.06 }),
    roof: tex('roof', 0x36404a, 0.68, 2.8, { wet: 0.30, rim: 0.20 }),
    iron: new THREE.MeshStandardMaterial({ color: 0x2e3238, roughness: 0.55, metalness: 0.65 }),
    gold: new THREE.MeshStandardMaterial({ color: 0xdaa63e, roughness: 0.30, metalness: 0.76 }),
    plaster: tex('stone', 0xcac2ae, 0.90, 1.1, { rim: 0.08 }),
    foliageDark: tex('moss', 0x243b20, 0.92, 1.8, { wind: 0.08, rim: 0.14 }),
    foliageMid: tex('moss', 0x37542a, 0.90, 1.8, { wind: 0.09, rim: 0.16 }),
    foliageLight: tex('moss', 0x4f6d34, 0.88, 1.8, { wind: 0.10, rim: 0.18 }),
    bamboo: tex('wood', 0x486d3c, 0.74, 1.2, { wind: 0.12, rim: 0.14 }),
    trunk: tex('wood', 0x362a20, 0.94, 1.5, { wind: 0.02 }),
    waterStream: createNightWaterMaterial(false),
    waterPuddle: createNightWaterMaterial(true),
    waterfall: createWaterfallMaterial(),
    shoji: texturedMaterial(
      {
        color: 0xffdca4,
        map: shojiTex.map,
        emissive: new THREE.Color(0xff9434),
        emissiveMap: shojiTex.map,
        emissiveIntensity: 2.4,
        roughness: 0.45,
        toneMapped: false,
      },
      { shojiBreath: 1.0 }
    ),
  };

  // 1) Continuous sculpted Bonkei heightfield + airtight geological cutaway slab + water features
  group.add(buildSculptedTerrain(materials));
  group.add(buildWaterFeatures(materials));

  const box = new THREE.BoxGeometry(1, 1, 1);
  const cyl8 = new THREE.CylinderGeometry(1, 1, 1, 8);
  const cyl6 = new THREE.CylinderGeometry(1, 1, 1, 6);
  const cone6 = new THREE.ConeGeometry(1, 1, 6);
  const cone4 = new THREE.ConeGeometry(1, 1, 4);
  const rock = new THREE.DodecahedronGeometry(1, 0);
  const puff = new THREE.IcosahedronGeometry(1, 1);

  const B = new Batcher();

  // =========================================================================
  // 2) IWAGUMI (石組) ROCK TRIADS & SCENIC HILL VANTAGE ACCENTS
  //    (Oyaishi 親石 + Fukuishi 副石 + Soeishi 添石 — consistent geological grain!)
  // =========================================================================
  const addIwagumiTriad = (x, z, scale = 1.0, yaw = 0.35) => {
    const by = computeTerrainSample(x, z).h;
    // Oyaishi (primary leaning boulder)
    B.add(rock, 'rockLight', x, by + 0.42 * scale, z, yaw, 1.15 * scale, 0.95 * scale, 0.85 * scale, 0.16, -0.22);
    // Fukuishi (secondary counterweight stone)
    const fx = x + Math.cos(yaw + 0.9) * 1.15 * scale;
    const fz = z + Math.sin(yaw + 0.9) * 1.15 * scale;
    const fy = computeTerrainSample(fx, fz).h;
    B.add(rock, 'rockDark', fx, fy + 0.24 * scale, fz, yaw + 0.4, 0.78 * scale, 0.58 * scale, 0.68 * scale, -0.1, 0.14);
    // Soeishi (low nestled accent stone)
    const sx = x + Math.cos(yaw - 1.2) * 0.95 * scale;
    const sz = z + Math.sin(yaw - 1.2) * 0.95 * scale;
    const sy = computeTerrainSample(sx, sz).h;
    B.add(rock, 'rockLight', sx, sy + 0.14 * scale, sz, yaw - 0.3, 0.54 * scale, 0.36 * scale, 0.48 * scale);
  };

  // Frame the NW waterfall spring with classic Taki-gumi (滝組) waterfall stones!
  addIwagumiTriad(-12.8, -14.6, 1.75, 0.4);
  addIwagumiTriad(-8.8,  -15.2, 1.45, 0.5);
  addIwagumiTriad(-12.2, -10.8, 1.15, 0.35);

  // Subtle Iwagumi stone clusters on the back shoulders of our 3 natural hills (reads as natural vantage overlooks!)
  addIwagumiTriad(1.8,  3.2, 1.05, 0.32); // Central mossy terrace shoulder
  addIwagumiTriad(-4.4, -7.8, 1.15, 0.28); // NW rocky knoll shoulder
  addIwagumiTriad(18.2, 1.8, 1.10, 0.40); // East bamboo ridge shoulder

  // Small natural stepping stones & moss pebbles tucked beside the 4 rainwater puddles & stream banks!
  for (const p of PUDDLES) {
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 + p.seed * 0.3;
      const px = p.x + Math.cos(a) * (p.rx * 0.96);
      const pz = p.z + Math.sin(a) * (p.rz * 0.96);
      const py = computeTerrainSample(px, pz).h;
      const r = 0.24 + rand() * 0.26;
      B.add(rock, k % 2 === 0 ? 'rockDark' : 'rockLight', px, py + r * 0.28, pz, rand() * 3, r * 1.25, r * 0.62, r);
    }
  }
  // Stream shoreline mossy stones + waterfall mist foam puffs
  for (let i = 2; i < STREAM_SAMPLES.length - 1; i += 4) {
    const [sx, sz, hw] = STREAM_SAMPLES[i];
    const side = (i & 4) ? 1 : -1;
    const rx = sx + side * (hw + 0.55);
    const rz = sz + (rand() - 0.5) * 0.4;
    if (distToPath(rx, rz) < 2.2) continue;
    const ry = computeTerrainSample(rx, rz).h;
    const r = 0.32 + rand() * 0.35;
    B.add(rock, rand() > 0.45 ? 'rockDark' : 'rockLight', rx, ry + r * 0.3, rz, rand() * 3, r * 1.2, r * 0.65, r);
  }
  // Foam puffs at upper plunge pool & front waterfall spill
  for (let i = 0; i < 6; i++) {
    B.add(puff, 'foam', -10.2 + (rand() - 0.5) * 1.6, STREAM_WATER_Y[10] + 0.04, -11.4 + (rand() - 0.5) * 1.1, rand() * 3, 0.55, 0.14, 0.45);
  }
  B.add(puff, 'foam', -2.6, STREAM_WATER_Y[STREAM_SAMPLES.length - 1] + 0.05, BH - 0.2, 0.4, 0.72, 0.14, 0.4);

  // =========================================================================
  // 3) SINGLE S-CURVE ROAD DETAILS (Stepping cobbles, West Cave Mouth, Arched Wooden Bridge, Torii Gates)
  // =========================================================================
  // Natural scattered paving stones along the S-curve trail (keeps organic Bonkei texture without blocky strips)
  for (let i = 2; i < ROAD_SAMPLES.length - 2; i += 2) {
    const [rx, rz] = ROAD_SAMPLES[i];
    if (Math.hypot(rx + 2.0, rz - 12.4) < 3.0) continue; // Skip under bridge
    const ry = getGroundY(rx, rz);
    const offX = (rand() - 0.5) * 1.45;
    const offZ = (rand() - 0.5) * 1.45;
    B.add(box, 'cobble', rx + offX, ry + 0.02, rz + offZ, rand() * 0.9, 0.72 + rand() * 0.45, 0.06, 0.54 + rand() * 0.35);
  }

  // West Cliff Cave Entrance (Cursed Spirit Spawn Tunnel at (-16.8, -4.4))
  {
    const cx = -17.4;
    const cz = -4.4;
    const cy = getGroundY(cx, cz);
    B.add(box, 'caveDark', cx - 1.1, cy + 1.05, cz, 0.18, 2.2, 2.2, 2.7);
    B.add(rock, 'rockDark', cx - 0.3, cy + 2.45, cz, 0.3, 2.1, 1.35, 2.6);
    B.add(rock, 'rockLight', cx + 0.3, cy + 1.45, cz - 1.85, 0.2, 1.45, 1.7, 1.25);
    B.add(rock, 'rockDark', cx + 0.4, cy + 1.4, cz + 1.85, -0.3, 1.5, 1.65, 1.35);
    // Paper ofuda talismans fluttering on the cave lintel
    for (let t = 0; t < 4; t++) {
      B.add(box, 'ofuda', cx + 1.05, cy + 1.6 + (t % 2) * 0.42, cz - 1.1 + t * 0.72, 0.2, 0.05, 0.44, 0.22, 0, 0.14);
    }
  }

  // Arched Wooden Bridge spanning the Yarimizu stream at (-2.0, 12.4)
  {
    const bx = -2.0;
    const bz = 12.4;
    const span = 5.6;
    const planks = 12;
    for (let i = 0; i < planks; i++) {
      const t = i / (planks - 1) - 0.5;
      const px = bx + t * span;
      const py = 0.26 + 0.68 * Math.cos(t * Math.PI);
      const slope = -Math.sin(t * Math.PI) * 0.34;
      B.add(box, 'wood', px, py, bz, 0, 0.46, 0.14, 3.3, 0, slope);
      if (i === 1 || i === 5 || i === 6 || i === 10) {
        B.add(box, 'woodDark', px, py - 0.65, bz - 1.4, 0, 0.16, 1.35, 0.16);
        B.add(box, 'woodDark', px, py - 0.65, bz + 1.4, 0, 0.16, 1.35, 0.16);
      }
      if (i === 0 || i === 4 || i === 7 || i === 11) {
        B.add(box, 'torii', px, py + 0.52, bz - 1.56, 0, 0.13, 0.96, 0.13);
        B.add(box, 'torii', px, py + 0.52, bz + 1.56, 0, 0.13, 0.96, 0.13);
        B.add(box, 'gold', px, py + 1.02, bz - 1.56, 0, 0.16, 0.10, 0.16);
        B.add(box, 'gold', px, py + 1.02, bz + 1.56, 0, 0.16, 0.10, 0.16);
      }
    }
    // Arched vermilion handrails
    for (const side of [-1.56, 1.56]) {
      B.add(box, 'torii', bx - 1.4, 1.24, bz + side, 0, 2.95, 0.11, 0.12, 0, 0.22);
      B.add(box, 'torii', bx + 1.4, 1.24, bz + side, 0, 2.95, 0.11, 0.12, 0, -0.22);
    }
  }

  // Vermilion Torii Gates along the single S-curve approach
  const addTorii = (x, z, scale = 1.0, ry = 0) => {
    const by = getGroundY(x, z);
    const cos = Math.cos(ry);
    const sin = Math.sin(ry);
    const pt = (lx, lz) => [x + lx * cos - lz * sin, z + lx * sin + lz * cos];
    const [p1x, p1z] = pt(0, -1.75 * scale);
    const [p2x, p2z] = pt(0, 1.75 * scale);
    B.add(cyl8, 'stone', p1x, by + 0.24 * scale, p1z, 0, 0.28 * scale, 0.52 * scale, 0.28 * scale);
    B.add(cyl8, 'stone', p2x, by + 0.24 * scale, p2z, 0, 0.28 * scale, 0.52 * scale, 0.28 * scale);
    B.add(cyl8, 'torii', p1x, by + 2.05 * scale, p1z, 0, 0.16 * scale, 3.65 * scale, 0.16 * scale);
    B.add(cyl8, 'torii', p2x, by + 2.05 * scale, p2z, 0, 0.16 * scale, 3.65 * scale, 0.16 * scale);
    B.add(box, 'torii', x, by + 3.25 * scale, z, ry, 0.2 * scale, 0.22 * scale, 4.35 * scale);
    B.add(box, 'torii', x, by + 3.84 * scale, z, ry, 0.34 * scale, 0.26 * scale, 5.1 * scale);
    B.add(box, 'woodDark', x, by + 4.02 * scale, z, ry, 0.38 * scale, 0.11 * scale, 5.25 * scale);
    B.add(box, 'gold', x, by + 3.55 * scale, z, ry, 0.22 * scale, 0.45 * scale, 0.34 * scale);
  };

  addTorii(11.6, 10.6, 1.02, Math.PI / 2 - 0.15); // 東鳥居（直線参道の出口）
  addTorii(4.8,  -2.2, 1.12, 0.15);              // 中央関所・大鳥居（🦉 鵺専用の止まり木！）
  addTorii(11.8, -9.2, 0.96, Math.PI / 2);       // 本殿石段上の鳥居

  // =========================================================================
  // 3b) 3つの特徴ある召喚小社（水神の小社・苔丘の石舞台・竹林の守護社）＆ 蓮の水たまり造景
  // =========================================================================
  // 壱・水神の小社 (-6.6, 9.8)：遣水沿いの苔むした石の祠＋双石灯籠
  {
    const x = -6.6, z = 9.8;
    const by = getGroundY(x, z);
    const sx = x - 0.25, sz = z - 1.35; // 祠本体は陣の奥側に据え、手前に3体の式神が立てる空間を確保
    const sby = getGroundY(sx, sz);
    B.add(box, 'ishigaki', sx, sby + 0.22, sz, 0.22, 2.05, 0.5, 1.65);
    B.add(box, 'cobble',   sx, sby + 0.49, sz, 0.22, 1.85, 0.1, 1.48);
    B.add(box, 'woodDark', sx, sby + 1.02, sz, 0.22, 1.32, 0.98, 1.05);
    B.add(box, 'shoji',    sx + 0.12, sby + 1.02, sz + 0.52, 0.22, 0.72, 0.56, 0.08);
    B.add(box, 'roof',     sx, sby + 1.62, sz, 0.22, 2.05, 0.22, 1.65);
    B.add(box, 'roof',     sx, sby + 1.92, sz, 0.22, 1.48, 0.42, 1.12);
    B.add(box, 'gold',     sx, sby + 2.18, sz, 0.22, 1.56, 0.09, 0.14);
    // 手前に小さな賽銭箱＆両脇の石灯籠
    B.add(box, 'wood', sx + 0.18, sby + 0.66, sz + 0.72, 0.22, 0.56, 0.34, 0.34);
    for (const side of [-1.28, 1.28]) {
      const lx = sx + side * 0.96, lz = sz + 0.45 - side * 0.22;
      const ly = getGroundY(lx, lz);
      B.add(cyl6, 'stone', lx, ly + 0.45, lz, 0, 0.16, 0.9, 0.16);
      B.add(box, 'shoji',  lx, ly + 0.96, lz, 0, 0.28, 0.26, 0.28);
      B.add(cone4, 'roof', lx, ly + 1.24, lz, Math.PI / 4, 0.48, 0.28, 0.48);
    }
  }

  // 弐・苔丘の石舞台 (3.8, 5.2)：高台頂の石組舞台＋四隅の朱柱と注連縄風紙垂＋奥の石祠
  {
    const x = 3.8, z = 5.2;
    const by = getGroundY(x, z);
    B.add(cyl8, 'ishigaki', x, by - 0.18, z, Math.PI / 8, 2.55, 0.48, 2.55);
    B.add(cyl8, 'cobble',   x, by + 0.07, z, Math.PI / 8, 2.38, 0.09, 2.38);
    // 四隅の朱塗りの結界柱（紙垂つき）
    for (const [px, pz] of [[-1.7, -1.35], [1.7, -1.35], [-1.75, 1.45], [1.75, 1.45]]) {
      const py = getGroundY(x + px, z + pz);
      B.add(cyl6, 'torii', x + px, py + 0.68, z + pz, 0, 0.1, 1.38, 0.1);
      B.add(box, 'gold',   x + px, py + 1.38, z + pz, 0, 0.16, 0.1, 0.16);
      B.add(box, 'ofuda',  x + px, py + 0.98, z + pz + 0.12, 0, 0.14, 0.28, 0.04);
    }
    // 奥側に小さな苔石の社（眺望を妨げない低めの石祠）
    const ax = x, az = z - 1.55;
    const ay = getGroundY(ax, az);
    B.add(box, 'stone', ax, ay + 0.35, az, 0, 1.15, 0.68, 0.78);
    B.add(box, 'shoji', ax, ay + 0.68, az + 0.36, 0, 0.56, 0.4, 0.08);
    B.add(box, 'roof',  ax, ay + 0.92, az, 0, 1.58, 0.2, 1.15);
    B.add(box, 'gold',  ax, ay + 1.08, az, 0, 1.12, 0.08, 0.12);
  }

  // 参・竹林の守護社 (10.4, 1.4)：東参道を守る朱塗り二層屋根の守護小社＋石段
  {
    const x = 10.4, z = 1.4;
    const sx = x + 1.35, sz = z - 0.85; // 東奥側に守護社を配置し、手前の参道脇に式神3体の陣
    const sby = getGroundY(sx, sz);
    const ry = -Math.PI / 4;
    B.add(box, 'ishigaki', sx, sby + 0.28, sz, ry, 2.25, 0.58, 1.85);
    B.add(box, 'wood',     sx, sby + 0.62, sz, ry, 2.05, 0.14, 1.68);
    B.add(box, 'torii',    sx, sby + 1.18, sz, ry, 1.45, 1.05, 1.15);
    B.add(box, 'shoji',    sx - 0.42, sby + 1.18, sz + 0.42, ry, 0.78, 0.64, 0.1);
    B.add(box, 'roof',     sx, sby + 1.82, sz, ry, 2.38, 0.24, 1.92);
    B.add(box, 'roof',     sx, sby + 2.18, sz, ry, 1.65, 0.44, 1.28);
    B.add(box, 'gold',     sx, sby + 2.46, sz, ry, 1.72, 0.1, 0.14);
    // 手前に小鳥居風の門柱
    B.add(cyl6, 'torii', sx - 1.1, sby + 0.78, sz + 0.35, 0, 0.09, 1.45, 0.09);
    B.add(cyl6, 'torii', sx - 0.2, sby + 0.78, sz + 1.25, 0, 0.09, 1.45, 0.09);
    B.add(box, 'torii',  sx - 0.65, sby + 1.46, sz + 0.8, ry, 0.14, 0.14, 1.62);
  }

  // 水・蓮の水たまり (8.6, 8.2)：🐸蝦蟇専用スポットの苔石＆蓮の葉アクセント
  {
    const px = 8.6, pz = 8.2;
    const py = getGroundY(px, pz);
    for (const [ox, oz, sc] of [[-1.55, -0.85, 0.62], [1.45, -0.75, 0.54], [1.25, 1.15, 0.48], [-1.35, 1.05, 0.44]]) {
      const ry = getGroundY(px + ox, pz + oz);
      B.add(rock, 'rockDark', px + ox, ry + 0.22 * sc, pz + oz, ox * 1.3, 0.9 * sc, 0.58 * sc, 0.8 * sc);
    }
    // 水面に浮かぶ蓮の葉3枚＋淡い霊蓮花
    const padMat = new THREE.MeshStandardMaterial({ color: 0x2d7d4f, roughness: 0.55 });
    const lotusMat = new THREE.MeshStandardMaterial({
      color: 0xffcce6,
      emissive: 0x70ffd8,
      emissiveIntensity: 1.45,
      roughness: 0.3,
      toneMapped: false,
    });
    for (const [lx, lz, r] of [[-0.68, -0.45, 0.46], [0.72, -0.32, 0.42], [0.15, 0.68, 0.38]]) {
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.05, 12), padMat);
      pad.position.set(px + lx, py + 0.06, pz + lz);
      group.add(pad);
    }
    const blossom = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), lotusMat);
    blossom.position.set(px - 0.68, py + 0.2, pz - 0.45);
    blossom.scale.set(1.1, 0.65, 1.1);
    group.add(blossom);
  }

  // Subtle roadside timber palisade fences with paper ofuda along the S-curve bend
  const addFence = (x0, z0, x1, z1, count) => {
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      const fx = lerp(x0, x1, t);
      const fz = lerp(z0, z1, t);
      const fy = computeTerrainSample(fx, fz).h;
      B.add(cyl6, 'woodDark', fx, fy + 0.55, fz, 0, 0.08, 1.15, 0.08);
      if (i < count) {
        const nx = lerp(x0, x1, (i + 1) / count);
        const nz = lerp(z0, z1, (i + 1) / count);
        const mx = (fx + nx) * 0.5;
        const mz = (fz + nz) * 0.5;
        const my = computeTerrainSample(mx, mz).h;
        const segLen = Math.hypot(nx - fx, nz - fz);
        const ang = Math.atan2(nx - fx, nz - fz);
        B.add(box, 'wood', mx, my + 0.72, mz, ang, 0.07, 0.1, segLen);
        B.add(box, 'wood', mx, my + 0.34, mz, ang, 0.07, 0.1, segLen);
        if (i % 2 === 0) {
          B.add(box, 'ofuda', mx, my + 0.58, mz + 0.06, ang, 0.04, 0.34, 0.18);
        }
      }
    }
  };
  addFence(0.8, 14.8, 10.2, 14.6, 7);
  addFence(-14.6, 8.8, -10.8, 13.4, 4);

  // =========================================================================
  // 4) NE SACRED SHRINE FORTRESS + GIANT BEACON WATCHTOWER (Cinderwatch Focal Point!)
  // =========================================================================
  {
    const sx = SHRINE.x;
    const sz = SHRINE.z;
    const baseY = SHRINE.baseY;

    // Retaining stone fortress bastion seamlessly embedded into the sloped NE hillside
    B.add(box, 'ishigaki', 13.4, baseY * 0.5 - 0.15, -13.8, 0, 14.2, baseY + 0.3, 10.4);
    B.add(box, 'cobble',   13.4, baseY + 0.06, -13.8, 0, 13.9, 0.14, 10.1);
    B.add(box, 'ishigaki', 9.8,  0.72, -7.2, 0, 12.2, 1.55, 4.4);
    B.add(box, 'cobble',   9.8,  1.52, -7.2, 0, 11.9, 0.12, 4.1);

    // Broad Stone Stairs rising from Courtyard (y=1.52) to Shrine Plateau (y=3.35)
    for (let i = 0; i < 8; i++) {
      const t = i / 7;
      B.add(box, 'cobble', 11.8, lerp(1.56, baseY + 0.02, t), lerp(-7.0, -9.2, t), 0, 3.2, 0.24, 0.44);
    }
    B.add(box, 'ishigaki', 10.0, 2.38, -8.1, 0, 0.46, 1.85, 2.8);
    B.add(box, 'ishigaki', 13.6, 2.38, -8.1, 0, 0.46, 1.85, 2.8);

    // Low perimeter stone parapet walls
    B.add(box, 'ishigaki', 7.9,  baseY + 0.45, -8.8, 0, 3.4, 0.85, 0.45);
    B.add(box, 'ishigaki', 16.8, baseY + 0.45, -8.8, 0, 6.4, 0.85, 0.45);
    B.add(box, 'ishigaki', 6.4,  baseY + 0.45, -13.8, 0, 0.45, 0.85, 10.2);

    // Main Sacred Shrine Hall (Honden)
    B.add(box, 'stone',    sx, baseY + 0.28, sz, 0, 7.2, 0.56, 5.8);
    B.add(box, 'woodDark', sx, baseY + 0.62, sz, 0, 6.8, 0.14, 5.4);
    B.add(box, 'plaster',  sx, baseY + 1.88, sz, 0, 5.6, 2.4, 4.4);
    B.add(box, 'shoji',    sx, baseY + 1.85, sz + 2.23, 0, 4.0, 1.45, 0.08);
    B.add(box, 'shoji',    sx - 2.83, baseY + 1.85, sz, 0, 0.08, 1.45, 2.9);
    // Pillars & Torii beams
    for (const px of [-2.95, -1.0, 1.0, 2.95]) {
      B.add(cyl8, 'torii', sx + px, baseY + 1.85, sz + 2.45, 0, 0.16, 2.5, 0.16);
      B.add(cyl8, 'torii', sx + px, baseY + 1.85, sz - 2.45, 0, 0.16, 2.5, 0.16);
    }
    // Sweeping Japanese tiled Irimoya roof
    B.add(box, 'roof', sx, baseY + 3.22, sz, 0, 8.6, 0.34, 6.8);
    B.add(box, 'roof', sx, baseY + 3.82, sz, 0, 7.0, 0.88, 5.1);
    B.add(box, 'roof', sx, baseY + 4.48, sz, 0, 5.4, 0.62, 3.2);
    B.add(box, 'gold', sx, baseY + 4.92, sz, 0, 5.65, 0.22, 0.45);
    B.add(box, 'gold', sx - 2.85, baseY + 5.16, sz, 0, 0.24, 0.46, 0.36);
    B.add(box, 'gold', sx + 2.85, baseY + 5.16, sz, 0, 0.24, 0.46, 0.36);

    // GIANT CINDERWATCH BEACON WATCHTOWER (Towering octagonal stone bastion crowned with molten fire!)
    const bx = BELLTOWER.x;
    const bz = BELLTOWER.z;
    B.add(cyl8, 'ishigaki', bx, baseY + 1.85, bz, Math.PI / 8, 2.25, 3.7, 2.25);
    B.add(cyl8, 'stone',    bx, baseY + 3.75, bz, Math.PI / 8, 2.55, 0.36, 2.55);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      B.add(box, 'ishigaki', bx + Math.cos(a) * 2.15, baseY + 4.22, bz + Math.sin(a) * 2.15, -a, 0.56, 0.62, 0.68);
    }
    B.add(cyl8, 'iron', bx, baseY + 4.02, bz, 0, 1.72, 0.65, 1.72);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 + 0.2;
      B.add(box, 'iron', bx + Math.cos(a) * 1.62, baseY + 4.42, bz + Math.sin(a) * 1.62, -a, 0.18, 0.72, 0.18);
    }
  }

  // Main Shrine Courtyard Deploy Seal seated on courtyard terrace
  {
    const sy = getGroundY(SHRINE_SPAWN_XZ.x, SHRINE_SPAWN_XZ.z);
    B.add(cyl8, 'cobble',   SHRINE_SPAWN_XZ.x, sy + 0.02, SHRINE_SPAWN_XZ.z, 0, 2.25, 0.08, 2.25);
    B.add(cyl8, 'sealGlow', SHRINE_SPAWN_XZ.x, sy + 0.06, SHRINE_SPAWN_XZ.z, 0, 1.75, 0.03, 1.75);
    B.add(cyl8, 'stone',    SHRINE_SPAWN_XZ.x, sy + 0.075, SHRINE_SPAWN_XZ.z, 0, 1.42, 0.03, 1.42);
  }

  // Movable Shadow Rally Sigil
  const rallyRing = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 3.0), createRallyCircleMaterial());
  rallyRing.rotation.x = -Math.PI / 2;
  rallyRing.position.set(4.4, getGroundY(4.4, -2.0) + 0.08, -2.0);
  group.add(rallyRing);

  // =========================================================================
  // 5) GIANT BEACON FIRE PLUME + WARM BONFIRES, TORCHES & CYAN WISPS
  // =========================================================================
  const bonfires = [];
  const bonfireLights = [];
  const flameGeo = new THREE.ConeGeometry(0.24, 0.64, 6);
  const lanternCoreGeo = new THREE.BoxGeometry(0.28, 0.32, 0.28);

  for (const bf of BONFIRES) {
    const by = getGroundY(bf.x, bf.z);
    const col = new THREE.Color(bf.color);
    let flameY = by + 1.15;
    let flame = null;

    if (bf.kind === 'beacon') {
      flameY = BELLTOWER.baseY + 4.45;
      const beaconGroup = new THREE.Group();
      beaconGroup.position.set(bf.x, flameY, bf.z);
      for (let k = 0; k < 3; k++) {
        const w = 4.6 - k * 0.6;
        const h = 7.4 - k * 0.8;
        const mesh = new THREE.Mesh(
          new THREE.PlaneGeometry(w, h),
          createBeaconFlameMaterial(k * 2.7, 3.8 - k * 0.3)
        );
        mesh.position.y = h * 0.42;
        mesh.rotation.y = (k / 3) * Math.PI + Math.PI / 4;
        mesh.renderOrder = 5;
        beaconGroup.add(mesh);
      }
      const halo = new THREE.Mesh(
        new THREE.PlaneGeometry(13.5, 13.5),
        createBeaconHaloMaterial(0xff8a3a, 0.62)
      );
      halo.position.y = 2.8;
      halo.rotation.y = -Math.PI / 4;
      halo.renderOrder = 4;
      beaconGroup.add(halo);
      group.add(beaconGroup);
      flame = beaconGroup;
    } else if (bf.kind === 'majorBrazier') {
      // Sculpted secondary hero stone-and-iron brazier pedestal (illuminates key diorama thirds!)
      B.add(cyl8, 'ishigaki', bf.x, by + 0.55, bf.z, 0, 0.72, 1.15, 0.72);
      B.add(cyl8, 'stone',    bf.x, by + 1.18, bf.z, 0, 0.86, 0.22, 0.86);
      B.add(cyl8, 'iron',     bf.x, by + 1.48, bf.z, 0, 0.68, 0.42, 0.68);
      flameY = by + 1.72;
      const mGroup = new THREE.Group();
      mGroup.position.set(bf.x, flameY, bf.z);
      for (let k = 0; k < 2; k++) {
        const mf = new THREE.Mesh(
          new THREE.PlaneGeometry(1.75 - k * 0.22, 2.75 - k * 0.35),
          createBeaconFlameMaterial(rand() * 10 + k * 3.1, 3.2)
        );
        mf.position.y = 0.95;
        mf.rotation.y = (k * Math.PI) / 2 + Math.PI / 4;
        mf.renderOrder = 5;
        mGroup.add(mf);
      }
      const mHalo = new THREE.Mesh(
        new THREE.PlaneGeometry(5.6, 5.6),
        createBeaconHaloMaterial(bf.color, 0.34)
      );
      mHalo.position.y = 1.05;
      mHalo.rotation.y = -Math.PI / 4;
      mHalo.renderOrder = 4;
      mGroup.add(mHalo);
      group.add(mGroup);
      flame = mGroup;
    } else if (bf.kind === 'lantern') {
      B.add(box, 'stone', bf.x, by + 0.14, bf.z, 0, 0.56, 0.28, 0.56);
      B.add(cyl6, 'stone', bf.x, by + 0.64, bf.z, 0, 0.14, 0.82, 0.14);
      B.add(box, 'stone', bf.x, by + 1.08, bf.z, 0, 0.48, 0.14, 0.48);
      B.add(cone4, 'roof', bf.x, by + 1.62, bf.z, Math.PI / 4, 0.64, 0.38, 0.64);
      flameY = by + 1.3;
    } else if (bf.kind === 'brazier') {
      B.add(cyl6, 'woodDark', bf.x, by + 0.5, bf.z, 0, 0.2, 1.0, 0.2);
      B.add(cyl8, 'iron', bf.x, by + 1.05, bf.z, 0, 0.48, 0.3, 0.48);
      flameY = by + 1.3;
      const bFlame = new THREE.Mesh(
        new THREE.PlaneGeometry(1.15, 1.85),
        createBeaconFlameMaterial(rand() * 10, 2.8)
      );
      bFlame.position.set(bf.x, flameY + 0.55, bf.z);
      bFlame.rotation.y = -Math.PI / 4;
      bFlame.renderOrder = 5;
      group.add(bFlame);
      flame = bFlame;
    } else if (bf.kind === 'wisp' || bf.kind === 'sigilLight') {
      // Ethereal cool spirit-wisp halo (contrasts warm firelight over waterfalls, river & summon sigil!)
      flameY = by + (bf.kind === 'sigilLight' ? 0.55 : 0.95);
      const wGroup = new THREE.Group();
      wGroup.position.set(bf.x, flameY, bf.z);
      const wHalo = new THREE.Mesh(
        new THREE.PlaneGeometry(bf.kind === 'sigilLight' ? 3.8 : 4.2, bf.kind === 'sigilLight' ? 3.8 : 4.2),
        createBeaconHaloMaterial(bf.color, bf.kind === 'sigilLight' ? 0.24 : 0.32)
      );
      wHalo.rotation.y = -Math.PI / 4;
      wHalo.renderOrder = 4;
      wGroup.add(wHalo);
      if (bf.kind === 'wisp') {
        const orb = new THREE.Mesh(
          new THREE.IcosahedronGeometry(0.24, 1),
          new THREE.MeshBasicMaterial({ color: col.clone().multiplyScalar(2.4), toneMapped: false })
        );
        wGroup.add(orb);
      }
      group.add(wGroup);
      flame = wGroup;
    } else {
      flameY = by + 1.05;
    }

    if (!flame) {
      flame = new THREE.Mesh(
        bf.kind === 'lantern' ? lanternCoreGeo : flameGeo,
        new THREE.MeshBasicMaterial({ color: col.clone().multiplyScalar(3.2), toneMapped: false })
      );
      flame.position.set(bf.x, flameY, bf.z);
      group.add(flame);
    }

    const light = new THREE.PointLight(bf.color, bf.intensity, bf.distance ?? 18.0, bf.decay ?? 2);
    light.position.set(
      bf.x,
      bf.kind === 'beacon' ? flameY + 1.6 : bf.kind === 'majorBrazier' ? flameY + 1.15 : flameY + 0.55,
      bf.z
    );
    light.userData.baseIntensity = light.intensity;

    if (bf.castShadow) {
      light.castShadow = true;
      light.shadow.mapSize.set(1024, 1024);
      light.shadow.camera.near = 0.8;
      light.shadow.camera.far = 82;
      light.shadow.bias = -0.004;
      light.shadow.normalBias = 0.05;
      light.userData.castsBeaconShadow = true;
    }
    group.add(light);

    bonfires.push({
      origin: light.position.clone(),
      baseOrigin: light.position.clone(),
      colorHex: bf.color,
      mistGain: bf.mistGain ?? 1.0,
      light,
      flame,
      kind: bf.kind,
      phase: rand() * 10,
    });
    bonfireLights.push(light);
  }

  // =========================================================================
  // 6) BONKEI BROADLEAF TREES, BAMBOO GROVES & GLOWING CYAN FOREST WISPS
  //    (Asymmetric framing — leaving open breathing space around the S-road, hills & puddles!)
  // =========================================================================
  const isClear = (x, z, pathGap) => {
    if (Math.abs(x) > 21.4 || Math.abs(z) > 21.4) return false;
    if (distToPath(x, z) < pathGap) return false;
    if (isWaterArea(x, z)) return false;
    if (x > 5.0 && z < -4.2) return false; // Keep Shrine Fortress & Beacon clear
    // Keep natural scenic hilltops open so players can place Elephant/Deer unobstructed!
    for (const hill of SCENIC_HILLS) {
      if (Math.hypot(x - hill.x, z - hill.z) < 2.6) return false;
    }
    for (const bf of BONFIRES) if (Math.hypot(x - bf.x, z - bf.z) < 1.9) return false;
    if (Math.hypot(x + 16.8, z + 4.4) < 4.2) return false; // Cave mouth
    return true;
  };

  const addTree = (x, z, s) => {
    const by = computeTerrainSample(x, z).h;
    const tiltX = (rand() - 0.5) * 0.16;
    const tiltZ = (rand() - 0.5) * 0.16;
    const h = 1.8 * s;
    B.add(cyl6, 'trunk', x, by + h * 0.5 - 0.1, z, 0, 0.18 * s, h + 0.2, 0.18 * s, tiltX, tiltZ);
    B.add(cyl6, 'trunk', x, by + 0.15 * s, z, rand() * 3, 0.34 * s, 0.38 * s, 0.34 * s);
    const puffs = [
      [0.0,       h + 0.75 * s, 0.0,       1.28 * s, 0.92 * s, 1.28 * s, 'foliageMid'],
      [-0.7 * s,  h + 0.35 * s, 0.45 * s,  0.92 * s, 0.72 * s, 0.92 * s, 'foliageDark'],
      [0.72 * s,  h + 0.42 * s, -0.35 * s, 0.96 * s, 0.75 * s, 0.96 * s, 'foliageLight'],
      [0.18 * s,  h + 0.45 * s, 0.72 * s,  0.84 * s, 0.68 * s, 0.84 * s, 'foliageDark'],
      [-0.25 * s, h + 1.25 * s, -0.18 * s, 0.82 * s, 0.65 * s, 0.82 * s, 'foliageLight'],
    ];
    for (const [ox, oy, oz, sx, sy, sz, mat] of puffs) {
      B.add(puff, mat, x + ox + tiltX * h * 0.6, by + oy, z + oz + tiltZ * h * 0.6, rand() * 3, sx, sy, sz);
    }
  };

  // Curated Bonkei asymmetric tree groups (larger in back/flanks, delicate accents near puddles & stream)
  const landmarkTrees = [
    [-20.0, -14.2, 1.42], [-17.4, -18.0, 1.48], [-13.6, -19.6, 1.32],
    [ -6.8, -19.2, 1.40], [ -1.8, -19.6, 1.35], [  2.8, -16.8, 1.25],
    [-20.2,   5.6, 1.28], [-19.4,  11.8, 1.30], [-16.6,  17.4, 1.22],
    [-10.2,  19.2, 1.18], [  3.8,  19.4, 1.22], [  9.6,  19.6, 1.15],
    [ 19.8,  -3.6, 1.34], [ 20.4,   3.2, 1.32], [ 20.2,   9.8, 1.28],
    [ 19.0,  16.4, 1.20],
    [ -5.8,  -1.8, 1.05], // Leaning tree overlooking the Yarimizu mid-pool!
    [  1.4,   7.4, 1.02], // Accent tree on the shoulder of the central mossy hill
  ];
  for (const [px, pz, ps] of landmarkTrees) {
    if (isClear(px, pz, 2.3)) addTree(px, pz, ps);
  }

  // Glowing cyan-jade spirit mushrooms / wisps nestled near the 4 roadside puddles & moist mossy hollows
  for (const [wx, wz] of [
    [-12.2,  4.4], [-9.8,  1.6], [ 0.2, -0.4], [ 2.8, -0.2],
    [  7.2,  9.4], [10.0,  7.4], [ 0.8, 16.8], [ 3.8, 16.6],
    [ -7.4, -4.2], [-3.2,  8.2], [-12.6, 14.8],
  ]) {
    const wy = computeTerrainSample(wx, wz).h;
    B.add(puff, 'wispGlow', wx, wy + 0.14, wz, rand() * 3, 0.22, 0.15, 0.22);
    B.add(puff, 'wispGlow', wx + 0.24, wy + 0.10, wz - 0.16, rand() * 3, 0.14, 0.10, 0.14);
  }

  // Bamboo groves framing the NW waterfall canyon & eastern hillside
  const bambooAnchors = [
    [-14.6, -9.6],
    [ 16.4, -3.2],
    [ 17.6,  8.6],
    [  8.4, 17.8],
  ];
  for (const [bx, bz] of bambooAnchors) {
    for (let k = 0; k < 11; k++) {
      const x = bx + (rand() - 0.5) * 3.2;
      const z = bz + (rand() - 0.5) * 3.0;
      if (!isClear(x, z, 2.0)) continue;
      const by = computeTerrainSample(x, z).h;
      const h = 2.7 + rand() * 2.0;
      const tx = (rand() - 0.5) * 0.12;
      const tz = (rand() - 0.5) * 0.12;
      B.add(cyl6, 'bamboo', x, by + h * 0.5, z, 0, 0.065, h, 0.065, tx, tz);
      B.add(cone6, 'foliageMid', x + tx * h * 0.5, by + h * 0.92, z + tz * h * 0.5, rand() * 3, 0.44, 0.70, 0.44);
    }
  }

  B.build(group, materials);

  // =========================================================================
  // 7) GPU SHADER AMBIENT PARTICLES (Beacon embers + Yarimizu spray + puddle fireflies)
  // =========================================================================
  {
    const positions = [];
    const phases = [];
    const kinds = [];
    const sizes = [];

    for (const bf of bonfires) {
      const count = bf.kind === 'beacon' ? 28 : bf.kind === 'majorBrazier' ? 14 : bf.kind === 'lantern' ? 4 : 7;
      for (let i = 0; i < count; i++) {
        const spread = bf.kind === 'beacon' ? 1.8 : bf.kind === 'majorBrazier' ? 0.85 : 0.4;
        positions.push(
          bf.origin.x + (rand() - 0.5) * spread,
          bf.origin.y + (bf.kind === 'beacon' ? rand() * 3.0 - 0.5 : -0.15),
          bf.origin.z + (rand() - 0.5) * spread
        );
        phases.push(rand());
        kinds.push(bf.kind === 'wisp' || bf.kind === 'sigilLight' ? 1.0 : 0.0);
        sizes.push(bf.kind === 'beacon' ? 5.2 + rand() * 4.5 : bf.kind === 'majorBrazier' ? 4.4 + rand() * 3.2 : 4.0 + rand() * 2.8);
      }
    }
    for (let i = 0; i < 60; i++) {
      let x, z;
      if (i < 28) {
        const s = STREAM_SAMPLES[Math.floor(rand() * STREAM_SAMPLES.length)];
        x = s[0] + (rand() - 0.5) * 3.5;
        z = s[1] + (rand() - 0.5) * 3.5;
      } else if (i < 42) {
        const p = PUDDLES[i % PUDDLES.length];
        x = p.x + (rand() - 0.5) * p.rx * 2.0;
        z = p.z + (rand() - 0.5) * p.rz * 2.0;
      } else {
        x = -18.0 + rand() * 36.0;
        z = -18.0 + rand() * 36.0;
      }
      positions.push(x, getGroundY(x, z) + 0.45 + rand() * 1.4, z);
      phases.push(rand());
      kinds.push(i < 28 ? 2.0 : 1.0);
      sizes.push(3.6 + rand() * 2.8);
    }

    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    pGeo.setAttribute('aPhase', new THREE.Float32BufferAttribute(phases, 1));
    pGeo.setAttribute('aKind', new THREE.Float32BufferAttribute(kinds, 1));
    pGeo.setAttribute('aSize', new THREE.Float32BufferAttribute(sizes, 1));
    const particles = new THREE.Points(pGeo, createAmbientParticlesMaterial());
    group.add(particles);
  }

  const shrineY = getGroundY(SHRINE_SPAWN_XZ.x, SHRINE_SPAWN_XZ.z);

  // --- 5つの選択可能ランドマークの控えめなエッジハイライト（平常時は完全非表示・ホバー/クリック時のみ建物の輪郭エッジが淡く光る！） ---
  const spotVisuals = [];
  const addEdgeBox = (parent, mat, x, y, z, ry, sx, sy, sz) => {
    const eGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(sx, sy, sz));
    const line = new THREE.LineSegments(eGeo, mat);
    line.position.set(x, y, z);
    line.rotation.y = ry;
    parent.add(line);
  };
  const addEdgeCyl = (parent, mat, x, y, z, ry, r, h, seg = 8) => {
    const eGeo = new THREE.EdgesGeometry(new THREE.CylinderGeometry(r, r, h, seg));
    const line = new THREE.LineSegments(eGeo, mat);
    line.position.set(x, y, z);
    line.rotation.y = ry;
    parent.add(line);
  };

  for (const sp of FORMATION_SPOTS) {
    const sg = new THREE.Group();
    const edgeMat = new THREE.LineBasicMaterial({
      color: sp.kind === 'puddle' ? 0x7fffe8 : sp.isToriiPerch ? 0xe5b8ff : 0xffdf82,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });

    if (sp.id === 'spot_1') {
      const sx = -6.6 - 0.25, sz = 9.8 - 1.35;
      const sby = getGroundY(sx, sz);
      addEdgeBox(sg, edgeMat, sx, sby + 0.22, sz, 0.22, 2.09, 0.52, 1.69);
      addEdgeBox(sg, edgeMat, sx, sby + 1.02, sz, 0.22, 1.36, 1.0, 1.09);
      addEdgeBox(sg, edgeMat, sx, sby + 1.62, sz, 0.22, 2.09, 0.24, 1.69);
      addEdgeBox(sg, edgeMat, sx, sby + 1.92, sz, 0.22, 1.52, 0.44, 1.16);
    } else if (sp.id === 'spot_2') {
      const by = getGroundY(3.8, 5.2);
      addEdgeCyl(sg, edgeMat, 3.8, by - 0.16, 5.2, Math.PI / 8, 2.58, 0.5, 8);
      for (const [px, pz] of [[-1.7, -1.35], [1.7, -1.35], [-1.75, 1.45], [1.75, 1.45]]) {
        const py = getGroundY(3.8 + px, 5.2 + pz);
        addEdgeCyl(sg, edgeMat, 3.8 + px, py + 0.68, 5.2 + pz, 0, 0.12, 1.4, 6);
      }
      const ay = getGroundY(3.8, 5.2 - 1.55);
      addEdgeBox(sg, edgeMat, 3.8, ay + 0.35, 5.2 - 1.55, 0, 1.19, 0.7, 0.82);
      addEdgeBox(sg, edgeMat, 3.8, ay + 0.92, 5.2 - 1.55, 0, 1.62, 0.22, 1.19);
    } else if (sp.id === 'spot_3') {
      const sx = 10.4 + 1.35, sz = 1.4 - 0.85;
      const sby = getGroundY(sx, sz);
      const ry = -Math.PI / 4;
      addEdgeBox(sg, edgeMat, sx, sby + 0.28, sz, ry, 2.29, 0.6, 1.89);
      addEdgeBox(sg, edgeMat, sx, sby + 1.18, sz, ry, 1.49, 1.07, 1.19);
      addEdgeBox(sg, edgeMat, sx, sby + 1.82, sz, ry, 2.42, 0.26, 1.96);
      addEdgeBox(sg, edgeMat, sx, sby + 2.18, sz, ry, 1.69, 0.46, 1.32);
    } else if (sp.id === 'spot_puddle') {
      const px = 8.6, pz = 8.2;
      const py = getGroundY(px, pz);
      // 水たまりの水際をなぞる細い繊細エッジ＋蓮の葉エッジ
      const rimPts = [];
      for (let i = 0; i <= 32; i++) {
        const a = (i / 32) * Math.PI * 2;
        const rx = px + Math.cos(a) * 1.92;
        const rz = pz + Math.sin(a) * 1.56;
        rimPts.push(new THREE.Vector3(rx, getGroundY(rx, rz) + 0.08, rz));
      }
      sg.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(rimPts), edgeMat));
      for (const [lx, lz, r] of [[-0.68, -0.45, 0.48], [0.72, -0.32, 0.44], [0.15, 0.68, 0.4]]) {
        addEdgeCyl(sg, edgeMat, px + lx, py + 0.07, pz + lz, 0, r, 0.06, 12);
      }
    } else if (sp.id === 'spot_torii') {
      const tx = 4.8, tz = -2.2, sc = 1.12, ry = 0.15;
      const by = getGroundY(tx, tz);
      const cos = Math.cos(ry), sin = Math.sin(ry);
      const pt = (lx, lz) => [tx + lx * cos - lz * sin, tz + lx * sin + lz * cos];
      const [p1x, p1z] = pt(0, -1.75 * sc);
      const [p2x, p2z] = pt(0, 1.75 * sc);
      addEdgeCyl(sg, edgeMat, p1x, by + 2.05 * sc, p1z, 0, 0.18 * sc, 3.68 * sc, 8);
      addEdgeCyl(sg, edgeMat, p2x, by + 2.05 * sc, p2z, 0, 0.18 * sc, 3.68 * sc, 8);
      addEdgeBox(sg, edgeMat, tx, by + 3.25 * sc, tz, ry, 0.24 * sc, 0.24 * sc, 4.38 * sc);
      addEdgeBox(sg, edgeMat, tx, by + 3.84 * sc, tz, ry, 0.38 * sc, 0.29 * sc, 5.15 * sc);
    }

    sg.visible = false;
    group.add(sg);
    spotVisuals.push({
      id: sp.id,
      spec: sp,
      group: sg,
      edgeMat,
      isActive: false,
      isHovered: false,
      filledCount: 0,
    });
  }

  // --- 魔虚羅・降臨地点ターゲットレティクル（降臨場所選択中のみ表示） ---
  const mahoragaDropRing = new THREE.Group();
  mahoragaDropRing.visible = false;
  const dropOuter = new THREE.Mesh(
    new THREE.RingGeometry(1.75, 2.15, 36),
    new THREE.MeshBasicMaterial({ color: 0xffc857, transparent: true, opacity: 0.92, side: THREE.DoubleSide, depthWrite: false })
  );
  dropOuter.rotation.x = -Math.PI / 2;
  const dropInner = new THREE.Mesh(
    new THREE.RingGeometry(0.65, 0.85, 24),
    new THREE.MeshBasicMaterial({ color: 0xff3f6c, transparent: true, opacity: 0.88, side: THREE.DoubleSide, depthWrite: false })
  );
  dropInner.rotation.x = -Math.PI / 2;
  dropInner.position.y = 0.02;
  const dropDisc = new THREE.Mesh(
    new THREE.CircleGeometry(1.75, 32),
    new THREE.MeshBasicMaterial({ color: 0xff3b5c, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false })
  );
  dropDisc.rotation.x = -Math.PI / 2;
  mahoragaDropRing.add(dropOuter, dropInner, dropDisc);
  group.add(mahoragaDropRing);

  // --- 式神の神社周辺・移動可能エリアリング（式神選択中のみ極細で表示） ---
  const shrineBoundsRing = new THREE.Group();
  shrineBoundsRing.visible = false;
  const boundsOuter = new THREE.Mesh(
    new THREE.RingGeometry(0.985, 1.0, 64),
    new THREE.MeshBasicMaterial({ color: 0x7ceeff, transparent: true, opacity: 0.38, side: THREE.DoubleSide, depthWrite: false })
  );
  boundsOuter.rotation.x = -Math.PI / 2;
  shrineBoundsRing.add(boundsOuter);
  group.add(shrineBoundsRing);

  // 旧rallyRingは不要になったため非表示化（互換APIは残す）
  if (rallyRing) rallyRing.visible = false;

  return {
    group,
    pads: spotVisuals,
    spots: FORMATION_SPOTS,
    bonfires,
    bonfireLights,
    highGrounds: SCENIC_HILLS,
    puddles: PUDDLES,
    shrineSpawnPos: new THREE.Vector3(SHRINE_SPAWN_XZ.x, shrineY, SHRINE_SPAWN_XZ.z),
    pathWaypoints: PATH_XZ.map(([x, z]) => new THREE.Vector3(x, getGroundY(x, z) + 0.04, z)),
    isWaterArea(x, z) {
      if (isWaterArea(x, z)) return true;
      // 第一の陣（水辺の関）は遣水沿いの湿潤水辺として扱う
      const s1 = FORMATION_SPOTS[0];
      return Math.hypot(x - s1.x, z - s1.z) <= s1.radius + 0.8;
    },
    isHighGround,
    getHighGroundAt,
    getGroundY,
    describeZone,
    setRallyPoint(vec3) {
      const y = getGroundY(vec3.x, vec3.z) + 0.06;
      rallyRing.position.set(vec3.x, y, vec3.z);
    },
    setSpotStates(activeSpotId, spotSlotsMap = {}, hoveredSpotId = null) {
      for (const sv of spotVisuals) {
        sv.isActive = sv.id === activeSpotId;
        sv.isHovered = sv.id === hoveredSpotId;
        const slots = spotSlotsMap[sv.id] || [];
        sv.filledCount = slots.filter(Boolean).length;
        const show = sv.isActive || sv.isHovered;
        sv.group.visible = show;
        if (sv.isActive) {
          sv.edgeMat.opacity = 0.85;
        } else if (sv.isHovered) {
          sv.edgeMat.opacity = 0.38;
        } else {
          sv.edgeMat.opacity = 0.0;
        }
      }
    },
    setMahoragaDropReticle(visible, vec3 = null) {
      mahoragaDropRing.visible = Boolean(visible);
      if (visible && vec3) {
        mahoragaDropRing.position.set(vec3.x, getGroundY(vec3.x, vec3.z) + 0.12, vec3.z);
      }
    },
    setShrineMoveBounds(visible, x = 0, z = 0, radius = 5.4) {
      shrineBoundsRing.visible = Boolean(visible && radius > 0.1);
      if (shrineBoundsRing.visible) {
        shrineBoundsRing.position.set(x, getGroundY(x, z) + 0.14, z);
        shrineBoundsRing.scale.set(radius, 1, radius);
      }
    },
    setSelectedPad(id) {
      for (const sv of spotVisuals) {
        sv.isActive = sv.id === id;
        sv.group.visible = sv.isActive || sv.isHovered;
        sv.edgeMat.opacity = sv.isActive ? 0.85 : sv.isHovered ? 0.38 : 0.0;
      }
    },
    update(dt, elapsed) {
      for (const sv of spotVisuals) {
        if (sv.isActive) {
          sv.edgeMat.opacity = 0.72 + Math.sin(elapsed * 4.2) * 0.16;
        }
      }
      if (mahoragaDropRing.visible) {
        dropOuter.rotation.z = elapsed * 1.4;
        dropInner.rotation.z = -elapsed * 2.2;
        const p = 1.0 + Math.sin(elapsed * 7.0) * 0.06;
        mahoragaDropRing.scale.set(p, 1, p);
      }
      for (const bf of bonfires) {
        const f =
          0.86 +
          Math.sin(elapsed * 6.3 + bf.phase) * 0.09 +
          Math.sin(elapsed * 16.5 + bf.phase * 1.9) * 0.05;
        bf.light.intensity = bf.light.userData.baseIntensity * f;
        if (bf.kind === 'beacon') {
          bf.light.position.set(
            bf.baseOrigin.x + Math.sin(elapsed * 5.0) * 0.14,
            bf.baseOrigin.y + Math.sin(elapsed * 4.0 + 1.3) * 0.10,
            bf.baseOrigin.z + Math.cos(elapsed * 5.0) * 0.14
          );
        } else if (bf.kind === 'majorBrazier') {
          bf.light.position.set(
            bf.baseOrigin.x + Math.sin(elapsed * 4.6 + bf.phase) * 0.08,
            bf.baseOrigin.y + Math.sin(elapsed * 3.8 + bf.phase) * 0.06,
            bf.baseOrigin.z + Math.cos(elapsed * 4.6 + bf.phase) * 0.08
          );
        } else if (bf.kind === 'wisp') {
          const bob = Math.sin(elapsed * 2.1 + bf.phase) * 0.18;
          bf.flame.position.y = bf.baseOrigin.y - 0.55 + bob;
          bf.light.position.y = bf.baseOrigin.y + bob;
        } else if (bf.kind !== 'lantern' && bf.kind !== 'brazier' && bf.kind !== 'sigilLight') {
          bf.flame.scale.set(1, 0.84 + f * 0.3, 1);
          bf.flame.rotation.y += dt * 2.1;
        }
      }
    },
  };
}
