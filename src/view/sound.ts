import type { Fx } from '../sim/world';

let ac: AudioContext | null = null;
export const sound = { on: true };
let level = 1;

/** Browsers allow sound only after a touch, so call this from one. */
export function unlock() {
  try { ac ??= new AudioContext(); if (ac.state === 'suspended') void ac.resume(); } catch { /* no audio here */ }
}
function tone(f0: number, f1: number, len: number, vol: number, type: OscillatorType = 'sine', at = 0) {
  if (!ac || !sound.on) return;
  const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len);
  g.gain.setValueAtTime(Math.max(0.0011, vol * level), t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len);
}
function noise(len: number, vol: number, freq: number) {
  if (!ac || !sound.on) return;
  const b = ac.createBuffer(1, ac.sampleRate * len, ac.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = b; f.type = 'lowpass'; f.frequency.value = freq; g.gain.value = vol * level;
  s.connect(f).connect(g).connect(ac.destination); s.start();
}
/** Countdown: three low notes, then a high one. */
export function beep(go: boolean) { level = 1; tone(go ? 880 : 440, go ? 880 : 440, go ? 0.4 : 0.15, 0.2, 'triangle'); }
/** Buying an upgrade. */
export function chime() { level = 1; [660, 880, 1320].forEach((f, i) => tone(f, f, 0.2, 0.18, 'triangle', i * 0.07)); }
export function play(e: Fx, volume = 1) {
  level = volume;
  const loud = Math.min(1, e.v / 25);
  if (e.k === 'hit') { tone(900, 180, 0.09, 0.3, 'triangle'); noise(0.05, 0.4 * loud + 0.1, 3000); }
  if (e.k === 'putt') tone(620, 260, 0.07, 0.15 + 0.15 * loud, 'triangle');
  if (e.k === 'bounce') tone(240 + 120 * loud, 90, 0.1, 0.25 * loud + 0.03);
  if (e.k === 'knock') { tone(1300, 500, 0.06, 0.3 * loud + 0.1, 'triangle'); tone(320, 120, 0.09, 0.3 * loud); }
  if (e.k === 'sand') noise(0.18, 0.35, 1100);
  if (e.k === 'pad') tone(180, 760, 0.28, 0.25, 'triangle');
  if (e.k === 'splash') { noise(0.5, 0.5, 900); tone(420, 90, 0.35, 0.15); }
  if (e.k === 'stick') tone(140, 60, 0.16, 0.35, 'square');
  if (e.k === 'boost') { noise(0.5, 0.5, 2400); tone(110, 520, 0.4, 0.15, 'sawtooth'); }
  if (e.k === 'float') tone(420, 1100, 0.35, 0.16, 'sine');
  if (e.k === 'heavy') tone(120, 50, 0.2, 0.4, 'triangle');
  if (e.k === 'speed') { tone(500, 1700, 0.16, 0.16, 'sawtooth'); noise(0.2, 0.3, 4000); }
  if (e.k === 'magnet') { tone(220, 330, 0.3, 0.2, 'triangle'); tone(330, 440, 0.3, 0.15, 'triangle', 0.1); }
  if (e.k === 'warp') { tone(300, 1100, 0.28, 0.22, 'sine'); }
  if (e.k === 'blast') { noise(0.45, 0.7, 700); tone(200, 45, 0.4, 0.4, 'triangle'); }
  if (e.k === 'cup') [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.28, 0.2, 'triangle', i * 0.09));
}
