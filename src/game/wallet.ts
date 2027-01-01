import { POWER, POWERS, type Kit, type Power } from '../sim/world';
import type { Skill } from './bot';

export type Track = 'recharge' | 'strength';
/** `levels` is recharge and `strength` is strength, both from 1. `carried` is what's on the buttons. */
export interface Wallet { coins: number; levels: Record<Power, number>; strength: Record<Power, number>; owned: Power[]; carried: Power[] }
/** Price of going up from each level, on either track. */
export const COST = [40, 80, 140, 220];
export const MAX = COST.length + 1;
/** Price of a new power-up. Sticky and Rocket are free. */
export const UNLOCK: Record<Power, number> = { sticky: 0, rocket: 0, float: 50, heavy: 70, blast: 90 };
export const SLOTS = 3;
const PLACES = [40, 25, 15, 8], RATE: Record<Skill, number> = { easy: 1, medium: 1.5, hard: 2 };

export const racePrize = (skill: Skill, place: number, pay = 1) => Math.round((PLACES[place] ?? 0) * RATE[skill] * pay);
export const soloPrize = (newBest: boolean, pay = 1) => Math.round((newBest ? 15 : 5) * pay);
/** Every recharge level takes a tenth off the starting time. */
export const rechargeAt = (p: Power, level: number) => Math.round((POWER.recharge[p] * (11 - level)) / 10);
export const kitOf = (w: Wallet): Kit => Object.fromEntries(POWERS.map((p) => [p, { recharge: rechargeAt(p, w.levels[p]), strength: w.strength[p] }])) as Kit;

const FIELD = { recharge: 'levels', strength: 'strength' } as const;
export const levelOf = (w: Wallet, p: Power, t: Track) => w[FIELD[t]][p];
/** Null at the top level. */
export const price = (w: Wallet, p: Power, t: Track): number | null => COST[levelOf(w, p, t) - 1] ?? null;
/** The wallet after buying an upgrade, or null if it can't be bought. */
export function buy(w: Wallet, p: Power, t: Track): Wallet | null {
  const cost = price(w, p, t), f = FIELD[t];
  return cost === null || cost > w.coins || !w.owned.includes(p) ? null : { ...w, coins: w.coins - cost, [f]: { ...w[f], [p]: w[f][p] + 1 } };
}
/** Buys a new power-up, and carries it if there's a free slot. */
export function unlock(w: Wallet, p: Power): Wallet | null {
  if (w.owned.includes(p) || w.coins < UNLOCK[p]) return null;
  return { ...w, coins: w.coins - UNLOCK[p], owned: [...w.owned, p], carried: w.carried.length < SLOTS ? [...w.carried, p] : w.carried };
}
/** Puts a power-up on a button or takes it off. With every slot full, it takes the place of the one carried longest. */
export function carry(w: Wallet, p: Power): Wallet {
  if (!w.owned.includes(p)) return w;
  if (w.carried.includes(p)) return w.carried.length > 1 ? { ...w, carried: w.carried.filter((q) => q !== p) } : w;
  return { ...w, carried: [...w.carried.slice(w.carried.length >= SLOTS ? 1 : 0), p] };
}

const KEY = 'golf-race:wallet';
type Store = Pick<Storage, 'getItem' | 'setItem'>;
export function saveWallet(store: Store | undefined, w: Wallet) {
  try { store?.setItem(KEY, JSON.stringify(w)); } catch { /* kept until the page closes */ }
}
/** Anything missing or damaged goes back to its starting value. Wallets from before Float have only coins and levels. */
export function loadWallet(store: Store | undefined): Wallet {
  const whole = (n: unknown, lo: number, hi: number) => (typeof n === 'number' && Number.isInteger(n) && n >= lo && n <= hi ? n : lo);
  let d: { [k: string]: any } | null = null;
  try { d = JSON.parse(store?.getItem(KEY) ?? 'null'); } catch { /* damaged: start again */ }
  const all = (o: any) => Object.fromEntries(POWERS.map((p) => [p, whole(o?.[p], 1, MAX)])) as Record<Power, number>;
  const list = (l: unknown) => POWERS.filter((p) => Array.isArray(l) && l.includes(p));
  const owned = POWERS.filter((p) => !UNLOCK[p] || list(d?.owned).includes(p));
  const carried = Array.isArray(d?.carried) ? ([...new Set(d.carried)] as Power[]).filter((p) => owned.includes(p)).slice(0, SLOTS) : [];
  return { coins: whole(d?.coins, 0, 1e9), levels: all(d?.levels), strength: all(d?.strength), owned, carried: carried.length ? carried : ['sticky', 'rocket'] };
}
