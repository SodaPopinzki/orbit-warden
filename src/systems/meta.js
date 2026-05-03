const STORAGE_KEY = 'orbitWarden:meta';

export const HANGAR_UPGRADES = [
  { id: 'hull', name: 'Hull Plating', desc: '+15 max HP per tier', tiers: 5, costs: [50, 100, 200, 350, 500] },
  { id: 'engine', name: 'Engine Tuning', desc: '+8% max speed per tier', tiers: 3, costs: [75, 150, 300] },
  { id: 'weaponBay', name: 'Weapon Bay', desc: '+1 starting weapon slot per tier', tiers: 4, costs: [100, 200, 400, 700] },
  { id: 'scrap', name: 'Scrap Recovery', desc: '+25% XP value per tier', tiers: 3, costs: [60, 120, 240] },
  { id: 'goldPlating', name: 'Gold Plating', desc: '+25% gold drop rate per tier', tiers: 3, costs: [80, 160, 320] },
  { id: 'unlockGunship', name: 'Unlock: Gunship', desc: 'Damage-class chassis', tiers: 1, costs: [300] },
  { id: 'unlockBulwark', name: 'Unlock: Bulwark', desc: 'Tank-class chassis', tiers: 1, costs: [500] },
  { id: 'dailyMode', name: 'Daily Run Mode', desc: 'Today\'s seed; same layout for all runs today', tiers: 1, costs: [200] },
  { id: 'endlessPlus', name: 'Endless+ Modifier', desc: '+1 boss per Endless cycle', tiers: 1, costs: [0], requires: { allBosses: true } },
];

export const HANGAR_MAP = Object.fromEntries(HANGAR_UPGRADES.map((u) => [u.id, u]));

function defaultData() {
  return {
    gold: 0,
    tiers: {},
    unlocks: { phantom: false, stargazer: false },
    bossesDefeated: {},
    totalRuns: 0,
    totalBossKills: 0,
    allBossesEver: false,
  };
}

export class MetaSystem {
  constructor() {
    this.data = defaultData();
    this.load();
  }

  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      this.data = { ...defaultData(), ...parsed };
      this.data.tiers = parsed.tiers ?? {};
      this.data.unlocks = { ...defaultData().unlocks, ...(parsed.unlocks ?? {}) };
      this.data.bossesDefeated = parsed.bossesDefeated ?? {};
    } catch (e) {
      this.data = defaultData();
    }
  }

  save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch (e) {
      // localStorage may be unavailable
    }
  }

  tier(id) {
    return this.data.tiers[id] ?? 0;
  }

  costNext(id) {
    const upgrade = HANGAR_MAP[id];
    if (!upgrade) return Infinity;
    const tier = this.tier(id);
    if (tier >= upgrade.tiers) return Infinity;
    return upgrade.costs[tier];
  }

  canPurchase(id) {
    const upgrade = HANGAR_MAP[id];
    if (!upgrade) return false;
    const tier = this.tier(id);
    if (tier >= upgrade.tiers) return false;
    if (upgrade.requires?.allBosses && !this.data.allBossesEver) return false;
    return this.data.gold >= this.costNext(id);
  }

  purchase(id) {
    if (!this.canPurchase(id)) return false;
    const cost = this.costNext(id);
    this.data.gold -= cost;
    this.data.tiers[id] = this.tier(id) + 1;
    this.save();
    return true;
  }

  addGold(amount) {
    this.data.gold += Math.floor(Math.max(0, amount));
    this.save();
  }

  recordBossKill(bossId) {
    this.data.bossesDefeated[bossId] = (this.data.bossesDefeated[bossId] ?? 0) + 1;
    this.data.totalBossKills += 1;
    const stageBosses = ['reef_crown', 'glacier_mantis', 'pyrohydra', 'mother_bloom', 'tempest_lord'];
    if (stageBosses.every((b) => (this.data.bossesDefeated[b] ?? 0) > 0)) {
      this.data.allBossesEver = true;
    }
    this.save();
  }

  recordRun() {
    this.data.totalRuns += 1;
    this.save();
  }

  isShipUnlocked(shipId, runBossKills = 0) {
    if (shipId === 'drifter') return true;
    if (shipId === 'gunship') return this.tier('unlockGunship') > 0;
    if (shipId === 'bulwark') return this.tier('unlockBulwark') > 0;
    if (shipId === 'phantom') {
      return (this.data.bossesDefeated.pyrohydra ?? 0) > 0;
    }
    if (shipId === 'stargazer') {
      return runBossKills >= 3 || this.data.totalBossKills >= 3;
    }
    return false;
  }

  applyToRun(state) {
    const hpBonus = this.tier('hull') * 15;
    if (hpBonus > 0) {
      state.shipMods.maxHp += hpBonus;
      if (state.ship) {
        state.ship.maxHp = state.shipMods.maxHp;
        state.ship.hp = state.shipMods.maxHp;
      }
    }
    const speedBonus = this.tier('engine') * 0.08;
    if (speedBonus > 0) state.shipMods.maxSpeed *= (1 + speedBonus);
    const weaponSlots = this.tier('weaponBay');
    if (weaponSlots > 0) state.maxWeapons += weaponSlots;
    const xpBonus = this.tier('scrap') * 0.25;
    if (xpBonus > 0) state.xp.valueMul = (state.xp.valueMul ?? 1) * (1 + xpBonus);
    const goldBonus = this.tier('goldPlating') * 0.25;
    if (goldBonus > 0) state.goldDropMul = (state.goldDropMul ?? 1) * (1 + goldBonus);
  }
}

export const meta = new MetaSystem();
