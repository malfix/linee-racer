import { CARS, carsByCategory } from '../../cars';
import { lapRanking } from '../../carData';
import { RANKED_TRACKS } from '../../tracks';
import type { NavItem } from '../nav';
import { fmtLap } from './shared';
import type { MenuContext } from '../context';

// ---------------- lap-time rankings ----------------
// every line can be reached with the keyboard or the pad: the two tab rows,
// then the cars one by one (the list scrolls with the focus), then INDIETRO
export function openRanking(ctx: MenuContext, trackIdx = 0, catIdx = 0, start = 0): void {
  const { screen, items, setNav, nav } = ctx;
  const { rankingScreen, title } = ctx.go;
  const groups = [{ key: 'tutte', name: 'Tutte' }, ...carsByCategory()];
  trackIdx = (trackIdx + RANKED_TRACKS.length) % RANKED_TRACKS.length;
  catIdx = (catIdx + groups.length) % groups.length;
  const t = RANKED_TRACKS[trackIdx];
  const g = groups[catIdx];
  const pool = g.key === 'tutte' ? CARS : CARS.filter((c) => c.category === g.key);
  const rk = lapRanking(pool, t.key);
  const best = rk[0]?.lap.lap ?? 0;
  const rows = rk.map(({ car, lap }, i) => `
      <tr data-item><td>${i + 1}</td><td>${car.name.toUpperCase()}</td><td>${car.real?.year ?? ''}</td>
      <td>${fmtLap(lap.lap)}${lap.clean ? '' : ' *'}</td><td>${i ? `+${(lap.lap! - best).toFixed(2)}` : ''}</td><td>${lap.vmax}</td></tr>`).join('');
  const tabs = `<span class="tab" data-t="${trackIdx - 1}">◀</span><span class="tab on">${t.name.toUpperCase()} <span class="count">${trackIdx + 1} / ${RANKED_TRACKS.length}</span></span><span class="tab" data-t="${trackIdx + 1}">▶</span>`;
  const cats = groups.map((x, k) => `<span class="tab${k === catIdx ? ' on' : ''}" data-c="${k}">${x.name.toUpperCase()}</span>`).join('');
  const el = screen(`
      <div class="heading">CLASSIFICHE <span class="count">GIRO IA</span></div>
      <div class="tabs" data-item>${tabs}</div>
      <div class="tabs small" data-item>${cats}</div>
      <div class="ranking"><table class="specs results">
        <tr><th>#</th><th>AUTO</th><th>ANNO</th><th>GIRO</th><th>DISTACCO</th><th>KM/H MAX</th></tr>${rows}
      </table></div>
      <div class="desc">Stesso pilota automatico per tutte: frena e curva in base al grip e alla deportanza dell’auto. * = uscita di pista o contatto con il muro nel giro.</div>
      <div class="list"><div class="item" data-item>INDIETRO</div></div>
      <div class="hint">↑↓ SCORRI LA LISTA · ◀ ▶ PISTA O CATEGORIA · ESC / B INDIETRO</div>`);
  const track = (d: number) => rankingScreen(trackIdx + d, catIdx, nav.index);
  const cat = (d: number) => rankingScreen(trackIdx, catIdx + d, 1);
  el.querySelectorAll<HTMLElement>('[data-t]').forEach((x) => x.addEventListener('click', (e) => { e.stopPropagation(); rankingScreen(Number(x.dataset.t), catIdx, 0); }));
  el.querySelectorAll<HTMLElement>('[data-c]').forEach((x) => x.addEventListener('click', (e) => { e.stopPropagation(); rankingScreen(trackIdx, Number(x.dataset.c), 1); }));
  const its = items(el);
  setNav(
    its.map((row, i): NavItem => {
      if (i === its.length - 1) return { el: row, select: () => title(2) };
      if (i === 1) return { el: row, left: () => cat(-1), right: () => cat(1) };
      return { el: row, left: () => track(-1), right: () => track(1) };
    }),
    { back: () => title(2), start },
  );
}
