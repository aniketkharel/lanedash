import * as THREE from 'three';
import { COLORS, WORLD } from '../core/config.js';
import { mulberry32 } from '../core/utils.js';
import { INK_COLOR } from './ink.js';
import { applyPartColors, mergeColoredParts } from './models/shared.js';
import { Roadside } from './roadside.js';

const ROAD_LENGTH = 400;

function makeGroundTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#e0e0e0';
  ctx.fillRect(0, 0, 256, 256);
  const rng = mulberry32(0x4703);
  for (let i = 0; i < 100; i += 1) {
    const x = rng() * 256;
    const y = rng() * 256;
    ctx.fillStyle = rng() < 0.5 ? '#c8c8c8' : '#e0e0e0';
    ctx.fillRect(x, y, 3 + rng() * 16, 1 + rng() * 2);
  }
  // Sparse pen hatching gives the shoulder texture motion without another mesh.
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(30, 24, 45, 0.16)';
  ctx.lineWidth = 0.85;
  for (let i = 0; i < 28; i += 1) {
    const x = rng() * 256;
    const y = rng() * 256;
    ctx.beginPath();
    for (let line = 0; line < 3; line += 1) {
      ctx.moveTo(x + line * 4, y);
      ctx.lineTo(x + line * 4 + 8 + rng() * 12, y - 5 - rng() * 4);
    }
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(8, 36);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function makeAsphaltTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#192039';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const rng = mulberry32(0xa55fa17);
  for (let i = 0; i < 900; i += 1) {
    const x = rng() * 256;
    const y = rng() * canvas.height;
    const bright = rng() < 0.52;
    const value = Math.floor(90 + rng() * 120);
    const alpha = 0.025 + rng() * 0.065;
    ctx.fillStyle = bright
      ? `rgba(${value}, ${value + 14}, ${value + 34}, ${alpha})`
      : `rgba(0, 2, 8, ${alpha + 0.02})`;
    const size = rng() < 0.88 ? 1 : 2;
    ctx.fillRect(x, y, size, size);
  }

  // Long pen strokes near the shoulders and a few fine scratches on the driving surface.
  // Baked once into the repeating texture; movement only updates the UV offset.
  ctx.lineCap = 'round';
  for (let i = 0; i < 88; i += 1) {
    const shoulder = i < 70;
    const side = rng() < 0.5 ? -1 : 1;
    const x = shoulder ? 128 + side * (104 + rng() * 22) : 20 + rng() * 216;
    const y = rng() * canvas.height;
    const length = shoulder ? 28 + rng() * 120 : 8 + rng() * 30;
    ctx.strokeStyle = `rgba(10, 10, 15, ${shoulder ? 0.22 + rng() * 0.38 : 0.16 + rng() * 0.23})`;
    ctx.lineWidth = shoulder ? 0.6 + rng() * 1.5 : 0.45 + rng() * 0.75;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rng() - 0.5) * 3.4, y + length * 0.4);
    ctx.lineTo(x + (rng() - 0.5) * 4, y + length);
    ctx.stroke();
  }
  for (let i = 0; i < 15; i += 1) {
    const x = 10 + rng() * 236;
    const y = rng() * canvas.height;
    ctx.strokeStyle = 'rgba(10, 10, 15, 0.24)';
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 3 + rng() * 12, y + 1 + rng() * 3);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1, 26);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 2;
  return texture;
}

function makeDashTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#0a0a0f';
  ctx.fillRect(0, 0, 32, 128);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(5, 2, 22, 124);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 2;
  return texture;
}

function makePostGeometry() {
  const parts = [{ geometry: new THREE.BoxGeometry(0.16, 1.18, 0.16), color: INK_COLOR }];
  // Inset face strips give each tube an inked frame and a dim glow layer without hidden box faces.
  for (let face = 0; face < 4; face += 1) {
    const angle = face * Math.PI / 2;
    const panel = (w, h, distance, color) => {
      const geometry = new THREE.PlaneGeometry(w, h).rotateY(angle);
      geometry.translate(Math.sin(angle) * distance, 0, Math.cos(angle) * distance);
      parts.push({ geometry, color });
    };
    panel(0.125, 1.08, 0.089, 0x71858a);
    panel(0.078, 1.00, 0.096, 0xffffff);
  }
  return mergeColoredParts(parts, { outline: false }).geometry;
}

export class Road {
  constructor(scene) {
    this.matrix = new THREE.Matrix4();
    this.buildSurface(scene);
    this.buildDashes(scene);
    this.buildPosts(scene);
    this.roadside = new Roadside(scene);
  }

  buildSurface(scene) {
    const length = ROAD_LENGTH;
    const centerZ = -182;

    this.groundTexture = makeGroundTexture();
    const groundMaterial = new THREE.MeshBasicMaterial({ color: 0x292432, map: this.groundTexture });
    this.asphaltTexture = makeAsphaltTexture();
    const roadMaterial = new THREE.MeshBasicMaterial({ map: this.asphaltTexture });
    this.groundMaterial = groundMaterial;
    this.roadMaterial = roadMaterial;

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(150, length), groundMaterial);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -0.03, centerZ);
    scene.add(ground);

    const road = new THREE.Mesh(new THREE.PlaneGeometry(WORLD.roadHalf * 2, length), roadMaterial);
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0, centerZ);
    scene.add(road);

    const rails = [];
    const strip = (w, h, x, y, color, slot) => {
      rails.push({ geometry: new THREE.BoxGeometry(w, h, length).translate(x, y, centerZ), color, slot });
    };
    for (const side of [-1, 1]) {
      const edgeX = side * WORLD.edgeLineX;
      const guardX = side * WORLD.guardX;
      strip(1.12, 0.022, side * (WORLD.shoulderOuterX - 0.53), -0.012, 0x42404b, 'shoulder');
      strip(0.07, 0.028, side * WORLD.shoulderOuterX, -0.002, INK_COLOR);
      strip(0.30, 0.008, edgeX, 0.006, 0x164441, 'glow');
      strip(0.18, 0.032, edgeX, 0.023, INK_COLOR);
      strip(0.095, 0.035, edgeX, 0.042, COLORS.teal, 'edge');
      strip(0.19, 0.56, guardX, 0.29, COLORS.guard, 'guard');
      strip(0.21, 0.045, guardX, 0.035, INK_COLOR);
      strip(0.22, 0.065, guardX, 0.59, INK_COLOR);
      strip(0.13, 0.035, guardX, 0.63, 0x1f8e92, 'cap');
    }
    const { geometry, paintRanges } = mergeColoredParts(rails, { outline: false });
    this.railGeometry = geometry;
    this.railPaintRanges = paintRanges;
    scene.add(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true })));
  }

  buildDashes(scene) {
    this.dashSpan = WORLD.dashCount * WORLD.dashSpacing;
    this.dashFar = WORLD.dashNearZ - this.dashSpan;
    const geometry = new THREE.PlaneGeometry(0.15, 2.56);
    geometry.rotateX(-Math.PI / 2);
    const material = new THREE.MeshBasicMaterial({
      color: 0xb9c6d8,
      map: makeDashTexture(),
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
    });
    this.dashMaterial = material;
    this.dashMesh = new THREE.InstancedMesh(geometry, material, 2 * WORLD.dashCount);
    this.dashMesh.frustumCulled = false;
    scene.add(this.dashMesh);
  }

  buildPosts(scene) {
    this.postSpan = WORLD.postCount * WORLD.postSpacing;
    this.postFar = WORLD.postNearZ - this.postSpan;
    const geometry = makePostGeometry();
    const material = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true });
    this.postMesh = new THREE.InstancedMesh(geometry, material, 2 * WORLD.postCount);
    this.postMesh.frustumCulled = false;

    this.postColor = new THREE.Color(COLORS.teal);
    this.postAccentColor = new THREE.Color(COLORS.pink);
    this.updatePostColors();
    scene.add(this.postMesh);
  }

  updatePostColors() {
    for (let sideIndex = 0; sideIndex < 2; sideIndex += 1) {
      for (let j = 0; j < WORLD.postCount; j += 1) {
        const index = sideIndex * WORLD.postCount + j;
        const accent = (j + sideIndex * 2) % 5 === 4;
        this.postMesh.setColorAt(index, accent ? this.postAccentColor : this.postColor);
      }
    }
    this.postMesh.instanceColor.needsUpdate = true;
  }

  applyTheme(theme) {
    this.groundMaterial.color.setHex(theme.groundColor);
    this.roadMaterial.color.setRGB(theme.roadBoost, theme.roadBoost * 0.985, theme.roadBoost * 0.955);
    const glow = new THREE.Color(theme.edgeColor).lerp(new THREE.Color(theme.guardColor), 0.78);
    applyPartColors(this.railGeometry, this.railPaintRanges, {
      glow, edge: theme.edgeColor, guard: theme.guardColor, cap: theme.capColor,
      shoulder: new THREE.Color(theme.groundColor).lerp(new THREE.Color(0x383850), 0.32),
    });
    this.dashMaterial.color.setHex(theme.dashColor);
    this.postColor.setHex(theme.postColor);
    this.postAccentColor.setHex(theme.postAccentColor);
    this.updatePostColors();
    this.roadside.applyTheme(theme);
  }

  update(travel) {
    const matrix = this.matrix;
    this.asphaltTexture.offset.y = (travel * this.asphaltTexture.repeat.y / ROAD_LENGTH) % 1;
    this.groundTexture.offset.y = (travel * this.groundTexture.repeat.y / ROAD_LENGTH) % 1;
    this.roadside.update(travel);

    for (let line = 0; line < 2; line += 1) {
      const x = WORLD.laneDividers[line];
      for (let j = 0; j < WORLD.dashCount; j += 1) {
        const z = this.dashFar + ((j * WORLD.dashSpacing + travel) % this.dashSpan);
        matrix.makeTranslation(x, 0.022, z);
        this.dashMesh.setMatrixAt(line * WORLD.dashCount + j, matrix);
      }
    }
    this.dashMesh.instanceMatrix.needsUpdate = true;

    for (let sideIndex = 0; sideIndex < 2; sideIndex += 1) {
      const x = (sideIndex === 0 ? -1 : 1) * (WORLD.guardX + 0.62);
      for (let j = 0; j < WORLD.postCount; j += 1) {
        const z = this.postFar + ((j * WORLD.postSpacing + travel) % this.postSpan);
        matrix.makeTranslation(x, 0.59, z);
        this.postMesh.setMatrixAt(sideIndex * WORLD.postCount + j, matrix);
      }
    }
    this.postMesh.instanceMatrix.needsUpdate = true;
  }
}
