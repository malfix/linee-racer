import { settleChampionship } from '../championship/save';
import { GARAGE, GARAGE_SEEN, unlockedCount } from '../garage';
import { DRIVERS } from '../drivers';
import { styleAsked } from '../style';
import type { SetupGroup } from '../setup';
import { initGarageSeen } from './garageNews';
import { createMenuContext } from './context';
import { carStart, lastTrackIndex } from './lastChoice';
import { startMenuMusic } from './menuAudio';
import { openCarSelect } from './screens/carSelect';
import { openChampionship, openChampionshipList } from './screens/championship';
import { openChampionshipDetail } from './screens/championshipDetail';
import { openChampionshipFinal } from './screens/championshipFinal';
import { openControls } from './screens/controls';
import { openDaily } from './screens/daily';
import { openDriverSelect } from './screens/driverSelect';
import { openErrorScreen } from './screens/error';
import { openLessons } from './screens/lessons';
import { openModeSelect } from './screens/modeSelect';
import { openEditor, openMyTracks, openPhotoImport } from './screens/myTracks';
import { openRaceRules } from './screens/raceRules';
import { openRanking } from './screens/ranking';
import { openSettingsMenu } from './screens/settings';
import { openSetup } from './screens/setup';
import { openStyleSelect } from './screens/styleSelect';
import { openTitle } from './screens/title';
import { openTrackSelect } from './screens/trackSelect';

/**
 * Menus: arcade or simulation (once a visit) → title → GARA RAPIDA (last choices → a one-lap race at once) · GIOCA (track → car → driver → mode + conditions → race)
 *   · GARA DEL GIORNO (the one race of the date) · CAMPIONATO (list → entry or the one in progress → its rounds → podium)
 *   · LEZIONI DI GUIDA · CLASSIFICHE · LE MIE PISTE (editor, photo) · IMPOSTAZIONI (car setup, driving & aids, graphics, audio, controls, language).
 * A race is started by loading the page with ?pista=…&auto=…&pilota=… .
 */
export function showMenu(root: HTMLElement): void {
  startMenuMusic();
  const ctx = createMenuContext(root);
  // the garage seen for the first time has no news yet; the count is read first,
  // because an older save brought over on this read can leave news of its own
  const openAtStart = unlockedCount();
  initGarageSeen([GARAGE_SEEN], () => openAtStart);
  // a championship driven to its last round is entered in the record (and its prize paid) wherever the
  // player comes back from; after the count above, so a car the prize opens is announced as new
  try { settleChampionship(); } catch (e) { console.error(e); }

  // one module per screen (src/menu/screens/); they open each other through the context
  ctx.go = {
    title: (start) => openTitle(ctx, start),
    styleSelect: (back) => openStyleSelect(ctx, back),
    myTracksScreen: (start) => openMyTracks(ctx, start),
    settingsMenu: (start) => openSettingsMenu(ctx, start),
    carSelect: (ti, start) => openCarSelect(ctx, ti, start),
    rankingScreen: (trackIdx, catIdx, start) => openRanking(ctx, trackIdx, catIdx, start),
    driverSelect: (ti, car, start) => openDriverSelect(ctx, ti, car, start),
    trackSelect: (start) => openTrackSelect(ctx, start),
    modeSelect: (ti, car, driver, start) => openModeSelect(ctx, ti, car, driver, start),
    raceRules: (ti, car, driver, from) => openRaceRules(ctx, ti, car, driver, from),
    daily: (start) => openDaily(ctx, start),
    lessons: (start) => openLessons(ctx, start),
    championship: () => openChampionship(ctx),
    championshipList: (start) => openChampionshipList(ctx, start),
    championshipDetail: (index, start) => openChampionshipDetail(ctx, index, start),
    championshipFinal: () => openChampionshipFinal(ctx),
    setupScreen: (group, start) => openSetup(ctx, group, start),
    controlsScreen: () => openControls(ctx),
    editorScreen: () => openEditor(ctx),
    photoScreen: () => openPhotoImport(ctx),
    errorScreen: () => openErrorScreen(ctx),
  };
  const { guard, withCar } = ctx;
  const { title, settingsMenu, carSelect, rankingScreen, driverSelect, trackSelect, modeSelect, setupScreen, controlsScreen, editorScreen, photoScreen, championship, championshipDetail, raceRules, daily } = ctx.go;

  // ?schermata=auto|piloti|piste|assetto|classifiche|comandi|campionato opens a screen directly (debug/screenshots;
  // the race comes back to the championship this way); campionato&i=N opens championship N
  const query = new URLSearchParams(location.search);
  // (the address of a race of the day without its circuit: the screen it starts from)
  const direct = query.get('schermata') ?? (query.has('giorno') ? 'giorno' : null);
  // a link can carry anything: an entry that is not a whole number is the first, a section that does not exist the car's
  const askedIdx = Number(new URLSearchParams(location.search).get('i') ?? 0);
  const directIdx = Number.isSafeInteger(askedIdx) ? askedIdx : 0;
  const askedGroup = new URLSearchParams(location.search).get('sezione');
  const directGroup: SetupGroup = (['auto', 'guida', 'grafica', 'audio'] as const).find((g) => g === askedGroup) ?? 'auto';
  const open = (): void => {
    if (direct === 'auto') carSelect(0, directIdx);
    else if (direct === 'piloti') withCar(GARAGE[carStart()], (car) => driverSelect(0, car, directIdx), title);
    else if (direct === 'piste') trackSelect(directIdx);
    else if (direct === 'assetto') setupScreen(directGroup);
    else if (direct === 'impostazioni') settingsMenu();
    else if (direct === 'modo') withCar(GARAGE[carStart()], (car) => modeSelect(lastTrackIndex(ctx), car, DRIVERS[0]), title);
    else if (direct === 'regole') withCar(GARAGE[carStart()], (car) => raceRules(lastTrackIndex(ctx), car, DRIVERS[0], 0), title);
    else if (direct === 'giorno') daily();
    else if (direct === 'lezioni') ctx.go.lessons(query.has('i') ? Math.max(0, directIdx) : undefined);
    else if (direct === 'classifiche') rankingScreen(directIdx);
    else if (direct === 'campionato') { if (new URLSearchParams(location.search).has('i')) championshipDetail(directIdx); else championship(); }
    else if (direct === 'comandi') controlsScreen();
    else if (direct === 'editor') editorScreen();
    else if (direct === 'foto') photoScreen();
    else if (!styleAsked(query)) ctx.go.styleSelect();
    else title();
  };
  guard(open)!();
  // the page has just loaded: a key pressed as the title appears is not lost
  ctx.nav.ready();
}
