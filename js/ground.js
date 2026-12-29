// Terrain renderer: a quadtree of small grids lifted by height textures that follow the camera, from 12 cm cells underfoot
// to 128 m cells on the horizon. Each level morphs into the next, so there are no cracks and nothing pops.
import * as THREE from 'three'; import { Grid } from './terrain.js';

export class Window2D { // toroidal texture: only the strip that comes into range is filled and uploaded
  constructor(R, n, layers, ch, float, fill) {
    this.R = R; this.n = n; this.ch = ch; this.fill = fill; this.o = Array.from({ length: layers }, () => ({ x: 1e9, z: 1e9 })); this.A = float ? Float32Array : Uint8Array; this.buf = new this.A(n * n * ch);
    const t = this.tex = layers > 1 ? new THREE.DataArrayTexture(new this.A(n * n * layers * ch), n, n, layers) : new THREE.DataTexture(new this.A(n * n * ch), n, n);
    t.format = ch === 1 ? THREE.RedFormat : THREE.RGBAFormat; t.type = float ? THREE.FloatType : THREE.UnsignedByteType; t.minFilter = t.magFilter = float ? THREE.NearestFilter : THREE.LinearFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = false; t.needsUpdate = true; R.initTexture(t); this.layers = layers;
  }
  move(l, x, z) {
    const o = this.o[l], n = this.n, dx = x - o.x, dz = z - o.z; if (!dx && !dz) return false;
    if (Math.abs(dx) >= n || Math.abs(dz) >= n) this.rect(l, x, z, n, n);
    else { if (dx) this.rect(l, dx > 0 ? o.x + n : x, z, Math.abs(dx), n); if (dz) this.rect(l, Math.max(x, o.x), dz > 0 ? o.z + n : z, n - Math.abs(dx), Math.abs(dz)); }
    o.x = x; o.z = z; return true;
  }
  rect(l, x, z, w, h) {
    const n = this.n, m = n - 1, u = x & m, v = z & m; if (u + w > n) { const a = n - u; this.rect(l, x, z, a, h); return this.rect(l, x + a, z, w - a, h); } if (v + h > n) { const a = n - v; this.rect(l, x, z, w, a); return this.rect(l, x, z + a, w, h - a); }
    this.fill(l, x, z, w, h, this.buf); const gl = this.R.getContext(), S = this.R.state, d = this.buf.subarray(0, w * h * this.ch), f = this.ch === 1 ? gl.RED : gl.RGBA, y = this.A === Float32Array ? gl.FLOAT : gl.UNSIGNED_BYTE, T = this.layers > 1 ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D;
    S.activeTexture(gl.TEXTURE0); S.bindTexture(T, this.R.properties.get(this.tex).__webglTexture); S.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); S.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); S.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    if (this.layers > 1) gl.texSubImage3D(T, 0, u, v, l, w, h, 1, f, y, d); else gl.texSubImage2D(T, 0, u, v, w, h, f, y, d);
  }
}
function pyramid(g, k) { // averaged copies, so coarse levels do not alias
  const out = [g]; for (let i = 0; i < k; i++) { const p = out[i], n = p.n >> 1, a = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const o = y * 2 * p.n + x * 2; a[y * n + x] = (p.a[o] + p.a[o + 1] + p.a[o + p.n] + p.a[o + p.n + 1]) * .25; } const q = Object.create(Grid.prototype); q.a = a; q.n = n; q.step = p.step * 2; q.x0 = p.x0 + p.step / 2; q.z0 = p.z0 + p.step / 2; out.push(q); } return out;
}
const smooth = (a, b, v) => { v = (v - a) / (b - a); v = v < 0 ? 0 : v > 1 ? 1 : v; return v * v * (3 - 2 * v); };
const inside = (g, x, z, w) => smooth(0, w, Math.min(x - g.x0, z - g.z0, g.x0 + (g.n - 1) * g.step - x, g.z0 + (g.n - 1) * g.step - z) - g.step * 3);

export class Ground {
  constructor(R, T, { n = 512, cell = 16, levels = 11, s0 = .125, range = 118 } = {}) {
    this.T = T; this.n = n; this.C = cell; this.LV = levels; this.s0 = s0; this.range = Math.min(n / 2 - cell * 2 - 8, range); this.box = new Map(); this.count = 0; this.castDist = 80;
    this.P = { near: pyramid(T.near, 3), mid: pyramid(T.mid, 3), far: pyramid(T.far, 1) };
    this.win = new Window2D(R, n, levels, 1, true, (l, x, z, w, h, out) => { const s = s0 * 2 ** l; for (let j = 0, o = 0; j < h; j++) for (let i = 0; i < w; i++) out[o++] = this.sample((x + i) * s, (z + j) * s, s); });
    const g = this.geo = new THREE.InstancedBufferGeometry(), p = [], ix = []; for (let j = 0; j <= cell; j++) for (let i = 0; i <= cell; i++) p.push(i, 0, j);
    for (let j = 0; j < cell; j++) for (let i = 0; i < cell; i++) { const a = j * (cell + 1) + i, b = a + 1, c = a + cell + 1, d = c + 1; ix.push(a, c, d, a, d, b); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); this.node = new THREE.InstancedBufferAttribute(new Float32Array(4096 * 3), 3).setUsage(THREE.DynamicDrawUsage); g.setAttribute('node', this.node); g.instanceCount = 0; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9);
    this.castGeo = new THREE.InstancedBufferGeometry(); this.castGeo.setAttribute('position', g.attributes.position); this.castGeo.setIndex(g.index); this.cast = new THREE.InstancedBufferAttribute(new Float32Array(512 * 3), 3).setUsage(THREE.DynamicDrawUsage); this.castGeo.setAttribute('node', this.cast); this.castGeo.instanceCount = 0;
    this.u = { tH: { value: this.win.tex }, uGrid: { value: new THREE.Vector4(n, s0, this.range, levels - 1) }, uEye: { value: new THREE.Vector3() } };
  }
  sample(x, z, s) { // height filtered for a grid of spacing s
    const T = this.T, { near, mid, far } = this.P, a = inside(T.near, x, z, 60);
    if (a >= 1 && s <= T.near.step) { // a paved course is drawn by js/city.js, a little above this. So are the rims of its ramps and terraces, or their corners would stick out
      const h = T.h(x, z), m = T.plan ? T.mask(x, z, 0) : 0, g = T.sunk?.get(T.spot(x, z)); if (g < h) return g - .05; return m > .95 || (m > 0 && h - Math.min(T.h(x - .25, z), T.h(x + .25, z), T.h(x, z - .25), T.h(x, z + .25)) > .25) ? h - .35 : h;
    }
    const b = a >= 1 ? 1 : inside(T.mid, x, z, 300), pick = p => p[Math.max(0, Math.min(p.length - 1, Math.round(Math.log2(s / p[0].step))))].at(x, z);
    let h = b < 1 ? pick(far) : 0; if (b > 0) h += b < 1 ? (pick(mid) - h) * b : pick(mid) - h; if (a > 0) h += (pick(near) - h) * a; return h;
  }
  bounds(l, x, z) { const k = (l * 4194304 + (x + 1024)) * 4194304 + z + 1024 * 1024, c = this.box.get(k); if (c) return c; const s = this.s0 * 2 ** l * this.C, st = s / 6; let lo = 1e9, hi = -1e9; for (let j = 0; j <= 6; j++) for (let i = 0; i <= 6; i++) { const h = this.sample(x * s + i * st, z * s + j * st, st); if (h < lo) lo = h; if (h > hi) hi = h; } const m = (hi - lo) * .25 + st * .15 + .3, b = [lo - m, hi + m]; if (this.box.size > 6e4) this.box.clear(); this.box.set(k, b); return b; }
  update(eye, frustum) {
    this.u.uEye.value.copy(eye); for (let l = this.LV - 1; l >= 0; l--) { const s = this.s0 * 2 ** l, q = 8; this.win.move(l, Math.round(eye.x / s / q) * q - this.n / 2, Math.round(eye.z / s / q) * q - this.n / 2); }
    const out = [], box = new THREE.Box3(), C = this.C, rec = (l, x, z) => {
      const S = this.s0 * 2 ** l * C, x0 = x * S, z0 = z * S, d = Math.max(x0 - eye.x, eye.x - x0 - S, z0 - eye.z, eye.z - z0 - S, 0);
      const b = this.bounds(l, x, z); box.min.set(x0, b[0], z0); box.max.set(x0 + S, b[1], z0 + S); if (!frustum.intersectsBox(box)) return;
      if (l > 0 && d < this.range * this.s0 * 2 ** (l - 1)) { for (let k = 0; k < 4; k++) rec(l - 1, x * 2 + (k & 1), z * 2 + (k >> 1)); return; } out.push(d, x * C, z * C, l);
    };
    const t = this.LV - 1, S = this.s0 * 2 ** t * C, r = this.range * this.s0 * 2 ** t; for (let z = Math.floor((eye.z - r) / S); z <= (eye.z + r) / S; z++) for (let x = Math.floor((eye.x - r) / S); x <= (eye.x + r) / S; x++) rec(t, x, z);
    const n = Math.min(4096, out.length / 4), id = Array.from({ length: n }, (_, i) => i * 4).sort((a, b) => out[a] - out[b]), a = this.node.array; for (let i = 0; i < n; i++) { const o = id[i]; a[i * 3] = out[o + 1]; a[i * 3 + 1] = out[o + 2]; a[i * 3 + 2] = out[o + 3]; }
    this.node.clearUpdateRanges(); this.node.addUpdateRange(0, n * 3); this.node.needsUpdate = true; this.geo.instanceCount = n; this.count = n;
    const c = this.cast.array; let k = 0; const near = (l, x, z) => { const S = this.s0 * 2 ** l * C, d = Math.max(x * S - eye.x, eye.x - x * S - S, z * S - eye.z, eye.z - z * S - S, 0); if (d > this.castDist || k >= 512) return; if (l > 1 && d < this.range * .32 * this.s0 * 2 ** (l - 1)) { for (let q = 0; q < 4; q++) near(l - 1, x * 2 + (q & 1), z * 2 + (q >> 1)); return; } c[k * 3] = x * C; c[k * 3 + 1] = z * C; c[k++ * 3 + 2] = l; };
    const w = 6, W = this.s0 * 2 ** w * C; for (let z = Math.floor((eye.z - this.castDist) / W); z <= (eye.z + this.castDist) / W; z++) for (let x = Math.floor((eye.x - this.castDist) / W); x <= (eye.x + this.castDist) / W; x++) near(w, x, z); this.cast.needsUpdate = true; this.castGeo.instanceCount = k;
  }
}
export const GROUND_VERT = { // shared by the visible and the shadow material
  pars: `uniform highp sampler2DArray tH; uniform vec4 uGrid; uniform vec3 uEye; attribute vec3 node; varying vec3 vWp;
float hAt(ivec2 p, int l) { int m = int(uGrid.x) - 1; return texelFetch(tH, ivec3(p & m, l), 0).r; }`,
  begin: `int lv = int(node.z); ivec2 gi = ivec2(node.xy + position.xz); float gs = uGrid.y * exp2(node.z); vec3 transformed = vec3(float(gi.x) * gs, hAt(gi, lv), float(gi.y) * gs);
vec2 ed = abs(transformed.xz - uEye.xz) / (gs * uGrid.z); float mo = smoothstep(.72, .985, max(ed.x, ed.y)); if (mo > 0. && node.z < uGrid.w) { ivec2 od = gi & 1; transformed.y = mix(transformed.y, .5 * (hAt((gi - od) / 2, lv + 1) + hAt((gi + od) / 2, lv + 1)), mo); } vWp = transformed;`,
};
