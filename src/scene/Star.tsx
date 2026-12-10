import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useScene } from '../lib/store';

type Props = { position: [number, number, number] };

const WARM = '#ffc46b';
const ICY = '#cfe6ff';

/** 五角星：ExtrudeGeometry 做出参考图那种大而亮、有厚度的星顶 */
export function Star({ position }: Props) {
  const starStyle = useScene(state => state.decor.starStyle);
  const ref = useRef<THREE.Group>(null);

  useFrame(state => {
    const group = ref.current;
    if (!group) return;
    const t = state.clock.elapsedTime;
    group.rotation.y = t * 0.4;
    group.scale.setScalar(1 + Math.sin(t * 2.2) * 0.04);
  });

  if (starStyle === 'none') return null;

  return (
    <group ref={ref} position={position}>
      {starStyle === 'classic' && <ClassicStar />}
      {starStyle === 'crystal' && <CrystalStar />}
      {starStyle === 'bell' && <BellStar />}
    </group>
  );
}

/** 五角星：挤出截面 + 暖金自发光 */
function ClassicStar() {
  const geometry = useMemoStarGeometry();
  return (
    <>
      <mesh geometry={geometry}>
        <meshStandardMaterial color={WARM} emissive={WARM} emissiveIntensity={0.9} roughness={0.25} metalness={0.3} />
      </mesh>
      <pointLight color={WARM} intensity={10} distance={9} decay={2} />
    </>
  );
}

/** 冰晶：拉长的八面体，冷白自发光 */
function CrystalStar() {
  const geometry = useMemoCrystalGeometry();
  return (
    <>
      <mesh geometry={geometry}>
        <meshStandardMaterial
          color={ICY}
          emissive={ICY}
          emissiveIntensity={0.85}
          roughness={0.12}
          metalness={0.55}
          flatShading
        />
      </mesh>
      <pointLight color={ICY} intensity={10} distance={9} decay={2} />
    </>
  );
}

/** 铃铛：车削出的钟形轮廓 + 顶部挂环，暖金自发光 */
function BellStar() {
  const geometry = useMemoBellGeometry();
  return (
    <>
      <mesh geometry={geometry} position={[0, -0.03, 0]}>
        <meshStandardMaterial color={WARM} emissive={WARM} emissiveIntensity={0.75} roughness={0.3} metalness={0.75} />
      </mesh>
      <mesh position={[0, 0.24, 0]}>
        <torusGeometry args={[0.05, 0.016, 10, 20]} />
        <meshStandardMaterial color={WARM} emissive={WARM} emissiveIntensity={0.75} roughness={0.3} metalness={0.75} />
      </mesh>
      <mesh position={[0, -0.27, 0]}>
        <sphereGeometry args={[0.05, 16, 12]} />
        <meshStandardMaterial color={WARM} emissive={WARM} emissiveIntensity={0.95} roughness={0.25} metalness={0.6} />
      </mesh>
      <pointLight color={WARM} intensity={10} distance={9} decay={2} />
    </>
  );
}


/** 五角星截面：外径 0.34、内径 0.145，挤出 0.09 并居中 */
function useMemoStarGeometry(): THREE.ExtrudeGeometry {
  return useMemo(() => {
    const shape = new THREE.Shape();
    const points = 5;
    const outer = 0.34;
    const inner = 0.145;
    for (let i = 0; i < points * 2; i += 1) {
      const radius = i % 2 === 0 ? outer : inner;
      const angle = (i / (points * 2)) * Math.PI * 2 + Math.PI / 2;
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius;
      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.09, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 });
    geo.center();
    return geo;
  }, []);
}

/** 八面体：半径 0.26，沿 Y 拉长到 1.35 倍 */
function useMemoCrystalGeometry(): THREE.OctahedronGeometry {
  return useMemo(() => {
    const geo = new THREE.OctahedronGeometry(0.26, 0);
    geo.scale(1, 1.35, 1);
    return geo;
  }, []);
}

/** 铃铛轮廓：顶部收窄、腰部鼓出、底部外翻成喇叭口 */
function useMemoBellGeometry(): THREE.LatheGeometry {
  return useMemo(() => {
    const profile: [number, number][] = [
      [0.0, 0.22],
      [0.05, 0.21],
      [0.1, 0.16],
      [0.14, 0.06],
      [0.16, -0.06],
      [0.19, -0.15],
      [0.25, -0.21],
      [0.23, -0.23],
      [0.0, -0.23],
    ];
    const points = profile.map(([x, y]) => new THREE.Vector2(x, y));
    return new THREE.LatheGeometry(points, 28);
  }, []);
}
