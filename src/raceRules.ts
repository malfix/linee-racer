/**
 * The rules of a race against the AI beyond its laps, weather and difficulty:
 * who is on the grid, how it is formed and what wears out. Plain data, with no
 * physics behind it: the menu lists them (src/menu/screens/raceRules.ts), the
 * address of the session carries them, the race reads them back.
 *
 * What the address does not say is off: a quick race and any older link are
 * the plain race they always were. The race of the day and a championship
 * round write their own over it (setRules).
 */
export const LINEUPS = ['monomarca', 'classe', 'multiclasse'] as const;
/** everybody in the player's car; cars of about the same pace; three classes in one race */
export type Lineup = (typeof LINEUPS)[number];
export const OPPONENTS = [3, 5, 7] as const;
export const FUELS = ['tutta', 'mezza'] as const;
/** enough for the whole race, or for a little over half of it: lighter, with a stop to make */
export type FuelLoad = (typeof FUELS)[number];

export interface RaceRules {
  opponents: number;
  lineup: Lineup;
  /** a lap against the clock decides the grid */
  qualifying: boolean;
  /** the field takes the start moving */
  rolling: boolean;
  /** tyres wear, fuel burns, there are pit stops */
  wear: boolean;
  fuel: FuelLoad;
  /** knocks spoil the car */
  damage: boolean;
}

export const PLAIN_RULES: RaceRules = { opponents: 3, lineup: 'monomarca', qualifying: false, rolling: false, wear: false, fuel: 'tutta', damage: false };

/** a multi-class race needs the cars for its three classes */
export const MULTICLASS_OPPONENTS = 7;
/** tyres and fuel are worked out on the length of the race, and changeable weather too: under this many laps there is nothing to manage */
export const WEAR_MIN_LAPS = 3;

const isOneOf = <T,>(list: readonly T[], v: unknown): v is T => list.includes(v as T);

/** rules from anything saved: each one checked on its own */
export function sanitizeRules(raw: unknown): RaceRules {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<Record<keyof RaceRules, unknown>>;
  const d = PLAIN_RULES;
  const flag = (v: unknown) => v === true;
  return {
    opponents: isOneOf(OPPONENTS, r.opponents) ? r.opponents : d.opponents,
    lineup: isOneOf(LINEUPS, r.lineup) ? r.lineup : d.lineup,
    qualifying: flag(r.qualifying), rolling: flag(r.rolling), wear: flag(r.wear),
    fuel: isOneOf(FUELS, r.fuel) ? r.fuel : d.fuel,
    damage: flag(r.damage),
  };
}

/** the rules as a race of these laps can have them */
export function rulesFor(rules: RaceRules, laps: number): RaceRules {
  const wear = rules.wear && laps >= WEAR_MIN_LAPS;
  return { ...rules, opponents: rules.lineup === 'multiclasse' ? MULTICLASS_OPPONENTS : rules.opponents, wear, fuel: wear ? rules.fuel : 'tutta' };
}

/** what the address of a race carries: only what is not plain */
export function rulesQuery(rules: RaceRules): Record<string, string> {
  const q: Record<string, string> = {};
  if (rules.opponents !== PLAIN_RULES.opponents) q.avversari = String(rules.opponents);
  if (rules.lineup !== PLAIN_RULES.lineup) q.griglia = rules.lineup;
  if (rules.qualifying) q.qualifica = '1';
  if (rules.rolling) q.partenza = 'lanciata';
  if (rules.wear) q.usura = '1';
  if (rules.wear && rules.fuel !== PLAIN_RULES.fuel) q.benzina = rules.fuel;
  if (rules.damage) q.danni = '1';
  return q;
}

const NAMES = ['avversari', 'griglia', 'qualifica', 'partenza', 'usura', 'benzina', 'danni'];
/** these rules and no others in the address of a session, whatever it carried */
export function setRules(params: URLSearchParams, rules: RaceRules): void {
  for (const name of NAMES) params.delete(name);
  for (const [name, value] of Object.entries(rulesQuery(rules))) params.set(name, value);
}

/** the rules in the address of a session, checked */
export function parseRules(params: URLSearchParams, laps: number): RaceRules {
  const on = (name: string) => params.has(name) && params.get(name) !== '0';
  const lineup = params.get('griglia');
  return rulesFor(sanitizeRules({
    opponents: Number(params.get('avversari')), lineup,
    qualifying: on('qualifica'), rolling: params.get('partenza') === 'lanciata',
    wear: on('usura'), fuel: params.get('benzina'), damage: on('danni'),
  }), laps);
}
