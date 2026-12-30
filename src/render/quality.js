import { GRAPHICS_QUALITY } from '../core/config.js';

export function graphicsPixelRatio(preset, devicePixelRatio = 1) {
  const quality = Object.hasOwn(GRAPHICS_QUALITY, preset) ? GRAPHICS_QUALITY[preset] : GRAPHICS_QUALITY.balanced;
  return Math.min(devicePixelRatio, quality.maxDpr);
}
