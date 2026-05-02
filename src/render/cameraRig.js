import * as THREE from 'three';

// CameraRig: follows the player around the sphere while preserving planet readability. Implemented in Prompt 3.
export class CameraRig {
  constructor(camera) {
    this.camera = camera;
    this.target = new THREE.Vector3();
  }

  update(dt, state) {}
}
