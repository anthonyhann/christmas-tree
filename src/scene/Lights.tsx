import { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { LIGHT_THEMES } from '../lib/decor';
import { useScene } from '../lib/store';
import { createLightMaterial, syncMaterial } from './treeMaterials';
import type { Slot } from './useTreeLayout';

type Props = { slots: Slot[] };

/** 螺旋灯串：暖金光点，Bloom 之后就是视频里那种“灯在发光”的感觉 */
export function Lights({ slots }: Props) {
  const lightsOn = useScene(state => state.decor.lightsOn);
  const lightTheme = useScene(state => state.decor.lightTheme);
  const lightCount = useScene(state => state.decor.lightCount);
  const active = useMemo(() => slots.slice(0, Math.floor(lightCount)), [slots, lightCount]);
  const count = active.length;
  const material = useMemo(() => createLightMaterial(1), []);
  const gl = useThree(state => state.gl);

  const geometry = useMemo(() => {
    const home = new Float32Array(count * 3);
    const scatter = new Float32Array(count * 3);
    const seed = new Float32Array(count * 4);
    const delay = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const slot = active[i];
      home.set(slot.home, i * 3);
      scatter.set(slot.scatter, i * 3);
      seed.set([(slot.phase * 0.159) % 1, (slot.scale - 0.75) / 0.5, (slot.delay * 5.1) % 1, slot.phase], i * 4);
      delay[i] = slot.delay;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(home, 3));
    geo.setAttribute('aScatter', new THREE.BufferAttribute(scatter, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
    geo.setAttribute('aDelay', new THREE.BufferAttribute(delay, 1));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 2.6, 0), 12);
    return geo;
  }, [active, count]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  useEffect(() => {
    material.uniforms.uColor.value.set(LIGHT_THEMES[lightTheme].a);
    material.uniforms.uColorB.value.set(LIGHT_THEMES[lightTheme].b);
  }, [lightTheme, material]);

  useFrame(state => {
    material.uniforms.uPixelRatio.value = gl.getPixelRatio();
    syncMaterial(material, state.scene.userData.explode ?? 0, state.clock.elapsedTime);
  });

  if (!lightsOn || count === 0) return null;
  return <points geometry={geometry} material={material} frustumCulled={false} />;
}
