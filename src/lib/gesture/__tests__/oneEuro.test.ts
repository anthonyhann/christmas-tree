import { describe, expect, it } from 'vitest';
import { OneEuroFilter } from '../oneEuro';

const NOISE_AMPLITUDE = 0.1;
const STEP = 0.5;

function pseudoNoise(index: number): number {
  return Math.sin(index * 12.9898) * NOISE_AMPLITUDE;
}

describe('OneEuroFilter', () => {
  it('passes the first sample through unchanged', () => {
    const filter = new OneEuroFilter();
    expect(filter.filter(0.37, 0)).toBe(0.37);

    const other = new OneEuroFilter({ minCutoff: 0.5, beta: 0.1 });
    expect(other.filter(-12.5, 100)).toBe(-12.5);
  });

  it('strongly attenuates high-frequency noise on a slow-moving signal', () => {
    const filter = new OneEuroFilter({ minCutoff: 0.6, beta: 0.005 });
    let worstResidual = 0;
    let smoothed = 0;
    for (let i = 0; i < 120; i += 1) {
      const truth = 0.5 + 0.0005 * i;
      smoothed = filter.filter(truth + pseudoNoise(i), i / 30);
      worstResidual = Math.max(worstResidual, Math.abs(smoothed - truth));
    }
    expect(worstResidual).toBeLessThan(NOISE_AMPLITUDE * 0.5);
  });

  it('tracks a fast step change without getting stuck', () => {
    const filter = new OneEuroFilter({ minCutoff: 1, beta: 0.02 });
    const startTime = 10;
    filter.filter(0, startTime);

    let value = 0;
    let elapsed = 0;
    for (let i = 1; i <= 30; i += 1) {
      value = filter.filter(STEP, startTime + i / 30);
      elapsed = i / 30;
    }
    expect(elapsed).toBeGreaterThan(0.9);
    expect(value).toBeGreaterThan(STEP * 0.9);

    for (let i = 31; i <= 60; i += 1) {
      value = filter.filter(STEP, startTime + i / 30);
    }
    expect(Math.abs(value - STEP)).toBeLessThan(0.01);
  });

  it('never returns NaN or Infinity for bad input', () => {
    const filter = new OneEuroFilter();
    expect(filter.filter(0.25, 0)).toBe(0.25);

    const values = [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY];
    for (const bad of values) {
      const out = filter.filter(bad, 1);
      expect(Number.isFinite(out)).toBe(true);
      expect(out).toBe(0.25);
    }

    const badTime = filter.filter(0.75, Number.NaN);
    expect(Number.isFinite(badTime)).toBe(true);

    const next = filter.filter(0.8, 2);
    expect(Number.isFinite(next)).toBe(true);
  });

  it('clamps dt instead of dividing by zero', () => {
    const repeated = new OneEuroFilter({ minCutoff: 1, beta: 0 });
    repeated.filter(1, 5);
    const repeatedOut = repeated.filter(0, 5);
    expect(Number.isFinite(repeatedOut)).toBe(true);
    expect(repeatedOut).toBeGreaterThan(0);
    expect(repeatedOut).toBeLessThan(1);

    const backwards = new OneEuroFilter({ minCutoff: 1, beta: 0 });
    backwards.filter(1, 5);
    const backwardsOut = backwards.filter(0, 4);
    expect(Number.isFinite(backwardsOut)).toBe(true);
    expect(backwardsOut).toBeGreaterThan(0);
    expect(backwardsOut).toBeLessThan(1);

    const tiny = new OneEuroFilter({ minCutoff: 1, beta: 0 });
    tiny.filter(1, 0);
    const tinyOut = tiny.filter(0, 1e-9);
    expect(Number.isFinite(tinyOut)).toBe(true);
    expect(tinyOut).toBeCloseTo(1 - 1 / (1 + (1 / (2 * Math.PI)) / 0.001), 6);

    const huge = new OneEuroFilter({ minCutoff: 1, beta: 0 });
    huge.filter(1, 0);
    const hugeOut = huge.filter(0, 1000);
    expect(Number.isFinite(hugeOut)).toBe(true);
    expect(hugeOut).toBeCloseTo(1 - 1 / (1 + (1 / (2 * Math.PI)) / 0.5), 6);
  });

  it('reset makes the next sample pass through again', () => {
    const filter = new OneEuroFilter();
    filter.filter(0, 0);
    filter.filter(1, 0.033);
    filter.reset();
    expect(filter.filter(0.42, 10)).toBe(0.42);
  });

  it('is more responsive as beta grows', () => {
    const slow = new OneEuroFilter({ minCutoff: 0.6, beta: 0.005 });
    const fast = new OneEuroFilter({ minCutoff: 0.6, beta: 0.5 });
    slow.filter(0, 0);
    fast.filter(0, 0);
    let slowValue = 0;
    let fastValue = 0;
    for (let i = 1; i <= 10; i += 1) {
      slowValue = slow.filter(1, i / 30);
      fastValue = fast.filter(1, i / 30);
    }
    expect(fastValue).toBeGreaterThan(slowValue);
  });
});
