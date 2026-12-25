import * as THREE from 'three';
import { G, V, CRAFT, GUNS, R, rng, clamp, damp, lerp, smooth, rnd, save, loadSave, writeSave, bkey } from './core.js';
import { L, mod, frame, mkFrame, frameQuat, halfW, curl } from './track.js';
import { U, bakeSky } from './toon.js';
import { scene, buildWorld, preload, updateWorld, skyLite, yardM, dyn } from './world.js';
import { CraftView, craftGeo, JETS, MUZ } from './craft.js';
import { initFx, beginFx, endFx, clearFx, warmFx, cutTrails, FX, part, beam, glow, ribbon, drawRibbons, speedLines } from './fx.js';
import { paintNext } from './letters.js';
import { unlock, prepare, setMute, suspend, sfx, rev, engines, ambience, music, musicTick, quiet, audioReady, audioBufs } from './audio.js';
import { initInput, applyInput, pollPad, releaseAll, onAct, I } from './input.js';
import * as game from './game.js';
import { UI, initUI, texts, fsIcon, card, show, msg, big, word as pop, hud, hurtFx, resetHud, result, layout, ended, warned } from './ui.js';
import { t, word, ord } from './lang.js';

const boot = document.getElementById('boot'), bar = u => { boot.querySelector('u').style.width = u * 100 + '%'; return new Promise(r => { let d = false; const f = () => { if (!d) { d = true; r(); } }; requestAnimationFrame(() => setTimeout(f, 0)); setTimeout(f, 90); }); };
const cv = document.getElementById('gl'), test = /test/.test(location.hash), coarse = matchMedia('(pointer: coarse)').matches; let rn, cam, views, pr = 1, W = 1, H = 1;
const ST = 1 / 120, fr = mkFrame(), fb = mkFrame(), q = new THREE.Quaternion(), q0 = new THREE.Quaternion(), m4 = new THREE.Matrix4(), one = V(1, 1, 1), a = V(), b1 = V(), c1 = V(), d1 = V(), up = V(0, 1, 0), vel = V(), still = V();
let acc = 0, camX = 0, camH = 0, fov = 60, cnt = 0, endT = 0, gt = 0, fovKick = 0, wasBoost = false, cheerT = 0, shotCam = null; const gar = { gun: 0, cheer: 0, roar: 0, b: null, az: 0 };

async function start() {
  loadSave(); G.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches; document.documentElement.lang = save.lang; await bar(.06);
  try { rn = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); } catch (e) { boot.innerHTML = '<b>RUST COMETS</b><p></p>'; boot.lastChild.textContent = t('noGl'); return; }
  rn.setClearColor(0x18b7b2); cam = new THREE.PerspectiveCamera(60, 1, .2, 2600); pr = Math.min(devicePixelRatio || 1, coarse ? 1.1 : 2);
  rn.debug.checkShaderErrors = test; const jobs = buildWorld(); initFx(scene); preload(rn, cam); await bar(.12); for (let i = 0; i < jobs.length; i++) { jobs[i](); if (i < 2) await bar(.25 + i * .25); } views = []; for (let i = 0; i < 6; i++) { const v = new CraftView(i, scene), J = JETS[i]; v.rec = [0, 0]; v.roar = v.kick = 0; v.ends = [J.reduce((m, j) => (j[0] < m[0] ? j : m)), J.reduce((m, j) => (j[0] > m[0] ? j : m))]; views.push(v); if (i % 3 === 2) await bar(.6 + i * .04); }
  document.fonts && await Promise.race([Promise.all(['400 20px KWTitle', '700 20px KWBody', '800 20px KWBody'].map(f => document.fonts.load(f, 'AĞİŞÖÜÇ1'))), new Promise(r => setTimeout(r, 1500))]).catch(() => {});
  initUI(); initInput(); bind(); resize(); addEventListener('resize', resize); document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); suspend(true); } else if (!G.paused || UI.screen === 'result') suspend(false); });
  for (const e of ['pointerdown', 'keydown']) addEventListener(e, wake, { capture: true }); game.ctrl.read = applyInput; garage(); await bar(.85); for (let i = 0; i < 200 && !rn.info.programs.every(p => p.isReady()); i++) await new Promise(r => setTimeout(r, 20)); await bar(.94);
  try { bakeSky(rn); skyLite(true); warm(); skyLite(lite); frameOnce(.016); } catch (e) { console.error(e); } cv.addEventListener('webglcontextrestored', () => setTimeout(() => bakeSky(rn), 0)); await bar(1); boot.style.opacity = 0; setTimeout(() => { boot.remove(); prepare(); }, 420);
  let lt = performance.now(); if (test) hook(); else rn.setAnimationLoop(now => { const dt = Math.min(.05, Math.max(0, (now - lt) / 1000)); perf(now - lt); lt = now; frameOnce(dt); });
}
// Draw everything once in a tiny corner, so no shader has to be built in the middle of a race.
function warm() { frameOnce(.016); const s = []; scene.traverse(o => { s.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; }); warmFx(); rn.setViewport(0, 0, 16, 16); rn.render(scene, cam); rn.getContext().finish(); rn.setViewport(0, 0, W, H); for (const [o, v, f] of s) { o.visible = v; o.frustumCulled = f; } }
// The first press switches the sound on. The pause screen stays silent until the race goes on.
const wake = () => unlock(UI.screen === 'paused');
function bind() {
  const ui = f => (...x) => { sfx('ui', .5); f(...x); }, pick = i => { if (G.mode !== 'garage') return; save.bike = (i + 6) % 6; writeSave(); card(); gar.cheer = 1.2; gar.gun = 0; gar.b = null; clearFx(); sfx('sel', .6); rev(save.bike); }, cyc = d => pick(save.bike + d);
  UI.on = { race: ui(race), prev: () => cyc(-1), next: () => cyc(1), pick, pause: ui(pause), resume: ui(resume), restart: ui(race), garage: ui(garage), diff: ui(d => { save.diff = d; writeSave(); card(); }), lang: ui(() => { save.lang = save.lang === 'tr' ? 'en' : 'tr'; writeSave(); texts(); }), full: () => { const d = document; if (d.fullscreenElement) d.exitFullscreen(); else if (d.documentElement.requestFullscreen) d.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {}); }, mute: () => { save.mute = !save.mute; setMute(save.mute); writeSave(); texts(); }, test: tryOut };
  onAct('prev', UI.on.prev); onAct('next', UI.on.next); onAct('pick', pick); onAct('test', tryOut); onAct('mute', UI.on.mute); onAct('pause', () => { if (UI.screen === 'paused') resume(); else pause(); });
  const enter = () => { if (UI.screen === 'garage' || UI.screen === 'result') race(); else if (UI.screen === 'paused') resume(); else if (G.phase === 'done' && endT > .6) finish(); }; onAct('enter', enter); onAct('restart', () => { if (G.mode === 'race') race(); }); onAct('garage', () => { if (UI.screen === 'paused' || UI.screen === 'result') garage(); });
  onAct('full', UI.on.full); document.addEventListener('fullscreenchange', fsIcon);
  // gamepad: on the pause and result screens the arrows move a marker over the buttons and A presses the marked one
  const menu = () => (UI.screen === 'paused' || UI.screen === 'result' ? [...document.querySelectorAll(`#${UI.screen} button`)].filter(e => e.offsetParent) : []), marked = L => L.findIndex(e => e.classList.contains('sel'));
  onAct('pad', wake); onAct('gpA', () => { const L = menu(), i = marked(L); if (i < 0) enter(); else L[i].click(); });
  onAct('nav', d => { const L = menu(), i = marked(L); if (!L.length) return; if (i >= 0) L[i].classList.remove('sel'); L[clamp(Math.max(0, i) + d, 0, L.length - 1)].classList.add('sel'); });
}
function resize(same) { W = innerWidth; H = innerHeight; rn.setPixelRatio(pr); rn.setSize(W, H, false); cam.aspect = W / H; const h = H * pr; U.uRes.value.set(W * pr, h); U.uPx.value = clamp(Math.max(h, W * pr * .6) / 900, .62, 2.4); U.uDot.value = clamp(h / 190, 3.4, 9); if (same !== 1) layout(); cam.updateProjectionMatrix(); }
// Lower the picture sharpness first when frames take too long, raise it again when there is room.
const fl = []; let skip = 30, good = 0, lite = coarse, fail = 9, was = null, floor = 0; function sharp(v) { pr = v; G.low = pr < .9; good = 0; skip = 12; resize(1); }
// the garage and the race cost different amounts, so each keeps a sharpness of its own
const keep = {}; let place = ''; function settle(m) { if (m === place) return; if (place) keep[place] = pr; place = m; fail = 9; was = null; good = fl.length = 0; skip = 20; const v = keep[m] || Math.min(devicePixelRatio || 1, coarse ? (keep.garage ? Math.max(.62, keep.garage * (floor ? 1 : .88)) : 1) : 2); if (Math.abs(v - pr) > .01) sharp(v); }
function perf(ms) { if (ms > 250 || skip-- > 0) return; fl.push(ms); if (fl.length < 45) return; fl.sort((x, y) => x - y); let m = 0; for (let i = 0; i < 40; i++) m += fl[i] / 40; fl.length = 0; const max = Math.min(devicePixelRatio || 1, coarse ? 1.5 : 2); // the five worst frames are hiccups, not the pace
  if (m < floor * .8) floor = 0; const lim = Math.max(18.8, floor * 1.12); if (m > lim && !lite) { skyLite(lite = true); skip = 12; } else if (m > lim) {
    if (was && was.n > 1 && m > was.m * .93) { floor = m; const v = was.pr; was = null; fail = 9; sharp(v); return; } // two steps down and no gain: the screen itself is slower (battery saver, 50 Hz), so give the sharpness back
    if (pr > .62) { if (!was || m < was.m * .93) was = { pr, m, n: 0 }; was.n++; fail = pr; sharp(Math.max(.62, pr * (m > 30 ? .8 : .9))); }
  } else { was = null; if (m < Math.max(17.6, floor * 1.05) && ++good > 6 && pr < max && pr * 1.06 < fail) sharp(Math.min(max, pr * 1.06)); } }

function garage() { settle('garage'); G.mode = 'garage'; G.phase = ''; G.paused = false; suspend(false); quiet(); music(1); clearFx(); releaseAll(); show('garage'); card(); gt = 0; G.time = 0; gar.gun = gar.cheer = gar.roar = 0; gar.b = null; big(''); game.SHOTS.length = 0; G.ev.length = 0; }
function race() {
  settle('race'); G.mode = 'race'; G.paused = false; suspend(false); clearFx(); releaseAll(); for (const v of views) { v.M.u.uHit.value = v.M.u.uShield.value = v.M.u.uGhost.value = 0; v.rec[0] = v.rec[1] = v.roar = v.kick = 0; } game.setup(save.bike, save.diff); G.phase = 'count'; G.auto = false; cnt = acc = endT = camH = 0; camX = G.player.x; cheerT = 1.5; G.cheer = .3; for (const b of G.bikes) b.wrapped = 0;
  show('race'); resetHud(); music(0); U.uFlash.value = 0; G.shake = 0; G.newBest = false; hitT = 0; warnK = ''; warnT = 0;
}
function pause() { if (UI.screen !== 'race' || G.paused || G.phase === 'done') return; G.paused = true; releaseAll(); show('paused'); suspend(true); }
function resume() { if (!G.paused || UI.screen !== 'paused') return; G.paused = false; show('race'); suspend(false); }
function finish() { // the others really finish their race, just faster than we can see
  let n = 0; while (G.finN < 6 && n++ < 120 * 45) game.step(ST); G.ev.length = 0; for (const b of G.bikes) if (!b.fin) b.fin = G.time + (G.laps * L - b.d) / 120; game.rank();
  const P = G.player, k = bkey(save.bike, save.diff), o = save.best[k]; G.newBest = !!o && (P.fin < o.t || P.rank < o.r); save.best[k] = o ? { r: Math.min(o.r, P.rank), t: Math.min(o.t, P.fin) } : { r: P.rank, t: P.fin }; save.seen = 1; writeSave(); quiet(); music(1); result(G.order.slice().sort((x, y) => x.fin - y.fin));
}

// ---------- what the race tells us ----------
const at = (b, h = .9) => { frame(b.d, b.x, b.h + h, fb); return a.copy(fb.p); }, vOf = b => vel.copy(frame(b.d, b.x, b.h, fb).t).multiplyScalar(b.v), away = s => { const g = mod(s - G.player.s); return g > L / 2 ? g - L : g; };
const near = b => { const P = G.player; if (b === P) return [1, 0]; const d = b.d - P.d, x = game.dxw(P.s, b.x - P.x); return [clamp(1 / (1 + (Math.hypot(d, x) / 24) ** 1.6)), clamp(x / 9, -.8, .8)]; }, spot = (s, x = 0, r = 46) => { const d = away(s), e = game.dxw(G.player.s, x - G.player.x); return [clamp(1 / (1 + (Math.hypot(d, e) / r) ** 1.8)), clamp(e / 10, -.85, .85), d]; };
const snd = (n, b, v = 1, r = 1) => { const [k, p] = near(b); if (k * v > .03) sfx(n, k * v, p, r); }, trap = (n, c, v = 1, r) => { const [k, p] = spot(c.s, c.x === undefined ? c.cx || (c.side || 0) * 9 : c.x, r); if (k * v > .03) sfx(n, k * v, p); return k; }, shake = v => { if (!G.reduced) G.shake = Math.min(1, G.shake + v); }, buzz = n => { try { I.touch && navigator.vibrate && navigator.vibrate(n); } catch (e) { /* blocked */ } };
let hitT = 0; const mzX = (i, side) => (i === 3 ? MUZ[3][0] : side * MUZ[i][0]), roar = (b, n = 1) => { views[b.type].roar = n; };
function muzzle(v, i, side, g, base, r, casing) { // star, smoke and a brass casing at the right barrel
  const m = MUZ[i], x = mzX(i, side); v.point(x, m[1], m[2] - .1, a); const z = clamp(g.dmg * (g.pellets ? 2 : 1) / 12, .5, 1.5); FX.star(a, base, g.col, .5 + z * .5); if (casing) { if (g.blast || g.pellets) FX.puff(a, base, 0xD9C4AE, 2, .42, 4); FX.shell(v.point(x * .8, m[1] + .16, m[2] + 1.1, b1), base, r); } v.rec[side < 0 ? 0 : 1] = 1; if (!side) v.rec[0] = 1; return z;
}
const jamAt = (c, col, n) => { frame(c.s, c.k === 'saw' ? c.x : c.cx, game.coreH(c), fb); FX.sparks(fb.p, still, col, n, 24); return a.copy(fb.p); };
const H1 = {
  shot({ b, side, quiet: hush }) { const g = GUNS[b.def.gun], v = views[b.type], dd = b.d - G.player.d; if (dd < 260 && dd > -40) { vOf(b); frame(b.s, b.x, 0, fr); const z = muzzle(v, b.type, side, g, vel, d1.copy(fr.r).multiplyScalar(side || 1), b.me); if (b.me) shake(z * .055); } if (hush) return; if (b.me) { sfx('g_' + b.def.gun, .66, side * .3); if (Math.random() < .3) sfx('shell', .2, side * .5); } else { const [k, p] = near(b); if (k > .28) sfx('g_' + b.def.gun, k * .32, p); else if (k > .07 && Math.random() < .4) sfx('far', k * .8, p); } },
  spark({ d, x, h, c, big: bg, b, by }) { frame(d, x, h, fb); vel.copy(fb.t).multiplyScalar(b ? b.v : 0); FX.sparks(fb.p, vel, c, bg ? 9 : 5); if (bg) FX.star(fb.p, vel, c, .95); if (b) { views[b.type].M.u.uShield.value = .8; if (b.me) sfx('hit', .5); else if (by && by.me) { sfx('ping', .42, clamp(game.dxw(G.player.s, b.x - G.player.x) / 9, -.6, .6)); if (G.t > hitT && Math.random() < (bg ? .6 : .25)) { hitT = G.t + .9; pop(word('hit'), fb.p, cam, '#ffc21a', .8); } } else snd('hit', b, .5); } else { const [k, p] = spot(mod(d), x); if (k > .1) sfx('ping', k * .6, p); } },
  burst({ d, x, h }) { frame(d, x, h, fb); vel.copy(fb.t).multiplyScalar(90); FX.star(fb.p, vel, 0xffb02e, 2.2); FX.puff(fb.p, vel, 0x5a3a36, 3, .9, 7); const [k, p] = spot(mod(d), x); sfx('pop', k, p); },
  hurt({ b, dmg, kind }) { views[b.type].M.u.uHit.value = clamp(dmg / 22, .25, .85); if (!b.me) return; sfx('hurt', clamp(.3 + dmg / 40)); hurtFx(dmg); shake(clamp(dmg / 55, .06, .55)); if (kind !== 'gun') { buzz(35); roar(b, .5); if (dmg > 12) sfx('grunt', .5); } },
  reload({ b }) { if (b.me) sfx('reload', .55); }, loaded({ b }) { if (b.me) sfx('loaded', .55); },
  pad({ b }) { snd('pad', b, .8); views[b.type].M.u.uShield.value = 1; if (b.me) fovKick = 7; at(b, .3); vOf(b); FX.ring(a, vel, 0x3df5ff, 3.6); }, hot({ b }) { if (b.me) { sfx('hot', .9); msg(t('hot'), 'bad', 1.2); } at(b); vOf(b); FX.puff(a, vel, 0x3b2c2a, 6, .8); },
  rail({ b, sg, hit }) { frame(b.d, b.x + sg * .9, .8, fb); FX.sparks(fb.p, vOf(b), 0xffc23a, 9, 16); snd('scrape', b, .55); if (b.me) shake(clamp(hit / 160, .06, .2)); }, bump({ a: x, b: y, rel }) { frame((x.d + y.d) / 2, (x.x + y.x) / 2, 1, fb); a.copy(fb.p); FX.sparks(a, vOf(x), 0xffc21a, 7); snd('bump', x, clamp(rel / 18, .25, .8)); if (x.me || y.me) { shake(.12); if (rel > 9) { pop(word('bump'), a, cam, '#ff7a2c', .9); buzz(20); } } },
  jump({ b }) { snd('jump', b, .7); if (b.me) { roar(b, 1.1); sfx('hey', .4); cheerT = 1.2; } }, land({ b, hard, t: ti }) { if (ti < .2) return; at(b, .2); vOf(b); FX.dust(a, vel, 4, .8); snd('land', b, clamp(hard / 45, .3, 1)); views[b.type].kick = clamp(hard * .16, 1, 7); if (b.me) { shake(clamp(hard / 110, .1, .4)); if (hard > 24) pop(word('land'), a, cam, '#fff1d0', .9); } },
  // traps
  stomp({ c }) { const k = trap('stomp', c, 1, 60), d = away(c.s); if (d < 240 && d > -30) { for (const e of [-3.5, 0, 3.5]) { frame(c.s - 2.4, c.cx + e, .3, fb); FX.dust(fb.p, still, 2, .9); } if (d > -12) shake(k * .22); } }, blow({ c }) { trap('blow', c, .95, 60); }, swing({ c }) { trap('swing', c, .8, 34); }, unjam({ c }) { trap('unjam', c, .8); },
  jam({ c, b }) { jamAt(c, 0xffc21a, 18); FX.boom(a, still, .8); trap('jam', c, 1.1, 80); if (b.me) { msg(t('jam'), 'good', 1.2); pop(word('jam'), a, cam, '#ffc21a', 1.3); roar(b, .7); } }, mine({ c }) { frame(c.s, c.x, c.h, fb); a.copy(fb.p); FX.boom(a, still, 1.25); FX.scrap(a, still, 0x2b201d, 6); const k = trap('mine', c, 1, 60), d = away(c.s); if (d < 120 && d > -20) { pop(word('mine'), a, cam, '#ff7a2c', 1.2); shake(k * .4); U.uFlash.value = 1; } },
  gust({ b }) { if (b.me) sfx('swing', .7, 0, 1.3); }, slam({ b }) { crash(b, 'slam', 'hurt', '#ff4a34'); }, shred({ b }) { at(b, 1); vOf(b); FX.sparks(a, vel, 0xffe14a, 22, 26); crash(b, 'shred', 'shred', '#ffc21a'); }, scorch({ b }) { crash(b, 'scorch', 'scorch', '#ff7a2c'); }, bonk({ b }) { crash(b, 'bonk', 'bonk', '#fff1d0'); }, swirl({ b }) { crash(b, 'swirl', 'swirl', '#ff7a2c'); },
  // race
  wreck({ b, by }) { at(b, .8); vOf(b); FX.boom(a, vel, 1.2); FX.scrap(a, vel, b.def.col, 12); snd('wreck', b, 1); if (b.me) { msg(t('wreck'), 'bad', 1.3); shake(.9); U.uFlash.value = 1.4; buzz(90); pop(word('wreck'), a, cam, '#ff4a34', 1.5); } else if (by && by.me) { msg(t('ko', t(b.def.id)), 'good', 1.3); pop(word('wreck'), a, cam, '#ffc21a', 1.35); sfx('laugh', .6); roar(by, 1.2); cheerT = Math.max(cheerT, .8); } },
  drop({ b }) { snd('hurt', b, .8); if (b.me) { msg(t('drop'), 'bad', 1.4); sfx('grunt', .7); shake(.4); } }, back({ b }) { snd('back', b, .6); }, pass({ r }) { if (G.time > 3) { sfx('pass', .5); if (r === 1) { sfx('hey', .5); cheerT = Math.max(cheerT, 1); roar(G.player, .9); } } }, lost() { if (G.time > 3) sfx('lost', .4); }, shift({ b }) { if (b.me) sfx('shift', .3); },
  lap({ b, lap }) { if (!b.me) return; sfx('lap', .8); sfx('roar', .7); cheerT = 2.2; msg(lap === G.laps - 1 ? t('last') : t('lap', lap + 1), 'cy', 1.6); if (lap === G.laps - 1) music(3); },
  finish({ b }) { cheerT = Math.max(cheerT, 1.5); if (!b.me) return; G.phase = 'done'; endT = 0; releaseAll(); ended(); big(b.rank === 1 ? t('win') : t('place', ord(b.rank)), 'end'); music(0); if (b.rank === 1) sfx('win', 1); else if (b.rank <= 3) { sfx('roar', .9); sfx('lap', .8); } else { sfx('lose', .9); sfx('roar', .4); } cheerT = 5; roar(b, 2); },
};
function crash(b, w, s, col) { at(b, 1.1); snd(s, b, 1); if (b.me) { pop(word(w), a, cam, col, 1.4); shake(.4); } }

// ---------- cameras ----------
function chase(P, dt, snap) {
  const tall = W / H < .8, sp = clamp(P.v / 166), back = (tall ? 8 : 6.6) + sp * 1.3 + (P.kick > 6 ? .7 : 0), hh = tall ? 3.6 : 2.85, s = P.d + P.v * acc, x = P.x + P.vx * acc; if (P.wrapped) { camX += P.wrapped; P.wrapped = 0; } const w = halfW(s - back) - 1.1; camX = snap ? x : damp(camX, x, 8.5, dt); if (curl(s) < .01) camX = clamp(camX, -w, w); camH = snap ? P.h : damp(camH, P.fall ? Math.max(-3, P.h) : P.h, 9, dt);
  frame(s - back, camX, hh + camH * .9, fr); cam.position.copy(fr.p); up.copy(fr.u); frame(s + 15, lerp(camX, x, .35), 1.6 + camH * .92, fb); b1.copy(fb.p); up.lerp(fb.u, .35).normalize(); up.addScaledVector(fr.r, P.vx / 34 * .05).normalize(); cam.up.copy(up); cam.lookAt(b1);
  fovKick = Math.max(0, fovKick - dt * 14); const base = Math.max(56, 2 * Math.atan(Math.tan((tall ? 58 : 66) * Math.PI / 360) / (W / H)) * 180 / Math.PI), tgt = Math.min(tall ? 100 : 98, base + sp * 9 + (P.boost ? 8 : 0) + fovKick); fov = snap ? tgt : damp(fov, tgt, 5, dt);
}
function jolt(dt) { G.shake = Math.max(0, G.shake - dt * 1.9); const k = G.shake * G.shake; if (k > .001) { const e = cam.matrixWorld.elements; a.set(e[0], e[1], e[2]).multiplyScalar(Math.sin(G.t * 61) * k * .5); cam.position.add(a); a.set(e[4], e[5], e[6]).multiplyScalar(Math.sin(G.t * 53 + 1) * k * .42); cam.position.add(a); cam.rotateZ(Math.sin(G.t * 47) * k * .035); } }
function view(x = 0, y = 0) { cam.fov = fov; cam.aspect = W / H; if (x || y) cam.setViewOffset(W, H, x * W, y * H, W, H); else if (cam.view && cam.view.enabled) cam.clearViewOffset(); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); }
// The start: swing round the player's craft from its nose to the place behind it.
function lineUp(P) { chase(P, .016, true); const u = smooth(.55, 2.75, cnt); if (u >= 1) return; c1.copy(cam.position); q0.copy(cam.quaternion); const an = lerp(.62, Math.PI, u), r = lerp(5.6, 7.2, u), f1 = fov; frame(P.d, P.x, 0, fr); cam.position.copy(fr.p).addScaledVector(fr.t, Math.cos(an) * r).addScaledVector(fr.r, Math.sin(an) * r).addScaledVector(fr.u, lerp(1.25, 2.85, u)); a.copy(fr.p).addScaledVector(fr.u, 1.95).addScaledVector(fr.t, u * u * 9); cam.up.copy(fr.u); cam.lookAt(a); const e = smooth(.62, 1, u); cam.position.lerp(c1, e); cam.quaternion.slerp(q0, e); fov = lerp(W < H ? 74 : 54, f1, u); }
function lapOfHonour(P, dt) { chase(P, dt || .001); const u = smooth(0, 1.4, endT); frame(P.d, P.x, P.h, fr); const an = Math.PI - .4 - endT * .62, r = W < H ? 8.6 : 6.8; b1.copy(fr.p).addScaledVector(fr.t, Math.cos(an) * r).addScaledVector(fr.r, Math.sin(an) * r).addScaledVector(fr.u, 2); a.copy(fr.p).addScaledVector(fr.u, 1.2); c1.copy(cam.position).lerp(b1, u); m4.lookAt(b1, a, fr.u); q.setFromRotationMatrix(m4); cam.position.copy(c1); cam.quaternion.slerp(q, u); fov = lerp(fov, W < H ? 72 : 60, u); }

// ---------- garage ----------
// az: which way the lens looks from the yard; 0 is the start line, more turns right, past the loop and towards the big pipe
const TRY = { rotary: 2.3, rattlers: 1.4 };
function tryOut() { if (G.mode !== 'garage') return; gar.gun = TRY[CRAFT[save.bike].gun] || 1.2; gar.roar = gar.gun; }
function garageFrame(dt) {
  gt += dt; const tall = W / H < .9, S = save.bike, v = views[S]; views.forEach(o => o.show(o === v)); gar.cheer = Math.max(0, gar.cheer - dt); gar.roar = Math.max(0, gar.roar - dt); const b = gar.b && gar.b.type === S ? gar.b : gar.b = game.mkBike(S, 0, true), g = GUNS[b.def.gun]; b.s = 120; beginFx();
  // the gun runs on the very same rules as in the race, magazine and reload included
  G.time += dt; if (!(b.rel > 0)) gar.gun = Math.max(0, gar.gun - dt); b.in.fire = gar.gun > 0; game.stepGun(b, dt); game.moveTraps(dt); game.SHOTS.length = 0;
  for (const e of G.ev) if (e.n === 'shot') { muzzle(v, S, e.side, g, still, d1.set(1, 0, 0).transformDirection(v.root), true); const m = MUZ[S]; v.point(mzX(S, e.side), m[1], m[2], a); for (let i = 0; i < (g.pellets || 1); i++) { d1.set(rnd(-1, 1) * g.spread * .014, rnd(-.5, .5) * g.spread * .014, -1).transformDirection(v.root).multiplyScalar(g.pierce ? 150 : 95); part(a, d1, { c: g.col, k: 3, z: .06 + g.size * .07, life: .45, st: .05, r: 0 }); } if (!e.quiet) { sfx('g_' + b.def.gun, .75, .25); if (Math.random() < .5) sfx('shell', .25, .4); } } else if (e.n === 'reload') sfx('reload', .6, .2); else if (e.n === 'loaded') sfx('loaded', .6, .2); G.ev.length = 0;
  for (const k of [0, 1]) v.rec[k] = Math.max(0, v.rec[k] - dt * 9); const az = gar.az || (tall ? .85 : .95), yaw = Math.PI - az - .46 + Math.sin(gt * .34) * .17; m4.makeRotationY(yaw).setPosition(0, .34, 0).premultiply(yardM); v.M.u.uFill.value = .34; v.M.u.uGhost.value = 0; const ch = smooth(0, .25, gar.cheer) * smooth(1.2, .95, gar.cheer);
  v.pose(m4, { steer: Math.sin(gt * .7) * .28, lean: Math.sin(gt * .52) * .04, v: 0, idle: true, rpm: .22 + (gar.cheer > .5 ? .5 : 0) + b.spin * .4, recoil: v.rec, spin: b.spin, look: Math.sin(gt * .5) * .3 + .12, nod: Math.sin(gt * 1.7) * .05, cheer: ch * 2, roar: Math.max(ch, gar.roar > 0 ? .7 + .3 * Math.sin(gt * 30) : 0), heat: .5 + .2 * Math.sin(gt * 5) }, dt);
  jets(v, S, .3 + (gar.cheer > .5 ? .5 : 0), false, 0);
  // the craft sits right of the title in wide windows and in the middle of tall ones, always with the sun on its face
  const d = tall ? (W / H > .55 ? 12.6 : 10.2) : 7.1; cam.position.set(-Math.sin(az) * d, tall ? 2.1 : 1.75, Math.cos(az) * d).applyMatrix4(yardM); cam.up.set(0, 1, 0); cam.lookAt(b1.set(0, tall ? 1.2 : 1.32, 0).applyMatrix4(yardM)); fov = tall ? 58 : 50; if (shotCam) fov = shotCam(cam) || fov; view(shotCam ? 0 : tall ? 0 : -.2, shotCam ? 0 : tall ? (H < 700 ? -.025 : W / H > .55 ? -.035 : -.05) : H < 660 ? .125 : .1);
  G.cheer = .3 + .3 * ch; endFx(cam, dt); drawRibbons(cam, [], 0); engines([{ i: S, rpm: .18 + (gar.cheer > .5 ? .5 : 0), load: .2, boost: 0, vol: .1, pan: .3 }], dt); for (const k in amb) amb[k] = 0; amb.wind = .16; amb.mob = [.16, -.5]; ambience(amb);
}

// ---------- drawing the race ----------
function jets(v, type, pw, boost, ph, far) { const col = boost ? 0x3df5ff : 0xff8a2b; for (const j of JETS[type]) { const k = Math.sqrt(j[3] / .36), ln = (.55 + pw * 3) * k * (.86 + .14 * Math.sin(G.t * 70 + ph + j[0] * 3)); v.point(j[0], j[1], j[2] - .06, a); v.point(j[0], j[1] + .05, j[2] + ln, b1); beam(a, b1, col, 1, j[3] * (.72 + pw * .42), 6); if (boost && !far) glow(a, col, .45, j[3] * 3.4); } }
function posView(b, dt, P) {
  const v = views[b.type], s = b.d + b.v * acc, x = b.x + b.vx * acc, dd = b.d - P.d, vis = Math.abs(dd) < 620 || b === P; v.show(vis, Math.abs(dd) < (coarse ? 90 : 170)); if (!vis) return; frame(s, x, b.h, fr); m4.compose(fr.p, frameQuat(fr, q), one); for (const k of [0, 1]) v.rec[k] = Math.max(0, v.rec[k] - dt * 11); v.roar = Math.max(0, v.roar - dt);
  let look = 0; for (const o of G.bikes) if (o !== b && Math.abs(o.d - b.d) < 7 && !(o.wipe > 0)) { const e = game.dxw(b.s, o.x - b.x); if (Math.abs(e) < 8) look = e > 0 ? -.75 : .75; } const roll = b.wipe > 0 && !b.fall ? clamp(1 - b.wipe / 1.5) : 0;
  v.pose(m4, { steer: b.steer, lean: b.wipe > 0 ? 0 : clamp(b.steer * .42 + b.vx * .011, -.8, .8), yaw: -clamp(b.vx / Math.max(40, b.v) * .9, -.4, .4), v: b.v, pitch: b.air ? clamp(b.vh * .0085, -.24, .3) : b.boost ? .05 : b.in.brake ? -.05 : 0, boost: b.boost || b.kick > 6, brake: b.in.brake > .5, recoil: v.rec, spin: b.spin, tumble: roll, twirl: b.twirl > 0 ? smooth(0, 1, b.twirl / .9) : 0, look, cheer: b.fin && b.rank <= 3 ? Math.min(2, endT * 2) : 0, roar: v.roar > 0 ? Math.min(1, v.roar * 4) : 0, rpm: b.rpm, abL: b.in.abL, abR: b.in.abR, heat: clamp(.25 + b.heat * .9), burn: clamp(b.burn * 1.5), kick: v.kick * -30 }, dt); v.kick = 0;
  // rivals right in front of the lens become a halftone ghost, and so does anyone who has just come back
  v.M.u.uFill.value = b === P ? .5 : .24; const cl = b === P || dd > -1.2 || dd < -13 || Math.abs(game.dxw(P.s, b.x - camX)) > 5.5 ? 0 : 1.24 * smooth(-1.2, -3.4, dd) * smooth(-13, -10, dd); v.M.u.uGhost.value = Math.max(cl, b.prot > 0 ? .55 + .35 * Math.sin(G.t * 22) : 0);
  const kick = b.kick > 5, pw = b.wipe > 0 ? 0 : b.hot > 0 ? .1 : b.boost ? 1 : kick ? .8 : G.phase === 'count' ? .12 + b.rpm * .4 : .36; if (pw > 0 && Math.abs(dd) < 260) jets(v, b.type, pw, b.boost || kick, b.i * 2, Math.abs(dd) > 90); for (const k of [0, 1]) { const j = v.ends[k]; ribbon(b.i * 2 + k, v.point(j[0], j[1], j[2], a), b.wipe > 0 ? 0 : clamp(pw * .75 + .06)); }
  if (b.fall) for (const e of [-.7, .7]) { v.point(e, .2, .4, a); v.point(e, -2.6 - Math.sin(G.t * 60 + e) * .4, .7, b1); beam(a, b1, 0xff8a2b, 1, .3, 6); } if (b.burn > 0 && Math.abs(dd) < 200) for (const e of [-.5, .5]) { v.point(e, .7, .2, a); v.point(e * 1.3, 1.7, 3.1, b1); beam(a, b1, 0xff8a2b, 1, .6, 8, e + b.i * .3); }
  if (b.hot > 0 && Math.random() < dt * 26) FX.puff(v.point(0, 1, 1.6, a), vOf(b), 0x3b2c2a, 1, .55); if (roll && Math.random() < dt * 30) { FX.puff(v.point(0, .8, 0, a), vOf(b), 0x4a3532, 1, .7); FX.sparks(a, vel, 0xffb02e, 2, 12); } if (b.shield < b.max * .3 && !(b.wipe > 0) && Math.random() < dt * 9) FX.puff(v.point(rnd(-.6, .6), 1, 1, a), vOf(b), 0x4a3532, 1, .35);
}
function shots() { for (const s of game.SHOTS) { const dd = s.d - G.player.d; if (dd > 330 || dd < -40) continue; frame(s.d, s.x, s.h, fr); a.copy(fr.p); frame(s.d - clamp(s.v * .016, 2.4, 11), s.x - s.vx * .012, s.h, fb); beam(fb.p, a, s.g.col, 1, .07 + s.g.size * .12); if (s.g.blast || s.g.pierce) glow(a, s.g.col, .9, s.g.blast ? 1 : .7); } }
function hazards(dt) { // fire that shoots in from the side, wind you can see
  for (const c of game.FLAMES) { const d = away(c.s); if (d > 460 || d < -50 || c.on <= 0) continue; const w = halfW(c.s) - .1, on = c.on, lit = on > .2, len = lit ? c.reach * on * 1.04 : 1.5 + .3 * Math.sin(G.t * 40); for (const z of [-1.5, 1.5]) { frame(c.s + z, c.side * w, 1.7, fr); a.copy(fr.p); frame(c.s + z * 1.3, c.side * (w - len), 1.9 + (lit ? .5 * Math.sin(G.t * 9 + z) : 0), fb); beam(a, fb.p, 0xff8a2b, 1, lit ? 2.3 : .4, 8, c.i * .37 + z * .21); } if (lit) { frame(c.s, c.side * (w - len * .5), 2, fr); glow(fr.p, 0xff7a22, .4, 7); if (Math.random() < dt * 40) { frame(c.s, c.side * (w - len * rnd(.3, 1)), rnd(1, 3), fb); part(fb.p, vel.set(rnd(-4, 4), rnd(4, 11), rnd(-4, 4)), { c: 0xffb02e, k: 3, z: .07, life: rnd(.3, .7), st: .05 }); } } }
  for (const c of game.WINDS) { const d = away(c.a), e = away(c.b); if (d > 330 || e < 0) continue; for (let n = dt * (G.low ? 60 : 120); n > Math.random(); n--) { frame(G.player.d + rnd(Math.max(8, d), Math.min(150, e)), -c.dir * rnd(6, 13), rnd(.5, 5), fr); part(fr.p, vel.copy(fr.r).multiplyScalar(c.dir * rnd(26, 40)).addScaledVector(fr.t, rnd(-3, 3)), { c: 0xfff1d0, k: 3, z: .1, life: rnd(.35, .6), st: .13, a: .9 }); } }
  for (const c of [...game.SAWS, ...game.PRESSES]) if (c.off > 0 && Math.random() < dt * 9) { const d = away(c.s); if (d < 220 && d > -20) FX.puff(jamAt(c, 0xffc21a, 2), still, 0x3b2c2a, 1, .9, 3); }
}

const amb = { wind: 0, road: 0, tunnel: 0, hot: 0, slide: 0, gust: 0, jet: 0, saw: [0, 0], fire: [0, 0], whirl: [0, 0], mob: [0, 0] }; let warnK = '', warnT = 0;
const loud = (list, r, on, x) => { let k = 0, p = 0; for (const c of list) { const g = on(c); if (g <= 0) continue; const [v, e] = spot(c.s, x(c), r); if (v * g > k) { k = v * g; p = e; } } return [k, p]; };
function sound(P, dt) {
  const o = G.bikes.filter(b => b !== P && !(b.wipe > 0)).sort((x, y) => Math.abs(x.d - P.d) - Math.abs(y.d - P.d)).slice(0, 2), it = (b, me) => { const [k, p] = near(b); return { i: b.type, rpm: b.rpm, load: b.v > 20 && b.in.brake < .3 ? 1 : .4, boost: b.boost ? 1 : 0, vol: me ? (b.wipe > 0 ? .12 : .5) : k * .5, pan: me ? 0 : p, dop: me ? 1 : clamp(1 + (P.v - b.v) * (b.d > P.d ? 1 : -1) / 420, .8, 1.25) }; }; engines([it(P, true), ...o.map(b => it(b))], dt);
  const run = G.phase === 'play' || G.phase === 'count', sp = clamp(P.v / 160), h = Math.max(0, Math.abs(away(40)) - 150); amb.wind = sp * .75; amb.road = P.air ? 0 : sp * .5; amb.tunnel = curl(P.s) > .05 ? 1 : 0; amb.hot = P.hot > 0 ? 1 : 0; amb.slide = clamp(Math.abs(P.vx) / 34 - .55) * 1.6 * (P.air ? 0 : 1); amb.gust = Math.abs(P.wind); amb.jet = P.boost ? 1 : P.kick > 5 ? .6 : 0;
  amb.saw = loud(game.SAWS, 30, c => 1 - c.sink, c => c.x); amb.fire = P.burn > 0 ? [.7, 0] : loud(game.FLAMES, 34, c => (c.on > .2 ? 1 : c.on * 1.6), c => c.side * 8); amb.whirl = loud(game.VORTS, 30, () => 1, c => c.x); amb.mob = [(.25 + .75 * G.cheer) / (1 + (h / 90) ** 2), 0]; if (!run) for (const k of ['wind', 'road', 'jet', 'gust']) amb[k] *= .4; ambience(amb);
  if (P.boost !== wasBoost) { if (P.boost) sfx('boost', .6); else if (P.v > 60) sfx('pop', .45); wasBoost = P.boost; } if (P.in.brake > .5 && !P.brk && P.v > 40) sfx('brake', .4); P.brk = P.in.brake > .5;
  warnT -= dt; const k = warned ? warned.k || 'gap' : ''; if (k && k !== warnK && G.phase === 'play') { if (warnT <= 0) sfx('warn', .34); warnT = 1.2; } if (k) warnK = k; else if (warnT < -1) warnK = '';
}
function raceFrame(dt) {
  const P = G.player; if (!G.paused) {
    if (G.phase === 'count') { const c0 = Math.floor(cnt); cnt += dt * .92; const c = Math.floor(cnt); if (cnt - dt * .92 <= .35 && cnt > .35) { big('3'); sfx('horn', .75); } else if (c !== c0 && c < 3 && c > 0) { big(String(3 - c)); sfx('horn', .75); } if (cnt >= 3) { G.phase = 'play'; big(t('go')); sfx('go', .9); sfx('roar', .6); music(2); shake(.2); cheerT = 3; for (const b of G.bikes) { at(b, .3); FX.puff(a, still, 0x5a4440, 3, .9); roar(b, 1); } } }
    acc += dt; let n = 0; while (acc >= ST && n < 8) { game.step(ST); acc -= ST; n++; } if (acc > ST) acc = 0; for (const e of G.ev) if (H1[e.n]) H1[e.n](e); G.ev.length = 0; if (G.phase === 'done') { endT += dt; if (endT > 3.2 && UI.screen === 'race') finish(); }
  }
  if (UI.screen === 'result') G.paused = true; const d = G.paused ? 0 : dt; cheerT = Math.max(0, cheerT - d); G.cheer = damp(G.cheer || 0, cheerT > 0 ? 1 : .15, 3, d); beginFx(); if (P.boost && G.shake < .2 && !G.reduced) G.shake = .2;
  if (G.phase === 'done') lapOfHonour(P, dt); else if (G.phase === 'count') lineUp(P); else chase(P, dt); if (shotCam) fov = shotCam(cam) || fov; cam.updateMatrixWorld(); jolt(d); view();
  for (const b of G.bikes) posView(b, d, P); shots(); hazards(d); if (!G.reduced) speedLines(P.d, camX, camH, clamp((P.v - 95) / 80) * (G.phase === 'play' ? 1 : 0)); U.uFlash.value = damp(U.uFlash.value, 0, 7, dt); endFx(cam, d); drawRibbons(cam, G.bikes.map(b => b.def.col), .3, P.i); if (UI.screen === 'race') hud(d, cam); if (!G.paused) sound(P, dt);
}
function frameOnce(dt) { G.t += dt; if (G.phase !== 'play') paintNext(); U.uTime.value = G.t; pollPad(); if (G.mode === 'garage') garageFrame(dt); else raceFrame(dt); updateWorld(cam, dt, G.low ? 1250 : 1500); musicTick(); rn.render(scene, cam); }
// Test and filming hook, only with #test in the address.
function hook() { window.KW = { G, I, U, game, save, UI, THREE, scene, views, cam, rn, dyn, frame, mkFrame, frameQuat, craftGeo, race, garage, tryOut, R, rng, H1, FX, frameOnce, finish, get pr() { return pr; }, set pr(v) { pr = v; resize(); }, step: (n, dt = 1 / 60) => { for (let i = 0; i < n; i++) frameOnce(dt); }, free(f) { shotCam = f; }, music, quiet, clearFx, cutTrails, audioReady, audioBufs, sfx, get lite() { return lite; }, skyLite, perf, gar, live(p) { let lt = performance.now(); rn.setAnimationLoop(now => { if (p) perf(now - lt); const dt = Math.min(.05, (now - lt) / 1000); lt = now; frameOnce(dt); }); } }; }
start();
