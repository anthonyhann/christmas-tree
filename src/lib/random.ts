/** 可复现的伪随机数：同一 seed 永远得到同一棵树，渲染循环里禁止用 Math.random() */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function range(rand: () => number, min: number, max: number): number {
  return min + (max - min) * rand();
}

/** 阻尼弹簧（半隐式欧拉），用于把“手的位置”变成“有重量的运动” */
export class Spring {
  value: number;
  velocity = 0;
  target: number;
  constructor(
    initial = 0,
    public stiffness = 20,
    public damping = 8,
    public mass = 1,
  ) {
    this.value = initial;
    this.target = initial;
  }

  step(dt: number): number {
    const clamped = Math.min(dt, 0.05);
    const force = -this.stiffness * (this.value - this.target);
    const damp = -this.damping * this.velocity;
    const accel = (force + damp) / this.mass;
    this.velocity += accel * clamped;
    this.value += this.velocity * clamped;
    return this.value;
  }

  snap(value: number): void {
    this.value = value;
    this.target = value;
    this.velocity = 0;
  }
}
