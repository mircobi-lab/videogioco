import Phaser from 'phaser';
import { W, H } from '../config.js';
import { sfx } from './sfx.js';

// Comandi: tastiera (frecce/WASD, spazio) e pulsanti grandi sullo schermo.
// I pulsanti funzionano con più dita insieme (corri e salta).
export class Controls {
  constructor(scene) {
    this.scene = scene;
    const kb = scene.input.keyboard;
    this.keys = kb.addKeys('LEFT,RIGHT,UP,SPACE,A,D,W,X,TAB');
    this.left = false;
    this.right = false;
    this.jumpHeld = false;
    this.jumpPressed = false;
    this.swapPressed = false;
    this._jumpWas = false;
    this._swapWas = false;

    const touch = scene.sys.game.device.input.touch || /[?&]touch/.test(location.search);
    this.buttons = [];
    if (touch) this._makeButtons();
  }

  _makeButtons() {
    const s = this.scene;
    const mk = (x, y, r, icon, id) => {
      const g = s.add.container(x, y).setScrollFactor(0).setDepth(1000);
      const c = s.add.circle(0, 0, r, 0x000000, 0.22).setStrokeStyle(5, 0xffffff, 0.7);
      const t = s.add.text(0, 2, icon, { fontFamily: 'Fredoka', fontSize: r * 0.9 + 'px', color: '#ffffff', fontStyle: '600' }).setOrigin(0.5);
      g.add([c, t]);
      this.buttons.push({ id, x, y, r: r * 1.25, g, c });
    };
    mk(105, H - 95, 68, '◀', 'left');
    mk(265, H - 95, 68, '▶', 'right');
    mk(W - 125, H - 105, 82, '▲', 'jump');
    mk(W - 85, 85, 50, '⇄', 'swap');
  }

  update() {
    const k = this.keys;
    let left = k.LEFT.isDown || k.A.isDown;
    let right = k.RIGHT.isDown || k.D.isDown;
    const JD = Phaser.Input.Keyboard.JustDown;
    // JustDown non perde i tocchi rapidissimi tra un fotogramma e l'altro
    const jumpTap = JD(k.UP) || JD(k.SPACE) || JD(k.W);
    const swapTap = JD(k.X) || JD(k.TAB);
    let jump = k.UP.isDown || k.SPACE.isDown || k.W.isDown;
    let swap = false;

    if (this.buttons.length) {
      const active = new Set();
      for (const p of this.scene.input.manager.pointers) {
        if (!p.isDown) continue;
        // coordinate di gioco (lo schermo è scalato con FIT)
        for (const b of this.buttons) {
          if (Phaser.Math.Distance.Between(p.x, p.y, b.x, b.y) < b.r) active.add(b.id);
        }
      }
      for (const b of this.buttons) {
        const on = active.has(b.id);
        b.c.setFillStyle(on ? 0xffffff : 0x000000, on ? 0.35 : 0.28);
        b.g.setScale(on ? 0.94 : 1);
      }
      left ||= active.has('left');
      right ||= active.has('right');
      jump ||= active.has('jump');
      swap ||= active.has('swap');
    }

    this.left = left && !right;
    this.right = right && !left;
    this.jumpPressed = jumpTap || (jump && !this._jumpWas);
    this.jumpHeld = jump || jumpTap;
    this.swapPressed = swapTap || (swap && !this._swapWas);
    this._jumpWas = jump;
    this._swapWas = swap;
  }
}

export { sfx };
