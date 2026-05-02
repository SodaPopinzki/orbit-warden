# Orbit Warden Agent Build Guide

Orbit Warden is Asteroids movement combined with Vampire Survivors progression, played on the surface of a 3D rotating planet. This document is the project contract for all future coding agents.

## Stack

- Vite + Vanilla JavaScript.
- Three.js is the only runtime dependency.
- Import Three.js only with `import * as THREE from 'three';`.
- No UI framework, physics engine, state library, CSS framework, or runtime helper dependency unless this file is deliberately updated.

## Locked File Structure

Every path below must exist. Stubs are acceptable until their assigned prompt implements behavior.

```text
AGENTS.md
README.md
.gitignore
index.html
package.json
package-lock.json
vite.config.js
src/config.js
src/main.js
src/style.css
src/audio/music.js
src/audio/sfx.js
src/core/assetLoader.js
src/core/eventBus.js
src/core/game.js
src/core/gameState.js
src/core/save.js
src/core/time.js
src/data/achievements.js
src/data/bosses.js
src/data/enemies.js
src/data/levels.js
src/data/upgrades.js
src/entities/boss.js
src/entities/bullet.js
src/entities/enemy.js
src/entities/experienceGem.js
src/entities/pickup.js
src/entities/player.js
src/entities/projectile.js
src/input/keyboard.js
src/input/pointer.js
src/render/cameraRig.js
src/render/effects.js
src/render/hud.js
src/render/planetRenderer.js
src/render/starfield.js
src/systems/collision.js
src/systems/director.js
src/systems/orbitalSpawner.js
src/systems/progression.js
src/systems/upgradeDraft.js
src/systems/weaponSystem.js
src/ui/gameOverScreen.js
src/ui/pauseMenu.js
src/ui/upgradeScreen.js
src/utils/pool.js
src/utils/random.js
src/world/planet.js
src/world/sphericalMath.js
src/world/surfaceFrame.js
```

## Config Constants

`src/config.js` is the single source of truth for game balance. Export every constant below exactly.

```js
export const GAME_TITLE = 'Orbit Warden';
export const PLANET_RADIUS = 80;
export const PLANET_SEGMENTS = 64;
export const PLANET_ROTATION_SPEED = 0.05;
export const CAMERA_FOV = 55;
export const CAMERA_NEAR = 0.1;
export const CAMERA_FAR = 2000;
export const CAMERA_DISTANCE = 200;
export const STAR_COUNT = 5000;
export const STARFIELD_RADIUS = 900;
export const STARFIELD_JITTER = 70;
export const PLAYER_RADIUS = 2.2;
export const PLAYER_MAX_SPEED = 38;
export const PLAYER_ACCELERATION = 95;
export const PLAYER_TURN_SPEED = 5.5;
export const PLAYER_DRAG = 0.985;
export const PLAYER_START_HP = 100;
export const PLAYER_INVULN_SECONDS = 0.85;
export const DASH_SPEED = 62;
export const DASH_DURATION = 0.18;
export const DASH_COOLDOWN = 1.4;
export const BULLET_SPEED = 72;
export const BULLET_LIFETIME = 1.25;
export const BULLET_DAMAGE = 12;
export const FIRE_RATE = 0.18;
export const ENEMY_BASE_HP = 18;
export const ENEMY_BASE_SPEED = 18;
export const ENEMY_TOUCH_DAMAGE = 12;
export const ENEMY_SPAWN_START_INTERVAL = 1.2;
export const ENEMY_SPAWN_MIN_INTERVAL = 0.18;
export const DIRECTOR_START_BUDGET = 4;
export const DIRECTOR_BUDGET_PER_MINUTE = 10;
export const MAX_ACTIVE_ENEMIES = 180;
export const GEM_VALUE = 1;
export const GEM_PICKUP_RADIUS = 5;
export const GEM_MAGNET_RADIUS = 18;
export const XP_BASE_REQUIREMENT = 8;
export const XP_LEVEL_GROWTH = 1.28;
export const UPGRADE_CHOICES = 3;
export const BOSS_SPAWN_SECONDS = 300;
export const BOSS_BASE_HP = 1200;
export const WORLD_STEP_MAX_DT = 0.05;
export const TARGET_FPS = 60;
export const PERF_MAX_DRAW_CALLS = 120;
export const PERF_MAX_TRIANGLES = 250000;
```

## Update Order

1. Read input.
2. Advance timers and cooldowns.
3. Update player surface movement.
4. Update director spawn budget.
5. Spawn enemies and bosses.
6. Update enemy steering.
7. Update weapons and projectiles.
8. Resolve collisions.
9. Collect gems and pickups.
10. Apply XP and upgrade flow.
11. Update camera rig.
12. Update render effects and HUD.
13. Render one frame.

## Game-Feel Rules

- Movement must keep Asteroids inertia: acceleration, drift, turn control, and drag are all visible.
- The planet surface is the playfield. Player, enemies, bullets, gems, and pickups project back to the sphere every update.
- Camera motion follows the player but keeps the planet readable and never clips through the surface.
- Combat readability beats particle density.
- Enemy waves should feel like pressure, not random noise.
- Progression choices must be short, legible, and immediately meaningful.
- Bosses are spectacle moments with clear phases and readable tells.

## Git Workflow

- Work on branches prefixed with `codex/`.
- Keep commits focused and descriptive.
- Run quality gates before committing.
- Push the branch and open a draft PR unless explicitly told otherwise.
- Do not rewrite user work or unrelated changes.

## Quality Gates

- `npm run build` succeeds with zero errors.
- `npm run dev` renders in the in-app browser.
- Browser console is clean.
- The boot scene shows rotating planet, starfield, and HUD.
- Three.js imports use only `import * as THREE from 'three';`.
- Every locked-structure file exists.

## Performance Budget

- Target 60 FPS on a typical laptop browser.
- Keep draw calls under `PERF_MAX_DRAW_CALLS`.
- Keep visible triangles under `PERF_MAX_TRIANGLES`.
- Pool projectiles, enemies, gems, and short-lived effects.
- Avoid per-frame allocations in hot loops.
- Use instancing or merged geometry for large repeated visual sets.

## Always

- Keep `src/config.js` as the balance source of truth.
- Preserve the locked file structure.
- Project moving actors to the planet surface.
- Use deterministic helpers from `src/utils/random.js` when gameplay randomness needs replayability.
- Verify visually after frontend or rendering changes.

## Never

- Add runtime dependencies besides Three.js.
- Replace Vite with another build tool.
- Hide gameplay state inside DOM-only code.
- Add CSS frameworks or generated asset pipelines.
- Ship a blank canvas or console errors.
