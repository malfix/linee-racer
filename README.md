# Linee Racer

Gioco di guida nel browser: grafica vettoriale bianco su nero, fisica realistica.

## Avvio

```bash
npm install
npm run dev        # apri l'URL che stampa (di solito http://localhost:5173)
npm test           # test della fisica (0-100, frenata, sospensioni, giri IA)
npm run cars:data  # rimisura tutte le auto + giri IA → src/data/carData.json (qualche minuto)
npm run cars:viewer # esporta la galleria 3D delle auto → tools/car-viewer/
```

## Menu

Senza parametri si apre il menu (mouse, tastiera o joypad: d-pad/stick, A conferma, B indietro):

- **GAREGGIA** → scelta auto: 54 auto in 7 categorie (↑↓ categoria, ◀ ▶ auto), con
  dati simulati accanto a quelli dichiarati, gomme, cambio, aiuti di serie, i 5
  punteggi (accelerazione, velocità massima, maneggevolezza, frenata, aderenza) e il
  tempo del pilota automatico su ogni pista → scelta pilota → scelta pista (mappa dall'alto,
  profilo altimetrico, lunghezza, dislivello, pendenze, larghezza, curve, rettilineo,
  galleria + i tuoi dati: giro migliore, giri, km, minuti, velocità max, contatti muro).
- **Piloti**: 10 piloti inventati (nomi che ricordano i campioni, con le iniziali
  di nome e cognome scambiate). Ognuno ha due tratti di carattere e migliora UNA
  caratteristica dell'auto: grip, potenza, trazione, velocità di punta, grip in frenata,
  gomme, carico aerodinamico, fuoristrada, leggerezza, ripresa. I bonus sono tarati
  sullo stesso valore, circa 0,6% del tempo sul giro in media, e ognuno rende di più su
  un tipo di pista diverso (`tests/drivers.test.ts` lo verifica). Anche gli
  avversari AI hanno un pilota con il suo bonus. I tratti di carattere per ora
  sono solo descrittivi. Record, ghost e rivali sono salvati per pista, auto **e
  pilota**; i record fatti prima dei piloti restano visibili come «prima dei piloti».
- **CLASSIFICHE** → tempi sul giro del pilota automatico per pista (◀ ▶) e categoria (↑↓).
- **ASSETTO** (dell'ultima auto scelta) → gomme, differenziale, ripartizione frenata,
  molle, bilanciamento (barre antirollio), TC, ABS, sterzo assistito, curva stick,
  camera. Gomme, frenata, TC e ABS partono **di serie**: quelli dell'auto vera (una F40
  non ha ABS né controllo di trazione). Salvato nel browser; il riquadro EFFETTO
  ricalcola 0-100 / frenata / tenuta a ogni modifica.
- **COMANDI** → tabella tasti / joypad.

In gara: **Esc / Start** = pausa (riprendi, ricomincia, cambia pista, menu).

Parametri URL utili:
- `?pista=monaco&auto=linea-gt&pilota=nauda` — parti direttamente in gara (il menu usa questi)
- `?schermata=auto|piloti|piste|assetto|comandi` — apri una schermata del menu (debug)
- `?pausa` — apri la pausa all'avvio (debug)
- `?demo` — l'auto guida da sola (autopilota)
- `?tele` — telemetria aperta
- `?cam=1` — preset camera (0 alta 40°, 1 bassa, 2 cofano)
- `?s=1500` — parti a 1500 m dal via (debug)
- `?mappa` — vista dall'alto di tutta la pista (debug)
- `?ghostprova` — ghost sintetico davanti all'auto (debug)

## Ghost

Il giro migliore viene registrato (20 Hz) e rigiocato come auto tratteggiata e
trasparente; resta salvato nel browser per ogni pista. L'HUD mostra il **delta**
rispetto al ghost nello stesso punto del giro (+ = più lento). Tasto F per
nasconderlo. Un reset (R) durante il giro lo invalida (niente scorciatoie).

## Piste

| Pista | Lunghezza | Dislivello | Note |
|---|---|---|---|
| Anello | 1,8 km | piatta | erba ai lati, paletti |
| Monaco | 3,3 km | ~41 m | tracciato reale da OpenStreetMap, muri, galleria, porto, casinò, piscina |
| Monza | 5,75 km | ~16 m (stima DEM) | tracciato reale da OpenStreetMap, larghezza 12 m (stima), vecchia sopraelevata, tribune, parco |
| Piste personali | — | — | create con l’editor (menu EDITOR PISTE) |

Larghezza Monaco (8,1–13,5 m, media ~10,8 m): misurata dai marciapiedi mappati in
OSM (distanza tra i due lati meno mezzo marciapiede) dove ci sono; dove OSM non
basta, valori indicati da fonti pubbliche: ~12 m sul rettilineo del traguardo,
~8 m all'apice del tornante Fairmont (stima, fonte debole), piscina max 11,5 m.

Monaco: centerline dalla relazione OSM "Circuit de Monaco" (senso di gara),
altimetria da quote note (traguardo 7 m → Casinò 44 m → piscina 3 m), perché il
modello del terreno (DEM 90 m) in città non è affidabile. Rigenerabile con
`tools/osm_to_track.py` + `tools/build_monaco.py`.

Dati mappa © OpenStreetMap contributors, licenza ODbL.

Grafica: tutto è nero pieno (asfalto, terreno, muri, edifici) e si vede solo
tramite le linee bianche. Il terreno si raccorda alla strada (banchina appena
sotto l'asfalto, poi sale o scende dolcemente); a Monaco colline con curve di
livello ogni 20 m verso l'interno, mare a quota 0 dal lato del porto.

## Comandi

| Tasto | Gamepad | Azione |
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

Volante: il browser lo vede come gamepad. Lo sterzo di solito funziona (asse 0);
i pedali variano per marca → mappatura configurabile in una tappa futura.
Force feedback: non disponibile nel browser.

## Struttura

```
src/
  physics/tyre.ts       Pacejka con slip combinato
  physics/car.ts        4 ruote, sospensioni, motore, cambio, differenziale, TC/ABS
  sim.ts                auto + pista: quota del suolo, erba, muri
  track/track.ts        formato pista (spline + larghezza + quota, muri, gallerie)
  track/monaco.ts       Monaco (generato da tools/build_monaco.py)
  ai/autopilot.ts       pilota automatico (demo, avversari, classifiche): frena e curva
                        in base a grip delle gomme e deportanza dell'auto
  drivers.ts            piloti: tratti e bonus sull'auto
  realCars/spec.ts      scheda tecnica reale → parametri fisici (vedi docs/AUTO.md)
  realCars/data.ts      le 50 auto leggendarie: dati reali, fonti e stime
  realCars/shapes.ts    sagome laterali normalizzate (riconoscibili, stile vettoriale)
  carStats.ts           misure: 0-100/200, velocità max, frenate, skidpad, risposta di imbardata
  carScores.ts          i 5 punteggi 1-100 dalle misure (scale fisse)
  lapSim.ts             giro cronometrato del pilota automatico (stessa fisica della gara)
  data/carData.json     misure, punteggi e giri precalcolati (npm run cars:data)
  render/               stile vettoriale, auto, pista, galleria, scenario Monaco, camera
  input.ts hud.ts main.ts
tests/                  test di realismo (fisica, sospensioni, giro di Monaco)
tools/                  script OSM → pista, generatori dei dati auto, galleria 3D (car-viewer)
```

La fisica non dipende da Three.js: si testa da sola (`npm test`).

## Fisica

- 4 ruote indipendenti: ogni ruota ha rotazione propria, carico, slip ratio e slip angle.
- Gomme: Magic Formula di Pacejka con slip combinato, 3 mescole (tasto G).
- **Sospensioni**: molla + ammortizzatore per ruota, barre antirollio, cassa con
  altezza/beccheggio/rollio dinamici. Il carico di ogni ruota viene dalla molla:
  affondata in frenata, accosciata in accelerazione, rollio in curva, alleggerimento
  sui dossi e in cresta, compressione negli avvallamenti.
- **Dislivelli**: gravità lungo la pendenza (salite rallentano, discese spingono).
- Differenziale aperto / autobloccante / bloccato; inerzia motore riportata alle ruote.
- TC e ABS veri: agiscono sullo slip ratio della ruota (taglio coppia, modulazione freno).
- Sterzo assistito: tiene le gomme anteriori al picco di slip (massimo grip, controsterzo ok).
- Ackermann sullo sterzo; cerchio d'aderenza per ruota in telemetria (dimensione = carico).
- Muri (Monaco): urto con poco rimbalzo + strisciata.
- Motore con curva di coppia, cambio automatico 6 marce, retromarcia, freno motore.
- Aerodinamica, resistenza al rotolamento, erba (meno grip, più attrito).
- Timestep fisso 1000 Hz.

Numeri attuali (dai test): 0-100 km/h 5,8 s · vel. max 255 km/h · 100-0 in 36 m
(40 m senza ABS) · ~1 g laterale · beccheggio in frenata ~2° · rollio a 1 g ~1,7°.

## Roadmap

1. ✅ Scena vettoriale, camera inseguimento
2. ✅ Modello a bicicletta, Pacejka, carichi, aiuti
3. ✅ 4 ruote indipendenti + differenziale, TC/ABS su slip ratio
4. ✅ Sospensioni (molle/smorzatori/antirollio), dislivelli, Monaco
5. ✅ Ghost del giro migliore, larghezza variabile (Monaco misurata)
6. ✅ Avversari IA
7. ✅ Scelta del pilota (bonus bilanciati sull'auto)
8. ✅ Import pista da foto del foglio
9. Tratti di carattere dei piloti in gara, mappatura volante

## Licenza

[PolyForm Noncommercial 1.0.0](LICENSE.md): puoi usare, copiare, modificare e
condividere il gioco per qualsiasi scopo **non commerciale** (uso personale,
studio, hobby, scuole, enti no-profit). L'uso commerciale richiede un accordo
separato con l'autore.

I dati delle piste ricavati da OpenStreetMap (Monaco, Monza, sopraelevata) sono
© OpenStreetMap contributors, licenza [ODbL](https://www.openstreetmap.org/copyright).
