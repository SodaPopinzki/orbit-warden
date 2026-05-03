import { PASSIVE_DEFINITIONS, PASSIVES, RARITY_COLORS } from '../data/passives.js';
import { WEAPON_DEFINITIONS, WEAPONS } from '../data/weapons.js';

const CARD_WEIGHTS = {
  weapon: 40,
  passive: 35,
  skill: 25,
};

const DEFAULT_RARITY = 'Common';

function unlocked(item, state) {
  if (!item?.unlock) {
    return true;
  }

  if (typeof item.unlock === 'function') {
    return item.unlock(state);
  }

  return Boolean(state.unlocks?.includes?.(item.unlock) || state.unlocks?.has?.(item.unlock));
}

function weaponCard(weapon, level = 1) {
  const isUpgrade = level > 1;
  const rarity = isUpgrade && level >= 6 ? 'Rare' : DEFAULT_RARITY;
  return {
    type: 'weapon',
    id: weapon.id,
    name: weapon.label,
    description: isUpgrade
      ? `Upgrade ${weapon.label} to Lv ${level}.`
      : `Equip ${weapon.label}.`,
    rarity,
    level,
    color: RARITY_COLORS[rarity],
  };
}

function passiveCard(passive) {
  return {
    type: 'passive',
    id: passive.id,
    name: passive.name,
    description: passive.description,
    rarity: passive.rarity,
    level: 1,
    color: RARITY_COLORS[passive.rarity] ?? RARITY_COLORS[DEFAULT_RARITY],
  };
}

function weightedBucket(buckets, random) {
  const available = Object.entries(buckets)
    .filter(([, cards]) => cards.length > 0)
    .map(([type, cards]) => ({ type, cards, weight: CARD_WEIGHTS[type] ?? 1 }));
  const total = available.reduce((sum, bucket) => sum + bucket.weight, 0);
  let roll = random() * total;

  for (const bucket of available) {
    roll -= bucket.weight;
    if (roll <= 0) {
      return bucket;
    }
  }

  return available[available.length - 1] ?? null;
}

export class UpgradeSystem {
  constructor() {
    this.cards = [];
  }

  generateCards(state) {
    const random = () => state.random?.next?.() ?? Math.random();
    const equipped = state.weapons.equipped;
    const equippedIds = new Set(equipped.map((weapon) => weapon.id));
    const ownedPassives = new Set(state.passives.owned);

    const buckets = {
      weapon: [],
      passive: [],
      skill: [],
    };

    if (equipped.length < 6) {
      buckets.weapon.push(...WEAPONS
        .filter((weapon) => !equippedIds.has(weapon.id) && unlocked(weapon, state))
        .map((weapon) => weaponCard(weapon)));
    }

    buckets.weapon.push(...equipped
      .filter((weapon) => weapon.level < 8 && unlocked(WEAPON_DEFINITIONS[weapon.id], state))
      .map((weapon) => weaponCard(WEAPON_DEFINITIONS[weapon.id], weapon.level + 1)));

    if (state.passives.owned.length < 6) {
      buckets.passive.push(...PASSIVES
        .filter((passive) => !ownedPassives.has(passive.id) && unlocked(passive, state))
        .map(passiveCard));
    }

    const picked = [];
    const pickedKeys = new Set();

    while (picked.length < 3 && Object.values(buckets).some((bucket) => bucket.length > 0)) {
      const bucket = weightedBucket(buckets, random);
      if (!bucket) {
        break;
      }

      const index = Math.floor(random() * bucket.cards.length);
      const [card] = bucket.cards.splice(index, 1);
      const key = `${card.type}:${card.id}:${card.level}`;
      if (!pickedKeys.has(key)) {
        picked.push(card);
        pickedKeys.add(key);
      }
    }

    this.cards = picked;
    return picked;
  }

  apply(card, state) {
    if (!card) {
      return false;
    }

    if (card.type === 'weapon') {
      const equipped = state.weapons.equipped.find((weapon) => weapon.id === card.id);
      return equipped ? state.weapons.levelUp(card.id) : state.weapons.add(card.id, state);
    }

    if (card.type === 'passive') {
      if (state.passives.owned.includes(card.id) || state.passives.owned.length >= 6) {
        return false;
      }

      const passive = PASSIVE_DEFINITIONS[card.id];
      if (!passive) {
        return false;
      }

      passive.apply(state);
      state.passives.owned.push(card.id);
      return true;
    }

    return false;
  }
}
