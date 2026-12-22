import Phaser from 'phaser';
import { readPad } from '../lib/input.js';
import { music } from '../lib/music.js';
import { W, H } from '../config.js';
import { textStyle } from '../lib/Level.js';
import { unlockAudio, sfx } from '../lib/sfx.js';
import { Ambient } from '../lib/fx.js';

export class Title extends Phaser.Scene {
  constructor() { super('Title'); }

  create() {
    this.add.image(0, 0, 'sky-sunset').setOrigin(0);
    this.far = this.add.tileSprite(0, 0, W, H, 'far').setOrigin(0).setTint(0xb07aa8);
    this.mid = this.add.tileSprite(0, 0, W, H, 'mid').setOrigin(0).setTint(0x7a5a7a);
    this.near = this.add.tileSprite(0, 0, W, H, 'near').setOrigin(0).setTint(0x4a3048);

    // ingresso dell'antro con la luce che ne esce
    const g = this.add.graphics();
    g.fillStyle(0x5a4430).fillEllipse(230, 650, 500, 430);
    g.fillStyle(0x7a6045).fillEllipse(200, 630, 440, 380);
    g.fillStyle(0x0d0805).fillEllipse(240, 690, 280, 300);
    this.add.image(240, 600, 'glow').setScale(2.2).setTint(0x9ff0ff).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.35);
    this.add.tileSprite(0, 650, W, 80, 'grass').setOrigin(0).setTint(0xc89a9a);

    // raggi rotanti dietro al logo
    const burst = this.add.image(W / 2 + 120, 120, 'burst').setScale(0.9).setAlpha(0.18).setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({ targets: burst, angle: 360, duration: 40000, repeat: -1 });
    const logo = this.add.image(W / 2 + 120, 105, 'logo').setScale(0.9);
    this.tweens.add({ targets: logo, y: 113, duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.InOut' });

    const ribbon = this.add.graphics();
    ribbon.fillStyle(0x8a2a1a, 1).fillRoundedRect(W / 2 - 110, 196, 460, 58, 14);
    ribbon.fillStyle(0xd94a2a, 1).fillRoundedRect(W / 2 - 116, 190, 460, 58, 14);
    this.add.text(W / 2 + 114, 219, 'L’ANTRO SEGRETO', textStyle(36, '#ffffff')).setOrigin(0.5);

    const riky = this.add.image(600, 676, 'riky-big').setOrigin(0.5, 1).setScale(0.6);
    const leo = this.add.image(820, 680, 'leo-big').setOrigin(0.5, 1).setScale(0.6);
    for (const [img, d] of [[riky, 0], [leo, 250]]) {
      this.add.ellipse(img.x, img.y - 2, 150, 26, 0x000000, 0.3);
      img.setDepth(5);
      this.tweens.add({ targets: img, y: img.y - 10, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.InOut', delay: d });
    }

    const tap = this.add.text(W - 200, 520, 'TOCCA PER\nINIZIARE', textStyle(40, '#ffffff')).setOrigin(0.5).setDepth(6);
    this.tweens.add({ targets: tap, scale: { from: 0.94, to: 1.06 }, duration: 700, yoyo: true, repeat: -1 });

    this.amb = new Ambient(this, { keys: ['glow'], count: 22, depth: 8, tint: 0xffe9a8, add: true, rise: true, fall: 40 });
    this.amb.items.forEach((s) => s.setScale(0.08 + Math.random() * 0.1));

    const go = () => {
      unlockAudio();
      sfx.swap();
      music.play('title');
      const s = this.scale;
      const ios = /iPhone|iPod/.test(navigator.userAgent);
      if (!ios && s.fullscreenAvailable && !s.isFullscreen && this.sys.game.device.input.touch) {
        try { s.startFullscreen(); } catch (e) { /* non supportato */ }
      }
      this.cameras.main.fadeOut(400, 0, 0, 0);
      this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Menu'));
    };
    this.go = go;
    this._pa = true;
    this.input.once('pointerdown', go);
    this.input.keyboard.once('keydown', go);
  }

  update(time, delta) {
    const p = readPad();
    if (p && p.action && !this._pa && !this.started) { this.started = true; this.go(); }
    this._pa = p ? p.action : false;
    this.far.tilePositionX = time * 0.008;
    this.mid.tilePositionX = time * 0.02;
    this.near.tilePositionX = time * 0.04;
    this.amb.update(time, delta / 1000);
  }
}
