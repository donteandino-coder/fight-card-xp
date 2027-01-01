// Listening and speaking. One place, because iPhones need special care:
// a fresh listener every time, one phrase at a time, and never wait for an "end" that may not come.
const TALK = (() => {
  'use strict';
  const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  let cur = null, micAt = 0, back = 0;
  // An iPhone that just used the microphone keeps talking through the little ear speaker, like a phone call, and it is quiet.
  // 'playback' sends the voice to the loud speaker, even with the ringer off. The microphone needs 'auto'.
  // Never 'play-and-record' here: on iOS 27 that leaves the microphone deaf.
  const route = (t) => { try { const a = navigator.audioSession; if (a && a.type !== t) a.type = t; } catch (e) { /* older phone */ } };
  const WHY = {
    'not-allowed': 'The microphone is off for this page. Allow it, or tap the box and use the little microphone on the keyboard.',
    'service-not-allowed': 'This phone has dictation turned off. In Settings, General, Keyboard, turn on Enable Dictation.',
    'no-speech': 'Did not hear anything. Get a little closer and try again.', network: 'No signal for listening right now. Try again, or type it.',
  };
  const hush = () => { VOZ.stop(); const s = window.speechSynthesis; speak.id = (speak.id || 0) + 1; if (s && (s.speaking || s.pending)) s.cancel(); };
  // opt: lang, quiet (ms of silence that ends it), text(t, alts), end(t, alts), err(message)
  function listen(opt) {
    stop(true); clearTimeout(back); if (Rec) { hush(); route('auto'); } if (!Rec) { opt.err('To talk, tap the box, then the little microphone on the keyboard.', 'none'); return null; }
    const r = new Rec(), me = { r }; let heard = '', alts = [], done = false, quiet = 0, cap = 0, bad = '';
    const finish = () => { if (done) return; done = true; micAt = Date.now(); clearTimeout(quiet); clearTimeout(cap); if (cur === me) cur = null; if (me.mute) return; if (!heard && bad) opt.err(WHY[bad] || 'Did not catch that. Try again, or use the little microphone on the keyboard.', bad); opt.end(heard, alts); };
    const wrap = () => { try { r.stop(); } catch (e) { /* already off */ } setTimeout(finish, 900); };
    const wait = (ms) => { clearTimeout(quiet); quiet = setTimeout(wrap, ms); };
    r.lang = opt.lang || 'en-US'; r.interimResults = true; r.continuous = !ios && !!opt.long; r.maxAlternatives = opt.alts || 1;
    r.onresult = (e) => { if (done) return; let t = ''; const A = []; for (let i = 0; i < e.results.length; i++) { t += e.results[i][0].transcript; for (let k = 0; k < e.results[i].length; k++) A.push(e.results[i][k].transcript); } if (t.trim()) { heard = t.trim(); alts = A.concat(heard); opt.text(heard, alts); } wait(opt.quiet || 1800); };
    r.onerror = (e) => { bad = e.error || 'other'; if (bad !== 'aborted') setTimeout(finish, 50); }; r.onend = finish;
    me.stop = wrap; me.kill = () => { me.mute = true; try { r.abort(); } catch (e) { /* already off */ } finish(); };
    cap = setTimeout(wrap, opt.max || 60000); quiet = setTimeout(wrap, 9000); cur = me;
    try { r.start(); } catch (e) { bad = 'start'; finish(); return null; } return me;
  }
  function stop(kill) { if (cur) { if (kill) cur.kill(); else cur.stop(); } }

  // The phone picks its own Spanish voice from the language, that is how downloaded voices work on iPhone.
  // An iPhone throws the voice away, with no error, unless it starts inside the tap itself. So the first try never waits.
  // It also drops a voice that starts right after cancel(), and it can wake up paused. Each of those is handled here.
  let last = {};
  // A recording if there is one. If it cannot play, the phone's own voice.
  function speak(text, lang, slow, then) {
    if (VOZ.way() === 'c' || !VOZ.has(text)) return robot(text, lang, slow, then);
    hush(); stop(true); clearTimeout(back); const id = speak.id; route('playback');
    VOZ.play(text, slow).then((ok) => { if (speak.id !== id || ok === null) return; if (!ok) { robot(text, lang, slow, then); return; } back = setTimeout(() => { if (!cur) route('auto'); }, 1200); last = { ok: 1, tries: 0, es: 'R' }; if (then) then(true); }); return true;
  }
  function robot(text, lang, slow, then) { VOZ.stop();
    const s = window.speechSynthesis; if (!s || !window.SpeechSynthesisUtterance) { if (then) then(false); return false; }
    stop(true); clearTimeout(back); const id = speak.id = (speak.id || 0) + 1, cut = s.speaking || s.pending, mic = Date.now() - micAt < 2500; let over = false, began = false, tries = 0;
    const fin = (ok) => { if (over || speak.id !== id) return; over = true; back = setTimeout(() => { if (!s.speaking && !cur) route('auto'); }, 1200); if (then) then(ok); };
    const make = () => { const u = new SpeechSynthesisUtterance(text); u.lang = lang || 'es-MX'; u.rate = slow ? .6 : .9; u.volume = 1; const V = s.getVoices().filter((v) => /^es/i.test(v.lang)), v = V.find((x) => /US|MX|419/.test(x.lang)) || V[0]; if (/^es/.test(u.lang) && v && (!ios || tries)) u.voice = v; const my = tries; u.onstart = () => { began = true; last = { ok: 1, tries: my, es: V.length }; }; u.onend = () => { if (my === tries) fin(began); }; u.onerror = () => { if (my === tries && began) fin(false); }; last = { ok: 0, tries: my, es: V.length }; return u; };
    const go = () => { if (over || cur || speak.id !== id) return; route('playback'); s.speak(speak.keep = make()); try { s.resume(); } catch (e) { /* not paused */ } };
    if (cut) { s.cancel(); setTimeout(go, 160); } else { if (mic) route('auto'); go(); }
    setTimeout(() => { if (began || over || cur || speak.id !== id) return; tries++; s.cancel(); setTimeout(go, 200); }, 2600); setTimeout(() => fin(began), 9000); return true;
  }
  return { hush, listen, stop, speak, robot, route, get last() { return last; }, can: !!Rec, voice: !!window.speechSynthesis, busy: () => !!cur, ios };
})();
