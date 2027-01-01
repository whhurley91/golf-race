import { expect } from 'vitest';
import type { Skill } from '../src/game/bot';
import { Race } from '../src/game/race';
import type { Level } from '../src/sim/level';
import { HZ } from '../src/sim/world';

/** Every bot finishes, and harder ones are typically quicker. */
export function checkBots(level: Level, races: number) {
  const typical = (skill: Skill) => {
    const times: number[] = [];
    for (let seed = 1; seed <= races; seed++) {
      const r = new Race(level, skill, seed * 101);
      while (r.order.length < 3 && r.tick < HZ * 240) r.step();
      expect(r.order.length).toBe(3);
      times.push(...r.order.map((q) => q.finish! / HZ));
    }
    return times.sort((a, b) => a - b)[times.length >> 1];
  };
  const [e, m, h] = (['easy', 'medium', 'hard'] as const).map(typical);
  expect(e).toBeGreaterThan(m); expect(m).toBeGreaterThan(h);
}
