// Map geometry: the winding road, the castle footprint and scenery.
// Pure math, shared by the game logic and the renderer.
import { WORLD } from './config.js';
import { makeRng } from './rng.js';

// Road control points from the top of the map down to the castle gate.
const WAYPOINTS = [
  [100, -40], [100, 25], [126, 92], [218, 132], [252, 202], [216, 270],
  [106, 298], [66, 366], [102, 436], [220, 468], [246, 530], [196, 572],
  [162, 592], [160, 604],
];

export const ROAD_WIDTH = 34;

export const CASTLE = {
  x: 22, y: 614, w: 276, h: 172, // outer wall box
  wall: 16,
  gate: { x: 160, y: 614, w: 34 },
  gateTowers: [[129, 616], [191, 616]],
  gateTowerR: 15,
  keep: { x: 160, y: 704, r: 40 },
  towers: [[28, 620], [292, 620], [28, 780], [292, 780]],
  towerR: 21,
  // Area where units cannot be placed.
  noBuild: { x0: 4, y0: 594, x1: 316, y1: 812 },
};

// Where enemies stand when they hit the gate.
export const GATE_POINT = { x: 160, y: 603 };

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  const f = (a, b, c, d) =>
    0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
  return [f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])];
}

function buildPath(spacing = 2) {
  // Dense spline samples.
  const dense = [];
  const P = WAYPOINTS;
  for (let i = 0; i < P.length - 1; i++) {
    const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
    for (let s = 0; s < 40; s++) dense.push(catmullRom(p0, p1, p2, p3, s / 40));
  }
  dense.push(P[P.length - 1]);
  // Resample at fixed arc-length spacing for O(1) lookup.
  const pts = [dense[0]];
  let carry = 0;
  for (let i = 1; i < dense.length; i++) {
    let [ax, ay] = dense[i - 1];
    const [bx, by] = dense[i];
    let seg = Math.hypot(bx - ax, by - ay);
    while (carry + seg >= spacing) {
      const need = spacing - carry;
      const k = need / seg;
      ax += (bx - ax) * k;
      ay += (by - ay) * k;
      pts.push([ax, ay]);
      seg -= need;
      carry = 0;
    }
    carry += seg;
  }
  pts.push(P[P.length - 1]);
  return { pts, spacing, length: (pts.length - 2) * spacing + carry };
}

const PATH = buildPath();
export const PATH_LENGTH = PATH.length;
export const PATH_POINTS = PATH.pts;

// Position and unit tangent at distance d along the road.
export function pathAt(d, out = {}) {
  const { pts, spacing } = PATH;
  const f = Math.max(0, Math.min(d, PATH.length)) / spacing;
  const i = Math.min(pts.length - 2, Math.floor(f));
  const k = Math.min(1, f - i);
  const a = pts[i], b = pts[i + 1];
  out.x = a[0] + (b[0] - a[0]) * k;
  out.y = a[1] + (b[1] - a[1]) * k;
  let tx = b[0] - a[0], ty = b[1] - a[1];
  const len = Math.hypot(tx, ty) || 1;
  out.tx = tx / len;
  out.ty = ty / len;
  return out;
}

// Shortest distance from a point to the road centreline (+ the path distance there).
export function nearestOnPath(x, y) {
  let best = Infinity, bestI = 0;
  const pts = PATH.pts;
  for (let i = 0; i < pts.length; i++) {
    const dx = pts[i][0] - x, dy = pts[i][1] - y;
    const d2 = dx * dx + dy * dy;
    if (d2 < best) { best = d2; bestI = i; }
  }
  return { dist: Math.sqrt(best), d: bestI * PATH.spacing };
}

export function inCastle(x, y, pad = 0) {
  const n = CASTLE.noBuild;
  return x > n.x0 - pad && x < n.x1 + pad && y > n.y0 - pad && y < n.y1 + pad;
}

// Deterministic scenery: trees and rocks (block placement), plus tufts/flowers (decor).
function buildScenery() {
  const rng = makeRng(424242);
  const trees = [];
  const rocks = [];
  const decor = [];
  const clear = (x, y, r) => {
    if (inCastle(x, y, r + 4)) return false;
    if (nearestOnPath(x, y).dist < ROAD_WIDTH / 2 + r + 6) return false;
    for (const t of trees) if (Math.hypot(t.x - x, t.y - y) < t.r + r + 2) return false;
    for (const t of rocks) if (Math.hypot(t.x - x, t.y - y) < t.r + r + 2) return false;
    return true;
  };
  // Trees hug the left and right edges and the very top.
  for (let i = 0; i < 400 && trees.length < 34; i++) {
    const side = rng();
    let x, y;
    if (side < 0.42) { x = 2 + rng() * 22; y = rng() * 590; }
    else if (side < 0.84) { x = WORLD.W - 2 - rng() * 22; y = rng() * 590; }
    else { x = rng() * WORLD.W; y = rng() * 22; }
    const r = 10 + rng() * 8;
    if (clear(x, y, r * 0.6)) trees.push({ x, y, r, hue: rng(), kind: rng() < 0.3 ? 'pine' : 'oak' });
  }
  for (let i = 0; i < 200 && rocks.length < 10; i++) {
    const x = 10 + rng() * (WORLD.W - 20), y = 20 + rng() * 560;
    const r = 4 + rng() * 5;
    const edge = x < 50 || x > WORLD.W - 50;
    if ((edge || rng() < 0.25) && clear(x, y, r)) rocks.push({ x, y, r, rot: rng() * 6.28 });
  }
  for (let i = 0; i < 160; i++) {
    const x = rng() * WORLD.W, y = rng() * 600;
    if (nearestOnPath(x, y).dist < ROAD_WIDTH / 2 + 3) continue;
    decor.push({ x, y, kind: rng() < 0.7 ? 'tuft' : 'flower', c: rng(), s: 0.7 + rng() * 0.6 });
  }
  trees.sort((a, b) => a.y - b.y);
  return { trees, rocks, decor };
}

export const SCENERY = buildScenery();

// True if a unit of radius r can stand at (x, y) as far as terrain goes.
export function terrainFree(x, y, r) {
  if (x < r || x > WORLD.W - r || y < r + 4 || y > WORLD.H - r) return false;
  if (inCastle(x, y, r)) return false;
  for (const t of SCENERY.trees) if (Math.hypot(t.x - x, t.y - y) < t.r * 0.7 + r) return false;
  for (const t of SCENERY.rocks) if (Math.hypot(t.x - x, t.y - y) < t.r + r) return false;
  return true;
}
