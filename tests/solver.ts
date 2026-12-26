import { orchard } from '../src/sim/level';
import { Run } from '../src/game/run';
import { HZ, World, type Action } from '../src/sim/world';

/** Finds a quick run without power-ups, pausing `think` seconds before each later shot.
 *  `allow` rejects anywhere that is off the wanted route. */
export function solve(allow: (x: number, y: number) => boolean, think = 1.5, width = 12): Run | null {
  type Node = { w: World; t: number; acts: Action[] };
  let beam: Node[] = [{ w: new World(orchard), t: 0, acts: [] }], best: Node | null = null;
  for (let depth = 0; depth < 6; depth++) {
    const next: Node[] = [];
    for (const from of beam) for (const a of options(from.w)) {
      const w = from.w.copy();
      w.apply(a);
      let ok = true;
      while (w.state === 'move' && w.tick < HZ * 10 && ok) { w.step(); ok = allow(w.x, w.y); }
      if (!ok || (w.state !== 'rest' && w.state !== 'done')) continue;
      const n = { w, t: from.t + w.tick / HZ, acts: [...from.acts, a] };
      if (w.state === 'rest') next.push({ ...n, t: n.t + think });
      else if (!best || n.t < best.t) best = n;
    }
    const score = (n: Node) => n.w.x - n.t * 4, seen = new Set<number>();
    beam = next.sort((p, q) => score(q) - score(p)).filter((n) => {
      const k = Math.round(n.w.x) + (n.w.y > 10 ? 1000 : 0);
      return !seen.has(k) && !!seen.add(k);
    }).slice(0, width);
  }
  if (!best) return null;
  const run = new Run(orchard);
  best.acts.forEach((a, i) => {
    if (i) for (let n = 0; n < think * HZ; n++) run.step();
    run.act(a);
    while (run.world.state === 'move') run.step();
  });
  return run;
}
function options(w: World): Action[] {
  if (w.onGreen) return Array.from({ length: 60 }, (_, i) => ({ k: 'putt', v: (w.x < orchard.cup.x0 ? 1 : -1) * (1 + i * 0.27) }) as const);
  return Array.from({ length: 22 * 9 }, (_, i) => {
    const angle = 0.08 + Math.floor(i / 9) * 0.06, v = 10 + (i % 9) * 3;
    return { k: 'shot', vx: Math.cos(angle) * v, vy: Math.sin(angle) * v } as const;
  });
}
const inMesaSpan = (x: number) => x > 104 && x < 145;
export const viaTop = (x: number, y: number) => !(inMesaSpan(x) && y < 9);
export const viaTunnel = (x: number, y: number) => !(inMesaSpan(x) && y > 9);
