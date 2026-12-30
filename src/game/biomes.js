export const BIOME_ORDER = ['wasteland', 'frost', 'ember'];

export const BIOMES = {
  wasteland: {
    name: 'SCRAP WASTELAND',
    weather: 'dust',
    hazard: 'debris',
    hazardName: 'FALLING DEBRIS',
    palette: null,
  },
  frost: {
    name: 'FROSTLINE',
    weather: 'snow',
    hazard: 'ice',
    hazardName: 'BLACK ICE',
    palette: {
      sky1: 0x16365c, sky2: 0x23507a, sky3: 0x3c7299, sky4: 0x6a9ebc, sky5: 0xa8d0e0, sky6: 0xe6f4fa,
      belowTop: 0x8ca9bb, sunTop: 0xffffff, sunMid: 0xe6f6ff, sunBottom: 0xb9def2,
      cityFar: 0x8fb4cc, cityNear: 0x3c5a73, hazeColor: 0xd7eefb, cloudColor: 0xf4fbff,
      fogColor: 0xa9cbdc, groundColor: 0x9ab9c9, roadsideColor: 0xf2fbff, ridgeColor: 0x86abc4,
      edgeColor: 0x63e1f0, guardColor: 0x2c465b, capColor: 0x6ec6db, dashColor: 0xf2fcff,
      postColor: 0x7de8f5, postAccentColor: 0xff9ac4,
      hemiSky: 0xe8f7ff, hemiGround: 0x8fa9b6, keyColor: 0xf4fbff, rimColor: 0x9bdcff, fillColor: 0xcdeeff,
    },
  },
  ember: {
    name: 'CINDER RIFT',
    weather: 'ash',
    hazard: 'geyser',
    hazardName: 'MAGMA VENT',
    palette: {
      sky1: 0x271420, sky2: 0x3c1b26, sky3: 0x63292b, sky4: 0x8e3d2f, sky5: 0xc15e3a, sky6: 0xf0a45a,
      belowTop: 0x6e4038, sunTop: 0xfff0cc, sunMid: 0xffb36b, sunBottom: 0xff7040,
      cityFar: 0x8c5a52, cityNear: 0x3b262d, hazeColor: 0xf3b48e, cloudColor: 0x8a5b52,
      fogColor: 0x6d3d36, groundColor: 0x4c2c2c, roadsideColor: 0xc99f84, ridgeColor: 0x8c4942,
      edgeColor: 0xff9654, guardColor: 0x3a252a, capColor: 0xce6341, dashColor: 0xffdcb4,
      postColor: 0xffa260, postAccentColor: 0xffe38b,
      hemiSky: 0xffd5b8, hemiGround: 0x4b2622, keyColor: 0xffc48b, rimColor: 0xff6d43, fillColor: 0xffb078,
    },
  },
};

function mixColor(a, b, t) {
  const ar = (a >> 16) & 255;
  const ag = (a >> 8) & 255;
  const ab = a & 255;
  const br = (b >> 16) & 255;
  const bg = (b >> 8) & 255;
  const bb = b & 255;
  return (Math.round(ar + (br - ar) * t) << 16) |
    (Math.round(ag + (bg - ag) * t) << 8) |
    Math.round(ab + (bb - ab) * t);
}

export function biomeForSeed(seed) {
  const value = Number.isFinite(seed) ? Math.abs(Math.floor(seed)) : 0;
  return BIOME_ORDER[value % BIOME_ORDER.length];
}

export function applyBiomeTheme(theme, biomeId, strength = 0.72) {
  const palette = BIOMES[biomeId]?.palette;
  if (!palette) return theme;
  const mixed = { ...theme };
  for (const [key, color] of Object.entries(palette)) {
    if (Number.isFinite(theme[key])) mixed[key] = mixColor(theme[key], color, strength);
  }
  return mixed;
}

// Blend two biome palettes so mid-run biome changes ease over a couple of seconds.
export function applyBiomeBlendTheme(theme, fromId, toId, blend = 1, strength = 0.72) {
  if (blend >= 1 || fromId === toId) return applyBiomeTheme(theme, toId, strength);
  const fromPalette = BIOMES[fromId]?.palette || {};
  const toPalette = BIOMES[toId]?.palette || {};
  const mixed = { ...theme };
  const keys = new Set([...Object.keys(fromPalette), ...Object.keys(toPalette)]);
  for (const key of keys) {
    if (!Number.isFinite(theme[key])) continue;
    const from = mixColor(theme[key], fromPalette[key] ?? theme[key], strength);
    const to = mixColor(theme[key], toPalette[key] ?? theme[key], strength);
    mixed[key] = mixColor(from, to, Math.max(0, Math.min(1, blend)));
  }
  return mixed;
}
