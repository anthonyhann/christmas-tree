import { describe, expect, it } from 'vitest';
import { CARD_STYLES, DECOR_LIMITS, LIGHT_THEMES, ORNAMENT_THEMES, SCENE_THEMES, type Placement } from '../../lib/decor';
import { applyPlacements, clampOffset, MAX_PLACEMENTS, mergePlacement } from '../DecorDrag';

const HOMES = [0, 0, 0, 1, 2, 3, -4, 5, -6];

describe('applyPlacements', () => {
  it('没有摆放时返回与默认位置完全一致的结果', () => {
    const result = applyPlacements('ornament', 3, HOMES, []);
    expect(Array.from(result)).toEqual(HOMES);
  });

  it('只给 kind 与 index 都匹配的那一个加偏移', () => {
    const placements: Placement[] = [{ kind: 'ornament', index: 1, dx: 0.5, dy: -0.25, dz: 1 }];
    const result = applyPlacements('ornament', 3, HOMES, placements);
    expect(Array.from(result)).toEqual([0, 0, 0, 1.5, 1.75, 4, -4, 5, -6]);
  });

  it('kind 不匹配的摆放被忽略', () => {
    const placements: Placement[] = [{ kind: 'gift', index: 0, dx: 1, dy: 1, dz: 1 }];
    const result = applyPlacements('ornament', 3, HOMES, placements);
    expect(Array.from(result)).toEqual(HOMES);
  });

  it('索引越界的摆放被忽略', () => {
    const placements: Placement[] = [
      { kind: 'frame', index: 3, dx: 1, dy: 1, dz: 1 },
      { kind: 'frame', index: -1, dx: 1, dy: 1, dz: 1 },
    ];
    const result = applyPlacements('frame', 3, HOMES, placements);
    expect(Array.from(result)).toEqual(HOMES);
  });

  it('超出上限的偏移被夹到允许范围内', () => {
    const max = DECOR_LIMITS.placement.maxOffset;
    const placements: Placement[] = [{ kind: 'gift', index: 0, dx: max * 5, dy: -max * 5, dz: max + 1 }];
    const result = applyPlacements('gift', 1, HOMES, placements);
    expect(result[0]).toBeCloseTo(max, 5);
    expect(result[1]).toBeCloseTo(-max, 5);
    expect(result[2]).toBeCloseTo(max, 5);
  });

  it('数量为 0 时返回空数组', () => {
    expect(applyPlacements('ornament', 0, HOMES, []).length).toBe(0);
  });

  it('count 大于默认位置数量时不会越界', () => {
    const result = applyPlacements('ornament', 99, HOMES, [{ kind: 'ornament', index: 2, dx: 1, dy: 0, dz: 0 }]);
    expect(result.length).toBe(HOMES.length);
    expect(result[6]).toBeCloseTo(HOMES[6] + 1, 5);
  });

  it('同一条摆放重复出现时偏移累加', () => {
    const placements: Placement[] = [
      { kind: 'ornament', index: 0, dx: 0.1, dy: 0, dz: 0 },
      { kind: 'ornament', index: 0, dx: 0.2, dy: 0, dz: 0 },
    ];
    expect(applyPlacements('ornament', 1, HOMES, placements)[0]).toBeCloseTo(0.3, 5);
  });
});

describe('clampOffset', () => {
  it('非有限值归零，其余夹到允许范围内', () => {
    const max = DECOR_LIMITS.placement.maxOffset;
    expect(clampOffset(Number.NaN)).toBe(0);
    expect(clampOffset(Number.POSITIVE_INFINITY)).toBe(0);
    expect(clampOffset(max * 2)).toBe(max);
    expect(clampOffset(-max * 2)).toBe(-max);
    expect(clampOffset(0.42)).toBe(0.42);
  });
});

describe('mergePlacement', () => {
  it('同 kind + index 的旧记录被新记录覆盖', () => {
    const existing: Placement[] = [{ kind: 'ornament', index: 0, dx: 1, dy: 1, dz: 1 }];
    const merged = mergePlacement(existing, { kind: 'ornament', index: 0, dx: 2, dy: 2, dz: 2 });
    expect(merged).toEqual([{ kind: 'ornament', index: 0, dx: 2, dy: 2, dz: 2 }]);
  });

  it('不同索引的摆放都保留', () => {
    const existing: Placement[] = [{ kind: 'ornament', index: 0, dx: 1, dy: 1, dz: 1 }];
    const merged = mergePlacement(existing, { kind: 'gift', index: 0, dx: 2, dy: 2, dz: 2 });
    expect(merged).toHaveLength(2);
  });

  it('超过上限时丢弃最旧的记录', () => {
    const existing: Placement[] = Array.from({ length: MAX_PLACEMENTS }, (_, index) => ({
      kind: 'ornament' as const,
      index,
      dx: 0,
      dy: 0,
      dz: 0,
    }));
    const merged = mergePlacement(existing, { kind: 'ornament', index: 999, dx: 1, dy: 1, dz: 1 });
    expect(merged).toHaveLength(MAX_PLACEMENTS);
    expect(merged[0].index).toBe(1);
    expect(merged[merged.length - 1].index).toBe(999);
  });
});

describe('主题配置完整性', () => {
  const isColor = (value: unknown): boolean => typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value);

  it('每个场景主题都带背景、雾、极光与灯光颜色', () => {
    for (const [key, theme] of Object.entries(SCENE_THEMES)) {
      for (const field of ['night', 'fog', 'auroraA', 'auroraB', 'keyLight', 'fillLight'] as const) {
        expect(isColor(theme[field]), `${key}.${field}`).toBe(true);
      }
    }
  });

  it('每个灯串配色都带两种颜色', () => {
    for (const [key, theme] of Object.entries(LIGHT_THEMES)) {
      expect(isColor(theme.a), `${key}.a`).toBe(true);
      expect(isColor(theme.b), `${key}.b`).toBe(true);
    }
  });

  it('每个彩球配色都至少有一个颜色', () => {
    for (const [key, theme] of Object.entries(ORNAMENT_THEMES)) {
      expect(theme.colors.length, key).toBeGreaterThan(0);
      for (const color of theme.colors) expect(isColor(color), `${key} ${color}`).toBe(true);
    }
  });

  it('每个贺卡样式都带边框颜色', () => {
    for (const [key, style] of Object.entries(CARD_STYLES)) {
      expect(isColor(style.color), `${key}.color`).toBe(true);
    }
  });
});
