import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { expect, it } from 'vitest';
import { REAL_CARS } from '../src/realCars/catalogue';
import { wheelSizes } from '../src/realCars/spec';
import { decodeLineModel, segmentsOf } from '../src/render/lineModel';
import { encode, type CarDrawing } from './carLines/encode';
import { GIULIA_GTA } from './carLines/alfa-giulia-gta';
import { ALFA_8C } from './carLines/alfa-romeo-8c';
import { alpineA110 } from './carLines/alpine-a110';
import { DB5 } from './carLines/aston-martin-db5';
import { QUATTRO } from './carLines/audi-quattro';
import { audiR18 } from './carLines/audi-r18';
import { RS6 } from './carLines/audi-rs6-c5';
import { M1 } from './carLines/bmw-m1';
import { M1_PROCAR } from './carLines/bmw-m1-procar';
import { audiS1E2 } from './carLines/audi-s1-e2';
import { GNX } from './carLines/buick-gnx';
import { M3_E30 } from './carLines/bmw-m3-e30';
import { corvetteC8Z06 } from './carLines/corvette-c8-z06';
import { bugattiType35 } from './carLines/bugatti-type-35';
import { CHIRON } from './carLines/bugatti-chiron';
import { VEYRON } from './carLines/bugatti-veyron-ss';
import { CAMARO_ZL1 } from './carLines/camaro-zl1-1le';
import { dodgeViperGts } from './carLines/dodge-viper-gts';
import { UNO_TURBO } from './carLines/fiat-uno-turbo';
import { F348 } from './carLines/ferrari-348-tb';
import { detomasoPantera } from './carLines/detomaso-pantera';
import { challengerRedeye } from './carLines/dodge-challenger-redeye';
import { ferrariF175 } from './carLines/ferrari-f1-75';
import { ferrariF2004 } from './carLines/ferrari-f2004';
import { ferrariF40 } from './carLines/ferrari-f40';
import { ferrariLaFerrari } from './carLines/ferrari-laferrari';
import { FIAT_500 } from './carLines/fiat-500';
import { CITROEN_2CV } from './carLines/citroen-2cv';
import { GTO } from './carLines/ferrari-250-gto';
import { F550 } from './carLines/ferrari-550-maranello';
import { TESTAROSSA } from './carLines/ferrari-testarossa';
import { draw, fitToCar, loosePieces, mirrored, patched, reshaped, splitParts, stripped, studio, turned, type Recipe } from './carLines/fromModel';
import { GT40 } from './carLines/ford-gt40-mk2';
import { fordModelT } from './carLines/ford-model-t';
import { SIERRA_RS500 } from './carLines/ford-sierra-rs500';
import { readGltf } from './carLines/gltf';
import { koenigseggAgeraRs } from './carLines/koenigsegg-agera-rs';
import { SVJ } from './carLines/lamborghini-aventador-svj';
import { COUNTACH } from './carLines/lamborghini-countach';
import { HURACAN } from './carLines/lamborghini-huracan';
import { MURCIELAGO } from './carLines/lamborghini-murcielago';
import { miuraSV } from './carLines/lamborghini-miura-sv';
import { defender90 } from './carLines/land-rover-defender-90';
import { NSX } from './carLines/honda-nsx';
import { S2000 } from './carLines/honda-s2000';
import { jaguarEType } from './carLines/jaguar-e-type';
import { jaguarXj220 } from './carLines/jaguar-xj220';
import { lotusEliseS1 } from './carLines/lotus-elise-s1';
import { DELOREAN } from './carLines/delorean-dmc-12';
import { DELTA } from './carLines/lancia-delta-evo';
import { STRATOS } from './carLines/lancia-stratos';
import { AMG_ONE } from './carLines/mercedes-amg-one';
import { COBRA } from './carLines/shelby-cobra-427';
import { mercedes300SL } from './carLines/mercedes-300sl';
import { mercedesClkGtr } from './carLines/mercedes-clk-gtr';
import { mercedesG636x6 } from './carLines/mercedes-g63-6x6';
import { mercedesSlrMclaren } from './carLines/mercedes-slr-mclaren';
import { IMPREZA_22B } from './carLines/subaru-impreza-22b';
import { lotusSeven } from './carLines/lotus-seven';
import { jeepWillys } from './carLines/jeep-willys';
import { chaparral2J } from './carLines/chaparral-2j';
import { lotus49 } from './carLines/lotus-49';
import { lotus79 } from './carLines/lotus-79';
import { mclarenF1 } from './carLines/mclaren-f1';
import { RX7 } from './carLines/mazda-rx7-fd';
import { mclarenMp44 } from './carLines/mclaren-mp4-4';
import { MINI } from './carLines/mini-cooper-s';
import { NEVERA } from './carLines/rimac-nevera';
import { mitsubishiEvo6Tme } from './carLines/mitsubishi-evo6-tme';
import { MUSTANG_65 } from './carLines/ford-mustang-1965';
import { mustangBoss302 } from './carLines/mustang-boss-302';
import { R32 } from './carLines/nissan-skyline-r32';
import { R34 } from './carLines/nissan-skyline-r34';
import { shelbyGt500 } from './carLines/shelby-gt500-1967';
import { porsche959Dakar } from './carLines/porsche-959-dakar';
import { peugeot905 } from './carLines/peugeot-905-evo1bis';
import { P550 } from './carLines/porsche-550-spyder';
import { P930 } from './carLines/porsche-930-turbo';
import { HUAYRA } from './carLines/pagani-huayra';
import { porsche956 } from './carLines/porsche-956';
import { teslaCybertruck } from './carLines/tesla-cybertruck';
import { teslaModelSPlaid } from './carLines/tesla-model-s-plaid';
import { porsche911Gt3Rs } from './carLines/porsche-911-gt3-rs';
import { porsche918 } from './carLines/porsche-918';
import { AE86 } from './carLines/toyota-ae86';
import { T2000GT } from './carLines/toyota-2000gt';
import { MR2 } from './carLines/toyota-mr2';
import { SUPRA } from './carLines/toyota-supra-mk4';
import { viewSheet } from './carLines/png';
import { renault5Turbo2 } from './carLines/renault-5-turbo-2';
import { golfGti } from './carLines/vw-golf-gti-mk1';
import { BEETLE } from './carLines/vw-beetle';
import { CORVETTE_C1 } from './carLines/chevrolet-corvette-c1';
import { porsche917K } from './carLines/porsche-917k';
import { paganiZondaCinque } from './carLines/pagani-zonda-cinque';
import { CHARGER_RT } from './carLines/dodge-charger-rt-1969';
import { CITROEN_DS } from './carLines/citroen-ds';
import { A110_1973 } from './carLines/alpine-a110-1973';
import { AUDI_R8 } from './carLines/audi-r8';
import { NIVA } from './carLines/lada-niva';
import { CHEVELLE_SS } from './carLines/chevrolet-chevelle-ss';
import { PONTIAC_GTO } from './carLines/pontiac-gto';
import { SPITFIRE } from './carLines/triumph-spitfire';
import { TRABANT_601 } from './carLines/trabant-601';
import { TAYCAN } from './carLines/porsche-taycan';
import { SAAB_99 } from './carLines/saab-99';
import { VOLVO_240 } from './carLines/volvo-240';
import { hummerH1 } from './carLines/hummer-h1';

/**
 * The line models of the cars: src/data/carLines/<id>.json (docs/MODELLI.md).
 *
 *   npm run cars:lines                       every car
 *   CAR=mini-cooper-s npm run cars:lines     one car
 *   CAR_MODELS=<folder>                      where the 3D models are (<folder>/mini/scene.gltf, scene.bin);
 *                                            without it the cars made from one are left as they are
 *   CAR_VIEWS=<folder>                       also write what the tool sees from each side, to choose points from
 */
const env = process.env;
const only = env.CAR ? env.CAR.split(',') : null;
const MODELS: { recipe: Recipe; folder: string }[] = [
  { recipe: MINI, folder: 'mini' }, { recipe: TESTAROSSA, folder: 'testarossa' }, { recipe: F348, folder: '348' },
  { recipe: F550, folder: '550' }, { recipe: GTO, folder: '250gto' }, { recipe: VEYRON, folder: 'veyron' },
  { recipe: RS6, folder: 'rs6' }, { recipe: M3_E30, folder: 'bmw-m3-e30' }, { recipe: DELTA, folder: 'delta' }, { recipe: STRATOS, folder: 'stratos' },
  { recipe: R34, folder: 'r34' }, { recipe: SUPRA, folder: 'supra' }, { recipe: RX7, folder: 'mazda-rx-7-fd' },
  { recipe: NSX, folder: 'nsx' }, { recipe: AMG_ONE, folder: 'amg-one' }, { recipe: NEVERA, folder: 'rimac-nevera' },
  { recipe: GT40, folder: 'gt40' },
  { recipe: SVJ, folder: 'lamborghini-aventador-svj' },
  { recipe: COUNTACH, folder: 'lamborghini-countach' },
  { recipe: HURACAN, folder: 'lamborghini-huracan' },
  { recipe: IMPREZA_22B, folder: '22b' },
  { recipe: CAMARO_ZL1, folder: 'camaro-zl1-1le' },
  { recipe: COBRA, folder: 'cobra' },
  { recipe: UNO_TURBO, folder: 'fiat-uno-turbo' },
  { recipe: M1, folder: 'bmw-m1-road' },
  { recipe: M1_PROCAR, folder: 'bmw-m1-road' },
  { recipe: DELOREAN, folder: 'delorean-dmc-12' },
  { recipe: FIAT_500, folder: 'fiat-500' },
  { recipe: AE86, folder: 'toyota-ae86' },
  { recipe: GIULIA_GTA, folder: 'alfa-romeo-giulia-gta' },
  { recipe: CHARGER_RT, folder: 'dodge-charger-r-t-1969' },
  { recipe: P930, folder: 'porsche-911-turbo' },
  { recipe: BEETLE, folder: 'volkswagen-beetle' },
  { recipe: DB5, folder: 'aston-martin-db5' },
  { recipe: T2000GT, folder: 'toyota-2000gt' },
  { recipe: R32, folder: 'nissan-skyline-r32-gt-r' },
  { recipe: QUATTRO, folder: 'audi-quattro-ur' },
  { recipe: CITROEN_2CV, folder: 'citroen-2cv' },
  { recipe: ALFA_8C, folder: 'alfa-romeo-8c' },
  { recipe: MURCIELAGO, folder: 'lamborghini-murcielago' },
  { recipe: HUAYRA, folder: 'pagani-huayra' },
  { recipe: CHIRON, folder: 'bugatti-chiron' },
  { recipe: SIERRA_RS500, folder: 'ford-sierra-rs500' },
  { recipe: CITROEN_DS, folder: 'citroen-ds' },
  { recipe: A110_1973, folder: 'alpine-a110-1973' },
  { recipe: CORVETTE_C1, folder: 'chevrolet-corvette-c1' },
  { recipe: P550, folder: 'porsche-550-spyder' },
  { recipe: S2000, folder: 'honda-s2000' },
  { recipe: MR2, folder: 'toyota-mr2' },
  { recipe: MUSTANG_65, folder: 'ford-mustang-1965' },
  { recipe: GNX, folder: 'buick-gnx' },
  { recipe: AUDI_R8, folder: 'audi-r8' },
  { recipe: NIVA, folder: 'lada-2101-or-niva' },
  { recipe: PONTIAC_GTO, folder: 'pontiac-gto' },
  { recipe: SPITFIRE, folder: 'triumph-spitfire' },
  { recipe: TRABANT_601, folder: 'trabant-601' },
  { recipe: TAYCAN, folder: 'porsche-taycan' },
  { recipe: SAAB_99, folder: 'saab-99-or-900-turbo' },
  { recipe: CHEVELLE_SS, folder: 'chevrolet-chevelle-ss' },
  { recipe: VOLVO_240, folder: 'volvo-240-turbo' },
];
const BY_HAND: (() => CarDrawing)[] = [
  ferrariF2004, ferrariF175, defender90, golfGti, jaguarEType, mercedes300SL,
  mercedesG636x6, mustangBoss302, shelbyGt500, porsche959Dakar, ferrariF40, ferrariLaFerrari,
  mclarenF1, porsche917K, porsche956, renault5Turbo2, mclarenMp44, alpineA110,
  miuraSV, audiS1E2, dodgeViperGts, lotus49, lotus79, detomasoPantera, mercedesClkGtr, mitsubishiEvo6Tme, lotusEliseS1,
  corvetteC8Z06, challengerRedeye, peugeot905, teslaModelSPlaid, koenigseggAgeraRs, paganiZondaCinque,
  porsche911Gt3Rs, porsche918, bugattiType35, audiR18, lotusSeven, jeepWillys, chaparral2J, hummerH1, fordModelT,
  corvetteC8Z06, challengerRedeye, peugeot905, teslaModelSPlaid, teslaCybertruck, koenigseggAgeraRs, paganiZondaCinque,
  porsche911Gt3Rs, porsche918, bugattiType35, audiR18, lotusSeven,
  porsche911Gt3Rs, porsche918, bugattiType35, audiR18, lotusSeven, mercedesSlrMclaren,
  porsche911Gt3Rs, porsche918, bugattiType35, audiR18, lotusSeven, jaguarXj220,
];

const write = (c: CarDrawing): void => {
  const file = encode(c), text = JSON.stringify(file) + '\n';
  const m = decodeLineModel(JSON.parse(text));
  writeFileSync(new URL(`../src/data/carLines/${c.id}.json`, import.meta.url), text);
  const tris = m.shells.reduce((n, s) => n + s.index.length / 3, 0);
  console.log(`${c.id}: ${m.lines.length} lines, segments ${segmentsOf(m, 1)} / ${segmentsOf(m, 2)} / ${segmentsOf(m, 3)} by rank, ${tris} triangles, ${text.length} bytes, ${gzipSync(text, { level: 9 }).length} gzipped`);
};

it.runIf(env.GEN_CAR_LINES)('writes the line models of the cars', () => {
  for (const { recipe, folder } of MODELS) {
    if (only && !only.includes(recipe.id)) continue;
    if (!env.CAR_MODELS) { console.log(`${recipe.id}: no CAR_MODELS, left as it is`); continue; }
    const dir = join(env.CAR_MODELS, folder);
    const spec = REAL_CARS.find((c) => c.id === recipe.id)!;
    const read = readGltf(readFileSync(join(dir, 'scene.gltf'), 'utf8'), readFileSync(join(dir, 'scene.bin')), undefined, recipe.byPart);
    const all = recipe.loose ? loosePieces(read) : read;
    const own = recipe.strip ? stripped(all, recipe.strip) : all;
    const size = { ...spec.dims, ...recipe.size };
    const { soup: fitted, fit } = fitToCar(recipe.turned ? turned(own, recipe.turned) : own, recipe, spec.dims);
    const named = splitParts(recipe.fromRight ? mirrored(fitted) : fitted, recipe.split ?? []);
    const whole = recipe.patch ? patched(named, recipe.patch) : named;
    const soup = recipe.shape ? reshaped(whole, recipe.shape) : whole;
    const pct = (v: number): string => `${v >= 0 ? '+' : ''}${(v * 100).toFixed(1)}%`;
    console.log(`${recipe.id}: fitted to ${size.length} x ${size.width} x ${size.height} m; against the model's own proportions: width ${pct(fit.distortion[0])}, height ${pct(fit.distortion[1])}, length ${pct(fit.distortion[2])}; wheelbase off by ${pct(fit.wheelbaseError)} before it is corrected`);
    const keep = { ...soup, names: soup.names };
    const kept: number[] = [];
    for (let t = 0; t < keep.mat.length; t++) if (!recipe.discard.test(keep.names[keep.mat[t]])) kept.push(t);
    const shown = { pos: Float32Array.from(kept.flatMap((t) => [...keep.pos.subarray(t * 9, t * 9 + 9)])), mat: Uint16Array.from(kept.map((t) => keep.mat[t])), names: keep.names };
    if (env.CAR_VIEWS) {
      mkdirSync(env.CAR_VIEWS, { recursive: true });
      const s = studio(shown, recipe.plugs);
      for (const v of Object.values(s.views)) writeFileSync(join(env.CAR_VIEWS, `${recipe.id}-${v.name}.png`), viewSheet(v, s.edges[v.name]));
    }
    const w = wheelSizes(spec), track = spec.dims.track / 2, wb = spec.dims.wheelbase / 2;
    write(draw(shown, recipe, [
      { z: wb, r: w.rF, inner: track - w.wF / 2 - 0.05 },
      { z: -wb, r: w.rR, inner: track - w.wR / 2 - 0.05 },
    ], (s) => console.log(`  ${s}`)));
  }
  for (const make of BY_HAND) {
    const c = make();
    if (!only || only.includes(c.id)) write(c);
  }
  expect(true).toBe(true);
}, 600_000);
