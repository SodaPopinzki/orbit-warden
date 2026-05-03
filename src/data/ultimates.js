export const ULTIMATES = [
  {
    id: 'singularity',
    name: 'Singularity',
    description: 'Pulls all enemies to a point, then mega-explodes.',
    activate(state) {
      state.actions?.spawnSingularity?.(state.ship.position, {
        duration: 3,
        radius: 76,
        damage: 320,
        detonate: true,
        color: 0x6b3cff,
      });
    },
  },
  {
    id: 'meteor_choir',
    name: 'Meteor Choir',
    description: 'Calls down 18 friendly meteors to random screen positions.',
    activate(state) {
      for (let i = 0; i < 18; i += 1) {
        state.actions?.spawnMeteor?.();
      }
    },
  },
  {
    id: 'time_fracture',
    name: 'Time Fracture',
    description: 'Slow enemies 70% and speed up weapons 3x for 8 seconds.',
    activate(state) {
      state.flags.timeDilationUntil = state.now + 8;
      state.flags.ultimateOverdriveUntil = state.now + 8;
      state.timeScale = 0.3;
      state.shipMods.cooldownBurstUntil = state.now + 8;
    },
  },
  {
    id: 'starforge',
    name: 'Starforge',
    description: 'Instantly maxes one random equipped weapon to Lv8.',
    activate(state) {
      const candidates = state.weapons.equipped.filter((weapon) => weapon.level < 8);
      const weapon = candidates[Math.floor((state.random?.next?.() ?? Math.random()) * candidates.length)];
      if (weapon) {
        while (weapon.level < 8) {
          state.weapons.levelUp(weapon.id);
          const refreshed = state.weapons.equipped.find((candidate) => candidate.id === weapon.id);
          weapon.level = refreshed?.level ?? 8;
        }
        state.effects?.spawn(state.ship.position, 70, { color: 0xffcc55, life: 0.8, speed: 18, size: 1.8 });
      }
    },
  },
  {
    id: 'void_wake',
    name: 'Void Wake',
    description: 'Ship leaves a damaging void trail for 12 seconds.',
    activate(state) {
      state.flags.voidWakeUntil = state.now + 12;
    },
  },
  {
    id: 'phoenix_core',
    name: 'Phoenix Core',
    description: 'Full heal, 4s invulnerability, and a screen-clear nova.',
    activate(state) {
      state.ship.hp = state.ship.maxHp;
      state.ship.invulnerableUntil = Math.max(state.ship.invulnerableUntil, state.now + 4);
      state.actions?.spawnNova?.(state.ship.position, 72, 260, 0xff8b3d, 1.2);
    },
  },
  {
    id: 'gravity_crown',
    name: 'Gravity Crown',
    description: 'All pickups magnetize from anywhere on the planet for 30 seconds.',
    activate(state) {
      state.flags.gravityCrownUntil = state.now + 30;
      for (const pickup of state.pickups) {
        pickup.attracted = true;
      }
    },
  },
  {
    id: 'apex_salvo',
    name: 'Apex Salvo',
    description: 'Every weapon fires its full level-cap output simultaneously.',
    activate(state) {
      for (const weapon of state.weapons.equipped) {
        const prior = weapon.level;
        weapon.level = 8;
        weapon.fire?.(state, state.ship, weapon);
        weapon.level = prior;
        weapon.timer = 0;
      }
    },
  },
];

export const ULTIMATE_DEFINITIONS = Object.fromEntries(ULTIMATES.map((ultimate) => [ultimate.id, ultimate]));
