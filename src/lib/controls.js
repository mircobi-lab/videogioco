import Phaser from 'phaser';
import { W, H } from '../config.js';
import { tilt, readPad } from './input.js';

// Comandi in stile PlayStation per tutti i giochi.
// A schermo: croce direzionale a sinistra, tasti △ ○ ✕ □ a destra (qualunque
// dei quattro fa l'azione: saltare, sparare, turbo). Funzionano con più dita.
// In più: tastiera, controller collegato e inclinazione del telefono.

const FACE = [
  { id: 'tri', dx: 0, dy: -1, color: 0x3ddc84 },
  { id: 'cir', dx: 1, dy: 0, color: 0xff5a5a },
  { id: 'crs', dx: 0, dy: 1, color: 0x5ab0ff },
  { id: 'sqr', dx: -1, dy: 0, color: 0xff7ad0 },
];

function drawLayout(scene, hits) {
  const D = 1000;
  // croce direzionale
  const cx = 170, cy = H - 165, arm = 62, wid = 70;
  const g = scene.add.graphics().setScrollFactor(0).setDepth(D);
  g.fillStyle(0x000000, 0.25).fillCircle(cx, cy, arm + wid / 2 + 26);
  g.fillStyle(0x23262e, 0.75);
  g.fillRoundedRect(cx - wid / 2, cy - arm - wid / 2, wid, arm * 2 + wid, 16);
  g.fillRoundedRect(cx - arm - wid / 2, cy - wid / 2, arm * 2 + wid, wid, 16);
  g.lineStyle(3, 0xffffff, 0.35);
  g.strokeRoundedRect(cx - wid / 2, cy - arm - wid / 2, wid, arm * 2 + wid, 16);
  g.strokeRoundedRect(cx - arm - wid / 2, cy - wid / 2, arm * 2 + wid, wid, 16);
  g.fillStyle(0x16181d, 0.9).fillCircle(cx, cy, 18);
  const arrows = scene.add.graphics().setScrollFactor(0).setDepth(D + 1);
  const dirs = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  const arrowParts = {};
  for (const [id, [dx, dy]] of Object.entries(dirs)) {
    const ax = cx + dx * (arm + 4), ay = cy + dy * (arm + 4);
    hits.push({ id, x: cx + dx * arm, y: cy + dy * arm, r: 58 });
    arrowParts[id] = { ax, ay, dx, dy };
  }
  const drawArrows = (active) => {
    arrows.clear();
    for (const [id, a] of Object.entries(arrowParts)) {
      arrows.fillStyle(0xffffff, active.has(id) ? 1 : 0.7);
      const s = 16, px = -a.dy, py = a.dx;
      arrows.fillTriangle(a.ax + a.dx * s, a.ay + a.dy * s, a.ax + px * s - a.dx * 6, a.ay + py * s - a.dy * 6, a.ax - px * s - a.dx * 6, a.ay - py * s - a.dy * 6);
      if (active.has(id)) arrows.fillStyle(0xffffff, 0.18).fillCircle(a.ax, a.ay, 34);
    }
  };
  drawArrows(new Set());

  // tasti △ ○ ✕ □
  const fx = W - 165, fy = H - 165, sp = 72, r = 42;
  const fg = scene.add.graphics().setScrollFactor(0).setDepth(D);
  fg.fillStyle(0x000000, 0.25).fillCircle(fx, fy, sp + r + 18);
  const faces = FACE.map((f) => {
    const x = fx + f.dx * sp, y = fy + f.dy * sp;
    hits.push({ id: 'action', x, y, r: r + 18 });
    const c = scene.add.container(x, y).setScrollFactor(0).setDepth(D + 1);
    const b = scene.add.graphics();
    const sym = scene.add.graphics();
    b.fillStyle(0x23262e, 0.8).fillCircle(0, 0, r).lineStyle(3, 0xffffff, 0.35).strokeCircle(0, 0, r);
    sym.lineStyle(6, f.color, 1);
    if (f.id === 'tri') sym.strokeTriangle(0, -18, 17, 12, -17, 12);
    if (f.id === 'cir') sym.strokeCircle(0, 0, 16);
    if (f.id === 'crs') { sym.lineBetween(-14, -14, 14, 14); sym.lineBetween(14, -14, -14, 14); }
    if (f.id === 'sqr') sym.strokeRect(-14, -14, 28, 28);
    c.add([b, sym]);
    return c;
  });
  return { drawArrows, faces };
}

class BaseControls {
  constructor(scene) {
    this.scene = scene;
    this.keys = scene.input.keyboard.addKeys('LEFT,RIGHT,UP,DOWN,SPACE,A,D,W,S,ENTER,X,Z');
    this.hits = [];
    this._was = false;
    this.ui = null;
    const touch = scene.sys.game.device.input.touch || /[?&]touch/.test(location.search);
    if (touch) this.ui = drawLayout(scene, this.hits);
  }

  read() {
    const k = this.keys;
    const act = new Set();
    for (const p of this.scene.input.manager.pointers) {
      if (!p.isDown) continue;
      for (const b of this.hits) if (Math.hypot(p.x - b.x, p.y - b.y) < b.r) act.add(b.id);
    }
    if (this.ui) {
      this.ui.drawArrows(act);
      const on = act.has('action');
      this.ui.faces.forEach((f) => f.setScale(on ? 0.9 : 1));
    }
    const pad = readPad();
    const JD = Phaser.Input.Keyboard.JustDown;
    const tap = JD(k.SPACE) || JD(k.X) || JD(k.Z);
    const keyX = (k.LEFT.isDown || k.A.isDown ? -1 : 0) + (k.RIGHT.isDown || k.D.isDown ? 1 : 0) + (act.has('left') ? -1 : 0) + (act.has('right') ? 1 : 0);
    const keyY = (k.UP.isDown || k.W.isDown || act.has('up') ? -1 : 0) + (k.DOWN.isDown || k.S.isDown || act.has('down') ? 1 : 0);
    // asse analogico: tasti e croce valgono pieno, poi levetta e inclinazione
    let ax = Phaser.Math.Clamp(keyX, -1, 1);
    if (!ax && pad) ax = pad.x;
    if (!ax) ax = tilt.x;
    let ay = Phaser.Math.Clamp(keyY, -1, 1);
    if (!ay && pad) ay = pad.y;
    if (!ay) ay = tilt.y;
    const held = k.SPACE.isDown || k.X.isDown || k.Z.isDown || act.has('action') || !!(pad && pad.action);
    const pressed = tap || (held && !this._was);
    this._was = held;
    const ayHard = Phaser.Math.Clamp(keyY, -1, 1) || (pad ? pad.y : 0);
    return { ax, ay, ayHard, held: held || tap, pressed, upTouch: act.has('up') || k.UP.isDown || k.W.isDown || (pad && pad.y < -0.6) };
  }
}

// Giochi a scorrimento: sinistra/destra, salto (✕ o croce su), giù per frenare.
export class Controls extends BaseControls {
  constructor(scene) {
    super(scene);
    this.left = this.right = this.down = false;
    this.axis = 0;
    this.jumpHeld = this.jumpPressed = false;
    this._upWas = false;
  }

  update() {
    const r = this.read();
    this.axis = r.ax;
    this.left = r.ax < -0.3;
    this.right = r.ax > 0.3;
    this.down = r.ayHard > 0.6;
    // anche la freccia su della croce fa saltare
    const up = !!r.upTouch;
    this.jumpPressed = r.pressed || (up && !this._upWas);
    this.jumpHeld = r.held || up;
    this._upWas = up;
  }
}

// Labirinto: su/giù per camminare, sinistra/destra per girare, tasto per sparare.
export class Pad extends BaseControls {
  constructor(scene) {
    super(scene);
    this.left = this.right = this.up = this.down = false;
    this.turn = 0;
    this.move = 0;
    this.actionHeld = this.actionPressed = false;
  }

  update() {
    const r = this.read();
    this.turn = r.ax;
    this.move = -r.ay;
    this.left = r.ax < -0.3;
    this.right = r.ax > 0.3;
    this.up = r.ay < -0.3;
    this.down = r.ay > 0.3;
    this.actionPressed = r.pressed;
    this.actionHeld = r.held;
  }
}
