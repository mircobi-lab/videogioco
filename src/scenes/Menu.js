import Phaser from 'phaser';
import { music } from '../lib/music.js';
import { W, H } from '../config.js';
import { textStyle } from '../lib/Level.js';
import { unlockAudio, sfx } from '../lib/sfx.js';
import { Ambient, sparkle } from '../lib/fx.js';

// Scelta della modalità: avventura, kart o sprint.
const MODES = [
  { id: 'avventura', title: 'AVVENTURA', sub: 'L’antro e la foresta', color: 0x3fa564, icon: 'egg', scale: 0.9 },
  { id: 'kart', title: 'KART', sub: 'Corsa contro i dinosauri', color: 0xff8c1a, icon: 'kart-riky', scale: 0.7 },
  { id: 'sprint', title: 'SPRINT', sub: 'Veloce come il vento', color: 0x14b8c9, icon: 'loop', scale: 0.32 },
];

export class Menu extends Phaser.Scene {
  constructor() { super('Menu'); }

  create() {
    music.play('title');
    this.add.image(0, 0, 'sky-sunset').setOrigin(0);
    this.add.tileSprite(0, 0, W, H, 'far').setOrigin(0).setTint(0xb07aa8);
    this.add.tileSprite(0, 0, W, H, 'mid').setOrigin(0).setTint(0x6a4a6a);
    this.amb = new Ambient(this, { keys: ['glow'], count: 18, depth: 2, tint: 0xffe9a8, add: true, rise: true, fall: 40 });
    this.amb.items.forEach((s) => s.setScale(0.06 + Math.random() * 0.08));

    const banner = this.add.graphics();
    banner.fillStyle(0x1a0f08, 0.7).fillRoundedRect(W / 2 - 300, 26, 600, 74, 37).lineStyle(4, 0xffffff, 0.85).strokeRoundedRect(W / 2 - 300, 26, 600, 74, 37);
    this.add.text(W / 2, 63, 'A COSA GIOCHIAMO?', textStyle(42)).setOrigin(0.5);

    this.cards = MODES.map((m, i) => {
      const x = 240 + i * 400, y = 400;
      const c = this.add.container(x, y);
      const g = this.add.graphics();
      g.fillStyle(0x000000, 0.25).fillRoundedRect(-160, -200, 330, 420, 34);
      g.fillStyle(m.color, 1).fillRoundedRect(-170, -210, 330, 420, 34);
      g.fillStyle(0xffffff, 0.16).fillRoundedRect(-170, -210, 330, 150, { tl: 34, tr: 34, bl: 0, br: 0 });
      g.lineStyle(5, 0xffffff, 0.95).strokeRoundedRect(-170, -210, 330, 420, 34);
      const halo = this.add.image(-5, -50, 'glow').setScale(2.2).setAlpha(0.5).setBlendMode(Phaser.BlendModes.ADD);
      const icon = this.add.image(-5, -50, m.icon).setScale(m.scale);
      const title = this.add.text(-5, 100, m.title, { ...textStyle(48), strokeThickness: 9 }).setOrigin(0.5);
      const sub = this.add.text(-5, 155, m.sub, textStyle(22, '#fff3c4')).setOrigin(0.5);
      c.add([g, halo, icon, title, sub]);
      c.setSize(330, 420).setInteractive({ useHandCursor: true });
      c.on('pointerover', () => this.tweens.add({ targets: c, scale: 1.05, duration: 150 }));
      c.on('pointerout', () => this.tweens.add({ targets: c, scale: 1, duration: 150 }));
      c.on('pointerdown', () => this.pick(m, c));
      this.tweens.add({ targets: icon, y: -60, duration: 900 + i * 120, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
      if (m.id === 'sprint') this.tweens.add({ targets: icon, angle: 360, duration: 6000, repeat: -1 });
      c.setScale(0);
      this.tweens.add({ targets: c, scale: 1, duration: 400, delay: 100 + i * 120, ease: 'Back.Out' });
      return c;
    });
    const kb = this.input.keyboard;
    kb.on('keydown-ONE', () => this.pick(MODES[0], this.cards[0]));
    kb.on('keydown-TWO', () => this.pick(MODES[1], this.cards[1]));
    kb.on('keydown-THREE', () => this.pick(MODES[2], this.cards[2]));
    kb.on('keydown-ENTER', () => this.pick(MODES[0], this.cards[0]));
    this.cameras.main.fadeIn(400, 0, 0, 0);
  }

  pick(m, card) {
    if (this.picked) return;
    this.picked = true;
    unlockAudio();
    sfx.swap();
    this.registry.set('mode', m.id);
    sparkle(this, card.x, card.y - 50, 0xfff27a, 12, 50);
    this.tweens.add({ targets: card, scale: 1.12, duration: 200, yoyo: true });
    this.time.delayedCall(450, () => {
      this.cameras.main.fadeOut(350, 0, 0, 0);
      this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Select'));
    });
  }

  update(time, delta) { this.amb.update(time, delta / 1000); }
}
