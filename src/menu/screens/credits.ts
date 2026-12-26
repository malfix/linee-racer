import { loadCredits } from '../../carFiles';
import type { CarCredit } from '../../realCars/pack';
import { esc } from '../../util/html';
import type { MenuContext } from '../context';

/**
 * Work by others that the game is built on, as its licences ask: who made
 * it, where it is, its licence, and what was changed. The same notices are
 * in LICENSE.md. A car drawn from a 3D model carries its credit in the file
 * of its drawing (src/data/carLines): the build gathers them in one file,
 * downloaded here, and tests/lineModels.test.ts checks LICENSE.md against it.
 */
const link = (url: string, text: string): string => `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer" translate="no">${esc(text)}</a>`;
const LICENCES = 'https://github.com/malfix/linee-racer/blob/main/LICENSE.md';

const modelsHtml = (models: readonly CarCredit[]): string => models.map((m) => `
      <div class="credit">
        <div><span>DISEGNO DELL'AUTO</span> · <span translate="no">${esc(m.name)}</span></div>
        <div class="desc"><span>dal modello 3D</span> ${link(m.source, `“${m.title}”`)} <span>di</span> <span translate="no">${esc(m.author)}</span> · ${link(m.licenceUrl, m.licence)}</div>
        <div class="desc">modificato: ridotto a poche linee e adattato alle misure dell'auto vera</div>
      </div>`).join('');

export function openCredits(ctx: MenuContext, back: () => void): void {
  const { screen, items, setNav } = ctx;
  const el = screen(`
      <div class="heading">CREDITI</div>
      <div class="credits">
        <div class="credit"><div>CIRCUITI</div><div class="desc">${link('https://www.openstreetmap.org/copyright', '© OpenStreetMap contributors')} · ODbL</div></div>
        <div class="credit"><div>ALTIMETRIA</div><div class="desc">${link('https://open-meteo.com/en/license', 'Copernicus DEM GLO-90 · Open-Meteo')} · CC BY 4.0</div></div>
        <div class="credit"><div>MAPPAMONDO</div><div class="desc">${link('https://www.naturalearthdata.com', 'Natural Earth')}</div></div>
        <div class="credit"><div>GRAFICA 3D</div><div class="desc">${link('https://threejs.org', 'three.js')} · MIT</div></div>
        <div class="credits" id="model-credits" role="status"><div class="desc">Scarico i crediti dei disegni…</div></div>
      </div>
      <div class="list"><div class="item" data-item>INDIETRO</div></div>
      <div class="hint">ESC / B INDIETRO</div>`);
  const box = el.querySelector('#model-credits')!;
  loadCredits().then((models) => { box.innerHTML = modelsHtml(models); }, () => {
    box.innerHTML = `<div class="desc"><span>Crediti dei disegni non scaricati: sono anche in</span> ${link(LICENCES, 'LICENSE.md')}</div>`;
  });
  setNav([{ el: items(el)[0], select: back }], { back });
}
