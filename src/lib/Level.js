import Phaser from 'phaser';
import { W, H } from '../config.js';
import { Controls } from './controls.js';
import { sfx } from './sfx.js';

export const FONT = 'Fredoka';
export const textStyle = (size, color = '#ffffff') => ({
  fontFamily: FONT,
  fontSize: `${size}px`,
  fontStyle: '600',
  color,
  stroke: '#2b1d0e',
  strokeThickness: Math.max(4, Math.round(size / 7)),
  align: 'center',
});

// Dati dei due esploratori: altezza a schermo e dimensioni del corpo fisico.
const HEROES = {
  riky: { scale: 0.5, body: { w: 52, h: 150 }, name: 'Riky' },
  leo: { scale: 0.5, body: { w: 48, h: 126 }, name: 'Leo' },
};

const RUN = 330;
const JUMP = 830;
const TRAIL_STEP = 6; // pixel tra un punto e l'altro della scia
const TRAIL_GAP = 15; // quanti punti indietro cammina chi segue

// Scena base condivisa dai livelli: personaggi, comandi, telecamera, punteggio.
export class Level extends Phaser.Scene {
  setupLevel({ worldW, startX, groundY, hudIcon }) {
    this.worldW = worldW;
    this.groundY = groundY;
    this.physics.world.setBounds(0, -400, worldW, H + 600);
    this.controls = new Controls(this);
    this.score = this.registry.get(hudIcon) ?? 0;
    this.hudKey = hudIcon;

    this.chars = {};
    for (const key of ['leo', 'riky']) {
      this.chars[key] = this.add.image(startX - (key === 'leo' ? 90 : 0), groundY, key)
        .setOrigin(0.5, 1).setScale(HEROES[key].scale).setDepth(key === 'riky' ? 20 : 19);
    }
    this.leaderKey = 'riky';

    // il "pedone" fisico invisibile: chi guidi sta sempre sopra di lui
    this.pawn = this.physics.add.image(startX, groundY - 80, 'px').setVisible(false);
    this.pawn.body.setCollideWorldBounds(true);
    this._fitBody();
    this.physics.add.collider(this.pawn, this.solids);

    this.trail = [];
    this._resetTrail(this.chars.leo.x, startX);
    this.facing = 1;
    this.lastGround = 0;
    this.jumpBuffer = 0;
    this.knockUntil = 0;
    this.hurtUntil = 0;
    this.safe = { x: startX, y: groundY - 80 };

    const cam = this.cameras.main;
    cam.setBounds(0, 0, worldW, H);
    cam.startFollow(this.pawn, true, 0.12, 0.12);
    cam.setDeadzone(160, 120);

    // punteggio in alto a sinistra
    this.hudIcon = this.add.image(54, 50, hudIcon === 'crystals' ? 'crystal' : 'fruit0').setScrollFactor(0).setDepth(1000).setScale(0.9);
    this.hudText = this.add.text(88, 50, String(this.score), textStyle(40)).setOrigin(0, 0.5).setScrollFactor(0).setDepth(1000);

    this.bubble = null;
    this.events.once('shutdown', () => { this.bubble = null; });
  }

  get leader() { return this.chars[this.leaderKey]; }
  get followerKey() { return this.leaderKey === 'riky' ? 'leo' : 'riky'; }
  get follower() { return this.chars[this.followerKey]; }

  _fitBody() {
    const b = HEROES[this.leaderKey].body;
    this.pawn.body.setSize(b.w, b.h, true);
  }

  _resetTrail(fromX, toX) {
    this.trail = [];
    const n = TRAIL_GAP + 2;
    for (let i = 0; i < n; i++) {
      this.trail.push({ x: Phaser.Math.Linear(fromX, toX, i / (n - 1)), y: this.groundY });
    }
  }

  addScore(n = 1) {
    this.score += n;
    this.registry.set(this.hudKey, this.score);
    this.hudText.setText(String(this.score));
    this.tweens.add({ targets: [this.hudIcon, this.hudText], scale: { from: 1.35, to: 1 }, duration: 250, ease: 'Back.Out' });
  }

  // un oggetto raccolto vola verso il punteggio
  collect(img) {
    sfx.collect();
    const cam = this.cameras.main;
    img.setScrollFactor(0).setPosition(img.x - cam.scrollX, img.y - cam.scrollY).setDepth(1001);
    this.tweens.killTweensOf(img);
    this.tweens.add({
      targets: img, x: 54, y: 50, scale: 0.5, duration: 450, ease: 'Cubic.In',
      onComplete: () => { img.destroy(); this.addScore(1); },
    });
  }

  // fumetto sopra la testa di un personaggio
  say(who, text, ms = 2200) {
    if (this.bubble) this.bubble.destroy();
    const t = this.add.text(0, 0, text, { ...textStyle(26, '#2b1d0e'), stroke: '#ffffff', strokeThickness: 0, wordWrap: { width: 360 } }).setOrigin(0.5);
    const w = t.width + 36, h = t.height + 24;
    const g = this.add.graphics();
    g.fillStyle(0xffffff, 1).lineStyle(4, 0x2b1d0e, 1);
    g.fillRoundedRect(-w / 2, -h / 2, w, h, 18).strokeRoundedRect(-w / 2, -h / 2, w, h, 18);
    g.fillTriangle(-10, h / 2 - 2, 12, h / 2 - 2, -2, h / 2 + 18);
    g.lineBetween(-10, h / 2, -2, h / 2 + 18).lineBetween(12, h / 2, -2, h / 2 + 18);
    const c = this.add.container(0, 0, [g, t]).setDepth(900).setScale(0);
    c.who = who;
    c.h = h;
    this.bubble = c;
    this.tweens.add({ targets: c, scale: 1, duration: 220, ease: 'Back.Out' });
    this.time.delayedCall(ms, () => {
      if (this.bubble !== c) return;
      this.tweens.add({ targets: c, scale: 0, duration: 160, onComplete: () => { c.destroy(); if (this.bubble === c) this.bubble = null; } });
    });
  }

  swap() {
    const f = this.follower;
    const old = this.leader;
    sfx.swap();
    this.leaderKey = this.followerKey;
    this.pawn.body.reset(f.x, f.y - HEROES[this.leaderKey].body.h / 2 - 2);
    this._fitBody();
    this._resetTrail(old.x, f.x);
    this.leader.setDepth(20);
    old.setDepth(19);
    this.tweens.add({ targets: this.leader, scaleX: { from: 0.6, to: HEROES[this.leaderKey].scale }, scaleY: { from: 0.4, to: HEROES[this.leaderKey].scale }, duration: 260, ease: 'Back.Out' });
    this.cameras.main.startFollow(this.pawn, true, 0.12, 0.12);
  }

  // urto contro un animale: nessun danno, solo una spinta e un lampeggio
  knockBack(fromX) {
    const now = this.time.now;
    if (now < this.hurtUntil) return;
    sfx.bump();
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
    const onGround = body.blocked.down || body.touching.down;
    if (onGround) {
      this.lastGround = time;
      if (time - (this._safeAt || 0) > 500) { this.safe = { x: this.pawn.x, y: this.pawn.y }; this._safeAt = time; }
    }

    if (c.swapPressed) this.swap();

    if (time > this.knockUntil) {
      const target = c.left ? -RUN : c.right ? RUN : 0;
      body.setVelocityX(Phaser.Math.Linear(body.velocity.x, target, onGround ? 0.25 : 0.12));
      if (c.left) this.facing = -1;
      if (c.right) this.facing = 1;
    }

    if (c.jumpPressed) this.jumpBuffer = time;
    const canJump = time - this.lastGround < 110;
    if (time - this.jumpBuffer < 130 && canJump) {
      body.setVelocityY(-JUMP);
      this.jumpBuffer = 0;
      this.lastGround = 0;
      sfx.jump();
    }
    // salto più basso se si lascia subito il tasto
    if (!c.jumpHeld && body.velocity.y < -380) body.setVelocityY(body.velocity.y * 0.85);

    // rete di sicurezza: se si cade fuori dallo schermo si torna all'ultimo punto sicuro
    if (this.pawn.y > H + 150) {
      body.reset(this.safe.x, this.safe.y);
      this.hurtUntil = time + 1000;
    }

    // --- aspetto di chi guida ---
    const L = this.leader;
    const base = HEROES[this.leaderKey].scale;
    const moving = Math.abs(body.velocity.x) > 30;
    L.x = this.pawn.x;
    L.y = body.bottom;
    L.setFlipX(this.facing < 0);
    if (!onGround) {
      L.rotation = Phaser.Math.Linear(L.rotation, this.facing * 0.12, 0.2);
      L.setScale(base * 0.94, base * 1.06);
    } else if (moving) {
      L.rotation = Math.sin(time * 0.022) * 0.09;
      L.y -= Math.abs(Math.sin(time * 0.022)) * 7;
      L.setScale(base);
    } else {
      L.rotation = Phaser.Math.Linear(L.rotation, 0, 0.3);
      L.setScale(base, base * (1 + Math.sin(time * 0.004) * 0.015));
    }
    L.setAlpha(time < this.hurtUntil ? (Math.floor(time / 90) % 2 ? 0.4 : 1) : 1);

    // --- scia per chi segue ---
    const last = this.trail[this.trail.length - 1];
    const lx = this.pawn.x, ly = body.bottom;
    if (Phaser.Math.Distance.Between(last.x, last.y, lx, ly) >= TRAIL_STEP) {
      this.trail.push({ x: lx, y: ly });
      if (this.trail.length > TRAIL_GAP + 40) this.trail.shift();
    }
    const tgt = this.trail[Math.max(0, this.trail.length - 1 - TRAIL_GAP)];
    const F = this.follower;
    const fb = HEROES[this.followerKey].scale;
    const dx = tgt.x - F.x;
    F.x += dx * 0.3;
    F.y += (tgt.y - F.y) * 0.35;
    if (Math.abs(dx) > 1.5) F.setFlipX(dx < 0);
    if (Math.abs(dx) > 1.5) {
      F.rotation = Math.sin(time * 0.022 + 1.4) * 0.09;
      F.y -= Math.abs(Math.sin(time * 0.022 + 1.4)) * 5;
    } else {
      F.rotation = Phaser.Math.Linear(F.rotation, 0, 0.3);
    }
    F.setScale(fb);

    // il fumetto segue chi parla
    if (this.bubble) {
      const who = this.bubble.who === 'leader' ? L : this.bubble.who === 'follower' ? F : this.chars[this.bubble.who] || this.bubble.who;
      if (who && who.active !== false) {
        const top = who.getBounds ? who.getBounds().top : who.y;
        // resta dentro lo schermo anche vicino ai bordi
        const cam = this.cameras.main;
        const half = this.bubble.list[1].width / 2 + 30;
        const bx = Phaser.Math.Clamp(who.x, cam.scrollX + half, cam.scrollX + W - half);
        this.bubble.setPosition(bx, Math.max(top - this.bubble.h / 2 - 26, this.bubble.h / 2 + 90));
      }
    }
  }

  // collisione semplice rettangolo-rettangolo con il corpo del giocatore
  hits(rect) {
    const b = this.pawn.body;
    return b.right > rect.left && b.left < rect.right && b.bottom > rect.top && b.top < rect.bottom;
  }
}
