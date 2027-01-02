import type { Level } from '../sim/level';
import { HZ, STARTER, World, type Action, type Kit, type Power } from '../sim/world';
import { Bot, type Skill } from './bot';

export interface Racer { name: string; color: string; world: World; bot: Bot | null; /** Race ticks at the finish. */ finish: number | null }
/** Besides Sticky and Rocket, each bot has a favourite of its own. */
const BOTS: [name: string, color: string, handicap: number, favourite: Power][] = [['Pip', '#2ec4b6', 1.2, 'float'], ['Moss', '#ffb52e', 1, 'heavy'], ['Juno', '#b06fd8', 0.85, 'blast']];
/** Juno blasts when someone is this close, but not in the crowd at the start. */
const CLOSE = 3.5, CALM = 6 * HZ;

/** Everyone on one course at once. The person is always racers[0]. */
export class Race {
  readonly racers: Racer[];
  readonly order: Racer[] = [];
  countdown = 3 * HZ;
  tick = 0;

  /** `kit` is the person's; bots have no upgrades. */
  constructor(level: Level, private skill: Skill, seed: number, kit = STARTER) {
    const spot = (i: number, k = STARTER) => new World(level, [level.tee[0] + i * 1.5, level.tee[1]], k);
    this.racers = [
      { name: 'You', color: '#fffdf6', world: spot(0, kit), bot: null, finish: null },
      ...BOTS.map(([name, color, handicap, favourite], i) => {
        const world = spot([-2, -1, 1][i]);
        return { name, color, world, bot: new Bot(level, world, skill, seed + i * 7919, handicap, favourite), finish: null };
      }),
    ];
  }
  get going() { return this.countdown <= 0; }
  act(a: Action) { return this.going && this.racers[0].world.apply(a); }

  step() {
    if (this.countdown > 0) { this.countdown--; return; }
    this.tick++;
    for (const r of this.racers) r.bot?.step();
    if (this.skill !== 'easy' && this.tick > CALM && this.tick % 60 === 0) this.blasts();
    for (const r of this.racers) r.world.step();
    World.collide(this.racers.map((r) => r.world));
    for (const r of this.racers) if (r.finish === null && r.world.state === 'done') { r.finish = this.tick; this.order.push(r); }
  }
  private blasts() {
    const inPlay = this.racers.filter((r) => r.world.state === 'rest' || r.world.state === 'move');
    for (const r of inPlay) {
      if (r.bot?.favourite === 'blast' && inPlay.some((o) => o !== r && Math.hypot(o.world.x - r.world.x, o.world.y - r.world.y) < CLOSE)) r.world.apply({ k: 'blast' });
    }
  }
  /** Finishers in order, then everyone still playing. */
  standings() { return [...this.order, ...this.racers.filter((r) => r.finish === null)]; }
}
