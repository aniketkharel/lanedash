import * as THREE from 'three';
import { OBSTACLES } from '../../core/config.js';
import { createBarricadeGeometry } from './barricade.js';
import { createConeGeometry } from './cone.js';
import { createChevronGeometry } from './chevron.js';
import { createRoadblockGeometry } from './roadblock.js';
import { createCargoGeometry, createFuelGeometry, createTyreGeometry } from './chainProps.js';
import { createRaiderGeometry } from './raider.js';
import { createDebrisGeometry } from './debris.js';
import { getShadowGeometry, getShadowMaterial, getVertexToonMaterial } from './shared.js';
import { createInkGeometry, createInkMesh } from '../ink.js';

function prepareVariant(geometry, type) {
  geometry.computeBoundingBox();
  const rule = OBSTACLES[type];
  const widthScale = rule.width / (geometry.boundingBox.max.x - geometry.boundingBox.min.x);
  const heightScale = rule.height / (geometry.boundingBox.max.y - geometry.boundingBox.min.y);
  const depthScale = rule.depth / (geometry.boundingBox.max.z - geometry.boundingBox.min.z);
  geometry.scale(widthScale, heightScale, depthScale);
  geometry.translate(0, -geometry.boundingBox.min.y, 0);
  return {
    type,
    geometry,
    edgeGeometry: createInkGeometry(new THREE.EdgesGeometry(geometry, 34), type === 'cone' || type === 'conePair' ? 0.55 : 0.82),
    halfWidth: (geometry.boundingBox.max.x - geometry.boundingBox.min.x) / 2,
    halfDepth: (geometry.boundingBox.max.z - geometry.boundingBox.min.z) / 2,
  };
}

export function createBarrierAssets() {
  return {
    variants: {
      barricade: prepareVariant(createBarricadeGeometry(), 'barricade'),
      cone: prepareVariant(createConeGeometry(), 'cone'),
      conePair: prepareVariant(createConeGeometry(true), 'conePair'),
      left: prepareVariant(createChevronGeometry('left'), 'chevron'),
      right: prepareVariant(createChevronGeometry('right'), 'chevron'),
      roadblock: prepareVariant(createRoadblockGeometry(), 'roadblock'),
      cargo: prepareVariant(createCargoGeometry(), 'cargo'),
      tyre: prepareVariant(createTyreGeometry(), 'tyre'),
      fuel: prepareVariant(createFuelGeometry(), 'fuel'),
      pursuer: prepareVariant(createRaiderGeometry('pursuer'), 'pursuer'),
      truck: prepareVariant(createRaiderGeometry('truck'), 'truck'),
      boss: prepareVariant(createRaiderGeometry('boss'), 'boss'),
      weaver: prepareVariant(createRaiderGeometry('weaver'), 'weaver'),
      seeker: prepareVariant(createRaiderGeometry('seeker'), 'seeker'),
      sniper: prepareVariant(createRaiderGeometry('sniper'), 'sniper'),
      ravager: prepareVariant(createRaiderGeometry('ravager'), 'ravager'),
      harbinger: prepareVariant(createRaiderGeometry('harbinger'), 'harbinger'),
      debris: prepareVariant(createDebrisGeometry(), 'debris'),
    },
    fillMaterial: getVertexToonMaterial(),
    shadowGeometry: getShadowGeometry(),
    shadowMaterial: getShadowMaterial(),
  };
}

export function setBarrierVariant(root, assets, kind) {
  const variant = assets.variants[kind];
  const { fill, edges, shadow } = root.userData;
  fill.geometry = variant.geometry;
  edges.geometry = variant.edgeGeometry;
  shadow.scale.set(variant.halfWidth * 3, 1, Math.max(0.9, variant.halfDepth * 2.6));
  return variant;
}

export function createBarrierInstance(assets) {
  const root = new THREE.Group();
  const shadow = new THREE.Mesh(assets.shadowGeometry, assets.shadowMaterial);
  shadow.position.y = 0.021;
  shadow.renderOrder = 1;
  const fill = new THREE.Mesh(assets.variants.barricade.geometry, assets.fillMaterial);
  const edges = createInkMesh(assets.variants.barricade.edgeGeometry);
  root.add(shadow, fill, edges);
  root.userData.shadow = shadow;
  root.userData.fill = fill;
  root.userData.edges = edges;
  setBarrierVariant(root, assets, 'barricade');
  return root;
}
