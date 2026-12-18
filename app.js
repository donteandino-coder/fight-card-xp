// Fight card XP: page logic. Data lives in the artifact database:
//   config/main        ring name, glove color, corner code, cash cap, level bonus
//   tasks/<id>         one document per task
//   rewards/<id>       one document per reward
//   days/<YYYY-MM-DD>  one document per day: { day, entries: { <id>: entry } }
//   boss/current       the title fight
// Totals are always computed from the day documents (see rules.js), never stored.
(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);

  // Build DOM nodes with textContent only, so saved text is never treated as markup.
  function el(tag, props, ...kids) {
    const n = document.createElement(tag);
    if (props) {
      for (const [k, v] of Object.entries(props)) {
        if (v == null || v === false) continue;
        if (k === 'class') n.className = v;
        else if (k === 'text') n.textContent = v;
        else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
        else n.setAttribute(k, v === true ? '' : v);
      }
    }
    for (const c of kids.flat()) {
      if (c == null || c === false) continue;
      n.append(c.nodeType ? c : document.createTextNode(String(c)));
    }
    return n;
  }

  const GLOVES = ['#BF2018', '#1B4B9C', '#1C6E37', '#6B2D8C', '#FF7A00', '#FFFFFF'];
  const KIND_LABEL = { cash: 'Cash', activity: 'With Dad', screen: 'Game or screen time' };
  const LOCK_KEY = 'fightcard.corner';

  const S = {
    db: null,
    got: { config: false, tasks: false, rewards: false, days: false, boss: false },
    def: { config: false, tasks: false, rewards: false, days: false, boss: false },
    config: {},
    configExists: false,
    tasks: [],
    rewards: [],
    days: new Map(),
    boss: null,
    unlocked: false,
    lockRead: false,
    lastLevel: null,
    lastRank: null,
    sheet: null,
    restore: null,
    sum: null,
    avatarKey: '',
  };

  /* ---------- small helpers ---------- */

  function int(v, min, max) {
    let n = Math.round(Number(v));
    if (!Number.isFinite(n)) n = 0;
    return Math.min(max, Math.max(min, n));
  }
  function rid(prefix) {
    return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }
  function today() { return RULES.dayKey(new Date()); }
  function clock(ms) {
    return new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  }
  function shortDay(key) {
    const [y, m, d] = key.split('-').map(Number);
    return new Date(y, m - 1, d, 12).toLocaleDateString([], { month: 'short', day: 'numeric' });
  }
  function loaded() { return Object.values(S.got).every(Boolean); }

  function readLock() {
    try { return localStorage.getItem(LOCK_KEY) === 'open'; } catch (e) { return false; }
  }
  function writeLock(open) {
    try { localStorage.setItem(LOCK_KEY, open ? 'open' : 'locked'); } catch (e) { /* stays for this visit only */ }
  }

  let toastTimer = 0;
  function toast(text) {
    const t = $('toast');
    t.textContent = text;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
  }

  function errText(e) {
    const code = e && e.code;
    if (code === 'loading') return 'Still loading the saved card. Try again in a few seconds.';
    if (code === 'quota_exceeded') return 'Storage for this card is full. Ask Claude to archive old days.';
    if (code === 'invalid_argument' || code === 'not_granted' || code === 'revoked') return 'This view cannot save changes. Open the card signed in as its owner.';
    if (code === 'input') return e.message;
    return 'Could not save. Check the connection and try again.';
  }
  function bad(message) { return { code: 'input', message }; }

  // One write at a time per document.
  const chains = new Map();
  function queue(path, fn) {
    const prev = chains.get(path) || Promise.resolve();
    const next = prev.catch(() => {}).then(fn);
    chains.set(path, next);
    return next;
  }

  /* ---------- writes ---------- */

  // Add or change entries inside one day document. fieldsById: { id: fields }
  function writeEntries(day, fieldsById) {
    const path = 'days/' + day;
    return queue(path, async () => {
      if (!S.db) throw { code: 'not_granted' };
      const ref = S.db.doc(path);
      if (S.days.has(day)) {
        await ref.update({ entries: fieldsById });
      } else if (S.def.days) {
        await ref.set({ day, entries: fieldsById });
        if (!S.days.has(day)) S.days.set(day, { day, entries: Object.assign({}, fieldsById) });
      } else {
        throw { code: 'loading' };
      }
    });
  }

  function saveConfig(fields) {
    return queue('config/main', async () => {
      if (!S.db) throw { code: 'not_granted' };
      const ref = S.db.doc('config/main');
      if (S.configExists) await ref.update(fields);
      else if (S.def.config) { await ref.set(fields); S.configExists = true; }
      else throw { code: 'loading' };
    });
  }

  function countToday(taskId) {
    const c = (S.sum && S.sum.todayCount[taskId]) || { approved: 0, pending: 0 };
    return c;
  }
  function lastToday(taskId) {
    const d = S.days.get(today());
    let best = null;
    if (d && d.entries) {
      for (const e of Object.values(d.entries)) {
        if (e && e.kind === 'task' && e.taskId === taskId && e.status !== 'void' && (!best || e.at > best.at)) best = e;
      }
    }
    return best;
  }

  async function claim(task) {
    const c = countToday(task.id);
    if (c.approved + c.pending >= (task.limit || 1)) return;
    const approved = S.unlocked || !!task.auto;
    const entry = {
      kind: 'task', taskId: task.id, name: task.name, stat: task.stat,
      xp: int(task.xp, 0, 1000), purse: int(task.purse, 0, 1000),
      status: approved ? 'approved' : 'pending', at: Date.now(), by: S.unlocked ? 'corner' : 'fighter',
    };
    try {
      await writeEntries(today(), { [rid('e')]: entry });
      if (approved) toast('+' + entry.xp + ' XP' + (entry.purse ? '  +' + entry.purse + ' purse' : ''));
      else toast('Sent to Dad for the OK');
    } catch (e) { toast(errText(e)); }
  }

  async function setStatus(rows, status) {
    const byDay = new Map();
    for (const r of rows) {
      if (!byDay.has(r.day)) byDay.set(r.day, {});
      byDay.get(r.day)[r.id] = { status };
    }
    try {
      for (const [day, fields] of byDay) await writeEntries(day, fields);
    } catch (e) { toast(errText(e)); }
  }

  async function redeem(r) {
    const sum = S.sum;
    if (!sum || sum.purse < r.cost) return;
    const cap = int(S.config.cashCapCents, 0, 1e7);
    if (r.type === 'cash' && cap > 0 && sum.cashMonth + int(r.cashCents, 0, 1e7) > cap) return;
    const entry = {
      kind: 'redeem', rewardId: r.id, name: r.name, rtype: r.type, cost: int(r.cost, 0, 100000),
      cashCents: r.type === 'cash' ? int(r.cashCents, 0, 1e7) : 0, status: 'requested', at: Date.now(),
    };
    try {
      await writeEntries(today(), { [rid('r')]: entry });
      toast('Asked Dad for: ' + r.name);
    } catch (e) { toast(errText(e)); }
  }

  /* ---------- avatar ---------- */

  function avatarSvg(glove, rankIndex) {
    const g = /^#[0-9a-f]{6}$/i.test(glove || '') ? glove : GLOVES[0];
    const pt = (r, t, cx, cy) => (cx + Math.cos(t) * r).toFixed(1) + ',' + (cy + Math.sin(t) * r).toFixed(1);
    let rays = '';
    for (let i = 0; i < 16; i += 1) {
      const a = (i / 16) * Math.PI * 2;
      rays += '<polygon points="60,60 ' + pt(70, a, 60, 60) + ' ' + pt(70, a + Math.PI / 16, 60, 60) + '" fill="#BF2018"/>';
    }
    let stars = '';
    const n = Math.min(5, rankIndex + 1);
    for (let i = 0; i < n; i += 1) {
      const cx = 60 + (i - (n - 1) / 2) * 15;
      let pts = '';
      for (let k = 0; k < 10; k += 1) pts += pt(k % 2 ? 3 : 7, -Math.PI / 2 + (k * Math.PI) / 5, cx, 15) + ' ';
      stars += '<polygon points="' + pts.trim() + '" fill="#F3C32F" stroke="#17130C" stroke-width="1.5"/>';
    }
    const band = rankIndex >= 1 ? '<rect x="43" y="36" width="34" height="6" fill="#F3C32F"/>' : '';
    const belt = rankIndex >= 3
      ? '<rect x="26" y="99" width="68" height="12" fill="#F3C32F" stroke="#17130C" stroke-width="2"/><circle cx="60" cy="105" r="10" fill="#F3C32F" stroke="#17130C" stroke-width="2"/>'
      : '';
    return '<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Fighter">'
      + '<defs><clipPath id="ring"><circle cx="60" cy="60" r="56"/></clipPath></defs>'
      + '<circle cx="60" cy="60" r="58" fill="#FFF6DC" stroke="#17130C" stroke-width="3"/>'
      + '<g clip-path="url(#ring)">' + rays
      + '<circle cx="60" cy="45" r="17" fill="#17130C"/>' + band
      + '<path d="M20 124 C20 90 40 71 60 71 C80 71 100 90 100 124 Z" fill="#17130C"/>' + belt
      + '<g stroke="#17130C" stroke-width="3">'
      + '<rect x="16" y="60" width="31" height="35" rx="14" fill="' + g + '"/><rect x="22" y="90" width="19" height="9" fill="#FFF6DC"/>'
      + '<rect x="73" y="54" width="31" height="35" rx="14" fill="' + g + '"/><rect x="79" y="84" width="19" height="9" fill="#FFF6DC"/>'
      + '</g></g>' + stars + '</svg>';
  }

  /* ---------- render ---------- */

  let frame = 0;
  function schedule() {
    if (frame) return;
    frame = requestAnimationFrame(() => { frame = 0; render(); });
  }

  function render() {
    if (!loaded()) return;
    if (!S.lockRead && S.got.config) {
      S.unlocked = S.config.pin ? readLock() : true;
      S.lockRead = true;
    }
    if (!S.config.pin) S.unlocked = true;
    const days = [...S.days.values()];
    const sum = RULES.summarize(days, S.config, today());
    S.sum = sum;
    renderHero(sum);
    renderTape(sum);
    renderCard(sum);
    renderJudges(sum);
    renderWindow(sum);
    renderTitle(days);
    renderRecord(sum);
    renderCorner();
    levelCheck(sum);
    if (S.restore) { const r = S.restore; S.restore = null; reopen(r); }
  }

  function renderHero(sum) {
    $('today-label').textContent = new Date().toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
    $('ring-name').textContent = S.config.name || 'Your fighter';
    $('rank-line').textContent = 'Level ' + sum.level + '  \u00b7  ' + sum.rank.name;
    const pct = Math.round((sum.into / sum.need) * 100);
    $('xp-fill').style.width = pct + '%';
    $('xp-track').setAttribute('aria-valuenow', String(pct));
    $('xp-left').textContent = sum.into + ' / ' + sum.need + ' XP';
    $('xp-right').textContent = sum.rank.next
      ? sum.rank.next.name + ' at level ' + sum.rank.next.min
      : 'Top rank';
    $('t-purse').textContent = String(sum.purse);
    $('t-streak').textContent = String(sum.streak);
    $('t-today').textContent = String(sum.xpToday);
    const key = (S.config.glove || '') + '|' + sum.rank.index;
    if (key !== S.avatarKey) {
      S.avatarKey = key;
      $('avatar').innerHTML = avatarSvg(S.config.glove, sum.rank.index);
    }
  }

  function renderTape(sum) {
    const rows = sum.stats.map((s) => el('div', { class: 'stat' },
      el('div', { class: 'nm' }, s.name, el('small', { text: s.note })),
      el('div', { class: 'lv', text: 'LV ' + s.level + '  ' + s.into + '/' + s.need }),
      el('div', { class: 'bar' }, el('i', { style: 'width:' + Math.round((s.into / s.need) * 100) + '%' }))));
    $('tape-body').replaceChildren(...rows);
  }

  function renderCard(sum) {
    const tasks = S.tasks.filter((t) => t.active !== false).sort((a, b) => (a.order || 0) - (b.order || 0));
    const checks = tasks.filter((t) => t.auto);
    const rest = tasks.filter((t) => !t.auto);

    const bells = checks.map((t) => {
      const c = countToday(t.id);
      const done = c.approved + c.pending >= (t.limit || 1);
      const last = done ? lastToday(t.id) : null;
      return el('button', { class: 'bell' + (done ? ' in' : ''), type: 'button', disabled: done, onclick: () => claim(t) },
        el('b', { text: t.name }),
        el('span', { text: done ? 'In at ' + (last ? clock(last.at) : 'today') : '+' + t.xp + ' XP' + (t.purse ? '  +' + t.purse + ' purse' : '') }));
    });
    $('checkins').replaceChildren(...bells);
    $('checkins').hidden = bells.length === 0;

    const body = [];
    if (S.unlocked && checks.length) {
      body.push(el('div', { class: 'row-btns' }, el('span', { class: 'note', text: 'Edit a check-in:' }),
        checks.map((t) => el('button', { class: 'link', type: 'button', onclick: () => openTask(t), text: t.name }))));
    }
    for (const st of RULES.STATS) {
      const group = rest.filter((t) => t.stat === st.id);
      if (!group.length) continue;
      body.push(el('div', { class: 'grp', text: st.name }));
      for (const t of group) {
        const c = countToday(t.id);
        const lim = t.limit || 1;
        const used = c.approved + c.pending;
        let side;
        if (used >= lim) {
          side = c.pending ? el('span', { class: 'tag wait', text: 'Waiting on Dad' }) : el('span', { class: 'tag ok', text: 'Done' });
        } else {
          side = el('button', { class: 'btn', type: 'button', onclick: () => claim(t), text: used ? 'Again ' + used + '/' + lim : 'Done' });
        }
        body.push(el('div', { class: 'task' },
          el('div', null,
            el('div', { class: 'nm', text: t.name }),
            el('div', { class: 'pts', text: '+' + t.xp + ' XP' + (t.purse ? '  +' + t.purse + ' purse' : '') + (lim > 1 ? '  up to ' + lim + ' a day' : '') })),
          el('div', { class: 'side' }, side,
            S.unlocked ? el('button', { class: 'link', type: 'button', onclick: () => openTask(t), text: 'Edit' }) : null)));
      }
    }
    if (!tasks.length) body.push(el('p', { class: 'empty', text: 'No tasks yet. Open Dad\u2019s corner to add the first one.' }));
    if (S.unlocked) body.push(el('div', { class: 'row-btns', style: 'margin-top:10px' }, el('button', { class: 'btn ghost small', type: 'button', onclick: () => openTask(null), text: 'Add a task' })));
    $('card-body').replaceChildren(...body);
  }

  function renderJudges(sum) {
    const body = [];
    $('judges-sub').textContent = S.unlocked ? 'Your call' : 'Waiting on Dad';
    for (const p of sum.pending) {
      body.push(el('div', { class: 'claim' },
        el('div', null,
          el('div', { class: 'nm', text: p.name }),
          el('div', { class: 'meta', text: (p.day === today() ? clock(p.at) : shortDay(p.day)) + '  +' + p.xp + ' XP' + (p.purse ? '  +' + p.purse + ' purse' : '') })),
        S.unlocked
          ? el('div', { class: 'row-btns' },
            el('button', { class: 'btn small red', type: 'button', onclick: () => setStatus([p], 'approved'), text: 'Approve' }),
            el('button', { class: 'btn small ghost', type: 'button', onclick: () => setStatus([p], 'void'), text: 'Not yet' }))
          : el('span', { class: 'tag wait', text: 'Waiting' })));
    }
    for (const r of sum.requested) {
      body.push(el('div', { class: 'claim' },
        el('div', null,
          el('div', { class: 'nm', text: 'Reward: ' + r.name }),
          el('div', { class: 'meta', text: (r.day === today() ? clock(r.at) : shortDay(r.day)) + '  ' + r.cost + ' purse spent' })),
        S.unlocked
          ? el('div', { class: 'row-btns' },
            el('button', { class: 'btn small red', type: 'button', onclick: () => setStatus([r], 'given'), text: 'Mark given' }),
            el('button', { class: 'btn small ghost', type: 'button', onclick: () => setStatus([r], 'void'), text: 'Cancel' }))
          : el('span', { class: 'tag wait', text: 'Owed' })));
    }
    if (!body.length) body.push(el('p', { class: 'empty', text: 'Nothing waiting.' }));
    if (S.unlocked && sum.pending.length > 1) {
      body.push(el('div', { class: 'row-btns', style: 'margin-top:10px' },
        el('button', { class: 'btn', type: 'button', onclick: () => setStatus(sum.pending, 'approved'), text: 'Approve all ' + sum.pending.length })));
    }
    $('judges-body').replaceChildren(...body);
  }

  function renderWindow(sum) {
    const cap = int(S.config.cashCapCents, 0, 1e7);
    const rewards = S.rewards.filter((r) => r.active !== false).sort((a, b) => (a.cost || 0) - (b.cost || 0));
    const body = rewards.map((r) => {
      let why = '';
      if (sum.purse < r.cost) why = 'Need ' + (r.cost - sum.purse) + ' more';
      else if (r.type === 'cash' && cap > 0 && sum.cashMonth + int(r.cashCents, 0, 1e7) > cap) why = 'Cash cap reached this month';
      return el('div', { class: 'reward' },
        el('div', { class: 'cost', text: String(r.cost) }),
        el('div', null,
          el('div', { class: 'nm', text: r.name }),
          el('div', { class: 'kind', text: (KIND_LABEL[r.type] || 'Reward') + (why ? '  \u00b7  ' + why : '') })),
        el('div', { class: 'side' },
          el('button', { class: 'btn small', type: 'button', disabled: !!why, onclick: () => redeem(r), text: 'Get it' }),
          S.unlocked ? el('button', { class: 'link', type: 'button', onclick: () => openReward(r), text: 'Edit' }) : null));
    });
    if (!rewards.length) body.push(el('p', { class: 'empty', text: 'No rewards yet. Open Dad\u2019s corner to add some.' }));
    if (S.unlocked) body.push(el('div', { class: 'row-btns', style: 'margin-top:10px' }, el('button', { class: 'btn ghost small', type: 'button', onclick: () => openReward(null), text: 'Add a reward' })));
    $('window-body').replaceChildren(...body);
    $('cap-line').textContent = cap > 0
      ? 'Cash this month: ' + RULES.money(sum.cashMonth) + ' of the ' + RULES.money(cap) + ' cap. Each level up adds ' + int(S.config.levelBonus, 0, 10000) + ' purse.'
      : 'Each level up adds ' + int(S.config.levelBonus, 0, 10000) + ' purse.';
  }

  function renderTitle(days) {
    const b = S.boss;
    const body = [];
    if (b && b.name) {
      const target = int(b.target, 1, 500);
      const done = Math.min(target, RULES.bossProgress(days, b));
      const late = b.deadline && today() > b.deadline;
      body.push(el('div', { class: 'big', text: b.name }));
      body.push(el('p', { class: 'note', text: done + ' of ' + target + (b.deadline ? '  \u00b7  by ' + shortDay(b.deadline) : '') + '  \u00b7  pays +' + int(b.xp, 0, 1e5) + ' XP and +' + int(b.purse, 0, 1e5) + ' purse' }));
      if (target <= 40) {
        const boxes = [];
        for (let i = 0; i < target; i += 1) boxes.push(el('i', { class: i < done ? 'on' : '' }));
        body.push(el('div', { class: 'rounds', 'aria-hidden': 'true' }, boxes));
      }
      if (b.awarded) body.push(el('span', { class: 'tag ok', text: 'Won. Belt awarded.' }));
      else if (done >= target) {
        body.push(S.unlocked
          ? el('button', { class: 'btn red', type: 'button', onclick: awardBoss, text: 'Award the belt' })
          : el('span', { class: 'tag wait', text: 'Done. Waiting on Dad.' }));
      } else if (late) body.push(el('p', { class: 'note', text: 'Time ran out on this one. Set a new title fight.' }));
    } else {
      body.push(el('p', { class: 'empty', text: 'No title fight set.' }));
    }
    if (S.unlocked) body.push(el('div', { class: 'row-btns', style: 'margin-top:10px' }, el('button', { class: 'btn ghost small', type: 'button', onclick: openBoss, text: b && b.name ? 'Change title fight' : 'Set a title fight' })));
    $('title-body').replaceChildren(...body);
  }

  function recordRow(r) {
    const isSpend = r.kind === 'redeem';
    let state = '';
    if (r.status === 'pending') state = ' (waiting)';
    else if (r.status === 'requested') state = ' (owed)';
    else if (r.status === 'given') state = ' (given)';
    return {
      when: r.day === today() ? clock(r.at) : shortDay(r.day),
      what: (isSpend ? 'Reward: ' : '') + r.name + state,
      amount: isSpend ? '\u2212' + r.cost + ' purse' : '+' + (r.xp || 0) + ' XP' + (r.purse ? ' +' + r.purse : ''),
      isSpend,
    };
  }

  function renderRecord(sum) {
    const rows = sum.record.slice(0, 20).map((r) => {
      const v = recordRow(r);
      return el('div', { class: 'rec' },
        el('time', { text: v.when }),
        el('div', null, v.what,
          S.unlocked ? el('button', { class: 'link', type: 'button', style: 'margin-left:8px', onclick: () => openUndo(r), text: 'Undo' }) : null),
        el('div', { class: 'amt' + (v.isSpend ? ' minus' : ''), text: v.amount }));
    });
    if (!rows.length) rows.push(el('p', { class: 'empty', text: 'No entries yet. The first check-in starts the record.' }));
    $('record-body').replaceChildren(...rows);
  }

  function renderCorner() {
    const body = [];
    if (!S.unlocked) {
      body.push(el('div', { class: 'who', text: 'Locked' }));
      body.push(el('p', { class: 'note', text: 'Tasks sent from here wait for Dad. Check-ins count right away.' }));
      body.push(el('div', { class: 'row-btns' }, el('button', { class: 'btn', type: 'button', onclick: openPinEntry, text: 'Open Dad\u2019s corner' })));
    } else {
      body.push(el('div', { class: 'who', text: 'Corner is open' }));
      if (!S.config.pin) body.push(el('p', { class: 'note', text: 'No corner code yet. Until you set one, anyone holding this phone can approve tasks and change rewards.' }));
      else body.push(el('p', { class: 'note', text: 'Tasks you tap count right away. Lock the corner before you hand over the phone.' }));
      body.push(el('div', { class: 'row-btns' },
        S.config.pin ? el('button', { class: 'btn red', type: 'button', onclick: lockCorner, text: 'Lock and hand over' }) : null,
        el('button', { class: 'btn', type: 'button', onclick: openBonus, text: 'Give a bonus' }),
        el('button', { class: 'btn ghost', type: 'button', onclick: openSettings, text: 'Settings' }),
        el('button', { class: 'btn ghost', type: 'button', onclick: openPinSet, text: S.config.pin ? 'Change corner code' : 'Set a corner code' })));
    }
    $('corner-body').replaceChildren(...body);
  }

  function lockCorner() {
    S.unlocked = false;
    writeLock(false);
    schedule();
    toast('Corner locked');
  }

  function levelCheck(sum) {
    if (!S.def.days) return;
    if (S.lastLevel !== null && sum.level > S.lastLevel) {
      const rankUp = S.lastRank !== null && sum.rank.index > S.lastRank;
      $('lu-small').textContent = rankUp ? 'New rank: ' + sum.rank.name : 'Level up';
      $('lu-big').textContent = 'Level ' + sum.level;
      const bonus = int(S.config.levelBonus, 0, 10000) * (sum.level - S.lastLevel);
      $('lu-text').textContent = bonus ? '+' + bonus + ' purse bonus. Go spend it or stack it.' : 'Keep stacking rounds.';
      $('levelup').classList.add('show');
      $('lu-close').focus();
    }
    S.lastLevel = sum.level;
    S.lastRank = sum.rank.index;
  }
  $('lu-close').addEventListener('click', () => $('levelup').classList.remove('show'));

  /* ---------- sheets (in-page dialogs) ---------- */

  function closeSheet() {
    S.sheet = null;
    $('sheet').hidden = true;
    $('sheet-inner').replaceChildren();
  }

  function sheet(spec, restored) {
    S.sheet = spec;
    spec.values = {};
    const inner = $('sheet-inner');
    inner.replaceChildren();
    inner.setAttribute('aria-labelledby', 'sheet-title');
    inner.append(el('h3', { id: 'sheet-title', text: spec.title }));
    if (spec.text) inner.append(el('p', { class: 'note', text: spec.text }));
    let first = null;
    for (const f of spec.fields || []) {
      const id = 'f-' + spec.kind + '-' + f.id;
      let v = restored && f.type !== 'pin' && restored[f.id] !== undefined ? restored[f.id] : f.value;
      spec.values[f.id] = v;
      let control;
      if (f.type === 'select') {
        control = el('select', { id }, f.options.map((o) => el('option', { value: o[0], selected: o[0] === v, text: o[1] })));
        control.addEventListener('change', () => { spec.values[f.id] = control.value; });
      } else if (f.type === 'check') {
        control = el('input', { id, type: 'checkbox', checked: !!v });
        control.addEventListener('change', () => { spec.values[f.id] = control.checked; });
        inner.append(el('div', { class: 'field check' }, control, el('label', { for: id, text: f.label })));
        continue;
      } else if (f.type === 'swatch') {
        const wrap = el('div', { class: 'swatches', id, role: 'group', 'aria-label': f.label });
        f.options.forEach((color) => {
          const b = el('button', { type: 'button', style: 'background:' + color, 'aria-label': 'Glove color ' + color, 'aria-pressed': String(color === v) });
          b.addEventListener('click', () => {
            spec.values[f.id] = color;
            wrap.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
          });
          wrap.append(b);
        });
        inner.append(el('div', { class: 'field' }, el('label', { text: f.label }), wrap));
        continue;
      } else {
        const attrs = { id, value: v == null ? '' : String(v), autocomplete: 'off' };
        if (f.type === 'number') { attrs.type = 'number'; attrs.inputmode = 'numeric'; attrs.min = '0'; attrs.step = f.step || '1'; }
        else if (f.type === 'date') attrs.type = 'date';
        else if (f.type === 'pin') { attrs.type = 'password'; attrs.inputmode = 'numeric'; attrs.maxlength = '8'; attrs.autocomplete = 'off'; }
        else { attrs.type = 'text'; attrs.maxlength = String(f.max || 60); }
        control = el('input', attrs);
        control.addEventListener('input', () => { spec.values[f.id] = control.value; });
      }
      if (!first) first = control;
      inner.append(el('div', { class: 'field' }, el('label', { for: id, text: f.label }), control));
    }
    const err = el('p', { class: 'err', role: 'alert' });
    inner.append(err);
    const btns = el('div', { class: 'row-btns' });
    for (const b of spec.buttons || []) {
      const node = el('button', { class: 'btn ' + (b.cls || ''), type: 'button', text: b.label });
      node.addEventListener('click', async () => {
        err.textContent = '';
        node.disabled = true;
        try {
          const keep = await b.run(spec.values);
          if (keep !== false && S.sheet === spec) closeSheet();
        } catch (e) {
          err.textContent = errText(e);
        }
        node.disabled = false;
      });
      btns.append(node);
    }
    btns.append(el('button', { class: 'btn ghost', type: 'button', text: 'Cancel', onclick: closeSheet }));
    inner.append(btns);
    $('sheet').hidden = false;
    if (first) first.focus();
  }
  $('sheet').addEventListener('click', (e) => { if (e.target === $('sheet')) closeSheet(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && S.sheet) closeSheet(); });

  const STAT_OPTIONS = RULES.STATS.map((s) => [s.id, s.name]);

  function openTask(task, restored) {
    const t = task || { name: '', stat: 'home', xp: 10, purse: 2, auto: false, limit: 1 };
    const buttons = [{
      label: 'Save task', cls: 'red',
      run: async (v) => {
        const name = String(v.name || '').trim();
        if (!name) throw bad('Give the task a name.');
        const id = task ? task.id : rid('t');
        const data = {
          name, stat: v.stat, xp: int(v.xp, 0, 1000), purse: int(v.purse, 0, 1000), auto: !!v.auto,
          limit: int(v.limit, 1, 20), active: true, order: task && task.order ? task.order : Date.now(),
        };
        await queue('tasks/' + id, () => S.db.doc('tasks/' + id).set(data));
      },
    }];
    if (task) buttons.push({ label: 'Remove', cls: 'ghost', run: () => queue('tasks/' + task.id, () => S.db.doc('tasks/' + task.id).delete()) });
    sheet({
      kind: 'task', key: task ? task.id : null, title: task ? 'Edit task' : 'New task',
      text: 'XP sets the level and never drops. Purse is what gets spent on rewards.',
      fields: [
        { id: 'name', label: 'Task', type: 'text', value: t.name },
        { id: 'stat', label: 'Stat it builds', type: 'select', value: t.stat, options: STAT_OPTIONS },
        { id: 'xp', label: 'XP', type: 'number', value: t.xp },
        { id: 'purse', label: 'Purse', type: 'number', value: t.purse },
        { id: 'limit', label: 'Times a day', type: 'number', value: t.limit || 1 },
        { id: 'auto', label: 'Check-in: counts right away, no approval', type: 'check', value: !!t.auto },
      ],
      buttons,
    }, restored);
  }

  function openReward(reward, restored) {
    const r = reward || { name: '', type: 'activity', cost: 50, cashCents: 0 };
    const buttons = [{
      label: 'Save reward', cls: 'red',
      run: async (v) => {
        const name = String(v.name || '').trim();
        if (!name) throw bad('Give the reward a name.');
        const dollars = Number(v.dollars);
        if (v.type === 'cash' && !(dollars > 0)) throw bad('Enter how many dollars this cash reward pays.');
        const id = reward ? reward.id : rid('w');
        const data = { name, type: v.type, cost: int(v.cost, 1, 100000), cashCents: v.type === 'cash' ? int(dollars * 100, 0, 1e7) : 0, active: true };
        await queue('rewards/' + id, () => S.db.doc('rewards/' + id).set(data));
      },
    }];
    if (reward) buttons.push({ label: 'Remove', cls: 'ghost', run: () => queue('rewards/' + reward.id, () => S.db.doc('rewards/' + reward.id).delete()) });
    sheet({
      kind: 'reward', key: reward ? reward.id : null, title: reward ? 'Edit reward' : 'New reward',
      fields: [
        { id: 'name', label: 'Reward', type: 'text', value: r.name },
        { id: 'type', label: 'Kind', type: 'select', value: r.type, options: [['activity', 'Activity with Dad'], ['screen', 'Game or screen time'], ['cash', 'Cash']] },
        { id: 'cost', label: 'Price in purse', type: 'number', value: r.cost },
        { id: 'dollars', label: 'Dollars paid (cash rewards only)', type: 'number', step: '0.5', value: r.cashCents ? r.cashCents / 100 : '' },
      ],
      buttons,
    }, restored);
  }

  function openSettings(restored) {
    sheet({
      kind: 'settings', title: 'Settings',
      fields: [
        { id: 'name', label: 'Ring name', type: 'text', max: 14, value: S.config.name || '' },
        { id: 'glove', label: 'Glove color', type: 'swatch', value: S.config.glove || GLOVES[0], options: GLOVES },
        { id: 'cap', label: 'Cash cap per month, in dollars (0 for no cap)', type: 'number', value: int(S.config.cashCapCents, 0, 1e7) / 100 },
        { id: 'bonus', label: 'Purse bonus for each level up', type: 'number', value: int(S.config.levelBonus, 0, 10000) },
      ],
      buttons: [{
        label: 'Save', cls: 'red',
        run: (v) => saveConfig({
          name: String(v.name || '').trim().slice(0, 14),
          glove: GLOVES.includes(v.glove) ? v.glove : GLOVES[0],
          cashCapCents: int(Number(v.cap) * 100, 0, 1e7),
          levelBonus: int(v.bonus, 0, 10000),
        }),
      }],
    }, restored && restored.values ? restored.values : restored);
  }

  function openBonus(restored) {
    sheet({
      kind: 'bonus', title: 'Give a bonus',
      text: 'For something worth calling out. It lands right away.',
      fields: [
        { id: 'note', label: 'What for', type: 'text', value: '' },
        { id: 'stat', label: 'Stat it builds', type: 'select', value: 'discipline', options: STAT_OPTIONS },
        { id: 'xp', label: 'XP', type: 'number', value: 25 },
        { id: 'purse', label: 'Purse', type: 'number', value: 10 },
      ],
      buttons: [{
        label: 'Give it', cls: 'red',
        run: async (v) => {
          const note = String(v.note || '').trim() || 'Bonus from Dad';
          await writeEntries(today(), { [rid('b')]: { kind: 'bonus', name: note, stat: v.stat, xp: int(v.xp, 0, 5000), purse: int(v.purse, 0, 5000), status: 'approved', at: Date.now() } });
          toast('Bonus given');
        },
      }],
    }, restored);
  }

  function openBoss(restored) {
    const b = S.boss || {};
    const tasks = S.tasks.filter((t) => t.active !== false);
    if (!tasks.length) { toast('Add a task first'); return; }
    const buttons = [{
      label: 'Save title fight', cls: 'red',
      run: async (v) => {
        const name = String(v.name || '').trim();
        if (!name) throw bad('Name the title fight.');
        if (!/^\d{4}-\d{2}-\d{2}$/.test(String(v.deadline || ''))) throw bad('Pick the last day.');
        const same = S.boss && S.boss.taskId === v.taskId && !S.boss.awarded;
        const data = {
          name, taskId: v.taskId, target: int(v.target, 1, 500), deadline: v.deadline,
          start: same && S.boss.start ? S.boss.start : today(),
          xp: int(v.xp, 0, 100000), purse: int(v.purse, 0, 100000), awarded: false,
        };
        await queue('boss/current', () => S.db.doc('boss/current').set(data));
      },
    }];
    if (S.boss) buttons.push({ label: 'Clear it', cls: 'ghost', run: () => queue('boss/current', () => S.db.doc('boss/current').delete()) });
    sheet({
      kind: 'boss', title: 'Title fight',
      text: 'Pick one task, how many times, and the last day. It counts approved entries from the day you save this.',
      fields: [
        { id: 'name', label: 'Name', type: 'text', value: b.name || '' },
        { id: 'taskId', label: 'Task that counts', type: 'select', value: b.taskId || tasks[0].id, options: tasks.map((t) => [t.id, t.name]) },
        { id: 'target', label: 'How many times', type: 'number', value: b.target || 10 },
        { id: 'deadline', label: 'Last day', type: 'date', value: b.deadline || RULES.shiftDay(today(), 14) },
        { id: 'xp', label: 'XP payout', type: 'number', value: b.xp == null ? 100 : b.xp },
        { id: 'purse', label: 'Purse payout', type: 'number', value: b.purse == null ? 50 : b.purse },
      ],
      buttons,
    }, restored);
  }

  async function awardBoss() {
    const b = S.boss;
    if (!b || b.awarded) return;
    const task = S.tasks.find((t) => t.id === b.taskId);
    try {
      await queue('boss/current', () => S.db.doc('boss/current').update({ awarded: true }));
      await writeEntries(today(), { [rid('k')]: { kind: 'boss', name: 'Title fight: ' + b.name, stat: task ? task.stat : 'discipline', xp: int(b.xp, 0, 100000), purse: int(b.purse, 0, 100000), status: 'approved', at: Date.now() } });
      toast('Belt awarded');
    } catch (e) { toast(errText(e)); }
  }

  function openUndo(row) {
    sheet({
      kind: 'undo', title: 'Undo this entry?',
      text: row.name + '. Its XP and purse come back off the card.',
      buttons: [{ label: 'Undo it', cls: 'red', run: () => writeEntries(row.day, { [row.id]: { status: 'void' } }) }],
    });
  }

  function openPinEntry() {
    sheet({
      kind: 'pin', title: 'Dad\u2019s corner',
      fields: [{ id: 'code', label: 'Corner code', type: 'pin', value: '' }],
      buttons: [{
        label: 'Open', cls: 'red',
        run: (v) => {
          if (String(v.code || '') !== String(S.config.pin || '')) throw bad('That code does not match.');
          S.unlocked = true;
          writeLock(true);
          schedule();
        },
      }],
    });
  }

  function openPinSet() {
    sheet({
      kind: 'pinset', title: 'Corner code',
      text: 'A light lock so tasks cannot be approved from the fighter\u2019s side of the phone. Use 4 to 8 digits you do not use anywhere else.',
      fields: [{ id: 'code', label: 'New code', type: 'pin', value: '' }],
      buttons: [{
        label: 'Save code', cls: 'red',
        run: async (v) => {
          const code = String(v.code || '').trim();
          if (!/^\d{4,8}$/.test(code)) throw bad('Use 4 to 8 digits.');
          await saveConfig({ pin: code });
          writeLock(true);
          toast('Corner code saved');
        },
      }],
    });
  }

  // After a republish reloads the page, put an open form back.
  function reopen(data) {
    const s = data && data.sheet;
    if (!s || !S.unlocked) return;
    if (s.kind === 'task') openTask(s.key ? S.tasks.find((t) => t.id === s.key) || null : null, s.values);
    else if (s.kind === 'reward') openReward(s.key ? S.rewards.find((r) => r.id === s.key) || null : null, s.values);
    else if (s.kind === 'settings') openSettings(s.values);
    else if (s.kind === 'bonus') openBonus(s.values);
    else if (s.kind === 'boss') openBoss(s.values);
  }

  function snapshotState() {
    if (!S.sheet || !['task', 'reward', 'settings', 'bonus', 'boss'].includes(S.sheet.kind)) return {};
    return { sheet: { kind: S.sheet.kind, key: S.sheet.key || null, values: Object.assign({}, S.sheet.values) } };
  }

  /* ---------- data ---------- */

  function unavailable(text) {
    $('loadnote').textContent = text;
    ['tape-body', 'card-body', 'judges-body', 'window-body', 'title-body', 'record-body', 'corner-body'].forEach((id) => {
      $(id).replaceChildren(el('p', { class: 'empty', text: 'Not available in this view.' }));
    });
    $('rank-line').textContent = 'Card not loaded';
  }

  function listen() {
    const db = S.db;
    const fail = (e) => {
      $('loadnote').textContent = e && e.code === 'revoked'
        ? 'This view lost its connection to the saved card. Reopen it to keep going.'
        : 'The saved card stopped updating. Reopen the page to reconnect.';
    };
    const mark = (name, snap) => {
      S.got[name] = true;
      if (!snap.metadata || snap.metadata.fromCache === false) S.def[name] = true;
      if (S.def.days) { clearTimeout(slow); if ($('loadnote').dataset.slow) { $('loadnote').textContent = ''; delete $('loadnote').dataset.slow; } }
      schedule();
    };
    const slow = setTimeout(() => {
      if (S.def.days) return;
      $('loadnote').dataset.slow = '1';
      $('loadnote').textContent = S.got.days
        ? 'Showing the last saved copy. It may be out of date.'
        : 'Cannot reach the saved card yet. Still trying.';
    }, 10000);

    db.doc('config/main').onSnapshot((snap) => {
      S.configExists = snap.exists;
      S.config = snap.exists ? Object.assign({}, snap.data()) : {};
      mark('config', snap);
    }, fail);
    db.collection('tasks').onSnapshot((snap) => {
      S.tasks = snap.docs.map((d) => Object.assign({ id: d.id }, d.data()));
      mark('tasks', snap);
    }, fail);
    db.collection('rewards').onSnapshot((snap) => {
      S.rewards = snap.docs.map((d) => Object.assign({ id: d.id }, d.data()));
      mark('rewards', snap);
    }, fail);
    db.collection('days').orderBy('day', 'desc').limit(1000).onSnapshot((snap) => {
      const next = new Map();
      for (const d of snap.docs) {
        const data = d.data() || {};
        next.set(d.id, { day: data.day || d.id, entries: data.entries || {} });
      }
      S.days = next;
      mark('days', snap);
    }, fail);
    db.doc('boss/current').onSnapshot((snap) => {
      S.boss = snap.exists ? Object.assign({}, snap.data()) : null;
      mark('boss', snap);
    }, fail);
  }

  async function start(data) {
    S.restore = data && data.sheet ? data : null;
    $('today-label').textContent = new Date().toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
    $('avatar').innerHTML = avatarSvg(GLOVES[0], 0);
    let db = null;
    try { db = window.claude && window.claude.use ? await window.claude.use('db') : null; } catch (e) { db = null; }
    if (!db) {
      unavailable('The saved card only loads for its owner, signed in to Claude.');
      return;
    }
    S.db = db;
    listen();
  }

  addEventListener('claude:export', (e) => {
    if (!S.sum || !e.detail || !e.detail.setRows) return;
    e.detail.setRows('#record-body', S.sum.record.map((r) => {
      const v = recordRow(r);
      return { Day: r.day, When: v.when, Entry: v.what, Amount: v.amount };
    }));
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) schedule(); });

  const hot = window.claude && window.claude.hot;
  if (hot && hot.snapshot) hot.snapshot(snapshotState);
  if (hot && hot.ready) hot.ready(start);
  else start((hot && hot.data) || {});
})();
