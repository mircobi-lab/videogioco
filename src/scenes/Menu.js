import Phaser from 'phaser';
import { music } from '../lib/music.js';
import { W, H } from '../config.js';
import { textStyle } from '../lib/Level.js';
import { unlockAudio, sfx } from '../lib/sfx.js';
import { Ambient, sparkle } from '../lib/fx.js';
import { tilt, readPad } from '../lib/input.js';

// Scelta del gioco: sei modalità su due file.
const MODES = [
  { id: 'avventura', title: 'AVVENTURA', sub: 'L’antro e la foresta', color: 0x3fa564, icon: 'egg', scale: 0.62 },
  { id: 'kart', title: 'KART', sub: 'Corsa contro i dinosauri', color: 0xff8c1a, icon: 'kart-riky', scale: 0.48 },
  { id: 'sprint', title: 'SPRINT', sub: 'Veloce come il vento', color: 0x14b8c9, icon: 'loop', scale: 0.2 },
  { id: 'stormo', title: 'STORMO', sub: 'Ferma lo stormo con le bolle', color: 0x6a5acd, icon: 'ptero0', scale: 0.48 },
  { id: 'tempio', title: 'TEMPIO', sub: 'Salti e trappole antiche', color: 0xc98a3a, icon: 'exitdoor', scale: 0.62 },
  { id: 'labirinto', title: 'LABIRINTO', sub: 'Avventura in prima persona', color: 0xd94a6a, icon: 'blaster', scale: 0.32 },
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
    banner.fillStyle(0x1a0f08, 0.7).fillRoundedRect(W / 2 - 300, 18, 600, 66, 33).lineStyle(4, 0xffffff, 0.85).strokeRoundedRect(W / 2 - 300, 18, 600, 66, 33);
    this.add.text(W / 2, 51, 'A COSA GIOCHIAMO?', textStyle(38)).setOrigin(0.5);

    const cw = 360, ch = 250;
    this.cards = MODES.map((m, i) => {
      const x = 230 + (i % 3) * 410, y = 245 + Math.floor(i / 3) * 280;
      const c = this.add.container(x, y);
      const g = this.add.graphics();
      g.fillStyle(0x000000, 0.25).fillRoundedRect(-cw / 2 + 8, -ch / 2 + 8, cw, ch, 30);
      g.fillStyle(m.color, 1).fillRoundedRect(-cw / 2, -ch / 2, cw, ch, 30);
      g.fillStyle(0xffffff, 0.16).fillRoundedRect(-cw / 2, -ch / 2, cw, 120, { tl: 30, tr: 30, bl: 0, br: 0 });
      g.lineStyle(5, 0xffffff, 0.95).strokeRoundedRect(-cw / 2, -ch / 2, cw, ch, 30);
      const halo = this.add.image(0, -50, 'glow').setScale(1.6).setAlpha(0.5).setBlendMode(Phaser.BlendModes.ADD);
      const icon = this.add.image(0, -50, m.icon).setScale(m.scale);
      const title = this.add.text(0, 52, m.title, { ...textStyle(40), strokeThickness: 8 }).setOrigin(0.5);
      const sub = this.add.text(0, 95, m.sub, textStyle(20, '#fff3c4')).setOrigin(0.5);
      c.add([g, halo, icon, title, sub]);
      c.setSize(cw, ch).setInteractive({ useHandCursor: true });
      c.on('pointerover', () => this.focusOn(i));
      c.on('pointerdown', () => this.pick(i));
      this.tweens.add({ targets: icon, y: -58, duration: 900 + i * 110, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
      if (m.id === 'sprint') this.tweens.add({ targets: icon, angle: 360, duration: 6000, repeat: -1 });
      c.setScale(0);
      this.tweens.add({ targets: c, scale: 1, duration: 380, delay: 80 + i * 70, ease: 'Back.Out' });
      return c;
    });

    // pulsante per sterzare inclinando il telefono
    const touch = this.sys.game.device.input.touch || /[?&]touch/.test(location.search);
    if (touch) {
      const tb = this.add.container(W - 150, 51);
      const tg = this.add.graphics();
      const tt = this.add.text(0, 0, '', textStyle(22)).setOrigin(0.5);
      const paint = () => {
        tg.clear().fillStyle(tilt.on ? 0x3fa564 : 0x1a0f08, tilt.on ? 1 : 0.7).fillRoundedRect(-120, -26, 240, 52, 26).lineStyle(3, 0xffffff, 0.85).strokeRoundedRect(-120, -26, 240, 52, 26);
        tt.setText(tilt.on ? '📱 INCLINA: SÌ' : '📱 INCLINA: NO');
      };
      paint();
      tb.add([tg, tt]).setSize(240, 52).setInteractive({ useHandCursor: true });
      tb.on('pointerdown', async (p, x, y, e) => {
        e?.stopPropagation?.();
        unlockAudio();
        const ok = await tilt.toggle();
        if (!ok && !tilt.on && !window.DeviceOrientationEvent) this.hint('Questo dispositivo non ha il sensore di inclinazione');
        else if (tilt.on) this.hint('Inclina il telefono come un volante per muoverti');
        sfx.swap();
        paint();
      });
    }
    this.hintText = this.add.text(W / 2, H - 18, readPad() ? '🎮 Controller pronto: croce per scegliere, ✕ per giocare' : '', textStyle(20, '#fff3c4')).setOrigin(0.5, 1);

    this.focus = 0;
    this.focusOn(0);
    const kb = this.input.keyboard;
    kb.on('keydown-LEFT', () => this.focusOn((this.focus + 5) % 6));
    kb.on('keydown-RIGHT', () => this.focusOn((this.focus + 1) % 6));
    kb.on('keydown-UP', () => this.focusOn((this.focus + 3) % 6));
    kb.on('keydown-DOWN', () => this.focusOn((this.focus + 3) % 6));
    kb.on('keydown-ENTER', () => this.pick(this.focus));
    kb.on('keydown-SPACE', () => this.pick(this.focus));
    this.padWas = { x: 0, y: 0, a: true };
    this.cameras.main.fadeIn(400, 0, 0, 0);
  }

  hint(t) {
    this.hintText.setText(t).setAlpha(1);
    this.tweens.killTweensOf(this.hintText);
    this.tweens.add({ targets: this.hintText, alpha: 0, delay: 3000, duration: 400 });
  }

  focusOn(i) {
    if (this.picked) return;
    this.focus = i;
    this.cards.forEach((c, k) => this.tweens.add({ targets: c, scale: k === i ? 1.06 : 0.96, duration: 150 }));
  }

  pick(i) {
    if (this.picked) return;
    this.picked = true;
    unlockAudio();
    sfx.swap();
    const card = this.cards[i];
    this.registry.set('mode', MODES[i].id);
    sparkle(this, card.x, card.y - 50, 0xfff27a, 12, 50);
    this.tweens.add({ targets: card, scale: 1.14, duration: 200, yoyo: true });
    this.time.delayedCall(450, () => {
      this.cameras.main.fadeOut(350, 0, 0, 0);
      this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Select'));
    });
  }

  update(time, delta) {
    this.amb.update(time, delta / 1000);
    // scelta anche col controller
    const p = readPad();
    if (!p) return;
    const x = Math.round(p.x), y = Math.round(p.y);
    if (x && x !== this.padWas.x) this.focusOn((this.focus + (x > 0 ? 1 : 5)) % 6);
    if (y && y !== this.padWas.y) this.focusOn((this.focus + 3) % 6);
    if (p.action && !this.padWas.a) this.pick(this.focus);
    this.padWas = { x, y, a: p.action };
  }
}
