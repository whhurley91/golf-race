import { expect, it } from 'vitest';
import { orchard } from '../src/sim/level';
import { World } from '../src/sim/world';
import { preview } from '../src/game/run';
import { dragToShot } from '../src/view/aim';

it('dragging back and down shoots forward and up; tiny drags cancel; power tops out', () => {
  const s = dragToShot(-60, 60)!;
  expect(s.vx).toBeGreaterThan(0); expect(s.vy).toBeGreaterThan(0);
  expect(dragToShot(5, 5)).toBeNull();
  expect(dragToShot(-900, 0)!.power).toBe(1);
});
it('the aiming dots match where the ball really goes', () => {
  const w = new World(orchard), pts = preview(w, 18, 20);
  w.apply({ k: 'shot', vx: 18, vy: 20 });
  for (const p of pts) { for (let i = 0; i < 14; i++) w.step(); expect([w.x, w.y]).toEqual(p); }
  expect(pts.length).toBeGreaterThan(8);
});
