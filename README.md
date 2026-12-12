# Riky & Leo – L'antro segreto

Videogioco per bambini in HTML5, per cellulari e tablet (anche da computer).
Riky e Leo esplorano un antro buio e sbucano in una foresta tropicale piena di animali preistorici goffi.

**Gioca:** https://mircobi-lab.github.io/videogioco/

## Come si gioca
- **◀ ▶** per camminare, **▲** per saltare (da tastiera: frecce o A/D, spazio o freccia su)
- **⇄** scambia il personaggio: guidi Riky o Leo, l'altro ti segue (tastiera: X)
- Livello 1, l'antro: si vede solo intorno alla torcia. Raccogli i cristalli e cerca la luce.
- Livello 2, la foresta: raccogli i frutti. Se tocchi un dinosauro ti spinge via (nessun danno);
  se gli salti in testa gli girano le stelline e rimbalzi in alto. Alla fine c'è un uovo da trovare.

Sul telefono va tenuto in orizzontale. Da Safari o Chrome si può aggiungere alla schermata Home
e si apre a tutto schermo come un'app.

## Com'è fatto
- [Phaser 4](https://github.com/phaserjs/phaser) (licenza MIT) con fisica Arcade, compilato con Vite
- Riky e Leo vengono da `public/assets/riky.png` e `leo.png`; tutto il resto (antro, foresta,
  dinosauri, frutti) è disegnato nel codice in `src/lib/textures.js` come segnaposto, da sostituire
  con disegni veri tenendo gli stessi nomi
- Effetti sonori sintetizzati al volo con la Web Audio API (`src/lib/sfx.js`)
- Carattere [Fredoka](https://github.com/google/fonts/tree/main/ofl/fredoka), licenza SIL OFL (`public/fonts/OFL-Fredoka.txt`)

| Cartella | Contenuto |
|---|---|
| `src/scenes/` | Boot, Title (titolo), Cave (antro), Forest (foresta), End (finale) |
| `src/lib/Level.js` | movimento, salto, Leo che segue, scambio personaggi, punteggio, fumetti |
| `src/lib/controls.js` | tastiera e pulsanti sullo schermo (più dita insieme) |

Scorciatoie per provare una scena: `?scena=Cave`, `?scena=Forest`, `?scena=End`.
Per vedere i pulsanti touch anche da computer: `?touch`.

## Compilazione
Non serve compilare in locale: a ogni push su `main` GitHub Actions compila il gioco e
lo pubblica su GitHub Pages. Il pacchetto pronto (cartella `dist`) si scarica anche da
**Actions → ultimo run → Artifacts → riky-e-leo-web**.
