import { beforeEach, describe, expect, it } from 'vitest';
import { getExplodeIntent, live, setExplodeIntent } from '../store';

describe('散开意图按来源分离', () => {
  beforeEach(() => {
    setExplodeIntent('gesture', 0);
    setExplodeIntent('hold', 0);
    setExplodeIntent('toggle', 0);
  });

  it('任一来源开启都会让树散开', () => {
    setExplodeIntent('hold', 1);
    expect(live.explodeTarget).toBe(1);
  });

  it('按住时散开，松手后回到其他来源给出的状态', () => {
    setExplodeIntent('gesture', 1);
    expect(live.explodeTarget).toBe(1);

    setExplodeIntent('hold', 1);
    expect(live.explodeTarget).toBe(1);

    setExplodeIntent('hold', 0);
    expect(live.explodeTarget).toBe(1);
  });

  it('手势收手不会盖掉按住', () => {
    setExplodeIntent('hold', 1);
    setExplodeIntent('gesture', 0);
    expect(live.explodeTarget).toBe(1);
  });

  it('全部来源关闭后树回到原位', () => {
    setExplodeIntent('gesture', 1);
    setExplodeIntent('hold', 1);
    setExplodeIntent('toggle', 1);

    setExplodeIntent('gesture', 0);
    setExplodeIntent('hold', 0);
    setExplodeIntent('toggle', 0);
    expect(live.explodeTarget).toBe(0);
  });

  it('写入非零值统一归一为 1', () => {
    setExplodeIntent('toggle', 0.3);
    expect(getExplodeIntent('toggle')).toBe(1);
  });
});
