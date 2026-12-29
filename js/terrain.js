// Ground the bike rides on. 64 m tiles at 25 cm where there is trail, nested coarse grids out to the horizon.
// Same sampling for the game, the course builder and the tests. World: x east, z south, y up.
export const TILE = 64, RES = 256, STEP = TILE / RES, SN = RES + 4;      // samples -1..258 along each side

export class Grid {                                                       // row 0 = north edge
  constructor(a, { step, n, x0, n0 }) { this.a = a; this.step = step; this.n = n; this.x0 = x0; this.z0 = -(n0 + (n - 1) * step); }
  // cubic (Catmull-Rom) height with gradient, clamped at the edges
  at(x, z, g) {
    const n = this.n, a = this.a, s = 1 / this.step; let u = (x - this.x0) * s, v = (z - this.z0) * s;
    u = u < 1 ? 1 : u > n - 3 ? n - 3 : u; v = v < 1 ? 1 : v > n - 3 ? n - 3 : v; const i = u | 0, j = v | 0; return cubic(a, n, (j - 1) * n + i - 1, u - i, v - j, s, g);
  }
}
function cubic(a, w, o, u, v, s, g) {
  const u2 = u * u, u3 = u2 * u, v2 = v * v, v3 = v2 * v;
  const a0 = -.5 * u3 + u2 - .5 * u, a1 = 1.5 * u3 - 2.5 * u2 + 1, a2 = -1.5 * u3 + 2 * u2 + .5 * u, a3 = .5 * u3 - .5 * u2;
  const b0 = -.5 * v3 + v2 - .5 * v, b1 = 1.5 * v3 - 2.5 * v2 + 1, b2 = -1.5 * v3 + 2 * v2 + .5 * v, b3 = .5 * v3 - .5 * v2;
  const p = o + w, q = p + w, r = q + w;
  const r0 = a0 * a[o] + a1 * a[o + 1] + a2 * a[o + 2] + a3 * a[o + 3], r1 = a0 * a[p] + a1 * a[p + 1] + a2 * a[p + 2] + a3 * a[p + 3],
    r2 = a0 * a[q] + a1 * a[q + 1] + a2 * a[q + 2] + a3 * a[q + 3], r3 = a0 * a[r] + a1 * a[r + 1] + a2 * a[r + 2] + a3 * a[r + 3];
  if (g) {
    const c0 = -1.5 * u2 + 2 * u - .5, c1 = 4.5 * u2 - 5 * u, c2 = -4.5 * u2 + 4 * u + .5, c3 = 1.5 * u2 - u;
    const d0 = -1.5 * v2 + 2 * v - .5, d1 = 4.5 * v2 - 5 * v, d2 = -4.5 * v2 + 4 * v + .5, d3 = 1.5 * v2 - v;
    g[0] = s * (b0 * (c0 * a[o] + c1 * a[o + 1] + c2 * a[o + 2] + c3 * a[o + 3]) + b1 * (c0 * a[p] + c1 * a[p + 1] + c2 * a[p + 2] + c3 * a[p + 3])
      + b2 * (c0 * a[q] + c1 * a[q + 1] + c2 * a[q + 2] + c3 * a[q + 3]) + b3 * (c0 * a[r] + c1 * a[r + 1] + c2 * a[r + 2] + c3 * a[r + 3]));
    g[1] = s * (d0 * r0 + d1 * r1 + d2 * r2 + d3 * r3);
  }
  return b0 * r0 + b1 * r1 + b2 * r2 + b3 * r3;
}
const gr = [0, 0];

export class Terrain {
  constructor(near, mid, far) { this.near = near; this.mid = mid; this.far = far; this.tiles = new Map(); this.masks = new Map(); this.lastK = NaN; this.last = null; this.pave = 0; }
  key(x, z) { return (Math.floor(x / TILE) + 512) * 1024 + Math.floor(z / TILE) + 512; }
  tile(x, z) { const k = this.key(x, z); if (k !== this.lastK) { this.lastK = k; this.last = this.tiles.get(k) || null; } return this.last; }
  set(ix, iz, h, mask) { const k = (ix + 512) * 1024 + iz + 512; this.tiles.set(k, h); this.masks.set(k, mask); this.lastK = NaN; }
  coarse(x, z, g) {
    const n = this.near, m = this.mid, e = n.step * 3;
    if (x > n.x0 + e && z > n.z0 + e && x < n.x0 + n.n * n.step - e && z < n.z0 + n.n * n.step - e) return n.at(x, z, g);
    if (m && Math.abs(x - m.x0 - m.n * m.step / 2) < m.n * m.step / 2 - 24 && Math.abs(z - m.z0 - m.n * m.step / 2) < m.n * m.step / 2 - 24) return m.at(x, z, g);
    return this.far ? this.far.at(x, z, g) : n.at(x, z, g);
  }
  raw(x, z, g) {
    const t = this.tile(x, z); if (!t) return this.coarse(x, z, g);
    const u = (x / TILE - Math.floor(x / TILE)) * RES, v = (z / TILE - Math.floor(z / TILE)) * RES, i = u | 0, j = v | 0;
    return cubic(t, SN, j * SN + i, u - i, v - j, 1 / STEP, g);
  }
  h(x, z) { return this.raw(x, z, null); }
  hn(x, z, n) { const h = this.raw(x, z, gr), l = 1 / Math.sqrt(gr[0] * gr[0] + 1 + gr[1] * gr[1]); n[0] = -gr[0] * l; n[1] = l; n[2] = -gr[1] * l; return h; }
  // mask texel: [0] packed trail, [1] rock, [2] fresh-dug / dark soil
  mask(x, z, c) {
    const t = this.masks.get(this.key(x, z)); if (!t) return this.plan ? this.plan(x, z, c) : 0;
    const u = (x / TILE - Math.floor(x / TILE)) * 128 | 0, v = (z / TILE - Math.floor(z / TILE)) * 128 | 0; return t[(v * 128 + u) * 3 + c] / 255;
  }
  spot(x, z) { return Math.round(x * 4) * 32768 + Math.round(z * 4); } // one number for each quarter of a metre
  mu(x, z) { const t = this.mask(x, z, 0), r = this.mask(x, z, 1); return .74 + (.20 + this.pave) * t + .08 * r * (1 - t); }      // loose .74, rock .82, packed .94, dry asphalt and brick 1.14
  crr(x, z) { return .050 - .024 * this.mask(x, z, 0); }
}
