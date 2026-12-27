import '@fontsource/lilita-one/400.css';
import './style.css';
import { clock, loadBest, preview, Replay, Run, saveBest, type Best } from './game/run';
import { Race } from './game/race';
import type { Skill } from './game/bot';
import { buy, loadWallet, MAX, price, racePrize, RECHARGE, rechargeTicks, saveWallet, soloPrize } from './game/wallet';
import { levels, progress } from './sim/level';
import { HZ, type Action, type Power } from './sim/world';
import { DEAD, dragToShot, FULL } from './view/aim';
import { Scene } from './view/scene';
import { beep, chime, play, sound, unlock } from './view/sound';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const store = (() => { try { return localStorage; } catch { return undefined; } })();
const canvas = $<HTMLCanvasElement>('stage');
let level = (() => { try { return levels.find((l) => l.id === store?.getItem('golf-race:course')); } catch { return undefined; } })() ?? levels[0];
const scene = new Scene(canvas, level);

let best: Best | null = loadBest(store, level);
let run = new Run(level);
let ghost: Replay | null = null;
let drag: { id: number; x0: number; y0: number; x: number; y: number; /** Has been outside the cancel circle. */ left?: boolean } | null = null;
/** 'solo' races your ghost; the rest race bots. */
type Mode = 'solo' | Skill;
const MODES: [Mode, string][] = [['solo', 'Solo'], ['easy', 'Easy bots'], ['medium', 'Medium'], ['hard', 'Hard']];
let mode: Mode = (() => { try { return MODES.find(([m]) => m === store?.getItem('golf-race:mode'))?.[0]; } catch { return undefined; } })() ?? 'easy';
let race: Race | null = null;
const POWERS = ['sticky', 'rocket'] as const;
let wallet = loadWallet(store);
/** Power-ups to use on the next shot. */
const queue = new Set<Power>();
/** In bot races: the course is set up, waiting for Start race. */
let waiting = false;
let finished = false, acc = 0, last = performance.now(), noteUntil = 0;

function choose(id: string) {
  level = levels.find((l) => l.id === id) ?? levels[0];
  try { store?.setItem('golf-race:course', level.id); } catch { /* not remembered */ }
  best = loadBest(store, level);
  scene.setLevel(level);
  restart();
}
const me = () => race?.racers[0].world ?? run.world;
const act = (a: Action) => (race ? race.act(a) : run.act(a));
function pick(m: Mode) {
  mode = m;
  try { store?.setItem('golf-race:mode', m); } catch { /* not remembered */ }
  restart();
}
function restart(go = false) {
  const recharge = rechargeTicks(wallet);
  if (!(waiting && go)) queue.clear(); // tapping Start race keeps what you queued
  $('shop').hidden = true;
  run = new Run(level, recharge);
  race = mode === 'solo' ? null : new Race(level, mode, Math.floor(Math.random() * 1e9), recharge);
  waiting = !!race && !go;
  ghost = race ? null : best && new Replay(level, best.inputs, best.recharge);
  drag = null; finished = false; acc = 0; noteUntil = 0;
  $('finish').hidden = true;
  for (const b of $('courses').querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.id === level.id));
  for (const b of $('modes').querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.id === mode));
  lastCount = 4;
  scene.reset(me());
  if (import.meta.env.DEV) Object.assign(window, { golf: { world: me(), race } });
}
function note(text: string, ms = 1300) { $('note').textContent = text; noteUntil = performance.now() + ms; }
/** Tapping a power-up queues it for the next shot, even while it recharges; tapping again takes it back.
 *  A charged Rocket fires at once if the ball is moving. Touching the course itself never uses one. */
function arm(p: Power) {
  unlock();
  const w = me();
  if (finished) return;
  if (p === 'rocket' && w.state === 'move' && !w.cooling('rocket')) { fireRocket(); return; }
  if (queue.delete(p)) { if (p === 'sticky' && w.armed === 'sticky') act({ k: 'arm', p }); return; }
  queue.add(p);
  note(w.cooling(p) ? `${p === 'sticky' ? 'Sticky' : 'Rocket'} queued: used once it recharges` : p === 'sticky' ? 'Next shot sticks where it lands' : 'Rocket fires with your next shot');
}
const rocketReady = () => queue.has('rocket') && !me().cooling('rocket') && !me().onGreen;
function fireRocket() {
  // Arming Rocket would replace a Sticky waiting for the next shot; armSticky puts it back
  act({ k: 'arm', p: 'rocket' }); act({ k: 'boost' });
}
/** Keeps a queued Sticky armed as soon as it's charged. */
function armSticky() {
  const w = me();
  if (queue.has('sticky') && w.armed !== 'sticky' && !w.cooling('sticky') && (!race || race.going)) act({ k: 'arm', p: 'sticky' });
}

canvas.addEventListener('pointerdown', (e) => {
  unlock();
  if (drag) { drag = null; note('Shot cancelled', 900); return; } // a second finger
  if (finished || e.button > 0) return;
  if (waiting) { note('Tap Start race when you are ready'); return; }
  if (!me().ready) { note('Wait for the ball to stop', 900); return; }
  drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY };
  try { canvas.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
});
canvas.addEventListener('pointermove', (e) => { if (drag?.id === e.pointerId) { drag.x = e.clientX; drag.y = e.clientY; } });
canvas.addEventListener('pointerup', (e) => {
  if (drag?.id !== e.pointerId) return;
  const s = shotFrom(e.clientX, e.clientY); drag = null;
  if (!s) return;
  if (race && !race.going) { note('Wait for GO!', 900); return; }
  const putt = s.action.k === 'putt', rocket = !putt && rocketReady();
  armSticky();
  const sticky = me().armed === 'sticky';
  if (!act(s.action) || putt) return;
  if (sticky) queue.delete('sticky');
  if (rocket) { queue.delete('rocket'); fireRocket(); }
});
canvas.addEventListener('pointercancel', (e) => { if (drag?.id === e.pointerId) drag = null; });
const shotFrom = (x: number, y: number) => drag && dragToShot(x - drag.x0, y - drag.y0, me().onGreen, Math.min(FULL, Math.min(innerWidth, innerHeight) * 0.42));

$('sticky').onclick = () => arm('sticky');
$('rocket').onclick = () => arm('rocket');
$('again').onclick = $('start').onclick = () => { unlock(); restart(true); };
$('restart').onclick = () => { unlock(); restart(); };
$('sound').onclick = () => { sound.on = !sound.on; unlock(); $('sound').setAttribute('aria-pressed', String(sound.on)); };
for (const l of levels) {
  const b = document.createElement('button');
  b.textContent = l.name; b.dataset.id = l.id; b.onclick = () => { unlock(); choose(l.id); };
  $('courses').append(b);
}
for (const [m, label] of MODES) {
  const b = document.createElement('button');
  b.textContent = label; b.dataset.id = m; b.onclick = () => { unlock(); pick(m); };
  $('modes').append(b);
}
for (const b of document.querySelectorAll<HTMLElement>('.open-shop')) b.onclick = () => { unlock(); drawShop(); $('shop').hidden = false; $('close').focus({ preventScroll: true }); };
// Before a run starts, set it up again so the upgrade counts straight away
$('close').onclick = () => { $('shop').hidden = true; if (!finished) restart(); };
for (const p of POWERS) $(`buy-${p}`).onclick = () => {
  const w = buy(wallet, p);
  if (w) { wallet = w; saveWallet(store, w); chime(); drawShop(); }
};
$('next').onclick = () => { unlock(); choose(levels[(levels.indexOf(level) + 1) % levels.length].id); };
addEventListener('keydown', (e) => {
  if (e.repeat || !$('shop').hidden) return;
  if (e.key === 'r') restart();
  if (e.key === 'Enter' && waiting && document.activeElement?.tagName !== 'BUTTON') restart(true);
  if (e.key === '1') arm('sticky');
  if (e.key === '2') arm('rocket');
});
addEventListener('contextmenu', (e) => e.preventDefault());

function earn(n: number) {
  wallet = { ...wallet, coins: wallet.coins + n };
  saveWallet(store, wallet);
  $('earned').textContent = `+${n}`;
  showCoins();
}
function showCoins() { for (const n of document.querySelectorAll('.coins')) n.textContent = String(wallet.coins); }
function drawShop() {
  showCoins();
  for (const p of POWERS) {
    const lv = wallet.levels[p], cost = price(wallet, p), b = $<HTMLButtonElement>(`buy-${p}`);
    $(`lv-${p}`).textContent = lv === MAX ? 'Top level' : `Level ${lv} of ${MAX}`;
    $(`gain-${p}`).textContent = cost === null ? `Recharges in ${RECHARGE[p][lv - 1]} s` : `Recharge ${RECHARGE[p][lv - 1]} s, next ${RECHARGE[p][lv]} s`;
    b.textContent = cost === null ? 'Done' : String(cost);
    b.classList.toggle('coin', cost !== null);
    b.disabled = cost === null || cost > wallet.coins;
    b.setAttribute('aria-label', cost === null ? `${p} is at the top level` : `Upgrade ${p} for ${cost} coins`);
  }
}
const PLACE = ['1st', '2nd', '3rd', '4th'];
let lastCount = 4;
function showCard() {
  setTimeout(() => { if (finished) { $('finish').hidden = false; $('again').focus({ preventScroll: true }); } }, 700);
}
function finishRace(r: Race) {
  finished = true; drag = null;
  const place = r.order.indexOf(r.racers[0]);
  $('f-title').textContent = place === 0 ? 'You won!' : `${PLACE[place]} place`;
  $('again').textContent = 'Race again';
  if (mode !== 'solo') earn(racePrize(mode, place));
  $('next').textContent = `Play ${levels[(levels.indexOf(level) + 1) % levels.length].name}`;
  $('solo-result').hidden = true; $('standings').hidden = false;
  showStandings(r);
  showCard();
}
/** Refreshed as the bots behind you come in. */
function showStandings(r: Race) {
  const list = r.standings(), key = r.order.length + ':' + list.length;
  if ($('standings').dataset.key === key && !$('finish').hidden) return;
  $('standings').dataset.key = key;
  $('standings').replaceChildren(...list.map((q) => {
    const li = document.createElement('li'), dot = document.createElement('i'), name = document.createElement('span'), time = document.createElement('span');
    dot.style.background = q.color; name.textContent = q.name; time.textContent = q.finish === null ? 'Still playing' : clock(q.finish);
    if (!q.bot) li.className = 'you';
    li.append(dot, name, time);
    return li;
  }));
}
function finish() {
  finished = true; drag = null;
  $('solo-result').hidden = false; $('standings').hidden = true; $('again').textContent = 'Go again';
  const { tick, shots } = run.world, old = best;
  const isBest = !old || tick < old.ticks;
  if (isBest) { best = { ticks: tick, shots, inputs: run.inputs, recharge: { ...run.world.recharge } }; saveBest(store, level, best); }
  earn(soloPrize(isBest));
  $('f-title').textContent = !old ? 'In the hole!' : isBest ? 'New best!' : 'In the hole!';
  $('next').textContent = `Play ${levels[(levels.indexOf(level) + 1) % levels.length].name}`;
  $('f-time').textContent = clock(tick);
  $('f-shots').textContent = String(shots);
  $('f-best').textContent = clock(best!.ticks);
  $('f-diff').textContent = !old ? 'Your ghost is saved. Race it next time.'
    : tick === old.ticks ? 'Dead level with your ghost.'
    : `${(Math.abs(tick - old.ticks) / HZ).toFixed(2)} s ${isBest ? 'faster than' : 'behind'} your ghost.`;
  showCard();
}

const set = (id: string, text: string) => { const n = $(id); if (n.textContent !== text) n.textContent = text; };
function hud(now: number) {
  canvas.dataset.ready = String(!waiting && !finished && (race ? race.going : true) && me().ready); // read by tests/browser.mjs
  const ring = $('cancel');
  ring.hidden = !drag;
  if (drag) {
    const out = Math.hypot(drag.x - drag.x0, drag.y - drag.y0) >= DEAD;
    drag.left ||= out;
    ring.style.transform = `translate(${drag.x0}px, ${drag.y0}px)`;
    ring.classList.toggle('on', drag.left && !shotFrom(drag.x, drag.y));
  }
  const w = me();
  set('time', clock(race ? (race.racers[0].finish ?? race.tick) : w.tick)); set('shots', `${w.shots} ${w.shots === 1 ? 'shot' : 'shots'}`);
  const at = (b: { x: number; y: number }) => `${progress(level, b.x, b.y) * 100}%`;
  $('me').style.left = at(w);
  $('setup').hidden = $('store').hidden = race ? !waiting : run.started;
  $('start').hidden = !waiting;
  const count = race && !waiting ? Math.ceil(race.countdown / HZ) : 0;
  if (race && !waiting && count !== lastCount) { lastCount = count; beep(count === 0); }
  set('count', count ? String(count) : race && !waiting && race.tick < HZ * 0.7 ? 'GO!' : '');
  race?.racers.forEach((r, i) => { if (i) { $(`bot${i}`).style.left = at(r.world); $(`bot${i}`).style.background = r.color; } });
  $('rivals').hidden = !race;
  if (race && finished) showStandings(race);
  $('them').hidden = !ghost; if (ghost) $('them').style.left = at(ghost.world);
  for (const p of ['sticky', 'rocket'] as const) {
    const b = $<HTMLButtonElement>(p);
    const left = w.cooling(p);
    b.classList.toggle('cooling', left > 0); b.style.setProperty('--left', String(left / w.recharge[p]));
    set(`${p}-s`, left ? String(Math.ceil(left / HZ)) : ''); b.classList.toggle('live', p === 'rocket' && !left && w.state === 'move'); b.setAttribute('aria-pressed', String(queue.has(p)));
  }
  const tip = now < noteUntil ? null
    : w.onGreen && w.state === 'rest' && !drag ? 'Putter: drag sideways, then let go'
    : waiting ? ''
    : race ? (w.shots === 0 && !drag ? 'Drag back anywhere, then let go' : '')
    : !run.started && !drag ? 'Drag back anywhere, then let go' : '';
  if (tip !== null) set('note', tip);
  $('note').hidden = !$('note').textContent;
}

function frame(now: number) {
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000)); last = now; // time in the background doesn't count
  acc += dt * HZ;
  for (; acc >= 1; acc--) {
    if (race) {
      if (waiting) continue;
      race.step(); // carries on behind the finish screen, so the standings fill in
      const { x, y } = me();
      for (const r of race.racers) for (const e of r.world.fx.splice(0)) {
        scene.react(e, !r.bot);
        // Rivals are quieter the further away they are
        const loud = r.bot ? 0.5 * Math.max(0, 1 - Math.hypot(e.x - x, e.y - y) / 30) : 1;
        if (loud > 0.03 && !finished) play(e, loud); else if (!r.bot) play(e);
      }
      if (!finished && race.racers[0].finish !== null) finishRace(race);
      continue;
    }
    if (finished) continue;
    run.step(); if (run.started) ghost?.step();
    for (const e of run.world.fx.splice(0)) { scene.react(e); play(e); }
    if (run.world.state === 'done') finish();
  }
  armSticky();
  if (drag && !me().ready) { drag = null; note('You got knocked!', 1100); }
  const s = drag && shotFrom(drag.x, drag.y);
  scene.draw(dt, me(), ghost?.world ?? null, race?.racers.slice(1) ?? [], {
    aim: s && !finished ? { pts: preview(me(), s.action, rocketReady()), power: s.power, ready: me().ready } : null,
    look: s?.look ?? 0,
  });
  if (ghost) ghost.world.fx.length = 0;
  hud(now);
  requestAnimationFrame(frame);
}
showCoins();
restart();
requestAnimationFrame(frame);

// Offline play for the Home Screen version only: not in the store apps, a preview frame or development
if (import.meta.env.PROD && 'serviceWorker' in navigator && window.top === window && !('Capacitor' in window) && /^http/.test(location.protocol)) {
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(() => { /* plays fine online */ });
}
