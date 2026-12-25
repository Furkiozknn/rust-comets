import { TAU, V } from './core.js';

// Scrap-iron building blocks of the canyon. Every prop stands on y 0 at the current kit position.
const PI = Math.PI;
export const C = { rust: 0xBE4727, rustD: 0x84301D, orange: 0xE8752C, yellow: 0xFFC21A, ivory: 0xFFF1D0, black: 0x2B201D, steel: 0x8D8781, steelD: 0x5A504C, teal: 0x1F9490, red: 0xDB321B, green: 0x6FA83A, tusk: 0xFFE9BE, rock: 0xD2602F };
const CO = [C.rust, C.orange, C.yellow, C.ivory, C.teal, C.steel];
const pick = (r, a) => a[(r() * a.length) | 0], rand = (r, a, b) => a + r() * (b - a);
export const pipe = (k, pts, rad, c, o = {}, n = 7) => { for (let i = 0; i + 1 < pts.length; i++) { k.rod(pts[i], pts[i + 1], rad, c, o, n); if (i) k.sph(rad * 1.03, c, { p: pts[i], ...o }, 1); } };
// curved tusk from a towards b, bowed by `bow`; thick end at a
export const tusk = (k, a, b, bow, rad, c = C.tusk, n = 5) => { const A = V(...a), B = V(...b), W = V(...bow), q = u => A.clone().multiplyScalar(1 - u).addScaledVector(B, u).addScaledVector(W, 4 * u * (1 - u)).toArray(); for (let i = 0; i < n; i++) { const r0 = rad * (1 - i / n), r1 = rad * (1 - (i + 1) / n); k.rod(q(i / n), q((i + 1) / n), r0, c, { r2: Math.max(.004, r1) }, 8); if (i) k.sph(r0, c, { p: q(i / n) }, 1); } };
const hoop = (k, r, t, y, c) => k.tor(r, t, c, { p: [0, y, 0], r: [PI / 2, 0, 0] }, 5, 16);

// ---------- original insignia: cut-out plates in the XY plane, about 2 units wide; the menus draw the same shapes ----------
const mir = p => p.map(([x, y]) => [-x, y]).reverse(), two = p => [p, mir(p)], disc = (x, y, r, n = 14) => Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * TAU) * r, y + Math.sin(i / n * TAU) * r]);
export const INS = [
  [...two([[.1, .55], [.78, .62], [.72, .1], [.42, -.85], [.3, -.1]]), [[-.72, .72], [.72, .72], [.6, .92], [-.6, .92]]],                          // fangs
  [[[-.95, -.5], [.95, -.5], [.55, -.2], [.42, .85], [-.1, .3], [-.4, -.2]], [[-.8, -.82], [.8, -.82], [.95, -.62], [-.95, -.62]]],                // fin over water
  [[[-.2, .9], [.2, .9], [.42, .45], [-.42, .45]], [[-.5, .34], [.5, .34], [.5, .02], [-.5, .02]], [[-.42, -.1], [.42, -.1], [0, -.95]], ...two([[.56, .3], [1, .75], [.95, .1]])], // stinger
  [-.55, 0, .55].map(x => { const u = Math.abs(x) * .4; return [[x - .2, .8 - u], [x + .22, .9 - u], [x + .05, -.1], [x - .22, -.9 + u], [x - .1, 0]]; }), // claw marks
  [[[-.12, -.95], [.12, -.95], [.12, .3], [-.12, .3]], [[-.4, .3], [.4, .3], [0, 1]], [[-.7, -.25], [.7, -.25], [.7, -.02], [-.7, -.02]]],         // spike
  [...two([[.3, .1], [.62, .2], [.8, .85], [1.02, .4], [.86, -.1], [.4, -.25]]), [[-.42, .3], [.42, .3], [.3, -.8], [-.3, -.8]]],                   // ox head
  [disc(.42, .38, .42), [[.2, .72], [-.95, -.35], [.02, .28]], [[.4, .5], [-.8, -.8], [.25, .1]], [[.72, .25], [-.25, -.92], [.45, .05]]],           // comet
];
export function icon(k, i, c, bg) { if (bg !== undefined) k.cyl(1.12, 1.12, .1, 18, bg, { r: [PI / 2, 0, 0] }); for (const p of INS[i]) k.slab(p, .12, c, { p: [0, 0, .06] }); }
const RC = [0xE03A22, 0x12A5A8, 0xFFC60F, 0x7A3FD0, 0x2C62D8, 0x6F8F2E, 0xFFF1D0];

// ---------- industry ----------
export function chimney(k, r, H = 60, rad = 3, smoke) {
  const m = [0, 0, 0], n = 5, c = pick(r, [C.rust, C.steel, C.ivory]); let y = 0, x = 0, z = 0, a = rad; k.cyl(rad * 1.25, rad * 1.5, H * .08, 10, C.rustD, { p: [0, H * .04, 0] });
  for (let i = 0; i < n; i++) { const h = H / n, b = a * .9, nx = x + (r() - .5) * rad * .5, nz = z + (r() - .5) * rad * .5; k.rod([x, y, z], [nx, y + h, nz], a, i === n - 2 ? C.red : i === n - 1 ? C.ivory : c, { r2: b }, 12); k.push([nx, y + h, nz]); hoop(k, b * 1.04, rad * .11, 0, C.black); k.pop(); x = nx; z = nz; y += h; a = b; }
  k.cyl(a * 1.35, a * .95, rad * 1.1, 12, C.black, { p: [x, y + rad * .5, z] }); k.box(rad * .32, H * .86, rad * .16, C.steelD, { p: [0, H * .46, rad * 1.02], r: [-.03, 0, 0], k: 4 }); m[0] = x; m[1] = y + rad; m[2] = z; if (smoke) smoke(m, rad);
}
export function tank(k, r, R = 9, H = 12) {
  const c = pick(r, [C.ivory, C.orange, C.teal, C.rust]), n = 14; for (let i = 0; i < n; i++) { const a = (i + .5) / n * TAU, w = 2 * R * Math.tan(PI / n); k.box(w, H, .4, i % 7 === 3 ? C.yellow : c, { p: [Math.cos(a) * R, H / 2, Math.sin(a) * R], r: [0, -a + PI / 2, 0], k: i % 7 === 3 ? 3 : 2 }); }
  k.cyl(R * .3, R * 1.02, H * .22, n, C.rustD, { p: [0, H * 1.11, 0] }); hoop(k, R * 1.03, .3, H * .98, C.black); hoop(k, R * 1.03, .22, H * .5, C.black); k.cyl(.8, .8, 2.4, 8, C.steelD, { p: [0, H * 1.25, 0] });
}
export function shed(k, r, w = 24, d = 34, h = 11) {
  const c = pick(r, [C.rust, C.orange, C.teal, C.steel]); k.box(w, h, d, c, { k: 1, p: [0, h / 2, 0] }); k.box(w * .5, h * .7, .5, C.yellow, { k: 3, p: [w * (r() - .5) * .3, h * .35, d / 2 + .2] }); k.box(w * .42, h * .58, .5, C.black, { p: [w * (r() - .5) * .1, h * .3, d / 2 + .42] });
  for (let i = -1; i <= 1; i++) k.wedge(w + 1, h * .34, d / 3, 1, .1, -d / 3 * .42, i ? C.rustD : C.steelD, { p: [0, h * 1.17, i * d / 3], k: 1 }); for (let i = 0; i < 3; i++) k.box(rand(r, 3, 6), rand(r, 2, 5), .3, pick(r, CO), { k: 2, p: [(r() - .5) * w * .8, rand(r, 2, h - 2), d / 2 + .3], r: [0, 0, (r() - .5) * .3] });
}
export function refinery(k, r, smoke) {
  k.box(34, 5, 24, C.rustD, { k: 2, p: [0, 2.5, 0] }); k.box(35, .8, 25, C.yellow, { k: 3, p: [0, 5.3, 0] }); for (let i = 0; i < 3; i++) { const h = rand(r, 24, 46), x = -11 + i * 11, z = rand(r, -5, 5), R = rand(r, 2, 3.4), c = pick(r, [C.ivory, C.orange, C.steel, C.teal]); k.cyl(R, R, h, 12, c, { p: [x, 5 + h / 2, z] }); for (let j = 1; j < 5; j++) { k.push([x, 5 + h * j / 5, z]); hoop(k, R * 1.12, .26, 0, j % 2 ? C.black : C.yellow); k.pop(); } k.sph(R, c, { p: [x, 5 + h, z] }); if (i) pipe(k, [[x, 8 + h * .3, z + R], [x - 5, 8 + h * .3, z + R + 2], [x - 5, 6, z + R + 2]], .55, C.rust); }
  for (let j = 0; j < 4; j++) pipe(k, [[-16, 7 + j * 1.6, 11], [16, 7 + j * 1.6, 11], [16, 5, 11]], .42, CO[(j + (r() * 3 | 0)) % 6]); k.push([12, 5, -8]); chimney(k, r, rand(r, 34, 52), 2.4, smoke); k.pop();
}
export function derrick(k, r) {
  const H = 34; for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) k.rod([x * 5.5, 0, z * 5.5], [x * 1.3, H, z * 1.3], .45, C.steelD, { sq: 1 }); for (let i = 1; i < 6; i++) { const y = H * i / 6, w = 11 - 8.4 * i / 6; k.box(w, .5, w, i % 2 ? C.rust : C.yellow, { p: [0, y, 0], k: 4 }); } k.box(4, 1.6, 4, C.red, { p: [0, H + .6, 0] }); k.box(.8, .8, .8, C.red, { p: [0, H + 1.9, 0], e: .95, k: 5 }); k.box(9, 3.4, 6, C.orange, { p: [9, 1.7, 0], k: 2 }); k.cyl(1.5, 1.5, 7, 10, C.ivory, { p: [9, 4.6, 0], r: [0, 0, PI / 2] });
}
export function scrap(k, r, R = 9, n = 16) { k.sph(R * .8, C.rustD, { s: [1.1, .42, 1] }, 1); for (let i = 0; i < n; i++) { const a = r() * TAU, d = Math.sqrt(r()) * R, h = (1 - d / R) * R * .5, w = rand(r, 1.4, 5), t = r(); if (t < .6) k.box(w, rand(r, .5, 2.4), rand(r, 1, 4), pick(r, CO), { k: r() < .4 ? 2 : 1, p: [Math.cos(a) * d, h + .4, Math.sin(a) * d], r: [r() - .5, r() * 3, r() - .5] }); else if (t < .85) k.tor(rand(r, .9, 2), .4, C.black, { p: [Math.cos(a) * d, h + 1, Math.sin(a) * d], r: [r() * 3, r() * 3, 0] }, 5, 12); else k.rod([Math.cos(a) * d, h, Math.sin(a) * d], [Math.cos(a) * d + rand(r, -3, 3), h + rand(r, 3, 7), Math.sin(a) * d + rand(r, -3, 3)], .3, C.steel, { sq: 1 }); } }
export function crane(k, r) {
  const yaw = r() * TAU, H = 44; k.box(6, 3, 6, C.rustD, { p: [0, 1.5, 0], k: 2 }); k.box(2.6, H, 2.6, C.yellow, { p: [0, H / 2 + 2, 0], k: 4 }); k.push([0, H + 2, 0], [0, yaw, 0]); k.box(1.8, 2, 36, C.yellow, { p: [0, 1.4, -13], k: 4 }); k.box(4.4, 3.6, 5, C.red, { p: [0, 1, 7], k: 2 }); k.box(3, 3, 3, C.ivory, { p: [2.2, -.6, -1.4] }); k.box(3.1, 1.3, 2.2, C.teal, { p: [2.2, -.3, -1.9], e: .3 }); k.rod([0, 2, -28], [0, 8, 0], .18, C.black, { sq: 1 }); k.rod([0, 2, 7], [0, 8, 0], .18, C.black, { sq: 1 }); k.rod([0, 1, 0], [0, 8.4, 0], .5, C.yellow, { sq: 1 });
  const l = rand(r, 10, 20); k.rod([0, 0, -24], [0, -l, -24], .16, C.black, { sq: 1 }); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; tusk(k, [Math.cos(a) * .4, -l, -24 + Math.sin(a) * .4], [Math.cos(a) * .5, -l - 3.6, -24 + Math.sin(a) * .5], [Math.cos(a) * 1.4, .2, Math.sin(a) * 1.4], .36, C.steel, 4); } k.pop();
}
export function billboard(k, r, w = 12, h = 8, i = (r() * 7) | 0) {
  const bg = [C.ivory, C.yellow, C.black, C.ivory, C.orange, C.yellow, C.red][i]; for (const x of [-w * .32, w * .32]) k.box(.7, h + 6, .7, C.steelD, { p: [x, h / 2 - 1, -.7], k: 4 }); k.box(w + 1, h + 1, .5, C.black, { p: [0, h / 2 + 2, -.1], r: [0, 0, .03] }); k.box(w, h, .5, bg, { p: [0, h / 2 + 2, .1], r: [0, 0, .03], k: 2 }); k.push([-w * .22, h / 2 + 2.1, .4], [0, 0, .06], h * .4); icon(k, i, RC[i] === bg ? C.black : RC[i]); k.pop(); for (let j = 0; j < 3; j++) k.box(w * (.36 - j * .07), h * .11, .1, i === 2 ? C.yellow : C.black, { p: [w * .24, h * (.68 - j * .19) + 2, .42], r: [0, 0, .03] }); for (const x of [-w * .4, w * .4]) k.box(.8, .5, 1.6, C.ivory, { p: [x, h + 3, 1], e: .9 });
}

// ---------- what carries the road ----------
export function pylon(k, h) { const t = 4.2; k.box(12, 2.6, 5, C.rust, { p: [0, h - 1.3, 0], k: 2 }); for (const x of [-1, 1]) k.rod([x * 8, 0, 0], [x * 3.6, h - 2.4, 0], t * .3, C.rustD, { sq: 1, k: 4 }); for (let y = h * .25; y < h - 8; y += h * .25) { const w = 16 - 8.8 * y / h; k.box(w, 1.2, 1.6, C.yellow, { p: [0, y, 0], k: 3 }); } }
export function suspTower(k, H, W, y0) { // y0: how far the legs reach down below the road
  const hx = W / 2; for (const s of [-1, 1]) { k.rod([s * (hx + 5), -y0, 0], [s * hx, H * .5, 0], 1.5, C.rust, { sq: 1, k: 4 }); k.rod([s * hx, H * .5, 0], [s * (hx - 2), H, 0], 1.4, C.rust, { sq: 1, k: 4 }); k.box(4, 3, 4, C.yellow, { p: [s * (hx - 2), H, 0], k: 3 }); tusk(k, [s * (hx - 2), H + 1, 0], [s * (hx + 1), H + 11, 0], [s * 3.4, 0, 0], 1.3); k.box(3.6, 2.4, 3.6, C.steelD, { p: [s * hx, H * .5, 0], k: 2 }); }
  k.box(W - 4, 2.6, 2.2, C.rustD, { p: [0, H - .6, 0], k: 4 }); k.box(W - 1, 2.2, 1.8, C.steelD, { p: [0, H * .62, 0], k: 4 });
}

// ---------- industrial gates over the road; everything stays outside |x| 13.4 or above y 11 ----------
export function gate(k, r, t, hw) {
  const x0 = hw + 2.4, H = 15 + r() * 3; for (const s of [-1, 1]) { k.box(1.9, H + 3, 2.4, t % 2 ? C.rust : C.steelD, { p: [s * x0, H / 2 - 1.5, 0], r: [0, 0, s * (r() - .4) * .08], k: 2 }); k.box(2.5, 2.4, 3, C.yellow, { p: [s * x0, 1.2, 0], k: 3 }); }
  if (t === 0) { k.box(x0 * 2 + 5, 3, 2, C.ivory, { p: [0, H, 0], r: [0, 0, .03], k: 6 }); for (const s of [-1, 1]) tusk(k, [s * x0, H + 1, 0], [s * (x0 - 7), H + 7.5, 0], [s * 3.4, .5, 0], 1.1); k.push([0, H + 3.6, .2], [0, 0, 0], 2.4); icon(k, 6, C.red, C.black); k.pop(); }
  else if (t === 1) { k.box(x0 * 2 + 4, 2.2, 2, C.rustD, { p: [0, H, 0], k: 2 }); for (let i = 0; i < 9; i++) { const x = (i / 8 - .5) * (x0 * 2 - 4); k.cyl(.75, 0, 3 - Math.abs(i - 4) * .22, 6, C.tusk, { p: [x, H - 2.4, 0] }); } k.box(x0 * 2 + 2, .9, 2.3, C.yellow, { p: [0, H + 1.6, 0], k: 3 }); }
  else if (t === 2) { for (const s of [-1, 1]) { k.rod([s * x0, H - 1, 0], [s * 6, H + 5, 0], .8, C.yellow, { sq: 1 }); k.tor(2.6, .5, C.black, { p: [s * x0, H + 2.4, 0] }, 5, 14); k.cyl(2.3, 2.3, .4, 12, C.red, { p: [s * x0, H + 2.4, 0], r: [PI / 2, 0, 0] }); } k.box(12.6, 2.8, 1.6, C.yellow, { p: [0, H + 5, 0], k: 3 }); for (let i = -2; i <= 2; i++) k.box(1.1, 1.1, 1, C.ivory, { p: [i * 2.4, H + 3.2, .2], e: .92 }); }
  else { k.box(x0 * 2 + 4, 1.4, 3, C.steelD, { p: [0, H - 1, 0], k: 4 }); pipe(k, [[-x0, H, 0], [-x0 * .5, H + 3, .4], [x0 * .4, H + 1.6, -.4], [x0, H + 3.4, 0]], .8, C.orange); for (const s of [-1, 1]) { k.push([s * 7, H - 3.4, .3], [0, 0, s * .06]); k.box(5, 3.2, .4, s > 0 ? C.red : C.teal, { k: 2 }); k.push([0, 0, .24], [0, 0, 0], 1.2); icon(k, s > 0 ? 0 : 3, C.ivory); k.pop(); k.pop(); } }
}
export function startGate(k, hw) {
  const x0 = hw + 3.4; for (const s of [-1, 1]) { k.box(4.4, 25, 4.4, C.rust, { p: [s * x0, 9.5, 0], k: 2 }); k.box(5, 3.4, 5, C.yellow, { p: [s * x0, 1.6, 0], k: 3 }); k.box(5.2, 1.6, 5.2, C.black, { p: [s * x0, 22, 0] }); tusk(k, [s * (x0 + 1), 21, 0], [s * (x0 - 5.5), 33, 0], [s * 6, 1, 0], 2); pipe(k, [[s * (x0 + 2.8), 4, 0], [s * (x0 + 3.4), 14, .6], [s * (x0 + 2.6), 24, 0], [s * (x0 + 3.6), 27, 0]], .7, C.steel); }
  k.box(x0 * 2 + 3, 5.6, 2.6, C.ivory, { p: [0, 17.6, 0], k: 6 }); k.box(x0 * 2 - 3, 1, 3, C.black, { p: [0, 14.4, 0] }); k.box(x0 * 2 - 3, 1, 3, C.black, { p: [0, 20.8, 0] }); k.push([0, 18.4, 1.6], [0, 0, .05], 5.4); icon(k, 6, C.red, C.yellow); k.pop(); k.push([0, 18.4, -1.6], [0, PI, 0], 5.4); icon(k, 6, C.red, C.yellow); k.pop();
}
// bleachers, open towards +x; returns where the crowd stands
export function stand(k, r, len, tiers = 5) {
  const out = []; for (let i = 0; i < tiers; i++) { k.box(2.6, 1.5 + i * 1.5, len, i % 2 ? C.rust : C.rustD, { p: [-i * 2.6 - 1.3, (1.5 + i * 1.5) / 2, 0], k: 1 }); k.box(.3, .4, len, C.yellow, { p: [-i * 2.6, 1.5 + i * 1.5, 0], k: 3 }); for (let z = -len / 2 + 1; z < len / 2 - .6; z += 2) if (r() < .84) out.push([-i * 2.6 - 1.4 + (r() - .5) * .5, 1.5 + i * 1.5, z + (r() - .5) * .5, r()]); }
  const b = tiers * 2.6, h = tiers * 1.5 + 8; for (const z of [-len / 2 + 1, 0, len / 2 - 1]) { k.box(.9, h, .9, C.steelD, { p: [-b - .4, h / 2, z] }); k.rod([-b - .4, h, z], [-1, h + 1.6, z], .35, C.steelD, { sq: 1 }); } k.box(b + 2, .5, len + 3, C.orange, { p: [-b / 2, h + 1.2, 0], r: [0, 0, .12], k: 1 }); return out;
}
// ---------- tunnel collars and the ring of teeth at its mouth; built around the axis of the pipe, along z ----------
export function collar(k, R, teeth) { k.tor(R + .9, .75, teeth ? C.yellow : C.rustD, {}, 6, 28); if (teeth) { k.tor(R + 2, .8, C.black, {}, 6, 28); for (let i = 0; i < 18; i++) { const a = (i + .5) / 18 * TAU; k.push([Math.cos(a) * (R + 2.2), Math.sin(a) * (R + 2.2), 0], [0, 0, a - PI / 2]); k.cyl(0, .95, 4.4, 7, C.tusk, { p: [0, 2, teeth * 1], r: [teeth * .5, 0, 0] }); k.pop(); } } else for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; k.box(.7, .5, 1.9, C.steel, { p: [Math.cos(a) * (R + 1.55), Math.sin(a) * (R + 1.55), 0], r: [0, 0, a + PI / 2] }); } }

// ---------- traps ----------
export function sawBlade(k, R) { // faces along z, centre at 0
  const T = 22; k.cyl(R * .86, R * .86, .34, 30, 0xD9D4CC, { r: [PI / 2, 0, 0], e: .4 }); for (let i = 0; i < T; i++) { const a = i / T * TAU; k.push([0, 0, 0], [0, 0, a]); k.slab([[R * .82, -.52], [R * 1.02, .52], [R * .8, .3]], .3, 0xFFF8EA, { e: .4 }); k.pop(); }
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; for (const z of [-.19, .19]) k.box(R * .5, R * .15, .05, i % 2 ? C.rust : C.black, { p: [Math.cos(a) * R * .58, Math.sin(a) * R * .58, z], r: [0, 0, a + .5] }); } k.tor(R * .84, .12, C.black, {}, 4, 30); for (const z of [-1, 1]) { k.cyl(1.7, 1.9, .5, 14, C.black, { p: [0, 0, z * .3], r: [PI / 2, 0, 0] }); k.tor(1.62, .16, C.yellow, { p: [0, 0, z * .56] }, 5, 18); }
}
export const core = k => { for (const z of [-1, 1]) { k.cyl(1.1, 1.3, .3, 14, 0xFFFFFF, { p: [0, 0, z * .62], r: [PI / 2, 0, 0], e: .96 }); k.cyl(.45, .5, .2, 10, 0xFFFFFF, { p: [0, 0, z * .82], r: [PI / 2, 0, 0], e: .99 }); } };
export function pressFrame(k, side, hw, W) { // column outside the road, an arm that reaches in over it
  const x = side * (hw + 3.4), cx = side * 5.9; k.box(5, 22, 7, C.rust, { p: [x, 9, 0], k: 2 }); k.box(5.6, 3.4, 7.6, C.yellow, { p: [x, 1.6, 0], k: 3 }); k.box(Math.abs(x - cx) + 10, 3.6, 6, C.rustD, { p: [(x + cx) / 2 - side * 1.6, 20, 0], k: 2 }); k.box(9, 2, 6.8, C.yellow, { p: [cx, 18, 0], k: 3 }); k.rod([x, 8, 0], [cx + side * 2, 19, 0], .7, C.steelD, { sq: 1 }); for (const z of [-1, 1]) pipe(k, [[x + side * 1.5, 4, z * 4], [x + side * 1.5, 23, z * 3.6], [cx, 23.4, z * 2], [cx, 21, z * 2]], .4, z > 0 ? C.red : C.teal); k.cyl(1.6, 1.6, 4, 12, C.steelD, { p: [cx, 22.4, 0] }); k.box(1.4, 1.4, 1.4, C.red, { p: [x, 21.2, 0], e: .95, k: 5 });
}
export function pressHead(k, hw) { // bottom of the spikes at y 0
  k.box(hw * 2, 3.2, 6.4, C.steel, { p: [0, 2.9, 0], k: 2 }); k.box(hw * 2 + .5, 1.1, 6.9, C.yellow, { p: [0, 1.6, 0], k: 3, e: .3 }); k.box(hw * 2 - 1.6, 1, 5, C.rustD, { p: [0, 4.9, 0] }); for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) k.cyl(.62, 0, 1.15, 6, C.tusk, { p: [(i / 5 - .5) * (hw * 2 - 1.5), .57, (j / 3 - .5) * 5] }); for (const x of [-hw + .9, hw - .9]) k.box(.9, 3, 7, C.black, { p: [x, 3, 0] }); k.cyl(1.8, 1.8, .5, 14, C.black, { p: [0, 3.1, 3.3], r: [PI / 2, 0, 0] }); k.cyl(1.8, 1.8, .5, 14, C.black, { p: [0, 3.1, -3.3], r: [PI / 2, 0, 0] });
}
export function flamer(k, side, hw) { const x = side * (hw + 1.7); k.cyl(1.9, 1.9, 6.6, 12, C.red, { p: [side * (hw + 5), 3.2, 0] }); k.sph(1.9, C.red, { p: [side * (hw + 5), 6.5, 0] }); for (const y of [1.4, 5]) { k.push([side * (hw + 5), y, 0]); hoop(k, 1.95, .2, 0, C.black); k.pop(); } k.box(2.6, 3.2, 5, C.steelD, { p: [x + side * .6, 1.4, 0], k: 2 }); k.box(3.2, .8, 5.6, C.yellow, { p: [x + side * .5, 3.2, 0], k: 3 }); for (const z of [-1.5, 1.5]) { k.cyl(.5, .95, 1.9, 10, C.black, { p: [x - side * .9, 1.7, z], r: [0, 0, side * PI / 2] }); k.cyl(.55, .55, .1, 10, 0xFFB24A, { p: [x - side * 1.8, 1.7, z], r: [0, 0, PI / 2], e: .95 }); } pipe(k, [[side * (hw + 5), 7.6, 0], [side * (hw + 3), 7.2, 0], [side * (hw + 2.4), 3.2, 0]], .4, C.orange); }
export function hammerFrame(k, hw, P) { const x = hw + 3; for (const s of [-1, 1]) { k.rod([s * (x + 2.5), -2, 0], [s * x, P + 1, 0], 1, C.rust, { sq: 1, k: 4 }); k.box(3.4, 3, 3.4, C.yellow, { p: [s * (x + 2), 1, 0], k: 3 }); k.box(1, 1, 1, C.red, { p: [s * x, P + 3.4, 0], e: .95, k: 5 }); } k.box(x * 2 + 4, 2.6, 3, C.rustD, { p: [0, P + 1.6, 0], k: 2 }); k.cyl(1.5, 1.5, 4.4, 12, C.black, { p: [0, P, 0], r: [PI / 2, 0, 0] }); }
export function hammer(k, len) { // hangs from 0 downwards
  k.box(.8, len - 1, .8, C.steelD, { p: [0, -len / 2, 0] }); k.push([0, -len, 0]); k.cyl(2.2, 2.2, 5.6, 14, C.steel, { r: [0, 0, PI / 2] }); for (const s of [-1, 1]) { k.cyl(2.5, 2.5, .9, 14, C.yellow, { p: [s * 2.6, 0, 0], r: [0, 0, PI / 2] }); k.cyl(2.55, 2.55, .25, 14, C.black, { p: [s * 2.05, 0, 0], r: [0, 0, PI / 2] }); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; k.cyl(0, .5, 1.1, 6, C.tusk, { p: [s * 3.5, Math.cos(a) * 1.4, Math.sin(a) * 1.4], r: [0, 0, -s * PI / 2] }); } } k.box(1.6, 5, 1.6, C.rust, { k: 3 }); k.pop();
}
export function mine(k) { k.sph(.92, C.black, {}, 2); for (const [x, y, z] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, -1], [.6, .6, .55], [-.6, .6, .55], [.6, -.6, .55], [-.6, -.6, .55], [.6, .6, -.55], [-.6, .6, -.55]]) { const l = Math.hypot(x, y, z); k.rod([x / l * .8, y / l * .8, z / l * .8], [x / l * 1.5, y / l * 1.5, z / l * 1.5], .2, C.tusk, { r2: .01 }, 5); } k.tor(.96, .1, C.yellow, { r: [PI / 2, 0, 0] }, 4, 16); }
export const mineEye = k => { for (const z of [-1, 1]) k.cyl(.42, .46, .2, 10, 0xFFFFFF, { p: [0, 0, z * .86], r: [PI / 2, 0, 0], e: .97 }); };
export function fanFrame(k) { k.tor(4.4, .55, C.yellow, { p: [0, 5, 0], r: [0, PI / 2, 0] }, 6, 20); k.box(1.6, 3, 7, C.rustD, { p: [0, -.4, 0], k: 2 }); for (const z of [-3, 3]) k.rod([0, 0, z], [0, 5, z * 1.45], .4, C.steelD, { sq: 1 }); for (let i = 0; i < 3; i++) k.box(.2, 8.6, .2, C.black, { p: [.7, 5, 0], r: [i * PI / 3, 0, 0] }); }
export function fanBlades(k) { for (let i = 0; i < 4; i++) k.box(.25, 3.9, 1.5, i % 2 ? C.ivory : C.red, { p: [0, Math.cos(i * PI / 2) * 2, Math.sin(i * PI / 2) * 2], r: [i * PI / 2, .5, 0] }); k.sph(.8, C.black, {}, 1); }
// one cheering spectator, about a hundred triangles; the shirt takes the instance colour
export function goon(k, plain) { if (plain) { k.wedge(.95, .95, .62, .8, .9, 0, 0xFFFFFF, { p: [0, .5, 0] }); k.sph(.46, 0x7CC943, { p: [0, 1.28, .04], s: [1, .95, 1] }, 0); k.box(.54, .11, .08, C.black, { p: [0, 1.4, .41] }); for (const s of [-1, 1]) k.rod([s * .42, .8, 0], [s * .76, 1.84, .1], .12, 0x7CC943, { r2: .2 }, 3); return; } k.wedge(.95, .95, .62, .8, .9, 0, 0xFFFFFF, { p: [0, .5, 0] }); k.sph(.46, 0x7CC943, { p: [0, 1.28, .04], s: [1, .95, 1] }, 0); k.wedge(.62, .3, .5, 1, 1, 0, 0x6BB437, { p: [0, 1.08, .12] }); for (const s of [-1, 1]) { k.cyl(0, .08, .28, 3, C.tusk, { p: [s * .17, 1.27, .42] }); k.box(.17, .1, .06, C.black, { p: [s * .17, 1.4, .41] }); k.rod([s * .42, .8, 0], [s * .76, 1.84, .1], .12, 0x7CC943, { r2: .2 }, 3); } }
