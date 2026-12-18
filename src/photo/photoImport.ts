import { applyH, detectLoop, homography, loopToPoints, toGray, warp, type Detection, type Gray, type Pt } from './pipeline';
import { newCustomKey, type CustomTrack } from '../customTracks';
import { showEditor } from '../editor/editor';

/**
 * PISTA DA FOTO: load a photo of the sheet, drag the 4 corners of the paper,
 * the drawn loop is detected live; then open it in the editor to finish it.
 */
export function showPhotoImport(root: HTMLElement, back: () => void): void {
  root.innerHTML = `
    <div class="editor">
      <canvas id="ph-canvas"></canvas>
      <div class="ed-panel">
        <div class="heading">PISTA DA FOTO</div>
        <label class="btn file">SCEGLI FOTO DEL FOGLIO
          <input id="ph-file" type="file" accept="image/*" capture="environment" hidden />
        </label>
        <canvas id="ph-sheet" width="300" height="212"></canvas>
        <label>SENSIBILITA INCHIOSTRO <input id="ph-sens" type="range" min="6" max="30" value="14" /></label>
        <label>LUNGHEZZA GIRO (KM) <input id="ph-km" type="number" min="1" max="8" step="0.25" value="3" /></label>
        <label class="row-check"><input id="ph-rev" type="checkbox" /> SENSO ANTIORARIO</label>
        <label>NOME <input id="ph-name" maxlength="24" value="Pista disegnata" /></label>
        <div class="ed-warn" id="ph-msg">SCATTA O SCEGLI UNA FOTO DEL FOGLIO CON LA PISTA DISEGNATA (LINEA CHIUSA, BEN MARCATA).</div>
        <div class="ed-buttons">
          <span class="btn" data-b="edit">APRI NELL'EDITOR</span>
          <span class="btn" data-b="menu">MENU</span>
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
    // sheet aspect from the average side lengths of the quadrilateral
    const d = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    const wAvg = (d(corners[0], corners[1]) + d(corners[3], corners[2])) / 2;
    const hAvg = (d(corners[0], corners[3]) + d(corners[1], corners[2])) / 2;
    sheetW = 600;
    sheetH = Math.max(200, Math.min(900, Math.round((600 * hAvg) / wAvg)));
    const rect: Pt[] = [[0, 0], [sheetW, 0], [sheetW, sheetH], [0, sheetH]];
    Hsheet2photo = homography(rect, corners);
    const sheet = warp(gray, Hsheet2photo, sheetW, sheetH);
    det = detectLoop(sheet, Number($<HTMLInputElement>('ph-sens').value));
    const msg = $('ph-msg');
    if (det.ok) {
      const km = Number($<HTMLInputElement>('ph-km').value) || 3;
      msg.textContent = `TRACCIATO TROVATO · ${loopToPoints(det.loop, km).length} PUNTI · ${km} KM`;
    } else msg.textContent = `⚠ ${det.reason?.toUpperCase()}`;
    drawSheet(sheet);
    draw();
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
    const bmp = await createImageBitmap(f);
    const s = Math.min(1, 900 / Math.max(bmp.width, bmp.height));
    img = document.createElement('canvas');
    img.width = Math.round(bmp.width * s);
    img.height = Math.round(bmp.height * s);
    const ctx = img.getContext('2d')!;
    ctx.drawImage(bmp, 0, 0, img.width, img.height);
    gray = toGray(ctx.getImageData(0, 0, img.width, img.height).data, img.width, img.height);
    const m = 0.03;
    corners = [[img.width * m, img.height * m], [img.width * (1 - m), img.height * m], [img.width * (1 - m), img.height * (1 - m)], [img.width * m, img.height * (1 - m)]];
    fitView();
    detect();
  };

  // ---- corner dragging ----
  let dragging = -1;
  view.addEventListener('mousedown', (e) => {
    const r = view.getBoundingClientRect();
    const sx = e.clientX - r.left, sy = e.clientY - r.top;
    dragging = corners.findIndex((c) => { const [x, y] = toView(c); return Math.hypot(x - sx, y - sy) < 16; });
  });
  addEventListener('mousemove', (e) => {
    if (dragging < 0 || !root.contains(view)) return;
    const r = view.getBoundingClientRect();
    corners[dragging] = toPhoto(e.clientX - r.left, e.clientY - r.top);
    draw();
  });
  addEventListener('mouseup', () => {
    if (dragging >= 0 && root.contains(view)) detect();
    dragging = -1;
  });
  $('ph-sens').addEventListener('change', detect);
  $('ph-km').addEventListener('change', detect);

  root.querySelectorAll<HTMLElement>('[data-b]').forEach((b) =>
    b.addEventListener('click', () => {
      if (b.dataset.b === 'menu') back();
      if (b.dataset.b === 'edit') {
        if (!det?.ok) { $('ph-msg').textContent = '⚠ NESSUN TRACCIATO DA APRIRE'; return; }
        const km = Number($<HTMLInputElement>('ph-km').value) || 3;
        const t: CustomTrack = {
          key: newCustomKey(), origin: 'foto', updated: '',
          data: {
            name: $<HTMLInputElement>('ph-name').value.trim() || 'Pista disegnata',
            width: 11, walls: false, scenery: 'anello',
            points: loopToPoints(det.loop, km, $<HTMLInputElement>('ph-rev').checked),
          },
        };
        showEditor(root, back, t);
      }
    }),
  );
  new ResizeObserver(() => { fitView(); draw(); }).observe(view);
}
