# Longer courses with moving parts

**User asked for:** more courses that are a little more in depth.

**Builder's calls**
- Three long courses, each built on one new mechanic: Gale Valley (wind), Clockwork Works (moving platforms, a lift, a gate) and Lost Temple (portals, three floors).
- They pay 1.5 times the coins (`Level.pay`).
- Wind only affects balls in the air or rolling inside its box, never putts. Heavy balls are pushed less.
  It lets go 4 s after a shot; before that, 1 shot in 18 on Gale Valley bobbed in an updraft for 10-25 s.
- Movers run on the course clock (`World.clock`), so replays and ghosts stay exact. In solo they start with the first shot.
  A ball at rest rides its platform, and a lost ball comes back to the platform it was hit from.
- Portals are one way: purple in, teal out. They never send a ball back.
- A ball that hasn't stopped for 25 s is given back where it was hit from. A pad under a ledge once bounced a ball for ever.
- Movers must never squeeze a ball: keep more than a ball's width between a mover and anything it approaches.

**Measured** with 24-30 pretend runs a course (typical time, shots, balls lost per run): Gale 51 s, 7.8, 1.0; Clockwork 43 s, 8.6, 1.1; Temple 36 s, 7.9, 1.3.
Typical bot times on Gale over 40 races each: Easy 57 s, Medium 40 s, Hard 30 s.
The short courses take 25-35 s. Levels without the new fields are untouched, so their saved best runs still load.
