// Shared shader materials & procedural textures for the Japanese Cinderwatch diorama.
// All environment shader enhancements (rain-wet cobble puddles, vertex wind sway,
// moonlight rim Fresnel, animated night water with firelight streaks, shoji breath)
// smoothly fade via `SHARED_UNIFORMS.uTexMix` so RAW <-> FULL comparison stays instant and accurate.
import * as THREE from 'three';

export const SHARED_UNIFORMS = {
  uTexMix: { value: 1.0 },
  uTime: { value: 0.0 },
  uLightCount: { value: 0 },
  uLightPos: { value: Array.from({ length: 12 }, () => new THREE.Vector3()) },
  uLightCol: { value: Array.from({ length: 12 }, () => new THREE.Color(0xff8230)) },
  uMoonColor: { value: new THREE.Color(0x98baff) },
};

const bumpChunk = THREE.ShaderChunk.bumpmap_pars_fragment.replace(/bumpScale \*/g, 'bumpScale * uTexMix *');

const WORLD_HELPERS_GLSL = /* glsl */ `
float swHash21(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float swNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(swHash21(i), swHash21(i + vec2(1.0, 0.0)), f.x),
    mix(swHash21(i + vec2(0.0, 1.0)), swHash21(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}
`;

export function texturedMaterial(params, shaderOpts = {}) {
  const { wind = 0.0, wet = 0.0, rim = 0.0, shojiBreath = 0.0, vertexWet = false } = shaderOpts;
  const mat = new THREE.MeshStandardMaterial(params);
  const cacheKey = `sw-world-v3-w${wind > 0 ? 1 : 0}-p${wet > 0 ? 1 : 0}-r${rim > 0 ? 1 : 0}-s${shojiBreath > 0 ? 1 : 0}-vw${vertexWet ? 1 : 0}`;

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTexMix = SHARED_UNIFORMS.uTexMix;
    shader.uniforms.uTime = SHARED_UNIFORMS.uTime;
    shader.uniforms.uMoonColor = SHARED_UNIFORMS.uMoonColor;
    shader.uniforms.uWindAmp = { value: wind };
    shader.uniforms.uWetAmp = { value: wet };
    shader.uniforms.uRimAmp = { value: rim };
    shader.uniforms.uShojiBreath = { value: shojiBreath };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform float uTexMix;
        uniform float uWindAmp;
        ${vertexWet ? 'attribute float aWet; varying float vSwWet;' : ''}
        varying vec3 vSwWorldPos;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        ${vertexWet ? 'vSwWet = aWet;' : ''}
        vec3 swWp = (modelMatrix * vec4(transformed, 1.0)).xyz;
        if (uWindAmp > 0.001) {
          float swayMask = clamp((swWp.y - 0.35) * 0.42, 0.0, 1.35) * uTexMix;
          float gust = sin(uTime * 1.55 + swWp.x * 0.45 + swWp.z * 0.35)
                     + 0.45 * sin(uTime * 2.8 - swWp.x * 0.9 + swWp.z * 0.7);
          transformed.x += gust * uWindAmp * swayMask;
          transformed.z += cos(uTime * 1.25 + swWp.z * 0.5) * uWindAmp * 0.65 * swayMask;
          swWp = (modelMatrix * vec4(transformed, 1.0)).xyz;
        }
        vSwWorldPos = swWp;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTexMix;
        uniform float uTime;
        uniform vec3 uMoonColor;
        uniform float uWetAmp;
        uniform float uRimAmp;
        uniform float uShojiBreath;
        ${vertexWet ? 'varying float vSwWet;' : ''}
        varying vec3 vSwWorldPos;
        ${WORLD_HELPERS_GLSL}`
      )
      .replace(
        '#include <map_fragment>',
        `#ifdef USE_MAP
          vec4 sampledDiffuseColor = texture2D( map, vMapUv );
          diffuseColor *= mix( vec4( 1.0 ), sampledDiffuseColor, uTexMix );
        #endif
        // Subtle macro world-space color variation to break tile uniformity
        float swMacro = swNoise(vSwWorldPos.xz * 0.22) * 0.14 - 0.07;
        diffuseColor.rgb *= 1.0 + swMacro * uTexMix;`
      )
      .replace('#include <bumpmap_pars_fragment>', bumpChunk)
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        if (uWetAmp > 0.001) {
          float nWet = swNoise(vSwWorldPos.xz * 0.48) * 0.65 + swNoise(vSwWorldPos.xz * 1.35) * 0.35;
          float puddle = smoothstep(0.46, 0.76, nWet) * uWetAmp * uTexMix;
          roughnessFactor = mix(roughnessFactor, 0.07, puddle);
          diffuseColor.rgb *= mix(1.0, 0.68, puddle);
        }
        ${vertexWet ? `
        if (vSwWet > 0.01) {
          float vw = clamp(vSwWet, 0.0, 1.0) * uTexMix;
          roughnessFactor = mix(roughnessFactor, 0.14, vw * 0.85);
          diffuseColor.rgb *= mix(1.0, 0.58, vw * 0.85);
        }` : ''}`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        if (uShojiBreath > 0.001) {
          float breath = 0.88 + 0.12 * sin(uTime * 2.4 + vSwWorldPos.x * 0.7 + vSwWorldPos.z * 0.5);
          totalEmissiveRadiance *= mix(0.35, breath, uTexMix);
        }
        if (uRimAmp > 0.001) {
          vec3 swV = normalize(vViewPosition);
          float swFres = pow(1.0 - clamp(abs(dot(normalize(normal), swV)), 0.0, 1.0), 3.1);
          float hBoost = smoothstep(-0.6, 2.2, vSwWorldPos.y);
          totalEmissiveRadiance += uMoonColor * swFres * uRimAmp * (0.45 + 0.55 * hBoost) * uTexMix;
        }`
      );
  };
  mat.customProgramCacheKey = () => cacheKey;
  return mat;
}

// Custom GLSL animated night water shader (flowing Yarimizu stream vs mirror-still rainwater puddles)
// Features dual-layer flow ripples, moon Fresnel reflection, and shimmering colored firelight streaks.
export function createNightWaterMaterial(still = false) {
  return new THREE.ShaderMaterial({
    transparent: still,
    uniforms: {
      uTime: SHARED_UNIFORMS.uTime,
      uTexMix: SHARED_UNIFORMS.uTexMix,
      uLightCount: SHARED_UNIFORMS.uLightCount,
      uLightPos: SHARED_UNIFORMS.uLightPos,
      uLightCol: SHARED_UNIFORMS.uLightCol,
      uMoonColor: SHARED_UNIFORMS.uMoonColor,
      uStill: { value: still ? 1.0 : 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform float uTime;
      uniform float uTexMix;
      uniform int uLightCount;
      uniform vec3 uLightPos[12];
      uniform vec3 uLightCol[12];
      uniform vec3 uMoonColor;
      uniform float uStill;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec2 vUv;

      ${WORLD_HELPERS_GLSL}

      void main() {
        // RAW mode: simple flat slate-blue water so the shader upgrade pops in RAW <-> FULL
        if (uTexMix < 0.05) {
          gl_FragColor = vec4(0.16, 0.24, 0.36, 1.0);
          return;
        }

        // Flowing dual-octave procedural wave height (calm micro-ripples for still puddles!)
        vec2 p = vWorldPos.xz;
        float t = uTime * mix(1.0, 0.22, uStill);
        vec2 flow1 = p * mix(1.15, 1.85, uStill) + vec2(t * 0.22, -t * 0.68);
        vec2 flow2 = p * mix(2.35, 3.10, uStill) + vec2(-t * 0.35, -t * 0.92);
        float eps = 0.08;
        float h0 = swNoise(flow1) * 0.65 + swNoise(flow2) * 0.35;
        float hx = swNoise(flow1 + vec2(eps, 0.0)) * 0.65 + swNoise(flow2 + vec2(eps, 0.0)) * 0.35;
        float hz = swNoise(flow1 + vec2(0.0, eps)) * 0.65 + swNoise(flow2 + vec2(0.0, eps)) * 0.35;

        float perturb = mix(2.5, 0.55, uStill);
        vec3 N = normalize(vWorldNormal + vec3((h0 - hx) * perturb, 0.0, (h0 - hz) * perturb));
        vec3 V = normalize(cameraPosition - vWorldPos);

        // Authentic Cinderwatch Mirefen dark mossy-teal water; puddles have a deep glassy dark center
        vec3 deepCol = mix(vec3(0.018, 0.044, 0.036), vec3(0.008, 0.020, 0.017), uStill);

        // Cool moonlight Fresnel reflection + crisp specular sparkle
        float fres = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 3.0);
        vec3 moonDir = normalize(vec3(14.0, 46.0, -34.0));
        vec3 Hmoon = normalize(moonDir + V);
        float moonSpec = pow(max(dot(N, Hmoon), 0.0), mix(64.0, 140.0, uStill));
        vec3 col = deepCol + vec3(0.14, 0.30, 0.25) * fres * mix(0.40, 0.32, uStill) + uMoonColor * (moonSpec * mix(0.42, 0.36, uStill));

        // Shimmering Giant Beacon & amber firelight reflections dancing across stream & calm puddles!
        for (int i = 0; i < 12; i++) {
          if (i >= uLightCount) break;
          vec3 toL = uLightPos[i] - vWorldPos;
          float d2 = dot(toL, toL);
          float atten = 1.0 / (d2 * 0.08 + 1.8);
          vec3 L = normalize(toL);
          vec3 H = normalize(L + V);
          float spec = pow(max(dot(N, H), 0.0), mix(30.0, 96.0, uStill));
          float diff = max(dot(N, L), 0.0) * mix(0.22, 0.07, uStill);
          col += uLightCol[i] * (spec * mix(2.2, 1.65, uStill) + diff) * atten;
        }

        // Flowing foam crests only in the moving Yarimizu stream (still puddles stay dark glassy mirror!)
        float crest = smoothstep(0.66, 0.86, h0) * (1.0 - uStill);
        float isFall = smoothstep(0.35, 0.85, 1.0 - abs(vWorldNormal.y));
        col += vec3(0.46, 0.64, 0.60) * (crest * 0.34 + isFall * (0.42 + 0.32 * h0));

        float alpha = 1.0;
        if (uStill > 0.5) {
          float edgeR = length(vUv - 0.5) * 2.0;
          alpha = smoothstep(1.0, 0.56, edgeR) * 0.90;
        }
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

// Authentic Cinderwatch 31-terrain.js MAT.fall wispy cascading waterfall ribbon shader!
// Renders translucent falling water strands that feather smoothly at left/right sides and dissolve into mist at bottom.
export function createWaterfallMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: SHARED_UNIFORMS.uTime,
      uTexMix: SHARED_UNIFORMS.uTexMix,
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform float uTime;
      uniform float uTexMix;
      varying vec2 vUv;
      ${WORLD_HELPERS_GLSL}

      void main() {
        float x = vUv.x;
        float y = 1.0 - vUv.y; // 0 at top lip, 1 at bottom mist tail
        float t = uTime * 1.05;
        float edge = smoothstep(0.0, 0.20, x) * smoothstep(1.0, 0.80, x);
        float s1 = swNoise(vec2(x * 6.0, y * 5.0 - t * 2.4));
        float s2 = swNoise(vec2(x * 13.0 + 3.1, y * 11.0 - t * 4.1));
        float s3 = swNoise(vec2(x * 3.0 - 1.7, y * 2.2 - t * 1.3));
        float strand = smoothstep(0.34, 0.72, s1 * 0.6 + s2 * 0.4);
        float sheet = 1.0 - smoothstep(0.03, 0.28, y);
        float fade = 1.0 - smoothstep(0.42, 1.0, y);
        float body = mix(strand * (0.55 + 0.45 * s3), 1.0, sheet);
        float foam = strand * smoothstep(0.02, 0.22, y);
        vec3 colA = vec3(0.04, 0.09, 0.08);
        vec3 colB = vec3(0.46, 0.64, 0.60);
        vec3 col = mix(colA, colB, foam * 0.78 + 0.08 * s3);
        float alpha = clamp(edge * body * fade * (0.58 + 0.30 * foam), 0.0, 0.88);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

// Custom GLSL rotating shadow-summon rally circle (replaces fixed tower pads)
export function createRallyCircleMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: SHARED_UNIFORMS.uTime,
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0) discard;
        float a = atan(p.y, p.x);

        float outerRing = smoothstep(0.06, 0.0, abs(r - 0.88));
        float innerRing = smoothstep(0.04, 0.0, abs(r - 0.62));
        float ticks = smoothstep(0.55, 0.9, sin(a * 8.0 + uTime * 1.8)) * smoothstep(0.1, 0.0, abs(r - 0.75));
        float coreGlow = smoothstep(0.65, 0.0, r) * 0.24;

        float pulse = 0.8 + 0.2 * sin(uTime * 4.2);
        vec3 gold = vec3(1.65, 1.15, 0.35);
        vec3 cyan = vec3(0.35, 0.85, 1.65);
        vec3 col = gold * (outerRing + ticks * 0.9) + cyan * (innerRing * 0.85 + coreGlow);
        float alpha = clamp((outerRing + innerRing * 0.75 + ticks * 0.7 + coreGlow) * pulse, 0.0, 0.92);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

// Procedural GPU Points shader for rising bonfire embers & drifting shrine fireflies
export function createAmbientParticlesMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: SHARED_UNIFORMS.uTime,
      uTexMix: SHARED_UNIFORMS.uTexMix,
    },
    vertexShader: /* glsl */ `
      attribute float aPhase;
      attribute float aKind;
      attribute float aSize;
      uniform float uTime;
      uniform float uTexMix;
      varying float vAlpha;
      varying float vKind;

      void main() {
        vec3 p = position;
        float t = uTime;
        if (aKind < 0.5) {
          // Rising warm embers above bonfires
          float cycle = fract(t * 0.32 + aPhase);
          p.y += cycle * 2.4;
          p.x += sin(t * 2.6 + aPhase * 12.0) * 0.26 * cycle;
          p.z += cos(t * 2.2 + aPhase * 9.0) * 0.26 * cycle;
          vAlpha = sin(cycle * 3.14159) * uTexMix;
        } else {
          // Drifting shrine fireflies / spirit motes over stream & bamboo grove
          p.x += sin(t * 0.65 + aPhase * 6.2831) * 0.95;
          p.y += sin(t * 1.1 + aPhase * 11.0) * 0.42 + 0.35;
          p.z += cos(t * 0.55 + aPhase * 5.1) * 0.95;
          vAlpha = (0.35 + 0.65 * pow(0.5 + 0.5 * sin(t * 2.8 + aPhase * 17.0), 2.0)) * uTexMix;
        }
        vKind = aKind;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = aSize * (0.75 + 0.4 * vAlpha);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying float vAlpha;
      varying float vKind;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        float soft = pow(1.0 - d * 2.0, 2.0);
        vec3 emberCol = vec3(2.8, 1.25, 0.3);
        vec3 fireflyCol = mix(vec3(0.85, 2.2, 1.35), vec3(0.45, 1.75, 2.6), step(1.5, vKind));
        vec3 col = mix(emberCol, fireflyCol, step(0.5, vKind));
        gl_FragColor = vec4(col, soft * vAlpha * 0.9);
      }
    `,
  });
}

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function paint(kind, size = 128) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const r = rng(kind.length * 977 + 31);
  const shade = (v) => `rgb(${v},${v},${v})`;

  if (kind === 'cobble') {
    g.fillStyle = shade(56);
    g.fillRect(0, 0, size, size);
    const cells = 6;
    const step = size / cells;
    for (let y = 0; y < cells; y++) {
      for (let x = 0; x < cells; x++) {
        const v = 148 + Math.floor(r() * 82);
        g.fillStyle = shade(v);
        const ox = (y % 2) * step * 0.5;
        const px = x * step + ox + step * 0.08;
        const py = y * step + step * 0.08;
        const w = step * (0.78 + r() * 0.1);
        const h = step * (0.78 + r() * 0.1);
        g.beginPath();
        g.roundRect(px % size, py, w, h, step * 0.22);
        g.fill();
        if (px + w > size) {
          g.beginPath();
          g.roundRect(px - size, py, w, h, step * 0.22);
          g.fill();
        }
      }
    }
  } else if (kind === 'ishigaki') {
    g.fillStyle = shade(44);
    g.fillRect(0, 0, size, size);
    const rows = 5;
    const rh = size / rows;
    for (let row = 0; row < rows; row++) {
      let x = (row % 2) * 11;
      while (x < size) {
        const w = 18 + Math.floor(r() * 20);
        const h = rh * (0.78 + r() * 0.16);
        const v = 132 + Math.floor(r() * 78);
        g.fillStyle = shade(v);
        g.beginPath();
        g.roundRect(x + 2, row * rh + 2, w - 3, h - 2, 4);
        g.fill();
        x += w;
      }
    }
  } else if (kind === 'wood') {
    for (let y = 0; y < size; y++) {
      const plank = Math.floor(y / (size / 6));
      const v = 148 + Math.sin(y * 0.95 + plank * 2.1) * 18 + r() * 22;
      g.fillStyle = shade(Math.floor(y % (size / 6) < 2 ? 64 : v));
      g.fillRect(0, y, size, 1);
    }
  } else if (kind === 'roof') {
    g.fillStyle = shade(66);
    g.fillRect(0, 0, size, size);
    const rows = 8;
    const rh = size / rows;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < 8; x++) {
        const v = 145 + Math.floor(r() * 68);
        g.fillStyle = shade(v);
        g.fillRect(x * rh + (y % 2) * rh * 0.5, y * rh + 2, rh - 2, rh - 3);
      }
    }
  } else if (kind === 'shoji') {
    g.fillStyle = shade(236);
    g.fillRect(0, 0, size, size);
    g.fillStyle = shade(42);
    const step = size / 4;
    for (let i = 0; i <= 4; i++) {
      g.fillRect(i * step - 2, 0, 4, size);
      g.fillRect(0, i * step - 2, size, 4);
    }
  } else {
    const base = kind === 'stone' ? 162 : kind === 'moss' ? 142 : 148;
    g.fillStyle = shade(base);
    g.fillRect(0, 0, size, size);
    for (let i = 0; i < 1500; i++) {
      const v = base - 52 + Math.floor(r() * 104);
      g.fillStyle = shade(v);
      const s = 1 + Math.floor(r() * (kind === 'stone' ? 6 : 4));
      g.fillRect(Math.floor(r() * size), Math.floor(r() * size), s, s);
    }
  }
  return c;
}

const texCache = {};
export function proceduralTextures(kind) {
  if (texCache[kind]) return texCache[kind];
  const canvas = paint(kind);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const bump = new THREE.CanvasTexture(canvas);
  bump.colorSpace = THREE.NoColorSpace;
  for (const t of [map, bump]) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.NearestFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
  }
  texCache[kind] = { map, bump };
  return texCache[kind];
}

// Authentic Cinderwatch procedural flame shader (from kevintngo/cinderwatch 40-fx.js SPR_FRAG_ADD type 1)
// Renders a roaring multi-tone HDR flame plume that triggers dual-stage bloom just like the Cinderwatch Beacon!
export function createBeaconFlameMaterial(seed = 0.0, hdrGain = 3.4) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    uniforms: {
      uTime: SHARED_UNIFORMS.uTime,
      uSeed: { value: seed },
      uGain: { value: hdrGain },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform float uTime;
      uniform float uSeed;
      uniform float uGain;
      varying vec2 vUv;

      float hash(vec2 p) {
        vec3 p3 = fract(vec3(p.xyx) * 0.1031);
        p3 += dot(p3, p3.yzx + 33.33);
        return fract((p3.x + p3.y) * p3.z);
      }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float y = vUv.y;
        float t = uTime * 1.55 + uSeed * 17.0;
        float n1 = noise(vec2(p.x * 2.6 + uSeed * 7.0, y * 3.2 - t * 2.3));
        float n2 = noise(vec2(p.x * 5.5 - uSeed * 3.0, y * 6.0 - t * 3.9));
        float x = p.x + (n1 - 0.5) * 0.55 * y;
        float w = mix(0.68, 0.02, pow(y, 0.85));
        float body = 1.0 - smoothstep(w * 0.35, w, abs(x));
        float d = body * (1.08 - y) + (n1 * 0.62 + n2 * 0.38 - 0.5) * (0.28 + 0.6 * y)
                - smoothstep(0.0, 0.07, 0.07 - y) * 0.6;
        float a = smoothstep(0.10, 0.16, d);
        if (a < 0.01) discard;

        vec3 col = mix(vec3(1.0, 0.24, 0.03), vec3(1.0, 0.56, 0.10), smoothstep(0.26, 0.30, d));
        col = mix(col, vec3(1.0, 0.86, 0.42), smoothstep(0.46, 0.52, d));
        col = mix(col, vec3(1.20, 1.08, 0.84), smoothstep(0.70, 0.78, d));
        gl_FragColor = vec4(col * uGain * a, 1.0);
      }
    `,
  });
}

// Soft radial atmospheric golden glow halo around the giant Beacon (from 40-fx.js SPR_FRAG_ADD type 2)
export function createBeaconHaloMaterial(colorHex = 0xff8a3a, opacity = 0.52) {
  const c = new THREE.Color(colorHex);
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    uniforms: {
      uTime: SHARED_UNIFORMS.uTime,
      uColor: { value: c },
      uOpacity: { value: opacity },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        float r = length(vUv * 2.0 - 1.0);
        if (r > 1.0) discard;
        float flick = 0.90 + 0.10 * sin(uTime * 6.3);
        float a = pow(max(0.0, 1.0 - r), 2.35) * uOpacity * flick;
        gl_FragColor = vec4(uColor * (1.8 * a), 1.0);
      }
    `,
  });
}
