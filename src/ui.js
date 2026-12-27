// DOM user interface + input: sidebar cards, top bar, unit panel, overlays,
// and pointer handling for placing/selecting units on the map.
import { UNITS, UNIT_ORDER, ENEMIES, MAX_LEVEL } from './config.js';
import { waveGroups, isBossWave } from './waves.js';
import { drawIcon, rangeOf } from './render.js';

const $ = (sel) => document.querySelector(sel);
const DRAG_LIFT = 34; // px the ghost sits above a dragging finger

const REASONS = {
  blocked: "Can't build there",
  occupied: 'Too close to another unit',
  coins: 'Not enough coins',
  over: '',
};

export class UI {
  constructor({ game, renderer, sfx, save, persist, onRestart }) {
    this.game = game;
    this.renderer = renderer;
    this.sfx = sfx;
    this.save = save;
    this.persist = persist;
    this.onRestart = onRestart;
    this.speed = 1;
    this.paused = false;
    this.placingType = null;
    this.ghost = null; // { type, x, y, valid } in world units
    this.selected = null;
    this.cache = {};
    this.toastTimer = 0;
    this.cards = {};
    this.canvas = $('#game');
    this.map = $('#map');
    this.buildSidebar();
    this.bindTopbar();
    this.bindMap();
    this.bindPanel();
    this.bindOverlays();
    this.setMuted(save.muted);
  }

  // ---------- Construction ----------

  buildSidebar() {
    const side = $('#sidebar');
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    for (const type of UNIT_ORDER) {
      const b = UNITS[type];
      const el = document.createElement('button');
      el.className = 'unit-card';
      el.dataset.type = type;
      el.setAttribute('aria-label', `${b.name}, ${b.cost} coins`);
      el.innerHTML = `<span class="kind">${b.kind}</span><canvas></canvas><span class="name">${b.name}</span>` +
        `<span class="cost"><svg class="ico sm"><use href="#i-coin"/></svg>${b.cost}</span>`;
      drawIcon(el.querySelector('canvas'), type, 50, dpr);
      side.appendChild(el);
      this.cards[type] = el;
      this.bindCard(el, type);
    }
  }

  bindCard(el, type) {
    let drag = null;
    el.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      this.sfx.unlock();
      this.closePanel();
      if (this.game.phase === 'over') return;
      if (this.game.coins < UNITS[type].cost) {
        this.sfx.play('error');
        el.classList.remove('nudge'); void el.offsetWidth; el.classList.add('nudge');
        this.toast(`Need <b>${UNITS[type].cost}</b> coins for a ${UNITS[type].name}`);
        return;
      }
      const wasSelected = this.placingType === type;
      this.setPlacing(type);
      this.sfx.play('tap');
      drag = { id: ev.pointerId, x0: ev.clientX, y0: ev.clientY, moved: false, wasSelected, touch: ev.pointerType !== 'mouse' };
      el.setPointerCapture?.(ev.pointerId);
    });
    el.addEventListener('pointermove', (ev) => {
      if (!drag || ev.pointerId !== drag.id) return;
      if (!drag.moved && Math.hypot(ev.clientX - drag.x0, ev.clientY - drag.y0) > 10) drag.moved = true;
      if (drag.moved) this.updateGhostFromClient(ev.clientX, ev.clientY - (drag.touch ? DRAG_LIFT : 0));
    });
    const end = (ev, cancelled) => {
      if (!drag || ev.pointerId !== drag.id) return;
      const d = drag;
      drag = null;
      if (cancelled) { this.setPlacing(null); return; }
      if (d.moved) {
        if (this.ghost) this.tryPlace();
        else this.setPlacing(null);
      } else if (d.wasSelected) {
        this.setPlacing(null);
      } else if (!this.save.placedOnce) {
        this.toast(`Now tap the map to place your ${UNITS[type].name}`);
      }
    };
    el.addEventListener('pointerup', (ev) => end(ev, false));
    el.addEventListener('pointercancel', (ev) => end(ev, true));
  }

  bindTopbar() {
    $('#btn-speed').addEventListener('click', () => {
      this.sfx.unlock();
      this.speed = this.speed === 1 ? 2 : 1;
      $('#btn-speed span').textContent = this.speed + 'x';
      $('#btn-speed').classList.toggle('on', this.speed === 2);
      this.sfx.play('tap');
    });
    $('#btn-pause').addEventListener('click', () => { this.sfx.unlock(); this.setPaused(true); });
    $('#btn-mute').addEventListener('click', () => {
      this.sfx.unlock();
      this.setMuted(!this.sfx.muted);
      this.sfx.play('tap');
    });
    $('#btn-start').addEventListener('click', () => {
      this.sfx.unlock();
      this.closePanel();
      if (this.game.startWave()) this.hint(null);
    });
  }

  bindMap() {
    const c = this.canvas;
    let press = null;
    c.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      this.sfx.unlock();
      if (this.game.phase === 'over') return;
      if (this.placingType) {
        press = { id: ev.pointerId };
        c.setPointerCapture?.(ev.pointerId);
        this.updateGhostFromClient(ev.clientX, ev.clientY);
        return;
      }
      const w = this.clientToWorld(ev.clientX, ev.clientY);
      const u = this.game.unitAt(w.x, w.y, ev.pointerType === 'mouse' ? 6 : 12);
      if (u) { this.openPanel(u); this.sfx.play('tap'); }
      else this.closePanel();
    });
    c.addEventListener('pointermove', (ev) => {
      if (!this.placingType) return;
      if (press && ev.pointerId === press.id) this.updateGhostFromClient(ev.clientX, ev.clientY);
      else if (ev.pointerType === 'mouse') this.updateGhostFromClient(ev.clientX, ev.clientY);
    });
    c.addEventListener('pointerup', (ev) => {
      if (!press || ev.pointerId !== press.id) return;
      press = null;
      if (this.placingType && this.ghost) this.tryPlace();
    });
    c.addEventListener('pointercancel', () => { press = null; if (this.placingType) this.ghost = null; });
    c.addEventListener('pointerleave', (ev) => { if (ev.pointerType === 'mouse' && !press && this.placingType) this.ghost = null; });
  }

  bindPanel() {
    const p = $('#unit-panel');
    for (const ev of ['pointerdown', 'pointerup']) p.addEventListener(ev, (e) => e.stopPropagation());
    p.querySelector('.up-close').addEventListener('click', () => this.closePanel());
    p.querySelector('.up-upgrade').addEventListener('click', () => {
      const u = this.selected;
      if (!u) return;
      if (this.game.upgrade(u)) this.refreshPanel();
      else { this.sfx.play('error'); if (u.level < MAX_LEVEL) this.toast('Not enough coins'); }
    });
    p.querySelector('.up-sell').addEventListener('click', () => {
      const u = this.selected;
      if (!u) return;
      this.game.sell(u);
      this.closePanel();
    });
  }

  bindOverlays() {
    $('#btn-help-ok').addEventListener('click', () => {
      this.sfx.unlock();
      $('#ov-help').hidden = true;
      if (!this.save.seenHelp) {
        this.save.seenHelp = true;
        this.persist();
        this.hint('footman');
      }
      this.paused = false;
    });
    $('#btn-resume').addEventListener('click', () => this.setPaused(false));
    $('#btn-howto').addEventListener('click', () => { $('#ov-pause').hidden = true; this.showHelp(); });
    $('#btn-restart').addEventListener('click', () => { $('#ov-pause').hidden = true; this.paused = false; this.onRestart(); });
    $('#btn-again').addEventListener('click', () => { this.sfx.unlock(); $('#ov-over').hidden = true; this.onRestart(); });
  }

  // ---------- State helpers ----------

  reset(game) {
    this.game = game;
    this.setPlacing(null);
    this.closePanel();
    this.cache = {};
    this.paused = false;
  }

  showHelp() {
    $('#ov-help').hidden = false;
    this.paused = true;
  }

  setPaused(p) {
    if (this.game.phase === 'over') p = false;
    this.paused = p;
    $('#pause-best').textContent = this.save.best ? `Best: wave ${this.save.best}` : 'Hold the gate as long as you can!';
    $('#ov-pause').hidden = !p;
  }

  setMuted(m) {
    this.sfx.setMuted(m);
    this.save.muted = m;
    this.persist();
    const use = $('#btn-mute use');
    use.setAttribute('href', m ? '#i-mute' : '#i-sound');
    $('#btn-mute').classList.toggle('on', m);
  }

  setPlacing(type) {
    this.placingType = type;
    this.ghost = null;
    for (const t of UNIT_ORDER) this.cards[t].classList.toggle('sel', t === type);
  }

  hint(type) {
    for (const t of UNIT_ORDER) this.cards[t].classList.toggle('pulse', t === type);
    if (type) this.toast('Tap a <b>Footman</b>, then tap the road to block enemies', 4000);
  }

  clientToWorld(cx, cy) {
    const r = this.canvas.getBoundingClientRect();
    return this.renderer.toWorld(cx - r.left, cy - r.top);
  }

  updateGhostFromClient(cx, cy) {
    const r = this.canvas.getBoundingClientRect();
    if (cx < r.left || cx > r.right || cy < r.top || cy > r.bottom) { this.ghost = null; return; }
    const w = this.renderer.toWorld(cx - r.left, cy - r.top);
    const check = this.game.canPlace(this.placingType, w.x, w.y);
    this.ghost = { type: this.placingType, x: w.x, y: w.y, valid: check.ok, reason: check.reason };
  }

  tryPlace() {
    const g = this.ghost;
    const u = this.game.place(g.type, g.x, g.y);
    if (u) {
      this.setPlacing(null);
      if (!this.save.placedOnce) {
        this.save.placedOnce = true;
        this.persist();
        this.hint(null);
        this.toast('Nice! Add more units, then press <b>Start Wave</b>', 3000);
      }
    } else {
      this.sfx.play('error');
      const msg = REASONS[g.reason];
      if (msg) this.toast(msg, 1400);
      this.ghost = null;
    }
  }

  // ---------- Unit panel ----------

  openPanel(u) {
    this.selected = u;
    this.setPlacing(null);
    const p = $('#unit-panel');
    drawIcon(p.querySelector('.up-icon'), u.type, 34, Math.min(3, window.devicePixelRatio || 1));
    p.hidden = false;
    this.refreshPanel();
    // Position near the unit, inside the map.
    const pos = this.renderer.toCss(u.hx, u.hy);
    const mw = this.map.clientWidth, mh = this.map.clientHeight;
    const pw = p.offsetWidth, ph = p.offsetHeight;
    let x = pos.x - pw / 2, y = pos.y - ph - 26;
    if (y < 6) y = pos.y + 22;
    x = Math.max(6, Math.min(mw - pw - 6, x));
    y = Math.max(6, Math.min(mh - ph - 6, y));
    p.style.left = x + 'px';
    p.style.top = y + 'px';
  }

  refreshPanel() {
    const u = this.selected;
    if (!u) return;
    const p = $('#unit-panel');
    const b = UNITS[u.type];
    p.querySelector('.up-name').textContent = b.name;
    p.querySelector('.up-stars').textContent = '★'.repeat(u.level) + '☆'.repeat(MAX_LEVEL - u.level) + `  Lv ${u.level}`;
    const dps = (u.dmg / u.rate).toFixed(1);
    const parts = [`${b.kind === 'melee' ? 'Melee' : 'Ranged'} · ${b.blurb}`,
      `Damage ${Math.round(u.dmg)} (${dps}/s) · HP ${Math.ceil(u.hp)}/${u.maxHp}`,
      `${b.kind === 'melee' ? 'Reach' : 'Range'} ${Math.round(rangeOf(u))}${u.block ? ` · Blocks ${u.block}` : ''}`];
    p.querySelector('.up-stats').innerHTML = parts.join('<br>');
    const up = p.querySelector('.up-upgrade');
    const cost = this.game.upgradeCost(u);
    if (cost == null) {
      up.querySelector('.t').textContent = 'Max level';
      up.querySelector('.c').style.visibility = 'hidden';
      up.disabled = true;
    } else {
      up.querySelector('.t').textContent = 'Upgrade';
      up.querySelector('.c').style.visibility = '';
      up.querySelector('.c b').textContent = cost;
      up.disabled = this.game.coins < cost;
    }
    p.querySelector('.up-sell .c b').textContent = this.game.sellValue(u);
    this.cache.panelCoins = this.game.coins;
  }

  closePanel() {
    this.selected = null;
    $('#unit-panel').hidden = true;
  }

  // ---------- Feedback ----------

  toast(html, ms = 2200) {
    const t = $('#toast');
    t.innerHTML = html;
    t.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => t.classList.remove('show'), ms);
  }

  banner(title, sub, boss) {
    const b = $('#banner');
    b.querySelector('.b-title').textContent = title;
    b.querySelector('.b-sub').textContent = sub || '';
    b.classList.toggle('boss', !!boss);
    b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
  }

  bumpStat(id, cls) {
    const el = $(id);
    el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls);
  }

  onEvents(events) {
    for (const ev of events) {
      switch (ev.type) {
        case 'waveStart':
          this.banner(`Wave ${ev.wave}`, ev.boss ? 'A boss approaches!' : 'Defend the gate!', ev.boss);
          break;
        case 'waveClear':
          this.banner('Victory!', `Wave ${ev.wave} cleared  +${ev.bonus} coins`);
          this.bumpStat('#stat-coins', 'bump');
          if (ev.wave > this.save.best) { this.save.best = ev.wave; this.persist(); }
          break;
        case 'gateHit':
          this.bumpStat('#stat-hearts', 'hurt');
          break;
        case 'unitDeath':
          if (this.selected && this.selected.dead) this.closePanel();
          break;
        case 'gameOver':
          this.showGameOver(ev.wave);
          break;
        default:
          break;
      }
    }
  }

  showGameOver(wave) {
    const prevBest = this.save.best;
    if (wave > this.save.best) { this.save.best = wave; this.persist(); }
    this.setPlacing(null);
    this.closePanel();
    $('#over-wave').textContent = wave;
    $('#over-best').innerHTML = wave > prevBest
      ? '<span class="new">New best!</span>'
      : `Best: wave ${this.save.best}`;
    setTimeout(() => { $('#ov-over').hidden = false; }, 900);
  }

  // ---------- Per-frame DOM sync (only touches what changed) ----------

  update() {
    const g = this.game, c = this.cache;
    if (c.coins !== g.coins) {
      c.coins = g.coins;
      $('#coins').textContent = g.coins;
      for (const t of UNIT_ORDER) this.cards[t].classList.toggle('poor', g.coins < UNITS[t].cost);
      if (this.placingType && g.coins < UNITS[this.placingType].cost) this.setPlacing(null);
    }
    if (c.hp !== g.hp) { c.hp = g.hp; $('#hearts').textContent = g.hp; }
    const waveShown = g.phase === 'build' ? g.nextWave : g.wave;
    if (c.wave !== waveShown) { c.wave = waveShown; $('#wave').textContent = waveShown; }
    const left = g.phase === 'wave' ? g.enemyCount : -1;
    if (c.left !== left) {
      c.left = left;
      $('#left-wrap').hidden = left < 0;
      $('#left').textContent = Math.max(0, left);
    }
    const showStart = g.phase === 'build';
    if (c.showStart !== showStart || c.startWave !== g.nextWave) {
      c.showStart = showStart;
      c.startWave = g.nextWave;
      const btn = $('#btn-start');
      btn.hidden = !showStart;
      $('#start-n').textContent = g.nextWave;
      btn.classList.toggle('boss', isBossWave(g.nextWave));
      $('#start-sub').textContent = previewText(g.nextWave);
    }
    if (this.selected) {
      if (this.selected.dead) this.closePanel();
      else if (c.panelCoins !== g.coins) this.refreshPanel();
    }
  }

  get renderState() {
    return { placing: this.placingType && this.ghost ? this.ghost : null, selected: this.selected };
  }
}

function previewText(wave) {
  const counts = new Map();
  for (const g of waveGroups(wave)) counts.set(g.t, (counts.get(g.t) || 0) + g.n);
  const parts = [];
  for (const [t, n] of counts) {
    const name = ENEMIES[t].name.replace('Skeleton Archer', 'Skeleton');
    parts.push(`${n} ${name}${n > 1 && !name.endsWith('s') ? 's' : ''}`);
  }
  return parts.length > 3 ? parts.slice(0, 3).join(' · ') + ' …' : parts.join(' · ');
}
