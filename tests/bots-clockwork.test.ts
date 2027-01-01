import { it } from 'vitest';
import { clockwork } from '../src/sim/level';
import { checkBots } from './bots';

// In a file of its own so the long courses run side by side; times vary more on them, hence more races
it('bots finish clockwork, and harder ones are quicker', () => checkBots(clockwork, 9), 240000);
