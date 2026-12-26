import { expect, it } from 'vitest';
import { orchard } from '../src/sim/level';
import { World } from '../src/sim/world';
import { preview } from '../src/game/run';
import { dragToShot } from '../src/view/aim';

it('dragging back and down shoots forward and up; tiny drags cancel; power tops out', () => {
  const s = dragToShot(-60, 60, false)!.action as { vx: number; vy: number };
  expect(s.vx).toBeGreaterThan(0); expect(s.vy).toBeGreaterThan(0);
  expect(dragToShot(5, 5, false)).toBeNull();
  expect(dragToShot(-900, 0, false)!.power).toBe(1);
});
it('the aiming dots match where the ball really goes', () => {
  const w = new World(orchard), pts = preview(w, { k: 'shot', vx: 18, vy: 20 });
  w.apply({ k: 'shot', vx: 18, vy: 20 });
  for (const p of pts) { for (let i = 0; i < 14; i++) w.step(); expect([w.x, w.y]).toEqual(p); }
  expect(pts.length).toBeGreaterThan(8);
});
it('the putter uses only the sideways part of the drag', () => {
  expect(dragToShot(-80, 60, true)).toEqual(dragToShot(-80, -20, true));
  expect((dragToShot(-80, 0, true)!.action as { v: number }).v).toBeGreaterThan(0);
  expect((dragToShot(80, 0, true)!.action as { v: number }).v).toBeLessThan(0);
  expect(dragToShot(3, 90, true)).toBeNull();
});
