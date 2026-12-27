import { expect, it } from 'vitest';
import { orchard } from '../src/sim/level';
import { HZ, PHYS } from '../src/sim/world';
import { loadBest, preview, Replay, Run, saveBest } from '../src/game/run';
import { Race } from '../src/game/race';
import { buy, COST, loadWallet, MAX, price, racePrize, rechargeTicks, saveWallet, soloPrize } from '../src/game/wallet';

const store = (init: Record<string, string> = {}) => { const m = new Map(Object.entries(init)); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };

it('pays more for better places and harder bots', () => {
  for (const s of ['easy', 'medium', 'hard'] as const) for (let i = 0; i < 3; i++) expect(racePrize(s, i)).toBeGreaterThan(racePrize(s, i + 1));
  expect(racePrize('hard', 0)).toBeGreaterThan(racePrize('medium', 0));
  expect(racePrize('easy', 3)).toBeGreaterThan(0);
  expect(soloPrize(true)).toBeGreaterThan(soloPrize(false));
});
it('upgrades cost coins, shorten the recharge, and stop at the top', () => {
  let w = loadWallet(undefined);
  expect(rechargeTicks(w)).toEqual(PHYS.cooldown);
  expect(buy({ ...w, coins: COST[0] - 1 }, 'rocket')).toBeNull();
  w = { ...w, coins: COST.reduce((a, b) => a + b) };
  for (let i = 1; i < MAX; i++) { const before = rechargeTicks(w).rocket; w = buy(w, 'rocket')!; expect(rechargeTicks(w).rocket).toBeLessThan(before); }
  expect([w.coins, w.levels.rocket, w.levels.sticky, price(w, 'rocket'), buy({ ...w, coins: 1e6 }, 'rocket')]).toEqual([0, MAX, 1, null, null]);
});
it('the wallet survives a reload, and damaged saves are repaired', () => {
  const s = store(), w = { coins: 77, levels: { sticky: 2, rocket: 4 } };
  saveWallet(s, w);
  expect(loadWallet(s)).toEqual(w);
  const fresh = { coins: 0, levels: { sticky: 1, rocket: 1 } };
  for (const bad of ['{oops', 'null', '[]', '{"coins":-5,"levels":{"sticky":99,"rocket":"x"}}', '{"coins":1.5}']) expect(loadWallet(store({ 'golf-race:wallet': bad }))).toEqual(fresh);
});
it('only the person gets their upgrades in a race', () => {
  const r = new Race(orchard, 'easy', 1, { sticky: 100, rocket: 200 });
  expect(r.racers.map((q) => q.world.recharge.rocket)).toEqual([200, ...Array(3).fill(PHYS.cooldown.rocket)]);
});
it('a ghost keeps the recharge times it was played with', () => {
  const quick = { sticky: HZ, rocket: HZ }, run = new Run(orchard, quick);
  const shot = () => { run.act({ k: 'shot', vx: 10, vy: 10 }); run.act({ k: 'arm', p: 'rocket' }); expect(run.act({ k: 'boost' })).toBe(true); while (!run.world.ready) run.step(); };
  shot(); shot(); // the second Rocket comes too soon for a level 1 recharge
  const same = new Replay(orchard, run.inputs, quick), slow = new Replay(orchard, run.inputs);
  while (same.world.tick < run.world.tick) { same.step(); slow.step(); }
  expect(same.world.x).toBe(run.world.x);
  const s = store();
  saveBest(s, orchard, { ticks: 9, shots: 2, inputs: run.inputs, recharge: quick });
  expect(loadBest(s, orchard)).toBeNull(); // unfinished run
});
it('the dots show a queued Rocket, and match the real shot', () => {
  const run = new Run(orchard), a = { k: 'shot', vx: 14, vy: 14 } as const, dots = preview(run.world, a, true);
  expect(dots[3][0]).toBeGreaterThan(preview(run.world, a)[3][0] + 1);
  run.act(a); run.act({ k: 'arm', p: 'rocket' }); run.act({ k: 'boost' });
  for (const d of dots) { for (let i = 0; i < 14; i++) run.step(); expect([run.world.x, run.world.y]).toEqual(d); }
});
