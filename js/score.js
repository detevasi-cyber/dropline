// Run scoring. Hardline and Cerro Abajo are races against the clock; the desert run is judged out of 100 in four quarters.
export const RACE = { hardline: [['Jackson Goldstone', 197.096], ['Asa Vermette', 197.329]], genoa: [['Roger Vieira', 157.798], ['Johannes Fischbach', 159.301], ['Adrien Loron', 159.409], ['Sebastián Holguín', 159.966]], leogang: [['Jackson Goldstone', 177.229], ['Loïc Bruni', 177.288], ['Henri Kiefer', 177.764], ['Lachlan Stevens-McNab', 178.437]], redwood: [['Trail builder', 144]] };
export const JUDGED = [['Hayden Zablotny', 96.00], ['Thomas Genon', 94.35], ['Tom van Steenbergen', 94.00]];
const TRICK = { back: 7, front: 8.5, spin: 7, whip: 3 };
export const clock = t => { t = Math.max(0, t); const m = Math.floor(t / 60); return `${m}:${(t - m * 60).toFixed(2).padStart(5, '0')}`; };
export const fresh = L => ({ t: 0, going: false, crashes: 0, hard: 0, air: 0, tricks: [], best: 0, feats: L.feats.filter(f => f.type === 'jump' || f.type === 'roll').map(f => ({ f, weight: 1 + (f.drop || 1) * .25 + (f.D || 3) * .06, done: false })), airRef: L.feats.reduce((a, f) => a + (f.D ? f.D / (f.v * .92) : 0), 0) * .95, tRef: L.bot, fails: {}, whip: 0 }); // a run that has not begun
export function landed(s, l) { // a landing goes into the run. Returns the tricks it brought, for the screen
  const names = []; if (l.air > .3) { s.air += l.air; s.best = Math.max(s.best, l.air); if (l.vn > 5.6) s.hard++; const T = l.trick, R = l.rot || [0, 0, 0]; if (T?.flip && Math.abs(R[0]) > 3.4) { const k = T.flip > 0 ? 'back' : 'front'; s.tricks.push(k); names.push(k === 'back' ? 'Backflip' : 'Front flip'); } else if (T?.spin && Math.abs(R[1]) > 3.2) { s.tricks.push('spin'); names.push('360'); } else if (s.whip > .30) { s.tricks.push('whip'); names.push('Whip'); } } s.whip = 0; return names;
}
export const passed = (s, i) => { for (const e of s.feats) if (!e.done && i > (e.f.iE || e.f.i0 + 20)) e.done = i < (e.f.iO || e.f.i0) + 400 && !e.miss; }; // the jumps behind a rider who has come down to sample i
export function judge(run) { // run: { feats: [{ weight, done }], air, airRef, tricks: ['back', ...], hard, crashes, t, tRef }
  const w = run.feats.reduce((s, f) => s + f.weight, 0) || 1, line = 25 * run.feats.reduce((s, f) => s + (f.done ? f.weight : 0), 0) / w, air = 25 * Math.min(1, .86 * run.air / Math.max(run.airRef, .1)), seen = {};
  let trick = 7; for (const k of run.tricks) { seen[k] = (seen[k] || 0) + 1; trick += TRICK[k] * (seen[k] > 1 ? .5 ** (seen[k] - 1) : 1); } trick = Math.min(25, trick);
  const control = Math.max(0, 25 - run.hard * 1.2 - run.crashes * 13 - Math.max(0, run.t / run.tRef - 1.12) * 30); return { line, air, trick, control, total: Math.min(100, line + air + trick + control) };
}
// How good somebody rides, as a number: 0 like an Easy bot, 1 Medium, 2 Hard, 3 Pro, and anything between, two steps below and one above. BRINGS: what bots of these seven levels bring home on each line on average, in seconds or points
const BRINGS = { hardline: [351.1, 290.4, 237.8, 210.8, 190.1, 180.4, 177.5], genoa: [310.4, 246.7, 208.1, 188.5, 177.1, 163.4, 157], leogang: [325.6, 235.2, 192.7, 177.1, 169.8, 162.2, 161.7], redwood: [237.6, 207.3, 193.9, 172.6, 159.5, 147.8, 143.2], zablotny: [57.3, 61.2, 68.4, 74.1, 82.1, 88.9, 91.2], genon: [55.6, 63.2, 68.7, 76.8, 87, 92.3, 94], steenbergen: [53.5, 59.1, 66.1, 73.9, 89.7, 96.6, 97.7] };
export const between = (l, lv) => { const x = Math.max(0, Math.min(6, lv + 2)), i = Math.min(5, x | 0); return l[i] + (l[i + 1] - l[i]) * (x - i); }; // the value for a level out of seven
export function levelOf(id, v) { const l = BRINGS[id]; if (!l) return NaN; const up = Math.sign(l[6] - l[0]); let i = 0; while (i < 5 && (v - l[i + 1]) * up > 0) i++; return Math.max(0, Math.min(6, i + (v - l[i]) / (l[i + 1] - l[i]))) - 2; } // and back: how good whoever brought this home is
// What a run earns, in cogs: a list of [for what, how much]. A run that is broken off still pays for the way down so far
const PRIZE = { back: 40, front: 50, spin: 45, whip: 10 };
export function pay(run, { metres, done = false, place = 9, better = false }) { // run: as above. place: 1 is first
  const jumps = run.feats.filter(f => f.done && f.f?.type !== 'roll').length, seen = {}; let tricks = 0; for (const k of run.tricks) { seen[k] = (seen[k] || 0) + 1; tricks += PRIZE[k] * .5 ** (seen[k] - 1); } // the same trick again is worth half, as with the judges
  return [[`${metres < 1000 ? `${Math.round(metres / 10) * 10} m` : `${(metres / 1000).toFixed(1)} km`} ridden`, metres / 20], [`${jumps} ${jumps === 1 ? 'jump' : 'jumps'}`, jumps * 12], ['tricks', tricks], ['finish', done && 60], ['no falls', done && !run.crashes && 60], [['', 'first place', 'second place', 'third place'][place], done && [0, 150, 100, 60][place]], ['best run yet', done && better && 40]].map(([t, n]) => [t, Math.round(n || 0)]).filter(e => e[1] > 0);
}
