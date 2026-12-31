// Runs the small networks of the game's eyes on the player's own device: tools/net.c does the sums, this says in which order. A network is one data image, made by tools/eyes/export.py: what to do, then the numbers as bytes with one scale for every output.
import { CORE } from './core.js';
let core = null; const breathe = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); }); // lets the page draw and listen in between
export async function loadCore() { return core ||= (await WebAssembly.instantiate(Uint8Array.from(atob(CORE), c => c.charCodeAt(0)), {})).instance.exports; }
export const dropCore = () => { core = null; }; // gives its hundred megabytes back
export class Net {
  constructor({ buffer: b }) { const n = new DataView(b).getUint32(0, true); Object.assign(this, JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n)))); this.at = 4 + n; this.buf = b; }
  ready() { // the numbers, laid out the way the sums want them. They stay
    if (this.done) return; const { room } = this.core = core, B = this.buf, A = this.at; for (const L of this.ops) if (L.w !== undefined) {
      const wide = L.t === 'c' ? L.i * L.k[0] * L.k[1] : L.k[0] * L.k[1], q = new Int8Array(B, A + L.w, L.o * wide), s = new Float32Array(B.slice(A + L.q, A + L.q + 4 * L.o)), b = new Float32Array(B.slice(A + L.b, A + L.b + 4 * L.o)), up = Math.ceil(L.o / 8) * 8, W = room(4 * (L.t === 'c' ? up : L.o) * wide), Q = room(4 * up), F = new Float32Array(this.core.memory.buffer); F.fill(0, Q / 4, Q / 4 + up); F.set(b, Q / 4); const w = W / 4, K = L.k[0] * L.k[1];
      if (L.t === 'd') for (let o = 0; o < L.o; o++) for (let k = 0; k < K; k++) F[w + k * L.o + o] = q[o * K + k] * s[o]; else { F.fill(0, w, w + up * wide); for (let o = 0; o < L.o; o++) for (let c = 0; c < L.i; c++) for (let k = 0; k < K; k++) F[w + (o >> 3) * 8 * wide + (k * L.i + c) * 8 + (o & 7)] = q[o * wide + c * K + k] * s[o]; } // each window lies as one long pixel, see gather()
      Object.assign(L, { W, Q });
    } this.done = true;
  }
  async run(x, h, w, c, idle = true) { // x: rows of pixels with c numbers each. Gives [{ h, w, c, v }, ...]
    this.ready(); const M = this.core, back = M.mark(), T = [], room = (h, w, c) => { const p = M.room(4 * h * w * c); if (!p) throw Error('no memory'); return { p, h, w, c }; }; T[0] = room(h, w, c); new Float32Array(M.memory.buffer).set(x, T[0].p / 4); let t = performance.now();
    try { for (const L of this.ops) { const a = T[L.x], b = T[L.z];
      if (L.t === 'm') { const y = T[L.y] = room(1, 1, a.c); M.mean(a.p, y.p, a.h * a.w, a.c); } else if (L.t === '+') { const [p, q] = a.h * a.w >= b.h * b.w ? [a, b] : [b, a], y = T[L.y] = room(p.h, p.w, p.c); M.plus(p.p, q.p, y.p, p.h * p.w * p.c, q.h * q.w * q.c, L.r); } else if (L.t === 'u') { const y = T[L.y] = room(a.h * 2, a.w * 2, a.c + b.c); M.twice(a.p, b.p, y.p, a.h, a.w, a.c, b.c); }
      else { const [kh, kw] = L.k, [sh, sw] = L.s, oh = Math.floor((a.h + L.e[0] - kh) / sh) + 1, ow = Math.floor((a.w + L.e[1] - kw) / sw) + 1, y = T[L.y] = room(oh, ow, L.o); if (L.t === 'd') M.depth(a.p, y.p, L.W, L.Q, a.h, a.w, L.i, kh, kw, sh, sw, L.p[0], L.p[1], oh, ow, L.r); else if (kh * kw === 1) M.each(a.p, y.p, L.W, L.Q, a.h * a.w, L.i, L.o, L.r); else { const g = room(oh, ow, L.i * kh * kw); M.gather(a.p, g.p, a.h, a.w, L.i, kh, kw, sh, sw, L.p[0], L.p[1], oh, ow); M.each(g.p, y.p, L.W, L.Q, oh * ow, L.i * kh * kw, L.o, L.r); } }
      if (idle && performance.now() - t > 14) { await breathe(); t = performance.now(); } }
    return this.out.map(k => { const { p, h, w, c } = T[k]; return { h, w, c, v: new Float32Array(M.memory.buffer, p, h * w * c).slice() }; }); } finally { M.clear(back); }
  }
}
