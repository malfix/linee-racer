import { startRace } from './race';
import { startShowroom } from './vetrina';
import { showMenu } from './menu/menu';
import './menu/menu.css';
import { trackPage } from './analytics';
import { watchTranslate } from './i18n';

/**
 * Entry point: ?pista=… starts a race directly (the menu links there);
 * otherwise show the menus.
 */
// English on top of the Italian texts, when chosen (ASSETTO → LINGUA, ?lang=en)
watchTranslate(document.body);

const params = new URLSearchParams(location.search);
if (params.has('vetrina')) {
  // prototype: old vs lofted vs sprite car shapes
  document.body.classList.add('race-mode');
  startShowroom(params);
} else if (params.has('pista')) {
  document.body.classList.add('race-mode');
  startRace(params);
} else {
  document.body.classList.add('menu-mode');
  trackPage('/', 'Menu');
  showMenu(document.getElementById('menu')!);
}

// offline play + "install app": service worker in production builds only
// (in dev it would cache Vite's live modules)
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => { /* unavailable (private mode, file://) */ });
  });
}
