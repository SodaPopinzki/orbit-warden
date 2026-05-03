export function bulletsVsEnemies(projectiles, enemies) {
  const hits = [];

  for (const projectile of projectiles) {
    if (!projectile.alive || projectile.isNova || projectile.faction === 'enemy') {
      continue;
    }

    for (const enemy of enemies) {
      if (!enemy.alive) {
        continue;
      }

      if (projectile.hitIds?.has(enemy)) {
        continue;
      }

      if (projectile.contactCooldown > 0 && (enemy.orbitalHitUntil ?? 0) > projectile.spawnedAt) {
        continue;
      }

      const distance = projectile.position.distanceTo(enemy.position);
      if (distance < projectile.getRadius() + enemy.getRadius()) {
        hits.push({ projectile, enemy });
        projectile.hitIds?.add(enemy);
        if (projectile.contactCooldown > 0) {
          enemy.orbitalHitUntil = projectile.spawnedAt + projectile.contactCooldown;
        }
        if (projectile.pierce > 0) {
          projectile.pierce -= 1;
        } else {
          projectile.alive = false;
          break;
        }
      }
    }
  }

  return hits;
}

export function enemyProjectilesVsShip(projectiles, ship, now) {
  if (!ship?.alive || ship.invulnerableUntil > now) {
    return [];
  }

  const hits = [];
  for (const projectile of projectiles) {
    if (!projectile.alive || projectile.faction !== 'enemy') {
      continue;
    }

    if (ship.position.distanceTo(projectile.position) < ship.getRadius() + projectile.getRadius()) {
      hits.push(projectile);
      projectile.alive = false;
    }
  }

  return hits;
}

export function shipVsEnemies(ship, enemies, now) {
  if (!ship?.alive || ship.invulnerableUntil > now) {
    return [];
  }

  const hits = [];
  for (const enemy of enemies) {
    if (enemy.alive && ship.position.distanceTo(enemy.position) < ship.getRadius() + enemy.getRadius()) {
      hits.push(enemy);
    }
  }

  return hits;
}

export function novaVsEnemies(novas, enemies) {
  const hits = [];

  for (const nova of novas) {
    if (!nova.alive || !nova.isNova) {
      continue;
    }

    for (const enemy of enemies) {
      if (!enemy.alive || nova.hitIds.has(enemy)) {
        continue;
      }

      if (nova.position.distanceTo(enemy.position) < nova.getRadius() + enemy.getRadius()) {
        nova.hitIds.add(enemy);
        hits.push({ projectile: nova, enemy });
      }
    }
  }

  return hits;
}

export class CollisionSystem {
  update(dt, state) {
    return {
      projectileHits: bulletsVsEnemies(state.projectiles, state.enemies),
      novaHits: novaVsEnemies(state.projectiles, state.enemies),
      shipHits: shipVsEnemies(state.ship, state.enemies, state.now),
      enemyProjectileHits: enemyProjectilesVsShip(state.projectiles, state.ship, state.now),
    };
  }
}
