import { Track, type TrackData } from '../track/track';
import { trackStats } from '../trackStats';
import { CARS } from '../cars';
import { lastCarId } from '../setup';
import { deleteCustomTrack, loadCustomTracks, newCustomKey, saveCustomTrack, type CustomTrack } from '../customTracks';

type Pt = { x: number; z: number; y?: number; w?: number };

/**
 * Track editor (mouse + keyboard), top view, north up.
 *  click empty: add a point (inserted into the nearest stretch) · drag a point: move
 *  right click: delete · drag empty: pan · wheel: zoom
 *  selected point: Q/E elevation ±1 m (Shift ±5), [ ] width ±0.5 m, Del delete
 */
export function showEditor(root: HTMLElement, back: () => void, initial?: CustomTrack): void {
  let cur: CustomTrack = initial ?? blank();
  let pts: Pt[] = cur.data.points.map((p) => ({ ...p }));
  let selected = -1;
  let dirty = false;

  root.innerHTML = `
    <div class="editor">
      <canvas id="ed-canvas"></canvas>
      <div class="ed-panel">
        <div class="heading">EDITOR PISTE</div>
        <label>PISTA <select id="ed-list"></select></label>
        <label>NOME <input id="ed-name" maxlength="24" /></label>
        <label>LARGHEZZA BASE (M) <input id="ed-width" type="number" min="6" max="20" step="0.5" /></label>
        <label class="row-check"><input id="ed-walls" type="checkbox" /> MURI (CITTADINO) INVECE DELL'ERBA</label>
        <div class="ed-point" id="ed-point"></div>
        <table class="specs" id="ed-stats"></table>
        <div class="ed-warn" id="ed-warn"></div>
        <div class="ed-buttons">
          <span class="btn" data-b="oval">OVALE</span>
          <span class="btn" data-b="save">SALVA</span>
          <span class="btn" data-b="test">PROVA</span>
          <span class="btn" data-b="delete">ELIMINA</span>
          <span class="btn" data-b="menu">MENU</span>
        </div>
        <div class="ed-help">CLIC: AGGIUNGI PUNTO · TRASCINA: SPOSTA · CLIC DESTRO: TOGLI<br/>
          TRASCINA IL VUOTO: SCORRI · ROTELLA: ZOOM<br/>
          PUNTO SELEZIONATO: Q/E QUOTA (SHIFT ×5) · [ ] LARGHEZZA · CANC TOGLI</div>
      </div>
    </div>`;
  const $ = <T extends HTMLElement>(id: string) => root.querySelector<T>(`#${id}`)!;
  const canvas = $<HTMLCanvasElement>('ed-canvas');
  const g = canvas.getContext('2d')!;

  // ---- view: north up, east right (game x = −east) ----
  let k = 0.8, ox = 0, oz = 0; // px per metre, centre in metres
  const toScreen = (x: number, z: number): [number, number] => [canvas.clientWidth / 2 + (-x - ox) * k, canvas.clientHeight / 2 + (-z - oz) * k];
  const toWorld = (sx: number, sy: number): [number, number] => [-((sx - canvas.clientWidth / 2) / k + ox), -((sy - canvas.clientHeight / 2) / k + oz)];
  const fit = () => {
    if (pts.length < 2) { k = 0.8; ox = 0; oz = 0; return; }
    const xs = pts.map((p) => -p.x), zs = pts.map((p) => -p.z);
    ox = (Math.min(...xs) + Math.max(...xs)) / 2;
    oz = (Math.min(...zs) + Math.max(...zs)) / 2;
    const span = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs), 100);
    k = Math.min(canvas.clientWidth, canvas.clientHeight) / (span * 1.3);
  };

  let track: Track | null = null;
  let warnings: string[] = [];

  function data(): TrackData {
    return {
      name: $<HTMLInputElement>('ed-name').value.trim() || 'Pista senza nome',
      width: Number($<HTMLInputElement>('ed-width').value) || 11,
      walls: $<HTMLInputElement>('ed-walls').checked,
      scenery: 'anello',
      points: pts.map((p) => ({ ...p })),
    };
  }

  function rebuild(check: boolean): void {
    track = null;
    warnings = [];
    if (pts.length >= 4) {
      try {
        track = new Track(data());
      } catch {
        warnings.push('tracciato non valido');
      }
    } else {
      warnings.push(`servono almeno 4 punti (${pts.length})`);
    }
    if (track && check) {
      if (selfIntersects(track)) warnings.push('il tracciato si incrocia: le piste si sovrapporrebbero');
      const st = trackStats(track);
      if (st.tightestRadius < 10) warnings.push(`curva molto stretta (raggio ${st.tightestRadius.toFixed(0)} m): un tornante va oltre lo sterzo`);
      if (st.length < 400) warnings.push('pista molto corta');
    }
    renderPanel();
    draw();
  }

  function renderPanel(): void {
    const stats = $('ed-stats');
    if (track) {
      const s = trackStats(track);
      stats.innerHTML = `
        <tr><td>LUNGHEZZA</td><td>${(s.length / 1000).toFixed(2)} KM</td></tr>
        <tr><td>DISLIVELLO</td><td>${s.climb.toFixed(0)} M${s.climb > 1 ? ` · +${s.maxGradeUp.toFixed(0)}% / −${s.maxGradeDown.toFixed(0)}%` : ''}</td></tr>
        <tr><td>CURVE</td><td>${s.corners}</td></tr>
        <tr><td>RAGGIO MIN</td><td>${s.tightestRadius.toFixed(0)} M</td></tr>
        <tr><td>RETTILINEO</td><td>${s.longestStraight.toFixed(0)} M</td></tr>`;
    } else stats.innerHTML = '';
    $('ed-warn').innerHTML = warnings.map((w) => `⚠ ${w}`).join('<br/>');
    const p = pts[selected];
    $('ed-point').innerHTML = p
      ? `PUNTO ${selected + 1}${selected === 0 ? ' (PARTENZA)' : ''}
         <label>QUOTA (M) <input id="ed-py" type="number" step="0.5" value="${p.y ?? 0}" /></label>
         <label>LARGHEZZA (M) <input id="ed-pw" type="number" step="0.5" min="6" max="20" value="${p.w ?? ''}" placeholder="base" /></label>`
      : 'NESSUN PUNTO SELEZIONATO';
    if (p) {
      $<HTMLInputElement>('ed-py').onchange = (e) => { p.y = Number((e.target as HTMLInputElement).value) || 0; dirty = true; rebuild(true); };
      $<HTMLInputElement>('ed-pw').onchange = (e) => {
        const v = Number((e.target as HTMLInputElement).value);
        if (v > 0) p.w = Math.max(6, Math.min(20, v)); else delete p.w;
        dirty = true;
        rebuild(true);
      };
    }
  }

  function draw(): void {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const W = canvas.clientWidth, H = canvas.clientHeight;
    if (canvas.width !== W * dpr || canvas.height !== H * dpr) { canvas.width = W * dpr; canvas.height = H * dpr; }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    g.strokeStyle = '#fff';
    g.fillStyle = '#fff';
    g.lineWidth = 1;
    g.font = '11px ui-monospace, Menlo, monospace';

    // 50 m grid (faint) + scale bar
    g.globalAlpha = 0.12;
    const step = k * 50 > 12 ? 50 : 250;
    const [wx0, wz0] = toWorld(0, 0), [wx1, wz1] = toWorld(W, H);
    for (let x = Math.floor(Math.min(wx0, wx1) / step) * step; x <= Math.max(wx0, wx1); x += step) {
      const [sx] = toScreen(x, 0);
      g.beginPath(); g.moveTo(sx, 0); g.lineTo(sx, H); g.stroke();
    }
    for (let z = Math.floor(Math.min(wz0, wz1) / step) * step; z <= Math.max(wz0, wz1); z += step) {
      const [, sy] = toScreen(0, z);
      g.beginPath(); g.moveTo(0, sy); g.lineTo(W, sy); g.stroke();
    }
    g.globalAlpha = 1;
    g.beginPath(); g.moveTo(20, H - 20); g.lineTo(20 + 100 * k, H - 20); g.stroke();
    g.fillText('100 M', 20, H - 28);

    // the track as it will be built: both edges + dashed centerline
    if (track) {
      const S = track.samples;
      for (const side of [1, -1]) {
        g.beginPath();
        S.forEach((s, i) => {
          const [sx, sy] = toScreen(s.x + s.nx * s.hw * side, s.z + s.nz * s.hw * side);
          if (i === 0) g.moveTo(sx, sy); else g.lineTo(sx, sy);
        });
        g.closePath();
        g.stroke();
      }
      g.setLineDash([4, 6]);
      g.beginPath();
      S.forEach((s, i) => { const [sx, sy] = toScreen(s.x, s.z); if (i === 0) g.moveTo(sx, sy); else g.lineTo(sx, sy); });
      g.closePath();
      g.stroke();
      g.setLineDash([]);
    } else if (pts.length > 1) {
      g.setLineDash([3, 4]);
      g.beginPath();
      pts.forEach((p, i) => { const [sx, sy] = toScreen(p.x, p.z); if (i === 0) g.moveTo(sx, sy); else g.lineTo(sx, sy); });
      g.stroke();
      g.setLineDash([]);
    }

    // control points (start = square) with elevation labels
    pts.forEach((p, i) => {
      const [sx, sy] = toScreen(p.x, p.z);
      const r = i === selected ? 7 : 4.5;
      g.beginPath();
      if (i === 0) g.rect(sx - r, sy - r, 2 * r, 2 * r); else g.arc(sx, sy, r, 0, Math.PI * 2);
      if (i === selected) g.fill(); else g.stroke();
      if (p.y) g.fillText(`${p.y > 0 ? '+' : ''}${p.y} M`, sx + 9, sy - 8);
    });
    // direction arrow after the start point
    if (track) {
      const s = track.samples[Math.min(track.samples.length - 1, 15)];
      const [sx, sy] = toScreen(s.x, s.z);
      const ang = Math.atan2(-s.tz, -s.tx);
      g.beginPath();
      g.moveTo(sx + Math.cos(ang) * 10, sy + Math.sin(ang) * 10);
      g.lineTo(sx + Math.cos(ang + 2.5) * 8, sy + Math.sin(ang + 2.5) * 8);
      g.moveTo(sx + Math.cos(ang) * 10, sy + Math.sin(ang) * 10);
      g.lineTo(sx + Math.cos(ang - 2.5) * 8, sy + Math.sin(ang - 2.5) * 8);
      g.stroke();
    }
  }

  // ---- mouse ----
  const nearest = (sx: number, sy: number, maxPx = 12): number => {
    let best = -1, bd = maxPx * maxPx;
    pts.forEach((p, i) => {
      const [px, py] = toScreen(p.x, p.z);
      const d = (px - sx) ** 2 + (py - sy) ** 2;
      if (d < bd) { bd = d; best = i; }
    });
    return best;
  };
  let drag: { kind: 'point'; i: number } | { kind: 'pan'; sx: number; sy: number; ox: number; oz: number; moved: boolean } | null = null;
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('mousedown', (e) => {
    const r = canvas.getBoundingClientRect();
    const sx = e.clientX - r.left, sy = e.clientY - r.top;
    const i = nearest(sx, sy);
    if (e.button === 2) {
      if (i >= 0) { pts.splice(i, 1); selected = -1; dirty = true; rebuild(true); }
      return;
    }
    if (i >= 0) { selected = i; drag = { kind: 'point', i }; renderPanel(); draw(); }
    else drag = { kind: 'pan', sx, sy, ox, oz, moved: false };
  });
  addEventListener('mousemove', (e) => {
    if (!drag || !root.contains(canvas)) return;
    const r = canvas.getBoundingClientRect();
    const sx = e.clientX - r.left, sy = e.clientY - r.top;
    if (drag.kind === 'point') {
      const [x, z] = toWorld(sx, sy);
      pts[drag.i].x = Math.round(x);
      pts[drag.i].z = Math.round(z);
      dirty = true;
      rebuild(false);
    } else {
      if (Math.hypot(sx - drag.sx, sy - drag.sy) > 4) drag.moved = true;
      ox = drag.ox - (sx - drag.sx) / k;
      oz = drag.oz - (sy - drag.sy) / k;
      draw();
    }
  });
  addEventListener('mouseup', (e) => {
    if (!drag || !root.contains(canvas)) return;
    if (drag.kind === 'pan' && !drag.moved) {
      const r = canvas.getBoundingClientRect();
      const [x, z] = toWorld(e.clientX - r.left, e.clientY - r.top);
      selected = insertPoint({ x: Math.round(x), z: Math.round(z) });
      dirty = true;
    }
    drag = null;
    rebuild(true);
  });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const r = canvas.getBoundingClientRect();
    const sx = e.clientX - r.left, sy = e.clientY - r.top;
    const [wx, wz] = toWorld(sx, sy);
    k = Math.max(0.05, Math.min(8, k * (e.deltaY < 0 ? 1.15 : 1 / 1.15)));
    // keep the point under the cursor still: x = −((sx − W/2)/k + ox) must stay wx
    const [nx, nz] = toWorld(sx, sy);
    ox += nx - wx;
    oz += nz - wz;
    draw();
  }, { passive: false });

  /** insert into the stretch of polyline nearest to the new point */
  function insertPoint(p: Pt): number {
    if (pts.length < 3) { pts.push(p); return pts.length - 1; }
    let best = pts.length, bd = Infinity;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      const d = segDist(p.x, p.z, a.x, a.z, b.x, b.z);
      if (d < bd) { bd = d; best = i + 1; }
    }
    pts.splice(best, 0, p);
    return best;
  }

  // ---- keyboard ----
  const onKey = (e: KeyboardEvent) => {
    if (!root.contains(canvas)) { removeEventListener('keydown', onKey); return; }
    if ((e.target as HTMLElement).tagName === 'INPUT') return;
    const p = pts[selected];
    const big = e.shiftKey ? 5 : 1;
    if (e.code === 'Escape') { back(); return; }
    if (!p) return;
    if (e.code === 'KeyE') p.y = (p.y ?? 0) + big;
    else if (e.code === 'KeyQ') p.y = (p.y ?? 0) - big;
    else if (e.code === 'BracketRight') p.w = Math.min(20, (p.w ?? Number($<HTMLInputElement>('ed-width').value)) + 0.5);
    else if (e.code === 'BracketLeft') p.w = Math.max(6, (p.w ?? Number($<HTMLInputElement>('ed-width').value)) - 0.5);
    else if (e.code === 'Delete' || e.code === 'Backspace') { pts.splice(selected, 1); selected = -1; }
    else return;
    e.preventDefault();
    dirty = true;
    rebuild(true);
  };
  addEventListener('keydown', onKey);

  // ---- panel: list, fields, buttons ----
  function loadInto(t: CustomTrack): void {
    cur = t;
    pts = t.data.points.map((p) => ({ ...p }));
    selected = -1;
    dirty = false;
    $<HTMLInputElement>('ed-name').value = t.data.name;
    $<HTMLInputElement>('ed-width').value = String(t.data.width);
    $<HTMLInputElement>('ed-walls').checked = !!t.data.walls;
    fillList();
    fit();
    rebuild(true);
  }
  function fillList(): void {
    const list = loadCustomTracks();
    const sel = $<HTMLSelectElement>('ed-list');
    sel.innerHTML = `<option value="">+ NUOVA PISTA</option>` +
      list.map((t) => `<option value="${t.key}" ${t.key === cur.key ? 'selected' : ''}>${t.data.name.toUpperCase()}</option>`).join('');
    if (!list.some((t) => t.key === cur.key)) sel.value = '';
  }
  $<HTMLSelectElement>('ed-list').onchange = (e) => {
    const key = (e.target as HTMLSelectElement).value;
    const t = loadCustomTracks().find((x) => x.key === key);
    loadInto(t ?? blank());
  };
  for (const id of ['ed-name', 'ed-width', 'ed-walls']) $(id).addEventListener('change', () => { dirty = true; rebuild(true); });

  const msg = (m: string) => {
    const w = $('ed-warn');
    w.innerHTML = `${m.toUpperCase()}${warnings.length ? '<br/>' + warnings.map((x) => `⚠ ${x}`).join('<br/>') : ''}`;
  };
  const save = (): boolean => {
    rebuild(true);
    if (!track) { msg('impossibile salvare: ' + warnings.join(', ')); return false; }
    cur = { ...cur, data: data() };
    saveCustomTrack(cur);
    dirty = false;
    fillList();
    msg('salvata');
    return true;
  };
  root.querySelectorAll<HTMLElement>('[data-b]').forEach((b) =>
    b.addEventListener('click', () => {
      const a = b.dataset.b;
      if (a === 'oval') { pts = oval(); selected = -1; dirty = true; fit(); rebuild(true); }
      if (a === 'save') save();
      if (a === 'test' && save()) {
        const q = new URLSearchParams({ pista: cur.key, auto: lastCarId() ?? CARS[0].id });
        if (new URLSearchParams(location.search).has('nopad')) q.set('nopad', '');
        location.search = q.toString();
      }
      if (a === 'delete') { deleteCustomTrack(cur.key); loadInto(blank()); msg('eliminata'); }
      if (a === 'menu') {
        if (dirty && pts.length >= 4 && !confirm('Uscire senza salvare le modifiche?')) return;
        back();
      }
    }),
  );

  new ResizeObserver(() => draw()).observe(canvas);
  loadInto(cur);
}

function blank(): CustomTrack {
  return { key: newCustomKey(), origin: 'editor', updated: '', data: { name: 'Nuova pista', width: 11, walls: false, scenery: 'anello', points: [] } };
}

/** starter shape: an oval with a kink, ~1.3 km */
function oval(): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    out.push({ x: Math.round(Math.sin(a) * 260), z: Math.round(Math.cos(a) * 150 + (i === 3 ? 60 : 0)) });
  }
  return out;
}

function segDist(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax, dz = bz - az;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}

/** true if the centerline crosses itself (checked on a coarse polyline) */
export function selfIntersects(track: Track): boolean {
  const S = track.samples;
  const step = 3;
  const P = S.filter((_, i) => i % step === 0);
  const n = P.length;
  const cross = (a: { x: number; z: number }, b: { x: number; z: number }, c: { x: number; z: number }, d: { x: number; z: number }) => {
    const o = (p: typeof a, q: typeof a, r: typeof a) => Math.sign((q.x - p.x) * (r.z - p.z) - (q.z - p.z) * (r.x - p.x));
    return o(a, b, c) !== o(a, b, d) && o(c, d, a) !== o(c, d, b);
  };
  for (let i = 0; i < n; i++) {
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue; // closing segment touches the first
      if (cross(P[i], P[(i + 1) % n], P[j], P[(j + 1) % n])) return true;
    }
  }
  return false;
}
