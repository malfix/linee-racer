import { GARAGE, garageProgress } from '../garage';
import { DRIVERS } from '../drivers';
import { lastCarId } from '../setup';
import { KEYS } from '../storage/keys';
import { loadItem } from '../storage/store';
import type { MenuContext } from './context';

/** The last track, car and driver chosen: where the lists open and what GARA RAPIDA starts. */

/** where the car list opens: the last car used, if open, else the fastest open one */
export const carStart = (): number => {
  const { open } = garageProgress();
  const last = GARAGE.findIndex((c) => c.id === lastCarId());
  return last >= 0 && open.has(GARAGE[last].id) ? last : Math.max(0, ...GARAGE.map((c, i) => (open.has(c.id) ? i : 0)));
};

// ---------------- driver selection ----------------
export const lastDriver = (): number => {
  const saved = loadItem(KEYS.lastDriver);
  return Math.max(0, DRIVERS.findIndex((d) => d.id === saved));
};

// ---------------- track selection ----------------
export const lastTrackIndex = (ctx: MenuContext): number => {
  ctx.refreshTracks();
  const saved = loadItem(KEYS.lastTrack);
  return Math.max(0, ctx.tracks.findIndex((t) => t.entry.key === saved));
};
