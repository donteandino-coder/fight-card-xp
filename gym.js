// The workout: rounds of jump rope with a bell, then four moves. He can split it up any way he wants during the day.
const GymRoom = (() => {
  'use strict';
  const { el, btn, toast, head, ask } = UI, A = () => APP, S = () => APP.S; let tick = 0, run = null, lock = null;
  const MOVES = [['push', 'Push-ups', 'Back flat like a board. Knees down is fine.'], ['sit', 'Sit-ups', 'Hands on your chest, not pulling your neck.'], ['squat', 'Squats', 'Heels stay down, chest up, sit back like a chair.'], ['burpee', 'Burpees', 'Step back and step up if jumping gets sloppy.']];
  const work = () => Object.assign({ start: 10, from: 1, cap: 25, rope: 3, sec: 60 }, S().config.work || {}), task = () => S().tasks.find((t) => t.id === 't-work');
  const st = () => { const g = S().gym || {}; return g.day === A().today() ? g : { day: A().today() }; };
  const put = (v) => { S().gym = Object.assign({}, st(), v); S().db.doc('gym/main').set(S().gym).catch(A().fail); };
  const reps = () => st().n || DAILY.reps(S().config, S().sum.level), did = () => [...A().every()].some((e) => e.day === A().today() && e.taskId === 't-work'), week = () => DAILY.worked(S().days, A().monday(A().today()), A().today());
  const clock = (s) => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  async function awake(on) { try { if (on && navigator.wakeLock) lock = await navigator.wakeLock.request('screen'); else if (lock) { await lock.release(); lock = null; } } catch (e) { /* the phone decides */ } }
  function stop() { clearInterval(tick); run = null; awake(false); }
  function rope() {
    const w = work(); A().bell(1); run = { end: Date.now() + w.sec * 1000, warn: false }; if (!st().from) put({ from: Date.now() }); awake(true); clearInterval(tick);
    tick = setInterval(() => { if (!run) return; const left = Math.max(0, Math.ceil((run.end - Date.now()) / 1000)), c = document.getElementById('rope-clock'); if (c) c.textContent = clock(left); if (left <= 10 && left > 0 && !run.warn && w.sec > 20) { run.warn = true; if (c) c.classList.add('hot'); } if (!left) { stop(); A().bell(3); put({ rope: (st().rope || 0) + 1, n: reps() }); draw(); } }, 200); draw();
  }
  // Dad sees how long it really took. Just the facts, he decides.
  function times() { const g = st(), T = Object.values(g.ts || {}), c = (x) => A().clock(x); if (!g.from || T.length < 2) return ''; const m = (Math.max(...T) - Math.min(...T)) / 6e4; return ' Started ' + c(g.from) + ', sent ' + c(Date.now()) + '. ' + (m < 2 ? 'All four moves were tapped within ' + (m < 1 ? 'a minute' : 'two minutes') + ' of each other. Ask him to show you a few.' : 'The four moves were spread over ' + Math.round(m) + ' minutes.'); }
  function send() {
    const w = work(), n = reps(), t = task(); if (did()) return; A().award({ kind: 'task', taskId: 't-work', name: 'The workout: ' + w.rope + ' rounds of rope, ' + n + ' each', note: 'Jump rope ' + w.rope + ' x ' + clock(w.sec) + ', ' + n + ' push-ups, sit-ups, squats and burpees.' + times(), stat: 'body', status: 'pending' }); A().bell(3); toast('Sent to Dad. ' + A().plus(t.xp, t.purse) + ' when he OKs it');
  }
  function draw() {
    const box = document.getElementById('gym'), g = st(), w = work(), n = reps(), t = task(), r = Math.min(w.rope, g.rope || 0), all = r >= w.rope && MOVES.every(([k]) => g[k]), done = did(), max = week() >= DAILY.WORKOUTS, top = el('div', { class: 'bar' }, el('button', { type: 'button', class: 'link', text: 'Back to the card', onclick: () => A().go('card') }), el('span', { class: 'kicker', text: 'Workout ' + Math.min(DAILY.WORKOUTS, week() + 1) + ' of ' + DAILY.WORKOUTS }));
    if (done) { box.replaceChildren(top, head('Workout in', A().plus(t.xp, t.purse)), el('div', { class: 'panel stack nice' }, el('p', { class: 'big win', text: 'That is extra. Nobody made you.' }), el('p', { text: 'Drink some water. Dad has it.' }), btn('Back to the card', () => A().go('card'), 'red'))); return; }
    if (max) { box.replaceChildren(top, head('Rest', 'Five this week'), el('div', { class: 'panel stack' }, el('p', { class: 'big', text: 'Five workouts is the max for a week.' }), el('p', { text: 'Rest is when you get stronger. Today counts as done without it.' }))); return; }
    box.replaceChildren(top, head('The workout', A().plus(t.xp, t.purse)), el('p', { class: 'note', text: 'Do it all at once or split it up through the day. Good form beats fast. If something hurts, stop and tell Dad.' }),
      el('div', { class: 'panel stack' + (r >= w.rope ? ' nice' : '') }, el('p', { class: 'big', text: 'Jump rope' }), el('div', { class: 'rounds', 'aria-label': r + ' of ' + w.rope + ' rounds' }, Array.from({ length: w.rope }, (_, i) => el('i', { class: i < r ? 'on' : '' }))), run ? [el('p', { class: 'clock', id: 'rope-clock', text: clock(Math.max(0, Math.ceil((run.end - Date.now()) / 1000))) }), btn('Stop', () => { stop(); draw(); }, 'ghost')] : r >= w.rope ? el('p', { class: 'note', text: 'All rounds done.' }) : [el('p', { class: 'note', text: 'Rounds are ' + clock(w.sec) + '. Tripping is part of it, keep going. Rest as long as you need between rounds.' }), btn('Start round ' + (r + 1), rope, 'red')]),
      el('div', { class: 'panel' }, MOVES.map(([k, name, tip]) => el('div', { class: 'task' }, el('div', null, el('div', { class: 'nm', text: n + ' ' + name.toLowerCase() }), el('div', { class: 'note', text: tip })), el('div', { class: 'side' }, g[k] ? el('button', { type: 'button', class: 'tag ok', text: 'Done', 'aria-label': 'Undo ' + name, onclick: () => { put({ [k]: false }); draw(); } }) : btn('Did it', () => { put({ [k]: true, n, from: st().from || Date.now(), ts: Object.assign({}, st().ts, { [k]: Date.now() }) }); A().bell(1); draw(); }, '', { 'aria-label': 'Did it: ' + name }))))),
      btn(all ? 'Send it to Dad' : 'Finish it all to send it', () => { send(); draw(); }, 'red', { disabled: !all }), el('p', { class: 'note', text: n < w.cap ? 'Every level you gain adds one rep, up to ' + w.cap + '.' : 'You are at the top number.' }));
  }
  return { draw, reps, did, week, leave: stop, busy: () => !!run };
})();
