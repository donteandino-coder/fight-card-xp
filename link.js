// Keeps two phones on the same card through one private family database.
// No library: plain web requests out, one live line in. Works offline: changes wait in a list and go out later.
// The address and key in link-set.js only say which database. The family password is what opens it.
const LINK = (() => {
  'use strict';
  const ME = 'fightcard.link', OUT = 'fightcard.out', OLD = 'fightcard.before', LOCAL = /^places\//; // where he lives and goes to school never leaves his phone
  const plain = (x) => x && typeof x === 'object' && !Array.isArray(x), get = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }, keep = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* this visit only */ } };
  const same = (a, b) => { if (a === b) return true; if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false; const x = Object.keys(a), y = Object.keys(b); return x.length === y.length && x.every((k) => k in b && same(a[k], b[k])); };

  /* ---------- how things are written down ---------- */
  // The database cannot hold lists, empty things, or some letters in a name. These put them in and take them out unchanged.
  const enc = (k) => String(k).replace(/[~.$#[\]/\x00-\x1f\x7f]/g, (c) => '~' + c.charCodeAt(0).toString(16).padStart(2, '0')), dec = (k) => k.replace(/~([0-9a-f]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
  const leaf = (v) => (v === null || typeof v === 'object' ? '~j:' + JSON.stringify(v) : typeof v === 'string' && v[0] === '~' ? '~s:' + v : v);
  const unleaf = (v) => { if (typeof v !== 'string' || v[0] !== '~') return v; if (v.startsWith('~j:')) { try { return JSON.parse(v.slice(3)); } catch (e) { return null; } } return v.startsWith('~s:') ? v.slice(3) : v; };
  function thaw(v) { if (Array.isArray(v)) v = Object.fromEntries(v.map((x, i) => [i, x]).filter(([, x]) => x !== null && x !== undefined)); if (!plain(v)) return unleaf(v); const o = {}; for (const k of Object.keys(v)) o[dec(k)] = thaw(v[k]); return o; }
  // What changed between two copies, as small pieces: { 'days/2026-12-28/entries/e1/status': 'approved' }
  function diff(at, a, b, out) {
    if (b === undefined) { if (a !== undefined) out[at] = null; return out; }
    if (plain(b) && Object.keys(b).length) { const w = plain(a) && Object.keys(a).length ? a : null; for (const k of Object.keys(b)) if (b[k] !== undefined) diff(at + '/' + enc(k), w ? w[k] : undefined, b[k], out); if (w) for (const k of Object.keys(w)) if (b[k] === undefined) out[at + '/' + enc(k)] = null; return out; }
    if (a === undefined || !same(a, b)) out[at] = leaf(b); return out;
  }
  const road = (p) => p.split('/').map(enc).join('/');
  function plant(tree, path, v) { // puts one piece in a tree the way the database does
    const L = path.split('/').filter(Boolean); if (!L.length) return v === null ? {} : v; let t = tree, i = 0; const up = [];
    for (; i < L.length - 1; i++) { let n = t[L[i]]; if (Array.isArray(n)) n = t[L[i]] = Object.fromEntries(n.map((x, j) => [j, x]).filter(([, x]) => x != null)); if (!plain(n)) { if (v === null) return tree; n = t[L[i]] = {}; } up.push([t, L[i]]); t = n; }
    if (v === null) { delete t[L[i]]; for (const [q, k] of up.reverse()) if (plain(q[k]) && !Object.keys(q[k]).length) delete q[k]; else break; } else t[L[i]] = v; return tree;
  }

  /* ---------- state ---------- */
  let me = get(ME), out = get(OUT) || [], cfg = null, api = null, tok = '', till = 0, remote = null, line = null, wait = 0, beat = 0, sending = false, gone = [], say = new Set(), state = 'off', tries = 0, busy_ = null;
  const tell = (s) => { if (s === state) return; state = s; for (const f of say) f(); }, saveOut = () => keep(OUT, out.length ? out : null), url = (p, q) => cfg.db + '/fam/main/' + p + '.json?' + (q || '') + 'auth=' + encodeURIComponent(tok);
  const oops = (code) => Object.assign(new Error(code), { code });
  async function call(u, body, form) {
    let r; try { r = await fetch(u, { method: 'POST', headers: { 'content-type': form ? 'application/x-www-form-urlencoded' : 'application/json' }, body: form ? body : JSON.stringify(body) }); } catch (e) { throw oops('offline'); }
    const j = await r.json().catch(() => ({})); if (!r.ok) throw oops(String((j.error && j.error.message) || r.status).split(/[ :]/)[0]); return j;
  }
  async function token(force) {
    if (tok && !force && Date.now() < till) return tok; if (busy_) return busy_;
    busy_ = (async () => { const j = await call(cfg.token + '?key=' + cfg.key, 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(me.pass), true); tok = j.id_token; till = Date.now() + (Number(j.expires_in) - 300) * 1000; if (j.refresh_token && me && j.refresh_token !== me.pass) { me.pass = j.refresh_token; keep(ME, me); } return tok; })();
    try { return await busy_; } catch (e) { if (/TOKEN_EXPIRED|USER_DISABLED|USER_NOT_FOUND|INVALID_REFRESH_TOKEN|INVALID_GRANT/.test(e.code)) { if (me) { me.stop = true; keep(ME, me); } tell('out'); } throw e; } finally { busy_ = null; }
  }

  /* ---------- sending ---------- */
  const over = (a, b) => a === b || b.startsWith(a + '/');
  function push(piece) { // called by the store with every change made on this phone
    if (!me) return; const L = Object.keys(piece).filter((p) => !LOCAL.test(p)); if (!L.length) return;
    for (const p of L) {
      let b = out[out.length - 1]; if (!b || b.going || Object.keys(b.d).length >= 300 || Object.keys(b.d).some((q) => q !== p && over(q, p))) { b = { d: {} }; out.push(b); }
      for (const q of Object.keys(b.d)) if (over(p, q)) delete b.d[q]; b.d[p] = piece[p];
    } saveOut(); send();
  }
  async function send() {
    if (sending || !out.length || !me || me.stop || !api || me.hold) return; sending = true;
    try {
      while (out.length && me && !me.hold) {
        const b = out[0]; b.going = true; await token(); let r; try { r = await fetch(url('d', 'print=silent&'), { method: 'PATCH', body: JSON.stringify(b.d) }); } catch (e) { throw oops('offline'); }
        if (r.status === 401 || r.status === 403) { if (b.again) throw oops('denied'); b.again = true; await token(true); continue; }
        if (r.status >= 500 || r.status === 429) throw oops('offline'); if (!r.ok) console.warn('A change was refused', r.status);
        out.shift(); saveOut(); gone.push(b); setTimeout(() => { gone = gone.filter((x) => x !== b); settle(); }, 4000); tries = 0;
      }
      if (line && line.readyState === 1) tell('on');
    } catch (e) { for (const b of out) { delete b.going; delete b.again; } saveOut(); if (state !== 'out') tell('wait'); clearTimeout(send.t); send.t = setTimeout(send, Math.min(60000, 3000 * 2 ** Math.min(5, tries++))); } finally { sending = false; }
  }

  /* ---------- listening ---------- */
  const EMPTY = {};
  function settle(only) { // the family copy, plus whatever this phone has not sent yet, is what goes on the screen
    if (!remote || !api) return; const t = JSON.parse(JSON.stringify(remote)); for (const b of gone.concat(out)) for (const p of Object.keys(b.d)) plant(t, p, b.d[p]);
    const now = {}; for (const c of Object.keys(t)) { if (!plain(t[c]) && !Array.isArray(t[c])) continue; for (const [id, v] of Object.entries(t[c])) if (v !== null && v !== undefined) now[dec(c) + '/' + dec(id)] = thaw(v); }
    if (!now['config/main']) return; api.take(now, LOCAL, same);
  }
  function hear(kind, e) {
    beat = Date.now(); let j; try { j = JSON.parse(e.data); } catch (x) { return; } if (!j) return; const at = String(j.path || '/').replace(/^\/+/, '');
    if (kind === 'put') { if (!at) remote = plain(j.data) ? j.data : {}; else if (remote) plant(remote, at, j.data); } else if (remote && plain(j.data)) for (const k of Object.keys(j.data)) plant(remote, (at ? at + '/' : '') + k.replace(/^\/+/, ''), j.data[k]);
    settle(); if (!out.length) tell('on'); if (kind === 'put' && !at) seen();
  }
  function drop() { if (line) { line.onerror = null; line.close(); line = null; } }
  async function listen() {
    clearTimeout(wait); drop(); if (!me || me.stop || me.hold || !api) return; if (state !== 'on') tell('wait');
    try { await token(); } catch (e) { if (me && !me.stop) again(); return; } if (!me || line) return;
    const L = line = new EventSource(url('d')); beat = Date.now(); L.addEventListener('put', (e) => hear('put', e)); L.addEventListener('patch', (e) => hear('patch', e)); L.addEventListener('keep-alive', () => { beat = Date.now(); });
    L.onopen = () => { tries = 0; beat = Date.now(); send(); }; const redo = (f) => () => { if (line !== L) return; if (f) till = 0; drop(); tell('wait'); again(); }; L.addEventListener('auth_revoked', redo(true)); L.addEventListener('cancel', redo(true)); L.onerror = redo(true);
  }
  const again = () => { clearTimeout(wait); wait = setTimeout(listen, Math.min(60000, 1500 * 2 ** Math.min(5, tries++))); };
  let last = 0; const seen = () => { if (me && Date.now() - last > 3e5) { last = Date.now(); const who = me.who, put = (x) => api.note('seen/' + who, Object.assign({ at: last, v: cfg.v }, x)); put({}); zone().then((x) => { if (x.off || x.tz) put(x); }); } };
  // Lights-out, check-in hours and the reading clock all trust the phone's clock. This tells Dad if it was moved.
  async function zone() { const x = {}; try { const z = Intl.DateTimeFormat().resolvedOptions().timeZone; if (z && z !== 'America/New_York' && z !== 'US/Eastern') x.tz = z; } catch (e) { /* fine */ } if (!window.NATIVE) try { const r = await fetch('app.webmanifest?t=' + Date.now(), { method: 'HEAD', cache: 'no-store' }), d = Date.parse(r.headers.get('date') || ''); if (d) { const m = Math.round((Date.now() - d) / 6e4); if (Math.abs(m) >= 10) x.off = m; } } catch (e) { /* offline */ } return x; }
  function wake() { if (!me || me.stop || document.hidden) return; if (!line || line.readyState !== 1 || Date.now() - beat > 75000) { tries = 0; listen(); } send(); }

  /* ---------- joining ---------- */
  // First one in makes the password. After that it only opens for that password.
  async function enter(password, make) {
    const b = { email: cfg.mail, password, returnSecureToken: true }; const j = await call(cfg.auth + (make ? ':signUp' : ':signInWithPassword') + '?key=' + cfg.key, b); tok = j.idToken; till = Date.now() + (Number(j.expiresIn) - 300) * 1000; return j.refreshToken;
  }
  async function look() { // is there a card in the family account yet, and how far along is it?
    let r; try { r = await fetch(url('d')); } catch (e) { throw oops('offline'); } if (!r.ok) throw oops(r.status === 401 || r.status === 403 ? 'denied' : 'offline'); const v = thaw((await r.json()) || {}); if (!v.config || !v.config.main) return null; let xp = 0, last = '';
    for (const [k, d] of Object.entries(v.days || {})) { if (Object.keys(d.entries || {}).length && k > last) last = k; for (const e of Object.values(d.entries || {})) if (e && e.status === 'approved' && e.kind !== 'redeem') xp += Number(e.xp) || 0; } return { xp, last, pin: v.config.main.pin || '' };
  }
  // who: 'his' or 'dad'. use: 'phone' sends this phone's card up, 'family' takes the one already there.
  async function join(pass, who, use) {
    const all = api.all(); keep(OLD, { at: Date.now(), data: all }); out = []; saveOut(); remote = null; gone = []; me = { pass, who, hold: true }; keep(ME, me);
    if (use === 'phone') {
      const tree = {}; for (const [p, v] of Object.entries(all)) if (!LOCAL.test(p)) { const o = diff(road(p), undefined, v, {}); for (const k of Object.keys(o)) plant(tree, k, o[k]); }
      let r; try { r = await fetch(url('d', 'print=silent&'), { method: 'PUT', body: JSON.stringify(tree) }); } catch (e) { me = null; keep(ME, null); throw oops('offline'); } if (!r.ok) { me = null; keep(ME, null); throw oops('denied'); }
    } else out = [];
    delete me.hold; keep(ME, me); saveOut(); tries = 0; await new Promise((ok, no) => { const t = setTimeout(() => { say.delete(f); no(oops('offline')); }, 20000), f = () => { if (remote) { clearTimeout(t); say.delete(f); ok(); } }; say.add(f); listen(); const i = setInterval(() => { if (remote) { clearInterval(i); f(); } }, 100); setTimeout(() => clearInterval(i), 20500); });
  }
  function leave() { me = null; keep(ME, null); out = []; saveOut(); drop(); remote = null; tok = ''; tell('off'); }

  function start(settings, store) {
    cfg = settings; api = store; if (!cfg || !cfg.key) return; if (me && me.hold) { me = null; keep(ME, null); } for (const b of out) { delete b.going; delete b.again; } if (me && me.stop) tell('out');
    document.addEventListener('visibilitychange', wake); addEventListener('online', wake); addEventListener('pageshow', wake); setInterval(wake, 30000); if (me) listen();
  }
  return { start, push, enter, look, join, leave, diff, road, same, thaw, plant, enc, on: (f) => { say.add(f); return () => say.delete(f); }, get ready() { return !!(cfg && cfg.key); }, get who() { return me ? me.who : ''; }, get state() { return state; }, get waiting() { return out.reduce((n, b) => n + Object.keys(b.d).length, 0); } };
})();
if (typeof module !== 'undefined') module.exports = LINK;
