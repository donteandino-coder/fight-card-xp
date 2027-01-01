// The chess lessons: tricks by name, how to finish, and openings. Every lesson goes the same way:
// guess the move, pick why, then do it from memory. It comes back a day later, then a week or so, then a month, so it sticks.
const LEARN = (K) => {
  'use strict';
  const { C, el, btn, head, Board, still } = K, S = () => K.S(), ALL = LESSONS, N = ALL.length, by = (id) => ALL.find((x) => x.id === id);
  const st = () => S().learn || (S().learn = {}), gap = (x, b) => (x.kind === 'trick' || x.kind === 'rules' ? [1, 7, 30, 60] : [1, 5, 14, 30])[b], KIND = { rules: 'Habit', trick: 'Trick', finish: 'Finishing', open: 'Opening' };
  const due = (x) => !!st()[x.id] && st()[x.id].due <= K.day(), known = (x) => !!st()[x.id], first = (x) => x.name + (x.line ? ': ' + x.line.toLowerCase() : '');
  // The warm-up brings back an old one. The lesson is a new one, unless too many old ones are waiting.
  const olds = () => ALL.filter(due).sort((a, b) => st()[a.id].due - st()[b.id].due);
  // What his own fights say he needs comes first. Otherwise the next one in order.
  const need = () => S().need || {}, asks = () => ALL.filter((x) => need()[x.id] && (!known(x) ? need()[x.id].w >= .8 : need()[x.id].w >= 1.6 && st()[x.id].at !== K.day())).sort((a, b) => need()[b.id].w - need()[a.id].w);
  const next = () => { const D = olds(), n = ALL.find((x) => !known(x)), a = asks()[0]; return a || (n && D.length < 5 ? n : D[0] || n) || null; };
  const from = (x) => { const o = need()[x.id]; return o && asks().includes(x) ? o : null; };
  const today = () => S().lessonDay === K.day() && by(S().lessonId), tricks = () => ALL.filter((x) => x.kind === 'trick' && !x.his && known(x)).map((x) => x.id);
  let R = null;

  /* ---------- finding a lesson ---------- */
  /* ---------- today: warm up, learn, fight ---------- */
  // Three short things and then he is done. Stopping while he still wants more is the point.
  function warm() { const L = [['puzzle', !K.did('puzzle'), 'One puzzle', () => K.show('puzzle')], ['safe', !K.did('safe'), 'Is it safe?', () => K.show('safe')]]; if (pool().length >= 12) L.push(['mix', S().mixDay !== K.day(), 'Mixed tricks', () => mixed()]); const D = olds(), k = K.day() % L.length, x = D.length && K.day() % 3 ? ['old', true, 'Still got it? ' + first(D[0]), () => begin(D[0], true)] : L[k]; return { done: S().warmDay === K.day() || L.some((y) => !y[1]), name: x[2], go: x[3] }; }
  function plan() {
    const w = warm(), l = today(), x = next(), live = S().live, f = K.api.count('chessday') > 0, D = [w.done, !!l || !x, f], n = D.filter(Boolean).length, first_ = D.indexOf(false);
    const row = (i, t, sub, b) => el('div', { class: 'les' + (D[i] ? ' done' : '') }, el('div', null, el('div', { class: 'nm', text: (i + 1) + '. ' + t }), el('div', { class: 'note', text: sub })), D[i] && i < 2 ? el('span', { class: 'tick', text: 'Done' }) : b), c = (i) => 'small' + (i === first_ ? ' red' : D[i] ? ' ok' : '');
    return el('div', { class: 'panel' + (n === 3 ? ' nice' : '') }, el('p', { class: 'big', text: n === 3 ? 'That is a full day of chess.' : 'Today' }), el('p', { class: 'note', text: n === 3 ? 'Anything else you play is just for fun.' : n ? n + ' of 3 done.' : 'Three quick things. Any order you want.' }),
      row(0, 'Warm up', w.done ? 'Loose and ready.' : w.name + (/\?$/.test(w.name) ? ' ' : '. ') + 'A minute or two.', btn('Warm up', w.go, c(0))), row(1, 'Learn', l ? 'You worked on ' + first(l) + '.' : x ? (from(x) ? 'Picked from your fight with ' + from(x).who + ': ' + first(x).toLowerCase() + '.' : (known(x) ? 'Still got it? ' : '') + first(x) + '. About ' + (known(x) ? 'two' : 'five') + ' minutes.') : 'You know them all for now.', x ? btn(known(x) ? 'Show it' : 'Learn', () => begin(x), c(1), { 'aria-label': 'Lesson for today: ' + first(x) }) : null),
      row(2, 'Fight', live ? 'You have a fight going.' : f ? 'You fought today. Want another?' : 'A partner right at your level.', btn(live ? 'Back to the board' : 'Ring the bell', () => (live ? K.resume() : K.fight(null)), c(2))), btn('See all the lessons', () => K.show('lessons'), 'ghost wide'));
  }
  function list() {
    const x0 = next(), grp = (t, L) => [el('div', { class: 'grp', text: t }), el('div', { class: 'panel' }, L.map((x) => { const s = st()[x.id], d = s ? s.due - K.day() : 0; return el('div', { class: 'les' }, el('div', null, el('div', { class: 'nm', text: first(x) }), el('div', { class: 'note', text: x.idea }), s ? el('div', { class: 'pts', text: d <= 0 ? 'Time to see if you remember it' : d === 1 ? 'Learned. Comes back tomorrow' : 'Learned. Comes back in ' + d + ' days' }) : plays(x) ? el('div', { class: 'pts', text: 'You already start games like this' }) : null), btn(s ? 'Again' : 'Learn', () => begin(x), 'small' + (x === x0 ? ' red' : s ? ' ok' : ''), { 'aria-label': (s ? 'Do again: ' : 'Learn: ') + first(x) })); }))];
    const G = (k, s) => ALL.filter((x) => x.kind === k && (s === undefined || x.side === s));
    return [bar(), head('Learn', 'Pick any one'), el('p', { text: 'One a day is plenty. ' + ALL.filter(known).length + ' of ' + N + ' learned so far.' }), ...grp('Habits', ALL.filter((x) => x.kind === 'rules' || x.his)), ...grp('Tricks that win pieces', G('trick').filter((x) => !x.his)), ...grp('How to finish a fight', G('finish')), ...grp('Openings when you are White', G('open', 0)), ...grp('Openings when you are Black', G('open', 1))];
  }
  // Has he been starting his own fights this way without being told?
  const plays = (x) => x.kind === 'open' && !known(x) && (S().log || []).some((g) => { if (g.side !== x.side || g.start !== C.START) return false; const m = (g.moves || '').split(' '), M = x.moves.split(' '); return m.length > 8 && (x.side ? m[0] === M[0] && m[1] === M[1] && m[3] === M[3] && m[2] === M[2] : m[0] === M[0] && m[2] === M[2]); });
  const bar = (r) => el('div', { class: 'bar' }, el('button', { type: 'button', class: 'link', text: 'Chess gym', onclick: () => K.show('home') }), r ? el('span', { class: 'kicker', text: r }) : el('span'));
  function begin(x, warm_) { const s = st()[x.id], o = !warm_ && from(x); R = { you: o ? Object.assign({}, o) : null, x, warm: !!warm_, test: !!s, again: !!s, step: o ? 'you' : s ? 'do' : 'idea', i: 0, miss: 0, n: s ? s.n || 0 : 0 }; K.show('run'); }
  const go = (step, more) => { Object.assign(R, { step }, more); K.show('run'); };

  /* ---------- running one ---------- */
  function run() { if (!R) return list(); const f = { you, idea, why, end }[R.step]; return f ? f() : { trick, finish, open, rules, mix }[R.x.kind](); }
  function idea() {
    const x = R.x, d = x.demo; let goal = null; if (x.kind === 'open') { const g = new C.Game(); for (const u of x.moves.split(' ')) g.play(u); goal = el('div', { class: 'stack' }, still(g.fen(), x.side === 1), el('p', { class: 'note', text: 'This is where you are headed.' })); } return [bar(x.his ? 'Habit' : KIND[x.kind]), head(x.name, x.line || x.idea), d ? show1(d, x.his) : goal, el('div', { class: 'panel stack' }, x.line ? el('p', { class: 'big', text: x.idea }) : null, x.how ? el('ol', { class: 'how' }, x.how.map((t) => el('li', { text: t }))) : null, btn('Try it', () => go('do'), 'red'))];
  }
  // His own board first. A mistake he made yesterday teaches more than one somebody made up.
  function you() {
    const x = R.x, o = R.you; return [bar('From your fight'), head('This was you', 'Against ' + o.who + ', move ' + o.no), o.fen ? still(o.fen, o.side === 1, o.played, o.best) : null, o.fen ? el('p', { class: 'legend' }, el('i', { class: 'bad' }), ' You played  ', el('i', { class: 'good' }), ' Better') : null, el('div', { class: 'panel stack' }, el('p', { class: 'big', text: o.t }), el('p', { text: 'Everybody does this one. ' + (known(x) ? 'You know the lesson, so let\u2019s sharpen it.' : 'Here is the lesson for it: ' + first(x).toLowerCase() + '.') }), btn('Let\u2019s fix it', () => go(R.again ? 'do' : 'idea'), 'red'))];
  }
  function show1(d, his) { const g = new C.Game(d.f), b = Board({ flip: (g.side === 1) !== !!his, mine: null }), e = K.epoch(); setTimeout(async () => { b.show(g, {}); await K.wait(1100); if (K.epoch() !== e) return; const m = g.play(d.m); b.show(g, { last: [C.from(m), C.to(m)], good: [C.to(m)], bad: (d.a || []).map(C.sqFrom) }, m); }, 0); return el('div', { class: 'stack' }, b.box, el('p', { class: 'note', text: d.t })); }
  function why() {
    const q = R.x.ask, out = el('div', { class: 'stack', role: 'status' }), L = q.a.map((t, i) => [t, i === 0]); const k = (K.day() + R.x.id.length) % L.length; L.push(...L.splice(0, k)); let tried = false;
    const row = el('div', { class: 'stack' }, L.map(([t, ok]) => el('button', { type: 'button', class: 'btn wide plain', onclick: (e) => { if (ok) { K.api.bell(1); for (const b of row.children) b.disabled = true; e.currentTarget.classList.add('ok'); out.replaceChildren(el('p', { class: 'big win', text: tried ? 'That is it.' : 'Right.' }), el('p', { text: q.t }), btn(R.x.kind === 'finish' ? 'Now from further back' : 'Now from memory', () => go('do', { test: true, i: 0, miss: 0 }), 'red')); } else { tried = true; e.currentTarget.disabled = true; out.replaceChildren(el('p', { text: 'Not that one. Look again.' })); } } }, t)));
    return [bar(KIND[R.x.kind]), head('Why?', R.x.name), q.f ? still(q.f, q.flip) : null, el('p', { class: 'big', text: q.q }), row, out];
  }

  /* tricks: one right move on each board */
  const LEARNN = 3, TESTN = 3;
  function trick() {
    const x = R.x, all = x.pos, n = R.test ? (R.sharp ? 2 : TESTN) : LEARNN, p = all[(R.test ? LEARNN + ((R.n * TESTN + R.i) % (all.length - LEARNN)) : R.i)], g = new C.Game(p.f), side = g.side, s = el('p', { class: 'status', role: 'status', text: R.test ? (x.his ? 'His turn. What is he hoping for?' : 'Find it. ' + (side ? 'You are Black.' : 'You are White.')) : x.find + (R.i === 0 ? ' It is this piece.' : '') }), row = el('div', { class: 'row-btns' }); let tries = 0, over = false;
    const b = Board({ flip: (side === 1) !== !!x.his, mine: side, onmove: async (m, quick) => {
      if (over) return; const e = K.epoch(), ok = C.uci(m) === p.m; g.play(m); b.mine = null; b.show(g, { last: [C.from(m), C.to(m)] }, m, quick);
      if (ok) { done(tries === 0); return; } tries++; if (tries === 1) R.miss++; s.textContent = tries === 1 ? 'Not that one. ' + x.clue : 'Close. It is this piece.'; await K.wait(750); if (K.epoch() !== e) return; g.back();
      if (tries >= 3) { const y = g.play(p.m); b.show(g, {}, y); done(false); return; } b.mine = side; b.show(g, tries === 2 ? { hint: [C.sqFrom(p.m)] } : {});
    } });
    const done = (clean) => { over = true; K.api.bell(clean ? 1 : 0); b.mark({ good: [C.sqFrom(p.m.slice(2))], bad: (p.a || []).map(C.sqFrom) }); s.textContent = (clean ? 'Yes. ' : '') + p.t; const last = R.i + 1 >= n; row.replaceChildren(btn(!last ? 'Next one' : R.test ? 'See how you did' : 'Next', () => (!last ? go('do', { i: R.i + 1 }) : R.test ? finish_(R.miss <= 1) : go('why', { sharp: !R.miss })), 'red')); };
    setTimeout(() => b.show(g, !R.test && R.i === 0 ? { hint: [C.sqFrom(p.m)] } : {}), 0);
    return [bar((R.i + 1) + ' of ' + n), head(x.name, R.test ? 'From memory' : 'Your turn'), b.box, s, row];
  }

  /* the three rules: which move fits? */
  function rules() {
    const x = R.x, H = 3, n = R.test ? x.pos.length - H : H, p = x.pos[(R.test ? H : 0) + R.i], g = new C.Game(p.f), side = g.side, b = Board({ flip: side === 1, mine: null }), out = el('div', { class: 'stack', role: 'status' }), L = p.o.map((o, i) => [o, i === 0]), k = (R.i * 2 + 1 + R.n) % 3; L.push(...L.splice(0, k)); let miss = false;
    const row = el('div', { class: 'stack' }, L.map(([o, ok]) => el('button', { type: 'button', class: 'btn wide plain', text: o[1], onclick: (e) => { const h = new C.Game(p.f), m = h.play(o[0]); b.show(h, { [ok ? 'good' : 'bad']: [C.from(m), C.to(m)] }, m); K.api.bell(ok ? 1 : 0); if (!ok) { if (!miss) { miss = true; R.miss++; } e.currentTarget.disabled = true; out.replaceChildren(el('p', { text: o[2] })); return; } for (const y of row.children) y.disabled = true; e.currentTarget.classList.add('ok'); const last = R.i + 1 >= n; out.replaceChildren(el('p', { text: o[2] }), btn(!last ? 'Next one' : R.test ? 'See how you did' : 'Next', () => (!last ? go('do', { i: R.i + 1 }) : R.test ? finish_(R.miss <= 1) : go('why')), 'red')); } })));
    setTimeout(() => b.show(g, {}), 0); return [bar((R.i + 1) + ' of ' + n), head(x.name, R.test ? 'From memory' : 'Your turn'), b.box, el('p', { class: 'big', text: 'You are ' + (side ? 'Black' : 'White') + '. Which one fits the rules?' }), row, out];
  }

  /* mixed: the board does not say which trick it is. Real games never do. */
  const named = () => tricks().filter((k) => MIX.some((p) => p.k === k)), pool = () => { const T = named(); return T.length < 3 ? [] : MIX.filter((p) => T.includes(p.k)); };
  function mixed() { const P = pool(), at = S().mixAt || 0, T = named(), L = []; if (!P.length) return; const Z = S().mixN || {}; for (let i = 0; i < 3; i++) { const k = T[(at * 3 + Math.floor(at / 2) + i) % T.length], Q = P.filter((p) => p.k === k); L.push(Q[(Z[k] || 0) % Q.length]); } R = { x: { id: 'mix', kind: 'mix', name: 'Mixed tricks', pos: L }, step: 'do', i: 0, miss: 0, n: 0 }; K.show('run'); }
  function mix() {
    const p = R.x.pos[R.i], n = R.x.pos.length, g = new C.Game(p.f), side = g.side, s = el('p', { class: 'status', role: 'status', text: 'Your move. ' + (side ? 'You are Black.' : 'You are White.') }), row = el('div', { class: 'stack' }); let tries = 0, over = false;
    const b = Board({ flip: side === 1, mine: side, onmove: async (m, quick) => { if (over) return; const e = K.epoch(), ok = C.uci(m) === p.m; g.play(m); b.mine = null; b.show(g, { last: [C.from(m), C.to(m)] }, m, quick); if (ok) { done(!tries); return; } tries++; if (tries === 1) R.miss++; s.textContent = tries === 1 ? 'Not that one. Checks, captures, threats. Look at all three.' : 'Close. It is this piece.'; await K.wait(750); if (K.epoch() !== e) return; g.back(); if (tries >= 3) { const y = g.play(p.m); b.show(g, {}, y); done(false); return; } b.mine = side; b.show(g, tries === 2 ? { hint: [C.sqFrom(p.m)] } : {}); } });
    function done(clean) { over = true; K.api.bell(clean ? 1 : 0); b.mark({ good: [C.sqFrom(p.m.slice(2))], bad: (p.a || []).map(C.sqFrom) }); s.textContent = clean ? 'Yes. What was that one called?' : 'That was the move. What is it called?'; const O = named().filter((k) => k !== p.k), a = [p.k, O[(R.i + K.day()) % O.length], O[(R.i + K.day() + 1) % O.length]].filter((k, i, A) => A.indexOf(k) === i); a.push(...a.splice(0, (K.day() + R.i) % a.length));
      row.replaceChildren(...a.map((k) => el('button', { type: 'button', class: 'btn wide plain', text: MIX_NAMES[k], onclick: () => { const last = R.i + 1 >= n; s.textContent = (k === p.k ? 'Right. ' : 'This one is called: ' + MIX_NAMES[p.k].toLowerCase() + '. ') + p.t; row.replaceChildren(btn(last ? 'Done' : 'Next one', () => { if (!last) { go('do', { i: R.i + 1 }); return; } S().mixDay = K.day(); S().mixAt = (S().mixAt || 0) + 1; S().mixN = Object.assign({}, S().mixN); for (const q of R.x.pos) S().mixN[q.k] = (S().mixN[q.k] || 0) + 1; K.save(); K.api.warm('Mixed tricks, ' + (n - R.miss) + ' of ' + n); K.show('home'); }, 'red')); } }))); }
    setTimeout(() => b.show(g, {}), 0); return [bar((R.i + 1) + ' of ' + n), head('Mixed tricks', 'It could be any of them'), b.box, s, row];
  }

  /* openings: he plays every one of his own moves */
  const spots = (t) => (t.match(/\b[a-h][1-8]\b/g) || []).map(C.sqFrom); // light up the squares the words talk about
  function open() {
    const x = R.x, M = x.moves.split(' '), g = new C.Game(), q = el('p', { class: 'big', role: 'status' }), t = el('p'), row = el('div', { class: 'row-btns' }); let at = 0, own = 0, tries = 0;
    const b = Board({ flip: x.side === 1, mine: null, onmove: async (m, quick) => {
      const e = K.epoch(), ok = C.uci(m) === M[at]; if (!ok) { tries++; if (R.test && tries === 1) R.miss++; g.play(m); b.mine = null; b.show(g, {}, m, quick); t.textContent = R.test ? 'That can be fine in a real game. This plan goes another way. Clue: ' + x.why[own] : 'The plan is a different move. ' + x.why[own]; await K.wait(900); if (K.epoch() !== e) return; g.back(); b.mine = x.side; b.show(g, { hint: tries > 1 || !R.test ? [C.sqFrom(M[at]), C.sqFrom(M[at].slice(2))] : [C.sqFrom(M[at])] }); return; }
      g.play(m); b.mine = null; K.api.bell(1); b.show(g, { good: [C.from(m), C.to(m)] }, m, quick); if (R.test) t.textContent = x.why[own]; at++; own++; step(e);
    } });
    const clue = btn('Clue', () => { if (tries) return; tries = 1; R.miss++; t.textContent = x.why[own]; b.mark({ hint: [C.sqFrom(M[at])], last: spots(x.why[own]) }); }, 'ghost');
    async function step(e) {
      tries = 0; row.replaceChildren(); while (at < M.length && g.side !== x.side) { await K.wait(at ? 900 : 500); if (K.epoch() !== e) return; const m = g.play(M[at++]); b.show(g, { last: [C.from(m), C.to(m)] }, m); }
      if (at >= M.length) { await K.wait(500); if (K.epoch() !== e) return; q.textContent = R.test ? 'You got through it.' : 'That is the whole plan.'; t.textContent = x.after; row.replaceChildren(btn(R.test ? 'See how you did' : 'Next', () => (R.test ? finish_(R.miss <= 1) : go('why')), 'red')); return; }
      if (own) { await K.wait(350); if (K.epoch() !== e) return; } b.mine = x.side; q.textContent = R.test ? 'Move ' + (own + 1) + '. What is next?' : 'Move ' + (own + 1); if (!R.test) { t.textContent = x.why[own]; b.mark({ hint: [C.sqFrom(M[at])], last: spots(x.why[own]) }); } else { if (!own) t.textContent = 'You are ' + (x.side ? 'Black.' : 'White.'); row.replaceChildren(clue); }
    }
    setTimeout(() => { b.show(g, {}); step(K.epoch()); }, 0);
    return [bar(R.test ? 'From memory' : 'Opening'), head(x.name, x.line), b.box, q, t, row];
  }

  /* finishing: play it out against somebody who will not make it easy */
  function finish() {
    const x = R.x, f = !R.again ? x.pos[R.test ? 1 : 0] : x.pos[2 + (R.n - 1 + (R.try_ || 0)) % (x.pos.length - 2)], g = new C.Game(f), side = g.side, s = el('p', { class: 'status', role: 'status', text: !R.again && !R.test ? 'Last step first. You are almost there, so finish it.' : x.goal }), row = el('div', { class: 'row-btns' }), steps = el('ol', { class: 'how', hidden: R.test && R.again }, x.how.map((t) => el('li', { text: t }))); let over = false;
    const bad = (t) => { over = true; b.mine = null; R.miss++; s.textContent = t; row.replaceChildren(btn('Try it again', () => go('do', { try_: (R.try_ || 0) + 1 }), 'red')); };
    const check = (m, mine) => { const r = g.result(); if (r && /mate/i.test(r.why) && !/stale/i.test(r.why)) { win('Checkmate in ' + Math.ceil(g.moves.length / 2) + (g.moves.length > 1 ? ' moves.' : ' move.')); return true; } if (r) { bad(/stale/i.test(r.why) ? 'Stalemate. He had no move and he was not in check, so it is a draw. Always leave him a square.' : 'Draw by ' + r.why + '.'); return true; } if (x.id === 'pawn' && mine && C.promo(m) && !g.legal().some((y) => C.to(y) === C.to(m))) { win('Your pawn made it. From here it is the queen checkmate you already know.'); return true; } let n = 0; for (let q = 0; q < 120; q++) { if (q & 0x88) { q += 7; continue; } const p = g.bd[q]; if (p && p >> 3 === side && (p & 7) !== 6) n++; } if (n < x.men) { bad('He took your ' + (x.id === 'pawn' ? 'pawn' : 'piece') + '. Ask it every move: is it safe?'); return true; } return false; };
    const win = (t) => { over = true; b.mine = null; K.api.bell(3); s.textContent = t; row.replaceChildren(R.again || R.test ? btn('See how you did', () => finish_(true), 'red') : btn('Next', () => go('why'), 'red')); };
    const b = Board({ flip: side === 1, mine: side, onmove: async (m, quick) => {
      if (over) return; const e = K.epoch(); g.play(m); b.mine = null; b.show(g, { last: [C.from(m), C.to(m)] }, m, quick); if (check(m, true)) return; s.textContent = 'He is thinking.'; let a; try { a = await K.ask({ do: 'move', start: f, moves: g.moves.map(C.uci), rating: 2000, style: '' }); } catch (z) { s.textContent = 'The partner lost his place. Go back and start it again.'; return; } await K.wait(300); if (K.epoch() !== e || over) return;
      const y = g.play(a.move); b.show(g, { last: [C.from(y), C.to(y)] }, y); if (check(y, false)) return; b.mine = side; s.textContent = (g.inCheck() ? 'Check. ' : '') + 'Your move. ' + Math.ceil(g.moves.length / 2) + ' so far.';
    } });
    if (steps.hidden) row.append(btn('Show me the steps', (e) => { steps.hidden = false; e.currentTarget.remove(); }, 'ghost'));
    setTimeout(() => b.show(g, {}), 0); return [bar('Finishing'), head(x.name, R.again ? 'From memory' : 'Play it out'), b.box, s, row, steps];
  }

  /* ---------- the end ---------- */
  function finish_(ok) {
    const x = R.x, L = st(), s = L[x.id] || (L[x.id] = { box: -1, n: 0, at: Date.now() }); R.new_ = s.box < 0; s.n++; R.ok = ok; if (ok) s.box = Math.min(3, s.box + 1); else s.box = 0; R.in_ = gap(x, s.box); s.due = K.day() + R.in_; s.at = K.day(); if (ok) { S().fixed = Object.assign({}, S().fixed, { [x.id]: Date.now() }); S().need = COACH.fold(S().log, S().fixed); } if (R.warm) S().warmDay = K.day(); else { S().lessonDay = K.day(); S().lessonId = x.id; } K.save(); R.paid = !K.api.count('learn');
    if (R.paid) K.api.award({ kind: 'chess', sub: 'learn', name: 'Chess lesson: ' + first(x), stat: 'mind', xp: 5, purse: 0 }); go('end');
  }
  function end() {
    const x = R.x; return [bar(KIND[x.kind]), head(R.ok ? (R.new_ ? 'You got it' : 'Still got it') : 'Getting there', first(x)), el('div', { class: 'panel stack' + (R.ok ? ' nice' : '') }, el('p', { class: 'big', text: R.ok ? x.win : 'That one needs another round. It comes back tomorrow.' }), R.paid ? el('p', { class: 'note', text: '+5 XP for studying.' }) : null, R.ok ? el('p', { class: 'note', text: R.in_ === 1 ? 'It comes back tomorrow to see if it stuck.' : 'It comes back in ' + R.in_ + ' days.' }) : null,
      x.kind === 'open' ? el('p', { class: 'note', text: 'If he plays something else, no problem. Middle, pieces out, castle.' }) : null, R.warm ? btn('What is next', () => K.show('home'), 'red') : btn('Use it in a fight', () => K.fight(x.kind === 'open' ? x : null), 'red'), R.ok ? null : btn('One more time', () => { const r = R; begin(x, r.warm); R.n = r.n + 1; K.show('run'); }, 'ghost'), R.warm ? null : btn('Chess gym', () => K.show('home'), 'ghost'))];
  }

  /* ---------- openings in real fights ---------- */
  // The partner plays along with an opening he has learned, so he really gets to use it.
  function book(l) {
    if (l.side === undefined || l.off) return ''; const L = ALL.filter((x) => x.kind === 'open' && x.side === l.side && known(x)).map((x) => ({ x, M: x.moves.split(' ') })).filter(({ M }) => l.moves.length < M.length && l.moves.every((u, i) => u === M[i])), w = L.find(({ x }) => x.id === l.want); if (!L.length) return '';
    if (!w && Math.random() < .25) { l.off = true; return ''; } return (w || L[Math.floor(Math.random() * L.length)]).M[l.moves.length];
  }
  // After the fight: how far he went with a plan he knows, and the next move of it.
  function told(l) {
    if (l.start !== C.START) return null; let best = null; for (const x of ALL) { if (x.kind !== 'open' || x.side !== l.side || !known(x)) continue; const M = x.moves.split(' '); let i = 0; while (i < M.length && l.moves[i] === M[i]) i++; const own = Math.floor((i + (x.side ? 0 : 1)) / 2); if (own >= 2 && (!best || i > best.i)) best = { x, M, i, own }; } if (!best) return null;
    const { x, M, i, own } = best, his = i < M.length && i < l.moves.length && i % 2 === x.side; return 'You opened with ' + x.say + ', ' + own + ' moves of it.' + (i >= M.length ? ' The whole plan.' : his ? ' Move ' + (own + 1) + ' of the plan: ' + x.why[own] : '');
  }
  // For Dad: what he learned last, and a question to ask him with the answer next to it.
  function dad(C_) { const x = C_ && C_.lessonId && by(C_.lessonId); return x ? { name: first(x), q: x.ask.q, a: x.ask.a[0], n: ALL.filter((y) => (C_.learn || {})[y.id]).length, of: N } : null; }
  function seen(C_) { const Q = (C_ && C_.need) || {}, L = ALL.filter((x) => Q[x.id] && Q[x.id].w >= .5).sort((a, b) => Q[b.id].w - Q[a.id].w).slice(0, 3); return { games: ((C_ && C_.log) || []).filter((r) => r.coach).length, L: L.map((x) => ({ name: first(x), t: Q[x.id].t, who: Q[x.id].who, no: Q[x.id].no, n: Q[x.id].n })) }; }
  return { get at() { return R; }, mixed, warm, plan, list, run, book, told, begin, next, known, by, dad, seen, asks };
};
if (typeof module !== 'undefined') module.exports = LEARN;
