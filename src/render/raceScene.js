import * as THREE from 'three';
import { RACE, RACE_BOTS, WORLD } from '../core/config.js';
import { clamp, lerp } from '../core/utils.js';
import { nearestRivals } from '../game/race/proximity.js';
import { createAmmoInstance, createBarrierInstance, createGhostCar, createMergedCar, createNitroInstance, createRoundInstance, setBarrierVariant, setCarPaint, updateBoostExhaust } from './models/index.js';

function firstAtOrAfter(list, distance) {
  let start = 0;
  let end = list.length;
  while (start < end) {
    const middle = (start + end) >> 1;
    if (list[middle].distance < distance) start = middle + 1;
    else end = middle;
  }
  return start;
}

function createYouMarker() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  const halo = ctx.createRadialGradient(64, 64, 10, 64, 64, 62);
  halo.addColorStop(0, 'rgba(62, 242, 214, 0.75)');
  halo.addColorStop(0.5, 'rgba(62, 242, 214, 0.28)');
  halo.addColorStop(1, 'rgba(62, 242, 214, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, 128, 128);

  ctx.beginPath();
  ctx.arc(64, 64, 23, 0, Math.PI * 2);
  ctx.fillStyle = '#3ef2d6';
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(4, 10, 20, 0.8)';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(64, 64, 9, 0, Math.PI * 2);
  ctx.fillStyle = '#f7f2e8';
  ctx.fill();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    fog: false,
  });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(0.62, 0.62, 1);
  sprite.renderOrder = 30;
  sprite.visible = false;
  return sprite;
}

function createGhostLabel() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const material = new THREE.SpriteMaterial({
    map: texture, transparent: true, depthTest: false, depthWrite: false, fog: false,
  });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(1.62, 0.6075, 1);
  sprite.renderOrder = 28;
  sprite.visible = false;
  return { canvas, ctx, texture, sprite, text: null, accent: null };
}

function roundedRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawGhostLabel(entry, text, accent) {
  if (entry.text === text && entry.accent === accent) return;
  entry.text = text;
  entry.accent = accent;
  const { ctx, canvas, texture } = entry;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.font = '900 44px "Arial Black", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const width = Math.min(232, Math.max(104, Math.ceil(ctx.measureText(text).width) + 64));
  const x = (canvas.width - width) / 2;
  const y = 22;
  ctx.save();
  roundedRect(ctx, x, y, width, 52, 13);
  ctx.fillStyle = '#0a0e18';
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#070a10';
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.strokeStyle = accent;
  ctx.stroke();
  ctx.fillStyle = accent;
  ctx.shadowColor = accent;
  ctx.shadowBlur = 8;
  ctx.fillText(text, canvas.width / 2, y + 28);
  ctx.restore();
  texture.needsUpdate = true;
}

function createFinishLine() {
  const columns = 12;
  const cellWidth = WORLD.roadHalf * 2 / columns;
  const geometry = new THREE.BoxGeometry(cellWidth, 0.012, 0.6);
  const material = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const line = new THREE.InstancedMesh(geometry, material, columns * 2);
  const matrix = new THREE.Matrix4();
  const color = new THREE.Color();
  for (let row = 0; row < 2; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const index = row * columns + column;
      matrix.makeTranslation(-WORLD.roadHalf + cellWidth * (column + 0.5), 0.036, (row - 0.5) * 0.6);
      line.setMatrixAt(index, matrix);
      color.set((row + column) % 2 === 0 ? 0xf7f2e8 : 0x171e2d);
      line.setColorAt(index, color);
    }
  }
  line.instanceMatrix.needsUpdate = true;
  line.instanceColor.needsUpdate = true;
  line.visible = false;
  return line;
}

export class RaceScene {
  constructor(scene, { barrierAssets, roundAssets, ammoAssets, nitroAssets, barriers, coins, nitros, ammos }) {
    this.barrierAssets = barrierAssets;
    this.playerRound = roundAssets;
    this.botRound = {
      coreMaterial: roundAssets.coreMaterial.clone(),
      glowMaterial: roundAssets.glowMaterial.clone(),
    };
    this.botRound.coreMaterial.color.setHex(0xffada0);
    this.botRound.glowMaterial.color.setHex(0xff695f);
    this.barriers = barriers.map((item) => item.root);
    this.coins = coins.map((item) => item.root);
    this.nitros = nitros.map((item) => item.root);
    this.ammos = ammos.map((item) => item.root);
    this.hazards = Array.from({ length: RACE.sabotagePool }, () => {
      const root = createBarrierInstance(barrierAssets);
      root.visible = false;
      scene.add(root);
      return root;
    });
    while (this.ammos.length < RACE.ammoPool) {
      const root = createAmmoInstance(ammoAssets);
      root.visible = false;
      scene.add(root);
      this.ammos.push(root);
    }
    while (this.nitros.length < RACE.nitroPool) {
      const root = createNitroInstance(nitroAssets);
      root.visible = false;
      scene.add(root);
      this.nitros.push(root);
    }
    this.rounds = Array.from({ length: RACE.roundPool }, () => {
      const root = createRoundInstance(roundAssets);
      root.visible = false;
      scene.add(root);
      return root;
    });
    this.bots = RACE_BOTS.map((profile) => {
      const car = createMergedCar(profile.paint);
      car.visible = false;
      scene.add(car);
      return car;
    });
    this.ghostEntries = Array.from({ length: RACE.ghostMax }, () => {
      const car = createGhostCar(RACE_BOTS[0].paint);
      car.visible = false;
      scene.add(car);
      const label = createGhostLabel();
      scene.add(label.sprite);
      return { car, label, racerId: null };
    });
    this.ghostCars = this.ghostEntries.map((entry) => entry.car);
    this.ghostScratch = [];
    this.draftPositions = new Float32Array(18);
    const draftGeometry = new THREE.BufferGeometry();
    draftGeometry.setAttribute('position', new THREE.BufferAttribute(this.draftPositions, 3));
    this.draftLine = new THREE.Line(draftGeometry, new THREE.LineBasicMaterial({
      color: 0x3ef2d6, transparent: true, opacity: 0.4, depthWrite: false, fog: false,
    }));
    this.draftLine.frustumCulled = false;
    this.draftLine.visible = false;
    this.draftLine.renderOrder = 3;
    scene.add(this.draftLine);
    this.youMarker = createYouMarker();
    scene.add(this.youMarker);
    this.finishLine = createFinishLine();
    scene.add(this.finishLine);
  }

  inView(z) {
    return z >= -RACE.visualFar && z <= RACE.visualNear;
  }

  hideUnused(pool, count) {
    for (let i = count; i < pool.length; i += 1) pool[i].visible = false;
  }

  clear() {
    for (const pool of [this.barriers, this.coins, this.nitros, this.ammos, this.rounds, this.bots, this.ghostCars]) {
      this.hideUnused(pool, 0);
    }
    for (const entry of this.ghostEntries) {
      entry.label.sprite.visible = false;
      entry.racerId = null;
    }
    this.draftLine.visible = false;
    this.hideUnused(this.hazards, 0);
    this.youMarker.visible = false;
    this.finishLine.visible = false;
  }

  syncBarriers(race, travel) {
    let index = 0;
    const barriers = race.track.barriers;
    const start = firstAtOrAfter(barriers, travel - RACE.visualNear - 6);
    for (let cursor = start; cursor < barriers.length; cursor += 1) {
      const barrier = barriers[cursor];
      const z = travel - barrier.distance;
      if (z < -RACE.visualFar) break;
      if (!this.inView(z)) continue;
      const visible = race.barrierVisibleForPlayer(barrier);
      const destroyed = !visible;
      const age = destroyed && barrier.destroyedAt !== null ? race.elapsed - barrier.destroyedAt : 0;
      if (destroyed && (barrier.destroyedAt === null || age >= 0.64)) continue;
      const root = this.barriers[index++];
      if (!root) break;
      if (root.userData.fill.geometry !== this.barrierAssets.variants[barrier.kind].geometry) {
        setBarrierVariant(root, this.barrierAssets, barrier.kind);
      }
      const side = barrier.x === 0 ? (barrier.id % 2 === 0 ? -1 : 1) : Math.sign(barrier.x);
      const y = destroyed ? Math.max(0, 6 * age - 9.5 * age * age) : 0;
      root.visible = true;
      root.position.set(barrier.x + (destroyed ? side * age * 4.5 : 0), y, z);
      root.rotation.set(destroyed ? side * age * 7 : 0, 0, destroyed ? age * 4 : 0);
      root.scale.setScalar(destroyed ? Math.max(0.001, 1 - clamp((age - 0.32) / 0.32, 0, 1)) : 1);
      root.userData.shadow.visible = !destroyed;
    }
    this.hideUnused(this.barriers, index);
  }

  syncHazards(race, travel) {
    let index = 0;
    if (race.timed) {
      for (const hazard of race.sabotagePool) {
        if (hazard.status !== 'active') continue;
        const z = travel - hazard.distance;
        if (!this.inView(z)) continue;
        const root = this.hazards[index++];
        if (!root) break;
        if (root.userData.fill.geometry !== this.barrierAssets.variants[hazard.kind].geometry) {
          setBarrierVariant(root, this.barrierAssets, hazard.kind);
        }
        root.visible = true;
        root.position.set(hazard.x, 0, z);
        root.rotation.set(0, 0, 0);
        root.scale.setScalar(1);
        root.userData.shadow.visible = true;
      }
    }
    this.hideUnused(this.hazards, index);
  }

  syncPickups(race, travel) {
    let coins = 0;
    let nitros = 0;
    let ammos = 0;
    const pickups = race.track.pickups;
    const start = firstAtOrAfter(pickups, travel - RACE.visualNear);
    for (let cursor = start; cursor < pickups.length; cursor += 1) {
      const pickup = pickups[cursor];
      const z = travel - pickup.distance;
      if (z < -RACE.visualFar) break;
      if (!race.pickupVisibleForPlayer(pickup) || !this.inView(z)) continue;
      const phase = pickup.id * 2.399;
      if (pickup.type === 'coin') {
        const root = this.coins[coins++];
        if (!root) continue;
        root.visible = true;
        root.position.set(pickup.x, WORLD.coinHeight + Math.sin(race.elapsed * 3.1 + phase) * 0.075, z);
        root.rotation.set(0, Math.sin(race.elapsed * 2.7 + phase) * 0.62, 0);
      } else if (pickup.type === 'nitro') {
        const root = this.nitros[nitros++];
        if (!root) continue;
        root.visible = true;
        root.position.set(pickup.x, 0, z);
        const spinner = root.userData.spinner;
        spinner.scale.setScalar(pickup.count > 1 ? 1.12 : 1);
        spinner.position.y = root.userData.baseY * spinner.scale.y + Math.sin(race.elapsed * 2.8 + phase) * 0.045;
        spinner.rotation.set(0, race.elapsed * 1.5 + phase, 0.12 + Math.sin(race.elapsed * 1.7 + phase) * 0.06);
      } else {
        const root = this.ammos[ammos++];
        if (!root) continue;
        root.visible = true;
        root.position.set(pickup.x, 0, z);
        const spinner = root.userData.spinner;
        spinner.position.y = root.userData.baseY + Math.sin(race.elapsed * 2.4 + phase) * 0.06;
        spinner.rotation.set(0, Math.sin(race.elapsed * 2 + phase) * 0.55, 0);
      }
    }
    this.hideUnused(this.coins, coins);
    this.hideUnused(this.nitros, nitros);
    this.hideUnused(this.ammos, ammos);
  }

  syncRounds(race, travel) {
    let index = 0;
    for (const shot of race.rounds) {
      const z = travel - shot.distance;
      if (!this.inView(z)) continue;
      const root = this.rounds[index++];
      if (!root) break;
      const materials = shot.owner === race.player ? this.playerRound : this.botRound;
      root.children[0].material = materials.glowMaterial;
      root.children[1].material = materials.coreMaterial;
      root.visible = true;
      root.position.set(shot.x, WORLD.roundHeight, z);
      root.rotation.set(0, 0, shot.age * 9);
    }
    this.hideUnused(this.rounds, index);
  }

  syncCar(car, racer, z, elapsed, player = false, raceEnded = false) {
    const eliminated = racer.status === 'eliminated';
    const eliminationAge = eliminated ? elapsed - racer.eliminatedAt : 0;
    const finishAge = racer.status === 'finished' ? elapsed - racer.finishTime : 1;
    const crossing = !player && racer.status === 'finished' && finishAge < 0.65;
    const displayZ = crossing ? z - racer.speed * finishAge : z;
    // Rivals behind the player sit between the chase camera and the car, so only show them once they are alongside or ahead.
    const inView = displayZ >= -RACE.visualFar && displayZ <= RACE.rivalRearVisible;
    car.visible = player || (inView && (racer.active || crossing || (eliminated && eliminationAge < 0.65)));
    if (!car.visible) return;
    const hitAge = racer.lastHitAt === null ? 1 : elapsed - racer.lastHitAt;
    const hitBounce = hitAge < 0.35 ? Math.sin(hitAge / 0.35 * Math.PI) * 0.16 : 0;
    // Bots are scaled for visual breathing room only; race physics keeps using the shared car footprint.
    const baseScale = WORLD.carScale * (player ? 1 : RACE.botVisualScale);
    car.scale.setScalar(baseScale * (eliminated && !player ? Math.max(0.001, 1 - eliminationAge / 0.65) : 1));
    car.position.set(racer.steering.x, Math.sin(elapsed * 11 + racer.slot) * 0.012 + hitBounce, displayZ);
    car.rotation.set(0, racer.steering.yaw + (eliminated ? eliminationAge * 5 : 0), racer.steering.roll + hitBounce);
    const glow = car.userData.underglow;
    glow.material.opacity = racer.nitro.active ? 0.42 : player ? 0.32 : 0.2;
    glow.scale.set(racer.nitro.active ? 4 : 3.5, 1, racer.nitro.active ? 6 : 5.4);
    const intensity = racer.nitro.active ? racer.nitro.fx : racer.nitro.fx * racer.nitro.fx;
    updateBoostExhaust(car, racer.active && !raceEnded ? intensity : 0, elapsed + racer.slot);
  }

  syncGhosts(race, travel) {
    const racers = nearestRivals(race.racers, race.player, RACE.ghostRange, RACE.ghostMax, this.ghostScratch);
    for (let index = 0; index < this.ghostEntries.length; index += 1) {
      const entry = this.ghostEntries[index];
      const racer = racers[index] ?? null;
      if (!racer) {
        entry.car.visible = false;
        entry.label.sprite.visible = false;
        entry.racerId = null;
        continue;
      }
      const z = travel - racer.distance;
      const visible = z >= -RACE.visualFar && z <= RACE.rivalRearVisible;
      if (entry.racerId !== racer.id) {
        const profile = RACE_BOTS[racer.slot - 1] ?? RACE_BOTS[0];
        setCarPaint(entry.car, profile.paint);
        entry.car.userData.underglow.material.color.set(racer.accent);
        entry.racerId = racer.id;
      }
      entry.car.visible = visible;
      entry.label.sprite.visible = visible;
      if (!visible) {
        updateBoostExhaust(entry.car, 0, race.elapsed);
        continue;
      }
      const hitAge = racer.lastHitAt === null ? 1 : race.elapsed - racer.lastHitAt;
      const hitBounce = hitAge < 0.35 ? Math.sin(hitAge / 0.35 * Math.PI) * 0.16 : 0;
      entry.car.scale.setScalar(WORLD.carScale * RACE.botVisualScale);
      entry.car.position.set(racer.steering.x, Math.sin(race.elapsed * 11 + racer.slot) * 0.012 + hitBounce, z);
      entry.car.rotation.set(0, racer.steering.yaw, racer.steering.roll + hitBounce);
      const glow = entry.car.userData.underglow;
      glow.material.opacity = racer.nitro.active ? 0.42 : 0.24;
      glow.scale.set(racer.nitro.active ? 4 : 3.5, 1, racer.nitro.active ? 6 : 5.4);
      const intensity = racer.nitro.active ? racer.nitro.fx : racer.nitro.fx * racer.nitro.fx;
      updateBoostExhaust(entry.car, racer.active ? intensity : 0, race.elapsed + racer.slot);
      const gap = racer.distance - race.player.distance;
      const rounded = Math.round(gap);
      const text = rounded === 0 ? '0m' : `${rounded > 0 ? '+' : '-'}${Math.abs(rounded)}m`;
      drawGhostLabel(entry.label, text, racer.accent);
      entry.label.sprite.position.set(racer.steering.x, 2.62, z + 0.1);
    }
  }

  syncDraftLine(race) {
    const player = race.player;
    if (!race.timed || !player.drafting || !player.draftTargetId) {
      this.draftLine.visible = false;
      return;
    }
    let ghost = null;
    for (const entry of this.ghostEntries) {
      if (entry.car.visible && entry.racerId === player.draftTargetId) {
        ghost = entry;
        break;
      }
    }
    if (!ghost) {
      this.draftLine.visible = false;
      return;
    }
    const segments = 5;
    const playerFront = -1.8;
    const targetRear = ghost.car.position.z + 1.9;
    const positions = this.draftPositions;
    for (let index = 0; index <= segments; index += 1) {
      const t = index / segments;
      const offset = index * 3;
      positions[offset] = lerp(player.steering.x, ghost.car.position.x, t);
      positions[offset + 1] = 0.32 + Math.sin(t * Math.PI) * 0.85;
      positions[offset + 2] = lerp(playerFront, targetRear, t);
    }
    this.draftLine.geometry.attributes.position.needsUpdate = true;
    this.draftLine.material.opacity = 0.25 + 0.35 * clamp(player.draftTime / RACE.draftHoldSeconds, 0, 1);
    this.draftLine.visible = true;
  }

  sync(race, playerCar) {
    const travel = race.player.distance;
    this.syncBarriers(race, travel);
    this.syncHazards(race, travel);
    this.syncPickups(race, travel);
    this.syncRounds(race, travel);
    const raceEnded = Boolean(race.result);
    this.syncCar(playerCar, race.player, 0, race.elapsed, true, raceEnded);
    this.youMarker.visible = race.player.status !== 'eliminated';
    this.youMarker.position.set(race.player.steering.x, 2.02 + Math.sin(race.elapsed * 4.2) * 0.04, 0.15);
    if (race.timed) {
      this.hideUnused(this.bots, 0);
      this.syncGhosts(race, travel);
      this.syncDraftLine(race);
    } else {
      for (const entry of this.ghostEntries) {
        entry.car.visible = false;
        entry.label.sprite.visible = false;
        entry.racerId = null;
      }
      this.draftLine.visible = false;
      let rivalCar = 0;
      for (const racer of race.racers) {
        if (racer === race.player) continue;
        const car = this.bots[rivalCar];
        if (!car) break;
        this.syncCar(car, racer, travel - racer.distance, race.elapsed, false, raceEnded);
        rivalCar += 1;
      }
      this.hideUnused(this.bots, rivalCar);
    }
    const finishZ = travel - (race.distance ?? RACE.distance);
    this.finishLine.visible = race.finishLineVisible !== false && this.inView(finishZ);
    this.finishLine.position.z = finishZ;
  }
}
