#!/usr/bin/env node
// Scripted play-test in headless Chrome at iPhone size (390x844, DPR 3, touch).
// Plays with real touch events (taps and a drag), saves two screenshots to
// shots/ and fails on any console error.
// Usage: node tools/playtest.mjs [url]   (default: local server)
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { launchChrome, sleep } from './cdp.mjs';
import { startServer } from './serve.mjs';

const SHOTS = fileURLToPath(new URL('../shots/', import.meta.url));
mkdirSync(SHOTS, { recursive: true });

let server = null;
let url = process.argv[2];
if (!url) {
  server = await startServer(0);
  url = `http://127.0.0.1:${server.address().port}/`;
}
const log = (...a) => console.log('[playtest]', ...a);
const errors = [];
const chrome = await launchChrome();

async function main() {
  const c = chrome;
  await c.send('Runtime.enable');
  await c.send('Log.enable');
  await c.send('Page.enable');
  c.on('Runtime.exceptionThrown', (p) => errors.push('exception: ' + (p.exceptionDetails.exception?.description || p.exceptionDetails.text)));
  c.on('Runtime.consoleAPICalled', (p) => {
    if (p.type === 'error') errors.push('console.error: ' + p.args.map((a) => a.value ?? a.description).join(' '));
  });
  c.on('Log.entryAdded', (p) => { if (p.entry.level === 'error') errors.push('log: ' + p.entry.text + ' ' + (p.entry.url || '')); });
  await c.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 3, mobile: true });
  await c.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await c.send('Emulation.setUserAgentOverride', {
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
  });
  log('opening', url);
  await c.send('Page.navigate', { url });
  for (let i = 0; i < 100; i++) {
    if (await c.eval('!!(window.castleKeep && document.readyState === "complete")').catch(() => false)) break;
    await sleep(100);
  }
  await sleep(500);

  const state = () => c.eval(`(() => { const g = castleKeep.game; return { phase: g.phase, wave: g.wave, coins: g.coins, hp: g.hp,
    units: g.units.length, enemies: g.enemies.length, projectiles: g.projectiles.length, levels: g.units.map(u => u.level) }; })()`);
  const center = (sel) => c.eval(`(() => { const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, visible: r.width > 0 }; })()`);
  const worldToPage = (x, y) => c.eval(`(() => { const r = document.getElementById('game').getBoundingClientRect();
    const p = castleKeep.renderer.toCss(${x}, ${y}); return { x: r.left + p.x, y: r.top + p.y }; })()`);
  const touch = (type, x, y) => c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  const tap = async (x, y) => { await touch('touchStart', x, y); await sleep(40); await touch('touchEnd'); await sleep(160); };
  const tapSel = async (sel) => { const p = await center(sel); await tap(p.x, p.y); };
  const drag = async (from, to, lift = 34) => {
    await touch('touchStart', from.x, from.y);
    const steps = 12;
    for (let i = 1; i <= steps; i++) {
      await touch('touchMove', from.x + ((to.x - from.x) * i) / steps, from.y + ((to.y + lift - from.y) * i) / steps);
      await sleep(16);
    }
    await touch('touchEnd');
    await sleep(200);
  };
  const placeByTap = async (type, wx, wy) => {
    await tapSel(`.unit-card[data-type="${type}"]`);
    const p = await worldToPage(wx, wy);
    await tap(p.x, p.y);
  };
  const waitFor = async (pred, ms) => {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) {
      const s = await state();
      if (pred(s)) return s;
      await sleep(250);
    }
    return state();
  };

  // First-run help overlay.
  const help = await center('#btn-help-ok');
  if (help.visible) { log('dismissing how-to-play'); await tapSel('#btn-help-ok'); }

  // Wave 1: footman on the road near the gate + an archer, placed with taps.
  await placeByTap('footman', 196, 566);
  await placeByTap('archer', 148, 520);
  let s = await state();
  log('placed by tap ->', s.units, 'units, coins', s.coins);
  if (s.units !== 2) throw new Error('expected 2 units after taps, got ' + s.units);

  await tapSel('#btn-speed'); // 2x
  await tapSel('#btn-start');
  s = await waitFor((x) => x.phase === 'wave', 3000);
  log('wave', s.wave, 'started');
  s = await waitFor((x) => x.phase !== 'wave', 90000);
  log('after wave 1:', JSON.stringify(s));

  // Wave 2: drag-and-drop an archer from the sidebar.
  const card = await center('.unit-card[data-type="archer"]');
  const target = await worldToPage(196, 486);
  await drag(card, target);
  s = await state();
  log('placed by drag ->', s.units, 'units, coins', s.coins);
  if (s.units !== 3) throw new Error('drag-and-drop placement failed');
  await tapSel('#btn-start');
  s = await waitFor((x) => x.phase !== 'wave', 90000);
  log('after wave 2:', JSON.stringify(s));

  // Build phase: tap a placed unit, upgrade it, and add more units.
  const fp = await worldToPage(196, 566);
  await tap(fp.x, fp.y);
  const panelOpen = await c.eval('!document.getElementById("unit-panel").hidden');
  log('unit panel open:', panelOpen);
  if (panelOpen) await tapSel('#unit-panel .up-upgrade');
  s = await state();
  log('levels after upgrade tap:', s.levels.join(','), 'coins', s.coins);
  await tap(30, 300); // tap empty map to close panel
  if (s.coins >= 75) await placeByTap('archer', 108, 446);
  s = await state();
  if (s.coins >= 50) await placeByTap('footman', 226, 470);
  await sleep(400);
  s = await state();
  log('before wave 3:', JSON.stringify(s));
  await sleep(1200); // let banners and pops fade
  let shot = await c.send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(SHOTS + 'build-phase.png', Buffer.from(shot.data, 'base64'));
  log('saved shots/build-phase.png');

  // Wave 3 at 1x: grab a mid-wave screenshot with enemies and projectiles in flight.
  await tapSel('#btn-speed');
  await tapSel('#btn-start');
  const t0 = Date.now();
  let best = null;
  while (Date.now() - t0 < 40000) {
    const t = await state();
    if (t.phase !== 'wave') break;
    const score = Math.min(t.enemies, 8) + Math.min(t.projectiles, 4) * 1.5;
    if (Date.now() - t0 > 6000 && (!best || score > best.score)) {
      best = { score, data: (await c.send('Page.captureScreenshot', { format: 'png' })).data, t };
      if (t.enemies >= 7 && t.projectiles >= 3) break;
    }
    await sleep(150);
  }
  if (!best) throw new Error('no mid-wave moment captured');
  shot = { data: best.data };
  log('mid-wave state:', JSON.stringify(best.t));
  writeFileSync(SHOTS + 'mid-wave.png', Buffer.from(shot.data, 'base64'));
  log('saved shots/mid-wave.png', JSON.stringify(await state()));
  s = await waitFor((x) => x.phase !== 'wave', 90000);
  log('after wave 3:', JSON.stringify(s));

  // Pause / resume through the UI.
  await tapSel('#btn-pause');
  const paused = await c.eval('castleKeep.ui.paused');
  await tapSel('#btn-resume');
  log('pause works:', paused, '-> resumed:', !(await c.eval('castleKeep.ui.paused')));

  // Service worker asset list must cover every module the game loads.
  const missing = await c.eval(`fetch('sw.js').then(r => r.text()).then(sw =>
    performance.getEntriesByType('resource').map(e => new URL(e.name).pathname.split('/').pop())
      .filter(n => n.endsWith('.js') && n !== 'sw.js' && !sw.includes(n)))`);
  if (missing.length) errors.push('sw.js is missing assets: ' + missing.join(', '));
  return s;
}

let ok = false;
try {
  const final = await main();
  ok = errors.length === 0 && final.phase !== 'over';
  log(errors.length ? 'ERRORS:\n  ' + errors.join('\n  ') : 'no console errors');
  log(ok ? 'PASS' : 'FAIL');
} catch (e) {
  log('FAIL:', e.message);
  if (errors.length) log('errors:\n  ' + errors.join('\n  '));
} finally {
  await chrome.close();
  server?.close();
}
process.exit(ok ? 0 : 1);
