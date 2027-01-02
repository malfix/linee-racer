import { el } from './dom';
import { styled } from '../style';

/** the session cannot go on: explain and offer the ways out */
export function showFatal(err: unknown): void {
  console.error(err);
  const box = document.getElementById('pause');
  if (!box) return;
  const msg = err instanceof Error ? err.message : String(err);
  const toMenu = () => { location.href = styled(location.pathname, location.search); };
  const menu = el('div', 'item focus', 'MENU PRINCIPALE');
  const reload = el('div', 'item', 'RICARICA');
  menu.addEventListener('click', toMenu);
  reload.addEventListener('click', () => location.reload());
  const list = el('div', 'list');
  list.append(menu, reload);
  box.replaceChildren(
    el('div', 'heading', 'ERRORE'),
    el('div', 'desc', /webgl/i.test(msg)
      ? 'WebGL non disponibile: il browser non riesce a disegnare la pista. Prova ad aggiornarlo o ad attivare l’accelerazione grafica.'
      : 'Qualcosa è andato storto e la sessione si è fermata.'),
    el('div', 'note', msg.slice(0, 200)),
    list,
    el('div', 'hint', 'INVIO: MENU PRINCIPALE'),
  );
  box.style.display = 'flex';
  addEventListener('keydown', (e) => { if (e.code === 'Enter') toMenu(); });
}
