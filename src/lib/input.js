// Ingressi "extra" condivisi da tutti i giochi:
// - controller (PlayStation o compatibili) tramite la Gamepad API del browser
// - inclinazione del telefono (accelerometro/giroscopio) per sterzare e muoversi

let tiltOn = false;
try { tiltOn = localStorage.getItem('rl-tilt') === 'on'; } catch (e) { /* niente memoria */ }
let tiltX = 0;      // -1 (sinistra) .. 1 (destra)
let tiltY = 0;      // -1 (avanti) .. 1 (indietro)
let listening = false;
let zeroY = null;   // inclinazione avanti/indietro "di riposo", presa alla prima lettura

function onOrient(e) {
  const angle = (screen.orientation && screen.orientation.angle) ?? window.orientation ?? 0;
  let x, y;
  if (angle === 90) { x = e.beta; y = -e.gamma; }
  else if (angle === -90 || angle === 270) { x = -e.beta; y = e.gamma; }
  else { x = e.gamma; y = e.beta; }
  if (x == null || y == null) return;
  if (zeroY === null) zeroY = y;
  const dz = (v) => (Math.abs(v) < 0.12 ? 0 : Math.sign(v) * (Math.abs(v) - 0.12) / 0.88);
  tiltX = dz(Math.max(-1, Math.min(1, x / 22)));
  tiltY = dz(Math.max(-1, Math.min(1, (y - zeroY) / 20)));
}

function listen() {
  if (listening) return;
  listening = true;
  window.addEventListener('deviceorientation', onOrient);
}

export const tilt = {
  get on() { return tiltOn; },
  get x() { return tiltOn ? tiltX : 0; },
  get y() { return tiltOn ? tiltY : 0; },
  // va chiamata da un tocco: su iPhone/iPad serve il permesso dell'utente
  async toggle() {
    if (!tiltOn) {
      const DOE = window.DeviceOrientationEvent;
      if (!DOE) return false;
      if (typeof DOE.requestPermission === 'function') {
        try { if ((await DOE.requestPermission()) !== 'granted') return false; } catch (e) { return false; }
      }
      listen();
      zeroY = null;
      tiltOn = true;
    } else {
      tiltOn = false;
    }
    try { localStorage.setItem('rl-tilt', tiltOn ? 'on' : 'off'); } catch (e) { /* niente memoria */ }
    return tiltOn;
  },
  recenter() { zeroY = null; },
};
// se era già attiva (Android non chiede permesso), riprende ad ascoltare
if (tiltOn && window.DeviceOrientationEvent && typeof window.DeviceOrientationEvent.requestPermission !== 'function') listen();
else if (tiltOn) tiltOn = false; // su iPhone il permesso va richiesto di nuovo con un tocco

// Controller: legge il primo joypad collegato.
// Pulsanti nella disposizione standard: 0 ✕, 1 ○, 2 □, 3 △, 9 OPTIONS, 12-15 croce.
export function readPad() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  for (const p of pads) {
    if (!p || !p.connected) continue;
    const b = (i) => !!(p.buttons[i] && p.buttons[i].pressed);
    const ax = p.axes[0] || 0, ay = p.axes[1] || 0;
    const dz = (v) => (Math.abs(v) < 0.25 ? 0 : v);
    return {
      x: b(14) ? -1 : b(15) ? 1 : dz(ax),
      y: b(12) ? -1 : b(13) ? 1 : dz(ay),
      action: b(0) || b(1) || b(2) || b(3) || b(5) || b(7),
      cross: b(0),
      start: b(9),
    };
  }
  return null;
}

// avviso a schermo quando si collega un controller
window.addEventListener('gamepadconnected', (e) => {
  const el = document.getElementById('avviso');
  if (!el) return;
  el.textContent = '🎮 Controller collegato!';
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 2500);
});
