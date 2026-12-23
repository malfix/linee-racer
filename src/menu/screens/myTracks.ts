import { trackEvent } from '../../analytics';
import { showEditor } from '../../editor/editor';
import { showPhotoImport } from '../../photo/photoImport';
import type { MenuContext } from '../context';

// ---------------- my tracks: editor + photo ----------------
export function openMyTracks(ctx: MenuContext, start = 0): void {
  const { screen, items, setNav } = ctx;
  const { editorScreen, photoScreen, title } = ctx.go;
  const el = screen(`
      <div class="heading">LE MIE PISTE</div>
      <div class="list">
        <div class="item" data-item>EDITOR PISTE<span class="sub-line">Disegna una pista punto per punto</span></div>
        <div class="item" data-item>PISTA DA FOTO<span class="sub-line">Fotografa una pista disegnata su carta</span></div>
        <div class="item" data-item>INDIETRO</div>
      </div>
      <div class="hint">↑↓ SCEGLI · INVIO / A CONFERMA · ESC / B INDIETRO</div>`);
  const [ed, ph, back] = items(el);
  setNav([{ el: ed, select: () => editorScreen() }, { el: ph, select: () => photoScreen() }, { el: back, select: () => title(3) }], { start, back: () => title(3) });
}

// ---------------- track editor ----------------
export function openEditor(ctx: MenuContext): void {
  const { root, nav } = ctx;
  const { myTracksScreen } = ctx.go;
  trackEvent('editor', 'Editor piste aperto');
  nav.active = false; // the editor has its own mouse/keyboard controls
  showEditor(root, () => { nav.active = true; myTracksScreen(0); });
}

export function openPhotoImport(ctx: MenuContext): void {
  const { root, nav } = ctx;
  const { myTracksScreen } = ctx.go;
  trackEvent('foto', 'Import da foto aperto');
  nav.active = false;
  showPhotoImport(root, () => { nav.active = true; myTracksScreen(1); });
}
