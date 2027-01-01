// The book room: 20-minute rounds, talk-backs, tests, missions and the shelf.
const BookRoom = (() => {
  'use strict';
  const { el, btn, toast, head, sheet, close, rid } = UI;
  const DAY = 864e5, ROUND = RING.MARK, LIVE = 'fightcard.round';
  let root, api, view = 'home', T = null, tick = 0;

  /* ---------- what is on the shelf ---------- */
  // The built-in plan, with anything Dad changed or added laid over it.
  function list() {
    const sh = api.shelf(), out = BOOKS.plan.map((b, i) => Object.assign({ order: i }, b, sh[b.id] || {}));
    for (const id of Object.keys(sh)) if (!BOOKS.plan.some((b) => b.id === id)) out.push(Object.assign({ id, order: 100 }, sh[id]));
    return out.filter((b) => !b.hidden).sort((a, b) => a.order - b.order);
  }
  const START = Object.fromEntries(BOOKS.plan.map((b) => [b.id, b.start || 0])), prog = (id) => Object.assign({ page: 0, ch: START[id] || 0, rounds: 0, log: {}, qs: {}, t: {}, off: {} }, api.books()[id] || {});
  const test = (b) => b.test || BOOKS.tests[b.id] || null;
  const isDone = (b) => !!b.done || !!prog(b.id).won;
  function current() { const L = list(), pick = api.config().book; return L.find((b) => b.id === pick && !isDone(b)) || L.find((b) => !isDone(b)) || null; }
  // Becoming Muhammad Ali has 10 rounds instead of chapters.
  const unit = (b) => (b.unit || 'Chapter').toLowerCase();
  const chapters = (b) => b.chapters || (test(b) || {}).chapters || 0;
  const live = () => { try { return JSON.parse(localStorage.getItem(LIVE) || 'null'); } catch (e) { return null; } };
  const setLive = (v) => { try { if (v) localStorage.setItem(LIVE, JSON.stringify(v)); else localStorage.removeItem(LIVE); } catch (e) { /* this visit only */ } };
  const mmss = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

  /* ---------- screens ---------- */
  function draw() { if (!root) return; clearInterval(tick); const l = live(); if (l && view === 'home') view = 'round'; if (!l && view === 'round') view = 'home'; if (l && l.form && view === 'round') { const b = list().find((x) => x.id === l.id); if (b) { T = quiz(b, l); view = 'exam'; } else setLive(null); } const f = { home, round, back, exam, result }[view] || home; root.replaceChildren(...[f()].flat(Infinity).filter(Boolean)); }
  const show = (v) => { view = v; draw(); scrollTo(0, 0); };
  const top = (text, fn) => el('div', { class: 'bar' }, el('button', { type: 'button', class: 'link', text, onclick: fn }));

  function home() {
    const b = current(); if (!b) return [head('Book room'), el('div', { class: 'panel stack' }, el('p', { class: 'big', text: 'Every book on the plan is done.' }), el('p', { class: 'note', text: 'Dad can add more in his corner.' }))];
    const p = prog(b.id), n = api.count('read'), ch = chapters(b), pct = ch ? p.ch / ch : b.pages ? p.page / b.pages : 0;
    return [head('Book room', '20 minutes, twice a day'),
      el('div', { class: 'panel stack' }, el('span', { class: 'kicker', text: 'Now reading' }), el('p', { class: 'big title', text: b.title }), el('p', { class: 'note', text: b.by + (b.to ? '. Finish by ' + api.short(b.to) + '.' : '.') }),
        el('div', { class: 'xpbar flat' }, el('div', { class: 'track' }, el('div', { class: 'fill', style: 'width:' + Math.round(Math.min(1, pct) * 100) + '%' })), el('div', { class: 'cap' }, el('span', { text: p.page ? 'Page ' + p.page + (b.pages ? ' of ' + b.pages : '') : 'No page yet' }), el('span', { text: ch ? (b.unit || 'Chapter') + ' ' + p.ch + ' of ' + ch : '' }))),
        n >= 2 ? el('p', { class: 'big win', text: 'Both rounds done today.' }) : btn(n ? 'Start round 2' : 'Read 20 minutes', () => begin(b), 'red'), el('p', { class: 'note', text: n >= 2 ? 'Read more if you want to. Tomorrow it counts again.' : 'Pays ' + pay(n).xp + ' XP and ' + pay(n).purse + ' purse' + (n ? ', and it counts toward your bonus pick.' : '. Round 2 pays ' + pay(1).xp + ' XP and ' + pay(1).purse + ' purse, plus a step toward a bonus pick.') + (b.long ? ' Read 20, then get to a good stopping spot.' : ' Read 20, then finish the chapter you are on.') }), el('button', { type: 'button', class: 'link', text: 'Fix my page', onclick: () => fix(b) })),
      api.bonus(), gates(b, p), list().filter((x) => x.id !== b.id && prog(x.id).won && prog(x.id).mission !== 'ok').map((x) => mission(x, prog(x.id), true)), mission(b, p), talk(b, p), shelf(b)];
  }

  // The second round of the day pays more. Dad sets how much.
  const pay = (n) => { const t = api.task('t-read') || { xp: 20, purse: 5 }, x = api.bonusRules(); return { xp: t.xp + (n === 1 ? x.xp : 0), purse: t.purse + (n === 1 ? x.purse : 0) }; };
  function gates(b, p) {
    const t = test(b), G = [['one', 'Test 1'], ['two', 'Test 2'], ['final', 'The final']];
    if (!t || !t.one) return el('div', null, el('div', { class: 'grp', text: 'Book tests' }), el('div', { class: 'panel' }, el('p', { class: 'note', text: t ? 'You get questions after every round. The big tests for this one are on the way.' : 'No tests in for this one yet. Keep reading.' }), p.rounds > 2 || p.fin ? el('div', { class: 'row-btns' }, p.fin ? el('span', { class: 'tag wait', text: 'Waiting on Dad' }) : btn('I finished this book', () => sheet('Finished it?', el('p', { text: 'Dad is going to ask you about it. When he says yes, it counts as won and the next book opens.' }), el('div', { class: 'row-btns' }, btn('Yes, all of it', () => { const xp = Math.min(200, b.pages || 100); api.award({ kind: 'finish', sub: b.id, name: 'Finished ' + b.title, note: 'Ask him: ' + BOOKS.talk.join(' '), stat: 'mind', xp, purse: Math.round(xp / 2), status: 'pending' }); api.saveBook(b.id, { fin: true }); close(); toast('Sent to Dad'); draw(); }, 'red'), btn('Not yet', close, 'ghost'))), 'ghost')) : null));
    const card = ([k, name]) => { const s = state(b, k); return el(s.go ? 'button' : 'div', Object.assign({ class: 'gate' + (s.pass ? ' done' : s.go ? ' open' : '') }, s.go ? { type: 'button', onclick: () => enter(b, k) } : {}), el('b', { text: name }), s.text); };
    return el('div', null, el('div', { class: 'grp', text: 'Book tests' }), el('div', { class: 'gates' }, G.map(card)), el('p', { class: 'note', style: 'margin-top:8px', text: 'Win the final and it pays ' + (b.pages ? b.pages + ' XP and ' + Math.round(b.pages / 2) + ' purse' : '1 XP a page') + (api.config().bookPrize ? ', plus ' + api.config().bookPrize : '') + '.' }));
  }
  // Can he take this test now, and if not, why not?
  function state(b, k) {
    const p = prog(b.id), t = test(b), ch = t.chapters || chapters(b), r = p.t[k] || {}, tries = Object.values(r.tries || {}).sort((a, c) => a.at - c.at), last = tries[tries.length - 1];
    if (r.pass) return { pass: true, text: 'Passed.' + (last && last.of ? ' ' + last.score + ' of ' + last.of + '.' : '') };
    if (last && last.wait) return { text: 'Dad is grading it.' };
    const need = k === 'final' ? ch : t[k].upto; if (p.ch < need) return { text: k === 'final' ? 'Opens when you finish the book.' : 'Opens after chapter ' + need + '.' };
    if (k === 'final' && !((p.t.one || {}).pass && (p.t.two || {}).pass)) return { text: 'Pass Test 1 and Test 2 first.' };
    if (last && !r.again) { if (k === 'final') { const left = last.at + 2 * DAY - Date.now(); if (left > 0) return { text: 'Try again ' + api.short(api.dayOf(last.at + 2 * DAY)) + '.' }; } else if (api.dayOf(last.at) === api.today()) return { text: 'New questions tomorrow.' }; }
    return { go: true, text: k === 'final' ? 'Open. 10 questions, book in your hand.' : 'Open. 5 questions, 4 to pass.' };
  }
  function mission(b, p, owed) {
    if (!b.mission) return null; const sold = b.sales ? Math.min(b.sales, api.sold(b.since || b.from)) : 0;
    return el('div', null, el('div', { class: 'grp', text: owed ? 'Still to do for ' + b.title : 'The mission' }), el('div', { class: 'panel stack' }, el('p', { class: 'big', text: b.mission }), b.sales ? el('p', { class: 'note', text: sold + ' of ' + b.sales + ' sold. Log each sale in the Money tab.' }) : null,
      p.mission === 'ok' ? el('span', { class: 'tag ok', text: 'Mission done' }) : p.mission === 'sent' ? el('span', { class: 'tag wait', text: 'Waiting on Dad' }) : btn('I did it', () => { api.award({ kind: 'mission', sub: b.id, name: 'Mission: ' + b.title, note: b.mission, stat: 'mind', xp: 40, purse: 15, status: 'pending' }); api.saveBook(b.id, { mission: 'sent' }); toast('Sent to Dad'); }), p.mission === 'ok' ? null : el('p', { class: 'note', text: 'Pays 40 XP and 15 purse.' })));
  }
  const talkAt = (b) => BOOKS.talk[prog(b.id).rounds % BOOKS.talk.length];
  const talk = (b) => el('div', null, el('div', { class: 'grp', text: 'Talk about it with Dad' }), el('div', { class: 'panel' }, el('p', { class: 'big', text: talkAt(b) })));

  function shelf(cur) {
    const L = list(), row = (b) => { const d = isDone(b), now = cur && b.id === cur.id; return el('div', { class: 'shelf' }, el('div', null, el('b', { text: b.title }), el('span', { class: 'note', text: b.by || '' })), d ? el('span', { class: 'tag ok', text: 'Won' }) : now ? el('span', { class: 'tag wait', text: 'Now' }) : el('span', { class: 'note', text: b.from && b.to ? api.short(b.from) + ' to ' + api.short(b.to) : 'Later' })); };
    return el('div', { class: 'stack' }, el('div', { class: 'grp', text: 'Your shelf' }), el('div', { class: 'panel' }, L.map(row)),
      el('details', { class: 'panel' }, el('summary', { text: 'Weekend skills with Dad' }), BOOKS.skills.map((x) => el('div', { class: 'shelf' }, el('div', null, el('b', { text: x.title }), el('span', { class: 'note', text: x.mission })), el('span', { class: 'note', text: x.when })))));
  }
  function fix(b) {
    const p = prog(b.id), pg = field('Page you are on', p.page || '', 'number'), ch = chapters(b) ? pick('Last ' + unit(b) + ' you finished', chapters(b), p.ch, b.unit) : null, err = el('p', { class: 'err', role: 'alert' });
    sheet('Fix my page', [pg.box, ch && ch.box, err], el('div', { class: 'row-btns' }, btn('Save', () => { const v = Math.round(+pg.in.value); if (!(v >= 0 && v <= (b.pages || 2000) + 40)) { err.textContent = 'That page number does not look right.'; return; } api.saveBook(b.id, { page: v, ch: ch ? +ch.in.value : p.ch }); close(); }, 'red'), btn('Cancel', close, 'ghost')));
  }
  const field = (label, value, type) => { const id = 'b' + Math.random().toString(36).slice(2, 7), i = el('input', { id, type: type === 'number' ? 'number' : 'text', inputmode: type === 'number' ? 'numeric' : null, value: String(value), autocomplete: 'off' }); return { in: i, box: el('div', { class: 'field' }, el('label', { for: id, text: label }), i) }; };
  const pick = (label, n, v, u, none) => { const id = 'b' + Math.random().toString(36).slice(2, 7), s = el('select', { id }, el('option', { value: 0, text: none || 'None yet' }), Array.from({ length: n }, (_, i) => el('option', { value: i + 1, selected: i + 1 === v, text: (u || 'Chapter') + ' ' + (i + 1) + (i + 1 === n ? ' (the end)' : '') }))); return { in: s, box: el('div', { class: 'field' }, el('label', { for: id, text: label }), s) }; };
  const area = (label, ph) => { const id = 'b' + Math.random().toString(36).slice(2, 7), t = el('textarea', { id, placeholder: ph || '', maxlength: 600 }), n = el('p', { class: 'note', role: 'status' }); return { in: t, box: el('div', { class: 'field' }, el('label', { for: id, class: 'plain', text: label }), TALK.can ? STUDIO.mic(t, n) : null, t, n) }; };

  /* ---------- a 20-minute round ---------- */
  function begin(b) {
    const go = () => { const at = Date.now(); api.bell(); RING.start(at, b.title); setLive({ id: b.id, at }); show('round'); }, p = prog(b.id);
    // his own question from a few days ago comes back first
    const old = Object.entries(p.qs).filter(([, q]) => !q.a && Date.now() - q.at > 1.5 * DAY).sort((a, c) => a[1].at - c[1].at)[0];
    if (!old) return go(); const a = area('No peeking. What do you say now?');
    sheet('Your own question', [el('p', { class: 'note', text: 'You wrote this on ' + api.short(api.dayOf(old[1].at)) + ':' }), el('p', { class: 'quote', text: old[1].q }), a.box], el('div', { class: 'row-btns' }, btn('Answer it, then read', () => { const v = a.in.value.trim(); if (v.length < 8) { toast('Say a little more'); return; } api.saveBook(b.id, { qs: { [old[0]]: { a: v, aAt: Date.now() } } }); api.award({ kind: 'recall', sub: b.id, name: 'Answered his own question from ' + api.short(api.dayOf(old[1].at)), stat: 'mind', xp: 5, purse: 0 }); toast('+5 XP'); close(); go(); }, 'red'), btn('Skip it', () => { close(); go(); }, 'ghost')));
  }
  function round() {
    const l = live(), b = l && list().find((x) => x.id === l.id); if (!b) { setLive(null); return home(); }
    const p = prog(b.id), n = chapters(b), c = el('div', { class: 'clock', role: 'timer' }), big = el('p', { class: 'big center' }), st = el('p', { class: 'status' }), done = btn(b.long ? 'I am at a stopping spot' : 'I finished the chapter', () => show('back'), 'red'), quit = btn('Stop the round', () => UI.ask('Stop now?', 'This round will not count. You can start a new one any time.', 'Stop it', () => { RING.stop(); setLive(null); show('home'); }), 'ghost'); let rung = Date.now() - l.at >= ROUND;
    const mute = btn('Turn the bell back on', () => { RING.start(l.at, b.title); setTimeout(paint, 400); }, ''); mute.hidden = true;
    const paint = () => {
      const left = l.at + ROUND - Date.now(), over = left <= 0; c.textContent = over ? '+' + mmss(-left) : mmss(left); done.hidden = !over; mute.hidden = over || RING.playing() || Date.now() - l.at < 3000;
      big.textContent = over ? (b.long ? 'Finish the page you are on' : 'Finish the chapter you are on') : 'Read'; st.textContent = over ? (b.long ? 'That is 20 minutes. Get to a good stopping spot, then tap.' : 'That is 20 minutes. Do not stop in the middle. Get to the end of the chapter, then tap.') : (api.config().bellOk ? 'The bell rings at 20 minutes, even with the screen locked.' : 'Leave this open and put the phone face down. The bell rings at 20 minutes.') + (b.long ? ' Then get to a good stopping spot.' : ' Then finish the chapter you are on.') + (n && p.ch ? ' Last one you finished: ' + unit(b) + ' ' + p.ch + '.' : '');
      if (over && !rung) { rung = true; if (!RING.playing()) api.bell(3); }
    };
    paint(); tick = setInterval(paint, 500);
    return [head('Round on', b.title), el('div', { class: 'panel stack' }, c, big, st, done, mute, quit)];
  }
  function question(b) { const p = prog(b.id), R = BOOKS.recall; return R[p.rounds % R.length]; }
  function back() {
    const l = live(), b = l && list().find((x) => x.id === l.id); if (!b) return home();
    const p = prog(b.id), q = question(b), pg = field('What page are you on now?', '', 'number'), n = chapters(b), ch = n ? pick(b.unit ? 'Which ' + unit(b) + ' in the book did you just finish?' : 'Which chapter did you just finish?', n, 0, b.unit, b.long ? 'Still in the middle of one' : '') : null, box = el('input', { type: 'checkbox', id: 'fin' }), fin = n ? null : el('div', { class: 'field check' }, box, el('label', { for: 'fin', text: 'I finished the chapter I was on' })), a = area(q.q, q.k === 'ask' ? 'Why did...  How come...  What if...' : ''), err = el('p', { class: 'err', role: 'alert' });
    pg.in.placeholder = p.page ? 'Last time: ' + p.page : '';
    const send = () => {
      const v = Math.round(+pg.in.value), t = a.in.value.trim(); if (!(v > 0)) { err.textContent = 'Put the page you are on.'; return; } if (p.page && v < p.page) { err.textContent = 'You were on page ' + p.page + ' last time. If that was wrong, use Fix my page.'; return; } if (v > (b.pages || 2000) + 40) { err.textContent = 'That is past the end of the book.'; return; }
      const mid = b.long && !+ch.in.value; if (mid && v < (p.page || 0) + 5) { err.textContent = 'You have to be at least 5 pages past where you started.'; return; }
      if (n ? !(mid || +ch.in.value > p.ch || p.ch >= n) : !box.checked) { err.textContent = !n || !+ch.in.value ? 'Finish the ' + unit(b) + ' you are on first. Then come back.' : 'You already finished ' + unit(b) + ' ' + p.ch + '. Get to the end of the one you are on, then come back.'; return; }
      if (t.length < (q.k === 'word' ? 12 : 20)) { err.textContent = 'Say a little more. One full sentence.'; return; }
      const id = rid('n'), mins = Math.min(180, Math.round((Date.now() - l.at) / 60000)), c = ch ? Math.max(p.ch, +ch.in.value) : p.ch, set = { page: v, ch: c, rounds: p.rounds + 1, log: { [id]: { at: Date.now(), from: p.page || 0, to: v, ch: c, mins, k: q.k, q: q.q, a: t } } };
      if (q.k === 'ask') set.qs = { [id]: { at: Date.now(), q: t } };
      const nth = api.count('read'), entry = { kind: 'task', taskId: 't-read', sub: 'read', book: b.id, name: (nth === 1 ? 'Round 2: read ' : 'Read ') + mins + ' minutes of ' + b.title, note: 'Page ' + (p.page || '?') + ' to ' + v + '. ' + q.q + ' "' + t + '"' + (p.page && mins && (v - p.page) / Math.min(mins, 40) > 2 ? ' That is ' + (v - p.page) + ' pages in ' + mins + ' minutes, which is fast. Ask him about the middle.' : ''), stat: 'mind', status: 'pending', second: nth === 1, xp: pay(nth).xp, purse: pay(nth).purse };
      const keys = pickQuick(b, p.ch, c, nth === 1 ? 5 : 3); RING.stop();
      if (keys.length) { setLive({ id: b.id, at: l.at, form: { set, entry }, keys }); view = 'round'; draw(); scrollTo(0, 0); return; }
      api.award(entry); setLive(null); api.saveBook(b.id, set); toast('Sent to Dad'); show('home');
    };
    return [head('Good round', b.title), el('div', { class: 'panel stack' }, ch ? ch.box : fin, pg.box, a.box, el('p', { class: 'note', text: 'Your own words. Spelling does not count.' }), err, btn((test(b) || {}).quick ? 'Next: ' + (api.count('read') === 1 ? 5 : 3) + ' questions' : 'Send it to Dad', send, 'red'), btn('Still reading, go back', () => show('round'), 'ghost'))];
  }

  /* ---------- tests ---------- */
  const mixUp = (L) => { const a = L.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // 3 questions after the first round, 5 after the second. Mostly on what he just read, plus one older one, misses first.
  function pickQuick(b, from, to, n) {
    const t = test(b), p = prog(b.id), Q = p.quick || {}; if (!t || !t.quick) return [];
    const L = t.quick.map((q, i) => ({ key: 'quick' + i, at: q.at })).filter((x) => x.at <= to && !p.off[x.key]), today = api.today(), fresh = L.filter((x) => !Q[x.key]);
    const now = mixUp(fresh.filter((x) => x.at > from)), older = mixUp(fresh.filter((x) => x.at <= from)).sort((x, y) => y.at - x.at), back_ = L.filter((x) => Q[x.key] && api.dayOf(Q[x.key].at) !== today).sort((x, y) => Q[x.key].ok - Q[y.key].ok || Q[x.key].at - Q[y.key].at), same = L.filter((x) => Q[x.key] && api.dayOf(Q[x.key].at) === today);
    const out = now.slice(0, back_.length ? n - 1 : n); for (const x of [...back_.slice(0, 1), ...now, ...older, ...back_, ...same]) if (out.length < n && !out.includes(x)) out.push(x); return mixUp(out).map((x) => x.key);
  }
  function quiz(b, l) { if (T && T.k === 'quick' && T.at === l.at) return T; const t = test(b); return { b, k: 'quick', at: l.at, live: l, i: 0, ans: [], qs: l.keys.map((key) => { const q = t.quick[+key.slice(5)]; return { key, kind: 'pick', q: q.q, why: q.why, right: q.a[q.r], opts: mixUp(q.a) }; }) }; }
  // Questions he has not seen come first. Older rounds come back too, because remembering later is what makes it stick.
  function build(b, k) {
    const t = test(b), p = prog(b.id), seen = new Set(); for (const g of ['one', 'two', 'final']) for (const r of Object.values((p.t[g] || {}).tries || {})) for (const x of r.keys || []) seen.add(x);
    const pool = (g) => { const L = (t[g].q || []).map((q, i) => ({ key: g + i, q })).filter((x) => !p.off[x.key] && !(p.off['x' + x.key])); return mixUp(L.filter((x) => !seen.has(x.key))).concat(mixUp(L.filter((x) => seen.has(x.key)))); };
    let out; if (k === 'one') out = pool('one').slice(0, 5); else if (k === 'two') { const a = pool('two').slice(0, 4); out = a.concat(pool('one').slice(0, 5 - a.length)); } else { out = pool('final').slice(0, 4).concat(pool('two').slice(0, 1), pool('one').slice(0, 1)); }
    out = mixUp(out).map((x) => ({ key: x.key, kind: 'pick', q: x.q.q, why: x.q.why, right: x.q.a[x.q.r], opts: mixUp(x.q.a) }));
    if (k === 'final') { const n = Object.keys((p.t.final || {}).tries || {}).length, F = t.final, two = (L) => [L[(n * 2) % L.length], L[(n * 2 + 1) % L.length]]; out = out.concat(two(F.page).map((x, i) => ({ key: 'page' + i, kind: 'page', q: x.q })), two(F.write).map((x, i) => ({ key: 'write' + i, kind: 'write', q: x.q }))); }
    return out;
  }
  function enter(b, k) {
    const go = () => { close(); T = { b, k, qs: build(b, k), i: 0, ans: [] }; show('exam'); };
    if (k === 'final') sheet('The final', [el('p', { text: 'Get the book. You can look anything up. 6 you tap, 2 where you find the page, 2 you write. Dad grades the last four.' }), el('p', { class: 'note', text: 'You need 10 of 12 points. Take your time, there is no clock.' })], el('div', { class: 'row-btns' }, btn('I have the book', go, 'red'), btn('Not now', close, 'ghost')));
    else sheet(k === 'one' ? 'Test 1' : 'Test 2', [el('p', { text: 'Close the book. 5 questions. Get 4 and it pays 20 XP.' })], el('div', { class: 'row-btns' }, btn('Ring the bell', go, 'red'), btn('Not now', close, 'ghost')));
  }
  function exam() {
    if (!T) return home(); const x = T.qs[T.i], n = T.qs.length, last = T.i === n - 1, foot = el('div', { class: 'stack' });
    const next = () => { T.i++; if (T.i >= n) finish(); else { draw(); scrollTo(0, 0); } }, kids = [T.k === 'quick' ? null : top('Leave the test', () => UI.ask('Leave the test?', 'Nothing gets saved. You can start it again.', 'Leave', () => { T = null; show('home'); })), head(T.k === 'quick' ? 'Quick questions' : T.k === 'one' ? 'Test 1' : T.k === 'two' ? 'Test 2' : 'The final', (T.i + 1) + ' of ' + n), el('p', { class: 'big', text: x.q })];
    if (x.kind === 'pick') {
      const B = x.opts.map((o) => el('button', { type: 'button', text: o, onclick: (e) => {
        const ok = o === x.right; T.ans[T.i] = { key: x.key, q: x.q, a: o, ok }; if (T.k === 'final') { for (const y of B) y.classList.toggle('mine', y === e.target); foot.replaceChildren(btn('Next', next, 'red')); return; }
        for (const y of B) { y.disabled = true; if (y.textContent === x.right) y.classList.add('right'); else if (y === e.target) y.classList.add('wrong'); }
        foot.replaceChildren(el('p', { class: 'big' + (ok ? ' win' : ''), text: ok ? 'Clean hit.' : 'Missed that one.' }), el('p', { text: x.why }), btn(last ? (T.k === 'quick' ? 'Send it to Dad' : 'See the result') : 'Next', next, 'red'), el('button', { type: 'button', class: 'link', text: 'I think the book says something else', onclick: () => dispute(T.b, x, o) })); foot.scrollIntoView({ block: 'nearest' });
      } })); kids.push(el('div', { class: 'ans' }, B));
    } else if (x.kind === 'page') { const f = field('Page number', '', 'number'); kids.push(el('div', { class: 'panel stack' }, f.box, btn('Next', () => { const v = Math.round(+f.in.value); if (!(v > 0)) { toast('Type the page number'); return; } T.ans[T.i] = { key: x.key, q: x.q, a: 'Page ' + v, page: true }; next(); }, 'red'))); }
    else { const f = area('Two or three sentences'); kids.push(el('div', { class: 'panel stack' }, f.box, btn(last ? 'Hand it in' : 'Next', () => { const v = f.in.value.trim(); if (v.split(/\s+/).length < 10) { toast('Write a little more'); return; } T.ans[T.i] = { key: x.key, q: x.q, a: v, write: true }; next(); }, 'red'))); }
    kids.push(foot); return kids;
  }
  function finish() {
    const { b, k, ans } = T, score = ans.filter((a) => a.ok).length, id = rid('t'), keys = T.qs.filter((x) => x.kind === 'pick').map((x) => x.key), at = Date.now(); T.score = score;
    if (k === 'quick') { // two extra XP for each right answer, and Dad sees the score
      const { set, entry } = T.live.form, miss = ans.filter((a) => !a.ok); entry.xp += 2 * score; entry.note += ' Questions: ' + score + ' of ' + ans.length + '.' + (miss.length ? ' Missed: ' + miss.map((a) => a.q).join(' ') : ''); set.quick = Object.fromEntries(ans.map((a) => [a.key, { at, ok: a.ok ? 1 : 0 }])); set.log[Object.keys(set.log)[0]].quiz = score + ' of ' + ans.length;
      T.pay = entry; api.award(entry); setLive(null); api.saveBook(b.id, set); show('result'); return;
    }
    if (k === 'final') { const eid = api.award({ kind: 'exam', sub: b.id, tryId: id, name: 'The final: ' + b.title, stat: 'mind', xp: 0, purse: 0, status: 'pending' }); api.saveBook(b.id, { t: { final: { again: false, tries: { [id]: { at, keys, tapped: score, wait: true, eid, ans: Object.fromEntries(ans.map((a, i) => ['q' + i, a])) } } } } }); }
    else { const pass = score >= 4, of = ans.length; T.pass = pass; api.saveBook(b.id, { t: { [k]: { again: false, pass, tries: { [id]: { at, keys, score, of, miss: ans.filter((a) => !a.ok).map((a) => a.q).join(' | ') } } } } }); if (pass) { api.award({ kind: 'test', sub: b.id + '.' + k, name: (k === 'one' ? 'Passed Test 1: ' : 'Passed Test 2: ') + b.title, stat: 'mind', xp: 20, purse: 0 }); api.bell(2); } else api.award({ kind: 'test', sub: b.id + '.' + k, name: (k === 'one' ? 'Test 1: ' : 'Test 2: ') + b.title + ', ' + score + ' of ' + of, stat: 'mind', xp: 2, purse: 0 }); }
    show('result');
  }
  function result() {
    if (!T) return home(); const { k, score, ans, b } = T, done = () => { T = null; show('home'); };
    if (k === 'quick') return [head(score === ans.length ? 'Perfect round' : 'Round done', score + ' of ' + ans.length), el('div', { class: 'panel stack' }, el('p', { class: 'big win', text: '+' + T.pay.xp + ' XP, +' + T.pay.purse + ' purse' }), el('p', { text: 'It lands when Dad OKs it.' + (T.pay.second ? ' Round 2 also moves you closer to a bonus pick.' : ' Come back for round 2, it pays more.') }), ans.filter((a) => !a.ok).map((a) => el('p', { class: 'note', text: 'This one will come back: ' + a.q })), btn('Book room', done, 'red'))];
    if (k === 'final') return [head('Handed in', b.title), el('div', { class: 'panel stack' }, el('p', { class: 'big', text: score + ' of 6 on the ones you tapped.' }), el('p', { text: 'Dad has the last four. You need 10 of 12 to win the book.' }), btn('Book room', done, 'red'))];
    return [head(T.pass ? 'You passed' : 'Not this time', score + ' of ' + ans.length), el('div', { class: 'panel stack' }, el('p', { class: 'big' + (T.pass ? ' win' : ''), text: T.pass ? '+20 XP' : 'You need 4. New questions tomorrow.' }), ans.filter((a) => !a.ok).map((a) => el('p', { class: 'note', text: 'Look back at this one: ' + a.q })), btn('Book room', done, 'red'))];
  }
  // He can prove a question wrong. That keeps the tests honest and it is good reading practice.
  function dispute(b, x, said) {
    const p = field('Which page shows it?', '', 'number'), a = area('What does the book say?'), err = el('p', { class: 'err', role: 'alert' });
    sheet('Show Dad the page', [el('p', { class: 'quote', text: x.q }), p.box, a.box, err], el('div', { class: 'row-btns' }, btn('Send it to Dad', () => { const v = Math.round(+p.in.value), t = a.in.value.trim(); if (!(v > 0) || t.length < 8) { err.textContent = 'Put the page and what it says.'; return; } api.award({ kind: 'dispute', sub: b.id, key: x.key, name: 'He says a test question is wrong', note: x.q + ' The app says: ' + x.right + '. He says: ' + said + '. Page ' + v + ': "' + t + '"', stat: 'mind', xp: 10, purse: 0, status: 'pending' }); close(); toast('Sent to Dad'); }, 'red'), btn('Cancel', close, 'ghost')));
  }

  return { get deep() { return ['exam', 'back', 'round'].includes(view); }, mount(r, a) { root = r; api = a; T = null; view = live() ? 'round' : 'home'; draw(); }, refresh() { if (['exam', 'back', 'round'].includes(view)) return; draw(); }, list, prog, test, current, isDone, chapters, talkAt, live, open: () => show('home'), get view() { return view; } };
})();
