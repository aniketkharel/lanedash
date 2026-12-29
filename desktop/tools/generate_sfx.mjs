import { mkdir, writeFile } from "node:fs/promises";

// Original arcade SFX, based on Scattershift's existing synth and noise approach.
const rate = 44100;
const folder = new URL("../assets/audio/", import.meta.url);
await mkdir(folder, { recursive: true });
let seed = 91;
const random = () => ((seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296) * 2 - 1;
const sine = phase => Math.sin(phase);
const triangle = phase => Math.asin(Math.sin(phase)) * 2 / Math.PI;
const saw = phase => 2 * (phase / (2 * Math.PI) - Math.floor(phase / (2 * Math.PI) + 0.5));
const envelope = (t, duration, attack = 0.006) => Math.min(1, t / attack) * Math.pow(Math.max(0, 1 - t / duration), 2.2);
function mix(duration, layers) {
  const samples = new Float32Array(Math.ceil(duration * rate));
  for (const layer of layers) {
    let phase = 0, low = 0, slow = 0;
    const offset = Math.round((layer.delay || 0) * rate);
    for (let i = 0; i < Math.floor(layer.duration * rate); i++) {
      const t = i / rate, ratio = t / layer.duration;
      let value;
      if (layer.wave === "noise") {
        const noise = random();
        const cutoff = layer.from * Math.pow(layer.to / layer.from, ratio);
        low += (noise - low) * (1 - Math.exp(-2 * Math.PI * cutoff / rate));
        slow += (low - slow) * 0.018;
        value = layer.high ? noise - low : low - slow * 0.35;
      } else {
        phase += 2 * Math.PI * layer.from * Math.pow(layer.to / layer.from, ratio) / rate;
        value = (layer.wave === "saw" ? saw : layer.wave === "triangle" ? triangle : sine)(phase);
      }
      samples[offset + i] += value * layer.gain * envelope(t, layer.duration, layer.attack);
    }
  }
  return samples;
}
const tone = (from, to, duration, gain, wave = "triangle", delay = 0) => ({ from, to, duration, gain, wave, delay });
const noise = (from, to, duration, gain, high = false) => ({ from, to, duration, gain, wave: "noise", high });
async function save(name, samples) {
  const bytes = Buffer.alloc(44 + samples.length * 2);
  bytes.write("RIFF"); bytes.writeUInt32LE(bytes.length - 8, 4); bytes.write("WAVEfmt ", 8);
  bytes.writeUInt32LE(16, 16); bytes.writeUInt16LE(1, 20); bytes.writeUInt16LE(1, 22);
  bytes.writeUInt32LE(rate, 24); bytes.writeUInt32LE(rate * 2, 28); bytes.writeUInt16LE(2, 32); bytes.writeUInt16LE(16, 34);
  bytes.write("data", 36); bytes.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((v, i) => bytes.writeInt16LE(Math.round(Math.tanh(v) * 32767), 44 + i * 2));
  await writeFile(new URL(name + ".wav", folder), bytes);
}
const effects = {
  coin: [0.19, [tone(780, 1150, 0.095, 0.30), tone(1160, 1550, 0.11, 0.24, "triangle", 0.06)]],
  nitro: [0.25, [tone(360, 760, 0.18, 0.30), tone(1040, 1040, 0.13, 0.19, "triangle", 0.11), noise(2600, 3500, 0.24, 0.22, true)]],
  ammo: [0.24, [noise(1800, 900, 0.09, 0.42), tone(320, 520, 0.13, 0.27, "triangle", 0.035), tone(780, 780, 0.10, 0.16, "saw", 0.12)]],
  shot: [0.19, [tone(1300, 140, 0.13, 0.42, "saw"), tone(180, 55, 0.17, 0.28, "sine"), noise(6400, 900, 0.15, 0.52, true)]],
  empty: [0.065, [tone(240, 150, 0.055, 0.25, "saw"), noise(2600, 1800, 0.06, 0.3)]],
  smash: [0.42, [noise(6500, 220, 0.40, 0.72), tone(240, 55, 0.30, 0.44), tone(1180, 260, 0.20, 0.18, "saw")]],
  crash: [0.72, [noise(3200, 120, 0.72, 0.80), tone(175, 35, 0.63, 0.55, "saw"), tone(91, 30, 0.68, 0.42, "sine")]],
  shield: [0.32, [tone(850, 310, 0.27, 0.32), noise(4000, 1300, 0.28, 0.27, true)]],
  perk: [0.48, [tone(523, 523, 0.17, 0.26), tone(659, 659, 0.17, 0.25, "triangle", 0.08), tone(784, 784, 0.20, 0.24, "triangle", 0.16), tone(1047, 1047, 0.23, 0.28, "triangle", 0.24)]],
  jump: [0.34, [tone(220, 880, 0.33, 0.31), noise(1400, 3000, 0.33, 0.24)]],
  close: [0.24, [noise(1700, 3800, 0.24, 0.28, true), tone(520, 780, 0.17, 0.19)]],
  menu: [0.10, [tone(280, 420, 0.10, 0.16)]],
};
for (const [name, [duration, layers]] of Object.entries(effects)) await save(name, mix(duration, layers));
const motor = new Float32Array(rate);
for (let i = 0; i < rate; i++) {
  const phase = 2 * Math.PI * 45 * i / rate;
  motor[i] = 0.18 * sine(phase) + 0.11 * sine(phase * 2) + 0.06 * sine(phase * 3)
    + 0.035 * sine(phase * 5) + 0.017 * sine(phase * 9);
}
await save("engine", motor);

