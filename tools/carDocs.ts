/**
 * The table of every car in docs/AUTO.md, written from the game's own data
 * (published specs, measured performance, scores, reference laps), so the
 * document cannot drift from what the menus show.
 *
 *   npm run cars:docs     (after npm run cars:data)
 *
 * tests/carDocs.test.ts fails when the document is older than the data.
 */
import { carsByCategory } from '../src/cars';
import { carRecord } from '../src/carData';

/** the heading the generated part of docs/AUTO.md starts at (everything from here to the end is rewritten) */
export const CARS_HEADING = '## Tutte le auto';

const KW_TO_CV = 1.35962;

const lap = (t: number | null | undefined): string => {
  if (t === null || t === undefined || !Number.isFinite(t)) return '—';
  const cs = Math.round(t * 100);
  const m = Math.floor(cs / 6000);
  return `${m}:${((cs - m * 6000) / 100).toFixed(2).padStart(5, '0')}`;
};

/** the generated section, from its heading to the last table */
export function carsSection(): string {
  const out: string[] = [
    CARS_HEADING,
    '',
    'Per ogni auto: dati simulati con quelli dichiarati tra parentesi; punteggi Acc / Vel / Man / Fre / Ade; giro del pilota automatico.',
    'Tabella generata dai dati del gioco con `npm run cars:docs`: non modificarla a mano.',
  ];
  for (const cat of carsByCategory()) {
    out.push('', `### ${cat.name}`, '');
    out.push('| Auto | Anno | CV | kg | 0-100 s | Vmax km/h | Acc | Vel | Man | Fre | Ade | Monaco | Monza |');
    out.push('|---|---|---|---|---|---|---|---|---|---|---|---|---|');
    for (const c of cat.cars) {
      const { perf: p, scores: s, laps } = carRecord(c);
      const r = c.real;
      const decl = (sim: string, real: string | number | undefined): string => (real === undefined ? sim : `${sim} (${real})`);
      out.push(`| ${[
        c.name,
        r?.year ?? '—',
        decl((p.powerKw * KW_TO_CV).toFixed(0), r ? r.engine.declaredCv ?? r.engine.cv : undefined),
        decl(p.massKg.toFixed(0), r?.massKg),
        decl(p.zeroTo100.toFixed(1), r?.real.zeroTo100),
        decl(p.topSpeed.toFixed(0), r?.real.vmax),
        s.acceleration, s.topSpeed, s.handling, s.braking, s.grip,
        lap(laps.monaco?.lap), lap(laps.monza?.lap),
      ].join(' | ')} |`);
    }
  }
  return `${out.join('\n')}\n`;
}

/** the whole document with its generated part replaced */
export function withCarsSection(doc: string): string {
  const at = doc.indexOf(CARS_HEADING);
  if (at < 0) throw new Error(`docs/AUTO.md: "${CARS_HEADING}" not found`);
  return doc.slice(0, at) + carsSection();
}
