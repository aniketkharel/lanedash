const WINDOW_TINTS = {
  warm: [255, 214, 150, 0.86],
  pink: [255, 137, 177, 0.8],
  teal: [92, 233, 218, 0.8],
};

export function backdropCanvas(width, height, dpr) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.ceil(width * dpr));
  canvas.height = Math.max(1, Math.ceil(height * dpr));
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { canvas, ctx };
}

function buildLayer(buildings, w, height, horizon, dpr, u, near) {
  const mask = backdropCanvas(w, height, dpr);
  const ink = backdropCanvas(w, height, dpr);
  const windows = near ? backdropCanvas(w, height, dpr) : null;
  mask.ctx.fillStyle = '#fff';
  ink.ctx.strokeStyle = '#0a0a0f';
  ink.ctx.lineWidth = Math.max(near ? 0.85 : 0.55, u * (near ? 0.17 : 0.095));
  ink.ctx.lineJoin = 'round';

  const box = (x, y, width, boxHeight) => {
    mask.ctx.fillRect(x, y, width, boxHeight);
    ink.ctx.strokeRect(x, y, width, boxHeight);
  };

  for (const [index, building] of buildings.entries()) {
    box(building.x, building.top, building.w, horizon - building.top + 1);
    if (building.roof) box(building.roof.x, building.roof.y, building.roof.w, building.roof.h);
    if (building.antenna) box(building.antenna.x, building.antenna.y, building.antenna.w, building.antenna.h);
    if (!near || building.h < u * 3) continue;

    // Keep the hatch inside the face and concentrate it on one corner so windows remain legible.
    const ctx = ink.ctx;
    const startY = building.top + building.h * (index % 2 ? 0.49 : 0.08);
    const hatchHeight = Math.min(building.h * 0.43, u * 6);
    const hatchWidth = building.w * 0.48;
    const startX = building.x + building.w * (index % 2 ? 0.43 : 0.07);
    const spacing = Math.max(2.5, u * 0.52);
    ctx.save();
    ctx.beginPath();
    ctx.rect(startX, startY, hatchWidth, hatchHeight);
    ctx.clip();
    ctx.fillStyle = 'rgba(130, 151, 180, 0.055)';
    ctx.fillRect(startX, startY, hatchWidth, hatchHeight);
    ctx.strokeStyle = 'rgba(10, 10, 15, 0.60)';
    ctx.lineWidth = Math.max(0.5, u * 0.095);
    ctx.beginPath();
    for (let x = startX - hatchHeight; x < startX + hatchWidth; x += spacing) {
      ctx.moveTo(x, startY + hatchHeight);
      ctx.lineTo(x + hatchHeight, startY);
    }
    if (index % 3 === 0) {
      ctx.moveTo(startX + hatchWidth * 0.1, startY);
      ctx.lineTo(startX + hatchWidth, startY + hatchHeight * 0.62);
      ctx.moveTo(startX, startY + hatchHeight * 0.27);
      ctx.lineTo(startX + hatchWidth, startY + hatchHeight * 0.91);
    }
    ctx.stroke();
    ctx.restore();
  }

  if (windows) {
    for (const building of buildings) {
      for (const win of building.windows) {
        const [r, g, b, alpha] = WINDOW_TINTS[win.tint];
        windows.ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha})`;
        windows.ctx.fillRect(win.x, win.y, win.w, win.h);
      }
    }
    ink.ctx.fillStyle = '#0a0a0f';
    ink.ctx.fillRect(0, horizon - 0.6, w, 1.4);
  }
  return { mask: mask.canvas, ink: ink.canvas, windows: windows?.canvas ?? null };
}

export class CityInk {
  constructor(layout, width, horizon, dpr) {
    this.width = width;
    this.height = horizon + 3;
    const u = width / 100;
    this.far = buildLayer(layout.far, width, this.height, horizon, dpr, u, false);
    this.near = buildLayer(layout.near, width, this.height, horizon, dpr, u, true);
    this.scratch = backdropCanvas(width, this.height, dpr);
    this.scratch.ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  draw(ctx, theme) {
    this.drawLayer(ctx, this.far, theme.cityFar, 0);
    this.drawLayer(ctx, this.near, theme.cityNear, theme.windowAlpha);
  }

  drawLayer(ctx, layer, color, windowAlpha) {
    const { canvas, ctx: paint } = this.scratch;
    paint.clearRect(0, 0, canvas.width, canvas.height);
    paint.drawImage(layer.mask, 0, 0);
    paint.globalCompositeOperation = 'source-in';
    paint.fillStyle = `#${color.toString(16).padStart(6, '0')}`;
    paint.fillRect(0, 0, canvas.width, canvas.height);
    paint.globalCompositeOperation = 'source-over';
    ctx.drawImage(canvas, 0, 0, this.width, this.height);
    ctx.drawImage(layer.ink, 0, 0, this.width, this.height);
    if (layer.windows && windowAlpha > 0.02) {
      ctx.globalAlpha = windowAlpha;
      ctx.drawImage(layer.windows, 0, 0, this.width, this.height);
      ctx.globalAlpha = 1;
    }
  }
}
