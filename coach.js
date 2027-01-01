// The coach in the corner. After every fight it looks at what really cost him and points the next lesson at it.
// It only says what it can read off the board.
const COACH = (() => {
  'use strict';
  const C = typeof CHESS !== 'undefined' ? CHESS : require('./chess-core.js'), V = [0, 1, 3, 3, 5, 9, 90], D = { 3: [17, 15, -17, -15], 4: [1, -1, 16, -16], 5: [17, 15, -17, -15, 1, -1, 16, -16] };
  // Which trick was the move he missed?
  function trick(fen, u) {
    const g = new C.Game(fen), m = g.find(u); if (!m) return ''; const me = g.side, f = C.from(m), t = C.to(m), p = C.promo(m) || g.bd[f] & 7, first = (b, s, d) => { for (let q = s + d; !(q & 0x88); q += d) if (b[q]) return b[q] >> 3 === me ? -1 : q; return -1; }, was = {};
    for (let s = 0; s < 120; s++) { if (s & 0x88) { s += 7; continue; } const q = g.bd[s]; if (q && q >> 3 === me && D[q & 7] && s !== f) was[s] = D[q & 7].map((d) => first(g.bd, s, d)); }
    if (!g.make(m)) return ''; let r = ''; const chk = g.inCheck(), b = g.bd;
    if (chk && !g.legal().length) { const k = g.kg[g.side] >> 4; r = (k === 0 || k === 7) && (p === 4 || p === 5) && t >> 4 === k ? 'back' : 'mate'; }
    else {
      if (D[p]) for (const d of D[p]) { const a = first(b, t, d); if (a < 0) continue; const z = first(b, a, d); if (z < 0) continue; const x = b[a] & 7, y = b[z] & 7; if (x >= 2 && x < 6 && y >= 5 && V[y] > V[x]) r = r || 'pin'; else if (x >= 5 && V[x] > V[y] && y >= 2 && y < 6) r = 'skewer'; }
      if (!r) for (const s in was) { const q = b[s]; if (q) D[q & 7].forEach((d, i) => { const a = first(b, +s, d); if (a >= 0 && a !== was[s][i] && ((b[a] & 7) === 6 || ((b[a] & 7) >= 4 && V[b[a] & 7] > V[q & 7]))) r = 'disc'; }); }
    } g.undo(m); return r;
  }
  // rec: a finished fight. rows: the moves that cost him, from the review. Gives back lessons, worst first.
  function study(rec, rows) {
    const M = (rec.moves || '').split(' ').filter(Boolean), out = [], add = (id, w, no, t, r) => { const o = out.find((x) => x.id === id); if (o) { o.w += w * .5; o.n++; } else out.push({ id, w, n: 1, no, t, fen: r && r.fen, played: r && r.played, best: r && r.best }); };
    const quiet = (r) => { const g = new C.Game(r.fen), m = g.find(r.best); return m && !C.capt(m) && !C.promo(m); };
    for (const r of rows || []) {
      const big = .6 + Math.min(1, r.loss * 2), k = trick(r.fen, r.best);
      if (r.hurt === 'mate') { const g = new C.Game(r.fen); g.play(r.played); const h = trick(g.fen(), r.reply); if (h === 'back') add('back', big + 1, r.no, r.text, r); else if (r.no <= 8) add('scholar', big + 1, r.no, r.text, r); else add('want', big + .5, r.no, r.text, r); }
      else if (r.hurt === 'fork') add('fork', big, r.no, r.text, r);
      else if (r.hurt === 'trade') add('count', big, r.no, r.text, r);
      else if (r.hurt === 'hang') add('want', big, r.no, r.text, r);
      if (r.tag === 'fork') add('fork', big, r.no, r.text, r); else if (r.tag === 'mate' && k === 'back') add('back', big, r.no, r.text, r); else if (['pin', 'skewer', 'disc'].includes(k) && quiet(r) && (r.tag === 'free' || !r.hurt)) add(k, big * .8, r.no, 'You missed a ' + { pin: 'pin', skewer: 'skewer', disc: 'surprise from behind' }[k] + '. It was ' + r.say + '.', r); else if (r.tag === 'free' && !r.hurt) add('count', big * .7, r.no, r.text, r);
    }
    if (rec.start && rec.start !== C.START) return out.sort((a, b) => b.w - a.w);
    // the opening rules and how he finished, straight from the moves
    const g = new C.Game(), moved = {}; let own = 0, castled = 0, queen = 0, twice = 0, bare = 0, kit = ''; for (const u of M) {
      const mine = g.side === rec.side, m = g.find(u); if (!m) break; if (mine) { own++; const s = C.from(m), t = C.to(m), p = g.bd[s] & 7; if (C.flag(m) === C.OO || C.flag(m) === C.OOO) castled = own; if (own <= 4 && p === 5 && !C.capt(m)) queen = own; if (own <= 8 && p !== 1 && p !== 6) { moved[t] = (moved[s] || 0) + 1; if (moved[t] >= 3 && !C.capt(m)) twice = own; } delete moved[s]; if (bare) bare++; }
      g.play(u); if (!bare) { let n = 0, q = 0, r = 0; for (let s = 0; s < 120; s++) { if (s & 0x88) { s += 7; continue; } const x = g.bd[s]; if (!x) continue; if (x >> 3 !== rec.side) n += (x & 7) !== 6 ? 1 : 0; else if ((x & 7) === 5) q++; else if ((x & 7) === 4) r++; } if (!n && (q || r)) { bare = 1; kit = q + r >= 2 ? 'ladder' : q ? 'queen' : 'rook'; } } }
    if (own >= 14 && (!castled || castled > 12)) add('rules', .9, 12, castled ? 'You waited until move ' + castled + ' to castle.' : 'You never castled, so your king stayed in the middle.');
    if (twice) add('rules', .5, twice, 'The same piece moved three times while the others were still at home.'); if (queen) add('rules', .5, queen, 'Your queen came out on move ' + queen + ', before your other pieces.');
    if (bare > 12 || (bare && rec.res !== 1)) add(kit, rec.res === 1 ? 1 : 2.2, g.full, rec.res !== 1 ? 'He had only his king left and he got away with a draw.' : 'He had only his king left, and it took you ' + (bare - 1) + ' more moves to finish.');
    return out.sort((a, b) => b.w - a.w);
  }
  // His last twelve fights, oldest to newest. New ones weigh more, and a mistake from before he did the lesson stops counting.
  function fold(log, fixed) {
    let N = {}; for (const r of (log || []).filter((x) => x.coach).sort((a, b) => a.at - b.at).slice(-12)) {
      for (const k in N) { N[k].w *= .8; if (N[k].w < .25) delete N[k]; }
      for (const x of r.coach) { if (!x.t || r.at < ((fixed || {})[x.id] || 0)) continue; const o = N[x.id] || { w: 0, n: 0 }; N[x.id] = Object.assign({}, x, { w: Math.min(6, o.w + Math.min(2.5, x.w)), n: o.n + 1, who: r.name, side: r.side }); }
    } for (const k in N) N[k].w = Math.round(N[k].w * 100) / 100; return N;
  }
  const brief = (L) => L.slice(0, 3).map((x) => ({ id: x.id, w: Math.round(x.w * 100) / 100, no: x.no, t: x.t, fen: x.fen || '', played: x.played || '', best: x.best || '' }));
  return { trick, study, fold, brief };
})();
if (typeof module !== 'undefined') module.exports = COACH;
