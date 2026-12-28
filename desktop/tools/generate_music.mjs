// Generates four phase-aligned synthwave loop stems (120 BPM, 8 s) for DynamicAudioManager.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SR = 44100;
const BEAT = 0.5;
const BARS = 4;
const LENGTH = BARS * 4 * BEAT; // 8 seconds
const N = Math.round(SR * LENGTH);
const OUT = resolve(dirname(fileURLToPath(import.meta.url)), '../assets/audio/music');
mkdirSync(OUT, { recursive: true });

const chords = [
  { root: 55.0, notes: [220.0, 261.63, 329.63, 440.0] },   // Am
  { root: 43.65, notes: [174.61, 220.0, 261.63, 349.23] },  // F
  { root: 65.41, notes: [261.63, 329.63, 392.0, 523.25] },  // C
  { root: 49.0, notes: [196.0, 246.94, 293.66, 392.0] },    // G
];
const leadNotes = [440, 523.25, 493.88, 392, 440, 523.25, 659.25, 587.33, 523.25, 440, 392, 329.63, 392, 440, 523.25, 440];

function buf() { return new Float32Array(N); }
function idx(sec) { return ((Math.floor(sec * SR) % N) + N) % N; }
function hash(n) { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

function triangle(phase) { return 2 * Math.abs(2 * (phase - Math.floor(phase + 0.5))) - 1; }
function saw(phase) { return 2 * (phase - Math.floor(phase + 0.5)); }
function square(phase) { return phase - Math.floor(phase) < 0.5 ? 1 : -1; }
function addNote(dst, start, dur, freq, amp, fn, attack = 0.008, release = 0.12, detune = 0) {
  const s0 = Math.floor(start * SR);
  const count = Math.floor(dur * SR);
  for (let i = 0; i < count; i++) {
    const t = i / SR;
    const env = Math.min(1, t / attack) * Math.max(0, Math.min(1, (dur - t) / release));
    const phase = (start + t) * (freq + detune);
    const v = fn(phase + 0.25) * amp * env;
    dst[(s0 + i) % N] += v;
  }
}
function noiseBurst(dst, start, dur, amp, decay, filter = 0.3) {
  const s0 = Math.floor(start * SR);
  const count = Math.floor(dur * SR);
  let prev = 0;
  for (let i = 0; i < count; i++) {
    const t = i / SR;
    const white = hash((s0 + i) * 0.37) * 2 - 1;
    prev += (white - prev) * filter;
    const env = Math.exp(-t / decay) * Math.min(1, t / 0.002);
    dst[(s0 + i) % N] += prev * amp * env;
  }
}
function kick(dst, start, amp) {
  const s0 = Math.floor(start * SR);
  const count = Math.floor(0.22 * SR);
  let phase = 0;
  for (let i = 0; i < count; i++) {
    const t = i / SR;
    const f = 46 + 120 * Math.exp(-t * 36);
    phase += f / SR;
    const env = Math.exp(-t * 13);
    dst[(s0 + i) % N] += Math.sin(phase * Math.PI * 2) * amp * env;
  }
}
function master(src, gain = 1) {
  let peak = 0;
  for (let i = 0; i < N; i++) { peak = Math.max(peak, Math.abs(src[i])); }
  const scale = peak > 0.92 ? 0.92 / peak : 1;
  const out = new Float32Array(N);
  for (let i = 0; i < N; i++) out[i] = Math.max(-1, Math.min(1, src[i] * gain * scale));
  return out;
}
function writeWav(name, mono) {
  const data = Buffer.alloc(N * 2);
  for (let i = 0; i < N; i++) data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, mono[i])) * 32767), i * 2);
  const header = Buffer.alloc(44);
  header.write('RIFF', 0); header.writeUInt32LE(36 + data.length, 4); header.write('WAVE', 8);
  header.write('fmt ', 12); header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20); header.writeUInt16LE(1, 22);
  header.writeUInt32LE(SR, 24); header.writeUInt32LE(SR * 2, 28); header.writeUInt16LE(2, 32); header.writeUInt16LE(16, 34);
  header.write('data', 36); header.writeUInt32LE(data.length, 40);
  writeFileSync(resolve(OUT, name), Buffer.concat([header, data]));
  console.log('wrote', name, mono.length);
}

// Bass stem: driving eighth-note saw bass with a sidechain pulse.
const bass = buf();
for (let bar = 0; bar < BARS; bar++) {
  const chord = chords[bar % chords.length];
  for (let beat = 0; beat < 4; beat++) {
    for (let half = 0; half < 2; half++) {
      const start = bar * 2.0 + beat * BEAT + half * 0.25;
      const freq = chord.root * (half === 1 && beat === 3 ? 2 : 1);
      const amp = (0.42 - 0.08 * Math.max(0, Math.sin(start * 2 * Math.PI / BEAT)));
      addNote(bass, start, 0.23, freq, amp, saw, 0.006, 0.07, -0.4);
      addNote(bass, start, 0.23, freq, amp * 0.6, triangle, 0.006, 0.07, 0.2);
    }
  }
}
writeWav('stem_bass.wav', master(bass, 0.85));

// Drums stem: four-on-the-floor kick, claps on 2/4 and eighth hats.
const drums = buf();
for (let beat = 0; beat < BARS * 4; beat++) {
  const start = beat * BEAT;
  kick(drums, start, 0.62);
  if (beat % 4 === 1 || beat % 4 === 3) {
    noiseBurst(drums, start, 0.20, 0.42, 0.06, 0.55);
    noiseBurst(drums, start + 0.012, 0.16, 0.20, 0.045, 0.7);
  }
  for (let h = 0; h < 2; h++) {
    noiseBurst(drums, start + h * 0.25, 0.06, h === 0 ? 0.16 : 0.10, 0.015, 0.95);
  }
}
writeWav('stem_drums.wav', master(drums, 0.92));

// Arp stem: 16th-note chord arpeggio in a bright triangle/square voice.
const arp = buf();
const arpPattern = [0, 1, 2, 3, 2, 1, 2, 3];
for (let bar = 0; bar < BARS; bar++) {
  const chord = chords[bar % chords.length];
  for (let step = 0; step < 16; step++) {
    const start = bar * 2.0 + step * 0.125;
    const freq = chord.notes[arpPattern[step % arpPattern.length]] * (step % 8 === 7 ? 2 : 1);
    addNote(arp, start, 0.115, freq, 0.20, triangle, 0.004, 0.055, 0.5);
    addNote(arp, start, 0.115, freq, 0.08, square, 0.004, 0.05, -0.2);
  }
}
writeWav('stem_arp.wav', master(arp, 0.85));

// Lead stem: simple eighth-note synth melody with vibrato, enters at X5/Fever.
const lead = buf();
for (let i = 0; i < 32; i++) {
  const start = i * 0.25;
  const freq = leadNotes[i % leadNotes.length] * (i >= 16 && i % 8 >= 6 ? 0.5 : 1);
  addNote(lead, start, 0.23, freq, 0.20, saw, 0.025, 0.10, 0.0);
  addNote(lead, start, 0.23, freq * 1.006, 0.10, triangle, 0.025, 0.10, 0.0);
}
writeWav('stem_lead.wav', master(lead, 0.78));
