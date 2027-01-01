// Lighter versions of a shape, for whatever is small in the picture or only throws a shadow. The points stay the same, but all that fall into one small cube become one: first a quarter, then a tenth of the triangles are left.
import * as THREE from 'three';
const CUBES = [.02, .04];
export function slim(g) { // g.steps: where in the index each version is, all of it, a quarter, a tenth, nothing
  if (g.steps) return g;
  const p = g.attributes.position.array, t = g.attributes.tag, all = [g.index.array], n = p.length / 3; for (const c of CUBES) { const seen = new Map(), had = new Set(), to = new Uint32Array(n), out = [], f = v => Math.floor(p[v] / c) + 256; for (let i = 0; i < n; i++) { const k = ((f(i * 3) * 512 + f(i * 3 + 1)) * 512 + f(i * 3 + 2)) * 32 + t.array[i * t.itemSize + (t.itemSize > 2 ? 1 : 0)]; if (!seen.has(k)) seen.set(k, i); to[i] = seen.get(k); }
    for (let i = 0, I = all[0]; i < I.length; i += 3) { const a = to[I[i]], b = to[I[i + 1]], d = to[I[i + 2]]; if (a === b || b === d || a === d) continue; const lo = Math.min(a, b, d), hi = Math.max(a, b, d), k = (lo * n + a + b + d - lo - hi) * n + hi; if (!had.has(k)) { had.add(k); out.push(a, b, d); } } all.push(out); }
  let at = 0; g.steps = all.map(l => [(at += l.length) - l.length, l.length]).concat([[0, 0]]); const I = new Uint32Array(at); all.forEach((l, k) => I.set(l, g.steps[k][0])); g.setIndex(new THREE.BufferAttribute(I, 1)); return g;
}
