# Le linee delle auto

Tutte le <!--n:cars-->107<!--/--> auto del gioco hanno un **modello a linee**: un disegno tecnico in
tre dimensioni, un file per auto in `src/data/carLines/` (`tests/lineModels.test.ts` lo
pretende). Lo stesso file mostra l'auto in gara, nei replay, i fantasmi, gli
avversari e la scheda del menu.

## Il formato

`src/render/lineModel.ts` lo descrive e lo legge. In breve:

- **superfici** (`shells`): poche centinaia di triangoli che non si vedono mai.
  Nascondono ciò che sta dietro e danno la sagoma da qualunque lato.
- **linee** (`lines`): il disegno. Ognuna ha un **rango**: 1 = senza questa
  l'auto non è più lei; 2 = da vicino (entro 45 m); 3 = un dettaglio (entro
  16 m). Il rango dà anche la luminosità.
- **materiale** (`tone`): carrozzeria, cromo, finiture, secondo colore, vetro.
  Il colore lo sceglie chi disegna, così gli avversari hanno il loro.
- **fanali** (`lamps`): contorni delle lenti, e da dove parte il fascio.
- **ruote** (`wheel`): solo l'aspetto (`twin`: razze a coppie, unite al mozzo; `star`: stella, razze larghe al mozzo e strette al cerchio; con `blades` restano larghe fino al cerchio). Posizione e misure vengono dalla fisica.

Metri, x verso la sinistra dell'auto, y dal suolo, z in avanti, z = 0 a metà
passo. Numeri interi in unità di 2 mm, differenze dal punto precedente; le parti
speculari si scrivono per un lato solo. Limite: 6 kB compressi per auto
(`tests/lineModels.test.ts`).

Il file si scarica quando l'auto sta per essere mostrata; il service worker lo
conserva con il resto della build. In gara la costruzione della pista lo aspetta
prima di fare le auto.

## Se il disegno non arriva

Passati 6 secondi in gara (3 nel menu), o se il file manca o non si legge, al suo posto
c'è una forma provvisoria (`src/render/standIn.ts`): due scatole semplici fatte solo con
le misure pubblicate (lunghezza, larghezza, altezza, passo), le ruote vere al loro posto e i
fanali. Non finge di essere l'auto: serve a correre e a vedere gli avversari. È un modello a
linee come gli altri, quindi vale anche per i fantasmi, la notte, la pioggia e la visuale dal cofano.

Intanto il gioco richiede il file altre cinque volte, a distanze crescenti (da 3 a 90
secondi), senza dire nulla. Quando arriva, ogni auto in pista prende il suo disegno dov'è,
una per fotogramma (`src/race/lateDrawing.ts`); se si guida dal cofano la visuale va al
suo posto in mezzo secondo. Nel garage la scheda si aggiorna da sola.

## Rifare i file

```bash
npm run cars:lines                                   # le auto disegnate a mano
CAR_MODELS=<cartella> npm run cars:lines             # anche quelle da un modello 3D
CAR=mini-cooper-s CAR_VIEWS=<cartella> CAR_MODELS=<cartella> npm run cars:lines
```

`CAR_MODELS` contiene una cartella per modello (`mini`, `testarossa`, `348`, `550`, `250gto`, `veyron`, `rs6`, `bmw-m3-e30`, `delta`, `stratos`, `r34`, `supra`, `mazda-rx-7-fd`, `nsx`, `amg-one`, `rimac-nevera`, `gt40`, `lamborghini-aventador-svj`, `lamborghini-countach`, `22b`, `camaro-zl1-1le`, `cobra`, `bmw-m1-road`, `delorean-dmc-12`, `fiat-500`, `toyota-ae86`, `alfa-romeo-giulia-gta`, `dodge-charger-r-t-1969`, `porsche-911-turbo`, `volkswagen-beetle`, `fiat-uno-turbo`, `aston-martin-db5`, `lamborghini-huracan`, `toyota-2000gt`, `nissan-skyline-r32-gt-r`, `audi-quattro-ur`, `citroen-2cv`, `alfa-romeo-8c`, `lamborghini-murcielago`, `pagani-huayra`, `bugatti-chiron`, `ford-sierra-rs500`, `citroen-ds`, `alpine-a110-1973`, `chevrolet-corvette-c1`, `porsche-550-spyder`, `honda-s2000`, `toyota-mr2`, `ford-mustang-1965`, `buick-gnx`, `audi-r8`, `lada-2101-or-niva`, `pontiac-gto`, `triumph-spitfire`, `trabant-601`, `porsche-taycan`, `saab-99-or-900-turbo`, `chevrolet-chevelle-ss`, `volvo-240-turbo`) con
`scene.gltf` e `scene.bin`. I modelli di partenza
**non** stanno nel repository. `CAR_VIEWS` scrive le viste con il righello da cui
si leggono le coordinate per la ricetta.

## Da un modello 3D (`tools/carLines/fromModel.ts`)

1. Si legge il glTF come dati estranei: ogni indice è controllato, niente
   immagini, estensioni o indirizzi esterni.
2. Si scartano interni, ruote e parti di un'altra versione dell'auto, e si adatta
   alle misure vere asse per asse; il passo si corregge tra i due assi. Lo
   strumento scrive di quanto ha deformato.
3. Quattro viste ortogonali a 2 mm. La loro intersezione è la superficie, poi
   ridotta a poche centinaia di triangoli.
4. Le linee vengono dalla **ricetta** dell'auto (`mini-cooper-s.ts`): `outline` è
   il contorno di un materiale in una vista, `trace` segue uno spigolo passando
   per i punti dati, `laid` posa una linea sulla superficie; `rim`
   dice che la linea è il bordo dei passaruota (una sola linea, o una per arco), e la
   superficie le si adatta. Scegliere quali linee
   fanno riconoscere l'auto resta un lavoro a mano.

Quando il modello lo richiede (esempi: `ferrari-testarossa.ts`, `ferrari-550-maranello.ts`, `ferrari-250-gto.ts`):

- `byPart`: i materiali dicono solo "vernice" e "nero", e i nomi diventano
  `parte/materiale`.
  Un pezzo senza un nodo sopra di sé dà il proprio nome (`honda-nsx.ts`).
- `strip`: toglie, prima di misurare, ciò che il modello ha e l'auto no (i fari da rally, i
  paraspruzzi e l'antenna della Delta), scelto con un riquadro nelle coordinate del modello.
- `loose`: il modello è una sola mesh di un solo materiale (la Supra): i pezzi staccati diventano
  `piece 0`, `piece 1`… dal più grande al più piccolo. Ciò che è solo dipinto sulla texture si posa
  con `laid`.
- `split`: dà un nome proprio a un pezzo che il modello non separa (gli
  specchietti, uniti alla porta), scelto con un riquadro.
- `fromRight`: disegna la metà destra del modello, se la sinistra ha un'apertura che
  l'altra non ha.
- `fill`: quanto è largo un incavo da chiudere nella superficie, vista per vista.
  Un incavo aperto lascia contorni spezzati: meglio chiuderlo e disegnarne il bordo.
- `plugs`: chiude con un coperchio un'apertura profonda (griglia, prese, sfoghi),
  solo dentro un riquadro di una vista. Il bordo si disegna poi con `laid`.
- `shape`: sposta i punti del modello dove non somiglia all'auto vera (lo spoiler
  della 250 GTO). Solo sulla base di fotografie, e va scritto nei crediti.
- `clear`: alza gli archi sopra le gomme vere, se quelle del modello sono piccole.
- `round`: aggiunge vertici alla superficie lungo gli archi, così il suo bordo è
  tondo come la linea e non se ne vede un secondo, spezzato, accanto.
- `drawn: false`, su una linea `rim`: dà solo la forma agli archi della superficie, e la linea la scrive la ricetta con `free`
  (`alpine-a110-1973.ts`).
- `patch`: pezzi piani aggiunti su entrambi i lati, per chiudere un'apertura troppo larga
  per `fill` (i vani dei fari a scomparsa, che nel modello della 348 sono alzati).
  Con molti pezzi si rifà una zona intera: `bugatti-veyron-ss.ts` chiude così il cofano e la coda
  della Super Sport, che nel modello (la 16.4 di serie) sono aperti.
  `bmw-m3-e30.ts` rifà così l'alettone e gli specchietti: ridotti a pochi triangoli dal modello perdono gli spigoli.
  `mercedes-amg-one.ts` rifà così ciò che sta staccato dalla carrozzeria (presa sul tetto, pinna, ala,
  specchietti), ognuno con la sua superficie in `shells`.
  `camaro-zl1-1le.ts` chiude così la bocca, le prese e il fondo, e aggiunge le alette agli angoli del paraurti, che il
  modello non ha. Le aperture lì sono disegnate sulla vernice: le linee si posano dove le mettono le texture.
- `extra`: superfici e linee fatte a mano (`build.ts`) accanto a quelle del modello. In `shelby-cobra-427.ts`,
  un'auto aperta: la presa d'aria sul cofano, gli scarichi laterali, il telaio del parabrezza (senza superficie: ci si
  vede attraverso) e, da un lato solo, il pilota con l'arco di protezione. Il pavimento dell'abitacolo è un `patch`.
- `size`: le misure pubblicate della versione che il modello raffigura, se è un'altra. `bmw-m1-procar.ts`
  parte dalla M1 stradale e aggiunge con `patch` ciò che ha solo la Procar (archi squadrati, spoiler, minigonne,
  ala), con le misure lette su fotografie di fianco, davanti e dietro.
- `after`: sposta i punti del disegno finito, se la misura pubblicata è cambiata dopo che i punti della ricetta erano stati
  letti alla `size` di prima (Nevera, Cobra). Le auto a mano usano `resized` per la stessa cosa (917K, G 63).
- `heightOf`: dove si misura l'altezza, se la parte che dà la larghezza non arriva al tetto
  (carrozzeria e specchietti in un pezzo solo).
- `free`: una linea messa dove dicono i suoi punti, per ciò che sporge dalla
  superficie (gli scarichi).
- `turned`: gira il modello, se guarda all'indietro (`'quarter'`: se guarda verso −x); con un numero, di tanti
  gradi, se nella sua scena è messo di sbieco (`subaru-impreza-22b.ts`).
- `widthBelow`: misura la larghezza solo sotto questa quota (parte dell'altezza),
  se gli specchietti sono un pezzo solo con la carrozzeria.
- `filled`, su una linea `laid`: la posa sulla superficie con gli incavi chiusi da
  `fill`, per ciò che attraversa una presa d'aria o ne fa il bordo.
- `tidy`: toglie da una linea posata i punti che la piegano meno di così (m): su una superficie di
  molte facce piccole ogni gradino ne aggiunge uno. `lamborghini-aventador-svj.ts` lo usa, e rifà l'alettone
  con pezzi `patch` che hanno una superficie propria (`shells`).
  `lamborghini-huracan.ts` (la LP 610-4 del 2014: del modello resta solo la carrozzeria) chiude con `plugs` bocche, fanali,
  prese e scarichi, e ne disegna i bordi.
- `exact`, su una linea `trace`: va diritta da un punto all'altro, senza seguire gli spigoli vicini e senza essere alzata
  sulla superficie. Serve agli archi, se nel modello sono poligoni che li rendono ondulati (`lamborghini-huracan.ts`).
- `over`: a che altezza sulla superficie si posano le linee (m, 0,004 se non è scritto). Su un'auto bassa, vista quasi di
  taglio, la faccia accanto nasconde la linea a tratti e da lontano sembra tratteggiata: `lamborghini-huracan.ts` usa 0,012,
  `nissan-skyline-r32.ts`, `citroen-2cv.ts`, `toyota-2000gt.ts`, `alfa-romeo-8c.ts`, `lamborghini-murcielago.ts`, `pagani-huayra.ts`,
  `bugatti-chiron.ts`, `ford-sierra-rs500.ts`, `citroen-ds.ts`, `alpine-a110-1973.ts`, `porsche-550-spyder.ts`, `audi-r8.ts`,
  `lada-niva.ts`, `pontiac-gto.ts`, `triumph-spitfire.ts`, `trabant-601.ts`, `porsche-taycan.ts`, `saab-99.ts`, `chevrolet-chevelle-ss.ts`, `volvo-240.ts`, `bmw-m1.ts`, `toyota-mr2.ts` e `ford-mustang-1965.ts` 0,01, `buick-gnx.ts` 0,008.
- `lamps` accetta anche gli angoli di una lente, se è dietro una griglia.

`aston-martin-db5.ts`: i passaruota arrivano molto dietro le gomme, e la superficie resterebbe aperta da parte a parte: due
pareti `patch` la chiudono dietro le ruote. I paraurti sono fatti a mano in `extra` con le misure del modello, perché ridotti a pochi
triangoli perdono la lama; i fanalini sotto i fari, che il modello non ha, vengono dalle fotografie.

`mazda-rx7-fd.ts`: il modello ha il muso del 1999, ruote larghe e una targa. Il muso si
chiude con `fill` e si ridisegna com'era nel 1992 (lente sottile, bocca larga e bassa) sulla
base di fotografie; la targa rientra con `shape`, specchietti e alettone sono rifatti a facce piane con `patch`.

`lamborghini-countach.ts`: è la LP 400 del 1974. Il modello ha i fari alzati (qui chiusi da un coperchio piano), gli archi
bassi sulle gomme e il tetto 2 cm sotto le prese d'aria (alzati con `shape`) e specchietti grandi: questi, e le due prese d'aria ai lati del motore, sono rifatti con `extra`.
Di notte la luce parte dalle lenti fisse nel muso, perché i fari a scomparsa restano chiusi.

`fiat-500.ts`: è la 500 F del 1968-1972. Gli archi del modello sono più larghi della parete che lo strumento mette
dietro le ruote: due `patch` la allargano, o la superficie si buca da un lato all'altro. Il tetto apribile, che nel
modello non c'è, è una linea `laid` presa dalle fotografie.

`citroen-2cv.ts`: è la 2CV6 Charleston del 1986. Il modello ha il tetto di tela arrotolato e un finestrino ribaltato: la tela
si chiude con `patch`, e ciò che non serve si toglie con `split` e `discard` (il pezzo prende il nome `gone`). Fari e paraurti,
che ridotti a pochi triangoli si sfrangiano, sono rifatti con `extra`; le stecche della calandra vengono dalle fotografie.

`toyota-ae86.ts`: è la Sprinter Trueno a tre porte della prima serie. I fari a scomparsa sono alzati, come nel modello
e come di solito nelle fotografie: rifatti a facce piane con `patch`, con la lente come pezzo a parte (`lens`) perché di
notte la luce parta da lì. Anche gli specchietti sono rifatti con `patch`, e così
la fine del paraurti dietro la ruota, strappata nel modello dove c'era il paraspruzzi. Scarico e paraspruzzi non ci sono.

`alfa-giulia-gta.ts`: la scena del modello contiene l'auto due volte (la seconda con le porte aperte), e `strip` toglie la
copia. Il titolo dice «Giulia Sprint», ma è la GTA da corsa: due prese sotto la griglia, niente paraurti. Le misure
sono quelle della scheda di omologazione FIA 625, senza paraurti.

`dodge-charger-rt-1969.ts`: nel modello il cofano e la porta sinistra sono aperti. Il cofano si richiude con `shape`,
girandolo sulle cerniere; il fianco è quello destro (`fromRight`); con `patch` si chiudono il finestrino abbassato, la griglia e la
parete dietro le ruote, perché gli archi sono più lunghi di quanto lo strumento chiuda da solo (dove si vede attraverso
l'auto la superficie resta a fogli sottili e non si riduce). La doppia fascia sulla coda, che il modello non ha, è quella della R/T.

`porsche-930-turbo.ts`: è la 3.0 del 1975. Nel modello i parafanghi sono troppo larghi per il resto dell'auto: `size` lo adatta
a 1,85 m e `shape` riporta i soli parafanghi alla larghezza pubblicata. Alettone, specchietti e tamponi posteriori sono
tolti con `split` e `discard` e rifatti a facce piane in `extra`; il cofano sotto l'alettone si chiude con `patch`.
Le linee che girano l'angolo della coda sono `free`, con le posizioni lette su sezioni orizzontali del modello.

`vw-beetle.ts`: il modello si chiama «1969», ma mostra l'auto americana dell'anno-modello 1967: fari verticali
scoperti insieme ai paraurti con i tubi e ai fanali piccoli, che stanno insieme solo quell'anno. Paraurti, specchietti e
scarichi sono rifatti con `extra`, i fanali posati sul parafango.

`fiat-uno-turbo.ts`: la seconda serie (1989). Il rivestimento dei passaruota, più basso degli archi, lascia il posto a una
parete piana (`patch`), e altre due chiudono la fessura sotto il paraurti e l'incavo della targa. Il filo rosso dei paraurti è una linea del colore dell'auto.
Il tetto è bombato di 2 cm (`shape`) e i gocciolatoi neri sono del colore dell'auto: di lato quello lontano è il contorno del tetto, che appariva spezzato.

`toyota-2000gt.ts`: è la prima serie (1967-1969), con le grandi luci accanto alla mascherina più alte di questa. Al modello
mancano i coperchi dei fari a scomparsa, le giunte di porte, cofano e portellone e i pannelli dietro le ruote davanti: sono
linee `laid` prese dalle fotografie, come fanali, mascherina e lunotto, che nel modello sono troppo piccoli. `shape` alza gli archi
posteriori di 7 cm, avvicina la coda ai rostri, curva appena il tetto e lo abbassa sul parabrezza; un `patch` ne chiude il solco. I fari a scomparsa
restano chiusi: di notte la luce parte da quelle accanto alla mascherina.

`toyota-mr2.ts`: è la Turbo americana dell'anno-modello 1993, con il tetto a due pannelli asportabili (nel modello è chiuso: le giunte sono
linee prese dalle fotografie). Il modello si chiama «Rev 2 (1993)» ma ha i fanali tondi arrivati nel 1994: tolti con `discard`, al loro posto
una fascia piana (`patch`) con le lenti squadrate del 1993. La lama dell'alettone e gli specchietti sono rifatti a facce piane.
I fari a scomparsa restano chiusi: di notte la luce parte dai fendinebbia nella bocca.

`nissan-skyline-r32.ts`: è la GT-R di serie del 1989, con cerchi a cinque razze come l'auto vera (nel modello sono sei). Senza il
fondo la superficie si apriva: una parete tra le ruote e una dietro ogni ruota (`patch`) la chiudono. L'alettone è rifatto a facce piane.

`audi-quattro.ts`: è la prima serie del 1980-1982, con quattro fari quadrati. Il modello ha livrea, fari tondi e
interni da rally sulla carrozzeria della stradale: restano fuori. Paraurti, fascia dei fari e spoiler sono rifatti con `patch`
come poche facce piane con superfici proprie (`shells`): nel modello sono gusci sottili pieni di feritoie, e la
riduzione vi spende quasi tutti i triangoli. Tolti i paraurti servono paratie interne, o davanti e dietro si vede attraverso l'auto.

`alfa-romeo-8c.ts`: è la 8C Competizione del 2007. Con `shape`, e sulla base di fotografie, gli archi (poligoni, troppo alti
davanti) diventano tondi, i parafanghi posteriori si allargano di 6 cm per lato fino a coprire le gomme e il cofano della coda arriva
sopra il paraurti. I fanali tondi sono più grandi e più larghi che nel modello; il pannello scuro con gli scarichi, che lì sta
sotto l'auto, è un `patch` a filo del paraurti.

`lamborghini-murcielago.ts`: il modello non dice la versione, ma è la prima, la 6.2 del 2001: bocca con due griglie ai lati
di un centro verniciato e due scarichi tondi (la LP 640 ne ha uno solo, largo). Le prese davanti alle ruote posteriori sporgono
più della larghezza pubblicata: `shape` le stringe e `plugs` le chiude, con i bordi presi dalle fotografie.

`pagani-huayra.ts`: è la coupé del 2011, con le alette abbassate; niente ala fissa né presa sul tetto, che sono della BC.
Dietro i tre fanali di ogni lato un `patch` piano fa da pannello: posati sui loro tubi i cerchi si spezzavano. Le foglie
degli specchietti sono allargate con `shape` fino ai 2,356 m pubblicati.

`bugatti-chiron.ts`: è la prima serie del 2016, riconoscibile dallo scarico largo e piatto al centro, con l'ala abbassata. Il modello
ha già le proporzioni vere (scarto sotto l'1%): si stringono solo gli archi anteriori (`shape`), si chiude la coda con `patch` (un coperchio tra i due bordi dell’incavo) e
si rifanno gli specchietti con `patch`.

`ford-sierra-rs500.ts`: è la RS500 stradale del 1987, non la RS Cosworth a tre porte da cui deriva: ha il secondo labbro sotto
l'alettone e due griglie al posto dei fendinebbia. Alettone e specchietti sono rifatti a facce piane in `extra`. Tre pareti
`patch` (dietro le ruote e sotto il pavimento) chiudono i punti da cui le viste vedevano attraverso l'auto: senza, la superficie
resta a fogli sottili.

`citroen-ds.ts`: è la DS 19 del 1961, con il primo muso. Il modello ha un pezzo per ogni parte dell'auto, ma sotto è aperto: due
pareti piane (`patch`) chiudono il fondo dietro il muso e sotto la coda, o la superficie resta a fogli sottili e non si riduce.
La fisica ha una sola carreggiata: `shape` porta in fuori di pochi centimetri le minigonne posteriori, che altrimenti
la ruota buca. Il tetto, quasi piatto, è bombato di 1,2 cm: di lato il suo contorno si spezzava. Lo stesso in `ford-sierra-rs500.ts`, da dietro.

`alpine-a110-1973.ts`: è la Berlinette 1600 SC stradale, non la A110 del 2017. Il modello ha la livrea da rally, che non si
usa; i quattro fari tondi e i paraurti in due pezzi sono anche quelli delle fotografie di un'auto del 1973. Gli archi
posteriori, che nel modello coprono la gomma, sono alzati con `shape`, che bomba anche il tetto (2 cm al centro: di lato il suo contorno si spezzava); paraurti, fari tondi e specchietti
sono rifatti con `extra`.

`chevrolet-corvette-c1.ts`: è la Corvette del 1961 con il tetto rigido, come nel modello: quattro fari, coda a spigolo
con quattro fanali tondi, fiancata a due colori con il bordo cromato. Le cromature sono una parte sola: `split` ne separa ruote, antenna,
specchietto e paraurti, scelti con riquadri. Sotto le porte la carrozzeria è un foglio sottile: due `patch` di traverso, tra le ruote,
la chiudono. Paraurti, rostri e cornice della targa sono rifatti con `extra`. Il tetto è bombato di 8 mm: da davanti il contorno si spezzava.

`porsche-550-spyder.ts`: è la 550 di serie del 1954-55 (coda in un pezzo solo dai sedili in giù, due griglie sul motore,
fanali tondi), non la 550 A: le proporzioni del modello sono quelle della 550 entro l'1,4%. Il parabrezza, che nel
modello è una lastra, è solo il suo bordo; pilota, scarico e feritoie del muso sono aggiunti dalle fotografie. Il pilota siede
basso, perché il casco resti entro l'altezza dell'auto. Un `patch` dietro le ruote troppo vicino alla parete che mette lo
strumento (3 mm) lascia gradini che costano cento triangoli: va staccato di un centimetro.

`honda-s2000.ts`: è la prima serie (AP1) con la capote chiusa. Nel modello i finestrini sono aperti: li chiude un `patch`. Le prese
ai lati della bocca si vedono anche di fianco, e vanno chiuse con `plugs` in tutte e due le viste. Il tetto è una cupola liscia, senza le stecche sotto la tela (`shape`):
piatto, il suo contorno si spezzava.

`bmw-m1.ts`: è la stradale, dallo stesso modello della Procar. Gli specchietti sono rifatti a facce piane e le stecche
sul motore poggiano su un piano (`patch`); gli scarichi, che l'auto ha solo a sinistra, non ci sono.
Il tetto è bombato di 1,2 cm (`shape`): da dietro il suo contorno si spezzava.

`ford-mustang-1965.ts`: è la convertibile, a tetto abbassato. Nel modello la metà bassa dell'auto è troppo vicina al suolo per le
gomme vere: `shape` la alza tutta di 2-4 cm, e gli archi di altri 2-4. I due incavi del cofano, che l'auto non ha, si chiudono con
`plugs`; sottoporta e paratie verso le ruote sono `patch`, o la riduzione spende lì quasi tutti i triangoli. Paraurti, telaio del parabrezza,
specchietto, sedili e pilota sono fatti a mano in `extra`. L'altezza pubblicata è a tetto alzato: il parabrezza arriva a 1,25 m.

`buick-gnx.ts`: le feritoie sui parafanghi e gli archi allargati dicono che è la GNX, non la Grand National di serie. `size` dà la
larghezza sopra gli archi, perché quella pubblicata (la Regal) è delle porte. Lo spoiler sul baule, che il modello non ha, viene dalle
fotografie (`patch`); due pareti chiudono i passaruota, e i vani dei fari sono chiusi a filo con `plugs`. Il paraurti anteriore,
che nel modello è una lama a becco, è rifatto come una barra dalla faccia verticale (`patch` e `shells`).

`audi-r8.ts`: è la V10 plus del 2015, la seconda serie prima dell'aggiornamento, con l'alettone fisso. Il modello ha le
proporzioni vere (scarto sotto l'1%), ma la carrozzeria pende di 0,76 gradi sulle ruote: `shape` la raddrizza. Le due metà
della lama sul fianco e il taglio anteriore della porta, che non ha o ha solo sulla texture, sono linee `laid` prese dalle fotografie;
l'alettone è rifatto a facce piane in `extra`, e un `patch` chiude l'incavo sotto le porte.
Il bordo del cofano sotto l'alettone è una linea `free` a 1,2 cm dalla superficie: posato, si vedeva a tratti nella camera di inseguimento.

`lada-niva.ts` è la prima Niva, la VAZ-2121 del 1977: fanali orizzontali e portellone che finisce sopra la targa (la 21213 li ha
verticali, con il portellone fino al paraurti). Il modello ha già le proporzioni vere (scarto sotto il 2%), ma i finestrini mezzi aperti e niente
sotto la scocca: li chiudono vetri, fondo e pareti `patch`. Paraurti e specchietti sono rifatti con `extra`: gli specchietti
piccoli e cromati delle fotografie al posto di quelli neri, più recenti. `shape` abbassa il labbro degli archi, bomba il tetto di 3 cm (di lato e nella camera di inseguimento il suo contorno si spezzava) e fa finire
la coda dietro il paraurti. Gli sfoghi d’aria sul montante posteriore, che il modello non ha, sono presi dalle fotografie.

`pontiac-gto.ts`: è la coupé hardtop del 1965, con il finto sfogo sul cofano e i cerchi a feritoie. Il modello è corto di un decimo rispetto a
larghezza e altezza: portato alle misure pubblicate torna con le fotografie. Gli archi, poligoni bassi come la gomma vera, diventano tondi con
`shape`, e `after` riporta sulla curva la linea posata, che lungo il bordo ondeggiava di 2 cm; la mascherina, che è un incavo, si chiude con un `patch` a filo della cornice. Lo specchietto, che l'auto ha solo a sinistra, non c'è.

`triumph-spitfire.ts`: il titolo del modello dice «MKIII», ma l'auto è la Mk IV del 1970-1974: coda tronca con i fanali in un incavo,
cofano senza giunte sui parafanghi, rostri neri sotto il paraurti. È aperta come la Cobra: del parabrezza c'è solo la cornice, e il
pilota è da un lato solo. Un `patch` fa da piano del cruscotto: senza, il bordo posteriore del cofano si vedeva frastagliato
dall'abitacolo. Gli archi sono `exact` senza `round`, che piegava la superficie lungo tutto il fianco.

`trabant-601.ts`: è la 601 S de luxe degli anni Ottanta, con i paraurti squadrati. Il modello ha già le proporzioni vere (scarto sotto
il 2%), ma carrozzeria, vetri e interni sono un pezzo solo: `loose` serve a togliere ruote, specchietto e scarico, e i vetri sono linee
`laid`. Il lunotto è un pezzo a parte: senza, da dietro si vede dentro l'auto. Paraurti e fari sono rifatti con `extra`, i
fanali con `patch`; lo sfiato sul montante posteriore viene dalle fotografie. `shape` bomba il tetto di 1 cm: di tre quarti da dietro il suo contorno si spezzava.

`saab-99.ts`: è la due porte del 1972, con i paraurti cromati e le frecce piccole sotto i fari. `shape` porta gli archi, poligoni più bassi delle
gomme vere, a una curva tonda, ne dimezza il labbro e bomba il tetto di 2 cm; la linea degli archi è `free` sulla stessa curva, perché posata
sul bordo seghettava. `round` qui non serve: aggiungeva 170 triangoli. Paraurti, specchietti e frecce sono rifatti con `extra`, `plugs` chiude l'incavo della targa, e i fari sono larghi come nelle fotografie.

`chevrolet-chevelle-ss.ts`: è la coupé hardtop del 1968, da un modello ricavato da una scansione (il file dei dati si chiama `e.bin`: va copiato come `scene.bin`).
Il cofano del modello ha la presa alta verso il parabrezza, che è successiva: `shape` la abbassa, e le due gobbe basse del 1968 sono linee prese
dalle fotografie. `shape` alza e arrotonda anche gli archi, spiana il loro labbro cromato (una mensola di 2 cm che si vedeva come un secondo contorno) e bomba
il tetto di 2,7 cm. I quattro fari poggiano su un piano (`patch`); le estremità dei paraurti sono linee `free`.

`volvo-240.ts`: è la 240 Turbo europea del 1982. Il file del modello contiene due auto: `strip` tiene la prima (la seconda, la Turbo dell'autore,
ha la stessa carrozzeria ma 4 cm più bassa, e gli archi coprirebbero le gomme vere). Spoiler, fanali in sei parti e cerchi a cinque razze sono quelli
delle fotografie della scheda FIA A-5020. `shape` rende tondi gli archi posteriori, che nel modello corrono molto dietro la ruota, e abbassa di 2 cm le
estremità del tetto, che risulta bombato; la linea degli archi è `free`, perché seguendo gli spigoli ondeggiava. Fondo e pareti dietro le ruote sono
`patch`; paraurti e specchietti sono rifatti in `extra`. La barra
diagonale della mascherina, senza il marchio che regge, è una linea non specchiata (`mirror` false in `extra`; `ONE_SIDE` in `tests/lineModels.test.ts`).

`porsche-taycan.ts`: è la Turbo S berlina del 2019. Gli archi del modello sono poligoni di pochi lati: qui sono cerchi. Il modello non ha
specchietti, rifatti con `extra`; la bocca della Turbo S, le quattro luci di ogni faro e le maniglie vengono dalle fotografie.
Il tetto è bombato di 3 cm (`shape`): di lato il suo contorno si spezzava. La barra di luce della coda ha un punto ogni 4 cm dove gira l'angolo,
o la superficie ne nasconde un pezzo.

## A mano (`tools/carLines/build.ts`)

Sezioni, piastre, profili alari, bracci e linee, scritti in metri
(`ferrari-f2004.ts`). Lunghezza, larghezza, passo e gomme sono quelli pubblicati;
le forme dei singoli pezzi sono a occhio.

`mustang-boss-302.ts` è a mano anche nella carrozzeria: superfici a file di punti
(`skin`), con le quote della scheda di omologazione FIA 1562 del 1969 e la forma
misurata su una foto di fianco. L'anno si riconosce dai quattro fari e dalla striscia
a C (la «mazza da hockey» è del 1970).

`ferrari-f1-75.ts` sta a metà: disegnata a mano, ma sulle sezioni trasversali di
un modello altrui (perciò ha il suo `credit`). Le monoposto hanno ali sottili,
bracci e fondo che le quattro viste di `fromModel.ts` chiuderebbero in un blocco
unico. Il modello non serve per rifare il file. Le misure sono state controllate
sui volumi del regolamento tecnico FIA 2022 e sulle foto dell'auto; le correzioni
sono elencate in testa alla ricetta. Lunghezza e altezza non sono pubblicate:
5,60 m (il regolamento non lascia superare 5,63) e 1,05 m senza la telecamera.

`mclaren-mp4-4.ts` segue la stessa strada: sezioni di un modello altrui (con il suo `credit`),
riportato al passo pubblicato di 2875 mm e corretto su due fotografie risolte insieme, con uno scarto
di 2-5 cm. L'ala posteriore è alta 0,98 m come nelle foto; l'altezza
pubblicata, che è quella della scheda, è 0,94.

`lotus-49.ts` segue la stessa strada (e ha il suo `credit`): è la 49C del 1970, riportata al passo pubblicato
di 2489 mm. Un disegno di fianco e otto fotografie correggono gli scarichi, 10 cm più corti, e l'ala a tre piani,
che dietro sale 5 cm di più. Il fanalino rosso è una licenza: nel 1970 non c'era.

`lotus-79.ts` è una monoposto a mano senza alcun modello: quote e posizioni da una foto di fianco
risolta sulle ruote, larghezze giudicate da foto dal davanti e dall'alto. Era nera con filetti oro
lungo gli spigoli: il disegno sono quei filetti.

`land-rover-defender-90.ts` fa come la MP4/4 per un'auto di pannelli piatti: pochi piani
con i vertici presi dal modello (e il suo `credit`), più netti e più leggeri della
superficie che le quattro viste fonderebbero. La ruota di scorta e i finestrini nel
tetto non ci sono nel modello: vengono dalle fotografie.

`ford-model-t.ts` è la berlina a quattro porte (Fordor) del 1923-1925, a mano sulle misure di un modello (e il suo `credit`):
parafanghi sottili, pedane e assali scoperti, che le quattro viste chiuderebbero in un blocco. Al passo pubblicato il modello
ha già la lunghezza e l'altezza vere; la larghezza è portata a 1,68 m. Da due fotografie (la prima Fordor, ripresa dal costruttore nel 1922, e una torpedo del 1924) vengono il cofano che si allarga
verso il parabrezza, le sei feritoie e le ruote: dodici razze di legno, affiancate al mozzo e sottili al cerchio (`star`, non `blades`).
Il fanalino, che l'auto vera ha solo a sinistra, è su tutti e due i lati: un disegno è uguale a destra e a sinistra.

`tesla-cybertruck.ts` fa lo stesso, con i piani della carrozzeria presi da un modello (e il suo `credit`). Il modello è del
2022: né il prototipo del 2019 né l'auto venduta, e troppo largo del 18% rispetto al passo. Misure pubblicate e fotografie della AWD
di serie lo correggono: spigolo del fianco che scende verso il muso, archi, paraurti, specchietti, fari nella fessura
sotto la barra luminosa, cassone coperto. Il tergicristallo, che è da un lato solo, non c'è.

`renault-5-turbo-2.ts` è un'altra auto a mano sulle misure di un modello (e il suo `credit`):
le sfaccettature della carrozzeria allargata restano nette. Dalle fotografie vengono gli archi
tondi, le ruote di due misure, i fanali e il cofano con le feritoie.

`vw-golf-gti-mk1.ts` è fatta di piani come il Defender, ma senza alcun modello: misure
pubblicate, e il resto preso da fotografie messe in scala sul passo. Lunghezza 3,725 m,
quella che dà Volkswagen per la GTI 1976-1978.

`jaguar-e-type.ts` è la carrozzeria curva fatta a mano, senza alcun modello: sezioni
trasversali con il bordo inferiore che segue i passaruota, abitacolo e portellone come
seconda superficie. Le quote vengono dalle fotografie: dalle ruote, di cui si sanno passo,
carreggiata e diametro, si ricava la posizione della fotocamera, e da quella i punti.

`mercedes-300sl.ts` è curva e fatta a mano allo stesso modo: misure pubblicate, larghezze
giudicate dalle fotografie e, per la posizione delle parti lungo l'auto, una vista di lato
di pubblico dominio letta a occhio.

`mercedes-g63-6x6.ts` è fatta di piani come il Defender, senza modello: misure pubblicate, e il resto
letto sulle fotografie. È l'unica a sei ruote: il file del disegno non le contiene, la forma
dell'auto dice dove sono i due assi posteriori (`extraAxles`), e quello unico della fisica,
a metà tra i due, non si disegna.

`porsche-959-dakar.ts` è a mano, da misure pubblicate e fotografie. La carrozzeria è una
sola superficie: tabelle (bordo inferiore, larghezza, cresta dei parafanghi, cofano) lungo
l'auto, e una sezione per ogni punto degli archi; le linee si posano su di essa.

`ferrari-f40.ts` è una carrozzeria chiusa disegnata a mano: una griglia di sezioni, con il bordo
basso che segue i passaruota, e le linee posate sulla superficie. Le posizioni sono
state controllate sovrapponendo il disegno a cinque fotografie, con uno scarto di 3-5 cm.

`ferrari-laferrari.ts` usa la stessa griglia, con più punti per i fianchi scavati. Qui le posizioni
vengono da sei fotografie risolte insieme: la stessa parte vista in due o tre dà il punto nello spazio,
con uno scarto di 1-3 cm.

`mclaren-f1.ts` usa la stessa griglia. Le posizioni vengono da sette fotografie: una quarantina di
punti segnati su ognuna e risolti insieme alle posizioni delle fotocamere, con le ruote a dare la
scala; lo scarto è di 2-3 cm.

`lotus-elise-s1.ts` usa la stessa griglia, con le file che si piegano anche sopra le ruote, perché muso e coda
sono molto tondi in pianta. L'auto è aperta: del parabrezza c'è solo la cornice, e attraverso si vedono sedili e
roll-bar. Le posizioni vengono da sei fotografie risolte insieme, con uno scarto di 2-3 cm.

`corvette-c8-z06.ts` usa la stessa griglia, con un gradino dietro la porta che è la presa d'aria. Le posizioni
vengono da sei fotografie risolte insieme, con uno scarto di circa 3 cm; il centro del muso e quello della coda,
che di fianco non si vedono, seguono la lunghezza pubblicata.

`porsche-917k.ts` usa la stessa griglia: la coda è quella del 1970 (due piani che salgono ai lati di un
canale aperto), non quella con le pinne verticali del 1971.

`porsche-956.ts` ha anch'essa una griglia di sezioni: è la coda lunga di Le Mans 1982, con l'ala bassa. Quote e
posizioni vengono da una vista di fianco messa in scala sul passo, con uno scarto di 3-5 cm.

`alpine-a110.ts` usa la griglia della McLaren F1: la A110 del 2017, non la berlinetta del 1973. Una quarantina di punti
segnati su sei fotografie e risolti insieme alle fotocamere, con le ruote e la lunghezza a dare la scala; lo scarto è di
2-3 cm. Muso, fianchi e coda sono una sola superficie: una giunta si vedrebbe come uno spigolo, o aprirebbe il contorno.

`lamborghini-miura-sv.ts` usa la griglia di `mclaren-f1.ts`: quaranta punti segnati su sei fotografie e
risolti insieme alle posizioni delle fotocamere, con uno scarto di 1-4 cm. Il disegno è stato poi sovrapposto alle
stesse fotografie. Le stecche nere sul motore sono sei strisce con una superficie propria.

`audi-s1-e2.ts` è a mano, senza alcun modello: piani e pieghe, con misure pubblicate e il resto letto
su fotografie (quella di fianco messa in scala sul passo, scarto di circa 3 cm). È l'auto senza
i fari tondi da notte, i paraspruzzi e la livrea. Le piastre dell'alettone sono piane: una piastra piegata,
o con due facce, mostra i suoi triangoli.

`dodge-viper-gts.ts` usa la griglia di `mclaren-f1.ts`, con il bordo della coda come ultima riga: labbro, pannello incavato e
paraurti sono superfici a parte. Le posizioni vengono da sei fotografie risolte insieme (40 punti), con uno
scarto stimato in circa 2 cm (la coda è la parte meno certa). Le facce vanno girate tutte dallo stesso lato e senza triangoli vuoti: dove non è così il
contorno mostra una giuntura.

`detomaso-pantera.ts` usa la stessa griglia: è la prima serie del 1971-72, stretta e senza ala. Le posizioni vengono da
cinque fotografie risolte insieme, con uno scarto di 1-3 cm; la coda sono due pinne che scendono ai lati di un cofano
basso, dietro un lunotto quasi verticale. I fari a scomparsa sono chiusi: di notte la luce parte dai fanalini sotto il paraurti.

`mercedes-clk-gtr.ts` usa la stessa griglia, con cabina e coda come superfici a parte. È l'auto da gara
del 1997, non la stradale. Le posizioni vengono da quattro fotografie risolte insieme (una cinquantina di punti,
le ruote a dare la scala), con uno scarto di 1-3 cm.

`mitsubishi-evo6-tme.ts` è a mano, senza alcun modello: fianco con i passaruota gonfi, muso, coda e abitacolo
sono superfici a griglia. Le posizioni vengono da otto fotografie risolte insieme, con uno scarto di
2-4 cm. Lo scarico non c'è: l'auto vera lo ha solo a sinistra, e un disegno è uguale sui due lati.

`dodge-challenger-redeye.ts` è a mano come la Shelby (`shelby-gt500-1967.ts`, di cui usa le superfici a file di
punti): misure pubblicate della carrozzeria stretta, e le posizioni lungo l'auto lette su una fotografia di fianco
presa da lontano, messa in scala sul passo.

`peugeot-905-evo1bis.ts` usa la griglia della 956. È l'assetto dei circuiti corti del 1992, con l'ala davanti
al muso: a Le Mans la 905 correva senza, e con l'ala posteriore più indietro. Le quote vengono da una vista di
fianco messa in scala sul passo, quelle dell'ala da tre foto di Donington 1992, con uno scarto di 3-5 cm.

`tesla-model-s-plaid.ts` è a mano, da misure pubblicate e cinque fotografie risolte insieme: una quarantina di punti,
con uno scarto di 2-4 cm (5 agli angoli della coda). Cinque superfici con i bordi in comune: sopra, fianco, muso, coda, abitacolo.

`koenigsegg-agera-rs.ts` usa la griglia della LaFerrari, senza alcun modello: sette fotografie risolte
insieme (una quarantina di punti, le ruote a dare la scala), con uno scarto di 1-3 cm. Le fotografie danno
uno sbalzo anteriore di 0,88 m, come la scheda.

`jaguar-xj220.ts` usa la stessa griglia, senza alcun modello: quello a disposizione era stato fatto per un gioco
in commercio. Sette fotografie risolte insieme (una cinquantina di punti, le ruote a dare la scala): scarto di 2-5 cm su
porte e coda, 5-8 sul muso. I coperchi dei fari sono chiusi, con la lente dentro; le stecche nere della coda si fermano
prima dei fanali, o da lontano ne coprono il rosso. Il tappo del serbatoio, che sta da un lato solo, non c'è.

`pagani-zonda-cinque.ts` usa la stessa griglia, con la giunta tra carbonio e vernice come linea che va dal muso alla
coda. Le posizioni vengono da sei fotografie risolte insieme, con le gomme a dare la scala: lo scarto è di
1-3 cm, di più agli angoli dello splitter e all'ala. Dei tre fanali tondi di coda il più alto è in realtà la
freccia: nel gioco si accende con gli altri, o la colonna di tre non si vede.

`mazda-mx-5-na.ts` (la prima MX-5, 1989-90) usa la griglia della Elise, senza alcun modello: quello trovato aveva parti di origine
mista e non è stato aperto. Le posizioni vengono da sei fotografie risolte insieme (37 punti, le ruote a dare la scala), con uno scarto di circa
1 cm, 2-3 agli angoli del parabrezza; il disegno è stato poi sovrapposto alle stesse fotografie. I fari a scomparsa sono chiusi: di notte la luce
parte dalle luci fisse nel muso. Il paraurti anteriore va costruito dal basso in alto: dall'alto in basso le facce guardano in dentro e di lato il contorno si spezza.
Lo scarico, che l'auto ha solo a destra, non c'è.

`porsche-911-gt3-rs.ts` (la 992 del 2022) usa la stessa griglia, con muso e coda come superfici a parte. Le posizioni
vengono da quattro fotografie risolte insieme, due da davanti e due da dietro, con uno scarto di 3-6 cm. L'ala è
tenuta da sopra da due colli di cigno e il suo bordo più alto supera il tetto, come dichiara Porsche senza dire di
quanto: qui 3 cm (due fotografie di fianco ne danno 1-2, con un errore di circa 2); la scritta e la striscia sulle porte non ci sono.

`porsche-918.ts` usa la stessa griglia, senza alcun modello: otto fotografie risolte insieme (una quarantina
di punti, scarto di 1-3 cm). I pannelli del tetto sono montati, come nelle foto, e l'ala posteriore è alzata,
come in velocità: sotto si vedono i fanali.

`bugatti-type-35.ts` è a mano sulle sezioni di un modello altrui (e il suo `credit`), come la F1-75: ruote, assale e
molle stanno all'aria e le quattro viste di `fromModel.ts` li chiuderebbero in un blocco. È la prima Type 35, senza
compressore: nel cofano manca il foro della valvola. Pilota, parabrezza e leva sono solo a destra, il lato di guida; la ruota di
scorta e lo scarico, che il modello ha a sinistra, non ci sono. Nessun fanale: l'auto da Gran Premio non ne aveva.

`lotus-seven.ts` è a mano sulle sezioni di un modello altrui (e il suo `credit`), come la Type 35: ruote, parafanghi e fari stanno
staccati dalla carrozzeria. È la terza serie del 1968: del modello restano corpo, parabrezza, scarico e guida a sinistra; dalle fotografie vengono
i parafanghi anteriori lunghi fino all'abitacolo (il modello ha quelli piccoli sopra la ruota, a richiesta sull'auto vera), quelli posteriori larghi e la ruota di scorta.

`jeep-willys.ts` è fatta di piani come il Defender, sulle misure di un modello altrui (e il suo `credit`): è la Willys MB di guerra, non la CJ civile.
Il parabrezza, più basso di 9 cm nel modello, arriva a 1,60 m come pubblicato nel 1945; le feritoie della griglia sono nove, come nelle fotografie (nel modello otto). La ruota di scorta sta a destra e la tanica a sinistra, come sull'auto vera:
sono, con il pilota, le sole parti da un lato solo. Stella, numeri, attrezzi e luci da oscuramento non ci sono.

`chaparral-2j.ts` è a mano: il modello (e il suo `credit`) dice com'è fatta ogni parte, ma è largo un decimo di troppo e ha la coda bassa, perciò
posizioni e altezze vengono da fotografie di fianco, da dietro e da davanti. La scala è il passo di 84 pollici: i 95 di una fonte
darebbero un'auto di 4 m. L'altezza (1 m, all'arco di protezione) non è pubblicata. Il pilota è a destra; le bandelle, che erano
trasparenti, sono una superficie chiusa. Niente fari: l'auto non ne aveva.

`mercedes-slr-mclaren.ts` è a mano sulle sezioni di un modello altrui (e il suo `credit`): le proporzioni del modello sono giuste entro il 5%, ma
le facce sono poche e grandi, gli archi poligoni e i finestrini vuoti. La carrozzeria usa la griglia di `koenigsegg-agera-rs.ts`; archi, tetto, vetri, fari,
branchie e scarichi laterali vengono dalle fotografie, lette a occhio. È la coupé del 2003; l'anello sul muso c'è, la stella no.

`nissan-gt-r-r35.ts` è la prima R35, del dicembre 2007, senza alcun modello: la griglia della Agera RS, con muso e coda come facce
a parte. Le posizioni vengono da sette fotografie risolte insieme (una quarantina di punti; ruote, lunghezza e altezza a dare la
scala), con uno scarto di 1-3 cm, fino a 5 al paraurti anteriore. Due righe della griglia nello stesso punto (l'inizio di un arco) devono avere
gli stessi vertici: altrimenti lì la superficie ha un bordo aperto, e si vede come una linea in più.

`audi-r18.ts` è a mano sulle misure di un modello (e il suo `credit`): parafanghi, muso, pianale, pinna e alettone sono
staccati tra loro, e le quattro viste di `fromModel.ts` li fonderebbero. È la e-tron quattro del 2012, come il modello. La pinna
arriva a 1,045 m da terra: gli 1,03 m pubblicati si misurano dal piano di riferimento sotto il fondo.

`hummer-h1.ts` è fatta di piani, come la G 63, sulle misure di un modello altrui (e il suo `credit`): la carrozzeria è tutta pannelli
piatti, e poche facce grandi tengono interi i bordi. Il modello è l'HMMWV militare; dalle fotografie della Slant Back civile vengono
porte lisce, finestrini nella coda, fari tondi accanto alla griglia, specchietti e paraurti. Il fungo della presa d'aria, solo a destra, non c'è.

## Il contorno intero, e i fanali rossi

`node tools/carGaps.mjs [auto,auto]` disegna ogni auto come in gara e la guarda di lato, da dietro, di tre quarti, da davanti
e dalla camera di inseguimento, da vicino e da lontano: per ogni pixel del bordo cerca una linea che lo segua. Scrive la parte di contorno che manca
(in %, e dopo la barra solo quella rivolta al cielo), le auto peggiori in cima. `--shots <cartella>` salva le immagini
(quelle con `-1` sono come le misura, senza sfumatura), `--lines <cartella>` misura altri disegni, per il confronto prima e dopo.

Le cause trovate, e le cure:

- una superficie quasi piatta che fugge dallo sguardo (un tetto, un cofano, la lama di un'ala) copre a tratti la linea del suo bordo lontano:
  la si bomba di 1-3 cm (`shape`; `crowned` di `fromModel.ts` lo fa dopo la forma della ricetta, alzando il centro o abbassando i bordi: tredici auto,
  a volte oltre alla cupola che avevano già), le si dà una curva in più (`corvette-c8-z06.ts`), o si alza la linea di un centimetro (`land-rover-defender-90.ts`);
- due superfici che si toccano senza avere gli stessi punti: il contorno si disegna solo sugli spigoli con una faccia per parte, e lì manca.
  Nei disegni a mano `zip` (`tools/carLines/build.ts`) cuce due file di punti diversi (`mitsubishi-evo6-tme.ts`, `tesla-model-s-plaid.ts`: da dietro non avevano i fianchi);
- qualche volta basta un numero di triangoli diverso (`bodyTriangles`): lo spigolo del tetto cade altrove.

Un fanale posteriore disegna da solo il suo contorno, in rosso. Una linea dell'auto posata sullo stesso bordo lo copre, e il fanale
diventa bianco o grigio: `tests/tailLamps.test.ts` lo controlla su tutte le auto. La cornice, se serve, sta staccata dalla lente.

## Aggiungere un disegno

L'auto deve già esserci ([AUTO.md](AUTO.md)).

1. Il file in `tools/carLines/`, e la riga in `tools/carLines.gen.test.ts`.
2. `npm run cars:lines`, poi si guarda l'auto nel garage (`?schermata=auto`) e in gara
   (`?pista=monaco&auto=<id>`).
3. Se viene da un modello altrui: licenza che permetta opere derivate, `credit`
   nella ricetta e la voce in `LICENSE.md`. La schermata CREDITI e la scheda
   dell'auto lo leggono dal file del disegno.
4. `node tools/carGaps.mjs <id>`, per vedere se il contorno è intero (qui sopra).
5. `npm run cars:docs`. Il disegno si scarica solo con la sua auto: non c'è altro
   da registrare.
