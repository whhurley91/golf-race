import type { Level } from '../src/sim/level';
import { World } from '../src/sim/world';

/** Share of reasonable shots (15-65 degrees, 50-100% power, no power-ups) hit from x that end up dry and past `beyond`. */
export function crossing(level: Level, x: number, y: number, beyond: number) {
  let ok = 0, all = 0;
  for (let a = 15; a <= 65; a += 5) for (let p = 0.5; p <= 1.001; p += 0.1) {
    const w = new World(level); w.x = x; w.y = y;
    const r = (a * Math.PI) / 180, v = 34 * p;
    w.apply({ k: 'shot', vx: Math.cos(r) * v, vy: Math.sin(r) * v });
    let wet = false;
    for (let i = 0; i < 4000 && w.state !== 'rest' && w.state !== 'done'; i++) { w.step(); if (w.state === 'splash') { wet = true; break; } }
    all++; if (!wet && w.x > beyond) ok++;
  }
  return ok / all;
}
