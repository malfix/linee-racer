import { describe, expect, it } from 'vitest';
import { translateText } from '../src/i18n';
import { validateTrack } from '../src/editor/model';
import { detectLoop } from '../src/photo/pipeline';

/** texts of the editor and of the photo screen as they reach the page (often upper case, with numbers) */
describe('English interface: track editor and photo import', () => {
  it('every text of the two screens has its English', () => {
    const texts = [
      'PUNTO 1 (PARTENZA)', 'PUNTO 12', 'QUOTA (M)', 'LARGHEZZA (M)', 'NESSUN PUNTO SELEZIONATO',
      '↶ ANNULLA', '↷ RIPETI', 'OVALE', 'SALVA', 'PROVA', 'ELIMINA',
      'CLIC: NUOVO PUNTO IN CODA · CLIC SULLA LINEA: INSERISCI', 'TRASCINA: SPOSTA · CLIC DESTRO: TOGLI',
      'CTRL+Z: ANNULLA · CTRL+Y: RIPETI · ESC: MENU',
      'SALVATA', 'ELIMINATA', 'SALVATA · TEMPI E GHOST AZZERATI: IL TRACCIATO È CAMBIATO',
      'IMPOSSIBILE SALVARE', 'IMPOSSIBILE SALVARE: MEMORIA DEL BROWSER PIENA. ELIMINA PISTE CHE NON USI',
      'IMPOSSIBILE ELIMINARE: MEMORIA DEL BROWSER NON DISPONIBILE',
      'MODIFICHE NON SALVATE', 'NON SALVARE', 'RESTA QUI', 'ELIMINARE QUESTA PISTA? TEMPI E GHOST VANNO PERSI', 'TIENI',
      '⚠ servono almeno 4 punti (2)', '⚠ tracciato non valido', '⚠ pista troppo corta: servono almeno 50 m',
      '⚠ larghezza base fuori dai limiti (6–20 m)', '⚠ il tracciato si incrocia: le piste si sovrapporrebbero',
      '⚠ due tratti si sovrappongono: allontanali o separali in quota',
      '⚠ curva più stretta della strada (raggio 3 m): il bordo interno si ripiega',
      '⚠ curva molto stretta (raggio 8 m): un tornante va oltre lo sterzo', '⚠ pendenza molto ripida (258%)', '⚠ pista molto corta',
      'CERCO IL TRACCIATO…', '⚠ IMMAGINE NON LEGGIBILE: USA JPG O PNG', '⚠ NESSUN TRACCIATO DA APRIRE',
      'TRACCIATO TROVATO · 42 PUNTI · 3 KM',
      '⚠ TROVATO IL BORDO DEL FOGLIO, NON IL DISEGNO: TRASCINA I 4 ANGOLI SUGLI ANGOLI DEL FOGLIO',
      '⚠ DISEGNO TROPPO PICCOLO: AVVICINA I 4 ANGOLI AL DISEGNO',
      '⚠ TROPPI SEGNI SUL FOGLIO: RIDUCI LA SENSIBILITÀ O USA UN FOGLIO BIANCO',
      '⚠ NESSUN TRACCIATO CHIUSO TROVATO: RIPASSA LA LINEA O CHIUDI I BUCHI',
      'Nuova pista', 'Pista senza nome', 'Pista disegnata',
    ];
    for (const s of texts) expect(translateText(s), s).not.toBe(s);
  });

  it('numbers and case survive', () => {
    expect(translateText('PUNTO 3 (PARTENZA)')).toBe('POINT 3 (START)');
    expect(translateText('⚠ larghezza base fuori dai limiti (6–20 m)')).toBe('⚠ base width outside the limits (6–20 m)');
    expect(translateText('SALVATA · TEMPI E GHOST AZZERATI: IL TRACCIATO È CAMBIATO')).toBe('SAVED · TIMES AND GHOSTS CLEARED: THE LAYOUT HAS CHANGED');
    expect(translateText('⚠ DISEGNO TROPPO PICCOLO: AVVICINA I 4 ANGOLI AL DISEGNO')).toBe('⚠ DRAWING TOO SMALL: MOVE THE 4 CORNERS CLOSER TO THE DRAWING');
  });

  it('the messages the code really produces are in the dictionary', () => {
    const v = validateTrack({ name: 'x', width: 300, points: [{ x: 0, z: 0 }, { x: 1, z: 0 }] }, null);
    expect(v.errors.length).toBe(2);
    for (const e of v.errors) expect(translateText(e), e).not.toBe(e);
    const blank = { w: 120, h: 90, data: new Float32Array(120 * 90).fill(200) };
    const reason = detectLoop(blank).reason!;
    expect(translateText(reason)).not.toBe(reason);
  });
});
