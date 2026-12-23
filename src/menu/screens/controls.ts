import { controlsTableHtml } from '../controls';
import type { MenuContext } from '../context';

// ---------------- controls ----------------
export function openControls(ctx: MenuContext): void {
  const { screen, items, setNav } = ctx;
  const { settingsMenu } = ctx.go;
  const el = screen(`
      <div class="heading">COMANDI</div>
      ${controlsTableHtml()}
      <div class="list"><div class="item" data-item>INDIETRO</div></div>
      <div class="hint">ESC / B INDIETRO</div>`);
  setNav([{ el: items(el)[0], select: () => settingsMenu(4) }], { back: () => settingsMenu(4) });
}
