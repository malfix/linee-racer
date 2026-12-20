# Linee Racer

*[Read in English](README.md)*

Gioco di guida nel browser: linee bianche vettoriali su nero, fisica realistica,
50 auto reali leggendarie e 23 circuiti reali.

**▶ Gioca: <https://malfix.github.io/linee-racer/>**

> Il gioco parla **italiano** e **inglese**: segue la lingua del browser, e
> ASSETTO → LINGUA (o `?lang=en`) la cambia. I testi italiani sono l'originale;
> l'inglese è applicato sopra da `src/i18n/`.

## Avvio

```bash
npm install
npm run dev         # apri l'URL che stampa (di solito http://localhost:5173)
npm test            # test della fisica e della logica di gioco
npm run build       # controllo dei tipi + build di produzione in dist/
npm run cars:data   # rimisura tutte le auto + giri IA → src/data/carData.json (qualche minuto)
npm run cars:viewer # esporta la galleria 3D delle auto → tools/car-viewer/
```

Serve Node 24 (come nella CI). Lo smoke test (`npm run smoke`, dopo
`npx vite preview --port 4173`) vuole il percorso di Chrome/Chromium in `CHROME`;
anche il budget di prestazioni (`npm run perf`, dopo una build): picchi di draw
call, triangoli e linee per frame a Monaco, Monza e in gara a Spa, CPU della
logica di gioco e peso del bundle, confrontati con `tools/perf-budget.json` (la
CI fallisce se si supera; `node tools/perf.mjs <url> --write` lo ricalcola quando
la crescita è voluta).

## Come si gioca

Mouse, tastiera o joypad (d-pad/stick, A conferma, B indietro). Dal titolo:

- **GAREGGIA**: **pista → auto → pilota → modalità**.
  - **Pista**: i 23 circuiti in ordine di calendario, più quelli tuoi. Ogni scheda
    mostra mappa, profilo altimetrico, lunghezza, dislivello, pendenze, larghezza,
    curve, rettilineo, un **mappamondo** con la posizione del circuito e cosa hai
    fatto lì (auto sbloccate, giro migliore e con quale auto, giri, km, tempo).
  - **Auto**: il garage, **dalla più lenta alla più veloce** (giro IA a Monaco +
    Monza). Gli sblocchi sono **per pista**: su ogni pista le 10 auto più lente sono
    libere, e ogni auto successiva si sblocca completando un giro valido *di quella
    pista* con l'auto precedente. Un giro a Monaco non sblocca nulla a Monza. Le
    auto bloccate si vedono, con cosa serve per aprirle.
  - **Pilota**: 10 piloti inventati, ognuno migliora UNA caratteristica dell'auto.
  - **Modalità**: prova libera, o gara da 3 o 5 giri contro 3 avversari IA. Qui ci
    sono anche i tuoi dati per pista + auto + pilota, l'esportazione del ghost e
    l'importazione di un rivale.
- **CLASSIFICHE**: tempi del pilota automatico di ogni auto su ciascuna delle 23 piste, per categoria.
- **ASSETTO** dell'ultima auto: gomme, differenziale, ripartizione frenata, molle,
  bilanciamento, TC, ABS, sterzo assistito, curva stick, camera, stile del rilievo.
- **EDITOR PISTE**: disegna una pista. **PISTA DA FOTO**: fotografa una pista
  disegnata su un foglio, trascina gli angoli del foglio e il giro viene riconosciuto.
- **COMANDI**: tasti e joypad.

In gara: **Esc / Start** = pausa (riprendi, ricomincia, cambia pista, menu).

### Piloti

Dieci piloti inventati (anagrammi scherzosi di campioni famosi). Ognuno ha due
tratti di carattere (per ora descrittivi) e migliora UNA caratteristica dell'auto:
grip, potenza, trazione, velocità di punta, grip in frenata, gomme, carico
aerodinamico, fuoristrada, leggerezza, ripresa. I bonus valgono tutti circa lo 0,6%
del tempo sul giro in media, e ognuno rende di più su un tipo di pista diverso
(`tests/drivers.test.ts` lo verifica). Anche gli avversari IA hanno un pilota.
Record, ghost e rivali sono salvati per pista, auto **e** pilota.

## Comandi

| Tasto | Joypad | Azione |
|---|---|---|
| ↑ / W | RT | gas |
| ↓ / S | LT | freno (tenuto da fermo → retromarcia) |
| ← → / A D | stick sx | sterzo |
| Spazio | A | freno a mano |
| Esc | Start | pausa |
| R | Back | rimetti in pista |
| F | X | ghost on/off |
| N | | pista successiva |
| C | Y | cambia camera |
| T | | telemetria |
| B | | glow on/off |
| G | | gomme: strada / sportiva / semi-slick |
| L | | differenziale: aperto / autobloccante / bloccato |
| K | | curva stick: 1.0 lineare … 2.2 (default 1.8) |
| 1 / 2 / 3 | | TC / ABS / sterzo assistito |

Il volante il browser lo vede come joypad: lo sterzo di solito funziona (asse 0),
i pedali variano per marca. Niente force feedback nel browser.

### Parametri URL

- `?pista=monaco&auto=ferrari-f40&pilota=nauda` — parti direttamente in pista (il menu usa questi); `&gara=3` per una gara
- `&meteo=pioggia` pista bagnata, `&ora=notte` notte (scavalcano la scelta in ASSETTO); `&touch` forza i comandi a schermo
- `?schermata=auto|piloti|piste|assetto|comandi` — apri una schermata del menu (debug)
- `?demo` — l'auto guida da sola (autopilota)
- `?quota=verde|nero|sagoma|griglia|curve|colori|xray|combo` — stile del rilievo (vedi [docs/RILIEVO.md](docs/RILIEVO.md))
- `?cam=1` preset camera · `?tele` telemetria · `?s=1500` parti a 1500 m dal via ·
  `?mappa` vista dall'alto · `?pausa` · `?ghostprova` (debug)

## Grafica

Tutto è nero pieno (asfalto, terreno, muri, edifici) e si vede solo tramite le
linee bianche, con rimozione delle linee nascoste. Le colline nascondono la pista:
per questo il suolo è verde scuro con una griglia tenue ogni 20 m, e i tratti di
pista dietro una collina sono tratteggiati («raggi X»). Gli altri stili sono in
ASSETTO → RILIEVO, con la galleria in [docs/RILIEVO.md](docs/RILIEVO.md).
Prima delle curve importanti (almeno 60°) ci sono i cartelli a 200 e 100 m.

## Auto

50 auto reali leggendarie in 6 categorie (Formula e competizioni, hypercar,
sportive, muscle car, rally, classiche). Ognuna ha una scheda tecnica dai dati
pubblicati (`src/realCars/data.ts`) che `src/realCars/spec.ts` traduce in parametri
fisici; niente è ritoccato per il gameplay: prestazioni, punteggi e tempi escono
dalla simulazione. Dettagli, punteggi e tutti i numeri: [docs/AUTO.md](docs/AUTO.md).

### Suono dei motori

Niente campioni audio: ogni motore è sintetizzato (Web Audio), e il suono **si
ricava da cosa è il motore**, non da regolazioni a orecchio. Un'auto dichiara solo
la scheda `engine`; `src/engineSound.ts` ne ricava il resto, insieme a minimo,
limitatore e curva di coppia della fisica.

- **`cylinders` + `layout`** (`'linea'`, `'V'`, `'boxer'`; `crossplane: true` per un
  V8 americano) decidono il ritmo: uno scoppio per cilindro ogni due giri, quindi la
  nota è `giri × cilindri / 120` Hz. Scoppi regolari (in linea, V piatti, V12) =
  suono pulito; scarichi irregolari (V8 a croce, boxer) = il borbottio.
- **`aspiration`**: `'turbo'` aggiunge il fischio e il soffio della valvola in
  rilascio. Il turbo entra dove la curva di coppia arriva al 95% del massimo.
- **`displacement`** (litri): più cilindrata = risonanza dello scarico più grave.
- **`exhaust`** (0–1): quanto è libero lo scarico: ~0,2 stradale tranquilla, ~0,6
  sportiva, ~0,8–1 corsa o rally. Da **0,5** in su scoppietta in rilascio agli alti giri.

Limitatore e irregolarità al minimo vengono dalla fisica e dalla scheda.

### Ghost

Il giro migliore viene registrato (20 Hz) e rigiocato come auto tratteggiata e
trasparente, salvato nel browser per pista, auto e pilota. L'HUD mostra il
**delta** rispetto al ghost nello stesso punto del giro. Un reset (R) durante il
giro lo invalida.

## Piste

Sono i 23 circuiti reali del calendario di Formula 1 2026 (manca Madrid: in
OpenStreetMap il tracciato non si chiude ancora), più quelli che disegni o
fotografi. Monaco e Monza hanno uno scenario fatto a mano (porto, casinò,
galleria, la vecchia sopraelevata di Monza); le altre hanno uno scenario
generato dal tracciato: box, tribune alle curve principali, palazzi sui circuiti
cittadini, riflettori nelle gare in notturna, alberi altrove.

| GP | Pista | Lunghezza | Dislivello | Larghezza | Note |
|---|---|---|---|---|---|
| 1 | Albert Park (`albert-park`) | 5308 m (5278) | ~6 m | 13 m | muri; due tratti ricuciti lungo le strade del parco |
| 2 | Shanghai (`shanghai`) | 5459 m (5451) | ~6 m | 15 m | |
| 3 | Suzuka (`suzuka`) | 5807 m (5807) | ~45 m | 12 m | il ponte del “otto”: il tratto sopra passa a 7 m |
| 4 | Sakhir (`bahrain`) | 5420 m (5412) | ~17 m | 15 m | |
| 5 | Jeddah (`jeddah`) | 6189 m (6174) | ~3 m | 12 m | muri |
| 6 | Miami (`miami`) | 5410 m (5412) | ~8 m | 13 m | muri |
| 7 | Montréal (`montreal`) | 4362 m (4361) | ~9 m | 12 m | muri |
| 8 | Monaco (`monaco`) | 3,3 km | ~41 m | 8–13,5 m | muri, galleria, porto, casinò, piscina |
| 9 | Barcellona (`barcellona`) | 4661 m (4657) | ~31 m | 13 m | |
| 10 | Spielberg (`spielberg`) | 4317 m (4318) | ~64 m | 13 m | un tratto ricucito lungo le strade |
| 11 | Silverstone (`silverstone`) | 5881 m (5891) | ~11 m | 15 m | |
| 12 | Spa (`spa`) | 6995 m (7004) | ~94 m | 12 m | |
| 13 | Hungaroring (`hungaroring`) | 4367 m (4381) | ~32 m | 12 m | |
| 14 | Zandvoort (`zandvoort`) | 4253 m (4259) | ~4 m | 11 m | |
| 15 | Monza (`monza`) | 5,75 km | ~16 m | 12 m | vecchia sopraelevata, tribune, parco |
| 17 | Baku (`baku`) | 5969 m (6003) | ~32 m | 12 m | muri |
| 18 | Singapore (`singapore`) | 4967 m (4940) | ~12 m | 11 m | muri; alcuni tratti ricuciti lungo le strade |
| 19 | Austin (`austin`) | 5502 m (5513) | ~18 m | 15 m | |
| 20 | Città del Messico (`messico`) | 4312 m (4304) | ~4 m | 13 m | |
| 21 | Interlagos (`interlagos`) | 4308 m (4309) | ~43 m | 12 m | |
| 22 | Las Vegas (`las-vegas`) | 6210 m (6201) | ~21 m | 13 m | muri |
| 23 | Lusail (`lusail`) | 5426 m (5419) | ~4 m | 12 m | |
| 24 | Yas Marina (`yas-marina`) | 5297 m (5281) | ~10 m | 13 m | |

Lunghezza del tracciato generato (tra parentesi quella ufficiale). Il dislivello è
stimato dal modello del terreno (90 m), quindi è approssimato; la larghezza è una
stima, uguale per tutto il giro (a Monaco è misurata dai marciapiedi mappati).
L'altimetria di Monaco usa quote note (traguardo 7 m → Casinò 44 m → piscina 3 m),
perché in città il modello del terreno non è affidabile.

I circuiti sono generati da OpenStreetMap con `tools/build_circuit.py`, a partire
dall'elenco in `tools/circuits.json`:

1. scarica la relazione OSM `type=circuit` (o le strade `highway=raceway` attorno a un punto);
2. ripara la rete: unisce le estremità vicine, ricuce i buchi lungo le strade OSM o
   con brevi tratti dritti;
3. cerca il giro: percorre la rete senza inversioni e tiene il giro chiuso più vicino
   alla lunghezza ufficiale (entro l'8%);
4. senso di gara dai sensi unici e dal verso noto della curva 1; partenza dal nodo di
   start OSM, altrimenti a metà del rettilineo dei box;
5. ricampiona ogni 8 m, smussa, aggiunge le quote (Copernicus GLO-90 via Open-Meteo)
   e scrive `src/track/circuits/<chiave>.ts`.

Esegui `python3 tools/build_circuit.py <chiave> <cartella-cache>` (o `all`), poi
`npx vitest run tests/circuits.test.ts`: controlla lunghezza, curve e dislivello e
fa fare all'autopilota un giro completo.

## Fisica

- 4 ruote indipendenti: rotazione propria, carico, slip ratio e slip angle.
- Gomme: Magic Formula di Pacejka con slip combinato, 3 mescole, temperatura.
- Sospensioni: molla + ammortizzatore per ruota, barre antirollio, cassa con altezza,
  beccheggio e rollio dinamici; i carichi vengono dalle molle (affondamento,
  accosciamento, rollio, creste, avvallamenti).
- Gravità lungo la pendenza; differenziale aperto / autobloccante / bloccato; inerzia del motore.
- TC e ABS veri sullo slip ratio della ruota; sterzo assistito che tiene le gomme
  anteriori al picco di slip; sterzo Ackermann.
- Muri (urto con poco rimbalzo + strisciata), erba, cordoli, aerodinamica con
  deportanza, resistenza al rotolamento.
- Timestep fisso 1000 Hz. La fisica non dipende da Three.js e si testa da sola.

## Struttura

```
src/
  physics/            gomme (Pacejka) e auto (ruote, sospensioni, motore, cambio, aiuti)
  sim.ts              auto + pista: quota del suolo, erba, muri
  track/              formato pista, Monaco, Monza, sopraelevata, circuiti F1, curve, coordinate
  ai/autopilot.ts     pilota automatico (demo, avversari, classifiche)
  realCars/           schede reali → parametri fisici, sagome laterali
  cars.ts garage.ts   catalogo auto, ordine del garage e sblocchi per pista
  drivers.ts          piloti: tratti e bonus sull'auto
  carStats.ts carScores.ts lapSim.ts   misure, punteggi 1–100, giro IA cronometrato
  data/               dati auto precalcolati, mappa del mondo per il mappamondo
  render/             stile vettoriale, auto, pista, terreno, scenari, camera
  menu/ editor/ photo/  menu, editor piste, pista da foto
tests/                realismo della fisica, auto, piste, piloti, dati del menu
tools/                script OSM → pista, generatori dei dati auto, smoke test, galleria 3D
docs/                 auto (AUTO.md) e stili del rilievo (RILIEVO.md)
```

## Roadmap

1. ✅ Scena vettoriale, camera inseguimento
2. ✅ Modello a bicicletta, Pacejka, carichi, aiuti
3. ✅ 4 ruote indipendenti + differenziale, TC/ABS su slip ratio
4. ✅ Sospensioni (molle/smorzatori/antirollio), dislivelli, Monaco
5. ✅ Ghost del giro migliore, larghezza variabile (Monaco misurata)
6. ✅ Avversari IA
7. ✅ Scelta del pilota (bonus bilanciati sull'auto)
8. ✅ Import pista da foto del foglio
9. ✅ Garage con sblocchi per pista, mappamondo
10. Tratti di carattere dei piloti in gara, mappatura volante

## Privacy

La versione pubblica conta le visite con [GoatCounter](https://www.goatcounter.com)
(`lineeracer.goatcounter.com`): niente cookie né dati personali, solo conteggi
aggregati delle pagine (menu, pista e modalità) e di pochi eventi (auto scelta,
primo giro valido, gara finita, editor e pista da foto aperti). In `localhost` non
viene contato nulla. Tutti i dati di gioco (record, ghost, assetto, sblocchi)
restano nel `localStorage` del tuo browser.

## Licenza e crediti

[PolyForm Noncommercial 1.0.0](LICENSE.md): puoi usare, copiare, modificare e
condividere il gioco per qualsiasi scopo **non commerciale** (uso personale,
studio, hobby, scuole, enti no-profit). L'uso commerciale richiede un accordo
separato con l'autore.

I dati di terze parti mantengono la loro licenza (dettagli in [LICENSE.md](LICENSE.md)):

- tracciati © contributori di [OpenStreetMap](https://www.openstreetmap.org/copyright), licenza ODbL;
- quote: Copernicus DEM GLO-90 (© DLR e.V. 2010-2014 e © Airbus Defence and Space
  GmbH 2014-2018, fornito nell'ambito di COPERNICUS da Unione Europea ed ESA),
  tramite l'API Elevation di [Open-Meteo](https://open-meteo.com), CC BY 4.0;
- mappa del mondo: [Natural Earth](https://www.naturalearthdata.com), pubblico dominio.

Linee Racer è un progetto amatoriale indipendente, non affiliato né approvato da
case automobilistiche, scuderie, circuiti, campionati o piloti. I nomi di auto e
circuiti sono marchi dei rispettivi proprietari, usati solo per identificare ciò
che il gioco simula. I piloti sono personaggi inventati con nomi parodistici.
