// Where the card is saved. Today: this phone. Later: the family database, with the same four calls.
//   db.doc(path)        get, set, merge (deep), delete, onSnapshot
//   db.collection(path) onSnapshot
const STORE = (() => {
  'use strict';
  const KEY = 'fightcard.v1';
  let mem = null; const subs = new Set();
  const plain = (x) => x && typeof x === 'object' && !Array.isArray(x);
  const copy = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
  const merge = (a, b) => { for (const k of Object.keys(b)) if (plain(b[k]) && plain(a[k])) merge(a[k], b[k]); else a[k] = b[k]; return a; };
  function read() { if (mem) return mem; try { mem = JSON.parse(localStorage.getItem(KEY) || 'null') || {}; } catch (e) { mem = {}; } return mem; }
  let broken = false; // true when this phone refuses to save (private browsing, or full)
  function write() { try { localStorage.setItem(KEY, JSON.stringify(mem)); broken = false; } catch (e) { broken = true; } for (const f of subs) setTimeout(f, 0); }
  addEventListener('storage', (e) => { if (e.key === KEY) { mem = null; for (const f of subs) f(); } });
  const snap = (p) => { const v = read()[p]; return { id: p.split('/').pop(), exists: v !== undefined, data: () => copy(v) }; };
  function watch(f) { let on = true; const g = () => { if (on) f(); }; subs.add(g); setTimeout(g, 0); return () => { on = false; subs.delete(g); }; }
  const doc = (p) => ({
    path: p, get: async () => snap(p),
    set: async (d) => { read()[p] = copy(d); write(); },
    merge: async (d) => { const m = read(); m[p] = merge(plain(m[p]) ? m[p] : {}, copy(d)); write(); }, // makes the document if it is not there yet
    delete: async () => { delete read()[p]; write(); },
    onSnapshot: (f) => watch(() => f(snap(p))),
  });
  const collection = (p) => ({ path: p, onSnapshot: (f) => watch(() => { const n = p.split('/').length + 1, d = Object.keys(read()).filter((k) => k.startsWith(p + '/') && k.split('/').length === n).sort().map(snap); f({ docs: d, size: d.length }); }) });
  async function open(seed) {
    const m = read();
    if (!m['config/main']) { m['config/main'] = copy(seed.config); for (const k of ['tasks', 'rewards', 'places', 'shelf']) for (const [id, v] of Object.entries(seed[k] || {})) m[k + '/' + id] = copy(v); m['boss/current'] = copy(seed.boss); write(); }
    if (typeof UPGRADE !== 'undefined' && UPGRADE.run(m, seed, RULES)) write(); if (!m['config/main'].dailyFrom) { m['config/main'].dailyFrom = RULES.dayKey(new Date()); write(); }
    return { doc, collection };
  }
  const dump = () => JSON.stringify({ app: 'fight-card-xp', saved: new Date().toISOString(), data: read() }, null, 1);
  function restore(text) { const j = JSON.parse(text); if (!j || j.app !== 'fight-card-xp' || !plain(j.data) || !j.data['config/main']) throw new Error('not a backup'); mem = j.data; if (typeof UPGRADE !== 'undefined') UPGRADE.run(mem, SEED, RULES); write(); }
  return { open, dump, restore, get broken() { return broken; } };
})();
