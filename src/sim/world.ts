import type { Level, Material, Pt } from './level';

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
  rock: { bounce: 0.5, grip: 0.1, roll: 9 },
  pad: { bounce: 0, grip: 0, roll: 0 },
};

export type Power = 'sticky' | 'rocket';
export type Input =
  | { t: number; k: 'shot'; vx: number; vy: number }
  /** Rolls along the green. Positive v goes right. */
  | { t: number; k: 'putt'; v: number }
  | { t: number; k: 'arm'; p: Power }
  | { t: number; k: 'boost' };
/** An input before it is stamped with its tick. */
export type Action = Input extends infer I ? (I extends Input ? Omit<I, 't'> : never) : never;
export interface Fx { k: 'hit' | 'putt' | 'bounce' | 'sand' | 'pad' | 'splash' | 'stick' | 'boost' | 'cup' | 'knock'; x: number; y: number; v: number }
interface Edge { ax: number; ay: number; dx: number; dy: number; len2: number; mat: Material; x0: number; x1: number; y0: number; y1: number }

const quant = (n: number) => Math.round(n * 256) / 256;

export class World {
  tick = 0; shots = 0;
  x: number; y: number; vx = 0; vy = 0;
  state: 'rest' | 'move' | 'splash' | 'done' = 'rest';
  armed: Power | null = null;
  private usableAt: Record<Power, number> = { sticky: 0, rocket: 0 };
  touching = false;
  fx: Fx[] = [];
  /** True when the ball is resting on top of the green, where the putter replaces the normal shot. */
  onGreen = false;
  /** After stopping, the ball can't be hit until this tick. */
  private readyAt = 0;
  private ground: { mat: Material; nx: number; ny: number } | null = null;
  private sticky = false;
  /** Leaning on another ball, which counts as support when deciding whether it has stopped. */
  private propped = false;
  private still = 0;
  private wait = 0;
  private safe: [number, number];
  private edges: Edge[];

  constructor(readonly level: Level, start: Pt = level.tee, readonly recharge: Readonly<Record<Power, number>> = PHYS.cooldown) {
    [this.x, this.y] = start;
    this.safe = [this.x, this.y];
    this.edges = level.solids.flatMap((s) => s.points.map(([ax, ay], i) => {
      const [bx, by] = s.points[(i + 1) % s.points.length];
      const dx = bx - ax, dy = by - ay;
      return { ax, ay, dx, dy, len2: dx * dx + dy * dy, mat: s.mats[i] ?? 'rock',
        // The area within touching distance, so far-away edges can be skipped cheaply
        x0: (dx < 0 ? bx : ax) - PHYS.r, x1: (dx < 0 ? ax : bx) + PHYS.r, y0: (dy < 0 ? by : ay) - PHYS.r, y1: (dy < 0 ? ay : by) + PHYS.r };
    }));
  }

  /** The ball has come to a complete stop and the short pause after it is over. */
  get ready() { return this.state === 'rest' && this.tick >= this.readyAt; }

  /** Ticks until a power-up can be used again; 0 means it's charged. */
  cooling(p: Power) { const left = this.usableAt[p] - this.tick; return left > 0 ? left : 0; }
  private spend(p: Power) { this.armed = null; this.usableAt[p] = this.tick + this.recharge[p]; }

  /** A separate world with the ball resting in the same place, for trying shots out. */
  copy(): World {
    const w = new World(this.level, this.level.tee, this.recharge);
    w.x = this.x; w.y = this.y; w.onGreen = this.onGreen; w.ground = this.ground;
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
      if (this.state !== 'move' || this.armed !== 'rocket') return false;
      this.vx += this.vx < 0 ? -PHYS.boostVx : PHYS.boostVx;
      this.vy = (this.vy > 0 ? this.vy : 0) + PHYS.boostVy;
      this.spend('rocket'); this.still = 0;
      this.emit('boost', 1);
      return true;
    }
    if (a.k === 'putt') return this.putt(a.v);
    if (!this.ready || this.onGreen || !Number.isFinite(a.vx) || !Number.isFinite(a.vy)) return false;
    let vx = quant(a.vx), vy = quant(a.vy);
    const v = Math.sqrt(vx * vx + vy * vy);
    if (v < 1) return false;
    if (v > PHYS.maxShot) { vx *= PHYS.maxShot / v; vy *= PHYS.maxShot / v; }
    this.launch(vx, vy);
    if (this.armed === 'sticky') { this.sticky = true; this.spend('sticky'); }
    this.emit('hit', v);
    return true;
  }

  private putt(speed: number): boolean {
    if (!this.ready || !this.onGreen || !this.ground || !Number.isFinite(speed)) return false;
    let v = quant(speed);
    if (v < 0.5 && v > -0.5) return false;
    v = v > PHYS.maxPutt ? PHYS.maxPutt : v < -PHYS.maxPutt ? -PHYS.maxPutt : v;
    this.launch(this.ground.ny * v, -this.ground.nx * v);
    this.emit('putt', v < 0 ? -v : v);
    return true;
  }
  private launch(vx: number, vy: number) {
    this.safe = [this.x, this.y];
    this.vx = vx; this.vy = vy; this.state = 'move'; this.still = 0; this.shots++;
  }

  step(): void {
    if (this.state === 'done') return;
    this.tick++;
    if (this.state === 'rest') return;
    if (this.state === 'splash') {
      if (--this.wait <= 0) { [this.x, this.y] = this.safe; this.vx = this.vy = 0; this.state = 'rest'; this.readyAt = this.tick + PHYS.readyTicks; }
      return;
    }
    this.vy -= PHYS.gravity * DT;
    const v = Math.sqrt(this.vx * this.vx + this.vy * this.vy);
    if (v > PHYS.maxSpeed) { this.vx *= PHYS.maxSpeed / v; this.vy *= PHYS.maxSpeed / v; }
    this.x += this.vx * DT; this.y += this.vy * DT;
    this.collide();
    if (this.state !== 'move') return;

    const { cup, water, bounds } = this.level;
    if (this.x > cup.x0 && this.x < cup.x1 && this.y < cup.y - 0.3 && this.y > cup.y - 3) {
      this.state = 'done'; this.emit('cup', 1); return;
    }
    if (this.y < bounds.y0 || water.some((w) => this.x > w.x0 && this.x < w.x1 && this.y < w.y)) {
      this.emit('splash', 1); this.state = 'splash'; this.wait = PHYS.splashTicks; this.sticky = false; return;
    }
    const s2 = this.vx * this.vx + this.vy * this.vy;
    this.still = (this.touching || this.propped) && s2 < PHYS.restSpeed * PHYS.restSpeed ? this.still + 1 : 0;
    if (this.still >= PHYS.restTicks) this.settle();
  }

  /** Knocked by another ball: moving again, without a shot being counted. */
  private wake() {
    if (this.state !== 'rest') return;
    this.safe = [this.x, this.y]; this.state = 'move'; this.still = 0;
  }

  /** Contact between balls. Call once per tick, after every ball has stepped. */
  static collide(balls: readonly World[]) {
    for (const b of balls) b.propped = false;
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
        const k = closing * (1 + PHYS.knockBounce) / 2;
        hit(a, -k); hit(b, k); push(a, -overlap / 2); push(b, overlap / 2);
        if (closing > 2) a.fx.push({ k: 'knock', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, v: closing });
      } else if (ar || br) {
        // A gentle touch: the resting ball stays put
        const m = ar ? b : a, side = ar ? 1 : -1;
        push(m, side * overlap);
        if (closing > 0) hit(m, side * closing);
        m.propped = true;
      } else {
        push(a, -overlap / 2); push(b, overlap / 2);
        if (closing > 0) { hit(a, -closing / 2); hit(b, closing / 2); }
      }
    }
  }

  private settle() {
    this.state = 'rest'; this.vx = this.vy = 0; this.sticky = false;
    this.readyAt = this.tick + PHYS.readyTicks;
    this.onGreen = this.ground?.mat === 'green' && this.ground.ny > 0.7;
  }
  private emit(k: Fx['k'], v: number) { this.fx.push({ k, x: this.x, y: this.y, v }); }

  private collide() {
    this.touching = false;
    // Resolve the deepest contact first; a few passes cover corners.
    for (let pass = 0; pass < 4; pass++) {
      let best: Edge | null = null, bx = 0, by = 0, bd = PHYS.r * PHYS.r;
      for (const e of this.edges) {
        if (this.x < e.x0 || this.x > e.x1 || this.y < e.y0 || this.y > e.y1) continue;
        let u = ((this.x - e.ax) * e.dx + (this.y - e.ay) * e.dy) / e.len2;
        u = u < 0 ? 0 : u > 1 ? 1 : u;
        const px = this.x - (e.ax + e.dx * u), py = this.y - (e.ay + e.dy * u);
        const d = px * px + py * py;
        if (d < bd && d > 0) { bd = d; bx = px; by = py; best = e; }
      }
      if (!best) return;
      const d = Math.sqrt(bd), nx = bx / d, ny = by / d;
      this.x += nx * (PHYS.r - d); this.y += ny * (PHYS.r - d);
      const first = !this.touching;
      this.touching = true;
      this.ground = { mat: best.mat, nx, ny };
      if (this.sticky) { this.emit('stick', 1); this.settle(); return; }
      const vn = this.vx * nx + this.vy * ny;
      if (vn >= 0) continue;
      if (best.mat === 'pad') {
        this.vx = PHYS.padVx; this.vy = PHYS.padVy; this.emit('pad', 1); return;
      }
      const s = SURFACE[best.mat];
      const hard = vn < -1.5;
      let tx = this.vx - vn * nx, ty = this.vy - vn * ny;
      const vt = Math.sqrt(tx * tx + ty * ty);
      let keep = hard ? 1 - s.grip : 1;
      if (first && vt > 0) { const k = vt * keep - s.roll * DT; keep = k > 0 ? k / vt : 0; }
      tx *= keep; ty *= keep;
      const out = hard ? -vn * s.bounce : 0;
      this.vx = tx + nx * out; this.vy = ty + ny * out;
      if (hard) this.emit(best.mat === 'sand' ? 'sand' : 'bounce', -vn);
    }
  }
}
