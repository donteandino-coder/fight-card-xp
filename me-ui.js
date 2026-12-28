// My fighter: he designs it, sees it get better, wears what he earned, and helps design the app.
const FighterRoom = (() => {
  'use strict';
  const { $, el, btn, toast, rid, head, sheet, close } = UI, F = FIGHTER;
  const A = () => APP, S = () => APP.S, save = (v) => APP.S.db.doc('fighter/main').merge(v).catch(APP.fail);
  let view = 'home', draft = null, tab = 'who';

  /* ---------- what he has really done ---------- */
  function counts() {
    const c = { checks: 0, tests: 0, books: 0, gym: 0, home: 0, reads: 0, moves: 0, week: 0, beat: 0, level: 1, streak: 0 }, gymDays = new Set(), s = S().sum; for (const e of A().every()) { if (e.status !== 'approved') continue; const t = e.taskId && S().tasks.find((x) => x.id === e.taskId); if (t && t.auto) c.checks++; if (t && t.stat === 'home') c.home++; if (e.sub === 'read') c.reads++; if (e.taskId === 't-move' || e.taskId === 't-work') c.moves++; if (e.taskId === 't-gym-in') gymDays.add(e.day); if (e.kind === 'test' && e.xp >= 20) c.tests++; }
    c.gym = gymDays.size; const W = {}; for (const d of gymDays) { const m = A().monday(d); W[m] = (W[m] || 0) + 1; } c.week = Math.max(0, ...Object.values(W)); c.books = BookRoom.list().filter((b) => BookRoom.prog(b.id).won).length; c.beat = ChessGym.PARTNERS.filter((p) => ((S().chess || {}).beat || {})[p.id]).length; if (s) { c.level = s.level; c.streak = s.streak; } return c;
  }
  const owned = (c) => F.GEAR.filter((g) => c[g.key] >= g.n || (S().fighter.got || {})[g.id]);
  const stages = (s) => Object.fromEntries(s.stats.map((x) => [x.id, F.stage(x.id, x.xp)]));
  const ZERO = { body: 0, mind: 0, discipline: 0, home: 0 };
  const cfg = () => Object.assign({ glove: S().config.glove }, S().fighter);
  const shelfBooks = () => { let n = 1; const c = counts(); n += c.reads / 3 + c.books * 2; return c.reads ? Math.floor(n) : c.books; };
  const opt = (s) => ({ rank: s.rank.index, books: shelfBooks() });
  const made = () => !!S().fighter.made;

  /* ---------- the picture on his card ---------- */
  const stageBox = (s) => { const c = cfg(), st = stages(s), b = el('button', { type: 'button', class: 'stage', 'aria-label': 'Your fighter. Tap to throw a punch.', svg: F.draw(c, st, opt(s)), onclick: () => hit(b, c, st) }); return b; };
  const open = (v) => { view = v; A().go('me'); };
  let sig = '';
  function scene(s) {
    const box = $('scene'), c = cfg(), st = stages(s), o = opt(s), k = JSON.stringify([c, st, o, made(), says(s)]); if (k === sig) return; sig = k;
    const b = el('button', { type: 'button', class: 'stage', 'aria-label': 'Your fighter. Tap to throw a punch.', svg: F.draw(c, st, o), onclick: () => hit(b, c, st) });
    const left = STUDIO.left(); box.replaceChildren(b, left ? btn(left === STUDIO.STEPS.length ? 'Build the app with your voice' : 'Keep designing (' + left + ' left)', () => { STUDIO.start(); open('studio'); }, 'red wide center_') : '', el('div', { class: 'bar under' }, el('span', { class: 'say', text: says(s) }), el('button', { type: 'button', class: 'btn small' + (made() ? '' : ' red'), text: made() ? 'My fighter' : 'Design your fighter', onclick: () => { view = made() ? 'home' : 'design'; draft = null; A().go('me'); } })));
  }
  const NAMES = ['Jab', 'The 1-2', 'The 1-2-3', 'The 1-2-3-2', 'Five-punch combo'];
  function hit(b, c, st) {
    const v = b.querySelector('svg'); if (!F.punch(v, c, st, () => { const t = el('span', { class: 'pow', text: (c.punch && (st.body || c.power) ? c.punch : NAMES[st.body]) + '!' }); b.append(t); setTimeout(() => t.remove(), 900); })) return;
  }
  // One line from the fighter about today. Never about what he missed.
  function says(s) {
    const t = new Set(); for (const e of A().every()) if (e.day === A().today() && e.kind === 'task') t.add(e.taskId); const f = S().fighter;
    if (t.has('t-gym-in') || t.has('t-train')) return 'We trained today. I felt that.'; if (t.has('t-read')) return 'We read today. Look at that shelf.'; if (t.size) return 'Good start. What is next?'; const D = S().days, y = D.get(RULES.shiftDay(A().today(), -1)), was = y && Object.values(y.entries || {}).some((e) => e.kind === 'task' && e.status !== 'void'), ever = [...A().every()].some((e) => e.kind === 'task' && e.day < A().today()); if (f.back && ever && !was) return f.back; return f.line || (made() ? 'Ready when you are.' : 'Who am I? You decide.');
  }

  /* ---------- what is new since he last looked ---------- */
  function news(s) {
    if (view === 'studio' || !made() || $('levelup').classList.contains('show')) return; const f = S().fighter, st = stages(s), seen = f.seen, got = f.got || {}, now = owned(counts()).filter((g) => !got[g.id]); let up = null; if (seen) for (const k of Object.keys(st)) if (st[k] > (seen[k] || 0)) up = [k, st[k]];
    if (seen && !up && !now.length) return; const set = { seen: seen && up ? { [up[0]]: up[1] } : seen ? {} : st, got: Object.fromEntries(now.map((g) => [g.id, 1])) }; S().fighter = A().deep(f, set); save(set); if (!seen && !now.length) return;
    $('lu-small').textContent = up ? 'Your fighter got better' : 'New gear in your locker'; $('lu-big').textContent = up ? F.GIVES[up[0]][up[1]] : now[0].name; $('lu-text').textContent = up ? 'You earned that with real work.' + (now.length ? ' There is new gear in your locker too: ' + now.map((g) => g.name.toLowerCase()).join(', ') + '.' : '') : 'You earned it: ' + now[0].how.toLowerCase() + '.' + (now.length > 1 ? ' There is more in there too.' : ''); $('lu-big').classList.toggle('long', $('lu-big').textContent.length > 11); $('levelup').classList.add('show'); $('lu-close').focus();
  }

  /* ---------- screens ---------- */
  function draw(s) { const f = { home, design, locker, ideas, studio: STUDIO.view }[view] || home; $('me').replaceChildren(...[f(s)].flat(Infinity).filter(Boolean)); }
  const show = (v) => { view = v; draw(S().sum); scrollTo(0, 0); }, top = (t, fn) => el('div', { class: 'bar' }, el('button', { type: 'button', class: 'link', text: t, onclick: fn }));
  function home(s) {
    if (!made()) { view = 'design'; return design(s); }
    const c = cfg(), st = stages(s), o = opt(s), b = el('button', { type: 'button', class: 'stage', 'aria-label': 'Your fighter. Tap to throw a punch.', svg: F.draw(c, st, o), onclick: () => hit(b, c, st) });
    const row = (x) => { const n = st[x.id], nx = F.STEPS[x.id][n + 1], left = nx ? nx - x.xp : 0, per = { body: [75, 'workout'], mind: [60, 'day of Spanish, chess and reading'], discipline: [40, 'full card'], home: [3, 'chore'] }[x.id] , k = Math.ceil(left / per[0]); return el('div', { class: 'grow' }, el('div', { class: 'nm', text: x.name }), el('div', null, el('b', { text: F.GIVES[x.id][n] }), nx ? el('span', { class: 'note', text: 'Next: ' + F.GIVES[x.id][n + 1].toLowerCase() + '. About ' + k + ' more ' + (k === 1 ? per[1] : per[1].replace(/^(day|full card|workout|chore)/, '$1s')) + '.' }) : el('span', { class: 'note', text: 'Maxed out.' })), el('div', { class: 'pips', 'aria-hidden': 'true' }, F.STEPS[x.id].map((_, i) => el('i', { class: i <= n ? 'on' : '' })))); };
    return [top('Back to the card', () => A().go('card')), head(S().config.name || 'My fighter', 'Tap to throw'), b, c.line ? el('p', { class: 'quote', text: c.line }) : null, el('div', { class: 'row-btns three' }, btn('Change the look', () => { draft = null; show('design'); }), btn('Locker', () => show('locker')), btn('My ideas', () => show('ideas'))), btn(STUDIO.left() ? 'Design the app' : 'See everything you made', () => { STUDIO.start(); show('studio'); }, 'red wide'),
      el('section', null, head('How you get better', 'Only real work counts'), el('div', { class: 'panel' }, s.stats.map(row))),
      el('section', null, head('Then and now', f_day()), el('div', { class: 'thennow' }, el('div', null, el('div', { svg: F.draw(Object.assign({}, c, { wear: {} }), ZERO, { rank: 0, books: 0, label: 'Your fighter on day 1' }) }), el('span', { class: 'kicker', text: 'Day 1' })), el('div', null, el('div', { svg: F.draw(c, st, Object.assign({ label: 'Your fighter now' }, o)) }), el('span', { class: 'kicker', text: 'Now' })))),
    ];
  }
  const f_day = () => { const m = S().fighter.made; return m ? 'Since ' + A().short(A().dayOf(m)) : ''; };

  /* ---------- the design screen ---------- */
  function design(s) {
    if (!draft) draft = Object.assign({}, F.BASE, cfg(), { name: S().config.name || '', glove: S().config.glove });
    const d = draft, st = stages(s), pic = el('div', { class: 'preview' }), paint = () => { pic.innerHTML = F.draw(d, Object.assign({}, st, { body: Math.max(1, st.body) }), opt(s)); }; paint();
    const words = (k, L) => el('div', { class: 'picks' }, L.map(([v, t]) => el('button', { type: 'button', class: 'btn small' + (d[k] === v ? ' ok' : ' ghost'), 'aria-pressed': String(d[k] === v), text: t, onclick: () => { d[k] = v; again(); } })));
    const dots = (k, L, name) => el('div', { class: 'swatches', role: 'group', 'aria-label': name }, L.map((x) => el('button', { type: 'button', style: 'background:' + x, 'aria-label': name + ' ' + x, 'aria-pressed': String(d[k] === x), onclick: (e) => { d[k] = x; paint(); for (const b of e.target.parentNode.children) b.setAttribute('aria-pressed', String(b === e.target)); } })));
    const text = (k, label, hint, max) => { const id = 'me-' + k, i = el('input', { id, maxlength: max, placeholder: hint, value: d[k] || '', autocomplete: 'off', oninput: () => { d[k] = i.value; } }); return el('div', { class: 'field' }, el('label', { for: id, text: label }), i); };
    const again = () => { const y = scrollY; draw(s); scrollTo(0, y); }, part = (t, ...k) => el('div', null, el('div', { class: 'grp', text: t }), k);
    const T = [['who', 'Who'], ['look', 'Gear'], ['gym', 'My gym'], ['say', 'Name']], body = {
      who: () => [part('Who is your fighter?', words('type', F.OPT.type)), d.type === 'kid' ? [part('Skin', dots('skin', F.OPT.skin, 'Skin')), part('Hair', words('hair', F.OPT.hair)), d.hair === 'none' ? null : part('Hair color', dots('hairColor', F.OPT.hairColor, 'Hair color'))] : part('Color', dots('coat', F.OPT.coat, 'Color')), part('Face', words('face', F.OPT.face))],
      look: () => [part('Gloves', dots('glove', A().GLOVES, 'Gloves')), part('Shirt', dots('top', F.OPT.top, 'Shirt')), part('Trunks', dots('trunks', F.OPT.trunks, 'Trunks')), part('On your chest', words('emblem', F.OPT.emblem.concat(F.WON.emblem.filter(([k]) => (S().fighter.won || {})[k])))), el('p', { class: 'note', text: 'More gear is in your locker. You earn it.' })],
      gym: () => [part('What is in it', words('item', [['', 'Nothing']].concat(F.ITEMS, F.WON.item.filter(([k]) => (S().fighter.won || {})[k])))), part('Wall color', dots('wall', F.OPT.wall, 'Wall')), part('Your logo', el('p', { class: 'note', text: 'Draw it with your finger. It goes on your shirt, and on your poster when you earn one.' }), pad(paint))],
      say: () => [text('name', 'Ring name. Not your real name.', 'The Professor', 18), text('line', 'What does your fighter say before a fight?', 'Read. Train. Repeat.', 60), text('punch', 'Name your special punch', 'The Checkmate', 18)],
    };
    const i = T.findIndex((x) => x[0] === tab), last = i === T.length - 1;
    return [made() ? top('Do not save', () => { draft = null; show('home'); }) : top('Back to the card', () => A().go('card')), head('Design your fighter', 'It is all your call'), pic, el('div', { class: 'steps_' }, T.map(([k, t]) => el('button', { type: 'button', 'aria-pressed': String(tab === k), text: t, onclick: () => { tab = k; again(); } }))), el('div', { class: 'panel stack' }, body[tab]()),
      el('div', { class: 'row-btns three' }, last ? null : btn('Next', () => { tab = T[i + 1][0]; again(); }, made() ? 'ghost' : 'red'), last || made() ? btn('Save my fighter', keep, 'red') : null)];
  }
  function keep() {
    const d = draft; if (!(d.name || '').trim()) { tab = 'say'; draw(S().sum); toast('Give your fighter a ring name'); return; } const first = !made(), v = { made: S().fighter.made || Date.now() }; for (const k of ['type', 'skin', 'coat', 'hair', 'hairColor', 'face', 'trunks', 'wall', 'line', 'punch', 'patch', 'top', 'emblem', 'item']) v[k] = typeof d[k] === 'string' ? d[k].trim() : F.BASE[k]; if (!S().fighter.seen) v.seen = stages(S().sum);
    S().fighter = A().deep(S().fighter, v); save(v); S().db.doc('config/main').merge({ name: d.name.trim().slice(0, 18), glove: d.glove }).catch(A().fail); S().config = Object.assign({}, S().config, { name: d.name.trim().slice(0, 18), glove: d.glove }); draft = null; tab = 'who'; if (first) { A().award({ kind: 'idea', sub: 'design', name: 'Designed his fighter', stat: 'mind', xp: 10, purse: 0 }); toast('+10 XP. Now build the rest of the app.'); } else toast('Saved'); show('home');
  }
  // A small drawing pad. The logo is saved as a tiny picture on this phone.
  function pad(done) {
    const N = 240, c = el('canvas', { width: N, height: N, class: 'pad', 'aria-label': 'Drawing pad' }), x = c.getContext('2d', { willReadFrequently: true }), C = ['#17130C', '#BF2018', '#1B4B9C', '#1C6E37', '#F3C32F', '#FFFFFF']; let col = C[1], w = 14, on = false, undo = [];
    x.lineCap = x.lineJoin = 'round'; if (F.safePatch(draft.patch)) { const i = new Image(); i.onload = () => x.drawImage(i, 0, 0, N, N); i.src = draft.patch; }
    const at = (e) => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * N / r.width, (e.clientY - r.top) * N / r.height]; };
    const out = () => { const s = document.createElement('canvas'); s.width = s.height = 96; s.getContext('2d').drawImage(c, 0, 0, 96, 96); const px = x.getImageData(0, 0, N, N).data; let any = false; for (let i = 3; i < px.length; i += 40) if (px[i]) { any = true; break; } draft.patch = any ? s.toDataURL('image/png') : ''; done(); };
    c.addEventListener('pointerdown', (e) => { on = true; undo.push(x.getImageData(0, 0, N, N)); if (undo.length > 12) undo.shift(); try { c.setPointerCapture(e.pointerId); } catch (err) { /* fine */ } const p = at(e); x.strokeStyle = col; x.lineWidth = w; x.beginPath(); x.moveTo(...p); x.lineTo(p[0] + .1, p[1]); x.stroke(); });
    c.addEventListener('pointermove', (e) => { if (!on) return; x.lineTo(...at(e)); x.stroke(); }); for (const k of ['pointerup', 'pointercancel']) c.addEventListener(k, () => { if (on) { on = false; out(); } });
    const cols = el('div', { class: 'swatches', role: 'group', 'aria-label': 'Pen color' }, C.map((v) => el('button', { type: 'button', style: 'background:' + v, 'aria-label': 'Pen ' + v, 'aria-pressed': String(v === col), onclick: (e) => { col = v; for (const b of cols.children) b.setAttribute('aria-pressed', String(b === e.target)); } })));
    return el('div', { class: 'stack' }, c, cols, el('div', { class: 'row-btns' }, btn('Thin', () => { w = 7; }, 'small ghost'), btn('Thick', () => { w = 20; }, 'small ghost'), btn('Undo', () => { const u = undo.pop(); if (u) { x.putImageData(u, 0, 0); out(); } }, 'small ghost'), btn('Clear', () => { undo.push(x.getImageData(0, 0, N, N)); x.clearRect(0, 0, N, N); out(); }, 'small ghost')));
  }

  /* ---------- the locker ---------- */
  function locker(s) {
    const c = counts(), have = new Set(owned(c).map((g) => g.id)), f = cfg(), wear = f.wear || {}, SL = [['head', 'Head'], ['back', 'Back'], ['trunks', 'Trunks'], ['gloves', 'Gloves'], ['glow', 'Glow']];
    const put = (slot, id) => { const v = { wear: { [slot]: wear[slot] === id ? '' : id } }; S().fighter = A().deep(S().fighter, v); save(v); draw(s); };
    return [top('My fighter', () => show('home')), head('Locker', have.size + ' of ' + F.GEAR.length + ' earned'), el('div', { class: 'preview', svg: F.draw(f, stages(s), opt(s)) }), el('p', { class: 'note', text: 'You cannot buy any of this. You earn it by doing the real thing.' }),
      SL.map(([k, t]) => el('div', null, el('div', { class: 'grp', text: t }), el('div', { class: 'panel' }, F.GEAR.filter((g) => g.slot === k).map((g) => { const h = have.has(g.id), n = Math.min(g.n, c[g.key]); return el('div', { class: 'claim' + (h ? '' : ' locked') }, el('div', null, el('div', { class: 'nm', text: g.name }), el('div', { class: 'note', text: g.how + (h ? '. Earned.' : '. ' + n + ' of ' + g.n + '.') })), h ? btn(wear[k] === g.id ? 'Take off' : 'Put on', () => put(k, g.id), 'small ' + (wear[k] === g.id ? 'ghost' : 'red'), { 'aria-label': (wear[k] === g.id ? 'Take off ' : 'Put on ') + g.name }) : el('span', { class: 'tag', text: 'Locked' })); }))))];
  }

  /* ---------- helping design the app ---------- */
  const STATE = { new: 'Dad has it', yes: 'Building it', in: 'It is in the app', no: 'Not this time' };
  const listIdeas = () => Object.entries(S().ideas).map(([id, x]) => Object.assign({ id }, x)).sort((a, b) => b.at - a.at);
  function send(q, text) { const id = rid('i'), first = A().S.sum.record.filter((e) => e.kind === 'idea' && e.day === A().today()).length < 2; S().db.doc('ideas/' + id).set({ q: q || '', text, at: Date.now(), state: 'new' }).catch(A().fail); S().ideas = Object.assign({}, S().ideas, { [id]: { q: q || '', text, at: Date.now(), state: 'new' } }); if (first) A().award({ kind: 'idea', sub: 'idea', name: q ? 'Answered a design question' : 'Sent in an idea', stat: 'mind', xp: 5, purse: 0 }); toast(first ? '+5 XP. Dad has it.' : 'Dad has it'); }
  function ideas(s) {
    const L = listIdeas(), box = (id, label, hint, fn) => { const t = el('textarea', { id, maxlength: 400, placeholder: hint }), e = el('p', { class: 'err', role: 'alert' }); return el('div', { class: 'panel stack' }, el('label', { for: id, class: 'big', text: label }), STUDIO.mic(t, e), t, e, btn('Send it to Dad', () => { const v = t.value.trim(); if (v.length < 6) { e.textContent = 'Say a little more.'; return; } STUDIO.hush(); fn(v); draw(s); }, 'red')); };
    const done = L.filter((x) => x.state === 'in');
    return [top('My fighter', () => show('home')), head('You are the designer', 'Version ' + STUDIO.version()), btn('Open the studio', () => { STUDIO.start(); show('studio'); }, 'red wide'), box('idea', 'Got your own idea?', 'A new prize, a new punch, a new partner, anything', (v) => send('', v)),
      done.length ? el('div', null, el('div', { class: 'grp', text: 'Designed by ' + (S().config.name || 'you') }), el('div', { class: 'panel' }, done.map((x) => el('p', { class: 'ok-item', text: x.text })))) : null,
      L.length ? el('div', null, el('div', { class: 'grp', text: 'Everything you sent' }), el('div', { class: 'panel' }, L.map((x) => el('div', { class: 'ok-item' }, x.q ? el('span', { class: 'note', text: x.q }) : null, el('p', { text: x.text }), el('span', null, el('span', { class: 'tag ' + (x.state === 'in' ? 'ok' : x.state === 'no' ? '' : 'wait'), text: STATE[x.state] || STATE.new })), x.reply ? el('p', { class: 'quote', text: 'Dad: ' + x.reply }) : null)))) : null];
  }
  // Dad's side of it
  function forDad() {
    const L = listIdeas(), todo = L.filter((x) => !x.wish && (x.state === 'new' || x.state === 'yes')), W = S().rewards.filter((r) => r.wish && r.active !== false), D = Object.entries((S().dad || {}).list || {}).filter(([, x]) => !x.off), set = (x, v) => { S().db.doc('ideas/' + x.id).merge(v).catch(A().fail); };
    return [W.map((r) => el('div', { class: 'ok-item' }, el('span', { class: 'note', text: 'A prize he would work a month for' }), el('div', { class: 'nm', text: r.name }), el('div', { class: 'row-btns' }, btn('Set the price', () => DadCorner.prize(r), 'small red')))), D.map(([id, x]) => el('div', { class: 'ok-item' }, el('span', { class: 'note', text: 'He put this on your card' }), el('div', { class: 'nm', text: x.name }), el('div', { class: 'row-btns' }, btn('Take it off', () => S().db.doc('dad/main').merge({ list: { [id]: { off: true } } }).catch(A().fail), 'small ghost', { 'aria-label': 'Take off: ' + x.name })))), todo.length ? todo.map((x) => el('div', { class: 'ok-item' }, x.q ? el('span', { class: 'note', text: x.q }) : el('span', { class: 'note', text: 'His own idea' }), el('div', { class: 'nm', text: x.text }), el('div', { class: 'row-btns' }, x.state === 'yes' ? null : btn('We will do it', () => set(x, { state: 'yes' }), 'small red'), btn('It is in', () => set(x, { state: 'in' }), 'small'), btn('Answer him', () => A().form('Answer him', [{ id: 'a', label: 'What do you want to tell him?', type: 'long', value: x.reply || '' }, { id: 'no', label: 'Not doing this one', type: 'check', value: false }], 'Save', (v) => { set(x, Object.assign({ reply: v.a.trim() }, v.no ? { state: 'no' } : {})); }), 'small ghost')))) : W.length || D.length ? null : el('p', { class: 'empty', text: 'Nothing new from him. He designs from the red button under his fighter.' }), L.length ? btn('Copy all his answers', async () => { const t = L.slice().reverse().map((x) => (x.q ? x.q + '\n' : 'His own idea:\n') + x.text).join('\n\n'); try { await navigator.clipboard.writeText(t); toast('Copied'); } catch (e) { sheet('His answers', el('textarea', { class: 'tall' }, t)); } }, 'ghost') : null];
  }
  return { scene, news, draw, forDad, fresh: () => listIdeas().filter((x) => x.state === 'new' && !x.wish).length + S().rewards.filter((r) => r.wish && r.active !== false).length, cfg, stages, stageBox, auto(s) { if (view !== 'studio') draw(s); }, reset: () => { sig = ''; }, open };
})();
