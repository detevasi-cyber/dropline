// Fetches one course: real terrain grids, 25 cm trail tiles, ground masks and the racing lines.
import { Terrain, Grid, SN } from './terrain.js'; import { png, heights } from './png.js';
export async function bytes(url, onProgress) { // fetch with progress, falling back to a plain read when the length is unknown
  const r = await fetch(url); if (!r.ok) throw new Error(`${url} did not load (${r.status})`);
  if (!r.body || !onProgress) return new Uint8Array(await r.arrayBuffer());
  const parts = [], rd = r.body.getReader(); let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; onProgress(n); }
  const out = new Uint8Array(n); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out;
}
export async function loadCourse(name, base, onProgress, line) { // line: the one to ride, since each line has its own trail tiles
  const J = await (await fetch(`${base}data/${name}.json`)).json(), size = Object.fromEntries(J.files), set = J.sets[line ||= J.lines[0].id], want = ['near', 'mid', 'far', line + '_mask', ...Array.from({ length: set.sheets }, (_, i) => line + i)], total = want.reduce((s, k) => s + size[k], 0), got = {}; let done = 0;
  const get = async k => { const flat = k.endsWith('_mask'), b = await bytes(`${base}data/${name}_${k}${flat ? '' : '_z'}.png`, n => { got[k] = n; onProgress(Object.values(got).reduce((a, v) => a + v, 0) / total * .75 + done * .25); }), p = await (flat ? png(b) : heights(b, J.grids[k] ? undefined : SN)); done += size[k] / total; onProgress(.75 + done * .25); return p; };
  const [near, mid, far, mask, ...trail] = await Promise.all(want.map(get));
  const g = ({ v }, k) => { const s = 1 / J.gq[k], a = new Float32Array(v.length); for (let i = 0; i < a.length; i++) a[i] = v[i] * s; return new Grid(a, J.grids[k]); }, T = new Terrain(g(near, 'near'), g(mid, 'mid'), g(far, 'far')), M = mask.w / 128;
  set.tiles.forEach(([a, b], i) => { // each trail tile is cut out of its sheet
    const p = trail[i / 36 | 0], t = i % 36, ox = t % 6 * SN, oy = (t / 6 | 0) * SN, h = new Float32Array(SN * SN), m = new Uint8Array(49152); for (let y = 0, k = 0; y < SN; y++) { let o = (oy + y) * p.w + ox; for (let x = 0; x < SN; x++) h[k++] = p.v[o++] / J.q; }
    for (let y = 0; y < 128; y++) { const o = (((i / M | 0) * 128 + y) * mask.w + i % M * 128) * 3; m.set(mask.d.subarray(o, o + 384), y * 384); } T.set(a, b, h, m);
  });
  for (const L of J.lines) for (const k of ['x', 'z', 'y', 'w', 'v', 'k']) L[k] = Float32Array.from(L[k]);
  T.pave = J.pave || 0; J.terrain = T; J.grove = name === 'redwood' || name === 'timber'; return J;
}
