// One new thing every Monday. No deadline: a week he misses stays open until he gets it.
const DROPS = (() => {
  const FIRST = '2026-12-28', XP = 30, PURSE = 10;
  const L = [
    { t: 'Play Dad', ask: 'Finish one full chess game against Dad.', key: 'duo', n: 1, item: 'table', name: 'A chess table for your gym' },
    { t: 'Four full cards', ask: 'Fill the whole card on four days.', key: 'full', n: 4, emblem: 'crown', name: 'A crown for your chest' },
    { t: 'Four days of Spanish', ask: 'Do your Spanish on four days.', key: 'span', n: 4, partner: { id: 'w-rosa', name: 'Rosa la Reina', add: 60, style: 'queen', note: 'Talks trash in Spanish. Her queen comes out swinging.' }, name: 'A new partner, Rosa la Reina' },
    { t: 'Turn pages', ask: 'Finish eight reading rounds.', key: 'reads', n: 8, item: 'chair', name: 'A reading chair for your gym' },
    { t: 'Extra work', ask: 'Finish the workout three times.', key: 'work', n: 3, emblem: 'flame', name: 'A flame for your chest' },
    { t: 'Three wins', ask: 'Win three chess games.', key: 'wins', n: 3, partner: { id: 'w-train', name: 'Night Train', add: 100, style: 'checks', power: 'fast', note: 'Comes out of the gate flying. Hold on, then hit back.' }, name: 'A new partner, Night Train' },
    { t: 'Gym rat', ask: 'Box on four days.', key: 'box', n: 4, item: 'speed', name: 'A speed bag for your gym' },
    { t: 'Sharp eyes', ask: 'Solve five chess puzzles.', key: 'puz', n: 5, emblem: 'knight', name: 'A knight for your chest' },
    { t: 'World traveler', ask: 'Win a Spanish belt.', key: 'belt', n: 1, item: 'globe', name: 'A globe for your gym' },
    { t: 'Best of three', ask: 'Play Dad three times.', key: 'duo', n: 3, partner: { id: 'w-ghost', name: 'Second Round Sal', add: 140, style: 'trades', power: 'back', note: 'You think you got him. You did not.' }, name: 'A new partner, Second Round Sal' },
  ];
  const day = (k) => Date.UTC(...k.split('-').map((v, i) => (i === 1 ? v - 1 : +v))) / 864e5, week = (k) => Math.floor((day(k) - day(FIRST)) / 7);
  function count(key, from, S) { let n = 0; for (const [k, d] of S.days) { if (k < from) continue; const E = Object.entries(d.entries || {}).filter(([, e]) => e && e.status === 'approved'), has = (f) => E.filter(f).length; n += key === 'duo' ? has(([, e]) => e.sub === 'duo') : key === 'full' ? has(([id]) => id.startsWith('perf-')) : key === 'span' ? Math.min(1, has(([, e]) => e.taskId === 't-span')) : key === 'reads' ? has(([, e]) => e.taskId === 't-read') : key === 'work' ? has(([, e]) => e.taskId === 't-work') : key === 'box' ? Math.min(1, has(([, e]) => e.taskId === 't-gym-in' || e.taskId === 't-train')) : key === 'puz' ? has(([, e]) => /puzzle/i.test(e.name || '')) : key === 'belt' ? has(([, e]) => e.sub === 'spanbelt') : 0; } if (key === 'wins') n = ((S.chess || {}).log || []).filter((g) => g.res === 1 && g.at >= (day(from) + .2) * 864e5).length; return n; }
  const monday = (i) => new Date((day(FIRST) + i * 7) * 864e5).toISOString().slice(0, 10);
  // every drop that has opened, oldest first
  const open = (today, S) => { const w = Math.min(week(today), L.length - 1), won = (S.fighter || {}).drops || {}; return Array.from({ length: w + 1 }, (_, i) => Object.assign({ i, id: 'drop-' + monday(i), from: monday(i), got: !!won[i] }, L[i], { have: Math.min(L[i].n, count(L[i].key, monday(i), S)) })); };
  const partners = (S) => L.filter((d, i) => d.partner && ((S.fighter || {}).drops || {})[i]).map((d) => { const i = L.indexOf(d), at = ((S.fighter.drops || {})[i] || {}).r || 600; return Object.assign({}, d.partner, { r: at }); });
  return { L, FIRST, XP, PURSE, week, open, partners };
})();
if (typeof module !== 'undefined') module.exports = DROPS;
