import type { Car } from './physics/car';
import { plateauRpm } from './engineSound';
import { LEVEL_COLOR, rpmLevel } from './status';
import type { Track } from './track/track';

/**
 * Vector instruments drawn on 2D canvases, white lines only:
 *  - analog tachometer (bottom right): 240° arc, ticks every 1000 rpm, dashed
 *    red zone, needle, big gear digit, speed; shift lights in manual
 *  - minimap (bottom left): track from above (north up), car as an oriented
 *    triangle, ghost as a ring, sector marks
 */
export class Gauges {
  private tach: CanvasRenderingContext2D;
  private map: CanvasRenderingContext2D;
  private mapPath: Path2D;
  private toMap: (x: number, z: number) => [number, number];
  private sectorMarks: [number, number, number, number][] = [];

  constructor(track: Track, sectorBounds: number[]) {
    const mk = (id: string, w: number, h: number) => {
      const c = document.createElement('canvas');
      c.id = id;
      c.className = 'gauge';
      const dpr = Math.min(devicePixelRatio || 1, 2);
      c.width = w * dpr;
      c.height = h * dpr;
      c.style.width = `${w}px`;
      c.style.height = `${h}px`;
      document.body.appendChild(c);
      const g = c.getContext('2d')!;
      g.scale(dpr, dpr);
      return g;
    };
    this.tach = mk('tach', 230, 230);
    this.map = mk('minimap', 200, 200);

    // minimap projection: north up, east right (game x = −east)
    const S = track.samples;
    const xs = S.map((s) => -s.x), ys = S.map((s) => -s.z);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    const size = Math.max(maxX - minX, maxY - minY);
    const k = 176 / size;
    const ox = 100 - ((minX + maxX) / 2) * k, oy = 100 - ((minY + maxY) / 2) * k;
    this.toMap = (x, z) => [-x * k + ox, -z * k + oy];
    this.mapPath = new Path2D();
    S.forEach((s, i) => {
      const [px, py] = this.toMap(s.x, s.z);
      if (i === 0) this.mapPath.moveTo(px, py);
      else this.mapPath.lineTo(px, py);
    });
    this.mapPath.closePath();
    // short ticks across the track at the start line and sector boundaries
    for (const sb of [0, ...sectorBounds]) {
      const smp = S[track.indexAtS(sb)];
      const [ax, ay] = this.toMap(smp.x + smp.nx * 14, smp.z + smp.nz * 14);
      const [bx, by] = this.toMap(smp.x - smp.nx * 14, smp.z - smp.nz * 14);
      this.sectorMarks.push([ax, ay, bx, by]);
    }
  }

  private style(g: CanvasRenderingContext2D): void {
    g.strokeStyle = '#fff';
    g.fillStyle = '#fff';
    g.lineWidth = 1.2;
    g.shadowColor = 'rgba(255,255,255,0.7)';
    g.shadowBlur = 4;
  }

  draw(car: Car, ghost: { x: number; z: number } | null, others: { x: number; z: number; color?: number }[] = []): void {
    this.drawTach(car);
    this.drawMap(car, ghost, others);
  }

  private plateauCache = new WeakMap<object, number>();
  /** rpm where the torque reaches its plateau (cached per car parameters) */
  private plateau(car: Car): number {
    let v = this.plateauCache.get(car.p);
    if (v === undefined) { v = plateauRpm(car.p); this.plateauCache.set(car.p, v); }
    return v;
  }

  private drawTach(car: Car): void {
    const g = this.tach;
    g.clearRect(0, 0, 230, 230);
    this.style(g);
    const cx = 115, cy = 120, R = 92;
    const maxRpm = Math.ceil((car.p.redlineRpm + 500) / 1000) * 1000;
    const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25; // 240° sweep, clockwise
    const ang = (rpm: number) => a0 + (a1 - a0) * Math.min(1, Math.max(0, rpm / maxRpm));

    // arc + red zone (dashed, outside)
    g.beginPath(); g.arc(cx, cy, R, a0, ang(car.p.redlineRpm)); g.stroke();
    g.save();
    g.setLineDash([4, 3]);
    g.lineWidth = 4;
    g.beginPath(); g.arc(cx, cy, R - 3, ang(car.p.redlineRpm), a1); g.stroke();
    g.restore();
    // ticks + numbers
    g.font = '11px ui-monospace, Menlo, monospace';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (let r = 0; r <= maxRpm; r += 500) {
      const a = ang(r), major = r % 1000 === 0;
      const r1 = R - (major ? 11 : 6);
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R);
      g.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      g.stroke();
      if (major) g.fillText(String(r / 1000), cx + Math.cos(a) * (R - 22), cy + Math.sin(a) * (R - 22));
    }
    // needle
    const a = ang(car.rpm);
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(cx - Math.cos(a) * 10, cy - Math.sin(a) * 10);
    g.lineTo(cx + Math.cos(a) * (R - 6), cy + Math.sin(a) * (R - 6));
    g.stroke();
    g.beginPath(); g.arc(cx, cy, 4, 0, Math.PI * 2); g.stroke();

    // gear + speed
    g.font = '40px ui-monospace, Menlo, monospace';
    // the gear in the colour of the rpm: in the torque band, a little low, or lugging / on the limiter
    g.save();
    g.fillStyle = LEVEL_COLOR[rpmLevel(car.rpm, this.plateau(car), car.p.redlineRpm)];
    g.fillText(car.gear < 0 ? 'R' : String(car.gear), cx, cy + 40);
    g.restore();
    g.font = '13px ui-monospace, Menlo, monospace';
    g.fillText(`${Math.round(Math.abs(car.vx) * 3.6)} KM/H`, cx, cy + 72);
    g.font = '10px ui-monospace, Menlo, monospace';
    g.fillText('x1000 RPM', cx, cy - 30);

    // shift lights (manual): three boxes filling up near the shift point
    if (car.manual && car.gear > 0 && car.gear < car.p.gears.length) {
      const start = car.p.shiftUpRpm - 900;
      for (let i = 0; i < 3; i++) {
        const lit = car.rpm > start + i * 350;
        const x = cx - 30 + i * 22, y = 14;
        if (lit) g.fillRect(x, y, 16, 7);
        else g.strokeRect(x, y, 16, 7);
      }
    }
  }

  private drawMap(car: Car, ghost: { x: number; z: number } | null, others: { x: number; z: number; color?: number }[]): void {
    const g = this.map;
    g.clearRect(0, 0, 200, 200);
    this.style(g);
    g.globalAlpha = 0.85;
    g.stroke(this.mapPath);
    g.globalAlpha = 1;
    for (const [ax, ay, bx, by] of this.sectorMarks) {
      g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
    }
    // other cars: small squares in the colour of their car
    for (const o of others) {
      const [ox2, oy2] = this.toMap(o.x, o.z);
      if (o.color !== undefined) {
        g.save();
        g.strokeStyle = g.fillStyle = `#${o.color.toString(16).padStart(6, '0')}`;
        g.fillRect(ox2 - 4, oy2 - 4, 8, 8);
        g.restore();
      } else g.strokeRect(ox2 - 3, oy2 - 3, 6, 6);
    }
    if (ghost) {
      const [gx, gy] = this.toMap(ghost.x, ghost.z);
      g.beginPath(); g.arc(gx, gy, 4, 0, Math.PI * 2); g.stroke();
    }
    // car: triangle pointing along the heading (screen: −sin h, −cos h)
    const [px, py] = this.toMap(car.x, car.z);
    const fx = -Math.sin(car.heading), fy = -Math.cos(car.heading);
    const lx = -fy, ly = fx;
    g.beginPath();
    g.moveTo(px + fx * 7, py + fy * 7);
    g.lineTo(px - fx * 4 + lx * 4, py - fy * 4 + ly * 4);
    g.lineTo(px - fx * 4 - lx * 4, py - fy * 4 - ly * 4);
    g.closePath();
    g.fill();
  }
}
