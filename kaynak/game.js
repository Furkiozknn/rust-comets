import { G, CRAFT, GUNS, DIFF, clamp, lerp, damp, smooth, rnd, R } from './core.js';
import { L, mod, halfW, curl, kh, kv, upY, inGap, TUBE_R, GAPS, gapTo } from './track.js';
import { think, pilot } from './ai.js';

// The race itself, without any drawing, so the checks can run it in Node.
// b.d is the distance covered since the start line (it grows over laps); b.x and b.h are road space.
export const CIRC = Math.PI * 2 * TUBE_R;
export const isTube = s => curl(s) > .97 / TUBE_R;
export const wrapX = x => { x %= CIRC; return x > CIRC / 2 ? x - CIRC : x < -CIRC / 2 ? x + CIRC : x; };
export const dxw = (s, dx) => (isTube(s) ? wrapX(dx) : dx);

// ---------- things on the road ----------
export const PADS = [[130, -5], [250, 5], [700, -5], [990, 5.9], [1130, -4], [1370, 6], [1470, 1], [1690, 0], [2310, 5], [2440, -5.9], [2600, 0], [2770, 21], [2930, -17], [3110, 0], [3330, 0], [3590, 4], [3850, 6], [4030, 0], [4190, -5], [4500, 6.5], [4640, 5], [4960, -5], [5150, 4], [5240, 5.9], [5350, -3]].map(([s, x]) => ({ s, x, w: 2.7, l: 15 }));
export const SAWS = [[790, 0], [4390, 2.1], [5055, 4]].map(([s, f], i) => ({ k: 'saw', s, f, i, x: 0, off: 0, sink: 0, hp: 20, r: 4.4, A: 6.9 }));
export const PRESSES = [[990, 1, 0], [2440, -1, .8], [5240, 1, 1.6]].map(([s, side, f], i) => ({ k: 'press', s, side, f, i, cx: side * 5.9, hw: 5.4, up: 1, off: 0, hp: 20 }));
export const FLAMES = [[600, 1, 0], [1270, -1, .9], [3745, -1, 1.6]].map(([s, side, f], i) => ({ k: 'flame', s, side, f, i, on: 0, reach: 14 }));
export const HAMMERS = [[3975, 0], [4100, 2.6]].map(([s, f], i) => ({ k: 'hammer', s, f, i, a: 0, x: 0, y: 3 }));
export const VORTS = [[2715, 0, 1], [4900, 1.4, 0]].map(([s, f, tube], i) => ({ k: 'vortex', s, f, tube, i, x: 0 }));
export const WINDS = [[2120, 2285, 1], [4705, 4850, -1]].map(([a, b, dir], i) => ({ k: 'wind', a, b, s: a, dir, i }));
export const MINES = [[430, -4.5], [452, 4.5], [1475, -6], [1580, 4], [1592, -4], [2855, 3], [2868, 21], [2881, -17], [3010, -8], [4555, -6], [4572, 0], [5130, -4]].map(([s, x], i) => ({ k: 'mine', s, x, h: 1.5, i, off: 0 }));
export const HAZ = [...SAWS, ...PRESSES, ...FLAMES, ...HAMMERS, ...VORTS, ...WINDS, ...MINES].sort((a, b) => a.s - b.s);
export const SHOTS = [], MAXV = 172, JAM = 8;
export const ev = (n, o = {}) => { G.ev.push({ n, ...o }); }; G.ev = [];

// Where every trap will be `t` seconds from now. Pilots, warnings and drawing all use the same answers.
const cyc = (f, per, t) => { const q = (G.time + f + t) / per; return q - Math.floor(q); };
export const sawX = (c, t = 0) => c.A * Math.sin((G.time + t) * 1.02 + c.f);
export const pressUp = (c, t = 0) => { if (c.off > t) return 1; const p = cyc(c.f, 2.5, t); return p < .46 ? 1 - (p > .34 ? .045 * Math.abs(Math.sin(p * 160)) : 0) : p < .52 ? 1 - ((p - .46) / .06) ** 2 : p < .72 ? 0 : smooth(.72, .98, p); }; // 1 up, 0 on the road
export const flameOn = (c, t = 0) => { const p = cyc(c.f, 2.3, t); return p < .6 ? Math.min(1, p / .05, (.6 - p) / .05) : p > .86 ? .12 : 0; }; // .12 is the pilot light: about to blow
export const hamA = (c, t = 0) => 1.1 * Math.sin((G.time + t) * 1.75 + c.f);
export const HAMP = 17.4, HAML = 14.8;
export const vortX = (c, t = 0) => (c.tube ? wrapX((G.time + t) * 7.5 + c.f) : 7 * Math.sin((G.time + t) * .8 + c.f));
// Blocked stretch of the road at that moment, or null. bold: also counts on a press or a jet being idle on arrival.
const BL = [0, 0];
export function block(c, t, bold) {
  const o = (a, b) => { BL[0] = a; BL[1] = b; return BL; };
  if (c.k === 'saw') { if (c.off > t) return null; const x = sawX(c, t); return o(x - 5.3, x + 5.3); }
  if (c.k === 'press') { if (bold && Math.min(pressUp(c, t), pressUp(c, t + .12), pressUp(c, t - .1)) > .72) return null; return c.off > t + .3 ? null : o(c.cx - c.hw - 1.2, c.cx + c.hw + 1.2); }
  if (c.k === 'flame') { if (bold && Math.max(flameOn(c, t), flameOn(c, t + .15), flameOn(c, t - .1)) < .3) return null; const w = halfW(c.s); return c.side > 0 ? o(w - c.reach - 1, w + 2) : o(-w - 2, -w + c.reach + 1); }
  if (c.k === 'hammer') { const a = hamA(c, t), x = HAML * Math.sin(a); return Math.abs(a) > .82 ? null : o(x - 4.3, x + 4.3); }
  if (c.k === 'vortex') { const x = vortX(c, t); return o(x - 4.4, x + 4.4); }
  if (c.k === 'mine') return c.off > t ? null : o(c.x - 2.5, c.x + 2.5);
  return null;
}

const input = () => ({ steer: 0, boost: false, fire: false, brake: 0, abL: false, abR: false });
export function mkBike(type, i, me) {
  const def = CRAFT[type];
  return { type, def, i, me, d: 0, s: 0, x: 0, h: 0, v: 0, vx: 0, vh: 0, air: false, airT: 0, steer: 0, in: input(), heat: 0, hot: 0, shield: def.shield, max: def.shield, calm: 9, wipe: 0, fall: 0, prot: 0, kick: 0, slip: 0, boost: false,
    ammo: GUNS[def.gun].mag, rel: 0, gunT: 0, seq: 0, spin: 0, flash: 0, recoil: 0, firing: false, twirl: 0, wind: 0, trapT: 0, burn: 0,
    lap: 0, lapT: 0, laps: [], fin: 0, rank: i + 1, hits: 0, kos: 0, jams: 0, delay: 0, bumpT: 0, railT: 0, lastHit: null, ai: null, top: def.top, rpm: 0, gear: 0 };
}
export function setup(type, diff, n = 6) {
  const order = [0, 1, 2, 3, 4, 5].filter(k => k !== type); for (let i = order.length - 1; i > 0; i--) { const j = (R.f() * (i + 1)) | 0; [order[i], order[j]] = [order[j], order[i]]; }
  G.bikes = []; for (let i = 0; i < n - 1; i++) G.bikes.push(mkBike(order[i], i, false)); const P = mkBike(type, n - 1, true); G.bikes.push(P);
  G.player = P; G.diff = DIFF[diff]; G.time = 0; G.ev.length = 0; SHOTS.length = 0; G.lead = 0; G.finN = 0; G.st = { over: 0, leadCh: 0, near: 0, t: 0 };
  G.bikes.forEach((b, i) => { b.d = -9 - i * 8.5; b.s = mod(b.d); b.x = i % 2 ? 4.4 : -4.4; b.lap = -1; if (!b.me) { b.base = 127 + rnd(5); b.ai = pilot(b.def.id, { lane: rnd(-6, 6), x: b.x, t: rnd(.1), skill: rnd(.38, .8), wob: rnd(6) }); b.delay = .06 + rnd(.42); } });
  for (const c of SAWS) { c.off = c.sink = 0; c.hp = 20; } for (const c of PRESSES) { c.off = 0; c.hp = 20; } for (const c of MINES) c.off = 0; moveTraps(0); rank();
}
export function moveTraps(dt) {
  for (const c of SAWS) { if (c.off > 0 && (c.off -= dt) <= 0) { c.hp = 20; ev('unjam', { c }); } c.sink = damp(c.sink, c.off > 0 ? 1 : 0, c.off > 0 ? 7 : 3, dt); c.x = sawX(c); }
  for (const c of PRESSES) { if (c.off > 0 && (c.off -= dt) <= 0) { c.hp = 20; ev('unjam', { c }); } const was = c.up; c.up = pressUp(c); if (was > .05 && c.up <= .05) ev('stomp', { c }); }
  for (const c of FLAMES) { const was = c.on; c.on = flameOn(c); if (was < .3 && c.on >= .3) ev('blow', { c }); }
  for (const c of HAMMERS) { const was = c.a; c.a = hamA(c); c.x = HAML * Math.sin(c.a); c.y = HAMP - HAML * Math.cos(c.a); if (was * c.a < 0) ev('swing', { c }); }
  for (const c of VORTS) c.x = vortX(c); for (const c of MINES) if (c.off > 0) c.off -= dt;
}

// ---------- damage ----------
export function hurt(b, dmg, by, kind) {
  if (b.prot > 0 || b.wipe > 0 || b.fin) return false; if (by && by !== b) { b.lastHit = by; dmg *= by.me ? 1 : b.me ? G.diff.dmg : .55; } else if (!b.me) dmg *= .6; else dmg *= .5 + G.diff.dmg * .7;
  b.shield -= dmg; b.calm = 0; if (kind === 'gun') b.v = Math.max(50, b.v - dmg * .26); ev('hurt', { b, by, dmg, kind }); if (b.shield <= 0) wreck(b, by && by !== b ? by : null); return true;
}
function wreck(b, by, fall) {
  b.shield = 0; b.wipe = fall ? 1.55 : 1.5; b.spinDir = R.f() < .5 ? -1 : 1; b.kick = 0; b.fall = 0; if (fall) { b.fall = 1; b.fu = 0; b.h0 = b.h; }
  if (by) { by.kos++; heal(by, 20); by.heat = Math.max(0, by.heat - .4); by.hot = 0; by.kick = Math.max(by.kick, 9); } ev(fall ? 'drop' : 'wreck', { b, by });
}
const heal = (b, n) => { b.shield = Math.min(b.max, b.shield + n); };
export function blowMine(c, by) {
  if (c.off > 0) return; c.off = 14; ev('mine', { c, by }); for (const o of G.bikes) { if (o === by && by.lastMine === c) continue; const g = gapTo(o.s, c.s), dx = dxw(c.s, o.x - c.x); if (o.h < 5 && g * g + dx * dx < 64) { hurt(o, 26, by && by !== o ? by : null, 'mine'); if (!(o.prot > 0)) { o.vx += Math.sign(dx || 1) * 13; o.v *= .88; } } }
}
function jam(c, b) { c.off = JAM; b.jams++; ev('jam', { c, b }); }

// ---------- guns ----------
export const coreH = c => (c.k === 'saw' ? 3.1 : 3.1 + c.up * 7);
export function gunTarget(b) {
  const g = GUNS[b.def.gun], far = g.range || 170, s = b.s; let best = null, bs = 1;
  const tryT = (o, d, x, h, w) => { if (d < 3 || d > far) return; const c = Math.abs(dxw(s, x - b.x)) / (1.9 + d * (b.me ? .085 : .05)) * w; if (c < bs) { bs = c; best = { o, d, x, h }; } };
  for (const o of G.bikes) if (o !== b && !(o.wipe > 0) && !o.fin) tryT(o, o.d - b.d, o.x, o.h + .9, 1);
  if (b.me || b.ai && b.ai.cores) { for (const c of SAWS) if (!(c.off > 0)) tryT(c, mod(c.s - s), c.x, 3.1, 1.1); for (const c of PRESSES) if (!(c.off > 0)) tryT(c, mod(c.s - s), c.cx, coreH(c), 1.1); for (const c of MINES) if (!(c.off > 0)) tryT(c, mod(c.s - s), c.x, c.h, 1.5); }
  return best;
}
function shoot(b, side, quiet) {
  const g = GUNS[b.def.gun], t = gunTarget(b), n = g.pellets || 1;
  for (let i = 0; i < n; i++) {
    const time = Math.max(.02, (t ? t.d : 100) / g.v), sp = g.spread / 100 * (t ? t.d : 100) * (1 + (b.me ? 0 : 2.2 * (1 - G.diff.aim))); let ax = 0, ah = 0;
    if (t) { const lead = t.o.def ? t.o.vx * (b.me ? .9 : .5) : t.o.k === 'saw' ? (sawX(t.o, time) - t.x) / time : 0; ax = dxw(b.s, t.x - b.x - side * .6) / time + lead; ah = (t.h - b.h - .9) / time; if (t.o.def) ah += clamp(t.o.vh, -20, 20) * .8; }
    SHOTS.push({ b, d: b.d + 2.6, x: b.x + side * .6, h: b.h + .9, v: b.v + g.v, rv: g.v, vx: ax + rnd(-sp, sp) / time, vh: ah + rnd(-sp, sp) * .35 / time, dmg: g.dmg, life: (g.range || 195) / g.v * 1.15, g, hit: null, px: b.x, old: b.d + 2.6 });
  }
  b.flash = 1; b.recoil = 1; b.shots = (b.shots || 0) + 1; ev('shot', { b, side, quiet });
}
export function stepGun(b, dt) {
  const g = GUNS[b.def.gun]; b.flash = Math.max(0, b.flash - dt * 14); b.recoil = Math.max(0, b.recoil - dt * 9); b.gunT -= dt; const on = b.in.fire && !(b.wipe > 0) && !b.fin && b.ammo > 0 && !(b.rel > 0);
  b.spin = g.spin ? damp(b.spin, on ? 1 : 0, on ? 1.7 : 2.4, dt) : 0; if (b.rel > 0) { b.rel -= dt; if (b.rel <= 0) { b.ammo = g.mag; ev('loaded', { b }); } }
  let k = 0; while (on && b.gunT <= 0 && b.ammo > 0 && k++ < 3) {
    const sd = b.seq++ % 2 ? 1 : -1; b.gunT = Math.max(b.gunT, -dt);
    if (g.both) { shoot(b, -1); shoot(b, 1, true); b.gunT += g.gap; } else if (g.burst) { shoot(b, sd); b.bn = ((b.bn || 0) + 1) % g.burst; b.gunT += b.bn ? g.gap : g.rest; } else { shoot(b, g.pellets || g.pierce ? 0 : sd); b.gunT += g.beat ? g.beat[b.seq % g.beat.length] : g.spin ? lerp(g.gap, g.spin, b.spin) : g.gap; }
    if (--b.ammo <= 0) { b.rel = g.reload; b.bn = 0; ev('reload', { b }); }
  }
  b.firing = on;
}
const crossed = (q, s) => mod(s - mod(q.old)) < q.d - q.old + .5;
export function stepShots(dt) {
  for (let i = SHOTS.length - 1; i >= 0; i--) {
    const q = SHOTS[i]; q.life -= dt; q.old = q.d; q.d += q.v * dt; q.x += q.vx * dt; q.h = Math.max(.25, q.h + q.vh * dt); let dead = q.life <= 0; const s = mod(q.d);
    if (!dead) for (const o of G.bikes) {
      if (o === q.b || o === q.hit || o.wipe > 0 || o.fin || o.d + 1.8 < q.old || o.d - 1.8 > q.d) continue; if (Math.abs(dxw(s, o.x - q.x)) > (q.g.blast ? 2.1 : 1.55) || Math.abs(o.h + .9 - q.h) > 1.9) continue;
      if (hurt(o, q.dmg, q.b, 'gun')) q.b.hits++; ev('spark', { d: o.d - 1, x: q.x, h: q.h, c: q.g.col, big: q.g.dmg > 12, b: o, by: q.b }); if (o.ai) o.ai.dodge = .7;
      if (q.g.blast) { ev('burst', { d: o.d, x: q.x, h: q.h }); for (const e of G.bikes) if (e !== o && e !== q.b && Math.abs(e.d - o.d) < q.g.blast && Math.abs(dxw(s, e.x - o.x)) < q.g.blast) hurt(e, q.dmg * .4, q.b, 'gun'); }
      if (q.g.pierce) q.hit = o; else { dead = true; break; }
    }
    if (!dead) {
      for (const c of SAWS) if (!(c.off > 0) && q.jamd !== c && crossed(q, c.s) && Math.hypot(q.x - c.x, q.h - 3.1) < c.r) { const core = Math.hypot(q.x - c.x, q.h - 3.1) < 2.1; ev('spark', { d: q.d, x: q.x, h: q.h, c: core ? 0xff4a3a : 0xffe14a, big: core }); if (core && (c.hp -= q.dmg) <= 0) jam(c, q.b); if (q.g.pierce) q.jamd = c; else dead = true; break; }
      if (!dead) for (const c of PRESSES) if (!(c.off > 0) && q.jamd !== c && crossed(q, c.s) && Math.abs(q.x - c.cx) < 2.6 && Math.abs(q.h - coreH(c)) < 2.6) { ev('spark', { d: q.d, x: q.x, h: q.h, c: 0xff4a3a, big: true }); if ((c.hp -= q.dmg) <= 0) jam(c, q.b); if (q.g.pierce) q.jamd = c; else dead = true; break; }
      if (!dead) for (const c of MINES) if (!(c.off > 0) && crossed(q, c.s) && Math.abs(dxw(s, q.x - c.x)) < 1.7 && q.h < 4) { q.b.lastMine = c; blowMine(c, q.b); q.b.lastMine = null; dead = !q.g.pierce; break; }
    }
    if (dead) SHOTS.splice(i, 1);
  }
}

// ---------- one craft ----------
function drive(b, dt) {
  const c = b.in, d = b.def, s0 = b.s; b.prot = Math.max(0, b.prot - dt); b.bumpT -= dt; b.railT -= dt; b.trapT -= dt; b.calm += dt; b.twirl = Math.max(0, b.twirl - dt); b.burn = Math.max(0, b.burn - dt); b.wind = 0; if (b.calm > 3.5 && !(b.wipe > 0)) heal(b, 5 * dt);
  if (b.wipe > 0) {
    b.wipe -= dt; b.boost = false; b.steer = 0;
    if (b.fall) { // too slow for the gap: the emergency jets carry it to the far edge
      const g = GAPS[0]; b.fu = Math.min(1, b.fu + dt / 1.1); const left = g.b - 2 - b.s; b.v = damp(b.v, clamp(left / Math.max(.08, 1.1 * (1 - b.fu)), 12, 95), 9, dt); b.vx = damp(b.vx, 0, 3, dt); b.h = lerp(b.h0, 2.2, smooth(0, 1, b.fu)) - 8 * Math.sin(Math.PI * b.fu); if (b.fu >= 1) { b.fall = 0; b.air = true; b.airT = .3; b.vh = 5; b.v = Math.max(b.v, 50); }
    } else { b.v = damp(b.v, 42, 2.2, dt); b.vx = damp(b.vx, 0, 3, dt); }
    if (b.wipe <= 0) { b.wipe = 0; b.fall = 0; b.shield = b.max * .62; b.prot = 2.4; b.heat = 0; b.hot = 0; b.v = Math.max(b.v, 66); ev('back', { b }); }
  } else {
    const st = clamp(c.steer, -1, 1); b.steer = damp(b.steer, st, st ? (Math.sign(st) !== Math.sign(b.steer) ? 16 : 7.5) : 14, dt);
    let vt = b.top; const ab = c.abL || c.abR; b.boost = c.boost && !(b.hot > 0) && !c.brake; if (b.boost) { vt += 38; b.heat += .37 * dt; if (b.heat >= 1) { b.heat = 1; b.hot = 2.1; ev('hot', { b }); } } else b.heat = Math.max(0, b.heat - (b.hot > 0 ? .3 : .12) * dt);
    if (b.hot > 0) { b.hot -= dt; vt = Math.min(vt, 101); } if (b.slip > .4) vt += 6 * b.slip; if (ab) vt -= 26; if (c.brake) vt = lerp(vt, 48, c.brake);
    b.kick = Math.max(0, b.kick - (b.kick > 20 ? 24 : 15) * dt); vt += b.kick;
    const dv = vt - b.v; if (dv > 0) b.v += Math.min(dv, (b.v < 70 ? 52 : d.acc * (b.boost || b.kick > 4 ? 1.7 : 1) * clamp(dv / 9, .25, 1)) * dt); else b.v += Math.max(dv, -(c.brake ? 62 : b.hot > 0 ? 30 : ab ? 34 : 17) * dt);
    b.v = clamp(b.v, 0, MAXV);
    // sideways: steering, airbrakes, the pull of the bend, of gravity in the tube, wind and vortices
    const cu = curl(b.s), k = kh(b.s), bank = 1 - Math.min(1, Math.abs(upY(b.s))), roll = b.air ? .55 : 1; let tx = b.steer * d.turn * roll * clamp(b.v / 60, .15, 1.12) * (c.brake ? .8 : 1); if (c.abL) tx -= 17 * roll; if (c.abR) tx += 17 * roll;
    if (!b.air) { tx -= k * b.v * b.v * .085 * (1 - bank * .75) * (cu > .02 ? .4 : 1); if (cu > .02) tx -= Math.sin(b.x * cu) * 4.5; }
    for (const w of WINDS) if (b.s > w.a && b.s < w.b) { b.wind = w.dir * (.75 + .25 * Math.sin(G.time * 5)); tx += b.wind * 10.5; } for (const q of VORTS) { const g = gapTo(b.s, q.s), dx = dxw(b.s, q.x - b.x); if (Math.abs(g) < 26 && Math.abs(dx) < 9 && b.h < 6) tx += Math.sign(dx) * 7; }
    b.vx = damp(b.vx, tx, d.grip * (ab ? 1.35 : 1) * (b.air ? .5 : 1), dt);
  }
  b.d += b.v * dt; b.s = mod(b.d); b.x += b.vx * dt;
  // rails, or wrapping round the tube
  if (isTube(b.s)) { if (b.x > CIRC / 2) { b.x -= CIRC; b.wrapped = (b.wrapped || 0) - CIRC; } else if (b.x < -CIRC / 2) { b.x += CIRC; b.wrapped = (b.wrapped || 0) + CIRC; } }
  else { const w = halfW(b.s) - 1.25; if (Math.abs(b.x) > w) { const sg = Math.sign(b.x), hit = b.vx * sg; b.x = sg * w; if (curl(b.s) < .02 && hit > 4 && !b.air) { b.vx = -sg * Math.min(9, hit * .42); if (b.railT <= 0) { b.railT = .35; b.v *= 1 - clamp(hit / 400, 0, .06); ev('rail', { b, sg, hit }); if (hit > 21) hurt(b, 4, null, 'rail'); } } else if (hit > 0) b.vx *= .3; } }
  // up and down: the craft hugs the road everywhere except over the gap
  if (!b.fall) {
    const g = inGap(b.s);
    if (!b.air) { b.h = 0; b.vh = 0; if (g) { b.air = true; b.airT = 0; b.vh = .5; ev('jump', { b }); } }
    else { b.airT += dt; b.vh += (-52 - b.v * b.v * kv(b.s) - (g ? 0 : clamp(b.h * 3, 0, 26))) * dt; b.h += b.vh * dt; if (b.h <= 0) { if (g) { if (b.h < -4) { if (b.wipe > 0) { b.fall = 1; b.fu = 0; b.h0 = b.h; b.wipe = Math.max(b.wipe, 1.3); } else wreck(b, null, true); } } else { const hard = -b.vh; if (b.h < -2.6) { b.v *= .72; b.shield = Math.max(1, b.shield - 10); ev('hurt', { b, dmg: 10, kind: 'edge' }); } b.h = 0; b.vh = 0; b.air = false; ev('land', { b, hard, t: b.airT }); } } }
  }
  if (b.wipe > 0 || b.fin) return;
  const s1 = b.s, moved = mod(s1 - s0) + 1e-6, past = s => { let g = s - s0; if (g < 0) g += L; return g > 0 && g <= moved; };
  if (!b.air) for (const p of PADS) { const g = mod(s1 - p.s + 1); if (g < p.l && Math.abs(dxw(s1, b.x - p.x)) < p.w + .8 && b.padS !== p) { b.padS = p; b.padT = .5; b.kick = Math.max(b.kick, 19); b.v += 4; b.heat = Math.max(0, b.heat - .3); b.hot = 0; heal(b, 16); ev('pad', { b, p }); } } if (b.padT > 0 && (b.padT -= dt) <= 0) b.padS = null;
  for (const m of HAZ) {
    if (m.k === 'wind') { if (past(m.a)) ev('gust', { b, c: m }); continue; }
    if (m.k === 'press') { if (Math.abs(gapTo(s1, m.s)) < 3.6 && m.up < .42 && Math.abs(b.x - m.cx) < m.hw + .6 && b.h < 3 && b.trapT <= 0) { b.trapT = .8; hurt(b, 46, null, 'press'); b.v *= .5; b.kick = 0; b.vx = (b.x > m.cx ? 1 : -1) * 16; ev('slam', { b, c: m }); } continue; }
    if (!past(m.s)) continue;
    if (m.k === 'saw') { if (m.sink < .5 && Math.abs(b.x - m.x) < m.r + .4 && b.h < 5) { hurt(b, 38, null, 'saw'); b.v *= .7; b.kick = 0; b.vx = (b.x > m.x ? 1 : -1) * 20; ev('shred', { b, c: m }); } }
    else if (m.k === 'flame') { const w = halfW(m.s); if (m.on > .5 && b.h < 5 && (m.side > 0 ? b.x > w - m.reach : b.x < -w + m.reach)) { b.heat = Math.min(.98, b.heat + .25); b.burn = 1.1; hurt(b, 24, null, 'flame'); ev('scorch', { b, c: m }); } }
    else if (m.k === 'hammer') { if (Math.abs(b.x - m.x) < 3.3 && Math.abs(b.h + 1 - m.y) < 3.2) { hurt(b, 32, null, 'hammer'); b.v *= .74; b.kick = 0; b.vx = (Math.cos(G.time * 1.75 + m.f) > 0 ? 1 : -1) * 26; b.twirl = .7; ev('bonk', { b, c: m }); } }
    else if (m.k === 'vortex') { if (Math.abs(dxw(m.s, b.x - m.x)) < 3.3 && b.h < 6) { b.heat = Math.min(.98, b.heat + .25); b.burn = 1; b.twirl = .9; hurt(b, 22, null, 'vortex'); b.v *= .82; b.vx += (R.f() < .5 ? -1 : 1) * 12; ev('swirl', { b, c: m }); } }
    else if (m.k === 'mine') { if (!(m.off > 0) && Math.abs(dxw(m.s, b.x - m.x)) < 1.9 && b.h < 3) blowMine(m, b); }
  }
}
function bumps() {
  const B = G.bikes; for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) {
    const a = B[i], b = B[j]; if (a.wipe > 0 || b.wipe > 0) continue; const dd = b.d - a.d; if (Math.abs(dd) > 3.6) continue; const dx = dxw(a.s, b.x - a.x), lim = 2.15; if (Math.abs(dx) > lim || Math.abs(a.h - b.h) > 1.8) continue;
    const sg = dx > 0 ? 1 : dx < 0 ? -1 : (i % 2 ? 1 : -1), pen = lim - Math.abs(dx), ma = b.def.mass / (a.def.mass + b.def.mass); a.x -= sg * pen * ma; b.x += sg * pen * (1 - ma); const rel = (a.vx - b.vx) * sg; if (rel > 0) { a.vx -= sg * rel * ma * 1.35; b.vx += sg * rel * (1 - ma) * 1.35; }
    if (Math.abs(dx) < 1.2 && Math.abs(dd) > 1.9) { const r = dd > 0 ? a : b, f = dd > 0 ? b : a; if (r.v > f.v) { const q = (r.v - f.v) * .3; r.v -= q; f.v += q * .6; } } if (rel > 3 && a.bumpT <= 0 && b.bumpT <= 0) { a.bumpT = b.bumpT = .3; const dm = Math.min(9, rel * .22); hurt(a, dm * ma * 2, b, 'ram'); hurt(b, dm * (1 - ma) * 2, a, 'ram'); ev('bump', { a, b, rel }); }
  }
}
function slip(b, dt) { let q = 0; for (const o of G.bikes) if (o !== b) { const g = o.d - b.d; if (g > 5 && g < 46 && Math.abs(dxw(b.s, o.x - b.x)) < 2.6) q = 1; } b.slip = damp(b.slip, q, q ? 3 : 5, dt); }
export function rank() {
  const o = G.bikes.slice().sort((a, b) => (a.fin && b.fin ? a.fin - b.fin : a.fin ? -1 : b.fin ? 1 : b.d - a.d)), P = G.player, was = P.rank; o.forEach((b, i) => { b.rank = i + 1; }); G.order = o;
  if (G.phase === 'play' && was !== P.rank && !P.fin) { if (P.rank < was) { G.st.over += was - P.rank; ev('pass', { r: P.rank }); } else ev('lost', { r: P.rank }); } if (o[0] !== G.lead) { if (G.lead && G.phase === 'play') G.st.leadCh++; G.lead = o[0]; }
}
// The next trap in front of a craft and which way to go: { c, g metres, dir -1 | 0 | 1, x safe spot }
const CUE = {};
export function cue(b, far = 260) {
  let c = null, bg = far; for (const m of HAZ) { const g = mod(m.s - b.s); if (g < bg && !(m.off > g / Math.max(60, b.v))) { bg = g; c = m; } } if (!c) return null; CUE.c = c; CUE.g = bg; CUE.dir = 0; CUE.x = b.x; if (c.k === 'wind') { CUE.dir = -c.dir; return CUE; }
  const q = block(c, bg / Math.max(60, b.v), false); if (!q) return CUE; const tube = isTube(c.s), w = halfW(c.s) - 1.6; if (tube) { const m = (q[0] + q[1]) / 2, hw = (q[1] - q[0]) / 2, d = wrapX(b.x - m); if (Math.abs(d) < hw) { CUE.dir = d >= 0 ? 1 : -1; CUE.x = wrapX(m + CUE.dir * hw); } return CUE; }
  if (b.x > q[0] && b.x < q[1]) { const l = q[0] + w, r = w - q[1]; CUE.dir = l < .5 ? 1 : r < .5 ? -1 : (b.x - q[0] < q[1] - b.x ? -1 : 1); CUE.x = CUE.dir < 0 ? q[0] : q[1]; } return CUE;
}
let tick = 0; export const ctrl = { read: null }; // main.js puts the player's controls here
export function step(dt) {
  const run = G.phase === 'play' || G.phase === 'done'; if (run) G.time += dt; moveTraps(run ? dt : 0);
  for (const b of G.bikes) {
    if (b.me && !b.fin && ctrl.read && !G.auto) ctrl.read(b); else think(b, dt);
    if (!run || G.time < b.delay) { b.rpm = damp(b.rpm, .25 + (b.in.boost || G.phase === 'count' ? .35 + .3 * Math.sin(G.t * 9 + b.i * 2) : 0), 6, dt); continue; }
    slip(b, dt); drive(b, dt); stepGun(b, dt);
    const g = clamp(b.v / 166), gear = Math.min(5, (g * 6) | 0), frac = g * 6 - gear; if (gear !== b.gear) { if (gear > b.gear && b.me) ev('shift', { b }); b.gear = gear; } b.rpm = damp(b.rpm, .42 + frac * .28 + g * .3 + (b.boost ? .2 : 0) + (b.air ? .15 : 0), 9, dt);
    const lap = Math.floor(b.d / L); if (lap > b.lap) { const tc = G.time - (b.d - lap * L) / Math.max(1, b.v); if (b.lap >= 0) b.laps.push(tc - b.lapT); b.lapT = tc; b.lap = lap; if (lap >= G.laps && !b.fin) { b.fin = tc; b.finN = ++G.finN; ev('finish', { b }); } else if (lap > 0) ev('lap', { b, lap }); }
  }
  if (run) { bumps(); stepShots(dt); if (!(++tick & 3)) rank(); const P = G.player; if (!P.fin) { G.st.t += dt; if (G.bikes.some(b => b !== P && Math.abs(b.d - P.d) < 70)) G.st.near += dt; } }
}
export const bestLap = b => (b.laps.length ? Math.min(...b.laps) : 0);
