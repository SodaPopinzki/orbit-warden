import * as THREE from 'three';
import {
  STARFIELD_POINT_SIZE,
  STARFIELD_WORLD_COUNT,
  STARFIELD_WORLD_RADIUS,
} from '../config.js';

export class Starfield {
  constructor(scene) {
    const positions = new Float32Array(STARFIELD_WORLD_COUNT * 3);
    const colors = new Float32Array(STARFIELD_WORLD_COUNT * 3);
    const palette = [
      new THREE.Color(0xffffff),
      new THREE.Color(0xdde8ff),
      new THREE.Color(0xfff0c4),
    ];

    for (let i = 0; i < STARFIELD_WORLD_COUNT; i += 1) {
      const theta = Math.random() * Math.PI * 2;
      const z = Math.random() * 2 - 1;
      const radiusAtZ = Math.sqrt(1 - z * z);
      const index = i * 3;

      positions[index] = Math.cos(theta) * radiusAtZ * STARFIELD_WORLD_RADIUS;
      positions[index + 1] = z * STARFIELD_WORLD_RADIUS;
      positions[index + 2] = Math.sin(theta) * radiusAtZ * STARFIELD_WORLD_RADIUS;

      const base = palette[Math.floor(Math.random() * palette.length)].clone();
      const brightness = 0.78 + Math.random() * 0.22;
      colors[index] = base.r * brightness;
      colors[index + 1] = base.g * brightness;
      colors[index + 2] = base.b * brightness;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const material = new THREE.PointsMaterial({
      size: STARFIELD_POINT_SIZE,
      sizeAttenuation: false,
      vertexColors: true,
      depthWrite: false,
    });

    this.points = new THREE.Points(geometry, material);
    this.points.frustumCulled = false;
    scene.add(this.points);
  }
}
