import * as THREE from 'three';

// Boss: multi-phase boss state machine. Implemented in Prompt 7.
export class Boss {
  constructor(scene, bossId) {
    this.scene = scene;
    this.id = bossId;
    this.hp = 0;
    this.phase = 1;
    this.alive = true;
  }

  update(dt, state) {}
  takeDamage(amount) {}
  getPosition() {
    return new THREE.Vector3();
  }
}
