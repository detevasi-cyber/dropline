// Riders are what people play as: a name, a start number, the cogs earned, what was bought and the best runs.
// They always live in this browser. Someone signed in also has them online, so they turn up on their other devices: on the game's own website with email or Google (signin.js), on Claude with the Claude sign-in, in a private corner of the page's database.
import { levelOf } from './score.js';
const KEY = 'dropline'; let mem = null; // mem: private mode or a locked frame, where a visit is as long as anything lasts
const all = () => { try { return JSON.parse(localStorage.getItem(KEY)) || mem || {}; } catch { return mem || {}; } };
export const store = { get: (k, d) => all()[k] ?? d, set(k, v) { const o = { ...all(), [k]: v }; mem = o; try { localStorage.setItem(KEY, JSON.stringify(o)); } catch { /* kept for this visit */ } } };

const num = v => Number.isFinite(v) && v > 0 ? Math.floor(v) : 0, nums = o => Object.fromEntries(Object.entries(obj(o)).map(([k, v]) => [k, num(v)])), obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {}, text = (v, n, d) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n) || d;
export const faster = k => !k.startsWith('rampage'); // Rampage is judged, the others are races
// Stored riders come from other devices and older versions: take only what makes sense
export const clean = r => ({ id: text(r.id, 40, 'r0'), name: text(r.name, 16, 'Rider'), no: String(r.no ?? '').replace(/\D/g, '').slice(0, 3) || '07', got: num(r.got), own: nums(r.own), use: nums(r.use), fit: nums(r.fit), on: Object.fromEntries(Object.entries(obj(r.on)).filter(([, v]) => typeof v === 'string')), best: Object.fromEntries(Object.entries(obj(r.best)).filter(([, v]) => Number.isFinite(v) && v > 0)), form: Object.fromEntries(Object.entries(obj(r.form)).filter(([, v]) => Number.isFinite(v) && v >= -2 && v <= 4)), at: num(r.at), gone: !!r.gone });
export const purse = r => Math.max(0, r.got + extra - Object.values(r.own).reduce((a, b) => a + b, 0)); // own: { 'slot:id': what it cost }, and under 'service' all that services have cost. use: how much each part has been used, fit: how much it had been when it was last serviced, both in thousandths of its life (js/service.js). All of it only ever goes up, so two devices can be joined without paying twice or losing anything
export function merge(a, b) { // two copies of one rider: the later one decides on name, number and clothes, and nothing earned, bought or ridden is lost
  const n = a.at >= b.at ? a : b, best = { ...a.best }; for (const [k, v] of Object.entries(b.best)) best[k] = k in best ? (faster(k) ? Math.min : Math.max)(best[k], v) : v; const most = f => { const o = { ...a[f] }; for (const [k, v] of Object.entries(b[f])) o[k] = Math.max(o[k] || 0, v); return o; }; return { ...n, got: Math.max(a.got, b.got), own: most('own'), use: most('use'), fit: most('fit'), best };
}
const grade = (r, k) => r.form[k] ?? (k in r.best ? levelOf(k.split(':')[1], r.best[k]) - .5 : NaN); // half the last run, half all before it. From before this was kept there is only the best run: they usually ride a little below it
const same = (a, b) => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b)), sorted = v => v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, sorted(v[k])])) : v;

let list = {}, me = null, box = 'riders', told = () => {}, cloud = null, off = null, proven = false, heard = false, gift = 0, extra = 0, sending = Promise.resolve(); const asked = new Set(); // box: whoever signs in with email or Google has one of their own in this browser. gift: 1: everything in the shop is theirs but the bike with six stars, 2: that one too. extra: cogs they were given. They are only ever reckoned in, never stored, so no device can add them twice
const keep = () => store.set(box, { me, list });
function load() { const s = obj(store.get(box)); list = {}; for (const r of Object.values(obj(s.list))) { const c = clean(obj(r)); list[c.id] = c; } me = s.me; if (!list[me] || list[me].gone) me = Object.values(list).find(r => !r.gone)?.id;
  if (!me) { const best = {}; if (box === 'riders') for (const k of ['hardline:hardline', 'rampage:zablotny', 'rampage:genon', 'rampage:steenbergen']) { const v = store.get('best:' + k); if (v) best[k] = v; } const r = clean({ id: 'r' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36), best }); list[r.id] = r; me = r.id; } } // best runs from before there were accounts go to the first rider
export const riders = {
  start(onChange, id) { told = onChange; if (id) box = 'riders:' + id; load(); link(); return this; },
  enter(id, col) { switchTo('riders:' + id); return new Promise(done => follow(col, done)); }, leave() { if (box !== 'riders') switchTo('riders'); }, // signing in and out. The riders of this browser stay in it for whoever plays without signing in, so nobody gets or loses somebody else's
  get me() { return list[me]; }, get list() { return Object.values(list).filter(r => !r.gone).sort((a, b) => a.id < b.id ? -1 : 1); }, get saved() { return cloud && (proven || box !== 'riders') ? 'cloud' : 'here'; }, get fresh() { const r = list[me]; return !r.at; }, // fresh: nobody has touched this account yet
  change(o, id = me) { list[id] = clean({ ...list[id], ...o, at: Math.max(Date.now(), list[id].at + 1) }); keep(); send(id); told(); },
  add(name, no) { const id = 'r' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36); list[id] = clean({ id, name, no }); me = id; this.change({}); }, pick(id) { if (list[id] && !list[id].gone) { me = id; keep(); told(); } },
  remove(id) { this.change({ gone: true, got: 0, own: {}, use: {}, fit: {}, on: {}, best: {}, form: {} }, id); if (id === me) { me = null; keep(); load(); keep(); told(); } }, // a marker stays behind, or another device would bring the rider back
  earn(n, used = {}) { const use = { ...list[me].use }; for (const k in used) use[k] = (use[k] || 0) + used[k]; if (n > 0 || Object.values(used).some(v => v > 0)) this.change({ got: list[me].got + Math.round(n), use }); }, // used: what the ride took out of the parts
  worn(k) { const r = list[me]; return Math.max(0, (r.use[k] || 0) - (r.fit[k] || 0)) / 1000; }, mend(k, cost) { const r = list[me]; if (purse(r) < cost) return false; this.change({ own: { ...r.own, service: (r.own.service || 0) + cost }, fit: { ...r.fit, [k]: r.use[k] || 0 } }); return true; },
  buy(slot, it) { const k = `${slot}:${it.id}`, r = list[me]; if (!this.has(slot, it)) { if (purse(r) < it.cost) return false; this.change({ own: { ...r.own, [k]: it.cost }, on: { ...r.on, [slot]: it.id } }); return true; } this.change({ on: { ...r.on, [slot]: it.id } }); return true; },
  has: (slot, it) => !it.cost || gift > (it.set ? 1 : 0) || `${slot}:${it.id}` in list[me].own, gift(on, cogs) { gift = +on || 0; extra = +cogs || 0; told(); },
  record(k, v, push = 0) { const { best, form } = list[me], was = best[k] ?? null, better = was === null || (faster(k) ? v < was : v > was), lv = levelOf(k.split(':')[1], v), old = grade(list[me], k), now = Math.max(-2, Math.min(4, (Number.isFinite(old) ? (old + lv) / 2 : lv) + push)), up = now - (this.form(k) ?? now); this.change({ best: better ? { ...best, [k]: v } : best, form: { ...form, [k]: now } }); return { was, better, up }; }, // push: from a race against adaptive bots, up for a win and down for a place in the back half. up: how much better the bots think of them now
  form(k) { const r = list[me], all = Object.keys({ ...r.best, ...r.form }).map(l => grade(r, l)).filter(Number.isFinite), own = grade(r, k); return Number.isFinite(own) ? own : all.length ? all.reduce((a, b) => a + b) / all.length : null; }, // how good they are on a line, a number as in js/score.js. Never ridden: as on the others. null: nothing is known yet
};
// ---- the copy in the cloud
function switchTo(to) { off?.(); off = cloud = null; proven = heard = false; asked.clear(); box = to; load(); told(); }
async function link() {
  for (let i = 0; i < 20 && !globalThis.claude?.use && globalThis.document; i++) await new Promise(r => setTimeout(r, 500)); // the viewer around the page may arrive after it
  try { const use = globalThis.claude?.use; if (!use) return; const [db, user] = await Promise.all([use('db'), use('user')]), id = await user?.id(); if (await user?.isOwner?.()) riders.gift(2); /* whoever this page belongs to is the founder */ if (db && id) follow(db.collection('data/users/' + id));
  } catch { /* no cloud here: the browser's copy is all there is */ }
}
function follow(col, done) { // what is there and what is here become one, now and whenever another device changes something
  off = col.onSnapshot(s => { let news = false; if (!s.metadata.fromCache && s.docs.length) proven = true; /* something of theirs is really there */ for (const d of s.docs) { const r = clean({ ...obj(d.data()), id: d.id }), m = list[r.id] ? merge(list[r.id], r) : r; if (!list[r.id] || !same(m, list[r.id])) { list[r.id] = m; news = true; } if (!s.metadata.fromCache) asked[same(m, r) ? 'delete' : 'add'](r.id); }
    if (!s.metadata.fromCache && !heard) { heard = true; cloud = col;
      if (box !== 'riders' && !s.docs.length && !list[me].at) { const g = obj(store.get('riders')), r = clean(obj(obj(g.list)[g.me])); if (r.at && !r.gone) { list = { [r.id]: r }; me = r.id; } } // a new account starts as the rider who was riding here
      const here = new Set(s.docs.map(d => d.id)); for (const r of Object.values(list)) if (r.at && !here.has(r.id)) asked.add(r.id); if (!list[me].at) { const other = Object.values(list).filter(r => !r.gone && r.at).sort((a, b) => b.at - a.at)[0]; if (other) { delete list[me]; me = other.id; } } news = true; } // an untouched account gives way to the one that came along
    if (list[me].gone) { me = null; keep(); load(); } if (news) { keep(); told(); } flush(); if (heard) done?.(); }, () => { cloud = null; told(); done?.(); });
}
function send(id) { asked.add(id); flush(); }
function flush() { // one write at a time, always of the latest state
  if (cloud && asked.size) sending = sending.then(async () => { const ids = [...asked]; asked.clear(); for (const id of ids) if (cloud && list[id]?.at) { const { id: _, ...body } = list[id], put = () => cloud.doc(id).set(body); try { await put(); if (!proven) { proven = true; told(); } } catch (e) { if (e?.code === 'unavailable') try { await new Promise(r => setTimeout(r, 800 + Math.random() * 800)); await put(); continue; } catch { asked.add(id); continue; } cloud = null; told(); } } }); // refused: this person may only look, so the browser's copy has to do
}
export const settled = () => sending; // for the tests
