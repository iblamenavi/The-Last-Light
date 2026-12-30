import * as THREE from 'three';
import { COASTAL_TERRAIN_SIZE, SEA_LEVEL, sampleCoastalHeight } from './coastalTerrain';

/**
 * Custom Animated Dark-Fantasy Coastal Ocean
 *
 * Uses a baked seabed-height DataTexture sampled straight from sampleCoastalHeight(x,z)
 * so dynamic surf foam & depth absorption wrap accurately around every beach, cliff,
 * pier basin, and basalt sea stack. Tuned for realistic moonlit slate-indigo water,
 * subtle silver-blue glints (zero plastic zebra stripes), and crisp shoreline surf.
 */

export interface CoastalOceanHandle {
  mesh: THREE.Mesh;
  update: (time: number, camPos: THREE.Vector3) => void;
  dispose: () => void;
}

function bakeCoastDepthTexture(res = 128): THREE.DataTexture {
  const data = new Uint8Array(res * res * 4);
  const half = COASTAL_TERRAIN_SIZE * 0.5;
  for (let iy = 0; iy < res; iy++) {
    const wz = (iy / (res - 1) - 0.5) * COASTAL_TERRAIN_SIZE;
    for (let ix = 0; ix < res; ix++) {
      const wx = (ix / (res - 1) - 0.5) * COASTAL_TERRAIN_SIZE;
      const h = sampleCoastalHeight(wx, wz);
      const depthNorm = Math.max(0, Math.min(1, (SEA_LEVEL - h) / 9.5));
      const idx = (iy * res + ix) * 4;
      data[idx] = Math.round(depthNorm * 255);
      data[idx + 1] = h > -0.2 ? 255 : Math.round(Math.max(0, 1 - Math.abs(h) / 3.2) * 255);
      data[idx + 2] = Math.round((Math.min(Math.abs(wx), half) / half) * 255);
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, res, res, THREE.RGBAFormat);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

export function createCoastalOcean(isSoftwareGl: boolean, fogColorHex = '#1c2a42'): CoastalOceanHandle {
  const size = 1400;
  const segs = isSoftwareGl ? 72 : 120;
  const geo = new THREE.PlaneGeometry(size, size, segs, segs);
  geo.rotateX(-Math.PI / 2);

  const depthTex = bakeCoastDepthTexture(128);
  const fogColor = new THREE.Color(fogColorHex);

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uDepthMap: { value: depthTex },
      uTerrainSize: { value: COASTAL_TERRAIN_SIZE },
      uMoonDir: { value: new THREE.Vector3(-0.66, 0.34, -0.66).normalize() },
      uDeepColor: { value: new THREE.Color('#0c1829') },
      uMidColor: { value: new THREE.Color('#143045') },
      uShallowColor: { value: new THREE.Color('#235464') },
      uFoamColor: { value: new THREE.Color('#cbdce8') },
      uMoonColor: { value: new THREE.Color('#c6dcfa') },
      uFogColor: { value: fogColor },
      uFogDensity: { value: 0.0029 },
      uCamPos: { value: new THREE.Vector3(0, 20, 40) },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying float vWaveH;

      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        float w1 = sin(wp.x * 0.095 + wp.z * 0.055 + uTime * 1.05) * 0.19;
        float w2 = cos(wp.x * 0.065 - wp.z * 0.135 + uTime * 0.85) * 0.14;
        float w3 = sin(wp.x * 0.23 + wp.z * 0.19 - uTime * 1.55) * 0.05;
        float disp = w1 + w2 + w3;
        wp.y += disp;
        vWaveH = disp;
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform sampler2D uDepthMap;
      uniform float uTerrainSize;
      uniform vec3 uMoonDir;
      uniform vec3 uDeepColor;
      uniform vec3 uMidColor;
      uniform vec3 uShallowColor;
      uniform vec3 uFoamColor;
      uniform vec3 uMoonColor;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform vec3 uCamPos;

      varying vec3 vWorldPos;
      varying float vWaveH;

      // Layered rotated wave directions so moonlight reflection shimmers organically with zero banding
      float waveRipple(vec2 p, float t) {
        vec2 p1 = mat2(0.86, -0.50, 0.50, 0.86) * p;
        vec2 p2 = mat2(0.36, 0.93, -0.93, 0.36) * p;
        float a = sin(p1.x * 0.43 + p1.y * 0.19 + t * 1.05) * 0.45;
        float b = cos(p2.x * 0.61 - p2.y * 0.37 + t * 1.38) * 0.32;
        float c = sin(p.x * 0.97 + p.y * 0.73 - t * 1.85) * 0.22;
        float d = cos(p1.x * 1.73 - p2.y * 1.31 + t * 2.2) * 0.14;
        return (a + b + c + d) * 0.052;
      }

      void main() {
        vec2 uv = (vWorldPos.xz / uTerrainSize) + 0.5;
        float inBounds = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
        vec4 dSample = texture2D(uDepthMap, clamp(uv, 0.002, 0.998));
        float depth = mix(0.96, dSample.r, inBounds);

        // Broken organic micro-normals
        float eps = 0.42;
        float h0 = waveRipple(vWorldPos.xz, uTime);
        float hx = waveRipple(vWorldPos.xz + vec2(eps, 0.0), uTime);
        float hz = waveRipple(vWorldPos.xz + vec2(0.0, eps), uTime);
        vec3 N = normalize(vec3((h0 - hx) * 1.6, 1.0, (h0 - hz) * 1.6));

        vec3 V = normalize(uCamPos - vWorldPos);
        vec3 H = normalize(uMoonDir + V);

        // Water depth color absorption
        vec3 waterCol = mix(uShallowColor, uMidColor, smoothstep(0.02, 0.32, depth));
        waterCol = mix(waterCol, uDeepColor, smoothstep(0.30, 0.88, depth));

        // Faint swell crest lift
        waterCol += vec3(0.022, 0.045, 0.068) * smoothstep(-0.1, 0.28, vWaveH);

        // Atmospheric Fresnel sky reflection
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.4);
        vec3 skyRefl = vec3(0.16, 0.24, 0.38);
        waterCol = mix(waterCol, skyRefl, fresnel * 0.58);

        // Soft diffused moonlit ocean shimmer
        float ndh = max(dot(N, H), 0.0);
        float specTight = pow(ndh, 240.0) * 0.72;
        float specMid = pow(ndh, 52.0) * 0.095;
        float distFade = 1.0 - smoothstep(140.0, 520.0, length(uCamPos - vWorldPos));
        waterCol += uMoonColor * (specTight + specMid) * (0.45 + 0.55 * distFade);

        // Crisp organic shoreline surf foam wrapping beaches, cliffs, and sea stacks
        float shoreBand = 1.0 - smoothstep(0.0, 0.19, depth);
        float surfNoise = sin(vWorldPos.x * 0.31 + vWorldPos.z * 0.27) * 0.5
                        + cos(vWorldPos.x * 0.52 - vWorldPos.z * 0.43 + uTime * 0.8) * 0.5;
        float pulse1 = smoothstep(0.15, 0.85, sin(depth * 38.0 - uTime * 2.4 + surfNoise * 2.2) * 0.5 + 0.5);
        float innerEdge = 1.0 - smoothstep(0.0, 0.055, depth);
        float foamAmt = clamp(
          (innerEdge * 0.92 + pulse1 * shoreBand * 0.58) * inBounds,
          0.0,
          0.92
        );
        // Very subtle occasional whitecaps on open sea swells
        float whitecap = smoothstep(0.28, 0.39, vWaveH + surfNoise * 0.06) * 0.16 * (1.0 - shoreBand);
        vec3 finalCol = mix(waterCol, uFoamColor, clamp(foamAmt + whitecap, 0.0, 0.92));

        // Seamless horizon haze matching sky dome horizon
        float dist = length(uCamPos - vWorldPos);
        float fogFactor = 1.0 - exp(-pow(dist * uFogDensity, 2.0));
        finalCol = mix(finalCol, uFogColor, clamp(fogFactor, 0.0, 0.96));

        gl_FragColor = vec4(finalCol, 0.95);
      }
    `,
    transparent: true,
    depthWrite: true,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'aurelion_coastal_ocean';
  mesh.position.y = SEA_LEVEL;

  return {
    mesh,
    update: (time: number, camPos: THREE.Vector3) => {
      mat.uniforms.uTime.value = time;
      mat.uniforms.uCamPos.value.copy(camPos);
    },
    dispose: () => {
      geo.dispose();
      mat.dispose();
      depthTex.dispose();
    },
  };
}
