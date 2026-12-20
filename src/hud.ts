import type { Car } from './physics/car';
import { DRAFT_MAX } from './slipstream';
import { alphaPeakOf } from './physics/tyre';
import { colored, LEVEL_COLOR, slipLevel, tcLevel, tyreTempLevel } from './status';
import { t as tr } from './i18n';

/** a HUD label in the current language, padded to the value column */
const L = (it: string, w = 11) => tr(it).padEnd(w);

export interface HudState {
  car: Car;
  source: string;
  lapTime: number | null;
  lastLap: number | null;
  bestLap: number | null;
  /** seconds vs the ghost at the same point of the lap (+ = slower) */
  delta: number | null;
  /** imported rival ghost: lap time and live gap (+ = you are slower) */
  rival: { lap: number; delta: number | null } | null;
  /** sector times of the current lap */
  sectors: number[];
  /** sum of best sectors */
  ideal: number | null;
  /** race against the AI: position and lap, null in free practice */
  race: { pos: number; total: number; lap: number; laps: number } | null;
  onGrass: boolean;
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

  /** replay caption (top left); null clears it */
  setReplayInfo(text: string | null): void {
    this.left.textContent = text ?? '';
  }

  toggleTelemetry(): void {
    this.showTele = !this.showTele;
    this.tele.style.display = this.showTele ? 'block' : 'none';
  }

  flash(text: string): void {
    this.msg.textContent = text.toUpperCase();
    this.msg.style.opacity = '1';
    clearTimeout(this.msgTimer);
    this.msgTimer = window.setTimeout(() => (this.msg.style.opacity = '0'), 1200);
  }

  /** when the last lap changed (it is shown for a few seconds after the line) */
  private lastLapSeen: number | null = null;
  private lastLapAt = -Infinity;
  private speedEl = document.getElementById('hud-speed');

  update(s: HudState): void {
    const c = s.car;
    const now = performance.now();
    // ---- left: badges only when they mean something ----
    const badges: string[] = [];
    if (s.onGrass) badges.push(`<span class="badge warn">${tr('ERBA')}</span>`);
    if (s.draft > 0.04) badges.push(`<span class="badge draft">${tr('SCIA')} ${'▮'.repeat(Math.max(1, Math.round((s.draft / DRAFT_MAX) * 5))).padEnd(5, '▯')}</span>`);
    this.left.innerHTML = badges.join('');

    // ---- right: what matters now ----
    if (s.lastLap !== this.lastLapSeen) { this.lastLapSeen = s.lastLap; if (s.lastLap !== null) this.lastLapAt = now; }
    const rows: string[] = [];
    if (s.race) rows.push(`<div class="h-pos">P${s.race.pos}<small>/${s.race.total}</small> <span class="h-lap">${tr('GIRO')} ${s.race.lap}/${s.race.laps}</span></div>`);
    rows.push(`<div class="h-time">${fmt(s.lapTime)}</div>`);
    if (s.delta !== null) {
      const col = s.delta <= 0 ? LEVEL_COLOR.ok : s.delta < 0.5 ? LEVEL_COLOR.warn : LEVEL_COLOR.bad;
      rows.push(`<div class="h-delta" style="color:${col}">${s.delta >= 0 ? '+' : '−'}${Math.abs(s.delta).toFixed(2)}</div>`);
    }
    if (now - this.lastLapAt < 8000 && s.lastLap !== null) rows.push(`<div class="h-small">${tr('ULTIMO')} ${fmt(s.lastLap)}</div>`);
    if (s.bestLap !== null) rows.push(`<div class="h-small">${tr('MIGLIORE')} ${fmt(s.bestLap)}</div>`);
    if (s.rival) rows.push(`<div class="h-small">${tr('RIVALE')} ${fmt(s.rival.lap)}${s.rival.delta === null ? '' : ` ${s.rival.delta >= 0 ? '+' : '−'}${Math.abs(s.rival.delta).toFixed(2)}`}</div>`);
    // tyres: only when one of them is out of its window (or with the telemetry open)
    const levels = c.wheels.map((w) => tyreTempLevel(w.temp, c.p.tyreTempLo, c.p.tyreTempHi));
    if (this.showTele || levels.some((l) => l !== 'ok')) {
      const cell = (i: number) => colored(`${Math.round(c.wheels[i].temp)}°`, levels[i]);
      rows.push(`<div class="h-tyres"><div class="h-small">${tr('GOMME')} · ${tr(s.tyres).toUpperCase()}</div><div class="tyre-grid">${cell(0)}${cell(1)}${cell(2)}${cell(3)}</div></div>`);
    }
    this.right.innerHTML = rows.join('');
    // phones: a small digital speedometer instead of the dial (see index.html)
    if (this.speedEl) this.speedEl.textContent = `${Math.round(Math.abs(c.vx) * 3.6)} KM/H · ${c.gear < 0 ? 'R' : c.gear}`;

    if (!this.showTele) return;
    const t = c.tel;
    const aPkF = alphaPeakOf(c.p.tyreB, c.p.tyreC), aPkR = alphaPeakOf(c.p.tyreB * c.p.rearStiffness, c.p.tyreC);
    const kap = (k: number) => colored(k.toFixed(2).padStart(6), slipLevel(k / c.p.kappaPeak));
    this.teleText.innerHTML =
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
      `${L('STICK EXP')}${s.stickExp.toFixed(1)}`;

    // Four friction circles laid out like the car seen from above/behind.
    // Circle size = grip available on that wheel (shows load transfer);
    // the dot = force the tyre is producing. Dot on the rim = at the limit.
    const g = this.ctx;
    const W = this.canvas.width, H = this.canvas.height;
    g.clearRect(0, 0, W, H);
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
}
