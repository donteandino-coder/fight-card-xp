// Runs only in the test build, on a pretend iPhone. go says which screen to leave open for the picture.
const o = [], ok = (t, x, m) => o.push((x ? 'ok    ' : 'FAIL  ') + t + (x ? '' : '  ' + JSON.stringify(m))), nap = (ms) => new Promise((r) => setTimeout(r, ms)), T = async (t, f, ms) => { try { const v = await Promise.race([f(), nap(ms || 15000).then(() => { throw new Error('too slow'); })]); ok(t, v === true, v); } catch (e) { ok(t, false, String(e && (e.message || e.code) || e)); } };
for (let i = 0; i < 80 && !(window.APP_READY || (typeof APP !== 'undefined' && APP.S && APP.S.sum)); i++) await nap(100);
await T('app starts', async () => !!APP.S.sum);
await T('address is its own', async () => location.origin + '' === 'fightcard://app' || location.href.startsWith('fightcard://app/') || location.href);
await T('fonts load', async () => { await document.fonts.load('20px Anton'); return [...document.fonts].some((f) => f.status === 'loaded'); });
await T('saves', async () => { await APP.S.db.doc('gym/main').merge({ probe: 1 }); return !!localStorage.getItem('fightcard.v1'); });
await T('chess partner answers', async () => new Promise((ok_, no) => { const w = new Worker('chess-worker.js'); w.onerror = (e) => no(new Error('worker ' + (e.message || ''))); w.onmessage = () => { ok_(true); w.terminate(); }; w.postMessage({ do: 'play', id: 1, fen: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1', start: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', moves: ['e2e4'], rating: 800 }); }), 20000);
await T('finds the phone', async () => { const g = await APP.where(); return Math.abs(g.lat - 40.7128) < .01 && Math.abs(g.lng + 74.006) < .01 && g.acc < 200 || g; }, 20000);
await T('0.1 mile rule on a real reading', async () => { const g = await APP.where(), a = SPOTS.near(g, { lat: 40.7128, lng: -74.006 }), b = SPOTS.near(g, { lat: 40.7148, lng: -74.006 }); return a.ok && !b.ok || [a, b]; }, 20000);
await T('address lookup', async () => { const L = await SPOTS.find('851 Grand Concourse, Bronx'); return /851 Grand Concourse/i.test(L[0].name) || L; });
await T('reaches the family account, locked', async () => { const e = await LINK.look().then(() => 'OPEN', (x) => x.code); return e === 'denied' || e; });
await T('sign-in answers', async () => { const e = await LINK.enter('', false).then(() => 'IN', (x) => x.code); return e === 'MISSING_PASSWORD' || e; });
await T('can listen', async () => TALK.can === true && 'start' in new window.webkitSpeechRecognition());
await T('has a Spanish voice', async () => { for (let i = 0; i < 20 && !speechSynthesis.getVoices().length; i++) await nap(200); const n = speechSynthesis.getVoices().filter((v) => /^es/i.test(v.lang)).length; return n > 0 || 'no Spanish voice here'; });
await T('bell is set for a locked phone', async () => { RING.start(Date.now(), 'Test book'); await nap(1200); const L = await NATIVE.rings(); RING.stop(); await nap(400); const M = await NATIVE.rings(); return L.includes('round') && !M.includes('round') || [L, M]; });
await T('bedtime reminder is set for all seven nights', async () => { LIGHTS.plan(); await nap(900); const L = (await NATIVE.rings()).filter((x) => x.startsWith('bed')); return L.length === 7 || L; });
await T('second copy is written', async () => (await NATIVE.keep()) !== null);
o.push('screen ' + innerWidth + ' by ' + innerHeight + ', wide ' + document.documentElement.scrollWidth + ', top ' + getComputedStyle(document.documentElement).getPropertyValue('--none') + ', brought back ' + NATIVE.brought);
document.getElementById('sheet').hidden || UI.close();
if (/^tab:/.test(go)) { const t = go.slice(4); if (STUDIO && t !== 'first') { await APP.S.db.doc('fighter/main').merge({ met: 1 }); } if (t !== 'first') APP.go(t); await nap(900); scrollTo(0, 0); }
return o.join('\n');
