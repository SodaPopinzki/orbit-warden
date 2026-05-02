import * as THREE from 'three';

// Enemy: base surface-walking enemy actor. Implemented in Prompt 6.
export class Enemy {
  constructor(enemyId = 'basic') {
    this.id = enemyId;
    this.position = new THREE.Vector3();
    this.hp = 0;
    this.alive = true;
  }

  update(dt, state) {}
  takeDamage(amount) {}
}
