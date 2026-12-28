// The fighter he designs, and the gym around him. Everything here is drawn by this file.
// What changes as he works: skills, gear and the room. Never the fighter's weight or size, and it never goes backward.
const FIGHTER = (() => {
  'use strict';
  const INK = '#17130C', CREAM = '#FFF6DC', GOLD = '#F3C32F', RED = '#BF2018';
  const OPT = {
    type: [['kid', 'Boxer'], ['robot', 'Robot'], ['dino', 'Dino'], ['cat', 'Big cat'], ['shark', 'Shark']],
    skin: ['#F6D3B3', '#E3AE7F', '#C68A5A', '#A0673E', '#74462A', '#4B2C1B'],
    coat: ['#2F8F5B', '#6E93C8', '#8A5BB5', '#E06A00', '#8C939E', '#2F2F3A'],
    hair: [['fade', 'Fade'], ['curls', 'Curls'], ['twists', 'Twists'], ['flat', 'Flat top'], ['spikes', 'Spikes'], ['long', 'Long'], ['waves', 'Waves'], ['none', 'None']],
    hairColor: ['#17130C', '#4A2A17', '#8A5A2B', '#D9A441', '#BF2018', '#1B4B9C'],
    face: [['ready', 'Ready'], ['smile', 'Smiling'], ['stone', 'Stone face']],
    trunks: ['#BF2018', '#1B4B9C', '#1C6E37', '#6B2D8C', '#E06A00', '#17130C'],
    top: ['#FFF6E0', '#BF2018', '#1B4B9C', '#1C6E37', '#6B2D8C', '#E06A00', '#2F2F3A'],
    emblem: [['', 'Dot'], ['rook', 'Rook'], ['bolt', 'Lightning'], ['star', 'Star']],
    wall: ['#31557F', '#7A2E2A', '#2D5B45', '#4B3A6B', '#6B5A3E'],
  };
  const ITEMS = [['dog', 'A dog'], ['speaker', 'Big speakers'], ['arcade', 'Arcade machine'], ['hoop', 'Basketball hoop'], ['snacks', 'Snack machine'], ['tank', 'Fish tank'], ['neon', 'Neon sign'], ['couch', 'A couch']];
  const POWER = [['fire', 'Fire'], ['ice', 'Ice'], ['bolt', 'Lightning'], ['shadow', 'Shadow'], ['water', 'Water'], ['star', 'Star power']];
  const xml = (t) => String(t || '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  const BASE = { type: 'kid', skin: '#A0673E', coat: '#2F8F5B', hair: 'fade', hairColor: '#17130C', face: 'ready', trunks: '#1B4B9C', wall: '#31557F', line: '', punch: '', patch: '', top: '', emblem: '', item: '', power: '', words: '', wear: {} };
  // XP in each stat where a new stage starts. Reading pays the most XP, so its steps are further apart. The first one comes in days, the last in about three to four months.
  const STEPS = { body: [0, 100, 500, 1800, 4500], mind: [0, 150, 900, 3000, 7000], discipline: [0, 80, 400, 1500, 4000], home: [0, 30, 120, 350, 900] };
  // What each stage gives. Index 0 is day one.
  const GIVES = {
    body: ['A clean jab', 'New gloves and the 1-2', 'Boxing boots and the 1-2-3', 'A heavy bag and a four-punch combo', 'Champion gloves and a five-punch combo'],
    mind: ['An empty shelf', 'A chessboard in the corner', 'A chalkboard for game plans', 'A chess trophy', 'A strategy light over the board'],
    discipline: ['One light bulb', 'A spotlight', 'A second spotlight', 'A crowd', 'Arena lights'],
    home: ['Cracks in the wall', 'Walls patched and painted', 'Your own fight poster', 'A plant and a polished floor', 'Gold trim on the ring'],
  };
  const COMBO = [['jab'], ['jab', 'cross'], ['jab', 'cross', 'hook'], ['jab', 'cross', 'hook', 'cross'], ['jab', 'jab', 'cross', 'hook', 'upper']];
  // Gear he can only get by doing the real thing. need(n) reads the counts below.
  // Won from the weekly drops.
  const WON = { emblem: [['crown', 'Crown'], ['flame', 'Flame'], ['knight', 'Knight']], item: [['table', 'Chess table'], ['chair', 'Reading chair'], ['speed', 'Speed bag'], ['globe', 'Globe']] };
  const GEAR = [
    { id: 'band', slot: 'head', name: 'Headband', how: 'Check in 10 times', key: 'checks', n: 10 },
    { id: 'shades', slot: 'head', name: 'Shades', how: 'Pass a book test', key: 'tests', n: 1 },
    { id: 'crown', slot: 'head', name: 'Crown', how: 'Win a whole book', key: 'books', n: 1 },
    { id: 'robe', slot: 'back', name: 'Walkout robe', how: 'Box 10 days', key: 'gym', n: 10 },
    { id: 'cape', slot: 'back', name: 'Cape', how: 'Finish your chores 20 times', key: 'home', n: 20 },
    { id: 'bolt', slot: 'trunks', name: 'Lightning trunks', how: 'Do 10 reading rounds', key: 'reads', n: 10 },
    { id: 'flame', slot: 'trunks', name: 'Flame trunks', how: 'Box 4 days in one week', key: 'week', n: 4 },
    { id: 'check', slot: 'trunks', name: 'Chessboard trunks', how: 'Beat 3 chess partners', key: 'beat', n: 3 },
    { id: 'stars', slot: 'gloves', name: 'Star gloves', how: 'Finish the workout 10 times', key: 'moves', n: 10 },
    { id: 'gold', slot: 'gloves', name: 'Gold gloves', how: 'Reach level 15', key: 'level', n: 15 },
    { id: 'spark', slot: 'glow', name: 'Sparks', how: 'Keep a 7-day streak', key: 'streak', n: 7 },
  ];
  const hex = (c, d) => (/^#[0-9a-f]{6}$/i.test(c || '') ? c : d), f1 = (n) => Math.round(n * 10) / 10;
  const stage = (stat, xp) => { let s = 0; STEPS[stat].forEach((v, i) => { if (xp >= v) s = i; }); return s; };
  const shade = (c, k) => { const n = parseInt(c.slice(1), 16), m = (v) => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k))); return '#' + [n >> 16, (n >> 8) & 255, n & 255].map((v) => m(v).toString(16).padStart(2, '0')).join(''); };
  const star = (x, y, r, fill) => { let p = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .45 : r; p += f1(x + Math.cos(a) * q) + ',' + f1(y + Math.sin(a) * q) + ' '; } return `<polygon points="${p.trim()}" fill="${fill}"/>`; };
  const safePatch = (p) => (typeof p === 'string' && /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(p) && p.length < 60000 ? p : '');

  /* ---------- the gym ---------- */
  function room(c, st, o) {
    const wall = hex(c.wall, OPT.wall[0]), dim = [-.5, -.28, -.14, 0, .06][st.discipline], w = shade(wall, dim), g = [], p = safePatch(c.patch);
    g.push(`<rect width="360" height="230" fill="${w}"/>`);
    if (st.home < 1) g.push(`<g fill="none" stroke="${shade(w, -.35)}" stroke-width="2"><path d="M118 0l-8 18 10 12-7 16M236 96l12 10-4 13 11 9M20 30l14 9-3 12"/></g>`);
    else g.push(`<rect y="118" width="360" height="66" fill="${shade(w, -.16)}"/><path d="M0 118h360" stroke="${st.home > 3 ? GOLD : shade(w, .3)}" stroke-width="3"/>`);
    if (st.discipline > 2) { let k = ''; for (let i = 0; i < 24; i++) k += `<circle cx="${8 + i * 15.2}" cy="${112 + (i * 7) % 9}" r="8"/><rect x="${i * 15.2}" y="${118 + (i * 7) % 9}" width="16" height="30" rx="7"/>`; g.push(`<g fill="${shade(w, -.42)}">${k}</g>`); }
    // lights
    if (st.discipline > 3) { let r = ''; for (let i = 0; i < 9; i++) r += `<path d="M180 -30L${i * 45 - 12} 184h22z"/>`; g.push(`<g fill="${GOLD}" opacity=".2">${r}</g>`); }
    if (st.discipline < 1) g.push(`<path d="M180 0v18" stroke="${INK}" stroke-width="2"/><circle cx="180" cy="24" r="6" fill="#FFE9A0" stroke="${INK}" stroke-width="2"/><circle cx="180" cy="24" r="26" fill="#FFE9A0" opacity=".18"/>`);
    else { const lamp = (x, to) => `<path d="M${x - 9} 8L${to - 62} 212h124L${x + 9} 8z" fill="#FFF3C4" opacity=".24"/><path d="M${x - 13} 0h26l-4 11h-18z" fill="${INK}"/>`; g.push(st.discipline > 1 ? lamp(118, 160) + lamp(242, 200) : lamp(180, 180)); }
    // the shelf fills with his real reading
    const n = Math.min(12, o.books || 0), C = [RED, '#6E93C8', GOLD, '#1C6E37', '#E06A00', CREAM]; let bk = ''; for (let i = 0; i < n; i++) { const h = 17 + (i * 5) % 7; bk += `<rect x="${17 + i * 6.3}" y="${74 - h}" width="5.6" height="${h}" fill="${C[i % 6]}" stroke="${INK}" stroke-width="1"/>`; }
    g.push(`<rect x="12" y="74" width="84" height="6" fill="#8A5A2B" stroke="${INK}" stroke-width="2"/>${bk}`);
    if (st.mind > 1) g.push(`<rect x="14" y="16" width="62" height="28" fill="#23382E" stroke="#8A5A2B" stroke-width="3"/><path d="M22 36l9-12 9 10 9-10 5 6M60 23l8 8m0-8l-8 8" fill="none" stroke="#E9F3EA" stroke-width="2"/>`);
    // poster with his own drawing
    if (st.home > 1) g.push(`<g transform="translate(-44 -4) rotate(-2 294 40) translate(26 4) scale(.91)"><rect x="268" y="12" width="52" height="62" fill="${GOLD}" stroke="${INK}" stroke-width="2"/>${p ? `<rect x="274" y="15" width="40" height="37" fill="${CREAM}" stroke="${INK}" stroke-width="1.5"/><image href="${p}" x="277" y="17" width="34" height="34"/>` : star(294, 34, 14, RED)}<rect x="273" y="55" width="42" height="5" fill="${INK}"/><rect x="279" y="63" width="30" height="4" fill="${INK}"/></g>`);
    // floor and ropes
    g.push(`<rect y="184" width="360" height="46" fill="${st.home > 2 ? '#D9A968' : '#8E7650'}"/><path d="M0 184h360" stroke="${INK}" stroke-width="3"/>`); if (st.home > 2) g.push('<path d="M20 196h70M120 222h90M250 200h80" stroke="#F3D3A0" stroke-width="3" opacity=".7"/>');
    const rp = st.home > 3 ? [GOLD, GOLD, GOLD] : [RED, CREAM, '#6E93C8']; g.push([116, 138, 160].map((y, i) => `<path d="M100 ${y}H344" stroke="${INK}" stroke-width="6"/><path d="M100 ${y}H344" stroke="${rp[i]}" stroke-width="3"/>`).join('') + [100, 344].map((x) => `<rect x="${x - 5}" y="106" width="10" height="82" fill="${st.home > 3 ? GOLD : INK}" stroke="${INK}" stroke-width="2"/>`).join(''));
    if (st.mind > 0) { let q = ''; for (let i = 0; i < 16; i++) q += `<rect x="${28 + (i % 4) * 9}" y="${151 + (i >> 2) * 4}" width="9" height="4" fill="${(i + (i >> 2)) % 2 ? '#6E93C8' : CREAM}"/>`; g.push(`<rect x="24" y="168" width="44" height="30" fill="#8A5A2B" stroke="${INK}" stroke-width="2"/><path d="M24 183h44" stroke="${INK}" stroke-width="2"/><rect x="26.5" y="149.5" width="39" height="19" fill="${INK}"/>${q}<path d="M40 151v-9m-3 3h6M54 155v-8" stroke="${INK}" stroke-width="3"/>`); }
    if (st.mind > 2) g.push(`<path d="M75 168h12v-4h-3v-5q7-2 7-12h-20q0 10 7 12v5h-3z" transform="translate(0 30)" fill="${GOLD}" stroke="${INK}" stroke-width="2"/>`);
    if (st.mind > 3) g.push('<path d="M46 128L22 168h48z" fill="#BEE3FF" opacity=".4"/><path d="M36 120h20l4 9H32z" fill="#17130C"/>');
    if (st.home > 2) g.push(`<path d="M332 206h18l-3 18h-12z" fill="${RED}" stroke="${INK}" stroke-width="2"/><path d="M341 206q-16-8-12-26 12 6 12 26 0-20 12-26 4 18-12 26z" fill="#2F8F5B" stroke="${INK}" stroke-width="2"/>`);
    if (st.body > 1 && st.body < 3) g.push(`<path d="M318 88q-14 40 2 52 16-12 6-52" fill="none" stroke="${CREAM}" stroke-width="3"/><circle cx="321" cy="86" r="4" fill="${INK}"/>`);
    if (st.body > 2) g.push(`<g class="bag"><path d="M302 0v52" stroke="${INK}" stroke-width="3" stroke-dasharray="5 3"/><rect x="284" y="50" width="36" height="92" rx="13" fill="${RED}" stroke="${INK}" stroke-width="3"/><path d="M285 72h34M285 120h34" stroke="${INK}" stroke-width="2"/><path d="M292 60v72" stroke="#fff" stroke-width="3" opacity=".35"/></g>`);
    return g.join('');
  }

  // The thing he put in the gym. Sits on the floor to the right of the fighter.
  function thing(id) {
    const o = `stroke="${INK}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"`, R = (x, y, w, h, f, r) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r || 0}" fill="${f}" ${o}/>`;
    return { dog: `<g transform="translate(238 164)"><path d="M12 40q-4-24 14-24h18q12 2 10 24z" fill="#C68A5A" ${o}/><path d="M54 24q12-4 10-16" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round"/><path d="M54 24q12-4 10-16" fill="none" stroke="#C68A5A" stroke-width="3" stroke-linecap="round"/><path d="M14 40h10v8h-13zM42 40h10v8h-13z" fill="#C68A5A" ${o}/><circle cx="16" cy="12" r="14" fill="#C68A5A" ${o}/><path d="M6 2q-10 2-8 18 8 0 10-10zM26 2q10 2 8 18-8 0-10-10z" fill="#74462A" ${o}/><circle cx="11" cy="10" r="2" fill="${INK}"/><circle cx="21" cy="10" r="2" fill="${INK}"/><ellipse cx="16" cy="16" rx="4" ry="3" fill="${INK}"/><path d="M14 21q2 7 5 0z" fill="${RED}"/><path d="M8 26h18" stroke="${RED}" stroke-width="5"/><circle cx="17" cy="30" r="3" fill="${GOLD}" stroke="${INK}"/></g>`,
      speaker: R(238, 142, 30, 70, '#2F2F3A', 3) + R(272, 142, 30, 70, '#2F2F3A', 3) + [253, 287].map((x) => `<circle cx="${x}" cy="160" r="8" fill="#8C939E" ${o}/><circle cx="${x}" cy="189" r="12" fill="#8C939E" ${o}/><circle cx="${x}" cy="189" r="4" fill="${INK}"/>`).join('') + `<path d="M262 134v-12l10-3v12M262 134a4 3 0 1 1-1-3M272 131a4 3 0 1 1-1-3" fill="none" stroke="${GOLD}" stroke-width="3"/>`,
      arcade: `<path d="M240 212v-74l8-14h30l6 14-6 26 6 8v40z" fill="#6B2D8C" ${o}/>` + R(246, 138, 32, 24, '#17232E', 2) + `<path d="M252 156l5-9 5 6 5-10 5 13" fill="none" stroke="#7CF0FF" stroke-width="2.5"/><path d="M244 172h38l-4-8h-32z" fill="${GOLD}" ${o}/><circle cx="255" cy="168" r="2.5" fill="${RED}"/><circle cx="265" cy="168" r="2.5" fill="#1B4B9C"/><text x="262" y="134" text-anchor="middle" font-family="Anton,Impact,sans-serif" font-size="9" fill="${GOLD}">PLAY</text>`,
      hoop: `<path d="M272 214v-92" stroke="${INK}" stroke-width="7"/><path d="M272 214v-92" stroke="#8C939E" stroke-width="3"/>` + R(248, 92, 48, 34, CREAM, 2) + `<rect x="263" y="103" width="18" height="13" fill="none" stroke="${RED}" stroke-width="2.5"/><path d="M260 122h24l-5 16h-14z" fill="none" stroke="#fff" stroke-width="2"/><path d="M258 121h28" stroke="${RED}" stroke-width="5"/><circle cx="246" cy="203" r="10" fill="#E06A00" ${o}/><path d="M236 203h20M246 193v20" stroke="${INK}" stroke-width="1.5"/>`,
      snacks: R(240, 128, 46, 85, RED, 3) + R(245, 134, 25, 52, '#17232E', 2) + [0, 1, 2].map((r) => [0, 1, 2].map((c) => `<rect x="${248 + c * 7.2}" y="${138 + r * 16}" width="5" height="9" rx="1" fill="${[GOLD, '#6E93C8', '#2F8F5B', '#E06A00'][(r + c) % 4]}"/>`).join('')).join('') + R(274, 140, 7, 14, CREAM) + R(247, 194, 32, 11, INK, 2),
      tank: R(236, 184, 70, 28, '#8A5A2B', 2) + R(236, 144, 70, 40, '#8FD3F0', 3) + `<path d="M246 184q-4-12 2-20M292 184q5-10 0-16" fill="none" stroke="#2F8F5B" stroke-width="4"/><path d="M258 162q9-9 18 0-9 9-18 0zl-7-5v10z" fill="#E06A00" ${o}/><path d="M280 174q6-6 12 0-6 6-12 0zl-5-4v8z" fill="${GOLD}" stroke="${INK}" stroke-width="2"/><circle cx="282" cy="154" r="2" fill="#fff"/><circle cx="286" cy="149" r="1.5" fill="#fff"/>`,
      neon: `<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M243 84h50v26h-50z" stroke="#FF5CA8" stroke-width="7" opacity=".3"/><path d="M243 84h50v26h-50z" stroke="#FF5CA8" stroke-width="3"/></g><text x="268" y="103" text-anchor="middle" font-family="Anton,Impact,sans-serif" font-size="16" fill="#7CF0FF">CHAMP</text>`,
      table: R(240, 166, 62, 8, '#8A5A2B', 2) + `<path d="M248 174v38M294 174v38" stroke="${INK}" stroke-width="7"/><path d="M248 174v38M294 174v38" stroke="#8A5A2B" stroke-width="3"/>` + R(249, 158, 44, 8, CREAM) + [0, 1, 2, 3].map((i) => `<rect x="${250.5 + i * 11}" y="159.5" width="5.5" height="5" fill="${INK}"/>`).join('') + badge('rook', 259, 147, .8, CREAM) + badge('crown', 283, 148, .7, INK),
      chair: `<path d="M242 150q0-12 12-12h22q12 0 12 12v34h-46z" fill="#6B2D8C" ${o}/>` + R(236, 176, 62, 24, '#8A5BB5', 6) + `<path d="M244 200v12M290 200v12" stroke="${INK}" stroke-width="5"/><path d="M258 172l12 4 12-4v10l-12 4-12-4z" fill="${CREAM}" ${o}/>`,
      speed: `<path d="M296 214v-96h-34" fill="none" stroke="${INK}" stroke-width="8"/><path d="M296 214v-96h-34" fill="none" stroke="#8C939E" stroke-width="4"/>` + R(244, 112, 38, 9, '#8A5A2B', 3) + `<path d="M262 121v7M262 128q11 4 9 18-2 12-9 14-7-2-9-14-2-14 9-18z" fill="${RED}" ${o}/>` + R(280, 208, 32, 6, INK, 2),
      globe: `<circle cx="270" cy="168" r="25" fill="#6E93C8" ${o}/><path d="M255 152q12-6 14 5-2 10-12 9-8-4-2-14zM274 172q12-6 15 2-2 12-11 14-8-6-4-16z" fill="#2F8F5B" stroke="${INK}" stroke-width="1.5"/><path d="M251 146q-20 28 6 48 16 10 34-2" fill="none" stroke="${GOLD}" stroke-width="4"/><path d="M270 196v10M254 211h32" stroke="${INK}" stroke-width="6" stroke-linecap="round"/>`,
      couch: `<path d="M240 184q0-16 14-16h40q14 0 14 16v22h-68z" fill="#1C6E37" ${o}/>` + R(234, 180, 14, 28, '#2F8F5B', 6) + R(300, 180, 14, 28, '#2F8F5B', 6) + R(248, 188, 26, 14, '#2F8F5B', 3) + R(274, 188, 26, 14, '#2F8F5B', 3) + `<path d="M242 208v5M306 208v5" stroke="${INK}" stroke-width="4"/>` }[id] || '';
  }
  // His own words, painted along the ring apron.
  function apron(t) { const w = xml(t).toUpperCase(), n = String(t).length, z = Math.min(13, 560 / Math.max(1, n)); return `<rect y="214" width="360" height="16" fill="${RED}"/><path d="M0 214h360" stroke="${INK}" stroke-width="3"/><text x="180" y="${f1(222.6 + z * .34)}" text-anchor="middle" font-family="Anton,Impact,sans-serif" font-size="${f1(z)}" letter-spacing=".6" fill="${CREAM}">${w}</text>`; }
  const AURA = { fire: ['#E06A00', GOLD], ice: ['#7CD6F0', '#fff'], bolt: [GOLD, '#fff'], shadow: ['#3A2A55', '#8A5BB5'], water: ['#1B6FC2', '#8FD3F0'], star: [GOLD, RED] };
  function burst(id, x, y, k) {
    const [a, b] = AURA[id] || [GOLD, RED], r = 10 + 26 * k, op = f1(1 - k * k), st = `stroke="${INK}" stroke-width="2" stroke-linejoin="round"`; let g = '';
    for (let i = 0; i < 8; i++) { const t = i * Math.PI / 4 + .3, px = f1(x + Math.cos(t) * r), py = f1(y + Math.sin(t) * r * .9); g += id === 'star' ? star(+px, +py, 8, i % 2 ? a : b) : id === 'bolt' ? `<path d="M${px} ${py}l6-9-1 6 6-1-9 12 2-8z" fill="${a}" ${st}/>` : id === 'fire' ? `<path d="M${px} ${py}q-8-6 0-17 1 6 5 5 5 9-5 12z" fill="${i % 2 ? a : b}" ${st}/>` : id === 'ice' ? `<path d="M${px} ${f1(+py - 9)}l5 9-5 9-5-9z" fill="${i % 2 ? a : b}" ${st}/>` : `<circle cx="${px}" cy="${py}" r="${i % 2 ? 7 : 4.5}" fill="${i % 2 ? a : b}" ${st}/>`; }
    return `<g opacity="${op}"><circle cx="${x}" cy="${y}" r="${f1(r * .6)}" fill="${b}" opacity=".6"/>${g}</g>`;
  }

  // Chest badges, drawn in a 20 by 20 box around the middle.
  const BADGE = { rook: 'M-8 9h16v-4h-3v-7h3v-8h-4v3h-2v-3h-4v3h-2v-3h-4v8h3v7h-3z', bolt: 'M3-10l-10 12h6l-3 8 11-13h-6z', crown: 'M-9 8h18l2-14-6 5-5-8-5 8-6-5z', flame: 'M0 10q-9 0-8-9 1-5 5-10 0 5 3 6 1-5-1-8 9 6 9 13 0 8-8 8z', knight: 'M-7 9h14q1-9-3-14-3-4-8-4l1 3q-5 3-6 8l3 2 4-3q1 3-5 8z' };
  const badge = (id, x, y, k, fill) => (id === 'star' ? star(x, y, 10 * k, fill) : BADGE[id] ? `<path transform="translate(${x} ${y}) scale(${k})" d="${BADGE[id]}" fill="${fill}" stroke="${INK}" stroke-width="${f1(1.8 / k)}" stroke-linejoin="round"/>` : `<circle cx="${x}" cy="${y}" r="${8 * k}" fill="${fill}"/>`);
  const isRook = (c) => /r[o0]{2,}k/i.test(c.punch || '');
  // his power, sitting on the gloves
  function charge(id) { if (!AURA[id]) return ''; const [a, b] = AURA[id], s = `stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"`, one = (x, y, k) => (id === 'bolt' ? `<path transform="translate(${x} ${y}) scale(${k})" d="M3-10l-10 12h6l-3 8 11-13h-6z" fill="${a}" ${s}/>` : id === 'fire' ? `<path transform="translate(${x} ${y}) scale(${k})" d="M0 9q-8 0-7-8 1-4 4-9 1 5 3 5 0-4 0-6 7 6 7 11 0 7-7 7z" fill="${a}" ${s}/>` : id === 'star' ? star(x, y, 7 * k, a) : id === 'ice' ? `<path transform="translate(${x} ${y}) scale(${k})" d="M0-9l5 9-5 9-5-9z" fill="${a}" ${s}/>` : `<circle cx="${x}" cy="${y}" r="${f1(5 * k)}" fill="${a}" ${s}/>`); return `<g class="charge">${one(139, 92, .8)}${one(224, 84, .8)}${one(233, 104, .55)}${one(133, 112, .5)}</g>`; }
  function strike(c, x, y, k) { // THE ROOK: a bolt from the lights and a rook that lands
    const r = isRook(c), z = f1(.6 + 2.6 * Math.min(1, k * 1.6)), op = f1(1 - k * k * k); let g = ''; if (c.power === 'bolt') g += `<path d="M${x + 26} -6L${x - 4} ${f1(y * .42)}l15 2L${x - 12} ${f1(y * .8)}l14 2L${x} ${y}l28-${f1(y * .3)}-13-2 25-${f1(y * .32)}-14-2 22-${f1(y * .3)}z" fill="${GOLD}" stroke="${INK}" stroke-width="3" stroke-linejoin="round" opacity="${op}"/>`;
    return g + burst(c.power, x, y, k) + (r ? `<g opacity="${op}">${badge('rook', x + 8, y - 2, z, CREAM)}</g>` : '');
  }

  /* ---------- the fighter ---------- */
  function hairOf(c, back) {
    const h = hex(c.hairColor, INK), a = `fill="${h}" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"`;
    if (back) return c.hair === 'long' ? `<path d="M150 60q0-34 32-34t30 34l-2 34q-6 8-12 4H160q-8 4-10-4z" ${a}/>` : c.hair === 'twists' ? [152, 159, 201, 208].map((x, i) => `<rect x="${x - 4}" y="${50 + (i % 2) * 3}" width="8" height="30" rx="4" ${a}/>`).join('') : '';
    switch (c.hair) {
      case 'fade': return `<path d="M152 58q-2-24 28-26 30 2 28 24-6-8-14-9-22-2-34 2-6 3-8 9z" ${a}/>`;
      case 'curls': return [[156, 50], [161, 39], [172, 32], [184, 30], [196, 34], [204, 43], [207, 54], [168, 43], [181, 41], [194, 44]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="8" ${a}/>`).join('');
      case 'twists': return [156, 164, 173, 182, 191, 200].map((x, i) => `<rect x="${x - 4.5}" y="${30 + Math.abs(i - 2.5) * 2}" width="9" height="21" rx="4.5" ${a}/>`).join('');
      case 'flat': return `<path d="M153 58l-3-32h60l-2 30q-5-9-13-10h-30q-8 2-12 12z" ${a}/>`;
      case 'spikes': return `<path d="M152 58l-7-13 12 1-3-16 13 8 4-15 10 12 10-12 3 15 13-6-4 14 9 2-6 10q-8-12-20-12-22-1-34 12z" ${a}/>`;
      case 'long': return `<path d="M151 62q-4-32 29-34 32 0 29 32-8-4-12-14-14 10-38 8-4 2-8 8z" ${a}/>`;
      case 'waves': return `<path d="M153 56q0-22 27-23 28 1 27 22-8-9-27-9t-27 10z" ${a}/><path d="M160 46q6-6 12-5t12-1 14 4M166 39q7-3 14-2t13 2" fill="none" stroke="#fff" stroke-width="1.5" opacity=".45"/>`;
      default: return '';
    }
  }
  function face(c) {
    const e = c.type === 'robot' ? '#7CF0FF' : INK, W = c.type === 'robot' ? '' : [175, 196].map((x) => `<ellipse cx="${x}" cy="64" rx="5.5" ry="6.5" fill="#fff" stroke="${INK}" stroke-width="1.8"/>`).join('');
    const eyes = W + [177, 198].map((x) => (c.type === 'robot' ? `<rect x="${x - 6}" y="59" width="8" height="${c.face === 'stone' ? 4 : 9}" rx="2" fill="${e}"/>` : `<circle cx="${x}" cy="65" r="2.8" fill="${e}"/>`)).join('');
    const brow = c.type === 'robot' ? '' : { ready: 'M167 53l13 4M204 52l-13 5', smile: 'M168 54q6-5 12-2M191 52q6-3 12 2', stone: 'M168 56h12M191 56h12' }[c.face] || '';
    const mouth = c.type === 'shark' || c.type === 'dino' ? '' : c.type === 'robot' ? `<path d="M176 80h20" stroke="${INK}" stroke-width="3" stroke-dasharray="3 2"/>` : { ready: `<path d="M180 82h13" ${ln(3)}/>`, smile: `<path d="M176 78q10 11 20 0z" fill="#fff" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>`, stone: `<path d="M178 82q8-3 16 0" ${ln(3)}/>` }[c.face] || '';
    return eyes + (brow ? `<path d="${brow}" ${ln(3)}/>` : '') + mouth;
  }
  const ln = (w) => `fill="none" stroke="${INK}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`;
  function head(c, k) {
    const s = `fill="${k}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"`, d = shade(k, -.22), l = shade(k, .45);
    if (c.type === 'robot') return `<path d="M181 34V20" ${ln(3)}/><circle cx="181" cy="17" r="5" fill="${RED}" stroke="${INK}" stroke-width="2"/><rect x="147" y="54" width="8" height="20" rx="3" fill="${d}" stroke="${INK}" stroke-width="2.5"/><rect x="152" y="34" width="58" height="60" rx="12" ${s}/><rect x="161" y="51" width="46" height="23" rx="8" fill="#17232E" stroke="${INK}" stroke-width="2"/><circle cx="159" cy="42" r="2" fill="${INK}"/><circle cx="203" cy="42" r="2" fill="${INK}"/>${face(c)}`;
    if (c.type === 'dino') return `<path d="M156 42l-12-5 5 13-12 1 9 11-9 7 14 3z" fill="${GOLD}" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/><path d="M150 66q-2-34 30-34 20 0 25 20 24 2 25 20 0 20-28 22-50 6-52-28z" ${s}/><path d="M188 82q22 4 38-6l-3 7-5-4-4 7-6-5-5 6-6-5-5 4z" fill="#fff" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/><circle cx="221" cy="63" r="2" fill="${INK}"/><circle cx="163" cy="78" r="3" fill="${d}"/><circle cx="158" cy="68" r="2.4" fill="${d}"/>${face(c)}`;
    if (c.type === 'cat') return `<path d="M154 50l-3-26 20 11zM206 50l5-25-21 10z" ${s}/><path d="M157 41l-1-9 8 5zM203 41l2-9-8 5z" fill="${l}"/><circle cx="181" cy="65" r="31" ${s}/><ellipse cx="187" cy="80" rx="15" ry="10" fill="${l}" stroke="${INK}" stroke-width="1.8"/><path d="M183 73h9l-4.5 5z" fill="${INK}"/>${face(Object.assign({}, c))}<path d="M203 76l15-3M203 81l15 3M170 80l-14 3" ${ln(1.8)}/>`;
    if (c.type === 'shark') return `<path d="M164 40l-6-26q18 4 26 20z" ${s}/><path d="M150 68q-1-34 30-36 26 0 44 26 2 6-6 8l-10 4q2 26-30 26-28 0-28-28z" ${s}/><path d="M163 88q10 9 25 6 18-4 18-22-20 10-43 16z" fill="${l}" stroke="${INK}" stroke-width="2"/><path d="M172 84l5 7 4-9 5 8 4-10 5 7 4-9" fill="#fff" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/><path d="M157 70v9M162 71v9" ${ln(2)}/>${face(c)}`;
    return hairOf(c, true) + `<circle cx="152" cy="68" r="6" ${s}/><circle cx="180" cy="65" r="30" ${s}/><path d="M188 69q5 3 0 6" fill="none" stroke="${d}" stroke-width="2.5" stroke-linecap="round"/>${face(c)}${hairOf(c)}`;
  }
  function onHead(c) {
    const w = (c.wear || {}).head, t = hex(c.trunks, RED);
    if (w === 'band') return `<path d="M151 55q29-13 59-2l-1 9q-30-10-57 2z" fill="${t}" stroke="${INK}" stroke-width="2.5"/><path d="M152 58l-14 3 5 5-7 6 16-5z" fill="${t}" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>`;
    if (w === 'shades') return `<path d="M151 60h58" ${ln(4)}/><path d="M165 58h20v7q-2 8-10 8t-10-8zM188 58h20v7q-2 8-10 8t-10-8z" fill="${INK}"/><path d="M170 62l5 0M193 62l5 0" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>`;
    if (w === 'crown') return `<path d="M156 38l-5-26 15 11 14-17 14 17 15-11-5 26z" fill="${GOLD}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><circle cx="180" cy="27" r="3.5" fill="${RED}"/>`;
    return '';
  }
  let uid = 0;
  function trunksOf(c) {
    const id = 'tr' + (++uid);
    const t = hex(c.trunks, RED), w = (c.wear || {}).trunks, P = 'M153 138h55l8 36h-29l-6-13-6 13h-29z'; let x = '';
    if (w === 'bolt') x = `<path d="M160 146l10 0-5 9 8 0-14 17 4-12-8 0zM199 146l9 0-5 9 8 0-13 17 4-12-8 0z" fill="${GOLD}" stroke="${INK}" stroke-width="1.2"/>`;
    if (w === 'flame') x = `<path d="M146 174l2-12 5 5 4-11 5 9 5-8 4 10 4-4-1 11zM187 174l1-12 5 5 4-11 5 9 4-8 4 8 5 9z" fill="${GOLD}" stroke="#E06A00" stroke-width="2"/>`;
    if (w === 'check') { for (let i = 0; i < 40; i++) if ((i + (i >> 3)) % 2) x += `<rect x="${145 + (i % 8) * 9}" y="${139 + (i >> 3) * 8}" width="9" height="8" fill="${CREAM}"/>`; }
    return `<clipPath id="${id}"><path d="${P}"/></clipPath><path d="${P}" fill="${t}"/><g clip-path="url(#${id})">${x}</g><path d="${P}" ${ln(3)}/><rect x="152" y="132" width="57" height="10" rx="2" fill="${CREAM}" stroke="${INK}" stroke-width="2.5"/>`;
  }
  // Elbow drops below the line from shoulder to glove, and straightens as the punch lands.
  function arm(c, k, st, sx, sy, gx, gy) {
    const reach = Math.min(1, Math.hypot(gx - sx, gy - sy) / 74), ex = (sx + gx) / 2 - (1 - reach) * 10, ey = (sy + gy) / 2 + (1 - reach) * 30 + 2, d = `M${f1(sx)} ${f1(sy)}Q${f1(ex)} ${f1(ey)} ${f1(gx)} ${f1(gy)}`, w = (c.wear || {}).gloves;
    const g = w === 'gold' ? GOLD : hex(c.glove, RED), old = st.body < 1, edge = st.body > 3 || w === 'gold' ? CREAM : g;
    return `<path d="${d}" fill="none" stroke="${INK}" stroke-width="18" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${k}" stroke-width="12.5" stroke-linecap="round"/><g transform="translate(${f1(gx)} ${f1(gy)})"><rect x="-13" y="-7" width="9" height="15" rx="2" fill="${old ? CREAM : edge}" stroke="${INK}" stroke-width="2.5"/><path d="M-7-13q18-5 21 9 1 14-12 16-13 1-14-10z" fill="${old ? shade(g, -.2) : g}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="M-3 9q6-5 12-1" ${ln(2.2)}/>${old ? `<path d="M-1-10l11 8M1 4l9-6" stroke="${CREAM}" stroke-width="3.5"/>` : '<path d="M0-8q7-2 10 3" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".6"/>'}${w === 'stars' ? star(4, 1, 7, w === 'gold' ? RED : GOLD) : ''}</g>`;
  }
  const REST = { a: [214, 92], b: [160, 95] }, SH = { a: [207, 106], b: [153, 107] };
  const arms = (c, k, st, p) => [arm(c, k, st, ...SH[p.front === 'b' ? 'a' : 'b'], ...p[p.front === 'b' ? 'a' : 'b']), arm(c, k, st, ...SH[p.front === 'b' ? 'b' : 'a'], ...p[p.front === 'b' ? 'b' : 'a'])].join('');
  const skinOf = (c) => (c.type === 'kid' ? hex(c.skin, BASE.skin) : hex(c.coat, BASE.coat));
  function man(c, st, o) {
    const k = skinOf(c), w = c.wear || {}, t = hex(c.trunks, RED), p = safePatch(c.patch), leg = (x1, x2) => `<path d="M${x1} 166L${x2} 204" stroke="${INK}" stroke-width="19" stroke-linecap="round"/><path d="M${x1} 166L${x2} 204" stroke="${k}" stroke-width="13" stroke-linecap="round"/>`;
    const boot = (x, dir) => (st.body > 1 ? `<path d="M${x - 9} 184h18l1 20q${dir > 0 ? 11 : 7} 2 ${dir > 0 ? 11 : 7} 10h-${dir > 0 ? 31 : 27}z" fill="${CREAM}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="M${x - 5} 190h9M${x - 5} 196h9M${x - 5} 202h9" stroke="${t}" stroke-width="2.5"/>` : `<path d="M${x - 10} 201h19q12 3 12 13h-31z" fill="#777" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`);
    const back = w.back === 'robe' ? `<path d="M146 98q34-12 68 0l16 104q-50 14-100 0z" fill="${t}" stroke="${INK}" stroke-width="3"/><path d="M136 190q44 12 88 0" fill="none" stroke="${GOLD}" stroke-width="4"/>` : w.back === 'cape' ? `<path d="M150 98q-30 50-44 92 14 8 22-2 8 12 20 2 8 10 18 0V98z" fill="${RED}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>` : '';
    const glow = w.glow === 'spark' ? `<g class="spark" fill="${GOLD}" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"><path d="M122 70l12-4-5 10 9-1-17 20 4-13-9 1z"/><path d="M236 150l11-4-5 9 9-1-16 18 4-12-8 1z"/><path d="M126 160l8-3-3 7 6 0-12 14 3-10-6 1z"/></g>` : '';
    const belt = o.rank >= 3 ? `<rect x="150" y="128" width="61" height="13" rx="3" fill="${INK}"/><circle cx="181" cy="134" r="12" fill="${GOLD}" stroke="${INK}" stroke-width="2.5"/>${star(181, 134, 7, RED)}<rect x="154" y="129.5" width="10" height="10" fill="${GOLD}"/><rect x="198" y="129.5" width="10" height="10" fill="${GOLD}"/>` : '';
    return `<ellipse cx="181" cy="215" rx="54" ry="6" fill="#000" opacity=".25"/><g class="lean">${glow}${back}${leg(168, 160)}${leg(194, 203)}${boot(160, -1)}${boot(203, 1)}${trunksOf(c)}<path d="M150 100q31-10 61 0l-3 35h-55z" fill="${hex(c.top, CREAM)}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="M166 97q14 10 30 0" fill="none" stroke="${c.top && c.top !== '#FFF6E0' ? shade(c.top, -.35) : t}" stroke-width="4"/>${p ? `<image href="${p}" x="169" y="105" width="25" height="25"/>` : badge(c.emblem, 181, 118, c.emblem ? .95 : 1, c.top && c.top !== '#FFF6E0' ? CREAM : t)}${belt}${head(c, k)}${onHead(c)}<g class="arms">${arms(c, k, st, { a: REST.a, b: REST.b, front: 'a' })}</g>${w.glow === 'spark' || o.head ? '' : charge(c.power)}</g>`;
  }
  // The whole picture. o: { rank, books, bare: just the fighter }
  function draw(cfg, st, o) {
    const c = Object.assign({}, BASE, cfg), opt = o || {}, box = opt.bare ? '112 4 140 220' : opt.head ? '138 8 98 98' : '0 0 360 230';
    return `<svg viewBox="${box}" class="fighter" role="img" aria-label="${opt.label || 'Your fighter'}">${opt.bare || opt.head ? '' : room(c, st, opt) + thing(c.item)}${man(c, st, opt)}${opt.bare || opt.head ? '' : (c.words ? apron(c.words) : '') + '<g class="fx"></g>'}</svg>`;
  }

  /* ---------- punching ---------- */
  const TO = { jab: ['a', [248, 84], [282, 88]], cross: ['b', [215, 80], [280, 92]], hook: ['a', [262, 52], [280, 86]], upper: ['b', [214, 142], [264, 58]] };
  function punch(svg, cfg, st, done) {
    const c = Object.assign({}, BASE, cfg), k = skinOf(c), L = isRook(c) || c.power ? COMBO[st.body].slice(0, -1).concat(COMBO[st.body].length > 1 ? COMBO[st.body].slice(-1) : ['cross']) : COMBO[st.body], A = svg.querySelector('.arms'), lean = svg.querySelector('.lean'), bag = svg.querySelector('.bag'), fx = svg.querySelector('.fx'), MS = [300, 250, 225, 205, 170][st.body]; let t0 = 0;
    if (svg.dataset.busy) return 0; svg.dataset.busy = '1'; if (matchMedia('(prefers-reduced-motion:reduce)').matches) { delete svg.dataset.busy; if (done) done(); return L.length; }
    const step = (now) => {
      t0 = t0 || now; let e = now - t0; const slow = c.power ? 1.9 : 1, cut = MS * (L.length - 1); if (e > cut) e = cut + (e - cut) / slow; const i = Math.floor(e / MS);
      if (i >= L.length) { A.innerHTML = arms(c, k, st, { a: REST.a, b: REST.b, front: 'a' }); lean.removeAttribute('transform'); if (bag) bag.removeAttribute('transform'); if (fx) fx.innerHTML = ''; delete svg.dataset.busy; if (done) done(); return; }
      const [h, m, z] = TO[L[i]], u = (e % MS) / MS, q = u < .42 ? 1 - Math.pow(1 - u / .42, 3) : 1 - (u - .42) / .58, s = REST[h], n = 1 - q, at = [0, 1].map((j) => n * n * s[j] + 2 * n * q * m[j] + q * q * z[j]);
      const p = { a: REST.a, b: REST.b, front: h }; p[h] = at; A.innerHTML = arms(c, k, st, p); lean.setAttribute('transform', `translate(${f1(q * 6)} 0) rotate(${f1(q * 2)} 181 212)`); if (bag) bag.setAttribute('transform', `rotate(${f1(-Math.sin(Math.min(1, Math.max(0, u - .3) * 1.7) * Math.PI) * (5 + i))} 302 0)`); if (fx) fx.innerHTML = c.power && i === L.length - 1 && u > .3 ? strike(c, z[0] + 6, z[1], Math.min(1, (u - .3) / .7)) : ''; requestAnimationFrame(step);
    }; requestAnimationFrame(step); return L.length;
  }
  return { OPT, WON, isRook, ITEMS, POWER, BASE, STEPS, GIVES, GEAR, COMBO, stage, draw, punch, safePatch };
})();
if (typeof module !== 'undefined') module.exports = FIGHTER;
