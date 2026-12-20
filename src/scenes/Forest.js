import Phaser from 'phaser';
import { music } from '../lib/music.js';
import { W, H } from '../config.js';
import { Level, textStyle } from '../lib/Level.js';
import { sfx } from '../lib/sfx.js';
import { Ambient, godRays, popText, sparkle, shake, hitstop, dust } from '../lib/fx.js';

const WORLD = 6000;
const GROUND = 620;

// Un animale preistorico goffo. Non fa male: se lo tocchi ti spinge via,
// se gli salti in testa gli girano le stelline e rimbalzi in alto.
export class Dino {
  constructor(scene, { type, x, from, to, y }) {
    this.scene = scene;
    this.type = type;
    this.flying = type === 'ptero';
    this.from = from;
    this.to = to;
    this.baseY = y ?? GROUND;
    this.dir = -1;
    this.speed = this.flying ? 90 : type === 'rexy' ? 85 : 60;
    this.dizzyUntil = 0;
    this.gaveFruit = false;
    const key = this.flying ? 'ptero0' : type;
    this.shadow = scene.add.ellipse(x, GROUND, type === 'trici' ? 170 : 130, 22, 0x000000, 0.25).setDepth(14);
    this.img = scene.add.image(x, this.baseY, key).setOrigin(0.5, 1).setDepth(15).setScale(type === 'trici' ? 0.85 : 0.8);
    this.base = this.img.scale;
    this.stars = [0, 1, 2].map(() => scene.add.image(x, 0, 'star').setDepth(16).setVisible(false));
    this.phase = Math.random() * 10;
  }

  get dizzy() { return this.scene.time.now < this.dizzyUntil; }

  rect() {
    const b = this.img.getBounds();
    const sx = b.width * 0.18, sy = b.height * 0.15;
    return new Phaser.Geom.Rectangle(b.x + sx, b.y + sy, b.width - sx * 2, b.height - sy * 1.2);
  }

  update(time, dt) {
    const img = this.img;
    if (!this.dizzy) {
      img.x += this.dir * this.speed * dt;
      if (img.x < this.from) { img.x = this.from; this.dir = 1; }
      if (img.x > this.to) { img.x = this.to; this.dir = -1; }
      img.setFlipX(this.dir < 0);
      this.stars.forEach((s) => s.setVisible(false));
      if (this.flying) {
        img.y = this.baseY + Math.sin(time * 0.002 + this.phase) * 40;
        img.setTexture(Math.floor(time / 180) % 2 ? 'ptero1' : 'ptero0');
        img.rotation = Math.sin(time * 0.003) * 0.08;
      } else {
        // andatura dondolante
        img.rotation = Math.sin(time * 0.008 + this.phase) * 0.07;
        img.y = this.baseY - Math.abs(Math.sin(time * 0.008 + this.phase)) * 6;
        img.setScale(this.base, this.base);
      }
    } else {
      img.rotation = Math.sin(time * 0.02) * 0.12;
      if (this.flying) img.y = Math.min(img.y + 60 * dt, GROUND - 40);
      const top = img.getBounds().top;
      this.stars.forEach((s, i) => {
        const a = time * 0.006 + (i * Math.PI * 2) / 3;
        s.setVisible(true).setPosition(img.x + Math.cos(a) * 40, top - 6 + Math.sin(a) * 10);
      });
    }
    const hgt = GROUND - img.y;
    this.shadow.setPosition(img.x, GROUND).setScale(Math.max(0.35, 1 - hgt / 500), 1).setAlpha(Math.max(0.08, 0.25 - hgt / 1500));
  }

  stomp() {
    const s = this.scene;
    this.dizzyUntil = s.time.now + 2600;
    sfx.boing();
    s.tweens.add({ targets: this.img, scaleY: this.base * 0.6, scaleX: this.base * 1.2, duration: 120, yoyo: true, ease: 'Quad.Out' });
    if (this.flying) this.scene.time.delayedCall(2600, () => { this.img.y = this.baseY; });
  }
}

// Livello 2: la foresta tropicale piena di animali preistorici goffi.
export class Forest extends Level {
  constructor() { super('Forest'); }

  create() {
    music.play('forest');
    this.add.image(0, 0, 'sky').setOrigin(0).setScrollFactor(0);
    this.far = this.add.tileSprite(0, 0, W, H, 'far').setOrigin(0).setScrollFactor(0);
    this.mid = this.add.tileSprite(0, 0, W, H, 'mid').setOrigin(0).setScrollFactor(0);
    this.near = this.add.tileSprite(0, 0, W, H, 'near').setOrigin(0).setScrollFactor(0);

    this.solids = this.physics.add.staticGroup();
    const ground = this.add.tileSprite(0, GROUND, WORLD, H - GROUND + 40, 'grass').setOrigin(0);
    this.physics.add.existing(ground, true);
    this.solids.add(ground);

    // uscita dall'antro, all'inizio
    const g = this.add.graphics().setDepth(2);
    g.fillStyle(0x5d4f45).fillEllipse(30, GROUND, 340, 420);
    g.fillStyle(0x0b0a0d).fillEllipse(20, GROUND + 30, 180, 260);

    // tronchi e massi [x, y, larghezza]
    const logs = [
      [620, 500, 192], [1350, 470, 192], [1600, 380, 128], [2250, 500, 256], [2900, 460, 192],
      [3150, 360, 192], [3700, 500, 192], [4150, 430, 256], [4600, 500, 128], [5050, 450, 192],
    ];
    for (const [x, y, w] of logs) {
      const p = this.add.tileSprite(x, y, w, 40, 'log').setOrigin(0).setDepth(3);
      this.physics.add.existing(p, true);
      p.body.checkCollision.down = false; // ci si salta sopra anche da sotto
      p.body.checkCollision.left = false;
      p.body.checkCollision.right = false;
      this.solids.add(p);
    }

    // frutti da raccogliere
    this.items = [];
    const fruits = [
      [400, 560], [470, 560], [700, 450], [780, 450], [1000, 560], [1420, 420], [1660, 330], [1900, 560],
      [2330, 450], [2420, 450], [2700, 560], [2980, 410], [3230, 310], [3900, 560], [4250, 380], [4350, 380],
      [4660, 450], [5130, 400], [5400, 560],
    ];
    fruits.forEach(([x, y], i) => this.items.push(this.makeFruit(x, y, i)));

    // gli animali
    this.dinos = [
      new Dino(this, { type: 'trici', x: 1100, from: 900, to: 1300 }),
      new Dino(this, { type: 'rexy', x: 2000, from: 1800, to: 2200 }),
      new Dino(this, { type: 'ptero', x: 2600, from: 2300, to: 3000, y: 330 }),
      new Dino(this, { type: 'trici', x: 3400, from: 3300, to: 3650 }),
      new Dino(this, { type: 'rexy', x: 4000, from: 3850, to: 4500 }),
      new Dino(this, { type: 'ptero', x: 4800, from: 4500, to: 5200, y: 300 }),
      new Dino(this, { type: 'trici', x: 5000, from: 4800, to: 5300 }),
    ];

    // il nido con l'uovo, alla fine
    this.nestX = 5750;
    this.add.image(this.nestX, GROUND + 6, 'nest').setOrigin(0.5, 1).setDepth(4);
    this.egg = this.add.image(this.nestX, GROUND - 30, 'egg').setOrigin(0.5, 1).setDepth(5);
    this.tweens.add({ targets: this.egg, angle: { from: -4, to: 4 }, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    this.found = false;

    this.setupLevel({ worldW: WORLD, startX: 540, groundY: GROUND, hudIcon: 'fruits' });

    this.cameras.main.fadeIn(900, 255, 255, 255);
    this.time.delayedCall(900, () => this.talk('buddy', 'Wow! Una foresta!'));
    this.time.delayedCall(950, () => this.talk('hero', 'Attento ai dinosauri... ma sono goffi!'));
    godRays(this, 5, 590);
    this.amb = new Ambient(this, { keys: ['leaf', 'leaf', 'petal'], count: 22, depth: 610, drift: 50, fall: 45 });
    this.add.image(0, 0, 'vignette').setOrigin(0).setScrollFactor(0).setDepth(620).setAlpha(0.6);
    const hint = this.add.text(W / 2, 190, 'Salta sulla testa dei dinosauri per rimbalzare!', textStyle(30)).setOrigin(0.5).setScrollFactor(0).setDepth(1000);
    this.tweens.add({ targets: hint, alpha: 0, delay: 6000, duration: 800 });
  }

  makeFruit(x, y, i) {
    const f = this.add.image(x, y, `fruit${i % 3}`).setDepth(12);
    this.tweens.add({ targets: f, y: y - 8, duration: 700 + (i % 4) * 90, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    return f;
  }

  update(time, delta) {
    if (this.done) return;
    this.updateHeroes(time, delta);
    this.amb.update(time, delta / 1000);
    const cam = this.cameras.main;
    this.far.tilePositionX = cam.scrollX * 0.1;
    this.mid.tilePositionX = cam.scrollX * 0.3;
    this.near.tilePositionX = cam.scrollX * 0.6;

    for (let i = this.items.length - 1; i >= 0; i--) {
      const f = this.items[i];
      if (this.hits(f.getBounds())) { this.items.splice(i, 1); this.collect(f); }
    }

    const dt = delta / 1000;
    const body = this.pawn.body;
    for (const d of this.dinos) {
      d.update(time, dt);
      if (d.dizzy) continue;
      const r = d.rect();
      if (!this.hits(r)) continue;
      if (body.velocity.y > 40 && body.bottom < r.top + 45) {
        d.stomp();
        this.bounce(920);
        hitstop(this, 70);
        shake(this, 0.01, 180);
        popText(this, d.img.x, r.top - 30, 'BOING!', 52, '#fff27a');
        sparkle(this, d.img.x, r.top, 0xffffff, 10);
        dust(this, d.img.x, r.top + 10, 5);
        if (!d.gaveFruit) {
          d.gaveFruit = true;
          const f = this.makeFruit(d.img.x, r.top - 40, Phaser.Math.Between(0, 2));
          this.tweens.add({ targets: f, y: r.top - 140, duration: 400, ease: 'Quad.Out' });
          this.items.push(f);
        }
      } else {
        this.knockBack(d.img.x);
      }
    }

    if (!this.found && Math.abs(this.pawn.x - this.nestX) < 120) this.hatch();
  }

  hatch() {
    this.found = true;
    this.talk('hero', 'Un uovo! Si muove...', 1600);
    this.tweens.killTweensOf(this.egg);
    this.tweens.add({
      targets: this.egg, angle: { from: -14, to: 14 }, duration: 110, yoyo: true, repeat: 6,
      onComplete: () => {
        this.egg.setVisible(false);
        music.stop();
        sfx.win();
        this.cameras.main.flash(250, 255, 255, 255);
        sparkle(this, this.nestX, GROUND - 80, 0xfff27a, 16);
        popText(this, this.nestX, GROUND - 200, 'CRACK!', 56, '#ffffff');
        const baby = this.add.image(this.nestX, GROUND - 30, 'baby').setOrigin(0.5, 1).setDepth(6).setScale(0);
        this.tweens.add({ targets: baby, scale: 1.3, duration: 500, ease: 'Back.Out' });
        this.tweens.add({ targets: baby, y: GROUND - 50, duration: 400, yoyo: true, repeat: -1, delay: 500, ease: 'Sine.InOut' });
        this.talk('buddy', 'Un cucciolo! Ciao piccolino!', 1800);
        this.time.delayedCall(2600, () => {
          this.done = true;
          this.cameras.main.fadeOut(700, 0, 0, 0);
          this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('End'));
        });
      },
    });
  }
}
