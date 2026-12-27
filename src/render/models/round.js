import * as THREE from 'three';
import { COLORS } from '../../core/config.js';

export function createRoundAssets() {
  const coreGeometry = new THREE.BoxGeometry(0.14, 0.14, 1.0);
  const glowGeometry = new THREE.BoxGeometry(0.3, 0.3, 1.45);
  return {
    coreGeometry,
    glowGeometry,
    coreMaterial: new THREE.MeshBasicMaterial({ color: COLORS.tracer, fog: false }),
    glowMaterial: new THREE.MeshBasicMaterial({
      color: COLORS.tracerGlow,
      transparent: true,
      opacity: 0.32,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    }),
  };
}

export function createRoundInstance(assets) {
  const root = new THREE.Group();
  const glow = new THREE.Mesh(assets.glowGeometry, assets.glowMaterial);
  glow.renderOrder = 2;
  const core = new THREE.Mesh(assets.coreGeometry, assets.coreMaterial);
  core.renderOrder = 3;
  root.add(glow, core);
  return root;
}
