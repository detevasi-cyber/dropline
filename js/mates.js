// The others in a room: their bikes on the trail at the place they are at this very moment, their names, and what happens when two riders touch. The messages come through js/room.js.
import * as THREE from 'three'; import { Actor, loadRider } from './actor.js'; import { outfit, item } from './gear.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => v < a ? a : v > b ? b : v, ease = (k, dt) => 1 - Math.exp(-k * dt), $ = s => document.querySelector(s);
const STATES = ['gate', 'ride', 'crash', 'done'], BYTES = 62, mark = id => [...id].reduce((h, c) => h * 31 + c.charCodeAt(0) & 32767, 7) || 1; // mark: a rider in two bytes

// One rider in 62 bytes: when, what they do, bike and body. still: not moving, whatever the physics holds ready. soft: just put back on the trail, nobody can run into them. hit: the mark of the rider they fell over, below zero if that one did it
export function pack(r, { t, i, state, still, soft, hit = 0 }) {
  const d = new DataView(new ArrayBuffer(BYTES)); let o = 8; const f = v => { d.setFloat32(o, v); o += 4; }, s = (v, k) => { d.setInt16(o, clamp(Math.round(v * k), -32767, 32767)); o += 2; }, u = (v, k) => d.setUint8(o++, clamp(Math.round((v || 0) * k), 0, 255));
  d.setFloat64(0, t); u(STATES.indexOf(state) + (soft ? 4 : 0) + (r.in.pedal ? 8 : 0) + (r.in.brake > .05 ? 16 : 0) + (r.trick ? 32 : 0), 1); for (const v of r.x) f(v); for (const v of r.v) s(still ? 0 : v, 100); for (const v of r.q) s(v, 32000); for (let k = 0; k < 3; k++) s(r.rx[k] - r.x[k], 1000); for (const v of r.rq) s(v, 32000);
  s(r.del, 1e4); s(clamp(r.in.whip || 0, -1, 1), 100); u(r.gload, 50); u(r.air, 40); u(r.air ? r.pred?.t : 0, 40); u(r.wh[0].s, 1000); u(r.wh[1].s, 1000); s(i, 1); s(hit, 1); return btoa(String.fromCharCode(...new Uint8Array(d.buffer)));
}
export function unpack(text) { // null for anything that is not such a message
  let b; try { b = atob(text); } catch { return null; } if (b.length !== BYTES) return null; const d = new DataView(Uint8Array.from(b, c => c.charCodeAt(0)).buffer); let o = 8; const f = () => { o += 4; return d.getFloat32(o - 4); }, s = k => { o += 2; return d.getInt16(o - 2) / k; }, u = k => d.getUint8(o++) / k, n = (c, g) => Array.from({ length: c }, g), k = u(1);
  const a = { t: d.getFloat64(0), state: STATES[k & 3], soft: k >> 2 & 1, pedal: k >> 3 & 1, brake: k >> 4 & 1, trick: k >> 5 & 1, x: n(3, f), v: n(3, () => s(100)), q: n(4, () => s(32000)), rel: n(3, () => s(1000)), rq: n(4, () => s(32000)), del: s(1e4), whip: s(100), g: u(50), air: u(40), left: u(40), s: n(2, () => u(1000)), i: s(1), hit: s(1) }, l = Math.hypot(...a.q), m = Math.hypot(...a.rq);
  if (![a.t, ...a.x].every(Number.isFinite) || Math.abs(l - 1) > .1 || Math.abs(m - 1) > .1 || Math.max(...a.x.map(Math.abs)) > 2e4) return null; a.q = a.q.map(v => v / l); a.rq = a.rq.map(v => v / m); return a;
}
// Where somebody is s seconds after that message: on a thrown ball's path if they were in the air, else along the trail with its bends, and nobody falls faster than a ball does: that carries them off a lip
export function ahead(a, s, L, T) {
  const x = [...a.x], v = [...a.v]; let turn = 0; s = clamp(s, 0, .7); if (a.state === 'crash' || Math.hypot(...v) < .4) return { x, v, turn }; const fly = x[1] + v[1] * s - 4.905 * s * s;
  if (a.air > .03) { x[0] += v[0] * s; x[2] += v[2] * s; const h = T.h(x[0], x[2]); x[1] = s < a.left ? Math.max(fly, h + .45) : h + .62; v[1] -= 9.81 * Math.min(s, a.left); return { x, v, turn }; }
  const at = u => { const k = clamp(u | 0, 1, L.n - 3), f = u - k, X = q => L[q][k] + (L[q][k + 1] - L[q][k]) * f, tx = L.x[k + 1] - L.x[k - 1], tz = L.z[k + 1] - L.z[k - 1], l = Math.hypot(tx, tz) || 1; return [X('x'), X('z'), tx / l, tz / l]; }, i = clamp(a.i, 2, L.n - 3), [X, Z, tx, tz] = at(i), dx = x[0] - X, dz = x[2] - Z, u = clamp(i + (dx * tx + dz * tz) / L.ds, 1, L.n - 3), o = dz * tx - dx * tz, va = v[0] * tx + v[2] * tz, vo = v[2] * tx - v[0] * tz;
  const [A, C, bx, bz] = at(u), [X1, Z1, ux, uz] = at(clamp(u + va * s / L.ds, 1, L.n - 3)), o1 = o + vo * s * Math.exp(-2 * s), up = clamp(x[1] - T.h(x[0], x[2]), 0, 2); turn = Math.atan2(bz * ux - bx * uz, bx * ux + bz * uz); x[0] += X1 - A - uz * o1 + bz * o; x[2] += Z1 - C + ux * o1 - bx * o; x[1] = Math.max(T.h(x[0], x[2]) + up, fly);
  const c = Math.cos(turn), n = Math.sin(turn); [v[0], v[2]] = [v[0] * c + v[2] * n, v[2] * c - v[0] * n]; return { x, v, turn };
}
// Two bikes as three discs each, wheel, rider, wheel. What b does to a, or null: which way a is pushed, how deep they are in each other, how fast they come together and whether that is a's doing
export function touch(a, b) {
  let h = null; for (const p of discs(a)) for (const q of discs(b)) { const x = p[0] - q[0], z = p[2] - q[2], d = Math.hypot(x, z), deep = p[3] + q[3] - d; if (deep > 0 && Math.abs(p[1] - q[1]) < 1.05 && !(h?.deep >= deep)) h = { x: d > .01 ? x / d : 1, z: d > .01 ? z / d : 0, deep }; } if (h) { const mine = -(a.v[0] * h.x + a.v[2] * h.z), theirs = b.v[0] * h.x + b.v[2] * h.z; h.speed = mine + theirs; h.mine = mine >= theirs; } return h;
}
const discs = r => { const [x, y, z, w] = r.q, fx = 1 - 2 * (y * y + z * z), fy = 2 * (x * y + z * w), fz = 2 * (x * z - y * w), k = (d, R) => [r.x[0] + fx * d, r.x[1] + fy * d, r.x[2] + fz * d, R]; return [k(.62, .20), k(0, .30), k(-.60, .20)]; };

// The others are drawn lighter the further away they are. The points stay the same, but all that fall into one small cube become one: first a quarter, then a tenth of the triangles are left. Shadows always take the last step, and step 3 is nothing at all, for whoever is not in the picture
const CUBES = [.02, .04];
export function slim(g) {
  const p = g.attributes.position.array, t = g.attributes.tag, all = [g.index.array], n = p.length / 3; for (const c of CUBES) { const seen = new Map(), had = new Set(), to = new Uint32Array(n), out = [], f = v => Math.floor(p[v] / c) + 256; for (let i = 0; i < n; i++) { const k = ((f(i * 3) * 512 + f(i * 3 + 1)) * 512 + f(i * 3 + 2)) * 32 + t.array[i * t.itemSize + (t.itemSize > 2 ? 1 : 0)]; if (!seen.has(k)) seen.set(k, i); to[i] = seen.get(k); }
    for (let i = 0, I = all[0]; i < I.length; i += 3) { const a = to[I[i]], b = to[I[i + 1]], d = to[I[i + 2]]; if (a === b || b === d || a === d) continue; const lo = Math.min(a, b, d), hi = Math.max(a, b, d), k = (lo * n + a + b + d - lo - hi) * n + hi; if (!had.has(k)) { had.add(k); out.push(a, b, d); } } all.push(out); }
  let at = 0; g.steps = all.map(l => [(at += l.length) - l.length, l.length]).concat([[0, 0]]); const I = new Uint32Array(at); all.forEach((l, k) => I.set(l, g.steps[k][0])); g.setIndex(new THREE.BufferAttribute(I, 1)); return g;
}
const light = o => { const g = o.geometry; o.castShadow = false; if (o.isInstancedMesh || !g.index || !g.attributes.tag) return o; if (!g.steps) slim(g); o.big = g.steps[0][1] > 13e3; o.onBeforeRender = () => g.setDrawRange(...g.steps[o.step]); o.onBeforeShadow = () => g.setDrawRange(...g.steps[2]); return o; }; // big: only these throw a shadow

class Mate {
  constructor(crew, id) { this.crew = crew; this.id = id; this.a = this.was = this.g = this.actor = null; this.i = this.free = 0; this.tag = document.createElement('b'); this.dot = document.createElement('u'); this.tag.hidden = this.dot.hidden = true; $('#tags').append(this.tag); $('#bar').append(this.dot); }
  dress() { const m = this.crew.room.live?.mates.get(this.id), key = m && JSON.stringify([m.name, m.no, m.on]); if (!m || key === this.key) return; this.key = key; this.wide = 0; this.name = m.name; const p = document.createElement('i'); p.className = 'plate'; p.textContent = m.no; this.tag.replaceChildren(p, m.name); this.actor.wear(outfit(m.on, this.crew.game.w.p.kit, m.no)); }
  take(text) { const a = unpack(text); if (a && !(this.a?.t > a.t)) { this.was = this.a; this.a = a; if (a.state === 'crash' && this.was?.state !== 'crash' && Math.abs(a.hit) === this.crew.mark) this.crew.struck(this); } }
  tick(now, dt) {
    const a = this.a, { game } = this.crew, w = game.w; if (!a) return; if (!this.actor) { this.actor = this.crew.body(); w.scene.add(this.actor.group); } this.dress();
    const A = this.actor, s = Math.max(0, now - a.t) / 1000, P = ahead(a, s, game.L, w.T), q1 = new THREE.Quaternion(...a.q), back = q1.clone().invert(), q = q1.clone(), gap = this.was ? (a.t - this.was.t) / 1000 : 9; let g = this.g;
    if (a.air > .03 && this.was?.air > .03 && gap > .02 && gap < .6) { const d = q1.clone().multiply(new THREE.Quaternion(...this.was.q).invert()); if (d.w < 0) d.set(-d.x, -d.y, -d.z, -d.w); const n = Math.sqrt(1 - Math.min(1, d.w * d.w)); if (n > 1e-3) q.premultiply(new THREE.Quaternion().setFromAxisAngle(V(d.x / n, d.y / n, d.z / n), clamp(2 * Math.acos(clamp(d.w, -1, 1)) * Math.min(s, .3) / gap, -2, 2))); } else if (P.turn) q.premultiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), P.turn)); // keeps turning the way it did
    const down = a.state === 'crash', jump = !g || (g.crash && !down) || Math.hypot(...P.x.map((v, k) => v - g.x[k])) > 5, k = jump ? 1 : ease(a.air > .03 ? 16 : 11, dt); if (jump) { A.rag = null; A.wt = 1; g = this.g = { x: [...P.x], q: q.toArray(), rel: [...a.rel], wh: [0, 1].map(j => ({ s: a.s[j], om: 0 })), del: a.del, crash: null }; }
    const Q = new THREE.Quaternion(...g.q).slerp(q, k); g.q = Q.toArray(); for (let c = 0; c < 3; c++) { if (!jump && !down) g.x[c] += P.v[c] * dt; g.x[c] += (P.x[c] - g.x[c]) * k; g.rel[c] += (a.rel[c] - g.rel[c]) * k; } g.rx = V(...g.rel).applyQuaternion(back).applyQuaternion(Q).add(V(...g.x)).toArray(); g.rq = Q.clone().multiply(back).multiply(new THREE.Quaternion(...a.rq)).toArray();
    g.v = g.rv = P.v; g.speed = Math.hypot(...P.v); g.del += (a.del - g.del) * k; g.gload = a.g; g.pred = { t: Math.max(0, a.left - s) }; g.air = a.air && g.pred.t ? a.air + s : 0; g.trick = a.trick; g.in = { pedal: a.pedal, brake: a.brake, whip: a.whip }; g.wh.forEach((h, j) => { h.s += (a.s[j] - h.s) * k; h.om = g.speed / .36; });
    if (down && !g.crash) { A.ride(g, dt, 0); g.crash = {}; A.fall(g); } if (down) { A.bikeOnly(g, dt); A.group.updateMatrixWorld(); A.tumble(w.T, dt); } else A.ride(g, dt, a.pedal && !g.air && g.speed > .3 && g.speed < 19 ? Math.min(14, g.speed * .75 + 3) : game.level(A.bike.crankA)); A.group.updateMatrixWorld(true);
    this.i = clamp(a.i + (down ? 0 : g.speed * Math.min(s, .7) / game.L.ds), 0, game.L.n); this.quiet = s > 6; this.solid = a.state === 'ride' && !a.soft && s < 1.5;
  }
  show(c, names) { // the name over the head, the dot on the bar. names: the ones already there, [x, y, width], so that two never lie on each other
    const g = this.g, { game } = this.crew, low = game.state === 'gate'; /* at the start the names hang under the bikes: over the heads it says how to set off */ if (!g) return; const p = V(g.rx[0], g.rx[1] + (low ? -1.25 : .72), g.rx[2]), d = p.distanceTo(c.position), far = p.clone().applyMatrix4(c.matrixWorldInverse).z; this.look(d, game); p.project(c); const on = far < -1 && d < 150 && Math.abs(p.x) < 1.1 && Math.abs(p.y) < 1.1, H = $('#tags'); this.tag.hidden = !on;
    if (on) { const x = (p.x * .5 + .5) * H.clientWidth, w = this.wide ||= this.tag.offsetWidth + 6; let y = (.5 - p.y * .5) * H.clientHeight; for (const [a, b, l] of names) if (Math.abs(x - a) < (w + l) / 2 && Math.abs(y - b) < 25) y = low ? b + 25 : b - 25; names.push([x, y, w]); this.tag.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, ${low ? 20 : -100}%)`; this.tag.style.opacity = (clamp(1.25 - d / 130, .35, 1) * (this.quiet ? .4 : 1)).toFixed(2); } this.dot.hidden = false; this.dot.style.setProperty('--at', `${Math.min(100, this.i / (this.crew.game.L.n - 26) * 100)}%`);
  }
  look(d, game) { // how finely this one is drawn
    const A = this.actor, near = game.q.hq ? 14 : 5.5, G = A.group, k = d < near ? 0 : d < near * 4 ? 1 : 2, on = game.frustum.intersectsSphere(new THREE.Sphere(G.position.clone().add(V(0, .8, 0)), 1.7)); G.visible = d < 190 && (on || d < 12); if (A.bike !== this.bike) { this.bike = A.bike; this.step = null; this.parts = []; G.traverse(o => { if (o.isMesh) this.parts.push(light(o)); }); } const step = on ? k : 3, shade = d < 45; if (step === this.step && shade === this.shade) return; this.step = step; this.shade = shade; for (const o of this.parts) { o.step = step; if (o.big !== undefined) o.castShadow = o.big && shade; else o.visible = step < (o.isInstancedMesh ? 2 : 3); }
  }
  go() { this.tag.remove(); this.dot.remove(); if (this.actor) bury(this.actor); }
}
const bury = A => { A.group.removeFromParent(); A.u.tNum.value.dispose(); A.body.material.dispose(); A.body.customDepthMaterial.dispose(); A.bike.traverse(o => o.geometry?.dispose()); A.bike.mat.dispose(); }; // the shape of the body belongs to all of them

export async function muster(game, room) { // everybody else who is here, now and later
  const rider = await loadRider(false, item('bike', game.on?.bike).look.frame), all = new Map(), make = () => { const a = new Actor({ ...rider, cloth: null }); /* cloth physics for eight would be too much, theirs only looks like wind */ a.dirt(.22, game.w.p.mud); return a; }, add = id => { if (!all.has(id)) all.set(id, new Mate(crew, id)); return all.get(id); }; let spare = make(); // spare: ready to be drawn, so that the first one to turn up does not make the picture stop
  const crew = {
    game, room, all, mark: mark(room.live.me), hit: 0, shield: 0, sent: 0, was: '', from: 0, body() { const a = spare || make(); spare = null; return a; }, get held() { const left = (room.live?.go || 0) - room.now(); return left > 0 && left < 9000 ? left : 0; },
    line() { const k = room.slot, L = game.L, i = 2 + (k / 3 | 0) * Math.round(2.5 / L.ds), o = [0, 1, -1][k % 3] * Math.min(.9, L.w[i] - .3), tx = L.x[i + 2] - L.x[i], tz = L.z[i + 2] - L.z[i], l = Math.hypot(tx, tz); game.place(i, 2.8); game.r.reset([L.x[i] - tz / l * o, 0, L.z[i] + tx / l * o], [tx, L.y[i + 2] - L.y[i], tz], 2.8); for (let q = 0; q < 40; q++) game.r.step(.001); this.shield = 4; }, // at the start: rows of three
    tick(dt) {
      const now = room.now(), gate = game.state === 'gate', left = this.held, n = gate && left ? Math.ceil(left / 1000) : 0; if (!room.live) return; for (const m of all.values()) m.tick(now, dt); if (game.state === 'ride') { this.shield = Math.max(0, this.shield - dt); if (room.live.crash && !this.shield) this.bump(); } if (gate) this.from = now;
      $('#together').hidden = !(gate && !left && all.size); if (n && n !== this.n) game.ui.say(String(n), 'Everybody at the start goes together', 0); else if (!n && this.n) game.ui.say(...gate ? ['Go', '', .9] : ['', '', 0]); this.n = n; if (game.state !== this.was || now - this.sent >= (['ride', 'crash'].includes(game.state) ? 120 : 1000)) this.send();
    },
    send() { const S = game.state, now = room.now(); this.sent = now; this.was = S; room.tell(pack(game.r, { t: now, i: game.g.i, state: STATES.includes(S) ? S : 'done', still: !['ride', 'crash', 'done'].includes(S), soft: this.shield > 0, hit: S === 'crash' ? this.hit : 0 })); },
    struck(m) { // they fell over this rider, and their computer saw it first
      const r = game.r, { x, v, hit } = m.a, n = [r.x[0] - x[0], r.x[2] - x[2]], d = Math.hypot(...n) || 1; if (game.state !== 'ride' || r.crash || this.shield || !room.live.crash || d > 5) return; const k = clamp(((v[0] - r.v[0]) * n[0] + (v[2] - r.v[2]) * n[1]) / d, 2, 6); for (const u of [r.v, r.rv]) { u[0] += n[0] / d * k; u[2] += n[1] / d * k; } this.fell(m, hit < 0);
    },
    fell(m, mine) { this.hit = mark(m.id) * (mine ? 1 : -1); game.r.fail(mine ? `Crashed into ${m.name}` : `${m.name} crashed into you`); },
    bump() { // each of the two sees to their own half of it
      const r = game.r, t = performance.now(); if (r.crash) return; for (const m of all.values()) { const g = m.g; if (!m.solid || Math.abs(g.x[0] - r.x[0]) + Math.abs(g.x[2] - r.x[2]) > 4) continue; const h = touch(r, g); if (!h) continue; const push = Math.min(h.deep * .5, .05); for (const p of [r.x, r.rx]) { p[0] += h.x * push; p[2] += h.z * push; }
        if (h.speed < .3 || t < m.free) continue; m.free = t + 300; /* until their half of it can be seen here */ for (const v of [r.v, r.rv]) { v[0] += h.x * h.speed * .6; v[2] += h.z * h.speed * .6; } if (h.speed > 3.2) return this.fell(m, h.mine); game.sound.burst(900, .10, Math.min(.5, .1 + h.speed * .1), 'lowpass', 1); }
    },
    show() { const names = [], e = game.cam.position, d = m => m.g ? Math.hypot(m.g.x[0] - e.x, m.g.x[2] - e.z) : 1e9; for (const m of [...all.values()].sort((a, b) => d(a) - d(b))) m.show(game.cam, names); }, over(v) { room.done(v); },
    end() { room.hear(() => {}); room.tell(null); for (const m of all.values()) m.go(); all.clear(); if (spare) bury(spare); spare = null; $('#together').hidden = true; game.crew = null; },
  };
  room.hear((what, id, v) => { if (what === 'ride') add(id).take(v); else if (what === 'off') { all.get(id)?.go(); all.delete(id); } else if (what === 'here') { if (game.state === 'over') game.ui.rank?.(); } else if (what === 'left') crew.end(); }); for (const [id, v] of room.live.rides) add(id).take(v); try { spare.wear(outfit({}, game.w.p.kit, '07')); await game.R.compileAsync(spare.group, game.cam, game.w.scene); } catch (e) { console.warn(e); } return crew;
}
