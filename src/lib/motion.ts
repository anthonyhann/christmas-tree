/**
 * 动效与审美的唯一事实来源。
 * 所有时间、缓动、弹簧、相机与配色都从这里读取，改这里等于改整棵树的气质。
 */
export const MOTION = {
  /** 散开：掌心张开 */
  explode: {
    stiffness: 26,
    damping: 9,
    mass: 1,
    /** 每个实例的错峰窗口（秒），0 表示同时开始 */
    stagger: 0.42,
  },
  /** 聚合：握拳 */
    gather: {
    stiffness: 18,
    damping: 11,
    mass: 1,
    stagger: 0.36,
  },
  /** 照片被选中后拉到镜头前 */
  focus: { stiffness: 46, damping: 11, mass: 1 },
  /** 照片被选中时的翻转：绕 Y 轴转的圈数与翻转节奏 */
  flip: { turns: 1, lead: 0.22, tail: 0.86, lift: 0.26 },
  /** 手势判定阈值（滞回，避免抖动） */
  gesture: {
    openOn: 0.62,
    openOff: 0.36,
    pinchOn: 0.75,
    pinchOff: 0.45,
    /** 捏合超过这个时长才算“确认选中”，避免路过时误触发 */
    pinchHoldMs: 140,
    /** 张开状态最多维持这么久，超时视为松手并收手 */
    openHoldMs: 6000,
  },
  /** 相机 */
  camera: {
    fov: 38,
    idleOrbit: 0.05,
    idleBreath: 0.06,
    focusDistance: 5.2,
  },
  /** 树的几何参数 */
  tree: {
    height: 5.0,
    radius: 2.3,
    needleCount: 34000,
    lightCount: 520,
    ornamentCount: 46,
    giftCount: 34,
    frameCount: 12,
    snowCount: 1800,
  },
  /** 后期 */
  post: { bloomIntensity: 0.55, bloomThreshold: 0.82, bloomSmoothing: 0.25, vignette: 0.5 },
} as const;

/** 调色板 token：冷色环境 + 暖色主体，形成冷暖对撞 */
export const PALETTE = {
  night: '#04070f',
  nightDeep: '#02040a',
  aurora: '#1fe3c4',
  auroraAlt: '#2f6bff',
  warm: '#ffc46b',
  ember: '#ff7a3c',
  snow: '#cfe6ff',
  pine: '#0c3a2a',
  pineLight: '#2a8a55',
  giftRed: '#c8202f',
  giftGreen: '#2f9e63',
  giftGold: '#f2c14e',
  giftCream: '#f4ecd8',
  frame: '#d8b46a',
  mountain: '#7f95b5',
  mountainFar: '#4a5f80',
  moon: '#dfeaff',
} as const;

/** 质量档位：低端机也要保住审美底线 */
export type Quality = 'high' | 'medium' | 'low';
export const QUALITY = {
  high: { dpr: 2, needleScale: 1, bloom: true, snowScale: 1, solidLayers: 23, solidLeaves: 15 },
  medium: { dpr: 1.5, needleScale: 0.55, bloom: true, snowScale: 0.6, solidLayers: 23, solidLeaves: 9 },
  low: { dpr: 1, needleScale: 0.28, bloom: false, snowScale: 0.3, solidLayers: 17, solidLeaves: 5 },
} as const satisfies Record<
  Quality,
  {
    dpr: number;
    needleScale: number;
    bloom: boolean;
    snowScale: number;
    /** 实体树的枝桠层数 */
    solidLayers: number;
    /** 实体树每根针叶的叶片数 */
    solidLeaves: number;
  }
>;
