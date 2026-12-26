export type Material = 'grass' | 'green' | 'sand' | 'pad' | 'rock' | 'ice';
export type Pt = readonly [number, number];
/** Closed polygon. `mats[i]` is the surface from points[i] to points[i+1]; the default is rock. */
export interface Solid { points: Pt[]; mats: Record<number, Material> }
export interface Water { x0: number; x1: number; y: number }
export interface Level {
  id: string; name: string; look: 'autumn' | 'frost'; tee: Pt;
  /** The way to the hole, used for the progress bar. */
  route: Pt[];
  /** Scenery only: x, ground height, size. */
  trees: [number, number, number][];
  /** Arrow signposts: x, ground height, direction in degrees (0 right, 90 up). */
  signs: [number, number, number][];
  cup: { x0: number; x1: number; y: number };
  solids: Solid[]; water: Water[]; bounds: { x0: number; x1: number; y0: number };
}

/** Builds a solid from [x, y, material of the edge that starts here]. */
const solid = (...p: [number, number, Material?][]): Solid => ({
  points: p.map(([x, y]) => [x, y] as const),
  mats: Object.fromEntries(p.flatMap((q, i) => (q[2] ? [[i, q[2]]] : []))),
});

export const orchard: Level = {
  id: 'orchard-1', name: 'Orchard Run', look: 'autumn',
  signs: [[102.4, 6, 0]],
  route: [[2, 0.5], [160, 5.6]],
  trees: [
    [-3, 0, 1.2], [9, 0, 0.9], [13.5, 0, 1.3], [33.5, 6, 1.1], [60, 6, 1.3], [65, 6, 0.8], [88, 6, 1], [93.6, 6, 0.8],
  [110, 21, 0.9], [123.5, 21, 1.1], [172.6, 8, 0.4],
  ],
  tee: [2, 0.5],
  cup: { x0: 159.2, x1: 160.8, y: 5.6 },
  bounds: { x0: -6, x1: 174, y0: -12 },
  water: [{ x0: 76, x1: 85, y: 4.2 }, { x0: 112, x1: 119, y: 4.2 }],
  solids: [
    solid(
      [-6, 80], [-6, 0, 'grass'], [18, 0, 'grass'], [30, 6, 'grass'], [38, 6, 'grass'],
      [42, 3, 'sand'], [52, 3, 'grass'], [56, 6, 'grass'],
      [76, 6], [77, 0], [84, 0], [85, 6, 'grass'],
      [96.5, 6, 'pad'], [100, 6, 'grass'],
      [112, 6], [113, 0], [118, 0], [119, 6, 'grass'],
      // Nearly flat, so the ball stops on it and has to be putted
      [141, 6, 'green'], [151, 5.6, 'green'], [159.2, 5.6], [159.2, 4], [160.8, 4], [160.8, 5.6, 'green'],
      [167, 5.9, 'grass'], [172, 8, 'grass'], [174, 8], [174, 80], [190, 80], [190, -12], [-22, -12], [-22, 80],
    ),
    // Canopy over the green: stops lobs from the mesa, lets low shots from the tunnel through
    solid([149, 10.5], [149, 18.5], [140, 18.5], [140, 20], [175, 36], [175, 10.5]),
    // The mesa: over the top is safe, the tunnel underneath is the shortcut
    solid([104, 9], [104, 15, 'grass'], [108, 15], [108, 21, 'grass'], [112, 21, 'grass'],
      [113, 19.5, 'sand'], [120, 19.5, 'grass'], [121, 21, 'grass'], [126, 21], [126, 27], [129, 27], [130, 14, 'sand'], [143, 14], [143.5, 15.2, 'grass'], [145, 15.2], [145, 9]),
  ],
};

/** A climb: right along the ground, back left across the ice, then up from the pad.
 *  Falling off costs height. With Rocket you can go straight up the right-hand side. */
export const frost: Level = {
  id: 'frost-1', name: 'Frost Climb', look: 'frost',
  signs: [[49, 0, 40], [76, 12, 135], [44, 21, 180], [12, 21, 180], [-4.8, 21, 60], [17, 33, 0]],
  tee: [2, 0.5],
  route: [[2, 0.5], [62, 0.5], [74, 12.5], [56, 21.5], [0, 21.5], [12, 33.5], [56, 33]],
  trees: [[-3.5, 0, 1], [11, 0, 1.2], [15, 0, 0.8], [36, 0, 1], [64, 5, 0.8], [80, 12, 1.3], [83.5, 12, 0.9], [54, 21, 0.8], [15, 21, 0.9], [13, 33, 1], [27, 36, 1.1]],
  cup: { x0: 55.2, x1: 56.8, y: 33 },
  bounds: { x0: -6, x1: 86, y0: -14 },
  water: [{ x0: 24, x1: 32, y: -1.8 }],
  solids: [
    solid(
      [-6, 90], [-6, 25], [-6, 21, 'grass'], [-2, 21, 'pad'], [2, 21, 'grass'], [4, 21], [2, 17], [-6, 14],
      [-6, 0, 'grass'], [24, 0], [25, -6], [31, -6], [32, 0, 'grass'],
      [39, 0, 'ice'], [52, 0, 'grass'], [60, 0], [60, 5, 'grass'], [68, 5], [68, 12, 'grass'], [86, 12],
      [86, 90], [102, 90], [102, -14], [-22, -14], [-22, 90],
    ),
    // Middle deck, crossed right to left
    solid([10, 18], [10, 21, 'grass'], [18, 21, 'grass'], [20, 19.5, 'sand'], [27, 19.5, 'grass'], [29, 21, 'grass'],
      [32, 21, 'ice'], [48, 21, 'grass'], [63, 21], [61, 17.5]),
    // Top deck, with the green
    solid([10, 29.5], [9, 33, 'grass'], [20, 33, 'grass'], [24, 36, 'grass'], [30, 36, 'grass'], [34, 33, 'grass'],
      [40, 33, 'green'], [55.2, 33], [55.2, 31.4], [56.8, 31.4], [56.8, 33, 'green'], [61, 33, 'grass'], [62, 34.5, 'grass'], [64, 34.5], [63, 29.5]),
  ],
};

export const levels = [orchard, frost];

/** How far along the route the nearest point to (x, y) is, from 0 to 1. */
export function progress({ route }: Level, x: number, y: number): number {
  let total = 0, best = Infinity, at = 0;
  for (let i = 0; i + 1 < route.length; i++) {
    const [ax, ay] = route[i], dx = route[i + 1][0] - ax, dy = route[i + 1][1] - ay, len = Math.sqrt(dx * dx + dy * dy);
    const u = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (len * len)));
    const ex = x - ax - dx * u, ey = y - ay - dy * u, d = ex * ex + ey * ey;
    if (d < best) { best = d; at = total + len * u; }
    total += len;
  }
  return at / total;
}
