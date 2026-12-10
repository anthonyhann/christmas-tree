import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PALETTE } from '../lib/motion';

/** 月亮相对相机的方位：偏右上、偏远，固定在画面里而不随相机旋转漂移 */
const AZIMUTH = 0.62;
const ELEVATION = 0.42;
const DISTANCE = 60;

const offset = new THREE.Vector3();

/**
 * 月亮：跟随相机方位固定在右上角。
 *
 * 相机由 OrbitControls 自动旋转时，固定在世界坐标里的月亮会转到画面左侧甚至被标题挡住。
 * 这里每帧按相机的朝向重新摆放，所以它始终待在同一个构图位置。
 */
export function Moon() {
  const ref = useRef<THREE.Mesh>(null);

  useFrame(({ camera }) => {
    const mesh = ref.current;
    if (!mesh) return;
    const azimuth = Math.atan2(camera.position.x, camera.position.z) + AZIMUTH;
    offset.set(
      Math.sin(azimuth) * Math.cos(ELEVATION),
      Math.sin(ELEVATION),
      Math.cos(azimuth) * Math.cos(ELEVATION),
    );
    mesh.position.copy(camera.position).addScaledVector(offset, DISTANCE);
  });

  return (
    <mesh ref={ref} renderOrder={-15}>
      <sphereGeometry args={[1.5, 32, 24]} />
      <meshBasicMaterial color={PALETTE.moon} fog={false} />
    </mesh>
  );
}
