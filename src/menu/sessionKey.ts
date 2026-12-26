import { olderTables, recordKey, type OlderTable } from '../cars';

/**
 * Storage key of a session's records (ghost, sectors, statistics, rival):
 * track + car + driver, and wet laps apart from dry ones. The race and the
 * menu must build it the same way, or the menu shows a record the coming
 * race does not use.
 */
export function sessionRecordKey(trackKey: string, carId: string, driverId: string, wet: boolean): string {
  return recordKey(trackKey, carId, driverId) + (wet ? '@pioggia' : '');
}

/** the same session's tables from before the physics or the driver's bonus changed: shown, not raced against */
export function olderSessionTables(trackKey: string, carId: string, driverId: string, wet: boolean): OlderTable[] {
  return olderTables(trackKey, carId, driverId).map((o) => ({ ...o, key: o.key + (wet ? '@pioggia' : '') }));
}
