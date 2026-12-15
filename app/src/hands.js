// src/hands.js
// Ten Shadows (十種影法術) orientation-independent, palm-scale-normalized hand sign recognizer.
// Calibrated directly to the manga/anime hand signs:
//   dog (玉犬):      Both hands horizontal & close, same direction, BOTH thumbs raised as ears, front hand fingers extended (snout/jaw) + back hand curled/layered.
//   toad (蝦蟇):     Wrists wide apart left/right, upper index/middle tips touching + lower thumb tips touching -> diamond ◇.
//   nue (鵺):        Wrists/thumbs crossed/close at center, BOTH hands wide open (4 fingers extended), fingertips splayed outward like wings.
//   rabbit (脱兎):   Hands close/layered with index+middle extended UPWARD as bunny ears while ring+pinky curled (also supports 1-hand occlusion fallback).
//   elephant (満象): Both hands layered horizontally facing same direction, fingers flat/angled slightly down (trunk/tusks), thumbs NOT raised.
//   deer (円鹿):     Lower hand flat & horizontal (snout), upper hand cupped/curled UPWARD above it (antlers).
//   mahoraga (魔虚羅): Both hands tightly clenched fists held in front ("布瑠部由良由良").

const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

export const TEN_SHADOWS_GUIDE = [
  {
    id: 'dog',
    name: '玉犬・渾',
    icon: '🐺',
    short: '両手で犬の横顔（親指2本を耳に）',
    steps: '前手を横に伸ばして親指を立て（耳）、中指と薬指の間を開いて口にする。後ろ手を甲に重ねて親指を立て2本目の耳に。',
    tip: '親指を2本とも上へピンと立て、指先を横方向へ向けるのがコツ。',
  },
  {
    id: 'toad',
    name: '蝦蟇',
    icon: '🐸',
    short: '両手で菱形 ◇（指先上＋親指下）',
    steps: '両手首を左右に開き、人差し指・中指の先を上で合わせ、親指の先を下で合わせて大きな菱形 ◇ を作る。',
    tip: '手首同士を左右に広げて、親指同士・中指同士をしっかり近づける。',
  },
  {
    id: 'nue',
    name: '鵺',
    icon: '🦉',
    short: '手首交差＋両手パーで翼を広げる',
    steps: '両手首を胸の前で交差させ、両方の親指を中央で立てて絡め、左右4本ずつの指をパッと外側へ広げる。',
    tip: '手首を近づけ、指先は左右へ大きくハの字に開く（蝦蟇の逆シルエット）。',
  },
  {
    id: 'rabbit',
    name: '脱兎',
    icon: '🐇',
    short: '両手重ね・2本指を上に立てて耳に',
    steps: '片手の人差し指・中指を真上〜斜め上に立ててウサギの耳にし、薬指・小指は曲げる。もう片手を下に添えて頭を作る。',
    tip: '人差し指と中指の2本だけを上に立て、薬指・小指をしっかり握り込む。',
  },
  {
    id: 'elephant',
    name: '満象',
    icon: '🐘',
    short: '両手を水平重ね・親指伏せ＆鼻垂れ',
    steps: '下の手を水平に伸ばし（中指・薬指をやや下向きに鼻のように垂らす）、上の手を甲の上から水平に被せて重ねる。',
    tip: '玉犬と違い、親指は上に立てず水平〜下向きに伏せて重ねる。',
  },
  {
    id: 'deer',
    name: '円鹿',
    icon: '🦌',
    short: '下の手を水平パー＋上の手を上向き角',
    steps: '下の手をまっすぐ水平に伸ばし（鹿の鼻）、そのすぐ上に上の手を手のひら上向きで乗せ、指先を上へ反らせて角を作る。',
    tip: '下の手は真っ直ぐ横、上の手は指先を上へ反らせたお椀（カップ）型にする。',
  },
  {
    id: 'serpent',
    name: '大蛇',
    icon: '🐍',
    short: '片手で影絵の蛇（手首縦＋指を横へ曲げ下顎に親指）',
    steps: '片手の手首を縦に立て、人差し指〜小指を真横へ曲げて揃えて蛇の頭にし、親指も下側で横へ伸ばして下顎を作る（斜め上45°揃えにも対応）。',
    tip: '手首は縦、指先と親指を同じ横方向へ突き出して影絵の蛇の横顔を作る（片手印）。',
  },
  {
    id: 'ox',
    name: '貫牛',
    icon: '🐂',
    short: '下を握り拳＋上の手の指を上へ立てて牛の角',
    steps: '下の手を握り拳（牛の顔）にして構え、すぐ上に重ねた上の手の指先を真上へ立てて牛の角を作る。',
    tip: '下は完全なグー、上は手首を近づけて指先を真上へ突き上げる（玉犬は指が横向き、貫牛は指が上向き）。',
  },
  {
    id: 'mahoraga',
    name: '魔虚羅',
    icon: '☸️',
    short: '両拳を胸の前で構える（布瑠部由良由良）',
    steps: '両手をしっかり握り拳（グー）にして、胸の前〜顔の高さで前後に並べて構える。',
    tip: '両手とも4本指を完全に握り込むだけでOK（ライフ2以上必要）。',
  },
];

const SIGN_META = Object.fromEntries(
  TEN_SHADOWS_GUIDE.map((g) => [g.id, { label: g.name.split('・')[0], icon: g.icon }])
);

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function ramp(v, lo, hi) {
  if (hi === lo) return v >= hi ? 1 : 0;
  return clamp01((v - lo) / (hi - lo));
}

function dist2(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function dist3(a, b) {
  const dz = ((a.z || 0) - (b.z || 0)) * 0.55;
  return Math.hypot(a.x - b.x, a.y - b.y, dz);
}

function vec2(a, b) {
  return { x: b.x - a.x, y: b.y - a.y };
}

function norm2(v) {
  const l = Math.hypot(v.x, v.y) || 1e-6;
  return { x: v.x / l, y: v.y / l };
}

function dot2(a, b) {
  return a.x * b.x + a.y * b.y;
}

// Orientation-independent finger extension score in [0..1]
// Works identically whether hand points UP, SIDEWAYS, DIAGONAL, or DOWN,
// AND correctly detects front-facing clenched fists where MCP->PIP->DIP->TIP fold straight back toward the wrist.
function fingerExt(lm, mcpIdx, pipIdx, dipIdx, tipIdx) {
  const w = lm[0];
  const mcp = lm[mcpIdx];
  const pip = lm[pipIdx];
  const dip = lm[dipIdx];
  const tip = lm[tipIdx];

  // Forward direction from wrist through knuckle vs knuckle to tip:
  // Extended finger points SAME way (+1), clenched fist folds BACK toward wrist (-1)!
  const vPalm = norm2(vec2(w, mcp));
  const vReach = norm2(vec2(mcp, tip));
  const forwardScore = ramp(dot2(vPalm, vReach), -0.1, 0.72);

  // Segment alignment (straight finger => dot ~ 1.0, curled => <= 0.2)
  const v1 = norm2(vec2(mcp, pip));
  const v2 = norm2(vec2(pip, dip));
  const v3 = norm2(vec2(dip, tip));
  const angleScore = ramp((dot2(v1, v2) + dot2(v2, v3)) * 0.5, 0.15, 0.88);

  // Tip-to-wrist vs MCP-to-wrist ratio (extended ~ 1.75-2.0, clenched fist ~ 0.6-1.1)
  const dMcp = Math.max(1e-4, dist3(w, mcp));
  const dTip = dist3(w, tip);
  const ratioScore = ramp(dTip / dMcp, 1.08, 1.62);

  return clamp01((angleScore * 0.45 + ratioScore * 0.55) * (0.15 + 0.85 * forwardScore) * ramp(dTip / dMcp, 0.78, 1.18));
}

// Thumb extension + raised/abducted metrics (orientation-free + upward ear check)
function thumbMetrics(lm, palmSize) {
  const cmc = lm[1];
  const mcp = lm[2];
  const ip = lm[3];
  const tip = lm[4];
  const idxMcp = lm[5];
  const midMcp = lm[9];
  const pinkyMcp = lm[17];

  const v1 = norm2(vec2(cmc, mcp));
  const v2 = norm2(vec2(mcp, ip));
  const v3 = norm2(vec2(ip, tip));
  const straight = ramp((dot2(v1, v2) + dot2(v2, v3)) * 0.5, 0.2, 0.86);

  const spreadFromIndex = ramp(dist2(tip, idxMcp) / palmSize, 0.42, 0.95);
  const spreadFromPalm = ramp(dist2(tip, midMcp) / palmSize, 0.55, 1.15);

  // Upward "ear" score: thumb tip clearly above index/mid knuckles & pointing upward
  const dirUp = norm2(vec2(mcp, tip));
  const pointingUp = ramp(-dirUp.y, 0.28, 0.82);
  const aboveKnuckles = ramp((Math.min(idxMcp.y, midMcp.y) - tip.y) / palmSize, -0.05, 0.48);
  const aboveWrist = ramp((lm[0].y - tip.y) / palmSize, 0.25, 0.95);
  const raisedUp = clamp01(pointingUp * 0.48 + aboveKnuckles * 0.34 + aboveWrist * 0.18);

  // Tucked/fist check
  const tucked = clamp01(1 - ramp(dist2(tip, pinkyMcp) / palmSize, 0.45, 1.15));

  return {
    ext: clamp01(straight * 0.55 + Math.max(spreadFromIndex, spreadFromPalm) * 0.45),
    spread: spreadFromIndex,
    raisedUp,
    tucked,
  };
}

// Extract rich, scale- and orientation-invariant features for one hand
export function extractHandFeatures(lm) {
  const wrist = lm[0];
  const idxMcp = lm[5];
  const midMcp = lm[9];
  const ringMcp = lm[13];
  const pinkyMcp = lm[17];

  const palmCenter = {
    x: (wrist.x + idxMcp.x + midMcp.x + ringMcp.x + pinkyMcp.x) / 5,
    y: (wrist.y + idxMcp.y + midMcp.y + ringMcp.y + pinkyMcp.y) / 5,
  };
  const palmSize = Math.max(0.045, (dist2(wrist, midMcp) + dist2(idxMcp, pinkyMcp) * 1.15) * 0.5);

  const index = fingerExt(lm, 5, 6, 7, 8);
  const middle = fingerExt(lm, 9, 10, 11, 12);
  const ring = fingerExt(lm, 13, 14, 15, 16);
  const pinky = fingerExt(lm, 17, 18, 19, 20);
  const thumb = thumbMetrics(lm, palmSize);

  const fourAvg = (index + middle + ring + pinky) / 4;
  const extCount = (index > 0.55 ? 1 : 0) + (middle > 0.55 ? 1 : 0) + (ring > 0.55 ? 1 : 0) + (pinky > 0.55 ? 1 : 0);

  // Hand forward direction (wrist -> middle MCP)
  // Natural horizontal shadow-puppet hands tilt ~20-35 deg upward from wrist, so |x|/|y| ~ 1.3-1.6 is already strongly horizontal
  const dir = norm2(vec2(wrist, midMcp));
  const horizontalness = ramp(Math.abs(dir.x) / (Math.abs(dir.y) + 0.12), 0.52, 1.42);
  // Diagonal-up angle (~30..65 deg from vertical) used by 1-hand Great Serpent
  const diagonalUp = clamp01(
    ramp(Math.abs(dir.x), 0.28, 0.58) *
    ramp(0.92 - Math.abs(dir.x), 0.0, 0.28) *
    ramp(-dir.y, 0.28, 0.58) *
    ramp(0.95 - Math.abs(dir.y), 0.0, 0.25)
  );
  // Tightly held index+middle+ring tips (serpent snout vs splayed palm)
  const fingersAligned = clamp01(
    ramp(0.62 - dist2(lm[8], lm[12]) / palmSize, 0.0, 0.34) * 0.55 +
    ramp(0.68 - dist2(lm[12], lm[16]) / palmSize, 0.0, 0.38) * 0.45
  );
  // Strong vertical upward orientation (used by Piercing Ox front horn hand)
  const verticalUp = ramp(-dir.y - Math.abs(dir.x) * 0.48, 0.22, 0.72);
  // Real shadow-puppet Great Serpent (大蛇) cobra-head geometry:
  // Wrist->knuckles rises steeply UP (neck), while fingers bend ~70-100 deg SIDEWAYS into a tight horizontal snout
  // and the thumb extends horizontally in the same direction BELOW the snout as the open lower jaw.
  const vMidReach = vec2(lm[9], lm[12]);
  const vRingReach = vec2(lm[13], lm[16]);
  const vPinkyReach = vec2(lm[17], lm[20]);
  const snoutVec = {
    x: (vMidReach.x + vRingReach.x + vPinkyReach.x) / 3,
    y: (vMidReach.y + vRingReach.y + vPinkyReach.y) / 3,
  };
  const snoutDir = norm2(snoutVec);
  const neckUp = ramp(-dir.y, 0.45, 0.82);
  const snoutHoriz = ramp(Math.abs(snoutDir.x) / (Math.abs(snoutDir.y) + 0.14), 0.95, 2.2);
  const bendDot = dot2(dir, snoutDir);
  const neckSnoutBend = clamp01(ramp(0.84 - bendDot, 0.0, 0.38) * ramp(bendDot, -0.45, 0.02));
  const avgSnoutReach =
    (dist2(lm[9], lm[12]) + dist2(lm[13], lm[16]) + dist2(lm[17], lm[20])) / (3 * palmSize);
  const snoutReach = ramp(avgSnoutReach, 0.42, 0.72);
  const snoutTight = clamp01(
    ramp(0.58 - dist2(lm[12], lm[16]) / palmSize, 0.0, 0.32) * 0.55 +
    ramp(0.62 - dist2(lm[16], lm[20]) / palmSize, 0.0, 0.34) * 0.45
  );
  const snoutSignX = snoutDir.x >= 0 ? 1 : -1;
  const thumbSameSide = ramp(((lm[4].x - wrist.x) / palmSize) * snoutSignX, 0.15, 0.58);
  const thumbBelowSnout = ramp((lm[4].y - lm[12].y) / palmSize, 0.18, 0.65);
  const snakeJaw = clamp01(thumbSameSide * 0.45 + thumbBelowSnout * 0.35 + (1 - thumb.raisedUp) * 0.2);
  const serpentHead = clamp01(
    (neckUp * 0.20 + snoutHoriz * 0.22 + neckSnoutBend * 0.18 + snoutReach * 0.14 + snoutTight * 0.12 + snakeJaw * 0.14) *
    ramp(neckUp, 0.3, 0.72) *
    ramp(snoutHoriz, 0.35, 0.75) *
    ramp(snoutReach, 0.3, 0.7) *
    ramp(neckSnoutBend, 0.25, 0.68) *
    ramp(snakeJaw, 0.35, 0.75)
  );
  // Canine mouth split between middle tip (12) and ring tip (16) — iconic Divine Dogs feature
  const mouthSplit = ramp(dist2(lm[12], lm[16]) / palmSize, 0.42, 0.92);

  // Average tip position of 4 fingers
  const tipsAvg = {
    x: (lm[8].x + lm[12].x + lm[16].x + lm[20].x) / 4,
    y: (lm[8].y + lm[12].y + lm[16].y + lm[20].y) / 4,
  };
  const mcpsAvg = {
    x: (idxMcp.x + midMcp.x + ringMcp.x + pinkyMcp.x) / 4,
    y: (idxMcp.y + midMcp.y + ringMcp.y + pinkyMcp.y) / 4,
  };
  // Upward-pointing fingers (MCP -> TIP pointing strongly upward, e.g. Piercing Ox bull horns above lower fist)
  const fingerReachVec = vec2(mcpsAvg, tipsAvg);
  const fingerReachLen = Math.hypot(fingerReachVec.x, fingerReachVec.y) / palmSize;
  const fingerReachDir = norm2(fingerReachVec);
  const tipsPointUp = clamp01(
    ramp(-fingerReachDir.y - Math.abs(fingerReachDir.x) * 0.35, 0.35, 0.8) *
    ramp(fingerReachLen, 0.45, 0.88)
  );
  // Horizontal finger reach (MCP -> TIP extending sideways even when wrist sits lower than knuckles!)
  const fingersHoriz = clamp01(
    ramp(Math.abs(fingerReachDir.x) / (Math.abs(fingerReachDir.y) + 0.14), 0.52, 1.48) *
    ramp(fingerReachLen, 0.42, 0.88)
  );

  // Clenched fist score: all 4 tips tucked close to palm & low extension
  const avgTipToPalm =
    (dist2(lm[8], palmCenter) + dist2(lm[12], palmCenter) + dist2(lm[16], palmCenter) + dist2(lm[20], palmCenter)) /
    (4 * palmSize);
  const fist = clamp01(
    ramp(1 - fourAvg, 0.52, 0.88) * 0.6 +
    ramp(1.18 - avgTipToPalm, 0.0, 0.52) * 0.4
  );

  // Open flat hand score (4 fingers extended)
  const open = clamp01(ramp(fourAvg, 0.55, 0.86) * ramp(Math.min(index, middle), 0.45, 0.82));

  // Upward cupped/antler hand (Round Deer top hand): tips clearly ABOVE knuckles and slightly curved/spread
  const tipsAboveMcps = ramp((mcpsAvg.y - tipsAvg.y) / palmSize, 0.12, 0.75);
  const tipsSpread = ramp(dist2(lm[8], lm[20]) / palmSize, 0.55, 1.25);
  const notFist = ramp(fourAvg, 0.22, 0.65);
  const antlerCup = clamp01(tipsAboveMcps * 0.52 + notFist * 0.3 + tipsSpread * 0.18);

  // Bunny ears on this hand: index & middle extended upward, ring & pinky curled
  const idxDir = norm2(vec2(lm[5], lm[8]));
  const midDir = norm2(vec2(lm[9], lm[12]));
  const earsUp = ramp((-idxDir.y - midDir.y) * 0.5, 0.35, 0.82);
  const bunnyEars = clamp01(
    Math.min(index, middle) * 0.42 +
    (1 - Math.max(ring, pinky)) * 0.38 +
    earsUp * 0.2
  );

  // Flat/downward elephant snout hand: fingers extended roughly horizontally or angled slightly down, NOT curled up
  const tipSlopeDown = ramp((tipsAvg.y - wrist.y) / palmSize, -0.35, 0.42);
  const horizPose = Math.max(horizontalness, fingersHoriz);
  const flatHorizontal = clamp01(horizPose * 0.54 + ramp(fourAvg, 0.42, 0.82) * 0.32 + tipSlopeDown * 0.14);

  return {
    lm,
    wrist,
    palmCenter,
    palmSize,
    index,
    middle,
    ring,
    pinky,
    thumb,
    fourAvg,
    extCount,
    dir,
    horizontalness,
    fingersHoriz,
    fingerReachDir,
    diagonalUp,
    fingersAligned,
    verticalUp,
    tipsPointUp,
    serpentHead,
    mouthSplit,
    tipsAvg,
    mcpsAvg,
    fist,
    open,
    antlerCup,
    bunnyEars,
    flatHorizontal,
  };
}

// Pure score function exported so both live camera & unit tests can verify all 7 Ten Shadows hand signs.
// Optional `context.recentTwoHandElephant` (0..1) carries over confidence when overlapping hands occlude the upper hand into 1 hand.
export function scoreTenShadows(rawHands, context = {}) {
  const scores = {
    dog: 0,
    toad: 0,
    nue: 0,
    rabbit: 0,
    elephant: 0,
    deer: 0,
    serpent: 0,
    ox: 0,
    mahoraga: 0,
  };

  if (!rawHands || rawHands.length === 0) {
    return { best: null, confidence: 0, scores, handCount: 0, elephantPrePose: false };
  }

  if (rawHands.length === 1) {
    // 1-hand occlusion fallback (when hands overlap tightly and MediaPipe only sees 1 hand):
    //   rabbit:   vertical index+middle UP, ring+pinky curled
    //   dog:      horizontal hand with thumb raised straight UP as ear (thumbUp >= 0.68)
    //   elephant: horizontal/slightly-tilted open hand with thumb NOT straight up (matches lower visible hand of stacked Max Elephant)
    const h = extractHandFeatures(rawHands[0]);

    // Rabbit Escape (脱兎)
    scores.rabbit = clamp01(h.bunnyEars * 0.96 * ramp(h.index + h.middle, 1.3, 1.85) * ramp(1 - h.ring, 0.5, 0.85));

    // Divine Dog (玉犬): requires thumb clearly raised straight UP (dog ear)
    const jawSplit = ramp(dist2(h.lm[12], h.lm[20]) / h.palmSize, 0.45, 0.95);
    scores.dog = clamp01(
      h.horizontalness * 0.32 +
      h.thumb.raisedUp * 0.38 +
      Math.min(h.index, h.middle) * 0.2 +
      jawSplit * 0.1
    ) * ramp(h.thumb.raisedUp, 0.62, 0.88) * ramp(h.horizontalness, 0.45, 0.8);

    // Max Elephant (満象) 1-hand occlusion fallback:
    // Matches the visible horizontal hand when the upper hand merges/disappears into occlusion.
    const thumbNotStraightUp = clamp01(1 - ramp(h.thumb.raisedUp, 0.42, 0.78));
    const notFist = ramp(1 - h.fist, 0.45, 0.82);
    const strongHoriz = ramp(Math.abs(h.dir.x) / (Math.abs(h.dir.y) + 0.1), 0.78, 1.55);
    const hasExtendedFingers = clamp01(
      ramp(Math.max(h.index, h.middle, h.ring), 0.5, 0.85) * 0.65 +
      ramp(h.fourAvg, 0.28, 0.62) * 0.35
    );
    const inCenter = h.palmCenter.x > 0.1 && h.palmCenter.x < 0.9 ? 1.0 : 0.45;
    let ele1 = clamp01(
      (strongHoriz * 0.38 + thumbNotStraightUp * 0.28 + hasExtendedFingers * 0.34) *
      notFist *
      inCenter *
      ramp(strongHoriz, 0.32, 0.68) *
      ramp(thumbNotStraightUp, 0.35, 0.75) *
      (1 - clamp01(scores.rabbit * 0.85))
    );
    // Temporal occlusion lock: if both hands were just seen stacked/approaching horizontally before upper hand vanished, boost cleanly!
    const carry = clamp01(context.recentTwoHandElephant || 0);
    if (carry > 0.05 && notFist > 0.5 && strongHoriz > 0.25 && scores.rabbit < 0.45 && h.thumb.raisedUp < 0.75) {
      ele1 = Math.max(ele1, clamp01(0.76 + carry * 0.2));
    }
    scores.elephant = ele1;

    // Great Serpent (大蛇): 1-hand shadow snake!
    // Supports BOTH:
    //  (A) Real shadow-puppet cobra head: vertical wrist->knuckles neck + fingers bent sideways into tight snout + thumb extended sideways below as lower jaw
    //  (B) Straight diagonal-up (~35-60 deg) aligned 3-finger serpent head
    const triadExt = clamp01(Math.min(h.index, h.middle) * 0.55 + h.ring * 0.45);
    const thumbSepar = ramp(h.thumb.spread, 0.2, 0.65);
    const serpentDiag = clamp01(
      (h.diagonalUp * 0.36 + triadExt * 0.28 + h.fingersAligned * 0.24 + thumbSepar * 0.12) *
      notFist *
      ramp(h.diagonalUp, 0.35, 0.72) *
      ramp(triadExt, 0.45, 0.8) *
      ramp(h.fingersAligned, 0.28, 0.68) *
      (1 - clamp01(scores.rabbit * 0.85))
    );
    const serpentCobra = clamp01(
      h.serpentHead *
      notFist *
      (1 - clamp01(scores.rabbit * 0.85))
    );
    scores.serpent = Math.max(serpentDiag, serpentCobra);
    // Avoid 1-hand elephant stealing a clearly recognized serpent hand
    if (scores.serpent > 0.55) {
      scores.elephant *= clamp01(1 - scores.serpent * 0.85);
    }

    const ranked = Object.entries(scores).sort((a, b) => b[1] - a[1]);
    const [bestId, bestVal] = ranked[0];
    return {
      best: bestVal >= 0.58 ? bestId : null,
      confidence: bestVal,
      topCandidate: bestId,
      scores,
      handCount: 1,
      elephantPrePose: false,
    };
  }

  // ---- TWO-HAND TEN SHADOWS GEOMETRIC CLASSIFICATION ----
  const a = extractHandFeatures(rawHands[0]);
  const b = extractHandFeatures(rawHands[1]);
  const S = Math.max(0.05, (a.palmSize + b.palmSize) * 0.5);

  // Order left/right & upper/lower in normalized camera coordinates
  const [leftH, rightH] = a.palmCenter.x <= b.palmCenter.x ? [a, b] : [b, a];
  const [upperH, lowerH] = a.palmCenter.y <= b.palmCenter.y ? [a, b] : [b, a];

  const wristDist = dist2(a.wrist, b.wrist) / S;
  const palmDist = dist2(a.palmCenter, b.palmCenter) / S;
  const idxTipDist = dist2(a.lm[8], b.lm[8]) / S;
  const midTipDist = dist2(a.lm[12], b.lm[12]) / S;
  const topTipDist = Math.min(idxTipDist, midTipDist, dist2(a.lm[8], b.lm[12]) / S, dist2(a.lm[12], b.lm[8]) / S);
  const thumbTipDist = dist2(a.lm[4], b.lm[4]) / S;
  const dirDot = dot2(a.dir, b.dir); // +1 same direction, -1 facing opposite/each other

  const handsClose = ramp(2.15 - palmDist, 0.0, 1.25);
  const sameDirection = ramp(dirDot, 0.25, 0.82);
  const bothHorizontal = clamp01((a.horizontalness + b.horizontalness) * 0.5);

  // 1) MAHORAGA (魔虚羅): Both hands clenched fists held in front
  {
    const bothFist = Math.min(a.fist, b.fist);
    const avgFist = (a.fist + b.fist) * 0.5;
    const fistProx = ramp(4.4 - palmDist, 0.0, 1.8);
    scores.mahoraga = clamp01((bothFist * 0.72 + avgFist * 0.28) * fistProx);
  }

  // 2) TOAD (蝦蟇): Diamond ◇ — wrists wide apart, left hand points inward-right & right hand points inward-left,
  //    upper index/middle tips touching + lower thumb tips touching
  {
    const wristsApart = ramp(wristDist, 1.35, 2.55);
    const topsTouching = ramp(1.45 - topTipDist, 0.0, 0.95);
    const thumbsTouching = ramp(1.5 - thumbTipDist, 0.0, 1.0);
    const avgTopY = (a.lm[8].y + b.lm[8].y + a.lm[12].y + b.lm[12].y) * 0.25;
    const avgThumbY = (a.lm[4].y + b.lm[4].y) * 0.5;
    const diamondVertical = ramp((avgThumbY - avgTopY) / S, 0.15, 0.95);
    // Horizontal inward-facing check (mirror opposite of Nue!) so upward-tilted diamond ◇ scores ~100%
    const inwardSpan = ramp(leftH.dir.x - rightH.dir.x, 0.45, 1.1);
    const bothInward = ramp(Math.min(leftH.dir.x, -rightH.dir.x), 0.15, 0.48);
    const facingEachOther = clamp01(inwardSpan * 0.55 + bothInward * 0.45);
    const notFists = ramp((a.index + b.index + a.middle + b.middle) * 0.25, 0.35, 0.78);
    scores.toad = clamp01(
      (wristsApart * 0.24 + topsTouching * 0.28 + thumbsTouching * 0.24 + diamondVertical * 0.14 + facingEachOther * 0.1) *
      notFists *
      ramp(wristsApart, 0.25, 0.72) *
      ramp(facingEachOther, 0.22, 0.65) *
      ramp(topsTouching * 0.6 + thumbsTouching * 0.4, 0.25, 0.65)
    );
  }

  // 3) NUE (鵺): Wrists/thumbs close at center, left hand splayed left & right hand splayed right (V-wings).
  //    Supports BOTH wide-open flat wings AND naturally curved/depth-angled wings with interlocked raised center thumbs.
  {
    const bothOpen = Math.min(a.open, b.open) * 0.65 + (a.open + b.open) * 0.175;
    const centerAnchor = Math.max(ramp(1.95 - wristDist, 0.0, 1.1), ramp(1.45 - thumbTipDist, 0.0, 0.95));
    const wingSpread = ramp(midTipDist - wristDist, 0.2, 1.4);
    const tipWidth = ramp(midTipDist, 1.55, 2.5);
    const outwardSpan = ramp((rightH.tipsAvg.x - leftH.tipsAvg.x) / S - (rightH.wrist.x - leftH.wrist.x) / S, 0.25, 1.45);
    // Measure horizontal V-splay (left hand points left, right hand points right) so natural upward V-wings score ~100%
    const horizSplay = ramp(rightH.dir.x - leftH.dir.x, 0.42, 1.02);
    const bothOutward = ramp(Math.min(-leftH.dir.x, rightH.dir.x), 0.14, 0.46);
    const oppositeWings = clamp01(horizSplay * 0.55 + bothOutward * 0.45);
    const thumbsUpCenter = ramp((a.thumb.raisedUp + b.thumb.raisedUp) * 0.5, 0.15, 0.75);

    const openWingsNue = clamp01(
      (bothOpen * 0.30 + centerAnchor * 0.24 + wingSpread * 0.16 + tipWidth * 0.10 + outwardSpan * 0.08 + oppositeWings * 0.12) *
      (0.92 + 0.08 * thumbsUpCenter) *
      ramp(bothOpen, 0.42, 0.75) *
      ramp(oppositeWings, 0.25, 0.65) *
      ramp(wingSpread * 0.6 + outwardSpan * 0.4, 0.22, 0.6)
    );

    // Curved / depth-angled bird-wing Nue: wrists joined at center, both thumbs raised upright at center,
    // palms & fingertips strongly splayed outward left/right, and NOT double clenched fists (Mahoraga).
    const tightWrists = ramp(1.35 - wristDist, 0.0, 0.75);
    const bothThumbsUp = ramp(Math.min(a.thumb.raisedUp, b.thumb.raisedUp), 0.45, 0.76);
    const thumbsCenter = ramp(1.5 - thumbTipDist, 0.0, 0.85);
    const palmSplay = ramp(palmDist - wristDist, 0.35, 0.85);
    const wingsLevel = ramp(1.15 - Math.abs(leftH.palmCenter.y - rightH.palmCenter.y) / S, 0.0, 0.65);
    const notDoubleFist = ramp(1 - Math.min(a.fist, b.fist), 0.28, 0.68);
    const hasWingReach = ramp(Math.max(a.index, a.middle, b.index, b.middle), 0.45, 0.85);
    const curvedWingsNue = clamp01(
      (tightWrists * 0.20 + bothThumbsUp * 0.20 + oppositeWings * 0.20 + wingSpread * 0.14 + outwardSpan * 0.14 + palmSplay * 0.12) *
      (0.9 + 0.1 * thumbsCenter) *
      ramp(tightWrists, 0.35, 0.75) *
      ramp(bothThumbsUp, 0.35, 0.75) *
      ramp(oppositeWings, 0.45, 0.8) *
      ramp(wingSpread * 0.5 + outwardSpan * 0.5, 0.45, 0.8) *
      wingsLevel *
      notDoubleFist *
      hasWingReach
    );

    scores.nue = Math.max(openWingsNue, curvedWingsNue);
  }

  // 4) RABBIT ESCAPE (脱兎): Supports BOTH classic 2-finger bunny-ears AND manga layered two-hand shadow puppet!
  //    In manga layered pose: hands stacked closely same direction (dirDot > 0.65, palmDist < 1.6),
  //    upper hand's thumb points straight UP while lower hand's thumb stays low/horizontal below palm center (huge vertical thumb split > 2.2*S).
  const thumbVertSpread = (lowerH.lm[4].y - upperH.lm[4].y) / S;
  const lowerThumbLow = clamp01(
    (1 - lowerH.thumb.raisedUp) * 0.55 +
    ramp((lowerH.lm[4].y - lowerH.palmCenter.y) / S, 0.2, 0.95) * 0.45
  );
  {
    const bestEars = Math.max(a.bunnyEars, b.bunnyEars);
    const earHand = a.bunnyEars >= b.bunnyEars ? a : b;
    const otherHand = earHand === a ? b : a;
    const otherNotWideOpen = ramp(1 - otherHand.open * 0.65, 0.2, 0.8);
    const closeBonus = ramp(2.2 - palmDist, 0.0, 1.2);
    const notDiamond = clamp01(1 - scores.toad * 0.9);
    const peaceEarsRabbit = clamp01(
      (bestEars * 0.64 + closeBonus * 0.24 + otherNotWideOpen * 0.12) *
      ramp(bestEars, 0.48, 0.78) *
      ramp(closeBonus, 0.15, 0.6)
    );

    const upperThumbUp = upperH.thumb.raisedUp;
    const hugeThumbSplit = ramp(thumbVertSpread, 1.85, 2.65);
    const tightStack = ramp(1.75 - palmDist, 0.0, 0.85);
    const layeredShadowRabbit = clamp01(
      (tightStack * 0.20 + sameDirection * 0.20 + upperThumbUp * 0.20 + lowerThumbLow * 0.16 + hugeThumbSplit * 0.24) *
      ramp(hugeThumbSplit, 0.25, 0.72) *
      ramp(upperThumbUp, 0.45, 0.82) *
      ramp(lowerThumbLow, 0.25, 0.7) *
      ramp(sameDirection, 0.4, 0.78)
    );

    scores.rabbit = clamp01(Math.max(peaceEarsRabbit, layeredShadowRabbit) * notDiamond);
  }

  // 5) DIVINE DOGS (玉犬): Asymmetric shadow-wolf combo!
  //    Front hand horizontal & extended (snout, often with middle-ring "mouth split") with thumb straight UP (ear),
  //    back hand cupped/curled tightly over the front hand's knuckles (high curl/fist contrast) with thumb tips close (2nd ear).
  {
    const frontH = a.fourAvg >= b.fourAvg ? a : b;
    const backH = frontH === a ? b : a;

    const frontSnout = Math.min(frontH.index, frontH.middle);
    const frontHoriz = frontH.horizontalness;
    const frontThumbUp = frontH.thumb.raisedUp;
    const backCurled = clamp01(backH.fist * 0.65 + ramp(1 - backH.fourAvg, 0.35, 0.85) * 0.35);
    const earsNear = ramp(1.65 - thumbTipDist, 0.0, 1.05);
    const backThumbPresent = ramp(backH.thumb.raisedUp + backH.thumb.ext * 0.5, 0.25, 0.85);
    const closeLayered = ramp(2.05 - palmDist, 0.0, 1.15);
    const mouthBonus = frontH.mouthSplit;
    const notBunny = clamp01(1 - scores.rabbit * 0.8);
    const notToad = clamp01(1 - scores.toad * 0.85);
    const notNue = clamp01(1 - scores.nue * 0.85);
    const frontNotHornsUp = clamp01(1 - frontH.tipsPointUp * 0.85);

    const asymmetricDog = clamp01(
      (frontSnout * 0.22 + frontHoriz * 0.16 + frontThumbUp * 0.22 + backCurled * 0.18 + earsNear * 0.12 + closeLayered * 0.1) *
      (0.92 + 0.08 * Math.max(mouthBonus, backThumbPresent)) *
      ramp(frontHoriz, 0.22, 0.62) *
      ramp(frontThumbUp, 0.45, 0.82) *
      ramp(frontSnout, 0.45, 0.8) *
      ramp(backCurled, 0.28, 0.7) *
      ramp(closeLayered, 0.25, 0.65) *
      frontNotHornsUp
    );
    const parallelEarsDog = clamp01(
      (closeLayered * 0.22 + sameDirection * 0.18 + frontHoriz * 0.18 + Math.min(a.thumb.raisedUp, b.thumb.raisedUp) * 0.24 + earsNear * 0.1 + frontSnout * 0.08) *
      ramp(sameDirection, 0.25, 0.65) *
      ramp(Math.min(a.thumb.raisedUp, b.thumb.raisedUp), 0.4, 0.75) *
      ramp(frontSnout, 0.45, 0.8)
    );
    scores.dog = clamp01(Math.max(asymmetricDog, parallelEarsDog) * notBunny * notToad * notNue);
  }

  // 6) ROUND DEER (円鹿): Lower hand flat horizontal (snout), upper hand rests on/above it
  //    with fingers cupped & curled UPWARD (antlers), and thumbs NOT split vertically opposite like Rabbit Escape!
  {
    const vertStack = ramp((lowerH.palmCenter.y - upperH.palmCenter.y) / S, 0.1, 0.72);
    const horizAligned = ramp(1.85 - Math.abs(lowerH.palmCenter.x - upperH.palmCenter.x) / S, 0.0, 1.1);
    const lowerFlat = clamp01(lowerH.horizontalness * 0.52 + lowerH.open * 0.48);
    const upperAntler = upperH.antlerCup;
    const tipsSeparatedUp = ramp((lowerH.tipsAvg.y - upperH.tipsAvg.y) / S, 0.24, 1.05);
    const notSplitRabbitThumbs = ramp(2.55 - thumbVertSpread, 0.0, 0.85);
    const notRabbit = clamp01(1 - scores.rabbit * 0.85);
    scores.deer = clamp01(
      (vertStack * 0.2 + horizAligned * 0.14 + lowerFlat * 0.24 + upperAntler * 0.26 + tipsSeparatedUp * 0.16) *
      ramp(tipsSeparatedUp * 0.65 + vertStack * 0.35, 0.22, 0.62) *
      ramp(upperAntler, 0.34, 0.7) *
      ramp(lowerFlat, 0.36, 0.72) *
      notSplitRabbitThumbs *
      notRabbit
    );
  }

  // 7) MAX ELEPHANT (満象): Both hands layered or slightly separated facing SAME direction with horizontal fingers/trunk,
  //    thumbs NOT raised straight up like Dog ears, and upper hand NOT cupped upward like Round Deer!
  let elephantPrePose = false;
  {
    const bestFlat = Math.max(a.flatHorizontal, b.flatHorizontal);
    const avgFlat = (a.flatHorizontal + b.flatHorizontal) * 0.5;
    const flatScore = avgFlat * 0.4 + bestFlat * 0.6;
    const eleClose = ramp(3.0 - palmDist, 0.0, 1.55);
    const thumbsNotStraightUp = clamp01(1 - ramp(Math.max(a.thumb.raisedUp, b.thumb.raisedUp), 0.48, 0.85));
    const fingerDirDot = dot2(a.fingerReachDir, b.fingerReachDir);
    const sameFingerDir = ramp(fingerDirDot, 0.35, 0.86);
    const bothFingersHoriz = clamp01(Math.min(a.fingersHoriz, b.fingersHoriz) * 0.6 + (a.fingersHoriz + b.fingersHoriz) * 0.2);
    // Do not penalize antlerCup when the upper hand's fingers clearly extend horizontally forward (elephant trunk pose!)
    const upperTrueCup = upperH.antlerCup * clamp01(1 - upperH.fingersHoriz * 0.82);
    const notAntlerCup = clamp01(1 - upperTrueCup * 0.78);
    const notDeer = clamp01(1 - scores.deer * 0.9);
    const notRabbit = clamp01(1 - scores.rabbit * 0.85);
    const tipsNear = ramp(2.8 - midTipDist, 0.0, 1.45);
    const notFists = ramp(Math.max(a.fourAvg, b.fourAvg), 0.34, 0.72) * ramp(1 - Math.min(a.fist, b.fist), 0.25, 0.65);

    const stackedElephant = clamp01(
      (eleClose * 0.22 + sameDirection * 0.24 + flatScore * 0.26 + thumbsNotStraightUp * 0.18 + tipsNear * 0.1) *
      1.15 *
      notFists *
      notAntlerCup *
      notDeer *
      notRabbit *
      ramp(sameDirection, 0.25, 0.68) *
      ramp(thumbsNotStraightUp, 0.25, 0.62)
    );

    // Slightly separated parallel-trunk Max Elephant (prevents 2-hand webcam occlusion while keeping clear horizontal snout!)
    const separatedElephant = clamp01(
      (eleClose * 0.20 + sameDirection * 0.22 + sameFingerDir * 0.18 + bothFingersHoriz * 0.24 + thumbsNotStraightUp * 0.16) *
      1.12 *
      notFists *
      notDeer *
      notRabbit *
      ramp(sameDirection, 0.55, 0.85) *
      ramp(bothFingersHoriz, 0.42, 0.78) *
      ramp(thumbsNotStraightUp, 0.35, 0.75)
    );

    scores.elephant = Math.max(stackedElephant, separatedElephant);
    // Flag pre-pose so if upper hand disappears into occlusion on the next frame, 1-hand carry-over locks Elephant!
    elephantPrePose = scores.elephant >= 0.42 || (sameDirection > 0.65 && bestFlat > 0.55 && eleClose > 0.4 && thumbsNotStraightUp > 0.45 && notRabbit > 0.5);
  }

  // 8) PIERCING OX (貫牛): Lower/back hand clenched into a tight FIST (bull snout), upper/front hand stacked closely
  //    with fingers pointing VERTICALLY UPWARD (bull horns — either full vertical hand OR horizontal wrist with MCP->TIP straight up)!
  {
    const fistH = a.fist >= b.fist ? a : b;
    const hornH = fistH === a ? b : a;
    const strongFist = ramp(fistH.fist, 0.52, 0.85);
    const hornNotFist = ramp(1 - hornH.fist, 0.4, 0.82);
    const hornUp = Math.max(hornH.verticalUp, hornH.tipsPointUp);
    const hornFingersUp = ramp(Math.max(hornH.index, hornH.middle, hornH.pinky), 0.42, 0.82);
    const crossedClose = ramp(2.15 - palmDist, 0.0, 1.15);
    const hornAboveFist = ramp((fistH.tipsAvg.y - hornH.tipsAvg.y) / S, 0.2, 1.25);
    // Exclude Mahoraga (both fists), Dog (horizontal front hand), Nue (outward V-wings), and Rabbit (pure peace-ears without tight fist contrast)
    const notDog = clamp01(1 - ramp(scores.dog, 0.45, 0.85));
    const notRabbit = clamp01(1 - ramp(scores.rabbit, 0.48, 0.85));
    const notMaho = clamp01(1 - ramp(scores.mahoraga, 0.45, 0.85));
    const notNue = clamp01(1 - ramp(scores.nue, 0.45, 0.82));
    scores.ox = clamp01(
      (strongFist * 0.28 + hornNotFist * 0.14 + hornUp * 0.26 + hornFingersUp * 0.12 + crossedClose * 0.12 + hornAboveFist * 0.08) *
      ramp(strongFist, 0.35, 0.75) *
      ramp(hornUp, 0.32, 0.72) *
      ramp(crossedClose, 0.2, 0.6) *
      notDog *
      notRabbit *
      notMaho *
      notNue
    );
  }

  const ranked = Object.entries(scores).sort((x, y) => y[1] - x[1]);
  const [bestId, bestVal] = ranked[0];
  const secondVal = ranked[1] ? ranked[1][1] : 0;

  // Require clear confidence AND avoid ambiguous noise
  const accepted = bestVal >= 0.54 && (bestVal - secondVal >= 0.06 || bestVal >= 0.72);
  return {
    best: accepted ? bestId : null,
    confidence: bestVal,
    topCandidate: bestId,
    scores,
    handCount: 2,
    elephantPrePose,
  };
}

export class HandSignTracker {
  constructor(videoEl, pipCanvas) {
    this.video = videoEl;
    this.canvas = pipCanvas;
    this.ctx = pipCanvas.getContext('2d');
    this.active = false;
    this.landmarker = null;
    this.stream = null;
    this.detectedSign = null;
    this.holdTime = 0;
    this.holdTarget = 0.42;
    this.graceTimer = 0;
    this.cooldownTimer = 0;
    this.elephantCarry = 0;
    this.lastLandmarks = [];
    this.smoothedLandmarks = [];
    this.lastScores = {};
    this.lastConfidence = 0;
    this.lastHandCount = 0;
    this.lastVideoTime = -1;
  }

  async start() {
    if (this.active) return true;
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 480, height: 360, facingMode: 'user' },
        audio: false,
      });
      this.video.srcObject = this.stream;
      await this.video.play();

      const vision = await import('@mediapipe/tasks-vision');
      const wasmRoot = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.32/wasm';
      const fileset = await vision.FilesetResolver.forVisionTasks(wasmRoot);
      const modelUrl =
        'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

      try {
        this.landmarker = await vision.HandLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: modelUrl, delegate: 'GPU' },
          runningMode: 'VIDEO',
          numHands: 2,
          minHandDetectionConfidence: 0.32,
          minHandPresenceConfidence: 0.32,
          minTrackingConfidence: 0.32,
        });
      } catch {
        // Fallback to CPU delegate if WebGL GPU delegate fails on some browsers
        this.landmarker = await vision.HandLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: modelUrl, delegate: 'CPU' },
          runningMode: 'VIDEO',
          numHands: 2,
          minHandDetectionConfidence: 0.32,
          minHandPresenceConfidence: 0.32,
          minTrackingConfidence: 0.32,
        });
      }

      this.active = true;
      return true;
    } catch (err) {
      console.warn('カメラ手印初期化に失敗（クリック／1〜7キーで引き続きプレイ可能）:', err);
      this.stop();
      return false;
    }
  }

  stop() {
    this.active = false;
    this.detectedSign = null;
    this.holdTime = 0;
    this.graceTimer = 0;
    this.cooldownTimer = 0;
    this.elephantCarry = 0;
    this.lastLandmarks = [];
    this.smoothedLandmarks = [];
    this.lastScores = {};
    this.lastConfidence = 0;
    this.lastHandCount = 0;
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    this.video.srcObject = null;
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  _smoothHands(rawHands) {
    if (!rawHands || rawHands.length === 0) {
      this.smoothedLandmarks = [];
      return [];
    }
    // Sort consistently by wrist X so smoothing tracks left/right hand stably
    const ordered = rawHands.slice().sort((h1, h2) => h1[0].x - h2[0].x);
    if (this.smoothedLandmarks.length !== ordered.length) {
      this.smoothedLandmarks = ordered.map((h) => h.map((p) => ({ x: p.x, y: p.y, z: p.z || 0 })));
      return this.smoothedLandmarks;
    }
    const alpha = 0.55;
    for (let hi = 0; hi < ordered.length; hi++) {
      for (let pi = 0; pi < ordered[hi].length; pi++) {
        const cur = this.smoothedLandmarks[hi][pi];
        const nxt = ordered[hi][pi];
        cur.x += (nxt.x - cur.x) * alpha;
        cur.y += (nxt.y - cur.y) * alpha;
        cur.z += ((nxt.z || 0) - cur.z) * alpha;
      }
    }
    return this.smoothedLandmarks;
  }

  update(dt) {
    if (!this.active || !this.landmarker || this.video.readyState < 2) {
      return { sign: null, progress: 0, triggered: null, scores: {}, confidence: 0, handCount: 0 };
    }

    if (this.cooldownTimer > 0) this.cooldownTimer = Math.max(0, this.cooldownTimer - dt);

    if (this.video.currentTime !== this.lastVideoTime) {
      this.lastVideoTime = this.video.currentTime;
      const res = this.landmarker.detectForVideo(this.video, performance.now());
      this.lastLandmarks = this._smoothHands(res.landmarks || []);
    }

    // PiP Mirror Render
    const w = this.canvas.width;
    const h = this.canvas.height;
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(-1, 1);
    ctx.drawImage(this.video, -w, 0, w, h);
    ctx.restore();

    ctx.fillStyle = 'rgba(8, 12, 24, 0.34)';
    ctx.fillRect(0, 0, w, h);

    // Distinct colors for hand 1 (cyan) & hand 2 (amber) so overlap is easy to read
    const lineCols = ['#6be6ff', '#ffb85c'];
    const dotCols = ['#d9fbff', '#ffe69c'];
    this.lastLandmarks.forEach((lm, idx) => {
      ctx.strokeStyle = lineCols[idx % 2];
      ctx.lineWidth = 2;
      ctx.fillStyle = dotCols[idx % 2];
      for (const [a, b] of HAND_CONNECTIONS) {
        ctx.beginPath();
        ctx.moveTo((1 - lm[a].x) * w, lm[a].y * h);
        ctx.lineTo((1 - lm[b].x) * w, lm[b].y * h);
        ctx.stroke();
      }
      for (const p of lm) {
        ctx.beginPath();
        ctx.arc((1 - p.x) * w, p.y * h, 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    const evalRes = scoreTenShadows(this.lastLandmarks, { recentTwoHandElephant: this.elephantCarry });
    if (evalRes.elephantPrePose) {
      this.elephantCarry = 1.0;
    } else if (this.lastLandmarks.length === 1 && evalRes.best === 'elephant' && this.elephantCarry > 0) {
      // Keep occlusion lock alive while the user holds the stacked horizontal hand steady
      this.elephantCarry = Math.max(0.55, this.elephantCarry - dt * 0.35);
    } else {
      this.elephantCarry = Math.max(0, this.elephantCarry - dt * 1.35);
    }
    this.lastScores = evalRes.scores;
    this.lastConfidence = evalRes.confidence;
    this.lastHandCount = evalRes.handCount;

    // Live overlay badge inside PiP showing hand count & best match %
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(10, 14, 28, 0.72)';
    ctx.fillRect(4, 4, w - 8, 20);
    ctx.fillStyle = evalRes.handCount >= 2 ? '#6af2b0' : evalRes.handCount === 1 ? '#ffd66b' : '#9ab0d8';
    const handTag = evalRes.handCount >= 2 ? '両手OK' : evalRes.handCount === 1 ? '片手のみ' : '手未検出';
    const topId = evalRes.best || evalRes.topCandidate;
    const topMeta = topId ? SIGN_META[topId] : null;
    const pct = Math.round((evalRes.confidence || 0) * 100);
    const label = topMeta && pct >= 25 ? `${handTag} | ${topMeta.icon}${topMeta.label} ${pct}%` : `${handTag} | 手印待機`;
    ctx.fillText(label, 9, 18);

    const sign = this.cooldownTimer > 0 ? null : evalRes.best;
    let triggered = null;

    if (sign) {
      if (sign === this.detectedSign) {
        this.graceTimer = 0;
        this.holdTime += dt;
        if (this.holdTime >= this.holdTarget) {
          triggered = sign;
          this.holdTime = 0;
          this.cooldownTimer = 0.9;
        }
      } else {
        this.detectedSign = sign;
        this.holdTime = dt;
        this.graceTimer = 0;
      }
    } else if (this.detectedSign) {
      // Allow brief 0.14s occlusion flicker when overlapping hands without resetting progress
      this.graceTimer += dt;
      if (this.graceTimer > 0.14) {
        this.detectedSign = null;
        this.holdTime = 0;
        this.graceTimer = 0;
      }
    }

    return {
      sign: this.detectedSign,
      progress: Math.min(1, this.holdTime / this.holdTarget),
      triggered,
      scores: this.lastScores,
      confidence: this.lastConfidence,
      handCount: this.lastHandCount,
    };
  }
}
