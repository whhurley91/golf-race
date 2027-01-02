import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { orchard } from '../src/sim/level';
import { BASIC, HZ, POWERS, STARTER, type Kit } from '../src/sim/world';
import { loadBest, preview, Replay, Run, saveBest } from '../src/game/run';
import { Race } from '../src/game/race';
import { buy, carry, COST, kitOf, loadWallet, MAX, perk, PERK_COST, price, racePrize, saveWallet, SLOTS, soloPrize, unlock, UNLOCK, type Wallet } from '../src/game/wallet';

const store = (init: Record<string, string> = {}) => { const m = new Map(Object.entries(init)); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };
const fresh = loadWallet(undefined);
const quick: Kit = { ...BASIC, sticky: { recharge: HZ, strength: 3 }, rocket: { recharge: HZ, strength: 5 } };

it('pays more for better places and harder bots', () => {
  for (const s of ['easy', 'medium', 'hard'] as const) for (let i = 0; i < 3; i++) expect(racePrize(s, i)).toBeGreaterThan(racePrize(s, i + 1));
  expect(racePrize('hard', 0)).toBeGreaterThan(racePrize('medium', 0));
  expect(racePrize('easy', 3)).toBeGreaterThan(0);
  expect(soloPrize(true)).toBeGreaterThan(soloPrize(false));
});
it('both upgrade tracks cost coins, improve the power-up, and stop at the top', () => {
  expect(kitOf(fresh)).toEqual(STARTER);
  expect(buy({ ...fresh, coins: COST[0] - 1 }, 'rocket', 'recharge')).toBeNull();
  const all = COST.reduce((a, b) => a + b);
  let w: Wallet = { ...fresh, coins: all * 2 };
  for (let i = 1; i < MAX; i++) {
    const a = kitOf(w).rocket; w = buy(buy(w, 'rocket', 'recharge')!, 'rocket', 'strength')!; const b = kitOf(w).rocket;
    expect(b.recharge).toBeLessThan(a.recharge); expect(b.strength).toBe(a.strength + 1);
  }
  expect([w.coins, w.levels.rocket, w.strength.rocket, w.levels.sticky, price(w, 'rocket', 'strength'), buy({ ...w, coins: 1e6 }, 'rocket', 'recharge')]).toEqual([0, MAX, MAX, 1, null, null]);
});
it('new power-ups are bought once, before any upgrades, and fill a free slot', () => {
  expect([unlock({ ...fresh, coins: UNLOCK.float - 1 }, 'float'), buy({ ...fresh, coins: 999 }, 'float', 'strength')]).toEqual([null, null]);
  let w = unlock({ ...fresh, coins: 500 }, 'float')!;
  expect([w.coins, w.carried]).toEqual([500 - UNLOCK.float, ['sticky', 'rocket', 'float']]);
  expect(unlock(w, 'float')).toBeNull();
  w = unlock(w, 'blast')!; // no free slot: owned, not carried
  expect([w.owned.length, w.carried.length]).toEqual([4, SLOTS]);
  expect(carry(w, 'blast').carried).toEqual(['rocket', 'float', 'blast']);
  expect(carry(w, 'heavy')).toBe(w); // not owned
});
it('perks need upgrades first, then can be swapped for free', () => {
  let w: Wallet = { ...fresh, coins: 1000 };
  expect(perk(w, 'rocket', 1)).toBeNull();
  w = buy(buy(w, 'rocket', 'recharge')!, 'rocket', 'strength')!;
  const before = w.coins;
  w = perk(perk(w, 'rocket', 1)!, 'rocket', 2)!;
  expect([w.coins, kitOf(w).rocket.perk, kitOf(w).sticky.perk]).toEqual([before - 2 * PERK_COST, 2, undefined]);
  w = perk(w, 'rocket', 1)!;
  expect([w.coins, kitOf(w).rocket.perk]).toEqual([before - 2 * PERK_COST, 1]);
  const s = store(); saveWallet(s, w); expect(loadWallet(s)).toEqual(w);
  expect(kitOf(perk(w, 'rocket', 1)!).rocket.perk).toBeUndefined(); // off again
  expect(perk({ ...w, coins: 0 }, 'sticky', 1)).toBeNull();
  expect(loadWallet(store({ 'golf-race:wallet': '{"coins":5,"perks":{"rocket":[1,9,"x"],"blast":[1]},"using":{"rocket":2}}' }))).toMatchObject({ coins: 5, perks: { rocket: [1] }, using: { rocket: 0 } });
});
it('at least one power-up is always carried', () => {
  let w = fresh;
  for (const p of POWERS) w = carry(w, p);
  expect(w.carried).toHaveLength(1);
});
it('the wallet survives a reload, and damaged saves are repaired', () => {
  const s = store(), w = carry(unlock({ ...fresh, coins: 200, strength: { ...fresh.strength, rocket: 4 } }, 'heavy')!, 'sticky');
  saveWallet(s, w);
  expect(loadWallet(s)).toEqual(w);
  for (const bad of ['{oops', 'null', '[]', '{"coins":-5,"levels":{"sticky":99,"rocket":"x"},"strength":7,"owned":"x","carried":[1,"blast"]}', '{"coins":1.5}']) expect(loadWallet(store({ 'golf-race:wallet': bad }))).toEqual(fresh);
});
it('coins and upgrades from before the new power-ups are kept', () => {
  const w = loadWallet(store({ 'golf-race:wallet': '{"coins":77,"levels":{"sticky":2,"rocket":4}}' }));
  expect([w.coins, w.levels.sticky, w.levels.rocket, w.strength.rocket, w.carried]).toEqual([77, 2, 4, 1, ['sticky', 'rocket']]);
});
it('a best run from before the new power-ups still loads', () => {
  const old = readFileSync('tests/old-save.json', 'utf8'), best = loadBest(store({ 'golf-race:best:orchard-1': old }), orchard);
  expect(best?.ticks).toBe(JSON.parse(old).ticks);
  expect(best?.kit?.rocket.recharge).toBe(1152);
});
it('only the person gets their upgrades in a race', () => {
  const r = new Race(orchard, 'easy', 1, quick);
  expect(r.racers.map((q) => q.world.kit)).toEqual([quick, STARTER, STARTER, STARTER]);
});
it('a ghost keeps the power-ups it was played with', () => {
  const run = new Run(orchard, quick);
  for (let i = 0; i < 2; i++) { // the second Rocket comes too soon for a basic one
    expect(run.act({ k: 'shot', vx: 10, vy: 10, with: ['rocket'] })).toBe(true);
    expect(run.world.cooling('rocket')).toBe(HZ);
    while (!run.world.ready || run.world.cooling('rocket')) run.step();
  }
  const same = new Replay(orchard, JSON.parse(JSON.stringify(run.inputs)), quick), basic = new Replay(orchard, run.inputs);
  while (same.world.tick < run.world.tick) { same.step(); basic.step(); }
  expect([same.world.x, same.world.y]).toEqual([run.world.x, run.world.y]);
  expect(basic.world.x).not.toBe(run.world.x);
  const s = store(); saveBest(s, orchard, { ticks: 9, shots: 2, inputs: run.inputs, kit: quick });
  expect(loadBest(s, orchard)).toBeNull(); // unfinished
});
it('the dots match the real shot with every power-up queued', () => {
  const run = new Run(orchard, quick), plain = { k: 'shot', vx: 14, vy: 14 } as const, a = { ...plain, with: ['rocket', 'float', 'sticky', 'heavy'] as const };
  const dots = preview(run.world, { ...a, with: [...a.with] });
  expect(dots[3][0]).toBeGreaterThan(preview(run.world, plain)[3][0] + 1);
  run.act({ ...a, with: [...a.with] });
  for (const d of dots) { for (let i = 0; i < 14; i++) run.step(); expect([run.world.x, run.world.y]).toEqual(d); }
});
