import type { Level } from '../sim/level';
import { BASIC, HZ, PHYS, World, type Action, type Input, type Kit } from '../sim/world';

/** One attempt. Everything that happened can be rebuilt from `inputs`. */
export class Run {
  readonly world: World;
  readonly inputs: Input[] = [];
  constructor(level: Level, kit?: Kit) { this.world = new World(level, level.tee, kit); }
  get started() { return this.world.shots > 0; }
  act(a: Action): boolean {
    const t = this.world.tick;
    if (!this.world.apply(a)) return false;
    this.inputs.push({ ...a, t } as Input);
    return true;
  }
  /** The clock waits for the first shot. */
  step() { if (this.started) this.world.step(); }
}

/** Plays stored inputs back, one tick at a time. */
export class Replay {
  readonly world: World;
  private i = 0;
  constructor(level: Level, private inputs: readonly Input[], kit?: Kit) { this.world = new World(level, level.tee, kit); }
  step() {
    while (this.i < this.inputs.length && this.inputs[this.i].t <= this.world.tick) this.world.apply(this.inputs[this.i++]);
    this.world.step();
  }
}

export const seconds = (ticks: number) => ticks / HZ;
export const clock = (ticks: number) => {
  const c = Math.floor((ticks * 100) / HZ);
  const s = Math.floor(c / 100) % 60;
  return `${Math.floor(c / 6000)}:${String(s).padStart(2, '0')}.${String(c % 100).padStart(2, '0')}`;
};

/** `kit` is what the power-ups could do at the time, so the ghost plays out the same after an upgrade. */
export interface Best { ticks: number; shots: number; inputs: Input[]; kit?: Kit }
type Store = Pick<Storage, 'getItem' | 'setItem'>;
const key = (l: Level) => `golf-race:best:${l.id}`;
// If the course or physics change, an old ghost would play out differently, so its save is dropped.
const stamp = (l: Level) => JSON.stringify([PHYS, l]).split('').reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

export function saveBest(store: Store | undefined, level: Level, best: Best) {
  try { store?.setItem(key(level), JSON.stringify({ stamp: stamp(level), ...best })); } catch { /* storage is full or blocked */ }
}

export function loadBest(store: Store | undefined, level: Level): Best | null {
  try {
    const d = JSON.parse(store?.getItem(key(level)) ?? 'null');
    if (!d || d.stamp !== stamp(level) || !Array.isArray(d.inputs) || !(d.ticks > 0)) return null;
    // Older saves hold only recharge times, or nothing
    const kit: Kit | undefined = d.kit ?? (d.recharge && { ...BASIC, sticky: { recharge: d.recharge.sticky, strength: 1 }, rocket: { recharge: d.recharge.rocket, strength: 1 } });
    // Trust a save only if replaying it really gives that time.
    const r = new Replay(level, d.inputs, kit);
    while (r.world.state !== 'done' && r.world.tick <= Math.min(d.ticks, HZ * 1800)) r.step();
    if (r.world.state !== 'done' || r.world.tick !== d.ticks) return null;
    return { ticks: d.ticks, shots: r.world.shots, inputs: d.inputs, ...(kit && { kit }) };
  } catch { return null; }
}

/** The dotted aiming line: the real physics from the ball's position up to its first contact. */
export function preview(from: World, a: Action, ticks = 170): [number, number][] {
  const w = from.copy(), putt = a.k === 'putt', { cup } = from.level;
  if (!w.apply(a)) return [];
  const pts: [number, number][] = [];
  for (let i = 1; i <= ticks; i++) {
    w.step();
    if (w.state !== 'move' || (w.touching && !putt && i > 8)) break;
    if (putt && w.x > cup.x0 && w.x < cup.x1) break; // don't give away whether it drops
    if (i % 14 === 0) pts.push([w.x, w.y]);
  }
  return pts;
}
