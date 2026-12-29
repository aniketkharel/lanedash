import { VIEW } from '../core/config.js';
import { NIGHT_THEME } from '../core/dayCycle.js';
import { clamp, lerp, mulberry32, smoothstep } from '../core/utils.js';
import { backdropCanvas, CityInk } from './cityInk.js';

const STARS = (() => {
  const rng = mulberry32(0x51a7);
  return Array.from({ length: 130 }, () => ({
    x: rng(),
    y: rng(),
    size: rng(),
    alpha: rng(),
    tint: rng(),
    sparkle: rng(),
  }));
})();

const CLOUDS = [
  { x: 0.15, y: 0.52, scale: 0.95 },
  { x: 0.82, y: 0.44, scale: 1.12 },
  { x: 0.66, y: 0.7, scale: 0.78 },
  { x: 0.3, y: 0.8, scale: 0.72 },
  { x: 0.94, y: 0.72, scale: 0.8 },
];

const hex = (value) => `#${value.toString(16).padStart(6, '0')}`;
const rgba = (value, alpha) => {
  const r = (value >> 16) & 255;
  const g = (value >> 8) & 255;
  const b = value & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

function buildCityLayout(w, h, horizon, u) {
  const layer = (options) => {
    const rng = mulberry32(options.seed);
    const buildings = [];
    let x = -w * 0.045;
    while (x < w * 1.045) {
      const bw = w * lerp(options.minW, options.maxW, rng());
      const nx = clamp(Math.abs((x + bw * 0.5) / w - 0.5) * 2, 0, 1);
      const side = Math.pow(nx, 1.25);
      const bias = clamp(0.2 + side * 0.8 * lerp(0.76, 1.14, rng()), 0, 1.12);
      const centerFactor = lerp(options.dipFloor, 1, smoothstep(options.dipStart, options.dipEnd, nx));
      const bh = Math.min(h * options.maxH * 1.16, h * lerp(options.minH, options.maxH, bias) * centerFactor);
      const top = horizon - bh;
      const building = { x, top, w: bw + 0.6, h: bh + 1, roof: null, antenna: null, windows: [] };

      if (rng() < options.roofChance) {
        const rw = bw * lerp(0.3, 0.66, rng());
        const rh = h * lerp(0.006, 0.017, rng());
        building.roof = { x: x + (bw - rw) * 0.5, y: top - rh, w: rw, h: rh + 0.6 };
      }
      if (rng() < options.antennaChance) {
        const aw = Math.max(1, u * 0.13);
        const ah = h * lerp(0.018, 0.036, rng());
        building.antenna = { x: x + bw * lerp(0.3, 0.7, rng()), y: top - ah, w: aw, h: ah };
      }
      if (options.windows > 0) {
        const ww = Math.max(1.2, u * 0.5);
        const wh = Math.max(1.6, u * 0.78);
        const gapX = u * 0.76;
        const gapY = u * 1.02;
        const padX = Math.max(1.2, u * 0.95);
        const padY = Math.max(1.6, u * 1.15);
        const cols = Math.floor((bw - padX * 2 + gapX) / (ww + gapX));
        const rows = Math.floor((bh - padY * 1.5 + gapY) / (wh + gapY));
        if (cols > 0 && rows > 0) {
          const gridW = cols * ww + (cols - 1) * gapX;
          const startX = x + (bw - gridW) * 0.5;
          const startY = top + padY;
          for (let row = 0; row < rows; row += 1) {
            for (let col = 0; col < cols; col += 1) {
              if (rng() > options.windows) continue;
              const pick = rng();
              building.windows.push({
                x: startX + col * (ww + gapX),
                y: startY + row * (wh + gapY),
                w: ww,
                h: wh,
                tint: pick < 0.54 ? 'warm' : pick < 0.8 ? 'pink' : 'teal',
              });
            }
          }
        }
      }
      buildings.push(building);
      x += bw + w * lerp(-0.003, 0.011, rng());
    }
    return buildings;
  };

  return {
    far: layer({
      seed: 0x2086a,
      minH: 0.02, maxH: 0.068, minW: 0.022, maxW: 0.048,
      roofChance: 0.15, antennaChance: 0.04, windows: 0,
      dipStart: 0.05, dipEnd: 0.36, dipFloor: 0.52,
    }),
    near: layer({
      seed: 0x2086b,
      minH: 0.036, maxH: 0.114, minW: 0.034, maxW: 0.072,
      roofChance: 0.34, antennaChance: 0.14, windows: 0.19,
      dipStart: 0.08, dipEnd: 0.48, dipFloor: 0.3,
    }),
  };
}

export class Backdrop {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.w = 1;
    this.h = 1;
    this.dpr = 1;
    this.horizon = VIEW.horizon;
    this.theme = NIGHT_THEME;
    this.city = null;
    this.stars = null;
    this.skyInk = null;
    this.sunCanvas = document.createElement('canvas');
  }

  resize(w, h, dpr, horizon = VIEW.horizon, theme = this.theme) {
    this.w = Math.max(1, w);
    this.h = Math.max(1, h);
    this.dpr = dpr;
    this.horizon = horizon;
    this.theme = theme;
    this.canvas.width = Math.round(this.w * dpr);
    this.canvas.height = Math.round(this.h * dpr);
    this.buildCache();
    this.draw();
  }

  buildCache() {
    const { w, h, dpr } = this;
    const horizon = h * this.horizon;
    const u = w / 100;
    const layout = buildCityLayout(w, h, horizon, u);
    this.city = new CityInk(layout, w, horizon, dpr);

    const stars = backdropCanvas(w, horizon, dpr);
    for (const star of STARS) {
      const x = star.x * w;
      const y = star.y * horizon * 0.96;
      const r = u * (0.07 + Math.pow(star.size, 2.2) * 0.2);
      const alpha = (0.22 + star.alpha * 0.68) * (star.y > 0.78 ? 0.45 : 1);
      stars.ctx.fillStyle = star.tint > 0.82 ? '#bdfbf5' : star.tint < 0.16 ? '#ffe7d0' : '#e3ecff';
      stars.ctx.globalAlpha = alpha;
      stars.ctx.beginPath();
      stars.ctx.arc(x, y, r, 0, Math.PI * 2);
      stars.ctx.fill();
      if (star.sparkle > 0.955) {
        stars.ctx.globalAlpha = alpha * 0.65;
        stars.ctx.fillRect(x - r * 3.2, y - r * 0.35, r * 6.4, r * 0.7);
        stars.ctx.fillRect(x - r * 0.35, y - r * 3.2, r * 0.7, r * 6.4);
      }
    }
    this.stars = stars.canvas;

    const ink = backdropCanvas(w, horizon, dpr);
    const rng = mulberry32(0x1986b);
    ink.ctx.lineWidth = Math.max(0.5, u * 0.09);
    for (let i = 0; i < 24; i += 1) {
      const x = rng() * w;
      const y = horizon * lerp(0.57, 0.99, rng());
      ink.ctx.strokeStyle = `rgba(10, 10, 15, ${0.06 + rng() * 0.16})`;
      ink.ctx.beginPath();
      ink.ctx.moveTo(x, y);
      ink.ctx.lineTo(x + w * lerp(0.025, 0.14, rng()), y + (rng() - 0.5) * 0.9);
      ink.ctx.stroke();
    }
    this.skyInk = ink.canvas;
    // Reserve enough space for the largest sun in the full day/night cycle.
    this.sunCanvas.width = this.sunCanvas.height = Math.max(8, Math.ceil(h * 0.28 * dpr));
  }

  setTheme(theme) {
    this.theme = theme;
    if (this.canvas.width > 1 && this.canvas.height > 1) this.draw();
  }

  drawClouds(ctx, w, h, horizon, u, theme) {
    if (theme.cloudAlpha <= 0.02) return;
    ctx.fillStyle = rgba(theme.cloudColor, theme.cloudAlpha);
    for (const cloud of CLOUDS) {
      const s = u * cloud.scale;
      const x = cloud.x * w;
      const y = cloud.y * horizon;
      ctx.beginPath();
      ctx.moveTo(x - 9 * s, y);
      ctx.lineTo(x - 5.2 * s, y - 0.45 * s);
      ctx.lineTo(x - 2.8 * s, y - 1.0 * s);
      ctx.lineTo(x + 2.6 * s, y - 1.25 * s);
      ctx.lineTo(x + 7.8 * s, y - 0.25 * s);
      ctx.lineTo(x + 10 * s, y);
      ctx.closePath();
      ctx.fill();
    }
  }

  draw() {
    const { ctx, w, h, dpr, theme } = this;
    if (!this.city) this.buildCache();
    const horizon = h * this.horizon;
    const u = w / 100;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.globalAlpha = 1;

    const sky = ctx.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, hex(theme.sky1));
    sky.addColorStop(0.28, hex(theme.sky2));
    sky.addColorStop(0.55, hex(theme.sky3));
    sky.addColorStop(0.78, hex(theme.sky4));
    sky.addColorStop(0.92, hex(theme.sky5));
    sky.addColorStop(1, hex(theme.sky6));
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, horizon + 2);

    const cx = w * 0.5;
    const sunR = h * theme.sunRadius;
    const sunY = horizon - h * theme.sunLift;

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, w, horizon);
    ctx.clip();

    if (theme.starAlpha > 0.015) {
      ctx.globalAlpha = theme.starAlpha;
      ctx.drawImage(this.stars, 0, 0, w, horizon);
      ctx.globalAlpha = 1;
    }

    const glowRadius = Math.max(sunR * 4.2, h * 0.36);
    const glow = ctx.createRadialGradient(cx, sunY, sunR * 0.15, cx, sunY, glowRadius);
    glow.addColorStop(0, rgba(theme.glowColor, 0.5 * theme.glowAlpha));
    glow.addColorStop(0.26, rgba(theme.glowColor, 0.24 * theme.glowAlpha));
    glow.addColorStop(0.58, rgba(theme.glowColor2, 0.13 * theme.glowAlpha));
    glow.addColorStop(1, rgba(theme.glowColor2, 0));
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, horizon);

    if (theme.haloAlpha > 0.02) {
      ctx.lineWidth = Math.max(1, u * 0.12);
      [1.3, 1.62, 2.02, 2.5].forEach((scale, index) => {
        ctx.strokeStyle = rgba(theme.haloColor, (0.13 - index * 0.024) * theme.haloAlpha);
        ctx.beginPath();
        ctx.arc(cx, sunY, sunR * scale, 0, Math.PI * 2);
        ctx.stroke();
      });
    }

    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, w, horizon + 0.5);
    ctx.clip();
    this.drawSun(ctx, cx, sunY, sunR, dpr, theme);
    ctx.restore();

    this.drawClouds(ctx, w, h, horizon, u, theme);
    ctx.drawImage(this.skyInk, 0, 0, w, horizon);

    const ground = ctx.createLinearGradient(0, horizon, 0, h);
    ground.addColorStop(0, hex(theme.belowTop));
    ground.addColorStop(1, hex(theme.belowBottom));
    ctx.fillStyle = ground;
    ctx.fillRect(0, horizon, w, h - horizon);

    this.city.draw(ctx, theme);

    const haze = ctx.createLinearGradient(0, horizon - h * 0.06, 0, horizon + h * 0.035);
    haze.addColorStop(0, rgba(theme.hazeColor, 0));
    haze.addColorStop(0.62, rgba(theme.hazeColor, theme.hazeAlpha));
    haze.addColorStop(1, rgba(theme.hazeColor, 0));
    ctx.fillStyle = haze;
    ctx.fillRect(0, horizon - h * 0.06, w, h * 0.095);
  }

  drawSun(ctx, cx, cy, radius, dpr, theme) {
    const diameter = radius * 2;
    const pixels = Math.max(8, Math.ceil(diameter * dpr));
    const off = this.sunCanvas;
    if (off.width < pixels) off.width = off.height = pixels;
    const paint = off.getContext('2d');
    const scale = pixels / diameter;
    paint.setTransform(1, 0, 0, 1, 0, 0);
    paint.globalCompositeOperation = 'source-over';
    paint.globalAlpha = 1;
    paint.clearRect(0, 0, off.width, off.height);
    paint.setTransform(scale, 0, 0, scale, 0, 0);

    const fill = paint.createLinearGradient(0, 0, 0, diameter);
    fill.addColorStop(0, hex(theme.sunTop));
    fill.addColorStop(0.5, hex(theme.sunMid));
    fill.addColorStop(1, hex(theme.sunBottom));
    paint.fillStyle = fill;
    paint.beginPath();
    paint.arc(radius, radius, radius, 0, Math.PI * 2);
    paint.fill();

    const stripes = clamp(theme.sunStripes, 0, 1);
    if (stripes > 0.02) {
      paint.globalCompositeOperation = 'destination-out';
      paint.fillStyle = '#000';
      paint.globalAlpha = stripes;
      let y = diameter * 0.47;
      while (y < diameter) {
        const t = clamp((y / diameter - 0.47) / 0.53, 0, 1);
        y += lerp(0.052, 0.024, t) * diameter;
        if (y >= diameter) break;
        const cut = lerp(0.018, 0.086, t) * diameter;
        paint.fillRect(0, y, diameter, cut);
        y += cut;
      }
    }

    ctx.drawImage(off, 0, 0, pixels, pixels, cx - radius, cy - radius, diameter, diameter);
  }
}
