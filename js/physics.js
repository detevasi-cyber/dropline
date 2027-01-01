// Downhill bike + rider. Two rigid bodies (bike, rider) joined by the rider's arms and legs,
// two sprung wheels, slip-based tyres. SI units, 1 kHz fixed step.
// World: x east, y up, z south. Bike local: x forward, y up, z right, origin at the bottom bracket.
// Angular momentum is the state (not angular velocity), so it is conserved in the air by construction:
// tuck and you spin faster, brake a spinning wheel and the nose drops.

const G = 9.81, RHO = 1.2;
const HA = 63 * Math.PI / 180;               // head angle
export const BIKE = {
  R: 0.3725,                                  // 29 x 2.5 wheel radius
  wheels: [                                   // hub at full extension, compression direction (both relative to BB)
    { x: -0.437, y: -0.05, ax: -0.10, ay: 0.995, travel: 0.200, k1: 8200, k3: 1.5e5, cc: 480, cr: 700, s0: 0, fr: 0, zone: 0.018 },
    { x: 0.849, y: -0.025, ax: -Math.cos(HA), ay: Math.sin(HA), travel: 0.200, k1: 7200, k3: 1.5e5, cc: 430, cr: 615, s0: 0, fr: 0, zone: 0.018 },
  ],                                          // cr: how the wheel is held back when it comes out again. Race bikes come out with 900 to 1500 mm/s (95 of 100 moments, telemetry by BYB and Motion Instruments), these with about 900. s0: where the travel starts, so that a bike with less of it stands just as high; fr: friction of cheap seals; zone: length of the rubber bumper at the end
  mb: 17.5, com: [0.12, 0.20],                // bike mass incl. wheels, centre of mass from BB
  Ib: [1.1, 2.5, 2.3],                        // roll, yaw, pitch inertia (wheels as point masses)
  mu: 3.4, Iw: 0.20,                          // unsprung mass per end, wheel spin inertia
  kt: 75e3, ct: 260,                          // tyre radial stiffness and damping (about 1.8 bar)
  mr: 82,                                     // rider in full kit
  stop: 1, firm: 1, land: 9,                  // brakes against the strongest, stiffness of frame and fork against the best, hardest landing it forgives (m/s). js/parts.js sets all of this for a bike someone built
  power: 1250,                                // a racer's sprint out of a corner, watts; the legs spin out between 56 and 70 km/h
  legs: 1,                                    // how much harder and faster they push than that
  grip: 1,                                    // how much more the tyres hold than others. Whatever goes beyond 1 acts on bike and rider together and not at the ground, so that a bike with double grip brakes, pulls and corners twice as hard and still leans, dives and balances like any other
  neutral: [0.06, 0.93], crouch: 0.60, extend: 1.12,
  Iopen: [9.0, 3.4, 9.5], Ituck: [5.2, 2.8, 5.0],
  legF: 5200,                                 // most the arms and legs can push, N
};
const B = BIKE, HAx = -Math.cos(HA), HAy = Math.sin(HA);

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const approach = (v, t, d) => v < t ? Math.min(v + d, t) : Math.max(v - d, t);
const smooth = (a, b, x) => (x = clamp((x - a) / (b - a), 0, 1)) * x * (3 - 2 * x);

function mat(q, m) { // quaternion -> columns: m[0..2]=x axis, m[3..5]=y axis, m[6..8]=z axis
  const [x, y, z, w] = q, x2 = x + x, y2 = y + y, z2 = z + z;
  m[0] = 1 - y * y2 - z * z2; m[1] = x * y2 + w * z2; m[2] = x * z2 - w * y2;
  m[3] = x * y2 - w * z2; m[4] = 1 - x * x2 - z * z2; m[5] = y * z2 + w * x2;
  m[6] = x * z2 + w * y2; m[7] = y * z2 - w * x2; m[8] = 1 - x * x2 - y * y2;
}
function spin(q, w, dt) { // integrate orientation by angular velocity
  const hx = w[0] * dt * .5, hy = w[1] * dt * .5, hz = w[2] * dt * .5, [x, y, z, s] = q;
  q[0] = x + hx * s + hy * z - hz * y; q[1] = y + hy * s + hz * x - hx * z;
  q[2] = z + hz * s + hx * y - hy * x; q[3] = s - hx * x - hy * y - hz * z;
  const n = 1 / Math.hypot(q[0], q[1], q[2], q[3]); q[0] *= n; q[1] *= n; q[2] *= n; q[3] *= n;
}
function spinBy(q, x, y, z, a) { // turn an orientation by the angle a about a world axis of length 1
  const s = Math.sin(a / 2), c = Math.cos(a / 2), [u, v, w, o] = q; x *= s; y *= s; z *= s; q[0] = c * u + x * o + y * w - z * v; q[1] = c * v + y * o + z * u - x * w; q[2] = c * w + z * o + x * v - y * u; q[3] = c * o - x * u - y * v - z * w;
}
function omega(L, m, I, out) { // world L -> world angular velocity through a body-frame diagonal inertia
  const a = (L[0] * m[0] + L[1] * m[1] + L[2] * m[2]) / I[0], b = (L[0] * m[3] + L[1] * m[4] + L[2] * m[5]) / I[1],
    c = (L[0] * m[6] + L[1] * m[7] + L[2] * m[8]) / I[2];
  out[0] = a * m[0] + b * m[3] + c * m[6]; out[1] = a * m[1] + b * m[4] + c * m[7]; out[2] = a * m[2] + b * m[5] + c * m[8];
}
export function lookQuat(f, u) { // orientation with x along f and y as close to u as possible
  let n = 1 / Math.hypot(...f); const x = [f[0] * n, f[1] * n, f[2] * n];
  let z = [x[1] * u[2] - x[2] * u[1], x[2] * u[0] - x[0] * u[2], x[0] * u[1] - x[1] * u[0]];
  n = 1 / (Math.hypot(...z) || 1); z = z.map(v => v * n);
  const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
  const t = x[0] + y[1] + z[2]; let q;
  if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = [(y[2] - z[1]) / s, (z[0] - x[2]) / s, (x[1] - y[0]) / s, s / 4]; }
  else if (x[0] > y[1] && x[0] > z[2]) { const s = Math.sqrt(1 + x[0] - y[1] - z[2]) * 2; q = [s / 4, (y[0] + x[1]) / s, (z[0] + x[2]) / s, (y[2] - z[1]) / s]; }
  else if (y[1] > z[2]) { const s = Math.sqrt(1 + y[1] - x[0] - z[2]) * 2; q = [(y[0] + x[1]) / s, s / 4, (z[1] + y[2]) / s, (z[0] - x[2]) / s]; }
  else { const s = Math.sqrt(1 + z[2] - x[0] - y[1]) * 2; q = [(z[0] + x[2]) / s, (z[1] + y[2]) / s, s / 4, (x[1] - y[0]) / s]; }
  return q;
}
// rotation vector (world) that turns q into t, short way round
function rotErr(t, q, out) {
  const [a, b, c, d] = t, x = -q[0], y = -q[1], z = -q[2], w = q[3];
  let ex = d * x + a * w + b * z - c * y, ey = d * y + b * w + c * x - a * z, ez = d * z + c * w + a * y - b * x, ew = d * w - a * x - b * y - c * z;
  if (ew < 0) { ex = -ex; ey = -ey; ez = -ez; ew = -ew; }
  const s = Math.hypot(ex, ey, ez), k = s < 1e-6 ? 2 : 2 * Math.atan2(s, ew) / s;
  out[0] = ex * k; out[1] = ey * k; out[2] = ez * k;
}

const m = new Float64Array(9), mr = new Float64Array(9), nrm = [0, 1, 0], tv = [0, 0, 0], ev = [0, 0, 0];

// Free rigid-body flight: which angular momentum (constant in the air) takes orientation q0 to q1 in time T with a full turn on the way?
// Solved by shooting: guess, fly it, correct. I: inertia of the pair about its own axes [roll, yaw, pitch];
// h: spin of the wheels, a gyroscope lying across the bike that is worth over half the momentum of a 360.
const pm = new Float64Array(9), pw = [0, 0, 0], pe = [0, 0, 0], pq = [0, 0, 0, 1];
const pL = [0, 0, 0];
function fly(q0, L, I, T, q1, h, out, path) { const n = 36, dt = T / n; for (let i = 0; i < 4; i++) pq[i] = q0[i]; for (let k = 0; k < n; k++) { if (path) path.push([...pq]); mat(pq, pm); pL[0] = L[0] - pm[6] * h; pL[1] = L[1] - pm[7] * h; pL[2] = L[2] - pm[8] * h; omega(pL, pm, I, pw); spin(pq, pw, dt); } if (path) path.push([...pq]); rotErr(q1, pq, pe); out[0] = pe[0]; out[1] = pe[1]; out[2] = pe[2]; }
const blend = (a, b, t) => { const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1, q = a.map((v, i) => v * (1 - t) + b[i] * t * s), n = 1 / Math.hypot(...q); return q.map(v => v * n); };
export function planTurn(q0, q1, I, T, guess, hw = 0) {
  const L = [...guess], e = [0, 0, 0], d = [0, 0, 0], J = new Float64Array(9); let best = null, bn = 1e9;
  for (let it = 0; it < 7; it++) {
    fly(q0, L, I, T, q1, hw, e); const n = Math.hypot(...e); if (n < bn) { bn = n; best = [...L]; } if (n < .03) break;
    for (let k = 0; k < 3; k++) { const s = L[k]; L[k] += .6; fly(q0, L, I, T, q1, hw, d); L[k] = s; for (let i = 0; i < 3; i++) J[i * 3 + k] = (d[i] - e[i]) / .6; }
    for (let i = 0; i < 3; i++) J[i * 4] += (J[i * 4] < 0 ? -1 : 1) * 1e-4; const [a, b, c, f, g, h, l, m, o] = J, D = a * (g * o - h * m) - b * (f * o - h * l) + c * (f * m - g * l); if (Math.abs(D) < 1e-9) break;
    const x = -((g * o - h * m) * e[0] + (c * m - b * o) * e[1] + (b * h - c * g) * e[2]) / D, y = -((h * l - f * o) * e[0] + (a * o - c * l) * e[1] + (c * f - a * h) * e[2]) / D, z = -((f * m - g * l) * e[0] + (b * l - a * m) * e[1] + (a * g - b * f) * e[2]) / D, r = Math.min(1, 9 / (Math.hypot(x, y, z) || 1)); L[0] += x * r; L[1] += y * r; L[2] += z * r;
  }
  const path = []; fly(q0, best, I, T, q1, hw, e, path); return { L: best, err: bn, path };
}

export class Rider {
  // terrain: { h(x,z), hn(x,z,n) -> height and fills normal, mu(x,z) -> grip }
  constructor(terrain) {
    this.T = terrain;
    this.in = { steer: 0, kff: 0, pedal: 0, brake: 0, crouch: false, flip: 0, spin: 0, whip: 0, lift: 0, off: 0 }; // lift: pull the front wheel up and ride on the rear one. off: hands off the bar
    this.assist = true; this.time = 0;
    this.aidLand = this.aidBrake = false;       // what players can switch on and off in the settings. Both only trim what they do themselves: neither pedals, brakes or jumps for them
    this.x = [0, 0, 0]; this.v = [0, 0, 0]; this.q = [0, 0, 0, 1]; this.L = [0, 0, 0]; this.w = [0, 0, 0];      // bike
    this.rx = [0, 0, 0]; this.rv = [0, 0, 0]; this.rq = [0, 0, 0, 1]; this.rL = [0, 0, 0]; this.rw = [0, 0, 0]; // rider
    this.Ir = [...B.Iopen];
    this.work = { frame: 0, fork: 0, shock: 0, brakes: 0 };                                                    // what the parts went through since this rider set off, in joules: js/wear.js makes a service of it
    this.wh = B.wheels.map(() => ({ s: 0.06, vs: 0, om: 0, ang: 0, zx: 0, zy: 0, N: 0, on: false, slip: 0, ease: 1, fx: 0, fy: 0, p: [0, 0, 0], n: [0, 1, 0], hub: [0, 0, 0] }));
    this.reset([0, 0, 0], [1, 0, 0]);
  }
  reset(pos, dir, speed = 0) {
    const n = [0, 1, 0], y = this.T.hn(pos[0], pos[2], n);
    const d = dir[0] * n[0] + dir[1] * n[1] + dir[2] * n[2], f = [dir[0] - n[0] * d, dir[1] - n[1] * d, dir[2] - n[2] * d];
    this.q = lookQuat(f, n); this.rq = [...this.q]; mat(this.q, m);
    const bb = [pos[0] + n[0] * .351, y + n[1] * .351, pos[2] + n[2] * .351], o = (a, b) => [0, 1, 2].map(i => bb[i] + m[i] * a + m[3 + i] * b);
    this.x = o(B.com[0], B.com[1]); this.rx = o(B.neutral[0], B.neutral[1] - .085);
    this.v = [m[0] * speed, m[1] * speed, m[2] * speed]; this.rv = [...this.v];
    this.L = [0, 0, 0]; this.rL = [0, 0, 0]; this.w = [0, 0, 0]; this.rw = [0, 0, 0]; this.Ir = [...B.Iopen];
    for (const [i, w] of this.wh.entries()) Object.assign(w, { s: i ? .05 : .066, vs: 0, om: speed / B.R, zx: 0, zy: 0, N: 0, on: false, slip: 0, fx: 0, fy: 0 });
    for (const w of this.wh) for (let k = 0; k < 3; k++) this.L[k] -= m[6 + k] * B.Iw * w.om;
    this.st = 0; this.del = 0; this.tgt = [...B.neutral, 0]; this.pop = 0; this.held = 0; this.air = 0; this.airT = 0; this.gf = 0;
    this.pred = null; this.trick = null; this.crash = null; this.gload = 1; this.peakG = 1; this.landing = null; this.contact = 1; this.rot = [0, 0, 0]; this.lean = 0;
    this.tipped = 0; this.ge = G; this.bk = 0; this.up0 = 0; this.sl = 0; this.cast = 0; this.iL = 0; this.hop = false; this.am = 0; this.whipped = 0; this.short = 0; this.calm = 0; this.manual = 0; this.aim = 0; this.low = 1; this.ft = 0; this.help = 0; this.bend = 0; this.dab = 0; this.tucked = 0; this.free = 0; this.offT = 0;
  }
  get speed() { return Math.hypot(this.rv[0], this.rv[1], this.rv[2]); }

  // Where and how the ballistic path meets the ground: airtime, landing point, landing normal.
  predict() {
    const M = B.mb + B.mr, c = [0, 1, 2].map(i => (this.x[i] * B.mb + this.rx[i] * B.mr) / M), v = [0, 1, 2].map(i => (this.v[i] * B.mb + this.rv[i] * B.mr) / M);
    const dt = 0.03, c0 = c[1] - this.T.h(c[0], c[2]); let x = c[0], y = c[1], z = c[2], vy = v[1], t = 0, free = this.air > .03;
    for (let i = 0; i < 160; i++) {
      const g0 = y - this.T.h(x, z); x += v[0] * dt; z += v[2] * dt; vy -= G * dt; y += vy * dt; t += dt;
      const g1 = y - this.T.h(x, z); if (g1 > Math.max(1.15, c0 + .15)) free = true;              // the ground has dropped away
      if (free ? g1 < 1.0 && g1 < g0 : t > .35) { if (!free) t = 0; break; }
    }
    // slope over a bike length ahead of touchdown, not at a single point
    const l = Math.hypot(v[0], v[2]) || 1, dx = l > 1 ? v[0] / l : m[0], dz = l > 1 ? v[2] / l : m[2], T = this.T;
    const al = (T.h(x + dx * 2.2, z + dz * 2.2) - T.h(x + dx * .2, z + dz * .2)) / 2, ac = T.h(x + dx * .9 - dz * .5, z + dz * .9 + dx * .5) - T.h(x + dx * .9 + dz * .5, z + dz * .9 - dx * .5);
    const n = [-al * dx + ac * dz, 1, -al * dz - ac * dx], k = 1 / Math.hypot(...n); n[0] *= k; n[1] *= k; n[2] *= k;
    return { t, x, z, n, v: [v[0], vy, v[2]] };
  }

  step(dt) {
    const T = this.T, I = this.in, x = this.x, v = this.v, q = this.q, L = this.L, w = this.w, rx = this.rx, rv = this.rv, rL = this.rL, rw = this.rw;
    this.time += dt;
    mat(q, m); mat(this.rq, mr);
    const fx = m[0], fy = m[1], fz = m[2], ux = m[3], uy = m[4], uz = m[5], sx = m[6], sy = m[7], sz = m[8];
    // spin angular momentum of the wheels is part of L; the frame turns with what is left
    const hs = B.Iw * (this.wh[0].om + this.wh[1].om);
    tv[0] = L[0] + sx * hs; tv[1] = L[1] + sy * hs; tv[2] = L[2] + sz * hs; omega(tv, m, B.Ib, w); omega(rL, mr, this.Ir, rw);
    const bx = x[0] - fx * B.com[0] - ux * B.com[1], by = x[1] - fy * B.com[0] - uy * B.com[1], bz = x[2] - fz * B.com[0] - uz * B.com[1]; // BB
    const vf = v[0] * fx + v[1] * fy + v[2] * fz, sp = Math.hypot(v[0], v[1], v[2]);
    const grounded = this.wh[0].on || this.wh[1].on, crashed = !!this.crash, riding = grounded || (this.air < .16 && this.hop);   // riding: on the ground or skipping over it for a moment
    let Fx = 0, Fy = -B.mb * G, Fz = 0, Tx = 0, Ty = 0, Tz = 0;           // on bike, about its centre of mass
    let RFx = 0, RFy = -B.mr * G, RFz = 0, RTx = 0, RTy = 0, RTz = 0;     // on rider

    // ---- inputs, at the rate a person can move
    if (this.pop > 0 && grounded && !(this.wh[0].N > 25 && this.wh[1].N > 25)) this.pop = 0; // with the front wheel over the edge a push only throws the nose down: too late, let it go
    const popping = this.pop > 0;
    this.st = approach(this.st, I.steer, dt * (Math.sign(I.steer) === Math.sign(this.st) || !this.st ? 3.6 : 7));
    if (!I.flip && !I.spin) this.spent = false;      // one trick per press
    if (I.crouch) this.held = Math.min(this.held + dt, .35);
    else if (this.held > 0) { this.pop = .22; this.popK = .45 + this.held / .35 * .55; this.held = 0; }
    if (popping) this.pop -= dt;

    // ---- air / ground bookkeeping
    if (grounded) {
      if (this.air > .12) {
        const n = this.wh[0].on ? this.wh[0].n : this.wh[1].n, vn = -(rv[0] * n[0] + rv[1] * n[1] + rv[2] * n[2]); this.work.frame += vn * vn * (B.mb + B.mr) / 2;
        this.landing = { t: this.time, air: this.airT, rot: [...this.rot], trick: this.trick, vn, short: this.short, hands: this.offT > .12 }; if (this.trick) { this.spent = true; this.calm = this.time + 1; } this.trick = null;
        if (vn > B.land) this.fail(n[1] < .5 ? 'Came up short' : 'Too heavy: landed flat');       // like a 4 m drop to flat ground
      }
      this.air = 0; this.airT = 0; this.rot[0] = this.rot[1] = this.rot[2] = 0; this.whipped = 0;
    } else {
      this.air += dt; this.airT = this.air; if (this.air < .02) this.hop = !(this.pred && this.pred.t > .3) && !(this.pop > 0);
      this.rot[0] += (rw[0] * sx + rw[1] * sy + rw[2] * sz) * dt; this.rot[1] += (rw[0] * ux + rw[1] * uy + rw[2] * uz) * dt; this.rot[2] += (rw[0] * fx + rw[1] * fy + rw[2] * fz) * dt;
    }
    this.contact += ((grounded ? 1 : 0) - this.contact) * Math.min(1, dt * 18);

    // ---- frame of balance: r0 horizontal right, u0 square to it and to the bike's length. Lean is measured here, so it holds on a 50 degree slab too.
    let hr = Math.hypot(fx, fz) || 1e-6; const hx = fx / hr, hz = fz / hr, r0x = -hz, r0z = hx, u0x = -r0z * fy, u0y = r0z * fx - r0x * fz, u0z = r0x * fy;
    const wN = this.wh[0].N > this.wh[1].N ? this.wh[0] : this.wh[1], mu = T.mu(x[0], x[2]), vh = v[0] * hx + v[2] * hz, v2 = Math.max(vh * vh, 1);
    this.ge += ((grounded ? clamp(this.up0 / (B.mb + B.mr), .35 * G, 2.6 * G) : G * Math.max(u0y, .4)) - this.ge) * Math.min(1, dt * 9); const ge = this.ge;     // weight felt, m/s2
    const bank = riding ? Math.atan2(wN.n[0] * r0x + wN.n[2] * r0z, wN.n[0] * u0x + wN.n[1] * u0y + wN.n[2] * u0z) : 0; this.bk += (bank - this.bk) * Math.min(1, dt * 14); const bk = this.bk;  // >0 pushes right
    // ---- steering: the curve asked for, limited by grip and by the bank under the tyres
    const hold = Math.atan(mu * .64), more = B.grip - 1, cb = Math.cos(bk), sb = Math.sin(bk), pull = (a, s) => ge * (Math.tan(a) + more * cb * (Math.tan(a) * cb - s * sb)), /* sideways pull of a bike that leans by a on this bank */ aR = pull(clamp(bk + hold, .08, 1.18), 1), aL = pull(clamp(hold - bk, .08, 1.18), -1), kMax = .40, kR = Math.min(kMax, aR / v2), kL = Math.min(kMax, aL / v2);
    const kap = clamp((this.st >= 0 ? this.st * kR : this.st * kL) * (this.aidBrake ? 1 - .28 * I.brake : 1) + I.kff, -kL, kR), leanT = riding ? clamp(Math.atan((vh * vh * kap / Math.max(ge, .8 * G * u0y) + more * sb * cb) / (1 + more * cb * cb)), -1.1, 1.1) : 0;
    this.leanT = leanT;
    // the fork trails like a caster: the wheel follows its own path over the ground and the rider adds only the slip the turn needs.
    // the turn itself comes from the lean: hold the curve that balances it, with a touch of countersteer to change it
    const qF = this.wh[1].hub, q0 = qF[0] - x[0], q1 = qF[1] - x[1], q2 = qF[2] - x[2], pvx = v[0] + w[1] * q2 - w[2] * q1, pvy = v[1] + w[2] * q0 - w[0] * q2, pvz = v[2] + w[0] * q1 - w[1] * q0;
    const cast = Math.atan2(pvx * r0x + pvz * r0z, Math.max(pvx * fx + pvy * fy + pvz * fz, .5)), vf2 = Math.max(vf * vf, 1), fast = clamp((vf - 1.2) / 1.3, 0, 1), le = leanT - this.lean;
    const kS = clamp((pull(clamp(this.lean, -1.2, 1.2), 1) - 3 * le) / vf2, -kMax, kMax), slipT = .074 * (Math.tan(clamp(this.lean - bk, -.75, .75)) - 3 * le / ge) + .06 * (vf * kS + w[0] * u0x + w[1] * u0y + w[2] * u0z);
    const beta = Math.atan2(v[0] * r0x + v[2] * r0z, Math.max(vf, 1));                                                                                          // sliding: point the bike back where it is going
    this.sl = approach(this.sl, clamp(slipT + .28 * (beta - .35 * kS), -.13, .13), dt * 2.4); this.cast += (cast - this.cast) * Math.min(1, dt * 140);
    const delT = riding ? clamp(lerp(Math.atan(1.27 * kap) * (vf < -.3 ? -1 : 1), this.cast + this.sl, fast), -.65, .65) : this.st * .25 * (I.whip ? 0 : 1);
    this.del = approach(this.del, delT, dt * (riding ? lerp(7, 30, fast) : 7));

    // ---- wheels
    const cd = Math.cos(this.del), sd = -Math.sin(this.del);     // right steer = negative rotation about the up-pointing steering axis
    const kxA = fx * HAx + ux * HAy, kyA = fy * HAx + uy * HAy, kzA = fz * HAx + uz * HAy;
    let cfx = 0, cfy = 0, cfz = 0, minN = 1e9, exx = 0, exy = 0, exz = 0; const bite = more ? 1.2 : 1; /* that bike brakes a little closer to the limit of its tyres, to make up for the moment it takes to grab */
    this.gf = 0;
    for (let i = 0; i < 2; i++) {
      const c = B.wheels[i], W = this.wh[i];
      const lx = c.x + c.ax * W.s, ly = c.y + c.ay * W.s;
      const Hx = bx + fx * lx + ux * ly, Hy = by + fy * lx + uy * ly, Hz = bz + fz * lx + uz * ly;
      W.hub[0] = Hx; W.hub[1] = Hy; W.hub[2] = Hz;
      let ax = sx, ay = sy, az = sz;                              // axle, pointing right
      if (i && this.del) {                                         // rotate about steering axis (Rodrigues)
        const d = (kxA * sx + kyA * sy + kzA * sz) * (1 - cd);
        ax = sx * cd + (kyA * sz - kzA * sy) * sd + kxA * d; ay = sy * cd + (kzA * sx - kxA * sz) * sd + kyA * d; az = sz * cd + (kxA * sy - kyA * sx) * sd + kzA * d;
      }
      // tyre as radial springs: sample the arc facing the ground, load-weight the contact
      const h0 = T.hn(Hx, Hz, nrm);
      let pen = 0, sw = 0, px = 0, py = 0, pz = 0, nx = 0, ny = 0, nz = 0;
      if (Hy - h0 < 1.2) {
        let dn = nrm[0] * ax + nrm[1] * ay + nrm[2] * az;
        let dx = -nrm[0] + ax * dn, dy = -nrm[1] + ay * dn, dz = -nrm[2] + az * dn; const dl = 1 / (Math.hypot(dx, dy, dz) || 1); dx *= dl; dy *= dl; dz *= dl;
        const ex = ay * dz - az * dy, ey = az * dx - ax * dz, ez = ax * dy - ay * dx;
        for (let k = -6; k <= 6; k++) {
          const a = k * .22, ca = Math.cos(a) * B.R, sa = Math.sin(a) * B.R;
          const X = Hx + dx * ca + ex * sa, Y = Hy + dy * ca + ey * sa, Z = Hz + dz * ca + ez * sa, h = T.hn(X, Z, nrm), p = (h - Y) * nrm[1];
          if (p > 0) { sw += p; px += X * p; py += (Y + p * nrm[1]) * p; pz += Z * p; nx += nrm[0] * p; ny += nrm[1] * p; nz += nrm[2] * p; if (p > pen) pen = p; }
        }
      }
      const wasOn = W.on; W.on = pen > 0;
      const wax = fx * c.ax + ux * c.ay, way = fy * c.ax + uy * c.ay, waz = fz * c.ax + uz * c.ay;       // compression axis, world
      // suspension
      const u = W.s - c.s0; let fs = c.k1 * u + c.k3 * u * u * u; const vs = W.vs, av = Math.abs(vs), f0 = fs;
      fs += vs > 0 ? c.cc * (av < .4 ? vs : .4 + (vs - .4) * .42) : c.cr * (av < .6 ? vs : -.6 + (vs + .6) * .6);
      if (c.fr) fs += c.fr * clamp(vs / .06, -1, 1);
      this.work[i ? 'fork' : 'shock'] += (fs - f0) * vs * dt;                                             // the damper turns it into heat
      if (u > c.travel - c.zone) fs += 1.6e5 * (u - c.travel + c.zone) + 900 * vs;                        // bottom-out bumper
      if (u < 0) fs += 9e4 * u + 500 * vs;                                                                // top-out
      let Fa = 0; W.fx = W.fy = 0;
      if (W.on) {
        const k = 1 / sw; px *= k; py *= k; pz *= k; const nl = 1 / Math.hypot(nx, ny, nz); nx *= nl; ny *= nl; nz *= nl;
        W.p[0] = px; W.p[1] = py; W.p[2] = pz; W.n[0] = nx; W.n[1] = ny; W.n[2] = nz;
        const rX = px - x[0], rY = py - x[1], rZ = pz - x[2], hX = Hx - x[0], hY = Hy - x[1], hZ = Hz - x[2];
        const vhx = v[0] + w[1] * hZ - w[2] * hY + wax * vs, vhy = v[1] + w[2] * hX - w[0] * hZ + way * vs, vhz = v[2] + w[0] * hY - w[1] * hX + waz * vs;
        const vcx = v[0] + w[1] * rZ - w[2] * rY + wax * vs, vcy = v[1] + w[2] * rX - w[0] * rZ + way * vs, vcz = v[2] + w[0] * rY - w[1] * rX + waz * vs;
        const vn = vhx * nx + vhy * ny + vhz * nz;
        const N = clamp(B.kt * pen - B.ct * vn, 0, 26e3); W.N = N;
        let tx = ny * az - nz * ay, ty = nz * ax - nx * az, tz = nx * ay - ny * ax; const tl = 1 / (Math.hypot(tx, ty, tz) || 1); tx *= tl; ty *= tl; tz *= tl;
        const gx = ty * nz - tz * ny, gy = tz * nx - tx * nz, gz = tx * ny - ty * nx;                      // lateral, right
        const vl = vhx * tx + vhy * ty + vhz * tz, sX = vl - W.om * B.R, sY = vcx * gx + vcy * gy + vcz * gz;
        // tyre deflection with relaxation length; saturates at the friction limit
        const roll = Math.max(Math.abs(vl), Math.abs(W.om * B.R)), kk = 62e3 * B.firm * B.grip * Math.pow(clamp(N / 500, .25, 6), .75), m0 = T.mu(px, pz) * B.grip, sig = .10;
        if (!wasOn) W.zx = W.zy = 0;
        W.zx += (sX - roll / sig * W.zx) * dt; W.zy += (sY - roll / sig * W.zy) * dt;
        const slide = Math.hypot(sX, sY), lim = m0 * N * (1 - .22 * Math.min(1, slide / 4)); W.slip = slide;
        let f1 = -kk * W.zx - 90 * sX, f2 = -kk * W.zy - 90 * sY; const fm = Math.hypot(f1, f2);
        if (fm > lim) { const s = lim / fm; f1 *= s; f2 *= s; const zs = Math.min(1, lim / (kk * Math.hypot(W.zx, W.zy) + 1e-6)); W.zx *= zs; W.zy *= zs; }
        W.fx = f1; W.fy = f2; W.tq = -f1 * B.R; if (more) { const e = 1 - 1 / B.grip / bite, h = more / B.grip; exx += tx * f1 * e + gx * f2 * h; exy += ty * f1 * e + gy * f2 * h; exz += tz * f1 * e + gz * f2 * h; f1 *= 1 - e; f2 *= 1 - h; }
        const rr = -(T.crr ? T.crr(px, pz) : .028) * N * clamp(vl * 2, -1, 1);                             // rolling resistance, at the hub
        const X = nx * N + tx * f1 + gx * f2, Y = ny * N + ty * f1 + gy * f2, Z = nz * N + tz * f1 + gz * f2;
        cfx += X; cfy += Y; cfz += Z;
        Fa = X * wax + Y * way + Z * waz; const D = fs - Fa;                                                // along the strut the frame feels the spring, not the tyre
        const Ax = X + wax * D + tx * rr, Ay = Y + way * D + ty * rr, Az = Z + waz * D + tz * rr;
        Fx += Ax; Fy += Ay; Fz += Az;
        Tx += rY * Az - rZ * Ay; Ty += rZ * Ax - rX * Az; Tz += rX * Ay - rY * Ax;
        this.gf += N;
      } else {
        W.N = 0; W.slip = 0; W.tq = 0;
        const hX = Hx - x[0], hY = Hy - x[1], hZ = Hz - x[2], Ax = wax * fs, Ay = way * fs, Az = waz * fs;
        Fx += Ax; Fy += Ay; Fz += Az; Tx += hY * Az - hZ * Ay; Ty += hZ * Ax - hX * Az; Tz += hX * Ay - hY * Ax;
        // the free wheel's own reaction, so nothing external acts in the air
        Fx -= wax * fs; Fy -= way * fs; Fz -= waz * fs; Tx -= hY * Az - hZ * Ay; Ty -= hZ * Ax - hX * Az; Tz -= hX * Ay - hY * Ax;
      }
      W.vs += (Fa - fs) / B.mu * dt; W.s += W.vs * dt;
      const top = c.s0 + c.travel + .012, low = c.s0 - .012; if (W.s > top) { W.s = top; if (W.vs > 0) W.vs = 0; } if (W.s < low) { W.s = low; if (W.vs < 0) W.vs = 0; }
      minN = Math.min(minN, W.N);
    }

    this.up0 = cfx * u0x + cfy * u0y + cfz * u0z;

    // ---- brakes and pedals act between wheel and frame
    const M = B.mb + B.mr, gN = this.gf / (M * G);
    if (more) { const a = B.mb / M, b = B.mr / M; Fx += exx * a; Fy += exy * a; Fz += exz * a; RFx += exx * b; RFy += exy * b; RFz += exz * b; }
    let bf = I.brake * 210 * B.stop, br = I.brake * 170 * B.stop; const hold2 = mu * B.grip * bite;
    if (this.assist && !crashed && Math.abs(vf) > 1.5) {            // feathering: keep grip in reserve for steering, and the rear wheel on the ground
      const rearShare = this.gf > 50 ? this.wh[0].N / this.gf : .5; bf *= clamp((rearShare - .06) / .13, 0, 1);
      bf = Math.min(bf, .80 * hold2 * this.wh[1].N * B.R); br = Math.min(br, .60 * hold2 * this.wh[0].N * B.R);
    }
    if (this.aidBrake && I.brake > 0 && !crashed && this.gf > 50) { // the brake assist: the bend gets its grip first and the brakes what is left of it, as much weight stays on the rear wheel as it needs to hold its line, and a wheel that starts to slide is let go for a moment
      const need = Math.tan(clamp(Math.max(Math.abs(this.lean - bk), Math.abs(leanT - bk)), 0, .9)), left = Math.sqrt(Math.max(0, (.84 * mu) ** 2 - need * need)), rear = this.wh[0].N / this.gf, calm = clamp(1 - (Math.abs(beta) - .07) / .12, 0, 1);
      bf = Math.min(bf, left * B.grip * bite * this.wh[1].N * B.R) * clamp((rear - .44 * need / mu - .04) / .12, 0, 1); br = Math.min(br, left * B.grip * bite * this.wh[0].N * B.R) * calm;
      for (let i = 0; i < 2; i++) { const W = this.wh[i]; W.ease = clamp(W.ease + (W.slip > .4 + .03 * Math.abs(vf) ? -28 : 7) * dt, .08, 1); } br *= this.wh[0].ease; bf *= this.wh[1].ease;
    } else for (const W of this.wh) W.ease = 1;
    if (this.dab > br) br = this.dab; if (crashed) { bf = br = 0; }
    const wv = this.wh[0].om * B.R, pw = I.pedal && !crashed && this.air < .05 && (minN > 0 || this.manual > .2 && this.wh[0].on) ? Math.min(B.power / Math.max(wv, 2), 340) * B.legs * clamp((19.5 * B.legs - wv) / 4, 0, 1) * B.R * I.pedal : 0, push = this.manual > .2 && !this.wh[1].on ? Math.min(pw, clamp(45 + 300 * this.low, 0, 340) * B.R) : pw; /* on the rear wheel the legs push softly: harder when the front sinks, and not at all before it goes over */
    const lock = -(w[0] * sx + w[1] * sy + w[2] * sz); for (let i = 0; i < 2; i++) { // a wheel that locks turns with the frame
      const W = this.wh[i], o = W.om + ((i ? 0 : push) + (W.tq || 0)) / B.Iw * dt, d = (i ? bf : br) / B.Iw * dt, rub = o - lock;
      this.work.brakes += B.Iw * Math.min(d, Math.abs(rub)) * Math.abs(rub); W.om = Math.abs(rub) <= d ? lock : o - Math.sign(rub) * d; W.ang += W.om * dt;
    }

    // ---- rider: where the hips want to be
    const am = this.gf > 60 ? clamp((cfx * fx + cfy * fy + cfz * fz) / Math.max(cfx * ux + cfy * uy + cfz * uz, 200), -.9, .6) : 0;
    this.am = (this.am || 0) + (am - (this.am || 0)) * Math.min(1, dt * 10);
    const tk = this.trick, tuck = this.tuck = grounded ? 0 : this.tuck || 0;
    let ty = I.crouch ? B.crouch + .085 : B.neutral[1], tx = clamp(B.neutral[0] + 1.15 * this.am * Math.min(1, sp / 2), -.40, .30), stiff = 1;       // just before the bike stands still the weight comes forward again, or it tips over backwards
    if (popping) { ty = B.extend + .10; stiff = 1.4 * this.popK; }
    else if (!grounded && this.air > .04) ty = lerp(clamp(.80 + this.air * .10, .8, .95), .58, tuck);        // soak the bike up, then reach for the landing
    // ---- a wheelie, or without pedals a manual. Sink and press the bars down: the front wheel pushes back and the chest starts to swing backwards. Push up, throw the hips behind the saddle, and the swing pulls the front up.
    // Then it is a balance over the rear axle. What tells where it is going is the swing of bike and rider together: the bike alone is so light that it turns against every move of the hips
    let quick = 0, solo = false, aX = fx, aY = fy, aZ = fz, vX = u0x, vY = u0y, vZ = u0z, oX = r0x, oZ = r0z, bt = beta; /* the axes it leans and turns about */ if ((this.wh[1].on ? I.lift && Math.abs(this.lean) < .3 : I.lift || this.manual > .3) && (riding || (this.manual > .26 && this.air < .35)) && !crashed && !popping && vf > 1.2 && I.brake < .45) { // small hops of the rear wheel belong to it
      const n = wN.n, T0 = n[1] * sz - n[2] * sy, T1 = n[2] * sx - n[0] * sz, T2 = n[0] * sy - n[1] * sx, l = Math.hypot(T0, T1, T2) || 1, t0 = T0 / l, t1 = T1 / l, t2 = T2 / l, H = this.wh[0].hub, k = B.mr / M;       // where the rear wheel rolls: the bike itself points at the sky now
      if ((solo = !this.wh[1].on)) { const g = Math.hypot(t0, t2) || 1; oX = -t2 / g; oZ = t0 / g; aX = t0; aY = t1; aZ = t2; vX = -oZ * aY; vY = oZ * aX - oX * aZ; vZ = oX * aY; bt = Math.atan2(v[0] * oX + v[2] * oZ, Math.max(v[0] * t0 + v[1] * t1 + v[2] * t2, 1)); }
      const d0 = rx[0] - x[0], d1 = rx[1] - x[1], d2 = rx[2] - x[2], o0 = rv[0] - v[0], o1 = rv[1] - v[1], o2 = rv[2] - v[2], c0 = x[0] + d0 * k - H[0], c1 = x[1] + d1 * k - H[1], c2 = x[2] + d2 * k - H[2], up = Math.max(c0 * n[0] + c1 * n[1] + c2 * n[2], .35);       // from the rear axle to the middle of the pair
      const swing = (L[0] + rL[0]) * sx + (L[1] + rL[1]) * sy + (L[2] + rL[2]) * sz + hs + B.mb * k * ((d1 * o2 - d2 * o1) * sx + (d2 * o0 - d0 * o2) * sy + (d0 * o1 - d1 * o0) * sz), at = (rx[0] - bx) * fx + (rx[1] - by) * fy + (rx[2] - bz) * fz;
      const q = Math.hypot(v[0], v[2]) || 1, X = v[0] / q, Z = v[2] / q, rise = a => Math.atan((T.h(H[0] + X * (a + 1.5), H[2] + Z * (a + 1.5)) - T.h(H[0] + X * a, H[2] + Z * a)) / 1.5); this.bend += (clamp((rise(q * .35) - rise(0)) / .35, -1.5, 1.5) - this.bend) * Math.min(1, dt * 10);       // eyes ahead: where the trail bends down or up, the bike has to turn with it
      if (!this.manual) this.aim = -.10; else if (this.aidLand) this.aim = approach(this.aim, lerp(-.10, .18, clamp(pw / B.R / 100, 0, 1)), dt * .35); /* rolling it is a manual, hips far back and the front low. Pedalling it is a wheelie, more upright and higher, as long as the legs can push at this speed */ else if (this.manual > .6) this.aim += (I.lift ? .22 : -.9) * dt;       // without the assist it is up to the button: held it goes on rising until it loops out, let go it sinks
      this.manual += dt; this.low = (c0 * t0 + c1 * t1 + c2 * t2 + (this.aim - at) * .58) / up - (swing - 18.5 * this.bend) / 70; /* how far the front is from where it balances with the hips in the middle, and where the swing takes it */ this.ft += (clamp((cfx * t0 + cfy * t1 + cfz * t2) / Math.max(cfx * n[0] + cfy * n[1] + cfz * n[2], 300), -.8, .6) - this.ft) * Math.min(1, dt * 12);
      const drop = I.lift ? smooth(.2, .42, Math.abs(this.lean)) : this.aidLand ? 1 : 0, tip = this.low - this.ft * (up + B.R) / up - .2 * drop, front = this.wh[1].on;       // pedals lift it, brakes pull it down. Let go, and leaning into a bend, the front wheel goes down: it is the one that steers
      if (front && this.manual > .7) this.manual = .001;       // it did not come up: pull again
      if (this.manual < .26 && front) { const go = this.manual > .14, c = 214 * smooth(0, .05, this.manual); tx = .04; ty = go ? .95 : .63; quick = go ? 9 : 5; if (go) stiff = 1.4; RTx += sx * c; RTy += sy * c; RTz += sz * c; Tx -= sx * c; Ty -= sy * c; Tz -= sz * c; }
      else { tx = clamp(this.aim - tip, -.38, .24); ty = .86; quick = 9.5 - 8 * drop; /* gently: hips thrown forward would kick it up first */ }
      this.help = front ? 0 : clamp(tip, -.19, .19) * 390; /* arms, knees and head do the rest: no more than 75 newton metres */ this.dab = this.aidLand && !front ? clamp((-.05 - this.low) * 1300, 0, 220) : 0;       // too far back, one finger on the rear brake saves it, as every rider does. With the assist only
    } else { this.manual = 0; this.low = 1; this.help = 0; this.bend = 0; this.dab = 0; }
    // ---- a no-hander. Tuck until the bar lies in the lap and the knees hold the frame, let go and spread the arms, take hold again before the bike drops, and open up for the landing. With the landing assist only where there is air enough for it, and the hands are back in time
    { const left = this.pred ? this.pred.t : 9, go = I.off && !grounded && !crashed && this.air > .06 && !(this.aidLand && left < (this.tucked ? .44 : .80)); if (I.off && this.air > .12) this.short = this.offT > .12 ? 0 : go ? this.short : 3;
      this.tucked = approach(this.tucked, go || this.free > .3 ? 1 : 0, dt * (go ? 9 : 6)); this.free = approach(this.free, go && this.tucked > .55 ? 1 : 0, dt * 5.5); if (this.free > .97) this.offT += dt;
      if (grounded) { if (this.free > .3) this.fail('No hands on the bar'); this.offT = 0; } if (this.tucked) { const t = smooth(0, 1, this.tucked); tx = lerp(tx, .46, t); ty = lerp(ty, .88, t); quick = 4.5; } }
    this.tgt[0] = approach(this.tgt[0], tx, dt * (quick || (sp < 4 ? .7 + .625 * sp : 3.2))); /* coming to a halt nobody throws themselves forward: the bike would rear up */ this.tgt[1] = approach(this.tgt[1], ty, dt * (popping ? 9 : quick || 3.2));
    this.tgt[2] = approach(this.tgt[2], grounded ? clamp(-this.st * .05, -.1, .1) : 0, dt * 1.5);
    for (let i = 0; i < 3; i++) { const t = lerp(B.Iopen[i], B.Ituck[i], tuck); this.Ir[i] = approach(this.Ir[i], t, dt * 18); }

    if (!crashed) {
      const dX = rx[0] - x[0], dY = rx[1] - x[1], dZ = rx[2] - x[2];
      const ox = rx[0] - bx, oy = rx[1] - by, oz = rx[2] - bz;
      const lx = ox * fx + oy * fy + oz * fz, ly = ox * ux + oy * uy + oz * uz, lz = ox * sx + oy * sy + oz * sz;
      const ex = rv[0] - v[0] - (w[1] * dZ - w[2] * dY), ey = rv[1] - v[1] - (w[2] * dX - w[0] * dZ), ez = rv[2] - v[2] - (w[0] * dY - w[1] * dX);
      const vx = ex * fx + ey * fy + ez * fz, vy = ex * ux + ey * uy + ez * uz, vz = ex * sx + ey * sy + ez * sz;
      let f1 = 9000 * (this.tgt[0] - lx) - 800 * vx, f2 = 9500 * stiff * (this.tgt[1] - ly) - (vy > 0 && !popping && grounded ? 2100 : 860) * vy,        // legs absorb; they only spring back when asked to
        f3 = 9000 * (this.tgt[2] - lz) - 800 * vz;
      if (ly < .46) f2 += 5e4 * (.46 - ly) - 700 * vy;                                                     // chest on the stem
      if (ly > 1.16) f2 -= 4e4 * (ly - 1.16) + 500 * vy;                                                   // arms and legs straight
      this.leg = f2; this.hip = [lx, ly, lz];
      f1 = clamp(f1, -3200, 3200); f3 = clamp(f3, -3200, 3200); f2 = clamp(f2, -3800, B.legF * 2.4);
      const gx = fx * f1 + ux * f2 + sx * f3, gy = fy * f1 + uy * f2 + sy * f3, gz = fz * f1 + uz * f2 + sz * f3;
      RFx += gx; RFy += gy; RFz += gz; Fx -= gx; Fy -= gy; Fz -= gz;
      Tx -= dY * gz - dZ * gy; Ty -= dZ * gx - dX * gz; Tz -= dX * gy - dY * gx;

      // ---- arms and legs also twist rider and bike against each other. With the landing assist they hold on firmly in the air during a trick: spinning wheels are a gyroscope that would rather stay where it is
      const firm = this.aidLand && !!tk; if (riding || !this.pred) {
        rotErr(q, this.rq, ev);
        const a = 420, c = 46; let X = a * ev[0] - c * (rw[0] - w[0]), Y = a * ev[1] - c * (rw[1] - w[1]), Z = a * ev[2] - c * (rw[2] - w[2]);
        const n = Math.hypot(X, Y, Z), k = n > 420 ? 420 / n : 1; X *= k; Y *= k; Z *= k;
        RTx += X; RTy += Y; RTz += Z; Tx -= X; Ty -= Y; Tz -= Z;
      } else {
        // airborne: turn the bike under you towards the landing (or into a whip); the body takes the opposite twist
        const P = this.pred, sN = P.n, V = P.v; let g0 = V[0], g1 = V[1], g2 = V[2]; const vd = g0 * sN[0] + g1 * sN[1] + g2 * sN[2]; g0 -= sN[0] * vd; g1 -= sN[1] * vd; g2 -= sN[2] * vd;
        if (g0 * g0 + g1 * g1 + g2 * g2 < 1) { g0 = fx; g1 = fy; g2 = fz; }
        const left = P.t, wh = (I.whip || 0) * (1 - this.free) * clamp((left - (this.aidLand ? .38 : .28)) * 4, 0, 1);
        let tq;
        if (wh) { const cw = Math.cos(wh * .75), sw2 = Math.sin(wh * .75), l = Math.hypot(g0, g2) || 1, X = g0 / l, Z = g2 / l, Rx = -Z, Rz = X; tq = lookQuat([X * cw + Rx * sw2, (g1 / l) + .12, Z * cw + Rz * sw2], [Rx * wh * .8, .7, Rz * wh * .8]); }
        else tq = lookQuat([g0, g1, g2], [sN[0], sN[1], sN[2]]);
        rotErr(tq, q, ev); const far = Math.hypot(ev[0], ev[1], ev[2]), on = !firm && ((far < 1.25 && !(tk && Math.abs(this.rot[tk.flip ? 0 : 1]) < 3.3)) || wh) ? 1 : 0;
        // aim the bike (damped against the world), but never past the reach of arms and legs
        const a = 190 * on, c = on ? 36 : 0; let X = a * ev[0] - c * w[0], Y = a * ev[1] - c * w[1], Z = a * ev[2] - c * w[2];
        rotErr(q, this.rq, ev); if (this.tucked) { const d = .30 * this.tucked; ev[0] -= sx * d; ev[1] -= sy * d; ev[2] -= sz * d; } /* the front of the bike comes up into the lap */ const rel = Math.hypot(ev[0], ev[1], ev[2]), pull = on ? Math.max(clamp((rel - .50) / .35, 0, 1), .7 * this.free) : 1, /* without hands only the knees hold the bike */ s1 = 1 - pull, d = on ? 12 * pull : firm ? 130 : 46, g = firm ? 1800 : 420;
        X = X * s1 - g * pull * ev[0] - d * (w[0] - rw[0]); Y = Y * s1 - g * pull * ev[1] - d * (w[1] - rw[1]); Z = Z * s1 - g * pull * ev[2] - d * (w[2] - rw[2]);
        const n = Math.hypot(X, Y, Z), top = firm ? 1000 : 260, k = n > top ? top / n : 1; X *= k; Y *= k; Z *= k;
        Tx += X; Ty += Y; Tz += Z; RTx -= X; RTy -= Y; RTz -= Z;
      }

      // ---- what a rider does with bars and hips, as turns of bike and body together, never more than the tyres can hold
      const turn = (ax, ay, az, al, X, Y, Z) => { // angular acceleration al about axis a through X,Y,Z
        for (let i = 0; i < 2; i++) {
          const p = i ? rx : x, F = i ? mr : m, J = i ? this.Ir : B.Ib, ms = (i ? B.mr : B.mb) * al, X1 = p[0] - X, Y1 = p[1] - Y, Z1 = p[2] - Z;
          const c0 = ax * F[0] + ay * F[1] + az * F[2], c1 = ax * F[3] + ay * F[4] + az * F[5], c2 = ax * F[6] + ay * F[7] + az * F[8], t = (J[0] * c0 * c0 + J[1] * c1 * c1 + J[2] * c2 * c2) * al;
          const f0 = ms * (ay * Z1 - az * Y1), f1 = ms * (az * X1 - ax * Z1), f2 = ms * (ax * Y1 - ay * X1);
          if (i) { RFx += f0; RFy += f1; RFz += f2; RTx += ax * t; RTy += ay * t; RTz += az * t; } else { Fx += f0; Fy += f1; Fz += f2; Tx += ax * t; Ty += ay * t; Tz += az * t; }
        }
      };
      const cmx = (x[0] * B.mb + rx[0] * B.mr) / M, cmy = (x[1] * B.mb + rx[1] * B.mr) / M, cmz = (x[2] * B.mb + rx[2] * B.mr) / M;
      const about = (a0, a1, a2) => { let I = 0; for (let i = 0; i < 2; i++) { const p = i ? rx : x, F = i ? mr : m, J = i ? this.Ir : B.Ib, r0 = p[0] - cmx, r1 = p[1] - cmy, r2 = p[2] - cmz, d = r0 * a0 + r1 * a1 + r2 * a2, c0 = a0 * F[0] + a1 * F[1] + a2 * F[2], c1 = a0 * F[3] + a1 * F[4] + a2 * F[5], c2 = a0 * F[6] + a1 * F[7] + a2 * F[8]; I += J[0] * c0 * c0 + J[1] * c1 * c1 + J[2] * c2 * c2 + (i ? B.mr : B.mb) * (r0 * r0 + r1 * r1 + r2 * r2 - d * d); } return I; };
      const P0 = this.wh[0], P1 = this.wh[1], cz = this.gf > 1 ? P1.N / this.gf : .4; if (this.help && grounded) turn(sx, sy, sz, this.help * clamp(gN, 0, 1) / 18.5, cmx, cmy, cmz);
      if (grounded && !(I.flip || I.spin)) this.short = 0;
      if ((I.flip || I.spin) && !this.spent && P0.on && P1.on && vf > 4) { // is the ground about to drop away?
        if (!((this.look = (this.look || 0) + 1) & 7)) { const l = Math.hypot(fx, fz) || 1, d = .85 + vf * .10, X = x[0] + fx / l * d, Z = x[2] + fz / l * d, a = this.T.h(x[0], x[2]), b = this.T.h(x[0] + fx / l * .4, x[2] + fz / l * .4); this.set = this.T.h(X, Z) < a + (b - a) / .4 * d - .22; }
      } else if (!grounded || !(I.flip || I.spin)) this.set = false;
      const set = this.set && grounded && !this.short;
      if (riding && !set) {
        for (const W of this.wh) if (!W.on) { W.p[0] = W.hub[0] - u0x * B.R; W.p[1] = W.hub[1] - u0y * B.R; W.p[2] = W.hub[2] - u0z * B.R; }
        const gx0 = P0.p[0] * (1 - cz) + P1.p[0] * cz, gy0 = P0.p[1] * (1 - cz) + P1.p[1] * cz, gz0 = P0.p[2] * (1 - cz) + P1.p[2] * cz;
        const qx = cmx - gx0, qy = cmy - gy0, qz = cmz - gz0, side = qx * oX + qz * oZ, hh = Math.max(qx * vX + qy * vY + qz * vZ, .45); this.lean = Math.atan2(side, hh);
        const cvx = v[0] + w[1] * (gz0 - x[2]) - w[2] * (gy0 - x[1]), cvz = v[2] + w[0] * (gy0 - x[1]) - w[1] * (gx0 - x[0]), vs = ((v[0] * B.mb + rv[0] * B.mr) / M - cvx) * oX + ((v[2] * B.mb + rv[2] * B.mr) / M - cvz) * oZ;
        const yr = w[0] * vX + w[1] * vY + w[2] * vZ, yr2 = rw[0] * vX + rw[1] * vY + rw[2] * vZ, lr = (vs + (yr + yr2) / 2 * (qx * aX + qy * aY + qz * aZ)) / hh;     // lean rate, seen from the turning bike
        const cap = this.assist ? 26 * clamp(gN * 3, .3, 1) : .85 * mu * this.gf / (M * hh), e = leanT - this.lean;   // a skilled rider simply does not fall over; without assist only tyre force can catch a lean
        const rate = Math.sign(e) * Math.min(7 * Math.abs(e), Math.sqrt(1.3 * cap * Math.abs(e)), 2.4 * Math.sqrt(ge / G));     // any faster and the body's own swing lifts the bike off the ground
        turn(aX, aY, aZ, clamp((rate - lr) * 17, -cap, cap), gx0, gy0, gz0);
        const tw = .45 * mu * this.gf * hh; this.iL = clamp(this.iL + (e * 2600 - ge * Math.sin(this.lean) * 14) * dt, -tw, tw); turn(aX, aY, aZ, this.iL / 16.6, cmx, cmy, cmz);     // steady part: a pure twist, so it cannot add cornering force
        const cy = Math.max(this.assist ? 7 : 0, .34 * mu * this.gf / 7);                               // hold the heading: the two contact patches twist against each other
        turn(vX, vY, vZ, clamp((-vf * kS - (yr + yr2) / 2) * 9 - 45 * (bt - (solo ? -.0098 * vf2 : .35) * kS), -cy, cy) * fast, cmx, cmy, cmz);
      }

      const whole = () => { // angular momentum of bike and rider together, about their common centre
        const mu2 = B.mb * B.mr / M, qx = rx[0] - x[0], qy = rx[1] - x[1], qz = rx[2] - x[2], ox = rv[0] - v[0], oy = rv[1] - v[1], oz = rv[2] - v[2];
        return [L[0] + sx * hs + rL[0] + mu2 * (qy * oz - qz * oy), L[1] + sy * hs + rL[1] + mu2 * (qz * ox - qx * oz), L[2] + sz * hs + rL[2] + mu2 * (qx * oy - qy * ox)]; };
      const square = max => { // stop the roll and yaw left over from the last bend with at most `max` newton metres; the pitch is wanted
        const [Lx, Ly, Lz] = whole(), Ls = Lx * sx + Ly * sy + Lz * sz, l0 = sx * Ls - Lx, l1 = sy * Ls - Ly, l2 = sz * Ls - Lz, n = Math.hypot(l0, l1, l2) || 1; turn(l0 / n, l1 / n, l2 / n, Math.min(n * 26, max) / about(l0 / n, l1 / n, l2 / n), cmx, cmy, cmz); };

      // ---- leaving the ground: load one wheel or the other to leave with the right spin. Bounded by the force under the tyres.
      if (grounded && (minN < 25 || popping || set) && vf > 3) {
        if (!(this.tick = (this.tick || 0) + 1 & 7) || !this.pred) { this.pred = this.predict(); }
        const P = this.pred;
        if (P.t > .28) {
          let g0 = P.v[0], g1 = P.v[1], g2 = P.v[2]; const d = g0 * P.n[0] + g1 * P.n[1] + g2 * P.n[2]; g0 -= P.n[0] * d; g1 -= P.n[1] * d; g2 -= P.n[2] * d;
          // pitch of the pair: the rider's mass swings with the bike, so each counts for about half
          const pb = Math.asin(clamp(fy, -1, 1)), pr = Math.asin(clamp(mr[1], -1, 1)), pitch = (pb + pr) / 2, pl = Math.atan2(g1, Math.hypot(g0, g2)), flip = I.flip, sn = I.spin, tw = Math.PI * 2;
          const [Lx, Ly, Lz] = whole();
          let wp = clamp((pl - pitch) / P.t, -2.4, 2.4), wy = 0;                                          // pitch rate wanted (nose up +), yaw rate (right -)
          let plan = null; const kind = P.t < .55 || this.spent ? 0 : Math.abs(flip) > .5 ? 1 : Math.abs(sn) > .5 ? 2 : 0; if (this.aidLand && kind) this.short = !this.trick && this.room(P) < (kind === 2 ? .64 : flip > 0 ? .58 : .68) ? kind : 0; /* too little air to turn all the way */
          if (kind && !this.short) { const sg = kind === 1 ? Math.sign(flip) : -Math.sign(sn); if (!this.plan || !(this.tick & 7)) { // pair inertia half way between tucked and open
              const T = P.t * (kind === 2 ? .90 : 1), l = Math.hypot(g0, g1, g2) || 1, q1 = lookQuat([g0 / l, g1 / l, g2 / l], P.n), Ic = kind === 1 ? [11.6, 5.9, 13.2] : [15.8, 5.9, 17.8],      // half tucked for a flip; a 360 only stays upright with the body open
                ax = [-g2 / l, 0, g0 / l]; let G; if (kind === 1) { const k = (tw * sg + (pl - pitch)) / T * Ic[2], h = Math.hypot(ax[0], ax[2]) || 1; G = [ax[0] / h * k, 0, ax[2] / h * k]; } else { const k = -sg * 38 / T, f0 = g0 / l, f2 = g2 / l, r = Math.hypot(f0, f2) || 1; G = [f0 / r * k * .1 - f2 / r * 4.5 + sx * hs, k, f2 / r * k * .1 + f0 / r * 4.5 + sz * hs]; G[1] = -k + sy * hs; G[0] = f0 / r * sg * 2.8 - f2 / r * 4.5 + sx * hs; G[2] = f2 / r * sg * 2.8 + f0 / r * 4.5 + sz * hs; }
              G = [G[0] - sx * hs, G[1] - sy * hs, G[2] - sz * hs]; this.plan = this.aidLand ? { L: flip < 0 ? [0, 0, 0] : G } : planTurn(blend(this.q, this.rq, .6), q1, Ic, T, G, -hs); } plan = this.plan.L; this.trick = { flip: kind === 1 ? sg : 0, spin: kind === 2 ? -sg : 0, hold: true, T: P.t }; } else this.plan = null;
          const lever = Math.min(this.gf, 5200) * (kind && !this.short ? 1.1 : .55) + (this.assist ? kind && !this.short ? 420 : 150 : 40);
          // where the ground pushes: between the wheels while both are down; the last wheel alone tips the pair over, so hold that off (a manual) and trim the rest
          const on = P0.on && P1.on, Wc = P0.on ? P0 : P1, at = i => on ? P0.p[i] * (1 - cz) + P1.p[i] * cz : Wc.p[i], X = at(0) - cmx, Y = at(1) - cmy, Z = at(2) - cmz, tip = (Y * cfz - Z * cfy) * sx + (Z * cfx - X * cfz) * sy + (X * cfy - Y * cfx) * sz;
          if (plan) { // throw the whole planned momentum, whatever its direction, against everything the ground does to the pair
            const e0 = (plan[0] - Lx + sx * hs) * 90 - (Y * cfz - Z * cfy), e1 = (plan[1] - Ly + sy * hs) * 90 - (Z * cfx - X * cfz), e2 = (plan[2] - Lz + sz * hs) * 90 - (X * cfy - Y * cfx), en = Math.hypot(e0, e1, e2) || 1, a0 = e0 / en, a1 = e1 / en, a2 = e2 / en, ia = about(a0, a1, a2);
            turn(a0, a1, a2, Math.min(en, lever) / ia, cmx, cmy, cmz);
          } else {
            turn(sx, sy, sz, clamp(-tip + (18.5 * wp - (Lx * sx + Ly * sy + Lz * sz)) * 26, -lever, lever) / 18.5, cmx, cmy, cmz); if (this.assist) square(.8 * mu * this.gf);      // while a tyre still grips
          }
        }
      } else if (!grounded) {
        if (!(this.tick = (this.tick || 0) + 1 & 15) || !this.pred) this.pred = this.predict();
        if (tk) {
          const aid = this.aidLand; tk.hold = aid || (tk.flip ? Math.sign(I.flip) === tk.flip : Math.sign(I.spin) === tk.spin); let k = 0; const P = this.pred;      // with the assist a trick that was started is finished
          if (tk.hold && P && P.t > .16 && !aid) { const V = P.v, tw = Math.PI * 2; let rem, rate; const [qa, qb, qc, qd] = blend(this.q, this.rq, .6), Fx = 1 - 2 * (qb * qb + qc * qc), Fy = 2 * (qa * qb + qc * qd), Fz = 2 * (qa * qc - qb * qd), Uy = 1 - 2 * (qa * qa + qc * qc);
            if (tk.flip) { const vd = V[0] * P.n[0] + V[1] * P.n[1] + V[2] * P.n[2], a = Math.atan2(V[1] - P.n[1] * vd, Math.hypot(V[0] - P.n[0] * vd, V[2] - P.n[2] * vd)); rem = (a - Math.atan2(Fy, Uy)) * tk.flip; rate = ((w[0] + 2 * rw[0]) * sx + (w[1] + 2 * rw[1]) * sy + (w[2] + 2 * rw[2]) * sz) / 3 * tk.flip; }
            else { rem = (Math.atan2(V[2], V[0]) - Math.atan2(Fz, Fx)) * tk.spin; rate = -w[1] * tk.spin; }
            rem = ((rem % tw) + tw) % tw; const done = Math.abs(this.rot[tk.flip ? 0 : 1]); if (done > 3.6 && rem > 4.2) rem -= tw; else if (done < 1.6 && rem < 2) rem += tw;
            k = clamp(this.tuck + (rem / Math.max(P.t - .06, .05) / Math.max(rate, .5) - 1) * dt * 14, 0, 1); }
          const T = Math.max(.35, this.air + (P ? this.room(P) : 0)), x = clamp(this.air / T, 0, 1);                                                                       // how much of the turn should be done: all of it just before the wheels reach the ground
          this.tuck = aid ? tk.spin ? 0 : smooth(.02, .22, x) * (1 - smooth(.60, .88, x)) : tk.hold && P && P.t > .16 ? tk.spin ? 0 : k : approach(this.tuck, 0, dt * 7);
          if (aid) { if (P) this.settle(P, x, T, 3200, 460, 1100, turn, about, cmx, cmy, cmz); } else
          if (tk.hold && this.plan && P && P.t > .05) { // trim the rotation by leaning on the wind: never more torque than drag on the body can give
            const W = this.plan.path, N = W.length - 1, T = (this.air + P.t) * (tk.spin ? .90 : 1), u = clamp(this.air / T, 0, 1) * N, i = Math.min(N - 1, u | 0), qr = blend(W[i], W[i + 1], u - i), qm = blend(this.q, this.rq, .6), er = [0, 0, 0], wr = [0, 0, 0]; rotErr(qr, qm, er); rotErr(W[i + 1], W[i], wr);
            const c = N / T, X = 260 * er[0] + 90 * (wr[0] * c - (w[0] + rw[0]) / 2), Y = 260 * er[1] + 90 * (wr[1] * c - (w[1] + rw[1]) / 2), Z = 260 * er[2] + 90 * (wr[2] * c - (w[2] + rw[2]) / 2), n = Math.hypot(X, Y, Z) || 1, sp2 = rv[0] * rv[0] + rv[1] * rv[1] + rv[2] * rv[2], q0 = X / n, q1 = Y / n, q2 = Z / n;
            turn(q0, q1, q2, Math.min(n, .5 * RHO * .47 * sp2 * .45) / about(q0, q1, q2), cmx, cmy, cmz); }
        } else { this.tuck = approach(this.tuck || 0, 0, dt * 7); this.whipped = Math.max(this.whipped, Math.abs(I.whip || 0), this.free); if (this.aidLand && (this.time < this.calm || (this.whipped > .15 && this.pred.t < .6))) this.settle(this.pred, 1, 1, 1500, 300, this.time < this.calm ? 900 : 500 * (1 - this.pred.t / .6), turn, about, cmx, cmy, cmz); else if (this.assist) square(.5 * RHO * .47 * sp * sp * .45); }      // and after that against the wind, as far as drag on the body goes
      } else if (minN >= 25 && !set) this.pred = null;
    }

    // ---- air drag
    const cda = I.crouch ? .36 : .47, av = Math.hypot(rv[0], rv[1], rv[2]), dr = -.5 * RHO * cda * av;
    { const a = dr * B.mr / M, b = dr * B.mb / M; RFx += rv[0] * a; RFy += rv[1] * a; RFz += rv[2] * a; Fx += rv[0] * b; Fy += rv[1] * b; Fz += rv[2] * b; }      // drag acts close to the shared centre of mass, so it slows the pair without twisting it

    // ---- frame and body against the ground
    this.touch(bx + fx * .02 - ux * .13, by + fy * .02 - uy * .13, bz + fz * .02 - uz * .13, .02, .25, tv, ev);
    if (tv[0] || tv[1] || tv[2]) { const rX = ev[0] - x[0], rY = ev[1] - x[1], rZ = ev[2] - x[2]; Fx += tv[0]; Fy += tv[1]; Fz += tv[2]; Tx += rY * tv[2] - rZ * tv[1]; Ty += rZ * tv[0] - rX * tv[2]; Tz += rX * tv[1] - rY * tv[0]; }
    if (crashed) for (const [a, b, c] of [[.55, .68, .39], [.55, .68, -.39], [-.25, .55, 0], [0, 0, .2], [0, 0, -.2]]) {
      this.touch(bx + fx * a + ux * b + sx * c, by + fy * a + uy * b + sy * c, bz + fz * a + uz * b + sz * c, .03, .6, tv, ev);
      const rX = ev[0] - x[0], rY = ev[1] - x[1], rZ = ev[2] - x[2]; Fx += tv[0]; Fy += tv[1]; Fz += tv[2]; Tx += rY * tv[2] - rZ * tv[1]; Ty += rZ * tv[0] - rX * tv[2]; Tz += rX * tv[1] - rY * tv[0];
    } else {
      const X = rx[0] + mr[3] * .42 + mr[0] * .16, Y = rx[1] + mr[4] * .42 + mr[1] * .16, Z = rx[2] + mr[5] * .42 + mr[2] * .16; // helmet
      const over = fx * wN.n[0] + fy * wN.n[1] + fz * wN.n[2] > .6 && 'Looped out'; if (Y - .14 < T.h(X, Z)) this.fail(over || 'Over the bars');
      else if (rx[1] - .18 < T.h(rx[0], rx[2])) this.fail(over || 'Body hit the ground');
      else if (grounded && sp > 1.5) {                              // on its side, or landed badly crossed up
        const nn = wN.n, up = ux * nn[0] + uy * nn[1] + uz * nn[2]; this.tipped = up < .42 ? this.tipped + dt : 0;
        if (this.tipped > .10) this.fail(over || 'Lost the front end');
        const cross = Math.abs(v[0] * sx + v[1] * sy + v[2] * sz); if (cross > 5.5 && gN > 1.2) this.fail('Landed sideways');
      }
    }

    // ---- integrate (semi-implicit)
    const ib = dt / B.mb, ir = dt / B.mr;
    v[0] += Fx * ib; v[1] += Fy * ib; v[2] += Fz * ib; L[0] += Tx * dt; L[1] += Ty * dt; L[2] += Tz * dt;
    if (!crashed) { rv[0] += RFx * ir; rv[1] += RFy * ir; rv[2] += RFz * ir; rL[0] += RTx * dt; rL[1] += RTy * dt; rL[2] += RTz * dt; }
    for (let k = 0; k < 3; k++) { x[k] += v[k] * dt; if (!crashed) rx[k] += rv[k] * dt; }
    const hs2 = B.Iw * (this.wh[0].om + this.wh[1].om);
    tv[0] = L[0] + sx * hs2; tv[1] = L[1] + sy * hs2; tv[2] = L[2] + sz * hs2; omega(tv, m, B.Ib, w); spin(q, w, dt);
    if (!crashed) { omega(rL, mr, this.Ir, rw); spin(this.rq, rw, dt); }
    this.gload += (gN - this.gload) * Math.min(1, dt * 30); this.peakG = Math.max(this.gload, this.peakG * (1 - dt * .8));
    if (!Number.isFinite(x[0] + q[0] + rx[0])) this.fail('lost');
  }
  room(P) { return P.t - clamp(.45 / Math.max(-(P.v[0] * P.n[0] + P.v[1] * P.n[1] + P.v[2] * P.n[2]), .5), .08, .24); }      // time left to turn: a wheel reaches the ground before the middle of the pair comes down to its height
  // The landing assist: turn bike and body together to where they should be when x of a trick is done, and in the end to how the landing lies. At most `max` newton metres
  settle(P, x, T, K, C, max, turn, about, X, Y, Z) {
    const V = P.v, n = P.n, tk = this.trick, d = V[0] * n[0] + V[1] * n[1] + V[2] * n[2], end = lookQuat([V[0] - n[0] * d, V[1] - n[1] * d, V[2] - n[2] * d], n), now = blend(this.q, this.rq, .6), r = [0, 0, 0], e = [0, 0, 0]; let q = end;
    if (tk) { tk.from ||= now; const at = x => { // from the lip to the landing with one full turn on the way: quick in the middle, tucked, and slower towards the end, where a rider opens up and looks for the ground
        const s = tk.flip < 0 ? x * (.3 + x * (2 - x * 1.3)) /* the front wheel has to clear the edge first */ : x * (.8 + x * (1.1 - x * .9)), o = blend(tk.from, end, s), a = Math.PI * 2 * s; if (tk.flip) { mat(o, pm); spinBy(o, pm[6], pm[7], pm[8], a * tk.flip); } else { mat(o, pm); spinBy(o, pm[0], pm[1], pm[2], tk.spin * .28 * Math.sin(Math.PI * s)); spinBy(o, 0, 1, 0, -a * tk.spin); } return o; }; // a 360 leans into its turn
      q = at(x); if (x < 1) { const h = .02; rotErr(at(Math.min(1, x + h)), q, r); for (let k = 0; k < 3; k++) r[k] /= h * T; } }
    rotErr(q, now, e); const a = K * e[0] + C * (r[0] - (this.w[0] + this.rw[0]) / 2), b = K * e[1] + C * (r[1] - (this.w[1] + this.rw[1]) / 2), c = K * e[2] + C * (r[2] - (this.w[2] + this.rw[2]) / 2), m = Math.hypot(a, b, c) || 1;
    turn(a / m, b / m, c / m, Math.min(m, max) / about(a / m, b / m, c / m), X, Y, Z);
  }
  // penalty contact of one point (radius r) with the ground; force in F, point in P
  touch(X, Y, Z, r, mu, F, P) {
    const h = this.T.hn(X, Z, nrm), p = (h - Y) * nrm[1] + r; F[0] = F[1] = F[2] = 0; P[0] = X; P[1] = Y; P[2] = Z; if (p <= 0) return;
    const x = this.x, v = this.v, w = this.w, rX = X - x[0], rY = Y - x[1], rZ = Z - x[2];
    const a = v[0] + w[1] * rZ - w[2] * rY, b = v[1] + w[2] * rX - w[0] * rZ, c = v[2] + w[0] * rY - w[1] * rX, vn = a * nrm[0] + b * nrm[1] + c * nrm[2];
    const N = clamp(4e4 * p - 320 * vn, 0, 9000), sx = a - nrm[0] * vn, sy = b - nrm[1] * vn, sz = c - nrm[2] * vn, s = Math.hypot(sx, sy, sz), k = s > 1e-3 ? Math.min(mu * N, s * 260) / s : 0;
    F[0] = nrm[0] * N - sx * k; F[1] = nrm[1] * N - sy * k; F[2] = nrm[2] * N - sz * k;
  }
  fail(why) { if (!this.crash) this.crash = { why, t: this.time, v: [...this.rv], w: [...this.rw] }; }
}
