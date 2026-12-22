import Phaser from 'phaser';
import { Boot } from './scenes/Boot.js';
import { Title } from './scenes/Title.js';
import { Select } from './scenes/Select.js';
import { Intro } from './scenes/Intro.js';
import { Cave } from './scenes/Cave.js';
import { Forest } from './scenes/Forest.js';
import { End } from './scenes/End.js';
import { Kart } from './scenes/Kart.js';
import { Sprint } from './scenes/Sprint.js';
import { Menu } from './scenes/Menu.js';
import { Stormo } from './scenes/Stormo.js';
import { Tempio } from './scenes/Tempio.js';
import { Labirinto } from './scenes/Labirinto.js';
import { W, H } from './config.js';
import { music } from './lib/music.js';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: W,
  height: H,
  backgroundColor: '#0b1a0c',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  input: { activePointers: 4 },
  // tempo reale anche su tablet lenti: senza smoothStep il gioco non va al rallentatore
  fps: { smoothStep: false },
  physics: {
    default: 'arcade',
    arcade: { gravity: { x: 0, y: 1500 }, debug: false },
  },
  scene: [Boot, Title, Menu, Select, Intro, Cave, Forest, Kart, Sprint, Stormo, Tempio, Labirinto, End],
});

// pulsante per accendere e spegnere la musica (la scelta viene ricordata)
const btn = document.getElementById('musica');
if (btn) {
  btn.classList.toggle('off', music.muted);
  btn.addEventListener('pointerdown', (e) => { e.stopPropagation(); btn.classList.toggle('off', music.toggleMute()); });
}

// utile per i test dal browser
window.__game = game;
window.__music = music;
