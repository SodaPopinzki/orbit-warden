import * as THREE from 'three';
import {
  PLANET_RADIUS,
  PLAYER_RADIUS,
  SHIP_BLINK_RATE,
  SHIP_BLINK_VISIBLE_MODULO,
  SHIP_BODY_LENGTH,
  SHIP_BODY_RADIUS,
  SHIP_BODY_SEGMENTS,
  SHIP_BRAKE_DAMPING,
  SHIP_DRAG,
  SHIP_FLAME_LENGTH,
  SHIP_FLAME_OFFSET,
  SHIP_FLAME_RADIUS,
  SHIP_FLAME_SEGMENTS,
  SHIP_HOVER_HEIGHT,
  SHIP_HP_BASE,
  SHIP_INVULN_OPACITY,
  SHIP_MAX_SPEED,
  SHIP_NORMAL_OPACITY,
  SHIP_RESPAWN_INVULN,
  SHIP_THRUST,
  SHIP_TURN_SPEED,
} from '../config.js';
import {
  headingToTangent,
  moveAlongSurface,
  projectToSurface,
  surfaceTangent,
  surfaceUp,
} from '../world/sphericalMath.js';

export class Ship {
  constructor(scene, planet, shipClass = 'drifter') {
    this.planet = planet;
    this.shipClass = shipClass;
    this.heading = 0;
    this.velocity = new THREE.Vector3();
    this.hp = SHIP_HP_BASE;
    this.maxHp = SHIP_HP_BASE;
    this.radius = PLAYER_RADIUS;
    this.shieldHp = 0;
    this.alive = true;
    this.invulnerableUntil = 0;

    const geometry = new THREE.ConeGeometry(SHIP_BODY_RADIUS, SHIP_BODY_LENGTH, SHIP_BODY_SEGMENTS);
    geometry.rotateX(-Math.PI / 2);
    const material = new THREE.MeshStandardMaterial({
      color: 0xe9fbff,
      emissive: 0x123c45,
      roughness: 0.42,
      metalness: 0.25,
      transparent: true,
    });

    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.position.set(PLANET_RADIUS + SHIP_HOVER_HEIGHT, 0, 0);

    const flameGeometry = new THREE.ConeGeometry(SHIP_FLAME_RADIUS, SHIP_FLAME_LENGTH, SHIP_FLAME_SEGMENTS);
    flameGeometry.rotateX(Math.PI / 2);
    const flameMaterial = new THREE.MeshBasicMaterial({
      color: 0xff8b3d,
      transparent: true,
      opacity: 0.78,
    });
    this.flame = new THREE.Mesh(flameGeometry, flameMaterial);
    this.flame.position.z = SHIP_FLAME_OFFSET;
    this.mesh.add(this.flame);

    scene.add(this.mesh);
    this.orient();
  }

  get position() {
    return this.mesh.position;
  }

  get forward() {
    return headingToTangent(this.position, this.heading, this.planet.getCenter());
  }

  get speed() {
    return this.velocity.length();
  }

  getRadius() {
    return SHIP_BODY_LENGTH * 0.65;
  }

  respawn(position, now) {
    this.position.copy(position);
    this.velocity.set(0, 0, 0);
    this.hp = this.maxHp;
    this.shieldHp = 0;
    this.alive = true;
    this.invulnerableUntil = now + SHIP_RESPAWN_INVULN;
    this.mesh.visible = true;
    this.orient();
  }

  update(dt, input, now, planet = this.planet, mods = {}) {
    if (!this.alive) {
      return;
    }

    this.planet = planet;

    if (input.isDown('a') || input.isDown('arrowleft')) {
      this.heading -= SHIP_TURN_SPEED * dt;
    }

    if (input.isDown('d') || input.isDown('arrowright')) {
      this.heading += SHIP_TURN_SPEED * dt;
    }

    const forward = this.forward;

    if (input.isDown('w') || input.isDown('arrowup')) {
      this.velocity.addScaledVector(forward, SHIP_THRUST * (mods.thrustMul ?? this.thrustMul ?? 1) * dt);
    }

    if (input.isDown('s') || input.isDown('arrowdown')) {
      this.velocity.multiplyScalar(SHIP_BRAKE_DAMPING);
    }

    this.velocity.multiplyScalar(Math.pow(SHIP_DRAG, dt * 60));

    const maxSpeed = mods.maxSpeed ?? SHIP_MAX_SPEED;
    const dashMul = now < (mods.dashBoostUntil ?? 0) ? 4 : 1;
    if (this.velocity.length() > maxSpeed * dashMul) {
      this.velocity.setLength(maxSpeed * dashMul);
    }

    const center = planet.getCenter();
    const speed = this.velocity.length();
    if (speed > Number.EPSILON) {
      this.velocity.copy(surfaceTangent(this.position, this.velocity, center).multiplyScalar(speed));
      this.position.copy(moveAlongSurface(
        this.position,
        this.velocity,
        speed * dt,
        planet.getRadius() + SHIP_HOVER_HEIGHT,
        center,
      ));
    } else {
      this.position.copy(projectToSurface(this.position, center, planet.getRadius() + SHIP_HOVER_HEIGHT));
    }

    this.orient();
    this.flame.visible = input.isDown('w') || input.isDown('arrowup');
    this.mesh.material.opacity = this.invulnerableUntil > now
      && (now * SHIP_BLINK_RATE) % SHIP_BLINK_VISIBLE_MODULO < SHIP_NORMAL_OPACITY
      ? SHIP_INVULN_OPACITY
      : SHIP_NORMAL_OPACITY;
  }

  orient() {
    const center = this.planet.getCenter();
    const up = surfaceUp(this.position, center);
    this.mesh.up.copy(up);
    this.mesh.lookAt(this.position.clone().add(this.forward));
  }

  takeDamage(amount, now, options = {}) {
    if ((this.invulnerableUntil > now && !options.ignoreInvulnerability) || !this.alive) {
      return false;
    }

    if (this.shieldHp > 0 && !options.ignoreShield) {
      this.shieldHp -= 1;
      this.invulnerableUntil = now + (options.invulnerableSeconds ?? 0.25);
      return true;
    }

    this.hp -= amount;
    this.invulnerableUntil = now + (options.invulnerableSeconds ?? SHIP_RESPAWN_INVULN);

    if (this.hp <= 0) {
      this.hp = 0;
      this.alive = false;
    }

    return true;
  }
}
