# Le auto

Ci sono **<!--n:cars-->107<!--/--> auto leggendarie** reali in 6 categorie. Nel menu il garage le mette
**dalla più lenta alla più veloce** (somma dei giri IA a Monaco e Monza, `src/garage.ts`):
10 sono libere (`FREE_IDS`) e le altre si aprono una alla volta, ogni <!--n:cost-->9<!--/--> punti
(1 punto per km di giro valido, su qualsiasi pista; in gara i km valgono fino a 5 volte,
secondo arrivo e difficoltà).
Ogni auto è **un file**, `src/realCars/cars/<id>.ts`: la scheda tecnica (`spec`), che
`buildParams` (`src/realCars/spec.ts`) traduce in parametri fisici, il colore e i
testi inglesi. Nessun numero è inventato per il gameplay: prestazioni,
punteggi e tempi sul giro escono dalla simulazione.

## Aggiungere un'auto

1. `src/realCars/cars/<id>.ts`: si copia quello di un'auto simile e si riscrive tutto; il
   nome del file è l'`id` della scheda. I tipi (`CarSource` in `src/realCars/source.ts`)
   dicono che cosa manca.
2. `CARS=<id> npm run cars:data` scrive le sue misure in `src/data/carData/<id>.json`.
3. `npm run cars:docs` aggiorna la tabella qui sotto e i numeri nei documenti.
4. Il disegno a linee, che tutte le auto hanno: [MODELLI.md](MODELLI.md). Finché manca, il gioco mostra una forma provvisoria delle stesse misure.

Non ci sono elenchi da aggiornare: il posto nel garage, il costo delle auto, le classi dei
campionati e le classifiche si ricavano dai file. Due rami che aggiungono auto diverse
toccano file diversi; dopo l'unione basta rifare `npm run cars:docs`.

## Che cosa scarica il gioco

La build (`tools/carPlugin.ts`, con `src/realCars/pack.ts`) trasforma quei file in:

| Che cosa | Quando si scarica | Peso (gzip) |
|---|---|---|
| **indice**: id, nome, anno, categoria, giri a Monaco e Monza (`src/carIndex.ts`) | con il codice iniziale | circa 50 byte per auto |
| **un file per auto**: scheda, colore, testi, misure (`src/carFiles.ts`) | quando si mostra o si guida | circa 1,5 kB |
| **disegno a linee**, uno per auto (`src/render/lineModels.ts`) | con l'auto | 4-6 kB |
| **tabella dei giri** di tutte le auto su tutte le piste | classifiche e iscrizione a un campionato | circa 0,1 kB per auto |
| **crediti** dei modelli 3D | schermata CREDITI | meno di 1 kB |

Nel garage si scaricano l'auto mostrata e le due accanto, non tutte. Il service worker
conserva ogni file, quindi offline ci sono anche le auto mai aperte. Se un file non arriva
il gioco riprova una volta, poi lo dice dove l'auto doveva comparire; la gara mostra il
pannello di errore dell'avvio. Se manca solo il disegno, invece, si gioca lo stesso
([MODELLI.md](MODELLI.md), «Se il disegno non arriva»). Nessuna pagina può importare l'elenco completo
(`src/realCars/catalogue.ts`, per test e strumenti): lo controlla `tests/menuBundle.test.ts`.

`npm run perf` misura i dati di ogni pagina e lo scaricamento offline. I limiti sono per un
garage di 124 auto, tutte disegnate; `node tools/simGarage.mjs 124` costruisce quel garage
con copie delle auto di oggi, per provarlo, e con `--test` ci fa girare i test.

## Dalla scheda alla fisica

| Dato reale | Come entra nella simulazione |
|---|---|
| Potenza, coppia, regimi | curva di coppia (forma per aspirato / turbo / compressore / elettrico / ibrido) limitata dall'iperbole a potenza costante; potenze in CV metrici (gli hp SAE delle auto americane e inglesi sono convertiti, × 1,0139; non le potenze lorde di undici auto d'epoca, lasciate in hp); potenze lorde, SAE o JIS (Toyota AE86 e 2000GT), × 0,85 (stima) |
| Peso, ripartizione | massa in ordine di marcia senza conducente + 75 kg di pilota (dal peso CEE, che ne comprende già uno di 75 kg, si tolgono); carichi statici per asse |
| Passo, carreggiate, altezza baricentro | trasferimenti di carico, momenti d'inerzia (da lunghezza, larghezza e posizione del motore) |
| Cx · S, ClA | resistenza e deportanza (ClA negativo = portanza, es. Cobra) |
| Aspirazione dei ventilatori (solo Chaparral 2J) | deportanza costante in newton, uguale a ogni velocità e da fermi, non ridotta dalla scia; ripartizione tra gli assi stimata |
| Gomme (misura e mescola) | raggio reale dalla sigla; classe di mescola → grip, rigidezza, finestra di temperatura; sfalsamento ant/post. Le gomme da corsa degli anni 60 sono tre classi: 1958-1964 (µ 1,15, stima), 1965-1967 (1,25, stima), 1968-1971 (1,35, da una misura a Weissach) |
| Freni | decelerazione massima per tecnologia (tamburi → carbonio) + deportanza; ripartizione dal baricentro |
| Trazione, differenziale | RWD / FWD / AWD con ripartizione, aperto / autobloccante / bloccato. L'autobloccante è uguale per tutte: 35% di bloccaggio, cioè la differenza di coppia tra le due ruote divisa per la somma, più 80 Nm di precarico |
| Cambio | rapporti e ponte pubblicati, usati così come sono, dove c'è una fonte (74 auto; in altre 12 solo i rapporti, e il ponte viene da `topKmh`); altrimenti rapporti progressivi dalla velocità a fondo scala nell'ultima marcia (`topKmh`). Correggere la velocità massima dichiarata non cambia i rapporti. Tempo di cambiata per tipo |
| ABS, controllo trazione | solo se l'auto vera li aveva (in ASSETTO: «di serie», on, off) |
| Sospensioni | per tipo di auto (`src/realCars/suspension.ts`): corsa in su e in giù, tamponi, smorzamento, quota di rollio di ogni asse; frequenze di molleggio per categoria. Quasi tutte stime. Il fondo tocca la strada all'altezza da terra del disegno |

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
- **Toyota Sprinter Trueno AE86**: 0-100 in 10,0 s contro 8,5 e 196 km/h contro 200. I dati dichiarati sono
  dell'auto da esportazione (124 CV DIN); quella simulata è la giapponese, 130 CV lordi, circa 110 netti.
- **Toyota 2000GT**: 0-100 in 10,9 s contro 8,6 e 213 km/h contro 220. I 150 CV sono lordi (JIS), circa 127 netti. Road & Track,
  provandola, misurò 10,0 s da 0 a 60 mph (97 km/h) e 206 km/h: la simulazione è vicina alla prova, non ai dati dichiarati.
- **Nissan Skyline GT-R R32**: 264 km/h contro 251. La velocità dichiarata va con i 280 CV ufficiali; quella simulata ne ha circa 330, la
  potenza misurata al volano. Lo 0-100 è 5,1 s contro 5,4.
- **Toyota MR2 Turbo SW20**: 246 km/h contro 229. I 229 km/h sono la prova di Car and Driver (142 mph, una sola fonte), non un dato della casa; la
  simulazione usa il Cx più basso tra quelli pubblicati (0,31, contro 0,34). Lo 0-100 è 6,7 s: sicuri sono solo i 6,3 s di Car and Driver da 0 a
  60 mph (97 km/h), e la scheda mette un trattino.
- **Fiat 500 F**: 103 km/h contro i 95 dichiarati: la Fiat scriveva «oltre 95» e Quattroruote ne misurò 98,5. In
  simulazione arriva a 100 km/h in 59,6 s; nessuno 0-100 è stato pubblicato, e la scheda mette un trattino.
- **Citroën DS 19**: 159 km/h contro i 150 dichiarati (un'altra fonte dà 158). Nessuno 0-100 è stato pubblicato per
  questa versione, e la scheda mette un trattino: la simulazione dà 16,7 s; Car and Driver misurò 16,8 s da 0 a 60 mph (97 km/h).
  Le sospensioni idropneumatiche non sono simulate: qui ha molle normali molto morbide (0,9 Hz, stima), quindi l'altezza cambia con il
  carico. Mancano anche l'altezza regolabile, il servosterzo e la frenata ripartita secondo il carico.
- **Pagani Huayra**: 0-100 in 3,6 s contro 3,2 e 363 km/h contro 370. La simulazione parte senza «rollout». Le quattro alette mobili non sono
  simulate: resistenza (Cx 0,34) e deportanza (stima) sono fisse, senza freno aerodinamico né correzione del rollio.
- **Lamborghini Murciélago**: 0-100 in 4,2 s contro 3,8 e 336 km/h contro 330. In simulazione pesa 1.841 kg in ordine di marcia, contro i 1.650
  dichiarati; prese d'aria e alettone restano chiusi.
- **Bugatti Chiron**: 414 km/h contro 420, con la resistenza della modalità velocità massima anche in curva. Il freno aerodinamico
  e il passaggio da due a quattro turbine non sono simulati.
- **Ford Sierra RS500 Cosworth**: 0-100 in 6,3 s contro 6,0 e 243 km/h contro 248. Il carico dell'alettone (20 kg a 240 km/h) non è simulato.
- **Bugatti Type 35**: 176 km/h contro 177. Gomme e freni sono migliori dei veri: nessuna mescola del gioco è così vecchia, e i tamburi
  dell'auto erano comandati a cavo.
- **Triumph Spitfire Mk IV**: 161 km/h contro 153 e 0-100 in 14,7 s contro 15,5. Dei semiassi oscillanti posteriori si conta
  solo quanto rollio reggono; l'overdrive, che era a richiesta, non c'è.
- **DeLorean DMC-12**: 0-100 in 10,2 s contro 9,4 e 204 km/h contro 209. I dati dichiarati sono più
  ottimisti delle prove: Road & Track, nel dicembre 1981, misurò circa 10,5 s da 0 a 60 mph (97 km/h) e 175 km/h.
- **Dodge Charger R/T**: 188 km/h contro 198. I 375 CV sono lordi, circa 319 netti; con il
  ponte 3,54 i 5.500 giri del regime massimo (stimato) in quarta sono 192 km/h. I 198 km/h sono pubblicati per la R/T 440 del 1968. Nessuno
  0-100 è stato pubblicato, solo 6,5 s da 0 a 60 mph (97 km/h): la simulazione arriva a 100 km/h in 7,9 s.
- **Chevrolet Corvette C1**: 218 km/h contro 206. I 206 km/h vengono da una prova di Car Life, altre fonti danno 209 e 211; Cx (0,50) e area
  frontale sono stime, e in quarta la simulazione arriva quasi al regime massimo (stimato).
- **Honda S2000**: 251 km/h contro 241 e 0-100 in 6,8 s contro 6,2. Il Cx (0,38, capote chiusa) è una stima: nessun
  valore della Honda è stato trovato. Lo 0-100 parte da fermo senza «rollout».
- **Porsche 550 Spyder**: 212 km/h contro i 220 dichiarati da Porsche; Road & Track, provandola, ne misurò 196. Cx (0,40), area frontale e
  ponte sono stime. Nessuno 0-100 è stato pubblicato: la simulazione dà 8,6 s, Road & Track 8,2 s da 0 a 60 mph (97 km/h).
- **Pontiac GTO**: 180 km/h contro 183: con il ponte 4,11 è il regime massimo a fermarla. Nessuno 0-100 è stato pubblicato per il motore
  Tri-Power, e la scheda mette un trattino: la simulazione dà 7,4 s; Car Life misurò 5,8 s da 0 a 60 mph (97 km/h). I 360 CV sono lordi, circa 306 netti.
- **Fiat Uno Turbo i.e.**: 0-100 in 9,0 s contro 7,7, il dato della Fiat. La simulazione parte da ferma senza «rollout», e l'auto ha
  la trazione anteriore con il differenziale aperto. La velocità massima è 209 km/h contro 204.
- **Buick GNX**: 196 km/h contro 200 e 0-100 in 6,6 s; Car and Driver misurò 4,7 s da 0 a 60 mph (97 km/h), e la scheda mette un trattino. La potenza simulata è quella
  dichiarata, 280 CV, che più fonti dicono più bassa del vero (oltre 300), e la simulazione parte da ferma senza «rollout».
- **Lada Niva (VAZ-2121)**: 0-100 in 18,4 s contro 23 (due fonti; un'altra dà 20). La simulazione parte perfetta e cambia in fretta, e
  gli attriti dei due assali e del riduttore sono quelli di ogni auto integrale. La velocità massima è 134 km/h contro 132.
- **Lotus 49C**: potenza, passo, lunghezza, carreggiate e peso sono quelli pubblicati per la 49B del 1969, da cui deriva: nessuna fonte ne dà
  di propri. La velocità massima non è pubblicata: la fisica parte da una stima di 280 km/h, la scheda mostra un
  trattino (`vmaxEstimated` nella scheda tecnica); in simulazione 275.
- **Trabant 601**: 111 km/h contro 105 (la fabbrica scriveva 100; altre fonti danno 107 e 108). L'unico 0-100 trovato, 21 s, non sta insieme ai
  22,5 s pubblicati da 0 a 80 km/h, e la scheda mette un trattino: la simulazione dà 32,6 s. La ruota libera in quarta non è simulata.
- **Porsche Taycan Turbo S**: 0-100 in 3,3 s contro 2,8. La simulazione ha un solo cambio per le quattro ruote e usa il rapporto lungo, 8,05:1:
  manca la prima corta del motore posteriore, e la partenza è senza «rollout». I 761 CV, che la Porsche vera dà solo in partenza, qui restano sempre.
- **Saab 99**: 0-100 in 12,9 s contro 15 e 162 km/h contro 153. I 15 s sono di una sola fonte, per la 99 L del 1973 con lo stesso motore, che dà
  anche 160 km/h; un'altra dà 13,3 s da 0 a 60 mph (97 km/h). In simulazione la partenza è perfetta.
- **Volvo 240 Turbo**: 198 km/h contro 190; per il museo della Volvo sono «quasi 200». Il Cx (0,44) e l'area frontale sono stime. Lo 0-100
  torna: 9,0 s contro 9.
- **Chevrolet Chevelle SS 396**: nessuno 0-100 è stato pubblicato, e la scheda mette un trattino: la simulazione dà 7,5 s; Car Life misurò 6,8 s da
  0 a 60 mph (97 km/h) su un El Camino automatico con lo stesso motore. I 350 CV sono lordi, circa 298 netti.
- **Ford Model T**: 72 km/h contro 68 (altre fonti danno 72, e circa 64). Non arriva a 100 km/h: la scheda mette un trattino sia allo
  0-100 sia alla frenata da 100 a 0, come per ogni auto che non ci arriva. Gomme e freni sono migliori dei veri: nessuna mescola del gioco è così vecchia, e
  qui frenano quattro tamburi, mentre l'auto vera aveva un nastro sul cambio per le sole ruote posteriori. Non sono simulati il cambio
  epicicloidale a pedali, la retromarcia usata come freno, l'accensione a mano e la benzina che per gravità non arriva al motore nelle salite più ripide.
  In partenza la frizione tiene il motore al massimo a 0,9 volte il regime massimo (`launchClutchRpm` in `src/physics/car.ts`): il limite agisce su questa auto soltanto.
- **Willys MB Jeep**: 108 km/h contro 105. Nessuno 0-100 è stato pubblicato, e la scheda mette un trattino: la simulazione dà 30,4 s. Non sono
  simulate la trazione anteriore, che si innesta a mano e su asfalto resta staccata, e le marce ridotte.
- **Hummer H1**: 144 km/h contro 134: Cx (0,7, da una sola fonte) e area frontale (stima) possono essere ottimisti. Sono pubblicati solo tempi da
  0 a 60 mph (97 km/h), 18 e 16 s, e la scheda mette un trattino: la simulazione arriva a 100 km/h in 18,1 s. Le marce ridotte non sono simulate.
- **Tesla Cybertruck**: 178 km/h contro 180. I tempi trovati (4,3 e 4,4 s da 0 a 100 km/h, 4,1 s da 0 a 60 mph) si sono visti solo nei risultati di una
  ricerca, il primo con una nota non letta, e la scheda mette un trattino: la simulazione dà 4,7 s, senza «rollout». Le ruote posteriori sterzanti non sono
  simulate, e le sospensioni ad aria restano all'altezza media.
- **Mercedes-Benz SLR McLaren**: 327 km/h contro 334 e 0-100 in 4,1 s contro 3,8. Il rapporto al ponte non è stato trovato: è una stima. L'alettone mobile,
  che in frenata fa da freno aerodinamico, non è simulato.
- **Jaguar XJ220**: 330 km/h contro 341,7, misurati a Nardò, e 0-100 in 4,0 s contro 3,8. Area frontale e deportanza sono stime; la deportanza
  scelta sta tra i 270 e i 318 kg a 322 km/h di due fonti, e i circa 1.360 kg che si leggono altrove non sono usati.
- **Chaparral 2J**: la deportanza dei ventilatori è la stessa a ogni velocità (9.875 N) e cala fino a zero se l'auto si alza dai 4 agli 8 cm (stime). Mancano
  la bandella che si stacca da un lato solo, il guasto del motore dei ventilatori e la deportanza della carrozzeria, che non è pubblicata. I 330 km/h di partenza
  sono una stima, e la scheda mostra un trattino (`vmaxEstimated`); in simulazione 336 km/h e 0-100 in 2,0 s, mai pubblicato. In curva tiene 1,64 g a 72 km/h, contro gli 1,7 della prova dell'epoca.
- **Mazda MX-5 (NA)**: 0-100 in 10,0 s contro 8,8 e 191 km/h contro 195. La simulazione parte senza «rollout» e usa il Cx a capote abbassata
  (0,44, da una sola fonte; 0,38 con la capote). Altre fonti danno 185 km/h.
- **Senza 0-100 dichiarato**: la scheda mostra come dichiarato solo un dato pubblicato, mai una stima, altrimenti un trattino. Oltre a Fiat 500 F,
  Citroën DS 19 e Audi R18 valgono così Bugatti Type 35, Ford Model T (che a 100 km/h non arriva), Willys MB Jeep, Lotus 49C, Ferrari F1-75, Porsche 917K, Chaparral 2J e Porsche 959 Paris-Dakar,
  e, dove sono pubblicati solo tempi da 0 a 60 mph (97 km/h), Chevrolet Corvette C1, Porsche 550 Spyder, Ferrari 250 GTO, Dodge Charger R/T,
  Ford Mustang Convertible, Buick GNX, Toyota MR2 Turbo SW20, Lotus Seven S3, Pontiac GTO, Chevrolet Chevelle SS 396 e Hummer H1; per la Tesla Cybertruck i dati trovati non sono stati letti alla fonte; per la
  Trabant 601 l'unico dato trovato non sta insieme agli altri, e per la Giulia Sprint GTA Corsa lo 0-100 era una stima.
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
- **Mercedes 300 SL**: 221 km/h contro 235. Con il ponte 3,64 di serie, 6.400 giri in quarta sono
  225 km/h: la velocità dichiarata è di un'auto con un ponte più lungo.
- **McLaren F1**: nel disegno il muso è 1,04 m davanti all'asse e la coda 0,57 m dietro, come nelle fotografie; McLaren
  dà 0,97 e 0,60 (la scheda e la fisica usano questi).
- **Porsche 956**: l'auto vera correva con l'asse posteriore bloccato, qui ha l'autobloccante. Il pilota
  automatico non sa guidare un asse bloccato (perde dal 4 al 22% sul giro con le quattro auto provate), e i tempi di riferimento e
  gli avversari sarebbero falsi. Da rivedere anche lunghezza (4,77 m), coppia (630 Nm) e massa (840 kg).
- **Audi R18 e-tron quattro**: è simulato solo il diesel (510 CV, trazione posteriore). I 150 kW elettrici alle ruote
  anteriori, permessi solo sopra i 120 km/h, e la ricarica del volano in frenata non ci sono: all'uscita delle curve veloci l'auto
  vera era più rapida. 315 km/h contro 325; in simulazione 0-100 in 3,0 s, nessuno è stato pubblicato.
- **Misure ancora da confermare**, con il valore usato nel gioco:
  - Porsche 959 Paris-Dakar: gomme (235/85 R16) e altezza (1,50 m);
  - Porsche 917K: carreggiata (1,57 m) e gomme;
  - Renault 5 Turbo 2: lettera di velocità della gomma anteriore (190/55 HR340);
  - Toyota Supra MK4: lunghezza (4,52 m), carreggiata (1,53 m) e gomme;
  - Mazda RX-7 FD: larghezza (1,76 m);
  - Mercedes-AMG One: sbalzo anteriore (1,12 m) e carreggiata (1,70 m);
  - Rimac Nevera: carreggiata (1,70 m);
  - BMW M1 Procar: larghezza (1,88 m), carreggiata (1,62 m) e lunghezza (4,5 m): nessuna fonte pubblicata, e le gomme escono dalla larghezza dichiarata;
  - Lamborghini Miura SV: altezza (1,055 m);
  - Audi Sport quattro S1 E2: carreggiata (1,51 m, contro 1,465 davanti e 1,502 dietro);
  - Mitsubishi Lancer Evolution VI T.M.E.: sbalzo anteriore (0,93 m);
  - Chevrolet Corvette C8 Z06: altezza (1,226 m, contro 1,234 pubblicati);
  - Dodge Challenger Hellcat Redeye: passo (2,946 m), sbalzo anteriore (1,06 m, contro circa 0,98 sulle fotografie) e massa (2.030 kg);
  - Dodge Charger R/T: sbalzo anteriore (1,00 m);
  - Audi quattro: carreggiata posteriore (1,494 m, probabilmente con i cerchi più larghi venuti dopo), che entra nella media usata dalla fisica (1,455 m);
  - Lamborghini Huracán LP 610-4: coppia alle ruote anteriori (30%, da una sola fonte) e sbalzo anteriore (1,07 m);
  - Porsche 911 Turbo 3.0 (930): rapporto al ponte (4,22, contro 4,00 di una fonte);
  - Audi R18 e-tron quattro: passo (2,95 m, contro 3,016 stimati da una fonte prima della presentazione), carreggiata (1,63 m) e sbalzo anteriore (0,96 m);
  - Porsche 550 Spyder: rapporti del cambio e massa in ordine di marcia (685 kg), da una fonte sola; Cd (0,40) e ponte (circa 4,5), stimati;
  - Peugeot 905 Evo 1 Bis: sbalzo anteriore (1,10 m);
  - Tesla Model S Plaid: sbalzo anteriore (0,98 m, contro 0,961 pubblicati).
- Dove i dati non sono pubblicati (coppia delle auto da corsa, ClA, altezza del baricentro) i
  valori sono stime, segnalate nelle note di ogni auto (`src/realCars/cars/`).

## Tutte le auto

Per ogni auto: dati simulati con quelli dichiarati tra parentesi; punteggi Acc / Vel / Man / Fre / Ade; giro del pilota automatico.
Tabella generata dai dati del gioco con `npm run cars:docs`: non modificarla a mano.

### Formula e competizioni

| Auto | Anno | CV | kg | 0-100 s | Vmax km/h | Acc | Vel | Man | Fre | Ade | Monaco | Monza |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Audi R18 e-tron quattro | 2012 | 510 (510) | 975 (900) | 3.0 (—) | 314 (325) | 81 | 57 | 74 | 73 | 74 | 1:34.19 | 1:41.81 |
| Audi Sport Quattro S1 E2 | 1985 | 600 (600) | 1165 (1090) | 2.8 (3.1) | 229 (225) | 81 | 29 | 54 | 53 | 47 | 1:45.38 | 1:57.33 |
| Chaparral 2J | 1970 | 771 (771) | 996 (820) | 2.0 (—) | 336 (—) | 96 | 63 | 79 | 90 | 68 | 1:29.42 | 1:38.56 |
| Ferrari F1-75 | 2022 | 1001 (1000) | 798 (798) | 2.4 (—) | 323 (343) | 98 | 59 | 87 | 97 | 100 | 1:18.99 | 1:21.26 |
| Ferrari F2004 | 2004 | 865 (865) | 605 (605) | 2.4 (2.6) | 325 (350) | 97 | 60 | 94 | 91 | 91 | 1:23.04 | 1:25.71 |
| Ford GT40 Mk II | 1966 | 492 (492) | 1275 (1200) | 4.5 (4.2) | 297 (330) | 59 | 51 | 52 | 47 | 37 | 1:50.34 | 2:01.95 |
| Lancia Delta HF Integrale Evoluzione | 1992 | 210 (210) | 1375 (1300) | 6.7 (5.7) | 233 (220) | 28 | 31 | 43 | 34 | 28 | 2:06.91 | 2:23.95 |
| Lotus 49C | 1970 | 436 (436) | 615 (540) | 2.8 (—) | 275 (—) | 83 | 44 | 74 | 62 | 54 | 1:42.05 | 1:50.72 |
| Lotus 79 | 1978 | 487 (487) | 655 (580) | 2.4 (3.2) | 275 (290) | 90 | 44 | 83 | 80 | 77 | 1:32.08 | 1:40.90 |
| McLaren MP4/4 | 1988 | 685 (685) | 615 (540) | 2.2 (2.8) | 312 (320) | 100 | 56 | 91 | 88 | 84 | 1:26.26 | 1:31.18 |
| Mercedes-Benz CLK GTR | 1997 | 600 (600) | 1075 (1000) | 2.7 (3.4) | 317 (320) | 86 | 58 | 65 | 69 | 65 | 1:35.79 | 1:44.14 |
| Peugeot 905 Evo 1 Bis | 1992 | 680 (680) | 825 (750) | 2.6 (2.8) | 322 (340) | 91 | 59 | 75 | 81 | 83 | 1:28.00 | 1:32.51 |
| Porsche 917K | 1970 | 600 (600) | 875 (800) | 2.8 (—) | 337 (340) | 86 | 64 | 62 | 56 | 48 | 1:42.86 | 1:48.61 |
| Porsche 956 | 1982 | 620 (620) | 915 (840) | 2.5 (3) | 335 (350) | 92 | 63 | 68 | 72 | 68 | 1:33.71 | 1:38.85 |

### Supercar e hypercar

| Auto | Anno | CV | kg | 0-100 s | Vmax km/h | Acc | Vel | Man | Fre | Ade | Monaco | Monza |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Audi R8 V10 plus | 2015 | 610 (610) | 1630 (1555) | 3.4 (3.2) | 335 (330) | 71 | 63 | 46 | 43 | 36 | 1:53.76 | 2:02.69 |
| Bugatti Chiron | 2016 | 1500 (1500) | 2070 (1995) | 2.6 (2.5) | 414 (420) | 90 | 89 | 42 | 44 | 36 | 1:51.22 | 1:55.31 |
| Bugatti Veyron Super Sport | 2010 | 1200 (1200) | 1913 (1838) | 2.5 (2.5) | 421 (431) | 91 | 91 | 45 | 44 | 36 | 1:50.88 | 1:55.42 |
| Ferrari F40 | 1987 | 478 (478) | 1325 (1100) | 3.9 (4.1) | 324 (324) | 66 | 60 | 44 | 34 | 31 | 1:55.73 | 2:04.10 |
| Ferrari LaFerrari | 2013 | 964 (963) | 1555 (1255) | 3.0 (2.9) | 353 (350) | 84 | 69 | 50 | 51 | 46 | 1:43.54 | 1:48.10 |
| Ferrari Testarossa | 1984 | 390 (390) | 1775 (1506) | 5.2 (5.8) | 294 (290) | 47 | 50 | 32 | 27 | 24 | 2:05.31 | 2:16.42 |
| Jaguar XJ220 | 1992 | 550 (550) | 1545 (1470) | 4.0 (3.8) | 330 (341.7) | 64 | 62 | 39 | 37 | 33 | 1:55.66 | 2:03.66 |
| Koenigsegg Agera RS | 2015 | 1176 (1176) | 1470 (1395) | 3.0 (3) | 428 (447) | 86 | 93 | 55 | 55 | 47 | 1:43.12 | 1:44.67 |
| Lamborghini Aventador SVJ | 2018 | 770 (770) | 1775 (1525) | 3.0 (2.8) | 352 (350) | 78 | 69 | 46 | 52 | 45 | 1:47.68 | 1:55.90 |
| Lamborghini Countach LP 400 | 1974 | 375 (375) | 1375 (1065) | 5.4 (5.4) | 284 (288) | 47 | 47 | 38 | 24 | 24 | 2:03.52 | 2:15.44 |
| Lamborghini Huracán LP 610-4 | 2014 | 610 (610) | 1628 (1422) | 3.4 (3.2) | 328 (325) | 70 | 61 | 45 | 43 | 36 | 1:53.78 | 2:03.33 |
| Lamborghini Murciélago | 2001 | 580 (580) | 1916 (1650) | 4.2 (3.8) | 336 (330) | 60 | 64 | 42 | 39 | 35 | 1:55.42 | 2:05.06 |
| McLaren F1 | 1992 | 627 (627) | 1215 (1140) | 3.9 (3.4) | 365 (372) | 70 | 73 | 50 | 32 | 31 | 1:54.75 | 2:00.94 |
| Mercedes-AMG One | 2022 | 1064 (1063) | 1770 (1695) | 2.3 (2.9) | 347 (352) | 93 | 67 | 49 | 55 | 48 | 1:44.48 | 1:48.38 |
| Mercedes-Benz SLR McLaren | 2003 | 626 (626) | 1768 (1693) | 4.1 (3.8) | 327 (334) | 63 | 61 | 39 | 41 | 35 | 1:52.96 | 2:02.78 |
| Pagani Huayra | 2011 | 730 (730) | 1525 (1350) | 3.6 (3.2) | 363 (370) | 74 | 72 | 48 | 46 | 39 | 1:49.10 | 1:55.39 |
| Pagani Zonda Cinque | 2009 | 678 (678) | 1375 (1210) | 3.3 (3.4) | 344 (350) | 76 | 66 | 56 | 55 | 49 | 1:43.92 | 1:51.09 |
| Porsche 918 Spyder | 2013 | 887 (887) | 1749 (1674) | 2.5 (2.6) | 340 (345) | 87 | 65 | 49 | 52 | 45 | 1:46.26 | 1:53.33 |
| Rimac Nevera | 2021 | 1915 (1914) | 2375 (2300) | 2.4 (1.97) | 410 (412) | 98 | 87 | 38 | 43 | 40 | 1:45.62 | 1:49.06 |

### Sportive stradali e GT

| Auto | Anno | CV | kg | 0-100 s | Vmax km/h | Acc | Vel | Man | Fre | Ade | Monaco | Monza |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Alfa Romeo 8C Competizione | 2007 | 450 (450) | 1660 (1585) | 4.4 (4.2) | 293 (292) | 56 | 50 | 42 | 37 | 34 | 1:55.81 | 2:08.02 |
| Alpine A110 | 2017 | 252 (252) | 1178 (1103) | 4.6 (4.5) | 244 (250) | 51 | 34 | 49 | 37 | 35 | 1:57.02 | 2:13.09 |
| Audi quattro | 1980 | 200 (200) | 1365 (1290) | 7.0 (7.1) | 224 (222) | 23 | 28 | 32 | 28 | 24 | 2:09.94 | 2:28.46 |
| Audi RS6 (C5) | 2002 | 450 (450) | 1915 (1840) | 4.8 (4.9) | 245 (250) | 49 | 35 | 31 | 34 | 30 | 2:00.64 | 2:14.59 |
| BMW M1 | 1978 | 277 (277) | 1375 (1300) | 5.8 (5.6) | 257 (262) | 39 | 38 | 38 | 24 | 24 | 2:06.35 | 2:20.42 |
| BMW M3 E30 | 1986 | 200 (200) | 1275 (1200) | 7.0 (6.7) | 240 (235) | 27 | 33 | 36 | 25 | 23 | 2:09.84 | 2:25.46 |
| Chevrolet Corvette C8 Z06 | 2023 | 679 (679) | 1735 (1560) | 3.5 (2.9) | 316 (314) | 70 | 57 | 43 | 40 | 37 | 1:51.78 | 2:01.41 |
| Dodge Viper GTS | 1996 | 456 (456) | 1635 (1560) | 4.7 (4.1) | 298 (298) | 55 | 51 | 35 | 31 | 29 | 1:58.62 | 2:09.50 |
| Ferrari 348 TB | 1989 | 300 (300) | 1575 (1393) | 6.3 (5.6) | 284 (275) | 37 | 47 | 40 | 30 | 29 | 2:03.98 | 2:18.77 |
| Ferrari 550 Maranello | 1996 | 485 (485) | 1765 (1690) | 4.7 (4.4) | 314 (320) | 54 | 56 | 33 | 30 | 30 | 1:58.83 | 2:08.48 |
| Ford Sierra RS500 Cosworth | 1987 | 227 (227) | 1282 (1207) | 6.3 (6) | 243 (248) | 33 | 34 | 35 | 26 | 23 | 2:08.38 | 2:22.99 |
| Honda NSX | 1990 | 280 (280) | 1425 (1350) | 5.8 (5.7) | 279 (270) | 41 | 45 | 41 | 29 | 29 | 2:02.80 | 2:16.56 |
| Honda S2000 | 1999 | 240 (240) | 1335 (1260) | 6.8 (6.2) | 251 (241) | 31 | 36 | 42 | 29 | 31 | 2:04.93 | 2:21.55 |
| Lotus Elise S1 | 1996 | 120 (120) | 800 (725) | 7.0 (5.9) | 208 (202) | 17 | 23 | 52 | 26 | 29 | 2:06.61 | 2:27.79 |
| Mazda MX-5 (NA) | 1990 | 115 (115) | 1030 (955) | 10.0 (8.8) | 191 (195) | 7 | 17 | 43 | 26 | 29 | 2:13.15 | 2:38.40 |
| Mazda RX-7 FD | 1992 | 255 (255) | 1335 (1260) | 5.6 (5.3) | 264 (255) | 41 | 41 | 39 | 30 | 30 | 2:02.82 | 2:16.86 |
| Nissan GT-R R35 | 2007 | 480 (480) | 1815 (1740) | 3.8 (3.6) | 309 (310) | 62 | 55 | 40 | 39 | 35 | 1:55.39 | 2:07.20 |
| Nissan Skyline GT-R R32 | 1989 | 330 (280) | 1505 (1430) | 5.1 (5.4) | 264 (251) | 46 | 40 | 39 | 33 | 31 | 2:01.23 | 2:15.84 |
| Nissan Skyline GT-R R34 | 1999 | 330 (280) | 1635 (1560) | 5.1 (4.9) | 269 (265) | 45 | 42 | 37 | 33 | 31 | 2:01.33 | 2:15.70 |
| Porsche 911 GT3 RS (992) | 2022 | 525 (525) | 1525 (1450) | 3.5 (3.2) | 299 (296) | 68 | 52 | 44 | 51 | 48 | 1:48.72 | 1:59.34 |
| Porsche 911 Turbo 3.0 (930) | 1975 | 260 (260) | 1270 (1140) | 5.7 (5.5) | 248 (250) | 40 | 36 | 31 | 23 | 24 | 2:05.62 | 2:20.14 |
| Porsche Taycan Turbo S | 2019 | 762 (761) | 2370 (2295) | 3.3 (2.8) | 262 (260) | 74 | 40 | 38 | 42 | 36 | 1:51.07 | 2:00.06 |
| Toyota MR2 Turbo SW20 | 1993 | 203 (203) | 1385 (1310) | 6.7 (—) | 246 (229) | 30 | 35 | 42 | 30 | 29 | 2:05.15 | 2:22.62 |
| Toyota Sprinter Trueno AE86 | 1983 | 111 (130) | 1015 (940) | 10.0 (8.5) | 196 (200) | 7 | 19 | 39 | 18 | 22 | 2:17.97 | 2:40.72 |
| Toyota Supra MK4 | 1993 | 330 (330) | 1640 (1565) | 5.9 (5.1) | 245 (250) | 42 | 35 | 35 | 30 | 29 | 2:02.00 | 2:15.68 |
| Volvo 240 Turbo | 1982 | 155 (155) | 1380 (1305) | 9.0 (9) | 198 (190) | 10 | 19 | 30 | 22 | 21 | 2:15.50 | 2:37.52 |

### Muscle car e americane

| Auto | Anno | CV | kg | 0-100 s | Vmax km/h | Acc | Vel | Man | Fre | Ade | Monaco | Monza |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Buick GNX | 1987 | 280 (280) | 1683 (1608) | 6.6 (—) | 196 (200) | 19 | 19 | 26 | 22 | 21 | 2:09.63 | 2:25.90 |
| Chevrolet Camaro ZL1 1LE | 2018 | 659 (659) | 1825 (1750) | 4.2 (4) | 311 (306) | 62 | 56 | 43 | 45 | 41 | 1:50.05 | 2:00.13 |
| Chevrolet Chevelle SS 396 | 1968 | 298 (350) | 1774 (1699) | 7.5 (—) | 196 (195) | 15 | 19 | 19 | 11 | 14 | 2:15.78 | 2:29.90 |
| Chevrolet Corvette C1 | 1961 | 268 (315) | 1452 (1377) | 7.3 (—) | 218 (206) | 27 | 26 | 25 | 13 | 15 | 2:14.03 | 2:28.69 |
| Dodge Challenger SRT Hellcat Redeye | 2019 | 808 (808) | 2105 (2030) | 5.3 (3.6) | 329 (327) | 54 | 61 | 34 | 39 | 32 | 1:57.02 | 2:04.45 |
| Dodge Charger R/T | 1969 | 319 (375) | 1795 (1720) | 7.9 (—) | 188 (198) | 14 | 16 | 18 | 11 | 14 | 2:15.84 | 2:29.60 |
| Ford Mustang Boss 302 | 1969 | 247 (290) | 1572 (1497) | 7.7 (6.9) | 194 (190) | 14 | 18 | 23 | 13 | 15 | 2:16.77 | 2:32.05 |
| Ford Mustang Convertible | 1965 | 231 (271) | 1435 (1252) | 7.7 (—) | 191 (187) | 14 | 17 | 25 | 11 | 14 | 2:16.05 | 2:31.26 |
| Pontiac GTO | 1965 | 306 (360) | 1688 (1613) | 7.4 (—) | 180 (183) | 15 | 14 | 19 | 11 | 14 | 2:15.52 | 2:30.78 |
| Shelby Cobra 427 | 1965 | 361 (425) | 1135 (1060) | 6.2 (4.3) | 254 (265) | 43 | 37 | 30 | 17 | 14 | 2:10.77 | 2:20.27 |
| Shelby Mustang GT500 | 1967 | 302 (355) | 1675 (1529) | 7.6 (6.5) | 210 (212) | 27 | 24 | 21 | 13 | 14 | 2:15.42 | 2:28.34 |

### Rally e fuoristrada

| Auto | Anno | CV | kg | 0-100 s | Vmax km/h | Acc | Vel | Man | Fre | Ade | Monaco | Monza |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Hummer H1 | 2000 | 198 (198) | 3291 (3216) | 18.1 (—) | 144 (134) | 1 | 2 | 19 | 15 | 9 | 2:40.94 | 3:12.50 |
| Lada Niva (VAZ-2121) | 1977 | 78 (78) | 1225 (1150) | 18.4 (23) | 134 (132) | 1 | 1 | 26 | 14 | 10 | 2:39.06 | 3:15.60 |
| Lancia Stratos HF | 1974 | 190 (190) | 1055 (980) | 6.2 (6.8) | 226 (232) | 33 | 28 | 42 | 22 | 23 | 2:08.08 | 2:23.50 |
| Land Rover Defender 90 300Tdi | 1994 | 113 (113) | 1793 (1718) | 16.7 (18.6) | 137 (137) | 1 | 1 | 19 | 13 | 7 | 2:39.46 | 3:14.78 |
| Mercedes-Benz G 63 AMG 6x6 | 2013 | 544 (544) | 3850 (3775) | 7.3 (7.9) | 156 (160) | 16 | 6 | 11 | 15 | 4 | 2:27.07 | 2:47.52 |
| Mitsubishi Lancer Evolution VI T.M.E. | 2000 | 280 (280) | 1435 (1360) | 5.4 (4.6) | 245 (241) | 41 | 35 | 39 | 34 | 29 | 2:03.15 | 2:17.65 |
| Porsche 959 Paris-Dakar | 1986 | 400 (400) | 1525 (1260) | 5.3 (—) | 213 (210) | 47 | 24 | 20 | 15 | 11 | 2:18.08 | 2:26.43 |
| Subaru Impreza 22B STI | 1998 | 280 (280) | 1345 (1270) | 5.1 (5) | 240 (248) | 44 | 33 | 39 | 35 | 29 | 2:02.02 | 2:16.03 |
| Willys MB Jeep | 1943 | 55 (55) | 1188 (1113) | 30.4 (—) | 108 (105) | 1 | 1 | 28 | 9 | 8 | 2:49.74 | 3:32.32 |

### Storiche e fuori dagli schemi

| Auto | Anno | CV | kg | 0-100 s | Vmax km/h | Acc | Vel | Man | Fre | Ade | Monaco | Monza |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Alfa Romeo Giulia Sprint GTA Corsa | 1966 | 170 (170) | 835 (760) | 5.9 (—) | 222 (220) | 32 | 27 | 55 | 24 | 35 | 2:00.88 | 2:19.57 |
| Alpine Berlinette 1600 SC (A110) | 1973 | 127 (127) | 785 (710) | 7.2 (8) | 207 (209) | 24 | 22 | 40 | 18 | 25 | 2:08.98 | 2:26.50 |
| Aston Martin DB5 | 1964 | 240 (282) | 1540 (1465) | 7.4 (8) | 234 (233) | 23 | 31 | 21 | 15 | 14 | 2:16.74 | 2:32.11 |
| BMW M1 Procar | 1979 | 470 (470) | 1095 (1020) | 4.2 (4.5) | 303 (310) | 64 | 53 | 65 | 65 | 59 | 1:40.08 | 1:50.74 |
| Bugatti Type 35 | 1924 | 91 (91) | 825 (750) | 10.7 (—) | 176 (177) | 5 | 12 | 45 | 11 | 12 | 2:21.63 | 2:45.49 |
| Citroën 2CV6 Charleston | 1986 | 29 (29) | 660 (585) | 33.4 (33.5) | 114 (115) | 1 | 1 | 49 | 19 | 21 | 2:50.75 | 3:30.16 |
| Citroën DS 19 | 1961 | 80 (80) | 1327 (1220) | 16.7 (—) | 159 (150) | 1 | 7 | 33 | 19 | 17 | 2:34.08 | 3:08.38 |
| De Tomaso Pantera | 1971 | 281 (330) | 1495 (1420) | 6.1 (5.9) | 251 (256) | 37 | 36 | 37 | 24 | 23 | 2:07.15 | 2:21.62 |
| DeLorean DMC-12 | 1981 | 132 (132) | 1363 (1233) | 10.2 (9.4) | 204 (209) | 6 | 21 | 31 | 20 | 24 | 2:15.84 | 2:39.12 |
| Ferrari 250 GTO | 1962 | 300 (300) | 1025 (950) | 4.7 (—) | 283 (280) | 54 | 47 | 46 | 25 | 32 | 1:57.42 | 2:08.90 |
| Fiat 500 F | 1970 | 18 (18) | 595 (520) | 59.6 (—) | 103 (95) | 1 | 1 | 43 | 5 | 10 | 3:06.21 | 3:45.94 |
| Fiat Uno Turbo i.e. | 1989 | 118 (118) | 1000 (925) | 9.0 (7.7) | 209 (204) | 10 | 23 | 42 | 22 | 22 | 2:16.59 | 2:36.11 |
| Ford Model T | 1925 | 20 (20) | 961 (886) | — (—) | 72 (68) | 1 | 1 | 40 | 11 | 8 | 3:27.46 | 4:56.13 |
| Jaguar E-Type Series 1 | 1961 | 226 (265) | 1305 (1230) | 7.6 (7) | 221 (241) | 24 | 27 | 24 | 16 | 14 | 2:16.91 | 2:32.66 |
| Lamborghini Miura SV | 1971 | 385 (385) | 1368 (1245) | 4.8 (5.8) | 290 (290) | 52 | 49 | 37 | 23 | 23 | 2:01.87 | 2:13.58 |
| Lotus Seven S3 | 1968 | 85 (85) | 655 (549) | 8.1 (—) | 162 (163) | 13 | 8 | 53 | 18 | 23 | 2:13.07 | 2:39.47 |
| Mercedes-Benz 300 SL Gullwing | 1954 | 215 (215) | 1370 (1295) | 7.6 (9.3) | 221 (235) | 23 | 27 | 21 | 11 | 15 | 2:17.28 | 2:32.70 |
| Mini Cooper S | 1965 | 77 (77) | 710 (635) | 10.5 (11.5) | 162 (157) | 5 | 8 | 44 | 13 | 13 | 2:26.22 | 2:52.24 |
| Porsche 550 Spyder | 1955 | 110 (110) | 760 (590) | 8.6 (—) | 212 (220) | 11 | 24 | 42 | 6 | 15 | 2:16.74 | 2:35.36 |
| Renault 5 Turbo 2 | 1983 | 160 (160) | 1075 (1000) | 6.9 (7) | 208 (200) | 21 | 23 | 47 | 21 | 20 | 2:11.90 | 2:30.82 |
| Saab 99 | 1972 | 88 (88) | 1172 (1097) | 12.9 (15) | 162 (153) | 1 | 8 | 34 | 21 | 21 | 2:24.78 | 2:51.81 |
| Tesla Cybertruck | 2024 | 609 (608) | 3084 (3009) | 4.7 (—) | 178 (180) | 29 | 13 | 27 | 27 | 21 | 2:04.70 | 2:23.47 |
| Tesla Model S Plaid | 2021 | 1035 (1034) | 2235 (2160) | 2.5 (2.1) | 321 (322) | 90 | 59 | 39 | 40 | 37 | 1:48.29 | 1:55.18 |
| Toyota 2000GT | 1967 | 128 (150) | 1195 (1120) | 10.9 (8.6) | 213 (220) | 4 | 24 | 35 | 17 | 23 | 2:20.26 | 2:44.08 |
| Trabant 601 | 1987 | 26 (26) | 690 (615) | 32.6 (—) | 111 (105) | 1 | 1 | 45 | 9 | 21 | 2:45.07 | 3:28.10 |
| Triumph Spitfire Mk IV | 1972 | 63 (63) | 850 (775) | 14.7 (15.5) | 161 (153) | 1 | 8 | 41 | 17 | 23 | 2:24.72 | 2:55.81 |
| Volkswagen Beetle 1500 | 1967 | 44 (44) | 880 (805) | 22.2 (23) | 128 (125) | 1 | 1 | 33 | 8 | 12 | 2:41.58 | 3:20.58 |
| Volkswagen Golf GTI Mk1 | 1976 | 110 (110) | 885 (810) | 9.3 (9) | 185 (182) | 9 | 15 | 44 | 21 | 23 | 2:18.06 | 2:40.96 |
