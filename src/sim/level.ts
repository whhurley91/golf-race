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
  cup: { x0: 158.8, x1: 161.2, y: 5.6 },
  bounds: { x0: -6, x1: 174, y0: -12 },
  water: [{ x0: 70, x1: 79, y: 4.2 }, { x0: 112, x1: 119, y: 4.2 }],
  solids: [
    solid(
      [-6, 80], [-6, 0, 'grass'], [18, 0, 'grass'], [30, 6, 'grass'], [38, 6, 'grass'],
      [42, 3, 'sand'], [52, 3, 'grass'], [56, 6, 'grass'],
      [70, 6], [71, 0], [78, 0], [79, 6, 'grass'],
      [96.5, 6, 'pad'], [100, 6, 'grass'],
      [112, 6], [113, 0], [118, 0], [119, 6, 'grass'],
      // Nearly flat, so the ball stops on it and has to be putted
      [141, 6, 'green'], [151, 5.6, 'green'], [158.8, 5.6], [158.8, 3.4], [161.2, 3.4], [161.2, 5.6, 'green'],
      [167, 5.9, 'grass'], [172, 8, 'grass'], [174, 8], [174, 80], [190, 80], [190, -12], [-22, -12], [-22, 80],
    ),
    // Canopy over the green: stops lobs from the mesa, lets low shots from the tunnel through
    solid([149, 10.5], [149, 18.5], [140, 18.5], [140, 20], [175, 36], [175, 10.5]),
    // The mesa: over the top is safe, the tunnel underneath is the shortcut
    solid([104, 9], [104, 15, 'grass'], [108, 15], [108, 21, 'grass'], [112, 21, 'grass'],
      [113, 19.5, 'sand'], [120, 19.5, 'grass'], [121, 21, 'grass'], [126, 21], [126, 27], [129, 27], [130, 14, 'sand'], [143, 14], [143.5, 15.2, 'grass'], [145, 15.2], [145, 9]),
  ],
};
