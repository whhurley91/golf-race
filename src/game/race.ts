import type { Level } from '../sim/level';
import { HZ, World, type Action, type Power } from '../sim/world';
import { Bot, type Skill } from './bot';

export interface Racer { name: string; color: string; world: World; bot: Bot | null; /** Race ticks at the finish. */ finish: number | null }
const BOTS: [name: string, color: string, handicap: number][] = [['Pip', '#2ec4b6', 1.2], ['Moss', '#ffb52e', 1], ['Juno', '#b06fd8', 0.85]];

/** Everyone on one course at once. The person is always racers[0]. */
export class Race {
  readonly racers: Racer[];
  readonly order: Racer[] = [];
  countdown = 3 * HZ;
  tick = 0;

  /** `recharge` is the person's; bots have no upgrades. */
  constructor(level: Level, skill: Skill, seed: number, recharge?: Record<Power, number>) {
    const spot = (i: number, r?: Record<Power, number>) => new World(level, [level.tee[0] + i * 1.5, level.tee[1]], r);
    this.racers = [
      { name: 'You', color: '#fffdf6', world: spot(0, recharge), bot: null, finish: null },
      ...BOTS.map(([name, color, handicap], i) => {
        const world = spot([-2, -1, 1][i]);
        return { name, color, world, bot: new Bot(level, world, skill, seed + i * 7919, handicap), finish: null };
      }),
    ];
  }
  get going() { return this.countdown <= 0; }
  act(a: Action) { return this.going && this.racers[0].world.apply(a); }

  step() {
    if (this.countdown > 0) { this.countdown--; return; }
    this.tick++;
    for (const r of this.racers) r.bot?.step();
    for (const r of this.racers) r.world.step();
    World.collide(this.racers.map((r) => r.world));
    for (const r of this.racers) if (r.finish === null && r.world.state === 'done') { r.finish = this.tick; this.order.push(r); }
  }
  /** Finishers in order, then everyone still playing. */
  standings() { return [...this.order, ...this.racers.filter((r) => r.finish === null)]; }
}
