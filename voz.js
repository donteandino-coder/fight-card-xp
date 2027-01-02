// Spanish recorded ahead of time, played the same way as the bell. The phone's own robot voice is only the backup.
// voz-NN.mp3 holds one lesson: small recordings back to back. VOZ_AT says where each phrase starts.
const VOZ = (() => {
  'use strict';
  const AT = typeof VOZ_AT === 'undefined' ? {} : VOZ_AT, V = typeof VOZ_V === 'undefined' ? 0 : VOZ_V, packs = {}, bufs = new Map();
  const key = (t) => String(t).replace(/[¿?¡!.,;]/g, '').replace(/\s+/g, ' ').trim();
  let ctx = null, src = null, el_ = null, id = 0, url = '', last = {};
  const way = () => { try { return localStorage.getItem('fightcard.voz') || 'a'; } catch (e) { return 'a'; } };
  const setWay = (w) => { try { localStorage.setItem('fightcard.voz', w); } catch (e) { /* private window */ } };
  // One sound engine for the bell and the voice. After a call or the microphone an iPhone can leave it stuck, so a stuck one is replaced.
  function engine(fresh) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; if (fresh && ctx) { try { ctx.close(); } catch (e) { /* already shut */ } ctx = null; } if (!ctx || ctx.state === 'closed') { ctx = new A(); bufs.clear(); } if (ctx.state !== 'running') { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); } return ctx; }
  const pack = (n) => packs[n] || (packs[n] = fetch('voz-' + String(n).padStart(2, '0') + '.mp3?v=' + V).then((r) => { if (!r.ok) throw new Error('pack'); return r.arrayBuffer(); }).catch((e) => { delete packs[n]; throw e; }));
  const cut = async (k, slow) => { const a = AT[k], b = await pack(a[0]), o = slow ? 3 : 1; return b.slice(a[o], a[o] + a[o + 1]); };
  const decode = (c, b) => new Promise((ok, no) => { const p = c.decodeAudioData(b, ok, no); if (p && p.then) p.then(ok, no); });
  const has = (t) => !!AT[key(t)];
  const load = (L) => { for (const t of L) { const a = AT[key(t)]; if (a) pack(a[0]).catch(() => {}); } };
  function stop() { id++; if (src) { try { src.onended = null; src.stop(); } catch (e) { /* done */ } src = null; } if (el_) { el_.onended = null; el_.pause(); } }
  const nap = (ms) => new Promise((r) => setTimeout(r, ms));
  // Way a: the sound engine, like the bell. Way b: a plain audio player. Each says true only if sound really ran.
  async function engineWay(k, slow, me) {
    let c = engine(); if (!c) return false; const n = k + (slow ? '|s' : ''); let b = bufs.get(n); if (!b) { b = await decode(c, await cut(k, slow)); if (me !== id) return null; bufs.set(n, b); if (bufs.size > 60) bufs.delete(bufs.keys().next().value); }
    if (c.state !== 'running') { await Promise.race([Promise.resolve(c.resume()).catch(() => {}), nap(350)]); if (me !== id) return null; }
    if (c.state !== 'running') { c = engine(true); await Promise.race([Promise.resolve(c.resume()).catch(() => {}), nap(350)]); if (me !== id) return null; if (c.state !== 'running') return false; b = await decode(c, await cut(k, slow)); if (me !== id) return null; }
    const s = c.createBufferSource(), t0 = c.currentTime; s.buffer = b; s.connect(c.destination); src = s; const end = new Promise((r) => { s.onended = r; }); s.start(); await nap(250); if (me !== id) return null; if (c.currentTime <= t0) return false; await Promise.race([end, nap(b.duration * 1000 + 1200)]); return me === id ? true : null;
  }
  async function playerWay(k, slow, me) {
    el_ = el_ || new Audio(); el_.setAttribute('playsinline', ''); const b = await cut(k, slow); if (me !== id) return null; if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(new Blob([b], { type: 'audio/mpeg' })); el_.src = url; const end = new Promise((r) => { el_.onended = r; el_.onerror = r; }); await el_.play(); if (me !== id) return null; await Promise.race([end, nap(12000)]); return me === id ? el_.currentTime > 0 : null;
  }
  // true: it played. false: it could not, use the backup. null: something newer took over.
  async function play(text, slow, only) {
    stop(); const me = id, k = key(text); if (!AT[k]) return false; const W = only ? [only] : way() === 'b' ? ['b', 'a'] : ['a', 'b']; engine();
    for (const w of W) { let r = false, why = ''; try { r = await (w === 'a' ? engineWay : playerWay)(k, slow, me); } catch (e) { why = (e && (e.name || e.message)) || 'x'; } if (me !== id || r === null) return null; last = { way: w, ok: r, why, st: ctx ? ctx.state : '-' }; if (r) return true; }
    return false;
  }
  return { credit: typeof VOZ_CREDIT === 'undefined' ? '' : VOZ_CREDIT, key, has, load, play, stop, engine, way, setWay, get last() { return last; } };
})();
