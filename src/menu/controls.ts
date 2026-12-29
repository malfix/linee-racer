/**
 * Every command of the game while driving, in one table: the COMANDI screen
 * shows it, and the pause menu can show the same one (`controlsTableHtml`).
 * A key handled in race.ts must have its row here.
 */
export interface ControlRow {
  label: string;
  /** keyboard */
  keys: string;
  /** gamepad, standard mapping ('' = keyboard only) */
  pad: string;
  /** one text across both columns instead of keys / pad */
  wide?: boolean;
}

export const CONTROLS: ControlRow[] = [
  { label: 'GAS / FRENO', keys: '↑ ↓ · W S', pad: 'RT / LT' },
  { label: 'STERZO', keys: '← → · A D', pad: 'STICK SINISTRO' },
  { label: 'FRENO A MANO', keys: 'SPAZIO', pad: 'A' },
  { label: 'MARCIA SU / GIÙ (MANUALE)', keys: 'E / Q', pad: 'RB / LB' },
  { label: 'RETROMARCIA', keys: 'TIENI IL FRENO DA FERMO', pad: '', wide: true },
  { label: 'PAUSA', keys: 'ESC', pad: 'START' },
  { label: 'RIMETTI IN PISTA', keys: 'R', pad: 'BACK' },
  { label: 'CAMERA', keys: 'C', pad: 'Y' },
  { label: 'GHOST ON/OFF', keys: 'F', pad: 'X' },
  { label: 'TRAIETTORIA IDEALE', keys: 'I', pad: 'CROCE GIÙ' },
  { label: 'TELEMETRIA', keys: 'T', pad: '' },
  { label: 'COMANDI IN GARA', keys: 'H', pad: '' },
  // live changes to the car
  { label: 'CONTROLLO TRAZIONE ON/OFF', keys: '1', pad: '' },
  { label: 'ABS ON/OFF', keys: '2', pad: '' },
  { label: 'STERZO ASSISTITO ON/OFF', keys: '3', pad: '' },
  { label: 'CAMBIA GOMME', keys: 'G', pad: '' },
  { label: 'SOSTA AI BOX (SE LA GARA LA PREVEDE)', keys: 'P', pad: 'CROCE SU' },
  { label: 'CAMBIA DIFFERENZIALE', keys: 'L', pad: '' },
  { label: 'CURVA STICK', keys: 'K', pad: '' },
  // sound and look
  { label: 'AUDIO MUTO', keys: 'M', pad: '' },
  { label: 'BRANO SUCCESSIVO', keys: 'J', pad: '' },
  { label: 'GLOW ON/OFF', keys: 'B', pad: '' },
  { label: 'PISTA SUCCESSIVA', keys: 'N', pad: '' },
];

/** the commands as a table (labels are fixed game texts: no escaping needed) */
export function controlsTableHtml(rows: ControlRow[] = CONTROLS): string {
  const body = rows.map((r) => (r.wide
    ? `<tr><td>${r.label}</td><td colspan="2">${r.keys}</td></tr>`
    : `<tr><td>${r.label}</td><td>${r.keys}</td><td>${r.pad}</td></tr>`)).join('');
  return `<table class="specs controls">
        <tr><th></th><th>TASTIERA</th><th>JOYPAD</th></tr>${body}
      </table>`;
}
