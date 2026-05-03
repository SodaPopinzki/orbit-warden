import * as THREE from 'three';
import { ENTITY_CAPS } from '../config.js';
import { Particle } from '../entities/particle.js';

export class ParticleSystem {
  constructor(scene, poolSize = ENTITY_CAPS.particles) {
    this.scene = scene;
    this.pool = [];
    const geometry = new THREE.SphereGeometry(0.08, 6, 4);

    for (let i = 0; i < poolSize; i += 1) {
      const material = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xffffff,
        emissiveIntensity: 0.5,
        transparent: true,
        opacity: 0,
      });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.visible = false;
      scene.add(mesh);
      this.pool.push(new Particle(mesh));
    }
  }

  spawn(position, count, params = {}) {
    const color = params.color ?? 0xffffff;
    const life = params.life ?? 0.45;
    const speed = params.speed ?? 6;
    const size = params.size ?? 1;
    const type = params.type ?? 'debris';

    for (let i = 0; i < count; i += 1) {
      const particle = this.pool.find((candidate) => !candidate.alive);
      if (!particle) {
        return;
      }

      const velocity = new THREE.Vector3(
        Math.random() * 2 - 1,
        Math.random() * 2 - 1,
        Math.random() * 2 - 1,
      ).normalize().multiplyScalar(speed * (0.5 + Math.random() * 0.5));
      particle.reset(position, velocity, life * (0.75 + Math.random() * 0.5), color, size, type);
    }
  }

  update(dt) {
    for (const particle of this.pool) {
      particle.update(dt);
    }
  }
}
