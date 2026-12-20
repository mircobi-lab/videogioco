import Phaser from 'phaser';
import { music } from '../lib/music.js';
import { W, H, HEROES } from '../config.js';
import { Level, textStyle } from '../lib/Level.js';
import { Dino } from './Forest.js';
import { sfx } from '../lib/sfx.js';
import { Ambient, godRays, popText, sparkle, shake, hitstop, dust } from '../lib/fx.js';

const WORLD = 13000;
const GROUND = 620;
const LOOP_R = 230;

// Corsa veloce a piattaforme: slancio, salto a palla, molle, rampe,
// acceleratori e giri della morte. Si gioca contro il tempo.
export class Sprint extends Level {
  constructor() { super('Sprint'); }

  create() {
    this.registry.set('crystals', 0);
    this.add.image(0, 0, 'sky').setOrigin(0).setScrollFactor(0);
    this.far = this.add.tileSprite(0, 0, W, H, 'far').setOrigin(0).setScrollFactor(0);
    this.mid = this.add.tileSprite(0, 0, W, H, 'mid').setOrigin(0).setScrollFactor(0);
    this.near = this.add.tileSprite(0, 0, W, H, 'near').setOrigin(0).setScrollFactor(0);

    this.solids = this.physics.add.staticGroup();
    const ground = this.add.tileSprite(0, GROUND, WORLD, H - GROUND + 40, 'grass').setOrigin(0).setDepth(8);
    this.physics.add.existing(ground, true);
    this.solids.add(ground);

    const logs = [[1600, 300, 384], [2700, 460, 192], [4300, 280, 320], [5800, 460, 256], [7700, 300, 384], [8200, 470, 192], [10500, 280, 384], [11000, 460, 256]];
    for (const [x, y, w] of logs) {
      const p = this.add.tileSprite(x, y, w, 40, 'log').setOrigin(0).setDepth(9);
      this.physics.add.existing(p, true);
      p.body.checkCollision.down = false; p.body.checkCollision.left = false; p.body.checkCollision.right = false;
      this.solids.add(p);
    }

    // giri della morte, molle, rampe, acceleratori
    this.loops = [3600, 7000, 10000].map((x) => ({ x, img: this.add.image(x, GROUND - LOOP_R, 'loop').setDepth(4) }));
    this.springs = [1500, 4200, 7600, 10400].map((x) => this.add.image(x, GROUND, 'spring').setOrigin(0.5, 1).setDepth(12));
    this.ramps = [2200, 5200, 8600, 11700].map((x) => ({ x, img: this.add.image(x, GROUND + 4, 'ramp').setOrigin(0, 1).setDepth(10) }));
    this.pads = [800, 3000, 6100, 9200, 11300].map((x) => this.add.image(x, GROUND + 2, 'boostpad').setOrigin(0.5, 1).setDepth(11));

    // cristalli: file, archi sopra le rampe, cerchi nei giri della morte, premi sulle piattaforme
    this.items = [];
    const crystal = (x, y) => {
      const glow = this.add.image(x, y, 'glow').setDepth(13).setScale(0.6).setTint(0x9ff0ff).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.6);
      const c = this.add.image(x, y, 'crystal').setDepth(14).setScale(0.7);
      c.glow = glow;
      this.items.push(c);
    };
    for (const x0 of [500, 1100, 2600, 4700, 6400, 8900, 11900]) for (let i = 0; i < 5; i++) crystal(x0 + i * 70, GROUND - 60);
    for (const r of this.ramps) for (let i = 0; i < 6; i++) crystal(r.x + 360 + i * 90, GROUND - 260 - Math.sin((i / 5) * Math.PI) * 160);
    for (const l of this.loops) for (let i = 1; i < 8; i++) { const a = (i / 8) * Math.PI * 2; crystal(l.x + Math.sin(a) * (LOOP_R - 70), GROUND - LOOP_R + Math.cos(a) * (LOOP_R - 70) - 10); }
    for (const [x, y, w] of logs) for (let i = 0; i < Math.floor(w / 90); i++) crystal(x + 50 + i * 90, y - 50);
    this.totalCrystals = this.items.length;

    this.dinos = [
      new Dino(this, { type: 'trici', x: 2000, from: 1850, to: 2100 }),
      new Dino(this, { type: 'rexy', x: 4900, from: 4700, to: 5100 }),
      new Dino(this, { type: 'ptero', x: 6600, from: 6300, to: 6800, y: 380 }),
      new Dino(this, { type: 'trici', x: 8300, from: 8100, to: 8500 }),
      new Dino(this, { type: 'rexy', x: 10900, from: 10700, to: 11200 }),
      new Dino(this, { type: 'ptero', x: 12100, from: 11900, to: 12400, y: 360 }),
    ];

    this.finishX = 12600;
    this.add.image(this.finishX, GROUND + 4, 'arrivo').setOrigin(0.5, 1).setDepth(7);

    this.setupLevel({ worldW: WORLD, startX: 400, groundY: GROUND, hudIcon: 'crystals' });
    // caratteristiche "veloci": slancio e salto a palla
    const base = HEROES[this.heroKey];
    this.hero = { ...base, run: this.heroKey === 'leo' ? 1150 : 1000, jump: this.heroKey === 'leo' ? 980 : 1060 };
    this.lerpGround = 0.035;
    this.lerpAir = 0.025;
    this.spinJump = true;
    this.cameras.main.setDeadzone(80, 140);

    godRays(this, 4, 590);
    this.amb = new Ambient(this, { keys: ['leaf', 'petal'], count: 16, depth: 610, drift: 50, fall: 45 });
    this.add.image(0, 0, 'vignette').setOrigin(0).setScrollFactor(0).setDepth(620).setAlpha(0.5);

    const tp = this.add.graphics().setScrollFactor(0).setDepth(999);
    tp.fillStyle(0x1a0f08, 0.45).fillRoundedRect(W - 196, 18, 180, 64, 32).lineStyle(3, 0xffffff, 0.6).strokeRoundedRect(W - 196, 18, 180, 64, 32);
    this.timerText = this.add.text(W - 106, 50, '0:00.0', textStyle(36, '#fff3c4')).setOrigin(0.5).setScrollFactor(0).setDepth(1000);
    this.elapsed = 0;
    this.running = false;
    this.done = false;
    this.inLoop = null;
    this.lastGhost = 0;

    this.cameras.main.fadeIn(500, 0, 0, 0);
    const go = (txt, d, high) => this.time.delayedCall(d, () => {
      sfx.beep(high);
      const t = this.add.text(W / 2, H / 2 - 60, txt, { ...textStyle(120, high ? '#7ee06a' : '#ffffff'), strokeThickness: 16 }).setOrigin(0.5).setScrollFactor(0).setDepth(1200).setScale(2).setAlpha(0);
      this.tweens.add({ targets: t, scale: 1, alpha: 1, duration: 200, ease: 'Back.Out' });
      this.tweens.add({ targets: t, alpha: 0, delay: 500, duration: 200, onComplete: () => t.destroy() });
      if (high) { this.running = true; music.play('sprint'); }
    });
    music.stop();
    go('PRONTI...', 500, false);
    go('VIA!', 1400, true);
    this.time.delayedCall(2300, () => this.talk('hero', 'Si corre! Prendi la rincorsa!', 1600));
    this.saidLoop = false;
  }

  update(time, delta) {
    const dt = delta / 1000;
    this.amb.update(time, dt);
    const cam = this.cameras.main;
    this.far.tilePositionX = cam.scrollX * 0.1;
    this.mid.tilePositionX = cam.scrollX * 0.3;
    this.near.tilePositionX = cam.scrollX * 0.6;
    if (this.done) return;

    if (this.running) {
      this.elapsed += dt;
      const t = this.elapsed;
      this.timerText.setText(`${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}.${Math.floor((t * 10) % 10)}`);
    }

    if (this.inLoop) { this.updateLoop(dt, time); }
    else {
      this.updateHeroes(time, delta);
      if (!this.running) this.pawn.body.setVelocityX(0); // fermi fino al via
    }

    const body = this.pawn.body;
    const vx = body.velocity.x;
    const onGround = body.blocked.down || body.touching.down;
    // telecamera che guarda avanti quando si corre
    cam.followOffset.x = Phaser.Math.Linear(cam.followOffset.x, -Phaser.Math.Clamp(vx * 0.3, -280, 280), 0.05);

    // scie colorate quando si va fortissimo
    const L = this.leader;
    if ((Math.abs(vx) > 750 || this.inLoop) && time - this.lastGhost > 45) {
      this.lastGhost = time;
      const g = this.add.image(L.x, L.y, L.texture.key).setOrigin(L.originX, L.originY).setScale(L.scaleX, L.scaleY)
        .setRotation(L.rotation).setFlipX(L.flipX).setDepth(18).setAlpha(0.45).setTint(this.hero.color);
      this.tweens.add({ targets: g, alpha: 0, duration: 220, onComplete: () => g.destroy() });
    }

    if (!this.inLoop && this.running) {
      // acceleratori
      for (const p of this.pads) {
        if (onGround && Math.abs(this.pawn.x - p.x) < 80 && Math.abs(vx) < 1700) {
          const dir = vx < -50 ? -1 : 1;
          body.setVelocityX(dir * 1750);
          sfx.turbo();
          popText(this, this.pawn.x, body.top - 30, 'TURBO!', 40, '#ffd23f');
        }
      }
      // molle
      for (const s of this.springs) {
        if (Math.abs(this.pawn.x - s.x) < 50 && body.bottom > GROUND - 70 && body.velocity.y >= 0) {
          body.setVelocityY(-1450);
          sfx.spring();
          this.tweens.add({ targets: s, scaleY: { from: 0.5, to: 1 }, duration: 250, ease: 'Back.Out' });
          dust(this, s.x, GROUND, 4);
        }
      }
      // rampe: con la rincorsa si vola
      for (const r of this.ramps) {
        if (onGround && this.pawn.x > r.x + 170 && this.pawn.x < r.x + 280 && vx > 450) {
          body.setVelocityY(-Math.min(1450, vx * 1.15));
          sfx.jump();
          popText(this, this.pawn.x, body.top - 30, 'VOLA!', 40, '#ffffff');
        }
      }
      // giri della morte: servono almeno 600 di velocità
      for (const l of this.loops) {
        if (onGround && vx > 600 && this.pawn.x > l.x - 8 && this.pawn.x < l.x + 30 && !l.cool) {
          this.startLoop(l, vx);
          break;
        }
        if (l.cool && Math.abs(this.pawn.x - l.x) > 120) l.cool = false;
      }
      if (!this.saidLoop && this.pawn.x > 2900) { this.saidLoop = true; this.talk('buddy', 'Corri forte per fare il giro della morte!', 2000); }
    }

    // cristalli (controllo a distanza, funziona anche dentro al giro della morte)
    const cx = L.x, cy = this.inLoop ? L.y : L.y - this.hero.body.h * 0.45;
    for (let i = this.items.length - 1; i >= 0; i--) {
      const c = this.items[i];
      if (Math.abs(c.x - cx) < 60 && Math.abs(c.y - cy) < 90) { this.items.splice(i, 1); this.collect(c); }
    }

    // dinosauri: col salto a palla rimbalzi, da terra ti spingono via
    for (const d of this.dinos) {
      d.update(time, dt);
      if (d.dizzy || this.inLoop) continue;
      const r = d.rect();
      if (!this.hits(r)) continue;
      if (!onGround) {
        d.stomp();
        this.bounce(850);
        hitstop(this, 60);
        shake(this, 0.01, 160);
        popText(this, d.img.x, r.top - 30, 'BOING!', 48, '#fff27a');
        sparkle(this, d.img.x, r.top, 0xffffff, 10);
      } else {
        this.knockBack(d.img.x);
      }
    }

    if (this.pawn.x > this.finishX && !this.done) this.finish();
  }

  startLoop(l, speed) {
    this.inLoop = { l, a: 0, speed: Math.max(speed, 950) };
    l.cool = true;
    this.pawn.body.enable = false;
    sfx.turbo();
  }

  updateLoop(dt, time) {
    const lp = this.inLoop;
    lp.a += (lp.speed / LOOP_R) * dt * 1.15;
    const a = Math.min(lp.a, Math.PI * 2);
    const L = this.leader;
    const fx = lp.l.x + Math.sin(a) * LOOP_R;
    const fy = GROUND - LOOP_R + Math.cos(a) * LOOP_R;
    L.setOrigin(0.5, 1).setFlipX(false).setPosition(fx, fy).setRotation(-a);
    this.pawn.setPosition(fx, fy - this.hero.body.h / 2);
    this.pushTrail(fx, fy, -a);
    this.updateFollower(time, fy);
    if (lp.a >= Math.PI * 2) {
      const exit = lp.speed;
      this.inLoop = null;
      L.setRotation(0);
      this.pawn.body.enable = true;
      this.pawn.body.reset(lp.l.x + 12, GROUND - this.hero.body.h / 2 - 2);
      this.pawn.body.setVelocityX(exit);
      this.facing = 1;
      popText(this, lp.l.x, GROUND - LOOP_R * 2 - 20, 'WOW!', 56, '#ffd23f');
      sparkle(this, lp.l.x, GROUND - LOOP_R, 0xfff27a, 12);
    }
  }

  finish() {
    this.done = true;
    this.running = false;
    music.stop();
    this.pawn.body.setVelocity(300, 0);
    sfx.win();
    this.cameras.main.flash(250, 255, 255, 255);
    const t = this.timerText.text;
    const got = this.score;
    const big = this.add.text(W / 2, H / 2 - 80, `TRAGUARDO!\n${t}`, { ...textStyle(84, '#ffd23f'), strokeThickness: 14 }).setOrigin(0.5).setScrollFactor(0).setDepth(1200).setScale(0.2);
    this.tweens.add({ targets: big, scale: 1, duration: 400, ease: 'Back.Out' });
    for (let i = 0; i < 4; i++) this.time.delayedCall(i * 250, () => sparkle(this, this.finishX + Phaser.Math.Between(-200, 200), GROUND - Phaser.Math.Between(200, 400), 0xfff27a, 12));
    this.registry.set('result', { mode: 'sprint', title: 'TRAGUARDO!', line: `Tempo ${t}  ·  ${got}/${this.totalCrystals} cristalli` });
    this.time.delayedCall(3000, () => {
      this.cameras.main.fadeOut(600, 0, 0, 0);
      this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('End'));
    });
  }
}
