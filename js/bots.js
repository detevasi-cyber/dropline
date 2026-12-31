// Racing against the computer. The bots ride with the same physics as the player, each at a pace and on a line of their own. To the rest of the game they look like a room (js/room.js): js/mates.js shows them, bumps into them and puts them into the result. All of it happens in this browser.
import { BIKE, Rider } from './physics.js'; import { Guide, autopilot, restart } from './guide.js'; import { SHOP, mount, ride } from './gear.js'; import { loadBike } from './bike.js'; import { pack, touch, grid } from './mates.js'; import { judge, fresh, landed, passed } from './score.js';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, any = l => l[Math.random() * l.length | 0], mix = l => l.map(v => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(e => e[1]);
const NAMES = ['Milo', 'Nora', 'Finn', 'Ida', 'Taro', 'Lena', 'Oskar', 'Zoe', 'Ravi', 'Mika', 'Juna', 'Pablo'];
export const LEVELS = [ // slip: how many landings in a hundred go wrong, five times as many on the judged ridge. show, flip: how many jumps in ten get a whip, and on the judged venue a flip or a 360
  { name: 'Easy', slip: 4, show: 2, flip: 0 }, { name: 'Medium', slip: 2.5, show: 4, flip: 1.5 }, { name: 'Hard', slip: 1.2, show: 6, flip: 4 }, { name: 'Pro', slip: .4, show: 8, flip: 9 },
];
// How fast each level rides, 1 is what the trail was built for. Set after the runs of real players up to the end of 2026: their slower quarter, their middle, their best quarter and their best. Then the places that need care, [from sample, to sample, no faster than this]: found by practising there and falling
const TRAIL = {
  hardline: [[.77, .915, 1.09, 1.25], [1085, 1180, 1], [1180, 1290, 1.2], [1440, 1675, 1.1], [1675, 1780, 1.2], [2790, 2868, 1.17], [2954, 3164, 1], [3557, 3780, 1], [3780, 4065, 1.22], [4075, 4250, 1]],
  genoa: [[.71, .805, .89, 1.02], [1370, 1448, 1.1], [3383, 3461, 1.1]],
  leogang: [[.95, 1.06, 1.15, 1.28], [85, 165, 1.06], [165, 221, 1.2], [221, 361, 1], [361, 385, 1.15], [715, 831, 1.12], [938, 1084, 1.08], [1166, 1319, 1], [2114, 2236, 1.12], [2809, 2951, 1.1], [3127, 3413, 1.28], [3478, 3644, 1.18], [3915, 4050, 1]],
  redwood: [[.5, .73, .89, 1.06], [790, 868, 1.03], [1152, 1251, 1.05], [1841, 1927, 1], [2946, 3031, 1], [3196, 3360, 1]],
  zablotny: [[.75, .9, .98, 1.05]], genon: [[.75, .9, .98, 1.05]], steenbergen: [[.75, .9, .98, 1.05]],
};

export class Bot {
  ms = 1; // how finely the physics are reckoned: the player's always in steps of 1 ms
  constructor(n, name, good, k) { this.good = good; this.level = LEVELS[good]; this.k = k; /* n: a number of their own, k: from 0, the slowest of the field, to 1 */ this.lane = Math.random() * 1.4 - .7; const on = { bike: '' }; for (const s in SHOP) on[s] = any(SHOP[s].filter(i => i.id !== 'own')).id; this.card = { id: 'bot' + n, name, no: String(10 + n * 12 + Math.random() * 12 | 0), on, last: 0, when: 0 }; }
  start(L, T, k) { this.L = L; this.g = new Guide(L); this.r = new Rider(T); this.r.aidLand = true; this.r.aidBrake = !this.g.steep; this.run = fresh(L); const [paces, ...care] = TRAIL[L.id]; if (!L.care) { L.care = new Float32Array(L.n).fill(9); for (const [a, b, p] of care) L.care.fill(p, a, b); } this.pace = paces[this.good] * (.94 + .1 * this.k + Math.random() * .02); this.wave = Math.random() * 6; this.wait = .05 + Math.random() * .35; this.time = this.acc = this.ch = 0; this.side = 0; this.trick = null; this.fails = {}; this.card.last = 0; const [i, x, d, o] = grid(L, k); this.put(i, x, d, 2.8); this.side = o; this.state = 'gate'; }
  put(i, x, d, v) { const r = this.r; this.g.reset(i); r.reset(x, d, v); r.landing = this.seen = null; for (let k = 0; k < 40; k++) r.step(.001); this.soft = 2.5; this.stuck = 0; this.state = 'ride'; }
  again() { const { L, g, run } = this, F = restart(L, g.i).F, n = F ? this.fails[F.name] = (this.fails[F.name] || 0) + 1 : 0, { at: i } = restart(L, g.i, n > 1); if (n > 1) { const e = run.feats.find(e => e.f === F); if (e) e.miss = true; } this.side = 0; this.put(i, [L.x[i], 0, L.z[i]], [L.x[i + 2] - L.x[i], L.y[i + 2] - L.y[i], L.z[i + 2] - L.z[i]], i < 8 ? 2.8 : Math.min(L.v[i] * .96, 14)); } // back on the trail after a fall, below a jump that has thrown them twice
  drive() { // every 8 ms, as for the player
    const { r, g, L } = this, I = r.in, up = r.air > .05, V = r.speed; autopilot(r, g, Math.min(this.pace * (1 + .02 * Math.sin(this.time * .3 + this.wave)), L.care[g.i]), this.side); if (this.state === 'done') { I.kff = I.pedal = I.flip = I.spin = I.whip = 0; I.brake = up ? 0 : .4; return; } // straight on: the trail ends here
    if (g.steep) I.brake = Math.min(I.brake, .6); // Leogang's woods: pulling harder throws them over the bars. Measured: .15 falls a run instead of .73, there without the brake assist
    const P = g.next(V), slow = P && g.next(Math.max(0, V - .8)).need === 'slow'; /* with a little to spare */ if (!up && slow) { I.pedal = 1; I.brake = 0; } else if (!up && P?.need === 'fast') { I.pedal = 0; I.brake = Math.max(I.brake, g.steep ? .28 : .45); } if (!up && !slow && V > this.hold) { I.pedal = 0; I.brake = Math.max(I.brake, .35); } // enough for the next lip and not too much, however fast they like to ride. hold: somebody is right in front
    if (!up && P && P.d < 7 && P.f !== this.trick?.f) { const big = P.f.D / Math.max(V, 5) > 1 && L.judged && Math.random() * 10 < this.level.flip, w = Math.random() * 10 < this.level.show ? (.45 + Math.random() * .55) * (Math.random() < .5 ? -1 : 1) : 0; this.trick = { f: P.f, flip: big && Math.random() < .7 ? any([-1, 1]) : 0, whip: w }; if (big && !this.trick.flip) this.trick.spin = any([-1, 1]); }
    const t = this.trick, on = t && g.i < (t.f.iE || t.f.i0 + 20) && g.i > t.f.i0 - 12; I.flip = on ? t.flip : 0; I.spin = on ? t.spin || 0 : 0; I.whip = on && up && !t.flip && !t.spin ? t.whip : 0; if (up) this.run.whip = Math.max(this.run.whip, Math.abs(r.lean ?? 0) * .5 + Math.abs(I.whip) * Math.min(.5, r.air * .5));
  }
  look(all, dt) { // a line of their own, and round whoever is in the way. all: everybody on the trail, { i, off, v }
    const { g, L } = this, wide = Math.max(0, L.w[Math.min(L.n - 1, g.i)] - .45), P = g.next(this.r.speed); let to = this.lane * Math.min(.8, wide) * (P && P.d < 22 ? .4 : 1); this.hold = 1e9; for (const o of all) if (o.r !== this.r) { const d = (o.i - g.i) * L.ds, a = o.off - (g.off + this.side); if (d < -.5 || d > 9 || Math.abs(a) > 1.1) continue; const way = a > 0 ? -1.2 : 1.2; to = clamp(Math.abs(o.off + way) > wide && Math.abs(o.off - way) < wide ? o.off - way : o.off + way, -wide, wide); /* on the side they are on already, if there is room */ if (d > .8 && d < 3.2 && Math.abs(a) < .75) this.hold = Math.min(this.hold, o.v + .2); } this.side += clamp(to - this.side, -1.1 * dt, 1.1 * dt);
  }
  tick(dt, clock, judged) { // clock: seconds since the start
    if (this.state === 'gate') { if ((this.wait -= dt) > 0) return; this.state = 'ride'; } this.soft = Math.max(0, this.soft - dt); this.time += dt; const { r, g, L, run } = this; if (this.state === 'crash') { if ((this.down += dt) > 2.6 && !this.card.last) this.again(); return; } if (this.state === 'done' && (r.speed < .5 || (this.out += dt) > 5)) { r.v = [0, 0, 0]; r.rv = [0, 0, 0]; return; } run.t = clock;
    this.acc = Math.min(this.acc + dt, .06); for (const h = this.ms / 1000; this.acc >= h; this.acc -= h) { if (this.ch++ % (8 / this.ms) === 0) this.drive(); r.step(h); if (r.crash) { this.state = 'crash'; this.down = 0; if (!this.card.last) run.crashes++; return; } }
    if (r.landing && r.landing !== this.seen) { this.seen = r.landing; landed(run, r.landing); if (r.landing.air > .4 && Math.random() * 100 < this.level.slip * (L.judged ? 5 : 1)) return r.fail('Landed badly'); } passed(run, g.i); if (this.state === 'done') return; if (g.i >= L.n - 26) { this.state = 'done'; this.out = 0; this.card.last = judged ? judge(run).total : clock; return true; }
    this.stuck = r.speed < .6 ? this.stuck + dt : 0; if (g.dist > 14 || Math.abs(g.off) > 9 || this.stuck > 3) this.again();
  }
  hit(o, hard) { // what somebody else does to this one, js/mates.js does the same for the player. hard: they can knock each other over
    const r = this.r, h = this.state === 'ride' && !this.soft && touch(r, o); if (!h) return; const p = Math.min(h.deep * .5, .05), v = Math.max(0, h.speed) * .6; for (const x of [r.x, r.rx]) { x[0] += h.x * p; x[2] += h.z * p; } for (const u of [r.v, r.rv]) { u[0] += h.x * v; u[2] += h.z * v; } if (hard && h.speed > 3.2) r.fail('Knocked over');
  }
}

export async function race({ many, good, crash }) { // everything js/mates.js wants from a room, and two things more: ready and tick
  const names = mix(NAMES), all = Array.from({ length: many }, (_, k) => new Bot(k, names[k], good, many > 1 ? k / (many - 1) : .5)), bikes = mix(SHOP.bike.filter(b => b.id !== 'own')), crowd = many > 3 && globalThis.matchMedia?.('(pointer: coarse)').matches; all.forEach((b, k) => { b.card.on.bike = bikes[k].id; if (crowd) b.ms = 2; /* a crowd on a phone: half the work, the same times, a few more falls in the steepest bends */ }); await Promise.all(all.map(b => loadBike(ride(b.card.on), false).catch(() => 0)));
  let t = 0, late = 0, game = null, theirs = null, hear = () => {}; const live = { me: 'me', crash, go: 0, mates: new Map(all.map(b => [b.card.id, b.card])), rides: new Map() };
  return { live, bots: all, slot: 0, hint: 'Pedal on Go', now: () => t, hear(f) { hear = f; }, tell() {}, done() {},
    ready(g) { game = g; const mine = { ...BIKE }; mount(); theirs = { ...BIKE }; g.L.judged = !g.w.race; mix(all).forEach((b, k) => b.start(g.L, g.w.T, k + 1)); Object.assign(BIKE, mine); late = 0; live.go = t + 3000; }, // they always sit on a normal downhill bike, whatever the player rides
    place: () => game.w.race ? 1 + all.filter(b => b.card.last || b.g.i > game.g.i).length : 0, // where the player is right now
    tick(dt) {
      t += dt * 1000; const S = game.state, off = t >= live.go, s = game.run, me = { r: game.r, i: game.g.i, off: game.g.off, v: game.r.speed }, on = all.map(b => ({ r: b.r, i: b.g.i, off: b.g.off + b.side, v: b.r.speed })), mine = { ...BIKE }; if (off) { s.going = true; /* one clock for everybody, from the word go */ if (S === 'gate') s.t += dt; if (S === 'done' || S === 'over') late += dt; }
      Object.assign(BIKE, theirs); try { for (const b of all) { if (off) { b.look(['ride', 'gate'].includes(S) ? [...on, me] : on, dt); if (live.crash && S === 'ride' && !game.r.crash && !game.crew.shield) b.hit(game.r, true); for (const o of all) if (o !== b && o.state === 'ride' && !o.soft && Math.abs(o.g.i - b.g.i) < 12) b.hit(o.r); if (b.tick(dt, s.t + late, !game.w.race)) { b.card.when = t; hear('here'); } } hear('ride', b.card.id, pack(b.r, { t, i: b.g.i, state: b.state, still: b.state === 'gate', soft: b.soft > 0 })); } } finally { Object.assign(BIKE, mine); }
    },
  };
}
