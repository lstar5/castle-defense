// Wave composition. Waves 1-10 are hand-made; after that waves are generated
// deterministically from the wave number (endless mode with scaling).
import { makeRng } from './rng.js';

// Each group: t = enemy type, n = count, gap = seconds between spawns, at = start time.
const DESIGNED = {
  1: [{ t: 'goblin', n: 6, gap: 1.7, at: 0 }],
  2: [
    { t: 'goblin', n: 9, gap: 1.3, at: 0 },
    { t: 'orc', n: 2, gap: 3, at: 9 },
  ],
  3: [
    { t: 'goblin', n: 8, gap: 1.0, at: 0 },
    { t: 'orc', n: 5, gap: 2.2, at: 5 },
  ],
  4: [
    { t: 'wolf', n: 6, gap: 1.4, at: 0 },
    { t: 'orc', n: 6, gap: 1.9, at: 6 },
    { t: 'goblin', n: 8, gap: 0.7, at: 15 },
  ],
  5: [
    { t: 'goblin', n: 10, gap: 0.8, at: 0 },
    { t: 'orc', n: 6, gap: 1.7, at: 6 },
    { t: 'ogre', n: 1, gap: 0, at: 17 },
  ],
  6: [
    { t: 'orc', n: 9, gap: 1.4, at: 0 },
    { t: 'skeleton', n: 7, gap: 1.5, at: 5 },
    { t: 'wolf', n: 9, gap: 0.9, at: 15 },
  ],
  7: [
    { t: 'goblin', n: 16, gap: 0.55, at: 0 },
    { t: 'troll', n: 3, gap: 4.5, at: 5 },
    { t: 'wolf', n: 10, gap: 0.8, at: 12 },
    { t: 'skeleton', n: 8, gap: 1.1, at: 18 },
  ],
  8: [
    { t: 'orc', n: 16, gap: 0.9, at: 0 },
    { t: 'troll', n: 5, gap: 3.2, at: 5 },
    { t: 'skeleton', n: 10, gap: 1.0, at: 10 },
    { t: 'wolf', n: 14, gap: 0.6, at: 20 },
  ],
  9: [
    { t: 'wolf', n: 16, gap: 0.6, at: 0 },
    { t: 'orc', n: 16, gap: 0.9, at: 7 },
    { t: 'troll', n: 7, gap: 3.0, at: 11 },
    { t: 'skeleton', n: 12, gap: 0.9, at: 18 },
  ],
  10: [
    { t: 'orc', n: 16, gap: 0.8, at: 0 },
    { t: 'troll', n: 5, gap: 3.5, at: 5 },
    { t: 'skeleton', n: 10, gap: 0.9, at: 16 },
    { t: 'dragon', n: 1, gap: 0, at: 24 },
    { t: 'wolf', n: 12, gap: 0.6, at: 28 },
  ],
};

// Enemy HP multiplier per wave.
export function hpMultiplier(wave) {
  const w = Math.min(wave, 10) - 1;
  const base = 1 + 0.07 * w + 0.0065 * w * w;
  return wave <= 10 ? base : base * Math.pow(1.12, wave - 10);
}

const THREAT = { goblin: 1, orc: 2.4, wolf: 2.4, skeleton: 2.4, troll: 8 };

const GAP = { goblin: 0.5, orc: 0.9, wolf: 0.6, skeleton: 0.9, troll: 3 };

function generated(wave) {
  const rng = makeRng(wave * 7919 + 13);
  const pool = ['goblin', 'orc', 'wolf', 'skeleton', 'troll'];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const nGroups = 3 + Math.floor(rng() * 2);
  const budget = 115 * Math.pow(1.08, wave - 10);
  const gapMul = Math.max(0.5, 1 - (wave - 10) * 0.025);
  const groups = [];
  let at = 0;
  for (let i = 0; i < nGroups; i++) {
    const t = pool[i];
    const share = (budget / nGroups) * (0.7 + rng() * 0.6);
    const n = Math.max(t === 'troll' ? 2 : 4, Math.round(share / THREAT[t]));
    groups.push({ t, n, gap: GAP[t] * gapMul, at });
    at += Math.max(4, n * GAP[t] * gapMul * 0.55);
  }
  if (wave % 5 === 0) {
    const dragons = Math.max(1, Math.floor(wave / 10));
    const ogres = Math.max(1, Math.floor((wave - 5) / 10));
    groups.push({ t: 'ogre', n: ogres, gap: 6, at: at * 0.3 });
    groups.push({ t: 'dragon', n: dragons, gap: 8, at: at * 0.6 });
  }
  return groups;
}

export function waveGroups(wave) {
  return DESIGNED[wave] || generated(wave);
}

// Flat, time-sorted spawn list: [{ time, type }].
export function waveSchedule(wave) {
  const list = [];
  for (const g of waveGroups(wave)) {
    for (let i = 0; i < g.n; i++) list.push({ time: g.at + i * (g.gap || 0), type: g.t });
  }
  list.sort((a, b) => a.time - b.time);
  return list;
}

export function isBossWave(wave) {
  return wave % 5 === 0;
}
