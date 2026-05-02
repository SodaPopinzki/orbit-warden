import * as THREE from 'three';
import {
  PLANET_BUMP_OFFSET,
  PLANET_DETAIL_SEGMENTS,
  PLANET_RADIUS,
  PLANET_WORLD_ROTATION_SPEED,
} from '../config.js';

export class Planet {
  constructor(scene) {
    this.radius = PLANET_RADIUS;
    this.center = new THREE.Vector3();
    this.rotationY = 0;

    const geometry = new THREE.SphereGeometry(
      PLANET_RADIUS,
      PLANET_DETAIL_SEGMENTS,
      PLANET_DETAIL_SEGMENTS,
    );
    const positions = geometry.attributes.position;
    const colors = [];
    const color = new THREE.Color();
    const equator = new THREE.Color(0x26b099);
    const temperate = new THREE.Color(0x4fba72);
    const pole = new THREE.Color(0x8bb9ff);

    for (let i = 0; i < positions.count; i += 1) {
      const vertex = new THREE.Vector3().fromBufferAttribute(positions, i);
      const up = vertex.clone().normalize();
      const displacement = (Math.random() * 2 - 1) * PLANET_BUMP_OFFSET;
      vertex.addScaledVector(up, displacement);
      positions.setXYZ(i, vertex.x, vertex.y, vertex.z);

      const latitude = Math.abs(up.y);
      color.copy(equator).lerp(temperate, Math.min(latitude * 1.3, 1));
      color.lerp(pole, Math.max(0, latitude - 0.58) / 0.42);
      colors.push(color.r, color.g, color.b);
    }

    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.computeVertexNormals();

    const material = new THREE.MeshStandardMaterial({
      roughness: 0.9,
      metalness: 0.02,
      vertexColors: true,
    });

    this.mesh = new THREE.Mesh(geometry, material);
    scene.add(this.mesh);
  }

  project(point) {
    const dir = new THREE.Vector3().subVectors(point, this.center).normalize();
    return this.center.clone().add(dir.multiplyScalar(this.radius));
  }

  update(dt) {
    this.rotationY += dt * PLANET_WORLD_ROTATION_SPEED;
    this.mesh.rotation.y = this.rotationY;
  }

  getCenter() {
    return this.center.clone();
  }

  getRadius() {
    return this.radius;
  }
}
