// Riders are the accounts of this game: a name, a start number, the cogs earned, what was bought and the best runs. No passwords.
// They always live in this browser. Someone signed in to Claude who may save on this page also has them in a private corner of the page's database, so they turn up on their other devices.
const KEY = 'dropline'; let mem = null; // mem: private mode or a locked frame, where a visit is as long as anything lasts
const all = () => { try { return JSON.parse(localStorage.getItem(KEY)) || mem || {}; } catch { return mem || {}; } };
export const store = { get: (k, d) => all()[k] ?? d, set(k, v) { const o = { ...all(), [k]: v }; mem = o; try { localStorage.setItem(KEY, JSON.stringify(o)); } catch { /* kept for this visit */ } } };

const num = v => Number.isFinite(v) && v > 0 ? Math.floor(v) : 0, obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {}, text = (v, n, d) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n) || d, faster = k => !k.startsWith('rampage'); // Rampage is judged, the others are races
// Stored riders come from other devices and older versions: take only what makes sense
export const clean = r => ({ id: text(r.id, 40, 'r0'), name: text(r.name, 16, 'Rider'), no: String(r.no ?? '').replace(/\D/g, '').slice(0, 3) || '07', got: num(r.got), own: Object.fromEntries(Object.entries(obj(r.own)).map(([k, v]) => [k, num(v)])), on: Object.fromEntries(Object.entries(obj(r.on)).filter(([, v]) => typeof v === 'string')), best: Object.fromEntries(Object.entries(obj(r.best)).filter(([, v]) => Number.isFinite(v) && v > 0)), at: num(r.at), gone: !!r.gone });
export const purse = r => Math.max(0, r.got - Object.values(r.own).reduce((a, b) => a + b, 0)); // own: { 'slot:id': what it cost }. Two devices can so be joined without paying twice or losing a purchase
export function merge(a, b) { // two copies of one rider: the later one decides on name, number and clothes, and nothing earned, bought or ridden is lost
  const n = a.at >= b.at ? a : b, best = { ...a.best }; for (const [k, v] of Object.entries(b.best)) best[k] = k in best ? (faster(k) ? Math.min : Math.max)(best[k], v) : v; return { ...n, got: Math.max(a.got, b.got), own: { ...a.own, ...b.own }, best };
}
const same = (a, b) => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b)), sorted = v => v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, sorted(v[k])])) : v;

let list = {}, me = null, told = () => {}, cloud = null, proven = false, heard = false, sending = Promise.resolve(); const asked = new Set();
const keep = () => store.set('riders', { me, list });
function load() { const s = obj(store.get('riders')); list = {}; for (const r of Object.values(obj(s.list))) { const c = clean(obj(r)); list[c.id] = c; } me = s.me; if (!list[me] || list[me].gone) me = Object.values(list).find(r => !r.gone)?.id;
  if (!me) { const best = {}; for (const k of ['hardline:hardline', 'rampage:zablotny', 'rampage:genon', 'rampage:steenbergen']) { const v = store.get('best:' + k); if (v) best[k] = v; } const r = clean({ id: 'r' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36), best }); list[r.id] = r; me = r.id; } } // best runs from before there were accounts go to the first rider
export const riders = {
  start(onChange) { told = onChange; load(); link(); return this; },
  get me() { return list[me]; }, get list() { return Object.values(list).filter(r => !r.gone).sort((a, b) => a.id < b.id ? -1 : 1); }, get saved() { return cloud && proven ? 'cloud' : 'here'; }, get fresh() { const r = list[me]; return !r.at; }, // fresh: nobody has touched this account yet
  change(o, id = me) { list[id] = clean({ ...list[id], ...o, at: Math.max(Date.now(), list[id].at + 1) }); keep(); send(id); told(); },
  add(name, no) { const id = 'r' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36); list[id] = clean({ id, name, no }); me = id; this.change({}); }, pick(id) { if (list[id] && !list[id].gone) { me = id; keep(); told(); } },
  remove(id) { this.change({ gone: true, got: 0, own: {}, on: {}, best: {} }, id); if (id === me) { me = null; keep(); load(); keep(); told(); } }, // a marker stays behind, or another device would bring the rider back
  earn(n) { if (n > 0) this.change({ got: list[me].got + Math.round(n) }); },
  buy(slot, it) { const k = `${slot}:${it.id}`, r = list[me]; if (!(k in r.own) && it.cost) { if (purse(r) < it.cost) return false; this.change({ own: { ...r.own, [k]: it.cost }, on: { ...r.on, [slot]: it.id } }); return true; } this.change({ on: { ...r.on, [slot]: it.id } }); return true; },
  has: (slot, it) => !it.cost || `${slot}:${it.id}` in list[me].own,
  record(k, v) { const was = list[me].best[k] ?? null, better = was === null || (faster(k) ? v < was : v > was); if (better) this.change({ best: { ...list[me].best, [k]: v } }); return { was, better }; },
};
// ---- the copy in the cloud
async function link() {
  for (let i = 0; i < 20 && !globalThis.claude?.use && globalThis.document; i++) await new Promise(r => setTimeout(r, 500)); // the viewer around the page may arrive after it
  try { const use = globalThis.claude?.use; if (!use) return; const [db, user] = await Promise.all([use('db'), use('user')]), id = await user?.id(); if (!db || !id) return; const col = db.collection('data/users/' + id);
    col.onSnapshot(s => { let news = false; if (!s.metadata.fromCache && s.docs.length) proven = true; /* something of theirs is really there */ for (const d of s.docs) { const r = clean({ ...obj(d.data()), id: d.id }), m = list[r.id] ? merge(list[r.id], r) : r; asked.delete(r.id); if (!list[r.id] || !same(m, list[r.id])) { list[r.id] = m; news = true; } if (!s.metadata.fromCache && !same(m, r)) asked.add(r.id); }
      if (!s.metadata.fromCache && !heard) { heard = true; cloud = col; const here = new Set(s.docs.map(d => d.id)); for (const r of Object.values(list)) if (r.at && !here.has(r.id)) asked.add(r.id); if (!list[me].at) { const other = Object.values(list).find(r => !r.gone && r.at); if (other) { delete list[me]; me = other.id; } } news = true; } // an untouched account gives way to the one that came along
      if (list[me].gone) { me = null; keep(); load(); } if (news) { keep(); told(); } flush(); }, () => { cloud = null; told(); });
  } catch { /* no cloud here: the browser's copy is all there is */ }
}
function send(id) { asked.add(id); flush(); }
function flush() { // one write at a time, always of the latest state
  if (!cloud || !asked.size) return; const ids = [...asked]; asked.clear(); sending = sending.then(async () => { for (const id of ids) if (cloud && list[id]?.at) { const { id: _, ...body } = list[id], put = () => cloud.doc(id).set(body); try { await put(); if (!proven) { proven = true; told(); } } catch (e) { if (e?.code === 'unavailable') try { await new Promise(r => setTimeout(r, 800 + Math.random() * 800)); await put(); continue; } catch { asked.add(id); continue; } cloud = null; told(); } } }); // refused: this person may only look, so the browser's copy has to do
}
export const settled = () => sending; // for the tests
