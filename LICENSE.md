Required Notice: Copyright (c) 2026 Emanuele Malfarà

Linee Racer is licensed under the PolyForm Noncommercial License 1.0.0 (below):
you may use, copy, modify and share it for any noncommercial purpose.
Commercial use is not permitted without a separate license from the licensor.

The PolyForm license covers the code and the original content of the game.
The third-party data below keeps its own license, and its notices must be kept
in any copy or derivative work.

## Third-party data

**Track layouts: OpenStreetMap.** The centrelines, widths and features of the
real circuits are derived from OpenStreetMap data:
`src/track/monaco.ts`, `src/track/monza.ts`, `src/track/banking.ts`,
`src/track/circuits/*.ts` and the circuit list in `tools/circuits.json`.
Map data (c) OpenStreetMap contributors, available under the Open Database
License (ODbL) 1.0: https://www.openstreetmap.org/copyright
These derived track data are made available under the ODbL as well.

**Elevation: Copernicus DEM GLO-90, via Open-Meteo.** The elevation profiles of
the circuits in `src/track/circuits/` and of Monza (`src/track/monza.ts`) were sampled from
the Copernicus DEM GLO-90 through the Open-Meteo Elevation API.
Contains modified Copernicus DEM data: (c) DLR e.V. 2010-2014 and (c) Airbus
Defence and Space GmbH 2014-2018, provided under COPERNICUS by the European
Union and ESA; all rights reserved. Elevation API by Open-Meteo.com, data
licensed under CC BY 4.0: https://open-meteo.com/en/license

**World map: Natural Earth.** The coastlines and land borders of the globe in
the track menu (`src/data/world.json`) are simplified from Natural Earth 1:110m
data, which is in the public domain: https://www.naturalearthdata.com

**Car drawing: "Mini Cooper S" by kowalski_30.** The line model of the Mini
Cooper S (`src/data/carLines/mini-cooper-s.json`) is derived from the 3D model
"Mini Cooper S" (https://sketchfab.com/3d-models/mini-cooper-s-f4eaecb588254bfabf295fedfdf01775)
by kowalski_30 (https://sketchfab.com/kowalski_30), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: interior,
wheels and textures left out, reduced to a low-poly surface and a few lines,
and scaled to the published size of the car (tools/carLines). The author does
not endorse this game.

**Car drawing: "1987 Buick Grand National Regal GNX" by snafuj.** The line
model of the Buick GNX (`src/data/carLines/buick-gnx.json`) is derived from the
3D model "1987 Buick Grand National Regal GNX"
(https://sketchfab.com/3d-models/1987-buick-grand-national-regal-gnx-4572494cd9cd432e8da50efb5c7a47c9)
by snafuj (https://sketchfab.com/snafuj), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: wheels,
underbody, textures and the uprights of the rear bumper left out, boot spoiler
added, front bumper redrawn, headlamp recesses closed, reduced to a low-poly surface and a few lines,
and scaled to the published size of the car (tools/carLines). The author does
not endorse this game.

**Car drawing: "Fiat 500 - 1970 Model" by Parsa Farvadian.** The line model of
the Fiat 500 F (`src/data/carLines/fiat-500.json`) is derived from the 3D model
"Fiat 500 - 1970 Model"
(https://sketchfab.com/3d-models/fiat-500-1970-model-213cd126fcd744809fb7996eb88366f5)
by Parsa Farvadian (https://sketchfab.com/parsafarvadian), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: interior,
wheels, badge, number plate and door handles left out, folding roof added,
reduced to a low-poly surface and a few lines, and scaled to the published size
of the car (tools/carLines). The author does not endorse this game.

**Car drawing: "1965 Ford Mustang Convertible" by Kristian LaGrange.** The line
model of the Ford Mustang Convertible (`src/data/carLines/ford-mustang-1965.json`)
is derived from the 3D model "1965 Ford Mustang Convertible"
(https://sketchfab.com/3d-models/1965-ford-mustang-convertible-05f2a294087541ab82f681136d134344)
by Kristian LaGrange (https://sketchfab.com/kristian123), licensed under CC BY
4.0 (https://creativecommons.org/licenses/by/4.0/). It was modified: interior,
wheels, underbody, badges and number plates left out, lower body and wheel
arches raised, bonnet panels closed, bumpers, windscreen frame, mirror and
seats made again, a driver added, reduced to a low-poly surface and a few
lines, and scaled to the published size of the car (tools/carLines). The author
does not endorse this game.

**Car drawing: "[FREE] 2CV Charleston 1986" by MaximePages.** The line model of
the Citroën 2CV6 Charleston (`src/data/carLines/citroen-2cv.json`) is derived
from the 3D model "[FREE] 2CV Charleston 1986"
(https://sketchfab.com/3d-models/free-2cv-charleston-1986-abdb2d11268b405c90b117e0992693ee)
by MaximePages (https://sketchfab.com/pagesm), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: interior,
wheels, underbody, mirror, badges and number plates left out, canvas roof
closed, headlamps and bumpers made again, reduced to a low-poly surface and a
few lines, and scaled to the published size of the car (tools/carLines). The
author does not endorse this game.

**Car drawing: "Ferrari Testarossa 84 Low Poly" by kekis69.** The line model of
the Ferrari Testarossa (`src/data/carLines/ferrari-testarossa.json`) is derived
from the 3D model "Ferrari Testarossa 84 Low Poly"
(https://sketchfab.com/3d-models/ferrari-testarossa-84-low-poly-1786b089bfbb40ea9ecd9dc4f4e73127)
by kekis69 (now https://sketchfab.com/kekomag), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: interior,
wheels, badges and lettering left out, reduced to a low-poly surface and a few
lines, and scaled to the published size of the car (tools/carLines). The author
does not endorse this game.

**Car drawing: "Aston Martin DB5 (007)" by OddPhish3D.** The line model of the
Aston Martin DB5 (`src/data/carLines/aston-martin-db5.json`) is derived from the
3D model "Aston Martin DB5 (007)"
(https://sketchfab.com/3d-models/aston-martin-db5-007-ddaf22acac9a43e7831166609af26058)
by OddPhish3D (https://sketchfab.com/oddphish3d), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: wheels and
mirrors left out, bumpers redrawn, small lamps added, the rear arches raised and
the lower edge of the tail straightened, reduced to a low-poly surface and a few
lines, and scaled to the published size of the car (tools/carLines). The author
does not endorse this game.

**Car drawing: "1996 Ferrari 550 Maranello" by IsaacOldton.** The line model of
the Ferrari 550 Maranello (`src/data/carLines/ferrari-550-maranello.json`) is
derived from the 3D model "1996 Ferrari 550 Maranello"
(https://sketchfab.com/3d-models/1996-ferrari-550-maranello-6933508ef0124e638b01bd93ab0fbb15)
by IsaacOldton (https://sketchfab.com/IsaacOldton), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: interior,
wheels, badges and lettering left out, reduced to a low-poly surface and a few
lines, and scaled to the published size of the car (tools/carLines). The author
does not endorse this game.

**Car drawing: "DeLorean DMC-12" by JandroS.** The line model of the DeLorean
DMC-12 (`src/data/carLines/delorean-dmc-12.json`) is derived from the 3D model
"DeLorean DMC-12" (https://sketchfab.com/3d-models/delorean-dmc-12-7001f739fe594314b5a3081163577139)
by JandroS (https://sketchfab.com/JandroS), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: wheels, badge
and number plate left out, exhausts and the slats behind the doors drawn anew
and the face of the front bumper made upright from photographs, reduced to a low-poly surface and a few lines, and scaled to
the published size of the car (tools/carLines). The author does not endorse
this game.

**Car drawing: "BMW M1" by PapaX007.** The line model of the BMW M1 Procar
(`src/data/carLines/bmw-m1-procar.json`) is derived from the 3D model "BMW M1"
(https://sketchfab.com/3d-models/bmw-m1-a65d9f1c5fb64e289c8a0dfebd79ebc7)
by PapaX007 (https://sketchfab.com/PapaX007), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: interior,
wheels, badges, wipers and exhaust left out, changed from the road car into the
racing one (wide arches, front apron, skirts, rear wing and mirrors added),
reduced to a low-poly surface and a few lines, and scaled to the published size
of the car (tools/carLines). The author does not endorse this game.

**Car drawing: "BMW M1" by PapaX007, again.** The line model of the BMW M1, the
road car (`src/data/carLines/bmw-m1.json`), is derived from the 3D model "BMW M1"
(https://sketchfab.com/3d-models/bmw-m1-a65d9f1c5fb64e289c8a0dfebd79ebc7)
by PapaX007 (https://sketchfab.com/PapaX007), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: interior,
wheels, badges, wipers, exhausts and number plate left out, mirrors drawn again,
the slats over the engine laid on a flat bed, reduced to a low-poly surface and
a few lines, scaled to the published size of the car, roof slightly domed
(tools/carLines). The author does not endorse this game.

**Car drawing: "[FREE] BMW M3 E30" by Martin Trafas.** The line model of the
BMW M3 E30 (`src/data/carLines/bmw-m3-e30.json`) is derived from the 3D model
"[FREE] BMW M3 E30"
(https://sketchfab.com/3d-models/free-bmw-m3-e30-ac3c7013434e403e8faff87948caf422)
by Martin Trafas (https://sketchfab.com/Bexxie), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: wheels, badges,
lettering, exhaust and the lip of the rear wing left out, wing and mirrors drawn
again, sills straightened, reduced to a low-poly surface and a few lines, and scaled to the
published size of the car (tools/carLines). The author does not endorse this game.

**Car drawing: "Ferrari 250 GTO 1962" by Jayakrishnan Marath.** The line model
of the Ferrari 250 GTO (`src/data/carLines/ferrari-250-gto.json`) is derived
from the 3D model "Ferrari 250 GTO 1962"
(https://sketchfab.com/3d-models/ferrari-250-gto-1962-9dc5da1ed66a48b4b9dca4e6a508965f)
by Jayakrishnan Marath (https://sketchfab.com/jayhystic22), licensed under
CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). It was modified:
interior, wheels, textures, badges and lettering left out, reduced to a
low-poly surface and a few lines, scaled to the published size of the car, the
tail reshaped into a spoiler, and the openings on the nose and the vents on the
sides redrawn (tools/carLines). The author does not endorse this game.

**Car drawing: "Bugatti Veyron 16.4" by Jayakrishnan Marath.** The line model of
the Bugatti Veyron Super Sport (`src/data/carLines/bugatti-veyron-ss.json`) is
derived from the 3D model "Bugatti Veyron 16.4"
(https://sketchfab.com/3d-models/bugatti-veyron-164-29ecb587ea3644ebb09150960611cb7d)
by Jayakrishnan Marath (https://sketchfab.com/jayhystic22), licensed under
CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). It was modified:
engine, wheels, textures, badges and lettering left out, reduced to a low-poly
surface and a few lines, scaled to the published size of the car and lowered on
its wheels, and changed from the standard car into the Super Sport: closed deck
with two NACA ducts in the roof, rear wing lowered, front intakes, tail bumper,
diffuser and exhaust redrawn, mirrors remade (tools/carLines). The author does
not endorse this game.

**Car drawing: "2002 Audi RS6 Sedan" by o1o6o.** The line model of the Audi RS6
(`src/data/carLines/audi-rs6-c5.json`) is derived from the 3D model
"2002 Audi RS6 Sedan"
(https://sketchfab.com/3d-models/2002-audi-rs6-sedan-c39facb76c7e45b1b82a3bb4052bfc4a)
by o1o6o (https://sketchfab.com/o1o6o), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: wheels, brakes,
badges, number plates and textures left out, reduced to a low-poly surface and a
few lines, scaled to the published size of the car, and the sills straightened
(tools/carLines). The author does not endorse this game.

**Car drawing: "FREE Lancia Delta HF Integrale evo 2" by TARANTULA.** The line
model of the Lancia Delta HF Integrale Evoluzione
(`src/data/carLines/lancia-delta-evo.json`) is derived from the 3D model
"FREE Lancia Delta HF Integrale evo 2"
(https://sketchfab.com/3d-models/free-lancia-delta-hf-integrale-evo-2-85614131e0dc4613a948472aaa935fc7)
by TARANTULA (https://sketchfab.com/begemot.988888), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: rally lamps, mud
flaps, wheels, interior, badges, stickers and textures left out, reduced to a
low-poly surface and a few lines, scaled to the published size of the car, the
rear spoiler lowered and the grille redrawn (tools/carLines). The author does not
endorse this game.

**Car drawing: "1989 Ferrari 348 TB" by o1o6o.** The line model of the Ferrari
348 TB (`src/data/carLines/ferrari-348-tb.json`) is derived from the 3D model
"1989 Ferrari 348 TB"
(https://sketchfab.com/3d-models/1989-ferrari-348-tb-f09392bc037442a695f4d89036092518)
by o1o6o (https://sketchfab.com/o1o6o), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: wheels, badges
and textures left out, headlamps closed, reduced to a low-poly surface and a
few lines, and scaled to the published size of the car (tools/carLines). The
author does not endorse this game.

**Car drawing: "F1-75" by edwardtsai8230.** The line model of the Ferrari F1-75
(`src/data/carLines/ferrari-f1-75.json`) is derived from the 3D model "F1-75"
(https://sketchfab.com/3d-models/f1-75-ee1ea75bea7142d9a9fd872e5e03c2ae)
by edwardtsai8230 (https://sketchfab.com/edwardtsai8230), licensed under CC BY
4.0 (https://creativecommons.org/licenses/by/4.0/). It was modified: redrawn by
hand on its cross-sections as a low-poly surface and a few lines, sponsors,
wheels and textures left out, nose, halo and rear wing corrected, driver and
cooling slats added, and scaled to the size of the car (tools/carLines). The
author does not endorse this game.

**Car drawing: "Land Rover Defender 90 Lowpoly" by kekis69.** The line model of
the Land Rover Defender 90 (`src/data/carLines/land-rover-defender-90.json`) is
derived from the 3D model "Land Rover Defender 90 Lowpoly"
(https://sketchfab.com/3d-models/land-rover-defender-90-lowpoly-88e5f30687ec4d508cebafa876e014d6)
by kekis69 (now https://sketchfab.com/kekomag), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: redrawn by
hand on its measurements as a few flat panels and lines, interior, wheels,
number plate and lettering left out, spare wheel and roof windows added, and
scaled to the published size of the car (tools/carLines). The author does not
endorse this game.

**Car drawing: "Cybertruck" by Onur.** The line model of the Tesla Cybertruck
(`src/data/carLines/tesla-cybertruck.json`) is derived from the 3D model
"Cybertruck"
(https://sketchfab.com/3d-models/cybertruck-558ea6c828e64a87ae25ade1531c4180)
by Onur (https://sketchfab.com/onurpearl), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: redrawn by
hand on its measurements as a few flat panels and lines, narrowed and corrected
to the car that was sold (shoulder line, arches, bumpers, lamps, bed cover),
interior, wheels and door handles left out, mirrors added, and scaled to the
published size of the car (tools/carLines). The author does not endorse this
game.

**Car drawing: "Renault 5 Turbo Low Poly" by Cosmo.** The line model of the
Renault 5 Turbo 2 (`src/data/carLines/renault-5-turbo-2.json`) is derived from
the 3D model "Renault 5 Turbo Low Poly"
(https://sketchfab.com/3d-models/renault-5-turbo-low-poly-145b026b63194f0d9a729857a5a402ce)
by Cosmo (https://sketchfab.com/Cosmo_312), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: redrawn by
hand on its measurements as low-poly surfaces and lines, wheels, exhaust and
badge left out, arches, lamps, bumpers and bonnet corrected on photographs, and
scaled to the published size of the car (tools/carLines). The author does not
endorse this game.

**Car drawing: "Lancia Stratos HF - Rally - Alitalia Livery" by James Slater.**
The line model of the Lancia Stratos HF (`src/data/carLines/lancia-stratos.json`)
is derived from the 3D model "Lancia Stratos HF - Rally - Alitalia Livery"
(https://sketchfab.com/3d-models/lancia-stratos-hf-rally-alitalia-livery-76dfbe905346419d817fa03d1e46e547)
by James Slater (https://sketchfab.com/JamesSlater), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: interior,
wheels, textures, livery, sponsors and lettering left out, changed from the
rally car into the road one (lamps on the nose, roof vent, aerial, mud flaps and
exhausts removed; roof blade, slats, grille, small lamps and pipes redrawn),
reduced to a low-poly surface and a few lines, and scaled to the published size
of the car (tools/carLines). The author does not endorse this game.

**Car drawing: "Nissan Skyline R34 GTR" by Blue3D.** The line model of the
Nissan Skyline GT-R R34 (`src/data/carLines/nissan-skyline-r34.json`) is derived
from the 3D model "Nissan Skyline R34 GTR"
(https://sketchfab.com/3d-models/nissan-skyline-r34-gtr-6835b16977154068a5adb5445cd74ce6)
by Blue3D (https://sketchfab.com/Blueberry12), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: interior,
wheels, exhaust, badges and lettering left out, reduced to a low-poly surface and
a few lines, scaled to the published size of the car, and the mirrors made
narrower (tools/carLines). The author does not endorse this game.

**Car drawing: "Fiat Uno Turbo I.E Mk2" by boitaloran.** The line model of the
Fiat Uno Turbo i.e. (`src/data/carLines/fiat-uno-turbo.json`) is derived from the
3D model "Fiat Uno Turbo I.E Mk2"
(https://sketchfab.com/3d-models/fiat-uno-turbo-ie-mk2-56df35ff788e4c2a8ca59fcec5fe7158)
by boitaloran (https://sketchfab.com/boitaloran), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: interior,
wheels, exhaust, aerial, wipers, textures, badges and lettering left out, the
slot of the chin, the wheel wells and the recess of the plate closed, the lower
edge of the tail raised and the moulding of the rear arches made less proud,
reduced to a low-poly surface and a few lines, and scaled to the published size
of the car (tools/carLines). The author does not endorse this game.

**Car drawing: "Toyota Supra MK4 (LowPoly)" by Mike Farrant.** The line model of
the Toyota Supra MK4 (`src/data/carLines/toyota-supra-mk4.json`) is derived from
the 3D model "Toyota Supra MK4 (LowPoly)"
(https://sketchfab.com/3d-models/toyota-supra-mk4-lowpoly-36e53ad2f8f04e819baf5519dcb1bf7a)
by Mike Farrant (https://sketchfab.com/MikeFarrant), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: interior,
wheels, wipers, textures, badges and lettering left out, reduced to a low-poly
surface and a few lines, scaled to the published size of the car, and the
intakes at the foot of the doors added (tools/carLines). The author does not
endorse this game.

**Car drawing: "Mazda RX-7" by wallon.** The line model of the Mazda RX-7 FD
(`src/data/carLines/mazda-rx7-fd.json`) is derived from the 3D model "Mazda RX-7"
(https://sketchfab.com/3d-models/mazda-rx-7-45cb02e634ed477a9a04bb19813443f2)
by wallon (https://sketchfab.com/realwallon), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: interior,
wheels, textures and number plate left out, reduced to a low-poly surface and a
few lines, scaled to the published size of the car, the mirrors and the rear
wing redrawn with few faces, the nose redrawn as it was in 1992 (tools/carLines).
The author does not endorse this game.

**Car drawing: "1990 Honda NSX" by gaelgiraudo10.** The line model of the Honda
NSX (`src/data/carLines/honda-nsx.json`) is derived from the 3D model
"1990 Honda NSX"
(https://sketchfab.com/3d-models/1990-honda-nsx-b9c541ef47004870868bb3a2f767b85d)
by gaelgiraudo10 (https://sketchfab.com/gaelgiraudo10), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: interior,
engine, wheels and badges left out, reduced to a low-poly surface and a few
lines, scaled to the published size of the car, the rear bumper closed, and the
wing, the band of rear lamps and the seams of the bumpers drawn from photographs
(tools/carLines). The author does not endorse this game.

**Car drawing: "Mercedes Amg One" by 3dblender_1.** The line model of the
Mercedes-AMG One (`src/data/carLines/mercedes-amg-one.json`) is derived from the
3D model "Mercedes Amg One"
(https://sketchfab.com/3d-models/mercedes-amg-one-77b02e5a555d4819b490f67eeb348d22)
by 3dblender_1 (https://sketchfab.com/3dblender_1), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: interior,
wheels, brakes and textures left out, reduced to a low-poly surface and a few
lines, scaled to the published size of the car with its overhangs lengthened,
and the roof intake, fin, rear wing and mirrors remade (tools/carLines). The
author does not endorse this game.

**Car drawing: "Rimac Nevera" by 3dblender_1.** The line model of the Rimac
Nevera (`src/data/carLines/rimac-nevera.json`) is derived from the 3D model
"Rimac Nevera"
(https://sketchfab.com/3d-models/rimac-nevera-a56cbbb94174426c8011031ca6ca24ac)
by 3dblender_1 (https://sketchfab.com/3dblender_1), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: interior,
wheels, brakes, textures, badges and lettering left out, reduced to a low-poly
surface and a few lines, scaled to the size of the car in the game, the arches
widened over the tyres, and the mirrors, the wing and the diffuser redrawn
(tools/carLines). The author does not endorse this game.

**Car drawing: "Ford GT40 Mk II nr1" by Julian.** The line model of the Ford
GT40 Mk II (`src/data/carLines/ford-gt40-mk2.json`) is derived from the 3D model
"Ford GT40 Mk II nr1"
(https://sketchfab.com/3d-models/ford-gt40-mk-ii-nr1-ae378554e5214719842e476a19cd26af)
by Julian (https://sketchfab.com/julianrijken), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: wheels,
suspension, towing eyes, race numbers and textures left out, reduced to a
low-poly surface and a few lines, headlamp covers and nose lamps added, wheel
arches rounded, the rear haunch moved out by 4 mm, and scaled to the published
size of the car (tools/carLines).
The author does not endorse this game.

**Car drawing: "McLaren MP4/4 1978" by Ricardo_PG.** The line model of the
McLaren MP4/4 (`src/data/carLines/mclaren-mp4-4.json`) is derived from the 3D
model "McLaren MP4/4 1978"
(https://sketchfab.com/3d-models/mclaren-mp44-1978-bb4fe0e40ee740d38be4696c1a75a05d)
by Ricardo_PG (https://sketchfab.com/RickPG001), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: redrawn by
hand on its cross-sections as a low-poly surface and a few lines, interior,
engine, wheels, textures and paint left out, driver and mirrors added, wings,
roll hoop, windscreen, sidepods and tail corrected from photographs, and scaled
to the published wheelbase of the car (tools/carLines). The author does not
endorse this game.

**Car drawing: "Formula 1 || Lotus 49c" by dark_igorek.** The line model of the
Lotus 49C (`src/data/carLines/lotus-49.json`) is derived from the 3D model
"Formula 1 || Lotus 49c"
(https://sketchfab.com/3d-models/formula-1-lotus-49c-d08e707e8d4442469f3bfacd5d5d3441)
by dark_igorek (https://sketchfab.com/dark_igorek), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: redrawn by
hand on its cross-sections as a low-poly surface and a few lines, interior,
cables, wheels and textures left out, driver added, exhausts shortened, rear
wing raised after photographs, and scaled to the published wheelbase of the car
(tools/carLines). The author does not endorse this game.

**Car drawing: "Lamborghini Aventador SVJ | Low Poly | DOWNLOAD" by
angeeell301.** The line model of the Lamborghini Aventador SVJ
(`src/data/carLines/lamborghini-aventador-svj.json`) is derived from the 3D model
"Lamborghini Aventador SVJ | Low Poly | DOWNLOAD"
(https://sketchfab.com/3d-models/lamborghini-aventador-svj-low-poly-download-19fc0b74e840465790acd3e9327fc7e6)
by angeeell301 (https://sketchfab.com/angeeell301), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: wheels and
brakes left out, reduced to a low-poly surface and a few lines, scaled to the
published size of the car, rear wing redrawn, wheel arches made round, exhausts
enlarged, splitter drawn out, and mirrors moved in (tools/carLines). The author does not endorse
this game.

**Car drawing: "Lamborghini Countach LP400" by daelus.** The line model of the
Lamborghini Countach LP 400 (`src/data/carLines/lamborghini-countach.json`) is
derived from the 3D model "Lamborghini Countach LP400"
(https://sketchfab.com/3d-models/lamborghini-countach-lp400-cef185a8cd654827b5831f8cbff04ae2)
by daelus (https://sketchfab.com/chryssdaleheartallasgo), licensed under CC BY
4.0 (https://creativecommons.org/licenses/by/4.0/). It was modified: interior,
wheels, badges and lettering left out, headlamps closed, wheel arches raised,
air boxes and mirrors redrawn, reduced to a low-poly surface and a few lines,
and scaled to the published size of the car (tools/carLines). The author does
not endorse this game.

**Car drawing: "Audi R8" by jasonjliang.** The line model of the Audi R8 V10 plus
(`src/data/carLines/audi-r8.json`) is derived from the 3D model "Audi R8"
(https://sketchfab.com/3d-models/audi-r8-57c798d774004b38a1a08f62f9c76651)
by jasonjliang (https://sketchfab.com/jasonjliang), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: ground, light
beams, wheels, badges, number plates and textures left out, body set upright on
its wheels, rear wing redrawn, wheel arches made round, openings closed and drawn
by their edges, reduced to a low-poly surface and a few lines, and scaled to the
published size of the car (tools/carLines). The author does not endorse this game.

**Car drawing: "Lamborghini huracan" by jkazulyblanco.** The line model of the
Lamborghini Huracán LP 610-4 (`src/data/carLines/lamborghini-huracan.json`) is
derived from the 3D model "Lamborghini huracan"
(https://sketchfab.com/3d-models/lamborghini-huracan-dc5d8c922ada44cc87d4bd4f7d147929)
by jkazulyblanco (https://sketchfab.com/jkazulyblanco), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: interior, engine,
wheels, grilles, badges and textures left out, reduced to a low-poly surface and a
few lines, openings closed and drawn by their edges, wheel arches made round, lights
inside the lamps redrawn, and scaled to the published size of the car
(tools/carLines). The author does not endorse this game.

**Car drawing: "Subaru Impreza 22B_v2" by Lukas Scheermann.** The line model of
the Subaru Impreza 22B STI (`src/data/carLines/subaru-impreza-22b.json`) is
derived from the 3D model "Subaru Impreza 22B_v2"
(https://sketchfab.com/3d-models/subaru-impreza-22b-v2-dbd871a37f80439f982ca523c1de4eef)
by Lukas Scheermann (https://sketchfab.com/cainex30), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: wheels, wipers,
badges, number plate, exhaust and textures left out, reduced to a low-poly
surface and a few lines, scaled to the published size of the car, wings widened,
bonnet scoop and rear wing remade, and bonnet vents, bumper openings and fog
lamp covers redrawn (tools/carLines). The author does not endorse this game.

**Car drawing: "Chevrolet Camaro ZL1-1LE" by booth4684.** The line model of the
Chevrolet Camaro ZL1 1LE (`src/data/carLines/camaro-zl1-1le.json`) is derived
from the 3D model "Chevrolet Camaro ZL1-1LE"
(https://sketchfab.com/3d-models/chevrolet-camaro-zl1-1le-958fedaf07134d0fa13ca52136c4644b)
by booth4684 (https://sketchfab.com/booth4684), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: interior,
wheels, aerial, stripes, badges and textures left out, reduced to a low-poly
surface and a few lines, scaled to the published size of the car, wheel arches
tightened and sills straightened, rear wing and splitter redrawn, dive planes
added (tools/carLines). The author does not endorse this game.

**Car drawing: "Toyota AE86 Sprinter Trueno Zenki" by Martin Trafas.** The line
model of the Toyota Sprinter Trueno AE86 (`src/data/carLines/toyota-ae86.json`)
is derived from the 3D model "Toyota AE86 Sprinter Trueno Zenki"
(https://sketchfab.com/3d-models/toyota-ae86-sprinter-trueno-zenki-a5737bf3cc9b4179a6e5ebe173ff70d9)
by Martin Trafas (https://sketchfab.com/Bexxie), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: interior,
wheels, exhaust, mud flaps, wipers, badges, number plate and textures left out,
reduced to a low-poly surface and a few lines, scaled to the published size of
the car, and raised headlamps, door mirrors and the ends of the rear bumper
redrawn (tools/carLines). The author does not endorse this game.

**Car drawing: "Toyota MR2 SW20 Rev 2 (1993)" by Nominous.** The line model of the
Toyota MR2 Turbo (`src/data/carLines/toyota-mr2.json`) is derived from the 3D
model "Toyota MR2 SW20 Rev 2 (1993)"
(https://sketchfab.com/3d-models/toyota-mr2-sw20-rev-2-1993-2f371671ca984abea31e0f851e62918b)
by Nominous (https://sketchfab.com/nominous), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: interior,
wheels, plate, badges, aerial and materials left out, reduced to a low-poly surface and a
few lines, scaled to the published size of the car, the tail lamps replaced by
those of 1993, the joints of the T-bar roof and the side markers added, the
blade of the wing and the mirrors redrawn (tools/carLines). The author does not
endorse this game.

**Car drawing: "Toyota 2000GT" by AudreyGroneck.** The line model of the Toyota
2000GT (`src/data/carLines/toyota-2000gt.json`) is derived from the 3D model
"Toyota 2000GT"
(https://sketchfab.com/3d-models/toyota-2000gt-3e6a48df80e242fcb9ff8d07c2ac86fa)
by AudreyGroneck (https://sketchfab.com/AudreyGroneck), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: interior,
wheels, exhausts and textures left out, reduced to a low-poly surface and a few
lines, scaled to the published size of the car, the groove in the roof closed
and its front edge lowered, the rear arches raised, the tail moved back to its overriders, and shut lines,
headlamp lids, lamps, grille and rear window drawn anew after photographs
(tools/carLines). The author does not endorse this game.

**Car drawing: "Nissan Skyline R32 GTR" by Blue3D.** The line model of the
Nissan Skyline GT-R R32 (`src/data/carLines/nissan-skyline-r32.json`) is derived
from the 3D model "Nissan Skyline R32 GTR"
(https://sketchfab.com/3d-models/nissan-skyline-r32-gtr-e2a16f567a7e4d0ab99c0bd6460ba396)
by Blue3D (https://sketchfab.com/Blueberry12), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: interior,
wheels, floor, exhaust, wipers, door handles, number plate, badges and lettering
left out, reduced to a low-poly surface and a few lines, scaled to the published
size of the car, and the rear wing redrawn with flat faces (tools/carLines). The
author does not endorse this game.

**Car drawing: "1980 Audi Ur Quattro" by Robert Doman.** The line model of the
Audi quattro (`src/data/carLines/audi-quattro.json`) is derived from the 3D
model "1980 Audi Ur Quattro"
(https://sketchfab.com/3d-models/1980-audi-ur-quattro-b9ccdd8ddc154ee99ab153794042fd07)
by Robert Doman (https://sketchfab.com/RDoman), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: rally lamps,
livery, interior, wheels, exhaust, badges and textures left out, reduced to a
low-poly surface and a few lines, scaled to the published size of the car, the
crease over the front wheels raised by a centimetre, and bumpers, lamp band,
sills and rear spoiler redrawn (tools/carLines). The author does not endorse
this game.

**Car drawing: "Shelby Cobra 427" by dmitry04.** The line model of the Shelby
Cobra 427 (`src/data/carLines/shelby-cobra-427.json`) is derived from the 3D
model "Shelby Cobra 427"
(https://sketchfab.com/3d-models/shelby-cobra-427-452789440b5e46c682cb827eaed538d2)
by dmitry04 (https://sketchfab.com/dmitry04), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: interior,
engine, wheels, textures, badges and lettering left out, wheel arches raised
over the real tyres, front wings widened and fuller, bonnet scoop, stripes and driver
added, windscreen, roll hoop, side pipes and bumpers redrawn, reduced to a
low-poly surface and a few lines, and scaled to the size of the car
(tools/carLines). The author does not endorse this game.

**Car drawing: "1965 Alfa Romeo Giulia Sprint" by dagtholander.** The line model
of the Alfa Romeo Giulia Sprint GTA (`src/data/carLines/alfa-giulia-gta.json`)
is derived from the 3D model "1965 Alfa Romeo Giulia Sprint"
(https://sketchfab.com/3d-models/1965-alfa-romeo-giulia-sprint-3b30a0277a7b45a58496c843e6588212)
by dagtholander (https://sketchfab.com/dagtholander), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: interior,
engine, wheels, mirrors, exhaust, plate, number, badges and stickers left out,
reduced to a low-poly surface and a few lines, and scaled to the published size
of the car (tools/carLines). The author does not endorse this game.

**Car drawing: "1965 Pontiac GTO 6.5L Muscle Car" by Andrew Remeniski.** The
line model of the Pontiac GTO (`src/data/carLines/pontiac-gto.json`) is derived
from the 3D model "1965 Pontiac GTO 6.5L Muscle Car"
(https://sketchfab.com/3d-models/1965-pontiac-gto-65l-muscle-car-b8e67c62115d44ea922a1a2c56cee2eb)
by Andrew Remeniski (https://sketchfab.com/ajremeniski1), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: wheels, wipers,
mirror, aerial, door handles, exhausts, badges, lettering and textures left out,
wheel arches made round, grille closed, reduced to a low-poly surface and a few
lines, and scaled to the published size of the car (tools/carLines). The author
does not endorse this game.

**Car drawing: "1968 Chevrolet Chevelle SS" by Libau Media.** The line model of
the Chevrolet Chevelle SS 396 (`src/data/carLines/chevrolet-chevelle-ss.json`)
is derived from the 3D model "1968 Chevrolet Chevelle SS"
(https://sketchfab.com/3d-models/1968-chevrolet-chevelle-ss-7558ed69102a4d59be0ab1db25fc5dd3)
by Libau Media (https://sketchfab.com/robinmikart), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: wheels, mirror,
door handles, plate, badges, lettering and textures left out, bonnet scoop taken
down and replaced by two low bulges, wheel arches raised and made round, their
lip flattened, roof slightly domed, lamps and plate recess closed, reduced to a
low-poly surface and a few lines, and scaled to the published size of the car
(tools/carLines). The author does not endorse this game.

**Car drawing: "Dodge Charger 1969" by Ilya_1392.** The line model of the
Dodge Charger R/T (`src/data/carLines/dodge-charger-rt-1969.json`) is derived
from the 3D model "Dodge Charger 1969"
(https://sketchfab.com/3d-models/dodge-charger-1969-5d0a26841d5145289b72b7198469d872)
by Ilya_1392 (https://sketchfab.com/Ilya_1392), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: interior,
engine, chassis, wheels, badges, lettering, number plate and textures left out,
bonnet and door shut, reduced to a low-poly surface and a few lines, scaled to
the published size of the car, stripes round the tail added (tools/carLines). The author does not endorse this
game.

**Car drawing: "FREE 1975 Porsche 911 (930) Turbo" by Lionsharp Studios.** The
line model of the Porsche 911 Turbo 3.0 (`src/data/carLines/porsche-930-turbo.json`)
is derived from the 3D model "FREE 1975 Porsche 911 (930) Turbo"
(https://sketchfab.com/3d-models/free-1975-porsche-911-930-turbo-8568d9d14a994b9cae59499f0dbed21e)
by Lionsharp Studios (https://sketchfab.com/lionsharp), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: wheels, interior,
badges, stickers, number plates, fog lamps, aerial, exhaust and textures left out,
reduced to a low-poly surface and a few lines, scaled to the published size of the
car with narrower wheel arches, and the rear wing, the mirrors, the headlamps and the buffers of
the rear bumper redrawn (tools/carLines). The author does not endorse this game.

**Car drawing: "VW Beetle 1969" by Matej Ondra.** The line model of the
Volkswagen Beetle 1500 (`src/data/carLines/vw-beetle.json`) is derived from the
3D model "VW Beetle 1969"
(https://sketchfab.com/3d-models/vw-beetle-1969-3d166ec739cb440984cbcd17608675e0)
by Matej Ondra (https://sketchfab.com/mianted), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: interior,
wheels, rust and textures, badges, wipers and number plates left out, reduced to
a low-poly surface and a few lines, scaled to the published size of the car,
bumpers, tail pipes, tail lamps and mirrors redrawn, slots under the rear window
added (tools/carLines). The author does not endorse this game.

**Car drawing: "Alfa Romeo Competizione 8c" by lazercar.** The line model of the
Alfa Romeo 8C Competizione (`src/data/carLines/alfa-romeo-8c.json`) is derived
from the 3D model "Alfa Romeo Competizione 8c"
(https://sketchfab.com/3d-models/alfa-romeo-competizione-8c-f866f83f56c94bb282481053420ee6d4)
by lazercar (https://sketchfab.com/lazercar), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: wheels,
textures, badges, lettering and number plate left out, reduced to a low-poly
surface and a few lines, scaled to the published size of the car, wheel arches
made round, rear wings widened, roof edge, boot lid, shield and exhaust panel
corrected, tail lamps and exhausts redrawn (tools/carLines). The author does not
endorse this game.

**Car drawing: "Lamborghini Murcielago" by CanberkYucekok.** The line model of the
Lamborghini Murciélago (`src/data/carLines/lamborghini-murcielago.json`) is derived
from the 3D model "Lamborghini Murcielago"
(https://sketchfab.com/3d-models/lamborghini-murcielago-ed038ccfb8044acdaa781aac7e5ce7ef)
by CanberkYucekok (https://sketchfab.com/CanberkYucekok), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: wheels, badge and
lettering left out, reduced to a low-poly surface and a few lines, scaled to the
published size of the car, the intakes in front of the rear wheels made narrower and
redrawn, a gap in the sill closed (tools/carLines). The author does not endorse this game.

**Car drawing: "HW [XYZ]School (Detailing)" by Wearman.** The line model of the
Bugatti Type 35 (`src/data/carLines/bugatti-type-35.json`) is derived from the
3D model "HW [XYZ]School (Detailing)"
(https://sketchfab.com/3d-models/hw-xyzschool-detailing-911f869b1a7b4e91a75c96bd0eeb89ec)
by Wearman (https://sketchfab.com/wearman88), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: redrawn by hand
on its cross-sections as a low-poly surface and a few lines, engine, interior,
wheels, spare wheel, exhaust and brake cables left out, a driver added, and
scaled to the published wheelbase of the car (tools/carLines). The author does
not endorse this game.

**Car drawing: "Lotus- Seven" by perceval-66.** The line model of the Lotus
Seven S3 (`src/data/carLines/lotus-seven.json`) is derived from the 3D model
"Lotus- Seven"
(https://sketchfab.com/3d-models/lotus-seven-d4d94af953134786851eec3ce6ca3061)
by perceval-66 (https://sketchfab.com/perceval-66), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: redrawn by hand
on its cross-sections as a low-poly surface and a few lines, interior, wheels and
hood left out, front and rear wings replaced by those of the 1968-1970 cars, a
spare wheel, a grille and a driver added, and scaled to the published wheelbase
of the car (tools/carLines). The author does not endorse this game.

**Car drawing: "1970 Chaparral 2J" by andrew1234645.** The line model of the
Chaparral 2J (`src/data/carLines/chaparral-2j.json`) is derived from the 3D model
"1970 Chaparral 2J"
(https://sketchfab.com/3d-models/1970-chaparral-2j-6a98c08d4b73488baf05eca19e93d3cf)
by andrew1234645 (https://sketchfab.com/andrew1234645), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: redrawn by hand
as a low-poly surface and a few lines, its proportions corrected on photographs
to the published size of the car, numbers, badges, rivets, wheels and interior
left out, and a driver added (tools/carLines). The author does not endorse this
game.

**Car drawing: "Mercedes SLR Mclaren 2003 Low Poly" by Iron Minecart2.** The line
model of the Mercedes-Benz SLR McLaren (`src/data/carLines/mercedes-slr-mclaren.json`)
is derived from the 3D model "Mercedes SLR Mclaren 2003 Low Poly"
(https://sketchfab.com/3d-models/mercedes-slr-mclaren-2003-low-poly-263494ed4e1d4e5a8eff71a4f1486093)
by Iron Minecart2 (https://sketchfab.com/iron_minecart2), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: redrawn by hand on
its cross-sections as a low-poly surface and a few lines, interior, wheels and badge
left out, wheel arches and roof made round, windows closed, lamps, gills and shut lines
moved to where photographs show them, mirrors added, and scaled to the published
size of the car (tools/carLines). The author does not endorse this game.

**Car drawing: "AUDI R18" by Godheim.** The line model of the Audi R18 e-tron
quattro (`src/data/carLines/audi-r18.json`) is derived from the 3D model "AUDI R18"
(https://sketchfab.com/3d-models/audi-r18-3a5f4938e662429b8633120aa62805a4)
by Godheim (https://sketchfab.com/Godheim), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: the car is redrawn by
hand on sections measured on the model, scaled to the published size, with wheel arches
for the real tyres; livery, numbers, lettering, aerials, wheels and textures left out
(tools/carLines). The author does not endorse this game.

**Car drawing: "Willy Jeep" by Ranger_08.** The line model of the Willys MB Jeep
(`src/data/carLines/jeep-willys.json`) is derived from the 3D model "Willy Jeep"
(https://sketchfab.com/3d-models/willy-jeep-b635f6d5a7a045cf9bae3cc71952cd23)
by Ranger_08 (https://sketchfab.com/AnilkumarG), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: redrawn by hand on
its measurements as a low-poly surface and a few lines, markings, lettering, tools,
blackout lamps, mirrors, wheels, exhaust and textures left out, windscreen raised and
bumper widened, a ninth slot in the grille, a driver added, and scaled to the published size of the car
(tools/carLines). The author does not endorse this game.

**Car drawing: "Pagani Huaryra" by unleasharun.** The line model of the Pagani
Huayra (`src/data/carLines/pagani-huayra.json`) is derived from the 3D model
"Pagani Huaryra"
(https://sketchfab.com/3d-models/pagani-huaryra-9459144183d84434aabb592e540be03d)
by unleasharun (https://sketchfab.com/unleasharun), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: wheels,
lettering and textures left out, reduced to a low-poly surface and a few lines,
scaled to the published size of the car, mirrors widened to their published
span, tail lamps and exhausts redrawn (tools/carLines). The author does not
endorse this game.

**Car drawing: "Free Bugatti Chiron" by ALIEEEN.** The line model of the
Bugatti Chiron (`src/data/carLines/bugatti-chiron.json`) is derived from the 3D
model "Free Bugatti Chiron"
(https://sketchfab.com/3d-models/free-bugatti-chiron-374890e62c5a44e9a739ca638b6e0a18)
by ALIEEEN (https://sketchfab.com/ALIEEEN), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: interior,
engine, wheels, textures, badges and wipers left out, reduced to a low-poly
surface and a few lines, scaled to the published size of the car, front wheel
arches narrowed, tail closed and its lamp redrawn, mirrors remade
(tools/carLines). The author does not endorse this game.

**Car drawing: "Ford Sierra Cosworth RS500" by TheTallOne.** The line model of
the Ford Sierra RS500 Cosworth (`src/data/carLines/ford-sierra-rs500.json`) is
derived from the 3D model "Ford Sierra Cosworth RS500"
(https://sketchfab.com/3d-models/ford-sierra-cosworth-rs500-4ce93fca01c2461fa27a6dcab7b01aaf)
by TheTallOne (https://sketchfab.com/TheTallOne), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: interior,
wheels, underside, badges, wipers, number plates and textures left out, reduced to a
low-poly surface and a few lines, scaled to the published size of the car, the
sills straightened, the rear wing and the mirrors redrawn (tools/carLines).
The author does not endorse this game.

**Car drawing: "Citroën DS 19" by Jitske Bauwens.** The line model of the
Citroën DS 19 (`src/data/carLines/citroen-ds.json`) is derived from the 3D model
"Citroën DS 19"
(https://sketchfab.com/3d-models/citroen-ds-19-0f18d5dc34324abc9c1386cc30e961d7)
by Jitske Bauwens (https://sketchfab.com/Jitske_Bauwens), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: interior,
wheels, badges and number plates left out, reduced to a low-poly surface and a
few lines, scaled to the published size and wheelbase of the car, front arches
raised, rear skirts widened, sills, mirrors, side lamps and roof flashers redrawn
(tools/carLines). The author does not endorse this game.

**Car drawing: "Renault Alpine A110 lowPoly" by DINmatin.** The line model of the
Alpine Berlinette 1600 SC of 1973 (`src/data/carLines/alpine-a110-1973.json`) is
derived from the 3D model "Renault Alpine A110 lowPoly"
(https://sketchfab.com/3d-models/renault-alpine-a110-lowpoly-d39c04955c784d02acc09c159e0b6a82)
by DINmatin (https://sketchfab.com/DINmatin), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: rally livery,
numbers, sponsors, badges, textures, interior, wheels, wipers, aerial and exhaust
left out, reduced to a low-poly surface and a few lines, scaled to the published
size of the car, rear wheel arches raised, bumpers, round lamps and mirrors redrawn
(tools/carLines). The author does not endorse this game.

**Car drawing: "1961 Chevrolet Corvette" by Nathaniel Onandia.** The line model
of the Chevrolet Corvette C1 (`src/data/carLines/chevrolet-corvette-c1.json`) is
derived from the 3D model "1961 Chevrolet Corvette"
(https://sketchfab.com/3d-models/1961-chevrolet-corvette-8cddfa57a7d749adb5ddc279d3a56393)
by Nathaniel Onandia (https://sketchfab.com/nathanielonandia), licensed under
CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). It was modified:
interior, wheels, textures, badges, lettering, number plates, wipers, aerial and
door mirror left out, reduced to a low-poly surface and a few lines, scaled to
the published size of the car, bumpers, overriders and plate frame redrawn
(tools/carLines). The author does not endorse this game.

**Car drawing: "Porsche Spyder" by PapaX007.** The line model of the Porsche
550 Spyder (`src/data/carLines/porsche-550-spyder.json`) is derived from the 3D
model "Porsche Spyder"
(https://sketchfab.com/3d-models/porsche-spyder-587f1072f5c94c18bcb3cc36c235e87b)
by PapaX007 (https://sketchfab.com/PapaX007), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: interior,
wheels, chassis, badges, lettering and mirror left out, reduced to a low-poly
surface and a few lines, scaled to the published size of the car, windscreen and
lamps redrawn, a driver, seats, the tail pipe, the slots in the nose and the lamp of the
number plate added (tools/carLines). The author does not endorse this game.

**Car drawing: "1999 Honda S2000 AP1" by mc010699.** The line model of the Honda
S2000 (`src/data/carLines/honda-s2000.json`) is derived from the 3D model
"1999 Honda S2000 AP1"
(https://sketchfab.com/3d-models/1999-honda-s2000-ap1-737fd0a261fd4f32b431c838dcc57c0f)
by mc010699 (https://sketchfab.com/mc010699), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: interior,
wheels, textures, badges, lettering and number plates left out, reduced to a
low-poly surface and a few lines, scaled to the published size of the car, side
windows closed, roof smoothed into one dome, lamps and exhaust pipes redrawn
(tools/carLines). The author does not endorse this game.

**Car drawing: "Lada Niva" by Greg McKechnie.** The line model of the Lada Niva
(`src/data/carLines/lada-niva.json`) is derived from the 3D model "Lada Niva"
(https://sketchfab.com/3d-models/lada-niva-26ebf5872bce4ff4ad2baee41882d6b2)
by Greg McKechnie (https://sketchfab.com/mckechniegreg6), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: interior,
wheels, chassis, badges, wipers, number plate and textures left out, reduced to a
low-poly surface and a few lines, scaled to the published size and wheelbase of
the car, windows and underside closed, arch lips lowered, roof slightly domed,
bumpers and mirrors redrawn, air slots of the rear pillar added (tools/carLines).
The author does not endorse this game.

**Car drawing: "Triumph Spitfire MKIII" by Alexios Apokaukos.** The line model of the
Triumph Spitfire Mk IV (`src/data/carLines/triumph-spitfire.json`) is derived from the 3D
model "Triumph Spitfire MKIII", which shows a Mk IV
(https://sketchfab.com/3d-models/triumph-spitfire-mkiii-9c5c1a73f65046459051f9d0bf1132a0)
by Alexios Apokaukos (https://sketchfab.com/Alexios_Apokaukos), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: interior, wheels,
aerial, mirror, exhausts, badges and number plates left out, reduced to a low-poly
surface and a few lines, scaled to the published size of the car, bumpers, windscreen
frame and seats redrawn, a driver added (tools/carLines). The author does not endorse
this game.

**Car drawing: "Trabant" by Declan McCulloch.** The line model of the
Trabant 601 (`src/data/carLines/trabant-601.json`) is derived from the 3D model
"Trabant"
(https://sketchfab.com/3d-models/trabant-b2506c44e3004c998ce656cd07527124)
by Declan McCulloch (https://sketchfab.com/DeclanMcCulloch), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: interior,
wheels, mirror, exhaust, wipers, badge, number plate and textures left out, reduced to a
low-poly surface and a few lines, scaled to the published size of the car, roof
slightly domed, bumpers, headlamps and tail lamps redrawn, the vents on the rear pillars added
(tools/carLines). The author does not endorse this game.

**Car drawing: "Porsche Taycan (Low Poly)" by Legendeniuss.** The line model of the
Porsche Taycan Turbo S (`src/data/carLines/porsche-taycan.json`) is derived from the
3D model "Porsche Taycan (Low Poly)"
(https://sketchfab.com/3d-models/porsche-taycan-low-poly-ed49f9c9d9114debb30c302161c85dd2)
by Legendeniuss (https://sketchfab.com/Legendeniuss), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: wheels left out,
reduced to a low-poly surface and a few lines, scaled to the published size and
wheelbase of the car, the arches rounded, the roof slightly domed, the mouth, the
headlamp lights, the light bar and the door handles redrawn, the mirrors added
(tools/carLines). The author does not endorse this game.

**Car drawing: "1972 SAAB 99 - high poly" by bovee.senne.** The line model of the Saab 99
(`src/data/carLines/saab-99.json`) is derived from the 3D model "1972 SAAB 99 - high poly"
(https://sketchfab.com/3d-models/1972-saab-99-high-poly-1fb770eeb4304125a8c39333c05d201e)
by bovee.senne (https://sketchfab.com/bovee.senne), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: interior, wheels, badges,
lettering, wipers, number plates, exhaust, stripes and textures left out, reduced to a
low-poly surface and a few lines, scaled to the published size and wheelbase of the car,
wheel arches made round and higher, roof slightly domed, underside closed, bumpers,
mirrors, flashers and headlamps redrawn (tools/carLines). The author does not endorse this game.

**Car drawing: "Volvo 240 styled sedan car downloadable" by Libau Media.** The line
model of the Volvo 240 Turbo (`src/data/carLines/volvo-240.json`) is derived from
the 3D model "Volvo 240 styled sedan car downloadable"
(https://sketchfab.com/3d-models/volvo-240-styled-sedan-car-downloadable-66697669831b47cea7874fc8c4544e74)
by Libau Media (https://sketchfab.com/robinmikart), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: only one of its two
cars used, wheels, badge, number plates and textures left out, reduced to a low-poly
surface and a few lines, scaled to the published size and wheelbase of the car,
rear arches rounded, roof slightly domed, underside closed, bumpers and mirrors
redrawn, bar of the grille added (tools/carLines). The author does not endorse this game.

**Car drawing: "Hummer H1 (Retry School)" by Voxel_CG.** The line model of the
Hummer H1 (`src/data/carLines/hummer-h1.json`) is derived from the 3D model
"Hummer H1 (Retry School)"
(https://sketchfab.com/3d-models/hummer-h1-retry-school-580511d3b2df43f2bd2edda79655428c)
by Voxel_CG (https://sketchfab.com/voxel_cg), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: redrawn by hand
on its measurements as a low-poly surface and a few lines, interior, wheels,
aerials, brush guard, tow hooks, intake cap and rivets left out, doors, quarter
windows, lamps, mirrors and bumpers changed to those of the civilian car, the cab
made to lean in above the waist, and scaled to the published size and wheelbase
of the car (tools/carLines). The author does not endorse this game.

**Car drawing: "Ford Model T v2 Downloadable" by Libau Media.** The line model of the
Ford Model T (`src/data/carLines/ford-model-t.json`) is drawn on the measurements of
the 3D model "Ford Model T v2 Downloadable"
(https://sketchfab.com/3d-models/ford-model-t-v2-downloadable-028ff3c03a284216801eb05623c5b2a3)
by Libau Media (https://sketchfab.com/robinmikart), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). It was modified: redrawn as a few flat
panels and lines, scaled to the published wheelbase and width of the car, lettering,
interior, wheels and textures left out, bonnet widened towards the windscreen, louvres
and the bar of the windscreen added, tail lamp on both sides (tools/carLines). The
author does not endorse this game.

The other line models are drawn for this game.

## Third-party software

**three.js.** The published game bundles three.js (https://threejs.org),
Copyright (c) 2010-2026 three.js authors, under the MIT License. Its full
notice is written next to the bundle at every build
(`THIRD-PARTY-LICENSES.md` in the published site, from `build.license` in
`vite.config.ts`), together with the notices of any other bundled library.

**GoatCounter count.js.** `public/count.js` is the visit counter script of
GoatCounter (https://www.goatcounter.com), copied unchanged and served from
the site itself; it is released under the ISC license
(https://opensource.org/licenses/ISC), as its header says.

## Trademarks and names

Linee Racer is an independent hobby project. It is not affiliated with,
endorsed or sponsored by any car maker, racing team, circuit, championship or
driver. Car makes and models, circuit names and other trademarks belong to
their respective owners and are used only to identify the real cars and places
the game simulates. The car drawings are original line art. The drivers in the
game are fictional characters whose names are playful anagrams; any resemblance
to real people is a parody and implies no endorsement.

---

# PolyForm Noncommercial License 1.0.0

<https://polyformproject.org/licenses/noncommercial/1.0.0>

## Acceptance

In order to get any license under these terms, you must agree to them as both strict obligations and conditions to all your licenses.

## Copyright License

The licensor grants you a copyright license for the software to do everything you might do with the software that would otherwise infringe the licensor's copyright in it for any permitted purpose.  However, you may only distribute the software according to [Distribution License](#distribution-license) and make changes or new works based on the software according to [Changes and New Works License](#changes-and-new-works-license).

## Distribution License

The licensor grants you an additional copyright license to distribute copies of the software.  Your license to distribute covers distributing the software with changes and new works permitted by [Changes and New Works License](#changes-and-new-works-license).

## Notices

You must ensure that anyone who gets a copy of any part of the software from you also gets a copy of these terms or the URL for them above, as well as copies of any plain-text lines beginning with `Required Notice:` that the licensor provided with the software.  For example:

> Required Notice: Copyright Yoyodyne, Inc. (http://example.com)

## Changes and New Works License

The licensor grants you an additional copyright license to make changes and new works based on the software for any permitted purpose.

## Patent License

The licensor grants you a patent license for the software that covers patent claims the licensor can license, or becomes able to license, that you would infringe by using the software.

## Noncommercial Purposes

Any noncommercial purpose is a permitted purpose.

## Personal Uses

Personal use for research, experiment, and testing for the benefit of public knowledge, personal study, private entertainment, hobby projects, amateur pursuits, or religious observance, without any anticipated commercial application, is use for a permitted purpose.

## Noncommercial Organizations

Use by any charitable organization, educational institution, public research organization, public safety or health organization, environmental protection organization, or government institution is use for a permitted purpose regardless of the source of funding or obligations resulting from the funding.

## Fair Use

You may have "fair use" rights for the software under the law. These terms do not limit them.

## No Other Rights

These terms do not allow you to sublicense or transfer any of your licenses to anyone else, or prevent the licensor from granting licenses to anyone else.  These terms do not imply any other licenses.

## Patent Defense

If you make any written claim that the software infringes or contributes to infringement of any patent, your patent license for the software granted under these terms ends immediately. If your company makes such a claim, your patent license ends immediately for work on behalf of your company.

## Violations

The first time you are notified in writing that you have violated any of these terms, or done anything with the software not covered by your licenses, your licenses can nonetheless continue if you come into full compliance with these terms, and take practical steps to correct past violations, within 32 days of receiving notice.  Otherwise, all your licenses end immediately.

## No Liability

***As far as the law allows, the software comes as is, without any warranty or condition, and the licensor will not be liable to you for any damages arising out of these terms or the use or nature of the software, under any kind of legal claim.***

## Definitions

The **licensor** is the individual or entity offering these terms, and the **software** is the software the licensor makes available under these terms.

**You** refers to the individual or entity agreeing to these terms.

**Your company** is any legal entity, sole proprietorship, or other kind of organization that you work for, plus all organizations that have control over, are under the control of, or are under common control with that organization.  **Control** means ownership of substantially all the assets of an entity, or the power to direct its management and policies by vote, contract, or otherwise.  Control can be direct or indirect.

**Your licenses** are all the licenses granted to you for the software under these terms.

**Use** means anything you do with the software requiring one of your licenses.
