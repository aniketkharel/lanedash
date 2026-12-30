import * as THREE from 'three';
import { COLORS, WORLD } from '../../core/config.js';
import { createInkMesh } from '../ink.js';
import { BUGGY_RIG, createPlayerBodyParts, createPlayerWheelParts } from './buggy.js';
import { createBoostExhaust } from './exhaust.js';
import {
  createGlowMaterial,
  getShadowGeometry,
  getShadowMaterial,
  getVertexToonMaterial,
  mergeColoredParts,
} from './shared.js';

function createPlateTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 72;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f4efdf';
  ctx.fillRect(0, 0, 256, 72);
  ctx.strokeStyle = '#151a24';
  ctx.lineWidth = 8;
  ctx.strokeRect(7, 7, 242, 58);
  ctx.fillStyle = '#1c2333';
  ctx.font = '700 36px Arial, Helvetica, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SHIFT', 134, 38);
  ctx.fillStyle = '#2aa8c7';
  ctx.fillRect(20, 21, 8, 30);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

let carAssets;

function getCarAssets() {
  if (!carAssets) {
    const wheelAssets = mergeColoredParts(createPlayerWheelParts(), { edgeThreshold: 36, inkWeight: 0.46 });
    carAssets = {
      ...mergeColoredParts(createPlayerBodyParts(), { edgeThreshold: 38, inkWeight: 0.55 }),
      wheelGeometry: wheelAssets.geometry,
      wheelEdgeGeometry: wheelAssets.edgeGeometry,
      plateGeometry: new THREE.PlaneGeometry(0.64, 0.17),
      plateMaterial: new THREE.MeshBasicMaterial({ map: createPlateTexture() }),
    };
  }
  return carAssets;
}

export function createCar() {
  const assets = getCarAssets();
  const root = new THREE.Group();
  root.scale.setScalar(WORLD.carScale);
  const body = new THREE.Group();
  root.add(body);

  // Keep the baked model and ink geometry cached, with a separate editable paint buffer.
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', assets.geometry.attributes.position);
  geometry.setAttribute('normal', assets.geometry.attributes.normal);
  geometry.setAttribute('color', assets.geometry.attributes.color.clone());
  const fillMaterial = getVertexToonMaterial();
  const fill = new THREE.Mesh(geometry, fillMaterial);
  const edges = createInkMesh(assets.edgeGeometry, 'vehicle');
  body.add(fill, edges);
  const plate = new THREE.Mesh(assets.plateGeometry, assets.plateMaterial);
  plate.position.set(0, BUGGY_RIG.plate.y, BUGGY_RIG.plate.z);
  body.add(plate);

  const wheels = [];
  for (const [x, z, front] of [[-0.87, -1.38, true], [0.87, -1.38, true], [-0.87, 1.39, false], [0.87, 1.39, false]]) {
    const steer = new THREE.Group();
    steer.position.set(x, 0.383, z);
    const spin = new THREE.Group();
    const wheelFill = new THREE.Mesh(assets.wheelGeometry, getVertexToonMaterial());
    wheelFill.add(createInkMesh(assets.wheelEdgeGeometry, 'vehicle'));
    spin.add(wheelFill);
    steer.add(spin);
    body.add(steer);
    wheels.push({ steer, spin, front });
  }

  const fakeShadow = new THREE.Mesh(getShadowGeometry(), getShadowMaterial());
  fakeShadow.scale.set(3.5, 1, 5.9);
  fakeShadow.position.y = 0.022;
  fakeShadow.renderOrder = 1;
  root.add(fakeShadow);

  const underglow = new THREE.Mesh(getShadowGeometry(), createGlowMaterial(0x2fe6d4, 0.22));
  underglow.scale.set(3.5, 1, 5.4);
  underglow.position.y = 0.028;
  underglow.renderOrder = 2;
  root.add(underglow);
  const exhaust = createBoostExhaust();
  root.add(exhaust);

  root.userData = {
    body, wheels, underglow, fakeShadow, exhaust, paintGeometry: geometry, paintRanges: assets.paintRanges,
    fillMaterial, edges,
  };
  setCarPaint(root, { body: COLORS.body, roof: COLORS.bodyTop });
  return root;
}

export function setCarPaint(car, paint) {
  const { paintGeometry, paintRanges } = car.userData;
  const { color, normal } = paintGeometry.attributes;
  const paperHighlight = new THREE.Color(0xe8f6f7);
  for (const slot of ['body', 'roof']) {
    const base = new THREE.Color(paint[slot]);
    const highlight = base.clone().lerp(paperHighlight, 0.12).multiplyScalar(0.96);
    const shade = base.clone().multiplyScalar(0.9);
    for (const range of paintRanges[slot]) {
      for (let i = range.start; i < range.start + range.count; i += 1) {
        const tone = normal.getY(i) > 0.5 ? highlight : shade;
        color.setXYZ(i, tone.r, tone.g, tone.b);
      }
    }
  }
  color.needsUpdate = true;
}

