// v8.41: the note writer. The note as plain text: every part in its place, an empty part left out heading and all, the
// review of systems and the laboratory lines as written, the plan as numbered problems, and the two kinds of note. Then
// the promise the section makes: this file and its page keep nothing and send nothing. Only failures print.
global.window = global;
const fs = require('fs'), path = require('path');
const N = require('../src/note.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const eq = (a, b, m) => ok(a === b, m + '\n   got: ' + JSON.stringify(a) + '\n  want: ' + JSON.stringify(b));

/* an empty note is no text at all, in either kind */
N.TYPES.forEach(t => { const n = N.blank(t.id); ok(N.isEmpty(n), 'blank ' + t.id + ' is empty'); eq(N.text(n), '', 'blank ' + t.id + ' has no text'); });
eq(N.blank('nonsense').type, 'hp', 'an unknown kind falls back to the first');
ok(N.blank().problems.length === 1 && N.blank().problems !== N.blank().problems, 'each blank note has its own first problem');

/* a full H&P: every part, in order */
const n = N.blank('hp');
n.reason = 'Shortness of breath';
n.story = '  Three days of worsening dyspnea and productive cough.\nNo sick contacts.  \n\n';
n.ros[N.rosKey('const', 'fever')] = 'pos'; n.ros[N.rosKey('const', 'weight loss')] = 'neg';
n.ros[N.rosKey('resp', 'dyspnea')] = 'pos'; n.ros[N.rosKey('resp', 'cough')] = 'pos'; n.ros[N.rosKey('resp', 'hemoptysis')] = 'neg';
n.ros[N.rosKey('cv', 'chest pain')] = 'neg'; n.rosRest = true;
n.history = { pmh: 'COPD. Hypertension.', meds: 'Tiotropium\nLisinopril', allergies: 'None known', social: '40 pack-years, quit 2019', family: '' };
n.vitals = { t: '38.4', hr: '112', bp: '92/54', rr: '24', spo2: '91', o2: '4 L nasal cannula', wt: '78 kg', io: '+1.2 L' };
n.exam = { gen: 'Ill-appearing, speaking in short sentences.', lungs: 'Crackles at the right base.\nNo wheeze.', cv: N.EXAM.filter(x => x.id === 'cv')[0].normal };
n.labs = { na: '138', k: '4.1', cr: '1.4', wbc: '14.2', hgb: '10.1', plt: '212', ph: '7.31', pco2: '48', po2: '62', gasnote: 'arterial, FiO2 0.5', lac: '3.1' };
n.labsMore = 'Urinalysis: negative';
n.micro = 'Blood cultures x2 pending';
n.studies = { cxr: 'Right lower lobe consolidation.', ecg: 'Sinus tachycardia.' };
n.assessment = 'Sepsis from right lower lobe pneumonia with acute hypoxemic respiratory failure.';
n.problems = [{ title: 'Community-acquired pneumonia', plan: 'Ceftriaxone and azithromycin\n- follow cultures\n2) repeat lactate' }, { title: '', plan: 'Hold lisinopril' }, { title: '', plan: '' }];
n.closing = { ppx: 'Enoxaparin', code: 'Full code' };
const WANT = [
  'HISTORY AND PHYSICAL', '',
  'CHIEF COMPLAINT / REASON FOR CONSULT', 'Shortness of breath', '',
  'HISTORY OF PRESENT ILLNESS', 'Three days of worsening dyspnea and productive cough.', 'No sick contacts.', '',
  'REVIEW OF SYSTEMS', 'Constitutional: reports fever; denies weight loss.', 'Respiratory: reports dyspnea, cough; denies hemoptysis.', 'Cardiovascular: denies chest pain.', 'All other systems reviewed and negative.', '',
  'PAST MEDICAL AND SURGICAL HISTORY', 'COPD. Hypertension.', '',
  'MEDICATIONS', 'Tiotropium', 'Lisinopril', '',
  'ALLERGIES', 'None known', '',
  'SOCIAL HISTORY', '40 pack-years, quit 2019', '',
  'OBJECTIVE', 'Vitals: T 38.4 | HR 112 | BP 92/54 | RR 24 | SpO2 91% on 4 L nasal cannula | Wt 78 kg', 'I/O: +1.2 L',
  'Exam:', '  General: Ill-appearing, speaking in short sentences.', '  Cardiovascular: Regular rate and rhythm. No murmurs, rubs or gallops.', '  Lungs: Crackles at the right base.', '    No wheeze.',
  'Labs:', '  Chemistry: Na 138, K 4.1, Cr 1.4', '  CBC: WBC 14.2, Hgb 10.1, Plt 212', '  Blood gas: pH 7.31, PCO2 48, PO2 62 (arterial, FiO2 0.5)', '  Other: Lactate 3.1', '  Urinalysis: negative',
  'Microbiology: Blood cultures x2 pending',
  'Imaging and studies:', '  Chest radiograph: Right lower lobe consolidation.', '  ECG: Sinus tachycardia.', '',
  'ASSESSMENT', 'Sepsis from right lower lobe pneumonia with acute hypoxemic respiratory failure.', '',
  'PLAN', '1. Community-acquired pneumonia', '   - Ceftriaxone and azithromycin', '   - follow cultures', '   2) repeat lactate', '2. Problem 2', '   - Hold lisinopril', '',
  'Prophylaxis: Enoxaparin', 'Code status: Full code', ''].join('\n');
eq(N.text(n), WANT, 'the full H&P');
ok(!/[ \t]\n/.test(N.text(n)) && !/\n\n\n/.test(N.text(n)) && N.text(n).endsWith('\n') && !N.text(n).endsWith('\n\n'), 'no trailing spaces, no double blank line, one newline at the end');
ok(!/FAMILY HISTORY/.test(N.text(n)), 'an empty part is left out, heading and all');

/* a progress note: its own head and story name, no first-note history even if some was typed before switching */
const p = JSON.parse(JSON.stringify(n)); p.type = 'progress';
const pt = N.text(p);
ok(pt.startsWith('PROGRESS NOTE\n\nINTERVAL EVENTS / SUBJECTIVE\nThree days'), 'progress note head and story');
ok(!/CHIEF COMPLAINT|PAST MEDICAL|MEDICATIONS\n|ALLERGIES|SOCIAL HISTORY/.test(pt), 'a progress note leaves the first-note history out');
ok(/REVIEW OF SYSTEMS/.test(pt) && /OBJECTIVE/.test(pt) && /PLAN\n1\. Community/.test(pt), 'and keeps the rest');
eq(N.text(Object.assign(JSON.parse(JSON.stringify(p)), { type: 'hp' })), WANT, 'switching back loses nothing');

/* single parts */
const one = (f) => { const x = N.blank(); f(x); return N.text(x); };
eq(one(x => { x.story = 'Only this.'; }), 'HISTORY AND PHYSICAL\n\nHISTORY OF PRESENT ILLNESS\nOnly this.\n', 'a story alone');
eq(one(x => { x.rosNone = 'intubated and sedated'; }), 'HISTORY AND PHYSICAL\n\nREVIEW OF SYSTEMS\nUnable to obtain: intubated and sedated\n', 'a review that could not be taken');
eq(one(x => { x.vitals.o2 = 'volume control, FiO2 0.6, PEEP 10'; }), 'HISTORY AND PHYSICAL\n\nOBJECTIVE\nVitals: Support: volume control, FiO2 0.6, PEEP 10\n', 'support without a saturation');
eq(one(x => { x.vitals.spo2 = '94%'; }), 'HISTORY AND PHYSICAL\n\nOBJECTIVE\nVitals: SpO2 94%\n', 'a saturation typed with its sign is not given a second');
eq(one(x => { x.labs.gasnote = 'venous'; }), 'HISTORY AND PHYSICAL\n\nOBJECTIVE\nLabs:\n  Blood gas: venous\n', 'a gas note alone');
eq(one(x => { x.closing.dispo = 'ICU. Family updated.'; }), 'HISTORY AND PHYSICAL\n\nPLAN AND OTHER\nDisposition and family: ICU. Family updated.\n', 'closing lines with no problem');
eq(one(x => { x.problems = [{ title: 'Septic shock', plan: '' }]; }), 'HISTORY AND PHYSICAL\n\nPLAN\n1. Septic shock\n', 'a problem with no plan yet');
eq(one(x => { x.story = 'a\r\nb\rc'; }), 'HISTORY AND PHYSICAL\n\nHISTORY OF PRESENT ILLNESS\na\nb\nc\n', 'pasted line endings are made plain');
/* a plan by system: a heading the page offered is printed only once it has a plan; one the writer typed is printed at once */
const sys = N.blank(); sys.problems = N.SYSTEMS.map(t => ({ title: t, plan: '', preset: true }));
ok(N.isEmpty(sys) && N.text(sys) === '' && N.filled(sys).plan === false, 'offered headings alone are not a note');
sys.problems[2].plan = 'Lung-protective ventilation\nDaily SBT'; sys.problems[5].plan = 'Day 3 of ceftriaxone';
eq(N.text(sys), 'HISTORY AND PHYSICAL\n\nPLAN\n1. Respiratory\n   - Lung-protective ventilation\n   - Daily SBT\n2. ID\n   - Day 3 of ceftriaxone\n', 'only the systems with a plan are printed, numbered as printed');
ok(N.SYSTEMS.length === 8 && new Set(N.SYSTEMS).size === 8, 'eight systems, none twice');
ok(N.isEmpty(Object.assign(N.blank(), { story: '   \n ' })) && !N.isEmpty(Object.assign(N.blank(), { rosRest: true })), 'white space is not an entry; a ticked box is');

/* the lists are whole and their keys are their own */
const keys = [].concat(N.VITALS.map(x => 'v.' + x[0]), N.STUDIES.map(x => 's.' + x[0]), N.HISTORY.map(x => 'h.' + x[0]), N.CLOSING.map(x => 'c.' + x[0]), N.EXAM.map(x => 'e.' + x.id),
  N.LABS.reduce((a, g) => a.concat(g.items.map(i => 'l.' + i[0]), g.note ? ['l.' + g.note[0]] : []), []));
ok(new Set(keys).size === keys.length, 'no key is used twice');
ok(N.ROS.every(s => s.items.length && new Set(s.items).size === s.items.length) && new Set(N.ROS.map(s => s.id)).size === N.ROS.length, 'the review of systems has no repeats');
const f = N.filled(n); ok(Object.keys(f).every(k => f[k] === true) && Object.keys(N.filled(N.blank())).every(k => N.filled(N.blank())[k] === false), 'the filled marks follow the note');

/* the promise: the note's own files keep nothing and send nothing, and ask for no identifier */
['note.js', 'ui_8h_note.js'].forEach(file => {
  const src = fs.readFileSync(path.join(__dirname, '../src', file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  ['localStorage', 'sessionStorage', 'indexedDB', 'prefSet', 'prefGet', 'document.cookie', 'fetch(', 'XMLHttpRequest', 'sendBeacon', 'WebSocket', 'EventSource', 'claude.use', 'askSend', 'postMessage', 'new Image', 'history.pushState', 'location.hash']
    .forEach(w => ok(src.indexOf(w) < 0, file + ' must not use ' + w));
  ok(!/\b(MRN|record number|date of birth|DOB|patient name)\b[^\n]*(input|textarea)/i.test(src), file + ' has no box for an identifier');
});
console.log('note', pass, 'passed,', fail, 'failed');
if (fail) process.exit(1);
