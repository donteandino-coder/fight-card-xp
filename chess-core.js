// Chess rules and a small chess player. Plain JavaScript, no downloads, works offline.
// Loaded as a page script, inside a worker (importScripts) and by node for tests.
const CHESS = (() => {
  'use strict';

  // 0x88 board: a1 = 0, h1 = 7, a8 = 112. A square is off the board when (sq & 0x88) is not 0.
  // Pieces: 1 pawn, 2 knight, 3 bishop, 4 rook, 5 queen, 6 king. Black adds 8.
  const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const LETTERS = ' PNBRQK  pnbrqk';
  const NAMES = ['', 'pawn', 'knight', 'bishop', 'rook', 'queen', 'king'];
  const KN = [-33, -31, -18, -14, 14, 18, 31, 33];
  const DI = [-17, -15, 15, 17];
  const ST = [-16, -1, 1, 16];
  const AL = [-17, -16, -15, -1, 1, 15, 16, 17];
  const sqName = (s) => 'abcdefgh'[s & 7] + ((s >> 4) + 1);
  const sqFrom = (n) => (n.charCodeAt(0) - 97) + ((n.charCodeAt(1) - 49) << 4);

  // A move is one number: from (7 bits), to (7), flag (3), promotion (3), captured piece (4).
  const DOUBLE = 1, EP = 2, OO = 3, OOO = 4;
  const mk = (f, t, fl, pr, cap) => f | (t << 7) | (fl << 14) | (pr << 17) | (cap << 20);
  const from = (m) => m & 127;
  const to = (m) => (m >> 7) & 127;
  const flag = (m) => (m >> 14) & 7;
  const promo = (m) => (m >> 17) & 7;
  const capt = (m) => (m >> 20) & 15;
  const uci = (m) => sqName(from(m)) + sqName(to(m)) + (promo(m) ? LETTERS[promo(m)].toLowerCase() : '');

  // Castling rights lost when a square is touched.
  const CMASK = new Uint8Array(128).fill(15);
  CMASK[0] = 13; CMASK[7] = 14; CMASK[4] = 12; CMASK[112] = 7; CMASK[119] = 11; CMASK[116] = 3;

  // Position fingerprints for repetition and for the search memory.
  let seed = 20261227;
  const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return (t ^ (t >>> 14)) | 0; };
  const ZL = new Int32Array(16 * 128), ZH = new Int32Array(16 * 128), CL = new Int32Array(16), CH = new Int32Array(16), EL = new Int32Array(8), EH = new Int32Array(8);
  for (let i = 0; i < 2048; i++) { ZL[i] = rnd(); ZH[i] = rnd(); }
  for (let i = 0; i < 16; i++) { CL[i] = rnd(); CH[i] = rnd(); }
  for (let i = 0; i < 8; i++) { EL[i] = rnd(); EH[i] = rnd(); }
  const SL = rnd(), SH = rnd();

  // Piece values and where each piece likes to stand, for the opening (m) and the endgame (e).
  const VM = [0, 100, 325, 335, 500, 975, 0], VE = [0, 120, 305, 325, 530, 960, 0], PH = [0, 0, 1, 1, 2, 4, 0];
  const VAL = [0, 100, 320, 330, 500, 950, 20000];
  const TM = new Int16Array(16 * 128), TE = new Int16Array(16 * 128);
  (() => {
    const pm = [0, 0, 3, 9, 18, 32, 55, 0], pe = [0, 0, 8, 18, 36, 66, 110, 0], kb = [18, 28, 12, -10, -4, -8, 30, 20];
    for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
      const cf = Math.min(f, 7 - f), cr = Math.min(r, 7 - r), c = cf + cr, s = r * 16 + f, m = [0], e = [0];
      m[1] = pm[r] + (r === 3 ? [0, 0, 8, 22][cf] : r === 2 ? [2, 0, 3, 8][cf] : r === 4 ? [0, 0, 6, 14][cf] : r === 1 ? [0, 4, 2, -14][cf] : 0); e[1] = pe[r];
      m[2] = 9 * c - 32 + (r > 2 && r < 6 ? 5 : 0); e[2] = 7 * c - 24;
      m[3] = 5 * c - 12 - (r === 0 ? 8 : 0) + (f === r || f === 7 - r ? 5 : 0); e[3] = 4 * c - 8;
      m[4] = (r === 6 ? 18 : 0) + (r === 0 ? 3 * cf : 0); e[4] = r === 6 ? 10 : 0;
      m[5] = 2 * c - 5 - (r === 0 ? 1 : 0); e[5] = 5 * c - 12;
      m[6] = r === 0 ? kb[f] : r === 1 ? -14 - 6 * cf : -34 - 9 * r; e[6] = 9 * c - 26;
      for (let p = 1; p <= 6; p++) {
        TM[p * 128 + s] = VM[p] + m[p]; TE[p * 128 + s] = VE[p] + e[p];
        const b = (7 - r) * 16 + f; TM[(p + 8) * 128 + b] = -(VM[p] + m[p]); TE[(p + 8) * 128 + b] = -(VE[p] + e[p]);
      }
    }
  })();

  class Game {
    constructor(fen) { this.load(fen || START); }

    load(fen) {
      const [b, side, cas, ep, half, full] = fen.trim().split(/\s+/);
      this.bd = new Int8Array(128); this.kg = [0, 0]; this.start = fen;
      let r = 7, f = 0;
      for (const ch of b) {
        if (ch === '/') { r--; f = 0; } else if (ch >= '1' && ch <= '8') f += +ch;
        else { const p = LETTERS.indexOf(ch); this.bd[r * 16 + f] = p; if ((p & 7) === 6) this.kg[p >> 3] = r * 16 + f; f++; }
      }
      this.side = side === 'b' ? 1 : 0;
      this.cas = 0; for (const ch of cas || '-') { const i = 'KQkq'.indexOf(ch); if (i >= 0) this.cas |= 1 << i; }
      this.ep = ep && ep !== '-' ? sqFrom(ep) : -1;
      this.half = +half || 0; this.full = +full || 1; this.st = []; this.moves = [];
      if (this.ep >= 0 && !this.epUseful(this.ep, this.side)) this.ep = -1;
      this.rehash();
      this.keys = [this.key()]; this.hist = { l: [this.hl], h: [this.hh] };
    }

    rehash() {
      let l = 0, h = 0, m = 0, e = 0, ph = 0;
      for (let s = 0; s < 120; s++) { if (s & 0x88) { s += 7; continue; } const p = this.bd[s]; if (!p) continue; const i = p * 128 + s; l ^= ZL[i]; h ^= ZH[i]; m += TM[i]; e += TE[i]; ph += PH[p & 7]; }
      if (this.side) { l ^= SL; h ^= SH; }
      l ^= CL[this.cas]; h ^= CH[this.cas];
      if (this.ep >= 0) { l ^= EL[this.ep & 7]; h ^= EH[this.ep & 7]; }
      this.hl = l; this.hh = h; this.mg = m; this.eg = e; this.ph = ph;
    }
    key() { return (this.hl >>> 0) + ':' + (this.hh >>> 0); }

    // En passant only counts when a pawn stands ready to take, so repeated positions match.
    epUseful(ep, side) {
      const d = side ? 16 : -16, me = side ? 9 : 1;
      return (!((ep + d - 1) & 0x88) && this.bd[ep + d - 1] === me) || (!((ep + d + 1) & 0x88) && this.bd[ep + d + 1] === me);
    }

    fen() {
      let o = '';
      for (let r = 7; r >= 0; r--) { let n = 0; for (let f = 0; f < 8; f++) { const p = this.bd[r * 16 + f]; if (!p) n++; else { if (n) o += n; n = 0; o += LETTERS[p]; } } if (n) o += n; if (r) o += '/'; }
      let c = ''; for (let i = 0; i < 4; i++) if (this.cas & (1 << i)) c += 'KQkq'[i];
      return o + ' ' + (this.side ? 'b' : 'w') + ' ' + (c || '-') + ' ' + (this.ep >= 0 ? sqName(this.ep) : '-') + ' ' + this.half + ' ' + this.full;
    }

    attacked(s, by) {
      const b = this.bd, o = by << 3;
      const d = by ? 16 : -16;
      let t = s + d - 1; if (!(t & 0x88) && b[t] === (1 | o)) return true;
      t = s + d + 1; if (!(t & 0x88) && b[t] === (1 | o)) return true;
      for (let i = 0; i < 8; i++) { t = s + KN[i]; if (!(t & 0x88) && b[t] === (2 | o)) return true; t = s + AL[i]; if (!(t & 0x88) && b[t] === (6 | o)) return true; }
      for (let i = 0; i < 4; i++) {
        t = s + DI[i]; while (!(t & 0x88)) { const p = b[t]; if (p) { if (p === (3 | o) || p === (5 | o)) return true; break; } t += DI[i]; }
        t = s + ST[i]; while (!(t & 0x88)) { const p = b[t]; if (p) { if (p === (4 | o) || p === (5 | o)) return true; break; } t += ST[i]; }
      }
      return false;
    }
    inCheck(side) { const s = side === undefined ? this.side : side; return this.attacked(this.kg[s], s ^ 1); }

    // Every move the pieces can make, before checking whether the king is left in check.
    gen(capsOnly) {
      const b = this.bd, me = this.side, o = me << 3, L = [];
      for (let s = 0; s < 120; s++) {
        if (s & 0x88) { s += 7; continue; }
        const p = b[s]; if (!p || (p >> 3) !== me) continue;
        const k = p & 7;
        if (k === 1) {
          const d = me ? -16 : 16, last = me ? 0 : 7, home = me ? 6 : 1; let t = s + d;
          const add = (x, fl, cap) => { if ((x >> 4) === last) { L.push(mk(s, x, 0, 5, cap)); if (!capsOnly || cap) { L.push(mk(s, x, 0, 2, cap), mk(s, x, 0, 4, cap), mk(s, x, 0, 3, cap)); } } else L.push(mk(s, x, fl, 0, cap)); };
          if (!(t & 0x88) && !b[t]) { if (!capsOnly || (t >> 4) === last) add(t, 0, 0); if (!capsOnly && (s >> 4) === home && !b[t + d]) L.push(mk(s, t + d, DOUBLE, 0, 0)); }
          for (let i = -1; i <= 1; i += 2) { t = s + d + i; if (t & 0x88) continue; if (b[t]) { if ((b[t] >> 3) !== me) add(t, 0, b[t]); } else if (t === this.ep) L.push(mk(s, t, EP, 0, 1 | (o ^ 8))); }
        } else {
          const dirs = k === 2 ? KN : k === 3 ? DI : k === 4 ? ST : AL, slide = k >= 3 && k <= 5;
          for (let i = 0; i < dirs.length; i++) {
            let t = s + dirs[i];
            while (!(t & 0x88)) { const q = b[t]; if (q) { if ((q >> 3) !== me) L.push(mk(s, t, 0, 0, q)); break; } if (!capsOnly) L.push(mk(s, t, 0, 0, 0)); if (!slide) break; t += dirs[i]; }
          }
          if (k === 6 && !capsOnly) {
            const kr = me ? 4 : 1, qr = me ? 8 : 2, h = me ? 112 : 0;
            if ((this.cas & kr) && !b[h + 5] && !b[h + 6] && !this.attacked(h + 4, me ^ 1) && !this.attacked(h + 5, me ^ 1)) L.push(mk(h + 4, h + 6, OO, 0, 0));
            if ((this.cas & qr) && !b[h + 3] && !b[h + 2] && !b[h + 1] && !this.attacked(h + 4, me ^ 1) && !this.attacked(h + 3, me ^ 1)) L.push(mk(h + 4, h + 2, OOO, 0, 0));
          }
        }
      }
      return L;
    }

    take(s) { const p = this.bd[s], i = p * 128 + s; this.bd[s] = 0; this.hl ^= ZL[i]; this.hh ^= ZH[i]; this.mg -= TM[i]; this.eg -= TE[i]; return p; }
    put(s, p) { const i = p * 128 + s; this.bd[s] = p; this.hl ^= ZL[i]; this.hh ^= ZH[i]; this.mg += TM[i]; this.eg += TE[i]; }

    // Make a move. Returns false, with the board unchanged, if it would leave the king in check.
    make(m) {
      const f = from(m), t = to(m), fl = flag(m), pr = promo(m), cap = capt(m), me = this.side, o = me << 3;
      this.st.push(this.cas, this.ep, this.half, this.hl, this.hh, this.mg, this.eg, this.ph);
      if (this.ep >= 0) { this.hl ^= EL[this.ep & 7]; this.hh ^= EH[this.ep & 7]; }
      if (cap) { this.take(fl === EP ? t + (me ? 16 : -16) : t); this.ph -= PH[cap & 7]; }
      const p = this.take(f);
      this.put(t, pr ? pr | o : p); if (pr) this.ph += PH[pr];
      if ((p & 7) === 6) { this.kg[me] = t; if (fl === OO) this.put(t - 1, this.take(t + 1)); else if (fl === OOO) this.put(t + 1, this.take(t - 2)); }
      this.hl ^= CL[this.cas]; this.hh ^= CH[this.cas]; this.cas &= CMASK[f] & CMASK[t]; this.hl ^= CL[this.cas]; this.hh ^= CH[this.cas];
      this.half = cap || (p & 7) === 1 ? 0 : this.half + 1;
      this.ep = -1; if (fl === DOUBLE) { const e = (f + t) >> 1; if (this.epUseful(e, me ^ 1)) { this.ep = e; this.hl ^= EL[e & 7]; this.hh ^= EH[e & 7]; } }
      if (me) this.full++;
      this.side ^= 1; this.hl ^= SL; this.hh ^= SH;
      if (this.attacked(this.kg[me], me ^ 1)) { this.undo(m); return false; }
      return true;
    }

    undo(m) {
      const f = from(m), t = to(m), fl = flag(m), cap = capt(m), me = this.side ^ 1, b = this.bd, o = me << 3, s = this.st;
      const p = promo(m) ? 1 | o : b[t]; b[t] = 0; b[f] = p;
      if (cap) b[fl === EP ? t + (me ? 16 : -16) : t] = cap;
      if ((p & 7) === 6) { this.kg[me] = f; if (fl === OO) { b[t + 1] = b[t - 1]; b[t - 1] = 0; } else if (fl === OOO) { b[t - 2] = b[t + 1]; b[t + 1] = 0; } }
      this.ph = s.pop(); this.eg = s.pop(); this.mg = s.pop(); this.hh = s.pop(); this.hl = s.pop(); this.half = s.pop(); this.ep = s.pop(); this.cas = s.pop();
      if (me) this.full--;
      this.side = me;
    }

    // Pass the turn (search only): fix the fingerprint for the side and the en passant square.
    rehashEp() { this.hl ^= EL[this.ep & 7]; this.hh ^= EH[this.ep & 7]; this.ep = -1; }
    flip() { this.hl ^= SL; this.hh ^= SH; }

    legal() { const L = []; for (const m of this.gen(false)) if (this.make(m)) { this.undo(m); L.push(m); } return L; }

    // Play a real move in the game (keeps the record used for repetition and take back).
    play(m) { const x = typeof m === 'string' ? this.find(m) : m; if (!x || !this.make(x)) return 0; this.moves.push(x); this.keys.push(this.key()); this.hist.l.push(this.hl); this.hist.h.push(this.hh); return x; }
    back() { if (!this.moves.length) return 0; const m = this.moves.pop(); this.keys.pop(); this.hist.l.pop(); this.hist.h.pop(); this.undo(m); return m; }
    find(u) { return this.legal().find((m) => uci(m) === u) || 0; }

    // Only kings, or a king and one light piece, or bishops that all live on one color.
    dead() {
      let n = 0, colors = 0, kn = 0;
      for (let s = 0; s < 120; s++) { if (s & 0x88) { s += 7; continue; } const k = this.bd[s] & 7; if (!k || k === 6) continue; if (k === 1 || k === 4 || k === 5) return false; n++; if (k === 2) kn++; else colors |= 1 << (((s >> 4) + s) & 1); }
      return n <= 1 || (!kn && colors !== 3);
    }
    repeats() { const k = this.keys[this.keys.length - 1]; let n = 0; for (const x of this.keys) if (x === k) n++; return n; }

    // null while the game goes on, or { over, winner (0 white, 1 black, null draw), why }
    result() {
      if (!this.legal().length) return this.inCheck() ? { over: true, winner: this.side ^ 1, why: 'checkmate' } : { over: true, winner: null, why: 'stalemate' };
      if (this.dead()) return { over: true, winner: null, why: 'not enough pieces left to checkmate' };
      if (this.repeats() >= 3) return { over: true, winner: null, why: 'the same position three times' };
      if (this.half >= 100) return { over: true, winner: null, why: 'fifty moves without a capture or a pawn move' };
      return null;
    }

    san(m) {
      const p = this.bd[from(m)] & 7, fl = flag(m); let s;
      if (fl === OO) s = 'O-O'; else if (fl === OOO) s = 'O-O-O';
      else if (p === 1) s = (capt(m) ? sqName(from(m))[0] + 'x' : '') + sqName(to(m)) + (promo(m) ? '=' + LETTERS[promo(m)] : '');
      else {
        const twins = this.legal().filter((x) => x !== m && to(x) === to(m) && this.bd[from(x)] === this.bd[from(m)]); let d = '';
        if (twins.length) { const a = sqName(from(m)); d = !twins.some((x) => sqName(from(x))[0] === a[0]) ? a[0] : !twins.some((x) => sqName(from(x))[1] === a[1]) ? a[1] : a; }
        s = LETTERS[p] + d + (capt(m) ? 'x' : '') + sqName(to(m));
      }
      if (this.make(m)) { if (this.inCheck()) s += this.legal().length ? '+' : '#'; this.undo(m); }
      return s;
    }
  }

  function perft(g, d) { if (!d) return 1; let n = 0; for (const m of g.gen(false)) if (g.make(m)) { n += d === 1 ? 1 : perft(g, d - 1); g.undo(m); } return n; }

  return { START, LETTERS, NAMES, VAL, Game, perft, sqName, sqFrom, from, to, flag, promo, capt, uci, KN, DI, ST, AL, PH, DOUBLE, EP, OO, OOO };
})();
if (typeof module !== 'undefined') module.exports = CHESS;
