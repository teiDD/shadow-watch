// src/config.js
// Unlimited-squad RTS Ten Shadows balance for the grand 56x38 floating mountain-shrine island.
// Economy + multi-archetype enemy armies replace artificial unit caps; terrain (High Ground,
// Lotus River, Straight Northern Avenue) defines every shikigami's tactical value.
export const MAX_ENERGY = 260;
export const START_ENERGY = 120;
export const ENERGY_REGEN = 1.6; // 自然回復は極小（敵祓除が呪力獲得のメイン手段！）
export const START_LIVES = 3;
export const MAX_SHIKIGAMI = null; // 上限なし（呪力と戦況で自由に編成）

export const HIGH_GROUND_RANGE_MULT = 1.35; // 高台ボーナス：射程 +35%
export const HIGH_GROUND_KB_MULT = 1.25;    // 高台ボーナス：撃退力 +25%

export const SHIKIGAMI_LIST = [
  {
    id: 'dog',
    key: '1',
    name: '玉犬・渾',
    icon: '🐺',
    gesture: '両手で犬横顔・親指2本立て',
    cost: 45,
    hp: 195,
    range: 2.0,
    moveSpeed: 4.8,
    damage: 32,
    cooldown: 0.76,
    flying: false,
    canUseHighGround: false,
    role: '本殿から急行できる俊敏な近接連撃アタッカー',
    weakness: '囲まれると脆く、重装鎧の固定軽減（-10）に弱い',
    terrainHint: '全域◎（遊撃・狙撃処理・増援）',
  },
  {
    id: 'toad',
    key: '2',
    name: '蝦蟇',
    icon: '🐸',
    gesture: '両手菱形◇（指上・親指下）',
    cost: 55,
    hp: 175,
    range: 6.2,
    moveSpeed: 2.15,      // 陸上はやや遅め（水辺の半分以下）だが配置しやすく調整
    waterSpeed: 5.2,      // 遣水の渓流・水たまりでは俊敏！
    damage: 14,
    cooldown: 1.25,
    flying: false,
    canUseHighGround: true,
    restrainTime: 1.9,
    role: '長い舌で長時間拘束＋鈍足（水たまり・渓流から参道の敵を狙撃）',
    weakness: '陸上では移動が重く（2.15）、水辺以外での機動力は低め',
    terrainHint: '遣水の渓流・参道脇の水たまり ◎◎（水辺で2.4倍速）',
  },
  {
    id: 'nue',
    key: '3',
    name: '鵺',
    icon: '🦉',
    gesture: '手首交差・両手パー翼広げ',
    cost: 75,
    hp: 60,               // 超低HP・遠距離呪霊に即墜落
    range: 6.4,
    orbitRadius: 3.3,     // 指定地点を中心に円状に旋回飛行（移動命令で旋回中心を変更可）
    moveSpeed: 4.8,
    damage: 48,
    cooldown: 2.35,       // 攻撃頻度が低い
    flying: true,         // 近接敵から攻撃されない
    randomTarget: true,   // 範囲内のランダムな1体を攻撃（雑魚が多いと損！）
    role: '指定地点へ飛び円旋回・近接敵から無敵',
    weakness: '超低HP（遠距離敵に脆い）＋低頻度＆ランダム単体攻撃で蠅頭に吸われると損',
    terrainHint: '選択→クリックで旋回中心を自在に移動',
  },
  {
    id: 'rabbit',
    key: '4',
    name: '脱兎',
    icon: '🐇',
    gesture: '両手重ね・2本指を耳に',
    cost: 30,
    hp: 210,
    range: 1.85,
    moveSpeed: 5.2,
    damage: 4,            // ほぼ無火力
    cooldown: 1.2,
    flying: false,
    canUseHighGround: false,
    taunt: true,
    role: '最安コストの囮・前線の足止め壁（複数展開も有効）',
    weakness: '攻撃力がほぼゼロ（4）。火力役と組ませないと敵を倒せない',
    terrainHint: '曲がり角・高台下の足止め壁◎',
  },
  {
    id: 'elephant',
    key: '5',
    name: '満象',
    icon: '🐘',
    gesture: '両手水平重ね・親指伏せ',
    cost: 95,
    hp: 310,
    range: 6.0,           // 高台配置時は 8.1m へ拡大！
    moveSpeed: 2.35,
    damage: 24,           // 攻撃力は高くない
    cooldown: 2.65,       // 攻撃頻度も低い
    flying: false,
    canUseHighGround: true,
    splashRadius: 3.1,
    knockback: 2.85,      // 高台配置時は 3.56m の超撃退！
    role: '高圧水流で広範囲を大撃退（高台に置くと真価発揮！）',
    weakness: '攻撃頻度・火力ともに低く単独殲滅不可。本殿からの行軍も遅め',
    terrainHint: '見晴らしの丘・苔むす段丘 ◎◎（標高差で射程+35%・撃退+25%・近接安全）',
  },
  {
    id: 'deer',
    key: '6',
    name: '円鹿',
    icon: '🦌',
    gesture: '下パー水平＋上カップ角',
    cost: 85,
    hp: 195,
    range: 5.8,           // 高台配置時は 7.8m へ拡大！
    moveSpeed: 3.6,
    damage: 0,
    healAmount: 42,
    cooldown: 1.5,
    flying: false,
    canUseHighGround: true,
    role: '負傷した味方式神を反転術式で広範囲継続回復',
    weakness: '攻撃能力ゼロ。高台や後衛に下げないと狙われやすい',
    terrainHint: '高台からの安全支援／前衛部隊への随伴◎',
  },
  {
    id: 'serpent',
    key: '7',
    name: '大蛇',
    icon: '🐍',
    gesture: '片手で影絵の蛇（手首縦＋指横）',
    cost: 80,
    hp: 190,
    range: 2.8,
    moveSpeed: 2.7,       // 移動遅め
    damage: 86,           // 超単体火力（重装鎧・術霊・ボス特効）
    cooldown: 1.65,
    flying: false,
    canUseHighGround: false,
    restrainTime: 0.95,
    preferElite: true,    // 術霊・ボス・重装を優先狙撃
    role: '強敵・呪癒術霊優先の超単体咬撃＋短拘束',
    weakness: '鈍足・短射程・完全単体攻撃のため蠅頭の大群に弱い',
    terrainHint: '西の狭角・折り返しでの待ち伏せ◎',
  },
  {
    id: 'ox',
    key: '8',
    name: '貫牛',
    icon: '🐂',
    gesture: '下グー＋上の指を上へ牛角',
    cost: 95,
    hp: 270,
    range: 2.5,
    moveSpeed: 3.1,       // 初速は並
    maxChargeSpeed: 6.8,  // 北の直線大通りで猛加速！
    damage: 42,           // 初撃42 → フル直線加速で98！
    maxChargeMult: 2.35,
    cooldown: 1.7,
    flying: false,
    canUseHighGround: false,
    splashRadius: 2.5,
    knockback: 1.85,
    straightCharger: true,
    role: '直線移動で猛加速＆最大2.35倍火力の貫通突進',
    weakness: '曲がり角や急旋回で加速リセット（小回りが利かない）',
    terrainHint: '南の直線参道 ◎◎',
  },
  {
    id: 'mahoraga',
    key: '9',
    name: '魔虚羅',
    icon: '☸️',
    gesture: '両拳を胸の前で構える',
    cost: 0,
    lifeCost: 1,
    hp: 660,              // 無敵ではない（高耐久決戦アタッカー）
    duration: 10.0,
    range: 2.6,           // 近接斬撃（全域一掃ではない）
    cleaveRadius: 2.9,
    moveSpeed: 5.4,
    damage: 82,           // 10秒単独で約7〜8撃≒532〜608dmg（5波ボスHP1690の約1/3）
    cooldown: 1.35,
    flying: false,
    canUseHighGround: false,
    invulnerable: false,
    role: 'ライフ1消費・10秒降臨の高火力剣士（単独でボスHP約1/3削り）',
    weakness: '無敵でも全域一掃でもない。残りライフ2以上必須・10秒で強制帰還',
    terrainHint: '本殿から急行しボス・重装群へ切り込む決戦火力',
  },
];

export const SHIKIGAMI_MAP = Object.fromEntries(SHIKIGAMI_LIST.map((u) => [u.id, u]));

export const ENEMY_TYPES = {
  swarm: {
    id: 'swarm',
    icon: '🦟',
    name: '蠅頭・群れ',
    hp: 46,
    speed: 2.45,
    damage: 9,
    attackRange: 1.7,
    attackCooldown: 1.05,
    reward: 8,
    canHitFlying: false,
    canHitHighGround: false,
    ignoreUnits: false,
    knockbackResist: 1.15,
    desc: '大群で押し寄せる低HP呪霊。鵺のランダム雷撃や大蛇の単体咬撃を吸う厄介な罠。',
    counter: '貫牛の直線突進・高台の満象水流でまとめて吹き飛ばす',
  },
  melee: {
    id: 'melee',
    icon: '👹',
    name: '近接鬼呪霊',
    hp: 175,
    speed: 1.85,
    damage: 25,
    attackRange: 2.15,
    attackCooldown: 1.05,
    reward: 22,
    canHitFlying: false,
    canHitHighGround: false,
    ignoreUnits: false,
    knockbackResist: 1.0,
    desc: '金棒を振るう前衛呪霊。飛行中の鵺や高台上の式神には攻撃が届かない。',
    counter: '脱兎で足止め＋高台の満象／玉犬・鵺で処理',
  },
  fast: {
    id: 'fast',
    icon: '🕷',
    name: '高速突破呪霊',
    hp: 92,
    speed: 3.45,
    damage: 11,
    attackRange: 1.2,
    attackCooldown: 1.1,
    reward: 20,
    canHitFlying: false,
    canHitHighGround: false,
    ignoreUnits: true,
    knockbackResist: 1.05,
    desc: '式神を無視して本殿へ直行する超高速呪霊。広いマップを駆け抜けるため要所での迎撃が必須。',
    counter: '大蓮池の蝦蟇で拘束／高台の満象で橋から押し戻す',
  },
  ranged: {
    id: 'ranged',
    icon: '🔮',
    name: '遠距離呪符霊',
    hp: 120,
    speed: 1.62,
    damage: 24,
    attackRange: 6.8,
    attackCooldown: 1.5,
    reward: 28,
    canHitFlying: true,
    canHitHighGround: true,
    preferFlying: true,
    ignoreUnits: false,
    knockbackResist: 1.0,
    desc: '長射程の呪弾で飛行中の鵺を優先撃墜し、高台上の式神にも攻撃できる唯一の通常敵。',
    counter: '玉犬・大蛇を前線へ走らせて優先撃破／脱兎でタゲ吸収',
  },
  armored: {
    id: 'armored',
    icon: '🛡',
    name: '重装鎧呪霊',
    hp: 380,
    speed: 1.25,
    damage: 38,
    attackRange: 2.25,
    attackCooldown: 1.4,
    reward: 42,
    flatArmor: 10,
    canHitFlying: false,
    canHitHighGround: false,
    ignoreUnits: false,
    knockbackResist: 0.45,
    desc: '1撃あたり-10の固定軽減を持つ重装壁。高台からは安全に撃退・削り続けられる。',
    counter: '大蛇の高単発咬撃・貫牛の直線加速突進・高台の満象',
  },
  shaman: {
    id: 'shaman',
    icon: '🕯',
    name: '呪癒術霊',
    hp: 155,
    speed: 1.55,
    damage: 15,
    attackRange: 4.8,
    attackCooldown: 1.8,
    healAmount: 50,
    healRadius: 4.6,
    healCooldown: 3.1,
    reward: 36,
    canHitFlying: false,
    canHitHighGround: false,
    ignoreUnits: false,
    knockbackResist: 0.95,
    desc: '周囲の呪霊HPを+50回復する後衛ヒーラー。軍団の後ろに居座ると前線が突破不能になる。',
    counter: '大蛇（優先狙撃）や玉犬を回り込ませて先に落とす',
  },
  boss: {
    id: 'boss',
    icon: '👿',
    name: '特級呪霊ボス',
    hp: 1280,             // Wave5で約1690HP / Wave10で約2200HP
    speed: 1.15,
    damage: 56,
    attackRange: 3.4,
    attackCooldown: 1.6,
    reward: 120,
    flatArmor: 6,
    canHitFlying: true,
    canHitHighGround: true,
    aoeRadius: 3.1,
    ignoreUnits: false,
    knockbackResist: 0.36,
    desc: '圧倒的耐久と広範囲強撃を持つ特級呪霊。魔虚羅単独（10秒）でも約1/3削りが限界のため、式神部隊の総力戦が必須。',
    counter: '高台の満象＋大蓮池の蝦蟇＋貫牛/大蛇＋円鹿＋決戦の魔虚羅',
  },
};

export const ENEMY_LIST = Object.values(ENEMY_TYPES);

// 上限撤廃に合わせた大軍ウェーブ編成（複数式神の同時展開＆地形活用を前提）
export const WAVES = [
  {
    name: '壱ノ波・宵の襲来',
    spawns: [
      { type: 'melee', count: 5, interval: 1.35 },
      { type: 'swarm', count: 8, interval: 0.42 },
      { type: 'melee', count: 3, interval: 1.2 },
    ],
  },
  {
    name: '弐ノ波・呪弾と蠅群',
    spawns: [
      { type: 'melee', count: 5, interval: 1.15 },
      { type: 'ranged', count: 4, interval: 1.3 },
      { type: 'swarm', count: 10, interval: 0.36 },
    ],
  },
  {
    name: '参ノ波・疾風の渓流',
    spawns: [
      { type: 'fast', count: 8, interval: 0.85 },
      { type: 'melee', count: 6, interval: 1.05 },
      { type: 'ranged', count: 3, interval: 1.25 },
      { type: 'swarm', count: 8, interval: 0.38 },
    ],
  },
  {
    name: '肆ノ波・鉄殻の進軍',
    spawns: [
      { type: 'armored', count: 4, interval: 1.85 },
      { type: 'melee', count: 6, interval: 1.0 },
      { type: 'ranged', count: 5, interval: 1.1 },
      { type: 'fast', count: 5, interval: 0.9 },
    ],
  },
  {
    name: '伍ノ波・特級顕現',
    spawns: [
      { type: 'swarm', count: 10, interval: 0.35 },
      { type: 'boss', count: 1, interval: 2.2 },
      { type: 'armored', count: 2, interval: 1.9 },
      { type: 'ranged', count: 5, interval: 1.15 },
      { type: 'melee', count: 6, interval: 1.0 },
    ],
  },
  {
    name: '陸ノ波・呪癒の大行列',
    spawns: [
      { type: 'armored', count: 4, interval: 1.75 },
      { type: 'shaman', count: 4, interval: 1.45 },
      { type: 'melee', count: 8, interval: 0.9 },
      { type: 'fast', count: 8, interval: 0.78 },
    ],
  },
  {
    name: '漆ノ波・狙撃と群蠅の嵐',
    spawns: [
      { type: 'swarm', count: 16, interval: 0.28 },
      { type: 'ranged', count: 8, interval: 0.9 },
      { type: 'shaman', count: 3, interval: 1.5 },
      { type: 'armored', count: 3, interval: 1.7 },
    ],
  },
  {
    name: '捌ノ波・重装百鬼夜行',
    spawns: [
      { type: 'armored', count: 6, interval: 1.55 },
      { type: 'shaman', count: 4, interval: 1.45 },
      { type: 'fast', count: 10, interval: 0.7 },
      { type: 'ranged', count: 6, interval: 0.95 },
    ],
  },
  {
    name: '玖ノ波・特級と術師団',
    spawns: [
      { type: 'boss', count: 1, interval: 1.8 },
      { type: 'shaman', count: 4, interval: 1.4 },
      { type: 'armored', count: 5, interval: 1.55 },
      { type: 'fast', count: 9, interval: 0.75 },
      { type: 'ranged', count: 5, interval: 1.0 },
    ],
  },
  {
    name: '拾ノ波・特級二柱大侵攻',
    spawns: [
      { type: 'swarm', count: 14, interval: 0.3 },
      { type: 'boss', count: 2, interval: 6.2 },
      { type: 'shaman', count: 4, interval: 1.45 },
      { type: 'armored', count: 5, interval: 1.55 },
      { type: 'ranged', count: 8, interval: 0.85 },
      { type: 'fast', count: 8, interval: 0.75 },
    ],
  },
];
