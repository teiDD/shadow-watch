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
    '1. Startup ready state & zero auto-summon',
    s0.status === 'ready' && s0.autoPlay === false && s1.activeUnits === 0 && s1.enemiesCount === 0,
    `status=${s1.status}, auto=${s1.autoPlay}, units=${s1.activeUnits}`
  );
}

// 2. Unlimited shikigami deployment & Shrine spawn origin (NOT center of map!)
{
  const g = makeGame();
  g.startBattle();
  g.spawnQueue = [];
  g.energy = 260;
  const ok1 = g.summon('rabbit');
  const ok2 = g.summon('rabbit');
  const ok3 = g.summon('dog');
  const ok4 = g.summon('toad');
  const ok5 = g.summon('elephant');
  const allFromShrine = g.units.every((u) => Math.hypot(u.mesh.position.x - 8.6, u.mesh.position.z - -6.4) < 1.6);
  check(
    '2. Unlimited squad (>3 units) & all spawn from Main Shrine courtyard',
    ok1 && ok2 && ok3 && ok4 && ok5 && g.getActiveNormalCount() === 5 && allFromShrine,
    `active=${g.getActiveNormalCount()}, allFromShrine=${allFromShrine}`
  );
}

// 3. Elephant RTS move onto natural Central Mossy Terrace -> climbs sloped hill Y, +35% range, +25% KB, melee immunity
{
  const g = makeGame();
  g.startBattle();
  g.spawnQueue = [];
  g.energy = 200;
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
    '3. Elephant climbs natural mossy hill (+35% range hits 7.6u, +25% KB >3.2u, melee-immune)',
    arrivedHG && dmgDealt === 24 && pushed > 3.2 && meleeImmune,
    `y=${ele.mesh.position.y.toFixed(2)}, dmg=${dmgDealt}, kb=${pushed.toFixed(2)}u, meleeImmune=${meleeImmune}`
  );
}

// 4. Toad agile in Yarimizu stream & roadside puddles, and EVERY puddle can attack enemies on the road!
{
  const g = makeGame();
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

// 7. Mahoraga 10s solo vs Wave 5 Boss (~1/3 of Boss HP, NOT invulnerable)
{
  const g = makeGame();
  g.startBattle();
  g.waveIndex = 4; // Wave 5
  g.spawnQueue = [];
  g._spawnEnemy('boss');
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
    '7. Mahoraga 10s solo shaves ~1/3 (28-38%) of Wave 5 Boss HP, takes damage, & returns after 10s',
    okSummon && pct >= 28 && pct <= 38 && mahoTookDamage && mahoReturned && !boss.dead,
    `bossDmg=${bossDmg}/${bossMax} (${pct.toFixed(1)}%), mahoMinHp=${mahoMinHp}/${mahoMax}, returned=${mahoReturned}`
  );
}

// 8. Ox straight-line momentum acceleration along Northern Straight Avenue
{
  const g = makeGame();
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

// 9. Kill-driven Cursed Energy economy (slow passive trickle; defeating enemies is the primary income!)
{
  const g = makeGame();
  g.startBattle();
  g.spawnQueue = [];
  g.energy = 0;
  for (let i = 0; i < 200; i++) g.update(0.05); // 10 seconds passive regen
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

console.log(`\nTactics Summary: ${passed}/${passed + failed} passed`);
if (failed > 0) process.exit(1);
