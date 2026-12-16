// src/game.js
// Unlimited-squad RTS Ten Shadows defense on the grand 56x38 floating mountain-shrine island.
// - All shikigami deploy from the East Main Shrine courtyard (no mid-map teleporting).
// - Players select units (click / Shift+click / drag-box / A / Tab) and command them to
//   High Ground bastions (+35% range, +25% knockback, melee-safe), Lotus River, Straight Lane, or Nue orbit points.
// - No artificial unit cap; balanced by Cursed Energy economy and large multi-archetype enemy armies.
import * as THREE from 'three';
import {
  MAX_ENERGY,
  START_ENERGY,
  ENERGY_REGEN,
  START_LIVES,
  MAX_SHIKIGAMI,
  INTER_WAVE_DURATION,
  INTER_STAGE_DURATION,
  HIGH_GROUND_RANGE_MULT,
  HIGH_GROUND_KB_MULT,
  SHIKIGAMI_LIST,
  SHIKIGAMI_MAP,
  ENEMY_TYPES,
  STAGES,
  WAVES,
} from './config.js';
import {
  createShikigamiModel,
  createShadowEnemyShikigamiModel,
  createEnemyModel,
  animateShikigami,
  animateEnemy,
} from './models.js';
import { createShrineDiorama } from './diorama.js';
import { VFXManager } from './vfx.js';

function createHpBar(width = 0.95, yOffset = 1.65, fillColor = 0x52f29c) {
  const group = new THREE.Group();
  group.position.y = yOffset;

  const bg = new THREE.Mesh(
    new THREE.PlaneGeometry(width + 0.06, 0.14),
    new THREE.MeshBasicMaterial({ color: 0x0b0e18, side: THREE.DoubleSide })
  );
  const fillMat = new THREE.MeshBasicMaterial({ color: fillColor, side: THREE.DoubleSide });
  const fill = new THREE.Mesh(new THREE.PlaneGeometry(width, 0.09), fillMat);
  fill.position.z = 0.01;
  group.add(bg, fill);

  return { group, fill, width };
}

export class ShadowWatchGame {
  constructor({ scene, camera, rendererWrapper, sound, onToast, onUIUpdate }) {
    this.scene = scene;
    this.camera = camera;
    this.cw = rendererWrapper;
    this.sound = sound;
    this.onToast = onToast || (() => {});
    this.onUIUpdate = onUIUpdate || (() => {});

    this.diorama = createShrineDiorama();
    this.scene.add(this.diorama.group);
    this.cw.setLightAnchors(
      this.diorama.bonfires.map((b) => ({
        pos: b.origin,
        color: b.colorHex ?? 0xff8a3a,
        gain: b.mistGain ?? 1.0,
      }))
    );

    this.vfx = new VFXManager(this.scene);

    this.raycaster = new THREE.Raycaster();
    this.groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.5);

    this.units = [];
    this.enemies = [];
    this.spawnQueue = [];
    this.selectedIds = new Set();
    this.autoPlay = false; // 手動RTSが標準
    this.paused = false;
    this.autoTimer = 0;

    this.rallyPoint = new THREE.Vector3(4.4, this.diorama.getGroundY(4.4, -2.0), -2.0);
    this.rallyLabel = this.diorama.describeZone(4.4, -2.0);

    this.reset();
  }

  reset(options = {}) {
    const { unlockAll = false } = options;
    for (const u of this.units) {
      this._cleanupUnitMeshes(u);
    }
    for (const e of this.enemies) this.scene.remove(e.mesh);
    this.units = [];
    this.enemies = [];
    this.spawnQueue = [];
    this.selectedIds.clear();

    this.lives = START_LIVES;
    this.energy = START_ENERGY;
    this.kills = 0;
    this.elapsed = 0;
    this.status = 'ready';
    this.paused = false;

    // 段階解放制：初期状態は「玉犬・渾」のみ使用可能（各段階ボス調伏で新式神解放！）
    this.unlockedIds = unlockAll
      ? new Set(SHIKIGAMI_LIST.map((u) => u.id))
      : new Set(['dog']);
    this.lastUnlockedId = null;

    // 初期集結点は中央関所鳥居
    this.rallyPoint.set(4.4, this.diorama.getGroundY(4.4, -2.0), -2.0);
    this.rallyLabel = this.diorama.describeZone(4.4, -2.0);
    this.diorama.setRallyPoint(this.rallyPoint);

    this.stageIndex = 0;
    this.stageWaveIndex = 0;
    this.waveIndex = 0;
    this.waitingForNextWave = false;
    this.waitingKind = null; // 'wave' | 'stage'
    this.interWaveTimer = 0;
    this.interWaveMax = INTER_WAVE_DURATION;
    this.spawnTimer = 0;
    this.mahoragaUnit = null;
    this.cw.setMood('normal');

    this.onToast(
      unlockAll
        ? '🔓 全9式神解放モード — 開戦して自由に式神を編成しよう！'
        : '⛩️ 第一段階（玉犬のみ解放）— 段階ボスを調伏して新たな式神を解放しよう！'
    );
    this._emitUI();
  }

  unlockAllShikigami() {
    for (const u of SHIKIGAMI_LIST) this.unlockedIds.add(u.id);
    this.onToast('🔓 全9式神を解放しました！（自由編成モード）');
    this._emitUI();
  }

  startBattle() {
    if (this.status !== 'ready') return false;
    this.status = 'playing';
    this.paused = false;
    this.waitingForNextWave = false;
    this.waitingKind = null;
    this._queueStageWave(this.stageIndex, this.stageWaveIndex);
    this._emitUI();
    return true;
  }

  togglePause() {
    if (this.status === 'ready') {
      return this.startBattle();
    }
    if (this.status !== 'playing') return false;
    this.paused = !this.paused;
    this.onToast(this.paused ? '⏸ 一時停止' : '▶ 再開');
    this._emitUI();
    return true;
  }

  getEarlyWaveBonus() {
    if (!this.waitingForNextWave || this.status !== 'playing') return 0;
    const ratio = Math.max(0, Math.min(1, this.interWaveTimer / Math.max(1, this.interWaveMax)));
    const base = this.waitingKind === 'stage' ? 6 : 5;
    const span = this.waitingKind === 'stage' ? 12 : 10;
    return Math.round(base + ratio * span);
  }

  _cleanupUnitMeshes(u) {
    if (u.orbitRing) {
      this.vfx.removeOrbitRing(u.orbitRing);
      u.orbitRing = null;
    }
    if (u.swarmClones) {
      for (const c of u.swarmClones) {
        if (c.mesh) this.scene.remove(c.mesh);
      }
    }
    if (u.mesh) this.scene.remove(u.mesh);
  }

  dismissSelectedUnits() {
    const selected = this.getSelectedUnits().filter((u) => !u.isMahoraga);
    if (selected.length === 0) return 0;
    let refunded = 0;
    for (const u of selected) {
      u.dead = true;
      this.selectedIds.delete(u.id);
      this.vfx.spawnShadowSummon(u.mesh.position, false);
      this._cleanupUnitMeshes(u);
      refunded += Math.round((u.spec.cost || 0) * 0.3);
    }
    this.units = this.units.filter((u) => !u.dead);
    this.energy = Math.min(MAX_ENERGY, this.energy + refunded);
    this.onToast(`🌑 ${selected.length}体の式神を影へ帰還（呪力 +${refunded} 還元）`);
    this._emitUI();
    return selected.length;
  }

  callNextWaveEarly() {
    if (this.status !== 'playing' || !this.waitingForNextWave) return 0;
    const bonus = this.getEarlyWaveBonus();
    this.energy = Math.min(MAX_ENERGY, this.energy + bonus);
    this.sound.playKill();
    this.waitingForNextWave = false;
    this.waitingKind = null;
    this.interWaveTimer = 0;
    this._advanceToQueuedWave();
    this.onToast(`⚡ 早期開戦ボーナス +${bonus} 呪力！`);
    this._emitUI();
    return bonus;
  }

  _advanceToQueuedWave() {
    const curStage = STAGES[this.stageIndex];
    if (!curStage) return;
    if (this.stageWaveIndex + 1 < curStage.waves.length) {
      this.stageWaveIndex += 1;
      this._queueStageWave(this.stageIndex, this.stageWaveIndex);
    } else if (this.stageIndex + 1 < STAGES.length) {
      this.stageIndex += 1;
      this.stageWaveIndex = 0;
      this._queueStageWave(this.stageIndex, 0);
    }
  }

  _queueStageWave(stageIdx, swIdx) {
    const stage = STAGES[stageIdx];
    const wave = stage?.waves?.[swIdx];
    if (!stage || !wave) return;
    this.stageIndex = stageIdx;
    this.stageWaveIndex = swIdx;
    // Sync flat waveIndex for compatibility
    let flatIdx = 0;
    for (let s = 0; s < stageIdx; s++) flatIdx += STAGES[s].waves.length;
    this.waveIndex = flatIdx + swIdx;

    this.spawnQueue = [];
    for (const grp of wave.spawns) {
      for (let i = 0; i < grp.count; i++) {
        this.spawnQueue.push({ type: grp.type, delay: grp.interval });
      }
    }
    this.spawnTimer = 0.9;
    const isBossWave = swIdx === stage.waves.length - 1;
    this.onToast(
      isBossWave
        ? `🔥【${stage.name}・最終Wave】${wave.name} 出現！撃破で新式神を調伏！`
        : `【第${stage.id}段階 Wave ${swIdx + 1}/${stage.waves.length}】${wave.name} が侵攻開始！`
    );
    this._refreshMood();
  }

  _queueWave(idx) {
    const flat = WAVES[idx];
    if (!flat) return;
    this.stageIndex = Math.max(0, (flat.stageId || 1) - 1);
    this.stageWaveIndex = flat.stageWaveIndex || 0;
    this._queueStageWave(this.stageIndex, this.stageWaveIndex);
  }

  _refreshMood() {
    if (this.mahoragaUnit && !this.mahoragaUnit.dead) {
      this.cw.setMood('mahoraga');
      return;
    }
    const hasBoss =
      this.enemies.some((e) => !e.dead && e.spec.isBoss) ||
      this.spawnQueue.some((s) => ENEMY_TYPES[s.type]?.isBoss);
    this.cw.setMood(hasBoss ? 'boss' : 'normal');
  }

  // Raymarch + binary refine onto continuous sculpted Bonkei heightfield for exact 3D clicking on hills & puddles
  raycastIsland(ndcX, ndcY) {
    this.raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), this.camera);
    const ray = this.raycaster.ray;
    const topPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -5.6);
    const botPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 1.4);
    const pTop = new THREE.Vector3();
    const pBot = new THREE.Vector3();
    if (!ray.intersectPlane(topPlane, pTop) || !ray.intersectPlane(botPlane, pBot)) {
      const fallback = new THREE.Vector3();
      if (!ray.intersectPlane(this.groundPlane, fallback)) return null;
      if (Math.abs(fallback.x) > 22.4 || Math.abs(fallback.z) > 22.4) return null;
      fallback.y = this.diorama.getGroundY(fallback.x, fallback.z);
      return fallback;
    }

    const steps = 28;
    const cur = new THREE.Vector3();
    let prevT = 0;
    let found = false;
    let lo = 0;
    let hi = 1;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      cur.lerpVectors(pTop, pBot, t);
      if (Math.abs(cur.x) <= 22.6 && Math.abs(cur.z) <= 22.6) {
        const gh = this.diorama.getGroundY(cur.x, cur.z);
        if (cur.y <= gh) {
          lo = prevT;
          hi = t;
          found = true;
          break;
        }
      }
      prevT = t;
    }
    if (!found) return null;
    for (let k = 0; k < 8; k++) {
      const mid = (lo + hi) * 0.5;
      cur.lerpVectors(pTop, pBot, mid);
      const gh = this.diorama.getGroundY(cur.x, cur.z);
      if (cur.y <= gh) hi = mid;
      else lo = mid;
    }
    cur.lerpVectors(pTop, pBot, hi);
    if (Math.abs(cur.x) > 22.4 || Math.abs(cur.z) > 22.4) return null;
    cur.y = this.diorama.getGroundY(cur.x, cur.z);
    return cur;
  }

  setRallyWorldPoint(x, z) {
    const cx = Math.max(-21.2, Math.min(21.2, x));
    const cz = Math.max(-21.2, Math.min(21.2, z));
    this.rallyPoint.set(cx, this.diorama.getGroundY(cx, cz), cz);
    this.rallyLabel = this.diorama.describeZone(cx, cz);
    this.diorama.setRallyPoint(this.rallyPoint);
    this._emitUI();
    return true;
  }

  /* --- RTS ユニット選択＆移動命令システム --- */
  _syncSelectionVisuals() {
    for (const u of this.units) {
      if (u.selectRing) {
        u.selectRing.visible = !u.dead && this.selectedIds.has(u.id);
      }
    }
  }

  getSelectedUnits() {
    return this.units.filter((u) => !u.dead && this.selectedIds.has(u.id));
  }

  clearSelection() {
    if (this.selectedIds.size === 0) return;
    this.selectedIds.clear();
    this._syncSelectionVisuals();
    this._emitUI();
  }

  selectAllUnits() {
    this.selectedIds.clear();
    for (const u of this.units) {
      if (!u.dead) this.selectedIds.add(u.id);
    }
    this._syncSelectionVisuals();
    this._emitUI();
    return this.selectedIds.size;
  }

  cycleUnitSelection() {
    const alive = this.units.filter((u) => !u.dead);
    if (alive.length === 0) return null;
    const curId = this.selectedIds.size === 1 ? [...this.selectedIds][0] : null;
    const idx = curId ? alive.findIndex((u) => u.id === curId) : -1;
    const next = alive[(idx + 1) % alive.length];
    this.selectedIds.clear();
    this.selectedIds.add(next.id);
    this._syncSelectionVisuals();
    this._emitUI();
    return next;
  }

  selectUnit(unit, additive = false) {
    if (!unit || unit.dead) return;
    if (!additive) {
      this.selectedIds.clear();
      this.selectedIds.add(unit.id);
    } else if (this.selectedIds.has(unit.id)) {
      this.selectedIds.delete(unit.id);
    } else {
      this.selectedIds.add(unit.id);
    }
    this._syncSelectionVisuals();
    this._emitUI();
  }

  pickUnitByScreen(clientX, clientY, rect) {
    let best = null;
    let bestDist = 34; // Generous 34px click radius so selecting moving/flying units feels effortless
    const v = new THREE.Vector3();
    const checkPos = (pos, yOff, u) => {
      v.copy(pos);
      v.y += yOff;
      v.project(this.camera);
      const sx = rect.left + (v.x * 0.5 + 0.5) * rect.width;
      const sy = rect.top + (-v.y * 0.5 + 0.5) * rect.height;
      const d = Math.hypot(clientX - sx, clientY - sy);
      if (d < bestDist) {
        bestDist = d;
        best = u;
      }
    };
    for (const u of this.units) {
      if (u.dead) continue;
      checkPos(u.mesh.position, u.spec.flying ? 1.5 : 0.75, u);
      if (u.swarmClones) {
        for (const c of u.swarmClones) {
          if (!c.dead) checkPos(c.mesh.position, 0.45, u);
        }
      }
    }
    return best;
  }

  selectUnitsInScreenRect(x0, y0, x1, y1, rect, additive = false) {
    const minX = Math.min(x0, x1);
    const maxX = Math.max(x0, x1);
    const minY = Math.min(y0, y1);
    const maxY = Math.max(y0, y1);
    if (!additive) this.selectedIds.clear();
    const v = new THREE.Vector3();
    const inRect = (pos, yOff) => {
      v.copy(pos);
      v.y += yOff;
      v.project(this.camera);
      const sx = rect.left + (v.x * 0.5 + 0.5) * rect.width;
      const sy = rect.top + (-v.y * 0.5 + 0.5) * rect.height;
      return sx >= minX && sx <= maxX && sy >= minY && sy <= maxY;
    };
    let count = 0;
    for (const u of this.units) {
      if (u.dead) continue;
      let hit = inRect(u.mesh.position, u.spec.flying ? 1.4 : 0.65);
      if (!hit && u.swarmClones) {
        hit = u.swarmClones.some((c) => !c.dead && inRect(c.mesh.position, 0.45));
      }
      if (hit) {
        this.selectedIds.add(u.id);
        count++;
      }
    }
    this._syncSelectionVisuals();
    this._emitUI();
    return count;
  }

  commandSelectedUnits(worldX, worldZ) {
    const selected = this.getSelectedUnits();
    if (selected.length === 0) return false;

    const tx = Math.max(-21.2, Math.min(21.2, worldX));
    const tz = Math.max(-21.2, Math.min(21.2, worldZ));
    const hg = this.diorama.getHighGroundAt(tx, tz, 0.0);
    const groundY = this.diorama.getGroundY(tx, tz);

    this.vfx.spawnMoveOrder(new THREE.Vector3(tx, groundY, tz), Boolean(hg));

    let rejectedHighGround = false;
    const n = selected.length;

    selected.forEach((u, idx) => {
      // Spread multiple units neatly into a small ring around destination
      const spreadR = n === 1 ? 0 : Math.min(2.0, 0.9 + n * 0.14);
      const angle = (idx / Math.max(1, n)) * Math.PI * 2;
      let fx = tx + Math.cos(angle) * spreadR;
      let fz = tz + Math.sin(angle) * spreadR;

      if (u.typeId === 'nue') {
        // 鵺：指定地点へ円旋回の中心を移動！（手動配置フラグON）
        u.manualOrbit = true;
        u.autoRoadPatrol = false;
        u.manualPositioned = true;
        u.orbitCenter.set(tx, 0.1, tz);
        if (u.orbitRing) {
          u.orbitRing.position.set(tx, groundY + 0.06, tz);
        }
        return;
      }

      if (hg && u.spec.canUseHighGround) {
        // Natural elevated hillside vantage: smoothly march up the slope and hold high ground!
        fx = Math.max(-20.5, Math.min(20.5, fx));
        fz = Math.max(-20.5, Math.min(20.5, fz));
        u.assignedPos.set(fx, this.diorama.getGroundY(fx, fz), fz);
        u.holdHighGround = true;
        u.autoRoadPatrol = false;
        u.manualPositioned = true;
        u.moveOrderActive = true;
      } else {
        if (hg && !u.spec.canUseHighGround) rejectedHighGround = true;
        u.assignedPos.set(fx, this.diorama.getGroundY(fx, fz), fz);
        u.holdHighGround = false;
        u.autoRoadPatrol = false;
        u.manualPositioned = true;
        u.moveOrderActive = true;
      }
    });

    if (rejectedHighGround) {
      this.onToast('⛰ 丘の上へ移動中（高所射程ボーナスは満象・円鹿・蝦蟇のみ発動）');
    } else if (hg) {
      this.onToast(`⛰ ${hg.name}へ配置命令！（標高差ボーナス：射程+35%・撃退+25%・近接安全）`);
    }
    this._emitUI();
    return true;
  }

  // Unified pointer click helper (used by main.js when clicking on canvas without drag)
  handleGroundClick(ndcX, ndcY, isRightClick = false) {
    const hit = this.raycastIsland(ndcX, ndcY);
    if (!hit) return false;
    if (this.selectedIds.size > 0) {
      return this.commandSelectedUnits(hit.x, hit.z);
    }
    if (!isRightClick) {
      return this.setRallyWorldPoint(hit.x, hit.z);
    }
    return false;
  }

  getActiveNormalCount() {
    return this.units.filter((u) => !u.dead && !u.isMahoraga).length;
  }

  summon(typeId, fromPlayer = true) {
    const spec = SHIKIGAMI_MAP[typeId];
    if (!spec) return false;

    // 段階解放チェック（未解放式神は召喚不可）
    if (!this.unlockedIds.has(typeId)) {
      if (fromPlayer) {
        this.onToast(`🔒 ${spec.icon} ${spec.name}は未解放（第${spec.unlockStage}段階ボス撃破で解放）`);
      }
      return false;
    }

    if (this.status === 'ready') {
      this.startBattle();
    }
    if (this.status !== 'playing') return false;

    if (fromPlayer && this.paused) {
      this.paused = false;
    }
    if (fromPlayer && this.autoPlay) {
      this.autoPlay = false;
      this.onToast('手動指揮へ切替');
    }

    // すべての式神は北東の「本殿前・召喚陣」から出撃！
    const origin = this.diorama.shrineSpawnPos;
    const jitterA = Math.random() * Math.PI * 2;
    const jitterR = 0.35 + Math.random() * 0.65;
    const sx = origin.x + Math.cos(jitterA) * jitterR;
    const sz = origin.z + Math.sin(jitterA) * jitterR;
    const spawnPos = new THREE.Vector3(sx, this.diorama.getGroundY(sx, sz) + 0.04, sz);

    // 魔虚羅（ライフ1消費・10秒間降臨・無敵ではない高火力近接剣士）
    if (typeId === 'mahoraga') {
      if (this.mahoragaUnit) {
        this.onToast('魔虚羅はすでに降臨中です！');
        return false;
      }
      if (this.lives <= 1) {
        this.onToast('残りライフ1のため魔虚羅を召喚できません（最低ライフ2必要）');
        return false;
      }
      this.lives -= 1;
      const mesh = createShikigamiModel('mahoraga');
      mesh.position.copy(spawnPos);

      const hpBar = createHpBar(1.35, 2.55, 0xf2c85b);
      const selectRing = this.vfx.createSelectionRing(1.25);
      mesh.add(hpBar.group, selectRing);
      this.scene.add(mesh);

      const unit = {
        id: `maho_${Date.now()}`,
        typeId: 'mahoraga',
        spec,
        isMahoraga: true,
        hp: spec.hp,
        maxHp: spec.hp,
        mesh,
        hpBar,
        selectRing,
        cooldown: 0.2,
        attackAnim: 1.0,
        summonProgress: 0,
        hitFlash: 0,
        remaining: spec.duration,
        assignedPos: this.rallyPoint.clone(),
        holdHighGround: false,
        moveOrderActive: false,
        onHighGround: false,
      };
      this.units.push(unit);
      this.mahoragaUnit = unit;
      this._refreshMood();
      this.vfx.spawnShadowSummon(spawnPos, true);
      this.sound.playSummon(true);
      this.onToast('☸️ 本殿より「魔虚羅」降臨！（10秒間・高火力決戦剣士）');
      this._emitUI();
      return true;
    }

    // 通常式神：展開上限チェック（MAX_SHIKIGAMI体まで）＆呪力チェック
    if (MAX_SHIKIGAMI && this.getActiveNormalCount() >= MAX_SHIKIGAMI) {
      if (fromPlayer) {
        this.onToast(`⚠️ 式神上限（${MAX_SHIKIGAMI}/${MAX_SHIKIGAMI}）！式神を選択して Backspace で帰還させると枠を空けられます`);
      }
      return false;
    }
    if (this.energy < spec.cost) {
      if (fromPlayer) this.onToast(`呪力不足（必要: ${spec.cost} / 現在: ${Math.floor(this.energy)}）`);
      return false;
    }

    this.energy -= spec.cost;
    let mesh;
    let swarmClones = null;

    if (spec.isSwarmUnit) {
      // 脱兎（群れ）：1操作単位のアンカー＋独立分散する8羽の小型3D脱兎クローン群！
      mesh = new THREE.Group();
      mesh.userData = { type: 'rabbit_swarm_anchor' };
      const shadowDisk = new THREE.Mesh(
        new THREE.RingGeometry(0.75, 1.05, 22),
        new THREE.MeshBasicMaterial({
          color: 0x99d6ff,
          transparent: true,
          opacity: 0.24,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      shadowDisk.rotation.x = -Math.PI / 2;
      shadowDisk.position.y = 0.04;
      mesh.add(shadowDisk);
      mesh.position.copy(spawnPos);

      const count = spec.swarmCount || 8;
      const cHp = spec.cloneHp || 24;
      swarmClones = [];
      for (let i = 0; i < count; i++) {
        const cMesh = createShikigamiModel('rabbit');
        cMesh.userData.enemyScale = 0.64; // 小柄で機敏な群れサイズ
        const ang = (i / count) * Math.PI * 2;
        const rad = i === 0 ? 0.2 : 0.55 + (i % 2) * 0.32;
        const cx = spawnPos.x + Math.cos(ang) * rad;
        const cz = spawnPos.z + Math.sin(ang) * rad;
        cMesh.position.set(cx, this.diorama.getGroundY(cx, cz) + 0.04, cz);
        cMesh.lookAt(this.rallyPoint.x, cMesh.position.y, this.rallyPoint.z);
        this.scene.add(cMesh);
        swarmClones.push({
          mesh: cMesh,
          hp: cHp,
          maxHp: cHp,
          dead: false,
          hitFlash: 0,
          attackAnim: 0,
          cooldown: 0.35 + (i % 4) * 0.22,
          hopPhase: i * 0.85,
          orbitAngle: ang,
          formationR: rad,
          assignedEnemy: null,
        });
      }
    } else {
      mesh = createShikigamiModel(typeId);
      mesh.position.copy(spawnPos);
      mesh.lookAt(this.rallyPoint.x, spawnPos.y, this.rallyPoint.z);
    }

    const hpBar = createHpBar(spec.isSwarmUnit ? 1.1 : 0.95, typeId === 'nue' ? 2.45 : spec.isSwarmUnit ? 1.5 : 1.75, 0x56f0a5);
    const selectRing = this.vfx.createSelectionRing(typeId === 'elephant' || spec.isSwarmUnit ? 1.3 : 0.95);
    mesh.add(hpBar.group, selectRing);
    this.scene.add(mesh);

    let orbitCenter = null;
    let orbitRadius = 0;
    let orbitAngle = 0;
    let orbitRing = null;

    if (typeId === 'nue') {
      // 鵺も本殿から飛び立ち、集結点を中心に円旋回開始！
      orbitCenter = this.rallyPoint.clone();
      orbitCenter.y = 0.1;
      orbitRadius = spec.orbitRadius || 3.3;
      orbitAngle = Math.random() * Math.PI * 2;
      orbitRing = this.vfx.createOrbitRing(orbitRadius);
      orbitRing.position.set(orbitCenter.x, this.diorama.getGroundY(orbitCenter.x, orbitCenter.z) + 0.06, orbitCenter.z);
    }

    const rallyHG = this.diorama.getHighGroundAt(this.rallyPoint.x, this.rallyPoint.z, 0.0);
    const assigned = this.rallyPoint.clone();
    const holdHG = Boolean(rallyHG && spec.canUseHighGround);
    if (!holdHG) {
      assigned.x += (Math.random() - 0.5) * 1.8;
      assigned.z += (Math.random() - 0.5) * 1.8;
    }

    const newUnit = {
      id: `${typeId}_${Date.now()}_${Math.random()}`,
      typeId,
      spec,
      isMahoraga: false,
      hp: spec.hp,
      maxHp: spec.hp,
      mesh,
      hpBar,
      selectRing,
      cooldown: 0.25,
      attackAnim: 0,
      summonProgress: 0,
      hitFlash: 0,
      restrainedTarget: null,
      targetDist: 2.4,
      assignedPos: assigned,
      holdHighGround: holdHG,
      autoRoadPatrol: !holdHG,
      manualPositioned: false,
      manualOrbit: false,
      roadWpIndex: Math.max(0, this.diorama.pathWaypoints.length - 1),
      moveOrderActive: holdHG,
      onHighGround: false,
      orbitCenter,
      orbitRadius,
      orbitAngle,
      orbitRing,
      chargeMomentum: 0,
      prevMoveDir: null,
      rippleTimer: 0,
      inWater: false,
      swarmClones,
    };

    this.units.push(newUnit);

    // プレイヤー手動召喚時は直感的にすぐ移動指示できるよう自動でその式神を選択状態にする
    if (fromPlayer) {
      this.selectedIds.clear();
      this.selectedIds.add(newUnit.id);
      this._syncSelectionVisuals();
    }

    this.vfx.spawnShadowSummon(spawnPos, false);
    this.sound.playSummon(false);

    if (typeId === 'elephant') {
      this.onToast('🐘 満象が参道沿いに自動出撃！（クリックで丘の上などへ個別配置も可）');
    } else if (typeId === 'rabbit') {
      this.onToast(`🐇 脱兎の群れ（${spec.swarmCount}羽）が出撃！敵と遭遇すると各敵へ分散して攻撃を受け止めます（範囲攻撃に注意）`);
    } else if (typeId === 'toad') {
      this.onToast('🐸 蝦蟇が参道沿いに自動出撃！（クリックで水たまり・渓流へ個別配置も可）');
    } else if (typeId === 'nue') {
      this.onToast('🦉 鵺が自動飛翔！（クリックで旋回中心を手動固定できます）');
    } else {
      this.onToast(`${spec.icon} ${spec.name} が参道沿いに自動出撃！（クリックで位置調整も可）`);
    }
    this._emitUI();
    return true;
  }

  _spawnEnemy(typeId) {
    const base = ENEMY_TYPES[typeId];
    if (!base) return;
    // Waveが進むほど着実に強化（味方の式神が蓄積していくため、敵側も連続的に押し返す強度へ上昇）
    const scaleHp = base.shikiModel
      ? (base.isBoss ? 1 + this.stageIndex * 0.04 : 1 + this.waveIndex * 0.042)
      : 1 + this.waveIndex * 0.08;
    const scaleDmg = base.shikiModel
      ? (base.isBoss ? 1 + this.stageIndex * 0.05 : 1 + this.waveIndex * 0.032)
      : 1 + this.waveIndex * 0.04;
    const mesh = base.shikiModel
      ? createShadowEnemyShikigamiModel(base.shikiModel, Boolean(base.isBoss), base.bossScale || null)
      : createEnemyModel(typeId);
    const start = this.diorama.pathWaypoints[0].clone();
    if (typeId === 'swarm' || typeId === 's_rabbit') {
      start.z += (Math.random() - 0.5) * 1.25;
    } else {
      start.z += (Math.random() - 0.5) * 0.6;
    }
    mesh.position.copy(start);

    const barW = base.isBoss ? 1.85 : base.flatArmor ? 1.15 : typeId === 'swarm' ? 0.58 : 0.92;
    const barY = base.isBoss
      ? (base.shikiModel === 'mahoraga' ? 4.4 : 2.95)
      : base.shikiModel === 'nue'
        ? 2.45
        : base.flatArmor
          ? 2.1
          : 1.7;
    const barColor = base.isBoss
      ? 0xff2b55
      : base.healAmount
        ? 0xff70b8
        : base.flatArmor
          ? 0xc080ff
          : 0xff5277;
    const hpBar = createHpBar(barW, barY, barColor);
    mesh.add(hpBar.group);
    this.scene.add(mesh);

    const maxHp = Math.round(base.hp * scaleHp);
    this.enemies.push({
      id: `${typeId}_${Date.now()}_${Math.random()}`,
      typeId,
      spec: { ...base, damage: Math.round(base.damage * scaleDmg) },
      hp: maxHp,
      maxHp,
      mesh,
      hpBar,
      wpIndex: 1,
      cooldown: 0.4,
      healCooldown: base.healCooldown ? base.healCooldown * 0.55 : 0,
      attackAnim: 0,
      hitFlash: 0,
      slowTimer: 0,
      bindTimer: 0,
    });
  }

  _damageEnemy(enemy, rawDmg) {
    if (enemy.dead) return 0;
    const flatArmor = enemy.spec.flatArmor || 0;
    const dmg = Math.max(3, rawDmg - flatArmor);
    enemy.hp -= dmg;
    enemy.hitFlash = 1.0;
    if (enemy.hp <= 0 && !enemy.dead) {
      enemy.dead = true;
      this.kills += 1;
      this.energy = Math.min(MAX_ENERGY, this.energy + enemy.spec.reward);
      this.sound.playKill();
      this.scene.remove(enemy.mesh);
    }
    return dmg;
  }

  _pushEnemyBack(enemy, rawDist) {
    if (enemy.dead) return;
    const waypoints = this.diorama.pathWaypoints;
    const resist = enemy.spec.knockbackResist ?? 1.0;
    let remaining = rawDist * resist;

    while (remaining > 0.02 && enemy.wpIndex > 0) {
      const prevWp = waypoints[enemy.wpIndex - 1];
      const dx = prevWp.x - enemy.mesh.position.x;
      const dz = prevWp.z - enemy.mesh.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= 0.01) {
        if (enemy.wpIndex > 1) {
          enemy.wpIndex -= 1;
          continue;
        }
        break;
      }
      if (dist <= remaining && enemy.wpIndex > 1) {
        enemy.mesh.position.x = prevWp.x;
        enemy.mesh.position.z = prevWp.z;
        enemy.wpIndex -= 1;
        remaining -= dist;
      } else {
        const move = Math.min(remaining, dist);
        enemy.mesh.position.x += (dx / dist) * move;
        enemy.mesh.position.z += (dz / dist) * move;
        break;
      }
    }
    enemy.mesh.position.y = this.diorama.getGroundY(enemy.mesh.position.x, enemy.mesh.position.z) + 0.04;
  }

  _damageSwarmClone(unit, clone, dmg) {
    if (unit.dead || !clone || clone.dead) return;
    clone.hp -= dmg;
    clone.hitFlash = 1.0;
    unit.hitFlash = 0.85;
    if (clone.hp <= 0 && !clone.dead) {
      clone.dead = true;
      clone.hp = 0;
      this.vfx.spawnRabbitTaunt(clone.mesh.position);
      this.scene.remove(clone.mesh);
    }
    const alive = unit.swarmClones.filter((c) => !c.dead);
    unit.hp = alive.reduce((sum, c) => sum + c.hp, 0);
    if (alive.length === 0 && !unit.dead) {
      unit.dead = true;
      this.selectedIds.delete(unit.id);
      this._cleanupUnitMeshes(unit);
      this.sound.playUnitDown();
      this.onToast(`💀 ${unit.spec.name} が全滅し影へ還った！`);
    }
  }

  _damageUnit(unit, dmg) {
    if (unit.dead || unit.spec.invulnerable) return;
    if (unit.swarmClones) {
      const alive = unit.swarmClones.find((c) => !c.dead);
      if (alive) this._damageSwarmClone(unit, alive, dmg);
      return;
    }
    unit.hp -= dmg;
    unit.hitFlash = 1.0;
    if (unit.hp <= 0 && !unit.dead) {
      unit.dead = true;
      this.selectedIds.delete(unit.id);
      this._cleanupUnitMeshes(unit);
      if (unit.isMahoraga && this.mahoragaUnit === unit) {
        this.mahoragaUnit = null;
        this._refreshMood();
      }
      this.sound.playUnitDown();
      this.onToast(`💀 ${unit.spec.name} が影へ還った！`);
    }
  }

  _updateAutoCommander(dt) {
    if (!this.autoPlay || this.status !== 'playing') return;
    this.autoTimer -= dt;
    if (this.autoTimer > 0) return;
    this.autoTimer = 1.6;

    const alive = this.enemies.filter((e) => !e.dead);
    const dangerBoss = alive.find((e) => e.typeId === 'boss' && e.wpIndex >= 9);
    if (dangerBoss && !this.mahoragaUnit && this.lives >= 2) {
      this.setRallyWorldPoint(dangerBoss.mesh.position.x, dangerBoss.mesh.position.z);
      this.summon('mahoraga', false);
      return;
    }

    const counts = {};
    for (const u of this.units) if (!u.dead) counts[u.typeId] = (counts[u.typeId] || 0) + 1;

    // 単一路線沿いに合わせた自動部隊構築（路線沿いの前衛・水たまり・見晴らしの丘に無駄なく配置）
    let pick = null;
    let dest = null;
    const can = (id) => this.unlockedIds.has(id) && this.energy >= SHIKIGAMI_MAP[id].cost;
    if ((counts.rabbit || 0) < 1 && can('rabbit')) {
      pick = 'rabbit';
      dest = { x: 4.4, z: -2.0 };
    } else if ((counts.toad || 0) === 0 && can('toad')) {
      pick = 'toad';
      dest = { x: 1.6, z: -1.4 };
    } else if ((counts.elephant || 0) === 0 && can('elephant')) {
      pick = 'elephant';
      dest = { x: 4.0, z: 5.0 };
    } else if ((counts.dog || 0) < 3 && can('dog')) {
      pick = 'dog';
      dest = { x: 9.6, z: 0.4 };
    } else if ((counts.ox || 0) === 0 && can('ox')) {
      pick = 'ox';
      dest = { x: 5.8, z: 12.4 };
    } else if ((counts.serpent || 0) === 0 && can('serpent')) {
      pick = 'serpent';
      dest = { x: 11.6, z: 11.4 };
    } else if ((counts.deer || 0) === 0 && can('deer')) {
      pick = 'deer';
      dest = { x: 5.4, z: -1.2 };
    } else if ((counts.nue || 0) === 0 && can('nue')) {
      pick = 'nue';
      dest = { x: 4.4, z: 4.0 };
    } else if (can('dog')) {
      pick = 'dog';
      dest = { x: 4.4, z: -2.0 };
    }

    if (pick && dest) {
      this.setRallyWorldPoint(dest.x, dest.z);
      this.summon(pick, false);
    }
  }

  _moveUnitToward(unit, targetPos, stopDist, dt) {
    const pos = unit.mesh.position;
    const dx = targetPos.x - pos.x;
    const dz = targetPos.z - pos.z;
    const dist = Math.hypot(dx, dz);

    const inWater = this.diorama.isWaterArea(pos.x, pos.z);
    unit.inWater = inWater;

    let speed = unit.spec.moveSpeed || 3.2;

    // 蝦蟇：水辺では高速（4.4）、陸上では極端に鈍足（1.05）
    if (unit.typeId === 'toad') {
      speed = inWater ? (unit.spec.waterSpeed || 4.4) : unit.spec.moveSpeed;
      unit.rippleTimer = (unit.rippleTimer || 0) - dt;
      if (inWater && dist > stopDist && unit.rippleTimer <= 0) {
        this.vfx.spawnWaterRipple(pos);
        unit.rippleTimer = 0.52;
      }
    }

    // 貫牛：直線移動で加速し、曲がると減速リセット
    if (unit.spec.straightCharger) {
      if (dist > stopDist) {
        const dirX = dx / dist;
        const dirZ = dz / dist;
        if (unit.prevMoveDir) {
          const dot = dirX * unit.prevMoveDir.x + dirZ * unit.prevMoveDir.z;
          if (dot > 0.86) {
            unit.chargeMomentum = Math.min(1, (unit.chargeMomentum || 0) + dt * 0.55);
          } else if (dot < 0.72) {
            unit.chargeMomentum = (unit.chargeMomentum || 0) * 0.25;
          }
        }
        unit.prevMoveDir = { x: dirX, z: dirZ };
      } else {
        unit.chargeMomentum = Math.max(0, (unit.chargeMomentum || 0) - dt * 0.45);
      }
      const maxSpd = unit.spec.maxChargeSpeed || 6.8;
      speed = unit.spec.moveSpeed + (maxSpd - unit.spec.moveSpeed) * (unit.chargeMomentum || 0);
    }

    let vx = 0;
    let vz = 0;
    if (dist > stopDist) {
      vx = (dx / dist) * speed;
      vz = (dz / dist) * speed;
    }

    // Soft separation for ground units
    for (const other of this.units) {
      if (other === unit || other.dead || other.spec.flying !== unit.spec.flying) continue;
      const sx = pos.x - other.mesh.position.x;
      const sz = pos.z - other.mesh.position.z;
      const sd = Math.hypot(sx, sz);
      if (sd > 0.01 && sd < 1.15) {
        const push = (1.15 - sd) * 2.0;
        vx += (sx / sd) * push;
        vz += (sz / sd) * push;
      }
    }

    pos.x = Math.max(-21.5, Math.min(21.5, pos.x + vx * dt));
    pos.z = Math.max(-21.5, Math.min(21.5, pos.z + vz * dt));

    // Smoothly follow continuous sculpted Bonkei terrain elevation (hills, slopes, wooden bridge & water)
    const hg = this.diorama.getHighGroundAt(pos.x, pos.z, 0.0);
    const canStandHG = Boolean(hg && unit.spec.canUseHighGround);
    unit.onHighGround = canStandHG;
    const targetY = this.diorama.getGroundY(pos.x, pos.z) + (inWater ? -0.02 : 0.04);
    pos.y += (targetY - pos.y) * Math.min(1, dt * 12.0);

    if (dist > 0.05) {
      unit.mesh.lookAt(targetPos.x, pos.y, targetPos.z);
    }
  }

  _pickCombatTarget(unit, candidates) {
    if (candidates.length === 0) return null;

    if (unit.spec.preferElite) {
      const eliteScore = (e) => {
        const dist = Math.hypot(unit.mesh.position.x - e.mesh.position.x, unit.mesh.position.z - e.mesh.position.z);
        let bonus = 0;
        if (e.spec.healAmount) bonus = -9.5;
        else if (e.spec.isBoss) bonus = -8.5;
        else if (e.spec.flatArmor) bonus = -6.0;
        else if (e.spec.isRanged) bonus = -3.8;
        else if (e.typeId === 'swarm' || e.typeId === 's_rabbit') bonus = 4.5;
        return dist + bonus - e.wpIndex * 0.9;
      };
      return candidates.slice().sort((a, b) => eliteScore(a) - eliteScore(b))[0];
    }

    return candidates
      .slice()
      .sort((a, b) => {
        const da = Math.hypot(unit.mesh.position.x - a.mesh.position.x, unit.mesh.position.z - a.mesh.position.z) - a.wpIndex * 1.1;
        const db = Math.hypot(unit.mesh.position.x - b.mesh.position.x, unit.mesh.position.z - b.mesh.position.z) - b.wpIndex * 1.1;
        return da - db;
      })[0];
  }

  update(dt) {
    this.elapsed += dt;
    this.diorama.update(dt, this.elapsed);
    this.vfx.update(dt, this.elapsed);

    if (this.status !== 'playing' || this.paused) return;

    // 戦闘中のみ緩やかに呪力回復（Wave間の準備タイム中は自然回復を止めて呪力インフレを防止）
    if (!this.waitingForNextWave) {
      this.energy = Math.min(MAX_ENERGY, this.energy + ENERGY_REGEN * dt);
    }
    this._updateAutoCommander(dt);

    // 敵スポーン管理 ＋ Wave間インターバル（式神召喚準備タイム＆早期呼び出しボーナス）
    if (this.waitingForNextWave) {
      this.interWaveTimer -= dt;
      if (this.interWaveTimer <= 0) {
        this.waitingForNextWave = false;
        this.waitingKind = null;
        this.interWaveTimer = 0;
        this._advanceToQueuedWave();
      }
    } else if (this.spawnQueue.length > 0) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        const next = this.spawnQueue.shift();
        this._spawnEnemy(next.type);
        this.spawnTimer = next.delay;
      }
    } else if (this.enemies.every((e) => e.dead)) {
      const curStage = STAGES[this.stageIndex];
      const isLastWaveOfStage = curStage && this.stageWaveIndex + 1 >= curStage.waves.length;

      if (!isLastWaveOfStage) {
        // 段階内の次Waveへ：式神を召喚する余裕を残すため11秒の休憩タイムに入る
        this.waitingForNextWave = true;
        this.waitingKind = 'wave';
        this.interWaveMax = INTER_WAVE_DURATION;
        this.interWaveTimer = INTER_WAVE_DURATION;
        this.onToast(`⏳ Wave ${this.stageWaveIndex + 1} 撃退！次のWaveまで準備タイム（今すぐ呼ぶと呪力ボーナス！）`);
      } else {
        // 段階ボス撃破 → 新式神を調伏・解放！
        const unlockId = curStage?.unlockShikigami;
        if (unlockId && !this.unlockedIds.has(unlockId)) {
          this.unlockedIds.add(unlockId);
          this.lastUnlockedId = unlockId;
          const uSpec = SHIKIGAMI_MAP[unlockId];
          this.sound.playSummon(unlockId === 'mahoraga');
          this.onToast(`✨ 調伏完了！新たな式神「${uSpec?.icon ?? ''} ${uSpec?.name ?? unlockId}」が解放された！`);
        }

        if (this.stageIndex + 1 < STAGES.length) {
          // 段階クリア：生存式神はそのまま次の段階へ続投！（少額の呪力報酬＋ライフ1回復、上限あり）
          const nextStage = STAGES[this.stageIndex + 1];
          this.energy = Math.min(MAX_ENERGY, this.energy + 20);
          if (this.lives < START_LIVES) this.lives += 1;
          this.waitingForNextWave = true;
          this.waitingKind = 'stage';
          this.interWaveMax = INTER_STAGE_DURATION;
          this.interWaveTimer = INTER_STAGE_DURATION;
          this.cw.setMood('normal');
          this.onToast(`🎉 第${curStage.id}段階 制圧！次段階は敵がさらに強化されます（呪力+20・上限${MAX_ENERGY}）`);
        } else {
          this.status = 'victory';
          this.cw.setMood('normal');
          this.onToast('🏆 全八段階の調伏を完全制覇！十種影法術を極めた！');
        }
      }
    }

    const aliveEnemies = this.enemies.filter((e) => !e.dead);
    const roadWps = this.diorama.pathWaypoints;
    const leadEnemy = aliveEnemies.length > 0
      ? aliveEnemies.slice().sort((a, b) => b.wpIndex - a.wpIndex)[0]
      : null;

    // 式神更新
    for (const u of this.units) {
      if (u.dead) continue;
      u.summonProgress = Math.min(1, u.summonProgress + dt * 2.8);
      u.attackAnim = Math.max(0, u.attackAnim - dt * 2.1);
      u.hitFlash = Math.max(0, u.hitFlash - dt * 4.5);
      u.cooldown -= dt;

      if (u.selectRing && u.selectRing.visible) {
        u.selectRing.rotation.z += dt * 1.4;
      }

      if (u.isMahoraga) {
        u.remaining -= dt;
        // 移動命令中なら指定地点へ急行、到着後／通常時は最優先の強敵へ切り込む
        const distToOrder = Math.hypot(u.assignedPos.x - u.mesh.position.x, u.assignedPos.z - u.mesh.position.z);
        if (u.moveOrderActive && distToOrder > 1.2) {
          this._moveUnitToward(u, u.assignedPos, 0.8, dt);
        } else {
          u.moveOrderActive = false;
          const priorityTarget = aliveEnemies
            .slice()
            .sort((a, b) => {
              const pa = (a.spec.isBoss ? -18 : a.spec.flatArmor ? -7 : 0) - a.wpIndex * 1.4;
              const pb = (b.spec.isBoss ? -18 : b.spec.flatArmor ? -7 : 0) - b.wpIndex * 1.4;
              return pa - pb;
            })[0];
          if (priorityTarget) {
            const dist = Math.hypot(u.mesh.position.x - priorityTarget.mesh.position.x, u.mesh.position.z - priorityTarget.mesh.position.z);
            this._moveUnitToward(u, priorityTarget.mesh.position, 1.65, dt);
            if (dist <= u.spec.range + 0.45 && u.cooldown <= 0) {
              u.cooldown = u.spec.cooldown;
              u.attackAnim = 1.0;
              const cleaveR = u.spec.cleaveRadius || 2.9;
              this.vfx.spawnMahoragaCleave(u.mesh.position, cleaveR);
              this.sound.playAttack('mahoraga');
              for (const e of aliveEnemies) {
                const ed = Math.hypot(u.mesh.position.x - e.mesh.position.x, u.mesh.position.z - e.mesh.position.z);
                if (!e.dead && ed <= cleaveR) {
                  this._damageEnemy(e, u.spec.damage);
                }
              }
            }
          }
        }
        if (u.remaining <= 0 && !u.dead) {
          u.dead = true;
          this.selectedIds.delete(u.id);
          this.scene.remove(u.mesh);
          this.mahoragaUnit = null;
          this._refreshMood();
          this.onToast('☸️ 魔虚羅が10秒の顕現を終え、影へ帰還した');
        }
      } else if (u.typeId === 'nue') {
        // 鵺：手動指定前は先頭呪霊の参道付近を自動追尾旋回、手動指定後は指定地点を中心に円旋回！
        if (!u.manualOrbit && leadEnemy) {
          const lerpSpd = Math.min(1, dt * 1.4);
          u.orbitCenter.x += (leadEnemy.mesh.position.x - u.orbitCenter.x) * lerpSpd;
          u.orbitCenter.z += (leadEnemy.mesh.position.z - u.orbitCenter.z) * lerpSpd;
          if (u.orbitRing) {
            u.orbitRing.position.set(
              u.orbitCenter.x,
              this.diorama.getGroundY(u.orbitCenter.x, u.orbitCenter.z) + 0.06,
              u.orbitCenter.z
            );
          }
        }
        const omega = (u.spec.moveSpeed || 4.8) / (u.orbitRadius || 3.3);
        u.orbitAngle += omega * dt;
        const goalX = u.orbitCenter.x + Math.cos(u.orbitAngle) * u.orbitRadius;
        const goalZ = u.orbitCenter.z + Math.sin(u.orbitAngle) * u.orbitRadius;
        const dx = goalX - u.mesh.position.x;
        const dz = goalZ - u.mesh.position.z;
        const distToOrbit = Math.hypot(dx, dz);

        if (distToOrbit > 0.7) {
          // 旋回軌道へ滑らかに飛んで合流
          const flyStep = Math.min(distToOrbit, u.spec.moveSpeed * 1.55 * dt);
          u.mesh.position.x += (dx / distToOrbit) * flyStep;
          u.mesh.position.z += (dz / distToOrbit) * flyStep;
          u.mesh.lookAt(goalX, 0.1, goalZ);
        } else {
          u.mesh.position.set(goalX, 0.1, goalZ);
          u.mesh.lookAt(goalX - Math.sin(u.orbitAngle), 0.1, goalZ + Math.cos(u.orbitAngle));
        }

        if (u.cooldown <= 0 && aliveEnemies.length > 0) {
          const inRange = aliveEnemies.filter(
            (e) =>
              !e.dead &&
              Math.hypot(u.mesh.position.x - e.mesh.position.x, u.mesh.position.z - e.mesh.position.z) <= u.spec.range
          );
          if (inRange.length > 0) {
            const picked = inRange[Math.floor(Math.random() * inRange.length)];
            u.cooldown = u.spec.cooldown;
            u.attackAnim = 1.0;
            this.sound.playAttack('nue');
            this._damageEnemy(picked, u.spec.damage);
            this.vfx.spawnChainLightning([
              u.mesh.position.clone().add(new THREE.Vector3(0, 1.5, 0)),
              picked.mesh.position.clone().add(new THREE.Vector3(0, 0.72, 0)),
            ]);
          }
        }
      } else if (u.typeId === 'deer') {
        // 円鹿：デフォルトは参道沿いに味方へ自動随伴回復、手動指定時は高台／指定地点で待機回復
        const distToAssigned = Math.hypot(u.assignedPos.x - u.mesh.position.x, u.assignedPos.z - u.mesh.position.z);
        if (u.moveOrderActive && distToAssigned > 0.65) {
          this._moveUnitToward(u, u.assignedPos, 0.45, dt);
        } else {
          u.moveOrderActive = false;
          const effRange = u.onHighGround ? u.spec.range * HIGH_GROUND_RANGE_MULT : u.spec.range;
          const wounded = this.units
            .filter((ally) => !ally.dead && !ally.isMahoraga && ally.hp < ally.maxHp)
            .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp);

          if (wounded.length > 0) {
            if (!u.holdHighGround) {
              const distW = Math.hypot(wounded[0].mesh.position.x - u.assignedPos.x, wounded[0].mesh.position.z - u.assignedPos.z);
              if (u.autoRoadPatrol || distW <= 8.5) {
                this._moveUnitToward(u, wounded[0].mesh.position, 2.4, dt);
              } else {
                this._moveUnitToward(u, u.assignedPos, 0.5, dt);
              }
            } else {
              this._moveUnitToward(u, u.assignedPos, 0.35, dt);
            }

            const inHealRange = wounded.filter(
              (ally) =>
                Math.hypot(ally.mesh.position.x - u.mesh.position.x, ally.mesh.position.z - u.mesh.position.z) <= effRange
            );
            if (u.cooldown <= 0 && inHealRange.length > 0) {
              u.cooldown = u.spec.cooldown;
              u.attackAnim = 1.0;
              this.vfx.spawnHealPulse(u.mesh.position, effRange * 0.78);
              this.sound.playAttack('deer');
              for (const ally of inHealRange) {
                if (ally.swarmClones) {
                  let total = 0;
                  for (const c of ally.swarmClones) {
                    if (!c.dead) {
                      c.hp = Math.min(c.maxHp, c.hp + u.spec.healAmount);
                      total += c.hp;
                    }
                  }
                  ally.hp = total;
                } else {
                  ally.hp = Math.min(ally.maxHp, ally.hp + u.spec.healAmount);
                }
              }
            }
          } else if (u.autoRoadPatrol && !u.manualPositioned) {
            // 負傷味方がいなければ前線寄りの中盤参道（wp 6）まで道沿いに自動随伴
            const goalWp = leadEnemy ? Math.min(roadWps.length - 1, leadEnemy.wpIndex + 1) : 6;
            const curWp = roadWps[Math.max(0, Math.min(roadWps.length - 1, u.roadWpIndex))];
            if (Math.hypot(curWp.x - u.mesh.position.x, curWp.z - u.mesh.position.z) < 1.35 && u.roadWpIndex !== goalWp) {
              u.roadWpIndex += u.roadWpIndex > goalWp ? -1 : 1;
            }
            this._moveUnitToward(u, roadWps[u.roadWpIndex], 0.65, dt);
          } else {
            this._moveUnitToward(u, u.assignedPos, 0.45, dt);
          }
        }
      } else if (u.swarmClones) {
        // 脱兎（群れ）：1操作単位として行軍し、敵と遭遇したら各敵へ自動分散して複数体の攻撃を一時的に肩代わり！
        this._updateRabbitSwarm(u, aliveEnemies, leadEnemy, roadWps, dt);
      } else {
        // 地上戦闘式神（玉犬・蝦蟇・満象・大蛇・貫牛）
        const distToAssigned = Math.hypot(u.assignedPos.x - u.mesh.position.x, u.assignedPos.z - u.mesh.position.z);
        if (u.moveOrderActive && distToAssigned <= 0.75) {
          u.moveOrderActive = false;
        }

        const effRange = u.onHighGround ? u.spec.range * HIGH_GROUND_RANGE_MULT : u.spec.range;
        const effKB = u.onHighGround && u.spec.knockback ? u.spec.knockback * HIGH_GROUND_KB_MULT : u.spec.knockback || 0;

        // 1) 高台への移動中または高台防衛中（手動配置）
        if (u.holdHighGround) {
          if (distToAssigned > 0.45) {
            this._moveUnitToward(u, u.assignedPos, 0.35, dt);
          } else {
            // 高台上に到達：定点を維持し、射程内に入った敵へ上から撃ち下ろす！
            u.onHighGround = true;
            const inFireRange = aliveEnemies.filter(
              (e) =>
                !e.dead &&
                Math.hypot(u.mesh.position.x - e.mesh.position.x, u.mesh.position.z - e.mesh.position.z) <= effRange
            );
            const target = this._pickCombatTarget(u, inFireRange);
            if (target) {
              u.mesh.lookAt(target.mesh.position.x, u.mesh.position.y, target.mesh.position.z);
              u.targetDist = Math.hypot(u.mesh.position.x - target.mesh.position.x, u.mesh.position.z - target.mesh.position.z);
              if (u.cooldown <= 0) {
                this._executeUnitAttack(u, target, aliveEnemies, effKB);
              }
            } else {
              u.restrainedTarget = null;
            }
          }
        } else if (u.autoRoadPatrol && !u.manualPositioned) {
          // 2) デフォルト挙動：本殿から参道沿いに自動行軍し、敵と遭遇したら自動迎撃！
          const engageR = Math.max(effRange + 3.6, u.typeId === 'ox' ? 10.5 : 8.2);
          const nearby = aliveEnemies.filter(
            (e) =>
              !e.dead &&
              Math.hypot(e.mesh.position.x - u.mesh.position.x, e.mesh.position.z - u.mesh.position.z) <= engageR
          );
          const target = this._pickCombatTarget(u, nearby);
          if (target) {
            const dist = Math.hypot(u.mesh.position.x - target.mesh.position.x, u.mesh.position.z - target.mesh.position.z);
            const desiredStop = effRange * (effRange <= 2.9 ? 0.68 : 0.85);
            this._moveUnitToward(u, target.mesh.position, desiredStop, dt);
            u.targetDist = Math.hypot(u.mesh.position.x - target.mesh.position.x, u.mesh.position.z - target.mesh.position.z);
            u.restrainedTarget =
              u.typeId === 'toad' && target.bindTimer > 0 && u.targetDist <= effRange + 0.6 ? target : null;
            if (dist <= effRange + 0.35 && u.cooldown <= 0) {
              this._executeUnitAttack(u, target, aliveEnemies, effKB);
            }
          } else {
            u.restrainedTarget = null;
            // 参道ウェイポイントに沿って敵のいる区間へ（抜けた敵がいれば本殿側へ戻って）自動行軍
            const goalWp = leadEnemy ? Math.max(0, Math.min(roadWps.length - 1, leadEnemy.wpIndex - 1)) : 3;
            const curIdx = Math.max(0, Math.min(roadWps.length - 1, u.roadWpIndex));
            const wp = roadWps[curIdx];
            if (Math.hypot(wp.x - u.mesh.position.x, wp.z - u.mesh.position.z) < 1.35 && curIdx !== goalWp) {
              u.roadWpIndex = curIdx + (curIdx > goalWp ? -1 : 1);
            }
            this._moveUnitToward(u, roadWps[u.roadWpIndex], 0.55, dt);
          }
        } else if (u.moveOrderActive) {
          // 3) プレイヤー手動指定の地上地点へ行軍中
          this._moveUnitToward(u, u.assignedPos, 0.45, dt);
          const immediate = aliveEnemies.filter(
            (e) =>
              !e.dead &&
              Math.hypot(u.mesh.position.x - e.mesh.position.x, u.mesh.position.z - e.mesh.position.z) <= effRange
          );
          if (immediate.length > 0 && u.cooldown <= 0) {
            this._executeUnitAttack(u, this._pickCombatTarget(u, immediate), aliveEnemies, effKB);
          }
        } else {
          // 4) 手動配置地点を守備（蝦蟇は水辺・水たまりから参道の敵を狙える半径を維持）
          const guardLeash = u.typeId === 'ox' ? 11.5 : u.typeId === 'toad' ? 7.2 : 7.5;
          const nearby = aliveEnemies.filter(
            (e) =>
              !e.dead &&
              Math.hypot(e.mesh.position.x - u.assignedPos.x, e.mesh.position.z - u.assignedPos.z) <= guardLeash
          );
          const target = this._pickCombatTarget(u, nearby);
          if (target) {
            const dist = Math.hypot(u.mesh.position.x - target.mesh.position.x, u.mesh.position.z - target.mesh.position.z);
            const desiredStop = effRange * (effRange <= 2.9 ? 0.68 : 0.85);
            this._moveUnitToward(u, target.mesh.position, desiredStop, dt);
            u.targetDist = Math.hypot(u.mesh.position.x - target.mesh.position.x, u.mesh.position.z - target.mesh.position.z);
            u.restrainedTarget =
              u.typeId === 'toad' && target.bindTimer > 0 && u.targetDist <= effRange + 0.6 ? target : null;
            if (dist <= effRange + 0.35 && u.cooldown <= 0) {
              this._executeUnitAttack(u, target, aliveEnemies, effKB);
            }
          } else {
            u.restrainedTarget = null;
            this._moveUnitToward(u, u.assignedPos, 0.45, dt);
          }
        }
      }

      if (!u.swarmClones) {
        animateShikigami(u.mesh, dt, this.elapsed, {
          attackAnim: u.attackAnim,
          summonProgress: u.summonProgress,
          hitFlash: u.hitFlash,
          restraining: Boolean(u.restrainedTarget && !u.restrainedTarget.dead),
          targetDist: u.targetDist,
        });
      }

      if (u.hpBar && !u.dead) {
        const ratio = Math.max(0.001, u.hp / u.maxHp);
        u.hpBar.fill.scale.x = ratio;
        u.hpBar.fill.position.x = -(1 - ratio) * u.hpBar.width * 0.5;
        u.hpBar.group.lookAt(this.camera.position);
      }
    }

    // 敵呪霊更新（高台安全判定・飛行安全判定・術霊回復・大軍行進）
    const waypoints = this.diorama.pathWaypoints;
    for (const e of this.enemies) {
      if (e.dead) continue;
      e.attackAnim = Math.max(0, e.attackAnim - dt * 2.2);
      e.hitFlash = Math.max(0, e.hitFlash - dt * 4.5);
      e.cooldown -= dt;
      e.bindTimer = Math.max(0, e.bindTimer - dt);
      e.slowTimer = Math.max(0, e.slowTimer - dt);

      if (e.spec.healAmount) {
        e.healCooldown -= dt;
        if (e.healCooldown <= 0) {
          const healTargets = aliveEnemies.filter(
            (ally) =>
              !ally.dead &&
              ally.hp < ally.maxHp &&
              Math.hypot(ally.mesh.position.x - e.mesh.position.x, ally.mesh.position.z - e.mesh.position.z) <=
                e.spec.healRadius
          );
          if (healTargets.length > 0) {
            e.healCooldown = e.spec.healCooldown;
            e.attackAnim = 0.9;
            this.vfx.spawnEnemyHeal(e.mesh.position, e.spec.healRadius);
            for (const ally of healTargets) {
              ally.hp = Math.min(ally.maxHp, ally.hp + e.spec.healAmount);
            }
          }
        }
      }

      let targetHit = null;
      if (!e.spec.ignoreUnits) {
        const candidates = [];
        for (const u of this.units) {
          if (u.dead || u.spec.invulnerable) continue;
          if (u.spec.flying && !e.spec.canHitFlying) continue;
          if (u.onHighGround && !e.spec.canHitHighGround) continue; // 高台の式神は近接敵から安全！
          if (u.swarmClones) {
            let bestClone = null;
            let bestDist = Infinity;
            for (const c of u.swarmClones) {
              if (c.dead) continue;
              const d = Math.hypot(c.mesh.position.x - e.mesh.position.x, c.mesh.position.z - e.mesh.position.z);
              if (d <= e.spec.attackRange + 0.35 && d < bestDist) {
                bestDist = d;
                bestClone = c;
              }
            }
            if (bestClone) {
              candidates.push({ unit: u, clone: bestClone, pos: bestClone.mesh.position, dist: bestDist });
            }
          } else {
            const d = Math.hypot(u.mesh.position.x - e.mesh.position.x, u.mesh.position.z - e.mesh.position.z);
            if (d <= e.spec.attackRange) {
              candidates.push({ unit: u, clone: null, pos: u.mesh.position, dist: d });
            }
          }
        }
        if (candidates.length > 0) {
          candidates.sort((a, b) => {
            const pa = (a.unit.spec.taunt ? -18 : 0) + (e.spec.preferFlying && a.unit.spec.flying ? -26 : 0);
            const pb = (b.unit.spec.taunt ? -18 : 0) + (e.spec.preferFlying && b.unit.spec.flying ? -26 : 0);
            if (pa !== pb) return pa - pb;
            return a.dist - b.dist;
          });
          targetHit = candidates[0];
        }
      }

      let moveMult = 1.0;
      if (e.bindTimer > 0) {
        moveMult = 0.0;
      } else if (e.slowTimer > 0) {
        moveMult = 0.42;
      }

      if (targetHit) {
        const tPos = targetHit.pos;
        e.mesh.lookAt(tPos.x, e.mesh.position.y, tPos.z);
        if (e.cooldown <= 0) {
          e.cooldown = e.spec.attackCooldown;
          e.attackAnim = 1.0;
          if (e.spec.isRanged && !e.spec.aoeRadius) {
            this.vfx.spawnCurseBolt(e.mesh.position, tPos);
            if (targetHit.clone) this._damageSwarmClone(targetHit.unit, targetHit.clone, e.spec.damage);
            else this._damageUnit(targetHit.unit, e.spec.damage);
          } else if (e.spec.aoeRadius) {
            if (e.spec.isBoss) this.vfx.addShake(0.16);
            if (e.spec.isRanged) this.vfx.spawnCurseBolt(e.mesh.position, tPos);
            const impX = tPos.x;
            const impZ = tPos.z;
            for (const u of this.units) {
              if (u.dead || u.spec.invulnerable) continue;
              if (u.swarmClones) {
                // 範囲攻撃は射程内の低HP脱兎クローンすべてに直撃 → 群れごと一掃される弱点！
                for (const c of u.swarmClones) {
                  if (!c.dead && Math.hypot(c.mesh.position.x - impX, c.mesh.position.z - impZ) <= e.spec.aoeRadius) {
                    this._damageSwarmClone(u, c, e.spec.damage);
                  }
                }
              } else if (Math.hypot(u.mesh.position.x - impX, u.mesh.position.z - impZ) <= e.spec.aoeRadius) {
                this._damageUnit(u, e.spec.damage);
              }
            }
          } else {
            if (targetHit.clone) this._damageSwarmClone(targetHit.unit, targetHit.clone, e.spec.damage);
            else this._damageUnit(targetHit.unit, e.spec.damage);
          }
        }
        if (!e.spec.isRanged || e.spec.isBoss) {
          moveMult = 0.0;
        }
      }

      if (moveMult > 0) {
        const wp = waypoints[e.wpIndex];
        if (wp) {
          const dx = wp.x - e.mesh.position.x;
          const dz = wp.z - e.mesh.position.z;
          const dist = Math.hypot(dx, dz);
          const step = e.spec.speed * moveMult * dt;
          if (dist <= step) {
            e.mesh.position.x = wp.x;
            e.mesh.position.z = wp.z;
            e.mesh.position.y = this.diorama.getGroundY(wp.x, wp.z) + 0.04;
            e.wpIndex += 1;
            if (e.wpIndex >= waypoints.length) {
              e.dead = true;
              this.scene.remove(e.mesh);
              this.lives = Math.max(0, this.lives - 1);
              this.sound.playBaseHit();
              this.vfx.addShake(0.45);
              this.onToast(`⚠️ 呪霊が本殿を突破！ 残りライフ: ${this.lives}`);
              if (this.lives <= 0) {
                this.status = 'defeat';
              }
            }
          } else {
            e.mesh.position.x += (dx / dist) * step;
            e.mesh.position.z += (dz / dist) * step;
            const gy = this.diorama.getGroundY(e.mesh.position.x, e.mesh.position.z) + 0.04;
            e.mesh.position.y += (gy - e.mesh.position.y) * Math.min(1, dt * 14.0);
            e.mesh.lookAt(wp.x, e.mesh.position.y, wp.z);
          }
        }
      }

      animateEnemy(e.mesh, dt, this.elapsed, {
        attackAnim: e.attackAnim,
        hitFlash: e.hitFlash,
        moveSpeed: moveMult,
      });

      if (e.hpBar && !e.dead) {
        const ratio = Math.max(0.001, e.hp / e.maxHp);
        e.hpBar.fill.scale.x = ratio;
        e.hpBar.fill.position.x = -(1 - ratio) * e.hpBar.width * 0.5;
        e.hpBar.group.lookAt(this.camera.position);
      }
    }

    this.units = this.units.filter((u) => !u.dead);
    this.enemies = this.enemies.filter((e) => !e.dead);

    this._emitUI();
  }

  _updateRabbitSwarm(u, aliveEnemies, leadEnemy, roadWps, dt) {
    const aliveClones = u.swarmClones.filter((c) => !c.dead);
    if (aliveClones.length === 0) {
      if (!u.dead) {
        u.dead = true;
        this.selectedIds.delete(u.id);
        this._cleanupUnitMeshes(u);
      }
      return;
    }

    // 1) 単一操作単位としての群れアンカー移動（参道自動行軍 or プレイヤー移動命令）
    const distToAssigned = Math.hypot(u.assignedPos.x - u.mesh.position.x, u.assignedPos.z - u.mesh.position.z);
    if (u.moveOrderActive && distToAssigned <= 0.75) {
      u.moveOrderActive = false;
    }

    const disperseR = u.spec.disperseRange || 8.8;
    const anchorRef = u.manualPositioned && !u.moveOrderActive ? u.assignedPos : u.mesh.position;
    const nearbyEnemies = aliveEnemies
      .filter(
        (e) =>
          !e.dead &&
          !e.spec.ignoreUnits &&
          Math.hypot(e.mesh.position.x - anchorRef.x, e.mesh.position.z - anchorRef.z) <= disperseR
      )
      .sort((a, b) => b.wpIndex - a.wpIndex);

    if (u.moveOrderActive) {
      this._moveUnitToward(u, u.assignedPos, 0.45, dt);
    } else if (u.autoRoadPatrol && !u.manualPositioned) {
      if (nearbyEnemies.length > 0) {
        // 遭遇した敵集団の中央付近にアンカーを寄せて群れを広く分散させる
        let cx = 0;
        let cz = 0;
        for (const e of nearbyEnemies) {
          cx += e.mesh.position.x;
          cz += e.mesh.position.z;
        }
        cx /= nearbyEnemies.length;
        cz /= nearbyEnemies.length;
        this._moveUnitToward(u, new THREE.Vector3(cx, this.diorama.getGroundY(cx, cz), cz), 1.4, dt);
      } else {
        const goalWp = leadEnemy ? Math.max(0, Math.min(roadWps.length - 1, leadEnemy.wpIndex - 1)) : 3;
        const curIdx = Math.max(0, Math.min(roadWps.length - 1, u.roadWpIndex));
        const wp = roadWps[curIdx];
        if (Math.hypot(wp.x - u.mesh.position.x, wp.z - u.mesh.position.z) < 1.35 && curIdx !== goalWp) {
          u.roadWpIndex = curIdx + (curIdx > goalWp ? -1 : 1);
        }
        this._moveUnitToward(u, roadWps[u.roadWpIndex], 0.55, dt);
      }
    } else if (nearbyEnemies.length === 0) {
      this._moveUnitToward(u, u.assignedPos, 0.45, dt);
    }

    // 2) 各脱兎クローンを遭遇した敵たちへラウンドロビンで均等分散！
    const engaging = nearbyEnemies.length > 0 && !u.moveOrderActive;
    if (engaging) {
      for (let i = 0; i < aliveClones.length; i++) {
        aliveClones[i].assignedEnemy = nearbyEnemies[i % nearbyEnemies.length];
      }
    } else {
      for (const c of aliveClones) c.assignedEnemy = null;
    }

    // 3) 各クローンを自分の担当敵（または群れアンカー）へ向かって機敏に移動＆挑発
    const cloneSpeed = (u.spec.moveSpeed || 5.8) * (engaging ? 1.18 : 1.06);
    for (let i = 0; i < aliveClones.length; i++) {
      const c = aliveClones[i];
      c.hitFlash = Math.max(0, c.hitFlash - dt * 4.5);
      c.attackAnim = Math.max(0, c.attackAnim - dt * 2.4);
      c.cooldown -= dt;

      let goalX;
      let goalZ;
      let lookX;
      let lookZ;

      if (c.assignedEnemy && !c.assignedEnemy.dead) {
        const ePos = c.assignedEnemy.mesh.position;
        const ringAng = c.orbitAngle + this.elapsed * 1.15;
        const holdR = 0.88;
        goalX = ePos.x + Math.cos(ringAng) * holdR;
        goalZ = ePos.z + Math.sin(ringAng) * holdR;
        lookX = ePos.x;
        lookZ = ePos.z;
      } else {
        const formAng = c.orbitAngle + this.elapsed * 0.5;
        goalX = u.mesh.position.x + Math.cos(formAng) * c.formationR;
        goalZ = u.mesh.position.z + Math.sin(formAng) * c.formationR;
        lookX = goalX;
        lookZ = goalZ;
      }

      const pos = c.mesh.position;
      const dx = goalX - pos.x;
      const dz = goalZ - pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.12) {
        const step = Math.min(dist, cloneSpeed * dt);
        pos.x = Math.max(-21.5, Math.min(21.5, pos.x + (dx / dist) * step));
        pos.z = Math.max(-21.5, Math.min(21.5, pos.z + (dz / dist) * step));
      }
      const gy = this.diorama.getGroundY(pos.x, pos.z) + 0.04;
      pos.y += (gy - pos.y) * Math.min(1, dt * 14.0);
      c.mesh.lookAt(lookX, pos.y, lookZ);

      // 担当敵に密着したら小ダメージ＆挑発波紋で注意を釘付け
      if (c.assignedEnemy && !c.assignedEnemy.dead) {
        const dE = Math.hypot(c.assignedEnemy.mesh.position.x - pos.x, c.assignedEnemy.mesh.position.z - pos.z);
        if (dE <= (u.spec.range || 1.7) + 0.25 && c.cooldown <= 0) {
          c.cooldown = u.spec.cooldown || 1.2;
          c.attackAnim = 1.0;
          this._damageEnemy(c.assignedEnemy, u.spec.damage || 3);
        }
      }

      animateShikigami(c.mesh, dt, this.elapsed + c.hopPhase, {
        attackAnim: c.attackAnim,
        summonProgress: u.summonProgress,
        hitFlash: c.hitFlash,
      });
    }

    u.hp = aliveClones.reduce((sum, c) => sum + c.hp, 0);
  }

  _executeUnitAttack(u, target, aliveEnemies, effKB) {
    u.cooldown = u.spec.cooldown;
    u.attackAnim = 1.0;
    this.sound.playAttack(u.typeId);

    if (u.typeId === 'dog') {
      this.vfx.spawnClawSlash(u.mesh.position, target.mesh.position);
      this._damageEnemy(target, u.spec.damage);
    } else if (u.typeId === 'toad') {
      target.bindTimer = Math.max(target.bindTimer, u.spec.restrainTime);
      target.slowTimer = 3.0;
      u.restrainedTarget = target;
      this.vfx.spawnToadBind(target.mesh.position);
      this._damageEnemy(target, u.spec.damage);
    } else if (u.typeId === 'rabbit') {
      this.vfx.spawnRabbitTaunt(u.mesh.position);
      this._damageEnemy(target, u.spec.damage);
    } else if (u.typeId === 'serpent') {
      target.bindTimer = Math.max(target.bindTimer, u.spec.restrainTime || 0.95);
      this.vfx.spawnSerpentBite(u.mesh.position, target.mesh.position);
      this._damageEnemy(target, u.spec.damage);
    } else if (u.typeId === 'ox') {
      const momentum = u.chargeMomentum || 0;
      const mult = 1 + ((u.spec.maxChargeMult || 2.35) - 1) * momentum;
      const dmg = Math.round(u.spec.damage * mult);
      const kb = u.spec.knockback * (0.75 + 0.45 * momentum);
      this.vfx.spawnOxCharge(u.mesh.position, target.mesh.position);
      for (const e of aliveEnemies) {
        const d = Math.hypot(e.mesh.position.x - target.mesh.position.x, e.mesh.position.z - target.mesh.position.z);
        if (!e.dead && d <= u.spec.splashRadius) {
          this._damageEnemy(e, dmg);
          this._pushEnemyBack(e, kb);
        }
      }
      u.chargeMomentum = 0;
    } else if (u.typeId === 'elephant') {
      this.vfx.spawnWaterJet(u.mesh.position, target.mesh.position);
      for (const e of aliveEnemies) {
        const d = Math.hypot(e.mesh.position.x - target.mesh.position.x, e.mesh.position.z - target.mesh.position.z);
        if (!e.dead && d <= u.spec.splashRadius) {
          this._damageEnemy(e, u.spec.damage);
          this._pushEnemyBack(e, effKB || u.spec.knockback);
        }
      }
    }
  }

  _emitUI() {
    this.onUIUpdate(this.getSnapshot());
  }

  getSnapshot() {
    const activeNormal = this.getActiveNormalCount();
    const selected = this.getSelectedUnits();
    let selectedSummary = '';
    if (selected.length === 1) {
      const s = selected[0];
      const swarmTag = s.swarmClones
        ? ` [残${s.swarmClones.filter((c) => !c.dead).length}/${s.swarmClones.length}羽]`
        : '';
      const hgTag = s.onHighGround ? ' [高所+35%]' : s.spec.canUseHighGround ? '（丘・段丘で高所強化）' : s.typeId === 'nue' ? '（クリックで旋回中心移動）' : '';
      selectedSummary = `選択中: ${s.spec.icon} ${s.spec.name}${swarmTag}${hgTag} — 地面クリックで移動指示`;
    } else if (selected.length > 1) {
      selectedSummary = `選択中: ${selected.length}体の式神 — 地面クリックで一斉移動`;
    }

    const curStage = STAGES[this.stageIndex] || STAGES[0];
    const curWave = curStage?.waves?.[this.stageWaveIndex];
    return {
      status: this.status,
      paused: this.paused,
      stageIndex: this.stageIndex,
      stageTotal: STAGES.length,
      stageName: curStage?.name || '最終段階',
      stageWaveIndex: this.stageWaveIndex,
      stageWaveTotal: curStage?.waves?.length || 3,
      waveIndex: this.waveIndex,
      waveTotal: WAVES.length,
      waveName: curWave?.name || '最終波',
      waitingForNextWave: this.waitingForNextWave,
      waitingKind: this.waitingKind,
      interWaveTimer: Math.max(0, this.interWaveTimer),
      earlyWaveBonus: this.getEarlyWaveBonus(),
      unlockedIds: [...this.unlockedIds],
      lastUnlockedId: this.lastUnlockedId,
      lives: this.lives,
      energy: this.energy,
      maxEnergy: MAX_ENERGY,
      kills: this.kills,
      autoPlay: this.autoPlay,
      activeUnits: activeNormal,
      maxUnits: MAX_SHIKIGAMI,
      rallyLabel: this.rallyLabel,
      rallyInWater: this.diorama.isWaterArea(this.rallyPoint.x, this.rallyPoint.z),
      rallyHighGround: this.diorama.isHighGround(this.rallyPoint.x, this.rallyPoint.z),
      selectedCount: selected.length,
      selectedSummary,
      mahoragaRemaining: this.mahoragaUnit ? Math.max(0, this.mahoragaUnit.remaining) : 0,
      mahoragaHp: this.mahoragaUnit ? Math.max(0, Math.round(this.mahoragaUnit.hp)) : 0,
      unitsCount: this.units.length,
      enemiesCount: this.enemies.length,
    };
  }
}
