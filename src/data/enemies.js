export const ENEMIES = [
  {
    id: 'drift_rock',
    hp: 1,
    dmg: 10,
    speed: 4,
    radius: 1,
    color: 0x9aa0aa,
    splitsInto: 'medium',
    behavior: 'drift',
    scoreValue: 20,
  },
  {
    id: 'skim_drone',
    hp: 2,
    dmg: 8,
    speed: 7,
    radius: 0.8,
    color: 0xff7755,
    behavior: 'chase',
    scoreValue: 50,
  },
  {
    id: 'armored',
    hp: 3,
    dmg: 12,
    speed: 3,
    radius: 1.1,
    color: 0xffcc55,
    behavior: 'drift',
    scoreValue: 70,
  },
  {
    id: 'splitter',
    hp: 1,
    dmg: 6,
    speed: 5,
    radius: 0.9,
    color: 0x9b59b6,
    splitsInto: 'small',
    splitCount: 4,
    behavior: 'drift',
    scoreValue: 100,
  },
];

export const ENEMY_DEFINITIONS = Object.fromEntries(ENEMIES.map((enemy) => [enemy.id, enemy]));

export const ENEMY_SIZE_TIERS = {
  large: { scale: 1, hp: null },
  medium: { scale: 0.6, hp: 1 },
  small: { scale: 0.35, hp: 1 },
};
