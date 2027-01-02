import { progress, type Level } from '../sim/level';
import { HZ, World, type Action, type Power } from '../sim/world';

export type Skill = 'easy' | 'medium' | 'hard';
/** angle: aiming error in degrees. power: error as a share. wait: seconds before hitting, on top of planning. */
const SKILL: Record<Skill, { angle: number; power: number; wait: number }> = {
  easy: { angle: 6.5, power: 0.1, wait: 2.6 },
  medium: { angle: 4, power: 0.06, wait: 1.3 },
  hard: { angle: 1.8, power: 0.025, wait: 0.3 },
};
interface Plan { a: Action; use?: Power; boostAt?: number; value: number }
const TRIES = 110, SHORTLIST = 6, RECHECKS = 3;

const withPower = (a: Action, use?: Power): Action => (a.k === 'shot' && use ? { ...a, with: [use] } : a);

/** Plays one ball by the same rules as a person. It tries out a few shots per tick, so planning never stalls a frame. */
export class Bot {
  private plans: Plan[] = [];
  private checks = 0;
  private hitAt = -1;
  private boostAt = -1;
  private stuck = 0;
  private from = 0;
  private seed: number;
  private skill: { angle: number; power: number; wait: number };

  constructor(private level: Level, readonly world: World, skill: Skill, seed: number, handicap = 1, readonly favourite: Power = 'sticky') {
    const s = SKILL[skill];
    this.skill = { angle: s.angle * handicap, power: s.power * handicap, wait: s.wait * handicap };
    this.seed = (Math.abs(Math.floor(seed)) % 2147483646) + 1;
  }

  step() {
    const w = this.world;
    if (w.state === 'move' && w.tick === this.boostAt) { w.apply({ k: 'arm', p: 'rocket' }); w.apply({ k: 'boost' }); }
    if (w.state !== 'rest') { this.plans = []; this.checks = 0; this.hitAt = -1; return; }
    if (this.hitAt < 0) {
      this.hitAt = w.tick + Math.round((this.skill.wait * (0.6 + this.rnd() * 0.8) + 0.3) * HZ);
      // With moving platforms, plan for the moment of the shot, and allow time to finish planning
      if (this.level.movers) this.hitAt = Math.max(this.hitAt, w.tick + 2 * (TRIES + SHORTLIST * RECHECKS) + 20);
      const now = progress(this.level, w.x, w.y);
      this.stuck = now - this.from < 0.02 ? this.stuck + 1 : 0;
      this.from = now;
    }
    if (w.tick % 2) return;
    if (this.plans.length < TRIES) { this.plans.push(this.idea()); if (this.plans.length === TRIES) this.shortlist(); return; }
    if (this.checks < SHORTLIST * RECHECKS) {
      // Prefer shots that still work when slightly mishit
      const p = this.plans[Math.floor(this.checks++ / RECHECKS)];
      p.value += this.value(this.roll({ ...p, a: this.mishit(p.a) }));
      return;
    }
    if (w.tick < this.hitAt || !w.ready) return;
    const best = this.plans.slice(0, SHORTLIST).reduce((p, q) => (q.value > p.value ? q : p));
    if (w.apply(withPower(this.mishit(best.a), best.use))) this.boostAt = best.boostAt ? w.tick + best.boostAt : -1;
    this.plans = []; this.checks = 0; this.hitAt = -1;
  }

  /** Blast isn't part of a shot, so a bot that likes it uses Speed for those. */
  private get shotFavourite(): Power { return this.favourite === 'blast' ? 'speed' : this.favourite; }
  private rnd() { return (this.seed = (this.seed * 48271) % 2147483647) / 2147483647; }
  /** Random, usually small, between -1.5 and 1.5. */
  private bell() { return this.rnd() + this.rnd() + this.rnd() - 1.5; }

  private idea(): Plan {
    const w = this.world;
    if (w.onGreen) {
      const { x0, x1 } = this.level.cup, dir = w.x < (x0 + x1) / 2 ? 1 : -1;
      return this.rate({ a: { k: 'putt', v: dir * (1 + this.rnd() * 15) * (this.rnd() < 0.05 ? -1 : 1) }, value: 0 });
    }
    const angle = 0.12 + this.rnd() * 2.9, v = 10 + this.rnd() * 24, extra = this.rnd();
    const p: Plan = { a: { k: 'shot', vx: Math.cos(angle) * v, vy: Math.sin(angle) * v }, value: 0 };
    if (extra < 0.15 && !w.cooling('rocket')) p.boostAt = 40 + Math.floor(this.rnd() * 200);
    else if (extra < 0.25 && !w.cooling('sticky')) p.use = 'sticky';
    else if (extra < 0.45 && !w.cooling(this.shotFavourite)) p.use = this.shotFavourite;
    return this.rate(p);
  }
  private rate(p: Plan) {
    // After a few wasted shots, take more chances instead of repeating the same one
    p.value = this.value(this.roll(p)) + this.bell() * 0.1 * Math.min(3, this.stuck);
    return p;
  }
  private shortlist() {
    this.plans.sort((p, q) => q.value - p.value);
  }
  private roll(p: Plan) {
    const w = this.world.copy(Math.max(0, this.hitAt - this.world.tick));
    w.apply(withPower(p.a, p.use));
    while (w.state === 'move' && w.tick < HZ * 12) {
      if (w.tick === p.boostAt) { w.apply({ k: 'arm', p: 'rocket' }); w.apply({ k: 'boost' }); }
      w.step();
    }
    return w;
  }
  private value(w: World) {
    if (w.state === 'done') return 1.3;
    if (w.state === 'splash') return -0.2;
    return progress(this.level, w.x, w.y) - (w.tick / HZ) * 0.004;
  }
  private mishit(a: Action): Action {
    const off = this.bell() * 2 * this.skill.power, m = 1 + off;
    if (a.k === 'putt') return { k: 'putt', v: a.v * (1 + off * 0.4) };
    if (a.k !== 'shot') return a;
    const d = (this.bell() * 2 * this.skill.angle * Math.PI) / 180, c = Math.cos(d) * m, s = Math.sin(d) * m;
    return { k: 'shot', vx: a.vx * c - a.vy * s, vy: a.vx * s + a.vy * c };
  }
}
