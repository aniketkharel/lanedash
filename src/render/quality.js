export class AdaptiveQuality {
  constructor() {
    this.scale = 1;
    this.warmup = 1.5;
    this.reset();
  }

  reset() {
    this.elapsed = 0;
    this.frames = 0;
    this.fastWindows = 0;
  }

  sample(dt) {
    if (!(dt > 0 && dt <= 0.1)) return false;
    // First-load shader/font work often stutters; do not let that transient lower the resolution.
    if (this.warmup > 0) {
      this.warmup = Math.max(0, this.warmup - dt);
      return false;
    }
    this.elapsed += dt;
    this.frames += 1;
    if (this.elapsed < 2) return false;
    const fps = this.frames / this.elapsed;
    this.elapsed = 0;
    this.frames = 0;
    const previous = this.scale;
    if (fps < 43) {
      this.scale = Math.max(0.5, this.scale - 0.15);
      this.fastWindows = 0;
    } else if (fps > 56) {
      this.fastWindows += 1;
      if (this.fastWindows >= 4) {
        this.scale = Math.min(1, this.scale + 0.1);
        this.fastWindows = 0;
      }
    } else this.fastWindows = 0;
    return previous !== this.scale;
  }
}
