import { loadChampionship, loadRecord } from '../../championship/save';
import { GARAGE, garageProgress, nextCarLine } from '../../garage';
import { DRIVERS } from '../../drivers';
import { lang, setLang } from '../../i18n';
import { esc } from '../../util/html';
import { titleLine } from '../championshipView';
import { carDrawing } from '../carDrawing';
import { carStart, lastDriver, lastTrackIndex } from '../lastChoice';
import { dismissHomeTip, dueHomeTip, HOME_NOTE, HOME_TIPS } from '../homeScreen';
import { physicsNews } from '../physicsNews';
import { dailyLine } from './daily';
import { lessonsLine } from './lessons';
import { drawSpan, garageNews } from './shared';
import { loadSetup } from '../../setup';
import { startSession } from '../launch';
import { sanitizeSetup } from '../safe';
import type { MenuContext } from '../context';
import { styleOf } from '../../style';

/** shown once to a player who has times of an older physics */
const PHYSICS_NEWS = 'FISICA AGGIORNATA: RECORD DA ZERO. I VECCHI TEMPI RESTANO NEI TUOI DATI, ALLA VOCE «VECCHIA FISICA».';

/** laps of a quick race: the shortest one */
const QUICK_LAPS = 1;

// ---------------- title ----------------
// GARA RAPIDA (one press: a one-lap race with the last track, car and driver) · GIOCA · CAMPIONATO · CLASSIFICHE · LE MIE PISTE · IMPOSTAZIONI · STILE · language
export function openTitle(ctx: MenuContext, start = 0): void {
  const { screen, items, setNav } = ctx;
  const { title, trackSelect, championship, daily, rankingScreen, myTracksScreen, settingsMenu } = ctx.go;
  const ti = lastTrackIndex(ctx);
  const quickCar = GARAGE[carStart()];
  const quickDriver = DRIVERS[lastDriver()];
  const quickTrack = ctx.tracks[ti].entry;
  // the opponents of a quick race are the ones last chosen (GIOCA → mode → CONDIZIONI)
  const quickLevel = sanitizeSetup(loadSetup()).difficulty;
  // cars unlocked and not seen in the garage yet, or else how far the next one is
  const prog = garageProgress();
  const news = garageNews(prog);
  const garageLine = news.newest === null ? nextCarLine(prog)
    : news.fresh.size > 1 ? `${news.fresh.size} NUOVE AUTO · FINO A ${GARAGE[news.newest].name}` : `NUOVA AUTO: ${GARAGE[news.newest].name}`;
  // the championship in progress or just finished, or what there is to win
  const series = titleLine(loadChampionship(), loadRecord());
  // one notice at a time
  const tip = physicsNews() ? null : dueHomeTip();
  const arcade = styleOf(location.search) === 'arcade';
  // what is never driven in the arcade style says so (src/style.ts arcadeSession)
  const simulated = arcade ? ' · <span>IN SIMULAZIONE</span>' : '';
  const el = screen(`
      <div class="logo">LINEE RACER</div>
      <div class="car-hero">${carDrawing(quickCar.id, drawSpan)}<div class="speedlines"></div></div>
      ${physicsNews() ? `<div class="note news physics-news" role="status">${PHYSICS_NEWS}</div>` : ''}
      ${tip ? `<div class="home-tip" role="note"><span>${HOME_TIPS[tip]}</span>${tip === 'android' ? '' : ` <span>${HOME_NOTE}</span>`} <button type="button">HO CAPITO</button></div>` : ''}
      <div class="list main-menu">
        <div class="item primary" data-item>GARA RAPIDA<span class="sub-line">${esc(quickTrack.name)} · ${quickCar.name} · ${quickDriver.short} · ${QUICK_LAPS} GIRO · ${quickLevel.toUpperCase()}</span></div>
        <div class="item" data-item>GIOCA<span class="sub-line${news.fresh.size ? ' news' : ''}">${garageLine}</span></div>
        <div class="item" data-item>CAMPIONATO<span class="sub-line${series.news ? ' news' : ''}">${esc(series.text)}${simulated}</span></div>
        <div class="item" data-item>GARA DEL GIORNO<span class="sub-line">${esc(dailyLine())}${simulated}</span></div>
        <div class="item" data-item>LEZIONI DI GUIDA<span class="sub-line">${lessonsLine()}${simulated}</span></div>
        <div class="item" data-item>CLASSIFICHE</div>
        <div class="item" data-item>LE MIE PISTE</div>
        <div class="item" data-item>IMPOSTAZIONI</div>
        <div class="item" data-item>STILE: ${arcade ? 'ARCADE' : 'SIMULAZIONE'}</div>
      </div>
      <div class="lang-switch"><span data-lang="it" class="${lang === 'it' ? 'on' : ''}">IT</span> · <span data-lang="en" class="${lang === 'en' ? 'on' : ''}">EN</span></div>
      <div class="hint">↑↓ SCEGLI · INVIO / A CONFERMA</div>`);
  el.querySelectorAll<HTMLElement>('[data-lang]').forEach((x) =>
    x.addEventListener('click', () => { void setLang(x.dataset.lang as 'it' | 'en').then(() => title(start)); }));
  const tipEl = el.querySelector('.home-tip');
  tipEl?.querySelector('button')!.addEventListener('click', () => { dismissHomeTip(); tipEl.remove(); });
  const [quick, play, champ, day, school, ranking, mine, settings, style] = items(el);
  setNav(
    [
      // what the name says: one press and the race loads (practice and the longer races are under GIOCA)
      { el: quick, select: () => startSession(quickTrack, quickCar, quickDriver, QUICK_LAPS) },
      { el: play, select: () => trackSelect(ti) },
      { el: champ, select: () => championship() },
      { el: day, select: () => daily() },
      { el: school, select: () => ctx.go.lessons() },
      { el: ranking, select: () => rankingScreen() },
      { el: mine, select: () => myTracksScreen() },
      { el: settings, select: () => settingsMenu() },
      { el: style, select: () => ctx.go.styleSelect(() => title(8)) },
    ],
    { start },
  );
}
