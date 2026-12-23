import { recordKey } from '../cars';

/**
 * Storage key of a session's records (ghost, sectors, statistics, rival):
 * track + car + driver, and wet laps apart from dry ones. The race and the
 * menu must build it the same way, or the menu shows a record the coming
 * race does not use.
 */
export function sessionRecordKey(trackKey: string, carId: string, driverId: string, wet: boolean): string {
  return recordKey(trackKey, carId, driverId) + (wet ? '@pioggia' : '');
}
