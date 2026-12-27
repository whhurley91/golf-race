import '@fontsource/lilita-one/400.css';
import './style.css';
import { clock, loadBest, preview, Replay, Run, saveBest, type Best } from './game/run';
import { Race } from './game/race';
import type { Skill } from './game/bot';
import { levels, progress } from './sim/level';
import { HZ, PHYS, type Action, type Power } from './sim/world';
import { dragToShot, FULL } from './view/aim';
import { Scene } from './view/scene';
import { beep, play, sound, unlock } from './view/sound';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const store = (() => { try { return localStorage; } catch { return undefined; } })();
const canvas = $<HTMLCanvasElement>('stage');
let level = (() => { try { return levels.find((l) => l.id === store?.getItem('golf-race:course')); } catch { return undefined; } })() ?? levels[0];
const scene = new Scene(canvas, level);

let best: Best | null = loadBest(store, level);
let run = new Run(level);
let ghost: Replay | null = null;
let drag: { id: number; x0: number; y0: number; x: number; y: number } | null = null;
/** 'solo' races your ghost; the rest race bots. */
type Mode = 'solo' | Skill;
const MODES: [Mode, string][] = [['solo', 'Solo'], ['easy', 'Easy bots'], ['medium', 'Medium'], ['hard', 'Hard']];
let mode: Mode = (() => { try { return MODES.find(([m]) => m === store?.getItem('golf-race:mode'))?.[0]; } catch { return undefined; } })() ?? 'easy';
let race: Race | null = null;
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
  run = new Run(level);
  race = mode === 'solo' ? null : new Race(level, mode, Math.floor(Math.random() * 1e9));
  waiting = !!race && !go;
  ghost = race ? null : best && new Replay(level, best.inputs);
  drag = null; finished = false; acc = 0; noteUntil = 0;
  $('finish').hidden = true;
  for (const b of $('courses').querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.id === level.id));
  for (const b of $('modes').querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.id === mode));
  lastCount = 4;
  scene.reset(me());
  if (import.meta.env.DEV) Object.assign(window, { golf: { world: me(), race } });
}
function note(text: string, ms = 1300) { $('note').textContent = text; noteUntil = performance.now() + ms; }
/** Sticky is armed before a shot. Rocket fires straight from its button, and only while the ball is moving,
 *  so touching the course can never move a ball in flight. */
function arm(p: Power) {
  unlock();
  const w = me();
  if (p === 'sticky') { act({ k: 'arm', p }); return; }
  if (w.cooling('rocket') || finished) return;
  if (w.state !== 'move') { note('Tap Rocket while the ball is moving'); return; }
  if (w.armed !== 'rocket') act({ k: 'arm', p });
  act({ k: 'boost' });
}

canvas.addEventListener('pointerdown', (e) => {
  unlock();
  if (drag || finished || e.button > 0) return; // a second finger is ignored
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
  act(s.action);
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
$('next').onclick = () => { unlock(); choose(levels[(levels.indexOf(level) + 1) % levels.length].id); };
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.key === 'r') restart();
  if (e.key === 'Enter' && waiting && document.activeElement?.tagName !== 'BUTTON') restart(true);
  if (e.key === '1') arm('sticky');
  if (e.key === '2') arm('rocket');
});
addEventListener('contextmenu', (e) => e.preventDefault());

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
  if (isBest) { best = { ticks: tick, shots, inputs: run.inputs }; saveBest(store, level, best); }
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
  const w = me();
  set('time', clock(race ? (race.racers[0].finish ?? race.tick) : w.tick)); set('shots', `${w.shots} ${w.shots === 1 ? 'shot' : 'shots'}`);
  const at = (b: { x: number; y: number }) => `${progress(level, b.x, b.y) * 100}%`;
  $('me').style.left = at(w);
  $('setup').hidden = race ? !waiting : run.started;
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
    b.disabled = left > 0; b.style.setProperty('--left', String(left / PHYS.cooldown[p]));
    set(`${p}-s`, left ? String(Math.ceil(left / HZ)) : ''); b.classList.toggle('live', p === 'rocket' && w.state === 'move'); b.setAttribute('aria-pressed', String(w.armed === p));
  }
  const tip = now < noteUntil ? null
    : w.armed === 'sticky' && w.state === 'rest' && !w.onGreen ? 'Next shot sticks where it lands'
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
  if (drag && !me().ready) { drag = null; note('You got knocked!', 1100); }
  const s = drag && shotFrom(drag.x, drag.y);
  scene.draw(dt, me(), ghost?.world ?? null, race?.racers.slice(1) ?? [], {
    aim: s && !finished ? { pts: preview(me(), s.action), power: s.power, ready: me().ready } : null,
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
