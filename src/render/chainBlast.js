import * as THREE from 'three';
import { WORLD } from '../core/config.js';
import { CHAIN_RULES } from '../game/chainReaction.js';

export class ChainBlast {
  constructor(scene) {
    const geometry = new THREE.RingGeometry(0.72, 1, 12);
    geometry.rotateX(-Math.PI / 2);
    this.effects = Array.from({ length: CHAIN_RULES.poolSize }, () => {
      const material = new THREE.MeshBasicMaterial({
        color: 0xffc36a,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.visible = false;
      scene.add(mesh);
      return { mesh, age: 0 };
    });
  }

  trigger(x, z) {
    const effect = this.effects.find((item) => !item.mesh.visible);
    if (!effect) return;
    effect.age = 0;
    effect.mesh.position.set(x, 0.12, z);
    effect.mesh.scale.setScalar(0.6);
    effect.mesh.material.opacity = 0.9;
    effect.mesh.visible = true;
  }

  update(dt, dx) {
    for (const effect of this.effects) {
      if (!effect.mesh.visible) continue;
      effect.age += dt;
      const t = Math.min(1, effect.age / 0.44);
      effect.mesh.position.z += dx;
      effect.mesh.scale.set(0.6 + t * (WORLD.laneStep + 0.2), 1, 0.6 + t * 6.4);
      effect.mesh.material.opacity = 0.9 * (1 - t);
      if (t === 1) effect.mesh.visible = false;
    }
  }

  reset() {
    for (const effect of this.effects) effect.mesh.visible = false;
  }
}
