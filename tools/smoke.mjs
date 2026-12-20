// Interactive smoke test in a real browser (headless Chromium).
// Usage: node tools/smoke.mjs <baseUrl> <outDir>
// Needs CHROME env pointing to a Chromium/Chrome executable.
import { chromium } from 'playwright-core';

const base = process.argv[2] ?? 'http://localhost:5199/?nopad';
const out = process.argv[3] ?? '.';
const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
// the checks read Italian texts: don't follow the machine's language
await page.addInitScript(() => localStorage.setItem('linee-racer:lingua', 'it'));
const errors = [];
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('404')) errors.push(`console: ${m.text()}`); });
page.on('response', (r) => { if (r.status() === 404 && !r.url().endsWith('favicon.ico')) errors.push(`404: ${r.url()}`); });
const human = () => page.waitForTimeout(350);

const step = async (name, fn) => {
  try { await fn(); console.log(`ok   ${name}`); }
  catch (e) { errors.push(`${name}: ${e.message}`); console.log(`FAIL ${name}: ${e.message}`); }
};

await step('menu loads', async () => {
  await page.goto(base);
  await page.waitForSelector('.logo', { timeout: 10000 });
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
});
await step('drive (throttle 2 s)', async () => {
  await page.keyboard.down('ArrowUp');
  await page.waitForTimeout(2000);
  await page.keyboard.up('ArrowUp');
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
await step('race vs AI: countdown, start, position in the HUD', async () => {
  const sep = base.includes('?') ? '&' : '?';
  await page.goto(`${base.replace(/\?.*$/, '')}?nopad&pista=monza&auto=mini-cooper-s&pilota=nauda&gara=3`);
  await page.waitForSelector('canvas', { timeout: 15000 });
  await page.waitForTimeout(5000); // countdown 3.5 s
  await page.keyboard.down('ArrowUp');
  await page.waitForTimeout(2000);
  await page.keyboard.up('ArrowUp');
  const hud = await page.locator('#hud-right').innerText();
  if (!/P\d/.test(hud)) throw new Error('no position in HUD');
  await page.screenshot({ path: `${out}/smoke_race.png` });
  void sep;
});
for (const extra of (process.env.SMOKE_EXTRA ?? '').split(',').filter(Boolean)) {
  await step(`extra key ${extra}`, async () => { await page.keyboard.press(extra); await page.waitForTimeout(300); });
}
await page.screenshot({ path: `${out}/smoke_end.png` });
await browser.close();
console.log(errors.length ? `ERRORS:\n${errors.join('\n')}` : 'no page errors');
process.exit(errors.length ? 1 : 0);
