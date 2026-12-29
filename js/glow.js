// The light that streets and walls give back to each other. A grid of heights, one metre apart, is walked outwards from a spot in several directions: whatever rises above the horizon so far is seen from there,
// and shines in its own colour, strongly where the sun reaches it. What is left above the horizon is sky.
const D = [1.2, 2, 3, 4.3, 6, 8.2, 11, 15, 20, 27, 36, 48, 64, 85, 112], F = e => e / 2 + Math.sin(2 * e) / 4;
export class Glow {
  constructor(g, H, sun, sunny) { // g: the grid (n, x0, z0), H: height of whatever stands on each cell, sun: unit vector towards it, sunny: how much stronger than the whole sky the sun is, for red, green and blue
    const n = this.n = g.n, S = this.S = new Float32Array(n * n), ax = Math.abs(sun.x) > Math.abs(sun.z), a = ax ? sun.x : sun.z, b = ax ? sun.z : sun.x, q = b / Math.abs(a), drop = sun.y / Math.abs(a), dir = Math.sign(a); Object.assign(this, { g, H, sun, sunny, hue: new Uint8Array(n * n), pal: [[.21, .19, .165]] });
    for (let k = 0; k < n; k++) { // the height above which a cell lies in the sun: handed on from cell to cell, away from the sun
      const i = dir > 0 ? n - 1 - k : k, p = i + dir; for (let j = 0; j < n; j++) { const c = ax ? j * n + i : i * n + j; if (p < 0 || p >= n) { S[c] = -1e3; continue; } const f = j + q, j0 = Math.max(0, Math.min(n - 2, Math.floor(f))), u = Math.max(0, Math.min(1, f - j0)), A = ax ? j0 * n + p : p * n + j0, B = A + (ax ? n : 1); S[c] = Math.max(S[A] * (1 - u) + S[B] * u, H[A] * (1 - u) + H[B] * u) - drop; }
    }
  }
  // out: share of sky, then red, green, blue given back; 1 is what an open place gets from the whole sky. nx, nz: which way a wall faces; without them a spot on the ground, facing up
  look(x, y, z, nx, nz, out, K = 9) {
    const { H, S, sun, sunny, hue, pal, n } = this, x0 = this.g.x0 - .5, z0 = this.g.z0 - .5, wall = nx !== undefined, a0 = wall ? Math.atan2(nz, nx) : 0, W = wall ? F : e => { const s = Math.sin(Math.max(e, 0)); return s * s; }; let sky = 0, r = 0, g = 0, b = 0, all = 0;
    for (let k = 0; k < K; k++) {
      const f = wall ? ((k + .5) / K - .5) * 2.9 : (k + .5) / K * 6.2832, dx = Math.cos(a0 + f), dz = Math.sin(a0 + f), cw = wall ? Math.cos(f) : 1; let m = wall ? -1.5707 : 0, t = wall ? -1e9 : 0, h0 = y - 1, c0 = -1; all += cw; // m: the horizon so far, t: its tangent
      const back = Math.max(0, -(dx * sun.x + dz * sun.z));
      for (const d of D) { const i = x + dx * d - x0 | 0, j = z + dz * d - z0 | 0; if (i < 0 || j < 0 || i >= n || j >= n) break; const c = j * n + i, h = H[c]; if (h - y > t * d) { const e = Math.atan((h - y) / d), w = (W(e) - W(m)) * cw; let l; const p = pal[hue[c]]; if (h - h0 > 1.2) { const low = y + t * d, foot = Math.max(low, h0), lit = Math.min(1, Math.max(0, (h - Math.max(foot, S[c0 < 0 ? c : c0])) / Math.max(h - foot, .1))); l = lit * back; } else l = h > S[c] - .3 ? sun.y : 0; r += w * p[0] * (sunny[0] * l + .5); g += w * p[1] * (sunny[1] * l + .5); b += w * p[2] * (sunny[2] * l + .5); m = e; t = (h - y) / d; } h0 = h; c0 = c; }
      sky += (W(1.5707) - W(m)) * cw;
    }
    const s = (wall ? 2 / Math.PI / .86 : 1) / all; out[0] = sky * s; out[1] = r * s; out[2] = g * s; out[3] = b * s; return out;
  }
}
