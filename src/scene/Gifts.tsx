import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PALETTE } from '../lib/motion';
import type { Placement } from '../lib/decor';
import { useScene } from '../lib/store';
import { createInstancedTreeMaterial, syncMaterial } from './treeMaterials';
import { applyPlacements, mergePlacement, useDecorDrag, type DragSnapshot } from './DecorDrag';
import type { Slot } from './useTreeLayout';

type Props = { slots: Slot[] };

const BOX_COLORS = [PALETTE.giftRed, PALETTE.giftCream, PALETTE.giftRed, PALETTE.giftGold, PALETTE.giftCream, PALETTE.giftRed];
const RIBBON = PALETTE.giftGold;

/** 礼盒：盒体 + 丝带两个实例化网格，散开时一起飞出去 */
export function Gifts({ slots }: Props) {
  const giftsOn = useScene(state => state.decor.giftsOn);
  const giftCount = useScene(state => state.decor.giftCount);
  const placements = useScene(state => state.decor.placements);
  const dragState = useDecorDrag();
  const active = useMemo(() => slots.slice(0, Math.floor(giftCount)), [slots, giftCount]);
  const count = active.length;

  const boxMaterial = useMemo(
    () =>
      createInstancedTreeMaterial({
        color: '#ffffff',
        roughness: 0.48,
        metalness: 0.37,
        envMapIntensity: 0.95,
      }),
    [],
  );
  const ribbonMaterial = useMemo(
    () =>
      createInstancedTreeMaterial({
        color: RIBBON,
        roughness: 0.34,
        metalness: 0.52,
        envMapIntensity: 1.15,
      }),
    [],
  );

  const { boxGeo, ribbonAGeo, ribbonBGeo, bowGeo } = useMemo(() => {
    const build = (base: THREE.BufferGeometry) => {
      const home = new Float32Array(count * 3);
      const scatter = new Float32Array(count * 3);
      const seed = new Float32Array(count * 4);
      const delay = new Float32Array(count);
      for (let i = 0; i < count; i++) {
        const slot = active[i];
        home.set(slot.home, i * 3);
        scatter.set(slot.scatter, i * 3);
        seed.set([(slot.phase * 0.159) % 1, (slot.scale - 0.85) / 0.4, (slot.delay * 4.9) % 1, slot.phase], i * 4);
        delay[i] = slot.delay;
      }
      base.setAttribute('aHome', new THREE.InstancedBufferAttribute(home, 3));
      base.setAttribute('aScatter', new THREE.InstancedBufferAttribute(scatter, 3));
      base.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 4));
      base.setAttribute('aDelay', new THREE.InstancedBufferAttribute(delay, 1));
      base.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 2.6, 0), 12);
      return base;
    };
    const box = build(new THREE.BoxGeometry(0.44, 0.34, 0.44));
    const ribbonA = build(new THREE.BoxGeometry(0.455, 0.345, 0.085));
    const ribbonB = build(new THREE.BoxGeometry(0.085, 0.345, 0.455));
    const bow = build(new THREE.TorusGeometry(0.075, 0.024, 8, 16));
    bow.rotateX(Math.PI * 0.44);
    bow.translate(0, 0.2, 0);
    return { boxGeo: box, ribbonAGeo: ribbonA, ribbonBGeo: ribbonB, bowGeo: bow };
  }, [active, count]);

  useEffect(
    () => () => {
      boxGeo.dispose();
      ribbonAGeo.dispose();
      ribbonBGeo.dispose();
      bowGeo.dispose();
    },
    [boxGeo, ribbonAGeo, ribbonBGeo, bowGeo],
  );

  useEffect(() => {
    const homes = applyPlacements('gift', count, flatHomes(active, count), placementsWithDrag(placements, dragState));
    for (const geo of [boxGeo, ribbonAGeo, ribbonBGeo, bowGeo]) {
      const attribute = geo.getAttribute('aHome') as THREE.InstancedBufferAttribute;
      attribute.array.set(homes);
      attribute.needsUpdate = true;
    }
  }, [active, boxGeo, bowGeo, count, dragState, placements, ribbonAGeo, ribbonBGeo]);

  const colors = useMemo(() => {
    const array = new Float32Array(count * 3);
    const color = new THREE.Color();
    for (let index = 0; index < count; index += 1) {
      color.set(BOX_COLORS[index % BOX_COLORS.length]).toArray(array, index * 3);
    }
    return array;
  }, [count]);

  useFrame(state => {
    const explode = state.scene.userData.explode ?? 0;
    const time = state.clock.elapsedTime;
    syncMaterial(boxMaterial, explode, time);
    syncMaterial(ribbonMaterial, explode, time);
  });

  if (!giftsOn || count === 0) return null;

  return (
    <group>
      <instancedMesh key={`box-${count}`} args={[boxGeo, boxMaterial, count]} frustumCulled={false}>
        <instancedBufferAttribute attach="instanceColor" args={[colors, 3]} />
      </instancedMesh>
      <instancedMesh key={`ribbonA-${count}`} args={[ribbonAGeo, ribbonMaterial, count]} frustumCulled={false} />
      <instancedMesh key={`ribbonB-${count}`} args={[ribbonBGeo, ribbonMaterial, count]} frustumCulled={false} />
      <instancedMesh key={`bow-${count}`} args={[bowGeo, ribbonMaterial, count]} frustumCulled={false} />
    </group>
  );
}

/** 把槽位的 home 位置拍平成 applyPlacements 需要的数组 */
function flatHomes(slots: Slot[], count: number): Float32Array {
  const flat = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) flat.set(slots[i].home, i * 3);
  return flat;
}

/** 拖动中的那一条盖掉已保存的同键记录 */
function placementsWithDrag(placements: readonly Placement[], dragState: DragSnapshot): readonly Placement[] {
  if (dragState.kind !== 'gift') return placements;
  const next: Placement = {
    kind: 'gift',
    index: dragState.index,
    dx: dragState.offset[0],
    dy: dragState.offset[1],
    dz: dragState.offset[2],
  };
  return mergePlacement(placements, next);
}
