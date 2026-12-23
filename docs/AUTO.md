# Le auto

Ci sono **50 auto leggendarie** reali in 6 categorie. Nel menu il garage le mette
**dalla più lenta alla più veloce** (somma dei giri IA a Monaco e Monza, `src/garage.ts`):
le prime 10 sono libere e le altre si sbloccano una alla volta, ogni 15 punti
(1 punto per km di giro valido, su qualsiasi pista; in gara i km valgono fino a 4 volte,
secondo arrivo e difficoltà).
Ogni auto reale ha una scheda tecnica (`src/realCars/data.ts`), che `buildParams`
(`src/realCars/spec.ts`) traduce in parametri fisici. La sagoma laterale è in
`src/realCars/shapes.ts`. Nessun numero è inventato per il gameplay: prestazioni,
punteggi e tempi sul giro escono dalla simulazione.

## Dalla scheda alla fisica

| Dato reale | Come entra nella simulazione |
|---|---|
| Potenza, coppia, regimi | curva di coppia (forma per aspirato / turbo / compressore / elettrico / ibrido) limitata dall'iperbole a potenza costante; potenze SAE lorde × 0,85 |
| Peso, ripartizione | massa in ordine di marcia + 75 kg di pilota; carichi statici per asse |
| Passo, carreggiate, altezza baricentro | trasferimenti di carico, momenti d'inerzia (da lunghezza, larghezza e posizione del motore) |
| Cx · S, ClA | resistenza e deportanza (ClA negativo = portanza, es. Cobra) |
| Gomme (misura e mescola) | raggio reale dalla sigla; classe di mescola → grip, rigidezza, finestra di temperatura; sfalsamento ant/post |
| Freni | decelerazione massima per tecnologia (tamburi → carbonio) + deportanza; ripartizione dal baricentro |
| Trazione, differenziale | RWD / FWD / AWD con ripartizione, aperto / autobloccante / bloccato |
| Cambio | numero di marce, rapporti progressivi che raggiungono la velocità massima reale, tempo di cambiata per tipo |
| ABS, controllo trazione | solo se l'auto vera li aveva (in ASSETTO: «di serie», on, off) |
| Sospensioni | frequenze di molleggio per categoria, barre antirollio dal bilanciamento di rollio |

## I 5 punteggi (1–100)

`measureCar` (`src/carStats.ts`) misura le prestazioni e `carScores` (`src/carScores.ts`)
le converte in punteggi su **scale fisse**: aggiungere un'auto non cambia i punteggi delle altre.

| Punteggio | Misura | Scala |
|---|---|---|
| Accelerazione | media di 0-100 (12 s → 1, 2,2 s → 100) e 0-200 (45 s → 1, 5 s → 100) | logaritmica |
| Velocità massima | velocità massima misurata | lineare, 140 → 1, 450 km/h → 100 |
| Maneggevolezza | 45% risposta d'imbardata a un gradino di sterzo (0,15 → 0,025 s) + 30% tenuta a bassa velocità + 25% massa da spostare (2500 → 600 kg) | logaritmica |
| Frenata | decelerazione media 100-0 e 200-0 (0,7 → 2,6 g) | logaritmica |
| Aderenza | tenuta laterale lenta e veloce, deportanza compresa (0,65 → 2,6 g) | logaritmica |

## Classifiche

`src/lapSim.ts` cronometra un giro lanciato con lo **stesso pilota automatico** per tutte,
sulla stessa fisica della gara (erba, cordoli, muri). Il pilota frena e curva in base al
grip delle gomme e alla deportanza dell'auto, e smorza l'imbardata come farebbe un pilota vero.
Tre auto difficili hanno un pilota più prudente (`aiPace`): 959 Dakar (0,8, gomme
tassellate su asfalto), 300 SL e Cobra 427 (0,92).

Rigenerare dopo ogni modifica a fisica, IA o auto:

```bash
npm run cars:data     # misure, punteggi, giri → src/data/carData.json (qualche minuto: 50 auto × 23 piste)
npm run cars:viewer   # galleria 3D → tools/car-viewer/ (index.html + cars.json)
npm run cars:docs     # la tabella «Tutte le auto» in fondo a questo documento
```

I due comandi girano con la configurazione dei generatori (`tools/vitest.gen.config.ts`),
separata da quella dei test: `npm test` non li esegue.

Le piste delle classifiche sono `RANKED_TRACKS` in `src/tracks.ts`: **tutti i 23 circuiti**
(Monaco, Monza e i 21 circuiti generati da OpenStreetMap). L'ordine del garage e le schede
delle auto usano invece solo `GARAGE_TRACKS`, cioè Monaco e Monza (un cittadino e una pista
veloce). (`src/data/carData.json` contiene anche il giro sull'anello di prova piatto, una
pista interna che serve solo a `tests/realCars.test.ts` per controllare che i dati siano
aggiornati.)

`tests/realCars.test.ts` garantisce questo, e non di più:

- i dati precalcolati esistono per ogni auto e sono aggiornati;
- ogni auto completa **pulito** (senza uscire né toccare i muri) il giro sulle due piste
  del garage, Monaco e Monza;
- sulle 23 piste delle classifiche c'è un dato per ogni coppia auto + pista, più del 99%
  dei giri è completato e più del 95% è pulito. Il pilota automatico è lo stesso per tutte
  le auto, quindi alcune coppie difficili (auto larghe tra i muri di Jeddah, le curve
  veloci di Spa) toccano un muro o un cordolo: quei giri restano nei dati, segnati come
  non puliti, e **non** sono un errore del test;
- la velocità massima simulata sta entro ±10% di quella reale, e lo 0-100 sta tra 0,75 e
  1,65 volte quello reale (vedi «Scostamenti noti»).

Un giro non pulito in classifica non va quindi letto come un tempo affidabile dell'auto
su quella pista.

## Scostamenti noti

- **0-100**: la simulazione parte da ferma senza «rollout» né fondo preparato. Le auto a
  trazione posteriore molto potenti e senza aiuti (Hellcat, Cobra, Viper) restano più lente
  del dato dichiarato. Al contrario, le storiche e alcune auto da corsa sono più rapide del
  dato d'epoca, perché la partenza è perfetta e non c'è un pilota umano.
- **Shelby Cobra 427**: il differenziale simulato è aperto, perché l'autobloccante del
  modello, con quella coppia, la rendeva instabile sopra i 200 km/h.
- **Mercedes G 63 6x6**: il terzo asse è disegnato, ma la fisica usa 2 assi con un passo
  equivalente.
- Dove i dati non sono pubblicati (coppia delle auto da corsa, ClA, altezza del baricentro) i
  valori sono stime, segnalate nelle note di ogni auto in `src/realCars/data.ts`.

## Tutte le auto

Per ogni auto: dati simulati con quelli dichiarati tra parentesi; punteggi Acc / Vel / Man / Fre / Ade; giro del pilota automatico.
Tabella generata dai dati del gioco con `npm run cars:docs`: non modificarla a mano.

### Formula e competizioni

| Auto | Anno | CV | kg | 0-100 s | Vmax km/h | Acc | Vel | Man | Fre | Ade | Monaco | Monza |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Ferrari F2004 | 2004 | 899 (900) | 605 (605) | 2.4 (2.6) | 329 (350) | 97 | 61 | 95 | 92 | 90 | 1:53.92 | 1:45.47 |
| McLaren MP4/4 | 1988 | 685 (685) | 615 (540) | 2.2 (2.8) | 312 (320) | 100 | 56 | 92 | 88 | 83 | 1:56.72 | 1:51.84 |
| Lotus 79 | 1978 | 500 (500) | 655 (580) | 2.7 (3.2) | 276 (290) | 85 | 45 | 89 | 88 | 84 | 1:58.34 | 1:58.64 |
| Audi Sport Quattro S1 E2 | 1985 | 600 (600) | 1165 (1090) | 2.8 (3.1) | 227 (225) | 82 | 29 | 54 | 53 | 46 | 2:11.95 | 2:16.32 |
| Lancia Delta HF Integrale Evoluzione | 1992 | 210 (210) | 1415 (1300) | 6.9 (5.7) | 230 (220) | 27 | 30 | 43 | 34 | 27 | 2:36.16 | 2:48.53 |
| Porsche 917K | 1970 | 600 (600) | 875 (800) | 3.0 (3) | 333 (340) | 82 | 63 | 58 | 53 | 44 | 2:20.27 | 2:18.27 |
| Ford GT40 Mk II | 1966 | 485 (485) | 1275 (1200) | 4.5 (4.2) | 320 (330) | 61 | 58 | 52 | 47 | 36 | 2:22.69 | 2:25.60 |
| Mercedes-Benz CLK GTR | 1997 | 600 (600) | 1075 (1000) | 2.6 (3.4) | 317 (320) | 88 | 58 | 66 | 69 | 64 | 2:05.81 | 2:04.77 |
| Peugeot 905 Evo 1 Bis | 1992 | 650 (650) | 825 (750) | 2.6 (2.8) | 335 (340) | 91 | 63 | 74 | 76 | 73 | 2:03.38 | 1:57.41 |
| Porsche 956 | 1982 | 621 (620) | 875 (800) | 2.4 (3) | 344 (350) | 93 | 66 | 71 | 73 | 69 | 2:04.13 | 1:59.31 |

### Supercar e hypercar

| Auto | Anno | CV | kg | 0-100 s | Vmax km/h | Acc | Vel | Man | Fre | Ade | Monaco | Monza |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Ferrari F40 | 1987 | 478 (478) | 1325 (1100) | 3.5 (4.1) | 324 (324) | 69 | 60 | 43 | 34 | 29 | 2:29.15 | 2:31.50 |
| McLaren F1 | 1992 | 627 (627) | 1275 (1140) | 3.9 (3.2) | 365 (372) | 69 | 73 | 48 | 32 | 28 | 2:28.77 | 2:30.30 |
| Bugatti Veyron Super Sport | 2010 | 1200 (1200) | 1913 (1838) | 2.5 (2.5) | 418 (431) | 92 | 90 | 45 | 45 | 34 | 2:18.48 | 2:18.80 |
| Koenigsegg Agera RS | 2015 | 1161 (1160) | 1545 (1395) | 3.1 (2.8) | 427 (447) | 85 | 93 | 54 | 54 | 44 | 2:14.03 | 2:11.71 |
| Porsche 918 Spyder | 2013 | 888 (887) | 1749 (1674) | 2.4 (2.6) | 340 (345) | 91 | 65 | 51 | 53 | 42 | 2:13.01 | 2:14.40 |
| Ferrari LaFerrari | 2013 | 964 (963) | 1555 (1255) | 3.0 (2.6) | 353 (350) | 85 | 69 | 50 | 52 | 43 | 2:14.30 | 2:13.33 |
| Lamborghini Aventador SVJ | 2018 | 770 (770) | 1775 (1525) | 3.0 (2.8) | 352 (350) | 78 | 69 | 47 | 53 | 42 | 2:14.16 | 2:16.70 |
| Mercedes-AMG One | 2022 | 1064 (1063) | 1770 (1695) | 2.3 (2.9) | 347 (352) | 93 | 67 | 50 | 55 | 46 | 2:11.44 | 2:10.50 |
| Pagani Zonda Cinque | 2009 | 678 (678) | 1375 (1210) | 3.2 (3.4) | 344 (350) | 77 | 66 | 56 | 55 | 46 | 2:15.41 | 2:15.18 |
| Rimac Nevera | 2021 | 1915 (1914) | 2375 (2150) | 2.3 (1.97) | 410 (412) | 100 | 87 | 45 | 49 | 42 | 2:10.90 | 2:10.14 |

### Sportive stradali e GT

| Auto | Anno | CV | kg | 0-100 s | Vmax km/h | Acc | Vel | Man | Fre | Ade | Monaco | Monza |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Porsche 911 GT3 RS (992) | 2022 | 525 (525) | 1525 (1450) | 3.5 (3.2) | 296 (296) | 69 | 51 | 44 | 52 | 46 | 2:16.50 | 2:19.02 |
| Nissan Skyline GT-R R34 | 1999 | 330 (280) | 1635 (1560) | 5.1 (4.9) | 266 (265) | 45 | 41 | 36 | 33 | 28 | 2:32.26 | 2:40.62 |
| Toyota Supra MK4 | 1993 | 330 (330) | 1585 (1490) | 5.7 (4.9) | 283 (285) | 43 | 47 | 36 | 31 | 29 | 2:34.24 | 2:40.46 |
| Mazda RX-7 FD | 1992 | 280 (280) | 1355 (1280) | 5.4 (5.3) | 259 (255) | 44 | 39 | 38 | 31 | 29 | 2:34.80 | 2:41.41 |
| Honda NSX | 1990 | 274 (274) | 1425 (1350) | 6.0 (5.7) | 273 (270) | 39 | 44 | 40 | 30 | 30 | 2:33.25 | 2:41.74 |
| BMW M3 E30 | 1986 | 200 (200) | 1275 (1200) | 7.0 (6.7) | 239 (235) | 27 | 33 | 35 | 23 | 23 | 2:43.60 | 2:52.59 |
| Dodge Viper GTS | 1996 | 450 (450) | 1635 (1560) | 5.2 (4.1) | 296 (298) | 51 | 51 | 33 | 30 | 29 | 2:33.02 | 2:37.10 |
| Chevrolet Corvette C8 Z06 | 2023 | 670 (670) | 1735 (1560) | 3.5 (2.9) | 312 (312) | 72 | 56 | 42 | 41 | 36 | 2:22.77 | 2:25.22 |
| Lotus Elise S1 | 1996 | 120 (120) | 800 (725) | 7.2 (5.9) | 200 (202) | 16 | 20 | 52 | 27 | 29 | 2:37.70 | 2:51.39 |
| Alpine A110 | 2017 | 252 (252) | 1178 (1103) | 4.5 (4.5) | 244 (250) | 51 | 34 | 48 | 37 | 35 | 2:26.24 | 2:35.30 |

### Muscle car e americane

| Auto | Anno | CV | kg | 0-100 s | Vmax km/h | Acc | Vel | Man | Fre | Ade | Monaco | Monza |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Shelby Mustang GT500 | 1967 | 302 (355) | 1675 (1750) | 7.6 (6.5) | 211 (212) | 27 | 24 | 21 | 13 | 14 | 2:53.06 | 2:59.73 |
| Dodge Challenger SRT Hellcat Redeye | 2019 | 797 (797) | 2105 (2030) | 5.8 (3.6) | 326 (327) | 51 | 60 | 33 | 38 | 32 | 2:28.59 | 2:31.33 |
| Chevrolet Camaro ZL1 1LE | 2018 | 650 (650) | 1825 (1750) | 4.5 (4) | 289 (290) | 59 | 49 | 44 | 45 | 40 | 2:20.18 | 2:23.78 |
| Ford Mustang Boss 302 | 1969 | 247 (290) | 1545 (1400) | 7.7 (6.9) | 191 (190) | 14 | 17 | 23 | 13 | 14 | 2:54.16 | 3:02.54 |
| Shelby Cobra 427 | 1965 | 361 (425) | 1135 (1060) | 6.2 (4.3) | 254 (265) | 43 | 37 | 29 | 17 | 15 | 2:52.14 | 2:55.76 |

### Rally e fuoristrada

| Auto | Anno | CV | kg | 0-100 s | Vmax km/h | Acc | Vel | Man | Fre | Ade | Monaco | Monza |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Lancia Stratos HF | 1974 | 190 (190) | 1055 (980) | 6.3 (6.8) | 231 (232) | 31 | 30 | 41 | 23 | 23 | 2:42.58 | 2:50.80 |
| Subaru Impreza 22B STI | 1998 | 280 (280) | 1345 (1270) | 5.0 (5) | 246 (248) | 44 | 35 | 40 | 35 | 28 | 2:32.18 | 2:41.15 |
| Mitsubishi Lancer Evolution VI T.M.E. | 2000 | 280 (280) | 1435 (1360) | 5.1 (4.4) | 247 (245) | 43 | 35 | 39 | 35 | 28 | 2:32.45 | 2:41.66 |
| Mercedes-Benz G 63 AMG 6x6 | 2013 | 544 (544) | 3925 (3850) | 7.4 (5.8) | 156 (160) | 16 | 6 | 14 | 16 | 5 | 2:55.89 | 3:09.26 |
| Porsche 959 Paris-Dakar | 1986 | 400 (400) | 1525 (1450) | 5.2 (4.9) | 213 (210) | 48 | 24 | 20 | 15 | 11 | 2:59.50 | 3:01.68 |

### Storiche e fuori dagli schemi

| Auto | Anno | CV | kg | 0-100 s | Vmax km/h | Acc | Vel | Man | Fre | Ade | Monaco | Monza |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Jaguar E-Type Series 1 | 1961 | 226 (265) | 1305 (1230) | 7.4 (7) | 233 (241) | 23 | 31 | 25 | 16 | 14 | 2:52.98 | 3:00.99 |
| Ferrari 250 GTO | 1962 | 300 (300) | 1025 (950) | 4.8 (6.1) | 284 (280) | 53 | 47 | 51 | 25 | 37 | 2:24.53 | 2:30.06 |
| Mercedes-Benz 300 SL Gullwing | 1954 | 215 (215) | 1370 (1295) | 7.7 (9) | 234 (235) | 22 | 31 | 20 | 12 | 15 | 2:56.08 | 3:04.78 |
| Lamborghini Miura SV | 1971 | 385 (385) | 1320 (1245) | 4.7 (5.8) | 287 (290) | 54 | 48 | 38 | 24 | 21 | 2:37.73 | 2:41.94 |
| De Tomaso Pantera | 1971 | 281 (330) | 1495 (1400) | 6.8 (5.9) | 255 (256) | 33 | 38 | 37 | 24 | 23 | 2:40.72 | 2:48.69 |
| BMW M1 Procar | 1979 | 470 (470) | 1095 (1020) | 4.2 (4.5) | 303 (310) | 64 | 53 | 67 | 65 | 58 | 2:09.36 | 2:12.06 |
| Renault 5 Turbo 2 | 1983 | 160 (160) | 1045 (970) | 6.6 (7) | 202 (200) | 22 | 21 | 47 | 21 | 21 | 2:43.47 | 2:54.61 |
| Mini Cooper S | 1965 | 76 (76) | 710 (635) | 10.2 (11.5) | 156 (157) | 6 | 6 | 42 | 17 | 13 | 2:58.05 | 3:15.73 |
| Volkswagen Golf GTI Mk1 | 1976 | 110 (110) | 885 (810) | 9.1 (9) | 183 (182) | 9 | 15 | 43 | 25 | 21 | 2:47.87 | 3:03.50 |
| Tesla Model S Plaid | 2021 | 1021 (1020) | 2235 (2160) | 2.5 (2.1) | 321 (322) | 91 | 59 | 39 | 41 | 34 | 2:17.90 | 2:19.84 |
