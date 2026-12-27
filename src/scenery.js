// Static background art: grass, road, trees, rocks and the castle.
// Painted once per resize into an offscreen canvas.
import { WORLD } from './config.js';
import { PATH_POINTS, ROAD_WIDTH, CASTLE, SCENERY } from './map.js';
import { makeRng } from './rng.js';

const OUT = '#2a1d12';

function strokePath(ctx, pts, width, color, alpha = 1) {
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function offsetPath(pts, off) {
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    let tx = b[0] - a[0], ty = b[1] - a[1];
    const l = Math.hypot(tx, ty) || 1;
    tx /= l; ty /= l;
    out.push([pts[i][0] - ty * off, pts[i][1] + tx * off]);
  }
  return out;
}

function grass(ctx, x0, y0, x1, y1) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, '#5f9e3c');
  g.addColorStop(0.6, '#5a9838');
  g.addColorStop(1, '#4f8b32');
  ctx.fillStyle = g;
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  const rng = makeRng(77);
  const w = x1 - x0, h = y1 - y0;
  // Soft patches of lighter and darker grass.
  for (let i = 0; i < 140; i++) {
    const x = x0 + rng() * w, y = y0 + rng() * h, r = 10 + rng() * 34;
    ctx.globalAlpha = 0.16 + rng() * 0.16;
    ctx.fillStyle = rng() < 0.5 ? '#74b04c' : '#467d2d';
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * (0.5 + rng() * 0.4), rng() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Grass blades.
  const cols = ['#3f7a2a', '#6fb04b', '#4b8a33', '#80c25a', '#3b7027'];
  ctx.lineCap = 'round';
  ctx.lineWidth = 0.7;
  for (let i = 0; i < 2200; i++) {
    const x = x0 + rng() * w, y = y0 + rng() * h;
    ctx.strokeStyle = cols[(rng() * cols.length) | 0];
    const a = -Math.PI / 2 + (rng() - 0.5) * 0.9, l = 1.6 + rng() * 2.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    ctx.stroke();
  }
}

function road(ctx) {
  const pts = PATH_POINTS;
  strokePath(ctx, offsetPath(pts, 3), ROAD_WIDTH + 8, 'rgba(40,30,10,0.25)');
  strokePath(ctx, pts, ROAD_WIDTH + 5, '#7d5f37');
  strokePath(ctx, pts, ROAD_WIDTH, '#c09862');
  strokePath(ctx, pts, ROAD_WIDTH - 12, '#d0ab73', 0.55);
  // Plaza in front of the gate.
  ctx.fillStyle = '#7d5f37';
  ctx.beginPath(); ctx.ellipse(160, 606, 44, 19, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#c09862';
  ctx.beginPath(); ctx.ellipse(160, 606, 41, 16.5, 0, 0, Math.PI * 2); ctx.fill();
  // Wheel ruts.
  strokePath(ctx, offsetPath(pts, 6.5), 1.6, '#9c7646', 0.55);
  strokePath(ctx, offsetPath(pts, -6.5), 1.6, '#9c7646', 0.55);
  // Pebbles and footprints.
  const rng = makeRng(99);
  for (let i = 0; i < 320; i++) {
    const p = pts[(rng() * pts.length) | 0];
    const off = (rng() - 0.5) * (ROAD_WIDTH - 4);
    const a = rng() * 6.28;
    const x = p[0] + Math.cos(a) * off, y = p[1] + Math.sin(a) * off;
    ctx.fillStyle = rng() < 0.5 ? '#9a7a4c' : '#e0c592';
    ctx.globalAlpha = 0.7;
    ctx.beginPath();
    ctx.ellipse(x, y, 0.8 + rng() * 1.3, 0.6 + rng() * 0.9, a, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Grass creeping onto the road edges.
  ctx.lineWidth = 0.8;
  for (let i = 0; i < 420; i++) {
    const i2 = (rng() * pts.length) | 0;
    const side = rng() < 0.5 ? -1 : 1;
    const seg = [pts[Math.max(0, i2 - 1)], pts[i2], pts[Math.min(pts.length - 1, i2 + 1)]];
    const n = offsetPath(seg, side * (ROAD_WIDTH / 2 + 1))[1];
    ctx.strokeStyle = rng() < 0.5 ? '#4b8a33' : '#6fb04b';
    ctx.beginPath();
    ctx.moveTo(n[0], n[1]);
    ctx.lineTo(n[0] + (rng() - 0.5) * 3, n[1] - 1.5 - rng() * 2);
    ctx.stroke();
  }
}

function decor(ctx) {
  for (const d of SCENERY.decor) {
    if (d.kind === 'tuft') {
      ctx.strokeStyle = d.c < 0.5 ? '#3d7428' : '#71b34c';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      for (const a of [-0.5, 0, 0.5]) {
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x + Math.sin(a) * 4 * d.s, d.y - Math.cos(a) * 4.5 * d.s);
      }
      ctx.stroke();
    } else {
      const col = ['#fff7e0', '#ffd84d', '#ff8fb1', '#b9a7ff'][(d.c * 4) | 0];
      ctx.fillStyle = col;
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(d.x + Math.cos(a) * 1.3 * d.s, d.y + Math.sin(a) * 1.3 * d.s, 0.9 * d.s, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#e8a317';
      ctx.beginPath(); ctx.arc(d.x, d.y, 0.7 * d.s, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function rock(ctx, r) {
  const rng = makeRng(Math.floor(r.x * 31 + r.y * 7));
  const pts = [];
  for (let i = 0; i < 7; i++) {
    const a = r.rot + (i / 7) * Math.PI * 2;
    const rr = r.r * (0.75 + rng() * 0.35);
    pts.push([r.x + Math.cos(a) * rr, r.y + Math.sin(a) * rr * 0.8]);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(r.x + 2, r.y + 2.5, r.r * 1.05, r.r * 0.75, 0, 0, Math.PI * 2);
  ctx.fill();
  const g = ctx.createLinearGradient(r.x - r.r, r.y - r.r, r.x + r.r, r.y + r.r);
  g.addColorStop(0, '#b4b8bc');
  g.addColorStop(1, '#6b7177');
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fillStyle = g; ctx.fill();
  ctx.lineWidth = 0.9; ctx.strokeStyle = '#3c4044'; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.ellipse(r.x - r.r * 0.3, r.y - r.r * 0.3, r.r * 0.35, r.r * 0.2, -0.5, 0, Math.PI * 2);
  ctx.fill();
}

export function tree(ctx, t) {
  const { x, y, r } = t;
  ctx.fillStyle = 'rgba(10,30,5,0.3)';
  ctx.beginPath();
  ctx.ellipse(x + r * 0.35, y + r * 0.45, r * 1.0, r * 0.8, 0, 0, Math.PI * 2);
  ctx.fill();
  if (t.kind === 'pine') {
    const layers = [[1, '#1d5233'], [0.72, '#2a6d43'], [0.45, '#3b8a55']];
    for (const [k, col] of layers) {
      ctx.beginPath();
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const rr = r * k * (i % 2 ? 0.7 : 1);
        ctx.lineTo(x + Math.cos(a) * rr - (1 - k) * 2, y + Math.sin(a) * rr - (1 - k) * 2);
      }
      ctx.closePath();
      ctx.fillStyle = col; ctx.fill();
      ctx.lineWidth = 0.8; ctx.strokeStyle = '#123821'; ctx.stroke();
    }
    return;
  }
  const rng = makeRng(Math.floor(x * 13 + y * 17));
  const hueShift = t.hue < 0.33 ? 0 : t.hue < 0.66 ? 1 : 2;
  const dark = ['#2d6a2a', '#38702a', '#2b6136'][hueShift];
  const mid = ['#3f8a35', '#4f9132', '#3a7d45'][hueShift];
  const light = ['#62ad4a', '#78b847', '#58a462'][hueShift];
  const blobs = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + rng();
    blobs.push([x + Math.cos(a) * r * 0.42, y + Math.sin(a) * r * 0.42, r * (0.5 + rng() * 0.15)]);
  }
  blobs.push([x, y, r * 0.6]);
  ctx.fillStyle = dark;
  ctx.strokeStyle = '#1c3f17';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  for (const [bx, by, br] of blobs) { ctx.moveTo(bx + br, by); ctx.arc(bx, by, br, 0, Math.PI * 2); }
  ctx.stroke();
  ctx.fill();
  ctx.fillStyle = mid;
  for (const [bx, by, br] of blobs) {
    ctx.beginPath(); ctx.arc(bx - br * 0.15, by - br * 0.18, br * 0.78, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = light;
  for (const [bx, by, br] of blobs.slice(0, 4)) {
    ctx.beginPath(); ctx.arc(bx - br * 0.3, by - br * 0.35, br * 0.4, 0, Math.PI * 2); ctx.fill();
  }
  if (rng() < 0.4) {
    ctx.fillStyle = '#d8402f';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.arc(x + (rng() - 0.5) * r, y + (rng() - 0.5) * r, 1.1, 0, Math.PI * 2); ctx.fill();
    }
  }
}

// ---------- Castle ----------

function stoneTexture(ctx, x, y, w, h, rowH = 4, brickW = 7) {
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.strokeStyle = 'rgba(40,36,32,0.35)';
  ctx.lineWidth = 0.5;
  let row = 0;
  for (let yy = y; yy < y + h; yy += rowH, row++) {
    ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x + w, yy); ctx.stroke();
    for (let xx = x + (row % 2 ? brickW / 2 : 0); xx < x + w; xx += brickW) {
      ctx.beginPath(); ctx.moveTo(xx, yy); ctx.lineTo(xx, yy + rowH); ctx.stroke();
    }
  }
  ctx.restore();
}

function wallSegment(ctx, x, y, w, h, outerSide) {
  // Stone body
  const g = ctx.createLinearGradient(x, y, x + (h > w ? w : 0), y + (h > w ? 0 : h));
  g.addColorStop(0, '#a29d95');
  g.addColorStop(1, '#8a857e');
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  stoneTexture(ctx, x, y, w, h);
  // Walkway on the inner half
  ctx.fillStyle = 'rgba(70,60,50,0.18)';
  const ww = 5;
  if (outerSide === 'n') ctx.fillRect(x, y + h - ww, w, ww);
  if (outerSide === 's') ctx.fillRect(x, y, w, ww);
  if (outerSide === 'w') ctx.fillRect(x + w - ww, y, ww, h);
  if (outerSide === 'e') ctx.fillRect(x, y, ww, h);
  ctx.strokeStyle = OUT; ctx.lineWidth = 1;
  ctx.strokeRect(x, y, w, h);
  // Merlons along the outer edge
  const m = 4.4, gap = 8.5;
  ctx.fillStyle = '#b8b3aa';
  ctx.strokeStyle = '#3f3a34';
  ctx.lineWidth = 0.7;
  if (outerSide === 'n' || outerSide === 's') {
    const yy = outerSide === 'n' ? y + 0.6 : y + h - m - 0.6;
    for (let xx = x + 2; xx + m < x + w - 1; xx += gap) {
      ctx.fillRect(xx, yy, m, m); ctx.strokeRect(xx, yy, m, m);
      ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(xx, yy + m, m, 1.1); ctx.fillStyle = '#b8b3aa';
    }
  } else {
    const xx = outerSide === 'w' ? x + 0.6 : x + w - m - 0.6;
    for (let yy = y + 2; yy + m < y + h - 1; yy += gap) {
      ctx.fillRect(xx, yy, m, m); ctx.strokeRect(xx, yy, m, m);
      ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(xx, yy + m, m, 1.1); ctx.fillStyle = '#b8b3aa';
    }
  }
}

function roundTower(ctx, x, y, r, roof) {
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(x + 4, y + 6, r * 1.02, r * 0.98, 0, 0, Math.PI * 2); ctx.fill();
  const g = ctx.createRadialGradient(x - r * 0.4, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, '#b9b4ab');
  g.addColorStop(1, '#827d76');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = 1.1; ctx.strokeStyle = OUT; ctx.stroke();
  // Merlons around the rim
  const n = Math.round(r * 0.75);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    ctx.save();
    ctx.translate(x + Math.cos(a) * (r - 2.6), y + Math.sin(a) * (r - 2.6));
    ctx.rotate(a);
    ctx.fillStyle = '#c4bfb6'; ctx.fillRect(-2, -2.2, 4, 4.4);
    ctx.strokeStyle = '#3f3a34'; ctx.lineWidth = 0.6; ctx.strokeRect(-2, -2.2, 4, 4.4);
    ctx.restore();
  }
  if (roof) {
    cone(ctx, x, y, r - 4.5, roof);
  } else {
    // Open top with a wooden floor
    ctx.fillStyle = '#8b6a45';
    ctx.beginPath(); ctx.arc(x, y, r - 6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#5e4429'; ctx.lineWidth = 0.6;
    ctx.save(); ctx.beginPath(); ctx.arc(x, y, r - 6, 0, Math.PI * 2); ctx.clip();
    for (let xx = x - r; xx < x + r; xx += 3.2) { ctx.beginPath(); ctx.moveTo(xx, y - r); ctx.lineTo(xx, y + r); ctx.stroke(); }
    ctx.restore();
    ctx.beginPath(); ctx.arc(x, y, r - 6, 0, Math.PI * 2);
    ctx.lineWidth = 1; ctx.strokeStyle = '#4a3a2a'; ctx.stroke();
    // A little hatch
    ctx.fillStyle = '#4a3420'; ctx.fillRect(x - 2.5, y + 1, 5, 4);
  }
}

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v) => Math.max(0, Math.min(255, Math.round(f >= 1 ? v + (255 - v) * (f - 1) : v * f)));
  return `rgb(${ch(n >> 16)},${ch((n >> 8) & 255)},${ch(n & 255)})`;
}

function cone(ctx, x, y, r, colors) {
  const [c1, c2, trim] = colors;
  const segs = 18;
  const ax = x - r * 0.06, ay = y - r * (r > 20 ? 0.22 : 0.34); // apex nudged north for depth
  const light = -2.3; // light from the top-left
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2, a1 = ((i + 1) / segs) * Math.PI * 2;
    const mid = (a0 + a1) / 2;
    const f = 0.72 + 0.42 * (0.5 + 0.5 * Math.cos(mid - light));
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(x + Math.cos(a0) * r, y + Math.sin(a0) * r);
    ctx.arc(x, y, r, a0, a1);
    ctx.closePath();
    ctx.fillStyle = shade(i % 2 ? c1 : c2, f);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.12)';
    ctx.lineWidth = 0.4;
    ctx.stroke();
  }
  if (r > 20) {
    ctx.strokeStyle = 'rgba(0,0,0,0.13)';
    ctx.lineWidth = 0.6;
    for (const k of [0.45, 0.72]) {
      ctx.beginPath();
      ctx.ellipse(ax + (x - ax) * k, ay + (y - ay) * k, r * k, r * k, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  if (r > 20) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.lineWidth = 2.4; ctx.strokeStyle = trim; ctx.stroke();
  }
  ctx.lineWidth = 0.9; ctx.strokeStyle = OUT;
  ctx.beginPath(); ctx.arc(x, y, r + 1.1, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#f2c14e';
  ctx.beginPath(); ctx.arc(ax, ay, Math.max(1.4, r * 0.08), 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = 0.6; ctx.strokeStyle = OUT; ctx.stroke();
}

function house(ctx, x, y, w, h, roofA, roofB, vertical) {
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fillRect(x + 2.5, y + 3, w, h);
  ctx.fillStyle = roofA;
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 0.9;
  if (vertical) {
    ctx.fillRect(x, y, w / 2, h);
    ctx.fillStyle = roofB; ctx.fillRect(x + w / 2, y, w / 2, h);
  } else {
    ctx.fillRect(x, y, w, h / 2);
    ctx.fillStyle = roofB; ctx.fillRect(x, y + h / 2, w, h / 2);
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.22)';
  ctx.lineWidth = 0.5;
  if (vertical) for (let yy = y + 3; yy < y + h; yy += 3) { ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x + w, yy); ctx.stroke(); }
  else for (let xx = x + 3; xx < x + w; xx += 3) { ctx.beginPath(); ctx.moveTo(xx, y); ctx.lineTo(xx, y + h); ctx.stroke(); }
  ctx.strokeStyle = OUT; ctx.lineWidth = 0.9;
  ctx.strokeRect(x, y, w, h);
  ctx.beginPath();
  if (vertical) { ctx.moveTo(x + w / 2, y); ctx.lineTo(x + w / 2, y + h); }
  else { ctx.moveTo(x, y + h / 2); ctx.lineTo(x + w, y + h / 2); }
  ctx.lineWidth = 1.2; ctx.stroke();
  // Chimney
  ctx.fillStyle = '#7a6a5a';
  const cx = vertical ? x + w * 0.7 : x + w * 0.22, cy = vertical ? y + h * 0.25 : y + h * 0.62;
  ctx.fillRect(cx, cy, 3, 3); ctx.lineWidth = 0.6; ctx.strokeRect(cx, cy, 3, 3);
}

function courtyard(ctx) {
  const c = CASTLE;
  const ix = c.x + c.wall, iy = c.y + c.wall, iw = c.w - c.wall * 2, ih = c.h - c.wall * 2;
  ctx.fillStyle = '#b6a585';
  ctx.fillRect(ix, iy, iw, ih);
  // Cobbles
  const rng = makeRng(5);
  for (let y = iy; y < iy + ih; y += 4.2) {
    for (let x = ix + ((y / 4.2) % 2 ? 2.5 : 0); x < ix + iw; x += 5.2) {
      const v = rng();
      ctx.fillStyle = v < 0.33 ? '#a8977a' : v < 0.66 ? '#bfb093' : '#b0a084';
      ctx.beginPath(); ctx.roundRect(x + 0.4, y + 0.4, 4.4, 3.4, 1.2); ctx.fill();
    }
  }
  // Inner shadow along the walls
  const sh = ctx.createLinearGradient(0, iy, 0, iy + 10);
  sh.addColorStop(0, 'rgba(0,0,0,0.3)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sh; ctx.fillRect(ix, iy, iw, 10);
  const sh2 = ctx.createLinearGradient(ix, 0, ix + 8, 0);
  sh2.addColorStop(0, 'rgba(0,0,0,0.25)'); sh2.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sh2; ctx.fillRect(ix, iy, 8, ih);
  // Flagstone path from gate to keep
  ctx.fillStyle = '#cdbf9f';
  ctx.fillRect(150, iy - 2, 20, 40);
  ctx.strokeStyle = 'rgba(90,75,55,0.5)'; ctx.lineWidth = 0.5;
  for (let y = iy; y < iy + 38; y += 5) { ctx.beginPath(); ctx.moveTo(150, y); ctx.lineTo(170, y); ctx.stroke(); }
  // Buildings
  house(ctx, 42, 640, 44, 24, '#a8472f', '#8c3a26', false);
  house(ctx, 42, 714, 30, 48, '#a3824f', '#8a6c3f', true);
  house(ctx, 234, 640, 44, 24, '#566a80', '#46586b', false);
  house(ctx, 250, 712, 28, 50, '#a8472f', '#8c3a26', true);
  // Well
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.arc(103, 703, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#9d988f'; ctx.beginPath(); ctx.arc(101, 701, 7.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = OUT; ctx.lineWidth = 0.9; ctx.stroke();
  ctx.fillStyle = '#2b5d8a'; ctx.beginPath(); ctx.arc(101, 701, 4.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.beginPath(); ctx.arc(99.5, 699.5, 1.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#6b4423'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(93, 701); ctx.lineTo(109, 701); ctx.stroke();
  // Hay bales
  for (const [x, y] of [[216, 690], [224, 697], [212, 699]]) {
    ctx.fillStyle = '#e0b84f'; ctx.beginPath(); ctx.ellipse(x, y, 5, 4, 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#8c6a1f'; ctx.lineWidth = 0.7; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - 3, y - 1); ctx.lineTo(x + 3, y + 1); ctx.stroke();
  }
  // Barrels and crates
  for (const [x, y] of [[92, 762], [99, 766], [92, 770], [214, 764]]) {
    ctx.fillStyle = '#8b5a2b'; ctx.beginPath(); ctx.arc(x, y, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = OUT; ctx.lineWidth = 0.7; ctx.stroke();
    ctx.strokeStyle = '#4a4a50'; ctx.beginPath(); ctx.arc(x, y, 2.2, 0, Math.PI * 2); ctx.stroke();
  }
  for (const [x, y] of [[222, 760], [228, 766]]) {
    ctx.fillStyle = '#a7773f'; ctx.fillRect(x, y, 6, 6);
    ctx.strokeStyle = OUT; ctx.lineWidth = 0.7; ctx.strokeRect(x, y, 6, 6);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 6, y + 6); ctx.stroke();
  }
  // Market stall with a striped awning
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(120, 755, 26, 14);
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i % 2 ? '#f4efe4' : '#c0392b';
    ctx.fillRect(117 + i * 4.3, 752, 4.3, 14);
  }
  ctx.strokeStyle = OUT; ctx.lineWidth = 0.8; ctx.strokeRect(117, 752, 25.8, 14);
  tree(ctx, { x: 196, y: 760, r: 9, hue: 0.1, kind: 'oak' });
}

function gate(ctx) {
  const gx = CASTLE.gate.x - CASTLE.gate.w / 2, gw = CASTLE.gate.w;
  const y0 = CASTLE.y - 6, y1 = CASTLE.y + CASTLE.wall;
  // Passage
  ctx.fillStyle = '#3b3128';
  ctx.fillRect(gx, y0, gw, y1 - y0);
  // Arched wooden doors
  const dx = gx + 2, dw = gw - 4, dy = y0 + 1, dh = y1 - y0 - 2;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(dx, dy + dh);
  ctx.lineTo(dx, dy + 7);
  ctx.quadraticCurveTo(dx + dw / 2, dy - 6, dx + dw, dy + 7);
  ctx.lineTo(dx + dw, dy + dh);
  ctx.closePath();
  ctx.fillStyle = '#8b5a2b';
  ctx.fill();
  ctx.clip();
  ctx.strokeStyle = '#5a3a1c'; ctx.lineWidth = 0.8;
  for (let x = dx + 3.4; x < dx + dw; x += 3.4) { ctx.beginPath(); ctx.moveTo(x, dy - 6); ctx.lineTo(x, dy + dh); ctx.stroke(); }
  ctx.strokeStyle = '#3d3d44'; ctx.lineWidth = 1.6;
  for (const yy of [dy + 8, dy + dh - 5]) { ctx.beginPath(); ctx.moveTo(dx, yy); ctx.lineTo(dx + dw, yy); ctx.stroke(); }
  ctx.strokeStyle = '#1d1d22'; ctx.lineWidth = 0.9;
  ctx.beginPath(); ctx.moveTo(dx + dw / 2, dy - 6); ctx.lineTo(dx + dw / 2, dy + dh); ctx.stroke();
  // Portcullis grid
  ctx.strokeStyle = '#2b2b31'; ctx.lineWidth = 1.3;
  for (let x = dx + 2.6; x < dx + dw; x += 4.2) { ctx.beginPath(); ctx.moveTo(x, dy - 6); ctx.lineTo(x, dy + dh * 0.62); ctx.stroke(); }
  for (const yy of [dy + 3, dy + 9, dy + 14]) { ctx.beginPath(); ctx.moveTo(dx, yy); ctx.lineTo(dx + dw, yy); ctx.stroke(); }
  ctx.fillStyle = '#2b2b31';
  for (let x = dx + 2.6; x < dx + dw; x += 4.2) {
    ctx.beginPath(); ctx.moveTo(x - 1.2, dy + dh * 0.62); ctx.lineTo(x, dy + dh * 0.62 + 2.6); ctx.lineTo(x + 1.2, dy + dh * 0.62); ctx.fill();
  }
  ctx.restore();
  // Stone arch frame
  ctx.beginPath();
  ctx.moveTo(dx, dy + dh);
  ctx.lineTo(dx, dy + 7);
  ctx.quadraticCurveTo(dx + dw / 2, dy - 6, dx + dw, dy + 7);
  ctx.lineTo(dx + dw, dy + dh);
  ctx.lineWidth = 2.6; ctx.strokeStyle = '#a7a299'; ctx.stroke();
  ctx.lineWidth = 0.9; ctx.strokeStyle = OUT; ctx.stroke();
  ctx.fillStyle = '#c4bfb6';
  ctx.beginPath(); ctx.moveTo(dx + dw / 2 - 2.6, dy - 1.6); ctx.lineTo(dx + dw / 2 + 2.6, dy - 1.6);
  ctx.lineTo(dx + dw / 2 + 1.8, dy + 2.6); ctx.lineTo(dx + dw / 2 - 1.8, dy + 2.6); ctx.closePath();
  ctx.fill(); ctx.lineWidth = 0.7; ctx.stroke();
}

function banner(ctx, x, y) {
  // Hangs over the north wall's outer edge.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(x - 4 + 1.5, y - 13 + 1.5, 8, 15);
  ctx.beginPath();
  ctx.moveTo(x - 4.5, y + 2);
  ctx.lineTo(x - 4.5, y - 12);
  ctx.lineTo(x, y - 9);
  ctx.lineTo(x + 4.5, y - 12);
  ctx.lineTo(x + 4.5, y + 2);
  ctx.closePath();
  ctx.fillStyle = '#b8282b';
  ctx.fill();
  ctx.lineWidth = 0.8; ctx.strokeStyle = OUT; ctx.stroke();
  ctx.fillStyle = '#f2c14e';
  ctx.beginPath(); ctx.arc(x, y - 3.5, 2.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(x - 4.5, y + 0.4, 9, 1.4);
  ctx.fillStyle = '#6b4423'; ctx.fillRect(x - 5.5, y + 1.4, 11, 1.6);
}

function castle(ctx) {
  const c = CASTLE;
  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fillRect(c.x + 5, c.y + 7, c.w, c.h);
  courtyard(ctx);
  const gl = c.gate.x - c.gate.w / 2, gr = c.gate.x + c.gate.w / 2;
  wallSegment(ctx, c.x, c.y, gl - c.x, c.wall, 'n');
  wallSegment(ctx, gr, c.y, c.x + c.w - gr, c.wall, 'n');
  wallSegment(ctx, c.x, c.y + c.h - c.wall, c.w, c.wall, 's');
  wallSegment(ctx, c.x, c.y + c.wall, c.wall, c.h - c.wall * 2, 'w');
  wallSegment(ctx, c.x + c.w - c.wall, c.y + c.wall, c.wall, c.h - c.wall * 2, 'e');
  gate(ctx);
  for (const x of [62, 98, 222, 258]) banner(ctx, x, c.y + 1);
  for (const [x, y] of c.towers) roundTower(ctx, x, y, c.towerR, null);
  for (const [x, y] of c.gateTowers) roundTower(ctx, x, y, c.gateTowerR, ['#a8322b', '#c0413a', '#f2c14e']);
  const k = c.keep;
  roundTower(ctx, k.x, k.y, k.r, ['#2f5fb3', '#3c72cc', '#c0392b']);
}

// Top of the keep's conical roof (where the flag pole stands).
export function keepApex() {
  const k = CASTLE.keep, r = k.r - 4.5;
  return { x: k.x - r * 0.06, y: k.y - r * 0.22 };
}

// Animated flags are drawn every frame on top of the static background.
export function drawFlags(ctx, t) {
  const apex = keepApex();
  flag(ctx, apex.x, apex.y, 22, 13, '#c0392b', t, true);
  flag(ctx, CASTLE.towers[0][0], CASTLE.towers[0][1], 14, 8, '#2f5fb3', t + 1.3, false);
  flag(ctx, CASTLE.towers[1][0], CASTLE.towers[1][1], 14, 8, '#2f5fb3', t + 2.1, false);
}

function flag(ctx, x, y, pole, size, color, t, emblem) {
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - pole); ctx.stroke();
  ctx.strokeStyle = '#d9b25b'; ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - pole); ctx.stroke();
  const top = y - pole + 0.5, h = size * 0.62;
  ctx.beginPath();
  ctx.moveTo(x, top);
  const n = 6;
  for (let i = 1; i <= n; i++) {
    const u = i / n;
    ctx.lineTo(x + u * size, top + Math.sin(t * 6 - u * 4) * 1.6 * u);
  }
  for (let i = n; i >= 0; i--) {
    const u = i / n;
    ctx.lineTo(x + u * size, top + h + Math.sin(t * 6 - u * 4) * 1.6 * u - (i === n ? h * 0.2 : 0));
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 0.7; ctx.strokeStyle = OUT; ctx.stroke();
  if (emblem) {
    ctx.fillStyle = '#f2c14e';
    const ex = x + size * 0.45, ey = top + h / 2 + Math.sin(t * 6 - 1.8) * 0.8;
    ctx.beginPath();
    ctx.moveTo(ex - 2.6, ey + 1.6); ctx.lineTo(ex - 2.6, ey - 1.4); ctx.lineTo(ex - 1.3, ey);
    ctx.lineTo(ex, ey - 2); ctx.lineTo(ex + 1.3, ey); ctx.lineTo(ex + 2.6, ey - 1.4); ctx.lineTo(ex + 2.6, ey + 1.6);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#f2c14e';
  ctx.beginPath(); ctx.arc(x, y - pole, 1.1, 0, Math.PI * 2); ctx.fill();
}

// Paints the whole static background. `view` maps world -> device pixels.
export function paintBackground(ctx, view) {
  const { scale, ox, oy, dpr, cw, ch } = view;
  ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy);
  const x0 = -ox / scale - 2, y0 = -oy / scale - 2;
  const x1 = (cw - ox) / scale + 2, y1 = (ch - oy) / scale + 2;
  grass(ctx, Math.min(x0, -40), Math.min(y0, -40), Math.max(x1, WORLD.W + 40), Math.max(y1, WORLD.H + 40));
  road(ctx);
  decor(ctx);
  for (const r of SCENERY.rocks) rock(ctx, r);
  // Extra trees in any letterbox margin beyond the playfield.
  const rng = makeRng(31337);
  const extra = [];
  for (let i = 0; i < 60; i++) {
    const left = rng() < 0.5;
    const x = left ? x0 + rng() * Math.max(0, -x0) : WORLD.W + rng() * Math.max(0, x1 - WORLD.W);
    const y = y0 + rng() * (y1 - y0);
    if ((left && x0 < -4) || (!left && x1 > WORLD.W + 4)) {
      extra.push({ x: left ? Math.min(x, -6) : Math.max(x, WORLD.W + 6), y, r: 10 + rng() * 8, hue: rng(), kind: rng() < 0.3 ? 'pine' : 'oak' });
    }
  }
  castle(ctx);
  for (const t of [...SCENERY.trees, ...extra].sort((a, b) => a.y - b.y)) tree(ctx, t);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}
