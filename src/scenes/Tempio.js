import Phaser from 'phaser';
import { W, H, HEROES } from '../config.js';
import { Level, textStyle } from '../lib/Level.js';
import { sfx } from '../lib/sfx.js';
import { music } from '../lib/music.js';
import { popText, sparkle, dust, Ambient } from '../lib/fx.js';

// Antico palazzo su tre piani: ci si aggrappa ai bordi per salire, si evitano
// le punte, i pavimenti che crollano e si passa dai cancelli aperti dalle
// pedane prima che si richiudano. Serve la chiave per la porta d'uscita.
const T = 64;
const COLS = 72;
const ROWS = 13;
const WORLD_H = ROWS * T;
const TIME_LIMIT = 300; // secondi della clessidra

function buildMap() {
  const g = Array.from({ length: ROWS }, () => Array(COLS).fill('.'));
  const fill = (r, c0, c1, ch) => { for (let c = c0; c <= c1; c++) g[r][c] = ch; };
  const put = (r, c, ch) => { g[r][c] = ch; };
  fill(12, 0, COLS - 1, '#');                 // pianterreno
  for (let r = 0; r < ROWS; r++) { g[r][0] = '#'; g[r][COLS - 1] = '#'; }
  fill(8, 18, 57, '#');                        // primo piano
  fill(4, 50, COLS - 2, '#');                  // secondo piano
  // trappole e oggetti
  put(11, 9, '^'); put(11, 14, '^');
  fill(8, 24, 26, 'L');                        // pavimento che crolla
  put(7, 30, 'P'); fill(5, 38, 38, 'G'); fill(6, 38, 38, 'G'); fill(7, 38, 38, 'G');
  put(7, 43, '^'); put(7, 47, 'K');
  fill(4, 56, 57, 'L');
  put(3, 61, '^'); put(3, 66, 'D');
  for (const [r, c] of [[10, 5], [10, 11], [10, 22], [10, 30], [6, 21], [6, 34], [6, 44], [2, 53], [2, 59], [2, 63]]) put(r, c, '*');
  for (const [r, c] of [[10, 4], [10, 20], [6, 28], [6, 46], [2, 54], [2, 64]]) put(r, c, 'T');
  return g;
}

export class Tempio extends Level {
  constructor() { super('Tempio'); }

  create() {
    this.registry.set('crystals', 0);
    this.map = buildMap();
    this.bg = this.add.tileSprite(0, 0, W, H, 'temple-bg').setOrigin(0).setScrollFactor(0);

    this.solids = this.physics.add.staticGroup();
    this.loose = [];
    this.spikes = [];
    this.gates = [];
    this.plates = [];
    this.items = [];
    this.torches = [];
    // blocchi pieni: un corpo fisico per ogni fila continua, disegni a parte
    for (let r = 0; r < ROWS; r++) {
      let c = 0;
      while (c < COLS) {
        if (this.map[r][c] !== '#') { c++; continue; }
        const c0 = c;
        while (c < COLS && this.map[r][c] === '#') c++;
        const top = r > 0 && this.map[r - 1].slice(c0, c).some((ch) => ch !== '#');
        const ts = this.add.tileSprite(c0 * T, r * T, (c - c0) * T, T, top ? 'floor' : 'brick').setOrigin(0).setDepth(6);
        this.physics.add.existing(ts, true);
        this.solids.add(ts);
      }
    }
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const ch = this.map[r][c];
      const x = c * T, y = r * T;
      if (ch === 'L') {
        const t = this.add.tileSprite(x, y, T, 24, 'loose').setOrigin(0).setDepth(6);
        this.physics.add.existing(t, true);
        this.solids.add(t);
        t.col = c; t.row = r;
        this.loose.push(t);
      } else if (ch === '^') {
        const s = this.add.image(x + T / 2, y + T, 'spikes').setOrigin(0.5, 1).setDepth(7).setScale(1, 0.15);
        s.up = false; s.timer = 0;
        this.spikes.push(s);
      } else if (ch === 'P') {
        const p = this.add.image(x + T / 2, y + T, 'plate').setOrigin(0.5, 1).setDepth(7);
        this.plates.push(p);
      } else if (ch === 'G' && this.map[r - 1][c] !== 'G') {
        let h = 0; while (this.map[r + h] && this.map[r + h][c] === 'G') h++;
        const gt = this.add.tileSprite(x, y, T, h * T, 'gate').setOrigin(0).setDepth(8);
        this.physics.add.existing(gt, true);
        this.solids.add(gt);
        gt.baseY = y; gt.h = h * T; gt.open = false;
        this.gates.push(gt);
      } else if (ch === 'K') {
        this.key = this.add.image(x + T / 2, y + T / 2, 'key').setDepth(12);
        this.tweens.add({ targets: this.key, y: y + T / 2 - 10, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
        this.keyGlow = this.add.image(this.key.x, this.key.y, 'glow').setDepth(11).setTint(0xffd23f).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.6);
      } else if (ch === 'D') {
        this.door = this.add.image(x + T / 2, y + T, 'exitdoor').setOrigin(0.5, 1).setDepth(5);
      } else if (ch === '*') {
        const glow = this.add.image(x + T / 2, y + T / 2, 'glow').setDepth(11).setScale(0.6).setTint(0x9ff0ff).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.6);
        const cr = this.add.image(x + T / 2, y + T / 2, 'crystal').setDepth(12).setScale(0.7);
        cr.glow = glow;
        this.tweens.add({ targets: [cr, glow], y: y + T / 2 - 8, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
        this.items.push(cr);
      } else if (ch === 'T') {
        this.add.image(x + T / 2, y + T, 'torch').setOrigin(0.5, 1).setDepth(3);
        const f = this.add.image(x + T / 2, y + T - 40, 'flame').setOrigin(0.5, 1).setDepth(4).setScale(0.8);
        const gl = this.add.image(x + T / 2, y + T - 60, 'glow').setDepth(3).setScale(2.4).setTint(0xffa040).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.45);
        this.torches.push([f, gl]);
      }
    }
    this.totalCrystals = this.items.length;

    this.setupLevel({ worldW: COLS * T, startX: 2.5 * T, groundY: 12 * T, hudIcon: 'crystals' });
    this.physics.world.setBounds(0, -200, COLS * T, WORLD_H + 400);
    this.cameras.main.setBounds(0, 0, COLS * T, WORLD_H);
    this.cameras.main.setDeadzone(160, 80);
    this.checkpoint = { x: this.pawn.x, y: this.pawn.y };
    this.hanging = null;
    this.hasKey = false;
    this.timeLeft = TIME_LIMIT;
    this.done = false;

    this.amb = new Ambient(this, { keys: ['glow'], count: 18, depth: 600, tint: 0xffd9a0, add: true, rise: true, fall: 14 });
    this.amb.items.forEach((s) => s.setScale(0.03 + Math.random() * 0.05));
    this.add.image(0, 0, 'vignette').setOrigin(0).setScrollFactor(0).setDepth(620).setAlpha(0.7);

    // clessidra in alto a destra
    const tp = this.add.graphics().setScrollFactor(0).setDepth(999);
    tp.fillStyle(0x1a0f08, 0.45).fillRoundedRect(W - 196, 18, 180, 64, 32).lineStyle(3, 0xffffff, 0.6).strokeRoundedRect(W - 196, 18, 180, 64, 32);
    this.timeText = this.add.text(W - 106, 50, '⌛ 5:00', textStyle(32, '#fff3c4')).setOrigin(0.5).setScrollFactor(0).setDepth(1000);
    this.keyIcon = this.add.image(200, 50, 'key').setScrollFactor(0).setDepth(1000).setAlpha(0.25);

    music.play('tempio');
    this.cameras.main.fadeIn(600, 0, 0, 0);
    this.time.delayedCall(600, () => this.talk('hero', 'Un palazzo antico! Troviamo la chiave della porta.'));
    this.time.delayedCall(700, () => this.talk('buddy', 'Attento alle trappole! Ai bordi ci si può aggrappare.'));
  }

  tileAt(px, py) {
    const c = Math.floor(px / T), r = Math.floor(py / T);
    if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return '#';
    return this.map[r][c];
  }

  update(time, delta) {
    const dt = delta / 1000;
    this.amb.update(time, dt);
    this.bg.tilePositionX = this.cameras.main.scrollX * 0.3;
    for (const [f, gl] of this.torches) { f.setScale(0.75 + Math.random() * 0.12, 0.75 + Math.random() * 0.2); gl.setAlpha(0.35 + Math.random() * 0.15); }
    if (this.done) return;

    this.timeLeft -= dt;
    const tl = Math.max(0, this.timeLeft);
    this.timeText.setText(`⌛ ${Math.floor(tl / 60)}:${String(Math.floor(tl % 60)).padStart(2, '0')}`).setColor(tl < 30 ? '#ff8a7a' : '#fff3c4');
    if (tl <= 0) return this.finish(false);

    if (this.hanging) this.updateHang(time);
    else {
      this.updateHeroes(time, delta);
      this.tryGrab();
    }

    const body = this.pawn.body;
    const onGround = body.blocked.down || body.touching.down;
    if (onGround && !this.hanging) {
      // punto di ripartenza: l'ultimo piano raggiunto
      const floorRow = Math.round(body.bottom / T);
      if (floorRow !== this.lastFloor) { this.lastFloor = floorRow; this.checkpoint = { x: this.pawn.x, y: this.pawn.y }; }
    }

    // pavimenti che crollano
    for (const t of this.loose) {
      if (t.falling) continue;
      const on = onGround && Math.abs(body.bottom - t.y) < 6 && body.right > t.x + 6 && body.left < t.x + T - 6;
      if (on && !t.shakeAt) { t.shakeAt = time; sfx.drip(); }
      if (t.shakeAt) {
        t.x = t.col * T + Math.sin(time * 0.08) * 2;
        if (time - t.shakeAt > 420) this.dropTile(t);
      }
    }

    // punte: escono quando ci si avvicina
    for (const s of this.spikes) {
      const near = Math.abs(this.pawn.x - s.x) < 110 && Math.abs(body.bottom - s.y) < 40;
      if (near && !s.up) { s.up = true; this.tweens.add({ targets: s, scaleY: 1, duration: 120 }); sfx.bump(); }
      if (!near && s.up && time - (s.timer || 0) > 1200) { s.up = false; this.tweens.add({ targets: s, scaleY: 0.15, duration: 300 }); }
      if (near) s.timer = time;
      if (s.up && s.scaleY > 0.7 && Math.abs(this.pawn.x - s.x) < 30 && body.bottom > s.y - 36 && body.bottom <= s.y + 4) this.ouch();
    }

    // pedane e cancelli
    for (const p of this.plates) {
      const on = onGround && Math.abs(body.bottom - p.y) < 20 && Math.abs(this.pawn.x - p.x) < 34;
      if (on && !p.down) { p.down = true; p.setScale(1, 0.5); this.openGates(); }
      if (!on && p.down) { p.down = false; p.setScale(1, 1); }
    }

    // cristalli, chiave, porta
    const L = this.leader;
    for (let i = this.items.length - 1; i >= 0; i--) {
      const c = this.items[i];
      if (Math.abs(c.x - L.x) < 50 && c.y > body.top - 20 && c.y < body.bottom + 10) { this.items.splice(i, 1); this.collect(c); }
    }
    if (this.key && Math.abs(this.key.x - L.x) < 50 && Math.abs(this.key.y - (body.top + 40)) < 90) {
      this.hasKey = true;
      sfx.win();
      sparkle(this, this.key.x, this.key.y, 0xffd23f, 12);
      popText(this, this.key.x, this.key.y - 40, 'LA CHIAVE!', 44, '#ffd23f');
      this.key.destroy(); this.keyGlow.destroy(); this.key = null;
      this.keyIcon.setAlpha(1);
      this.tweens.add({ targets: this.keyIcon, scale: { from: 1.6, to: 1 }, duration: 300, ease: 'Back.Out' });
      this.talk('buddy', 'Evviva! Ora la porta in cima!', 1800);
    }
    if (this.door && Math.abs(this.door.x - L.x) < 60 && Math.abs(this.door.y - body.bottom) < 30) {
      if (this.hasKey) this.finish(true);
      else if (!this.toldDoor) { this.toldDoor = true; this.talk('hero', 'È chiusa! Serve la chiave...', 1800); this.time.delayedCall(4000, () => { this.toldDoor = false; }); }
    }
  }

  // aggrappata: se si salta vicino al bordo di un piano, ci si appende
  tryGrab() {
    const b = this.pawn.body;
    if (b.blocked.down || b.velocity.y < -250 || this.time.now < (this.noGrabUntil || 0)) return;
    const dir = this.facing;
    const handY = b.top + 8;
    const r = Math.round(handY / T);               // fila del possibile bordo
    if (r <= 0 || r >= ROWS || Math.abs(handY - r * T) > 36) return;
    const empty = (ch) => ch === '.' || ch === '*' || ch === 'T';
    const cx = Math.floor(this.pawn.x / T);
    for (let k = 0; k <= 2; k++) {
      const c = cx + dir * k;
      if (c <= 0 || c >= COLS - 1) continue;
      const ch = this.map[r][c];
      const isSolid = ch === '#' || (ch === 'L' && !this.looseGone(c, r));
      if (!isSolid || !empty(this.map[r - 1][c]) || !empty(this.map[r][c - dir])) continue;
      const edgeX = dir > 0 ? c * T : (c + 1) * T;
      const gap = (edgeX - this.pawn.x) * dir;      // distanza davanti a sé dal bordo
      if (gap < b.halfWidth - 6 || gap > b.halfWidth + 80) continue;
      this.hanging = { c, r, dir, x: edgeX - dir * (b.halfWidth + 4), y: r * T + this.hero.body.h / 2 - 14, at: this.time.now };
      b.setVelocity(0, 0);
      b.allowGravity = false;
      sfx.collect();
      return;
    }
  }

  updateHang(time) {
    const hg = this.hanging;
    const b = this.pawn.body;
    const c = this.controls;
    c.update();
    b.reset(hg.x, hg.y);
    const L = this.leader;
    L.setPosition(hg.x, b.bottom + Math.sin(time * 0.006) * 2).setRotation(hg.dir * -0.06).setFlipX(hg.dir < 0);
    this.updateFollower(time, b.bottom);
    if (time - hg.at < 200) return;
    const away = (hg.dir > 0 && c.left) || (hg.dir < 0 && c.right);
    if (c.jumpPressed || (hg.dir > 0 && c.right) || (hg.dir < 0 && c.left)) {
      // si sale sul bordo
      this.hanging = null;
      const tx = hg.dir > 0 ? hg.c * T + 30 : (hg.c + 1) * T - 30;
      this.tweens.add({
        targets: this.pawn, x: tx, y: hg.r * T - this.hero.body.h / 2 - 2, duration: 260, ease: 'Quad.Out',
        onUpdate: () => { b.reset(this.pawn.x, this.pawn.y); L.setPosition(this.pawn.x, b.bottom); },
        onComplete: () => { b.allowGravity = true; b.reset(this.pawn.x, this.pawn.y); dust(this, this.pawn.x, b.bottom, 3); },
      });
      this.hanging = { ...hg, climbing: true, at: Infinity };
      this.time.delayedCall(270, () => { this.hanging = null; this.noGrabUntil = this.time.now + 200; });
      sfx.jump();
    } else if (away || c.down) {
      this.hanging = null;
      b.allowGravity = true;
      this.noGrabUntil = time + 400;
    }
  }

  looseGone(c, r) { return this.loose.some((t) => t.col === c && t.row === r && t.falling); }

  dropTile(t) {
    t.falling = true;
    t.body.enable = false;
    this.map[t.row][t.col] = '.';
    dust(this, t.x + T / 2, t.y, 4);
    sfx.splash();
    this.tweens.add({ targets: t, y: t.y + 500, angle: 20, alpha: 0, duration: 900, ease: 'Quad.In' });
  }

  openGates() {
    sfx.spring();
    for (const g of this.gates) {
      g.open = true;
      g.body.enable = false;
      this.tweens.killTweensOf(g);
      this.tweens.add({ targets: g, y: g.baseY - g.h + 12, duration: 400, ease: 'Quad.Out' });
      clearTimeout(g.tick);
    }
    popText(this, this.pawn.x, this.pawn.body.top - 30, 'CLIC!', 36, '#ffd23f');
    // i cancelli si richiudono dopo 7 secondi, con il ticchettio
    this.gateTimer?.remove();
    let n = 7;
    this.gateTimer = this.time.addEvent({
      delay: 1000, repeat: 6, callback: () => {
        n--;
        sfx.beep(n <= 2);
        if (n === 0) for (const g of this.gates) {
          g.open = false;
          this.tweens.add({ targets: g, y: g.baseY, duration: 300, ease: 'Bounce.Out', onComplete: () => { g.body.enable = true; g.body.updateFromGameObject(); } });
        }
      },
    });
  }

  ouch() {
    if (this.time.now < this.hurtUntil) return;
    this.hurtUntil = this.time.now + 1500;
    sfx.bump();
    popText(this, this.pawn.x, this.pawn.body.top - 30, 'AHIA!', 44, '#ffffff');
    this.cameras.main.shake(180, 0.008);
    this.cameras.main.flash(200, 255, 120, 120);
    this.hanging = null;
    this.pawn.body.allowGravity = true;
    this.time.delayedCall(250, () => { this.pawn.body.reset(this.checkpoint.x, this.checkpoint.y); });
  }

  finish(won) {
    this.done = true;
    music.stop();
    this.pawn.body.setVelocity(0, 0);
    const t = this.timeText.text.replace('⌛ ', '');
    if (won) {
      sfx.win();
      this.cameras.main.flash(300, 255, 240, 200);
      sparkle(this, this.door.x, this.door.y - 80, 0xffd23f, 16);
      this.tweens.add({ targets: [this.leader, this.follower], alpha: 0, duration: 800, delay: 300 });
    }
    const msg = won ? 'SEI USCITO DAL TEMPIO!' : 'TEMPO SCADUTO!';
    const big = this.add.text(W / 2, H / 2 - 70, msg, { ...textStyle(72, '#ffd23f'), strokeThickness: 14 }).setOrigin(0.5).setScrollFactor(0).setDepth(1200).setScale(0.2);
    this.tweens.add({ targets: big, scale: 1, duration: 400, ease: 'Back.Out' });
    this.registry.set('result', {
      mode: 'tempio', title: won ? 'TEMPIO SUPERATO!' : 'TEMPO SCADUTO!',
      line: won ? `Clessidra ${t}  ·  ${this.score}/${this.totalCrystals} cristalli` : `${this.score}/${this.totalCrystals} cristalli · riprova!`,
    });
    this.time.delayedCall(3000, () => {
      this.cameras.main.fadeOut(600, 0, 0, 0);
      this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('End'));
    });
  }
}
