// Adaptive procedural synthwave score. Everything is scheduled on the existing Web Audio
// context, so the whole soundtrack adds zero bytes to the PWA cache.

const STEP_DURATION = 60 / 108 / 4;
const STEPS_PER_BAR = 16;

const CHORDS = [
  { root: 110.0, notes: [110.0, 130.81, 164.81, 196.0] }, // Am7
  { root: 87.31, notes: [87.31, 110.0, 130.81, 164.81] }, // Fmaj7
  { root: 130.81, notes: [130.81, 164.81, 196.0, 246.94] }, // Cmaj7
  { root: 98.0, notes: [98.0, 123.47, 146.83, 196.0] }, // G
];

const BASS_PATTERN = new Map([
  [0, 0], [2, 0], [3, 12], [4, 0], [6, 0], [8, 0],
  [10, 0], [11, 7], [12, 0], [14, 0], [15, 12],
]);

const ARP_PATTERN = [0, 2, 1, 3, 2, 4, 3, 5, 4, 2, 5, 3, 6, 4, 7, 5];

const LEAD_PATTERNS = [
  [[0, 659.25], [6, 523.25], [8, 587.33], [12, 659.25]],
  [[0, 523.25], [6, 440.0], [8, 523.25], [12, 659.25]],
  [[0, 783.99], [6, 659.25], [8, 783.99], [12, 659.25]],
  [[0, 587.33], [6, 493.88], [8, 587.33], [12, 783.99]],
];

export class SynthMusic {
  constructor(ctx, output) {
    this.ctx = ctx;
    this.output = output;
    this.active = false;
    this.step = 0;
    this.nextTime = 0;
    this.intensity = 0;
    this.targetIntensity = 0;
    this.boost = 0;
    this.targetBoost = 0;
    this.timer = 0;
    this.noise = this.createNoise();
    this.duck = ctx.createGain();
    this.duck.gain.value = 1;
    this.duck.connect(output);
    this.delay = ctx.createDelay(0.6);
    this.delay.delayTime.value = STEP_DURATION * 3;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.3;
    const tone = ctx.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = 2400;
    this.delay.connect(tone);
    tone.connect(feedback);
    feedback.connect(this.delay);
    const wet = ctx.createGain();
    wet.gain.value = 0.34;
    tone.connect(wet);
    wet.connect(output);
    this.wired = [this.duck, this.delay, tone, feedback, wet];
  }

  createNoise() {
    const length = Math.floor(this.ctx.sampleRate * 0.6);
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < length; index += 1) data[index] = Math.random() * 2 - 1;
    return buffer;
  }

  start() {
    this.active = true;
    this.step = 0;
    this.nextTime = this.ctx.currentTime + 0.08;
    this.timer = window.setInterval(() => this.tick(), 80);
    this.tick();
  }

  stop() {
    this.active = false;
    window.clearInterval(this.timer);
  }

  destroy() {
    this.stop();
    for (const node of this.wired) {
      try { node.disconnect(); } catch {}
    }
    this.output = null;
  }

  setTargets(intensity = 0, boost = 0) {
    this.targetIntensity = Math.max(0, Math.min(1, intensity));
    this.targetBoost = boost ? 1 : 0;
  }

  tick() {
    if (!this.active) return;
    const ctx = this.ctx;
    this.intensity += (this.targetIntensity - this.intensity) * 0.25;
    this.boost += (this.targetBoost - this.boost) * 0.3;
    const now = ctx.currentTime;
    if (this.nextTime < now) this.nextTime = now + 0.05;
    while (this.nextTime < now + 0.35) {
      this.scheduleStep(this.step, this.nextTime);
      this.step += 1;
      this.nextTime += STEP_DURATION;
    }
  }

  scheduleStep(step, time) {
    const bar = Math.floor(step / STEPS_PER_BAR);
    const s = step % STEPS_PER_BAR;
    const chordIndex = bar % CHORDS.length;
    const chord = CHORDS[chordIndex];
    const duration = STEP_DURATION;
    const intensity = this.intensity;
    const boost = this.boost;

    if (s === 0) {
      this.pad(time, chord, duration * STEPS_PER_BAR, intensity, boost);
      if (bar === 0) this.crash(time);
    }

    if (s % 4 === 0) {
      this.kick(time, bar % 8 === 7 && s === 0 ? 0.5 : 0);
    }
    if (s === 4 || s === 12) this.snare(time, 0.085 + intensity * 0.035);
    if (bar % 8 === 7 && (s === 14 || s === 15)) this.snare(time, 0.055);

    if (s % 2 === 0) {
      this.hat(time, false, 0.028 + intensity * 0.018);
      if (s % 4 === 2) this.hat(time, true, 0.024 + boost * 0.032);
    } else if (intensity > 0.3) {
      this.hat(time, false, 0.012 + intensity * 0.012);
    }

    const bassOffset = BASS_PATTERN.get(s);
    if (bassOffset !== undefined) {
      this.bass(time, chord.root * Math.pow(2, bassOffset / 12), duration, intensity);
    }

    const arpGain = 0.012 + intensity * 0.036 + boost * 0.014;
    if (s % 2 === 0 || intensity > 0.22) {
      const arpNotes = chord.notes.map(note => note * 2).concat(chord.notes.map(note => note * 4));
      const index = ARP_PATTERN[s] % arpNotes.length;
      this.pluck(time, arpNotes[index], duration * 1.35, arpGain);
      if (boost > 0.45 && s % 4 === 2) {
        this.pluck(time, arpNotes[index] * 2, duration * 0.9, arpGain * 0.45);
      }
    }

    const leadLevel = Math.max(0, Math.min(1, (intensity - 0.18) / 0.55));
    if (leadLevel > 0.02) {
      const pattern = LEAD_PATTERNS[chordIndex];
      const note = pattern.find(([atStep]) => atStep === s);
      if (note) {
        const next = pattern.find(([atStep]) => atStep > s);
        const length = ((next ? next[0] : STEPS_PER_BAR) - s) * duration;
        this.lead(time, note[1], length * 0.92, 0.034 * leadLevel);
      }
    }
  }

  duckAt(time) {
    this.duck.gain.setValueAtTime(0.58, time);
    this.duck.gain.linearRampToValueAtTime(1, time + 0.19);
  }

  kick(time, extra) {
    const ctx = this.ctx;
    this.duckAt(time);
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(148, time);
    osc.frequency.exponentialRampToValueAtTime(44, time + 0.13);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.3 + extra, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.25);
    osc.connect(gain);
    gain.connect(this.output);
    osc.start(time);
    osc.stop(time + 0.27);
  }

  noiseHit(time, filterType, frequency, q, gainValue, decay) {
    const ctx = this.ctx;
    const source = ctx.createBufferSource();
    source.buffer = this.noise;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(frequency, time);
    filter.Q.value = q;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainValue, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + decay);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.output);
    source.start(time, Math.random() * 0.2, decay + 0.04);
  }

  snare(time, level) {
    this.noiseHit(time, 'bandpass', 1850, 0.7, level, 0.14);
    const ctx = this.ctx;
    const body = ctx.createOscillator();
    body.type = 'triangle';
    body.frequency.setValueAtTime(185, time);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(level * 0.55, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.09);
    body.connect(gain);
    gain.connect(this.output);
    body.start(time);
    body.stop(time + 0.1);
  }

  hat(time, open, level) {
    this.noiseHit(time, 'highpass', open ? 6200 : 7600, 0.6, level, open ? 0.13 : 0.035);
  }

  crash(time) {
    this.noiseHit(time, 'highpass', 4200, 0.5, 0.09, 0.6);
  }

  bass(time, freq, duration, intensity) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(freq, time);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 1.4;
    filter.frequency.setValueAtTime(520 + intensity * 280, time);
    filter.frequency.exponentialRampToValueAtTime(175, time + duration * 1.4);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(0.105 + intensity * 0.025, time + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration * 1.75);
    const subGain = ctx.createGain();
    subGain.gain.value = 0.5;
    osc.connect(filter);
    sub.connect(subGain);
    subGain.connect(filter);
    filter.connect(gain);
    gain.connect(this.output);
    osc.start(time);
    sub.start(time);
    osc.stop(time + duration * 1.9);
    sub.stop(time + duration * 1.9);
  }

  pad(time, chord, duration, intensity, boost) {
    const ctx = this.ctx;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 0.7;
    const cutoff = 560 + intensity * 760 + boost * 460;
    filter.frequency.setValueAtTime(cutoff, time);
    filter.frequency.linearRampToValueAtTime(cutoff * 1.18, time + duration * 0.55);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(0.036, time + 0.32);
    gain.gain.setValueAtTime(0.036, time + duration - 0.25);
    gain.gain.linearRampToValueAtTime(0.0001, time + duration + 0.45);
    filter.connect(gain);
    gain.connect(this.duck);
    for (const note of chord.notes) {
      for (const detune of [-7, 7]) {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(note, time);
        osc.detune.setValueAtTime(detune, time);
        const voice = ctx.createGain();
        voice.gain.value = 0.25;
        osc.connect(voice);
        voice.connect(filter);
        osc.start(time);
        osc.stop(time + duration + 0.5);
      }
    }
  }

  pluck(time, freq, duration, level) {
    const ctx = this.ctx;
    for (const [type, mix] of [['triangle', 1], ['sawtooth', 0.25]]) {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, time);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2200 + this.boost * 1600, time);
      filter.frequency.exponentialRampToValueAtTime(900, time + duration);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(level * mix, time + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.duck);
      gain.connect(this.delay);
      osc.start(time);
      osc.stop(time + duration + 0.03);
    }
  }

  lead(time, freq, duration, level) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);
    const second = ctx.createOscillator();
    second.type = 'triangle';
    second.frequency.setValueAtTime(freq * 0.5, time);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1500 + this.intensity * 900 + this.boost * 600, time);
    filter.Q.value = 1.1;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(level, time + 0.025);
    gain.gain.setValueAtTime(level * 0.8, time + Math.max(0.03, duration - 0.1));
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration + 0.12);
    const subGain = ctx.createGain();
    subGain.gain.value = 0.35;
    osc.connect(filter);
    second.connect(subGain);
    subGain.connect(filter);
    filter.connect(gain);
    gain.connect(this.duck);
    gain.connect(this.delay);
    osc.start(time);
    second.start(time);
    osc.stop(time + duration + 0.16);
    second.stop(time + duration + 0.16);
  }
}
