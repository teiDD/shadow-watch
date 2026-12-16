// src/models.js
// High-craft procedural tabletop-miniature 3D models for all 7 Ten Shadows shikigami
// and 4 cursed spirit enemies. Uses sculpted spheres, LatheGeometry contours,
// tapered TubeGeometry horns/trunks/antlers/tails, layered wings, and articulated limbs
// so models read sharply both in Cinderwatch isometric night view and close-up inspection.
import * as THREE from 'three';

function makeMat(color, roughness = 0.72, metalness = 0.08, emissive = 0x000000, emissiveIntensity = 0, flat = false) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    emissive,
    emissiveIntensity,
    flatShading: flat,
  });
}

function addPart(parent, geo, mat, pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1], castShadow = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(pos[0], pos[1], pos[2]);
  m.rotation.set(rot[0], rot[1], rot[2]);
  m.scale.set(scale[0], scale[1], scale[2]);
  m.castShadow = castShadow;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

// Sculpt a sphere with a custom vertex deformation callback (x, y, z) -> [nx, ny, nz]
function sculptedSphere(r, wSeg, hSeg, fn) {
  const geo = new THREE.SphereGeometry(r, wSeg, hSeg);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const [nx, ny, nz] = fn(pos.getX(i), pos.getY(i), pos.getZ(i));
    pos.setXYZ(i, nx, ny, nz);
  }
  geo.computeVertexNormals();
  return geo;
}

// Tapered 3D curved tube along CatmullRomCurve3 (ideal for antlers, horns, trunks, tails)
function taperedTube(points, rStart, rEnd, tubularSegs = 14, radialSegs = 7) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
  const frames = curve.computeFrenetFrames(tubularSegs, false);
  const verts = [];
  const indices = [];

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    const c = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const rad = Math.max(0.004, rStart + (rEnd - rStart) * t);
    for (let j = 0; j <= radialSegs; j++) {
      const a = (j / radialSegs) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      verts.push(
        c.x + rad * (ca * N.x + sa * B.x),
        c.y + rad * (ca * N.y + sa * B.y),
        c.z + rad * (ca * N.z + sa * B.z)
      );
    }
  }
  const stride = radialSegs + 1;
  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, d, b, b, d, c);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Lathe profile helper from [radius, y] pairs
function latheGeo(profile, segs = 12) {
  const pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
  const g = new THREE.LatheGeometry(pts, segs);
  g.computeVertexNormals();
  return g;
}

// Articulated miniature leg pivoted at hip (y = 0) extending downward by `len`
function createLeg(len, rTop, rBot, mainMat, pawMat = null) {
  const g = new THREE.Group();
  const upperH = len * 0.54;
  const lowerH = len * 0.48;
  addPart(g, new THREE.CylinderGeometry(rTop, rTop * 0.8, upperH, 7), mainMat, [0, -upperH * 0.5, 0]);
  addPart(g, new THREE.SphereGeometry(rTop * 0.85, 7, 6), mainMat, [0, -upperH, 0]);
  addPart(g, new THREE.CylinderGeometry(rTop * 0.78, rBot, lowerH, 7), mainMat, [0, -upperH - lowerH * 0.46, 0.02]);
  if (pawMat) {
    addPart(
      g,
      sculptedSphere(rBot * 1.25, 7, 5, (x, y, z) => [x * 1.05, Math.max(-rBot * 0.55, y * 0.65), z * 1.35]),
      pawMat,
      [0, -len + rBot * 0.45, rBot * 0.45]
    );
  }
  return g;
}

function collectFlashMats(root) {
  const mats = [];
  const seen = new Set();
  root.traverse((obj) => {
    if (obj.isMesh && obj.material && obj.material.emissive && !seen.has(obj.material)) {
      seen.add(obj.material);
      mats.push({
        mat: obj.material,
        baseColor: obj.material.emissive.clone(),
        baseIntensity: obj.material.emissiveIntensity,
      });
    }
  });
  return mats;
}

function applyHitFlash(flashMats, hitFlash, flashHex = 0xffffff) {
  if (!flashMats) return;
  for (const item of flashMats) {
    if (hitFlash > 0.01) {
      item.mat.emissive.copy(item.baseColor).lerp(new THREE.Color(flashHex), hitFlash * 0.85);
      item.mat.emissiveIntensity = item.baseIntensity + hitFlash * 2.2;
    } else {
      item.mat.emissive.copy(item.baseColor);
      item.mat.emissiveIntensity = item.baseIntensity;
    }
  }
}

// =============================================================================
// SHIKIGAMI (7 TEN SHADOWS MINIATURE FIGURINES)
// =============================================================================
export function createShikigamiModel(typeId) {
  const root = new THREE.Group();
  const rig = new THREE.Group();
  root.add(rig);

  const ud = {
    typeId,
    rig,
    parts: {},
    baseY: 0,
  };

  // Subtle shadow-ink ring anchored beneath the unit
  const poolMat = new THREE.MeshBasicMaterial({
    color: typeId === 'mahoraga' ? 0x3b2608 : 0x080b16,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
  });
  const pool = new THREE.Mesh(new THREE.CircleGeometry(typeId === 'mahoraga' ? 1.15 : 0.58, 20), poolMat);
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = 0.02;
  root.add(pool);

  if (typeId === 'dog') {
    // -------------------------------------------------------------------------
    // 1. 玉犬・渾 (Divine Dog: Totality) — Sculpted shadow wolf w/ mane, crest & fangs
    // -------------------------------------------------------------------------
    const furDark = makeMat(0x181c2c, 0.8, 0.06);
    const furMane = makeMat(0x252c44, 0.78, 0.08, 0x0a1022, 0.25);
    const furWhite = makeMat(0xebeef7, 0.68, 0.04, 0x3a4870, 0.15);
    const eyeMat = makeMat(0x62f6ff, 0.15, 0.1, 0x32e6ff, 3.0);

    // Muscular arched wolf torso (broad chest, tapered waist)
    const torsoGeo = sculptedSphere(0.32, 12, 9, (x, y, z) => {
      const chest = z > 0 ? 1.15 : 0.88;
      const arch = Math.sin(((z + 0.32) / 0.64) * Math.PI) * 0.06;
      return [x * 0.85 * chest, y * 0.82 * chest + arch, z * 1.65];
    });
    addPart(rig, torsoGeo, furDark, [0, 0.62, -0.02]);

    // Spiky layered wolf mane ruff around shoulders & neck
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      addPart(
        rig,
        new THREE.ConeGeometry(0.13, 0.34, 5),
        i % 2 === 0 ? furMane : furDark,
        [Math.sin(a) * 0.22, 0.72 + Math.cos(a) * 0.16, 0.28 + Math.cos(a) * 0.06],
        [-0.75 + Math.cos(a) * 0.25, 0, -Math.sin(a) * 0.55]
      );
    }

    // Neck + sculpted angular wolf head + snout + fangs + white forehead crest
    const head = new THREE.Group();
    head.position.set(0, 0.88, 0.44);
    addPart(
      head,
      sculptedSphere(0.22, 10, 8, (x, y, z) => [x * 0.96, y * 0.88, z * 1.12]),
      furDark,
      [0, 0.04, 0.04]
    );
    // Tapered upper & lower snout
    addPart(head, taperedTube([[0, 0.02, 0.12], [0, -0.02, 0.44]], 0.12, 0.055, 6, 7), furDark);
    addPart(head, taperedTube([[0, -0.07, 0.12], [0, -0.11, 0.38]], 0.085, 0.04, 5, 6), furDark);
    // White fangs
    addPart(head, new THREE.ConeGeometry(0.022, 0.07, 4), furWhite, [-0.048, -0.05, 0.34], [Math.PI, 0, 0]);
    addPart(head, new THREE.ConeGeometry(0.022, 0.07, 4), furWhite, [0.048, -0.05, 0.34], [Math.PI, 0, 0]);
    // Signature white diamond crest on forehead
    addPart(head, new THREE.OctahedronGeometry(0.095, 0), furWhite, [0, 0.14, 0.2], [0.3, 0, 0], [0.65, 1.35, 0.45]);
    // Pointed wolf ears
    addPart(head, new THREE.ConeGeometry(0.075, 0.28, 5), furDark, [-0.13, 0.27, 0.0], [0.12, 0, 0.22]);
    addPart(head, new THREE.ConeGeometry(0.075, 0.28, 5), furDark, [0.13, 0.27, 0.0], [0.12, 0, -0.22]);
    addPart(head, new THREE.ConeGeometry(0.04, 0.18, 4), furWhite, [-0.12, 0.25, 0.04], [0.12, 0, 0.22]);
    addPart(head, new THREE.ConeGeometry(0.04, 0.18, 4), furWhite, [0.12, 0.25, 0.04], [0.12, 0, -0.22]);
    // Piercing glowing cyan eyes
    addPart(head, new THREE.BoxGeometry(0.085, 0.036, 0.035), eyeMat, [-0.1, 0.08, 0.21], [0, -0.35, -0.22], [1, 1, 1], false);
    addPart(head, new THREE.BoxGeometry(0.085, 0.036, 0.035), eyeMat, [0.1, 0.08, 0.21], [0, 0.35, 0.22], [1, 1, 1], false);
    rig.add(head);
    ud.parts.head = head;

    // 4 articulated muscular legs with white paws
    const legs = [];
    for (const [lx, lz, phase] of [
      [-0.19, 0.3, 0],
      [0.19, 0.3, Math.PI],
      [-0.18, -0.34, Math.PI],
      [0.18, -0.34, 0],
    ]) {
      const leg = createLeg(0.54, 0.085, 0.06, furDark, furWhite);
      leg.position.set(lx, 0.56, lz);
      leg.userData.phase = phase;
      rig.add(leg);
      legs.push(leg);
    }
    ud.parts.legs = legs;

    // Sweeping bushy curved tail
    const tail = new THREE.Group();
    tail.position.set(0, 0.68, -0.46);
    addPart(tail, taperedTube([[0, 0, 0], [0, 0.18, -0.26], [0, 0.44, -0.44], [0, 0.58, -0.36]], 0.095, 0.03, 10, 7), furMane);
    rig.add(tail);
    ud.parts.tail = tail;
  } else if (typeId === 'toad') {
    // -------------------------------------------------------------------------
    // 2. 蝦蟇 (Toad) — Plump sculpted Japanese shadow toad w/ horizontal pupils & extendable tongue
    // -------------------------------------------------------------------------
    const skin = makeMat(0x2a7654, 0.62, 0.05);
    const skinDark = makeMat(0x184834, 0.7, 0.06);
    const belly = makeMat(0xd6e6c3, 0.76, 0.02);
    const eyeGold = makeMat(0xffd24c, 0.2, 0.1, 0xffaa1c, 2.2);
    const pupilMat = makeMat(0x10141c, 0.4, 0.1);
    const tongueMat = makeMat(0xff5294, 0.32, 0.05, 0xff2878, 1.9);

    // Wide organic toad body (humped back, low rounded belly)
    const bodyGeo = sculptedSphere(0.46, 14, 10, (x, y, z) => {
      const hump = y > 0 ? 0.84 : 0.62;
      const widen = z > 0 ? 1.12 : 1.0;
      return [x * 1.18 * widen, y * hump, z * 1.08];
    });
    addPart(rig, bodyGeo, skin, [0, 0.42, -0.02]);

    // Soft cream vocal-sac belly
    const sac = addPart(
      rig,
      sculptedSphere(0.36, 10, 8, (x, y, z) => [x * 1.05, y * 0.65, z * 0.95]),
      belly,
      [0, 0.25, 0.18]
    );
    ud.parts.sac = sac;

    // Back ridges & warty spots
    for (const [sx, sy, sz, sr] of [
      [0, 0.72, -0.12, 0.12],
      [-0.22, 0.65, -0.18, 0.09],
      [0.22, 0.65, -0.18, 0.09],
      [-0.14, 0.68, 0.06, 0.08],
      [0.14, 0.68, 0.06, 0.08],
    ]) {
      addPart(rig, new THREE.SphereGeometry(sr, 7, 6), skinDark, [sx, sy, sz], [0, 0, 0], [1.2, 0.55, 1.2]);
    }

    // Brow ridges + large golden protruding eyes + signature horizontal toad pupils
    for (const side of [-1, 1]) {
      addPart(rig, new THREE.SphereGeometry(0.155, 10, 8), skin, [side * 0.26, 0.68, 0.24], [0, 0, 0], [1.0, 0.95, 1.05]);
      addPart(rig, new THREE.SphereGeometry(0.115, 10, 8), eyeGold, [side * 0.27, 0.71, 0.32], [0, 0, 0], [1, 1, 1], false);
      // Horizontal slit pupil
      addPart(rig, new THREE.BoxGeometry(0.14, 0.036, 0.06), pupilMat, [side * 0.27, 0.71, 0.41], [0, side * 0.28, 0], [1, 1, 1], false);

      // Folded muscular hind legs + webbed feet
      addPart(
        rig,
        sculptedSphere(0.22, 9, 7, (x, y, z) => [x * 0.85, y * 0.75, z * 1.45]),
        skinDark,
        [side * 0.44, 0.24, -0.16],
        [0.15, side * 0.38, 0]
      );
      addPart(rig, new THREE.CylinderGeometry(0.14, 0.18, 0.08, 6), skin, [side * 0.48, 0.05, 0.08], [0, side * 0.2, 0], [1.1, 1, 1.4]);
      // Front arms
      addPart(rig, taperedTube([[side * 0.34, 0.34, 0.22], [side * 0.38, 0.12, 0.38]], 0.095, 0.07, 6, 7), skin);
    }

    // Dark mouth crease
    addPart(rig, taperedTube([[-0.34, 0.42, 0.38], [0, 0.39, 0.5], [0.34, 0.42, 0.38]], 0.035, 0.035, 8, 6), skinDark);

    // Extendable tongue along +Z with bulbous glowing tip
    const tongue = new THREE.Group();
    tongue.position.set(0, 0.42, 0.44);
    const tShaft = new THREE.CylinderGeometry(0.048, 0.068, 1.0, 8);
    tShaft.rotateX(Math.PI / 2);
    tShaft.translate(0, 0, 0.5);
    addPart(tongue, tShaft, tongueMat, [0, 0, 0], [0, 0, 0], [1, 1, 1], false);
    addPart(tongue, new THREE.SphereGeometry(0.09, 8, 6), tongueMat, [0, 0, 1.0], [0, 0, 0], [1.2, 0.85, 1.1], false);
    tongue.visible = false;
    rig.add(tongue);
    ud.parts.tongue = tongue;
  } else if (typeId === 'nue') {
    // -------------------------------------------------------------------------
    // 3. 鵺 (Nue) — Sculpted thunder-owl w/ skull mask, multi-layered feather wings & lightning halo
    // -------------------------------------------------------------------------
    ud.baseY = 1.55;
    rig.position.y = ud.baseY;

    const feather = makeMat(0xc45c2c, 0.72, 0.06);
    const featherTip = makeMat(0x5e2416, 0.78, 0.08);
    const maskMat = makeMat(0xf5f0e2, 0.48, 0.05, 0xffdfad, 0.32);
    const maskHollow = makeMat(0x1b141c, 0.85, 0.05);
    const boltMat = makeMat(0x6cf0ff, 0.15, 0.1, 0x3ad8ff, 3.4);

    // Aerodynamic owl torso (LatheGeometry)
    const bodyProfile = [
      [0.01, -0.45],
      [0.14, -0.3],
      [0.29, -0.05],
      [0.32, 0.18],
      [0.24, 0.34],
      [0.08, 0.42],
    ];
    addPart(rig, latheGeo(bodyProfile, 10), feather, [0, 0, 0], [0.22, 0, 0]);

    // Tail fan feathers (3 angled blades)
    for (const ang of [-0.34, 0, 0.34]) {
      addPart(rig, new THREE.BoxGeometry(0.18, 0.04, 0.52), featherTip, [Math.sin(ang) * 0.18, -0.28, -0.34], [-0.45, ang, 0]);
    }

    // Iconic pale bone-owl skull mask face
    const mask = new THREE.Group();
    mask.position.set(0, 0.28, 0.24);
    addPart(
      mask,
      sculptedSphere(0.24, 12, 9, (x, y, z) => {
        const heart = y > 0.05 ? 1.08 : 0.85;
        return [x * 1.12 * heart, y * 0.96, z * 0.82];
      }),
      maskMat
    );
    // Horn-like feather tufts on mask brow
    addPart(mask, new THREE.ConeGeometry(0.065, 0.24, 5), maskMat, [-0.18, 0.18, 0.02], [-0.2, 0, 0.48]);
    addPart(mask, new THREE.ConeGeometry(0.065, 0.24, 5), maskMat, [0.18, 0.18, 0.02], [-0.2, 0, -0.48]);
    // Hooked beak
    addPart(mask, new THREE.ConeGeometry(0.06, 0.18, 5), maskMat, [0, -0.05, 0.22], [1.95, 0, 0]);
    // Dark sockets + electric cyan eyes
    for (const s of [-1, 1]) {
      addPart(mask, new THREE.SphereGeometry(0.072, 8, 6), maskHollow, [s * 0.1, 0.04, 0.15], [0, 0, 0], [1.1, 0.9, 0.5]);
      addPart(mask, new THREE.SphereGeometry(0.042, 7, 5), boltMat, [s * 0.1, 0.04, 0.19], [0, 0, 0], [1.2, 0.8, 0.6], false);
    }
    rig.add(mask);

    // Multi-layered sculpted wings (5 staggered primary feathers + curved leading edge)
    const buildWing = (dir) => {
      const wg = new THREE.Group();
      wg.position.set(dir * 0.22, 0.18, 0.02);
      // Curved wing arm arch
      addPart(
        wg,
        taperedTube(
          [[0, 0, 0], [dir * 0.45, 0.12, 0.08], [dir * 0.95, 0.08, -0.02], [dir * 1.28, -0.02, -0.14]],
          0.095,
          0.035,
          10,
          7
        ),
        feather
      );
      // Layered feather blades
      for (let i = 0; i < 5; i++) {
        const u = i / 4;
        const fx = dir * (0.26 + u * 0.96);
        const fz = -0.12 - u * 0.16;
        const len = 0.56 - u * 0.12;
        addPart(
          wg,
          new THREE.BoxGeometry(0.24, 0.042, len),
          i >= 3 ? featherTip : feather,
          [fx, 0.05 - u * 0.04, fz],
          [0.08, -dir * (0.12 + u * 0.24), -dir * 0.08]
        );
      }
      return wg;
    };
    const wingL = buildWing(-1);
    const wingR = buildWing(1);
    rig.add(wingL, wingR);

    // Crackling lightning halo beneath Nue
    const halo = new THREE.Group();
    halo.position.set(0, -0.44, 0);
    addPart(halo, new THREE.TorusGeometry(0.46, 0.026, 6, 20), boltMat, [0, 0, 0], [Math.PI / 2, 0, 0], [1, 1, 1], false);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      addPart(halo, new THREE.OctahedronGeometry(0.07, 0), boltMat, [Math.cos(a) * 0.46, 0, Math.sin(a) * 0.46], [0, 0, 0], [1, 1, 1], false);
    }
    rig.add(halo);

    ud.parts.wingL = wingL;
    ud.parts.wingR = wingR;
    ud.parts.halo = halo;
  } else if (typeId === 'rabbit') {
    // -------------------------------------------------------------------------
    // 4. 脱兎 (Rabbit Escape) — Trio of sculpted chubby shrine rabbits w/ long curved ears
    // -------------------------------------------------------------------------
    const fur = makeMat(0xf4f6fc, 0.66, 0.03, 0x2a3656, 0.24);
    const shadowMark = makeMat(0x21273d, 0.78, 0.05);
    const earInner = makeMat(0xf4a8bc, 0.58, 0.02);
    const eyeMat = makeMat(0xff3858, 0.15, 0.1, 0xff1e44, 2.6);

    const bodyGeo = sculptedSphere(0.24, 11, 8, (x, y, z) => [x * 0.92, y * 0.88, z * 1.18]);
    const headGeo = sculptedSphere(0.165, 10, 8, (x, y, z) => [x * 1.05, y * 0.94, z * 1.08]);

    const bunnies = [];
    const configs = [
      { x: 0, z: 0.14, s: 1.05, phase: 0 },
      { x: -0.38, z: -0.18, s: 0.8, phase: 2.1 },
      { x: 0.38, z: -0.15, s: 0.84, phase: 4.2 },
    ];
    for (const c of configs) {
      const b = new THREE.Group();
      b.position.set(c.x, 0, c.z);
      b.scale.setScalar(c.s);

      addPart(b, bodyGeo, fur, [0, 0.22, -0.02]);
      addPart(b, headGeo, fur, [0, 0.44, 0.16]);
      // Little shadow crest on forehead
      addPart(b, new THREE.SphereGeometry(0.05, 6, 5), shadowMark, [0, 0.55, 0.24], [0, 0, 0], [0.8, 0.5, 1.0]);
      // Curved upright ears
      for (const s of [-1, 1]) {
        addPart(
          b,
          taperedTube([[s * 0.07, 0.54, 0.12], [s * 0.11, 0.78, 0.07], [s * 0.13, 0.95, 0.03]], 0.052, 0.024, 8, 6),
          fur
        );
        addPart(
          b,
          taperedTube([[s * 0.07, 0.56, 0.14], [s * 0.11, 0.77, 0.1], [s * 0.125, 0.89, 0.07]], 0.028, 0.012, 6, 5),
          earInner,
          [0, 0, 0],
          [0, 0, 0],
          [1, 1, 1],
          false
        );
        // Glowing ruby eye
        addPart(b, new THREE.SphereGeometry(0.032, 7, 5), eyeMat, [s * 0.088, 0.47, 0.29], [0, 0, 0], [1, 1, 1], false);
        // Hind paw
        addPart(b, new THREE.SphereGeometry(0.085, 7, 5), fur, [s * 0.15, 0.09, -0.06], [0, 0, 0], [0.8, 0.6, 1.4]);
      }
      // Fluffy cotton tail
      addPart(b, new THREE.SphereGeometry(0.095, 8, 6), fur, [0, 0.22, -0.28]);
      b.userData.phase = c.phase;
      rig.add(b);
      bunnies.push(b);
    }
    ud.parts.bunnies = bunnies;
  } else if (typeId === 'elephant') {
    // -------------------------------------------------------------------------
    // 5. 満象 (Max Elephant) — Sculpted armored war-elephant w/ curved tusks, S-trunk & ceremonial sash
    // -------------------------------------------------------------------------
    const hide = makeMat(0x3f5073, 0.74, 0.1);
    const hideDark = makeMat(0x25304b, 0.78, 0.12);
    const goldTrim = makeMat(0xdca944, 0.32, 0.65, 0x6b450c, 0.35);
    const tuskMat = makeMat(0xf4ecda, 0.42, 0.05);
    const waterGlow = makeMat(0x46e6ff, 0.15, 0.1, 0x22ccff, 3.0);

    // Massive domed elephant torso
    addPart(
      rig,
      sculptedSphere(0.48, 13, 10, (x, y, z) => [x * 0.98, y * 0.88 + (z > 0 ? 0.06 : 0), z * 1.24]),
      hide,
      [0, 0.78, -0.04]
    );
    // Ceremonial gold-trimmed saddle blanket across back
    addPart(rig, new THREE.BoxGeometry(0.96, 0.16, 0.56), hideDark, [0, 1.06, -0.06]);
    addPart(rig, new THREE.BoxGeometry(1.0, 0.06, 0.62), goldTrim, [0, 0.98, -0.06]);

    // Sculpted domed head
    const head = new THREE.Group();
    head.position.set(0, 1.0, 0.52);
    addPart(head, sculptedSphere(0.34, 11, 9, (x, y, z) => [x * 0.96, y * 1.06, z * 0.94]), hide);
    // Broad ceremonial flared ears with bronze trim
    for (const s of [-1, 1]) {
      addPart(
        head,
        sculptedSphere(0.32, 9, 7, (x, y, z) => [x * 0.24, y * 1.08, z * 0.9]),
        hideDark,
        [s * 0.42, 0.04, -0.08],
        [0, s * 0.48, -s * 0.2]
      );
      // Curved ivory tusks
      addPart(
        head,
        taperedTube([[s * 0.16, -0.14, 0.22], [s * 0.24, -0.18, 0.5], [s * 0.2, -0.02, 0.72]], 0.058, 0.015, 10, 7),
        tuskMat
      );
      // Glowing cyan eye
      addPart(head, new THREE.SphereGeometry(0.042, 7, 5), waterGlow, [s * 0.23, 0.05, 0.22], [0, 0, 0], [1, 1, 1], false);
    }
    // Forehead glowing water crest
    addPart(head, new THREE.OctahedronGeometry(0.115, 0), waterGlow, [0, 0.16, 0.3], [0, 0, 0], [0.9, 1.25, 0.45], false);

    // Articulated S-curved trunk
    const trunk = new THREE.Group();
    trunk.position.set(0, -0.05, 0.28);
    addPart(
      trunk,
      taperedTube([[0, 0, 0], [0, -0.14, 0.28], [0, -0.1, 0.58], [0, 0.12, 0.74]], 0.135, 0.068, 12, 8),
      hide
    );
    addPart(trunk, new THREE.TorusGeometry(0.08, 0.022, 6, 12), goldTrim, [0, -0.11, 0.48], [0.3, 0, 0]);
    head.add(trunk);
    rig.add(head);
    ud.parts.trunk = trunk;

    // 4 pillar-like elephant legs
    const legs = [];
    for (const [lx, lz, phase] of [
      [-0.29, 0.28, 0],
      [0.29, 0.28, Math.PI],
      [-0.29, -0.34, Math.PI],
      [0.29, -0.34, 0],
    ]) {
      const leg = createLeg(0.56, 0.135, 0.12, hideDark, tuskMat);
      leg.position.set(lx, 0.56, lz);
      leg.userData.phase = phase;
      rig.add(leg);
      legs.push(leg);
    }
    ud.parts.legs = legs;
  } else if (typeId === 'deer') {
    // -------------------------------------------------------------------------
    // 6. 円鹿 (Round Deer) — Noble spirit stag w/ curved neck, branching jade-gold antlers & RCT orb
    // -------------------------------------------------------------------------
    const coat = makeMat(0xdfd3bc, 0.64, 0.04);
    const chest = makeMat(0xf8f4ea, 0.68, 0.04);
    const ropeMat = makeMat(0xc99c4a, 0.6, 0.22);
    const antlerMat = makeMat(0x6affc2, 0.2, 0.16, 0x3ef2a4, 2.7);
    const hoofMat = makeMat(0x282320, 0.72, 0.12);

    // Graceful stag torso
    addPart(
      rig,
      sculptedSphere(0.27, 12, 9, (x, y, z) => [x * 0.82, y * 0.88, z * 1.68]),
      coat,
      [0, 0.76, -0.04]
    );
    // Shrine rope collar (注連縄) fitted snugly around neck base
    addPart(rig, new THREE.TorusGeometry(0.175, 0.036, 7, 16), ropeMat, [0, 0.94, 0.27], [1.2, 0, 0]);
    // Arched graceful neck
    addPart(rig, taperedTube([[0, 0.84, 0.24], [0, 1.12, 0.36], [0, 1.38, 0.42]], 0.155, 0.105, 8, 8), chest);

    // Sculpted noble stag head & snout
    const head = new THREE.Group();
    head.position.set(0, 1.4, 0.44);
    addPart(head, sculptedSphere(0.16, 10, 8, (x, y, z) => [x * 0.88, y * 0.84, z * 1.25]), coat);
    addPart(head, taperedTube([[0, -0.02, 0.1], [0, -0.06, 0.34]], 0.088, 0.048, 6, 7), coat);
    for (const s of [-1, 1]) {
      addPart(head, new THREE.ConeGeometry(0.048, 0.18, 5), coat, [s * 0.13, 0.12, -0.02], [-0.25, 0, -s * 0.75]);
      addPart(head, new THREE.SphereGeometry(0.032, 7, 5), antlerMat, [s * 0.11, 0.04, 0.14], [0, 0, 0], [1, 1, 1], false);
      // Branching glowing sacred antlers (main curved beam + 2 tines)
      addPart(
        head,
        taperedTube(
          [[s * 0.06, 0.12, 0.0], [s * 0.24, 0.36, -0.04], [s * 0.38, 0.62, 0.02], [s * 0.32, 0.82, 0.1]],
          0.036,
          0.014,
          10,
          6
        ),
        antlerMat,
        [0, 0, 0],
        [0, 0, 0],
        [1, 1, 1],
        false
      );
      addPart(
        head,
        taperedTube([[s * 0.22, 0.34, -0.02], [s * 0.28, 0.5, 0.22]], 0.024, 0.01, 6, 5),
        antlerMat,
        [0, 0, 0],
        [0, 0, 0],
        [1, 1, 1],
        false
      );
      addPart(
        head,
        taperedTube([[s * 0.34, 0.56, 0.0], [s * 0.5, 0.72, -0.1]], 0.022, 0.01, 6, 5),
        antlerMat,
        [0, 0, 0],
        [0, 0, 0],
        [1, 1, 1],
        false
      );
    }
    rig.add(head);

    // Floating Reverse Cursed Technique orb + ring between antlers
    const orb = new THREE.Group();
    orb.position.set(0, 1.92, 0.44);
    addPart(orb, new THREE.OctahedronGeometry(0.14, 0), antlerMat, [0, 0, 0], [0, 0, 0], [1, 1, 1], false);
    addPart(orb, new THREE.TorusGeometry(0.24, 0.02, 6, 16), antlerMat, [0, 0, 0], [Math.PI / 2, 0, 0], [1, 1, 1], false);
    rig.add(orb);
    ud.parts.orb = orb;

    // 4 slender articulated stag legs
    const legs = [];
    for (const [lx, lz, phase] of [
      [-0.14, 0.26, 0],
      [0.14, 0.26, Math.PI],
      [-0.14, -0.32, Math.PI],
      [0.14, -0.32, 0],
    ]) {
      const leg = createLeg(0.68, 0.062, 0.038, coat, hoofMat);
      leg.position.set(lx, 0.68, lz);
      leg.userData.phase = phase;
      rig.add(leg);
      legs.push(leg);
    }
    ud.parts.legs = legs;
  } else if (typeId === 'serpent') {
    // -------------------------------------------------------------------------
    // 7. 大蛇 (Great Serpent / Orochi) — Coiled S-curve shadow python w/ hood crest, fangs & glowing golden-crimson eyes
    // -------------------------------------------------------------------------
    const scaleDark = makeMat(0x1b2738, 0.56, 0.14);
    const bellyMat = makeMat(0xcfd8e3, 0.72, 0.05);
    const crestMat = makeMat(0x2d4a5e, 0.6, 0.12);
    const eyeMat = makeMat(0xffc940, 0.14, 0.1, 0xff8818, 3.2);
    const fangMat = makeMat(0xf5f5f5, 0.35, 0.05);
    const tongueMat = makeMat(0xff3864, 0.25, 0.05, 0xff1e4d, 2.4);

    // Coiled muscular S-curve body rising into a strike hood
    const bodyPts = [
      [-0.22, 0.14, -0.74],
      [0.36, 0.16, -0.52],
      [0.42, 0.18, -0.1],
      [-0.24, 0.22, 0.08],
      [-0.14, 0.56, 0.02],
      [0.0, 1.02, 0.18],
      [0.0, 1.24, 0.42],
    ];
    addPart(rig, taperedTube(bodyPts, 0.055, 0.19, 22, 9), scaleDark);
    // Pale ventral scales along raised neck
    addPart(
      rig,
      taperedTube([[-0.12, 0.48, 0.12], [0.0, 0.94, 0.28], [0.0, 1.15, 0.46]], 0.11, 0.095, 10, 7),
      bellyMat
    );
    // Flared cobra/serpent neck hood plates
    for (const s of [-1, 1]) {
      addPart(
        rig,
        sculptedSphere(0.18, 8, 6, (x, y, z) => [x * 0.48, y * 1.45, z * 0.75]),
        crestMat,
        [s * 0.16, 1.02, 0.24],
        [0.18, s * 0.35, -s * 0.28]
      );
    }

    // Angular viper head + jaw + fangs + forked tongue
    const head = new THREE.Group();
    head.position.set(0, 1.26, 0.44);
    addPart(
      head,
      sculptedSphere(0.2, 11, 8, (x, y, z) => [x * 1.12 * (z > 0 ? 0.72 : 1.08), y * 0.68, z * 1.45]),
      scaleDark,
      [0, 0.02, 0.08]
    );
    // Lower jaw
    addPart(head, taperedTube([[0, -0.07, 0.02], [0, -0.1, 0.36]], 0.11, 0.045, 6, 7), bellyMat);
    // Twin curved fangs + glowing amber eyes + forked tongue
    for (const s of [-1, 1]) {
      addPart(head, new THREE.ConeGeometry(0.024, 0.11, 5), fangMat, [s * 0.07, -0.05, 0.3], [Math.PI, 0, 0]);
      addPart(head, new THREE.BoxGeometry(0.085, 0.036, 0.04), eyeMat, [s * 0.12, 0.06, 0.14], [0, s * 0.45, -s * 0.22], [1, 1, 1], false);
      // Horned brow ridge
      addPart(head, new THREE.ConeGeometry(0.04, 0.16, 5), crestMat, [s * 0.14, 0.12, -0.06], [-0.55, 0, -s * 0.45]);
    }
    addPart(head, taperedTube([[0, -0.05, 0.34], [0, -0.06, 0.56]], 0.018, 0.008, 5, 5), tongueMat, [0, 0, 0], [0, 0, 0], [1, 1, 1], false);
    rig.add(head);
    ud.parts.head = head;
  } else if (typeId === 'ox') {
    // -------------------------------------------------------------------------
    // 8. 貫牛 (Piercing Ox / Kangyu) — Hulking armored shadow bull w/ massive curved golden-ivory horns
    // -------------------------------------------------------------------------
    const hide = makeMat(0x1f2233, 0.72, 0.14);
    const hideShoulder = makeMat(0x2e3148, 0.68, 0.18);
    const hornBase = makeMat(0xeae2cf, 0.45, 0.12);
    const hornGlow = makeMat(0xffc048, 0.2, 0.35, 0xff8c1a, 2.8);
    const eyeMat = makeMat(0xff5232, 0.14, 0.1, 0xff2c12, 3.2);
    const hoofMat = makeMat(0x15141a, 0.6, 0.25);

    // Massive muscular bull torso with towering shoulder hump
    addPart(
      rig,
      sculptedSphere(0.42, 13, 10, (x, y, z) => {
        const hump = z > 0 ? 1.24 : 0.9;
        return [x * 0.96 * hump, y * 0.92 * hump + (z > 0.05 ? 0.1 : 0), z * 1.48];
      }),
      hide,
      [0, 0.78, -0.04]
    );
    // Broad ceremonial shoulder mantle & shadow crest
    addPart(
      rig,
      sculptedSphere(0.4, 10, 8, (x, y, z) => [x * 1.15, y * 0.85, z * 0.88]),
      hideShoulder,
      [0, 0.96, 0.24]
    );

    // Low charging bull head + nose ring + colossal forward-sweeping piercing horns!
    const head = new THREE.Group();
    head.position.set(0, 0.86, 0.66);
    addPart(head, sculptedSphere(0.28, 11, 8, (x, y, z) => [x * 0.94, y * 0.96, z * 1.22]), hide);
    addPart(head, new THREE.TorusGeometry(0.085, 0.022, 6, 14), hornGlow, [0, -0.1, 0.33], [0.25, 0, 0], [1, 1, 1], false);
    for (const s of [-1, 1]) {
      // Sweeping massive piercing horns
      addPart(
        head,
        taperedTube(
          [[s * 0.16, 0.16, 0.02], [s * 0.44, 0.22, 0.14], [s * 0.56, 0.36, 0.42], [s * 0.44, 0.52, 0.76]],
          0.088,
          0.018,
          12,
          7
        ),
        hornBase
      );
      // Glowing pierced energy ring on each horn
      addPart(head, new THREE.TorusGeometry(0.068, 0.022, 6, 12), hornGlow, [s * 0.52, 0.34, 0.4], [0.4, s * 0.4, 0], [1, 1, 1], false);
      // Burning eyes + ears
      addPart(head, new THREE.BoxGeometry(0.09, 0.042, 0.04), eyeMat, [s * 0.17, 0.04, 0.22], [0, s * 0.42, -s * 0.22], [1, 1, 1], false);
      addPart(head, new THREE.ConeGeometry(0.065, 0.2, 5), hide, [s * 0.26, 0.08, -0.08], [0, 0, -s * 1.25]);
    }
    rig.add(head);
    ud.parts.head = head;

    // 4 heavy charging legs
    const legs = [];
    for (const [lx, lz, phase] of [
      [-0.27, 0.34, 0],
      [0.27, 0.34, Math.PI],
      [-0.25, -0.4, Math.PI],
      [0.25, -0.4, 0],
    ]) {
      const leg = createLeg(0.58, 0.125, 0.095, hide, hoofMat);
      leg.position.set(lx, 0.58, lz);
      leg.userData.phase = phase;
      rig.add(leg);
      legs.push(leg);
    }
    ud.parts.legs = legs;

    // Whip tail
    const tail = new THREE.Group();
    tail.position.set(0, 0.82, -0.62);
    addPart(tail, taperedTube([[0, 0, 0], [0, -0.14, -0.22], [0, -0.34, -0.3]], 0.055, 0.024, 7, 6), hideShoulder);
    rig.add(tail);
    ud.parts.tail = tail;
  } else if (typeId === 'mahoraga') {
    // -------------------------------------------------------------------------
    // 7. 魔虚羅 (Eight-Handled Sword Divergent Sila Divine General Mahoraga)
    //    Heroic sculpted deity silhouette, pleated hakama, winged head, Sword of Extermination, golden Dharma wheel
    // -------------------------------------------------------------------------
    const ivory = makeMat(0xefeae0, 0.48, 0.1, 0x3b2c14, 0.26);
    const hakamaMat = makeMat(0x181a28, 0.84, 0.08);
    const ropeMat = makeMat(0xe0d6c0, 0.72, 0.06);
    const gold = makeMat(0xffcc48, 0.22, 0.72, 0xffaa20, 2.9);
    const bladeMat = makeMat(0xfff0b2, 0.15, 0.55, 0xffbe38, 3.6);

    // Flared traditional pleated hakama (LatheGeometry + vertical pleat ribs)
    const hakamaProfile = [
      [0.64, 0.04],
      [0.58, 0.36],
      [0.46, 0.72],
      [0.36, 1.02],
      [0.3, 1.12],
    ];
    addPart(rig, latheGeo(hakamaProfile, 12), hakamaMat);
    // Thick shrine shimenawa obi sash around waist
    addPart(rig, new THREE.TorusGeometry(0.36, 0.085, 8, 18), ropeMat, [0, 1.08, 0], [Math.PI / 2, 0, 0]);

    // Heroic V-taper sculpted muscular torso
    const torsoGeo = sculptedSphere(0.42, 13, 10, (x, y, z) => {
      const vTaper = 0.78 + Math.max(0, y + 0.42) * 0.68;
      return [x * 1.18 * vTaper, y * 1.18, z * 0.72 * vTaper];
    });
    addPart(rig, torsoGeo, ivory, [0, 1.56, 0]);
    // Sculpted deltoid shoulders
    for (const s of [-1, 1]) {
      addPart(rig, new THREE.SphereGeometry(0.24, 10, 8), ivory, [s * 0.58, 1.84, 0]);
    }

    // Iconic Mahoraga head: swept-back elongated crest + twin pairs of eye-wings + fanged jaw
    const head = new THREE.Group();
    head.position.set(0, 2.14, 0.06);
    addPart(head, sculptedSphere(0.22, 11, 9, (x, y, z) => [x * 0.88, y * 1.12, z * 1.08]), ivory);
    // Long swept-back head tail crest
    addPart(
      head,
      taperedTube([[0, 0.14, -0.06], [0, 0.24, -0.44], [0, 0.04, -0.82], [0, -0.22, -0.96]], 0.145, 0.032, 12, 8),
      ivory
    );
    // Iconic twin pairs of white wing-like eye guards!
    for (const s of [-1, 1]) {
      addPart(head, taperedTube([[s * 0.12, 0.06, 0.12], [s * 0.42, 0.16, 0.04], [s * 0.62, 0.28, -0.14]], 0.068, 0.018, 8, 6), ivory);
      addPart(head, taperedTube([[s * 0.12, -0.02, 0.12], [s * 0.36, 0.02, 0.02], [s * 0.52, 0.06, -0.14]], 0.052, 0.014, 7, 5), ivory);
    }
    rig.add(head);

    // Muscular left arm
    const leftArm = new THREE.Group();
    leftArm.position.set(-0.62, 1.82, 0.02);
    addPart(leftArm, taperedTube([[0, 0, 0], [-0.08, -0.38, 0.1], [-0.04, -0.74, 0.28]], 0.145, 0.11, 8, 8), ivory);
    addPart(leftArm, new THREE.DodecahedronGeometry(0.14, 0), ivory, [-0.04, -0.8, 0.32]);
    rig.add(leftArm);

    // Right arm fused with glowing golden Sword of Extermination (退魔の剣)
    const swordArm = new THREE.Group();
    swordArm.position.set(0.62, 1.82, 0.02);
    addPart(swordArm, taperedTube([[0, 0, 0], [0.08, -0.38, 0.12], [0.04, -0.68, 0.34]], 0.145, 0.115, 8, 8), ivory);
    // Hand guard + sweeping radiant blade
    addPart(swordArm, new THREE.TorusGeometry(0.16, 0.04, 6, 12), gold, [0.06, -0.64, 0.36], [0, Math.PI / 2, 0]);
    addPart(
      swordArm,
      taperedTube([[0.06, -0.64, 0.42], [0.08, -0.66, 1.15], [0.04, -0.58, 1.98]], 0.095, 0.015, 10, 6),
      bladeMat,
      [0, 0, 0],
      [0, 0, 0],
      [0.45, 1.35, 1.0],
      false
    );
    rig.add(swordArm);
    ud.parts.swordArm = swordArm;

    // Iconic floating 8-handled golden Dharma wheel (八握剣法輪)
    const wheel = new THREE.Group();
    wheel.position.set(0, 2.86, -0.18);
    addPart(wheel, new THREE.TorusGeometry(0.68, 0.068, 8, 24), gold, [0, 0, 0], [Math.PI / 2, 0, 0], [1, 1, 1], false);
    addPart(wheel, new THREE.TorusGeometry(0.24, 0.045, 7, 16), gold, [0, 0, 0], [Math.PI / 2, 0, 0], [1, 1, 1], false);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const spoke = new THREE.Group();
      spoke.rotation.y = a;
      addPart(spoke, new THREE.CylinderGeometry(0.032, 0.036, 0.92, 6), gold, [0, 0, 0.46], [Math.PI / 2, 0, 0], [1, 1, 1], false);
      addPart(spoke, new THREE.SphereGeometry(0.105, 8, 6), gold, [0, 0, 0.9], [0, 0, 0], [1, 1, 1], false);
      wheel.add(spoke);
    }
    rig.add(wheel);
    ud.parts.wheel = wheel;
  }

  ud.flashMats = collectFlashMats(rig);
  root.userData = ud;
  return root;
}

// =============================================================================
// CURSED SPIRIT ENEMIES (4 MINIATURE MONSTER FIGURINES)
// =============================================================================
export function createEnemyModel(typeId) {
  const root = new THREE.Group();
  const rig = new THREE.Group();
  root.add(rig);

  const ud = {
    typeId,
    rig,
    parts: {},
    baseY: 0,
  };

  if (typeId === 'swarm') {
    // -------------------------------------------------------------------------
    // 蠅頭・群れ (Fly-Head Swarm) — Cluster of 3 tiny buzzing cursed mites
    // -------------------------------------------------------------------------
    ud.baseY = 0.46;
    rig.position.y = ud.baseY;
    const bodyMat = makeMat(0x2d3a24, 0.72, 0.12);
    const wingMat = makeMat(0x8aa892, 0.35, 0.15, 0x264430, 0.5);
    const eyeMat = makeMat(0xe8ff44, 0.12, 0.1, 0xc8ff1a, 3.2);
    const flies = [];
    for (const [fx, fy, fz, ph] of [
      [0, 0.12, 0.08, 0],
      [-0.22, -0.05, -0.14, 2.1],
      [0.22, 0.02, -0.12, 4.2],
    ]) {
      const f = new THREE.Group();
      f.position.set(fx, fy, fz);
      f.userData.phase = ph;
      addPart(f, sculptedSphere(0.14, 8, 6, (x, y, z) => [x * 0.95, y * 0.85, z * 1.25]), bodyMat);
      addPart(f, new THREE.BoxGeometry(0.13, 0.04, 0.04), eyeMat, [0, 0.03, 0.14], [0, 0, 0], [1, 1, 1], false);
      for (const s of [-1, 1]) {
        addPart(f, new THREE.BoxGeometry(0.24, 0.02, 0.11), wingMat, [s * 0.16, 0.09, -0.02], [0.2, 0, s * 0.35], [1, 1, 1], false);
      }
      rig.add(f);
      flies.push(f);
    }
    ud.parts.flies = flies;
  } else if (typeId === 'armored') {
    // -------------------------------------------------------------------------
    // 重装鎧呪霊 (Armored Iron-Shell Juggernaut) — Heavy samurai carapace + glowing crimson visor
    // -------------------------------------------------------------------------
    const iron = makeMat(0x282d3b, 0.46, 0.58);
    const plate = makeMat(0x475066, 0.38, 0.64);
    const trim = makeMat(0x8e6b32, 0.36, 0.65);
    const visor = makeMat(0xff4258, 0.12, 0.1, 0xff1e38, 3.4);

    // Broad armored domed torso + layered waist plates
    addPart(rig, sculptedSphere(0.48, 12, 9, (x, y, z) => [x * 1.12, y * 0.96, z * 0.94]), iron, [0, 0.82, 0]);
    addPart(rig, latheGeo([[0.48, 0], [0.44, 0.25], [0.36, 0.42]], 10), plate, [0, 0.34, 0]);
    // Heavy kabuto helmet + glowing visor slit
    addPart(rig, latheGeo([[0.32, 0], [0.3, 0.22], [0.22, 0.36], [0.04, 0.42]], 10), plate, [0, 1.18, 0.04]);
    addPart(rig, new THREE.BoxGeometry(0.26, 0.055, 0.06), visor, [0, 1.24, 0.3], [0, 0, 0], [1, 1, 1], false);
    addPart(rig, new THREE.BoxGeometry(0.42, 0.06, 0.06), trim, [0, 1.46, 0.14], [0, 0, 0.22]);
    // Massive curved shoulder shields (大袖)
    for (const s of [-1, 1]) {
      addPart(rig, new THREE.BoxGeometry(0.22, 0.56, 0.54), plate, [s * 0.56, 0.94, 0.02], [0, 0, -s * 0.22]);
      addPart(rig, new THREE.BoxGeometry(0.24, 0.08, 0.56), trim, [s * 0.56, 1.16, 0.02], [0, 0, -s * 0.22]);
    }
    const legs = [];
    for (const [lx, phase] of [[-0.22, 0], [0.22, Math.PI]]) {
      const leg = createLeg(0.42, 0.13, 0.12, iron, plate);
      leg.position.set(lx, 0.42, 0);
      leg.userData.phase = phase;
      rig.add(leg);
      legs.push(leg);
    }
    ud.parts.legs = legs;
    // Front tower shield arm
    const weaponArm = new THREE.Group();
    weaponArm.position.set(0.48, 0.82, 0.34);
    addPart(weaponArm, new THREE.BoxGeometry(0.44, 0.72, 0.14), iron);
    addPart(weaponArm, new THREE.BoxGeometry(0.32, 0.58, 0.16), trim);
    rig.add(weaponArm);
    ud.parts.weapon = weaponArm;
  } else if (typeId === 'shaman') {
    // -------------------------------------------------------------------------
    // 呪癒術霊 (Curse Healer Shaman) — Tall floating spirit priest w/ emerald-violet healing staff
    // -------------------------------------------------------------------------
    ud.baseY = 0.32;
    rig.position.y = ud.baseY;
    const robe = makeMat(0x1f3a36, 0.76, 0.08);
    const sash = makeMat(0x521d46, 0.7, 0.1);
    const mask = makeMat(0xe8dfd0, 0.52, 0.08);
    const healGlow = makeMat(0x4effa6, 0.12, 0.1, 0x22e88a, 3.3);

    addPart(rig, latheGeo([[0.38, 0], [0.3, 0.42], [0.25, 0.95], [0.18, 1.18]], 12), robe);
    addPart(rig, new THREE.TorusGeometry(0.26, 0.055, 6, 14), sash, [0, 0.85, 0], [Math.PI / 2, 0, 0]);
    // White ritual mask + wide sedge hat (笠)
    addPart(rig, new THREE.SphereGeometry(0.18, 9, 8), mask, [0, 1.28, 0.05]);
    addPart(rig, new THREE.ConeGeometry(0.48, 0.24, 10), robe, [0, 1.52, 0]);
    addPart(rig, new THREE.BoxGeometry(0.14, 0.04, 0.04), healGlow, [0, 1.29, 0.22], [0, 0, 0], [1, 1, 1], false);
    // Healing staff + orbiting emerald orbs
    const orb = new THREE.Group();
    orb.position.set(0.34, 0.95, 0.24);
    addPart(orb, new THREE.CylinderGeometry(0.032, 0.036, 1.55, 6), sash, [0, -0.1, 0]);
    addPart(orb, new THREE.OctahedronGeometry(0.16, 0), healGlow, [0, 0.72, 0], [0, 0, 0], [1, 1, 1], false);
    addPart(orb, new THREE.TorusGeometry(0.24, 0.025, 6, 14), healGlow, [0, 0.72, 0], [0.4, 0, 0], [1, 1, 1], false);
    rig.add(orb);
    ud.parts.orb = orb;
  } else if (typeId === 'melee') {
    // -------------------------------------------------------------------------
    // 8. 近接呪霊 (Oni Grunt) — Hunched sculpted oni w/ curved horns & studded kanabo club
    // -------------------------------------------------------------------------
    const skin = makeMat(0x3a204a, 0.78, 0.08);
    const cloth = makeMat(0x281822, 0.88, 0.05);
    const horn = makeMat(0xd4c4a8, 0.56, 0.08);
    const iron = makeMat(0x2c2533, 0.5, 0.42);
    const eye = makeMat(0xff4290, 0.15, 0.1, 0xff2278, 3.0);

    // Hunched muscular oni torso
    addPart(
      rig,
      sculptedSphere(0.34, 11, 9, (x, y, z) => [x * 0.96, y * 1.05, z * 0.88 + (y > 0 ? 0.08 : 0)]),
      skin,
      [0, 0.7, 0]
    );
    // Tattered loincloth
    addPart(rig, latheGeo([[0.32, 0], [0.28, 0.24], [0.24, 0.34]], 9), cloth, [0, 0.28, 0]);

    // Fierce horned oni head
    const head = new THREE.Group();
    head.position.set(0, 1.12, 0.12);
    addPart(head, sculptedSphere(0.22, 10, 8, (x, y, z) => [x * 1.06, y * 0.92, z * 1.02]), skin);
    for (const s of [-1, 1]) {
      addPart(
        head,
        taperedTube([[s * 0.1, 0.14, 0.05], [s * 0.19, 0.32, 0.12], [s * 0.16, 0.44, 0.06]], 0.048, 0.012, 8, 6),
        horn
      );
      addPart(head, new THREE.BoxGeometry(0.085, 0.04, 0.04), eye, [s * 0.095, 0.03, 0.2], [0, s * 0.25, -s * 0.22], [1, 1, 1], false);
    }
    rig.add(head);

    // Articulated legs
    const legs = [];
    for (const [lx, phase] of [[-0.17, 0], [0.17, Math.PI]]) {
      const leg = createLeg(0.42, 0.095, 0.075, skin, cloth);
      leg.position.set(lx, 0.42, 0);
      leg.userData.phase = phase;
      rig.add(leg);
      legs.push(leg);
    }
    ud.parts.legs = legs;

    // Right arm wielding studded kanabo club
    const weaponArm = new THREE.Group();
    weaponArm.position.set(0.36, 0.88, 0.08);
    addPart(weaponArm, taperedTube([[0, 0, 0], [0.08, -0.24, 0.16]], 0.085, 0.065, 6, 7), skin);
    const club = new THREE.Group();
    club.position.set(0.08, -0.22, 0.2);
    club.rotation.x = 0.72;
    addPart(club, latheGeo([[0.035, -0.2], [0.05, 0.05], [0.11, 0.48], [0.085, 0.62], [0.01, 0.68]], 8), iron);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      addPart(club, new THREE.ConeGeometry(0.028, 0.08, 4), horn, [Math.cos(a) * 0.1, 0.36 + (i % 2) * 0.14, Math.sin(a) * 0.1], [0, 0, -Math.PI / 2]);
    }
    weaponArm.add(club);
    rig.add(weaponArm);
    ud.parts.weapon = weaponArm;
  } else if (typeId === 'ranged') {
    // -------------------------------------------------------------------------
    // 9. 遠距離呪霊 (Floating Caster) — Sculpted draped shroud, glowing eye-slit & orbiting talismans
    // -------------------------------------------------------------------------
    ud.baseY = 0.38;
    rig.position.y = ud.baseY;
    const cloak = makeMat(0x4b1538, 0.78, 0.08);
    const trim = makeMat(0x230a1c, 0.86, 0.08);
    const orbMat = makeMat(0xff4a78, 0.12, 0.1, 0xff1e56, 3.4);
    const paperMat = makeMat(0xe8d5b2, 0.6, 0.05, 0xff426a, 0.9);

    // Flared floating ceremonial robe (LatheGeometry)
    const robeProfile = [
      [0.44, 0.0],
      [0.36, 0.28],
      [0.29, 0.64],
      [0.34, 0.88],
      [0.22, 1.02],
      [0.08, 1.08],
    ];
    addPart(rig, latheGeo(robeProfile, 12), cloak);
    // Pointed draped hood + shadowed face slit
    addPart(rig, latheGeo([[0.25, 0.92], [0.27, 1.14], [0.16, 1.38], [0.02, 1.5]], 10), cloak, [0, 0, -0.02], [-0.14, 0, 0]);
    addPart(rig, new THREE.SphereGeometry(0.16, 8, 7), trim, [0, 1.12, 0.08]);
    addPart(rig, new THREE.BoxGeometry(0.17, 0.048, 0.05), orbMat, [0, 1.13, 0.22], [0, 0, 0], [1, 1, 1], false);

    // Raised flowing sleeves
    for (const s of [-1, 1]) {
      addPart(rig, taperedTube([[s * 0.22, 0.84, 0.04], [s * 0.28, 0.72, 0.32]], 0.11, 0.075, 6, 7), trim);
    }

    // Orbiting cursed energy core + 3 floating paper talismans (呪符)
    const orb = new THREE.Group();
    orb.position.set(0, 0.74, 0.54);
    addPart(orb, new THREE.OctahedronGeometry(0.15, 0), orbMat, [0, 0, 0], [0, 0, 0], [1, 1, 1], false);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      addPart(orb, new THREE.BoxGeometry(0.11, 0.22, 0.02), paperMat, [Math.cos(a) * 0.34, 0, Math.sin(a) * 0.34], [0, -a, 0], [1, 1, 1], false);
    }
    rig.add(orb);
    ud.parts.orb = orb;
  } else if (typeId === 'fast') {
    // -------------------------------------------------------------------------
    // 10. 高速突破呪霊 (Sprinter Hound-Crawler) — Sleek bone-masked spider-hound
    // -------------------------------------------------------------------------
    const body = makeMat(0x631526, 0.65, 0.14);
    const skull = makeMat(0xe5dbc8, 0.55, 0.08);
    const eye = makeMat(0xffa82e, 0.15, 0.1, 0xff6e12, 3.4);

    // Low aerodynamic spine torso
    addPart(
      rig,
      sculptedSphere(0.24, 10, 8, (x, y, z) => [x * 0.82, y * 0.62, z * 1.95]),
      body,
      [0, 0.36, 0]
    );
    // Jagged dorsal bone spines
    for (let i = 0; i < 4; i++) {
      addPart(rig, new THREE.ConeGeometry(0.048, 0.18, 4), skull, [0, 0.52, 0.26 - i * 0.18], [-0.45, 0, 0]);
    }
    // Angular bone mask snout + glowing orange eyes
    addPart(rig, new THREE.ConeGeometry(0.18, 0.44, 5), skull, [0, 0.4, 0.54], [Math.PI / 2, 0, 0]);
    addPart(rig, new THREE.BoxGeometry(0.19, 0.042, 0.05), eye, [0, 0.44, 0.52], [0, 0, 0], [1, 1, 1], false);
    // Whip-like tail
    addPart(rig, taperedTube([[0, 0.38, -0.4], [0, 0.48, -0.78]], 0.05, 0.014, 6, 5), body);

    // 4 agile angled crawler legs
    const legs = [];
    for (const [lx, lz, phase] of [
      [-0.24, 0.26, 0],
      [0.24, 0.26, Math.PI],
      [-0.24, -0.24, Math.PI],
      [0.24, -0.24, 0],
    ]) {
      const leg = new THREE.Group();
      leg.position.set(lx, 0.36, lz);
      const dir = lx > 0 ? 1 : -1;
      addPart(leg, taperedTube([[0, 0, 0], [dir * 0.18, 0.08, 0.04], [dir * 0.24, -0.34, 0.08]], 0.048, 0.022, 6, 5), body);
      leg.userData.phase = phase;
      rig.add(leg);
      legs.push(leg);
    }
    ud.parts.legs = legs;
  } else {
    // -------------------------------------------------------------------------
    // 11. 特級呪霊ボス (Special-Grade Demon Oni Boss) — Massive 4-horned armored demon w/ molten chest core
    // -------------------------------------------------------------------------
    const obsidian = makeMat(0x20102a, 0.62, 0.2);
    const armor = makeMat(0x331628, 0.48, 0.42);
    const molten = makeMat(0xff3856, 0.12, 0.1, 0xff163a, 3.6);
    const horn = makeMat(0xebdcc0, 0.48, 0.1);
    const gold = makeMat(0xc98b32, 0.35, 0.65);

    // Colossal muscular V-taper demon torso
    addPart(
      rig,
      sculptedSphere(0.62, 14, 11, (x, y, z) => {
        const broad = 0.8 + Math.max(0, y + 0.5) * 0.58;
        return [x * 1.15 * broad, y * 1.12, z * 0.82 * broad];
      }),
      obsidian,
      [0, 1.38, 0]
    );
    // Glowing molten ribcage core
    addPart(rig, new THREE.OctahedronGeometry(0.28, 0), molten, [0, 1.36, 0.46], [0, 0, 0], [1.15, 1.35, 0.55], false);
    for (const dy of [-0.18, 0, 0.18]) {
      addPart(rig, new THREE.TorusGeometry(0.36, 0.032, 6, 14, Math.PI * 0.7), molten, [0, 1.36 + dy, 0.3], [0, -Math.PI * 0.35, 0], [1, 1, 1], false);
    }

    // Cracked samurai shoulder pauldrons (大袖) + war waist skirt
    for (const s of [-1, 1]) {
      addPart(rig, sculptedSphere(0.36, 9, 7, (x, y, z) => [x * 1.1, y * 0.65, z * 1.05]), armor, [s * 0.78, 1.78, 0], [0, 0, -s * 0.38]);
      addPart(rig, new THREE.TorusGeometry(0.32, 0.035, 6, 12), gold, [s * 0.78, 1.72, 0], [Math.PI / 2, -s * 0.35, 0]);
    }
    addPart(rig, latheGeo([[0.64, 0.52], [0.52, 0.88], [0.46, 1.02]], 10), armor);

    // Ferocious 4-horned demon head
    const head = new THREE.Group();
    head.position.set(0, 2.08, 0.14);
    addPart(head, sculptedSphere(0.32, 11, 9, (x, y, z) => [x * 1.05, y * 0.96, z * 1.02]), obsidian);
    for (const s of [-1, 1]) {
      // Main grand curved horns + secondary lower horns
      addPart(head, taperedTube([[s * 0.16, 0.18, 0.04], [s * 0.42, 0.48, 0.12], [s * 0.36, 0.82, -0.02]], 0.088, 0.018, 10, 7), horn);
      addPart(head, taperedTube([[s * 0.22, 0.06, -0.04], [s * 0.44, 0.2, -0.14]], 0.05, 0.014, 7, 6), horn);
      addPart(head, new THREE.BoxGeometry(0.14, 0.06, 0.06), molten, [s * 0.14, 0.05, 0.29], [0, s * 0.28, -s * 0.25], [1, 1, 1], false);
    }
    rig.add(head);

    // Massive articulated legs
    const legs = [];
    for (const [lx, phase] of [[-0.34, 0], [0.34, Math.PI]]) {
      const leg = createLeg(0.76, 0.18, 0.14, obsidian, armor);
      leg.position.set(lx, 0.76, 0);
      leg.userData.phase = phase;
      rig.add(leg);
      legs.push(leg);
    }
    ud.parts.legs = legs;

    // Right arm wielding colossal glowing obsidian war-mace
    const weaponArm = new THREE.Group();
    weaponArm.position.set(0.84, 1.66, 0.08);
    addPart(weaponArm, taperedTube([[0, 0, 0], [0.1, -0.45, 0.24]], 0.17, 0.13, 7, 8), obsidian);
    const mace = new THREE.Group();
    mace.position.set(0.12, -0.42, 0.28);
    mace.rotation.x = 0.65;
    addPart(mace, latheGeo([[0.07, -0.35], [0.09, 0.25], [0.24, 0.95], [0.2, 1.32], [0.02, 1.48]], 8), armor);
    addPart(mace, new THREE.TorusGeometry(0.24, 0.04, 6, 12), molten, [0, 0.95, 0], [Math.PI / 2, 0, 0], [1, 1, 1], false);
    weaponArm.add(mace);
    rig.add(weaponArm);
    ud.parts.weapon = weaponArm;

    // Sinister crimson curse halo orbiting behind boss
    const aura = addPart(rig, new THREE.TorusGeometry(0.95, 0.035, 6, 24), molten, [0, 1.6, -0.25], [0.15, 0, 0], [1, 1, 1], false);
    ud.parts.aura = aura;
  }

  ud.flashMats = collectFlashMats(rig);
  root.userData = ud;
  return root;
}

// =============================================================================
// ANIMATIONS (Articulated limbs, wings, tongue, trunk, Dharma wheel, talismans)
// =============================================================================
export function animateShikigami(mesh, dt, elapsed, state = {}) {
  const ud = mesh.userData;
  if (!ud || !ud.rig) return;
  const { attackAnim = 0, summonProgress = 1, hitFlash = 0, restraining = false, targetDist = 2.2 } = state;

  const ease = 1 - Math.pow(1 - Math.min(1, summonProgress), 3);
  const sc = ud.enemyScale || 1;
  ud.rig.scale.set((0.65 + 0.35 * ease) * sc, Math.max(0.05, ease) * sc, (0.65 + 0.35 * ease) * sc);

  const bob = Math.sin(elapsed * 4.5 + mesh.id) * 0.04;
  ud.rig.position.y = ud.baseY + bob;
  ud.rig.position.z = Math.sin(attackAnim * Math.PI) * 0.28;

  // Articulated 4-leg stride on quadrupeds
  if (ud.parts.legs) {
    const freq = ud.typeId === 'dog' ? 11.5 : ud.typeId === 'ox' ? 13.0 : ud.typeId === 'elephant' ? 6.0 : 8.0;
    const amp = ud.typeId === 'dog' || ud.typeId === 'ox' ? 0.42 : 0.22;
    for (const leg of ud.parts.legs) {
      leg.rotation.x = Math.sin(elapsed * freq + leg.userData.phase + mesh.id) * amp;
    }
  }

  if (ud.typeId === 'dog') {
    if (ud.parts.tail) ud.parts.tail.rotation.y = Math.sin(elapsed * 12) * 0.38;
    if (ud.parts.head) ud.parts.head.rotation.x = -attackAnim * 0.28;
  } else if (ud.typeId === 'serpent') {
    ud.rig.rotation.y = Math.sin(elapsed * 6.5 + mesh.id) * 0.16;
    ud.rig.position.z = Math.sin(attackAnim * Math.PI) * 0.52;
    if (ud.parts.head) ud.parts.head.rotation.x = attackAnim * 0.42;
  } else if (ud.typeId === 'ox') {
    ud.rig.position.z = Math.sin(attackAnim * Math.PI) * 0.56;
    if (ud.parts.head) ud.parts.head.rotation.x = 0.18 + attackAnim * 0.36;
    if (ud.parts.tail) ud.parts.tail.rotation.y = Math.sin(elapsed * 10) * 0.3;
  } else if (ud.typeId === 'toad') {
    if (ud.parts.sac) {
      const puff = 1 + Math.sin(elapsed * 5.2) * 0.08 + attackAnim * 0.18;
      ud.parts.sac.scale.set(puff, puff, puff);
    }
    if (ud.parts.tongue) {
      const show = restraining || attackAnim > 0.25;
      ud.parts.tongue.visible = show;
      if (show) {
        const len = Math.max(0.5, targetDist - 0.45);
        ud.parts.tongue.scale.set(1, 1, len);
      }
    }
  } else if (ud.typeId === 'nue') {
    ud.rig.position.y = ud.baseY + Math.sin(elapsed * 5.2) * 0.16;
    const flap = Math.sin(elapsed * 11.5) * 0.44;
    if (ud.parts.wingL) ud.parts.wingL.rotation.z = flap;
    if (ud.parts.wingR) ud.parts.wingR.rotation.z = -flap;
    if (ud.parts.halo) ud.parts.halo.rotation.y = elapsed * 2.8;
  } else if (ud.typeId === 'rabbit' && ud.parts.bunnies) {
    for (const b of ud.parts.bunnies) {
      const hop = Math.abs(Math.sin(elapsed * 6.8 + b.userData.phase));
      b.position.y = hop * 0.24;
      b.rotation.x = (hop - 0.4) * 0.22;
    }
  } else if (ud.typeId === 'elephant' && ud.parts.trunk) {
    ud.parts.trunk.rotation.x = -attackAnim * 0.48 + Math.sin(elapsed * 3.0) * 0.09;
  } else if (ud.typeId === 'deer' && ud.parts.orb) {
    ud.parts.orb.rotation.y = elapsed * 2.6;
    ud.parts.orb.position.y = 1.92 + Math.sin(elapsed * 4.5) * 0.08;
    const s = 1 + attackAnim * 0.35;
    ud.parts.orb.scale.setScalar(s);
  } else if (ud.typeId === 'mahoraga') {
    ud.rig.position.y = Math.sin(elapsed * 3.2) * 0.06;
    if (ud.parts.wheel) {
      ud.parts.wheel.rotation.y += dt * (2.4 + attackAnim * 7.0);
    }
    if (ud.parts.swordArm) {
      ud.parts.swordArm.rotation.x = -attackAnim * 1.15;
      ud.parts.swordArm.rotation.y = Math.sin(attackAnim * Math.PI) * 0.9;
    }
  }

  applyHitFlash(ud.flashMats, hitFlash, 0xff8899);
}

// =============================================================================
// RECOLORED SHADOW ENEMY SHIKIGAMI (色違いの敵式神 & 段階巨大ボス)
// =============================================================================
export function createShadowEnemyShikigamiModel(shikiId, isBoss = false, scaleOverride = null) {
  const root = createShikigamiModel(shikiId);
  const ud = root.userData;
  const sc = scaleOverride ?? (isBoss ? 1.72 : 1.0);
  ud.isShikigamiEnemy = true;
  ud.isBossEnemy = Boolean(isBoss);
  ud.enemyScale = sc;

  // Recolor every material into unmistakable obsidian-violet + blazing crimson cursed palette
  const bodyDark = new THREE.Color(isBoss ? 0x160a1e : 0x1e1228);
  const bodyMid = new THREE.Color(isBoss ? 0x3b1230 : 0x351c3c);
  const crimsonGlow = new THREE.Color(isBoss ? 0xff2e58 : 0xff3f6c);
  const violetTint = new THREE.Color(0x6b2058);

  const seen = new Map();
  root.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    let mat = seen.get(obj.material);
    if (!mat) {
      mat = obj.material.clone();
      const origEmissive = mat.emissive ? (mat.emissiveIntensity || 0) : 0;
      if (!mat.emissive) {
        // MeshBasicMaterial (aura/glow ring/rune) -> crimson tint
        if (mat.color) mat.color.copy(crimsonGlow);
      } else if (origEmissive > 0.35) {
        // Luminous parts (eyes, antlers, Dharma wheel, halos, sacs) -> blazing crimson-magenta!
        if (mat.color) mat.color.setHex(isBoss ? 0xff6b8b : 0xff5a82);
        mat.emissive.copy(crimsonGlow);
        mat.emissiveIntensity = Math.max(2.2, origEmissive * (isBoss ? 1.35 : 1.15));
      } else {
        // Non-luminous body parts -> preserve relative luminance contrast in dark violet/obsidian
        const hsl = { h: 0, s: 0, l: 0 };
        if (mat.color) mat.color.getHSL(hsl);
        if (hsl.l > 0.55) {
          // Bright ivory/white parts (rabbit/deer/mahoraga armor) -> sinister pale-crimson plum
          if (mat.color) mat.color.copy(bodyMid).lerp(violetTint, 0.45);
          mat.emissive.setHex(isBoss ? 0x550822 : 0x320718);
          mat.emissiveIntensity = isBoss ? 0.55 : 0.32;
        } else {
          // Darker body fur/armor -> deep charred obsidian-violet with subtle crimson sheen
          if (mat.color) mat.color.copy(bodyDark).lerp(bodyMid, Math.min(1, hsl.l * 1.4));
          mat.emissive.setHex(0x220412);
          mat.emissiveIntensity = isBoss ? 0.35 : 0.18;
        }
        if (typeof mat.roughness === 'number') mat.roughness = Math.min(0.75, mat.roughness || 0.7);
      }
      seen.set(obj.material, mat);
    }
    obj.material = mat;
  });

  // Crimson cursed ground footprint ring so players recognize enemy shikigami instantly
  const ringR = isBoss ? 1.25 : 0.72;
  const footRing = new THREE.Mesh(
    new THREE.RingGeometry(ringR * 0.78, ringR, 24),
    new THREE.MeshBasicMaterial({
      color: isBoss ? 0xff2b55 : 0xff3d6b,
      transparent: true,
      opacity: isBoss ? 0.82 : 0.52,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  footRing.rotation.x = -Math.PI / 2;
  footRing.position.y = 0.04;
  root.add(footRing);

  // Giant Stage Boss gets a menacing orbiting crimson-gold halo behind its shoulders
  if (isBoss) {
    const haloMat = new THREE.MeshStandardMaterial({
      color: 0xff5a7a,
      emissive: 0xff2255,
      emissiveIntensity: 3.1,
      roughness: 0.25,
      toneMapped: false,
    });
    const aura = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.042, 6, 28), haloMat);
    aura.position.set(0, shikiId === 'mahoraga' ? 1.9 : 1.25, -0.25);
    aura.rotation.x = 0.16;
    ud.rig.add(aura);
    ud.parts.aura = aura;
  }

  // Re-collect flash materials from the cloned enemy materials
  ud.flashMats = collectFlashMats(ud.rig);
  ud.rig.scale.setScalar(sc);
  return root;
}

export function animateEnemy(mesh, dt, elapsed, state = {}) {
  const ud = mesh.userData;
  if (!ud || !ud.rig) return;
  const { attackAnim = 0, hitFlash = 0, moveSpeed = 1 } = state;

  if (ud.isShikigamiEnemy) {
    animateShikigami(mesh, dt, elapsed, {
      attackAnim,
      summonProgress: 1,
      hitFlash,
      restraining: false,
      targetDist: 2.0,
    });
    if (ud.parts.aura) {
      ud.parts.aura.rotation.z = elapsed * 1.6;
    }
    applyHitFlash(ud.flashMats, hitFlash, 0xffffff);
    return;
  }

  const walkFreq = ud.typeId === 'fast' ? 15 : ud.typeId === 'boss' ? 5.5 : 8.5;
  const stride = Math.sin(elapsed * walkFreq + mesh.id) * moveSpeed;

  ud.rig.position.y = ud.baseY + Math.abs(stride) * (ud.typeId === 'ranged' ? 0.12 : 0.08);
  ud.rig.rotation.z = stride * 0.07;
  ud.rig.position.z = Math.sin(attackAnim * Math.PI) * 0.28;

  if (ud.parts.legs) {
    const amp = ud.typeId === 'fast' ? 0.5 : 0.34;
    for (const leg of ud.parts.legs) {
      leg.rotation.x = Math.sin(elapsed * walkFreq + leg.userData.phase + mesh.id) * amp * moveSpeed;
    }
  }
  if (ud.parts.weapon) {
    ud.parts.weapon.rotation.x = -Math.sin(attackAnim * Math.PI) * 1.25;
  }
  if (ud.parts.flies) {
    for (const f of ud.parts.flies) {
      f.position.y += Math.sin(elapsed * 14 + f.userData.phase) * 0.004;
      f.rotation.z = Math.sin(elapsed * 22 + f.userData.phase) * 0.22;
    }
  }
  if (ud.parts.orb) {
    ud.parts.orb.rotation.y = elapsed * 3.8;
    if (ud.typeId !== 'shaman') {
      ud.parts.orb.position.y = 0.74 + Math.sin(elapsed * 5.0) * 0.1;
    }
  }
  if (ud.parts.aura) {
    ud.parts.aura.rotation.z = elapsed * 1.4;
  }

  applyHitFlash(ud.flashMats, hitFlash, 0xffffff);
}
