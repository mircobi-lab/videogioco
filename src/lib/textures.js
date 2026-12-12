// Tutta la grafica tranne Riky e Leo è disegnata qui con il canvas 2D.
// È un segnaposto pulito: più avanti si può sostituire con disegni veri
// mantenendo gli stessi nomi di texture.
import { W, H } from '../config.js';

const TAU = Math.PI * 2;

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
  const ctx = tex.getContext();
  draw(ctx, w, h);
  tex.refresh();
}

// numeri pseudo-casuali ripetibili, così i livelli sono sempre uguali
function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function ellipse(ctx, x, y, rx, ry, fill, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, TAU);
  ctx.fillStyle = fill;
  ctx.fill();
}

function outlineFill(ctx, fill, line = '#2b1d0e', lw = 5) {
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = lw;
  ctx.strokeStyle = line;
  ctx.lineJoin = 'round';
  ctx.stroke();
}

function eye(ctx, x, y, r, look = 0.35) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); outlineFill(ctx, '#ffffff', '#2b1d0e', 3);
  ellipse(ctx, x + r * look, y + r * 0.1, r * 0.5, r * 0.58, '#1a1a1a');
  ellipse(ctx, x + r * look + r * 0.18, y - r * 0.15, r * 0.17, r * 0.17, '#ffffff');
}

// cresta periodica: la somma di seni con frequenze intere si ripete ogni `w` pixel
function ridge(w, base, amps, seed) {
  const r = rng(seed);
  const ph = amps.map(() => r() * TAU);
  return (x) => base - amps.reduce((s, a, i) => s + a * Math.sin((TAU * (i + 1) * x) / w + ph[i]), 0);
}

function fillRidge(ctx, w, h, f, fill) {
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w; x += 4) ctx.lineTo(x, f(x));
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

export function makeTextures(scene) {
  canvasTex(scene, 'px', 4, 4, (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, 4, 4); });

  // alone morbido per le luci
  canvasTex(scene, 'glow', 128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.35, 'rgba(255,255,255,0.45)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, 128, 128);
  });

  // buio dell'antro: grande velo nero con un buco di luce al centro (la torcia)
  canvasTex(scene, 'dark', W * 2, H * 2, (c, w, h) => {
    c.fillStyle = 'rgba(2,2,6,0.96)';
    c.fillRect(0, 0, w, h);
    c.globalCompositeOperation = 'destination-out';
    const g = c.createRadialGradient(w / 2, h / 2, 40, w / 2, h / 2, 260);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(0.55, 'rgba(0,0,0,0.85)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  });

  // ---------- ANTRO ----------
  canvasTex(scene, 'cave-bg', W, H, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#1d1a22'); g.addColorStop(1, '#2e2722');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    const r = rng(7);
    for (let i = 0; i < 70; i++) {
      const x = r() * w, y = r() * h, rr = 20 + r() * 70;
      ellipse(c, x, y, rr, rr * (0.5 + r() * 0.4), `rgba(${60 + r() * 30},${52 + r() * 20},${48 + r() * 20},0.35)`);
      if (x < rr) ellipse(c, x + w, y, rr, rr * 0.6, 'rgba(70,60,55,0.35)');
      if (x > w - rr) ellipse(c, x - w, y, rr, rr * 0.6, 'rgba(70,60,55,0.35)');
    }
    // stalattiti sullo sfondo
    for (let x = 0; x < w; x += 60 + r() * 50) {
      const len = 40 + r() * 120;
      c.beginPath(); c.moveTo(x - 18, 0); c.lineTo(x + 18, 0); c.lineTo(x, len); c.closePath();
      c.fillStyle = 'rgba(20,16,18,0.8)'; c.fill();
    }
  });

  canvasTex(scene, 'cave-ground', 128, 128, (c, w, h) => {
    c.fillStyle = '#4a3f39'; c.fillRect(0, 0, w, h);
    const r = rng(11);
    for (let i = 0; i < 26; i++) ellipse(c, r() * w, 24 + r() * (h - 24), 6 + r() * 14, 4 + r() * 8, `rgba(${90 + r() * 40},${80 + r() * 30},${70 + r() * 30},0.6)`);
    c.fillStyle = '#7a6b60'; c.fillRect(0, 0, w, 14);
    c.fillStyle = '#5c4f47'; c.fillRect(0, 14, w, 6);
  });

  canvasTex(scene, 'cave-plat', 64, 40, (c, w, h) => {
    c.fillStyle = '#5a4d45'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#8a7a6d'; c.fillRect(0, 0, w, 10);
    c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(0, h - 8, w, 8);
    ellipse(c, 20, 24, 8, 5, 'rgba(120,105,95,0.6)');
    ellipse(c, 48, 28, 6, 4, 'rgba(120,105,95,0.6)');
  });

  canvasTex(scene, 'stalactite', 60, 160, (c, w, h) => {
    c.beginPath(); c.moveTo(0, 0); c.lineTo(w, 0); c.lineTo(w * 0.55, h); c.closePath();
    const g = c.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, '#3a322d'); g.addColorStop(0.5, '#6d5f55'); g.addColorStop(1, '#3a322d');
    c.fillStyle = g; c.fill();
  });

  canvasTex(scene, 'crystal', 48, 64, (c) => {
    const shard = (pts, fill) => {
      c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath();
      outlineFill(c, fill, '#0d3b66', 3);
    };
    shard([[24, 2], [34, 22], [30, 60], [18, 60], [14, 22]], '#7fd8ff');
    shard([[10, 24], [17, 34], [16, 60], [6, 60], [3, 34]], '#4fb3e8');
    shard([[38, 28], [45, 38], [42, 60], [32, 60], [31, 38]], '#4fb3e8');
    c.fillStyle = 'rgba(255,255,255,0.7)'; c.fillRect(21, 12, 4, 30);
  });

  canvasTex(scene, 'mushroom', 40, 40, (c) => {
    c.fillStyle = '#e8e0c8'; c.fillRect(16, 18, 8, 20);
    c.beginPath(); c.arc(20, 20, 16, Math.PI, 0); c.closePath(); outlineFill(c, '#b388ff', '#4a148c', 3);
    ellipse(c, 13, 13, 3, 3, '#ede7f6'); ellipse(c, 25, 10, 3, 3, '#ede7f6');
  });

  // ---------- FORESTA ----------
  canvasTex(scene, 'sky', W, H, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#5ec8f2'); g.addColorStop(0.6, '#bfeaf5'); g.addColorStop(1, '#fff3c4');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    const r = rng(3);
    for (let i = 0; i < 6; i++) {
      const x = r() * w, y = 60 + r() * 180;
      for (let k = 0; k < 5; k++) ellipse(c, x + k * 26 - 50, y + Math.sin(k) * 8, 40, 24, 'rgba(255,255,255,0.85)');
    }
  });

  canvasTex(scene, 'far', W, H, (c, w, h) => {
    fillRidge(c, w, h, ridge(w, 430, [30, 22, 10], 21), '#8fbcc9');
    // vulcano con il fumo
    c.beginPath(); c.moveTo(560, 470); c.lineTo(760, 210); c.lineTo(820, 210); c.lineTo(1020, 470); c.closePath();
    c.fillStyle = '#7a8fa3'; c.fill();
    c.beginPath(); c.moveTo(760, 210); c.lineTo(820, 210); c.lineTo(805, 230); c.lineTo(775, 230); c.closePath();
    c.fillStyle = '#ff8a50'; c.fill();
    for (let i = 0; i < 6; i++) ellipse(c, 790 + i * 14, 180 - i * 28, 26 + i * 6, 20 + i * 4, `rgba(230,230,235,${0.75 - i * 0.1})`);
    fillRidge(c, w, h, ridge(w, 500, [24, 16, 8], 22), '#76a99a');
  });

  canvasTex(scene, 'mid', W, H, (c, w, h) => {
    const f = ridge(w, 520, [26, 18, 9, 5], 31);
    fillRidge(c, w, h, f, '#4f8f5a');
    const r = rng(32);
    for (let x = 0; x < w; x += 70 + r() * 60) {
      const y = f(x) + 10, th = 120 + r() * 120;
      c.fillStyle = '#3d6b3f'; c.fillRect(x - 6, y - th, 12, th);
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * TAU;
        ellipse(c, x + Math.cos(a) * 34, y - th + Math.sin(a) * 10, 44, 14, '#3f7d48', a);
      }
    }
  });

  canvasTex(scene, 'near', W, H, (c, w, h) => {
    const r = rng(41);
    const draw = (x) => {
      const th = 380 + r() * 160;
      c.fillStyle = '#5d4030'; c.fillRect(x - 16, h - th, 32, th);
      for (let k = 0; k < 8; k++) {
        const a = -Math.PI + (k / 7) * Math.PI;
        ellipse(c, x + Math.cos(a) * 80, h - th + 20 + Math.sin(a) * -30, 100, 26, k % 2 ? '#2e7d32' : '#388e3c', a + Math.PI / 2 + Math.PI / 2);
      }
    };
    draw(180); draw(760); draw(1180);
    // felci in basso
    for (let x = 0; x < w; x += 90) ellipse(c, x, h - 10, 70, 34, '#2e6b2f');
  });

  canvasTex(scene, 'grass', 128, 128, (c, w, h) => {
    c.fillStyle = '#8d5a3b'; c.fillRect(0, 0, w, h);
    const r = rng(51);
    for (let i = 0; i < 18; i++) ellipse(c, r() * w, 40 + r() * 80, 6 + r() * 10, 4 + r() * 6, 'rgba(110,70,45,0.8)');
    c.fillStyle = '#5bb04a'; c.fillRect(0, 0, w, 26);
    c.fillStyle = '#7ccc5e'; c.fillRect(0, 0, w, 10);
    for (let x = 0; x < w; x += 16) {
      c.beginPath(); c.moveTo(x, 26); c.lineTo(x + 8, 36); c.lineTo(x + 16, 26); c.closePath();
      c.fillStyle = '#5bb04a'; c.fill();
    }
  });

  canvasTex(scene, 'log', 64, 40, (c, w, h) => {
    c.fillStyle = '#8b5a2b'; c.fillRect(0, 4, w, h - 8);
    c.fillStyle = '#a8743e'; c.fillRect(0, 4, w, 8);
    c.strokeStyle = '#5d3a1a'; c.lineWidth = 2;
    for (let x = 8; x < w; x += 20) { c.beginPath(); c.moveTo(x, 14); c.lineTo(x + 10, 30); c.stroke(); }
    c.fillStyle = '#6fbf4a'; c.fillRect(0, 0, w, 6);
  });

  const fruit = (key, body, leaf) => canvasTex(scene, key, 44, 48, (c) => {
    c.beginPath(); c.arc(22, 28, 17, 0, TAU); outlineFill(c, body, '#5b2c0f', 3);
    ellipse(c, 15, 22, 5, 7, 'rgba(255,255,255,0.55)');
    c.fillStyle = '#5d3a1a'; c.fillRect(20, 5, 4, 9);
    ellipse(c, 30, 9, 9, 4, leaf, -0.4);
  });
  fruit('fruit0', '#ff7043', '#43a047');
  fruit('fruit1', '#ffca28', '#43a047');
  fruit('fruit2', '#ec407a', '#2e7d32');

  canvasTex(scene, 'star', 28, 28, (c) => {
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? 6 : 13;
      c.lineTo(14 + Math.cos(a) * rr, 14 + Math.sin(a) * rr);
    }
    c.closePath(); outlineFill(c, '#ffeb3b', '#f57f17', 2);
  });

  // Trici: triceratopo verde, goffo e sorridente (guarda a destra)
  canvasTex(scene, 'trici', 240, 160, (c) => {
    c.beginPath(); c.moveTo(40, 92); c.quadraticCurveTo(-4, 110, 6, 128); c.quadraticCurveTo(40, 116, 70, 116); outlineFill(c, '#7cb342');
    [[66, 120], [96, 124], [128, 124], [154, 120]].forEach(([x, y]) => { c.beginPath(); c.roundRect(x - 12, y - 10, 24, 34, 8); outlineFill(c, '#689f38'); });
    c.beginPath(); c.ellipse(112, 98, 72, 44, 0, 0, TAU); outlineFill(c, '#7cb342');
    ellipse(c, 112, 112, 52, 22, '#c5e1a5');
    [[90, 70], [120, 62], [148, 72]].forEach(([x, y]) => ellipse(c, x, y, 10, 7, '#558b2f'));
    c.beginPath(); c.arc(176, 70, 40, Math.PI * 0.95, Math.PI * 2.05); outlineFill(c, '#ffb74d');
    c.beginPath(); c.ellipse(190, 88, 36, 28, 0, 0, TAU); outlineFill(c, '#8bc34a');
    const horn = (x, y, dx, dy) => { c.beginPath(); c.moveTo(x - 6, y); c.lineTo(x + dx, y + dy); c.lineTo(x + 6, y); c.closePath(); outlineFill(c, '#fffde7', '#2b1d0e', 3); };
    horn(186, 64, 14, -30); horn(204, 64, 18, -28); horn(220, 86, 18, -8);
    eye(c, 196, 80, 11);
    c.beginPath(); c.arc(206, 98, 12, 0.15 * Math.PI, 0.8 * Math.PI); c.lineWidth = 4; c.strokeStyle = '#2b1d0e'; c.stroke();
    ellipse(c, 184, 98, 6, 4, 'rgba(255,120,120,0.6)');
  });

  // Rexy: piccolo T-rex arancione con le braccine corte
  canvasTex(scene, 'rexy', 200, 210, (c) => {
    c.beginPath(); c.moveTo(70, 130); c.quadraticCurveTo(10, 150, 4, 190); c.quadraticCurveTo(50, 170, 90, 160); outlineFill(c, '#ff8a3d');
    [[78, 178], [118, 178]].forEach(([x, y]) => { c.beginPath(); c.roundRect(x - 14, y - 18, 28, 34, 8); outlineFill(c, '#f4772a'); ellipse(c, x + 6, y + 16, 18, 8, '#f4772a'); });
    c.beginPath(); c.ellipse(100, 130, 50, 56, 0, 0, TAU); outlineFill(c, '#ff8a3d');
    ellipse(c, 108, 140, 30, 38, '#ffe0b2');
    c.beginPath(); c.ellipse(130, 62, 56, 42, -0.1, 0, TAU); outlineFill(c, '#ff9a4d');
    c.beginPath(); c.moveTo(118, 82); c.quadraticCurveTo(150, 100, 184, 76); c.lineWidth = 4; c.strokeStyle = '#2b1d0e'; c.stroke();
    [[140, 88], [160, 86]].forEach(([x, y]) => { c.beginPath(); c.moveTo(x, y); c.lineTo(x + 5, y + 9); c.lineTo(x + 10, y); c.closePath(); outlineFill(c, '#ffffff', '#2b1d0e', 2); });
    eye(c, 140, 50, 14, 0.4);
    ellipse(c, 176, 56, 4, 3, '#2b1d0e');
    [[128, 112], [140, 116]].forEach(([x, y]) => { c.beginPath(); c.roundRect(x, y, 16, 8, 4); outlineFill(c, '#ff8a3d', '#2b1d0e', 3); });
    [[96, 24], [112, 18], [128, 18]].forEach(([x, y]) => ellipse(c, x, y + 4, 7, 6, '#e65100'));
  });

  // Ptero: pterodattilo viola, due fotogrammi per il battito d'ali
  const ptero = (key, up) => canvasTex(scene, key, 220, 140, (c) => {
    const wy = up ? 10 : 120;
    c.beginPath(); c.moveTo(80, 70); c.lineTo(20, wy); c.lineTo(110, 78); c.closePath(); outlineFill(c, '#9575cd');
    c.beginPath(); c.moveTo(120, 70); c.lineTo(190, wy); c.lineTo(110, 80); c.closePath(); outlineFill(c, '#7e57c2');
    c.beginPath(); c.ellipse(108, 76, 34, 20, 0, 0, TAU); outlineFill(c, '#b39ddb');
    c.beginPath(); c.moveTo(138, 62); c.lineTo(214, 74); c.lineTo(138, 82); c.closePath(); outlineFill(c, '#ffcc80');
    c.beginPath(); c.moveTo(128, 56); c.lineTo(96, 38); c.lineTo(136, 64); c.closePath(); outlineFill(c, '#7e57c2');
    eye(c, 136, 66, 9, 0.4);
  });
  ptero('ptero0', true);
  ptero('ptero1', false);

  canvasTex(scene, 'nest', 220, 80, (c) => {
    c.beginPath(); c.ellipse(110, 46, 104, 30, 0, 0, TAU); outlineFill(c, '#a1887f', '#4e342e', 4);
    c.strokeStyle = '#6d4c41'; c.lineWidth = 3;
    for (let i = 0; i < 14; i++) { c.beginPath(); c.moveTo(14 + i * 14, 30 + (i % 3) * 8); c.lineTo(30 + i * 14, 60 - (i % 2) * 10); c.stroke(); }
  });

  canvasTex(scene, 'egg', 110, 140, (c) => {
    c.beginPath(); c.ellipse(55, 76, 48, 60, 0, 0, TAU); outlineFill(c, '#fff8e1', '#4e342e', 4);
    [[36, 54, 10], [70, 80, 13], [46, 104, 8], [76, 40, 7]].forEach(([x, y, r]) => ellipse(c, x, y, r, r * 0.8, '#81c784'));
    ellipse(c, 38, 40, 8, 14, 'rgba(255,255,255,0.8)');
  });

  canvasTex(scene, 'baby', 110, 90, (c) => {
    c.beginPath(); c.ellipse(55, 50, 40, 34, 0, 0, TAU); outlineFill(c, '#aed581');
    eye(c, 40, 42, 10, 0.2); eye(c, 70, 42, 10, -0.1);
    c.beginPath(); c.arc(55, 58, 10, 0.1 * Math.PI, 0.9 * Math.PI); c.lineWidth = 3; c.strokeStyle = '#2b1d0e'; c.stroke();
    // guscio rotto in testa
    c.beginPath(); c.moveTo(22, 26); c.lineTo(34, 8); c.lineTo(44, 22); c.lineTo(56, 4); c.lineTo(68, 22); c.lineTo(78, 8); c.lineTo(88, 26); c.closePath();
    outlineFill(c, '#fff8e1', '#4e342e', 3);
  });
}
