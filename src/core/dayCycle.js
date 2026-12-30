import { lerp } from './utils.js';

export const DAY_CYCLE_SECONDS = 150;

export const CYCLE_PHASES = ['night', 'dawn', 'day', 'dusk'];

// Daylight is the reference palette. Every other phase keeps its blue skyline,
// jade ground and neutral road while changing the ambient light and sky.
const DAY = {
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
  groundColor: 0x487e79,
  roadsideColor: 0xf1f6e9,
  ridgeColor: 0x729bc3,
  roadBoost: 1.85,
  edgeColor: 0x2ed3c7,
  guardColor: 0x24354f,
  capColor: 0x36a5a2,
  dashColor: 0xe8f1fb,
  postColor: 0x3af2d8,
  postAccentColor: 0xff5f9e,
  hemiSky: 0xe8f5ff,
  hemiGround: 0xa5917a,
  hemiIntensity: 2.05,
  keyColor: 0xfffaf0,
  keyIntensity: 2.8,
  rimColor: 0xffe3bb,
  rimIntensity: 0.5,
  fillColor: 0xd2ebff,
  fillIntensity: 0.7,
};

const KEYFRAMES = [
  {
    ...DAY,
    name: 'night',
    sky1: 0x132746,
    sky2: 0x1d3c62,
    sky3: 0x325a83,
    sky4: 0x4a7599,
    sky5: 0x7193ad,
    sky6: 0x99b0bf,
    belowTop: 0x526e80,
    belowBottom: 0x101b2c,
    sunTop: 0xf2f8fa,
    sunMid: 0xdce9f0,
    sunBottom: 0xb9d2e1,
    sunRadius: 0.065,
    sunLift: 0.17,
    starAlpha: 0.72,
    haloAlpha: 0.06,
    glowAlpha: 0.24,
    windowAlpha: 0.68,
    hazeAlpha: 0.12,
    cloudAlpha: 0.12,
    haloColor: 0xc2d8ed,
    glowColor: 0xaac9e4,
    glowColor2: 0x749abd,
    cityFar: 0x4a6a8d,
    cityNear: 0x223b55,
    hazeColor: 0xb5cfdf,
    cloudColor: 0xc6d9e7,
    fogColor: 0x536d80,
    fogNear: 82,
    fogFar: 245,
    groundColor: 0x315958,
    roadsideColor: 0xaebfc5,
    ridgeColor: 0x577a98,
    roadBoost: 1.26,
    edgeColor: 0x529c9e,
    guardColor: 0x25374c,
    capColor: 0x477c82,
    dashColor: 0xd1e0e8,
    postColor: 0x74bbc0,
    postAccentColor: 0xe6bd86,
    hemiSky: 0xc0dcf2,
    hemiGround: 0x667c78,
    hemiIntensity: 1.65,
    keyColor: 0xd8e9f7,
    keyIntensity: 2.25,
    rimColor: 0xb9d5e8,
    rimIntensity: 0.48,
    fillColor: 0xb3d9f1,
    fillIntensity: 0.58,
  },
  {
    ...DAY,
    name: 'dawn',
    sky1: 0x285b98,
    sky2: 0x487eb4,
    sky3: 0x80acce,
    sky4: 0xb4ced8,
    sky5: 0xf0dfc2,
    sky6: 0xffd4aa,
    belowTop: 0x87999c,
    sunTop: 0xfff2cf,
    sunMid: 0xffdf9d,
    sunBottom: 0xffba76,
    sunRadius: 0.085,
    sunLift: 0.095,
    starAlpha: 0.08,
    glowAlpha: 0.48,
    windowAlpha: 0.28,
    cloudAlpha: 0.48,
    haloColor: 0xffe3ba,
    glowColor: 0xffdbac,
    glowColor2: 0xb4d4e5,
    cityFar: 0x779bc1,
    cityNear: 0x355372,
    hazeColor: 0xffe3c0,
    cloudColor: 0xffeee0,
    fogColor: 0x899a9b,
    groundColor: 0x427671,
    roadsideColor: 0xe5f0e1,
    ridgeColor: 0x7298bb,
    roadBoost: 1.66,
    edgeColor: 0x58bfb6,
    guardColor: 0x2a4056,
    capColor: 0x4a9291,
    dashColor: 0xf2e8d7,
    postColor: 0x79cbc0,
    postAccentColor: 0xe8bb82,
    hemiSky: 0xe2eef3,
    hemiGround: 0x939985,
    hemiIntensity: 1.9,
    keyColor: 0xffe3be,
    keyIntensity: 2.65,
    rimColor: 0xffe1b1,
    rimIntensity: 0.5,
    fillColor: 0xc5ddec,
    fillIntensity: 0.65,
  },
  DAY,
  {
    ...DAY,
    name: 'dusk',
    sky1: 0x244b80,
    sky2: 0x4375a6,
    sky3: 0x82a9c7,
    sky4: 0xd2cbbc,
    sky5: 0xfbd4a0,
    sky6: 0xffb777,
    belowTop: 0x899896,
    belowBottom: 0x111c2c,
    sunTop: 0xfff1c6,
    sunMid: 0xffcb83,
    sunBottom: 0xfba55e,
    sunRadius: 0.092,
    sunLift: 0.065,
    starAlpha: 0.05,
    haloAlpha: 0.08,
    glowAlpha: 0.48,
    windowAlpha: 0.34,
    hazeAlpha: 0.18,
    cloudAlpha: 0.45,
    haloColor: 0xffe3b5,
    glowColor: 0xffd2a0,
    glowColor2: 0xb1cfe1,
    cityFar: 0x7795b2,
    cityNear: 0x314e69,
    hazeColor: 0xffdfb5,
    cloudColor: 0xffeddb,
    fogColor: 0x899896,
    groundColor: 0x416c6b,
    roadsideColor: 0xe4e5d3,
    ridgeColor: 0x7798b6,
    roadBoost: 1.62,
    edgeColor: 0x60bbb3,
    guardColor: 0x2c4054,
    capColor: 0x498d8c,
    dashColor: 0xffe6ce,
    postColor: 0x79c7bf,
    postAccentColor: 0xe6b57b,
    hemiSky: 0xd8e9f1,
    hemiGround: 0x93917c,
    hemiIntensity: 1.85,
    keyColor: 0xffddb4,
    keyIntensity: 2.55,
    rimColor: 0xffd5a5,
    rimIntensity: 0.52,
    fillColor: 0xc4deed,
    fillIntensity: 0.65,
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
