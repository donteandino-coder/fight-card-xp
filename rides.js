// Pickups and drop-offs. He can say it at any check-in or any time from his card, and Dad can say his own from his phone.
// Both parents get the same words, the same buttons and the same color, and take turns being first.
// It pays nothing on purpose, so there is no reason to tap anything but what happened.
// Nothing here is ever erased. A mistake gets crossed out and stays on the list. No map spot is saved, only the name of the place.
const RIDES = (() => {
  'use strict';
  const { el, btn, toast, sheet, close, rid } = UI, A = () => APP, S = () => APP.S, isDad = () => LINK.who === 'dad', NOW = () => LINK.who || 'his';
  const PLACE = { school: 'school', gym: 'the boxing gym', home: 'Mom\u2019s home', home2: 'Dad\u2019s home', else: 'somewhere else' }, WHO = { dad: 'Dad', mom: 'Mom', other: 'Someone else' };
  const NEAR = 45 * 6e4, HOUR = 36e5, cap = (t) => (t ? t[0].toUpperCase() + t.slice(1) : ''), all = () => Object.entries(S().rides || {}).map(([id, r]) => Object.assign({ id }, r)).filter((r) => r.at && r.day && r.kind && r.who), save = (id, d) => S().db.doc('rides/' + id).merge(d).catch(A().fail);
  // kind: pick or drop, or own when he went by himself (out: he was leaving).
  // via: he checked in somewhere after being picked up, so the time is when he got there. earlier: he was leaving when he said who had dropped him off, so the time is only the latest it could be.
  const at_ = (r) => (!r.place ? '' : r.via ? (r.place === 'else' ? ' and brought him somewhere else' : ' and brought him to ' + PLACE[r.place]) : r.place === 'else' ? ', somewhere else' : (r.kind === 'pick' || r.out ? ' from ' : ' at ') + PLACE[r.place]);
  const what = (r, me) => { if (r.kind === 'own') return (me ? 'I ' : 'He ') + (r.place && r.place !== 'else' ? (r.out ? 'left ' : 'got to ') + PLACE[r.place] : 'went') + ' by ' + (me ? 'myself' : 'himself'); const s = WHO[r.who] + (r.kind === 'pick' ? ' picked ' : ' dropped ') + (me ? 'me' : 'him') + (r.kind === 'pick' ? ' up' : ' off') + at_(r); return me ? s.replace('brought him', 'brought me') : s; };
  const time_ = (r) => (r.via ? 'got there ' : r.earlier ? 'some time before ' : '') + A().clock(r.at);
  const turn = () => (Math.floor(A().at12(A().today()).getTime() / 864e5) % 2 ? ['dad', 'mom'] : ['mom', 'dad']); // who is on the left today

  /* ---------- writing one down ---------- */
  // by: whose tap it was. loc: 'match' the phone was there, 'said' somebody picked the place.
  function add(d) {
    const twin = all().find((r) => !r.oops && r.by === d.by && r.who === d.who && r.kind === d.kind && !!r.out === !!d.out && Math.abs(r.at - d.at) < 10 * 6e4); if (twin) { toast('Already on the list at ' + A().clock(twin.at)); return null; }
    const id = rid('r'); save(id, Object.assign({ day: A().dayOf(d.at), saved: Date.now(), phone: NOW() }, d)); toast('On the list, ' + A().clock(d.at)); return id;
  }
  // The same four choices everywhere, then by himself, then someone else.
  function choices(fn, mode) {
    const two = (kind) => el('div', { class: 'two' }, turn().map((w) => btn(WHO[w] + (kind === 'pick' ? ' picked me up' : ' dropped me off'), () => fn({ kind, who: w })))), hint = (t) => (t ? el('p', { class: 'note', text: t }) : null);
    const pick = [hint(mode === 'in' ? 'Picked you up and brought you here' : mode === 'out' ? 'Picking you up now' : ''), two('pick')], drop = [hint(mode === 'in' ? 'Dropped you off here' : mode === 'out' ? 'Dropped you off here earlier' : ''), two('drop')];
    return el('div', { class: 'stack rides' }, mode === 'in' ? [drop, pick] : [pick, drop], btn(mode === 'in' ? 'I\u2019m a big kid, I got here myself' : mode === 'out' ? 'I\u2019m a big kid, I\u2019m going by myself' : 'I\u2019m a big kid, I went by myself', () => fn({ kind: 'own', who: 'self', out: mode === 'out' })), mode ? btn('Someone else', () => fn({ kind: mode === 'in' ? 'drop' : 'pick', who: 'other' }), 'ghost') : el('div', { class: 'two' }, btn('Someone else picked me up', () => fn({ kind: 'pick', who: 'other' }), 'ghost'), btn('Someone else dropped me off', () => fn({ kind: 'drop', who: 'other' }), 'ghost')));
  }
  // Right after a check-in.
  function ask(t, spot) {
    if (isDad() || !t || !t.place) return; const at = Date.now(), out = t.id === 't-left' || t.id === 't-out', base = { at, by: 'his', task: t.id, place: spot ? spot.k : t.place, loc: spot ? 'match' : 'said' }; if (spot) base.feet = Math.round(spot.d * 3.281);
    const say = (c) => { close(); const d = Object.assign({}, c, base); if (!d.out) delete d.out; if (!out && c.kind === 'pick') d.via = true; if (out && c.kind === 'drop') d.earlier = true; add(d); };
    // It waits its turn, so it never covers a level up or some other message.
    let tries = 0; const show = () => { if (document.querySelector('#levelup.show') || !document.getElementById('sheet').hidden) { if (tries++ < 400) setTimeout(show, 300); return; } sheet(out ? 'How are you leaving?' : 'How did you get here?', [el('p', { class: 'note', text: 'Tap what really happened. Every answer is fine, and none of them pay points.' }), choices(say, out ? 'out' : 'in')], el('div', { class: 'row-btns' }, btn('Skip', close, 'ghost'))); }; setTimeout(show, 450);
  }
  // Any day, any place, no check-in needed.
  async function tap(c, by) {
    const at = Date.now(), done = (d) => { close(); const x = Object.assign({}, c, { by, at }, d); if (!x.out) delete x.out; add(x); }; let live = true; const stop = () => { live = false; close(); }, where_ = () => { live = false; sheet(by === 'dad' ? 'Where was it?' : 'Where are you?', el('p', { class: 'note', text: 'The time is already saved: ' + A().clock(at) + '.' }), el('div', { class: 'stack' }, Object.keys(PLACE).map((k) => btn(cap(PLACE[k]), () => done({ place: k, loc: 'said' }), 'ghost')), btn('Cancel', close, 'ghost'))); };
    const P = Object.entries(S().places).filter(([k, p]) => PLACE[k] && p.lat != null); if (!P.length) { where_(); return; }
    sheet('One second', el('p', { class: 'big', text: 'Checking where you are' }), el('div', { class: 'row-btns' }, btn('Pick the place myself', where_, 'ghost'), btn('Cancel', stop, 'ghost')));
    let g; try { g = await A().where(); } catch (e) { if (live) where_(); return; } if (!live || document.getElementById('sheet').hidden) return;
    const b = P.map(([k, p]) => Object.assign({ k }, SPOTS.near(g, p))).filter((x) => x.ok).sort((a, x) => a.d - x.d)[0]; if (b) done({ place: b.k, loc: 'match', feet: Math.round(b.d * 3.281) }); else where_();
  }

  /* ---------- reading the list ---------- */
  const pair = (a, b) => { // the same ride, told by each of them
    if (a.kind !== b.kind || a.who !== b.who || !!a.out !== !!b.out || a.by === b.by || a.oops || b.oops) return false; const e = a.earlier ? a : b.earlier ? b : null, v = a.via ? a : b.via ? b : null;
    if (e) { const o = e === a ? b : a; return o.day === e.day && o.place === e.place && o.at <= e.at + NEAR; } if (v) { const o = v === a ? b : a; return o.at >= v.at - 2.5 * HOUR && o.at <= v.at + NEAR; }
    return Math.abs(a.at - b.at) <= NEAR && (a.place === b.place || !(a.loc === 'match' && b.loc === 'match'));
  };
  function rows() {
    const L = all().sort((a, b) => a.at - b.at), used = new Set(), out = [];
    for (const r of L) { if (used.has(r.id)) continue; used.add(r.id); const m = L.filter((x) => !used.has(x.id) && pair(r, x)).sort((a, b) => Math.abs(a.at - r.at) - Math.abs(b.at - r.at))[0] || null; if (m) used.add(m.id);
      const loose = (x) => (x.via || x.earlier ? 2 : 0) + (x.loc === 'match' ? 0 : 1), main = m && loose(m) < loose(r) ? m : r, two = [r, m].filter(Boolean), his = two.find((x) => x.by === 'his') || null, dad_ = two.find((x) => x.by === 'dad') || null;
      out.push({ id: main.id, ids: two.map((x) => x.id), kind: r.kind, who: r.who, out: main.out, day: main.day, at: main.at, place: main.place, via: main.via, earlier: main.earlier, his, dad: dad_, oops: r.oops || 0, oopsBy: r.oopsBy, near: two.filter((x) => x.loc === 'match'), ok: !!(dad_ || r.ok), sent: two.every((x) => x.sent) }); }
    // Picked up at school at 3:05, then checked in at the next place at 4:00: that is one ride, not two.
    out.sort((a, b) => a.at - b.at); const one = [];
    for (const x of out) { const p = x.via && !x.oops ? one.filter((y) => !y.oops && !y.via).pop() : null; if (p && p.kind === 'pick' && p.who === x.who && p.day === x.day && x.at - p.at <= 4 * HOUR && !p.got) { p.got = { at: x.at, place: x.place, near: x.near.length > 0 }; p.ids = p.ids.concat(x.ids); p.sent = p.sent && x.sent; } else one.push(x); }
    return one.reverse();
  }
  const whose = (r) => { const P = new Set(r.near.map((x) => (x.phone === 'dad' ? 'Dad\u2019s' : 'His'))); return P.size > 1 ? 'Both phones were' : [...P][0] + ' phone was'; }, got = (r) => (r.got ? ' Got to ' + (PLACE[r.got.place] || 'the next stop') + ' at ' + A().clock(r.got.at) + (r.got.near ? ', his phone was there.' : '.') : '');
  const said = (r) => [r.his ? 'He tapped it' + (r.dad && r.his.id !== r.id ? ' at ' + A().clock(r.his.at) : '') : '', r.dad ? (r.dad.late ? 'Dad typed it in on ' + A().short(A().dayOf(r.dad.saved)) : 'Dad tapped it' + (r.his && r.dad.id !== r.id ? ' at ' + A().clock(r.dad.at) : '')) : r.ok ? 'Dad said yes to it' : ''].filter(Boolean).join('. ') + '.';
  const crossed = (r) => (r.oops ? ' Crossed out by ' + (r.oopsBy === 'dad' ? 'Dad' : 'him') + ' on ' + A().short(A().dayOf(r.oops)) + '.' : '');

  /* ---------- on his card ---------- */
  function card() {
    if (isDad()) return null; const L = all().filter((r) => r.by === 'his' && r.day === A().today()).sort((a, b) => b.at - a.at);
    return el('section', { id: 'rides' }, UI.head('Rides', 'Any day, any place'), el('div', { class: 'panel stack' }, el('p', { class: 'note', text: 'Tap it when it happens. Dad can see this list. Every answer is fine, and none of them pay points.' }), choices((c) => tap(c, 'his'), ''), L.map((r) => el('div', { class: 'claim' + (r.oops ? ' gone' : '') }, el('div', null, el('div', { class: 'nm', text: what(r, true) }), el('div', { class: 'note', text: (r.oops ? 'Crossed out. ' : '') + cap(time_(r)) })), r.oops || r.ok ? null : btn('Oops', () => save(r.id, { oops: Date.now(), oopsBy: 'his' }), 'small ghost', { 'aria-label': 'That was a mistake: ' + what(r, true) })))));
  }

  /* ---------- in Dad's corner ---------- */
  let more_ = false;
  function late() {
    const n = new Date(), W = [['dad pick', 'Dad picked him up'], ['mom pick', 'Mom picked him up'], ['dad drop', 'Dad dropped him off'], ['mom drop', 'Mom dropped him off'], ['self own', 'He went by himself'], ['other pick', 'Someone else picked him up'], ['other drop', 'Someone else dropped him off']];
    A().form('Add one that was missed', [{ id: 'kind', label: 'What happened', type: 'select', value: 'dad pick', options: W }, { id: 'day', label: 'Day', type: 'date', value: A().today() }, { id: 'time', label: 'Time', type: 'time', value: String(n.getHours()).padStart(2, '0') + ':' + String(n.getMinutes()).padStart(2, '0') }, { id: 'place', label: 'Where', type: 'select', value: 'school', options: Object.keys(PLACE).map((k) => [k, cap(PLACE[k])]) }, { id: 'note', label: 'Note, if you want. Just facts.', max: 160 }], 'Add it', (v) => {
      const at = new Date(v.day + 'T' + v.time).getTime(), [who, kind] = v.kind.split(' '); if (!v.day || !/^\d\d:\d\d/.test(v.time || '') || !at) return 'Put the day and the time.'; if (at > Date.now() + 6e4) return 'That has not happened yet.'; const d = { kind, who, by: 'dad', at, place: v.place, loc: 'said', late: true }; if (v.note.trim()) d.note = v.note.trim(); add(d); });
  }
  const TYPE = { school: 'School', gym: 'Boxing', home: 'Home', home2: 'Home' }, clean = (s) => String(s == null ? '' : s).replace(/[\t\r\n]+/g, ' ').replace(/^[=+\-@]/, '\'$&');
  // Same columns as the log: Date, What we did, Type, Status, Proof, Details.
  function lines(L) {
    return L.slice().reverse().map((r) => [r.day, what(r) + ', ' + time_(r), TYPE[r.place] || 'Other', r.ok && !r.oops ? 'Confirmed' : 'Check', 'Rook City app. ' + said(r), ((r.near.length ? whose(r) + ' there, about ' + Math.max(10, Math.min(...r.near.map((x) => x.feet || 0))) + ' feet from the spot.' : 'No phone location.') + got(r) + crossed(r) + (r.dad && r.dad.note ? ' ' + r.dad.note : ''))].map(clean).join('\t')).join('\n');
  }
  function copy(L) {
    const txt = lines(L), box = el('textarea', { class: 'tall', readonly: true, 'aria-label': 'Lines for the log' }); box.value = txt; const st = el('p', { class: 'note', role: 'status', text: 'Paste these into the first empty row of the Log tab. They already line up with its columns.' }), mark = btn('I pasted them', () => { for (const r of L) for (const id of r.ids) save(id, { sent: Date.now() }); close(); toast('Marked as in your log'); }, 'ghost');
    sheet('For your log', [st, box], el('div', { class: 'row-btns' }, btn('Copy', async () => { try { await navigator.clipboard.writeText(txt); st.textContent = 'Copied. Once they are in your log, tap I pasted them.'; } catch (e) { box.focus(); box.select(); st.textContent = 'Select it all and copy it.'; } }, 'red'), mark, btn('Close', close, 'ghost')));
  }
  function dad() {
    const L = rows(), fresh = L.filter((r) => !r.oops && !r.sent), show = more_ ? L : L.slice(0, 6), sure = (r) => what(r) + ' ' + A().clock(r.at);
    return el('div', { class: 'stack', id: 'dadrides' }, el('div', { class: 'row-btns' }, btn('I picked him up', () => tap({ kind: 'pick', who: 'dad' }, 'dad')), btn('I dropped him off', () => tap({ kind: 'drop', who: 'dad' }, 'dad')), btn('Add one that was missed', late, 'ghost')),
      show.length ? el('div', null, show.map((r) => el('div', { class: 'claim' + (r.oops ? ' gone' : '') }, el('div', null, el('div', { class: 'nm', text: what(r) }), el('div', { class: 'note', text: (r.day === A().today() ? 'Today' : A().at12(r.day).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })) + ', ' + time_(r) + '. ' + (r.his && r.dad ? 'You both said so.' : said(r)) + (r.near.length ? ' ' + whose(r) + ' there.' : ' No location with it.') + got(r) + crossed(r) + (r.sent && !r.oops ? ' In your log.' : '') })), r.oops ? null : el('div', { class: 'row-btns' }, r.ok ? null : btn('Yes', () => save(r.his.id, { ok: Date.now() }), 'small', { 'aria-label': 'Yes, that happened: ' + sure(r) }), btn('Wrong', () => { for (const id of r.ids) save(id, { oops: Date.now(), oopsBy: 'dad' }); }, 'small ghost', { 'aria-label': 'Cross out: ' + sure(r) }))))) : el('p', { class: 'empty', text: 'Nothing yet. Tap one when you pick him up or drop him off.' }),
      L.length > 6 ? btn(more_ ? 'Show less' : 'Show all ' + L.length, () => { more_ = !more_; A().go('dad'); }, 'ghost') : null,
      L.length ? el('div', { class: 'row-btns' }, fresh.length ? btn('Copy ' + fresh.length + ' new for my log', () => copy(fresh)) : null, btn('Copy the whole list', () => copy(L), 'ghost')) : null, el('p', { class: 'note', text: 'Nothing gets erased. If one is wrong it is crossed out, and the whole list still shows it.' }));
  }
  const open_ = () => rows().filter((r) => !r.ok && !r.oops).length;
  return { ask, turn, tap, card, dad, rows, lines, open: open_ };
})();
