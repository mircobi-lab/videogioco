import Phaser from 'phaser';
import { readPad } from '../lib/input.js';
import { music } from '../lib/music.js';
import { W, H, HEROES, other } from '../config.js';
import { textStyle } from '../lib/Level.js';
import { sfx } from '../lib/sfx.js';
import { Ambient } from '../lib/fx.js';

// Breve racconto d'apertura sull'immagine di Riky e Leo davanti all'antro.
export class Intro extends Phaser.Scene {
  constructor() { super('Intro'); }

  create() {
    music.play('cave');
    const hero = this.registry.get('hero') || 'riky';
    const buddy = other(hero);
    const lines = [
      [null, 'Un giorno Riky e Leo, piccoli esploratori, trovano un antro misterioso...'],
      [null, 'Dentro è buio pesto. Ma laggiù qualcosa brilla!'],
      [hero, `Andiamo! Resta vicino a me, ${HEROES[buddy].name === 'LEO' ? 'Leo' : 'Riky'}!`],
      [buddy, 'Sì! Che avventura!'],
    ];

    // l'immagine riempie lo schermo e si avvicina piano (effetto cinema)
    const img = this.add.image(W / 2, H / 2, 'intro');
    const cover = Math.max(W / img.width, H / img.height);
    img.setScale(cover).setY(H / 2 + 120);
    this.tweens.add({ targets: img, scale: cover * 1.12, y: H / 2 + 60, duration: 14000, ease: 'Sine.Out' });
    this.add.image(0, 0, 'vignette').setOrigin(0).setAlpha(0.9);
    // bande da cinema
    this.add.rectangle(0, 0, W, 54, 0x000000).setOrigin(0);
    this.add.rectangle(0, H - 54, W, 54, 0x000000).setOrigin(0);
    this.amb = new Ambient(this, { keys: ['glow'], count: 16, depth: 5, tint: 0xffe2a0, add: true, rise: true, fall: 30 });
    this.amb.items.forEach((s) => s.setScale(0.06 + Math.random() * 0.08));

    // riquadro del racconto
    this.box = this.add.container(0, 0).setDepth(10);
    const g = this.add.graphics();
    g.fillStyle(0x1a0f08, 0.82).fillRoundedRect(140, H - 210, W - 280, 130, 26);
    g.lineStyle(4, 0xffffff, 0.85).strokeRoundedRect(140, H - 210, W - 280, 130, 26);
    this.face = this.add.image(196, H - 210, 'riky-face').setScale(0.55).setVisible(false);
    this.name = this.add.text(250, H - 210, '', textStyle(26)).setOrigin(0, 0.5);
    this.text = this.add.text(180, H - 186, '', { ...textStyle(30), align: 'left', strokeThickness: 0, wordWrap: { width: W - 360 } });
    this.box.add([g, this.face, this.name, this.text]);

    const skip = this.add.text(W - 40, 27, 'SALTA ▶▶', textStyle(24)).setOrigin(1, 0.5).setDepth(11).setInteractive({ useHandCursor: true });
    skip.on('pointerdown', (p, x, y, e) => { e?.stopPropagation?.(); this.finish(); });

    this.lines = lines;
    this.idx = -1;
    this.next();
    this.input.on('pointerdown', () => this.advance());
    this.input.keyboard.on('keydown', () => this.advance());
    this.cameras.main.fadeIn(600, 0, 0, 0);
  }

  next() {
    this.idx++;
    if (this.idx >= this.lines.length) return this.finish();
    const [who, line] = this.lines[this.idx];
    if (who) {
      this.face.setTexture(`${who}-face`).setVisible(true);
      this.name.setText(HEROES[who].name).setStroke(HEROES[who].css, 8);
      this.text.setX(250);
      this.text.setWordWrapWidth(W - 430);
    } else {
      this.face.setVisible(false);
      this.name.setText('');
      this.text.setX(180);
      this.text.setWordWrapWidth(W - 360);
    }
    this.full = line;
    this.shown = 0;
    this.typer?.remove();
    this.typer = this.time.addEvent({ delay: 30, repeat: line.length - 1, callback: () => { this.shown++; this.text.setText(line.slice(0, this.shown)); } });
    this.auto?.remove();
    this.auto = this.time.delayedCall(line.length * 30 + 2600, () => this.next());
    sfx.drip();
  }

  advance() {
    if (this.done) return;
    if (this.shown < this.full.length) {
      this.typer.remove();
      this.shown = this.full.length;
      this.text.setText(this.full);
    } else {
      this.next();
    }
  }

  finish() {
    if (this.done) return;
    this.done = true;
    this.auto?.remove();
    this.cameras.main.fadeOut(700, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Cave'));
  }

  update(time, delta) {
    this.amb.update(time, delta / 1000);
    const p = readPad();
    if (p && p.action && this._pa === false) this.advance();
    if (p && p.start) this.finish();
    this._pa = p ? p.action : true;
  }
}
