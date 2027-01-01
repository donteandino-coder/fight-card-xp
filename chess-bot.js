// The sparring partners: a small search on top of chess-core.js, with strength you can turn down.
// Runs in a worker in the app and in node for tests.
const BOT = (() => {
  'use strict';
  const C = typeof CHESS !== 'undefined' ? CHESS : require('./chess-core.js');
  const { from, to, flag, promo, capt, uci, VAL, NAMES, sqName, KN, DI, ST, AL } = C;
  const MATE = 30000, INF = 32000;
  const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

  // Memory of positions already looked at.
  const TB = 1 << 18, TM = TB - 1, tk = new Int32Array(TB), th = new Int32Array(TB), tm = new Int32Array(TB), ts = new Int16Array(TB), td = new Int8Array(TB), tf = new Uint8Array(TB);
  const hist = new Int32Array(16 * 128), kill = new Int32Array(128 * 2);
  let nodes = 0, stop = 0, cut = false, seen = [];
  const reset = () => { tk.fill(0); th.fill(0); tf.fill(0); hist.fill(0); kill.fill(0); };

  // How good the position looks for the side to move, in hundredths of a pawn.
  function evalu(g) {
    const b = g.bd; let m = g.mg, e = g.eg, wb = 0, bb = 0; const wp = [0, 0, 0, 0, 0, 0, 0, 0], bp = [0, 0, 0, 0, 0, 0, 0, 0], wr = [9, 9, 9, 9, 9, 9, 9, 9], br = [-1, -1, -1, -1, -1, -1, -1, -1], rk = [];
    for (let s = 0; s < 120; s++) {
      if (s & 0x88) { s += 7; continue; }
      const p = b[s]; if (!p) continue; const k = p & 7, w = p < 8, f = s & 7, r = s >> 4;
      if (k === 1) { if (w) { wp[f]++; if (r < wr[f]) wr[f] = r; } else { bp[f]++; if (r > br[f]) br[f] = r; } }
      else if (k === 3 || k === 4 || k === 5) {
        if (k === 3) { if (w) wb++; else bb++; } if (k === 4) rk.push(s, w ? 1 : -1);
        const D = k === 3 ? DI : k === 4 ? ST : AL; let n = 0;
        for (let i = 0; i < D.length; i++) { let t = s + D[i]; while (!(t & 0x88)) { n++; if (b[t]) break; t += D[i]; } }
        const v = k === 3 ? 4 * (n - 6) : k === 4 ? 2 * (n - 7) : n - 13; if (w) { m += v; e += v; } else { m -= v; e -= v; }
      } else if (k === 2) { let n = 0; for (let i = 0; i < 8; i++) { const t = s + KN[i]; if (!(t & 0x88) && (!b[t] || (b[t] < 8) !== w)) n++; } const v = 4 * (n - 4); if (w) { m += v; e += v; } else { m -= v; e -= v; } }
    }
    if (wb > 1) { m += 28; e += 42; } if (bb > 1) { m -= 28; e -= 42; }
    for (let i = 0; i < rk.length; i += 2) { const f = rk[i] & 7, x = rk[i + 1]; if (!wp[f] && !bp[f]) m += 22 * x; else if (x > 0 ? !wp[f] : !bp[f]) m += 12 * x; }
    const PM = [0, 4, 8, 16, 32, 58, 90, 0], PE = [0, 10, 18, 36, 66, 110, 170, 0];
    for (let f = 0; f < 8; f++) {
      if (wp[f] > 1) { m -= 10 * (wp[f] - 1); e -= 18 * (wp[f] - 1); } if (bp[f] > 1) { m += 10 * (bp[f] - 1); e += 18 * (bp[f] - 1); }
      if (wp[f] && !(f && wp[f - 1]) && !(f < 7 && wp[f + 1])) { m -= 12; e -= 14; } if (bp[f] && !(f && bp[f - 1]) && !(f < 7 && bp[f + 1])) { m += 12; e += 14; }
      if (wp[f]) for (let r = 6; r > 0; r--) if (b[r * 16 + f] === 1) { let ok = true; for (let q = Math.max(0, f - 1); q <= Math.min(7, f + 1); q++) if (br[q] > r) ok = false; if (ok) { m += PM[r]; e += PE[r]; } break; }
      if (bp[f]) for (let r = 1; r < 7; r++) if (b[r * 16 + f] === 9) { let ok = true; for (let q = Math.max(0, f - 1); q <= Math.min(7, f + 1); q++) if (wr[q] < r) ok = false; if (ok) { m -= PM[7 - r]; e -= PE[7 - r]; } break; }
    }
    // pawns in front of a castled king
    for (let c = 0; c < 2; c++) { const k = g.kg[c], f = k & 7, r = k >> 4, up = c ? -16 : 16, x = c ? -1 : 1; if (c ? r < 6 : r > 1) continue; let n = 0; for (let i = -1; i <= 1; i++) { const t = k + up + i; if (t & 0x88) continue; if (b[t] === (1 | (c << 3))) n += 2; else if (!((t + up) & 0x88) && b[t + up] === (1 | (c << 3))) n++; } if (f < 3 || f > 4) m += x * (7 * n - 14); else m -= x * 14; }
    const ph = Math.min(24, g.ph), v = Math.round((m * ph + e * (24 - ph)) / 24) + 0;
    return (g.side ? -v : v) + 10;
  }

  function order(g, L, tt, ply) {
    const k0 = kill[ply * 2], k1 = kill[ply * 2 + 1], S = new Array(L.length);
    for (let i = 0; i < L.length; i++) { const m = L[i], c = capt(m); S[i] = m === tt ? 1e9 : c || promo(m) ? 1e8 + 100 * VAL[c & 7] + 90 * VAL[promo(m)] - VAL[g.bd[from(m)] & 7] / 10 : m === k0 ? 9e7 : m === k1 ? 8e7 : hist[(g.bd[from(m)] << 7) | to(m)]; }
    return S;
  }
  function pick(L, S, i) { let b = i; for (let j = i + 1; j < L.length; j++) if (S[j] > S[b]) b = j; if (b !== i) { let t = L[i]; L[i] = L[b]; L[b] = t; t = S[i]; S[i] = S[b]; S[b] = t; } return L[i]; }

  // Only captures, until the position is quiet.
  function quiet(g, a, b, ply) {
    if ((++nodes & 1023) === 0 && now() > stop) cut = true; if (cut) return 0;
    const chk = ply < 40 && g.inCheck();
    let best = -INF;
    if (!chk) { best = evalu(g); if (best >= b) return best; if (best > a) a = best; }
    const L = g.gen(!chk), S = order(g, L, 0, Math.min(ply, 120)); let any = false;
    for (let i = 0; i < L.length; i++) {
      const m = pick(L, S, i); if (!chk && best + VAL[capt(m) & 7] + (promo(m) ? 800 : 0) + 180 < a) { any = true; continue; }
      if (!g.make(m)) continue; any = true; const v = -quiet(g, -b, -a, ply + 1); g.undo(m); if (cut) return 0;
      if (v > best) { best = v; if (v > a) a = v; if (a >= b) break; }
    }
    return chk && !any ? -MATE + ply : best;
  }

  function search(g, d, a, b, ply, nul) {
    if (d <= 0) return quiet(g, a, b, ply);
    if ((++nodes & 1023) === 0 && now() > stop) cut = true; if (cut) return 0;
    if (ply) {
      if (g.half >= 100 || g.dead()) return 0;
      for (let i = seen.length - 2, n = 0; i >= 0 && n < g.half; i -= 2, n += 2) if (seen[i * 1] === g.hl && seenH[i] === g.hh) return 0;
      a = Math.max(a, -MATE + ply); b = Math.min(b, MATE - ply - 1); if (a >= b) return a;
    }
    const i = (g.hl >>> 0) & TM; let tt = 0;
    if (tf[i] && tk[i] === g.hl && th[i] === g.hh) {
      tt = tm[i];
      if (ply && td[i] >= d) { let v = ts[i]; if (v > MATE - 200) v -= ply; else if (v < -MATE + 200) v += ply; if (tf[i] === 1 || (tf[i] === 2 && v >= b) || (tf[i] === 3 && v <= a)) return v; }
    }
    const chk = g.inCheck(); if (chk) d++;
    const pv = b - a > 1;
    if (!pv && !chk && nul && d >= 3 && g.ph > 2 && evalu(g) >= b) {
      const ep = g.ep, hl = g.hl, hh = g.hh; if (ep >= 0) g.rehashEp(); g.side ^= 1; g.flip(); seen.push(g.hl); seenH.push(g.hh);
      const v = -search(g, d - 3, -b, -b + 1, ply + 1, false); seen.pop(); seenH.pop(); g.side ^= 1; g.ep = ep; g.hl = hl; g.hh = hh; if (cut) return 0; if (v >= b) return v > MATE - 200 ? b : v;
    }
    const L = g.gen(false), S = order(g, L, tt, ply), a0 = a; let best = -INF, bm = 0, n = 0;
    for (let k = 0; k < L.length; k++) {
      const m = pick(L, S, k); if (!g.make(m)) continue; n++; seen.push(g.hl); seenH.push(g.hh); let v;
      const calm = !capt(m) && !promo(m) && !chk;
      if (n === 1) v = -search(g, d - 1, -b, -a, ply + 1, true);
      else { const r = calm && d >= 3 && n > 3 ? (n > 10 ? 2 : 1) : 0; v = -search(g, d - 1 - r, -a - 1, -a, ply + 1, true); if (v > a && (r || v < b)) v = -search(g, d - 1, -b, -a, ply + 1, true); }
      seen.pop(); seenH.pop(); g.undo(m); if (cut) return 0;
      if (v > best) { best = v; bm = m; if (v > a) { a = v; if (a >= b) { if (!capt(m)) { if (kill[ply * 2] !== m) { kill[ply * 2 + 1] = kill[ply * 2]; kill[ply * 2] = m; } const h = (g.bd[from(m)] << 7) | to(m); hist[h] += d * d; if (hist[h] > 7e7) for (let q = 0; q < hist.length; q++) hist[q] >>= 1; } break; } } }
    }
    if (!n) return chk ? -MATE + ply : 0;
    let v = best; if (v > MATE - 200) v += ply; else if (v < -MATE + 200) v -= ply;
    tk[i] = g.hl; th[i] = g.hh; tm[i] = bm; ts[i] = v; td[i] = Math.min(100, d); tf[i] = best >= b ? 2 : best > a0 ? 1 : 3;
    return best;
  }
  let seenH = [];

  // Best move and score. opts: depth, ms
  function think(g, opts) {
    const o = opts || {}, max = o.depth || 30; nodes = 0; cut = false; stop = now() + (o.ms || 1000);
    seen = g.hist ? g.hist.l.slice() : [g.hl]; seenH = g.hist ? g.hist.h.slice() : [g.hh];
    for (let q = 0; q < hist.length; q++) hist[q] >>= 3; kill.fill(0);
    let best = 0, score = 0, depth = 0; const legal = g.legal(); if (!legal.length) return { move: 0, score: g.inCheck() ? -MATE : 0, depth: 0, nodes: 0, line: [] };
    for (let d = 1; d <= max; d++) {
      const v = search(g, d, -INF, INF, 0, false); if (cut) break;
      const i = (g.hl >>> 0) & TM; if (tk[i] === g.hl && th[i] === g.hh && tm[i]) best = tm[i]; score = v; depth = d;
      if (Math.abs(v) > MATE - 200 && MATE - Math.abs(v) <= d) break; if (legal.length === 1 && d >= 4 && !o.full) break;
    }
    return { move: best || legal[0], score, depth, nodes, line: line(g, best || legal[0], depth) };
  }
  function line(g, m, d) { const out = [], un = []; let x = m; while (x && out.length < Math.max(1, d)) { if (!g.gen(false).includes(x) || !g.make(x)) break; un.push(x); out.push(x); const i = (g.hl >>> 0) & TM; x = tf[i] && tk[i] === g.hl && th[i] === g.hh ? tm[i] : 0; } while (un.length) g.undo(un.pop()); return out; }


  /* ---------- turning the strength down ---------- */

  const mix = (x, P) => { if (x <= P[0][0]) return P[0][1]; for (let i = 1; i < P.length; i++) if (x <= P[i][0]) { const a = P[i - 1], b = P[i]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); } return P[P.length - 1][1]; };
  // spread: how far below the best move he will still go. blind: how often he forgets to look at the reply.
  const level = (r) => ({
    depth: r < 450 ? 1 : r < 850 ? 2 : r < 1200 ? 3 : r < 1500 ? 4 : r < 1750 ? 5 : 7,
    spread: mix(r, SPREAD), blind: mix(r, BLIND),
  });
  let SPREAD = [[200, 250], [400, 162], [600, 127], [800, 94], [1000, 66], [1200, 38], [1400, 22], [1600, 13], [1800, 6], [2000, 2]];
  let BLIND = [[200, 0.62], [400, 0.41], [600, 0.31], [800, 0.22], [1000, 0.13], [1200, 0.06], [1400, 0.022], [1600, 0.006], [1800, 0]];
  const tune = (a, b) => { SPREAD = a || SPREAD; BLIND = b || BLIND; };

  // What each partner likes. Small nudges on top of the real score, so the style shows but he still plays chess.
  const LIKES = {
    pawns: (g, m, k) => (k === 1 ? 22 : 0),
    queen: (g, m, k) => (k === 5 ? 34 : 0),
    trades: (g, m) => (capt(m) ? 45 : 0),
    knights: (g, m, k) => (k === 2 ? 30 : 0),
    checks: (g, m, k, chk) => (chk ? 60 : 0),
    wall: (g, m, k) => (flag(m) >= 3 ? 80 : k === 1 && ((to(m) & 7) > 4) ? -14 : capt(m) ? -8 : 4),
  };

  // Pick a move the way a player of this rating would.
  function play(g, rating, opts) {
    const o = opts || {}, rnd = o.rnd || Math.random, L = g.legal(); if (!L.length) return { move: 0 };
    const p = level(rating), like = LIKES[o.style]; stop = now() + (o.ms || 900); cut = false; nodes = 0;
    seen = g.hist.l.slice(); seenH = g.hist.h.slice(); for (let q = 0; q < hist.length; q++) hist[q] >>= 3; kill.fill(0);
    let R = []; const known = new Map();
    const rate = (d, list) => { const out = []; for (const m of list) { g.make(m); seen.push(g.hl); seenH.push(g.hh); const v = -search(g, d - 1, -INF, INF, 1, true); seen.pop(); seenH.pop(); g.undo(m); if (cut) return null; out.push({ m, v }); } return out.sort((a, b) => b.v - a.v); };
    for (let d = 1; d <= p.depth; d++) {
      // past the first looks, only look deeper at the moves worth looking at
      const list = d > 3 && R.length ? R.filter((x) => x.v > R[0].v - 60 - 4 * p.spread).map((x) => x.m) : R.length ? R.map((x) => x.m) : L;
      const r = rate(d, list); if (!r) break; for (const x of r) known.set(x.m, x.v); R = r;
    }
    R = L.map((m) => ({ m, v: known.has(m) ? known.get(m) : -400 })).sort((a, b) => b.v - a.v);
    for (const x of R) {
      const k = g.bd[from(x.m)] & 7; g.make(x.m); const chk = g.inCheck();
      if (p.blind && x.v < MATE - 200 && rnd() < p.blind) x.v = Math.max(x.v, -evalu(g)); // did not look at the reply
      g.undo(x.m); if (like && Math.abs(x.v) < MATE - 200) x.v += like(g, x.m, k, chk);
    }
    R.sort((a, b) => b.v - a.v); const top = R[0].v;
    if (top > MATE - 200 && (rating >= 700 || rnd() < 0.4 + rating / 1400)) return { move: R[0].m, score: top };
    let sum = 0; for (const x of R) { x.w = Math.exp(Math.max(-40, (Math.max(-3000, x.v) - Math.min(3000, top)) / p.spread)); sum += x.w; }
    let t = rnd() * sum; for (const x of R) { t -= x.w; if (t <= 0) return { move: x.m, score: x.v }; }
    return { move: R[0].m, score: top };
  }

  /* ---------- the coach ---------- */

  const chance = (v) => 1 / (1 + Math.pow(10, -Math.max(-1200, Math.min(1200, v)) / 400)); // rough chance of winning
  const pc = (g, s) => NAMES[g.bd[s] & 7];
  const mateIn = (v) => Math.ceil((MATE - Math.abs(v)) / 2);

  // Enemy pieces attacked by the piece that just landed on s (for spotting forks).
  function hits(g, s) {
    const p = g.bd[s], k = p & 7, foe = (p >> 3) ^ 1, out = [];
    const D = k === 1 ? [(p >> 3 ? -16 : 16) - 1, (p >> 3 ? -16 : 16) + 1] : k === 2 ? KN : k === 3 ? DI : k === 4 ? ST : AL, slide = k >= 3 && k <= 5;
    for (const d of D) { let t = s + d; while (!(t & 0x88)) { const q = g.bd[t]; if (q) { if ((q >> 3) === foe) out.push(t); break; } if (!slide) break; t += d; } }
    return out;
  }
  // Two or more targets worth more than the attacker, or loose, or the king.
  function fork(g, m) {
    if (!g.make(m)) return null; const s = to(m), v = VAL[g.bd[s] & 7], me = g.side ^ 1; let r = null;
    if (!g.attacked(s, g.side) || (g.bd[s] & 7) === 1) { const T = hits(g, s).filter((t) => (g.bd[t] & 7) === 6 || VAL[g.bd[t] & 7] > v + 50 || ((g.bd[t] & 7) !== 1 && !g.attacked(t, g.side))); if (T.length > 1) r = T.sort((a, b) => VAL[g.bd[b] & 7] - VAL[g.bd[a] & 7]).slice(0, 2).map((t) => ({ sq: sqName(t), piece: pc(g, t) })); }
    g.undo(m); return r;
  }
  // Points won or lost along a line, from the side to move at the start.
  function haul(g, L, n) {
    const un = []; let v = 0, sg = 1, quietAt = 0;
    for (const m of L.slice(0, n || 8)) { if (!g.gen(false).includes(m) || !g.make(m)) break; un.push(m); v += sg * (VAL[capt(m) & 7] + (promo(m) ? VAL[promo(m)] - 100 : 0)); if (capt(m) || promo(m)) quietAt = v; else if (!g.inCheck() && un.length > 2) break; sg = -sg; }
    while (un.length) g.undo(un.pop()); return quietAt || v;
  }
  const spot = (m) => sqName(to(m));

  // One plain sentence on why the better move was better. Every claim is read off the board, not guessed.
  function why(g, played, best, bl, rl, s0, s1) {
    const mine = (m) => 'your ' + pc(g, from(m));
    if (s0 > MATE - 200 && !(s1 > MATE - 200)) { const n = mateIn(s0); return { tag: 'mate', text: n === 1 ? 'You had checkmate right there: ' + mine(best) + ' to ' + spot(best) + '.' : 'You had a forced checkmate in ' + n + '. It starts with ' + mine(best) + ' to ' + spot(best) + '.' }; }
    let bad = '', hurt = '';
    const took = capt(played) & 7, trail = follow(g, [played].concat(rl), 6);
    if (g.make(played)) {
      const r = rl[0];
      if (r) {
        const n = s1 < -MATE + 200 ? mateIn(s1) : 0, x = capt(r) & 7, lost = haul(g, rl, 6), f = fork(g, r);
        if (n && n <= 4 && s0 > -MATE + 200) hurt = 'mate', bad = n === 1 ? 'Your move let them checkmate you on the spot: their ' + pc(g, from(r)) + ' to ' + spot(r) + '.' : 'Your move let them force checkmate in ' + n + '.';
        else if (promo(r)) bad = 'It let their pawn get to ' + spot(r) + ' and become a ' + NAMES[promo(r)] + '.';
        else if (took && x && to(r) === to(played) && VAL[x] > VAL[took] + 60) hurt = 'trade', bad = 'You got their ' + NAMES[took] + ', but their ' + pc(g, from(r)) + ' takes your ' + NAMES[x] + ' right back, and yours was worth more.';
        else if (x && lost >= 150) {
          const back = rl[1] && to(rl[1]) === to(r) && capt(rl[1]);
          hurt = back ? 'trade' : 'hang'; bad = 'It left your ' + NAMES[x] + ' on ' + spot(r) + ' for their ' + pc(g, from(r)) + ' to take' + (back ? ', and what you get back is worth less.' : ' for free.');
        } else if (f && lost >= 100) hurt = 'fork', bad = 'It let their ' + pc(g, from(r)) + ' go to ' + spot(r) + ' and attack your ' + f[0].piece + ' and your ' + f[1].piece + ' at the same time. That is a fork.';
        else if (x && lost >= 80) bad = 'It gave up your pawn on ' + spot(r) + '.';
        else if (trail && trail.at > 1 && trail.at % 2) bad = 'Next they play ' + say(g, r) + (trail.promo ? ', and soon their pawn becomes a queen.' : ', and your ' + trail.piece + ' gets taken soon after.');
      }
      g.undo(played);
    }
    const x = capt(best) & 7, won = haul(g, bl, 6), f = fork(g, best), gain = follow(g, bl, 5); let good = '', tag = bad ? 'loose' : 'plan';
    if (x && won >= 150) { good = 'Their ' + NAMES[x] + ' on ' + spot(best) + ' was there for ' + mine(best) + ' to take.'; tag = 'free'; }
    else if (f && won >= 100) { good = mine(best)[0].toUpperCase() + mine(best).slice(1) + ' to ' + spot(best) + ' attacks their ' + f[0].piece + ' and their ' + f[1].piece + ' together. That is a fork.'; tag = 'fork'; }
    else if (promo(best)) { good = 'Your pawn could have become a queen.'; tag = 'free'; }
    else if (flag(best) === 3 || flag(best) === 4) good = 'Castling here gets your king safe and brings the rook out.';
    else if (gain && gain.at === 2 && won >= 150) { good = 'After ' + say(g, best) + ' you go on to win ' + (gain.promo ? 'a new queen.' : 'their ' + gain.piece + '.'); tag = 'free'; }
    else if (x && won >= 80) { good = 'Their pawn on ' + spot(best) + ' was there to take.'; tag = 'free'; }
    if (!bad && !good) return { tag: 'plan', text: 'This one is hard to see. Try both moves and compare.' };
    return { tag, hurt, text: (bad + ' ' + good).trim() };
  }
  // The step in a line where whoever wins material out of it first gets ahead. Even steps are the side to move at the start.
  function follow(g, L, n) {
    const un = []; let v = 0, sg = 1, hit = null; const end = haul(g, L, n + 1), foe = end < 0 ? 1 : 0; if (Math.abs(end) < 90) return null;
    for (const m of L.slice(0, n + 1)) { if (!g.gen(false).includes(m)) break; const w = VAL[capt(m) & 7] + (promo(m) ? VAL[promo(m)] - 100 : 0); if (!g.make(m)) break; un.push(m); v += sg * w; if (!hit && w && (un.length - 1) % 2 === foe && Math.sign(v) === Math.sign(end)) hit = { at: un.length - 1, piece: NAMES[capt(m) & 7], promo: !!promo(m) && !capt(m) }; sg = -sg; }
    while (un.length) g.undo(un.pop()); return hit;
  }

  // Go back over one side's moves and find the ones that cost the most.
  function review(start, moves, side, opts) {
    const o = opts || {}, g = new C.Game(start), ms = o.ms || 160, out = []; let last = null, nice = null; reset();
    for (let i = 0; i < moves.length; i++) {
      const m = g.find(moves[i]); if (!m) break;
      if (g.side === side && g.legal().length > 1) {
        const a = think(g, { ms, depth: 9 }); let s1 = a.score, rl = [];
        if (a.move !== m) { g.play(m); const b = think(g, { ms, depth: 8 }); s1 = -b.score; rl = b.line; g.back(); }
        const loss = Math.max(0, chance(a.score) - chance(s1));
        const row = { i, no: g.full, fen: g.fen(), played: moves[i], best: uci(a.move), s0: a.score, s1, loss };
        if (loss >= 0.1) { const w = why(g, m, a.move, a.line, rl, a.score, s1); row.text = w.text; row.tag = w.tag; row.hurt = w.hurt || ''; row.playedText = say(g, m); row.bestText = say(g, a.move); row.san = g.san(a.move); row.reply = rl[0] ? uci(rl[0]) : ''; out.push(row); }
        else if (a.move === m && last !== null && a.score - last > 180 && a.score > -100) { const x = capt(m) & 7, f = fork(g, m); if (x > 1 || f || a.score > MATE - 200) { const gain = a.score - last; if (!nice || gain > nice.gain) nice = { gain, no: g.full, fen: row.fen, played: moves[i], text: a.score > MATE - 200 ? 'On move ' + g.full + ' you saw the checkmate coming.' : x > 1 ? 'On move ' + g.full + ' they left their ' + NAMES[x] + ' loose and you took it.' : 'On move ' + g.full + ' your ' + pc(g, from(m)) + ' hit two pieces at once. Nice fork.' }; } }
        last = s1;
      }
      g.play(m); if (o.tick) o.tick((i + 1) / moves.length);
    }
    // lessons with a reason he can see come first; a hard-to-explain one only shows when there is nothing else
    const by = (a, b) => b.loss - a.loss, clear = out.filter((r) => r.tag !== 'plan').sort(by).slice(0, 2), key = (clear.length ? clear : out.slice().sort(by).slice(0, 1)).sort((a, b) => a.i - b.i);
    return { key, slips: out.length, nice, rows: out.map((r) => ({ no: r.no, fen: r.fen, played: r.played, best: r.best, loss: r.loss, tag: r.tag, hurt: r.hurt, reply: r.reply, text: r.text, say: r.bestText })) };
  }
  // A move in words a kid can follow.
  function say(g, m) { if (flag(m) === 3 || flag(m) === 4) return 'castle'; const c = capt(m) & 7; return pc(g, from(m)) + (c ? ' takes the ' + NAMES[c] + ' on ' : ' to ') + spot(m) + (promo(m) ? ' and becomes a ' + NAMES[promo(m)] : ''); }

  // One plain sentence on what a good move does, for hints and puzzles. Only things that can be read off the board.
  function tip(g, m, score, L) {
    if (score > MATE - 200) { const n = mateIn(score); return n <= 1 ? 'That is checkmate. The king has nowhere to go.' : 'That starts a forced checkmate in ' + n + '.'; }
    const x = capt(m) & 7, won = haul(g, L, 6), f = fork(g, m);
    if (f && won >= 100) return 'That is a fork. Your ' + pc(g, from(m)) + ' attacks their ' + f[0].piece + ' and their ' + f[1].piece + ' at the same time, and they can only save one.';
    if (x && won >= 150) return 'Their ' + NAMES[x] + ' on ' + spot(m) + ' was there to take.';
    if (flag(m) === 3 || flag(m) === 4) return 'Castling gets your king safe and brings the rook out.';
    if (promo(m)) return 'Your pawn becomes a ' + NAMES[promo(m)] + '.';
    if (won >= 150) return 'Play it out and it wins material in the next few moves.';
    const k = g.bd[from(m)] & 7, home = (from(m) >> 4) === (g.side ? 7 : 0);
    if ((k === 2 || k === 3) && home && g.full < 14) return 'It brings a new piece into the fight.';
    return '';
  }

  // Is there exactly one good move here? Used for puzzles.
  function only(g, ms) {
    const a = think(g, { ms, depth: 10 }); if (!a.move) return null; let next = -INF;
    for (const m of g.legal()) { if (m === a.move) continue; g.play(m); const b = think(g, { ms: Math.max(30, ms / 6), depth: 6 }); g.back(); if (-b.score > next) next = -b.score; if (chance(a.score) - chance(next) < 0.18) return null; }
    return { move: a.move, score: a.score, next, line: a.line };
  }

  return { think, play, review, only, why, tip, say, fork, haul, level, tune, chance, evalu, reset, MATE, INF, C, uci };
})();
if (typeof module !== 'undefined') module.exports = BOT;
