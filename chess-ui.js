// Chess gym: board, sparring partners, gym rating, coach's notes and the daily puzzle.
const ChessGym = (() => {
  'use strict';
  const { el, btn, toast, head } = UI, C = CHESS;

  const PARTNERS = [
    { id: 'shadow', name: 'Shadow', r: 250, note: 'Swings at air. Good warm-up.' },
    { id: 'paul', name: 'Pawn Shop Paul', r: 400, style: 'pawns', note: 'Pushes every pawn he can find.' },
    { id: 'queenie', name: 'Queenie', r: 550, style: 'queen', note: 'Brings her queen out early. Chase it.' },
    { id: 'pete', name: 'Swap Meet Pete', r: 700, style: 'trades', note: 'Trades everything. Make sure you win the trade.' },
    { id: 'hank', name: 'Horseshoe Hank', r: 850, style: 'knights', note: 'His knights jump everywhere. Watch for forks.' },
    { id: 'sam', name: 'Southpaw Sam', r: 1000, style: 'checks', note: 'Goes after your king every chance he gets.' },
    { id: 'wall', name: 'The Wall', r: 1150, style: 'wall', note: 'Castles early and waits for you to slip.' },
    { id: 'eagle', name: 'Eagle Eye', r: 1300, note: 'Leave a piece loose and it is gone.' },
    { id: 'prof', name: 'The Professor', r: 1500, note: 'Plans three moves ahead.' },
    { id: 'champ', name: 'The Champ', r: 1750, note: 'Bring your best. He already did.' },
  ];
  // Powers he can give the partners he makes up. All of them stay inside the rules of chess.
  const POWERS = [
    { id: 'back', name: 'Comeback', what: 'Once a game, when you take a big piece, he takes his move back and tries again.' },
    { id: 'lock', name: 'Locked in', what: 'When he is losing, he plays his next five moves a lot better.' },
    { id: 'fast', name: 'Fast start', what: 'His first eight moves are a lot better than the rest.' },
  ];
  const DAYMS = 864e5, GAPS = [1, 3, 7, 21];
  const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
  let LRN = null;
  let root, api, S, view = 'home', G = null, busy = false, worker = null, waiting = new Map(), wid = 0, B = null, epoch = 0;

  /* ---------- the thinking worker ---------- */
  let plain = false; // true when this phone will not run a worker; then the page does the thinking itself
  const load = (src) => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); });
  async function here(msg, tick) { if (typeof BRAIN === 'undefined') { await load('chess-bot.js'); await load('chess-brain.js'); } await new Promise((ok) => setTimeout(ok, 40)); return BRAIN(msg, tick); }
  function ask(msg, tick) {
    if (plain) return here(msg, tick);
    return new Promise((ok, no) => {
      if (!worker) {
        try { worker = new Worker('chess-worker.js'); } catch (e) { plain = true; here(msg, tick).then(ok, no); return; }
        worker.onmessage = (e) => { const w = waiting.get(e.data.id); if (!w) return; if (e.data.tick !== undefined) { if (w.tick) w.tick(e.data.tick); return; } waiting.delete(e.data.id); if (e.data.error) w.no(new Error(e.data.error)); else w.ok(e.data); };
        worker.onerror = () => { plain = true; const all = [...waiting.values()]; waiting.clear(); worker = null; for (const w of all) here(w.msg, w.tick).then(w.ok, w.no); };
      }
      const id = ++wid; waiting.set(id, { ok, no, tick, msg }); worker.postMessage(Object.assign({ id }, msg));
    });
  }

  /* ---------- the board ---------- */
  // o: { flip, mine (0, 1 or null when he may not move), onmove }
  function Board(o) {
    const sq = new Array(128).fill(null), box = el('div', { class: 'board', role: 'grid', 'aria-label': 'Chess board' });
    let g = null, sel = -1, legal = [], drag = null, marks = {}, was = new Array(128).fill(0);
    for (let i = 0; i < 64; i++) { const r = o.flip ? i >> 3 : 7 - (i >> 3), f = o.flip ? 7 - (i & 7) : i & 7, s = r * 16 + f; const b = el('button', { type: 'button', class: 'sq ' + ((r + f) & 1 ? 'l' : 'd'), 'data-s': s, onclick: () => tap(s) }); if ((i & 7) === 0) b.append(el('i', { class: 'rk', text: r + 1 })); if (i >= 56) b.append(el('i', { class: 'fl', text: 'abcdefgh'[f] })); sq[s] = b; box.append(b); }
    const can = (s) => o.mine !== null && g && g.side === o.mine && g.bd[s] && (g.bd[s] >> 3) === o.mine;
    function choose(s) { sel = s; legal = s < 0 ? [] : g.legal().filter((m) => C.from(m) === s); paint(); }
    function tap(s) {
      if (drag && drag.moved) return; if (!g || o.mine === null || g.side !== o.mine) return;
      if (sel >= 0) { const L = legal.filter((m) => C.to(m) === s); if (L.length) { go(L, false); return; } }
      choose(can(s) && s !== sel ? s : -1);
    }
    function go(L, quick) { sel = -1; legal = []; if (L.length > 1) promote(L, quick); else o.onmove(L[0], quick); }
    function promote(L) {
      const side = o.mine; UI.sheet('Your pawn made it. Pick a piece.', el('div', { class: 'promo' }, L.map((m) => el('button', { type: 'button', class: 'pick', 'aria-label': C.NAMES[C.promo(m)], svg: PIECES.svg('  nbrq'[C.promo(m)], side), onclick: () => { UI.close(); o.onmove(m); } }))));
      paint();
    }
    // drag a piece with a finger
    box.addEventListener('pointerdown', (e) => { const b = e.target.closest('.sq'); if (!b || e.button) return; const s = +b.dataset.s; if (!can(s)) return; drag = { s, x: e.clientX, y: e.clientY, moved: false, id: e.pointerId }; });
    addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved) { if (Math.hypot(dx, dy) < 9) return; drag.moved = true; choose(drag.s); drag.pc = sq[drag.s].querySelector('.pc'); if (drag.pc) drag.pc.classList.add('held'); }
      if (drag.pc) drag.pc.style.transform = `translate(${dx}px,${dy - 18}px) scale(1.25)`;
    });
    const drop = (e) => {
      if (!drag || e.pointerId !== drag.id) return; const d = drag; setTimeout(() => { if (drag === d) drag = null; }, 0); if (!d.moved) return;
      if (d.pc) { d.pc.classList.remove('held'); d.pc.style.transform = ''; }
      const t = e.type === 'pointerup' && document.elementFromPoint(e.clientX, e.clientY - 9), b = t && t.closest && t.closest('.sq'); const L = b && box.contains(b) ? legal.filter((m) => C.to(m) === +b.dataset.s) : [];
      if (L.length) go(L, true); else choose(-1);
    };
    addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
    function paint() {
      const L = new Map(legal.map((m) => [C.to(m), m])), chk = g && g.inCheck() ? g.kg[g.side] : -1;
      for (let s = 0; s < 120; s++) {
        if (s & 0x88) { s += 7; continue; } const b = sq[s], p = g ? g.bd[s] : 0;
        if (was[s] !== p) { const x = b.querySelector('.pc'); if (x) x.remove(); if (p) b.insertAdjacentHTML('afterbegin', PIECES.svg(' pnbrqk'[p & 7], p >> 3)); was[s] = p; }
        b.classList.toggle('sel', s === sel); b.classList.toggle('dot', L.has(s) && !p && C.flag(L.get(s) || 0) !== 2); b.classList.toggle('cap', L.has(s) && (!!p || C.flag(L.get(s)) === 2));
        b.classList.toggle('last', !!marks.last && marks.last.includes(s)); b.classList.toggle('chk', s === chk); b.classList.toggle('hint', !!marks.hint && marks.hint.includes(s)); b.classList.toggle('bad', !!marks.bad && marks.bad.includes(s)); b.classList.toggle('good', !!marks.good && marks.good.includes(s));
        b.setAttribute('aria-label', C.sqName(s) + (p ? ', ' + (p > 8 ? 'black ' : 'white ') + C.NAMES[p & 7] : ''));
      }
    }
    // slide the piece that just moved
    function slide(m, back) { const a = sq[back ? C.to(m) : C.from(m)], b = sq[back ? C.from(m) : C.to(m)], p = b.querySelector('.pc'); if (!p || matchMedia('(prefers-reduced-motion:reduce)').matches) return; const x = a.offsetLeft - b.offsetLeft, y = a.offsetTop - b.offsetTop; p.animate([{ transform: `translate(${x}px,${y}px)` }, { transform: 'none' }], { duration: 190, easing: 'cubic-bezier(.2,.7,.2,1)' }); }
    return { box, show(game, mk, m, quick) { g = game; marks = mk || {}; sel = -1; legal = []; paint(); if (m && !quick) slide(m); }, mark(mk) { marks = Object.assign({}, marks, mk); paint(); }, set mine(v) { o.mine = v; paint(); }, slide };
  }
  // A small still picture of a position, with the move he made and the better one.
  function still(fen, flip, bad, good) { const b = Board({ flip, mine: null }); const mk = {}; if (bad) mk.bad = [C.sqFrom(bad), C.sqFrom(bad.slice(2))]; if (good) mk.good = [C.sqFrom(good), C.sqFrom(good.slice(2))]; b.show(new C.Game(fen), mk); b.box.classList.add('still'); b.box.setAttribute('inert', ''); return b.box; }

  /* ---------- saved state ---------- */
  const fresh = () => ({ rating: 0, peak: 0, paid: 0, games: 0, wins: 0, log: [], beat: {}, puz: [], day: null, live: null, white: true });
  const save = () => api.save(S);
  const all = () => PARTNERS.concat(api.partners ? api.partners() : []).sort((a, b) => a.r - b.r), partner = (id) => all().find((p) => p.id === id);
  const dayNo = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / DAYMS);

  /* ---------- screens ---------- */
  function draw() { if (!root) return; epoch++; const f = api.dad() ? duel : { home, first, play, over, tape, puzzle, drill, safe, duel, lessons: () => learn().list(), run: () => learn().run() }[S.rating ? view : 'first']; root.replaceChildren(...[f()].flat(Infinity).filter(Boolean)); }
  const show = (v) => { view = v; draw(); scrollTo(0, 0); };

  const learn = () => LRN || (LRN = LEARN({ C, el, btn, head, Board, still, ask, wait, show, save, resume, did: (k) => (k === 'puzzle' ? !!today().done : !!safeDay().done || !safeDay().L.length), epoch: () => epoch, day: dayNo, S: () => S, get api() { return Object.assign({ warm(name) { if (api.count('puzzle') || api.count('safe') || api.count('mix')) return; api.award({ kind: 'chess', sub: 'mix', name, stat: 'mind', xp: 5, purse: 0 }); toast('+5 XP'); } }, api); }, fight(x) { start(null, Math.max(200, Math.min(1900, S.rating)), x); } }));

  function first() {
    const pick = (r) => () => { S.rating = S.peak = S.paid = r; save(); show('home'); };
    return [head('Chess gym', 'One question first'), el('div', { class: 'panel stack' }, el('p', { class: 'big', text: 'How much chess do you play?' }), btn('I am new to it', pick(350)), btn('I know how the pieces move', pick(600)), btn('I play a lot', pick(900)), el('p', { class: 'note', text: 'This sets your first sparring partner. After that your games decide.' }))];
  }

  function home() {
    const d = today(), rec = S.log.slice().reverse().slice(0, 8);
    return [head('Chess gym', 'Spar, study, get sharper'),
      el('div', { class: 'tiles' }, tile(S.rating, 'Gym rating'), tile(S.peak, 'Your best'), tile(S.wins + '/' + S.games, 'Won')),
      learn().plan(),
      el('div', { class: 'panel stack' }, el('p', { class: 'big', text: 'Play Dad' }), el('p', { class: 'note', text: (S.duo && S.duo.n ? 'You ' + S.duo.me + ', Dad ' + S.duo.dad + (S.duo.draw ? ', draws ' + S.duo.draw : '') + '. ' : '') + 'It counts as your chess for the day.' }), duelLine(), el('div', { class: 'row-btns' }, api.linked() ? btn(duelOn() ? (duelMine() ? 'Your move' : 'See the board') : 'Challenge Dad, phone to phone', () => { if (!duelOn()) duelNew(); show('duel'); }, duelOn() && duelMine() ? 'red' : '') : null, btn(api.linked() ? 'On this phone' : 'Play Dad', () => startDad(), api.linked() ? 'ghost' : ''))),
      el('div', { class: 'panel stack' }, el('p', { class: 'big', text: 'Puzzle of the day' }), d.done ? el('p', { class: 'note', text: d.done === 'yes' ? 'Solved. A new one tomorrow.' : 'That one comes back another day. A new one tomorrow.' }) : [el('p', { class: 'note', text: d.own ? 'This one is from your own game. Find the move you missed.' : 'One right move. Pays 5 XP.' }), btn('Try it', () => show('puzzle'))]),
      safeCard(),
      el('div', null, el('div', { class: 'grp', text: 'Sparring ladder' }), el('div', { class: 'panel' }, all().map((p) => el('div', { class: 'partner' }, el('span', { class: 'cost', text: p.r }), el('div', null, el('div', { class: 'nm', text: p.name + (p.mine ? ' (yours)' : '') }), el('div', { class: 'note', text: p.note }), p.power ? el('div', { class: 'pts', text: 'Power: ' + (POWERS.find((x) => x.id === p.power) || {}).name }) : null, p.mine ? el('button', { type: 'button', class: 'link', text: p.power ? 'Change the power' : 'Give him a power', 'aria-label': 'Power for ' + p.name, onclick: () => power(p) }) : null), S.beat[p.id] ? el('button', { type: 'button', class: 'btn small ok', onclick: () => start(p.id), 'aria-label': 'Beaten. Spar with ' + p.name + ' again', text: 'Beaten' }) : btn('Spar', () => start(p.id), 'small', { 'aria-label': 'Spar with ' + p.name })))), el('p', { class: 'note', style: 'margin-top:8px', text: 'These numbers are for this gym. They are not an official chess rating.' })),
      rec.length ? el('div', null, el('div', { class: 'grp', text: 'Last fights' }), el('div', { class: 'panel' }, rec.map((r) => el('div', { class: 'rec' }, el('time', { text: api.day(r.at) }), el('span', null, (r.res === 1 ? 'Beat ' : r.res ? 'Draw with ' : 'Lost to ') + r.name, el('span', { class: 'st', text: r.d ? '  ' + (r.d > 0 ? '+' : '') + r.d : '' })), el('button', { type: 'button', class: 'link', text: 'Watch the tape', onclick: () => { G = { rec: r }; show('tape'); } }))))) : null];
  }
  const tile = (b, t) => el('div', { class: 'tile' }, el('b', { text: b }), el('span', { text: t }));

  function power(p) { UI.sheet('What is ' + p.name + '\u2019s power?', [el('p', { class: 'note', text: 'You made him, so you decide.' })].concat(POWERS.concat({ id: '', name: 'No power', what: 'Just him and the board.' }).map((x) => el('button', { type: 'button', class: 'btn wide plain ' + ((p.power || '') === x.id ? 'ok' : 'ghost'), onclick: () => { api.partner(p.id, { power: x.id }); UI.close(); api.bell(1); toast(x.id ? p.name + ' has ' + x.name : 'No power'); draw(); } }, el('b', { text: x.name }), el('span', { class: 'note', style: 'display:block', text: x.what })))), el('div', { class: 'row-btns' }, btn('Close', UI.close, 'ghost'))); }

  /* ---------- a game ---------- */
  function startDad() { const go = () => { const d = S.duo || (S.duo = { me: 0, dad: 0, draw: 0, n: 0 }); S.live = { id: 'dad', duo: true, name: 'Dad', r: 0, style: '', start: C.START, moves: [], side: d.n % 2, hints: 0, backs: 0 }; save(); resume(); }; if (S.live && S.live.moves.length) UI.ask('Leave the other fight?', 'You have a game going with ' + S.live.name + '. Starting a new one ends it, and it will not count.', 'Start the new one', go); else go(); }
  function start(id, r, x) { // x: an opening he wants to use
    const go = () => { const p = id ? partner(id) : null; S.live = { id: id || '', name: p ? p.name : 'Even match', r: p ? p.r : r, style: p ? p.style || '' : '', power: p ? p.power || '' : '', start: C.START, moves: [], side: x ? x.side : S.white ? 0 : 1, hints: 0, backs: 0 }; if (x) S.live.want = x.id; else S.white = !S.white; save(); resume(); };
    if (S.live && S.live.moves.length) UI.ask('Leave the other fight?', 'You have a game going with ' + S.live.name + '. Starting a new one ends it, and it will not count.', 'Start the new one', go); else go();
  }
  function resume() { const l = S.live; G = { l, g: new C.Game(l.start), rated: l.rated !== false }; for (const m of l.moves) G.g.play(m); show('play'); }

  function play() {
    const { l, g } = G; B = Board({ flip: l.side === 1, mine: l.side, onmove: mine });
    G.status = el('p', { class: 'status', role: 'status' }); G.top = el('div', { class: 'who' }); G.bot = el('div', { class: 'who' });
    G.hintBtn = btn('Hint', hint, 'ghost'); G.backBtn = btn('Take back', takeBack, 'ghost'); G.backBtn.hidden = !l.drill && !l.duo; // a real game is touch it, move it
    if (l.duo) G.hintBtn.hidden = true; const kids = [el('div', { class: 'bar' }, el('button', { type: 'button', class: 'link', text: 'Chess gym', onclick: () => show('home') }), el('span', { class: 'note', text: l.drill ? 'Practice, does not change your rating' : l.backs ? 'Rating is off, you took a move back' : l.hints ? 'You used a hint, so a win will not raise your rating' : '' })), G.top, B.box, G.bot, G.status, el('div', { class: 'row-btns three' }, G.hintBtn, G.backBtn, btn('Give up', () => UI.ask('Throw in the towel?', l.duo ? (g.side === l.side ? api.name() : 'Dad') + ' gives up this one.' : 'This counts as a loss.', 'Give up', () => finish({ winner: (l.duo ? g.side : l.side) ^ 1, why: 'giving up' })), 'ghost'))];
    const last = g.moves[g.moves.length - 1]; setTimeout(() => { if (view !== 'play') return; B.show(g, last ? { last: [C.from(last), C.to(last)] } : {}); bars(); turn(); }, 0);
    return kids;
  }
  function bars() {
    const { l, g } = G, n = [0, 0]; const cap = [[], []]; for (const m of g.moves) { const c = C.capt(m); if (c) cap[c >> 3].push(c & 7); }
    for (let s = 0; s < 120; s++) { if (s & 0x88) { s += 7; continue; } const p = g.bd[s]; if (p && (p & 7) !== 6) n[p >> 3] += [0, 1, 3, 3, 5, 9][p & 7]; }
    const row = (side, name, r) => { const lost = cap[side ^ 1].sort((a, b) => a - b), up = n[side] - n[side ^ 1]; return [el('b', { text: name }), r ? el('span', { class: 'note', text: r }) : null, el('span', { class: 'taken', svg: lost.map((k) => PIECES.svg(' pnbrqk'[k], side ^ 1)).join('') }), up > 0 ? el('span', { class: 'up', text: '+' + up }) : null].filter(Boolean); };
    G.top.replaceChildren(...row(l.side ^ 1, l.name, l.r)); G.bot.replaceChildren(...row(l.side, api.name(), S.rating));
  }
  const say = (t) => { if (G.status) G.status.textContent = t; };
  async function turn() {
    const { l, g } = G, r = g.result(); if (r) { finish(r); return; }
    G.backBtn.disabled = busy || g.moves.length < (l.side ? 3 : 2) || (!l.drill && !l.duo && l.backs >= 1); if (l.duo) { G.backBtn.disabled = !g.moves.length; B.mine = g.side; say((g.inCheck() ? 'Check! ' : '') + (g.side === l.side ? api.name() + ', your move.' : 'Dad, your move.')); return; } G.hintBtn.disabled = busy || g.side !== l.side || dry(l);
    if (g.side === l.side) { say(g.inCheck() ? 'Check! Protect your king.' : 'Your move.'); return; }
    busy = true; G.hintBtn.disabled = G.backBtn.disabled = true; say(G.told || l.name + ' is thinking.'); G.told = ''; const e = epoch, t = Date.now(); let a;
    const plan = l.drill || l.start !== C.START ? '' : learn().book(l); if (plan) { await wait(700); busy = false; if (e !== epoch || view !== 'play' || G.g !== g) return; put(plan); return; }
    const boost = trick(); if (boost < 0) return; try { a = await ask({ do: 'move', start: l.start, moves: l.moves, rating: Math.min(2000, (l.r || S.rating) + boost), style: l.style }); } catch (x) { busy = false; say('The partner lost his place. Tap Chess gym, then Back to the board.'); return; }
    await new Promise((ok) => setTimeout(ok, Math.max(0, 650 - (Date.now() - t)))); busy = false; if (e !== epoch || view !== 'play' || G.g !== g) return;
    put(a.move);
  }
  // What the partner's power does right now: extra strength for this move, or his one move back.
  function trick() {
    const { l, g } = G, mine_ = g.moves.length, own = Math.floor((mine_ + (l.side ? 1 : 0)) / 2) + (l.side ? 0 : 0); if (!l.power || l.drill) return 0; const V = [0, 1, 3, 3, 5, 9, 0]; let up = 0; for (let s = 0; s < 120; s++) { if (s & 0x88) { s += 7; continue; } const p = g.bd[s]; if (p) up += (p >> 3 === l.side ? 1 : -1) * V[p & 7]; }
    if (l.power === 'fast') return own < 8 ? 350 : 0;
    if (l.power === 'lock') { if (!l.used && up >= 3) { l.used = own + 5; save(); say(l.name + ' is locked in. Next five moves, watch out.'); } return l.used && own < l.used ? 400 : 0; }
    if (l.power === 'back' && !l.used && mine_ >= 4) { const a = C.capt(g.moves[mine_ - 1]), b = C.capt(g.moves[mine_ - 2]); if (a && V[a & 7] >= 3 && !(b && V[b & 7] >= V[a & 7])) { l.used = 1; for (let i = 0; i < 2; i++) { g.back(); l.moves.pop(); } l.again = true; busy = false; save(); B.show(g, {}); bars(); G.told = l.name + ' used Comeback and took that move back.'; toast(l.name + ' used Comeback'); turn(); return -1; } }
    return l.again ? (l.again = false, 400) : 0;
  }
  function put(u, quick) { const { l, g } = G, m = g.play(u); if (!m) return; l.moves.push(C.uci(m)); if (!l.drill) save(); B.show(g, { last: [C.from(m), C.to(m)] }, m, quick); bars(); G.hintAt = null; turn(); }
  // Three hints a game. A hint teaches one move. Playing the whole game off hints teaches nothing.
  const HINTS = 3, dry = (l) => !l.drill && (l.hints || 0) >= HINTS && !G.hintAt;
  function mine(m, quick) { if (busy) return; put(C.uci(m), quick); }
  async function hint() {
    const { l, g } = G; if (busy || g.side !== l.side || dry(l)) return;
    if (!G.hintAt) { busy = true; G.hintBtn.disabled = true; say('Looking at the board.'); const e = epoch; let a; try { a = await ask({ do: 'hint', start: l.start, moves: l.moves }); } catch (x) { busy = false; G.hintBtn.disabled = false; say('No hint right now. Try again.'); return; } busy = false; if (e !== epoch || G.g !== g) return; G.hintBtn.disabled = false; l.hints = (l.hints || 0) + 1; if (!l.drill) save(); G.hintAt = a; B.mark({ hint: [C.sqFrom(a.move)] }); const left = HINTS - l.hints; say('Look at this piece. What can it do? Tap Hint again to see the move.' + (l.drill ? '' : left > 0 ? ' ' + left + (left === 1 ? ' hint' : ' hints') + ' left this game.' : ' That was your last hint.')); }
    else { B.mark({ hint: [C.sqFrom(G.hintAt.move), C.sqFrom(G.hintAt.move.slice(2))] }); say(G.hintAt.text || 'That is the move I like here.'); }
  }
  function takeBack() {
    const { l, g } = G; if (busy) return; const go = () => { for (let i = 0; i < (l.duo ? 1 : 2) && l.moves.length; i++) { g.back(); l.moves.pop(); } l.backs++; if (!l.drill) save(); show('play'); };
    if (l.drill) go(); else if (l.duo) UI.ask('Take that move back?', 'Only if you both say yes.', 'We both say yes', go); else UI.ask('Take that move back?', 'You get one a game. You still earn XP, but this game will not change your rating.', 'Take it back', go);
  }

  // Did he really play it? Giving up only counts after 20 moves each. A quick loss does not count, a quick win does.
  const whole = (l, r, res) => (r.why === 'giving up' ? l.moves.length >= 40 : l.moves.length >= 20 || (res === 1 && /mate/i.test(r.why)));
  const PER = 3; // only the first three games and reviews a day pay
  function finish(r) {
    const { l } = G; if (G.done) return; G.done = true; const res = r.winner === null ? 0.5 : r.winner === l.side ? 1 : 0; G.res = res; G.why = r.why;
    if (l.drill) { G.drillOver = true; show('over'); return; }
    if (l.duo) { dadDone(l, res, r); return; }
    let d = 0; const before = S.rating, easy = l.id && S.beat[l.id] && l.r < before - 250, full = whole(l, r, res) && !easy;
    if (!l.backs && l.moves.length > 5) { const E = 1 / (1 + Math.pow(10, (l.r - S.rating) / 400)); d = Math.round((S.games < 20 ? 32 : 24) * (res - E)); if (l.hints && d > 0) d = 0; S.rating = Math.max(150, S.rating + d); d = S.rating - before; }
    S.games++; if (res === 1) S.wins++; const pays = []; const first = l.id && res === 1 && !S.beat[l.id] && !l.backs && !l.hints; if (first) S.beat[l.id] = 1;
    if (!api.count('chessday') && full) { const t = api.task('t-chess'); api.award({ kind: 'task', taskId: 't-chess', sub: 'chessday', name: (res === 1 ? 'Chess: beat ' : res ? 'Chess: draw with ' : 'Chess: went the distance with ') + l.name, stat: 'mind' }); pays.push('Chess is done for today. +' + (t ? t.xp : 20) + ' XP' + (t && t.purse ? ' and +' + t.purse + ' purse' : '')); }
    else if (!api.count('chessday')) pays.push(easy ? 'You are past ' + l.name + ' now. Fight somebody closer to your number and it counts for today.' : r.why === 'giving up' ? 'You gave that one up early, so it does not count for today. Play one to the end, win or lose.' : 'That one was too short to count for today. Play one all the way.');
    else if (full && api.count('game') < PER) { const xp = l.hints ? 2 : 5; api.award({ kind: 'chess', sub: 'game', name: (res === 1 ? 'Chess: beat ' : res ? 'Chess: draw with ' : 'Chess: went the distance with ') + l.name, stat: 'mind', xp, purse: 0 }); pays.push('+' + xp + ' XP for finishing'); }
    let ups = 0; while (S.rating >= S.paid + 25) { S.paid += 25; ups++; } if (ups) { api.award({ kind: 'chess', sub: 'peak', name: 'New best chess rating: ' + S.rating, stat: 'mind', xp: 30 * ups, purse: 15 * ups }); pays.push('+' + 30 * ups + ' XP and +' + 15 * ups + ' purse for a new best'); }
    S.peak = Math.max(S.peak, S.rating);
    const rec = { at: Date.now(), id: l.id, name: l.name, r: l.r, res, why: r.why, d, side: l.side, start: l.start, moves: l.moves.join(' ') }; S.log.push(rec); if (S.log.length > 60) S.log.shift();
    S.live = null; save(); Object.assign(G, { rec, pays, d, first, plan: learn().told(l) }); results(G);
  }
  function dadDone(l, res, r) { // no rating here, just the score between the two of them
    const d = S.duo || (S.duo = { me: 0, dad: 0, draw: 0, n: 0 }), full = whole(l, r, /mate/i.test(r.why) ? 1 : res), pays = [], ok = { status: 'pending', note: 'Played on one phone, ' + Math.ceil(l.moves.length / 2) + ' moves. Did you two play this one?' }; d.n++; d[res === 1 ? 'me' : res ? 'draw' : 'dad']++;
    if (!full) pays.push('That one was too short to count for today. Play one all the way.'); else { if (!api.count('chessday')) { const t = api.task('t-chess'); api.award(Object.assign({ kind: 'task', taskId: 't-chess', sub: 'chessday', name: res === 1 ? 'Chess: beat Dad' : res ? 'Chess: draw with Dad' : 'Chess: went the distance with Dad', stat: 'mind' }, ok)); pays.push('+' + (t ? t.xp : 20) + ' XP' + (t && t.purse ? ' and +' + t.purse + ' purse' : '') + ' when Dad OKs it'); } if (!api.count('duo')) { api.award(Object.assign({ kind: 'bonus', sub: 'duo', name: 'Played Dad', stat: 'mind', xp: 10, purse: 0 }, ok)); pays.push('+10 XP for playing Dad when he OKs it'); } api.dadPlayed(); }
    const rec = { at: Date.now(), id: 'dad', name: 'Dad', r: S.rating, res, why: r.why, d: 0, side: l.side, start: l.start, moves: l.moves.join(' ') }; S.log.push(rec); if (S.log.length > 60) S.log.shift(); S.live = null; save(); Object.assign(G, { rec, pays, d: 0, first: false }); results(G);
  }
  // Show how it went, unless he already moved on to something else.
  function results(me) { setTimeout(() => { if (G === me && (view === 'play' || view === 'home')) show('over'); study(); }, 900); }
  function over() {
    if (!G || !G.l) { view = 'home'; return home(); }
    if (G.l.duo) return [head(G.res === 1 ? 'You beat Dad' : G.res ? 'Draw' : 'Dad got this one', 'By ' + G.why), el('div', { class: 'panel stack' }, el('p', { class: 'big', text: 'You ' + S.duo.me + ', Dad ' + S.duo.dad + (S.duo.draw ? ', draws ' + S.duo.draw : '') }), G.pays.map((p) => el('p', { text: p })), word(G.rec), btn('Rematch', startDad, 'red'), btn('Watch the tape', () => show('tape'), 'ghost'), btn('Chess gym', () => show('home'), 'ghost')), still(G.g.fen(), G.l.side === 1)];
    const t = G.res === 1 ? 'You won' : G.res ? 'Draw' : 'He got you this time';
    if (G.drillOver) return [head('Practice over'), el('div', { class: 'panel stack' }, el('p', { class: 'big', text: t + '.' }), el('p', { text: 'By ' + G.why + '.' }), btn('Back to the coach', () => { G = { rec: G.l.from }; show('tape'); }), btn('Chess gym', () => show('home'), 'ghost'))];
    return [head(t, 'By ' + G.why), el('div', { class: 'panel stack' }, G.first ? el('p', { class: 'big win', text: 'First time beating ' + G.l.name + '.' }) : null, el('p', { class: 'big', text: 'Gym rating ' + S.rating + (G.d ? ' (' + (G.d > 0 ? '+' : '') + G.d + ')' : '') }), G.l.backs ? el('p', { class: 'note', text: 'You took a move back, so the rating stayed put.' }) : G.l.hints && G.res === 1 ? el('p', { class: 'note', text: 'You used a hint, so the rating stayed put. Win one without it and it goes up.' }) : null, G.pays.map((p) => el('p', { text: p })), G.plan ? el('p', { class: 'note', text: G.plan }) : null, word(G.rec), btn('Watch the tape', () => show('tape'), 'red'), el('p', { class: 'note', text: 'The coach finds the one or two moves that mattered most.' }), btn('Chess gym', () => show('home'), 'ghost')), still(G.g.fen(), G.l.side === 1)];
  }

  /* ---------- the coach ---------- */
  // Studies every finished fight by itself, newest first, on its own worker so the board never waits for it.
  let studying = false, sw = null; const hard = new Set(); // a fight it could not read is skipped until the app is opened again
  const mark = (r, a) => { // keep the notes and point the lessons at what really happened
    if (!r.tape) { r.tape = { nice: a.nice, slips: a.slips, key: a.key.map((k) => ({ no: k.no, fen: k.fen, played: k.played, best: k.best, text: k.text, pt: k.playedText, bt: k.bestText, puzzle: !!k.puzzle })) }; for (const k of r.tape.key) if (k.puzzle && !S.puz.some((p) => p.fen === k.fen)) { S.puz.push({ fen: k.fen, best: k.best, text: k.text, due: dayNo() + 1, box: 0 }); if (S.puz.length > 40) S.puz.shift(); } }
    if (!r.coach && a.rows) { r.coach = COACH.brief(COACH.study(r, a.rows)); for (const o of S.log.slice(0, -12)) if (o.coach && o.coach.length) o.coach = []; S.need = COACH.fold(S.log, S.fixed); } save();
  };
  const waiting_ = () => S.log.slice(-12).filter((r) => !r.coach && !hard.has(r.at) && (r.moves || '').split(' ').length >= 12);
  function study() {
    if (studying || !api || api.dad() || !S.rating || document.hidden || typeof Worker === 'undefined') return; const L = waiting_(), r = L[L.length - 1]; if (!r) return; studying = true; const at = r.at; let done = false;
    const end = (ok) => { if (done) return; done = true; studying = false; try { sw.terminate(); } catch (e) { /* gone */ } sw = null; clearTimeout(t); if (!ok && !document.hidden) hard.add(at); if (ok || L.length > 1) setTimeout(study, view === 'play' ? 8000 : 600); }, t = setTimeout(() => end(false), 120000);
    try { sw = new Worker('chess-worker.js'); } catch (e) { end(false); return; }
    sw.onerror = () => end(false); sw.onmessage = (e) => { const d = e.data; if (d.tick !== undefined) return; const now = S.log.find((x) => x.at === at); if (!d.review || !now || !d.review.rows) { end(false); return; } try { mark(now, d.review); } catch (x) { end(false); return; } if (view === 'home' || (view === 'over' && G && G.rec && G.rec.at === at)) { if (view === 'over') G.rec = now; draw(); } end(true); };
    sw.postMessage({ id: 1, do: 'review', start: r.start, moves: r.moves.split(' '), side: r.side });
  }
  addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(study, 1500); });
  // One line after a fight: what the coach saw and what he does about it.
  function word(r) {
    if (!r || api.dad()) return null; const now = S.log.find((x) => x.at === r.at) || r; if (!now.coach) return typeof Worker === 'undefined' || (now.moves || '').split(' ').length < 12 ? null : el('p', { class: 'note', text: 'The coach is looking at it now.' });
    const x = learn().asks().find((y) => now.coach.some((c) => c.id === y.id)), o = x && S.need[x.id]; return el('div', { class: 'stack coach' }, el('p', { class: 'kicker', text: 'Coach' }), el('p', { text: o ? o.t : now.tape && now.tape.nice ? now.tape.nice.text : 'Clean fight. Nothing big to fix.' }), o ? btn('Work on it: ' + x.name.toLowerCase(), () => learn().begin(x), 'ghost') : null);
  }
  function tape() {
    const r = G.rec, back = el('div', { class: 'bar' }, el('button', { type: 'button', class: 'link', text: 'Chess gym', onclick: () => show('home') }));
    if (!r.tape) {
      const fill = el('div', { class: 'fill' }), e0 = epoch; let e = e0;
      setTimeout(async () => { e = epoch; try { const a = await ask({ do: 'review', start: r.start, moves: r.moves ? r.moves.split(' ') : [], side: r.side }, (t) => { fill.style.width = Math.round(t * 100) + '%'; }); const now = S.log.find((x) => x.at === r.at) || r; mark(now, a.review); r.tape = now.tape; if (epoch === e && view === 'tape') draw(); } catch (x) { if (epoch === e && view === 'tape') root.append(el('p', { text: 'The tape would not play. Go back and try again.' })); } }, 0);
      return [back, head('Watching the tape', 'Against ' + r.name), el('div', { class: 'xpbar' }, el('div', { class: 'track' }, fill)), el('p', { class: 'note', text: 'The coach is going back over your moves.' })];
    }
    const t = r.tape;
    return [back, head("Coach's notes", (r.res === 1 ? 'Win' : r.res ? 'Draw' : 'Loss') + ' against ' + r.name),
      t.nice ? el('div', { class: 'panel nice' }, el('b', { text: 'Best punch' }), el('p', { text: t.nice.text })) : null,
      t.key.length ? t.key.map((k) => el('div', { class: 'panel stack' }, el('p', { class: 'big', text: 'Move ' + k.no }), still(k.fen, r.side === 1, k.played, k.best), el('p', { class: 'legend' }, el('i', { class: 'bad' }), ' You: ' + k.pt), el('p', { class: 'legend' }, el('i', { class: 'good' }), ' Better: ' + k.bt), el('p', { text: k.text }), btn('Try it from here', () => { G = { rec: r, k, tries: 0 }; show('drill'); }, 'ghost'), /That is a fork/.test(k.text) ? btn('Practice forks', () => learn().begin(learn().by('fork')), 'ghost') : /for free|worth more|worth less/.test(k.text) ? btn('Practice counting trades', () => learn().begin(learn().by('count')), 'ghost') : null)) : el('div', { class: 'panel' }, el('p', { class: 'big', text: r.moves.split(' ').length < 12 ? 'Too short to study.' : 'Clean fight.' }), el('p', { class: 'note', text: 'No move cost you much.' })),
      r.read ? el('p', { class: 'note', text: 'You already went over this one.' }) : t.key.length && !r.tried ? [el('p', { class: 'note', text: 'Try one of these from the board and it pays 5 XP.' }), btn('Not now', () => show('home'), 'ghost')] : btn('Got it', () => { r.read = true; if (api.count('tape') < PER && r.moves.split(' ').length > 5) { api.award({ kind: 'chess', sub: 'tape', name: 'Studied the tape against ' + r.name, stat: 'mind', xp: 5, purse: 0 }); toast('+5 XP for studying'); } save(); show('home'); }, 'red')];
  }

  // Find the better move, then play on.
  function lesson(fen, best, side, done, more) {
    const g = new C.Game(fen), st = el('p', { class: 'status', role: 'status', text: 'Find the best move for ' + (side ? 'Black' : 'White') + '.' }); let tries = 0, over_ = false;
    const b = Board({ flip: side === 1, mine: side, onmove: async (m, quick) => {
      if (over_ || busy) return; const u = C.uci(m); g.play(m); b.mine = null; b.show(g, { last: [C.from(m), C.to(m)] }, m, quick); busy = true; let good = u === best, e = epoch;
      if (!good) { st.textContent = 'Checking that one.'; try { good = (await ask({ do: 'judge', start: fen, moves: [], move: u })).good; } catch (x) { good = false; } } busy = false; if (e !== epoch) return;
      if (good) { over_ = true; b.mark({ good: [C.from(m), C.to(m)] }); st.textContent = tries ? 'That is it. You worked it out.' : 'That is it. First try.'; done(true, tries, u, g); return; }
      tries++; await new Promise((ok) => setTimeout(ok, 700)); if (e !== epoch) return; g.back(); b.show(g, tries >= 2 ? { hint: [C.sqFrom(best)] } : {}, 0);
      if (tries >= 3) { over_ = true; const x = g.play(best); b.show(g, { good: [C.from(x), C.to(x)] }, x); st.textContent = 'This was the move. Look at why it works.'; done(false, tries, best, g); return; }
      b.mine = side; st.textContent = tries === 1 ? 'Not that one. Check three things first: checks, captures, threats.' : 'Close. It is this piece.';
    } });
    setTimeout(() => b.show(g, {}), 0); return [b.box, st, more || null];
  }
  function drill() {
    const { rec, k } = G, after = el('div', { class: 'row-btns' }), side = rec.side;
    return [el('div', { class: 'bar' }, el('button', { type: 'button', class: 'link', text: "Coach's notes", onclick: () => { G = { rec }; show('tape'); } })), head('Try it again', 'Move ' + k.no),
      lesson(k.fen, k.best, side, (ok, n, u, g) => { rec.tried = true; const own = S.log.find((x) => x.at === rec.at); if (own) own.tried = true; save(); after.replaceChildren(btn('Keep playing from here', () => { const l = { id: '', name: rec.name, r: rec.r, style: (partner(rec.id) || {}).style || '', start: k.fen, moves: [u], side, hints: 0, backs: 0, drill: true, from: rec }; const h = new C.Game(k.fen); h.play(u); G = { l, g: h }; show('play'); }, 'red'), btn('Back to the notes', () => { G = { rec }; show('tape'); }, 'ghost')); }, after)];
  }

  /* ---------- puzzle of the day ---------- */
  function today() {
    const n = dayNo(); if (S.day && S.day.n === n) return S.day;
    const own = S.puz.filter((p) => p.due <= n).sort((a, b) => a.due - b.due)[0];
    let d; if (own) d = { n, own: true, fen: own.fen, best: own.best, text: own.text }; else { const lv = S.rating < 500 ? 0 : S.rating < 800 ? 1 : 2, L = PUZZLES.filter((p) => p.l <= lv), used = S.used || []; const pool = L.filter((p) => !used.includes(p.f)), p = (pool.length ? pool : L).slice(-1000)[(n * 7919) % (pool.length || L.length)]; d = { n, fen: p.f, best: p.m, text: p.t }; S.used = used.concat(p.f).slice(-200); }
    S.day = d; save(); return d;
  }
  function puzzle() {
    const d = today(), side = d.fen.split(' ')[1] === 'b' ? 1 : 0, after = el('div', { class: 'stack' });
    return [el('div', { class: 'bar' }, el('button', { type: 'button', class: 'link', text: 'Chess gym', onclick: () => show('home') })), head('Puzzle of the day', d.own ? 'From your own game' : 'One right move'),
      lesson(d.fen, d.best, side, (ok) => {
        d.done = ok ? 'yes' : 'no'; const p = d.own && S.puz.find((x) => x.fen === d.fen); if (p) { if (ok) { p.box++; if (p.box >= GAPS.length) S.puz = S.puz.filter((x) => x !== p); else p.due = d.n + GAPS[p.box]; } else { p.box = 0; p.due = d.n + 1; } } else if (!ok) S.puz.push({ fen: d.fen, best: d.best, text: d.text, due: d.n + 2, box: 0 });
        if (ok) { api.award({ kind: 'chess', sub: 'puzzle', name: 'Solved the chess puzzle', stat: 'mind', xp: 5, purse: 0 }); toast('+5 XP'); } save(); after.replaceChildren(d.text ? el('p', { text: d.text }) : '', btn('Chess gym', () => show('home'), 'ghost'));
      }, after)];
  }

  /* ---------- a game with Dad, phone to phone ---------- */
  // Each one moves when he can. The board waits, even for days. Only the fighter's phone keeps score and pays.
  const D_ = () => api.duel() || {}, duelOn = () => !!D_().id && !D_().why, meSide = () => (api.dad() ? D_().side ^ 1 : D_().side), them = () => (api.dad() ? api.name() : 'Dad');
  const duelGame = () => { const g = new C.Game(); for (const u of (D_().moves || '').split(' ')) if (u && !g.play(u)) break; return g; }, duelMine = () => duelOn() && duelGame().side === meSide();
  const duelNew = () => { const last = D_(); api.setDuel({ id: 'd' + Date.now().toString(36), moves: '', side: last.id ? last.side ^ 1 : 0, at: Date.now(), why: '', win: '', paid: false }); };
  const duelLine = () => (api.linked() && duelOn() ? el('p', { class: 'note', text: duelMine() ? them() + ' is waiting on you.' : 'Waiting on ' + them() + '. The board stays right where it is.' }) : null);
  function duel() {
    const top = api.dad() ? null : el('div', { class: 'bar' }, el('button', { type: 'button', class: 'link', text: 'Chess gym', onclick: () => show('home') })), d = D_(), started = !!d.id, over_ = !!d.why;
    if (!started) return [top, head(api.dad() ? 'Play him' : 'Play Dad', 'Phone to phone'), el('div', { class: 'panel stack' }, el('p', { class: 'big', text: 'No game going.' }), el('p', { text: 'Each of you moves when you can. The board waits.' }), btn('Start a game', () => { duelNew(); draw(); }, 'red'))];
    const g = duelGame(), me = meSide(), mine_ = !over_ && g.side === me, ms = g.moves, last = ms[ms.length - 1], b = Board({ flip: me === 1, mine: mine_ ? me : null, onmove: (m, quick) => { if (duelGame().moves.length !== ms.length) { draw(); return; } const x = g.play(C.uci(m)); if (!x) return; b.mine = null; b.show(g, { last: [C.from(x), C.to(x)] }, x, quick); const r = g.result(); api.setDuel(Object.assign({ moves: g.moves.map(C.uci).join(' '), at: Date.now() }, r ? { why: r.why, win: r.winner === null ? 'draw' : r.winner ? 'b' : 'w' } : {})); api.bell(r ? 3 : 1); setTimeout(() => { if (view === 'duel' || api.dad()) draw(); }, 260); } });
    const won = over_ && (d.win === 'draw' ? null : (d.win === 'b' ? 1 : 0) === me), n = [0, 0]; for (let s = 0; s < 120; s++) { if (s & 0x88) { s += 7; continue; } const p = g.bd[s]; if (p && (p & 7) !== 6) n[p >> 3] += [0, 1, 3, 3, 5, 9][p & 7]; } const up = n[me] - n[me ^ 1];
    setTimeout(() => b.show(g, last ? { last: [C.from(last), C.to(last)] } : {}, last, !mine_ && !over_), 0);
    return [top, head(over_ ? (won === null ? 'Draw' : won ? 'You won' : them() + ' got this one') : mine_ ? 'Your move' : 'Waiting on ' + them(), over_ ? 'By ' + d.why : 'Move ' + g.full), b.box, el('p', { class: 'status', role: 'status', text: over_ ? 'Good game.' : (g.inCheck() ? 'Check! ' : '') + (mine_ ? 'You are ' + (me ? 'Black' : 'White') + '.' : 'Nothing to do until ' + them() + ' moves.') + (up ? ' You are ' + (up > 0 ? 'up ' : 'down ') + Math.abs(up) + '.' : '') }).cloneNode(true),
      el('div', { class: 'row-btns' }, over_ ? btn('Rematch', () => { duelNew(); draw(); }, 'red') : btn('Give up', () => UI.ask('Throw in the towel?', 'This one goes to ' + them() + '.', 'Give up', () => { api.setDuel({ why: 'giving up', win: me ? 'w' : 'b', at: Date.now() }); draw(); }), 'ghost'))];
  }
  function duelPay() { // on the fighter's phone, once
    const x = D_(); if (!x.why || x.paid || !x.id || !S.rating) return; api.setDuel({ paid: true }); const res = x.win === 'draw' ? 0.5 : (x.win === 'b' ? 1 : 0) === x.side ? 1 : 0, M = (x.moves || '').split(' ').filter(Boolean), d = S.duo || (S.duo = { me: 0, dad: 0, draw: 0, n: 0 }), full = whole({ moves: M }, { why: x.why }, 1); d.n++; d[res === 1 ? 'me' : res ? 'draw' : 'dad']++;
    if (full) { if (!api.count('chessday')) api.award({ kind: 'task', taskId: 't-chess', sub: 'chessday', name: res === 1 ? 'Chess: beat Dad' : res ? 'Chess: draw with Dad' : 'Chess: went the distance with Dad', stat: 'mind' }); if (!api.count('duo')) api.award({ kind: 'bonus', sub: 'duo', name: 'Played Dad', stat: 'mind', xp: 10, purse: 0 }); api.dadPlayed(); toast(res === 1 ? 'You beat Dad' : 'Good game with Dad'); }
    S.log.push({ at: Date.now(), id: 'dad', name: 'Dad', r: S.rating, res, why: x.why, d: 0, side: x.side, start: C.START, moves: M.join(' ') }); if (S.log.length > 60) S.log.shift(); save(); if (view === 'home') draw();
  }

  /* ---------- is it safe? ---------- */
  // Five quick looks a day, taken from his own fights first. This is the habit that wins games at his level.
  function safeDay() { const n = dayNo(), st = S.safe || (S.safe = {}); if (st.n !== n) { st.L = SAFE.day(n, S, S.rating); st.n = n; st.at = 0; st.right = 0; st.done = false; save(); } return st; }
  function safeCard() {
    const st = safeDay(); if (!st.L.length) return null; return el('div', { class: 'panel stack' }, el('p', { class: 'big', text: 'Is it safe?' }), st.done ? el('p', { class: 'note', text: st.right + ' of ' + st.L.length + ' today. Five new ones tomorrow.' + (st.run > 1 ? ' ' + st.run + ' days in a row.' : '') }) : [el('p', { class: 'note', text: 'Five quick looks. Can they take your piece? Some are from your own fights. Pays 5 XP.' }), btn(st.at ? 'Keep going, ' + (st.at + 1) + ' of ' + st.L.length : 'Look', () => show('safe'))]);
  }
  function safe() {
    const st = safeDay(), top = el('div', { class: 'bar' }, el('button', { type: 'button', class: 'link', text: 'Chess gym', onclick: () => show('home') }), el('span', { class: 'kicker', text: Math.min(st.L.length, st.at + 1) + ' of ' + st.L.length }));
    if (st.at >= st.L.length) { const all = st.right === st.L.length; return [top, head('Is it safe?', st.right + ' of ' + st.L.length), el('div', { class: 'panel stack' + (all ? ' nice' : '') }, el('p', { class: 'big' + (all ? ' win' : ''), text: all ? 'Five for five.' : st.right >= 3 ? 'Good eyes.' : 'That is how you get better at it.' }), el('p', { text: 'Ask it before every move today: is it safe?' }), st.at > st.right ? el('p', { class: 'note', text: 'The ones you missed come back tomorrow.' }) : null, btn('Chess gym', () => show('home'), 'red'))]; }
    const x = st.L[st.at], j = SAFE.judge(x.f, x.s); if (!j) { st.at++; save(); return safe(); } const g = new C.Game(x.f), me = g.side ^ 1, sq = C.sqFrom(x.s), b = Board({ flip: me === 1, mine: null }), pc = C.NAMES[g.bd[sq] & 7], q = el('p', { class: 'big', text: 'Their turn. Is your ' + pc + ' on ' + x.s + ' safe?' }), out = el('div', { class: 'stack', role: 'status' }), row = el('div', { class: 'row-btns' });
    const answer = (say_) => async () => {
      row.replaceChildren(); const ok = say_ === j.safe, e = epoch, k = SAFE.key(x); st.at++; if (ok) st.right++; st.used = (st.used || []).filter((y) => y !== k).concat(k).slice(-150); st.miss = (st.miss || []).filter((y) => SAFE.key(y) !== k); if (!ok) st.miss = st.miss.concat(Object.assign({}, x, { due: st.n + 1 })).slice(-12);
      if (st.at >= st.L.length) { st.done = true; st.run = st.last === st.n - 1 ? (st.run || 0) + 1 : 1; st.last = st.n; if (!api.count('safe')) { api.award({ kind: 'chess', sub: 'safe', name: 'Is it safe? ' + st.right + ' of ' + st.L.length, stat: 'mind', xp: 5, purse: 0 }); toast('+5 XP'); } } save();
      api.bell(ok ? 1 : 0); b.mark({ hint: null, [j.safe ? 'good' : 'bad']: [sq] }); out.replaceChildren(el('p', { class: 'big' + (ok ? ' win' : ''), text: ok ? 'Right. ' + (j.safe ? 'It is safe.' : 'Not safe.') : j.safe ? 'It was safe.' : 'Not safe.' }), el('p', { text: j.text }), x.name ? el('p', { class: 'note', text: 'That was you, move ' + x.no + ' against ' + x.name + '.' }) : '', btn(st.at >= st.L.length ? 'See how you did' : 'Next', () => show('safe'), 'red'));
      for (const u of j.line.slice(0, 2)) { await new Promise((k_) => setTimeout(k_, 850)); if (e !== epoch) return; const m = g.play(u); if (!m) return; b.show(g, { last: [C.from(m), C.to(m)] }, m); }
    };
    row.replaceChildren(btn('Safe', answer(true)), btn('Not safe', answer(false))); setTimeout(() => b.show(g, { hint: [sq] }), 0); return [top, head('Is it safe?', 'Look at every piece they have'), b.box, q, row, out];
  }

  const LONG = new Set(['play', 'puzzle', 'drill', 'safe', 'tape', 'run']);
  return { study, get waits() { return waiting_().length; }, coachSaw: (c) => learn().seen(c), get learn() { return learn(); }, dadLesson: (c) => learn().dad(c), POWERS, duelPay, get duelTurn() { return !!api && duelMine(); }, openDuel() { view = 'duel'; }, duelMoved() { if (view === 'duel' || (api.dad() && root)) draw(); else if (view === 'home') draw(); }, get deep() { return LONG.has(view); }, reload() { const v = api.load(); if (!v) return; const live = G && G.l && S.live === G.l; S = Object.assign(fresh(), v); if (live && view === 'play') { S.live = G.l; return; } if (!LONG.has(view)) draw(); }, mount(r, a) { root = r; api = a; S = Object.assign(fresh(), a.load() || {}); view = 'home'; draw(); setTimeout(study, 4000); }, refresh: draw, get state() { return S; }, PARTNERS };
})();
