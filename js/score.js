// Run scoring. Hardline and Cerro Abajo are races against the clock; the desert run is judged out of 100 in four quarters.
export const RACE = { hardline: [['Jackson Goldstone', 197.096], ['Asa Vermette', 197.329]], genoa: [['Roger Vieira', 157.798], ['Johannes Fischbach', 159.301], ['Adrien Loron', 159.409], ['Sebastián Holguín', 159.966]], leogang: [['Jackson Goldstone', 177.229], ['Loïc Bruni', 177.288], ['Henri Kiefer', 177.764], ['Lachlan Stevens-McNab', 178.437]], redwood: [['Trail builder', 144]] };
export const JUDGED = [['Hayden Zablotny', 96.00], ['Thomas Genon', 94.35], ['Tom van Steenbergen', 94.00]];
const TRICK = { back: 7, front: 8.5, spin: 7, whip: 3 };
export const clock = t => { t = Math.max(0, t); const m = Math.floor(t / 60); return `${m}:${(t - m * 60).toFixed(2).padStart(5, '0')}`; };
export function judge(run) { // run: { feats: [{ weight, done }], air, airRef, tricks: ['back', ...], hard, crashes, t, tRef }
  const w = run.feats.reduce((s, f) => s + f.weight, 0) || 1, line = 25 * run.feats.reduce((s, f) => s + (f.done ? f.weight : 0), 0) / w, air = 25 * Math.min(1, .86 * run.air / Math.max(run.airRef, .1)), seen = {};
  let trick = 7; for (const k of run.tricks) { seen[k] = (seen[k] || 0) + 1; trick += TRICK[k] * (seen[k] > 1 ? .5 ** (seen[k] - 1) : 1); } trick = Math.min(25, trick);
  const control = Math.max(0, 25 - run.hard * 1.2 - run.crashes * 13 - Math.max(0, run.t / run.tRef - 1.12) * 30); return { line, air, trick, control, total: Math.min(100, line + air + trick + control) };
}
// What a run earns, in cogs: a list of [for what, how much]. A run that is broken off still pays for the way down so far
const PRIZE = { back: 40, front: 50, spin: 45, whip: 10 };
export function pay(run, { metres, done = false, place = 9, better = false }) { // run: as above. place: 1 is first
  const jumps = run.feats.filter(f => f.done && f.f?.type !== 'roll').length, seen = {}; let tricks = 0; for (const k of run.tricks) { seen[k] = (seen[k] || 0) + 1; tricks += PRIZE[k] * .5 ** (seen[k] - 1); } // the same trick again is worth half, as with the judges
  return [[`${metres < 1000 ? `${Math.round(metres / 10) * 10} m` : `${(metres / 1000).toFixed(1)} km`} ridden`, metres / 20], [`${jumps} ${jumps === 1 ? 'jump' : 'jumps'}`, jumps * 12], ['tricks', tricks], ['finish', done && 60], ['no falls', done && !run.crashes && 60], [['', 'first place', 'second place', 'third place'][place], done && [0, 150, 100, 60][place]], ['best run yet', done && better && 40]].map(([t, n]) => [t, Math.round(n || 0)]).filter(e => e[1] > 0);
}
