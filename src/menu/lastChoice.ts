import type { CarInfo } from '../carIndex';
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

/**
 * The car of a session started by a link (`?auto=`). Without one, or with an
 * id that is no car, it is the car a quick race would take. A car that is
 * still locked can be driven this way, as a guest: the README documents the
 * links and demos and tests use them, but nothing it does is the player's to
 * keep (no points, no records, no statistics).
 */
export const sessionCar = (asked: string | null): { car: CarInfo; guest: boolean } => {
  const { open } = garageProgress();
  const car = GARAGE.find((c) => c.id === asked) ?? GARAGE[carStart()];
  return { car, guest: !open.has(car.id) };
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
