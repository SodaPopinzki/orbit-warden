import * as THREE from 'three';

export class Particle {
  constructor(position = new THREE.Vector3(), velocity = new THREE.Vector3(), life = 0, color = 0xffffff, size = 1, type = 'debris') {
    const isMesh = position?.isObject3D;
    this.mesh = isMesh ? position : null;
    this.position = this.mesh?.position ?? new THREE.Vector3();
    this.velocity = new THREE.Vector3();
    this.life = 0;
    this.maxLife = 1;
    this.size = 1;
    this.color = new THREE.Color(0xffffff);
    this.type = 'debris';
    this.alive = false;

    if (!isMesh && life > 0) {
      this.reset(position, velocity, life, color, size, type);
    }
  }

  reset(position, velocity, life, color, size, type = 'debris') {
    this.position.copy(position);
    this.velocity.copy(velocity);
    this.life = life;
    this.maxLife = life;
    this.size = size;
    this.color.setHex(color);
    this.type = type;
    this.alive = true;

    if (this.mesh) {
      this.mesh.visible = true;
      this.mesh.scale.setScalar(size);
      this.mesh.material.color.copy(this.color);
      this.mesh.material.emissive.copy(this.color);
      this.mesh.material.opacity = 1;
    }
  }

  update(dt) {
    if (!this.alive) {
      return;
    }

    this.position.addScaledVector(this.velocity, dt);
    this.life -= dt;
    this.alive = this.life > 0;

    if (this.mesh) {
      const alpha = Math.max(this.life / this.maxLife, 0);
      this.mesh.material.opacity = alpha;
      this.mesh.visible = this.alive;
    }
  }
}
