// src/vfx.js
// HDR emissive spell effects, shockwaves, lightning, water jets, and camera shake.
import * as THREE from 'three';

function hdrBasic(r, g, b, opacity = 1.0, side = THREE.FrontSide) {
  const mat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(r, g, b),
    transparent: opacity < 1.0,
    opacity,
    side,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  return mat;
}

export class VFXManager {
  constructor(scene) {
    this.scene = scene;
    this.items = [];
    this.shakeAmount = 0;
    this._shakeVec = new THREE.Vector3();

    // Shared unit geometries
    this._ringGeo = new THREE.RingGeometry(0.72, 1.0, 24);
    this._ringGeo.rotateX(-Math.PI / 2);
    this._cylGeo = new THREE.CylinderGeometry(0.05, 0.05, 1.0, 6);
    this._cylGeo.rotateX(Math.PI / 2);
    this._sphereGeo = new THREE.IcosahedronGeometry(0.14, 0);
    this._boxGeo = new THREE.BoxGeometry(0.12, 0.12, 0.12);
    this._pillarGeo = new THREE.CylinderGeometry(0.52, 0.7, 2.2, 12, 1, true);
    this._pillarGeo.translate(0, 1.1, 0);
  }

  addShake(amount) {
    this.shakeAmount = Math.min(0.65, this.shakeAmount + amount);
  }

  getShakeOffset() {
    if (this.shakeAmount <= 0.002) {
      this._shakeVec.set(0, 0, 0);
      return this._shakeVec;
    }
    const s = this.shakeAmount;
    this._shakeVec.set(
      (Math.random() - 0.5) * 2 * s,
      (Math.random() - 0.5) * 1.4 * s,
      (Math.random() - 0.5) * 2 * s
    );
    return this._shakeVec;
  }

  _addEffect(mesh, life, updateFn, ownGeo = false) {
    this.scene.add(mesh);
    this.items.push({ mesh, age: 0, life, updateFn, ownGeo });
  }

  _spawnSparks(pos, count, rgb, speed = 2.6, life = 0.45) {
    for (let i = 0; i < count; i++) {
      const mat = hdrBasic(rgb[0], rgb[1], rgb[2], 0.95);
      const m = new THREE.Mesh(this._boxGeo, mat);
      m.position.copy(pos);
      m.position.y += 0.35 + Math.random() * 0.4;
      const a = Math.random() * Math.PI * 2;
      const spd = speed * (0.45 + Math.random() * 0.75);
      const vel = new THREE.Vector3(Math.cos(a) * spd, 1.2 + Math.random() * 2.2, Math.sin(a) * spd);
      this._addEffect(m, life * (0.75 + Math.random() * 0.5), (dt, t) => {
        m.position.addScaledVector(vel, dt);
        vel.y -= 5.2 * dt;
        m.rotation.x += dt * 7;
        m.rotation.y += dt * 6;
        m.scale.setScalar(Math.max(0.01, 1 - t));
        mat.opacity = 1 - t;
      });
    }
  }

  _spawnRing(pos, startR, endR, rgb, life = 0.48, y = 0.08) {
    const mat = hdrBasic(rgb[0], rgb[1], rgb[2], 0.95, THREE.DoubleSide);
    const m = new THREE.Mesh(this._ringGeo, mat);
    m.position.set(pos.x, y, pos.z);
    m.scale.setScalar(startR);
    this._addEffect(m, life, (_dt, t) => {
      const ease = 1 - Math.pow(1 - t, 3);
      m.scale.setScalar(startR + (endR - startR) * ease);
      mat.opacity = (1 - t) * 0.95;
    });
  }

  spawnShadowSummon(pos, isMahoraga = false) {
    const rgb = isMahoraga ? [2.8, 1.95, 0.45] : [0.55, 1.35, 2.8];
    this._spawnRing(pos, 0.3, isMahoraga ? 4.4 : 1.7, rgb, isMahoraga ? 0.75 : 0.45, 0.09);
    if (isMahoraga) {
      this._spawnRing(pos, 0.6, 5.8, [3.2, 2.4, 0.8], 0.9, 0.14);
      this.addShake(0.45);
    } else {
      this.addShake(0.08);
    }

    const pillarMat = hdrBasic(rgb[0] * 0.8, rgb[1] * 0.8, rgb[2] * 0.9, 0.75, THREE.DoubleSide);
    const pillar = new THREE.Mesh(this._pillarGeo, pillarMat);
    pillar.position.set(pos.x, 0.02, pos.z);
    if (isMahoraga) pillar.scale.set(2.0, 2.6, 2.0);
    this._addEffect(pillar, isMahoraga ? 0.8 : 0.45, (_dt, t) => {
      const sx = (isMahoraga ? 2.0 : 1.0) * (1 - t * 0.55);
      pillar.scale.set(sx, (isMahoraga ? 2.6 : 1.1) * (0.7 + t * 0.8), sx);
      pillarMat.opacity = (1 - t) * 0.75;
    });

    this._spawnSparks(pos, isMahoraga ? 22 : 10, rgb, isMahoraga ? 4.2 : 2.2, isMahoraga ? 0.75 : 0.45);
  }

  spawnMahoragaCleave(pos, radius = 5.4) {
    this.addShake(0.32);
    this._spawnRing(pos, 0.8, radius, [3.2, 2.1, 0.55], 0.52, 0.55);
    this._spawnRing(pos, 0.5, radius * 0.82, [2.6, 1.3, 0.25], 0.42, 0.12);
    this._spawnSparks(pos, 18, [3.0, 2.0, 0.5], 5.2, 0.55);
  }

  spawnHealPulse(pos, radius = 3.8) {
    this._spawnRing(pos, 0.4, radius, [0.45, 2.4, 1.4], 0.65, 0.14);
    this._spawnSparks(pos, 10, [0.5, 2.5, 1.5], 1.6, 0.65);
  }

  spawnClawSlash(fromPos, toPos) {
    const mid = toPos.clone();
    mid.y += 0.7;
    const dir = new THREE.Vector3().subVectors(toPos, fromPos);
    const yaw = Math.atan2(dir.x, dir.z);

    for (let i = -1; i <= 1; i++) {
      const mat = hdrBasic(0.85, 2.3, 3.0, 0.95);
      const geo = new THREE.BoxGeometry(0.06, 0.06, 1.15);
      const slash = new THREE.Mesh(geo, mat);
      slash.position.copy(mid);
      slash.position.y += i * 0.16;
      slash.rotation.set(0.35 * i, yaw + 0.55, 0.42);
      this._addEffect(
        slash,
        0.24,
        (_dt, t) => {
          slash.scale.set(1 - t * 0.5, 1 - t * 0.5, 0.5 + t * 1.1);
          mat.opacity = 1 - t;
        },
        true
      );
    }
    this._spawnSparks(toPos, 6, [0.75, 2.1, 3.0], 2.2, 0.32);
  }

  spawnToadBind(targetPos) {
    this._spawnRing(targetPos, 0.25, 1.15, [2.8, 0.65, 1.75], 0.48, 0.35);
    this._spawnRing(targetPos, 0.85, 0.42, [2.6, 0.45, 1.3], 0.52, 0.68);
    this._spawnSparks(targetPos, 7, [2.8, 0.7, 1.6], 1.9, 0.38);
  }

  spawnChainLightning(points) {
    if (!points || points.length < 2) return;
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i];
      const b = points[i + 1];
      const segs = 4;
      let prev = a.clone();
      for (let s = 1; s <= segs; s++) {
        const u = s / segs;
        const next = new THREE.Vector3().lerpVectors(a, b, u);
        if (s < segs) {
          next.x += (Math.random() - 0.5) * 0.42;
          next.y += (Math.random() - 0.5) * 0.36;
          next.z += (Math.random() - 0.5) * 0.42;
        }
        const dist = prev.distanceTo(next);
        const mat = hdrBasic(0.85, 2.35, 3.4, 1.0);
        const beam = new THREE.Mesh(this._cylGeo, mat);
        beam.position.copy(prev).lerp(next, 0.5);
        beam.scale.set(1.0, 1.0, Math.max(0.05, dist));
        beam.lookAt(next);
        this._addEffect(beam, 0.22, (_dt, t) => {
          mat.opacity = 1 - t;
          beam.scale.x = 1.15 * (1 - t * 0.7);
          beam.scale.y = 1.15 * (1 - t * 0.7);
        });
        prev = next;
      }
      this._spawnSparks(b, 5, [0.9, 2.3, 3.4], 2.4, 0.28);
    }
  }

  spawnRabbitTaunt(pos) {
    this._spawnRing(pos, 0.35, 2.4, [1.8, 2.1, 2.9], 0.55, 0.22);
    this._spawnSparks(pos, 6, [2.2, 2.2, 2.8], 1.8, 0.4);
  }

  spawnWaterJet(fromPos, toPos) {
    const start = fromPos.clone();
    start.y += 0.95;
    const end = toPos.clone();
    end.y += 0.65;
    const dist = start.distanceTo(end);

    const mat = hdrBasic(0.45, 2.1, 3.2, 0.92);
    const jet = new THREE.Mesh(this._cylGeo, mat);
    jet.position.copy(start).lerp(end, 0.5);
    jet.scale.set(3.2, 3.2, Math.max(0.1, dist));
    jet.lookAt(end);
    this._addEffect(jet, 0.3, (_dt, t) => {
      const w = 3.2 * (1 - t * 0.65);
      jet.scale.set(w, w, dist);
      mat.opacity = (1 - t) * 0.92;
    });

    this._spawnRing(toPos, 0.35, 2.15, [0.45, 2.0, 3.0], 0.42, 0.14);
    this._spawnSparks(toPos, 12, [0.55, 2.2, 3.2], 3.4, 0.42);
    this.addShake(0.12);
  }

  spawnSerpentBite(fromPos, toPos) {
    // Venomous jade-violet fang snap + shadow constriction ring
    this._spawnRing(toPos, 0.25, 1.45, [1.5, 0.65, 3.0], 0.42, 0.38);
    this._spawnRing(toPos, 0.9, 0.2, [0.45, 2.5, 1.7], 0.34, 0.72);
    this._spawnSparks(toPos, 10, [1.6, 0.8, 3.0], 2.8, 0.38);
    this.addShake(0.11);
  }

  spawnOxCharge(fromPos, toPos) {
    // Straight piercing shockwave beam + heavy golden-orange impact burst
    const start = fromPos.clone();
    start.y += 0.6;
    const end = toPos.clone();
    end.y += 0.6;
    const dist = start.distanceTo(end);
    const mat = hdrBasic(3.2, 1.75, 0.4, 0.95);
    const streak = new THREE.Mesh(this._cylGeo, mat);
    streak.position.copy(start).lerp(end, 0.5);
    streak.scale.set(2.8, 2.8, Math.max(0.2, dist));
    streak.lookAt(end);
    this._addEffect(streak, 0.28, (_dt, t) => {
      const w = 2.8 * (1 - t * 0.65);
      streak.scale.set(w, w, dist);
      mat.opacity = (1 - t) * 0.95;
    });
    this._spawnRing(toPos, 0.4, 2.4, [3.2, 1.55, 0.35], 0.42, 0.2);
    this._spawnSparks(toPos, 14, [3.2, 1.8, 0.45], 4.0, 0.45);
    this.addShake(0.2);
  }

  spawnCurseBolt(fromPos, toPos) {
    const start = fromPos.clone();
    start.y += 0.85;
    const end = toPos.clone();
    end.y += 1.05;

    const mat = hdrBasic(3.0, 0.45, 1.15, 1.0);
    const orb = new THREE.Mesh(this._sphereGeo, mat);
    orb.position.copy(start);
    this._addEffect(orb, 0.24, (_dt, t) => {
      orb.position.lerpVectors(start, end, t);
      orb.scale.setScalar(1.15 - t * 0.35);
      mat.opacity = 1 - t * 0.2;
    });
  }

  spawnEnemyHeal(pos, radius = 3.8) {
    this._spawnRing(pos, 0.35, radius, [0.4, 2.6, 1.2], 0.58, 0.16);
    this._spawnRing(pos, 0.2, radius * 0.72, [2.2, 0.5, 1.6], 0.45, 0.24);
    this._spawnSparks(pos, 8, [0.45, 2.6, 1.3], 1.7, 0.5);
  }

  spawnWaterRipple(pos) {
    this._spawnRing(pos, 0.25, 1.05, [0.45, 1.85, 2.7], 0.55, 0.05);
  }

  createOrbitRing(radius = 2.35) {
    const geo = new THREE.RingGeometry(radius - 0.09, radius, 40);
    geo.rotateX(-Math.PI / 2);
    const mat = hdrBasic(0.55, 1.6, 2.8, 0.38, THREE.DoubleSide);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = 0.14;
    this.scene.add(mesh);
    return mesh;
  }

  removeOrbitRing(mesh) {
    if (!mesh) return;
    this.scene.remove(mesh);
    if (mesh.geometry) mesh.geometry.dispose();
    if (mesh.material) mesh.material.dispose();
  }

  createSelectionRing(radius = 0.92) {
    const geo = new THREE.RingGeometry(radius - 0.12, radius, 28);
    geo.rotateX(-Math.PI / 2);
    const mat = hdrBasic(0.8, 2.5, 3.2, 0.92, THREE.DoubleSide);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = 0.08;
    mesh.visible = false;
    return mesh;
  }

  spawnMoveOrder(pos, isHighGround = false) {
    const col = isHighGround ? [0.65, 2.7, 3.4] : [1.1, 2.4, 1.4];
    this._spawnRing(pos, 1.35, 0.22, col, 0.48, 0.08);
    this._spawnRing(pos, 0.35, 1.55, col, 0.42, 0.06);
  }

  update(dt) {
    this.shakeAmount = Math.max(0, this.shakeAmount - dt * 1.4);

    for (let i = this.items.length - 1; i >= 0; i--) {
      const item = this.items[i];
      item.age += dt;
      const t = Math.min(1, item.age / item.life);
      item.updateFn(dt, t);
      if (item.age >= item.life) {
        this.scene.remove(item.mesh);
        if (item.ownGeo && item.mesh.geometry) item.mesh.geometry.dispose();
        if (item.mesh.material) item.mesh.material.dispose();
        this.items.splice(i, 1);
      }
    }
  }
}
