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
const LIB_ICON = { calc: 'calc', proc: 'needle', intro: 'bank' };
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
    topicKnown('calc_start') ? libRow({ id: 'tool:calc', title: 'Scores and calculators', sub: 'The gas, the gradient and the scores', n: window.PFT_CALC.ORDER.length, icon: homeIcon('calc'), go: () => setMode('calcs') }) : null,
    topicKnown('echo_log') ? libRow({ id: 'tool:log', title: 'Echo logbook', sub: 'Your case log toward the echo boards', icon: homeIcon('probe'), go: goLearnTopic('echo_log') }) : null];
  const labFold = labs.length ? libRow({ id: 'tool:labs', title: 'Labs, simulators and bedside tools', sub: 'Every interactive page, by area', n: labs.length + 1, icon: homeIcon('tool'), go: () => setMode('labs') }) : null;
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
      roundsOn() ? libSection('rounds', 'Rounds', [libRow({ id: 'rounds:open', title: 'Rounds', sub: 'The reference, by specialty. Opens inside the guide', icon: homeIcon('bank'), go: () => setMode('rounds') })].concat(links.rounds ? [libRow({ id: 'ext:rounds', title: 'Rounds on its own page', sub: 'The same reference, in its own tab', href: links.rounds, ext: true, cls: 'page' })] : []))
        : links.rounds ? libSection('rounds', 'Rounds', [libRow({ id: 'ext:rounds', title: 'Rounds', sub: 'The manual as a reference. Opens as its own page', href: links.rounds, ext: true, icon: homeIcon('bank') })], h('span', { class: 'fine', text: 'A separate page of yours' })) : null,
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

/* ========================================================================== Labs and Calculators as places of their own (v8.24)
   The guide's interactive pages were reachable only through their areas or a row of chips. Labs lists every simulator, model
   and tool by area; Calculators lists every score and calculator by organ system, with the calculators that live in other
   areas beside them. Both are rows like the library's, with a box that narrows the list as you type. */
function libFilterBox(rootSel, placeholder, key) {
  const icon = sv('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false' }); icon.appendChild(sv('circle', { cx: 10.5, cy: 10.5, r: 6.5 })); icon.appendChild(sv('path', { d: 'M15.5 15.5 21 21' }));
  const none = h('p', { class: 'ix-none', 'data-lib-none': '1', hidden: true, text: 'Nothing matches. Try a shorter word.' });
  const run = (v) => { const root = document.querySelector(rootSel); if (!root) return; const words = String(v || '').toLowerCase().split(/\s+/).filter(Boolean); let shown = 0;
    root.querySelectorAll('.lib-sec').forEach(sec => { let n = 0; sec.querySelectorAll('.lib-row[data-f]').forEach(r => { const okRow = words.every(w => r.getAttribute('data-f').indexOf(w) >= 0); r.hidden = !okRow; if (okRow) n++; }); sec.hidden = !n; shown += n; });
    none.hidden = shown > 0; root.setAttribute('data-lib-shown', String(shown)); };
  return [h('div', { class: 'home-search lib-search' }, [icon, h('input', { type: 'search', 'data-lib-filter': key, placeholder: placeholder, autocomplete: 'off', spellcheck: 'false', 'aria-label': placeholder, oninput: (e) => run(e.target.value) })]), none];
}
const fRow = (o) => { const r = libRow(o); r.setAttribute('data-f', (o.title + ' ' + (o.sub || '') + ' ' + (o.words || '')).toLowerCase()); return r; };
/* v8.33: the lab by domain. Every interactive page of the guide is in one domain (ventilation, ECMO, shock, the infusions
   and so on); within a domain the pages that hold cases come first, with how many, and the simulators and tools follow. */
function labDomains() {
  const al = (window.PFT_PROC || {}).alias || {}, lab = {}; homeLabs().forEach(x => { lab[x.id] = x; });
  return partsData().LAB_DOMAINS.map(d => {
    const rows = d.rows.map(r => { const id = r[0], n = typeof r[1] === 'function' ? r[1]() : 0;
      if (id === 'interpret') return ED ? null : { id: id, title: 'PFT interpreter', sub: 'Enter a study, get the reading in the ERS/ATS language', words: 'pft spirometry lung function', n: n, unit: r[2], go: () => setMode('case') };
      const x = lab[id]; if (!x) return null; const real = al[id] ? al[id][0] : id, c = learnCatOf(real), t = c.topics[real]; if (!t) return null;
      return { id: id, title: x.label, sub: al[id] ? 'In ' + t.title : (t.kicker || t.title), words: c.title, n: n, unit: r[2], go: goLearnTopic(id) }; }).filter(Boolean);
    return { id: d.id, title: d.title, line: d.line, area: d.area, rows: rows.filter(r => r.n).concat(rows.filter(r => !r.n)), cases: rows.reduce((a, r) => a + (r.n || 0), 0) }; }).filter(d => d.rows.length);
}
function goLabDomain(id) { return () => { setMode('labs'); const el = document.querySelector('[data-lab-domain="' + id + '"]'); if (el) el.scrollIntoView({ block: 'start' }); }; }
const labIds = () => { const al = (window.PFT_PROC || {}).alias || {}; return HOME_LABS.map(x => (al[x[0]] ? al[x[0]][0] : x[0])); };
function stepLabs() {
  const D = labDomains(), n = D.reduce((a, d) => a + d.rows.length, 0), cases = D.reduce((a, d) => a + d.cases, 0);
  const secs = D.map(d => { const cat = LEARN_CATS.filter(c => c.id === d.area)[0];
    const rows = d.rows.map(r => { const row = fRow({ id: 'lab:' + r.id, title: r.title, sub: r.sub, words: d.title + ' ' + (r.words || '') + (r.n ? ' cases ' + r.unit : ''), go: r.go, cls: 'page' });
      if (r.n) { row.setAttribute('data-lab-cases', String(r.n)); row.classList.add('has-cases'); row.insertBefore(h('span', { class: 'lr-cases', text: r.n + ' ' + r.unit }), row.lastChild); } return row; });
    const sec = libSection('lab:' + d.id, d.title, rows, cat && d.area !== 'calc' ? h('button', { type: 'button', class: 'lnk lib-more', 'data-labs-area': d.area, text: 'Read about it →', onclick: () => { learnTerm = ''; setMode('learn', { topic: cat.groups[0].ids.filter(id => cat.topics[id])[0], index: true }); } }) : null);
    sec.setAttribute('data-lab-domain', d.id); sec.setAttribute('data-lab-domain-cases', String(d.cases)); sec.insertBefore(h('p', { class: 'lab-line', text: d.line }), sec.children[1]); return sec; });
  const jump = (id) => () => { const el = document.querySelector('[data-lab-domain="' + id + '"]'); if (el) el.scrollIntoView({ block: 'start', behavior: 'smooth' }); };
  $('main').appendChild(h('div', { class: 'home lib labs', 'data-labs': String(n), 'data-lab-cases-all': String(cases) }, [
    h('section', { class: 'home-top lib-top' }, [h('p', { class: 'home-hello', text: 'Hands on' }), h('h2', { class: 'home-word lib-word' }, ['Lab', h('i', { 'aria-hidden': 'true' })]),
      h('p', { class: 'home-tag', text: cases + ' cases and ' + n + ' simulators and tools, in ' + D.length + ' domains. In each domain the cases come first.' })].concat(libFilterBox('[data-labs]', 'Find a lab: ventilator, ECMO, shock, echo', 'labs'), [
      h('div', { class: 'home-chips lab-domains', role: 'navigation', 'aria-label': 'Domains of the lab' }, D.map(d => h('button', { type: 'button', class: 'ch home-chip', 'data-lab-jump': d.id, onclick: jump(d.id) }, [d.title, d.cases ? h('span', { class: 'chip-n', text: String(d.cases) }) : null])))])),
    h('div', { class: 'lib-body' }, secs),
    h('p', { class: 'fine home-foot', text: 'Teaching models: the directions are right, the numbers are illustrative.' })]));
}
/* the calculators of other areas, listed beside the scores */
const CALC_ELSEWHERE = [['calc_acid', 'Acid-base analyser', 'A gas worked through to its likely causes'], ['drips_calc', 'Drip calculator', 'Dose to rate and back, for the unit’s infusions'], ['hemo_calc', 'Hemos calculator', 'Output, resistances, gradients, PAPi, power'],
  ['ecmo_check', 'ECMO bedside check', 'The circuit’s numbers read back, with what to look at'], ['rsi_preox', 'Safe apnoea time', 'How long the saturation holds after induction'], ['rsi_buddy', 'Intubation buddy', 'Drug doses and the plan for one patient'],
  ['echo_valves', 'Valve calculators', 'Areas, gradients and regurgitant volumes'], ['echo_diastology', 'Diastology', 'Filling pressure from the Doppler'], ['nodules', 'Nodule advisor', 'Risk and the interval to the next scan']];
const goSection = (topic, title) => () => { setMode('learn', { topic: topic });
  const hd = [...document.querySelectorAll('.learn-body .pg-h')].filter(x => x.getAttribute('data-pg-title') === title)[0]; if (!hd) return;
  const i = PG.heads.indexOf(hd); if (i >= 0) pgSet(i, true); pgReveal(hd); requestAnimationFrame(() => pgReveal(hd)); hd.classList.add('flash'); setTimeout(() => hd.classList.remove('flash'), 1400); };
/* v8.33: the calculators as a place to search, filter and star. Every calculator has what it is for (to diagnose, to rule
   out, a prognosis, a formula, a dose); the reader's starred ones and the ones opened last are listed first. Both lists are a
   per-reader convenience kept on the device. */
const CALC_STAR_KEY = 'pft.calcstar.v1', CALC_UI = { purpose: 'all', q: '', keep: false };   // what is typed and picked lasts for one visit to the list; a star redraws the list and keeps them
let CALC_STARS = null;
function calcStars() { if (!CALC_STARS) { const v = prefGet(CALC_STAR_KEY); CALC_STARS = Array.isArray(v) ? v.filter(x => typeof x === 'string') : []; } return CALC_STARS.slice(); }
function calcStarToggle(id) { const l = calcStars(), i = l.indexOf(id); if (i >= 0) l.splice(i, 1); else l.unshift(id); CALC_STARS = l.slice(0, 40); prefSet(CALC_STAR_KEY, CALC_STARS); return i < 0; }
/* every calculator of the guide: the tools that live in other areas, then the scores by organ system */
function calcItems() {
  const cat = LEARN_CATS.filter(c => c.id === 'calc')[0], al = (window.PFT_PROC || {}).alias || {}, known = (id) => topicKnown(al[id] ? al[id][0] : id), PP = partsData().CALC_PURPOSE, out = [];
  const push = (id, title, sub, words, go, group, short) => out.push({ id: id, title: title, short: short || title, sub: sub, words: words || '', go: go, group: group, purposes: PP[id] || [] });
  CALC_ELSEWHERE.filter(x => known(x[0])).forEach(x => push(x[0], x[1], x[2], '', goLearnTopic(x[0]), 'bedside'));
  /* v8.27: a tool that is a section of a longer page gets a row of its own, which opens the page at that section */
  if (known('calc_acid')) out.splice(1, 0, { id: 'acidtime', title: 'Acute or chronic?', short: 'Acute or chronic?', sub: 'One gas, arterial or venous: the pH and bicarbonate each would give', words: 'abg vbg venous blood gas hypercapnia respiratory acidosis alkalosis acute on chronic', go: goSection('calc_acid', 'Acute or chronic?'), group: 'bedside', purposes: PP.acidtime || [] });
  push('interpret', 'PFT interpreter', 'A study in, the reading out', 'spirometry lung function', () => setMode('case'), 'bedside');
  if (cat) cat.groups.filter(g => g.title !== 'Start' && g.title !== 'Acid-base').forEach(g => g.ids.filter(id => cat.topics[id]).forEach(id => { const t = cat.topics[id]; push(id, t.title, t.kicker || '', (t.short || '') + ' ' + g.title, goLearnTopic(id), g.title, t.short); }));
  return out;
}
function calcRow(x, key) {
  const row = fRow({ id: (key || 'calc') + ':' + x.id, title: x.title, sub: x.sub, words: x.words, go: x.go, cls: 'page' }), on = calcStars().indexOf(x.id) >= 0;
  const star = h('button', { type: 'button', class: 'calc-star', 'data-calc-star': x.id, 'aria-pressed': String(on), 'aria-label': (on ? 'Remove the star from ' : 'Star ') + x.title, title: on ? 'Starred: tap to remove' : 'Star this calculator', text: on ? '★' : '☆',
    onclick: () => { const now = calcStarToggle(x.id); toast(now ? 'Starred. It is listed first from now on.' : 'Star removed'); const y = window.scrollY; CALC_UI.keep = true; render(); window.scrollTo(0, y); } });
  return h('div', { class: 'calc-item', 'data-calc-item': x.id, 'data-calc-purpose': x.purposes.join(' ') }, [row, star]);
}
/* narrow the list by the words typed and by what the calculator is for; a section with nothing left is hidden */
function calcApply() {
  const root = document.querySelector('[data-calcs]'); if (!root) return; const words = CALC_UI.q.toLowerCase().split(/\s+/).filter(Boolean), pu = CALC_UI.purpose; let shown = 0;
  root.querySelectorAll('.lib-sec').forEach(sec => { let n = 0; if (sec.hasAttribute('data-calc-hint')) { sec.hidden = !!words.length || pu !== 'all'; return; }
    sec.querySelectorAll('.calc-item').forEach(it => { const r = it.querySelector('.lib-row'), okRow = words.every(w => r.getAttribute('data-f').indexOf(w) >= 0) && (pu === 'all' || (' ' + it.getAttribute('data-calc-purpose') + ' ').indexOf(' ' + pu + ' ') >= 0); r.hidden = !okRow; it.hidden = !okRow; if (okRow) n++; });
    sec.hidden = !n; if (!sec.hasAttribute('data-calc-mine')) shown += n; });
  const none = root.querySelector('[data-lib-none]'); if (none) none.hidden = shown > 0; root.setAttribute('data-lib-shown', String(shown));
  root.querySelectorAll('[data-calc-pick]').forEach(b => b.setAttribute('aria-pressed', String(b.getAttribute('data-calc-pick') === pu)));
}
function stepCalcs() {
  if (!CALC_UI.keep) { CALC_UI.q = ''; CALC_UI.purpose = 'all'; } CALC_UI.keep = false;
  const items = calcItems(), P = partsData(), stars = calcStars().map(id => items.filter(x => x.id === id)[0]).filter(Boolean);
  const recent = recentList().map(id => items.filter(x => x.id === id)[0]).filter(Boolean).slice(0, 5);
  const groups = []; items.forEach(x => { if (x.group !== 'bedside' && groups.indexOf(x.group) < 0) groups.push(x.group); });
  const n = items.filter(x => x.group !== 'bedside').length;
  const icon = sv('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false' }); icon.appendChild(sv('circle', { cx: 10.5, cy: 10.5, r: 6.5 })); icon.appendChild(sv('path', { d: 'M15.5 15.5 21 21' }));
  const search = h('div', { class: 'home-search lib-search' }, [icon, h('input', { type: 'search', 'data-lib-filter': 'calcs', value: CALC_UI.q, placeholder: 'Find a calculator: MELD, Wells, anion gap', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Find a calculator', oninput: (e) => { CALC_UI.q = e.target.value; calcApply(); } })]);
  const pick = (id, label) => h('button', { type: 'button', class: 'ch calc-pick', 'data-calc-pick': id, 'aria-pressed': String(CALC_UI.purpose === id), text: label, onclick: () => { CALC_UI.purpose = CALC_UI.purpose === id ? 'all' : id; calcApply(); } });
  const mine = (key, title, list, note) => { const sec = libSection('calc:' + key, title, list.map(x => calcRow(x, key)), note ? h('span', { class: 'fine', text: note }) : null); sec.setAttribute('data-calc-mine', key); return sec; };
  $('main').appendChild(h('div', { class: 'home lib calcs', 'data-calcs': String(n), 'data-calc-all': String(items.length) }, [
    h('section', { class: 'home-top lib-top' }, [h('p', { class: 'home-hello', text: 'The numbers' }), h('h2', { class: 'home-word lib-word' }, ['Calculators', h('i', { 'aria-hidden': 'true' })]),
      h('p', { class: 'home-tag', text: n + ' scores by organ system, and the calculators of the unit. Each shows its working and its sources.' }), search,
      h('div', { class: 'calc-picks', role: 'group', 'aria-label': 'What the calculator is for' }, [pick('all', 'All')].concat(P.PURPOSES.map(p => pick(p[0], p[1])))),
      h('p', { class: 'ix-none', 'data-lib-none': '1', hidden: true, text: 'Nothing matches. Try a shorter word, or another purpose.' })]),
    h('div', { class: 'lib-body' }, [
      stars.length ? mine('starred', 'Starred', stars, stars.length + (stars.length === 1 ? ' calculator' : ' calculators')) : h('section', { class: 'lib-sec lib-empty calc-hint', 'data-calc-hint': '1' }, [h('p', { class: 'fine', text: 'Tap the star on a calculator to keep it at the top of this list.' })]),
      recent.length ? mine('recent', 'Recently used', recent) : null,
      libSection('calc:bedside', 'At the bedside', items.filter(x => x.group === 'bedside').map(x => calcRow(x)))].concat(
      groups.map(g => libSection('calc:' + g, g, items.filter(x => x.group === g).map(x => calcRow(x)))))),
    h('p', { class: 'fine home-foot', text: 'A calculator supports a decision; it does not make one. Check the inputs and the units.' })]));
  calcApply();
}
/* which of the phone's tabs a place belongs to */
function tabNow() {
  if (mode === 'home' || mode === 'lib' || mode === 'rounds' || mode === 'ask' || mode === 'note') return 'home';
  if (mode === 'labs' || mode === 'calcs') return mode;
  if (mode === 'side') return sideId;
  if (mode === 'case' || mode === 'bank') return 'labs';
  if (mode === 'learn') { if (learnCatOf(learnTopic).id === 'calc') return 'calcs'; if (!learnIndex && labIds().indexOf(learnTopic) >= 0) return 'labs'; return sideNow() || 'home'; }
  return 'home';
}

