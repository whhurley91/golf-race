# Golf race: Phase 1 design (approved 2026-12-26)

**Intent.** A phone game in the style of Golf Blitz: a race to the hole, not a score card. Name, art and levels are original.
Phases: 1 solo, 2 bots, 3 online multiplayer, 4 extras (levels, cosmetics).

**Goals.** One 30-45 s side-view course; drag back to aim with a dotted preview, release to shoot; Sticky Ball and
Rocket Ball; race the clock and a ghost of your best run; finish screen (time, shots, best) with instant restart.
**Non-goals now.** Bots, online play, accounts, shop, more levels, level editor.
**Would be a failure.** Unresponsive aiming, jerky motion on ordinary phones, or physics that differs between phones.

**Approaches.** Unity (heavier, needs the user's PC); Godot (new install); web game in TypeScript wrapped with
Capacitor. *User picked the web route*, built in the cloud. Android first, iPhone after.

**Builder's calls**
- Physics is our own: one ball against fixed polygons, 240 steps/s, using only + - * / and sqrt so every device agrees.
- A run is stored as its inputs. The ghost replays them through the same physics; bots and multiplayer can reuse this.
- The clock starts on the first shot. You can shoot only when the ball is at rest.
- One of each power-up per run. Sticky: arm it, and the next shot stops on the first surface, walls included.
  Rocket: arm it, then tap while the ball is moving. It is spent on the boost, not on the shot.
- Water returns the ball to its last resting spot after 0.8 s, with no extra shot added.
- Built for landscape, but still playable upright.
- Working level name "Orchard Run"; the game has no name yet.

**Changes after the first playtest (user feedback)**
- Water must be clearable with ordinary shots. Both gaps are narrower and the island is gone; a test guards how forgiving they are.
- Putting, as in Golf Blitz: a ball resting on the green switches to the putter. Drag sideways only; it rolls along the ground.
  The green is now nearly flat so balls stop on it. *Builder's calls:* no chipping from the green, and Sticky isn't used up by a putt.
