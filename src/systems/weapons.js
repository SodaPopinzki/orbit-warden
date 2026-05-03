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
const EVOLVED_WEAPONS = new Set([
  'nova_cannon',
  'cluster_bomb',
  'phase_rift',
  'gravity_storm',
  'smart_swarm',
  'storm_halo',
  'solar_crucible',
]);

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

  const targets = state.activeBoss?.alive ? [...state.enemies, state.activeBoss] : state.enemies;
  for (const enemy of targets) {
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
  if (state.activeBoss?.alive) {
    visible.push(state.activeBoss);
  }
  if (visible.length === 0) {
    return null;
  }

  return visible[Math.floor(state.random.next() * visible.length)];
}

function liveTargets(state) {
  const targets = state.enemies.filter((enemy) => enemy.alive);
  if (state.activeBoss?.alive) {
    targets.push(state.activeBoss);
  }
  return targets;
}

function nearestEnemy(state, position, excluded = new Set()) {
  let best = null;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const enemy of liveTargets(state)) {
    if (excluded.has(enemy)) {
      continue;
    }
    const distance = enemy.position.distanceTo(position);
    if (distance < bestDistance) {
      best = enemy;
      bestDistance = distance;
    }
  }
  return best;
}

function damageTarget(state, target, amount) {
  if (!target?.alive) {
    return false;
  }

  const dealt = Math.min(target.hp ?? amount, amount);
  const killed = target.takeDamage(amount);
  if (target === state.activeBoss) {
    state.ultimateCharge = Math.min(100, (state.ultimateCharge ?? 0) + dealt * 0.1);
    return killed;
  }

  if (killed) {
    state.actions?.killEnemy?.(target);
  }
  return killed;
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
  const evolvedMul = EVOLVED_WEAPONS.has(weapon.id) ? (state.shipMods?.evolutionDamageMul ?? 1) : 1;
  return weapon.damage
    * (state.shipMods?.bulletDamage ?? 1)
    * (state.shipMods?.cascadeBonus ?? 1)
    * evolvedMul;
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

  frag_grenade(state, ship, weapon) {
    const count = weapon.projectiles ?? 1;
    for (let i = 0; i < count; i += 1) {
      spawnProjectile(state, ship, weapon, ship.heading + (i - (count - 1) / 2) * 0.18, {
        lifetime: weapon.lifetime,
        radius: weapon.radius,
        speed: 30,
        damage: weaponDamage(state, weapon),
        onHit(projectile) {
          state.actions?.spawnFragments?.(projectile.position, 6, 14, 0xffb000);
        },
        onExpire(projectile) {
          state.actions?.spawnFragments?.(projectile.position, 6, 14, 0xffb000);
        },
      });
    }
  },

  singularity(state, ship, weapon) {
    state.actions?.spawnSingularity?.(shipNose(ship, state.planet), {
      duration: weapon.lifetime,
      radius: weapon.radius,
      damage: weaponDamage(state, weapon) * 2,
      detonate: false,
      color: 0x6b3cff,
    });
  },

  tesla_arc(state, ship, weapon) {
    const hit = new Set();
    const jumps = (weapon.projectiles ?? 2) * (state.flags?.echoCrystal ? 2 : 1);
    for (let i = 0; i < jumps; i += 1) {
      const target = nearestEnemy(state, i === 0 ? ship.position : [...hit].at(-1)?.position ?? ship.position, hit);
      if (!target || target.position.distanceTo(ship.position) > weapon.radius) {
        break;
      }
      hit.add(target);
      damageTarget(state, target, weaponDamage(state, weapon));
      state.effects?.spawn(target.position, 5, { color: 0x7df9ff, life: 0.22, speed: 8, size: 0.8 });
    }
  },

  solar_flare(state, ship, weapon) {
    state.actions?.spawnNova?.(ship.position, weapon.radius, weaponDamage(state, weapon), 0xffc857, 0.55);
  },

  gravity_hammer(state, ship, weapon) {
    state.actions?.spawnNova?.(ship.position, weapon.radius, weaponDamage(state, weapon), 0xb69cff, 0.45);
  },

  quantum_mine(state, ship, weapon) {
    const position = ship.position.clone().addScaledVector(ship.forward, -2.5);
    state.actions?.spawnShot?.(position, ship.heading, {
      type: 'frag',
      damage: 0,
      radius: 0.6,
      speed: 0,
      lifetime: weapon.lifetime,
      color: 0xff80a0,
      onExpire(projectile) {
        state.actions?.spawnNova?.(projectile.position, weapon.radius, weaponDamage(state, weapon), 0xff80a0, 0.45);
      },
    });
  },

  cryo_beam(state, ship, weapon) {
    const projectile = spawnProjectile(state, ship, weapon, ship.heading, {
      damage: weaponDamage(state, weapon),
      lifetime: weapon.lifetime,
      pierce: 99,
      radius: 0.75,
      speed: weaponSpeed(state, BULLET_SPEED) * 0.85,
      color: 0xa8d8ff,
      onHit(projectile, enemy) {
        enemy.statusSpeedMul = Math.min(enemy.statusSpeedMul ?? 1, 0.5);
        enemy.stunnedUntil = Math.max(enemy.stunnedUntil ?? 0, state.now + 0.04);
      },
    });
    projectile.pierce = 99;
  },

  nova_cannon(state, ship, weapon) {
    spawnProjectile(state, ship, weapon, ship.heading, {
      lifetime: 4,
      radius: 1.5,
      speed: weaponSpeed(state, BULLET_SPEED) * 0.9,
      pierce: 999,
      damage: weaponDamage(state, weapon),
      color: 0xffcc55,
      customUpdate(projectile) {
        if (projectile.position.distanceTo(ship.position) > 68) {
          projectile.heading += Math.PI + (state.random?.range?.(-0.35, 0.35) ?? 0);
        }
      },
    });
  },

  cluster_bomb(state, ship, weapon) {
    const burst = (projectile) => {
      if (projectile.userData?.clustered) {
        return;
      }
      projectile.userData = { clustered: true };
      state.effects?.spawn(projectile.position, 18, { color: 0xffb000, life: 0.4, speed: 14, size: 1.3 });
      state.actions?.spawnFragments?.(projectile.position, 9, 25, 0xffcc55, true);
    };
    spawnProjectile(state, ship, weapon, ship.heading, {
      lifetime: 1.15,
      radius: 2,
      speed: 26,
      damage: weaponDamage(state, weapon),
      color: 0xffb000,
      onHit: burst,
      onExpire: burst,
    });
  },

  smart_swarm(state, ship, weapon) {
    const count = weapon.projectiles ?? 3;
    for (let i = 0; i < count; i += 1) {
      spawnProjectile(state, ship, weapon, ship.heading + (i - (count - 1) / 2) * 0.2, {
        homingTarget: randomEnemy(state),
        lifetime: weapon.lifetime,
        turnRate: 5.25,
        speed: weaponSpeed(state, BULLET_SPEED) * 0.85,
        radius: 0.42,
        damage: weaponDamage(state, weapon),
        color: 0x7df9ff,
        onHit(projectile, enemy) {
          const excluded = new Set([enemy]);
          for (let j = 0; j < 3; j += 1) {
            const target = nearestEnemy(state, projectile.position, excluded);
            if (target) {
              excluded.add(target);
            }
            state.actions?.spawnShot?.(projectile.position, projectile.heading + (j - 1) * 0.5, {
              type: 'cannon',
              damage: weaponDamage(state, weapon) * 0.55,
              speed: 64,
              lifetime: 1.6,
              radius: 0.28,
              homingTarget: target,
              turnRate: 6,
              color: 0x9be7ff,
            });
          }
        },
      });
    }
  },
};

export class WeaponManager {
  constructor() {
    this.equipped = [];
    this.orbitAngle = 0;
  }

  add(id, state = null) {
    const maxWeapons = state?.maxWeapons ?? 6;
    if (this.equipped.length >= maxWeapons || this.equipped.some((weapon) => weapon.id === id)) {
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
    if (!ship?.alive || (state.phase !== 'PLAY' && state.phase !== 'BOSS')) {
      this.clearOrbitals(state);
      return;
    }

    for (const weapon of this.equipped) {
      if (weapon.type === 'continuous') {
        this.updateContinuous(dt, ship, state, weapon);
        continue;
      }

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

  updateContinuous(dt, ship, state, weapon) {
    if (weapon.id === 'phase_rift') {
      weapon.sweepHeading = ((weapon.sweepHeading ?? 0) + (Math.PI * 2 / 4) * dt) % (Math.PI * 2);
      const center = state.planet.getCenter();
      const origin = ship.position;
      const beamDir = headingToTangent(origin, weapon.sweepHeading, center);
      for (const enemy of liveTargets(state)) {
        const toEnemy = surfaceTangent(origin, enemy.position.clone().sub(origin), center);
        const angle = Math.acos(THREE.MathUtils.clamp(toEnemy.dot(beamDir), -1, 1));
        if (angle < 0.09 && enemy.position.distanceTo(origin) <= weapon.radius) {
          damageTarget(state, enemy, weaponDamage(state, weapon) * dt);
        }
      }
      state.effects?.spawn(ship.position.clone().addScaledVector(beamDir, 12), 1, {
        color: 0xb69cff,
        life: 0.16,
        speed: 2,
        size: 0.7,
      });
      return;
    }

    if (weapon.id === 'gravity_storm') {
      weapon.orbitAngle = (weapon.orbitAngle ?? 0) + dt * 2.2;
      weapon.gravityTimer = (weapon.gravityTimer ?? 6) - dt;
      const center = state.planet.getCenter();
      const frame = tangentFrame(ship.position, center);
      for (let i = 0; i < 2; i += 1) {
        const angle = weapon.orbitAngle + i * Math.PI;
        const offset = frame.forward.clone()
          .multiplyScalar(Math.cos(angle) * 8)
          .add(frame.right.clone().multiplyScalar(Math.sin(angle) * 8));
        state.effects?.spawn(ship.position.clone().add(offset), 1, {
          color: 0x6b3cff,
          life: 0.18,
          speed: 1,
          size: 1,
        });
      }
      if (weapon.gravityTimer <= 0) {
        weapon.gravityTimer = 7;
        state.actions?.spawnSingularity?.(ship.position, {
          duration: 2,
          radius: 58,
          damage: 260,
          detonate: true,
          color: 0x6b3cff,
        });
      }
      return;
    }

    if (weapon.id === 'storm_halo') {
      weapon.tickTimer = (weapon.tickTimer ?? 0) - dt;
      if (weapon.tickTimer <= 0) {
        weapon.tickTimer = 0.125;
        const targets = liveTargets(state)
          .filter((enemy) => enemy.position.distanceTo(ship.position) <= 6 + enemy.getRadius())
          .slice(0, state.flags?.echoCrystal ? 16 : 8);
        for (const enemy of targets) {
          damageTarget(state, enemy, weaponDamage(state, weapon));
          state.effects?.spawn(enemy.position, 3, { color: 0x7df9ff, life: 0.18, speed: 8, size: 0.7 });
        }
      }
      return;
    }

    if (weapon.id === 'solar_crucible') {
      weapon.sweepHeading = ((weapon.sweepHeading ?? 0) + dt * 0.9) % (Math.PI * 2);
      const center = state.planet.getCenter();
      const origin = ship.position;
      const beamDir = headingToTangent(origin, weapon.sweepHeading, center);
      for (const enemy of liveTargets(state)) {
        const toEnemy = surfaceTangent(origin, enemy.position.clone().sub(origin), center);
        const angle = Math.acos(THREE.MathUtils.clamp(toEnemy.dot(beamDir), -1, 1));
        if (angle < 0.32 && enemy.position.distanceTo(origin) <= weapon.radius) {
          damageTarget(state, enemy, weaponDamage(state, weapon) * dt);
        }
      }
      state.effects?.spawn(ship.position.clone().addScaledVector(beamDir, 18), 2, {
        color: 0xffcc55,
        life: 0.2,
        speed: 2,
        size: 1.4,
      });
    }

    if (weapon.id === 'drone_swarm') {
      weapon.droneTimer = (weapon.droneTimer ?? 0) - dt;
      weapon.orbitAngle = (weapon.orbitAngle ?? 0) + dt * 2.6;
      const center = state.planet.getCenter();
      const frame = tangentFrame(ship.position, center);
      const count = weapon.projectiles ?? 2;
      for (let i = 0; i < count; i += 1) {
        const angle = weapon.orbitAngle + (i / count) * Math.PI * 2;
        const offset = frame.forward.clone()
          .multiplyScalar(Math.cos(angle) * 4)
          .add(frame.right.clone().multiplyScalar(Math.sin(angle) * 4));
        state.effects?.spawn(ship.position.clone().add(offset), 1, {
          color: 0x70ff8f,
          life: 0.18,
          speed: 1,
          size: 0.8,
        });
      }
      if (weapon.droneTimer <= 0) {
        weapon.droneTimer = 0.38;
        for (let i = 0; i < Math.min(count, 4); i += 1) {
          state.actions?.spawnShot?.(ship.position, ship.heading + (i / Math.max(count, 1)) * Math.PI * 2, {
            type: 'cannon',
            damage: weaponDamage(state, weapon),
            radius: 0.25,
            speed: 52,
            lifetime: 1.5,
            homing: true,
            turnRate: 4,
            color: 0x70ff8f,
          });
        }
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
