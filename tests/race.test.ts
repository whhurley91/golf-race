import { describe, expect, it } from 'vitest';
import { levels, type Level } from '../src/sim/level';
import { HZ, PHYS, World } from '../src/sim/world';
import { Race } from '../src/game/race';
import type { Skill } from '../src/game/bot';

const flat: Level = {
  id: 't', name: 't', look: 'autumn', route: [[0, 0], [9, 0]], trees: [], signs: [], tee: [0, 0.5], cup: { x0: 900, x1: 901, y: 0 }, water: [],
  bounds: { x0: -100, x1: 100, y0: -20 }, solids: [{ points: [[-100, 0], [100, 0], [100, -10], [-100, -10]], mats: { 0: 'grass' } }],
};
const at = (x: number, y = 0.5, l = flat) => new World(l, [x, y]);
const run = (ws: World[], ticks: number) => { for (let i = 0; i < ticks; i++) { for (const w of ws) w.step(); World.collide(ws); } };

describe('balls colliding', () => {
  it('a hard hit knocks a resting ball away, and its owner has to wait', () => {
    const a = at(0), b = at(5);
    a.apply({ k: 'shot', vx: 24, vy: 1 });
    let knocked = false;
    for (let i = 0; i < 200 && !knocked; i++) { run([a, b], 1); knocked = b.state === 'move'; }
    expect(knocked).toBe(true);
    expect(b.vx).toBeGreaterThan(a.vx);
    expect(b.apply({ k: 'shot', vx: 9, vy: 9 })).toBe(false);
    run([a, b], HZ * 6);
    expect(b.x).toBeGreaterThan(8); expect(b.ready).toBe(true); expect(b.shots).toBe(0);
  });
  it('a gentle touch leaves a resting ball alone', () => {
    const a = at(3.95), b = at(5);
    a.apply({ k: 'shot', vx: 1, vy: 0 }); a.vx = 0.7;
    run([a, b], HZ * 2);
    expect([b.x, b.state, a.state]).toEqual([5, 'rest', 'rest']);
  });
  it('balls never overlap for long or get stuck, even dropped on top of each other', () => {
    const ws = [at(0), at(1.01), at(2.02), at(0.5, 4), at(1.01, 6), at(0, 9)];
    for (const w of ws.slice(3)) w.state = 'move';
    run(ws, HZ * 12);
    for (const w of ws) { expect(w.state).toBe('rest'); expect(w.y).toBeGreaterThan(0.45); }
    ws.forEach((a, i) => ws.slice(i + 1).forEach((b) => expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(2 * PHYS.r - 0.05)));
  });
  it('a ball knocked into water comes back to where it was resting', () => {
    const l = { ...flat, water: [{ x0: 7, x1: 90, y: 1 }] }, a = at(0, 0.5, l), b = at(5, 0.5, l);
    a.apply({ k: 'shot', vx: 30, vy: 1 });
    let wet = false;
    for (let i = 0; i < HZ * 8; i++) { run([a, b], 1); wet ||= b.state === 'splash'; }
    expect(wet).toBe(true); expect(b.x).toBeLessThan(6.2); expect(b.ready).toBe(true);
  });
  it('two balls returned to the same spot ease apart', () => {
    const ws = [at(3), at(3)]; run(ws, HZ * 3);
    expect(Math.abs(ws[0].x - ws[1].x)).toBeGreaterThan(0.95);
    expect(ws.every((w) => w.ready)).toBe(true);
  });
});

describe('racing bots', () => {
  it('nobody can hit before GO', () => {
    const r = new Race(levels[0], 'easy', 1);
    expect(r.act({ k: 'shot', vx: 9, vy: 9 })).toBe(false);
    for (let i = 0; i < 3 * HZ; i++) r.step();
    expect(r.racers.every((q) => q.world.shots === 0)).toBe(true);
    expect(r.act({ k: 'shot', vx: 9, vy: 9 })).toBe(true);
  });
  for (const level of levels) it(`finish ${level.name}, and harder bots are quicker`, () => {
    const typical = (skill: Skill) => {
      const times: number[] = [];
      for (let seed = 1; seed <= 5; seed++) {
        const r = new Race(level, skill, seed * 101);
        while (r.order.length < 3 && r.tick < HZ * 240) r.step();
        expect(r.order.length).toBe(3);
        times.push(...r.order.map((q) => q.finish! / HZ));
      }
      return times.sort((a, b) => a - b)[7];
    };
    const [e, m, h] = (['easy', 'medium', 'hard'] as const).map(typical);
    expect(e).toBeGreaterThan(m); expect(m).toBeGreaterThan(h);
  }, 90000);
});
