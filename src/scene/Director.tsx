import { useFrame, useThree } from '@react-three/fiber';
import { MOTION } from '../lib/motion';
import { Spring } from '../lib/random';
import { live, useScene } from '../lib/store';

const spring = new Spring(0, MOTION.explode.stiffness, MOTION.explode.damping, MOTION.explode.mass);
let lastTarget = -1;

/**
 * 导演：把手势/鼠标给出的“散开意图”变成带重量的运动。
 * 目标值不直接改材质，而是让弹簧去追，所以永远不会出现生硬的开关感。
 */
export function Director() {
  const scene = useThree(state => state.scene);
  const setExplode = useScene(state => state.setExplode);

  useFrame((_, delta) => {
    if (live.explodeTarget !== lastTarget) {
      const opening = live.explodeTarget > spring.value;
      const config = opening ? MOTION.explode : MOTION.gather;
      spring.stiffness = config.stiffness;
      spring.damping = config.damping;
      spring.mass = config.mass;
      spring.target = live.explodeTarget;
      lastTarget = live.explodeTarget;
    }
    const value = spring.step(delta);
    live.explode = value;
    scene.userData.explode = value;
    const exploded = value > 0.5;
    if (exploded !== useScene.getState().exploded || Math.abs(value - useScene.getState().explode) > 0.01) {
      setExplode(value, exploded);
    }
  });

  return null;
}
