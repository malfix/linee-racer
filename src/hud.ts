import type { Car } from './physics/car';

export interface HudState {
  car: Car;
  source: string;
  lapTime: number | null;
  lastLap: number | null;
  bestLap: number | null;
  onGrass: boolean;
  steerAssist: boolean;
  tyres: string;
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
    const kmh = Math.round(Math.abs(c.vx) * 3.6);
    const gear = c.gear < 0 ? 'R' : String(c.gear);
    this.left.textContent =
      `VELOCITA   ${String(kmh).padStart(3)} KM/H\n` +
      `MARCIA     ${gear}\n` +
      `GIRI       ${String(Math.round(c.rpm / 10) * 10).padStart(4)}\n` +
      (s.onGrass ? `ERBA\n` : `\n`);
    this.right.textContent =
      `GIRO       ${fmt(s.lapTime)}\n` +
      `ULTIMO     ${fmt(s.lastLap)}\n` +
      `MIGLIORE   ${fmt(s.bestLap)}\n` +
      `GOMME      ${s.tyres.toUpperCase()}\n` +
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
      `DERIVA     ${deg(Math.atan2(c.vy, Math.max(Math.abs(c.vx), 1)))} DEG`;

    // friction circles: front (left) and rear (right)
    const g = this.ctx;
    const W = this.canvas.width, H = this.canvas.height;
    g.clearRect(0, 0, W, H);
    g.strokeStyle = '#fff';
    g.fillStyle = '#fff';
    g.lineWidth = 1;
    g.font = '11px monospace';
    const R = H / 2 - 16;
    const circle = (cx: number, label: string, fx: number, fy: number, fz: number) => {
      const cy = H / 2 + 6;
      g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.moveTo(cx - R, cy); g.lineTo(cx + R, cy); g.moveTo(cx, cy - R); g.lineTo(cx, cy + R); g.stroke();
      const max = c.p.mu * c.surfaceMu * fz || 1;
      // screen: up = forward force, left = left force
      const px = cx - (fy / max) * R, py = cy - (fx / max) * R;
      g.beginPath(); g.moveTo(cx, cy); g.lineTo(px, py); g.stroke();
      g.beginPath(); g.arc(px, py, 3, 0, Math.PI * 2); g.stroke();
      g.fillText(label, cx - R, 12);
    };
    circle(W * 0.25, 'ANT', 0, t.FyF, t.FzF);
    circle(W * 0.75, 'POST', t.FxR, t.FyR, t.FzR);
  }
}
