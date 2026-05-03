import * as THREE from 'three';
import { ENTITY_CAPS } from '../config.js';
import { BOSSES } from '../data/bosses.js';
import { Enemy } from './enemy.js';
import { Hazard } from './hazard.js';
import { Projectile } from './projectile.js';
import { audio } from '../audio/sfx.js';
import {
  greatCircleStep,
  headingToTangent,
  projectToSurface,
  surfaceTangent,
  surfaceUp,
  tangentFrame,
} from '../world/sphericalMath.js';

const BOSS_HOVER = 3;
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
const SCRATCH = new THREE.Vector3();

function displaceGeometry(geometry, amount) {
  const positions = geometry.attributes.position;
  for (let i = 0; i < positions.count; i += 1) {
    const x = positions.getX(i);
    const y = positions.getY(i);
    const z = positions.getZ(i);
    const pulse = Math.sin(i * 12.9898 + x * 2.17 + y * 3.31 + z * 1.73) * amount;
    SCRATCH.set(x, y, z).normalize().multiplyScalar(pulse);
    positions.setXYZ(i, x + SCRATCH.x, y + SCRATCH.y, z + SCRATCH.z);
  }
  positions.needsUpdate = true;
  geometry.computeVertexNormals();
  return geometry;
}

function headingToward(position, target, center) {
  const frame = tangentFrame(position, center);
  const direction = surfaceTangent(position, target.clone().sub(position), center);
  return Math.atan2(direction.dot(frame.right), direction.dot(frame.forward));
}

function angleDelta(a, b) {
  return Math.atan2(Math.sin(a - b), Math.cos(a - b));
}

function makeMaterial(color, opacity = 1) {
  return new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.95,
    roughness: 0.46,
    metalness: 0.12,
    transparent: opacity < 1,
    opacity,
    side: THREE.DoubleSide,
  });
}

function mesh(geometry, material, scale = 1) {
  const child = new THREE.Mesh(displaceGeometry(geometry, 0.1 * scale), material);
  child.castShadow = false;
  return child;
}

function makeSurfaceCircle(scene, planet, position, radius, color, opacity = 0.45) {
  const geometry = new THREE.CircleGeometry(radius, 48);
  const material = makeMaterial(color, opacity);
  const marker = new THREE.Mesh(geometry, material);
  marker.position.copy(projectToSurface(position, planet.getCenter(), planet.getRadius() + 0.18));
  marker.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), surfaceUp(marker.position, planet.getCenter()));
  scene.add(marker);
  return marker;
}

function makeConeTelegraph(scene, planet, position, heading, range, arc, color) {
  const vertices = [0, 0, 0];
  const segments = 24;
  for (let i = 0; i <= segments; i += 1) {
    const t = i / segments;
    const angle = -arc / 2 + arc * t;
    vertices.push(Math.sin(angle) * range, Math.cos(angle) * range, 0);
  }

  const indices = [];
  for (let i = 1; i <= segments; i += 1) {
    indices.push(0, i, i + 1);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const marker = new THREE.Mesh(geometry, makeMaterial(color, 0.36));
  marker.position.copy(projectToSurface(position, planet.getCenter(), planet.getRadius() + 0.2));
  const up = surfaceUp(marker.position, planet.getCenter());
  marker.up.copy(up);
  marker.lookAt(marker.position.clone().add(headingToTangent(marker.position, heading, planet.getCenter())));
  scene.add(marker);
  return marker;
}

function disposeObject(scene, object) {
  if (!object) {
    return;
  }

  scene.remove(object);
  object.traverse((child) => {
    child.geometry?.dispose?.();
    child.material?.dispose?.();
  });
}

function spawnProjectile(state, position, heading, stats, type = 'orb') {
  if (state.projectiles.length >= ENTITY_CAPS.projectiles) {
    return;
  }

  state.projectiles.push(new Projectile(
    state.scene,
    state.planet,
    position,
    heading,
    type,
    stats.damage,
    {
      faction: 'enemy',
      color: stats.color,
      speed: stats.speed,
      lifetime: stats.lifetime ?? 3,
      radius: stats.radius,
      pierce: stats.pierce ?? 0,
    },
  ));
}

export class BossMinion {
  constructor(scene, planet, bossDef, position, options = {}) {
    this.scene = scene;
    this.planet = planet;
    this.def = {
      id: `${bossDef.id}_mini`,
      color: bossDef.color,
      scoreValue: options.scoreValue ?? 220,
    };
    this.name = `${bossDef.name} Echo`;
    this.alive = true;
    this.heading = options.heading ?? 0;
    this.speed = options.speed ?? bossDef.speed * 0.65;
    this.damage = options.damage ?? bossDef.touchDamage;
    this.radius = Math.max(1.8, bossDef.scale * 5 * (options.scaleMultiplier ?? 0.35));
    this.hp = Math.max(1, Math.floor(bossDef.hp * (options.hpMultiplier ?? 0.12)));

    this.material = makeMaterial(bossDef.color);
    this.mesh = new THREE.Group();
    this.mesh.add(mesh(new THREE.IcosahedronGeometry(this.radius, 1), this.material, bossDef.scale));
    this.position = this.mesh.position;
    this.position.copy(projectToSurface(position, planet.getCenter(), planet.getRadius() + BOSS_HOVER));
    scene.add(this.mesh);
    this.orient();
  }

  update(dt, state) {
    if (!this.alive) {
      return;
    }

    const center = this.planet.getCenter();
    if (state.ship?.alive) {
      this.heading = headingToward(this.position, state.ship.position, center);
    }
    this.position.copy(greatCircleStep(
      this.position,
      this.heading,
      this.speed * dt,
      this.planet.getRadius() + BOSS_HOVER,
      center,
    ));
    this.orient();
    this.mesh.rotation.y += dt * 1.6;
  }

  orient() {
    const center = this.planet.getCenter();
    const up = surfaceUp(this.position, center);
    this.mesh.up.copy(up);
    this.mesh.lookAt(this.position.clone().add(headingToTangent(this.position, this.heading, center)));
  }

  takeDamage(amount) {
    this.hp -= amount;
    this.material.emissiveIntensity = 1.6;
    if (this.hp <= 0) {
      this.alive = false;
      return true;
    }
    return false;
  }

  split() {
    return [];
  }

  spawnDeathTrigger() {}

  getRadius() {
    return this.radius;
  }

  dispose() {
    disposeObject(this.scene, this.mesh);
  }
}

export class Boss {
  constructor(scene, planet, bossDef, position) {
    this.scene = scene;
    this.planet = planet;
    this.def = bossDef;
    this.id = bossDef.id;
    this.name = bossDef.name;
    this.hp = bossDef.hp;
    this.maxHp = bossDef.hp;
    this.phase = 1;
    this.attackTimer = 0.5;
    this.activeAttack = null;
    this.alive = true;
    this.heading = 0;
    this.phaseEntered = new Set([1]);
    this.splitHeads = 0;
    this.fragmented = false;
    this.flashTimer = 0;

    this.material = makeMaterial(bossDef.color);
    this.mesh = new THREE.Group();
    this.buildComposite();
    this.position = this.mesh.position;
    this.position.copy(projectToSurface(
      position,
      planet.getCenter(),
      planet.getRadius() + (bossDef.hoverHeight ?? BOSS_HOVER),
    ));
    scene.add(this.mesh);
    this.orient();
  }

  buildComposite() {
    const scale = this.def.scale;
    if (this.id === 'reef_crown') {
      this.mesh.add(mesh(new THREE.IcosahedronGeometry(6 * scale, 1), this.material, scale));
      for (let i = 0; i < 8; i += 1) {
        const claw = mesh(new THREE.ConeGeometry(1.1 * scale, 5.5 * scale, 10), this.material, scale);
        const angle = (i / 8) * Math.PI * 2;
        claw.position.set(Math.cos(angle) * 7 * scale, Math.sin(angle) * 7 * scale, 0);
        claw.rotation.z = -angle + Math.PI / 2;
        this.mesh.add(claw);
      }
      return;
    }

    if (this.id === 'glacier_mantis') {
      this.mesh.add(mesh(new THREE.BoxGeometry(9 * scale, 3 * scale, 5 * scale), this.material, scale));
      for (let i = 0; i < 4; i += 1) {
        const arm = mesh(new THREE.ConeGeometry(0.9 * scale, 8 * scale, 8), this.material, scale);
        arm.position.set((i < 2 ? -1 : 1) * 5.4 * scale, (i % 2 === 0 ? -1 : 1) * 2.4 * scale, 0);
        arm.rotation.z = (i < 2 ? 1 : -1) * Math.PI / 2.5;
        this.mesh.add(arm);
      }
      for (let i = 0; i < 2; i += 1) {
        const head = mesh(new THREE.SphereGeometry(1.4 * scale, 16, 10), this.material, scale);
        head.position.set((i === 0 ? -1 : 1) * 2 * scale, 3.3 * scale, 1.1 * scale);
        this.mesh.add(head);
      }
      return;
    }

    if (this.id === 'pyrohydra') {
      for (let i = 0; i < 3; i += 1) {
        const head = mesh(new THREE.SphereGeometry((3.6 - i * 0.25) * scale, 18, 12), this.material, scale);
        head.position.set((i - 1) * 4.2 * scale, i * 1.1 * scale, 0);
        this.mesh.add(head);
      }
      return;
    }

    if (this.id === 'mother_bloom') {
      for (let i = 0; i < 10; i += 1) {
        const petal = mesh(new THREE.PlaneGeometry(4 * scale, 9 * scale, 4, 4), this.material, scale);
        const angle = (i / 10) * Math.PI * 2;
        petal.position.set(Math.cos(angle) * 4.5 * scale, Math.sin(angle) * 4.5 * scale, 0);
        petal.rotation.z = angle;
        this.mesh.add(petal);
      }
      for (let i = 0; i < 5; i += 1) {
        const seed = mesh(new THREE.ConeGeometry(0.9 * scale, 3.6 * scale, 8), this.material, scale);
        const angle = (i / 5) * Math.PI * 2 + 0.3;
        seed.position.set(Math.cos(angle) * 2.2 * scale, Math.sin(angle) * 2.2 * scale, 1.1 * scale);
        this.mesh.add(seed);
      }
      return;
    }

    if (this.id === 'tempest_lord') {
      for (let ring = 0; ring < 3; ring += 1) {
        const count = 6 + ring * 4;
        for (let i = 0; i < count; i += 1) {
          const shard = mesh(new THREE.OctahedronGeometry((0.9 + ring * 0.3) * scale, 0), this.material, scale);
          const angle = (i / count) * Math.PI * 2;
          shard.position.set(Math.cos(angle) * (3.5 + ring * 2.3) * scale, Math.sin(angle) * (3.5 + ring * 2.3) * scale, ring * 0.8);
          this.mesh.add(shard);
        }
      }
      return;
    }

    for (let i = 0; i < 2; i += 1) {
      const phantom = new THREE.Group();
      phantom.add(mesh(new THREE.IcosahedronGeometry(3.6 * scale, 1), this.material, scale));
      phantom.position.set((i === 0 ? -1 : 1) * 6 * scale, 0, 0);
      this.mesh.add(phantom);
    }
    const singularity = mesh(new THREE.SphereGeometry(2.1 * scale, 20, 14), this.material, scale);
    this.mesh.add(singularity);
  }

  update(dt, state) {
    if (!this.alive) {
      return;
    }

    this.flashTimer = Math.max(0, this.flashTimer - dt);
    this.material.emissiveIntensity = this.flashTimer > 0 ? 1.8 : 0.95 + Math.sin(state.now * 5) * 0.18;
    this.updatePhase(state);
    this.updateMovement(dt, state);
    this.updateAttack(dt, state);
    this.mesh.rotation.z += dt * (this.id === 'tempest_lord' ? 1.1 : 0.35);
  }

  updatePhase(state) {
    const next = this.def.phases[this.phase];
    if (next && this.hp / this.maxHp <= next.hpThreshold) {
      this.incrementPhase(state);
    }
  }

  updateMovement(dt, state) {
    if (this.def.stationary) {
      this.orient();
      return;
    }

    const center = this.planet.getCenter();
    if (state.ship?.alive) {
      this.heading = headingToward(this.position, state.ship.position, center);
    }

    if (this.activeAttack?.type === 'spinning_charge') {
      this.position.copy(greatCircleStep(
        this.position,
        this.activeAttack.heading,
        this.activeAttack.stats.speed * dt,
        this.planet.getRadius() + (this.def.hoverHeight ?? BOSS_HOVER),
        center,
      ));
    } else if (this.id === 'tempest_lord') {
      const tangent = headingToTangent(this.position, this.heading + Math.PI / 2, center);
      this.position.addScaledVector(tangent, this.def.speed * dt * 0.45);
      this.position.copy(projectToSurface(this.position, center, this.planet.getRadius() + this.def.hoverHeight));
    } else {
      this.position.copy(greatCircleStep(
        this.position,
        this.heading,
        this.def.speed * dt,
        this.planet.getRadius() + (this.def.hoverHeight ?? BOSS_HOVER),
        center,
      ));
    }

    this.orient();
  }

  updateAttack(dt, state) {
    if (this.activeAttack) {
      this.runActiveAttack(dt, state);
      return;
    }

    this.attackTimer -= dt;
    if (this.attackTimer > 0) {
      return;
    }

    const phase = this.def.phases[this.phase - 1] ?? this.def.phases[0];
    const attacks = phase.attacks;
    const attack = attacks[Math.floor((state.random?.next?.() ?? Math.random()) * attacks.length)];
    this[attack]?.(state);
    this.attackTimer = this.def.attackCooldown;
  }

  runActiveAttack(dt, state) {
    const attack = this.activeAttack;
    attack.elapsed += dt;

    if (attack.type === 'claw_slam' && !attack.fired && attack.elapsed >= attack.stats.telegraph) {
      this.resolveClawSlam(state, attack);
      attack.fired = true;
    }

    if (attack.type === 'tail_sweep') {
      this.updateTailSweep(state, attack);
    }

    if (attack.type === 'spinning_charge') {
      this.updateSpinningCharge(dt, state, attack);
    }

    if (attack.type === 'sniper_laser' && !attack.fired && attack.elapsed >= attack.stats.telegraph) {
      spawnProjectile(state, this.position, attack.heading, { ...attack.stats, color: this.def.color }, 'beam');
      attack.fired = true;
    }

    if (attack.type === 'seedling_plant') {
      this.updateSeedlings(state, attack);
    }

    if (attack.type === 'lightning_zone') {
      this.updateLightningZone(dt, state, attack);
    }

    if (attack.type === 'fragment_split') {
      this.updateFragmentSplit(state, attack);
    }

    if (attack.elapsed >= attack.duration) {
      this.finishActiveAttack();
    }
  }

  finishActiveAttack() {
    const attack = this.activeAttack;
    disposeObject(this.scene, attack?.marker);
    if (attack?.markers) {
      for (const marker of attack.markers) {
        disposeObject(this.scene, marker);
      }
    }
    this.activeAttack = null;
  }

  incrementPhase(state) {
    if (this.phase >= this.def.phases.length) {
      return;
    }

    this.phase += 1;
    this.phaseEntered.add(this.phase);
    audio.bossPhase();
    state.shake?.add(20, 0.5);
    state.effects?.spawn(this.position, 80, {
      color: this.def.color,
      life: 0.75,
      speed: 16,
      size: 1.8,
    });

    if (this.id === 'tempest_lord') {
      this.rotation_tilt(state);
    }
  }

  claw_slam(state) {
    const stats = this.def.attackStats.claw_slam;
    const heading = state.ship?.alive
      ? headingToward(this.position, state.ship.position, this.planet.getCenter())
      : this.heading;
    const marker = makeConeTelegraph(this.scene, this.planet, this.position, heading, stats.range, stats.arc, this.def.color);
    this.activeAttack = {
      type: 'claw_slam',
      elapsed: 0,
      duration: stats.telegraph + 0.25,
      stats,
      heading,
      marker,
      fired: false,
    };
  }

  resolveClawSlam(state, attack) {
    state.shake?.add(16, 0.25);
    state.effects?.spawn(this.position, 24, { color: this.def.color, life: 0.35, speed: 11, size: 1.4 });
    if (!state.ship?.alive) {
      return;
    }

    const center = this.planet.getCenter();
    const toShip = state.ship.position.clone().sub(this.position);
    const distance = toShip.length();
    const shipHeading = headingToward(this.position, state.ship.position, center);
    if (distance <= attack.stats.range && Math.abs(angleDelta(shipHeading, attack.heading)) <= attack.stats.arc / 2) {
      state.ship.takeDamage(attack.stats.damage, state.now);
    }
  }

  tail_sweep() {
    const stats = this.def.attackStats.tail_sweep;
    this.activeAttack = {
      type: 'tail_sweep',
      elapsed: 0,
      duration: stats.duration,
      stats,
      nextPulse: 0,
      startHeading: this.heading - stats.arc / 2,
      pulsesDone: 0,
    };
  }

  updateTailSweep(state, attack) {
    if (attack.pulsesDone >= attack.stats.pulses || attack.elapsed < attack.nextPulse) {
      return;
    }

    const t = attack.stats.pulses <= 1 ? 0.5 : attack.pulsesDone / (attack.stats.pulses - 1);
    const heading = attack.startHeading + attack.stats.arc * t;
    spawnProjectile(state, this.position, heading, { ...attack.stats, color: this.def.color, lifetime: 2.1 }, 'beam');
    attack.pulsesDone += 1;
    attack.nextPulse = attack.elapsed + attack.stats.duration / attack.stats.pulses;
  }

  spawn_minions(state, type = null, count = null) {
    const phase = this.def.phases[this.phase - 1] ?? this.def.phases[0];
    const stats = this.def.attackStats.spawn_minions;
    const entries = type ? [[type, count ?? 1]] : Object.entries(phase.spawnsPer ?? {});
    for (const [enemyType, baseCount] of entries) {
      const total = Math.max(0, Math.round(baseCount * stats.countMultiplier));
      for (let i = 0; i < total && state.enemies.length < ENTITY_CAPS.enemies; i += 1) {
        const position = greatCircleStep(
          this.position,
          (i / Math.max(total, 1)) * Math.PI * 2 + (state.random?.range?.(-0.4, 0.4) ?? 0),
          stats.radius,
          this.planet.getRadius() + 1,
          this.planet.getCenter(),
        );
        state.enemies.push(new Enemy(this.scene, this.planet, enemyType, position, 'large', () => state.random.next()));
      }
    }
    state.effects?.spawn(this.position, 18, { color: this.def.color, life: 0.4, speed: 8, size: 1.1 });
  }

  spinning_charge() {
    const stats = this.def.attackStats.spinning_charge;
    this.activeAttack = {
      type: 'spinning_charge',
      elapsed: 0,
      duration: stats.duration,
      stats,
      heading: this.heading + Math.PI / 2,
      nextSpike: 0,
    };
  }

  updateSpinningCharge(dt, state, attack) {
    attack.heading += dt * 0.9;
    if (attack.elapsed < attack.nextSpike || state.hazards.length >= ENTITY_CAPS.projectiles) {
      return;
    }

    state.hazards.push(new Hazard(this.scene, this.planet, this.position, 'lava_pool', {
      lifetime: 2.5,
      radius: attack.stats.spikeRadius,
      dotPerSecond: attack.stats.spikeDamage,
      color: this.def.color,
    }));
    attack.nextSpike = attack.elapsed + attack.stats.spikeEvery;
  }

  sniper_laser(state) {
    const stats = this.def.attackStats.sniper_laser;
    const predicted = state.ship?.position.clone() ?? this.position.clone();
    if (state.ship?.velocity) {
      predicted.addScaledVector(state.ship.velocity, stats.prediction);
    }
    const heading = headingToward(this.position, predicted, this.planet.getCenter());
    const marker = makeConeTelegraph(this.scene, this.planet, this.position, heading, 40, 0.16, this.def.color);
    this.activeAttack = {
      type: 'sniper_laser',
      elapsed: 0,
      duration: stats.telegraph + 0.2,
      stats,
      heading,
      marker,
      fired: false,
    };
  }

  head_split(state) {
    const stats = this.def.attackStats.head_split;
    if (this.splitHeads >= stats.count) {
      this.petal_spiral(state);
      return;
    }

    for (let i = 0; i < stats.count && state.enemies.length < ENTITY_CAPS.enemies; i += 1) {
      const position = greatCircleStep(
        this.position,
        this.heading + Math.PI / 2 + i,
        stats.splitDistance,
        this.planet.getRadius() + BOSS_HOVER,
        this.planet.getCenter(),
      );
      state.enemies.push(new BossMinion(this.scene, this.planet, this.def, position, stats));
      this.splitHeads += 1;
    }
    state.effects?.spawn(this.position, 30, { color: this.def.color, life: 0.5, speed: 12, size: 1.2 });
  }

  petal_spiral(state) {
    const stats = this.def.attackStats.petal_spiral;
    for (let i = 0; i < stats.count; i += 1) {
      spawnProjectile(
        state,
        this.position,
        this.heading + i * GOLDEN_ANGLE,
        { ...stats, color: this.def.color },
        'frag',
      );
    }
  }

  seedling_plant(state) {
    const stats = this.def.attackStats.seedling_plant;
    const markers = [];
    const spots = [];
    for (let i = 0; i < stats.count; i += 1) {
      const position = greatCircleStep(
        state.ship?.position ?? this.position,
        (i / stats.count) * Math.PI * 2 + (state.random?.range?.(-0.35, 0.35) ?? 0),
        stats.radius,
        this.planet.getRadius() + 0.2,
        this.planet.getCenter(),
      );
      spots.push(position);
      markers.push(makeSurfaceCircle(this.scene, this.planet, position, 2.7, this.def.color, 0.42));
    }
    this.activeAttack = {
      type: 'seedling_plant',
      elapsed: 0,
      duration: stats.growSeconds + 0.2,
      stats,
      spots,
      markers,
      grown: false,
    };
  }

  updateSeedlings(state, attack) {
    if (attack.grown || attack.elapsed < attack.stats.growSeconds) {
      return;
    }

    for (const spot of attack.spots) {
      if (state.enemies.length >= ENTITY_CAPS.enemies) {
        break;
      }
      state.enemies.push(new Enemy(this.scene, this.planet, attack.stats.enemyType, spot, 'large', () => state.random.next()));
      state.effects?.spawn(spot, 10, { color: this.def.color, life: 0.35, speed: 6, size: 0.9 });
    }
    attack.grown = true;
  }

  lightning_zone(state) {
    const stats = this.def.attackStats.lightning_zone;
    const target = state.ship?.position ?? this.position;
    const marker = makeSurfaceCircle(this.scene, this.planet, target, stats.radius, this.def.color, 0.34);
    this.activeAttack = {
      type: 'lightning_zone',
      elapsed: 0,
      duration: stats.duration,
      stats,
      marker,
      nextStrike: stats.telegraph,
      target: marker.position.clone(),
    };
  }

  updateLightningZone(dt, state, attack) {
    if (attack.elapsed < attack.nextStrike) {
      return;
    }

    state.effects?.spawn(attack.target, 12, { color: this.def.color, life: 0.25, speed: 18, size: 1.2 });
    if (state.ship?.alive && state.ship.position.distanceTo(attack.target) <= attack.stats.radius + state.ship.getRadius()) {
      state.ship.takeDamage(attack.stats.damage, state.now, { invulnerableSeconds: 0.08 });
    }
    attack.nextStrike = attack.elapsed + attack.stats.strikeEvery;
  }

  rotation_tilt(state) {
    const stats = this.def.attackStats.rotation_tilt;
    state.cameraTilt = {
      elapsed: 0,
      duration: stats.duration,
      angle: stats.angle,
    };
  }

  fragment_split(state) {
    const stats = this.def.attackStats.fragment_split;
    this.fragmented = true;
    for (const child of this.mesh.children) {
      child.userData.baseX = child.position.x;
    }
    state.effects?.spawn(this.position, 36, { color: this.def.color, life: 0.5, speed: 14, size: 1.2 });
    this.activeAttack = {
      type: 'fragment_split',
      elapsed: 0,
      duration: stats.duration,
      stats,
      nextShot: 0,
    };
  }

  updateFragmentSplit(state, attack) {
    for (let i = 0; i < this.mesh.children.length; i += 1) {
      const child = this.mesh.children[i];
      const direction = i % 2 === 0 ? -1 : 1;
      if (child.userData.baseX !== undefined) {
        child.position.x = child.userData.baseX + Math.sin(attack.elapsed * 3 + i) * attack.stats.phantomOffset * direction;
      }
    }

    if (attack.elapsed < attack.nextShot) {
      return;
    }

    for (const child of this.mesh.children.slice(0, 2)) {
      const origin = child.getWorldPosition(new THREE.Vector3());
      const heading = state.ship?.alive
        ? headingToward(origin, state.ship.position, this.planet.getCenter())
        : this.heading;
      spawnProjectile(state, origin, heading, { ...attack.stats, color: this.def.color, lifetime: 2.5 }, 'frag');
    }
    attack.nextShot = attack.elapsed + attack.stats.shootEvery;
  }

  minion_summon_all(state) {
    const stats = this.def.attackStats.minion_summon_all;
    const prior = BOSSES.filter((boss) => boss.id !== 'voidwalker');
    for (let i = 0; i < prior.length && state.enemies.length < ENTITY_CAPS.enemies; i += 1) {
      const position = greatCircleStep(
        this.position,
        (i / prior.length) * Math.PI * 2,
        18,
        this.planet.getRadius() + BOSS_HOVER,
        this.planet.getCenter(),
      );
      state.enemies.push(new BossMinion(this.scene, this.planet, prior[i], position, stats));
    }
    state.effects?.spawn(this.position, 50, { color: this.def.color, life: 0.65, speed: 18, size: 1.6 });
  }

  takeDamage(amount) {
    this.hp = Math.max(0, this.hp - amount);
    this.flashTimer = 0.08;
    if (this.hp <= 0) {
      this.alive = false;
      return true;
    }
    return false;
  }

  getRadius() {
    return this.def.scale * 8;
  }

  getPosition() {
    return this.position;
  }

  orient() {
    const center = this.planet.getCenter();
    const up = surfaceUp(this.position, center);
    this.mesh.up.copy(up);
    this.mesh.lookAt(this.position.clone().add(headingToTangent(this.position, this.heading, center)));
  }

  dispose() {
    this.finishActiveAttack();
    disposeObject(this.scene, this.mesh);
  }
}
