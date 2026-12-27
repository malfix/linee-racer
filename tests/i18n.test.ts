import { afterEach, describe, expect, it, vi } from 'vitest';
import { carTagline, enNumber, pickLang, translateText } from '../src/i18n';
import { UI_EN } from '../src/i18n/uiEn';
import { CARS, CARS_EN, carById } from '../src/realCars/catalogue';
import { CIRCUITS } from '../src/track/circuits';
import { DRIVERS } from '../src/drivers';
import { SECTIONS } from '../src/menu/screens/settings';
import { TRACKS } from '../src/tracks';

const NUM = /\d+(?:[.,:]\d+)*/g;

describe('English interface', () => {
  it('the English texts arrive on demand: Italian until they are there, English after', async () => {
    // a page that has just started (the suite itself loads them beforehand: tests/helpers/english.ts)
    vi.resetModules();
    const fresh = await import('../src/i18n');
    expect(fresh.translateText('GIRO 2 / 5')).toBe('GIRO 2 / 5');
    await fresh.setLang('en');
    expect(fresh.lang).toBe('en');
    expect(fresh.t('GIRO 2 / 5')).toBe('LAP 2 / 5');
    expect(fresh.carTagline(carById('ferrari-f2004')).endsWith(CARS_EN[carById('ferrari-f2004').id].trait)).toBe(true);
    // Italian needs nothing downloaded
    await fresh.setLang('it');
    expect(fresh.t('GIRO 2 / 5')).toBe('GIRO 2 / 5');
  });

  it('numbers keep their order and count in every entry', () => {
    for (const [itx, en] of UI_EN) {
      const a = (itx.match(NUM) ?? []).length + (itx.match(/\{n\}/g) ?? []).length;
      const b = (en.match(NUM) ?? []).length + (en.match(/\{n\}/g) ?? []).length;
      expect(b, itx).toBe(a);
      expect((en.match(/\{x\}/g) ?? []).length, itx).toBe((itx.match(/\{x\}/g) ?? []).length);
    }
  });

  it('numbers become English', () => {
    expect(enNumber('4,0')).toBe('4.0');
    expect(enNumber('1:23.456')).toBe('1:23.456');
    expect(translateText('GIRO 2 / 5')).toBe('LAP 2 / 5');
    expect(translateText('REPLAY ULTIMI 60 S')).toBe('REPLAY LAST 60 S');
  });

  it('a number printed by the code passes unchanged: a point is never a thousands mark', () => {
    expect(enNumber('19.000')).toBe('19.000');
    expect(enNumber('83.456')).toBe('83.456');
    expect(translateText('GIRO MIGLIORE 83.456')).toBe('BEST LAP 83.456');
    expect(translateText('giro migliore 9.133')).toBe('best lap 9.133');
    expect(translateText('curva molto stretta (raggio 4.125 m): un tornante va oltre lo sterzo'))
      .toBe('very tight corner (radius 4.125 m): the hairpin is beyond the steering lock');
  });

  it('templates, case, separators, spec words', () => {
    expect(translateText('NUOVA AUTO SBLOCCATA: FERRARI F40')).toBe('NEW CAR UNLOCKED: FERRARI F40');
    expect(translateText('BLOCCATA · MANCANO 36 PUNTI')).toBe('LOCKED · 36 POINTS TO GO');
    expect(translateText('1987 · motore centrale · trazione posteriore')).toBe('1987 · mid engine · rear-wheel drive');
    expect(translateText('2021 · elettrica · trazione integrale')).toBe('2021 · electric · all-wheel drive');
    expect(translateText('V8 2,9 BITURBO')).toBe('V8 2.9 TWIN-TURBO');
    expect(translateText('  PAUSA ')).toBe('  PAUSE ');
    expect(translateText('Ferrari F40')).toBe('Ferrari F40');
    expect(translateText('⚠ PISTA MOLTO CORTA')).toBe('⚠ VERY SHORT TRACK');
    expect(translateText('TC + ABS ON · TASTI 1 / 2')).toBe('TC + ABS ON · KEYS 1 / 2');
    expect(translateText('JOYPAD: ABS DI SERIE (OFF)')).toBe('GAMEPAD: ABS STOCK (OFF)');
  });

  // exact English, so that a half-translated line fails too
  it('menu, replay and card texts', () => {
    const cases: [string, string][] = [
      ['↑↓ SCEGLI · INVIO / A CONFERMA · ESC / B INDIETRO', '↑↓ CHOOSE · ENTER / A CONFIRM · ESC / B BACK'],
      ['◀ ▶ SCEGLI · INVIO / A CONFERMA · ESC / B INDIETRO', '◀ ▶ CHOOSE · ENTER / A CONFIRM · ESC / B BACK'],
      ['↑↓ SCEGLI · INVIO / A CONFERMA · ESC / B RIPRENDI', '↑↓ CHOOSE · ENTER / A CONFIRM · ESC / B RESUME'],
      ['GIRO COMPLETATO A MONACO ✓', 'LAP COMPLETED AT MONACO ✓'],
      ['GIRO COMPLETATO A CITTÀ DEL MESSICO ✓', 'LAP COMPLETED AT MEXICO CITY ✓'],
      ['CON', 'WITH'],
      ['1.0 LINEARE', '1.0 LINEAR'],
      ['INSEGUIMENTO', 'CHASE'],
      ['C CAMERA · SPAZIO PAUSA · ◀ ▶ VELOCE · ESC ESCI', 'C CAMERA · SPACE PAUSE · ◀ ▶ FAST · ESC EXIT'],
      ['0.76 G · 0.79 G A 117', '0.76 G · 0.79 G AT 117'],
      ['2:36.455 · 53°/54', '2:36.455 · 53/54'],
      ['ALTA 40°', 'HIGH 40°'],
      ['BORDI', 'TRACKSIDE'],
      ['SCIA', 'SLIPSTREAM'],
      ['FRENO · GAS', 'BRAKE · THROTTLE'],
      ['GAS / FRENO', 'THROTTLE / BRAKE'],
      ['Autodromo Nazionale', 'Autodromo Nazionale'],
      ['(dichiarati)', '(claimed)'],
      ['(1100 DICH.)', '(1100 CLAIMED)'],
      ['MUSCLE CAR E AMERICANE', 'AMERICAN MUSCLE'],
      // race messages, as flashed (upper-case) and as written
      ['GIRO 2 / 3', 'LAP 2 / 3'],
      ['CAMERA: ALTA 40°', 'CAMERA: HIGH 40°'],
      ['GOMME DI SERIE', 'TYRES STOCK'],
      ['audio muto', 'audio muted'],
      ['NUOVA AUTO SBLOCCATA: TOYOTA SUPRA RZ, HONDA NSX', 'NEW CAR UNLOCKED: TOYOTA SUPRA RZ, HONDA NSX'],
      // the garage: the way to the next car, on the title, the car and mode screens, the pause and the results
      ['PROSSIMA AUTO: BMW M3 E30 · 9 / 15 PUNTI', 'NEXT CAR: BMW M3 E30 · 9 / 15 POINTS'],
      ['+46 PUNTI · KM DI GARA ×3 · PROSSIMA AUTO: LANCIA STRATOS HF · 1 / 15 PUNTI', '+46 POINTS · RACE KM ×3 · NEXT CAR: LANCIA STRATOS HF · 1 / 15 POINTS'],
      ['+6 PUNTI · TUTTE LE AUTO SBLOCCATE', '+6 POINTS · ALL CARS UNLOCKED'],
      ['+1 PUNTO · PROSSIMA AUTO: BMW M3 E30 · 1 / 15 PUNTI', '+1 POINT · NEXT CAR: BMW M3 E30 · 1 / 15 POINTS'],
      ['PROSSIMA AUTO · MANCANO 6 PUNTI', 'NEXT CAR · 6 POINTS TO GO'],
      ['DALLA PIÙ LENTA ALLA PIÙ VELOCE · 12 / 54 SBLOCCATE', 'SLOWEST TO FASTEST · 12 / 54 UNLOCKED'],
      ['8 NUOVE AUTO · FINO A Honda NSX', '8 NEW CARS · UP TO Honda NSX'],
      ['1 PUNTO PER KM DI GIRO VALIDO · IN GARA A DIFFICILE: P1 ×4 · P2 ×3 · P3 ×2 · ALTRI ×1', '1 POINT PER KM OF VALID LAP · IN A RACE ON HARD: P1 ×4 · P2 ×3 · P3 ×2 · OTHERS ×1'],
      ['1 PUNTO PER KM DI GIRO VALIDO · IN GARA A FACILE: P1 ×2 · ALTRI ×1', '1 POINT PER KM OF VALID LAP · IN A RACE ON EASY: P1 ×2 · OTHERS ×1'],
      ["Ogni 15 punti si apre un'auto: 1 km di giro valido vale 1 punto, in gara fino a 5, secondo arrivo e difficoltà.",
        'Every 15 points a car opens: 1 km of valid lap is worth 1 point, in a race up to 5, by finishing place and difficulty.'],
      ['PAG ▲ ▼ / LB RB 10 AUTO', 'PGUP PGDN / LB RB 10 CARS'],
      ['9 NUOVE AUTO SBLOCCATE: FINO A HONDA NSX', '9 NEW CARS UNLOCKED: UP TO HONDA NSX'],
      ['GARE · VITTORIE', 'RACES · WINS'],
      ['MIGLIOR ARRIVO', 'BEST FINISH'],
    ];
    for (const [itx, en] of cases) expect(translateText(itx), itx).toBe(en);
  });

  it('every section of the settings has its English name and line', () => {
    const known = new Map(UI_EN);
    for (const { name, sub } of SECTIONS) for (const text of [name, sub]) expect(known.has(text), text).toBe(true);
  });

  it('spec lines read as English, not word by word', () => {
    const cases: [string, string][] = [
      ['V6 1,5 TURBO HONDA RA168E', 'V6 1.5 TURBO HONDA RA168E'],
      ['V10 3,0 ASPIRATO (TIPO 053)', 'V10 3.0 NA (TIPO 053)'],
      ['V12 6,0 ASPIRATO', 'V12 6.0 NA'],
      ['6 CILINDRI IN LINEA 3,8 ASPIRATO XK', 'STRAIGHT-6 3.8 NA XK'],
      ['12 CILINDRI BOXER 4,9 ASPIRATO', 'FLAT-12 4.9 NA'],
      ['4 CILINDRI 1,275 ASPIRATO A-SERIES', '4-CYL. 1.275 NA A-SERIES'],
      ['V8 4,6 ASPIRATO + 2 MOTORI ELETTRICI', 'V8 4.6 NA + 2 ELECTRIC MOTORS'],
      ['7 MARCE DOPPIA FRIZIONE', '7-SPEED DUAL-CLUTCH'],
      ['7 MARCE ROBOTIZZATO', '7-SPEED AUTOMATED MANUAL'],
      ['5 MARCE MANUALE', '5-SPEED MANUAL'],
      ['MONOMARCIA', 'SINGLE-SPEED'],
      ['471 CV @ 7000 ', '471 PS @ 7000 '],
      ['(478 CV)', '(478 PS)'],
      ['(290 CV LORDI)', '(290 PS GROSS)'],
    ];
    for (const [itx, en] of cases) expect(translateText(itx), itx).toBe(en);
  });

  /** words of the Italian keys that no English text uses: a text that still has one is not translated */
  const words = (s: string) => s.toLowerCase().match(/[a-zàèéìòù]{3,}/g) ?? [];
  const italianOnly = (() => {
    const en = new Set<string>();
    for (const [, e] of UI_EN) for (const w of words(e)) en.add(w);
    for (const c of Object.values(CARS_EN)) for (const v of Object.values(c)) for (const w of words(String(v))) en.add(w);
    const out = new Set<string>();
    for (const [i] of UI_EN) for (const w of words(i)) if (!en.has(w)) out.add(w);
    // spec-line words that only the word rules know
    for (const w of ['cilindri', 'aspirato', 'bialbero', 'marce', 'frizione', 'robotizzato', 'sequenziale', 'monomarcia', 'motore', 'motori', 'trazione', 'iniezione', 'compressore', 'lordi']) out.add(w);
    out.delete('tipo'); // "Tipo 053" is the name of Ferrari's engine
    return out;
  })();
  const leftovers = (text: string) => words(translateText(text)).filter((w) => italianOnly.has(w));

  it('every line of every car card is English', () => {
    for (const c of CARS) {
      const r = c.real!;
      const lines = [
        r.engine.desc.toUpperCase(),
        r.gearbox.gears === 1 ? 'MONOMARCIA' : `${r.gearbox.gears} MARCE ${r.gearbox.type.toUpperCase()}`,
        c.layout,
        `${r.engine.cv} CV${r.engine.gross ? ' LORDI' : ''}`,
        r.tyres.front, r.tyres.rear,
      ];
      for (const l of lines) {
        const en = translateText(l);
        expect(leftovers(l), `${c.id}: ${l} -> ${en}`).toEqual([]);
        expect(en, c.id).not.toMatch(/\d,\d|N\/A| CV\b/);
      }
    }
  });

  /**
   * The static texts of the interface, read from the sources: tag contents,
   * labels and help texts, flashed messages (interpolated values become 7).
   * None may come out of the translation with an Italian word left in it.
   * A new Italian text fails here until its English is in uiEn.ts.
   */
  it('no Italian is left in the texts of the interface sources', () => {
    const sources = import.meta.glob<string>(
      ['../index.html', '../src/main.ts', '../src/menu/menu.ts', '../src/menu/context.ts', '../src/menu/screens/*.ts', '../src/race.ts', '../src/race/*.ts', '../src/hud.ts', '../src/touch.ts', '../src/editor/editor.ts', '../src/photo/photoImport.ts'],
      { query: '?raw', import: 'default', eager: true },
    );
    const bad: string[] = [];
    let seen = 0;
    for (const [f, src] of Object.entries(sources)) {
      const found = new Set<string>();
      for (const m of src.matchAll(/>([^<>`]*[A-Za-zÀ-ù][^<>`]*)</g)) found.add(m[1]);
      for (const m of src.matchAll(/(?:label|help|placeholder|title|desc|name): '((?:[^'\\]|\\.)+)'/g)) found.add(m[1].replace(/\\'/g, "'"));
      for (const m of src.matchAll(/(?:flash|toast)\(\s*[`'"]((?:[^`'"\\]|\\.)+)[`'"]/g)) found.add(m[1]);
      for (const raw of found) {
        const text = raw.replace(/\$\{[^{}]*\}/g, '7').trim();
        if (text.includes('${') || text.includes('\n')) continue; // nested expression or code, not a text
        seen++;
        const left = leftovers(text);
        if (left.length) bad.push(`${f}: ${JSON.stringify(text)} -> ${JSON.stringify(translateText(text))} [${left.join(', ')}]`);
      }
    }
    expect(seen).toBeGreaterThan(150);
    expect(bad).toEqual([]);
  });

  it('the line under a car\'s name says nothing twice, in either language', () => {
    for (const l of ['it', 'en'] as const) {
      for (const c of CARS) {
        const line = carTagline(c, l);
        const parts = line.toLowerCase().split(' · ');
        // year first, the car's own trait last, whole
        expect(parts[0], c.id).toMatch(/^\d{4}$/);
        expect(line.endsWith(l === 'en' ? CARS_EN[c.id].trait : c.real!.trait.toLowerCase()), `${c.id}: ${line}`).toBe(true);
        // no part is said again by another one
        parts.forEach((p, i) => parts.forEach((q, k) => {
          if (i !== k) expect(q.includes(p), `${c.id} (${l}): "${p}" twice in "${line}"`).toBe(false);
        }));
        // nor is any pair of words in a row (motore centrale … motore centrale)
        const words = line.toLowerCase().match(/[a-zàèéìòù0-9/-]+/g) ?? [];
        const pairs = words.slice(1).map((w, i) => `${words[i]} ${w}`);
        expect(new Set(pairs).size, `${c.id} (${l}): ${line}`).toBe(pairs.length);
        // English is English all the way
        if (l === 'en') expect(leftovers(line), `${c.id}: ${line}`).toEqual([]);
      }
    }
    const r5 = CARS.find((c) => c.id === 'renault-5-turbo-2')!;
    expect(carTagline(r5, 'it')).toBe('1983 · motore centrale e trazione posteriore');
    expect(carTagline(r5, 'en')).toBe('1983 · Mid engine and rear-wheel drive');
    const nsx = CARS.find((c) => c.id === 'honda-nsx')!;
    expect(carTagline(nsx, 'it')).toBe('1990 · trazione posteriore · equilibrio e motore centrale');
    // nothing to drop: the layout is kept whole
    const f40 = CARS.find((c) => c.id === 'ferrari-f40')!;
    expect(carTagline(f40, 'it')).toBe('1987 · motore centrale · trazione posteriore · leggerezza e turbo');
    expect(carTagline(f40, 'en')).toBe('1987 · mid engine · rear-wheel drive · Lightness and turbo');
  });

  it('Italian words keep their accent, in capitals too', () => {
    const sources = import.meta.glob<string>(
      ['../index.html', '../src/*.ts', '../src/menu/**/*.ts', '../src/race/*.ts', '../src/editor/*.ts', '../src/photo/*.ts', '../src/i18n/uiEn.ts', '../src/realCars/cars/*.ts'],
      { query: '?raw', import: 'default', eager: true },
    );
    // words that end in an accented vowel, written without it or with an apostrophe in its place
    const bare = /(?<![A-Za-zÀ-ù=?&'])(MODALITA|DIFFICOLTA|VELOCITA|QUALITA|PENALITA|SENSIBILITA|STABILITA|CAPACITA|CITTA|PIU|GIU|PERCHE|COSI)(?![A-Za-zÀ-ù])/;
    // the same in lower case (difficolta and qualita are also the names of URL parameters: only the capitals are checked)
    const lower = /(?<![A-Za-zÀ-ù=?&])(piu|giu|puo|cosi|perche|citta|modalita|velocita|penalita|sensibilita)'?(?![A-Za-zÀ-ù])/;
    const bad: string[] = [];
    for (const [f, src] of Object.entries(sources)) {
      src.split('\n').forEach((line, n) => {
        const text = line.replace(/\/\/.*$/, '').replace(/^\s*\*.*$/, ''); // comments are English
        const hit = bare.exec(text) ?? lower.exec(text);
        if (hit) bad.push(`${f}:${n + 1}: ${hit[0]}`);
      });
    }
    expect(bad).toEqual([]);
    expect(translateText('MODALITÀ')).toBe('MODE');
    expect(translateText('DIFFICOLTÀ')).toBe('DIFFICULTY');
    expect(translateText('VELOCITÀ MAX')).toBe('TOP SPEED');
    expect(translateText('MARCIA SU / GIÙ (MANUALE)')).toBe('GEAR UP / DOWN (MANUAL)');
  });

  it('every car, track and driver has its English text', () => {
    for (const c of CARS) expect(CARS_EN[c.id], c.id).toBeDefined();
    for (const c of CIRCUITS) {
      expect(translateText(c.description), c.key).not.toBe(c.description);
    }
    for (const t of TRACKS) expect(translateText(t.description), t.key).not.toBe(t.description);
    for (const d of DRIVERS) {
      for (const tr of d.traits) {
        expect(translateText(tr.name), tr.name).not.toBe(tr.name);
        expect(translateText(tr.desc), tr.desc).not.toBe(tr.desc);
      }
      expect(translateText(d.bonus.desc), d.bonus.desc).not.toBe(d.bonus.desc);
      expect(translateText(d.bonus.label), d.bonus.label).not.toBe(d.bonus.label);
    }
  });
});

describe('starting language', () => {
  it('?lang= first, then the saved choice, then the browser', () => {
    expect(pickLang('en', 'it', 'it-IT')).toEqual({ lang: 'en', fromQuery: true });
    expect(pickLang('it', 'en', 'en-GB')).toEqual({ lang: 'it', fromQuery: true });
    expect(pickLang('fr', 'en', 'it-IT')).toEqual({ lang: 'en', fromQuery: false });
    expect(pickLang(null, 'it', 'en-US')).toEqual({ lang: 'it', fromQuery: false });
    expect(pickLang(null, 'xx', 'it-CH')).toEqual({ lang: 'it', fromQuery: false });
    expect(pickLang(null, null, 'de-DE')).toEqual({ lang: 'en', fromQuery: false });
    expect(pickLang(null, null, undefined)).toEqual({ lang: 'it', fromQuery: false });
  });

  describe('at load', () => {
    const g = globalThis as { location?: unknown; localStorage?: unknown };
    const before = { location: g.location, localStorage: g.localStorage };
    afterEach(() => { g.location = before.location; g.localStorage = before.localStorage; vi.resetModules(); });
    const load = async (search: string, saved: string | null) => {
      const store = new Map<string, string>(saved ? [['linee-racer:lingua', saved]] : []);
      g.location = { search };
      g.localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };
      vi.resetModules();
      const mod = await import('../src/i18n');
      return { lang: mod.lang, saved: store.get('linee-racer:lingua') ?? null };
    };

    it('a ?lang= link is saved, so the pages loaded without it keep the language', async () => {
      expect(await load('?nopad&lang=en', null)).toEqual({ lang: 'en', saved: 'en' });
      expect(await load('?lang=it', 'en')).toEqual({ lang: 'it', saved: 'it' });
      // the race page the menu opens has no lang parameter
      expect(await load('?pista=monza&auto=honda-nsx', 'en')).toEqual({ lang: 'en', saved: 'en' });
    });

    it('nothing is saved without the parameter, or with an unknown value', async () => {
      expect((await load('', null)).saved).toBeNull();
      expect((await load('?lang=de', null)).saved).toBeNull();
    });
  });
});
