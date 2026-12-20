import Phaser from 'phaser';
import { W, H } from '../config.js';

// Effetti in stile anime: polvere, scintille, scritte manga, scossoni, particelle nell'aria.
// Tutto fatto con semplici immagini e tween, così funziona uguale su ogni dispositivo.

export const MANGA = (size, fill = '#fff27a') => ({
  fontFamily: 'Fredoka', fontSize: `${size}px`, fontStyle: '700', color: fill,
  stroke: '#1d2238', strokeThickness: Math.round(size / 5),
});

export function dust(scene, x, y, n = 5, dir = 0) {
  for (let i = 0; i < n; i++) {
    const d = scene.add.image(x + Phaser.Math.Between(-14, 14), y - 6, 'dust').setDepth(25).setScale(0.25 + Math.random() * 0.25).setAlpha(0.9);
    scene.tweens.add({
      targets: d, x: d.x + (dir || Phaser.Math.Between(-1, 1)) * Phaser.Math.Between(20, 60) + Phaser.Math.Between(-20, 20),
      y: d.y - Phaser.Math.Between(8, 30), scale: d.scale * 1.8, alpha: 0, duration: 420 + Math.random() * 200, ease: 'Quad.Out',
      onComplete: () => d.destroy(),
    });
  }
}

export function sparkle(scene, x, y, tint = 0xfff27a, n = 8, depth = 40) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + Math.random() * 0.4;
    const s = scene.add.image(x, y, 'spark').setDepth(depth).setTint(tint).setScale(0.25 + Math.random() * 0.25).setBlendMode(Phaser.BlendModes.ADD);
    const dist = 40 + Math.random() * 40;
    scene.tweens.add({ targets: s, x: x + Math.cos(a) * dist, y: y + Math.sin(a) * dist, angle: 180, scale: 0, duration: 450 + Math.random() * 150, ease: 'Cubic.Out', onComplete: () => s.destroy() });
  }
  const ring = scene.add.image(x, y, 'glow').setDepth(depth - 1).setTint(tint).setBlendMode(Phaser.BlendModes.ADD).setScale(0.2);
  scene.tweens.add({ targets: ring, scale: 1.4, alpha: 0, duration: 380, onComplete: () => ring.destroy() });
}

// scritta manga che "esplode" (BOING!, OPS!, +1)
export function popText(scene, x, y, text, size = 44, fill = '#fff27a', withBurst = true, depth = 45) {
  const items = [];
  if (withBurst) {
    const b = scene.add.image(x, y, 'burst').setDepth(depth - 1).setScale(0.05).setTint(0xfff2a8).setAlpha(0.9);
    scene.tweens.add({ targets: b, scale: 0.28, alpha: 0, angle: 30, duration: 420, onComplete: () => b.destroy() });
    items.push(b);
  }
  const t = scene.add.text(x, y, text, MANGA(size, fill)).setOrigin(0.5).setDepth(depth).setAngle(Phaser.Math.Between(-12, 12)).setScale(0.2);
  scene.tweens.add({ targets: t, scale: 1, duration: 180, ease: 'Back.Out' });
  scene.tweens.add({ targets: t, y: y - 50, alpha: 0, delay: 380, duration: 380, onComplete: () => t.destroy() });
  return t;
}

export function shake(scene, intensity = 0.008, ms = 160) {
  scene.cameras.main.shake(ms, intensity);
}

export function flash(scene, ms = 120, rgb = [255, 255, 255]) {
  scene.cameras.main.flash(ms, rgb[0], rgb[1], rgb[2]);
}

// "hitstop": la fisica si ferma un attimo, come nei colpi d'effetto degli anime
export function hitstop(scene, ms = 70) {
  if (!scene.physics?.world || scene.physics.world.isPaused) return;
  scene.physics.pause();
  scene.time.delayedCall(ms, () => scene.physics.resume());
}

export function speedLine(scene, x, y, dir) {
  const l = scene.add.image(x - dir * 30, y + Phaser.Math.Between(-60, 20), 'speedline').setDepth(18).setAlpha(0.8).setFlipX(dir > 0).setScale(Phaser.Math.FloatBetween(0.5, 1), 1);
  scene.tweens.add({ targets: l, x: l.x - dir * 90, alpha: 0, duration: 260, onComplete: () => l.destroy() });
}

// Particelle che fluttuano nell'aria, legate allo schermo (non al livello).
export class Ambient {
  constructor(scene, { keys, count = 24, depth = 600, tint = null, add = false, rise = false, drift = 40, fall = 50 }) {
    this.scene = scene;
    this.rise = rise;
    this.drift = drift;
    this.fall = fall;
    this.items = [];
    for (let i = 0; i < count; i++) {
      const k = keys[i % keys.length];
      const s = scene.add.image(Math.random() * W, Math.random() * H, k).setScrollFactor(0).setDepth(depth);
      if (tint) s.setTint(tint);
      if (add) s.setBlendMode(Phaser.BlendModes.ADD);
      s.setScale(0.5 + Math.random() * 0.7);
      s.ph = Math.random() * 10;
      s.sp = 0.6 + Math.random() * 0.8;
      this.items.push(s);
    }
  }

  update(time, dt) {
    for (const s of this.items) {
      s.ph += dt * s.sp;
      if (this.rise) {
        s.y -= this.fall * 0.4 * s.sp * dt;
        s.x += Math.sin(s.ph * 1.3) * 18 * dt;
        s.setAlpha(0.4 + Math.sin(s.ph * 3) * 0.35);
      } else {
        s.y += this.fall * s.sp * dt;
        s.x += (Math.sin(s.ph) * this.drift - 25) * dt;
        s.rotation += dt * s.sp * 1.5;
        s.scaleY = Math.abs(Math.cos(s.ph * 1.7)) * 0.8 + 0.2;
      }
      if (s.y > H + 20) { s.y = -20; s.x = Math.random() * W + 100; }
      if (s.y < -20) { s.y = H + 20; s.x = Math.random() * W; }
      if (s.x < -30) s.x = W + 20;
      if (s.x > W + 30) s.x = -20;
    }
  }
}

// raggi di sole che filtrano dall'alto e ondeggiano piano
export function godRays(scene, n = 5, depth = 590) {
  const rays = [];
  for (let i = 0; i < n; i++) {
    const r = scene.add.image(150 + i * 260 + Phaser.Math.Between(-60, 60), -20, 'ray').setOrigin(0.5, 0).setScrollFactor(0).setDepth(depth)
      .setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.18).setAngle(18).setScale(Phaser.Math.FloatBetween(0.8, 1.6), 1.1);
    scene.tweens.add({ targets: r, alpha: { from: 0.08, to: 0.26 }, angle: { from: 15, to: 21 }, duration: 2500 + i * 400, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    rays.push(r);
  }
  return rays;
}
