# Linee Racer

*[Leggi in italiano](README.it.md)*

A driving game in the browser: white vector lines on black, realistic physics,
50 legendary real cars and 23 real circuits.

**▶ Play it: <https://malfix.github.io/linee-racer/>**

> The game speaks **Italian** and **English**: it picks the browser's language,
> and ASSETTO / SETUP → LINGUA / LANGUAGE (or `?lang=en`) switches it. The
> Italian texts are the source; English is applied on top by `src/i18n/`.
> The code, comments and this README are in English.

## Run it

```bash
npm install
npm run dev         # open the URL it prints (usually http://localhost:5173)
npm test            # physics and game logic tests
npm run build       # typecheck + production build in dist/
npm run cars:data   # re-measure every car + AI laps → src/data/carData.json (a few minutes)
npm run cars:viewer # export the 3D car gallery → tools/car-viewer/
```

Requirements: Node 24 (as in CI). The smoke test (`npm run smoke`, after
`npx vite preview --port 4173`) needs a Chrome/Chromium path in `CHROME`; so
does the performance budget (`npm run perf`, after a build): peak draw calls,
triangles and lines per frame on Monaco, Monza and a race at Spa, CPU of the
game logic and bundle size, against `tools/perf-budget.json` (CI fails above it;
`node tools/perf.mjs <url> --write` re-bases it when the growth is wanted).

## How to play

Mouse, keyboard or gamepad (d-pad/stick, A confirm, B back). From the title screen:

- **GAREGGIA** (race): **track → car → driver → mode**.
  - **Track**: the 23 circuits in calendar order, plus your own. Each card shows
    the map, the elevation profile, length, climb, gradients, width, corners,
    straights, a **globe** with where the circuit is, and what you have done
    there (cars unlocked, best lap and with which car, laps, km, time).
  - **Car**: the garage, **slowest to fastest** (AI lap at Monaco + Monza).
    Unlocks are **per track**: on each track the 10 slowest cars are open from
    the start, and each next car unlocks when you complete a valid lap *of that
    track* with the car before it. A lap at Monaco unlocks nothing at Monza.
    Locked cars are shown, with what it takes to open them.
  - **Driver**: 10 fictional drivers, each improving ONE characteristic of the car.
  - **Mode**: free practice, or a 3- or 5-lap race against 3 AI opponents. This
    screen also shows your records for that track + car + driver, and exports
    your ghost or imports a rival's.
- **CLASSIFICHE** (rankings): autopilot lap times of every car on each of the 23 tracks, by category.
- **ASSETTO** (setup) of the last car: tyres, differential, brake bias, springs,
  anti-roll balance, TC, ABS, steering assist, stick curve, camera, terrain style.
- **EDITOR PISTE**: draw your own track. **PISTA DA FOTO**: photograph a track
  drawn on paper, drag the sheet's corners, and the loop is detected live.
- **COMANDI**: keys and gamepad.

In a race: **Esc / Start** pauses (resume, restart, change track, menu).

### Drivers

Ten invented drivers (playful anagrams of famous champions). Each has two
character traits (descriptive for now) and improves ONE car characteristic: grip,
power, traction, top speed, braking grip, tyres, downforce, off-road, lightness,
pick-up. The bonuses are balanced to the same value, about 0.6% of the lap time
on average, and each is worth more on a different kind of track
(`tests/drivers.test.ts` checks it). The AI opponents have drivers too. Records,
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
| C | Y | change camera |
| T | | telemetry |
| B | | glow on/off |
| G | | tyres: road / sport / semi-slick |
| L | | differential: open / limited-slip / locked |
| K | | stick curve: 1.0 linear … 2.2 (default 1.8) |
| 1 / 2 / 3 | | TC / ABS / steering assist |

A steering wheel shows up as a gamepad: steering usually works (axis 0), pedals
vary by brand. No force feedback in the browser.

### URL parameters

- `?pista=monaco&auto=ferrari-f40&pilota=nauda` — start straight on track (the menu uses these); `&gara=3` for a race
- `&meteo=pioggia` wet track, `&ora=notte` night (override the ASSETTO choice); `&touch` forces the on-screen controls
- `?schermata=auto|piloti|piste|assetto|comandi` — open a menu screen (debug)
- `?demo` — the car drives itself (autopilot)
- `?quota=verde|nero|sagoma|griglia|curve|colori|xray|combo` — terrain style (see [docs/RILIEVO.md](docs/RILIEVO.md))
- `?cam=1` camera preset · `?tele` telemetry · `?s=1500` start 1500 m after the line ·
  `?mappa` top view · `?pausa` · `?ghostprova` (debug)

## Graphics

Everything is solid black (asphalt, ground, walls, buildings) and shows only
through its white lines, with hidden-line removal. Hills hide the track, so the
ground is drawn dark green with a faint 20 m grid, and the stretches of track
hidden behind a hill are drawn dashed ("x-ray"). Other terrain styles are in
ASSETTO → RILIEVO; the gallery is in [docs/RILIEVO.md](docs/RILIEVO.md).
Before the big corners (60° or more) brake boards stand at 200 and 100 m.

## Cars

50 legendary real cars in 6 categories (Formula and racing, hypercars, sports,
muscle, rally, classics). Each has a spec sheet from published data
(`src/realCars/data.ts`) that `src/realCars/spec.ts` turns into physics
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

### Ghost

The best lap is recorded (20 Hz) and replayed as a dashed, transparent car,
saved in the browser per track, car and driver. The HUD shows the **delta** to
the ghost at the same point of the lap. A reset (R) during the lap voids it.

## Tracks

All 23 are real circuits from the 2026 Formula 1 calendar (Madrid is missing:
its OpenStreetMap layout does not close yet), plus the ones you draw or
photograph. Monaco and Monza have hand-built scenery (harbour, casino, tunnel,
the old Monza banking); the others get scenery generated from the layout:
the pit building, grandstands at the big corners, city blocks on the street
circuits, floodlights at the night races, trees elsewhere.

| GP | Track | Length | Climb | Width | Notes |
|---|---|---|---|---|---|
| 1 | Albert Park (`albert-park`) | 5308 m (5278) | ~6 m | 13 m | walls; two gaps stitched along the park roads |
| 2 | Shanghai (`shanghai`) | 5459 m (5451) | ~6 m | 15 m | |
| 3 | Suzuka (`suzuka`) | 5807 m (5807) | ~45 m | 12 m | the figure-eight bridge: the upper part runs 7 m above |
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
   write `src/track/circuits/<key>.ts`.

Run `python3 tools/build_circuit.py <key> <cache-dir>` (or `all`), then
`npx vitest run tests/circuits.test.ts`: it checks length, corners and climb, and
has the autopilot drive a full lap. Elevations come from a 90 m terrain model and
widths are estimates, constant along the lap (Monaco's are measured from the
mapped kerbs). Monaco's elevation uses known heights (start 7 m → Casino 44 m →
pool 3 m) because the terrain model is not reliable in the city.

## Physics

- 4 independent wheels: own rotation, load, slip ratio and slip angle.
- Tyres: Pacejka Magic Formula with combined slip, 3 compounds, temperature.
- Suspension: spring + damper per wheel, anti-roll bars, body with dynamic
  height/pitch/roll; loads come from the springs (dive, squat, roll, crests, dips).
- Gravity along the slope; open / limited-slip / locked differential; engine inertia.
- Real TC and ABS acting on the wheel's slip ratio; steering assist that keeps the
  front tyres at peak slip; Ackermann steering.
- Walls (impact with little bounce + scraping), grass, kerbs, aerodynamics with
  downforce, rolling resistance.
- Fixed 1000 Hz timestep. The physics does not depend on Three.js and is tested on its own.

## Project layout

```
src/
  physics/            tyres (Pacejka) and car (wheels, suspension, engine, gearbox, aids)
  sim.ts              car + track: ground height, grass, walls
  track/              track format, Monaco, Monza, banking, F1 circuits, corners, coordinates
  ai/autopilot.ts     autopilot (demo, opponents, rankings)
  realCars/           real spec sheets → physics parameters, side silhouettes
  cars.ts garage.ts   car catalogue, garage order and per-track unlocks
  drivers.ts          drivers: traits and car bonus
  carStats.ts carScores.ts lapSim.ts   measurements, 1–100 scores, timed AI lap
  data/               precomputed car data, world map for the globe
  render/             vector style, cars, track, terrain, scenery, camera
  menu/ editor/ photo/  menus, track editor, track from photo
tests/                physics realism, cars, tracks, drivers, menu data
tools/                OSM → track scripts, car data generators, smoke test, 3D car gallery
docs/                 cars (AUTO.md) and terrain styles (RILIEVO.md), in Italian
```

## Roadmap

1. ✅ Vector scene, chase camera
2. ✅ Bicycle model, Pacejka, loads, aids
3. ✅ 4 independent wheels + differential, TC/ABS on slip ratio
4. ✅ Suspension (springs/dampers/anti-roll), elevation, Monaco
5. ✅ Best-lap ghost, variable width (measured at Monaco)
6. ✅ AI opponents
7. ✅ Driver choice (balanced car bonuses)
8. ✅ Track from a photo of the sheet
9. ✅ Garage with per-track unlocks, globe
10. Driver character traits in races, steering wheel mapping

## Privacy

The public build counts visits with [GoatCounter](https://www.goatcounter.com)
(`lineeracer.goatcounter.com`): no cookies, no personal data, only aggregate
counts of pages (menu, track and mode) and of a few events (car chosen, first
valid lap, race finished, editor and photo import opened). Nothing is counted on
`localhost`. All game data (records, ghosts, setup, unlocks) stays in your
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
