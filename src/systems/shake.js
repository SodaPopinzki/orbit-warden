import * as THREE from 'three';

function loadShakeMul() {
  try {
    const raw = localStorage.getItem('orbitWarden:settings');
    if (!raw) return 1;
    const settings = JSON.parse(raw);
    return settings.reduceShake ? 0.3 : 1;
  } catch (e) {
    return 1;
  }
}

export class ShakeController {
  constructor() {
    this.shakes = [];
    this.multiplier = loadShakeMul();
    this._tmp = new THREE.Vector3();
  }

  refreshSettings() {
    this.multiplier = loadShakeMul();
  }

  add(magnitude, duration) {
    this.shakes.push({ magnitude: magnitude * this.multiplier, duration, age: 0 });
  }

  update(dt) {
    for (const s of this.shakes) {
      s.age += dt;
    }
    this.shakes = this.shakes.filter((s) => s.age < s.duration);
  }

  applyTo(camera, up) {
    if (this.shakes.length === 0) return;
    let total = 0;
    for (const s of this.shakes) {
      const remaining = Math.max(0, 1 - s.age / s.duration);
      total += s.magnitude * Math.sqrt(remaining);
    }
    if (total <= 0) return;
    const scale = total * 0.04;
    const right = this._tmp.crossVectors(camera.getWorldDirection(new THREE.Vector3()), up).normalize();
    camera.position.addScaledVector(right, (Math.random() * 2 - 1) * scale);
    camera.position.addScaledVector(up, (Math.random() * 2 - 1) * scale);
  }

  clear() {
    this.shakes.length = 0;
  }
}
