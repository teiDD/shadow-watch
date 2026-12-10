// src/renderer.js
// Full Cinderwatch 6-pass HDR miniature diorama pipeline (per single-html-shader-game skill):
// 1) Three.js +1.6 soft firelight attenuation patch (eliminates harsh torch hotspots)
// 2) Pass 1: 10-tap golden-angle Bayer-jittered Depth SSAO + multi-color dynamic-light drifting ground mist
// 3) Pass 2: Bayer-jittered Tilt-Shift DoF (miniature macro depth)
// 4) Pass 3-4: Clamped Dual-Scale HDR Bloom (1/2 tight core + 1/4 wide atmospheric halo)
// 5) Pass 5: ACES Filmic + Vignette + Cool Midnight Shadow Lift + 8x8 Bayer Quantization
// 6) Pass 6: Sharp 1px-seam subpixel upscale + shadow-weighted film grain + real-time RAW <-> FULL split view
import * as THREE from 'three';
import { SHARED_UNIFORMS } from './materials.js';

let firelightPatched = false;
function patchSoftFirelight() {
  if (firelightPatched) return;
  firelightPatched = true;
  if (THREE.ShaderChunk.lights_pars_begin) {
    THREE.ShaderChunk.lights_pars_begin = THREE.ShaderChunk.lights_pars_begin.replace(
      'max( pow( lightDistance, decayExponent ), 0.01 )',
      '( pow( lightDistance, decayExponent ) + 1.6 )'
    );
  }
}

export const RENDER_LAYERS = [
  {
    key: 'shadowsAndFire',
    label: '① 動的シャドウ＆ソフト炎光',
    desc: '月光のソフトシャドウと +1.6 減衰パッチ入り篝火・石灯籠ライトで、夜の立体感と明暗コントラストを作ります。',
  },
  {
    key: 'proceduralBump',
    label: '② 質感・夜露艶・水面・風揺れ',
    desc: '手続きバンプ、雨濡れ石畳の艶、波打つ水面反射、杉林と竹林の風揺れ、月光リム＆ホタルをシェーダーで付加します。',
  },
  {
    key: 'ssao',
    label: '③ 接地影（10タップ黄金角SSAO）',
    desc: '深度バッファから10タップ黄金角サンプリングで接地遮蔽を計算し、建築・木立・式神の足元を地面に密着させます。',
  },
  {
    key: 'groundMist',
    label: '④ 光源色で染まる地面霧',
    desc: '堀と谷を漂う夜の霧を、篝火の橙光・本殿神火の蒼光それぞれで局所的に染め上げます。',
  },
  {
    key: 'tiltShift',
    label: '⑤ チルトシフトぼかし（DoF）',
    desc: '画面上下端を滑らかにぼかし、広大な神社ジオラマをマクロ撮影したミニチュア模型の質感に変えます。',
  },
  {
    key: 'bloom',
    label: '⑥ HDR 二重ブルーム',
    desc: '障子灯り・篝火・雷撃・魔虚羅法輪など輝度1.0超の光を 1/2核＋1/4広域の2段階ブラーで滲ませます。',
  },
  {
    key: 'gradeDither',
    label: '⑦ ACES＋青影リフト＋Bayerディザ',
    desc: 'ACESトーンマップ＋群青シャドウリフト＋8×8 Bayerディザ＋シャープ・サブピクセル拡大でCinderwatch風に仕上げます。',
  },
];

const FULLSCREEN_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

// Pass 1: 10-tap golden-angle Bayer-jittered Depth SSAO + multi-color dynamic-light ground mist
const SSAO_MIST_FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;

uniform sampler2D tColor;
uniform sampler2D tDepth;
uniform vec2 uTexel;
uniform mat4 uInvVP;
uniform vec3 uCamPos;
uniform float uTime;
uniform float uEnableSSAO;
uniform float uEnableMist;
uniform vec3 uMistBase;
uniform int uLightCount;
uniform vec3 uLights[12];
uniform vec3 uLightCols[12];

vec3 worldFromDepth(vec2 uv, float depth) {
  vec4 clip = vec4(uv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
  vec4 w = uInvVP * clip;
  return w.xyz / max(w.w, 1e-5);
}

float hash21(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float vn(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

float bayer2(vec2 a) { a = floor(a); return fract(a.x * 0.5 + a.y * a.y * 0.75); }
float bayer4(vec2 a) { return bayer2(0.5 * a) * 0.25 + bayer2(a); }

void main() {
  vec3 col = texture2D(tColor, vUv).rgb;
  float d0 = texture2D(tDepth, vUv).r;
  if (d0 >= 0.9995) {
    gl_FragColor = vec4(col, 1.0);
    return;
  }

  vec3 wp = worldFromDepth(vUv, d0);

  // 10-tap golden-angle Bayer-jittered Depth SSAO
  if (uEnableSSAO > 0.5) {
    float occ = 0.0;
    float baseAngle = bayer4(gl_FragCoord.xy) * 6.2831853;
    float maxRad = 4.5;
    for (int i = 0; i < 10; i++) {
      float fi = float(i);
      float a = baseAngle + fi * 2.3999632;
      float r = sqrt((fi + 0.5) / 10.0) * maxRad;
      vec2 suv = clamp(vUv + vec2(cos(a), sin(a)) * uTexel * r, vec2(0.002), vec2(0.998));
      float ds = texture2D(tDepth, suv).r;
      vec3 swp = worldFromDepth(suv, ds);
      vec3 diff = swp - wp;
      float dist = length(diff);
      float h = clamp(diff.y * 1.45, 0.0, 1.0);
      float falloff = smoothstep(1.65, 0.08, dist);
      occ += h * falloff;
    }
    float ao = 1.0 - clamp(occ * 0.22, 0.0, 0.64);
    col *= ao;
  }

  // Height-exponential drifting valley/moat mist tinted by the Giant Beacon & bonfires (Cinderwatch 20-post.js)
  if (uEnableMist > 0.5) {
    vec2 wind = vec2(uTime * 0.055, uTime * 0.025);
    float n = vn(wp.xz * 0.16 + wind) * 0.65 + vn(wp.xz * 0.47 - wind * 1.7) * 0.35;
    float tau = min(0.95 * exp(-(max(wp.y, -1.0) + 0.12) / 0.65), 1.15)
              * smoothstep(0.34, 0.86, n)
              * smoothstep(-2.4, -1.1, wp.y);
    float mistAmt = clamp(1.0 - exp(-tau), 0.0, 0.36);

    vec3 mistCol = uMistBase;
    vec3 pm = wp + vec3(0.0, 0.35, 0.0);
    for (int i = 0; i < 12; i++) {
      if (i >= uLightCount) break;
      vec3 dv = uLights[i] - pm;
      mistCol += uLightCols[i] / (dot(dv, dv) + 2.0);
    }
    col = mix(col, mistCol * 0.16, mistAmt);
  }

  gl_FragColor = vec4(col, 1.0);
}
`;

// Pass 2: Bayer-jittered Tilt-Shift DoF (keeps hero shrine & battleground razor-sharp)
const TILT_SHIFT_FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D tInput;
uniform vec2 uTexel;
uniform float uEnable;

float bayer2(vec2 a) { a = floor(a); return fract(a.x * 0.5 + a.y * a.y * 0.75); }
float bayer4(vec2 a) { return bayer2(0.5 * a) * 0.25 + bayer2(a); }

void main() {
  vec3 c = texture2D(tInput, vUv).rgb;
  if (uEnable < 0.5) {
    gl_FragColor = vec4(c, 1.0);
    return;
  }

  float band = abs(vUv.y - 0.50);
  float blur = smoothstep(0.27, 0.52, band);
  if (blur < 0.01) {
    gl_FragColor = vec4(c, 1.0);
    return;
  }

  float baseA = bayer4(gl_FragCoord.xy) * 6.2831853;
  float maxR = blur * 3.1;
  vec3 sum = c * 0.2;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float a = baseA + fi * 2.3999632;
    float r = sqrt((fi + 0.5) / 8.0) * maxR;
    sum += texture2D(tInput, clamp(vUv + vec2(cos(a), sin(a)) * uTexel * r, vec2(0.002), vec2(0.998))).rgb * 0.1;
  }

  gl_FragColor = vec4(mix(c, sum, blur * 0.82), 1.0);
}
`;

// Pass 3: Clamped HDR bright extract (exact Cinderwatch uThr = 1.1..2.7 so ONLY blazing beacon/torches bloom!)
const BLOOM_EXTRACT_FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D tInput;

void main() {
  vec3 c = min(texture2D(tInput, vUv).rgb, vec3(24.0));
  float luma = max(max(c.r, c.g), c.b);
  float soft = smoothstep(1.1, 2.7, luma);
  gl_FragColor = vec4(c * soft, 1.0);
}
`;

// Pass 4: Separable 5-tap linear-sampled Gaussian blur
const BLUR_FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D tInput;
uniform vec2 uDir;

void main() {
  vec3 sum = texture2D(tInput, vUv).rgb * 0.227027;
  sum += texture2D(tInput, vUv + uDir * 1.3846).rgb * 0.316216;
  sum += texture2D(tInput, vUv - uDir * 1.3846).rgb * 0.316216;
  sum += texture2D(tInput, vUv + uDir * 3.2308).rgb * 0.070270;
  sum += texture2D(tInput, vUv - uDir * 3.2308).rgb * 0.070270;
  gl_FragColor = vec4(sum, 1.0);
}
`;

// Pass 5: Dual Bloom Composite + Vignette + ACES + Subtle Desat + Cool Shadow Lift + 8x8 Bayer Quantization
const GRADE_FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;

uniform sampler2D tScene;
uniform sampler2D tBloom1;
uniform sampler2D tBloom2;
uniform float uEnableBloom;
uniform float uEnableGrade;
uniform vec3 uShadowLift;

vec3 aces(vec3 x) {
  const float a = 2.51;
  const float b = 0.03;
  const float c = 2.43;
  const float d = 0.59;
  const float e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

float bayer2(vec2 a) { a = floor(a); return fract(a.x * 0.5 + a.y * a.y * 0.75); }
float bayer4(vec2 a) { return bayer2(0.5 * a) * 0.25 + bayer2(a); }
float bayer8(vec2 a) { return bayer4(0.5 * a) * 0.25 + bayer2(a); }

void main() {
  vec3 col = texture2D(tScene, vUv).rgb;
  if (uEnableBloom > 0.5) {
    vec3 b1 = texture2D(tBloom1, vUv).rgb;
    vec3 b2 = texture2D(tBloom2, vUv).rgb;
    col += b1 * 0.36 + b2 * 0.54;
  }

  if (uEnableGrade > 0.5) {
    col *= 1.04;
    vec2 q = (vUv - 0.5) * vec2(1.0, 0.92);
    float vig = smoothstep(0.92, 0.30, length(q) * 1.25);
    col *= mix(0.46, 1.0, vig);
    col = aces(col);
    float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
    col = mix(vec3(l), col, 0.94);
    // Authentic Cinderwatch Mirefen shadow lift (deep olive-forest nocturnal shadows)
    col += uShadowLift * (1.0 - smoothstep(0.0, 0.30, l)) * mix(0.55, 1.0, vig);
    col = pow(max(col, 0.0), vec3(1.0 / 2.2));
    // Authentic Cinderwatch 8x8 Bayer ordered dithering (30 levels -> rich painterly miniature feel)
    float b = bayer8(gl_FragCoord.xy);
    col = clamp(floor(col * 30.0 + b) / 30.0, 0.0, 1.0);
  } else {
    col = col / (col + vec3(1.0));
    col = pow(max(col, 0.0), vec3(1.0 / 2.2));
  }

  gl_FragColor = vec4(col, 1.0);
}
`;

// Pass 6: Sharp 1px-seam subpixel upscale + shadow-weighted film grain + RAW <-> FULL split comparison
const UPSCALE_FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;

uniform sampler2D tFull;
uniform sampler2D tRaw;
uniform vec2 uLowRes;
uniform vec2 uScreenRes;
uniform float uTime;
uniform float uSplitEnabled;
uniform float uSplitPos;
uniform float uEnableGrade;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

void main() {
  // Exact 1-output-pixel seam interpolation (crisp miniature texels without muddy bilinear blur)
  vec2 texel = vUv * uLowRes;
  vec2 scale = max(uScreenRes / uLowRes, vec2(1.0));
  vec2 tf = floor(texel);
  vec2 f = texel - tf;
  vec2 region = 0.5 - 0.5 / scale;
  vec2 cen = f - 0.5;
  vec2 off = (cen - clamp(cen, -region, region)) * scale + 0.5;
  vec3 col = texture2D(tFull, (tf + off) / uLowRes).rgb;

  if (uSplitEnabled > 0.5) {
    if (vUv.x < uSplitPos) {
      vec3 rawLin = texture2D(tRaw, vUv).rgb;
      col = pow(clamp(rawLin, 0.0, 1.0), vec3(1.0 / 2.2));
    }
    float pxDist = abs(vUv.x - uSplitPos) * uScreenRes.x;
    if (pxDist < 1.5) {
      col = vec3(1.0, 0.85, 0.45);
    }
  } else if (uEnableGrade > 0.5) {
    // Authentic Cinderwatch shadow-weighted film grain (0.032)
    float g = hash12(gl_FragCoord.xy + fract(uTime) * 113.0) - 0.5;
    col = clamp(col + g * 0.032 * (0.35 + 0.65 * (1.0 - dot(col, vec3(0.333)))), 0.0, 1.0);
  }

  gl_FragColor = vec4(col, 1.0);
}
`;

// Exact Cinderwatch Mirefen / Emberscar / Gold mood presets (from kevintngo/cinderwatch 29-biome.js)
const MOOD_PRESETS = {
  normal: {
    bg: new THREE.Color().setRGB(0.0035, 0.008, 0.0068),
    mist: new THREE.Color().setRGB(0.04, 0.105, 0.078),
    lift: new THREE.Color().setRGB(0.009, 0.021, 0.017),
    hemiSky: new THREE.Color(0x4f9482),
    hemiGround: new THREE.Color(0x1a2218),
    moon: new THREE.Color(0xa6e6c4),
  },
  boss: {
    bg: new THREE.Color().setRGB(0.008, 0.004, 0.006),
    mist: new THREE.Color().setRGB(0.09, 0.045, 0.055),
    lift: new THREE.Color().setRGB(0.020, 0.011, 0.014),
    hemiSky: new THREE.Color(0x5c5470),
    hemiGround: new THREE.Color(0x2c140e),
    moon: new THREE.Color(0xc0b0d0),
  },
  mahoraga: {
    bg: new THREE.Color().setRGB(0.008, 0.007, 0.004),
    mist: new THREE.Color().setRGB(0.11, 0.08, 0.04),
    lift: new THREE.Color().setRGB(0.022, 0.017, 0.009),
    hemiSky: new THREE.Color(0x887448),
    hemiGround: new THREE.Color(0x281e10),
    moon: new THREE.Color(0xf0d898),
  },
};

const RAW_BG = new THREE.Color(0x556275);
const RAW_HEMI_SKY = new THREE.Color(0xffffff);
const RAW_HEMI_GND = new THREE.Color(0xb8c2d0);
const RAW_MOON = new THREE.Color(0xffffff);

export class CinderwatchRenderer {
  constructor(canvas, width, height) {
    patchSoftFirelight();

    this.canvas = canvas;
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(this.width, this.height, false);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.renderer.toneMapping = THREE.NoToneMapping;

    this.layers = {
      shadowsAndFire: true,
      proceduralBump: true,
      ssao: true,
      groundMist: true,
      tiltShift: true,
      bloom: true,
      gradeDither: true,
    };

    this.splitEnabled = false;
    this.splitPos = 0.5;
    this.mood = 'normal';

    this._curBg = MOOD_PRESETS.normal.bg.clone();
    this._curMist = MOOD_PRESETS.normal.mist.clone();
    this._curLift = MOOD_PRESETS.normal.lift.clone();
    this._curHemiSky = MOOD_PRESETS.normal.hemiSky.clone();
    this._curHemiGnd = MOOD_PRESETS.normal.hemiGround.clone();
    this._curMoon = MOOD_PRESETS.normal.moon.clone();

    this._lightAnchors = Array.from({ length: 12 }, () => new THREE.Vector3());
    this._lightCols = Array.from({ length: 12 }, () => new THREE.Color(0xff8230));
    this._lightCount = 0;
    this._invVP = new THREE.Matrix4();
    this._vp = new THREE.Matrix4();

    this._fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this._fsScene = new THREE.Scene();
    this._fsQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this._fsScene.add(this._fsQuad);

    this._initMaterials();
    this._createTargets();
  }

  _initMaterials() {
    this._ssaoMistMat = new THREE.ShaderMaterial({
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: SSAO_MIST_FRAG,
      uniforms: {
        tColor: { value: null },
        tDepth: { value: null },
        uTexel: { value: new THREE.Vector2() },
        uInvVP: { value: new THREE.Matrix4() },
        uCamPos: { value: new THREE.Vector3() },
        uTime: { value: 0 },
        uEnableSSAO: { value: 1 },
        uEnableMist: { value: 1 },
        uMistBase: { value: new THREE.Color(0x0a142c) },
        uLightCount: { value: 0 },
        uLights: { value: this._lightAnchors },
        uLightCols: { value: this._lightCols },
      },
      depthTest: false,
      depthWrite: false,
    });

    this._tiltMat = new THREE.ShaderMaterial({
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: TILT_SHIFT_FRAG,
      uniforms: {
        tInput: { value: null },
        uTexel: { value: new THREE.Vector2() },
        uEnable: { value: 1 },
      },
      depthTest: false,
      depthWrite: false,
    });

    this._bloomExtractMat = new THREE.ShaderMaterial({
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: BLOOM_EXTRACT_FRAG,
      uniforms: { tInput: { value: null } },
      depthTest: false,
      depthWrite: false,
    });

    this._blurMat = new THREE.ShaderMaterial({
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: BLUR_FRAG,
      uniforms: {
        tInput: { value: null },
        uDir: { value: new THREE.Vector2() },
      },
      depthTest: false,
      depthWrite: false,
    });

    this._gradeMat = new THREE.ShaderMaterial({
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: GRADE_FRAG,
      uniforms: {
        tScene: { value: null },
        tBloom1: { value: null },
        tBloom2: { value: null },
        uEnableBloom: { value: 1 },
        uEnableGrade: { value: 1 },
        uShadowLift: { value: new THREE.Color(0x0d1a3a) },
      },
      depthTest: false,
      depthWrite: false,
    });

    this._upscaleMat = new THREE.ShaderMaterial({
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: UPSCALE_FRAG,
      uniforms: {
        tFull: { value: null },
        tRaw: { value: null },
        uLowRes: { value: new THREE.Vector2() },
        uScreenRes: { value: new THREE.Vector2() },
        uTime: { value: 0 },
        uSplitEnabled: { value: 0 },
        uSplitPos: { value: 0.5 },
        uEnableGrade: { value: 1 },
      },
      depthTest: false,
      depthWrite: false,
    });
  }

  _createTargets() {
    const dispose = (rt) => { if (rt) rt.dispose(); };
    dispose(this._sceneRT);
    dispose(this._rawRT);
    dispose(this._ssaoRT);
    dispose(this._tiltRT);
    dispose(this._bloom1A);
    dispose(this._bloom1B);
    dispose(this._bloom2A);
    dispose(this._bloom2B);
    dispose(this._gradeRT);

    // Authentic Cinderwatch 620p internal HDR diorama buffer (crisp texels + smooth subpixel upscale)
    const aspect = this.width / this.height;
    const lowH = Math.min(620, Math.max(400, Math.round(this.height * 0.78)));
    const lowW = Math.max(480, Math.round(lowH * aspect));
    this._lowW = lowW;
    this._lowH = lowH;

    const hdrOpts = {
      type: THREE.HalfFloatType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: false,
    };

    const depthTex = new THREE.DepthTexture(lowW, lowH);
    depthTex.type = THREE.UnsignedIntType;

    this._sceneRT = new THREE.WebGLRenderTarget(lowW, lowH, {
      type: THREE.HalfFloatType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
      depthTexture: depthTex,
    });

    this._rawRT = new THREE.WebGLRenderTarget(lowW, lowH, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
    });

    this._ssaoRT = new THREE.WebGLRenderTarget(lowW, lowH, hdrOpts);
    this._tiltRT = new THREE.WebGLRenderTarget(lowW, lowH, hdrOpts);

    const b1W = Math.max(64, Math.round(lowW / 2));
    const b1H = Math.max(64, Math.round(lowH / 2));
    const b2W = Math.max(32, Math.round(lowW / 4));
    const b2H = Math.max(32, Math.round(lowH / 4));

    this._bloom1A = new THREE.WebGLRenderTarget(b1W, b1H, hdrOpts);
    this._bloom1B = new THREE.WebGLRenderTarget(b1W, b1H, hdrOpts);
    this._bloom2A = new THREE.WebGLRenderTarget(b2W, b2H, hdrOpts);
    this._bloom2B = new THREE.WebGLRenderTarget(b2W, b2H, hdrOpts);

    this._gradeRT = new THREE.WebGLRenderTarget(lowW, lowH, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: false,
    });
  }

  setLayer(key, enabled) {
    if (key in this.layers) this.layers[key] = Boolean(enabled);
  }

  setPreset(mode) {
    if (mode === 'raw') {
      for (const k of Object.keys(this.layers)) this.layers[k] = false;
    } else if (mode === 'light') {
      for (const k of Object.keys(this.layers)) this.layers[k] = false;
      this.layers.shadowsAndFire = true;
      this.layers.proceduralBump = true;
    } else {
      for (const k of Object.keys(this.layers)) this.layers[k] = true;
    }
  }

  setSplit(enabled, pos = 0.5) {
    this.splitEnabled = Boolean(enabled);
    this.splitPos = Math.min(0.95, Math.max(0.05, pos));
  }

  // Accepts { pos: Vector3, color: hex, gain?: number }[]
  setLightAnchors(list) {
    const count = Math.min(12, list.length);
    this._lightCount = count;
    SHARED_UNIFORMS.uLightCount.value = count;
    for (let i = 0; i < count; i++) {
      const item = list[i];
      const gain = item && item.gain ? item.gain : 1.0;
      if (item && item.pos) {
        this._lightAnchors[i].copy(item.pos);
        this._lightCols[i].setHex(item.color ?? 0xff8a3a).multiplyScalar(gain);
      } else {
        this._lightAnchors[i].copy(item);
        this._lightCols[i].setHex(0xff8a3a).multiplyScalar(gain);
      }
      SHARED_UNIFORMS.uLightPos.value[i].copy(this._lightAnchors[i]);
      SHARED_UNIFORMS.uLightCol.value[i].setHex(item?.color ?? 0xff8a3a).multiplyScalar(Math.min(gain, 4.0));
    }
  }

  setMood(mood) {
    if (MOOD_PRESETS[mood]) this.mood = mood;
  }

  resize(w, h) {
    this.width = Math.max(1, w);
    this.height = Math.max(1, h);
    this.renderer.setSize(this.width, this.height, false);
    this._createTargets();
  }

  _runPass(mat, target) {
    this._fsQuad.material = mat;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this._fsScene, this._fsCam);
  }

  _applyLightingState(scene, { moonLight, hemiLight, fillLight, bonfireLights }, isRaw) {
    if (isRaw) {
      this.renderer.shadowMap.enabled = false;
      if (moonLight) {
        moonLight.castShadow = false;
        moonLight.color.copy(RAW_MOON);
        moonLight.intensity = 0.72;
      }
      if (hemiLight) {
        hemiLight.color.copy(RAW_HEMI_SKY);
        hemiLight.groundColor.copy(RAW_HEMI_GND);
        hemiLight.intensity = 1.38;
      }
      if (fillLight) fillLight.intensity = 0;
      if (bonfireLights) {
        for (const l of bonfireLights) {
          l.intensity = 0;
          if (l.userData.castsBeaconShadow) l.castShadow = false;
        }
      }
      scene.background = RAW_BG;
      SHARED_UNIFORMS.uTexMix.value = 0.0;
    } else {
      const useShadows = this.layers.shadowsAndFire;
      this.renderer.shadowMap.enabled = useShadows;
      if (moonLight) {
        moonLight.castShadow = useShadows;
        if (useShadows) {
          moonLight.color.copy(this._curMoon);
          moonLight.intensity = 1.32;
        } else {
          moonLight.color.copy(RAW_MOON);
          moonLight.intensity = 0.72;
        }
      }
      if (hemiLight) {
        if (useShadows) {
          hemiLight.color.copy(this._curHemiSky);
          hemiLight.groundColor.copy(this._curHemiGnd);
          hemiLight.intensity = 1.05;
        } else {
          hemiLight.color.copy(RAW_HEMI_SKY);
          hemiLight.groundColor.copy(RAW_HEMI_GND);
          hemiLight.intensity = 1.38;
        }
      }
      if (fillLight) fillLight.intensity = useShadows ? 0.30 : 0;
      if (bonfireLights) {
        for (const l of bonfireLights) {
          if (useShadows) {
            l.intensity = l.userData.liveIntensity ?? l.userData.baseIntensity ?? 5.5;
            if (l.userData.castsBeaconShadow) l.castShadow = true;
          } else {
            l.intensity = 0;
            if (l.userData.castsBeaconShadow) l.castShadow = false;
          }
        }
      }
      scene.background = useShadows ? this._curBg : RAW_BG;
      SHARED_UNIFORMS.uTexMix.value = this.layers.proceduralBump ? 1.0 : 0.0;
    }
  }

  render(scene, camera, dt, elapsed, lights = {}) {
    SHARED_UNIFORMS.uTime.value = elapsed;

    if (lights.bonfireLights) {
      for (const l of lights.bonfireLights) {
        if (l.intensity > 0.05) l.userData.liveIntensity = l.intensity;
      }
    }

    const preset = MOOD_PRESETS[this.mood] || MOOD_PRESETS.normal;
    const lerpRate = Math.min(1, dt * 3.0);
    this._curBg.lerp(preset.bg, lerpRate);
    this._curMist.lerp(preset.mist, lerpRate);
    this._curLift.lerp(preset.lift, lerpRate);
    this._curHemiSky.lerp(preset.hemiSky, lerpRate);
    this._curHemiGnd.lerp(preset.hemiGround, lerpRate);
    this._curMoon.lerp(preset.moon, lerpRate);
    SHARED_UNIFORMS.uMoonColor.value.copy(this._curMoon);

    if (this.splitEnabled) {
      this._applyLightingState(scene, lights, true);
      this.renderer.setRenderTarget(this._rawRT);
      this.renderer.render(scene, camera);
    }

    this._applyLightingState(scene, lights, false);
    this.renderer.setRenderTarget(this._sceneRT);
    this.renderer.render(scene, camera);

    camera.updateMatrixWorld();
    this._vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this._invVP.copy(this._vp).invert();

    // Pass 1: 10-tap Golden-Angle SSAO + Multi-Color Lit Ground Mist
    const smU = this._ssaoMistMat.uniforms;
    smU.tColor.value = this._sceneRT.texture;
    smU.tDepth.value = this._sceneRT.depthTexture;
    smU.uTexel.value.set(1 / this._lowW, 1 / this._lowH);
    smU.uInvVP.value.copy(this._invVP);
    smU.uCamPos.value.copy(camera.position);
    smU.uTime.value = elapsed;
    smU.uEnableSSAO.value = this.layers.ssao ? 1 : 0;
    smU.uEnableMist.value = this.layers.groundMist ? 1 : 0;
    smU.uMistBase.value.copy(this._curMist);
    smU.uLightCount.value = this._lightCount;
    this._runPass(this._ssaoMistMat, this._ssaoRT);

    // Pass 2: Bayer-Jittered Tilt-Shift DoF
    const tsU = this._tiltMat.uniforms;
    tsU.tInput.value = this._ssaoRT.texture;
    tsU.uTexel.value.set(1 / this._lowW, 1 / this._lowH);
    tsU.uEnable.value = this.layers.tiltShift ? 1 : 0;
    this._runPass(this._tiltMat, this._tiltRT);

    // Pass 3 & 4: Dual-Scale HDR Bloom (1/2 tight core + 1/4 wide 2-pass halo)
    if (this.layers.bloom) {
      this._bloomExtractMat.uniforms.tInput.value = this._tiltRT.texture;
      this._runPass(this._bloomExtractMat, this._bloom1A);

      this._blurMat.uniforms.tInput.value = this._bloom1A.texture;
      this._blurMat.uniforms.uDir.value.set(1.15 / this._bloom1A.width, 0);
      this._runPass(this._blurMat, this._bloom1B);

      this._blurMat.uniforms.tInput.value = this._bloom1B.texture;
      this._blurMat.uniforms.uDir.value.set(0, 1.15 / this._bloom1A.height);
      this._runPass(this._blurMat, this._bloom1A);

      // 1/4 wide atmospheric halo (2 passes)
      this._blurMat.uniforms.tInput.value = this._bloom1A.texture;
      this._blurMat.uniforms.uDir.value.set(1.6 / this._bloom2A.width, 0);
      this._runPass(this._blurMat, this._bloom2B);

      this._blurMat.uniforms.tInput.value = this._bloom2B.texture;
      this._blurMat.uniforms.uDir.value.set(0, 1.6 / this._bloom2A.height);
      this._runPass(this._blurMat, this._bloom2A);

      this._blurMat.uniforms.tInput.value = this._bloom2A.texture;
      this._blurMat.uniforms.uDir.value.set(2.3 / this._bloom2A.width, 0);
      this._runPass(this._blurMat, this._bloom2B);

      this._blurMat.uniforms.tInput.value = this._bloom2B.texture;
      this._blurMat.uniforms.uDir.value.set(0, 2.3 / this._bloom2A.height);
      this._runPass(this._blurMat, this._bloom2A);
    }

    // Pass 5: Grade + Blue Shadow Lift + 8x8 Bayer Quantization
    const gU = this._gradeMat.uniforms;
    gU.tScene.value = this._tiltRT.texture;
    gU.tBloom1.value = this._bloom1A.texture;
    gU.tBloom2.value = this._bloom2A.texture;
    gU.uEnableBloom.value = this.layers.bloom ? 1 : 0;
    gU.uEnableGrade.value = this.layers.gradeDither ? 1 : 0;
    gU.uShadowLift.value.copy(this._curLift);
    this._runPass(this._gradeMat, this._gradeRT);

    // Pass 6: Sharp 1px-seam Subpixel Upscale + Shadow-Weighted Grain + Split Compare
    const upU = this._upscaleMat.uniforms;
    upU.tFull.value = this._gradeRT.texture;
    upU.tRaw.value = this._rawRT.texture;
    upU.uLowRes.value.set(this._lowW, this._lowH);
    upU.uScreenRes.value.set(this.width, this.height);
    upU.uTime.value = elapsed;
    upU.uSplitEnabled.value = this.splitEnabled ? 1 : 0;
    upU.uSplitPos.value = this.splitPos;
    upU.uEnableGrade.value = this.layers.gradeDither ? 1 : 0;
    this._runPass(this._upscaleMat, null);
  }
}
