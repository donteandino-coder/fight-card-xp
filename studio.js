// The studio: he answers out loud, and what he says changes the app right there on the screen.
// Everything is worked out on the phone from the words. Taps do the same job, so nobody has to talk.
const STUDIO = (() => {
  'use strict';
  const { $, el, btn, toast, rid, head } = UI, F = FIGHTER, A = () => APP, S = () => APP.S;

  /* ---------- reading what he said ---------- */
  const HUE = { red: 0, blue: 1, green: 2, purple: 3, orange: 4, white: 5, black: 6, gray: 7, grey: 7, silver: 7, gold: 8, yellow: 8, brown: 9, pink: 3, maroon: 0, navy: 1 };
  const G = ['#BF2018', '#1B4B9C', '#1C6E37', '#6B2D8C', '#E06A00', '#FFFFFF'], T = ['#BF2018', '#1B4B9C', '#1C6E37', '#6B2D8C', '#E06A00', '#F2EFE6', '#17130C', '#8C939E', '#E8B23A', '#74462A'], C = [null, '#6E93C8', '#2F8F5B', '#8A5BB5', '#E06A00', null, '#2F2F3A', '#8C939E'], H = ['#BF2018', '#1B4B9C', null, null, null, null, '#17130C', null, '#D9A441', '#4A2A17'], W = ['#7A2E2A', '#31557F', '#2D5B45', '#4B3A6B', null, null, null, null, null, '#6B5A3E'];
  const TYPE = [['robot', /\b(robots?|androids?|machine|cyborg|mech)\b/], ['dino', /\b(dinos?|dinosaurs?|t-?rex|trex|raptor|dragons?|lizard|godzilla|crocodile|alligator)\b/], ['cat', /\b(cats?|lions?|tigers?|panthers?|leopards?|cheetahs?|jaguars?|cougar|puma)\b/], ['shark', /\b(sharks?|fish|megalodon|whale)\b/], ['kid', /\b(boy|girl|kid|human|person|man|woman|guy|dude|boxer|teenager|like me|looks like me)\b/]];
  const HAIR = [['fade', /\bfade\b/], ['curls', /\b(curls?|curly|afro)\b/], ['twists', /\b(twists?|locs?|dreads?|dreadlocks|braids?|cornrows)\b/], ['flat', /\bflat ?top\b/], ['spikes', /\b(spikes?|spiky|mohawk)\b/], ['long', /\blong hair\b/], ['waves', /\b(waves?|wavy|buzz ?cut)\b/], ['none', /\b(bald|no hair)\b/]];
  const FACE = [['smile', /\b(smil\w*|happy|funny|nice|friendly|kind)\b/], ['stone', /\b(calm|quiet|serious|chill|cool|focused)\b/], ['ready', /\b(mean|angry|mad|tough|fierce|scary)\b/]];
  const POW = [['fire', /\b(fire|flames?|burn\w*|hot|lava|explo\w+)\b/], ['ice', /\b(ice|icy|freez\w*|frozen|cold|snow)\b/], ['bolt', /\b(lightning|thunder|electric\w*|shock\w*|speed|fast|quick|flash)\b/], ['shadow', /\b(shadows?|dark\w*|ninja|invisible|smoke|teleport\w*|ghost)\b/], ['water', /\b(water|waves?|splash|ocean|tsunami)\b/], ['star', /\b(stars?|space|magic|power|light|laser|cosmic|super)\b/]];
  const ITEM = [['dog', /\b(dogs?|puppy|puppies|pet|pitbull)\b/], ['speaker', /\b(music|speakers?|stereo|songs?|dj|radio)\b/], ['arcade', /\b(arcade|video ?games?|games?|console|playstation|ps5|xbox|tv|computer|pc)\b/], ['hoop', /\b(basketball|hoops?|rim|ball)\b/], ['snacks', /\b(snacks?|food|candy|chips|soda|drinks?|vending|fridge|pizza)\b/], ['tank', /\b(fish|aquarium|tank|turtle)\b/], ['neon', /\b(neon|signs?|lights?|led)\b/], ['couch', /\b(couch|sofa|chairs?|bed|bean ?bag)\b/]];
  const STYLE = [['queen', /\b(queen|aggressive|attack\w*)\b/], ['pawns', /\b(pawns?|slow|push\w*)\b/], ['trades', /\b(trad\w+|swap\w*|captur\w+|tak\w+ everything)\b/], ['checks', /\b(checks?|king|hunt\w*)\b/], ['knights', /\b(knights?|horses?|jump\w*|trick\w*|sneak\w*)\b/], ['wall', /\b(defen\w+|wall|castle\w*|careful|block\w*|safe)\b/]];
  const norm = (t) => ' ' + String(t).toLowerCase().replace(/[^a-z0-9' -]/g, ' ').replace(/\s+/g, ' ') + ' ';
  // "not a robot" and "no fire" do not count
  const hit = (t, re) => { const m = re.exec(t); return !!m && !/\b(not|no|never|isn't|don't|without)( (a|an|the|any|like|have|be))* $/.test(t.slice(0, m.index)); };
  const first = (t, L) => { const x = L.find(([, re]) => hit(t, re)); return x ? x[0] : ''; };
  // the color said just before a thing ("red gloves"), or just after ("gloves are red")
  function colorOf(t, noun) { const names = Object.keys(HUE).join('|'), a = new RegExp('\\b(' + names + ')(?: and [a-z]+)?(?: [a-z]+){0,1} (?:' + noun + ')\\b').exec(t), b = new RegExp('\\b(?:' + noun + ') (?:is|are|be|in|should be|that are|painted) (?:all )?(' + names + ')\\b').exec(t), m = a || b; return m ? m[1] : ''; }
  function hearLook(text) {
    const t = norm(text), v = {}, said = [], add = (k, val, w) => { if (val) { v[k] = val; said.push(w); } }, paint = (k, L, noun, label) => { const c = colorOf(t, noun); if (c) add(k, L[HUE[c]], c + label); return c; };
    const ty = first(t, TYPE); if (ty) add('type', ty, F.OPT.type.find((x) => x[0] === ty)[1].toLowerCase());
    paint('glove', G, 'gloves?|fists?|hands?', ' gloves'); paint('trunks', T, 'trunks?|shorts|pants|outfit|clothes|uniform', ' trunks'); paint('wall', W, 'walls?|gym|room', ' gym');
    const co = colorOf(t, 'robots?|dinos?|dinosaurs?|t-?rex|dragons?|lizard|cats?|lions?|tigers?|panthers?|leopards?|cheetahs?|jaguars?|sharks?|skin|fur|body'); if (co && ty && ty !== 'kid') add('coat', C[HUE[co]], co); else if (/\bpanthers?\b/.test(t)) v.coat = '#2F2F3A'; else if (/\b(lion|tiger|cheetah|leopard)/.test(t)) v.coat = '#E06A00';
    const h = first(t, HAIR); if (h) { add('hair', h, F.OPT.hair.find((x) => x[0] === h)[1].toLowerCase()); if (!v.type) v.type = 'kid'; } paint('hairColor', H, 'hair|curls|twists|braids|locs|dreads', ' hair');
    const f = first(t, FACE); if (f) add('face', f, f === 'smile' ? 'smiling' : f === 'stone' ? 'calm face' : 'tough face'); const p = first(t, POW); if (p) add('power', p, F.POWER.find((x) => x[0] === p)[1].toLowerCase()); return { v, said };
  }
  // A short line good enough to paint on the ring: the strongest sentence he said, trimmed at a word.
  function motto(text, max) { const L = String(text).replace(/\s+/g, ' ').trim().split(/(?<=[.!?])\s+/).map((x) => x.replace(/^(i would say|i'd say|i would tell (him|them|her)|i'd tell (him|them|her)|tell (him|them)|um+|uh+|like|just|to)[ ,:]+/i, '').replace(/^(i would say|just)[ ,:]+/i, '').trim()).filter((x) => x.length > 3); let s = L.length > 1 && L.join(' ').length <= max ? L.join(' ') : L.filter((x) => x.length <= max).sort((a, b) => b.length - a.length)[0] || L[0] || ''; if (s.length > max) s = s.slice(0, max + 1).replace(/\s+\S*$/, ''); s = s.replace(/[,;:\s]+$/, ''); return s ? s[0].toUpperCase() + s.slice(1) : ''; }

  /* ---------- the steps ---------- */
  const me = (v) => { S().fighter = A().deep(S().fighter, v); S().db.doc('fighter/main').merge(v).catch(A().fail); };
  const conf = (v) => { S().config = A().deep(S().config, v); S().db.doc('config/main').merge(v).catch(A().fail); };
  const STEPS = [
    { id: 'look', q: 'Tell me about your fighter. What are they like?', hint: 'A robot with red gloves who is super fast', tip: 'Say who it is, the colors, the hair, the power. Then watch.',
      picks: () => [['type', F.OPT.type], ['power', F.POWER]], tap: (k, v) => me({ [k]: v }), on: (k, v) => FighterRoom.cfg()[k] === v,
      go(t) { const h = hearLook(t); if (!h.said.length) return ''; if (h.v.glove) { conf({ glove: h.v.glove }); delete h.v.glove; } me(h.v); return h.said.join(', '); } },
    { id: 'gym', q: 'The gym is all yours. What goes in it first?', hint: 'A dog', tip: 'Pick one thing. It moves in right now.',
      picks: () => [['item', F.ITEMS]], tap: (k, v) => me({ item: v }), on: (k, v) => FighterRoom.cfg().item === v,
      go(t) { const x = first(norm(t), ITEM), w = W[HUE[colorOf(norm(t), 'walls?|gym|room')]]; if (w) me({ wall: w }); if (!x) return w ? 'New wall color' : ''; me({ item: x }); return F.ITEMS.find((i) => i[0] === x)[1]; } },
    { id: 'words', q: 'A kid your age has to read and train, and today they are not feeling it. What would you tell them?', hint: 'Just start. Five minutes and you will keep going.', tip: 'Your best line gets painted on your ring.',
      go(t) { const m = motto(t, 42); if (!m) return ''; me({ words: m, line: m }); return '"' + m + '" is on your ring'; } },
    { id: 'move', q: 'Your fighter is about to learn something new. What is it, and what is it called?', hint: 'A fire punch called the Checkmate', tip: 'Tap your fighter after to see it.',
      picks: () => [['power', F.POWER]], tap: (k, v) => me({ power: v }), on: (k, v) => FighterRoom.cfg().power === v,
      go(t) { const p = first(norm(t), POW), m = /\b(?:called|named|name is|call it)\s+(?:it\s+)?(?:the\s+)?([\w' -]{2,22})/i.exec(t), n = m ? m[1].trim().replace(/\s+(because|and|that|so|when|cuz)\b.*$/i, '') : t.trim().split(/\s+/).length <= 4 ? t.trim().replace(/^(a|an|the)\s+/i, '').replace(/[.!]+$/, '') : '', v = {}; if (p) v.power = p; if (n) v.punch = (n[0].toUpperCase() + n.slice(1)).slice(0, 18).trim(); if (!p && !n) return ''; if (!p && !FighterRoom.cfg().power) v.power = 'star'; me(v); return (v.punch ? '"' + v.punch + '"' : '') + (v.punch && p ? ' with ' : '') + (p ? F.POWER.find((x) => x[0] === p)[1].toLowerCase() + ' power' : ''); }, after: 'punch' },
    { id: 'partner', q: 'Make up a new chess partner. Give them a name and tell me how they play.', hint: 'Sneaky Steve. He loves his knights.', tip: 'You can play them tonight.', custom: 'partner' },
    { id: 'points', q: 'You are setting the points. Which two things on your card should be worth more?', tip: 'Tap two. The points go up right now.', custom: 'points' },
    { id: 'drop', q: 'A lot of kids use an app for a week and then drop it. What do you think makes them drop it?', hint: 'It gets boring, it is always the same', tip: 'Whatever you say, this app fixes it.', custom: 'drop',
      go(t) { const n = norm(t), out = []; if (hit(n, /\b(bor\w+|same|repeat\w*|nothing new|old|fun)\b/)) out.push('surprise'); if (hit(n, /\b(too much|too many|long|hard|work|chores|stress\w*|tired|a lot)\b/)) out.push('short'); if (hit(n, /\b(prizes?|rewards?|money|forever|too long|slow|points|worth|nothing back)\b/)) out.push('quick'); out.forEach((k) => FIX[k].on()); return out.map((k) => FIX[k].said).join(', '); } },
    { id: 'back', q: 'Everybody has off days. What should your fighter say to you the day after one?', hint: 'New day. Let us go.', tip: 'You will hear it when you need it.',
      go(t) { const m = motto(t, 60); if (!m) return ''; me({ back: m }); return 'Saved for the day you need it: "' + m + '"'; } },
    { id: 'dad', q: 'Put Dad on the card too. What does he have to do?', hint: 'Read 20 minutes with me', tip: 'You are the judge on this one.',
      go(t) { const m = t.replace(/\s+/g, ' ').trim().replace(/^(he|dad|my dad|you) (has to|have to|should|needs to|need to|must|gotta|got to)\s+/i, '').replace(/[.!]+$/, '').slice(0, 70); if (m.length < 3) return ''; const x = m[0].toUpperCase() + m.slice(1); S().db.doc('dad/main').merge({ list: { [rid('d')]: { name: x, at: Date.now() } } }).catch(A().fail); return 'Dad has to: ' + x; } },
    { id: 'prize', q: 'Tell me about a prize that would be worth working a whole month for.', hint: 'A trip to the arcade with my friend', tip: 'It goes in the window. Dad sets the price.',
      go(t) { const m = t.replace(/\s+/g, ' ').trim().replace(/^(i want|i would want|i'd want|maybe|like|probably|um+)\s+/i, '').replace(/[.!]+$/, '').slice(0, 70); if (m.length < 3) return ''; S().db.doc('rewards/' + rid('w')).set({ name: m[0].toUpperCase() + m.slice(1), type: 'activity', cost: 0, wish: true, active: true }).catch(A().fail); return 'In the window: ' + m; } },
    { id: 'miss', q: 'What did we forget to ask you?', hint: 'Anything', tip: 'Dad reads every one of these.', go: () => 'Dad has it' },
  ];
  const FIX = {
    surprise: { name: 'It gets boring', said: 'surprise rounds are on', on: () => conf({ surprise: true }), is: () => !!S().config.surprise, what: 'Surprise rounds: once a week, on a day you will not know, the first thing you do pays 25 more XP.' },
    short: { name: 'Too much to do', said: 'your card got shorter', on: () => conf({ short: true }), is: () => !!S().config.short, what: 'Short card: you see 4 things at a time, and the rest only if you ask.' },
    quick: { name: 'Prizes take too long', said: 'a quick prize is in the window', on: () => { S().db.doc('rewards/w-quick').set({ name: 'Pick the music for the ride', type: 'activity', cost: 15, cashCents: 0, active: true }).catch(A().fail); }, is: () => S().rewards.some((r) => r.id === 'w-quick' && r.active !== false), what: 'A quick prize: pick the music for the ride, only 15 purse.' },
  };

  /* ---------- talking ---------- */
  let rec = null;
  function mic(box, note) {
    const R = window.SpeechRecognition || window.webkitSpeechRecognition; if (!R) { note.textContent = 'To talk, tap the box, then the little microphone on the keyboard.'; return null; }
    const b = btn('Tap and talk', () => {
      if (rec) { rec.stop(); return; } let base = box.value.trim(), got = false; rec = new R(); rec.lang = 'en-US'; rec.interimResults = true; rec.continuous = true;
      rec.onresult = (e) => { got = true; let t = ''; for (const r of e.results) t += r[0].transcript; box.value = (base ? base + ' ' : '') + t.trim(); box.dispatchEvent(new Event('input')); };
      rec.onerror = (e) => { note.textContent = e.error === 'not-allowed' ? 'The microphone is off for this page. Tap the box and use the little microphone on the keyboard.' : 'Did not catch that. Try again, or use the little microphone on the keyboard.'; };
      rec.onend = () => { rec = null; b.textContent = got ? 'Say more' : 'Tap and talk'; b.classList.remove('live'); }; try { rec.start(); b.textContent = 'Listening. Tap when done'; b.classList.add('live'); note.textContent = ''; } catch (e) { rec = null; note.textContent = 'Tap the box and use the little microphone on the keyboard.'; }
    }, 'ghost mic'); return b;
  }
  const hush = () => { if (rec) { try { rec.abort(); } catch (e) { /* done */ } rec = null; } };

  /* ---------- the screen ---------- */
  let at = -1, won = ''; const did = () => S().fighter.studio || {};
  const nextUp = () => { const i = STEPS.findIndex((s) => !did()[s.id]); return i < 0 ? STEPS.length : i; };
  const version = () => '1.' + Object.values(did()).filter((x) => x && x.said).length;
  function finish(step, text, said) {
    hush(); const had = did()[step.id]; me({ studio: { [step.id]: { at: Date.now(), said } }, made: S().fighter.made || Date.now() }); if (!S().fighter.seen) me({ seen: FighterRoom.stages(S().sum) });
    S().db.doc('ideas/' + rid('i')).set({ q: step.q, text: text || said, at: Date.now(), state: step.id === 'miss' || step.id === 'prize' || !said ? 'new' : 'in', did: said, wish: step.id === 'prize' }).catch(A().fail);
    if (!had) A().award({ kind: 'idea', sub: 'studio', name: 'Designed: ' + (said || step.q), stat: 'mind', xp: 5, purse: 0 }); won = said; A().bell(2); FighterRoom.reset(); draw_(); const st = document.querySelector('#me .stage'); if (st) { st.classList.add('flash'); if (step.after === 'punch' || step.id === 'look') setTimeout(() => st.click(), 450); } scrollTo(0, 0);
  }
  const draw_ = () => FighterRoom.draw(S().sum);
  function view(s) {
    if (at < 0) at = nextUp(); const pic = FighterRoom.stageBox(s), total = STEPS.length, step = STEPS[at], bar = el('div', { class: 'dots', 'aria-hidden': 'true' }, STEPS.map((x, i) => el('i', { class: did()[x.id] ? 'on' : i === at ? 'now' : '' }))), top = el('div', { class: 'bar' }, el('button', { type: 'button', class: 'link', text: 'Stop for now', onclick: () => { hush(); at = -1; won = ''; FighterRoom.open('home'); } }), el('span', { class: 'kicker', text: 'Version ' + version() }));
    if (won) { const last = nextUp() >= total; return [top, pic, bar, el('div', { class: 'panel stack nice' }, el('p', { class: 'big win', text: 'You said it. It is in.' }), el('p', { class: 'said', text: won[0].toUpperCase() + won.slice(1) }), el('p', { class: 'note', text: 'Version ' + version() + ', designed by ' + (S().config.name || 'you') + '.' }), btn(last ? 'See everything you made' : 'Next question', () => { won = ''; at = last ? total : at + 1 < total && !did()[STEPS[at + 1].id] ? at + 1 : nextUp(); draw_(); scrollTo(0, 0); }, 'red'), step && step.id !== 'miss' && !step.custom ? btn('Change it', () => { won = ''; draw_(); }, 'ghost') : null)]; }
    if (at >= total) return [top, pic, head('You built this', 'Version ' + version()), el('div', { class: 'panel' }, STEPS.filter((x) => (did()[x.id] || {}).said).map((x) => el('p', { class: 'ok-item', text: did()[x.id].said }))), el('div', { class: 'row-btns' }, btn('To the card', () => { at = -1; A().go('card'); }, 'red'), btn('Go again', () => { at = 0; draw_(); scrollTo(0, 0); }, 'ghost'))];
    const body = step.custom && !step.go ? CUSTOM[step.custom](step) : talk(step);
    return [top, pic, bar, el('div', { class: 'panel stack' }, el('span', { class: 'kicker', text: (at + 1) + ' of ' + total }), el('p', { class: 'big', text: step.q }), el('p', { class: 'note', text: step.tip }), body), el('button', { type: 'button', class: 'link center_', text: 'Skip this one', onclick: () => { hush(); at++; while (at < total && did()[STEPS[at].id]) at++; draw_(); scrollTo(0, 0); } })];
  }
  function talk(step) {
    const box = el('textarea', { id: 'say', maxlength: 400, placeholder: step.hint || '', 'aria-label': step.q }), note = el('p', { class: 'note', role: 'status' }), m = mic(box, note), out = [m, box, note];
    out.push(btn('Make it happen', () => { hush(); const t = box.value.trim(); if (!t && !tapped) { note.textContent = 'Say something first' + (step.picks ? ', or tap one.' : '.'); return; } const said = t ? step.go(t) : ''; if (!said && !tapped) { if (step.picks || step.custom === 'drop') note.textContent = 'I wrote that down for Dad. Now tap the one that is closest.'; else note.textContent = 'Say a little more.'; if (t.length > 5 && !sent) { sent = true; S().db.doc('ideas/' + rid('i')).set({ q: step.q, text: t, at: Date.now(), state: 'new' }).catch(A().fail); } return; } finish(step, t, [said, said ? '' : tapped].filter(Boolean).join(', ')); }, 'red'));
    let tapped = '', sent = false; const taps = {};
    if (step.custom === 'drop') out.splice(3, 0, el('div', { class: 'grp', text: 'Or tap what is true' }), Object.values(FIX).map((f) => el('button', { type: 'button', class: 'btn small wide' + (f.is() ? ' ok' : ' ghost'), text: f.name, onclick: (e) => { f.on(); tapped = [tapped, f.said].filter(Boolean).join(', '); e.target.classList.add('ok'); e.target.classList.remove('ghost'); note.textContent = f.what; } })));
    if (step.picks) out.splice(3, 0, step.picks().map(([k, L]) => [el('div', { class: 'grp', text: k === 'type' ? 'Or tap who it is' : k === 'power' ? 'Power' : 'Or tap one' }), el('div', { class: 'picks' }, L.map(([v, t]) => { const b = el('button', { type: 'button', class: 'btn small' + (step.on(k, v) ? ' ok' : ' ghost'), text: t, onclick: () => { step.tap(k, v); taps[k] = t; tapped = Object.values(taps).join(', '); for (const x of b.parentNode.children) { x.classList.toggle('ok', x === b); x.classList.toggle('ghost', x !== b); } FighterRoom.reset(); const st = document.querySelector('#me .stage'); st.replaceWith(FighterRoom.stageBox(S().sum)); } }); return b; }))]));
    return out;
  }
  const CUSTOM = {
    points(step) {
      if (did().points) return el('p', { text: 'You already set the points. If one feels wrong, tell Dad and he can change it.' });
      const L = S().tasks.filter((t) => t.active !== false && !t.auto).sort((a, b) => (a.order || 0) - (b.order || 0)), pick = new Set(), go = btn('Make it happen', () => { const N = []; for (const id of pick) { const t = L.find((x) => x.id === id); N.push(t.name + ' now pays ' + (t.xp + 10) + ' XP'); S().db.doc('tasks/' + id).merge({ xp: t.xp + 10 }).catch(A().fail); } finish(step, N.join('. '), N.join('. ')); }, 'red', { disabled: true });
      return [el('div', { class: 'stack' }, L.map((t) => el('button', { type: 'button', class: 'btn small ghost wide', 'aria-pressed': 'false', text: t.name + '  ' + t.xp + ' XP', onclick: (e) => { if (pick.has(t.id)) pick.delete(t.id); else if (pick.size < 2) pick.add(t.id); else { toast('Only two. Pick the ones that matter.'); return; } const on = pick.has(t.id); e.target.classList.toggle('ok', on); e.target.classList.toggle('ghost', !on); e.target.setAttribute('aria-pressed', String(on)); e.target.textContent = t.name + '  ' + (on ? (t.xp + 10) + ' XP' : t.xp + ' XP'); go.disabled = !pick.size; } }))), go];
    },
    partner(step) {
      const name = el('input', { id: 'pn', maxlength: 18, placeholder: 'Sneaky Steve', autocomplete: 'off' }), box = el('textarea', { id: 'say', maxlength: 200, placeholder: 'He loves his knights and he is tricky' }), note = el('p', { class: 'note', role: 'status' }), SN = [['queen', 'Brings the queen out'], ['knights', 'Loves knights'], ['pawns', 'Pushes pawns'], ['trades', 'Trades everything'], ['checks', 'Hunts your king'], ['wall', 'Plays safe']]; let style = '', lvl = 0;
      const row = (L, get, set) => el('div', { class: 'picks' }, L.map(([v, t]) => el('button', { type: 'button', class: 'btn small ' + (get() === v ? 'ok' : 'ghost'), text: t, 'data-v': v, onclick: (e) => { set(v); for (const x of e.target.parentNode.children) { const on = x === e.target; x.classList.toggle('ok', on); x.classList.toggle('ghost', !on); } } }))), R1 = row(SN, () => style, (v) => { style = v; });
      box.addEventListener('input', () => { const nm = /\b(?:named|called|name is|name's)\s+([\w'-]+(?:\s+[\w'-]+)?)/i.exec(box.value); if (nm && !name.dataset.typed) name.value = nm[1].replace(/\s+(and|he|she|they|who|that|is|plays?|likes?|loves?)$/i, '').replace(/(^|\s)\w/g, (c) => c.toUpperCase()).slice(0, 18); const x = first(norm(box.value), STYLE); if (x && x !== style) { style = x; for (const b of R1.children) { const on = b.dataset.v === x; b.classList.toggle('ok', on); b.classList.toggle('ghost', !on); } } });
      name.addEventListener('input', () => { name.dataset.typed = '1'; });
      return [el('div', { class: 'field' }, el('label', { for: 'pn', text: 'Name' }), name), mic(box, note), box, note, el('div', { class: 'grp', text: 'How they play' }), R1, el('div', { class: 'grp', text: 'How good are they?' }), row([[-150, 'Easier than me'], [0, 'Same as me'], [150, 'Tougher than me']], () => lvl, (v) => { lvl = v; }),
        btn('Make it happen', () => { const n = name.value.trim(); if (n.length < 2) { note.textContent = 'Give them a name first.'; name.focus(); return; } const r = Math.max(200, Math.min(1900, ((S().chess || {}).rating || 500) + lvl)), id = rid('p'), sn = SN.find((x) => x[0] === style); me({ partners: { [id]: { name: n, r, style, note: (box.value.trim() || (sn ? sn[1] : 'Nobody knows how they play yet')).slice(0, 90) } } }); finish(step, n + '. ' + box.value.trim(), n + ' is on your sparring ladder. Play them in the Chess tab'); }, 'red')];
    },
  };
  return { view, hearLook, motto, STEPS, version, left: () => STEPS.filter((s) => !did()[s.id]).length, start() { at = -1; won = ''; }, hush, mic, busy: () => !!rec };
})();
