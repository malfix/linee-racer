import { CHAMPIONSHIPS } from '../../championship/series';
import { abandonChampionship, loadChampionship, loadRecord, settleChampionship, tableOf } from '../../championship/save';
import { PLAYER, playerPlace } from '../../championship/standings';
import { esc } from '../../util/html';
import { bestLine, championshipOf, entrantName, standingsHtml } from '../championshipView';
import type { MenuContext } from '../context';

// ---------------- a championship driven to its last round: the podium, the table, what it paid ----------------
export function openChampionshipFinal(ctx: MenuContext): void {
  const { screen, items, setNav } = ctx;
  const { championshipList } = ctx.go;
  // entered in the record here at the latest (the menu does it when it starts): once
  settleChampionship();
  const saved = loadChampionship();
  if (saved.kind !== 'finished') { championshipList(); return; }
  const save = saved.save;
  const def = championshipOf(save);
  const table = tableOf(save);
  const place = playerPlace(table);
  const wins = table.find((row) => row.who === PLAYER)?.wins ?? 0;
  // the podium as it is built: second, first, third
  const step = (pos: number): string => {
    const row = table[pos - 1];
    return row ? `<div class="step p${pos}${row.who === PLAYER ? ' me' : ''}"><span class="who">${esc(entrantName(save, row.who))}</span><span class="n">${pos}</span><span class="pts">${row.points} PUNTI</span></div>` : '';
  };
  const prize = save.prize > 0 ? `TITOLO A ${save.level.toUpperCase()}: +${save.prize} PUNTI GARAGE`
    : place === 1 && save.settled ? `TITOLO A ${save.level.toUpperCase()} GIÀ VINTO: IL PREMIO SI PRENDE UNA VOLTA`
    : place === 1 ? 'MEMORIA PIENA: IL TITOLO SARÀ REGISTRATO AL PROSSIMO AVVIO'
    : 'IL PREMIO IN PUNTI GARAGE VA A CHI VINCE IL CAMPIONATO';
  const el = screen(`
      <div class="heading">${place === 1 ? 'CAMPIONE!' : `CAMPIONATO CONCLUSO · P${place} / ${table.length}`} <span class="count">${def.name.toUpperCase()} · ${save.level.toUpperCase()}</span></div>
      <div class="champ-notes"><div class="note news">${prize}</div></div>
      <div class="podium">${step(2)}${step(1)}${step(3)}</div>
      ${standingsHtml(save)}
      <div class="champ-notes more"><div class="note">GARE VINTE: ${wins} / ${save.rounds.length} · MIGLIOR PIAZZAMENTO: ${bestLine(loadRecord(), def.id)}</div></div>
      <div class="list"><div class="item" data-item>CONTINUA</div></div>
      <div class="hint">INVIO / A CONFERMA</div>`);
  // the championship is put away: its place stays in the record
  // (one that could not be entered in it stays saved, and is settled at the next start)
  const on = () => { if (save.settled) abandonChampionship(); championshipList(CHAMPIONSHIPS.indexOf(def)); };
  setNav([{ el: items(el)[0], select: on }], { back: on });
}
