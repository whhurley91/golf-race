import type { Level, Material } from '../sim/level';
import { PHYS, type Fx, type World } from '../sim/world';

const TURF: Record<Material, [string, string]> = { // [body, lit top edge]
  grass: ['#5f9a3c', '#a6cf4f'], green: ['#3fae6a', '#a4f0a8'], sand: ['#ecc27a', '#ffe9b8'],
  pad: ['#e2376f', '#ff9fbd'], rock: ['#5b2f52', '#7d4570'],
};
const EARTH = '#472341';
const TREES: [number, number, number][] = [ // x, ground y, size
  [-3, 0, 1.2], [9, 0, 0.9], [13.5, 0, 1.3], [33.5, 6, 1.1], [60, 6, 1.3], [65, 6, 0.8], [88, 6, 1], [93.6, 6, 0.8],
  [110, 21, 0.9], [123.5, 21, 1.1], [172.6, 8, 0.4],
];
interface Bit { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; color: string; g: number }
export interface View { aim: { pts: [number, number][]; power: number; ready: boolean } | null; look: number }

export class Scene {
  private g: CanvasRenderingContext2D;
  private w = 1; private h = 1; private dpr = 1;
  private cx = 0; private cy = 6; private zoom = 1;
  private paths: Path2D[]; private edges = new Map<Material, Path2D[]>();
  private bits: Bit[] = [];
  private trail: [number, number][] = [];
  private spin = 0; private shake = 0; private pulse = 0; private wasReady = true; private t = 0;
  private calm = matchMedia('(prefers-reduced-motion: reduce)');

  constructor(private canvas: HTMLCanvasElement, private level: Level) {
    this.g = canvas.getContext('2d')!;
    this.paths = level.solids.map((s) => {
      const p = new Path2D(); s.points.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); p.closePath(); return p;
    });
    for (const m of ['rock', 'grass', 'green', 'sand', 'pad'] as Material[]) {
      this.edges.set(m, level.solids.map((s) => {
        const p = new Path2D();
        s.points.forEach(([x, y], i) => {
          if ((s.mats[i] ?? 'rock') !== m) return;
          const [bx, by] = s.points[(i + 1) % s.points.length]; p.moveTo(x, y); p.lineTo(bx, by);
        });
        return p;
      }));
    }
    new ResizeObserver(() => this.resize()).observe(canvas);
    this.resize();
  }
  private resize() {
    this.dpr = Math.min(2, devicePixelRatio || 1);
    this.w = Math.max(1, this.canvas.clientWidth); this.h = Math.max(1, this.canvas.clientHeight);
    this.canvas.width = Math.round(this.w * this.dpr); this.canvas.height = Math.round(this.h * this.dpr);
  }
  reset(w: World) { this.bits = []; this.trail = []; this.cx = w.x + 8; this.cy = w.y + 5; this.shake = 0; this.zoom = 1; }

  react(e: Fx) {
    const burst = (n: number, colors: string[], sp: number, g = 25, up = 0.5) => {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * 6.283, v = sp * (0.3 + Math.random());
        const max = 0.35 + Math.random() * 0.5;
        this.bits.push({ x: e.x, y: e.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v + sp * up, life: max, max, size: 0.12 + Math.random() * 0.22, color: colors[i % colors.length], g });
      }
    };
    if (e.k === 'hit') { burst(8, ['#fff', '#a6cf4f'], 5); this.shake = e.v / 90; }
    if (e.k === 'bounce' && e.v > 5) burst(5, ['#a6cf4f', '#fff3d6'], 4);
    if (e.k === 'sand') burst(16, ['#ffe9b8', '#ecc27a'], 6);
    if (e.k === 'pad') { burst(14, ['#ff9fbd', '#fff'], 8); this.shake = 0.35; }
    if (e.k === 'splash') burst(26, ['#c9f4f2', '#4fb3bf', '#fff'], 9, 30, 1);
    if (e.k === 'stick') burst(12, ['#ffb52e', '#ffe08a'], 5);
    if (e.k === 'boost') { burst(24, ['#ff5a36', '#ffb52e', '#fff3d6'], 9, 0, 0); this.shake = 0.5; }
    if (e.k === 'cup') burst(this.calm.matches ? 0 : 70, ['#e2376f', '#ffb52e', '#fff', '#a4f0a8', '#4fb3bf'], 15, 18, 1.1);
  }

  draw(dt: number, w: World, ghost: World | null, v: View) {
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
    const S = s * this.dpr;
    g.setTransform(S, 0, 0, -S, (this.w / 2 - (this.cx + jx) * s) * this.dpr, (this.h / 2 + (this.cy + jy) * s) * this.dpr);
    g.lineJoin = g.lineCap = 'round';

    for (const [x, y, z] of TREES) if (z && Math.abs(x - this.cx) < hw + 5) this.tree(x, y, z);
    this.flag();
    for (const q of level.water) this.water(q);
    level.solids.forEach((_, i) => {
      g.save(); g.clip(this.paths[i]);
      g.fillStyle = EARTH; g.fill(this.paths[i]);
      for (const [m, ps] of this.edges) {
        g.strokeStyle = TURF[m][0]; g.lineWidth = m === 'rock' ? 0.9 : m === 'sand' ? 3 : 2.1; g.stroke(ps[i]);
        g.strokeStyle = TURF[m][1]; g.lineWidth = m === 'rock' ? 0.25 : 0.7; g.stroke(ps[i]);
      }
      g.restore();
    });
    this.padArrows();

    if (ghost && ghost.state !== 'splash') { g.globalAlpha = 0.5; this.disc(ghost.x, ghost.y, PHYS.r, '#7a3f8f', '#fff'); g.globalAlpha = 1; }

    if (w.state === 'move') { this.trail.push([w.x, w.y]); if (this.trail.length > 16) this.trail.shift(); } else this.trail.shift();
    this.trail.forEach(([x, y], i) => { g.globalAlpha = (i / 16) * 0.4; g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, (i / 16) * PHYS.r * 0.9, 0, 7); g.fill(); });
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
    if (w.state !== 'splash' && w.state !== 'done') this.ball(dt, w);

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
    sky.addColorStop(0, '#58b9c4'); sky.addColorStop(0.55, '#bfe3cf'); sky.addColorStop(1, '#ffe2a6');
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff6dc'; g.beginPath(); g.arc(w * 0.74 - this.cx * 0.3, h * 0.24, Math.min(w, h) * 0.1, 0, 7); g.fill();
    const layers: [string, number, number, number][] = [['#f3b98a', 0.12, 0.5, 60], ['#e58a63', 0.25, 0.64, 44], ['#b9525a', 0.42, 0.78, 34]];
    layers.forEach(([color, par, base, amp], n) => {
      const off = this.cx * s * par, y0 = h * base + (this.cy - 6) * s * par * 0.5;
      const at = (x: number) => y0 + Math.sin((x + off) / (150 - n * 25) + n * 2) * amp * 0.5 + Math.sin((x + off) / 61 + n) * amp * 0.2;
      g.fillStyle = color; g.beginPath(); g.moveTo(0, h);
      for (let x = 0; x <= w + 8; x += 8) g.lineTo(x, at(x));
      g.lineTo(w, h); g.fill();
      if (!n) return;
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
    g.strokeStyle = '#5b2f52'; g.lineWidth = 0.45 * z;
    g.beginPath(); g.moveTo(x, y - 0.3); g.lineTo(x + sway, y + 3 * z); g.stroke();
    const blob = (dx: number, dy: number, r: number, c: string) => { g.fillStyle = c; g.beginPath(); g.arc(x + dx * z + sway * 2, y + dy * z, r * z, 0, 7); g.fill(); };
    blob(-1, 3.4, 1.4, '#c9452f'); blob(1.1, 3.5, 1.5, '#c9452f'); blob(0, 4.6, 1.8, '#e0603a'); blob(-0.4, 5, 1, '#f28a4b');
    for (const [a, b] of [[-1.2, 3.3], [0.6, 4.1], [1.5, 3.2], [-0.4, 5.2]]) blob(a, b, 0.24, '#ffd45e');
  }
  private water({ x0, x1, y }: { x0: number; x1: number; y: number }) {
    const { g } = this, t = this.calm.matches ? 0 : this.t;
    const wave = (lift: number, phase: number, fill: string) => {
      g.fillStyle = fill; g.beginPath(); g.moveTo(x0, -1);
      for (let x = x0; x <= x1; x += 0.5) g.lineTo(x, y + lift + Math.sin(x * 1.1 + t * 2 + phase) * 0.14);
      g.lineTo(x1, -1); g.fill();
    };
    wave(0.25, 1.5, '#8fdcd8'); wave(0, 0, '#2f93a6'); wave(-1.6, 3, '#22788f');
  }
  private flag() {
    const { g } = this, { x0, x1, y } = this.level.cup, x = (x0 + x1) / 2, t = this.calm.matches ? 0 : this.t;
    g.fillStyle = '#2c1429'; g.fillRect(x0 - 0.1, y - 1.8, x1 - x0 + 0.2, 1.8);
    g.strokeStyle = '#fff6dc'; g.lineWidth = 0.18; g.beginPath(); g.moveTo(x, y - 1.5); g.lineTo(x, y + 5); g.stroke();
    g.fillStyle = '#e2376f'; g.beginPath(); g.moveTo(x, y + 5);
    g.quadraticCurveTo(x + 1.3, y + 5.1 + Math.sin(t * 4) * 0.25, x + 2.7, y + 4.2 + Math.sin(t * 4 + 1) * 0.2);
    g.quadraticCurveTo(x + 1.3, y + 3.9 + Math.sin(t * 4) * 0.25, x, y + 3.4); g.fill();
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
  private ball(dt: number, w: World) {
    const { g } = this;
    if (w.state === 'move') this.spin -= (w.vx * dt) / PHYS.r;
    if (w.armed) {
      g.globalAlpha = 0.45 + Math.sin(this.t * 7) * 0.15; g.fillStyle = '#ffb52e';
      g.beginPath(); g.arc(w.x, w.y, PHYS.r * 1.7, 0, 7); g.fill(); g.globalAlpha = 1;
    }
    this.disc(w.x, w.y, PHYS.r * 1.04, '#fffdf6', EARTH);
    g.save(); g.translate(w.x, w.y); g.rotate(this.spin);
    g.strokeStyle = w.armed === 'sticky' ? '#ffb52e' : '#e2376f'; g.lineWidth = 0.17; g.beginPath(); g.moveTo(-0.38, 0); g.lineTo(0.38, 0); g.stroke();
    g.restore();
  }
  /** Stands behind the ball and swings back with the drag. */
  private putter(w: World, v: View) {
    const { g } = this, side = v.aim && v.look < 0 ? -1 : 1, back = v.aim ? v.aim.power * 1.6 : 0;
    g.save(); g.translate(w.x - side * (PHYS.r + 0.3 + back), w.y - PHYS.r); g.scale(side, 1); g.rotate(-back * 0.12);
    g.strokeStyle = '#fff6dc'; g.lineWidth = 0.2; g.beginPath(); g.moveTo(-0.2, 0.3); g.lineTo(-1.3, 4.2); g.stroke();
    g.strokeStyle = '#e2376f'; g.lineWidth = 0.36; g.beginPath(); g.moveTo(-1.05, 3.3); g.lineTo(-1.3, 4.2); g.stroke();
    g.fillStyle = '#fff6dc'; g.strokeStyle = EARTH; g.lineWidth = 0.12; g.beginPath(); g.roundRect(-0.65, 0.05, 0.75, 0.6, 0.15); g.fill(); g.stroke();
    g.restore();
  }
  private aim(w: World, a: NonNullable<View['aim']>) {
    const { g } = this;
    g.globalAlpha = a.ready ? 1 : 0.35;
    a.pts.forEach(([x, y], i) => this.disc(x, y, 0.32 - i * 0.012, '#fff', EARTH));
    // Power ring around the ball
    g.lineWidth = 0.32; g.strokeStyle = '#47234166'; g.beginPath(); g.arc(w.x, w.y, 1.25, 0, 6.2832); g.stroke();
    g.strokeStyle = a.power > 0.85 ? '#e2376f' : a.power > 0.5 ? '#ffb52e' : '#fff';
    g.beginPath(); g.arc(w.x, w.y, 1.25, Math.PI / 2, Math.PI / 2 - a.power * 6.2832, true); g.stroke();
    g.globalAlpha = 1;
  }
}
