const WINDOW_TINTS = {
  warm: [255, 214, 150, 0.86],
  pink: [244, 196, 145, 0.8],
  teal: [166, 208, 224, 0.8],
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

function buildRidges(width, height, horizon, dpr) {
  const mask = backdropCanvas(width, height, dpr);
  const ink = backdropCanvas(width, height, dpr);
  const profiles = [
    [[-0.06, 0.24], [0.015, 0.27], [0.05, 0.36], [0.09, 0.40],
      [0.125, 0.34], [0.16, 0.32], [0.20, 0.37], [0.235, 0.30],
      [0.28, 0.22], [0.32, 0.24], [0.36, 0.17], [0.405, 0.08], [0.48, 0]],
    [[0.53, 0], [0.59, 0.08], [0.63, 0.17], [0.675, 0.25],
      [0.71, 0.20], [0.75, 0.19], [0.79, 0.32], [0.82, 0.39],
      [0.855, 0.34], [0.89, 0.31], [0.92, 0.42], [0.95, 0.44],
      [0.98, 0.35], [1.05, 0.26]],
  ];
  const relief = Math.min(horizon, width * 0.70);
  for (const profile of profiles) {
    const points = profile.map(([x, h]) => [x * width, horizon - relief * h]);
    mask.ctx.fillStyle = '#fff';
    mask.ctx.beginPath();
    mask.ctx.moveTo(points[0][0], horizon);
    for (const [x, y] of points) mask.ctx.lineTo(x, y);
    mask.ctx.lineTo(points.at(-1)[0], horizon);
    mask.ctx.closePath();
    mask.ctx.fill();

    ink.ctx.strokeStyle = 'rgba(12, 11, 20, 0.7)';
    ink.ctx.lineWidth = Math.max(0.8, width * 0.0017);
    ink.ctx.lineJoin = 'round';
    ink.ctx.beginPath();
    for (let i = 0; i < points.length; i += 1) {
      const [x, y] = points[i];
      if (i === 0) ink.ctx.moveTo(x, y);
      else ink.ctx.lineTo(x, y);
    }
    ink.ctx.stroke();

    for (let i = 1; i < points.length - 1; i += 1) {
      const [x, y] = points[i];
      const [nextX, nextY] = points[i + 1];
      if (y >= points[i - 1][1] || y >= nextY) continue;
      const [previousX, previousY] = points[i - 1];
      ink.ctx.fillStyle = 'rgba(244, 222, 207, 0.13)';
      ink.ctx.beginPath();
      ink.ctx.moveTo(previousX, previousY);
      ink.ctx.lineTo(x, y);
      ink.ctx.lineTo(x - (x - previousX) * 0.26, horizon);
      ink.ctx.closePath();
      ink.ctx.fill();
      ink.ctx.fillStyle = 'rgba(12, 11, 20, 0.2)';
      ink.ctx.beginPath();
      ink.ctx.moveTo(x, y);
      ink.ctx.lineTo(nextX, nextY);
      ink.ctx.lineTo(nextX - (nextX - x) * 0.2, horizon);
      ink.ctx.closePath();
      ink.ctx.fill();
      ink.ctx.strokeStyle = 'rgba(12, 11, 20, 0.28)';
      ink.ctx.stroke();
    }
  }
  return { mask: mask.canvas, ink: ink.canvas, windows: null };
}

export class CityInk {
  constructor(layout, width, horizon, dpr) {
    this.width = width;
    this.height = horizon + 3;
    const u = width / 100;
    this.ridges = buildRidges(width, this.height, horizon, dpr);
    this.far = buildLayer(layout.far, width, this.height, horizon, dpr, u, false);
    this.near = buildLayer(layout.near, width, this.height, horizon, dpr, u, true);
    this.scratch = backdropCanvas(width, this.height, dpr);
    this.scratch.ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  draw(ctx, theme) {
    this.drawLayer(ctx, this.ridges, theme.ridgeColor, 0);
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
