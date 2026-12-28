// The daily challenges. Pure rules only, so every kind of week can be played out in a test.
//   School day: left home, got to school, left school, got home, Spanish, chess, reading.
//   Any other day: Spanish, chess, reading, workout.
// One level is 500 XP, which is five full school days. The weekend can make up for a rough week.
const DAILY = (() => {
  const SCHOOL = ['t-out', 't-school', 't-left', 't-home', 't-span', 't-chess', 't-read'], OFF = ['t-span', 't-chess', 't-read', 't-work'];
  const R = typeof RULES !== 'undefined' ? RULES : require('./rules.js');
  const LEVEL = R.MAIN.base, WORKOUTS = 5;
  const wd = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12).getDay(); }, monday = (k) => R.shiftDay(k, -((wd(k) + 6) % 7));
  const pay = (c) => Object.assign({ xp: 20, purse: 8, pick: 15, screen: '20 more minutes of game time', activity: '20 minutes with Dad, your pick', week: 500, comeback: 100 }, (c && c.perfect) || {});
  const camp = (c) => Object.assign({ x4: 100, p4: 40, x5: 150, p5: 60 }, (c && c.campPay) || {});
  function school(c, k) { const w = wd(k); if (w === 0 || w === 6) return false; if (c.schoolFrom && k < c.schoolFrom) return false; if (c.schoolTo && k > c.schoolTo) return false; return !(c.off && c.off[k]); }
  const live = (d) => Object.values((d && d.entries) || {}).filter((e) => e && e.status !== 'void');
  const worked = (days, mon, before) => { let n = 0; for (let i = 0; i < 7; i++) { const k = R.shiftDay(mon, i); if (before && k >= before) break; if (live(days.get(k)).some((e) => e.taskId === 't-work' && e.status === 'approved')) n++; } return n; };
  // state of each challenge that day: '' not yet, 'wait' needs Dad, 'ok', or 'rest' when he already did his five workouts
  function day(days, c, k, off) {
    const E = live(days.get(k)), s = school(c, k), L = (s ? SCHOOL : OFF).filter((id) => !off || !off.has(id)).map((id) => { const M = E.filter((e) => e.kind === 'task' && e.taskId === id); let st = M.some((e) => e.status === 'approved') ? 'ok' : M.length ? 'wait' : ''; if (id === 't-work' && !st && worked(days, monday(k), k) >= WORKOUTS) st = 'rest'; return { id, st }; });
    const done = L.filter((x) => x.st).length; return { k, school: s, L, done, of: L.length, all: done === L.length, perfect: L.length > 0 && L.every((x) => x.st === 'ok' || x.st === 'rest') };
  }
  function weekXp(days, mon, skip) { let x = 0; for (let i = 0; i < 7; i++) { const d = days.get(R.shiftDay(mon, i)); for (const [id, e] of Object.entries((d && d.entries) || {})) if (e && e.status === 'approved' && e.kind !== 'redeem' && id !== skip) x += Number(e.xp) || 0; } return x; }
  // Bonuses that are owed and not written down yet. Looks back two weeks, because Dad may OK things late.
  function owed(days, c, today, off) {
    const out = [], P = pay(c), has = (k, id) => { const d = days.get(k); return !!(d && d.entries && d.entries[id]); }, from = c.dailyFrom || today;
    for (let i = 13; i >= 0; i--) { const k = R.shiftDay(today, -i); if (k < from) continue; if (!has(k, 'perf-' + k) && day(days, c, k, off).perfect) out.push({ day: k, id: 'perf-' + k, e: { kind: 'bonus', sub: 'perfect', name: 'Full card', stat: 'discipline', xp: P.xp, purse: P.purse, status: 'approved' } }); }
    for (const mon of [R.shiftDay(monday(today), -7), monday(today)]) {
      const sat = R.shiftDay(mon, 5), sun = R.shiftDay(mon, 6), D = [0, 1, 2, 3, 4].map((i) => R.shiftDay(mon, i)); if (sun < from) continue;
      if (sun <= today && !has(sun, 'come-' + mon) && day(days, c, sat, off).perfect && day(days, c, sun, off).perfect && weekXp(days, mon) < LEVEL) out.push({ day: sun, id: 'come-' + mon, e: { kind: 'bonus', sub: 'comeback', name: 'Weekend comeback', stat: 'discipline', xp: P.comeback, purse: 0, status: 'approved' } });
      if (D[0] >= from && !has(D[4], 'five-' + mon) && D[4] <= today && D.every((k) => has(k, 'perf-' + k) || day(days, c, k, off).perfect)) out.push({ day: D[4], id: 'five-' + mon, e: { kind: 'bonus', sub: 'five', name: 'Five full cards in a row', stat: 'discipline', xp: 0, purse: 0, status: 'approved' } });
    }
    return out;
  }
  // full cards he has not picked a reward for, and five-for-five weeks not cashed in
  function picks(days) { const have = new Set(), P = [], F = []; for (const d of days.values()) for (const [id, e] of Object.entries(d.entries || {})) if (e && e.status !== 'void') { have.add(id); if (id.startsWith('perf-')) P.push(id.slice(5)); if (id.startsWith('five-')) F.push(id.slice(5)); } return { days: P.filter((k) => !have.has('pick-' + k)).sort(), weeks: F.filter((k) => !have.has('fpick-' + k)).sort() }; }
  // the most he can still add this week by finishing his challenges
  function left(days, c, today, off, xpOf) { const mon = monday(today), P = pay(c), X = { 't-out': 5, 't-school': 5, 't-left': 5, 't-home': 5, 't-span': 20, 't-chess': 20, 't-read': 20, 't-work': 75 }; let n = 0; for (let i = 0; i < 7; i++) { const k = R.shiftDay(mon, i); if (k < today) continue; const d = day(days, c, k, off); for (const x of d.L) if (!x.st) n += xpOf && xpOf(x.id) != null ? xpOf(x.id) : X[x.id]; if (!d.perfect) n += P.xp; } return n; }
  function won(days, c) { const M = new Set(), from = c.dailyFrom ? monday(c.dailyFrom) : ''; for (const k of days.keys()) M.add(monday(k)); return [...M].filter((m) => m >= from && weekXp(days, m) >= LEVEL).sort(); }
  // weeks won back to back. The week he is in never breaks it, and one lost week is forgiven in any six.
  function run(W, today) { const s = new Set(W); let m = monday(today), n = 0, since = 9; if (!s.has(m)) m = R.shiftDay(m, -7); for (let i = 0; i < 300; i++) { if (s.has(m)) { n++; since++; } else if (n && since >= 5 && s.has(R.shiftDay(m, -7))) since = 0; else break; m = R.shiftDay(m, -7); } return n; }
  const reps = (c, level) => { const w = Object.assign({ start: 10, from: 1, cap: 25 }, c.work || {}); return Math.max(1, Math.min(w.cap, w.start + Math.max(0, level - w.from))); };
  return { SCHOOL, OFF, LEVEL, WORKOUTS, pay, camp, school, day, weekXp, owed, picks, left, won, run, reps, worked, monday };
})();
if (typeof module !== 'undefined') module.exports = DAILY;
