# Le auto

Ci sono 54 auto: le 4 **Linea** originali del gioco e **50 auto leggendarie** in 6 categorie.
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
npm run cars:data     # misure, punteggi, giri → src/data/carData.json
npm run cars:viewer   # galleria 3D → tools/car-viewer/ (index.html + cars.json)
```

`tests/realCars.test.ts` controlla tre cose: che i dati siano aggiornati, che ogni auto
giri pulita su ogni pista classificata e che la velocità massima simulata stia entro ±10% di quella reale.

Le piste delle classifiche sono `RANKED_TRACKS` in `src/tracks.ts`: Anello, Monaco e Monza.
I 21 circuiti F1 non sono ancora in classifica. Per aggiungerli bisogna mettere la loro
chiave in quella lista, rigenerare i dati e verificare che tutte le auto girino pulite.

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


### Formula e competizioni

| Auto | Anno | CV | kg | 0-100 s | Vmax km/h | Acc | Vel | Man | Fre | Ade | Anello | Monaco | Monza |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Ferrari F2004 | 2004 | 899 (900) | 605 (605) | 2.4 (2.6) | 329 (350) | 97 | 61 | 96 | 92 | 88 | 0:48.48 | 1:54.61 | 1:45.52 |
| McLaren MP4/4 | 1988 | 686 (685) | 615 (540) | 2.2 (2.8) | 312 (320) | 100 | 56 | 94 | 88 | 80 | 0:50.96 | 1:57.89 | 1:51.92 |
| Lotus 79 | 1978 | 500 (500) | 655 (580) | 2.7 (3.2) | 276 (290) | 85 | 45 | 90 | 88 | 81 | 0:51.78 | 1:59.10 | 1:58.72 |
| Audi Sport Quattro S1 E2 | 1985 | 601 (600) | 1165 (1090) | 2.8 (3.1) | 227 (225) | 82 | 29 | 54 | 53 | 46 | 1:00.35 | 2:12.00 | 2:16.34 |
| Lancia Delta HF Integrale Evoluzione | 1992 | 210 (210) | 1415 (1300) | 6.9 (5.7) | 230 (220) | 27 | 30 | 43 | 34 | 27 | 1:11.73 | 2:36.46 | 2:48.53 |
| Porsche 917K | 1970 | 600 (600) | 875 (800) | 3.0 (3) | 333 (340) | 82 | 63 | 59 | 53 | 42 | 1:03.84 | 2:20.75 | 2:18.43 |
| Ford GT40 Mk II | 1966 | 485 (485) | 1275 (1200) | 4.5 (4.2) | 320 (330) | 61 | 58 | 53 | 47 | 35 | 1:05.36 | 2:22.83 | 2:25.66 |
| Mercedes-Benz CLK GTR | 1997 | 600 (600) | 1075 (1000) | 2.6 (3.4) | 317 (320) | 88 | 58 | 68 | 69 | 63 | 0:56.66 | 2:06.10 | 2:04.80 |
| Peugeot 905 Evo 1 Bis | 1992 | 650 (650) | 825 (750) | 2.6 (2.8) | 335 (340) | 91 | 63 | 76 | 76 | 71 | 0:54.35 | 2:03.90 | 1:57.42 |
| Porsche 956 | 1982 | 621 (620) | 875 (800) | 2.4 (3) | 344 (350) | 93 | 66 | 73 | 73 | 67 | 0:55.18 | 2:04.59 | 1:59.38 |

### Supercar e hypercar

| Auto | Anno | CV | kg | 0-100 s | Vmax km/h | Acc | Vel | Man | Fre | Ade | Anello | Monaco | Monza |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Ferrari F40 | 1987 | 479 (478) | 1325 (1100) | 3.5 (4.1) | 324 (324) | 69 | 60 | 44 | 34 | 28 | 1:08.75 | 2:29.33 | 2:31.58 |
| McLaren F1 | 1992 | 628 (627) | 1275 (1140) | 3.9 (3.2) | 365 (372) | 69 | 73 | 49 | 32 | 27 | 1:08.75 | 2:28.90 | 2:30.37 |
| Bugatti Veyron Super Sport | 2010 | 1201 (1200) | 1963 (1888) | 2.4 (2.5) | 418 (431) | 92 | 90 | 45 | 45 | 34 | 1:04.59 | 2:18.51 | 2:18.99 |
| Koenigsegg Agera RS | 2015 | 1161 (1160) | 1545 (1395) | 3.1 (2.8) | 427 (447) | 85 | 93 | 55 | 54 | 43 | 1:01.58 | 2:14.11 | 2:11.74 |
| Porsche 918 Spyder | 2013 | 888 (887) | 1749 (1674) | 2.4 (2.6) | 340 (345) | 91 | 65 | 51 | 53 | 42 | 1:01.57 | 2:13.02 | 2:14.42 |
| Ferrari LaFerrari | 2013 | 964 (963) | 1555 (1255) | 3.0 (2.6) | 353 (350) | 85 | 69 | 51 | 51 | 42 | 1:01.78 | 2:14.48 | 2:13.39 |
| Lamborghini Aventador SVJ | 2018 | 770 (770) | 1775 (1525) | 3.0 (2.8) | 352 (350) | 78 | 69 | 47 | 53 | 42 | 1:01.87 | 2:14.18 | 2:16.70 |
| Mercedes-AMG One | 2022 | 1064 (1063) | 1770 (1695) | 2.3 (2.9) | 347 (352) | 93 | 67 | 50 | 55 | 46 | 1:00.56 | 2:11.46 | 2:10.51 |
| Pagani Zonda Cinque | 2009 | 678 (678) | 1375 (1210) | 3.2 (3.4) | 344 (350) | 77 | 66 | 58 | 55 | 45 | 1:01.86 | 2:15.52 | 2:15.22 |
| Rimac Nevera | 2021 | 1917 (1914) | 2375 (2150) | 2.6 (1.85) | 410 (412) | 93 | 87 | 45 | 49 | 42 | 1:01.04 | 2:10.66 | 2:10.16 |

### Sportive stradali e GT

| Auto | Anno | CV | kg | 0-100 s | Vmax km/h | Acc | Vel | Man | Fre | Ade | Anello | Monaco | Monza |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Porsche 911 GT3 RS (992) | 2022 | 525 (525) | 1525 (1450) | 3.5 (3.2) | 296 (296) | 69 | 51 | 46 | 52 | 45 | 1:02.05 | 2:16.66 | 2:19.09 |
| Nissan Skyline GT-R R34 | 1999 | 330 (280) | 1635 (1560) | 5.1 (4.9) | 266 (265) | 45 | 41 | 36 | 33 | 28 | 1:10.08 | 2:32.29 | 2:40.62 |
| Toyota Supra MK4 | 1993 | 330 (330) | 1585 (1490) | 5.7 (4.9) | 283 (285) | 43 | 47 | 37 | 31 | 28 | 1:10.38 | 2:34.29 | 2:40.48 |
| Mazda RX-7 FD | 1992 | 280 (280) | 1355 (1280) | 5.4 (5.3) | 259 (255) | 44 | 39 | 40 | 31 | 28 | 1:10.51 | 2:34.94 | 2:41.47 |
| Honda NSX | 1990 | 274 (274) | 1425 (1350) | 6.0 (5.7) | 273 (270) | 39 | 44 | 40 | 30 | 30 | 1:10.48 | 2:33.22 | 2:41.74 |
| BMW M3 E30 | 1986 | 200 (200) | 1275 (1200) | 7.0 (6.7) | 239 (235) | 27 | 33 | 37 | 23 | 22 | 1:14.45 | 2:43.71 | 2:52.62 |
| Dodge Viper GTS | 1996 | 450 (450) | 1635 (1560) | 5.2 (4.1) | 296 (298) | 51 | 51 | 35 | 30 | 28 | 1:09.94 | 2:33.10 | 2:37.14 |
| Chevrolet Corvette C8 Z06 | 2023 | 670 (670) | 1735 (1560) | 3.5 (2.9) | 312 (312) | 72 | 56 | 43 | 41 | 34 | 1:05.78 | 2:22.86 | 2:25.25 |
| Lotus Elise S1 | 1996 | 120 (120) | 800 (725) | 7.2 (5.9) | 200 (202) | 16 | 20 | 52 | 26 | 29 | 1:11.94 | 2:37.55 | 2:51.41 |
| Alpine A110 | 2017 | 252 (252) | 1178 (1103) | 4.5 (4.5) | 244 (250) | 51 | 34 | 48 | 37 | 35 | 1:07.65 | 2:26.24 | 2:35.30 |

### Muscle car e americane

| Auto | Anno | CV | kg | 0-100 s | Vmax km/h | Acc | Vel | Man | Fre | Ade | Anello | Monaco | Monza |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Shelby Mustang GT500 | 1967 | 302 (355) | 1675 (1750) | 7.6 (6.5) | 211 (212) | 27 | 24 | 22 | 13 | 13 | 1:19.02 | 2:53.09 | 2:59.76 |
| Dodge Challenger SRT Hellcat Redeye | 2019 | 798 (797) | 2105 (2030) | 5.8 (3.6) | 326 (327) | 51 | 60 | 34 | 39 | 32 | 1:07.50 | 2:28.58 | 2:31.31 |
| Chevrolet Camaro ZL1 1LE | 2018 | 650 (650) | 1825 (1750) | 4.5 (4) | 289 (290) | 59 | 49 | 45 | 45 | 39 | 1:03.66 | 2:20.19 | 2:23.78 |
| Ford Mustang Boss 302 | 1969 | 247 (290) | 1545 (1400) | 7.7 (6.9) | 191 (190) | 14 | 17 | 23 | 13 | 13 | 1:19.55 | 2:54.22 | 3:02.58 |
| Shelby Cobra 427 | 1965 | 361 (425) | 1135 (1060) | 6.2 (4.3) | 254 (265) | 43 | 37 | 29 | 17 | 15 | 1:19.87 | 2:52.14 | 2:55.76 |

### Rally e fuoristrada

| Auto | Anno | CV | kg | 0-100 s | Vmax km/h | Acc | Vel | Man | Fre | Ade | Anello | Monaco | Monza |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Lancia Stratos HF | 1974 | 190 (190) | 1055 (980) | 6.3 (6.8) | 231 (232) | 31 | 30 | 43 | 23 | 21 | 1:14.26 | 2:42.86 | 2:50.94 |
| Subaru Impreza 22B STI | 1998 | 280 (280) | 1345 (1270) | 5.0 (5) | 246 (248) | 44 | 35 | 40 | 35 | 28 | 1:09.95 | 2:32.19 | 2:41.15 |
| Mitsubishi Lancer Evolution VI T.M.E. | 2000 | 280 (280) | 1435 (1360) | 5.1 (4.4) | 247 (245) | 43 | 35 | 39 | 35 | 28 | 1:10.27 | 2:32.46 | 2:41.66 |
| Mercedes-Benz G 63 AMG 6x6 | 2013 | 545 (544) | 3925 (3850) | 7.4 (5.8) | 156 (160) | 16 | 6 | 14 | 16 | 5 | 1:21.07 | 2:55.92 | 3:09.28 |
| Porsche 959 Paris-Dakar | 1986 | 400 (400) | 1525 (1450) | 5.2 (4.9) | 213 (210) | 48 | 24 | 20 | 15 | 11 | 1:24.35 | 2:59.54 | 3:01.68 |

### Storiche e fuori dagli schemi

| Auto | Anno | CV | kg | 0-100 s | Vmax km/h | Acc | Vel | Man | Fre | Ade | Anello | Monaco | Monza |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Jaguar E-Type Series 1 | 1961 | 226 (265) | 1305 (1230) | 7.4 (7) | 233 (241) | 23 | 31 | 26 | 16 | 13 | 1:19.17 | 2:53.09 | 3:01.06 |
| Ferrari 250 GTO | 1962 | 300 (300) | 1025 (950) | 4.8 (6.1) | 284 (280) | 53 | 47 | 52 | 25 | 36 | 1:05.89 | 2:24.67 | 2:30.14 |
| Mercedes-Benz 300 SL Gullwing | 1954 | 183 (215) | 1370 (1295) | 9.1 (9) | 223 (235) | 10 | 27 | 20 | 11 | 15 | 1:21.97 | 2:57.74 | 3:08.37 |
| Lamborghini Miura SV | 1971 | 385 (385) | 1320 (1245) | 4.7 (5.8) | 287 (290) | 54 | 48 | 39 | 24 | 20 | 1:12.70 | 2:37.86 | 2:42.00 |
| De Tomaso Pantera | 1971 | 281 (330) | 1495 (1400) | 6.8 (5.9) | 255 (256) | 33 | 38 | 37 | 24 | 22 | 1:13.84 | 2:40.83 | 2:48.77 |
| BMW M1 Procar | 1979 | 470 (470) | 1095 (1020) | 4.2 (4.5) | 303 (310) | 64 | 53 | 68 | 65 | 57 | 0:58.35 | 2:09.57 | 2:12.11 |
| Renault 5 Turbo 2 | 1983 | 160 (160) | 1045 (970) | 6.6 (7) | 202 (200) | 22 | 21 | 47 | 21 | 20 | 1:14.62 | 2:43.84 | 2:54.74 |
| Mini Cooper S | 1965 | 76 (76) | 710 (635) | 10.2 (11.5) | 156 (157) | 6 | 6 | 42 | 16 | 13 | 1:21.07 | 2:58.06 | 3:15.73 |
| Volkswagen Golf GTI Mk1 | 1976 | 110 (110) | 885 (810) | 9.1 (9) | 183 (182) | 9 | 15 | 43 | 25 | 21 | 1:16.32 | 2:47.90 | 3:03.50 |
| Tesla Model S Plaid | 2021 | 1023 (1020) | 2235 (2160) | 2.5 (2.1) | 321 (322) | 89 | 59 | 39 | 41 | 34 | 1:04.59 | 2:18.18 | 2:19.95 |

### Linea (originali del gioco)

| Auto | Anno | CV | kg | 0-100 s | Vmax km/h | Acc | Vel | Man | Fre | Ade | Anello | Monaco | Monza |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Linea GT |  | 256 | 1250 | 5.8 | 255 | 40 | 38 | 48 | 38 | 32 | 1:08.64 | 2:30.83 | 2:39.07 |
| Linea Hatch |  | 145 | 1100 | 7.6 | 215 | 19 | 25 | 47 | 34 | 32 | 1:10.26 | 2:33.92 | 2:50.19 |
| Linea R4 |  | 315 | 1350 | 4.6 | 248 | 52 | 35 | 46 | 41 | 34 | 1:07.18 | 2:25.71 | 2:33.97 |
| Linea 500 |  | 519 | 1450 | 4.3 | 324 | 63 | 60 | 48 | 44 | 37 | 1:06.13 | 2:24.74 | 2:26.19 |

### Linea (originali del gioco)

| Auto | Anno | CV | kg | 0-100 s | Vmax km/h | Acc | Vel | Man | Fre | Ade | Anello | Monaco | Monza |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Linea GT |  | 256 | 1250 | 5.8 | 255 | 40 | 38 | 48 | 38 | 32 | 1:08.64 | 2:30.83 | 2:39.07 |
| Linea Hatch |  | 145 | 1100 | 7.6 | 215 | 19 | 25 | 47 | 34 | 32 | 1:10.26 | 2:33.92 | 2:50.19 |
| Linea R4 |  | 315 | 1350 | 4.6 | 248 | 52 | 35 | 46 | 41 | 34 | 1:07.18 | 2:25.71 | 2:33.97 |
| Linea 500 |  | 519 | 1450 | 4.3 | 324 | 63 | 60 | 48 | 44 | 37 | 1:06.13 | 2:24.74 | 2:26.19 |
