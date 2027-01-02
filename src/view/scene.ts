import { moverAt, type Level, type Material, type Mover, type Pt, type Solid, type Water, type Wind } from '../sim/level';
import { PHYS, type Fx, type World } from '../sim/world';

type Turf = Record<Material, [body: string, edge: string]>;
interface Look { earth: string; sky: [string, string, string]; sun: string; hills: [string, string, string]; turf: Turf; water: [string, string, string] }
const BLUE: Look['water'] = ['#8fdcd8', '#2f93a6', '#22788f'];
const COMMON = { pad: ['#e2376f', '#ff9fbd'], rubber: ['#7a4fd0', '#c3a6ff'], ice: ['#4fb6e0', '#d2f8ff'] } as const satisfies Partial<Record<Material, readonly [string, string]>>;
const turf = (t: Pick<Turf, 'grass' | 'green' | 'sand' | 'rock'>): Turf => ({ ...(COMMON as unknown as Turf), ...t });
const LOOKS: Record<Level['look'], Look> = {
  autumn: {
    earth: '#472341', sky: ['#58b9c4', '#bfe3cf', '#ffe2a6'], sun: '#fff6dc', hills: ['#f3b98a', '#e58a63', '#b9525a'], water: BLUE,
    turf: {
      grass: ['#5f9a3c', '#a6cf4f'], green: ['#3fae6a', '#a4f0a8'], sand: ['#ecc27a', '#ffe9b8'],
      pad: ['#e2376f', '#ff9fbd'], rock: ['#5b2f52', '#7d4570'], ice: ['#4fb6e0', '#d2f8ff'], rubber: ['#7a4fd0', '#c3a6ff'],
    },
  },
  frost: {
    earth: '#232b58', sky: ['#2f2d6b', '#8462ad', '#f7a9b4'], sun: '#fdf3ff', hills: ['#a985bf', '#7f69ab', '#5a4f8f'], water: BLUE,
    turf: {
      grass: ['#a9c6ea', '#ffffff'], green: ['#2f9d68', '#8df0ae'], sand: ['#d9a86c', '#ffdfa6'],
      pad: ['#e2376f', '#ff9fbd'], rock: ['#35417a', '#5366a8'], ice: ['#38a5da', '#c4f5ff'], rubber: ['#7a4fd0', '#c3a6ff'],
    },
  },
  desert: {
    earth: '#6b2d2a', sky: ['#3f9fc9', '#f7d9a0', '#ffb877'], sun: '#fff3cf', hills: ['#eeb078', '#d9804f', '#a94f3d'], water: BLUE,
    turf: turf({ grass: ['#d08a45', '#ffd08a'], green: ['#4a9c4e', '#b5e86f'], sand: ['#f0cf8c', '#fff0c4'], rock: ['#85403a', '#b0604c'] }),
  },
  lava: {
    earth: '#2a1a2e', sky: ['#1d1024', '#5b1f33', '#b8402e'], sun: '#ff9a4a', hills: ['#5a2136', '#43192f', '#2f1226'], water: ['#ffd75e', '#ff7a2e', '#d9361e'],
    turf: turf({ grass: ['#6d5a7a', '#b8a3c4'], green: ['#2f9d68', '#8df0ae'], sand: ['#8a6a5a', '#d6b096'], rock: ['#44304a', '#664a6c'] }),
  },
  moon: {
    earth: '#33385e', sky: ['#0d1030', '#262a63', '#5a4a94'], sun: '#8fc7f0', hills: ['#4a4f86', '#3b3f72', '#2d305c'], water: BLUE,
    turf: turf({ grass: ['#8d93bd', '#dfe3ff'], green: ['#2fa58a', '#8ff5d2'], sand: ['#b3a6c9', '#efe6ff'], rock: ['#474d7c', '#666da3'] }),
  },
  sky: {
    earth: '#4a5a78', sky: ['#4aa8e8', '#bfe8fa', '#fff3d9'], sun: '#fffbe3', hills: ['#a9d8ec', '#8cc7bd', '#6aa98a'], water: BLUE,
    turf: turf({ grass: ['#4fa858', '#b4ec7a'], green: ['#2f9d68', '#8df0ae'], sand: ['#ecd39a', '#fff2cf'], rock: ['#5f7194', '#8296b8'] }),
  },
  factory: {
    earth: '#3b3440', sky: ['#4f6d7a', '#c9b49a', '#f0c08a'], sun: '#ffe9b8', hills: ['#a3897a', '#7d6a68', '#5c4f58'], water: ['#8a7f9a', '#4a3f5a', '#2f2740'],
    turf: turf({ grass: ['#c98b2e', '#ffd15c'], green: ['#3fae6a', '#a4f0a8'], sand: ['#a8917a', '#dcc7a8'], rock: ['#57505f', '#7c7488'] }),
  },
  jungle: {
    earth: '#3a4a3c', sky: ['#1f6f78', '#8fd1a8', '#f3e8a8'], sun: '#fff6c9', hills: ['#6db58a', '#468f6c', '#2c6b55'], water: BLUE,
    turf: turf({ grass: ['#3f8f45', '#9be05a'], green: ['#25a07a', '#8ff5cf'], sand: ['#d9bd7c', '#fbe7b0'], rock: ['#5f6f5c', '#8a9a80'] }),
  },
};
interface Bit { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; color: string; g: number }
interface Rival { name: string; color: string; world: World }
export interface View { /** Course time in ticks, which places the movers. */ clock: number; /** Something is queued for the next shot. */ glow: 'sticky' | 'other' | null; aim: { pts: [number, number][]; power: number; ready: boolean } | null; look: number }

export class Scene {
  private g: CanvasRenderingContext2D;
  private w = 1; private h = 1; private dpr = 1;
  private cx = 0; private cy = 6; private zoom = 1;
  private paths: Path2D[] = []; private look!: Look; private edges = new Map<Material, Path2D[]>();
  private bits: Bit[] = [];
  private rings: { x: number; y: number; r: number; t: number }[] = [];
  /** Fixed solids, then movers. */
  private all: Solid[] = [];
  private trail: [number, number][] = [];
  private spin = 0; private shake = 0; private pulse = 0; private wasReady = true; private t = 0;
  private calm = matchMedia('(prefers-reduced-motion: reduce)');

  constructor(private canvas: HTMLCanvasElement, private level: Level) {
    this.g = canvas.getContext('2d')!;
    this.setLevel(level);
    new ResizeObserver(() => this.resize()).observe(canvas);
    this.resize();
  }
  setLevel(level: Level) {
    this.level = level; this.look = LOOKS[level.look]; this.edges.clear();
    const all = this.all = [...level.solids, ...(level.movers ?? [])];
    this.paths = all.map((s) => {
      const p = new Path2D(); s.points.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); p.closePath(); return p;
    });
    for (const m of ['rock', 'grass', 'green', 'sand', 'ice', 'pad', 'rubber'] as Material[]) {
      this.edges.set(m, all.map((s) => {
        const p = new Path2D();
        s.points.forEach(([x, y], i) => {
          if ((s.mats[i] ?? 'rock') !== m) return;
          const [bx, by] = s.points[(i + 1) % s.points.length]; p.moveTo(x, y); p.lineTo(bx, by);
        });
        return p;
      }));
    }
  }
  private resize() {
    this.dpr = Math.min(2, devicePixelRatio || 1);
    this.w = Math.max(1, this.canvas.clientWidth); this.h = Math.max(1, this.canvas.clientHeight);
    this.canvas.width = Math.round(this.w * this.dpr); this.canvas.height = Math.round(this.h * this.dpr);
  }
  reset(w: World) { this.bits = []; this.rings = []; this.trail = []; this.cx = w.x + 8; this.cy = w.y + 5; this.shake = 0; this.zoom = 1; }

  react(e: Fx, mine = true) {
    const burst = (n: number, colors: string[], sp: number, g = 25, up = 0.5) => {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * 6.283, v = sp * (0.3 + Math.random());
        const max = 0.35 + Math.random() * 0.5;
        this.bits.push({ x: e.x, y: e.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v + sp * up, life: max, max, size: 0.12 + Math.random() * 0.22, color: colors[i % colors.length], g });
      }
    };
    if (e.k === 'hit') { burst(8, ['#fff', '#a6cf4f'], 5); if (mine) this.shake = e.v / 90; }
    if (e.k === 'bounce' && e.v > 5) burst(5, ['#a6cf4f', '#fff3d6'], 4);
    if (e.k === 'knock') { burst(12, ['#fff', '#ffe08a'], 7); this.shake = Math.max(this.shake, mine ? Math.min(0.5, e.v / 50) : 0); }
    if (e.k === 'sand') burst(16, ['#ffe9b8', '#ecc27a'], 6);
    if (e.k === 'pad') { burst(14, ['#ff9fbd', '#fff'], 8); if (mine) this.shake = 0.35; }
    if (e.k === 'splash') burst(26, [this.look.water[0], this.look.water[1], '#fff'], 9, 30, 1);
    if (e.k === 'stick') burst(12, ['#ffb52e', '#ffe08a'], 5);
    if (e.k === 'boost') { burst(24, ['#ff5a36', '#ffb52e', '#fff3d6'], 9, 0, 0); if (mine) this.shake = 0.5; }
    if (e.k === 'float') burst(14, ['#8fd3f0', '#fff'], 4, -6, 0);
    if (e.k === 'speed') burst(18, ['#ffe14d', '#fff'], 9, 0, 0);
    if (e.k === 'magnet') burst(12, ['#8fe0b0', '#fff'], 4, 0, 0);
    if (e.k === 'heavy') burst(12, ['#b9a5d6', '#6d5a8f'], 5);
    if (e.k === 'blast') { this.rings.push({ x: e.x, y: e.y, r: e.v, t: 0 }); burst(22, ['#ff9fbd', '#fff', '#e2376f'], 12, 0, 0); this.shake = Math.max(this.shake, mine ? 0.5 : 0.25); }
    if (e.k === 'warp') { burst(22, ['#c58bff', '#7ff0e0', '#fff'], 7, 0, 0); if (mine) this.trail = []; }
    if (e.k === 'cup') burst(this.calm.matches ? 0 : 70, ['#e2376f', '#ffb52e', '#fff', '#a4f0a8', '#4fb3bf'], 15, 18, 1.1);
  }

  draw(dt: number, w: World, ghost: World | null, rivals: Rival[], v: View) {
    const { g, level } = this; this.t += dt;
    // Camera: at least 27 units each way, wider while aiming hard
    const wantZoom = w.onGreen && w.state !== 'done' ? 0.8 : v.aim ? 1 + v.aim.power * 0.35 : 1;
    this.zoom += (wantZoom - this.zoom) * Math.min(1, dt * 5);
    const s = Math.min(this.w, this.h * 1.15) / (27 * this.zoom) , hw = this.w / s / 2, hh = this.h / s / 2;
    const ahead = v.aim ? v.look * hw * 0.5 : w.state === 'move' ? w.vx * 0.28 : Math.min(8, hw * 0.35);
    const tx = Math.max(level.bounds.x0 - 3 + hw, Math.min(level.bounds.x1 + 3 - hw, w.x + Math.max(-hw * 0.6, Math.min(hw * 0.6, ahead))));
    const ty = Math.max(-7 + hh, w.y + hh * 0.12);
    const k = Math.min(1, dt * 5);
    this.cx += (tx - this.cx) * k; this.cy += (ty - this.cy) * k;
    // Never let a fast ball leave the screen
    this.cx = Math.max(w.x - hw * 0.8, Math.min(w.x + hw * 0.8, this.cx));
    this.cy = Math.max(w.y - hh * 0.75, Math.min(w.y + hh * 0.75, this.cy));
    this.shake = this.calm.matches ? 0 : Math.max(0, this.shake - dt * 1.6);
    const jx = (Math.random() - 0.5) * this.shake, jy = (Math.random() - 0.5) * this.shake;

    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.backdrop(s);
    this.snow(s);
    const S = s * this.dpr;
    g.setTransform(S, 0, 0, -S, (this.w / 2 - (this.cx + jx) * s) * this.dpr, (this.h / 2 + (this.cy + jy) * s) * this.dpr);
    g.lineJoin = g.lineCap = 'round';

    for (const [x, y, z] of level.trees) if (z && Math.abs(x - this.cx) < hw + 5) this.tree(x, y, z);
    for (const [x, y, a] of level.signs) this.sign(x, y, a);
    this.flag();
    if (w.magnet && w.state === 'move') this.pull(w.reach);
    for (const q of level.water) this.water(q);
    this.all.forEach((_, i) => {
      const m = level.movers?.[i - level.solids.length];
      g.save();
      if (m) { const [ox, oy] = moverAt(m, v.clock); this.rail(m); g.translate(ox, oy); }
      g.clip(this.paths[i]);
      g.fillStyle = this.look.earth; g.fill(this.paths[i]);
      for (const [m, ps] of this.edges) {
        g.strokeStyle = this.look.turf[m][0]; g.lineWidth = m === 'rock' ? 0.9 : m === 'sand' ? 3 : 2.1; g.stroke(ps[i]);
        g.strokeStyle = this.look.turf[m][1]; g.lineWidth = m === 'rock' ? 0.25 : 0.7; g.stroke(ps[i]);
      }
      g.restore();
    });
    this.padArrows();
    for (const q of level.wind ?? []) this.wind(q);
    for (const p of level.portals ?? []) { this.portal(p.from, p.r, '#8a3ffc', '#d9b3ff', 1); this.portal(p.to, p.r * 0.8, '#159f95', '#9ff5e8', -1); }

    if (ghost && ghost.state !== 'splash') { g.globalAlpha = 0.5; this.disc(ghost.x, ghost.y, PHYS.r, '#7a3f8f', '#fff'); g.globalAlpha = 1; }

    for (const r of rivals) if (r.world.state !== 'done' && r.world.state !== 'splash') this.rival(r);
    if (w.state === 'move') { this.trail.push([w.x, w.y]); if (this.trail.length > 16) this.trail.shift(); } else this.trail.shift();
    this.trail.forEach(([x, y], i) => { g.globalAlpha = (i / 16) * 0.4; g.fillStyle = w.fast ? '#ffe14d' : '#fff'; g.beginPath(); g.arc(x, y, (i / 16) * PHYS.r * 0.9, 0, 7); g.fill(); });
    g.globalAlpha = 1;

    if (w.ready && !this.wasReady && w.shots) this.pulse = 1; // a ring says the ball can be hit again
    this.wasReady = w.ready;
    if (this.pulse > 0 && w.state === 'rest') {
      g.globalAlpha = this.pulse; g.strokeStyle = '#fff'; g.lineWidth = 0.2;
      g.beginPath(); g.arc(w.x, w.y, PHYS.r + (1 - this.pulse) * 1.6, 0, 7); g.stroke(); g.globalAlpha = 1;
    }
    this.pulse = Math.max(0, this.pulse - dt * 2.5);
    if (w.onGreen && w.ready) this.putter(w, v);
    if (v.aim) this.aim(w, v.aim);
    this.rings = this.rings.filter((r) => (r.t += dt * 2.6) < 1);
    for (const r of this.rings) { g.globalAlpha = 1 - r.t; g.strokeStyle = '#ff9fbd'; g.lineWidth = 0.6; g.beginPath(); g.arc(r.x, r.y, r.r * Math.sqrt(r.t), 0, 7); g.stroke(); g.globalAlpha = 1; }
    if (w.state !== 'splash' && w.state !== 'done') this.ball(dt, w, v.glow);

    this.bits = this.bits.filter((b) => (b.life -= dt) > 0);
    for (const b of this.bits) {
      b.vy -= b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      g.globalAlpha = Math.min(1, (b.life / b.max) * 1.6); g.fillStyle = b.color; g.beginPath(); g.arc(b.x, b.y, b.size, 0, 7); g.fill();
    }
    g.globalAlpha = 1;
  }

  private backdrop(s: number) {
    const { g, w, h } = this;
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, this.look.sky[0]); sky.addColorStop(0.55, this.look.sky[1]); sky.addColorStop(1, this.look.sky[2]);
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    if (this.level.look === 'moon') {
      g.fillStyle = '#ffffffc0'; g.beginPath();
      for (let i = 0; i < 70; i++) { const x = (i * 137.5) % w, y = (i * 71.3) % (h * 0.75), r = 0.6 + (i % 4) * 0.4; g.moveTo(x + r, y); g.arc(x, y, r, 0, 7); }
      g.fill();
    }
    g.fillStyle = this.look.sun; g.beginPath(); g.arc(w * 0.74 - this.cx * 0.3, h * 0.24, Math.min(w, h) * 0.1, 0, 7); g.fill();
    const layers: [string, number, number, number][] = [[this.look.hills[0], 0.12, 0.5, 60], [this.look.hills[1], 0.25, 0.64, 44], [this.look.hills[2], 0.42, 0.78, 34]];
    layers.forEach(([color, par, base, amp], n) => {
      const off = this.cx * s * par, y0 = h * base + (this.cy - 6) * s * par * 0.5;
      const at = (x: number) => y0 + Math.sin((x + off) / (150 - n * 25) + n * 2) * amp * 0.5 + Math.sin((x + off) / 61 + n) * amp * 0.2;
      g.fillStyle = color; g.beginPath(); g.moveTo(0, h);
      for (let x = 0; x <= w + 8; x += 8) g.lineTo(x, at(x));
      g.lineTo(w, h); g.fill();
      if (!n || this.level.look === 'factory' || this.level.look === 'moon' || this.level.look === 'lava' || (this.level.look === 'desert' && n < 2)) return;
      // Rows of round orchard trees along the ridge
      const gap = 62 - n * 8, r = 7 + n * 4;
      g.beginPath();
      for (let i = Math.floor(off / gap) - 1; i * gap - off < w + gap; i++) {
        const x = i * gap - off + ((i * 7919) % 17), y = at(x) - r * 0.6; g.moveTo(x + r, y); g.arc(x, y, r, 0, 7);
      }
      g.fill();
    });
  }
  private tree(x: number, y: number, z: number) {
    const { g } = this, sway = this.calm.matches ? 0 : Math.sin(this.t * 1.3 + x) * 0.08;
    if (this.level.look === 'frost') { this.pine(x, y, z, sway); return; }
    if (this.level.look === 'desert') { this.cactus(x, y, z); return; }
    if (this.level.look === 'lava' || this.level.look === 'moon') { this.crystal(x, y, z); return; }
    if (this.level.look === 'factory') { this.cog(x, y, z); return; }
    if (this.level.look === 'jungle') { this.palm(x, y, z, sway); return; }
    const green = this.level.look === 'sky';
    g.strokeStyle = '#5b2f52'; g.lineWidth = 0.45 * z;
    g.beginPath(); g.moveTo(x, y - 0.3); g.lineTo(x + sway, y + 3 * z); g.stroke();
    const blob = (dx: number, dy: number, r: number, c: string) => { g.fillStyle = c; g.beginPath(); g.arc(x + dx * z + sway * 2, y + dy * z, r * z, 0, 7); g.fill(); };
    const [c0, c1, c2] = green ? ['#2f8a5a', '#45a866', '#7fd07c'] : ['#c9452f', '#e0603a', '#f28a4b'];
    blob(-1, 3.4, 1.4, c0); blob(1.1, 3.5, 1.5, c0); blob(0, 4.6, 1.8, c1); blob(-0.4, 5, 1, c2);
    if (green) return;
    for (const [a, b] of [[-1.2, 3.3], [0.6, 4.1], [1.5, 3.2], [-0.4, 5.2]]) blob(a, b, 0.24, '#ffd45e');
  }
  /** A slowly turning cog on a post. */
  private cog(x: number, y: number, z: number) {
    const { g } = this, a = this.calm.matches ? 0 : this.t * 0.6 + x, cy = y + 3.4 * z;
    g.strokeStyle = '#57505f'; g.lineWidth = 0.5 * z; g.beginPath(); g.moveTo(x, y - 0.3); g.lineTo(x, cy); g.stroke();
    g.strokeStyle = '#a8641f'; g.lineWidth = 0.6 * z; g.beginPath();
    for (let i = 0; i < 8; i++) { const c = Math.cos(a + i * 0.785), s = Math.sin(a + i * 0.785); g.moveTo(x + c * z, cy + s * z); g.lineTo(x + c * 1.9 * z, cy + s * 1.9 * z); }
    g.stroke();
    this.disc(x, cy, 1.45 * z, '#d98a35', '#a8641f'); this.disc(x, cy, 0.5 * z, '#57505f', '#a8641f');
  }
  private palm(x: number, y: number, z: number, sway: number) {
    const { g } = this, tx = x + 0.7 * z + sway * 2, ty = y + 4.6 * z;
    g.strokeStyle = '#7a5537'; g.lineWidth = 0.5 * z; g.beginPath(); g.moveTo(x, y - 0.3); g.quadraticCurveTo(x - 0.3 * z, y + 2.6 * z, tx, ty); g.stroke();
    [[-2.6, -0.6], [2.6, -0.6], [-2, 0.9], [2, 0.9], [0.2, 1.7]].forEach(([dx, dy], i) => {
      g.strokeStyle = i % 2 ? '#3fae5a' : '#2a8a4c'; g.lineWidth = 0.6 * z;
      g.beginPath(); g.moveTo(tx, ty); g.quadraticCurveTo(tx + dx * 0.5 * z, ty + (dy + 1) * z, tx + dx * z, ty + dy * z); g.stroke();
    });
  }
  private sign(x: number, y: number, deg: number) {
    const { g } = this;
    g.strokeStyle = '#7a4a3a'; g.lineWidth = 0.35; g.beginPath(); g.moveTo(x, y - 0.3); g.lineTo(x, y + 2.4); g.stroke();
    this.disc(x, y + 3, 1.15, '#fff6dc', this.look.earth);
    g.save(); g.translate(x, y + 3); g.rotate((deg * Math.PI) / 180);
    g.strokeStyle = '#e2376f'; g.lineWidth = 0.34; g.beginPath(); g.moveTo(-0.6, 0); g.lineTo(0.6, 0); g.moveTo(0.1, 0.5); g.lineTo(0.6, 0); g.lineTo(0.1, -0.5); g.stroke();
    g.restore();
  }
  private cactus(x: number, y: number, z: number) {
    const { g } = this;
    for (const [c, w] of [['#2f6b3f', 1.1], ['#4c9a55', 0.65]] as const) {
      g.strokeStyle = c; g.lineWidth = w * z; g.beginPath();
      g.moveTo(x, y); g.lineTo(x, y + 4.6 * z); g.moveTo(x, y + 1.7 * z); g.lineTo(x - 1.5 * z, y + 1.7 * z); g.lineTo(x - 1.5 * z, y + 3.1 * z);
      g.moveTo(x, y + 2.4 * z); g.lineTo(x + 1.5 * z, y + 2.4 * z); g.lineTo(x + 1.5 * z, y + 3.9 * z); g.stroke();
    }
    this.disc(x, y + 5.1 * z, 0.3 * z, '#ff7aa2', '#c9456f');
  }
  /** Glowing crystals for the cave and the moon. */
  private crystal(x: number, y: number, z: number) {
    const { g } = this, [dark, light] = this.level.look === 'lava' ? ['#c9362b', '#ff9a4a'] : ['#3f7fc4', '#a8e4ff'];
    for (const [dx, h, lean] of [[-0.9, 1.9, -0.5], [0.9, 2.3, 0.6], [0, 3.4, 0.1]]) {
      const bx = x + dx * z, top = y + h * z, w = 0.55 * z;
      g.fillStyle = dark; g.beginPath(); g.moveTo(bx - w, y - 0.3); g.lineTo(bx - w + lean * z, top - 0.6 * z); g.lineTo(bx + lean * z, top); g.lineTo(bx + w + lean * z, top - 0.6 * z); g.lineTo(bx + w, y - 0.3); g.fill();
      g.fillStyle = light; g.beginPath(); g.moveTo(bx - w, y - 0.3); g.lineTo(bx - w + lean * z, top - 0.6 * z); g.lineTo(bx + lean * z, top); g.lineTo(bx, y - 0.3); g.fill();
    }
  }
  private pine(x: number, y: number, z: number, sway: number) {
    const { g } = this;
    g.fillStyle = '#3a2a55'; g.fillRect(x - 0.22 * z, y - 0.3, 0.44 * z, 1.6 * z);
    for (let i = 0; i < 3; i++) {
      const b = y + (1 + i * 1.35) * z, r = (1.9 - i * 0.45) * z, top = b + 2.1 * z, dx = sway * (i + 1);
      g.fillStyle = ['#1f5c6b', '#277383', '#328a97'][i];
      g.beginPath(); g.moveTo(x - r, b); g.lineTo(x + r, b); g.lineTo(x + dx, top); g.fill();
      g.fillStyle = '#eef6ff'; // snow on the tip of each tier
      g.beginPath(); g.moveTo(x + dx, top); g.lineTo(x - r * 0.45, b + 1.15 * z); g.lineTo(x - r * 0.1, b + 1.35 * z); g.lineTo(x + r * 0.45, b + 1.1 * z); g.fill();
    }
  }
  /** Falling snow, or embers rising in the cave, drifting a little slower than the camera. */
  private snow(s: number) {
    const lava = this.level.look === 'lava';
    if ((this.level.look !== 'frost' && !lava) || this.calm.matches) return;
    const { g, w, h, t } = this, wrap = (n: number, m: number) => ((n % m) + m) % m;
    g.fillStyle = lava ? '#ff9a4ab0' : '#ffffffb0'; g.beginPath();
    for (let i = 0; i < 46; i++) {
      const r = 1 + (i % 3), x = wrap(i * 97.3 + Math.sin(t + i) * 12 - this.cx * s * 0.6, w), y = wrap(i * 53.7 + t * (lava ? -1 : 1) * (22 + (i % 5) * 9) + this.cy * s * 0.6, h);
      g.moveTo(x + r, y); g.arc(x, y, r, 0, 7);
    }
    g.fill();
  }
  private water({ x0, x1, y, floor = y - 5.2 }: Water) {
    const { g } = this, [top, mid, deep] = this.look.water, t = this.calm.matches ? 0 : this.t;
    const wave = (lift: number, phase: number, fill: string) => {
      g.fillStyle = fill; g.beginPath(); g.moveTo(x0, floor);
      for (let x = x0; x <= x1; x += 0.5) g.lineTo(x, y + lift + Math.sin(x * 1.1 + t * 2 + phase) * 0.14);
      g.lineTo(x1, floor); g.fill();
    };
    wave(0.25, 1.5, top); wave(0, 0, mid); wave(-1.6, 3, deep);
  }
  private flag() {
    const { g } = this, { x0, x1, y } = this.level.cup, x = (x0 + x1) / 2, t = this.calm.matches ? 0 : this.t;
    g.fillStyle = '#2c1429'; g.fillRect(x0 - 0.1, y - 1.8, x1 - x0 + 0.2, 1.8);
    g.strokeStyle = '#fff6dc'; g.lineWidth = 0.18; g.beginPath(); g.moveTo(x, y - 1.5); g.lineTo(x, y + 5); g.stroke();
    g.fillStyle = '#e2376f'; g.beginPath(); g.moveTo(x, y + 5);
    g.quadraticCurveTo(x + 1.3, y + 5.1 + Math.sin(t * 4) * 0.25, x + 2.7, y + 4.2 + Math.sin(t * 4 + 1) * 0.2);
    g.quadraticCurveTo(x + 1.3, y + 3.9 + Math.sin(t * 4) * 0.25, x, y + 3.4); g.fill();
  }
  /** Rings closing in on the hole while a Magnet is working. */
  private pull(reach: number) {
    const { g } = this, { x0, x1, y } = this.level.cup, t = this.calm.matches ? 0.3 : this.t * 0.9;
    g.strokeStyle = '#8fe0b0'; g.lineWidth = 0.25;
    for (let i = 0; i < 3; i++) { const u = 1 - ((t + i / 3) % 1); g.globalAlpha = 0.65 * (1 - u * 0.7); g.beginPath(); g.arc((x0 + x1) / 2, y, reach * u, 0, 7); g.stroke(); }
    g.globalAlpha = 1;
  }
  /** The track a mover runs along. */
  private rail({ points, dx, dy }: Mover) {
    const { g } = this, xs = points.map((p) => p[0]), ys = points.map((p) => p[1]);
    const x = (Math.min(...xs) + Math.max(...xs)) / 2, y = (Math.min(...ys) + Math.max(...ys)) / 2;
    g.strokeStyle = '#ffffff66'; g.lineWidth = 0.22; g.setLineDash([0.5, 0.8]);
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + dx, y + dy); g.stroke(); g.setLineDash([]);
  }
  /** Streaks blowing through the box, and a faint tint to show its edges. */
  private wind({ x0, x1, y0, y1, ax, ay }: Wind) {
    const { g } = this, t = this.calm.matches ? 0 : this.t, W = x1 - x0, H = y1 - y0, up = Math.abs(ay) > Math.abs(ax), dir = Math.sign(up ? ay : ax);
    g.fillStyle = '#ffffff1c'; g.fillRect(x0, y0, W, H);
    const long = up ? H : W, wide = up ? W : H, n = Math.round((W * H) / 16);
    g.strokeStyle = '#fff'; g.lineWidth = 0.2;
    for (let i = 0; i < n; i++) {
      const u = (i * 0.618 + (t * (11 + (i % 4) * 3)) / long) % 1, a = (dir > 0 ? u : 1 - u) * long, b = ((i * 0.7549) % 1) * wide, len = 2.2 * dir;
      g.globalAlpha = Math.sin(u * Math.PI) * 0.75;
      g.beginPath();
      if (up) { g.moveTo(x0 + b, y0 + a); g.lineTo(x0 + b, Math.max(y0, Math.min(y1, y0 + a + len))); } else { g.moveTo(x0 + a, y0 + b); g.lineTo(Math.max(x0, Math.min(x1, x0 + a + len)), y0 + b); }
      g.stroke();
    }
    g.globalAlpha = 1;
  }
  private portal([x, y]: Pt, r: number, dark: string, light: string, way: number) {
    const { g } = this, a = this.calm.matches ? 0 : this.t * 2.4 * way;
    g.globalAlpha = 0.35; g.fillStyle = light; g.beginPath(); g.arc(x, y, r * 1.25, 0, 7); g.fill(); g.globalAlpha = 1;
    this.disc(x, y, r, dark, light);
    g.strokeStyle = light; g.lineWidth = 0.28;
    for (const [q, n] of [[0.72, 0], [0.42, 2]]) { g.beginPath(); g.arc(x, y, r * q, a + n, a + n + 4); g.stroke(); }
  }
  private padArrows() {
    const { g } = this, t = this.calm.matches ? 0.5 : (this.t * 1.4) % 1;
    for (const s of this.level.solids) s.points.forEach(([ax, ay], i) => {
      if (s.mats[i] !== 'pad') return;
      const bx = s.points[i + 1][0], x = (ax + bx) / 2;
      g.fillStyle = '#ff9fbd'; g.beginPath(); g.roundRect(ax, ay - 0.35, bx - ax, 0.5, 0.25); g.fill();
      g.strokeStyle = '#fff'; g.lineWidth = 0.28; g.globalAlpha = 1 - t;
      g.beginPath(); g.moveTo(x - 0.8, ay + 0.8 + t * 1.6); g.lineTo(x, ay + 1.5 + t * 1.6); g.lineTo(x + 0.8, ay + 0.8 + t * 1.6); g.stroke(); g.globalAlpha = 1;
    });
  }
  private disc(x: number, y: number, r: number, fill: string, line: string) {
    const { g } = this; g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = fill; g.fill(); g.strokeStyle = line; g.lineWidth = 0.12; g.stroke();
  }
  private rival({ name, color, world }: Rival) {
    const { g } = this, { x, y } = world;
    this.mood(world);
    this.disc(x, y, PHYS.r * 1.04, color, this.look.earth);
    g.save(); g.translate(x, y); g.rotate(-x / PHYS.r);
    g.strokeStyle = '#fffdf6'; g.lineWidth = 0.17; g.beginPath(); g.moveTo(-0.34, 0); g.lineTo(0.34, 0); g.stroke();
    g.restore();
    g.save(); g.translate(x, y + 1); g.scale(1, -1); // text is drawn y-down
    g.font = "0.95px 'Lilita One', system-ui, sans-serif"; g.textAlign = 'center';
    g.lineWidth = 0.22; g.strokeStyle = this.look.earth; g.strokeText(name, 0, 0); g.fillStyle = color; g.fillText(name, 0, 0);
    g.restore();
  }
  /** Shows a Float or Heavy ball for what it is. */
  private mood(w: World) {
    const { g } = this, flap = this.calm.matches ? 0 : Math.sin(this.t * 14) * 0.25;
    if (w.floating) for (const s of [-1, 1]) {
      g.fillStyle = '#fff'; g.strokeStyle = this.look.earth; g.lineWidth = 0.1;
      g.beginPath(); g.moveTo(w.x + s * 0.4, w.y); g.quadraticCurveTo(w.x + s * 1, w.y + 1 + flap, w.x + s * 1.5, w.y + 0.5 + flap); g.quadraticCurveTo(w.x + s * 1.1, w.y - 0.1, w.x + s * 0.4, w.y); g.fill(); g.stroke();
    }
    if (w.heavy) this.disc(w.x, w.y, PHYS.r * 1.45, '#6d5a8f', this.look.earth);
  }
  private ball(dt: number, w: World, glow: View['glow']) {
    const { g } = this;
    if (w.state === 'move') this.spin -= (w.vx * dt) / PHYS.r;
    this.mood(w);
    if (glow) {
      g.globalAlpha = 0.45 + Math.sin(this.t * 7) * 0.15; g.fillStyle = '#ffb52e';
      g.beginPath(); g.arc(w.x, w.y, PHYS.r * 1.7, 0, 7); g.fill(); g.globalAlpha = 1;
    }
    this.disc(w.x, w.y, PHYS.r * 1.04, '#fffdf6', this.look.earth);
    g.save(); g.translate(w.x, w.y); g.rotate(this.spin);
    g.strokeStyle = glow === 'sticky' ? '#ffb52e' : '#e2376f'; g.lineWidth = 0.17; g.beginPath(); g.moveTo(-0.38, 0); g.lineTo(0.38, 0); g.stroke();
    g.restore();
  }
  /** Stands behind the ball and swings back with the drag. */
  private putter(w: World, v: View) {
    const { g } = this, side = v.aim && v.look < 0 ? -1 : 1, back = v.aim ? v.aim.power * 1.6 : 0;
    g.save(); g.translate(w.x - side * (PHYS.r + 0.3 + back), w.y - PHYS.r); g.scale(side, 1); g.rotate(-back * 0.12);
    g.strokeStyle = '#fff6dc'; g.lineWidth = 0.2; g.beginPath(); g.moveTo(-0.2, 0.3); g.lineTo(-1.3, 4.2); g.stroke();
    g.strokeStyle = '#e2376f'; g.lineWidth = 0.36; g.beginPath(); g.moveTo(-1.05, 3.3); g.lineTo(-1.3, 4.2); g.stroke();
    g.fillStyle = '#fff6dc'; g.strokeStyle = this.look.earth; g.lineWidth = 0.12; g.beginPath(); g.roundRect(-0.65, 0.05, 0.75, 0.6, 0.15); g.fill(); g.stroke();
    g.restore();
  }
  private aim(w: World, a: NonNullable<View['aim']>) {
    const { g } = this;
    g.globalAlpha = a.ready ? 1 : 0.35;
    a.pts.forEach(([x, y], i) => this.disc(x, y, Math.max(0.1, 0.32 - i * 0.012), '#fff', this.look.earth));
    // Power ring around the ball
    g.lineWidth = 0.32; g.strokeStyle = '#47234166'; g.beginPath(); g.arc(w.x, w.y, 1.25, 0, 6.2832); g.stroke();
    g.strokeStyle = a.power > 0.85 ? '#e2376f' : a.power > 0.5 ? '#ffb52e' : '#fff';
    g.beginPath(); g.arc(w.x, w.y, 1.25, Math.PI / 2, Math.PI / 2 - a.power * 6.2832, true); g.stroke();
    g.globalAlpha = 1;
  }
}

/** A small map of a course for its card. */
export function drawMap(canvas: HTMLCanvasElement, level: Level) {
  const g = canvas.getContext('2d')!, look = LOOKS[level.look], { width: w, height: h } = canvas, { x0, x1 } = level.bounds;
  const ys = level.route.map(([, y]) => y), mid = (Math.min(...ys) + Math.max(...ys)) / 2;
  const s = Math.min(w / (x1 - x0), h / (Math.max(...ys) - Math.min(...ys) + 18));
  const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, look.sky[0]); sky.addColorStop(1, look.sky[1]);
  g.fillStyle = sky; g.fillRect(0, 0, w, h);
  g.setTransform(s, 0, 0, -s, w / 2 - ((x0 + x1) / 2) * s, h / 2 + (mid + 2) * s);
  g.fillStyle = look.water[1];
  for (const q of level.water) g.fillRect(q.x0, q.y - 5, q.x1 - q.x0, 5);
  const all = [...level.solids, ...(level.movers ?? [])];
  for (const { points } of all) { g.beginPath(); points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fillStyle = look.earth; g.fill(); }
  for (const q of level.wind ?? []) { g.fillStyle = '#ffffff50'; g.fillRect(q.x0, q.y0, q.x1 - q.x0, q.y1 - q.y0); }
  for (const p of level.portals ?? []) for (const [c, [x, y]] of [['#a45cff', p.from], ['#3fd6c6', p.to]] as const) { g.fillStyle = c; g.beginPath(); g.arc(x, y, 5 / s, 0, 7); g.fill(); }
  for (const { points, mats } of all) points.forEach(([x, y], i) => {
    if (!mats[i]) return;
    const [bx, by] = points[(i + 1) % points.length];
    g.strokeStyle = look.turf[mats[i]][1]; g.lineWidth = 3 / s; g.beginPath(); g.moveTo(x, y); g.lineTo(bx, by); g.stroke();
  });
  const fx = (level.cup.x0 + level.cup.x1) / 2, fy = level.cup.y, u = 5 / s;
  g.strokeStyle = '#fff'; g.lineWidth = 2.5 / s; g.beginPath(); g.moveTo(fx, fy); g.lineTo(fx, fy + u * 3.6); g.stroke();
  g.fillStyle = '#e2376f'; g.beginPath(); g.moveTo(fx, fy + u * 3.6); g.lineTo(fx + u * 2, fy + u * 2.8); g.lineTo(fx, fy + u * 2); g.fill();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(level.tee[0], level.tee[1] + u * 0.7, u * 0.8, 0, 7); g.fill();
}
