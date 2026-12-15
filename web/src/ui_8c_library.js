/* ========================================================================== The library, saved pages, recent pages, colours (v8.22)
   Finding things. The library is one list of everything in the guide: a search box, the pages the reader saved, the pages
   they read last, then every area as a row with its number of pages, by side. A row opens the area's own list and a row there
   opens the page: three levels, the same way down every time. Saved and recent pages are a per-reader convenience kept on the
   device (and in memory for the visit where the device refuses storage); nothing is sent anywhere. */
const SAVED_KEY = 'pft.saved.v1', RECENT_KEY = 'pft.recent.v1', PALETTE_KEY = 'pft.palette.v1', FOLD_KEY = 'pft.fold.v1';
const LIB_MEM = {};
const topicKnown = (id) => LEARN_CATS.some(c => c.topics[id]);
function libList(key) { if (!LIB_MEM[key]) { const v = prefGet(key); LIB_MEM[key] = Array.isArray(v) ? v.filter(x => typeof x === 'string') : []; } return LIB_MEM[key].filter(topicKnown); }
function libPut(key, list) { LIB_MEM[key] = list.slice(); prefSet(key, list); }
const savedList = () => libList(SAVED_KEY), recentList = () => libList(RECENT_KEY);
const isSaved = (id) => savedList().indexOf(id) >= 0;
function toggleSaved(id) { const l = savedList(), i = l.indexOf(id); if (i >= 0) l.splice(i, 1); else l.unshift(id); libPut(SAVED_KEY, l.slice(0, 60)); return i < 0; }
function noteRecent(id) { if (!topicKnown(id)) return; const l = recentList().filter(x => x !== id); l.unshift(id); libPut(RECENT_KEY, l.slice(0, 12)); }
const topicRow = (id) => { const c = learnCatOf(id), t = c.topics[id]; return { id: id, title: t.title, cat: c.title }; };

/* the icon of an area, as on its tile */
const LIB_ICON = { calc: 'calc', proc: 'needle' };
function libIconOf(catId) { const a = HOME_AREAS.filter(x => x.id === catId)[0]; return homeIcon((a && a.icon) || LIB_ICON[catId] || 'tool'); }
function libRow(o) {
  const kids = [o.icon || null, h('span', { class: 'lr-tx' }, [h('b', { text: o.title }), o.sub ? h('span', { text: o.sub }) : null]), o.n != null ? h('span', { class: 'lr-n', text: '(' + o.n + ')' }) : null, h('span', { class: 'lr-go', 'aria-hidden': 'true', text: o.ext ? '↗' : '›' })];
  if (o.href) return h('a', { class: 'lib-row' + (o.cls ? ' ' + o.cls : ''), 'data-lib-row': o.id, href: o.href, target: '_blank', rel: 'noopener noreferrer' }, kids);
  return h('button', { type: 'button', class: 'lib-row' + (o.cls ? ' ' + o.cls : ''), 'data-lib-row': o.id, onclick: o.go }, kids);
}
const libPageRow = (key) => (id) => { const r = topicRow(id); return libRow({ id: key + ':' + id, title: r.title, sub: r.cat, go: goLearnTopic(id), cls: 'page' }); };
function libSection(key, title, rows, more) {
  return h('section', { class: 'lib-sec', 'data-lib-sec': key, 'aria-label': title }, [h('div', { class: 'lib-h' }, [h('h3', { text: title }), more || null]), h('div', { class: 'lib-rows' }, rows)]);
}
/* the search of the library: the same index as the home page's, with the list beneath giving way to the hits */
function libSearchBox() {
  const results = h('div', { class: 'ix-list home-results lib-results', 'data-lib-results': '1', hidden: true, 'aria-live': 'polite' }, []);
  const icon = sv('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false' }); icon.appendChild(sv('circle', { cx: 10.5, cy: 10.5, r: 6.5 })); icon.appendChild(sv('path', { d: 'M15.5 15.5 21 21' }));
  const search = h('div', { class: 'home-search lib-search' }, [icon, h('input', { type: 'search', id: 'lib-search', 'data-lib-search': '1', placeholder: 'Find a page, a tool or a threshold', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Search the library', oninput: (e) => {
    const hits = homeSearch(e.target.value), root = document.querySelector('[data-lib]'); results.textContent = ''; results.hidden = !hits; if (root) root.classList.toggle('searching', !!hits);
    if (hits) { hits.forEach(x => results.appendChild(h('button', { type: 'button', class: 'ix-row', 'data-lib-hit': x.id, onclick: goLearnTopic(x.id) }, [h('span', { class: 'ix-tx' }, [h('span', { class: 'ix-t', text: x.title }), h('span', { class: 'ix-s', text: x.cat + (x.where ? ' · ' + x.where : '') })])])));
      if (!hits.length) results.appendChild(h('p', { class: 'ix-none', text: 'Nothing matches. Try a shorter word.' })); }
  } })]);
  return [search, results];
}
/* colours and light or dark, as two rows of choices (the header's buttons do the same) */
function appearanceBox() {
  const pal = paletteNow(), th = document.documentElement.getAttribute('data-theme') || 'auto';
  return h('section', { class: 'lib-sec lib-look', 'data-lib-sec': 'look', 'aria-label': 'Appearance' }, [h('div', { class: 'lib-h' }, [h('h3', { text: 'Appearance' })]),
    h('div', { class: 'look-row' }, [h('span', { class: 'rs-lab', text: 'Colours' }), h('div', { class: 'seg look-seg', role: 'radiogroup', 'aria-label': 'Colours' }, PALETTES.map(p => h('button', { type: 'button', class: 'ch look-ch', role: 'radio', 'aria-checked': String(p.id === pal), 'data-look-palette': p.id, onclick: () => { setPalette(p.id); render(); } }, [h('span', { class: 'look-sw', 'aria-hidden': 'true' }, p.sw.map(c => h('i', { style: 'background:' + c }))), p.name])))]),
    h('div', { class: 'look-row' }, [h('span', { class: 'rs-lab', text: 'Theme' }), h('div', { class: 'seg look-seg', role: 'radiogroup', 'aria-label': 'Theme' }, [['light', 'Light'], ['dark', 'Dark'], ['auto', 'Match the device']].map(o => h('button', { type: 'button', class: 'ch look-ch', role: 'radio', 'aria-checked': String(o[0] === th), 'data-look-theme': o[0], text: o[1], onclick: () => { prefSet(THEME_KEY, o[0] === 'auto' ? '' : o[0]); applyTheme(o[0] === 'auto' ? '' : o[0]); render(); } })))])]);
}
function stepLibrary() {
  const saved = savedList(), recent = recentList().slice(0, 6), last = lastVisited(), lastOk = last && topicKnown(last.topic);
  const areaRow = (c) => { const n = c.groups.reduce((a, g) => a + g.ids.filter(id => c.topics[id]).length, 0);
    return libRow({ id: 'area:' + c.id, title: c.title, sub: c.groups.map(g => g.title).filter(Boolean).join(' · '), n: n, icon: libIconOf(c.id), go: () => { learnTerm = ''; setMode('learn', { topic: c.groups[0].ids.filter(id => c.topics[id])[0], index: true }); } }); };
  const sideMore = (sid) => h('button', { type: 'button', class: 'lnk lib-more', 'data-lib-side': sid, text: 'In working order →', title: 'Open ' + SIDES[sid].word + ': the same areas as numbered steps', onclick: () => setMode('side', { side: sid }) });
  const labs = homeLabs(), links = window.__PCD_LINKS || {};
  const tools = [
    libRow({ id: 'tool:interpret', title: 'PFT interpreter', sub: 'Enter a study, get the reading', icon: homeIcon('loop'), go: () => setMode('case') }),
    libRow({ id: 'tool:bank', title: 'Case bank', sub: 'PFT cases saved on this device', n: bankCount(), icon: homeIcon('bank'), go: () => setMode('bank') }),
    topicKnown('calc_start') ? libRow({ id: 'tool:calc', title: 'Scores and calculators', sub: 'The gas, the gradient and the scores', n: window.PFT_CALC.ORDER.length, icon: homeIcon('calc'), go: () => setMode('learn', { topic: 'calc_start', index: true }) }) : null,
    topicKnown('echo_log') ? libRow({ id: 'tool:log', title: 'Echo logbook', sub: 'Your case log toward the echo boards', icon: homeIcon('probe'), go: goLearnTopic('echo_log') }) : null];
  const labFold = labs.length ? h('details', { class: 'lib-fold', 'data-lib-labs': String(labs.length) }, [h('summary', { class: 'lib-row' }, [homeIcon('tool'), h('span', { class: 'lr-tx' }, [h('b', { text: 'Labs, simulators and bedside tools' }), h('span', { text: 'Every interactive page, one tap away' })]), h('span', { class: 'lr-n', text: '(' + labs.length + ')' }), h('span', { class: 'lr-go', 'aria-hidden': 'true', text: '›' })]),
    h('div', { class: 'home-chips lib-chips' }, labs.map(x => h('button', { type: 'button', class: 'ch home-chip', 'data-lib-lab': x.id, text: x.label, onclick: goLearnTopic(x.id) })))]) : null;
  const total = LEARN_CATS.reduce((a, c) => a + c.groups.reduce((b, g) => b + g.ids.filter(id => c.topics[id]).length, 0), 0);
  $('main').appendChild(h('div', { class: 'home lib', 'data-lib': '1' }, [
    h('section', { class: 'home-top lib-top' }, [h('p', { class: 'home-hello', text: 'Everything in the guide' }), h('h2', { class: 'home-word lib-word' }, ['Library', h('i', { 'aria-hidden': 'true' })]),
      h('p', { class: 'home-tag', 'data-lib-count': String(total), text: LEARN_CATS.length + ' areas, ' + total + ' pages. An area opens to its pages.' })].concat(libSearchBox(), [
      lastOk ? h('button', { type: 'button', class: 'home-continue', 'data-lib-resume': last.topic, onclick: goLearnTopic(last.topic) }, [h('span', { class: 'k', text: 'Continue' }), h('b', { text: last.title })]) : null])),
    h('div', { class: 'lib-body' }, [
      saved.length ? libSection('saved', 'Saved', saved.map(libPageRow('saved')), h('span', { class: 'fine', 'data-lib-saved-n': String(saved.length), text: saved.length + (saved.length === 1 ? ' page' : ' pages') }))
        : h('section', { class: 'lib-sec lib-empty', 'data-lib-sec': 'saved' }, [h('div', { class: 'lib-h' }, [h('h3', { text: 'Saved' })]), h('p', { class: 'fine', text: 'Nothing saved yet. Every page has a Save button under its title; saved pages are listed here.' })]),
      recent.length ? libSection('recent', 'Recently read', recent.map(libPageRow('recent'))) : null,
      libSection('pulm', 'Pulmonary', catsOfSide('pulm').map(areaRow), sideMore('pulm')),
      libSection('cc', 'Critical care', catsOfSide('cc').map(areaRow), sideMore('cc')),
      catsOfSide('').length ? libSection('both', 'Both sides', catsOfSide('').map(areaRow)) : null,
      libSection('tools', 'Tools and records', tools.concat([labFold])),
      links.rounds ? libSection('rounds', 'Rounds', [libRow({ id: 'ext:rounds', title: 'Rounds', sub: 'The manual as a reference. Opens as its own page', href: links.rounds, ext: true, icon: homeIcon('bank') })], h('span', { class: 'fine', text: 'A separate page of yours' })) : null,
      appearanceBox()]),
    h('p', { class: 'fine home-foot', text: 'Saved and recent pages are kept on this device only.' })]));
}

/* ---------------------------------------------------------------- colours: two palettes, each in light and dark */
const PALETTES = [{ id: 'orange', name: 'Burnt orange', sw: ['#BF5700', '#333F48', '#D6D2C4'] }, { id: 'blue', name: 'Blue, green and yellow', sw: ['#5E97C9', '#57B147', '#FFC939'] }];
function paletteNow() { const p = document.documentElement.getAttribute('data-palette'); return PALETTES.some(x => x.id === p) ? p : 'orange'; }
function applyPalette(id) {
  const root = document.documentElement, p = PALETTES.filter(x => x.id === id)[0] || PALETTES[0];
  if (p.id === 'orange') root.removeAttribute('data-palette'); else root.setAttribute('data-palette', p.id);
  const b = $('palette'); if (b) { const other = PALETTES[(PALETTES.indexOf(p) + 1) % PALETTES.length]; b.setAttribute('data-palette-now', p.id); b.setAttribute('aria-label', 'Colours: ' + p.name.toLowerCase() + '. Switch to ' + other.name.toLowerCase()); b.title = 'Colours: ' + p.name + '. Tap for ' + other.name.toLowerCase(); }
}
function setPalette(id) { LIB_MEM[PALETTE_KEY] = id; prefSet(PALETTE_KEY, id); applyPalette(id); }
function wirePalette() {
  const saved = prefGet(PALETTE_KEY); applyPalette(typeof saved === 'string' ? saved : 'orange');
  const b = $('palette'); if (!b) return;
  b.addEventListener('click', () => { const i = PALETTES.map(p => p.id).indexOf(paletteNow()), next = PALETTES[(i + 1) % PALETTES.length]; setPalette(next.id); toast('Colours: ' + next.name.toLowerCase()); if (mode === 'lib') render(); });
}
