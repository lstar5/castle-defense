#!/usr/bin/env node
// Headless balance simulation: runs the real game logic with scripted players.
// Usage: node tools/sim.mjs [--seeds 5] [--max 30] [--verbose]
import { Game } from '../src/game.js';
import { STEP, UNITS, WORLD } from '../src/config.js';
import { PATH_LENGTH, PATH_POINTS, nearestOnPath, pathAt, terrainFree, ROAD_WIDTH } from '../src/map.js';

const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf('--' + name);
  return i >= 0 ? Number(args[i + 1]) : def;
};
const SEEDS = opt('seeds', 5);
const MAX_WAVE = opt('max', 30);
const VERBOSE = args.includes('--verbose');

// --- Spot finding (what a sensible human would do) ---
function rangedSpots(range, count) {
  const cands = [];
  for (let y = 20; y < 590; y += 6) {
    for (let x = 12; x < WORLD.W - 12; x += 6) {
      const np = nearestOnPath(x, y);
      if (np.dist < ROAD_WIDTH / 2 + 12 || np.dist > 60 || !terrainFree(x, y, 10)) continue;
      let score = 0;
      for (let i = 0; i < PATH_POINTS.length; i += 3) {
        const [px, py] = PATH_POINTS[i];
        if (Math.hypot(px - x, py - y) < range) score += 0.4 + (i / PATH_POINTS.length) ** 2;
      }
      cands.push({ x, y, score });
    }
  }
  cands.sort((a, b) => b.score - a.score);
  const out = [];
  for (const c of cands) {
    if (out.every((o) => Math.hypot(o.x - c.x, o.y - c.y) > 30)) out.push(c);
    if (out.length >= count) break;
  }
  return out;
}

function meleeSpots() {
  const fracs = [0.94, 0.86, 0.78, 0.7, 0.62, 0.54];
  return fracs.map((f) => {
    const p = pathAt(PATH_LENGTH * f);
    return { x: p.x, y: p.y };
  });
}

const STRATEGIES = {
  // Places nothing: only the castle tower defends.
  tower: () => [],
  // A reasonable mixed build a new player might make.
  balanced: () => {
    const R = rangedSpots(130, 14);
    const M = meleeSpots();
    const plan = [
      ['place', 'footman', M[0]], ['place', 'archer', R[0]], ['place', 'archer', R[1]],
      ['place', 'footman', M[1]], ['place', 'spearman', M[2]], ['place', 'archer', R[2]],
      ['place', 'crossbow', R[3]], ['up', 0], ['place', 'knight', M[3]], ['up', 1],
      ['place', 'mage', R[4]], ['up', 2], ['place', 'crossbow', R[5]], ['up', 3],
      ['place', 'mage', R[6]], ['up', 4], ['up', 6], ['place', 'knight', M[4]],
      ['up', 7], ['up', 8], ['place', 'archer', R[7]], ['place', 'mage', R[8]],
      ['up', 0], ['up', 1], ['up', 2], ['up', 3], ['up', 4], ['up', 5], ['up', 6], ['up', 7],
      ['up', 8], ['up', 9], ['up', 10], ['place', 'crossbow', R[9]], ['up', 11], ['up', 12],
      ['place', 'mage', R[10]], ['up', 13], ['up', 14], ['place', 'knight', M[5]], ['up', 15],
      ['up', 16], ['place', 'crossbow', R[11]], ['up', 17], ['up', 18], ['up', 9], ['up', 10],
      ['up', 11], ['up', 12], ['up', 13], ['up', 14], ['up', 15], ['up', 16], ['up', 17], ['up', 18],
    ];
    return plan;
  },
  // Lazy player: only archers, upgrades them.
  archers: () => {
    const R = rangedSpots(112, 14);
    const plan = [];
    for (let i = 0; i < 12; i++) { plan.push(['place', 'archer', R[i]]); if (i >= 3) plan.push(['up', i - 3]); }
    for (let i = 0; i < 12; i++) plan.push(['up', i]);
    return plan;
  },
};

function runOnce(stratName, seed) {
  const game = new Game({ seed });
  const plan = STRATEGIES[stratName]();
  const placed = []; // plan index of placements -> unit
  let pi = 0;
  const log = [];
  let errors = 0;
  let maxEnemies = 0;

  const act = () => {
    // Replace dead units with the same type at the same spot first.
    for (let i = 0; i < placed.length; i++) {
      const u = placed[i];
      if (u.dead && game.coins >= UNITS[u.type].cost) {
        const nu = game.place(u.type, u.hx, u.hy);
        if (nu) placed[i] = nu;
      }
    }
    while (pi < plan.length) {
      const step = plan[pi];
      if (step[0] === 'place') {
        const [, type, spot] = step;
        if (!spot) { pi++; continue; }
        if (game.coins < UNITS[type].cost) return;
        let u = game.place(type, spot.x, spot.y);
        if (!u) {
          // Nudge if the exact spot is taken.
          for (let k = 0; k < 12 && !u; k++) {
            const a = k * 0.52, r = 16 + k * 2;
            u = game.place(type, spot.x + Math.cos(a) * r, spot.y + Math.sin(a) * r);
          }
        }
        if (u) placed.push(u);
        pi++;
      } else {
        const u = placed[step[1]];
        if (!u || u.dead || u.level >= 3) { pi++; continue; }
        const cost = game.upgradeCost(u);
        if (game.coins < cost) return;
        game.upgrade(u);
        pi++;
      }
    }
  };

  let simTime = 0;
  while (game.phase !== 'over' && game.wave < MAX_WAVE) {
    act();
    if (game.phase === 'build') {
      const hpBefore = game.hp;
      game.startWave();
      const w = game.wave;
      const t0 = simTime;
      let steps = 0, lost = 0, gateHits = 0;
      while (game.phase === 'wave') {
        game.update(STEP);
        simTime += STEP;
        steps++;
        maxEnemies = Math.max(maxEnemies, game.enemies.length);
        if (steps % 60 === 0) act();
        for (const ev of game.drainEvents()) {
          if (ev.type === 'unitDeath') { lost++; if (process.env.TRACE) console.log('  unitDeath', w, ev.unit, simTime.toFixed(1), JSON.stringify(game.enemies.map(e=>e.type+':'+e.d.toFixed(0))).slice(0,200)); }
          if (ev.type === 'gateHit') gateHits++;
        }
        if (!Number.isFinite(game.coins) || !Number.isFinite(game.hp)) { errors++; break; }
        for (const e of game.enemies) if (!Number.isFinite(e.x) || !Number.isFinite(e.y)) errors++;
        if (steps > 60 * 600) { errors++; console.error('wave stuck', w); break; }
      }
      log.push({
        wave: w, secs: Math.round(simTime - t0), hpLost: hpBefore - game.hp, hp: game.hp,
        coins: game.coins, units: game.units.length,
        lvl: game.units.reduce((s, u) => s + u.level, 0), lost, gateHits,
      });
    }
  }
  const survived = game.phase === 'over' ? game.wave - 1 : game.wave;
  return { seed, reachedWave: game.wave, survived, log, errors, stats: game.stats, maxEnemies, over: game.phase === 'over' };
}

let anyErrors = 0;
for (const strat of Object.keys(STRATEGIES)) {
  const results = [];
  for (let s = 1; s <= SEEDS; s++) results.push(runOnce(strat, s));
  const waves = results.map((r) => (r.over ? r.reachedWave : `${r.reachedWave}+`));
  anyErrors += results.reduce((s, r) => s + r.errors, 0);
  console.log(`\n== Strategy "${strat}": died on wave ${waves.join(', ')}  (errors: ${results.reduce((s, r) => s + r.errors, 0)})`);
  if (VERBOSE) for (const res of results) console.log(`   seed ${res.seed}: castle HP after each wave: ` + res.log.map((l) => l.hp).join(' '));
  const r = results[0];
  console.log('   seed 1 per wave: wave secs hpLost castleHP coins units levels unitsLost gateHits');
  for (const l of r.log) {
    if (VERBOSE || l.wave <= 12 || l === r.log[r.log.length - 1]) {
      console.log(`   w${String(l.wave).padStart(2)} ${String(l.secs).padStart(4)}s  -${String(l.hpLost).padStart(2)}  ${String(l.hp).padStart(2)}hp  ${String(l.coins).padStart(4)}c  ${String(l.units).padStart(2)}u  L${String(l.lvl).padEnd(3)} lost ${l.lost}  gate ${l.gateHits}`);
    }
  }
  console.log(`   kills ${r.stats.kills}, units lost ${r.stats.unitsLost}, max enemies on map ${r.maxEnemies}`);
}
if (anyErrors) { console.error('\nSIM ERRORS:', anyErrors); process.exit(1); }
console.log('\nOK: no errors');
