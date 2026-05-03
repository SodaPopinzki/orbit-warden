import * as THREE from 'three';
import { BULLET_SPEED, ENTITY_CAPS, SHIP_BODY_LENGTH } from '../config.js';
import { WEAPON_DEFINITIONS } from '../data/weapons.js';
import { Projectile } from '../entities/projectile.js';
import { headingToTangent, projectToSurface, surfaceTangent, tangentFrame } from '../world/sphericalMath.js';

const FRONT_CONE_COS = Math.cos(Math.PI / 6);
const AUTO_RANGE = 30;
const ORBIT_SPEED = 2;
const SHOCKWAVE_LIFETIME = 0.5;
const SCRATCH_DIRECTION = new THREE.Vector3();

function scaleNumber(base, scaling, level) {
  if (typeof scaling === 'function') {
    return scaling(level, base);
  }

  if (typeof scaling === 'number') {
    return base * (scaling ** (level - 1));
  }

  return base;
}

function scaledWeapon(definition, level) {
  const scaling = definition.levelScaling ?? {};
  return {
    ...definition,
    level,
    damage: scaleNumber(definition.damage ?? 0, scaling.damage, level),
    cooldown: scaleNumber(definition.cooldown ?? 0, scaling.cooldown, level),
    projectiles: Math.max(1, Math.round(scaleNumber(definition.projectiles ?? 1, scaling.projectiles, level))),
    radius: scaleNumber(definition.radius ?? 0, scaling.radius, level),
    orbCount: Math.max(1, Math.round(scaleNumber(definition.orbCount ?? 0, scaling.orbCount, level))),
  };
}

function headingFromDirection(position, direction, planetCenter) {
  const frame = tangentFrame(position, planetCenter);
  const tangent = surfaceTangent(position, direction, planetCenter);
  return Math.atan2(tangent.dot(frame.right), tangent.dot(frame.forward));
}

function shipNose(ship, planet) {
  const center = planet.getCenter();
  const forward = headingToTangent(ship.position, ship.heading, center);
  return projectToSurface(
    ship.position.clone().addScaledVector(forward, SHIP_BODY_LENGTH * 0.8),
    center,
    planet.getRadius() + 0.7,
  );
}

function nearestEnemyInFront(ship, state, range = AUTO_RANGE) {
  const center = state.planet.getCenter();
  const forward = headingToTangent(ship.position, ship.heading, center);
  let best = null;
  let bestDistance = range;

  for (const enemy of state.enemies) {
    if (!enemy.alive) {
      continue;
    }

    SCRATCH_DIRECTION.subVectors(enemy.position, ship.position);
    const distance = SCRATCH_DIRECTION.length();
    if (distance > bestDistance) {
      continue;
    }

    const tangent = surfaceTangent(ship.position, SCRATCH_DIRECTION, center);
    if (tangent.dot(forward) >= FRONT_CONE_COS) {
      best = enemy;
      bestDistance = distance;
    }
  }

  return best;
}

function randomEnemy(state) {
  const visible = state.enemies.filter((enemy) => enemy.alive);
  if (visible.length === 0) {
    return null;
  }

  return visible[Math.floor(state.random.next() * visible.length)];
}

function pushProjectile(state, projectile) {
  if (state.projectiles.length >= ENTITY_CAPS.projectiles) {
    projectile.dispose();
    return;
  }

  state.projectiles.push(projectile);
  state.shotsFired += 1;
}

function weaponDamage(state, weapon) {
  return weapon.damage * (state.shipMods?.bulletDamage ?? 1);
}

function weaponSpeed(state, fallback = BULLET_SPEED) {
  return state.shipMods?.bulletSpeed ?? fallback;
}

function spawnProjectile(state, ship, weapon, heading, options = {}) {
  const projectileOptions = {
    ...options,
    speed: options.speed ?? weaponSpeed(state),
  };

  if (state.flags?.homingBullets && !projectileOptions.homingTarget && weapon.subType === 'cannon') {
    projectileOptions.homingTarget = randomEnemy(state);
    projectileOptions.turnRate = Math.max(projectileOptions.turnRate ?? 0, 1.7);
  }

  const projectile = new Projectile(
    state.scene,
    state.planet,
    shipNose(ship, state.planet),
    heading,
    weapon.subType ?? weapon.type,
    weaponDamage(state, weapon),
    projectileOptions,
  );
  pushProjectile(state, projectile);
  return projectile;
}

const FIRE_HANDLERS = {
  auto_cannon(state, ship, weapon) {
    const target = nearestEnemyInFront(ship, state);
    let heading = ship.heading;
    if (target) {
      heading = headingFromDirection(ship.position, target.position.clone().sub(ship.position), state.planet.getCenter());
    }

    const count = weapon.projectiles ?? 1;
    for (let i = 0; i < count; i += 1) {
      spawnProjectile(state, ship, weapon, heading + (i - (count - 1) / 2) * 0.08);
    }
  },

  spread_shot(state, ship, weapon) {
    const count = weapon.projectiles ?? 3;
    const total = weapon.spreadAngle ?? Math.PI / 8;
    for (let i = 0; i < count; i += 1) {
      const t = count === 1 ? 0.5 : i / (count - 1);
      spawnProjectile(state, ship, weapon, ship.heading + (t - 0.5) * total);
    }
  },

  phase_lance(state, ship, weapon) {
    const projectile = spawnProjectile(state, ship, weapon, ship.heading, {
      damage: weaponDamage(state, weapon),
      lifetime: weapon.lifetime,
      pierce: 2 + (state.shipMods?.beamPierce ?? 0),
      radius: 0.9,
      speed: weaponSpeed(state, BULLET_SPEED) * 1.25,
    });
    projectile.pierce = 2 + (state.shipMods?.beamPierce ?? 0);
  },

  pulse_nova(state, ship, weapon) {
    const nova = new Projectile(
      state.scene,
      state.planet,
      ship.position,
      ship.heading,
      'nova',
      weaponDamage(state, weapon),
      {
        isNova: true,
        maxRadius: weapon.radius,
        lifetime: SHOCKWAVE_LIFETIME,
        speed: 0,
        pierce: 99,
      },
    );
    pushProjectile(state, nova);
  },

  missile_volley(state, ship, weapon) {
    const count = weapon.projectiles ?? 2;
    for (let i = 0; i < count; i += 1) {
      spawnProjectile(state, ship, weapon, ship.heading + (i - (count - 1) / 2) * 0.18, {
        homingTarget: randomEnemy(state),
        lifetime: weapon.lifetime,
        turnRate: 2,
        speed: weaponSpeed(state, BULLET_SPEED) * 0.75,
        damage: weaponDamage(state, weapon),
      });
    }
  },
};

export class WeaponManager {
  constructor() {
    this.equipped = [];
    this.orbitAngle = 0;
  }

  add(id) {
    if (this.equipped.length >= 6 || this.equipped.some((weapon) => weapon.id === id)) {
      return false;
    }

    const definition = WEAPON_DEFINITIONS[id];
    if (!definition) {
      return false;
    }

    const weapon = {
      ...scaledWeapon(definition, 1),
      timer: definition.type === 'orbit' ? Number.POSITIVE_INFINITY : 0,
      fire: FIRE_HANDLERS[id] ?? (() => {}),
    };
    this.equipped.push(weapon);
    return true;
  }

  levelUp(id) {
    const index = this.equipped.findIndex((weapon) => weapon.id === id);
    if (index === -1) {
      return false;
    }

    const current = this.equipped[index];
    const level = Math.min(current.level + 1, 8);
    const scaled = scaledWeapon(WEAPON_DEFINITIONS[id], level);
    this.equipped[index] = {
      ...current,
      ...scaled,
      level,
      fire: FIRE_HANDLERS[id] ?? current.fire,
    };
    return true;
  }

  update(dt, ship, state) {
    if (!ship?.alive || state.phase !== 'PLAY') {
      this.clearOrbitals(state);
      return;
    }

    for (const weapon of this.equipped) {
      if (weapon.type === 'orbit') {
        this.updateOrbitals(dt, ship, state, weapon);
        continue;
      }

      weapon.timer -= dt;
      if (weapon.timer <= 0) {
        weapon.fire(state, ship, weapon);
        const burstMul = state.now < (state.shipMods?.cooldownBurstUntil ?? 0) ? 0.5 : 1;
        weapon.timer = weapon.cooldown * (state.shipMods?.cooldownMul ?? 1) * burstMul;
      }
    }
  }

  updateOrbitals(dt, ship, state, weapon) {
    this.orbitAngle += ORBIT_SPEED * dt;
    this.clearOrbitals(state);

    const center = state.planet.getCenter();
    const frame = tangentFrame(ship.position, center);
    for (let i = 0; i < weapon.orbCount; i += 1) {
      const angle = this.orbitAngle + (i / weapon.orbCount) * Math.PI * 2;
      const offset = frame.forward.clone()
        .multiplyScalar(Math.cos(angle) * weapon.orbRadius)
        .add(frame.right.clone().multiplyScalar(Math.sin(angle) * weapon.orbRadius));
      const projectile = new Projectile(
        state.scene,
        state.planet,
        ship.position.clone().add(offset),
        ship.heading,
        weapon.subType,
        weaponDamage(state, weapon),
        {
          isOrbital: true,
          lifetime: 0.1,
          radius: 0.45,
          speed: 0,
          pierce: 99,
          contactCooldown: weapon.contactCooldown,
          spawnedAt: state.now,
        },
      );
      pushProjectile(state, projectile);
    }
  }

  clearOrbitals(state) {
    for (const projectile of state.projectiles) {
      if (projectile.isOrbital) {
        projectile.alive = false;
      }
    }
  }
}
