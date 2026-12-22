// Musica del gioco suonata dal vivo con la Web Audio API: un piccolo sequencer
// a 16 passi per battuta, strumenti sintetizzati, riverbero e delay.
// Niente file audio da scaricare. I brani sono scritti in fondo al file.
import { onAudioUnlock } from './sfx.js';

let ctx = null;
let out = null;      // volume generale della musica
let verb = null;     // mandata al riverbero
let echo = null;     // mandata al delay
let noiseBuf = null;

const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export function freq(name) {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(name);
  if (!m) return 0;
  let n = NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  const midi = (Number(m[3]) + 1) * 12 + n;
  return 440 * Math.pow(2, (midi - 69) / 12);
}
const midiFreq = (m) => 440 * Math.pow(2, (m - 69) / 12);

// "Am", "F#", "Bb7" -> note MIDI dell'accordo a partire da un'ottava
function chord(name, octave) {
  const m = /^([A-G])([#b]?)(m?)(7?)$/.exec(name);
  const root = (octave + 1) * 12 + NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  const tones = m[3] ? [0, 3, 7] : [0, 4, 7];
  if (m[4]) tones.push(m[3] ? 10 : 10);
  return tones.map((t) => root + t);
}

function setup(c) {
  ctx = c;
  out = ctx.createGain();
  out.gain.value = muted ? 0 : 0.7;
  out.connect(ctx.destination);
  // riverbero: risposta all'impulso fatta di rumore che si spegne
  const len = Math.floor(ctx.sampleRate * 2.2);
  const ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
  }
  const conv = ctx.createConvolver();
  conv.buffer = ir;
  verb = ctx.createGain(); verb.gain.value = 0.32;
  verb.connect(conv).connect(out);
  // delay a 3/16
  const dl = ctx.createDelay(1.5);
  const fb = ctx.createGain(); fb.gain.value = 0.32;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2500;
  echo = ctx.createGain(); echo.gain.value = 0.22;
  echo.connect(dl); dl.connect(lp).connect(fb).connect(dl); lp.connect(out);
  echo.delay = dl;
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const nd = noiseBuf.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
}

// ---------- strumenti ----------
function env(g, t, a, peak, dur, rel) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a);
  g.gain.setTargetAtTime(peak * 0.6, t + a, dur * 0.4);
  g.gain.setTargetAtTime(0.0001, t + dur, rel);
}

function voice(bus, t, f, dur, { types = ['square'], detune = [0], gain = 0.1, a = 0.006, rel = 0.08, cutoff = 3000, q = 1, sendVerb = 0, sendEcho = 0, vib = 0 }) {
  const g = ctx.createGain();
  const filt = ctx.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = cutoff; filt.Q.value = q;
  filt.connect(g).connect(bus);
  if (sendVerb) { const s = ctx.createGain(); s.gain.value = sendVerb; g.connect(s).connect(verb); }
  if (sendEcho) { const s = ctx.createGain(); s.gain.value = sendEcho; g.connect(s).connect(echo); }
  env(g, t, a, gain, dur, rel);
  let lfo = null;
  if (vib) { lfo = ctx.createOscillator(); lfo.frequency.value = 5.5; const lg = ctx.createGain(); lg.gain.value = f * vib; lfo.connect(lg); lfo.start(t + 0.12); lfo.stop(t + dur + rel * 5); lfo.out = lg; }
  types.forEach((type, i) => {
    const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = detune[i] || 0;
    if (lfo) lfo.out.connect(o.frequency);
    o.connect(filt); o.start(t); o.stop(t + dur + rel * 6);
  });
}

const INSTR = {
  lead: (bus, t, f, d) => voice(bus, t, f, d, { types: ['square', 'triangle'], detune: [0, 7], gain: 0.07, cutoff: 3200, sendVerb: 0.25, sendEcho: 0.25, vib: 0.006 }),
  leadSoft: (bus, t, f, d) => voice(bus, t, f, d, { types: ['triangle', 'sine'], detune: [0, 4], gain: 0.11, cutoff: 2400, sendVerb: 0.3, sendEcho: 0.3, vib: 0.005 }),
  saw: (bus, t, f, d) => voice(bus, t, f, d, { types: ['sawtooth', 'sawtooth'], detune: [-8, 8], gain: 0.06, cutoff: 2600, q: 3, sendVerb: 0.2, sendEcho: 0.15, vib: 0.004 }),
  pluck: (bus, t, f, d) => voice(bus, t, f, Math.min(d, 0.12), { types: ['triangle'], gain: 0.07, rel: 0.12, cutoff: 2200, sendVerb: 0.2 }),
  marimba: (bus, t, f, d) => {
    voice(bus, t, f, 0.05, { types: ['sine'], gain: 0.16, a: 0.002, rel: 0.18, cutoff: 5000, sendVerb: 0.25, sendEcho: 0.12 });
    voice(bus, t, f * 4, 0.02, { types: ['sine'], gain: 0.03, a: 0.001, rel: 0.05, cutoff: 8000 });
  },
  bell: (bus, t, f, d) => {
    voice(bus, t, f, 0.1, { types: ['sine'], gain: 0.1, a: 0.002, rel: 0.9, cutoff: 6000, sendVerb: 0.6, sendEcho: 0.35 });
    voice(bus, t, f * 2.76, 0.05, { types: ['sine'], gain: 0.03, a: 0.002, rel: 0.4, cutoff: 9000, sendVerb: 0.5 });
  },
  bass: (bus, t, f, d) => voice(bus, t, f, d * 0.9, { types: ['triangle', 'sawtooth'], detune: [0, 0], gain: 0.1, cutoff: 650, q: 2, rel: 0.05 }),
  bassDrive: (bus, t, f, d) => voice(bus, t, f, d * 0.8, { types: ['sawtooth', 'square'], detune: [0, -5], gain: 0.09, cutoff: 900, q: 6, rel: 0.04 }),
  pad: (bus, t, f, d) => voice(bus, t, f, d, { types: ['sawtooth', 'sawtooth', 'triangle'], detune: [-10, 10, 0], gain: 0.025, a: 0.35, rel: 0.6, cutoff: 1100, sendVerb: 0.5 }),
  padDark: (bus, t, f, d) => voice(bus, t, f, d, { types: ['sawtooth', 'triangle'], detune: [-6, 6], gain: 0.03, a: 0.9, rel: 1.4, cutoff: 600, sendVerb: 0.7 }),
};

function noise(bus, t, dur, { type = 'highpass', f = 7000, q = 1, gain = 0.1 }) {
  const s = ctx.createBufferSource(); s.buffer = noiseBuf;
  const filt = ctx.createBiquadFilter(); filt.type = type; filt.frequency.value = f; filt.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(filt).connect(g).connect(bus);
  s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
}

function drop(bus, t, from, to, dur, gain, type = 'sine') {
  const o = ctx.createOscillator(); o.type = type;
  const g = ctx.createGain();
  o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.05);
  o.connect(g).connect(bus); o.start(t); o.stop(t + dur + 0.1);
}

const DRUM = {
  k: (bus, t) => drop(bus, t, 150, 42, 0.14, 0.5),
  K: (bus, t) => drop(bus, t, 90, 40, 0.3, 0.22),               // battito profondo (grotta)
  s: (bus, t) => { noise(bus, t, 0.14, { type: 'bandpass', f: 1800, q: 0.8, gain: 0.22 }); drop(bus, t, 220, 160, 0.06, 0.12, 'triangle'); },
  h: (bus, t) => noise(bus, t, 0.035, { f: 8000, gain: 0.05 }),
  H: (bus, t) => noise(bus, t, 0.12, { f: 7000, gain: 0.06 }),     // charleston aperto
  m: (bus, t) => noise(bus, t, 0.05, { type: 'bandpass', f: 6000, q: 2, gain: 0.04 }), // maracas
  b: (bus, t) => drop(bus, t, 420, 300, 0.09, 0.13),             // bongo alto
  B: (bus, t) => drop(bus, t, 280, 200, 0.12, 0.14),              // bongo basso
  c: (bus, t) => noise(bus, t, 0.9, { f: 5000, gain: 0.07 }),       // piatto
};

// ---------- brani ----------
// Melodia: "NOTA:sedicesimi", "-:n" è una pausa. Ogni battuta = 16 sedicesimi.
function parseMelody(str) {
  const ev = {};
  let step = 0;
  for (const tok of str.trim().split(/\s+/)) {
    const [n, l] = tok.split(':');
    const len = Number(l);
    if (n !== '-') ev[step] = { f: freq(n), len };
    step += len;
  }
  return { ev, steps: step };
}

const BASS_STYLE = {
  pop: [[0, 0, 3], [6, 12, 2], [8, 7, 3], [14, 0, 2]],
  half: [[0, 0, 8], [8, 0, 8]],
  walk: [[0, 0, 4], [4, 7, 4], [8, 12, 4], [12, 7, 4]],
  drive: [[0, 0, 2], [2, 12, 2], [4, 0, 2], [6, 12, 2], [8, 0, 2], [10, 12, 2], [12, 7, 2], [14, 12, 2]],
  bounce: [[0, 0, 3], [3, 0, 1], [6, 7, 2], [8, 12, 3], [11, 7, 1], [14, 4, 2]],
};

const SONGS = {
  title: {
    bpm: 112, lead: 'lead', bass: 'pop', bassInstr: 'bass', pad: 'pad', arp: 'pluck', arpEvery: 2,
    chords: ['C', 'G', 'Am', 'F', 'C', 'G', 'F', 'G'],
    melody: `E5:2 G5:2 C6:4 B5:2 G5:2 E5:4  D5:2 G5:2 B5:4 A5:2 G5:2 D5:4  C5:2 E5:2 A5:4 G5:2 E5:2 C5:4  F5:4 A5:4 G5:6 -:2
             E5:2 G5:2 C6:4 D6:2 C6:2 G5:4  B5:2 D6:2 G6:4 F6:2 D6:2 B5:4  A5:2 C6:2 F6:4 E6:2 C6:2 A5:4  G5:4 B5:4 D6:4 -:4`,
    drums: { k: 'x.......x.x.....', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.' },
  },
  cave: {
    bpm: 76, lead: 'bell', bass: 'half', bassInstr: 'bass', bassOct: 1, pad: 'padDark', arp: 'pluck', arpEvery: 4, arpOct: 3,
    chords: ['Am', 'Am', 'F', 'F', 'Dm', 'Dm', 'E', 'E'],
    melody: `A5:6 E5:2 -:8  C6:4 B5:4 -:8  A5:6 F5:2 -:8  C6:4 E6:4 -:8  D6:6 A5:2 -:8  F6:4 E6:4 -:8  E6:6 B5:2 -:8  G#5:8 -:8`,
    drums: { K: 'x..x............' },
  },
  forest: {
    bpm: 120, lead: 'marimba', bass: 'bounce', bassInstr: 'bass', pad: 'pad', arp: null,
    chords: ['F', 'Bb', 'C', 'F', 'Dm', 'Bb', 'C', 'C'],
    melody: `F5:2 A5:2 C6:2 A5:2 F5:2 G5:2 A5:4  Bb5:2 D6:2 F6:2 D6:2 Bb5:2 C6:2 D6:4  C6:2 E6:2 G6:2 E6:2 C6:2 D6:2 E6:4  F6:4 C6:4 A5:8
             D6:2 F6:2 A6:2 F6:2 D6:2 E6:2 F6:4  D6:2 Bb5:2 F5:2 Bb5:2 D6:4 C6:4  C6:2 D6:2 E6:2 G6:2 F6:2 E6:2 D6:4  E6:4 G6:4 C6:8`,
    drums: { k: 'x.......x.......', b: '...x..x.....x...', B: 'x.....x...x..x..', m: 'xxxxxxxxxxxxxxxx' },
  },
  kart: {
    bpm: 148, lead: 'saw', bass: 'drive', bassInstr: 'bassDrive', pad: 'pad', arp: 'pluck', arpEvery: 1,
    chords: ['Em', 'C', 'D', 'Em', 'C', 'D', 'B', 'B'],
    melody: `E5:2 E5:2 G5:2 B5:2 E6:4 D6:2 B5:2  C6:2 B5:2 G5:2 E5:2 G5:4 A5:4  F#5:2 A5:2 D6:2 A5:2 F#6:4 E6:2 D6:2  E6:6 B5:2 G5:4 E5:4
             C6:2 C6:2 E6:2 G6:2 E6:4 C6:4  D6:2 D6:2 F#6:2 A6:2 F#6:4 D6:4  D#6:2 F#6:2 B6:4 A6:2 F#6:2 D#6:4  B5:4 D#6:4 F#6:4 -:4`,
    drums: { k: 'x...x...x...x...', s: '....x.......x...', h: 'xxxxxxxxxxxxxxxx', H: '..x...x...x...x.' },
    crash: true,
  },
  sprint: {
    bpm: 168, lead: 'lead', bass: 'drive', bassInstr: 'bassDrive', pad: 'pad', arp: 'pluck', arpEvery: 2,
    chords: ['D', 'A', 'Bm', 'G', 'D', 'A', 'G', 'A'],
    melody: `D6:1 F#6:1 A6:2 F#6:2 D6:2 A5:2 D6:2 F#6:4  C#6:2 E6:2 A6:4 G#6:2 E6:2 C#6:4  B5:2 D6:2 F#6:2 B6:4 A6:2 F#6:4  G6:4 F#6:2 E6:2 D6:4 B5:4
             A5:2 D6:2 F#6:2 A6:2 D7:4 A6:4  E6:2 C#6:2 A5:2 C#6:2 E6:4 A6:4  B6:2 A6:2 G6:2 F#6:2 E6:2 D6:2 B5:4  C#6:4 E6:4 A6:4 -:4`,
    drums: { k: 'x.....x...x.....', s: '....x.......x..x', h: 'x.x.x.x.x.x.x.x.' },
    crash: true,
  },
  stormo: {
    bpm: 118, lead: 'lead', bass: 'walk', bassInstr: 'bassDrive', pad: 'padDark', arp: 'pluck', arpEvery: 2,
    chords: ['Gm', 'Gm', 'Eb', 'D', 'Gm', 'Gm', 'Eb', 'D'],
    melody: `G5:2 -:2 D5:2 -:2 G5:2 A5:2 Bb5:4  A5:2 G5:2 F5:2 D5:2 G5:8  Eb5:2 G5:2 Bb5:4 C6:2 Bb5:2 G5:4  F#5:2 A5:2 D6:4 C6:2 A5:2 F#5:4
             D6:2 -:2 Bb5:2 -:2 G5:2 Bb5:2 D6:4  C6:2 Bb5:2 A5:2 G5:2 D6:8  Eb6:2 D6:2 C6:2 Bb5:2 G5:4 Bb5:4  A5:4 F#5:4 D5:4 -:4`,
    drums: { k: 'x...x...x...x...', s: '....x.......x...', h: '..x...x...x...x.' },
  },
  tempio: {
    bpm: 100, lead: 'leadSoft', bass: 'half', bassInstr: 'bass', pad: 'pad', arp: 'pluck', arpEvery: 2,
    chords: ['Dm', 'Dm', 'A', 'A', 'Bb', 'Bb', 'A', 'A'],
    melody: `D5:2 E5:2 F5:2 G5:2 A5:4 F5:4  A5:2 Bb5:2 A5:2 G5:2 F5:2 E5:2 D5:4  C#5:2 E5:2 A5:4 G5:2 F5:2 E5:4  F5:2 E5:2 D5:2 C#5:2 E5:8
             D6:2 C6:2 Bb5:2 A5:2 Bb5:4 D6:4  F6:2 E6:2 D6:2 C6:2 D6:8  E6:2 F6:2 E6:2 D6:2 C#6:4 Bb5:4  A5:4 C#6:4 E6:4 -:4`,
    drums: { B: 'x.....x...x.....', b: '...x..x..x...xx.', m: 'x.x.x.x.x.x.x.x.' },
  },
  labirinto: {
    bpm: 138, lead: 'saw', bass: 'drive', bassInstr: 'bassDrive', pad: 'pad', arp: null,
    chords: ['Em', 'C', 'G', 'D', 'Em', 'C', 'D', 'B'],
    melody: `E5:2 G5:2 B5:2 E6:2 D6:2 B5:2 G5:4  E5:2 G5:2 C6:4 B5:2 G5:2 E5:4  D5:2 G5:2 B5:2 D6:2 C6:2 B5:2 G5:4  F#5:2 A5:2 D6:4 C6:2 A5:2 F#5:4
             B5:2 B5:2 E6:2 G6:2 F#6:2 E6:2 B5:4  C6:2 E6:2 G6:4 E6:2 C6:2 G5:4  D6:2 F#6:2 A6:4 F#6:2 D6:2 A5:4  D#6:4 F#6:4 B6:4 -:4`,
    drums: { k: 'x.....x.x.......', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.' },
    crash: true,
  },
  win: {
    bpm: 126, lead: 'lead', bass: 'walk', bassInstr: 'bass', pad: 'pad', arp: 'pluck', arpEvery: 2,
    chords: ['C', 'F', 'G', 'C'],
    melody: `C5:2 E5:2 G5:2 C6:6 G5:4  A5:2 C6:2 F6:4 E6:2 C6:2 A5:4  B5:2 D6:2 G6:4 F6:2 D6:2 B5:4  C6:4 E6:4 G6:4 C7:4`,
    drums: { k: 'x...x...x...x...', s: '....x.......x.x.', h: 'x.x.x.x.x.x.x.x.' },
    crash: true,
  },
};
for (const s of Object.values(SONGS)) {
  s.mel = parseMelody(s.melody);
  s.bars = s.chords.length;
}

// ---------- lettore ----------
let muted = false;
try { muted = localStorage.getItem('rl-musica') === 'off'; } catch (e) { /* niente memoria */ }

const player = { song: null, name: null, bus: null, step: 0, next: 0, timer: null, tempo: 1, want: null };

function schedule(song, step, t, bus) {
  const spb = 60 / (song.bpm * player.tempo) / 4;
  const bar = Math.floor(step / 16) % song.bars;
  const s16 = step % 16;
  const ch = song.chords[bar];
  // melodia
  const m = song.mel.ev[step % song.mel.steps];
  if (m) INSTR[song.lead](bus, t, m.f, m.len * spb);
  // basso
  for (const [at, semi, len] of BASS_STYLE[song.bass]) {
    if (at === s16) INSTR[song.bassInstr](bus, t, midiFreq(chord(ch, song.bassOct ?? 2)[0] + semi), len * spb);
  }
  // accordo tenuto
  if (s16 === 0 && song.pad) for (const n of chord(ch, 4)) INSTR[song.pad](bus, t, midiFreq(n), 16 * spb);
  // arpeggio
  if (song.arp && s16 % song.arpEvery === 0) {
    const notes = chord(ch, song.arpOct ?? 4).concat(chord(ch, (song.arpOct ?? 4) + 1)[0]);
    INSTR[song.arp](bus, t, midiFreq(notes[(s16 / song.arpEvery) % notes.length]), song.arpEvery * spb);
  }
  // batteria
  for (const [k, pat] of Object.entries(song.drums || {})) if (pat[s16] === 'x') DRUM[k](bus, t);
  if (song.crash && s16 === 0 && bar === 0) DRUM.c(bus, t);
  // nella grotta, ogni tanto una goccia di cristallo
  if (song === SONGS.cave && s16 % 4 === 2 && Math.random() < 0.12) INSTR.bell(bus, t, midiFreq(81 + [0, 3, 7, 12, 15][Math.floor(Math.random() * 5)]), 0.1);
}

function tick() {
  const song = player.song;
  if (!song) return;
  while (player.next < ctx.currentTime + 0.15) {
    schedule(song, player.step, player.next, player.bus);
    player.next += 60 / (song.bpm * player.tempo) / 4;
    player.step = (player.step + 1) % (song.bars * 16);
  }
}

function start(name) {
  if (!ctx || !SONGS[name]) return;
  const old = player.bus;
  if (old) {
    old.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.2);
    setTimeout(() => old.disconnect(), 1500);
  }
  const bus = ctx.createGain();
  bus.gain.setValueAtTime(0.0001, ctx.currentTime);
  bus.gain.setTargetAtTime(1, ctx.currentTime + 0.05, 0.15);
  bus.connect(out);
  player.bus = bus;
  player.song = SONGS[name];
  player.name = name;
  player.step = 0;
  player.tempo = 1;
  player.next = ctx.currentTime + 0.12;
  if (echo) echo.delay.delayTime.value = (60 / player.song.bpm / 4) * 3;
  if (!player.timer) player.timer = setInterval(tick, 25);
}

onAudioUnlock((c) => { setup(c); if (player.want) start(player.want); });

export const music = {
  play(name) {
    if (player.want === name && player.name === name) return;
    player.want = name;
    if (ctx) start(name);
  },
  stop() {
    player.want = null;
    if (!ctx || !player.bus) return;
    player.bus.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.15);
    player.song = null;
    player.name = null;
  },
  setTempo(x) { player.tempo = x; },
  get muted() { return muted; },
  toggleMute() {
    muted = !muted;
    try { localStorage.setItem('rl-musica', muted ? 'off' : 'on'); } catch (e) { /* niente memoria */ }
    if (out) out.gain.setTargetAtTime(muted ? 0 : 0.7, ctx.currentTime, 0.05);
    return muted;
  },
};
