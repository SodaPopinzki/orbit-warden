import * as THREE from 'three';

// Pickup: temporary health, magnet, shield, and power item actor. Implemented in Prompt 5.
export class Pickup {
  constructor(type = 'health') {
    this.type = type;
    this.position = new THREE.Vector3();
    this.active = true;
  }

  update(dt, state) {}
  apply(player) {}
}
