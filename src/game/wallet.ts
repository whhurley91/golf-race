import { HZ, type Power } from '../sim/world';
import type { Skill } from './bot';

export interface Wallet { coins: number; levels: Record<Power, number> }
/** Recharge seconds at each level, starting at level 1. */
export const RECHARGE: Record<Power, number[]> = { sticky: [5, 4.5, 4, 3.5, 3], rocket: [6, 5.4, 4.8, 4.2, 3.6] };
/** Price of going up from each level. */
export const COST = [40, 80, 140, 220];
export const MAX = RECHARGE.sticky.length;
const PLACES = [30, 18, 10, 5], RATE: Record<Skill, number> = { easy: 1, medium: 1.5, hard: 2 };

export const racePrize = (skill: Skill, place: number) => Math.round((PLACES[place] ?? 0) * RATE[skill]);
export const soloPrize = (newBest: boolean) => (newBest ? 15 : 5);
export const rechargeTicks = (w: Wallet): Record<Power, number> => ({
  sticky: Math.round(RECHARGE.sticky[w.levels.sticky - 1] * HZ), rocket: Math.round(RECHARGE.rocket[w.levels.rocket - 1] * HZ),
});
/** Null at the top level. */
export const price = (w: Wallet, p: Power): number | null => COST[w.levels[p] - 1] ?? null;
/** The wallet after buying, or null if it can't be bought. */
export function buy(w: Wallet, p: Power): Wallet | null {
  const cost = price(w, p);
  return cost === null || cost > w.coins ? null : { coins: w.coins - cost, levels: { ...w.levels, [p]: w.levels[p] + 1 } };
}

const KEY = 'golf-race:wallet';
type Store = Pick<Storage, 'getItem' | 'setItem'>;
export function saveWallet(store: Store | undefined, w: Wallet) {
  try { store?.setItem(KEY, JSON.stringify(w)); } catch { /* kept until the page closes */ }
}
export function loadWallet(store: Store | undefined): Wallet {
  const whole = (n: unknown, lo: number, hi: number) => (typeof n === 'number' && Number.isInteger(n) && n >= lo && n <= hi ? n : lo);
  let d: { coins?: unknown; levels?: Partial<Record<Power, unknown>> } | null = null;
  try { d = JSON.parse(store?.getItem(KEY) ?? 'null'); } catch { /* damaged: start again */ }
  return { coins: whole(d?.coins, 0, 1e9), levels: { sticky: whole(d?.levels?.sticky, 1, MAX), rocket: whole(d?.levels?.rocket, 1, MAX) } };
}
