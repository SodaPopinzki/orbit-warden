import * as THREE from 'three';
import { Enemy } from './enemy.js';

export const ELITE_TYPES_BY_BIOME = {
  reefs: { id: 'reef_brute', baseEnemy: 'armored' },
  tundra: { id: 'frost_lord', baseEnemy: 'frost_sentinel' },
  volcanic: { id: 'inferno_wraith', baseEnemy: 'magma_wraith' },
  forest: { id: 'spore_mother', baseEnemy: 'spore' },
  crystal: { id: 'storm_caller', baseEnemy: 'storm_drone' },
};

export class Elite extends Enemy {
  constructor(scene, planet, eliteId, position, random = Math.random) {
    const eliteType = Object.values(ELITE_TYPES_BY_BIOME).find((entry) => entry.id === eliteId)
      ?? ELITE_TYPES_BY_BIOME.reefs;
    super(scene, planet, eliteType.baseEnemy, position, 'large', random);
    this.isElite = true;
    this.eliteId = eliteType.id;
    this.eliteScale = 1.4;
    this.damage *= 1.5;
    this.hp = Math.ceil(this.def.hp * 4);
    this.mesh.scale.setScalar(this.eliteScale);
    this.material.emissive = new THREE.Color(0xffd166);
    this.material.emissiveIntensity = 0.75;

    const ringGeometry = new THREE.TorusGeometry(this.def.radius * 1.65, 0.05, 8, 36);
    const ringMaterial = new THREE.MeshBasicMaterial({
      color: 0xffd166,
      transparent: true,
      opacity: 0.82,
    });
    this.ring = new THREE.Mesh(ringGeometry, ringMaterial);
    this.ring.rotation.x = Math.PI / 2;
    this.mesh.add(this.ring);
  }

  applyDifficulty(hpMultiplier, speedMultiplier) {
    this.hpMultiplier = hpMultiplier;
    this.speedMultiplier = speedMultiplier;
    this.hp = Math.ceil(this.def.hp * 4 * hpMultiplier);
  }

  update(dt, state) {
    super.update(dt, state);
    if (this.ring) {
      this.ring.rotation.z += dt * 2.4;
    }
  }
}
