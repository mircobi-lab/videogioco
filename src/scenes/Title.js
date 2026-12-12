import Phaser from 'phaser';
import { W, H } from '../config.js';
import { textStyle } from '../lib/Level.js';
import { unlockAudio, sfx } from '../lib/sfx.js';

export class Title extends Phaser.Scene {
  constructor() { super('Title'); }

  create() {
    this.registry.set('crystals', 0);
    this.registry.set('fruits', 0);

    this.add.image(0, 0, 'sky').setOrigin(0);
    this.far = this.add.tileSprite(0, 0, W, H, 'far').setOrigin(0);
    this.mid = this.add.tileSprite(0, 0, W, H, 'mid').setOrigin(0);
    this.near = this.add.tileSprite(0, 0, W, H, 'near').setOrigin(0);

    // ingresso dell'antro
    const g = this.add.graphics();
    g.fillStyle(0x5d4f45).fillEllipse(260, 640, 520, 420);
    g.fillStyle(0x0b0a0d).fillEllipse(270, 680, 300, 300);
    this.add.tileSprite(0, 640, W, 80, 'grass').setOrigin(0);

    const title = this.add.text(W / 2 + 140, 150, 'RIKY & LEO', textStyle(108, '#ffd54f')).setOrigin(0.5);
    this.add.text(W / 2 + 140, 245, 'L’ANTRO SEGRETO', textStyle(46, '#ffffff')).setOrigin(0.5);
    this.tweens.add({ targets: title, angle: { from: -2, to: 2 }, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.InOut' });

    const riky = this.add.image(620, 650, 'riky').setOrigin(0.5, 1).setScale(0.75);
    const leo = this.add.image(820, 650, 'leo').setOrigin(0.5, 1).setScale(0.75);
    this.tweens.add({ targets: riky, y: 640, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    this.tweens.add({ targets: leo, y: 642, duration: 470, yoyo: true, repeat: -1, ease: 'Sine.InOut', delay: 200 });

    const tap = this.add.text(W - 250, 470, 'TOCCA PER\nINIZIARE', textStyle(44, '#ffffff')).setOrigin(0.5);
    this.tweens.add({ targets: tap, scale: { from: 0.94, to: 1.06 }, duration: 700, yoyo: true, repeat: -1 });

    const go = () => {
      unlockAudio();
      sfx.swap();
      const s = this.scale;
      const ios = /iPhone|iPod/.test(navigator.userAgent);
      if (!ios && s.fullscreenAvailable && !s.isFullscreen && this.sys.game.device.input.touch) {
        try { s.startFullscreen(); } catch (e) { /* non supportato */ }
      }
      this.cameras.main.fadeOut(500, 0, 0, 0);
      this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Cave'));
    };
    this.input.once('pointerdown', go);
    this.input.keyboard.once('keydown', go);
  }

  update(time) {
    this.far.tilePositionX = time * 0.01;
    this.mid.tilePositionX = time * 0.025;
    this.near.tilePositionX = time * 0.05;
  }
}
