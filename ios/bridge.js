// Runs before the app's own code. Puts the iPhone's features where a web page would look for them, so the app itself hardly changes.
(() => {
  'use strict';
  const ask = (what, more) => window.webkit.messageHandlers.phone.postMessage(Object.assign({ do: what }, more || {})), KEYS = () => Object.keys(localStorage).filter((k) => k.startsWith('fightcard.')), set = (o, k, v) => Object.defineProperty(o, k, { value: v, configurable: true });
  // If iOS ever clears the web storage, the second copy puts the card back.
  const S = window.__saved; delete window.__saved; try { if (S && !localStorage.getItem('fightcard.v1')) { for (const k of Object.keys(S)) localStorage.setItem(k, S[k]); window.__brought = true; } } catch (e) { /* no storage at all */ }
  let last = ''; const keep = () => { try { const o = {}; for (const k of KEYS()) o[k] = localStorage.getItem(k); const s = JSON.stringify(o); if (o['fightcard.v1'] && s !== last) { last = s; return ask('keep', { all: o }); } } catch (e) { /* next time */ } };
  setInterval(keep, 20000); document.addEventListener('visibilitychange', () => { if (document.hidden) keep(); });

  set(navigator, 'geolocation', { getCurrentPosition(ok, no) { ask('where').then((g) => { if (g && g.code) no({ code: g.code === 4 ? 1 : g.code, precise: g.code === 4 }); else ok({ coords: { latitude: g.lat, longitude: g.lng, accuracy: g.acc } }); }, () => no && no({ code: 2 })); } });
  set(navigator, 'wakeLock', { request: async () => { await ask('awake', { on: true }); return { release: () => ask('awake', { on: false }) }; } });
  set(navigator, 'clipboard', { writeText: (text) => ask('copy', { text: String(text) }) });
  set(navigator, 'canShare', () => true);
  set(navigator, 'share', async (d) => { const f = d.files[0]; if (!(await ask('share', { name: f.name, text: await f.text() }))) throw Object.assign(new Error('closed'), { name: 'AbortError' }); });
  set(navigator, 'serviceWorker', undefined);

  let cur = null; class Ears {
    constructor() { this.lang = 'en-US'; }
    start() { if (cur) cur.abort(); cur = this; ask('listen', { lang: this.lang, hints: this.hints || [] }).then((r) => { if (cur !== this) return; if (r.error) { cur = null; if (this.onerror) this.onerror({ error: r.error }); if (this.onend) this.onend(); } }, () => { if (cur === this) { cur = null; if (this.onerror) this.onerror({ error: 'other' }); if (this.onend) this.onend(); } }); }
    stop() { if (cur === this) ask('hush'); }
    abort() { if (cur === this) { cur = null; ask('hush', { cancel: true }); } }
  }
  window.SpeechRecognition = window.webkitSpeechRecognition = Ears;
  window.NATIVE = {
    v: 1, ask, keep, brought: !!window.__brought,
    ring: (id, o) => ask('ring', Object.assign({ id }, o)), unring: (...ids) => ask('unring', { ids }), rings: () => ask('rings'),
    heard(name, v) { const c = cur; if (!c) return; if (name === 'words') { const r = v.all.map((t) => ({ transcript: t, confidence: 1 })); r.isFinal = v.final; if (c.onresult) c.onresult({ results: [r], resultIndex: 0 }); } else { cur = null; if (v.error && c.onerror) c.onerror({ error: v.error }); if (c.onend) c.onend(); } },
  };
})();
