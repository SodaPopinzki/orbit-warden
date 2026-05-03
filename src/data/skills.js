function always() {
  return true;
}

function shockwave(state, color = 0xffffff, radius = 12) {
  state.actions?.spawnNova?.(state.ship.position, radius, 0, color, 0.45);
  state.effects?.spawn(state.ship.position, 34, { color, life: 0.45, speed: 18, size: 1.4 });
}

export const SKILLS = [
  {
    id: 'boost_thrust',
    name: 'Boost Thrust',
    cooldown: 6,
    currentCd: 0,
    unlockCondition: always,
    activate(state) {
      state.flags.thrustBoostUntil = state.now + 1.5;
      state.ship.thrustMul = 5;
      shockwave(state, 0x7df9ff, 7);
    },
  },
  {
    id: 'emp_burst',
    name: 'EMP Burst',
    cooldown: 10,
    currentCd: 0,
    unlockCondition: always,
    activate(state) {
      for (const enemy of state.enemies) {
        if (enemy.alive && enemy.position.distanceTo(state.ship.position) <= 30) {
          enemy.stunnedUntil = state.now + 2;
        }
      }
      shockwave(state, 0xffffff, 30);
    },
  },
  {
    id: 'time_dilation',
    name: 'Time Dilation',
    cooldown: 18,
    currentCd: 0,
    unlockCondition: always,
    activate(state) {
      state.flags.timeDilationUntil = state.now + 3;
      state.timeScale = 0.4;
      shockwave(state, 0xaed7ff, 18);
    },
  },
  {
    id: 'black_hole_bomb',
    name: 'Black Hole Bomb',
    cooldown: 22,
    currentCd: 0,
    unlockCondition: always,
    activate(state) {
      state.actions?.spawnSingularity?.(state.ship.position, {
        duration: 3,
        radius: 44,
        damage: 999,
        detonate: true,
        color: 0x2a0f5e,
      });
    },
  },
  {
    id: 'phase_shift',
    name: 'Phase Shift',
    cooldown: 14,
    currentCd: 0,
    unlockCondition: always,
    activate(state) {
      state.ship.invulnerableUntil = Math.max(state.ship.invulnerableUntil, state.now + 2);
      state.ship.mesh.material.opacity = 0.3;
      state.flags.phaseShiftUntil = state.now + 2;
      shockwave(state, 0x9b59b6, 10);
    },
  },
  {
    id: 'orbital_strike',
    name: 'Orbital Strike',
    cooldown: 20,
    currentCd: 0,
    unlockCondition: always,
    activate(state) {
      state.actions?.spawnSkyBeam?.({
        duration: 2,
        radius: 10,
        damage: 90,
        mediumOnly: true,
        color: 0xfff2a8,
      });
    },
  },
  {
    id: 'nanite_repair',
    name: 'Nanite Repair',
    cooldown: 25,
    currentCd: 0,
    unlockCondition: always,
    activate(state) {
      state.ship.hp = Math.min(state.ship.maxHp, state.ship.hp + state.ship.maxHp * 0.4);
      shockwave(state, 0x70ff8f, 12);
    },
  },
  {
    id: 'singularity_cloak',
    name: 'Singularity Cloak',
    cooldown: 30,
    currentCd: 0,
    unlockCondition: always,
    activate(state) {
      state.actions?.spawnGhost?.(state.ship.position, 4);
      shockwave(state, 0xd8c6ff, 9);
    },
  },
];

export const SKILL_DEFINITIONS = Object.fromEntries(SKILLS.map((skill) => [skill.id, skill]));
