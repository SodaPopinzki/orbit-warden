import * as THREE from 'three';

// ExperienceGem: collectible XP pickup with magnet behavior. Implemented in Prompt 5.
export class ExperienceGem {
  constructor(value = 1) {
    this.value = value;
    this.position = new THREE.Vector3();
    this.collected = false;
  }

  update(dt, state) {}
  collect() {}
}
