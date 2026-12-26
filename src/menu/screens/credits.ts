import { CARS } from '../../cars';
import { esc } from '../../util/html';
import type { MenuContext } from '../context';

/**
 * Work by others that the game is built on, as its licences ask: who made
 * it, where it is, its licence, and what was changed. The same notices are
 * in LICENSE.md; a car made from a 3D model carries its credit in its own
 * file (src/data/carLines), and tests/lineModels.test.ts checks that this
 * list has it.
 */
export const MODEL_CREDITS: readonly { car: string; title: string; author: string; source: string; licence: string; licenceUrl: string }[] = [
  {
    car: 'mini-cooper-s', title: 'Mini Cooper S', author: 'kowalski_30',
    source: 'https://sketchfab.com/3d-models/mini-cooper-s-f4eaecb588254bfabf295fedfdf01775',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  {
    car: 'ferrari-testarossa', title: 'Ferrari Testarossa 84 Low Poly', author: 'kekis69',
    source: 'https://sketchfab.com/3d-models/ferrari-testarossa-84-low-poly-1786b089bfbb40ea9ecd9dc4f4e73127',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  {
    car: 'ferrari-550-maranello', title: '1996 Ferrari 550 Maranello', author: 'IsaacOldton',
    source: 'https://sketchfab.com/3d-models/1996-ferrari-550-maranello-6933508ef0124e638b01bd93ab0fbb15',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  {
    car: 'ferrari-250-gto', title: 'Ferrari 250 GTO 1962', author: 'Jayakrishnan Marath',
    source: 'https://sketchfab.com/3d-models/ferrari-250-gto-1962-9dc5da1ed66a48b4b9dca4e6a508965f',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  {
    car: 'ferrari-348-tb', title: '1989 Ferrari 348 TB', author: 'o1o6o',
    source: 'https://sketchfab.com/3d-models/1989-ferrari-348-tb-f09392bc037442a695f4d89036092518',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  {
    car: 'ferrari-f1-75', title: 'F1-75', author: 'edwardtsai8230',
    source: 'https://sketchfab.com/3d-models/f1-75-ee1ea75bea7142d9a9fd872e5e03c2ae',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  {
    car: 'land-rover-defender-90', title: 'Land Rover Defender 90 Lowpoly', author: 'kekis69',
    source: 'https://sketchfab.com/3d-models/land-rover-defender-90-lowpoly-88e5f30687ec4d508cebafa876e014d6',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
];

const link = (url: string, text: string): string => `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer" translate="no">${esc(text)}</a>`;

export function openCredits(ctx: MenuContext, back: () => void): void {
  const { screen, items, setNav } = ctx;
  const models = MODEL_CREDITS.map((m) => `
      <div class="credit">
        <div><span>DISEGNO DELL'AUTO</span> · <span translate="no">${CARS.find((c) => c.id === m.car)!.name}</span></div>
        <div class="desc"><span>dal modello 3D</span> ${link(m.source, `“${m.title}”`)} <span>di</span> <span translate="no">${esc(m.author)}</span> · ${link(m.licenceUrl, m.licence)}</div>
        <div class="desc">modificato: ridotto a poche linee e adattato alle misure dell'auto vera</div>
      </div>`).join('');
  const el = screen(`
      <div class="heading">CREDITI</div>
      <div class="credits">${models}
        <div class="credit"><div>CIRCUITI</div><div class="desc">${link('https://www.openstreetmap.org/copyright', '© OpenStreetMap contributors')} · ODbL</div></div>
        <div class="credit"><div>ALTIMETRIA</div><div class="desc">${link('https://open-meteo.com/en/license', 'Copernicus DEM GLO-90 · Open-Meteo')} · CC BY 4.0</div></div>
        <div class="credit"><div>MAPPAMONDO</div><div class="desc">${link('https://www.naturalearthdata.com', 'Natural Earth')}</div></div>
        <div class="credit"><div>GRAFICA 3D</div><div class="desc">${link('https://threejs.org', 'three.js')} · MIT</div></div>
      </div>
      <div class="list"><div class="item" data-item>INDIETRO</div></div>
      <div class="hint">ESC / B INDIETRO</div>`);
  setNav([{ el: items(el)[0], select: back }], { back });
}
