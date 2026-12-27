// Castle Keep: game data and tuning. Pure data, no DOM.

export const WORLD = { W: 320, H: 800 };
export const STEP = 1 / 60; // fixed simulation step (seconds)

export const START_COINS = 150;
export const CASTLE_HP = 20;
export const SELL_REFUND = 0.5;
export const waveBonus = (wave) => 25 + 5 * wave;

// Player units. kind: 'melee' | 'ranged'.
// engage: radius (from the unit's post) in which a melee unit picks fights.
// block: how many enemies a melee unit can hold at once.
export const UNITS = {
  footman: {
    name: 'Footman', kind: 'melee', cost: 50, radius: 10,
    hp: 140, dmg: 9, rate: 0.8, engage: 46, block: 1, speed: 75, armor: 0.1, reach: 0,
    blurb: 'Cheap blocker',
  },
  archer: {
    name: 'Archer', kind: 'ranged', cost: 75, radius: 9,
    hp: 70, dmg: 10, rate: 0.85, range: 112, proj: 'arrow', projSpeed: 330,
    blurb: 'Ranged',
  },
  spearman: {
    name: 'Spearman', kind: 'melee', cost: 100, radius: 10,
    hp: 160, dmg: 15, rate: 1.0, engage: 56, block: 1, speed: 70, armor: 0.1, reach: 12,
    bonusMounted: 2.5, hitsFlying: true,
    blurb: 'Reach, x2.5 vs mounted',
  },
  crossbow: {
    name: 'Crossbowman', kind: 'ranged', cost: 150, radius: 10,
    hp: 85, dmg: 38, rate: 2.1, range: 148, proj: 'bolt', projSpeed: 440, pierce: 3,
    blurb: 'Piercing bolts',
  },
  knight: {
    name: 'Knight', kind: 'melee', cost: 200, radius: 12,
    hp: 420, dmg: 20, rate: 1.0, engage: 52, block: 2, speed: 62, armor: 0.35, reach: 0,
    blurb: 'Tank, blocks 2',
  },
  mage: {
    name: 'Mage', kind: 'ranged', cost: 250, radius: 10,
    hp: 70, dmg: 30, rate: 1.9, range: 118, proj: 'fireball', projSpeed: 210, splash: 38,
    blurb: 'Fireball splash',
  },
};
export const UNIT_ORDER = ['footman', 'archer', 'spearman', 'crossbow', 'knight', 'mage'];

// Per-level multipliers (index = level).
export const LEVELS = [
  null,
  { dmg: 1.0, hp: 1.0, range: 1.0, rate: 1.0 },
  { dmg: 1.5, hp: 1.45, range: 1.1, rate: 0.9 },
  { dmg: 2.1, hp: 2.0, range: 1.2, rate: 0.8 },
];
export const MAX_LEVEL = 3;
export const upgradeCost = (type, toLevel) => {
  const base = UNITS[type].cost;
  return Math.round((base * (toLevel === 2 ? 0.8 : 1.25)) / 5) * 5;
};

// The castle's central keep fires arrows by itself.
export const TOWER = { range: 175, dmg: 15, rate: 1.2, projSpeed: 320 };

// Enemies. gate: hearts removed per hit on the gate. reward: coins on kill.
export const ENEMIES = {
  goblin: { name: 'Goblin', hp: 28, speed: 46, dmg: 5, rate: 1.0, gate: 1, reward: 5, radius: 7 },
  orc: { name: 'Orc', hp: 80, speed: 31, dmg: 11, rate: 1.2, gate: 1, reward: 10, radius: 9, armor: 0.15 },
  wolf: { name: 'Wolf Rider', hp: 64, speed: 64, dmg: 9, rate: 0.9, gate: 1, reward: 10, radius: 10, mounted: true },
  skeleton: {
    name: 'Skeleton Archer', hp: 46, speed: 33, dmg: 6, rate: 1.7, gate: 1, reward: 10, radius: 8,
    range: 80, ranged: true,
  },
  troll: { name: 'Troll', hp: 300, speed: 21, dmg: 26, rate: 1.6, gate: 2, reward: 25, radius: 13, armor: 0.2 },
  ogre: {
    name: 'Ogre Warlord', hp: 680, speed: 19, dmg: 32, rate: 1.8, gate: 3, reward: 100, radius: 18,
    armor: 0.2, boss: true,
  },
  dragon: {
    name: 'Dragon', hp: 1100, speed: 27, dmg: 24, rate: 2.6, gate: 3, reward: 150, radius: 20,
    flying: true, boss: true, range: 80, splash: 26,
  },
};

export const GATE_HIT_INTERVAL = 2.5; // seconds between gate hits per enemy
export const UNIT_REGEN = 0.06; // fraction of max HP per second when out of combat
