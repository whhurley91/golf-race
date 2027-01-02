import { HZ, TUNED, type Power } from '../sim/world';

/** How each power-up looks and reads. */
export const INFO: Record<Power, { name: string; color: string; icon: string; what: string; queued: string; strength: (lv: number) => string; /** Name and effect of each perk. */ perks: [[string, string], [string, string]] }> = {
  sticky: {
    name: 'Sticky', color: '#ffc65a', what: 'Your next shot stops where it lands.', queued: 'Next shot sticks where it lands',
    icon: '<circle cx="12" cy="9" r="5.5" fill="#fffdf6"/><path d="M3 15.5h18M6 15.5v3.5M12 15.5v5.5M17.5 15.5v2.5"/>',
    strength: (lv) => `Shot +${Math.round((TUNED.sticky.amount[lv - 1] - 1) * 100)}%`,
    perks: [['Springboard', 'After sticking, your next shot is 15% harder.'], ['Double grip', 'Your next two shots stick.']],
  },
  rocket: {
    name: 'Rocket', color: '#ff8a68', what: 'A burst of speed as you hit, or in mid-air.', queued: 'Rocket fires with your next shot',
    icon: '<path d="M9 15C8 9 13 3.5 20 4c.5 7-5 12-11 11z" fill="#fffdf6"/><path d="M8.5 10.5L5 12l4 3 3 4 1.5-3.5M6 16.5L3.5 20.5l4-2.5"/><circle cx="14.5" cy="9.5" r="1.2"/>',
    strength: (lv) => `Boost ${Math.round(TUNED.rocket.amount[lv - 1] * 100)}%`,
    perks: [['Double burst', 'Tap again before you stop for a second, smaller burst.'], ['Lift-off', 'The burst goes much higher, but not as far along.']],
  },
  speed: {
    name: 'Speed', color: '#ffe14d', what: 'Same shot, same path, much faster. Works on putts too.', queued: 'Next shot is super fast',
    icon: '<path d="M13.5 2.5L5 13.5h6l-1.500 8L19 10h-6.500z" fill="#fffdf6"/>',
    strength: (lv) => `Speed ${TUNED.speed.amount[lv - 1]}x`,
    perks: [['Quick start', 'Shoot again the moment you stop.'], ['Double time', 'Your next two shots are fast.']],
  },
  magnet: {
    name: 'Magnet', color: '#8fe0b0', what: 'The hole pulls your ball in when it gets close. Works on putts too.', queued: 'The hole will pull your next shot in',
    icon: '<path d="M5 4v8a7 7 0 0 0 14 0V4h-4.500v8a2.500 2.500 0 0 1-5 0V4z" fill="#fffdf6"/><path d="M5 8h4.500M14.500 8H19"/>',
    strength: (lv) => `Reach ${TUNED.magnet.amount[lv - 1]}`,
    perks: [['Second chance', 'If you miss, it recharges three times faster.'], ['Long arm', 'Pulls from 40% further away.']],
  },
  float: {
    name: 'Float', color: '#8fd3f0', what: 'Hangs in the air, so your next shot goes further.', queued: 'Next shot floats further',
    icon: '<path d="M12 15.5c-4-2-6-4.5-6-7.5a6 6 0 0 1 12 0c0 3-2 5.5-6 7.5z" fill="#fffdf6"/><path d="M12 15.5c-1.5 2 1.5 3.5 0 6"/>',
    strength: (lv) => `Lighter by ${Math.round((1 - TUNED.float.amount[lv - 1]) * 100)}%`,
    perks: [['Tailwind', 'Float shots fly 10% harder.'], ['Soft landing', 'You land gently and hardly bounce.']],
  },
  heavy: {
    name: 'Heavy', color: '#b9a5d6', what: 'Barge balls aside, resist being pushed, and stop quickly.', queued: 'Next shot is heavy',
    icon: '<path d="M7 9.5h10l3 10.5H4z" fill="#fffdf6"/><circle cx="12" cy="6" r="3"/>',
    strength: (lv) => `Weight ${TUNED.heavy.amount[lv - 1]}x`,
    perks: [['Shockwave', 'Your first landing shoves nearby balls away.'], ['Heavyweight', 'Your next two shots are heavy.']],
  },
  blast: {
    name: 'Blast', color: '#ff9fbd', what: 'Shoves nearby balls away. If you are moving, it pops you up.', queued: '',
    icon: '<circle cx="12" cy="12" r="3.5" fill="#fffdf6"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2 2M16.7 16.7l2 2M18.7 5.3l-2 2M7.3 16.7l-2 2"/>',
    strength: (lv) => `Reach ${TUNED.blast.amount[lv - 1]}`,
    perks: [['Big pop', 'Pops you up 50% faster when moving.'], ['Daze', 'Balls you hit must wait a second longer to shoot.']],
  },
};
export const secs = (ticks: number) => `${Math.round((ticks / HZ) * 10) / 10} s`;
