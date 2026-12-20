import Phaser from 'phaser';
import { W, H } from '../config.js';

// Comandi: tastiera (frecce/WASD, spazio) e pulsanti grandi sullo schermo.
// I pulsanti funzionano con più dita insieme (corri e salta).
export class Controls {
  constructor(scene, accent = 0xffffff, opts = {}) {
    this.jumpIcon = opts.jumpIcon || '▲';
    this.scene = scene;
    this.keys = scene.input.keyboard.addKeys('LEFT,RIGHT,UP,DOWN,SPACE,A,D,W,S');
    this.left = false;
    this.right = false;
    this.jumpHeld = false;
    this.jumpPressed = false;
    this._jumpWas = false;
    this.accent = accent;

    const touch = scene.sys.game.device.input.touch || /[?&]touch/.test(location.search);
    this.buttons = [];
    if (touch) this._makeButtons();
  }

  _makeButtons() {
    const s = this.scene;
    const mk = (x, y, r, icon, id) => {
      const g = s.add.container(x, y).setScrollFactor(0).setDepth(1000);
      const ring = s.add.circle(0, 0, r + 6, this.accent, 0.35);
      const c = s.add.circle(0, 0, r, 0x10183a, 0.35).setStrokeStyle(5, 0xffffff, 0.8);
      const t = s.add.text(0, 2, icon, { fontFamily: 'Fredoka', fontSize: r * 0.9 + 'px', color: '#ffffff', fontStyle: '700' }).setOrigin(0.5);
      g.add([ring, c, t]);
      this.buttons.push({ id, x, y, r: r * 1.25, g, c });
    };
    mk(105, H - 95, 68, '◀', 'left');
    mk(265, H - 95, 68, '▶', 'right');
    mk(W - 125, H - 105, 82, this.jumpIcon, 'jump');
  }

  update() {
    const k = this.keys;
    const JD = Phaser.Input.Keyboard.JustDown;
    // JustDown non perde i tocchi rapidissimi tra un fotogramma e l'altro
    const jumpTap = JD(k.UP) || JD(k.SPACE) || JD(k.W);
    let left = k.LEFT.isDown || k.A.isDown;
    let right = k.RIGHT.isDown || k.D.isDown;
    let jump = k.UP.isDown || k.SPACE.isDown || k.W.isDown;

    if (this.buttons.length) {
      const active = new Set();
      for (const p of this.scene.input.manager.pointers) {
        if (!p.isDown) continue;
        for (const b of this.buttons) {
          if (Phaser.Math.Distance.Between(p.x, p.y, b.x, b.y) < b.r) active.add(b.id);
        }
      }
      for (const b of this.buttons) {
        const on = active.has(b.id);
        b.c.setFillStyle(on ? 0xffffff : 0x10183a, on ? 0.45 : 0.35);
        b.g.setScale(on ? 0.92 : 1);
      }
      left ||= active.has('left');
      right ||= active.has('right');
      jump ||= active.has('jump');
    }

    this.down = k.DOWN.isDown || k.S.isDown;
    this.left = left && !right;
    this.right = right && !left;
    this.jumpPressed = jumpTap || (jump && !this._jumpWas);
    this.jumpHeld = jump || jumpTap;
    this._jumpWas = jump;
  }
}
