import * as THREE from 'three';

// Projectile: shared projectile base for player and enemy weapons. Implemented in Prompt 4.
export class Projectile {
  constructor() {
    this.position = new THREE.Vector3();
    this.velocity = new THREE.Vector3();
    this.damage = 0;
    this.alive = false;
  }

  update(dt, state) {}
  hit(target) {}
}
