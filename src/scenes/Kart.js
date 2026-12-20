import Phaser from 'phaser';
import { music } from '../lib/music.js';
import { W, H, HEROES, other } from '../config.js';
import { Controls } from '../lib/controls.js';
import { textStyle } from '../lib/Level.js';
import { sfx, makeEngine } from '../lib/sfx.js';
import { popText, sparkle } from '../lib/fx.js';

// Corsa sui kart con la strada in prospettiva, come nei giochi arcade anni '90:
// la pista è una fila di segmenti proiettati sullo schermo, con curve e colline.
const SEG = 200;            // lunghezza di un segmento
const RUMBLE = 3;           // segmenti per ogni striscia del cordolo
const ROADW = 2000;         // mezza larghezza della strada
const CAMH = 1000;          // altezza della telecamera
const DEPTH = 1 / Math.tan((100 / 2) * Math.PI / 180);
const DRAW = 150;           // segmenti disegnati
const LAPS = 3;
const PLAYER_Z = CAMH * DEPTH;

const COL = {
  light: { grass: 0x5cc46a, rumble: 0xffffff, road: 0x8e8b94, lane: 0xffffff },
  dark: { grass: 0x4cb35c, rumble: 0xe04a3a, road: 0x87848d, lane: null },
  start: { grass: 0x5cc46a, rumble: 0xffffff, road: 0xffffff, lane: null },
  start2: { grass: 0x4cb35c, rumble: 0xe04a3a, road: 0x1b1b22, lane: null },
};
const SOLID = { kpalm: 0.25, krock: 0.35, ksign: 0.3 };
const WORLD_W = { kpalm: 1300, krock: 1000, ksign: 800, kbox: 330, kmud: 900, kfinish: 4650 };
const KART_W = 560;

const easeIn = (a, b, p) => a + (b - a) * p * p;
const easeInOut = (a, b, p) => a + (b - a) * (-Math.cos(p * Math.PI) / 2 + 0.5);
const overlap = (x1, w1, x2, w2) => Math.abs(x1 - x2) < (w1 + w2) / 2;

export class Kart extends Phaser.Scene {
  constructor() { super('Kart'); }

  create() {
    this.heroKey = this.registry.get('hero') || 'riky';
    this.hero = HEROES[this.heroKey];
    // Leo è un po' più veloce, Riky tiene meglio le curve
    this.maxSpeed = this.heroKey === 'leo' ? 9400 : 9000;
    this.grip = this.heroKey === 'leo' ? 2.0 : 2.4;

    this.buildTrack();

    this.add.image(0, 0, 'sky').setOrigin(0).setScrollFactor(0);
    this.far = this.add.tileSprite(0, -120, W, H, 'far').setOrigin(0).setScrollFactor(0);
    this.mid = this.add.tileSprite(0, -150, W, H, 'mid').setOrigin(0).setScrollFactor(0);
    this.g = this.add.graphics().setDepth(5);
    this.speedFx = this.add.image(W / 2, H / 2 - 40, 'burst').setScale(1.6).setAlpha(0).setDepth(40).setBlendMode(Phaser.BlendModes.ADD);
    this.pool = [];

    // il kart del giocatore
    this.kart = this.add.image(W / 2, H - 16, `kart-${this.heroKey}`).setOrigin(0.5, 1).setScale(1.05).setDepth(60);
    this.flames = [-22, 22].map((dx) => this.add.image(W / 2 + dx, H - 58, 'kflame').setOrigin(0.5, 0).setDepth(61).setVisible(false).setBlendMode(Phaser.BlendModes.ADD));

    // avversari: il compagno e due dinosauri
    const buddy = other(this.heroKey);
    this.cars = [
      { key: `kart-${buddy}`, name: HEROES[buddy].name, base: 0.88, off: -0.45 },
      { key: 'kart-trici', name: 'TRICI', base: 0.84, off: 0.45 },
      { key: 'kart-rexy', name: 'REXY', base: 0.86, off: -0.2 },
    ].map((c, i) => ({ ...c, z: PLAYER_Z + SEG * (6 + i * 6), dist: SEG * (6 + i * 6), speed: 0, target: c.off, nextTurn: 0 }));

    this.pos = 0;
    this.playerX = 0.1;
    this.speed = 0;
    this.lap = 0;
    this.started = false;
    this.finished = false;
    this.item = null;
    this.boostUntil = 0;
    this.spinUntil = 0;
    this.raceTime = 0;
    this.steer = 0;

    this.controls = new Controls(this, this.hero.color, { jumpIcon: '⚡' });
    this.makeHud();
    this.engine = makeEngine();
    this.events.once('shutdown', () => this.engine.stop());
    music.stop();
    this.countdown();
    this.cameras.main.fadeIn(500, 0, 0, 0);
  }

  // ---------- pista ----------
  addSegment(curve, y) {
    const n = this.segs.length;
    const lastY = n ? this.segs[n - 1].p2.world.y : 0;
    this.segs.push({
      index: n, curve, sprites: [], cars: [], boost: false,
      color: Math.floor(n / RUMBLE) % 2 ? 'dark' : 'light',
      p1: { world: { y: lastY, z: n * SEG }, camera: {}, screen: {} },
      p2: { world: { y, z: (n + 1) * SEG }, camera: {}, screen: {} },
    });
  }

  addRoad(enter, hold, leave, curve, height) {
    const startY = this.segs.length ? this.segs[this.segs.length - 1].p2.world.y : 0;
    const endY = startY + height * SEG;
    const total = enter + hold + leave;
    for (let n = 0; n < enter; n++) this.addSegment(easeIn(0, curve, n / enter), easeInOut(startY, endY, n / total));
    for (let n = 0; n < hold; n++) this.addSegment(curve, easeInOut(startY, endY, (enter + n) / total));
    for (let n = 0; n < leave; n++) this.addSegment(easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
  }

  buildTrack() {
    this.segs = [];
    const curves = [];
    const road = (e, h, l, c, y) => { if (c) curves.push([this.segs.length, c]); this.addRoad(e, h, l, c, y); };
    road(25, 25, 25, 0, 0);
    road(30, 40, 30, 3, 0);
    road(25, 25, 25, 0, 20);
    road(30, 40, 30, -4, 0);
    road(25, 25, 25, 0, -20);
    road(20, 20, 20, 3, 10);
    road(20, 20, 20, -3, -10);
    road(30, 50, 30, 5, 0);
    road(25, 25, 25, 0, 30);
    road(25, 50, 25, -2, -30);
    road(40, 40, 40, 0, 0);
    this.N = this.segs.length;
    this.trackLen = this.N * SEG;

    for (const i of [2, 3]) this.segs[i].color = 'start';
    for (const i of [1, 4]) this.segs[i].color = 'start2';
    this.addSprite(9, 'kfinish', 0);

    const r = new Phaser.Math.RandomDataGenerator(['pista']);
    for (let i = 10; i < this.N - 5; i += 5) {
      this.addSprite(i, r.pick(['kpalm', 'kpalm', 'kpalm', 'krock']), -(1.5 + r.frac() * 1.2));
      this.addSprite(i + 2, r.pick(['kpalm', 'kpalm', 'krock']), 1.5 + r.frac() * 1.2);
    }
    // cartelli prima delle curve, sul lato esterno
    for (const [i, c] of curves) for (const k of [-12, -6]) if (i + k > 8) this.addSprite(i + k, 'ksign', c > 0 ? -1.3 : 1.3, { flip: c < 0 });
    // scatole sorpresa (turbo), fango, acceleratori
    for (const i of [150, 470, 780]) for (const o of [-0.55, 0, 0.55]) this.addSprite(i, 'kbox', o, { box: true, hiddenUntil: 0 });
    for (const [i, o] of [[330, 0.35], [610, -0.4], [860, 0.3], [390, -0.5]]) this.addSprite(i, 'kmud', o, { mud: true });
    for (const s of [230, 540, 700]) for (let k = 0; k < 6; k++) this.segs[s + k].boost = true;
  }

  addSprite(i, key, offset, extra = {}) {
    this.segs[i % this.N].sprites.push({ key, offset, ...extra });
  }

  findSeg(z) { return this.segs[Math.floor(z / SEG) % this.N]; }

  // ---------- interfaccia ----------
  makeHud() {
    const plate = (x, y, w, h) => {
      const g = this.add.graphics().setDepth(900);
      g.fillStyle(0x1a0f08, 0.5).fillRoundedRect(x, y, w, h, 24).lineStyle(3, 0xffffff, 0.7).strokeRoundedRect(x, y, w, h, 24);
    };
    plate(16, 16, 210, 92);
    this.lapText = this.add.text(36, 40, 'GIRO 1/3', textStyle(30)).setOrigin(0, 0.5).setDepth(901);
    this.timeText = this.add.text(36, 80, '0:00.0', textStyle(26, '#fff3c4')).setOrigin(0, 0.5).setDepth(901);
    plate(W - 186, 16, 170, 110);
    this.posText = this.add.text(W - 101, 70, '4°', { ...textStyle(72, '#ffd23f'), strokeThickness: 12 }).setOrigin(0.5).setDepth(901);
    // slot dell'oggetto
    const g = this.add.graphics().setDepth(900);
    g.fillStyle(0x1a0f08, 0.55).fillRoundedRect(W / 2 - 50, 14, 100, 100, 22).lineStyle(4, 0xffffff, 0.85).strokeRoundedRect(W / 2 - 50, 14, 100, 100, 22);
    this.itemIcon = this.add.image(W / 2, 64, 'turbo').setDepth(901).setVisible(false);
  }

  countdown() {
    const steps = ['3', '2', '1', 'VIA!'];
    steps.forEach((s, i) => this.time.delayedCall(700 + i * 800, () => {
      const t = this.add.text(W / 2, H / 2 - 60, s, { ...textStyle(i === 3 ? 140 : 160, i === 3 ? '#7ee06a' : '#ffffff'), strokeThickness: 18 }).setOrigin(0.5).setDepth(950).setScale(2).setAlpha(0);
      this.tweens.add({ targets: t, scale: 1, alpha: 1, duration: 220, ease: 'Back.Out' });
      this.tweens.add({ targets: t, alpha: 0, scale: 0.7, delay: 560, duration: 220, onComplete: () => t.destroy() });
      sfx.beep(i === 3);
      if (i === 3) { this.started = true; music.play('kart'); }
    }));
  }

  // ---------- disegno ----------
  project(p, camX, camY, camZ) {
    p.camera.x = -camX;
    p.camera.y = p.world.y - camY;
    p.camera.z = p.world.z - camZ;
    p.screen.scale = DEPTH / p.camera.z;
    p.screen.x = Math.round(W / 2 + p.screen.scale * p.camera.x * W / 2);
    p.screen.y = Math.round(H / 2 - p.screen.scale * p.camera.y * H / 2);
    p.screen.w = Math.round(p.screen.scale * ROADW * W / 2);
  }

  quad(x1, y1, x2, y2, x3, y3, x4, y4, color) {
    const g = this.g;
    g.fillStyle(color, 1);
    g.fillTriangle(x1, y1, x2, y2, x3, y3);
    g.fillTriangle(x1, y1, x3, y3, x4, y4);
  }

  drawSeg(seg) {
    const c = COL[seg.color];
    const a = seg.p1.screen, b = seg.p2.screen;
    this.g.fillStyle(c.grass, 1).fillRect(0, b.y, W, a.y - b.y);
    const r1 = a.w / 7, r2 = b.w / 7;
    this.quad(a.x - a.w - r1, a.y, a.x - a.w, a.y, b.x - b.w, b.y, b.x - b.w - r2, b.y, c.rumble);
    this.quad(a.x + a.w + r1, a.y, a.x + a.w, a.y, b.x + b.w, b.y, b.x + b.w + r2, b.y, c.rumble);
    this.quad(a.x - a.w, a.y, a.x + a.w, a.y, b.x + b.w, b.y, b.x - b.w, b.y, c.road);
    if (c.lane) {
      const l1 = a.w / 40, l2 = b.w / 40;
      for (const f of [-1 / 3, 1 / 3]) this.quad(a.x + a.w * f - l1, a.y, a.x + a.w * f + l1, a.y, b.x + b.w * f + l2, b.y, b.x + b.w * f - l2, b.y, c.lane);
    }
    if (seg.boost) {
      const f = 0.32;
      this.quad(a.x - a.w * f, a.y, a.x + a.w * f, a.y, b.x + b.w * f, b.y, b.x - b.w * f, b.y, seg.index % 2 ? 0xffd23f : 0xff9a1f);
    }
  }

  take(key) {
    let img = this.pool[this.poolUsed];
    if (!img) { img = this.add.image(0, 0, key).setOrigin(0.5, 1); this.pool.push(img); }
    this.poolUsed++;
    if (img.texture.key !== key) img.setTexture(key);
    return img.setVisible(true).setAlpha(1).setFlipX(false).setRotation(0);
  }

  drawSprite(key, seg, offset, worldW, n, sx = null, sy = null, scale = null) {
    const sc = scale ?? seg.p1.screen.scale;
    const x = sx ?? seg.p1.screen.x + sc * offset * ROADW * W / 2;
    const y = sy ?? seg.p1.screen.y;
    const destW = sc * worldW * W / 2;
    if (destW < 3 || destW > W * 4) return null;
    const fr = this.textures.getFrame(key);
    const destH = destW * fr.height / fr.width;
    const top = y - destH;
    if (top >= seg.clip) return null;
    const img = this.take(key);
    img.setDisplaySize(destW, destH).setPosition(x, y).setDepth(10 + (DRAW - n) * 0.1);
    if (y > seg.clip) img.setCrop(0, 0, fr.width, fr.height * (seg.clip - top) / destH);
    else img.setCrop();
    return img;
  }

  render(time) {
    this.g.clear();
    this.poolUsed = 0;
    const base = this.findSeg(this.pos);
    const bp = (this.pos % SEG) / SEG;
    const ps = this.findSeg(this.pos + PLAYER_Z);
    const pp = ((this.pos + PLAYER_Z) % SEG) / SEG;
    const playerY = Phaser.Math.Linear(ps.p1.world.y, ps.p2.world.y, pp);
    let maxy = H, x = 0, dx = -(base.curve * bp);
    const visible = [];
    for (let n = 0; n < DRAW; n++) {
      const seg = this.segs[(base.index + n) % this.N];
      const looped = seg.index < base.index;
      seg.clip = maxy;
      const camZ = this.pos - (looped ? this.trackLen : 0);
      this.project(seg.p1, this.playerX * ROADW - x, playerY + CAMH, camZ);
      this.project(seg.p2, this.playerX * ROADW - x - dx, playerY + CAMH, camZ);
      x += dx; dx += seg.curve;
      visible.push([seg, n]);
      if (seg.p1.camera.z <= DEPTH || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxy) continue;
      this.drawSeg(seg);
      maxy = seg.p1.screen.y;
    }
    // oggetti e kart, dal più lontano al più vicino
    for (let i = visible.length - 1; i > 0; i--) {
      const [seg, n] = visible[i];
      if (seg.p1.camera.z <= DEPTH) continue;
      for (const s of seg.sprites) {
        if (s.box && time < s.hiddenUntil) continue;
        const img = this.drawSprite(s.key, seg, s.offset, WORLD_W[s.key], n);
        if (img && s.flip) img.setFlipX(true);
        if (img && s.box) img.setRotation(Math.sin(time * 0.004 + s.offset) * 0.15);
      }
      for (const car of seg.cars) {
        const p = (car.z % SEG) / SEG;
        const sc = Phaser.Math.Linear(seg.p1.screen.scale, seg.p2.screen.scale, p);
        const sxx = Phaser.Math.Linear(seg.p1.screen.x, seg.p2.screen.x, p) + sc * car.off * ROADW * W / 2;
        const syy = Phaser.Math.Linear(seg.p1.screen.y, seg.p2.screen.y, p);
        const img = this.drawSprite(car.key, seg, 0, KART_W, n, sxx, syy, sc);
        if (img) img.setRotation(Math.sin(time * 0.02 + car.base * 10) * 0.02);
      }
    }
    for (let i = this.poolUsed; i < this.pool.length; i++) this.pool[i].setVisible(false);
  }

  // ---------- logica ----------
  update(time, delta) {
    const dt = Math.min(delta / 1000, 0.05);
    const c = this.controls;
    c.update();
    const now = this.time.now;
    const boosting = now < this.boostUntil;
    const max = this.maxSpeed * (boosting ? 1.4 : 1);
    const sp = this.speed / this.maxSpeed;
    const ps = this.findSeg(this.pos + PLAYER_Z);

    if (this.started) {
      if (!this.finished) this.raceTime += dt;
      // sterzo (dopo l'arrivo guida da solo verso il centro)
      let dir = 0;
      if (this.finished) dir = Phaser.Math.Clamp(-this.playerX * 3, -1, 1);
      else if (now > this.spinUntil) dir = c.left ? -1 : c.right ? 1 : 0;
      this.steer = Phaser.Math.Linear(this.steer, dir, 0.2);
      this.playerX += this.steer * dt * this.grip * Math.max(sp, 0.25);
      this.playerX -= dt * 2 * sp * sp * ps.curve * 0.3;
      this.playerX = Phaser.Math.Clamp(this.playerX, -2.2, 2.2);

      // gas automatico (i bambini pensano solo a sterzare); giù per frenare
      const offroad = Math.abs(this.playerX) > 1.05;
      if (c.down && !this.finished) this.speed -= this.maxSpeed * dt;
      else if (this.finished) this.speed = Phaser.Math.Linear(this.speed, this.maxSpeed * 0.55, 0.02);
      else this.speed += (max - this.speed) * dt * (boosting ? 2.5 : 0.55);
      if (offroad && this.speed > this.maxSpeed / 3) this.speed -= this.maxSpeed * 1.2 * dt;
      this.speed = Phaser.Math.Clamp(this.speed, 0, max);

      if (c.jumpPressed && this.item && !this.finished) this.useItem();
      this.checkHits(ps, now, offroad);
    }

    const oldPos = this.pos;
    this.pos = (this.pos + this.speed * dt) % this.trackLen;
    if (this.pos < oldPos && this.started) this.passLine();

    this.updateCars(dt);
    this.updateHud();

    // sfondo che scorre in curva
    this.far.tilePositionX += ps.curve * sp * dt * 60 * 0.6;
    this.mid.tilePositionX += ps.curve * sp * dt * 60 * 1.4;

    // aspetto del kart
    const offroad = Math.abs(this.playerX) > 1.05;
    const spin = now < this.spinUntil ? 1 - (this.spinUntil - now) / 800 : 0;
    this.kart.setRotation(spin ? spin * Math.PI * 2 : this.steer * 0.07);
    this.kart.y = H - 16 + (offroad && this.speed > 500 ? Phaser.Math.Between(-4, 4) : Math.sin(time * 0.03) * 1.2 * sp);
    this.kart.x = W / 2 + this.steer * 16;
    this.flames.forEach((f, i) => {
      f.setVisible(boosting).setPosition(this.kart.x + (i ? 22 : -22) * 1.05, this.kart.y - 42).setScale(0.8 + Math.random() * 0.5, 0.9 + Math.random() * 0.6);
    });
    this.speedFx.setAlpha(boosting ? 0.22 : sp > 0.9 ? 0.06 : 0).setAngle(time * 0.05);
    if (offroad && this.speed > 800 && Math.random() < 0.3) this.puff();
    this.engine.set(this.speed / (this.maxSpeed * 1.4));

    this.render(time);
  }

  puff() {
    const d = this.add.image(this.kart.x + Phaser.Math.Between(-90, 90), this.kart.y - 10, 'dust').setDepth(62).setScale(0.6).setTint(0xd8c49a);
    this.tweens.add({ targets: d, y: d.y + 20, scale: 1.6, alpha: 0, duration: 400, onComplete: () => d.destroy() });
  }

  checkHits(ps, now, offroad) {
    const segs = [ps, this.segs[(ps.index + 1) % this.N]];
    for (const seg of segs) {
      for (const s of seg.sprites) {
        if (s.box) {
          if (now > s.hiddenUntil && overlap(this.playerX, 0.35, s.offset, 0.3)) {
            s.hiddenUntil = now + 2500;
            sparkle(this, W / 2, H - 140, 0x9ff0ff, 10, 70);
            sfx.collect();
            if (!this.item) this.giveItem();
          }
        } else if (s.mud) {
          if (now > this.spinUntil + 300 && overlap(this.playerX, 0.3, s.offset, 0.35)) {
            this.spinUntil = now + 800;
            this.speed *= 0.55;
            sfx.splash();
            popText(this, W / 2, H - 260, 'SPLASH!', 54, '#c98250', true, 970);
            this.cameras.main.shake(200, 0.006);
          }
        } else if (SOLID[s.key] && offroad && overlap(this.playerX, 0.35, s.offset, SOLID[s.key])) {
          if (this.speed > 1200) {
            this.speed = this.maxSpeed / 6;
            sfx.bump();
            popText(this, W / 2, H - 260, 'BONK!', 54, '#ffffff', true, 970);
            this.cameras.main.shake(180, 0.01);
            this.playerX *= 0.85;
          }
        }
      }
      if (seg.boost && Math.abs(this.playerX) < 0.4 && now > this.boostUntil - 600) {
        if (now > this.boostUntil) { sfx.turbo(); popText(this, W / 2, H - 260, 'TURBO!', 54, '#ffd23f', true, 970); }
        this.boostUntil = now + 1000;
      }
      // urto con gli altri kart: si rallenta dietro di loro
      for (const car of seg.cars) {
        if (this.speed > car.speed && overlap(this.playerX, 0.32, car.off, 0.32)) {
          const carZ = car.z % this.trackLen;
          const myZ = (this.pos + PLAYER_Z) % this.trackLen;
          if (carZ > myZ || myZ - carZ > this.trackLen / 2) {
            this.speed = car.speed * 0.85;
            this.pos = (carZ - PLAYER_Z - SEG * 0.6 + this.trackLen) % this.trackLen;
            sfx.bump();
            this.cameras.main.shake(120, 0.006);
          }
        }
      }
    }
  }

  giveItem() {
    // piccola "roulette" prima del turbo
    this.itemIcon.setVisible(true);
    this.tweens.add({ targets: this.itemIcon, angle: 720, duration: 600, ease: 'Cubic.Out' });
    this.item = 'turbo';
  }

  useItem() {
    this.item = null;
    this.itemIcon.setVisible(false);
    this.boostUntil = this.time.now + 1800;
    sfx.turbo();
    popText(this, W / 2, H - 260, 'TURBO!', 60, '#ffd23f', true, 970);
    this.cameras.main.shake(150, 0.004);
  }

  passLine() {
    this.lap++;
    if (this.lap >= LAPS && !this.finished) return this.finish();
    if (this.lap === LAPS - 1) music.setTempo(1.12);
    if (this.lap === LAPS - 1) popText(this, W / 2, H / 2 - 80, 'ULTIMO GIRO!', 64, '#ff8c1a', true, 970);
    else popText(this, W / 2, H / 2 - 80, `GIRO ${this.lap + 1}`, 64, '#ffffff', true, 970);
    sfx.beep(true);
  }

  place() {
    const me = this.lap * this.trackLen + this.pos;
    return 1 + this.cars.filter((c) => c.dist > me).length;
  }

  updateCars(dt) {
    for (const seg of this.segs) if (seg.cars.length) seg.cars.length = 0;
    const me = this.lap * this.trackLen + this.pos;
    const now = this.time.now;
    for (const car of this.cars) {
      if (this.started) {
        // un po' di "elastico": chi è molto avanti rallenta, chi è indietro accelera
        const gap = car.dist - me;
        const rubber = gap > SEG * 120 ? 0.88 : gap < -SEG * 120 ? 1.1 : 1;
        const seg = this.findSeg(car.z);
        const curveSlow = 1 - Math.min(0.12, Math.abs(seg.curve) * 0.02);
        car.speed = Phaser.Math.Linear(car.speed, this.maxSpeed * car.base * rubber * curveSlow, 0.02);
        if (now > car.nextTurn) { car.target = Phaser.Math.FloatBetween(-0.6, 0.6); car.nextTurn = now + Phaser.Math.Between(1500, 3500); }
        // schiva il giocatore se gli sta proprio davanti
        const myZ = (this.pos + PLAYER_Z) % this.trackLen;
        const ahead = (car.z % this.trackLen) - myZ;
        if (ahead > 0 && ahead < SEG * 8 && overlap(car.off, 0.3, this.playerX, 0.3)) car.target = this.playerX > car.off ? -0.6 : 0.6;
        car.off = Phaser.Math.Linear(car.off, car.target, 0.02);
        car.z = (car.z + car.speed * dt) % this.trackLen;
        car.dist += car.speed * dt;
      }
      this.findSeg(car.z).cars.push(car);
    }
  }

  updateHud() {
    this.lapText.setText(`GIRO ${Math.min(this.lap + 1, LAPS)}/${LAPS}`);
    const t = this.raceTime;
    this.timeText.setText(`${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}.${Math.floor((t * 10) % 10)}`);
    if (!this.finished) {
      const p = this.place();
      if (p !== this.lastPlace) {
        this.lastPlace = p;
        this.posText.setText(`${p}°`).setColor(p === 1 ? '#ffd23f' : '#ffffff');
        this.tweens.add({ targets: this.posText, scale: { from: 1.4, to: 1 }, duration: 250, ease: 'Back.Out' });
      }
    }
  }

  finish() {
    this.finished = true;
    music.stop();
    const place = this.lastPlace || this.place();
    sfx.win();
    this.cameras.main.flash(300, 255, 255, 255);
    const msg = place === 1 ? 'PRIMO POSTO!' : `${place}° POSTO!`;
    const t = this.add.text(W / 2, H / 2 - 90, `TRAGUARDO!\n${msg}`, { ...textStyle(80, place === 1 ? '#ffd23f' : '#ffffff'), strokeThickness: 14 }).setOrigin(0.5).setDepth(950).setScale(0.2);
    this.tweens.add({ targets: t, scale: 1, duration: 400, ease: 'Back.Out' });
    for (let i = 0; i < 4; i++) this.time.delayedCall(i * 250, () => sparkle(this, Phaser.Math.Between(300, W - 300), Phaser.Math.Between(150, 350), 0xfff27a, 12, 960));
    const time = this.timeText.text;
    this.registry.set('result', { mode: 'kart', title: place === 1 ? 'HAI VINTO LA CORSA!' : `${place}° POSTO!`, line: `Tempo ${time}`, place });
    this.time.delayedCall(3500, () => {
      this.cameras.main.fadeOut(600, 0, 0, 0);
      this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('End'));
    });
  }
}
