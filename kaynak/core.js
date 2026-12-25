import * as THREE from 'three';

export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const wrapPi = a => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// Race randomness; the automated checks seed it.
export const R = { f: Math.random };
export const rnd = (a = 1, b) => (b === undefined ? R.f() * a : a + R.f() * (b - a));

export const PAL = { ink: 0x150907, rust: 0xc8401f, yellow: 0xffc21a, ivory: 0xfff1d0, sky: 0x18b7b2, cyan: 0x3df5ff, core: 0xff1b2d, black: 0x231a18, green: 0x74c23a };

// Shared state. Everything more than one module needs lives here.
export const G = {
  mode: 'garage',   // garage | race
  phase: '',        // intro | count | play | done
  t: 0, time: 0, paused: false, reduced: false, low: false,
  bikes: [], player: null, shake: 0, laps: 3,
};

// Weapon: v muzzle speed over the craft's own, dmg, spread (m at 100 m), mag, reload s, gap s between shots
export const GUNS = {
  rattlers: { v: 340, dmg: 7.5, spread: 1.2, mag: 24, reload: 1.25, gap: .1, beat: [.07, .15, .08, .21], size: .5, col: 0xffb02e },
  scrapshot: { v: 270, dmg: 8, spread: 5.2, mag: 6, reload: 1.5, gap: .5, pellets: 5, range: 90, size: .46, col: 0xfff1a8 },
  bursts: { v: 400, dmg: 8, spread: .9, mag: 18, reload: 1.3, gap: .065, burst: 3, rest: .29, size: .5, col: 0xffe14a },
  rotary: { v: 370, dmg: 4.6, spread: 1.9, mag: 42, reload: 1.7, gap: .21, spin: .045, size: .42, col: 0xff8a2b },
  spikes: { v: 760, dmg: 20, spread: .25, mag: 8, reload: 1.6, gap: .46, pierce: true, size: .72, col: 0x9dffea },
  cannons: { v: 250, dmg: 17, spread: 1.3, mag: 5, reload: 1.9, gap: .68, both: true, blast: 6, size: .95, col: 0xffd24a },
};

// top m/s, acc, turn (lateral m/s), grip, mass, shield; bars for the garage card
export const CRAFT = [
  { id: 'redfang', no: '13', top: 128.5, acc: 34, turn: 31, grip: 8.5, mass: 1, shield: 100, gun: 'rattlers', col: 0xe03a22, col2: 0xffc21a, bars: [.72, .7, .62] },
  { id: 'razorfin', no: '04', top: 128.2, acc: 36, turn: 35, grip: 6.6, mass: .95, shield: 95, gun: 'scrapshot', col: 0x12a5a8, col2: 0xff7a2c, bars: [.64, .95, .55] },
  { id: 'wasp', no: '88', top: 128, acc: 38, turn: 33, grip: 9.5, mass: .9, shield: 90, gun: 'bursts', col: 0xffc60f, col2: 0x231a18, bars: [.68, .84, .5] },
  { id: 'ripper', no: '66', top: 131, acc: 40, turn: 27.5, grip: 8, mass: 1.08, shield: 104, gun: 'rotary', col: 0x7a3fd0, col2: 0xff9a1f, bars: [.92, .48, .68] },
  { id: 'skewer', no: '01', top: 130.7, acc: 35, turn: 31.5, grip: 9.8, mass: .86, shield: 86, gun: 'spikes', col: 0xfff1d0, col2: 0x2c62d8, bars: [1, .74, .36] },
  { id: 'ironox', no: '99', top: 126.6, acc: 32, turn: 28, grip: 9, mass: 1.4, shield: 134, gun: 'cannons', col: 0x6f8f2e, col2: 0xe03a22, bars: [.52, .52, 1] },
];

// pace: added to a rival's cruising speed; up/wait: how much it presses when the player leads, eases when the player trails
export const DIFF = [
  { id: 'easy', pace: -4.6, aim: .3, dmg: .3, up: 3, wait: 9.5, soft: .8, chase: .4, err: 1.6 },
  { id: 'medium', pace: .4, aim: .5, dmg: .48, up: 4.5, wait: 5, soft: .3, chase: .6, err: 1 },
  { id: 'hard', pace: 4.8, aim: .72, dmg: .6, up: 5, wait: 2.5, soft: 0, chase: .75, err: .5 },
];

const KEY = 'kitewake2.rustcomets.v1';
export const save = { bike: 0, diff: 0, mute: false, lang: '', seen: 0, best: {} };
export function loadSave() {
  try { const o = JSON.parse(localStorage.getItem(KEY) || 'null'); if (o && typeof o === 'object') Object.assign(save, o); } catch (e) { /* storage blocked: defaults */ }
  if (!save.best || typeof save.best !== 'object') save.best = {};
  const ok = (v, n) => (Number.isInteger(v) && v >= 0 && v < n ? v : 0); save.bike = ok(save.bike, CRAFT.length); save.diff = ok(save.diff, 3);
  if (save.lang !== 'tr' && save.lang !== 'en') save.lang = /^tr/i.test(navigator.language || '') ? 'tr' : 'en';
}
export function writeSave() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* private mode */ } }
export const bkey = (b, d) => CRAFT[b].id + '-' + d;
