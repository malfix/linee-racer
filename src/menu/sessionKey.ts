import { oldRecordKey, recordKey } from '../cars';

/**
 * Storage key of a session's records (ghost, sectors, statistics, rival):
 * track + car + driver, and wet laps apart from dry ones. The race and the
 * menu must build it the same way, or the menu shows a record the coming
 * race does not use.
 */
export function sessionRecordKey(trackKey: string, carId: string, driverId: string, wet: boolean): string {
  return recordKey(trackKey, carId, driverId) + (wet ? '@pioggia' : '');
}

/** the same session's records made with the driver's previous bonus (null if it never changed): shown, not raced against */
export function oldSessionRecordKey(trackKey: string, carId: string, driverId: string, wet: boolean): string | null {
  const key = oldRecordKey(trackKey, carId, driverId);
  return key === null ? null : key + (wet ? '@pioggia' : '');
}
