import * as THREE from 'three';

// Player: Asteroids-style thrust, turn, dash, and surface projection. Implemented in Prompt 2.
export class Player {
  constructor() {
    this.position = new THREE.Vector3(0, 80, 0);
    this.velocity = new THREE.Vector3();
    this.forward = new THREE.Vector3(0, 0, -1);
    this.hp = 100;
  }

  update(dt, input, state) {}
  takeDamage(amount) {}
}
