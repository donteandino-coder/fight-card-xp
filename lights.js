// Lights out. After bedtime the app closes itself until morning. Dad's corner still opens with the code.
const LIGHTS = (() => {
  'use strict';
  const { $, el, btn } = UI, A = () => APP, S = () => APP.S, mins = (s) => { const [h, m] = String(s).split(':').map(Number); return h * 60 + m; };
  const rules = (c) => Object.assign({ on: true, week: '21:00', end: '23:00', open: '05:00' }, (c || {}).lights || {});
  // Which night it is. Two in the morning still belongs to the night before. Dad can let him stay up for one night: lights.late holds that date.
  const nightOf = (d, r) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() - (d.getHours() * 60 + d.getMinutes() < mins(r.open) ? 1 : 0)); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
  const upLate = () => { const r = rules(S().config); return r.late === nightOf(new Date(), r); };
  const stayUp = () => { const r = rules(S().config), on = !upLate(); S().db.doc('config/main').merge({ lights: Object.assign({}, r, { late: on ? nightOf(new Date(), r) : '' }) }).catch(A().fail); UI.toast(on ? 'No lights out tonight' : 'Bedtime is back on'); };
  // out: should he be in bed? For how long? at: tonight's time. late: past midnight, so it still counts as last night.
  function state(d, c) {
    const r = rules(c), now = d.getHours() * 60 + d.getMinutes(), open = mins(r.open), early = now < open, night = early ? (d.getDay() + 6) % 7 : d.getDay(), week = night > 0 && night < 6, at = week ? r.week : r.end, end = mins(at); if (!r.on || r.late === nightOf(d, r)) return { out: false, late: !!r.on, left: 1e9, past: 0, at, week, open: r.open };
    const past = (early ? now + 1440 : now) - end; return { out: past >= 0, past, left: early ? 0 : end - now, at, week, open: r.open };
  }
  // He gets to finish what he already started: a reading round, a lesson, a game. Not forever.
  function finishing(p) { if (BookRoom.live()) return p < 45; if (S().tab === 'chess' && ChessGym.deep) return p < 15; if (S().tab === 'span' && SpanishRoom.live) return p < 15; if (S().tab === 'books' && BookRoom.deep) return p < 45; return false; }
  let sig = '';
  function draw() {
    if (planned()) plan(); const box = $('lights'), t = state(new Date(), S().config), on = t.out && LINK.who !== 'dad' && S().tab !== 'dad' && !finishing(t.past); if (!on) { if (!box.hidden) { box.hidden = true; box.replaceChildren(); sig = ''; document.body.classList.remove('dark'); } return false; }
    const T = S().tasks, bed = T.find((x) => x.id === 't-bed9' && x.active !== false), home = T.find((x) => x.id === 't-home'), done = (x) => !!x && [...A().every()].some((e) => e.taskId === x.id && e.day === A().today()), inBed = done(bed), canBed = bed && !inBed && t.past <= 45, n = new Date(), hm = n.getHours() * 60 + n.getMinutes(), late = home && A().due(home) && !done(home) && hm >= mins(home.from) && hm <= mins(home.to), k = [inBed, canBed, late, t.week, t.at].join();
    if (k !== sig) { sig = k; box.replaceChildren(el('div', { class: 'in' }, el('div', { class: 'moon', 'aria-hidden': 'true', svg: '<svg viewBox="0 0 200 120"><path d="M118 14a44 44 0 1 0 34 70 36 36 0 1 1-34-70z" fill="#F3C32F"/><g fill="#FFF6DC"><circle cx="40" cy="30" r="3"/><circle cx="64" cy="92" r="2.500"/><circle cx="168" cy="26" r="3.500"/><circle cx="182" cy="72" r="2"/><circle cx="24" cy="70" r="2"/></g></svg>' }), el('span', { class: 'kicker', text: 'Lights out ' + A().hhmm(t.at) }), el('h2', { id: 'lt-big', text: inBed ? 'Goodnight' : t.week ? 'You should be in bed right now!' : 'Go to bed' }),
      el('p', { text: inBed ? 'Dad has it. See you in the morning.' : 'Everything you did today is saved. Fighters get stronger while they sleep.' }), late ? btn('I just got home', () => A().checkIn(home), '') : null, canBed ? btn('Phone is charging. Goodnight', () => { A().claim(bed); }, 'red') : null, el('p', { class: 'note', text: 'Opens again at ' + A().hhmm(t.open) + '.' }), el('button', { type: 'button', class: 'link', text: 'Dad', 'aria-label': "Dad's corner", onclick: () => A().go('dad') }))); }
    if (box.hidden) { box.hidden = false; document.body.classList.add('dark'); UI.close(); } return true;
  }
  // The heads-up on his card in the last hour.
  function soon() { const t = state(new Date(), S().config); if (t.late && new Date().getHours() >= 17) return el('p', { class: 'waitline', text: 'Dad said you can stay up tonight.' }); return t.out || t.left > 60 ? null : el('p', { class: 'waitline', text: 'Lights out at ' + A().hhmm(t.at) + '. ' + t.left + (t.left === 1 ? ' minute left.' : ' minutes left.') }); }
  // In the iPhone app: a heads-up ten minutes before bedtime, every night, even with the app closed.
  let told = ''; function plan() {
    const N = window.NATIVE; if (!N || LINK.who === 'dad') return; const r = rules(S().config), up = upLate(), k = JSON.stringify(r) + up, now = new Date().getDay() + 1; if (k === told) return; told = k; try { localStorage.setItem('fightcard.alerts', '1'); } catch (e) { /* fine */ }
    for (let d = 1; d <= 7; d++) { const id = 'bed' + d; if (!r.on || (up && d === now)) { N.unring(id); continue; } const week = d >= 2 && d <= 6, m = mins(week ? r.week : r.end) - 10; N.ring(id, { day: d, hour: Math.floor(m / 60), min: m % 60, title: 'Ten minutes to lights out', body: 'Finish up and put the phone on the charger.' }).catch(() => {}); }
  }
  const planned = () => { try { return !!window.NATIVE && localStorage.getItem('fightcard.alerts') === '1'; } catch (e) { return false; } };
  const edit = () => { const r = rules(S().config); A().form('Lights out', [{ id: 'on', label: 'Close the app at bedtime', type: 'check', value: r.on }, { id: 'week', label: 'Monday to Friday', type: 'time', value: r.week }, { id: 'end', label: 'Saturday and Sunday', type: 'time', value: r.end }, { id: 'open', label: 'Opens in the morning', type: 'time', value: r.open }], 'Save', (v) => { const ok = (x) => /^\d\d:\d\d$/.test(x); if (!ok(v.week) || !ok(v.end) || !ok(v.open)) return 'Put in all three times.'; if (mins(v.week) < 1020 || mins(v.end) < 1020) return 'Bedtime has to be 5 PM or later.'; if (mins(v.open) > 720) return 'It has to open before noon.'; S().db.doc('config/main').merge({ lights: { on: !!v.on, week: v.week, end: v.end, open: v.open } }).catch(A().fail); }); };
  return { state, draw, soon, edit, plan, stayUp, upLate };
})();
