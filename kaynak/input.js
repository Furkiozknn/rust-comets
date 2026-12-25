import { G, clamp } from './core.js';

// Keyboard, touch and gamepad fill one state; the race reads it once per physics step.
export const I = { steer: 0, touch: matchMedia('(pointer: coarse)').matches }; const K = {}, act = {}, held = {}; let padId = null, px = 0, py = 0, tx = 0, ty = 0; const gpb = [];
export const onAct = (n, f) => { act[n] = f; }; const go = (n, a) => act[n] && act[n](a), el = i => document.getElementById(i);
const KEYS = { KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', KeyQ: 'q', KeyE: 'e', KeyS: 'b', ArrowDown: 'b', ShiftLeft: 'n', ShiftRight: 'n', Space: 'f' }, ONCE = { Enter: 'enter', NumpadEnter: 'enter', Escape: 'pause', KeyP: 'pause', KeyR: 'restart', KeyG: 'garage', KeyM: 'mute', KeyF: 'full' };
export function releaseAll() { for (const k in K) K[k] = false; for (const k in held) { held[k] = null; const b = el(k); if (b) b.classList.remove('on'); } padId = null; tx = ty = 0; const k = el('knob'); if (k) k.classList.remove('on'); }
const mode = t => { I.touch = t; document.body.classList.toggle('touch', t); };
export function initInput() {
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return; const k = KEYS[e.code], o = ONCE[e.code], n = /^Digit[1-6]$/.test(e.code) ? +e.code[5] - 1 : -1; if (!k && !o && n < 0) return; if (/Arrow|Space/.test(e.code)) e.preventDefault(); mode(false);
    if (n >= 0) { if (G.mode === 'garage' && !e.repeat) go('pick', n); return; } if (k) { K[k] = true; if (G.mode === 'garage' && !e.repeat) { if (k === 'l') go('prev'); if (k === 'r') go('next'); if (k === 'f') go('test'); } }
    if (o && !e.repeat) { const f = document.activeElement; if (o === 'enter' && f && f.tagName === 'BUTTON' && f.matches(':focus-visible')) return; go(o); }
  });
  addEventListener('keyup', e => { const k = KEYS[e.code]; if (k) K[k] = false; }); addEventListener('blur', releaseAll); addEventListener('contextmenu', e => e.preventDefault()); addEventListener('pointerdown', e => { if (e.pointerType === 'touch' && !I.touch) mode(true); }, { capture: true });
  for (const n of ['fire', 'boost']) { const b = el(n); held[n] = null; b.addEventListener('pointerdown', e => { e.preventDefault(); if (e.pointerType !== 'mouse') mode(true); try { b.setPointerCapture(e.pointerId); } catch (x) { /* synthetic */ } held[n] = e.pointerId; b.classList.add('on'); }); const up = () => { held[n] = null; b.classList.remove('on'); }; for (const u of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(u, up); }
  // the left part of the screen is a slider that starts wherever the thumb lands; pulled far it adds the airbrake, pulled down it brakes
  const pad = el('pad'), knob = el('knob'); pad.addEventListener('pointerdown', e => { e.preventDefault(); if (e.pointerType === 'mouse' && e.button) return; if (e.pointerType !== 'mouse') mode(true); if (padId !== null) return; padId = e.pointerId; try { pad.setPointerCapture(e.pointerId); } catch (x) { /* synthetic */ } px = e.clientX; py = e.clientY; tx = ty = 0; knob.style.transform = `translate(${px}px,${py}px)`; knob.classList.add('on'); knob.firstChild.style.transform = ''; });
  pad.addEventListener('pointermove', e => { if (e.pointerId !== padId) return; const R = 54; let dx = e.clientX - px; const dy = e.clientY - py; if (Math.abs(dx) > R * 1.3) { px = e.clientX - Math.sign(dx) * R * 1.3; dx = e.clientX - px; knob.style.transform = `translate(${px}px,${py}px)`; } tx = clamp(dx / R, -1.3, 1.3); ty = clamp((dy - 46) / 30); knob.firstChild.style.transform = `translate(${clamp(dx, -R, R)}px,${clamp(dy, -14, 50)}px)`; });
  const up = e => { if (e.pointerId === padId) { padId = null; tx = ty = 0; knob.classList.remove('on'); } }; pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up); mode(I.touch);
}
const curve = v => Math.sign(v) * Math.pow(Math.min(1, Math.abs(v)), 1.3);
// Gamepad button, then what it does in the garage and what it does elsewhere. On the pause and result screens the left stick works like the arrows.
const PAD = [[0, 'gpA', 0, 'gpA', 0], [9, 'pause', 0, 'pause', 0], [7, 'test'], [12, '', 0, 'nav', -1], [13, '', 0, 'nav', 1], [14, 'prev', 0, 'nav', -1], [15, 'next', 0, 'nav', 1]];
export function pollPad() {
  let gp = null; if (navigator.getGamepads) try { for (const g of navigator.getGamepads()) if (g && g.connected && g.mapping === 'standard') { gp = g; break; } } catch (e) { /* blocked in a frame */ } I.gp = gp; if (!gp) return;
  const x = gp.axes[0] || 0, y = gp.axes[1] || 0, lean = { 12: -y, 13: y, 14: -x, 15: x }, gar = G.mode === 'garage'; for (const [i, a, av, b, bv] of PAD) { const q = (gp.buttons[i] && gp.buttons[i].value > .35) || (!gar && (lean[i] || 0) > (gpb[i] ? .4 : .6)); if (q && !gpb[i]) { go('pad'); if (gar) go(a, av); else if (b) go(b, bv); } gpb[i] = q; }
}
// Called once per physics step for the player's craft.
export function applyInput(b) {
  const c = b.in; let s = (K.r ? 1 : 0) - (K.l ? 1 : 0), br = K.b ? 1 : 0, l = !!K.q, r = !!K.e, bo = !!K.n || held.boost != null, f = !!K.f || held.fire != null; if (padId !== null) { s = curve(tx); br = Math.max(br, ty); if (tx < -1.12) l = true; if (tx > 1.12) r = true; }
  const gp = I.gp; if (gp) { const x = gp.axes[0] || 0, B = i => gp.buttons[i] && gp.buttons[i].value > .35; if (Math.abs(x) > .14) s = curve(clamp((Math.abs(x) - .14) / .8) * Math.sign(x)); if (B(14)) s = -1; if (B(15)) s = 1; if (B(6)) br = 1; f = f || B(7); bo = bo || B(0); l = l || B(4); r = r || B(5); }
  c.steer = s; c.brake = br; c.abL = l; c.abR = r; c.boost = bo; c.fire = f; I.steer = s; I.boost = bo; I.fire = f;
}
