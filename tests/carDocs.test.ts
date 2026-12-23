import { describe, expect, it } from 'vitest';
import { CARS } from '../src/cars';
import { CARS_HEADING, carsSection, withCarsSection } from '../tools/carDocs';
import doc from '../docs/AUTO.md?raw';

describe('docs/AUTO.md', () => {
  it('lists every car with the numbers the game has now (npm run cars:docs after npm run cars:data)', () => {
    expect(doc.slice(doc.indexOf(CARS_HEADING))).toBe(carsSection());
  });

  it('the generated part has one row per car and leaves the rest of the document alone', () => {
    const rows = carsSection().split('\n').filter((l) => l.startsWith('| ') && !l.startsWith('| Auto'));
    expect(rows.length).toBe(CARS.length);
    for (const c of CARS) expect(rows.some((r) => r.startsWith(`| ${c.name} |`)), c.name).toBe(true);
    // every car has a measured lap on the two garage tracks
    for (const r of rows) expect(r).not.toContain('—');
    const before = 'intro\n\n';
    expect(withCarsSection(`${before}${CARS_HEADING}\nold table\n`)).toBe(before + carsSection());
    expect(() => withCarsSection('no heading here')).toThrow();
  });
});
