import type { Car } from './physics/car';
import { DRAFT_MAX } from './slipstream';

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

  update(s: HudState): void {
    const c = s.car;
    // speed, gear and rpm live in the analog tachometer (gauges.ts)
    const draft = s.draft > 0.04 ? `SCIA ${'▮'.repeat(Math.max(1, Math.round((s.draft / DRAFT_MAX) * 5))).padEnd(5, '▯')}` : '';
    this.left.textContent = `${c.manual ? 'CAMBIO MANUALE' : ''}\n${s.onGrass ? 'ERBA' : ''}\n${draft}`;
    this.right.textContent =
      (s.race ? `POSIZIONE  ${s.race.pos} / ${s.race.total}\nGIRO N.    ${s.race.lap} / ${s.race.laps}\n` : '') +
      `GIRO       ${fmt(s.lapTime)}\n` +
      `ULTIMO     ${fmt(s.lastLap)}\n` +
      `MIGLIORE   ${fmt(s.bestLap)}\n` +
      `DELTA      ${s.delta === null ? '   --.--' : `${s.delta >= 0 ? '+' : '-'}${Math.abs(s.delta).toFixed(2).padStart(6)}`}\n` +
      `SETTORI    ${[0, 1, 2].map((i) => (s.sectors[i] !== undefined ? s.sectors[i].toFixed(1).padStart(5) : ' --.-')).join(' ')}\n` +
      `IDEALE     ${fmt(s.ideal)}\n` +
      (s.rival ? `RIVALE     ${fmt(s.rival.lap)} ${s.rival.delta === null ? '' : `${s.rival.delta >= 0 ? '+' : '−'}${Math.abs(s.rival.delta).toFixed(2)}`}\n` : '') +
      `GOMME      ${s.tyres.toUpperCase()}\n` +
      `TEMP °C    ${c.wheels.map((w) => `${Math.round(w.temp)}${w.temp < c.p.tyreTempLo - 10 ? '↓' : w.temp > c.p.tyreTempHi + 5 ? '↑' : ' '}`).join(' ')}\n` +
      `TC ${c.assists.tc ? 'ON ' : 'OFF'} ABS ${c.assists.abs ? 'ON ' : 'OFF'} STERZO ${s.steerAssist ? 'ON ' : 'OFF'}`;

    if (!this.showTele) return;
    const t = c.tel;
    this.teleText.textContent =
      `INPUT      ${s.source.toUpperCase()}\n` +
      `CAMERA     ${s.camera.toUpperCase()}\n` +
      `STERZO     ${deg(c.steerAngle)} DEG\n` +
      `ALFA ANT   ${deg(t.alphaF)} DEG\n` +
      `ALFA POST  ${deg(t.alphaR)} DEG\n` +
      `CARICO ANT ${t.FzF.toFixed(0).padStart(6)} N\n` +
      `CARICO POS ${t.FzR.toFixed(0).padStart(6)} N\n` +
      `ACC LONG   ${(c.ax / 9.81).toFixed(2).padStart(6)} G\n` +
      `ACC LAT    ${(c.ay / 9.81).toFixed(2).padStart(6)} G\n` +
      `IMBARDATA  ${deg(c.yawRate)} DEG/S\n` +
      `DERIVA     ${deg(Math.atan2(c.vy, Math.max(Math.abs(c.vx), 1)))} DEG\n` +
      `BECCHEGGIO ${deg(c.bodyPitch)} DEG\n` +
      `ROLLIO     ${deg(c.bodyRoll)} DEG\n` +
      `QUOTA      ${c.bodyY.toFixed(1).padStart(6)} M\n` +
      `SLIP RL/RR ${c.wheels[2].kappa.toFixed(2).padStart(6)} ${c.wheels[3].kappa.toFixed(2).padStart(6)}\n` +
      `TC TAGLIO  ${Math.round((1 - t.tc) * 100).toString().padStart(5)} %\n` +
      `DIFF       ${s.diff.toUpperCase()}\n` +
      `STICK EXP  ${s.stickExp.toFixed(1)}`;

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
      g.beginPath(); g.moveTo(cx, cy); g.lineTo(px, py); g.stroke();
      g.beginPath(); g.arc(px, py, w.sliding ? 5 : 3, 0, Math.PI * 2);
      if (w.sliding) g.fill(); else g.stroke();
      g.fillText(w.name, cx - 64 * (i % 2 === 0 ? 1 : -0.62), cy + 4);
    });
  }
}
