// Fetches one course: real terrain grids, 25 cm trail tiles, ground masks and the racing lines.
import { Terrain, Grid, SN } from './terrain.js'; import { png } from './png.js';
export async function bytes(url, onProgress) { // fetch with progress, falling back to a plain read when the length is unknown
  const r = await fetch(url); if (!r.ok) throw new Error(`${url} did not load (${r.status})`);
  if (!r.body || !onProgress) return new Uint8Array(await r.arrayBuffer());
  const parts = [], rd = r.body.getReader(); let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; onProgress(n); }
  const out = new Uint8Array(n); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out;
}
const heights = (p, q) => { const n = p.w * p.h, a = new Float32Array(n), d = p.d, s = 1 / q; for (let i = 0, k = 0; i < n; i++, k += 3) a[i] = ((d[k] << 16 | d[k + 1] << 8 | d[k + 2]) - 8388608) * s; return a; };
export async function loadCourse(name, base, onProgress, line) { // line: the one to ride, since each line has its own trail tiles
  const J = await (await fetch(`${base}data/${name}.json`)).json(), size = Object.fromEntries(J.files), set = J.sets[line ||= J.lines[0].id], want = ['near', 'mid', 'far', line + '_mask', ...Array.from({ length: set.sheets }, (_, i) => line + i)], total = want.reduce((s, k) => s + size[k], 0), got = {}; let done = 0;
  const get = async k => { const b = await bytes(`${base}data/${name}_${k}.png`, n => { got[k] = n; onProgress(Object.values(got).reduce((a, v) => a + v, 0) / total * .75 + done * .25); }), p = await png(b); done += size[k] / total; onProgress(.75 + done * .25); return p; };
  const [near, mid, far, mask, ...trail] = await Promise.all(want.map(get));
  const g = (p, k) => new Grid(heights(p, J.gq[k]), J.grids[k]), T = new Terrain(g(near, 'near'), g(mid, 'mid'), g(far, 'far')), M = mask.w / 128;
  set.tiles.forEach(([a, b], i) => { // each trail tile is cut out of its sheet
    const p = trail[i / 36 | 0], t = i % 36, ox = t % 6 * SN, oy = (t / 6 | 0) * SN, h = new Float32Array(SN * SN), m = new Uint8Array(49152); for (let y = 0, k = 0; y < SN; y++) { let o = ((oy + y) * p.w + ox) * 3; for (let x = 0; x < SN; x++, o += 3) h[k++] = ((p.d[o] << 16 | p.d[o + 1] << 8 | p.d[o + 2]) - 8388608) / J.q; }
    for (let y = 0; y < 128; y++) { const o = (((i / M | 0) * 128 + y) * mask.w + i % M * 128) * 3; m.set(mask.d.subarray(o, o + 384), y * 384); } T.set(a, b, h, m);
  });
  for (const L of J.lines) for (const k of ['x', 'z', 'y', 'w', 'v', 'k']) L[k] = Float32Array.from(L[k]);
  T.pave = J.pave || 0; J.terrain = T; J.grove = name === 'redwood' || name === 'timber'; return J;
}
