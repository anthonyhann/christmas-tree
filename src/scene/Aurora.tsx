import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PALETTE } from '../lib/motion';
import { SCENE_THEMES } from '../lib/decor';
import { useScene } from '../lib/store';

const VERT = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FRAG = /* glsl */ `
  uniform float uTime;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform float uOpacity;
  varying vec3 vDir;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p *= 2.02;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 dir = normalize(vDir);
    float azimuth = atan(dir.x, -dir.z);
    float elev = dir.y;

    float wave = fbm(vec2(azimuth * 1.1 + uTime * 0.015, uTime * 0.008));
    float ribbon = 0.17 + 0.05 * sin(azimuth * 2.2 + wave * 2.6 + uTime * 0.04);
    float band = exp(-pow((elev - ribbon) * 22.0, 2.0));

    float curtain = noise(vec2(azimuth * 34.0 + wave * 9.0, uTime * 0.12));
    float rays = pow(curtain, 1.6);
    float column = exp(-pow((elev - ribbon - 0.03) * 12.0, 2.0)) * rays * (1.0 - smoothstep(ribbon + 0.05, ribbon + 0.22, elev));

    float veil = fbm(vec2(azimuth * 3.0 - uTime * 0.01, elev * 7.0 + wave * 2.0));
    float alpha = band * 0.5 + column * 0.65 * (0.35 + 0.65 * veil);
    alpha *= smoothstep(0.02, 0.1, elev);

    vec3 color = mix(uColorA, uColorB, clamp((elev - ribbon) * 9.0 + 0.05 + wave * 0.2, 0.0, 1.0));
    gl_FragColor = vec4(color * (0.55 + 0.9 * rays), clamp(alpha, 0.0, 1.0) * uOpacity);
  }
`;

/** 极光穹顶：一条低空亮带 + 向上发散的竖向光柱帘幕 */
export function Aurora() {
  const theme = useScene(state => state.decor.theme);
  const intensity = useScene(state => state.decor.aurora);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uColorA: { value: new THREE.Color(PALETTE.aurora) },
          uColorB: { value: new THREE.Color(PALETTE.auroraAlt) },
          uOpacity: { value: 0.7 },
        },
        vertexShader: VERT,
        fragmentShader: FRAG,
        transparent: true,
        depthWrite: false,
        depthTest: false,
        blending: THREE.AdditiveBlending,
        side: THREE.BackSide,
        fog: false,
      }),
    [],
  );

  useEffect(() => {
    material.uniforms.uColorA.value.set(SCENE_THEMES[theme].auroraA);
    material.uniforms.uColorB.value.set(SCENE_THEMES[theme].auroraB);
    material.uniforms.uOpacity.value = 0.7 * intensity;
  }, [intensity, material, theme]);

  useFrame(state => {
    material.uniforms.uTime.value = state.clock.elapsedTime;
  });

  return (
    <mesh material={material} renderOrder={-20} frustumCulled={false}>
      <sphereGeometry args={[70, 48, 32]} />
    </mesh>
  );
}
