// Interactive smoke test in a real browser (headless Chrome).
//
// Usage: node tools/smoke.mjs [baseUrl] [outDir]      (npm run smoke)
//   no baseUrl: the build in dist/ is served from here (run `npx vite build` first)
//   baseUrl:    a server that is already running, e.g. http://localhost:4173/
//   outDir:     where the screenshots go (default node_modules/.smoke, not tracked)
// Chrome: the one installed on the machine, or the executable named by CHROME.
import { mkdirSync } from 'node:fs';
import { gameServer, hermetic, launch } from './browser.mjs';

const args = process.argv.slice(2).filter(Boolean);
const out = args.find((a) => !/^https?:/.test(a)) ?? 'node_modules/.smoke';
mkdirSync(out, { recursive: true });
const server = await gameServer(args.find((a) => /^https?:/.test(a)));
const base = server.url;
const browser = await launch();
const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
await hermetic(context);
const page = await context.newPage();
const errors = [];
const watch = (p, tag = '') => {
  p.on('pageerror', (e) => errors.push(`${tag}pageerror: ${e.message}`));
  p.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('404')) errors.push(`${tag}console: ${m.text()}`); });
  p.on('response', (r) => { if (r.status() === 404 && !r.url().endsWith('favicon.ico')) errors.push(`${tag}404: ${r.url()}`); });
};
watch(page);
const human = () => page.waitForTimeout(350);
const RACE = 'nopad&pista=monza&auto=mini-cooper-s&pilota=nauda';

const step = async (name, fn) => {
  try { await fn(); console.log(`ok   ${name}`); }
  catch (e) { errors.push(`${name}: ${e.message}`); console.log(`FAIL ${name}: ${e.message}`); }
};
/** the car's speed in m/s, read from the game's debug hook */
const speed = (p = page) => p.evaluate(() => window.__lineeDebug?.car?.speed ?? 0);
/**
 * Holds the throttle until the car really moves. It waits on the state, not
 * on time: with software rendering on a busy machine the game runs at a few
 * frames per second, and a race countdown alone can take half a minute.
 */
const driveOff = async (p = page) => {
  await p.keyboard.down('ArrowUp');
  try {
    await p.waitForFunction(() => (window.__lineeDebug?.car?.speed ?? 0) > 3, null, { timeout: 90000, polling: 250 });
  } catch {
    throw new Error(`the car does not move: ${(await speed(p)).toFixed(2)} m/s with the throttle held`);
  } finally {
    await p.keyboard.up('ArrowUp');
  }
};

await step('menu loads, the loading mark goes away', async () => {
  await page.goto(`${base}?nopad&stile=simulazione`);
  await page.waitForSelector('.logo', { timeout: 10000 });
  await page.waitForFunction(() => document.body.classList.contains('booted'), null, { timeout: 5000 });
});
await step('menu → track (Monaco) → car → driver', async () => {
  await human();
  await page.keyboard.press('ArrowDown'); // GARA RAPIDA → GIOCA
  await human();
  await page.keyboard.press('Enter'); // GIOCA
  await page.waitForSelector('.track-card', { timeout: 10000 });
  await page.screenshot({ path: `${out}/smoke_tracks.png` });
  await human();
  // tracks are in calendar order: browse the carousel to Monaco
  for (let i = 0; i < 30; i++) {
    const name = await page.$eval('.track-card.focus .card-title', (e) => e.textContent);
    if (name === 'Monaco') break;
    await page.keyboard.press('ArrowRight');
  }
  if ((await page.$eval('.track-card.focus .card-title', (e) => e.textContent)) !== 'Monaco') throw new Error('Monaco not found in the carousel');
  await human();
  await page.keyboard.press('Enter'); // track → cars
  await page.waitForSelector('.car-card.focus', { timeout: 10000 }); // opens on the last open car
  await page.screenshot({ path: `${out}/smoke_cars.png` });
  await human();
  await page.keyboard.press('Enter'); // car
  await page.waitForSelector('.driver-card', { timeout: 10000 });
  await human();
  await page.keyboard.press('ArrowRight'); // second driver
  await page.waitForFunction(() => {
    const c = document.querySelector('.driver-card.focus [data-effect]');
    return c && c.textContent && c.textContent !== '…';
  }, null, { timeout: 10000 });
  await page.screenshot({ path: `${out}/smoke_drivers.png` });
});
await step('start race (Monaco)', async () => {
  await human();
  await page.keyboard.press('Enter'); // driver → mode screen
  await page.waitForSelector('#mode-help', { timeout: 10000 });
  await human();
  await Promise.all([page.waitForNavigation(), page.keyboard.press('Enter')]); // PROVA LIBERA
  await page.waitForSelector('canvas', { timeout: 15000 });
  // the session is built a piece at a time behind the entrance: its debug hook is there when it is ready
  await page.waitForFunction(() => window.__lineeDebug && !document.body.classList.contains('entering'), null, { timeout: 20000 });
});
await step('drive: the car moves under throttle', async () => {
  await driveOff();
  await page.waitForTimeout(1000);
  await page.screenshot({ path: `${out}/smoke_drive.png` });
});
await step('audio running after a key', async () => {
  const state = await page.evaluate(() => window.__lineeAudioState?.() ?? 'n/a');
  console.log(`     audio state: ${state}`);
  if (state !== 'running') throw new Error(`audio ${state}`);
});
await step('pause and resume', async () => {
  await page.keyboard.press('Escape');
  await page.waitForSelector('#pause .item.focus', { state: 'visible', timeout: 5000 });
  await page.screenshot({ path: `${out}/smoke_pause.png` });
  await page.waitForTimeout(300);
  await page.keyboard.press('Escape');
  await page.waitForSelector('#pause', { state: 'hidden', timeout: 5000 });
});
await step('driven from the bonnet, the replay shows the car (TV and chase camera); hidden again in the pause and driving on', async () => {
  await page.goto(`${base}?${RACE}&cam=2`);
  await page.waitForFunction(() => window.__lineeDebug && !document.body.classList.contains('entering'), null, { timeout: 20000 });
  const shown = async (want, where) => {
    // a frame or two later: what is drawn is decided in the loop
    await page.waitForFunction((w) => window.__lineeDebug.carShown === w, want, { timeout: 10000 }).catch(() => { throw new Error(`the car is ${want ? 'hidden' : 'drawn'} ${where}`); });
    // where the whole car is not drawn its front is, and never both
    if (await page.evaluate(() => window.__lineeDebug.frontShown) === want) throw new Error(`the front of the car is ${want ? 'drawn twice' : 'missing'} ${where}`);
  };
  await driveOff();
  // a replay needs thirty recorded instants, at most one a frame: counted in frames, however slowly they come
  await page.evaluate(() => new Promise((done) => {
    let left = 40;
    const next = () => { if (--left < 0) done(); else requestAnimationFrame(next); };
    next();
  }));
  await shown(false, 'in the bonnet view');
  await page.keyboard.press('Escape');
  const entry = page.locator('#pause .item', { hasText: 'REPLAY ULTIMI 60 S' });
  await entry.waitFor({ timeout: 5000 });
  await human();
  for (let i = 0; i < 12 && !(await entry.evaluate((e) => e.classList.contains('focus'))); i++) await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.body.classList.contains('replay-mode'), null, { timeout: 5000 });
  await shown(true, 'in the replay, TV camera');
  await human();
  await page.screenshot({ path: `${out}/smoke_replay_tv.png` });
  await page.keyboard.press('KeyC');
  await page.waitForFunction(() => document.querySelector('#hud-left').textContent.includes('INSEGUIMENTO'), null, { timeout: 5000 });
  await shown(true, 'in the replay, chase camera');
  await page.screenshot({ path: `${out}/smoke_replay_chase.png` });
  await page.keyboard.press('Escape');
  await page.waitForSelector('#pause .item.focus', { state: 'visible', timeout: 5000 });
  await shown(false, 'in the pause menu, back from the replay');
  await human();
  await page.keyboard.press('Escape');
  await page.waitForSelector('#pause', { state: 'hidden', timeout: 5000 });
  await human();
  await shown(false, 'driving on');
});
await step('from high above: the start of a race, the car drawn whole, then north up and back down with C', async () => {
  // (a shader that does not compile is an error in the console, and fails the run)
  await page.goto(`${base}?nopad&pista=suzuka&auto=mini-cooper-s&pilota=nauda&gara=3&cam=3`);
  await page.waitForFunction(() => window.__lineeDebug && !document.body.classList.contains('entering'), null, { timeout: 30000 });
  await driveOff();
  if (!(await page.evaluate(() => window.__lineeDebug.carShown))) throw new Error('the car is not drawn');
  await page.screenshot({ path: `${out}/smoke_above.png` });
  await page.keyboard.press('KeyC');
  await page.waitForFunction(() => /nord in alto/i.test(document.querySelector('#flash').textContent), null, { timeout: 10000 });
  await driveOff();
  await page.screenshot({ path: `${out}/smoke_above_north.png` });
  await page.keyboard.press('KeyC');
  await page.waitForFunction(() => /camera: alta/i.test(document.querySelector('#flash').textContent), null, { timeout: 10000 });
});
await step('race vs AI: countdown, start, position in the HUD, the car moves', async () => {
  await page.goto(`${base}?${RACE}&gara=3`);
  await page.waitForSelector('canvas', { timeout: 15000 });
  await page.waitForTimeout(5000); // countdown 3.5 s
  await driveOff();
  const hud = await page.locator('#hud-right').innerText();
  if (!/P\d/.test(hud)) throw new Error('no position in HUD');
  await page.screenshot({ path: `${out}/smoke_race.png` });
});
for (const extra of (process.env.SMOKE_EXTRA ?? '').split(',').filter(Boolean)) {
  await step(`extra key ${extra}`, async () => { await page.keyboard.press(extra); await page.waitForTimeout(300); });
}
await page.screenshot({ path: `${out}/smoke_end.png` });

await step('a visit begins with arcade or simulation: chosen, kept through a race and back, the view the same', async () => {
  await page.goto(`${base}?nopad`);
  await page.waitForSelector('.style-card.focus', { timeout: 10000 });
  await human();
  await page.screenshot({ path: `${out}/smoke_style.png` });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: `${out}/smoke_style_phone.png` });
  await page.setViewportSize({ width: 800, height: 390 });
  await page.screenshot({ path: `${out}/smoke_style_side.png` });
  await page.setViewportSize({ width: 1280, height: 720 });
  if (!/ARCADE/.test(await page.locator('.style-card.focus').innerText())) throw new Error('the arcade card is not in front on a first visit');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.main-menu .item.focus', { timeout: 10000 });
  await page.screenshot({ path: `${out}/smoke_title_arcade.png` });
  await page.setViewportSize({ width: 800, height: 390 });
  await page.screenshot({ path: `${out}/smoke_title_arcade_side.png` });
  await page.setViewportSize({ width: 1280, height: 720 });
  await human();
  await Promise.all([page.waitForNavigation(), page.keyboard.press('Enter')]); // GARA RAPIDA
  await page.waitForFunction(() => window.__lineeDebug?.field, null, { timeout: 20000 });
  const race = await page.evaluate(() => ({ drift: !!window.__lineeDebug.car.drift, search: location.search }));
  if (!race.drift || !race.search.includes('stile=arcade')) throw new Error(`not an arcade race: ${JSON.stringify(race)}`);
  await page.goto(`${base}?nopad&stile=arcade`);
  await page.waitForSelector('.main-menu', { timeout: 10000 });
  if (await page.locator('.style-card').count()) throw new Error('asked again on the way back');
});
await step('English: ?lang=en shows the title screen in English', async () => {
  await page.goto(`${base}?nopad&stile=simulazione&lang=en`);
  await page.waitForSelector('.logo', { timeout: 10000 });
  await page.waitForFunction(() => document.body.innerText.includes('QUICK RACE'), null, { timeout: 5000 });
  if (await page.evaluate(() => document.documentElement.lang) !== 'en') throw new Error('the page does not declare English');
});
await step('GARA RAPIDA: one press from the title to the grid of a one-lap race', async () => {
  await page.goto(`${base}?nopad&stile=simulazione`);
  await page.waitForSelector('.main-menu .item.focus', { timeout: 10000 });
  const line = await page.locator('.main-menu .item.focus').innerText();
  if (!/GARA RAPIDA/.test(line) || !/1 GIRO/.test(line)) throw new Error(`the focused entry reads "${line.replace(/\s+/g, ' ')}"`);
  await human();
  await Promise.all([page.waitForNavigation(), page.keyboard.press('Enter')]);
  await page.waitForFunction(() => window.__lineeDebug?.field, null, { timeout: 20000 });
  const race = await page.evaluate(() => ({ laps: window.__lineeDebug.field.totalLaps, cars: window.__lineeDebug.field.racers.length, started: window.__lineeDebug.field.started }));
  if (race.laps !== 1 || race.cars !== 4) throw new Error(`a quick race of ${race.laps} laps with ${race.cars} cars`);
  if (await page.locator('#mode-help').count()) throw new Error('the mode screen opened instead of the race');
  await page.goto('about:blank'); // the race is not left running under the steps that follow
});
await step('the drawing of a car does not arrive: a race and a garage with the plain stand-in, then the true one in its place', async () => {
  // its own page: every request that fails is written to the console by the browser itself
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, serviceWorkers: 'block' });
  await hermetic(ctx);
  const DRAWINGS = /\/assets\/(?!car-|laps-|credits-)[^/]+\.json$/;
  const block = () => ctx.route(DRAWINGS, (route) => route.abort());
  await block();
  const p = await ctx.newPage();
  const pageErrors = [];
  p.on('pageerror', (e) => pageErrors.push(e.message));
  const debug = (key) => p.evaluate((k) => window.__lineeDebug[k], key);
  try {
    await p.goto(`${base}?${RACE}&gara=3&cam=2`);
    await p.waitForFunction(() => window.__lineeDebug && !document.body.classList.contains('entering'), null, { timeout: 30000 });
    if ((await debug('standIns')) !== 6) throw new Error(`${await debug('standIns')} stand-ins: the four cars of the race and the two ghosts were expected`);
    await driveOff(p);
    await p.waitForFunction(() => window.__lineeDebug.frontShown, null, { timeout: 10000 });
    await p.screenshot({ path: `${out}/smoke_standin_bonnet.png` });
    await ctx.unroute(DRAWINGS);
    await p.waitForFunction(() => window.__lineeDebug.standIns === 0, null, { timeout: 120000, polling: 250 });
    await driveOff(p);
    if (!(await debug('frontShown')) || (await debug('carShown'))) throw new Error('the bonnet view lost the front of the car');
    if (await p.locator('#fatal').count()) throw new Error('an error panel is on screen');
    await p.screenshot({ path: `${out}/smoke_standin_replaced.png` });

    await block();
    await p.goto(`${base}?nopad&schermata=auto`);
    const card = '.car-card.focus .car-draw';
    await p.waitForSelector(`${card} [data-line-car] path[d^="M"]`, { timeout: 20000 });
    await p.waitForSelector('.car-card.focus .car-cols', { timeout: 10000 });
    await p.screenshot({ path: `${out}/smoke_standin_garage.png` });
    await ctx.unroute(DRAWINGS);
    await p.waitForSelector(`${card} > svg.car-lines path[d^="M"]`, { timeout: 60000 });
    if (pageErrors.length) throw new Error(`page errors: ${pageErrors.join(' | ')}`);
  } finally {
    await ctx.close();
  }
});
await step('without WebGL: a readable panel and the way back to the menu', async () => {
  // its own page: the failure is logged to the console on purpose
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await hermetic(ctx);
  await ctx.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function getContext(type, ...rest) {
      return /webgl/i.test(type) ? null : real.call(this, type, ...rest);
    };
  });
  const p = await ctx.newPage();
  try {
    await p.goto(`${base}?${RACE}`);
    await p.waitForSelector('#fatal', { timeout: 15000 });
    const text = await p.locator('#fatal').innerText();
    if (!text.includes('IMPOSSIBILE AVVIARE LA GARA') || !text.includes('WebGL')) throw new Error(`unexpected panel text: ${text.replace(/\s+/g, ' ')}`);
    await p.screenshot({ path: `${out}/smoke_nowebgl.png` });
    await Promise.all([p.waitForNavigation(), p.keyboard.press('Enter')]); // TORNA AL MENU has the focus
    await p.waitForSelector('.logo', { timeout: 10000 });
  } finally {
    await ctx.close();
  }
});

await step('on a phone: the first finger that lifts takes the full screen, and the one on the gas stays on it', async () => {
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
  await hermetic(ctx);
  const p = await ctx.newPage();
  watch(p, 'phone: ');
  try {
    await p.goto(`${base}?${RACE}`);
    await p.waitForFunction(() => window.__lineeDebug && !document.body.classList.contains('entering'), null, { timeout: 20000 });
    const cdp = await ctx.newCDPSession(p);
    const touch = (type, ...touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    const gas = { id: 1, x: 790, y: 300 }, thumb = { id: 2, x: 150, y: 250 };
    await touch('touchStart', gas);
    await touch('touchStart', gas, thumb);
    if (await p.evaluate(() => !!document.fullscreenElement)) throw new Error('full screen before any finger lifted');
    await touch('touchEnd', thumb); // the points of a touchEnd are the ones that lift
    await p.waitForFunction(() => !!document.fullscreenElement, null, { timeout: 5000 }).catch(() => { throw new Error('no full screen after the first lift'); });
    const now = await p.evaluate(() => ({ gas: window.__lineeDebug.input.touch.throttle, paused: window.__lineeDebug.paused }));
    if (!(now.gas > 0.3) || now.paused) throw new Error(`driving disturbed: ${JSON.stringify(now)}`);
    await touch('touchEnd');
  } finally {
    await ctx.close();
  }
});

await step('WebGL context lost mid-race: paused until it is back, the error panel if it never is', async () => {
  // its own page: three and the game log the loss to the console on purpose
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await hermetic(ctx);
  const p = await ctx.newPage();
  const pageErrors = [];
  p.on('pageerror', (e) => pageErrors.push(e.message));
  const paused = () => p.evaluate(() => window.__lineeDebug.paused);
  const context = (lost) => p.evaluate((l) => {
    const ext = (window.__lose ??= document.querySelector('#app canvas').getContext('webgl2').getExtension('WEBGL_lose_context'));
    if (l) ext.loseContext(); else ext.restoreContext();
  }, lost);
  try {
    await p.goto(`${base}?${RACE}`);
    await p.waitForFunction(() => window.__lineeDebug, null, { timeout: 20000 });
    await driveOff(p);
    await context(true);
    await p.waitForFunction(() => window.__lineeDebug.paused, null, { timeout: 10000 });
    // a resume while nothing can be drawn does not let the car drive on unseen
    await p.keyboard.press('Escape');
    await p.waitForTimeout(1500);
    if (!(await paused())) throw new Error('the race runs on with the context lost');
    await context(false);
    await p.waitForFunction(() => !document.querySelector('#app canvas').getContext('webgl2').isContextLost(), null, { timeout: 10000 });
    await p.waitForTimeout(500);
    if (!(await paused())) throw new Error('the race resumed by itself when the context came back');
    await p.keyboard.press('Escape');
    await p.waitForSelector('#pause', { state: 'hidden', timeout: 5000 });
    await driveOff(p);
    await p.screenshot({ path: `${out}/smoke_context_restored.png` });
    // lost for good: the session says so, with the ways out
    await context(true);
    await p.waitForFunction(() => document.querySelector('#pause .heading')?.textContent === 'ERRORE', null, { timeout: 120000, polling: 250 });
    const text = await p.locator('#pause').innerText();
    if (!text.includes('WebGL') || !text.includes('RICARICA')) throw new Error(`unexpected panel text: ${text.replace(/\s+/g, ' ')}`);
    if (pageErrors.length) throw new Error(`page errors: ${pageErrors.join(' | ')}`);
  } finally {
    await ctx.close();
  }
});

await step('a 3-lap race to the flag: the results agree with the place, the points and the statistics', async () => {
  // its own browser profile: an empty garage, so what the race earns is all there is.
  // The autopilot drives the player's car and the clock runs fast (debug hooks of src/race/debugHooks.ts):
  // the race itself is the real one, opponents, laps, flag and results.
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await hermetic(ctx);
  const p = await ctx.newPage();
  watch(p, 'race: ');
  const LAPS = 3;
  try {
    await p.goto(`${base}?nopad&pista=spielberg&auto=mini-cooper-s&pilota=nauda&gara=${LAPS}`);
    await p.waitForFunction(() => window.__lineeDebug?.field, null, { timeout: 20000 });
    await p.evaluate(() => { window.__lineeDebug.autodrive = true; window.__lineeDebug.warp = 25; });
    // the results open by themselves a few seconds after the flag
    await p.waitForFunction(() => document.body.classList.contains('results-mode') && document.querySelector('#pause table.results tr.me'), null, { timeout: 150000, polling: 250 });
    const read = () => p.evaluate(() => ({
      heading: document.querySelector('#pause .heading').firstChild.textContent.trim(),
      rows: [...document.querySelectorAll('#pause table.results tr')].slice(1).map((tr) => ({ me: tr.classList.contains('me'), cells: [...tr.children].map((td) => td.textContent) })),
      notes: [...document.querySelectorAll('#pause .note')].map((n) => n.textContent),
      pos: window.__lineeDebug.finish.pos,
      laps: window.__lineeDebug.field.player.laps,
      garage: JSON.parse(localStorage.getItem('linee-racer:garage') ?? 'null'),
      stats: JSON.parse(localStorage.getItem('linee-racer:stats:spielberg@mini-cooper-s#nauda^4') ?? 'null'),
      km: window.__lineeDebug.track.length / 1000,
    }));
    const check = (r) => {
      const total = r.rows.length;
      if (total !== 4) throw new Error(`${total} rows in the classification, 4 cars raced`);
      if (r.rows.map((row) => row.cells[0]).join() !== '1,2,3,4') throw new Error(`positions ${r.rows.map((row) => row.cells[0])}`);
      const mine = r.rows.findIndex((row) => row.me) + 1;
      const want = r.pos === 1 ? 'VITTORIA' : `ARRIVO · P${r.pos} / ${total}`;
      if (mine !== r.pos || r.heading !== want) throw new Error(`the heading says "${r.heading}", the table P${mine}, the race settled P${r.pos}`);
      if (r.laps !== LAPS) throw new Error(`${r.laps} laps counted at the flag of a ${LAPS}-lap race`);
      if (!/^\d+:\d\d\.\d{3}$/.test(r.rows[0].cells[3])) throw new Error(`the winner's time reads "${r.rows[0].cells[3]}"`);
      // saved once: one race, the place, and at least the kilometres of the valid laps as points
      if (r.stats?.races !== 1 || r.stats.bestFinish !== r.pos || r.stats.wins !== (r.pos === 1 ? 1 : 0)) throw new Error(`statistics saved: ${JSON.stringify(r.stats)}`);
      const points = r.garage?.punti ?? 0;
      if (!(points > 0) || points > 4 * LAPS * r.km + 0.01) throw new Error(`${points} garage points after ${LAPS} laps of ${r.km.toFixed(2)} km`);
      if (!r.notes.some((n) => /PROSSIMA AUTO/.test(n))) throw new Error(`no garage progress in the results: ${r.notes.join(' | ')}`);
    };
    const first = await read();
    check(first);
    console.log(`     ${first.heading} · ${first.rows.map((row) => `${row.cells[0]} ${row.cells[1].split(' · ')[0]} ${row.cells[3]}`).join(' · ')} · ${first.garage.punti} points`);
    await p.screenshot({ path: `${out}/smoke_results.png` });
    // everybody in (or the window closed): the world stops, and the final picture tells the same race
    await p.waitForFunction(() => window.__lineeDebug.paused, null, { timeout: 60000, polling: 250 });
    const last = await read();
    check(last);
    if (last.pos !== first.pos || last.garage.punti !== first.garage.punti) throw new Error(`the result moved after it was settled: P${first.pos} → P${last.pos}, ${first.garage.punti} → ${last.garage.punti} points`);
  } finally {
    await ctx.close();
  }
});

await step('a championship from the menu to the podium: four rounds, the table after each, resumed from the menu, the title recorded once', async () => {
  // its own profile again. The Trofeo Primi Passi with the Mini is the shortest series (five laps in four rounds);
  // every round is the real race, driven by the autopilot with the clock running fast.
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await hermetic(ctx);
  const p = await ctx.newPage();
  watch(p, 'championship: ');
  /** walk the keyboard to the menu entry with a text, and confirm it */
  const pick = async (scope, text) => {
    const item = p.locator(`${scope} .item`, { hasText: text }).first();
    await item.waitFor({ timeout: 20000 });
    await p.waitForTimeout(350);
    for (let i = 0; i < 12 && !(await item.evaluate((e) => e.classList.contains('focus'))); i++) await p.keyboard.press('ArrowDown');
    await p.keyboard.press('Enter');
  };
  const saved = () => p.evaluate(() => ({
    save: JSON.parse(localStorage.getItem('linee-racer:campionato') ?? 'null'),
    record: JSON.parse(localStorage.getItem('linee-racer:campionati') ?? 'null'),
    points: JSON.parse(localStorage.getItem('linee-racer:garage') ?? 'null')?.punti ?? 0,
  }));
  try {
    await p.goto(`${base}?nopad&stile=simulazione`);
    await p.waitForSelector('.logo', { timeout: 10000 });
    await pick('#menu', 'CAMPIONATO');
    await pick('#menu', 'TROFEO PRIMI PASSI');
    // the entry screen: one step right of the fastest open car of the class is the slowest, the Mini
    await p.waitForSelector('#champ-plan table');
    await p.waitForTimeout(350);
    await p.keyboard.press('ArrowDown');
    await p.waitForTimeout(350);
    await p.keyboard.press('ArrowRight');
    await p.waitForTimeout(350);
    const car = await p.locator('#menu .setup-row .v').first().textContent();
    if (car !== 'MINI COOPER S') throw new Error(`the car chosen reads "${car}"`);
    await Promise.all([p.waitForNavigation(), pick('#menu', 'INIZIA IL CAMPIONATO')]);
    const ROUNDS = 4;
    let total = 0;
    for (let round = 1; round <= ROUNDS; round++) {
      await p.waitForFunction(() => window.__lineeDebug?.field, null, { timeout: 30000 });
      const grid = await p.evaluate(() => ({ car: window.__lineeDebug.field.player.entry.id, n: window.__lineeDebug.field.racers.length, level: window.__lineeDebug.field.difficulty }));
      if (grid.car !== 'mini-cooper-s' || grid.n !== 4) throw new Error(`round ${round}: ${JSON.stringify(grid)}`);
      if (round === 3) {
        // the page closed mid-race: only this race is lost, and the menu takes the championship up where it was
        await p.goto(`${base}?nopad&stile=simulazione`);
        await p.waitForSelector('.logo', { timeout: 10000 });
        const line = await p.locator('#menu .item', { hasText: 'CAMPIONATO' }).first().textContent();
        if (!line.includes('GARA 3 / 4')) throw new Error(`the title says "${line}" with two rounds driven`);
        await pick('#menu', 'CAMPIONATO');
        await p.waitForSelector('table.standings');
        await Promise.all([p.waitForNavigation(), pick('#menu', 'GARA 3 / 4')]);
        await p.waitForFunction(() => window.__lineeDebug?.field, null, { timeout: 30000 });
      }
      await p.evaluate(() => { window.__lineeDebug.autodrive = true; window.__lineeDebug.warp = 25; });
      await p.waitForFunction(() => document.body.classList.contains('results-mode') && document.querySelector('#pause table.standings tr.me'), null, { timeout: 150000, polling: 250 });
      const r = await p.evaluate(() => ({
        pos: window.__lineeDebug.finish.pos,
        notes: [...document.querySelectorAll('#pause .note')].map((n) => n.textContent),
        table: [...document.querySelectorAll('#pause table.standings tr')].slice(1).map((tr) => ({ me: tr.classList.contains('me'), cells: [...tr.children].map((td) => td.textContent) })),
        entries: [...document.querySelectorAll('#pause .item')].map((e) => e.textContent),
      }));
      const got = [10, 6, 3, 1][r.pos - 1];
      total += got;
      if (!r.notes.some((n) => n.startsWith(`GARA ${round} / ${ROUNDS}: +${got} PUNTI CAMPIONATO`))) throw new Error(`round ${round}, P${r.pos}: ${r.notes.join(' | ')}`);
      const mine = r.table.find((row) => row.me);
      if (r.table.length !== 4 || !mine || !mine.cells[2].startsWith(`${total} (+${got})`)) throw new Error(`round ${round}: the table reads ${JSON.stringify(r.table)}, the player has ${total} points`);
      if (r.entries.some((e) => e.includes('RIGIOCA'))) throw new Error(`a round offers RIGIOCA: ${r.entries.join(' | ')}`);
      const s = await saved();
      if (s.save?.risultati?.length !== round) throw new Error(`after round ${round} the save holds ${s.save?.risultati?.length} results`);
      console.log(`     round ${round}: P${r.pos}, ${total} points, table ${r.table.map((row) => row.cells[2].split(' ')[0]).join(' ')}`);
      if (round === 1) await p.screenshot({ path: `${out}/smoke_championship_round.png` });
      await Promise.all([p.waitForNavigation(), pick('#pause', round < ROUNDS ? 'PROSSIMA GARA' : 'CLASSIFICA FINALE')]);
    }
    await p.waitForSelector('.podium', { timeout: 20000 });
    await p.screenshot({ path: `${out}/smoke_championship_final.png` });
    const end = await saved();
    const place = await p.evaluate(() => [...document.querySelectorAll('#menu table.standings tr')].findIndex((tr) => tr.classList.contains('me')));
    const champion = place === 1;
    if (end.record?.conclusi !== 1 || end.record.vinti !== (champion ? 1 : 0) || end.record.migliori?.['primi-passi']?.facile !== place) throw new Error(`record: ${JSON.stringify(end.record)}, final place ${place}`);
    if (end.save?.saldato !== true || end.save.premio !== (champion ? 10 : 0)) throw new Error(`save: ${JSON.stringify(end.save)}`);
    // the menu opened again settles nothing twice
    await p.reload();
    await p.waitForSelector('.podium', { timeout: 20000 });
    const again = await saved();
    if (again.points !== end.points || again.record.conclusi !== 1) throw new Error(`settled twice: ${end.points} → ${again.points} points, ${JSON.stringify(again.record)}`);
    await pick('#menu', 'CONTINUA');
    await p.waitForSelector('#champ-info table');
    if ((await saved()).save !== null) throw new Error('the finished championship is still saved after CONTINUA');
    console.log(`     final place P${place}, prize ${end.save.premio}, ${end.points.toFixed(1)} garage points`);
  } finally {
    await ctx.close();
  }
});

await browser.close();
await server.close();
console.log(errors.length ? `ERRORS:\n${errors.join('\n')}` : 'no page errors');
process.exit(errors.length ? 1 : 0);
