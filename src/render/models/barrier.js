import * as THREE from 'three';
import { ENEMY_INTEL } from '../../game/compendium.js';
import { OBSTACLES } from '../../core/config.js';
import { createBarricadeGeometry } from './barricade.js';
import { createConeGeometry } from './cone.js';
import { createColoredGeometryBuilder } from './coloredGeometry.js';
import { createChevronGeometry } from './chevron.js';
import { createRoadblockGeometry } from './roadblock.js';
import { createCargoGeometry, createFuelGeometry, createTyreGeometry } from './chainProps.js';
import { createRaiderGeometry } from './raider.js';
import { createDebrisGeometry } from './debris.js';
import { getShadowGeometry, getShadowMaterial, getVertexToonMaterial } from './shared.js';
import { createInkGeometry, createInkMesh, getInkMaterial } from '../ink.js';

function prepareVariant(geometry, type) {
  geometry.computeBoundingBox();
  const rule = OBSTACLES[type];
  const widthScale = rule.width / (geometry.boundingBox.max.x - geometry.boundingBox.min.x);
  const heightScale = rule.height / (geometry.boundingBox.max.y - geometry.boundingBox.min.y);
  const depthScale = rule.depth / (geometry.boundingBox.max.z - geometry.boundingBox.min.z);
  geometry.scale(widthScale, heightScale, depthScale);
  const bounds = geometry.boundingBox;
  geometry.translate(-(bounds.min.x + bounds.max.x) / 2, -bounds.min.y, -(bounds.min.z + bounds.max.z) / 2);
  const vehicle = Object.hasOwn(ENEMY_INTEL, type);
  return {
    type, vehicle,
    geometry,
    edgeGeometry: createInkGeometry(new THREE.EdgesGeometry(geometry, 34), vehicle ? 0.56 : type === 'cone' || type === 'conePair' ? 0.55 : 0.82),
    halfWidth: (geometry.boundingBox.max.x - geometry.boundingBox.min.x) / 2,
    halfDepth: (geometry.boundingBox.max.z - geometry.boundingBox.min.z) / 2,
  };
}

function createBumperGeometry() {
  const b = createColoredGeometryBuilder();
  b.box(0x24404f, 1.45, 0.2, 1.2, 0, 0.1, 0);
  b.plate(0x6af1d5, [[-0.67,-0.20],[0.67,-0.20],[0,0.30]], 0.45, 0, 0.30, 0);
  b.box(0xffd66b, 0.80, 0.10, 0.10, 0, 0.23, 0.56);
  return b.build({ compact: true });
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
      bumper: prepareVariant(createBumperGeometry(), 'bumper'),
      gacha: prepareVariant(createRaiderGeometry('gacha'), 'gacha'),
      beatbot: prepareVariant(createRaiderGeometry('beatbot'), 'beatbot'),
      truck: prepareVariant(createRaiderGeometry('truck'), 'truck'),
      bomber: prepareVariant(createRaiderGeometry('bomber'), 'bomber'),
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
  edges.material = getInkMaterial(variant.vehicle ? 'vehicle' : 'default');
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
