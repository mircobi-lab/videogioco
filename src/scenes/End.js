import Phaser from 'phaser';
import { W, H } from '../config.js';
import { textStyle } from '../lib/Level.js';
import { sfx } from '../lib/sfx.js';

export class End extends Phaser.Scene {
  constructor() { super('End'); }

  create() {
    this.add.image(0, 0, 'sky').setOrigin(0);
    this.add.tileSprite(0, 0, W, H, 'far').setOrigin(0);
    this.add.tileSprite(0, 0, W, H, 'mid').setOrigin(0);
    this.add.tileSprite(0, 640, W, 80, 'grass').setOrigin(0);

    const t = this.add.text(W / 2, 110, 'BRAVI, RIKY E LEO!', textStyle(84, '#ffd54f')).setOrigin(0.5);
    this.tweens.add({ targets: t, scale: { from: 0.95, to: 1.05 }, duration: 800, yoyo: true, repeat: -1 });

    const crystals = this.registry.get('crystals') ?? 0;
    const fruits = this.registry.get('fruits') ?? 0;
    this.add.image(W / 2 - 150, 230, 'crystal');
    this.add.text(W / 2 - 115, 230, `${crystals} cristalli`, textStyle(38)).setOrigin(0, 0.5);
    this.add.image(W / 2 + 90, 230, 'fruit0');
    this.add.text(W / 2 + 125, 230, `${fruits} frutti`, textStyle(38)).setOrigin(0, 0.5);

    this.add.image(380, 640, 'riky').setOrigin(0.5, 1).setScale(0.75);
    this.add.image(W - 380, 640, 'leo').setOrigin(0.5, 1).setScale(0.75);
    this.add.image(W / 2, 650, 'nest').setOrigin(0.5, 1);
    const baby = this.add.image(W / 2, 620, 'baby').setOrigin(0.5, 1).setScale(1.4);
    this.tweens.add({ targets: baby, y: 590, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.InOut' });

    const btn = this.add.container(W / 2, 400);
    const bg = this.add.graphics();
    bg.fillStyle(0x43a047, 1).fillRoundedRect(-190, -48, 380, 96, 30).lineStyle(6, 0x2b1d0e, 1).strokeRoundedRect(-190, -48, 380, 96, 30);
    btn.add([bg, this.add.text(0, 0, 'GIOCA ANCORA', textStyle(42))]);
    btn.list[1].setOrigin(0.5);
    btn.setSize(380, 96).setInteractive({ useHandCursor: true });
    this.tweens.add({ targets: btn, scale: { from: 0.96, to: 1.04 }, duration: 650, yoyo: true, repeat: -1 });

    const again = () => {
      sfx.swap();
      this.cameras.main.fadeOut(400, 0, 0, 0);
      this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Title'));
    };
    btn.on('pointerdown', again);
    this.input.keyboard.once('keydown-SPACE', again);
    this.input.keyboard.once('keydown-ENTER', again);

    // coriandoli
    const colors = [0xffd54f, 0xff7043, 0x7ccc5e, 0x4fc3f7, 0xec407a];
    for (let i = 0; i < 60; i++) {
      const c = this.add.rectangle(Phaser.Math.Between(0, W), Phaser.Math.Between(-600, -20), 10, 16, colors[i % colors.length]);
      this.tweens.add({ targets: c, y: H + 40, angle: 720, duration: Phaser.Math.Between(2500, 5000), repeat: -1, delay: Phaser.Math.Between(0, 2000) });
    }
    this.cameras.main.fadeIn(500, 0, 0, 0);
  }
}
