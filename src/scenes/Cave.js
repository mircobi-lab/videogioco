import Phaser from 'phaser';
import { music } from '../lib/music.js';
import { W, H } from '../config.js';
import { Level, textStyle } from '../lib/Level.js';
import { Ambient } from '../lib/fx.js';

const WORLD = 3400;
const GROUND = 620;

// Livello 1: il percorso al buio dentro l'antro. Si vede solo intorno alla torcia.
export class Cave extends Level {
  constructor() { super('Cave'); }

  create() {
    music.play('cave');
    this.bg = this.add.tileSprite(0, 0, W, H, 'cave-bg').setOrigin(0).setScrollFactor(0);
    this.solids = this.physics.add.staticGroup();

    const ground = this.add.tileSprite(0, GROUND, WORLD, H - GROUND + 40, 'cave-ground').setOrigin(0);
    this.physics.add.existing(ground, true);
    this.solids.add(ground);

    // sporgenze di roccia [x, y, larghezza, altezza]
    const plats = [
      [520, 520, 192, 40], [760, 430, 160, 40], [1080, 540, 128, 80], [1300, 470, 192, 40],
      [1560, 380, 160, 40], [1840, 500, 128, 120], [2100, 420, 224, 40], [2440, 540, 128, 80],
      [2640, 450, 192, 40],
    ];
    for (const [x, y, w, h] of plats) {
      const p = this.add.tileSprite(x, y, w, h, 'cave-plat').setOrigin(0);
      this.physics.add.existing(p, true);
      if (h <= 40) {
        // sporgenza sottile: ci si passa sotto e ci si atterra sopra saltando
        p.body.checkCollision.down = false;
        p.body.checkCollision.left = false;
        p.body.checkCollision.right = false;
      }
      this.solids.add(p);
    }

    // stalattiti dal soffitto
    const r = new Phaser.Math.RandomDataGenerator(['antro']);
    for (let x = 40; x < WORLD; x += r.between(90, 170)) {
      this.add.image(x, -10, 'stalactite').setOrigin(0.5, 0).setScale(r.realInRange(0.5, 1.1)).setDepth(5);
    }

    // funghetti luminosi (decorazione, si vedono anche al buio)
    this.glows = [];
    for (const [x, y] of [[300, GROUND], [980, GROUND], [1700, GROUND], [2300, GROUND], [2900, GROUND], [1380, 470], [2180, 420]]) {
      this.add.image(x, y, 'mushroom').setOrigin(0.5, 1).setDepth(510);
      const gl = this.add.image(x, y - 18, 'glow').setDepth(509).setScale(0.9).setTint(0xb388ff).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.5);
      this.glows.push(gl);
    }

    // cristalli da raccogliere
    this.items = [];
    const spots = [[640, 470], [840, 380], [1150, 470], [1396, 420], [1640, 330], [1900, 430], [2210, 370], [2500, 470], [2730, 400], [3000, 560]];
    for (const [x, y] of spots) {
      const glow = this.add.image(x, y, 'glow').setDepth(508).setScale(0.8).setTint(0x9ff0ff).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.7);
      const c = this.add.image(x, y, 'crystal').setDepth(511);
      c.glow = glow;
      this.tweens.add({ targets: [c, glow], y: y - 10, duration: 900 + r.between(0, 300), yoyo: true, repeat: -1, ease: 'Sine.InOut' });
      this.items.push(c);
    }

    // uscita luminosa verso la foresta
    this.exitX = 3220;
    const light = this.add.graphics().setDepth(520);
    light.fillStyle(0xfff8d0, 1).fillRoundedRect(this.exitX, 300, 220, GROUND - 300, 60);
    for (let i = 0; i < 4; i++) {
      this.add.image(this.exitX + 60, 460, 'glow').setDepth(519).setScale(4 + i).setAlpha(0.35 - i * 0.07).setBlendMode(Phaser.BlendModes.ADD).setTint(0xfff3b0);
    }
    this.add.image(this.exitX + 110, GROUND, 'grass').setOrigin(0.5, 1).setDepth(521).setScale(1.7, 0.4);

    // gocce d'acqua
    this.time.addEvent({
      delay: 700, loop: true, callback: () => {
        const cam = this.cameras.main;
        const x = cam.scrollX + Phaser.Math.Between(0, W);
        const d = this.add.image(x, 20, 'px').setTint(0x9be7ff).setScale(1, 3).setDepth(30);
        this.tweens.add({ targets: d, y: GROUND - 4, duration: 900, ease: 'Quad.In', onComplete: () => d.destroy() });
      },
    });

    this.setupLevel({ worldW: WORLD, startX: 540, groundY: GROUND, hudIcon: 'crystals' });

    // il buio: un velo con un buco di luce che segue chi guida
    this.dark = this.add.image(0, 0, 'dark').setScrollFactor(0).setDepth(500);

    this.cameras.main.fadeIn(600, 0, 0, 0);
    this.time.delayedCall(700, () => this.talk('hero', 'Che buio! Resta vicino a me!'));
    this.time.delayedCall(800, () => this.talk('buddy', 'Guarda, cristalli che brillano!'));
    // lucciole e pulviscolo che brillano nel buio
    this.amb = new Ambient(this, { keys: ['glow'], count: 26, depth: 512, tint: 0xffd98a, add: true, rise: true, fall: 26 });
    this.amb.items.forEach((s) => s.setScale(0.05 + Math.random() * 0.07));
    this.add.image(0, 0, 'vignette').setOrigin(0).setScrollFactor(0).setDepth(530);
    this.saidLight = false;
    this.leaving = false;

    this.hint = this.add.text(W / 2, 190, 'Raccogli i cristalli e cerca la luce', textStyle(30)).setOrigin(0.5).setScrollFactor(0).setDepth(1000);
    this.tweens.add({ targets: this.hint, alpha: 0, delay: 4500, duration: 800 });
  }

  update(time, delta) {
    if (this.leaving) return;
    this.updateHeroes(time, delta);
    this.amb.update(time, delta / 1000);
    const cam = this.cameras.main;
    this.bg.tilePositionX = cam.scrollX * 0.3;

    // la torcia illumina intorno a chi guida; vicino all'uscita il buio si dirada
    this.dark.setPosition((this.pawn.x * 0.7 + this.follower.x * 0.3) - cam.scrollX, this.pawn.y - cam.scrollY - 20);
    const near = Phaser.Math.Clamp((this.pawn.x - 2500) / 700, 0, 1);
    this.dark.setAlpha(1 - near * 0.75);

    for (const g of this.glows) g.setAlpha(0.4 + Math.sin(time * 0.003 + g.x) * 0.15);

    for (let i = this.items.length - 1; i >= 0; i--) {
      const c = this.items[i];
      if (this.hits(c.getBounds())) {
        this.items.splice(i, 1);
        c.glow.destroy();
        this.collect(c);
      }
    }

    if (!this.saidLight && this.pawn.x > 2600) {
      this.saidLight = true;
      this.talk('hero', 'C’è luce laggiù!', 1800);
    }

    if (this.pawn.x > this.exitX + 40) {
      this.leaving = true;
      this.pawn.body.setVelocity(0, 0);
      this.cameras.main.fadeOut(900, 255, 255, 255);
      this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Forest'));
    }
  }
}
