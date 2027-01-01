import { expect, it } from 'vitest';
import { clockwork, gale, moverAt, temple, type Level } from '../src/sim/level';
import { Race } from '../src/game/race';
import { loadBest, preview, Replay, Run, saveBest } from '../src/game/run';
import { World } from '../src/sim/world';
import { play } from './human';

const drop = (l: Level, x: number, y: number) => { const w = new World(l); w.x = x; w.y = y; w.state = 'move'; return w; };
const until = (w: World, ok: () => boolean, max = 240 * 12) => { for (let i = 0; i < max && !ok(); i++) w.step(); return ok(); };
const lift = clockwork.movers![1], raft = clockwork.movers![0];

it('a ball comes to rest on a moving platform and rides it', () => {
  for (const [m, x, y] of [[raft, 28.5, 2], [lift, 80, 3]] as const) {
    const w = drop(clockwork, x, y);
    expect(until(w, () => w.ready)).toBe(true);
    const [ox, oy] = moverAt(m, w.clock), at = [w.x - ox, w.y - oy];
    let far = 0;
    for (let i = 0; i < 240 * m.period; i++) {
      w.step();
      const [a, b] = moverAt(m, w.clock);
      expect(w.x - a).toBeCloseTo(at[0], 6); expect(w.y - b).toBeCloseTo(at[1], 6);
      far = Math.max(far, Math.hypot(a, b));
    }
    expect(far).toBeGreaterThan(7.5);
    expect(w.ready).toBe(true);
  }
});
it('a ball lost from a platform comes back to that platform, wherever it is by then', () => {
  const w = drop(clockwork, 28.5, 2);
  until(w, () => w.ready);
  const from = w.x - moverAt(raft, w.clock)[0];
  w.apply({ k: 'shot', vx: -9, vy: 3 });
  expect(until(w, () => w.state === 'splash')).toBe(true);
  expect(until(w, () => w.ready)).toBe(true);
  expect(w.x - moverAt(raft, w.clock)[0]).toBeCloseTo(from, 6);
});
it('the aiming dots match a shot from a moving platform', () => {
  const w = drop(clockwork, 28.5, 2);
  until(w, () => w.ready);
  const shot = { k: 'shot', vx: 9, vy: 14 } as const, dots = preview(w, shot);
  expect(dots.length).toBeGreaterThan(4);
  w.apply(shot);
  for (const [x, y] of dots) { for (let i = 0; i < 14; i++) w.step(); expect(Math.hypot(w.x - x, w.y - y)).toBeLessThan(1e-6); }
});
it('wind carries a ball up, and a headwind shortens a shot', () => {
  const calm = { ...gale, wind: [] }, top = (l: Level) => { const w = drop(l, 37, 2); w.vy = 6; let y = 0; for (let i = 0; i < 480; i++) { w.step(); y = Math.max(y, w.y); } return y; };
  expect(top(gale)).toBeGreaterThan(top(calm) + 8);
  const far = (l: Level) => { const w = drop(l, 76, 15); w.vx = 16; for (let i = 0; i < 150; i++) w.step(); return w.x; };
  expect(far(gale)).toBeLessThan(far(calm) - 1.5);
});
it('no shot bobs about in an updraft for long', () => {
  for (const [l, x, y] of [[gale, 30, -2], [gale, 180, 9], [temple, 95, 1]] as const) for (let a = 10; a < 170; a += 5) for (const v of [16, 24, 33]) {
    const w = drop(l, x, y);
    until(w, () => w.ready);
    w.apply({ k: 'shot', vx: Math.cos((a * Math.PI) / 180) * v, vy: Math.sin((a * Math.PI) / 180) * v });
    expect(until(w, () => w.state !== 'move', 240 * 12)).toBe(true);
  }
});
it('a portal sends a ball to its other end', () => {
  for (const p of temple.portals!) {
    const w = drop(temple, p.from[0], p.from[1]);
    w.step();
    expect([w.x, w.y]).toEqual(p.to);
    expect(w.fx.filter((e) => e.k === 'warp')).toHaveLength(2);
    expect(until(w, () => w.ready)).toBe(true);
    expect(w.y).toBeGreaterThan(p.from[1]); // never a step back
  }
});
it('a run over moving platforms replays exactly and can be saved', () => {
  const run = new Run(clockwork);
  for (const [vx, vy] of [[16, 9], [13, 15], [16, 12], [14, 20], [-4, 9]]) {
    run.act({ k: 'shot', vx, vy });
    for (let i = 0; i < 240 * 9 && !(run.world.ready && i > 9); i++) run.step();
  }
  const again = new Replay(clockwork, run.inputs);
  while (again.world.tick < run.world.tick) again.step();
  expect([again.world.x, again.world.y, again.world.shots]).toEqual([run.world.x, run.world.y, run.world.shots]);
  const kept: Record<string, string> = {}, store = { getItem: (k: string) => kept[k] ?? null, setItem: (k: string, v: string) => { kept[k] = v; } };
  saveBest(store, clockwork, { ticks: 5, shots: 1, inputs: run.inputs });
  expect(loadBest(store, clockwork)).toBeNull(); // not a finished run
});
it('a ball that can never settle is given back', () => {
  const trap: Level = { ...temple, portals: [{ from: [20, 5], to: [20, 9], r: 2, out: [0, -4] }], solids: [temple.solids[0]] };
  const w = new World(trap); // falls through the same portal for ever
  w.x = 20; w.y = 8; w.state = 'move';
  expect(until(w, () => w.ready, 240 * 30)).toBe(true);
  expect([w.x, w.y]).toEqual(temple.tee);
});
it('two balls share a moving platform without being thrown off', () => {
  const a = drop(clockwork, 80, 3), b = drop(clockwork, 80.4, 4.2);
  for (let i = 0; i < 240 * 20; i++) { a.step(); b.step(); World.collide([a, b]); }
  for (const w of [a, b]) { expect(w.state).toBe('rest'); expect(w.y - moverAt(lift, w.clock)[1]).toBeGreaterThan(1.5); }
});
for (const l of [gale, clockwork, temple]) it(`ordinary shots on ${l.name} rarely get lost, and it is longer than the short courses`, () => {
  const runs = Array.from({ length: 10 }, (_, i) => play(l, i + 1)), log = runs.flatMap((r) => r.log);
  expect(runs.every((r) => r.done)).toBe(true);
  expect(log.filter((s) => s.wet).length / log.length).toBeLessThan(0.2);
  expect(log.length / runs.length).toBeGreaterThan(5.5);
}, 90000);
it('a race on moving platforms plays out the same every time', () => {
  const go = () => { const r = new Race(clockwork, 'hard', 5); for (let i = 0; i < 240 * 15; i++) r.step(); return r.racers.map((q) => [q.world.x, q.world.y]); };
  expect(go()).toEqual(go());
}, 60000);
