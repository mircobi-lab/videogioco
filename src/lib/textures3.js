// Disegni per STORMO, TEMPIO e LABIRINTO, nello stesso stile morbido del resto.
import { canvasTex, cel, ellipse, rng } from './textures.js';
import { W, H } from '../config.js';

const TAU = Math.PI * 2;

export function makeRetroTextures(scene) {
  // ---------- STORMO ----------
  canvasTex(scene, 'night', W, H, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#070b2a'); g.addColorStop(0.6, '#1d2a6b'); g.addColorStop(1, '#4a3a7a');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    const r = rng(77);
    for (let i = 0; i < 180; i++) { const s = r() * 2 + 0.5; c.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.7})`; c.fillRect(r() * w, r() * h * 0.8, s, s); }
    const m = c.createRadialGradient(1080, 110, 10, 1080, 110, 140);
    m.addColorStop(0, 'rgba(255,250,220,1)'); m.addColorStop(0.3, 'rgba(255,245,200,0.95)'); m.addColorStop(0.32, 'rgba(255,240,200,0.3)'); m.addColorStop(1, 'rgba(255,240,200,0)');
    c.fillStyle = m; c.fillRect(0, 0, w, h);
    ellipse(c, 1060, 95, 10, 8, 'rgba(200,190,160,0.5)'); ellipse(c, 1095, 125, 14, 11, 'rgba(200,190,160,0.45)');
  });
  canvasTex(scene, 'bubble', 40, 40, (c) => {
    const g = c.createRadialGradient(15, 14, 2, 20, 20, 19);
    g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(0.35, 'rgba(170,230,255,0.5)'); g.addColorStop(0.9, 'rgba(120,200,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0.9)');
    c.fillStyle = g; c.beginPath(); c.arc(20, 20, 18, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 2; c.stroke();
    ellipse(c, 13, 12, 5, 3, 'rgba(255,255,255,0.95)', -0.6);
  });
  canvasTex(scene, 'coconut', 34, 34, (c) => {
    cel(c, () => { c.beginPath(); c.arc(17, 17, 14, 0, TAU); }, '#8a5a34', '#5a361c', { sx: -4, sy: -4, lw: 3, hl: [12, 11, 4, 3] });
    for (const [x, y] of [[13, 13], [21, 13], [17, 20]]) ellipse(c, x, y, 2, 2, '#3a220e');
  });
  canvasTex(scene, 'bush', 160, 100, (c) => {
    for (const [x, y, r] of [[40, 60, 34], [80, 46, 40], [122, 60, 34], [60, 72, 30], [104, 72, 30]]) {
      cel(c, () => { c.beginPath(); c.arc(x, y, r, 0, TAU); }, '#4cbf66', '#237a3c', { sx: -6, sy: -8, lw: 3, hl: [x - r * 0.35, y - r * 0.4, r * 0.35, r * 0.18] });
    }
    for (const [x, y] of [[50, 50], [96, 38], [118, 66]]) ellipse(c, x, y, 5, 5, '#ff5fa2');
  });
  canvasTex(scene, 'heart', 40, 36, (c) => {
    cel(c, () => { c.beginPath(); c.moveTo(20, 33); c.bezierCurveTo(2, 20, 2, 4, 12, 4); c.bezierCurveTo(17, 4, 20, 9, 20, 11); c.bezierCurveTo(20, 9, 23, 4, 28, 4); c.bezierCurveTo(38, 4, 38, 20, 20, 33); c.closePath(); }, '#ff4d6d', '#c2183a', { sx: -3, sy: -4, lw: 2.5, hl: [12, 11, 4, 3] });
  });

  // ---------- TEMPIO ----------
  canvasTex(scene, 'brick', 64, 64, (c, w, h) => {
    c.fillStyle = '#c9a36a'; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(90,60,25,0.55)';
    for (const y of [0, 32]) c.fillRect(0, y, w, 3);
    c.fillRect(0, 0, 3, 32); c.fillRect(32, 0, 3, 32); c.fillRect(16, 32, 3, 32); c.fillRect(48, 32, 3, 32);
    c.fillStyle = 'rgba(255,240,200,0.35)'; c.fillRect(0, 3, w, 4); c.fillRect(0, 35, w, 4);
    const r = rng(3); for (let i = 0; i < 14; i++) ellipse(c, r() * w, r() * h, 2 + r() * 3, 1 + r() * 2, 'rgba(120,85,40,0.35)');
  });
  canvasTex(scene, 'floor', 64, 64, (c, w, h) => {
    c.fillStyle = '#b08a55'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#e8c890'; c.fillRect(0, 0, w, 8);
    c.fillStyle = '#d2ae74'; c.fillRect(0, 8, w, 6);
    c.fillStyle = 'rgba(80,50,20,0.5)'; c.fillRect(0, 14, w, 3); c.fillRect(30, 14, 3, h);
  });
  canvasTex(scene, 'loose', 64, 24, (c, w, h) => {
    c.fillStyle = '#c49c62'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#ecd09a'; c.fillRect(0, 0, w, 6);
    c.strokeStyle = 'rgba(60,35,10,0.8)'; c.lineWidth = 2; c.beginPath(); c.moveTo(8, 6); c.lineTo(22, 16); c.lineTo(34, 8); c.lineTo(48, 18); c.lineTo(58, 10); c.stroke();
  });
  canvasTex(scene, 'temple-bg', W, H, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#3a2a4a'); g.addColorStop(1, '#6a4a3a');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    // muro di fondo a blocchi scuri
    for (let y = 0; y < h; y += 40) for (let x = (y / 40) % 2 ? -40 : 0; x < w; x += 80) {
      c.fillStyle = 'rgba(30,18,10,0.25)'; c.fillRect(x, y, 78, 38);
      c.fillStyle = 'rgba(255,220,170,0.05)'; c.fillRect(x, y, 78, 4);
    }
    // finestre ad arco con il cielo stellato
    const r = rng(9);
    for (const x of [160, 520, 880, 1240]) {
      c.save(); c.beginPath(); c.moveTo(x - 50, 400); c.lineTo(x - 50, 220); c.arc(x, 220, 50, Math.PI, 0); c.lineTo(x + 50, 400); c.closePath(); c.clip();
      const sg = c.createLinearGradient(0, 160, 0, 400); sg.addColorStop(0, '#0a1240'); sg.addColorStop(1, '#3a3a8a'); c.fillStyle = sg; c.fillRect(x - 60, 160, 120, 250);
      for (let i = 0; i < 16; i++) { c.fillStyle = 'rgba(255,255,255,0.8)'; c.fillRect(x - 50 + r() * 100, 170 + r() * 220, 2, 2); }
      c.restore();
      c.lineWidth = 10; c.strokeStyle = '#8a6a44'; c.beginPath(); c.moveTo(x - 50, 400); c.lineTo(x - 50, 220); c.arc(x, 220, 50, Math.PI, 0); c.lineTo(x + 50, 400); c.stroke();
    }
    // colonne
    for (const x of [340, 700, 1060]) {
      const pg = c.createLinearGradient(x - 26, 0, x + 26, 0); pg.addColorStop(0, '#6a4a30'); pg.addColorStop(0.4, '#b08a5a'); pg.addColorStop(1, '#5a3a22');
      c.fillStyle = pg; c.fillRect(x - 26, 60, 52, h);
      c.fillStyle = '#8a6a44'; c.fillRect(x - 36, 50, 72, 18);
    }
  });
  canvasTex(scene, 'spikes', 64, 40, (c) => {
    for (let i = 0; i < 4; i++) cel(c, () => { c.beginPath(); c.moveTo(4 + i * 15, 40); c.lineTo(11 + i * 15, 2); c.lineTo(18 + i * 15, 40); c.closePath(); }, '#e0e4ee', '#8a90a0', { sx: -3, sy: 0, lw: 2 });
  });
  canvasTex(scene, 'gate', 64, 128, (c, w, h) => {
    c.fillStyle = '#4a3a2a'; c.fillRect(0, 0, w, 10);
    for (let x = 6; x < w; x += 13) cel(c, () => { c.beginPath(); c.roundRect(x, 0, 7, h, 3); }, '#9aa0ad', '#5a5f6b', { sx: -2, sy: 0, lw: 1.5 });
    for (const y of [40, 90]) { c.fillStyle = '#6a6f7b'; c.fillRect(0, y, w, 6); }
  });
  canvasTex(scene, 'plate', 64, 14, (c, w, h) => {
    cel(c, () => { c.beginPath(); c.roundRect(4, 2, w - 8, h - 2, 4); }, '#ffd23f', '#c28a10', { sx: 0, sy: -3, lw: 2 });
  });
  canvasTex(scene, 'key', 60, 34, (c) => {
    cel(c, () => { c.beginPath(); c.arc(14, 17, 12, 0, TAU); c.moveTo(20, 17); c.arc(14, 17, 5, 0, TAU, true); }, '#ffd23f', '#d18f10', { sx: -2, sy: -3, lw: 2.5 });
    cel(c, () => { c.beginPath(); c.roundRect(24, 13, 32, 8, 3); c.rect(44, 19, 6, 9); c.rect(36, 19, 5, 7); }, '#ffd23f', '#d18f10', { sx: 0, sy: -2, lw: 2.5 });
  });
  canvasTex(scene, 'exitdoor', 110, 160, (c, w, h) => {
    cel(c, () => { c.beginPath(); c.moveTo(6, h); c.lineTo(6, 55); c.arc(55, 55, 49, Math.PI, 0); c.lineTo(104, h); c.closePath(); }, '#8a5a34', '#5a361c', { sx: -6, sy: -4, lw: 4 });
    c.strokeStyle = 'rgba(40,20,8,0.6)'; c.lineWidth = 3; for (const x of [30, 55, 80]) { c.beginPath(); c.moveTo(x, 20); c.lineTo(x, h); c.stroke(); }
    for (const y of [70, 125]) { c.fillStyle = '#c9ccd6'; c.fillRect(8, y, 94, 7); }
    cel(c, () => { c.beginPath(); c.arc(84, 100, 7, 0, TAU); }, '#ffd23f', '#c28a10', { sx: -1, sy: -1, lw: 2 });
  });
  canvasTex(scene, 'torch', 30, 60, (c) => {
    c.fillStyle = '#5a3a22'; c.fillRect(11, 22, 8, 36);
    cel(c, () => { c.beginPath(); c.roundRect(6, 18, 18, 8, 3); }, '#8a6a44', '#5a3a22', { sx: 0, sy: -2, lw: 1.5 });
  });
  canvasTex(scene, 'flame', 40, 56, (c) => {
    const g = c.createLinearGradient(0, 56, 0, 0); g.addColorStop(0, '#ff6a1f'); g.addColorStop(0.5, '#ffb627'); g.addColorStop(1, '#fff7b0');
    c.fillStyle = g; c.beginPath(); c.moveTo(20, 2); c.quadraticCurveTo(38, 30, 30, 48); c.quadraticCurveTo(20, 58, 10, 48); c.quadraticCurveTo(2, 30, 20, 2); c.fill();
  });

  // ---------- LABIRINTO: muri 64x64 letti pixel per pixel dal raycaster ----------
  canvasTex(scene, 'w-stone', 64, 64, (c, w, h) => {
    c.fillStyle = '#7a7f8c'; c.fillRect(0, 0, w, h);
    const r = rng(21);
    for (let y = 0; y < h; y += 16) for (let x = (y / 16) % 2 ? -16 : 0; x < w; x += 32) {
      const t = 110 + r() * 40; c.fillStyle = `rgb(${t},${t + 4},${t + 16})`; c.fillRect(x + 1, y + 1, 30, 14);
      c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(x + 1, y + 1, 30, 2);
    }
    for (let i = 0; i < 10; i++) { c.fillStyle = 'rgba(90,150,70,0.6)'; c.fillRect(r() * w, r() * h, 4, 2); }
  });
  canvasTex(scene, 'w-jungle', 64, 64, (c, w, h) => {
    c.fillStyle = '#6a5038'; c.fillRect(0, 0, w, h);
    const r = rng(22);
    for (let i = 0; i < 40; i++) { const x = r() * w, y = r() * h; ellipse(c, x, y, 6 + r() * 6, 3 + r() * 3, i % 2 ? '#3aa856' : '#46bd63', r() * 3); }
    c.strokeStyle = '#2a7a3c'; c.lineWidth = 3; for (const x of [10, 34, 54]) { c.beginPath(); c.moveTo(x, 0); c.quadraticCurveTo(x + 8, 32, x - 4, 64); c.stroke(); }
  });
  canvasTex(scene, 'w-crystal', 64, 64, (c, w, h) => {
    c.fillStyle = '#3a2a5a'; c.fillRect(0, 0, w, h);
    const r = rng(23);
    for (let i = 0; i < 9; i++) { const x = r() * w, y = r() * h, s = 6 + r() * 8; c.fillStyle = i % 2 ? '#7fd8ff' : '#b39dff'; c.beginPath(); c.moveTo(x, y - s); c.lineTo(x + s * 0.5, y); c.lineTo(x, y + s); c.lineTo(x - s * 0.5, y); c.closePath(); c.fill(); }
  });
  canvasTex(scene, 'w-door', 64, 64, (c, w, h) => {
    c.fillStyle = '#8a5a34'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#6a4024'; for (const x of [14, 30, 46]) c.fillRect(x, 0, 3, h);
    c.fillStyle = '#c9ccd6'; c.fillRect(0, 14, w, 5); c.fillRect(0, 46, w, 5);
    c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(32, 32, 8, 0, TAU); c.fill(); c.fillStyle = '#3a220e'; c.fillRect(30, 30, 4, 8);
  });
  canvasTex(scene, 'w-exit', 64, 64, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#fff7b0'); g.addColorStop(1, '#ffb627');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = '#3aa856'; c.font = '700 22px sans-serif'; c.textAlign = 'center'; c.fillText('USCITA', 32, 40);
  });
  // lancia-bolle visto in prima persona
  canvasTex(scene, 'blaster', 360, 300, (c) => {
    cel(c, () => { c.beginPath(); c.moveTo(120, 300); c.lineTo(150, 150); c.lineTo(230, 150); c.lineTo(260, 300); c.closePath(); }, '#ff8c1a', '#c2560a', { sx: -10, sy: -6, lw: 4 });
    cel(c, () => { c.beginPath(); c.roundRect(140, 70, 100, 100, 26); }, '#14b8c9', '#0a7a88', { sx: -8, sy: -8, lw: 4, hl: [165, 92, 18, 8] });
    cel(c, () => { c.beginPath(); c.roundRect(165, 20, 50, 70, 16); }, '#ffd23f', '#d18f10', { sx: -5, sy: -5, lw: 4 });
    ellipse(c, 190, 30, 18, 8, '#1b1b22');
    const g = c.createRadialGradient(205, 120, 4, 205, 125, 30); g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(1, 'rgba(150,220,255,0.3)');
    c.fillStyle = g; c.beginPath(); c.arc(205, 125, 22, 0, TAU); c.fill();
  });
}
