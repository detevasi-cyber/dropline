// Follows a centreline: where am I on the course, how far off line, what curvature would bring me back.
// line: { n, ds, x, z, y, w, on, v } typed arrays sampled every ds metres.
const ROLL = 1.6;                                  // what drag, tyres and the push through a dip cost, m/s2 twice over; fitted to the bike
const PA = 0, PB = .30, PW = 1.45, PZ = 2.8;      // look-ahead (s), stiffness and damping of the pull back to the line; swept with tools/robust.mjs
export class Guide {
  constructor(line) { // tight: samples whose suggested speed is a real limit (a bend, a crest), not just the reference rider getting up to speed or slowing for the next one
    this.L = line; this.i = 0; this.off = 0; const v = line.v; this.steep = !!line.feats?.some(f => f.type === 'under'); this.keen = line.room ? 1.04 : this.steep ? 1.13 : 1.2; // how much faster than suggested is still fine: between walls there is no room to run wide, and in Leogang's woods it is too steep to slow down again
    this.tight = Uint8Array.from({ length: line.n }, (_, j) => j > 50 && j < line.n - 1 && v[j] - v[j - 1] < .03 && v[j] - v[j + 1] < .03 ? 1 : 0);
  }
  reset(i = 0) { this.i = i; this.off = 0; }
  update(x, z) { // nearest sample, searched locally so crossings and switchbacks do not confuse it
    const L = this.L; let best = 1e9, bi = this.i;
    for (let i = Math.max(0, this.i - 16), e = Math.min(L.n - 2, this.i + 60); i <= e; i++) { const dx = x - L.x[i], dz = z - L.z[i], d = dx * dx + dz * dz; if (d < best) { best = d; bi = i; } }
    const tx = L.x[bi + 1] - L.x[bi], tz = L.z[bi + 1] - L.z[bi], l = Math.hypot(tx, tz) || 1; this.i = bi;
    this.off = ((x - L.x[bi]) * -tz + (z - L.z[bi]) * tx) / l; this.dist = Math.sqrt(best); return this;                 // off > 0: right of the line
  }
  // Curvature a good rider would be asking for now: the bend coming up (a lean takes about a third of a second to build),
  // plus a critically damped pull back to the line.
  curvature(x, z, hx, hz, v) {
    const L = this.L, i = this.i, a = Math.min(L.n - 1, i + Math.round(v * PA / L.ds)), b = Math.min(L.n - 1, i + Math.round(v * PB / L.ds)); let k = 0; for (let j = a; j <= b; j++) k += L.k[j]; k /= b - a + 1;
    const j = Math.min(L.n - 3, i + 1), tx = L.x[j + 2] - L.x[j], tz = L.z[j + 2] - L.z[j], l = Math.hypot(tx, tz) || 1, drift = v * (hx * -tz + hz * tx) / l, w = PW, off = Math.max(-2.5, Math.min(2.5, this.off));
    return k - (w * w * off + PZ * w * drift) / Math.max(v * v, 9);
  }
  speed(v) { const L = this.L, j = Math.min(L.n - 1, this.i + Math.round((v * .10) / L.ds)); return L.v[j]; }
  // ---- what the screen tells the player about speed. Information only: pedalling and braking are up to them.
  over(v, j, top) { const L = this.L; return v * v + 19.6 * (L.y[this.i] - L.y[j]) - 8 * Math.max(0, (j - this.i) * L.ds - v * .7) > top * top; }      // still above top at sample j, even if you react now and brake all the way? 4 m/s2 and 0.7 s: what loose ground and a person manage
  takes(f) { return `${Math.ceil((f.lo + .3) * 3.6)}\u2013${Math.floor((f.hi - .6) * 3.6)} km/h`; }      // a little inside what was measured to land
  next(v) { // the next jump, the distance to it, and whether to pedal ('slow') or brake ('fast') for it. Slow means that rolling from here would reach the lip too slowly: a ramp costs a good deal
    const L = this.L, i = this.i, f = L.feats.find(f => f.type === 'jump' && f.i0 >= i); if (!f) return null; const d = (f.i0 - i) * L.ds, roll = Math.sqrt(Math.max(0, v * v + 19.6 * (L.y[i] - L.y[f.i0]) - ROLL * d));
    if (f.roll) { // High Timber's take-offs are so high that a sum does not do. For these it was measured which speeds, so many metres before the lip, reach it well by rolling: [metres, slowest, fastest]
      const R = f.roll, e = R.at(-1), k = Math.max(1, R.findIndex(r => r[0] >= d)), t = Math.max(0, (d - R[k - 1][0]) / (R[k][0] - R[k - 1][0])), far = d > e[0], at = far ? Math.sqrt(Math.max(0, v * v + 19.6 * (L.y[i] - L.y[f.i0 - Math.round(e[0] / L.ds)]) - ROLL * (d - e[0]))) : v, [lo, hi] = far ? [e[1], e[2]] : [1, 2].map(c => R[k - 1][c] + (R[k][c] - R[k - 1][c]) * t);
      return { f, d, need: at * at - 8 * Math.max(0, d - v * .7) > hi * hi && d < v * 3.5 ? 'fast' : at < lo ? 'slow' : 'good' };
    }
    return { f, d, need: d < v * 3.5 && this.over(v, f.i0, f.hi - .6) ? 'fast' : roll < f.lo + .3 ? 'slow' : 'good' };
  }
  hot(v) { // time to brake, for a bend, a crest or the next lip? Looks no further than that lip. The numbers are the laxest that keep a rider who trusts nothing but this colour on the bike; at a safe pace it hardly ever shows
    const L = this.L, i = this.i, P = this.next(v), e = Math.min(L.n - 1, i + Math.round(v * 3 / L.ds), P ? P.f.i0 - (this.keen < 1.2 ? 4 : 24) /* there a bend can end right at the ramp */ : L.n); if (P?.need === 'fast') return true; for (let j = i + 2; j <= e; j++) if (this.tight[j] && this.over(v, j, L.v[j] * this.keen)) return true; return false;
  }
}

const wheels = r => [(r.wh[0].hub[0] + r.wh[1].hub[0]) / 2, (r.wh[0].hub[2] + r.wh[1].hub[2]) / 2];      // the wheels follow the line; the body leans well inside it
export function autopilot(r, g, pace = 1, side = 0) { // rides the line at the pace it was built for; also what the course builder tests with. side: that many metres to the right of it
  const [X, Z] = wheels(r); g.update(X, Z); g.off -= side; const h = Math.hypot(r.v[0], r.v[2]) || 1, V = r.speed, e = V - g.speed(V) * pace, up = r.air > .05;
  r.in.kff = up ? 0 : g.curvature(X, Z, r.v[0] / h, r.v[2] / h, V); r.in.brake = up ? 0 : Math.max(0, Math.min(1, e * .55)); r.in.pedal = e < -.4 ? 1 : 0; return V;
}

const lim = (v, a, b) => v < a ? a : v > b ? b : v;
// Player to rider. help: 'line' steers along the trail, 'free' only balances, 'off' does nothing. Speed is the player's business in all three: nothing here pedals or brakes for them.
export function playerRide(r, g, a, help) {
  const [X, Z] = wheels(r); g.update(X, Z); const I = r.in, v = r.speed, up = r.air > .05, h = Math.hypot(r.v[0], r.v[2]) || 1, line = help === 'line';
  I.kff = up || !line ? 0 : g.curvature(X, Z, r.v[0] / h, r.v[2] / h, v) * (1 - .55 * Math.abs(a.steer)); I.steer = a.steer * (line ? .8 : 1); I.crouch = a.pop; I.flip = a.flip; I.spin = a.spin; I.whip = a.whip; I.lift = a.lift; I.off = a.off;
  I.pedal = a.pedal; I.brake = r.lever = up ? 0 : Math.min(a.brake, (r.lever || 0) + .022); if (g.steep) I.brake *= 1 - .5 * Math.min(1, Math.abs(r.lean || 0) / .6); /* Leogang, 40% steep: a finger on a pad knows one pressure only, and full braking in a bend leaves no grip to turn */      // called every 8 ms: a finger takes a third of a second to pull the lever in, and starts again after a landing
}

// Where to start again after a fall at sample i: with a fair run-up to the jump that caused it, never in the air or on a landing. skip: start below that jump instead.
export function restart(L, i, skip) {
  const J = L.feats.filter(f => f.type === 'jump'), F = J.find(f => i > f.i0 - 90 && i < f.iE + 30); let at = F ? (skip ? F.iE + 4 : F.i0 - 96) : i - 24;
  for (const f of [...J].reverse()) if (at >= f.i0 - (skip ? 11 : 30) && at < f.iE + 4) at = F && F !== f && F.i0 - f.iE < 44 ? f.i0 - 96 : f.iE + 4;      // too close behind another landing: take that jump again as well
  at = lim(at, 2, L.n - 60); while (at < L.n - 60 && !L.on[at]) at++; return { at, F };
}
