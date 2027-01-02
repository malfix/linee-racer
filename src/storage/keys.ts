/**
 * Every name the game stores data under, in one place.
 *
 * These names are the save format: a player's records, garage and settings
 * live under them in the browser. Never rename one; a new format gets a new
 * name and a migration (src/garage.ts migrateSave).
 */

/** a name the game may store under: nothing else goes through the gateway (src/storage/store.ts) */
export type StorageKey = `linee-racer${':' | '-'}${string}`;

export const KEYS = {
  // ---------- settings and last choices ----------
  /** the Setup of src/setup.ts, as JSON, with the versions of its migrations */
  setup: 'linee-racer:setup',
  /** id of the car last chosen in the menu */
  lastCar: 'linee-racer:auto',
  /** id of the driver last chosen in the menu */
  lastDriver: 'linee-racer:pilota',
  /** key of the track last chosen in the menu */
  lastTrack: 'linee-racer:ultima-pista',
  /** 'arcade' | 'simulazione': the driving style last chosen (src/style.ts) */
  style: 'linee-racer:stile',
  /** 'it' | 'en' */
  language: 'linee-racer:lingua',
  /** { level, retry }: where the automatic graphics quality stood at the end of the last race (src/render/quality.ts) */
  autoQuality: 'linee-racer:qualita-auto',
  /** '1' | '0': steering by tilting the phone (older name, without the colon) */
  touchTilt: 'linee-racer-tilt',
  /** 'destra' | 'sinistra': side of the on-screen pedals (older name, without the colon) */
  touchPedals: 'linee-racer-pedali',
  /** 'bassa' | 'media' | 'alta': sensitivity of the steering on a touch screen, by drag and by tilt */
  touchSense: 'linee-racer:sterzo-touch',
  /** '1' | '0': full screen during a race, on a touch screen in the browser (never chosen = yes) */
  fullScreen: 'linee-racer:schermo-intero',
  /** '1': the player has put away the tip about the Home Screen (src/menu/homeScreen.ts) */
  homeTip: 'linee-racer:consiglio-home',

  // ---------- tracks drawn by the player ----------
  /** [CustomTrack] as JSON */
  customTracks: 'linee-racer:tracks',
  /** entries of customTracks that could not be read, moved aside so that nothing is lost */
  rejectedTracks: 'linee-racer:tracks-rejected',

  // ---------- garage ----------
  /** { track: [car ids with a valid lap there] }: the tick on the car cards */
  completed: 'linee-racer:completate-pista',
  /** { track: [car ids unlocked there] }: save version 1, when each track had its own garage (read once, by the migration) */
  unlockedV1: 'linee-racer:sbloccate-pista',
  /** { punti, auto: [ids of the open cars] }: the points earned and what they opened */
  garage: 'linee-racer:garage',
  /** how many cars were open when the player last saw the garage (src/menu/garageNews.ts) */
  garageSeen: 'linee-racer:garage-visto',
  /** version of the saved data (absent = 0, before unlocks were saved; 1 = a garage per track) */
  saveVersion: 'linee-racer:versione',

  // ---------- championships ----------
  /** the championship in progress: series, difficulty, car, driver, rivals, calendar, results so far (src/championship/save.ts) */
  championship: 'linee-racer:campionato',
  /** { migliori, premi, conclusi, vinti }: the best final place per championship and difficulty, the prizes paid, the counts */
  championshipRecord: 'linee-racer:campionati',

  // ---------- the race of the day ----------
  /** { date, best, streak, longest, days }: the last one finished, its best result per difficulty, the days in a row (src/daily.ts) */
  daily: 'linee-racer:gara-del-giorno',

  // ---------- driving lessons ----------
  /** { lesson id: best time (s) } (src/lessons.ts) */
  lessons: 'linee-racer:lezioni',

  // ---------- race ----------
  /** when each ghost was last written (key → ms), to evict the oldest first */
  ghostIndex: 'linee-racer:ghost-index',
  /** sessions that showed the controls card, as older versions counted them (3 = a player who knows the keys) */
  controlsSeen: 'linee-racer:comandi-visti',
  /** set at the player's first completed lap: the card and the touch hints stop coming up by themselves */
  firstLap: 'linee-racer:primo-giro',

  /** the physics era whose new table of times was announced in the menu (src/menu/physicsNews.ts) */
  physicsSeen: 'linee-racer:fisica',

  // ---------- session storage (one tab) ----------
  /** { key, name } of the track being loaded, for the loading mark of the race page */
  loading: 'linee-racer:caricamento',
  /** when the page last reloaded itself after a failed download (ms) */
  reload: 'linee-racer:ricarica',
} as const satisfies Record<string, StorageKey>;

/**
 * Records are stored as "linee-racer:<kind>:<track>[@<car>][#<driver>[~<bonus era>][^<physics era>]][@pioggia]"
 * (the part after the kind is the record key of src/cars.ts and src/menu/sessionKey.ts).
 */
export const RECORD_KINDS = ['ghost', 'rival', 'sectors', 'stats'] as const;
export type RecordKind = (typeof RECORD_KINDS)[number];

/** what every stored record of a kind starts with */
export const recordPrefix = <K extends RecordKind>(kind: K) => `linee-racer:${kind}:` as const;

/** where the record of a kind is stored for a record key */
export const recordStorageKey = (kind: RecordKind, recKey: string): StorageKey => `${recordPrefix(kind)}${recKey}`;
