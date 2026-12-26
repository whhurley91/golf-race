import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { orchard, type Level, type Material } from '../src/sim/level';
import { PHYS, World } from '../src/sim/world';
import { clock, loadBest, Replay, Run, saveBest } from '../src/game/run';
import { crossing } from './forgiving';
import { solve, viaTop, viaTunnel } from './solver';

const flat = (mat: Material = 'grass'): Level => ({
  id: 't', name: 't', tee: [0, 0.5], cup: { x0: 900, x1: 901, y: 0 }, water: [],
  bounds: { x0: -100, x1: 100, y0: -20 },
  solids: [{ points: [[-100, 0], [100, 0], [100, -10], [-100, -10]], mats: { 0: mat } }],
});
const settle = (w: World, max = 240 * 20) => { let n = 0; while (w.state !== 'rest' && w.state !== 'done' && n++ < max) w.step(); return n < max; };
const shot = (w: World, vx: number, vy: number) => w.apply({ k: 'shot', vx, vy });

describe('ball', () => {
  it('comes to rest on grass, and refuses a shot until then', () => {
    const w = new World(flat());
    expect(shot(w, 12, 12)).toBe(true);
    w.step();
    expect(shot(w, 12, 12)).toBe(false);
    expect(settle(w)).toBe(true);
    expect(w.y).toBeCloseTo(0.5, 2);
    expect(w.shots).toBe(1);
  });
  it('stops much sooner in sand', () => {
    const g = new World(flat()), s = new World(flat('sand'));
    for (const w of [g, s]) { shot(w, 12, 12); settle(w); }
    expect(s.x).toBeLessThan(g.x * 0.75);
  });
  it('is launched by a pad', () => {
    const w = new World(flat('pad'));
    shot(w, 3, 3);
    let top = 0;
    for (let i = 0; i < 600; i++) { w.step(); top = Math.max(top, w.y); }
    expect(top).toBeGreaterThan(15);
  });
  it('limits shot power and ignores broken numbers', () => {
    const w = new World(flat());
    expect(shot(w, NaN, 5)).toBe(false);
    shot(w, 900, 0);
    expect(w.vx).toBeCloseTo(PHYS.maxShot);
  });
  it('returns from water to where it was hit, even on the first shot', () => {
    const l = { ...flat(), water: [{ x0: 5, x1: 90, y: 2 }] };
    const w = new World(l);
    shot(w, 12, 12);
    expect(settle(w)).toBe(true);
    expect([w.x, w.y, w.shots]).toEqual([0, 0.5, 1]);
  });
  it('never passes through the course at any angle', () => {
    for (let i = 0; i < 120; i++) {
      const w = new World(orchard), a = (i / 120) * Math.PI;
      for (let n = 0; n < 6 && w.state !== 'done'; n++) {
        w.apply({ k: 'arm', p: 'rocket' });
        shot(w, Math.cos(a + n) * 34, Math.sin(a + n) * 34);
        for (let j = 0; j < 40; j++) w.step();
        w.apply({ k: 'boost' });
        expect(settle(w)).toBe(true);
        expect(w.y).toBeGreaterThan(0);
        expect(w.x).toBeGreaterThan(-6);
        expect(w.x).toBeLessThan(174);
      }
    }
  });
});

describe('putting', () => {
  // Drops the ball gently on the real green
  const onGreen = (x: number) => { const w = new World(orchard); w.x = x; w.y = 6.6; w.state = 'move'; settle(w); return w; };
  it('swaps to the putter on the green, and only there', () => {
    const w = onGreen(150);
    expect([w.state, w.onGreen]).toEqual(['rest', true]);
    expect(shot(w, 10, 10)).toBe(false);
    expect(new World(orchard).apply({ k: 'putt', v: 8 })).toBe(false);
  });
  it('balls stop on the green rather than rolling in by themselves', () => {
    for (const x of [143, 147, 152, 156, 164]) expect(onGreen(x).state).toBe('rest');
  });
  it('rolls along the ground both ways and can be holed from each side', () => {
    for (const [x, dir] of [[144, 1], [150, 1], [156, 1], [165, -1]]) {
      let holed = 0;
      for (let v = 1; v <= 18; v += 0.5) {
        const w = onGreen(x), y = w.y; let top = 0;
        expect(w.apply({ k: 'putt', v: v * dir })).toBe(true);
        for (let i = 0; i < 60; i++) { w.step(); top = Math.max(top, w.y); }
        expect(top).toBeLessThan(y + 0.6);
        expect(settle(w)).toBe(true);
        if (w.state === 'done') holed++;
      }
      expect(holed).toBeGreaterThan(5);
      expect(holed).toBeLessThan(35); // too soft or too hard should still miss
    }
  });
  it('keeps Sticky for later when putting', () => {
    const w = onGreen(150);
    w.apply({ k: 'arm', p: 'sticky' }); w.apply({ k: 'putt', v: 6 }); settle(w);
    expect([w.stock.sticky, w.armed]).toEqual([1, 'sticky']);
    expect(w.x).toBeGreaterThan(152);
  });
});

describe('power-ups', () => {
  it('sticky stops at the first wall, once', () => {
    const l = flat(); l.solids.push({ points: [[8, 0], [8, 30], [9, 30], [9, 0]], mats: {} });
    const w = new World(l);
    expect(w.apply({ k: 'arm', p: 'sticky' })).toBe(true);
    shot(w, 20, 14);
    settle(w);
    expect(w.x).toBeCloseTo(7.5, 2);
    expect(w.y).toBeGreaterThan(2);
    expect(w.apply({ k: 'arm', p: 'sticky' })).toBe(false);
    expect(shot(w, -10, 5)).toBe(true);
    settle(w);
    expect(w.y).toBeCloseTo(0.5, 2);
  });
  it('rocket boosts only while moving, and only once', () => {
    const w = new World(flat());
    w.apply({ k: 'arm', p: 'rocket' });
    expect(w.apply({ k: 'boost' })).toBe(false);
    shot(w, 10, 10);
    for (let i = 0; i < 60; i++) w.step();
    const before = w.vx;
    expect(w.apply({ k: 'boost' })).toBe(true);
    expect(w.vx).toBeGreaterThan(before + 10);
    expect(w.apply({ k: 'boost' })).toBe(false);
  });
  it('tapping an armed power-up again puts it back', () => {
    const w = new World(flat());
    w.apply({ k: 'arm', p: 'sticky' }); w.apply({ k: 'arm', p: 'sticky' });
    expect([w.armed, w.stock.sticky]).toEqual([null, 1]);
  });
});

describe('course', () => {
  const store = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m }; };
  const top = solve(viaTop, 1.5), tunnel = solve(viaTunnel, 1.5);
  it('can be finished by both routes, and the shortcut is quicker', () => {
    console.log('top', top && [clock(top.world.tick), top.world.shots], 'tunnel', tunnel && [clock(tunnel.world.tick), tunnel.world.shots]);
    expect(top).toBeTruthy(); expect(tunnel).toBeTruthy();
    expect(tunnel!.world.tick).toBeLessThan(top!.world.tick - 120);
  });
  it('water can be cleared with ordinary shots, no power-ups', () => {
    const pond = crossing(orchard, 65, 6.5, 79), tunnel = crossing(orchard, 107, 6.5, 119);
    expect(pond).toBeGreaterThan(0.4); expect(tunnel).toBeGreaterThan(0.12);
  });
  it('replays a run exactly', () => {
    const r = new Replay(orchard, JSON.parse(JSON.stringify(top!.inputs)));
    while (r.world.state !== 'done' && r.world.tick < 1e5) r.step();
    expect([r.world.tick, r.world.x, r.world.y]).toEqual([top!.world.tick, top!.world.x, top!.world.y]);
  });
  it('keeps a good save and ignores damaged, faked or outdated ones', () => {
    const s = store(), best = { ticks: top!.world.tick, shots: top!.world.shots, inputs: top!.inputs };
    expect(loadBest(s, orchard)).toBeNull();
    saveBest(s, orchard, best);
    expect(loadBest(s, orchard)).toEqual(best);
    expect(loadBest(s, { ...orchard, tee: [3, 0.5] })).toBeNull();
    const k = [...s.m.keys()][0];
    s.m.set(k, s.m.get(k)!.replace(`"ticks":${best.ticks}`, '"ticks":240'));
    expect(loadBest(s, orchard)).toBeNull();
    s.m.set(k, '{oops');
    expect(loadBest(s, orchard)).toBeNull();
    expect(loadBest(undefined, orchard)).toBeNull();
  });
});

it('physics uses no maths that can differ between devices', () => {
  const used = [...readFileSync('src/sim/world.ts', 'utf8').matchAll(/Math\.(\w+)\(/g)].map((m) => m[1]);
  expect(new Set(used)).toEqual(new Set(['round', 'sqrt']));
});
