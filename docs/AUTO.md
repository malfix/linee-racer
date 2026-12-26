# Le auto

Ci sono **<!--n:cars-->56<!--/--> auto leggendarie** reali in 6 categorie. Nel menu il garage le mette
**dalla più lenta alla più veloce** (somma dei giri IA a Monaco e Monza, `src/garage.ts`):
10 sono libere (`FREE_IDS`) e le altre si aprono una alla volta, ogni <!--n:cost-->15<!--/--> punti
(1 punto per km di giro valido, su qualsiasi pista; in gara i km valgono fino a 5 volte,
secondo arrivo e difficoltà).
Ogni auto è **un file**, `src/realCars/cars/<id>.ts`: la scheda tecnica (`spec`), che
`buildParams` (`src/realCars/spec.ts`) traduce in parametri fisici, il colore, la sagoma
laterale e i testi inglesi. Nessun numero è inventato per il gameplay: prestazioni,
punteggi e tempi sul giro escono dalla simulazione.

## Aggiungere un'auto

1. `src/realCars/cars/<id>.ts`: si copia quello di un'auto simile e si riscrive tutto; il
   nome del file è l'`id` della scheda. I tipi (`CarSource` in `src/realCars/source.ts`)
   dicono che cosa manca.
2. `CARS=<id> npm run cars:data` scrive le sue misure in `src/data/carData/<id>.json`.
3. `npm run cars:docs` aggiorna la tabella qui sotto e i numeri nei documenti.
4. Il disegno a linee, che tutte le auto hanno: [MODELLI.md](MODELLI.md). Finché manca, il gioco usa la sagoma della scheda.

Non ci sono elenchi da aggiornare: il posto nel garage, il costo delle auto, le classi dei
campionati e le classifiche si ricavano dai file. Due rami che aggiungono auto diverse
toccano file diversi; dopo l'unione basta rifare `npm run cars:docs`.

## Che cosa scarica il gioco

La build (`tools/carPlugin.ts`, con `src/realCars/pack.ts`) trasforma quei file in:

| Che cosa | Quando si scarica | Peso (gzip) |
|---|---|---|
| **indice**: id, nome, anno, categoria, giri a Monaco e Monza (`src/carIndex.ts`) | con il codice iniziale | circa 50 byte per auto |
| **un file per auto**: scheda, sagoma, colore, testi, misure (`src/carFiles.ts`) | quando si mostra o si guida | circa 1,5 kB |
| **disegno a linee**, uno per auto (`src/render/lineModels.ts`) | con l'auto | 4-6 kB |
| **tabella dei giri** di tutte le auto su tutte le piste | classifiche e iscrizione a un campionato | circa 0,1 kB per auto |
| **crediti** dei modelli 3D | schermata CREDITI | meno di 1 kB |

Nel garage si scaricano l'auto mostrata e le due accanto, non tutte. Il service worker
conserva ogni file, quindi offline ci sono anche le auto mai aperte. Se un file non arriva
il gioco riprova una volta, poi lo dice dove l'auto doveva comparire; la gara mostra il
pannello di errore dell'avvio. Nessuna pagina può importare l'elenco completo
(`src/realCars/catalogue.ts`, per test e strumenti): lo controlla `tests/menuBundle.test.ts`.

`npm run perf` misura i dati di ogni pagina e lo scaricamento offline. I limiti sono per un
garage di 124 auto, tutte disegnate; `node tools/simGarage.mjs 124` costruisce quel garage
con copie delle auto di oggi, per provarlo, e con `--test` ci fa girare i test.

## Dalla scheda alla fisica

| Dato reale | Come entra nella simulazione |
|---|---|
| Potenza, coppia, regimi | curva di coppia (forma per aspirato / turbo / compressore / elettrico / ibrido) limitata dall'iperbole a potenza costante; potenze in CV metrici (gli hp SAE delle auto americane e inglesi sono convertiti, × 1,0139; non le potenze SAE lorde di cinque auto d'epoca, lasciate in hp); potenze SAE lorde × 0,85 (stima) |
| Peso, ripartizione | massa in ordine di marcia senza conducente + 75 kg di pilota (dal peso CEE, che ne comprende già uno di 75 kg, si tolgono); carichi statici per asse |
| Passo, carreggiate, altezza baricentro | trasferimenti di carico, momenti d'inerzia (da lunghezza, larghezza e posizione del motore) |
| Cx · S, ClA | resistenza e deportanza (ClA negativo = portanza, es. Cobra) |
| Gomme (misura e mescola) | raggio reale dalla sigla; classe di mescola → grip, rigidezza, finestra di temperatura; sfalsamento ant/post. Le gomme da corsa degli anni 60 sono tre classi: 1958-1964 (µ 1,15, stima), 1965-1967 (1,25, stima), 1968-1971 (1,35, da una misura a Weissach) |
| Freni | decelerazione massima per tecnologia (tamburi → carbonio) + deportanza; ripartizione dal baricentro |
| Trazione, differenziale | RWD / FWD / AWD con ripartizione, aperto / autobloccante / bloccato. L'autobloccante è uguale per tutte: 35% di bloccaggio, cioè la differenza di coppia tra le due ruote divisa per la somma, più 80 Nm di precarico |
| Cambio | rapporti e ponte pubblicati, usati così come sono, dove c'è una fonte (15 auto); altrimenti rapporti progressivi dalla velocità a fondo scala nell'ultima marcia (`topKmh`). Correggere la velocità massima dichiarata non cambia i rapporti. Tempo di cambiata per tipo |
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

Se cambia la fisica o la scheda di un'auto e i tempi si spostano, nello stesso commit va alzato
`PHYSICS_ERA` in `src/physicsEra.ts`: i record dei giocatori fatti prima restano, a parte, come
«vecchia fisica», e parte una tabella nuova.

Rigenerare dopo ogni modifica a fisica, IA o auto:

```bash
npm run cars:data     # misure, punteggi, giri → src/data/carData/ (qualche minuto; CARS=id,id solo alcune)
npm run cars:viewer   # galleria 3D → tools/car-viewer/ (index.html + cars.json)
npm run cars:docs     # la tabella «Tutte le auto» in fondo a questo documento
```

I due comandi girano con la configurazione dei generatori (`tools/vitest.gen.config.ts`),
separata da quella dei test: `npm test` non li esegue.

Le piste delle classifiche sono `RANKED_TRACKS` in `src/tracks.ts`: **tutti i 23 circuiti**
(Monaco, Monza e i 21 circuiti generati da OpenStreetMap). L'ordine del garage e le schede
delle auto usano invece solo `GARAGE_TRACKS`, cioè Monaco e Monza (un cittadino e una pista
veloce). (I file di `src/data/carData/` contengono anche il giro sull'anello di prova piatto, una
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
- la velocità massima simulata sta entro ±10% di quella reale (GT40 Mk II: −11%, vedi sotto), e lo 0-100 sta tra 0,75 e
  1,65 volte quello reale (vedi «Scostamenti noti»).

Un giro non pulito in classifica non va quindi letto come un tempo affidabile dell'auto
su quella pista.

## Scostamenti noti

- **0-100**: la simulazione parte da ferma senza «rollout» né fondo preparato. Le auto a
  trazione posteriore molto potenti e senza aiuti (Hellcat, Cobra, Viper) restano più lente
  del dato dichiarato. Al contrario, le storiche e alcune auto da corsa sono più rapide del
  dato d'epoca, perché la partenza è perfetta e non c'è un pilota umano.
- **Ford GT40 Mk II**: 297 km/h contro i 330 dichiarati. La resistenza pubblicata (423 kg a
  322 km/h) a 330 km/h chiede 400 kW alle ruote, e il motore ne dà 362: i due dati non stanno
  insieme, e la simulazione usa la resistenza.
- **Jaguar E-Type**: 221 km/h contro 241. Con il ponte 3,31 di serie, 6.000 giri in quarta sono
  225 km/h.
- **Koenigsegg Agera RS**: i 447 km/h sono dell'auto con il motore opzionale da 1.360 CV, non di
  quella simulata da 1.176.
- **Ferrari F2004 e F1-75**: la deportanza della F2004 (ClA 3,6) è una stima prudente. La
  tendenza pubblicata per l'intero schieramento (Autosport: Cl 3,2 a fine 2004 su circa 1,5 m²)
  darebbe circa 4,7, ma nessuna fonte trovata per le auto del 2003-2005 dà deportanza e resistenza
  insieme. L'unica coppia pubblicata vicina è quella della Ferrari F1-2000 (Peter Wright, letta in
  un forum: Cl 2,62 e Cd 0,94), di quattro anni prima. Il valore non è stato cambiato: il distacco
  tra le due auto può risultare più grande del vero.
- **Tenuta laterale**: resta il 3-4% sotto le prove su strada nelle auto moderne. Le auto con i
  motori alle singole ruote (Nevera, Plaid dietro) hanno il differenziale aperto: il torque
  vectoring non è simulato.
- **Mercedes G 63 6x6**: il terzo asse è disegnato, ma la fisica usa 2 assi con un passo
  equivalente (3,67 m).
- **Volkswagen Golf GTI Mk1**: la scheda dice 3,705 m di lunghezza contro i 3,725 pubblicati da
  Volkswagen (il disegno a linee usa questi ultimi), e anche la carreggiata (1,37 m) è da rivedere.
  Lasciati così apposta fino alla prossima revisione dei dati: la fisica li legge, e i tempi sul giro
  cambierebbero.
- **Ford Mustang Boss 302**: la scheda dell'auto ha una carreggiata di 1,48 m; quella di omologazione
  (FIA 1562) dà 1,549 davanti e 1,519 dietro. Rimandato apposta alla stessa revisione dei dati.
- **Shelby GT500**: la scheda dice 4,775 x 1,844 x 1,303 m, contro i 4,74 x 1,80 x 1,31 pubblicati e usati
  come riferimento dal disegno a linee. Rimandato apposta alla stessa revisione.
- **Porsche 959 Paris-Dakar**: gomme (235/85 R16, più alte di quelle che si vedono nelle fotografie
  del 1986), passo (2,30 m) e altezza (1,50 m) sono da rivedere. Rimandato apposta alla stessa revisione.
- **McLaren F1**: i 1.140 kg della scheda sono trattati come peso a secco (1.260 in simulazione): è da
  chiarire a quale definizione di peso corrisponde il dato. Rimandato apposta alla stessa revisione.
- **Ferrari LaFerrari**: la carreggiata (1,66 m, una sola per i due assi) è da rivedere. Rimandato
  apposta alla stessa revisione.
- **Porsche 956**: lunghezza (4,77 m), coppia (630 Nm) e massa (840 kg) sono da rivedere. Rimandato apposta
  alla stessa revisione.
- **Porsche 917K**: misure (4,138 x 2,033 x 0,94 m), carreggiata (1,57 m) e gomme sono da rivedere.
  Rimandato apposta alla stessa revisione.
- **Renault 5 Turbo 2**: carreggiata (1,42 m per i due assi, contro 1,346 e 1,474 di listino) e lettera di
  velocità della gomma anteriore (190/55 HR340) sono da rivedere. Rimandato apposta alla stessa revisione.
- **Lancia Delta Evoluzione**: le gomme (205/45 ZR16, oppure 205/50 ZR15 secondo l'anno) sono da rivedere.
  Rimandato apposta alla stessa revisione.
- **Toyota Supra MK4**: lunghezza (4,52 m), carreggiata (1,53 m) e gomme sono da rivedere, alla stessa revisione.
- **Mazda RX-7 FD**: carreggiata (1,45 m) e larghezza (1,76 m) sono da rivedere, alla stessa revisione.
- **Honda NSX**: lunghezza (4,405 m) e sbalzo anteriore (1,06 m) sono da rivedere, alla stessa revisione.
- **Mercedes-AMG One**: sbalzo anteriore (1,12 m) e carreggiata (1,70 m) sono da rivedere, alla stessa revisione.
- **Rimac Nevera**: larghezza e altezza (1.986 x 1.208 mm nel gioco, 2.052 x 1.240 sulla pagina del costruttore) e
  carreggiata (1,70 m) sono da rivedere, alla stessa revisione.
- **McLaren MP4/4**: altezza (0,84 m nel gioco, 0,94 in una fonte) e carreggiata (una sola per i due assi) sono da rivedere, alla stessa revisione.
- **Subaru Impreza 22B STI**: la carreggiata (1,51 m, contro 1,480 davanti e 1,500 dietro) è da rivedere, alla stessa revisione.
- **Shelby Cobra 427**: l'altezza (1,17 m nel gioco, 1,22-1,245 nelle fonti) è da rivedere, alla stessa revisione.
- **BMW M1 Procar**: larghezza (1,88 m), carreggiata (1,62 m) e lunghezza (4,5 m) sono da rivedere, alla stessa revisione: nessuna fonte pubblicata trovata, e con questa carreggiata le gomme escono dalla larghezza dichiarata.
- **Alpine A110**: lo sbalzo anteriore (0,93 m, contro circa 0,87 misurati sulle fotografie) è da rivedere, alla stessa revisione.
- **Lamborghini Miura SV**: carreggiata (1,43 m, contro 1,412 davanti e 1,541 dietro) e altezza (1,055 m) sono da rivedere, alla stessa revisione.
- **Audi Sport quattro S1 E2**: carreggiata (1,51 m, contro 1,465 davanti e 1,502 dietro) e sbalzo anteriore (1,15 m) sono da rivedere, alla stessa revisione.
- **Mitsubishi Lancer Evolution VI T.M.E.**: lo sbalzo anteriore (0,93 m) è da rivedere, alla stessa revisione.
- **Lotus Elise S1**: l'altezza (1,202 m, contro 1,148 in un'altra fonte) è da rivedere, alla stessa revisione.
- **Chevrolet Corvette C8 Z06**: l'altezza (1,226 m, contro 1,234 pubblicati) è da rivedere, alla stessa revisione.
- **Dodge Challenger Hellcat Redeye**: lunghezza (5,027 m), passo (2,946 m), carreggiata (1,64 m), sbalzo anteriore (1,06 m, contro circa 0,98 sulle fotografie) e massa (2.030 kg) sono da rivedere, alla stessa revisione.
- **Peugeot 905 Evo 1 Bis**: larghezza e altezza (1,98 x 1,03 m, contro 1,96 x 1,04 pubblicati), carreggiata (1,60 m) e sbalzo anteriore (1,10 m) sono da rivedere, alla stessa revisione.
- **Tesla Model S Plaid**: sbalzo anteriore (0,98 m, contro 0,961 pubblicati) e carreggiata (1,68 m) sono da rivedere, alla stessa revisione.
- **Koenigsegg Agera RS**: lo sbalzo anteriore (0,98 m, contro circa 0,885 misurati sulle fotografie) è da rivedere, alla stessa revisione.
- Dove i dati non sono pubblicati (coppia delle auto da corsa, ClA, altezza del baricentro) i
  valori sono stime, segnalate nelle note di ogni auto (`src/realCars/cars/`).

## Tutte le auto

Per ogni auto: dati simulati con quelli dichiarati tra parentesi; punteggi Acc / Vel / Man / Fre / Ade; giro del pilota automatico.
Tabella generata dai dati del gioco con `npm run cars:docs`: non modificarla a mano.

### Formula e competizioni

| Auto | Anno | CV | kg | 0-100 s | Vmax km/h | Acc | Vel | Man | Fre | Ade | Monaco | Monza |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Audi Sport Quattro S1 E2 | 1985 | 600 (600) | 1165 (1090) | 2.8 (3.1) | 227 (225) | 82 | 29 | 54 | 53 | 46 | 1:46.34 | 1:57.94 |
| Ferrari F1-75 | 2022 | 1001 (1000) | 798 (798) | 2.4 (2.6) | 323 (343) | 98 | 59 | 90 | 98 | 100 | 1:19.10 | 1:21.20 |
| Ferrari F2004 | 2004 | 878 (877) | 605 (605) | 2.4 (2.6) | 326 (350) | 97 | 61 | 95 | 92 | 91 | 1:23.50 | 1:25.57 |
| Ford GT40 Mk II | 1966 | 492 (492) | 1275 (1200) | 4.6 (4.2) | 297 (330) | 60 | 51 | 52 | 47 | 37 | 1:50.16 | 2:01.15 |
| Lancia Delta HF Integrale Evoluzione | 1992 | 210 (210) | 1415 (1300) | 6.9 (5.7) | 230 (220) | 27 | 30 | 43 | 34 | 28 | 2:07.06 | 2:24.78 |
| Lotus 79 | 1978 | 500 (500) | 655 (580) | 2.7 (3.2) | 276 (290) | 86 | 44 | 83 | 81 | 76 | 1:32.96 | 1:41.76 |
| McLaren MP4/4 | 1988 | 685 (685) | 615 (540) | 2.2 (2.8) | 312 (320) | 100 | 56 | 92 | 88 | 84 | 1:27.18 | 1:31.17 |
| Mercedes-Benz CLK GTR | 1997 | 600 (600) | 1075 (1000) | 2.6 (3.4) | 317 (320) | 86 | 58 | 66 | 69 | 65 | 1:36.19 | 1:44.24 |
| Peugeot 905 Evo 1 Bis | 1992 | 680 (680) | 825 (750) | 2.6 (2.8) | 322 (340) | 91 | 59 | 76 | 82 | 82 | 1:28.16 | 1:32.59 |
| Porsche 917K | 1970 | 600 (600) | 875 (800) | 2.8 (3) | 337 (340) | 86 | 64 | 62 | 56 | 48 | 1:43.09 | 1:48.70 |
| Porsche 956 | 1982 | 621 (620) | 915 (840) | 2.5 (3) | 335 (350) | 91 | 63 | 70 | 72 | 68 | 1:34.18 | 1:38.98 |

### Supercar e hypercar

| Auto | Anno | CV | kg | 0-100 s | Vmax km/h | Acc | Vel | Man | Fre | Ade | Monaco | Monza |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Bugatti Veyron Super Sport | 2010 | 1200 (1200) | 1913 (1838) | 2.5 (2.5) | 418 (431) | 92 | 90 | 46 | 45 | 35 | 1:51.30 | 1:55.82 |
| Ferrari F40 | 1987 | 478 (478) | 1325 (1100) | 3.5 (4.1) | 324 (324) | 69 | 60 | 44 | 34 | 30 | 1:55.66 | 2:04.24 |
| Ferrari LaFerrari | 2013 | 964 (963) | 1555 (1255) | 3.0 (2.6) | 353 (350) | 85 | 69 | 51 | 52 | 44 | 1:44.08 | 1:48.40 |
| Ferrari Testarossa | 1984 | 390 (390) | 1775 (1506) | 5.2 (5.8) | 294 (290) | 47 | 50 | 32 | 27 | 24 | 2:05.34 | 2:16.40 |
| Koenigsegg Agera RS | 2015 | 1176 (1176) | 1470 (1395) | 3.0 (3) | 428 (447) | 86 | 93 | 56 | 55 | 46 | 1:43.60 | 1:45.09 |
| Lamborghini Aventador SVJ | 2018 | 770 (770) | 1775 (1525) | 3.0 (2.8) | 352 (350) | 78 | 69 | 46 | 53 | 44 | 1:48.00 | 1:55.38 |
| McLaren F1 | 1992 | 627 (627) | 1335 (1140) | 3.9 (3.4) | 366 (372) | 69 | 73 | 48 | 32 | 29 | 1:55.74 | 2:02.18 |
| Mercedes-AMG One | 2022 | 1064 (1063) | 1770 (1695) | 2.3 (2.9) | 347 (352) | 93 | 67 | 50 | 55 | 47 | 1:45.04 | 1:48.70 |
| Pagani Zonda Cinque | 2009 | 678 (678) | 1375 (1210) | 3.3 (3.4) | 344 (350) | 76 | 66 | 57 | 55 | 47 | 1:44.30 | 1:51.38 |
| Porsche 918 Spyder | 2013 | 887 (887) | 1749 (1674) | 2.5 (2.6) | 340 (345) | 88 | 65 | 50 | 53 | 44 | 1:46.83 | 1:53.66 |
| Rimac Nevera | 2021 | 1915 (1914) | 2375 (2300) | 2.4 (1.97) | 410 (412) | 98 | 87 | 37 | 43 | 37 | 1:46.42 | 1:49.95 |

### Sportive stradali e GT

| Auto | Anno | CV | kg | 0-100 s | Vmax km/h | Acc | Vel | Man | Fre | Ade | Monaco | Monza |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Alpine A110 | 2017 | 252 (252) | 1178 (1103) | 4.5 (4.5) | 244 (250) | 51 | 34 | 48 | 37 | 35 | 1:56.77 | 2:11.90 |
| Audi RS6 (C5) | 2002 | 450 (450) | 1915 (1840) | 4.8 (4.9) | 245 (250) | 49 | 35 | 30 | 34 | 29 | 2:01.04 | 2:14.96 |
| BMW M3 E30 | 1986 | 200 (200) | 1275 (1200) | 7.0 (6.7) | 240 (235) | 27 | 33 | 36 | 25 | 23 | 2:09.84 | 2:25.46 |
| Chevrolet Corvette C8 Z06 | 2023 | 679 (679) | 1735 (1560) | 3.5 (2.9) | 316 (312) | 70 | 57 | 43 | 41 | 36 | 1:52.22 | 2:01.54 |
| Dodge Viper GTS | 1996 | 456 (456) | 1635 (1560) | 4.7 (4.1) | 298 (298) | 55 | 51 | 35 | 31 | 29 | 1:58.62 | 2:09.47 |
| Ferrari 348 TB | 1989 | 300 (300) | 1575 (1393) | 6.3 (5.6) | 284 (275) | 37 | 47 | 40 | 30 | 29 | 2:04.00 | 2:18.77 |
| Ferrari 550 Maranello | 1996 | 485 (485) | 1765 (1690) | 4.7 (4.4) | 314 (320) | 54 | 56 | 34 | 30 | 30 | 1:58.88 | 2:08.43 |
| Honda NSX | 1990 | 280 (280) | 1425 (1350) | 5.8 (5.7) | 279 (270) | 41 | 45 | 42 | 30 | 29 | 2:02.83 | 2:16.56 |
| Lotus Elise S1 | 1996 | 120 (120) | 800 (725) | 7.0 (5.9) | 208 (202) | 17 | 23 | 52 | 26 | 29 | 2:06.72 | 2:27.82 |
| Mazda RX-7 FD | 1992 | 255 (255) | 1335 (1260) | 5.6 (5.3) | 264 (255) | 41 | 41 | 39 | 30 | 29 | 2:02.86 | 2:16.88 |
| Nissan Skyline GT-R R34 | 1999 | 330 (280) | 1635 (1560) | 5.1 (4.9) | 269 (265) | 45 | 42 | 36 | 34 | 29 | 2:02.62 | 2:16.83 |
| Porsche 911 GT3 RS (992) | 2022 | 525 (525) | 1525 (1450) | 3.5 (3.2) | 296 (296) | 69 | 51 | 44 | 52 | 47 | 1:48.30 | 1:58.05 |
| Toyota Supra MK4 | 1993 | 330 (330) | 1640 (1565) | 5.9 (5.1) | 245 (250) | 42 | 35 | 36 | 31 | 29 | 2:02.00 | 2:15.66 |

### Muscle car e americane

| Auto | Anno | CV | kg | 0-100 s | Vmax km/h | Acc | Vel | Man | Fre | Ade | Monaco | Monza |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Chevrolet Camaro ZL1 1LE | 2018 | 659 (659) | 1825 (1750) | 4.2 (4) | 311 (290) | 62 | 56 | 44 | 45 | 40 | 1:50.08 | 2:00.18 |
| Dodge Challenger SRT Hellcat Redeye | 2019 | 808 (808) | 2105 (2030) | 5.3 (3.6) | 321 (327) | 54 | 59 | 35 | 39 | 32 | 1:56.98 | 2:04.53 |
| Ford Mustang Boss 302 | 1969 | 247 (290) | 1545 (1400) | 7.7 (6.9) | 191 (190) | 14 | 17 | 23 | 13 | 14 | 2:16.82 | 2:31.90 |
| Shelby Cobra 427 | 1965 | 361 (425) | 1135 (1060) | 6.2 (4.3) | 254 (265) | 43 | 37 | 30 | 17 | 14 | 2:10.86 | 2:20.22 |
| Shelby Mustang GT500 | 1967 | 302 (355) | 1675 (1750) | 7.6 (6.5) | 211 (212) | 27 | 24 | 21 | 13 | 14 | 2:15.30 | 2:28.34 |

### Rally e fuoristrada

| Auto | Anno | CV | kg | 0-100 s | Vmax km/h | Acc | Vel | Man | Fre | Ade | Monaco | Monza |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Lancia Stratos HF | 1974 | 190 (190) | 1055 (980) | 6.3 (6.8) | 231 (232) | 31 | 30 | 43 | 23 | 23 | 2:08.34 | 2:24.48 |
| Land Rover Defender 90 300Tdi | 1994 | 113 (113) | 1793 (1718) | 16.7 (18.6) | 137 (137) | 1 | 1 | 19 | 14 | 6 | 2:39.58 | 3:14.96 |
| Mercedes-Benz G 63 AMG 6x6 | 2013 | 544 (544) | 3925 (3850) | 7.3 (7.9) | 156 (160) | 16 | 6 | 10 | 16 | 4 | 2:26.74 | 2:46.85 |
| Mitsubishi Lancer Evolution VI T.M.E. | 2000 | 280 (280) | 1435 (1360) | 5.1 (4.4) | 247 (245) | 43 | 35 | 39 | 35 | 28 | 2:03.54 | 2:17.98 |
| Porsche 959 Paris-Dakar | 1986 | 400 (400) | 1525 (1260) | 5.2 (4.9) | 213 (210) | 48 | 24 | 20 | 15 | 11 | 2:18.29 | 2:26.54 |
| Subaru Impreza 22B STI | 1998 | 280 (280) | 1345 (1270) | 5.0 (5) | 246 (248) | 44 | 35 | 40 | 35 | 28 | 2:02.40 | 2:16.86 |

### Storiche e fuori dagli schemi

| Auto | Anno | CV | kg | 0-100 s | Vmax km/h | Acc | Vel | Man | Fre | Ade | Monaco | Monza |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| BMW M1 Procar | 1979 | 470 (470) | 1095 (1020) | 4.2 (4.5) | 303 (310) | 64 | 53 | 65 | 65 | 59 | 1:40.19 | 1:50.72 |
| De Tomaso Pantera | 1971 | 281 (330) | 1495 (1400) | 6.8 (5.9) | 255 (256) | 33 | 38 | 37 | 24 | 24 | 2:06.83 | 2:21.89 |
| Ferrari 250 GTO | 1962 | 300 (300) | 1025 (950) | 4.8 (6.1) | 283 (280) | 53 | 47 | 46 | 25 | 32 | 1:56.77 | 2:08.42 |
| Jaguar E-Type Series 1 | 1961 | 226 (265) | 1305 (1230) | 7.6 (7) | 221 (241) | 24 | 27 | 24 | 16 | 14 | 2:16.94 | 2:32.66 |
| Lamborghini Miura SV | 1971 | 385 (385) | 1368 (1245) | 4.8 (5.8) | 287 (290) | 52 | 48 | 36 | 24 | 22 | 2:01.82 | 2:13.41 |
| Mercedes-Benz 300 SL Gullwing | 1954 | 215 (215) | 1370 (1295) | 7.7 (9) | 234 (235) | 22 | 31 | 20 | 12 | 15 | 2:17.68 | 2:33.95 |
| Mini Cooper S | 1965 | 77 (77) | 710 (635) | 10.1 (11.5) | 157 (157) | 6 | 6 | 42 | 17 | 13 | 2:24.93 | 2:50.59 |
| Renault 5 Turbo 2 | 1983 | 160 (160) | 1045 (970) | 6.6 (7) | 202 (200) | 22 | 21 | 47 | 21 | 20 | 2:11.25 | 2:29.79 |
| Tesla Model S Plaid | 2021 | 1035 (1034) | 2235 (2160) | 2.4 (2.1) | 321 (322) | 91 | 59 | 38 | 41 | 36 | 1:49.06 | 1:55.73 |
| Volkswagen Golf GTI Mk1 | 1976 | 110 (110) | 885 (810) | 9.1 (9) | 183 (182) | 9 | 15 | 43 | 25 | 21 | 2:17.92 | 2:40.08 |
