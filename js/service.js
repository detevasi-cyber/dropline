// Wear and service. A ride wears the parts of the bike it was ridden on, each by its time on the trail and by the work it really did, which js/physics.js counts. A part that is through wants a service in the workshop. Without one it works worse from ride to ride.
import { BIKE } from './physics.js'; import { built } from './parts.js'; import { bikeOf } from './gear.js'; import { riders } from './riders.js';
// What a part can take: so many minutes, or so many kilojoules. An everyday race run uses up about as much of the one as of the other, and then brakes last 15 of them and a frame 35
const LIFE = { frame: [200, 570], fork: [110, 360], shock: [135, 480], brakes: [85, 6400] }, SHARE = { frame: .54, fork: .21, shock: .13, brakes: .12 }; // SHARE: of the price of a complete bike
const LATE = { frame: 'Play in the bearings: it finds its line later', fork: 'Dry seals, tired oil: the front dives and slams', shock: 'Dry seals, tired oil: the rear sits deep and slams', brakes: 'Thin pads: it takes longer to stop' }, clamp = (v, a, b) => v < a ? a : v > b ? b : v;

export function partsOn(on) { // of the bike somebody rides. through: 0 like new, 1 due, 2 as bad as it gets. cost: of a service, a fifth of what the part costs
  const b = bikeOf(on), own = on.bike === 'own', set = own ? built(on) : b.set || {};
  return Object.keys(LIFE).filter(s => !own && !b.set || set[s]).map(s => { const p = set[s], key = own ? `${s}:${p.id}` : `${b.id}:${s}`, name = s[0].toUpperCase() + s.slice(1), through = Math.min(2, riders.worn(key)); return { id: s, key, name, full: p?.name || name, through, left: Math.round((1 - through) * LIFE[s][0] / 2 / 5) * 5, late: LATE[s], cost: Math.max(30, Math.round((own ? p.cost : Math.min(b.cost, 5000) * SHARE[s]) / 50) * 10) }; }); // left: minutes on the trail
}
export const due = on => partsOn(on).filter(p => p.through >= 1).sort((a, b) => b.through - a.through), dueText = (l = due(riders.me.on)) => !l.length ? '' : l.length > 1 ? `${l.length} parts need a service` : `Your ${l[0].id} ${l[0].id === 'brakes' ? 'need' : 'needs'} a service`;
export const spent = (on, r) => Object.fromEntries(partsOn(on).map(p => { const [min, kJ] = LIFE[p.id]; return [p.key, Math.round((r.time / 60 / min + r.work[p.id] / 1000 / kJ) * 1000)]; })); // what a ride took out of the parts, in thousandths of their life
export const late = on => Object.fromEntries(partsOn(on).map(p => [p.id, clamp(p.through - 1, 0, 1)]));
export function tire({ frame = 0, fork = 0, shock = 0, brakes = 0 } = {}) { // puts what is overdue on the bike that js/gear.js has just set up, from 0 to 1. In the end even the best part is about as bad as a new one with a single star, and those can be ridden everywhere
  const to = (o, k, v, t) => { o[k] += (v - o[k]) * t; };
  [shock, fork].forEach((t, i) => { const w = BIKE.wheels[i], r = .2 / w.travel; if (w.travel > .05) { to(w, 'cc', [250, 225][i] * r ** .5, t); to(w, 'cr', [400, 350][i] * r ** .5, t); to(w, 'fr', 120, t); to(w, 'k1', w.k1 * .8, t); to(w, 'k3', 6e4 * r ** 3, t); } }); // dry seals stick, air and oil get out: it sits deep and slams through
  to(BIKE, 'stop', .46, brakes); to(BIKE, 'firm', .87, frame); to(BIKE, 'land', BIKE.land * .95, (fork + shock) / 2);
}
