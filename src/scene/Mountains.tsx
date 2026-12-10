import { useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { mulberry32, range } from '../lib/random';
import { PALETTE } from '../lib/motion';

const SNOW_VERT = /* glsl */ `
  varying vec2 vPos;
  void main() {
    vPos = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SNOW_FRAG = /* glsl */ `
  uniform vec3 uSnow;
  uniform vec3 uShadow;
  uniform vec3 uGlow;
  uniform float uTime;
  varying vec2 vPos;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }

  void main() {
    float dist = length(vPos);
    float grain = noise(vPos * 9.0) * 0.6 + noise(vPos * 31.0) * 0.4;
    float sparkle = step(0.985, hash(floor(vPos * 42.0) + floor(uTime * 1.5)));
    vec3 base = mix(uShadow, uSnow, 0.04 + 0.06 * grain);
    base += uSnow * sparkle * 0.22;
    float glow = exp(-dist * dist / 22.0);
    base = mix(base, uGlow, glow * (0.62 + 0.3 * grain));
    float fade = 1.0 - smoothstep(26.0, 58.0, dist);
    gl_FragColor = vec4(base, fade);
  }
`;

/** 雪山、雪地与远处松林：给极光一个落脚的地平线，给树一圈暖光 */
export function Mountains() {
  const snowMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uSnow: { value: new THREE.Color(PALETTE.snow) },
          uShadow: { value: new THREE.Color('#03060c') },
          uGlow: { value: new THREE.Color('#a06a30') },
          uTime: { value: 0 },
        },
        vertexShader: SNOW_VERT,
        fragmentShader: SNOW_FRAG,
        transparent: true,
        depthWrite: false,
        fog: false,
      }),
    [],
  );

  const peaks = useMemo(() => {
    const rand = mulberry32(31);
    return Array.from({ length: 15 }, (_, i) => {
      const spread = i - 7;
      const far = i % 2 === 0;
      return {
        x: spread * 7.4 + range(rand, -1.6, 1.6),
        z: far ? range(rand, -52, -44) : range(rand, -38, -31),
        height: far ? range(rand, 7, 11) : range(rand, 4.2, 7),
        radius: far ? range(rand, 6.5, 9.5) : range(rand, 4.6, 7),
        rotate: rand() * Math.PI,
        color: far ? '#16233a' : '#223650',
      };
    });
  }, []);

  const trees = useMemo(() => {
    const rand = mulberry32(99);
    return Array.from({ length: 70 }, () => {
      const x = range(rand, -30, 30);
      return {
        x,
        z: range(rand, -24, -15),
        height: range(rand, 1.0, 2.2),
        radius: range(rand, 0.3, 0.55),
      };
    }).filter(tree => Math.abs(tree.x) > 4.2);
  }, []);

  useFrame(state => {
    snowMaterial.uniforms.uTime.value = state.clock.elapsedTime;
  });

  return (
    <group>
      {peaks.map((peak, i) => (
        <mesh key={i} position={[peak.x, peak.height / 2 - 1.4, peak.z]} rotation={[0, peak.rotate, 0]}>
          <coneGeometry args={[peak.radius, peak.height, 6, 1]} />
          <meshStandardMaterial color={peak.color} roughness={0.92} metalness={0.02} flatShading fog={false} />
        </mesh>
      ))}
      {trees.map((tree, i) => (
        <mesh key={i} position={[tree.x, tree.height / 2 - 0.2, tree.z]}>
          <coneGeometry args={[tree.radius, tree.height, 6, 1]} />
          <meshStandardMaterial color="#07131f" roughness={1} flatShading fog={false} />
        </mesh>
      ))}
      <mesh rotation={[-Math.PI / 2, 0, 0]} material={snowMaterial} renderOrder={-5}>
        <circleGeometry args={[60, 64]} />
      </mesh>
    </group>
  );
}
