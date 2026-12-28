// The end-of-round alert. A phone will not let a web page set an alarm, but it keeps playing sound with the screen locked.
// So the round plays a silent track with the bell recorded at the 20-minute mark. Where banners are allowed, one shows too.
const RING = (() => {
  'use strict';
  const MARK = 20 * 60000; const app = window.NATIVE; let set = false, a = null, at = 0, title = '', timer = 0, lock = null, on = false;
  const el = () => { if (!a) { a = new Audio('round20.mp3'); a.preload = 'auto'; a.setAttribute('playsinline', ''); } return a; };
  const playing = () => (app ? set : !!a && !a.paused && !a.ended);
  async function awake() { try { if (on && navigator.wakeLock && !document.hidden) lock = await navigator.wakeLock.request('screen'); } catch (e) { /* the screen may sleep, the track still plays */ } }
  // Line the track up with the clock. Safe to call again and again.
  async function sync() {
    if (app) return set; if (!on) return false; const t = (Date.now() - at) / 1000, s = el(); if (t > MARK / 1000 + 33) return false;
    try { if (s.paused || Math.abs(s.currentTime - t) > 1.5) { const p = s.play(); s.currentTime = t; await p; if (Math.abs(s.currentTime - t) > 1.5) s.currentTime = (Date.now() - at) / 1000; } return true; } catch (e) { return false; }
  }
  async function banner() {
    try { if (!('Notification' in window) || Notification.permission !== 'granted' || !navigator.serviceWorker) return; const r = await navigator.serviceWorker.ready; await r.showNotification("That's 20 minutes", { body: 'Finish the chapter you are on, then tell the app.', tag: 'round', icon: 'icon-192.png' }); } catch (e) { /* no banner on this phone */ }
  }
  function arm() { clearTimeout(timer); const left = at + MARK - Date.now(); if (on && left > 0) timer = setTimeout(() => { if (on) banner(); }, left); }
  // Call from a tap. startedAt is when the round began.
  function start(startedAt, name) {
    at = startedAt; title = name || ''; on = true;
    // In the iPhone app the phone itself rings, locked or not. No silent track needed.
    if (app) { awake(); const left = (at + MARK - Date.now()) / 1000; set = left > 0; if (set) app.ring('round', { in: left, title: "That's 20 minutes", body: 'Finish the chapter you are on, then tell the app.', now: true }).then((ok) => { set = !!ok; if (ok && typeof LIGHTS !== 'undefined') LIGHTS.plan(); }, () => { set = false; }); return; }
    sync(); awake(); arm();
    try { if (navigator.serviceWorker) navigator.serviceWorker.register('sw.js').catch(() => {}); if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {}); } catch (e) { /* fine without */ }
    try { if (navigator.mediaSession) navigator.mediaSession.metadata = new MediaMetadata({ title: 'Reading round', artist: title, artwork: [{ src: 'icon-512.png', sizes: '512x512', type: 'image/png' }] }); } catch (e) { /* fine without */ }
  }
  function stop() { on = false; if (app) { app.unring('round'); set = false; } clearTimeout(timer); if (a) { a.pause(); } if (lock) { lock.release().catch(() => {}); lock = null; } }
  document.addEventListener('visibilitychange', () => { if (on && !document.hidden) { sync(); awake(); } });
  return { MARK, start, stop, sync, playing, get on() { return on; }, get time() { return a ? a.currentTime : 0; }, test: () => start(Date.now() - MARK + 30000, 'Bell test') };
})();
