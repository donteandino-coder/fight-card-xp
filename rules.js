// Game rules for the fight card. Pure functions only: no DOM, no storage.
// Loaded as a plain script in the page (global RULES) and by node for tests.
const RULES = (() => {
  const STATS = [
    { id: 'discipline', name: 'Discipline', note: 'check-ins and routines' },
    { id: 'mind', name: 'Mind', note: 'reading and schoolwork' },
    { id: 'body', name: 'Body', note: 'boxing and training' },
    { id: 'home', name: 'Home', note: 'chores' },
  ];

  // Rank comes from the overall level. A good week is one level, so Legend is a full year of good weeks.
  const RANKS = [
    { min: 1, name: 'Rookie' },
    { min: 3, name: 'Prospect' },
    { min: 6, name: 'Contender' },
    { min: 12, name: 'Champion' },
    { min: 20, name: 'Undisputed' },
    { min: 35, name: 'Hall of Famer' },
    { min: 52, name: 'Legend' },
    { min: 104, name: 'Immortal' },
  ];

  // Every level costs the same: five full school days.
  const MAIN = { base: 500, step: 0 };
  // Each stat levels on its own, faster curve.
  const STAT = { base: 40, step: 20 };

  function levelFrom(xp, curve) {
    let level = 1;
    let need = curve.base;
    let into = Math.max(0, Math.floor(Number(xp) || 0));
    while (into >= need) {
      into -= need;
      level += 1;
      need = curve.base + curve.step * (level - 1);
    }
    return { level, into, need };
  }

  function rankFor(level) {
    let index = 0;
    RANKS.forEach((r, i) => { if (level >= r.min) index = i; });
    const next = RANKS[index + 1] || null;
    return { index, name: RANKS[index].name, next };
  }

  function pad(n) { return String(n).padStart(2, '0'); }

  // Local calendar day, so "today" follows the phone's clock.
  function dayKey(date) {
    return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate());
  }

  function shiftDay(key, delta) {
    const [y, m, d] = key.split('-').map(Number);
    const date = new Date(y, m - 1, d + delta, 12);
    return dayKey(date);
  }

  // Days in a row with at least one approved entry.
  // Today does not break the streak while it is still empty.
  // One missed day is forgiven in any 7-day stretch, if the day before it counted.
  function streak(activeDays, todayKey) {
    let count = 0;
    let key = todayKey;
    if (!activeDays.has(key)) key = shiftDay(key, -1);
    let sinceMiss = 99;
    for (let i = 0; i < 730; i += 1) {
      if (activeDays.has(key)) {
        count += 1;
        sinceMiss += 1;
      } else if (count > 0 && sinceMiss >= 6 && activeDays.has(shiftDay(key, -1))) {
        sinceMiss = 0;
      } else {
        break;
      }
      key = shiftDay(key, -1);
    }
    return count;
  }

  function num(v) {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
  }

  // days: array of { day: 'YYYY-MM-DD', entries: { id: entry } }
  // entry kinds: task, bonus, boss (earn) and redeem (spend).
  function summarize(days, config, todayKey) {
    const statXp = { discipline: 0, mind: 0, body: 0, home: 0 };
    const todayCount = {};
    const pending = [];
    const requested = [];
    const record = [];
    const active = new Set();
    const month = todayKey.slice(0, 7);
    let xp = 0;
    let earned = 0;
    let spent = 0;
    let cashMonth = 0;
    let xpToday = 0;

    for (const d of days) {
      const entries = (d && d.entries) || {};
      for (const id of Object.keys(entries)) {
        const e = entries[id];
        if (!e || e.status === 'void') continue;
        const row = Object.assign({ id, day: d.day }, e);
        if (e.kind === 'redeem') {
          spent += num(e.cost);
          if (e.rtype === 'cash' && String(d.day).slice(0, 7) === month) cashMonth += num(e.cashCents);
          if (e.status === 'requested') requested.push(row);
          record.push(row);
          continue;
        }
        if (e.kind === 'task' && d.day === todayKey && e.taskId) {
          todayCount[e.taskId] = todayCount[e.taskId] || { approved: 0, pending: 0 };
          todayCount[e.taskId][e.status === 'pending' ? 'pending' : 'approved'] += 1;
        }
        if (e.status === 'pending') {
          pending.push(row);
          record.push(row);
          continue;
        }
        xp += num(e.xp);
        earned += num(e.purse);
        if (statXp[e.stat] !== undefined) statXp[e.stat] += num(e.xp);
        if (d.day === todayKey) xpToday += num(e.xp);
        if (e.kind === 'task') active.add(d.day);
        record.push(row);
      }
    }

    const main = levelFrom(xp + num(config && config.carry), MAIN);
    const levelBonus = Math.max(0, num(config && config.levelBonus)) * (main.level - 1);
    const stats = STATS.map((s) => Object.assign({ xp: statXp[s.id] }, s, levelFrom(statXp[s.id], STAT)));
    const byTime = (a, b) => num(b.at) - num(a.at);
    record.sort(byTime);
    pending.sort(byTime);
    requested.sort(byTime);

    return {
      xp,
      xpToday,
      level: main.level,
      into: main.into,
      need: main.need,
      rank: rankFor(main.level),
      stats,
      earned,
      levelBonus,
      spent,
      purse: earned + levelBonus - spent,
      cashMonth,
      todayCount,
      pending,
      requested,
      record,
      streak: streak(active, todayKey),
    };
  }

  // Title fight: count approved runs of one task between two days.
  function bossProgress(days, boss) {
    if (!boss || !boss.taskId) return 0;
    let n = 0;
    for (const d of days) {
      if (boss.start && d.day < boss.start) continue;
      if (boss.deadline && d.day > boss.deadline) continue;
      const entries = (d && d.entries) || {};
      for (const id of Object.keys(entries)) {
        const e = entries[id];
        if (e && e.kind === 'task' && e.status === 'approved' && e.taskId === boss.taskId) n += 1;
      }
    }
    return n;
  }

  function money(cents) {
    const v = num(cents) / 100;
    return '$' + (Number.isInteger(v) ? String(v) : v.toFixed(2));
  }

  return { STATS, RANKS, MAIN, STAT, levelFrom, rankFor, dayKey, shiftDay, streak, summarize, bossProgress, money };
})();

if (typeof module !== 'undefined') module.exports = RULES;
