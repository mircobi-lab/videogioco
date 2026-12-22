import Phaser from 'phaser';
import { W, H } from '../config.js';
import { makeTextures, makeLogo, makeExtraTextures } from '../lib/textures.js';
import { makeRetroTextures } from '../lib/textures3.js';

export class Boot extends Phaser.Scene {
  constructor() { super('Boot'); }

  preload() {
    const bar = this.add.rectangle(W / 2 - 200, H / 2, 4, 24, 0xffb627).setOrigin(0, 0.5);
    this.add.rectangle(W / 2, H / 2, 408, 32).setStrokeStyle(3, 0xffffff, 0.6);
    this.load.on('progress', (p) => { bar.width = 400 * p; });
    for (const k of ['riky', 'leo']) {
      this.load.image(k, `assets/${k}.png`);
      this.load.image(`${k}-big`, `assets/${k}-big.png`);
      this.load.image(`${k}-face`, `assets/${k}-face.png`);
    }
    this.load.image('intro', 'assets/intro.jpg');
  }

  async create() {
    // carattere arrotondato Fredoka (licenza OFL, vedi public/fonts)
    try {
      const face = new FontFace('Fredoka', 'url(fonts/Fredoka.ttf)', { weight: '300 700' });
      document.fonts.add(await face.load());
    } catch (e) {
      console.warn('Font non caricato, uso quello di sistema', e);
    }
    makeTextures(this);
    makeLogo(this);
    makeExtraTextures(this);
    makeRetroTextures(this);
    const q = new URLSearchParams(location.search);
    const hero = q.get('eroe');
    if (hero === 'riky' || hero === 'leo') this.registry.set('hero', hero);
    const mode = q.get('modo');
    if (['avventura', 'kart', 'sprint', 'stormo', 'tempio', 'labirinto'].includes(mode)) this.registry.set('mode', mode);
    const start = q.get('scena');
    this.scene.start(['Menu', 'Select', 'Intro', 'Cave', 'Forest', 'Kart', 'Sprint', 'Stormo', 'Tempio', 'Labirinto', 'End'].includes(start) ? start : 'Title');
  }
}
