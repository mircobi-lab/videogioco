// Risoluzione logica del gioco (16:9). Phaser la adatta a qualunque schermo.
export const W = 1280;
export const H = 720;

// I due esploratori. Chi scegli guida, l'altro ti segue.
// Riky salta più in alto, Leo corre più veloce.
export const HEROES = {
  riky: {
    name: 'RIKY', color: 0xff8c1a, css: '#ff8c1a',
    scale: 0.5, body: { w: 52, h: 150 },
    run: 320, jump: 900,
    stats: { salto: 3, velocita: 2 },
    motto: 'Salta altissimo!',
  },
  leo: {
    name: 'LEO', color: 0x14b8c9, css: '#14b8c9',
    scale: 0.5, body: { w: 48, h: 138 },
    run: 390, jump: 800,
    stats: { salto: 2, velocita: 3 },
    motto: 'Corre come il vento!',
  },
};

export const other = (key) => (key === 'riky' ? 'leo' : 'riky');
