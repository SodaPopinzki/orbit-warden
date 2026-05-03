import { SKILL_DEFINITIONS } from '../data/skills.js';

function cloneSkill(id) {
  const definition = SKILL_DEFINITIONS[id];
  if (!definition) {
    return null;
  }

  return {
    ...definition,
    currentCd: 0,
  };
}

export class SkillManager {
  constructor() {
    this.equipped = [];
  }

  add(id, state) {
    if (this.equipped.length >= 4 || this.equipped.some((skill) => skill.id === id)) {
      return false;
    }

    const skill = cloneSkill(id);
    if (!skill || !skill.unlockCondition(state)) {
      return false;
    }

    this.equipped.push(skill);
    return true;
  }

  update(dt) {
    for (const skill of this.equipped) {
      skill.currentCd = Math.max(0, skill.currentCd - dt);
    }
  }

  activate(slotIndex, state) {
    const skill = this.equipped[slotIndex];
    if (!skill || skill.currentCd > 0 || !state.ship?.alive) {
      return false;
    }

    skill.activate(state);
    skill.currentCd = skill.cooldown;
    return true;
  }
}
