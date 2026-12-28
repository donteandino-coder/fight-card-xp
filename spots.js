// The places he checks in: his home, Dad's home, school and the boxing gym. Dad types the address once, from anywhere.
// A check-in only counts within a tenth of a mile of one of them.
const SPOTS = (() => {
  'use strict';
  const { el, btn, toast, sheet, close } = UI, A = () => APP, FIND = 'https://geosearch.planninglabs.nyc/v2/search?size=12&text=', LIM = 0.1 * 1609.34;
  const NAMES = { home: 'Home', home2: 'Dad\u2019s home', school: 'School', gym: 'Boxing gym' }, KEYS = Object.keys(NAMES), label = (k) => (k === 'home' ? 'His home' : NAMES[k]);
  // Going home counts at either home.
  const keys = (t) => (t.place === 'home' ? ['home', 'home2'] : [t.place]);
  // What Dad typed wins over a spot saved on the phone.
  const merge = (phone, typed) => Object.fromEntries([...new Set([...Object.keys(phone), ...KEYS])].map((k) => [k, Object.assign({ name: NAMES[k] || k }, phone[k] || {}, typed[k] && typed[k].lat != null ? Object.assign({}, typed[k], { wait: '', typed: true }) : {}, NAMES[k] ? { name: NAMES[k] } : {})]));
  const nice = (s) => String(s).replace(/, USA$/, '').replace(/, NY$/, '').toLowerCase().replace(/(^|[\s,(-])([a-z])/g, (m, a, b) => a + b.toUpperCase());
  async function find(text) {
    const xy = /^\s*(-?\d{1,2}\.\d{3,})\s*,\s*(-?\d{1,3}\.\d{3,})\s*$/.exec(text); if (xy) return [{ name: 'The spot you pasted', lat: +xy[1], lng: +xy[2] }];
    const r = await fetch(FIND + encodeURIComponent(text), { credentials: 'omit' }); if (!r.ok) throw new Error('down'); const j = await r.json(), n = (/^\s*(\d+(?:-\d+)?)\b/.exec(text) || [])[1], out = [];
    for (const f of j.features || []) { const c = (f.geometry || {}).coordinates, p = f.properties || {}; if (!c || !Number.isFinite(c[0]) || !Number.isFinite(c[1])) continue; const x = { name: nice(p.label) + (p.postalcode ? ' ' + p.postalcode : ''), lat: c[1], lng: c[0], hit: !n || String(p.housenumber) === n }; if (!out.some((o) => Math.abs(o.lat - x.lat) < 1e-4 && Math.abs(o.lng - x.lng) < 1e-4)) out.push(x); }
    return out.sort((a, b) => b.hit - a.hit).slice(0, 5);
  }
  const save = (k, v) => A().S.db.doc('spots/' + k).set({ lat: Math.round(v.lat * 1e5) / 1e5, lng: Math.round(v.lng * 1e5) / 1e5, at: Date.now() }).catch(A().fail);
  function edit(k) {
    const p = A().S.places[k] || {}, set = p.lat != null, name = label(k), st = el('p', { class: 'note', role: 'status' }), list = el('div', { class: 'stack' }), box = el('input', { id: 'addr', type: 'text', autocomplete: 'off', autocapitalize: 'words', spellcheck: 'false', maxlength: 120, placeholder: 'Number, street, borough', enterkeyhint: 'search' });
    const pick = async (v) => { await save(k, v); toast(name + ' is set'); setTimeout(() => done(k, v.name), 60); };
    const go = btn('Find it', async () => { const t = box.value.trim(); list.replaceChildren(); if (t.length < 4) { st.textContent = 'Type the address first.'; return; } go.disabled = true; st.textContent = 'Looking.'; let L; try { L = await find(t); } catch (e) { go.disabled = false; st.textContent = 'The address lookup did not answer. Check the internet and try again.'; return; } go.disabled = false; st.textContent = L.length ? 'Tap the right one. Check the borough.' : 'No match. Check the spelling. It only knows New York City.'; list.replaceChildren(...L.map((v) => btn(v.name, () => pick(v), 'ghost wide plain'))); }, 'red');
    box.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); go.click(); } });
    const here = btn('Set it here', async () => { here.disabled = true; st.textContent = 'Finding you.'; let g; try { g = await A().where(); } catch (e) { here.disabled = false; st.textContent = A().locWhy(e); return; } here.disabled = false; if (g.acc > 120) { st.textContent = 'The signal is only good to ' + A().far(g.acc) + '. Step outside and tap again.'; return; } pick({ lat: g.lat, lng: g.lng }); }, 'ghost');
    sheet(name, [el('p', { text: set ? 'This one is set. Type a new address to change it.' : 'Type the address. You do not have to be there.' }), el('div', { class: 'field' }, el('label', { for: 'addr', text: 'Address' }), box), st, list, el('p', { class: 'note', text: 'Outside the city? Paste the two map numbers instead, like 40.71234, -73.98765. Or stand there and tap Set it here. The address goes to the city\u2019s free lookup. Only the map spot is saved, in your locked family account.' })], el('div', { class: 'row-btns' }, go, set ? test(k, st) : null, here, btn('Close', close, 'ghost')));
  }
  // The same math the check-in uses. It never pays or saves anything.
  function test(k, st) { const b = btn('Test it', async () => { b.disabled = true; st.textContent = 'Checking where this phone is.'; let g; try { g = await A().where(); } catch (e) { b.disabled = false; st.textContent = A().locWhy(e); return; } b.disabled = false; const x = near(g, A().S.places[k]); st.textContent = x.lost ? WEAK : 'This phone is about ' + A().far(x.d) + ' away. ' + (x.ok ? 'It works. A check-in would go through here.' : 'That is too far. A check-in would be turned down here.'); }, ''); return b; }
  function done(k, found) { const p = A().S.places[k], st = el('p', { class: 'note', role: 'status' }), nx = KEYS.find((x) => (A().S.places[x] || {}).lat == null); sheet(label(k) + ' is set', [found ? el('p', { text: found }) : null, el('p', { class: 'note', text: 'He has to be within 0.1 mile of it, about two short blocks.' }), p && p.lat != null ? el('a', { class: 'link', href: 'https://maps.apple.com/?q=Spot&ll=' + p.lat + ',' + p.lng, target: '_blank', rel: 'noopener noreferrer', text: 'See it on the map' }) : null, st], el('div', { class: 'row-btns' }, nx ? btn('Next: ' + label(nx), () => edit(nx), 'red') : null, test(k, st), btn('Done', close, 'ghost'))); }
  const WEAK = 'The phone is not sure where it is. Step outside or by a window and try again. If it keeps happening, turn on Precise Location for ' + (window.NATIVE ? 'this app' : 'Safari') + ' in Settings.';
  const near = (g, p) => { const d = A().meters(g, p), lost = g.acc > 200; return { d, lost, ok: !lost && d <= LIM }; };
  // The closest of the places that count for this check-in.
  function best(g, t) { const P = A().S.places; return keys(t).filter((k) => P[k] && P[k].lat != null).map((k) => Object.assign({ k, p: P[k] }, near(g, P[k]))).sort((a, b) => a.d - b.d)[0] || null; }
  const any = (t) => keys(t).some((k) => (A().S.places[k] || {}).lat != null);
  return { KEYS, NAMES, label, merge, edit, near, best, any, find, WEAK };
})();
