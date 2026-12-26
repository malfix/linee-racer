import { describe, expect, it } from 'vitest';
import { CARS } from '../src/realCars/catalogue';
import { CARS_HEADING, carsSection, COUNTED_DOCS, docCounts, withCarsSection, withCounts } from '../tools/carDocs';
import doc from '../docs/AUTO.md?raw';

const TEXTS = import.meta.glob<string>(['../README*.md', '../docs/*.md'], { query: '?raw', import: 'default', eager: true });

describe('docs/AUTO.md', () => {
  it('lists every car with the numbers the game has now (npm run cars:docs after npm run cars:data)', () => {
    expect(doc.slice(doc.indexOf(CARS_HEADING))).toBe(carsSection());
  });

  it('the figures that follow from the number of cars are current in every document (npm run cars:docs)', () => {
    const counts = docCounts();
    for (const f of COUNTED_DOCS) {
      const text = TEXTS[`../${f}`];
      expect(text, f).toContain('<!--n:cars-->');
      expect(withCounts(text, counts), f).toBe(text);
    }
    expect(withCounts('a <!--n:cars-->1<!--/--> b', { cars: '7' })).toBe('a <!--n:cars-->7<!--/--> b');
    expect(() => withCounts('<!--n:x-->1<!--/-->', {})).toThrow();
  });

  it('the generated part has one row per car and leaves the rest of the document alone', () => {
    const rows = carsSection().split('\n').filter((l) => l.startsWith('| ') && !l.startsWith('| Auto'));
    expect(rows.length).toBe(CARS.length);
    for (const c of CARS) expect(rows.some((r) => r.startsWith(`| ${c.name} |`)), c.name).toBe(true);
    // every car has a measured lap on the two garage tracks
    for (const r of rows) expect(r.split(' | ').slice(-2).join(), r).not.toContain('—');
    // the 0-100 the makers never gave is a dash, not a figure
    expect(rows.find((r) => r.startsWith('| Fiat 500 F |'))).toMatch(/\| [\d.]+ \(—\) \|/);
    const before = 'intro\n\n';
    expect(withCarsSection(`${before}${CARS_HEADING}\nold table\n`)).toBe(before + carsSection());
    expect(() => withCarsSection('no heading here')).toThrow();
  });
});
