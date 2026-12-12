import Phaser from 'phaser';
import { W, H } from '../config.js';
import { makeTextures } from '../lib/textures.js';

export class Boot extends Phaser.Scene {
  constructor() { super('Boot'); }

  preload() {
    const bar = this.add.rectangle(W / 2 - 200, H / 2, 4, 24, 0x7ccc5e).setOrigin(0, 0.5);
    this.add.rectangle(W / 2, H / 2, 408, 32).setStrokeStyle(3, 0xffffff, 0.6);
    this.load.on('progress', (p) => { bar.width = 400 * p; });
    this.load.image('riky', 'assets/riky.png');
    this.load.image('leo', 'assets/leo.png');
  }

  async create() {
    makeTextures(this);
    // carattere arrotondato Fredoka (licenza OFL, vedi public/fonts)
    try {
      const face = new FontFace('Fredoka', 'url(fonts/Fredoka.ttf)', { weight: '300 700' });
      document.fonts.add(await face.load());
    } catch (e) {
      console.warn('Font non caricato, uso quello di sistema', e);
    }
    const start = new URLSearchParams(location.search).get('scena');
    this.scene.start(['Cave', 'Forest', 'End'].includes(start) ? start : 'Title');
  }
}
