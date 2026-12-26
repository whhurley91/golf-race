export type Material = 'grass' | 'green' | 'sand' | 'pad' | 'rock';
export type Pt = readonly [number, number];
/** Closed polygon. `mats[i]` is the surface from points[i] to points[i+1]; the default is rock. */
export interface Solid { points: Pt[]; mats: Record<number, Material> }
export interface Water { x0: number; x1: number; y: number }
export interface Level {
  id: string; name: string; tee: Pt; cup: { x0: number; x1: number; y: number };
  solids: Solid[]; water: Water[]; bounds: { x0: number; x1: number; y0: number };
}

/** Builds a solid from [x, y, material of the edge that starts here]. */
const solid = (...p: [number, number, Material?][]): Solid => ({
  points: p.map(([x, y]) => [x, y] as const),
  mats: Object.fromEntries(p.flatMap((q, i) => (q[2] ? [[i, q[2]]] : []))),
});

export const orchard: Level = {
  id: 'orchard-1', name: 'Orchard Run',
  tee: [2, 0.5],
  cup: { x0: 154.8, x1: 157.2, y: 4.4 },
  bounds: { x0: -6, x1: 174, y0: -12 },
  water: [{ x0: 66, x1: 91, y: 4.2 }, { x0: 110, x1: 128, y: 4.2 }],
  solids: [
    solid(
      [-6, 80], [-6, 0, 'grass'], [18, 0, 'grass'], [30, 6, 'grass'], [38, 6, 'grass'],
      [42, 3, 'sand'], [52, 3, 'grass'], [56, 6, 'grass'],
      [66, 6], [67, 0], [90, 0], [91, 6, 'grass'],
      [96.5, 6, 'pad'], [100, 6, 'grass'],
      [110, 6], [111, 0], [127, 0], [128, 6, 'grass'],
      [146, 6, 'green'], [154.8, 4.4], [154.8, 2.2], [157.2, 2.2], [157.2, 4.4, 'green'],
      [168, 8], [174, 8], [174, 80], [190, 80], [190, -12], [-22, -12], [-22, 80],
    ),
    // Island in the first pond
    solid([76, 5, 'grass'], [82, 5], [80.5, 0], [77.5, 0]),
    // Canopy over the green: stops lobs from the mesa, lets low shots from the tunnel through
    solid([149, 10.5], [149, 18.5], [140, 18.5], [140, 20], [175, 36], [175, 10.5]),
    // The mesa: over the top is safe, the tunnel underneath is the shortcut
    solid([104, 9], [104, 15, 'grass'], [108, 15], [108, 21, 'grass'], [112, 21, 'grass'],
      [113, 19.5, 'sand'], [120, 19.5, 'grass'], [121, 21, 'grass'], [126, 21], [126, 27], [129, 27], [130, 14, 'sand'], [143, 14], [143.5, 15.2, 'grass'], [145, 15.2], [145, 9]),
  ],
};
