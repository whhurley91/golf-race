import { progress, type Level } from '../src/sim/level';
import { HZ, World, type Action } from '../src/sim/world';

/** A pretend player without power-ups: picks sensible shots, then misses the aim a little. Not a game bot. */
export function play(level: Level, seed: number, { angle = 4, power = 0.06, think = 2.5 } = {}) {
  let r = seed * 7919 + 1;
  const rnd = () => (r = (r * 48271) % 2147483647) / 2147483647, bell = () => rnd() + rnd() + rnd() - 1.5;
  const turn = (a: Action): Action => {
    if (a.k === 'putt') return { k: 'putt', v: a.v * (1 + bell() * 2 * power) };
    if (a.k !== 'shot') return a;
    const d = (bell() * 2 * angle * Math.PI) / 180, m = 1 + bell() * 2 * power, c = Math.cos(d) * m, s = Math.sin(d) * m;
    return { k: 'shot', vx: a.vx * c - a.vy * s, vy: a.vx * s + a.vy * c };
  };
  const roll = (w: World, a: Action) => {
    const n = w.copy(log.length ? think * HZ : 0); n.apply(a);
    while (n.state === 'move' && n.tick < HZ * 20) n.step();
    return n;
  };
  const value = (w: World) => w.state === 'done' ? 1.3 : w.state === 'splash' ? -0.2 : progress(level, w.x, w.y);
  let w = new World(level), time = 0;
  const log: { x: number; y: number; to: number; gain: number; wet: boolean }[] = [];
  while (w.state !== 'done' && log.length < 40) {
    const options: Action[] = [];
    if (w.onGreen) for (let v = 1.5; v <= 18; v += 0.75) options.push({ k: 'putt', v }, { k: 'putt', v: -v });
    else for (let a = 0.15; a < 3; a += 0.12) for (let v = 10; v <= 34; v += 4) options.push({ k: 'shot', vx: Math.cos(a) * v, vy: Math.sin(a) * v });
    const top = options.map((a) => ({ a, v: value(roll(w, a)) })).sort((p, q) => q.v - p.v).slice(0, 10);
    const pick = top.map(({ a }) => { let sum = 0; for (let i = 0; i < 4; i++) sum += value(roll(w, turn(a))); return { a, v: sum }; }).sort((p, q) => q.v - p.v)[0].a;
    const n = roll(w, turn(pick)), wet = n.state === 'splash';
    log.push({ x: w.x, y: w.y, to: n.x, gain: (wet ? 0 : progress(level, n.x, n.y)) - (wet ? 0 : progress(level, w.x, w.y)), wet });
    time += n.tick / HZ + (n.state === 'done' ? 0 : think) + (wet ? 0.8 : 0);
    if (!wet) w = n;
  }
  return { done: w.state === 'done', time, log };
}
