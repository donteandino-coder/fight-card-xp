// Where the card is saved: on this phone, and in the family database when the phones are connected (link.js).
//   db.doc(path)        get, set, merge (deep), edit (only what changed since a copy), delete, onSnapshot
//   db.collection(path) onSnapshot
const STORE = (() => {
  'use strict';
  const KEY = 'fightcard.v1';
  let mem = null; const subs = new Set();
  const plain = (x) => x && typeof x === 'object' && !Array.isArray(x);
  const copy = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
  const merge = (a, b) => { for (const k of Object.keys(b)) if (plain(b[k]) && plain(a[k])) merge(a[k], b[k]); else a[k] = b[k]; return a; };
  function read() { if (mem) return mem; try { mem = JSON.parse(localStorage.getItem(KEY) || 'null') || {}; } catch (e) { mem = {}; } return mem; }
  // Puts on top of a: whatever is different between from and to. Anything the other phone changed in the meantime stays.
  function patch(a, from, to) { for (const k of Object.keys(to)) { if (plain(to[k]) && plain(from[k]) && plain(a[k])) patch(a[k], from[k], to[k]); else if (from[k] === undefined || JSON.stringify(from[k]) !== JSON.stringify(to[k])) a[k] = to[k]; } for (const k of Object.keys(from)) if (to[k] === undefined) delete a[k]; return a; }
  let broken = false; // true when this phone refuses to save (private browsing, or full)
  function write() { try { localStorage.setItem(KEY, JSON.stringify(mem)); broken = false; } catch (e) { broken = true; } for (const f of subs) setTimeout(f, 0); }
  addEventListener('storage', (e) => { if (e.key === KEY) { mem = null; for (const f of subs) f(); } });
  const snap = (p) => { const v = read()[p]; return { id: p.split('/').pop(), exists: v !== undefined, data: () => copy(v) }; };
  function watch(f) { let on = true; const g = () => { if (on) f(); }; subs.add(g); setTimeout(g, 0); return () => { on = false; subs.delete(g); }; }
  const linked = () => typeof LINK !== 'undefined';
  // Every change goes through here, so the other phone hears about exactly what changed and nothing else.
  function change(p, next, was) { const m = read(), a = was === undefined ? m[p] : was; if (linked()) LINK.push(LINK.diff(LINK.road(p), a, next, {})); if (next === undefined) delete m[p]; else m[p] = next; write(); }
  const doc = (p) => ({
    path: p, get: async () => snap(p),
    set: async (d) => change(p, copy(d)),
    merge: async (d) => { const o = read()[p]; change(p, merge(plain(o) ? copy(o) : {}, copy(d))); }, // makes the document if it is not there yet
    edit: async (from, d) => { const now = copy(read()[p]), b = patch(plain(now) ? now : {}, from || {}, copy(d)); change(p, b); return copy(b); },
    delete: async () => change(p, undefined),
    onSnapshot: (f) => watch(() => f(snap(p))),
  });
  const collection = (p) => ({ path: p, onSnapshot: (f) => watch(() => { const n = p.split('/').length + 1, d = Object.keys(read()).filter((k) => k.startsWith(p + '/') && k.split('/').length === n).sort().map(snap); f({ docs: d, size: d.length }); }) });
  async function open(seed) {
    const m = read();
    if (!m['config/main']) { m['config/main'] = copy(seed.config); for (const k of ['tasks', 'rewards', 'places', 'shelf']) for (const [id, v] of Object.entries(seed[k] || {})) m[k + '/' + id] = copy(v); m['boss/current'] = copy(seed.boss); write(); }
    const before = copy(m); let up = typeof UPGRADE !== 'undefined' && UPGRADE.run(m, seed, RULES); if (!m['config/main'].dailyFrom) { m['config/main'].dailyFrom = RULES.dayKey(new Date()); up = true; }
    if (up) { if (linked() && LINK.who === 'his') LINK.push(delta(before, m)); write(); }
    return { doc, collection };
  }
  const delta = (a, b) => { const o = {}; for (const p of new Set([...Object.keys(a), ...Object.keys(b)])) LINK.diff(LINK.road(p), a[p], b[p], o); return o; };
  // What link.js needs from here.
  const wire = { all: () => copy(read()), note: (p, v) => doc(p).set(v), take(now, own, same) { const m = read(); let any = false; for (const p of Object.keys(m)) if (!own.test(p) && now[p] === undefined) { delete m[p]; any = true; } for (const p of Object.keys(now)) if (!own.test(p) && !same(m[p], now[p])) { m[p] = now[p]; any = true; } if (any) write(); } };
  const dump = () => JSON.stringify({ app: 'fight-card-xp', saved: new Date().toISOString(), data: read() }, null, 1);
  function restore(text) { const j = JSON.parse(text); if (!j || j.app !== 'fight-card-xp' || !plain(j.data) || !j.data['config/main']) throw new Error('not a backup'); const was = copy(read()); mem = j.data; if (typeof UPGRADE !== 'undefined') UPGRADE.run(mem, SEED, RULES); if (linked()) LINK.push(delta(was, mem)); write(); }
  return { open, dump, restore, wire, get broken() { return broken; } };
})();
