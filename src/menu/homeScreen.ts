/**
 * Where a page can not have the whole screen (every browser of an iPhone, the
 * browser inside another app) the title says, until the player has read it,
 * how to get it: from the Home Screen the game opens without the browser.
 */
import { screenFacts, type ScreenFacts } from '../fullScreen';
import { KEYS } from '../storage/keys';
import { loadItem, putItem, type Store } from '../storage/store';

/** what to do, in the words each browser uses for it (Italian; English in src/i18n/uiEn.ts) */
export const HOME_TIPS = {
  safari: 'Per giocare a schermo intero: Condividi (se non lo vedi è nel menu della pagina), poi «Aggiungi alla schermata Home».',
  chrome: 'Per giocare a schermo intero: Condividi, a destra dell\'indirizzo, poi «Aggiungi a schermata Home».',
  other: 'Per giocare a schermo intero apri questa pagina in Safari: Condividi, poi «Aggiungi alla schermata Home».',
  android: 'Per giocare a schermo intero apri questa pagina nel browser del telefono, per esempio Chrome.',
} as const;
type Tip = keyof typeof HOME_TIPS;
/** the app of the Home Screen has a storage of its own */
export const HOME_NOTE = 'Si gioca dalla nuova icona; lì i progressi ripartono da zero.';

/** the tip for this device, null where none is needed or none is known */
export function homeTip(f: ScreenFacts, ua: string): Tip | null {
  if (!f.touch || f.api || f.installed) return null;
  // (an iPhone that asks for the desktop site calls itself a Mac)
  if (/iPhone|iPod|iPad|Macintosh/.test(ua)) {
    if (/CriOS/.test(ua)) return 'chrome';
    // Firefox, Edge, Opera, the Google app, and the pages opened inside another app, which do not name Safari
    return /FxiOS|EdgiOS|OPT\/|OPiOS|GSA|DuckDuckGo|FBAN|FBAV|Instagram|Line\//.test(ua) || !/Safari\//.test(ua) ? 'other' : 'safari';
  }
  return /Android/.test(ua) ? 'android' : null;
}

/** the tip to show on the title: null once the player has put it away */
export function dueHomeTip(store?: Store | null): Tip | null {
  return loadItem(KEYS.homeTip, store) === '1' ? null : homeTip(screenFacts(), navigator.userAgent);
}

export const dismissHomeTip = (store?: Store | null): void => { putItem(KEYS.homeTip, '1', store); };
