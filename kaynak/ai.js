import { G, clamp, lerp, damp, smooth, rnd, R } from './core.js';
import { L, mod, halfW, curl, kh } from './track.js';
import { PADS, HAZ, CIRC, isTube, dxw, block, gunTarget } from './game.js';

// Six tempers. line: favourite way through a bend; hi/lo: heat at which it stops and starts boosting; risk: goes under a press or past an idle jet;
// range, on, off: how far and in what rhythm it shoots; cores: shoots the red cores; ram: leans on a neighbour.
export const TEMPER = {
  redfang: { line: 'pads', hi: .72, lo: .3, risk: .55, range: 120, on: [.35, .8], off: [.5, 1.3], cores: true, ram: .3 },
  razorfin: { line: 'inside', hi: .84, lo: .14, risk: .9, range: 70, on: [.5, 1], off: [.4, 1], cores: false, ram: .1 },
  wasp: { line: 'weave', hi: .45, lo: .22, risk: .35, range: 130, on: [.25, .5], off: [.35, .9], cores: true, ram: 0 },
  ripper: { line: 'roof', hi: .92, lo: .08, risk: .6, range: 110, on: [1.2, 2.4], off: [1.6, 3], cores: false, ram: .2 },
  skewer: { line: 'wide', hi: .7, lo: .2, risk: .15, range: 165, on: [.4, .9], off: [1.4, 2.6], cores: true, ram: 0 },
  ironox: { line: 'steady', hi: .88, lo: .1, risk: .8, range: 100, on: [.6, 1.2], off: [.9, 1.8], cores: true, ram: .8 },
};
// One pilot. It fills b.in just like a player would; the only extra it gets is b.top, its cruising speed.
export const pilot = (id, o = {}) => ({ ...(TEMPER[id] || TEMPER.redfang), lane: 0, x: 0, t: 0, commit: 0, side: 0, slow: 0, skill: .6, wob: 1, boostOn: false, est: 128, fireT: 0, rest: 0, dodge: 0, ...o });
export function think(b, dt) {
  const A = b.ai || (b.ai = pilot(b.def.id)), c = b.in, P = G.player, err = G.diff ? G.diff.err : 1; c.brake = 0; c.abL = c.abR = c.fire = false;
  if (G.phase === 'count' || G.phase === 'intro') { c.boost = false; c.steer = 0; return; } if (b.wipe > 0) { c.boost = false; A.commit = 0; return; }
  A.commit -= dt; A.dodge -= dt; A.slow -= dt; const rem = G.laps * L - b.d, s = b.s, v = Math.max(40, b.v);
  // pace: chase the player's recent speed and gap, less and less towards the line
  if (!b.me) { A.est = damp(A.est, P.v, .45, dt); const gap = P.d - b.d, near = smooth(60, 720, G.laps * L - P.d), q = clamp(gap / 80, -1, 1), D = G.diff; b.top = damp(b.top, b.base + D.pace + (q > 0 ? q * D.up * near : q * D.wait * Math.max(near, D.soft)) + (clamp(A.est - 134, -8, 16) * .4 + clamp((gap - 35 - b.i * 8) / 120) * 19) * D.chase * near, 1.2, dt); }
  if ((A.t -= dt) <= 0) {
    A.t = .07 + rnd(.05); if (A.slow < -3 && R.f() < .012 * err * (1.3 - A.skill)) { A.slow = rnd(.5, 1.1); A.drift = rnd(-5, 5); }
    const w = halfW(s + v * .3) - 1.8, tube = isTube(s), k = kh(s + v * .55), bend = Math.abs(k) > .0011; let x = A.lane + Math.sin(G.time * .55 + A.wob) * 1.1;
    if (A.line === 'weave') x = Math.sin(G.time * .9 + A.wob) * w * .7; if (A.line === 'inside' && bend) x = Math.sign(k) * w * .74; else if (A.line === 'wide' && bend) x = -Math.sign(k) * w * .62; else if (A.line === 'roof' && curl(s + 40) > .05 && curl(s + 150) > .05) x = CIRC / 2 * (dxw(s, b.x) < 0 ? -1 : 1) * .97;
    let pd = 1e9; if (A.line === 'pads' || b.heat > .55 || b.shield < b.max * .5 || A.skill > .72) for (const p of PADS) { const g = mod(p.s - s); if (g < 175 && g < pd && g > 4 && Math.abs(dxw(p.s, p.x - b.x)) < 4 + g * .12) { pd = g; x = p.x; } }
    // slipstream, then commit to the freer side for about 0.74 s
    let ah = null, ag = 66; for (const o of G.bikes) { if (o === b || o.wipe > 0) continue; const g = o.d - b.d; if (g > 1 && g < ag && Math.abs(dxw(s, o.x - b.x)) < 2.9) { ag = g; ah = o; } }
    if (A.commit > 0) x = A.side; else if (ah) {
      if (ag < 12 + Math.max(0, b.v - ah.v) * .5) { let best = -1e9; for (const sd of [-1, 1]) { let cx = ah.x + sd * 4.6; if (!tube && Math.abs(cx) > w) continue; let room = tube ? 6 : w - Math.abs(cx); for (const o of G.bikes) if (o !== b && o !== ah) { const g = o.d - b.d; if (g > -7 && g < 34 && Math.abs(dxw(s, o.x - cx)) < 2.6) room -= 7; } room -= Math.abs(cx - x) * .3; if (room > best) { best = room; A.side = cx; } } if (best > -20) { A.commit = .74; x = A.side; } }
      else if (A.commit < -.4 && ag > 14) x = lerp(x, ah.x, .7);
    }
    if (A.ram && A.commit < 0) for (const o of G.bikes) if (o !== b && !(o.wipe > 0) && Math.abs(o.d - b.d) < 5 && Math.abs(dxw(s, o.x - b.x)) < 6 && R.f() < A.ram * .12) { A.side = o.x; A.commit = .4; }
    if (A.dodge > 0 && b.lastHit) x = b.x + (dxw(s, b.x - b.lastHit.x) >= 0 ? 4 : -4); if (A.slow > 0) x += A.drift || 0;
    // traps, nearest last so that it has the final word
    const miss = A.slow > 0 ? 2 : 0, bold = A.risk > .5 && A.skill > .45; for (let i = 1; i >= 0; i--) { const m = next(s, i); if (!m) continue; const g = mod(m.s - s); if (g > 205 || g < 1 || m.k === 'wind') continue; const q = block(m, g / v, bold || A.risk > .3 && m.k !== 'press'); if (!q) continue; const lo = q[0] + miss, hi = q[1] - miss; if (isTube(m.s)) { const mid = (lo + hi) / 2, hw = (hi - lo) / 2, d = dxw(m.s, x - mid), e = dxw(m.s, b.x - mid); if (Math.abs(d) < hw || g < 70 && Math.abs(e) < hw) x = mid + ((Math.abs(e) < hw * 1.4 ? e : d) >= 0 ? hw + .3 : -hw - .3); } else if (x > lo && x < hi || (b.x - lo) * (x - lo) < 0 && g < 60) { const l = lo + w, r = w - hi; x = l < .4 ? hi + .3 : r < .4 ? lo - .3 : Math.abs(b.x - lo) - (l > r ? 1 : 0) < Math.abs(b.x - hi) - (r > l ? 1 : 0) ? lo - .3 : hi + .3; } }
    A.x = tube ? x : clamp(x, -w, w); A.gt = gunTarget(b);
  }
  const dx = dxw(s, A.x - b.x), comp = kh(s) * b.v * b.v * .085 * .5 - b.wind * 9, gain = lerp(2, 3.2, A.skill); c.steer = clamp((clamp(dx * gain, -30, 30) + comp) / b.def.turn, -1, 1); if (Math.abs(dx) > 9 && !isTube(s) && A.skill > .5) { c.abL = dx < 0; c.abR = dx > 0; }
  // heat: every temper has its own window, and everything goes in the last 376 m
  const gapP = P.d - b.d; if (A.boostOn) { if (b.heat > A.hi) A.boostOn = false; } else if (b.heat < (gapP > 40 && !b.me ? .42 : A.lo) && !b.air) A.boostOn = true;
  c.boost = b.hot > 0 || (b.me && b.fin) ? false : rem < 376 ? b.heat < .97 : A.boostOn && !(A.slow > 0) && (b.me ? A.boost !== false : gapP > -70 || G.time < 6);
  // guns: a burst, then a rest, both in its own rhythm
  const t = A.gt, ok = t && t.d < A.range && (!t.o.def || !(t.o.prot > 0)) && A.fire !== false; if (A.fireT > 0) { A.fireT -= dt; if (ok) c.fire = true; if (A.fireT <= 0) A.rest = rnd(...A.off) * (t && t.o === P ? 1.6 - G.diff.aim * .8 : 1); } else if (A.rest > 0) A.rest -= dt; else if (ok) A.fireT = rnd(...A.on);
}
// i-th trap ahead of s
function next(s, i) { let a = 0, b = HAZ.length; while (a < b) { const m = (a + b) >> 1; if (HAZ[m].s > s) b = m; else a = m + 1; } return HAZ[(a + i) % HAZ.length]; }
