// Castle Keep bootstrap: wires the game logic, renderer, audio and UI together.
import { Game } from './game.js';
import { STEP } from './config.js';
import { Renderer } from './render.js';
import { Sfx } from './audio.js';
import { UI } from './ui.js';
import { loadSave, writeSave } from './storage.js';

// Older Safari lacks CanvasRenderingContext2D.roundRect.
if (!CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function roundRect(x, y, w, h, r) {
    const rr = Math.min(typeof r === 'number' ? r : 0, w / 2, h / 2);
    this.moveTo(x + rr, y);
    this.arcTo(x + w, y, x + w, y + h, rr);
    this.arcTo(x + w, y + h, x, y + h, rr);
    this.arcTo(x, y + h, x, y, rr);
    this.arcTo(x, y, x + w, y, rr);
    this.closePath();
  };
}

const save = loadSave();
const persist = () => writeSave(save);

let game = new Game();
const canvas = document.getElementById('game');
const renderer = new Renderer(canvas);
const sfx = new Sfx();
sfx.muted = save.muted;

const ui = new UI({
  game, renderer, sfx, save, persist,
  onRestart() {
    game = new Game();
    ui.reset(game);
    renderer.particles.length = 0;
  },
});

function resize() {
  const r = document.getElementById('map').getBoundingClientRect();
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  renderer.resize(r.width, r.height, dpr);
  if (ui.selected) ui.openPanel(ui.selected);
}
let resizeTimer = 0;
window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(resize, 60); });
window.addEventListener('orientationchange', () => setTimeout(resize, 250));
resize();

// Pause automatically when the app goes to the background.
document.addEventListener('visibilitychange', () => {
  if (document.hidden && game.phase === 'wave') ui.setPaused(true);
});

// iOS only lets audio start inside certain gestures; try on every kind of tap.
for (const ev of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) {
  document.addEventListener(ev, () => sfx.unlock(), { passive: true, capture: true });
}

// Block iOS gestures that would zoom or scroll the page.
for (const ev of ['gesturestart', 'gesturechange', 'dblclick']) {
  document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
}
document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
document.addEventListener('contextmenu', (e) => e.preventDefault());

let last = performance.now();
let acc = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!ui.paused) {
    acc += dt * ui.speed;
    let steps = 0;
    while (acc >= STEP && steps < 12) {
      game.update(STEP);
      acc -= STEP;
      steps++;
    }
    if (steps === 12) acc = 0;
  }
  const events = game.drainEvents();
  if (events.length) {
    renderer.onEvents(events);
    sfx.onEvents(events);
    ui.onEvents(events);
  }
  renderer.draw(game, ui.paused ? 0 : dt * ui.speed, ui.renderState);
  ui.update();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

if (!save.seenHelp) ui.showHelp();

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

// Handy for debugging and automated play-tests.
window.castleKeep = { get game() { return game; }, ui, renderer };
