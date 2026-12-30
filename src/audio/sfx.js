import { SFX_SPRITE } from './sfxManifest.js';
import { SynthMusic } from './music.js';

export const COIN_LADDER = [0, 2, 4, 7, 9, 12, 14, 16];

export function coinPitch(step = 0) {
  const index = Math.max(0, Math.min(COIN_LADDER.length - 1, Math.floor(step) || 0));
  return 783.99 * Math.pow(2, COIN_LADDER[index] / 12);
}

export class Sfx {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.engine = null;
    this.engineState = null;
    this.noiseBuffer = null;
    this.muted = false;
    this.volume = 0.35;
    this.musicVolume = 0.25;
    this.effectsVolume = 0.35;
    this.music = null;
    this.musicBus = null;
    this.musicVolumeBus = null;
    this.effectsBus = null;
    this.spriteData = null;
    this.spriteBuffer = null;
    this.spritePromise = null;
    this.spriteDecoding = false;
    // The starter-pack clips are loudness-normalised peaks, so trim the whole sprite bus
    // below the procedural synth and music bed instead of editing every cue individually.
    this.sampleGain = 0.5;
  }

  preload() {
    if (this.spritePromise || typeof fetch !== 'function' || typeof document === 'undefined') return;
    const url = new URL('audio/sfx.mp3', document.baseURI).href;
    this.spritePromise = fetch(url)
      .then(response => {
        if (!response.ok) throw new Error(`SFX sprite ${response.status}`);
        return response.arrayBuffer();
      })
      .then(data => {
        this.spriteData = data;
        this.decodeSprite();
      })
      .catch(() => { this.spritePromise = null; });
  }

  decodeSprite() {
    if (!this.ctx || !this.spriteData || this.spriteBuffer || this.spriteDecoding) return;
    this.spriteDecoding = true;
    let settled = false;
    const finish = buffer => {
      if (settled) return;
      settled = true;
      this.spriteDecoding = false;
      if (buffer) this.spriteBuffer = buffer;
    };
    try {
      const promise = this.ctx.decodeAudioData(this.spriteData.slice(0), buffer => finish(buffer), () => finish(null));
      if (promise && typeof promise.then === 'function') promise.then(finish).catch(() => finish(null));
    } catch {
      finish(null);
    }
  }

  // One decoded sprite buffer, one source per trigger; no per-sound network requests.
  play(clipName, { gain = 0.55, rate = 1, delay = 0 } = {}) {
    if (!this.ctx || !this.spriteBuffer) return false;
    const clip = SFX_SPRITE.clips[clipName];
    if (!clip) return false;
    if (this.muted) return true;
    const source = this.ctx.createBufferSource();
    source.buffer = this.spriteBuffer;
    source.playbackRate.value = Math.max(0.5, Math.min(2.5, rate));
    const amp = this.ctx.createGain();
    amp.gain.value = Math.max(0, gain) * this.sampleGain;
    source.connect(amp);
    amp.connect(this.effectsBus || this.master);
    const when = this.ctx.currentTime + delay;
    source.start(when, clip.start, clip.duration);
    return true;
  }

  unlock() {
    if (!this.ctx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      try {
        this.ctx = new AudioContextClass();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 1;
        this.master.connect(this.ctx.destination);
        this.effectsBus = this.ctx.createGain();
        this.effectsBus.gain.value = this.effectsVolume;
        this.effectsBus.connect(this.master);
        this.musicVolumeBus = this.ctx.createGain();
        this.musicVolumeBus.gain.value = this.musicVolume;
        this.musicVolumeBus.connect(this.master);
        this.buildEngine();
        this.preload();
        this.decodeSprite();
      } catch {
        this.ctx = null;
        return;
      }
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 1, this.ctx.currentTime, 0.02);
    }
  }

  setMusicVolume(volume) {
    this.musicVolume = Math.min(1, Math.max(0, volume));
    if (this.musicVolumeBus && this.ctx) {
      this.musicVolumeBus.gain.setTargetAtTime(this.musicVolume, this.ctx.currentTime, 0.02);
    }
  }

  setEffectsVolume(volume) {
    this.effectsVolume = Math.min(1, Math.max(0, volume));
    if (this.effectsBus && this.ctx) {
      this.effectsBus.gain.setTargetAtTime(this.effectsVolume, this.ctx.currentTime, 0.02);
    }
  }

  // Backwards-compatible combined control; new UI drives the two channels independently.
  setVolume(volume) {
    this.volume = Math.min(1, Math.max(0, volume));
    this.setMusicVolume(this.volume);
    this.setEffectsVolume(this.volume);
  }

  buildEngine() {
    const ctx = this.ctx;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 280;
    filter.Q.value = 0.7;
    const low = ctx.createOscillator();
    low.type = 'sawtooth';
    low.frequency.value = 42;
    const high = ctx.createOscillator();
    high.type = 'triangle';
    high.frequency.value = 84;
    const highGain = ctx.createGain();
    highGain.gain.value = 0.35;
    low.connect(filter);
    high.connect(highGain);
    highGain.connect(filter);
    filter.connect(gain);
    gain.connect(this.effectsBus || this.master);
    low.start();
    high.start();
    this.engine = { gain, filter, low, high };

    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = 0;
    this.musicBus.connect(this.musicVolumeBus || this.master);
  }

  setEngine(ratio, active) {
    if (!this.ctx || !this.engine) return;
    const r = Math.min(1.45, Math.max(0, ratio));
    if (this.engineState && Math.abs(this.engineState.r - r) < 0.02 && this.engineState.active === active) return;
    this.engineState = { r, active };
    const t = this.ctx.currentTime;
    const base = 40 + r * 54;
    this.engine.low.frequency.setTargetAtTime(base, t, 0.08);
    this.engine.high.frequency.setTargetAtTime(base * 2.01, t, 0.08);
    this.engine.filter.frequency.setTargetAtTime(260 + r * 620, t, 0.1);
    this.engine.gain.gain.setTargetAtTime(active ? 0.026 + r * 0.016 : 0, t, 0.12);
  }

  tone({ freq, to, dur = 0.12, type = 'sine', vol = 0.2, delay = 0 }) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (to && to !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + dur);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + Math.min(0.012, dur * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.effectsBus || this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.04);
  }

  noise({ dur = 0.3, vol = 0.25, cutoff = 900, type = 'lowpass', delay = 0, slideTo = 0 }) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    if (!this.noiseBuffer) {
      const length = Math.floor(ctx.sampleRate * 0.8);
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
      this.noiseBuffer = buffer;
    }
    const t0 = ctx.currentTime + delay;
    const source = ctx.createBufferSource();
    source.buffer = this.noiseBuffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(cutoff, t0);
    filter.Q.value = type === 'bandpass' ? 1.1 : 0.6;
    if (slideTo) filter.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), t0 + dur);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.effectsBus || this.master);
    source.start(t0);
    source.stop(t0 + dur + 0.05);
  }

  start() {
    if (this.play('start', { gain: 0.62 })) return;
    this.tone({ freq: 240, to: 720, dur: 0.28, type: 'sawtooth', vol: 0.07 });
    this.tone({ freq: 480, to: 1440, dur: 0.28, type: 'triangle', vol: 0.08 });
  }

  lane() {
    if (this.play('lane', { gain: 0.28 })) return;
    this.tone({ freq: 280, to: 390, dur: 0.06, type: 'triangle', vol: 0.045 });
  }

  coin(step = 0) {
    const index = Math.max(0, Math.min(COIN_LADDER.length - 1, Math.floor(step) || 0));
    if (this.play('coin', { gain: 0.42, rate: Math.pow(2, COIN_LADDER[index] / 12) })) return;
    const base = coinPitch(step);
    this.tone({ freq: base, to: base * 1.5, dur: 0.08, type: 'triangle', vol: 0.11 });
    this.tone({ freq: base * 1.5, to: base * 2, dur: 0.11, type: 'triangle', vol: 0.09, delay: 0.055 });
  }

  startMusic() {
    if (!this.ctx || !this.musicBus) return;
    if (this.music?.active) return;
    this.music?.destroy();
    this.music = new SynthMusic(this.ctx, this.musicBus);
    this.music.start();
    this.musicBus.gain.cancelScheduledValues(this.ctx.currentTime);
    this.musicBus.gain.setTargetAtTime(0.9, this.ctx.currentTime, 0.12);
  }

  stopMusic() {
    if (!this.music) return;
    this.music.destroy();
    if (this.ctx && this.musicBus) {
      this.musicBus.gain.cancelScheduledValues(this.ctx.currentTime);
      this.musicBus.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
    }
  }

  updateMusic(intensity = 0, boost = 0) {
    this.music?.setTargets(intensity, boost);
  }

  closeCall() {
    if (this.play('closeCall', { gain: 0.34 })) return;
    this.noise({ dur: 0.22, vol: 0.11, cutoff: 1700, type: 'bandpass' });
    this.tone({ freq: 520, to: 780, dur: 0.14, type: 'sine', vol: 0.07 });
  }

  nitro() {
    if (this.play('nitro', { gain: 0.5 })) return;
    this.tone({ freq: 360, to: 760, dur: 0.16, type: 'triangle', vol: 0.11 });
    this.noise({ dur: 0.2, vol: 0.08, cutoff: 2600, type: 'highpass' });
    this.tone({ freq: 1040, dur: 0.1, type: 'triangle', vol: 0.08, delay: 0.11 });
  }

  ammo() {
    if (this.play('ammo', { gain: 0.55 })) return;
    this.noise({ dur: 0.05, vol: 0.12, cutoff: 2200, type: 'bandpass' });
    this.tone({ freq: 320, to: 520, dur: 0.12, type: 'triangle', vol: 0.1, delay: 0.03 });
    this.tone({ freq: 780, dur: 0.1, type: 'square', vol: 0.035, delay: 0.12 });
  }

  shoot(intensity = 1) {
    if (this.play('shoot', { gain: 0.52, rate: intensity })) return;
    this.tone({ freq: 960, to: 170, dur: 0.1, type: 'sawtooth', vol: 0.11 * intensity });
    this.noise({ dur: 0.12, vol: 0.13 * intensity, cutoff: 2400, type: 'highpass' });
  }

  emptyClick() {
    if (this.play('emptyClick', { gain: 0.4 })) return;
    this.noise({ dur: 0.035, vol: 0.1, cutoff: 1800, type: 'bandpass' });
    this.tone({ freq: 240, to: 150, dur: 0.045, type: 'square', vol: 0.05 });
  }

  smash(chainHits = 1) {
    if (this.play('smash', { gain: chainHits > 1 ? 0.36 : 0.5, rate: 1 + Math.min(3, chainHits - 1) * 0.1 })) return;
    const chained = chainHits > 1;
    const pitch = 1 + (chainHits - 1) * 0.22;
    this.noise({ dur: chained ? 0.15 : 0.28, vol: chained ? 0.16 : 0.26, cutoff: 2200, type: 'lowpass', slideTo: 260 });
    this.tone({ freq: 240 * pitch, to: 70 * pitch, dur: chained ? 0.14 : 0.22, type: 'triangle', vol: 0.16 });
  }

  milestone() {
    if (this.play('milestone', { gain: 0.36 })) return;
    this.tone({ freq: 880, dur: 0.12, type: 'triangle', vol: 0.1 });
    this.tone({ freq: 1320, dur: 0.18, type: 'triangle', vol: 0.1, delay: 0.1 });
  }

  bestFell() {
    if (this.play('bestFell', { gain: 0.4 })) return;
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((freq, index) => {
      this.tone({ freq, dur: 0.16, type: 'triangle', vol: 0.11, delay: index * 0.075 });
    });
  }

  streakLost() {
    if (this.play('streakLost', { gain: 0.5 })) return;
    this.tone({ freq: 420, to: 200, dur: 0.22, type: 'sawtooth', vol: 0.06 });
  }

  boostReady() {
    if (this.play('boostReady', { gain: 0.28 })) return;
    this.tone({ freq: 740, dur: 0.1, type: 'triangle', vol: 0.11 });
    this.tone({ freq: 1110, dur: 0.16, type: 'triangle', vol: 0.11, delay: 0.09 });
  }

  boostStart() {
    if (this.play('boostStart', { gain: 0.27 })) return;
    this.tone({ freq: 180, to: 520, dur: 0.34, type: 'sawtooth', vol: 0.09 });
    this.tone({ freq: 360, to: 1040, dur: 0.34, type: 'triangle', vol: 0.08 });
    this.noise({ dur: 0.42, vol: 0.1, cutoff: 2200, type: 'highpass' });
  }

  boostEnd() {
    if (this.play('boostEnd', { gain: 0.24 })) return;
    this.tone({ freq: 420, to: 160, dur: 0.34, type: 'triangle', vol: 0.05 });
    this.noise({ dur: 0.34, vol: 0.05, cutoff: 1500, type: 'lowpass', slideTo: 420 });
  }

  multiplierUp() {
    if (this.play('multiplierUp', { gain: 0.28 })) return;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, index) => {
      this.tone({ freq, dur: 0.13, type: 'triangle', vol: 0.1, delay: index * 0.075 });
    });
  }

  rankUp() {
    if (this.play('rankUp', { gain: 0.4 })) return;
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((freq, index) => {
      this.tone({ freq, dur: 0.14, type: 'triangle', vol: 0.1, delay: index * 0.055 });
    });
    this.tone({ freq: 261.6, to: 523.2, dur: 0.32, type: 'sawtooth', vol: 0.04 });
    this.noise({ dur: 0.28, vol: 0.08, cutoff: 2600, type: 'highpass' });
  }

  shieldUp() {
    if (this.play('shieldUp', { gain: 0.55 })) return;
    this.tone({ freq: 660, dur: 0.12, type: 'sine', vol: 0.1 });
    this.tone({ freq: 990, dur: 0.16, type: 'sine', vol: 0.1, delay: 0.08 });
    this.tone({ freq: 1320, dur: 0.22, type: 'triangle', vol: 0.08, delay: 0.16 });
  }

  shieldBreak() {
    if (this.play('shieldBreak', { gain: 0.62 })) return;
    this.noise({ dur: 0.16, vol: 0.12, cutoff: 3200, type: 'highpass' });
    this.tone({ freq: 760, to: 300, dur: 0.2, type: 'triangle', vol: 0.1 });
  }

  setPiece() {
    if (this.play('setPiece', { gain: 0.38 })) return;
    this.tone({ freq: 392, to: 784, dur: 0.22, type: 'triangle', vol: 0.09 });
    this.tone({ freq: 587.3, dur: 0.18, type: 'triangle', vol: 0.08, delay: 0.14 });
  }

  jump() {
    if (this.play('jump', { gain: 0.55 })) return;
    this.tone({ freq: 220, to: 880, dur: 0.3, type: 'triangle', vol: 0.1 });
    this.noise({ dur: 0.32, vol: 0.09, cutoff: 1400, type: 'bandpass', slideTo: 3000 });
  }

  crash() {
    if (this.play('crash', { gain: 0.75 })) return;
    this.noise({ dur: 0.5, vol: 0.36, cutoff: 1500, type: 'lowpass', slideTo: 180 });
    this.tone({ freq: 170, to: 42, dur: 0.55, type: 'sawtooth', vol: 0.2 });
    this.tone({ freq: 90, to: 34, dur: 0.6, type: 'square', vol: 0.09, delay: 0.02 });
  }

  bossPhase() {
    if (this.play('bossPhase', { gain: 0.55 })) return;
    this.tone({ freq: 110, to: 440, dur: 0.55, type: 'sawtooth', vol: 0.08 });
    this.noise({ dur: 0.5, vol: 0.06, cutoff: 1800, type: 'bandpass', slideTo: 400 });
  }

  synergy() {
    if (this.play('synergy', { gain: 0.38 })) return;
    this.tone({ freq: 440, to: 880, dur: 0.18, type: 'triangle', vol: 0.09 });
    this.tone({ freq: 660, dur: 0.15, type: 'triangle', vol: 0.08, delay: 0.12 });
  }

  ice() {
    if (this.play('ice', { gain: 0.5 })) return;
    this.noise({ dur: 0.28, vol: 0.07, cutoff: 2600, type: 'highpass' });
    this.tone({ freq: 1480, to: 740, dur: 0.22, type: 'sine', vol: 0.05 });
  }

  geyser() {
    if (this.play('geyser', { gain: 0.55 })) return;
    this.noise({ dur: 0.4, vol: 0.2, cutoff: 900, type: 'lowpass', slideTo: 200 });
    this.tone({ freq: 180, to: 55, dur: 0.35, type: 'sawtooth', vol: 0.12 });
  }

  debris() {
    if (this.play('debris', { gain: 0.55 })) return;
    this.noise({ dur: 0.2, vol: 0.2, cutoff: 600, type: 'lowpass' });
    this.tone({ freq: 150, to: 48, dur: 0.2, type: 'triangle', vol: 0.14 });
  }

  tank() {
    if (this.play('tank', { gain: 0.58 })) return;
    this.noise({ dur: 0.3, vol: 0.22, cutoff: 1400, type: 'lowpass', slideTo: 200 });
    this.tone({ freq: 120, to: 40, dur: 0.3, type: 'sawtooth', vol: 0.14 });
  }

  uiClick() {
    if (this.play('uiClick', { gain: 0.32 })) return;
    this.tone({ freq: 520, to: 390, dur: 0.045, type: 'triangle', vol: 0.05 });
  }

  uiSelect() {
    if (this.play('uiSelect', { gain: 0.4 })) return;
    this.tone({ freq: 440, to: 660, dur: 0.12, type: 'triangle', vol: 0.07 });
  }

  uiError() {
    if (this.play('uiError', { gain: 0.42 })) return;
    this.tone({ freq: 190, to: 140, dur: 0.16, type: 'square', vol: 0.05 });
  }
}
