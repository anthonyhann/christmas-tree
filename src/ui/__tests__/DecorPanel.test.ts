import { describe, expect, it } from 'vitest';
import {
  DECOR_LIMITS,
  DEFAULT_DECOR,
  isSameDecor,
  normalizeDecor,
  type DecorConfig,
  type Placement,
} from '../../lib/decor';

const placement = (overrides: Partial<Placement> = {}): Placement => ({
  kind: 'ornament',
  index: 3,
  dx: 0.2,
  dy: -0.4,
  dz: 0.1,
  ...overrides,
});

describe('normalizeDecor 拒绝非法输入', () => {
  it('null / undefined / 字符串 / 数组一律回落到默认配置', () => {
    const garbage: unknown[] = [null, undefined, 'decor', 42, true, [], [{ theme: 'aurora' }]];
    for (const input of garbage) {
      expect(normalizeDecor(input)).toEqual(DEFAULT_DECOR);
    }
  });

  it('字段类型不对时逐项回落到默认值', () => {
    const result = normalizeDecor({
      lightsOn: 'yes',
      lightTheme: 7,
      lightCount: '520',
      ornamentsOn: null,
      ornamentTheme: {},
      ornamentCount: [],
      giftsOn: 1,
      giftCount: null,
      cardsOn: 'true',
      cardStyle: 0,
      cardScale: '1.2',
      starStyle: false,
      theme: 12,
      snow: {},
      aurora: [],
      framesOn: 'no',
      placements: 'many',
    });
    expect(result).toEqual(DEFAULT_DECOR);
  });

  it('丢弃未知字段，输出只含契约里的键', () => {
    const result = normalizeDecor(JSON.parse('{"theme":"aurora","evil":"x","nested":{"a":1}}'));
    expect(result).not.toHaveProperty('evil');
    expect(result).not.toHaveProperty('nested');
    expect(Object.keys(result).sort()).toEqual(Object.keys(DEFAULT_DECOR).sort());
  });
});

describe('normalizeDecor 数值范围', () => {
  it('越界数值被夹到 DECOR_LIMITS 内', () => {
    const result = normalizeDecor({
      lightCount: 99999,
      ornamentCount: -20,
      giftCount: 100000,
      cardScale: -5,
      snow: 42,
      aurora: -3,
    });
    expect(result.lightCount).toBe(DECOR_LIMITS.lightCount.max);
    expect(result.ornamentCount).toBe(DECOR_LIMITS.ornamentCount.min);
    expect(result.giftCount).toBe(DECOR_LIMITS.giftCount.max);
    expect(result.cardScale).toBe(DECOR_LIMITS.cardScale.min);
    expect(result.snow).toBe(DECOR_LIMITS.snow.max);
    expect(result.aurora).toBe(DECOR_LIMITS.aurora.min);
  });

  it('非数字与非有限数值回落到默认值', () => {
    const result = normalizeDecor({
      lightCount: Number.POSITIVE_INFINITY,
      ornamentCount: Number.NaN,
      giftCount: '30',
      cardScale: null,
      snow: 'x',
      aurora: undefined,
    });
    expect(result.lightCount).toBe(DEFAULT_DECOR.lightCount);
    expect(result.ornamentCount).toBe(DEFAULT_DECOR.ornamentCount);
    expect(result.giftCount).toBe(DEFAULT_DECOR.giftCount);
    expect(result.cardScale).toBe(DEFAULT_DECOR.cardScale);
    expect(result.snow).toBe(DEFAULT_DECOR.snow);
    expect(result.aurora).toBe(DEFAULT_DECOR.aurora);
  });

  it('范围内的数值原样保留', () => {
    const result = normalizeDecor({
      lightCount: 0,
      ornamentCount: DECOR_LIMITS.ornamentCount.max,
      giftCount: 12,
      cardScale: 1.25,
      snow: 0.5,
      aurora: 0,
    });
    expect(result).toMatchObject({
      lightCount: 0,
      ornamentCount: DECOR_LIMITS.ornamentCount.max,
      giftCount: 12,
      cardScale: 1.25,
      snow: 0.5,
      aurora: 0,
    });
  });
});

describe('normalizeDecor 枚举与开关', () => {
  it('合法枚举值原样保留', () => {
    const result = normalizeDecor({
      theme: 'candle',
      lightTheme: 'aurora',
      ornamentTheme: 'frost',
      cardStyle: 'none',
      starStyle: 'bell',
      lightsOn: false,
      ornamentsOn: false,
      giftsOn: false,
      cardsOn: false,
      framesOn: false,
    });
    expect(result).toMatchObject({
      theme: 'candle',
      lightTheme: 'aurora',
      ornamentTheme: 'frost',
      cardStyle: 'none',
      starStyle: 'bell',
      lightsOn: false,
      ornamentsOn: false,
      giftsOn: false,
      cardsOn: false,
      framesOn: false,
    });
  });

  it('非法枚举值被替换成默认值', () => {
    const result = normalizeDecor({
      theme: 'neon',
      lightTheme: 'WARM',
      ornamentTheme: 'classic ',
      cardStyle: 'metal',
      starStyle: 'santa',
    });
    expect(result.theme).toBe(DEFAULT_DECOR.theme);
    expect(result.lightTheme).toBe(DEFAULT_DECOR.lightTheme);
    expect(result.ornamentTheme).toBe(DEFAULT_DECOR.ornamentTheme);
    expect(result.cardStyle).toBe(DEFAULT_DECOR.cardStyle);
    expect(result.starStyle).toBe(DEFAULT_DECOR.starStyle);
  });
});

describe('normalizeDecor 摆放数据', () => {
  it('最多保留 120 条', () => {
    const many = Array.from({ length: 150 }, (_, index) => placement({ index }));
    expect(normalizeDecor({ placements: many }).placements).toHaveLength(120);
  });

  it('偏移被夹到 ±maxOffset', () => {
    const max = DECOR_LIMITS.placement.maxOffset;
    const result = normalizeDecor({
      placements: [placement({ dx: 99, dy: -99, dz: max * 3 })],
    });
    expect(result.placements[0]).toEqual({ kind: 'ornament', index: 3, dx: max, dy: -max, dz: max });
  });

  it('丢弃 kind 非法或 index 非数值的条目', () => {
    const result = normalizeDecor({
      placements: [
        placement({ kind: 'ornament', index: 1 }),
        { kind: 'star', index: 2, dx: 0, dy: 0, dz: 0 },
        { kind: 'gift', index: '3', dx: 0, dy: 0, dz: 0 },
        { kind: 'frame', index: Number.NaN, dx: 0, dy: 0, dz: 0 },
        { kind: 'frame', index: Number.POSITIVE_INFINITY, dx: 0, dy: 0, dz: 0 },
        null,
        'ornament',
        placement({ kind: 'frame', index: 7 }),
      ],
    });
    expect(result.placements).toEqual([
      { kind: 'ornament', index: 1, dx: 0.2, dy: -0.4, dz: 0.1 },
      { kind: 'frame', index: 7, dx: 0.2, dy: -0.4, dz: 0.1 },
    ]);
  });

  it('index 取整且不为负', () => {
    const result = normalizeDecor({ placements: [placement({ index: -4.7 })] });
    expect(result.placements[0].index).toBe(0);
  });

  it('placements 缺失或不是数组时为空数组', () => {
    expect(normalizeDecor({}).placements).toEqual([]);
    expect(normalizeDecor({ placements: null }).placements).toEqual([]);
    expect(normalizeDecor({ placements: { 0: placement() } }).placements).toEqual([]);
  });
});

describe('isSameDecor', () => {
  it('深度相等的配置返回 true', () => {
    expect(isSameDecor(DEFAULT_DECOR, { ...DEFAULT_DECOR })).toBe(true);
    expect(isSameDecor(normalizeDecor(DEFAULT_DECOR), DEFAULT_DECOR)).toBe(true);
    const withPlacement: DecorConfig = { ...DEFAULT_DECOR, placements: [placement()] };
    expect(isSameDecor(withPlacement, { ...withPlacement, placements: [placement()] })).toBe(true);
  });

  it('任一字段不同都返回 false', () => {
    const variants: Partial<DecorConfig>[] = [
      { lightsOn: false },
      { lightTheme: 'candy' },
      { lightCount: 100 },
      { ornamentsOn: false },
      { ornamentTheme: 'gold' },
      { ornamentCount: 10 },
      { giftsOn: false },
      { giftCount: 10 },
      { cardsOn: false },
      { cardStyle: 'wood' },
      { cardScale: 1.5 },
      { starStyle: 'none' },
      { theme: 'midnight' },
      { snow: 0.2 },
      { aurora: 0.2 },
      { framesOn: false },
      { placements: [placement()] },
    ];
    for (const variant of variants) {
      expect(isSameDecor(DEFAULT_DECOR, { ...DEFAULT_DECOR, ...variant })).toBe(false);
    }
  });
});

describe('normalizeDecor 输出可序列化', () => {
  it('JSON 往返后保持不变', () => {
    const inputs: unknown[] = [
      null,
      'x',
      DEFAULT_DECOR,
      { lightCount: 99999, cardScale: -5, snow: 'x', theme: 'neon' },
      { placements: [placement({ dx: 99 }), { kind: 'star', index: 1, dx: 0, dy: 0, dz: 0 }] },
      { placements: Array.from({ length: 200 }, (_, index) => placement({ index })) },
    ];
    for (const input of inputs) {
      const config = normalizeDecor(input);
      expect(JSON.parse(JSON.stringify(config))).toEqual(config);
      expect(normalizeDecor(JSON.parse(JSON.stringify(config)))).toEqual(config);
    }
  });
});
