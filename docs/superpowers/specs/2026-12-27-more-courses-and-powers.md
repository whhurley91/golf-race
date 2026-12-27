# More courses, power-ups and upgrades

**User asked for:** more courses, more power-ups, more upgrades.

**Builder's calls**
- Three courses: Dusty Canyon (gaps, a wall, a pad), Ember Depths (four floors down, with chutes as shortcuts) and Moonshot (half gravity).
  The pretend player in `tests/human.ts` typically takes 33-36 s on each, in line with the first two.
- Three power-ups, unlocked with coins: Float 50, Heavy 70, Blast 90. Sticky and Rocket stay free. Carry up to three.
- Blast acts at once and can't be queued. The others are queued for a shot, and can be combined.
- Two upgrade tracks each, recharge and strength, five levels, 40/80/140/220. Bots stay basic, but each has a favourite: Pip Float, Moss Heavy, Juno Blast (not on Easy).
- Going over a side wall counts as out of bounds, since upgraded shots can now get that high.

**Saves.** Coins, upgrades and best runs from earlier versions are kept: `tests/old-save.json` is a real one. Power-up numbers live in `POWER`, outside `PHYS`,
because `PHYS` is part of the stamp on saved runs. Each best run stores the `kit` it was played with.

**Tuning pass.** Measured with 40 pretend runs a course: Dusty Canyon's second river is 4 narrower (water per run 0.82 to 0.35). Moonshot's rocks are
bigger and closer (falls per run 1.27 to 0.47). Putts use normal gravity on every course. Places pay 40/25/15/8 before the difficulty multiplier.
In `tests/human.ts`, `gain` is 0 for a holed putt, so don't read shots near the cup as wasted.
