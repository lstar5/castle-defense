// App icon artwork: a front view of the castle, drawn on a canvas.
// Used by tools/make-icons.mjs to generate the PNG icons.

const OUT = '#2a1d12';

function merlons(ctx, x0, x1, y, h, w, gap) {
  for (let x = x0; x + w <= x1 + 0.01; x += w + gap) {
    ctx.fillRect(x, y, w, h);
    ctx.strokeRect(x, y, w, h);
  }
}

function stone(ctx, x, y, w, h) {
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, '#c2bdb4');
  g.addColorStop(1, '#8a857e');
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.strokeStyle = 'rgba(40,36,32,0.35)';
  ctx.lineWidth = 0.45;
  let row = 0;
  for (let yy = y + 3.2; yy < y + h; yy += 3.2, row++) {
    ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x + w, yy); ctx.stroke();
    for (let xx = x + (row % 2 ? 2.5 : 0); xx < x + w; xx += 5) {
      ctx.beginPath(); ctx.moveTo(xx, yy); ctx.lineTo(xx, yy + 3.2); ctx.stroke();
    }
  }
  ctx.restore();
  ctx.strokeStyle = OUT; ctx.lineWidth = 1.2;
  ctx.strokeRect(x, y, w, h);
}

// Draws the icon into a size x size canvas. maskable: keep art inside the safe zone.
export function drawIcon(ctx, size, maskable = false) {
  ctx.save();
  ctx.scale(size / 100, size / 100);
  // Sky
  const sky = ctx.createLinearGradient(0, 0, 0, 100);
  sky.addColorStop(0, '#2b4f9e');
  sky.addColorStop(0.62, '#7fa7d9');
  sky.addColorStop(1, '#f3c27a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 100, 100);
  // Sun glow
  const sun = ctx.createRadialGradient(78, 70, 2, 78, 70, 40);
  sun.addColorStop(0, 'rgba(255,236,170,0.9)');
  sun.addColorStop(1, 'rgba(255,236,170,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, 100, 100);
  // Hills
  ctx.fillStyle = '#5f9e3c';
  ctx.beginPath(); ctx.ellipse(50, 112, 80, 32, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#4f8b32';
  ctx.beginPath(); ctx.ellipse(20, 104, 40, 18, 0, 0, Math.PI * 2); ctx.fill();

  const k = maskable ? 0.72 : 0.9;
  ctx.translate(50, maskable ? 56 : 55);
  ctx.scale(k, k);
  ctx.translate(-50, -50);

  ctx.lineJoin = 'round';
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 1.2;
  // Shadow
  ctx.fillStyle = 'rgba(20,30,10,0.35)';
  ctx.beginPath(); ctx.ellipse(50, 86, 42, 5, 0, 0, Math.PI * 2); ctx.fill();
  // Curtain wall
  stone(ctx, 16, 54, 68, 30);
  ctx.fillStyle = '#b5b0a7';
  merlons(ctx, 17, 83, 49.5, 4.5, 4.6, 3.4);
  // Side towers
  for (const x of [8, 76]) {
    stone(ctx, x, 42, 16, 43);
    ctx.fillStyle = '#c2bdb4';
    merlons(ctx, x - 1, x + 17, 37.5, 4.5, 4, 3);
    ctx.fillStyle = '#1f1a16';
    ctx.beginPath(); ctx.roundRect(x + 6.6, 52, 2.8, 7, 1.4); ctx.fill();
    // Banner
    ctx.fillStyle = '#b8282b';
    ctx.beginPath();
    ctx.moveTo(x + 3.5, 62); ctx.lineTo(x + 12.5, 62); ctx.lineTo(x + 12.5, 75);
    ctx.lineTo(x + 8, 72); ctx.lineTo(x + 3.5, 75); ctx.closePath();
    ctx.fill(); ctx.lineWidth = 0.8; ctx.stroke(); ctx.lineWidth = 1.2;
    ctx.fillStyle = '#f2c14e';
    ctx.beginPath(); ctx.arc(x + 8, 66.5, 1.8, 0, Math.PI * 2); ctx.fill();
  }
  // Keep (round tower)
  const kg = ctx.createLinearGradient(36, 0, 64, 0);
  kg.addColorStop(0, '#d2cdc4');
  kg.addColorStop(0.45, '#aaa59c');
  kg.addColorStop(1, '#7a756e');
  ctx.fillStyle = kg;
  ctx.beginPath(); ctx.rect(37, 28, 26, 30); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#1f1a16';
  ctx.beginPath(); ctx.roundRect(48.4, 38, 3.2, 8, 1.6); ctx.fill();
  // Conical roof
  const rg = ctx.createLinearGradient(34, 0, 66, 0);
  rg.addColorStop(0, '#5d8fe0');
  rg.addColorStop(0.5, '#2f5fb3');
  rg.addColorStop(1, '#1d3f80');
  ctx.fillStyle = rg;
  ctx.beginPath();
  ctx.moveTo(33, 30); ctx.quadraticCurveTo(50, 33.5, 67, 30); ctx.lineTo(50, 5); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 0.6;
  for (const k of [0.33, 0.62]) {
    ctx.beginPath();
    ctx.moveTo(50 - 17 * k, 5 + 25 * k);
    ctx.quadraticCurveTo(50, 5 + 28.5 * k, 50 + 17 * k, 5 + 25 * k);
    ctx.stroke();
  }
  ctx.strokeStyle = '#c0392b'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(33.5, 30.3); ctx.quadraticCurveTo(50, 33.8, 66.5, 30.3); ctx.stroke();
  ctx.strokeStyle = OUT; ctx.lineWidth = 1.2;
  // Flag
  ctx.beginPath(); ctx.moveTo(50, 6); ctx.lineTo(50, -1.5); ctx.stroke();
  ctx.fillStyle = '#d63a2f';
  ctx.beginPath();
  ctx.moveTo(50.4, -1); ctx.quadraticCurveTo(55, -3, 59, 0); ctx.quadraticCurveTo(55, 2.2, 60, 4.5);
  ctx.quadraticCurveTo(55, 3, 50.4, 4.4); ctx.closePath();
  ctx.fill(); ctx.lineWidth = 0.8; ctx.stroke(); ctx.lineWidth = 1.2;
  // Gate
  ctx.fillStyle = '#3b3128';
  ctx.beginPath();
  ctx.moveTo(41, 84); ctx.lineTo(41, 68); ctx.quadraticCurveTo(50, 57, 59, 68); ctx.lineTo(59, 84); ctx.closePath();
  ctx.fill();
  ctx.save(); ctx.clip();
  ctx.fillStyle = '#8b5a2b';
  ctx.fillRect(42, 60, 16, 24);
  ctx.strokeStyle = '#5a3a1c'; ctx.lineWidth = 0.7;
  for (let x = 44.5; x < 58; x += 2.7) { ctx.beginPath(); ctx.moveTo(x, 60); ctx.lineTo(x, 84); ctx.stroke(); }
  ctx.strokeStyle = '#26262c'; ctx.lineWidth = 1.1;
  for (let x = 43; x < 58; x += 3.2) { ctx.beginPath(); ctx.moveTo(x, 58); ctx.lineTo(x, 76); ctx.stroke(); }
  for (const y of [66, 71]) { ctx.beginPath(); ctx.moveTo(41, y); ctx.lineTo(59, y); ctx.stroke(); }
  ctx.restore();
  ctx.strokeStyle = OUT; ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(41, 84); ctx.lineTo(41, 68); ctx.quadraticCurveTo(50, 57, 59, 68); ctx.lineTo(59, 84);
  ctx.stroke();
  ctx.restore();
}
