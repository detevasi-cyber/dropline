// The leaderboard: every run of every player who is signed in, for everybody to see, live. Only the game's own website has a database for it (signin.js), other places have a link to it.
import { store, riders, faster } from './riders.js'; import { door } from './signin.js'; import { clock } from './score.js';
const $ = s => document.querySelector(s), PAGE = 50, MOST = 500; // MOST: runs kept of one rider on one line
// What a board is called, and what can be real on it: no faster than 0.7 of the winning time, no more than 100 points. firestore.rules has the same numbers
export const LINES = { 'hardline:hardline': ['Hardline, Maydena', 138], 'genoa:genoa': ['Cerro Abajo, Genoa', 110], 'leogang:leogang': ['World Cup, Leogang', 124], 'redwood:redwood': ['Old Growth, California', 100], 'rampage:zablotny': ['Rampage, Zablotny line', 100], 'rampage:genon': ['Rampage, Genon line', 100], 'rampage:steenbergen': ['Rampage, Van Steenbergen line', 100] };
export const show = (k, v) => faster(k) ? clock(v) : v.toFixed(2);
const real = (k, v) => Number.isFinite(v) && (faster(k) ? v >= LINES[k][1] && v <= 3600 : v >= 0 && v <= LINES[k][1]), order = k => faster(k) ? (a, b) => a - b : (a, b) => b - a;
const at = ({ F, db }, line, u, r) => F.doc(db, 'board', line, 'riders', `${u}_${r}`), queue = f => store.set('unsent', f(store.get('unsent', [])).slice(-300));
export const day = (t = Date.now()) => { const d = new Date(t + 72e5); return `${d.getUTCFullYear()}-${d.getUTCMonth() + 1}-${d.getUTCDate()}`; }; // the date where the game is at home, two hours ahead of UTC

let waiting = null, sending = Promise.resolve(), failed = false; // waiting: the last run of somebody who is not signed in
async function put(k, u, { r, line }, vs) { // without a line: a new name or number, or a rider who is gone, on every board
  const me = riders.list.find(e => e.id === r); await Promise.all((line ? [line] : Object.keys(LINES)).map(l => { const ref = at(k, l, u, r); return me ? k.F.runTransaction(k.db, async t => { const old = (await t.get(ref)).data(), runs = [...old?.runs || [], ...vs].sort(order(l)).slice(0, MOST); if (runs.length) t.set(ref, { name: me.name, no: me.no, best: runs[0], runs }); }) : k.F.deleteDoc(ref); }));
}
export const board = {
  ride() { // a ride starts: one more today, and one more player if this browser has not been counted today. Nothing else about them is sent, and nothing is lost if it fails
    if (!door.can) return; const d = day(), fresh = store.get('day') !== d; fetch(`https://firestore.googleapis.com/v1/${door.base}:commit`, { method: 'POST', body: JSON.stringify({ writes: [{ transform: { document: `${door.base}/days/${d}`, fieldTransforms: [['rides', 1], ['players', +fresh]].map(([fieldPath, n]) => ({ fieldPath, increment: { integerValue: n } })) } }] }) }).then(r => { if (r.ok) store.set('day', d); }, () => {}); },
  add(line, v) { v = Math.round(v * 100) / 100; if (!door.can || !LINES[line] || !real(line, v)) return; if (!door.who) { waiting = { line, v }; return; } queue(q => [...q, { u: door.who.id, r: riders.me.id, line, v, n: Math.random() }]); return this.send(); },
  touch(r) { if (door.who) { queue(q => [...q, { u: door.who.id, r, n: Math.random() }]); this.send(); } },
  send() { return sending = sending.then(async () => { // whatever does not get through stays in this browser and goes up the next time
    if (!door.who) return; const u = door.who.id, jobs = new Map(); for (const e of store.get('unsent', [])) if (e.u === u) { const k = `${e.r} ${e.line}`; jobs.set(k, [...jobs.get(k) || [], e]); } if (!jobs.size) return; failed = false;
    for (const es of jobs.values()) try { await put(await door.kit(), u, es[0], es.filter(e => e.line).map(e => e.v)); queue(q => q.filter(e => !es.some(o => o.n === e.n))); } catch (e) { failed = true; console.warn(e); } foot(); }); },
  joined() { if (waiting) { const { line, v } = waiting; waiting = null; riders.record(line, v); this.add(line, v); } else this.send(); foot(); }, // the run they signed in for comes along
  async drop(ids) { const k = await door.kit(), u = door.who.id; queue(q => q.filter(e => e.u !== u)); await Promise.all(ids.flatMap(r => Object.keys(LINES).map(l => k.F.deleteDoc(at(k, l, u, r)).catch(e => { if (e.code !== 'permission-denied') throw e; })))); }, // refused: this project has no board yet, so there is nothing to delete
  open(line) { if (LINES[line]) $('#bLine').value = line; most = PAGE; $('#board').showModal(); $('#board').scrollTop = 0; watch(); }, foot,
};

// ---- the window
let stop = null, turn = 0, most = PAGE, live = '', today = ''; const tell = () => { $('#bSay').textContent = live + today; }, say = t => { live = t; tell(); }, some = (n, one) => `${n} ${n === 1 ? one : one + 's'}`, make = (tag, text, cls = '') => Object.assign(document.createElement(tag), { textContent: text, className: cls });
function foot() {
  const who = door.who, line = $('#bLine').value, me = riders.me, late = failed && who && store.get('unsent', []).some(e => e.u === who.id && e.line);
  $('#bMe').textContent = who ? `You ride as ${me.name}, number ${me.no}. Everyone can see that and your runs here.${late ? ' Your last run is not up yet. It goes up by itself as soon as that works.' : ''}` : waiting?.line === line ? `Sign in to put your ${show(line, waiting.v)} on it.` : 'Sign in, and your runs go on it.'; $('#bIn').hidden = !!who; $('#bName').hidden = !who;
}
async function watch() {
  stop?.(); stop = null; const mine = ++turn, line = $('#bLine').value, on = () => mine === turn && $('#board').open, bad = e => { if (on()) { console.warn(e); $('#ranks').replaceChildren(); $('#bMore').hidden = true; say(e.code === 'permission-denied' ? `The leaderboard is not switched on yet.${door.who ? ' Your runs are kept and go up as soon as it is.' : ''}` : 'The leaderboard did not load. Check your connection and open it again.'); } }; $('#ranks').replaceChildren(); $('#bMore').hidden = true; say('Loading'); foot(); let first = true;
  try { const { F, db } = await door.kit(); if (!on()) return; const off = [F.onSnapshot(F.doc(db, 'days', day()), s => { const n = s.data(); today = n ? ` All venues today: ${some(+n.players, 'player')}, ${some(+n.rides, 'ride')}.` : ''; if (on()) tell(); }, () => {}), F.onSnapshot(F.query(F.collection(db, 'board', line, 'riders'), F.orderBy('best', faster(line) ? 'asc' : 'desc'), F.limit(most)), { includeMetadataChanges: true }, s => { if (!on()) return; if (s.metadata.fromCache && !s.size) return say('No connection to the leaderboard. It appears as soon as there is one.'); draw(s, line, first ? [] : s.docChanges().filter(c => c.type !== 'removed').map(c => c.doc.id)); first = false; }, bad)]; stop = () => off.forEach(f => f()); } catch (e) { bad(e); }
}
function draw(s, line, news) { // what comes from other people is only ever shown as text, and only if it can be real
  const R = $('#ranks'), wide = new Set([...R.querySelectorAll('details[open]')].map(e => e.dataset.id)), focus = document.activeElement.closest?.('#ranks details')?.dataset.id, u = door.who?.id; let n = 0, place = 0, last = null, runs = 0;
  R.replaceChildren(...s.docs.flatMap(d => { const o = d.data(), best = +o.best; if (!real(line, best)) return []; const all = (Array.isArray(o.runs) ? o.runs : []).filter(v => real(line, v) && order(line)(best, v) <= 0).sort(order(line)); n++; if (best !== last) place = n; last = best; runs += all.length || 1;
    const e = make('details', '', `${u && d.id.startsWith(u + '_') ? 'you ' : ''}${news.includes(d.id) ? 'news' : ''}`), h = make('summary', ''), list = make('ol', ''); e.dataset.id = d.id; e.open = wide.has(d.id); h.append(make('b', place), make('i', String(o.no ?? '').replace(/\D/g, '').slice(0, 3), 'plate'), make('span', String(o.name ?? '').slice(0, 16) || 'Rider'), make('em', show(line, best))); list.append(...(all.length ? all : [best]).map(v => make('li', show(line, v)))); e.append(h, make('p', all.length > 1 ? `All ${all.length} runs, best first` : 'One run so far'), list); return [e]; }));
  if (focus) R.querySelector(`[data-id="${CSS.escape(focus)}"] summary`)?.focus(); $('#bMore').hidden = s.size < most; say(!n ? 'Nobody has finished here yet. Be the first.' : `Live. ${s.size < most ? some(n, 'rider') : `The best ${n} riders`}, ${some(runs, 'run')}. Press a rider for more.`);
}
if (door.can) {
  for (const k in LINES) $('#bLine').append(new Option(LINES[k][0], k)); $('#bLine').addEventListener('change', () => { most = PAGE; watch(); }); $('#bMore').addEventListener('click', () => { most += PAGE; watch(); });
  $('#bShut').addEventListener('click', () => $('#board').close()); $('#board').addEventListener('close', () => { turn++; stop?.(); stop = null; }); addEventListener('online', () => board.send());
}
