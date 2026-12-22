import Phaser from 'phaser';
import { W, H, HEROES } from '../config.js';
import { Controls } from '../lib/controls.js';
import { textStyle } from '../lib/Level.js';
import { sfx } from '../lib/sfx.js';
import { music } from '../lib/music.js';
import { popText, sparkle, Ambient } from '../lib/fx.js';

// Uno stormo di pterodattili e dinosauri avanza in formazione, di lato e poi
// sempre più giù. Riky o Leo lo ferma con le bolle: chi viene preso vola via
// dentro una bolla. Tre ondate, sempre più veloci.
const COLS = 8;
const ROWS = 4;
const ROW_KEYS = [['ptero0', 'ptero1', 0.34], ['ptero0', 'ptero1', 0.34], ['baby', 'baby', 0.62], ['baby', 'baby', 0.62]];
const GROUND = 640;

export class Stormo extends Phaser.Scene {
  constructor() { super('Stormo'); }

  create() {
    this.heroKey = this.registry.get('hero') || 'riky';
    this.hero = HEROES[this.heroKey];
    this.speed = this.heroKey === 'leo' ? 520 : 440;    // Leo si sposta più veloce
    this.reload = this.heroKey === 'riky' ? 260 : 340;   // Riky spara più spesso

    this.add.image(0, 0, 'night').setOrigin(0);
    this.add.tileSprite(0, 40, W, H, 'mid').setOrigin(0).setTint(0x2a2a5a);
    this.add.tileSprite(0, 610, W, 120, 'grass').setOrigin(0).setTint(0x8080b0);
    this.amb = new Ambient(this, { keys: ['glow'], count: 14, depth: 2, tint: 0xfff3a0, add: true, rise: true, fall: 20 });
    this.amb.items.forEach((s) => s.setScale(0.04 + Math.random() * 0.05));

    this.player = this.add.image(W / 2, GROUND, this.heroKey).setOrigin(0.5, 1).setScale(0.42).setDepth(20);
    this.shadow = this.add.ellipse(W / 2, GROUND, 70, 14, 0x000000, 0.35).setDepth(19);
    this.blaster = this.add.image(W / 2, GROUND - 150, 'bubble').setScale(1.1).setDepth(21).setAlpha(0.9);

    this.bushes = [220, 500, 780, 1060].map((x) => {
      const b = this.add.image(x, 545, 'bush').setDepth(10);
      b.hp = 8;
      return b;
    });

    this.shots = [];
    this.drops = [];
    this.score = 0;
    this.lives = 3;
    this.wave = 0;
    this.lastShot = 0;
    this.hurtUntil = 0;
    this.over = false;

    this.controls = new Controls(this, this.hero.color, { jumpIcon: '●' });
    this.makeHud();
    this.nextWave();
    this.cameras.main.fadeIn(500, 0, 0, 0);
  }

  makeHud() {
    const g = this.add.graphics().setDepth(900);
    g.fillStyle(0x1a0f08, 0.45).fillRoundedRect(16, 16, 230, 64, 32).lineStyle(3, 0xffffff, 0.6).strokeRoundedRect(16, 16, 230, 64, 32);
    this.scoreText = this.add.text(36, 48, 'PUNTI 0', textStyle(30)).setOrigin(0, 0.5).setDepth(901);
    this.hearts = [0, 1, 2].map((i) => this.add.image(W - 60 - i * 50, 48, 'heart').setDepth(901));
    this.waveText = this.add.text(W / 2, 48, '', textStyle(30, '#fff3c4')).setOrigin(0.5).setDepth(901);
  }

  nextWave() {
    this.wave++;
    if (this.wave > 3) return this.win();
    this.waveText.setText(`ONDATA ${this.wave}/3`);
    this.dir = 1;
    this.stepMs = 700 - this.wave * 80;
    this.nextStep = this.time.now + 1500;
    this.frame = 0;
    this.enemies = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const [k0, k1, sc] = ROW_KEYS[r];
        const e = this.add.image(220 + c * 105, 120 + r * 72 + (this.wave - 1) * 18, k0).setScale(sc).setDepth(15);
        e.k = [k0, k1];
        e.pts = r < 2 ? 30 : 10;
        e.setScale(0);
        this.tweens.add({ targets: e, scale: sc, duration: 300, delay: (r * COLS + c) * 18, ease: 'Back.Out' });
        e.base = sc;
        this.enemies.push(e);
      }
    }
    const t = this.add.text(W / 2, H / 2 - 40, `ONDATA ${this.wave}`, { ...textStyle(96, '#ffd23f'), strokeThickness: 14 }).setOrigin(0.5).setDepth(950).setScale(0.3);
    this.tweens.add({ targets: t, scale: 1, duration: 300, ease: 'Back.Out' });
    this.tweens.add({ targets: t, alpha: 0, delay: 1100, duration: 300, onComplete: () => t.destroy() });
    music.play('stormo');
    music.setTempo(1);
    this.gold = null;
    this.nextGold = this.time.now + Phaser.Math.Between(8000, 14000);
  }

  update(time, delta) {
    const dt = delta / 1000;
    this.amb.update(time, dt);
    if (this.over) return;
    const c = this.controls;
    c.update();

    // movimento dell'eroe
    const dir = Phaser.Math.Clamp(c.axis * 1.4, -1, 1);
    this.player.x = Phaser.Math.Clamp(this.player.x + dir * this.speed * dt, 70, W - 70);
    this.player.setFlipX(dir < 0 ? true : dir > 0 ? false : this.player.flipX);
    this.player.rotation = dir * 0.08;
    this.player.y = GROUND - (dir ? Math.abs(Math.sin(time * 0.02)) * 6 : 0);
    this.player.setAlpha(time < this.hurtUntil ? (Math.floor(time / 90) % 2 ? 0.35 : 1) : 1);
    this.shadow.x = this.player.x;
    this.blaster.setPosition(this.player.x, this.player.y - 158 + Math.sin(time * 0.01) * 2);

    // sparo: una bolla alla volta (più altre in volo, con pausa di ricarica)
    if ((c.jumpPressed || c.jumpHeld) && time - this.lastShot > this.reload && this.shots.length < 3) {
      this.lastShot = time;
      const b = this.add.image(this.player.x, this.player.y - 170, 'bubble').setDepth(18).setScale(0.8);
      this.shots.push(b);
      sfx.jump();
      this.tweens.add({ targets: this.blaster, scale: { from: 1.5, to: 1.1 }, duration: 150 });
    }
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const b = this.shots[i];
      b.y -= 900 * dt;
      b.x += Math.sin(time * 0.02 + i) * 0.6;
      let hit = b.y < 60;
      for (const e of this.enemies) {
        if (!e.active || e.caught) continue;
        if (Math.abs(e.x - b.x) < e.displayWidth * 0.42 && Math.abs(e.y - b.y) < e.displayHeight * 0.45) { this.catch(e); hit = true; break; }
      }
      if (!hit && this.gold && Math.abs(this.gold.x - b.x) < 70 && Math.abs(this.gold.y - b.y) < 40) { this.catchGold(); hit = true; }
      for (const bu of this.bushes) {
        if (!hit && bu.hp > 0 && Math.abs(bu.x - b.x) < 70 && Math.abs(bu.y - b.y) < 40) hit = true;
      }
      if (hit) { b.destroy(); this.shots.splice(i, 1); }
    }

    // marcia dello stormo: passi a scatto, sempre più svelti quando restano in pochi
    const alive = this.enemies.filter((e) => !e.caught);
    if (alive.length && time > this.nextStep) {
      const left = Math.min(...alive.map((e) => e.x)), right = Math.max(...alive.map((e) => e.x));
      let down = false;
      if ((this.dir > 0 && right > W - 70) || (this.dir < 0 && left < 70)) { this.dir *= -1; down = true; }
      this.frame ^= 1;
      for (const e of alive) {
        if (down) e.y += 26; else e.x += this.dir * 22;
        e.setTexture(e.k[this.frame]);
        if (e.k[0] === 'baby') e.setFlipX(!!this.frame);
        else e.setFlipX(this.dir < 0);
      }
      const frac = alive.length / (ROWS * COLS);
      const ms = Math.max(90, this.stepMs * (0.25 + frac * 0.75));
      this.nextStep = time + ms;
      music.setTempo(1 + (1 - frac) * 0.6);
      sfx.beep(false);
      // un dinosauro della fila più bassa lascia cadere una noce di cocco
      if (Math.random() < 0.35 + this.wave * 0.08) {
        const col = Phaser.Utils.Array.GetRandom(alive);
        const lowest = alive.filter((e) => Math.abs(e.x - col.x) < 30).sort((a, b) => b.y - a.y)[0];
        const d = this.add.image(lowest.x, lowest.y + 30, 'coconut').setDepth(16);
        this.drops.push(d);
      }
      // se lo stormo arriva troppo in basso, si ricomincia l'ondata (senza perdere)
      if (Math.max(...alive.map((e) => e.y)) > 500) this.overrun();
    }
    if (!alive.length && !this.waveDone) {
      this.waveDone = true;
      sfx.win();
      this.time.delayedCall(1500, () => { this.waveDone = false; this.nextWave(); });
    }

    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.y += (220 + this.wave * 40) * dt;
      d.rotation += dt * 5;
      let gone = d.y > GROUND;
      for (const bu of this.bushes) {
        if (!gone && bu.hp > 0 && Math.abs(bu.x - d.x) < 70 && Math.abs(bu.y - d.y) < 40) { gone = true; this.hitBush(bu); }
      }
      if (!gone && Math.abs(d.x - this.player.x) < 40 && d.y > GROUND - 150 && d.y < GROUND) { gone = true; this.ouch(); }
      if (gone) { d.destroy(); this.drops.splice(i, 1); }
    }

    // pterodattilo d'oro bonus
    if (!this.gold && time > this.nextGold && alive.length) {
      const fromLeft = Math.random() < 0.5;
      this.gold = this.add.image(fromLeft ? -80 : W + 80, 92, 'ptero0').setScale(0.42).setTint(0xffd23f).setDepth(16).setFlipX(!fromLeft);
      this.gold.v = fromLeft ? 220 : -220;
      sfx.spring();
    }
    if (this.gold) {
      this.gold.x += this.gold.v * dt;
      this.gold.setTexture(Math.floor(time / 150) % 2 ? 'ptero1' : 'ptero0');
      if (this.gold.x < -120 || this.gold.x > W + 120) { this.gold.destroy(); this.gold = null; this.nextGold = time + Phaser.Math.Between(9000, 15000); }
    }
  }

  catch(e) {
    e.caught = true;
    sfx.collect();
    this.addScore(e.pts);
    const bub = this.add.image(e.x, e.y, 'bubble').setScale(e.displayWidth / 34).setDepth(17).setAlpha(0.85);
    this.tweens.add({ targets: [e, bub], y: '-=220', duration: 900, ease: 'Sine.In' });
    this.tweens.add({ targets: e, angle: 25, duration: 300, yoyo: true, repeat: 1 });
    this.tweens.add({
      targets: [e, bub], alpha: 0, delay: 600, duration: 300,
      onComplete: () => { if (e.active) { sparkle(this, e.x, e.y, 0x9ff0ff, 6); e.destroy(); bub.destroy(); } },
    });
    popText(this, e.x, e.y - 20, `+${e.pts}`, 30, '#ffffff', false);
  }

  catchGold() {
    const g = this.gold;
    this.gold = null;
    this.nextGold = this.time.now + Phaser.Math.Between(9000, 15000);
    sfx.win();
    this.addScore(150);
    popText(this, g.x, g.y + 30, '+150', 48, '#ffd23f');
    sparkle(this, g.x, g.y, 0xffd23f, 14);
    this.tweens.add({ targets: g, y: -100, angle: 360, duration: 700, onComplete: () => g.destroy() });
  }

  hitBush(b) {
    b.hp--;
    this.tweens.add({ targets: b, scaleY: 0.85, duration: 60, yoyo: true });
    b.setScale(0.5 + (b.hp / 8) * 0.5);
    if (b.hp <= 0) { b.setVisible(false); sparkle(this, b.x, b.y, 0x7ee06a, 8); }
  }

  ouch() {
    if (this.time.now < this.hurtUntil) return;
    this.hurtUntil = this.time.now + 1500;
    this.lives--;
    sfx.bump();
    this.cameras.main.shake(200, 0.01);
    popText(this, this.player.x, this.player.y - 200, 'OPS!', 44, '#ffffff');
    this.hearts.forEach((h, i) => h.setVisible(i < this.lives));
    if (this.lives <= 0) this.end(false);
  }

  overrun() {
    // lo stormo è arrivato in fondo: torna in alto e si riprova
    popText(this, W / 2, H / 2, 'RITENTA!', 70, '#ffffff');
    for (const e of this.enemies) if (!e.caught) e.y -= 240;
    this.ouch();
  }

  addScore(n) {
    this.score += n;
    this.scoreText.setText(`PUNTI ${this.score}`);
  }

  win() { this.end(true); }

  end(won) {
    this.over = true;
    music.stop();
    if (won) sfx.win();
    const t = this.add.text(W / 2, H / 2 - 60, won ? 'STORMO FERMATO!' : 'FINE PARTITA', { ...textStyle(80, '#ffd23f'), strokeThickness: 14 }).setOrigin(0.5).setDepth(950).setScale(0.2);
    this.tweens.add({ targets: t, scale: 1, duration: 400, ease: 'Back.Out' });
    this.registry.set('result', { mode: 'stormo', title: won ? 'STORMO FERMATO!' : 'BELLA PARTITA!', line: `Punti ${this.score}  ·  ondata ${Math.min(this.wave, 3)}/3` });
    this.time.delayedCall(2800, () => {
      this.cameras.main.fadeOut(600, 0, 0, 0);
      this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('End'));
    });
  }
}
