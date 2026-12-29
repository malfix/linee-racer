import { Car, TYRES, DIFFS } from '../../physics/car';
import type { CarEntry } from '../../cars';
import { GARAGE } from '../../garage';
import { carStart } from '../lastChoice';
import { carRecord } from '../../carData';
import { measureCar, shownBrake100 } from '../../carStats';
import { AID_MODES, applySetup, AUTO_KEYS, DEFAULT_SETUP, loadSetup, saveSetup, tyreChoiceName, type AidMode, type Setup, type SetupGroup } from '../../setup';
import { CAMERA_PRESETS } from '../../render/cameraPresets';
import { ELEVATION_HELP, ELEVATION_LABEL, ELEVATION_STYLES } from '../../render/elevationStyles';
import { IDEAL_LINE_LABEL, nextIdealLine } from '../../render/idealLineRules';
import { QUALITY_CHOICES, QUALITY_LABEL } from '../../render/quality';
import type { NavItem } from '../nav';
import { canFullScreen, loadFullScreen, saveFullScreen, screenFacts } from '../../fullScreen';
import { loadSense, nextSense, saveSense } from '../../steerSense';
import { sanitizeSetup } from '../safe';
import { cueVolume, menuCues, menuMusic } from '../menuAudio';
import { SECTIONS } from './settings';
import type { MenuContext } from '../context';

// ---------------- setup (ASSETTO) ----------------
/** the sections about the car show it with the setup applied: they wait for its file (the title has already asked for it) */
export function openSetup(ctx: MenuContext, group: SetupGroup = 'auto', start = 0): void {
  // the car a quick race would take (for a new player the first of the list is a locked one)
  const car = GARAGE[carStart()];
  if (group === 'auto' || group === 'guida') ctx.withCar(car, (c) => showSetup(ctx, group, start, c), () => { if (!ctx.root.firstElementChild) ctx.go.settingsMenu(); });
  else showSetup(ctx, group, start, null);
}

function showSetup(ctx: MenuContext, group: SetupGroup, start: number, car0: CarEntry | null): void {
  const { screen, items, setNav } = ctx;
  const { setupScreen, settingsMenu } = ctx.go;
  const s: Setup = sanitizeSetup(loadSetup());
  let sense = loadSense();
  const aidName = (m: AidMode, serie: boolean) => (m === 'auto' ? 'AUTOMATICO' : m === 'serie' ? `DI SERIE (${serie ? 'ON' : 'OFF'})` : m.toUpperCase());
  type Row = { label: string; group: SetupGroup; value: () => string; step: (d: number) => void; help: string | (() => string) };
  const helpOf = (r: Row | undefined) => (typeof r?.help === 'function' ? r.help() : r?.help);
  const cycle = <T,>(arr: readonly T[], cur: T, d: number) => arr[(arr.indexOf(cur) + d + arr.length) % arr.length];
  const balanceName = ['SOTTOSTERZO ++', 'SOTTOSTERZO +', 'NEUTRO', 'SOVRASTERZO +', 'SOVRASTERZO ++'];
  const rows: Row[] = [
    { label: 'GOMME', group: 'auto', value: () => tyreChoiceName(s.tyreChoice).toUpperCase(),
      step: (d) => (s.tyreChoice = ((s.tyreChoice + 1 + d + TYRES.length + 1) % (TYRES.length + 1)) - 1),
      help: 'Di serie: la mescola e la misura reali dell\'auto. Più grip = curve più veloci e frenate più corte. Le semi-slick perdono meno aderenza quando scivolano.' },
    { label: 'QUALITÀ', group: 'grafica', value: () => QUALITY_LABEL[s.quality], step: (d) => (s.quality = cycle(QUALITY_CHOICES, s.quality, d)),
      help: 'Automatica: il gioco misura i fotogrammi mentre guidi e, se il dispositivo non tiene i 60 al secondo, toglie prima il bagliore, poi risoluzione; quando torna margine li rimette. Alta: tutto, sempre. Media: senza bagliore. Bassa: senza bagliore e a risoluzione ridotta.' },
    { label: 'CIELO', group: 'grafica', value: () => s.sky.toUpperCase(), step: () => (s.sky = s.sky === 'azzurro' ? 'nero' : 'azzurro'),
      help: 'Azzurro: cielo di giorno, grigio con la pioggia; edifici, alberi e tribune si stagliano neri contro di esso. Nero: il look classico del display vettoriale. Di notte il cielo è sempre nero.' },
    { label: 'COLORE AUTO', group: 'grafica', value: () => s.carColor.toUpperCase(), step: () => (s.carColor = s.carColor === 'colori' ? 'bianco' : 'colori'),
      help: 'Colori: le linee di ogni auto nel suo colore più famoso (rosso Ferrari, blu Gulf…), ruote in grigio. Bianco: tutte bianche, come un vecchio display vettoriale.' },
    { label: 'TERMOCOPERTE', group: 'auto', value: () => (s.warmers ? 'ON' : 'OFF'), step: () => (s.warmers = !s.warmers),
      help: 'Gomme scaldate prima del via. Spente: si parte a 20 °C con circa il 10% di grip in meno; le gomme si scaldano strisciando e flettendo. Ogni mescola ha la sua finestra di temperatura.' },
    { label: 'CAMBIO', group: 'guida', value: () => s.gearbox.toUpperCase(),
      step: () => (s.gearbox = s.gearbox === 'automatico' ? 'manuale' : 'automatico'),
      help: 'Manuale: E/Q o RB/LB. Le scalate fuori giri vengono rifiutate; la retromarcia entra solo da fermi (scala dalla prima). Spia ▲▲▲ = cambia.' },
    { label: 'DIFFERENZIALE', group: 'auto', value: () => (s.diff === 'serie' ? 'DI SERIE' : s.diff.toUpperCase()), step: (d) => (s.diff = cycle(['serie', ...DIFFS] as const, s.diff, d)),
      help: 'Aperto: la ruota interna pattina in uscita di curva. Autobloccante: più trazione. Bloccato: massima trazione ma sottosterzo in inserimento.' },
    { label: 'RIPARTIZIONE FRENATA', group: 'auto',
      value: () => `${Math.round(Math.max(0.45, Math.min(0.85, (car0?.params.brakeBias ?? 0) + s.brakeShift)) * 100)}% ANT${s.brakeShift === 0 ? ' (SERIE)' : ''}`,
      step: (d) => (s.brakeShift = Math.max(-0.1, Math.min(0.1, Math.round((s.brakeShift + d * 0.02) * 100) / 100))),
      help: 'Più freno davanti = stabile ma sottosterzante in frenata. Più dietro = l\'auto ruota in ingresso curva, rischio testacoda.' },
    { label: 'MOLLE', group: 'auto', value: () => s.springs.toUpperCase(),
      step: (d) => (s.springs = cycle(['morbide', 'standard', 'rigide'] as const, s.springs, d)),
      help: 'Morbide: più beccheggio e rollio, assorbono dossi e cordoli. Rigide: risposta pronta, meno trasferimento di carico lento.' },
    { label: 'BILANCIAMENTO', group: 'auto', value: () => balanceName[s.balance + 2],
      step: (d) => (s.balance = Math.max(-2, Math.min(2, s.balance + d))),
      help: 'Barre antirollio. Verso sottosterzo: l\'auto allarga di muso, più sicura. Verso sovrasterzo: il posteriore gira di più, più agile ma più nervosa.' },
    { label: 'CONTROLLO TRAZIONE', group: 'guida', value: () => aidName(s.tcMode, !!car0?.aids.tc), step: (d) => (s.tcMode = cycle(AID_MODES, s.tcMode, d)),
      help: 'Taglia la coppia quando le ruote motrici pattinano. Automatico: acceso con tastiera e pedali touch, che non si possono dosare; con i grilletti del joypad come l\'auto vera. Di serie: solo se l\'auto vera lo aveva. Off: devi dosare il gas. In pista: tasto 1.' },
    { label: 'ABS', group: 'guida', value: () => aidName(s.absMode, !!car0?.aids.abs), step: (d) => (s.absMode = cycle(AID_MODES, s.absMode, d)),
      help: 'Impedisce il bloccaggio delle ruote in frenata. Automatico: acceso con tastiera e pedali touch, che non si possono dosare; con i grilletti del joypad come l\'auto vera. Di serie: solo se l\'auto vera lo aveva. Off: frenata a fondo = ruote bloccate e l\'auto non sterza. In pista: tasto 2.' },
    { label: 'STERZO ASSISTITO', group: 'guida', value: () => (s.steerAssist ? 'ON' : 'OFF'), step: () => (s.steerAssist = !s.steerAssist),
      help: 'Tiene le gomme anteriori al massimo grip anche con lo sterzo a fondo. Consigliato con tastiera e joypad.' },
    { label: 'TRAIETTORIA IDEALE', group: 'guida', value: () => IDEAL_LINE_LABEL[s.idealLine], step: (d) => (s.idealLine = nextIdealLine(s.idealLine, d)),
      help: 'La linea migliore disegnata sull\'asfalto. Il colore confronta la tua velocità con quella che la tua auto regge in quel punto: verde vai, giallo alza il piede, rosso frena. Solo frenate: niente verde. In pista: tasto I o croce giù.' },
    { label: 'CURVA STICK', group: 'guida', value: () => `${s.stickExp.toFixed(1)}${s.stickExp === 1 ? ' LINEARE' : ''}`,
      step: (d) => (s.stickExp = cycle([1.0, 1.4, 1.8, 2.2], s.stickExp, d)),
      help: 'Joypad: valori alti = centro meno sensibile per correzioni fini, a fondo sterza comunque tutto.' },
    // the on-screen steering, on a device that has a screen to touch (kept apart from the setup: the pause menu changes it too)
    ...(matchMedia('(any-pointer: coarse)').matches || document.body.classList.contains('touch-mode') ? [{ label: 'SENSIBILITÀ STERZO', group: 'guida' as const, value: () => sense.toUpperCase(),
      step: (d: number) => saveSense((sense = nextSense(sense, d))),
      help: 'Sullo schermo, trascinando o inclinando. Bassa: più corsa del pollice e più precisione. Alta: basta poco, ma si sbaglia di più. In ogni caso la corsa segue la velocità: da fermo a tutto sterzo, forte a quello che le gomme reggono.' }] : []),
    { label: 'CAMERA', group: 'grafica', value: () => CAMERA_PRESETS[s.camera].name.toUpperCase(),
      step: (d) => (s.camera = (s.camera + d + CAMERA_PRESETS.length) % CAMERA_PRESETS.length),
      help: 'Inquadratura iniziale. In gara: C, Y sul joypad o menu di pausa. Dall\'alto l\'immagine gira con l\'auto, un attimo dopo di lei; con il nord in alto resta ferma, come una mappa.' },
    { label: 'RILIEVO', group: 'grafica', value: () => ELEVATION_LABEL[s.elevation],
      step: (d) => (s.elevation = cycle(ELEVATION_STYLES, s.elevation, d)),
      help: () => ELEVATION_HELP[s.elevation] },
    // during a race, on a phone or a tablet whose browser can (kept apart from the setup: the pause menu changes it too)
    ...(canFullScreen(screenFacts()) ? [{ label: 'SCHERMO INTERO', group: 'grafica' as const, value: () => (loadFullScreen() ? 'SÌ' : 'NO'),
      step: () => saveFullScreen(!loadFullScreen()),
      help: 'In gara, dal primo tocco: spariscono le barre del browser e del telefono. Se esci dallo schermo intero, torna alla gara dopo.' }] : []),
    { label: 'MUSICA', group: 'audio', value: () => (s.music === 0 ? 'OFF' : '▮'.repeat(s.music) + '▯'.repeat(10 - s.music)),
      step: (d) => { s.music = Math.max(0, Math.min(10, s.music + d)); menuMusic?.setVolume(s.music); },
      help: 'Musica anni 80 e 90 composta dal gioco in tempo reale: in gara outrun, eurobeat, italo disco, chiptune e big beat (un brano per pista, J o il menu di pausa per cambiarlo); nel menu synthwave, chillwave e ambient.' },
    { label: 'VOLUME', group: 'audio', value: () => (s.volume === 0 ? 'MUTO' : '▮'.repeat(s.volume) + '▯'.repeat(10 - s.volume)),
      step: (d) => {
        s.volume = Math.max(0, Math.min(10, s.volume + d));
        // heard at once: the blip of this very move plays at the new level
        if (menuCues) menuCues.volume.gain.value = cueVolume(s.volume);
      },
      help: 'Motore, gomme, vento e urti sono sintetizzati in tempo reale. In gara M attiva o toglie il muto.' },
    { label: 'VIBRAZIONE', group: 'guida', value: () => (s.rumble === 0 ? 'OFF' : '▮'.repeat(s.rumble) + '▯'.repeat(10 - s.rumble)),
      step: (d) => (s.rumble = Math.max(0, Math.min(10, s.rumble + d))),
      help: 'Joypad: motore pesante su urti, dossi e cordoli; motore leggero quando le gomme scivolano, l\'ABS pulsa o le ruote pattinano.' },
  ];
  const shown = rows.filter((r) => r.group === group);
  const rowHtml = shown.map((r) => `
      <div class="item setup-row" data-item>
        <span class="label">${r.label}</span>
        <span class="value"><span data-arrow="left">◀</span><span class="v">${r.value()}</span><span data-arrow="right">▶</span></span>
      </div>`).join('');
  const el = screen(`
      <div class="heading">${SECTIONS.find((x) => x.key === group)!.name}${car0 ? ` <span class="count">${car0.name}</span>` : ''}</div>
      <div class="setup">
        <div class="list wide">${rowHtml}
          ${group === 'auto' ? '<div class="item" data-item>RIPRISTINA ASSETTO DI SERIE</div>' : ''}
          <div class="item" data-item>INDIETRO</div>
        </div>
        <div class="side">
          <div class="help" id="setup-help"></div>
          ${group === 'auto' ? `<div class="effect">
            <div class="mine-title">EFFETTO</div>
            <table class="specs" id="effect"></table>
          </div>` : ''}
        </div>
      </div>
      <div class="hint">↑↓ VOCE · ◀ ▶ CAMBIA · ESC / B SALVA E ESCI</div>`);

  // live "effect" panel of the car setup: re-measure the car with it (debounced).
  // The driving aids do not change what is measured (straight-line and steady-state
  // limits of the car itself), so their section has no panel.
  let timer = 0;
  const updateEffect = () => {
    if (!car0 || !el.querySelector('#effect')) return;
    const base = carRecord(car0).perf;
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      const car = new Car(car0.params);
      applySetup(car, s, car0.aids);
      const p = measureCar(car.p);
      const diff = (v: number, b: number, unit: string, dec: number, lowerIsBetter = false) => {
        if (isNaN(v)) return '—'; // a car that never gets there
        const d = v - b;
        const mark = Math.abs(d) < Math.pow(10, -dec) / 2 ? '' : (d < 0) === lowerIsBetter ? ' ▲' : ' ▼';
        return `${v.toFixed(dec)} ${unit}${mark}`;
      };
      el.querySelector('#effect')!.innerHTML = `
          <tr><td>0-100 KM/H</td><td>${diff(p.zeroTo100, base.zeroTo100, 'S', 1, true)}</td></tr>
          <tr><td>FRENATA 100-0</td><td>${diff(shownBrake100(p), shownBrake100(base), 'M', 1, true)}</td></tr>
          <tr><td>TENUTA LATERALE</td><td>${diff(p.lateralG, base.lateralG, 'G', 2)}</td></tr>`;
    }, 120);
  };

  const list = items(el);
  const save = () => saveSetup(s);
  const navItems: NavItem[] = shown.map((r, i) => {
    const change = (d: number) => {
      r.step(d);
      list[i].querySelector('.v')!.textContent = r.value();
      el.querySelector('#setup-help')!.textContent = helpOf(r) ?? '';
      save();
      updateEffect();
    };
    return { el: list[i], left: () => change(-1), right: () => change(1), select: () => change(1) };
  });
  const secIdx = SECTIONS.findIndex((x) => x.key === group);
  if (group === 'auto') {
    navItems.push({
      el: list[shown.length],
      // factory setup: the car setup only (aids, graphics, audio are kept)
      select: () => {
        const keep = { ...s };
        Object.assign(s, DEFAULT_SETUP);
        for (const k of Object.keys(keep) as (keyof Setup)[]) if (!AUTO_KEYS.includes(k)) (s as unknown as Record<string, unknown>)[k] = keep[k];
        save();
        setupScreen(group, shown.length);
      },
    });
  }
  navItems.push({ el: list[list.length - 1], select: () => { save(); settingsMenu(secIdx); } });
  setNav(navItems, {
    back: () => { save(); settingsMenu(secIdx); },
    start,
    onFocus: (i) => {
      el.querySelector('#setup-help')!.textContent = helpOf(shown[i]) ?? (group === 'auto' && i === shown.length ? 'Torna ai valori di fabbrica.' : '');
    },
  });
  updateEffect();
}
