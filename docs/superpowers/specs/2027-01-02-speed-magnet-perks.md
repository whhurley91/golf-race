# Speed, Magnet, perks and tuning

**User asked for:** a couple more power-ups (one of them speed), tuning of the current ones, and deeper upgrades.

**Builder's calls**
- Speed (60 coins): the ball takes the same path in more steps per tick, so aiming is unchanged. Magnet (80): the hole pulls the ball in when it's close. Both work on putts.
- Perks: two for each power-up, 150 coins each, after any two upgrades of that power-up. Own both, use one, swap for free. Bots have none.
- The shop shows one power-up's upgrades at a time. Juno uses Speed on shots besides Blast.

**Saves.** `POWER` holds the numbers from before the tuning and must not change: older best runs replay with them. `TUNED` holds today's numbers, and each
new run saves the amounts it used (`Kit.amount`), so later tuning never drops a best run. Changing `PERK` does drop runs made with that perk.

**Measured:** seconds saved per use at level 1 against the best ordinary shot, from 120 spots over all eight courses (Blast and barging aren't covered).

| | Before | After | At level 5 |
|---|---|---|---|
| Rocket | 4.3 | 3.8 | |
| Sticky | 2.8 | 2.8, slower recharge | |
| Float | 0.65 | 2.1 | 3.1 |
| Speed | 1.0 (first try) | 1.6 | 2.1 |
| Magnet | 0.4 (first try) | 1.1, 3.4 in its best third of spots | 1.8 |

A perk that kept Float going after the first bounce cost 0.6 s a use, so Tailwind replaced it.
