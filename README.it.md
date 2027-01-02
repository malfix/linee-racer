# Linee Racer

*[Read in English](README.md)*

Gioco di guida nel browser: linee bianche vettoriali su nero, fisica realistica,
<!--n:cars-->107<!--/--> auto reali leggendarie e 23 circuiti reali.

**▶ Gioca: <https://malfix.github.io/linee-racer/>**

> Il gioco parla **italiano** e **inglese**: segue la lingua del browser, e la
> cambiano l'interruttore **IT · EN** nella schermata del titolo, IMPOSTAZIONI →
> LINGUA oppure `?lang=en`. I testi italiani sono l'originale; l'inglese è
> applicato sopra da `src/i18n/`.

## Avvio

```bash
npm install
npm run dev         # apri l'URL che stampa (di solito http://localhost:5173)
npm test            # test della fisica e della logica di gioco (solo tests/)
npm run coverage    # gli stessi, con il riepilogo della copertura
npm run typecheck   # il gioco e i suoi test, poi gli strumenti e la configurazione della build
npm run lint        # oxlint: poche regole contro gli errori, non sullo stile (.oxlintrc.json)
npm run build       # controllo dei tipi + build di produzione in dist/
npm run cars:data   # rimisura tutte le auto + giri IA → src/data/carData/ (qualche minuto; CARS=id,id solo alcune)
npm run cars:lines  # ridisegna le auto con un modello a linee → src/data/carLines/ (docs/MODELLI.md)
npm run cars:docs   # riscrive la tabella di tutte le auto in docs/AUTO.md da quei dati
npm run camera:measure  # la camera dall'alto: quanta strada si vede alle staccate, come gira l'immagine, grandezza dell'auto
npm run touch:measure   # un pollice simulato sullo sterzo a schermo: corsia tenuta, sbandate riprese, giri (oltre dieci minuti)
```

Serve Node 24, la versione scritta in `.nvmrc` e usata anche dalla CI
(`nvm use`); funziona anche Node 22.12 o successivo.

Tre controlli provano il gioco compilato in un browser vero. Vogliono una build
(`npx vite build`) e Google Chrome, oppure un eseguibile Chrome/Chromium indicato
in `CHROME`; ognuno serve `dist/` da solo, senza server di anteprima:

- `npm run smoke`: menu → gara → guida → audio → pausa, il replay di una guida dal
  cofano (l'auto, di cui guidando si vede solo il muso, si vede intera), il titolo in inglese,
  GARA RAPIDA dal titolo alla griglia, il pannello mostrato senza WebGL e una
  gara intera di 3 giri portata alla bandiera dal pilota automatico con
  l'orologio accelerato (i risultati devono concordare con il piazzamento, i
  punti e le statistiche salvate), poi un campionato intero dal menu al podio:
  quattro gare, la classifica dopo ognuna, la ripresa dal menu a metà e il
  titolo registrato una volta sola. Le schermate vanno in `node_modules/.smoke`.
- `npm run perf`: il budget di prestazioni. Picchi di draw call, triangoli e
  linee per frame a Monaco, Monza e in gara a Spa, CPU della logica di gioco e
  JavaScript e dati scaricati da ogni pagina, e peso di tutto ciò che si
  scarica per giocare offline, confrontati con `tools/perf-budget.json`
  (la CI fallisce se si supera; `node tools/perf.mjs --write` lo ricalcola
  quando la crescita è voluta).
- `npm run offline`: dopo una visita il gioco parte senza connessione, una
  pagina inesistente non lo sostituisce, e un nuovo rilascio sostituisce la
  vecchia cache.

La CI (`.github/workflows/ci.yml`) esegue tutto questo sulla build fatta per
GitHub Pages e pubblica quella stessa build, solo da `main` e solo se tutto è
passato.

## Come si gioca

Mouse, tastiera, joypad (d-pad/stick, A conferma, B indietro) o touch. Dal titolo:

- **GARA RAPIDA**: una pressione e sei in griglia per una gara di un giro
  contro tre avversari, con l'ultima pista, auto e pilota e alla difficoltà
  scelta l'ultima volta, tutto scritto sotto la voce. Prova libera e gare più
  lunghe sono sotto GIOCA.
- **GIOCA**: **pista → auto → pilota → modalità**.
  - **Pista**: i 23 circuiti in ordine di calendario, più quelli tuoi. Ogni scheda
    mostra mappa, profilo altimetrico, lunghezza, dislivello, pendenze, larghezza,
    curve, rettilineo, un **mappamondo** con la posizione del circuito e cosa hai
    fatto lì (giro migliore e con quale auto, giri, km, tempo).
  - **Auto**: il garage, **dalla più lenta alla più veloce** (giro IA a Monaco +
    Monza). Un garage solo per tutte le piste: 10 tra le auto più lente sono libere da
    subito e le altre si aprono una alla volta, dalla più lenta, **ogni <!--n:cost-->9<!--/--> punti**
    (meno quando il gioco ha più auto, così il garage intero chiede sempre circa la
    stessa guida: `carCost` in `src/garage.ts`).
    Un punto è un km di giro valido, su qualsiasi pista e con qualsiasi auto aperta.
    In una gara portata alla bandiera i km contano ancora secondo il risultato: ×2
    per la vittoria a FACILE; ×3 e ×2 per i primi due a MEDIO; ×4, ×3 e ×2 per il
    podio a DIFFICILE; ×5, ×4, ×3 e ×2 per i quattro posti a ESPERTO. Il garage
    intero vale <!--n:total-->873<!--/--> punti: circa <!--n:laps-->169<!--/--> giri puliti da soli, o <!--n:wins-->19<!--/--> vittorie in gare da
    tre giri a MEDIO. Le auto bloccate si vedono, con i punti che mancano.
    Sinistra e destra cambiano auto, su e giù la categoria (o solo le auto aperte),
    PagSu / PagGiù e LB / RB vanno di dieci in dieci; con il dito fa lo stesso la
    riga sopra la scheda.
  - **Pilota**: 10 piloti inventati, ognuno migliora UNA caratteristica dell'auto.
  - **Modalità**: prova libera, o gara da 1, 3, 5 o 10 giri (la più lunga solo dove
    finisce entro 45 minuti) contro l'IA: 3 avversari sulla tua stessa auto, se
    **REGOLE DI GARA** (più sotto) non dice altro. Qui si
    scelgono le condizioni della gara: **difficoltà** degli avversari (facile /
    medio / difficile / esperto: ritmo, quanto tardi frenano, come usano la
    scia), **meteo** (asciutto, pioggia o variabile) e **ora** (giorno o notte). I livelli
    sono misurati sul **limite** dell'auto su quella pista, il giro di un punto
    materiale con il grip e la potenza dell'auto sulla traiettoria ideale: il
    più veloce degli avversari gira il 35-47% più lento del limite a FACILE, il
    11-15% a MEDIO, il 3-5% a DIFFICILE e il 2-3% a ESPERTO, dove è il
    pilota dei tempi di riferimento (`tests/difficulty.test.ts` tiene ferme le
    fasce). In griglia partono dal più veloce al più lento, tu dietro di loro.
    Ci sono anche i
    tuoi dati per pista + auto + pilota, l'esportazione del ghost e
    l'importazione di un rivale.
- **GARA DEL GIORNO**: una gara al giorno, ricavata dalla data, quindi uguale per
  tutti a parità di versione: pista, auto (in prestito se è bloccata), meteo,
  regole e avversari. Pilota e difficoltà sono i tuoi. Si può rifare fino a
  mezzanotte: restano il miglior risultato per ogni difficoltà e i giorni di
  fila. Non c'è un server e non viene inviato nulla.
- **LEZIONI DI GUIDA**: sette esercizi brevi con un'auto in prestito: frenata,
  traiettoria, ritmo, scia, bagnato, muri, e un esame. Ognuno ha i tempi per oro,
  argento e bronzo, misurati sul pilota automatico, e dice che cosa fare lungo la
  strada; se va male dice perché. Danno medaglie, non punti garage né record
  (`src/lessons.ts`).
- **CAMPIONATO**: cinque serie di gare con una classifica a punti, dalle prime
  auto del garage sulle piste più semplici alle più veloci sulle più difficili:
  **Trofeo Primi Passi** e **Coppa del Sabato** (4 gare), **Sfida dei Cordoli**,
  **Caccia ai Trecento** e **Corona delle Linee** (5 gare).
  - Non c'è niente di scritto a mano oltre ai nomi. Le **classi** sono
    cinque parti uguali del garage (circa <!--n:classSize-->21<!--/--> auto l'una): la prima ha le dieci
    auto aperte dall'inizio e, per riempirla, le più lente delle altre; le auto
    che restano, nell'ordine del garage, fanno le altre quattro. I **calendari**
    sono le 23 piste ordinate per quanto chiedono a chi guida (curve per km,
    larghezza, muri, giri che il pilota automatico non tiene puliti) e
    distribuite in quell'ordine: ogni pista si corre una volta, ogni serie
    finisce sulla sua gara più dura e l'ultima a Monaco.
  - Per iscriverti a un campionato ti serve **un'auto aperta della sua
    classe**, nient'altro: è il garage a dare il ritmo (<!--n:classes-->108, 297, 495, 684<!--/-->
    punti per la prima auto delle classi dalla seconda alla quinta).
  - Le **regole** (vedi [Regole di gara](#regole-di-gara)) si arricchiscono da una
    serie all'altra, e restano quelle del momento in cui ti iscrivi:

    | Serie | Avversari | Regole |
    |---|---|---|
    | Trofeo Primi Passi | 3, sulla tua stessa auto | nessuna |
    | Coppa del Sabato | 5, stessa classe | nessuna |
    | Sfida dei Cordoli | 5, stessa classe | qualifica, danni |
    | Caccia ai Trecento | 5, stessa classe | qualifica, partenza lanciata, usura e soste; gara 3 con meteo variabile |
    | Corona delle Linee | 7, tre classi | qualifica, usura e soste, danni; gare 2 e 4 con meteo variabile |

  - Gli avversari e le loro auto sono gli stessi per tutta la serie. Ognuno ha la
    sua forza e la sua forma del giorno, tirata a sorte dal seme del campionato:
    non guarda la classifica e non aspetta nessuno, e resta sempre dentro il
    ritmo della difficoltà scelta.
  - Ogni gara dura tra 4 e 8 minuti, tra 7 e 12 dove le gomme si consumano (i giri
    dipendono da auto e pista). **Punti 10 · 6 · 3 · 1** con quattro auto in
    classifica, **15 · 10 · 7 · 4 · 2 · 1** con sei; con tre classi fa punti solo
    la tua. A pari punti contano le vittorie, poi l'ultima gara.
  - Auto, pilota e difficoltà restano quelli scelti all'inizio. Una gara si può
    ricominciare fino alla bandiera: il risultato al traguardo è definitivo.
  - Il campionato si salva dopo ogni gara: chiudere la pagina a metà gara fa
    perdere solo quella gara. Dal menu lo riprendi o lo abbandoni (se ne corre
    uno alla volta).
  - Le gare pagano punti garage come ogni altra gara; vincere il campionato dà
    in più **10 / 15 / 20 / 25 punti** (facile / medio / difficile / esperto), una volta per
    campionato e difficoltà. Vincendoli di fila a MEDIO il garage si riempie in
    circa due ore, una decina di minuti in meno che senza premi.
  - Il miglior piazzamento finale di ogni campionato, per difficoltà, resta
    nella lista; quanti ne hai conclusi e vinti è anche in I TUOI DATI.
- **CLASSIFICHE**: tempi del pilota automatico di ogni auto su ciascuna delle 23 piste, per categoria: un giro
  veloce e pulito sulla traiettoria ideale, a 1-4% dal limite dell'auto (il ritmo dell'avversario più veloce a ESPERTO).
- **LE MIE PISTE**: **EDITOR PISTE** per disegnare una pista, e **PISTA DA
  FOTO** per fotografare una pista disegnata su un foglio, trascinare gli angoli
  del foglio e vedere il giro riconosciuto.
- **IMPOSTAZIONI**:
  - **ASSETTO AUTO**: gomme, freni, sospensioni, differenziale;
  - **GUIDA E AIUTI**: cambio, controllo trazione, ABS, sterzo assistito, curva
    e vibrazione del joypad;
  - **GRAFICA**: qualità, camera, stile del rilievo, cielo, colori. **QUALITÀ** è
    **AUTOMATICA** di serie: il gioco misura i fotogrammi mentre guidi e, quando il
    dispositivo non tiene i 60 al secondo, toglie prima il bagliore, poi risoluzione
    e riflessi sul bagnato, poi i dettagli a bordo pista, gran parte degli spruzzi, i segni
    di gomma più vecchi e la luce sull'asfalto, e li rimette quando torna margine;
    ALTA, MEDIA e BASSA restano fisse (BASSA disegna il quarto più recente dei segni di gomma).
    La **CAMERA** DALL'ALTO guarda giù a 80° e sale con la velocità: 55 m da fermi, 220 m a 320 km/h.
    L'immagine gira con la direzione dell'auto, circa 0,4 s dopo di lei: prima si vede girare il muso,
    poi viene il terreno (al massimo 70° al secondo; non gira in una derapata o in un testacoda, né da
    fermi). In DALL'ALTO, NORD IN ALTO non gira mai, come una mappa: l'auto sta scostata dal centro,
    con spazio davanti a sé. Quello che coprirebbe la pista (galleria,
    ponti, palazzi, alberi) resta come contorno; un anello indica la tua auto e, a terra, cartelli
    ambra (300, 200, 100 e una freccia) annunciano la prossima curva prima che si veda. I suoi numeri sono
    in cima a `src/render/aboveCamera.ts`;
  - **AUDIO**: volume degli effetti e della musica. La musica è composta dal
    gioco mentre suona, in stili anni 80 e 90: outrun, eurobeat, italo disco,
    chiptune e big beat in gara (un brano per pista), più calma nei menu;
  - **COMANDI**: tasti e joypad;
  - **LINGUA**.

In gara: **Esc / Start** = pausa (riprendi, ricomincia, cambia pista, menu).

Se il gioco non può partire (browser senza WebGL 2, uno scaricamento che
fallisce) lo dice, con un pulsante per tornare al menu, invece di una pagina nera.

### Piloti

Dieci piloti inventati (anagrammi scherzosi di campioni famosi). Ognuno ha due
tratti di carattere, che si vedono quando lo guida l'IA, e migliora UNA caratteristica dell'auto:
grip, potenza, trazione, velocità di punta, grip in frenata, gomme, carico
aerodinamico, fuoristrada, leggerezza, ripresa. Per un pilota al limite dell'auto
di riferimento usata dal test un bonus vale in media dallo 0,1 all'1,5% del tempo
sul giro, e ognuno rende di più su un tipo di pista diverso (`tests/drivers.test.ts` lo verifica). Anche gli avversari IA hanno un pilota.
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
| C | Y | cambia camera: alta 40°, bassa, cofano, dall'alto, dall'alto con il nord in alto |
| E / Q | | marcia su / giù (con il cambio manuale) |
| M | | audio on/off |
| J | | brano successivo |
| I | croce giù | traiettoria ideale: off / solo frenate / intera |
| T | | telemetria |
| B | | glow on/off |
| G | | gomme: strada / sportiva / semi-slick (in una gara con usura: quelle della prossima sosta) |
| P | croce su | sosta ai box alla fine del giro, nelle gare che la prevedono; di nuovo per annullarla |
| L | | differenziale: aperto / autobloccante / bloccato |
| K | | curva stick: 1.0 lineare … 2.2 (default 1.8) |
| 1 / 2 / 3 | | TC / ABS / sterzo assistito |

Su telefono o tablet i comandi sono sullo schermo: sterzo a sinistra
(trascinando, o inclinando il dispositivo), pedali a destra. La corsa segue la
velocità dell'auto: a passo d'uomo il pollice ha tutto lo sterzo, in rettilineo
solo quello che le gomme reggono, su circa un centimetro e mezzo. Un anello
mostra lo sterzo che l'auto riceve davvero e una tacca il dritto, sempre dove il
pollice si è appoggiato; alzando
il pollice le ruote si raddrizzano da sole; trascinando oltre, o in una sbandata,
c'è lo sterzo per il controsterzo. **SENSIBILITÀ STERZO** (bassa, media, alta) è
nel menu di pausa, con trascina / inclina e il lato dei pedali, e in *Guida e
aiuti*.

Su telefono e tablet la gara va a **schermo intero** al primo tocco, e tiene il
dispositivo in orizzontale dove il browser lo permette (`src/fullScreen.ts`). Il
browser lo concede solo a un tocco sulla pagina, e caricare una pagina lo chiude:
ogni gara lo chiede di nuovo. Se esci apposta, non torna fino alla gara dopo.
**SCHERMO INTERO** (sì, no) è nel menu di pausa e in *Grafica*. Su iPhone nessun
browser lo concede a una pagina: lì il titolo dice, una volta, come aggiungere il
gioco alla schermata Home, da cui si apre senza il browser. Durante la gara lo
schermo resta acceso.

Il volante il browser lo vede come joypad: lo sterzo di solito funziona (asse 0),
i pedali variano per marca. Niente force feedback nel browser.

### Parametri URL

- `?pista=monaco&auto=ferrari-f40&pilota=nauda` — parti direttamente in pista (il menu usa questi); `&gara=3` per una gara.
  Senza `auto` l'auto è quella che prenderebbe una gara rapida (l'ultima usata, se aperta). Un'auto ancora bloccata
  si può guidare così, per provarla: non dà punti garage e non salva record né statistiche, e il gioco lo dice
- `&difficolta=facile|medio|difficile|esperto` gli avversari, `&meteo=pioggia` pista bagnata (`variabile`: cambia durante la gara), `&ora=notte` notte
  (scavalcano le scelte salvate nel menu); `&touch` forza i comandi a schermo
- `&avversari=3|5|7`, `&griglia=monomarca|classe|multiclasse`, `&qualifica=1`, `&partenza=lanciata`, `&usura=1`,
  `&benzina=mezza`, `&danni=1` — le regole della gara (`src/raceRules.ts`)
- `?giorno=2026-03-14` — la gara di quel giorno, finché è quel giorno (il resto lo aggiunge il menu)
- `&lezione=frenata|traiettoria|ritmo|scia|bagnato|muri|esame` — una lezione di guida: decide pista, auto e meteo
- `&campionato=2` — la gara è la seconda del campionato in corso: auto, pilota, giri, difficoltà e regole li dice il salvataggio (lo usa il menu)
- `&stile=arcade` — lo [stile arcade](#stile-arcade): in prova libera e in gara; aperto così, anche il menu
  fa partire ogni sessione in questo stile. Gara del giorno, campionati e lezioni restano in simulazione
- `?lang=it|en` — la lingua
- `?demo` — l'auto guida da sola (autopilota)
- `?quota=verde|nero|sagoma|griglia|curve|colori|xray|combo` — stile del rilievo (vedi [docs/RILIEVO.md](docs/RILIEVO.md))

Per il debug e le schermate:

- `?schermata=piste|auto|piloti|modo|regole|giorno|lezioni|classifiche|campionato|impostazioni|assetto|comandi|editor|foto` — apri direttamente
  una schermata del menu; `&i=3` sceglie la voce di una lista, `&sezione=auto|guida|grafica|audio` la sezione di `assetto`
- `?cam=1` preset camera (da 0; 3 = dall'alto, 4 = con il nord in alto) · `?cielo=…` cielo · `?qualita=auto|alta|media|bassa` qualità grafica · `?tele` telemetria · `?s=1500` parti a 1500 m dal via ·
  `?mappa` vista dall'alto · `?pausa` · `?ghostprova`
- `?nopad` ignora i joypad (lo usano i controlli nel browser)

## Grafica

Tutto è nero pieno (auto, muri, edifici; l'asfalto invece è grigio scuro e i
guardrail grigio chiaro, tutti in `src/render/surfaceColors.ts`) e si vede solo tramite le
linee bianche, con rimozione delle linee nascoste. Le colline nascondono la pista:
per questo il suolo è verde scuro con una griglia tenue ogni 20 m, e i tratti di
pista dietro una collina sono tratteggiati («raggi X»). Gli altri stili sono in
IMPOSTAZIONI → GRAFICA → RILIEVO, con la galleria in [docs/RILIEVO.md](docs/RILIEVO.md).
Prima delle curve importanti (almeno 60°) ci sono i cartelli a 200 e 100 m.

La **notte** è disegnata da ciò che la illumina: ogni linea e l'asfalto sono
chiari quanto i fari che li raggiungono (i tuoi e quelli degli avversari: un
cono che si spegne a circa 160 m, una chiazza di luce sulla strada), sopra un
debole chiarore del cielo; la segnaletica orizzontale, i cartelli di frenata e
le frecce sono rifrangenti e rispondono da più lontano. Le luci di posizione
sono accese e gli stop si accendono col pedale, per tutte le auto (anche di
giorno, e nei replay). I circuiti delle gare in notturna sono illuminati dai
riflettori dove ci sono i loro pali. La **pioggia** bagna la strada: specchia
il cielo quando la guardi di striscio, le auto, i loro fari, i guardrail e i
semafori; ogni auto alza una nuvola d'acqua che cresce con la velocità e copre
parte della vista a chi segue da vicino; le gocce si allungano con la tua
velocità, e di notte si vedono solo nei fasci dei fari. L'aderenza è quella
della fisica (tutta la strada è bagnata allo stesso modo: non c'è una
traiettoria che si asciuga, quindi non è disegnata). In una gara con meteo
variabile tutto questo compare e svanisce con l'acqua sulla strada.

**La pista ricorda la sessione.** Una gomma che nella fisica striscia (freni
bloccati, pattinamento, una sbandata: scorrimento oltre il picco di aderenza,
per il carico su quella ruota) lascia il suo segno su asfalto e cordoli, le tue
come quelle degli avversari; sull'erba le ruote lasciano solchi e alzano erba e
terra; una ruota che striscia forte fuma, meno sotto la pioggia. Dove le auto
strisciano giro dopo giro i segni si sommano. Restano durante la pausa e dopo
RICOMINCIA (che rimette a posto le auto, non la pista), e un replay mostra la
pista com'è adesso; spariscono quando lasci la sessione. Si tengono gli ultimi
16 000 tratti, i più vecchi sfumano. La gomma è più scura del
grigio della strada: di giorno sono le nervature quasi nere
di un battistrada, di notte una striscia più scura nella chiazza dei fari,
sotto la pioggia una striscia opaca nel riflesso. I segni sono solo disegno:
l'aderenza è la stessa con o senza.

**Le ruote sono appese all'auto.** Una ruota è disegnata dove la mette la fisica:
segue la strada in giù finché ha corsa, poi se ne stacca con la cassa. Lo fanno
tutte e quattro su un dosso, una su un cordolo o in una curva forte, e una
sportiva a trazione anteriore alza la ruota interna dietro se ci
entra frenando. Finché è alzata,
l'ombra dell'auto sulla strada sotto di lei fa vedere anche da dietro quanto è in
alto. I replay tengono la posizione di ogni ruota; per i ghost e i replay delle
versioni precedenti si ricava dall'assetto dell'auto.

## Auto

<!--n:cars-->107<!--/--> auto reali leggendarie in 6 categorie (Formula e competizioni, hypercar,
sportive, muscle car, rally, classiche). Ognuna ha una scheda tecnica dai dati
pubblicati (un file per auto, `src/realCars/cars/`) che `src/realCars/spec.ts` traduce in parametri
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

In gara si sentono anche **le altre auto**: le tre più vicine, ognuna con il suo
motore, più piano e più cupe con la distanza (mute oltre 140 m), dal lato in cui
si trovano e con l'effetto Doppler delle velocità delle due auto
(`src/rivalSound.ts`, `src/rivalAudio.ts`). Un contatto con un avversario dà un
colpo. Nei replay si sente solo il motore del giocatore.

I **segnali degli eventi** (`src/cues.ts`) sono poche note sintetizzate: un bip
per ogni luce del semaforo e uno più acuto al via, un accordo che sale per il giro
migliore, uno più lungo per una nuova auto, due note basse per il giro annullato,
una cadenza alla bandiera, e bip appena udibili per i movimenti nei menu. Sono
nella tonalità del brano che sta suonando, seguono il VOLUME e il muto, e non si
sovrappongono mai: un segnale alla volta.

### Ghost

Il giro migliore viene registrato (20 Hz) e rigiocato come auto tratteggiata e
trasparente, salvato nel browser per pista, auto e pilota. L'HUD mostra il
**delta** rispetto al ghost nello stesso punto del giro. Un reset (R) durante il
giro lo invalida.

### Traiettoria ideale

**TRAIETTORIA IDEALE** disegna sull'asfalto la linea degli avversari (tasto I,
menu di pausa o *Guida e aiuti*; all'inizio è spenta). Il colore confronta la tua
velocità con quella che la tua auto regge in ogni punto davanti a te, al 90% del
suo limite e con le gomme e il meteo del momento: verde vai, giallo alza il
piede, rosso frena. Il rosso ti viene incontro mentre acceleri: frena quando ti
raggiunge. **SOLO FRENATE** nasconde il verde (`src/render/idealLine.ts`).

### Analisi del giro

**ANALISI DEL GIRO**, nella pausa e nei risultati appena ci sono due giri da
confrontare, mette il tuo ultimo giro valido contro il migliore fatto prima, il
giro precedente o un rivale importato: le curve che costano di più, con i metri
di frenata anticipata, i km/h che mancano a centro curva e quanto tardi arriva il
gas, e le tracce di distacco, velocità, pedali e sterzo per tutto il giro o una
curva alla volta (`src/lapAnalysis.ts`). I ghost registrati prima che i pedali
fossero salvati mostrano solo distacco e velocità.

### Regole di gara

**REGOLE DI GARA**, sotto le gare nella schermata MODALITÀ, vale per tutte le gare
che lanci da lì; ogni campionato ha le sue.

- **Avversari**: 3, 5 o 7, sulla tua stessa auto, su auto diverse veloci più o
  meno come la tua, o in **tre classi** insieme: auto più veloci e più lente nella
  stessa gara, e il risultato è il posto nella tua classe (`src/lineup.ts`).
- **Qualifica**: un giro lanciato da solo in pista decide la griglia. I tempi
  degli avversari vengono dal giro che hanno in programma
  (`src/race/qualifying.ts`). Un giro annullato parte ultimo; il menu di pausa la
  salta.
- **Partenza lanciata**: il gruppo arriva al traguardo in colonna a circa 80 km/h,
  guidato dal gioco; al via l'auto è tua.
- **Usura e soste** (da 3 giri in su): un treno di gomme dura circa il 60% della
  gara, meno se è più morbido o se lo fai scivolare, e consumandosi perde grip,
  prima piano e poi di colpo. La benzina si brucia e l'auto si alleggerisce; si
  può partire con mezzo pieno. **Per fermarti**: premi P (croce su, o il menu di
  pausa) in qualsiasi punto del giro, oppure rallenta ed entra tu nella corsia, dove
  è di fianco alla pista. Alla fine del giro il gioco porta l'auto lungo la corsia a
  80 km/h, si cambiano le gomme, si rifornisce e si ripara, poi te la ridà. Non
  all'ultimo giro. Si fermano anche gli avversari (`src/raceService.ts`, `src/pitLane.ts`),
  quando i secondi che perderebbero con le gomme vecchie sono più di quelli della
  sosta, e nel giro migliore per farla. Tutto è in scala con la gara, non con le
  auto vere.
- **L'ingegnere** (`src/race/engineer.ts`): in ogni gara l'HUD ha i distacchi in
  secondi da chi è davanti e da chi è dietro e quanto cambiano in un giro; dove ci
  sono le soste, i giri che restano nelle gomme, la posizione in cui rientreresti
  e un messaggio quando conviene fermarsi.
- **Riepilogo gara** (dai risultati): le posizioni giro per giro con le soste e la
  pioggia, e i tuoi giri uno per uno (`src/race/recapScreen.ts`).
- **Meteo variabile** (METEO → VARIABILE, da 3 giri in su): si parte sull'asciutto
  e piove, o il contrario, tra un quinto e due quinti della gara; la strada ci
  mette mezzo giro a bagnarsi e un giro ad asciugarsi (`src/raceWeather.ts`).
  Tutti partono con le gomme giuste; ai box ci sono le **gomme da pioggia**, e i
  meccanici montano quelle adatte alla strada che verrà, a meno che tu non scelga
  con G. Tengono dove le slick non tengono, e sull'asciutto perdono circa il 7%
  sul giro. Con un'auto da slick la sosta è d'obbligo; con le stradali conviene in
  una gara di 5 giri, e in una di 3 solo se il tempo cambia presto. Prima della pioggia il cielo si chiude, e l'HUD dice com'è la
  strada. I giri non fanno record. Il meteo di una gara di campionato e della
  gara del giorno è lo stesso ogni volta che la ricominci.
- **Danni**: gli urti forti tolgono carico, velocità di punta e potenza e storcono
  lo sterzo, a tutti: un'auto distrutta gira circa il 10% più lenta. Ai box si
  ripara, nelle gare da 2 giri in su, anche dove non c'è usura.
- **Bandiere**: gialla quando un'auto è ferma in pista più avanti, blu quando
  stai per essere doppiato. Gli avversari che stanno per essere doppiati si
  spostano. Nessuna penalità.
- **Carattere**: ogni pilota dell'IA ha piccole differenze di passo secondo il
  momento: in testa, dietro a qualcuno, sotto la pioggia, giro dopo giro
  (`src/characters.ts`). Restano dentro la fascia della difficoltà e non
  dipendono mai dal giocatore.

**Vecchia fisica.** Quando la fisica o le auto cambiano tanto da spostare i tempi
sul giro, i tempi fatti prima non si possono confrontare con quelli nuovi.
Restano, a parte: record, settori, ghost e rivali ripartono da una tabella nuova
e quelli di prima sono elencati alla voce **VECCHIA FISICA** nelle schede delle
piste e nei dati accanto a MODALITÀ. Non sono mai un obiettivo, un delta o un
record da battere. Chilometri, giri, gare, punti e auto sbloccate continuano come
prima. Un file di ghost esportato con la vecchia fisica si carica ancora come
rivale: gira in pista, segnato come vecchia fisica, senza distacco. ESPORTA GHOST
dà il ghost vecchio finché non ce n'è uno nuovo. L'era è un numero solo,
`PHYSICS_ERA` in `src/physicsEra.ts`, dove è scritto quando alzarlo; fa parte del
nome sotto cui i record sono salvati, quindi non c'è niente da migrare. Quando la
memoria del browser è piena i vecchi ghost sono gli ultimi a fare posto, solo ai
progressi, e il loro tempo resta.

## Piste

Sono i 23 circuiti reali del calendario di Formula 1 2026 (manca Madrid: in
OpenStreetMap il tracciato non si chiude ancora), più quelli che disegni o
fotografi. Monaco e Monza hanno uno scenario fatto a mano (porto, casinò,
galleria, la vecchia sopraelevata di Monza); le altre hanno uno scenario
generato dal tracciato: box, tribune alle curve principali, palazzi sui circuiti
cittadini, riflettori nelle gare in notturna, alberi altrove.

Ogni pista, comprese quelle disegnate da te, riceve inoltre dal tracciato il
suo arredo di bordo pista (`src/track/trackside.ts`): il portale di partenza
con i semafori, i cartelli a frecce all'esterno delle curve, le barriere di
gomme in fondo alle vie di fuga, le postazioni dei commissari, le passerelle
sui rettilinei lunghi, le reti sopra i muri dei cittadini e qualche sagoma di
riferimento di tipo generico scelta circuito per circuito (una torre, una ruota
panoramica, hangar, dune, pale eoliche, gru del porto...), così che un circuito
non somigli all'altro. Niente di tutto questo sta dove passa un'auto, e la
qualità più bassa ne disegna meno.

Quello che sembra solido è solido. Tribune, box, barriere di gomme, postazioni dei
commissari, gambe del portale e delle passerelle, pali dei riflettori, tronchi e
sagome di riferimento fermano l'auto, tua e dei rivali: `src/track/scenery.ts` e
`src/track/trackside.ts` dicono dove stanno le cose, e il disegno e l'urto
(`src/track/solids.ts`) leggono gli stessi dati. Le gomme cedono per mezzo metro e
trattengono l'auto; il cemento no. Le cose leggere non fermano nessuno: paletti,
cartelli di frenata, cartelli a frecce. Tutto sta a distanza da ogni tratto del
giro, e `tests/solids.test.ts` lo misura sul disegno finito di tutti i circuiti e
di alcune piste disegnate.

| GP | Pista | Lunghezza | Dislivello | Larghezza | Note |
|---|---|---|---|---|---|
| 1 | Albert Park (`albert-park`) | 5308 m (5278) | ~6 m | 13 m | muri; due tratti ricuciti lungo le strade del parco |
| 2 | Shanghai (`shanghai`) | 5459 m (5451) | ~6 m | 15 m | |
| 3 | Suzuka (`suzuka`) | 5807 m (5807) | ~45 m | 12 m | il ponte del “otto”: il tratto sopra passa a 7 m, tra i parapetti; sotto, una pila accanto alla strada |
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
   e scrive `src/track/circuits/<chiave>.ts`. I punti sono salvati compatti
   (centimetri interi, differenze seconde: `src/track/packedPoints.ts`), un quinto
   del peso degli stessi numeri scritti per esteso; `tests/trackData.test.ts`
   conserva l'impronta di ogni circuito, così un cambio di formato non può
   spostare un punto.

Esegui `python3 tools/build_circuit.py <chiave> <cartella-cache>` (o `all`), poi
`npx vitest run tests/circuits.test.ts`: controlla lunghezza, curve e dislivello e
fa fare all'autopilota un giro completo.

## Fisica

- 4 ruote indipendenti: rotazione propria, carico, slip ratio e slip angle.
- Gomme: Magic Formula di Pacejka con slip combinato, 3 mescole, temperatura.
- Sospensioni: molla, ammortizzatore, tampone di fine corsa e gomma in fila per ogni ruota,
  barre antirollio, cassa con altezza, beccheggio e rollio dinamici. Il carico di una
  ruota è quanto la sua gomma preme sulla strada: niente in aria, e niente prima di
  averla ritoccata. Ogni auto ha la sua corsa in su e in giù, il fondo batte sulla
  strada, e in volo né le gomme né la pendenza sotto la spingono.
- Come il rollio si divide fra gli assi dipende dal tipo di auto (`src/realCars/suspension.ts`:
  compatta sportiva, ponte rigido, fuoristrada, prototipo...). Di pubblicato c'è
  poco: quasi tutte sono stime, e sono segnate come tali. L'asse anteriore ne prende
  abbastanza perché un'auto sterzata da tastiera in velocità non vada in testacoda dove
  prima teneva; la Golf GTI e la Mini Cooper S, note per questo, perdono ancora la coda
  se si chiude il gas in una curva veloce.
- Gravità lungo la pendenza; differenziale aperto / autobloccante / bloccato: con quello
  aperto una ruota che gira a vuoto toglie la spinta all'altra. Inerzia del motore.
- TC e ABS veri sullo slip ratio della ruota; sterzo assistito che tiene le gomme
  anteriori al picco di slip; sterzo Ackermann.
- Muri (urto con poco rimbalzo + strisciata), erba, cordoli, aerodinamica con
  deportanza, resistenza al rotolamento. Dove una pista passa sopra sé stessa il
  tratto alto è un ponte anche per la fisica, come nel disegno: parapetti e
  guardrail d'accesso con lo stesso contatto dei muri, pile sotto, e ogni auto sul
  livello in cui si trova.
- Timestep fisso 1000 Hz. La fisica non dipende da Three.js e si testa da sola.

### Stile arcade

All'apertura il gioco chiede come vuoi guidare: **ARCADE** o **SIMULAZIONE**. L'ultima scelta è già in evidenza la volta
dopo, e la voce STILE del menu la cambia. Lo stile sta nell'indirizzo (`?stile=arcade`, `?stile=simulazione`): un indirizzo
che lo dice salta la domanda, e al menu si torna nello stesso stile. L'arcade guida le stesse auto con altri numeri, in
prova libera e in gara; campionati, gara del giorno e lezioni restano in simulazione.

- **Passo**, per tutte le auto, avversari compresi: tenuta ×1,6 e freni all'altezza, coppia ×1,8, rapporti più lunghi
  del 30%, resistenza dell'aria al 70%, niente limitatore, gomme sempre in temperatura, muri su cui si scivola di più,
  baricentro più basso di quanto cresce la tenuta. Con l'autopilota, su tutto il garage: giri più corti del 21% a Monza
  e a Monaco, velocità di punta più alte di oltre un quarto.
- **Guida**, solo per chi gioca: sterzo più ampio e più pronto da tastiera, meno inerzia d'imbardata, una gomma che
  oltre il picco continua a tenere, TC e ABS accesi. Tenuta un altro 20% in più, e ancora di più dietro;
  tutta la corsa dello sterzo vale l'aderenza che c'è a quella velocità, e la coda è tenuta dritta finché non chiedi una
  derapata. Baricentro ancora più basso e ammortizzatori doppi: le quattro
  ruote restano a terra e l'auto scivola invece di saltellare.
- **Derapata**: tieni lo sterzo a fondo sul gas per mezzo secondo (sopra i 65 km/h), oppure frena con lo sterzo ben
  girato: fino a 22°. Con sterzo e freno a mano (sopra i 43 km/h) fino a 35°. A piccoli tocchi di sterzo l'auto resta in
  aderenza. L'auto si mette di traverso dalla parte dello sterzo e ci resta finché lo tieni, senza perdere velocità se dai gas; riportato al centro, l'auto si raddrizza in
  poco più di mezzo secondo. In derapata lo sterzo dice quanto angolo, non quanto stretta è la curva. Sotto i
  43 km/h il freno a mano è un freno a mano.
- **Musica**: hard rock, heavy metal e punk, da 126 a 184 battiti al minuto (`J` cambia brano).

Non salva niente: né record, ghost e statistiche, né punti garage. Le regole di gara sono quelle
semplici (niente usura, benzina, danni, meteo che cambia) e la durata di una gara è ancora calcolata sui giri della
simulazione. Tutti i numeri sono in `src/arcade.ts`, da ritoccare guidando. La simulazione non ne è toccata: un'auto
che non è arcade guida come prima, cifra per cifra.

## Struttura

```
src/
  main.ts boot.ts     ingresso: carica il menu o la gara quando servono; pannello di avvio fallito
  race.ts             una sessione in pista: ne costruisce le parti e avvia il ciclo
  race/               le parti di una sessione: scena e mondo, tempi sul giro e record,
                      menu di pausa, replay, risultati, gara, tasti rapidi, suono, ciclo, hook di debug
  physics/            gomme (Pacejka) e auto (ruote, sospensioni, motore, cambio, aiuti)
  sim.ts              auto + pista: quota del suolo, erba, muri, ponti
  track/              formato pista, Monaco, Monza, sopraelevata, circuiti F1, curve, coordinate
  ai/                 pilota automatico (demo, avversari, classifiche): traiettoria, inviluppo di grip dell'auto, profilo di velocità del giro, guida
  realCars/           schede reali → parametri fisici e misure
  cars.ts garage.ts   catalogo auto, ordine del garage, punti e sblocchi
  raceRules.ts lineup.ts characters.ts   le regole di una gara, chi si schiera, come corre ogni pilota
  raceService.ts pitLane.ts   usura delle gomme, benzina, danni e soste
  raceWeather.ts      il meteo che cambia durante una gara
  daily.ts            la gara del giorno, dalla data
  lessons.ts lessonCourse.ts   le lezioni di guida: quali sono, come si guidano e si giudicano
  arcade.ts style.ts  lo stile arcade: i suoi numeri, e come una pagina lo chiede
  drivers.ts          piloti: tratti e bonus sull'auto
  championship/       campionati: classi, calendari, punti, classifica, forma dei rivali, salvataggio
  carStats.ts carScores.ts lapSim.ts   misure, punteggi 1–100, giro IA cronometrato
  data/               dati auto precalcolati, mappa del mondo per il mappamondo (compatta)
  render/             stile vettoriale, auto, pista, terreno, scenari, camera, notte e pioggia
  opponents.ts difficulty.ts slipstream.ts   il gruppo in gara: avversari IA e i loro livelli, posizioni, scia
  hud.ts gauges.ts    HUD di gara, contagiri e minimappa
  input.ts gamepad.ts touch.ts rumble.ts   tastiera, joypad, comandi a schermo, vibrazione
  touchSteer.ts steerSense.ts   dal pollice (o dall'inclinazione) allo sterzo, secondo la velocità dell'auto; la sensibilità
  fullScreen.ts       schermo intero in gara sul telefono: quando chiederlo, quando lasciar stare il giocatore
  audio.ts engineSound.ts engineDsp.ts engineWorklet.ts   motore, gomme e vento sintetizzati
  rivalSound.ts rivalAudio.ts cues.ts   motori degli avversari (distanza, lato, Doppler), segnali degli eventi
  music.ts            musica composta mentre suona
  ghost.ts ghostFile.ts replay.ts sectors.ts stats.ts   ghost del giro migliore, rivali, replay, record
  setup.ts            impostazioni e assetto salvati
  physicsEra.ts       quali tempi sul giro si possono confrontare: il numero da alzare quando cambia la fisica
  storage/            l'unico accesso alla memoria del browser, e ogni nome sotto cui sono salvati i dati
  i18n/               inglese sopra i testi italiani (una parte scaricata solo quando il gioco è in inglese)
  analytics.ts        conteggio delle visite (senza cookie)
  menu/ editor/ photo/  menu (un modulo per schermata in menu/screens/), editor piste, pista da foto
public/               icone, manifest web, modello del service worker (sw.js), script del contatore
tests/                realismo della fisica, auto, piste, piloti, dati del menu, sessione di gara, build e service worker
tools/                script OSM → pista, generatori dei dati auto, controlli nel browser
docs/                 auto (AUTO.md) e stili del rilievo (RILIEVO.md)
vite.config.ts        build di produzione: politica della pagina, anteprima del link, service worker, licenze
```

### Build e gioco senza connessione

`npx vite build` scrive `dist/`. Oltre al bundle di Vite, `vite.config.ts` e
`tools/siteBuild.ts`:

- dividono il gioco in parti caricate quando servono (menu, gara, i testi in
  inglese, three.js per conto suo, così si riscarica solo quando viene aggiornato);
- scrivono il **service worker** da `public/sw.js` con l'elenco dei file di
  quella build e un nome di cache ricavato dal loro contenuto: una visita basta
  per avere tutto il gioco senza connessione, e ogni rilascio sostituisce la
  cache precedente;
- aggiungono alla pagina una **Content-Security-Policy**: gli script arrivano
  solo dal sito (lo script del contatore di visite è servito da
  `public/count.js`, non da terzi);
- aggiungono i tag per l'anteprima del link (l'indirizzo del sito è `SITE_URL`
  in `tools/siteBuild.ts`);
- scrivono `THIRD-PARTY-LICENSES.md` con le licenze delle librerie incluse.

Il server di sviluppo (`npm run dev`) non fa nulla di questo e non registra il
service worker.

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
10. ✅ Campionati a punti
11. ✅ Regole di gara: qualifica, classi, usura, benzina, soste, danni; carattere dei piloti; gara del giorno
12. ✅ Ingegnere ai box, riepilogo gara, lezioni di guida
13. Mappatura volante

## Privacy

La versione pubblica conta le visite con [GoatCounter](https://www.goatcounter.com)
(`lineeracer.goatcounter.com`): niente cookie né dati personali, solo conteggi
aggregati delle pagine (menu, pista e modalità) e di pochi eventi (auto scelta,
primo giro valido, gara finita, editor e pista da foto aperti, avvio fallito). Lo
script del contatore è servito dal sito stesso (`public/count.js`): la pagina non
carica codice da terzi. In `localhost` non viene contato nulla. Tutti i dati di gioco (record, ghost, assetto, sblocchi)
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
