import { DEFAULT_SETUP, saveSetup } from '../../setup';
import type { MenuContext } from '../context';

/** a screen could not be built (damaged save): the ways out */
export function openErrorScreen(ctx: MenuContext): void {
  const { screen, items, setNav } = ctx;
  const { title } = ctx.go;
  const el = screen(`
      <div class="heading">DATI SALVATI NON LEGGIBILI</div>
      <div class="desc">Un dato salvato nel browser è danneggiato e questa schermata non si apre. Puoi tornare al menu, oppure riportare le impostazioni ai valori di fabbrica: record, piste e auto sbloccate restano.</div>
      <div class="list">
        <div class="item" data-item>MENU PRINCIPALE</div>
        <div class="item" data-item>RIPRISTINA IMPOSTAZIONI</div>
      </div>`);
  const [home, reset] = items(el);
  setNav([
    { el: home, select: () => title() },
    { el: reset, select: () => { saveSetup({ ...DEFAULT_SETUP }); title(); } },
  ]);
}
