// The shop screen: shelves of bikes and clothes, and the rider trying things on in the studio behind them.
import { SHOP, item, outfit } from './gear.js'; import { riders, purse } from './riders.js';
const $ = s => document.querySelector(s), el = (t, p, ...kids) => { const e = Object.assign(document.createElement(t), p); e.append(...kids); return e; };
export const sum = (n, plus = '') => `<svg class="cog" aria-hidden="true"><use href="#cog"/></svg>${plus}${n.toLocaleString('en')}<span class="sr"> cogs</span>`; // n is always a number, so this is safe as markup
const put = (e, n) => { e.classList.add('sum'); e.innerHTML = sum(n); return e; };
let S = null, game = null, slot = 'bike', pick = 'house', kit = 'clay', shut = null;
const on = s => item(s, riders.me.on[s]).id, look = (s = slot, id = pick) => outfit({ ...riders.me.on, [s]: id }, kit, riders.me.no);

export async function openShop(g, venue, done, tier) { game = g; kit = venue; shut = done; S = await g.shop(tier); S.still = matchMedia('(prefers-reduced-motion: reduce)').matches; S.box = free; S.number(riders.me.no, getComputedStyle(document.body).getPropertyValue('--tape').trim()); turn('bike'); }
function closeShop() { if (!S) return; S = null; game.shut(); shut(); }
export const refresh = () => { if (S) tags(); }; // money may also change from another device
function free() { const p = $('.racks').getBoundingClientRect(), W = innerWidth, H = innerHeight; return p.width > W * .8 ? { x: 0, y: 56, w: W, h: Math.max(80, p.top - 56) } : { x: p.right, y: 24, w: Math.max(80, W - p.right), h: H - 48 }; } // above the shelves on an upright phone, beside them otherwise
function turn(s) { // to another department
  slot = s; pick = on(s); $(`.tabs [value=${s}]`).checked = true; S.yaw = S.pitch = 0; const cards = SHOP[s].map(it => { const cv = el('canvas', { width: 3, height: 2 }), card = el('label', {}, el('input', { type: 'radio', name: 'pick', value: it.id, checked: it.id === pick }), el('span', {}, cv, el('b', { textContent: it.name }), el('small', {}))); card.cv = cv; card.it = it; return card; });
  const shelf = $('#shelf'); shelf.replaceChildren(...cards); shelf.scrollTop = 0; shelf.querySelector(':checked').parentNode.scrollIntoView({ block: 'nearest' }); const k = Math.min(2, devicePixelRatio || 1), w = Math.round(170 * k); S.thumbs(cards.map(c => [c.cv, look(s, c.it.id), s]), w, Math.round(w * .66)); show();
}
function show() { S.show(look(), slot); tags(); }
function tags() { // prices, what is yours, and the one button that does whatever makes sense
  const me = riders.me, have = purse(me), it = item(slot, pick), mine = riders.has(slot, it), worn = on(slot) === pick, short = it.cost - have, b = $('#deal'), note = $('.deal small');
  for (const c of $('#shelf').children) { const t = c.querySelector('small'), own = riders.has(slot, c.it); t.className = on(slot) === c.it.id ? 'worn' : ''; if (on(slot) === c.it.id) t.textContent = slot === 'bike' ? 'Your ride' : 'Wearing it'; else if (own) t.textContent = c.it.cost ? 'Yours' : 'Free'; else put(t, c.it.cost); }
  put($('#till'), have); $('.deal b').textContent = it.name; const about = it.kg ? `${it.about}. ${it.kg}\u00a0kg, ${it.mm}\u00a0mm of travel` : it.cost ? '' : 'Yellow and black at Hardline, blue and grey in Utah';
  note.textContent = mine || short <= 0 ? about : `${about ? about + '. ' : ''}You are ${short.toLocaleString('en')} cogs short. Riding earns them: jumps, tricks and clean runs pay most`; b.disabled = mine ? worn : short > 0; b.classList.toggle('buy', !mine); if (mine) b.textContent = worn ? (slot === 'bike' ? 'Your ride' : 'Wearing it') : slot === 'bike' ? 'Ride this one' : 'Put it on'; else b.innerHTML = `Buy for <span class="sum">${sum(it.cost)}</span>`;
}
$('.tabs').addEventListener('change', e => { if (S) turn(e.target.value); }); $('#shelf').addEventListener('change', e => { if (S) { pick = e.target.value; show(); } });
$('#deal').addEventListener('click', () => { if (!S) return; const it = item(slot, pick), had = riders.has(slot, it); if (!riders.buy(slot, it)) return; if (!had) { game.sound.start(); game.sound.bell(.6); const t = $('#till'); t.classList.remove('paid'); void t.offsetWidth; t.classList.add('paid'); } show(); $(`#shelf [value=${pick}]`).focus(); });
$('#shut').addEventListener('click', closeShop); addEventListener('keydown', e => { if (S && e.code === 'Escape') { e.preventDefault(); closeShop(); } });
{ const v = $('#view'); let id = null, x = 0, y = 0; v.addEventListener('pointerdown', e => { if (!S || id !== null) return; id = e.pointerId; x = e.clientX; y = e.clientY; try { v.setPointerCapture(id); } catch { /* already gone */ } }); v.addEventListener('pointermove', e => { if (!S || e.pointerId !== id) return; S.yaw -= (e.clientX - x) * .009; S.pitch = Math.min(1, Math.max(-.12, S.pitch + (e.clientY - y) * .006)); x = e.clientX; y = e.clientY; }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) v.addEventListener(n, e => { if (e.pointerId === id) id = null; }); } // turn it with a finger or the mouse
