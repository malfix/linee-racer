import { lang, setLang } from '../../i18n';
import type { SetupGroup } from '../../setup';
import { openCredits } from './credits';
import type { MenuContext } from '../context';

// ---------------- settings: sections ----------------
export const SECTIONS: { key: SetupGroup | 'comandi' | 'lingua'; name: string; sub: string }[] = [
  { key: 'auto', name: 'ASSETTO AUTO', sub: 'Gomme, freni, sospensioni, differenziale' },
  { key: 'guida', name: 'GUIDA E AIUTI', sub: 'Cambio, controllo trazione, ABS, sterzo, joypad' },
  { key: 'grafica', name: 'GRAFICA', sub: 'Qualità, camera, rilievo, cielo, colori' },
  { key: 'audio', name: 'AUDIO', sub: 'Effetti e musica' },
  { key: 'comandi', name: 'COMANDI', sub: 'Tastiera e joypad' },
];
export function openSettingsMenu(ctx: MenuContext, start = 0): void {
  const { screen, items, setNav } = ctx;
  const { settingsMenu, controlsScreen, setupScreen, title } = ctx.go;
  const el = screen(`
      <div class="heading">IMPOSTAZIONI</div>
      <div class="list">
        ${SECTIONS.map((x) => `<div class="item" data-item>${x.name}<span class="sub-line">${x.sub}</span></div>`).join('')}
        <div class="item setup-row" data-item><span class="label">LINGUA</span><span class="value"><span data-arrow="left">◀</span><span class="v">${lang === 'en' ? 'ENGLISH' : 'ITALIANO'}</span><span data-arrow="right">▶</span></span></div>
        <div class="item" data-item>CREDITI<span class="sub-line">Modelli, mappe e software di altri autori</span></div>
        <div class="item" data-item>INDIETRO</div>
      </div>
      <div class="hint">↑↓ SCEGLI · INVIO / A CONFERMA · ESC / B INDIETRO</div>`);
  const list = items(el);
  const switchLang = () => { void setLang(lang === 'en' ? 'it' : 'en').then(() => settingsMenu(SECTIONS.length)); };
  setNav([
    ...SECTIONS.map((x, i) => ({ el: list[i], select: () => (x.key === 'comandi' ? controlsScreen() : setupScreen(x.key as SetupGroup)) })),
    { el: list[SECTIONS.length], select: switchLang, left: switchLang, right: switchLang },
    { el: list[SECTIONS.length + 1], select: () => openCredits(ctx, () => settingsMenu(SECTIONS.length + 1)) },
    { el: list[SECTIONS.length + 2], select: () => title(5) },
  ], { start, back: () => title(5) });
}
