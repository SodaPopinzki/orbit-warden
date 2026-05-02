import * as THREE from 'three';

// Planet: world-space planet model and surface query API. Implemented in Prompt 2.
export class Planet {
  constructor(radius = 80) {
    this.radius = radius;
    this.center = new THREE.Vector3();
  }

  project(point) {
    const dir = new THREE.Vector3().subVectors(point, this.center).normalize();
    return this.center.clone().add(dir.multiplyScalar(this.radius));
  }
}
