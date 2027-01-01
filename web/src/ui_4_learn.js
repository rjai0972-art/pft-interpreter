
/* ========================================================================== Learn
   A reading section: topics from window.PFT_EDU, each ending with the glossary entries that belong to it. */
const EDU = window.PFT_EDU || { topics: {}, groups: [] };
/* Learn is organised in areas (a dropdown above the topic list); each area has its groups of topics. */
const LEARN_CATS = [
  { id: 'pft', title: 'PFT interpretation', topics: EDU.topics, groups: EDU.groups },
  { id: 'airway', title: 'Anatomy, physiology & bronchoscopy', topics: Object.assign({}, AN.topics, window.PFT_PHYS.topics), groups: window.PFT_PHYS.groups },
  { id: 'vent', title: 'Mechanical ventilation', topics: window.PFT_VENT.topics, groups: window.PFT_VENT.groups },
  { id: 'ecmo', title: 'ECMO', topics: window.PFT_ECMO.topics, groups: window.PFT_ECMO.groups },
  { id: 'hemo', title: 'Haemodynamics & the right heart', topics: window.PFT_HEMO.topics, groups: window.PFT_HEMO.groups },
  { id: 'hl', title: 'Heart–lung interaction (Kenny)', topics: (window.PFT_HL || { topics: {} }).topics, groups: (window.PFT_HL || { groups: [] }).groups },
  { id: 'drips', title: 'ICU infusions: pressors, sedation, paralysis', topics: window.PFT_DRIPS.topics, groups: window.PFT_DRIPS.groups },
  { id: 'echo', title: 'Echo & POCUS', topics: window.PFT_ECHO.topics, groups: window.PFT_ECHO.groups },
  { id: 'monitor', title: 'Bedside monitoring', topics: window.PFT_MONITOR.topics, groups: window.PFT_MONITOR.groups },
  { id: 'ecg', title: 'Cardiac conduction & ECG', topics: Object.assign({}, ECG.topics, (window.PFT_COND || { topics: {} }).topics, (window.PFT_LEADS || { topics: {} }).topics), groups: ECG.groups.concat((window.PFT_COND || { groups: [] }).groups, (window.PFT_LEADS || { groups: [] }).groups) },
  { id: 'cancer', title: 'Lung nodules & cancer screening', topics: NOD.topics, groups: NOD.groups },
  { id: 'proc', title: 'Procedures', topics: window.PFT_PROC.learnTopics || window.PFT_PROC.topics, groups: window.PFT_PROC.learnGroups || window.PFT_PROC.groups, tree: !!window.PFT_PROC.tree },
  { id: 'calc', title: 'Scores & calculators', topics: window.PFT_CALC.topics, groups: window.PFT_CALC.groups },
  { id: 'intro', title: 'Start here', topics: (window.PFT_PARTS || { topics: {} }).topics, groups: (window.PFT_PARTS || { groups: [] }).groups }   // v8.33: the introduction to each side
];
function learnCatOf(topic) { return LEARN_CATS.filter(c => c.topics[topic])[0] || LEARN_CATS[0]; }

function eduFig(kind) {
  if (kind === 'zscale') return zKey();
  if (kind === 'loopLegend') return loopLegend();
  if (kind === 'loops') {
    return h('div', { class: 'lp-grid learn-loops' }, P.LOOPS.map(l => h('figure', { class: 'lp-tile static', 'data-loop': l[0] }, [loopSvg(l[0]), h('figcaption', {}, [h('span', { class: 'lp-name', text: l[1] }), h('span', { class: 'lp-cap', text: l[2] })])])));
  }
  return null;
}
/* a table on a wide screen; on a phone each row becomes a card, its cells labelled by their column heads, so nothing runs off the edge */
function eduTable(t) {
  const n = t.head.length;
  return h('div', { class: 'tbl-wrap stk-wrap' }, [h('table', { class: 'edu-tbl stk' + (n <= 2 ? ' c2' : ''), 'data-cols': String(n) }, [
    h('thead', {}, [h('tr', {}, t.head.map(x => h('th', { text: x })))]),
    h('tbody', {}, t.rows.map(r => h('tr', {}, r.map((c, i) => h(i === 0 ? 'th' : 'td', { scope: i === 0 ? 'row' : null, 'data-label': i === 0 ? null : (t.head[i] || null), text: c })))))])]);
}
/* a formula written once as text and set as mathematics: x_2 or x_{post} is a subscript, {a}/{b} a fraction, "words" stay upright;
   a single letter is a variable (italic), a longer name (Hb, CO, SaO2) is upright, the rest are numbers and signs. It wraps before = ≈ + − only. */
function eqNodes(src, top) {
  const out = []; let i = 0, depth = 0, term = null;
  const push = (el) => { if (term) term.appendChild(el); else out.push(el); };
  const brace = () => { let d = 0, j = i; for (; j < src.length; j++) { if (src[j] === '{') d++; else if (src[j] === '}') { d--; if (d === 0) break; } } const inner = src.slice(i + 1, j); i = j + 1; return inner; };
  const sub = (el) => { if (src[i] !== '_') return el; i++; let t; if (src[i] === '{') t = brace(); else { const m = /^[A-Za-z0-9]+/.exec(src.slice(i)); t = m ? m[0] : ''; i += t.length; }
    return h('span', { class: 'eq-ws' }, [el, h('sub', { text: t })]); };
  if (top) { term = h('span', { class: 'eq-term' }); out.push(term); }
  while (i < src.length) {
    const c = src[i];
    if (c === ' ') { i++; continue; }
    if (c === '{') { const a = brace(); let el;
      if (src[i] === '/' && src[i + 1] === '{') { i++; const b = brace(); el = h('span', { class: 'eq-frac' }, [h('span', { class: 'eq-num' }, eqNodes(a)), h('span', { class: 'eq-den' }, eqNodes(b))]); }
      else el = h('span', { class: 'eq-grp' }, eqNodes(a));
      push(sub(el)); continue; }
    if (c === '"') { const j = src.indexOf('"', i + 1); const t = src.slice(i + 1, j); i = j + 1; push(sub(h('span', { class: 'eq-t', text: t }))); continue; }
    let m = /^[A-Za-zΔ][A-Za-z\u0307]*/.exec(src.slice(i));
    if (m) { i += m[0].length; push(sub(h('span', { class: m[0].replace(/\u0307/g, '').length === 1 && m[0] !== 'Δ' ? 'eq-v' : 'eq-w', text: m[0] }))); continue; }
    m = /^[0-9][0-9.,]*/.exec(src.slice(i));
    if (m) { i += m[0].length; push(h('span', { class: 'eq-n', text: m[0] })); continue; }
    if (c === '(' || c === '[') depth++; if (c === ')' || c === ']') depth--;
    const rel = '=≈+−'.indexOf(c) >= 0;
    if (top && rel && depth === 0 && term.childNodes.length) { term = h('span', { class: 'eq-term' }); out.push(term); }
    push(h('span', { class: 'eq-o' + (rel || c === '×' || c === '÷' ? ' bin' : ''), text: c })); i++;
  }
  return out;
}
const eqPlain = (src) => src.replace(/[{}"]/g, '').replace(/_/g, '');
function eqCard(e) {
  return h('figure', { class: 'eq-card', 'data-eq': e.id }, [
    h('figcaption', { class: 'eq-name' }, [h('span', { text: e.name }), e.unit ? h('span', { class: 'eq-unit', text: e.unit }) : null]),
    h('div', { class: 'eq-scroll' }, [h('div', { class: 'eq-line', role: 'math', 'aria-label': eqPlain(e.f) }, eqNodes(e.f, true))]),
    e.where && e.where.length ? h('dl', { class: 'eq-where' }, e.where.map(w => h('div', {}, [h('dt', {}, eqNodes(w[0])), h('dd', { text: w[1] })]))) : null,
    e.read ? h('p', { class: 'eq-read', text: e.read }) : null]);
}
function eduEqs(list) { const by = {}; ((window.PFT_ECMO || {}).EQS || []).forEach(e => { by[e.id] = e; });
  return h('div', { class: 'eq-list', 'data-eqs': String(list.length) }, list.map(x => (typeof x === 'string' ? by[x] : x)).filter(Boolean).map(eqCard)); }
function eduTerms(topicId) {
  const keys = Object.keys(GL.terms).filter(k => GL.terms[k].t === topicId && k.indexOf('code.') !== 0 && k.indexOf('test.') !== 0 && k.indexOf('t.') !== 0);
  const codes = Object.keys(GL.terms).filter(k => GL.terms[k].t === topicId && k.indexOf('code.') === 0);
  const out = [];
  if (keys.length) {
    out.push(h('h3', { text: 'Terms and measures in this topic' }));
    out.push(h('div', { class: 'terms' }, keys.map(k => {
      const t = GL.terms[k];
      return h('details', { class: 'term', id: 'term-' + k }, [
        h('summary', {}, [h('b', { text: t.n }), t.f && t.f !== t.n ? h('span', { class: 'tf', text: t.f }) : null]),
        h('div', { class: 'tb' }, [t.w ? h('p', { text: t.w }) : null,
          t.r ? h('p', {}, [h('span', { class: 'lbl', text: 'How to read it. ' }), t.r]) : null,
          t.l ? h('p', {}, [h('span', { class: 'lbl', text: 'Watch for. ' }), t.l]) : null])]);
    })));
  }
  if (codes.length) {
    out.push(h('h3', { text: 'Annals ATS 2025 codes used here' }));
    out.push(h('div', { class: 'tbl-wrap' }, [h('table', { class: 'edu-tbl codes-tbl' }, [
      h('thead', {}, [h('tr', {}, ['Code', 'Meaning', 'Detail'].map(x => h('th', { text: x })))]),
      h('tbody', {}, codes.map(k => { const t = GL.terms[k]; return h('tr', {}, [h('th', { scope: 'row' }, [h('span', { class: 'code', text: t.n })]), h('td', { text: t.f }), h('td', { text: t.w || '' })]); }))])]));
  }
  return out;
}
/* The phrase catalog, browsable by section, with the primary sources it anchors to. Source keys live here, never in the report. */
const MODE_LABEL = { automatic: 'automatic', documented_observation: 'documented observation', review: 'clinician review' };
function catalogBrowser() {
  const C = P.CATALOG, out = [];
  out.push(h('p', { class: 'fine', text: 'Catalog ' + C.version + ' (reviewed ' + C.reviewed + '): ' + C.phrases.length + ' findings in ' + Object.keys(C.sections).length + ' sections. "Automatic" wording is offered when the computed measurement states support it; "documented observation" needs the lab or tracing to show it; "clinician review" wording appears only when tapped on the Report step.' }));
  Object.keys(C.sections).forEach(k => {
    const sec = C.sections[k], ph = C.phrases.filter(p => p.sec === k);
    if (!ph.length) return;
    out.push(h('details', { class: 'plain cat-sec', 'data-sec': k }, [
      h('summary', {}, [h('b', { text: sec.title }), h('span', { class: 'tf', text: ph.length + ' findings' })]),
      h('p', { class: 'fine', text: sec.note }),
      h('div', { class: 'terms' }, ph.map(p => h('details', { class: 'term cat-ph', id: 'ph-' + p.id.replace(/\./g, '-') }, [
        h('summary', {}, [h('b', { text: p.label }), h('span', { class: 'tf mode-' + p.mode, text: MODE_LABEL[p.mode] || p.mode })]),
        h('div', { class: 'tb' }, [
          h('p', {}, [h('span', { class: 'lbl', text: 'Concise. ' }), p.t.concise]),
          h('p', {}, [h('span', { class: 'lbl', text: 'Standard. ' }), p.t.standard]),
          h('p', {}, [h('span', { class: 'lbl', text: 'Detailed. ' }), p.t.expanded]),
          p.t.numeric ? h('p', {}, [h('span', { class: 'lbl', text: 'With numbers. ' }), p.t.numeric]) : null,
          p.notes && p.notes.length ? h('p', { class: 'fine' }, [h('span', { class: 'lbl', text: 'Rule. ' }), p.notes.join(' ')]) : null,
          h('p', { class: 'fine', text: 'Condition: ' + p.fact + ' = ' + String(p.value) + (p.group ? ' · exclusive group ' + p.group : '') + ' · sources ' + p.src.join(', ') })
        ])])))
    ]));
  });
  out.push(h('h3', { text: 'Primary sources' }));
  out.push(h('ul', { class: 'srcs' }, C.sources.map(x => h('li', {}, [h('b', { text: x.id + ' ' }), x.title + ' (' + x.year + '). ' + x.role + ' ', h('a', { href: x.url, target: '_blank', rel: 'noopener', text: x.url })]))));
  return out;
}
/* v8.7: in a topic built around a lab, the paragraph that introduces it is held to two lines until asked for, so the lab starts at the top */
const LEAD_OPEN = {};
function eduLead(id, text) {
  if (text.length < 240) return h('p', { class: 'edu-lead', text: text });
  const p = h('p', { class: 'edu-lead clamp' + (LEAD_OPEN[id] ? ' open' : ''), id: 'lead-' + id, text: text });
  const btn = h('button', { type: 'button', class: 'lnk lead-more', 'data-lead-more': '1', 'aria-expanded': String(!!LEAD_OPEN[id]), 'aria-controls': 'lead-' + id, text: LEAD_OPEN[id] ? 'Less' : 'More about this', onclick: () => { LEAD_OPEN[id] = !LEAD_OPEN[id]; p.classList.toggle('open', LEAD_OPEN[id]); btn.textContent = LEAD_OPEN[id] ? 'Less' : 'More about this'; btn.setAttribute('aria-expanded', String(LEAD_OPEN[id])); } });
  return h('div', { class: 'lead-wrap' }, [p, btn]);
}
/* v8.10: a fold keeps detail on the page without putting it in the way; it remembers whether it was opened */
const FOLD_OPEN = {};
function eduFold(key, title, kids, defOpen) {
  const d = h('details', { class: 'edu-fold', 'data-fold': key, ontoggle: (e) => { FOLD_OPEN[key] = e.target.open; } }, [h('summary', {}, [h('span', { text: title })]), h('div', { class: 'edu-fold-body' }, kids)]);
  if (FOLD_OPEN[key] === undefined ? defOpen : FOLD_OPEN[key]) d.setAttribute('open', '');
  return d;
}
/* v8.16: a section is a numbered step of a long page that opens in place. Its id is a term target, so a link can open it. */
function eduSec(id, b, n) {
  const key = 'sec:' + b.sec;
  const d = h('details', { class: 'edu-sec', id: 'term-sec-' + b.sec, 'data-sec': b.sec, ontoggle: (e) => { FOLD_OPEN[key] = e.target.open; if (e.target.open) window.dispatchEvent(new Event('resize')); } }, [
    h('summary', {}, [h('span', { class: 'sec-n', text: String(n) }), h('span', { class: 'sec-t' }, [h('b', { text: b.title }), b.sub ? h('span', { text: b.sub }) : null])]),
    h('div', { class: 'edu-sec-body' }, eduBlocks(id + '-' + b.sec, { blocks: b.blocks || [] }, { noLead: true }))]);
  if (FOLD_OPEN[key]) d.setAttribute('open', '');
  return d;
}
function eduSecCtl(n) {
  const all = (e, open) => { const art = e.currentTarget.closest('.learn-body'); if (art) art.querySelectorAll('details.edu-sec').forEach(d => { d.open = open; FOLD_OPEN['sec:' + d.getAttribute('data-sec')] = open; }); };
  return h('div', { class: 'sec-ctl', 'data-sec-ctl': String(n) }, [h('span', { class: 'fine', text: n + ' steps. Each opens in place; a search of the page looks inside them.' }),
    h('button', { type: 'button', class: 'btn sm quiet', 'data-sec-all': 'open', text: 'Open all', onclick: (e) => all(e, true) }), h('button', { type: 'button', class: 'btn sm quiet', 'data-sec-all': 'close', text: 'Close all', onclick: (e) => all(e, false) })]);
}
function eduBlocks(id, topic, opt) {
  const out = []; let secN = 0;
  const firstW = topic.blocks.findIndex(b => b.widget);
  topic.blocks.forEach((b, bi) => {
    if (b.p && firstW > 0 && bi < firstW && !b.h && !(opt && opt.noLead)) { out.push(eduLead(id + '-' + bi, b.p)); return; }
    if (b.sec) { out.push(eduSec(id, b, ++secN)); return; }
    if (b.secctl) { out.push(eduSecCtl(topic.blocks.filter(x => x.sec).length)); return; }
    if (b.terms) { eduTerms(id).forEach(x => out.push(x)); return; }
    if (b.catalog) { catalogBrowser().forEach(x => out.push(x)); return; }
    if (b.examples) { out.push(h('div', { class: 'ex-list' }, X.EXAMPLES.map(e => h('button', { type: 'button', class: 'ex', 'data-example': e.name,
      onclick: () => { const st = X.buildExample(P, e); if (!st.ctx.date) st.ctx.date = todayISO(); loadState(st, 'report', 'Loaded example: ' + e.name); } },
      [h('b', { text: e.name }), h('span', { text: e.desc })])))); return; }
    if (b.fold) { out.push(eduFold(id + '-' + bi, b.fold, eduBlocks(id + '-' + bi, { blocks: b.blocks || [] }))); return; }
    if (b.src) { out.push(h('h3', { class: 'srcs-h', 'data-pg-closed': '1', text: 'Sources' })); out.push(h('ul', { class: 'srcs' }, b.src.map(x => h('li', { text: x })))); return; }
    if (b.h) out.push(h('h3', { text: b.h }));
    if (b.p) out.push(h('p', { text: b.p }));
    if (b.ol) out.push(h('ol', { class: 'edu-ol' }, b.ol.map(x => h('li', { text: x }))));
    if (b.ul) out.push(h('ul', { class: 'edu-ul' }, b.ul.map(x => h('li', { text: x }))));
    if (b.table) { out.push(eduTable(b.table)); }
    if (b.eqs) out.push(eduEqs(b.eqs));
    if (b.note) out.push(h('p', { class: 'fine', text: b.note }));
    if (b.fig) { const f = eduFig(b.fig); if (f) out.push(f); }
    if (b.widget) { const w = anatWidget(b.widget) || ecgWidget(b.widget) || nodWidget(b.widget) || ctWidget(b.widget) || physWidget(b.widget) || ventWidget(b.widget) || ecmoWidget(b.widget) || ecmoWidget2(b.widget) || ecmoWidget3(b.widget) || hemoWidget(b.widget) || dripWidget(b.widget, b) || echoWidget(b.widget) || monWidget(b.widget) || condWidget(b.widget) || leadsWidget(b.widget) || nodRealWidget(b.widget) || hkWidget(b.widget) || lnWidget(b.widget) || procWidget(b.widget) || ctubeWidget(b.widget) || aclsWidget(b.widget) || rsiWidget(b.widget) || calcWidget(b.widget) || buddyWidget(b.widget) || sedWidget(b.widget); if (w) out.push(w); }
    if (b.go) out.push(h('div', { class: 'edu-go' }, b.go.map(l => h('span', { class: 'edu-go-i' }, [h('button', { type: 'button', class: 'btn sm', 'data-go-topic': l[0], text: l[1] + ' →', onclick: () => setMode('learn', { topic: l[0] }) }), l[2] ? h('span', { class: 'fine', text: l[2] }) : null]))));
    if (b.links) out.push(h('ul', { class: 'edu-links' }, b.links.map(l => h('li', {}, [h('a', { href: l[1], target: '_blank', rel: 'noopener noreferrer', text: l[0] }), l[2] ? h('span', { class: 'fine', text: ' — ' + l[2] }) : null]))));
  });
  return out;
}
function stepLearn() {
  const cat = learnCatOf(learnTopic), topics = cat.topics;
  if (!topics[learnTopic]) learnTopic = cat.groups[0].ids[0];
  const t = topics[learnTopic];
  const catSel = h('select', { class: 'learn-cat', id: 'learn-cat', 'aria-label': 'Learning area', onchange: (e) => {
    const c = LEARN_CATS.filter(x => x.id === e.target.value)[0]; learnTerm = ''; setMode('learn', { topic: c.groups[0].ids[0], index: learnIndex }); } },
    [['pulm', 'Pulmonary'], ['cc', 'Critical care'], ['', 'Both sides']].map(sg => { const cs = catsOfSide(sg[0]);
      return cs.length ? h('optgroup', { label: sg[1], 'data-side': sg[0] || 'both' }, cs.map(c => h('option', { value: c.id, selected: c.id === cat.id, text: c.title }))) : null; }));
  /* v8.20: with one area (an edition) there is nothing to pick: its name stands where the picker was */
  const catCtl = LEARN_CATS.length > 1 ? catSel : h('b', { class: 'learn-cat-name', id: 'learn-cat', 'data-learn-cat': cat.id, text: cat.title });
  /* v8.18: where the page sits on its side, and the stops before and after it */
  const side = sideOfTopic(learnTopic), flow = sideFlow(), goSide = (sid) => () => setMode('side', { side: sid });
  const flowBar = flow ? h('nav', { class: 'flow', 'data-flow': flow.side.id, 'aria-label': 'The ' + flow.side.title.toLowerCase() + ' side, in order' }, [
    flow.prev ? h('button', { type: 'button', class: 'flow-go prev', 'data-flow-go': 'prev', onclick: flow.prev.go }, [h('span', { 'aria-hidden': 'true', text: '‹' }), h('span', {}, [h('i', { text: 'Before' }), h('b', { text: flow.prev.title })])]) : h('button', { type: 'button', class: 'flow-go prev', 'data-flow-go': 'side', onclick: goSide(flow.side.id) }, [h('span', { 'aria-hidden': 'true', text: '‹' }), h('span', {}, [h('i', { text: ED ? 'Back to' : 'Start of' }), h('b', { text: flow.side.word })])]),
    h('button', { type: 'button', class: 'flow-at', 'data-flow-at': flow.at.step.key, title: 'Open ' + flow.side.word, onclick: goSide(flow.side.id) }, [h('i', { text: (ED ? 'Part ' : flow.side.title + ' · step ') + flow.at.stepN + ' of ' + flow.side.steps.length }), h('b', { text: flow.at.step.title })]),
    flow.next ? h('button', { type: 'button', class: 'flow-go next', 'data-flow-go': 'next', onclick: flow.next.go }, [h('span', {}, [h('i', { text: flow.next.stepN === flow.at.stepN ? 'Next' : 'Next: ' + flow.next.step.title }), h('b', { text: flow.next.title })]), h('span', { 'aria-hidden': 'true', text: '›' })]) : (ED ? h('button', { type: 'button', class: 'flow-go next', 'data-flow-go': 'home', onclick: () => setMode('home') }, [h('span', {}, [h('i', { text: 'The last part' }), h('b', { text: 'Back to the contents' })]), h('span', { 'aria-hidden': 'true', text: '›' })])
      : h('button', { type: 'button', class: 'flow-go next', 'data-flow-go': 'other', onclick: goSide(flow.side.id === 'pulm' ? 'cc' : 'pulm') }, [h('span', {}, [h('i', { text: 'End of this side' }), h('b', { text: SIDES[flow.side.id === 'pulm' ? 'cc' : 'pulm'].title })]), h('span', { 'aria-hidden': 'true', text: '›' })]))]) : null;
  /* v8.16: an area marked as a tree draws each group as a row that opens to its pages; the group's own page is its hub */
  const curG = cat.groups.filter(g => g.ids.indexOf(learnTopic) >= 0)[0], goTopic = (id) => () => { learnTerm = ''; setMode('learn', { topic: id }); };
  const lnBtn = (id) => h('li', {}, [h('button', { type: 'button', class: 'ln-btn', 'data-topic': id, 'aria-current': id === learnTopic ? 'true' : null, text: topics[id].title, onclick: goTopic(id) })]);
  const nav = h('nav', { class: 'learn-nav' + (cat.tree ? ' tree' : ''), id: 'learn-nav', 'aria-label': 'Learn topics' }, cat.groups.map(g => {
    const ids = g.ids.filter(id => topics[id]);
    if (!cat.tree || !g.hub) return h('div', { class: 'ln-group' }, [cat.tree ? null : h('h3', { text: g.title }), h('ul', {}, ids.map(lnBtn))]);
    const open = !learnIndex && g === curG, kids = ids.filter(id => id !== g.hub);
    return h('div', { class: 'ln-group tree' + (open ? ' open' : ''), 'data-ln-group': g.key }, [
      h('button', { type: 'button', class: 'ln-btn ln-head', 'data-topic': g.hub, 'aria-current': g.hub === learnTopic ? 'true' : null, 'aria-expanded': String(open), onclick: goTopic(g.hub) }, [
        h('span', { class: 'ln-ht' }, [h('span', { text: g.title }), h('span', { class: 'ln-sub', text: kids.map(id => topics[id].short || topics[id].title).join(' · ') })]), h('span', { class: 'ln-n', text: String(kids.length) })]),
      h('ul', { hidden: open ? null : '' }, kids.map(lnBtn))]);
  }));
  const toggle = h('button', { type: 'button', class: 'btn sm learn-toggle', 'aria-expanded': 'false', 'aria-controls': 'learn-nav', text: 'Topics ▾', onclick: () => { const o = nav.classList.toggle('open'); toggle.setAttribute('aria-expanded', String(o)); } });
  if (learnIndex) {       /* the area as a list: every topic a row, grouped as in the rail */
    const n = cat.groups.reduce((x, g) => x + g.ids.filter(id => topics[id]).length, 0); nav.classList.add('open');
    $('main').appendChild(h('div', { class: 'learn learn-index', 'data-learn-index': cat.id }, [
      h('div', { class: 'ix-head' }, [h('button', { type: 'button', class: 'ix-back', 'data-ix-up': side || 'home', 'aria-label': side && !ED ? SIDES[side].title + ': all steps' : 'Home', title: side && !ED ? SIDES[side].title + ': all steps' : 'Home', text: '‹', onclick: side ? goSide(side) : () => setMode('home') }), catCtl]),
      h('div', { class: 'ix-top' }, [h('p', { class: 'kicker', 'data-ix-kicker': side || 'both', text: ED ? ED.name : flow ? flow.side.title + ' · ' + flow.at.step.title : side ? SIDES[side].title : 'Both sides' }), h('h2', { class: 'ix-title', text: cat.title }), h('p', { class: 'ix-count', 'data-ix-count': String(n), text: cat.tree ? cat.groups.filter(g => g.hub).length + ' groups · ' + cat.groups.reduce((x, g) => x + (g.hub ? g.ids.filter(id => topics[id] && id !== g.hub).length : 0), 0) + ' pages' : n + (n === 1 ? ' topic' : ' topics') })]), nav, flowBar]));
    return;
  }
  const hubBack = cat.tree && curG && curG.hub && curG.hub !== learnTopic ? curG.hub : null, toIndex = () => setMode('learn', { topic: learnTopic, index: true });   // in a tree, back goes up one level
  const back = h('button', { type: 'button', class: 'ix-back', 'data-learn-back': cat.id, 'data-back-to': hubBack || 'index', 'aria-label': hubBack ? 'Back to ' + curG.title : 'All topics in ' + cat.title, title: hubBack ? 'Back to ' + curG.title : 'All topics in ' + cat.title, text: '‹', onclick: hubBack ? goTopic(hubBack) : toIndex });
  const sep = () => h('span', { 'aria-hidden': 'true', text: '›' });
  const crumbs = h('nav', { class: 'crumbs', 'aria-label': 'Where this page sits' }, (side ? [h('button', { type: 'button', class: 'lnk', 'data-crumb-side': side, text: ED ? 'Home' : SIDES[side].title, onclick: goSide(side) }), sep()] : []).concat(
    [h('button', { type: 'button', class: 'lnk', 'data-crumb': 'area', text: cat.title, onclick: toIndex })], hubBack ? [sep(), h('button', { type: 'button', class: 'lnk', 'data-crumb': 'group', text: curG.title, onclick: goTopic(hubBack) })] : []));
  const lead = GL.terms['test.' + learnTopic];
  const idx = cat.groups.reduce((a, g) => a.concat(g.ids), []).filter(id => topics[id]), pos = idx.indexOf(learnTopic);
  const prev = pos > 0 ? idx[pos - 1] : null, next = pos < idx.length - 1 ? idx[pos + 1] : null;
  const article = h('article', { class: 'card learn-body', 'data-topic': learnTopic, 'data-cat': cat.id }, [
    h('div', { class: 'step-head' }, [crumbs, h('p', { class: 'kicker', text: t.kicker || '' }), h('h2', { text: t.title }), lead && lead.w ? h('p', { class: 'intro', text: lead.w }) : null]),
    eduBlocks(learnTopic, t),
    S.tests[learnTopic] ? h('div', { class: 'learn-go' }, [h('button', { type: 'button', class: 'btn sm', text: 'Go to this test in the current case →', onclick: () => goto(learnTopic) })]) : null,
    h('div', { class: 'nav' }, [
      prev ? h('button', { type: 'button', class: 'btn', text: '← ' + topics[prev].title, onclick: () => setMode('learn', { topic: prev }) }) : h('span'),
      next ? h('button', { type: 'button', class: 'btn primary', text: topics[next].title + ' →', onclick: () => setMode('learn', { topic: next }) }) : null]),
    flowBar
  ]);
  annotateTerms(article, cat.id); compactCaptions(article);
  readerSetup(article, learnTopic);   // v8.22: headings fold, and the page gets its tools
  $('main').appendChild(h('div', { class: 'learn' }, [h('div', { class: 'learn-side' }, [h('div', { class: 'learn-cat-row' }, [back, catCtl, toggle]), readerRail(), nav]), article, readerFab()]));
}
