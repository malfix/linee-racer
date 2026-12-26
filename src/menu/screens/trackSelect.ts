import { CARS } from '../../cars';
import { trackTotals } from '../../garage';
import type { TrackGeometryStats } from '../../trackStats';
import { TRACK_GEO } from '../../track/geo';
import { esc } from '../../util/html';
import { elevationSvg, trackMapSvg } from '../draw';
import { globeSvg } from '../globe';
import { KEYS } from '../../storage/keys';
import { putItem } from '../../storage/store';
import { fmtLap3 } from './shared';
import type { MenuContext } from '../context';

// ---------------- track selection ----------------
export function openTrackSelect(ctx: MenuContext, start = 0): void {
  const { screen, items, setNav, bindCarousel } = ctx;
  const { carSelect, title } = ctx.go;
  ctx.refreshTracks();
  const cards = ctx.tracks.map(({ entry, track, geo }) => {
    const g: TrackGeometryStats = geo;
    const width = g.minWidth === g.maxWidth ? `${g.minWidth.toFixed(0)} M` : `${g.minWidth.toFixed(1)}–${g.maxWidth.toFixed(1)} M`;
    const tot = trackTotals(entry.key);
    const carOf = (b: typeof tot.best) => (b?.carId ? CARS.find((c) => c.id === b.carId) : undefined);
    const bestCar = carOf(tot.best), oldCar = carOf(tot.oldBest);
    return `
        <div class="card track-card" data-item>
          <div class="card-head">
            <div class="head-text">
              <div class="card-title"${entry.custom ? ' translate="no"' : ''}>${esc(entry.name)}</div>
              <div class="sub">${esc(entry.place)}</div>
              <div class="desc">${esc(entry.description)}</div>
            </div>
            ${TRACK_GEO[entry.key] ? globeSvg(...TRACK_GEO[entry.key]) : ''}
          </div>
          <div class="col">
            <div class="map">${trackMapSvg(track)}</div>
            <div class="elev-wrap"><span>${Math.round(g.maxY)} M</span>${elevationSvg(track)}<span>${Math.round(g.minY)} M</span></div>
          </div>
          <div class="col">
          <table class="specs">
            <tr><td>LUNGHEZZA</td><td>${(g.length / 1000).toFixed(2)} KM</td></tr>
            <tr><td>DISLIVELLO</td><td>${g.climb.toFixed(0)} M${g.climb > 1 ? ` · +${g.maxGradeUp.toFixed(0)}% / −${g.maxGradeDown.toFixed(0)}%` : ''}</td></tr>
            <tr><td>LARGHEZZA</td><td>${width}</td></tr>
            <tr><td>CURVE</td><td>${g.corners}</td></tr>
            <tr><td>RAGGIO MIN</td><td>${g.tightestRadius.toFixed(0)} M</td></tr>
            <tr><td>RETTILINEO</td><td>${g.longestStraight.toFixed(0)} M</td></tr>
            <tr><td>BORDI</td><td>${g.walls ? 'MURI' : 'ERBA'}</td></tr>
            ${g.tunnelLength ? `<tr><td>GALLERIA</td><td>${g.tunnelLength.toFixed(0)} M</td></tr>` : ''}
          </table>
          <div class="mine">
            <div class="mine-title">I TUOI DATI SU QUESTA PISTA</div>
            <table class="specs">
              <tr><td>GIRO MIGLIORE</td><td class="big">${fmtLap3(tot.best?.lap)}</td></tr>
              ${bestCar ? `<tr><td>CON</td><td>${bestCar.name.toUpperCase()}</td></tr>` : ''}
              <tr><td>GIRI</td><td>${tot.laps}</td></tr>
              <tr><td>KM PERCORSI</td><td>${tot.distanceKm.toFixed(1)}</td></tr>
              <tr><td>TEMPO IN PISTA</td><td>${Math.round(tot.minutes)} MIN</td></tr>
              <tr><td>GARE · VITTORIE</td><td>${tot.races} · ${tot.wins}</td></tr>
              <tr><td>MIGLIOR ARRIVO</td><td>${tot.bestFinish ? `P${tot.bestFinish}` : '—'}</td></tr>
              ${tot.oldBest ? `<tr class="legacy"><td>VECCHIA FISICA</td><td>${fmtLap3(tot.oldBest.lap)}</td></tr>` : ''}
              ${oldCar ? `<tr class="legacy"><td>CON</td><td>${oldCar.name.toUpperCase()}</td></tr>` : ''}
            </table>
          </div>
          </div>
        </div>`;
  }).join('');
  const el = screen(`
      <div class="heading">SCEGLI LA PISTA</div>
      <div class="carousel">
        <span class="arrow" data-dir="left">◀</span>
        <div class="row single">${cards}</div>
        <span class="arrow" data-dir="right">▶</span>
      </div>
      <div class="count" id="track-count"></div>
      <div class="hint">◀ ▶ SCEGLI · INVIO / A CONFERMA · ESC / B INDIETRO</div>`);
  bindCarousel(el);
  setNav(
    items(el).map((card, i) => ({
      el: card,
      select: () => {
        putItem(KEYS.lastTrack, ctx.tracks[i].entry.key);
        carSelect(i);
      },
    })),
    {
      horizontal: true,
      back: () => title(1),
      start: Math.max(0, Math.min(ctx.tracks.length - 1, start)),
      onFocus: (i) => { el.querySelector('#track-count')!.textContent = `${i + 1} / ${ctx.tracks.length}`; },
    },
  );
}
