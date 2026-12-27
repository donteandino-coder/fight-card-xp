// The sparring partner thinks here, away from the screen, so the phone never freezes.
importScripts('chess-core.js', 'chess-bot.js', 'chess-brain.js');
onmessage = (e) => {
  const q = e.data;
  try { postMessage(Object.assign({ id: q.id }, BRAIN(q, (t) => postMessage({ id: q.id, tick: t })))); } catch (err) { postMessage({ id: q.id, error: String((err && err.message) || err) }); }
};
