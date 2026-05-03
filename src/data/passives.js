export const RARITY_COLORS = {
  Common: '#aaa',
  Uncommon: '#00d2ff',
  Rare: '#9b59b6',
  Epic: '#ff6b35',
  Legendary: '#ffcc55',
};

function ensureRunShape(state) {
  state.flags ??= {};
  state.shipMods ??= {};
}

export const PASSIVES = [
  {
    id: 'shield_cell',
    name: 'Shield Cell',
    description: 'Start each wave cycle with a one-hit shield.',
    rarity: 'Common',
    apply(state) {
      ensureRunShape(state);
      state.shieldOnWaveStart = true;
      state.flags.shieldOnWaveStart = true;
    },
  },
  {
    id: 'speed_coil',
    name: 'Speed Coil',
    description: 'Increase maximum ship speed by 15%.',
    rarity: 'Common',
    apply(state) {
      ensureRunShape(state);
      state.shipMods.maxSpeed *= 1.15;
    },
  },
  {
    id: 'scrap_magnet',
    name: 'Scrap Magnet',
    description: 'Double XP pickup magnet radius.',
    rarity: 'Common',
    apply(state) {
      ensureRunShape(state);
      state.xpPickupRadius *= 2;
    },
  },
  {
    id: 'hull_plate',
    name: 'Hull Plate',
    description: 'Gain 25 max hull and repair 25 hull.',
    rarity: 'Common',
    apply(state) {
      ensureRunShape(state);
      state.shipMods.maxHp += 25;
      if (state.ship) {
        state.ship.maxHp += 25;
        state.ship.hp = Math.min(state.ship.hp + 25, state.ship.maxHp);
      }
    },
  },
  {
    id: 'targeting_ai',
    name: 'Targeting AI',
    description: 'Cannon rounds gently home toward enemies.',
    rarity: 'Uncommon',
    apply(state) {
      ensureRunShape(state);
      state.flags.homingBullets = true;
    },
  },
  {
    id: 'kinetic_core',
    name: 'Kinetic Core',
    description: 'Increase projectile speed by 30% and damage by 10%.',
    rarity: 'Uncommon',
    apply(state) {
      ensureRunShape(state);
      state.shipMods.bulletSpeed *= 1.3;
      state.shipMods.bulletDamage *= 1.10;
    },
  },
  {
    id: 'resonance_coil',
    name: 'Resonance Coil',
    description: 'Weapons recharge 25% faster.',
    rarity: 'Uncommon',
    apply(state) {
      ensureRunShape(state);
      state.shipMods.cooldownMul *= 0.75;
    },
  },
  {
    id: 'mass_drive',
    name: 'Mass Drive',
    description: 'Ramming enemies deals heavy contact damage.',
    rarity: 'Uncommon',
    apply(state) {
      ensureRunShape(state);
      state.flags.shipMassDamage = true;
    },
  },
  {
    id: 'void_lens',
    name: 'Void Lens',
    description: 'Beam weapons pierce two additional targets.',
    rarity: 'Rare',
    apply(state) {
      ensureRunShape(state);
      state.shipMods.beamPierce += 2;
    },
  },
  {
    id: 'ghost_drive',
    name: 'Ghost Drive',
    description: 'Double-tap thrust to phase dash through danger.',
    rarity: 'Rare',
    apply(state) {
      ensureRunShape(state);
      state.flags.dashAvailable = true;
    },
  },
  {
    id: 'overdrive',
    name: 'Overdrive',
    description: 'Every 8 seconds, weapons fire twice as fast briefly.',
    rarity: 'Rare',
    apply(state) {
      ensureRunShape(state);
      state.flags.overdrive = true;
      state.nextOverdriveAt = state.now + 8;
    },
  },
  {
    id: 'warp_coil',
    name: 'Warp Coil',
    description: 'Prime warp-tech behavior for future evolutions.',
    rarity: 'Rare',
    apply(state) {
      ensureRunShape(state);
      state.flags.warpCoil = true;
    },
  },
  {
    id: 'null_field',
    name: 'Null Field',
    description: 'Enemies near the ship are slowed by half.',
    rarity: 'Rare',
    apply(state) {
      ensureRunShape(state);
      state.flags.nullField = true;
    },
  },
  {
    id: 'cascade_lens',
    name: 'Cascade Lens',
    description: 'Each weapon level-up gives all weapons +5% damage.',
    rarity: 'Rare',
    apply(state) {
      ensureRunShape(state);
      state.shipMods.cascadeBonus ??= 1;
      state.flags.cascadeLens = true;
    },
  },
  {
    id: 'void_heart',
    name: 'Void Heart',
    description: 'Once per run, lethal damage triggers a screen-clearing Pulse Nova.',
    rarity: 'Epic',
    apply(state) {
      ensureRunShape(state);
      state.flags.voidHeart = true;
      state.flags.voidHeartUsed = false;
    },
  },
  {
    id: 'chrono_shard',
    name: 'Chrono Shard',
    description: 'Every 20 kills slows time for 2 seconds.',
    rarity: 'Epic',
    apply(state) {
      ensureRunShape(state);
      state.flags.chronoShard = true;
      state.killsForChrono = 0;
    },
  },
  {
    id: 'stellar_heart',
    name: 'Stellar Heart',
    description: 'Evolved weapons deal 50% more damage and the ship glows gold.',
    rarity: 'Epic',
    apply(state) {
      ensureRunShape(state);
      state.shipMods.evolutionDamageMul = 1.5;
      if (state.ship?.mesh?.material) {
        state.ship.mesh.material.emissive.setHex(0xffcc55);
        state.ship.mesh.material.emissiveIntensity = 0.6;
      }
    },
  },
  {
    id: 'phoenix_engine',
    name: 'Phoenix Engine',
    description: 'Once per run, lethal damage restores half hull and grants invulnerability.',
    rarity: 'Legendary',
    apply(state) {
      ensureRunShape(state);
      state.flags.phoenixEngine = true;
      state.flags.phoenixUsed = false;
    },
  },
];

export const PASSIVE_DEFINITIONS = Object.fromEntries(PASSIVES.map((passive) => [passive.id, passive]));
export const PROMPT_8_PASSIVE_STUBS = [];
