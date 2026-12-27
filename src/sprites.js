// Character art, drawn with canvas paths (no image files).
// Each painter draws a character facing right at a nominal size of radius 10,
// with the feet near y = +9. Sprites are cached as bitmaps per device scale.
import { UNITS, ENEMIES } from './config.js';

const OUT = '#24150c';
const SKIN = '#f2c290';

let LW = 1.1; // outline width in nominal units (set per sprite so outlines look uniform)

function circle(ctx, x, y, r, fill, stroke = OUT) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.lineWidth = LW; ctx.strokeStyle = stroke; ctx.stroke(); }
}
function ellipse(ctx, x, y, rx, ry, fill, stroke = OUT, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.lineWidth = LW; ctx.strokeStyle = stroke; ctx.stroke(); }
}
function rrect(ctx, x, y, w, h, r, fill, stroke = OUT) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.lineWidth = LW; ctx.strokeStyle = stroke; ctx.stroke(); }
}
function poly(ctx, pts, fill, stroke = OUT) {
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.lineWidth = LW; ctx.strokeStyle = stroke; ctx.stroke(); }
}
function line(ctx, x1, y1, x2, y2, color, w, outline = true) {
  ctx.lineCap = 'round';
  if (outline) {
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
    ctx.strokeStyle = OUT; ctx.lineWidth = w + LW * 1.6; ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
  ctx.strokeStyle = color; ctx.lineWidth = w; ctx.stroke();
}
function legs(ctx, color = '#4a2f1d', spread = 2.2, top = 4, len = 5) {
  rrect(ctx, -spread - 1.6, top, 3.2, len, 1.2, color);
  rrect(ctx, spread - 1.6, top, 3.2, len, 1.2, color);
}
function eyes(ctx, x1, x2, y, r = 0.9, color = OUT) {
  circle(ctx, x1, y, r, color, null);
  circle(ctx, x2, y, r, color, null);
}
function sword(ctx, x, y, rot, len = 11, gold = false) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  poly(ctx, [-1.2, 0, 1.2, 0, 1.2, -len, 0, -len - 2, -1.2, -len], '#e6ebef');
  line(ctx, 0, -1, 0, -len + 1, '#b9c2cb', 0.5, false);
  rrect(ctx, -3.2, -0.6, 6.4, 1.8, 0.8, gold ? '#ffd34d' : '#d4a017');
  rrect(ctx, -0.9, 1.1, 1.8, 3, 0.6, '#5a3a1e');
  ctx.restore();
}
function star(ctx, x, y, r, fill) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    pts.push(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  poly(ctx, pts, fill, null);
}

// ---------- Player units ----------

const PAINT = {
  footman(ctx, lv) {
    legs(ctx);
    sword(ctx, -6.5, 1, -0.55, 11, lv >= 3);
    rrect(ctx, -6, -3, 12, 9, 3, '#3466c9');
    rrect(ctx, -1.3, -3, 2.6, 6, 1, '#5b8ef0', null);
    rrect(ctx, -6, 3, 12, 1.7, 0.6, '#6b4423');
    circle(ctx, 0.5, -7, 5, SKIN);
    ctx.beginPath();
    ctx.arc(0.5, -7, 5.5, Math.PI * 1.02, Math.PI * 1.98);
    ctx.lineTo(6, -6.2);
    ctx.lineTo(-5, -6.2);
    ctx.closePath();
    ctx.fillStyle = lv >= 2 ? '#d7dde3' : '#b9c2cb';
    ctx.fill(); ctx.lineWidth = LW; ctx.strokeStyle = OUT; ctx.stroke();
    line(ctx, 3.4, -9, 3.4, -4.6, '#8a949e', 1, false);
    eyes(ctx, 1.6, 4.9, -5.6, 0.75);
    circle(ctx, 6, 1.5, 5, '#8b5a2b');
    circle(ctx, 6, 1.5, 3.9, null, lv >= 2 ? '#ffd34d' : '#c9ced3');
    circle(ctx, 6, 1.5, 1.3, '#dfe3e7');
  },

  archer(ctx, lv) {
    legs(ctx, '#4a2f1d');
    ctx.save(); ctx.translate(-6, -1); ctx.rotate(-0.35);
    rrect(ctx, -1.8, -8, 3.6, 9, 1, '#7a4a22');
    poly(ctx, [-1.6, -8, -0.4, -11, 0.6, -8], '#d84b3a', null);
    poly(ctx, [0.2, -8, 1.2, -10.6, 1.8, -8], '#f1e2b8', null);
    ctx.restore();
    rrect(ctx, -5.5, -3, 11, 9, 3, '#3f8f3a');
    rrect(ctx, -5.5, 3, 11, 1.7, 0.6, '#6b4423');
    circle(ctx, 0, -7, 5.8, lv >= 3 ? '#1f5a2a' : '#2e6b32');
    poly(ctx, [-4.5, -10, -9, -13.5, -5.6, -6], lv >= 3 ? '#1f5a2a' : '#2e6b32');
    circle(ctx, 1.4, -6.6, 4, SKIN);
    eyes(ctx, 1.6, 4.3, -6.8, 0.75);
    if (lv >= 2) line(ctx, -4.5, -11.5, 3.5, -11.8, '#ffd34d', 0.9, false);
    ctx.beginPath();
    ctx.arc(2.5, -1, 9.5, -1.05, 1.05);
    ctx.strokeStyle = OUT; ctx.lineWidth = 2.2 + LW; ctx.stroke();
    ctx.strokeStyle = '#8b5a2b'; ctx.lineWidth = 2.2; ctx.stroke();
    const a = 1.05, ex = 2.5 + Math.cos(a) * 9.5, ey = Math.sin(a) * 9.5;
    line(ctx, ex, -1 - ey, ex, -1 + ey, '#efe6d0', 0.6, false);
    circle(ctx, 7.6, -1, 1.5, SKIN);
  },

  spearman(ctx, lv) {
    legs(ctx);
    rrect(ctx, -6, -3, 12, 9, 3, '#b8432f');
    poly(ctx, [-6, -2, 0, 3, 6, -2, 6, 0, 0, 5, -6, 0], '#e0b04a', null);
    rrect(ctx, -6, 3, 12, 1.7, 0.6, '#5b3a1e');
    circle(ctx, 0.5, -7, 4.8, SKIN);
    eyes(ctx, 1.8, 4.6, -6.4, 0.75);
    ellipse(ctx, 0.5, -9.4, 7.2, 2.1, lv >= 2 ? '#c5ccd3' : '#9aa3ab');
    ctx.beginPath(); ctx.arc(0.5, -9.6, 4.2, Math.PI, 0); ctx.closePath();
    ctx.fillStyle = lv >= 2 ? '#d7dde3' : '#aeb6be'; ctx.fill(); ctx.lineWidth = LW; ctx.strokeStyle = OUT; ctx.stroke();
    if (lv >= 3) circle(ctx, 0.5, -13.6, 1.2, '#ffd34d');
    line(ctx, -3, 9, 9.5, -15, '#8a5a32', 1.6);
    poly(ctx, [8.6, -14.5, 11.8, -20.5, 11.2, -13.4], '#e6ebef');
    circle(ctx, 5, -1.5, 1.6, SKIN);
  },

  crossbow(ctx, lv) {
    legs(ctx);
    rrect(ctx, -6, -3, 12, 9, 3, '#2a7880');
    rrect(ctx, -3.5, -3, 7, 8, 2, '#7a5230');
    rrect(ctx, -6, 3, 12, 1.7, 0.6, '#3e2716');
    circle(ctx, 0.3, -7, 4.8, SKIN);
    eyes(ctx, 1.8, 4.5, -6.6, 0.75);
    ctx.beginPath();
    ctx.moveTo(-5.2, -6.5);
    ctx.arc(0.3, -7.4, 5.2, Math.PI, 0);
    ctx.lineTo(5.5, -8);
    ctx.lineTo(-7.5, -4.5);
    ctx.closePath();
    ctx.fillStyle = lv >= 2 ? '#c5ccd3' : '#7f8a94'; ctx.fill(); ctx.lineWidth = LW; ctx.strokeStyle = OUT; ctx.stroke();
    rrect(ctx, -2, -1.6, 13, 2.8, 1, '#7b4a22');
    ctx.beginPath();
    ctx.moveTo(10.2, -7); ctx.quadraticCurveTo(14, -0.2, 10.2, 6.6);
    ctx.strokeStyle = OUT; ctx.lineWidth = 1.8 + LW; ctx.stroke();
    ctx.strokeStyle = lv >= 3 ? '#ffd34d' : '#5d6670'; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(10.2, -7); ctx.lineTo(5, -0.2); ctx.lineTo(10.2, 6.6);
    ctx.strokeStyle = '#efe6d0'; ctx.lineWidth = 0.5; ctx.stroke();
    circle(ctx, 3, 0.8, 1.6, SKIN);
  },

  knight(ctx, lv) {
    legs(ctx, '#8f99a3', 2.4);
    sword(ctx, -6.8, 0.5, -0.6, 12, lv >= 3);
    rrect(ctx, -6.5, -3.5, 13, 9.5, 3.2, '#c3cbd3');
    rrect(ctx, -3, -3.5, 6, 9.5, 1.2, '#2b4ea8');
    line(ctx, 0, -2.5, 0, 5, '#e8b923', 1, false);
    line(ctx, -2.2, 0, 2.2, 0, '#e8b923', 1, false);
    rrect(ctx, -6.5, 4, 13, 1.7, 0.6, '#5b3a1e');
    // Plume
    ctx.beginPath();
    ctx.moveTo(-1, -13);
    ctx.quadraticCurveTo(-5, -17.5, -9, -12.5);
    ctx.quadraticCurveTo(-5, -14, -1.5, -11);
    ctx.closePath();
    ctx.fillStyle = lv >= 2 ? '#ffd34d' : '#d63a2f'; ctx.fill(); ctx.lineWidth = LW; ctx.strokeStyle = OUT; ctx.stroke();
    rrect(ctx, -4.8, -13.5, 10.5, 10.5, 2.6, '#cfd6dd');
    rrect(ctx, -4.8, -13.5, 3, 10.5, 1.5, '#e9eef2', null);
    line(ctx, 0, -8.6, 5, -8.6, '#1d1d24', 1.2, false);
    line(ctx, 2.6, -7, 2.6, -4.5, '#6c7680', 0.6, false);
    // Kite shield
    poly(ctx, [3.6, -5, 11.4, -5, 11.4, 1.4, 7.5, 7.5, 3.6, 1.4], '#2b4ea8', lv >= 2 ? '#a07a10' : OUT);
    line(ctx, 7.5, -3.8, 7.5, 5, '#e8b923', 1.1, false);
    line(ctx, 4.8, -1.4, 10.2, -1.4, '#e8b923', 1.1, false);
  },

  mage(ctx, lv) {
    poly(ctx, [-4.2, -3, 4.2, -3, 7.2, 9, -7.2, 9], '#6a3db5');
    poly(ctx, [-7.2, 9, 7.2, 9, 6.8, 7.4, -6.8, 7.4], '#e8b923', null);
    rrect(ctx, -4.6, 1, 9.2, 1.6, 0.6, '#e8b923', null);
    circle(ctx, 0.8, -6, 4.4, SKIN);
    eyes(ctx, 1.8, 4.4, -6.4, 0.7);
    poly(ctx, [-3, -4.6, 4.8, -4.6, 1.6, 2], '#f1efe8');
    // Staff + orb
    line(ctx, 8.4, 9, 8.4, -10, '#7b4a22', 1.4);
    const orb = ctx.createRadialGradient(8, -13, 0.5, 8.4, -12.6, 4);
    orb.addColorStop(0, '#fff6c8');
    orb.addColorStop(0.45, lv >= 3 ? '#7fe0ff' : '#ffb347');
    orb.addColorStop(1, lv >= 3 ? 'rgba(60,140,255,0)' : 'rgba(255,90,20,0)');
    circle(ctx, 8.4, -12.6, 4, orb, null);
    circle(ctx, 8.4, -12.6, 2, lv >= 3 ? '#aef0ff' : '#ffd27a');
    circle(ctx, 7, -1.5, 1.6, SKIN);
    // Hat
    ellipse(ctx, 0.6, -9.6, 7.6, 2.2, '#4d2a8f');
    ctx.beginPath();
    ctx.moveTo(-4, -10.2);
    ctx.quadraticCurveTo(-1, -16, -4.8, -21.5);
    ctx.quadraticCurveTo(3.5, -16, 5.2, -10.2);
    ctx.closePath();
    ctx.fillStyle = '#5a33a0'; ctx.fill(); ctx.lineWidth = LW; ctx.strokeStyle = OUT; ctx.stroke();
    poly(ctx, [-4, -10.4, 5.2, -10.4, 4.8, -12, -3.6, -12], lv >= 2 ? '#ffd34d' : '#c99a2e', null);
    star(ctx, 0.8, -15, 1.8, '#ffd34d');
  },

  // ---------- Enemies ----------

  goblin(ctx) {
    legs(ctx, '#3d5a1e', 1.8, 4, 4.5);
    rrect(ctx, -4.5, -1.5, 9, 7, 2.5, '#7a5a32');
    poly(ctx, [-4.5, 3, -2.5, 5.8, 0, 3.5, 2.5, 5.8, 4.5, 3, 4.5, 5.5, -4.5, 5.5], '#6a4c28', null);
    poly(ctx, [-4.2, -7.5, -11.5, -11, -4.6, -3.8], '#5fae32');
    poly(ctx, [4.6, -7.5, 10.5, -11.5, 4.8, -4], '#5fae32');
    circle(ctx, 0.3, -6, 6, '#6cbb3c');
    circle(ctx, 2, -7.2, 1.7, '#ffe14d');
    circle(ctx, 4.7, -7.2, 1.4, '#ffe14d');
    eyes(ctx, 2.4, 5, -7.1, 0.7);
    ctx.beginPath(); ctx.moveTo(0.6, -3.6); ctx.quadraticCurveTo(3, -2, 5.4, -3.8);
    ctx.lineWidth = LW * 0.9; ctx.strokeStyle = OUT; ctx.stroke();
    poly(ctx, [2.2, -3.2, 2.9, -1.9, 3.5, -3], '#fff', null);
    ctx.save(); ctx.translate(6.2, 1); ctx.rotate(0.5);
    poly(ctx, [-0.9, 0, 0.9, 0, 0, -6], '#d7dde3');
    rrect(ctx, -1.8, -0.2, 3.6, 1.2, 0.5, '#5a3a1e');
    ctx.restore();
  },

  orc(ctx) {
    legs(ctx, '#3a2a1a', 2.4, 4, 5);
    circle(ctx, -6.5, -1.5, 2.6, '#55803a');
    rrect(ctx, -6.8, -3.5, 13.6, 10, 3.5, '#6a4a2b');
    rrect(ctx, -6.8, 2.5, 13.6, 1.8, 0.6, '#3a2716');
    ellipse(ctx, -5, -3.2, 3.8, 2.6, '#8f99a3');
    circle(ctx, 0.8, -7.3, 5.6, '#5e8a3a');
    rrect(ctx, -1.2, -13.6, 3.2, 4.2, 1.2, '#1f1a14');
    line(ctx, 1, -9.2, 6, -8.4, '#2c3b1c', 1, false);
    circle(ctx, 2.6, -7.4, 0.95, '#ff3b2a', null);
    circle(ctx, 5.1, -7.2, 0.85, '#ff3b2a', null);
    poly(ctx, [1.8, -3.6, 2.4, -5.8, 3, -3.6], '#fffbe8', null);
    poly(ctx, [4.6, -3.6, 5.2, -5.6, 5.8, -3.6], '#fffbe8', null);
    line(ctx, 6, 7, 8.6, -9, '#7b4a22', 1.5);
    ctx.beginPath();
    ctx.moveTo(8.4, -12.5);
    ctx.quadraticCurveTo(14.5, -9.5, 12.2, -3.6);
    ctx.quadraticCurveTo(10.6, -6.8, 8.1, -6.4);
    ctx.closePath();
    ctx.fillStyle = '#aab3bb'; ctx.fill(); ctx.lineWidth = LW; ctx.strokeStyle = OUT; ctx.stroke();
    circle(ctx, 6.8, 1.6, 2.2, '#5e8a3a');
  },

  wolf(ctx) {
    // Wolf
    ctx.beginPath();
    ctx.moveTo(-8.5, 0);
    ctx.quadraticCurveTo(-14, -3, -14.5, -7);
    ctx.quadraticCurveTo(-11, -4, -8, -2.5);
    ctx.closePath();
    ctx.fillStyle = '#6b7078'; ctx.fill(); ctx.lineWidth = LW; ctx.strokeStyle = OUT; ctx.stroke();
    for (const lx of [-6.5, -3, 3, 6.5]) rrect(ctx, lx - 1.3, 3, 2.6, 6, 1, '#55595f');
    ellipse(ctx, 0, 1.5, 9.5, 5, '#7d828a');
    ellipse(ctx, 0.5, 4, 6.5, 2, '#a5aab1', null);
    poly(ctx, [7.2, -4.5, 8.2, -9.5, 10.2, -5], '#6b7078');
    poly(ctx, [9.8, -4.6, 11.8, -9, 12.6, -4], '#6b7078');
    circle(ctx, 10, -1.5, 4.4, '#7d828a');
    ellipse(ctx, 13.8, 0.2, 3, 2, '#8b9098');
    circle(ctx, 16.4, -0.2, 0.9, OUT, null);
    circle(ctx, 11.2, -2.6, 0.9, '#ffcf3a', null);
    poly(ctx, [12.4, 1.6, 13, 3, 13.6, 1.6], '#fff', null);
    // Rider
    rrect(ctx, -3.5, -6.5, 7, 6, 2.2, '#7a5a32');
    poly(ctx, [-2.5, -10.5, -7.5, -13, -2.5, -8], '#5fae32');
    circle(ctx, 0.2, -10, 3.8, '#6cbb3c');
    circle(ctx, 1.9, -10.6, 1, '#ffe14d', null);
    circle(ctx, 3.4, -10.6, 0.9, '#ffe14d', null);
    line(ctx, -5, -3, 15, -8.5, '#7b4a22', 1.2);
    poly(ctx, [14.5, -10, 18.5, -9.4, 15.2, -7.2], '#e6ebef');
    circle(ctx, 3.5, -4.5, 1.4, '#6cbb3c');
  },

  skeleton(ctx) {
    line(ctx, -2, 3, -2.6, 9, '#ece6d2', 1.3);
    line(ctx, 2, 3, 2.6, 9, '#ece6d2', 1.3);
    poly(ctx, [-5.5, -2, 5.5, -2, 4, 5.5, -4, 5.5], '#3d3730');
    line(ctx, 0, -2, 0, 4.5, '#ece6d2', 1, false);
    for (const y of [-0.4, 1.6, 3.4]) line(ctx, -3.4, y, 3.4, y, '#ece6d2', 0.8, false);
    poly(ctx, [-6, -3, -4, -14, 1, -13, 0, -4], '#2d2a33');
    circle(ctx, 0.8, -7.6, 4.8, '#ece6d2');
    rrect(ctx, -1, -4.8, 5.4, 2.6, 1, '#ddd6bf');
    circle(ctx, 1.2, -8, 1.4, '#1a1414', null);
    circle(ctx, 4, -8, 1.2, '#1a1414', null);
    circle(ctx, 1.4, -8, 0.5, '#ff4a2a', null);
    circle(ctx, 4.1, -8, 0.45, '#ff4a2a', null);
    poly(ctx, [2.6, -6.6, 2.1, -5.3, 3.1, -5.3], '#1a1414', null);
    ctx.beginPath();
    ctx.arc(2.5, -1, 9, -1.05, 1.05);
    ctx.strokeStyle = OUT; ctx.lineWidth = 2 + LW; ctx.stroke();
    ctx.strokeStyle = '#4a3a2a'; ctx.lineWidth = 2; ctx.stroke();
    const ex = 2.5 + Math.cos(1.05) * 9, ey = Math.sin(1.05) * 9;
    line(ctx, ex, -1 - ey, ex, -1 + ey, '#d9d3bf', 0.5, false);
    circle(ctx, 7.4, -1, 1.3, '#ece6d2');
  },

  troll(ctx) {
    rrect(ctx, -5.6, 4, 4, 5.5, 1.5, '#5d7d70');
    rrect(ctx, 1.6, 4, 4, 5.5, 1.5, '#5d7d70');
    circle(ctx, -7, 0, 2.8, '#6f9284');
    ellipse(ctx, 0, 0, 8, 7.2, '#7fa093');
    ellipse(ctx, 1.2, 2, 5, 4.2, '#a3bfb2', null);
    poly(ctx, [-7.5, 3.5, 7.5, 3.5, 6, 7, 0, 5.4, -6, 7], '#6b4a2b');
    circle(ctx, 3.4, -7.4, 4.2, '#7fa093');
    ellipse(ctx, 7.4, -6.4, 2.2, 1.5, '#8fb0a3');
    circle(ctx, 3.6, -8.4, 0.8, OUT, null);
    circle(ctx, 5.6, -8.4, 0.75, OUT, null);
    line(ctx, 2, -10, 6.5, -9.8, '#3c5248', 0.8, false);
    poly(ctx, [3.8, -4.6, 4.4, -6.4, 5, -4.6], '#fffbe8', null);
    poly(ctx, [6, -4.6, 6.5, -6.2, 7, -4.6], '#fffbe8', null);
    poly(ctx, [0.5, -11, 2, -14, 3.6, -11.2, 5.4, -13.4, 5.8, -10.6], '#3c4a3a', null);
    // Club
    poly(ctx, [6, 5, 8, 5.4, 13.6, -11, 9.6, -13], '#8a5a32');
    for (const [x, y] of [[9.6, -12.6], [12.6, -11.8], [11, -8], [13.6, -8.6]]) {
      poly(ctx, [x - 0.9, y, x, y - 2.2, x + 0.9, y], '#c9ced3', null);
    }
    circle(ctx, 7, 3, 2.8, '#7fa093');
  },

  ogre(ctx) {
    poly(ctx, [-6, -6, 6, -6, 9, 9, -10, 9], '#9b2335');
    rrect(ctx, -5.8, 4.5, 4.2, 5, 1.5, '#7a5236');
    rrect(ctx, 1.6, 4.5, 4.2, 5, 1.5, '#7a5236');
    ellipse(ctx, 0, 0, 8.4, 7.6, '#c98d5b');
    ellipse(ctx, 1, 2.2, 5.4, 4.4, '#dba274', null);
    rrect(ctx, -8.2, 2.6, 16.4, 2.4, 0.8, '#3a2716');
    circle(ctx, 1, 3.8, 1.7, '#ece6d2');
    for (const sx of [-6, 5.6]) {
      ellipse(ctx, sx, -4.6, 3.6, 2.6, '#5d6670');
      poly(ctx, [sx - 1, -6.6, sx, -9.2, sx + 1, -6.6], '#c9ced3', null);
    }
    circle(ctx, 1.4, -8.6, 4.6, '#c98d5b');
    circle(ctx, 2.6, -9, 0.85, '#ff3b2a', null);
    circle(ctx, 4.8, -9, 0.8, '#ff3b2a', null);
    line(ctx, 1.4, -10.2, 5.8, -9.6, '#5a3a22', 0.9, false);
    poly(ctx, [2.2, -5.4, 2.7, -7, 3.2, -5.4], '#fffbe8', null);
    poly(ctx, [4.6, -5.4, 5.1, -6.9, 5.6, -5.4], '#fffbe8', null);
    ctx.beginPath(); ctx.arc(1.4, -10, 4.9, Math.PI, 0); ctx.closePath();
    ctx.fillStyle = '#6c7680'; ctx.fill(); ctx.lineWidth = LW; ctx.strokeStyle = OUT; ctx.stroke();
    poly(ctx, [-1.6, -11.6, 0.2, -13.6, 1.4, -11.8, 2.6, -13.6, 4.2, -11.6], '#ffd34d', null);
    ctx.beginPath(); ctx.moveTo(-3, -11); ctx.quadraticCurveTo(-7, -12, -6.4, -17);
    ctx.quadraticCurveTo(-5, -13.4, -2.6, -12.8); ctx.closePath();
    ctx.fillStyle = '#efe6d0'; ctx.fill(); ctx.lineWidth = LW; ctx.strokeStyle = OUT; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(5.8, -11); ctx.quadraticCurveTo(9.8, -12, 9.2, -17);
    ctx.quadraticCurveTo(7.8, -13.4, 5.4, -12.8); ctx.closePath();
    ctx.fill(); ctx.stroke();
    // Mace
    line(ctx, 6.5, 6, 10, -8, '#6b4423', 1.6);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const x = 10.6 + Math.cos(a) * 3.6, y = -10.6 + Math.sin(a) * 3.6;
      poly(ctx, [x + Math.cos(a + 1.6) * 0.9, y + Math.sin(a + 1.6) * 0.9,
        10.6 + Math.cos(a) * 5.4, -10.6 + Math.sin(a) * 5.4,
        x + Math.cos(a - 1.6) * 0.9, y + Math.sin(a - 1.6) * 0.9], '#c9ced3', null);
    }
    circle(ctx, 10.6, -10.6, 3.6, '#5d6670');
    circle(ctx, 9.6, -11.6, 1, '#8f99a3', null);
    circle(ctx, 7.4, 2.6, 2.8, '#c98d5b');
  },
};

// Rough nominal extents for cache canvases (half-size in nominal units).
const EXTENT = { wolf: 20, ogre: 19, troll: 17, mage: 23, knight: 19, spearman: 22, default: 17 };

const NOMINAL = 10;
// Characters are drawn larger than their collision radius so they read well on a phone.
export const VISUAL = 1.45;

function sizeOf(type) {
  return (UNITS[type] || ENEMIES[type]).radius;
}

export function paintSprite(ctx, type, level = 1) {
  const k = (sizeOf(type) / NOMINAL) * VISUAL;
  ctx.save();
  ctx.scale(k, k);
  LW = 1.15 / Math.sqrt(k);
  ctx.lineJoin = 'round';
  PAINT[type](ctx, level);
  ctx.restore();
}

// Bitmap cache: key -> { canvas, w, h } where w/h are in world units.
export class SpriteCache {
  constructor() { this.map = new Map(); this.pxPerUnit = 1; }

  setScale(pxPerUnit) {
    if (Math.abs(pxPerUnit - this.pxPerUnit) > 1e-3) {
      this.pxPerUnit = pxPerUnit;
      this.map.clear();
    }
  }

  get(type, level = 1, flash = false) {
    const key = type + level + (flash ? 'f' : '');
    let s = this.map.get(key);
    if (s) return s;
    const k = (sizeOf(type) / NOMINAL) * VISUAL;
    const half = (EXTENT[type] || EXTENT.default) * k;
    const px = Math.ceil(half * 2 * this.pxPerUnit);
    const c = makeCanvas(px, px);
    const g = c.getContext('2d');
    g.scale(px / (half * 2), px / (half * 2));
    g.translate(half, half);
    paintSprite(g, type, level);
    if (flash) {
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = '#ffffff';
      g.fillRect(-half, -half, half * 2, half * 2);
    }
    s = { canvas: c, w: half * 2, h: half * 2 };
    this.map.set(key, s);
    return s;
  }
}

export function makeCanvas(w, h) {
  if (typeof document === 'undefined') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

// Dragon: drawn live (top-down) because its wings flap.
export function drawDragon(ctx, x, y, angle, t, r, flash) {
  const k = (r / 20) * VISUAL;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(k, k);
  LW = 1.3;
  ctx.lineJoin = 'round';
  const flap = 0.55 + 0.45 * Math.sin(t * 7);
  const body = flash ? '#ff9a8a' : '#c0392b';
  const wing = flash ? '#e0675a' : '#8e2420';
  // Tail
  ctx.beginPath();
  ctx.moveTo(-8, -3); ctx.quadraticCurveTo(-24, Math.sin(t * 3) * 6, -34, Math.sin(t * 3 + 1) * 8);
  ctx.lineTo(-30, Math.sin(t * 3 + 1) * 8 + 4);
  ctx.quadraticCurveTo(-22, 4 + Math.sin(t * 3) * 6, -8, 3);
  ctx.closePath();
  ctx.fillStyle = body; ctx.fill(); ctx.lineWidth = LW; ctx.strokeStyle = OUT; ctx.stroke();
  poly(ctx, [-34, Math.sin(t * 3 + 1) * 8 - 3, -40, Math.sin(t * 3 + 1) * 8 + 2, -33, Math.sin(t * 3 + 1) * 8 + 6], '#f39c12');
  // Wings
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(1, side * flap);
    ctx.beginPath();
    ctx.moveTo(4, -4);
    ctx.quadraticCurveTo(8, -26, 0, -34);
    ctx.quadraticCurveTo(-4, -26, -8, -27);
    ctx.quadraticCurveTo(-10, -18, -16, -19);
    ctx.quadraticCurveTo(-12, -10, -8, -4);
    ctx.closePath();
    ctx.fillStyle = wing; ctx.fill(); ctx.lineWidth = LW; ctx.strokeStyle = OUT; ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(2, -5); ctx.lineTo(0, -32);
    ctx.moveTo(0, -6); ctx.lineTo(-8, -26);
    ctx.moveTo(-3, -5); ctx.lineTo(-15, -18);
    ctx.strokeStyle = '#5e1512'; ctx.lineWidth = 0.9; ctx.stroke();
    ctx.restore();
  }
  // Body
  ellipse(ctx, -1, 0, 12, 6.5, body);
  ellipse(ctx, 0, 0, 8, 3, '#e8743b', null);
  for (let i = -6; i <= 6; i += 4) poly(ctx, [i - 1.6, -1, i, -3.6, i + 1.6, -1], '#f5b041', null);
  // Neck + head
  ellipse(ctx, 12, 0, 5, 3.4, body);
  ellipse(ctx, 18, 0, 5.4, 4.2, body);
  ellipse(ctx, 22.5, 0, 3, 2.6, '#d4553f');
  poly(ctx, [15, -3, 11, -7.5, 16.5, -3.8], '#f1e2b8');
  poly(ctx, [15, 3, 11, 7.5, 16.5, 3.8], '#f1e2b8');
  circle(ctx, 19, -2.2, 1, '#ffe14d', null);
  circle(ctx, 19, 2.2, 1, '#ffe14d', null);
  ctx.restore();
}
