import { GARAGE, garageProgress, nextCarLine } from '../../garage';
import { DRIVERS } from '../../drivers';
import { lang, setLang } from '../../i18n';
import { esc } from '../../util/html';
import { carSideSvg } from '../draw';
import { carStart, lastDriver, lastTrackIndex } from '../lastChoice';
import { drawSpan, garageNews } from './shared';
import type { MenuContext } from '../context';

// ---------------- title ----------------
// GARA RAPIDA (last track, car and driver) · GIOCA · CLASSIFICHE · LE MIE PISTE · IMPOSTAZIONI · language
export function openTitle(ctx: MenuContext, start = 0): void {
  const { screen, items, setNav } = ctx;
  const { title, modeSelect, trackSelect, rankingScreen, myTracksScreen, settingsMenu } = ctx.go;
  const ti = lastTrackIndex(ctx);
  const quickCar = GARAGE[carStart()];
  const quickDriver = DRIVERS[lastDriver()];
  // cars unlocked and not seen in the garage yet, or else how far the next one is
  const prog = garageProgress();
  const news = garageNews(prog);
  const newest = GARAGE[news.open[news.open.length - 1]];
  const garageLine = news.fresh.size > 1 ? `${news.fresh.size} NUOVE AUTO · FINO A ${newest.name}`
    : news.fresh.size === 1 ? `NUOVA AUTO: ${newest.name}` : nextCarLine(prog);
  const el = screen(`
      <div class="logo">LINEE RACER</div>
      <div class="car-hero">${carSideSvg(quickCar.params, quickCar.shape, drawSpan)}<div class="speedlines"></div></div>
      <div class="list main-menu">
        <div class="item primary" data-item>GARA RAPIDA<span class="sub-line">${esc(ctx.tracks[ti].entry.name)} · ${quickCar.name} · ${quickDriver.short}</span></div>
        <div class="item" data-item>GIOCA<span class="sub-line${news.fresh.size ? ' news' : ''}">${garageLine}</span></div>
        <div class="item" data-item>CLASSIFICHE</div>
        <div class="item" data-item>LE MIE PISTE</div>
        <div class="item" data-item>IMPOSTAZIONI</div>
      </div>
      <div class="lang-switch"><span data-lang="it" class="${lang === 'it' ? 'on' : ''}">IT</span> · <span data-lang="en" class="${lang === 'en' ? 'on' : ''}">EN</span></div>
      <div class="hint">↑↓ SCEGLI · INVIO / A CONFERMA</div>`);
  el.querySelectorAll<HTMLElement>('[data-lang]').forEach((x) =>
    x.addEventListener('click', () => { setLang(x.dataset.lang as 'it' | 'en'); title(start); }));
  const [quick, play, ranking, mine, settings] = items(el);
  setNav(
    [
      // a quick race: the race is the focused line, practice one step above
      { el: quick, select: () => modeSelect(ti, quickCar, quickDriver, 1) },
      { el: play, select: () => trackSelect(ti) },
      { el: ranking, select: () => rankingScreen() },
      { el: mine, select: () => myTracksScreen() },
      { el: settings, select: () => settingsMenu() },
    ],
    { start },
  );
}
