// "Is it safe?" One question, asked five times a day: can they win this piece?
// Every answer is worked out on the board by playing the captures out, never guessed.
const SAFE = (() => {
  'use strict';
  const C = typeof CHESS !== 'undefined' ? CHESS : require('./chess-core.js'), V = [0, 1, 3, 3, 5, 9, 90], N = C.NAMES;
  // The most the side to move can win by taking on one square, and how it goes.
  function win(g, sq) {
    const L = g.legal().filter((m) => C.to(m) === sq && C.capt(m)); if (!L.length) return { v: 0, go: [], all: [] };
    const val = (m) => V[g.bd[C.from(m)] & 7]; L.sort((a, b) => val(a) - val(b) || V[C.promo(b)] - V[C.promo(a)]); const m = L[0], got = V[C.capt(m) & 7] + (C.promo(m) ? V[C.promo(m)] - 1 : 0);
    g.make(m); const r = win(g, sq); g.undo(m); const v = got - r.v, all = [m].concat(r.go); return v > 0 ? { v, go: all, all } : { v: 0, go: [], all: [m].concat(r.all.slice(0, 1)) };
  }
  // It is their turn. Is his piece on this square safe? null means it is too close to ask about.
  function judge(fen, at) {
    const g = new C.Game(fen), sq = C.sqFrom(at), p = g.bd[sq]; if (!p || p >> 3 === g.side || (p & 7) < 2 || (p & 7) > 5) return null; const me = N[p & 7], r = win(g, sq); if (r.v > 0 && r.v < 2) return null; const line = r.all.map(C.uci);
    if (!r.all.length) return { safe: true, kind: 'clear', line, text: 'Nothing of theirs can get to it. Safe.' };
    const who = N[g.bd[C.from(r.all[0])] & 7]; let back = '', x = 0; if (r.all[1]) { g.make(r.all[0]); back = N[g.bd[C.from(r.all[1])] & 7]; x = C.capt(r.all[1]) & 7; g.undo(r.all[0]); }
    if (C.promo(r.all[0]) || (r.all[1] && C.promo(r.all[1])) || (!r.v && V[x] < V[p & 7])) return null;
    if (r.v >= 2) return back ? { safe: false, kind: 'trade', line, text: 'Their ' + who + ' takes your ' + me + '. Your ' + back + ' takes back, but ' + a(me) + ' for ' + a(N[x]) + ' is a bad trade.' } : { safe: false, kind: 'free', line, text: 'Their ' + who + ' takes your ' + me + ' for free. Nobody was guarding it.' };
    const even = V[x] === V[p & 7]; return { safe: true, kind: even ? 'even' : 'guard', line, text: even ? 'Their ' + who + ' can take it, but your ' + back + ' takes back. Even trade.' : 'If their ' + who + ' takes it, your ' + back + ' takes the ' + N[x] + '. You come out ahead.' };
  }
  const a = (w) => 'a ' + w;
  // Goes through one of his own games and pulls out the moments worth asking about.
  function mine(r) {
    const g = new C.Game(r.start), out = []; let last = ''; for (const u of (r.moves || '').split(' ')) { if (!u) break; const mv = g.side === r.side, no = g.full, m = g.play(u); if (!m) break; if (!mv || g.inCheck() || !g.legal().length) continue; const L = [C.to(m)]; for (let s = 0; s < 120; s++) { if (s & 0x88) { s += 7; continue; } if (s !== C.to(m)) L.push(s); } const f = g.fen(); let pick = null; for (const s of L) { const p = g.bd[s]; if (!p || p >> 3 !== r.side || (p & 7) < 2 || (p & 7) > 5) continue; const j = judge(f, C.sqName(s)); if (s === C.to(m) && j && !j.safe && V[C.capt(m) & 7] >= win(g, s).v) continue; if (j && j.kind !== 'clear' && (!pick || (!j.safe && pick.safe))) { pick = { f, s: C.sqName(s), safe: j.safe, no, name: r.name }; if (!j.safe) break; } } if (pick) { const w = pick.s + pick.safe; if (w !== last) out.push(pick); last = w; } else last = ''; } return out;
  }
  const key = (x) => { let h = 2166136261; for (const c of x.f.split(' ').slice(0, 2).join(' ') + x.s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0).toString(36); };
  // Five for today: ones he missed, then his own games, then the built-in set. About half safe, half not, in no order he can guess.
  function day(n, S, rating) {
    const st = S.safe || {}, used = new Set(st.used || []), L = [], has = () => L.map(key), add = (x) => { if (x && L.length < 5 && !has().includes(key(x))) L.push(x); }, bad = () => L.filter((x) => !x.safe).length;
    for (const x of (st.miss || []).filter((x) => x.due <= n).slice(0, 2)) add(x); const own = []; for (const r of (S.log || []).slice(-8).reverse()) if (r.moves) own.push(...mine(r)); const fresh = own.filter((x) => !used.has(key(x)));
    for (const x of fresh.filter((x) => !x.safe)) if (bad() < 3 && L.length < 3) add(x); for (const x of fresh.filter((x) => x.safe)) if (L.length < 3) add(x);
    const lv = rating < 700 ? 1 : 2, B = (typeof SAFE_SET !== 'undefined' ? SAFE_SET : []).map(([f, s, safe, l]) => ({ f, s, safe: !!safe, l })).filter((x) => x.l <= lv), pool = B.filter((x) => !used.has(key(x))), P = pool.length > 10 ? pool : B; let h = Math.imul(n + 7, 2654435761) >>> 0; const next = () => { h = Math.imul(h ^ h >>> 15, 1597334677) >>> 0; return h; };
    const want = 2 + next() % 2; for (let i = 0; i < 400 && L.length < 5 && P.length; i++) { const x = P[next() % P.length]; if (!x.safe && bad() >= want) continue; if (x.safe && L.length - bad() >= 5 - want) continue; add(x); } for (let i = 0; i < 60 && L.length < 5 && P.length; i++) add(P[next() % P.length]);
    for (let i = L.length - 1; i > 0; i--) { const j = next() % (i + 1); [L[i], L[j]] = [L[j], L[i]]; } return L;
  }
  return { judge, mine, day, key, win };
})();
if (typeof module !== 'undefined') module.exports = SAFE;
