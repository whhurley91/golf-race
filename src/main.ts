import '@fontsource/lilita-one/400.css';
import './style.css';
import { clock, loadBest, preview, Replay, Run, saveBest, type Best } from './game/run';
import { levels, progress } from './sim/level';
import { HZ, PHYS, type Power } from './sim/world';
import { dragToShot, FULL } from './view/aim';
import { Scene } from './view/scene';
import { play, sound, unlock } from './view/sound';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const store = (() => { try { return localStorage; } catch { return undefined; } })();
const canvas = $<HTMLCanvasElement>('stage');
let level = (() => { try { return levels.find((l) => l.id === store?.getItem('golf-race:course')); } catch { return undefined; } })() ?? levels[0];
const scene = new Scene(canvas, level);

let best: Best | null = loadBest(store, level);
let run = new Run(level);
let ghost: Replay | null = null;
let drag: { id: number; x0: number; y0: number; x: number; y: number } | null = null;
let finished = false, acc = 0, last = performance.now(), noteUntil = 0;

function choose(id: string) {
  level = levels.find((l) => l.id === id) ?? levels[0];
  try { store?.setItem('golf-race:course', level.id); } catch { /* not remembered */ }
  best = loadBest(store, level);
  scene.setLevel(level);
  restart();
}
function restart() {
  run = new Run(level);
  ghost = best && new Replay(level, best.inputs);
  drag = null; finished = false; acc = 0; noteUntil = 0;
  $('finish').hidden = true;
  for (const b of $('courses').querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.id === level.id));
  scene.reset(run.world);
  if (import.meta.env.DEV) Object.assign(window, { golf: run });
}
function note(text: string, ms = 1300) { $('note').textContent = text; noteUntil = performance.now() + ms; }
/** Sticky is armed before a shot. Rocket fires straight from its button, and only while the ball is moving,
 *  so touching the course can never move a ball in flight. */
function arm(p: Power) {
  unlock();
  const w = run.world;
  if (p === 'sticky') { run.act({ k: 'arm', p }); return; }
  if (w.cooling('rocket') || finished) return;
  if (w.state !== 'move') { note('Tap Rocket while the ball is moving'); return; }
  if (w.armed !== 'rocket') run.act({ k: 'arm', p });
  run.act({ k: 'boost' });
}

canvas.addEventListener('pointerdown', (e) => {
  unlock();
  if (drag || finished || e.button > 0) return; // a second finger is ignored
  if (!run.world.ready) { note('Wait for the ball to stop', 900); return; }
  drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY };
  try { canvas.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
});
canvas.addEventListener('pointermove', (e) => { if (drag?.id === e.pointerId) { drag.x = e.clientX; drag.y = e.clientY; } });
canvas.addEventListener('pointerup', (e) => {
  if (drag?.id !== e.pointerId) return;
  const s = shotFrom(e.clientX, e.clientY); drag = null;
  if (s) run.act(s.action);
});
canvas.addEventListener('pointercancel', (e) => { if (drag?.id === e.pointerId) drag = null; });
const shotFrom = (x: number, y: number) => drag && dragToShot(x - drag.x0, y - drag.y0, run.world.onGreen, Math.min(FULL, Math.min(innerWidth, innerHeight) * 0.42));

$('sticky').onclick = () => arm('sticky');
$('rocket').onclick = () => arm('rocket');
$('again').onclick = $('restart').onclick = () => { unlock(); restart(); };
$('sound').onclick = () => { sound.on = !sound.on; unlock(); $('sound').setAttribute('aria-pressed', String(sound.on)); };
for (const l of levels) {
  const b = document.createElement('button');
  b.textContent = l.name; b.dataset.id = l.id; b.onclick = () => { unlock(); choose(l.id); };
  $('courses').append(b);
}
$('next').onclick = () => { unlock(); choose(levels[(levels.indexOf(level) + 1) % levels.length].id); };
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.key === 'r') restart();
  if (e.key === '1') arm('sticky');
  if (e.key === '2') arm('rocket');
});
addEventListener('contextmenu', (e) => e.preventDefault());

function finish() {
  finished = true; drag = null;
  const { tick, shots } = run.world, old = best;
  const isBest = !old || tick < old.ticks;
  if (isBest) { best = { ticks: tick, shots, inputs: run.inputs }; saveBest(store, level, best); }
  $('f-title').textContent = !old ? 'In the hole!' : isBest ? 'New best!' : 'In the hole!';
  $('next').textContent = `Play ${levels[(levels.indexOf(level) + 1) % levels.length].name}`;
  $('f-time').textContent = clock(tick);
  $('f-shots').textContent = String(shots);
  $('f-best').textContent = clock(best!.ticks);
  $('f-diff').textContent = !old ? 'Your ghost is saved. Race it next time.'
    : tick === old.ticks ? 'Dead level with your ghost.'
    : `${(Math.abs(tick - old.ticks) / HZ).toFixed(2)} s ${isBest ? 'faster than' : 'behind'} your ghost.`;
  setTimeout(() => { if (finished) { $('finish').hidden = false; $('again').focus({ preventScroll: true }); } }, 700);
}

const set = (id: string, text: string) => { const n = $(id); if (n.textContent !== text) n.textContent = text; };
function hud(now: number) {
  const w = run.world;
  set('time', clock(w.tick)); set('shots', `${w.shots} ${w.shots === 1 ? 'shot' : 'shots'}`);
  const at = (b: { x: number; y: number }) => `${progress(level, b.x, b.y) * 100}%`;
  $('me').style.left = at(w);
  $('courses').hidden = run.started;
  $('them').hidden = !ghost; if (ghost) $('them').style.left = at(ghost.world);
  for (const p of ['sticky', 'rocket'] as const) {
    const b = $<HTMLButtonElement>(p);
    const left = w.cooling(p);
    b.disabled = left > 0; b.style.setProperty('--left', String(left / PHYS.cooldown[p]));
    set(`${p}-s`, left ? String(Math.ceil(left / HZ)) : ''); b.classList.toggle('live', p === 'rocket' && w.state === 'move'); b.setAttribute('aria-pressed', String(w.armed === p));
  }
  const tip = now < noteUntil ? null
    : w.armed === 'sticky' && w.state === 'rest' && !w.onGreen ? 'Next shot sticks where it lands'
    : w.onGreen && w.state === 'rest' && !drag ? 'Putter: drag sideways, then let go'
    : !run.started && !drag ? 'Drag back anywhere, then let go' : '';
  if (tip !== null) set('note', tip);
  $('note').hidden = !$('note').textContent;
}

function frame(now: number) {
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000)); last = now; // time in the background doesn't count
  acc += dt * HZ;
  for (; acc >= 1; acc--) {
    if (finished) continue;
    run.step(); if (run.started) ghost?.step();
    for (const e of run.world.fx.splice(0)) { scene.react(e); play(e); }
    if (run.world.state === 'done') finish();
  }
  const s = drag && shotFrom(drag.x, drag.y);
  scene.draw(dt, run.world, ghost?.world ?? null, {
    aim: s && !finished ? { pts: preview(run.world, s.action), power: s.power, ready: run.world.ready } : null,
    look: s?.look ?? 0,
  });
  if (ghost) ghost.world.fx.length = 0;
  hud(now);
  requestAnimationFrame(frame);
}
restart();
requestAnimationFrame(frame);

// Offline play for the Home Screen version only: not in the store apps, a preview frame or development
if (import.meta.env.PROD && 'serviceWorker' in navigator && window.top === window && !('Capacitor' in window) && /^http/.test(location.protocol)) {
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(() => { /* plays fine online */ });
}
