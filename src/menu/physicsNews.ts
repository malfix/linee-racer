import { PHYSICS_ERA, isOldPhysics, physicsEraOf } from '../physicsEra';
import { parseStats } from '../stats';
import { KEYS, recordPrefix } from '../storage/keys';
import { browserStore, loadItem, putItem, storedKeys, type Store } from '../storage/store';

/**
 * "The physics changed, the records start again": said once per era on the
 * title, and only to a player who has times of an older one.
 */

/** whether any lap time of an older physics is saved */
export function hasOldTimes(ls: Store | null = browserStore()): boolean {
  return storedKeys(ls).some((k) => isOldPhysics(physicsEraOf(k))
    && (k.startsWith(recordPrefix('ghost')) || (k.startsWith(recordPrefix('stats')) && parseStats(loadItem(k, ls)).bestLap !== null)));
}

/** the news of this era is due: marks it as given (a storage that refuses the mark gives it again next time) */
export function takePhysicsNews(ls: Store | null = browserStore()): boolean {
  if ((Number(loadItem(KEYS.physicsSeen, ls)) || 1) >= PHYSICS_ERA || !hasOldTimes(ls)) return false;
  putItem(KEYS.physicsSeen, String(PHYSICS_ERA), ls);
  return true;
}

let shown: boolean | null = null;
/** the same, asked once per page: the title drawn again (language, way back) still shows it */
export const physicsNews = (): boolean => (shown ??= takePhysicsNews());
