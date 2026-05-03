import { RARITY_COLORS } from '../data/passives.js';
import { WEAPON_DEFINITIONS } from '../data/weapons.js';

export const EVO_RECIPES = [
  { result: 'nova_cannon', base: 'auto_cannon', passive: 'kinetic_core' },
  { result: 'cluster_bomb', base: 'frag_grenade', passive: 'resonance_coil' },
  { result: 'phase_rift', base: 'phase_lance', passive: 'void_lens' },
  { result: 'gravity_storm', base: 'singularity', passive: 'mass_drive' },
  { result: 'smart_swarm', base: 'missile_volley', passive: 'targeting_ai' },
  { result: 'storm_halo', base: 'tesla_arc', passive: 'resonance_coil' },
  { result: 'solar_crucible', base: 'solar_flare', passive: 'stellar_heart' },
];

export class EvolutionSystem {
  check(state) {
    const ownedPassives = new Set(state.passives?.owned ?? []);
    const equipped = state.weapons?.equipped ?? [];
    const equippedIds = new Set(equipped.map((weapon) => weapon.id));
    const shards = state.latticeShards ?? 0;
    const shardBypass = state.flags?.brokenStarMap;

    if (shards <= 0 && !shardBypass) {
      return [];
    }

    return EVO_RECIPES
      .filter((recipe) => !equippedIds.has(recipe.result))
      .filter((recipe) => ownedPassives.has(recipe.passive))
      .filter((recipe) => equipped.some((weapon) => weapon.id === recipe.base && weapon.level >= 8))
      .map((recipe) => {
        const evolved = WEAPON_DEFINITIONS[recipe.result];
        return {
          ...recipe,
          id: recipe.result,
          type: 'evolution',
          name: evolved?.label ?? recipe.result,
          description: `Fuse Lv8 ${WEAPON_DEFINITIONS[recipe.base]?.label ?? recipe.base} with ${recipe.passive.replaceAll('_', ' ')}. Costs 1 Lattice Shard.`,
          rarity: 'Legendary',
          level: 1,
          color: RARITY_COLORS.Legendary,
        };
      });
  }

  apply(recipeId, state) {
    const recipe = EVO_RECIPES.find((candidate) => candidate.result === recipeId || candidate.id === recipeId);
    if (!recipe || ((state.latticeShards ?? 0) <= 0 && !state.flags?.brokenStarMap)) {
      return false;
    }

    const baseIndex = state.weapons.equipped.findIndex((weapon) => weapon.id === recipe.base && weapon.level >= 8);
    const passiveIndex = state.passives.owned.indexOf(recipe.passive);
    if (baseIndex === -1 || passiveIndex === -1) {
      return false;
    }

    const [baseWeapon] = state.weapons.equipped.splice(baseIndex, 1);
    state.passives.owned.splice(passiveIndex, 1);
    if ((state.latticeShards ?? 0) > 0) {
      state.latticeShards -= 1;
    } else {
      state.flags.brokenStarMap = false;
    }
    const added = state.weapons.add(recipe.result, state);
    if (!added) {
      state.weapons.equipped.splice(baseIndex, 0, baseWeapon);
      state.passives.owned.splice(passiveIndex, 0, recipe.passive);
      state.latticeShards += 1;
      return false;
    }

    state.effects?.spawn(state.ship.position, 42, {
      color: 0xffcc55,
      life: 0.75,
      speed: 15,
      size: 1.7,
    });
    return true;
  }
}
