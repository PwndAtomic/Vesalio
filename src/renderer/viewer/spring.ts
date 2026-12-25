// Critically damped springs ("smooth damp"). Stable for any frame time, so animations stay smooth at 60 fps and above.

export class Spring {
  value: number;
  target: number;
  velocity = 0;
  smoothTime: number;

  constructor(value: number, smoothTime = 0.25) {
    this.value = value;
    this.target = value;
    this.smoothTime = smoothTime;
  }

  /** Advances the spring by dt seconds and returns the new value. */
  update(dt: number): number {
    const st = Math.max(0.0001, this.smoothTime);
    const omega = 2 / st;
    const x = omega * dt;
    const decay = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
    const change = this.value - this.target;
    const temp = (this.velocity + omega * change) * dt;
    this.velocity = (this.velocity - omega * temp) * decay;
    this.value = this.target + (change + temp) * decay;
    if (this.atRest()) { this.value = this.target; this.velocity = 0; }
    return this.value;
  }

  atRest(eps = 0.0005): boolean {
    return Math.abs(this.value - this.target) < eps && Math.abs(this.velocity) < eps;
  }

  snap(v: number): void { this.value = v; this.target = v; this.velocity = 0; }
}

/** Three springs sharing one smooth time, used for camera position and camera target. */
export class Spring3 {
  readonly x: Spring;
  readonly y: Spring;
  readonly z: Spring;

  constructor(v: [number, number, number], smoothTime = 0.45) {
    this.x = new Spring(v[0], smoothTime);
    this.y = new Spring(v[1], smoothTime);
    this.z = new Spring(v[2], smoothTime);
  }

  setTarget(v: [number, number, number]): void { this.x.target = v[0]; this.y.target = v[1]; this.z.target = v[2]; }
  snap(v: [number, number, number]): void { this.x.snap(v[0]); this.y.snap(v[1]); this.z.snap(v[2]); }
  update(dt: number): [number, number, number] { return [this.x.update(dt), this.y.update(dt), this.z.update(dt)]; }
  atRest(eps = 0.0005): boolean { return this.x.atRest(eps) && this.y.atRest(eps) && this.z.atRest(eps); }
}
