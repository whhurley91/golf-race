// Plays the built game with real drags: node tests/browser.mjs <chromium|webkit> [screenshot.png]
// The drags are a known finishing run, so ending anywhere else means the physics or controls differ here.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const [engine = 'chromium', shot] = process.argv.slice(2);
const browser = await createRequire(import.meta.url)('playwright')[engine].launch();
const page = await browser.newPage({ viewport: { width: 844, height: 390 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(pathToFileURL('dist/index.html').href);
for (const [dx, dy, wait] of [[-110, 130, 3000], [-90, 120, 5600], [-50, 130, 2900], [-130, 60, 3300], [-130, 0, 2200]]) { // the last is a putt
  await page.mouse.move(420, 190); await page.mouse.down();
  await page.mouse.move(420 + dx, 190 + dy); await page.mouse.up();
  await page.waitForTimeout(wait);
}
if (shot) await page.screenshot({ path: shot });
const done = await page.isVisible('#finish');
console.log(engine, { done, shots: await page.textContent('#f-shots'), time: await page.textContent('#time'), errors });
await browser.close();
if (!done || errors.length) process.exit(1);
