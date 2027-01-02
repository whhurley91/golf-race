// Plays the built game with real drags: node tests/browser.mjs <chromium|webkit> [screenshot.png]
// Recorded for Orchard Run's current layout: moving anything on it means recording new ones.
// The drags are a known finishing run, so ending anywhere else means the physics or controls differ here.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const [engine = 'chromium', shot] = process.argv.slice(2);
const browser = await createRequire(import.meta.url)('playwright')[engine].launch();
const page = await browser.newPage({ viewport: { width: 844, height: 390 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
// Waits on the game rather than the clock, so a slow computer still plays the same run
const settled = () => page.waitForSelector('#stage[data-ready=true], #finish:not([hidden])', { timeout: 30000 });
await page.goto(pathToFileURL('dist/index.html').href);
await page.click('#modes [data-id=solo]');
for (const [dx, dy] of [[-110,130],[-85,110],[-130,50],[-110,-10],[-140,0]]) { // the last is a putt
  await page.mouse.move(420, 190); await page.mouse.down();
  await page.mouse.move(420 + dx, 190 + dy); await page.mouse.up();
  await page.waitForTimeout(200);
  await settled();
}
await page.waitForSelector('#finish', { timeout: 3000 }).catch(() => {});
if (shot) await page.screenshot({ path: shot });
const done = await page.isVisible('#finish');
console.log(engine, { done, shots: await page.textContent('#shots'), time: await page.textContent('#time'), errors });
// The best run is saved, and its ghost is back after a reload
await page.reload();
await page.waitForTimeout(300);
const ghost = await page.evaluate(() => !document.getElementById('them').hidden);
// Swapping power-ups and courses keeps the game running
await page.click('#store'); await page.click('#carry-sticky'); await page.click('#close');
await page.click('#store'); await page.click('#carry-sticky'); await page.click('#close');
const buttons = await page.locator('.power').count(), played = [];
for (const id of ['frost-1', 'canyon-1', 'ember-1', 'moon-1', 'gale-1', 'clockwork-1', 'temple-1', 'orchard-1']) {
  await page.click('#course'); await page.click(`#courses [data-id=${id}]`);
  await settled();
  await page.mouse.move(420, 190); await page.mouse.down(); await page.mouse.move(360, 250); await page.mouse.up();
  await page.waitForTimeout(250);
  if ((await page.textContent('#shots')) === '1 shot') played.push(id);
  await page.click('#restart');
}
console.log(engine, { buttons, played });
// Unlock Speed, upgrade it, buy a perk, and hit a fast shot
await page.evaluate(() => localStorage.setItem('golf-race:wallet', '{"coins":400}'));
await page.reload();
await page.click('#store');
for (const id of ['unlock-speed', 'open-speed', 'buy-speed-recharge', 'buy-speed-strength', 'perk-speed-2', 'close']) await page.click('#' + id);
await page.click('#speed');
await page.mouse.move(420, 190); await page.mouse.down(); await page.mouse.move(360, 250); await page.mouse.up();
await page.waitForTimeout(250);
const speed = (await page.getAttribute('#speed', 'class')).includes('cooling') && (await page.getAttribute('#speed', 'aria-pressed')) === 'true'; // recharging, and free on the next shot
console.log(engine, { speed, coins: await page.evaluate(() => JSON.parse(localStorage.getItem('golf-race:wallet')).coins) });
// A bot race has to start from a real tap, and take a shot after GO
await page.reload();
await page.click('#modes [data-id=easy]');
await page.click('#start', { timeout: 5000 });
await page.waitForSelector('#stage[data-ready=true]', { timeout: 15000 });
await page.mouse.move(420, 190); await page.mouse.down(); await page.mouse.move(330, 280); await page.mouse.up();
await page.waitForTimeout(300);
const raced = (await page.textContent('#shots')) === '1 shot';
console.log(engine, { raced, ghost });
console.log(engine, { errors });
await browser.close();
if (!speed || buttons !== 2 || played.length !== 8 || !raced || !ghost || !done || errors.length) process.exit(1);
