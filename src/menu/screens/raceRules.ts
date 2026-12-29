import type { CarEntry } from '../../cars';
import type { DriverEntry } from '../../drivers';
import { FUELS, LINEUPS, MULTICLASS_OPPONENTS, OPPONENTS, WEAR_MIN_LAPS, type FuelLoad, type Lineup, type RaceRules } from '../../raceRules';
import { loadSetup, saveSetup } from '../../setup';
import { sanitizeSetup } from '../safe';
import type { MenuContext } from '../context';

export const LINEUP_LABEL: Record<Lineup, string> = { monomarca: 'STESSA AUTO', classe: 'STESSA CLASSE', multiclasse: 'TRE CLASSI' };
const FUEL_LABEL: Record<FuelLoad, string> = { tutta: 'TUTTA LA GARA', mezza: 'MEZZA GARA' };

/** the rules in one line, for the row that opens them and for the race of the day */
export function rulesLine(r: RaceRules): string {
  const n = r.lineup === 'multiclasse' ? MULTICLASS_OPPONENTS : r.opponents;
  return [
    `${n} AVVERSARI`, LINEUP_LABEL[r.lineup], ...(r.qualifying ? ['QUALIFICA'] : []), ...(r.rolling ? ['PARTENZA LANCIATA'] : []),
    ...(r.wear ? ['USURA E SOSTE'] : []), ...(r.damage ? ['DANNI'] : []),
  ].join(' · ');
}

// ---------------- the rules of the races against the AI (saved with the settings, used by every race started from the mode screen) ----------------
export function openRaceRules(ctx: MenuContext, ti: number, car: CarEntry, driver: DriverEntry, from: number): void {
  const { screen, items, setNav } = ctx;
  const setup = sanitizeSetup(loadSetup());
  const r = setup.rules;
  const cyc = <T,>(arr: readonly T[], cur: T, d: number) => arr[(arr.indexOf(cur) + d + arr.length) % arr.length];
  const yes = (v: boolean) => (v ? 'SÌ' : 'NO');
  const rows: { label: string; value: () => string; step: (d: number) => void; help: string }[] = [
    { label: 'AVVERSARI', value: () => String(r.lineup === 'multiclasse' ? MULTICLASS_OPPONENTS : r.opponents), step: (d) => (r.opponents = cyc(OPPONENTS, r.opponents as (typeof OPPONENTS)[number], d)),
      help: 'Quante auto trovi in griglia oltre alla tua. Con tre classi sono sempre sette.' },
    { label: 'SCHIERAMENTO', value: () => LINEUP_LABEL[r.lineup], step: (d) => (r.lineup = cyc(LINEUPS, r.lineup, d)),
      help: 'Stessa auto: conta solo chi guida. Stessa classe: modelli diversi, più o meno veloci come il tuo. Tre classi: auto più veloci e più lente nella stessa gara; il risultato è il posto nella tua classe.' },
    { label: 'QUALIFICA', value: () => yes(r.qualifying), step: () => (r.qualifying = !r.qualifying),
      help: 'Prima della gara un giro lanciato da solo in pista: il tempo decide da dove parti. Un giro annullato vale l\'ultimo posto. Si può saltare dal menu di pausa.' },
    { label: 'PARTENZA', value: () => (r.rolling ? 'LANCIATA' : 'DA FERMO'), step: () => (r.rolling = !r.rolling),
      help: 'Lanciata: il gruppo arriva al traguardo in colonna a circa 80 km/h, guidato dal gioco; al via l\'auto è tua.' },
    { label: 'USURA E SOSTE', value: () => yes(r.wear), step: () => (r.wear = !r.wear),
      help: `Le gomme si consumano e la benzina si brucia (e pesa sempre meno): serve una sosta. P, croce su o il menu di pausa la chiedono, oppure entri tu nella corsia: il gioco porta l'auto ai box alla fine del giro e fa tutto; G sceglie le gomme da montare. Vale per tutti, da ${WEAR_MIN_LAPS} giri in su.` },
    { label: 'BENZINA AL VIA', value: () => FUEL_LABEL[r.fuel], step: (d) => (r.fuel = cyc(FUELS, r.fuel, d)),
      help: 'Solo con usura e soste. Tutta la gara: l\'auto parte più pesante. Mezza gara: parte leggera, ma senza una sosta resta a secco.' },
    { label: 'DANNI', value: () => yes(r.damage), step: () => (r.damage = !r.damage),
      help: 'Gli urti forti tolgono carico aerodinamico, velocità e potenza e storcono lo sterzo, a te e agli avversari. Ai box si ripara (P, croce su o menu di pausa), nelle gare da 2 giri in su.' },
  ];
  const el = screen(`
      <div class="heading">REGOLE DI GARA</div>
      <div class="setup">
        <div class="list wide">
          ${rows.map((x) => `<div class="item setup-row" data-item><span class="label">${x.label}</span><span class="value"><span data-arrow="left">◀</span><span class="v">${x.value()}</span><span data-arrow="right">▶</span></span></div>`).join('')}
          <div class="item" data-item>INDIETRO</div>
        </div>
        <div class="side"><div class="help" id="rules-help"></div></div>
      </div>
      <div class="hint">↑↓ VOCE · ◀ ▶ CAMBIA · ESC / B SALVA E ESCI</div>`);
  const its = items(el);
  const back = () => ctx.go.modeSelect(ti, car, driver, from);
  const show = () => rows.forEach((x, i) => { its[i].querySelector('.v')!.textContent = x.value(); });
  setNav(
    [
      ...rows.map((x, i) => {
        const change = (d: number) => { x.step(d); saveSetup(setup); show(); };
        return { el: its[i], left: () => change(-1), right: () => change(1), select: () => change(1) };
      }),
      { el: its[rows.length], select: back },
    ],
    { back, onFocus: (k) => { el.querySelector('#rules-help')!.textContent = rows[k]?.help ?? ''; } },
  );
}
