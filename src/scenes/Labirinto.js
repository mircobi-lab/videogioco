import Phaser from 'phaser';
import { W, H, HEROES } from '../config.js';
import { Pad } from '../lib/controls.js';
import { textStyle } from '../lib/Level.js';
import { sfx } from '../lib/sfx.js';
import { music } from '../lib/music.js';
import { popText, sparkle } from '../lib/fx.js';

// Labirinto in prima persona disegnato col "raycasting", la tecnica dei
// giochi anni '90: per ogni colonna dello schermo si lancia un raggio, si trova
// il muro e lo si disegna con la sua texture. I dinosauri non si colpiscono:
// le bolle li avvolgono e li fanno volare via.
const RW = 320, RH = 180;      // risoluzione interna (poi ingrandita a tutto schermo)
const CELLS = 9;               // celle del labirinto per lato
const N = CELLS * 2 + 1;       // griglia con i muri
const FOV = 0.66;

function rngFrom(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// labirinto perfetto (un solo percorso tra due punti) + qualche anello in più
function makeMaze(seed) {
  const r = rngFrom(seed);
  const g = Array.from({ length: N }, () => Array(N).fill('#'));
  const stack = [[0, 0]];
  const seen = new Set(['0,0']);
  g[1][1] = '.';
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [cx + dx, cy + dy, dx, dy])
      .filter(([x, y]) => x >= 0 && y >= 0 && x < CELLS && y < CELLS && !seen.has(`${x},${y}`));
    if (!nb.length) { stack.pop(); continue; }
    const [nx, ny, dx, dy] = nb[Math.floor(r() * nb.length)];
    g[cy * 2 + 1 + dy][cx * 2 + 1 + dx] = '.';
    g[ny * 2 + 1][nx * 2 + 1] = '.';
    seen.add(`${nx},${ny}`);
    stack.push([nx, ny]);
  }
  // distanze dal punto di partenza
  const dist = (sx, sy, grid) => {
    const d = Array.from({ length: N }, () => Array(N).fill(-1));
    const q = [[sx, sy]]; d[sy][sx] = 0;
    while (q.length) {
      const [x, y] = q.shift();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        const ch = grid[ny]?.[nx];
        if (ch !== undefined && ch !== '#' && ch !== 'E' && d[ny][nx] < 0) { d[ny][nx] = d[y][x] + 1; q.push([nx, ny]); }
      }
    }
    return d;
  };
  const d0 = dist(1, 1, g);
  const deadEnds = [];
  for (let y = 1; y < N - 1; y += 2) for (let x = 1; x < N - 1; x += 2) {
    const open = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => g[y + dy][x + dx] !== '#').length;
    if (open === 1 && !(x === 1 && y === 1)) deadEnds.push([x, y]);
  }
  deadEnds.sort((a, b) => d0[b[1]][b[0]] - d0[a[1]][a[0]]);
  const exit = deadEnds[0];
  // la porta chiusa sta nell'unico passaggio verso l'uscita
  const [ex, ey] = exit;
  const [ddx, ddy] = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([dx, dy]) => g[ey + dy][ex + dx] !== '#');
  g[ey + ddy][ex + ddx] = 'D';
  // muro con la scritta USCITA accanto alla cella d'uscita
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (g[ey + dy][ex + dx] === '#') { g[ey + dy][ex + dx] = 'E'; }
  // la chiave nel vicolo cieco più lontano che non sia l'uscita
  const dk = dist(1, 1, g);
  const keyCell = deadEnds.slice(1).filter(([x, y]) => dk[y][x] > 0).sort((a, b) => dk[b[1]][b[0]] - dk[a[1]][a[0]])[0];
  // qualche anello per non perdersi troppo (mai vicino all'uscita)
  for (let i = 0; i < 10; i++) {
    const x = 1 + Math.floor(r() * (N - 2)), y = 1 + Math.floor(r() * (N - 2));
    if (g[y][x] !== '#' || (x % 2) === (y % 2)) continue;
    if (Math.abs(x - ex) + Math.abs(y - ey) < 4) continue;
    g[y][x] = '.';
  }
  return { g, exit, keyCell, deadEnds: deadEnds.slice(2), d0 };
}

export class Labirinto extends Phaser.Scene {
  constructor() { super('Labirinto'); }

  create() {
    this.heroKey = this.registry.get('hero') || 'riky';
    this.hero = HEROES[this.heroKey];
    this.moveSpeed = this.heroKey === 'leo' ? 3.4 : 2.9;
    this.maze = makeMaze(Math.floor(Math.random() * 1e9));
    this.map = this.maze.g;

    // texture dei muri e degli oggetti come pixel
    const pixels = (key, w, h) => {
      const src = this.textures.get(key).getSourceImage();
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      const cx = cv.getContext('2d'); cx.drawImage(src, 0, 0, w, h);
      return { w, h, px: new Uint32Array(cx.getImageData(0, 0, w, h).data.buffer) };
    };
    this.walls = { '#': null, J: pixels('w-jungle', 64, 64), S: pixels('w-stone', 64, 64), C: pixels('w-crystal', 64, 64), D: pixels('w-door', 64, 64), E: pixels('w-exit', 64, 64) };
    this.sprImg = {
      trici: pixels('trici', 96, 64), rexy: pixels('rexy', 64, 68), crystal: pixels('crystal', 32, 42),
      key: pixels('key', 60, 34), heart: pixels('heart', 40, 36), bubble: pixels('bubble', 40, 40), fruit: pixels('fruit1', 40, 44),
    };
    // pavimento d'erba e terra
    const fcv = document.createElement('canvas'); fcv.width = 64; fcv.height = 64;
    const fc = fcv.getContext('2d');
    fc.fillStyle = '#5aa84a'; fc.fillRect(0, 0, 64, 64);
    const fr = rngFrom(5);
    for (let i = 0; i < 60; i++) { fc.fillStyle = fr() < 0.5 ? '#4a9a3e' : '#6cbc58'; fc.fillRect(fr() * 64, fr() * 64, 3, 2); }
    fc.fillStyle = 'rgba(140,100,60,0.5)'; fc.fillRect(0, 0, 64, 2); fc.fillRect(0, 0, 2, 64);
    this.floorPx = new Uint32Array(fc.getImageData(0, 0, 64, 64).data.buffer);

    // tipo di muro secondo la zona (pietra vicino all'inizio, giungla, poi cristalli)
    const maxD = Math.max(...this.maze.d0.flat());
    this.wallKind = (x, y) => {
      const ch = this.map[y][x];
      if (ch === 'D' || ch === 'E') return ch;
      let best = 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const v = this.maze.d0[y + dy]?.[x + dx]; if (v > best) best = v; }
      return best < maxD * 0.33 ? 'S' : best < maxD * 0.66 ? 'J' : 'C';
    };

    const tex = this.textures.createCanvas('fpsview', RW, RH);
    this.vtex = tex;
    this.vctx = tex.getContext();
    this.img = this.vctx.createImageData(RW, RH);
    this.buf = new Uint32Array(this.img.data.buffer);
    this.zbuf = new Float32Array(RW);
    this.view = this.add.image(0, 0, 'fpsview').setOrigin(0).setDisplaySize(W, H);
    tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
    // colori del cielo riga per riga
    this.skyRows = new Uint32Array(RH / 2);
    for (let y = 0; y < RH / 2; y++) {
      const t = y / (RH / 2);
      const r = Math.round(60 + t * 150), g = Math.round(150 + t * 90), b = Math.round(240 - t * 20);
      this.skyRows[y] = (255 << 24) | (b << 16) | (g << 8) | r;
    }

    // giocatore
    this.px = 1.5; this.py = 1.5;
    const open = this.map[1][2] !== '#' ? 0 : Math.PI / 2;
    this.dir = open;
    this.hearts = 5;
    this.hurtUntil = 0;
    this.hasKey = false;
    this.score = 0;
    this.walk = 0;

    // oggetti: chiave, cristalli, frutti (cuori), dinosauri
    this.sprites = [];
    const [kx, ky] = this.maze.keyCell;
    this.sprites.push({ kind: 'key', x: kx + 0.5, y: ky + 0.5, img: this.sprImg.key, scale: 0.3, z: 0.3, alive: true });
    const cells = [];
    for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) if (this.map[y][x] === '.' && this.maze.d0[y][x] > 3) cells.push([x, y]);
    Phaser.Utils.Array.Shuffle(cells);
    for (const [x, y] of this.maze.deadEnds.slice(0, 6).concat(cells.slice(0, 8))) {
      this.sprites.push({ kind: 'crystal', x: x + 0.5, y: y + 0.5, img: this.sprImg.crystal, scale: 0.35, z: 0.15, alive: true });
    }
    for (const [x, y] of cells.slice(8, 11)) this.sprites.push({ kind: 'fruit', x: x + 0.5, y: y + 0.5, img: this.sprImg.fruit, scale: 0.3, z: 0.12, alive: true });
    for (const [x, y] of cells.slice(11, 17)) {
      const t = Math.random() < 0.5 ? 'trici' : 'rexy';
      this.sprites.push({ kind: 'dino', x: x + 0.5, y: y + 0.5, img: this.sprImg[t], scale: t === 'trici' ? 0.6 : 0.7, z: 0, alive: true, vx: 0, vy: 0, ph: Math.random() * 10 });
    }
    this.totalCrystals = this.sprites.filter((s) => s.kind === 'crystal').length;
    this.bubbles = [];

    // lancia-bolle in prima persona
    this.blaster = this.add.image(W / 2 + 270, H + 30, 'blaster').setOrigin(0.5, 1).setScale(1.25).setDepth(50);
    this.makeHud();
    this.pad = new Pad(this, this.hero.color, '●');
    music.play('labirinto');
    this.cameras.main.fadeIn(600, 0, 0, 0);
    this.say('Trova la chiave e poi l’uscita! Le bolle fanno volare via i dinosauri.');
  }

  makeHud() {
    const g = this.add.graphics().setDepth(60);
    g.fillStyle(0x1a0f08, 0.6).fillRoundedRect(W / 2 - 250, H - 96, 500, 86, 30).lineStyle(4, 0xffffff, 0.8).strokeRoundedRect(W / 2 - 250, H - 96, 500, 86, 30);
    g.fillStyle(this.hero.color, 1).fillCircle(W / 2, H - 70, 56).lineStyle(5, 0xffffff, 1).strokeCircle(W / 2, H - 70, 56);
    this.face = this.add.image(W / 2, H - 72, `${this.heroKey}-face`).setScale(0.46).setDepth(61);
    this.heartIcons = [0, 1, 2, 3, 4].map((i) => this.add.image(W / 2 - 220 + i * 34, H - 52, 'heart').setScale(0.75).setDepth(61));
    this.crystalIcon = this.add.image(W / 2 + 90, H - 52, 'crystal').setScale(0.55).setDepth(61);
    this.crystalText = this.add.text(W / 2 + 112, H - 52, '0', textStyle(32)).setOrigin(0, 0.5).setDepth(61);
    this.keyIcon = this.add.image(W / 2 + 205, H - 52, 'key').setScale(0.9).setDepth(61).setAlpha(0.25);
    this.mini = this.add.graphics().setDepth(62);
    this.msg = this.add.text(W / 2, 70, '', { ...textStyle(30), wordWrap: { width: 900 } }).setOrigin(0.5).setDepth(70);
  }

  say(t, ms = 3200) {
    this.msg.setText(t).setAlpha(1);
    this.tweens.killTweensOf(this.msg);
    this.tweens.add({ targets: this.msg, alpha: 0, delay: ms, duration: 400 });
  }

  solid(x, y) {
    const ch = this.map[Math.floor(y)]?.[Math.floor(x)];
    return ch === undefined || ch === '#' || ch === 'D' || ch === 'E';
  }

  tryMove(nx, ny) {
    const m = 0.22;
    if (!this.solid(nx + Math.sign(nx - this.px) * m, this.py)) this.px = nx;
    if (!this.solid(this.px, ny + Math.sign(ny - this.py) * m)) this.py = ny;
  }

  update(time, delta) {
    const dt = Math.min(delta / 1000, 0.05);
    if (this.done) return this.render(time);
    const p = this.pad;
    p.update();
    this.dir += 2.3 * dt * p.turn;
    const dx = Math.cos(this.dir), dy = Math.sin(this.dir);
    const mv = p.move > 0 ? p.move : p.move * 0.6;
    if (mv) {
      this.tryMove(this.px + dx * mv * this.moveSpeed * dt, this.py + dy * mv * this.moveSpeed * dt);
      this.walk += dt * 9;
    }
    // la porta chiusa si apre con la chiave
    const fx = Math.floor(this.px + dx * 0.7), fy = Math.floor(this.py + dy * 0.7);
    if (this.map[fy]?.[fx] === 'D') {
      if (this.hasKey) { this.map[fy][fx] = '.'; sfx.win(); this.say('La porta si apre! L’uscita è vicina!'); this.cameras.main.flash(200, 255, 230, 150); }
      else if (!this.toldDoor) { this.toldDoor = true; sfx.bump(); this.say('È chiusa a chiave...'); this.time.delayedCall(3500, () => { this.toldDoor = false; }); }
    }
    const [ex, ey] = this.maze.exit;
    if (Math.hypot(this.px - ex - 0.5, this.py - ey - 0.5) < 0.6) return this.finish();

    // sparo
    if (p.actionPressed && time - (this.lastShot || 0) > 380) {
      this.lastShot = time;
      this.bubbles.push({ x: this.px + dx * 0.4, y: this.py + dy * 0.4, vx: dx * 7, vy: dy * 7, life: 1.4 });
      sfx.jump();
      this.tweens.add({ targets: this.blaster, y: H + 60, duration: 70, yoyo: true });
    }
    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const b = this.bubbles[i];
      b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      let gone = b.life <= 0 || this.solid(b.x, b.y);
      for (const s of this.sprites) {
        if (!gone && s.kind === 'dino' && s.alive && !s.caught && Math.hypot(s.x - b.x, s.y - b.y) < 0.45) {
          s.caught = time; gone = true; sfx.collect(); this.score += 0;
          popText(this, W / 2, H / 2 - 60, 'PRESO!', 48, '#9ff0ff');
        }
      }
      if (gone) this.bubbles.splice(i, 1);
    }

    // oggetti da raccogliere e dinosauri
    for (const s of this.sprites) {
      if (!s.alive) continue;
      const d = Math.hypot(s.x - this.px, s.y - this.py);
      if (s.kind === 'dino') {
        if (s.caught) {
          s.z = (time - s.caught) / 1000 * 0.9;
          if (time - s.caught > 1300) { s.alive = false; }
          continue;
        }
        // si avvicinano se ti vedono, altrimenti passeggiano
        let tx = 0, ty = 0;
        if (d < 5) { tx = (this.px - s.x) / d; ty = (this.py - s.y) / d; } else { s.ph += dt; tx = Math.cos(s.ph * 0.7); ty = Math.sin(s.ph * 0.9); }
        const sp = d < 5 ? 1.1 : 0.5;
        const nx = s.x + tx * sp * dt, ny = s.y + ty * sp * dt;
        if (!this.solid(nx, s.y)) s.x = nx;
        if (!this.solid(s.x, ny)) s.y = ny;
        s.bob = Math.abs(Math.sin(time * 0.008 + s.ph)) * 0.05;
        if (d < 0.55) this.ouch(s);
      } else if (d < 0.5) {
        s.alive = false;
        if (s.kind === 'crystal') { this.score++; this.crystalText.setText(String(this.score)); sfx.collect(); sparkle(this, W / 2, H / 2, 0x9ff0ff, 8); }
        if (s.kind === 'fruit') { this.hearts = Math.min(5, this.hearts + 1); this.updateHearts(); sfx.collect(); popText(this, W / 2, H / 2 - 40, '+1 ♥', 40, '#ff6b8a', false); }
        if (s.kind === 'key') {
          this.hasKey = true; sfx.win(); this.keyIcon.setAlpha(1);
          this.tweens.add({ targets: this.keyIcon, scale: { from: 1.8, to: 0.9 }, duration: 300, ease: 'Back.Out' });
          this.say('Hai la chiave! Ora cerca la porta dell’uscita.');
          sparkle(this, W / 2, H / 2, 0xffd23f, 14);
        }
      }
    }

    // ondeggio del lancia-bolle quando si cammina
    this.blaster.x = W / 2 + 270 + Math.sin(this.walk) * 14;
    if (!this.tweens.isTweening(this.blaster)) this.blaster.y = H + 30 + Math.abs(Math.cos(this.walk)) * 10;
    this.face.setAngle(time < this.hurtUntil ? Math.sin(time * 0.05) * 12 : 0);
    this.render(time);
    this.drawMini();
  }

  ouch(s) {
    if (this.time.now < this.hurtUntil) return;
    this.hurtUntil = this.time.now + 1500;
    this.hearts--;
    this.updateHearts();
    sfx.bump();
    this.cameras.main.shake(200, 0.012);
    this.cameras.main.flash(200, 255, 140, 90);
    popText(this, W / 2, H / 2 - 40, 'OPS!', 52, '#ffffff');
    // spinta all'indietro
    const ax = this.px - s.x, ay = this.py - s.y, l = Math.hypot(ax, ay) || 1;
    this.tryMove(this.px + (ax / l) * 0.6, this.py + (ay / l) * 0.6);
    if (this.hearts <= 0) {
      this.say('Si riparte dall’ingresso, con tutti i cuori!');
      this.px = 1.5; this.py = 1.5; this.hearts = 5; this.updateHearts();
    }
  }

  updateHearts() { this.heartIcons.forEach((h, i) => h.setAlpha(i < this.hearts ? 1 : 0.2)); }

  drawMini() {
    const g = this.mini, s = 7, ox = W - N * s - 20, oy = 20;
    g.clear();
    g.fillStyle(0x1a0f08, 0.55).fillRoundedRect(ox - 8, oy - 8, N * s + 16, N * s + 16, 12);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const ch = this.map[y][x];
      if (ch === '.') continue;
      g.fillStyle(ch === 'D' ? 0xffb627 : ch === 'E' ? 0x7ee06a : 0xd8d0c0, ch === '#' ? 0.55 : 1).fillRect(ox + x * s, oy + y * s, s, s);
    }
    if (!this.hasKey) { const [kx, ky] = this.maze.keyCell; if ((Math.floor(this.time.now / 400) % 2)) g.fillStyle(0xffd23f, 1).fillCircle(ox + (kx + 0.5) * s, oy + (ky + 0.5) * s, 3); }
    g.fillStyle(this.hero.color, 1).fillCircle(ox + this.px * s, oy + this.py * s, 4);
    g.lineStyle(2, 0xffffff, 1).lineBetween(ox + this.px * s, oy + this.py * s, ox + (this.px + Math.cos(this.dir) * 1.2) * s, oy + (this.py + Math.sin(this.dir) * 1.2) * s);
  }

  // ---------- disegno in prima persona ----------
  render(time) {
    const buf = this.buf, z = this.zbuf;
    const dX = Math.cos(this.dir), dY = Math.sin(this.dir);
    const plX = -dY * FOV, plY = dX * FOV;
    const half = RH / 2;
    // cielo
    for (let y = 0; y < half; y++) buf.fill(this.skyRows[y], y * RW, y * RW + RW);
    // pavimento in prospettiva
    const r0x = dX - plX, r0y = dY - plY, r1x = dX + plX, r1y = dY + plY;
    const fp = this.floorPx;
    for (let y = half + 1; y < RH; y++) {
      const rowDist = half / (y - half);
      const stepX = rowDist * (r1x - r0x) / RW, stepY = rowDist * (r1y - r0y) / RW;
      let fx = this.px + rowDist * r0x, fy = this.py + rowDist * r0y;
      const shade = Math.max(0.25, 1 - rowDist / 9);
      let o = y * RW;
      for (let x = 0; x < RW; x++, o++) {
        const tx = ((fx * 64) | 0) & 63, ty = ((fy * 64) | 0) & 63;
        const c = fp[ty * 64 + tx];
        buf[o] = (255 << 24) | (((((c >> 16) & 255) * shade) | 0) << 16) | (((((c >> 8) & 255) * shade) | 0) << 8) | (((c & 255) * shade) | 0);
        fx += stepX; fy += stepY;
      }
    }
    // muri
    for (let x = 0; x < RW; x++) {
      const cam = 2 * x / RW - 1;
      const rx = dX + plX * cam, ry = dY + plY * cam;
      let mx = Math.floor(this.px), my = Math.floor(this.py);
      const ddx = Math.abs(1 / rx), ddy = Math.abs(1 / ry);
      let sx, sy, sdx, sdy, side = 0;
      if (rx < 0) { sx = -1; sdx = (this.px - mx) * ddx; } else { sx = 1; sdx = (mx + 1 - this.px) * ddx; }
      if (ry < 0) { sy = -1; sdy = (this.py - my) * ddy; } else { sy = 1; sdy = (my + 1 - this.py) * ddy; }
      let hit = false, n = 0;
      while (!hit && n++ < 64) {
        if (sdx < sdy) { sdx += ddx; mx += sx; side = 0; } else { sdy += ddy; my += sy; side = 1; }
        const ch = this.map[my]?.[mx];
        if (ch === undefined || ch === '#' || ch === 'D' || ch === 'E') hit = true;
      }
      const dist = side === 0 ? sdx - ddx : sdy - ddy;
      z[x] = dist;
      const lh = (RH / dist) | 0;
      let ds = ((-lh / 2 + half) | 0), de = ((lh / 2 + half) | 0);
      const tex = this.walls[this.wallKind(Math.min(N - 1, Math.max(0, mx)), Math.min(N - 1, Math.max(0, my)))] || this.walls.S;
      let wx = side === 0 ? this.py + dist * ry : this.px + dist * rx;
      wx -= Math.floor(wx);
      let tx = (wx * 64) | 0;
      if ((side === 0 && rx > 0) || (side === 1 && ry < 0)) tx = 63 - tx;
      const shade = Math.max(0.22, 1 - dist / 9) * (side ? 0.78 : 1);
      const step = 64 / lh;
      let tpos = (ds - half + lh / 2) * step;
      if (ds < 0) { tpos += -ds * step; ds = 0; }
      if (de > RH) de = RH;
      const px = tex.px;
      for (let y = ds; y < de; y++) {
        const c = px[((tpos | 0) & 63) * 64 + tx];
        tpos += step;
        buf[y * RW + x] = (255 << 24) | (((((c >> 16) & 255) * shade) | 0) << 16) | (((((c >> 8) & 255) * shade) | 0) << 8) | (((c & 255) * shade) | 0);
      }
    }
    // oggetti e dinosauri (dal più lontano), più le bolle in volo
    const list = this.sprites.filter((s) => s.alive).map((s) => ({ ...s, ref: s }));
    for (const b of this.bubbles) list.push({ x: b.x, y: b.y, img: this.sprImg.bubble, scale: 0.22, z: 0.35 });
    for (const s of list) s.d = (s.x - this.px) ** 2 + (s.y - this.py) ** 2;
    list.sort((a, b) => b.d - a.d);
    const inv = 1 / (plX * dY - dX * plY);
    for (const s of list) {
      const rx = s.x - this.px, ry = s.y - this.py;
      const tX = inv * (dY * rx - dX * ry);
      const tY = inv * (-plY * rx + plX * ry);
      if (tY <= 0.1) continue;
      const scrX = (RW / 2) * (1 + tX / tY);
      const unit = RH / tY;
      const sh = (unit * s.scale) | 0;
      const sw = (sh * s.img.w / s.img.h) | 0;
      const floor = half + unit / 2;
      const lift = ((s.z || 0) + (s.ref?.bob || 0) + (s.kind === 'crystal' || s.kind === 'key' || s.kind === 'fruit' ? Math.sin(time * 0.004 + s.x) * 0.04 : 0)) * unit;
      const top = (floor - sh - lift) | 0;
      const x0 = (scrX - sw / 2) | 0;
      const shade = Math.max(0.3, 1 - tY / 10);
      const caught = s.ref?.caught;
      for (let x = Math.max(0, x0); x < Math.min(RW, x0 + sw); x++) {
        if (tY >= z[x]) continue;
        const tx = (((x - x0) * s.img.w) / sw) | 0;
        for (let y = Math.max(0, top); y < Math.min(RH, top + sh); y++) {
          const ty = (((y - top) * s.img.h) / sh) | 0;
          const c = s.img.px[ty * s.img.w + tx];
          if ((c >>> 24) < 128) continue;
          let r = (c & 255) * shade, g = ((c >> 8) & 255) * shade, b = ((c >> 16) & 255) * shade;
          if (caught) { r = r * 0.6 + 70; g = g * 0.6 + 95; b = b * 0.6 + 100; } // dentro la bolla
          buf[y * RW + x] = (255 << 24) | ((b | 0) << 16) | ((g | 0) << 8) | (r | 0);
        }
      }
      // la bolla attorno al dinosauro preso
      if (caught) {
        const cx = scrX | 0, cy = (top + sh / 2) | 0, rad = (Math.max(sw, sh) * 0.62) | 0;
        for (let a = 0; a < 64; a++) {
          const xx = (cx + Math.cos(a / 64 * Math.PI * 2) * rad) | 0, yy = (cy + Math.sin(a / 64 * Math.PI * 2) * rad) | 0;
          if (xx >= 0 && xx < RW && yy >= 0 && yy < RH && tY < z[xx]) buf[yy * RW + xx] = 0xffffffff;
        }
      }
    }
    this.vctx.putImageData(this.img, 0, 0);
    this.vtex.refresh();
  }

  finish() {
    this.done = true;
    music.stop();
    sfx.win();
    this.cameras.main.flash(400, 255, 250, 200);
    const t = this.add.text(W / 2, H / 2 - 60, 'USCITA TROVATA!', { ...textStyle(80, '#ffd23f'), strokeThickness: 14 }).setOrigin(0.5).setDepth(80).setScale(0.2);
    this.tweens.add({ targets: t, scale: 1, duration: 400, ease: 'Back.Out' });
    this.registry.set('result', { mode: 'labirinto', title: 'USCITA TROVATA!', line: `${this.score}/${this.totalCrystals} cristalli raccolti` });
    this.time.delayedCall(2800, () => {
      this.cameras.main.fadeOut(600, 0, 0, 0);
      this.cameras.main.once('camerafadeoutcomplete', () => { this.textures.remove('fpsview'); this.scene.start('End'); });
    });
  }
}
