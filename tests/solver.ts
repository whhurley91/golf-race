import { orchard } from '../src/sim/level';
import { Run } from '../src/game/run';
import type { Input } from '../src/sim/world';

/** Beam search over shots, without power-ups. `allow` rejects resting spots that are off the wanted route. */
export function solve(allow: (x: number, y: number) => boolean, think = 0, width = 14) {
  let beam: Input[][] = [[]];
  let win: Run | null = null, winDepth = 99;
  for (let depth = 0; depth < 14; depth++) {
    const next: { inputs: Input[]; x: number; tick: number }[] = [];
    for (const base of beam) for (let a = 0; a < 14; a++) for (let p = 0; p < 6; p++) {
      const run = new Run(orchard);
      for (const i of base) { while (run.world.tick < i.t) run.step(); run.act(i); }
      while (run.started && run.world.state !== 'rest' && run.world.state !== 'done') run.step();
      if (run.started) for (let i = 0; i < think * 240; i++) run.step();
      const ang = 0.08 + a * 0.095, v = 9 + p * 5;
      if (run.world.onGreen) { const i = a * 6 + p; if (i > 35) continue; run.act({ k: 'putt', v: (run.world.x < 160 ? 1 : -1) * (1 + i * 0.45) }); }
      else run.act({ k: 'shot', vx: Math.cos(ang) * v, vy: Math.sin(ang) * v });
      let ok = true;
      const w = run.world;
      for (let i = 0; i < 240 * 14 && w.state !== 'rest' && w.state !== 'done'; i++) {
        run.step();
        if (w.state === 'splash' || !allow(w.x, w.y)) { ok = false; break; }
      }
      if (!ok) continue;
      if (w.state === 'done') { if (!win || w.tick < win.world.tick) win = run; }
      else if (w.state === 'rest') next.push({ inputs: run.inputs, x: w.x, tick: w.tick });
    }
    if (win && winDepth === 99) winDepth = depth;
    if (depth > winDepth) return win; // one extra shot can still be quicker
    next.sort((p, q) => q.x - q.tick / 240 * 2 - (p.x - p.tick / 240 * 2));
    const seen = new Set<number>();
    beam = next.filter((n) => { const k = Math.round(n.x); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, width).map((n) => n.inputs);
  }
  return win;
}
export const inMesaSpan = (x: number) => x > 104 && x < 145;
export const viaTop = (x: number, y: number) => !(inMesaSpan(x) && y < 9);
export const viaTunnel = (x: number, y: number) => !(inMesaSpan(x) && y > 9);
