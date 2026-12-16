// src/main.js
import * as THREE from 'three';
import { SHIKIGAMI_LIST, ENEMY_LIST } from './config.js';
import { CinderwatchRenderer, RENDER_LAYERS } from './renderer.js';
import { ShadowWatchGame } from './game.js';
import { SoundFX } from './sound.js';
import { HandSignTracker, TEN_SHADOWS_GUIDE } from './hands.js';

const canvas = document.getElementById('gameCanvas');
const cw = new CinderwatchRenderer(canvas, window.innerWidth, window.innerHeight);

const scene = new THREE.Scene();
scene.background = new THREE.Color().setRGB(0.0035, 0.008, 0.0068);

// 神谷関所 46x46 正方形断面ジオラマを45°アイソメトリック菱形構図で一望（画面右上:大篝火ビーコン塔＆本殿 / 左:二段滝＆洞窟 / 右:封印参道 / 下:赤橋＆地層断面）
const BASE_FRUSTUM_H = 44.5;
const DEFAULT_TARGET = new THREE.Vector3(0.0, 0.2, 0.0);
const camTarget = DEFAULT_TARGET.clone();
const camOffset = new THREE.Vector3(-36.0, 34.0, 36.0);
let camZoom = 1.0;

function makeOrthoBounds(w, h) {
  const aspect = Math.max(0.5, w / Math.max(1, h));
  const halfH = BASE_FRUSTUM_H * 0.5;
  const halfW = halfH * aspect;
  return { left: -halfW, right: halfW, top: halfH, bottom: -halfH };
}

const initB = makeOrthoBounds(window.innerWidth, window.innerHeight);
const camera = new THREE.OrthographicCamera(initB.left, initB.right, initB.top, initB.bottom, 0.5, 220);
camera.position.copy(camTarget).add(camOffset);
camera.lookAt(camTarget);
camera.zoom = camZoom;
camera.updateProjectionMatrix();

// 本家 Cinderwatch (29-biome.js Mirefen + 40-fx.js) と同じ3灯＋巨大ビーコン点光源構成
// 暗緑の冷月光ベースに対して、本殿砦の大篝火ビーコン（intensity=1450・影あり）が強烈な黄金の光と長い影を落とす！
const hemiLight = new THREE.HemisphereLight(0x4f9482, 0x1a2218, 1.05);
scene.add(hemiLight);

const moonLight = new THREE.DirectionalLight(0xa6e6c4, 1.32);
moonLight.position.set(14, 46, -34);
moonLight.castShadow = true;
moonLight.shadow.mapSize.set(2048, 2048);
moonLight.shadow.camera.left = -36;
moonLight.shadow.camera.right = 36;
moonLight.shadow.camera.top = 36;
moonLight.shadow.camera.bottom = -36;
moonLight.shadow.camera.near = 4;
moonLight.shadow.camera.far = 130;
moonLight.shadow.bias = -0.0005;
moonLight.shadow.normalBias = 0.06;
scene.add(moonLight);

const fillLight = new THREE.DirectionalLight(0x2f6f66, 0.30);
fillLight.position.set(30, 14, 34);
scene.add(fillLight);

const sound = new SoundFX();

/* --- トースト通知（最大2件・画面を遮らない） --- */
const toastStack = document.getElementById('toastStack');
function pushToast(msg) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  toastStack.appendChild(el);
  while (toastStack.children.length > 2) toastStack.firstElementChild.remove();
  setTimeout(() => el.remove(), 3100);
}

/* --- HUD DOM参照 --- */
const waveBadge = document.getElementById('waveBadge');
const lifeHearts = document.getElementById('lifeHearts');
const energyVal = document.getElementById('energyVal');
const energyFill = document.getElementById('energyFill');
const unitsVal = document.getElementById('unitsVal');
const killsVal = document.getElementById('killsVal');

const btnPlayPause = document.getElementById('btnPlayPause');
const btnStartWave = document.getElementById('btnStartWave');
const readyPill = document.getElementById('readyPill');
const nextWaveBar = document.getElementById('nextWaveBar');
const nextWaveTimer = document.getElementById('nextWaveTimer');
const btnNextWave = document.getElementById('btnNextWave');
const btnAuto = document.getElementById('btnAuto');
const autoLabel = document.getElementById('autoLabel');
const btnCam = document.getElementById('btnCam');
const camBtnLabel = document.getElementById('camBtnLabel');
const btnMenu = document.getElementById('btnMenu');
const menuDrawer = document.getElementById('menuDrawer');
const btnMenuUnlockAll = document.getElementById('btnMenuUnlockAll');
const btnGuide = document.getElementById('btnGuide');
const btnShader = document.getElementById('btnShader');
const btnMute = document.getElementById('btnMute');
const muteIco = document.getElementById('muteIco');
const muteLabel = document.getElementById('muteLabel');
const btnReset = document.getElementById('btnReset');
const btnUnlockAll = document.getElementById('btnUnlockAll');
const btnMahoragaQuick = document.getElementById('btnMahoragaQuick');
const mahoQuickBadge = document.getElementById('mahoQuickBadge');

const renderPanel = document.getElementById('renderPanel');
const btnClosePanel = document.getElementById('btnClosePanel');
const pipPanel = document.getElementById('pipPanel');
const gestureStatus = document.getElementById('gestureStatus');
const chargeFill = document.getElementById('chargeFill');
const selectBox = document.getElementById('selectBox');

const gestureGuideModal = document.getElementById('gestureGuideModal');
const btnCloseGuide = document.getElementById('btnCloseGuide');
const tabShikigami = document.getElementById('tabShikigami');
const tabEnemies = document.getElementById('tabEnemies');
const guideSub = document.getElementById('guideSub');
const guideGrid = document.getElementById('guideGrid');
const enemyGrid = document.getElementById('enemyGrid');

const mahoBanner = document.getElementById('mahoragaBanner');
const mahoMeta = document.getElementById('mahoMeta');
const mahoTimer = document.getElementById('mahoTimer');
const mahoFill = document.getElementById('mahoFill');
const mahoTargetBanner = document.getElementById('mahoragaTargetBanner');
const btnCancelMahoTarget = document.getElementById('btnCancelMahoTarget');
const spotFormationTray = document.getElementById('spotFormationTray');
const spotTrayName = document.getElementById('spotTrayName');
const spotTrayHint = document.getElementById('spotTrayHint');
const btnCloseSpotTray = document.getElementById('btnCloseSpotTray');
const spotSlotList = document.getElementById('spotSlotList');
const spotBar = document.getElementById('spotBar');
const zonePill = document.getElementById('zonePill');
const endModal = document.getElementById('endModal');
const endTitle = document.getElementById('endTitle');
const endDesc = document.getElementById('endDesc');
const btnEndRestart = document.getElementById('btnEndRestart');
const btnEndUnlockAll = document.getElementById('btnEndUnlockAll');

/* --- スポット内埋め込み式神召喚ドック（1〜8、神社クリック時のみ表示！魔虚羅は独立クイックボタン） --- */
const dock = document.getElementById('shikigamiDock');
const dockBtns = {};

for (const u of SHIKIGAMI_LIST) {
  if (u.id === 'mahoraga') continue;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'shiki-btn';
  btn.title = `[${u.key}] ${u.name}（呪力${u.cost}）— ${u.role}`;
  btn.innerHTML = `
    <span class="shiki-key">${u.key}</span>
    <span class="shiki-icon">${u.icon}</span>
    <span class="shiki-cost">${u.cost}</span>
  `;
  btn.addEventListener('click', () => game.summon(u.id));
  dock.appendChild(btn);
  dockBtns[u.id] = { btn, costEl: btn.querySelector('.shiki-cost') };
}

const game = new ShadowWatchGame({
  scene,
  camera,
  rendererWrapper: cw,
  sound,
  onToast: pushToast,
  onUIUpdate(snap) {
    if (snap.mahoragaTargeting) {
      waveBadge.textContent = '☸️ 魔虚羅・降臨先を選択中';
    } else if (snap.status === 'ready') {
      waveBadge.textContent = `第1段階 待機中 (全${snap.stageTotal}段階)`;
    } else if (snap.paused) {
      waveBadge.textContent = `一時停止 · 第${snap.stageIndex + 1}段階 ${snap.stageWaveIndex + 1}/${snap.stageWaveTotal}波`;
    } else if (snap.waitingForNextWave) {
      waveBadge.textContent = `第${snap.stageIndex + 1}段階 召喚準備中 (${snap.stageWaveIndex + 1}/${snap.stageWaveTotal}波完了)`;
    } else {
      waveBadge.textContent = `第${snap.stageIndex + 1}段階 ${snap.stageWaveIndex + 1}/${snap.stageWaveTotal}波 · ${snap.waveName}`;
    }

    lifeHearts.textContent = '♥ '.repeat(snap.lives).trim() || '✕';
    energyVal.textContent = `${Math.floor(snap.energy)}/${snap.maxEnergy}`;
    energyFill.style.width = `${(snap.energy / snap.maxEnergy) * 100}%`;
    const atCap = Boolean(snap.maxUnits && snap.activeUnits >= snap.maxUnits);
    unitsVal.textContent = snap.maxUnits ? `${snap.activeUnits}/${snap.maxUnits}` : String(snap.activeUnits);
    unitsVal.classList.toggle('at-cap', atCap);
    killsVal.textContent = String(snap.kills);

    readyPill.classList.toggle('hidden', snap.status !== 'ready' || Boolean(snap.activeSpotId) || Boolean(snap.mahoragaTargeting));
    mahoTargetBanner.classList.toggle('hidden', !snap.mahoragaTargeting);

    // Wave間・段階間の休憩タイム＆「今すぐ次のWave」早期呪力ボーナスバー（時間停止編成中は隠す）
    const showNextBar = snap.status === 'playing' && snap.waitingForNextWave && !snap.timeFrozen;
    nextWaveBar.classList.toggle('hidden', !showNextBar);
    if (showNextBar) {
      if (snap.waitingKind === 'stage') {
        nextWaveTimer.textContent = `🎉 第${snap.stageIndex + 1}段階 制圧！第${snap.stageIndex + 2}段階まで ${snap.interWaveTimer.toFixed(1)}s`;
        btnNextWave.innerHTML = `⚡ 今すぐ第${snap.stageIndex + 2}段階へ (+${snap.earlyWaveBonus} 呪力) <kbd>N</kbd>`;
      } else {
        nextWaveTimer.textContent = `⏳ 次のWaveまで ${snap.interWaveTimer.toFixed(1)}s（召喚準備タイム）`;
        btnNextWave.innerHTML = `⚡ 今すぐ次のWave (+${snap.earlyWaveBonus} 呪力) <kbd>N</kbd>`;
      }
    }

    const isRunning = snap.status === 'playing' && !snap.paused && !snap.timeFrozen;
    btnPlayPause.textContent = isRunning ? '⏸' : '▶';
    btnPlayPause.classList.toggle('primary', snap.status === 'ready' || snap.paused || snap.timeFrozen);
    btnPlayPause.classList.toggle('active', isRunning);

    btnAuto.classList.toggle('active', snap.autoPlay);
    if (autoLabel) autoLabel.textContent = `オート指揮：${snap.autoPlay ? 'ON' : 'OFF'}`;

    // 5つの召喚拠点バーを描画（3小社＋水たまり[蝦蟇専用]＋大鳥居上[鵺専用]）
    const spots = snap.spots || [];
    if (spotBar.children.length !== spots.length) {
      spotBar.innerHTML = '';
      for (const sp of spots) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `spot-pill kind-${sp.kind || 'shrine'}`;
        b.dataset.spotId = sp.id;
        const badgePrefix = sp.kind === 'puddle' ? '🐸' : sp.kind === 'torii' ? '🦉' : sp.label;
        b.innerHTML = `<span class="spot-key">${sp.key.toUpperCase()}</span><span class="spot-lbl">${badgePrefix} ${sp.name}</span><span class="spot-count">0/${sp.max}</span>`;
        b.addEventListener('click', () => {
          if (game.activeSpotId === sp.id) {
            game.closeSpotFormation();
          } else {
            game.openSpotFormation(sp.id);
          }
        });
        spotBar.appendChild(b);
      }
    }
    spots.forEach((sp, idx) => {
      const b = spotBar.children[idx];
      if (!b) return;
      b.classList.toggle('active', snap.activeSpotId === sp.id);
      b.classList.toggle('full', sp.filled >= sp.max);
      b.title = `[${sp.key.toUpperCase()}] ${sp.label}・${sp.name} — ${sp.shortHint}`;
      const cnt = b.querySelector('.spot-count');
      if (cnt) cnt.textContent = `${sp.filled}/${sp.max}`;
    });

    // スポット編成トレイ（選択中拠点の3枠 or 専用1枠を表示・時間停止中！）
    const activeSpot = spots.find((s) => s.id === snap.activeSpotId) || null;
    spotFormationTray.classList.toggle('hidden', !activeSpot);
    if (activeSpot) {
      spotTrayName.textContent = `${activeSpot.label}・${activeSpot.name}（${activeSpot.filled}/${activeSpot.max}）`;
      spotTrayHint.textContent = activeSpot.shortHint;
      btnCloseSpotTray.innerHTML = '✕ 閉じる <kbd>Esc</kbd>';
      spotSlotList.classList.toggle('single', activeSpot.max === 1);
      spotSlotList.innerHTML = '';
      activeSpot.slots.forEach((slot, sIdx) => {
        const card = document.createElement('div');
        card.className = `spot-slot-card ${slot ? 'filled' : ''}`;
        if (slot) {
          const hpLabel = slot.swarmMax
            ? `残${slot.swarmAlive}/${slot.swarmMax}羽`
            : `HP ${slot.hp}/${slot.maxHp}`;
          card.classList.toggle('adjusting', Boolean(slot.selected));
          card.innerHTML = `
            <div class="slot-info">
              <span class="slot-ico">${slot.icon}</span>
              <div class="slot-meta">
                <span class="slot-name">${slot.name}</span>
                <span class="slot-hp">${hpLabel}</span>
              </div>
            </div>
            <div class="slot-actions">
              ${slot.canAdjustPos ? `<button type="button" class="slot-move-btn ${slot.selected ? 'active' : ''}" title="選択して神社周りの青い円内をクリックで位置調整">📍</button>` : ''}
              <button type="button" class="slot-remove-btn" title="${slot.isFullRefund ? '編成中につき100%返還' : '解除して50%返還'}">✕ +${slot.refund}</button>
            </div>
          `;
          const mvBtn = card.querySelector('.slot-move-btn');
          if (mvBtn) {
            mvBtn.addEventListener('click', () => {
              if (slot.selected) game.clearSelection();
              else game.selectUnitById(slot.unitId);
            });
          }
          card.querySelector('.slot-remove-btn').addEventListener('click', () => {
            game.removeFromSpot(activeSpot.id, sIdx);
          });
        } else {
          const emptyMsg = activeSpot.allowedIds
            ? activeSpot.allowedIds[0] === 'toad'
              ? '🐸 蝦蟇専用枠：手印 / 2キーで配置'
              : '🦉 鵺専用枠：手印 / 3キーで鳥居上へ配置'
            : `枠${sIdx + 1}：手印 / 1〜8で召喚`;
          card.innerHTML = `<span class="slot-empty-txt">${emptyMsg}</span>`;
        }
        spotSlotList.appendChild(card);
      });
    }

    // 選択中の式神（神社範囲内の位置調整）または魔虚羅降臨中の自由移動ヒントバーを表示
    if (snap.selectedCount > 0 && snap.selectedSummary) {
      zonePill.classList.remove('hidden');
      zonePill.classList.add('selected');
      zonePill.textContent = snap.selectedSummary;
    } else if (snap.mahoragaRemaining > 0) {
      zonePill.classList.remove('hidden');
      zonePill.classList.add('selected');
      zonePill.textContent = '☸️ 魔虚羅 降臨中 — マップ全域どこでもクリックで自由移動！';
    } else {
      zonePill.classList.add('hidden');
    }

    if (snap.mahoragaRemaining > 0) {
      mahoBanner.classList.remove('hidden');
      mahoMeta.textContent = `HP ${snap.mahoragaHp}`;
      mahoTimer.textContent = `${snap.mahoragaRemaining.toFixed(1)}s`;
      mahoFill.style.width = `${(snap.mahoragaRemaining / 10) * 100}%`;
    } else {
      mahoBanner.classList.add('hidden');
    }

    // 段階解放 + 全体上限(9体) + 選択中スポット満員/専用フィルタ + 呪力
    const unlockedSet = new Set(snap.unlockedIds || ['dog']);
    const globalFull = Boolean(snap.maxUnits && snap.activeUnits >= snap.maxUnits);
    const activeSpotFull = activeSpot ? activeSpot.filled >= activeSpot.max : globalFull;
    for (const u of SHIKIGAMI_LIST) {
      if (u.id === 'mahoraga') continue;
      const entry = dockBtns[u.id];
      const unlocked = unlockedSet.has(u.id);
      const restrictedOut = Boolean(activeSpot?.allowedIds && !activeSpot.allowedIds.includes(u.id));
      const dedicatedMatch = Boolean(activeSpot?.allowedIds && activeSpot.allowedIds.includes(u.id) && !activeSpotFull && !globalFull);
      const capBlocked = globalFull || activeSpotFull || restrictedOut;
      const affordable = !capBlocked && snap.energy >= u.cost;
      // 専用スポット（水たまり＝蝦蟇 / 大鳥居＝鵺）では対象式神のみ表示してスッキリ！
      entry.btn.classList.toggle('spot-hidden', restrictedOut);
      entry.btn.classList.toggle('locked', !unlocked);
      entry.btn.classList.toggle('disabled', !unlocked || !affordable);
      entry.btn.classList.toggle('spot-match', unlocked && dedicatedMatch && snap.energy >= u.cost);
      entry.costEl.textContent = unlocked ? String(u.cost) : '🔒';
      entry.btn.title = unlocked
        ? globalFull
          ? `⚠️ 全体上限（${snap.activeUnits}/${snap.maxUnits}）`
          : activeSpotFull
            ? `⚠️ この陣は満員（${activeSpot.filled}/${activeSpot.max}）`
            : `[${u.key}] ${u.name}（呪力${u.cost}）— ${u.role}`
        : `🔒 [${u.key}] ${u.name} — 第${u.unlockStage}段階ボス撃破で解放`;
    }

    // 魔虚羅クイックボタン（スポット不要・いつでも降臨地点選択可）
    if (btnMahoragaQuick) {
      const mahoUnlocked = unlockedSet.has('mahoraga');
      const mahoReady = mahoUnlocked && snap.lives >= 2 && snap.mahoragaRemaining <= 0;
      btnMahoragaQuick.classList.toggle('locked', !mahoUnlocked);
      btnMahoragaQuick.classList.toggle('disabled', !mahoReady);
      if (mahoQuickBadge) {
        mahoQuickBadge.textContent = !mahoUnlocked ? '🔒' : snap.mahoragaRemaining > 0 ? `${snap.mahoragaRemaining.toFixed(0)}s` : '♥-1';
      }
    }

    const allUnlocked = unlockedSet.size >= SHIKIGAMI_LIST.length;
    if (btnUnlockAll) {
      btnUnlockAll.textContent = allUnlocked ? '✅ 全式神解放済' : '🔓 全式神解放';
      btnUnlockAll.disabled = allUnlocked;
    }
    if (btnMenuUnlockAll) {
      btnMenuUnlockAll.disabled = allUnlocked;
      btnMenuUnlockAll.innerHTML = allUnlocked
        ? '<span>✅</span><span>全9式神 解放済</span>'
        : '<span>🔓</span><span>全9式神を解放</span>';
    }

    if (snap.status === 'victory' || snap.status === 'defeat') {
      endModal.classList.remove('hidden');
      endTitle.textContent = snap.status === 'victory' ? '🏆 全8段階 調伏完了！' : '💀 本殿陥落';
      endDesc.textContent =
        snap.status === 'victory'
          ? `全${snap.stageTotal}段階（全${snap.waveTotal}波）の影式神を調伏し、${snap.kills}体を祓除しました！`
          : `第${snap.stageIndex + 1}段階（${snap.stageWaveIndex + 1}/${snap.stageWaveTotal}波）で本殿を突破されました（祓除数：${snap.kills}体）。`;
    } else {
      endModal.classList.add('hidden');
    }
  },
});

/* --- メニュー開閉＆上部操作 --- */
function setMenuOpen(open) {
  menuDrawer.classList.toggle('hidden', !open);
  btnMenu.classList.toggle('active', open);
}
btnMenu.addEventListener('click', (e) => {
  e.stopPropagation();
  setMenuOpen(menuDrawer.classList.contains('hidden'));
});
window.addEventListener('click', (e) => {
  if (!menuDrawer.classList.contains('hidden') && !menuDrawer.contains(e.target) && !btnMenu.contains(e.target)) {
    setMenuOpen(false);
  }
});

btnPlayPause.addEventListener('click', () => game.togglePause());
btnStartWave.addEventListener('click', () => game.startBattle());
btnNextWave.addEventListener('click', () => game.callNextWaveEarly());
btnCloseSpotTray.addEventListener('click', () => {
  game.closeSpotFormation();
});
btnCancelMahoTarget.addEventListener('click', () => game.cancelMahoragaDrop());
btnMahoragaQuick.addEventListener('click', () => game.summon('mahoraga'));

btnAuto.addEventListener('click', () => {
  game.autoPlay = !game.autoPlay;
  if (game.autoPlay && game.status === 'ready') game.startBattle();
  pushToast(game.autoPlay ? '🤖 オート指揮 ON' : '✋ 手動指揮へ切替');
  game._emitUI();
});

btnMute.addEventListener('click', () => {
  sound.muted = !sound.muted;
  if (muteIco) muteIco.textContent = sound.muted ? '🔇' : '🔊';
  if (muteLabel) muteLabel.textContent = `効果音：${sound.muted ? 'OFF' : 'ON'}`;
  btnMute.classList.toggle('active', !sound.muted);
});

btnReset.addEventListener('click', () => {
  setMenuOpen(false);
  game.reset();
});
btnEndRestart.addEventListener('click', () => game.reset());
btnEndUnlockAll.addEventListener('click', () => game.reset({ unlockAll: true }));
btnUnlockAll.addEventListener('click', () => game.unlockAllShikigami());
btnMenuUnlockAll.addEventListener('click', () => {
  game.unlockAllShikigami();
  setMenuOpen(false);
});

/* --- 別窓図鑑モーダル（式神＆手印 / 呪霊図鑑） --- */
const guideMeterMap = {};
const guideById = Object.fromEntries(TEN_SHADOWS_GUIDE.map((g) => [g.id, g]));

for (const u of SHIKIGAMI_LIST) {
  const g = guideById[u.id];
  const item = document.createElement('div');
  item.className = 'guide-item';
  const unlockStr = u.unlockStage === 0 ? '初期解放' : `第${u.unlockStage}段階ボスで解放`;
  const statStr = u.lifeCost
    ? `♥-1 / HP${u.hp} / 10s / ${unlockStr}`
    : `呪力${u.cost} / HP${u.hp} / 攻${u.damage}${u.canUseHighGround ? ' / 高台◎' : ''} / ${unlockStr}`;
  item.innerHTML = `
    <div class="guide-item-head">
      <span class="guide-icon">${u.icon}</span>
      <strong>[${u.key}] ${u.name}</strong>
      <span class="guide-stat-badge">${statStr}</span>
      <span class="guide-pct">0%</span>
    </div>
    <div class="guide-role">強み：${u.role}</div>
    <div class="guide-weak">弱点：${u.weakness}</div>
    <div class="guide-terrain">地形：${u.terrainHint}</div>
    <div class="guide-divider"></div>
    <div class="guide-short">🖐 ${g ? g.short : u.gesture}</div>
    <div class="guide-steps">${g ? g.steps : ''}</div>
    <div class="guide-tip">コツ：${g ? g.tip : ''}</div>
    <div class="guide-bar"><div class="guide-bar-fill"></div></div>
  `;
  guideGrid.appendChild(item);
  guideMeterMap[u.id] = {
    el: item,
    pct: item.querySelector('.guide-pct'),
    fill: item.querySelector('.guide-bar-fill'),
  };
}

for (const e of ENEMY_LIST) {
  const item = document.createElement('div');
  item.className = 'guide-item';
  const badges = [
    `HP ${e.hp}`,
    `速度 ${e.speed}`,
    `攻 ${e.damage}`,
    e.flatArmor ? `装甲 -${e.flatArmor}` : null,
    e.canHitHighGround ? '高台攻撃可' : '高台安全',
    e.canHitFlying ? '対空あり' : '対空なし',
    e.ignoreUnits ? '式神無視' : null,
    e.healAmount ? `回復 +${e.healAmount}` : null,
  ]
    .filter(Boolean)
    .map((s) => `<span>${s}</span>`)
    .join('');

  item.innerHTML = `
    <div class="guide-item-head">
      <span class="guide-icon">${e.icon}</span>
      <strong>${e.name}</strong>
      <span class="guide-stat-badge">報酬 +${e.reward}</span>
    </div>
    <div class="enemy-stats">${badges}</div>
    <div class="guide-steps">${e.desc}</div>
    <div class="enemy-counter">対策：${e.counter}</div>
  `;
  enemyGrid.appendChild(item);
}

function setGuideOpen(open) {
  if (open) setMenuOpen(false);
  gestureGuideModal.classList.toggle('hidden', !open);
  btnGuide.classList.toggle('active', open);
}
btnGuide.addEventListener('click', () => setGuideOpen(gestureGuideModal.classList.contains('hidden')));
btnCloseGuide.addEventListener('click', () => setGuideOpen(false));
gestureGuideModal.addEventListener('click', (e) => {
  if (e.target === gestureGuideModal) setGuideOpen(false);
});

tabShikigami.addEventListener('click', () => {
  tabShikigami.classList.add('active');
  tabEnemies.classList.remove('active');
  guideGrid.classList.remove('hidden');
  enemyGrid.classList.add('hidden');
  guideSub.textContent = '3つの陣（各3体まで）をクリックして時間停止中にゆっくり組み合わせ編成（カメラ手印／1〜8召喚） · 魔虚羅(9)のみ降臨地点選択＆自由移動';
});
tabEnemies.addEventListener('click', () => {
  tabEnemies.classList.add('active');
  tabShikigami.classList.remove('active');
  enemyGrid.classList.remove('hidden');
  guideGrid.classList.add('hidden');
  guideSub.textContent = '敵として現れる色違い影式神＆各段階の巨大ボスの特性と対策（ボス調伏で味方解放！）';
});

/* --- カメラ手印（OFF時はPiPごと完全非表示） --- */
const hands = new HandSignTracker(document.getElementById('camVideo'), document.getElementById('handPip'));

btnCam.addEventListener('click', async () => {
  if (hands.active) {
    hands.stop();
    btnCam.classList.remove('active');
    if (camBtnLabel) camBtnLabel.textContent = '手印カメラ';
    pipPanel.classList.add('hidden');
    pushToast('📷 カメラ手印 OFF');
  } else {
    pushToast('📷 カメラ起動中…');
    const ok = await hands.start();
    btnCam.classList.toggle('active', ok);
    if (camBtnLabel) camBtnLabel.textContent = ok ? '手印 ON' : '手印カメラ';
    pipPanel.classList.toggle('hidden', !ok);
    if (!ok) pushToast('カメラを利用できませんでした（1〜9キー／神社メニューで召喚可能）');
  }
});

/* --- 描画シェーダー比較ドロワー（デフォルト非表示・🎨 / R で開閉） --- */
const layerToggleList = document.getElementById('layerToggleList');
const layerExplain = document.getElementById('layerExplain');
const btnPresetRaw = document.getElementById('btnPresetRaw');
const btnPresetLight = document.getElementById('btnPresetLight');
const btnPresetFull = document.getElementById('btnPresetFull');

function setShaderDrawerOpen(open) {
  if (open) setMenuOpen(false);
  renderPanel.classList.toggle('hidden', !open);
  btnShader.classList.toggle('active', open);
}
btnShader.addEventListener('click', () => setShaderDrawerOpen(renderPanel.classList.contains('hidden')));
btnClosePanel.addEventListener('click', () => setShaderDrawerOpen(false));

const btnSplit = document.createElement('button');
btnSplit.type = 'button';
btnSplit.className = 'preset-btn split-toggle-btn';
btnSplit.textContent = '🌗 左右スプリット比較: OFF';
layerToggleList.parentNode.insertBefore(btnSplit, layerToggleList);

const splitHandle = document.createElement('div');
splitHandle.className = 'split-handle';
splitHandle.innerHTML = '<div class="split-knob">⇄</div>';
document.body.appendChild(splitHandle);

const checkboxes = {};
for (const layer of RENDER_LAYERS) {
  const row = document.createElement('label');
  row.className = 'layer-row';
  row.innerHTML = `<span>${layer.label}</span><input type="checkbox" checked />`;
  const cb = row.querySelector('input');
  cb.addEventListener('change', () => {
    cw.setLayer(layer.key, cb.checked);
    layerExplain.innerHTML = `<strong>${layer.label}：</strong>${layer.desc}`;
    syncPresets();
  });
  row.addEventListener('mouseenter', () => {
    layerExplain.innerHTML = `<strong>${layer.label}：</strong>${layer.desc}`;
  });
  layerToggleList.appendChild(row);
  checkboxes[layer.key] = cb;
}

function syncCheckboxes() {
  for (const l of RENDER_LAYERS) checkboxes[l.key].checked = cw.layers[l.key];
}
function syncPresets() {
  const vals = Object.values(cw.layers);
  const allOn = vals.every(Boolean);
  const allOff = vals.every((v) => !v);
  btnPresetRaw.classList.toggle('active', allOff);
  btnPresetFull.classList.toggle('active', allOn);
  btnPresetLight.classList.toggle('active', !allOn && !allOff);
}

btnPresetRaw.addEventListener('click', () => { cw.setPreset('raw'); syncCheckboxes(); syncPresets(); });
btnPresetLight.addEventListener('click', () => { cw.setPreset('light'); syncCheckboxes(); syncPresets(); });
btnPresetFull.addEventListener('click', () => { cw.setPreset('full'); syncCheckboxes(); syncPresets(); });

btnSplit.addEventListener('click', () => {
  if (!cw.splitEnabled) { cw.setPreset('full'); syncCheckboxes(); syncPresets(); }
  cw.setSplit(!cw.splitEnabled, cw.splitPos);
  btnSplit.classList.toggle('active', cw.splitEnabled);
  btnSplit.textContent = `🌗 左右スプリット比較: ${cw.splitEnabled ? 'ON' : 'OFF'}`;
  splitHandle.classList.toggle('visible', cw.splitEnabled);
  splitHandle.style.left = `${cw.splitPos * 100}%`;
});

let dragSplit = false;
splitHandle.addEventListener('pointerdown', (e) => { dragSplit = true; splitHandle.setPointerCapture(e.pointerId); });
window.addEventListener('pointermove', (e) => {
  if (!dragSplit) return;
  cw.setSplit(true, e.clientX / window.innerWidth);
  splitHandle.style.left = `${cw.splitPos * 100}%`;
});
window.addEventListener('pointerup', () => { dragSplit = false; });

/* --- RTS ポインター操作（左クリック選択/移動・左ドラッグ枠選択・右ドラッグカメラパン・右クリック移動） --- */
let ptrMode = null; // 'left' | 'pan'
let ptrStartX = 0;
let ptrStartY = 0;
let ptrLastX = 0;
let ptrLastY = 0;
let ptrDragged = false;
let ptrShift = false;

canvas.addEventListener('contextmenu', (e) => e.preventDefault());

canvas.addEventListener('pointerdown', (e) => {
  if (e.button === 0) {
    ptrMode = 'left';
    ptrStartX = e.clientX;
    ptrStartY = e.clientY;
    ptrLastX = e.clientX;
    ptrLastY = e.clientY;
    ptrDragged = false;
    ptrShift = e.shiftKey;
  } else if (e.button === 2 || e.button === 1) {
    ptrMode = 'pan';
    ptrStartX = e.clientX;
    ptrStartY = e.clientY;
    ptrLastX = e.clientX;
    ptrLastY = e.clientY;
    ptrDragged = false;
  }
});

window.addEventListener('pointermove', (e) => {
  if (game.mahoragaTargeting) {
    const rect = canvas.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    game.updateMahoragaDropPreview(nx, ny);
  }
  if (!ptrMode) return;
  const dist = Math.hypot(e.clientX - ptrStartX, e.clientY - ptrStartY);
  if (dist > 7) ptrDragged = true;

  if (ptrMode === 'left' && ptrDragged && !game.mahoragaTargeting) {
    const minX = Math.min(ptrStartX, e.clientX);
    const minY = Math.min(ptrStartY, e.clientY);
    const w = Math.abs(e.clientX - ptrStartX);
    const h = Math.abs(e.clientY - ptrStartY);
    selectBox.classList.remove('hidden');
    selectBox.style.left = `${minX}px`;
    selectBox.style.top = `${minY}px`;
    selectBox.style.width = `${w}px`;
    selectBox.style.height = `${h}px`;
  } else if (ptrMode === 'pan' && ptrDragged) {
    const dx = e.clientX - ptrLastX;
    const dy = e.clientY - ptrLastY;
    panCameraByScreenDelta(dx, dy);
  }
  ptrLastX = e.clientX;
  ptrLastY = e.clientY;
});

window.addEventListener('pointerup', (e) => {
  if (!ptrMode) return;
  const mode = ptrMode;
  ptrMode = null;
  selectBox.classList.add('hidden');

  const rect = canvas.getBoundingClientRect();
  const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  const ny = -((e.clientY - rect.top) / rect.height) * 2 + 1;

  if (mode === 'left') {
    if (ptrDragged && !game.mahoragaTargeting) {
      // 左ドラッグ範囲選択（マーキーボックス）で式神をまとめて選択！
      game.selectUnitsInScreenRect(ptrStartX, ptrStartY, e.clientX, e.clientY, rect, ptrShift);
      return;
    }
    if (!game.mahoragaTargeting) {
      // 1) まずクリック位置の式神を判定（式神をクリックすると選択＆所属神社の移動可能範囲円を表示！）
      const pickedUnit = game.pickUnitByScreen(e.clientX, e.clientY, rect);
      if (pickedUnit) {
        game.selectUnit(pickedUnit, ptrShift);
        return;
      }
      // 2) 式神を選択中でない場合のみ、大鳥居の上など3Dスポット直接クリックを優先
      if (game.selectedIds.size === 0) {
        const pickedSpot = game.pickSpotByScreen(e.clientX, e.clientY, rect);
        if (pickedSpot) {
          game.openSpotFormation(pickedSpot.id);
          return;
        }
      }
    }
    game.handleGroundClick(nx, ny, false);
  } else if (mode === 'pan' && !ptrDragged && e.button === 2) {
    game.handleGroundClick(nx, ny, true);
  }
});

// 画面スクリーン空間デルタからアイソメトリック地面平面のパン量を算出
function panCameraByScreenDelta(dxPx, dyPx) {
  const worldPerPx = (BASE_FRUSTUM_H / camZoom) / Math.max(1, window.innerHeight);
  // Camera right & horizontal-forward axes on XZ plane
  const fwd = new THREE.Vector3(-camOffset.x, 0, -camOffset.z).normalize();
  const right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize();
  camTarget.addScaledVector(right, -dxPx * worldPerPx * 1.15);
  camTarget.addScaledVector(fwd, dyPx * worldPerPx * 1.55);
  camTarget.x = Math.max(-16, Math.min(16, camTarget.x));
  camTarget.z = Math.max(-16, Math.min(16, camTarget.z));
}

canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  const factor = e.deltaY > 0 ? 0.91 : 1.1;
  camZoom = Math.min(2.35, Math.max(0.72, camZoom * factor));
  camera.zoom = camZoom;
  camera.updateProjectionMatrix();
}, { passive: false });

/* --- キーボード操作（WASD/矢印パン・1-9召喚・Q全選択・Tab切替・Space開戦/停止） --- */
const keysHeld = new Set();

window.addEventListener('keydown', (e) => {
  const lower = e.key.toLowerCase();
  keysHeld.add(lower);

  if (e.key === 'Escape') {
    if (!menuDrawer.classList.contains('hidden')) {
      setMenuOpen(false);
    } else if (game.mahoragaTargeting) {
      game.cancelMahoragaDrop();
    } else if (game.activeSpotId) {
      game.closeSpotFormation();
    } else if (!gestureGuideModal.classList.contains('hidden')) {
      setGuideOpen(false);
    } else if (!renderPanel.classList.contains('hidden')) {
      setShaderDrawerOpen(false);
    } else {
      game.clearSelection();
    }
    return;
  }
  if (e.code === 'Space') {
    e.preventDefault();
    game.togglePause();
    return;
  }
  const spotKeyMap = { z: 0, x: 1, c: 2, f: 3, g: 4 };
  if (lower in spotKeyMap) {
    const sp = game.spots[spotKeyMap[lower]];
    if (sp) {
      if (game.activeSpotId === sp.id) game.closeSpotFormation();
      else game.openSpotFormation(sp.id);
    }
    return;
  }
  if (e.key === 'Tab') {
    e.preventDefault();
    game.cycleUnitSelection();
    return;
  }
  if (e.key === 'Backspace' || e.key === 'Delete') {
    if (game.dismissSelectedUnits() > 0) e.preventDefault();
    return;
  }
  if (lower === 'q') {
    const n = game.selectAllUnits();
    if (n > 0) pushToast(`🎯 全式神（${n}体）を選択`);
    return;
  }
  const unit = SHIKIGAMI_LIST.find((u) => u.key === e.key);
  if (unit) game.summon(unit.id);
  if (e.key === '0') {
    const isFull = Object.values(cw.layers).every(Boolean);
    cw.setPreset(isFull ? 'raw' : 'full');
    syncCheckboxes();
    syncPresets();
    pushToast(isFull ? '🎨 RAW（素の3D）表示' : '🎨 FULL（完成シェーダー）表示');
  }
  if (lower === 'r') setShaderDrawerOpen(renderPanel.classList.contains('hidden'));
  if (lower === 'h') setGuideOpen(gestureGuideModal.classList.contains('hidden'));
  if (lower === 'n' && game.waitingForNextWave) {
    game.callNextWaveEarly();
  }
  if (lower === 'v') {
    camZoom = 1.0;
    camTarget.copy(DEFAULT_TARGET);
    camera.zoom = camZoom;
    camera.updateProjectionMatrix();
  }
});

window.addEventListener('keyup', (e) => {
  keysHeld.delete(e.key.toLowerCase());
});

window.addEventListener('resize', () => {
  const b = makeOrthoBounds(window.innerWidth, window.innerHeight);
  camera.left = b.left;
  camera.right = b.right;
  camera.top = b.top;
  camera.bottom = b.bottom;
  camera.updateProjectionMatrix();
  cw.resize(window.innerWidth, window.innerHeight);
});

/* --- 自動テスト＆デバッグ用フック --- */
window.advanceTime = (ms) => {
  const steps = Math.max(1, Math.round(ms / 16));
  const dt = ms / 1000 / steps;
  for (let i = 0; i < steps; i++) game.update(dt);
};
window.render_game_to_text = () => JSON.stringify(game.getSnapshot(), null, 2);
window.__game = game;

/* --- メインループ --- */
const clock = new THREE.Clock();
let elapsed = 0;
const panFwd = new THREE.Vector3(-camOffset.x, 0, -camOffset.z).normalize();
const panRight = new THREE.Vector3().crossVectors(panFwd, new THREE.Vector3(0, 1, 0)).normalize();

function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(clock.getDelta(), 0.05);
  elapsed += dt;

  // WASD / 矢印キーによる滑らかなカメラパン
  const panSpd = (22 / camZoom) * dt;
  if (keysHeld.has('w') || keysHeld.has('arrowup')) camTarget.addScaledVector(panFwd, panSpd);
  if (keysHeld.has('s') || keysHeld.has('arrowdown')) camTarget.addScaledVector(panFwd, -panSpd);
  if (keysHeld.has('d') || keysHeld.has('arrowright')) camTarget.addScaledVector(panRight, panSpd);
  if (keysHeld.has('a') || keysHeld.has('arrowleft')) camTarget.addScaledVector(panRight, -panSpd);
  camTarget.x = Math.max(-16, Math.min(16, camTarget.x));
  camTarget.z = Math.max(-16, Math.min(16, camTarget.z));

  if (hands.active) {
    const res = hands.update(dt);
    chargeFill.style.width = `${res.progress * 100}%`;
    if (res.sign) {
      const spec = SHIKIGAMI_LIST.find((u) => u.id === res.sign);
      const pct = Math.round((res.confidence || 0) * 100);
      gestureStatus.textContent = `認識：${spec?.icon ?? ''} ${spec?.name ?? res.sign} ${pct}%`;
    } else {
      const hTxt = res.handCount >= 2 ? '両手検出中' : res.handCount === 1 ? '片手検出' : '手未検出';
      gestureStatus.textContent = `${hTxt} — 手印で召喚`;
    }
    if (res.scores && !gestureGuideModal.classList.contains('hidden')) {
      for (const [id, m] of Object.entries(guideMeterMap)) {
        const v = Math.round((res.scores[id] || 0) * 100);
        m.pct.textContent = `${v}%`;
        m.fill.style.width = `${v}%`;
        m.el.classList.toggle('matched', res.sign === id);
      }
    }
    if (res.triggered) game.summon(res.triggered);
  }

  game.update(dt);

  const shake = game.vfx.getShakeOffset();
  camera.position.copy(camTarget).add(camOffset).add(shake);
  camera.lookAt(camTarget);

  cw.render(scene, camera, dt, elapsed, {
    moonLight,
    hemiLight,
    fillLight,
    bonfireLights: game.diorama.bonfireLights,
  });
}
loop();
