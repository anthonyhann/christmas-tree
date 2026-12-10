import { useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { mulberry32 } from '../lib/random';
import { PALETTE } from '../lib/motion';

/** 星星数：参考站用 1000 颗，尺寸按 rand^4 分布 —— 少数大星、多数小星 */
const STAR_COUNT = 1000;

const SNOW_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uSize;
  uniform float uPixelRatio;
  attribute float aSeed;
  varying float vSeed;
  void main() {
    vSeed = aSeed;
    vec3 pos = position;
    pos.y = mod(position.y - uTime * (0.25 + aSeed * 0.5), 26.0) - 4.0;
    pos.x += sin(uTime * 0.4 + aSeed * 30.0) * 0.35;
    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * uPixelRatio * (0.5 + aSeed) * (8.0 / max(1.0, -mv.z));
  }
`;

const SNOW_FRAG = /* glsl */ `
  uniform vec3 uColor;
  varying float vSeed;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    float alpha = pow(1.0 - d * 2.0, 1.6) * (0.35 + 0.65 * vSeed);
    gl_FragColor = vec4(uColor, alpha);
  }
`;

const STAR_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  attribute float aSeed;
  attribute float aSize;
  varying float vSeed;
  varying float vTwinkle;
  void main() {
    vSeed = aSeed;
    float speed = 0.6 + aSeed * 2.4;
    vTwinkle = 0.62 + 0.38 * sin(uTime * speed + aSeed * 40.0);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = aSize * uPixelRatio * (8.0 / max(1.0, -mv.z));
  }
`;

const STAR_FRAG = /* glsl */ `
  uniform vec3 uColor;
  varying float vSeed;
  varying float vTwinkle;
  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float r = length(uv);
    if (r > 0.5) discard;
    float core = smoothstep(0.5, 0.0, r);
    float glow = pow(core, 2.4);
    float cross = max(0.0, 1.0 - abs(uv.x) * 16.0) * max(0.0, 1.0 - abs(uv.y) * 2.4)
                + max(0.0, 1.0 - abs(uv.y) * 16.0) * max(0.0, 1.0 - abs(uv.x) * 2.4);
    float alpha = (glow + cross * 0.35 * step(0.9, vSeed)) * vTwinkle;
    gl_FragColor = vec4(uColor, alpha);
  }
`;

/** 星空 + 飘雪：星点有大小分层和逐颗闪烁，雪点下落 */
export function Sky({ snowCount }: { snowCount: number }) {
  const gl = useThree(state => state.gl);

  const starGeometry = useMemo(() => {
    const rand = mulberry32(777);
    const positions = new Float32Array(STAR_COUNT * 3);
    const seeds = new Float32Array(STAR_COUNT);
    const sizes = new Float32Array(STAR_COUNT);
    for (let i = 0; i < STAR_COUNT; i++) {
      const angle = rand() * Math.PI * 2;
      const radius = 30 + rand() * 30;
      positions.set([Math.cos(angle) * radius, rand() * 34 - 4, Math.sin(angle) * radius - 20], i * 3);
      seeds[i] = rand();
      sizes[i] = 0.85 + Math.pow(rand(), 4) * 4.3;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    return geo;
  }, []);

  const snowGeometry = useMemo(() => {
    const rand = mulberry32(4242);
    const positions = new Float32Array(snowCount * 3);
    const seeds = new Float32Array(snowCount);
    for (let i = 0; i < snowCount; i++) {
      positions.set([(rand() - 0.5) * 26, rand() * 26, (rand() - 0.5) * 26], i * 3);
      seeds[i] = rand();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
    return geo;
  }, [snowCount]);

  const starMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uPixelRatio: { value: 1 },
          uColor: { value: new THREE.Color('#dfefff') },
        },
        vertexShader: STAR_VERT,
        fragmentShader: STAR_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      }),
    [],
  );

  const snowMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uSize: { value: 15 },
          uPixelRatio: { value: 1 },
          uColor: { value: new THREE.Color(PALETTE.snow) },
        },
        vertexShader: SNOW_VERT,
        fragmentShader: SNOW_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      }),
    [],
  );

  useFrame(state => {
    const ratio = gl.getPixelRatio();
    const time = state.clock.elapsedTime;
    starMaterial.uniforms.uPixelRatio.value = ratio;
    starMaterial.uniforms.uTime.value = time;
    snowMaterial.uniforms.uPixelRatio.value = ratio;
    snowMaterial.uniforms.uTime.value = time;
  });

  return (
    <group>
      <points geometry={starGeometry} material={starMaterial} frustumCulled={false} />
      {snowCount > 0 && <points geometry={snowGeometry} material={snowMaterial} frustumCulled={false} />}
    </group>
  );
}
