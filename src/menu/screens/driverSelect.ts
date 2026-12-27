import type { CarEntry } from '../../cars';
import { GARAGE } from '../../garage';
import { DRIVERS, withDriver } from '../../drivers';
import { carRecord } from '../../carData';
import { measureCar, type CarPerformance } from '../../carStats';
import { esc } from '../../util/html';
import { KEYS } from '../../storage/keys';
import { putItem } from '../../storage/store';
import { lastDriver } from '../lastChoice';
import { braking, seconds } from './shared';
import type { MenuContext } from '../context';

// ---------------- driver selection ----------------
const METRICS: Partial<Record<keyof CarPerformance, { label: string; fmt: (p: CarPerformance) => string }>> = {
  lateralG: { label: 'TENUTA LATERALE', fmt: (p) => `${p.lateralG.toFixed(2)} G` },
  zeroTo100: { label: '0-100 KM/H', fmt: (p) => seconds(p.zeroTo100, 2) },
  topSpeed: { label: 'VELOCITÀ MAX', fmt: (p) => `${p.topSpeed.toFixed(0)} KM/H` },
  brake100: { label: 'FRENATA 100-0', fmt: braking },
  massKg: { label: 'PESO', fmt: (p) => `${p.massKg.toFixed(0)} KG` },
};
const driverPerfCache = new Map<string, CarPerformance>();

export function openDriverSelect(ctx: MenuContext, ti: number, car: CarEntry, start = lastDriver()): void {
  const { screen, items, setNav, bindCarousel } = ctx;
  const { modeSelect, carSelect } = ctx.go;
  const cards = DRIVERS.map((d) => `
        <div class="card driver-card" data-item>
          <div class="card-title">${d.name}</div>
          <div class="sub">pilota</div>
          <div class="mine-title">CARATTERE <span class="sub">· effetti in gara in arrivo</span></div>
          <table class="specs traits">
            ${d.traits.map((t) => `<tr><td>${t.name}</td><td>${t.desc}</td></tr>`).join('')}
          </table>
          <div class="bonus">
            <div class="mine-title">BONUS AUTO</div>
            <div class="bonus-head"><span>${d.bonus.label}</span><span class="big">${d.bonus.amount}</span></div>
            <div class="desc">${d.bonus.desc}</div>
            <table class="specs">
              <tr><td>RENDE DI PIÙ</td><td>${d.bonus.bestOn}</td></tr>
              <tr class="effect-row"><td>${d.bonus.metric ? `${METRICS[d.bonus.metric]!.label} · ${car.name}` : ''}</td><td data-effect></td></tr>
            </table>
          </div>
        </div>`).join('');
  const el = screen(`
      <div class="heading">SCEGLI IL PILOTA <span class="count">${esc(ctx.tracks[ti].entry.name)} · ${car.name}</span></div>
      <div class="carousel">
        <span class="arrow" data-dir="left">◀</span>
        <div class="row single">${cards}</div>
        <span class="arrow" data-dir="right">▶</span>
      </div>
      <div class="count" id="driver-count"></div>
      <div class="hint">◀ ▶ SCEGLI · INVIO / A CONFERMA · ESC / B INDIETRO</div>`);
  bindCarousel(el);
  // measured effect of the bonus on this car, computed when the card is shown
  const showEffect = (i: number) => {
    const d = DRIVERS[i];
    const cell = items(el)[i].querySelector<HTMLElement>('[data-effect]')!;
    const m = d.bonus.metric;
    if (!m || cell.textContent) return;
    cell.textContent = '…';
    setTimeout(() => {
      const key = `${car.id}:${d.id}`;
      if (!driverPerfCache.has(key)) driverPerfCache.set(key, measureCar(withDriver(car.params, d)));
      const f = METRICS[m]!.fmt;
      cell.textContent = `${f(carRecord(car).perf)} → ${f(driverPerfCache.get(key)!)}`;
    }, 30);
  };
  setNav(
    items(el).map((card, i) => ({
      el: card,
      select: () => {
        putItem(KEYS.lastDriver, DRIVERS[i].id);
        modeSelect(ti, car, DRIVERS[i]);
      },
    })),
    {
      horizontal: true,
      back: () => carSelect(ti, GARAGE.findIndex((c) => c.id === car.id)),
      start,
      onFocus: (i) => {
        el.querySelector('#driver-count')!.textContent = `${i + 1} / ${DRIVERS.length}`;
        showEffect(i);
      },
    },
  );
}
