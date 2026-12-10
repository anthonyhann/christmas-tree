import * as THREE from 'three';
import { MOTION } from '../lib/motion';

const VERT_COMMON = /* glsl */ `
  uniform float uExplode;
  uniform float uTime;
  uniform float uStagger;
  attribute vec3 aScatter;
  attribute vec4 aSeed;
  attribute float aDelay;
  varying float vMix;
  varying float vSeed;
  varying float vGlow;

  vec3 holoTreePosition(vec3 home, vec3 scatter, float delay, float phase) {
    float p = smoothstep(delay * uStagger, delay * uStagger + (1.0 - uStagger), uExplode);
    vec3 pos = mix(home, scatter, p);
    float orbit = p * 0.14;
    pos.x += sin(uTime * (0.5 + aSeed.x) + phase) * orbit;
    pos.y += sin(uTime * (0.35 + aSeed.y) + phase * 1.7) * orbit;
    pos.z += cos(uTime * (0.45 + aSeed.z) + phase * 0.6) * orbit;
    vMix = p;
    return pos;
  }
`;

const VERT_INSTANCED = /* glsl */ `
  uniform float uExplode;
  uniform float uTime;
  uniform float uStagger;
  attribute vec3 aHome;
  attribute vec3 aScatter;
  attribute vec4 aSeed;
  attribute float aDelay;
  varying float vMix;
  varying float vSeed;

  vec3 holoTreeInstance(vec3 home, vec3 scatter, float delay, float phase) {
    float p = smoothstep(delay * uStagger, delay * uStagger + (1.0 - uStagger), uExplode);
    vec3 pos = mix(home, scatter, p);
    float orbit = p * 0.14;
    pos.x += sin(uTime * (0.5 + aSeed.x) + phase) * orbit;
    pos.y += sin(uTime * (0.35 + aSeed.y) + phase * 1.7) * orbit;
    pos.z += cos(uTime * (0.45 + aSeed.z) + phase * 0.6) * orbit;
    vMix = p;
    vSeed = aSeed.x;
    return pos;
  }
`;

const NEEDLE_VERT = /* glsl */ `
  ${VERT_COMMON}
  uniform float uSize;
  uniform float uPixelRatio;
  varying float vShade;
  void main() {
    vec3 pos = holoTreePosition(position, aScatter, aDelay, aSeed.w);
    vSeed = aSeed.x;
    vGlow = 0.0;
    vShade = aSeed.z;
    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * uPixelRatio * (0.75 + aSeed.y * 0.6) * (1.0 - 0.3 * vMix) * (9.0 / max(1.0, -mv.z));
  }
`;

const NEEDLE_FRAG = /* glsl */ `
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform vec3 uShadow;
  uniform vec3 uWarm;
  uniform float uExplode;
  uniform float uTime;
  varying float vMix;
  varying float vSeed;
  varying float vShade;
  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    if (d > 0.5) discard;
    float core = smoothstep(0.5, 0.12, d);
    vec3 base = mix(uShadow, mix(uColorA, uColorB, vSeed), vShade);
    float sparkle = step(0.992, fract(vSeed * 97.31 + floor(uTime * 2.0) * 0.37));
    vec3 color = base + uWarm * (0.05 + sparkle * 0.8) + uWarm * vMix * 0.14;
    gl_FragColor = vec4(color, core);
  }
`;

const LIGHT_VERT = /* glsl */ `
  ${VERT_COMMON}
  uniform float uSize;
  uniform float uPixelRatio;
  void main() {
    vec3 pos = holoTreePosition(position, aScatter, aDelay, aSeed.w);
    vSeed = aSeed.x;
    vGlow = 1.0;
    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mv;
    float pulse = 0.75 + 0.25 * sin(uTime * (1.2 + aSeed.y * 2.4) + aSeed.w * 6.2831);
    gl_PointSize = uSize * uPixelRatio * pulse * (8.0 / max(1.0, -mv.z));
  }
`;

const LIGHT_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uColorB;
  uniform float uTime;
  varying float vSeed;
  varying float vMix;
  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    if (d > 0.5) discard;
    float halo = pow(1.0 - d * 2.0, 2.0);
    float core = smoothstep(0.24, 0.0, d);
    vec3 tint = mix(uColor, uColorB, step(0.72, fract(vSeed * 13.7)));
    gl_FragColor = vec4(tint * (halo * 1.2 + core * 2.6), halo * 0.85 + core);
  }
`;

/** 针叶粒子材质：青绿主体 + 少量暖色高光 */
export function createNeedleMaterial(pixelRatio: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uExplode: { value: 0 },
      uTime: { value: 0 },
      uStagger: { value: MOTION.explode.stagger },
      uSize: { value: 11 },
      uPixelRatio: { value: pixelRatio },
      uColorA: { value: new THREE.Color('#1b6b47') },
      uColorB: { value: new THREE.Color('#3aa468') },
      uShadow: { value: new THREE.Color('#06180f') },
      uWarm: { value: new THREE.Color('#ffc46b') },
    },
    vertexShader: NEEDLE_VERT,
    fragmentShader: NEEDLE_FRAG,
    transparent: true,
    depthWrite: true,
  });
}

/** 灯串粒子材质：暖金 + 少量青蓝，交给 Bloom 出光晕 */
export function createLightMaterial(pixelRatio: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uExplode: { value: 0 },
      uTime: { value: 0 },
      uStagger: { value: MOTION.explode.stagger },
      uSize: { value: 26 },
      uPixelRatio: { value: pixelRatio },
      uColor: { value: new THREE.Color('#ffc46b') },
      uColorB: { value: new THREE.Color('#7fe8ff') },
    },
    vertexShader: LIGHT_VERT,
    fragmentShader: LIGHT_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

/** 实例化网格共用的顶点位移：home ↔ scatter 混合 */
export function createInstancedTreeMaterial(params: {
  color: string;
  emissive?: string;
  emissiveIntensity?: number;
  roughness?: number;
  metalness?: number;
  /** 清漆层强度：给彩球一层漆面高光，需要场景有环境贴图才看得出 */
  clearcoat?: number;
  clearcoatRoughness?: number;
  envMapIntensity?: number;
}): THREE.MeshPhysicalMaterial {
  const material = new THREE.MeshPhysicalMaterial({
    color: params.color,
    roughness: params.roughness ?? 0.35,
    metalness: params.metalness ?? 0.35,
    emissive: params.emissive ? new THREE.Color(params.emissive) : new THREE.Color('#000000'),
    emissiveIntensity: params.emissiveIntensity ?? 0,
    clearcoat: params.clearcoat ?? 0,
    clearcoatRoughness: params.clearcoatRoughness ?? 0.1,
    envMapIntensity: params.envMapIntensity ?? 1,
  });
  material.onBeforeCompile = shader => {
    shader.uniforms.uExplode = { value: 0 };
    shader.uniforms.uTime = { value: 0 };
    shader.uniforms.uStagger = { value: MOTION.explode.stagger };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${VERT_INSTANCED}`)
      .replace(
        '#include <begin_vertex>',
        `vec3 transformed = holoTreeInstance(aHome, aScatter, aDelay, aSeed.w) + position * (0.72 + aSeed.y * 0.56);`,
      );
    material.userData.shader = shader;
  };
  material.userData.uExplode = { value: 0 };
  material.userData.uTime = { value: 0 };
  return material;
}

/** 把 shader 里的统一变量同步到当前帧 */
export function syncMaterial(material: THREE.Material, explode: number, time: number): void {
  const shader = material.userData.shader as THREE.ShaderMaterial | undefined;
  if (shader?.uniforms) {
    shader.uniforms.uExplode.value = explode;
    shader.uniforms.uTime.value = time;
  }
  const own = material as THREE.ShaderMaterial;
  if (own.uniforms?.uExplode) {
    own.uniforms.uExplode.value = explode;
    own.uniforms.uTime.value = time;
  }
}
