import * as THREE from 'three';
import { GRAPHICS_QUALITY, VIEW, WORLD } from '../core/config.js';
import { clamp } from '../core/utils.js';
import { Road } from './road.js';
import { SpeedLines } from './speedLines.js';
import { setInkViewport } from './ink.js';
import { EnemyMarkers } from './enemyMarkers.js';

export class GameScene {
  constructor(canvas, markerCanvas = null, { mobile = false, graphicsQuality = 'balanced' } = {}) {
    this.mobile = mobile;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(WORLD.fogColor, WORLD.fogNear, WORLD.fogFar);

    this.camera = new THREE.PerspectiveCamera(VIEW.baseFov, VIEW.aspect, VIEW.near, VIEW.far);
    this.camera.rotation.order = 'XYZ';
    this.camBase = new THREE.Vector3(0, VIEW.camY, VIEW.baseDz);
    this.baseFov = VIEW.baseFov;
    this.horizon = VIEW.horizon;
    this.focus = 0;
    this.boost = 0;
    this.shakeAmp = 0;
    this.reduceMotion = false;
    this.projectVector = new THREE.Vector3();
    this.enemyMarkers = markerCanvas ? new EnemyMarkers(markerCanvas) : null;

    this.buildLights();
    this.setGraphicsQuality(graphicsQuality);
    this.road = new Road(this.scene);
    this.speedLines = new SpeedLines(this.scene);

    this.resize(VIEW.aspect * 600, 600, 1);
  }

  buildLights() {
    const hemi = new THREE.HemisphereLight(0xb9dcff, 0x3a1f52, 1.45);
    const key = new THREE.DirectionalLight(0xfff0dc, 2.4);
    key.position.set(-5, 9, 7);
    const rim = new THREE.DirectionalLight(0xff5fa2, 1.15);
    rim.position.set(6, 4, -7);
    const fill = new THREE.DirectionalLight(0x66d9ff, 0.45);
    fill.position.set(0, 3, 8);
    this.scene.add(hemi, key, rim, fill);
    this.lights = { hemi, key, rim, fill };
  }

  setGraphicsQuality(id) {
    this.graphicsQuality = Object.hasOwn(GRAPHICS_QUALITY, id) ? id : 'balanced';
    this.quality = GRAPHICS_QUALITY[this.graphicsQuality];
    const { rim, fill } = this.lights;
    if (this.quality.fullLighting) this.scene.add(rim, fill);
    else this.scene.remove(rim, fill);
  }

  applyTheme(theme) {
    const { hemi, key, rim, fill } = this.lights;
    hemi.color.setHex(theme.hemiSky);
    hemi.groundColor.setHex(theme.hemiGround);
    hemi.intensity = theme.hemiIntensity;
    key.color.setHex(theme.keyColor);
    key.intensity = theme.keyIntensity;
    rim.color.setHex(theme.rimColor);
    rim.intensity = theme.rimIntensity;
    fill.color.setHex(theme.fillColor);
    fill.intensity = theme.fillIntensity;
    this.scene.fog.color.setHex(theme.fogColor);
    this.scene.fog.near = theme.fogNear;
    this.scene.fog.far = theme.fogFar;
    this.road.applyTheme(theme);
  }

  addShake(amount) {
    this.shakeAmp = Math.max(this.shakeAmp, amount * (this.reduceMotion ? 0.12 : 1));
  }

  resize(w, h, dpr, horizon = VIEW.horizon) {
    this.width = w;
    this.height = h;
    // Keep the title car above the touch menu on shorter phones.
    this.titleCarZ = WORLD.titleCarZ - 14 * clamp((700 - h) / 180, 0, 1);
    this.horizon = horizon;
    setInkViewport(w, h);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.enemyMarkers?.resize(w, h, dpr);

    const aspect = w / h;
    this.aspect = aspect;
    // Frame the same horizontal road width on both compact landscape and portrait stages.
    const k = clamp(Math.sqrt(VIEW.aspect / aspect), 0.82, 1.62);
    const dz = VIEW.baseDz * k;
    const tanHalfV = VIEW.baseTanHalfH / (k * aspect);
    this.baseFov = THREE.MathUtils.radToDeg(2 * Math.atan(tanHalfV));
    this.camera.aspect = aspect;
    this.camera.fov = this.baseFov;
    this.camera.updateProjectionMatrix();
    // Keep the rear bumper clear of the fixed-height touch controls on short screens.
    const rearScreenY = 0.79 - 0.05 * clamp((600 - h) / 260, 0, 1);
    const rearNdcY = 1 - 2 * rearScreenY;
    const pitch = Math.atan((1 - 2 * horizon) * tanHalfV);
    const sin = Math.sin(pitch);
    const cos = Math.cos(pitch);
    const rearDistance = dz - WORLD.carRearZ;
    const cameraY = rearDistance * (sin - rearNdcY * cos * tanHalfV) /
      (cos + rearNdcY * sin * tanHalfV);
    this.camBase.set(0, cameraY, dz);
  }

  update(dt, { speed = 0, travel = 0, boost = 0, focus = 0 } = {}) {
    this.boost = this.reduceMotion ? boost * 0.25 : boost;
    this.focus = focus;
    this.road.update(travel);
    this.speedLines.update(dt, { speed, boost: this.reduceMotion ? 0 : boost, limitZ: this.camBase.z + 1.5 });
  }

  render(dt = 0) {
    const shake = this.shakeAmp;
    let sx = 0;
    let sy = 0;
    let srx = 0;
    let sry = 0;
    let srz = 0;

    if (shake > 0.001) {
      sx = (Math.random() * 2 - 1) * shake * 0.13;
      sy = (Math.random() * 2 - 1) * shake * 0.1;
      srx = (Math.random() * 2 - 1) * shake * 0.014;
      sry = (Math.random() * 2 - 1) * shake * 0.02;
      srz = (Math.random() * 2 - 1) * shake * 0.014;
      this.shakeAmp *= Math.exp(-dt * 7.5);
      if (this.shakeAmp < 0.002) this.shakeAmp = 0;
    }

    this.positionCamera(sx, sy, srx, sry, srz);
    if (this.enemyBarriers) {
      // Fine ink strokes are subpixel at this distance.
      for (const barrier of this.enemyBarriers) {
        if (barrier.active) barrier.root.userData.edges.visible = barrier.z > -this.quality.outlineDistance;
      }
    }
    this.coinBatch?.update(this.quality.coinOutlineDistance);
    this.renderer.render(this.scene, this.camera);
    this.enemyMarkers?.draw(this.camera, this.enemyBarriers);
  }

  positionCamera(sx = 0, sy = 0, srx = 0, sry = 0, srz = 0) {
    const fov = this.baseFov + this.boost * 4.1;
    if (Math.abs(this.camera.fov - fov) > 0.002) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }
    const tanHalfV = Math.tan(THREE.MathUtils.degToRad(fov * 0.5));
    const pitch = Math.atan((1 - 2 * this.horizon) * tanHalfV);
    this.camera.position.set(this.focus * 0.12 + sx, this.camBase.y + sy, this.camBase.z);
    this.camera.rotation.set(-pitch + srx, sry - this.focus * 0.008, srz);
  }

  projectPoint(x, y, z) {
    this.positionCamera();
    this.camera.updateMatrixWorld();
    this.projectVector.set(x, y, z).project(this.camera);
    const visible = this.projectVector.z > -1 && this.projectVector.z < 1 && Math.abs(this.projectVector.x) <= 1.08 && Math.abs(this.projectVector.y) <= 1.08;
    return {
      left: (this.projectVector.x * 0.5 + 0.5) * 100,
      top: (-this.projectVector.y * 0.5 + 0.5) * 100,
      visible,
    };
  }
}
