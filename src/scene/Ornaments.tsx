import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { ORNAMENT_THEMES, type Placement } from '../lib/decor';
import { useScene } from '../lib/store';
import { createInstancedTreeMaterial, syncMaterial } from './treeMaterials';
import { applyPlacements, mergePlacement, useDecorDrag, type DragSnapshot } from './DecorDrag';
import type { Slot } from './useTreeLayout';

type Props = { slots: Slot[] };

/** 彩球：实例化球体，颜色写在实例属性里，一个 draw call */
export function Ornaments({ slots }: Props) {
  const ornamentsOn = useScene(state => state.decor.ornamentsOn);
  const ornamentTheme = useScene(state => state.decor.ornamentTheme);
  const ornamentCount = useScene(state => state.decor.ornamentCount);
  const placements = useScene(state => state.decor.placements);
  const dragState = useDecorDrag();
  const active = useMemo(() => slots.slice(0, Math.floor(ornamentCount)), [slots, ornamentCount]);
  const count = active.length;
  const palette = ORNAMENT_THEMES[ornamentTheme].colors;

  const material = useMemo(
    () =>
      createInstancedTreeMaterial({
        color: '#ffffff',
        roughness: 0.22,
        metalness: 0.74,
        clearcoat: 0.8,
        clearcoatRoughness: 0.13,
        envMapIntensity: 1.25,
      }),
    [],
  );

  const capMaterial = useMemo(
    () =>
      createInstancedTreeMaterial({
        color: '#f7bb64',
        roughness: 0.29,
        metalness: 0.79,
        envMapIntensity: 1.22,
      }),
    [],
  );

  const geometry = useMemo(() => {
    const home = new Float32Array(count * 3);
    const scatter = new Float32Array(count * 3);
    const seed = new Float32Array(count * 4);
    const delay = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const slot = active[i];
      home.set(slot.home, i * 3);
      scatter.set(slot.scatter, i * 3);
      seed.set([(slot.phase * 0.159) % 1, (slot.scale - 0.85) / 0.5, (slot.delay * 3.7) % 1, slot.phase], i * 4);
      delay[i] = slot.delay;
    }
    return buildBaubleGeometry(new THREE.SphereGeometry(0.115, 24, 18), home, scatter, seed, delay);
  }, [active, count]);

  const capGeometry = useMemo(() => {
    const home = new Float32Array(count * 3);
    const scatter = new Float32Array(count * 3);
    const seed = new Float32Array(count * 4);
    const delay = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const slot = active[i];
      home.set(slot.home, i * 3);
      scatter.set(slot.scatter, i * 3);
      seed.set([(slot.phase * 0.159) % 1, (slot.scale - 0.85) / 0.5, (slot.delay * 3.7) % 1, slot.phase], i * 4);
      delay[i] = slot.delay;
    }
    return buildBaubleGeometry(new THREE.CylinderGeometry(0.03, 0.042, 0.04, 12), home, scatter, seed, delay);
  }, [active, count]);

  useEffect(
    () => () => {
      geometry.dispose();
      capGeometry.dispose();
    },
    [geometry, capGeometry],
  );

  useEffect(() => {
    const applied = applyPlacements('ornament', count, flatHomes(active, count), placementsWithDrag(placements, dragState));
    for (const target of [geometry, capGeometry]) {
      const attribute = target.getAttribute('aHome') as THREE.InstancedBufferAttribute;
      attribute.array.set(applied);
      attribute.needsUpdate = true;
    }
  }, [active, count, dragState, geometry, capGeometry, placements]);

  const colors = useMemo(() => {
    const array = new Float32Array(count * 3);
    const color = new THREE.Color();
    for (let index = 0; index < count; index += 1) {
      color.set(palette[index % palette.length]).toArray(array, index * 3);
    }
    return array;
  }, [count, palette]);

  useFrame(state => {
    const explode = state.scene.userData.explode ?? 0;
    const time = state.clock.elapsedTime;
    syncMaterial(material, explode, time);
    syncMaterial(capMaterial, explode, time);
  });

  if (!ornamentsOn || count === 0) return null;
  return (
    <group>
      <instancedMesh key={`ball-${count}`} args={[geometry, material, count]} frustumCulled={false}>
        <instancedBufferAttribute attach="instanceColor" args={[colors, 3]} />
      </instancedMesh>
      <instancedMesh key={`cap-${count}`} args={[capGeometry, capMaterial, count]} frustumCulled={false} />
    </group>
  );
}

/** 给实例化几何挂上 home / scatter / seed / delay 四组实例属性 */
function buildBaubleGeometry(
  base: THREE.BufferGeometry,
  home: Float32Array,
  scatter: Float32Array,
  seed: Float32Array,
  delay: Float32Array,
): THREE.BufferGeometry {
  base.setAttribute('aHome', new THREE.InstancedBufferAttribute(home, 3));
  base.setAttribute('aScatter', new THREE.InstancedBufferAttribute(scatter, 3));
  base.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 4));
  base.setAttribute('aDelay', new THREE.InstancedBufferAttribute(delay, 1));
  base.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 2.6, 0), 12);
  return base;
}

/** 把槽位的 home 位置拍平成 applyPlacements 需要的数组 */
function flatHomes(slots: Slot[], count: number): Float32Array {
  const flat = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) flat.set(slots[i].home, i * 3);
  return flat;
}

/** 拖动中的那一条盖掉已保存的同键记录 */
function placementsWithDrag(placements: readonly Placement[], dragState: DragSnapshot): readonly Placement[] {
  if (dragState.kind !== 'ornament') return placements;
  const next: Placement = {
    kind: 'ornament',
    index: dragState.index,
    dx: dragState.offset[0],
    dy: dragState.offset[1],
    dz: dragState.offset[2],
  };
  return mergePlacement(placements, next);
}
