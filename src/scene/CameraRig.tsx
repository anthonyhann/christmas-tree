import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';
import { MOTION } from '../lib/motion';
import { Spring } from '../lib/random';
import { live, useScene } from '../lib/store';

/**
 * 相机：鼠标/触摸拖动由 OrbitControls 负责，
 * 这里的帧循环只做三件事：呼吸感漂移、竖屏自适应距离、手势位置的轻微跟随。
 */
export function CameraRig() {
  const controls = useRef<OrbitControlsImpl>(null);
  const camera = useThree(state => state.camera);
  const size = useThree(state => state.size);
  const focused = useScene(state => state.focusedPhoto);
  const followX = useRef(new Spring(0, 14, 10));
  const followY = useRef(new Spring(0, 14, 10));

  useEffect(() => {
    const portrait = size.width < size.height;
    const distance = portrait ? 15.5 : 13.4;
    camera.position.set(0, portrait ? 3.6 : 3.2, distance);
    camera.updateProjectionMatrix();
    controls.current?.update();
  }, [camera, size.width, size.height]);

  useFrame((state, delta) => {
    const instance = controls.current;
    if (!instance) return;
    const time = state.clock.elapsedTime;
    followX.current.target = live.handPresent ? (live.handX - 0.5) * 1.1 : (live.pointerX - 0.5) * 0.5;
    followY.current.target = live.handPresent ? (0.5 - live.handY) * 0.6 : (0.5 - live.pointerY) * 0.3;
    const dx = followX.current.step(delta);
    const dy = followY.current.step(delta);
    const breath = Math.sin(time * 0.42) * MOTION.camera.idleBreath;
    instance.target.set(dx * 0.6, 2.4 + dy * 0.5 + breath, 0);
    if (!focused) instance.update();
  });

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enablePan={false}
      enableDamping
      dampingFactor={0.07}
      minDistance={8}
      maxDistance={20}
      minPolarAngle={Math.PI * 0.28}
      maxPolarAngle={Math.PI * 0.56}
      autoRotate
      autoRotateSpeed={MOTION.camera.idleOrbit * 20}
    />
  );
}

export const CAMERA_TARGET = new THREE.Vector3(0, 2.4, 0);
