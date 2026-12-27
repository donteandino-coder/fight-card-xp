// Small shared helpers. Text always goes in as text, never as markup.
const UI = (() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  function el(tag, props, ...kids) {
    const n = document.createElement(tag);
    if (props) for (const [k, v] of Object.entries(props)) {
      if (v == null || v === false) continue;
      if (k === 'class') n.className = v; else if (k === 'text') n.textContent = v; else if (k === 'svg') n.innerHTML = v; // svg: only drawings made by this app
      else if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else n.setAttribute(k, v === true ? '' : v);
    }
    for (const c of kids.flat(Infinity)) { if (c == null || c === false) continue; n.append(c.nodeType ? c : document.createTextNode(String(c))); }
    return n;
  }
  const btn = (text, onclick, cls, more) => el('button', Object.assign({ class: 'btn' + (cls ? ' ' + cls : ''), type: 'button', onclick, text }, more || {}));
  let timer = 0;
  function toast(text) { const t = $('toast'); t.textContent = text; t.classList.add('show'); clearTimeout(timer); timer = setTimeout(() => t.classList.remove('show'), 2800); }
  const rid = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const head = (title, sub) => el('div', { class: 'sec-head' }, el('h2', { text: title }), sub ? el('p', { text: sub }) : null);
  // A sheet that slides up. body is a function so it can redraw itself.
  function sheet(title, kids, foot) {
    const box = $('sheet'), inner = $('sheet-inner'), was = document.activeElement;
    inner.replaceChildren(el('h3', { text: title }), ...[kids].flat(Infinity).filter(Boolean), foot || el('div', { class: 'row-btns' }, btn('Close', close, 'ghost')));
    box.hidden = false; inner.scrollTop = 0; document.body.classList.add('locked');
    box.onclick = (e) => { if (e.target === box) close(); }; const f = inner.querySelector('input,textarea,select,button'); if (f) f.focus({ preventScroll: true }); sheet.back = was;
    return inner;
  }
  function close() { const b = $('sheet'); if (b.hidden) return; b.hidden = true; document.body.classList.remove('locked'); $('sheet-inner').replaceChildren(); if (sheet.back && sheet.back.isConnected) sheet.back.focus({ preventScroll: true }); }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  const ask = (title, text, yes, fn, cls) => sheet(title, el('p', { text }), el('div', { class: 'row-btns' }, btn(yes, () => { close(); fn(); }, cls || 'red'), btn('Go back', close, 'ghost')));
  return { $, el, btn, toast, rid, head, sheet, close, ask };
})();
