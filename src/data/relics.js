export const RELICS = [
  {
    id: 'comet_tooth',
    name: 'Comet Tooth',
    description: 'Bullets leave damaging trails for 0.4 seconds.',
    apply(state) {
      state.flags.cometTooth = true;
    },
  },
  {
    id: 'old_reactor',
    name: 'Old Reactor',
    description: 'Add one weapon slot for this run.',
    apply(state) {
      state.maxWeapons = (state.maxWeapons ?? 6) + 1;
    },
  },
  {
    id: 'magnetic_rosary',
    name: 'Magnetic Rosary',
    description: 'All XP orbs auto-collect, no radius needed.',
    apply(state) {
      state.flags.magneticRosary = true;
    },
  },
  {
    id: 'broken_star_map',
    name: 'Broken Star Map',
    description: 'One evolution can be offered without a Lattice Shard requirement.',
    apply(state) {
      state.flags.brokenStarMap = true;
    },
  },
  {
    id: 'iron_heart',
    name: 'Iron Heart',
    description: 'Maximum hull increases by 50%.',
    apply(state) {
      state.shipMods.maxHp = Math.floor(state.shipMods.maxHp * 1.5);
      if (state.ship) {
        state.ship.maxHp = state.shipMods.maxHp;
        state.ship.hp = Math.min(state.ship.maxHp, state.ship.hp + Math.floor(state.shipMods.maxHp * 0.34));
      }
    },
  },
  {
    id: 'echo_crystal',
    name: 'Echo Crystal',
    description: 'Tesla and chain effects bounce twice as many times.',
    apply(state) {
      state.flags.echoCrystal = true;
      state.echoCrystalHits = 0;
    },
  },
  {
    id: 'last_light',
    name: 'Last Light',
    description: 'When hull is below 25%, all damage dealt doubles.',
    apply(state) {
      state.flags.lastLight = true;
    },
  },
  {
    id: 'vault_key',
    name: 'Vault Key',
    description: 'Hangar gold drops at 2x rate this run.',
    apply(state) {
      state.flags.vaultKey = true;
      state.goldDropMul = (state.goldDropMul ?? 1) * 2;
    },
  },
  {
    id: 'singularity_lens',
    name: 'Singularity Lens',
    description: 'All area-effect radii expand by 30%.',
    apply(state) {
      state.flags.singularityLens = true;
      state.shipMods.aoeRadiusMul = (state.shipMods.aoeRadiusMul ?? 1) * 1.3;
    },
  },
  {
    id: 'quasar_compass',
    name: 'Quasar Compass',
    description: 'Boss intro splashes also kill all small enemies.',
    apply(state) {
      state.flags.quasarCompass = true;
    },
  },
  {
    id: 'shatter_crown',
    name: 'Shatter Crown',
    description: 'Bosses take 20% more damage, but drop double relics.',
    apply(state) {
      state.flags.shatterCrown = true;
      state.shipMods.bossDamageMul = (state.shipMods.bossDamageMul ?? 1) * 1.2;
    },
  },
  {
    id: 'voidwalker_pact',
    name: 'Voidwalker Pact',
    description: 'Ultimate charges 2x faster, but max hull falls by 25%.',
    apply(state) {
      state.flags.voidwalkerPact = true;
      state.ultimateChargeMul = (state.ultimateChargeMul ?? 1) * 2;
      state.shipMods.maxHp = Math.max(25, Math.floor(state.shipMods.maxHp * 0.75));
      if (state.ship) {
        state.ship.maxHp = state.shipMods.maxHp;
        state.ship.hp = Math.min(state.ship.hp, state.ship.maxHp);
      }
    },
  },
];

export const RELIC_DEFINITIONS = Object.fromEntries(RELICS.map((relic) => [relic.id, relic]));

export function createRelicCollection() {
  return {
    owned: [],
    add(id, state) {
      if (this.owned.includes(id)) {
        return false;
      }

      const relic = RELIC_DEFINITIONS[id];
      if (!relic) {
        return false;
      }

      relic.apply(state);
      this.owned.push(id);
      return true;
    },
  };
}

export function draftRelics(state, count = 3) {
  const owned = new Set(state.relics?.owned ?? []);
  const available = RELICS.filter((relic) => !owned.has(relic.id));
  const picked = [];
  const draftCount = count;

  while (picked.length < draftCount && available.length > 0) {
    const index = Math.floor((state.random?.next?.() ?? Math.random()) * available.length);
    picked.push(...available.splice(index, 1));
  }

  return picked;
}
