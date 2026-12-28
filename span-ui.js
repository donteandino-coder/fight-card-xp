// Spanish: about ten minutes a day. Warm up on words that are about to slip, learn a few new sentences, then say them out loud.
// No hearts, no timer, nothing to lose. A miss just comes back around at the end.
const SpanishRoom = (() => {
  'use strict';
  const { el, btn, toast, head, sheet, close } = UI, L = SPANISH; let root = null, api = null, live = null, view = 'home', out = null;
  const GAP = [0, 1, 3, 7, 16, 35, 75, 150]; // days until a word comes back, by how well he knows it
  const dayNo = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 864e5);
  const save = () => api.save(D()); const D = () => api.load(), items = () => D().items || (D().items = {});
  const rnd = (n) => Math.floor(Math.random() * n), mix = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  /* ---------- comparing words ---------- */
  const NUM = { 0: 'cero', 1: 'uno', 2: 'dos', 3: 'tres', 4: 'cuatro', 5: 'cinco', 6: 'seis', 7: 'siete', 8: 'ocho', 9: 'nueve', 10: 'diez', 11: 'once', 12: 'doce', 20: 'veinte', 100: 'cien' };
  const SHORT = [[/\b(i)'m\b/g, '$1 am'], [/\bcan't\b|\bcannot\b/g, 'can not'], [/\bwon't\b/g, 'will not'], [/\blet's\b/g, 'let us'], [/n't\b/g, ' not'], [/\b(it|that|he|she|what|where|there)'s\b/g, '$1 is'], [/'re\b/g, ' are'], [/'ll\b/g, ' will'], [/'ve\b/g, ' have'], [/\bgonna\b/g, 'going to'], [/\bwanna\b/g, 'want to']];
  const flat = (t) => SHORT.reduce((s, [a, b]) => s.replace(a, b), String(t).toLowerCase().replace(/\u2019/g, "'")).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9' :$]/g, ' ').replace(/7:30/g, 'siete y media').replace(/\$?(\d+)(:00)?/g, (m, n) => NUM[n] || n).replace(/[:$']/g, '').replace(/\s+/g, ' ').trim();
  const words = (t) => flat(t).split(' ').filter(Boolean), clean = (t) => String(t).replace(/[¿?¡!.,;]/g, '').replace(/\s+/g, ' ').trim(), toks = (t) => clean(t).split(' ');
  function near(a, b) { if (a === b) return true; if (a.length < 4 || Math.abs(a.length - b.length) > 2) return false; const lim = a.length > 6 ? 2 : 1; let p = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; } return p[b.length] <= lim; }
  // which words of the target were heard, in order
  function match(target, heard) { const a = words(target), b = words(heard), T = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0)); for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) T[i][j] = near(a[i], b[j]) ? T[i + 1][j + 1] + 1 : Math.max(T[i + 1][j], T[i][j + 1]); const ok = a.map(() => false); let i = 0, j = 0; while (i < a.length && j < b.length) { if (near(a[i], b[j])) { ok[i] = true; i++; j++; } else if (T[i + 1][j] >= T[i][j + 1]) i++; else j++; } return { ok, part: a.length ? T[0][0] / a.length : 0 }; }
  const best = (target, alts) => alts.map((h) => match(target, h)).sort((x, y) => y.part - x.part)[0] || { ok: [], part: 0 };
  const same = (a, b) => flat(a) === flat(b), right = (x, t, to) => [to === 'es' ? x[0] : x[1]].concat(String(x[to === 'es' ? 2 : 3] || '').split('|')).filter(Boolean).some((r) => same(r, t));

  /* ---------- memory: a word can only move up one step a day, so "locked in" means he got it on three different days ---------- */
  const find = (id) => { const [l, k, i] = id.split('.'); if ((D().off || {})[id]) return null; return L[+l] && L[+l][k] ? L[+l][k][+i] : null; };
  function learn(id, ok) { const I = items(), it = I[id] || [0, 0, 0, 0]; it[2]++; if (!ok) { it[3]++; it[0] = Math.max(0, it[0] - 2); } else if (it[4] !== dayNo() || !it[0]) it[0] = Math.min(GAP.length - 1, it[0] + 1); it[4] = dayNo(); it[1] = dayNo() + GAP[it[0]]; I[id] = it; }
  const dueNow = () => Object.entries(items()).filter(([id, it]) => find(id) && it[1] <= dayNo()).sort((a, b) => a[1][1] - b[1][1] || a[1][0] - b[1][0]).map(([id]) => id);
  const known = () => Object.values(items()).filter((it) => it[0] >= 3).length;

  /* ---------- the road: he picks which stop comes next, and each lesson takes two days so it sticks ---------- */
  const UNITS = [...new Set(L.map((x) => x.u))], order = () => { const d = D(); if (!d.order || d.order.length !== L.length) d.order = L.map((_, i) => i); return d.order; };
  const pos = () => Math.floor((D().at || 0) / 2), half = () => (D().at || 0) % 2, lessonNow = () => { const i = order()[pos()]; return i === undefined ? -1 : i; }, finished = (i) => order().indexOf(i) < pos();
  function goFirst(u) { D().topic = u; const o = order(), p = pos() + half(), rest = o.slice(p), mine = rest.filter((i) => L[i].u === u); D().order = o.slice(0, p).concat(mine, rest.filter((i) => L[i].u !== u)); save(); }

  /* ---------- building today's session ---------- */
  const q = (t, id, r, more) => Object.assign({ t, id, r }, more || {});
  function hard(id) { const b = (items()[id] || [0])[0], s = id.includes('.s.'); if (!s) return b < 2 ? 'pick' : 'rev'; return b < 2 ? ['hear', 'gap', 'en'][rnd(3)] : b < 4 ? ['es', 'say', 'hear'][rnd(3)] : ['recall', 'es'][rnd(2)]; }
  const HALF = [{ w: [0, 1, 2], s: [0, 1, 2] }, { w: [3, 4, 5], s: [3, 4] }];
  function build(mode) {
    const li = lessonNow(), l = L[li], Q = [], due = dueNow(), sharp = mode === 'review' || !l || (due.length > 26 && !D().sharp), all = () => Object.keys(items()).filter(find); let warm = due.slice(0, sharp ? 18 : 10);
    if (mode && mode.belt) { const ids = L.flatMap((x, a) => (x.u === mode.belt ? x.s.map((_, k) => a + '.s.' + k) : [])).filter(find); for (const [n, id] of mix(ids).slice(0, 12).entries()) Q.push(q(['es', 'recall', 'hear', 'en'][n % 4], id, 4)); return { mode: 'belt', u: mode.belt, li: -1, day: api.today(), Q, i: 0, first: 0, asked: 0, miss: [], combo: 0 }; }
    if (sharp && warm.length < 14) warm = warm.concat(mix(all().filter((id) => !warm.includes(id))).slice(0, 14 - warm.length)); warm = mix(warm); for (const id of warm) Q.push(q(hard(id), id, 1));
    if (!sharp) {
      const h = HALF[half()], ids = (k, A) => A.map((n) => li + '.' + k + '.' + n).filter(find), W = mix(ids('w', h.w)), T = ids('s', h.s), P = mix(W.concat(half() ? ids('w', HALF[0].w).slice(0, 2) : all().filter((id) => id.includes('.w.')).slice(-2))), N = 2, add = (...a) => Q.push(q(...a, {}));
      for (const [n, id] of W.entries()) add(n < 2 ? 'pick' : 'rev', id, N); if (new Set(P.map((id) => find(id)[1])).size === P.length && P.length > 2) Q.push(q('pairs', '', N, { ids: P }));
      if (T[0]) add('en', T[0], N); if (T[1]) add('en', T[1], N); if (T[0]) add('gap', T[0], N); if (T[1]) add('hear', T[1], N); if (T[2]) { add('en', T[2], N); add('gap', T[2], N); } if (T[0]) add('es', T[0], N); if (T[1]) add('es', T[1], N);
      for (const id of T) add('say', id, 3); if (T[0]) add('recall', T[0], 3); Q.push(q('talk', '', 3, { li, b: half() }));
    } else { for (const id of mix(warm.filter((x) => x.includes('.s.'))).slice(0, 4)) Q.push(q('say', id, 3)); const seen = [...new Set(all().map((id) => +id.split('.')[0]))]; if (seen.length) Q.push(q('talk', '', 3, { li: seen[rnd(seen.length)], b: 1 })); }
    return { mode: sharp ? 'sharp' : 'new', li: sharp ? -1 : li, step: D().at || 0, day: api.today(), Q, i: 0, first: 0, asked: 0, miss: [], combo: 0 };
  }
  // Is that Spanish? Compares his words with the course's own Spanish and English words.
  const ES = new Set(L.flatMap((l) => l.w.map((x) => x[0]).concat(l.s.map((x) => x[0]), l.ask[0], l.ask[2], l.dad[0])).flatMap(words).concat('si no y yo tu el ella nosotros es son soy eres esta estoy muy mucho mucha poco porque para con sin pero hola gracias papa mama quiero me te se lo la los las un una de en que mi su al del voy vamos tengo tiene hay bien mal nada todo algo casa dia'.split(' '))), EN = new Set(L.flatMap((l) => l.w.map((x) => x[1]).concat(l.s.map((x) => x[1]), l.ask[1], l.dad[1])).flatMap(words).concat('i you he she it we they am is are was were do does did not know the a and to of in on my your his her that this what because like want have think dont yes'.split(' ')).filter((w) => !ES.has(w)));
  const spanish = (t) => { const w = words(t), en = w.filter((x) => EN.has(x)).length, es = w.filter((x) => ES.has(x) && !EN.has(x)).length; return en === 0 || es > en; };
  const count = () => api.count('span'), LIMIT = 2;
  function begin(mode) { TALK.stop(true); live = build(mode); if (!live.Q.length) { live = null; toast('Nothing to review yet'); return; } keep(); view = 'play'; draw(); scrollTo(0, 0); }
  const keep = () => { const d = D(); d.live = live; save(); };

  /* ---------- one question ---------- */
  const say = (t, slow) => TALK.speak(clean(t), 'es-MX', slow), lead = (t) => el('p', { class: 'sp-lead', text: t });
  const ear = (t) => el('div', { class: 'row-btns' }, btn('Hear it', () => say(t), 'small'), btn('Slow', () => say(t, true), 'small ghost'));
  const opts = (id, col) => { const x = find(id), [li, k] = id.split('.'), pool = [], used = new Set([flat(x[col])]); for (const d of mix(L.map((_, i) => i)).sort((a, b) => Math.abs(a - li) - Math.abs(b - li))) for (const y of mix(L[d][k])) { if (!used.has(flat(y[col]))) { used.add(flat(y[col])); pool.push(y[col]); } if (pool.length >= 3) return mix(pool.slice(0, 3).concat(x[col])); } return mix(pool.concat(x[col])); };
  function next(ok, c, note, how) {
    const Q = live.Q, c0 = Q[live.i]; if (!c0.again) { live.asked++; if (ok) live.first++; live.combo = ok ? (live.combo || 0) + 1 : 0; live.top = Math.max(live.top || 0, live.combo); } if (c0.id && !c0.again) learn(c0.id, ok); if (c0.ids && !c0.again) c0.ids.forEach((id) => { if (!items()[id]) learn(id, true); });
    if (!ok && (c0.n || 0) < 2) Q.push(Object.assign({}, c0, { again: true, n: (c0.n || 0) + 1, t: c0.t === 'recall' || c0.t === 'hear' ? 'es' : c0.t })); if (!ok && c0.id && !live.miss.includes(c0.id)) live.miss.push(c0.id);
    live.i++; keep(); const last = live.i >= Q.length; const run = live.combo || 0, hot = ok && !c0.again && run >= 5 && run % 5 === 0; if (hot) api.bell(1);
    out.replaceChildren(el('div', { class: 'sp-out ' + (ok ? 'ok' : 'no'), role: 'status' }, el('p', { class: 'big', text: hot ? run + ' in a row' : ok ? how || PRAISE[rnd(PRAISE.length)] : 'Not yet. It comes back around.' }), note ? el('p', { text: note }) : null, btn(last ? 'Finish' : 'Next', () => { TALK.stop(true); if (last) done(); else draw(); }, 'red')));
    for (const b of root.querySelectorAll('.sp-q button, .sp-q textarea')) b.disabled = true; for (const b of root.querySelectorAll('.sp-q .row-btns button')) if (/Hear|Slow/.test(b.textContent)) b.disabled = false; out.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); if (ok) api.punch(root);
  }
  const PRAISE = ['Eso es.', 'Muy bien.', '\u00a1Dale!', 'Bien hecho.', 'As\u00ed se dice.', 'Clean hit.', 'Perfecto.'];
  const pretty = (x) => x[0] + ' = ' + x[1];
  // Any answer can be spoken instead of tapped. If the phone hears it wrong, nothing is lost and the taps are still there.
  function voice(x, to, after) {
    if (!TALK.can) return null; const note = el('p', { class: 'note', role: 'status' }), idle = 'Say it instead', b = btn(idle, () => {
      if (b.classList.contains('live')) { TALK.stop(); return; } if (window.speechSynthesis) speechSynthesis.cancel(); note.textContent = ''; b.textContent = 'Listening'; b.classList.add('live');
      TALK.listen({ lang: to === 'es' ? 'es-MX' : 'en-US', quiet: 1600, max: 12000, alts: 3, text: () => {}, err: (m) => { note.textContent = m; }, end: (t, alts) => { if (!b.isConnected || b.disabled) return; b.classList.remove('live'); b.textContent = idle; if (!t) return; const all = [to === 'es' ? x[0] : x[1]].concat(String(x[to === 'es' ? 2 : 3] || '').split('|')).filter(Boolean).flatMap((s) => [s, ...(to === 'es' ? [] : s.split(', '))]); if (all.some((s) => best(s, alts).part >= .8)) after(true, 'I heard: ' + t); else note.textContent = 'I heard: ' + t + '. Say it again, or tap it.'; } });
    }, 'small ghost mic2'); return el('div', { class: 'stack' }, b, note);
  }
  function choose(list, good, after) { return el('div', { class: 'sp-list' }, list.map((t) => el('button', { type: 'button', class: 'btn ghost wide plain', text: t, onclick: (e) => { const ok = t === good; e.target.classList.add(ok ? 'ok' : 'bad'); if (!ok) for (const b of e.target.parentNode.children) if (b.textContent === good) b.classList.add('ok'); after(ok); } }))); }
  function bank(x, to, after) { // tap words in order
    const goal = toks(to === 'es' ? x[0] : x[1]), others = mix(L.flatMap((l) => l.s).filter((s) => s !== x).slice()).slice(0, 8).flatMap((s) => toks(to === 'es' ? s[0] : s[1])), low = new Set(goal.map(flat)), extra = []; for (const t of others) if (!low.has(flat(t)) && t.length > 1) { low.add(flat(t)); extra.push(t); if (extra.length >= Math.min(4, Math.max(2, 9 - goal.length))) break; }
    const N = /^(I|I'm|I'll|Spanish|Saturday|Dad|Let's)$/, face = (t) => (N.test(t) ? t : t.toLowerCase()), all = mix(goal.concat(extra)).map((t, i) => ({ t: face(t), i })), put = [], line = el('div', { class: 'sp-line', 'aria-label': 'Your sentence' }), tray = el('div', { class: 'sp-tray' }), go = btn('Check it', () => { const v = put.map((p) => p.t).join(' '); after(right(x, v, to), v); }, 'red', { disabled: true });
    const paint = () => { line.replaceChildren(...put.map((p) => el('button', { type: 'button', class: 'chip', text: p.t, 'aria-label': 'Take back ' + p.t, onclick: () => { put.splice(put.indexOf(p), 1); paint(); } }))); tray.replaceChildren(...all.map((p) => el('button', { type: 'button', class: 'chip' + (put.includes(p) ? ' gone' : ''), disabled: put.includes(p), text: p.t, onclick: () => { put.push(p); paint(); } }))); go.disabled = !put.length; }; paint(); return [line, tray, go, voice(x, to, (ok, m) => after(ok, m))];
  }
  function speakIt(x, hide, after) { // say it, judged word by word, and never a wall: two honest tries and he moves on
    const show = el('p', { class: 'sp-say' }), note = el('p', { class: 'note', role: 'status' }), paint = (ok) => { let k = -1; show.replaceChildren(...x[0].split(' ').map((w) => { if (words(w).length) k++; return el('span', { class: ok ? (ok[k] ? 'hit' : 'mis') : '', text: w + ' ' }); })); }; let tries = 0; if (hide) show.textContent = x[1]; else paint();
    const self = btn('I said it', () => after(true, 'Said out loud.'), 'ghost'), b = btn('Tap and say it', () => {
      if (b.classList.contains('live')) { TALK.stop(); return; } if (window.speechSynthesis) speechSynthesis.cancel(); note.textContent = ''; b.textContent = 'Listening'; b.classList.add('live');
      TALK.listen({ lang: 'es-MX', quiet: 1600, max: 12000, alts: 3, text: () => {}, err: (m, why) => { note.textContent = m; if (why !== 'no-speech') self.hidden = false; }, end: (t, alts) => {
        if (!b.isConnected) return; b.classList.remove('live'); b.textContent = 'Try again'; if (!t) { self.hidden = ++tries < 2 && self.hidden; return; } const all = [x[0]].concat(String(x[2] || '').split('|').filter(Boolean)), r = all.map((s) => best(s, alts)).sort((m, n) => n.part - m.part)[0]; tries++; if (r.part >= .7) { paint(best(x[0], alts).ok); after(true, 'I heard: ' + t); return; }
        if (hide) { note.textContent = 'I heard: ' + t + (tries > 1 ? '. Listen to it, then say it.' : '. Try it one more time.'); if (tries > 1) { hide = false; paint(); say(x[0]); } } else { paint(r.ok); note.textContent = r.part > .4 ? 'Close. Hit the red words again.' : 'I heard: ' + t + '. Listen, then try again.'; } if (tries >= 2) self.hidden = false;
      } });
    }, 'red mic'); self.hidden = TALK.can; if (!TALK.can) b.hidden = true; return [show, hide ? null : ear(x[0]), b, note, self];
  }
  function ask(c) {
    const x = c.id && find(c.id), t = c.t === 'hear' && !TALK.voice ? 'es' : c.t, tell = (ok, more) => next(ok, c, ok ? more || pretty(x) : pretty(x));
    if (t === 'pick') { say(x[0]); return [lead('What does it mean?'), el('p', { class: 'sp-say', text: x[0] }), ear(x[0]), choose(opts(c.id, 1), x[1], (ok) => tell(ok)), voice(x, 'en', () => tell(true))]; }
    if (t === 'rev') return [lead('How do you say it?'), el('p', { class: 'sp-say', text: x[1] }), choose(opts(c.id, 0), x[0], (ok) => { say(x[0]); tell(ok); }), voice(x, 'es', () => tell(true))];
    if (t === 'en') { say(x[0]); return [lead('What does it mean?'), el('p', { class: 'sp-say', text: x[0] }), ear(x[0]), bank(x, 'en', (ok) => tell(ok))]; }
    if (t === 'es') return [lead('Say it in Spanish'), el('p', { class: 'sp-say', text: x[1] }), bank(x, 'es', (ok) => { say(x[0]); tell(ok); })];
    if (t === 'hear') { say(x[0]); return [lead('Build what you hear'), ear(x[0]), bank(x, 'es', (ok) => tell(ok))]; }
    if (t === 'gap') { const T = x[0].split(' '), big = T.map((w, i) => [flat(w), i]).filter(([w]) => w.length > 3), [w, i] = big[rnd(big.length)] || [flat(T[0]), 0], near_ = mix(L.flatMap((l) => l.s).flatMap((s) => toks(s[0]))).filter((o) => flat(o) !== w && flat(o).length > 3 && !words(x[0]).includes(flat(o))), O = []; for (const o of near_.sort((a, b) => Math.abs(a.length - w.length) - Math.abs(b.length - w.length))) { if (!O.some((y) => flat(y) === flat(o))) O.push(o.toLowerCase()); if (O.length === 2) break; } const good = clean(T[i]).toLowerCase(); return [lead('Fill the gap'), el('p', { class: 'sp-say', text: T.map((v, k) => (k === i ? '____' : v)).join(' ') }), el('p', { class: 'note', text: x[1] }), choose(mix(O.concat(good)), good, (ok) => { say(x[0]); tell(ok); })]; }
    if (t === 'pairs') return pairs(c);
    if (t === 'say') { say(x[0]); return [lead('Say it out loud'), el('p', { class: 'note', text: x[1] }), speakIt(x, false, (ok, m) => next(ok, c, m))]; }
    if (t === 'recall') return [lead('How do you say this in Spanish?'), speakIt(x, true, (ok, m) => next(ok, c, x[0] + ' ' + m))];
    return talk(c);
  }
  function pairs(c) {
    const P = c.ids.map(find), left = mix(P.map((_, i) => i)), rightC = mix(P.map((_, i) => i)); let a = null, got = 0, bad = 0; const box = el('div', { class: 'sp-pairs' });
    const cell = (i, k) => el('button', { type: 'button', class: 'btn ghost plain', text: P[i][k], onclick: (e) => { const me = { i, k, b: e.target }; if (k === 0) say(P[i][0]); if (a && a.k === k) a.b.classList.remove('sel'); if (!a || a.k === k) { a = me; me.b.classList.add('sel'); return; } a.b.classList.remove('sel'); if (a.i === i) { for (const b of [a.b, me.b]) { b.classList.add('ok'); b.disabled = true; } if (++got === P.length) next(bad < 3, c, bad ? '' : 'All five, no misses.'); } else { bad++; const x = [a.b, me.b]; x.forEach((b) => b.classList.add('bad')); setTimeout(() => x.forEach((b) => b.classList.remove('bad')), 350); } a = null; } });
    left.forEach((i, r) => { box.append(cell(i, 0), cell(rightC[r], 1)); }); return [lead('Match them up'), box];
  }
  function talk(c) {
    const l = L[c.li], A = c.b ? l.ask : ['\u00bfQu\u00e9 le dices a tu pap\u00e1 hoy?', 'What will you say to Dad today?', l.dad[0]], note = el('p', { class: 'note', role: 'status' }), box = el('textarea', { id: 'sp-talk', maxlength: 200, placeholder: 'En espa\u00f1ol', 'aria-label': A[0] }), b = btn('Tap and answer', () => { if (b.classList.contains('live')) { TALK.stop(); return; } if (window.speechSynthesis) speechSynthesis.cancel(); b.textContent = 'Listening'; b.classList.add('live'); TALK.listen({ lang: 'es-MX', quiet: 2600, max: 25000, text: (t) => { box.value = t; }, err: (m) => { note.textContent = m; }, end: () => { if (b.isConnected) { b.classList.remove('live'); b.textContent = 'Say it again'; } } }); }, 'red mic'); say(A[0]); b.hidden = !TALK.can;
    const send = btn('That is my answer', () => { const v = box.value.trim(); if (words(v).length < 3) { note.textContent = 'Give me at least three words. Your own answer, there is no wrong one.'; return; } if (!spanish(v)) { note.textContent = 'That is English. Say it in Spanish, even if it comes out messy. Tap Show me one if you are stuck.'; return; } const d = D(); d.said = (d.said || []).concat({ at: Date.now(), q: A[0], a: v }).slice(-20); next(true, c, 'You said: ' + v + '  One way to say it: ' + A[2], 'That is real Spanish.'); }, '');
    return [lead('Real talk'), el('p', { class: 'sp-say', text: A[0] }), el('p', { class: 'note', text: A[1] }), ear(A[0]), b, box, note, el('div', { class: 'row-btns' }, send, btn('Show me one', () => { note.textContent = 'For example: ' + A[2] + ' Now say yours.'; say(A[2]); }, 'ghost'))];
  }

  /* ---------- finishing ---------- */
  function done() {
    const d = D(), n = count(), l = live.li >= 0 ? L[live.li] : null, belt = live.mode === 'belt' ? live.u : '', two = l && live.step % 2, pct = live.asked ? live.first / live.asked : 1, res = { l, pct, first: live.first, asked: live.asked, miss: live.miss.slice(0, 4), pay: [] };
    res.top = live.top || 0; if (l) d.at = Math.max(d.at || 0, live.step + 1); d.sharp = live.mode === 'sharp'; if (belt) { res.belt = belt; res.won = pct >= .8; d.tried = Object.assign({}, d.tried, { [belt]: api.today() }); } d.runs = (d.runs || 0) + 1; d.live = null; live = null; save();
    const name = l ? 'Spanish: ' + l.t + (two ? ', part 2' : ', part 1') : belt ? 'Spanish belt fight' : 'Spanish review'; if (belt) { if (res.won && !(d.belts || {})[belt]) { d.belts = Object.assign({}, d.belts, { [belt]: Date.now() }); save(); api.award({ kind: 'bonus', sub: 'spanbelt', name: 'Spanish belt: ' + belt, stat: 'mind', xp: 25, purse: 10 }); res.pay.push('+25 XP  +10 purse'); } }
    else if (!n) { const t = api.task('t-span'); api.award({ kind: 'task', taskId: 't-span', sub: 'span', name, stat: 'mind' }); res.pay.push('+' + (t ? t.xp : 20) + ' XP' + (t && t.purse ? '  +' + t.purse + ' purse' : '')); if (pct >= .9) { api.award({ kind: 'bonus', sub: 'spanclean', name: 'Clean Spanish round', stat: 'mind', xp: 5, purse: 0 }); res.pay.push('+5 XP for a clean round'); } }
    else if (n <= LIMIT) { api.award({ kind: 'bonus', sub: 'span', name: name + ' (extra)', stat: 'mind', xp: 5, purse: 0 }); res.pay.push('+5 XP for going again'); }
    end.res = res; view = 'end'; api.bell(3); draw(); scrollTo(0, 0);
  }
  function end() {
    const r = end.res; if (!r) return home(); const l = r.l;
    return [head(r.belt ? (r.won ? 'New belt' : 'Not yet') : 'Round over', r.belt || (l ? l.t : 'Review')), el('div', { class: 'panel stack nice' }, el('p', { class: 'big win', text: r.first + ' of ' + r.asked + ' on the first try' }), r.belt && !r.won ? el('p', { text: 'You need 8 out of 10. Try it again tomorrow.' }) : null, r.top >= 5 ? el('p', { text: 'Best run: ' + r.top + ' in a row.' }) : null, r.pay.map((p) => el('p', { text: p })), el('p', { class: 'note', text: known() ? known() + ' words and sentences are locked in.' : 'Get one right on three different days and it is locked in.' })),
      l ? el('div', { class: 'panel stack' }, el('span', { class: 'kicker', text: 'Use it today' }), el('p', { class: 'sp-say', text: l.dad[0] }), el('p', { class: 'note', text: l.dad[1] }), ear(l.dad[0]), r.told ? el('p', { class: 'note', text: 'Sent to Dad for the OK.' }) : btn('I said it to Dad', () => { r.told = true; if (!api.count('spandad')) api.award({ kind: 'bonus', sub: 'spandad', name: 'Said it to Dad: ' + l.dad[0], stat: 'mind', xp: 5, purse: 0, status: 'pending' }); draw(); }, 'ghost')) : null,
      r.miss.length ? el('div', { class: 'panel' }, el('div', { class: 'grp', text: 'These come back tomorrow' }), r.miss.map((id) => { const x = find(id); return el('div', { class: 'rec two' }, el('b', { text: x[0] }), el('span', { text: x[1] })); })) : null, el('div', { class: 'row-btns' }, btn('Back to the card', () => { view = 'home'; api.go('card'); }, 'red'), btn('More Spanish', () => { view = 'home'; draw(); }, 'ghost')), r.l && r.pct < .5 ? el('div', { class: 'panel stack' }, el('p', { text: 'That one was a lot. Want an easier spot? You keep everything you earned.' }), btn('Find me an easier spot', () => { place.s = null; view = 'place'; draw(); }, 'ghost')) : null];
  }

  /* ---------- where he starts ---------- */
  const STOPS = [[0, 3], [6, 9], [12, 15], [18, 21], [24, 27]];
  // He builds the sentences himself. Picking from four was too easy to get right by guessing.
  function settle(li, quiet) { const d = D(), top = d.topic, id = L.map((_, i) => i), mine = top ? id.filter((i) => L[i].u === top) : [], rest = id.filter((i) => !mine.includes(i)), pre = rest.filter((i) => i < li); d.order = pre.concat(mine, rest.filter((i) => i >= li)); d.at = pre.length * 2; d.placed = true; d.live = null; place.s = null; save(); if (!quiet) { api.bell(1); view = 'home'; toast(li ? 'Found your spot' : 'You start at the beginning'); draw(); } }
  function place() {
    if (!place.s) place.s = { k: 0, n: 0, miss: 0, q: mix([0, 1, 2, 3, 4]).slice(0, 3) }; const s = place.s, lv = STOPS[s.k], id = lv[s.n % 2] + '.s.' + s.q[s.n], x = find(id) || L[lv[0]].s[0], to = s.n ? 'es' : 'en';
    const step = (ok) => { if (!ok) s.miss++; s.n++; if (s.miss >= 2) { settle(lv[0]); return; } if (s.n >= 3) { if (s.k === STOPS.length - 1) { settle(lv[0]); return; } s.k++; s.n = 0; s.miss = 0; s.q = mix([0, 1, 2, 3, 4]).slice(0, 3); } draw(); };
    return [head('Where should you start?', 'Three at a time'), el('div', { class: 'panel stack' }, el('p', { class: 'note', text: 'No points here, and no wrong answers. If you do not know it, say so. That is how it finds your spot.' }), lead(to === 'es' ? 'Say it in Spanish' : 'What does it mean?'), el('p', { class: 'sp-say', text: to === 'es' ? x[1] : x[0] }), to === 'en' ? ear(x[0]) : null, bank(x, to, (ok) => step(ok)), btn('I do not know this one', () => step(false), 'ghost'))];
  }

  /* ---------- screens ---------- */
  function home() {
    const d = D(), li = lessonNow(), l = L[li], n = count(), due = dueNow().length, sharp = !l || (due > 26 && !d.sharp), on = d.live && d.live.day === api.today() && d.live.i < d.live.Q.length;
    if (!d.placed) return [head('Spanish', 'About 10 minutes a day'), el('div', { class: 'panel stack' }, el('p', { class: 'big', text: 'Talk to the app in Spanish' }), el('p', { text: 'Listen, build sentences, and say them out loud. It remembers what you miss and brings it back right before you forget it.' }), btn('Find my starting spot', () => { place.s = null; view = 'place'; draw(); }, 'red'), btn('Start at lesson 1', () => { d.placed = true; d.at = d.at || 0; save(); draw(); }, 'ghost'))];
    const units = UNITS.slice().sort((a, b) => order().findIndex((i) => L[i].u === a) - order().findIndex((i) => L[i].u === b));
    return [head('Spanish', known() + ' locked in'), el('div', { class: 'panel stack nextup' }, el('span', { class: 'kicker', text: n ? 'Done for today' : sharp ? 'Sharpen up' : l.u + (half() ? ', part 2' : '') }), el('p', { class: 'big', text: sharp ? 'Keep what you have' : l.t }), el('p', { class: 'note', text: n ? 'Come back tomorrow, or go again for 5 XP.' : sharp ? 'No new words today. Bring back ' + Math.min(18, due) + ' before they slip.' : (due ? Math.min(10, due) + ' to warm up on, then n' : 'N') + 'ew words, new sentences, and you talk.' }),
      on ? btn('Pick up where you left off', () => { live = d.live; view = 'play'; draw(); }, 'red') : btn(n ? 'Go again' : 'Start', () => begin(''), n ? 'ghost' : 'red'), Object.keys(items()).length > 5 && !on ? btn('Just review', () => begin('review'), 'ghost') : null),
      !TALK.can ? el('p', { class: 'note', text: 'This phone or browser cannot hear you here. Open the app in Safari to talk to it. Everything else works.' }) : null,
      el('section', null, head('The road', 'You pick what is next'), el('div', { class: 'panel' }, units.map((u) => { const ix = L.map((x, i) => (x.u === u ? i : -1)).filter((i) => i >= 0), k = ix.filter(finished).length, belt = (d.belts || {})[u], now = l && l.u === u; return el('div', { class: 'claim' }, el('div', null, el('div', { class: 'nm', text: u }), el('div', { class: 'note', text: ix.map((i) => L[i].t).join(', ') })), belt ? el('span', { class: 'tag ok', text: 'Belt' }) : k === ix.length ? btn('Fight for the belt', () => begin({ belt: u }), 'small red', { disabled: (d.tried || {})[u] === api.today(), 'aria-label': 'Fight for the belt: ' + u }) : now ? el('span', { class: 'tag wait', text: 'Now, ' + k + ' of 3' }) : btn('Go here next', () => { goFirst(u); api.bell(1); toast(u + ' is next'); draw(); }, 'small ghost', { 'aria-label': 'Go here next: ' + u })); }))),
      el('div', { class: 'row-btns' }, btn('Go back a lesson', () => { if (d.at > 0) { d.at = Math.max(0, d.at - 1); d.live = null; save(); draw(); } }, 'small ghost', { disabled: !d.at }), btn('This is too easy', () => { place.s = null; view = 'place'; draw(); }, 'small ghost'))];
  }
  function play() {
    if (!live) return home(); const c = live.Q[live.i]; if (!c) { view = 'home'; return home(); } const N = ['', 'Warm-up', 'New words', 'Say it', 'Belt fight'], tot = live.Q.length; out = el('div', null);
    return [el('div', { class: 'bar' }, el('button', { type: 'button', class: 'link', text: 'Stop for now', onclick: () => { TALK.stop(true); live = null; view = 'home'; draw(); } }), el('span', { class: 'kicker', text: c.again ? 'One more try' : (c.r < 4 ? 'Round ' + c.r + ': ' : '') + N[c.r] })), el('div', { class: 'sp-track', role: 'progressbar', 'aria-label': 'Lesson', 'aria-valuemin': 0, 'aria-valuemax': tot, 'aria-valuenow': live.i }, el('i', { style: 'width:' + Math.round(live.i / tot * 100) + '%' })),
      el('div', { class: 'sp-top' }, el('div', { class: 'sp-face', 'aria-hidden': 'true', svg: api.face() })), el('div', { class: 'panel stack sp-q' }, ask(c)), out, c.id ? el('button', { type: 'button', class: 'link center_', text: 'Something is off with this one', onclick: () => { api.award({ kind: 'dispute', sub: 'span', name: 'He says a Spanish question is off', key: c.id, note: pretty(find(c.id)), stat: 'mind', xp: 0, purse: 0, status: 'pending' }); toast('Sent to Dad'); } }) : null];
  }
  function draw() { if (!root) return; const f = { home, place, play, end }[view] || home; root.replaceChildren(...f().flat(Infinity).filter(Boolean)); }
  // for Dad: what is sticking and what is not
  function report() { const I = Object.entries(items()), rough = I.filter(([id, it]) => find(id) && it[3] > 0).sort((a, b) => b[1][3] / b[1][2] - a[1][3] / a[1][2] || b[1][3] - a[1][3]).slice(0, 6).map(([id]) => find(id)); return { at: pos(), of: L.length, belts: Object.keys(D().belts || {}).length, runs: D().runs || 0, known: known(), seen: I.length, rough, said: (D().said || []).slice(-3).reverse() }; }
  return { mount(r, a) { root = r; api = a; draw(); }, spanish, ease(topic) { const d = D(), I = Object.values(d.items || {}), bad = I.reduce((n, x) => n + x[3], 0); if (topic) d.topic = topic; if ((d.runs || 0) > 2 || !(d.at > 0) || I.length < 4 || bad < I.length * .7) { if (topic) save(); return false; } settle(0, true); return true; }, drop(id) { D().off = Object.assign({}, D().off, { [id]: true }); save(); }, goFirst, UNITS, refresh() { if (view === 'home' || view === 'end') draw(); }, leave() { TALK.stop(true); if (window.speechSynthesis) speechSynthesis.cancel(); }, report, match, best, flat, right, build, get live() { return live; }, L };
})();
