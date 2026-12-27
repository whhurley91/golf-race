export type Material = 'grass' | 'green' | 'sand' | 'pad' | 'rock' | 'ice' | 'rubber';
export type Pt = readonly [number, number];
/** Closed polygon. `mats[i]` is the surface from points[i] to points[i+1]; the default is rock. */
export interface Solid { points: Pt[]; mats: Record<number, Material> }
/** `floor`: where it ends below, for pools with a way through underneath. */
export interface Water { x0: number; x1: number; y: number; floor?: number }
export type LookName = 'autumn' | 'frost' | 'desert' | 'lava' | 'moon';
export interface Level {
  id: string; name: string; look: LookName; tee: Pt;
  /** Share of normal gravity, if not 1. */
  gravity?: number;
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

/** Wide river gaps, a high wall with a pad at its foot, and a rock arch over the way down. */
export const canyon: Level = {
  id: 'canyon-1', name: 'Dusty Canyon', look: 'desert',
  signs: [[30, 5, 30], [67, 5, 70], [89, 17, 0], [131, 6, 45]],
  tee: [2, 0.5],
  route: [[2, 0.5], [22, 5.5], [50, 8.5], [70, 5.5], [82, 17.5], [116, 6.5], [148, 13.5], [180, 7]],
  trees: [[-3, 0, 1.1], [10, 0, 0.8], [27, 5, 1.2], [52, 8, 1], [56, 8, 0.7], [81, 17, 1.2], [110, 6, 0.9], [127, 6, 1.1], [151, 13, 0.8], [196, 11, 0.9]],
  cup: { x0: 179.2, x1: 180.8, y: 6.6 },
  bounds: { x0: -6, x1: 200, y0: -14 },
  water: [{ x0: 34, x1: 44, y: -1.5 }, { x0: 93, x1: 106, y: -1.5 }, { x0: 133, x1: 144, y: -1.5 }],
  solids: [
    solid([-6, 90], [-6, 0, 'grass'], [16, 0, 'grass'], [21, 5, 'grass'], [34, 5], [35, -6], [43, -6], [44, 8, 'grass'],
      [59, 8, 'grass'], [62, 5, 'sand'], [70, 5, 'pad'], [74, 5], [76, 17, 'grass'], [93, 17], [94, -6], [105, -6], [106, 6, 'grass'],
      [133, 6], [134, -6], [143, -6], [144, 13, 'grass'], [154, 13, 'grass'], [158, 8, 'sand'], [163, 8, 'grass'],
      [165, 8, 'green'], [172, 6.6, 'green'], [179.2, 6.6], [179.2, 5], [180.8, 5], [180.8, 6.6, 'green'], [188, 7, 'grass'], [192, 11, 'grass'], [200, 11],
      [200, 90], [216, 90], [216, -14], [-22, -14], [-22, 90]),
    // Hanging rock with a rubber face: overhit the wall climb and it throws you back
    solid([85, 26, 'rubber'], [83, 42], [94, 46], [96, 28]),
    // Arch over the landing
    solid([113, 14], [112, 19, 'grass'], [120, 20, 'grass'], [124, 17], [122, 14]),
  ],
};

/** The way is down, zigzagging through a low cave with lava on every floor. Chutes drop you a floor early. */
export const ember: Level = {
  id: 'ember-1', name: 'Ember Depths', look: 'lava',
  signs: [[49, 52, -45], [47, 38, 180], [22, 38, 225], [53, 24, -45], [41, 10, 180]],
  tee: [2, 52.5],
  route: [[2, 52.5], [56, 52.5], [68, 38.5], [14, 38.5], [4, 24.5], [60, 24.5], [70, 10.5], [8, 10]],
  trees: [[-3, 52, 1], [12, 52, 0.7], [35, 52, 1.1], [76, 38, 1], [30, 38, 0.6], [-3, 24, 1.1], [16, 24, 0.7], [76, 10, 1.2], [36, 10, 0.8], [-3, 11, 0.6]],
  cup: { x0: 7.2, x1: 8.8, y: 9.6 },
  bounds: { x0: -6, x1: 80, y0: -8 },
  water: [{ x0: 20, x1: 27, y: 50.6, floor: 47 }, { x0: 53, x1: 59, y: 36.6, floor: 33 }, { x0: 35, x1: 41, y: 22.6, floor: 19 }, { x0: 45, x1: 54, y: 8.6 }],
  solids: [
    // Cave walls and the bottom floor
    solid([-6, 90], [-6, 11, 'grass'], [-2, 10, 'green'], [2, 9.6, 'green'], [7.2, 9.6], [7.2, 8], [8.8, 8], [8.8, 9.6, 'green'], [20, 10, 'green'], [24, 10.4, 'grass'],
      [45, 10.4], [46, 4], [53, 4], [54, 10.4, 'grass'], [80, 10.4], [80, 90], [96, 90], [96, -8], [-22, -8], [-22, 90]),
    // Roof
    solid([-6.5, 90], [80.5, 90], [80.5, 68], [62, 66], [44, 69], [30, 64], [16, 68], [-6.5, 66]),
    // First floor down
    solid([-6.5, 47], [-6.5, 52, 'grass'], [20, 52], [21, 48.5], [26, 48.5], [27, 52, 'grass'], [40, 52, 'sand'], [45, 52, 'grass'], [54, 52], [52, 47]),
    // Second, either side of its chute
    solid([18, 38, 'grass'], [26, 38, 'ice'], [36, 38, 'grass'], [38.5, 38, 'grass'], [39.5, 39.2], [39.5, 33], [20, 33]),
    solid([41.7, 39.2, 'grass'], [42.7, 38, 'grass'], [53, 38], [54, 34.5], [58, 34.5], [59, 38, 'grass'], [80.5, 38], [80.5, 33], [41.7, 33]),
    // Third
    solid([-6.5, 24, 'grass'], [24.5, 24, 'grass'], [25.5, 25.2], [25.5, 19], [-6.5, 19]),
    solid([27.7, 25.2, 'grass'], [28.7, 24, 'grass'], [35, 24], [36, 20.5], [40, 20.5], [41, 24, 'grass'], [58, 24], [56, 19], [27.7, 19]),
  ],
};

/** Half gravity: huge, slow jumps between rocks over empty space. Dusty craters catch the ball. */
export const moon: Level = {
  id: 'moon-1', name: 'Moonshot', look: 'moon', gravity: 0.5,
  signs: [[34, 3, 40], [82, 12, 0], [130, 7, 25]],
  tee: [2, 0.5],
  route: [[2, 0.5], [36, 3.5], [72, 11], [120, 6], [160, 11], [194, 9.5]],
  trees: [[-3, 0, 1], [13, 0, 0.8], [30.5, 3, 1.1], [84.5, 12, 0.9], [112, 6.4, 1], [153, 12, 1.2], [171, 12, 0.7], [212, 14, 1]],
  cup: { x0: 193.2, x1: 194.8, y: 9.6 },
  bounds: { x0: -6, x1: 216, y0: -22 },
  water: [],
  solids: [
    solid([-6, 220], [-6, 0, 'grass'], [15, 0, 'grass'], [18, -2, 'sand'], [25, -2, 'grass'], [28, 3, 'grass'], [38, 3, 'grass'], [39.5, 4.5], [36, -22], [-22, -22], [-22, 220]),
    solid([58, 12], [60, 13.5, 'grass'], [62, 12, 'grass'], [67, 10, 'sand'], [79, 10, 'grass'], [81, 12, 'grass'], [85, 12, 'grass'], [87, 13.5], [88, 11], [78, 3], [66, 4]),
    // Low stepping stone between the big ones, with a pad
    solid([96, -4], [96, -2, 'pad'], [101, -2], [101, -4], [98.5, -7]),
    solid([107, 7], [109, 8.5, 'grass'], [111, 7, 'grass'], [114, 5, 'sand'], [126, 5, 'grass'], [128, 7, 'grass'], [133, 7, 'grass'], [134.5, 8.5], [135, 6], [126, -2], [114, -1]),
    solid([150, -22], [148, 12, 'grass'], [155, 12, 'grass'], [158, 10, 'sand'], [167, 10, 'grass'], [169, 12, 'grass'], [173, 12, 'grass'], [176, 10, 'green'], [183, 9.6, 'green'], [193.2, 9.6], [193.2, 8], [194.8, 8], [194.8, 9.6, 'green'], [204, 10, 'grass'],
      [208, 14, 'grass'], [216, 14], [216, 220], [232, 220], [232, -22]),
  ],
};

export const levels = [orchard, frost, canyon, ember, moon];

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
