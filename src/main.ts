import '@fontsource/lilita-one/400.css';
import './style.css';
import { clock, loadBest, preview, Replay, Run, saveBest, type Best } from './game/run';
import { Race } from './game/race';
import type { Skill } from './game/bot';
import { buy, carry, kitOf, levelOf, loadWallet, MAX, perk, perkWait, PERK_COST, price, racePrize, rechargeAt, saveWallet, soloPrize, unlock as unlockPower, UNLOCK, type Track, type Wallet } from './game/wallet';
import { levels, progress } from './sim/level';
import { HZ, POWERS, type Action, type Power } from './sim/world';
import { DEAD, dragToShot, FULL } from './view/aim';
import { INFO, secs } from './view/powers';
import { drawMap, Scene } from './view/scene';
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
  const kit = kitOf(wallet);
  if (!(waiting && go)) queue.clear(); // tapping Start race keeps what you queued
  $('shop').hidden = $('picker').hidden = true;
  drawPowers();
  run = new Run(level, kit);
  race = mode === 'solo' ? null : new Race(level, mode, Math.floor(Math.random() * 1e9), kit);
  waiting = !!race && !go;
  ghost = race ? null : best && new Replay(level, best.inputs, best.kit);
  drag = null; finished = false; acc = 0; noteUntil = 0;
  $('finish').hidden = true;
  $('course-name').textContent = level.name;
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
  if (p === 'blast') { blast(); return; }
  if (p === 'rocket' && w.state === 'move' && (w.second || !w.cooling('rocket'))) { if (!w.cooling('rocket')) act({ k: 'arm', p }); act({ k: 'boost' }); return; }
  if (w.primed.includes(p) && !queue.has(p)) { note(`${INFO[p].name} is already on your next shot`); return; }
  if (queue.delete(p)) return;
  queue.add(p);
  note(w.cooling(p) ? `${INFO[p].name} queued: used once it recharges` : INFO[p].queued);
}
/** Blast goes off at once. Alone and at rest it would do nothing, so it's kept for later. */
function blast() {
  const w = me();
  if (waiting || (race && !race.going)) note('Wait for GO!', 900);
  else if (w.cooling('blast')) note('Blast is recharging', 900);
  else if (!race && w.state === 'rest') note('Blast pops you up while you are moving');
  else act({ k: 'blast' });
}
/** Queued power-ups that are charged, so the next shot will use them. */
const usable = () => [...queue].filter((p) => !me().cooling(p) && !me().primed.includes(p));
/** The only power-ups that work on a putt. */
const PUTTS: readonly Power[] = ['speed', 'magnet'];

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
  if (!act(s.action) || (s.action.k !== 'shot' && s.action.k !== 'putt')) return;
  for (const p of s.action.with ?? []) queue.delete(p);
});
canvas.addEventListener('pointercancel', (e) => { if (drag?.id === e.pointerId) drag = null; });
function shotFrom(x: number, y: number) {
  const s = drag && dragToShot(x - drag.x0, y - drag.y0, me().onGreen, Math.min(FULL, Math.min(innerWidth, innerHeight) * 0.42)), use = usable();
  if (s && s.action.k === 'shot' && use.length) s.action = { ...s.action, with: use };
  if (s && s.action.k === 'putt' && use.some((p) => PUTTS.includes(p))) s.action = { ...s.action, with: use.filter((p) => PUTTS.includes(p)) };
  return s;
}

function icon(p: Power) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24'); svg.innerHTML = INFO[p].icon; // our own constants
  return svg;
}
/** One button for each power-up being carried. */
function drawPowers() {
  $('powers').replaceChildren(...wallet.carried.map((p) => {
    const b = document.createElement('button'), left = document.createElement('b');
    b.id = p; b.className = 'power'; b.style.setProperty('--c', INFO[p].color); b.onclick = () => arm(p);
    left.id = `${p}-s`;
    b.append(icon(p), INFO[p].name, left);
    return b;
  }));
}
$('again').onclick = $('start').onclick = () => { unlock(); restart(true); };
$('restart').onclick = () => { unlock(); restart(); };
$('sound').onclick = () => { sound.on = !sound.on; unlock(); $('sound').setAttribute('aria-pressed', String(sound.on)); };
/** What makes each course different, shown on its card. */
const ABOUT: Record<string, string> = {
  'orchard-1': 'Over the top or through the tunnel', 'frost-1': 'Climb the icy ledges', 'canyon-1': 'Big gaps and a tall wall', 'ember-1': 'Race down past the lava', 'moon-1': 'Half gravity, huge jumps',
  'gale-1': 'Long: ride the wind to the islands', 'clockwork-1': 'Long: lifts and moving platforms', 'temple-1': 'Long: three floors and hidden portals',
};
function drawPicker() {
  $('courses').replaceChildren(...levels.map((l) => {
    const b = document.createElement('button'), map = document.createElement('canvas'), name = document.createElement('strong'), about = document.createElement('span'), time = document.createElement('span');
    const b0 = l === level ? best : loadBest(store, l);
    map.width = 340; map.height = 150; drawMap(map, l);
    name.textContent = l.name; about.textContent = ABOUT[l.id] ?? ''; time.textContent = b0 ? `Solo best ${clock(b0.ticks)}` : 'No solo time yet';
    b.dataset.id = l.id; b.setAttribute('aria-pressed', String(l === level)); b.onclick = () => { unlock(); choose(l.id); };
    b.append(map, name, about, time);
    return b;
  }));
}
$('course').onclick = () => { unlock(); drawPicker(); $('picker').hidden = false; $('picker-close').focus({ preventScroll: true }); $('courses').querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest' }); };
$('picker-close').onclick = () => { $('picker').hidden = true; };
for (const [m, label] of MODES) {
  const b = document.createElement('button');
  b.textContent = label; b.dataset.id = m; b.onclick = () => { unlock(); pick(m); };
  $('modes').append(b);
}
for (const b of document.querySelectorAll<HTMLElement>('.open-shop')) b.onclick = () => { unlock(); opened ??= wallet.carried[0]; drawShop(); $('shop').hidden = false; $('close').focus({ preventScroll: true }); };
// Before a run starts, set it up again so the upgrade counts straight away
$('close').onclick = () => { $('shop').hidden = true; if (!finished) restart(); };
$('next').onclick = () => { unlock(); choose(levels[(levels.indexOf(level) + 1) % levels.length].id); };
addEventListener('keydown', (e) => {
  if (e.repeat || !$('shop').hidden || !$('picker').hidden) return;
  if (e.key === 'r') restart();
  if (e.key === 'Enter' && waiting && document.activeElement?.tagName !== 'BUTTON') restart(true);
  const p = wallet.carried[Number(e.key) - 1];
  if (p) arm(p);
});
addEventListener('contextmenu', (e) => e.preventDefault());

function earn(n: number) {
  wallet = { ...wallet, coins: wallet.coins + n };
  saveWallet(store, wallet);
  $('earned').textContent = `+${n}`;
  showCoins();
}
function showCoins() { for (const n of document.querySelectorAll('.coins')) n.textContent = String(wallet.coins); }
/** Makes a purchase or a swap, if it's allowed. */
function change(w: Wallet | null, bought = true) {
  if (!w) return;
  wallet = w; saveWallet(store, w);
  drawPowers(); // the buttons must always match what's carried
  for (const p of queue) if (!w.carried.includes(p)) queue.delete(p);
  if (bought) chime();
  redrawShop();
}
function redrawShop() {
  const list = $('shop-list'), top = list.scrollTop, at = document.activeElement?.id;
  drawShop();
  list.scrollTop = top; if (at) document.getElementById(at)?.focus({ preventScroll: true });
}
/** The power-up whose upgrades are showing. */
let opened: Power | null = null;
function drawShop() {
  showCoins();
  const el = (tag: string, cls: string, text = '') => { const n = document.createElement(tag); n.className = cls; n.textContent = text; return n; };
  $('shop-list').replaceChildren(...POWERS.map((p) => {
    const { name, what, strength, perks } = INFO[p], owned = wallet.owned.includes(p), li = el('li', ''), words = el(owned ? 'button' : 'div', 'words');
    const badge = el('span', 'badge'); badge.style.background = INFO[p].color; badge.append(icon(p));
    words.append(el('strong', '', name), el('span', '', what));
    li.append(badge, words);
    if (!owned) {
      const b = el('button', 'buy coin', String(UNLOCK[p])) as HTMLButtonElement;
      b.id = `unlock-${p}`; b.disabled = wallet.coins < UNLOCK[p]; b.setAttribute('aria-label', `Unlock ${name} for ${UNLOCK[p]} coins`); b.onclick = () => change(unlockPower(wallet, p));
      li.append(b);
      return li;
    }
    const on = wallet.carried.includes(p), use = el('button', 'carry', on ? 'Carrying' : 'Carry') as HTMLButtonElement;
    use.id = `carry-${p}`; use.setAttribute('aria-pressed', String(on)); use.setAttribute('aria-label', `Carry ${name}`); use.onclick = () => change(carry(wallet, p), false);
    const tracks = el('div', 'tracks');
    for (const t of ['recharge', 'strength'] as Track[]) {
      const lv = levelOf(wallet, p, t), cost = price(wallet, p, t), b = el('button', 'buy') as HTMLButtonElement;
      const show = (n: number) => (t === 'recharge' ? `Recharge ${secs(rechargeAt(p, n))}` : strength(n));
      const next = t === 'recharge' ? secs(rechargeAt(p, lv + 1)) : strength(Math.min(MAX, lv + 1)).split(' ').at(-1)!;
      b.append(el('span', '', cost === null ? show(lv) : `${show(lv)} \u2192 ${next}`), el('em', cost === null ? '' : 'coin', cost === null ? 'Top level' : String(cost)));
      b.id = `buy-${p}-${t}`; b.disabled = cost === null || cost > wallet.coins; b.onclick = () => change(buy(wallet, p, t));
      tracks.append(b);
    }
    // Tap the power-up to see its upgrades, one at a time
    const open = opened === p, done = levelOf(wallet, p, 'recharge') + levelOf(wallet, p, 'strength') - 2, on1 = wallet.using[p];
    words.id = `open-${p}`; words.setAttribute('aria-expanded', String(open)); words.onclick = () => { opened = open ? null : p; redrawShop(); document.getElementById(`open-${p}`)?.parentElement?.scrollIntoView({ block: 'nearest' }); };
    words.append(el('small', '', `${done}/8 upgrades${on1 ? `, ${perks[on1 - 1][0]}` : ''}`));
    li.append(use);
    if (!open) return li;
    const wait = perkWait(wallet, p), choice = el('div', 'tracks perks');
    choice.append(el('p', '', wait ? `Perks unlock after ${wait} more ${wait === 1 ? 'upgrade' : 'upgrades'}` : 'Perks: buy both and swap whenever you like'));
    perks.forEach(([title, text], i) => {
      const has = wallet.perks[p]?.includes(i + 1), using = on1 === i + 1, b = el('button', 'buy perk') as HTMLButtonElement, t = el('span', '');
      t.append(el('strong', '', title), text);
      b.append(t, el('em', has ? '' : 'coin', has ? (using ? 'In use' : 'Use') : String(PERK_COST)));
      b.id = `perk-${p}-${i + 1}`; b.setAttribute('aria-pressed', String(using)); b.disabled = !has && (wait > 0 || wallet.coins < PERK_COST);
      b.onclick = () => change(perk(wallet, p, i + 1), !has);
      choice.append(b);
    });
    li.append(tracks, choice);
    return li;
  }));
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
  if (mode !== 'solo') earn(racePrize(mode, place, level.pay));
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
  if (isBest) { best = { ticks: tick, shots, inputs: run.inputs, kit: run.world.kit }; saveBest(store, level, best); }
  earn(soloPrize(isBest, level.pay));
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
  for (const p of wallet.carried) {
    const b = $<HTMLButtonElement>(p);
    const left = w.cooling(p);
    b.classList.toggle('cooling', left > 0); b.style.setProperty('--left', String(left / w.kit[p].recharge));
    set(`${p}-s`, left ? String(Math.ceil(left / HZ)) : ''); b.classList.toggle('live', w.state === 'move' && ((p === 'rocket' && w.second) || ((p === 'rocket' || p === 'blast') && !left))); b.setAttribute('aria-pressed', String(queue.has(p) || w.primed.includes(p)));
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
  if (drag && !me().ready) { drag = null; note('You got knocked!', 1100); }
  const s = drag && shotFrom(drag.x, drag.y);
  scene.draw(dt, me(), ghost?.world ?? null, race?.racers.slice(1) ?? [], {
    aim: s && !finished ? { pts: preview(me(), s.action), power: s.power, ready: me().ready } : null,
    look: s?.look ?? 0, clock: race ? race.tick : me().tick,
    glow: queue.has('sticky') || me().primed.includes('sticky') ? 'sticky' : queue.size || me().primed.length ? 'other' : null,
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
