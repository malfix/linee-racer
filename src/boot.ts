/**
 * Start-up safety net (used by main.ts): what the player reads when the game
 * can not start, instead of a black page.
 *
 * The loading mark itself is plain CSS in index.html (`body:not(.booted)`):
 * it shows before any script has run.
 */

export type FailureKind = 'webgl' | 'download' | 'track' | 'other';
/** `name` of the error thrown for a custom track that is not saved any more (src/race.ts) */
export const MISSING_TRACK = 'MissingTrack';
export type BootTarget = 'menu' | 'race';

export interface FailureText {
  kind: FailureKind;
  /** Italian, the source language; English is in src/i18n/uiEn.ts */
  title: string;
  reason: string;
  /** the original message, shown small and untranslated: useful in a bug report */
  detail: string;
}

const messageOf = (err: unknown): string => {
  if (err instanceof Error) return err.message;
  if (typeof err === 'string') return err;
  return '';
};

/** which of the known start-up failures this error is */
export function failureKind(err: unknown): FailureKind {
  const m = messageOf(err);
  if (err instanceof Error && err.name === MISSING_TRACK) return 'track';
  if (/webgl/i.test(m)) return 'webgl';
  // Chrome, Firefox and Safari wording for a chunk that could not be fetched
  if (/dynamically imported module|importing a module script failed|unable to preload|failed to fetch|load failed/i.test(m)) return 'download';
  return 'other';
}

/** the texts of the failure panel */
export function describeFailure(err: unknown, target: BootTarget): FailureText {
  const kind = failureKind(err);
  const reason = kind === 'webgl' ? 'Questo browser non offre WebGL 2, che serve per disegnare la pista.'
    : kind === 'download' ? 'Non riesco a scaricare il gioco: controlla la connessione e ricarica.'
      : kind === 'track' ? 'Questa pista personale non c’è più: forse è stata eliminata. Scegline un’altra dal menu.'
        : 'Errore imprevisto durante l’avvio.';
  return {
    kind,
    title: target === 'race' ? 'IMPOSSIBILE AVVIARE LA GARA' : 'IMPOSSIBILE AVVIARE IL GIOCO',
    reason,
    detail: kind === 'webgl' || kind === 'track' ? '' : messageOf(err).slice(0, 200),
  };
}

/** session storage: { key, name } of the track the menu is starting a race on, for the loading mark */
export const LOADING_KEY = 'linee-racer:caricamento';

/**
 * The line under the loading mark while a race is built: the name of the
 * track, when the menu left it for this very track (a link opened directly
 * has none: the mark alone). Italian; '' for nothing to show.
 */
export function loadingLine(trackKey: string | null, saved: string | null): string {
  if (!trackKey || !saved) return '';
  try {
    const o: unknown = JSON.parse(saved);
    if (!o || typeof o !== 'object') return '';
    const { key, name } = o as { key?: unknown; name?: unknown };
    if (key !== trackKey || typeof name !== 'string' || !name.trim()) return '';
    return `CARICAMENTO · ${name.trim().slice(0, 60).toUpperCase()}`;
  } catch {
    return '';
  }
}

const RELOAD_KEY = 'linee-racer:ricarica';
/** a second failed download within this time is shown, not retried: no reload loops */
const RELOAD_GAP_MS = 20_000;

/**
 * A chunk that is gone (a deploy replaced it while this tab was open) is
 * cured by loading the page again, once. True when this failure deserves
 * that reload; the attempt is remembered for the tab.
 */
export function shouldReloadOnce(kind: FailureKind, now: number, store: Pick<Storage, 'getItem' | 'setItem'> | null): boolean {
  if (kind !== 'download' || !store) return false;
  try {
    const last = Number(store.getItem(RELOAD_KEY) ?? 0);
    if (Number.isFinite(last) && now - last < RELOAD_GAP_MS) return false;
    store.setItem(RELOAD_KEY, String(now));
    return true;
  } catch {
    return false; // storage blocked: do not risk a loop
  }
}

/**
 * The failure panel: title, one line of reason and the ways out. It covers
 * whatever was built so far and never tries to continue: the buttons only
 * load a page again. Enter, Space and a tap activate; Esc goes to the menu.
 */
export function showFailure(text: FailureText, target: BootTarget, doc: Document = document): HTMLElement {
  doc.getElementById('fatal')?.remove();
  const panel = doc.createElement('div');
  panel.id = 'fatal';
  panel.setAttribute('role', 'alertdialog');
  panel.setAttribute('aria-labelledby', 'fatal-title');

  const add = (tag: string, cls: string, content: string): HTMLElement => {
    const el = doc.createElement(tag);
    el.className = cls;
    el.textContent = content;
    panel.append(el);
    return el;
  };
  add('div', 'fatal-title', text.title).id = 'fatal-title';
  add('div', 'fatal-reason', text.reason);
  if (text.detail) add('div', 'fatal-detail', text.detail).setAttribute('translate', 'no');

  const here = doc.defaultView?.location;
  const toMenu = (): void => { if (here) here.href = here.pathname; };
  const reload = (): void => { here?.reload(); };
  const actions: [string, () => void][] = target === 'race'
    ? [['TORNA AL MENU', toMenu], ['RICARICA', reload]]
    : [['RICARICA', reload]];
  const row = doc.createElement('div');
  row.className = 'fatal-actions';
  const buttons = actions.map(([label, run]) => {
    const b = doc.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.addEventListener('click', run);
    row.append(b);
    return b;
  });
  panel.append(row);

  // capture phase: a half-built race must not also react to these keys
  panel.ownerDocument.addEventListener('keydown', (e) => {
    if (!panel.isConnected) return;
    e.stopImmediatePropagation();
    const at = buttons.findIndex((b) => b === doc.activeElement);
    if (e.key === 'Escape') { e.preventDefault(); (target === 'race' ? toMenu : reload)(); }
    else if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
      e.preventDefault();
      const step = e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 1;
      buttons[(Math.max(0, at) + step + buttons.length) % buttons.length]?.focus();
    } else if (e.key === 'Enter' && at < 0) { e.preventDefault(); actions[0]?.[1](); }
  }, true);

  doc.body.classList.add('booted'); // the loading mark gives way to the panel
  doc.body.append(panel);
  buttons[0]?.focus();
  return panel;
}
