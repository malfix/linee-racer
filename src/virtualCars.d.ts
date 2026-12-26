/** written by the build from src/realCars (tools/carPlugin.ts) */
declare module 'virtual:cars' {
  /** a line per car (CarRow of src/realCars/pack.ts), with the hash of its file at the end */
  export const ROWS: readonly (readonly [id: string, name: string, year: number, category: number, monaco: number, monza: number, hash: string])[];
  export const LONGEST: number;
  export const UNCLEAN: Readonly<Record<string, number>>;
  /** hashes of the two files that cover every car */
  export const LAPS: string;
  export const CREDITS: string;
}
