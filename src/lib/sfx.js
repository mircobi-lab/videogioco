// Effetti sonori sintetizzati con la Web Audio API: niente file da scaricare.
let ctx = null;
let master = null;

export function unlockAudio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.35;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
}

function tone({ type = 'sine', from, to = from, dur = 0.15, vol = 0.6, delay = 0 }) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.02);
}

export const sfx = {
  jump: () => tone({ type: 'square', from: 330, to: 660, dur: 0.14, vol: 0.18 }),
  collect: () => {
    tone({ from: 988, dur: 0.08, vol: 0.4 });
    tone({ from: 1319, dur: 0.18, vol: 0.4, delay: 0.07 });
  },
  boing: () => tone({ type: 'triangle', from: 520, to: 140, dur: 0.35, vol: 0.6 }),
  bump: () => tone({ type: 'sawtooth', from: 180, to: 90, dur: 0.2, vol: 0.25 }),
  swap: () => {
    tone({ type: 'triangle', from: 660, dur: 0.07, vol: 0.35 });
    tone({ type: 'triangle', from: 880, dur: 0.1, vol: 0.35, delay: 0.06 });
  },
  win: () => {
    [523, 659, 784, 1047].forEach((f, i) => tone({ type: 'triangle', from: f, dur: 0.25, vol: 0.4, delay: i * 0.12 }));
  },
  drip: () => tone({ from: 1400, to: 700, dur: 0.12, vol: 0.12 }),
};
