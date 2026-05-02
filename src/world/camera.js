import {
  CAMERA_CHASE_LERP,
  CAMERA_DISTANCE,
  CAMERA_HEIGHT,
} from '../config.js';
import { surfaceUp } from './sphericalMath.js';

export class ChaseCamera {
  constructor(camera, target) {
    this.camera = camera;
    this.target = target;
    this.distance = CAMERA_DISTANCE;
    this.height = CAMERA_HEIGHT;
  }

  update() {
    const planetCenter = this.target.planet.getCenter();
    const up = surfaceUp(this.target.position, planetCenter);
    const back = this.target.forward.clone().negate().multiplyScalar(this.distance);
    const offsetUp = up.clone().multiplyScalar(this.height);
    const desired = this.target.position.clone().add(back).add(offsetUp);

    this.camera.position.lerp(desired, CAMERA_CHASE_LERP);
    this.camera.up.copy(up);
    this.camera.lookAt(this.target.position);
  }
}
