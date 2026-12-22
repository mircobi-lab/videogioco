// Grafica disegnata col canvas 2D nello stile dell'immagine di Riky e Leo:
// volumi morbidi con luce e ombra sfumate (come un render 3D), niente contorni
// d'inchiostro. Riky e Leo vengono dalle immagini in public/assets.
import { W, H } from '../config.js';

const TAU = Math.PI * 2;
const INK = '#2b1a12';

// Safari più vecchi (iPad con iOS 15) non hanno roundRect: lo aggiungiamo noi.
if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
    r = Math.min(typeof r === 'number' ? r : 0, w / 2, h / 2);
    this.moveTo(x + r, y);
    this.arcTo(x + w, y, x + w, y + h, r);
    this.arcTo(x + w, y + h, x, y + h, r);
    this.arcTo(x, y + h, x, y, r);
    this.arcTo(x, y, x + w, y, r);
    this.closePath();
  };
}

function canvasTex(scene, key, w, h, draw) {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, w, h);
  draw(tex.getContext(), w, h);
  tex.refresh();
}

// numeri pseudo-casuali ripetibili, così i livelli sono sempre uguali
function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function ellipse(c, x, y, rx, ry, fill, rot = 0) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, rot, 0, TAU);
  c.fillStyle = fill;
  c.fill();
}

// Volume morbido: la forma nel colore d'ombra, poi la luce (colore base) sfumata
// arriva da in alto a sinistra. La sfumatura usa shadowBlur, che funziona anche
// su Safari. Infine un riflesso morbido e un bordo appena più scuro.
const FAR = 4000;
function softFill(c, path, color, dx, dy, blur) {
  c.save();
  c.shadowColor = color; c.shadowBlur = blur; c.shadowOffsetX = FAR; c.shadowOffsetY = 0;
  c.translate(dx - FAR, dy); path(); c.fillStyle = color; c.fill();
  c.restore();
}
function cel(c, path, base, shade, o = {}) {
  const sx = o.sx ?? -7, sy = o.sy ?? -9;
  const blur = o.blur ?? Math.max(6, (Math.abs(sx) + Math.abs(sy)) * 1.6);
  c.save();
  path(); c.fillStyle = shade; c.fill(); c.clip();
  softFill(c, path, base, sx, sy, blur);
  softFill(c, path, base, sx * 1.6, sy * 1.6, blur * 0.6);
  if (o.hl) {
    const [x, y, rx, ry, rot = -0.5] = o.hl;
    c.save(); c.shadowColor = o.light ?? 'rgba(255,255,255,0.6)'; c.shadowBlur = Math.max(rx, ry) * 0.9; c.shadowOffsetX = FAR;
    c.beginPath(); c.ellipse(x - FAR, y, rx, ry, rot, 0, TAU); c.fillStyle = o.light ?? 'rgba(255,255,255,0.6)'; c.fill(); c.restore();
  }
  c.restore();
  if (o.lw !== 0) {
    path();
    c.lineWidth = Math.max(1.5, (o.lw ?? 5) * 0.4); c.strokeStyle = 'rgba(40,22,12,0.35)'; c.lineJoin = 'round';
    c.stroke();
  }
}

// occhio da anime: grande, iride colorata, due riflessi
function animeEye(c, x, y, r, iris = '#3b2a1a', look = 0.25) {
  c.beginPath(); c.ellipse(x, y, r * 0.86, r, 0, 0, TAU);
  c.fillStyle = '#fff'; c.fill(); c.lineWidth = 1.5; c.strokeStyle = 'rgba(43,26,18,0.5)'; c.stroke();
  const ix = x + r * look, iy = y + r * 0.12;
  const g = c.createLinearGradient(ix, iy - r * 0.7, ix, iy + r * 0.7);
  g.addColorStop(0, '#111'); g.addColorStop(1, iris);
  c.beginPath(); c.ellipse(ix, iy, r * 0.56, r * 0.72, 0, 0, TAU); c.fillStyle = g; c.fill();
  ellipse(c, ix, iy + r * 0.05, r * 0.26, r * 0.34, '#0b0b12');
  ellipse(c, ix - r * 0.2, iy - r * 0.3, r * 0.22, r * 0.2, '#fff');
  ellipse(c, ix + r * 0.22, iy + r * 0.32, r * 0.09, r * 0.09, '#fff');
  c.beginPath(); c.ellipse(x, y, r * 0.9, r * 1.04, 0, Math.PI * 1.08, Math.PI * 1.92);
  c.lineWidth = 3; c.strokeStyle = INK; c.stroke();
}

function blush(c, x, y, s = 1) {
  ellipse(c, x, y, 11 * s, 6 * s, 'rgba(255,110,130,0.45)');
  c.strokeStyle = 'rgba(220,60,90,0.5)'; c.lineWidth = 1.5;
  for (let i = -1; i <= 1; i++) { c.beginPath(); c.moveTo(x + i * 5 * s - 2, y + 3); c.lineTo(x + i * 5 * s + 2, y - 3); c.stroke(); }
}

// cresta periodica: la somma di seni con frequenze intere si ripete ogni `w` pixel
function ridge(w, base, amps, seed) {
  const r = rng(seed);
  const ph = amps.map(() => r() * TAU);
  return (x) => base - amps.reduce((s, a, i) => s + a * Math.sin((TAU * (i + 1) * x) / w + ph[i]), 0);
}

function ridgePath(c, w, h, f, dy = 0) {
  c.beginPath(); c.moveTo(0, h);
  for (let x = 0; x <= w; x += 4) c.lineTo(x, f(x) + dy);
  c.lineTo(w, h); c.closePath();
}

// nuvola a cumulo con ombra netta sotto
function cloud(c, x, y, s, shade = '#b8d4f2') {
  const blobs = [[-60, 10, 38], [-25, -12, 46], [20, -22, 52], [62, -2, 40], [92, 16, 28], [0, 18, 44], [-88, 22, 24]];
  const path = () => { c.beginPath(); for (const [bx, by, br] of blobs) { c.moveTo(x + (bx + br) * s, y + by * s); c.arc(x + bx * s, y + by * s, br * s, 0, TAU); } };
  cel(c, path, '#ffffff', shade, { sx: 0, sy: -16 * s, lw: 0 });
}

function crown(c, x, y, r, base, shade, light) {
  cel(c, () => { c.beginPath(); c.arc(x, y, r, 0, TAU); }, base, shade, { sx: -r * 0.18, sy: -r * 0.22, lw: 3, hl: [x - r * 0.35, y - r * 0.45, r * 0.4, r * 0.2], light });
}

export function makeTextures(scene) {
  canvasTex(scene, 'px', 4, 4, (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, 4, 4); });

  canvasTex(scene, 'glow', 128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,0.5)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, 128, 128);
  });

  // scintilla a 4 punte, tipica degli anime
  canvasTex(scene, 'spark', 64, 64, (c) => {
    c.translate(32, 32); c.beginPath();
    for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, r = i % 2 ? 6 : 30; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    c.closePath(); c.fillStyle = '#fff'; c.fill();
  });

  canvasTex(scene, 'dust', 48, 48, (c) => {
    c.beginPath(); c.arc(24, 24, 20, 0, TAU); c.fillStyle = '#ffffff'; c.fill();
    c.beginPath(); c.arc(28, 28, 13, 0, TAU); c.fillStyle = '#dfe7f2'; c.fill();
  });

  canvasTex(scene, 'leaf', 30, 18, (c) => {
    cel(c, () => { c.beginPath(); c.moveTo(2, 9); c.quadraticCurveTo(15, -4, 28, 9); c.quadraticCurveTo(15, 22, 2, 9); }, '#7ed957', '#3f9e3a', { sx: 0, sy: -4, lw: 2 });
  });
  canvasTex(scene, 'petal', 22, 16, (c) => {
    cel(c, () => { c.beginPath(); c.ellipse(11, 8, 9, 6, 0.3, 0, TAU); }, '#ffc2dc', '#ff8fb8', { sx: -2, sy: -3, lw: 0 });
  });

  // linee di velocità a raggiera (sfondo dei momenti d'effetto)
  canvasTex(scene, 'burst', 1024, 1024, (c, w) => {
    const r = rng(99); c.translate(w / 2, w / 2);
    for (let i = 0; i < 90; i++) {
      const a = r() * TAU, wd = 0.01 + r() * 0.03, r0 = 120 + r() * 160;
      c.beginPath(); c.moveTo(Math.cos(a - wd) * r0, Math.sin(a - wd) * r0); c.lineTo(Math.cos(a) * 760, Math.sin(a) * 760); c.lineTo(Math.cos(a + wd) * r0, Math.sin(a + wd) * r0);
      c.closePath(); c.fillStyle = `rgba(255,255,255,${0.25 + r() * 0.5})`; c.fill();
    }
  });

  // linee di velocità orizzontali (scatto dei personaggi)
  canvasTex(scene, 'speedline', 160, 6, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,0.9)');
    c.fillStyle = g; c.beginPath(); c.moveTo(0, h / 2); c.lineTo(w, 0); c.lineTo(w, h); c.closePath(); c.fill();
  });

  // raggio di sole che filtra tra le foglie
  canvasTex(scene, 'ray', 160, 720, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,250,210,0.9)'); g.addColorStop(1, 'rgba(255,250,210,0)');
    c.fillStyle = g; c.beginPath(); c.moveTo(w * 0.35, 0); c.lineTo(w * 0.65, 0); c.lineTo(w, h); c.lineTo(0, h); c.closePath(); c.fill();
  });

  canvasTex(scene, 'vignette', W, H, (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h / 2, h * 0.45, w / 2, h / 2, w * 0.72);
    g.addColorStop(0, 'rgba(10,8,30,0)'); g.addColorStop(1, 'rgba(10,8,30,0.55)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
  });

  // buio dell'antro: velo con un buco di luce al centro (la torcia)
  canvasTex(scene, 'dark', W * 2, H * 2, (c, w, h) => {
    c.fillStyle = 'rgba(6,4,20,0.95)'; c.fillRect(0, 0, w, h);
    c.globalCompositeOperation = 'destination-out';
    const g = c.createRadialGradient(w / 2, h / 2, 50, w / 2, h / 2, 270);
    g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.6, 'rgba(0,0,0,0.85)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
  });

  // ---------- ANTRO ----------
  canvasTex(scene, 'cave-bg', W, H, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#1a120c'); g.addColorStop(0.6, '#3a2a1c'); g.addColorStop(1, '#55402a');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    const r = rng(7);
    const rock = (x, y, rr) => cel(c, () => { c.beginPath(); c.ellipse(x, y, rr, rr * 0.62, 0, 0, TAU); }, '#6b5238', '#3f2e1f', { sx: -rr * 0.15, sy: -rr * 0.2, lw: 0, hl: [x - rr * 0.4, y - rr * 0.35, rr * 0.35, rr * 0.1], light: 'rgba(255,220,160,0.35)' });
    for (let i = 0; i < 46; i++) { const x = r() * w, y = 120 + r() * (h - 120), rr = 30 + r() * 80; rock(x, y, rr); if (x < rr) rock(x + w, y, rr); if (x > w - rr) rock(x - w, y, rr); }
    for (let i = 0; i < 14; i++) {
      const x = r() * w, y = 100 + r() * 400;
      c.save(); c.translate(x, y); c.rotate(r() * TAU);
      c.shadowColor = '#6ff3ff'; c.shadowBlur = 14;
      c.fillStyle = 'rgba(120,240,255,0.7)'; c.beginPath(); c.moveTo(0, -14); c.lineTo(5, 0); c.lineTo(0, 14); c.lineTo(-5, 0); c.closePath(); c.fill();
      c.restore();
    }
    for (let x = 0; x < w; x += 50 + r() * 50) {
      const len = 50 + r() * 140;
      cel(c, () => { c.beginPath(); c.moveTo(x - 22, 0); c.lineTo(x + 22, 0); c.lineTo(x, len); c.closePath(); }, '#4a3826', '#24190f', { sx: -6, sy: 0, lw: 0 });
    }
  });

  canvasTex(scene, 'cave-ground', 128, 128, (c, w, h) => {
    c.fillStyle = '#5a4430'; c.fillRect(0, 0, w, h);
    const r = rng(11);
    for (let i = 0; i < 14; i++) { const x = r() * w, y = 30 + r() * 90, rr = 8 + r() * 12; cel(c, () => { c.beginPath(); c.ellipse(x, y, rr, rr * 0.6, 0, 0, TAU); }, '#7a6045', '#4a3824', { sx: -2, sy: -3, lw: 0 }); }
    c.fillStyle = '#b89a72'; c.fillRect(0, 0, w, 8);
    c.fillStyle = '#8a6e4e'; c.fillRect(0, 8, w, 10);
    c.fillStyle = 'rgba(30,18,8,0.35)'; c.fillRect(0, 18, w, 4);
    c.fillStyle = 'rgba(110,140,70,0.55)'; for (let x = 4; x < w; x += 22) c.fillRect(x, 0, 10, 4);
  });

  canvasTex(scene, 'cave-plat', 64, 40, (c, w, h) => {
    c.fillStyle = '#6a5038'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#c4a67c'; c.fillRect(0, 0, w, 7);
    c.fillStyle = '#93765a'; c.fillRect(0, 7, w, 6);
    c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(0, h - 9, w, 9);
    c.fillStyle = 'rgba(30,18,8,0.4)'; c.fillRect(0, h - 3, w, 3);
  });

  canvasTex(scene, 'stalactite', 60, 160, (c, w, h) => {
    cel(c, () => { c.beginPath(); c.moveTo(2, 0); c.lineTo(w - 2, 0); c.lineTo(w * 0.55, h - 2); c.closePath(); }, '#a88a62', '#5a4330', { sx: -8, sy: 0, lw: 3, hl: [w * 0.3, h * 0.25, 4, 30, 0.1] });
  });

  canvasTex(scene, 'crystal', 52, 68, (c) => {
    const shard = (pts, base, shade) => cel(c, () => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); }, base, shade, { sx: -4, sy: 0, lw: 3, ink: '#123a6b' });
    shard([[10, 26], [18, 36], [17, 64], [7, 64], [3, 36]], '#58c8f5', '#2d8fd0');
    shard([[42, 30], [49, 40], [46, 64], [35, 64], [34, 40]], '#58c8f5', '#2d8fd0');
    shard([[26, 3], [37, 24], [33, 64], [19, 64], [15, 24]], '#9ff0ff', '#4cc0ee');
    c.fillStyle = '#fff'; c.fillRect(22, 14, 4, 28);
  });

  canvasTex(scene, 'mushroom', 44, 44, (c) => {
    cel(c, () => { c.beginPath(); c.roundRect(17, 20, 10, 22, 4); }, '#f4ead2', '#c9b994', { sx: -3, sy: 0, lw: 3 });
    cel(c, () => { c.beginPath(); c.arc(22, 22, 18, Math.PI, 0); c.closePath(); }, '#c59bff', '#8a5ad6', { sx: -4, sy: -5, lw: 3, hl: [14, 12, 5, 3] });
    ellipse(c, 28, 13, 3, 3, '#f3e8ff'); ellipse(c, 16, 17, 2.5, 2.5, '#f3e8ff');
  });

  // ---------- FORESTA ----------
  canvasTex(scene, 'sky', W, H, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#1565d8'); g.addColorStop(0.45, '#4fb3f6'); g.addColorStop(0.75, '#bfeaff'); g.addColorStop(1, '#fff1c9');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    const s = c.createRadialGradient(1060, 120, 10, 1060, 120, 260);
    s.addColorStop(0, 'rgba(255,255,240,1)'); s.addColorStop(0.18, 'rgba(255,250,200,0.9)'); s.addColorStop(0.4, 'rgba(255,240,180,0.25)'); s.addColorStop(1, 'rgba(255,240,180,0)');
    c.fillStyle = s; c.fillRect(0, 0, w, h);
    cloud(c, 260, 150, 1.25); cloud(c, 640, 90, 0.8); cloud(c, 820, 250, 1.0); cloud(c, 120, 330, 0.7); cloud(c, 1180, 300, 0.9);
  });

  // cielo al tramonto per il titolo e il finale
  canvasTex(scene, 'sky-sunset', W, H, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#2a1a6b'); g.addColorStop(0.35, '#a03ca8'); g.addColorStop(0.65, '#ff7a59'); g.addColorStop(1, '#ffd27a');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    const s = c.createRadialGradient(640, 520, 20, 640, 520, 420);
    s.addColorStop(0, 'rgba(255,250,220,1)'); s.addColorStop(0.2, 'rgba(255,220,150,0.8)'); s.addColorStop(1, 'rgba(255,200,120,0)');
    c.fillStyle = s; c.fillRect(0, 0, w, h);
    const r = rng(5);
    for (let i = 0; i < 70; i++) { c.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.6})`; c.fillRect(r() * w, r() * h * 0.35, 2, 2); }
    cloud(c, 200, 300, 1.1, '#e07aa8'); cloud(c, 1080, 240, 1.3, '#e07aa8'); cloud(c, 700, 160, 0.7, '#c46ab0');
  });

  canvasTex(scene, 'far', W, H, (c, w, h) => {
    const f1 = ridge(w, 440, [34, 20, 10], 21);
    ridgePath(c, w, h, f1); c.fillStyle = '#8eb4e8'; c.fill();
    ridgePath(c, w, h, f1, 26); c.fillStyle = '#7aa0da'; c.fill();
    c.beginPath(); c.moveTo(560, 480); c.lineTo(770, 205); c.lineTo(790, 205); c.lineTo(790, 480); c.closePath(); c.fillStyle = '#8796d6'; c.fill();
    c.beginPath(); c.moveTo(790, 480); c.lineTo(790, 205); c.lineTo(812, 205); c.lineTo(1030, 480); c.closePath(); c.fillStyle = '#6672b8'; c.fill();
    c.beginPath(); c.moveTo(770, 205); c.lineTo(812, 205); c.lineTo(800, 226); c.lineTo(780, 226); c.closePath(); c.fillStyle = '#ff7a45'; c.fill();
    for (let i = 0; i < 5; i++) cloud(c, 795 + i * 18, 182 - i * 30, 0.32 + i * 0.07, '#cfd5ea');
    const f2 = ridge(w, 515, [24, 14, 8], 22);
    ridgePath(c, w, h, f2); c.fillStyle = '#6fbf9a'; c.fill();
    ridgePath(c, w, h, f2, 18); c.fillStyle = '#5aa888'; c.fill();
  });

  canvasTex(scene, 'mid', W, H, (c, w, h) => {
    const f = ridge(w, 530, [26, 16, 8, 4], 31);
    ridgePath(c, w, h, f); c.fillStyle = '#2f8a57'; c.fill();
    const r = rng(32);
    const trees = [];
    for (let x = 0; x < w; x += 80 + r() * 70) trees.push([x, f(x) + 14, 140 + r() * 130, 38 + r() * 22]);
    const draw = (dx) => {
      for (const [x0, y, th, rr] of trees) {
        const x = x0 + dx;
        c.fillStyle = '#4a3a3a'; c.fillRect(x - 6, y - th, 12, th);
        crown(c, x - rr * 0.7, y - th + 10, rr * 0.8, '#3fa564', '#2a7a4a', 'rgba(170,240,150,0.5)');
        crown(c, x + rr * 0.7, y - th + 14, rr * 0.75, '#3fa564', '#2a7a4a', 'rgba(170,240,150,0.5)');
        crown(c, x, y - th - 12, rr, '#4cb86f', '#2f8a57', 'rgba(190,250,160,0.6)');
      }
    };
    draw(0); draw(w); draw(-w);
  });

  canvasTex(scene, 'near', W, H, (c, w, h) => {
    const r = rng(41);
    const palm = (x) => {
      const th = 400 + r() * 150, top = h - th;
      cel(c, () => { c.beginPath(); c.moveTo(x - 16, h); c.quadraticCurveTo(x - 30, top + th / 2, x - 6, top); c.lineTo(x + 8, top); c.quadraticCurveTo(x - 12, top + th / 2, x + 16, h); c.closePath(); }, '#8a5a3c', '#5e3b28', { sx: -6, sy: 0, lw: 4 });
      for (let k = 0; k < 7; k++) {
        const a = -Math.PI + 0.25 + (k / 6) * (Math.PI - 0.5), len = 130 + r() * 30;
        const ex = x + Math.cos(a) * len, ey = top + Math.sin(a) * 40 + 50;
        cel(c, () => { c.beginPath(); c.moveTo(x, top); c.quadraticCurveTo((x + ex) / 2, top - 50, ex, ey); c.quadraticCurveTo((x + ex) / 2, top - 10, x, top + 8); c.closePath(); }, k % 2 ? '#3aa856' : '#46bd63', '#237a3c', { sx: 0, sy: -8, lw: 3 });
      }
    };
    palm(180); palm(770); palm(1190);
    for (let x = -40; x < w + 40; x += 85) {
      cel(c, () => { c.beginPath(); c.ellipse(x, h - 6, 70, 40, 0, Math.PI, TAU); c.closePath(); }, '#2f9a4c', '#1f6e36', { sx: 0, sy: -10, lw: 3 });
    }
  });

  canvasTex(scene, 'grass', 128, 128, (c, w, h) => {
    c.fillStyle = '#b06b3f'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#93552f'; c.fillRect(0, 70, w, h - 70);
    const r = rng(51);
    for (let i = 0; i < 10; i++) { const x = r() * w, y = 50 + r() * 70, rr = 6 + r() * 8; cel(c, () => { c.beginPath(); c.ellipse(x, y, rr, rr * 0.6, 0, 0, TAU); }, '#c98656', '#8a4f2c', { sx: -2, sy: -2, lw: 2 }); }
    c.fillStyle = '#3db152'; c.fillRect(0, 0, w, 30);
    c.fillStyle = '#7ee06a'; c.fillRect(0, 0, w, 9);
    c.fillStyle = '#3db152';
    for (let x = 0; x < w; x += 16) { c.beginPath(); c.moveTo(x, 29); c.lineTo(x + 8, 42); c.lineTo(x + 16, 29); c.closePath(); c.fill(); }
    c.fillStyle = 'rgba(60,30,10,0.25)'; c.fillRect(0, 42, w, 6);
  });

  canvasTex(scene, 'log', 64, 40, (c, w, h) => {
    c.fillStyle = '#9b5d33'; c.fillRect(0, 6, w, h - 10);
    c.fillStyle = '#c98250'; c.fillRect(0, 6, w, 9);
    c.fillStyle = '#7a4524'; c.fillRect(0, h - 12, w, 8);
    c.strokeStyle = '#5a3218'; c.lineWidth = 2;
    for (let x = 6; x < w; x += 20) { c.beginPath(); c.moveTo(x, 18); c.lineTo(x + 12, 26); c.stroke(); }
    c.fillStyle = '#5fd06a'; c.fillRect(0, 0, w, 7);
    c.fillStyle = 'rgba(40,20,8,0.35)'; c.fillRect(0, h - 4, w, 4);
  });

  const fruit = (key, base, shade, leaf) => canvasTex(scene, key, 48, 52, (c) => {
    cel(c, () => { c.beginPath(); c.arc(24, 30, 18, 0, TAU); }, base, shade, { sx: -5, sy: -6, lw: 3.5, hl: [17, 22, 6, 4] });
    c.fillStyle = '#fff'; c.beginPath(); c.arc(15, 23, 2.5, 0, TAU); c.fill();
    c.fillStyle = '#5d3a1a'; c.fillRect(22, 6, 4, 9);
    cel(c, () => { c.beginPath(); c.ellipse(33, 10, 10, 5, -0.4, 0, TAU); }, leaf, '#2e7d32', { sx: 0, sy: -2, lw: 2.5 });
  });
  fruit('fruit0', '#ff6b3d', '#d23b2a', '#5fd06a');
  fruit('fruit1', '#ffd23f', '#f29a1a', '#5fd06a');
  fruit('fruit2', '#ff5fa2', '#c9306f', '#46bd63');

  canvasTex(scene, 'star', 32, 32, (c) => {
    cel(c, () => { c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? 6.5 : 14; c.lineTo(16 + Math.cos(a) * rr, 16 + Math.sin(a) * rr); } c.closePath(); }, '#fff27a', '#ffb627', { sx: -2, sy: -3, lw: 2.5 });
  });

  // Trici: triceratopo verde, goffo e sorridente (guarda a destra)
  canvasTex(scene, 'trici', 250, 170, (c) => {
    const G = '#6fd46a', GS = '#3d9a4d';
    cel(c, () => { c.beginPath(); c.moveTo(44, 96); c.quadraticCurveTo(0, 112, 8, 134); c.quadraticCurveTo(44, 122, 74, 120); }, G, GS, { sx: 0, sy: -6 });
    for (const [x, y] of [[70, 124], [100, 128], [132, 128], [158, 124]]) cel(c, () => { c.beginPath(); c.roundRect(x - 13, y - 12, 26, 38, 9); }, '#5cc05c', '#358a43', { sx: -4, sy: 0, lw: 4 });
    cel(c, () => { c.beginPath(); c.ellipse(116, 100, 74, 46, 0, 0, TAU); }, G, GS, { hl: [90, 72, 30, 10] });
    ellipse(c, 118, 118, 52, 18, '#d8f5b8');
    for (const [x, y] of [[92, 72], [122, 64], [150, 74]]) ellipse(c, x, y, 10, 6, '#4aa957');
    cel(c, () => { c.beginPath(); c.arc(180, 70, 42, Math.PI * 0.95, Math.PI * 2.05); c.closePath(); }, '#ffb347', '#f07a2a', { sx: 0, sy: -8, hl: [166, 46, 12, 5] });
    cel(c, () => { c.beginPath(); c.ellipse(194, 90, 38, 30, 0, 0, TAU); }, '#7ee07a', GS, { hl: [182, 74, 12, 5] });
    const horn = (x, y, dx, dy) => cel(c, () => { c.beginPath(); c.moveTo(x - 7, y); c.lineTo(x + dx, y + dy); c.lineTo(x + 7, y); c.closePath(); }, '#fffbe6', '#e6d7a8', { sx: -2, sy: 0, lw: 3 });
    horn(188, 64, 14, -32); horn(208, 64, 18, -30); horn(226, 88, 20, -8);
    animeEye(c, 200, 82, 13, '#3a6b1e', 0.3);
    blush(c, 186, 101);
    c.beginPath(); c.arc(212, 100, 12, 0.15 * Math.PI, 0.85 * Math.PI); c.lineWidth = 4; c.strokeStyle = INK; c.stroke();
  });

  // Rexy: piccolo T-rex arancione con le braccine corte
  canvasTex(scene, 'rexy', 210, 220, (c) => {
    const O = '#ff9447', OS = '#e0602a';
    cel(c, () => { c.beginPath(); c.moveTo(72, 134); c.quadraticCurveTo(10, 154, 4, 196); c.quadraticCurveTo(52, 176, 92, 164); }, O, OS, { sx: 0, sy: -6 });
    for (const [x, y] of [[80, 182], [122, 182]]) {
      cel(c, () => { c.beginPath(); c.roundRect(x - 15, y - 20, 30, 36, 9); }, '#ff8a3d', OS, { sx: -4, sy: 0, lw: 4 });
      cel(c, () => { c.beginPath(); c.ellipse(x + 6, y + 16, 19, 8, 0, 0, TAU); }, '#ff8a3d', OS, { sx: 0, sy: -3, lw: 4 });
    }
    cel(c, () => { c.beginPath(); c.ellipse(104, 134, 52, 58, 0, 0, TAU); }, O, OS, { hl: [84, 102, 14, 26, 0.2] });
    ellipse(c, 112, 146, 30, 38, '#ffe4c4');
    cel(c, () => { c.beginPath(); c.ellipse(134, 64, 60, 44, -0.1, 0, TAU); }, '#ffa05a', OS, { hl: [112, 36, 22, 8] });
    c.beginPath(); c.moveTo(120, 86); c.quadraticCurveTo(154, 106, 190, 80); c.lineWidth = 4.5; c.strokeStyle = INK; c.stroke();
    for (const [x, y] of [[144, 92], [164, 90]]) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + 5, y + 10); c.lineTo(x + 10, y); c.closePath(); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 2; c.stroke(); }
    animeEye(c, 146, 52, 16, '#7a3b10', 0.35);
    blush(c, 166, 74, 0.9);
    ellipse(c, 182, 58, 4, 3, INK);
    for (const [x, y] of [[132, 116], [144, 120]]) cel(c, () => { c.beginPath(); c.roundRect(x, y, 18, 9, 4); }, O, OS, { sx: 0, sy: -2, lw: 3 });
    for (const [x, y] of [[98, 26], [116, 18], [134, 18]]) cel(c, () => { c.beginPath(); c.moveTo(x - 7, y + 10); c.lineTo(x, y - 4); c.lineTo(x + 7, y + 10); c.closePath(); }, '#ffd23f', '#f29a1a', { sx: 0, sy: 0, lw: 3 });
  });

  // Ptero: pterodattilo viola, due fotogrammi per il battito d'ali
  const ptero = (key, up) => canvasTex(scene, key, 230, 150, (c) => {
    const wy = up ? 12 : 128;
    cel(c, () => { c.beginPath(); c.moveTo(84, 74); c.lineTo(20, wy); c.lineTo(114, 82); c.closePath(); }, '#a98bf0', '#7d5ad6', { sx: 0, sy: up ? 6 : -6, lw: 4 });
    cel(c, () => { c.beginPath(); c.moveTo(124, 74); c.lineTo(198, wy); c.lineTo(114, 84); c.closePath(); }, '#9a78e8', '#6b45c4', { sx: 0, sy: up ? 6 : -6, lw: 4 });
    cel(c, () => { c.beginPath(); c.ellipse(112, 80, 36, 21, 0, 0, TAU); }, '#c6b2ff', '#8f72e0', { hl: [100, 70, 12, 4] });
    cel(c, () => { c.beginPath(); c.moveTo(142, 66); c.lineTo(222, 78); c.lineTo(142, 86); c.closePath(); }, '#ffd08a', '#f0a050', { sx: 0, sy: -3, lw: 4 });
    cel(c, () => { c.beginPath(); c.moveTo(132, 60); c.lineTo(96, 38); c.lineTo(140, 68); c.closePath(); }, '#8a68e0', '#6b45c4', { sx: 0, sy: -2, lw: 3 });
    animeEye(c, 140, 70, 10, '#4b2a8a', 0.35);
  });
  ptero('ptero0', true);
  ptero('ptero1', false);

  canvasTex(scene, 'nest', 230, 86, (c) => {
    cel(c, () => { c.beginPath(); c.ellipse(115, 50, 108, 32, 0, 0, TAU); }, '#c49a6c', '#8a6440', { sx: 0, sy: -8, lw: 4 });
    c.strokeStyle = '#6e4a2a'; c.lineWidth = 3;
    for (let i = 0; i < 15; i++) { c.beginPath(); c.moveTo(16 + i * 14, 34 + (i % 3) * 8); c.lineTo(32 + i * 14, 64 - (i % 2) * 10); c.stroke(); }
  });

  canvasTex(scene, 'egg', 120, 150, (c) => {
    cel(c, () => { c.beginPath(); c.ellipse(60, 82, 50, 62, 0, 0, TAU); }, '#fffaf0', '#e4d6c0', { sx: -8, sy: -10, lw: 4.5, hl: [42, 46, 9, 16, 0.3], light: 'rgba(255,255,255,0.95)' });
    for (const [x, y, r] of [[40, 62, 10], [76, 88, 13], [50, 112, 8], [82, 48, 7]]) cel(c, () => { c.beginPath(); c.ellipse(x, y, r, r * 0.8, 0, 0, TAU); }, '#7ee07a', '#4aa957', { sx: -2, sy: -2, lw: 0 });
  });

  canvasTex(scene, 'baby', 120, 100, (c) => {
    cel(c, () => { c.beginPath(); c.ellipse(60, 56, 42, 36, 0, 0, TAU); }, '#a8ec8a', '#6cc46a', { hl: [44, 34, 12, 6] });
    animeEye(c, 44, 50, 12, '#2f6b1e', 0.15); animeEye(c, 76, 50, 12, '#2f6b1e', -0.05);
    blush(c, 34, 68, 0.8); blush(c, 86, 68, 0.8);
    c.beginPath(); c.arc(60, 66, 9, 0.1 * Math.PI, 0.9 * Math.PI); c.lineWidth = 3; c.strokeStyle = INK; c.stroke();
    cel(c, () => { c.beginPath(); c.moveTo(24, 30); c.lineTo(36, 10); c.lineTo(46, 25); c.lineTo(60, 6); c.lineTo(72, 25); c.lineTo(84, 10); c.lineTo(96, 30); c.closePath(); }, '#fffaf0', '#e4d6c0', { sx: 0, sy: -4, lw: 3 });
  });

  // sfondo della scelta del personaggio: due pannelli divisi in diagonale
  canvasTex(scene, 'select-bg', W, H, (c, w, h) => {
    const half = (pts, c0, c1, dot) => {
      c.save(); c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.clip();
      const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, c0); g.addColorStop(1, c1);
      c.fillStyle = g; c.fillRect(0, 0, w, h);
      const r = rng(c0.length * 7 + 3);
      for (let i = 0; i < 26; i++) {
        const x = r() * w, y = r() * h, rr = 20 + r() * 70;
        const b = c.createRadialGradient(x, y, 0, x, y, rr); b.addColorStop(0, dot); b.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = b; c.beginPath(); c.arc(x, y, rr, 0, TAU); c.fill();
      }
      const v = c.createRadialGradient(w / 2, h / 2, 100, w / 2, h / 2, w * 0.7); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(20,8,0,0.45)');
      c.fillStyle = v; c.fillRect(0, 0, w, h);
      c.restore();
    };
    half([[0, 0], [700, 0], [580, h], [0, h]], '#f0a040', '#a8461e', 'rgba(255,235,170,0.35)');
    half([[700, 0], [w, 0], [w, h], [580, h]], '#3fa7b8', '#1d4f7a', 'rgba(200,250,255,0.3)');
    c.beginPath(); c.moveTo(700, 0); c.lineTo(580, h); c.lineWidth = 16; c.strokeStyle = '#ffffff'; c.stroke();
    c.lineWidth = 4; c.strokeStyle = 'rgba(60,30,10,0.5)'; c.stroke();
  });
}

// Logo del titolo: va creato dopo il caricamento del font.
export function makeLogo(scene) {
  if (scene.textures.exists('logo')) return;
  canvasTex(scene, 'logo', 900, 240, (c, w) => {
    c.translate(w / 2, 160);
    c.transform(1, 0, -0.18, 1, 0, 0); // corsivo dinamico
    c.font = '700 150px Fredoka, sans-serif';
    c.textAlign = 'center'; c.lineJoin = 'round';
    const t = 'RIKY & LEO';
    c.lineWidth = 34; c.strokeStyle = INK; c.strokeText(t, 0, 0);
    c.lineWidth = 18; c.strokeStyle = '#ffffff'; c.strokeText(t, 0, 0);
    const g = c.createLinearGradient(0, -110, 0, 10);
    g.addColorStop(0, '#fff27a'); g.addColorStop(0.5, '#ffb627'); g.addColorStop(0.52, '#ff8a1f'); g.addColorStop(1, '#ff5a1f');
    c.fillStyle = g; c.fillText(t, 0, 0);
    c.save(); c.beginPath(); c.rect(-500, -130, 1000, 70); c.clip();
    c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillText(t, 0, 0); c.restore();
  });
}

// ---------- KART e SPRINT ----------
// Kart visti da dietro, oggetti della pista e del percorso veloce.
export function makeExtraTextures(scene) {
  // kart visto da dietro con il pilota (Riky o Leo) o un dinosauro
  const kart = (key, body, bodyShade, driver) => canvasTex(scene, key, 280, 220, (c) => {
    // ombra
    ellipse(c, 140, 206, 130, 14, 'rgba(0,0,0,0.3)');
    // gomme posteriori
    for (const x of [44, 236]) {
      cel(c, () => { c.beginPath(); c.roundRect(x - 30, 132, 60, 76, 18); }, '#3a3a44', '#17171d', { sx: -6, sy: -6, lw: 3, hl: [x - 12, 150, 8, 18, 0] });
      cel(c, () => { c.beginPath(); c.roundRect(x - 14, 160, 28, 22, 6); }, '#c9ccd6', '#8a8e9c', { sx: -2, sy: -3, lw: 2 });
    }
    // pilota
    driver(c);
    // carrozzeria posteriore
    cel(c, () => { c.beginPath(); c.roundRect(52, 118, 176, 74, 26); }, body, bodyShade, { sx: -8, sy: -10, lw: 4, hl: [92, 132, 34, 8, 0] });
    // alettone
    cel(c, () => { c.beginPath(); c.roundRect(64, 96, 152, 18, 8); }, body, bodyShade, { sx: -4, sy: -4, lw: 3 });
    for (const x of [92, 188]) { c.fillStyle = '#3a3a44'; c.fillRect(x - 4, 110, 8, 12); }
    // fanali e scarichi
    for (const x of [78, 202]) cel(c, () => { c.beginPath(); c.roundRect(x - 14, 146, 28, 14, 6); }, '#ff5a4a', '#b8261c', { sx: -2, sy: -2, lw: 2, hl: [x - 6, 150, 5, 2, 0] });
    for (const x of [118, 162]) cel(c, () => { c.beginPath(); c.arc(x, 180, 9, 0, TAU); }, '#9aa0ad', '#5a5f6b', { sx: -2, sy: -2, lw: 2 });
    for (const x of [118, 162]) ellipse(c, x, 180, 4.5, 4.5, '#1b1b22');
    // numero
    c.font = '700 30px Fredoka, sans-serif'; c.textAlign = 'center'; c.fillStyle = '#ffffff';
    c.fillText(key.includes('riky') ? '1' : key.includes('leo') ? '2' : '★', 140, 166);
  });
  const explorer = (scarf) => (c) => {
    cel(c, () => { c.beginPath(); c.roundRect(96, 70, 88, 64, 22); }, '#c9b27e', '#8f7a4c', { sx: -5, sy: -6, lw: 3 }); // gilet
    for (const x of [92, 188]) cel(c, () => { c.beginPath(); c.roundRect(x - 12, 78, 24, 34, 10); }, '#26407a', '#162a55', { sx: -3, sy: -3, lw: 3 }); // maniche
    cel(c, () => { c.beginPath(); c.ellipse(140, 52, 34, 30, 0, 0, TAU); }, '#6b4426', '#432a16', { sx: -4, sy: -5, lw: 3 }); // capelli
    if (scarf) cel(c, () => { c.beginPath(); c.moveTo(108, 74); c.lineTo(172, 74); c.lineTo(140, 104); c.closePath(); }, '#9a5a2a', '#6b3c18', { sx: -2, sy: -3, lw: 2 });
    cel(c, () => { c.beginPath(); c.ellipse(140, 36, 58, 13, 0, 0, TAU); }, '#cdb27a', '#957c4c', { sx: -4, sy: -4, lw: 3 }); // tesa
    cel(c, () => { c.beginPath(); c.ellipse(140, 28, 38, 26, 0, Math.PI, TAU); c.closePath(); }, '#d6bd86', '#9c8452', { sx: -5, sy: -4, lw: 3, hl: [128, 14, 10, 4, 0] }); // cupola
    c.fillStyle = '#6b4426'; c.fillRect(104, 26, 72, 6);
    if (!scarf) { // occhialoni di Riky sul cappello
      cel(c, () => { c.beginPath(); c.roundRect(112, 14, 56, 16, 8); }, '#8a8f99', '#555a63', { sx: -2, sy: -2, lw: 2 });
    }
  };
  kart('kart-riky', '#ff8c1a', '#c2560a', explorer(false));
  kart('kart-leo', '#14b8c9', '#0a7a88', explorer(true));
  const dinoHead = (base, shade, extra) => (c) => {
    cel(c, () => { c.beginPath(); c.roundRect(98, 72, 84, 62, 26); }, base, shade, { sx: -5, sy: -6, lw: 3 });
    cel(c, () => { c.beginPath(); c.ellipse(140, 52, 40, 36, 0, 0, TAU); }, base, shade, { sx: -5, sy: -6, lw: 3, hl: [126, 34, 10, 5] });
    extra(c);
  };
  kart('kart-trici', '#7cd46a', '#3d9a4d', dinoHead('#6fd46a', '#3d9a4d', (c) => {
    cel(c, () => { c.beginPath(); c.arc(140, 46, 52, Math.PI, TAU); c.closePath(); }, '#ffb347', '#f07a2a', { sx: 0, sy: -6, lw: 3 });
    for (const x of [112, 168]) cel(c, () => { c.beginPath(); c.moveTo(x - 6, 22); c.lineTo(x, -4 + 12); c.lineTo(x + 6, 22); c.closePath(); }, '#fffbe6', '#e6d7a8', { sx: 0, sy: 0, lw: 2 });
  }));
  kart('kart-rexy', '#ff9447', '#e0602a', dinoHead('#ff9447', '#e0602a', (c) => {
    for (const [x, y] of [[124, 18], [140, 14], [156, 18]]) cel(c, () => { c.beginPath(); c.moveTo(x - 7, y + 12); c.lineTo(x, y - 4); c.lineTo(x + 7, y + 12); c.closePath(); }, '#ffd23f', '#f29a1a', { sx: 0, sy: 0, lw: 2 });
  }));
  kart('kart-ptero', '#a98bf0', '#6b45c4', dinoHead('#c6b2ff', '#8f72e0', (c) => {
    cel(c, () => { c.beginPath(); c.moveTo(150, 30); c.lineTo(196, 6); c.lineTo(160, 44); c.closePath(); }, '#8a68e0', '#6b45c4', { sx: 0, sy: -2, lw: 2 });
    for (const s of [-1, 1]) cel(c, () => { c.beginPath(); c.moveTo(140 + s * 40, 92); c.lineTo(140 + s * 110, 60); c.lineTo(140 + s * 44, 112); c.closePath(); }, '#a98bf0', '#7d5ad6', { sx: 0, sy: -3, lw: 2 });
  }));

  // fiamma del turbo
  canvasTex(scene, 'kflame', 60, 90, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 90); g.addColorStop(0, '#fff7b0'); g.addColorStop(0.4, '#ffb627'); g.addColorStop(1, 'rgba(255,80,20,0)');
    c.fillStyle = g; c.beginPath(); c.moveTo(14, 0); c.quadraticCurveTo(30, 40, 30, 90); c.quadraticCurveTo(30, 40, 46, 0); c.closePath(); c.fill();
  });

  // palma a bordo pista (vista frontale)
  canvasTex(scene, 'kpalm', 260, 440, (c, w, h) => {
    cel(c, () => { c.beginPath(); c.moveTo(118, h); c.quadraticCurveTo(100, 260, 126, 110); c.lineTo(140, 110); c.quadraticCurveTo(122, 260, 146, h); c.closePath(); }, '#9a6a44', '#6a4428', { sx: -5, sy: 0, lw: 3 });
    for (let k = 0; k < 8; k++) {
      const a = -Math.PI + 0.15 + (k / 7) * (Math.PI - 0.3) + (k % 2 ? 0.08 : -0.05), len = 120;
      const ex = 132 + Math.cos(a) * len, ey = 110 + Math.sin(a) * 50 + 60;
      cel(c, () => { c.beginPath(); c.moveTo(132, 110); c.quadraticCurveTo((132 + ex) / 2, 60, ex, ey); c.quadraticCurveTo((132 + ex) / 2, 100, 132, 118); c.closePath(); }, k % 2 ? '#3aa856' : '#4cbf66', '#237a3c', { sx: 0, sy: -7, lw: 2 });
    }
    for (const [x, y] of [[124, 120], [140, 124], [132, 132]]) cel(c, () => { c.beginPath(); c.arc(x, y, 9, 0, TAU); }, '#8a5a2a', '#5a3818', { sx: -2, sy: -2, lw: 2 });
  });
  canvasTex(scene, 'krock', 200, 130, (c) => {
    cel(c, () => { c.beginPath(); c.moveTo(10, 128); c.quadraticCurveTo(20, 30, 90, 20); c.quadraticCurveTo(180, 20, 192, 128); c.closePath(); }, '#a8957a', '#6e5d48', { sx: -12, sy: -12, lw: 3, hl: [70, 44, 26, 10] });
    ellipse(c, 60, 118, 34, 12, '#5fbf5a'); ellipse(c, 150, 120, 30, 10, '#4cad52');
  });
  canvasTex(scene, 'ksign', 160, 150, (c) => {
    c.fillStyle = '#5a3a22'; c.fillRect(30, 90, 12, 60); c.fillRect(118, 90, 12, 60);
    cel(c, () => { c.beginPath(); c.roundRect(4, 10, 152, 86, 14); }, '#ffd23f', '#e0a020', { sx: -4, sy: -4, lw: 3 });
    c.fillStyle = '#e04a3a';
    for (let i = 0; i < 3; i++) { c.beginPath(); const x = 30 + i * 40; c.moveTo(x, 26); c.lineTo(x + 26, 53); c.lineTo(x, 80); c.lineTo(x + 14, 80); c.lineTo(x + 40, 53); c.lineTo(x + 14, 26); c.closePath(); c.fill(); }
  });
  // scatola sorpresa: dà il turbo
  canvasTex(scene, 'kbox', 120, 120, (c) => {
    cel(c, () => { c.beginPath(); c.roundRect(10, 10, 100, 100, 18); }, '#5ed0ff', '#2a8fd0', { sx: -8, sy: -8, lw: 4, hl: [34, 28, 16, 8] });
    c.fillStyle = 'rgba(255,255,255,0.9)'; c.fillRect(52, 10, 16, 100); c.fillRect(10, 52, 100, 16);
    c.save(); c.translate(60, 60); c.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 11 : 25; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    c.closePath(); c.fillStyle = '#ffd23f'; c.fill(); c.lineWidth = 3; c.strokeStyle = 'rgba(120,70,0,0.6)'; c.stroke(); c.restore();
  });
  canvasTex(scene, 'kmud', 240, 70, (c) => {
    cel(c, () => { c.beginPath(); c.ellipse(120, 36, 114, 30, 0, 0, TAU); }, '#7a5230', '#4e3219', { sx: 10, sy: 8, lw: 0, hl: [90, 24, 30, 6, 0], light: 'rgba(255,220,170,0.35)' });
    for (const [x, y] of [[60, 34], [170, 40], [120, 24]]) ellipse(c, x, y, 10, 4, 'rgba(255,230,190,0.35)');
  });
  // icona del turbo per lo slot oggetto
  canvasTex(scene, 'turbo', 80, 80, (c) => {
    c.beginPath(); c.moveTo(46, 4); c.lineTo(16, 46); c.lineTo(38, 46); c.lineTo(30, 76); c.lineTo(64, 30); c.lineTo(42, 30); c.lineTo(52, 4); c.closePath();
    c.fillStyle = '#ffd23f'; c.fill(); c.lineWidth = 4; c.strokeStyle = '#a85a00'; c.stroke();
  });
  // striscione del traguardo (a scacchi) sopra la pista
  canvasTex(scene, 'kfinish', 640, 260, (c, w) => {
    for (const x of [16, w - 40]) cel(c, () => { c.beginPath(); c.roundRect(x, 40, 24, 220, 8); }, '#e8e8f0', '#a0a0b0', { sx: -4, sy: 0, lw: 3 });
    c.save(); c.beginPath(); c.roundRect(10, 10, w - 20, 70, 14); c.clip();
    for (let y = 0; y < 4; y++) for (let x = 0; x < 40; x++) { c.fillStyle = (x + y) % 2 ? '#1b1b22' : '#ffffff'; c.fillRect(10 + x * 16, 10 + y * 18, 16, 18); }
    c.restore();
    c.lineWidth = 4; c.strokeStyle = 'rgba(0,0,0,0.5)'; c.beginPath(); c.roundRect(10, 10, w - 20, 70, 14); c.stroke();
  });

  // ---- SPRINT ----
  canvasTex(scene, 'spring', 90, 70, (c) => {
    cel(c, () => { c.beginPath(); c.roundRect(6, 50, 78, 18, 6); }, '#9aa0ad', '#5a5f6b', { sx: -3, sy: -3, lw: 3 });
    c.strokeStyle = '#d0d4de'; c.lineWidth = 6; c.beginPath();
    for (let i = 0; i < 4; i++) { c.moveTo(20, 48 - i * 8); c.lineTo(70, 44 - i * 8); }
    c.stroke();
    cel(c, () => { c.beginPath(); c.roundRect(4, 4, 82, 18, 8); }, '#ff5a4a', '#b8261c', { sx: -3, sy: -4, lw: 3, hl: [24, 9, 12, 3, 0] });
  });
  canvasTex(scene, 'boostpad', 160, 30, (c) => {
    cel(c, () => { c.beginPath(); c.roundRect(2, 4, 156, 22, 10); }, '#3a3a44', '#1b1b22', { sx: 0, sy: -3, lw: 2 });
    for (let i = 0; i < 4; i++) { const x = 18 + i * 34; c.beginPath(); c.moveTo(x, 8); c.lineTo(x + 16, 15); c.lineTo(x, 22); c.lineTo(x + 8, 15); c.closePath(); c.fillStyle = '#ffd23f'; c.fill(); }
  });
  canvasTex(scene, 'ramp', 280, 130, (c, w, h) => {
    cel(c, () => { c.beginPath(); c.moveTo(0, h); c.quadraticCurveTo(w * 0.7, h - 10, w - 4, 8); c.lineTo(w - 4, h); c.closePath(); }, '#c98250', '#8a4f2c', { sx: -6, sy: -6, lw: 3 });
    c.strokeStyle = '#5fd06a'; c.lineWidth = 8; c.beginPath(); c.moveTo(0, h - 2); c.quadraticCurveTo(w * 0.7, h - 12, w - 4, 6); c.stroke();
  });
  // giro della morte: anello di legno e liane
  canvasTex(scene, 'loop', 560, 560, (c, w) => {
    const cx = w / 2, cy = w / 2, R = 250;
    c.lineWidth = 40; c.strokeStyle = '#8a5a3c'; c.beginPath(); c.arc(cx, cy, R, 0, TAU); c.stroke();
    c.lineWidth = 26; c.strokeStyle = '#b07a50'; c.beginPath(); c.arc(cx - 3, cy - 3, R, 0, TAU); c.stroke();
    c.lineWidth = 8; c.strokeStyle = '#5fd06a'; c.beginPath(); c.arc(cx, cy, R - 18, 0, TAU); c.stroke();
    for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; ellipse(c, cx + Math.cos(a) * (R + 18), cy + Math.sin(a) * (R + 18), 12, 6, i % 2 ? '#46bd63' : '#3aa856', a); }
  });
  canvasTex(scene, 'arrivo', 420, 380, (c, w, h) => {
    for (const x of [20, w - 50]) cel(c, () => { c.beginPath(); c.roundRect(x, 60, 30, h - 60, 10); }, '#c98250', '#8a4f2c', { sx: -4, sy: 0, lw: 3 });
    c.save(); c.beginPath(); c.roundRect(0, 10, w, 80, 16); c.clip();
    for (let y = 0; y < 4; y++) for (let x = 0; x < 27; x++) { c.fillStyle = (x + y) % 2 ? '#1b1b22' : '#ffffff'; c.fillRect(x * 16, 10 + y * 20, 16, 20); }
    c.restore();
    c.fillStyle = 'rgba(20,10,0,0.6)'; c.beginPath(); c.roundRect(90, 26, w - 180, 48, 12); c.fill();
    c.font = '700 40px Fredoka, sans-serif'; c.textAlign = 'center'; c.fillStyle = '#ffd23f'; c.fillText('ARRIVO', w / 2, 64);
  });
}

export { canvasTex, cel, ellipse, rng, animeEye, blush };
