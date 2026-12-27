// Castle Keep game logic. No DOM, no canvas: runs in the browser and in Node.
// The renderer reads state from a Game and drains game.events for effects/sounds.
import {
  UNITS, ENEMIES, LEVELS, MAX_LEVEL, TOWER, START_COINS, CASTLE_HP, SELL_REFUND,
  GATE_HIT_INTERVAL, UNIT_REGEN, upgradeCost, waveBonus,
} from './config.js';
import { PATH_LENGTH, pathAt, GATE_POINT, CASTLE, terrainFree } from './map.js';
import { waveSchedule, hpMultiplier } from './waves.js';
import { makeRng } from './rng.js';

const tmp = {};
const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

function compact(arr) {
  let j = 0;
  for (let i = 0; i < arr.length; i++) if (!arr[i].dead) arr[j++] = arr[i];
  arr.length = j;
}

// Distance from point p to segment ab.
function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const l2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2));
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}

export class Game {
  constructor({ seed = (Math.random() * 1e9) | 0 } = {}) {
    this.reset(seed);
  }

  reset(seed = (Math.random() * 1e9) | 0) {
    this.seed = seed;
    this.rng = makeRng(seed);
    this.coins = START_COINS;
    this.hp = CASTLE_HP;
    this.maxHp = CASTLE_HP;
    this.wave = 0; // number of the last wave started
    this.phase = 'build'; // 'build' | 'wave' | 'over'
    this.time = 0;
    this.waveTime = 0;
    this.spawnQueue = [];
    this.units = [];
    this.enemies = [];
    this.projectiles = [];
    this.events = [];
    this.nextId = 1;
    this.tower = { x: CASTLE.keep.x, y: CASTLE.keep.y - 6, cd: 1, facing: 1, anim: 0 };
    this.stats = { kills: 0, earned: 0, spent: 0, gateHits: 0, unitsLost: 0 };
  }

  get nextWave() { return this.wave + 1; }
  get enemyCount() { return this.enemies.length + this.spawnQueue.length; }

  emit(type, data) { this.events.push({ type, ...data }); }
  drainEvents() { const e = this.events; this.events = []; return e; }

  // ---------- Units ----------

  unitStats(type, level) {
    const b = UNITS[type], m = LEVELS[level];
    return {
      maxHp: Math.round(b.hp * m.hp),
      dmg: b.dmg * m.dmg,
      rate: b.rate * m.rate,
      range: (b.range || 0) * m.range,
      engage: (b.engage || 0) * (1 + (level - 1) * 0.08),
      block: (b.block || 0) + (type === 'knight' && level === 3 ? 1 : 0),
    };
  }

  canPlace(type, x, y) {
    const b = UNITS[type];
    if (!b || this.phase === 'over') return { ok: false, reason: 'over' };
    if (!terrainFree(x, y, b.radius)) return { ok: false, reason: 'blocked' };
    for (const u of this.units) {
      if (dist(u.hx, u.hy, x, y) < u.r + b.radius + 3) return { ok: false, reason: 'occupied' };
    }
    if (this.coins < b.cost) return { ok: false, reason: 'coins' };
    return { ok: true };
  }

  place(type, x, y) {
    if (!this.canPlace(type, x, y).ok) return null;
    const b = UNITS[type];
    this.coins -= b.cost;
    this.stats.spent += b.cost;
    const s = this.unitStats(type, 1);
    const u = {
      id: this.nextId++, type, kind: b.kind, level: 1, r: b.radius,
      x, y, hx: x, hy: y,
      hp: s.maxHp, ...s,
      cd: 0.3, blocking: [], target: null, invested: b.cost,
      flash: 0, anim: 0, idle: 99, facing: x < 160 ? 1 : -1, dead: false, walk: 0,
    };
    this.units.push(u);
    this.emit('place', { x, y, unit: type });
    return u;
  }

  upgradeCost(u) { return u.level >= MAX_LEVEL ? null : upgradeCost(u.type, u.level + 1); }

  upgrade(u) {
    const cost = this.upgradeCost(u);
    if (cost == null || this.coins < cost || u.dead) return false;
    this.coins -= cost;
    this.stats.spent += cost;
    u.invested += cost;
    u.level++;
    const oldMax = u.maxHp;
    Object.assign(u, this.unitStats(u.type, u.level));
    u.hp = Math.min(u.maxHp, u.hp + (u.maxHp - oldMax));
    this.emit('upgrade', { x: u.x, y: u.y, level: u.level });
    return true;
  }

  sellValue(u) { return Math.floor(u.invested * SELL_REFUND); }

  sell(u) {
    if (u.dead) return 0;
    const refund = this.sellValue(u);
    this.coins += refund;
    this.removeUnit(u);
    this.emit('sell', { x: u.x, y: u.y, refund });
    return refund;
  }

  removeUnit(u) {
    u.dead = true;
    for (const e of u.blocking) if (e.blocker === u) e.blocker = null;
    u.blocking.length = 0;
    compact(this.units);
  }

  unitAt(x, y, slop = 8) {
    let best = null, bd = Infinity;
    for (const u of this.units) {
      const d = Math.min(dist(u.x, u.y, x, y), dist(u.hx, u.hy, x, y));
      if (d < u.r + slop && d < bd) { bd = d; best = u; }
    }
    return best;
  }

  // ---------- Waves ----------

  startWave() {
    if (this.phase !== 'build') return false;
    this.wave++;
    this.phase = 'wave';
    this.waveTime = 0;
    this.spawnQueue = waveSchedule(this.wave);
    this.emit('waveStart', { wave: this.wave, boss: this.spawnQueue.some((s) => ENEMIES[s.type].boss) });
    return true;
  }

  spawn(type) {
    const b = ENEMIES[type];
    const hpm = hpMultiplier(this.wave);
    const rng = this.rng;
    const e = {
      id: this.nextId++, type, b, r: b.radius,
      d: -rng() * 10, lane: b.flying ? 0 : (rng() * 2 - 1) * (b.boss ? 3 : 9),
      x: 0, y: 0,
      hp: b.hp * hpm, maxHp: b.hp * hpm,
      dmg: b.dmg * Math.sqrt(hpm),
      speed: b.speed * (0.94 + rng() * 0.12),
      cd: rng() * 0.6, gateCd: 0.6, blocker: null, atGate: false,
      gx: GATE_POINT.x + (rng() * 2 - 1) * (b.boss ? 4 : 13),
      gy: GATE_POINT.y - b.radius * 0.4 - rng() * 5 - (b.flying ? 14 : 0),
      flash: 0, anim: 0, walk: rng() * 10, facing: 1, dead: false,
    };
    pathAt(Math.max(0, e.d), tmp);
    e.x = tmp.x; e.y = tmp.y;
    this.enemies.push(e);
    if (b.boss) this.emit('boss', { type });
    return e;
  }

  // ---------- Damage ----------

  damageEnemy(e, amount, kind = 'hit', ignoreArmor = false) {
    if (e.dead) return;
    const armor = ignoreArmor ? 0 : e.b.armor || 0;
    e.hp -= amount * (1 - armor);
    e.flash = 0.12;
    this.emit('hit', { x: e.x, y: e.y, kind, on: 'enemy' });
    if (e.hp <= 0) this.killEnemy(e);
  }

  killEnemy(e) {
    e.dead = true;
    e.hp = 0;
    const reward = e.b.reward;
    this.coins += reward;
    this.stats.kills++;
    this.stats.earned += reward;
    if (e.blocker) {
      const i = e.blocker.blocking.indexOf(e);
      if (i >= 0) e.blocker.blocking.splice(i, 1);
      e.blocker = null;
    }
    this.emit('death', { x: e.x, y: e.y, enemy: e.type, reward, boss: !!e.b.boss, r: e.r });
  }

  damageUnit(u, amount, kind = 'hit') {
    if (u.dead) return;
    const armor = UNITS[u.type].armor || 0;
    u.hp -= amount * (1 - armor);
    u.flash = 0.12;
    u.idle = 0;
    this.emit('hit', { x: u.x, y: u.y, kind, on: 'unit' });
    if (u.hp <= 0) {
      u.hp = 0;
      this.stats.unitsLost++;
      this.emit('unitDeath', { x: u.x, y: u.y, unit: u.type });
      this.removeUnit(u);
    }
  }

  hitGate(e) {
    if (this.phase === 'over') return;
    this.hp = Math.max(0, this.hp - e.b.gate);
    this.stats.gateHits += e.b.gate;
    e.anim = 0.25;
    this.emit('gateHit', { x: e.x, y: e.y + e.r, dmg: e.b.gate });
    if (this.hp <= 0) {
      this.phase = 'over';
      this.emit('gameOver', { wave: this.wave });
    }
  }

  // ---------- Projectiles ----------

  fire(kind, from, target, opts) {
    const p = {
      kind, x: from.x, y: from.y - (opts.z0 || 0), target,
      tx: target.x, ty: target.y, speed: opts.speed, dmg: opts.dmg,
      splash: opts.splash || 0, pierce: opts.pierce || 0, vsUnits: !!opts.vsUnits,
      hit: null, travelled: 0, maxDist: opts.maxDist || 400, dead: false,
      total: Math.max(1, dist(from.x, from.y, target.x, target.y)), arc: opts.arc || 0,
      vx: 0, vy: 0, ignoreArmor: !!opts.ignoreArmor,
    };
    if (kind === 'bolt') {
      // Aim with a little lead, then fly straight.
      const lead = target.atGate || target.blocker ? 0 : (p.total / p.speed) * target.speed * 0.8;
      pathAt(target.d + lead, tmp);
      const ax = target.atGate || target.blocker ? target.x : tmp.x;
      const ay = target.atGate || target.blocker ? target.y : tmp.y;
      const l = Math.max(1, dist(from.x, from.y, ax, ay));
      p.vx = ((ax - from.x) / l) * p.speed;
      p.vy = ((ay - from.y) / l) * p.speed;
      p.hit = new Set();
    }
    this.projectiles.push(p);
    this.emit('shoot', { kind, x: from.x, y: from.y });
    return p;
  }

  updateProjectiles(dt) {
    for (const p of this.projectiles) {
      if (p.dead) continue;
      if (p.kind === 'bolt') {
        const ox = p.x, oy = p.y;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.travelled += p.speed * dt;
        for (const e of this.enemies) {
          if (e.dead || p.hit.has(e)) continue;
          if (segDist(e.x, e.y, ox, oy, p.x, p.y) < e.r + 3) {
            p.hit.add(e);
            this.damageEnemy(e, p.dmg, 'bolt', true);
            if (p.hit.size >= p.pierce) { p.dead = true; break; }
          }
        }
        if (p.travelled > p.maxDist || p.y < -20 || p.y > 820 || p.x < -20 || p.x > 340) p.dead = true;
        continue;
      }
      const t = p.target;
      if (t && !t.dead) { p.tx = t.x; p.ty = t.y; }
      const dx = p.tx - p.x, dy = p.ty - p.y;
      const d = Math.hypot(dx, dy);
      const step = p.speed * dt;
      if (d <= step + 1) {
        p.x = p.tx; p.y = p.ty;
        p.dead = true;
        this.impact(p);
      } else {
        p.vx = (dx / d) * p.speed;
        p.vy = (dy / d) * p.speed;
        p.x += (dx / d) * step;
        p.y += (dy / d) * step;
        p.travelled += step;
      }
    }
    compact(this.projectiles);
  }

  impact(p) {
    if (p.splash) {
      this.emit('explode', { x: p.x, y: p.y, r: p.splash, vsUnits: p.vsUnits });
      if (p.vsUnits) {
        for (const u of [...this.units]) {
          const d = dist(u.x, u.y, p.x, p.y);
          if (d < p.splash + u.r) this.damageUnit(u, p.dmg * (d < u.r + 4 ? 1 : 0.6), 'fire');
        }
      } else {
        for (const e of this.enemies) {
          if (e.dead) continue;
          const d = dist(e.x, e.y, p.x, p.y);
          if (d < p.splash + e.r) this.damageEnemy(e, p.dmg * (d < e.r + 4 ? 1 : 0.65), 'fire', true);
        }
      }
      return;
    }
    const t = p.target;
    if (!t || t.dead) return;
    if (p.vsUnits) this.damageUnit(t, p.dmg, 'arrow');
    else this.damageEnemy(t, p.dmg, 'arrow', p.ignoreArmor);
  }

  // ---------- Simulation step ----------

  update(dt) {
    if (this.phase === 'over') {
      this.updateProjectiles(dt);
      return;
    }
    this.time += dt;
    if (this.phase === 'wave') {
      this.waveTime += dt;
      while (this.spawnQueue.length && this.spawnQueue[0].time <= this.waveTime) {
        this.spawn(this.spawnQueue.shift().type);
      }
    }
    this.updateTower(dt);
    this.updateUnits(dt);
    this.updateEnemies(dt);
    this.updateProjectiles(dt);
    compact(this.enemies);
    compact(this.units);

    if (this.phase === 'wave' && !this.spawnQueue.length && !this.enemies.length) {
      const bonus = waveBonus(this.wave);
      this.coins += bonus;
      this.stats.earned += bonus;
      this.phase = 'build';
      for (const u of this.units) { u.hp = u.maxHp; u.blocking.length = 0; }
      this.emit('waveClear', { wave: this.wave, bonus });
    }
  }

  progressOf(e) { return e.atGate ? PATH_LENGTH + 20 - e.gy * 0.01 : e.d; }

  // Enemy in range of (x, y) that is closest to the gate.
  pickTarget(x, y, range, allowFlying = true) {
    let best = null, bp = -Infinity;
    for (const e of this.enemies) {
      if (e.dead || e.d < 0 || (!allowFlying && e.b.flying)) continue;
      if (dist(e.x, e.y, x, y) > range + e.r) continue;
      const p = this.progressOf(e);
      if (p > bp) { bp = p; best = e; }
    }
    return best;
  }

  updateTower(dt) {
    const t = this.tower;
    t.cd -= dt;
    t.anim = Math.max(0, t.anim - dt);
    if (t.cd > 0) return;
    const e = this.pickTarget(t.x, t.y, TOWER.range);
    if (!e) return;
    t.cd = TOWER.rate;
    t.anim = 0.2;
    t.facing = e.x < t.x ? -1 : 1;
    this.fire('towerArrow', t, e, { speed: TOWER.projSpeed, dmg: TOWER.dmg, arc: 18, z0: 26 });
  }

  updateUnits(dt) {
    for (const u of this.units) {
      if (u.dead) continue;
      u.cd -= dt;
      u.flash = Math.max(0, u.flash - dt);
      u.anim = Math.max(0, u.anim - dt);
      if (u.kind === 'melee') this.updateMelee(u, dt);
      else this.updateRanged(u, dt);
      u.idle += dt;
      if (u.idle > 2 && u.hp < u.maxHp) u.hp = Math.min(u.maxHp, u.hp + u.maxHp * UNIT_REGEN * dt);
    }
  }

  updateRanged(u, dt) {
    if (u.cd > 0) return;
    const b = UNITS[u.type];
    const e = this.pickTarget(u.x, u.y, u.range);
    if (!e) return;
    u.cd = u.rate;
    u.anim = 0.25;
    u.idle = 0;
    u.facing = e.x < u.x ? -1 : 1;
    const opts = { speed: b.projSpeed, dmg: u.dmg, z0: 6 };
    if (b.proj === 'arrow') opts.arc = 12;
    if (b.proj === 'fireball') { opts.splash = b.splash * (1 + (u.level - 1) * 0.1); opts.arc = 16; }
    if (b.proj === 'bolt') { opts.pierce = b.pierce + (u.level - 1); opts.maxDist = u.range * 1.5; }
    this.fire(b.proj, u, e, opts);
  }

  updateMelee(u, dt) {
    const b = UNITS[u.type];
    const leash = u.engage + 22;
    // Drop blocked enemies that died or wandered off.
    for (let i = u.blocking.length - 1; i >= 0; i--) {
      const e = u.blocking[i];
      if (e.dead || e.blocker !== u || dist(e.x, e.y, u.hx, u.hy) > leash) {
        if (e.blocker === u) e.blocker = null;
        u.blocking.splice(i, 1);
      }
    }
    // Claim new enemies to block (closest to the gate first).
    while (u.blocking.length < u.block) {
      let best = null, bp = -Infinity;
      for (const e of this.enemies) {
        if (e.dead || e.blocker || e.b.flying || e.d < 0) continue;
        if (dist(e.x, e.y, u.hx, u.hy) > u.engage + e.r) continue;
        const p = this.progressOf(e);
        if (p > bp) { bp = p; best = e; }
      }
      if (!best) break;
      best.blocker = u;
      u.blocking.push(best);
    }
    // Fight: blocked enemy first, else help a neighbour, else (spear) poke flyers.
    let target = u.blocking[0] || null;
    if (!target) {
      let bd = Infinity;
      for (const e of this.enemies) {
        if (e.dead || (e.b.flying && !b.hitsFlying)) continue;
        const d = dist(e.x, e.y, u.hx, u.hy);
        if (d <= u.engage + e.r && d < bd) { bd = d; target = e; }
      }
    }
    if (target) {
      u.idle = 0;
      const contact = u.r + target.r + 2 + (b.reach || 0);
      const d = dist(u.x, u.y, target.x, target.y);
      u.facing = target.x < u.x ? -1 : 1;
      if (d > contact + 0.5) {
        const step = Math.min(d - contact + 0.25, b.speed * dt);
        u.x += ((target.x - u.x) / d) * step;
        u.y += ((target.y - u.y) / d) * step;
        u.walk += dt * 8;
      } else if (u.cd <= 0) {
        u.cd = u.rate;
        u.anim = 0.2;
        let dmg = u.dmg;
        if (target.b.mounted && b.bonusMounted) dmg *= b.bonusMounted;
        this.damageEnemy(target, dmg, 'melee');
      }
    } else {
      const d = dist(u.x, u.y, u.hx, u.hy);
      if (d > 0.5) {
        const step = Math.min(d, b.speed * dt);
        u.x += ((u.hx - u.x) / d) * step;
        u.y += ((u.hy - u.y) / d) * step;
        u.facing = u.hx < u.x ? -1 : 1;
        u.walk += dt * 8;
      }
    }
  }

  updateEnemies(dt) {
    for (const e of this.enemies) {
      if (e.dead) continue;
      const b = e.b;
      e.cd -= dt;
      e.flash = Math.max(0, e.flash - dt);
      e.anim = Math.max(0, e.anim - dt);
      if (e.blocker && e.blocker.dead) e.blocker = null;

      if (e.blocker) {
        // Held by a melee unit: fight it once it is in contact.
        const u = e.blocker;
        const d = dist(u.x, u.y, e.x, e.y);
        e.facing = u.x < e.x ? -1 : 1;
        if (d <= u.r + e.r + 6 + (UNITS[u.type].reach || 0) && e.cd <= 0) {
          e.cd = b.rate;
          e.anim = 0.2;
          if (b.ranged) this.fire('enemyArrow', e, u, { speed: 260, dmg: e.dmg, vsUnits: true, arc: 4 });
          else this.damageUnit(u, e.dmg, 'melee');
        }
        continue;
      }

      if (e.atGate) {
        // Walk to a spot at the gate and batter it.
        const d = dist(e.x, e.y, e.gx, e.gy);
        if (d > 0.5) {
          const step = Math.min(d, e.speed * dt);
          e.x += ((e.gx - e.x) / d) * step;
          e.y += ((e.gy - e.y) / d) * step;
          e.walk += dt * e.speed * 0.25;
        }
        e.facing = e.x < GATE_POINT.x ? 1 : -1;
        e.gateCd -= dt;
        if (e.gateCd <= 0) {
          e.gateCd = GATE_HIT_INTERVAL;
          this.hitGate(e);
          if (this.phase === 'over') return;
        }
        continue;
      }

      // Ranged enemies shoot units while they walk.
      if ((b.ranged || b.flying) && e.cd <= 0 && e.d > 0) {
        let tu = null, bd = Infinity;
        for (const u of this.units) {
          const d = dist(u.x, u.y, e.x, e.y);
          if (d < b.range + u.r && d < bd) { bd = d; tu = u; }
        }
        if (tu) {
          e.cd = b.rate;
          e.anim = 0.25;
          if (b.flying) {
            this.fire('dragonFire', e, tu, { speed: 180, dmg: e.dmg, vsUnits: true, splash: b.splash, arc: 0 });
          } else {
            this.fire('enemyArrow', e, tu, { speed: 260, dmg: e.dmg, vsUnits: true, arc: 8 });
          }
        }
      }

      e.d += e.speed * dt;
      e.walk += dt * e.speed * 0.25;
      if (e.d >= PATH_LENGTH) {
        e.d = PATH_LENGTH;
        e.atGate = true;
      }
      pathAt(Math.max(0, e.d), tmp);
      e.x = tmp.x - tmp.ty * e.lane;
      e.y = tmp.y + tmp.tx * e.lane;
      if (Math.abs(tmp.tx) > 0.15) e.facing = tmp.tx < 0 ? -1 : 1;
    }
  }
}
