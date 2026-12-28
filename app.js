// Fight Card XP: the card, check-ins, boxing camp, money race, prizes and Dad's corner.
// Totals are always added up from the day documents (see rules.js), never stored.
const APP = (() => {
  'use strict';
  const { $, el, btn, toast, rid, head, sheet, close, ask } = UI, R = RULES;
  const GLOVES = ['#BF2018', '#1B4B9C', '#1C6E37', '#6B2D8C', '#E06A00', '#FFFFFF'], KIND = { cash: 'Cash', activity: 'With Dad', screen: 'Game or screen time' };
  const TABS = [['card', 'Card'], ['span', 'Spanish'], ['chess', 'Chess'], ['books', 'Books'], ['money', 'Money'], ['dad', 'Dad']], WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const S = { db: null, config: {}, tasks: [], rewards: [], places: {}, shelf: {}, books: {}, days: new Map(), boss: null, camp: {}, chess: null, money: {}, fighter: {}, ideas: {}, dad: {}, span: {}, gym: {}, got: new Set(), sum: null, open: false, tab: 'card', level: null, rank: null };

  /* ---------- small helpers ---------- */
  const int = (v, a, b) => { let n = Math.round(Number(v)); if (!Number.isFinite(n)) n = 0; return Math.min(b, Math.max(a, n)); };
  const today = () => R.dayKey(new Date()), dayOf = (ms) => R.dayKey(new Date(ms)), at12 = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12); };
  const clock = (ms) => new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }), short = (k) => at12(k).toLocaleDateString([], { month: 'short', day: 'numeric' });
  const when = (r) => (r.day === today() ? clock(r.at) : short(r.day)), dow = (k) => at12(k).getDay(), monday = (k) => R.shiftDay(k, -((dow(k) + 6) % 7));
  const hhmm = (s) => { const [h, m] = s.split(':').map(Number), d = new Date(); d.setHours(h, m, 0, 0); return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); };
  const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); }, mins = (s) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
  const plus = (x, p) => '+' + (x || 0) + ' XP' + (p ? '  +' + p + ' purse' : ''), cash = (c) => (c < 0 ? '-' : '') + '$' + (Math.abs(c) % 100 ? (Math.abs(c) / 100).toFixed(2) : Math.abs(c) / 100);
  const fail = (e) => toast(e && e.code === 'quota_exceeded' ? 'This phone is out of room. Tell Dad.' : 'That did not save. Try again.');
  const every = function* () { for (const d of S.days.values()) for (const [id, e] of Object.entries(d.entries || {})) if (e && e.status !== 'void') yield Object.assign({ id, day: d.day }, e); };
  let audio = null;
  // A ring bell, made with two tones. The first call has to come from a tap, that is an iPhone rule.
  function bell(n) { try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); if (!n) return; for (let i = 0; i < n; i++) for (const [f, v] of [[830, 0.25], [1244, 0.14], [2090, 0.06]]) { const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * 0.42; o.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0008, t + 1.3); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 1.35); } } catch (e) { /* no sound on this phone */ } }

  /* ---------- saving ---------- */
  const put = (day, id, entry) => S.db.doc('days/' + day).merge({ day, entries: { [id]: entry } }).catch(fail);
  function award(e) { // used by the chess gym and the book room too
    const t = e.taskId && S.tasks.find((x) => x.id === e.taskId), id = e.id || rid('e'), out = Object.assign({ stat: 'mind', xp: t ? int(t.xp, 0, 1000) : 0, purse: t ? int(t.purse, 0, 1000) : 0, status: 'approved', at: Date.now() }, e); delete out.id;
    put(today(), id, out); return id;
  }
  // Round 2 bonus: every so many second rounds he picks one extra, paid for by reading.
  const bonusRules = () => Object.assign({ xp: 20, purse: 10, need: 5, cash: 300, screen: '30 more minutes of game time', activity: 'something with Dad, your pick' }, S.config.bonus || {});
  function bonusCount() { const x = bonusRules(); let n = 0, used = 0; for (const e of every()) { if (e.second && e.status === 'approved') n++; if (e.kind === 'redeem' && e.bonus) used += e.need || x.need; } const have = Math.max(0, n - used); return { have, left: Math.floor(have / x.need) }; }
  function bonusPanel() {
    const x = bonusRules(), c = bonusCount(), cap = int(S.config.cashCapCents, 0, 1e7), full = cap && S.sum && S.sum.cashMonth + x.cash > cap, on = c.left ? x.need : c.have % x.need;
    const take = (type, name, cents) => () => ask('Pick this one?', name + '. Dad gets the message.', 'Yes', () => { if (!bonusCount().left) return; put(today(), rid('r'), { kind: 'redeem', bonus: true, need: x.need, name, rtype: type, cost: 0, cashCents: cents || 0, status: 'requested', at: Date.now() }); toast('Dad got it'); });
    return el('div', null, el('div', { class: 'grp', text: 'Round 2 bonus' }), el('div', { class: 'panel stack' }, el('p', { class: 'big', text: c.left ? 'You earned a bonus pick' : on + ' of ' + x.need + ' second rounds' }), el('div', { class: 'rounds', 'aria-hidden': 'true' }, Array.from({ length: x.need }, (_, i) => el('i', { class: i < on ? 'on' : '' }))),
      c.left ? [x.cash ? btn(cash(x.cash) + ' cash' + (full ? ' (maxed out this month)' : ''), take('cash', cash(x.cash) + ' cash', x.cash), 'red', { disabled: !!full }) : null, x.screen ? btn(x.screen, take('screen', x.screen), 'red') : null, x.activity ? btn(x.activity, take('activity', x.activity), 'red') : null] : el('p', { class: 'note', text: (x.need - on === 1 ? 'One more second round' : (x.need - on) + ' more second rounds') + ' and you pick one: ' + [x.cash ? cash(x.cash) + ' cash' : '', x.screen, x.activity].filter(Boolean).join(', or ') + '.' })));
  }
  const mark = (r, status, more) => put(r.day, r.id, Object.assign({ status }, more || {}));
  const count = (sub) => { let n = 0; const t = today(); for (const e of every()) if (e.day === t && e.sub === sub) n++; return n; };

  /* ---------- where is he ---------- */
  function where() {
    return new Promise((ok, no) => {
      if (!navigator.geolocation) return no({ code: 0 }); let over = false; const t = setTimeout(() => { if (!over) { over = true; no({ code: 3 }); } }, 25000);
      navigator.geolocation.getCurrentPosition((p) => { if (over) return; over = true; clearTimeout(t); ok({ lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy }); }, (e) => { if (over) return; over = true; clearTimeout(t); no(e); }, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
    });
  }
  const meters = (a, b) => { const r = Math.PI / 180, x = Math.sin((b.lat - a.lat) * r / 2), y = Math.sin((b.lng - a.lng) * r / 2); return 12742000 * Math.asin(Math.sqrt(x * x + Math.cos(a.lat * r) * Math.cos(b.lat * r) * y * y)); };
  const far = (m) => (m < 300 ? Math.round(m * 3.281 / 10) * 10 + ' feet' : (m / 1609.34).toFixed(1) + ' miles');
  const locWhy = (e) => (e && e.code === 1 ? 'The phone is not letting this page see where you are. Settings, Privacy and Security, Location Services, Safari Websites, While Using the App. Then try again.' : e && e.code === 0 ? 'This phone will not share a location here.' : 'No signal yet. Step outside or by a window and try again.');

  /* ---------- tasks ---------- */
  const did = (id) => { const c = (S.sum.todayCount || {})[id] || { approved: 0, pending: 0 }; return c.approved + c.pending; };
  const lastOf = (id) => { let b = null; const t = today(); for (const e of every()) if (e.day === t && e.taskId === id && (!b || e.at > b.at)) b = e; return b; };
  function due(t) { // is this check-in for today?
    if (t.active === false) return false; const k = today(); if (DAILY.SCHOOL.slice(0, 4).includes(t.id)) return DAILY.school(S.config, k); if (t.days && !String(t.days).includes(dow(k))) return false;
    const from = S.config.schoolFrom; if ((t.place === 'school' || t.school) && !DAILY.school(S.config, k)) return false; if (t.eve && from && R.shiftDay(k, 1) < from) return false; return true;
  }
  function claim(t, more) {
    if (did(t.id) >= (t.limit || 1)) return; award(Object.assign({ kind: 'task', taskId: t.id, name: t.name, stat: t.stat, status: 'pending' }, more || {})); toast('Sent to Dad for the OK');
  }
  function missed(t) { sheet(t.name, el('p', { text: 'That one closed at ' + hhmm(t.to) + '. If you did it and forgot to tap, ask Dad. He can still OK it.' }), el('div', { class: 'row-btns' }, btn('Ask Dad to OK it', () => { close(); claim(t, { note: 'He forgot to tap this one. It closed at ' + hhmm(t.to) + '.' }); }, 'red'), btn('Close', close, 'ghost'))); }
  async function checkIn(t) {
    if (did(t.id) >= (t.limit || 1)) return; const p = S.places[t.place], byDad = btn('Ask Dad to OK it', () => { close(); claim(t, { note: 'Checked in without a location.', status: 'pending' }); }, 'ghost');
    if (!p || p.lat == null) { sheet(t.name, el('p', { text: 'Dad has not set this spot yet. He does it once, standing there, in his corner.' }), el('div', { class: 'row-btns' }, byDad, btn('Close', close, 'ghost'))); return; }
    sheet(t.name, el('p', { class: 'big', text: 'Checking where you are' }), el('div', { class: 'row-btns' }, btn('Cancel', close, 'ghost'))); let g;
    try { g = await where(); } catch (e) { if ($('sheet').hidden) return; sheet(t.name, el('p', { text: locWhy(e) }), el('div', { class: 'row-btns' }, btn('Try again', () => checkIn(t), 'red'), byDad, btn('Close', close, 'ghost'))); return; }
    if ($('sheet').hidden) return; const d = meters(g, p), near = d <= (p.radius || 150) + Math.min(g.acc, 100);
    if (g.acc > 500 || !near) { sheet(t.name, el('p', { text: g.acc > 500 ? 'The phone is not sure where you are. Step outside or by a window and try again.' : 'You are about ' + far(d) + ' from the spot. Get closer and try again.' }), el('div', { class: 'row-btns' }, btn('Try again', () => checkIn(t), 'red'), byDad, btn('Close', close, 'ghost'))); return; }
    close(); if (did(t.id) >= (t.limit || 1)) return; await award({ kind: 'task', taskId: t.id, name: t.name, stat: t.stat, feet: Math.round(d * 3.281) }); bell(1); toast('You are in. ' + plus(t.xp, t.purse)); if (t.id === 't-gym-in') setTimeout(() => campPay(monday(today())), 60);
  }

  /* ---------- boxing camp ---------- */
  function boxed(mon) { const s = new Set(), end = R.shiftDay(mon, 6); for (const e of every()) if (e.taskId === 't-gym-in' && e.status === 'approved' && e.day >= mon && e.day <= end) s.add(e.day); return [...s].sort(); }
  function campPay(mon) {
    const n = boxed(mon).length, end = R.shiftDay(mon, 6), have = new Set(); for (const e of every()) if (e.kind === 'camp') have.add(e.id); const day = today() < end ? today() : end, CP = DAILY.camp(S.config);
    if (n >= 4 && !have.has('camp4-' + mon)) { put(day, 'camp4-' + mon, { kind: 'camp', name: 'Four boxing days this week', stat: 'body', xp: CP.x4, purse: CP.p4, status: 'approved', at: Date.now() }); bell(3); toast('Day 4. ' + plus(CP.x4, CP.p4)); }
    if (n >= 5 && !have.has('camp5-' + mon)) { put(day, 'camp5-' + mon, { kind: 'camp', name: 'Full week: five boxing days', stat: 'body', xp: CP.x5, purse: CP.p5, status: 'approved', at: Date.now() }); bell(3); toast('Day 5. ' + plus(CP.x5, CP.p5)); }
  }
  const weeks = () => { const c = S.config.camp || {}, m = c.start && monday(c.start); return m ? [4, 4, 5, 5].map((need, i) => { const w = R.shiftDay(m, i * 7); return { w, need, n: boxed(w).length, past: today() > R.shiftDay(w, 6), now: monday(today()) === w }; }) : []; };
  function campPanel() {
    const mon = monday(today()), D = boxed(mon), W = weeks(), full = W.filter((x) => x.n >= x.need).length, c = S.config.camp || {}, plan = S.camp.plan || {}, body = [], CP = DAILY.camp(S.config);
    body.push(el('div', { class: 'camp' }, [0, 1, 2, 3, 4].map((i) => el('i', { class: (D[i] ? 'on' : '') + (i > 2 ? ' pay' : ''), text: D[i] ? WD[dow(D[i])] : 'Day ' + (i + 1) }))));
    body.push(el('p', { class: 'note', text: D.length >= 5 ? 'Five days. That is the max, now rest.' : D.length === 4 ? 'Day 5 pays ' + plus(CP.x5, CP.p5) + '.' : 'Days 1 to 3 pay XP. Day 4 pays ' + plus(CP.x4, CP.p4) + '. Day 5 pays ' + plus(CP.x5, CP.p5) + ' more.' }));
    if (W.length) { const on = today() >= W[0].w; body.push(el('div', { class: 'grp', text: on ? 'Four-week camp' : 'Camp starts ' + short(W[0].w) }), el('div', { class: 'gates four' }, W.map((x, i) => el('div', { class: 'gate' + (x.n >= x.need ? ' done' : x.now ? ' now' : '') }, el('b', { text: 'Week ' + (i + 1) }), x.n + ' of ' + x.need))), el('p', { class: 'note', text: full >= 3 ? 'Camp won. ' + (c.prize ? 'Prize: ' + c.prize + '.' : '') : 'Win 3 of the 4 weeks and you win the camp' + (c.prize ? ': ' + c.prize + '.' : '. Ask Dad what the prize is.') })); }
    // picking the extra days: Monday to Thursday only
    const opts = []; for (let i = 1; i <= 7; i++) { const k = R.shiftDay(today(), i), w = dow(k); if (w >= 1 && w <= 4 && (!S.config.schoolFrom || k >= S.config.schoolFrom)) opts.push(k); }
    if (opts.length) body.push(el('div', { class: 'grp', text: 'Pick your extra days' }), el('p', { class: 'note', text: 'Your call. Two at most.' }), opts.map((k) => { const v = plan[k], real = (S.config.activityDays || []).includes(dow(k)), taken = Object.entries(plan).filter(([q, x]) => x && q !== k && monday(q) === monday(k)).length >= 2, set = (x) => () => S.db.doc('camp/main').merge({ plan: { [k]: v === x ? '' : x } }).catch(fail), chip = (x, t) => el('button', { type: 'button', class: 'btn small' + (v === x ? ' ok' : ' ghost'), 'aria-pressed': String(v === x), disabled: taken && !v, onclick: set(x), text: t }); return el('div', { class: 'claim' }, el('div', { class: 'nm', text: at12(k).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' }) }), el('div', { class: 'row-btns' }, chip('am', '7 am'), S.config.activitySet && !real ? chip('pm', 'After school') : real ? el('span', { class: 'note', text: 'Activity day' }) : null)); }));
    return body;
  }

  /* ---------- the card ---------- */
  function hero(s) {
    $('today-label').textContent = new Date().toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' }); $('ring-name').textContent = S.config.name || 'New fighter'; $('rank-line').textContent = 'Level ' + s.level + '  \u00b7  ' + s.rank.name;
    const pct = Math.round(s.into / s.need * 100); $('xp-fill').style.width = pct + '%'; $('xp-track').setAttribute('aria-valuenow', pct); $('xp-left').textContent = s.into + ' / ' + s.need + ' XP'; $('xp-right').textContent = s.rank.next ? s.rank.next.name + ' at level ' + s.rank.next.min : 'Top rank';
    $('t-purse').textContent = s.purse; $('t-streak').textContent = s.streak; $('t-today').textContent = s.xpToday; FighterRoom.scene(s);
  }
  // One clear next step, so he never has to hunt for what to do.
  function next() {
    const h = nowMin(), tm = R.shiftDay(today(), 1), out = (big, note, b, fn) => ({ big, note, b, fn }); if (BookRoom.live()) return out(BookRoom.live().form ? 'Your questions are waiting' : 'Your reading round is on', BookRoom.live().form ? 'Answer them to finish the round.' : 'The clock is still going.', 'Back to it', () => { const l = BookRoom.live(), b = BookRoom.list().find((x) => x.id === l.id); if (Date.now() - l.at < RING.MARK) RING.start(l.at, b ? b.title : ''); go('books'); });
    if ((S.camp.plan || {})[tm] === 'am' && h >= 17 * 60) return out('Gym at 7 tomorrow', 'Bag by the door, phone charging in another room, in bed by 9.', did('t-bag') || !S.tasks.some((t) => t.id === 't-bag') ? null : 'My bag is packed', () => claim(S.tasks.find((t) => t.id === 't-bag')));
    const c = S.tasks.filter((t) => t.auto && due(t) && !did(t.id) && t.from && h >= mins(t.from) && h <= mins(t.to) && t.place !== 'gym').sort((a, b) => (a.order || 0) - (b.order || 0))[0]; if (c) return out(c.name + '?', c.id === 't-out' || c.id === 't-left' ? 'Tap it on your way out.' : 'Tap it when you are there.', 'Check in', () => checkIn(c));
    const N = DAILY.day(S.days, S.config, today(), offTasks()), todo = (id) => N.L.some((x) => x.id === id && !x.st); if (todo('t-span') && h > 7 * 60) return out('Spanish', 'About 10 minutes. You talk, it listens.', 'Start', () => go('span')); if (todo('t-chess') && h > 7 * 60) return out('Play a full game of chess', 'Win or lose, finishing it counts.', 'Go play', () => go('chess'));
    const n = count('read'), b = BookRoom.current(); if (todo('t-work') && n && h > 7 * 60) return out('The workout', GymRoom.reps() + ' of each and ' + (S.config.work || {}).rope + ' rounds of rope.', 'Go', () => go('gym')); if (b && n < 2 && h > 7 * 60) return out(n ? 'One more reading round' : 'Read 20 minutes', b.title + '. ' + (n ? 'Round 2 pays bonus XP and purse.' : 'Round 1 of 2.'), 'Go to the book', () => go('books'));
    const d = S.chess && S.chess.day, g = S.chess && S.chess.rating; if (g && !(d && d.done && d.n === Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 864e5))) return out('Puzzle of the day', 'One right move, 5 XP.', 'Try it', () => go('chess'));
    const r = S.tasks.filter((t) => !t.auto && due(t) && !did(t.id) && !t.go).sort((a, b) => (a.order || 0) - (b.order || 0))[0]; if (r) return out(r.name, plus(r.xp, r.purse), 'Done', () => claim(r));
    return out('Card is clear', 'Everything on today\u2019s card is done. Good work.');
  }
  function card(s) {
    const T = S.tasks.filter((t) => t.active !== false).sort((a, b) => (a.order || 0) - (b.order || 0)), checks = T.filter((t) => t.auto && due(t)), rest = T.filter((t) => !t.auto && due(t) && !CORE.has(t.id)), nx = next(), wait = s.pending.length, five = boxed(monday(today())), h = nowMin();
    const bells = checks.map((t) => { const done = did(t.id) >= (t.limit || 1), l = done && lastOf(t.id), early = t.from && h < mins(t.from), late = t.to && h > mins(t.to), rest_ = t.id === 't-gym-in' && five.length >= 5 && !five.includes(today()); return el('button', { class: 'bell' + (done ? ' in' : ''), type: 'button', disabled: done || early || rest_, onclick: () => (late ? missed(t) : checkIn(t)) }, el('b', { text: t.name }), el('span', { text: done ? (l.status === 'pending' ? 'Waiting on Dad' : 'In at ' + clock(l.at)) : rest_ ? 'Rest day. Five is the max.' : early ? 'Opens ' + hhmm(t.from) : late ? 'Missed it? Tap here' : plus(t.xp, t.purse) })); });
    const groups = R.STATS.map((st) => { const g = rest.filter((t) => t.stat === st.id); return g.length ? [el('div', { class: 'grp', text: st.name }), g.map((t) => { const n = did(t.id), lim = t.limit || 1, l = n >= lim && lastOf(t.id); return el('div', { class: 'task' }, el('div', null, el('div', { class: 'nm', text: t.name }), el('div', { class: 'pts', text: plus(t.xp, t.purse) + (lim > 1 ? '  ' + Math.min(n, lim) + ' of ' + lim : '') })), el('div', { class: 'side' }, n >= lim ? el('span', { class: 'tag ' + (l.status === 'pending' ? 'wait' : 'ok'), text: l.status === 'pending' ? 'Waiting on Dad' : 'Done' }) : t.go ? btn('Open', () => go(t.go), '', { 'aria-label': 'Open ' + t.name }) : btn('Done', () => claim(t), '', { 'aria-label': 'Done: ' + t.name }))); })] : null; });
    const recs = s.record.slice(0, 12).map((r) => el('div', { class: 'rec' }, el('time', { text: when(r) }), el('div', { text: (r.kind === 'redeem' ? 'Prize: ' : '') + r.name + (r.status === 'pending' ? ' (waiting)' : r.status === 'requested' ? ' (owed)' : '') }), el('div', { class: 'amt' + (r.kind === 'redeem' ? ' minus' : ''), text: r.kind === 'redeem' ? (r.cost ? '\u2212' + r.cost : '') : r.xp || r.purse ? '+' + (r.xp || 0) + (r.purse ? ' +' + r.purse : '') : '' })));
    if (S.config.short && !more_) { let left = 4; const todo = rest.slice().sort((a, b) => (did(a.id) >= (a.limit || 1)) - (did(b.id) >= (b.limit || 1)) || (a.order || 0) - (b.order || 0)), keep = new Set(todo.slice(0, left).map((t) => t.name)); for (const g of groups) if (g) g[1] = g[1].filter((n) => keep.has(n.querySelector('.nm').textContent)); for (let i = 0; i < groups.length; i++) if (groups[i] && !groups[i][1].length) groups[i] = null; if (rest.length > left) groups.push(btn('Show the other ' + (rest.length - left), () => { more_ = true; draw(); }, 'ghost wide')); }
    $('card').replaceChildren(...[ STORE.broken ? el('p', { class: 'waitline bad_', text: 'This phone is not saving right now. Turn off private browsing or free up some space, or today\u2019s work will be lost.' }) : null,
      el('div', { class: 'panel stack nextup' }, el('span', { class: 'kicker', text: 'Next up' }), el('p', { class: 'big', text: nx.big }), el('p', { class: 'note', text: nx.note }), nx.b ? btn(nx.b, nx.fn, 'red') : null),
      wait ? el('p', { class: 'waitline', text: wait === 1 ? '1 thing is waiting on Dad.' : wait + ' things are waiting on Dad.' }) : null,
      today7(s, bells), picker(s), week7(s), extra(s),
      groups.some(Boolean) ? el('section', null, head('The small stuff', 'It adds up'), el('div', { class: 'panel' }, groups)) : null,
      dadCard(),
      el('section', null, head('Boxing camp', 'This week'), el('div', { class: 'panel stack' }, campPanel())), el('section', null, head('Title fight', 'One big goal, one big payout'), el('div', { class: 'panel stack' }, boss())),
      el('section', null, head('Tale of the tape', 'Each one levels on its own'), el('div', { class: 'panel tapes' }, s.stats.map((x) => el('div', { class: 'stat' }, el('div', { class: 'nm' }, x.name, el('small', { text: x.note })), el('div', { class: 'lv', text: 'LV ' + x.level + '  ' + x.into + '/' + x.need }), el('div', { class: 'bar_' }, el('i', { style: 'width:' + Math.round(x.into / x.need * 100) + '%' })))))),
      el('section', null, head('Fight record', 'Last 12'), el('div', { class: 'panel' }, recs.length ? recs : el('p', { class: 'empty', text: 'Nothing yet. Your first check-in starts it.' }))),
      S.fighter.made ? el('p', { class: 'note center', text: 'Version ' + STUDIO.version() + '. Designed by ' + (S.config.name || 'you') + '.' }) : null,
    ].filter(Boolean));
  }
  // Surprise rounds, if he asked for them: one hidden day a week, the first thing he does pays extra.
  function surprise() {
    if (!S.config.surprise) return; const mon = monday(today()), id = 'surp-' + mon; let h = 2166136261; for (const c of mon) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 13; h = Math.imul(h, 1540483477); h = (h ^ h >>> 15) >>> 0; if (R.shiftDay(mon, h % 7) !== today()) return; let any = false; for (const e of every()) { if (e.id === id) return; if (e.day === today() && e.kind === 'task' && e.status === 'approved') any = true; }
    if (any) { put(today(), id, { kind: 'bonus', name: 'Surprise round', stat: 'discipline', xp: 25, purse: 0, status: 'approved', at: Date.now() }); bell(2); toast('Surprise round. +25 XP'); }
  }
  // Dad's side of the card. The fighter is the judge here.
  function dadCard() {
    const L = Object.entries((S.dad || {}).list || {}).filter(([, x]) => !x.off), D = (S.dad || {}).done || {}, k = today(), mon = monday(k); if (!L.length) return null; let n = 0; for (const [d, m] of Object.entries(D)) if (d >= mon) n += Object.values(m).filter(Boolean).length;
    return el('section', null, head("Dad's card", 'You are the judge'), el('div', { class: 'panel' }, L.map(([id, x]) => { const done = (D[k] || {})[id]; return el('div', { class: 'task' }, el('div', { class: 'nm', text: x.name }), el('div', { class: 'side' }, done ? el('span', { class: 'tag ok', text: 'He did it' }) : btn('He did it', () => { S.db.doc('dad/main').merge({ done: { [k]: { [id]: true } } }).catch(fail); bell(1); toast('Dad gets the point'); }, '', { 'aria-label': 'He did it: ' + x.name }))); }), el('p', { class: 'note', text: 'Dad has ' + n + (n === 1 ? ' point' : ' points') + ' this week.' })));
  }
  let more_ = false;
  const CORE = new Set(['t-span', 't-chess', 't-read', 't-work']), offTasks = () => new Set([...DAILY.SCHOOL, 't-work'].filter((id) => !S.tasks.some((t) => t.id === id && t.active !== false)));
  // Writes down any bonus he has coming: full cards, five in a row, the weekend comeback.
  function settle() { for (const o of DAILY.owed(S.days, S.config, today(), offTasks())) { const d = S.days.get(o.day) || { day: o.day, entries: {} }; d.entries = Object.assign({}, d.entries, { [o.id]: Object.assign({ at: Date.now() }, o.e) }); S.days.set(o.day, d); put(o.day, o.id, d.entries[o.id]); bell(3); toast(o.e.sub === 'five' ? 'Five full cards in a row' : o.e.name + '. ' + plus(o.e.xp, o.e.purse)); soon(); } }
  const HOWTO = { 't-span': ['span', 'Start'], 't-chess': ['chess', 'Play'], 't-read': ['books', 'Read'], 't-work': ['gym', 'Go'] };
  function today7(s, bells) {
    const N = DAILY.day(S.days, S.config, today(), offTasks()), P = DAILY.pay(S.config), gymBell = bells.filter((b) => /boxing/i.test(b.textContent)), four = bells.filter((b) => !gymBell.includes(b)), rows = N.L.filter((x) => HOWTO[x.id]).map((x) => { const t = S.tasks.find((y) => y.id === x.id) || {}, H = HOWTO[x.id]; return el('div', { class: 'task' }, el('div', null, el('div', { class: 'nm', text: t.name }), el('div', { class: 'pts', text: x.st === 'rest' ? 'Rest day, it counts' : plus(t.xp, t.purse) })), el('div', { class: 'side' }, x.st ? el('span', { class: 'tag ' + (x.st === 'wait' ? 'wait' : 'ok'), text: x.st === 'wait' ? 'Waiting on Dad' : x.st === 'rest' ? 'Rest' : 'Done' }) : btn(H[1], () => go(H[0]), '', { 'aria-label': H[1] + ': ' + t.name }))); });
    return el('section', null, head("Today's card", N.done + ' of ' + N.of), el('div', { class: 'rounds seven', 'aria-hidden': 'true' }, N.L.map((x) => el('i', { class: x.st === 'wait' ? 'half' : x.st ? 'on' : '' }))), four.length ? el('div', { id: 'checkins' }, four) : null, el('div', { class: 'panel' }, rows),
      el('p', { class: 'note foot', text: N.perfect ? 'Full card. That is how it is done.' : N.all ? 'All done. The full card bonus lands when Dad OKs it.' : 'Fill the card and you get ' + plus(P.xp, P.purse) + ', and you pick a reward.' }), gymBell.length ? el('div', { id: 'gymbell' }, gymBell) : null);
  }
  function picker() {
    const Q = DAILY.picks(S.days), P = DAILY.pay(S.config), cap = int(S.config.cashCapCents, 0, 1e7), full = cap && S.sum.cashMonth + P.week > cap; if (!Q.days.length && !Q.weeks.length) return null;
    const k = Q.days[0], got = (day, id, e, msg) => () => { put(day, id, Object.assign({ at: Date.now() }, e)); bell(2); toast(msg); }, deal = (name, type) => got(today(), 'pick-' + k, { kind: 'redeem', bonus: false, name, rtype: type, cost: 0, cashCents: 0, status: 'requested' }, 'Dad got it');
    return el('section', null, head('Your pick', Q.days.length > 1 ? Q.days.length + ' to use' : 'You earned it'),
      Q.weeks.length ? el('div', { class: 'panel stack nice' }, el('p', { class: 'big win', text: 'Five for five' }), el('p', { text: 'Every card, Monday to Friday.' }), full ? btn('Take 100 purse', got(today(), 'fpick-' + Q.weeks[0], { kind: 'bonus', name: 'Five for five', stat: 'discipline', xp: 0, purse: 100, status: 'approved' }, '+100 purse'), 'red') : btn('Take ' + cash(P.week) + ' cash', got(today(), 'fpick-' + Q.weeks[0], { kind: 'redeem', name: cash(P.week) + ' for five full cards', rtype: 'cash', cost: 0, cashCents: P.week, status: 'requested' }, 'Dad got it'), 'red'), full ? el('p', { class: 'note', text: 'Cash is maxed out this month.' }) : null) : null,
      k ? el('div', { class: 'panel stack' }, el('p', { class: 'big', text: 'Full card' + (k === today() ? '' : ', ' + short(k)) }), el('p', { class: 'note', text: 'Pick one. Nobody can pick for you.' }), P.screen ? btn(P.screen, deal(P.screen, 'screen'), 'ghost') : null, P.activity ? btn(P.activity, deal(P.activity, 'activity'), 'ghost') : null, P.pick ? btn('+' + P.pick + ' purse to save up', got(today(), 'pick-' + k, { kind: 'bonus', name: 'Saved his pick', stat: 'discipline', xp: 0, purse: P.pick, status: 'approved' }, '+' + P.pick + ' purse'), 'ghost') : null) : null);
  }
  function week7() {
    const mon = monday(today()), x = DAILY.weekXp(S.days, mon), need = DAILY.LEVEL, off = offTasks(), xp = (id) => { const t = S.tasks.find((y) => y.id === id); return t ? int(t.xp, 0, 1000) : 0; }, can = DAILY.left(S.days, S.config, today(), off, xp), W = DAILY.won(S.days, S.config), run = DAILY.run(W, today()), first = S.config.dailyFrom && S.config.dailyFrom > mon, d = dow(today()), wkd = d === 0 || d === 6;
    return el('section', null, head('This week', W.length ? W.length + (W.length === 1 ? ' week won' : ' weeks won') : 'Win the week'), el('div', { class: 'panel stack' }, el('div', { class: 'days7' }, [0, 1, 2, 3, 4, 5, 6].map((i) => { const k = R.shiftDay(mon, i), v = DAILY.day(S.days, S.config, k, off); return el('div', { class: (v.perfect ? 'on' : v.done ? 'half' : '') + (k === today() ? ' now' : ''), 'aria-label': WD[dow(k)] + ', ' + v.done + ' of ' + v.of }, el('b', { text: WD[dow(k)][0] }), el('span', { text: k > today() ? '' : v.done + '/' + v.of })); })),
      el('div', { class: 'bar_ tall', role: 'progressbar', 'aria-label': 'XP this week', 'aria-valuemin': 0, 'aria-valuemax': need, 'aria-valuenow': Math.min(need, x) }, el('i', { style: 'width:' + Math.min(100, Math.round(x / need * 100)) + '%' })), el('p', { class: 'big', text: x >= need ? 'Week won' : x + ' of ' + need }),
      el('p', { class: 'note', text: x >= need ? (run > 1 ? run + ' weeks in a row. ' : '') + 'That is a full level. Anything more is a head start.' : first ? 'Short week. It really starts Monday.' : x + can >= need ? (wkd ? 'Still yours to win. Finish the card today' + (d === 6 ? ' and tomorrow.' : '.') : 'One level a week. Miss a day and the weekend can still get you there.') : 'Every point still counts toward your next level.' })));
  }
  function extra() {
    const t = S.tasks.find((y) => y.id === 't-work' && y.active !== false), sch = DAILY.school(S.config, today()), CP = DAILY.camp(S.config), n = boxed(monday(today())).length, r2 = count('read') === 1, x = bonusRules(), done = GymRoom.did(), max = GymRoom.week() >= DAILY.WORKOUTS, rd = S.tasks.find((y) => y.id === 't-read') || {}, L = [];
    if (t && sch) L.push(el('div', { class: 'task' }, el('div', null, el('div', { class: 'nm', text: 'The workout' }), el('div', { class: 'note', text: GymRoom.reps() + ' of each and ' + Object.assign({ rope: 3 }, S.config.work || {}).rope + ' rounds of rope' }), el('div', { class: 'pts hotp', text: plus(t.xp, t.purse) })), el('div', { class: 'side' }, done ? el('span', { class: 'tag ok', text: 'Sent' }) : max ? el('span', { class: 'tag ok', text: 'Rest' }) : btn('Go', () => go('gym'), 'red', { 'aria-label': 'Go to the workout' }))));
    L.push(el('div', { class: 'task' }, el('div', null, el('div', { class: 'nm', text: n >= 5 ? 'Five boxing days' : 'Boxing day ' + Math.max(4, n + 1) }), el('div', { class: 'note', text: n >= 5 ? 'That is the max. Rest.' : n + ' so far this week. ' + (n >= 3 ? 'This is the extra one.' : 'Three is normal. Four is extra.') }), el('div', { class: 'pts hotp', text: n >= 5 ? '' : n === 4 ? plus(CP.x5, CP.p5) : plus(CP.x4, CP.p4) })), el('div', { class: 'side' }, n >= 5 ? el('span', { class: 'tag ok', text: 'Done' }) : null)));
    L.push(el('div', { class: 'task' }, el('div', null, el('div', { class: 'nm', text: 'Second reading round' }), el('div', { class: 'pts hotp', text: plus((rd.xp || 0) + x.xp, (rd.purse || 0) + x.purse) })), el('div', { class: 'side' }, count('read') >= 2 ? el('span', { class: 'tag ok', text: 'Done' }) : btn('Read', () => go('books'), '', { disabled: !r2, 'aria-label': 'Second reading round' }))));
    return el('section', null, head('Extra credit', 'This is where it gets big'), el('div', { class: 'panel' }, L));
  }
  function boss() {
    const b = S.boss; if (!b || !b.name) return [el('p', { class: 'empty', text: 'No title fight set.' })]; const n = int(b.target, 1, 500), d = Math.min(n, R.bossProgress([...S.days.values()], b));
    return [el('p', { class: 'big', text: b.name }), n <= 40 ? el('div', { class: 'rounds', 'aria-hidden': 'true' }, Array.from({ length: n }, (_, i) => el('i', { class: i < d ? 'on' : '' }))) : null, el('p', { class: 'note', text: d + ' of ' + n + (b.deadline ? ' by ' + short(b.deadline) : '') + '. Pays ' + plus(b.xp, b.purse) + '.' }), b.awarded ? el('span', { class: 'tag ok', text: 'Won' }) : d >= n ? el('span', { class: 'tag wait', text: 'Done. Waiting on Dad.' }) : b.deadline && today() > b.deadline ? el('p', { class: 'note', text: 'Time ran out. Ask Dad for a new one.' }) : null];
  }

  /* ---------- money ---------- */
  const sales = () => [...every()].filter((e) => e.kind === 'sale').sort((a, b) => a.at - b.at), profit = (e) => (e.price || 0) - (e.cost || 0);
  const sold = (from) => sales().filter((e) => e.status === 'approved' && (!from || e.day >= from)).reduce((a, e) => a + (e.n || 1), 0);
  function money(s) {
    const L = sales(), ok = L.filter((e) => e.status === 'approved'), total = ok.reduce((a, e) => a + profit(e), 0), box = Math.max(0, Math.min(10, Math.floor(total / 1000))), cap = int(S.config.cashCapCents, 0, 1e7), sp = S.money.split || null; let run = 0; const rows = ok.map((e) => { run += profit(e); return { e, run }; }).reverse().slice(0, 12);
    const P = S.rewards.filter((r) => r.active !== false).sort((a, b) => a.cost - b.cost).map((r) => { const why = r.wish ? 'Your idea. Dad is setting the price' : s.purse < r.cost ? 'Need ' + (r.cost - s.purse) + ' more' : r.type === 'cash' && cap && s.cashMonth + int(r.cashCents, 0, 1e7) > cap ? 'Cash is maxed out this month' : ''; return el('div', { class: 'reward' }, el('div', { class: 'cost', text: r.wish ? '?' : r.cost }), el('div', null, el('div', { class: 'nm', text: r.name }), el('div', { class: 'kind', text: (KIND[r.type] || 'Prize') + (why ? '. ' + why : '') })), btn('Get it', () => ask('Spend ' + r.cost + ' purse?', r.name + '. Dad gets the request. Your level stays the same.', 'Get it', () => { put(today(), rid('r'), { kind: 'redeem', rewardId: r.id, name: r.name, rtype: r.type, cost: int(r.cost, 0, 1e5), cashCents: r.type === 'cash' ? int(r.cashCents, 0, 1e7) : 0, status: 'requested', at: Date.now() }); toast('Asked Dad for it'); }), 'small', { disabled: !!why, 'aria-label': 'Get ' + r.name })); });
    $('money').replaceChildren(...[
      el('section', null, head('Race to $100', 'Real money you earned'), el('div', { class: 'panel stack' }, el('p', { class: 'big', text: cash(total) + ' of $100' }), el('div', { class: 'race', 'aria-hidden': 'true' }, Array.from({ length: 10 }, (_, i) => el('i', { class: i < box ? 'on' : '', text: '$' + (i + 1) * 10 }))), el('p', { class: 'note', text: 'Every $10 of profit fills a box. Profit is the price minus what it cost you.' }), btn('Log a sale', logSale, 'red'), L.some((e) => e.status === 'pending') ? el('p', { class: 'note', text: 'Dad still has to OK ' + L.filter((e) => e.status === 'pending').length + '.' }) : null)),
      el('div', null, el('div', { class: 'grp', text: 'When you hit $100' }), el('div', { class: 'panel stack' }, total >= 10000 ? [el('p', { text: 'You did it. Split your first $100. Nobody can pick for you.' }), splitter(sp)] : el('p', { class: 'note', text: 'You get to split it three ways: save some, put some back in the business, spend some. You pick how much goes where.' }))),
      rows.length ? el('div', null, el('div', { class: 'grp', text: 'Money log' }), el('div', { class: 'panel' }, rows.map(({ e, run: t }) => el('div', { class: 'rec' }, el('time', { text: short(e.day) }), el('div', null, e.what + (e.n > 1 ? ' x' + e.n : ''), el('div', { class: 'note', text: 'Cost ' + cash(e.cost) + ', price ' + cash(e.price) + ', total so far ' + cash(t) })), el('div', { class: 'amt' + (profit(e) < 0 ? ' minus' : ''), text: (profit(e) < 0 ? '' : '+') + cash(profit(e)) }))))) : null,
      el('section', null, head('Purse window', s.purse + ' to spend'), el('div', { class: 'panel' }, P.length ? P : el('p', { class: 'empty', text: 'No prizes yet. Ask Dad to add some.' })), el('p', { class: 'note', style: 'margin-top:10px', text: (cap ? 'Cash this month: ' + cash(s.cashMonth) + ' of ' + cash(cap) + '. ' : '') + 'Each new level adds ' + int(S.config.levelBonus, 0, 1e4) + ' purse. Spending never drops your level.' })),
    ].filter(Boolean));
  }
  function splitter(sp) {
    const v = Object.assign({ save: 50, back: 30, spend: 20 }, sp || {}), N = [['save', 'Save it'], ['back', 'Back in the business'], ['spend', 'Spend it']], box = el('div', { class: 'stack' });
    const paint = () => { const sum = v.save + v.back + v.spend; box.replaceChildren(...N.map(([k, t]) => el('div', { class: 'claim' }, el('div', { class: 'nm', text: t }), el('div', { class: 'row-btns' }, btn('\u2212', () => { v[k] = Math.max(0, v[k] - 5); paint(); }, 'small ghost', { 'aria-label': 'Less: ' + t }), el('b', { class: 'cost', text: '$' + v[k] }), btn('+', () => { if (sum < 100) v[k] += 5; paint(); }, 'small ghost', { 'aria-label': 'More: ' + t })))), el('p', { class: 'note', text: sum === 100 ? 'That adds up to $100.' : 'You have $' + (100 - sum) + ' left to place.' }), btn(sp ? 'Change my split' : 'Lock it in', () => { S.db.doc('money/main').merge({ split: Object.assign({ at: Date.now() }, v) }).then(() => toast('Saved'), fail); }, '', { disabled: sum !== 100 })); }; paint(); return box;
  }
  function logSale() {
    form('Log a sale', [{ id: 'what', label: 'What did you sell?' }, { id: 'n', label: 'How many?', type: 'number', value: 1 }, { id: 'cost', label: 'What did it all cost you, in dollars?', type: 'money', value: '' }, { id: 'price', label: 'What did you get paid, in dollars?', type: 'money', value: '' }], 'Send it to Dad', (v) => {
      const c = Math.round(Number(v.cost || 0) * 100), p = Math.round(Number(v.price) * 100), what = v.what.trim(); if (!what) return 'Say what you sold.'; if (!(p > 0) || p > 1e6) return 'Put how much you got paid.'; if (!(c >= 0) || c > 1e6) return 'Put what it cost you. Zero is fine.';
      award({ kind: 'sale', name: 'Sold ' + what, what, n: int(v.n, 1, 999), cost: c, price: p, note: 'Cost ' + cash(c) + ', paid ' + cash(p) + ', profit ' + cash(p - c) + '.', stat: 'mind', xp: 10, purse: 0, status: 'pending' }); toast('Sent to Dad. Profit ' + cash(p - c));
    });
  }

  /* ---------- forms ---------- */
  // fields: { id, label, type: text, number, money, date, select, check, pin, color, value, options }. save(values) returns an error message or nothing.
  function form(title, fields, label, save, more) {
    const vals = {}, err = el('p', { class: 'err', role: 'alert' }), rows = fields.map((f) => {
      const id = 'f-' + f.id; vals[f.id] = f.value == null ? '' : f.value; let c;
      if (f.type === 'select') { c = el('select', { id, onchange: () => { vals[f.id] = c.value; } }, f.options.map(([v, t]) => el('option', { value: v, selected: String(v) === String(f.value), text: t }))); if (vals[f.id] === '' && f.options.length) vals[f.id] = f.options[0][0]; }
      else if (f.type === 'check') { c = el('input', { id, type: 'checkbox', checked: !!f.value, onchange: () => { vals[f.id] = c.checked; } }); vals[f.id] = !!f.value; return el('div', { class: 'field check' }, c, el('label', { for: id, text: f.label })); }
      else if (f.type === 'color') { const w = el('div', { class: 'swatches', role: 'group', 'aria-label': f.label }, f.options.map((x) => el('button', { type: 'button', style: 'background:' + x, 'aria-label': 'Color ' + x, 'aria-pressed': String(x === f.value), onclick: (e) => { vals[f.id] = x; for (const b of w.children) b.setAttribute('aria-pressed', String(b === e.target)); } }))); return el('div', { class: 'field' }, el('label', { text: f.label }), w); }
      else if (f.type === 'long') c = el('textarea', { id, placeholder: f.hint || '', oninput: () => { vals[f.id] = c.value; } }, String(vals[f.id]));
      else c = el('input', { id, type: { number: 'number', money: 'number', date: 'date', pin: 'password' }[f.type] || 'text', inputmode: f.type === 'number' || f.type === 'pin' ? 'numeric' : f.type === 'money' ? 'decimal' : null, step: f.type === 'money' ? '0.01' : null, min: f.type === 'number' || f.type === 'money' ? 0 : null, maxlength: f.max || (f.type === 'pin' ? 8 : 80), placeholder: f.hint || null, value: String(vals[f.id]), autocomplete: 'off', oninput: () => { vals[f.id] = c.value; } });
      return el('div', { class: 'field' }, el('label', { for: id, text: f.label }), c);
    });
    const go_ = btn(label, async () => { err.textContent = ''; go_.disabled = true; const m = await save(vals); go_.disabled = false; if (typeof m === 'string') err.textContent = m; else if (m !== false) close(); }, 'red'); sheet(title, [rows, err], el('div', { class: 'row-btns' }, go_, more || null, btn('Cancel', close, 'ghost')));
  }

  /* ---------- tabs and drawing ---------- */
  function go(t) { if (t !== 'me') STUDIO.hush(); if (t !== 'dad' && S.config.pin) S.open = false; S.tab = t; if (t !== 'span') SpanishRoom.leave(); if (t !== 'gym') GymRoom.leave(); for (const k of ['me', 'gym', ...TABS.map((x) => x[0])]) $(k).hidden = k !== t; $('hero').hidden = t !== 'card'; for (const b of document.querySelectorAll('#tabs button')) { if (b.dataset.t === (t === 'me' || t === 'gym' ? 'card' : t)) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); } if (t === 'me') FighterRoom.draw(S.sum); draw(); if (t === 'chess') ChessGym.refresh(); if (t === 'span') SpanishRoom.refresh(); if (t === 'books') BookRoom.refresh(); scrollTo(0, 0); }
  let frame = 0; const soon = () => { if (!frame) frame = requestAnimationFrame(() => { frame = 0; draw(); }); };
  const NEED = ['config', 'tasks', 'rewards', 'places', 'shelf', 'books', 'days', 'boss', 'camp', 'chess', 'money', 'fighter', 'ideas', 'dad', 'gym'];
  function draw() {
    if (!NEED.every((k) => S.got.has(k))) return; const s = S.sum = R.summarize([...S.days.values()], S.config, today()), n = s.pending.length + s.requested.length + FighterRoom.fresh(), dot = document.querySelector('#tabs [data-t="dad"] .dotn');
    if (!S.config.pin) S.open = true; hero(s); if (S.tab === 'card') card(s); if (S.tab === 'money') money(s); if (S.tab === 'books') BookRoom.refresh(); if (S.tab === 'dad') DadCorner.draw(s); dot.hidden = !n; dot.textContent = n; if (S.tab === 'me' && !meBusy()) FighterRoom.auto(s); if (S.tab === 'gym' && !GymRoom.busy()) GymRoom.draw(); settle(); surprise(); levelUp(s); FighterRoom.news(s);
  }
  const meBusy = () => { const a = document.activeElement; return $('me').childElementCount && ($('me').querySelector('.pad') || (a && $('me').contains(a) && /INPUT|TEXTAREA/.test(a.tagName))); };
  function levelUp(s) {
    if (S.level !== null && s.level > S.level) { const up = s.rank.index > S.rank; $('lu-small').textContent = up ? 'New rank: ' + s.rank.name : 'Level up'; $('lu-big').textContent = 'Level ' + s.level; $('lu-big').classList.remove('long'); const b = int(S.config.levelBonus, 0, 1e4) * (s.level - S.level); $('lu-text').textContent = b ? '+' + b + ' purse. Spend it or stack it.' : 'Keep going.'; $('levelup').classList.add('show'); $('lu-close').focus(); bell(2); }
    S.level = s.level; S.rank = s.rank.index;
  }
  async function start() {
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* the phone decides */ }
    const d = S.db = await STORE.open(SEED), got = (k) => { S.got.add(k); soon(); }, map = (q) => Object.fromEntries(q.docs.map((x) => [x.id, x.data()])), arr = (q) => q.docs.map((x) => Object.assign({ id: x.id }, x.data()));
    d.doc('config/main').onSnapshot((x) => { S.config = x.data() || {}; got('config'); }); d.collection('tasks').onSnapshot((q) => { S.tasks = arr(q); got('tasks'); }); d.collection('rewards').onSnapshot((q) => { S.rewards = arr(q); got('rewards'); });
    d.collection('places').onSnapshot((q) => { S.places = map(q); got('places'); }); d.collection('shelf').onSnapshot((q) => { S.shelf = map(q); got('shelf'); }); d.collection('books').onSnapshot((q) => { S.books = map(q); got('books'); });
    d.collection('days').onSnapshot((q) => { S.days = new Map(q.docs.map((x) => [x.id, Object.assign({ day: x.id }, x.data())])); got('days'); }); d.doc('boss/current').onSnapshot((x) => { S.boss = x.data() || null; got('boss'); }); d.doc('camp/main').onSnapshot((x) => { S.camp = x.data() || {}; got('camp'); }); d.doc('fighter/main').onSnapshot((x) => { S.fighter = x.data() || {}; got('fighter'); }); d.doc('gym/main').onSnapshot((x) => { S.gym = x.data() || {}; got('gym'); }); d.doc('dad/main').onSnapshot((x) => { S.dad = x.data() || {}; got('dad'); }); d.collection('ideas').onSnapshot((q) => { S.ideas = map(q); got('ideas'); }); d.doc('money/main').onSnapshot((x) => { S.money = x.data() || {}; got('money'); });
    S.chess = (await d.doc('chess/main').get()).data() || null; S.span = (await d.doc('span/main').get()).data() || {}; const m = (id) => $(id);
    SpanishRoom.mount(m('span'), { load: () => S.span, save: (v) => { S.span = v; d.doc('span/main').set(v).catch(fail); }, award, count, today, go, bell, task: (id) => S.tasks.find((t) => t.id === id), face: () => FIGHTER.draw(FighterRoom.cfg(), S.sum ? FighterRoom.stages(S.sum) : { body: 0, mind: 0, discipline: 0, home: 0 }, { head: true }), punch: (r) => { const f = r.querySelector('.sp-face'); if (f) { f.classList.remove('pop'); void f.offsetWidth; f.classList.add('pop'); } } });
    ChessGym.mount(m('chess'), { task: (id) => S.tasks.find((t) => t.id === id), load: () => S.chess, save: (v) => { S.chess = v; d.doc('chess/main').set(v).catch(fail); }, award, count, day: (t) => short(dayOf(t)), name: () => S.config.name || 'You', partners: () => Object.entries(S.fighter.partners || {}).map(([id, p]) => Object.assign({ id, mine: true }, p)) });
    S.books = map(await new Promise((ok) => { const off = d.collection('books').onSnapshot((q) => { setTimeout(() => off(), 0); ok(q); }); }));
    BookRoom.mount(m('books'), { bonus: bonusPanel, bonusRules, task: (id) => S.tasks.find((t) => t.id === id), shelf: () => S.shelf, books: () => S.books, config: () => S.config, saveBook: (id, v) => { S.books[id] = deep(S.books[id] || {}, v); d.doc('books/' + id).merge(v).catch(fail); }, award, count, sold, short, dayOf, today, bell }); got('chess');
    $('tabs').firstElementChild.append(...TABS.map(([k, t]) => el('button', { type: 'button', 'data-t': k, onclick: () => go(k) }, el('span', { svg: ICON[k] }), t, k === 'dad' ? el('span', { class: 'dotn', hidden: true }) : null))); $('lu-close').onclick = () => { $('levelup').classList.remove('show'); if (S.sum) FighterRoom.news(S.sum); }; go('card'); if (STUDIO.fresh() && !(S.config.carry > 0)) STUDIO.greet();
    let left = 0; const fresh = () => { if (document.hidden) { left = left || Date.now(); return; } if (left && Date.now() - left > 120000 && S.config.pin) S.open = false; left = 0; soon(); }; document.addEventListener('visibilitychange', fresh); setInterval(fresh, 60000);
  }
  const deep = (a, b) => { const o = Object.assign({}, a); for (const k of Object.keys(b)) o[k] = b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && o[k] && typeof o[k] === 'object' ? deep(o[k], b[k]) : b[k]; return o; };
  const I = (p) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + p + '</svg>', ICON = {
    card: I('<path d="M4 5h16v5a2 2 0 0 0 0 4v5H4v-5a2 2 0 0 0 0-4z"/><path d="M9 9h6M9 15h6"/>'), chess: I('<path d="M7 20h11M8.500 17c0-4 3.500-5 4-8-1.500 1.500-3 1.500-4.500 3L6 10.500 10 5l.5-2 2 1.800C16.500 5.500 18 9 17.500 17z"/>'),
    span: I('<path d="M4 5h16v11H11l-4 4v-4H4z"/><path d="M9 13l3-6 3 6M10 11h4"/>'),
    books: I('<path d="M12 6.500C10 5 7 4.500 3.500 5v13c3.500-.5 6.500 0 8.500 1.500 2-1.500 5-2 8.500-1.500V5C17 4.500 14 5 12 6.500zM12 6.500v13"/>'), money: I('<circle cx="12" cy="12" r="8.500"/><path d="M14.800 9.200c-.6-1-1.600-1.400-2.800-1.400-1.600 0-2.800.8-2.800 2.100 0 3 5.800 1.300 5.800 4.200 0 1.300-1.300 2.100-3 2.100-1.300 0-2.500-.5-3.100-1.600M12 6.200v11.600"/>'), dad: I('<path d="M4 20V8M20 20V8M4 10h16M4 14h16M4 18h16M2.500 8h3M18.500 8h3"/>') };
  return { S, start, go, form, put, award, mark, today, dayOf, short, when, clock, dow, monday, at12, int, plus, cash, where, locWhy, far, boxed, campPay, weeks, sales, profit, every, fail, deep, GLOVES, KIND, WD, hhmm, bonusRules, bell };
})();
