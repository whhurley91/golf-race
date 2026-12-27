import { describe, expect, it } from 'vitest';
import { canyon, ember, levels, moon, orchard, type Level } from '../src/sim/level';
import { BASIC, HZ, POWERS, World, type Kit, type Power } from '../src/sim/world';
import { Race } from '../src/game/race';
import { play } from './human';
import { solve } from './solver';

const flat: Level = {
  id: 't', name: 't', look: 'autumn', route: [[0, 0], [9, 0]], trees: [], signs: [], tee: [0, 0.5], cup: { x0: 900, x1: 901, y: 0 }, water: [],
  bounds: { x0: -300, x1: 300, y0: -20 }, solids: [{ points: [[-300, 0], [300, 0], [300, -10], [-300, -10]], mats: { 0: 'grass' } }],
};
const top = Object.fromEntries(POWERS.map((p) => [p, { recharge: 240, strength: 5 }])) as Kit;
const at = (x: number, kit = BASIC) => new World(flat, [x, 0.5], kit);
/** Distance to the first landing, and to where it stops. */
const fly = (use: Power[], kit = BASIC) => {
  const w = at(0, kit); w.apply({ k: 'shot', vx: 16, vy: 16, with: use });
  let land = 0;
  while (w.state === 'move') { w.step(); if (!land && w.tick > 20 && w.touching) land = w.x; }
  return { land, stop: w.x };
};
const run = (ws: World[], ticks: number) => { for (let i = 0; i < ticks; i++) { for (const w of ws) w.step(); World.collide(ws); } };

describe('new power-ups', () => {
  it('Float carries further, and further still when upgraded, but only until it lands', () => {
    expect(fly(['float']).land).toBeGreaterThan(fly([]).land * 1.15);
    expect(fly(['float'], top).land).toBeGreaterThan(fly(['float']).land * 1.15);
    const w = at(0); w.apply({ k: 'shot', vx: 10, vy: 10, with: ['float'] });
    expect(w.floating).toBe(true); while (w.state === 'move') w.step(); expect(w.floating).toBe(false);
  });
  it('Heavy stops soon after landing', () => {
    const a = fly(['heavy']), b = fly([]);
    expect(a.land).toBeCloseTo(b.land, 5); expect(a.stop - a.land).toBeLessThan((b.stop - b.land) * 0.6);
  });
  it('a Heavy ball ploughs on through, and is hard to push afterwards', () => {
    const hit = (use: Power[]) => { const a = at(0), b = at(5); a.apply({ k: 'shot', vx: 24, vy: 1, with: use }); let peak = 0; for (let i = 0; i < 120; i++) { run([a, b], 1); peak = Math.max(peak, b.vx); } return { a: a.x, b: peak }; };
    expect(hit(['heavy']).b).toBeGreaterThan(hit([]).b * 1.3);
    const shoved = (use: Power[]) => { const a = at(-9), b = at(0); b.apply({ k: 'shot', vx: 0, vy: 4, with: use }); run([a, b], HZ * 3); const x = b.x; a.apply({ k: 'shot', vx: 26, vy: 1 }); run([a, b], HZ * 5); return b.x - x; };
    expect(shoved(['heavy'])).toBeLessThan(shoved([]) * 0.6);
  });
  it('Blast shoves balls in reach, harder up close, and leaves the rest alone', () => {
    const me = at(0), near = at(2), left = at(-4), far = at(12), ws = [me, near, left, far];
    expect(me.apply({ k: 'blast' })).toBe(true); World.collide(ws);
    expect(near.vx).toBeGreaterThan(-left.vx); expect(left.vx).toBeLessThan(-3); expect(near.vy).toBeGreaterThan(3);
    expect([far.state, me.state, me.x]).toEqual(['rest', 'rest', 0]);
    expect(me.apply({ k: 'blast' })).toBe(false); // recharging
    run(ws, HZ * 6);
    expect(ws.every((w) => w.ready)).toBe(true); expect(near.x).toBeGreaterThan(6);
  });
  it('Blast pops a moving ball up without counting as a shot', () => {
    const w = at(0); w.apply({ k: 'shot', vx: 10, vy: 2 }); for (let i = 0; i < 30; i++) w.step();
    expect(w.apply({ k: 'blast' })).toBe(true); expect([w.vy > 8, w.shots]).toEqual([true, 1]);
  });
  it('one that is still recharging is not used, and the shot still goes', () => {
    const w = at(0); w.apply({ k: 'shot', vx: 2, vy: 2, with: ['float'] }); const wait = w.cooling('float');
    while (!w.ready) w.step();
    expect(w.apply({ k: 'shot', vx: 2, vy: 2, with: ['float'] })).toBe(true);
    expect(w.floating).toBe(false); expect(w.cooling('float')).toBeLessThan(wait);
  });
});

describe('new courses', () => {
  for (const level of [canyon, ember, moon]) it(`${level.name} can be finished without power-ups`, () => {
    const r = solve(level, () => true, 1.5, 6);
    expect(r?.world.state).toBe('done');
  }, 90000);
  it('ordinary shots rarely end in water or space', () => {
    for (const level of [canyon, ember, moon]) {
      const shots = Array.from({ length: 15 }, (_, i) => play(level, i + 1).log).flat();
      expect(shots.filter((s) => s.wet).length / shots.length).toBeLessThan(0.18);
    }
  }, 60000);
  it('putts drop as easily on the moon as anywhere', () => {
    const drops = (level: Level) => {
      let n = 0;
      for (let v = 1; v <= 18; v += 0.5) {
        const w = new World(level); w.x = level.cup.x0 - 5; w.y = level.cup.y + 1.2; w.state = 'move';
        while (!w.ready) w.step();
        w.apply({ k: 'putt', v }); while (w.state === 'move') w.step();
        if (w.x > level.cup.x0 && w.x < level.cup.x1) n++;
      }
      return n;
    };
    expect(drops(moon)).toBeGreaterThan(drops(orchard) * 0.8);
  });
  it('nothing escapes any course, even with everything upgraded', () => {
    for (const level of levels) for (let i = 0; i < 40; i++) {
      const w = new World(level, level.tee, top); const over = () => w.state === 'done'; let s = i * 7919 + 1; const rnd = () => (s = (s * 48271) % 2147483647) / 2147483647;
      for (let n = 0; n < 12 && !over(); n++) {
        const a = 0.2 + rnd() * 2.7;
        if (w.onGreen) w.apply({ k: 'putt', v: rnd() * 36 - 18 }); else w.apply({ k: 'shot', vx: Math.cos(a) * 34, vy: Math.sin(a) * 34, with: ['rocket', 'float', ...(rnd() < 0.3 ? ['sticky' as const] : [])] });
        let t = 0; while (!w.ready && !over() && t++ < HZ * 40) { if (t < HZ * 3 && t % 90 === 60) { w.apply({ k: 'blast' }); w.apply({ k: 'arm', p: 'rocket' }); w.apply({ k: 'boost' }); } w.step(); }
        expect(w.ready || over()).toBe(true);
        if (over()) break;
        expect(w.x).toBeGreaterThan(level.bounds.x0 - 1); expect(w.x).toBeLessThan(level.bounds.x1 + 1); expect(w.y).toBeGreaterThan(level.bounds.y0);
      }
    }
  }, 60000);
  it('bots use their favourites, and Juno never blasts on Easy', () => {
    const used = (skill: 'easy' | 'hard') => { const seen = new Set<string>(); for (let k = 1; k < 6; k++) { const r = new Race(canyon, skill, k * 99); while (r.order.length < 3 && r.tick < HZ * 120) { r.step(); for (const q of r.racers) for (const e of q.world.fx.splice(0)) if (['float', 'heavy', 'blast'].includes(e.k)) seen.add(q.name + e.k); } } return seen; };
    expect([...used('hard')].sort()).toEqual(['Junoblast', 'Mossheavy', 'Pipfloat']);
    expect(used('easy').has('Junoblast')).toBe(false);
  }, 60000);
});
