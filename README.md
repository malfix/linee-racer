# Linee Racer

Gioco di guida nel browser: grafica vettoriale bianco su nero, fisica realistica.

## Avvio

```bash
npm install
npm run dev        # apri l'URL che stampa (di solito http://localhost:5173)
npm test           # test della fisica (0-100, frenata, sospensioni, giri IA)
```

## Menu

Senza parametri si apre il menu (mouse, tastiera o joypad: d-pad/stick, A conferma, B indietro):

- **GAREGGIA** → scelta auto (specifiche *misurate* dalla simulazione: potenza,
  coppia, 0-100, velocità massima, frenata, tenuta) → scelta pilota → scelta pista (mappa dall'alto,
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
- **ASSETTO** → gomme, differenziale, ripartizione frenata, molle, bilanciamento
  (barre antirollio), TC, ABS, sterzo assistito, curva stick, camera. Salvato nel
  browser; il riquadro EFFETTO ricalcola 0-100 / frenata / tenuta a ogni modifica.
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

## Suono dei motori

Niente campioni audio: ogni auto ha il suo motore sintetizzato (Web Audio), e il
suono **si ricava da cosa è il motore**, non da regolazioni fatte a orecchio.
Un'auto dichiara solo la sua scheda `engine` in `src/cars.ts`; `src/engineSound.ts`
ne deriva tutto il resto, insieme a giri minimi, limitatore e curva di coppia della
fisica.

| Auto | Motore | Come suona |
|---|---|---|
| Linea GT | V8 3,0 l aspirato, albero a croce | borbottio irregolare, grave, scoppiettii in rilascio |
| Linea Hatch | 4 cilindri in linea 1,4 l turbo | pulito e nasale, fischio del turbo, scarico tranquillo |
| Linea R4 | 5 cilindri in linea 2,2 l turbo | ritmo «dispari» a 2,5 scoppi per giro, turbo, valvola, scoppi |
| Linea 500 | V12 5,5 l aspirato | liscio e acuto, urla verso gli 8200 giri, risonanza grave |

### Aggiungere il suono di un'auto nuova

Aggiungi a `CarEntry` una scheda come questa:

```ts
engine: { cylinders: 6, layout: 'linea', aspiration: 'turbo', displacement: 3.0, exhaust: 0.5 },
```

Come scegliere i valori in base alle caratteristiche dell'auto:

1. **`cylinders` + `layout`** (`'linea'`, `'V'`, `'boxer'`; `crossplane: true` solo
   per un V8 «americano»). Decidono il ritmo: un motore a 4 tempi fa uno scoppio per
   cilindro ogni due giri, quindi la nota è `giri × cilindri / 120` Hz (un 4 cilindri
   a 3000 giri = 100 Hz, un V12 = 300 Hz). Più cilindri = più acuto e più liscio.
   Scoppi regolari (in linea, V piatti, V12) = suono pulito; scarichi irregolari
   (V8 a croce, boxer) = aggiungono le armoniche «di mezzo», cioè il borbottio.
   Per un carattere da utilitaria: 3–4 cilindri. Per una sportiva: 6–8. Per una
   supercar che urla: 10–12.
2. **`aspiration`**: coerente con la descrizione dell'auto. `'turbo'` aggiunge il
   fischio e il soffio della valvola quando si rilascia. Il turbo «entra» al regime in cui
   la curva di coppia arriva al 95% del massimo: una curva che sale presto (turbo
   piccolo) fischia da subito.
3. **`displacement`** (litri): deve essere credibile per la coppia massima della
   fisica: **80–120 Nm/l aspirato, 130–210 Nm/l turbo** (lo verifica
   `tests/engineSound.test.ts`). Più cilindrata = risonanza dello scarico più grave.
4. **`exhaust`** (0–1): quanto è libero lo scarico. Circa 0,2 per un'auto stradale tranquilla,
   circa 0,6 per una sportiva, circa 0,8–1 per un'auto da corsa o da rally. Alza volume, ruvidità
   e brillantezza. **Da 0,5 in su** l'auto scoppietta in rilascio agli alti giri.

Il limitatore (sopra `redlineRpm` con il gas aperto) e l'irregolarità al minimo
(più marcata con pochi cilindri o scoppi irregolari) vengono dalla fisica e dalla
scheda: non vanno impostati. Il test «every car sounds different» fallisce se
due auto finiscono con la stessa combinazione: in quel caso cambia cilindri,
disposizione o cilindrata. Nel menu la riga MOTORE della scheda auto mostra la
scheda (es. «V8 3,0 L ASPIRATO»).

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
  ai/autopilot.ts       pilota automatico (demo, base per avversari)
  drivers.ts            piloti: tratti e bonus sull'auto
  render/               stile vettoriale, auto, pista, galleria, scenario Monaco, camera
  input.ts hud.ts main.ts
tests/                  test di realismo (fisica, sospensioni, giro di Monaco)
tools/                  script OSM → pista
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
