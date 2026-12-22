import Phaser from 'phaser';
import { W, H, HEROES, other } from '../config.js';
import { Controls } from './controls.js';
import { sfx } from './sfx.js';
import { dust, sparkle, popText, speedLine } from './fx.js';

export const FONT = 'Fredoka';
export const textStyle = (size, color = '#ffffff') => ({
  fontFamily: FONT,
  fontSize: `${size}px`,
  fontStyle: '600',
  color,
  stroke: '#2b1a12',
  strokeThickness: Math.max(4, Math.round(size / 7)),
  align: 'center',
});

const TRAIL_STEP = 6; // pixel tra un punto e l'altro della scia
const TRAIL_GAP = 16; // quanti punti indietro cammina chi segue

// Scena base condivisa dai livelli: eroe scelto, compagno che segue,
// comandi, telecamera, punteggio, dialoghi ed effetti.
export class Level extends Phaser.Scene {
  setupLevel({ worldW, startX, groundY, hudIcon }) {
    this.worldW = worldW;
    this.groundY = groundY;
    this.physics.world.setBounds(0, -400, worldW, H + 600);

    this.heroKey = this.registry.get('hero') || 'riky';
    this.buddyKey = other(this.heroKey);
    this.hero = HEROES[this.heroKey];
    this.controls = new Controls(this, this.hero.color);
    this.score = this.registry.get(hudIcon) ?? 0;
    this.hudKey = hudIcon;

    // ombre morbide a terra sotto i personaggi
    this.shadows = {};
    this.chars = {};
    for (const key of [this.buddyKey, this.heroKey]) {
      this.shadows[key] = this.add.ellipse(startX, groundY, 70, 16, 0x000000, 0.28).setDepth(17);
      this.chars[key] = this.add.image(startX - (key === this.buddyKey ? 90 : 0), groundY, key)
        .setOrigin(0.5, 1).setScale(HEROES[key].scale).setDepth(key === this.heroKey ? 20 : 19);
    }

    // il "pedone" fisico invisibile: l'eroe sta sempre sopra di lui
    this.pawn = this.physics.add.image(startX, groundY - 80, 'px').setVisible(false);
    this.pawn.body.setCollideWorldBounds(true);
    this.pawn.body.setSize(this.hero.body.w, this.hero.body.h, true);
    this.physics.add.collider(this.pawn, this.solids);

    this.trail = [];
    for (let i = 0; i < TRAIL_GAP + 2; i++) this.trail.push({ x: Phaser.Math.Linear(startX - 90, startX, i / (TRAIL_GAP + 1)), y: groundY });
    this.facing = 1;
    this.lastGround = 0;
    this.jumpBuffer = 0;
    this.knockUntil = 0;
    this.hurtUntil = 0;
    this.wasAir = false;
    this.safe = { x: startX, y: groundY - 80 };

    const cam = this.cameras.main;
    cam.setBounds(0, 0, worldW, H);
    cam.startFollow(this.pawn, true, 0.12, 0.12);
    cam.setDeadzone(160, 120);

    // punteggio in alto a sinistra, su una piastrina
    const plate = this.add.graphics().setScrollFactor(0).setDepth(999);
    plate.fillStyle(0x1a0f08, 0.45).fillRoundedRect(16, 18, 150, 64, 32);
    plate.lineStyle(3, 0xffffff, 0.6).strokeRoundedRect(16, 18, 150, 64, 32);
    this.hudIcon = this.add.image(54, 50, hudIcon === 'crystals' ? 'crystal' : 'fruit0').setScrollFactor(0).setDepth(1000).setScale(0.8);
    this.hudText = this.add.text(88, 50, String(this.score), textStyle(40)).setOrigin(0, 0.5).setScrollFactor(0).setDepth(1000);

    this.dialog = null;
    this.dialogQueue = [];
  }

  get leader() { return this.chars[this.heroKey]; }
  get follower() { return this.chars[this.buddyKey]; }

  addScore(n = 1) {
    this.score += n;
    this.registry.set(this.hudKey, this.score);
    this.hudText.setText(String(this.score));
    this.tweens.add({ targets: this.hudIcon, scale: { from: 1.15, to: 0.8 }, duration: 250, ease: 'Back.Out' });
    this.tweens.add({ targets: this.hudText, scale: { from: 1.35, to: 1 }, duration: 250, ease: 'Back.Out' });
  }

  // un oggetto raccolto: scintille, "+1" e volo verso il punteggio
  collect(img) {
    sfx.collect();
    sparkle(this, img.x, img.y, this.hudKey === 'crystals' ? 0x9ff0ff : 0xfff27a, 8);
    popText(this, img.x, img.y - 30, '+1', 34, '#ffffff', false);
    const cam = this.cameras.main;
    img.setScrollFactor(0).setPosition(img.x - cam.scrollX, img.y - cam.scrollY).setDepth(1001);
    this.tweens.killTweensOf(img);
    if (img.glow) img.glow.destroy();
    this.tweens.add({
      targets: img, x: 54, y: 50, scale: 0.4, duration: 450, ease: 'Cubic.In',
      onComplete: () => { img.destroy(); this.addScore(1); },
    });
  }

  // Dialogo come nei cartoni: riquadro in alto con il ritratto di chi parla
  // e il testo che compare lettera per lettera. who: 'hero' o 'buddy'.
  talk(who, text, ms = 2600) {
    this.dialogQueue.push({ who, text, ms });
    if (!this.dialog) this._nextDialog();
  }

  _nextDialog() {
    const item = this.dialogQueue.shift();
    if (!item) { this.dialog = null; return; }
    const key = item.who === 'hero' ? this.heroKey : this.buddyKey;
    const info = HEROES[key];
    const bw = 720, bh = 112, x0 = W / 2 - bw / 2 + 40;
    const c = this.add.container(0, -160).setScrollFactor(0).setDepth(1100);
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.25).fillRoundedRect(x0 + 6, 26, bw, bh, 26);
    g.fillStyle(0x1a0f08, 0.82).fillRoundedRect(x0, 20, bw, bh, 26);
    g.lineStyle(4, 0xffffff, 0.85).strokeRoundedRect(x0, 20, bw, bh, 26);
    g.fillStyle(info.color, 1).fillCircle(x0 + 8, 76, 62);
    g.lineStyle(5, 0xffffff, 1).strokeCircle(x0 + 8, 76, 62);
    const face = this.add.image(x0 + 8, 76, `${key}-face`).setScale(0.52);
    const tag = this.add.text(x0 + 82, 20, info.name, { ...textStyle(24, '#ffffff'), stroke: info.css, strokeThickness: 8 }).setOrigin(0, 0.5);
    const t = this.add.text(x0 + 84, 44, '', { ...textStyle(27, '#ffffff'), align: 'left', strokeThickness: 0, wordWrap: { width: bw - 110 } });
    c.add([g, face, tag, t]);
    this.dialog = c;
    this.tweens.add({ targets: c, y: 0, duration: 260, ease: 'Back.Out' });
    let i = 0;
    const typer = this.time.addEvent({ delay: 28, repeat: item.text.length - 1, callback: () => { i++; t.setText(item.text.slice(0, i)); } });
    this.time.delayedCall(item.ms + item.text.length * 28, () => {
      typer.remove();
      this.tweens.add({ targets: c, y: -160, duration: 200, ease: 'Quad.In', onComplete: () => { c.destroy(); this._nextDialog(); } });
    });
  }

  // urto contro un animale: nessun danno, solo una spinta e un lampeggio
  knockBack(fromX) {
    const now = this.time.now;
    if (now < this.hurtUntil) return;
    sfx.bump();
    popText(this, this.pawn.x, this.pawn.body.top - 20, 'OPS!', 34, '#ffffff');
    this.cameras.main.shake(120, 0.005);
    const dir = this.pawn.x < fromX ? -1 : 1;
    this.pawn.body.setVelocity(dir * 430, -430);
    this.knockUntil = now + 350;
    this.hurtUntil = now + 1200;
  }

  bounce(v = 900) {
    this.pawn.body.setVelocityY(-v);
  }

  updateHeroes(time, delta) {
    const c = this.controls;
    c.update();
    const body = this.pawn.body;
    const hero = this.hero;
    const onGround = body.blocked.down || body.touching.down;
    if (onGround) {
      this.lastGround = time;
      if (time - (this._safeAt || 0) > 500) { this.safe = { x: this.pawn.x, y: this.pawn.y }; this._safeAt = time; }
    }

    if (time > this.knockUntil) {
      // velocità proporzionale all'asse (inclinazione o levetta), piena con tasti e croce
      const target = hero.run * Phaser.Math.Clamp(c.axis * 1.4, -1, 1);
      body.setVelocityX(Phaser.Math.Linear(body.velocity.x, target, onGround ? (this.lerpGround ?? 0.25) : (this.lerpAir ?? 0.12)));
      if (c.axis < -0.1) this.facing = -1;
      if (c.axis > 0.1) this.facing = 1;
    }

    if (c.jumpPressed) this.jumpBuffer = time;
    if (time - this.jumpBuffer < 130 && time - this.lastGround < 110) {
      body.setVelocityY(-hero.jump);
      this.jumpBuffer = 0;
      this.lastGround = 0;
      sfx.jump();
      dust(this, this.pawn.x, body.bottom, 4);
    }
    if (!c.jumpHeld && body.velocity.y < -380) body.setVelocityY(body.velocity.y * 0.85);

    const L = this.leader;
    const base = hero.scale;
    // atterraggio: polvere e schiacciamento
    if (onGround && this.wasAir) {
      dust(this, this.pawn.x, body.bottom, 5);
      this.tweens.add({ targets: L, scaleX: base * 1.12, scaleY: base * 0.86, duration: 80, yoyo: true });
    }
    this.wasAir = !onGround;

    if (this.pawn.y > H + 150) {
      body.reset(this.safe.x, this.safe.y);
      this.hurtUntil = time + 1000;
    }

    // --- aspetto dell'eroe ---
    const moving = Math.abs(body.velocity.x) > 30;
    L.x = this.pawn.x;
    L.y = body.bottom;
    L.setFlipX(this.facing < 0);
    if (L.originY !== 1) L.setOrigin(0.5, 1);
    if (!onGround && this.spinJump) {
      // salto a palla che gira, per la modalità veloce
      L.setOrigin(0.5, 0.55);
      L.y = body.center.y;
      L.rotation += this.facing * delta * 0.022;
      L.setScale(base * 0.92);
    } else if (!onGround) {
      L.rotation = Phaser.Math.Linear(L.rotation, this.facing * 0.12, 0.2);
      if (!this.tweens.isTweening(L)) L.setScale(base * 0.95, base * 1.05);
    } else if (moving) {
      L.rotation = Math.sin(time * 0.022) * 0.08;
      L.y -= Math.abs(Math.sin(time * 0.022)) * 7;
      if (!this.tweens.isTweening(L)) L.setScale(base);
      // linee di velocità quando si corre forte (Leo è il più veloce)
      if (Math.abs(body.velocity.x) > 300 && Math.random() < 0.35) speedLine(this, L.x, L.y - 70, Math.sign(body.velocity.x));
    } else {
      L.rotation = Phaser.Math.Linear(L.rotation, 0, 0.3);
      if (!this.tweens.isTweening(L)) L.setScale(base, base * (1 + Math.sin(time * 0.004) * 0.015));
    }
    if (onGround && Math.abs(L.rotation) > 0.5) L.rotation = 0;
    L.setAlpha(time < this.hurtUntil ? (Math.floor(time / 90) % 2 ? 0.45 : 1) : 1);

    this.pushTrail(this.pawn.x, body.bottom);
    this.updateFollower(time, body.bottom);
  }

  // scia che il compagno segue (rot: inclinazione, usata nel giro della morte)
  pushTrail(x, y, rot = null) {
    const last = this.trail[this.trail.length - 1];
    if (Phaser.Math.Distance.Between(last.x, last.y, x, y) >= TRAIL_STEP) {
      this.trail.push({ x, y, rot });
      if (this.trail.length > TRAIL_GAP + 40) this.trail.shift();
    }
  }

  updateFollower(time, leaderBottom) {
    const L = this.leader;
    const tgt = this.trail[Math.max(0, this.trail.length - 1 - TRAIL_GAP)];
    const F = this.follower;
    const dx = tgt.x - F.x;
    F.x += dx * 0.3;
    F.y += (tgt.y - F.y) * 0.35;
    if (tgt.rot !== null && tgt.rot !== undefined) {
      F.x = tgt.x; F.y = tgt.y; F.rotation = tgt.rot; F.setFlipX(false);
    } else if (Math.abs(dx) > 1.5) {
      F.setFlipX(dx < 0);
      F.rotation = Math.sin(time * 0.022 + 1.4) * 0.08;
      F.y -= Math.abs(Math.sin(time * 0.022 + 1.4)) * 5;
    } else {
      F.rotation = Phaser.Math.Linear(F.rotation, 0, 0.3);
    }

    // ombre a terra: più piccole e chiare quando si è in aria
    for (const [key, img] of [[this.heroKey, L], [this.buddyKey, F]]) {
      const sh = this.shadows[key];
      const gy = key === this.heroKey ? this._groundBelow(L.x, leaderBottom) : Math.max(img.y, this._groundBelow(img.x, img.y));
      const h = Math.max(0, gy - img.y);
      sh.setPosition(img.x, gy).setScale(Math.max(0.4, 1 - h / 300), 1).setAlpha(Math.max(0.08, 0.28 - h / 900));
    }
  }

  // quota del terreno sotto un punto (per l'ombra in salto)
  _groundBelow(x, y) {
    let best = this.groundY;
    for (const s of this.solids.getChildren()) {
      const b = s.body;
      if (x >= b.left && x <= b.right && b.top >= y - 2 && b.top < best) best = b.top;
    }
    return best;
  }

  // collisione semplice rettangolo-rettangolo con il corpo dell'eroe
  hits(rect) {
    const b = this.pawn.body;
    return b.right > rect.left && b.left < rect.right && b.bottom > rect.top && b.top < rect.bottom;
  }
}
