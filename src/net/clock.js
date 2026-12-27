export class ServerClock {
  constructor(nowLocal = () => Date.now()) {
    this.nowLocal = nowLocal;
    this.offsetMs = 0;
    this.rttMs = 0;
    this.synced = false;
  }

  now() {
    return this.nowLocal() + this.offsetMs;
  }

  setOffset(offsetMs, rttMs = 0) {
    this.offsetMs = Number(offsetMs) || 0;
    this.rttMs = Number(rttMs) || 0;
    this.synced = true;
  }

  async sync(probe, samples = 3) {
    let best = null;
    for (let sample = 0; sample < samples; sample += 1) {
      const start = this.nowLocal();
      const serverMs = Number(await probe());
      const end = this.nowLocal();
      if (!Number.isFinite(serverMs)) continue;
      const rttMs = end - start;
      const offsetMs = serverMs - (start + end) / 2;
      if (!best || rttMs < best.rttMs) best = { offsetMs, rttMs };
    }
    if (best) this.setOffset(best.offsetMs, best.rttMs);
    return best ?? { offsetMs: 0, rttMs: 0 };
  }
}
