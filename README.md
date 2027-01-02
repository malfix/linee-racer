# Linee Racer

*[Leggi in italiano](README.it.md)*

A driving game in the browser: white vector lines on black, realistic physics,
<!--n:cars-->107<!--/--> legendary real cars and 23 real circuits.

**▶ Play it: <https://malfix.github.io/linee-racer/>**

> The game speaks **Italian** and **English**: it picks the browser's language,
> and the **IT · EN** switch on the title screen, IMPOSTAZIONI / SETTINGS →
> LINGUA / LANGUAGE or `?lang=en` change it. The Italian texts are the source;
> English is applied on top by `src/i18n/`. The code, comments and this README
> are in English.

## Run it

```bash
npm install
npm run dev         # open the URL it prints (usually http://localhost:5173)
npm test            # physics and game logic tests (tests/ only)
npm run coverage    # the same, with a coverage summary
npm run typecheck   # the game and its tests, then the tools and build configuration
npm run lint        # oxlint: a small set of rules for mistakes, not style (.oxlintrc.json)
npm run build       # typecheck + production build in dist/
npm run cars:data   # re-measure every car + AI laps → src/data/carData/ (a few minutes; CARS=id,id only some)
npm run cars:lines  # redraw the cars that have a line model → src/data/carLines/ (docs/MODELLI.md, in Italian)
npm run cars:docs   # rewrite the table of every car in docs/AUTO.md from that data
npm run camera:measure  # the camera from above: how much road shows at the braking points, how the picture turns, size of the car
npm run arcade:measure  # the arcade style beside the simulation: how much the car hops, leans and slides
npm run wheels:measure  # how light the wheels get and how far off the road they are drawn: in a bend, off a ramp, on whole laps
npm run touch:measure   # a simulated thumb on the on-screen steering: lanes held, slides caught, laps (over ten minutes)
```

Requirements: Node 24, the version in `.nvmrc` that CI uses too (`nvm use`);
Node 22.12 or later also works.

Three checks run the built game in a real browser. They need a build
(`npx vite build`) and Google Chrome, or a Chrome/Chromium executable named by
`CHROME`; each serves `dist/` by itself, no preview server needed:

- `npm run smoke`: menu → race → drive → audio → pause, the replay of a drive
  from the bonnet (the car, of which only the nose shows while driving, is shown whole), the English title
  screen, GARA RAPIDA from the title to the grid, the panel shown without WebGL,
  and a whole 3-lap race driven to the flag by the autopilot on a fast clock
  (the results must agree with the place, the points and the statistics saved),
  then a whole championship from the menu to the podium: four rounds, the table
  after each, picked up from the menu half way and the title recorded once.
  Screenshots go to `node_modules/.smoke`.
- `npm run perf`: the performance budget. Peak draw calls, triangles and lines
  per frame on Monaco, Monza and a race at Spa, CPU of the game logic, and the
  JS and the data each page downloads, and the size of the whole offline
  download, against `tools/perf-budget.json` (CI fails above it;
  `node tools/perf.mjs --write` re-bases it when the growth is wanted).
- `npm run offline`: after one visit the game starts without a connection, a
  missing page does not replace it, and a new deploy replaces the old cache.

CI (`.github/workflows/ci.yml`) runs all of this on the build made for
GitHub Pages and publishes that same build, only from `main` and only when
everything passed.

## How to play

Mouse, keyboard, gamepad (d-pad/stick, A confirm, B back) or touch. From the title screen:

- **GARA RAPIDA** (quick race): one press and you are on the grid of a one-lap
  race against three opponents, with the last track, car and driver and at the
  difficulty last chosen, all shown under the entry. Free practice and the
  longer races are under GIOCA.
- **GIOCA** (play): **track → car → driver → mode**.
  - **Track**: the 23 circuits in calendar order, plus your own. Each card shows
    the map, the elevation profile, length, climb, gradients, width, corners,
    straights, a **globe** with where the circuit is, and what you have done
    there (best lap and with which car, laps, km, time, races, wins and best finish).
  - **Car**: the garage, **slowest to fastest** (AI lap at Monaco + Monza).
    One garage for every track: 10 of the slowest cars are open from the start and
    the others open one at a time, slowest first, **every <!--n:cost-->9<!--/--> points**
    (fewer when the game has more cars, so that the whole garage always takes
    about the same driving: `carCost` in `src/garage.ts`). A point
    is a km of valid lap, on any track with any open car. In a race taken to the
    flag the km count again for the result: ×2 for a win on FACILE; ×3 and ×2
    for first and second on MEDIO; ×4, ×3 and ×2 for the podium on DIFFICILE;
    ×5, ×4, ×3 and ×2 for the four places on ESPERTO.
    The whole garage is <!--n:total-->873<!--/--> points: about <!--n:laps-->169<!--/--> clean laps alone, or <!--n:wins-->19<!--/--> three-lap
    wins on MEDIO. The title, the car and mode screens, the pause and the
    results show the next car and how far it is; locked cars are shown, with
    the points they still need. Left and right change car, up and down the
    category (or only the open cars), PgUp / PgDn and LB / RB move ten cars at
    a time; the row above the card does the same with a finger.
  - **Driver**: 10 fictional drivers, each improving ONE characteristic of the car.
  - **Mode**: free practice, or a race of 1, 3, 5 or 10 laps (the longest only
    where it ends within 45 minutes) against the AI, 3 opponents in your own car
    unless **REGOLE DI GARA** (race rules, below) says otherwise. The
    conditions of the race are chosen here: **difficulty** of the opponents
    (facile / medio / difficile / esperto: pace, how late they brake, how they
    use the slipstream), **weather** (dry, rain or changeable) and **time** (day or night).
    The levels are measured against the **limit** of the car on that track, the
    lap of a point mass with the car's grip and power on the racing line: the
    fastest opponent laps 35-47% slower than it on FACILE, 11-15% on MEDIO,
    3-5% on DIFFICILE and 2-3% on ESPERTO, where it is the driver of the
    reference laps (`tests/difficulty.test.ts` keeps the bands). The opponents
    line up from the fastest to the slowest, with you behind them. This
    screen also shows your records for that track + car + driver, and exports
    your ghost or imports a rival's.
- **GARA DEL GIORNO** (race of the day): one race a day, worked out from the date,
  so it is the same for everybody on the same version: circuit, car (lent if it
  is locked), weather, rules and opponents. Driver and difficulty are yours. It
  can be driven again until midnight: the best result at each difficulty and the
  days in a row are kept. There is no server and nothing is sent.
- **LEZIONI DI GUIDA** (driving lessons): seven short exercises in a borrowed car:
  braking, racing line, rhythm, slipstream, wet road, walls, and an exam. Each has
  gold, silver and bronze times, measured on the autopilot, and says what to do
  on the way; if it goes wrong it says why. They give medals, not garage points
  or records (`src/lessons.ts`).
- **CAMPIONATO** (championship): five series of races with a points table,
  from the first cars of the garage on the simplest tracks to the fastest on the hardest:
  **Trofeo Primi Passi** and **Coppa del Sabato** (4 rounds), **Sfida dei
  Cordoli**, **Caccia ai Trecento** and **Corona delle Linee** (5 rounds).
  - Nothing is written by hand but the names. The **classes** are five
    equal parts of the garage (some <!--n:classSize-->21<!--/--> cars each): the first holds the ten
    cars open from the start and, to fill it, the slowest of the others; the
    cars that remain, in garage order, make the other four. The **calendars**
    are the 23 tracks sorted by how much they ask of a driver (corners per km,
    width, walls, laps the autopilot cannot keep clean) and dealt out in that
    order: every track is raced once, each series ends on its hardest round and
    the last one at Monaco.
  - Entering a championship takes **an open car of its class**, nothing else:
    the garage sets the pace (<!--n:classes-->108, 297, 495, 684<!--/--> points for the
    first car of classes two to five).
  - The **rules** (see [Race rules](#race-rules)) get richer from one series to
    the next, and are fixed when you enter:

    | Series | Opponents | Rules |
    |---|---|---|
    | Trofeo Primi Passi | 3, your same car | none |
    | Coppa del Sabato | 5, same class | none |
    | Sfida dei Cordoli | 5, same class | qualifying, damage |
    | Caccia ai Trecento | 5, same class | qualifying, rolling start, wear and stops; round 3 with changeable weather |
    | Corona delle Linee | 7, three classes | qualifying, wear and stops, damage; rounds 2 and 4 with changeable weather |

  - The opponents and their cars are the same for the whole series. Each has a
    strength and a form of the day, drawn from the championship's seed: it does
    not look at the table and waits for nobody, and it always stays inside the
    pace of the difficulty chosen.
  - A round lasts 4 to 8 minutes, 7 to 12 where tyres wear (the laps depend on
    car and track). **Points 10 · 6 · 3 · 1** with four cars in the table,
    **15 · 10 · 7 · 4 · 2 · 1** with six; with three classes only yours scores.
    Level on points, wins count, then the latest round.
  - Car, driver and difficulty stay as chosen at the start. A round can be
    restarted until the flag: the result at the line is final.
  - The championship is saved after every round: closing the page mid-race
    loses that race only. From the menu you resume it or abandon it (one runs
    at a time).
  - Rounds pay garage points like any other race; winning the championship adds
    **10 / 15 / 20 / 25 points** (facile / medio / difficile / esperto), once per championship
    and difficulty. Won in a row on MEDIO they fill the garage in about two
    hours, some ten minutes less than without the prizes.
  - The best final place in each championship, by difficulty, stays on the
    list; how many you finished and won is in I TUOI DATI too.
- **CLASSIFICHE** (rankings): autopilot lap times of every car on each of the 23 tracks, by category: a fast,
  clean lap on the racing line, 1 to 4% off the limit of the car (the pace of the fastest opponent on ESPERTO).
- **LE MIE PISTE** (my tracks): **EDITOR PISTE** to draw your own track, and
  **PISTA DA FOTO** to photograph a track drawn on paper, drag the sheet's
  corners and see the loop detected live.
- **IMPOSTAZIONI** (settings):
  - **ASSETTO AUTO** (car setup): tyres, brakes, suspension, differential;
  - **GUIDA E AIUTI** (driving and aids): gearbox, traction control, ABS,
    steering assist, gamepad curve and rumble. TC and ABS default to
    **AUTOMATICO**: on while you drive with keys or on-screen pedals (which go
    straight to 100%), as the real car with a gamepad's analogue triggers;
    **DI SERIE** keeps every car as it left the factory, whatever you drive with;
  - **GRAFICA** (graphics): quality, camera, terrain style, sky, colours. **QUALITÀ** is
    **AUTOMATICA** by default: the game measures the frame time while you drive and, when
    the device does not hold 60 frames a second, gives up the glow first, then resolution
    and the reflections on a wet road, then the trackside detail, most of the spray, the
    older tyre marks and the light on the asphalt, and puts them back when there is room again;
    ALTA, MEDIA and BASSA stay fixed (BASSA draws the newest quarter of the tyre marks).
    The DALL'ALTO **camera** (from above) looks down at 80° and climbs with the speed: 55 m at a
    standstill, 220 m at 320 km/h. The picture turns with the direction of the car, about 0.4 s after
    it: the nose shows the turn first, then the ground comes round (at most 70° a second; it does not
    turn in a slide or a spin, nor at a standstill). In DALL'ALTO, NORD IN ALTO (north up) it never
    turns, as on a map: the car stands off the middle, with room ahead of it. What would
    cover the track (tunnel, bridges, buildings, trees) stays as an outline; a ring marks your
    car, and amber signs on the ground (300, 200, 100 and an arrow) tell the next bend before it is
    in the picture. Its numbers are at the top of `src/render/aboveCamera.ts`;
  - **AUDIO**: volume of the effects and of the music. The music is composed
    by the game as it plays, in 80s and 90s styles: outrun, eurobeat, italo
    disco, chiptune and big beat in a race (one piece per track), calmer in the menus;
  - **COMANDI** (controls): keys and gamepad;
  - **LINGUA** (language).

In a race: **Esc / Start** pauses (resume, restart, change track, menu).

If the game can not start (no WebGL 2 in the browser, a download that fails) it
says so, with a button back to the menu, instead of a black page.

### Drivers

Ten invented drivers (playful anagrams of famous champions). Each has two
character traits, which show in how the AI drives with them, and improves ONE car characteristic: grip,
power, traction, top speed, braking grip, tyres, downforce, off-road, lightness,
pick-up. For a driver at the limit of the reference car the test uses a bonus
is worth 0.1 to 1.5% of the lap time on average, and each is worth more on a
different kind of track (`tests/drivers.test.ts` checks it). The AI opponents have drivers too. Records,
ghosts and rivals are saved per track, car **and** driver.

## Controls

| Key | Gamepad | Action |
|---|---|---|
| ↑ / W | RT | throttle |
| ↓ / S | LT | brake (held when stopped → reverse) |
| ← → / A D | left stick | steer |
| Space | A | handbrake |
| Esc | Start | pause |
| R | Back | back on track |
| F | X | ghost on/off |
| N | | next track |
| C | Y | change camera: high 40°, low, bonnet, from above, from above with north up |
| E / Q | | gear up / down (with the manual gearbox) |
| M | | sound on/off |
| J | | next piece of music |
| I | d-pad down | racing line: off / braking only / full |
| T | | telemetry |
| B | | glow on/off |
| G | | tyres: road / sport / semi-slick (in a race with wear: the set for the next stop) |
| P | d-pad up | pit stop at the end of the lap, in the races that have them; again to cancel |
| L | | differential: open / limited-slip / locked |
| K | | stick curve: 1.0 linear … 2.2 (default 1.8) |
| 1 / 2 / 3 | | TC / ABS / steering assist |

On a phone or tablet the controls are on the screen: steer on the left (drag,
or tilt the device), pedals on the right. The travel follows the speed of the
car: at walking pace the whole lock is under the thumb, on a straight only what
the tyres can hold, spread over about a centimetre and a half. A ring shows the
steering the car is really given and a tick straight ahead, always where the
thumb landed; lift the thumb and the wheels straighten by themselves; dragging further on, or in a
slide, there is lock for the countersteer. **STEERING SENSITIVITY** (low, medium,
high) is in the pause menu, with drag / tilt and the side of the pedals, and in
*Driving and aids*.

On a phone or tablet the race takes the **full screen** at the first tap, and
holds the device on its side where the browser allows it (`src/fullScreen.ts`).
A browser gives it only to a tap on the page, and a page load ends it: every
race asks again. Left on purpose, it does not come back until the next race.
**FULL SCREEN** (yes, no) is in the pause menu and in *Graphics*. No browser on
an iPhone gives it to a page: there the title says, once, how to add the game to
the Home Screen, where it opens without the browser. The screen stays on while
you race.

A steering wheel shows up as a gamepad: steering usually works (axis 0), pedals
vary by brand. No force feedback in the browser.

### URL parameters

- `?pista=monaco&auto=ferrari-f40&pilota=nauda` — start straight on track (the menu uses these); `&gara=3` for a race.
  Without `auto` the car is the one a quick race would take (the last one used, if open). A car still locked can be
  driven this way, to try it: it earns no garage points and saves no records or statistics, and the game says so
- `&difficolta=facile|medio|difficile|esperto` the opponents, `&meteo=pioggia` wet track (`variabile`: it changes during the race), `&ora=notte` night
  (they override the choices saved in the menu); `&touch` forces the on-screen controls
- `&avversari=3|5|7`, `&griglia=monomarca|classe|multiclasse`, `&qualifica=1`, `&partenza=lanciata`, `&usura=1`,
  `&benzina=mezza`, `&danni=1` — the rules of the race (`src/raceRules.ts`)
- `?giorno=2026-03-14` — the race of that day, while it is that day (the menu adds the rest)
- `&lezione=frenata|traiettoria|ritmo|scia|bagnato|muri|esame` — a driving lesson: it decides track, car and weather
- `&campionato=2` — the race is round two of the championship in progress: car, driver, laps, difficulty and rules come from the save (the menu uses it)
- `&stile=arcade` — the [arcade style](#arcade-style): in free practice and in races; opened with it, the menu
  too starts every session in this style. The race of the day, championships and lessons stay in the simulation
- `?lang=it|en` — the language
- `?demo` — the car drives itself (autopilot)
- `?quota=verde|nero|sagoma|griglia|curve|colori|xray|combo` — terrain style (see [docs/RILIEVO.md](docs/RILIEVO.md))

For debugging and screenshots:

- `?schermata=piste|auto|piloti|modo|regole|giorno|lezioni|classifiche|campionato|impostazioni|assetto|comandi|editor|foto` — open a menu
  screen directly; `&i=3` picks the entry of a list, `&sezione=auto|guida|grafica|audio` the section of `assetto`
- `?cam=1` camera preset (from 0; 3 = from above, 4 = with north up) · `?cielo=…` sky · `?qualita=auto|alta|media|bassa` graphics quality · `?tele` telemetry · `?s=1500` start 1500 m after the line ·
  `?mappa` top view · `?pausa` · `?ghostprova` · `?subito` builds the session in one go, without the entrance
- `?nopad` ignores gamepads (the browser checks use it)

## Graphics

Everything is solid black (cars, walls, buildings) and shows only through its
lines, with hidden-line removal. The asphalt is dark grey and the guard rails
are light grey (all their greys: `src/render/surfaceColors.ts`). Hills hide the track, so the
ground is drawn dark green with a faint 20 m grid, and the stretches of track
hidden behind a hill are drawn dashed ("x-ray"). Other terrain styles are in
IMPOSTAZIONI → GRAFICA → RILIEVO; the gallery is in [docs/RILIEVO.md](docs/RILIEVO.md).
Before the big corners (60° or more) brake boards stand at 200 and 100 m.

**Night** is drawn from what lights it: every line and the asphalt are as bright
as the headlights that reach them (yours and the opponents': a cone that fades
out at about 160 m, a pool on the road), over a faint light from the sky; road
paint, brake boards and chevrons are reflective and answer from further away.
Tail lights are on, and the brake lights come on with the pedal for every car
(by day too, and in the replays). The circuits of the night races are floodlit
where their poles stand. **Rain** wets the road: it mirrors the sky at a
grazing angle, the cars, their lamps, the barriers and the start lights; each
car lifts a plume of spray that grows with its speed and hides part of the view
of whoever follows closely; the drops streak with your own speed, and at night
show only in the beams. The grip is the physics' (the whole road is equally
wet: there is no drying line, so none is drawn). In a race with changeable
weather all of this fades in and out with the water on the road.

**The track remembers the session.** A tyre that slides in the physics (locked
brakes, wheelspin, a slide: slip past the peak of the grip, times the load on
that wheel) leaves its mark on the asphalt and on the kerbs, yours and the
opponents' alike; on the grass the wheels leave ruts and throw up grass and
earth; a wheel sliding hard smokes, less in the rain. Where the cars slide lap
after lap the marks add up. They stay through a pause and through a restart
(RICOMINCIA puts the cars back, not the track), and a replay shows the track as
it is now; they go when you leave the session. The last 16 000 pieces are kept,
the oldest fading out. Rubber is darker than the grey of the road: by day the
ribs of a tread, nearly black, at night a darker streak in the pool of the
headlights, in the rain a dull streak in the sheen.
The marks are a picture only: the grip is the same with or without them.

**The wheels hang from the car.** A wheel is drawn where the physics has it: it
follows the road as far down as its travel allows, then leaves it with the body.
All four do over a crest, one on a kerb or in a hard bend, and a hot hatch lifts
its inner rear wheel when it is braked into one. While it is up, the shadow of the car on the road under it
shows from behind how high it is. Replays keep the place of every wheel; for
ghosts and for replays of older versions it is worked out from the attitude of the car.

## Cars

<!--n:cars-->107<!--/--> legendary real cars in 6 categories (Formula and racing, hypercars, sports,
muscle, rally, classics). Each has a spec sheet from published data
(one file per car, `src/realCars/cars/`) that `src/realCars/spec.ts` turns into physics
parameters; nothing is tuned for gameplay: performance, scores and lap times come
out of the simulation. Details, scores and all the numbers: [docs/AUTO.md](docs/AUTO.md).

### Engine sound

No audio samples: each engine is synthesised (Web Audio), and the sound is
**derived from what the engine is**, not tuned by ear. A car only declares its
`engine` spec; `src/engineSound.ts` derives the rest, together with idle,
limiter and the torque curve of the physics.

- **`cylinders` + `layout`** (`'linea'` inline, `'V'`, `'boxer'`; `crossplane: true`
  for an American V8) set the rhythm: one firing per cylinder every two revs, so the
  note is `rpm × cylinders / 120` Hz. Even firing (inline, flat-plane V, V12) sounds
  clean; uneven exhausts (cross-plane V8, boxer) add the in-between harmonics: the burble.
- **`aspiration`**: `'turbo'` adds the whistle and the blow-off on lift. The turbo
  spools where the torque curve reaches 95% of its peak.
- **`displacement`** (litres): bigger = deeper exhaust resonance.
- **`exhaust`** (0–1): how free the exhaust is: ~0.2 quiet road car, ~0.6 sports car,
  ~0.8–1 racing or rally car. From **0.5** up the car pops on the overrun at high revs.

The limiter and the idle roughness come from the physics and the spec.

In a race the **other cars are heard** too: the nearest three, each with its own
engine, quieter and duller with distance (silent beyond 140 m), on the side they
are on, and with the Doppler shift of the two cars' speeds (`src/rivalSound.ts`,
`src/rivalAudio.ts`). A contact with a rival knocks. Replays play the player's
engine only.

**Event cues** (`src/cues.ts`) are a few synthesised notes: one beep per start
light and a higher one at the go, a rising chord for a best lap, a longer one for
a new car, two low notes for a void lap, a cadence at the flag, and very quiet
blips for menu moves. They are in the key of the song that is playing, follow the
VOLUME slider and the mute, and never overlap: one cue at a time.

### Ghost

The best lap is recorded (20 Hz) and replayed as a dashed, transparent car,
saved in the browser per track, car and driver. The HUD shows the **delta** to
the ghost at the same point of the lap. A reset (R) during the lap voids it.

### Racing line

**TRAIETTORIA IDEALE** draws the opponents' line on the road (key I, the pause
menu or *Guida e aiuti*; off to begin with). Its colour compares the speed you
are doing with the one your car can hold at each point ahead, at 90% of its
limit and on the tyres and the weather of the moment: green go, amber lift, red
brake. The red comes towards you as you accelerate: brake when it reaches you.
**SOLO FRENATE** hides the green (`src/render/idealLine.ts`).

### Lap analysis

**ANALISI DEL GIRO**, in the pause and the results once there are two laps to
compare, puts your last valid lap against the best one before it, the lap before
or an imported rival: the corners that cost most, with the metres you braked
early, the km/h missing at the apex and how late the throttle came, and the
traces of gap, speed, pedals and steering for the whole lap or one corner at a
time (`src/lapAnalysis.ts`). Ghosts recorded before pedals were kept show the
gap and the speed only.

### Race rules

**REGOLE DI GARA**, under the races on the mode screen, applies to every race
started from there; each championship has its own.

- **Opponents**: 3, 5 or 7, in your same car, in different cars about as fast as
  yours, or in **three classes** at once: faster and slower cars share the road
  and the result is the place in your class (`src/lineup.ts`).
- **Qualifying**: one flying lap alone on the track decides the grid. The
  opponents' times come from the laps they plan (`src/race/qualifying.ts`). An
  invalid lap starts last; the pause menu skips it.
- **Rolling start**: the field comes to the line in column at about 80 km/h,
  driven by the game; at the go the car is yours.
- **Wear and stops** (from 3 laps up): a set of tyres lasts about 60% of the race,
  less if it is stickier or you slide it, and worn tyres lose grip, slowly and
  then all at once. Fuel burns and the car gets lighter; you can start on half a
  tank. **To stop**: press P (d-pad up, or the pause menu) at any point of the
  lap, or slow down and steer into the lane yourself where it is beside the road.
  At the end of the lap the game takes the car down the lane at 80 km/h, tyres,
  fuel and repairs are done, and it gives the car back. Not on the last lap. The
  opponents stop too
  (`src/raceService.ts`, `src/pitLane.ts`), when the seconds the old tyres would
  lose are more than the stop costs, on the best lap for it. It is all on the
  scale of the race, not of the real cars.
- **The engineer** (`src/race/engineer.ts`): in every race the HUD has the gaps in
  seconds to the car ahead and behind and how much they change in a lap; where
  there are stops, the laps left in the tyres, the place you would come back in,
  and a message when a stop pays.
- **Race summary** (RIEPILOGO GARA, from the results): the places lap by lap with
  the stops and the rain, and your laps one by one (`src/race/recapScreen.ts`).
- **Changeable weather** (METEO → VARIABILE, from 3 laps up): the race starts dry
  and it rains, or the other way round, between a fifth and two fifths of
  its distance; the road takes half a lap to soak and a lap to dry
  (`src/raceWeather.ts`). Everybody starts on the right tyres; **rain tyres**
  are in the pits, and the crew fits the ones for the road to come unless you
  choose with G. They hold where slicks do not, and lose about 7% of the lap in the
  dry. With a slick car the stop is a must; with road tyres it pays in a race of
  5 laps, and in one of 3 only if the weather turns early.
  Clouds close before the rain, and the HUD says how the road is. The laps set
  no records. The weather of a championship round and of the race of the day is
  the same each time you restart it.
- **Damage**: hard knocks cost downforce, top speed and power and bend the
  steering, for everybody: a wreck laps about 10% slower. The pits repair it, in
  races of 2 laps or more, also where there is no wear.
- **Flags**: yellow when a car is standing on the road ahead, blue when you are
  about to be lapped. The AI cars about to be lapped move over. No penalties.
- **Characters**: each AI driver has small differences of pace by the moment:
  in the lead, behind someone, in the rain, lap after lap (`src/characters.ts`).
  They stay inside the band of the difficulty and never depend on the player.

**Old physics.** When the physics or the cars change enough to move the lap
times, the times made before cannot be compared with the new ones. They are
kept, apart: records, sectors, ghosts and rivals start again in a new table, and
the old ones are listed under **VECCHIA FISICA** (old physics) on the track cards
and in the data beside MODALITÀ. They are never a target, a delta or a record to
beat. Kilometres, laps, races, points and open cars go on as before. A ghost file
exported with the old physics still loads as a rival: it drives on track, marked
as old physics, with no gap to it. ESPORTA GHOST gives the old ghost while there
is no new one. The era is one number, `PHYSICS_ERA` in `src/physicsEra.ts`, which
says when to raise it; it is part of the name records are stored under, so there
is nothing to migrate. When the browser's storage is full, old ghosts are the
last to make room, only for progress, and their lap time stays.

## Tracks

All 23 are real circuits from the 2026 Formula 1 calendar (Madrid is missing:
its OpenStreetMap layout does not close yet), plus the ones you draw or
photograph. Monaco and Monza have hand-built scenery (harbour, casino, tunnel,
the old Monza banking); the others get scenery generated from the layout:
the pit building, grandstands at the big corners, city blocks on the street
circuits, floodlights at the night races, trees elsewhere.

Every track, the ones you draw included, also gets its trackside furniture
from the layout (`src/track/trackside.ts`): the start gantry with its lights,
chevron boards round the outside of the corners, tyre walls at the end of the
run-off, marshal posts, footbridges over the long straights, catch fences on
the barriers of the street circuits, and a few landmark silhouettes of generic
kinds named per circuit (a tower, an observation wheel, hangars, dunes, wind
turbines, harbour cranes...), so that one circuit does not look like another.
None of it stands where a car drives, and the lowest quality step draws less
of it.

What looks solid is solid. Grandstands, pit buildings, tyre walls, marshal posts,
the legs of the gantry and of the footbridges, floodlight poles, tree trunks and
the landmarks stop a car, player and rivals alike: `src/track/scenery.ts` and
`src/track/trackside.ts` say where things stand, the drawing and the contact
(`src/track/solids.ts`) both read them. Tyre walls give way for half a metre and
hold the car; concrete does not. The light things do not stop anybody: marker
posts, brake boards, chevron boards. Everything keeps its distance from every
stretch of the lap, and `tests/solids.test.ts` measures it on the finished
drawing of all the circuits and of some drawn tracks.

| GP | Track | Length | Climb | Width | Notes |
|---|---|---|---|---|---|
| 1 | Albert Park (`albert-park`) | 5308 m (5278) | ~6 m | 13 m | walls; two gaps stitched along the park roads |
| 2 | Shanghai (`shanghai`) | 5459 m (5451) | ~6 m | 15 m | |
| 3 | Suzuka (`suzuka`) | 5807 m (5807) | ~45 m | 12 m | the figure-eight bridge: the upper part runs 7 m above, between parapets; a pier stands beside the road below |
| 4 | Sakhir (`bahrain`) | 5420 m (5412) | ~17 m | 15 m | |
| 5 | Jeddah (`jeddah`) | 6189 m (6174) | ~3 m | 12 m | walls |
| 6 | Miami (`miami`) | 5410 m (5412) | ~8 m | 13 m | walls |
| 7 | Montréal (`montreal`) | 4362 m (4361) | ~9 m | 12 m | walls |
| 8 | Monaco (`monaco`) | 3.3 km | ~41 m | 8–13.5 m | walls, tunnel, harbour, casino, pool |
| 9 | Barcelona (`barcellona`) | 4661 m (4657) | ~31 m | 13 m | |
| 10 | Spielberg (`spielberg`) | 4317 m (4318) | ~64 m | 13 m | one gap stitched along the roads |
| 11 | Silverstone (`silverstone`) | 5881 m (5891) | ~11 m | 15 m | |
| 12 | Spa (`spa`) | 6995 m (7004) | ~94 m | 12 m | |
| 13 | Hungaroring (`hungaroring`) | 4367 m (4381) | ~32 m | 12 m | |
| 14 | Zandvoort (`zandvoort`) | 4253 m (4259) | ~4 m | 11 m | |
| 15 | Monza (`monza`) | 5.75 km | ~16 m | 12 m | old banking, grandstands, park |
| 17 | Baku (`baku`) | 5969 m (6003) | ~32 m | 12 m | walls |
| 18 | Singapore (`singapore`) | 4967 m (4940) | ~12 m | 11 m | walls; some gaps stitched along the roads |
| 19 | Austin (`austin`) | 5502 m (5513) | ~18 m | 15 m | |
| 20 | Mexico City (`messico`) | 4312 m (4304) | ~4 m | 13 m | |
| 21 | Interlagos (`interlagos`) | 4308 m (4309) | ~43 m | 12 m | |
| 22 | Las Vegas (`las-vegas`) | 6210 m (6201) | ~21 m | 13 m | walls |
| 23 | Lusail (`lusail`) | 5426 m (5419) | ~4 m | 12 m | |
| 24 | Yas Marina (`yas-marina`) | 5297 m (5281) | ~10 m | 13 m | |

Length of the generated layout (official length in brackets).

The circuits are generated from OpenStreetMap by `tools/build_circuit.py` from
the list in `tools/circuits.json`:

1. download the OSM `type=circuit` relation (or the `highway=raceway` ways around a point);
2. repair the network: join close ends, stitch gaps along OSM roads or with short straights;
3. find the lap: walk the network without U-turns, keep the closed loop closest to
   the official length (within 8%);
4. race direction from one-way tags and the known direction of turn 1; start at the
   OSM start node, else in the middle of the pit straight;
5. resample every 8 m, smooth, add elevation (Copernicus GLO-90 via Open-Meteo) and
   write `src/track/circuits/<key>.ts`. The points are stored packed (whole
   centimetres, second differences: `src/track/packedPoints.ts`), a fifth of the
   download of the same numbers written out; `tests/trackData.test.ts` holds each
   circuit's fingerprint, so a change of storage cannot move a point.

Run `python3 tools/build_circuit.py <key> <cache-dir>` (or `all`), then
`npx vitest run tests/circuits.test.ts`: it checks length, corners and climb, and
has the autopilot drive a full lap. Elevations come from a 90 m terrain model and
widths are estimates, constant along the lap (Monaco's are measured from the
mapped kerbs). Monaco's elevation uses known heights (start 7 m → Casino 44 m →
pool 3 m) because the terrain model is not reliable in the city.

## Physics

- 4 independent wheels: own rotation, load, slip ratio and slip angle.
- Tyres: Pacejka Magic Formula with combined slip, 3 compounds, temperature.
- Suspension: spring, damper, bump stop and tyre in line for each wheel, anti-roll bars,
  body with dynamic height/pitch/roll. The load of a wheel is what its tyre pushes on the
  road with: none in the air, and none before it is down again. Each car has its own travel
  up and down, its floor strikes the road, and in flight neither the tyres nor the slope
  below push it.
- How the roll is shared between the axles goes by kind of car (`src/realCars/suspension.ts`:
  hatch, live axle, off-roader, prototype...). Little of it is published: most
  are estimates, and are marked so. The front takes enough of it for a car steered with a
  key at speed not to spin where it held before; the Golf GTI and the Mini Cooper S, known
  for it, still let their tail go when the throttle is shut in a fast bend.
- Gravity along the slope; open / limited-slip / locked differential: with an open one, a
  wheel that spins in the air takes the drive away from the other. Engine inertia.
- Real TC and ABS acting on the wheel's slip ratio; steering assist that keeps the
  front tyres at peak slip; Ackermann steering.
- Walls (impact with little bounce + scraping), grass, kerbs, aerodynamics with
  downforce, rolling resistance. Where a track passes over itself the upper road is
  a bridge for the physics as it is in the picture: parapets and approach rails with
  the contact of the walls, piers under it, and each car on the level it is at.
- Fixed 1000 Hz timestep. The physics does not depend on Three.js and is tested on its own.

### Arcade style

When it opens the game asks how you want to drive: **ARCADE** or **SIMULATION**. The last choice is in front the next time,
and the STYLE entry of the menu changes it. The style is in the address (`?stile=arcade`, `?stile=simulazione`): an address
that says it skips the question, and the way back to the menu keeps it. The arcade style drives the same cars with other
numbers, in free practice and in races; championships, the race of the day and the lessons stay in the simulation.

- **Pace**, of every car, the opponents' too: grip ×1.6 and brakes to match, torque ×1.8, gears 30% longer, 70% of
  the drag, no limiter, tyres always in their window, walls that are slid along more, a centre of mass lower by as
  much as the grip is higher. With the autopilot, on the whole garage: laps 21% shorter at Monza and at Monaco, top
  speeds more than a quarter higher.
- **Handling**, of the player's car alone: more steering lock, quicker from the keys, less yaw inertia, a tyre that
  keeps its grip past the peak, TC and ABS on. Another 20% of grip, and more at the rear;
  the whole travel of the steering is spread over the grip there is at that speed, and the tail is held straight until
  a drift is asked for. A centre of mass lower still and twice the damping: the four wheels
  stay on the road and the car slides instead of hopping.
- **Drift**: hold the steering right over on the throttle for half a second (above 65 km/h), or brake with the steering
  well over: up to 22°. With the steering and the handbrake (above 43 km/h) up to 35°. With short touches of the
  steering the car stays on the grip. The car goes sideways on the side of the steering and stays there while it is held, without losing speed on the throttle; with the steering back in the middle
  the car is straight in little more than half a second. In a drift the steering says how much angle, not how tight
  the bend is. Under 43 km/h the handbrake is a handbrake.
- **Music**: hard rock, heavy metal and punk, 126 to 184 beats a minute (`J` changes the piece).

It saves nothing: no records, ghosts or statistics, no garage points. The rules of a race are
the plain ones (no wear, fuel, damage or changing weather) and the length of a race is still worked out on the
simulation's laps. Every number is in `src/arcade.ts`, to be tuned by driving. The simulation is not touched by it:
a car that is not arcade drives as before, to the last digit.

## Project layout

```
src/
  main.ts boot.ts     entry point: loads the menu or the race on demand; start-up failure panel
  race.ts             a session on track: builds its parts and starts the loop
  race/               the parts of a session: stage and world, lap timing and records,
                      pause menu, replay, results, race flow, hot keys, sound, frame loop, debug hooks
  physics/            tyres (Pacejka) and car (wheels, suspension, engine, gearbox, aids)
  sim.ts              car + track: ground height, grass, walls, bridges
  track/              track format, Monaco, Monza, banking, F1 circuits, corners, coordinates
  ai/                 autopilot (demo, opponents, rankings): racing line, grip envelope of a car, speed profile of a lap, driver
  realCars/           real spec sheets → physics parameters and sizes
  cars.ts garage.ts   car catalogue, garage order, points and unlocks
  raceRules.ts lineup.ts characters.ts   the rules of a race, who lines up, how each driver races
  raceService.ts pitLane.ts   tyre wear, fuel, damage and pit stops
  raceWeather.ts      the weather that turns during a race
  daily.ts            the race of the day, from the date
  lessons.ts lessonCourse.ts   the driving lessons: what they are, how one is driven and judged
  arcade.ts style.ts  the arcade style: its numbers, and how a page asks for it
  drivers.ts          drivers: traits and car bonus
  championship/       championships: classes, calendars, points, table, the rivals' form, the save
  carStats.ts carScores.ts lapSim.ts   measurements, 1–100 scores, timed AI lap
  data/               precomputed car data, world map for the globe (packed)
  render/             vector style, cars, track, terrain, scenery, camera, night and rain
  opponents.ts difficulty.ts slipstream.ts   the race field: AI opponents and their levels, positions, slipstream
  hud.ts gauges.ts    race HUD, rev counter and minimap
  input.ts gamepad.ts touch.ts rumble.ts   keyboard, gamepad, on-screen controls, vibration
  touchSteer.ts steerSense.ts   from the thumb (or the tilt) to the steering, by the speed of the car; its sensitivity
  fullScreen.ts       full screen during a race on a phone: when to ask, when to leave the player alone
  audio.ts engineSound.ts engineDsp.ts engineWorklet.ts   synthesised engine, tyres, wind
  rivalSound.ts rivalAudio.ts cues.ts   the rivals' engines (distance, side, Doppler), event cues
  music.ts            music composed as it plays
  ghost.ts ghostFile.ts replay.ts sectors.ts stats.ts   best-lap ghost, rivals, replay, records
  setup.ts            saved settings and car setup
  physicsEra.ts       which lap times can be compared: the number to raise when the physics changes
  storage/            the one way to the browser storage, and every name saved data lives under
  i18n/               English on top of the Italian texts (a chunk downloaded only when the game is in English)
  analytics.ts        visit counting (no cookies)
  menu/ editor/ photo/  menus (one module per screen in menu/screens/), track editor, track from photo
public/               icons, web manifest, service worker template (sw.js), counter script
tests/                physics realism, cars, tracks, drivers, menu data, the race session, build and service worker
tools/                OSM → track scripts, car data generators, browser checks
docs/                 cars (AUTO.md) and terrain styles (RILIEVO.md), in Italian
vite.config.ts        production build: page policy, link preview, service worker, notices
```

### Build and offline play

`npx vite build` writes `dist/`. On top of Vite's bundle, `vite.config.ts` and
`tools/siteBuild.ts`:

- split the game in chunks loaded on demand (menu, race, the English texts,
  three.js on its own, so it is downloaded again only when it is upgraded);
- write the **service worker** from `public/sw.js` with the list of the files of
  that build and a cache name derived from their content: one visit stores the
  whole game for offline play, and each deploy replaces the previous cache;
- add a **Content-Security-Policy** to the page: scripts come from the site only
  (the visit counter script is served from `public/count.js`, not from a third party);
- add the link-preview tags (the site address is `SITE_URL` in `tools/siteBuild.ts`);
- write `THIRD-PARTY-LICENSES.md` with the notices of the bundled libraries.

The dev server (`npm run dev`) does none of this and registers no service worker.

## Roadmap

1. ✅ Vector scene, chase camera
2. ✅ Bicycle model, Pacejka, loads, aids
3. ✅ 4 independent wheels + differential, TC/ABS on slip ratio
4. ✅ Suspension (springs/dampers/anti-roll), elevation, Monaco
5. ✅ Best-lap ghost, variable width (measured at Monaco)
6. ✅ AI opponents
7. ✅ Driver choice (balanced car bonuses)
8. ✅ Track from a photo of the sheet
9. ✅ Garage with unlocks by points, globe
10. ✅ Championships on points
11. ✅ Race rules: qualifying, classes, wear, fuel, stops, damage; driver characters; race of the day
12. ✅ Race engineer, race summary, driving lessons
13. Steering wheel mapping

## Privacy

The public build counts visits with [GoatCounter](https://www.goatcounter.com)
(`lineeracer.goatcounter.com`): no cookies, no personal data, only aggregate
counts of pages (menu, track and mode) and of a few events (car chosen, first
valid lap, race finished, editor and photo import opened, a failed start). The
counter script is served by the site itself (`public/count.js`), so the page
loads no code from third parties. Nothing is counted on `localhost`. All game data (records, ghosts, setup, unlocks) stays in your
browser's local storage.

## License and credits

[PolyForm Noncommercial 1.0.0](LICENSE.md): you may use, copy, modify and share
the game for any **noncommercial** purpose (personal use, study, hobby, schools,
non-profits). Commercial use needs a separate agreement with the author.

Third-party data keeps its own license (details in [LICENSE.md](LICENSE.md)):

- track layouts © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, ODbL;
- elevation: Copernicus DEM GLO-90 (© DLR e.V. 2010-2014 and © Airbus Defence and
  Space GmbH 2014-2018, provided under COPERNICUS by the European Union and ESA),
  via the [Open-Meteo](https://open-meteo.com) Elevation API, CC BY 4.0;
- world map: [Natural Earth](https://www.naturalearthdata.com), public domain.

Linee Racer is an independent hobby project, not affiliated with or endorsed by
any car maker, team, circuit, championship or driver. Car and circuit names are
trademarks of their owners, used only to identify what the game simulates. The
drivers are fictional characters with parody names.
