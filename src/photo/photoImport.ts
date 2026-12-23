import { applyH, detectLoop, homography, loopToPoints, sheetAspect, toGray, warp, type Detection, type Gray, type Pt } from './pipeline';
import { cleanName, newCustomKey, NAME_MAX, type CustomTrack } from '../customTracks';
import { showEditor } from '../editor/editor';
import { blurAfterPointer, watchPad } from '../editor/ui';
import { t } from '../i18n';

/** lap length limits (km), the same in the field and in the code */
const KM_MIN = 1, KM_MAX = 8;
/** the slider grows with the ink found: the threshold of the detection is SENS_TOP − value */
const SENS_TOP = 36;

/**
 * PISTA DA FOTO: load a photo of the sheet, drag the 4 corners of the paper,
 * the drawn loop is detected live; then open it in the editor to finish it.
 * Esc (or gamepad B) goes back to the menu.
 */
export function showPhotoImport(root: HTMLElement, back: () => void): void {
  root.innerHTML = `
    <div class="editor">
      <canvas id="ph-canvas"></canvas>
      <div class="ed-panel">
        <div class="heading">PISTA DA FOTO</div>
        <label class="btn file">SCEGLI FOTO DEL FOGLIO
          <input id="ph-file" type="file" accept="image/*" hidden />
        </label>
        <canvas id="ph-sheet" width="300" height="212"></canvas>
        <label>SENSIBILITA INCHIOSTRO <input id="ph-sens" type="range" min="6" max="30" value="22" /></label>
        <label>LUNGHEZZA GIRO (KM) <input id="ph-km" type="number" min="${KM_MIN}" max="${KM_MAX}" step="0.25" value="3" /></label>
        <label class="row-check"><input id="ph-rev" type="checkbox" /> SENSO ANTIORARIO</label>
        <label>NOME <input id="ph-name" maxlength="${NAME_MAX}" translate="no" /></label>
        <div class="ed-warn" id="ph-msg">SCATTA O SCEGLI UNA FOTO DEL FOGLIO CON LA PISTA DISEGNATA (LINEA CHIUSA, BEN MARCATA).</div>
        <div class="ed-buttons">
          <button type="button" class="btn" data-b="edit">APRI NELL'EDITOR</button>
          <button type="button" class="btn" data-b="menu">MENU</button>
        </div>
        <div class="ed-help">TRASCINA I 4 ANGOLI SUGLI ANGOLI DEL FOGLIO.<br/>
          LA PARTENZA È IL PUNTO PIÙ IN ALTO DEL DISEGNO.<br/>
          POI NELL'EDITOR: QUOTE, LARGHEZZE, MURI.</div>
      </div>
    </div>`;
  const $ = <T extends HTMLElement>(id: string) => root.querySelector<T>(`#${id}`)!;
  const view = $<HTMLCanvasElement>('ph-canvas');
  const vg = view.getContext('2d')!;
  const sheetC = $<HTMLCanvasElement>('ph-sheet');
  const sg = sheetC.getContext('2d')!;
  const alive = () => root.contains(view);
  $<HTMLInputElement>('ph-name').value = t('Pista disegnata');
  /** the lap length as typed, kept inside the limits of the field */
  const lapKm = (): number => {
    const el = $<HTMLInputElement>('ph-km');
    const v = Number(el.value);
    const km = Number.isFinite(v) && v !== 0 ? Math.max(KM_MIN, Math.min(KM_MAX, v)) : 3;
    if (String(km) !== el.value) el.value = String(km);
    return km;
  };

  let img: HTMLCanvasElement | null = null; // downscaled photo
  let gray: Gray | null = null;
  let corners: Pt[] = []; // TL TR BR BL in photo pixels
  let det: Detection | null = null;
  let sheetW = 600, sheetH = 424;
  let Hsheet2photo: number[] = [];

  // view transform (photo pixels → canvas)
  let k = 1, ox = 0, oy = 0;
  const fitView = () => {
    if (!img) return;
    const W = view.clientWidth, H = view.clientHeight;
    k = Math.min(W / img.width, H / img.height) * 0.94;
    ox = (W - img.width * k) / 2;
    oy = (H - img.height * k) / 2;
  };
  const toView = ([x, y]: Pt): Pt => [ox + x * k, oy + y * k];
  const toPhoto = (sx: number, sy: number): Pt => [(sx - ox) / k, (sy - oy) / k];

  function detect(): void {
    if (!gray || corners.length !== 4) return;
    // proportions of the real sheet, corrected for the angle of the photo
    sheetW = 600;
    sheetH = Math.max(200, Math.min(900, Math.round(600 / sheetAspect(corners, gray.w, gray.h))));
    const rect: Pt[] = [[0, 0], [sheetW, 0], [sheetW, sheetH], [0, sheetH]];
    Hsheet2photo = homography(rect, corners);
    const sheet = warp(gray, Hsheet2photo, sheetW, sheetH);
    det = detectLoop(sheet, SENS_TOP - Number($<HTMLInputElement>('ph-sens').value));
    report();
    drawSheet(sheet);
    draw();
  }

  function report(): void {
    if (!det) return;
    const msg = $('ph-msg');
    if (det.ok) {
      const km = lapKm();
      msg.textContent = `TRACCIATO TROVATO · ${loopToPoints(det.loop, km).length} PUNTI · ${km} KM`;
    } else msg.textContent = `⚠ ${det.reason?.toUpperCase()}`;
  }

  /** the detection can take a few tenths of a second: say so, then run it after the next paint */
  let pending = false;
  function detectSoon(): void {
    if (!gray || corners.length !== 4 || pending) return;
    pending = true;
    $('ph-msg').textContent = 'CERCO IL TRACCIATO…';
    requestAnimationFrame(() => setTimeout(() => { pending = false; if (alive()) detect(); }, 0));
  }

  function drawSheet(sheet: Gray): void {
    const W = sheetC.width, H = sheetC.height;
    const s = Math.min(W / sheet.w, H / sheet.h);
    sg.fillStyle = '#000';
    sg.fillRect(0, 0, W, H);
    if (det) {
      // ink in white (the 1-bit look), detected loop dashed on top
      const imgData = sg.createImageData(sheet.w, sheet.h);
      for (let i = 0; i < sheet.w * sheet.h; i++) {
        const v = det.mask[i] ? 255 : 0;
        imgData.data[i * 4] = imgData.data[i * 4 + 1] = imgData.data[i * 4 + 2] = v;
        imgData.data[i * 4 + 3] = 255;
      }
      const tmp = document.createElement('canvas');
      tmp.width = sheet.w; tmp.height = sheet.h;
      tmp.getContext('2d')!.putImageData(imgData, 0, 0);
      sg.globalAlpha = 0.45;
      sg.drawImage(tmp, 0, 0, sheet.w * s, sheet.h * s);
      sg.globalAlpha = 1;
      if (det.ok) {
        sg.strokeStyle = '#fff';
        sg.setLineDash([4, 3]);
        sg.beginPath();
        det.loop.forEach(([x, y], i) => (i ? sg.lineTo(x * s, y * s) : sg.moveTo(x * s, y * s)));
        sg.closePath();
        sg.stroke();
        sg.setLineDash([]);
        const [sx, sy] = det.loop[0];
        sg.strokeRect(sx * s - 4, sy * s - 4, 8, 8);
      }
    }
  }

  function draw(): void {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const W = view.clientWidth, H = view.clientHeight;
    if (view.width !== W * dpr) { view.width = W * dpr; view.height = H * dpr; }
    vg.setTransform(dpr, 0, 0, dpr, 0, 0);
    vg.clearRect(0, 0, W, H);
    if (!img) return;
    vg.globalAlpha = 0.6;
    vg.drawImage(img, ox, oy, img.width * k, img.height * k);
    vg.globalAlpha = 1;
    vg.strokeStyle = '#fff';
    vg.lineWidth = 1.5;
    // sheet outline + corner handles
    vg.beginPath();
    corners.forEach((c, i) => { const [x, y] = toView(c); if (i) vg.lineTo(x, y); else vg.moveTo(x, y); });
    vg.closePath();
    vg.stroke();
    corners.forEach((c) => { const [x, y] = toView(c); vg.beginPath(); vg.arc(x, y, 9, 0, Math.PI * 2); vg.stroke(); });
    // detected loop projected back onto the photo
    if (det?.ok && Hsheet2photo.length) {
      vg.lineWidth = 2.5;
      vg.beginPath();
      det.loop.forEach((p, i) => {
        const [x, y] = toView(applyH(Hsheet2photo, p[0], p[1]));
        if (i) vg.lineTo(x, y); else vg.moveTo(x, y);
      });
      vg.closePath();
      vg.stroke();
    }
  }

  // ---- photo loading ----
  $<HTMLInputElement>('ph-file').onchange = async (e) => {
    const f = (e.target as HTMLInputElement).files?.[0];
    if (!f) return;
    let bmp: ImageBitmap;
    try {
      bmp = await createImageBitmap(f);
    } catch {
      // not an image the browser can decode (HEIC on some systems, a damaged file)
      if (alive()) $('ph-msg').textContent = '⚠ IMMAGINE NON LEGGIBILE: USA JPG O PNG';
      return;
    }
    if (!alive()) { bmp.close(); return; }
    const s = Math.min(1, 900 / Math.max(bmp.width, bmp.height));
    img = document.createElement('canvas');
    img.width = Math.max(1, Math.round(bmp.width * s));
    img.height = Math.max(1, Math.round(bmp.height * s));
    const ctx = img.getContext('2d')!;
    ctx.drawImage(bmp, 0, 0, img.width, img.height);
    bmp.close();
    gray = toGray(ctx.getImageData(0, 0, img.width, img.height).data, img.width, img.height);
    det = null;
    const m = 0.03;
    corners = [[img.width * m, img.height * m], [img.width * (1 - m), img.height * m], [img.width * (1 - m), img.height * (1 - m)], [img.width * m, img.height * (1 - m)]];
    fitView();
    draw();
    detectSoon();
  };

  // ---- corner dragging ----
  let dragging = -1;
  view.addEventListener('mousedown', (e) => {
    const r = view.getBoundingClientRect();
    const sx = e.clientX - r.left, sy = e.clientY - r.top;
    dragging = corners.findIndex((c) => { const [x, y] = toView(c); return Math.hypot(x - sx, y - sy) < 16; });
  });
  const onMove = (e: MouseEvent) => {
    if (dragging < 0 || !alive()) return;
    const r = view.getBoundingClientRect();
    corners[dragging] = toPhoto(e.clientX - r.left, e.clientY - r.top);
    draw();
  };
  const onUp = () => {
    if (dragging >= 0 && alive()) detectSoon();
    dragging = -1;
  };
  const onKey = (e: KeyboardEvent) => {
    if (!alive()) { cleanup(); return; }
    if (e.code !== 'Escape') return;
    const target = e.target as HTMLElement | null;
    // in a field Esc only leaves the field; on the page it is "back"
    if (target && ['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName)) target.blur(); else leave();
  };
  function cleanup(): void {
    removeEventListener('mousemove', onMove);
    removeEventListener('mouseup', onUp);
    removeEventListener('keydown', onKey);
  }
  const leave = () => { cleanup(); back(); };
  addEventListener('mousemove', onMove);
  addEventListener('mouseup', onUp);
  addEventListener('keydown', onKey);
  $('ph-sens').addEventListener('change', detectSoon);
  // the lap length only scales the result: no need to look for the loop again
  $('ph-km').addEventListener('change', report);

  root.querySelectorAll<HTMLElement>('[data-b]').forEach((b) =>
    b.addEventListener('click', (e) => {
      blurAfterPointer(b, e);
      if (b.dataset.b === 'menu') leave();
      if (b.dataset.b === 'edit') {
        if (!det?.ok) { $('ph-msg').textContent = '⚠ NESSUN TRACCIATO DA APRIRE'; return; }
        const track: CustomTrack = {
          key: newCustomKey(), origin: 'foto', updated: '',
          data: {
            name: cleanName($<HTMLInputElement>('ph-name').value, t('Pista disegnata')),
            width: 11, walls: false, scenery: 'anello',
            points: loopToPoints(det.loop, lapKm(), $<HTMLInputElement>('ph-rev').checked),
          },
        };
        cleanup();
        // not stored yet: the editor treats it as unsaved and asks before it is thrown away
        showEditor(root, back, track);
      }
    }),
  );
  watchPad(root.querySelector<HTMLElement>('.editor')!, alive, leave);
  new ResizeObserver(() => { if (alive()) { fitView(); draw(); } }).observe(view);
}
