import { useEffect, useSyncExternalStore } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { DECOR_LIMITS, type DecorConfig, type Placement } from '../lib/decor';
import { live, useScene } from '../lib/store';

/** 可以被拖动的装饰类型 */
export type DecorKind = Placement['kind'];

/** 装饰的默认位置：扁平数组，依次是 x/y/z，长度是 3 的倍数 */
export type HomePositions = ArrayLike<number>;

/** 某个装饰相对默认位置的偏移 */
export type PlacementOffset = [number, number, number];

/** 拖动结果最多保留这么多条，超出后丢弃最旧的 */
export const MAX_PLACEMENTS = 120;

/** 一组可拖动装饰的默认位置，按索引顺序排列 */
export type DecorTargets = { kind: DecorKind; homes: readonly [number, number, number][] };

/** 拾取半径：比模型略大，方便点中 */
const PICK_RADIUS: Record<DecorKind, number> = { ornament: 0.2, gift: 0.32, frame: 0.36 };

/**
 * 把偏移夹到允许范围内。
 *
 * @param value - 原始偏移
 * @returns 夹紧后的偏移
 */
export function clampOffset(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const max = DECOR_LIMITS.placement.maxOffset;
  return Math.min(max, Math.max(-max, value));
}

/**
 * 把摆放偏移叠加到默认位置上，得到每个装饰真正渲染的位置。
 *
 * 纯函数，不依赖 WebGL：实例化网格直接用它生成 aHome 属性，测试也直接验证它。
 * 只会修改 kind 匹配且索引落在 count 内的条目，其余保持原样。
 *
 * @param kind - 装饰类型
 * @param count - 装饰数量
 * @param homes - 默认位置，扁平数组，长度至少是 count * 3
 * @param placements - 已保存的摆放
 * @returns 长度 count * 3 的新数组
 */
export function applyPlacements(
  kind: DecorKind,
  count: number,
  homes: HomePositions,
  placements: readonly Placement[],
): Float32Array {
  const requested = Number.isFinite(count) ? Math.floor(count) : 0;
  const total = Math.max(0, Math.min(requested, Math.floor(homes.length / 3)));
  const out = new Float32Array(total * 3);
  for (let i = 0; i < total * 3; i += 1) out[i] = homes[i];
  for (const placement of placements) {
    if (placement.kind !== kind) continue;
    const index = Math.floor(placement.index);
    if (!Number.isFinite(index) || index < 0 || index >= total) continue;
    const base = index * 3;
    out[base] += clampOffset(placement.dx);
    out[base + 1] += clampOffset(placement.dy);
    out[base + 2] += clampOffset(placement.dz);
  }
  return out;
}

/**
 * 合并一次拖动结果：同 kind + index 的旧记录会被覆盖。
 *
 * @param placements - 现有摆放
 * @param next - 这次拖出来的摆放
 * @returns 合并后的摆放，最多保留 MAX_PLACEMENTS 条
 */
export function mergePlacement(placements: readonly Placement[], next: Placement): Placement[] {
  const merged = placements.filter(item => !(item.kind === next.kind && item.index === next.index));
  merged.push(next);
  return merged.length > MAX_PLACEMENTS ? merged.slice(merged.length - MAX_PLACEMENTS) : merged;
}

/**
 * 找出某个装饰当前的偏移：优先取正在拖动的那一份，其次取已保存的摆放。
 *
 * @param kind - 装饰类型
 * @param index - 该类型下的索引
 * @param placements - 已保存的摆放
 * @returns 偏移三元组，没有则为 null
 */
export function placementOffset(
  kind: DecorKind,
  index: number,
  placements: readonly Placement[],
): PlacementOffset | null {
  if (drag.kind === kind && drag.index === index) return [drag.offset[0], drag.offset[1], drag.offset[2]];
  for (const placement of placements) {
    if (placement.kind !== kind || placement.index !== index) continue;
    return [clampOffset(placement.dx), clampOffset(placement.dy), clampOffset(placement.dz)];
  }
  return null;
}

/** 正在拖动的那个装饰；没有拖动时 kind 为 null */
const drag = {
  kind: null as DecorKind | null,
  index: -1,
  home: [0, 0, 0] as PlacementOffset,
  offset: [0, 0, 0] as PlacementOffset,
};

/** 正在拖动的装饰快照：kind 为 null 表示没有拖动 */
export type DragSnapshot = { kind: DecorKind | null; index: number; offset: PlacementOffset };

let snapshot: DragSnapshot = { kind: null, index: -1, offset: [0, 0, 0] };
const listeners = new Set<() => void>();

function subscribeDrag(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getDragSnapshot(): DragSnapshot {
  return snapshot;
}

function publishDrag(): void {
  snapshot = { kind: drag.kind, index: drag.index, offset: [drag.offset[0], drag.offset[1], drag.offset[2]] };
  for (const listener of listeners) listener();
}

/**
 * 订阅“正在拖动的装饰”，被拖动的那一类装饰据此重渲染。
 *
 * @returns 当前拖动的 kind / index / offset；没有拖动时 kind 为 null
 */
export function useDecorDrag(): DragSnapshot {
  return useSyncExternalStore(subscribeDrag, getDragSnapshot, getDragSnapshot);
}

/** 装饰悬停高亮 */
export type HoverState = { kind: DecorKind | null; index: number };

let hover: HoverState = { kind: null, index: -1 };
let hoverSnapshot: HoverState = hover;
const hoverListeners = new Set<() => void>();

function subscribeHover(listener: () => void): () => void {
  hoverListeners.add(listener);
  return () => {
    hoverListeners.delete(listener);
  };
}

function getHoverSnapshot(): HoverState {
  return hoverSnapshot;
}

function publishHover(next: HoverState): void {
  if (next.kind === hover.kind && next.index === hover.index) return;
  hover = next;
  hoverSnapshot = next;
  for (const listener of hoverListeners) listener();
}

/**
 * 订阅“指针悬停在哪个装饰上”，用来给可拖动的装饰一个可见的提示。
 *
 * @returns 当前悬停的 kind / index；没有悬停时 kind 为 null
 */
export function useDecorHover(): HoverState {
  return useSyncExternalStore(subscribeHover, getHoverSnapshot, getHoverSnapshot);
}

const dragPlane = new THREE.Plane();
const planeNormal = new THREE.Vector3();
const grabPoint = new THREE.Vector3();
const hitPoint = new THREE.Vector3();
const grabDelta = new THREE.Vector3();
const ndc = new THREE.Vector2();
const moveRaycaster = new THREE.Raycaster();
const pickSphere = new THREE.Sphere();
const pickHit = new THREE.Vector3();

let cameraRef: THREE.Camera | null = null;
let canvasRef: HTMLCanvasElement | null = null;
let controlsRef: { enabled: boolean } | null = null;
let targets: DecorTargets[] = [];
/** 刚接管过一次按下：紧随其后的 click 不该再触发照片选中 */
let swallowClick = false;
/** 指针是否停在布置面板上：面板自己的 pointerleave 会清掉 live.decorDragging，所以另记一份 */
let overPanel = false;

function isVisible(kind: DecorKind, index: number, decor: DecorConfig): boolean {
  if (kind === 'ornament') return decor.ornamentsOn && index < Math.floor(decor.ornamentCount);
  if (kind === 'gift') return decor.giftsOn && index < Math.floor(decor.giftCount);
  return decor.framesOn;
}

/**
 * 找出指针下最合适的装饰。
 *
 * 彩球和礼盒是实例化网格，位置由 shader 从 aHome 算出、实例矩阵全是单位阵，
 * three 自带的射线检测点不中它们，所以这里按球体自己拾取：
 * 先比射线到球心的距离（点得准不准），再用深度决胜（谁在前面）。
 *
 * @param ray - 指针射线
 * @returns 命中的装饰类型与索引
 */
function pickTarget(ray: THREE.Ray): { kind: DecorKind; index: number } | null {
  const decor = useScene.getState().decor;
  let best: { kind: DecorKind; index: number } | null = null;
  let bestScore = Infinity;
  for (const group of targets) {
    for (let index = 0; index < group.homes.length; index += 1) {
      if (!isVisible(group.kind, index, decor)) continue;
      const home = group.homes[index];
      const offset = placementOffset(group.kind, index, decor.placements) ?? [0, 0, 0];
      pickSphere.center.set(home[0] + offset[0], home[1] + offset[1], home[2] + offset[2]);
      pickSphere.radius = PICK_RADIUS[group.kind];
      if (!ray.intersectSphere(pickSphere, pickHit)) continue;
      const miss = ray.distanceToPoint(pickSphere.center);
      const score = miss * 4 + pickHit.distanceTo(ray.origin) * 0.02;
      if (score < bestScore) {
        bestScore = score;
        best = { kind: group.kind, index };
      }
    }
  }
  return best;
}

function pointerRay(native: PointerEvent): THREE.Ray | null {
  if (!cameraRef || !canvasRef) return null;
  const bounds = canvasRef.getBoundingClientRect();
  if (bounds.width === 0 || bounds.height === 0) return null;
  ndc.set(
    ((native.clientX - bounds.left) / bounds.width) * 2 - 1,
    -((native.clientY - bounds.top) / bounds.height) * 2 + 1,
  );
  moveRaycaster.setFromCamera(ndc, cameraRef);
  return moveRaycaster.ray;
}

function releaseDrag(): void {
  drag.kind = null;
  drag.index = -1;
  live.decorDragging = false;
  if (controlsRef) controlsRef.enabled = true;
  window.setTimeout(() => {
    swallowClick = false;
  }, 0);
  publishDrag();
}

function finishDrag(): void {
  if (drag.kind === null) return;
  const placement: Placement = {
    kind: drag.kind,
    index: drag.index,
    dx: drag.offset[0],
    dy: drag.offset[1],
    dz: drag.offset[2],
  };
  const placements = mergePlacement(useScene.getState().decor.placements, placement);
  releaseDrag();
  useScene.getState().patchDecor({ placements });
}

function onPointerDown(native: PointerEvent): void {
  if (drag.kind !== null || live.decorDragging || overPanel) return;
  const ray = pointerRay(native);
  if (!ray) return;
  const picked = pickTarget(ray);
  if (!picked) return;
  const home = targets.find(group => group.kind === picked.kind)?.homes[picked.index];
  if (!home) return;
  const saved = placementOffset(picked.kind, picked.index, useScene.getState().decor.placements) ?? [0, 0, 0];
  grabPoint.set(home[0] + saved[0], home[1] + saved[1], home[2] + saved[2]);
  cameraRef?.getWorldDirection(planeNormal);
  dragPlane.setFromNormalAndCoplanarPoint(planeNormal, grabPoint);
  if (!ray.intersectPlane(dragPlane, hitPoint)) return;
  native.stopPropagation();
  swallowClick = true;
  grabDelta.copy(grabPoint).sub(hitPoint);
  drag.kind = picked.kind;
  drag.index = picked.index;
  drag.home = [home[0], home[1], home[2]];
  drag.offset = [saved[0], saved[1], saved[2]];
  live.decorDragging = true;
  if (controlsRef) controlsRef.enabled = false;
  publishDrag();
}

function onPointerMove(native: PointerEvent): void {
  if (drag.kind === null) return;
  const ray = pointerRay(native);
  if (!ray || !ray.intersectPlane(dragPlane, hitPoint)) return;
  hitPoint.add(grabDelta);
  drag.offset = [
    clampOffset(hitPoint.x - drag.home[0]),
    clampOffset(hitPoint.y - drag.home[1]),
    clampOffset(hitPoint.z - drag.home[2]),
  ];
  publishDrag();
}

function onHoverMove(native: PointerEvent): void {
  if (drag.kind !== null) return;
  const ray = pointerRay(native);
  if (!ray) return;
  const picked = pickTarget(ray);
  publishHover(picked ? { kind: picked.kind, index: picked.index } : { kind: null, index: -1 });
}

function onClickCapture(native: MouseEvent): void {
  if (!swallowClick) return;
  swallowClick = false;
  native.stopPropagation();
}

function onPanelEnter(native: PointerEvent): void {
  const target = native.target;
  overPanel = target instanceof Element && target.closest('.decor') !== null;
}

function onPanelLeave(native: PointerEvent): void {
  const related = native.relatedTarget;
  overPanel = related instanceof Element && related.closest('.decor') !== null;
}

/**
 * 装饰拖拽控制层：只有布置面板打开时才会接管指针事件。
 *
 * 面板关闭时返回 null，场景里没有任何对象注册指针事件，相机旋转不受影响。
 * 拖动期间置位 live.decorDragging，CameraRig 据此停掉 OrbitControls。
 *
 * @param groups - 各类装饰的默认位置
 */
export function DecorDrag({ groups }: { groups: DecorTargets[] }) {
  const open = useScene(state => state.decorOpen);
  const camera = useThree(state => state.camera);
  const gl = useThree(state => state.gl);
  const controls = useThree(state => state.controls);
  const key = groups.map(group => `${group.kind}:${group.homes.length}`).join('|');

  useEffect(() => {
    targets = groups;
  }, [groups]);

  useEffect(() => {
    if (!open) return;
    cameraRef = camera;
    canvasRef = gl.domElement;
    controlsRef = (controls as unknown as { enabled: boolean } | null) ?? null;
    gl.domElement.addEventListener('pointerdown', onPointerDown, true);
    gl.domElement.addEventListener('click', onClickCapture, true);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointermove', onHoverMove, { passive: true });
    document.addEventListener('pointerover', onPanelEnter, true);
    document.addEventListener('pointerout', onPanelLeave, true);
    window.addEventListener('pointerup', finishDrag);
    window.addEventListener('pointercancel', finishDrag);
    window.addEventListener('blur', finishDrag);
    return () => {
      gl.domElement.removeEventListener('pointerdown', onPointerDown, true);
      gl.domElement.removeEventListener('click', onClickCapture, true);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointermove', onHoverMove);
      document.removeEventListener('pointerover', onPanelEnter, true);
      document.removeEventListener('pointerout', onPanelLeave, true);
      window.removeEventListener('pointerup', finishDrag);
      window.removeEventListener('pointercancel', finishDrag);
      window.removeEventListener('blur', finishDrag);
      cameraRef = null;
      canvasRef = null;
      controlsRef = null;
      overPanel = false;
      publishHover({ kind: null, index: -1 });
      if (drag.kind !== null) releaseDrag();
      else live.decorDragging = false;
    };
  }, [open, camera, gl, controls, key]);

  return null;
}
