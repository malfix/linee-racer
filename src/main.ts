import './menu/menu.css';
import { trackEvent, trackPage } from './analytics';
import { describeFailure, loadingLine, shouldReloadOnce, showFailure, type BootTarget } from './boot';
import { startFullScreen } from './fullScreen';
import { KEYS } from './storage/keys';
import { loadItem, sessionStore } from './storage/store';
import { languageReady, watchTranslate } from './i18n';

/**
 * Entry point: ?pista=… starts a race directly (the menu links there);
 * otherwise show the menus.
 *
 * The menu, the race and the showroom are separate chunks loaded on demand,
 * so a page downloads only what it shows. Until the chosen one is up the
 * page shows the loading mark of index.html (a race takes over from it as
 * soon as its chunk runs, and shows the circuit while it builds it); if it can
 * not start, the player gets a readable panel with a way out (src/boot.ts)
 * instead of a black page.
 */
// English on top of the Italian texts, when chosen
// (IMPOSTAZIONI → LINGUA, the IT · EN switch on the title screen, ?lang=en):
// its texts are downloaded only then, while the page's own chunk loads
watchTranslate(document.body);
const texts = languageReady();

const params = new URLSearchParams(location.search);
const target: BootTarget = params.has('vetrina') || params.has('pista') ? 'race' : 'menu';

// a race takes a moment to build: the loading mark says which track is coming
if (params.has('pista')) {
  const line = document.getElementById('loading');
  if (line) line.textContent = loadingLine(params.get('pista'), loadItem(KEYS.loading, sessionStore()));
  // on a phone, from the first tap on, even while the race is still being downloaded
  startFullScreen();
}

/** true until the chosen page has been running for a moment */
let starting = true;
let failed = false;

function fail(err: unknown): void {
  if (failed) return;
  failed = true;
  console.error(err); // the original error stays available for debugging
  const text = describeFailure(err, target);
  if (shouldReloadOnce(text.kind, Date.now(), sessionStore())) { location.reload(); return; }
  trackEvent(`errore-avvio-${text.kind}`, 'Errore di avvio');
  showFailure(text, target);
}

// an exception in the first frames (bad saved data, a failing renderer) is a
// failed start too; later errors never interrupt the game
addEventListener('error', (e) => { if (starting && e.error) fail(e.error); });
// a lazy chunk removed by a deploy while this tab was open: load the new page, once
addEventListener('vite:preloadError', (e) => {
  if (shouldReloadOnce('download', Date.now(), sessionStore())) { e.preventDefault(); location.reload(); }
});

/** the chunk of the page to show, once the texts of the language are there too: its screens are built in that language */
const withTexts = <T>(page: Promise<T>): Promise<T> => Promise.all([page, texts]).then(([m]) => m);

async function start(): Promise<void> {
  if (params.has('vetrina')) {
    // prototype: old vs lofted vs sprite car shapes
    document.body.classList.add('race-mode');
    (await withTexts(import('./vetrina'))).startShowroom(params);
  } else if (params.has('pista')) {
    document.body.classList.add('race-mode');
    // resolves when the session is built and running: until then the entrance of the race is on screen (src/race/entrance.ts)
    await (await withTexts(import('./race'))).startRace(params);
  } else {
    document.body.classList.add('menu-mode');
    trackPage('/', 'Menu');
    const menu = document.getElementById('menu');
    if (!menu) throw new Error('index.html: #menu not found');
    (await withTexts(import('./menu/menu'))).showMenu(menu);
  }
}

start().then(() => {
  if (failed) return;
  document.body.classList.add('booted'); // the loading mark goes away
  window.setTimeout(() => { starting = false; }, 1500);
}, fail);

// offline play + "install app": service worker in production builds only
// (in dev it would cache Vite's live modules)
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => { /* unavailable (private mode, file://) */ });
  });
}
