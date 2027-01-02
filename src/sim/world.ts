import { moverAt, type Level, type Material, type Mover, type Pt, type Solid } from './level';

// Only + - * / and Math.sqrt are allowed here: those give the same bits on every device.
export const HZ = 240;
const DT = 1 / HZ;
export const PHYS = {
  version: 5, r: 0.5, gravity: 30, maxShot: 34, maxPutt: 18, maxSpeed: 60,
  splashTicks: 192, restTicks: 24, restSpeed: 0.4, readyTicks: 72,
  padVx: 9, padVy: 34, boostVx: 17, boostVy: 13,
  /** Slower contact than this doesn't move a resting ball. */
  knockSpeed: 0.8, knockBounce: 0.9,
  /** Ticks to recharge after use, before any upgrades. */
  cooldown: { sticky: 5 * HZ, rocket: 6 * HZ },
};
/** bounce: speed kept off the surface. grip: speed lost along it on impact. roll: slowing while rolling. */
const SURFACE: Record<Material, { bounce: number; grip: number; roll: number }> = {
  grass: { bounce: 0.42, grip: 0.18, roll: 9 },
  green: { bounce: 0.3, grip: 0.2, roll: 4 },
  sand: { bounce: 0, grip: 0.7, roll: 60 },
  ice: { bounce: 0.3, grip: 0.03, roll: 2.5 },
  rubber: { bounce: 0.85, grip: 0.05, roll: 9 },
  rock: { bounce: 0.5, grip: 0.1, roll: 9 },
  pad: { bounce: 0, grip: 0, roll: 0 },
};

export const POWERS = ['sticky', 'rocket', 'speed', 'float', 'magnet', 'heavy', 'blast'] as const;
export type Power = (typeof POWERS)[number];
/** Power-up numbers from before the tuning. Saved runs made with them still replay with them, so don't change these lists: change TUNED. */
export const POWER = {
  recharge: { ...PHYS.cooldown, float: 7 * HZ, heavy: 6 * HZ, blast: 9 * HZ, speed: 7 * HZ, magnet: 8 * HZ } as Record<Power, number>,
  /** How much harder a sticky shot is hit. */
  sticky: [1, 1.04, 1.08, 1.12, 1.16],
  /** How much bigger the rocket boost is. */
  rocket: [1, 1.07, 1.14, 1.21, 1.28],
  /** Share of gravity left until the ball lands. */
  float: [0.8, 0.76, 0.72, 0.68, 0.64],
  /** Weight compared with an ordinary ball. */
  heavy: [3, 3.5, 4, 4.5, 5],
  /** Reach of the blast. */
  blast: [6, 7, 8, 9, 10],
  /** How many times faster time passes for the ball. */
  speed: [1.5, 1.6, 1.7, 1.8, 1.9],
  /** How near the hole the pull begins. */
  magnet: [6, 7, 8, 9, 10],
  heavyBounce: 0.35, heavyRoll: 1.6, blastPush: 17, blastLift: 9, blastLiftStep: 1,
  magnetPull: 42, magnetDrag: 2.5,
};
/** What the power-ups do now: seconds to recharge, and an amount for each strength level. */
export const TUNED: Record<Power, { recharge: number; amount: number[] }> = {
  sticky: { recharge: 6, amount: [1, 1.03, 1.06, 1.09, 1.12] },
  rocket: { recharge: 7, amount: [0.9, 0.96, 1.02, 1.08, 1.15] },
  speed: { recharge: 5, amount: [2, 2.2, 2.4, 2.6, 2.8] },
  float: { recharge: 6, amount: [0.66, 0.62, 0.58, 0.54, 0.5] },
  magnet: { recharge: 7, amount: [10, 11.5, 13, 14.5, 16] },
  heavy: { recharge: 5, amount: [3.5, 4, 4.5, 5, 6] },
  blast: { recharge: 8, amount: [7, 8, 9, 10, 11] },
};
/** Numbers behind the perks. Runs save which perk was on, so changing one of these drops best runs made with it. */
export const PERK = { spring: 1.15, tail: 1.1, second: 0.65, liftUp: 1.6, liftAlong: 0.7, shock: 5, shockPush: 0.7, bigPop: 1.5, daze: HZ, longArm: 1.4, softBounce: 0.15, softRun: 0.4 };
/** What one player's power-ups can do: ticks to recharge, strength level from 1, what that level gives (missing in runs from before the tuning), and perk 1 or 2 if one is on. */
export type Kit = Record<Power, { recharge: number; strength: number; amount?: number; perk?: number }>;
/** As before the tuning. Runs saved without a kit were played with this. */
export const BASIC: Kit = Object.fromEntries(POWERS.map((p) => [p, { recharge: POWER.recharge[p], strength: 1 }])) as Kit;
/** What everyone starts with now. */
export const STARTER: Kit = Object.fromEntries(POWERS.map((p) => [p, { recharge: TUNED[p].recharge * HZ, strength: 1, amount: TUNED[p].amount[0] }])) as Kit;
export type Input =
  /** `with`: charged power-ups to use on this shot. */
  | { t: number; k: 'shot'; vx: number; vy: number; with?: Power[] }
  /** Shoves nearby balls away. */
  | { t: number; k: 'blast' }
  /** Rolls along the green. Positive v goes right. */
  | { t: number; k: 'putt'; v: number; with?: Power[] }
  | { t: number; k: 'arm'; p: Power }
  | { t: number; k: 'boost' };
/** An input before it is stamped with its tick. */
export type Action = Input extends infer I ? (I extends Input ? Omit<I, 't'> : never) : never;
export interface Fx { k: 'hit' | 'putt' | 'bounce' | 'sand' | 'pad' | 'splash' | 'stick' | 'boost' | 'cup' | 'knock' | 'float' | 'heavy' | 'blast' | 'warp' | 'speed' | 'magnet'; x: number; y: number; v: number }
interface Edge { ax: number; ay: number; dx: number; dy: number; len2: number; mat: Material; x0: number; x1: number; y0: number; y1: number }
/** A mover with where it is and how fast it's going right now. */
interface Carrier { m: Mover; edges: Edge[]; ox: number; oy: number; vx: number; vy: number }

/** Ticks after which a ball still moving is given back, and after which wind lets go, so nothing bobs in an updraft. */
const LOST = 25 * HZ, GUST = 4 * HZ;
const edgesOf = (s: Solid): Edge[] => s.points.map(([ax, ay], i) => {
  const [bx, by] = s.points[(i + 1) % s.points.length];
  const dx = bx - ax, dy = by - ay;
  return { ax, ay, dx, dy, len2: dx * dx + dy * dy, mat: s.mats[i] ?? 'rock',
    // The area within touching distance, so far-away edges can be skipped cheaply
    x0: (dx < 0 ? bx : ax) - PHYS.r, x1: (dx < 0 ? ax : bx) + PHYS.r, y0: (dy < 0 ? by : ay) - PHYS.r, y1: (dy < 0 ? ay : by) + PHYS.r };
});
const quant = (n: number) => Math.round(n * 256) / 256;

export class World {
  tick = 0; shots = 0;
  x: number; y: number; vx = 0; vy = 0;
  state: 'rest' | 'move' | 'splash' | 'done' = 'rest';
  armed: Power | null = null;
  private usableAt: Record<Power, number> = { sticky: 0, rocket: 0, speed: 0, float: 0, magnet: 0, heavy: 0, blast: 0 };
  touching = false;
  fx: Fx[] = [];
  /** True when the ball is resting on top of the green, where the putter replaces the normal shot. */
  onGreen = false;
  /** After stopping, the ball can't be hit until this tick. */
  private readyAt = 0;
  private ground: { mat: Material; nx: number; ny: number; on: Carrier | null } | null = null;
  private sticky = false;
  /** Weaker gravity until the ball lands. */
  floating = false;
  /** Hard to push around, from a Heavy shot until the next shot. */
  heavy = false;
  /** Reach of a blast that `collide` has yet to act on. */
  private blast = 0;
  private blastPush = 1;
  /** How many times faster the ball lives, from a Speed shot until it stops; 0 when ordinary. */
  fast = 0;
  private spare = 0;
  /** Pulled by the hole until the ball stops. */
  magnet = false;
  /** Power-ups the next shot gets for free, from a perk. */
  primed: Power[] = [];
  /** Springboard: the next shot is harder. */
  private spring = false;
  /** Double burst: the Rocket can fire once more before the ball stops. */
  second = false;
  /** Soft landing and Shockwave act once a shot. */
  private landed = false;
  /** Extra ticks to wait after stopping, from a Daze. */
  private dazed = 0;
  /** Putts roll under normal gravity everywhere; on the moon they would skim over the hole. */
  private putting = false;
  /** Leaning on another ball, which counts as support when deciding whether it has stopped. */
  private propped = false;
  /** The mover under a resting ball, and the ball's place relative to it. */
  private ride: Carrier | null = null;
  private seat: [number, number] = [0, 0];
  /** What the ball leaning on us, or that we lean on, is riding. */
  private propRide: Carrier | null = null;
  /** Speed of whatever surface the ball last touched this tick. */
  private surf: [number, number] = [0, 0];
  private carriers: Carrier[];
  /** Ticks on the course clock before this world began; only trial copies start late. */
  private clock0 = 0;
  private still = 0;
  /** Ticks since the ball was last at rest. */
  private loose = 0;
  private wait = 0;
  /** Where to come back to, relative to `safeRide` if that's set. */
  private safe: [number, number];
  private safeRide: Carrier | null = null;
  private edges: Edge[];

  constructor(readonly level: Level, start: Pt = level.tee, readonly kit: Kit = BASIC) {
    [this.x, this.y] = start;
    this.safe = [this.x, this.y];
    this.edges = level.solids.flatMap(edgesOf);
    this.carriers = (level.movers ?? []).map((m) => ({ m, edges: edgesOf(m), ox: 0, oy: 0, vx: 0, vy: 0 }));
    this.slide();
  }

  /** Course time, which decides where movers are. */
  get clock() { return this.clock0 + this.tick; }
  private slide() {
    for (const c of this.carriers) {
      const [ox, oy] = moverAt(c.m, this.clock), [nx, ny] = moverAt(c.m, this.clock + 1);
      c.ox = ox; c.oy = oy; c.vx = (nx - ox) * HZ; c.vy = (ny - oy) * HZ;
    }
    if (this.ride && this.state === 'rest') { this.x = this.seat[0] + this.ride.ox; this.y = this.seat[1] + this.ride.oy; }
  }

  /** The ball has come to a complete stop and the short pause after it is over. */
  get ready() { return this.state === 'rest' && this.tick >= this.readyAt; }

  /** Ticks until a power-up can be used again; 0 means it's charged. */
  cooling(p: Power) { const left = this.usableAt[p] - this.tick; return left > 0 ? left : 0; }
  private spend(p: Power) { this.armed = null; this.usableAt[p] = this.tick + this.kit[p].recharge; }

  private amount(p: 'sticky' | 'rocket' | 'speed' | 'float' | 'magnet' | 'heavy' | 'blast') { const k = this.kit[p]; return k.amount ?? POWER[p][k.strength - 1]; }
  private perk(p: Power, n: number) { return this.kit[p]?.perk === n; }

  /** A separate world with the ball resting in the same place, for trying shots out. `later`: ticks from now. */
  copy(later = 0): World {
    const w = new World(this.level, this.level.tee, this.kit);
    w.x = this.x; w.y = this.y; w.onGreen = this.onGreen; w.ground = this.ground;
    w.primed = [...this.primed]; w.spring = this.spring;
    w.clock0 = this.clock + later;
    w.ride = this.ride && w.carriers[this.carriers.indexOf(this.ride)]; w.seat = this.seat;
    w.slide();
    return w;
  }

  /** Returns false, changing nothing, when the action isn't allowed right now. */
  apply(a: Action): boolean {
    if (a.k === 'arm') {
      if (this.state === 'done' || this.cooling(a.p) > 0) return false;
      this.armed = this.armed === a.p ? null : a.p;
      return true;
    }
    if (a.k === 'boost') {
      if (this.state !== 'move' || (this.armed !== 'rocket' && !this.second)) return false;
      this.boost(this.armed === 'rocket');
      return true;
    }
    if (a.k === 'blast') {
      if ((this.state !== 'move' && this.state !== 'rest') || this.cooling('blast') > 0) return false;
      const lv = this.kit.blast.strength;
      this.blast = this.amount('blast'); this.blastPush = 1;
      this.usableAt.blast = this.tick + this.kit.blast.recharge;
      if (this.state === 'move') { this.vy = (this.vy > 0 ? this.vy : 0) + (POWER.blastLift + POWER.blastLiftStep * (lv - 1)) * (this.perk('blast', 1) ? PERK.bigPop : 1); this.still = 0; }
      this.emit('blast', this.blast);
      return true;
    }
    if (a.k === 'putt') return this.putt(a.v, a.with);
    if (!this.ready || this.onGreen || !Number.isFinite(a.vx) || !Number.isFinite(a.vy)) return false;
    let vx = quant(a.vx), vy = quant(a.vy);
    const v = Math.sqrt(vx * vx + vy * vy);
    if (v < 1) return false;
    if (v > PHYS.maxShot) { vx *= PHYS.maxShot / v; vy *= PHYS.maxShot / v; }
    // Sticky can also be armed beforehand, as it is in older saved runs
    const free = this.primed, asked = (p: Power) => (p === 'sticky' && this.armed === p) || (!!a.with?.includes(p) && !this.cooling(p)), uses = (p: Power) => free.includes(p) || asked(p);
    const [sticky, rocket, float, heavy] = [uses('sticky'), asked('rocket'), asked('float'), uses('heavy')];
    if (sticky) { const m = this.amount('sticky'); vx *= m; vy *= m; }
    if (this.spring) { vx *= PERK.spring; vy *= PERK.spring; this.spring = false; }
    if (float && this.perk('float', 1)) { vx *= PERK.tail; vy *= PERK.tail; }
    this.launch(vx, vy);
    this.emit('hit', v);
    this.primed = [];
    if (sticky) { this.sticky = true; this.pay('sticky', free); }
    if (float) { this.floating = true; this.spend('float'); this.emit('float', 1); }
    if (heavy) { this.heavy = true; this.pay('heavy', free); this.emit('heavy', 1); }
    this.rollers(a.with, free);
    if (rocket) this.boost();
    return true;
  }

  /** Charges for a power-up, unless a perk made it free. Perk 2 of these makes the next shot free. */
  private pay(p: Power, free: readonly Power[]) {
    if (free.includes(p)) return;
    this.spend(p);
    if (this.perk(p, 2)) this.primed.push(p);
  }
  /** Speed and Magnet, which work on putts as well. */
  private rollers(asked: readonly Power[] | undefined, free: readonly Power[]) {
    const uses = (p: Power) => free.includes(p) || (!!asked?.includes(p) && !this.cooling(p));
    if (uses('speed')) { this.fast = this.amount('speed'); this.pay('speed', free); this.emit('speed', 1); }
    if (uses('magnet')) { this.magnet = true; this.spend('magnet'); this.emit('magnet', 1); }
  }
  /** `full`: a charged one, not the second burst. */
  private boost(full = true) {
    const m = this.amount('rocket') * (full ? 1 : PERK.second), up = this.perk('rocket', 2);
    this.vx += (this.vx < 0 ? -PHYS.boostVx : PHYS.boostVx) * m * (up ? PERK.liftAlong : 1);
    this.vy = (this.vy > 0 ? this.vy : 0) + PHYS.boostVy * m * (up ? PERK.liftUp : 1);
    if (full) this.spend('rocket');
    this.second = full && this.perk('rocket', 1); this.still = 0;
    this.emit('boost', 1);
  }

  private putt(speed: number, asked?: Power[]): boolean {
    if (!this.ready || !this.onGreen || !this.ground || !Number.isFinite(speed)) return false;
    let v = quant(speed);
    if (v < 0.5 && v > -0.5) return false;
    v = v > PHYS.maxPutt ? PHYS.maxPutt : v < -PHYS.maxPutt ? -PHYS.maxPutt : v;
    this.launch(this.ground.ny * v, -this.ground.nx * v);
    this.putting = true;
    // Sticky and Heavy wait for a proper shot
    const free = this.primed; this.primed = free.filter((p) => p !== 'speed');
    this.rollers(asked, free);
    this.emit('putt', v < 0 ? -v : v);
    return true;
  }
  /** Remembers the spot, on its mover if it has one, before leaving it. */
  private leave() {
    this.safeRide = this.ride; this.safe = this.ride ? this.seat : [this.x, this.y];
    this.ride = null; this.loose = 0;
  }
  private launch(vx: number, vy: number) {
    // A shot off a moving platform keeps the platform's speed
    const on = this.ride;
    this.leave();
    this.vx = on ? vx + on.vx : vx; this.vy = on ? vy + on.vy : vy; this.state = 'move'; this.still = 0; this.shots++;
    this.floating = this.heavy = this.putting = this.magnet = this.second = this.landed = false; this.fast = this.spare = 0;
  }

  step(): void {
    if (this.state === 'done') return;
    this.tick++;
    if (this.carriers.length) this.slide();
    if (this.state === 'rest') return;
    if (this.state === 'splash') {
      if (--this.wait <= 0) {
        [this.x, this.y] = this.safe; this.vx = this.vy = 0; this.state = 'rest'; this.readyAt = this.tick + PHYS.readyTicks;
        if (this.safeRide) { this.ride = this.safeRide; this.seat = this.safe; this.slide(); }
      }
      return;
    }
    // A fast ball takes the same path in more steps per tick
    this.spare += this.fast || 1;
    for (; this.spare >= 1 && this.state === 'move'; this.spare--) this.move();
  }

  private move(): void {
    this.vy -= PHYS.gravity * (this.putting ? 1 : this.level.gravity ?? 1) * (this.floating ? this.amount('float') : 1) * DT;
    if (this.magnet) this.pull();
    if (this.level.wind && !this.putting && this.loose < GUST) for (const g of this.level.wind) {
      if (this.x > g.x0 && this.x < g.x1 && this.y > g.y0 && this.y < g.y1) { this.vx += (g.ax / this.mass) * DT; this.vy += (g.ay / this.mass) * DT; }
    }
    const v = Math.sqrt(this.vx * this.vx + this.vy * this.vy);
    if (v > PHYS.maxSpeed) { this.vx *= PHYS.maxSpeed / v; this.vy *= PHYS.maxSpeed / v; }
    this.x += this.vx * DT; this.y += this.vy * DT;
    this.collide();
    if (this.state !== 'move') return;

    if (this.level.portals) for (const p of this.level.portals) {
      const dx = this.x - p.from[0], dy = this.y - p.from[1];
      if (dx * dx + dy * dy > p.r * p.r) continue;
      this.emit('warp', 1);
      [this.x, this.y] = p.to; [this.vx, this.vy] = p.out; this.still = 0;
      this.emit('warp', 1);
      return;
    }
    const { cup, water, bounds } = this.level;
    if (this.x > cup.x0 && this.x < cup.x1 && this.y < cup.y - 0.3 && this.y > cup.y - 3) {
      this.state = 'done'; this.emit('cup', 1); return;
    }
    const out = this.y < bounds.y0 || this.x < bounds.x0 - 1 || this.x > bounds.x1 + 1; // over the side walls counts too
    if (out || water.some((w) => this.x > w.x0 && this.x < w.x1 && this.y < w.y && (w.floor === undefined || this.y > w.floor))) {
      this.emit('splash', 1); this.state = 'splash'; this.wait = PHYS.splashTicks; this.calm(); return;
    }
    // Bouncing for ever, say between a pad and a ledge: give the ball back
    if (++this.loose > LOST) { this.emit('warp', 1); this.state = 'splash'; this.wait = PHYS.splashTicks; this.calm(); return; }
    const sx = this.vx - this.surf[0], sy = this.vy - this.surf[1], s2 = sx * sx + sy * sy;
    this.still = (this.touching || this.propped) && s2 < PHYS.restSpeed * PHYS.restSpeed ? this.still + 1 : 0;
    if (this.still >= PHYS.restTicks) this.settle();
  }

  /** Lost: every power-up on the ball ends. */
  private calm() { this.sticky = this.floating = this.heavy = this.magnet = this.second = false; this.fast = 0; }
  /** How far from the hole a Magnet works. */
  get reach() { return this.amount('magnet') * (this.perk('magnet', 2) ? PERK.longArm : 1); }
  private pull() {
    const { cup } = this.level, dx = (cup.x0 + cup.x1) / 2 - this.x, dy = cup.y - 0.6 - this.y, d = Math.sqrt(dx * dx + dy * dy);
    if (d >= this.reach || d === 0) return;
    // The drag stops it swinging past
    const k = 1 - POWER.magnetDrag * DT;
    this.vx = this.vx * k + (dx / d) * POWER.magnetPull * DT; this.vy = this.vy * k + (dy / d) * POWER.magnetPull * DT;
  }

  get mass() { return this.heavy ? this.amount('heavy') : 1; }

  /** Knocked by another ball: moving again, without a shot being counted. */
  private wake() {
    if (this.state !== 'rest') return;
    this.leave(); this.state = 'move'; this.still = 0;
  }

  /** Contact between balls. Call once per tick, after every ball has stepped. */
  static collide(balls: readonly World[]) {
    for (const b of balls) {
      b.propped = false; b.propRide = null;
      if (!b.blast) continue;
      for (const o of balls) {
        if (o === b || (o.state !== 'rest' && o.state !== 'move')) continue;
        const dx = o.x - b.x, dy = o.y - b.y, d = Math.sqrt(dx * dx + dy * dy);
        if (d >= b.blast) continue;
        o.wake();
        // Strongest up close; always a little upwards, so balls on the ground really move
        const push = (POWER.blastPush * b.blastPush * (1 - (d / b.blast) * 0.6)) / o.mass;
        o.vx += (d > 0 ? dx / d : 1) * push; o.vy += ((d > 0 ? dy / d : 0) * 0.5 + 0.5) * push; o.still = 0;
        if (b.blastPush === 1 && b.perk('blast', 2)) o.dazed = PERK.daze;
        o.fx.push({ k: 'knock', x: o.x, y: o.y, v: push });
      }
      b.blast = 0;
    }
    for (let i = 0; i < balls.length; i++) for (let j = i + 1; j < balls.length; j++) {
      const a = balls[i], b = balls[j];
      if ((a.state !== 'rest' && a.state !== 'move') || (b.state !== 'rest' && b.state !== 'move')) continue;
      const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy, reach = 2 * PHYS.r;
      if (d2 >= reach * reach) continue;
      const d = Math.sqrt(d2);
      let nx = d > 0 ? dx / d : 1;
      const ny = d > 0 ? dy / d : 0, overlap = reach - d;
      if (nx < 0.02 && nx > -0.02) nx = (i + j) % 2 ? 0.02 : -0.02; // never balance one on top of another
      const push = (w: World, k: number) => { w.x += nx * k; w.y += ny * k; };
      const hit = (w: World, k: number) => { w.vx += nx * k; w.vy += ny * k; };
      const closing = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      const ar = a.state === 'rest', br = b.state === 'rest';
      if (ar && br) {
        // Returned from water onto a ball that has since stopped there: ease them apart
        if (overlap > 0.02) { a.wake(); b.wake(); hit(a, -1.5); hit(b, 1.5); }
      } else if (closing > PHYS.knockSpeed) {
        a.wake(); b.wake();
        const k = closing * (1 + PHYS.knockBounce) / (1 / a.mass + 1 / b.mass);
        hit(a, -k / a.mass); hit(b, k / b.mass); push(a, -overlap / 2); push(b, overlap / 2);
        if (closing > 2) a.fx.push({ k: 'knock', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, v: closing });
      } else if (ar || br) {
        // A gentle touch: the resting ball stays put
        const m = ar ? b : a, side = ar ? 1 : -1;
        push(m, side * overlap);
        if (closing > 0) hit(m, side * closing);
        m.propped = true; m.propRide = (ar ? a : b).ride && m.carriers[(ar ? a : b).carriers.indexOf((ar ? a : b).ride!)];
      } else {
        push(a, -overlap / 2); push(b, overlap / 2);
        if (closing > 0) { hit(a, -closing / 2); hit(b, closing / 2); }
      }
    }
  }

  private settle() {
    this.state = 'rest'; this.vx = this.vy = 0; this.sticky = false;
    this.ride = this.touching ? this.ground?.on ?? null : this.propRide;
    if (this.ride) this.seat = [this.x - this.ride.ox, this.y - this.ride.oy];
    this.readyAt = this.tick + (this.fast && this.perk('speed', 1) ? 0 : PHYS.readyTicks) + this.dazed;
    if (this.magnet && this.perk('magnet', 1)) this.usableAt.magnet = this.tick + Math.round(this.cooling('magnet') / 3);
    this.fast = this.dazed = 0; this.magnet = this.second = false;
    this.onGreen = this.ground?.mat === 'green' && this.ground.ny > 0.7;
  }
  private emit(k: Fx['k'], v: number) { this.fx.push({ k, x: this.x, y: this.y, v }); }

  private collide() {
    this.touching = false; this.surf = [0, 0];
    // Resolve the deepest contact first; a few passes cover corners.
    for (let pass = 0; pass < 4; pass++) {
      let best: Edge | null = null, on: Carrier | null = null, bx = 0, by = 0, bd = PHYS.r * PHYS.r;
      const near = (edges: Edge[], x: number, y: number, c: Carrier | null) => {
        for (const e of edges) {
          if (x < e.x0 || x > e.x1 || y < e.y0 || y > e.y1) continue;
          let u = ((x - e.ax) * e.dx + (y - e.ay) * e.dy) / e.len2;
          u = u < 0 ? 0 : u > 1 ? 1 : u;
          const px = x - (e.ax + e.dx * u), py = y - (e.ay + e.dy * u);
          const d = px * px + py * py;
          if (d < bd && d > 0) { bd = d; bx = px; by = py; best = e; on = c; }
        }
      };
      near(this.edges, this.x, this.y, null);
      for (const c of this.carriers) near(c.edges, this.x - c.ox, this.y - c.oy, c);
      if (!best) return;
      const hit: Edge = best, under: Carrier | null = on;
      const d = Math.sqrt(bd), nx = bx / d, ny = by / d;
      this.x += nx * (PHYS.r - d); this.y += ny * (PHYS.r - d);
      const first = !this.touching;
      this.touching = true;
      let soft = false;
      if (this.floating && this.loose > 11) {
        soft = this.perk('float', 2);
        this.floating = false;
      }
      this.ground = { mat: hit.mat, nx, ny, on: under };
      if (this.sticky) { this.emit('stick', 1); this.spring = this.perk('sticky', 1); this.settle(); return; }
      // Everything below is relative to the surface, which may itself be moving
      const [gx, gy] = this.surf = under ? [(under as Carrier).vx, (under as Carrier).vy] : [0, 0];
      const rx = this.vx - gx, ry = this.vy - gy, vn = rx * nx + ry * ny;
      if (vn >= 0) continue;
      if (hit.mat === 'pad') {
        this.vx = PHYS.padVx; this.vy = PHYS.padVy; this.emit('pad', 1); return;
      }
      const s = SURFACE[hit.mat];
      const hard = vn < -1.5;
      if (hard && !this.landed && this.loose > 11) {
        this.landed = true;
        if (this.heavy && this.perk('heavy', 1)) { this.blast = PERK.shock; this.blastPush = PERK.shockPush; this.emit('blast', this.blast); }
      }
      let tx = rx - vn * nx, ty = ry - vn * ny;
      const vt = Math.sqrt(tx * tx + ty * ty);
      let keep = hard ? 1 - s.grip : 1;
      if (first && vt > 0) { const k = vt * keep - s.roll * (this.heavy ? POWER.heavyRoll : 1) * DT; keep = k > 0 ? k / vt : 0; }
      if (soft) keep *= PERK.softRun;
      tx *= keep; ty *= keep;
      const out = hard ? -vn * s.bounce * (this.heavy ? POWER.heavyBounce : 1) * (soft ? PERK.softBounce : 1) : 0;
      this.vx = tx + nx * out + gx; this.vy = ty + ny * out + gy;
      if (hard) this.emit(hit.mat === 'sand' ? 'sand' : 'bounce', -vn);
    }
  }
}
