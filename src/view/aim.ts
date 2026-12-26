import { PHYS } from '../sim/world';

/** Pixels of drag for a full-power shot, and the smallest drag that counts as a shot. */
export const FULL = 150, DEAD = 14;

/** Drag in screen pixels (y down) to shot velocity (y up). Null means the drag is too short, so it cancels. */
export function dragToShot(dx: number, dy: number, full = FULL): { vx: number; vy: number; power: number } | null {
  const len = Math.hypot(dx, dy);
  if (len < DEAD) return null;
  const power = Math.min(1, len / full), v = Math.max(3, power * PHYS.maxShot);
  return { vx: (-dx / len) * v, vy: (dy / len) * v, power };
}
