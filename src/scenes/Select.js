import Phaser from 'phaser';
import { readPad } from '../lib/input.js';
import { music } from '../lib/music.js';
import { W, H, HEROES } from '../config.js';
import { textStyle } from '../lib/Level.js';
import { unlockAudio, sfx } from '../lib/sfx.js';
import { sparkle } from '../lib/fx.js';

// Scelta del personaggio: a sinistra Riky, a destra Leo.
// Chi scegli guida, l'altro ti segue nell'avventura.
const DIVIDE = (y) => 700 - 120 * (y / H); // la diagonale tra i due pannelli

export class Select extends Phaser.Scene {
  constructor() { super('Select'); }

  create() {
    music.play('title');
    this.registry.set('crystals', 0);
    this.registry.set('fruits', 0);
    this.registry.set('result', null);
    this.mode = this.registry.get('mode') || 'avventura';
    this.chosen = null;
    this.add.image(0, 0, 'select-bg').setOrigin(0);

    this.panels = {};
    const make = (key, cx, side, nx) => {
      const info = HEROES[key];
      const burst = this.add.image(cx, 380, 'burst').setScale(0.75).setAlpha(0.14).setBlendMode(Phaser.BlendModes.ADD);
      this.tweens.add({ targets: burst, angle: side * 360, duration: 30000, repeat: -1 });
      const halo = this.add.image(cx, 420, 'glow').setScale(4.2).setAlpha(0.35).setBlendMode(Phaser.BlendModes.ADD).setTint(0xfff3c4);
      this.add.ellipse(cx, 668, 200, 34, 0x000000, 0.32);
      const art = this.add.image(cx, 670, `${key}-big`).setOrigin(0.5, 1).setScale(key === 'riky' ? 0.86 : 0.9);
      art.base = art.scale;
      this.tweens.add({ targets: art, y: 660, duration: 1000 + side * 80, yoyo: true, repeat: -1, ease: 'Sine.InOut' });

      // nome e caratteristiche
      const name = this.add.text(nx, 190, info.name, { ...textStyle(96, '#ffffff'), stroke: '#2b1a12', strokeThickness: 14 }).setOrigin(0.5).setAngle(-6);
      const card = this.add.container(nx, 340);
      const cg = this.add.graphics();
      cg.fillStyle(0x1a0f08, 0.55).fillRoundedRect(-150, -70, 300, 150, 22).lineStyle(3, 0xffffff, 0.7).strokeRoundedRect(-150, -70, 300, 150, 22);
      const stars = (n) => '★'.repeat(n) + '☆'.repeat(3 - n);
      const s1 = this.add.text(-130, -40, 'SALTO', textStyle(24)).setOrigin(0, 0.5);
      const v1 = this.add.text(130, -40, stars(info.stats.salto), textStyle(30, '#ffd23f')).setOrigin(1, 0.5);
      const s2 = this.add.text(-130, 4, 'VELOCITÀ', textStyle(24)).setOrigin(0, 0.5);
      const v2 = this.add.text(130, 4, stars(info.stats.velocita), textStyle(30, '#ffd23f')).setOrigin(1, 0.5);
      const m = this.add.text(0, 50, info.motto, textStyle(24, '#fff3c4')).setOrigin(0.5);
      card.add([cg, s1, v1, s2, v2, m]);
      const dim = this.add.graphics().setDepth(50).setAlpha(0);
      dim.fillStyle(0x000000, 1);
      const pts = side < 0 ? [[0, 0], [700, 0], [580, H], [0, H]] : [[700, 0], [W, 0], [W, H], [580, H]];
      dim.fillPoints(pts.map(([x, y]) => new Phaser.Math.Vector2(x, y)), true);
      this.panels[key] = { art, name, card, halo, dim };
    };
    make('riky', 420, -1, 165);
    make('leo', 870, 1, 1110);

    const banner = this.add.graphics().setDepth(60);
    banner.fillStyle(0x1a0f08, 0.75).fillRoundedRect(W / 2 - 330, 22, 660, 72, 36).lineStyle(4, 0xffffff, 0.85).strokeRoundedRect(W / 2 - 330, 22, 660, 72, 36);
    this.add.text(W / 2, 58, 'SCEGLI IL TUO ESPLORATORE', textStyle(38, '#ffffff')).setOrigin(0.5).setDepth(61);
    const hint = this.add.text(W / 2, H - 34, 'Tocca Riky o Leo', textStyle(26, '#fff3c4')).setOrigin(0.5).setDepth(61);
    this.tweens.add({ targets: hint, alpha: 0.4, duration: 700, yoyo: true, repeat: -1 });

    this.focus = null;
    this.setFocus('riky');

    this.input.on('pointermove', (p) => this.setFocus(p.x < DIVIDE(p.y) ? 'riky' : 'leo'));
    this.input.on('pointerdown', (p) => this.choose(p.x < DIVIDE(p.y) ? 'riky' : 'leo'));
    const kb = this.input.keyboard;
    kb.on('keydown-LEFT', () => this.setFocus('riky'));
    kb.on('keydown-RIGHT', () => this.setFocus('leo'));
    kb.on('keydown-ENTER', () => this.choose(this.focus));
    kb.on('keydown-SPACE', () => this.choose(this.focus));

    this.cameras.main.fadeIn(400, 0, 0, 0);
  }

  update() {
    const p = readPad();
    if (!p) return;
    if (p.x < -0.5) this.setFocus('riky');
    if (p.x > 0.5) this.setFocus('leo');
    if (p.action && this._pa === false) this.choose(this.focus || 'riky');
    this._pa = p.action;
  }

  setFocus(key) {
    if (this.chosen || this.focus === key) return;
    this.focus = key;
    for (const [k, p] of Object.entries(this.panels)) {
      const on = k === key;
      this.tweens.add({ targets: p.dim, alpha: on ? 0 : 0.35, duration: 180 });
      this.tweens.add({ targets: p.art, scale: p.art.base * (on ? 1.06 : 0.96), duration: 220, ease: 'Back.Out' });
      this.tweens.add({ targets: p.halo, alpha: on ? 0.5 : 0.15, duration: 220 });
    }
  }

  choose(key) {
    if (this.chosen) return;
    unlockAudio();
    this.focus = null;
    this.setFocus(key);
    this.chosen = key;
    this.registry.set('hero', key);
    sfx.win();
    const p = this.panels[key];
    this.cameras.main.flash(200, 255, 255, 255);
    this.cameras.main.shake(180, 0.006);
    sparkle(this, p.art.x, 380, 0xfff27a, 14, 70);
    this.tweens.add({ targets: p.art, scale: p.art.base * 1.18, duration: 300, ease: 'Back.Out' });
    this.tweens.add({ targets: this.panels[key === 'riky' ? 'leo' : 'riky'].dim, alpha: 0.6, duration: 200 });
    const stamp = this.add.text(W / 2, H / 2 + 40, `TOCCA A TE, ${HEROES[key].name}!`, { ...textStyle(64, '#ffffff'), stroke: HEROES[key].css, strokeThickness: 14 })
      .setOrigin(0.5).setDepth(80).setScale(3).setAlpha(0).setAngle(-5);
    this.tweens.add({ targets: stamp, scale: 1, alpha: 1, duration: 260, ease: 'Back.Out' });
    this.time.delayedCall(1400, () => {
      this.cameras.main.fadeOut(400, 0, 0, 0);
      this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start({ kart: 'Kart', sprint: 'Sprint', stormo: 'Stormo', tempio: 'Tempio', labirinto: 'Labirinto' }[this.mode] || 'Intro'));
    });
  }
}
