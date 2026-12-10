import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { MOTION, QUALITY, type Quality } from '../lib/motion';
import { createNeedleMaterial, syncMaterial } from './treeMaterials';
import { useScene } from '../lib/store';
import type { Slot } from './useTreeLayout';

type Props = { slots: Slot[]; quality: Quality };

/** 针叶粒子：整棵树的主体，9000 个点由一个 draw call 画完 */
export function Needles({ slots, quality }: Props) {
  const material = useMemo(() => createNeedleMaterial(1), []);
  const gl = useThree(state => state.gl);

  const treeBody = useScene(state => state.decor.treeBody);
  const density = treeBody === 'solid' ? 0.22 : 1;

  const geometry = useMemo(() => {
    const count = Math.floor(slots.length * QUALITY[quality].needleScale * density);
    const home = new Float32Array(count * 3);
    const scatter = new Float32Array(count * 3);
    const seed = new Float32Array(count * 4);
    const delay = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const slot = slots[i];
      home.set(slot.home, i * 3);
      scatter.set(slot.scatter, i * 3);
      seed.set([(slot.phase * 0.159) % 1, (slot.scale - 0.7) / 0.6, (slot.delay * 7.3) % 1, slot.phase], i * 4);
      delay[i] = slot.delay;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(home, 3));
    geo.setAttribute('aScatter', new THREE.BufferAttribute(scatter, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
    geo.setAttribute('aDelay', new THREE.BufferAttribute(delay, 1));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 2.6, 0), 12);
    return geo;
  }, [slots, quality, density]);

  const uniformsRef = useRef(material);
  useFrame((state, delta) => {
    const m = uniformsRef.current;
    m.uniforms.uPixelRatio.value = gl.getPixelRatio();
    syncMaterial(m, state.scene.userData.explode ?? 0, state.clock.elapsedTime);
    void delta;
  });

  return <points geometry={geometry} material={material} frustumCulled={false} />;
}

export const NEEDLE_COUNT = MOTION.tree.needleCount;
