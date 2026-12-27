import * as THREE from 'three';
import { VIEW } from '../core/config.js';

export const INK_COLOR = 0x0a0a0f;

const viewport = { value: new THREE.Vector2(400, 600) };
let material;

export function setInkViewport(width, height) {
  viewport.value.set(Math.max(1, width), Math.max(1, height));
}

function configureInkMaterial(target) {
  target.onBeforeCompile = (shader) => {
    shader.uniforms.inkViewport = viewport;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `
      #include <common>
      attribute vec3 inkOther;
      attribute float inkSide;
      uniform vec2 inkViewport;
    `).replace('#include <project_vertex>', `
      #include <project_vertex>
      vec4 a = mvPosition;
      vec4 b = modelViewMatrix * vec4(inkOther, 1.0);
      float nearZ = -${(VIEW.near + 0.001).toFixed(4)};
      if (a.z > nearZ && b.z > nearZ) {
        gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      } else {
        if (a.z > nearZ) a = mix(a, b, (nearZ - a.z) / (b.z - a.z));
        if (b.z > nearZ) b = mix(b, a, (nearZ - b.z) / (a.z - b.z));
        vec4 clipA = projectionMatrix * a;
        vec4 clipB = projectionMatrix * b;
        vec2 delta = (clipB.xy / clipB.w - clipA.xy / clipA.w) * inkViewport;
        vec2 perpendicular = vec2(-delta.y, delta.x) / max(length(delta), 0.001);
        float weight = mix(1.85, 0.65, smoothstep(12.0, 70.0, -a.z));
        clipA.xy += perpendicular * inkSide * weight / inkViewport * clipA.w;
        float depthScale = 14.0 / max(14.0, -a.z);
        clipA.z -= 0.000020 * depthScale * depthScale * clipA.w;
        gl_Position = clipA;
        mvPosition = a;
      }
    `);
  };
  return target;
}

function getInkMaterial() {
  if (material) return material;
  material = configureInkMaterial(new THREE.MeshBasicMaterial({ color: INK_COLOR, side: THREE.DoubleSide, depthWrite: false }));
  return material;
}

export function createGhostInkMaterial(opacity = 0.5) {
  return configureInkMaterial(new THREE.MeshBasicMaterial({
    color: INK_COLOR, side: THREE.DoubleSide, transparent: true, opacity, depthWrite: false,
  }));
}

export function createInkGeometry(edges, weight = 1) {
  const source = edges.attributes.position;
  const segmentCount = source.count / 2;
  const vertexCount = segmentCount * 4;
  const positions = new Float32Array(vertexCount * 3);
  const others = new Float32Array(vertexCount * 3);
  const sides = new Float32Array(vertexCount);
  const indices = vertexCount <= 65535 ? new Uint16Array(segmentCount * 6) : new Uint32Array(segmentCount * 6);
  for (let i = 0; i < segmentCount; i += 1) {
    const a = i * 2;
    const b = a + 1;
    const first = i * 4;
    for (let j = 0; j < 4; j += 1) {
      const vertex = first + j;
      const point = j < 2 ? a : b;
      const other = j < 2 ? b : a;
      positions.set([source.getX(point), source.getY(point), source.getZ(point)], vertex * 3);
      others.set([source.getX(other), source.getY(other), source.getZ(other)], vertex * 3);
      sides[vertex] = (j === 0 || j === 3 ? -1 : 1) * weight;
    }
    indices.set([first, first + 1, first + 2, first + 1, first + 3, first + 2], i * 6);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('inkOther', new THREE.BufferAttribute(others, 3));
  geometry.setAttribute('inkSide', new THREE.BufferAttribute(sides, 1));
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  edges.dispose();
  return geometry;
}

export function createInkMesh(geometry) {
  const mesh = new THREE.Mesh(geometry, getInkMaterial());
  mesh.renderOrder = 1;
  return mesh;
}
