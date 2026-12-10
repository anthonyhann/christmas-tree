/** Tuning knobs for {@link OneEuroFilter}. */
export type OneEuroConfig = {
  /** Hz; the lowest cutoff used when the signal is at rest. Lower = smoother. */
  minCutoff?: number;
  /** speed coefficient; higher = less lag on fast motion. */
  beta?: number;
  /** Hz; cutoff of the derivative low-pass. */
  dCutoff?: number;
};

const DEFAULT_MIN_CUTOFF = 1.0;
const DEFAULT_BETA = 0.02;
const DEFAULT_D_CUTOFF = 1.0;
const MIN_DT = 1 / 1000;
const MAX_DT = 0.5;
const TAU = Math.PI * 2;

function isFiniteNumber(value: number): boolean {
  return Number.isFinite(value);
}

function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

function resolvePositive(value: number | undefined, fallback: number): number {
  return value !== undefined && isFiniteNumber(value) && value > 0 ? value : fallback;
}

function resolveFinite(value: number | undefined, fallback: number): number {
  return value !== undefined && isFiniteNumber(value) ? value : fallback;
}

/**
 * One Euro filter (Casiez, Roussel, Vogel 2012) for a single scalar signal.
 * It adapts its cutoff to the signal speed, so jitter is removed while the
 * hand rests and lag stays low while the hand moves.
 */
export class OneEuroFilter {
  private readonly minCutoff: number;
  private readonly beta: number;
  private readonly dCutoff: number;
  private previousValue = 0;
  private previousDerivative = 0;
  private previousTime = 0;
  private hasSample = false;
  private lastGoodValue = 0;
  private lastDt = MAX_DT;

  constructor(config: OneEuroConfig = {}) {
    this.minCutoff = resolvePositive(config.minCutoff, DEFAULT_MIN_CUTOFF);
    this.beta = resolveFinite(config.beta, DEFAULT_BETA);
    this.dCutoff = resolvePositive(config.dCutoff, DEFAULT_D_CUTOFF);
  }

  /**
   * Feeds one sample in and returns the smoothed value.
   * @param value the raw sample; non-finite input yields the last good value
   * @param timestampSeconds monotonic timestamp of the sample, in seconds
   */
  filter(value: number, timestampSeconds: number): number {
    if (!isFiniteNumber(value)) {
      return this.lastGoodValue;
    }

    if (!this.hasSample) {
      this.hasSample = true;
      this.previousValue = value;
      this.previousDerivative = 0;
      this.previousTime = isFiniteNumber(timestampSeconds) ? timestampSeconds : 0;
      this.lastGoodValue = value;
      return value;
    }

    const dt = this.resolveDt(timestampSeconds);
    const derivative = (value - this.previousValue) / dt;
    const smoothedDerivative = this.lowPass(derivative, this.previousDerivative, this.alpha(this.dCutoff, dt));
    const cutoff = this.minCutoff + this.beta * Math.abs(smoothedDerivative);
    const smoothed = this.lowPass(value, this.previousValue, this.alpha(cutoff, dt));

    this.previousValue = smoothed;
    this.previousDerivative = smoothedDerivative;
    this.previousTime = isFiniteNumber(timestampSeconds) ? timestampSeconds : this.previousTime;
    this.lastGoodValue = smoothed;
    return smoothed;
  }

  /** Forgets all history so the next sample passes through unchanged. */
  reset(): void {
    this.hasSample = false;
    this.previousValue = 0;
    this.previousDerivative = 0;
    this.previousTime = 0;
    this.lastGoodValue = 0;
    this.lastDt = MAX_DT;
  }

  private resolveDt(timestampSeconds: number): number {
    if (!isFiniteNumber(timestampSeconds)) {
      return MAX_DT;
    }
    const raw = timestampSeconds - this.previousTime;
    if (raw <= 0) {
      return this.lastDt;
    }
    const dt = clamp(raw, MIN_DT, MAX_DT);
    this.lastDt = dt;
    return dt;
  }

  private alpha(cutoff: number, dt: number): number {
    const safeCutoff = isFiniteNumber(cutoff) && cutoff > 0 ? cutoff : this.minCutoff;
    const tau = 1 / (TAU * safeCutoff);
    return clamp(1 / (1 + tau / dt), 0, 1);
  }

  private lowPass(value: number, previous: number, alpha: number): number {
    return alpha * value + (1 - alpha) * previous;
  }
}
