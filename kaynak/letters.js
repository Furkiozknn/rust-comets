// Torn lettering. Every letter of the title face has thousands of outline points and costs up to 10 ms to paint, so each one is painted
// once into a picture and words are put together by copying: no hitch when KABOOM! pops up in the middle of a fight.
const INK = '#150907', book = new Map(), pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); let queue = [];
const pic = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return [c, c.getContext('2d', { willReadFrequently: true })]; };
function letter(ch, px, sw) {
  const key = ch + px + '/' + sw; let g = book.get(key); if (g) return g; pen.font = `400 ${px}px KWTitle`; const m = pen.measureText(ch); g = { adv: m.width, tint: {} }; book.set(key, g); if (ch === ' ') return g;
  const o = Math.ceil(px * sw * 1.1) + 1, L = Math.ceil(m.actualBoundingBoxLeft) + o, A = Math.ceil(m.actualBoundingBoxAscent) + o, w = L + Math.ceil(m.actualBoundingBoxRight) + o, h = A + Math.ceil(m.actualBoundingBoxDescent) + o; g.x = L; g.y = A;
  for (const k of ['ink', 'fill']) { const [c, x] = pic(w, h); x.font = pen.font; if (k === 'ink') { x.lineWidth = px * sw; x.miterLimit = 4; x.strokeStyle = INK; x.strokeText(ch, L, A); } else { x.fillStyle = '#fff'; x.fillText(ch, L, A); } g[k] = c; } return g;
}
const dyed = (g, col) => { let c = g.tint[col]; if (!c) { const [d, x] = pic(g.fill.width, g.fill.height); x.drawImage(g.fill, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, d.width, d.height); c = g.tint[col] = d; } return c; };
// Writes a text into its canvas. px: letter height on screen, m: size the letters were painted at, sw: ink width in ems, r: pixel ratio, min: least width in ems.
export function write(cv, text, { px, m, col, sw = .17, r = 1, min = 0 }) {
  const x = cv.x2 || (cv.x2 = cv.getContext('2d', { willReadFrequently: true })), k = px * r / m, G = [...text].map(ch => letter(ch, m, sw)), wide = G.reduce((a, g) => a + g.adv, 0) * k, pad = px * r * sw * .6 + 1, W = Math.ceil(Math.max(wide, min * px * r) + pad * 2), H = Math.ceil(px * r * 1.32); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; cv.style.width = W / r + 'px'; cv.style.height = H / r + 'px'; } else x.clearRect(0, 0, W, H);
  for (const ink of [1, 0]) { let u = W - pad - wide; for (const g of G) { if (g.ink) x.drawImage(ink ? g.ink : dyed(g, col), u - g.x * k, H * .82 - g.y * k, g.ink.width * k, g.ink.height * k); u += g.adv * k; } }
}
// Letters that will be needed soon are painted one at a time, between frames.
export function order(sets) { const seen = new Set(); queue = []; for (const [text, m, sw] of sets) for (const ch of text) { const k = ch + m + '/' + sw; if (!seen.has(k) && !book.has(k)) { seen.add(k); queue.push([ch, m, sw]); } } }
export function paintNext(n = 1) { while (n-- > 0 && queue.length) letter(...queue.shift()); return queue.length; }
export function forget() { book.clear(); }
