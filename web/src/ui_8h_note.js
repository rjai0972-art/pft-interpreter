/* ========================================================================== the note writer (v8.41)
   A page to gather a chart review on: the story, the review of systems, the history, the vital signs and examination, the
   laboratory values, the imaging, the assessment and the plan. Beside it the same thing as one plain-text note, with a
   button that copies it. The note itself (its parts and its text) is src/note.js.

   The promise this page makes, and how it is kept:
     - What is typed lives in NOTE below, in this page's memory, and nowhere else. This file never writes to the device's
       storage, never makes a request and never hands the text to another part of the guide (Ask included). tests/note.test.js
       reads this file and fails if a word for any of those appears in it.
     - Reloading or closing the page clears the note; so does Clear. Going to another page of the guide and coming back does
       not, so a calculator can be used half way through.
     - The boxes are marked so that the browser does not offer to remember what was typed, and so that a browser's online
       spelling service or a writing assistant is not sent it.
     - There is no box for a name, a date of birth or a record number.
   An edition has no note writer. The desktop app has it: nothing here needs the internet. */
const NT = window.PFT_NOTE;
const NOTE = { n: NT.blank('hp'), open: {} };
const noteAvail = () => !ED;
/* marks for every box: nothing remembers or reads what is typed but this page */
const NT_QUIET = { autocomplete: 'off', spellcheck: 'false', 'data-gramm': 'false', 'data-gramm_editor': 'false', 'data-enable-grammarly': 'false', 'data-lt-active': 'false', 'data-ms-editor': 'false', 'data-lpignore': 'true', 'data-1p-ignore': 'true' };
/* leaving with a note half written: the browser asks first. Not in the desktop app, where the same answer would keep its window from closing. */
if (window.location.protocol !== 'pft:') window.addEventListener('beforeunload', (ev) => { if (!NT.isEmpty(NOTE.n)) { ev.preventDefault(); ev.returnValue = ''; } });

function noteIcon() {
  const svg = sv('svg', { viewBox: '0 0 64 48', class: 'ht-icon', 'aria-hidden': 'true' });
  svg.appendChild(sv('path', { d: 'M18 5 H38 L47 14 V41 a2 2 0 0 1-2 2 H18 a2 2 0 0 1-2-2 V7 a2 2 0 0 1 2-2 Z', class: 'hi-fill' }));
  svg.appendChild(sv('path', { d: 'M38 5 V14 H47 M22 22 H41 M22 28 H41 M22 34 H34', class: 'hi-line' })); return svg;
}
/* a box grows with what is in it; one inside a folded section has no height to read yet and keeps its rows */
function ntGrow(ta) { ta.style.height = 'auto'; const sh = ta.scrollHeight; if (sh > 0) ta.style.height = Math.min(sh + 2, 640) + 'px'; else ta.style.removeProperty('height'); }
function ntArea(o) {
  return h('textarea', Object.assign({ class: 'nt-ta', rows: String(o.rows || 2), placeholder: o.ph || null, 'aria-label': o.aria || null, id: o.id || null, 'data-nt': o.key, value: o.get() || '',
    oninput: (ev) => { o.set(ev.target.value); ntGrow(ev.target); if (o.after) o.after(ev.target); noteRefresh(); } }, NT_QUIET));
}
function ntInput(o) {
  return h('input', Object.assign({ type: 'text', class: 'nt-in', inputmode: o.mode || null, placeholder: o.ph || null, 'aria-label': o.aria || null, id: o.id || null, 'data-nt': o.key, value: o.get() || '',
    oninput: (ev) => { o.set(ev.target.value); noteRefresh(); } }, NT_QUIET));
}
const ntField = (label, control, cls) => h('label', { class: 'nt-f' + (cls ? ' ' + cls : '') }, [h('span', { class: 'nt-l', text: label }), control]);
/* a store of named values (the history, the vital signs, the laboratory values and so on) as a box's get and set */
const ntOf = (store, k) => ({ get: () => NOTE.n[store][k], set: (v) => { NOTE.n[store][k] = v; } });
/* a button that asks once before it acts */
function ntTwoStep(btn, ask, need, act) {
  let timer = 0; const rest = btn.textContent, disarm = () => { btn.removeAttribute('data-armed'); btn.textContent = rest; };
  btn.addEventListener('click', () => { clearTimeout(timer); if (btn.hasAttribute('data-armed') || !need()) { disarm(); act(); return; } btn.setAttribute('data-armed', '1'); btn.textContent = ask; timer = setTimeout(disarm, 4000); });
  return btn;
}

/* ---------------------------------------------------------------- the parts of the form */
function ntSection(id, title, hint, body) {
  const open = NOTE.open[id] !== false;
  return h('details', { class: 'nt-sec', id: 'nt-sec-' + id, 'data-nt-sec': id, open: open ? true : null, ontoggle: (ev) => { NOTE.open[id] = ev.target.open; if (ev.target.open) ev.target.querySelectorAll('textarea.nt-ta').forEach(ntGrow); } }, [
    h('summary', { class: 'nt-sum' }, [h('span', { class: 'nt-dot', 'data-nt-dot': id, 'aria-hidden': 'true' }), h('span', { class: 'nt-title', text: title }), hint ? h('span', { class: 'nt-hint', text: hint }) : null]),
    h('div', { class: 'nt-body' }, body)]);
}
function ntStory(T) {
  return ntSection('story', T.hasHistory ? 'Story' : 'Interval events', T.hasHistory ? 'Why they are here, in your words' : 'What changed, and what the patient reports', [
    T.hasHistory ? ntField('Chief complaint or reason for consult', ntInput({ key: 'reason', get: () => NOTE.n.reason, set: (v) => { NOTE.n.reason = v; } })) : null,
    ntField(T.storyAsk, ntArea({ key: 'story', rows: 6, get: () => NOTE.n.story, set: (v) => { NOTE.n.story = v; } }))]);
}
const NT_ROS_SAY = { '': 'not asked', pos: 'reports', neg: 'denies' }, NT_ROS_SIGN = { '': '', pos: '+', neg: '−' }, NT_ROS_NEXT = { '': 'pos', pos: 'neg', neg: '' };
function ntRosPaint(b, item, s) { b.setAttribute('data-s', s); b.setAttribute('aria-label', item + ': ' + NT_ROS_SAY[s]); b.firstChild.textContent = NT_ROS_SIGN[s]; }
function ntRos() {
  const rows = NT.ROS.map(sys => {
    const chips = sys.items.map(item => { const k = NT.rosKey(sys.id, item), b = h('button', { type: 'button', class: 'nt-chip', 'data-nt-ros': k }, [h('span', { class: 'nt-sign', 'aria-hidden': 'true' }), item]);
      ntRosPaint(b, item, NOTE.n.ros[k] || ''); b.addEventListener('click', () => { const s = NT_ROS_NEXT[NOTE.n.ros[k] || '']; if (s) NOTE.n.ros[k] = s; else delete NOTE.n.ros[k]; ntRosPaint(b, item, s); left(); noteRefresh(); }); return b; });
    /* "denies the rest" is offered while a symptom of the system is still unanswered */
    const rest = h('button', { type: 'button', class: 'lnk nt-rest', 'data-nt-rest': sys.id, text: 'denies the rest', 'aria-label': sys.name + ': mark every symptom not yet answered as denied',
      onclick: () => { sys.items.forEach((item, i) => { const k = NT.rosKey(sys.id, item); if (!NOTE.n.ros[k]) { NOTE.n.ros[k] = 'neg'; ntRosPaint(chips[i], item, 'neg'); } }); left(); noteRefresh(); } });
    function left() { rest.disabled = sys.items.every(item => !!NOTE.n.ros[NT.rosKey(sys.id, item)]); }
    left();
    return h('div', { class: 'nt-ros', role: 'group', 'aria-label': sys.name }, [h('span', { class: 'nt-l', text: sys.name }), h('div', { class: 'nt-chips' }, chips), rest]);
  });
  return ntSection('ros', 'Review of systems', 'Tap once for reports, twice for denies, a third time to clear', [
    ntField('Could not be obtained because', ntInput({ key: 'rosNone', ph: 'for example: intubated and sedated', get: () => NOTE.n.rosNone, set: (v) => { NOTE.n.rosNone = v; } })),
    h('div', { class: 'nt-ros-list' }, rows),
    h('label', { class: 'nt-check' }, [h('input', { type: 'checkbox', autocomplete: 'off', 'data-nt': 'rosRest', checked: NOTE.n.rosRest, onchange: (ev) => { NOTE.n.rosRest = ev.target.checked; noteRefresh(); } }), h('span', { text: 'All other systems reviewed and negative' })])]);
}
function ntHistory() {
  return ntSection('history', 'History', 'Past history, medications, allergies, social and family', NT.HISTORY.map(x => ntField(x[1], ntArea(Object.assign({ key: 'history.' + x[0], rows: 2 }, ntOf('history', x[0]))))));
}
const NT_VITAL = { t: { ph: '37.0', mode: 'decimal' }, hr: { ph: '80', mode: 'numeric' }, bp: { ph: '120/70' }, rr: { ph: '16', mode: 'numeric' }, spo2: { ph: '96', mode: 'numeric' },
  o2: { ph: 'room air, 2 L nasal cannula, or the ventilator settings', wide: true }, wt: { ph: '70 kg' }, io: { ph: 'for example: in 2.1 L, out 1.4 L, net +0.7 L', wide: true } };
function ntExamRow(s) {
  const st = ntOf('exam', s.id), same = () => (st.get() || '').trim() === s.normal, any = () => (st.get() || '').trim() !== '';
  const btn = s.normal ? h('button', { type: 'button', class: 'btn sm quiet nt-norm', 'data-nt-normal': s.id }) : null;
  const paint = () => { if (!btn) return; btn.textContent = same() ? 'Clear' : 'Normal'; btn.disabled = any() && !same(); btn.setAttribute('aria-label', s.name + ': ' + (same() ? 'clear the normal line' : 'write the normal line')); };
  const box = ntArea(Object.assign({ key: 'exam.' + s.id, rows: 1, aria: s.name + ' examination', after: paint }, st));
  if (btn) btn.addEventListener('click', () => { st.set(same() ? '' : s.normal); box.value = st.get(); ntGrow(box); paint(); noteRefresh(); });
  paint();
  return h('div', { class: 'nt-exam', 'data-nt-exam': s.id }, [h('span', { class: 'nt-l', text: s.name }), box, btn]);
}
function ntObjective() {
  return ntSection('vitals', 'Vital signs and examination', 'A normal line is written only where you tap Normal', [
    h('div', { class: 'nt-grid nt-vitals' }, NT.VITALS.map(x => { const o = NT_VITAL[x[0]] || {}; return ntField(x[1], ntInput(Object.assign({ key: 'vitals.' + x[0], ph: o.ph, mode: o.mode }, ntOf('vitals', x[0]))), o.wide ? 'wide' : ''); })),
    h('div', { class: 'nt-exams' }, NT.EXAM.map(ntExamRow))]);
}
function ntLabs() {
  const groups = NT.LABS.map(g => h('fieldset', { class: 'nt-labs', 'data-nt-labs': g.id }, [h('legend', { class: 'nt-l', text: g.name }),
    h('div', { class: 'nt-grid nt-lab-grid' }, g.items.map(it => ntField(it[1], ntInput(Object.assign({ key: 'labs.' + it[0], mode: 'decimal' }, ntOf('labs', it[0]))), 'lab'))
      .concat(g.note ? [ntField(g.note[1], ntInput(Object.assign({ key: 'labs.' + g.note[0], ph: 'arterial, FiO2 0.4' }, ntOf('labs', g.note[0]))), 'wide')] : []))]));
  return ntSection('labs', 'Laboratory values', 'Fill in what matters; an empty box is left out of the note', groups.concat([
    ntField('Other results, one to a line', ntArea({ key: 'labsMore', rows: 2, ph: 'Anything without a box above: urinalysis, a drug level, a pasted result', get: () => NOTE.n.labsMore, set: (v) => { NOTE.n.labsMore = v; } })),
    ntField('Microbiology', ntArea({ key: 'micro', rows: 2, ph: 'Cultures, with the date sent and the result so far', get: () => NOTE.n.micro, set: (v) => { NOTE.n.micro = v; } }))]));
}
function ntStudies() {
  return ntSection('studies', 'Imaging and studies', 'Your reading, or the report in a line or two', NT.STUDIES.map(x => ntField(x[1], ntArea(Object.assign({ key: 'studies.' + x[0], rows: 2 }, ntOf('studies', x[0]))))));
}
function ntProblemRows() {
  const list = NOTE.n.problems;
  return list.map((p, i) => {
    const used = () => (p.plan || '').trim() !== '' || ((p.title || '').trim() !== '' && !p.preset);
    const rm = ntTwoStep(h('button', { type: 'button', class: 'btn sm quiet nt-rm', 'data-nt-rm': String(i), 'aria-label': 'Remove problem ' + (i + 1), text: 'Remove' }), 'Remove it?', used,
      () => { list.splice(i, 1); if (!list.length) list.push({ title: '', plan: '' }); ntProblemsDraw(); noteRefresh(); });
    return h('div', { class: 'nt-prob', 'data-nt-prob': String(i) }, [h('span', { class: 'nt-num', 'aria-hidden': 'true', text: String(i + 1) }),
      ntInput({ key: 'problem.title', aria: 'Problem ' + (i + 1), ph: 'Problem or system', get: () => p.title, set: (v) => { p.title = v; delete p.preset; } }), rm,
      ntArea({ key: 'problem.plan', rows: 2, aria: 'Plan for problem ' + (i + 1), ph: 'The plan, one step to a line', get: () => p.plan, set: (v) => { p.plan = v; } })]);
  });
}
function ntProblemsDraw(focusLast) {
  const box = $('nt-probs'); if (!box) return; box.textContent = ''; ntProblemRows().forEach(r => box.appendChild(r)); box.querySelectorAll('textarea.nt-ta').forEach(ntGrow);
  if (focusLast) { const ins = box.querySelectorAll('[data-nt="problem.title"]'); if (ins.length) ins[ins.length - 1].focus(); }
}
function ntPlan() {
  const list = () => NOTE.n.problems, blankOnly = () => list().every(p => !(p.title || '').trim() && !(p.plan || '').trim());
  return ntSection('plan', 'Assessment and plan', 'By problem, or by organ system', [
    ntField('Assessment', ntArea({ key: 'assessment', rows: 3, ph: 'One or two sentences: who this is and what is going on', get: () => NOTE.n.assessment, set: (v) => { NOTE.n.assessment = v; } })),
    h('div', { class: 'nt-probs', id: 'nt-probs', 'data-nt-probs': '1' }, ntProblemRows()),
    h('div', { class: 'nt-row' }, [
      h('button', { type: 'button', class: 'btn sm', 'data-nt-add': '1', text: 'Add a problem', onclick: () => { list().push({ title: '', plan: '' }); ntProblemsDraw(true); noteRefresh(); } }),
      h('button', { type: 'button', class: 'btn sm quiet', 'data-nt-systems': '1', text: 'Plan by system', title: 'Adds a heading for each organ system. A system is printed only once it has a plan.',
        onclick: () => { const have = list().map(p => (p.title || '').trim().toLowerCase()); if (blankOnly()) list().length = 0;
          NT.SYSTEMS.forEach(t => { if (have.indexOf(t.toLowerCase()) < 0) list().push({ title: t, plan: '', preset: true }); }); ntProblemsDraw(); noteRefresh(); } }),
      h('span', { class: 'fine', text: 'A system heading is printed only once it has a plan.' })]),
    h('div', { class: 'nt-grid nt-close' }, NT.CLOSING.map(x => ntField(x[1], ntInput(Object.assign({ key: 'closing.' + x[0] }, ntOf('closing', x[0]))))))]);
}

/* ---------------------------------------------------------------- the note beside the form */
function noteRefresh() {
  const t = NT.text(NOTE.n), f = NT.filled(NOTE.n), pre = $('nt-pre'), none = $('nt-none'), n = $('nt-count');
  if (pre) { pre.textContent = t; pre.hidden = !t; } if (none) none.hidden = !!t;
  if (n) n.textContent = t ? plural(t.replace(/\n$/, '').split('\n').length, 'line') : '';
  document.querySelectorAll('[data-nt-copy]').forEach(b => { b.disabled = !t; });
  document.querySelectorAll('[data-nt-dot]').forEach(d => { d.setAttribute('data-on', String(!!f[d.getAttribute('data-nt-dot')])); });
}
function noteCopy(btn) {
  const t = NT.text(NOTE.n); if (!t) return;
  const done = () => { toast('Note copied'); if (btn) { const was = btn.getAttribute('data-nt-label') || btn.textContent; btn.setAttribute('data-nt-label', was); btn.textContent = 'Copied'; setTimeout(() => { btn.textContent = was; }, 1800); } };
  /* where the browser will not copy for the page, the note is selected so that the reader's own Copy takes it */
  const pick = () => { const pre = $('nt-pre'); if (!pre) return; const r = document.createRange(); r.selectNodeContents(pre); const s = window.getSelection(); s.removeAllRanges(); s.addRange(r); pre.scrollIntoView({ block: 'nearest' });
    toast('Copying is blocked here. The note is selected: press Ctrl or ⌘ with C.'); };
  const second = () => { if (legacyCopy(t)) done(); else pick(); };
  try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done, second); else second(); } catch (e) { second(); }
}
function noteClear() { const type = NOTE.n.type; NOTE.n = NT.blank(type); const s = window.getSelection && window.getSelection(); if (s) s.removeAllRanges(); render(); window.scrollTo(0, 0); toast('Cleared'); }
function noteType(id) { if (NOTE.n.type === id) return; NOTE.n.type = id; render(); const b = document.querySelector('[data-nt-type="' + id + '"]'); if (b) b.focus({ preventScroll: true }); }
function noteGo(id) { const sec = $('nt-sec-' + id); if (!sec) return; sec.open = true; sec.scrollIntoView({ block: 'start' }); const s = sec.querySelector('summary'); if (s) s.focus({ preventScroll: true }); }

function stepNote() {
  const main = $('main'), T = NT.typeOf(NOTE.n.type);
  const copyBtn = (cls) => { const b = h('button', { type: 'button', class: 'btn ' + cls, 'data-nt-copy': '1', text: 'Copy note' }); b.addEventListener('click', () => noteCopy(b)); return b; };
  const clearBtn = () => ntTwoStep(h('button', { type: 'button', class: 'btn sm quiet', 'data-nt-clear': '1', text: 'Clear' }), 'Clear everything?', () => !NT.isEmpty(NOTE.n), noteClear);
  const secs = [ntStory(T), ntRos(), T.hasHistory ? ntHistory() : null, ntObjective(), ntLabs(), ntStudies(), ntPlan()].filter(Boolean);
  const names = { story: T.hasHistory ? 'Story' : 'Interval', ros: 'ROS', history: 'History', vitals: 'Vitals and exam', labs: 'Labs', studies: 'Imaging', plan: 'Plan' };
  const bar = h('div', { class: 'nt-bar', 'data-nt-bar': '1', 'data-noswipe': '1' }, [
    h('nav', { class: 'nt-nav', 'aria-label': 'The parts of the note' }, secs.map(s => { const id = s.getAttribute('data-nt-sec');
      return h('button', { type: 'button', class: 'nt-go', 'data-nt-go': id, onclick: () => noteGo(id) }, [h('span', { class: 'nt-dot', 'data-nt-dot': id, 'aria-hidden': 'true' }), names[id]]); })),
    copyBtn('sm primary nt-bar-copy')]);
  main.appendChild(h('div', { class: 'home lib note', 'data-note': NOTE.n.type }, [
    h('section', { class: 'home-top lib-top' }, [h('nav', { class: 'crumbs', 'aria-label': 'Where this page sits' }, [h('button', { type: 'button', class: 'lnk', 'data-crumb': 'home', text: 'Home', onclick: () => setMode('home') })]),
      h('p', { class: 'home-hello', text: 'Chart review' }), h('h2', { class: 'home-word lib-word' }, ['Note writer', h('i', { 'aria-hidden': 'true' })]),
      h('p', { class: 'home-tag', text: 'Gather the chart in one place, then copy it out as a plain-text note.' })]),
    h('ul', { class: 'ask-warn nt-warn', 'data-nt-warn': '1' }, [
      h('li', {}, [h('b', { text: 'Nothing is kept.' }), ' What you type stays in this page’s memory. It is never saved on this device and never sent anywhere. Reloading or closing the page clears it, and so does Clear.']),
      h('li', {}, [h('b', { text: 'No identifiers.' }), ' There is no box for a name, a date of birth or a record number, and the free text does not need them: the record adds them where the note is pasted.'])]),
    h('div', { class: 'seg nt-types', role: 'radiogroup', 'aria-label': 'The kind of note' }, NT.TYPES.map(t => h('button', { type: 'button', class: 'ch', role: 'radio', 'aria-checked': String(t.id === T.id), 'data-nt-type': t.id, text: t.name, onclick: () => noteType(t.id) }))),
    bar,
    h('div', { class: 'nt-cols' }, [
      h('div', { class: 'nt-form', 'data-nt-form': '1' }, secs),
      h('aside', { class: 'nt-out', 'aria-label': 'The note as plain text' }, [
        h('div', { class: 'nt-out-head' }, [h('h3', { class: 'nt-out-h', text: 'The note' }), h('span', { class: 'fine', id: 'nt-count', 'aria-live': 'off' })]),
        h('p', { class: 'nt-none', id: 'nt-none', text: 'The note appears here as you type, with only the parts you filled in.' }),
        h('pre', { class: 'nt-pre', id: 'nt-pre', tabindex: '0', 'data-nt-pre': '1', 'data-noswipe': '1', hidden: true }),   // dragging across the note selects it; it is not the swipe that goes back
        h('div', { class: 'nt-row nt-out-foot' }, [copyBtn('primary'), clearBtn()])])]),
    h('p', { class: 'fine home-foot', text: 'Held in this page only, and not passed to Ask or to any other part of the guide. A phone that puts the page to sleep may clear it too. The spelling check is off in these boxes so that a browser’s online spelling service is not sent what you type. Copying puts the note on this device’s clipboard, as copying from any page does. A scratch pad, not a medical record: read the note against the chart before it is signed.' })]));
  main.querySelectorAll('textarea.nt-ta').forEach(ntGrow);
  noteRefresh();
}
/* the way in from the home page: a row beside the library's */
function homeNoteRow() {
  if (!noteAvail()) return null;
  return h('button', { type: 'button', class: 'lib-row home-lib home-note', 'data-home-note': '1', onclick: () => setMode('note') }, [noteIcon(),
    h('span', { class: 'lr-tx' }, [h('b', { text: 'Note writer' }), h('span', { text: 'Chart review to plain text; nothing kept' })]), h('span', { class: 'lr-go', 'aria-hidden': 'true', text: '›' })]);
}
