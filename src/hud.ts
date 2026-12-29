import type { Car } from './physics/car';
import type { Neighbour } from './race/engineer';
import type { LessonState } from './race/lessonFlow';
import type { StopReason } from './raceService';
import { DRAFT_MAX } from './slipstream';
import { alphaPeakOf } from './physics/tyre';
import { colored, LEVEL_COLOR, rpmLevel, slipLevel, tcLevel, tyreTempLevel } from './status';
import { plateauRpm } from './engineSound';
import { ControlsCard, countdownStep, hudScale, replayCaption, StuckWatch, TyreAlert, type DriveInputs } from './hudLogic';
import { t as tr } from './i18n';
import { KEYS } from './storage/keys';
import { loadItem, putItem } from './storage/store';

/** a HUD label in the current language, padded to the value column */
const L = (it: string, w = 11) => tr(it).padEnd(w);

export interface HudState {
  car: Car;
  source: string;
  /** the driver's own inputs; null while the car is not theirs (countdown, autopilot) */
  drive: DriveInputs | null;
  lapTime: number | null;
  lastLap: number | null;
  bestLap: number | null;
  /** seconds vs the ghost at the same point of the lap (+ = slower) */
  delta: number | null;
  /** imported rival ghost: lap time and live gap (+ = you are slower); `old`: driven with an older physics, no gap */
  rival: { lap: number; delta: number | null; old: boolean } | null;
  /** sector times of the current lap */
  sectors: number[];
  /** sum of best sectors */
  ideal: number | null;
  /** race against the AI: position and lap, null in free practice */
  race: { pos: number; total: number; lap: number; laps: number } | null;
  /** a race with tyres, fuel or damage: the most worn tyre 0..1, laps of fuel (null = it does not burn), damage 0..1 */
  service?: { wear: number | null; fuel: number | null; left: number; damage: number | null; pit: boolean; can: boolean;
    /** what the engineer says: laps left in the tyres, the place after a stop now, why to make it */
    tyres: number | null; rejoin: number | null; reason: StopReason | null } | null;
  /** the gaps to the car ahead and to the one behind; null outside a race */
  gaps?: [Neighbour | null, Neighbour | null] | null;
  /** weather that turns during the race: the sky, the water on the road 0..1, and whether the tyres are the wrong ones for it */
  weather?: { rain: boolean; closing: boolean; wet: number; wrong: boolean } | null;
  /** a driving lesson: the medal still to be had, the metres to go */
  lesson?: LessonState | null;
  onGrass: boolean;
  /** warnings of the session, in Italian (void lap, wrong way, time penalty): shown as badges */
  warnings?: string[];
  /** 0..1 drag reduction from a car ahead (slipstream) */
  draft: number;
  steerAssist: boolean;
  tyres: string;
  diff: string;
  stickExp: number;
  camera: string;
}

function fmt(t: number | null): string {
  if (t === null) return '--:--.---';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${String(m).padStart(2, '0')}:${s.toFixed(3).padStart(6, '0')}`;
}

const deg = (r: number) => ((r * 180) / Math.PI).toFixed(1).padStart(6);

/** rows of the controls card: action, keys, gamepad (as in the menu's COMANDI) */
const CARD_ROWS: [string, string, string][] = [
  ['GAS / FRENO', '↑ ↓ · W S', 'RT / LT'],
  ['STERZO', '← → · A D', 'STICK SINISTRO'],
  ['FRENO A MANO', 'SPAZIO', 'A'],
  ['RIMETTI IN PISTA', 'R', 'BACK'],
  ['CAMERA', 'C', 'Y'],
  ['PAUSA', 'ESC', 'START'],
];
const CARD_PITS: [string, string, string] = ['SOSTA AI BOX', 'P', 'CROCE SU'];
const CARD_MANUAL: [string, string, string] = ['MARCIA SU / GIÙ (MANUALE)', 'E / Q', 'RB / LB'];
/** sessions that showed the card, as older versions counted them (3 = a player who knows the keys) */
const CARD_KEY = KEYS.controlsSeen;
/** set at the player's first completed lap: the card and the touch hints stop coming up by themselves */
const FIRST_LAP_KEY = KEYS.firstLap;
const TELE_W = 260, TELE_H = 240;

/**
 * One retained line of the HUD: the element is built once and written only
 * when its text really changed (no innerHTML per frame, no layout, no garbage).
 * Plain texts go through the text node, which the DOM translator ignores
 * inside `.hud`.
 */
class Row {
  readonly el: HTMLElement;
  private node: Text | null = null;
  private last: string | null = null;
  private color = '';

  constructor(parent: HTMLElement, cls: string, html = false, tag = 'div') {
    this.el = document.createElement(tag);
    if (cls) this.el.className = cls;
    this.el.hidden = true;
    if (!html) this.node = this.el.appendChild(document.createTextNode(''));
    parent.appendChild(this.el);
  }

  /** null hides the row */
  set(value: string | null, color = ''): void {
    if (value !== this.last) {
      if ((value === null) !== (this.last === null)) this.el.hidden = value === null;
      if (value !== null) {
        if (this.node) this.node.nodeValue = value;
        else this.el.innerHTML = value;
      }
      this.last = value;
    }
    if (color !== this.color) { this.el.style.color = color; this.color = color; }
  }
}

/**
 * HTML overlay in vector-terminal style + telemetry panel with
 * friction circles drawn on a 2D canvas (white lines only).
 */
export class Hud {
  private left = document.getElementById('hud-left')!;
  private right = document.getElementById('hud-right')!;
  private tele = document.getElementById('telemetry')!;
  private teleText = document.getElementById('tele-text')!;
  private canvas = document.getElementById('tele-canvas') as HTMLCanvasElement;
  private ctx = this.canvas.getContext('2d')!;
  private msg = document.getElementById('flash')!;
  private msgTimer = 0;
  private showTele = false;
  /** pixels per logical px of the telemetry canvas */
  private telePx = 1;
  private teleAt = -Infinity;

  private rPos = new Row(this.right, 'h-pos', true);
  private rTime = new Row(this.right, 'h-time');
  private rDelta = new Row(this.right, 'h-delta');
  private rNote = new Row(this.right, 'h-small');
  private rLast = new Row(this.right, 'h-small');
  private rBest = new Row(this.right, 'h-small');
  private rRival = new Row(this.right, 'h-small');
  private rLesson = new Row(this.right, 'h-small');
  private rGaps = new Row(this.right, 'h-small h-gaps', true);
  private rWeather = new Row(this.right, 'h-small h-service', true);
  private rService = new Row(this.right, 'h-small h-service', true);
  private rTyres = new Row(this.right, 'h-tyres', true);
  /** the badges on the left as last written; null while the replay caption is there */
  private leftHtml: string | null = '';

  private tyreAlert = new TyreAlert();
  private stuck = new StuckWatch();
  private card: ControlsCard;
  private cardEl = document.getElementById('help');
  private cardKey = '';
  /** the race has pit stops: the card says how */
  private pits = false;
  private teaching = false;
  private hintEl = document.getElementById('hud-hint');
  private hintText = '';
  private cdEl = document.getElementById('countdown');
  private cdTimer = 0;
  private lastUpdate: number | null = null;
  private manualBox: boolean | null = null;

  /** when the last lap changed (it is shown for a few seconds after the line) */
  private lastLapSeen: number | null = null;
  private lastLapAt = -Infinity;
  private speedEl = document.getElementById('hud-speed');
  private speedRow = this.speedEl ? new Row(this.speedEl, '', false, 'span') : null;
  private gearRow = this.speedEl ? new Row(this.speedEl, 'h-gear', false, 'span') : null;
  private plateauCache = new WeakMap<object, number>();

  /** `demo`: the autopilot drives, nobody is there to try the controls: the card is not put up to teach them */
  constructor(demo = false) {
    // storage disabled: a player to teach
    const known = loadItem(FIRST_LAP_KEY) !== null || Number(loadItem(CARD_KEY)) >= 3;
    this.card = new ControlsCard(!known && !demo);
    // H: the controls again, at any time
    addEventListener('keydown', (e) => {
      if (e.code === 'KeyH' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) this.showControls();
    });
    this.resize();
    addEventListener('resize', () => this.resize());
  }

  /** one size factor for the whole HUD (see `hudScale`); the telemetry canvas stays sharp */
  private resize(): void {
    const k = hudScale(innerHeight);
    document.documentElement.style.setProperty('--hud-k', k.toFixed(3));
    this.telePx = k * Math.min(devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(TELE_W * this.telePx);
    this.canvas.height = Math.round(TELE_H * this.telePx);
    this.canvas.style.width = `${TELE_W * k}px`;
    this.canvas.style.height = `${TELE_H * k}px`;
  }

  private get touchMode(): boolean {
    return document.body.classList.contains('touch-mode');
  }

  private setLeft(html: string): void {
    if (html === this.leftHtml) return;
    this.leftHtml = html;
    this.left.innerHTML = html;
  }

  private setHint(text: string): void {
    if (!this.hintEl || text === this.hintText) return;
    this.hintText = text;
    this.hintEl.hidden = text === '';
    this.hintEl.innerHTML = text ? `<span class="badge">${text}</span>` : '';
  }

  /**
   * Replay caption (top left); null clears it. The first line is the status as
   * the race wrote it; the hint under it is written here, for the device in use.
   */
  setReplayInfo(text: string | null): void {
    const caption = text === null ? '' : replayCaption(text, this.touchMode, tr);
    if (this.left.textContent !== caption) this.left.textContent = caption;
    // not the badges any more: the next update() must write them again
    this.leftHtml = text === null ? '' : null;
    if (text !== null) this.setHint('');
  }

  toggleTelemetry(): void {
    this.showTele = !this.showTele;
    this.tele.style.display = this.showTele ? 'block' : 'none';
    // on a short screen the panel reaches the minimap: one of the two (index.html)
    document.body.classList.toggle('tele-open', this.showTele);
    this.teleAt = -Infinity;
  }

  flash(text: string): void {
    // the race start has its own large element, out of the message line
    const cd = countdownStep(text);
    if (cd && this.cdEl) { this.countdown(cd.label, cd.go); return; }
    // translated before the upper case: 'audio muto' is a message, 'AUDIO MUTO' the name of a control
    this.msg.textContent = tr(text).toUpperCase();
    this.msg.style.opacity = '1';
    clearTimeout(this.msgTimer);
    this.msgTimer = window.setTimeout(() => (this.msg.style.opacity = '0'), 1200);
  }

  /** race start: a large digit at the top centre, then the "go" held for a moment */
  countdown(label: string, go = false): void {
    const el = this.cdEl;
    if (!el) return;
    el.textContent = label;
    el.classList.toggle('go', go);
    el.classList.add('on');
    clearTimeout(this.cdTimer);
    this.cdTimer = window.setTimeout(() => el.classList.remove('on'), go ? 800 : 1300);
  }

  /** take the start digit away at once (a restart during the countdown begins it again) */
  clearCountdown(): void {
    clearTimeout(this.cdTimer);
    this.cdEl?.classList.remove('on');
  }

  /** show the controls card for a while, or put it away if it is up (H, pause menu) */
  showControls(seconds = 12): void {
    this.card.toggle(seconds);
    this.renderCard(!!this.manualBox);
    this.cardEl?.classList.toggle('on', this.card.visible);
  }

  private renderCard(manual: boolean): void {
    const el = this.cardEl;
    if (!el) return;
    const key = `${manual ? 'm' : 'a'}${this.pits ? 'p' : ''}`;
    if (key === this.cardKey) return;
    this.cardKey = key;
    // Italian here: the card is not a `.hud` node, the DOM translator does the English
    const rows = [...CARD_ROWS, ...(manual ? [CARD_MANUAL] : []), ...(this.pits ? [CARD_PITS] : [])];
    el.innerHTML =
      `<table><tr><th></th><th>TASTIERA</th><th>JOYPAD</th></tr>` +
      rows.map(([a, k, p]) => `<tr><td>${a}</td><td>${k}</td><td>${p}</td></tr>`).join('') +
      `<tr><td>RETROMARCIA</td><td colspan="2">TIENI IL FRENO DA FERMO</td></tr></table>` +
      `<div class="card-foot">H · MOSTRA / NASCONDI</div>`;
  }

  update(s: HudState): void {
    const c = s.car;
    const now = performance.now();
    const dt = this.lastUpdate === null ? 0 : Math.min(0.1, (now - this.lastUpdate) / 1000);
    this.lastUpdate = now;
    // ---- left: badges only when they mean something ----
    let badges = '';
    if (s.onGrass) badges += `<span class="badge warn">${tr('ERBA')}</span>`;
    if (s.draft > 0.04) badges += `<span class="badge draft">${tr('SCIA')} ${'▮'.repeat(Math.max(1, Math.round((s.draft / DRAFT_MAX) * 5))).padEnd(5, '▯')}</span>`;
    for (const w of s.warnings ?? []) badges += ` <span class="badge ${w === 'BANDIERA BLU' ? 'draft' : w === 'BANDIERA GIALLA' ? 'yellow' : 'warn'}">${tr(w)}</span>`;
    this.setLeft(badges);

    // ---- right: what matters now ----
    if (s.lastLap !== this.lastLapSeen) { this.lastLapSeen = s.lastLap; if (s.lastLap !== null) this.lastLapAt = now; }
    this.rPos.set(s.race ? `P${s.race.pos}<small>/${s.race.total}</small> <span class="h-lap">${tr('GIRO')} ${s.race.lap}/${s.race.laps}</span>` : null);
    this.rTime.set(fmt(s.lapTime));
    if (s.delta !== null) {
      const col = s.delta <= 0 ? LEVEL_COLOR.ok : s.delta < 0.5 ? LEVEL_COLOR.warn : LEVEL_COLOR.bad;
      this.rDelta.set(`${s.delta >= 0 ? '+' : '−'}${Math.abs(s.delta).toFixed(2)}`, col);
    } else this.rDelta.set(null);
    // free practice: the clock starts at the line, say so while it shows dashes
    this.rNote.set(!s.race && s.lapTime === null ? tr('IL GIRO PARTE AL TRAGUARDO') : null);
    this.rLast.set(now - this.lastLapAt < 8000 && s.lastLap !== null ? `${tr('ULTIMO')} ${fmt(s.lastLap)}` : null);
    this.rBest.set(s.bestLap !== null ? `${tr('MIGLIORE')} ${fmt(s.bestLap)}` : null);
    this.rRival.set(s.rival ? `${tr('RIVALE')} ${fmt(s.rival.lap)}${s.rival.old ? ` · ${tr('VECCHIA FISICA')}` : ''}${s.rival.delta === null ? '' : ` ${s.rival.delta >= 0 ? '+' : '−'}${Math.abs(s.rival.delta).toFixed(2)}`}` : null);
    const l = s.lesson, reach = l?.reach;
    this.rLesson.set(l ? `${reach ? `${tr(reach.medal.toUpperCase())}${reach.time === null ? '' : ` ${fmt(reach.time)}`} · ` : ''}${Math.round(l.left)} M` : null);
    // the gaps: in green the one that is going our way, in red the one that is not
    const gap = (n: Neighbour | null, mark: string, good: number): string => (!n ? '' : `${mark} ${n.name} ${n.pits ? tr('AI BOX') : n.gap.toFixed(1)}${
      n.pits || n.trend === null || Math.abs(n.trend) < 0.05 ? '' : ` ${colored(`${n.trend > 0 ? '+' : '−'}${Math.abs(n.trend).toFixed(1)}`, n.trend * good > 0 ? 'ok' : 'warn')}`}`);
    this.rGaps.set(s.gaps && (s.gaps[0] || s.gaps[1]) ? [gap(s.gaps[0], '▲', -1), gap(s.gaps[1], '▼', 1)].filter(Boolean).join('<br>') : null);
    const w = s.weather;
    this.rWeather.set(w ? [
      `${tr(w.rain ? 'PIOGGIA' : w.closing ? 'PIOGGIA IN ARRIVO' : 'NON PIOVE')} · ${tr(w.wet > 0.6 ? 'PISTA BAGNATA' : w.wet > 0.1 ? 'PISTA UMIDA' : 'PISTA ASCIUTTA')}`,
      w.wrong ? colored(tr(c.p.rainTyre ? 'GOMME DA PIOGGIA' : 'GOMME DA ASCIUTTO'), 'warn') : '',
    ].filter(Boolean).join('<br>') : null);
    const v = s.service;
    if (this.pits !== !!v) { this.pits = !!v; if (this.card.visible) this.renderCard(!!this.manualBox); }
    this.rService.set(v ? [
      // (and the laps left in the tyres, where they do not get to the flag)
      v.wear === null ? '' : colored(`${tr('USURA')} ${Math.round(100 * Math.min(1, v.wear))}%${v.tyres !== null && v.tyres < v.left ? ` · ${tr('GIRI')} ${v.tyres.toFixed(1)}` : ''}`, v.wear > 0.85 ? 'bad' : v.wear > 0.65 ? 'warn' : 'ok'),
      // fuel for the laps still to do, or not
      v.fuel === null ? '' : colored(`${tr('BENZINA')} ${v.fuel.toFixed(1)}/${v.left.toFixed(1)}`, v.fuel < 0.5 ? 'bad' : v.fuel < v.left ? 'warn' : 'ok'),
      v.damage === null || v.damage < 0.01 ? '' : colored(`${tr('DANNI')} ${Math.round(100 * v.damage)}%`, v.damage > 0.4 ? 'bad' : 'warn'),
      // how to stop, for as long as it can be done; in colour when there is a reason to
      v.pit ? colored(tr('BOX A FINE GIRO'), 'warn') : !v.can ? '' : ((text: string) => ((v.wear ?? 0) > 0.65 || (v.fuel ?? Infinity) < v.left || (v.damage ?? 0) > 0.2 || w?.wrong ? colored(text, 'warn') : text))(
        tr(this.touchMode ? 'SOSTA AI BOX: MENU DI PAUSA' : 'SOSTA AI BOX: P / CROCE SU')),
      v.rejoin === null || (!v.can && !v.pit) ? '' : v.reason && !v.pit ? colored(`${tr('CONVIENE FERMARSI')} · P${v.rejoin}`, 'warn') : `${tr('DOPO LA SOSTA')} P${v.rejoin}`,
    ].filter(Boolean).join('<br>') : null);
    // tyres: an alert, not a fixture. A few seconds when a tyre changes level,
    // for as long as one is far out of its window, or with the telemetry open
    const levels = c.wheels.map((w) => tyreTempLevel(w.temp, c.p.tyreTempLo, c.p.tyreTempHi));
    if (this.tyreAlert.update(levels, now) || this.showTele) {
      const cell = (i: number) => colored(`${Math.round(c.wheels[i].temp)}°`, levels[i]);
      this.rTyres.set(`<div class="h-small">${tr('GOMME')} · ${tr(s.tyres).toUpperCase()}</div><div class="tyre-grid">${cell(0)}${cell(1)}${cell(2)}${cell(3)}</div>`);
    } else this.rTyres.set(null);

    // compact HUD: a small digital speedometer instead of the dial (see index.html);
    // the gear in the colour of the rpm, with an up mark at the shift point in manual
    if (this.speedRow && this.gearRow) {
      let plateau = this.plateauCache.get(c.p);
      if (plateau === undefined) { plateau = plateauRpm(c.p); this.plateauCache.set(c.p, plateau); }
      const shiftNow = c.manual && c.gear > 0 && c.gear < c.p.gears.length && c.rpm >= c.p.shiftUpRpm;
      this.speedRow.set(`${Math.round(Math.abs(c.vx) * 3.6)} KM/H · `);
      this.gearRow.set(`${c.gear < 0 ? 'R' : c.gear}${shiftNow ? ' ▲' : ''}`, LEVEL_COLOR[rpmLevel(c.rpm, plateau, c.p.redlineRpm)]);
    }
    // the touch layer shows its shift paddles only with the manual gearbox
    if (c.manual !== this.manualBox) {
      this.manualBox = c.manual;
      document.body.classList.toggle('manual-box', c.manual);
    }

    // ---- help: the controls card on the first sessions, "back on track" when stopped ----
    this.renderCard(c.manual);
    // (the card itself is usually gone by then: the three controls are tried long before the line)
    if (s.drive && s.lastLap !== null && this.card.lapDone()) putItem(FIRST_LAP_KEY, '1');
    this.cardEl?.classList.toggle('on', this.card.update(s.drive, dt));
    // the touch layer keeps its own hints up for as long (index.html)
    if (this.card.teaching !== this.teaching) {
      this.teaching = this.card.teaching;
      document.body.classList.toggle('first-drive', this.teaching);
    }
    const pedal = s.drive ? Math.max(s.drive.throttle, s.drive.brake) : 0;
    this.setHint(this.stuck.update(c.vx, c.x, c.z, dt, s.onGrass, pedal) ? tr(`${this.touchMode ? 'II' : 'R / BACK'} · RIMETTI IN PISTA`) : '');

    if (!this.showTele) return;
    if (now - this.teleAt >= 80) { // the numbers at 12 Hz: readable, and a fraction of the work
      this.teleAt = now;
      this.teleText.innerHTML = this.telemetryText(s);
    }

    // Four friction circles laid out like the car seen from above/behind.
    // Circle size = grip available on that wheel (shows load transfer);
    // the dot = force the tyre is producing. Dot on the rim = at the limit.
    const g = this.ctx;
    const W = TELE_W;
    g.setTransform(this.telePx, 0, 0, this.telePx, 0, 0);
    g.clearRect(0, 0, W, TELE_H);
    g.strokeStyle = '#fff';
    g.fillStyle = '#fff';
    g.lineWidth = 1;
    g.font = '11px monospace';
    const Rbase = 34;
    const staticGrip = (c.p.mu * c.p.mass * 9.81) / 4;
    const spots: [number, number][] = [[W * 0.27, 62], [W * 0.73, 62], [W * 0.27, 178], [W * 0.73, 178]];
    c.wheels.forEach((w, i) => {
      const [cx, cy] = spots[i];
      const R = Math.max(4, Math.min(56, (Rbase * w.maxF) / staticGrip));
      g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.moveTo(cx - 4, cy); g.lineTo(cx + 4, cy); g.moveTo(cx, cy - 4); g.lineTo(cx, cy + 4); g.stroke();
      const max = w.maxF || 1;
      // screen: up = forward force, left = left force
      const px = cx - (w.fy / max) * R, py = cy - (w.fx / max) * R;
      // the force vector in the colour of how far past the peak the tyre is
      g.strokeStyle = g.fillStyle = LEVEL_COLOR[slipLevel(w.slip)];
      g.beginPath(); g.moveTo(cx, cy); g.lineTo(px, py); g.stroke();
      g.beginPath(); g.arc(px, py, w.sliding ? 5 : 3, 0, Math.PI * 2);
      if (w.sliding) g.fill(); else g.stroke();
      g.strokeStyle = g.fillStyle = '#fff';
      g.fillText(w.name, cx - 64 * (i % 2 === 0 ? 1 : -0.62), cy + 4);
    });
  }

  private telemetryText(s: HudState): string {
    const c = s.car;
    const t = c.tel;
    const aPkF = alphaPeakOf(c.p.tyreB, c.p.tyreC), aPkR = alphaPeakOf(c.p.tyreB * c.p.rearStiffness, c.p.tyreC);
    const kap = (k: number) => colored(k.toFixed(2).padStart(6), slipLevel(k / c.p.kappaPeak));
    return (
      `${L('INPUT')}${tr(s.source).toUpperCase()}\n` +
      `${L('CAMERA')}${tr(s.camera).toUpperCase()}\n` +
      `${L('STERZO')}${deg(c.steerAngle)} DEG\n` +
      `${L('ALFA ANT')}${colored(deg(t.alphaF), slipLevel(t.alphaF / aPkF))} DEG\n` +
      `${L('ALFA POST')}${colored(deg(t.alphaR), slipLevel(t.alphaR / aPkR))} DEG\n` +
      `${L('CARICO ANT')}${t.FzF.toFixed(0).padStart(6)} N\n` +
      `${L('CARICO POS')}${t.FzR.toFixed(0).padStart(6)} N\n` +
      `${L('ACC LONG')}${(c.ax / 9.81).toFixed(2).padStart(6)} G\n` +
      `${L('ACC LAT')}${(c.ay / 9.81).toFixed(2).padStart(6)} G\n` +
      `${L('IMBARDATA')}${deg(c.yawRate)} DEG/S\n` +
      `${L('DERIVA')}${deg(Math.atan2(c.vy, Math.max(Math.abs(c.vx), 1)))} DEG\n` +
      `${L('BECCHEGGIO')}${deg(c.bodyPitch)} DEG\n` +
      `${L('ROLLIO')}${deg(c.bodyRoll)} DEG\n` +
      `${L('QUOTA')}${c.bodyY.toFixed(1).padStart(6)} M\n` +
      `${L('SLIP RL/RR')}${kap(c.wheels[2].kappa)} ${kap(c.wheels[3].kappa)}\n` +
      `${L('TC TAGLIO')}${colored(Math.round((1 - t.tc) * 100).toString().padStart(5), tcLevel(1 - t.tc))} %\n` +
      `${L('DIFF')}${tr(s.diff).toUpperCase()}\n` +
      `${L('STICK EXP')}${s.stickExp.toFixed(1)}`
    );
  }
}
