// The thinking behind every chess question the app asks. Runs in the worker, or in the page if a phone will not start one.
function BRAIN(q, tick) {
  'use strict';
  const board = () => { const g = new CHESS.Game(q.start); for (const m of q.moves || []) g.play(m); return g; };
  if (q.do === 'move') { const g = board(), r = BOT.play(g, q.rating, { style: q.style, ms: 900 }); return { move: r.move ? CHESS.uci(r.move) : '' }; }
  if (q.do === 'hint') { const g = board(), a = BOT.think(g, { ms: 700, depth: 9 }); return { move: CHESS.uci(a.move), text: BOT.tip(g, a.move, a.score, a.line) }; }
  if (q.do === 'review') {
    const r = BOT.review(q.start, q.moves, q.side, { ms: 160, tick });
    // keep a lesson as a puzzle only when there is exactly one good answer
    for (const k of r.key) { const g = new CHESS.Game(k.fen), o = BOT.only(g, 500); if (o && CHESS.uci(o.move) === k.best && o.score > -300) k.puzzle = true; }
    return { review: r };
  }
  if (q.do === 'judge') { // was this try good enough in the position?
    const g = board(), a = BOT.think(g, { ms: 500, depth: 9 }), m = g.find(q.move); g.play(m); const b = BOT.think(g, { ms: 400, depth: 8 });
    return { good: CHESS.uci(a.move) === q.move || BOT.chance(a.score) - BOT.chance(-b.score) < 0.05, best: CHESS.uci(a.move) };
  }
  throw new Error('unknown question');
}
