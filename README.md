# Riky & Leo – L'antro segreto

Videogioco per bambini in HTML5, per cellulari e tablet (anche da computer).
Riky e Leo esplorano un antro buio e sbucano in una foresta tropicale piena di animali preistorici goffi.

**Gioca:** https://mircobi-lab.github.io/videogioco/

## Modalità
Dopo il titolo si sceglie a cosa giocare, poi il personaggio (Riky salta di più, Leo è più veloce):
- **AVVENTURA**: l'antro buio e la foresta con i dinosauri goffi, fino all'uovo.
- **KART**: corsa di 3 giri contro il compagno e due dinosauri. Il gas è automatico: si sterza con ◀ ▶,
  ⚡ usa il turbo preso nelle scatole sorpresa, giù frena. Attenti al fango e all'erba fuori pista.
- **SPRINT**: corsa velocissima contro il tempo, con slancio, salto a palla, molle, rampe,
  acceleratori e giri della morte (servono la rincorsa). I cristalli si raccolgono al volo.

- **STORMO** (stile Space Invaders): lo stormo di pterodattili e dinosauri avanza; le bolle li fanno
  volare via. Cespugli per ripararsi, pterodattilo d'oro bonus, 3 ondate sempre più veloci.
- **TEMPIO** (stile Prince of Persia): palazzo su tre piani, ci si aggrappa ai bordi saltando vicino,
  punte, pavimenti che crollano, pedana che apre i cancelli per 7 secondi, chiave e porta, clessidra.
- **LABIRINTO** (stile Doom): prima persona con raycasting, labirinto sempre diverso, la chiave è nel
  vicolo cieco più lontano, la porta chiusa protegge l'uscita, le bolle fanno volare via i dinosauri.

## Comandi
- A schermo, in stile PlayStation: croce a sinistra, △ ○ ✕ □ a destra (qualunque tasto fa l'azione).
- Controller PlayStation o compatibile (Bluetooth o cavo): croce o levetta per muoversi, ✕ per l'azione.
- Inclinazione del telefono: si attiva dal menu con "INCLINA" (su iPhone chiede il permesso).
- Tastiera: frecce o WASD, spazio per saltare/sparare.

## Come si gioca (avventura)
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
- Musiche originali suonate dal vivo da un piccolo sequencer (`src/lib/music.js`): titolo, grotta,
  foresta, kart (accelera all'ultimo giro), sprint, finale. Il tasto ♪ in basso le spegne e riaccende
- Carattere [Fredoka](https://github.com/google/fonts/tree/main/ofl/fredoka), licenza SIL OFL (`public/fonts/OFL-Fredoka.txt`)

| Cartella | Contenuto |
|---|---|
| `src/scenes/` | Boot, Title (titolo), Menu (modalità), Select (scelta personaggio), Kart, Sprint, Stormo, Tempio, Labirinto, Intro (racconto), Cave (antro), Forest (foresta), End (finale) |
| `src/lib/Level.js` | movimento, salto, compagno che segue, punteggio, dialoghi con ritratto |
| `src/lib/fx.js` | effetti: polvere, scintille, scritte BOING!, scossoni, foglie, lucciole, raggi di sole |
| `src/config.js` | caratteristiche di Riky e Leo (salto, velocità) |
| `src/lib/controls.js` | comandi a schermo stile PlayStation, tastiera (più dita insieme) |
| `src/lib/input.js` | controller (Gamepad API) e inclinazione del telefono |

Scorciatoie per provare una scena: `?scena=Menu`, `?scena=Kart`, `?scena=Sprint`, `?scena=Select`, `?scena=Intro`, `?scena=Cave`, `?scena=Forest`, `?scena=End`;
per scegliere l'eroe: `&eroe=riky` o `&eroe=leo`.
Per vedere i pulsanti touch anche da computer: `?touch`.

## App Android
A ogni push su `main` GitHub Actions crea anche l'app Android (Android 8.0 o più recente) con
[Capacitor](https://capacitorjs.com) 9 e la pubblica nella Release **android**:
https://github.com/mircobi-lab/videogioco/releases/tag/android

Per installarla: dal telefono apri il link, scarica `RikyELeo.apk`, aprilo e consenti l'installazione
"da origini sconosciute" quando Android lo chiede. Le versioni nuove si installano sopra le vecchie.
L'app è sempre in orizzontale, a tutto schermo e tiene lo schermo acceso durante il gioco.

- `capacitor.config.json`: nome e identificativo dell'app (`it.mbstudio91.rikyeleo`)
- `assets/`: icona e schermata d'avvio da cui si generano tutte le misure
- `android-extra/`: attività a tutto schermo, script che adatta il progetto e chiave di firma di
  prova (`debug.keystore`, password `android`). Per pubblicare sul Play Store serve una chiave vera.

## Compilazione
Non serve compilare in locale: a ogni push su `main` GitHub Actions compila il gioco e
lo pubblica su GitHub Pages. Il pacchetto pronto (cartella `dist`) si scarica anche da
**Actions → ultimo run → Artifacts → riky-e-leo-web**.
