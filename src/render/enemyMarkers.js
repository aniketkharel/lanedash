import * as THREE from 'three';
import { OBSTACLES } from '../core/config.js';
import { clamp } from '../core/utils.js';
import { ENEMY_INTEL } from '../game/compendium.js';
import { isBossType } from '../game/raidThreats.js';

const MAX_MARKERS = 3;

function makeBadge(type, compact = false) {
  const supply = ['truck', 'gacha'].includes(type);
  const accent = supply ? '#ffd477' : '#ff907f';
  const prefix = supply ? type === 'gacha' ? 'SHOOT · COINS' : 'SHOOT · AMMO' : isBossType(type) ? 'BOSS · ' + ENEMY_INTEL[type].marker
    : 'ENEMY · ' + ENEMY_INTEL[type].marker;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const font = '700 20px Arial, sans-serif';
  ctx.font = font;
  canvas.width = compact ? 26 : Math.ceil(ctx.measureText(prefix).width) + 20;
  canvas.height = compact ? 24 : 42;
  ctx.fillStyle = '#182331';
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  if (!compact) {
    ctx.fillRect(1, 1, canvas.width - 2, 32);
    ctx.strokeRect(1, 1, canvas.width - 2, 32);
    ctx.fillStyle = '#fff2df';
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(prefix, canvas.width / 2, 18);
  }
  ctx.fillStyle = accent;
  const y = compact ? 2 : 33;
  const x = canvas.width / 2;
  ctx.beginPath();
  ctx.moveTo(x - 10, y);
  ctx.lineTo(x + 10, y);
  ctx.lineTo(x, canvas.height - 1);
  ctx.closePath();
  ctx.fill();
  return canvas;
}

// Only the nearest three eligible vehicles can have markers. Cached canvas
// badges use screen-space projection and dirty rectangles, so this adds no
// Three.js draw calls and does not recreate text or DOM nodes every frame.
export class EnemyMarkers {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.position = new THREE.Vector3();
    this.targets = Array(MAX_MARKERS).fill(null);
    this.rects = Array.from({ length: MAX_MARKERS }, () => ({ x: 0, y: 0, w: 0, h: 0 }));
    this.previousCount = 0;
    this.badges = Object.fromEntries(Object.keys(ENEMY_INTEL).map(type => [
      type, { full: makeBadge(type), compact: makeBadge(type, true) },
    ]));
  }

  resize(width, height, dpr) {
    this.width = width;
    this.height = height;
    const ratio = Math.min(1.5, dpr);
    this.canvas.width = Math.max(1, Math.round(width * ratio));
    this.canvas.height = Math.max(1, Math.round(height * ratio));
    this.ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    this.previousCount = 0;
  }

  clear() {
    for (let i = 0; i < this.previousCount; i += 1) {
      const r = this.rects[i];
      this.ctx.clearRect(r.x - 2, r.y - 2, r.w + 4, r.h + 4);
    }
    this.previousCount = 0;
  }

  draw(camera, barriers) {
    this.clear();
    if (!barriers || !this.width) return;
    let count = 0;
    for (const barrier of barriers) {
      if (!barrier.active || barrier.hit || barrier.ghost || (barrier.passed && !barrier.pursuit)
        || barrier.health <= 0 || barrier.z < -64 || barrier.z > 4 || !this.badges[barrier.type]) continue;
      let index = count;
      while (index > 0 && this.targets[index - 1].z < barrier.z) index -= 1;
      if (index === MAX_MARKERS) continue;
      for (let j = Math.min(count, MAX_MARKERS - 1); j > index; j -= 1) this.targets[j] = this.targets[j - 1];
      this.targets[index] = barrier;
      count = Math.min(MAX_MARKERS, count + 1);
    }
    const scale = clamp(this.width / 390, 0.86, 1.15);
    for (let i = 0; i < count; i += 1) {
      const barrier = this.targets[i];
      this.position.set(barrier.x, OBSTACLES[barrier.type].height + 0.26, barrier.z).project(camera);
      if (this.position.z <= -1 || this.position.z >= 1 || Math.abs(this.position.x) > 1.04 || Math.abs(this.position.y) > 1.04) continue;
      const x = (this.position.x * 0.5 + 0.5) * this.width;
      const y = (-this.position.y * 0.5 + 0.5) * this.height;
      const badge = this.badges[barrier.type];
      let sprite = i === 0 || barrier.z > -45 ? badge.full : badge.compact;
      let w = sprite.width * scale * 0.5;
      let h = sprite.height * scale * 0.5;
      let left = clamp(x - w / 2, 1, this.width - w - 1);
      let top = y - h;
      if (this.overlaps(left, top, w, h)) {
        sprite = badge.compact;
        w = sprite.width * scale * 0.5;
        h = sprite.height * scale * 0.5;
        left = clamp(x - w / 2, 1, this.width - w - 1);
        top = y - h;
        if (this.overlaps(left, top, w, h)) continue;
      }
      const rect = this.rects[this.previousCount++];
      rect.x = left; rect.y = top; rect.w = w; rect.h = h;
      this.ctx.drawImage(sprite, left, top, w, h);
    }
  }

  overlaps(x, y, w, h) {
    for (let i = 0; i < this.previousCount; i += 1) {
      const r = this.rects[i];
      if (x < r.x + r.w + 3 && x + w + 3 > r.x && y < r.y + r.h + 3 && y + h + 3 > r.y) return true;
    }
    return false;
  }
}
