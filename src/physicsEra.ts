/**
 * The physics era: the one number that says which lap times can be compared.
 *
 * Every table of times (ghost, best sectors, statistics, rival) is stored under
 * a record key that carries the era it was driven in (src/cars.ts recordKey),
 * and every ghost says it in its own text (src/ghost.ts), so that a file
 * exported in one era is recognised in another. What carries no era was
 * driven before eras existed: it is era 1.
 *
 * RAISE IT BY ONE, in the same commit, when a change to the physics
 * (src/physics/) or to the cars (src/realCars/) moves the lap times a player
 * can drive. A sign of it: the reference laps (src/data/carData), made
 * again with the autopilot unchanged, are different. Do not raise it for
 * graphics, sound, the opponents, or a new car or track; the bonus of one
 * driver alone has its own number (RECORD_ERA in src/cars.ts). Never lower it
 * and never use a number twice.
 *
 * Nothing is migrated when it goes up: the new times get new names, the old
 * ones stay where they are, readable, and are shown as "vecchia fisica". A tab
 * still open on the older game keeps writing under the older names, apart from
 * the new ones.
 *
 * 1: until December 2026.
 * 2: limited-slip differentials lock what their data say (it was twice as
 *    much); the spec sheets of the cars checked against their sources.
 * 3: the data of 47 cars corrected on a second check of their sources: published
 *    gear ratios, sizes, tracks, masses, torque and aerodynamics.
 * 4: the wheels have a travel of their own, up and down, on tyres that give: a wheel in the air
 *    carries nothing and holds nothing up, the bars, the bump stops and the floor work as they do, an open
 *    differential loses its drive through the wheel that spins, front-drive cars have more grip behind. The climb to
 *    Massenet, at Monaco, without a sidestep of the map data.
 */
export const PHYSICS_ERA = 4;

/** what an era adds to a record key: nothing for the first one, "^2", "^3"… after */
export const physicsSuffix = (era: number): string => (era > 1 ? `^${era}` : '');

/** the physics era of a record key, or of the storage name that ends with one */
export function physicsEraOf(recKey: string): number {
  return Number(/\^(\d+)(?:@pioggia)?$/.exec(recKey)?.[1] ?? 1);
}

/** driven with another physics than the game's: to be seen, never to be compared with */
export const isOldPhysics = (era: number): boolean => era !== PHYSICS_ERA;
