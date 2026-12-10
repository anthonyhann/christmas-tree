import { useMemo } from 'react';
import { MOTION } from '../lib/motion';
import { mulberry32, range } from '../lib/random';

/** 一个实例的两套位姿：树上的 home 与散开后的 scatter。 */
export type Slot = {
  home: [number, number, number];
  scatter: [number, number, number];
  scale: number;
  phase: number;
  delay: number;
};

export type TreeLayout = {
  needles: Slot[];
  lights: Slot[];
  ornaments: Slot[];
  gifts: Slot[];
  frames: Slot[];
  starHome: [number, number, number];
  trunkHome: [number, number, number];
};

const TWO_PI = Math.PI * 2;

/** 圆锥树上某高度处的半径：h 从 0（底）到 1（尖） */
function radiusAt(h: number): number {
  const { radius } = MOTION.tree;
  const cone = Math.pow(1 - h, 0.9);
  const tier = 0.62 + 0.38 * (1 - ((h * 8) % 1));
  return radius * cone * tier;
}

/** 灯串：贴着树面螺旋上升，参考图里是一条清晰的发光丝带 */
function garlandPoint(t: number, radiusScale: number): [number, number, number] {
  const { height, radius } = MOTION.tree;
  const h = 0.03 + t * 0.9;
  const turns = 7.5;
  const angle = t * turns * Math.PI * 2;
  const r = radius * Math.pow(1 - h, 0.9) * radiusScale + 0.06;
  const droop = 0.05 * Math.sin(angle * 3.0);
  return [Math.cos(angle) * r, 0.42 + h * height + droop, Math.sin(angle) * r];
}

function scatterPoint(rand: () => number, spread: number, lift: number): [number, number, number] {
  const angle = rand() * TWO_PI;
  const dist = range(rand, spread * 0.45, spread);
  const y = range(rand, -1.4, lift);
  return [Math.cos(angle) * dist, y, Math.sin(angle) * dist];
}

/**
 * 用固定种子生成整棵树的实例布局。
 * 同一个 seed 永远得到同一棵树，所以截图回归和导出视频是可复现的。
 */
export function buildTreeLayout(seed = 20251225): TreeLayout {
  const rand = mulberry32(seed);
  const { height, needleCount, lightCount, ornamentCount, giftCount, frameCount } = MOTION.tree;
  const needles: Slot[] = [];
  const lights: Slot[] = [];
  const ornaments: Slot[] = [];
  const gifts: Slot[] = [];
  const frames: Slot[] = [];
  const base = 0.42;

  for (let i = 0; i < needleCount; i++) {
    const h = 1 - Math.sqrt(1 - rand());
    const shell = range(rand, 0.35, 1.02);
    const r = radiusAt(h) * shell;
    const angle = rand() * TWO_PI;
    needles.push({
      home: [Math.cos(angle) * r, base + h * height, Math.sin(angle) * r],
      scatter: scatterPoint(rand, 5.6, 4.6),
      scale: range(rand, 0.7, 1.3),
      phase: rand() * TWO_PI,
      delay: rand(),
    });
  }

  for (let i = 0; i < lightCount; i++) {
    const t = i / lightCount;
    lights.push({
      home: garlandPoint(t, 1.02),
      scatter: scatterPoint(rand, 6.4, 5.2),
      scale: range(rand, 0.75, 1.25),
      phase: rand() * TWO_PI,
      delay: rand(),
    });
  }

  for (let i = 0; i < ornamentCount; i++) {
    const h = range(rand, 0.06, 0.84);
    const r = radiusAt(h) * range(rand, 0.92, 1.08);
    const angle = rand() * TWO_PI;
    ornaments.push({
      home: [Math.cos(angle) * r, base + h * height, Math.sin(angle) * r],
      scatter: scatterPoint(rand, 5.2, 4.2),
      scale: range(rand, 0.7, 1.5),
      phase: rand() * TWO_PI,
      delay: rand(),
    });
  }

  for (let i = 0; i < giftCount; i++) {
    const angle = (i / giftCount) * TWO_PI + rand() * 0.35;
    const dist = range(rand, 3.1, 4.3);
    const stack = Math.floor(rand() * 3);
    gifts.push({
      home: [Math.cos(angle) * dist, 0.02 + stack * 0.3, Math.sin(angle) * dist],
      scatter: scatterPoint(rand, 6.2, 3.4),
      scale: range(rand, 0.5, 1.15),
      phase: rand() * TWO_PI,
      delay: rand(),
    });
  }

  for (let i = 0; i < frameCount; i++) {
    const h = 0.16 + (i / frameCount) * 0.62;
    const side = i % 2 === 0 ? -1 : 1;
    const r = radiusAt(h) * 1.2 + range(rand, 0.45, 1.15);
    const spread = 0.42 + (i / frameCount) * 0.5;
    const angle = side > 0 ? range(rand, -spread, spread) : Math.PI + range(rand, -spread, spread);
    frames.push({
      home: [Math.cos(angle) * r, base + h * height, Math.sin(angle) * r],
      scatter: scatterPoint(rand, 7.4, 4.8),
      scale: 1,
      phase: rand() * TWO_PI,
      delay: rand(),
    });
  }

  return {
    needles,
    lights,
    ornaments,
    gifts,
    frames,
    starHome: [0, height + 0.72, 0],
    trunkHome: [0, 0.3, 0],
  };
}

/** 记忆化的布局 hook，组件之间共享同一份实例数据 */
export function useTreeLayout(seed?: number): TreeLayout {
  return useMemo(() => buildTreeLayout(seed), [seed]);
}
