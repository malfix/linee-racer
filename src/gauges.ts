import type { Car } from './physics/car';
import { plateauRpm } from './engineSound';
import { COMPACT_QUERY, decimate, hudScale, mapMarks } from './hudLogic';
import { LEVEL_COLOR, rpmLevel } from './status';
import type { Track } from './track/track';

/** under the dial and the outline of the map, or a light thing on the road would take them away */
const BACKING = 'rgba(0,0,0,0.5)';
const TACH = 230, MAP = 200;

/** a canvas drawn in `size` logical px, shown at `size * k` CSS px */
interface Surface {
  el: HTMLCanvasElement;
  g: CanvasRenderingContext2D;
  size: number;
}

/**
 * Vector instruments drawn on 2D canvases, white lines only:
 *  - analog tachometer (bottom right): 240° arc, ticks every 1000 rpm, dashed
 *    red zone, needle, big gear digit, speed; shift lights in manual
 *  - minimap (bottom left): track from above (north up), car as an oriented
 *    triangle, ghost as a ring, sector marks, a double tick at the start line
 *
 * Both follow the HUD size factor (`hudScale`) and are redrawn sharp on
 * resize. What never changes (dial face, track outline) is drawn once into a
 * layer and blitted; nothing is drawn while the instruments are hidden.
 */
export class Gauges {
  private tach: Surface;
  private map: Surface;
  private mapPoints: [number, number][];
  private toMap: (x: number, z: number) => [number, number];
  private sectorMarks: [number, number, number, number][];
  /** pixels per logical px: HUD factor × device pixel ratio */
  private px = 1;
  private face: { layer: HTMLCanvasElement; key: string } | null = null;
  private outline: HTMLCanvasElement | null = null;
  private compact = typeof matchMedia === 'function' ? matchMedia(COMPACT_QUERY) : null;

  constructor(track: Track, sectorBounds: number[]) {
    const mk = (id: string, size: number): Surface => {
      const el = document.createElement('canvas');
      el.id = id;
      el.className = 'gauge';
      document.body.appendChild(el);
      return { el, g: el.getContext('2d')!, size };
    };
    this.tach = mk('tach', TACH);
    this.map = mk('minimap', MAP);

    // minimap projection: north up, east right (game x = −east)
    const S = track.samples;
    const xs = S.map((s) => -s.x), ys = S.map((s) => -s.z);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    const size = Math.max(maxX - minX, maxY - minY);
    const k = 176 / size;
    const ox = 100 - ((minX + maxX) / 2) * k, oy = 100 - ((minY + maxY) / 2) * k;
    this.toMap = (x, z) => [-x * k + ox, -z * k + oy];
    // thousands of samples for a 176 px drawing: half a pixel between points is plenty
    this.mapPoints = decimate(S.map((s) => this.toMap(s.x, s.z)), 0.5);
    // ticks across the track at the start line and at the sector boundaries:
    // a fixed length on screen, or they vanish on the long circuits
    this.sectorMarks = mapMarks([0, ...sectorBounds].map((sb, i) => {
      const smp = S[track.indexAtS(sb)];
      const [x, y] = this.toMap(smp.x, smp.z);
      return { x, y, nx: -smp.nx, ny: -smp.nz, start: i === 0 };
    }));

    this.resize();
    addEventListener('resize', () => this.resize());
  }

  /** size the canvases for the viewport; the backing store follows, so lines stay sharp */
  private resize(): void {
    const k = hudScale(innerHeight);
    const dpr = Math.min(devicePixelRatio || 1, 2);
    this.px = k * dpr;
    for (const s of [this.tach, this.map]) {
      s.el.width = s.el.height = Math.round(s.size * this.px);
      s.el.style.width = s.el.style.height = `${s.size * k}px`;
      s.g.setTransform(this.px, 0, 0, this.px, 0, 0);
    }
    this.face = null;
    this.outline = null;
  }

  /** an offscreen canvas with the same scale as a surface */
  private layer(size: number, paint: (g: CanvasRenderingContext2D) => void): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = c.height = Math.round(size * this.px);
    const g = c.getContext('2d')!;
    g.setTransform(this.px, 0, 0, this.px, 0, 0);
    this.style(g);
    paint(g);
    return c;
  }

  private blit(s: Surface, layer: HTMLCanvasElement): void {
    s.g.save();
    s.g.shadowBlur = 0; // the glow is already in the layer
    s.g.shadowColor = 'transparent';
    s.g.drawImage(layer, 0, 0, s.size, s.size);
    s.g.restore();
  }

  private style(g: CanvasRenderingContext2D): void {
    g.strokeStyle = '#fff';
    g.fillStyle = '#fff';
    g.lineWidth = 1.2;
    g.shadowColor = 'rgba(255,255,255,0.7)';
    g.shadowBlur = 4;
  }

  /** the instruments are not on screen: compact HUD, replay, menu */
  private get hidden(): boolean {
    const b = document.body.classList;
    return !!this.compact?.matches || b.contains('replay-mode') || b.contains('menu-mode');
  }

  draw(car: Car, ghost: { x: number; z: number } | null, others: { x: number; z: number; color?: number }[] = []): void {
    if (this.hidden) return;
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

  /** arc, red zone, ticks and numbers: they change only with the car's redline */
  private drawFace(g: CanvasRenderingContext2D, redline: number, maxRpm: number, ang: (rpm: number) => number): void {
    const cx = 115, cy = 120, R = 92;
    // the dial is dark whatever passes under it: a light grey rail does
    g.save();
    g.shadowBlur = 0;
    g.fillStyle = BACKING;
    g.beginPath(); g.arc(cx, cy, R + 4, 0, Math.PI * 2); g.fill();
    g.restore();
    g.beginPath(); g.arc(cx, cy, R, ang(0), ang(redline)); g.stroke();
    g.save();
    g.setLineDash([4, 3]);
    g.lineWidth = 4;
    g.beginPath(); g.arc(cx, cy, R - 3, ang(redline), ang(maxRpm)); g.stroke();
    g.restore();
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
    g.font = '10px ui-monospace, Menlo, monospace';
    g.fillText('x1000 RPM', cx, cy - 30);
  }

  private drawTach(car: Car): void {
    const g = this.tach.g;
    g.clearRect(0, 0, TACH, TACH);
    this.style(g);
    const cx = 115, cy = 120, R = 92;
    const maxRpm = Math.ceil((car.p.redlineRpm + 500) / 1000) * 1000;
    const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25; // 240° sweep, clockwise
    const ang = (rpm: number) => a0 + (a1 - a0) * Math.min(1, Math.max(0, rpm / maxRpm));

    const key = `${car.p.redlineRpm}`;
    if (this.face?.key !== key) {
      this.face = { key, layer: this.layer(TACH, (f) => this.drawFace(f, car.p.redlineRpm, maxRpm, ang)) };
    }
    this.blit(this.tach, this.face.layer);

    // needle
    const a = ang(car.rpm);
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(cx - Math.cos(a) * 10, cy - Math.sin(a) * 10);
    g.lineTo(cx + Math.cos(a) * (R - 6), cy + Math.sin(a) * (R - 6));
    g.stroke();
    g.beginPath(); g.arc(cx, cy, 4, 0, Math.PI * 2); g.stroke();

    // gear + speed
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = '40px ui-monospace, Menlo, monospace';
    // the gear in the colour of the rpm: in the torque band, a little low, or lugging / on the limiter
    g.save();
    g.fillStyle = LEVEL_COLOR[rpmLevel(car.rpm, this.plateau(car), car.p.redlineRpm)];
    g.fillText(car.gear < 0 ? 'R' : String(car.gear), cx, cy + 38);
    g.restore();
    // the speed is read at a glance: as large as the opening of the arc allows
    g.font = '18px ui-monospace, Menlo, monospace';
    g.fillText(`${Math.round(Math.abs(car.vx) * 3.6)} KM/H`, cx, cy + 74);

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
    const g = this.map.g;
    g.clearRect(0, 0, MAP, MAP);
    this.style(g);
    this.outline ??= this.layer(MAP, (o) => {
      o.beginPath();
      this.mapPoints.forEach(([x, y], i) => (i === 0 ? o.moveTo(x, y) : o.lineTo(x, y)));
      o.closePath();
      // a dark edge: the outline crosses the light grey of the rails
      o.save();
      o.shadowBlur = 0;
      o.strokeStyle = BACKING;
      o.lineWidth = 6;
      o.lineJoin = 'round';
      o.stroke();
      o.restore();
      o.globalAlpha = 0.85;
      o.stroke();
      o.globalAlpha = 1;
      o.lineWidth = 1.6;
      for (const [ax, ay, bx, by] of this.sectorMarks) {
        o.beginPath(); o.moveTo(ax, ay); o.lineTo(bx, by); o.stroke();
      }
    });
    this.blit(this.map, this.outline);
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
