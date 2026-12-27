import * as THREE from 'three';
import { WORLD } from '../core/config.js';

export class SpeedLines {
  constructor(scene) {
    this.streaks = Array.from({ length: WORLD.streakCount }, () => this.resetStreak({}));
    const positions = new Float32Array(WORLD.streakCount * 6);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
    const material = new THREE.LineBasicMaterial({
      color: 0xa7f8ff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    this.lines = new THREE.LineSegments(geometry, material);
    this.lines.frustumCulled = false;
    this.lines.visible = false;
    this.lines.renderOrder = 3;
    this.positions = positions;
    scene.add(this.lines);
  }

  resetStreak(streak) {
    const side = Math.random() < 0.5 ? -1 : 1;
    streak.x = side * (1.45 + Math.random() * 3.1);
    streak.y = 0.5 + Math.random() * 5.2;
    streak.z = -122 + Math.random() * 102;
    streak.len = 5 + Math.random() * 8;
    streak.speed = 1.9 + Math.random() * 0.9;
    return streak;
  }

  update(dt, { speed = 0, boost = 0, limitZ = 12 } = {}) {
    const visible = boost > 0.015;
    this.lines.visible = visible;
    if (!visible) return;

    this.lines.material.opacity = boost * 0.72;
    const arr = this.positions;
    const move = speed * dt;

    for (let i = 0; i < this.streaks.length; i += 1) {
      const streak = this.streaks[i];
      streak.z += move * streak.speed * 2.1;
      if (streak.z > limitZ) this.resetStreak(streak);
      const index = i * 6;
      arr[index] = streak.x;
      arr[index + 1] = streak.y;
      arr[index + 2] = streak.z;
      arr[index + 3] = streak.x;
      arr[index + 4] = streak.y;
      arr[index + 5] = streak.z - streak.len;
    }
    this.lines.geometry.attributes.position.needsUpdate = true;
  }
}
