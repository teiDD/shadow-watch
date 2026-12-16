// scripts/test-tactics.mjs
// Headless RTS & tactical simulation tests for ShadowWatchGame (56x38 floating island):
// Verifies startup state, unlimited squad deployment, Shrine spawn origin, player RTS move orders,
// Elephant on High Ground (+35% range, +25% knockback, melee immunity, elevated Y),
// Toad water vs land speed, Nue circular orbit & orbit relocation, Ox straight acceleration,
// Armored flat armor, Shaman healing, and Mahoraga solo 10s damage (~1/3 of Wave 5 Boss HP).

globalThis.document = {
  createElement() {
    const ctx = new Proxy(
      {
        createLinearGradient: () => ({ addColorStop() {} }),
        createRadialGradient: () => ({ addColorStop() {} }),
        getImageData: () => ({ data: new Uint8ClampedArray(16) }),
      },
      {
        get(target, prop) {
          if (prop in target) return target[prop];
          return () => {};
        },
      }
    );
    return {
      width: 64,
      height: 64,
      getContext: () => ctx,
    };
  },
};

import * as THREE from 'three';
import { ShadowWatchGame } from '../src/game.js';

function makeGame() {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-20, 20, 20, -20, 0.1, 200);
  camera.position.set(-24, 38, 41);
  camera.lookAt(0, -1, 0);
  const rendererWrapper = { setLightAnchors() {}, setMood() {} };
  const sound = {
    playSummon() {},
    playAttack() {},
    playKill() {},
    playUnitDown() {},
    playBaseHit() {},
  };
  return new ShadowWatchGame({ scene, camera, rendererWrapper, sound });
}

let passed = 0;
let failed = 0;
function check(name, ok, detail = '') {
  if (ok) {
    passed++;
    console.log(`PASS: ${name}${detail ? ' | ' + detail : ''}`);
  } else {
    failed++;
    console.error(`FAIL: ${name}${detail ? ' | ' + detail : ''}`);
  }
}

// 1. Startup manual-start & zero auto-summon
{
  const g = makeGame();
  const s0 = g.getSnapshot();
  for (let i = 0; i < 60; i++) g.update(0.05);
  const s1 = g.getSnapshot();
  check(
    '1. Startup ready state, zero auto-summon, & togglePause start/pause/resume',
    s0.status === 'ready' && s0.autoPlay === false && s1.activeUnits === 0 && s1.enemiesCount === 0 &&
      g.togglePause() && g.status === 'playing' && !g.paused &&
      g.togglePause() && g.paused &&
      g.togglePause() && !g.paused,
    `status=${s1.status}, auto=${s1.autoPlay}, units=${s1.activeUnits}`
  );
}

// 2. Squad cap (MAX_SHIKIGAMI=8), Energy cap (MAX_ENERGY=180), Shrine spawn origin, & dismissSelectedUnits
{
  const g = makeGame();
  g.unlockAllShikigami();
  g.startBattle();
  g.spawnQueue = [];
  g.energy = 180;
  const ok1 = g.summon('rabbit');
  const ok2 = g.summon('rabbit');
  const ok3 = g.summon('dog');
  const ok4 = g.summon('toad');
  g.energy = 180;
  const ok5 = g.summon('elephant');
  g.energy = 180;
  const ok6 = g.summon('dog');
  const ok7 = g.summon('dog');
  const ok8 = g.summon('dog');
  const blocked9th = g.summon('dog') === false; // Hit 8/8 squad cap!
  const allFromShrine = g.units.every((u) => Math.hypot(u.mesh.position.x - 8.6, u.mesh.position.z - -6.4) < 1.6);
  // Dismiss 1 selected unit to free a slot & receive partial refund
  g.selectUnit(g.units[0]);
  const dismissed = g.dismissSelectedUnits();
  const canSummonAgain = g.summon('dog') === true;
  check(
    '2. Squad cap (8/8 blocks 9th, dismiss frees slot) & all spawn from Main Shrine courtyard',
    ok1 && ok2 && ok3 && ok4 && ok5 && ok6 && ok7 && ok8 && blocked9th && dismissed === 1 && canSummonAgain && g.getActiveNormalCount() === 8 && allFromShrine,
    `active=${g.getActiveNormalCount()}/8, blocked9th=${blocked9th}, dismissed=${dismissed}`
  );
}

// 3. Elephant RTS move onto natural Central Mossy Terrace -> climbs sloped hill Y, +35% range, +25% KB, melee immunity
{
  const g = makeGame();
  g.unlockAllShikigami();
  g.startBattle();
  g.spawnQueue = [];
  g.energy = 260;
  g.summon('elephant');
  const ele = g.units[0];
  // Command Elephant onto natural Central Mossy Terrace (4.0, 5.0)
  g.selectUnit(ele);
  g.commandSelectedUnits(4.0, 5.0);
  // Let Elephant march from Shrine (8.6, -6.4) up onto Central Mossy Terrace (4.0, 5.0)
  for (let i = 0; i < 160; i++) g.update(0.05); // 8s march
  const arrivedHG = ele.onHighGround && ele.mesh.position.y > 1.5;

  // Put melee enemy below on the southern straight road at (5.8, 12.4) — distance from (4.0, 5.0) = hypot(1.8, 7.4) = 7.62u (> base 6.0u, < HG 8.1u!)
  g._spawnEnemy('melee');
  const m = g.enemies[0];
  m.mesh.position.set(5.8, g.diorama.getGroundY(5.8, 12.4) + 0.04, 12.4);
  m.wpIndex = 6;
  const xBefore = m.mesh.position.x;
  const hpBefore = m.hp;
  ele.cooldown = 0;
  g.update(0.05);
  const dmgDealt = hpBefore - m.hp;
  const pushed = xBefore - m.mesh.position.x; // Pushed west back toward wp4 (-1.2, 12.4)!

  // Melee enemy right beside the hillside cannot hit Elephant standing on the elevated crest!
  g._spawnEnemy('melee');
  const m2 = g.enemies[1];
  m2.mesh.position.set(4.0, 0.4, 5.0);
  const eleHpBefore = ele.hp;
  for (let i = 0; i < 30; i++) g.update(0.05);
  const meleeImmune = ele.hp === eleHpBefore;

  check(
    '3. Elephant climbs natural mossy hill (+35% range hits 7.6u, powerhouse 56 dmg, +25% KB >3.6u, melee-immune)',
    arrivedHG && dmgDealt === 56 && pushed > 3.6 && meleeImmune,
    `y=${ele.mesh.position.y.toFixed(2)}, dmg=${dmgDealt}, kb=${pushed.toFixed(2)}u, meleeImmune=${meleeImmune}`
  );
}

// 4. Toad agile in Yarimizu stream & roadside puddles, and EVERY puddle can attack enemies on the road!
{
  const g = makeGame();
  g.unlockAllShikigami();
  g.startBattle();
  g.spawnQueue = [];
  g.energy = 200;
  g.summon('toad');
  const toad = g.units[0];
  // Water move inside Yarimizu mid-valley pool (-6.8, 3.0) -> (-6.8, 8.0)
  toad.mesh.position.set(-6.8, g.diorama.getGroundY(-6.8, 3.0), 3.0);
  const startW = toad.mesh.position.z;
  for (let i = 0; i < 20; i++) g._moveUnitToward(toad, new THREE.Vector3(-6.8, 0.0, 8.0), 0.1, 0.05);
  const movedWater = toad.mesh.position.z - startW;

  // Verify ALL 4 puddles are recognized as water AND within Toad's tongue range (6.2u) of the road!
  const wps = g.diorama.pathWaypoints;
  const distToRoad = (px, pz) => {
    let best = Infinity;
    for (let i = 0; i < wps.length - 1; i++) {
      const a = wps[i], b = wps[i + 1];
      const dx = b.x - a.x, dz = b.z - a.z;
      const t = Math.max(0, Math.min(1, ((px - a.x) * dx + (pz - a.z) * dz) / (dx * dx + dz * dz)));
      best = Math.min(best, Math.hypot(px - (a.x + dx * t), pz - (a.z + dz * t)));
    }
    return best;
  };
  const allPuddlesReachRoad = g.diorama.puddles.every(
    (p) => g.diorama.isWaterArea(p.x, p.z) && distToRoad(p.x, p.z) < toad.spec.range - 1.5
  );

  // Dry land move on southern road
  toad.mesh.position.set(4.0, g.diorama.getGroundY(4.0, 12.4), 12.4);
  const startL = toad.mesh.position.x;
  for (let i = 0; i < 20; i++) g._moveUnitToward(toad, new THREE.Vector3(10.0, 0.4, 12.4), 0.1, 0.05);
  const movedLand = toad.mesh.position.x - startL;

  const ratio = movedWater / Math.max(0.001, movedLand);
  check(
    '4. Toad agile in water (>2.2x land, usable land speed) & all 4 puddles reach the road',
    ratio > 2.2 && movedLand >= 2.0 && movedLand <= 2.3 && allPuddlesReachRoad,
    `water=${movedWater.toFixed(2)}u/s, land=${movedLand.toFixed(2)}u/s, ratio=${ratio.toFixed(2)}x, allPuddlesReachRoad=${allPuddlesReachRoad}`
  );
}

// 5. Nue launches from Shrine, relocates circular orbit on RTS command, immune to melee
{
  const g = makeGame();
  g.unlockAllShikigami();
  g.startBattle();
  g.spawnQueue = [];
  g.energy = 200;
  g.summon('nue');
  const nue = g.units[0];
  g.selectUnit(nue);
  g.commandSelectedUnits(6.4, 8.6);
  // Fly over & orbit for 5s
  for (let i = 0; i < 100; i++) g.update(0.05);
  const rAfter = Math.hypot(nue.mesh.position.x - 6.4, nue.mesh.position.z - 8.6);
  g._spawnEnemy('melee');
  const m = g.enemies[0];
  m.mesh.position.copy(nue.mesh.position);
  const hpBefore = nue.hp;
  for (let i = 0; i < 30; i++) g.update(0.05);
  check(
    '5. Nue relocates orbit center on command & stays melee-immune',
    Math.abs(rAfter - nue.orbitRadius) < 0.2 && nue.hp === hpBefore,
    `orbitR=${rAfter.toFixed(2)}/${nue.orbitRadius}, hp=${nue.hp}/${hpBefore}`
  );
}

// 6. Armored flat armor & Shaman healing
{
  const g = makeGame();
  g.startBattle();
  g.spawnQueue = [];
  g._spawnEnemy('armored');
  const arm = g.enemies[0];
  const dmgFromSmall = g._damageEnemy(arm, 14);
  const dmgFromBig = g._damageEnemy(arm, 86);
  check(
    '6a. Armored flat -10 armor reduces small hits heavily',
    dmgFromSmall === 4 && dmgFromBig === 76,
    `small14->${dmgFromSmall}, big86->${dmgFromBig}`
  );

  g._spawnEnemy('shaman');
  const sha = g.enemies[1];
  arm.mesh.position.set(2.0, 0.1, -7.8);
  sha.mesh.position.set(0.0, 0.1, -7.8);
  sha.healCooldown = 0.01;
  const armHpBefore = arm.hp;
  g.update(0.05);
  check(
    '6b. Shaman heals nearby wounded enemy (+50 HP)',
    arm.hp === armHpBefore + 50,
    `hp ${armHpBefore} -> ${arm.hp}`
  );
}

// 7. Mahoraga 10s solo vs Final Stage Boss (~1/3 of Boss HP, NOT invulnerable)
{
  const g = makeGame();
  g.unlockAllShikigami();
  g.startBattle();
  g.stageIndex = 7; // Stage 8
  g.spawnQueue = [];
  g._spawnEnemy('boss_mahoraga');
  const boss = g.enemies[0];
  boss.mesh.position.set(6.8, g.diorama.getGroundY(6.8, -6.1) + 0.04, -6.1); // Approaching Main Shrine stairs
  boss.wpIndex = 11;
  const bossMax = boss.maxHp;

  const okSummon = g.summon('mahoraga');
  const maho = g.mahoragaUnit;
  const mahoMax = maho.maxHp;
  let mahoMinHp = mahoMax;

  for (let i = 0; i < 204; i++) {
    g.update(0.05);
    if (maho && !maho.dead) mahoMinHp = Math.min(mahoMinHp, maho.hp);
  }

  const bossDmg = bossMax - boss.hp;
  const pct = (bossDmg / bossMax) * 100;
  const mahoTookDamage = mahoMinHp < mahoMax;
  const mahoReturned = g.mahoragaUnit === null;

  check(
    '7. Mahoraga 10s solo shaves ~1/3 (24-38%) of Final Boss HP, takes damage, & returns after 10s',
    okSummon && pct >= 24 && pct <= 38 && mahoTookDamage && mahoReturned && !boss.dead,
    `bossDmg=${bossDmg}/${bossMax} (${pct.toFixed(1)}%), mahoMinHp=${mahoMinHp}/${mahoMax}, returned=${mahoReturned}`
  );
}

// 8. Ox straight-line momentum acceleration along Northern Straight Avenue
{
  const g = makeGame();
  g.unlockAllShikigami();
  g.startBattle();
  g.spawnQueue = [];
  g.energy = 200;
  g.summon('ox');
  const ox = g.units[0];
  ox.mesh.position.set(-5.0, g.diorama.getGroundY(-5.0, 12.4), 12.4);
  let maxStraight = 0;
  for (let i = 0; i < 34; i++) {
    g._moveUnitToward(ox, new THREE.Vector3(11.6, 0.4, 12.4), 0.2, 0.05);
    maxStraight = Math.max(maxStraight, ox.chargeMomentum);
  }
  const momStraight = ox.chargeMomentum;
  g._moveUnitToward(ox, new THREE.Vector3(ox.mesh.position.x, 0.4, 2.0), 0.2, 0.05);
  const momTurned = ox.chargeMomentum;
  check(
    '8. Ox builds momentum along 16m Straight Avenue and loses it on sharp turn',
    maxStraight > 0.85 && momStraight > 0.85 && momTurned < 0.35,
    `straight=${momStraight.toFixed(2)}, afterTurn=${momTurned.toFixed(2)}`
  );
}

// 9. Kill-driven Cursed Energy economy (slow passive trickle during combat; defeating enemies is the primary income!)
{
  const g = makeGame();
  g.startBattle();
  g.spawnQueue = [];
  g._spawnEnemy('armored'); // Keep active wave alive so passive regen ticks
  g.enemies[0].bindTimer = 20; // Hold in place during 10s measurement
  g.energy = 0;
  for (let i = 0; i < 200; i++) g.update(0.05); // 10 seconds active-combat passive regen
  const passive10s = g.energy;

  g.energy = 0;
  for (let k = 0; k < 4; k++) {
    g._spawnEnemy('melee');
    g._damageEnemy(g.enemies[g.enemies.length - 1], 999);
  }
  const kill4Melee = g.energy;
  check(
    '9. Kill-driven Cursed Energy economy (slow passive <20/10s; 4 kills yield >4x passive)',
    passive10s > 10 && passive10s < 20 && kill4Melee >= passive10s * 4,
    `passive10s=${passive10s.toFixed(1)}, kill4Melee=${kill4Melee}`
  );
}

// 10. Default auto-march along the S-curve road after summon, with manual repositioning override
{
  const g = makeGame();
  g.startBattle();
  g.spawnQueue = [];
  g.energy = 200;
  g._spawnEnemy('melee');
  const enemy = g.enemies[0];
  const eHp0 = enemy.hp;

  // Summon Divine Dog with NO manual move command -> must auto-march down the road & engage enemy!
  g.summon('dog');
  const dog = g.units[0];
  for (let i = 0; i < 200; i++) g.update(0.05); // 10s auto-road march & intercept
  const autoMarched = dog.autoRoadPatrol === true && dog.roadWpIndex < 8;
  const engaged = enemy.hp < eHp0 || enemy.dead;

  // Manual command overrides auto-patrol and holds player-chosen position
  g.selectUnit(dog);
  g.commandSelectedUnits(1.6, -1.4);
  const manualSwitched = dog.autoRoadPatrol === false && dog.manualPositioned === true;
  check(
    '10. Summoned shikigami auto-march along S-curve road & fight (manual command overrides cleanly)',
    autoMarched && engaged && manualSwitched,
    `wpIdx=${dog.roadWpIndex}, enemyDmg=${eHp0 - enemy.hp}, manualSwitched=${manualSwitched}`
  );
}

// 11. Stage 1 starts with ONLY Divine Dog unlocked; defeating Stage 1 Giant Boss unlocks Rabbit Escape
{
  const g = makeGame();
  g.startBattle();
  g.energy = 300;
  const blockedElephant = g.summon('elephant') === false;
  const blockedRabbit = g.summon('rabbit') === false;
  const dogOk = g.summon('dog') === true;
  const onlyDogInit = g.unlockedIds.size === 1 && g.unlockedIds.has('dog');

  // Jump to Stage 1 Wave 3 (Boss wave) and clear all spawned enemies including boss_rabbit
  g._queueStageWave(0, 2);
  while (g.spawnQueue.length > 0) g.update(0.2);
  const hadBossRabbit = g.enemies.some((e) => e.typeId === 'boss_rabbit');
  for (const e of [...g.enemies]) g._damageEnemy(e, 9999);
  g.update(0.05);

  const unlockedRabbit = g.unlockedIds.has('rabbit');
  const waitingStage = g.waitingForNextWave === true && g.waitingKind === 'stage';
  const unitsCarriedOver = g.getActiveNormalCount() >= 1; // Squad carries into next stage as waves get stronger!
  const energyCapped = g.energy <= 180;
  check(
    '11. Stage 1 Boss unlocks Rabbit Escape, surviving squad carries over, & energy respects 180 cap',
    onlyDogInit && blockedElephant && blockedRabbit && dogOk && hadBossRabbit && unlockedRabbit && waitingStage && unitsCarriedOver && energyCapped,
    `unlocked=[${[...g.unlockedIds].join(',')}], unitsCarried=${g.getActiveNormalCount()}, energy=${Math.floor(g.energy)}/180`
  );
}

// 12. Inter-wave summoning break pauses passive regen & early "Call Next Wave" grants small bonus (+5..15)
{
  const g = makeGame();
  g.startBattle();
  // Drain wave 1 enemies quickly
  while (g.spawnQueue.length > 0) g.update(0.2);
  for (const e of [...g.enemies]) g._damageEnemy(e, 9999);
  g.update(0.05);

  const enteredBreak = g.waitingForNextWave === true && g.waitingKind === 'wave' && g.interWaveTimer > 8;
  g.energy = 50;
  // Advance 2s during break -> passive regen MUST be paused!
  for (let i = 0; i < 40; i++) g.update(0.05);
  const regenPausedDuringBreak = g.energy === 50;
  const energyBefore = g.energy;
  const bonus = g.callNextWaveEarly();
  const advancedToWave2 = g.stageIndex === 0 && g.stageWaveIndex === 1 && !g.waitingForNextWave;
  check(
    '12. Wave break pauses passive regen & early call grants modest bonus (+5..15) and launches Wave 2',
    enteredBreak && regenPausedDuringBreak && bonus >= 5 && bonus <= 15 && g.energy === energyBefore + bonus && advancedToWave2,
    `enteredBreak=${enteredBreak}, regenPaused=${regenPausedDuringBreak}, bonus=+${bonus}, energy=${energyBefore}->${g.energy}`
  );
}

// 13. Recolored Shadow Enemy Shikigami & Giant Boss 3D models + Tiered Cost-Power Curve
{
  const g = makeGame();
  g.startBattle();
  g.spawnQueue = [];
  g._spawnEnemy('s_dog');
  g._spawnEnemy('boss_rabbit');
  const sDog = g.enemies[0];
  const bossRab = g.enemies[1];
  const modelsOk =
    sDog.mesh.userData.isShikigamiEnemy === true &&
    bossRab.mesh.userData.isShikigamiEnemy === true &&
    bossRab.mesh.userData.enemyScale >= 1.75;

  // Verify tiered cost-power curve & energy cap (180)
  g.unlockAllShikigami();
  g.energy = 180;
  g.summon('dog');
  const dogSpent = 180 - g.energy;
  g.energy = 180;
  g.summon('elephant');
  const eleSpent = 180 - g.energy;
  g.energy = 180;
  g.summon('ox');
  const oxSpent = 180 - g.energy;
  const costsOk = dogSpent === 25 && eleSpent === 145 && oxSpent === 150 && g.getSnapshot().maxEnergy === 180 && g.getSnapshot().maxUnits === 8;
  const eleSpec = g.units.find((u) => u.typeId === 'elephant').spec;
  const oxSpec = g.units.find((u) => u.typeId === 'ox').spec;
  const powerOk = eleSpec.hp >= 420 && eleSpec.damage >= 55 && oxSpec.hp >= 400 && oxSpec.damage >= 68;

  check(
    '13. Shadow Enemy Shikigami & Giant Boss models (>=1.75x) + Dog(25) vs Elephant(145)/Ox(150) & caps(180/8)',
    modelsOk && costsOk && powerOk,
    `bossScale=${bossRab.mesh.userData.enemyScale}, costs=${dogSpent}/${eleSpent}/${oxSpent}, caps=180/8`
  );
}

// 14. Rabbit Escape: 1 controllable squad slot -> 8 clones disperse across multiple enemies, soak single-target hits w/o overkill bleed, but melt to Boss AoE!
{
  const g = makeGame();
  g.unlockAllShikigami();
  g.startBattle();
  g.spawnQueue = [];
  g.energy = 100;
  g.summon('rabbit');
  const rab = g.units[0];
  const singleSlot = g.getActiveNormalCount() === 1 && rab.swarmClones.length === 8;

  // Place 3 separate single-target enemies spaced apart near the road and move Rabbit anchor nearby
  g._spawnEnemy('s_ox');      // 56 single-target dmg!
  g._spawnEnemy('s_serpent'); // 42 single-target dmg!
  g._spawnEnemy('s_dog');     // 17 single-target dmg!
  const [e1, e2, e3] = g.enemies;
  e1.mesh.position.set(1.0, g.diorama.getGroundY(1.0, 2.0), 2.0);
  e2.mesh.position.set(4.5, g.diorama.getGroundY(4.5, 2.0), 2.0);
  e3.mesh.position.set(8.0, g.diorama.getGroundY(8.0, 2.0), 2.0);
  rab.mesh.position.set(4.5, g.diorama.getGroundY(4.5, 2.0), 2.0);
  rab.manualPositioned = true;
  rab.assignedPos.copy(rab.mesh.position);
  for (const c of rab.swarmClones) c.mesh.position.copy(rab.mesh.position);

  // Let clones disperse to all 3 enemies (1.5s) while enemies are on cooldown first
  e1.cooldown = 5; e2.cooldown = 5; e3.cooldown = 5;
  for (let i = 0; i < 30; i++) g.update(0.05);
  const distinctTargets = new Set(rab.swarmClones.filter((c) => !c.dead && c.assignedEnemy).map((c) => c.assignedEnemy.id));
  const dispersedToAll3 = distinctTargets.size === 3;

  // Now let s_ox (56 single-target dmg!) swing ONCE -> must kill ONLY 1 rabbit (no overkill bleed to other 7!)
  const aliveBeforeOx = rab.swarmClones.filter((c) => !c.dead).length;
  e1.cooldown = 0;
  g.update(0.05);
  const aliveAfterOx = rab.swarmClones.filter((c) => !c.dead).length;
  const singleHitKillsOnlyOne = aliveBeforeOx === 8 && aliveAfterOx === 7;

  // Now test AoE vulnerability: cluster remaining rabbits around a Boss AoE slam (boss_ox: dmg 70, aoeRadius 3.2) -> wipes them out at once!
  const g2 = makeGame();
  g2.unlockAllShikigami();
  g2.startBattle();
  g2.spawnQueue = [];
  g2.energy = 100;
  g2.summon('rabbit');
  const rab2 = g2.units[0];
  g2._spawnEnemy('boss_ox');
  const bOx = g2.enemies[0];
  bOx.mesh.position.set(4.0, g2.diorama.getGroundY(4.0, 2.0), 2.0);
  rab2.mesh.position.set(4.0, g2.diorama.getGroundY(4.0, 2.0), 2.0);
  rab2.manualPositioned = true;
  rab2.assignedPos.copy(rab2.mesh.position);
  for (const c of rab2.swarmClones) {
    c.mesh.position.set(4.0 + Math.cos(c.orbitAngle) * 0.9, g2.diorama.getGroundY(4.0, 2.0), 2.0 + Math.sin(c.orbitAngle) * 0.9);
  }
  bOx.cooldown = 0;
  g2.update(0.05);
  const aliveAfterBossAoE = rab2.swarmClones.filter((c) => !c.dead).length;
  const wipedByAoE = aliveAfterBossAoE === 0 && rab2.dead;

  check(
    '14. Rabbit Escape: 1 slot/8 clones disperse to 3 enemies, soak 56-dmg hit w/o bleed (8->7), & melt to Boss AoE (8->0)',
    singleSlot && dispersedToAll3 && singleHitKillsOnlyOne && wipedByAoE,
    `targets=${distinctTargets.size}/3, afterSingleOx=${aliveAfterOx}/8, afterBossAoE=${aliveAfterBossAoE}/8`
  );
}

console.log(`\nTactics Summary: ${passed}/${passed + failed} passed`);
if (failed > 0) process.exit(1);
