import { it } from 'vitest';
import { gale } from '../src/sim/level';
import { checkBots } from './bots';

// In a file of its own so the long courses run side by side; times vary more on them, hence more races
it('bots finish gale, and harder ones are quicker', () => checkBots(gale, 9), 240000);
