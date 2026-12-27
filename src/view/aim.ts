import { PHYS, type Action } from '../sim/world';

/** Pixels of drag for a full-power shot, and the radius of the cancel circle around where the drag began. */
export const FULL = 150, DEAD = 32;

export interface Shot { action: Action; power: number; /** -1 left to 1 right */ look: number }

/** Drag in screen pixels (y down) to a shot (y up). Null means the drag is too short, so it cancels.
 *  With the putter only the sideways part counts. */
export function dragToShot(dx: number, dy: number, putter: boolean, full = FULL): Shot | null {
  const len = putter ? Math.abs(dx) : Math.hypot(dx, dy);
  if (len < DEAD) return null;
  const power = Math.min(1, (len - DEAD) / (full - DEAD));
  // Squaring gives finer control over short putts
  if (putter) return { action: { k: 'putt', v: -Math.sign(dx) * Math.max(1.5, power * power * PHYS.maxPutt) }, power, look: -Math.sign(dx) * power };
  const v = Math.max(3, power * PHYS.maxShot), vx = (-dx / len) * v;
  return { action: { k: 'shot', vx, vy: (dy / len) * v }, power, look: Math.max(-1, Math.min(1, vx / 14)) };
}
