import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { MOTION } from '../lib/motion';
import { Spring } from '../lib/random';
import { CARD_STYLES } from '../lib/decor';
import { photoUrl, type Photo } from '../lib/photos';
import { live, useScene } from '../lib/store';
import { placementOffset, useDecorHover } from './DecorDrag';
import type { Slot } from './useTreeLayout';

type Props = { slots: Slot[]; photos: Photo[] };

const focusTarget = new THREE.Vector3();

/**
 * 把弹簧进度映射成翻转进度。
 * 只在照片飞到镜头前的中段翻转，落地前转完，避免边飞边转看不清照片。
 */
function flipProgress(focus: number): number {
  const { lead, tail } = MOTION.flip;
  if (focus <= lead) return 0;
  if (focus >= tail) return 1;
  const t = (focus - lead) / (tail - lead);
  return t * t * (3 - 2 * t);
}
const forward = new THREE.Vector3();
const projected = new THREE.Vector3();
const placed = new THREE.Vector3();

/**
 * 照片相框：平时挂在树周轨道上，被选中时用弹簧拉到镜头前。
 * 每帧只改 position/scale，朝向交给 three 的 lookAt，这样射线拾取始终准确。
 */
export function PhotoFrames({ slots, photos }: Props) {
  const group = useRef<THREE.Group>(null);
  const focused = useScene(state => state.focusedPhoto);
  const setFocused = useScene(state => state.setFocusedPhoto);
  const framesOn = useScene(state => state.decor.framesOn);
  const cardStyle = useScene(state => state.decor.cardStyle);
  const cardScale = useScene(state => state.decor.cardScale);
  const placements = useScene(state => state.decor.placements);
  const hover = useDecorHover();
  const borderColor = CARD_STYLES[cardStyle].color;
  const springs = useMemo(() => slots.map(() => new Spring(0, MOTION.focus.stiffness, MOTION.focus.damping)), [slots]);
  const home = useMemo(() => slots.map(slot => new THREE.Vector3(...slot.home)), [slots]);
  const scatter = useMemo(() => slots.map(slot => new THREE.Vector3(...slot.scatter)), [slots]);
  const textures = usePhotoTextures(photos);

  useEffect(() => {
    if (hover.kind !== 'frame') return;
    const onMove = (event: PointerEvent) => {
      live.pointerX = event.clientX / window.innerWidth;
      live.pointerY = event.clientY / window.innerHeight;
    };
    window.addEventListener('pointermove', onMove);
    return () => window.removeEventListener('pointermove', onMove);
  }, [hover.kind]);

  useFrame((state, delta) => {
    const explode = state.scene.userData.explode ?? 0;
    const time = state.clock.elapsedTime;
    const camera = state.camera;
    const cursorX = live.handPresent ? live.cursorX * 2 - 1 : live.pointerX * 2 - 1;
    const cursorY = live.handPresent ? -(live.cursorY * 2 - 1) : -(live.pointerY * 2 - 1);
    let best = Infinity;
    let nearest: string | null = null;
    for (let i = 0; i < slots.length; i++) {
      const node = group.current?.children[i];
      if (!node) continue;
      const slot = slots[i];
      const photo = photos[i];
      springs[i].target = photo !== undefined && focused === photo.id ? 1 : 0;
      const focus = springs[i].step(delta);

      const start = slot.delay * MOTION.explode.stagger;
      const delayed = THREE.MathUtils.smoothstep(explode, start, start + (1 - MOTION.explode.stagger));
      node.position.lerpVectors(home[i], scatter[i], delayed);
      const offset = placementOffset('frame', i, placements);
      if (offset) {
        placed.set(offset[0], offset[1], offset[2]).multiplyScalar(1 - delayed);
        node.position.add(placed);
      }
      node.position.y += Math.sin(time * 0.6 + slot.phase) * 0.08;

      if (focus > 0.001) {
        camera.getWorldDirection(forward);
        focusTarget.copy(camera.position).addScaledVector(forward, MOTION.camera.focusDistance);
        node.position.lerp(focusTarget, focus);
      }
      node.scale.setScalar(cardScale * (1 + focus * 1.5));
      node.lookAt(camera.position);
      node.rotateZ(Math.sin(time * 0.4 + slot.phase) * 0.06 * (1 - focus));

      const flip = flipProgress(focus);
      if (flip > 0) {
        node.rotateY(flip * MOTION.flip.turns * Math.PI * 2);
        node.position.y += Math.sin(flip * Math.PI) * MOTION.flip.lift;
      }

      projected.copy(node.position).project(camera);
      const dx = projected.x - cursorX;
      const dy = projected.y - cursorY;
      const dist = dx * dx + dy * dy;
      if (dist < best && photo !== undefined && photo.id !== focused) {
        best = dist;
        nearest = photo.id;
      }
    }
    live.nearestPhotoId = nearest;
  });

  if (!framesOn || slots.length === 0) return null;

  return (
    <group ref={group}>
      {slots.map((_, i) => (
        <group key={i}>
          {cardStyle !== 'none' && (
            <mesh position={[0, 0, 0.012]} renderOrder={2}>
              <planeGeometry args={[0.44, 0.59]} />
              <meshBasicMaterial
                color={hover.kind === 'frame' && hover.index === i ? '#ffffff' : borderColor}
                toneMapped={false}
              />
            </mesh>
          )}
          <mesh
            position={[0, 0, 0.024]}
            renderOrder={3}
            onClick={event => {
              event.stopPropagation();
              const id = photos[i]?.id;
              if (id === undefined) return;
              setFocused(focused === id ? null : id);
            }}
          >
            <planeGeometry args={[0.4, 0.55]} />
            <meshBasicMaterial
              key={textures[i] ? textures[i].uuid : 'pending'}
              map={textures[i] ?? undefined}
              toneMapped={false}
              color={textures[i] ? '#ffffff' : '#1b2233'}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/**
 * 按 URL 加载并缓存照片纹理。
 *
 * 不用 useTexture：它按 URL 缓存且挂在 Suspense 上，上传新照片后组件不会重新挂载，
 * 新纹理永远不会加载，照片就一直显示成空白相框。
 *
 * 依赖用 URL 序列而不是 photos 数组引用，否则 store 每次给新数组都会触发
 * 重新加载并 dispose 掉正在用的纹理。
 */
function usePhotoTextures(photos: Photo[]): (THREE.Texture | null)[] {
  const urls = photos.map(photo => photoUrl(photo.url, import.meta.env.BASE_URL));
  const key = urls.join('\n');
  const [textures, setTextures] = useState<(THREE.Texture | null)[]>([]);

  useEffect(() => {
    let cancelled = false;
    const loader = new THREE.TextureLoader();
    const loaded: (THREE.Texture | null)[] = new Array(urls.length).fill(null);

    Promise.all(
      urls.map(
        (url, index) =>
          new Promise<void>(resolve => {
            loader.load(
              url,
              texture => {
                texture.colorSpace = THREE.SRGBColorSpace;
                loaded[index] = texture;
                resolve();
              },
              undefined,
              () => resolve(),
            );
          }),
      ),
    ).then(() => {
      if (cancelled) return;
      setTextures(previous => {
        for (const texture of previous) texture?.dispose();
        return loaded;
      });
    });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return textures;
}
