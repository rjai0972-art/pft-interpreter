/* ------------------------------------------------------------------ the note writer (v8.41)
   A place to gather a chart review and write it up: the story, the review of systems, the objective findings (vital signs,
   examination, laboratory values, microbiology, imaging), the assessment and the plan by problem. The page turns what was
   entered into one plain-text note to copy into the record.

   This file is the note itself: its parts, an empty one, and the text made from one. It holds no patient and keeps nothing:
   it has no storage, no request and no clock of its own. The page keeps the note in memory for the visit and nowhere else
   (ui_8h_note.js). There are no boxes for a name, a date of birth or a record number, on purpose: the record adds those
   where the note is pasted.

   Nothing here is clinical advice. The lists are the headings a note is usually written under and the wording a normal
   examination is usually charted in; a "normal" line is written only when the reader taps it for that system. */
(function (root) {
  'use strict';

  /* the kinds of note: what it is called at its head, and what the story is called */
  const TYPES = [
    { id: 'hp', name: 'H&P or consult', head: 'HISTORY AND PHYSICAL', story: 'HISTORY OF PRESENT ILLNESS', storyAsk: 'History of present illness', hasHistory: true },
    { id: 'progress', name: 'Progress note', head: 'PROGRESS NOTE', story: 'INTERVAL EVENTS / SUBJECTIVE', storyAsk: 'Interval events and what the patient reports', hasHistory: false }];
  const typeOf = (id) => TYPES.filter(t => t.id === id)[0] || TYPES[0];

  /* the review of systems: each symptom is unasked, present or denied */
  const ROS = [
    { id: 'const', name: 'Constitutional', items: ['fever', 'chills', 'night sweats', 'weight loss', 'fatigue'] },
    { id: 'heent', name: 'HEENT', items: ['headache', 'vision change', 'sore throat', 'nasal congestion'] },
    { id: 'resp', name: 'Respiratory', items: ['dyspnea', 'cough', 'sputum', 'hemoptysis', 'wheeze', 'pleuritic chest pain'] },
    { id: 'cv', name: 'Cardiovascular', items: ['chest pain', 'palpitations', 'orthopnea', 'PND', 'leg swelling', 'syncope'] },
    { id: 'gi', name: 'Gastrointestinal', items: ['nausea', 'vomiting', 'abdominal pain', 'diarrhea', 'melena or hematochezia'] },
    { id: 'gu', name: 'Genitourinary', items: ['dysuria', 'hematuria', 'decreased urine output'] },
    { id: 'msk', name: 'Musculoskeletal', items: ['joint pain', 'myalgias'] },
    { id: 'skin', name: 'Skin', items: ['rash'] },
    { id: 'neuro', name: 'Neurologic', items: ['weakness', 'numbness', 'confusion', 'seizure'] },
    { id: 'heme', name: 'Hematologic', items: ['bleeding', 'easy bruising'] },
    { id: 'sleep', name: 'Sleep', items: ['snoring', 'witnessed apneas', 'daytime sleepiness'] },
    { id: 'psych', name: 'Psychiatric', items: ['low mood', 'anxiety'] }];
  const rosKey = (sys, item) => sys + ':' + item;

  /* the examination by system, with the line a normal one is usually charted in; nothing is written unless it is entered */
  const EXAM = [
    { id: 'gen', name: 'General', normal: 'No acute distress.' },
    { id: 'heent', name: 'HEENT', normal: 'Normocephalic. Moist mucous membranes.' },
    { id: 'neck', name: 'Neck', normal: 'Supple. No JVD.' },
    { id: 'cv', name: 'Cardiovascular', normal: 'Regular rate and rhythm. No murmurs, rubs or gallops.' },
    { id: 'lungs', name: 'Lungs', normal: 'Clear to auscultation bilaterally. No wheezes, crackles or rhonchi. Normal work of breathing.' },
    { id: 'abd', name: 'Abdomen', normal: 'Soft, non-tender, non-distended.' },
    { id: 'ext', name: 'Extremities', normal: 'Warm and well perfused. No edema.' },
    { id: 'neuro', name: 'Neurologic', normal: 'Alert and oriented. No focal deficits.' },
    { id: 'skin', name: 'Skin', normal: 'No rash.' },
    { id: 'lines', name: 'Lines, tubes and drains', normal: '' }];

  /* vital signs: what is asked, and how it is written */
  const VITALS = [['t', 'T'], ['hr', 'HR'], ['bp', 'BP'], ['rr', 'RR'], ['spo2', 'SpO2'], ['o2', 'Oxygen or ventilator support'], ['wt', 'Weight'], ['io', 'Intake and output']];

  /* laboratory values, grouped as a record groups them */
  const LABS = [
    { id: 'chem', name: 'Chemistry', items: [['na', 'Na'], ['k', 'K'], ['cl', 'Cl'], ['hco3', 'HCO3'], ['bun', 'BUN'], ['cr', 'Cr'], ['glu', 'Glucose'], ['ca', 'Ca'], ['mg', 'Mg'], ['phos', 'Phos']] },
    { id: 'cbc', name: 'CBC', items: [['wbc', 'WBC'], ['hgb', 'Hgb'], ['hct', 'Hct'], ['plt', 'Plt']] },
    { id: 'liver', name: 'Liver', items: [['ast', 'AST'], ['alt', 'ALT'], ['alp', 'Alk phos'], ['tbili', 'T bili'], ['alb', 'Albumin']] },
    { id: 'coag', name: 'Coagulation', items: [['inr', 'INR'], ['ptt', 'PTT']] },
    { id: 'gas', name: 'Blood gas', items: [['ph', 'pH'], ['pco2', 'PCO2'], ['po2', 'PO2'], ['gasbic', 'HCO3']], note: ['gasnote', 'Arterial or venous, and on what'] },
    { id: 'other', name: 'Other', items: [['lac', 'Lactate'], ['trop', 'Troponin'], ['bnp', 'BNP'], ['pct', 'Procalcitonin'], ['crp', 'CRP'], ['ddimer', 'D-dimer']] }];

  /* studies written in words */
  const STUDIES = [['cxr', 'Chest radiograph'], ['ct', 'CT'], ['echo', 'Echocardiogram'], ['ecg', 'ECG'], ['pft', 'Pulmonary function'], ['study', 'Other studies']];

  /* history, for a first note */
  const HISTORY = [['pmh', 'Past medical and surgical history'], ['meds', 'Medications'], ['allergies', 'Allergies'], ['social', 'Social history'], ['family', 'Family history']];

  /* a plan written by organ system, as an ICU note often is: headings to start from, each printed only once it has a plan */
  const SYSTEMS = ['Neuro', 'Cardiovascular', 'Respiratory', 'Renal / FEN', 'GI / Nutrition', 'ID', 'Heme', 'Endocrine'];

  /* the lines an ICU note usually ends on */
  const CLOSING = [['ppx', 'Prophylaxis'], ['access', 'Lines and access'], ['code', 'Code status'], ['dispo', 'Disposition and family']];

  /* an empty note */
  function blank(type) {
    return { type: typeOf(type).id, reason: '', story: '', ros: {}, rosNone: '', rosRest: false, history: {}, vitals: {}, exam: {}, labs: {}, labsMore: '', micro: '',
      studies: {}, assessment: '', problems: [{ title: '', plan: '' }], closing: {} };
  }

  const tidy = (s) => String(s == null ? '' : s).replace(/\r\n?/g, '\n').replace(/[ \t]+$/gm, '').replace(/^\s+|\s+$/g, '');
  const has = (s) => tidy(s) !== '';
  const anyOf = (obj) => Object.keys(obj || {}).some(k => has(obj[k]));
  /* a problem counts once it has a plan, or a title the writer typed (a heading offered by the page is not an entry) */
  const live = (p) => !!p && (has(p.plan) || (has(p.title) && !p.preset));

  /* whether anything at all has been entered */
  function isEmpty(n) {
    return !(has(n.reason) || has(n.story) || Object.keys(n.ros || {}).some(k => n.ros[k]) || has(n.rosNone) || n.rosRest || anyOf(n.history) || anyOf(n.vitals) || anyOf(n.exam) ||
      anyOf(n.labs) || has(n.labsMore) || has(n.micro) || anyOf(n.studies) || has(n.assessment) || (n.problems || []).some(live) || anyOf(n.closing));
  }

  /* the review of systems as lines: one per system that has an answer */
  function rosLines(n) {
    const out = [];
    if (has(n.rosNone)) out.push('Unable to obtain: ' + tidy(n.rosNone));
    ROS.forEach(sys => {
      const pos = sys.items.filter(it => n.ros[rosKey(sys.id, it)] === 'pos'), neg = sys.items.filter(it => n.ros[rosKey(sys.id, it)] === 'neg');
      if (!pos.length && !neg.length) return;
      out.push(sys.name + ': ' + [pos.length ? 'reports ' + pos.join(', ') : '', neg.length ? 'denies ' + neg.join(', ') : ''].filter(Boolean).join('; ') + '.');
    });
    if (n.rosRest) out.push('All other systems reviewed and negative.');
    return out;
  }

  function vitalsLine(n) {
    const v = n.vitals || {}, bits = [];
    [['t', 'T'], ['hr', 'HR'], ['bp', 'BP'], ['rr', 'RR']].forEach(x => { if (has(v[x[0]])) bits.push(x[1] + ' ' + tidy(v[x[0]])); });
    if (has(v.spo2)) bits.push('SpO2 ' + tidy(v.spo2) + (/%/.test(v.spo2) ? '' : '%') + (has(v.o2) ? ' on ' + tidy(v.o2) : ''));
    else if (has(v.o2)) bits.push('Support: ' + tidy(v.o2));
    if (has(v.wt)) bits.push('Wt ' + tidy(v.wt));
    return bits.join(' | ');
  }

  /* laboratory values as lines: one per group that has a value, in the order entered on the page */
  function labLines(n) {
    const out = [], L = n.labs || {};
    LABS.forEach(g => {
      const vals = g.items.filter(it => has(L[it[0]])).map(it => it[1] + ' ' + tidy(L[it[0]]));
      const note = g.note && has(L[g.note[0]]) ? tidy(L[g.note[0]]) : '';
      if (!vals.length && !note) return;
      out.push(g.name + ': ' + vals.join(', ') + (note ? (vals.length ? ' (' + note + ')' : note) : ''));
    });
    if (has(n.labsMore)) tidy(n.labsMore).split('\n').forEach(l => out.push(l));
    return out;
  }

  /* text that may run over several lines, under a label: the first line beside it, the rest indented */
  const block = (label, text) => { const ls = tidy(text).split('\n'); return [label + ': ' + ls[0]].concat(ls.slice(1).map(l => '  ' + l)); };

  /* a plan as dashes: a line that already starts with a dash, a bullet or a number is left as written */
  const planLines = (text) => tidy(text).split('\n').filter(l => l.trim() !== '').map(l => '   ' + (/^\s*([-*•]|\d+[.)])\s/.test(l) ? l.trim() : '- ' + l.trim()));

  /* the note as plain text. A part with nothing in it is left out, heading and all. */
  function text(n) {
    const T = typeOf(n.type), parts = [];
    const sec = (head, lines) => { const ls = Array.isArray(lines) ? lines : tidy(lines).split('\n'); if (ls.some(l => l.trim() !== '')) parts.push([head].concat(ls).join('\n')); };
    if (isEmpty(n)) return '';
    if (T.hasHistory) sec('CHIEF COMPLAINT / REASON FOR CONSULT', n.reason);
    sec(T.story, n.story);
    sec('REVIEW OF SYSTEMS', rosLines(n));
    if (T.hasHistory) HISTORY.forEach(x => sec(x[1].toUpperCase(), (n.history || {})[x[0]]));

    const obj = [], v = n.vitals || {};
    const vl = vitalsLine(n); if (vl) obj.push('Vitals: ' + vl);
    if (has(v.io)) obj.push.apply(obj, block('I/O', v.io));
    const ex = EXAM.filter(s => has((n.exam || {})[s.id]));
    if (ex.length) { obj.push('Exam:'); ex.forEach(s => block(s.name, n.exam[s.id]).forEach(l => obj.push('  ' + l))); }
    const labs = labLines(n); if (labs.length) { obj.push('Labs:'); labs.forEach(l => obj.push('  ' + l)); }
    if (has(n.micro)) obj.push.apply(obj, block('Microbiology', n.micro));
    const st = STUDIES.filter(x => has((n.studies || {})[x[0]]));
    if (st.length) { obj.push('Imaging and studies:'); st.forEach(x => block(x[1], n.studies[x[0]]).forEach(l => obj.push('  ' + l))); }
    sec('OBJECTIVE', obj);

    sec('ASSESSMENT', n.assessment);
    const probs = (n.problems || []).filter(live), plan = [];
    probs.forEach((p, i) => { plan.push((i + 1) + '. ' + (has(p.title) ? tidy(p.title).replace(/\n+/g, ' ') : 'Problem ' + (i + 1))); planLines(p.plan).forEach(l => plan.push(l)); });
    const close = CLOSING.filter(x => has((n.closing || {})[x[0]]));
    if (close.length) { if (plan.length) plan.push(''); close.forEach(x => block(x[1], n.closing[x[0]]).forEach(l => plan.push(l))); }
    sec(probs.length ? 'PLAN' : 'PLAN AND OTHER', plan);
    return T.head + '\n\n' + parts.join('\n\n') + '\n';
  }

  /* how much of the note is filled in, for the page: the parts that have something, by name */
  function filled(n) {
    return { story: has(n.reason) || has(n.story), ros: rosLines(n).length > 0, history: anyOf(n.history), vitals: anyOf(n.vitals), exam: anyOf(n.exam),
      labs: anyOf(n.labs) || has(n.labsMore) || has(n.micro), studies: anyOf(n.studies), plan: has(n.assessment) || (n.problems || []).some(live) || anyOf(n.closing) };
  }

  root.PFT_NOTE = { TYPES: TYPES, typeOf: typeOf, ROS: ROS, rosKey: rosKey, EXAM: EXAM, VITALS: VITALS, LABS: LABS, STUDIES: STUDIES, HISTORY: HISTORY, SYSTEMS: SYSTEMS, CLOSING: CLOSING,
    blank: blank, isEmpty: isEmpty, text: text, filled: filled };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.PFT_NOTE;
})(typeof window !== 'undefined' ? window : globalThis);
