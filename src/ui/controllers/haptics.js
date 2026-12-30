import { loadHaptics, saveHaptics } from '../../core/storage.js';

const PULSES = { coin: 25, closeCall: 35, hit: 60, crash: 110 };

export class Haptics {
  constructor() {
    const hasVibration = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
    const coarsePointer = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;
    this.supported = hasVibration && (navigator.maxTouchPoints > 0 || Boolean(coarsePointer));
    this.enabled = loadHaptics();
    this.lastPulse = -Infinity;
  }

  setEnabled(enabled) {
    this.enabled = enabled;
    saveHaptics(enabled);
    if (!enabled) this.cancel();
  }

  pulse(kind) {
    if (!this.supported || !this.enabled) return;
    const duration = PULSES[kind];
    if (!duration) return;
    const now = performance.now();
    if (kind !== 'crash' && now - this.lastPulse < 100) return;
    this.lastPulse = now;
    try { navigator.vibrate(duration); } catch { return; }
  }

  cancel() {
    if (this.supported && Number.isFinite(this.lastPulse)) {
      try { navigator.vibrate(0); } catch { /* Some devices block vibration. */ }
    }
    this.lastPulse = -Infinity;
  }
}
