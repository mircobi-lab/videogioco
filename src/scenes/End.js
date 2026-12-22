import Phaser from 'phaser';
import { readPad } from '../lib/input.js';
import { music } from '../lib/music.js';
import { W, H, HEROES, other } from '../config.js';
import { textStyle } from '../lib/Level.js';
import { sfx } from '../lib/sfx.js';
import { Ambient } from '../lib/fx.js';

export class End extends Phaser.Scene {
  constructor() { super('End'); }

  create() {
    music.play('win');
    const hero = this.registry.get('hero') || 'riky';
    const buddy = other(hero);
    this.add.image(0, 0, 'sky-sunset').setOrigin(0);
    this.add.tileSprite(0, 0, W, H, 'far').setOrigin(0).setTint(0xb07aa8);
    this.add.tileSprite(0, 0, W, H, 'mid').setOrigin(0).setTint(0x8a6a8a);
    this.add.tileSprite(0, 650, W, 80, 'grass').setOrigin(0).setTint(0xd8b0a0);

    const burst = this.add.image(W / 2, 330, 'burst').setScale(1.3).setAlpha(0.2).setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({ targets: burst, angle: 360, duration: 30000, repeat: -1 });

    const res = this.registry.get('result');
    const headline = res ? res.title : `BRAVI, ${HEROES[hero].name} E ${HEROES[buddy].name}!`;
    const t = this.add.text(W / 2, 96, headline, { ...textStyle(78, '#ffd23f'), strokeThickness: 14 }).setOrigin(0.5);
    this.tweens.add({ targets: t, scale: { from: 0.96, to: 1.04 }, duration: 800, yoyo: true, repeat: -1 });

    const crystals = this.registry.get('crystals') ?? 0;
    const fruits = this.registry.get('fruits') ?? 0;
    const plate = this.add.graphics();
    if (res) {
      // risultato di kart o sprint
      const line = this.add.text(W / 2, 215, res.line, textStyle(34)).setOrigin(0.5);
      const pw = line.width + 80;
      plate.fillStyle(0x1a0f08, 0.5).fillRoundedRect(W / 2 - pw / 2, 180, pw, 70, 35).lineStyle(3, 0xffffff, 0.7).strokeRoundedRect(W / 2 - pw / 2, 180, pw, 70, 35);
      line.setDepth(1);
    } else {
      plate.fillStyle(0x1a0f08, 0.5).fillRoundedRect(W / 2 - 250, 180, 500, 70, 35).lineStyle(3, 0xffffff, 0.7).strokeRoundedRect(W / 2 - 250, 180, 500, 70, 35);
      this.add.image(W / 2 - 190, 215, 'crystal').setScale(0.8);
      this.add.text(W / 2 - 160, 215, `${crystals} cristalli`, textStyle(34)).setOrigin(0, 0.5);
      this.add.image(W / 2 + 50, 215, 'fruit0').setScale(0.8);
      this.add.text(W / 2 + 80, 215, `${fruits} frutti`, textStyle(34)).setOrigin(0, 0.5);
    }

    // l'eroe scelto davanti e più grande, il compagno accanto
    this.add.ellipse(330, 655, 190, 30, 0x000000, 0.3);
    this.add.ellipse(W - 330, 655, 160, 26, 0x000000, 0.3);
    const a = this.add.image(330, 656, `${hero}-big`).setOrigin(0.5, 1).setScale(0.78);
    const b = this.add.image(W - 330, 656, `${buddy}-big`).setOrigin(0.5, 1).setScale(0.62).setFlipX(true);
    this.tweens.add({ targets: a, y: 630, duration: 380, yoyo: true, repeat: -1, ease: 'Quad.Out' });
    this.tweens.add({ targets: b, y: 636, duration: 420, yoyo: true, repeat: -1, ease: 'Quad.Out', delay: 150 });
    this.add.image(W / 2, 660, 'nest').setOrigin(0.5, 1);
    const baby = this.add.image(W / 2, 628, 'baby').setOrigin(0.5, 1).setScale(1.4);
    this.tweens.add({ targets: baby, y: 598, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.InOut' });

    const btn = this.add.container(W / 2, 390);
    const bg = this.add.graphics();
    bg.fillStyle(0x000000, 0.25).fillRoundedRect(-184, -40, 380, 96, 30);
    bg.fillStyle(HEROES[hero].color, 1).fillRoundedRect(-190, -48, 380, 96, 30).lineStyle(5, 0xffffff, 1).strokeRoundedRect(-190, -48, 380, 96, 30);
    btn.add([bg, this.add.text(0, 0, 'GIOCA ANCORA', textStyle(42)).setOrigin(0.5)]);
    btn.setSize(380, 96).setInteractive({ useHandCursor: true });
    this.tweens.add({ targets: btn, scale: { from: 0.96, to: 1.04 }, duration: 650, yoyo: true, repeat: -1 });

    const again = () => {
      sfx.swap();
      this.cameras.main.fadeOut(400, 0, 0, 0);
      this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Menu'));
    };
    this.again = again;
    btn.on('pointerdown', again);
    this.input.keyboard.once('keydown-SPACE', again);
    this.input.keyboard.once('keydown-ENTER', again);

    // coriandoli e scintille
    const colors = [0xffd54f, 0xff7043, 0x7ccc5e, 0x4fc3f7, 0xec407a];
    for (let i = 0; i < 60; i++) {
      const c = this.add.rectangle(Phaser.Math.Between(0, W), Phaser.Math.Between(-600, -20), 10, 16, colors[i % colors.length]);
      this.tweens.add({ targets: c, y: H + 40, angle: 720, duration: Phaser.Math.Between(2500, 5000), repeat: -1, delay: Phaser.Math.Between(0, 2000) });
    }
    this.amb = new Ambient(this, { keys: ['spark'], count: 14, depth: 5, tint: 0xfff3c4, add: true, rise: true, fall: 30 });
    this.amb.items.forEach((s) => s.setScale(0.2 + Math.random() * 0.3));
    this.cameras.main.fadeIn(500, 0, 0, 0);
  }

  update(time, delta) {
    this.amb.update(time, delta / 1000);
    const p = readPad();
    if (p && p.action && this._pa === false && !this.leaving) { this.leaving = true; this.again(); }
    this._pa = p ? p.action : true;
  }
}
