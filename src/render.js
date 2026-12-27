// Canvas renderer: draws a Game every frame and turns game events into juice.
import { WORLD, UNITS, ENEMIES } from './config.js';
import { SpriteCache, drawDragon, makeCanvas, paintSprite, VISUAL } from './sprites.js';
import { paintBackground, drawFlags } from './scenery.js';

const FONT = '"Trebuchet MS", "Avenir Next", system-ui, -apple-system, sans-serif';
const BIT_COLORS = {
  goblin: ['#6cbb3c', '#7a5a32'], orc: ['#5e8a3a', '#6a4a2b'], wolf: ['#7d828a', '#6cbb3c'],
  skeleton: ['#ece6d2', '#3d3730'], troll: ['#7fa093', '#6b4a2b'], ogre: ['#c98d5b', '#9b2335'],
  dragon: ['#c0392b', '#f39c12'],
};
const MAX_PARTICLES = 450;

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.sprites = new SpriteCache();
    this.particles = [];
    this.shake = 0;
    this.redFlash = 0;
    this.time = 0;
    this.drawList = [];
    this.view = null;
  }

  resize(cssW, cssH, dpr) {
    const c = this.canvas;
    c.width = Math.max(1, Math.round(cssW * dpr));
    c.height = Math.max(1, Math.round(cssH * dpr));
    const scale = Math.min(cssW / WORLD.W, cssH / WORLD.H);
    const ox = (cssW - WORLD.W * scale) / 2;
    const oy = (cssH - WORLD.H * scale) / 2;
    this.view = { scale, ox, oy, dpr, cw: cssW, ch: cssH };
    this.bg = makeCanvas(c.width, c.height);
    paintBackground(this.bg.getContext('2d'), this.view);
    this.sprites.setScale(scale * dpr);
  }

  toWorld(cssX, cssY) {
    const v = this.view;
    return { x: (cssX - v.ox) / v.scale, y: (cssY - v.oy) / v.scale };
  }

  toCss(x, y) {
    const v = this.view;
    return { x: x * v.scale + v.ox, y: y * v.scale + v.oy };
  }

  // ---------- Particles ----------

  add(p) {
    if (this.particles.length >= MAX_PARTICLES) this.particles.shift();
    p.age = 0;
    this.particles.push(p);
    return p;
  }

  burst(kind, x, y, n, color, speed = 40, life = 0.5, size = 1.5) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = speed * (0.4 + Math.random() * 0.8);
      this.add({
        kind, x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - (kind === 'bit' ? 30 : 0),
        life: life * (0.6 + Math.random() * 0.6), size: size * (0.7 + Math.random() * 0.6),
        color: Array.isArray(color) ? color[i % color.length] : color,
      });
    }
  }

  text(x, y, str, color, size = 9, life = 1.0) {
    this.add({ kind: 'text', x, y, vx: 0, vy: -22, life, size, color, str });
  }

  onEvents(events) {
    for (const ev of events) {
      switch (ev.type) {
        case 'hit':
          if (ev.on === 'enemy') {
            if (ev.kind === 'melee') this.burst('spark', ev.x, ev.y - 4, 4, ['#fff', '#ffe58a'], 60, 0.22, 1.3);
            else if (ev.kind === 'bolt') this.burst('spark', ev.x, ev.y - 4, 4, ['#fff', '#cfd6dd'], 70, 0.22, 1.2);
            else if (ev.kind === 'arrow') this.burst('spark', ev.x, ev.y - 4, 2, '#fff4c2', 40, 0.18, 1.1);
          } else {
            this.burst('spark', ev.x, ev.y - 4, 3, ['#ff8a7a', '#fff'], 50, 0.22, 1.2);
          }
          break;
        case 'explode': {
          this.add({ kind: 'ring', x: ev.x, y: ev.y, vx: 0, vy: 0, life: 0.35, size: ev.r, color: '#ffb347' });
          this.add({ kind: 'flash', x: ev.x, y: ev.y, vx: 0, vy: 0, life: 0.16, size: ev.r * 0.9, color: '#ffd27a' });
          this.burst('ember', ev.x, ev.y, 10, ['#ffb347', '#ff6a2a', '#ffe08a'], 55, 0.55, 1.6);
          this.burst('smoke', ev.x, ev.y, 3, 'rgba(70,60,55,1)', 14, 0.7, 4);
          break;
        }
        case 'death': {
          const big = ev.boss ? 2.4 : 1;
          this.burst('smoke', ev.x, ev.y - 3, ev.boss ? 14 : 6, ['#f2efe9', '#cfcac2', '#b5afa6'], 22 * big, 0.65, 3.4 * big);
          this.burst('bit', ev.x, ev.y - 4, ev.boss ? 16 : 6, BIT_COLORS[ev.enemy] || ['#888'], 55 * big, 0.6, 1.6 * big);
          this.add({ kind: 'coin', x: ev.x, y: ev.y - 14, vx: 0, vy: -20, life: 1.1, size: ev.boss ? 14 : 10.5, str: '+' + ev.reward });
          if (ev.boss) this.shake = Math.max(this.shake, 6);
          break;
        }
        case 'unitDeath':
          this.burst('smoke', ev.x, ev.y - 3, 7, ['#e9e4dc', '#bdb6ac'], 22, 0.7, 3.4);
          this.burst('bit', ev.x, ev.y - 4, 6, ['#3466c9', '#b9c2cb', '#8b5a2b'], 50, 0.6, 1.6);
          this.text(ev.x, ev.y - 14, 'Fallen', '#ffd0c8', 7, 1.0);
          break;
        case 'gateHit':
          this.shake = Math.max(this.shake, 2.5 + ev.dmg * 1.2);
          this.redFlash = Math.min(0.55, this.redFlash + 0.3);
          this.burst('smoke', ev.x, ev.y, 4, ['#cdb38a', '#a88f6a'], 26, 0.55, 3);
          this.text(ev.x + (Math.random() - 0.5) * 10, ev.y - 14, '-' + ev.dmg + ' ♥', '#ff6b5b', 9, 1.0);
          break;
        case 'place':
          this.add({ kind: 'ring', x: ev.x, y: ev.y + 4, vx: 0, vy: 0, life: 0.35, size: 16, color: '#ffffff' });
          this.burst('smoke', ev.x, ev.y + 5, 5, ['#d9c49a', '#c4ad82'], 26, 0.45, 2.6);
          break;
        case 'upgrade':
          this.add({ kind: 'ring', x: ev.x, y: ev.y, vx: 0, vy: 0, life: 0.45, size: 20, color: '#ffd34d' });
          this.burst('ember', ev.x, ev.y, 14, ['#ffd34d', '#fff1a8'], 45, 0.8, 1.5);
          this.text(ev.x, ev.y - 18, 'Level ' + ev.level + '!', '#ffd34d', 9, 1.2);
          break;
        case 'sell':
          this.burst('smoke', ev.x, ev.y, 6, ['#eee', '#ccc'], 20, 0.5, 3);
          this.add({ kind: 'coin', x: ev.x, y: ev.y - 14, vx: 0, vy: -20, life: 1.1, size: 11, str: '+' + ev.refund });
          break;
        default:
          break;
      }
    }
  }

  updateParticles(dt) {
    const ps = this.particles;
    let j = 0;
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i];
      p.age += dt;
      if (p.age >= p.life) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'bit') p.vy += 160 * dt;
      else if (p.kind === 'spark' || p.kind === 'smoke' || p.kind === 'ember') { p.vx *= 0.92; p.vy *= 0.92; }
      if (p.kind === 'smoke' || p.kind === 'ember') p.vy -= 12 * dt;
      if (p.kind === 'text' || p.kind === 'coin') p.vy *= 0.96;
      ps[j++] = p;
    }
    ps.length = j;
  }

  // ---------- Frame ----------

  draw(game, dt, ui) {
    this.time += dt;
    this.updateParticles(dt);
    const ctx = this.ctx, v = this.view;
    const k = v.dpr * v.scale;
    let sx = 0, sy = 0;
    if (this.shake > 0.05) {
      sx = (Math.random() * 2 - 1) * this.shake;
      sy = (Math.random() * 2 - 1) * this.shake;
      this.shake = Math.max(0, this.shake - dt * 18);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (sx || sy) { ctx.fillStyle = '#4f8b32'; ctx.fillRect(0, 0, this.canvas.width, this.canvas.height); }
    ctx.drawImage(this.bg, sx * k, sy * k);
    ctx.setTransform(k, 0, 0, k, v.dpr * v.ox + sx * k, v.dpr * v.oy + sy * k);

    drawFlags(ctx, this.time);
    this.drawTower(ctx, game);

    // Range circles under everything.
    if (ui.selected && !ui.selected.dead) {
      this.rangeCircle(ctx, ui.selected.hx, ui.selected.hy, rangeOf(ui.selected), true, ui.selected.kind);
    }
    if (ui.placing && ui.placing.x != null) {
      const b = UNITS[ui.placing.type];
      this.rangeCircle(ctx, ui.placing.x, ui.placing.y, b.kind === 'ranged' ? b.range : b.engage, ui.placing.valid, b.kind);
    }

    // Depth-sorted characters.
    const list = this.drawList;
    list.length = 0;
    for (const u of game.units) list.push(u);
    for (const e of game.enemies) if (!e.b.flying && e.d >= -2) list.push(e);
    list.sort((a, b) => a.y - b.y);
    for (const o of list) this.shadow(ctx, o.x, o.y, o.r);
    for (const o of list) {
      if (o.b) this.drawEnemy(ctx, o);
      else this.drawUnit(ctx, o, ui.selected === o);
    }

    this.drawProjectiles(ctx, game);

    for (const e of game.enemies) if (e.b.flying) this.drawFlyer(ctx, e);

    this.drawParticles(ctx);

    // Bars and badges on top for readability.
    for (const o of list) {
      if (o.b) {
        if (o.hp < o.maxHp || o.b.boss) this.hpBar(ctx, o.x, o.y - o.r * VISUAL * 1.7 - 4, Math.max(16, o.r * 2.2), o.hp / o.maxHp, '#e5493a');
      } else {
        const top = o.y - o.r * VISUAL * 1.95 - 4;
        const hurt = o.hp < o.maxHp;
        if (hurt) this.hpBar(ctx, o.x, top, 16, o.hp / o.maxHp, o.hp / o.maxHp < 0.35 ? '#f39c12' : '#52d35a');
        if (o.level > 1) this.stars(ctx, o.x, hurt ? top - 5 : top + 1, o.level - 1);
      }
    }
    for (const e of game.enemies) if (e.b.flying) this.hpBar(ctx, e.x, e.y - 58, 36, e.hp / e.maxHp, '#e5493a');

    if (ui.placing && ui.placing.x != null) this.drawGhost(ctx, ui.placing);

    this.drawTexts(ctx);
    this.drawBossBar(ctx, game);

    if (this.redFlash > 0.01) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      const w = this.canvas.width, h = this.canvas.height;
      const g = ctx.createRadialGradient(w / 2, h * 0.75, Math.min(w, h) * 0.25, w / 2, h * 0.6, Math.max(w, h) * 0.75);
      g.addColorStop(0, 'rgba(200,20,10,0)');
      g.addColorStop(1, `rgba(200,20,10,${this.redFlash})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      this.redFlash = Math.max(0, this.redFlash - dt * 1.4);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  drawTower(ctx, game) {
    const t = game.tower;
    if (t.anim > 0) {
      const k = t.anim / 0.2;
      ctx.globalAlpha = k * 0.8;
      ctx.fillStyle = '#fff3c4';
      ctx.beginPath(); ctx.arc(t.x, t.y - 26, 3 + 4 * (1 - k), 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  rangeCircle(ctx, x, y, r, valid, kind) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = valid ? (kind === 'melee' ? 'rgba(255,220,120,0.14)' : 'rgba(255,255,255,0.13)') : 'rgba(255,60,40,0.14)';
    ctx.fill();
    ctx.setLineDash([4, 3]);
    ctx.lineWidth = 1.1;
    ctx.strokeStyle = valid ? 'rgba(255,255,255,0.75)' : 'rgba(255,90,70,0.85)';
    ctx.stroke();
    ctx.setLineDash([]);
  }

  shadow(ctx, x, y, r) {
    ctx.fillStyle = 'rgba(20,30,10,0.32)';
    ctx.beginPath();
    ctx.ellipse(x + 1, y + r * 0.62 * VISUAL, r * 0.85 * VISUAL, r * 0.34 * VISUAL, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  sprite(ctx, o, type, level, facing, selected) {
    const moved = o._px !== undefined && Math.abs(o.x - o._px) + Math.abs(o.y - o._py) > 0.01;
    o._px = o.x; o._py = o.y;
    if (moved) o._mt = 0.12; else if (o._mt) o._mt = Math.max(0, o._mt - 1 / 60);
    const moving = o._mt > 0;
    const walk = o.walk || 0;
    let bob = 0, rot = 0, lunge = 0;
    if (moving) { bob = -Math.abs(Math.sin(walk)) * 1.5; rot = Math.sin(walk) * 0.07; }
    else { bob = Math.sin(this.time * 2.2 + o.id) * 0.35; }
    if (o.anim > 0) {
      const a = Math.sin((1 - o.anim / 0.22) * Math.PI);
      lunge = a * 2.6;
      rot += a * 0.22;
    }
    const s = this.sprites.get(type, level);
    ctx.save();
    ctx.translate(o.x + facing * lunge, o.y - o.r * 0.3 * VISUAL + bob);
    ctx.rotate(rot * facing);
    ctx.scale(facing, 1);
    if (selected) {
      ctx.globalAlpha = 0.55 + 0.25 * Math.sin(this.time * 6);
      ctx.strokeStyle = '#ffe27a';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.ellipse(0, o.r * 0.92 * VISUAL, o.r * 1.1 * VISUAL, o.r * 0.45 * VISUAL, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.drawImage(s.canvas, -s.w / 2, -s.h / 2, s.w, s.h);
    if (o.flash > 0) {
      const f = this.sprites.get(type, level, true);
      ctx.globalAlpha = Math.min(1, o.flash / 0.12) * 0.85;
      ctx.drawImage(f.canvas, -f.w / 2, -f.h / 2, f.w, f.h);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  swoosh(ctx, o, facing) {
    if (!(o.anim > 0.08)) return;
    const a = (o.anim - 0.08) / 0.12;
    ctx.save();
    ctx.translate(o.x, o.y - o.r * 0.5 * VISUAL);
    ctx.scale(facing, 1);
    ctx.globalAlpha = Math.min(1, a) * 0.8;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, o.r * 1.35 * VISUAL, -1.3 + (1 - a) * 0.8, 0.5 + (1 - a) * 0.8);
    ctx.stroke();
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  drawUnit(ctx, u, selected) {
    this.sprite(ctx, u, u.type, u.level, u.facing, selected);
    if (u.kind === 'melee') this.swoosh(ctx, u, u.facing);
  }

  drawEnemy(ctx, e) {
    this.sprite(ctx, e, e.type, 1, e.facing, false);
    if (!e.b.ranged && (e.blocker || e.atGate)) this.swoosh(ctx, e, e.facing);
  }

  drawFlyer(ctx, e) {
    const prevX = e._fx ?? e.x, prevY = e._fy ?? e.y;
    const dx = e.x - prevX, dy = e.y - prevY;
    e._fx = e.x; e._fy = e.y;
    if (Math.abs(dx) + Math.abs(dy) > 0.01) {
      const target = Math.atan2(dy, dx);
      const cur = e._ang ?? target;
      let d = target - cur;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      e._ang = cur + d * 0.12;
    } else if (e._ang === undefined) e._ang = Math.PI / 2;
    ctx.fillStyle = 'rgba(10,20,5,0.22)';
    ctx.beginPath(); ctx.ellipse(e.x + 12, e.y + 18, e.r * 1.8, e.r * 0.9, 0, 0, Math.PI * 2); ctx.fill();
    const hover = Math.sin(this.time * 3) * 2;
    drawDragon(ctx, e.x, e.y - 18 + hover, e._ang, this.time + e.id, e.r, e.flash > 0);
  }

  drawProjectiles(ctx, game) {
    for (const p of game.projectiles) {
      const rem = Math.hypot(p.tx - p.x, p.ty - p.y);
      const prog = p.travelled / Math.max(1, p.travelled + rem);
      const z = p.arc ? Math.sin(prog * Math.PI) * p.arc * Math.min(1, p.total / 80) : 0;
      const x = p.x, y = p.y - z;
      let dx = x - (p._sx ?? x - p.vx * 0.016), dy = y - (p._sy ?? y - p.vy * 0.016);
      p._sx = x; p._sy = y;
      const l = Math.hypot(dx, dy) || 1;
      dx /= l; dy /= l;
      switch (p.kind) {
        case 'arrow':
        case 'towerArrow':
        case 'enemyArrow': {
          ctx.fillStyle = 'rgba(0,0,0,0.18)';
          ctx.beginPath(); ctx.ellipse(p.x, p.y + 2, 2.5, 1, 0, 0, Math.PI * 2); ctx.fill();
          const len = 9.5;
          ctx.lineCap = 'round';
          ctx.strokeStyle = '#2a1d12'; ctx.lineWidth = 2.3;
          ctx.beginPath(); ctx.moveTo(x - dx * len, y - dy * len); ctx.lineTo(x, y); ctx.stroke();
          ctx.strokeStyle = p.kind === 'enemyArrow' ? '#e6dfc8' : '#c98d4f'; ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.moveTo(x - dx * len, y - dy * len); ctx.lineTo(x, y); ctx.stroke();
          ctx.fillStyle = p.kind === 'enemyArrow' ? '#7a2020' : '#e9edf0';
          ctx.beginPath();
          ctx.moveTo(x + dx * 3, y + dy * 3);
          ctx.lineTo(x - dy * 1.7, y + dx * 1.7);
          ctx.lineTo(x + dy * 1.7, y - dx * 1.7);
          ctx.closePath(); ctx.fill();
          ctx.fillStyle = p.kind === 'enemyArrow' ? '#555' : '#e74c3c';
          ctx.beginPath();
          ctx.moveTo(x - dx * len, y - dy * len);
          ctx.lineTo(x - dx * (len - 3) - dy * 1.9, y - dy * (len - 3) + dx * 1.9);
          ctx.lineTo(x - dx * (len - 3) + dy * 1.9, y - dy * (len - 3) - dx * 1.9);
          ctx.closePath(); ctx.fill();
          break;
        }
        case 'bolt': {
          ctx.lineCap = 'round';
          ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2.2;
          ctx.beginPath(); ctx.moveTo(x - dx * 16, y - dy * 16); ctx.lineTo(x, y); ctx.stroke();
          ctx.strokeStyle = '#1e1a16'; ctx.lineWidth = 2.6;
          ctx.beginPath(); ctx.moveTo(x - dx * 6, y - dy * 6); ctx.lineTo(x + dx * 1.5, y + dy * 1.5); ctx.stroke();
          ctx.strokeStyle = '#7b4a22'; ctx.lineWidth = 1.3;
          ctx.beginPath(); ctx.moveTo(x - dx * 6, y - dy * 6); ctx.lineTo(x, y); ctx.stroke();
          ctx.fillStyle = '#dfe4e8';
          ctx.beginPath(); ctx.arc(x + dx * 1.5, y + dy * 1.5, 1.3, 0, Math.PI * 2); ctx.fill();
          break;
        }
        case 'fireball':
        case 'dragonFire': {
          const big = p.kind === 'dragonFire' ? 1.5 : 1;
          ctx.fillStyle = 'rgba(0,0,0,0.18)';
          ctx.beginPath(); ctx.ellipse(p.x, p.y + 3, 3.5 * big, 1.4 * big, 0, 0, Math.PI * 2); ctx.fill();
          if (Math.random() < 0.7) {
            this.add({
              kind: 'ember', x: x + (Math.random() - 0.5) * 3, y: y + (Math.random() - 0.5) * 3,
              vx: -dx * 20, vy: -dy * 20, life: 0.35, size: 1.4 * big, color: Math.random() < 0.5 ? '#ffb347' : '#ff6a2a',
            });
          }
          const g = ctx.createRadialGradient(x, y, 0.5, x, y, 6 * big);
          g.addColorStop(0, '#fffbe0');
          g.addColorStop(0.35, p.kind === 'dragonFire' ? '#ff7b2a' : '#ffb347');
          g.addColorStop(1, 'rgba(255,60,10,0)');
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(x, y, 6 * big, 0, Math.PI * 2); ctx.fill();
          break;
        }
        default:
          break;
      }
    }
  }

  drawParticles(ctx) {
    for (const p of this.particles) {
      const t = p.age / p.life;
      switch (p.kind) {
        case 'spark':
        case 'ember':
          ctx.globalAlpha = 1 - t;
          ctx.fillStyle = p.color;
          ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
          break;
        case 'bit':
          ctx.globalAlpha = 1 - t * t;
          ctx.fillStyle = p.color;
          ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
          break;
        case 'smoke':
          ctx.globalAlpha = (1 - t) * 0.55;
          ctx.fillStyle = p.color;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (0.6 + t * 1.2), 0, Math.PI * 2); ctx.fill();
          break;
        case 'ring':
          ctx.globalAlpha = 1 - t;
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 2 * (1 - t) + 0.5;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (0.3 + 0.7 * Math.sqrt(t)), 0, Math.PI * 2); ctx.stroke();
          break;
        case 'flash':
          ctx.globalAlpha = (1 - t) * 0.7;
          ctx.fillStyle = p.color;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
          break;
        default:
          break;
      }
    }
    ctx.globalAlpha = 1;
  }

  drawTexts(ctx) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    for (const p of this.particles) {
      if (p.kind !== 'text' && p.kind !== 'coin') continue;
      const t = p.age / p.life;
      const pop = t < 0.15 ? 0.6 + (t / 0.15) * 0.5 : 1.1 - Math.min(0.1, (t - 0.15));
      ctx.globalAlpha = t > 0.7 ? (1 - t) / 0.3 : 1;
      const size = p.size * pop;
      ctx.font = `800 ${size}px ${FONT}`;
      if (p.kind === 'coin') {
        const w = ctx.measureText(p.str).width;
        const cx = p.x - w / 2 - size * 0.35;
        ctx.fillStyle = '#f5c542';
        ctx.beginPath(); ctx.arc(cx, p.y, size * 0.42, 0, Math.PI * 2); ctx.fill();
        ctx.lineWidth = 0.9; ctx.strokeStyle = '#7a4d0a'; ctx.stroke();
        ctx.fillStyle = '#fff2b0';
        ctx.beginPath(); ctx.arc(cx - size * 0.1, p.y - size * 0.1, size * 0.14, 0, Math.PI * 2); ctx.fill();
        ctx.lineWidth = 2.4; ctx.strokeStyle = '#3a2405';
        ctx.strokeText(p.str, p.x + size * 0.3, p.y);
        ctx.fillStyle = '#ffd84d';
        ctx.fillText(p.str, p.x + size * 0.3, p.y);
      } else {
        ctx.lineWidth = 2.4; ctx.strokeStyle = '#2a1408';
        ctx.strokeText(p.str, p.x, p.y);
        ctx.fillStyle = p.color;
        ctx.fillText(p.str, p.x, p.y);
      }
    }
    ctx.globalAlpha = 1;
  }

  hpBar(ctx, x, y, w, frac, color) {
    const h = 2.6;
    ctx.fillStyle = 'rgba(20,10,5,0.75)';
    ctx.fillRect(x - w / 2 - 0.7, y - 0.7, w + 1.4, h + 1.4);
    ctx.fillStyle = color;
    ctx.fillRect(x - w / 2, y, w * Math.max(0, frac), h);
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.fillRect(x - w / 2, y, w * Math.max(0, frac), h * 0.4);
  }

  stars(ctx, x, y, n) {
    for (let i = 0; i < n; i++) {
      const cx = x + (i - (n - 1) / 2) * 7.6;
      ctx.beginPath();
      for (let j = 0; j < 10; j++) {
        const a = -Math.PI / 2 + (j * Math.PI) / 5;
        const r = j % 2 ? 1.6 : 3.7;
        ctx.lineTo(cx + Math.cos(a) * r, y + Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fillStyle = '#ffd34d';
      ctx.fill();
      ctx.lineWidth = 0.8;
      ctx.strokeStyle = '#6b4200';
      ctx.stroke();
    }
  }

  drawGhost(ctx, pl) {
    const b = UNITS[pl.type];
    ctx.fillStyle = pl.valid ? 'rgba(255,255,255,0.35)' : 'rgba(255,50,30,0.45)';
    ctx.beginPath();
    ctx.ellipse(pl.x, pl.y + b.radius * 0.62 * VISUAL, b.radius * 1.05 * VISUAL, b.radius * 0.45 * VISUAL, 0, 0, Math.PI * 2);
    ctx.fill();
    const s = this.sprites.get(pl.type, 1);
    ctx.globalAlpha = pl.valid ? 0.85 : 0.5;
    ctx.drawImage(s.canvas, pl.x - s.w / 2, pl.y - b.radius * 0.3 * VISUAL - s.h / 2, s.w, s.h);
    ctx.globalAlpha = 1;
    if (!pl.valid) {
      ctx.strokeStyle = '#ff4a3a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(pl.x - 5, pl.y - 5); ctx.lineTo(pl.x + 5, pl.y + 5);
      ctx.moveTo(pl.x + 5, pl.y - 5); ctx.lineTo(pl.x - 5, pl.y + 5);
      ctx.stroke();
    }
  }

  drawBossBar(ctx, game) {
    let boss = null;
    for (const e of game.enemies) if (e.b.boss && (!boss || e.maxHp > boss.maxHp)) boss = e;
    if (!boss) return;
    const x = 50, y = 12, w = WORLD.W - 100;
    ctx.fillStyle = 'rgba(25,12,6,0.8)';
    ctx.beginPath(); ctx.roundRect(x - 4, y - 4, w + 8, 18, 5); ctx.fill();
    ctx.fillStyle = '#5a1a14';
    ctx.fillRect(x, y + 7, w, 5);
    ctx.fillStyle = '#e5493a';
    ctx.fillRect(x, y + 7, w * (boss.hp / boss.maxHp), 5);
    ctx.font = `800 7px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd84d';
    ctx.fillText(ENEMIES[boss.type].name.toUpperCase(), WORLD.W / 2, y + 2);
  }
}

export function rangeOf(u) {
  return u.kind === 'ranged' ? u.range : u.engage;
}

// Small icon of a unit for the sidebar cards.
export function drawIcon(canvas, type, cssSize, dpr) {
  canvas.width = Math.round(cssSize * dpr);
  canvas.height = Math.round(cssSize * dpr);
  const g = canvas.getContext('2d');
  const r = UNITS[type].radius;
  const k = (cssSize * dpr) / (r * 3.3 * VISUAL);
  g.setTransform(k, 0, 0, k, canvas.width / 2, canvas.height / 2 + r * 0.4 * VISUAL * k);
  paintSprite(g, type, 1);
}

