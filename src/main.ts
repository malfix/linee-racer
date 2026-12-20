import { startRace } from './race';
import { showMenu } from './menu/menu';
import './menu/menu.css';
import { trackPage } from './analytics';

/**
 * Entry point: ?pista=… starts a race directly (the menu links there);
 * otherwise show the menus.
 */
const params = new URLSearchParams(location.search);
if (params.has('pista')) {
  document.body.classList.add('race-mode');
  startRace(params);
} else {
  document.body.classList.add('menu-mode');
  trackPage('/', 'Menu');
  showMenu(document.getElementById('menu')!);
}
