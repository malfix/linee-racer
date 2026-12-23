// Calibration print-out: corners and brake boards on every circuit.
// Run: npm run corners:data   (GEN_CORNERS=1 npx vitest run --config tools/vitest.gen.config.ts tools/corners.gen.test.ts)
import { it } from 'vitest';
import { writeFileSync } from 'node:fs';
import { Track } from '../src/track/track';
import { allTracks } from '../src/tracks';
import { brakeBoards, findCorners } from '../src/track/corners';

it.skipIf(!process.env.GEN_CORNERS)('corners per circuit', () => {
  const lines: string[] = [];
  for (const t of allTracks()) {
    const track = new Track(t.data);
    const cs = findCorners(track);
    const big = (a: number) => cs.filter((c) => c.angle >= a).length;
    const boards = brakeBoards(track);
    lines.push(`${t.key.padEnd(12)} corners=${String(cs.length).padStart(2)}  ≥45°=${big(45)} ≥60°=${big(60)} ≥75°=${big(75)} ≥90°=${big(90)}  boards=${boards.length}  ` +
      cs.map((c) => `${Math.round(c.startS)}:${Math.round(c.angle)}°`).join(' '));
  }
  writeFileSync(process.env.GEN_CORNERS!, lines.join('\n') + '\n');
});
