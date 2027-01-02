import { expect, it } from 'vitest';
import { orchard, type Level } from '../src/sim/level';
import { preview, Replay, Run } from '../src/game/run';
import { HZ, PERK, PHYS, POWERS, STARTER, TUNED, World, type Kit, type Power } from '../src/sim/world';

const flat = (cup = 900): Level => ({
  id: 't', name: 't', look: 'autumn', route: [[0, 0], [9, 0]], trees: [], signs: [], tee: [0, 0.5], cup: { x0: cup, x1: cup + 1.6, y: 0 }, water: [], bounds: { x0: -300, x1: 300, y0: -20 },
  solids: [{ points: [[-300, 0], [cup, 0], [cup, -1.6], [cup + 1.6, -1.6], [cup + 1.6, 0], [cup + 300, 0], [cup + 300, -10], [-300, -10]], mats: { 0: 'grass', 4: 'grass' } }],
});
const kit = (p: Power, perk?: number): Kit => ({ ...STARTER, [p]: { ...STARTER[p], perk } });
const hit = (use: Power[], k = STARTER, l = flat(), vx = 14, vy = 14) => { const w = new World(l, l.tee, k); w.apply({ k: 'shot', vx, vy, with: use }); return w; };
const stop = (w: World) => { let n = 0; while (w.state === 'move' && n++ < HZ * 30) w.step(); return w; };
const ready = (w: World) => { while (!w.ready) w.step(); return w; };
const top = (w: World) => { let y = 0; while (w.state === 'move') { w.step(); y = Math.max(y, w.y); } return y; };

it('Speed ends up in the same place, sooner, and quicker still when upgraded', () => {
  const a = stop(hit([])), b = stop(hit(['speed'])), c = stop(hit(['speed'], { ...STARTER, speed: { ...STARTER.speed, strength: 5, amount: TUNED.speed.amount[4] } }));
  expect(b.x).toBeCloseTo(a.x, 9); expect(c.x).toBeCloseTo(a.x, 9);
  expect(b.tick).toBeLessThan(a.tick * 0.55); expect(c.tick).toBeLessThan(b.tick * 0.8);
  expect([b.fast, a.ready]).toEqual([0, false]);
});
it('Magnet pulls in a shot that would have missed, and does nothing far away', () => {
  const near = flat(30), miss = [20.5, 21, 21.5, 22].map((v) => v / Math.SQRT2);
  const holed = (use: Power[]) => miss.filter((v) => stop(hit(use, STARTER, near, v, v)).state === 'done').length;
  expect(holed([])).toBeLessThan(holed(['magnet'])); expect(holed(['magnet'])).toBeGreaterThan(2);
  expect(stop(hit(['magnet'])).x).toBe(stop(hit([])).x);
});
it('Speed and Magnet work on putts; Sticky waits for a shot', () => {
  const run = (use: Power[]) => { const w = new World(orchard); w.x = orchard.cup.x0 - 8; w.y = orchard.cup.y + 1; w.state = 'move'; ready(w); expect(w.onGreen).toBe(true); w.apply({ k: 'putt', v: 5, with: use }); const t = w.tick; stop(w); return { t: w.tick - t, x: w.x, w }; };
  expect(run(['speed']).t).toBeLessThan(run([]).t * 0.7); expect(run(['speed']).x).toBeCloseTo(run([]).x, 9);
  expect([run([]).w.state, run(['magnet']).w.state]).toEqual(['rest', 'done']);
  expect(run(['sticky']).w.cooling('sticky')).toBe(0);
});
it('Springboard makes the shot after sticking harder; Double grip sticks twice for one charge', () => {
  const next = (n?: number) => { const w = ready(hit(['sticky'], kit('sticky', n))); w.apply({ k: 'shot', vx: 10, vy: 10 }); return w; };
  expect(next(1).vx / next().vx).toBeCloseTo(PERK.spring, 6);
  const w = next(2); expect(w.primed).toEqual([]); while (w.state === 'move') w.step();
  const plain = next(); while (plain.state === 'move') plain.step();
  expect(w.x).toBeLessThan(plain.x - 1);
  ready(w); w.apply({ k: 'shot', vx: 10, vy: 10 }); const x = w.x; expect(stop(w).x - x).toBeCloseTo(plain.x - ready(hit(['sticky'])).x, 1); // the third is ordinary
});
it('Double burst gives one more, smaller burst; Lift-off goes higher', () => {
  const w = hit(['rocket'], kit('rocket', 1)), v = w.vx;
  expect([w.second, w.apply({ k: 'boost' }), w.second, w.apply({ k: 'boost' })]).toEqual([true, true, false, false]);
  expect(w.vx - v).toBeLessThan(PHYS.boostVx * 0.9); expect(hit(['rocket']).apply({ k: 'boost' })).toBe(false);
  expect(top(hit(['rocket'], kit('rocket', 2)))).toBeGreaterThan(top(hit(['rocket'])) * 1.2);
});
it('Tailwind carries Float further; Soft landing stops it sooner', () => {
  const plain = stop(hit(['float'])).x;
  expect(stop(hit(['float'], kit('float', 1))).x).toBeGreaterThan(plain * 1.1);
  expect(stop(hit(['float'], kit('float', 2))).x).toBeLessThan(plain * 0.95);
});
it('Shockwave shoves a neighbour on landing; Heavyweight lasts two shots', () => {
  const shoved = (n?: number) => { const a = hit(['heavy'], kit('heavy', n)), b = new World(flat(), [10, 0.5]) /* lands at about 13 */, x = b.x; for (let i = 0; i < HZ * 6; i++) { a.step(); b.step(); World.collide([a, b]); } return Math.abs(b.x - x); };
  expect(shoved()).toBeLessThan(0.5); expect(shoved(1)).toBeGreaterThan(2);
  const w = ready(hit(['heavy'], kit('heavy', 2))); w.apply({ k: 'shot', vx: 5, vy: 5 }); expect(w.heavy).toBe(true);
  ready(w); w.apply({ k: 'shot', vx: 5, vy: 5 }); expect(w.heavy).toBe(false);
});
it('Big pop goes higher; Daze keeps rivals waiting', () => {
  const pop = (n?: number) => { const w = hit([], kit('blast', n)); w.apply({ k: 'blast' }); return w.vy; };
  expect(pop(1)).toBeGreaterThan(pop() + 3);
  const wait = (n?: number) => { const a = new World(flat(), [0, 0.5], kit('blast', n)), b = new World(flat(), [3, 0.5]); a.apply({ k: 'blast' }); World.collide([a, b]); ready(b); return b.tick; };
  expect(wait(2) - wait()).toBe(HZ);
});
it('Quick start skips the pause; Double time covers two shots; Second chance recharges sooner', () => {
  expect(stop(hit(['speed'], kit('speed', 1))).ready).toBe(true);
  const w = ready(hit(['speed'], kit('speed', 2))); w.apply({ k: 'shot', vx: 5, vy: 5 }); expect(w.fast).toBe(2);
  expect(stop(hit(['magnet'], kit('magnet', 1))).cooling('magnet')).toBeLessThan(stop(hit(['magnet'])).cooling('magnet') / 2);
});
it('with every power-up and perk, dots match the shot, runs replay exactly, and nothing gets stuck', () => {
  for (const n of [1, 2]) {
    const k = Object.fromEntries(POWERS.map((p) => [p, { recharge: HZ, strength: 5, amount: TUNED[p].amount[4], perk: n }])) as Kit, run = new Run(orchard, k), over = () => run.world.state === 'done';
    for (let i = 0; i < 8 && !over(); i++) {
      const a = run.world.onGreen ? { k: 'putt' as const, v: 4, with: ['speed', 'magnet'] as Power[] } : { k: 'shot' as const, vx: 9, vy: 13, with: POWERS.filter((p) => p !== 'blast' && (i % 2 || p !== 'sticky')) };
      const dots = preview(run.world, a);
      expect(run.act(a)).toBe(true);
      for (const d of run.world.onGreen ? [] : dots) { for (let j = 0; j < 14; j++) run.step(); expect(Math.hypot(run.world.x - d[0], run.world.y - d[1])).toBeLessThan(1e-9); }
      run.act({ k: 'boost' });
      for (let t = 0; t < HZ * 32 && !(run.world.ready && t > HZ) && !over(); t++) run.step();
      expect(run.world.ready || over()).toBe(true);
    }
    const again = new Replay(orchard, JSON.parse(JSON.stringify(run.inputs)), JSON.parse(JSON.stringify(k)));
    while (again.world.tick < run.world.tick) again.step();
    expect([again.world.x, again.world.y]).toEqual([run.world.x, run.world.y]);
  }
});
