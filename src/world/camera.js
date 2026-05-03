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
    this.baseDistance = CAMERA_DISTANCE;
  }

  update(dt = 0, state = null) {
    const planetCenter = this.target.planet.getCenter();
    const up = surfaceUp(this.target.position, planetCenter);
    let distance = this.baseDistance;
    if (state?.cameraZoomPulse) {
      const pulse = state.cameraZoomPulse;
      const t = Math.min((state.now - pulse.startedAt) / pulse.duration, 1);
      distance -= Math.sin(t * Math.PI) * pulse.amount;
      if (t >= 1) {
        state.cameraZoomPulse = null;
      }
    }

    const back = this.target.forward.clone().negate().multiplyScalar(distance);
    const offsetUp = up.clone().multiplyScalar(this.height);
    const desired = this.target.position.clone().add(back).add(offsetUp);

    this.camera.position.lerp(desired, CAMERA_CHASE_LERP);
    let cameraUp = up;
    if (state?.cameraTilt) {
      state.cameraTilt.elapsed += dt;
      const t = Math.min(state.cameraTilt.elapsed / state.cameraTilt.duration, 1);
      const eased = Math.sin(t * Math.PI);
      cameraUp = up.clone().applyAxisAngle(this.target.forward, state.cameraTilt.angle * eased);
      if (t >= 1) {
        state.cameraTilt = null;
      }
    }

    if (state?.shake?.duration > 0) {
      state.shake.duration = Math.max(0, state.shake.duration - dt);
      const shakeScale = (state.shake.intensity / 100) * (state.shake.duration > 0 ? 1 : 0);
      this.camera.position.addScaledVector(up, (Math.random() * 2 - 1) * shakeScale);
      if (state.shake.duration <= 0) {
        state.shake.intensity = 0;
      }
    }

    this.camera.up.copy(cameraUp);
    this.camera.lookAt(this.target.position);
  }
}
