# Riky & Leo – L'antro segreto

Videogioco per bambini in HTML5, per cellulari e tablet (anche da computer).
Riky e Leo esplorano un antro buio e sbucano in una foresta tropicale piena di animali preistorici goffi.

**Gioca:** https://mircobi-lab.github.io/videogioco/

## Come si gioca
- All'inizio scegli chi guidare: **Riky** salta più in alto, **Leo** corre più veloce. L'altro ti segue.
- **◀ ▶** per camminare, **▲** per saltare (da tastiera: frecce o A/D, spazio o freccia su)
- Breve racconto d'apertura sull'immagine di Riky e Leo davanti all'antro (si può saltare)
- Livello 1, l'antro: si vede solo intorno alla torcia. Raccogli i cristalli e cerca la luce.
- Livello 2, la foresta: raccogli i frutti. Se tocchi un dinosauro ti spinge via (nessun danno);
  se gli salti in testa gli girano le stelline e rimbalzi in alto. Alla fine c'è un uovo da trovare.

Sul telefono va tenuto in orizzontale. Da Safari o Chrome si può aggiungere alla schermata Home
e si apre a tutto schermo come un'app.

## Com'è fatto
- [Phaser 4](https://github.com/phaserjs/phaser) (licenza MIT) con fisica Arcade, compilato con Vite
- Riky e Leo sono scontornati dall'immagine originale (`public/assets/`: figura per il gioco,
  figura grande per la scelta, ritratto per i dialoghi). Il resto (antro, foresta, dinosauri, frutti,
  effetti) è disegnato nel codice in `src/lib/textures.js` con luci e ombre morbide nello stesso stile
- Effetti sonori sintetizzati al volo con la Web Audio API (`src/lib/sfx.js`)
- Carattere [Fredoka](https://github.com/google/fonts/tree/main/ofl/fredoka), licenza SIL OFL (`public/fonts/OFL-Fredoka.txt`)

| Cartella | Contenuto |
|---|---|
| `src/scenes/` | Boot, Title (titolo), Select (scelta personaggio), Intro (racconto), Cave (antro), Forest (foresta), End (finale) |
| `src/lib/Level.js` | movimento, salto, compagno che segue, punteggio, dialoghi con ritratto |
| `src/lib/fx.js` | effetti: polvere, scintille, scritte BOING!, scossoni, foglie, lucciole, raggi di sole |
| `src/config.js` | caratteristiche di Riky e Leo (salto, velocità) |
| `src/lib/controls.js` | tastiera e pulsanti sullo schermo (più dita insieme) |

Scorciatoie per provare una scena: `?scena=Select`, `?scena=Intro`, `?scena=Cave`, `?scena=Forest`, `?scena=End`;
per scegliere l'eroe: `&eroe=riky` o `&eroe=leo`.
Per vedere i pulsanti touch anche da computer: `?touch`.

## Compilazione
Non serve compilare in locale: a ogni push su `main` GitHub Actions compila il gioco e
lo pubblica su GitHub Pages. Il pacchetto pronto (cartella `dist`) si scarica anche da
**Actions → ultimo run → Artifacts → riky-e-leo-web**.
