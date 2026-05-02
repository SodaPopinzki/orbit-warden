import * as THREE from 'three';

// Bullet: fast player projectile that travels along the planet tangent. Implemented in Prompt 4.
export class Bullet {
  constructor() {
    this.position = new THREE.Vector3();
    this.velocity = new THREE.Vector3();
    this.alive = false;
  }

  spawn(position, velocity) {}
  update(dt, state) {}
  despawn() {}
}
