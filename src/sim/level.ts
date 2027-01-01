export type Material = 'grass' | 'green' | 'sand' | 'pad' | 'rock' | 'ice' | 'rubber';
export type Pt = readonly [number, number];
/** Closed polygon. `mats[i]` is the surface from points[i] to points[i+1]; the default is rock. */
export interface Solid { points: Pt[]; mats: Record<number, Material> }
/** `floor`: where it ends below, for pools with a way through underneath. */
export interface Water { x0: number; x1: number; y: number; floor?: number }
/** A solid that slides from its drawn place to (dx, dy) away and back. `period` is seconds for the round trip. */
export interface Mover extends Solid { dx: number; dy: number; period: number; phase?: number }
/** Pushes balls in the air inside the box. */
export interface Wind { x0: number; x1: number; y0: number; y1: number; ax: number; ay: number }
/** One way: a ball that touches `from` comes out of `to` with velocity `out`. */
export interface Portal { from: Pt; to: Pt; r: number; out: Pt }
export type LookName = 'autumn' | 'frost' | 'desert' | 'lava' | 'moon' | 'sky' | 'factory' | 'jungle';
export interface Level {
  id: string; name: string; look: LookName; tee: Pt;
  /** Share of normal gravity, if not 1. */
  gravity?: number;
  /** Prize multiplier, for longer courses. */
  pay?: number;
  movers?: Mover[]; wind?: Wind[]; portals?: Portal[];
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
  water: [{ x0: 34, x1: 44, y: -1.5 }, { x0: 93, x1: 102, y: -1.5 }, { x0: 133, x1: 144, y: -1.5 }],
  solids: [
    solid([-6, 90], [-6, 0, 'grass'], [16, 0, 'grass'], [21, 5, 'grass'], [34, 5], [35, -6], [43, -6], [44, 8, 'grass'],
      [59, 8, 'grass'], [62, 5, 'sand'], [70, 5, 'pad'], [74, 5], [76, 17, 'grass'], [93, 17], [94, -6], [101, -6], [102, 6, 'grass'],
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
  signs: [[34, 3, 40], [85, 10, 0], [133, 6, 25]],
  tee: [2, 0.5],
  route: [[2, 0.5], [36, 3.5], [70, 8.5], [120, 4.5], [160, 10.5], [194, 9.5]],
  trees: [[-3, 0, 1], [13, 0, 0.8], [30.5, 3, 1.1], [53, 10, 0.9], [106, 6, 1], [153, 12, 1.2], [171, 12, 0.7], [212, 14, 1]],
  cup: { x0: 193.2, x1: 194.8, y: 9.6 },
  bounds: { x0: -6, x1: 216, y0: -22 },
  water: [],
  solids: [
    solid([-6, 220], [-6, 0, 'grass'], [15, 0, 'grass'], [18, -2, 'sand'], [25, -2, 'grass'], [28, 3, 'grass'], [38, 3, 'grass'], [39.5, 4.5], [36, -22], [-22, -22], [-22, 220]),
    solid([50, 9], [51, 10, 'grass'], [56, 10, 'grass'], [60, 8, 'sand'], [80, 8, 'grass'], [83, 10, 'grass'], [88, 10, 'grass'], [90.5, 13], [91.5, 9], [80, 1], [62, 1]),
    // Low stepping stone between the big ones, with a pad
    solid([96, -4], [96, -2, 'pad'], [101, -2], [101, -4], [98.5, -7]),
    solid([103, 5], [104, 6, 'grass'], [108, 6, 'grass'], [111, 4, 'sand'], [128, 4, 'grass'], [131, 6, 'grass'], [135, 6, 'grass'], [137.5, 9], [138, 5], [127, -3], [113, -2]),
    solid([150, -22], [148, 12, 'grass'], [155, 12, 'grass'], [158, 10, 'sand'], [167, 10, 'grass'], [169, 12, 'grass'], [173, 12, 'grass'], [176, 10, 'green'], [183, 9.6, 'green'], [193.2, 9.6], [193.2, 8], [194.8, 8], [194.8, 9.6, 'green'], [204, 10, 'grass'],
      [208, 14, 'grass'], [216, 14], [216, 220], [232, 220], [232, -22]),
  ],
};

/** Long. High road: ride the updraft to the islands. Low road: under the headwind. Then a gorge and a cliff to climb. */
export const gale: Level = {
  id: 'gale-1', name: 'Gale Valley', look: 'sky', pay: 1.5,
  signs: [[29, -3, 75], [60, 22, 0], [63, 6, 0], [126, 10, 25], [186, 8, 75]],
  tee: [2, 0.5],
  route: [[2, 0.5], [30, -2.5], [56, 10], [90, 10], [120, 10.5], [148, 10], [176, 8.5], [200, 20], [228, 25.6]],
  trees: [[-3, 0, 1.2], [9, 0, 0.9], [15, 0, 1.3], [54, 6, 1], [88, 4, 1.1], [95, 4, 0.8], [50, 22, 0.7], [90, 24, 0.9], [115, 10, 1.3], [122, 10, 0.8], [173, 8, 1.2], [181, 8, 0.8], [209, 26, 1], [242, 30, 1]],
  cup: { x0: 227.2, x1: 228.8, y: 25.6 },
  bounds: { x0: -6, x1: 250, y0: -18 },
  water: [{ x0: 69, x1: 79, y: 1.5 }, { x0: 131, x1: 164, y: -5 }],
  wind: [
    { x0: 32, x1: 42, y0: -3, y1: 30, ax: 3, ay: 42 },
    { x0: 74, x1: 102, y0: 10, y1: 20, ax: -16, ay: 0 },
    { x0: 130, x1: 164, y0: 12, y1: 30, ax: 16, ay: 4 },
    { x0: 191, x1: 200, y0: 2, y1: 32, ax: 2, ay: 42 },
  ],
  solids: [
    solid([-6, 110], [-6, 0, 'grass'], [20, 0, 'grass'], [25, -3, 'sand'], [31, -3, 'grass'], [43, -3], [45, 6, 'grass'],
      [69, 6], [70, -3], [78, -3], [79, 4, 'grass'], [102, 4, 'grass'], [110, 10, 'grass'],
      [131, 10], [132, -10], [142, -10], [143, 5, 'grass'], [156, 5], [157, -10], [163, -10], [164, 8, 'grass'],
      [188, 8, 'grass'], [191, 2, 'grass'], [200, 2], [202, 26, 'grass'], [213, 26, 'green'], [220, 25.6, 'green'], [227.2, 25.6], [227.2, 24], [228.8, 24], [228.8, 25.6, 'green'],
      [237, 26, 'grass'], [241, 30, 'grass'], [250, 30], [250, 110], [266, 110], [266, -18], [-22, -18], [-22, 110]),
    // The high road
    solid([45, 20], [46, 22, 'grass'], [64, 22, 'grass'], [66, 23.5], [66, 20], [56, 16]),
    solid([78, 21], [79, 24, 'grass'], [84, 23, 'sand'], [89, 23, 'grass'], [94, 24, 'grass'], [96, 25.5], [96, 22], [87, 20.5]),
    // A step for climbing the last cliff without the wind
    solid([178, 15], [178, 16.5, 'grass'], [186, 16.5], [186, 15]),
  ],
};

/** Long. Platforms over oil, a lift up the tower, then a high road of moving platforms over a slow, safe floor, and a gate to time. */
export const clockwork: Level = {
  id: 'clockwork-1', name: 'Clockwork Works', look: 'factory', pay: 1.5,
  signs: [[17, 0, 0], [70, 2, 90], [101, 18, 15], [140, 8, 65], [155, 20, 0]],
  tee: [2, 0.5],
  route: [[2, 0.5], [36, 2], [62, 2.5], [80, 12], [94, 18.5], [128, 20], [156, 20.5], [170, 20.5], [198, 12]],
  trees: [[-3, 0, 1.1], [11, 0, 0.8], [57, 2, 1.1], [91, 18, 1], [113, 8, 1.2], [127, 8, 0.8], [152, 20, 0.9], [184, 12.5, 0.7], [213, 16, 1]],
  cup: { x0: 197.2, x1: 198.8, y: 11.6 },
  bounds: { x0: -6, x1: 218, y0: -16 },
  water: [{ x0: 21, x1: 44, y: -3 }, { x0: 75, x1: 86, y: 0 }],
  movers: [
    { ...solid([24, 0], [24, 1.2, 'grass'], [33, 1.2], [33, 0]), dx: 8.5, dy: 0, period: 7 },
    { ...solid([76, 0.8], [76, 2, 'grass'], [84, 2], [84, 0.8]), dx: 0, dy: 17, period: 8 },
    { ...solid([107, 20], [107, 21.2, 'grass'], [116, 21.2], [116, 20]), dx: 10, dy: 0, period: 7 },
    { ...solid([138, 22], [138, 23.2, 'grass'], [147, 23.2], [147, 22]), dx: -9, dy: 0, period: 7, phase: 0.25 },
    // The gate. It stops short of the floor, so nothing is ever crushed
    { ...solid([163, 22], [163, 42], [166, 42], [166, 22]), dx: 0, dy: 9, period: 5 },
  ],
  solids: [
    solid([-6, 110], [-6, 0, 'grass'], [20, 0], [21, -8], [44, -8], [45, 2, 'grass'], [75, 2], [75, -6], [86, -6], [86, 18, 'grass'],
      [104, 18], [105, 8, 'grass'], [147, 8], [150, 20, 'grass'], [174, 20, 'grass'], [180, 12.4, 'grass'], [186, 12, 'green'], [191, 11.6, 'green'],
      [197.2, 11.6], [197.2, 10], [198.8, 10], [198.8, 11.6, 'green'], [207, 12, 'grass'], [211, 16, 'grass'], [218, 16], [218, 110], [234, 110], [234, -16], [-22, -16], [-22, 110]),
    // Steps up the tower for anyone who won't wait for the lift
    solid([61, 9], [61, 10.5, 'grass'], [71, 10.5], [71, 9]),
    // Roof over the gate, so it can't be lobbed
    solid([154, 33], [152, 60], [178, 60], [176, 33]),
  ],
};

/** Long. Three floors: right, back left, then right again. Small portals high up are shortcuts; the big one at the end of the second floor is the way on. */
export const temple: Level = {
  id: 'temple-1', name: 'Lost Temple', look: 'jungle', pay: 1.5,
  signs: [[19, 0, 65], [90, 0, 0], [91, 20, 180], [44, 20, 180], [26, 44, 0]],
  tee: [2, 0.5],
  route: [[2, 0.5], [104, 0.5], [106, 14], [92, 20.5], [32, 20.5], [0, 20], [14, 44.5], [100, 44]],
  trees: [[-3, 0, 1.1], [12, 0, 0.9], [34, 0, 1.2], [66, 0, 0.8], [88, 0, 1], [80, 20, 0.8], [56, 20, 1], [36, 20, 0.7], [46, 44, 1], [72, 44, 0.9], [114, 47, 0.7]],
  cup: { x0: 99.2, x1: 100.8, y: 43.6 },
  bounds: { x0: -6, x1: 118, y0: -12 },
  water: [{ x0: 40, x1: 49, y: -1.8 }, { x0: 72, x1: 82, y: -1.8 }, { x0: 66, x1: 71, y: 18.2, floor: 15 }, { x0: 38, x1: 43, y: 42.2, floor: 39 }, { x0: 60, x1: 68, y: 42.2, floor: 39 }],
  // Up from the end of the first floor to the second
  wind: [{ x0: 102, x1: 118, y0: 0, y1: 31, ax: -4, ay: 43 }],
  portals: [
    { from: [27, 12], to: [85, 26], r: 1.2, out: [-3, 2] },
    { from: [50, 29], to: [47, 50], r: 1.2, out: [3, 2] },
    { from: [-2, 20.5], to: [12, 48], r: 2.4, out: [9, 4] },
  ],
  solids: [
    solid([-6, 110], [-6, 18, 'grass'], [8, 18], [6, 14], [-6, 13], [-6, 0, 'grass'], [40, 0], [41, -7], [48, -7], [49, 0, 'grass'],
      [56, 0, 'grass'], [59, 3, 'grass'], [61, 3, 'grass'], [64, 0, 'grass'], [72, 0], [73, -7], [81, -7], [82, 0, 'grass'], [93, 0, 'sand'], [101, 0, 'grass'], [118, 0], [118, 110], [134, 110], [134, -12], [-22, -12], [-22, 110]),
    // Second floor
    solid([22, 20, 'grass'], [29, 20, 'sand'], [34, 20, 'grass'], [66, 20], [66.5, 16.5], [70.5, 16.5], [71, 20, 'grass'], [98, 20], [97, 14], [24, 14]),
    // Third floor, with the green
    solid([6, 38], [6, 44, 'grass'], [38, 44], [38.5, 40.5], [42.5, 40.5], [43, 44, 'grass'], [50, 44, 'grass'], [60, 44], [61, 40.5], [67, 40.5], [68, 44, 'grass'],
      [84, 44, 'green'], [92, 43.6, 'green'], [99.2, 43.6], [99.2, 42], [100.8, 42], [100.8, 43.6, 'green'], [110, 44, 'grass'], [113, 47, 'grass'], [118.5, 47], [118.5, 38]),
    // Pillar that hides the first portal from flat shots
    solid([22, 4], [22, 6.5, 'grass'], [25, 6.5], [25, 4]),
  ],
};

export const levels = [orchard, frost, canyon, ember, moon, gale, clockwork, temple];

/** How far a mover is from its drawn place at a given tick. Eases in and out at each end. */
export function moverAt(m: Mover, clock: number): [number, number] {
  const t = (clock / (m.period * 240) + (m.phase ?? 0)) % 1, u = t < 0.5 ? 2 * t : 2 - 2 * t, s = u * u * (3 - 2 * u);
  return [m.dx * s, m.dy * s];
}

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
