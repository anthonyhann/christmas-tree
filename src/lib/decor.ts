/**
 * 圣诞树布置配置：所有可调的装饰项都在这里定义。
 * 面板、场景、分享链接三方都读这一份，新增装饰项只需在这里加一条。
 */

/**
 * 树体渲染方式：
 * - `particle`：全部用粒子针叶，散开时逐颗飞出去，流动感强
 * - `solid`：内部加一层实体枝桠树芯，静止时更厚实，粒子退到表层做点缀
 */
export type TreeBody = 'particle' | 'solid';

/** 树顶星样式 */
export type StarStyle = 'classic' | 'crystal' | 'bell' | 'none';

/** 灯串配色 */
export type LightTheme = 'warm' | 'mixed' | 'aurora' | 'candy';

/** 彩球配色 */
export type OrnamentTheme = 'classic' | 'gold' | 'frost' | 'candy';

/** 贺卡样式 */
export type CardStyle = 'gold' | 'cream' | 'wood' | 'none';

/** 场景主题：影响整体色调与极光强度 */
export type SceneTheme = 'aurora' | 'snowy' | 'midnight' | 'candle';

/** 单个被用户拖动过的装饰的摆放偏移（树坐标系） */
export type Placement = {
  /** 装饰类型 */
  kind: 'ornament' | 'gift' | 'frame';
  /** 该类型下的索引 */
  index: number;
  /** 相对默认位置的偏移 */
  dx: number;
  dy: number;
  dz: number;
};

/** 完整的布置配置 */
export type DecorConfig = {
  lightsOn: boolean;
  lightTheme: LightTheme;
  lightCount: number;
  ornamentsOn: boolean;
  ornamentTheme: OrnamentTheme;
  ornamentCount: number;
  giftsOn: boolean;
  giftCount: number;
  cardsOn: boolean;
  cardStyle: CardStyle;
  /** 相框卡片尺寸倍数 */
  cardScale: number;
  starStyle: StarStyle;
  theme: SceneTheme;
  /** 雪量 0..1 */
  snow: number;
  /** 极光强度 0..1 */
  aurora: number;
  /** 照片相框是否显示 */
  framesOn: boolean;
  /**
   * 树上挂多少个相框。0 表示自动跟随已上传的照片数。
   * 设为大于照片数的值时，多出来的相框显示占位图。
   */
  frameCount: number;
  /** 树体渲染方式 */
  treeBody: TreeBody;
  /** 用户拖动过的装饰 */
  placements: Placement[];
};

/** 各项的取值范围，面板滑块和校验共用 */
export const DECOR_LIMITS = {
  lightCount: { min: 0, max: 900, step: 20 },
  ornamentCount: { min: 0, max: 80, step: 2 },
  giftCount: { min: 0, max: 60, step: 2 },
  cardScale: { min: 0.6, max: 1.8, step: 0.05 },
  frameCount: { min: 0, max: 12, step: 1 },
  snow: { min: 0, max: 1, step: 0.05 },
  aurora: { min: 0, max: 1, step: 0.05 },
  /** 拖动装饰时允许偏离默认位置的最大距离 */
  placement: { maxOffset: 2.4 },
} as const;

/** 默认布置：打开页面时看到的样子 */
export const DEFAULT_DECOR: DecorConfig = {
  lightsOn: true,
  lightTheme: 'warm',
  lightCount: 520,
  ornamentsOn: true,
  ornamentTheme: 'classic',
  ornamentCount: 46,
  giftsOn: true,
  giftCount: 34,
  cardsOn: true,
  cardStyle: 'gold',
  cardScale: 1,
  starStyle: 'classic',
  theme: 'aurora',
  snow: 1,
  aurora: 1,
  framesOn: true,
  frameCount: 0,
  treeBody: 'particle',
  placements: [],
};

/** 主题对应的环境色与灯光 */
export const SCENE_THEMES: Record<SceneTheme, { label: string; night: string; fog: string; auroraA: string; auroraB: string; keyLight: string; fillLight: string }> = {
  aurora: { label: '极光', night: '#04070f', fog: '#02040a', auroraA: '#1fe3c4', auroraB: '#2f6bff', keyLight: '#ffe6c4', fillLight: '#1fe3c4' },
  snowy: { label: '雪夜', night: '#0a1424', fog: '#060d18', auroraA: '#8fd4ff', auroraB: '#5b8dff', keyLight: '#f0f6ff', fillLight: '#8fd4ff' },
  midnight: { label: '午夜', night: '#030308', fog: '#010104', auroraA: '#7b5cff', auroraB: '#3a2a8a', keyLight: '#e6dcff', fillLight: '#7b5cff' },
  candle: { label: '烛光', night: '#120a06', fog: '#0a0503', auroraA: '#ffb066', auroraB: '#ff6a3c', keyLight: '#ffd2a0', fillLight: '#ff9a52' },
};

/** 灯串配色方案 */
export const LIGHT_THEMES: Record<LightTheme, { label: string; a: string; b: string }> = {
  warm: { label: '暖金', a: '#ffc46b', b: '#fff0cf' },
  mixed: { label: '彩灯', a: '#ffc46b', b: '#7fe8ff' },
  aurora: { label: '极光', a: '#1fe3c4', b: '#2f6bff' },
  candy: { label: '糖果', a: '#ff6b8b', b: '#7fe8ff' },
};

/** 彩球配色方案 */
export const ORNAMENT_THEMES: Record<OrnamentTheme, { label: string; colors: string[] }> = {
  classic: { label: '经典', colors: ['#c8202f', '#f2c14e', '#2f9e63', '#f4ecd8', '#4fb8ff'] },
  gold: { label: '流金', colors: ['#f2c14e', '#ffd98a', '#c9932f', '#fff0cf', '#e0a93c'] },
  frost: { label: '冰晶', colors: ['#cfe6ff', '#8fd4ff', '#f4f8ff', '#5b8dff', '#b8c8e8'] },
  candy: { label: '糖果', colors: ['#ff6b8b', '#7fe8ff', '#ffd98a', '#b98cff', '#ff9a52'] },
};

/** 贺卡相框配色 */
export const CARD_STYLES: Record<CardStyle, { label: string; color: string }> = {
  gold: { label: '金边', color: '#d8b46a' },
  cream: { label: '米白', color: '#f4ecd8' },
  wood: { label: '木纹', color: '#8a5a34' },
  none: { label: '无边框', color: '#000000' },
};

/** 树顶星样式列表 */
export const STAR_STYLES: { id: StarStyle; label: string }[] = [
  { id: 'classic', label: '五角星' },
  { id: 'crystal', label: '冰晶' },
  { id: 'bell', label: '铃铛' },
  { id: 'none', label: '不显示' },
];

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

function pickEnum<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

function pickBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

/**
 * 把任意输入收敛成合法配置。
 * 分享链接里的数据不可信，所以每一项都要校验；未知字段直接丢弃。
 *
 * @param input - 来自 URL、localStorage 或面板的原始数据
 * @returns 合法的配置，缺项用默认值补齐
 */
export function normalizeDecor(input: unknown): DecorConfig {
  if (typeof input !== 'object' || input === null) return { ...DEFAULT_DECOR, placements: [] };
  const raw = input as Record<string, unknown>;

  const placements: Placement[] = [];
  if (Array.isArray(raw.placements)) {
    for (const item of raw.placements) {
      if (typeof item !== 'object' || item === null) continue;
      const record = item as Record<string, unknown>;
      const kind = pickEnum(record.kind, ['ornament', 'gift', 'frame'] as const, null as never);
      if (kind === null || typeof record.index !== 'number' || !Number.isFinite(record.index)) continue;
      const max = DECOR_LIMITS.placement.maxOffset;
      placements.push({
        kind,
        index: Math.max(0, Math.floor(record.index)),
        dx: clampNumber(record.dx, -max, max, 0),
        dy: clampNumber(record.dy, -max, max, 0),
        dz: clampNumber(record.dz, -max, max, 0),
      });
      if (placements.length >= 120) break;
    }
  }

  return {
    lightsOn: pickBoolean(raw.lightsOn, DEFAULT_DECOR.lightsOn),
    lightTheme: pickEnum(raw.lightTheme, ['warm', 'mixed', 'aurora', 'candy'] as const, DEFAULT_DECOR.lightTheme),
    lightCount: clampNumber(raw.lightCount, DECOR_LIMITS.lightCount.min, DECOR_LIMITS.lightCount.max, DEFAULT_DECOR.lightCount),
    ornamentsOn: pickBoolean(raw.ornamentsOn, DEFAULT_DECOR.ornamentsOn),
    ornamentTheme: pickEnum(raw.ornamentTheme, ['classic', 'gold', 'frost', 'candy'] as const, DEFAULT_DECOR.ornamentTheme),
    ornamentCount: clampNumber(raw.ornamentCount, DECOR_LIMITS.ornamentCount.min, DECOR_LIMITS.ornamentCount.max, DEFAULT_DECOR.ornamentCount),
    giftsOn: pickBoolean(raw.giftsOn, DEFAULT_DECOR.giftsOn),
    giftCount: clampNumber(raw.giftCount, DECOR_LIMITS.giftCount.min, DECOR_LIMITS.giftCount.max, DEFAULT_DECOR.giftCount),
    cardsOn: pickBoolean(raw.cardsOn, DEFAULT_DECOR.cardsOn),
    cardStyle: pickEnum(raw.cardStyle, ['gold', 'cream', 'wood', 'none'] as const, DEFAULT_DECOR.cardStyle),
    cardScale: clampNumber(raw.cardScale, DECOR_LIMITS.cardScale.min, DECOR_LIMITS.cardScale.max, DEFAULT_DECOR.cardScale),
    starStyle: pickEnum(raw.starStyle, ['classic', 'crystal', 'bell', 'none'] as const, DEFAULT_DECOR.starStyle),
    theme: pickEnum(raw.theme, ['aurora', 'snowy', 'midnight', 'candle'] as const, DEFAULT_DECOR.theme),
    snow: clampNumber(raw.snow, DECOR_LIMITS.snow.min, DECOR_LIMITS.snow.max, DEFAULT_DECOR.snow),
    aurora: clampNumber(raw.aurora, DECOR_LIMITS.aurora.min, DECOR_LIMITS.aurora.max, DEFAULT_DECOR.aurora),
    framesOn: pickBoolean(raw.framesOn, DEFAULT_DECOR.framesOn),
    frameCount: clampNumber(raw.frameCount, DECOR_LIMITS.frameCount.min, DECOR_LIMITS.frameCount.max, DEFAULT_DECOR.frameCount),
    treeBody: pickEnum(raw.treeBody, ['particle', 'solid'] as const, DEFAULT_DECOR.treeBody),
    placements,
  };
}

/** 判断两份配置是否等价，用于避免重复写 localStorage 和重复编码链接 */
export function isSameDecor(a: DecorConfig, b: DecorConfig): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}
