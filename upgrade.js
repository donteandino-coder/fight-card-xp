// Brings a card saved by an older version up to the new rules. Nothing he earned is lost: he keeps his level and his place in it.
const UPGRADE = (() => {
  const OLD = { 't-school': [5, 1], 't-left': [5, 1], 't-home': [5, 1], 't-gym-in': [10, 0], 't-routine': [10, 2], 't-bag': [5, 1], 't-read': [20, 5], 't-hw': [20, 5], 't-study': [20, 5], 't-train': [30, 0], 't-bed': [5, 1], 't-room': [10, 3], 't-dish': [10, 3], 't-bed9': [15, 4] };
  function run(m, seed, R) {
    const c = m['config/main']; if (!c || (c.rev || 1) >= 2) return false;
    let xp = 0; for (const [p, d] of Object.entries(m)) if (p.startsWith('days/')) for (const e of Object.values(d.entries || {})) if (e && e.status === 'approved' && e.kind !== 'redeem') xp += Number(e.xp) || 0;
    const o = R.levelFrom(xp, { base: 100, step: 50 }); c.carry = Math.max(0, Math.ceil((o.level - 1 + o.into / o.need) * R.MAIN.base) - xp); c.work = Object.assign({}, seed.config.work, { from: o.level });
    for (const [id, t] of Object.entries(seed.tasks)) { const k = 'tasks/' + id, h = m[k]; if (!h) { m[k] = JSON.parse(JSON.stringify(t)); continue; } const was = OLD[id]; if (!was) continue; if (h.xp === was[0]) h.xp = t.xp; else if (h.xp === was[0] + 10) h.xp = t.xp + 5; if (h.purse === was[1]) h.purse = t.purse; for (const f of ['order', 'days', 'school', 'auto', 'place']) if (t[f] !== undefined) h[f] = t[f]; if (id === 't-home' && h.from === undefined) h.from = t.from; }
    if (m['tasks/t-move']) m['tasks/t-move'].active = false; if (c.cashCapCents === 2000) c.cashCapCents = seed.config.cashCapCents; if (c.levelBonus === 20) c.levelBonus = seed.config.levelBonus;
    for (const f of ['schoolTo', 'off', 'dailyFrom']) if (c[f] === undefined) c[f] = seed.config[f]; if (!c.dailyFrom) c.dailyFrom = R.dayKey(new Date()); c.rev = 2; return true;
  }
  return { run };
})();
if (typeof module !== 'undefined') module.exports = UPGRADE;
