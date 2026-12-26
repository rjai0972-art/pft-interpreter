/* ========================================================================== Reading a page (v8.22)
   A long page is easier to use when its sections fold. Every heading of a guide page opens and closes its section; a row of
   tools under the title (and a Contents button that stays in reach) gives the outline of the page with the other pages of its
   area, a search of the page, fold all or open all, save, and back and forward. Folding hides the blocks between two headings
   with a class; nothing is moved, so a figure keeps its state. Whether pages open folded is remembered on the device. */
const PG = { art: null, heads: [], topic: '', find: null, hits: [], cur: -1, sheet: null, foldAll: false };
const PG_STOP = 'h3, .nav, .flow, .learn-go, .pg-tools';
function pgBody(h3) { const out = []; let el = h3.nextElementSibling; while (el && !el.matches(PG_STOP)) { out.push(el); el = el.nextElementSibling; } return out; }
function pgSet(i, open) {
  const hd = PG.heads[i]; if (!hd) return;
  hd.setAttribute('data-pg-open', open ? '1' : '0'); const cb = hd.querySelector('.pg-chev'); if (cb) cb.setAttribute('aria-expanded', String(open));
  pgBody(hd).forEach(el => el.classList.toggle('pg-folded', !open));
  if (open) window.dispatchEvent(new Event('resize'));   // a figure that sizes itself to its box was measured while hidden
}
const pgOpen = (i) => PG.heads[i] && PG.heads[i].getAttribute('data-pg-open') !== '0';
function pgAll(open, remember) {
  PG.heads.forEach((x, i) => pgSet(i, open));
  if (PG.art) PG.art.querySelectorAll('details.edu-sec').forEach(d => { d.open = open; });
  if (remember) { PG.foldAll = !open; LIB_MEM[FOLD_KEY] = !open; prefSet(FOLD_KEY, !open); }
  pgPaint();
}
function pgPaint() {
  const anyOpen = PG.heads.some((x, i) => pgOpen(i));
  document.querySelectorAll('[data-pg="fold"]').forEach(b => { b.setAttribute('data-pg-fold', anyOpen ? 'fold' : 'open'); const s = b.querySelector('span'); (s || b).textContent = anyOpen ? 'Fold all' : 'Open all'; });
  document.querySelectorAll('[data-pg="save"]').forEach(b => { const on = isSaved(PG.topic); b.setAttribute('aria-pressed', String(on)); const s = b.querySelector('span'); (s || b).textContent = on ? 'Saved' : 'Save'; });
  document.querySelectorAll('[data-pg="back"]').forEach(b => { b.disabled = !navCan(-1); });
  document.querySelectorAll('[data-pg="fwd"]').forEach(b => { b.disabled = !navCan(1); });
}
/* open whatever hides an element (a folded section, a closed fold) and bring it into view */
function pgReveal(el, block) {
  if (!el) return;
  for (let p = el; p && p !== PG.art; p = p.parentElement) { if (p.tagName === 'DETAILS' && !p.open) p.open = true; }
  let top = el; while (top && top.parentElement !== PG.art) top = top.parentElement;
  if (top && top.classList.contains('pg-folded')) { let hd = top.previousElementSibling; while (hd && hd.tagName !== 'H3') hd = hd.previousElementSibling; const i = PG.heads.indexOf(hd); if (i >= 0) pgSet(i, true); }
  if (el.scrollIntoView) el.scrollIntoView({ block: block || 'start', behavior: 'auto' });
  pgPaint();
}
function pgJump(i) { const hd = PG.heads[i]; if (!hd) return; pgSet(i, true); pgCloseSheet(); pgReveal(hd); hd.focus({ preventScroll: true }); hd.classList.add('flash'); setTimeout(() => hd.classList.remove('flash'), 1400); }
const pgIcon = (d) => { const s = sv('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false' }); s.appendChild(sv('path', { d: d })); return s; };
const PG_ICONS = { contents: 'M4 6h2M9 6h11M4 12h2M9 12h11M4 18h2M9 18h11', find: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.5 15.5 21 21', fold: 'M12 3v6m0 0-3-3m3 3 3-3M12 21v-6m0 0-3 3m3-3 3 3M4 12h16', save: 'M6.5 4h11a1 1 0 0 1 1 1v15l-6.5-4.2L5.5 20V5a1 1 0 0 1 1-1z', back: 'M14.5 5.5 8 12l6.5 6.5', fwd: 'M9.5 5.5 16 12l-6.5 6.5' };
function pgBtn(kind, label, fn, extra) { return h('button', Object.assign({ type: 'button', class: 'pg-b', 'data-pg': kind, onclick: fn }, extra || {}), [pgIcon(PG_ICONS[kind]), h('span', { text: label })]); }

/* ---------------------------------------------------------------- the contents sheet: this page, then its area */
function pgCloseSheet() { if (PG.sheet) { PG.sheet.remove(); PG.sheet = null; document.documentElement.removeAttribute('data-pg-sheet'); const b = document.querySelector('.pg-tools [data-pg="contents"]'); if (b) b.setAttribute('aria-expanded', 'false'); } }
function pgOpenSheet() {
  if (PG.sheet) { pgCloseSheet(); return; }
  const cat = learnCatOf(PG.topic), title = (cat.topics[PG.topic] || {}).title || '';
  const items = PG.art ? Array.prototype.filter.call(PG.art.children, el => el.tagName === 'H3' || el.matches('details.edu-sec')) : [];
  const here = items.map((el, n) => { const i = PG.heads.indexOf(el), t = i >= 0 ? el.getAttribute('data-pg-title') : ((el.querySelector('.sec-t b') || el.querySelector('summary')) || el).textContent;
    return h('li', {}, [h('button', { type: 'button', class: 'pg-li', 'data-pg-jump': i >= 0 ? String(i) : 'sec:' + el.getAttribute('data-sec'), onclick: () => { if (i >= 0) pgJump(i); else { pgCloseSheet(); pgReveal(el); el.open = true; el.scrollIntoView({ block: 'start' }); } } }, [h('span', { class: 'pg-li-n', 'aria-hidden': 'true', text: String(n + 1) }), h('span', { text: t })])]); });
  const area = cat.groups.map(g => { const ids = g.ids.filter(id => cat.topics[id]); if (!ids.length) return null;
    return h('div', { class: 'pg-grp' }, [g.title && cat.groups.length > 1 ? h('h4', { text: g.title }) : null, h('ul', {}, ids.map(id => h('li', {}, [h('button', { type: 'button', class: 'pg-li', 'data-pg-page': id, 'aria-current': id === PG.topic ? 'true' : null, text: cat.topics[id].title, onclick: () => { pgCloseSheet(); learnTerm = ''; setMode('learn', { topic: id }); } })])))]); });
  const panel = h('div', { class: 'pg-panel', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Contents', tabindex: '-1' }, [
    h('div', { class: 'pg-sh-head' }, [h('div', {}, [h('p', { class: 'kicker', text: 'Contents' }), h('b', { class: 'pg-sh-t', text: title })]), h('button', { type: 'button', class: 'icon-btn', 'data-pg-close': '1', 'aria-label': 'Close the contents', text: '✕', onclick: pgCloseSheet })]),
    h('div', { class: 'pg-sh-body' }, [
      here.length ? h('section', { 'data-pg-list': 'page' }, [h('div', { class: 'pg-sh-h' }, [h('h3', { text: 'On this page' }),
        h('span', { class: 'pg-sh-acts' }, [h('button', { type: 'button', class: 'lnk', 'data-pg-all': 'fold', text: 'Fold all', onclick: () => { pgAll(false, true); } }), h('button', { type: 'button', class: 'lnk', 'data-pg-all': 'open', text: 'Open all', onclick: () => { pgAll(true, true); } })])]), h('ol', { class: 'pg-ol' }, here)]) : null,
      h('section', { 'data-pg-list': 'area' }, [h('div', { class: 'pg-sh-h' }, [h('h3', { text: 'More in ' + cat.title })])].concat(area)),
      ED ? null : h('button', { type: 'button', class: 'btn sm pg-sh-lib', 'data-pg-lib': '1', text: 'The whole library →', onclick: () => { pgCloseSheet(); setMode('lib'); } })])]);
  PG.sheet = h('div', { class: 'pg-sheet', 'data-pg-sheet': '1', onclick: (e) => { if (e.target === PG.sheet) pgCloseSheet(); }, onkeydown: (e) => { if (e.key === 'Escape') { e.stopPropagation(); pgCloseSheet(); } } }, [panel]);
  document.body.appendChild(PG.sheet); document.documentElement.setAttribute('data-pg-sheet', '1'); panel.focus({ preventScroll: true });
  const b = document.querySelector('.pg-tools [data-pg="contents"]'); if (b) b.setAttribute('aria-expanded', 'true');
}

/* ---------------------------------------------------------------- find on this page */
const PG_SKIP = 'svg, script, style, textarea, select, option, input, .pg-tools, .pg-find, canvas, .noprint-find';
function pgClearHits() {
  PG.hits.forEach(m => { const p = m.parentNode; if (!p) return; p.replaceChild(document.createTextNode(m.textContent), m); p.normalize(); });
  PG.hits = []; PG.cur = -1;
}
function pgFindRun(q) {
  pgClearHits(); const out = PG.find && PG.find.querySelector('[data-pg-count]');
  q = String(q || '').trim().toLowerCase();
  if (!PG.art || q.length < 2) { if (out) out.textContent = ''; return; }
  const walker = document.createTreeWalker(PG.art, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.nodeValue.toLowerCase().indexOf(q) < 0 || !n.parentElement || n.parentElement.closest(PG_SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) });
  const nodes = []; while (walker.nextNode() && nodes.length < 400) nodes.push(walker.currentNode);
  nodes.forEach(n => { let node = n, i;
    while (node && (i = node.nodeValue.toLowerCase().indexOf(q)) >= 0 && PG.hits.length < 600) { const hit = node.splitText(i), rest = hit.splitText(q.length), m = document.createElement('mark'); m.className = 'pg-hit'; hit.parentNode.replaceChild(m, hit); m.appendChild(hit); PG.hits.push(m); node = rest; } });
  if (PG.hits.length) pgFindGo(1); else if (out) out.textContent = 'No match';
}
function pgFindGo(d) {
  if (!PG.hits.length) return; const out = PG.find && PG.find.querySelector('[data-pg-count]');
  if (PG.hits[PG.cur]) PG.hits[PG.cur].classList.remove('cur');
  PG.cur = (PG.cur + d + PG.hits.length) % PG.hits.length; const m = PG.hits[PG.cur]; m.classList.add('cur'); pgReveal(m, 'center');
  if (out) out.textContent = (PG.cur + 1) + ' of ' + PG.hits.length;
}
function pgCloseFind() { pgClearHits(); if (PG.find) { PG.find.remove(); PG.find = null; } document.documentElement.removeAttribute('data-pg-find'); }
function pgOpenFind() {
  pgCloseSheet();
  if (PG.find) { const i = PG.find.querySelector('input'); i.focus(); i.select(); return; }
  let t = 0;
  const input = h('input', { type: 'search', class: 'pg-find-in', 'data-pg-find-in': '1', placeholder: 'Find on this page', 'aria-label': 'Find on this page', autocomplete: 'off', spellcheck: 'false',
    oninput: (e) => { clearTimeout(t); const v = e.target.value; t = setTimeout(() => pgFindRun(v), 140); },
    onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); clearTimeout(t); if (!PG.hits.length) pgFindRun(e.target.value); else pgFindGo(e.shiftKey ? -1 : 1); } else if (e.key === 'Escape') { e.preventDefault(); pgCloseFind(); } } });
  PG.find = h('div', { class: 'pg-find', 'data-pg-findbar': '1', role: 'search' }, [pgIcon(PG_ICONS.find), input, h('span', { class: 'pg-find-n', 'data-pg-count': '1', 'aria-live': 'polite' }),
    h('button', { type: 'button', class: 'icon-btn', 'data-pg-prev': '1', 'aria-label': 'Previous match', onclick: () => pgFindGo(-1) }, [pgIcon('M6 14.5 12 8l6 6.5')]),
    h('button', { type: 'button', class: 'icon-btn', 'data-pg-next': '1', 'aria-label': 'Next match', onclick: () => pgFindGo(1) }, [pgIcon('M6 9.5 12 16l6-6.5')]),
    h('button', { type: 'button', class: 'icon-btn', 'data-pg-find-close': '1', 'aria-label': 'Close find', text: '✕', onclick: pgCloseFind })]);
  document.body.appendChild(PG.find); document.documentElement.setAttribute('data-pg-find', '1'); input.focus();
}

/* ---------------------------------------------------------------- set a page up for reading: called once the article is built */
function readerSetup(article, topicId) {
  pgCloseSheet(); pgCloseFind();
  PG.art = article; PG.topic = topicId; PG.heads = Array.prototype.filter.call(article.children, el => el.tagName === 'H3');
  if (LIB_MEM[FOLD_KEY] === undefined) LIB_MEM[FOLD_KEY] = prefGet(FOLD_KEY) === true;
  PG.foldAll = !!LIB_MEM[FOLD_KEY];
  PG.heads.forEach((hd, i) => {
    const title = hd.textContent, flip = () => { pgSet(i, !pgOpen(i)); pgPaint(); };
    hd.setAttribute('data-pg-title', title); hd.classList.add('pg-h'); hd.id = hd.id || 'pg-sec-' + (i + 1); hd.setAttribute('data-pg-sec', String(i)); hd.setAttribute('data-pg-open', '1'); hd.setAttribute('tabindex', '-1');
    /* the heading stays a heading; the button at its end is the control, and a click anywhere on the line does the same */
    hd.appendChild(h('button', { type: 'button', class: 'pg-chev', 'aria-expanded': 'true', 'aria-label': 'Fold or open: ' + title, onclick: (e) => { e.stopPropagation(); flip(); } }));
    hd.addEventListener('click', (e) => { if (e.target.closest('a, button, .gt, mark')) return; flip(); });
  });
  const many = PG.heads.length >= 2;
  const tools = h('div', { class: 'pg-tools', 'data-pg-tools': String(PG.heads.length), role: 'toolbar', 'aria-label': 'This page' }, [
    h('span', { class: 'pg-hist' }, [pgBtn('back', 'Back', () => navGo(-1), { 'aria-label': 'Back', class: 'pg-b ico' }), pgBtn('fwd', 'Forward', () => navGo(1), { 'aria-label': 'Forward', class: 'pg-b ico' })]),
    pgBtn('contents', 'Contents', pgOpenSheet, { 'aria-haspopup': 'dialog', 'aria-expanded': 'false' }),
    pgBtn('find', 'Find', pgOpenFind),
    many ? pgBtn('fold', 'Fold all', () => pgAll(!PG.heads.some((x, i) => pgOpen(i)), true)) : null,
    pgBtn('save', 'Save', () => { const on = toggleSaved(topicId); pgPaint(); toast(on ? 'Saved. Find it in the library.' : 'Removed from saved pages'); }, { 'aria-pressed': 'false' })]);
  const head = article.querySelector(':scope > .step-head');
  if (head && head.nextSibling) article.insertBefore(tools, head.nextSibling); else article.insertBefore(tools, article.firstChild);
  pgRoundsTags(tools);   // v8.33: the Rounds topics on the same subject, where this copy carries Rounds
  if (PG.foldAll && many) PG.heads.forEach((x, i) => pgSet(i, false));
  /* v8.30: the sources of a page start folded; the heading opens them, and so do Open all, a search hit and printing */
  PG.heads.forEach((hd, i) => { if (hd.hasAttribute('data-pg-closed')) pgSet(i, false); });
  if (learnTerm) { const el = document.getElementById('term-' + learnTerm); if (el && article.contains(el)) { let top = el; while (top && top.parentElement !== article) top = top.parentElement; if (top && top.classList.contains('pg-folded')) pgReveal(el); } }
  pgWatchTools(tools);
  pgPaint();
}
/* is the row of tools on screen? The floating button shows only when it is not. */
function pgWatchTools(tools) {
  if (PG.io) { PG.io.disconnect(); PG.io = null; }
  document.documentElement.setAttribute('data-pg-top', '1');
  if (typeof IntersectionObserver !== 'function') { document.documentElement.removeAttribute('data-pg-top'); return; }
  PG.io = new IntersectionObserver((es) => { es.forEach(e => { if (e.isIntersecting) document.documentElement.setAttribute('data-pg-top', '1'); else document.documentElement.removeAttribute('data-pg-top'); }); });
  PG.io.observe(tools);
}
/* on a wide screen the rail beside the page stays put, so the contents and the search of the page live at its head */
function readerRail() { return h('div', { class: 'pg-rail', 'data-pg-rail': '1' }, [pgBtn('contents', 'Contents', pgOpenSheet, { 'aria-haspopup': 'dialog' }), pgBtn('find', 'Find', pgOpenFind)]); }
/* the button that keeps the contents in reach while the page scrolls (narrow screens, where there is no rail) */
function readerFab() { return h('button', { type: 'button', class: 'pg-fab', 'data-pg-fab': '1', 'aria-label': 'Contents of this page', title: 'Contents', onclick: pgOpenSheet }, [pgIcon(PG_ICONS.contents), h('span', { text: 'Contents' })]); }
function readerLeave() { pgCloseSheet(); pgCloseFind(); if (PG.io) { PG.io.disconnect(); PG.io = null; } document.documentElement.removeAttribute('data-pg-top'); PG.art = null; PG.heads = []; }
window.addEventListener('beforeprint', () => { if (PG.art) PG.heads.forEach((x, i) => pgSet(i, true)); });
