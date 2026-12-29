import { lerp } from './utils.js';

export const DAY_CYCLE_SECONDS = 150;

export const CYCLE_PHASES = ['night', 'dawn', 'day', 'dusk'];

const KEYFRAMES = [
  {
    name: 'night',
    sky1: 0x04050d,
    sky2: 0x08091d,
    sky3: 0x151031,
    sky4: 0x321949,
    sky5: 0x5a2858,
    sky6: 0x8e4068,
    belowTop: 0x30283d,
    belowBottom: 0x03040a,
    sunTop: 0xff5b8d,
    sunMid: 0xff9c80,
    sunBottom: 0xfff0b4,
    sunRadius: 0.112,
    sunLift: 0.065,
    sunStripes: 1,
    starAlpha: 1,
    haloAlpha: 0.18,
    glowAlpha: 1,
    windowAlpha: 1,
    hazeAlpha: 0.09,
    cloudAlpha: 0,
    haloColor: 0xff80aa,
    glowColor: 0xff6996,
    glowColor2: 0xac52aa,
    cityFar: 0x2a1c50,
    cityNear: 0x0b0f23,
    hazeColor: 0xff6ea0,
    cloudColor: 0xffffff,
    fogColor: 0x30283d,
    fogNear: 72,
    fogFar: 225,
    groundColor: 0x303936,
    roadsideColor: 0x9b91b2,
    ridgeColor: 0x3b344c,
    roadBoost: 1,
    edgeColor: 0x3af2d8,
    guardColor: 0x101624,
    capColor: 0x1f8e92,
    dashColor: 0xb9c6d8,
    hemiSky: 0xb9dcff,
    hemiGround: 0x3a1f52,
    hemiIntensity: 1.45,
    keyColor: 0xfff0dc,
    keyIntensity: 2.4,
    rimColor: 0xff5fa2,
    rimIntensity: 1.15,
    fillColor: 0x66d9ff,
    fillIntensity: 0.45,
  },
  {
    name: 'dawn',
    sky1: 0x15214f,
    sky2: 0x2f2a6f,
    sky3: 0x6a3a80,
    sky4: 0xb94c78,
    sky5: 0xef7a6e,
    sky6: 0xffc884,
    belowTop: 0x574958,
    belowBottom: 0x070812,
    sunTop: 0xff8c68,
    sunMid: 0xffbc78,
    sunBottom: 0xfff2b4,
    sunRadius: 0.132,
    sunLift: 0.012,
    sunStripes: 0.5,
    starAlpha: 0.16,
    haloAlpha: 0.12,
    glowAlpha: 0.9,
    windowAlpha: 0.5,
    hazeAlpha: 0.12,
    cloudAlpha: 0.25,
    haloColor: 0xffc48f,
    glowColor: 0xffad6b,
    glowColor2: 0xd96a8f,
    cityFar: 0x4a3166,
    cityNear: 0x18152e,
    hazeColor: 0xffb07a,
    cloudColor: 0xffc7b5,
    fogColor: 0x574958,
    fogNear: 76,
    fogFar: 230,
    groundColor: 0x56584e,
    roadsideColor: 0xd9bec0,
    ridgeColor: 0x74627a,
    roadBoost: 1.1,
    edgeColor: 0x54ead6,
    guardColor: 0x1a1b31,
    capColor: 0x3b8990,
    dashColor: 0xd4c8c8,
    hemiSky: 0xffd9c4,
    hemiGround: 0x5a3350,
    hemiIntensity: 1.65,
    keyColor: 0xffb47e,
    keyIntensity: 2.5,
    rimColor: 0xff7aa8,
    rimIntensity: 1.0,
    fillColor: 0xb495ff,
    fillIntensity: 0.4,
  },
  {
    name: 'day',
    sky1: 0x1d5fc9,
    sky2: 0x2f7fde,
    sky3: 0x4fa6ee,
    sky4: 0x7fc8f7,
    sky5: 0xb3e0fb,
    sky6: 0xfff0cf,
    belowTop: 0x81959b,
    belowBottom: 0x060b14,
    sunTop: 0xfff8e0,
    sunMid: 0xffe28f,
    sunBottom: 0xffc466,
    sunRadius: 0.078,
    sunLift: 0.16,
    sunStripes: 0,
    starAlpha: 0,
    haloAlpha: 0.1,
    glowAlpha: 0.55,
    windowAlpha: 0.14,
    hazeAlpha: 0.2,
    cloudAlpha: 0.55,
    haloColor: 0xfff4d0,
    glowColor: 0xffe9a8,
    glowColor2: 0xbfe9ff,
    cityFar: 0x7ea9d8,
    cityNear: 0x2c466e,
    hazeColor: 0xfff2cf,
    cloudColor: 0xffffff,
    fogColor: 0x81959b,
    fogNear: 85,
    fogFar: 250,
    groundColor: 0x687c6d,
    roadsideColor: 0xe1ecda,
    ridgeColor: 0x8296a4,
    roadBoost: 2.1,
    edgeColor: 0x2ed3c7,
    guardColor: 0x24354f,
    capColor: 0x36a5a2,
    dashColor: 0xe8f1fb,
    hemiSky: 0xe8f5ff,
    hemiGround: 0xa5917a,
    hemiIntensity: 2.05,
    keyColor: 0xfffaf0,
    keyIntensity: 2.8,
    rimColor: 0xffe3bb,
    rimIntensity: 0.5,
    fillColor: 0xd2ebff,
    fillIntensity: 0.7,
  },
  {
    name: 'dusk',
    sky1: 0x1a1548,
    sky2: 0x3e2467,
    sky3: 0x7f3a82,
    sky4: 0xc84b7d,
    sky5: 0xf2766f,
    sky6: 0xffc67e,
    belowTop: 0x51404e,
    belowBottom: 0x08060f,
    sunTop: 0xff5c80,
    sunMid: 0xff9a6a,
    sunBottom: 0xffe5a2,
    sunRadius: 0.13,
    sunLift: 0.02,
    sunStripes: 0.85,
    starAlpha: 0.25,
    haloAlpha: 0.15,
    glowAlpha: 1,
    windowAlpha: 0.8,
    hazeAlpha: 0.12,
    cloudAlpha: 0.18,
    haloColor: 0xff9a8a,
    glowColor: 0xff866b,
    glowColor2: 0xc25a9e,
    cityFar: 0x4d2e63,
    cityNear: 0x1a1330,
    hazeColor: 0xff9c7a,
    cloudColor: 0xffb7a0,
    fogColor: 0x51404e,
    fogNear: 76,
    fogFar: 230,
    groundColor: 0x536054,
    roadsideColor: 0xe6c6b7,
    ridgeColor: 0x68556c,
    roadBoost: 1.18,
    edgeColor: 0x48e8d2,
    guardColor: 0x1f1830,
    capColor: 0x367f90,
    dashColor: 0xe2cfc9,
    hemiSky: 0xffd9c2,
    hemiGround: 0x4a2a52,
    hemiIntensity: 1.6,
    keyColor: 0xffb37a,
    keyIntensity: 2.6,
    rimColor: 0xff6fa8,
    rimIntensity: 1.0,
    fillColor: 0xa78bff,
    fillIntensity: 0.4,
  },
];

const COLOR_KEYS = new Set(
  Object.keys(KEYFRAMES[0]).filter((key) => typeof KEYFRAMES[0][key] === 'number' && /Color|^sky|^sun(Top|Mid|Bottom)|^below|^city|^hazeC|^cloudC|^fogC|^groundC|^edgeC|^guardC|^capC|^dashC|^hemi(Sky|Ground)|^keyC|^rimC|^fillC|^halo|^glow/.test(key) && !['sunRadius', 'sunLift', 'sunStripes', 'hazeAlpha', 'cloudAlpha', 'haloAlpha', 'glowAlpha'].includes(key)),
);

function lerpColor(a, b, t) {
  const ar = (a >> 16) & 255;
  const ag = (a >> 8) & 255;
  const ab = a & 255;
  const br = (b >> 16) & 255;
  const bg = (b >> 8) & 255;
  const bb = b & 255;
  return (
    (Math.round(lerp(ar, br, t)) << 16) |
    (Math.round(lerp(ag, bg, t)) << 8) |
    Math.round(lerp(ab, bb, t))
  );
}

export function sampleDayCycle(seconds) {
  const safe = Number.isFinite(seconds) ? seconds : 0;
  const progress = (((safe % DAY_CYCLE_SECONDS) + DAY_CYCLE_SECONDS) % DAY_CYCLE_SECONDS) / DAY_CYCLE_SECONDS;
  const scaled = progress * KEYFRAMES.length;
  const index = Math.floor(scaled) % KEYFRAMES.length;
  const raw = scaled - Math.floor(scaled);
  const eased = raw * raw * (3 - 2 * raw);
  const from = KEYFRAMES[index];
  const to = KEYFRAMES[(index + 1) % KEYFRAMES.length];
  const theme = { progress, phase: CYCLE_PHASES[raw < 0.5 ? index : (index + 1) % KEYFRAMES.length] };

  for (const key of Object.keys(from)) {
    if (key === 'name') continue;
    theme[key] = COLOR_KEYS.has(key) ? lerpColor(from[key], to[key], eased) : lerp(from[key], to[key], eased);
  }
  return theme;
}

export const NIGHT_THEME = { ...KEYFRAMES[0], progress: 0, phase: 'night' };
