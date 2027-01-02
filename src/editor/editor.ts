import { Track, type TrackData } from '../track/track';
import { trackStats } from '../trackStats';
import { GARAGE } from '../garage';
import { carStart } from '../menu/lastChoice';
import { t } from '../i18n';
import { keepStyle } from '../style';
import {
  MAX_WIDTH, MIN_WIDTH, NAME_MAX, cleanName, clearTrackTimes, deleteCustomTrack, escapeHtml, loadCustomTracks, newCustomKey,
  saveCustomTrack, type CustomTrack,
} from '../customTracks';
import { History, dataSignature, insertIndex, layoutSignature, validateTrack, zoomFactor, type EdPoint } from './model';
import { ask, blurAfterPointer, dialogOpen, watchPad } from './ui';

export { selfIntersects } from './model';

type Pt = EdPoint;
/** everything undo brings back */
interface Snap { points: Pt[]; name: string; width: string; walls: boolean; selected: number; view?: { k: number; ox: number; oz: number } }

const FORM_TAGS = new Set(['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON']);
const clampWidth = (w: number) => Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, w));

/**
 * Track editor (mouse + keyboard), top view, north up.
 *  click empty: new point after the last one · click on the road: insert there
 *  drag a point: move · right click: delete · drag empty: pan · wheel: zoom
 *  selected point: Q/E elevation ±1 m (Shift ±5), [ ] width ±0.5 m, Del delete
 *  Ctrl/Cmd+Z undo · Ctrl/Cmd+Shift+Z or Ctrl+Y redo · Esc (or gamepad B) leave
 */
export function showEditor(root: HTMLElement, back: () => void, initial?: CustomTrack): void {
  let cur: CustomTrack = initial ?? blank();
  let pts: Pt[] = cur.data.points.map((p) => ({ ...p }));
  let selected = -1;
  /** signatures of the stored copy; null = this track is not in storage (new, or just imported) */
  let savedSig: string | null = null;
  let savedLayout: string | null = null;
  const history = new History<Snap>();
  let status = '';

  root.innerHTML = `
    <div class="editor">
      <canvas id="ed-canvas"></canvas>
      <div class="ed-panel">
        <div class="heading">EDITOR PISTE</div>
        <label>PISTA <select id="ed-list"></select></label>
        <label>NOME <input id="ed-name" maxlength="${NAME_MAX}" translate="no" /></label>
        <label>LARGHEZZA BASE (M) <input id="ed-width" type="number" min="${MIN_WIDTH}" max="${MAX_WIDTH}" step="0.5" /></label>
        <label class="row-check"><input id="ed-walls" type="checkbox" /> MURI (CITTADINO) INVECE DELL'ERBA</label>
        <div class="ed-point">
          <div id="ed-point-title"></div>
          <div class="ed-point-fields" id="ed-point-fields"></div>
        </div>
        <table class="specs" id="ed-stats"></table>
        <div class="ed-warn" id="ed-warn" role="status"></div>
        <div class="ed-buttons">
          <button type="button" class="btn" data-b="undo">↶ ANNULLA</button>
          <button type="button" class="btn" data-b="redo">↷ RIPETI</button>
          <button type="button" class="btn" data-b="oval">OVALE</button>
          <button type="button" class="btn" data-b="save">SALVA</button>
          <button type="button" class="btn" data-b="test">PROVA</button>
          <button type="button" class="btn" data-b="delete">ELIMINA</button>
          <button type="button" class="btn" data-b="menu">MENU</button>
        </div>
        <div class="ed-help">CLIC: NUOVO PUNTO IN CODA · CLIC SULLA LINEA: INSERISCI<br/>
          TRASCINA: SPOSTA · CLIC DESTRO: TOGLI<br/>
          TRASCINA IL VUOTO: SCORRI · ROTELLA: ZOOM<br/>
          PUNTO SELEZIONATO: Q/E QUOTA (SHIFT ×5) · [ ] LARGHEZZA · CANC TOGLI<br/>
          CTRL+Z: ANNULLA · CTRL+Y: RIPETI · ESC: MENU</div>
      </div>
    </div>`;
  const $ = <T extends HTMLElement>(id: string) => root.querySelector<T>(`#${id}`)!;
  const host = root.querySelector<HTMLElement>('.editor')!;
  const canvas = $<HTMLCanvasElement>('ed-canvas');
  const g = canvas.getContext('2d')!;
  const nameEl = $<HTMLInputElement>('ed-name'), widthEl = $<HTMLInputElement>('ed-width'), wallsEl = $<HTMLInputElement>('ed-walls');
  const alive = () => root.contains(canvas);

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
  let errors: string[] = [];
  let warnings: string[] = [];
  let marks: number[] = [];

  function data(): TrackData {
    return {
      name: cleanName(nameEl.value, t('Pista senza nome')),
      width: Number(widthEl.value) || 11,
      walls: wallsEl.checked,
      scenery: 'anello',
      points: pts.map((p) => ({ ...p })),
    };
  }

  // ---- undo history: `committed` is the state after the last change ----
  const snapshot = (): Snap => ({ points: pts.map((p) => ({ ...p })), name: nameEl.value, width: widthEl.value, walls: wallsEl.checked, selected });
  let committed: Snap = snapshot();
  /** call after every change: the state before it becomes an undo step (changes with the same tag are one step) */
  function commit(tag: string | null = null, viewBefore?: Snap['view']): void {
    history.record(viewBefore ? { ...committed, view: viewBefore } : committed, tag);
    committed = snapshot();
    status = '';
  }
  function restore(s: Snap): void {
    pts = s.points.map((p) => ({ ...p }));
    nameEl.value = s.name;
    widthEl.value = s.width;
    wallsEl.checked = s.walls;
    selected = s.selected < pts.length ? s.selected : -1;
    committed = snapshot();
    status = '';
    // a change that re-framed the view (OVALE) gives the old view back; otherwise the view stays,
    // unless what came back is out of sight
    const W = canvas.clientWidth, H = canvas.clientHeight;
    if (s.view) ({ k, ox, oz } = s.view);
    else if (pts.some((p) => { const [sx, sy] = toScreen(p.x, p.z); return sx < 0 || sy < 0 || sx > W || sy > H; })) fit();
    rebuild(true);
  }
  const undo = () => { const s = history.undo(committed); if (s) restore(s); };
  const redo = () => { const s = history.redo(committed); if (s) restore(s); };

  /** the drawing differs from what is stored (a track never stored counts once it has a road) */
  const unsaved = (): boolean => (savedSig === null ? pts.length >= 4 : dataSignature(data()) !== savedSig);

  function rebuild(check: boolean): void {
    track = null;
    const d = data();
    if (pts.length >= 4) {
      try {
        const built = new Track(d);
        if (built.samples.length > 0) track = built;
      } catch { /* reported by the validation */ }
    }
    if (check) {
      ({ errors, warnings, marks } = validateTrack(d, track));
    } else {
      // while dragging: only what is cheap; the full checks run on mouse-up
      errors = track ? [] : validateTrack(d, null).errors;
      warnings = [];
      marks = [];
    }
    renderPanel();
    draw();
  }

  let panelFor = -2;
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
    $('ed-warn').innerHTML = [status.toUpperCase(), ...[...errors, ...warnings].map((w) => `⚠ ${w}`)]
      .filter(Boolean).map((line) => `<div>${escapeHtml(line)}</div>`).join('');
    renderPoint();
    root.querySelector<HTMLButtonElement>('[data-b="undo"]')!.disabled = !history.canUndo;
    root.querySelector<HTMLButtonElement>('[data-b="redo"]')!.disabled = !history.canRedo;
    root.querySelector<HTMLButtonElement>('[data-b="delete"]')!.disabled = savedSig === null;
  }

  /**
   * The fields of the selected point are built once per selection and then only
   * updated: rebuilding them on every change destroyed the field being typed in
   * (Tab lost the focus, and the next Backspace deleted the point).
   */
  function renderPoint(): void {
    const p = pts[selected];
    $('ed-point-title').textContent = p ? `PUNTO ${selected + 1}${selected === 0 ? ' (PARTENZA)' : ''}` : 'NESSUN PUNTO SELEZIONATO';
    const fields = $('ed-point-fields');
    const want = p ? selected : -1;
    if (want !== panelFor) {
      panelFor = want;
      fields.innerHTML = p
        ? `<label>QUOTA (M) <input id="ed-py" type="number" step="0.5" /></label>
           <label>LARGHEZZA (M) <input id="ed-pw" type="number" step="0.5" min="${MIN_WIDTH}" max="${MAX_WIDTH}" placeholder="base" /></label>`
        : '';
      if (p) {
        $<HTMLInputElement>('ed-py').onchange = (e) => {
          const q = pts[selected];
          if (!q) return;
          const v = Number((e.target as HTMLInputElement).value) || 0;
          if (v) q.y = v; else delete q.y;
          commit();
          rebuild(true);
        };
        $<HTMLInputElement>('ed-pw').onchange = (e) => {
          const q = pts[selected];
          if (!q) return;
          const v = Number((e.target as HTMLInputElement).value);
          if (v > 0) q.w = clampWidth(v); else delete q.w;
          commit();
          rebuild(true);
        };
      }
    }
    if (!p) return;
    const py = $<HTMLInputElement>('ed-py'), pw = $<HTMLInputElement>('ed-pw');
    if (document.activeElement !== py) py.value = String(p.y ?? 0);
    if (document.activeElement !== pw || (p.w !== undefined && Number(pw.value) !== p.w)) pw.value = p.w === undefined ? '' : String(p.w);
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
    const step = k * 50 > 12 ? 50 : k * 250 > 12 ? 250 : 1000;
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
      // stretches that lie on top of another one: hatched across the road
      if (marks.length) {
        g.beginPath();
        for (const i of marks) {
          const s = S[i];
          if (!s) continue;
          const [ax, ay] = toScreen(s.x + s.nx * s.hw, s.z + s.nz * s.hw);
          const [bx, by] = toScreen(s.x - s.nx * s.hw, s.z - s.nz * s.hw);
          g.moveTo(ax, ay); g.lineTo(bx, by);
        }
        g.stroke();
      }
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
  let dragSeq = 0;
  let drag: { kind: 'point'; i: number; tag: string; moved: boolean } | { kind: 'pan'; sx: number; sy: number; ox: number; oz: number; moved: boolean } | null = null;
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('mousedown', (e) => {
    if (dialogOpen(host)) return;
    history.seal(); // key presses after a click are a new undo step
    // a field being typed in keeps its value: leave it first (its change is then stored)
    if (FORM_TAGS.has((document.activeElement as HTMLElement | null)?.tagName ?? '')) (document.activeElement as HTMLElement).blur();
    const r = canvas.getBoundingClientRect();
    const sx = e.clientX - r.left, sy = e.clientY - r.top;
    const i = nearest(sx, sy);
    if (e.button === 2) {
      if (i >= 0) { pts.splice(i, 1); selected = -1; commit(); rebuild(true); }
      return;
    }
    if (e.button !== 0) return;
    if (i >= 0) { selected = i; drag = { kind: 'point', i, tag: `drag:${++dragSeq}`, moved: false }; renderPanel(); draw(); }
    else drag = { kind: 'pan', sx, sy, ox, oz, moved: false };
  });
  const onMove = (e: MouseEvent) => {
    if (!drag || !alive()) return;
    const r = canvas.getBoundingClientRect();
    const sx = e.clientX - r.left, sy = e.clientY - r.top;
    if (drag.kind === 'point') {
      const [x, z] = toWorld(sx, sy);
      const p = pts[drag.i];
      if (!p || (p.x === Math.round(x) && p.z === Math.round(z))) return;
      p.x = Math.round(x);
      p.z = Math.round(z);
      drag.moved = true;
      commit(drag.tag);
      rebuild(false);
    } else {
      if (Math.hypot(sx - drag.sx, sy - drag.sy) > 4) drag.moved = true;
      ox = drag.ox - (sx - drag.sx) / k;
      oz = drag.oz - (sy - drag.sy) / k;
      draw();
    }
  };
  const onUp = (e: MouseEvent) => {
    if (!drag || !alive()) return;
    if (drag.kind === 'pan' && !drag.moved) {
      const r = canvas.getBoundingClientRect();
      const [x, z] = toWorld(e.clientX - r.left, e.clientY - r.top);
      const p = { x: Math.round(x), z: Math.round(z) };
      // on the road (10 px, or the drawn half width when larger): into that stretch; elsewhere: after the last point
      const at = insertIndex(pts, track, p, 10 / k);
      pts.splice(at, 0, p);
      selected = at;
      commit();
    }
    const changed = drag.kind !== 'pan' || !drag.moved;
    drag = null;
    if (changed) rebuild(true);
  };
  addEventListener('mousemove', onMove);
  addEventListener('mouseup', onUp);
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const r = canvas.getBoundingClientRect();
    const sx = e.clientX - r.left, sy = e.clientY - r.top;
    const [wx, wz] = toWorld(sx, sy);
    k = Math.max(0.05, Math.min(8, k * zoomFactor(e.deltaY, e.deltaMode, e.ctrlKey)));
    // keep the point under the cursor still: x = −((sx − W/2)/k + ox) must stay wx
    const [nx, nz] = toWorld(sx, sy);
    ox += nx - wx;
    oz += nz - wz;
    draw();
  }, { passive: false });

  // ---- leaving ----
  const onUnload = (e: BeforeUnloadEvent) => {
    if (!alive() || !unsaved()) return;
    e.preventDefault();
    e.returnValue = '';
  };
  function cleanup(): void {
    removeEventListener('keydown', onKey);
    removeEventListener('mousemove', onMove);
    removeEventListener('mouseup', onUp);
    removeEventListener('beforeunload', onUnload);
  }
  const leave = () => { cleanup(); back(); };
  /** run `go` at once when nothing would be lost, otherwise ask first */
  function guard(go: () => void, stay: () => void = () => {}): void {
    if (!unsaved()) { go(); return; }
    ask(host, 'MODIFICHE NON SALVATE', nameEl.value.trim() || null, [
      { label: 'SALVA', run: () => { if (save()) go(); else stay(); } },
      { label: 'NON SALVARE', run: go },
      { label: 'RESTA QUI', run: stay },
    ]);
  }

  // ---- keyboard ----
  const onKey = (e: KeyboardEvent) => {
    if (!alive()) { cleanup(); return; }
    const target = e.target as HTMLElement | null;
    const inField = FORM_TAGS.has(target?.tagName ?? '');
    if (e.code === 'Escape') {
      // in a field Esc only leaves the field; on the page it is "back", as on every other screen
      if (inField) target!.blur(); else guard(leave);
      return;
    }
    if (inField) return; // typing: the browser's own keys (and its own undo) apply
    if ((e.ctrlKey || e.metaKey) && !e.altKey) {
      const redoKey = (e.code === 'KeyZ' && e.shiftKey) || e.code === 'KeyY';
      if (e.code === 'KeyZ' || e.code === 'KeyY') { e.preventDefault(); if (redoKey) redo(); else undo(); }
      return;
    }
    const p = pts[selected];
    const big = e.shiftKey ? 5 : 1;
    if (!p) return;
    let tag: string | null = null;
    if (e.code === 'KeyE' || e.code === 'KeyQ') {
      const y = (p.y ?? 0) + (e.code === 'KeyE' ? big : -big);
      if (y) p.y = y; else delete p.y;
      tag = `y:${selected}`;
    } else if (e.code === 'BracketRight' || e.code === 'BracketLeft') {
      const base = p.w ?? clampWidth(Number(widthEl.value) || 11);
      p.w = clampWidth(base + (e.code === 'BracketRight' ? 0.5 : -0.5));
      tag = `w:${selected}`;
    } else if (e.code === 'Delete' || e.code === 'Backspace') { pts.splice(selected, 1); selected = -1; }
    else return;
    e.preventDefault();
    commit(tag);
    rebuild(true);
  };
  addEventListener('keydown', onKey);
  addEventListener('beforeunload', onUnload);

  // ---- panel: list, fields, buttons ----
  function loadInto(tr: CustomTrack): void {
    cur = tr;
    pts = tr.data.points.map((p) => ({ ...p }));
    selected = -1;
    nameEl.value = tr.data.name;
    widthEl.value = String(tr.data.width);
    wallsEl.checked = !!tr.data.walls;
    const stored = loadCustomTracks().find((x) => x.key === tr.key);
    savedSig = stored ? dataSignature(stored.data) : null;
    savedLayout = stored ? layoutSignature(stored.data) : null;
    history.clear();
    committed = snapshot();
    status = '';
    fillList();
    fit();
    rebuild(true);
  }
  function fillList(): void {
    const list = loadCustomTracks();
    const sel = $<HTMLSelectElement>('ed-list');
    // names are the player's own words: shown as typed, never as markup, never translated
    sel.innerHTML = `<option value="">+ NUOVA PISTA</option>` +
      list.map((x) => `<option translate="no" value="${escapeHtml(x.key)}" ${x.key === cur.key ? 'selected' : ''}>${escapeHtml(x.data.name.toUpperCase())}</option>`).join('');
    if (!list.some((x) => x.key === cur.key)) sel.value = '';
  }
  $<HTMLSelectElement>('ed-list').onchange = (e) => {
    const sel = e.target as HTMLSelectElement;
    const key = sel.value;
    guard(
      () => loadInto(loadCustomTracks().find((x) => x.key === key) ?? blank()),
      () => fillList(), // put the list back on the track being edited
    );
  };
  nameEl.addEventListener('change', () => { nameEl.value = cleanName(nameEl.value, ''); commit(); rebuild(true); });
  widthEl.addEventListener('change', () => {
    // the min and max of the field enforce nothing by themselves
    const v = Number(widthEl.value);
    widthEl.value = String(Number.isFinite(v) && v !== 0 ? clampWidth(v) : 11);
    commit();
    rebuild(true);
  });
  wallsEl.addEventListener('change', () => { commit(); rebuild(true); });

  const say = (m: string) => { status = m; renderPanel(); };
  /** store the track; false (with the reason on screen) when it could not be stored */
  function save(): boolean {
    rebuild(true);
    if (errors.length || !track) { say('impossibile salvare'); return false; }
    const d = data();
    const next = { ...cur, data: d };
    if (!saveCustomTrack(next)) {
      say('impossibile salvare: memoria del browser piena. Elimina piste che non usi');
      return false;
    }
    cur = next;
    // times set on another layout belong to another circuit
    const cleared = savedLayout !== null && layoutSignature(d) !== savedLayout ? clearTrackTimes(cur.key) : 0;
    savedSig = dataSignature(d);
    savedLayout = layoutSignature(d);
    fillList();
    say(cleared ? 'salvata · tempi e ghost azzerati: il tracciato è cambiato' : 'salvata');
    return true;
  }
  root.querySelectorAll<HTMLButtonElement>('[data-b]').forEach((b) =>
    b.addEventListener('click', (e) => {
      blurAfterPointer(b, e);
      const a = b.dataset.b;
      if (a === 'undo') undo();
      if (a === 'redo') redo();
      // no question: undo brings the old layout back
      if (a === 'oval') { const view = { k, ox, oz }; pts = oval(); selected = -1; commit(null, view); fit(); rebuild(true); }
      if (a === 'save') save();
      if (a === 'test' && save()) {
        // the car a quick race would take: the last one driven if it is still open, never a locked one
        const q = new URLSearchParams({ pista: cur.key, auto: GARAGE[carStart()].id });
        if (new URLSearchParams(location.search).has('nopad')) q.set('nopad', '');
        location.search = keepStyle(location.search, q).toString();
      }
      if (a === 'delete' && savedSig !== null) {
        ask(host, 'ELIMINARE QUESTA PISTA? TEMPI E GHOST VANNO PERSI', cur.data.name, [
          { label: 'ELIMINA', run: () => {
            if (deleteCustomTrack(cur.key)) { loadInto(blank()); say('eliminata'); }
            else say('impossibile eliminare: memoria del browser non disponibile');
          } },
          { label: 'TIENI', run: () => {} },
        ]);
      }
      if (a === 'menu') guard(leave);
    }),
  );

  watchPad(host, alive, () => guard(leave));
  new ResizeObserver(() => { if (alive()) draw(); }).observe(canvas);
  loadInto(cur);
}

function blank(): CustomTrack {
  return { key: newCustomKey(), origin: 'editor', updated: '', data: { name: t('Nuova pista'), width: 11, walls: false, scenery: 'anello', points: [] } };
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
