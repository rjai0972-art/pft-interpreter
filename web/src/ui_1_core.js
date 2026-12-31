/* PFT Interpreter — interface. Everything on screen is generated from PFT.SCHEMA; the engine does the reasoning.
   One page: patient details and the test selector at the top, every selected test as a collapsible section beneath,
   and the report as it will read on the right, building in real time. */
(function () {
'use strict';
const P = window.PFT, X = window.PFT_EXAMPLES;
const pad2 = (n) => (n < 10 ? '0' : '') + n;
const toISO = (d) => d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
const todayISO = () => toISO(new Date());
const WORDING_KEY = 'pft.wording.v1';
/* the wording level sets the phrase style and the copy form with it */
function applyWording(st, w) { st.settings.wording = w; st.settings.style = { min: 'concise', std: 'standard', full: 'expanded' }[w]; st.settings.copy = w === 'full' ? 'full' : 'lean'; return st; }
function wordingPref() { const w = prefGet(WORDING_KEY); return (w === 'min' || w === 'std' || w === 'full') ? w : 'min'; }
/* the tests a new case starts with (chips on the page); the rest wait in the "Additional studies" list */
const DEFAULTS_KEY = 'pft.defaults.v1', DEFAULT_TESTS = ['spiro', 'vol', 'dlco'];
function defaultTests() { const v = prefGet(DEFAULTS_KEY); return Array.isArray(v) ? v.filter(k => P.TESTS.some(t => t.key === k && !t.hidden)) : DEFAULT_TESTS.slice(); }
function saveDefaultTests(list) { prefSet(DEFAULTS_KEY, list); }
function freshState() { const st = P.defaultState(); st.ctx.date = todayISO(); st.units = Object.assign(st.units, unitPrefs()); applyWording(st, wordingPref()); defaultTests().forEach(k => { st.tests[k] = true; }); return st; }
function shiftMonths(iso, m) {
  const d = /^\d{4}-\d{2}-\d{2}$/.test(iso || '') ? new Date(iso + 'T00:00:00') : new Date();
  if (isNaN(d.getTime())) return '';
  const day = d.getDate(); d.setMonth(d.getMonth() - m); if (d.getDate() !== day) d.setDate(0);
  return toISO(d);
}
/* per-browser conveniences (never the case itself): theme, unit choices, quick sets, open folds */
function prefGet(k) { try { const v = window.localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
function prefSet(k, v) { try { window.localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage may be unavailable */ } }
function unitPrefs() { const u = prefGet('pft.units.v1'); const out = {}; if (u && typeof u === 'object') Object.keys(P.UNITS).forEach(q => { if (P.UNITS[q].f[u[q]] !== undefined) out[q] = u[q]; }); return out; }

let S = freshState();
let R = P.interpret(S);
let step = 'ctx';            // the section the page was last asked to show (for scrolling and the running report)
let mode = 'home';           // 'home' | 'side' (a side's own page; sideId says which) | 'case' | 'learn' | 'bank'
let learnTopic = 'basics', learnTerm = '', learnIndex = false;   // learnIndex: show the area's list of topics, not a topic
let widgets = [];            // paint callbacks for the currently rendered step
let toastTimer = null, newTimer = null, newArmed = false;

const SECKEY = { sixmw: 'six' };
const SHORT = { spiro: 'Spirometry', bd: 'Bronchodilator', fvl: 'Flow–volume loop', vol: 'Lung volumes', dlco: 'DLCO', raw: 'Resistance', osc: 'Oscillometry',
  mip: 'MIP / MEP', post: 'Upright / supine', feno: 'FeNO', bronch: 'Provocation', sixmw: '6MWT', cpet: 'CPET', gas: 'ABG', prior: 'Prior PFTs' };
const LVL = { alert: 'Alert', caution: 'Caution', note: 'Note', tip: 'Look for' };
const $ = (id) => document.getElementById(id);
const uniq = (a) => a.filter((x, i) => a.indexOf(x) === i);

/* --------------------------------------------------------------- DOM helper */
function h(tag, a, kids) {
  const el = document.createElement(tag);
  if (a) Object.keys(a).forEach(k => {
    const v = a[k];
    if (v === null || v === undefined || v === false) return;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k === 'value') el.value = v;
    else if (k === 'checked') el.checked = !!v;
    else if (k === 'selected') el.selected = !!v;
    else if (k === 'style') String(v).split(';').forEach(d => { const i = d.indexOf(':'); if (i > 0) el.style.setProperty(d.slice(0, i).trim(), d.slice(i + 1).trim()); });
    else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  });
  (function add(list) {
    if (list === null || list === undefined || list === false) return;
    if (Array.isArray(list)) { list.forEach(add); return; }
    el.appendChild(typeof list === 'string' || typeof list === 'number' ? document.createTextNode(String(list)) : list);
  })(kids);
  return el;
}
let uidN = 0; const uid = (p) => (p || 'f') + (++uidN);
const hasNum = (v) => { const n = P.num(v); return typeof n === 'number' && isFinite(n); };
const plural = (n, w, ws) => n + ' ' + (n === 1 ? w : (ws || w + 's'));
const cap = (t) => t ? t.charAt(0).toUpperCase() + t.slice(1) : t;
const isNum = (v) => typeof v === 'number' && isFinite(v);

/* ------------------------------------------------------------------- toast */
function toast(msg) {
  const t = $('toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
}

/* --------------------------------------------------------- clipboard (safe) */
function legacyCopy(text) {
  const ta = h('textarea', { 'aria-hidden': 'true', tabindex: '-1', style: 'position:fixed;left:-9999px;top:0;opacity:0', value: text });
  document.body.appendChild(ta); ta.select();
  let ok = false; try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
  ta.remove(); return ok;
}
function showFallback(text) {
  const box = $('fallback'); if (!box) return;
  box.textContent = '';
  const ta = h('textarea', { class: 'case', readonly: true, rows: '8', 'aria-label': 'Text to copy', value: text });
  box.appendChild(h('p', { class: 'fine', text: 'Automatic copying is blocked here. The text is selected below: press Ctrl/Cmd + C.' }));
  box.appendChild(ta); ta.focus(); ta.select();
}
function copyText(text, okMsg) {
  const ok = () => toast(okMsg || 'Copied');
  const fb = () => { if (legacyCopy(text)) ok(); else { showFallback(text); toast('Copy blocked: text selected below'); } };
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, fb);
    else fb();
  } catch (e) { fb(); }
}

/* ------------------------------------------------------------- case codes */
function encodeCase() { return 'PFT1:' + btoa(unescape(encodeURIComponent(JSON.stringify(S)))); }
function decodeCase(s) {
  s = String(s || '').trim(); if (!s) return null;
  try {
    const m = /^PFT1:([A-Za-z0-9+/=]+)$/.exec(s);
    const json = m ? decodeURIComponent(escape(atob(m[1]))) : s;
    const o = JSON.parse(json);
    return (o && typeof o === 'object') ? P.normalizeState(o) : null;
  } catch (e) { return null; }
}

/* ----------------------------------------------------------------- sections */
function stepList() {   // the order of the sections on the page (kept for callers)
  const l = [{ id: 'ctx', name: 'Details' }];
  P.TESTS.forEach(t => { if (S.tests[t.key] && !t.hidden) l.push({ id: t.key, name: SHORT[t.key] || t.name }); });
  l.push({ id: 'report', name: 'Report' });
  return l;
}
function secFor(mod) { return R.sections.filter(s => s.key === (SECKEY[mod] || mod))[0]; }
function stepHasData(id) {
  if (id === 'ctx') { const c = S.ctx; return !!(c.age || c.sex || c.ht || c.indication || (c.indic && c.indic.length)); }
  if (id === 'report') return R.anyData;
  const s = secFor(id); return !!(s && !s.empty);
}
/* Show a section: switch the test on if needed, render, and scroll to it (the report column scrolls to its section). */
function goto(id) {
  mode = 'case';
  if (id === 'tests') id = 'ctx';
  const t = P.TESTS.filter(x => x.key === id)[0];
  if (t && !S.tests[id]) S.tests[id] = true;
  step = id; render();
  const el = id === 'report' ? $('pv') : (id === 'ctx' ? $('top') : document.getElementById('sec-' + id));
  if (el && el.scrollIntoView) { try { el.scrollIntoView({ block: 'start' }); } catch (e) { /* ignore */ } }
  else window.scrollTo(0, 0);
  if (el && el.tagName === 'DETAILS') el.open = true;
  const m = $('main'); if (m) m.focus({ preventScroll: true });
}
function renderSteps() { /* no stepper on the single page */ }
function renderHeaderChip() {
  const c = R.counts, total = c.alert + c.caution + c.note + c.tip, box = $('hu-chip');
  box.textContent = '';
  if (!total) return;
  const lvl = c.alert ? 'alert' : (c.caution ? 'caution' : 'note');
  const bits = [];
  if (c.alert) bits.push(c.alert + ' alert'); if (c.caution) bits.push(c.caution + ' caution'); if (c.tip) bits.push(c.tip + ' look-for'); if (c.note) bits.push(c.note + ' note');
  box.appendChild(h('button', { type: 'button', class: 'chip ' + lvl, title: 'Open the heads-up list', 'aria-label': 'Heads-up: ' + bits.join(', ') + '. Open the list.',
    onclick: () => { if (mode !== 'case') { mode = 'case'; render(); } const hu = $('headsup'); if (hu) { hu.open = true; if (hu.scrollIntoView) hu.scrollIntoView({ block: 'start' }); } } },
    ['Heads-up · ' + bits.join(' · ')]));
}

/* --------------------------------------------------------------- sync/paint */
function sync() {
  R = P.interpret(S);
  widgets.forEach(w => w());
  renderSteps(); renderHeaderChip(); renderViews();
}
function renderViews() {
  const sn = sideNow(), es = ED && mode === 'learn' && !learnIndex ? edStepOf(learnTopic) : null, part = !ED && mode === 'learn' && learnCatOf(learnTopic).id === 'calc' ? 'calcs' : null;   // v8.33: a calculator's page is in the calculators, whichever side it was reached from
  const on = (v) => v === mode || (part ? v === part : (!!sn && v === sn)) || (!!es && v === 'ed:' + es.key);   // the header marks the side (in an edition, the part) a page is on; the tool bar marks the page
  document.querySelectorAll('.vw').forEach(b => { if (on(b.getAttribute('data-view'))) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  const tn = ED ? null : tabNow();   // the phone's tabs are places (home, library, labs, calculators): a page lights the one it belongs to
  document.querySelectorAll('.tb').forEach(b => { const t = b.getAttribute('data-tab'); if (ED ? on(t) : t === tn) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  document.documentElement.setAttribute('data-mode', mode); document.documentElement.setAttribute('data-side', sn || '');
  const n = $('bank-n'); if (n) { const c = bankCount(); n.textContent = c ? String(c) : ''; n.hidden = !c; }
}
function setMode(m, opts) {
  opts = opts || {};
  if (m === 'learn' && opts.topic) { const al = ((window.PFT_PROC || {}).alias || {})[opts.topic]; if (al) opts = Object.assign({}, opts, { topic: al[0], term: opts.term || al[1] }); }   // a page that became a section of another
  /* v8.20: an edition holds part of the guide. Its front page stands in for the sides and the interpreter, and a page it does not hold is refused where it is asked for. */
  if (ED) { if (m !== 'learn') m = 'home'; else if (opts.topic && !ED.topics[opts.topic]) { toast('That page is not in this ' + ED.name.toLowerCase() + '.'); return; } }
  mode = m;
  if (m === 'side' && SIDES[opts.side]) sideId = opts.side;
  if (m === 'learn') { if (opts.topic) learnTopic = opts.topic; learnTerm = opts.term || ''; learnIndex = !!opts.index; if (!learnIndex) rememberVisit(learnTopic); }
  render(); window.scrollTo(0, 0);
  const mm = $('main'); if (mm) mm.focus({ preventScroll: true });
  if (m === 'learn' && learnTerm) { const el = document.getElementById('term-' + learnTerm); if (el) { if (el.tagName === 'DETAILS') el.open = true; el.scrollIntoView({ block: 'start' }); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1600); } }
}
function openLearn(topic, term) { closePop(); setMode('learn', { topic: topic, term: term }); }
function loadState(st, to, msg) {
  st = st || {}; st.settings = applyWording({ settings: Object.assign({}, st.settings || {}) }, wordingPref()).settings;   // the wording level is a preference of the reader, not of the case
  S = P.normalizeState(st); R = P.interpret(S); mode = 'case'; caseTok = rnd();
  const l = stepList(); step = l.some(x => x.id === to) ? to : 'ctx';
  render(); window.scrollTo(0, 0);
  const m = $('main'); if (m) m.focus({ preventScroll: true });
  if (msg) toast(msg);
}

/* --------------------------------------------------------- field lookups */
function fieldDef(mod, id) {
  const m = P.SCHEMA[mod]; let out = null;
  m.groups.forEach(g => g.fields.forEach(f => { if (f.id === id) out = f; }));
  return out;
}
function isFilled(mod, f) {
  const v = S[mod][f.id];
  if (f.type === 'param') return v.c !== 'nm' || v.z !== '';
  if (f.type === 'chk') return !!v;
  if (f.type === 'multi') return v.length > 0;
  if (f.type === 'sel') return v !== f.opts[0][0];
  return String(v) !== '';
}
/* ids of the value boxes drawn inside other rows of a module */
function inlineIds(mod) {
  const ids = {};
  P.SCHEMA[mod].groups.forEach(g => g.fields.forEach(f => { if (f.cols) Object.keys(f.cols).forEach(k => { ids[f.cols[k]] = 1; }); }));
  return ids;
}

/* ------------------------------------------------------------ field widgets */
function optLabel(kind, cat) {
  const o = (P.KIND_OPTS[kind] || []).filter(x => x[0] === cat)[0];
  if (o) return o[1];
  return cat === 'high' ? 'Above ULN ↑' : (cat === 'wnl' ? 'WNL' : cat);
}
/* short button labels for the category buttons (the full names stay in the accessible name) */
const PHONE_OPT = { 'WNL': 'WNL', 'Near LLN': 'Near', 'Mild ↓': 'Mild', 'Moderate ↓': 'Mod', 'Severe ↓': 'Sev', 'Above ULN ↑': 'High', 'Below LLN ↓': 'Low' };   // on a phone a row's grades share one line
/* short forms for a phone, where a row is one line: the stylesheet draws them from data-s and the full text stays in the page */
const PHONE_CH = { 'Not corrected for Hb': 'Uncorrected', 'Corrected for Hb': 'Hb-corrected', 'Low (anemia)': 'Low',
  'No response': 'None', 'FEV1 responded': 'FEV1', 'FVC responded': 'FVC', 'FEV1 and FVC responded': 'Both', 'Could not be assessed': 'N/A',
  'No meaningful change': 'No change', 'Significant response': 'Response', 'No significant response': 'None',
  '270 L/min or more': '≥ 270', '161–269 L/min': '161–269', '160 L/min or less': '≤ 160',
  'Submaximal effort suspected': 'Submaximal', 'Mouth seal / bulbar limitation': 'Poor seal', 'Not interpretable': 'Uninterpretable',
  'Under 10%': '< 10%', '30% or more': '≥ 30%', 'No orthodeoxia': 'None', 'Orthodeoxia (fall of 5 points or more)': 'Fall ≥ 5',
  'Intermediate': 'Mid', 'On corticosteroids': 'On', 'Not on corticosteroids': 'Off', 'Methacholine': 'MCh', 'Eucapnic hyperpnea': 'EVH',
  'Above 60% predicted and 1.5 L or more': '> 60%, ≥ 1.5 L', '60% predicted or less, or under 1.5 L': 'Lower',
  'Within normal limits': 'WNL', 'Below the LLN': '< LLN', 'None significant': 'None', 'Fall of 4 points or more, nadir above 88%': 'Fall ≥ 4', 'Nadir 88% or lower': '≤ 88%',
  'Abnormal (13–18 bpm or less)': 'Abnormal', 'Abnormal (12 bpm or less)': '≤ 12 bpm', 'Supplemental oxygen': 'On O2',
  'Normal (above 83% predicted)': '> 83%', 'Reduced (83% or less)': '≤ 83%', 'Leg fatigue': 'Legs', 'ECG / arrhythmia': 'ECG', 'Blood pressure': 'BP',
  'Reached 85% of predicted or more': '≥ 85%', 'Below 85% of predicted': '< 85%', 'Exhausted (VE/MVV above 0.80 men, 0.75 women)': 'Exhausted',
  'No desaturation': 'None', 'Desaturation (fall of 5 or more, or below 93%)': 'Desaturation',
  'Acidemic (below 7.35)': '< 7.35', 'Alkalemic (above 7.45)': '> 7.45', 'Low (below 35)': '< 35', 'High (above 45)': '> 45', 'Low (below 22)': '< 22', 'High (above 26)': '> 26',
  'Mildly low (60–79)': '60–79', 'Hypoxemic (below 60)': '< 60', 'Below 2%': '< 2%', '2% or higher': '≥ 2%' };
const PHONE_LAB = { 'Hemoglobin': 'Hb', 'KCO (DLCO/VA)': 'KCO', 'Reported as': 'Reported', 'FEF25–75%': 'FEF25-75', 'Post-BD FEV1/FVC': 'Post ratio', 'Post-BD FEV1': 'Post FEV1', 'Post-BD FVC': 'Post FVC',
  'Response per the lab (if no post values are typed)': 'Response', 'FIF50% vs. reference': 'FIF50%', 'SVC (slow vital capacity)': 'SVC', 'Hb-corrected DLCO (if the report prints both values)': 'DLCO adj',
  'Carboxyhemoglobin': 'COHb', 'Change after bronchodilator': 'After BD', 'AX (reactance area)': 'AX', 'Bronchodilator response (per lab criteria)': 'BD resp.',
  'MIP (maximal inspiratory pressure)': 'MIP', 'MEP (maximal expiratory pressure)': 'MEP', 'SNIP (sniff nasal pressure)': 'SNIP', 'P0.1 (respiratory drive)': 'P0.1', 'Cough peak flow': 'Cough PF',
  'Effort and technique': 'Effort', 'Measured as': 'Method', 'Fall in VC from upright to supine': 'VC fall', 'Oxygen saturation on standing': 'SpO2', 'Corticosteroid therapy': 'Steroids',
  'Baseline FEV1 before the challenge': 'Baseline', 'Distance walked': 'Distance', 'Desaturation': 'Desat.', 'Heart-rate recovery at 1 minute': 'HR recov.', 'Completion': 'Ended',
  'Effort judged by the testing team': 'Effort', 'VO2 at the lactate threshold': 'VO2 at LT', 'Reason for stopping': 'Stopped', 'Peak heart rate': 'Peak HR', 'Peak O2 pulse': 'O2 pulse',
  'Ventilatory reserve (peak VE/MVV)': 'VE/MVV', 'VE/VCO2 slope or nadir': 'VE/VCO2', 'PETCO2 at the lactate threshold': 'PETCO2', 'Oxygen saturation': 'SpO2', 'Inspired oxygen': 'FiO2', 'A–a gradient (room air)': 'A–a' };
const SHORT_OPT = { 'WNL': 'WNL', 'Near LLN': 'Near LLN', 'Mild ↓': 'Mild', 'Moderate ↓': 'Moderate', 'Severe ↓': 'Severe', 'Above ULN ↑': 'High', 'Below LLN ↓': 'Low' };
const U_SHORT = { 'mL/min/mmHg': 'mL', 'mmol/min/kPa': 'SI', '% pred': '%', '% of predicted': '%', 'cmH2O': 'cmH2O', years: 'y' };
function prmLabel(mod, f, text) { return h('span', { class: 'prm-lw' }, [h('span', { class: 'prm-l', 'data-s': PHONE_LAB[text || f.label] || null, text: text || f.label }), info(glossKey(mod, f.id))]); }
/* a unit button beside a value box: tap to switch the unit for that quantity everywhere */
function unitBtn(q) {
  const u = P.UNITS[q];
  const b = h('button', { type: 'button', class: 'ubtn', 'data-unit': q, title: 'Switch unit (' + u.opts.map(o => o[1]).join(' / ') + ')', 'aria-label': u.label + ' unit: ' + P.unitLabel(S, q) + '. Tap to switch.',
    onclick: () => { const cur = P.unitOf(S, q); const i = u.opts.findIndex(o => o[0] === cur); S.units[q] = u.opts[(i + 1) % u.opts.length][0]; prefSet('pft.units.v1', S.units); sync(); } });
  widgets.push(() => { const l = P.unitLabel(S, q); b.textContent = U_SHORT[l] || l; b.title = 'Unit: ' + l + ' (tap to switch: ' + u.opts.map(o => o[1]).join(' / ') + ')'; b.setAttribute('aria-label', u.label + ' unit: ' + l + '. Tap to switch.'); });
  return b;
}
/* one value box (a num field) as a cell: input + unit; `get/set` default to the module field */
function numCell(mod, f, opts) {
  opts = opts || {};
  const get = opts.get || (() => S[mod][f.id]), set = opts.set || ((v) => { S[mod][f.id] = v; });
  const id = uid('n');
  const inp = h('input', { type: 'text', class: 'num', id: id, inputmode: 'decimal', autocomplete: 'off', placeholder: opts.ph !== undefined ? opts.ph : (f.ph || ''), 'aria-label': opts.aria || (f.label + (f.unit ? ' (' + f.unit + ')' : '')), value: get(),
    oninput: (e) => { set(e.target.value); sync(); } });
  const ut = opts.unit || f.unit;
  const unitEl = f.units ? unitBtn(f.units) : ((ut || opts.grid) ? h('span', { class: 'u', title: ut || null, text: ut ? (U_SHORT[ut] || ut) : '' }) : null);
  widgets.push(() => { const v = get(); inp.classList.toggle('bad', v !== '' && !hasNum(v)); if (document.activeElement !== inp && inp.value !== String(v)) inp.value = v; });
  return h('span', { class: 'ix-c' + (opts.cls ? ' ' + opts.cls : ''), 'data-cell': mod + '.' + f.id }, [inp, unitEl]);
}
function blankCell() { return h('span', { class: 'ix-c ph', 'aria-hidden': 'true' }, [h('span', { class: 'u' })]); }
function textCell(cls) { return h('span', { class: 'ix-c txt' + (cls ? ' ' + cls : '') }); }

/* the z-score box of a param row */
function zCell(mod, f) {
  const zid = uid('z');
  const zin = h('input', { type: 'text', class: 'num z', id: zid, inputmode: 'decimal', autocomplete: 'off', placeholder: 'z', 'aria-label': f.label + ' z-score', value: S[mod][f.id].z,
    oninput: (e) => {
      const v = e.target.value; S[mod][f.id].z = v;
      if (hasNum(v)) S[mod][f.id].c = P.res({ c: S[mod][f.id].c, z: v }, f.kind).cat;
      sync();
    } });
  widgets.push(() => { const p = S[mod][f.id]; zin.classList.toggle('bad', p.z !== '' && !hasNum(p.z)); if (document.activeElement !== zin && zin.value !== String(p.z)) zin.value = p.z; });
  return h('span', { class: 'ix-c zc', 'data-cell': mod + '.' + f.id + '.z' }, [zin]);
}

/* What the typed values imply for a category row (sel fields with `auto`): the chips show it and are locked while it applies. */
const AUTO = {
  sixDist: (f) => { const x = f.six; return (isNum(x.dist) && isNum(x.llnUse)) ? (x.dist < x.llnUse ? 'low' : 'wnl') : ''; },
  sixDesat: (f) => { const x = f.six; if (!isNum(x.sn)) return ''; if (x.sn <= 88) return 'le88'; if (isNum(x.drop)) return x.drop >= 4 ? 'fall' : 'none'; return 'none'; },
  sixHrr: (f) => { const x = f.six; return isNum(x.hrr1) ? (x.hrr1 <= 18 ? 'abn' : 'nl') : ''; },
  hb: (f) => { const d = f.dl; return isNum(d.hb) ? d.hbCatUse : ''; },
  cohb: (f) => { const d = f.dl; return isNum(d.cohb) ? (d.cohb >= 2 ? 'hi' : 'nl') : ''; },
  feno: (f) => { const v = f.feno.v; if (!isNum(v)) return ''; const lo = f.feno.child ? 20 : 25, hi = f.feno.child ? 35 : 50; return v < lo ? 'low' : (v > hi ? 'high' : 'int'); }
};
function autoCat(f) { const fn = f.auto && AUTO[f.auto]; if (!fn) return ''; try { return fn(R.facts) || ''; } catch (e) { return ''; } }

/* One row of a step: label, category buttons, then the value boxes (z, value, % predicted, prior study, post-bronchodilator).
   `ctx.columns` lists the shared columns of the step (grid steps keep every row the same width so the boxes line up);
   `ctx.priors` / `ctx.bd` add the comparison and post-bronchodilator cells. */
function indexRow(mod, f, ctx) {
  ctx = ctx || {};
  if (f.type === 'num') {   // a value on a row of its own (Details step): label | box
    const extra = textCell('note');
    if (mod === 'ctx' && f.id === 'wt') widgets.push(() => { const b = R.facts.ctx.bmi; extra.textContent = isNum(b) ? 'BMI ' + b.toFixed(1) : ''; });
    return h('div', { class: 'ix', 'data-field': mod + '.' + f.id }, [h('div', { class: 'ix-l' }, [prmLabel(mod, f)]), h('div', { class: 'ix-seg' }), h('div', { class: 'ix-vals' }, [numCell(mod, f, { aria: f.label }), extra])]);
  }
  const isParam = f.type === 'param';
  const opts = isParam ? P.KIND_OPTS[f.kind].filter(o => o[0] !== 'nm') : (f.opts[0][0] === '' && /^Not /.test(f.opts[0][1]) ? f.opts.slice(1) : f.opts);
  const blank = !isParam && f.opts[0][0] === '' && /^Not /.test(f.opts[0][1]);
  const btns = opts.map(o => h('button', { type: 'button', class: isParam ? 'sg' : 'ch', 'data-v': o[0], 'data-s': isParam ? (PHONE_OPT[o[1]] || null) : (PHONE_CH[o[1]] || null), role: isParam ? null : 'radio', 'aria-pressed': isParam ? 'false' : null, 'aria-checked': isParam ? null : 'false', text: isParam ? (SHORT_OPT[o[1]] || o[1]) : o[1], 'aria-label': isParam && SHORT_OPT[o[1]] && SHORT_OPT[o[1]] !== o[1] ? o[1] : null,
    onclick: () => {
      if (isParam) { const cur = S[mod][f.id]; S[mod][f.id] = (cur.c === o[0] && cur.z === '') ? { c: 'nm', z: '' } : { c: o[0], z: '' }; }
      else { const cur = S[mod][f.id]; S[mod][f.id] = (cur === o[0] && blank) ? '' : o[0]; }
      sync();
    } }));
  const cells = [];
  const cols = ctx.columns || (f.cols ? Object.keys(f.cols) : []);
  if (isParam && (!ctx.columns || ctx.columns.indexOf('z') >= 0)) cells.push(zCell(mod, f));
  else if (ctx.columns && ctx.columns.indexOf('z') >= 0) cells.push(blankCell());
  cols.filter(k => k !== 'z').forEach(k => {
    const nid = f.cols && f.cols[k];
    const nf = nid ? fieldDef(mod, nid) : null;
    if (nf && nf.type === 'num') cells.push(numCell(mod, nf, { grid: !!ctx.columns, ph: nf.ph || (ctx.columns ? '' : nf.label.replace(/^.*?\b(rest|nadir|peak|1 min|flow|min)\b.*$/, '$1')) }));
    else if (ctx.columns) cells.push(blankCell());
  });
  // prior studies: the same quantities for each earlier study
  if (ctx.noVals) cells.length = 0;
  if (ctx.priors && ctx.priors.length && !ctx.noVals) {
    const pr = PRIOR_MAP[mod], defs = (pr && pr.fields[f.id]) || [];
    ctx.priors.forEach(p => {
      defs.forEach(d => { const pf = P.PRIOR_FIELDS.filter(x => x.id === d[0])[0]; cells.push(numCell('prior', { id: d[0], label: 'Prior ' + (pf ? pf.label : d[0]), unit: d[1] === 'walk' || d[1] === 'dlco' ? '' : d[1], units: d[1] === 'walk' || d[1] === 'dlco' ? d[1] : null }, { get: () => p[d[0]], set: (v) => { p[d[0]] = v; }, cls: 'pri', grid: true })); });
      for (let i = defs.length; i < pr.n; i++) cells.push(blankCell());
    });
  }
  // post-bronchodilator: the post value and the change as % of predicted
  if (ctx.bd && !ctx.noVals) {
    const bdf = { ratio: 'post_ratio_abs', fev1: 'fev1_post', fvc: 'fvc_post' }[f.id];
    if (bdf) {
      const nf = fieldDef('bd', bdf);
      cells.push(numCell('bd', nf, { cls: 'post', grid: true, ph: f.id === 'ratio' ? '0.72' : '', aria: 'Post-bronchodilator ' + f.label + (nf.unit ? ' (' + nf.unit + ')' : '') }));
      const d = textCell('delta');
      widgets.push(() => {
        const b = R.facts.bd; let t = '';
        if (f.id === 'fev1' || f.id === 'fvc') {
          const dpp = f.id === 'fev1' ? b.dF : b.dV, dml = f.id === 'fev1' ? b.dFmL : b.dVmL;
          if (isNum(dpp)) t = (dpp > 0 ? '+' : '') + dpp.toFixed(1) + '% pred';
          else if (isNum(dml)) t = (dml > 0 ? '+' : '') + Math.round(dml) + ' mL';
        } else if (isNum(b.postRatioV) && isNum(R.facts.sp.ratioV)) { const dd = (b.postRatioV - R.facts.sp.ratioV) * 100; t = (dd > 0 ? '+' : '') + dd.toFixed(0) + ' pts'; }
        d.textContent = t; d.classList.toggle('sig', /% pred/.test(t) && parseFloat(t) > 10);
      });
      cells.push(d);
    } else { cells.push(blankCell()); cells.push(blankCell()); }
  }
  const autoTag = h('span', { class: 'auto-tag', hidden: true, text: 'from the values' });
  const row = h('div', { class: 'ix' + (f.more ? ' more' : ''), 'data-field': mod + '.' + f.id }, [
    h('div', { class: 'ix-l' }, [prmLabel(mod, f, ctx.label), autoTag]),
    h('div', { class: 'ix-seg', role: isParam ? 'group' : 'radiogroup', 'aria-label': f.label + ' category' }, btns),
    cells.length ? h('div', { class: 'ix-vals' }, cells) : null
  ]);
  widgets.push(() => {
    if (isParam) {
      const r = P.res(S[mod][f.id], f.kind);
      btns.forEach(b => b.setAttribute('aria-pressed', String(b.getAttribute('data-v') === r.cat)));
    } else {
      const a = autoCat(f), v = a || S[mod][f.id];
      btns.forEach(b => { b.setAttribute('aria-checked', String(b.getAttribute('data-v') === v)); b.classList.toggle('auto', !!a); b.disabled = !!a; });
      autoTag.hidden = !a;
    }
    if (f.more) row.hidden = !(moreOpen[mod] || isFilled(mod, f) || (f.cols && Object.keys(f.cols).some(k => String(S[mod][f.cols[k]]) !== '')));
  });
  return row;
}
const moreOpen = {};
/* "+ More" toggle for the rows marked `more` */
function moreToggle(mod, rows, label) {
  if (!rows.length) return null;
  const b = h('button', { type: 'button', class: 'lnk more-btn', 'data-more': mod, 'aria-expanded': 'false', onclick: () => { moreOpen[mod] = !moreOpen[mod]; sync(); } });
  widgets.push(() => { const open = !!moreOpen[mod]; b.setAttribute('aria-expanded', String(open)); b.textContent = open ? '− Fewer' : '+ ' + (label || 'More') + ' (' + rows.map(f => f.label.replace(/ \(.*$/, '')).join(', ') + ')'; });
  return h('div', { class: 'ix-more' }, [b]);
}
/* header row of a grid step: the column titles above the value boxes */
function gridHead(mod, ctx) {
  const cells = [];
  const hd = (text, cls, unit) => h('span', { class: 'ix-c hd' + (cls ? ' ' + cls : ''), text: text }, unit ? [h('span', { class: 'u' })] : null);   // the empty unit span keeps the header cell as wide as the boxes below it
  (ctx.columns || []).forEach(k => cells.push(k === 'z' ? h('span', { class: 'ix-c hd zc', text: 'z', title: 'z-score' }) : hd(ctx.colLabels[k] || k, '', true)));
  // one box per prior study: its label and date sit in the column header
  if (ctx.priors) ctx.priors.forEach((p, i) => {
    const sub = h('span', { class: 'hd-sub' });
    widgets.push(() => { sub.textContent = p.date ? dateShort(p.date) : 'no date'; });
    cells.push(h('span', { class: 'ix-c hd pri two', 'data-prior-hd': String(i + 1) }, [h('span', { text: ctx.priors.length > 1 ? 'Prior ' + (i + 1) : 'Prior' }), sub, h('span', { class: 'u' })]));
  });
  if (ctx.bd) { cells.push(hd('Post-BD', 'post', true)); cells.push(h('span', { class: 'ix-c hd txt', text: 'Δ' })); }
  const head = h('div', { class: 'ix ix-head' }, [h('div', { class: 'ix-l' }), h('div', { class: 'ix-seg' }), h('div', { class: 'ix-vals' }, cells)]);
  if (!ctx.priors) return head;
  // a strip above the grid with the date of each prior study (shared by every test that has comparable indices)
  const n = ctx.priors.length;
  const chips = [h('span', { class: 'pr-head cur' }, [h('span', { class: 'pr-hl', text: 'This study' }), h('span', { class: 'fine', text: S.ctx.date ? dateShort(S.ctx.date) : 'date at the top of the page' })])];
  ctx.priors.forEach((p, i) => chips.push(priorHeadCell(p, i, n)));
  return [h('div', { class: 'pr-dates', 'data-prior-dates': mod }, chips), head];
}
/* how many value boxes a grid row carries; past four the boxes go on a line of their own under the buttons */
function gridCells(mod, ctx) { return (ctx.columns ? ctx.columns.length : 0) + (ctx.priors ? ctx.priors.length * PRIOR_MAP[mod].n : 0) + (ctx.bd ? 2 : 0); }

function numField(mod, f) {
  const id = uid('n');
  const inp = h('input', { type: 'text', class: 'num', id: id, inputmode: 'decimal', autocomplete: 'off', placeholder: f.ph || '', value: S[mod][f.id],
    oninput: (e) => { S[mod][f.id] = e.target.value; sync(); } });
  const unitEl = f.units ? unitBtn(f.units) : (f.unit ? h('span', { class: 'unit', text: f.unit }) : null);
  const extra = h('span', { class: 'fine fld-extra' });
  widgets.push(() => {
    const v = S[mod][f.id]; inp.classList.toggle('bad', v !== '' && !hasNum(v)); if (document.activeElement !== inp && inp.value !== String(v)) inp.value = v;
    if (mod === 'ctx' && f.id === 'wt') { const b = R.facts.ctx.bmi; extra.textContent = isNum(b) ? 'BMI ' + b.toFixed(1) : ''; }
  });
  return h('div', { class: 'fld', 'data-field': mod + '.' + f.id }, [
    h('div', { class: 'lab-row' }, [h('label', { for: id, text: f.label }), info(glossKey(mod, f.id))]),
    h('div', { class: 'inwrap' }, [inp, unitEl, extra])
  ]);
}
/* A "sel" field is shown as a row of tap buttons. A leading "Not …" option is not drawn: nothing pressed means not entered,
   and tapping the pressed button again clears it. */
function choiceRow(mod, f) {
  const blank = f.opts[0][0] === '' && /^Not /.test(f.opts[0][1]);
  const shown = blank ? f.opts.slice(1) : f.opts;
  const stack = !!f.stack || shown.reduce((m, o) => Math.max(m, o[1].length), 0) > 34;
  const btns = shown.map(o => h('button', { type: 'button', class: 'ch', role: 'radio', 'data-v': o[0], 'aria-checked': 'false', text: o[1],
    onclick: () => { const cur = S[mod][f.id]; S[mod][f.id] = (cur === o[0] && blank) ? '' : o[0]; sync(); } }));
  widgets.push(() => btns.forEach(b => b.setAttribute('aria-checked', String(b.getAttribute('data-v') === S[mod][f.id]))));
  return h('div', { class: 'prm ch-row', 'data-field': mod + '.' + f.id }, [
    h('div', { class: 'prm-top' }, [prmLabel(mod, f)]),
    h('div', { class: 'seg' + (stack ? ' stack' : ''), role: 'radiogroup', 'aria-label': f.label }, btns)
  ]);
}
function multiField(mod, f) {
  const chips = {};
  const count = h('span', { class: 'hint' });
  const blocks = f.groups.map(g => h('div', { class: 'chip-group' }, [
    h('h4', { text: g.title }),
    h('div', { class: 'chips' }, g.opts.map(o => {
      const b = h('button', { type: 'button', class: 'cp', 'aria-pressed': 'false', 'data-v': o[0], text: o[1],
        onclick: () => { const a = S[mod][f.id], i = a.indexOf(o[0]); if (i >= 0) a.splice(i, 1); else a.push(o[0]); sync(); } });
      chips[o[0]] = b; return b;
    }))
  ]));
  widgets.push(() => {
    const a = S[mod][f.id];
    Object.keys(chips).forEach(k => chips[k].setAttribute('aria-pressed', String(a.indexOf(k) >= 0)));
    const n = a.filter(k => chips[k]).length;
    count.textContent = n ? n + ' selected' : 'none selected';
  });
  return h('div', { class: 'prm multi', 'data-field': mod + '.' + f.id }, [h('div', { class: 'prm-top' }, [prmLabel(mod, f), count]), blocks]);
}
function chkField(mod, f) {
  const id = uid('c');
  return h('div', { class: 'chkrow', 'data-field': mod + '.' + f.id }, [
    h('input', { type: 'checkbox', id: id, checked: !!S[mod][f.id], onchange: (e) => { S[mod][f.id] = e.target.checked; sync(); } }),
    h('label', { for: id, text: f.label })
  ]);
}
function txtField(mod, f, type) {
  const id = uid('t');
  return h('div', { class: 'fld' + (type === 'date' ? '' : ' wide'), 'data-field': mod + '.' + f.id }, [
    h('label', { for: id, text: f.label }),
    h('input', { type: type === 'date' ? 'date' : 'text', id: id, autocomplete: 'off', placeholder: f.ph || '', value: S[mod][f.id],
      oninput: (e) => { S[mod][f.id] = e.target.value; sync(); } })
  ]);
}

/* ------------------------------------------- typical flow–volume loops (gallery) */
const SVGNS = 'http://www.w3.org/2000/svg';
function sv(tag, a) { const el = document.createElementNS(SVGNS, tag); Object.keys(a || {}).forEach(k => el.setAttribute(k, a[k])); return el; }
/* All shapes share one frame: volume left to right (0 = TLC), flow up = expiration, down = inspiration, zero flow at y = 44. */
function sawExp() {
  let d = 'M10 44 C12 26 17 8 26 6'; const n = 14;
  for (let k = 1; k <= n; k++) { const t = k / n, x = 26 + 78 * t, y = 6 + 38 * t + (k < n ? (k % 2 ? -3.4 : 3.4) : 0); d += ' L' + x.toFixed(1) + ' ' + y.toFixed(1); }
  return d;
}
const LOOP_NORM = { e: 'M10 44 C12 26 17 8 26 6 L104 44', i: 'M104 44 C102 76 14 76 10 44' };
const LOOP_SHAPE = {
  normal:   LOOP_NORM,
  concave:  { e: 'M10 44 C12 30 17 14 26 12 Q 40 38 104 44', i: LOOP_NORM.i },
  sevobs:   { e: 'M10 44 C12 40 17 32 24 31 Q 30 41 48 42.5 Q 72 43.5 100 44', i: 'M100 44 C98 74 14 74 10 44' },
  convex:   { e: 'M10 44 C12 26 16 8 24 6 Q 58 8 72 44', i: 'M72 44 C70 74 16 74 10 44' },
  effort:   { e: 'M10 44 C16 38 24 28 34 24 C42 20 48 26 54 28 L62 30 L68 35 L80 38 L104 44', i: 'M104 44 C100 62 86 68 70 64 C56 60 44 70 30 62 C20 57 12 52 10 44' },
  slow:     { e: 'M10 44 C22 42 34 34 44 26 C50 21 58 21 64 25 L104 44', i: LOOP_NORM.i },
  weak:     { e: 'M10 44 C16 38 24 26 34 22 L104 44', i: 'M104 44 C102 60 20 60 10 44' },
  expflat:  { e: 'M10 44 C12 28 16 21 22 20 L64 20 Q 72 20 78 30 L104 44', i: LOOP_NORM.i },
  inspflat: { e: LOOP_NORM.e, i: 'M104 44 C102 58 98 64 88 64 L36 64 C24 64 12 56 10 44' },
  bothflat: { e: 'M10 44 C12 28 16 21 22 20 L84 20 L104 44', i: 'M104 44 C102 58 98 64 88 64 L36 64 C24 64 12 56 10 44' },
  saw:      { e: sawExp(), i: LOOP_NORM.i },
  unilat:   { e: 'M10 44 C12 26 17 12 24 10 L46 30 C54 24 66 24 76 30 L104 44', i: LOOP_NORM.i },
  cough:    { e: 'M10 44 C12 28 17 12 25 10 L31 28 L35 4 L40 26 L104 44', i: LOOP_NORM.i },
  early:    { e: 'M10 44 C12 26 17 8 26 6 L62 24 L62 44', i: 'M62 44 C60 74 18 74 10 44' }
};
function loopSvg(key) {
  const sh = LOOP_SHAPE[key] || LOOP_NORM;
  const svg = sv('svg', { viewBox: '0 0 120 84', class: 'lp', 'aria-hidden': 'true', focusable: 'false' });
  svg.appendChild(sv('line', { x1: '6', y1: '44', x2: '114', y2: '44', class: 'lp-ax' }));
  if (key !== 'normal') ['e', 'i'].forEach(k => svg.appendChild(sv('path', { d: LOOP_NORM[k], class: 'lp-ref', fill: 'none' })));
  ['e', 'i'].forEach(k => svg.appendChild(sv('path', { d: sh[k], class: 'lp-cur', fill: 'none' })));
  return svg;
}
function loopLegend() {
  const svg = sv('svg', { viewBox: '0 0 400 232', class: 'lp-big', role: 'img', 'aria-label': 'Labelled normal flow–volume loop: expiratory limb above the axis with the peak flow early, inspiratory limb below' });
  const T = (x, y, txt, cls, anchor) => { const t = sv('text', { x: x, y: y, class: 'lp-t' + (cls ? ' ' + cls : ''), 'text-anchor': anchor || 'start' }); t.textContent = txt; svg.appendChild(t); };
  svg.appendChild(sv('line', { x1: '40', y1: '120', x2: '362', y2: '120', class: 'lp-ax' }));
  svg.appendChild(sv('path', { d: 'M70 120 C74 78 86 30 112 26 L330 120', class: 'lp-cur', fill: 'none' }));
  svg.appendChild(sv('path', { d: 'M330 120 C324 205 76 205 70 120', class: 'lp-cur', fill: 'none' }));
  [[112, 26], [200, 64], [200, 184]].forEach(p => svg.appendChild(sv('circle', { cx: p[0], cy: p[1], r: '4', class: 'lp-dot' })));
  T(124, 24, 'PEF: sharp peak early in expiration'); T(212, 58, 'FEF50: mid-volume flow'); T(200, 208, 'FIF50: mid-volume inspiratory flow', '', 'middle');
  T(62, 112, 'TLC', 'm', 'end'); T(338, 112, 'RV', 'm');
  T(6, 14, 'Flow ↑ expiration', 'm'); T(6, 226, 'Flow ↓ inspiration', 'm'); T(394, 226, 'Volume exhaled →', 'm', 'end');
  return svg;
}
function loopGallery(mod, f) {
  const tiles = {};
  P.LOOPS.forEach(l => {
    tiles[l[0]] = h('button', { type: 'button', class: 'lp-tile', role: 'radio', 'aria-checked': 'false', 'data-loop': l[0],
      onclick: () => { S[mod][f.id] = (S[mod][f.id] === l[0]) ? '' : l[0]; sync(); } },
      [loopSvg(l[0]), h('span', { class: 'lp-name', text: l[1] }), h('span', { class: 'lp-cap', text: l[2] })]);
  });
  widgets.push(() => Object.keys(tiles).forEach(k => tiles[k].setAttribute('aria-checked', String(S[mod][f.id] === k))));
  return h('div', { class: 'prm lp-wrap', 'data-field': mod + '.' + f.id }, [
    h('p', { class: 'fine', text: 'Flow is plotted against volume: expiration is above the line (reading left to right), inspiration below. Each tile draws the pattern as a solid line over a dashed typical normal loop. Hold the lab’s tracing next to these and tap the closest match; tap it again to clear.' }),
    h('details', { class: 'plain lp-how' }, [h('summary', { text: 'How to read a loop (labelled normal example)' }), loopLegend()]),
    h('div', { class: 'lp-grid', role: 'radiogroup', 'aria-label': 'Flow–volume loop shape' }, P.LOOPS.map(l => tiles[l[0]]))
  ]);
}

function fieldEl(mod, f) {
  if (f.type === 'param') return indexRow(mod, f);
  if (f.type === 'num') return numField(mod, f);
  if (f.type === 'sel') return f.ui === 'loop' ? loopGallery(mod, f) : (f.cols ? indexRow(mod, f) : choiceRow(mod, f));
  if (f.type === 'multi') return multiField(mod, f);
  if (f.type === 'chk') return chkField(mod, f);
  if (f.type === 'date') return txtField(mod, f, 'date');
  return txtField(mod, f, 'txt');
}
/* a group of a step: the index rows (grid), a fold, an optional typing block, or plain fields */
function groupEl(mod, g, ctx) {
  if (g.legacy) return null;
  ctx = ctx || {};
  if (g.inline) {
    // value boxes not drawn inside any row are offered under "+ More values"
    const used = inlineIds(mod);
    const rest = g.fields.filter(f => !used[f.id]);
    if (!rest.length) return null;
    const fields = h('div', { class: 'fields' }, rest.map(f => fieldEl(mod, f)));
    const tag = h('span', { class: 'tag' });
    const el = h('details', { class: 'optgrp fold', 'data-group': 'values', open: rest.some(f => isFilled(mod, f)) }, [h('summary', {}, [h('span', { class: 't', text: 'More values' }), tag]), fields]);
    widgets.push(() => { const n = rest.filter(f => isFilled(mod, f)).length; tag.textContent = n ? n + ' entered' : ''; tag.hidden = !n; });
    return el;
  }
  if (g.rows) {
    const rows = g.fields.map(f => (f.type === 'num' || f.type === 'param' || (f.type === 'sel' && !f.ui)) ? indexRow(mod, f, { columns: null }) : fieldEl(mod, f));
    return h('section', { class: 'grp ixg rows' }, [h('div', { class: 'grp-head' }, [h('h3', { text: g.title })]), rows]);
  }
  const fields = h('div', { class: 'fields' }, g.fields.map(f => fieldEl(mod, f)));
  let el;
  if (g.opt) {
    const isEq = mod === 'ctx' && /^Reference equations/.test(g.title);
    const tag = h('span', { class: 'tag' });
    el = h('details', { class: 'optgrp' + (isEq ? ' eq' : ''), 'data-group': isEq ? 'equations' : null, open: g.fields.some(f => isFilled(mod, f)) }, [
      h('summary', {}, [h('span', { class: 't', text: isEq ? 'Reference equations' : g.title }), tag]),
      isEq ? h('p', { class: 'fine', text: 'The z-scores come from the lab report; these choices record which reference set the lab used and set the maximal-heart-rate and A–a formulas. The recommended option is already selected in each row.' }) : null,
      fields
    ]);
    widgets.push(() => {
      const n = g.fields.filter(f => isFilled(mod, f)).length;
      if (isEq) { tag.textContent = n ? n + ' changed from the recommended set' : 'recommended set selected'; tag.classList.toggle('chg', n > 0); }
      else { tag.textContent = n ? n + ' entered' : ''; tag.hidden = !n; }
    });
  } else if (g.fold) {
    const tag = h('span', { class: 'tag' });
    el = h('details', { class: 'optgrp fold', 'data-group': g.title.toLowerCase().replace(/[^a-z]+/g, '-'), open: g.fields.some(f => isFilled(mod, f)) }, [h('summary', {}, [h('span', { class: 't', text: g.title }), tag]), fields]);
    widgets.push(() => { const n = g.fields.filter(f => isFilled(mod, f)).length; tag.textContent = n ? n + ' entered' : ''; tag.hidden = !n; });
  } else {
    const head = h('div', { class: 'grp-head' }, [h('h3', { text: g.title })]);
    if (g.quick) {
      const names = g.quick.map(id => g.fields.filter(f => f.id === id)[0].label).join(', ');
      head.appendChild(h('button', { type: 'button', class: 'btn sm quiet quick', text: 'Unselected = normal', title: 'Marks ' + names + ' as within normal limits wherever nothing is selected yet',
        onclick: () => { g.quick.forEach(id => { const p = S[mod][id]; if (p.c === 'nm' && p.z === '') p.c = 'wnl'; }); sync(); } }));
    }
    el = h('section', { class: 'grp' }, [head, fields]);
  }
  if (g.when) widgets.push(() => { el.hidden = g.when.is.indexOf(S[mod][g.when.f]) < 0; });
  return el;
}
function stepHead(title, intro, src, gkey, keepIntro) {
  return h('div', { class: 'step-head' }, [h('div', { class: 'sh-title' }, [h('h2', { text: title }), gkey ? info(gkey) : null]), keepIntro && intro ? h('p', { class: 'intro', text: intro }) : null]);
}
/* Pattern-triggered prompts for this step: one line each, with a button that reveals or focuses the field (or adds the test). */
function promptStrip(mod) {
  const box = h('div', { class: 'prompts', 'data-prompts': mod });
  widgets.push(() => {
    const list = (R.prompts || []).filter(p => p.mod === mod);
    box.textContent = ''; box.hidden = !list.length;
    list.forEach(p => box.appendChild(h('div', { class: 'prompt', 'data-prompt': p.id }, [
      h('span', { class: 'prompt-t', text: p.text }),
      p.test ? h('button', { type: 'button', class: 'btn sm', text: 'Add ' + (SHORT[p.test] || p.test), onclick: () => { S.tests[p.test] = true; sync(); toast((SHORT[p.test] || p.test) + ' added as a step'); } }) :
      (p.field ? h('button', { type: 'button', class: 'btn sm', text: p.field === 'bd' ? 'Bronchodilator' : 'Show', onclick: () => revealField(mod, p.field) }) : null)
    ])));
  });
  return box;
}
function revealField(mod, id) {
  if (id === 'bd') { S.tests.bd = true; render(); const el = document.querySelector('[data-cell="bd.fev1_post"] input'); if (el) el.focus(); return; }
  const f = fieldDef(mod, id);
  if (f && f.more) { moreOpen[mod] = true; sync(); }
  // a prompt for a number (a hemoglobin, a % predicted): open the value boxes of the section and go to that box
  const pt = ((R.prompts || []).filter(p => p.mod === mod && p.field === id)[0] || {}).text || '';
  if (f && f.cols && gridFields(mod).indexOf(f) >= 0 && ((f.type === 'sel' && f.auto) || /% predicted/.test(pt))) {
    if (!valsShown(mod)) { valsOpen[mod] = true; render(); }
    const cid = f.cols.pct && /% predicted/.test(pt) ? f.cols.pct : (f.cols.val || f.cols.pct);
    const cell = document.querySelector('[data-cell="' + mod + '.' + cid + '"] input');
    if (cell) { const det = cell.closest('details'); if (det) det.open = true; cell.scrollIntoView({ block: 'center' }); cell.focus({ preventScroll: true }); const tr = cell.closest('tr'); if (tr) { tr.classList.add('flash'); setTimeout(() => tr.classList.remove('flash'), 1600); } return; }
  }
  const el = document.querySelector('[data-field="' + mod + '.' + id + '"]');
  if (el) {
    const det = el.closest('details'); if (det) det.open = true;
    el.scrollIntoView({ block: 'center' }); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1600);
    const inp = el.querySelector('input, button'); if (inp) inp.focus({ preventScroll: true });
  }
}

/* ------------------------------------------------------------- step: tests */
const ZKEY = [['s', 'Sev', 1, '< −4.0'], ['m', 'Mod', 1.5, '−4.0 to −2.5'], ['l', 'Mild', 0.855, '−2.5 to −1.645'], ['n', 'Normal', 3.29, '−1.645 to +1.645'], ['h', 'High', 1.855, '> +1.645']];
function zKey() {
  const lo = -5, hi = 3.5, span = hi - lo;
  const pos = (z) => ((z - lo) / span * 100).toFixed(2) + '%';
  const bar = h('div', { class: 'zbar', role: 'img', 'aria-label': 'z-score scale: severe below −4, moderate −4 to −2.5, mild −2.5 to −1.645, normal −1.645 to +1.645, above ULN over +1.645' },
    ZKEY.map(k => h('span', { class: k[0], style: 'flex:' + k[2] + ' 1 0', title: k[3], text: k[1] })));
  const tick = (z, label, row) => h('span', { class: 't ' + row, style: 'left:' + pos(z), text: label });
  return h('div', { class: 'zkey' }, [bar, h('div', { class: 'zticks' }, [tick(-4, '−4', 'a'), tick(-2.5, '−2.5', 'a'), tick(-1.645, 'LLN −1.645', 'b'), tick(1.645, 'ULN +1.645', 'b')]),
    h('p', { class: 'fine' }, ['Bands follow ERS/ATS 2022.', info('severity'), ' Typing a z-score always overrides the category buttons.'])]);
}
/* quick sets: the built-in ones until the user edits them; then the user's own list (kept in this browser) */
const QS_KEY = 'pft.quicksets.v1';
function quickSets() {
  const v = prefGet(QS_KEY);
  if (Array.isArray(v)) return v.filter(q => q && typeof q.name === 'string' && Array.isArray(q.tests)).map(q => ({ name: q.name.slice(0, 48), tests: q.tests.filter(t => P.TESTS.some(x => x.key === t)) }));
  return P.PRESETS.map(p => ({ name: p.name, tests: p.tests.slice() }));
}
function saveQuickSets(list) { prefSet(QS_KEY, list); }
let qsEdit = false;
/* Quick sets as a dropdown (plus an editor), and one tap-chip per test: a ticked test is a section on the page. */
function testPicker() {
  const shown = P.TESTS.filter(t => !t.hidden);
  const sel = h('select', { id: 'qs', 'aria-label': 'Quick sets', onchange: (e) => {
    const v = e.target.value; if (v === '') return;
    if (v === '__edit') { qsEdit = !qsEdit; paintQs(); e.target.value = ''; return; }
    const q = quickSets()[+v]; if (q) { Object.keys(S.tests).forEach(k => { S.tests[k] = q.tests.indexOf(k) >= 0; }); render(); }
  } });
  const edBox = h('div', { class: 'qs-editbox', hidden: true });
  const selectedTests = () => Object.keys(S.tests).filter(k => S.tests[k]);
  function paintQs() {
    const list = quickSets();
    sel.textContent = '';
    sel.appendChild(h('option', { value: '', text: 'Quick set…' }));
    list.forEach((q, i) => sel.appendChild(h('option', { value: String(i), text: q.name, title: q.tests.map(k => SHORT[k] || k).join(', ') })));
    sel.appendChild(h('option', { value: '__edit', text: qsEdit ? 'Close the editor' : 'Edit quick sets…' }));
    sel.value = '';
    edBox.hidden = !qsEdit; edBox.textContent = '';
    if (!qsEdit) return;
    const ed = h('div', { class: 'qs-edit', 'data-quicksets': '1' });
    list.forEach((q, i) => {
      const nameIn = h('input', { type: 'text', value: q.name, 'aria-label': 'Quick set name', maxlength: '48', oninput: (e) => { const l = quickSets(); l[i].name = e.target.value; saveQuickSets(l); } });
      ed.appendChild(h('div', { class: 'qs-row', 'data-qs-row': q.name }, [
        nameIn,
        h('span', { class: 'fine qs-tests', text: q.tests.map(k => SHORT[k] || k).join(', ') || 'no tests' }),
        h('span', { class: 'qs-acts' }, [
          h('button', { type: 'button', class: 'btn sm quiet', text: 'Set to current selection', title: 'Replace this quick set\'s tests with the tests ticked here', onclick: () => { const l = quickSets(); l[i].tests = selectedTests(); saveQuickSets(l); paintQs(); toast('Quick set updated'); } }),
          h('button', { type: 'button', class: 'btn sm quiet danger', text: 'Delete', onclick: () => { const l = quickSets(); l.splice(i, 1); saveQuickSets(l); paintQs(); } })
        ])
      ]));
    });
    const newName = h('input', { type: 'text', placeholder: 'Name for the current selection', 'aria-label': 'New quick set name', maxlength: '48' });
    ed.appendChild(h('div', { class: 'qs-row qs-new' }, [newName, h('button', { type: 'button', class: 'btn sm', 'data-qs-add': '1', text: '+ Save current selection', onclick: () => {
      const nm = newName.value.trim(); const ts = selectedTests();
      if (!nm) { toast('Give the quick set a name'); newName.focus(); return; }
      if (!ts.length) { toast('Tick the tests first'); return; }
      const l = quickSets(); l.push({ name: nm, tests: ts }); saveQuickSets(l); newName.value = ''; paintQs(); toast('Quick set saved');
    } })]));
    ed.appendChild(h('div', { class: 'qs-row' }, [
      h('button', { type: 'button', class: 'lnk', 'data-qs-reset': '1', text: 'Restore the built-in quick sets', onclick: () => { saveQuickSets(P.PRESETS.map(p => ({ name: p.name, tests: p.tests.slice() }))); paintQs(); } }),
      h('button', { type: 'button', class: 'lnk', 'data-qs-done': '1', text: 'Done', onclick: () => { qsEdit = false; paintQs(); } })
    ]));
    edBox.appendChild(ed);
  }
  paintQs();
  const chips = {}, defs = defaultTests();
  // chips: the default tests, plus any other test that is on the page right now
  const chipRow = h('div', { class: 'tchips' }, shown.filter(t => defs.indexOf(t.key) >= 0 || S.tests[t.key]).map(t => {
    const b = h('button', { type: 'button', class: 'tchip', 'data-test': t.key, 'aria-pressed': 'false', title: t.desc, text: SHORT[t.key] || t.name,
      onclick: () => { S.tests[t.key] = !S.tests[t.key]; render(); if (S.tests[t.key]) { const el = document.getElementById('sec-' + t.key); if (el && el.scrollIntoView) el.scrollIntoView({ block: 'start' }); } } });
    chips[t.key] = b; return b;
  }));
  // "Additional studies": every test, with a tick to put it on the page and a tick to make it a default chip
  const more = h('details', { class: 'slim more-tests', 'data-more-tests': '1' }, [
    h('summary', {}, [h('span', { class: 't', text: 'Additional studies' })]),
    h('div', { class: 'mt-list' }, [
      h('div', { class: 'mt-row mt-head' }, [h('span', { text: 'Test' }), h('span', { text: 'On page' }), h('span', { text: 'Default' })]),
      shown.map(t => {
        const onId = uid('mt'), dfId = uid('md');
        const on = h('input', { type: 'checkbox', id: onId, 'data-test-on': t.key, checked: !!S.tests[t.key], onchange: (e) => { S.tests[t.key] = e.target.checked; render(); } });
        const df = h('input', { type: 'checkbox', id: dfId, 'data-test-default': t.key, checked: defs.indexOf(t.key) >= 0, onchange: (e) => { const l = defaultTests().filter(k => k !== t.key); if (e.target.checked) l.push(t.key); saveDefaultTests(P.TESTS.filter(x => l.indexOf(x.key) >= 0).map(x => x.key)); render(); } });
        return h('div', { class: 'mt-row' }, [h('label', { for: onId, text: t.name, title: t.desc }), on, df]);
      })
    ])
  ]);
  const count = h('span', { class: 'fine count' });
  widgets.push(() => {
    let n = 0;
    shown.forEach(t => { if (chips[t.key]) chips[t.key].setAttribute('aria-pressed', String(!!S.tests[t.key])); if (S.tests[t.key]) n++; });
    count.textContent = n ? plural(n, 'test') + ' on the page' : '';
  });
  return h('div', { class: 'tests-row', 'data-tests': '1' }, [
    h('div', { class: 'tests-head' }, [h('span', { class: 'lab', text: 'Tests' }), chipRow, more, sel, count]),
    edBox
  ]);
}
function methodNote() {
  const li = (t) => h('li', { text: t });
  return h('details', { class: 'method' }, [h('summary', { text: 'Method and sources' }), h('div', { class: 'mbody' }, [
    h('p', { text: 'Reading order follows ERS/ATS 2022 (z-scores and the lower limit of normal, not fixed % cut-offs):' }),
    h('ul', {}, [
      li('FEV1/FVC against the LLN. If low, FEV1 z-score grades the obstruction; FVC points to other pathology.'),
      li('TLC for restriction or hyperinflation; RV and RV/TLC for air trapping.'),
      li('DLCO stratified by z-score and read with VA and KCO; hemoglobin noted.'),
      li('Bronchodilator response: change > 10% of the predicted value in FEV1 and/or FVC.'),
      li('Prior studies: % change and annualised change, with the ≥ 15% (ATS/ERS) and ≥ 8%/yr (rapid decline) markers.')
    ]),
    h('p', { text: 'Phrases and codes follow Annals ATS 2025 (S, V, D codes); spirometry grades follow ATS/ERS 2019; muscle strength, challenge, 6MWT and CPET follow Kaminsky 2018; isolated low RV follows Owens 1987.' }),
    h('p', { text: 'Reference equations: the recommended set is preselected (GLI Global race-neutral spirometry per ATS 2023; GLI-2021 volumes; GLI-2017 DLCO; Tanaka maximal heart rate). Predicted values are not computed here: the z-scores or categories come from the lab report, and the selection records which set produced them.' }),
    h('p', { text: 'Outside the supplied documents: postural VC fall bands, cough peak flow, FeNO cut-points (ATS 2011), ILD progression criteria (ATS/ERS/JRS/ALAT 2022), the typical-loop gallery (descriptive teaching shapes). Oscillometry is categorical.' })
  ])]);
}

/* ------------------------------------------------------------ the top of the page */
/* Patient details in one strip, the indications as a dropdown, the tests, and a settings fold. */
const PS_SHORT = { Male: 'M', Female: 'F' };
/* A date is typed as numbers in a small box (12/27/2026; 122726 and 2026-12-27 are taken too). The device's own calendar is
   behind the small button beside it, as an invisible date input laid over the icon: a tap opens it on a phone. */
function dateParse(t) {
  t = String(t || '').trim(); let m, y, mo, d;
  if ((m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(t))) { y = +m[1]; mo = +m[2]; d = +m[3]; }
  else if ((m = /^(\d{1,2})[\/\-. ](\d{1,2})[\/\-. ](\d{4}|\d{2})$/.exec(t)) || (m = /^(\d{2})(\d{2})(\d{4}|\d{2})$/.exec(t))) { mo = +m[1]; d = +m[2]; y = +m[3]; if (y < 100) y += 2000; }
  else return null;
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (y < 1900 || y > 2100 || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  return y + '-' + String(mo).padStart(2, '0') + '-' + String(d).padStart(2, '0');
}
function dateBox(get, set, aria, natAttrs) {
  const show = () => (get() ? dateShort(get()) : '');
  const txt = h('input', { type: 'text', class: 'num db-t', inputmode: 'numeric', autocomplete: 'off', placeholder: 'm/d/yyyy', maxlength: '10', 'aria-label': aria + ', month/day/year', 'data-date-text': '1', value: show(),
    oninput: (e) => { const v = e.target.value; if (e.inputType !== 'deleteContentBackward' && (/^\d{2}$/.test(v) || /^\d{1,2}\/\d{2}$/.test(v))) e.target.value = v + '/'; },
    onchange: (e) => { const v = e.target.value.trim(); if (v === '') set(''); else { const iso = dateParse(v); if (iso) set(iso); } e.target.value = show(); } });
  const nat = h('input', Object.assign({ type: 'date', class: 'db-n', 'aria-label': aria, tabindex: '-1', value: get() }, natAttrs || {}, { oninput: (e) => { set(e.target.value); }, onclick: () => { try { if (nat.showPicker) nat.showPicker(); } catch (e) { /* the browser opens its own */ } } }));
  widgets.push(() => { if (document.activeElement !== nat && nat.value !== get()) nat.value = get(); if (document.activeElement !== txt && txt.value !== show()) txt.value = show(); });
  const ic = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); ic.setAttribute('viewBox', '0 0 24 24'); ic.setAttribute('aria-hidden', 'true'); ic.innerHTML = '<rect x="3.5" y="5" width="17" height="15" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3.5 10h17M8 3v4M16 3v4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>';
  return h('span', { class: 'db', 'data-date-box': '1' }, [txt, h('span', { class: 'db-c', title: 'Pick from a calendar' }, [ic, nat])]);
}
function patientStrip() {
  const m = P.SCHEMA.ctx, g = m.groups.filter(x => x.title === 'Patient')[0];
  const cells = g.fields.map(f => {
    if (f.type === 'num') {
      const extra = textCell('note');
      if (f.id === 'wt') widgets.push(() => { const bm = R.facts.ctx.bmi; extra.textContent = isNum(bm) ? 'BMI ' + bm.toFixed(1) : ''; });
      return h('div', { class: 'ps-cell', 'data-field': 'ctx.' + f.id }, [h('span', { class: 'ps-l' }, [f.label, info(glossKey('ctx', f.id))]), h('div', { class: 'ix-vals' }, [numCell('ctx', f, { aria: f.label }), extra])]);
    }
    const blank = f.opts[0][0] === '';
    const btns = (blank ? f.opts.slice(1) : f.opts).map(o => h('button', { type: 'button', class: 'ch sc', role: 'radio', 'data-v': o[0], 'aria-checked': 'false', text: PS_SHORT[o[1]] || o[1], 'aria-label': PS_SHORT[o[1]] ? o[1] : null, title: PS_SHORT[o[1]] ? o[1] : null,
      onclick: () => { const cur = S.ctx[f.id]; S.ctx[f.id] = (cur === o[0] && blank) ? '' : o[0]; sync(); } }));
    widgets.push(() => btns.forEach(b => b.setAttribute('aria-checked', String(b.getAttribute('data-v') === S.ctx[f.id]))));
    return h('div', { class: 'ps-cell', 'data-field': 'ctx.' + f.id }, [h('span', { class: 'ps-l', text: f.id === 'sex' ? 'Sex' : (f.id === 'smoke' ? 'Smoking' : f.label) }), h('div', { class: 'segc', role: 'radiogroup', 'aria-label': f.label }, btns)]);
  });
  const dateCell = h('div', { class: 'ps-cell ps-date', 'data-field': 'ctx.date' }, [h('span', { class: 'ps-l', text: 'Date' }), dateBox(() => S.ctx.date, (v) => { S.ctx.date = v; sync(); }, 'Date of study')]);
  // one compact row: the date first (top left), then the patient
  return h('div', { class: 'pstrip', 'data-patient': '1' }, [dateCell].concat(cells));
}
function indicationsFold() {
  const m = P.SCHEMA.ctx, g = m.groups.filter(x => x.title === 'Study')[0];
  const multi = g.fields.filter(f => f.type === 'multi')[0], other = g.fields.filter(f => f.type === 'txt')[0];
  const sum = h('span', { class: 'ind-sum' });
  const det = h('details', { class: 'slim ind', 'data-group': 'indications' }, [
    h('summary', {}, [h('span', { class: 't', text: 'Indications' }), sum]),
    h('div', { class: 'fields' }, [multiField('ctx', multi), txtField('ctx', other, 'txt')])
  ]);
  widgets.push(() => {
    const labels = R.facts.ctx.indicLabels.slice(); if (R.facts.ctx.indication) labels.push(R.facts.ctx.indication);
    sum.textContent = labels.length ? labels.join(', ') : 'none selected';
    sum.classList.toggle('on', labels.length > 0);
  });
  return det;
}
function settingsFold() {
  const m = P.SCHEMA.ctx, eq = m.groups.filter(x => /^Reference equations/.test(x.title))[0];
  const BANDS = [['0', 'Off'], ['0.25', '0.25 SD (default)'], ['0.5', '0.5 SD']];
  const bb = BANDS.map(o => h('button', { type: 'button', class: 'ch', role: 'radio', 'data-v': o[0], 'aria-checked': 'false', text: o[1], onclick: () => { S.settings.band = o[0]; sync(); } }));
  widgets.push(() => bb.forEach(b => b.setAttribute('aria-checked', String(Number(S.settings.band) === Number(b.getAttribute('data-v'))))));
  return h('details', { class: 'slim', 'data-group': 'settings' }, [h('summary', {}, [h('span', { class: 't', text: 'Settings' }), h('span', { class: 'fine', text: 'reference equations · thresholds · wording' })]), h('div', { class: 'fields' }, [
    groupEl('ctx', eq),
    serialRow(),
    h('div', { class: 'prm ch-row', 'data-field': 'settings.band' }, [
      h('div', { class: 'prm-top' }, [h('span', { class: 'prm-l', text: 'Near-LLN review flag' }), h('span', { class: 'hint', text: 'A value this close above the LLN is marked "near the LLN". It stays within normal limits; this is a local review convention, not a category' })]),
      h('div', { class: 'seg', role: 'radiogroup', 'aria-label': 'Near-LLN review flag' }, bb)
    ]),
    wordingRow()
  ])]);
}
function topCard() {
  return h('div', { class: 'card top', id: 'top' }, [
    readStrip(),
    patientStrip(),
    promptStrip('ctx'),
    testPicker(),
    promptStrip('tests'),
    h('div', { class: 'slim-row' }, [indicationsFold(), settingsFold()])
  ]);
}

/* --------------------------------------------------------------- test sections */
const secOpen = {};
function testSection(key) {
  const m = P.SCHEMA[key];
  const extra = [];
  if (key === 'fvl') extra.push(h('div', { class: 'learn-link' }, [h('button', { type: 'button', class: 'btn sm quiet', 'data-learn': 'loops', text: 'Learn: how to read a flow–volume loop and what each pattern means →', onclick: () => openLearn('loops') })]));
  if (key === 'sixmw') {
    // the calculator and the trend fold away until wanted (the calculator's result is used by the report regardless)
    const es = predCalcBlock(), tr = trendBlock();
    const esF = h('details', { class: 'optgrp fold', 'data-group': 'calc', 'data-es-fold': '1', open: !!foldOpen.calc, ontoggle: (e) => { foldOpen.calc = e.target.open; } }, [h('summary', {}, [h('span', { class: 't', text: 'Predicted 6MWD calculator (Enright & Sherrill 1998)' }), h('span', { class: 'tag es-tag' })]), es]);
    widgets.push(() => { const x = R.facts.six, t = esF.querySelector('.es-tag'); t.textContent = x.es && x.es.ok ? 'predicted ' + Math.round(x.es.pred) + ' m, LLN ' + Math.round(x.es.lln) + ' m' : ''; t.hidden = !t.textContent; });
    const hasTrend = S.trend6.list.some(r => String(r.dist || '').trim() !== '' || String(r.date || '').trim() !== '');
    extra.push(esF);
    extra.push(h('details', { class: 'optgrp fold', 'data-group': 'trend', 'data-trend': '1', open: hasTrend || !!foldOpen.trend, ontoggle: (e) => { foldOpen.trend = e.target.open; } }, [h('summary', {}, [h('span', { class: 't', text: 'Walk distance over time (earlier walks)' })]), tr]));
  }
  const ctx = { columns: m.columns ? m.columns.map(c => c[0]) : null, colLabels: {} };
  (m.columns || []).forEach(c => { ctx.colLabels[c[0]] = c[1]; });
  if (PRIOR_MAP[key] && priorShown()) ctx.priors = S.prior.list;
  if (key === 'spiro' && (S.tests.bd || P.bdEntered(S.bd))) ctx.bd = true;
  ctx.noVals = true;   // the category chips are the entry; the values live in the comparison table when it is open
  const body = [];
  m.groups.forEach((g, gi) => {
    if (g.legacy) return;
    const isGrid = !!(m.columns && gi === 0 && !g.inline && !g.fold && !g.opt);
    const isRows = !isGrid && !g.inline && !g.fold && !g.opt && !g.when && g.fields.some(f => f.type === 'param' || (f.type === 'sel' && !f.ui));
    if (isGrid || isRows) {
      const head = h('div', { class: 'grp-head' }, [h('h3', { text: g.title }), isGrid ? h('span', { class: 'grp-tools' }, [key === 'spiro' ? bdToggle() : null, PRIOR_MAP[key] ? priorTools(key) : null, valsToggle(key)]) : null]);
      const rows = g.fields.map(f => (f.type === 'param' || (f.type === 'sel' && !f.ui)) ? indexRow(key, f, isGrid ? ctx : { priors: ctx.priors }) : fieldEl(key, f));
      const moreRows = g.fields.filter(f => f.more);
      body.push(h('section', { class: 'grp ixg' + (isGrid ? ' grid' : ''), 'data-grid': key }, [head, rows, moreToggle(key, moreRows), isGrid && (ctx.priors || ctx.bd || valsShown(key)) ? compareTable(key, ctx) : null]));
    } else {
      const el = groupEl(key, g, ctx); if (el) body.push(el);
    }
  });
  const bd = key === 'spiro' ? bdBlock(ctx) : null;
  const allFolds = body.filter(x => x.tagName === 'DETAILS'), mains = body.filter(x => x.tagName !== 'DETAILS');
  // the test-quality fold sits under the title as one slim line; the other folds stay at the foot
  const qFolds = allFolds.filter(x => /quality/i.test(x.getAttribute('data-group') || '')), folds = allFolds.filter(x => qFolds.indexOf(x) < 0);
  qFolds.forEach(q => { q.classList.add('qfold'); q.classList.remove('optgrp'); });
  // the quality fold is opened from a link on the title line
  const qLinks = qFolds.map(q => { const lbl = q.querySelector('summary .t'), tg = q.querySelector('summary .tag'); const b = h('button', { type: 'button', class: 'lnk tsec-q', 'data-quality': key, 'aria-expanded': String(!!q.open), onclick: (e) => { e.preventDefault(); e.stopPropagation(); q.open = !q.open; b.setAttribute('aria-expanded', String(q.open)); } }, [h('span', { class: 'tsec-ql', 'data-s': 'Quality', text: lbl ? lbl.textContent : 'Test quality' }), tg ? h('span', { class: 'tsec-qt' }) : null]); widgets.push(() => { const t = b.querySelector('.tsec-qt'); if (t && tg) { t.textContent = tg.hidden ? '' : ' · ' + tg.textContent; } }); return b; });
  const tag = h('span', { class: 'tag' });
  const det = h('details', { class: 'card tsec', id: 'sec-' + key, 'data-mod': key, open: secOpen[key] !== false, ontoggle: (e) => { secOpen[key] = e.target.open; } }, [
    h('summary', { class: 'tsec-h' }, [h('h2', { text: m.title }), tag, qLinks, h('span', { class: 'tsec-side' }, [info('test.' + key),
      h('button', { type: 'button', class: 'lnk tsec-x', 'data-remove': key, title: 'Remove this test from the page', 'aria-label': 'Remove ' + m.title, text: 'remove', onclick: (e) => { e.preventDefault(); e.stopPropagation(); S.tests[key] = false; render(); } })])]),
    h('div', { class: 'tsec-b' }, [
      qFolds,
      extra.filter(x => x.getAttribute('data-trend') !== '1' && x.getAttribute('data-es-fold') !== '1'),
      mains, bd, promptStrip(key), h('div', { class: 'foot-row' }, [folds, PRIOR_MAP[key] && priorShown() ? priorFoot(key) : null]),
      extra.filter(x => x.getAttribute('data-es-fold') === '1'),
      extra.filter(x => x.getAttribute('data-trend') === '1')
    ])
  ]);
  widgets.push(() => { const sec = secFor(key); const n = (sec && !sec.empty) ? 'entered' : ''; tag.textContent = n; tag.hidden = !n; });
  return det;
}

/* ------------------------------------------------- the value boxes of a grid section
   Hidden by default: the category chips are the entry. "Values" opens the comparison table (z, value, % predicted) for
   the times the numbers matter on their own (a z-score to set the grade, a hemoglobin for the DLCO correction); any
   typed value keeps it open. Switching it off clears the typed numbers of that section (the categories stay). */
const valsOpen = {};
function gridFields(key) { const m = P.SCHEMA[key]; return (m && m.columns && m.groups[0]) ? m.groups[0].fields.filter(f => f.type === 'param' || (f.type === 'sel' && !f.ui)) : []; }
function valsEntered(key) {
  return gridFields(key).some(f => (f.type === 'param' && String(S[key][f.id].z || '') !== '') || (f.cols && Object.keys(f.cols).some(k => String(S[key][f.cols[k]] || '') !== '')));
}
function valsShown(key) { return !!valsOpen[key] || valsEntered(key); }
function valsToggle(key) {
  const id = uid('vl'), on = valsShown(key);
  const cb = h('input', { type: 'checkbox', id: id, checked: on, 'data-vals-toggle': key, onchange: (e) => {
    if (e.target.checked) { valsOpen[key] = true; }
    else {
      valsOpen[key] = false;
      gridFields(key).forEach(f => { if (f.type === 'param') S[key][f.id].z = ''; if (f.cols) Object.keys(f.cols).forEach(k => { S[key][f.cols[k]] = ''; }); });
    }
    render();
  } });
  return h('span', { class: 'chk-inline' }, [cb, h('label', { for: id, text: 'Values', title: 'Show the value boxes (z-score, value, % predicted)' })]);
}

/* ------------------------------------------------- bronchodilator, inside the spirometry step */
function bdToggle() {
  const id = uid('bd');
  const on = !!(S.tests.bd || P.bdEntered(S.bd));
  const cb = h('input', { type: 'checkbox', id: id, checked: on, 'data-bd-toggle': '1', onchange: (e) => {
    if (e.target.checked) { S.tests.bd = true; }
    else { S.tests.bd = false; S.bd = P.normalizeState({}).bd; }
    render();
  } });
  return h('span', { class: 'chk-inline' }, [cb, h('label', { for: id, text: 'Bronchodilator' })]);
}
function bdBlock(ctx) {
  const on = !!(S.tests.bd || P.bdEntered(S.bd));
  if (!on) return null;
  const m = P.SCHEMA.bd;
  const kids = [];
  m.groups.forEach(g => {
    if (g.legacy || g.inline) return;
    if (g.fold) { kids.push(groupEl('bd', g)); return; }
    const rows = g.fields.map(f => (f.type === 'param' || (f.type === 'sel' && !f.ui)) ? indexRow('bd', f, { columns: null }) : fieldEl('bd', f));
    kids.push(h('section', { class: 'grp ixg', 'data-grid': 'bd' }, [rows, moreToggle('bd', g.fields.filter(f => f.more), 'More')]));
  });
  return h('section', { class: 'grp bd-block', 'data-bd': String(on) }, kids);
}

/* ------------------------------------------------- prior study, inline on the test step */
/* Per step: which rows get a prior cell (prior field id, unit) and the comparability flags. One box per prior study — the
   measured value in the same units as this study's value box; the report computes the percent change from the two
   absolute values and says whether it crosses the serial threshold. The prior value switches the comparison on by itself. */
const PRIOR_MAP = {
  spiro: { fields: { fev1: [['fev1', 'L']], fvc: [['fvc', 'L']] }, n: 1, cmp: ['ref_diff', 'bd_diff', 'qual_diff'] },
  vol: { fields: { tlc: [['tlc', 'L']] }, n: 1, cmp: ['method_diff', 'ref_diff'] },
  dlco: { fields: { dlco: [['dlco', 'dlco']] }, n: 1, cmp: ['hb_diff', 'ref_diff'] },
  feno: { fields: { band: [['feno', 'ppb']] }, n: 1, cmp: [] }
};
let priorAdded = false;   // a prior column was added this session (before any value is typed)
function priorShown() { return priorAdded || S.prior.list.some(p => P.PRIOR_FIELDS.some(fd => fd.type !== 'chk' && fd.id !== 'date' && String(p[fd.id] || '').trim() !== '')); }
/* "+ prior study" in the grid header: adds a column of prior boxes beside this study's values (the same column appears on
   every test that has comparable indices); the date goes in the column header */
function priorTools(key) {
  const box = h('span', { class: 'pr-tools' }), id = uid('pr'), shown = priorShown();
  const cb = h('input', { type: 'checkbox', id: id, checked: shown, 'data-prior-toggle': key, onchange: (e) => {
    if (e.target.checked) { priorAdded = true; }
    else { priorAdded = false; S.prior.list = [P.blankPrior()]; }
    render();
  } });
  box.appendChild(h('span', { class: 'chk-inline' }, [cb, h('label', { for: id, text: 'Prior study' })]));
  if (shown && S.prior.list.length < P.MAX_PRIORS) box.appendChild(h('button', { type: 'button', class: 'lnk', 'data-prior-add': key, text: '+ older', onclick: () => { S.prior.list.push(P.blankPrior()); render(); } }));
  return box;
}
/* The comparison table of a grid section: this study's values (z, value, % predicted), the post-bronchodilator value with
   its change, and one value column per prior study with the study's date in the column header. Shown only while
   "Bronchodilator" or "Prior study" is on; otherwise the category chips are the whole entry. */
function compareTable(key, ctx) {
  const m = P.SCHEMA.spiro && P.SCHEMA[key], pr = PRIOR_MAP[key], priors = ctx.priors || [], bd = !!ctx.bd;
  const grid = m.groups.filter((g, gi) => gi === 0)[0];
  const rows = grid.fields.filter(f => (f.type === 'param' || (f.type === 'sel' && !f.ui)) && (f.cols || (pr && pr.fields[f.id])) && (!f.more || isFilled(key, f) || (f.cols && Object.keys(f.cols).some(k => String(S[key][f.cols[k]]) !== ''))));
  const colKeys = (m.columns || []).map(c => c[0]);
  const th = (text, attrs) => h('th', Object.assign({ scope: 'col', text: text }, attrs || {}));
  const top = [h('th', { class: 'ct-corner' }), h('th', { scope: 'colgroup', colspan: String(colKeys.length), class: 'ct-grp cur' }, [h('span', { text: 'This study' }), h('span', { class: 'ct-date', text: S.ctx.date ? dateShort(S.ctx.date) : '' })])];
  if (bd) top.push(h('th', { scope: 'colgroup', colspan: '2', class: 'ct-grp post', text: 'Post-bronchodilator' }));
  priors.forEach((p, i) => {
    const inp = dateBox(() => p.date, (v) => { p.date = v; sync(); }, 'Date of prior study ' + (i + 1), { 'data-prior-date': String(i + 1) });
    top.push(h('th', { scope: 'colgroup', class: 'ct-grp pri', 'data-prior-hd': String(i + 1) }, [h('span', { class: 'ct-pl' }, [h('span', { text: priors.length > 1 ? 'Prior ' + (i + 1) : 'Prior' }),
      h('button', { type: 'button', class: 'lnk', 'data-prior-remove': String(i + 1), title: 'Remove this prior study', 'aria-label': 'Remove prior study ' + (i + 1), text: '×', onclick: () => { S.prior.list.splice(i, 1); if (!S.prior.list.length) { S.prior.list.push(P.blankPrior()); priorAdded = false; } render(); } })]), inp]));
  });
  const sub = [h('th', { class: 'ct-corner' })].concat(colKeys.map(k => th(k === 'z' ? 'z' : (ctx.colLabels[k] || k))));
  if (bd) { sub.push(th('Value')); sub.push(th('Δ')); }
  priors.forEach(() => sub.push(th('Value')));
  const trs = rows.map(f => {
    const tds = [h('th', { scope: 'row', text: f.label })];
    colKeys.forEach(k => {
      if (k === 'z') { tds.push(h('td', {}, [f.type === 'param' ? zCell(key, f) : null])); return; }
      const nid = f.cols && f.cols[k], nf = nid ? fieldDef(key, nid) : null;
      tds.push(h('td', {}, [nf && nf.type === 'num' ? numCell(key, nf, { grid: true, ph: nf.ph || '' }) : null]));
    });
    if (bd) {
      const bdf = { ratio: 'post_ratio_abs', fev1: 'fev1_post', fvc: 'fvc_post' }[f.id];
      if (bdf) {
        const nf = fieldDef('bd', bdf);
        tds.push(h('td', {}, [numCell('bd', nf, { cls: 'post', grid: true, ph: f.id === 'ratio' ? '0.72' : '', aria: 'Post-bronchodilator ' + f.label + (nf.unit ? ' (' + nf.unit + ')' : '') })]));
        const d = textCell('delta');
        widgets.push(() => {
          const b = R.facts.bd; let t = '';
          if (f.id === 'fev1' || f.id === 'fvc') { const dpp = f.id === 'fev1' ? b.dF : b.dV, dml = f.id === 'fev1' ? b.dFmL : b.dVmL; if (isNum(dpp)) t = (dpp > 0 ? '+' : '') + dpp.toFixed(1) + '% pred'; else if (isNum(dml)) t = (dml > 0 ? '+' : '') + Math.round(dml) + ' mL'; }
          else if (isNum(b.postRatioV) && isNum(R.facts.sp.ratioV)) { const dd = (b.postRatioV - R.facts.sp.ratioV) * 100; t = (dd > 0 ? '+' : '') + dd.toFixed(0) + ' pts'; }
          d.textContent = t; d.classList.toggle('sig', /% pred/.test(t) && parseFloat(t) > 10);
        });
        tds.push(h('td', {}, [d]));
      } else { tds.push(h('td')); tds.push(h('td')); }
    }
    priors.forEach(p => {
      const defs = (pr && pr.fields[f.id]) || [];
      if (!defs.length) { tds.push(h('td')); return; }
      const d = defs[0], pf = P.PRIOR_FIELDS.filter(x => x.id === d[0])[0];
      tds.push(h('td', {}, [numCell('prior', { id: d[0], label: 'Prior ' + (pf ? pf.label : d[0]), unit: d[1] === 'walk' || d[1] === 'dlco' ? '' : d[1], units: d[1] === 'walk' || d[1] === 'dlco' ? d[1] : null }, { get: () => p[d[0]], set: (v) => { p[d[0]] = v; }, cls: 'pri', grid: true })]));
    });
    return h('tr', { 'data-ct-row': key + '.' + f.id }, tds);
  });
  return h('div', { class: 'ct-wrap', 'data-prior-dates': key }, [h('table', { class: 'ct' }, [h('thead', {}, [h('tr', {}, top), h('tr', {}, sub)]), h('tbody', {}, trs)])]);
}
/* the header cell of a prior column: its date (with quick intervals) and a remove button */
function priorHeadCell(p, i, n) {
  const INTERVALS = [['3 mo', 3], ['6 mo', 6], ['1 yr', 12], ['2 yr', 24], ['3 yr', 36]];
  const inp = dateBox(() => p.date, (v) => { p.date = v; sync(); }, 'Date of prior study ' + (i + 1));
  return h('span', { class: 'pr-head', 'data-prior-col': String(i + 1) }, [
    h('span', { class: 'pr-hl' }, [h('span', { text: n > 1 ? 'Prior ' + (i + 1) : 'Prior' }),
      h('button', { type: 'button', class: 'lnk', 'data-prior-remove': String(i + 1), title: 'Remove this prior study', 'aria-label': 'Remove prior study ' + (i + 1), text: '×', onclick: () => {
        S.prior.list.splice(i, 1); if (!S.prior.list.length) { S.prior.list.push(P.blankPrior()); priorAdded = false; } render(); } })]),
    inp,
    h('span', { class: 'qd' }, INTERVALS.map(iv => h('button', { type: 'button', class: 'lnk', 'data-months': String(iv[1]), text: iv[0], title: iv[0] + ' before this study', onclick: () => { p.date = shiftMonths(S.ctx.date, iv[1]); sync(); } })))
  ]);
}
function priorFoot(key) {
  const def = PRIOR_MAP[key];
  if (!def.cmp.length) return null;
  const flags = def.cmp.map(id => P.PRIOR_FIELDS.filter(f => f.id === id)[0]).filter(Boolean);
  return h('details', { class: 'plain pr-cmp', 'data-group': 'cmp' }, [h('summary', {}, [h('span', { class: 'cmp-t', 'data-s': 'Prior study not comparable?', text: 'Prior study not directly comparable? (different equations, bronchodilator state, method…)' })]),
    h('div', {}, S.prior.list.map((p, i) => h('div', { class: 'pr-cmpcol' }, [S.prior.list.length > 1 ? h('b', { text: 'Prior ' + (i + 1) }) : null].concat(flags.map(f => { const id = uid('pf'); return h('div', { class: 'chkrow' }, [h('input', { type: 'checkbox', id: id, checked: !!p[f.id], onchange: (e) => { p[f.id] = e.target.checked; sync(); } }), h('label', { for: id, text: f.label })]); })))))]);
}
function dateShort(iso) { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso); return m ? (+m[2]) + '/' + (+m[3]) + '/' + m[1] : iso; }

/* ------------------------------------------------------------- settings rows */
const SERIAL_OPTS = [['ers', 'ERS/ATS: FEV1 and FVC 15%, DLCO 10%'], ['local', 'Reading-room template: FEV1 and FVC 10%, DLCO 20%']];
function serialRow() {
  const btns = SERIAL_OPTS.map(o => h('button', { type: 'button', class: 'ch', role: 'radio', 'data-v': o[0], 'aria-checked': 'false', text: o[1], onclick: () => { S.settings.serial = o[0]; sync(); } }));
  widgets.push(() => btns.forEach(b => b.setAttribute('aria-checked', String((S.settings.serial || 'ers') === b.getAttribute('data-v')))));
  return h('div', { class: 'prm ch-row', 'data-field': 'settings.serial' }, [
    h('div', { class: 'prm-top' }, [h('span', { class: 'prm-l', text: 'Significant change on past testing' }), h('span', { class: 'hint', text: 'The margin that makes a change since the prior study "significant"' })]),
    h('div', { class: 'seg stack', role: 'radiogroup', 'aria-label': 'Significant change thresholds' }, btns)
  ]);
}
const WORDING_OPTS = [['min', 'Minimal', 'Findings only: one or two sentences a section, the bronchodilator verdict and the change since the prior study inside the section of the index.'], ['std', 'Standard', 'The numbers line, then the findings; past testing in its own section.'], ['full', 'Detailed', 'Adds the header (date, demographics, BMI, reference set), interpretability and the caveats.']];
function wordingRow() {
  const btns = WORDING_OPTS.map(o => h('button', { type: 'button', class: 'ch', role: 'radio', 'data-v': o[0], 'aria-checked': 'false', text: o[1], title: o[2], onclick: () => { applyWording(S, o[0]); prefSet(WORDING_KEY, o[0]); sync(); } }));
  const hint = h('span', { class: 'hint' });
  widgets.push(() => { btns.forEach(b => b.setAttribute('aria-checked', String((S.settings.wording || 'std') === b.getAttribute('data-v')))); const o = WORDING_OPTS.filter(x => x[0] === (S.settings.wording || 'std'))[0]; hint.textContent = o ? o[2] : ''; });
  return h('div', { class: 'prm ch-row', 'data-field': 'settings.wording' }, [
    h('div', { class: 'prm-top' }, [h('span', { class: 'prm-l', text: 'Wording' }), hint]),
    h('div', { class: 'seg', role: 'radiogroup', 'aria-label': 'Wording level' }, btns)
  ]);
}
/* Review-only catalog wording: offered when the findings make it relevant, included only when tapped. */
function suggestCard() {
  const list = (R.suggestions || []).filter(sg => !sg.superseded);
  if (!list.length) return null;
  const chips = list.map(sg => h('button', { type: 'button', class: 'sug' + (sg.on ? ' on' : ''), 'aria-pressed': String(sg.on), 'data-sug': sg.id,
    onclick: () => { if (S.review[sg.id]) delete S.review[sg.id]; else S.review[sg.id] = true; sync(); } },
    [h('span', { class: 'sug-l', text: sg.label }), h('span', { class: 'sug-t', text: sg.text })]));
  const n = list.filter(x => x.on).length;
  return h('details', { class: 'card sugs fold-card', id: 'suggest', open: n > 0 || foldOpen.suggest, ontoggle: (e) => { foldOpen.suggest = e.target.open; } }, [
    h('summary', { class: 'hu-head' }, [h('h2', { id: 'sg-h', text: 'Optional wording' }), h('span', { class: 'chip ' + (n ? 'ok' : 'note'), text: n ? n + ' included' : plural(list.length, 'suggestion') })]),
    h('p', { class: 'fine', text: 'Interpretive sentences the numbers make relevant. Tap to add one to the interpretation; tap again to remove.' }),
    h('div', { class: 'sug-list' }, chips)
  ]);
}
const foldOpen = { suggest: false, dx: false, hu: false, prompts: false, calc: false, trend: false };

/* Differential considerations and additional studies, offered per verified finding and included only when tapped. */
function dxToggle(id) { if (S.review[id]) delete S.review[id]; else S.review[id] = true; sync(); }
function dxSet(ids, on) { ids.forEach(id => { if (on) S.review[id] = true; else delete S.review[id]; }); sync(); }
function dxRow(label, items, kind, gkey) {
  const ids = items.map(x => x.id), nOn = items.filter(x => x.on).length;
  return h('div', { class: 'dx-row', 'data-kind': kind }, [
    h('div', { class: 'dx-row-head' }, [
      h('span', { class: 'dx-l', text: label }),
      h('span', { class: 'dx-tools' }, [
        h('button', { type: 'button', class: 'lnk', 'data-dx-all': gkey + ':' + kind, text: 'All', disabled: nOn === items.length ? 'true' : null, onclick: () => dxSet(ids, true) }),
        h('button', { type: 'button', class: 'lnk', 'data-dx-none': gkey + ':' + kind, text: 'None', disabled: nOn === 0 ? 'true' : null, onclick: () => dxSet(ids, false) })
      ])
    ]),
    h('div', { class: 'dx-chips' }, items.map(x => h('button', { type: 'button', class: 'dx' + (x.on ? ' on' : ''), 'aria-pressed': String(x.on), 'data-dx': x.id, text: x.text, onclick: () => dxToggle(x.id) })))
  ]);
}
function dxCard() {
  const groups = R.differentials || [];
  if (!groups.length) return null;
  const nDx = groups.reduce((a, g) => a + g.dx.filter(x => x.on).length, 0);
  const nSt = (R.studies || []).length;
  const sum = h('span', { class: 'chip ' + (nDx || nSt ? 'ok' : 'note'), text: nDx || nSt ? [nDx ? plural(nDx, 'differential') : '', nSt ? plural(nSt, 'study', 'studies') : ''].filter(Boolean).join(', ') + ' included' : 'for ' + plural(groups.length, 'finding') });
  const card = h('details', { class: 'card dxs fold-card', id: 'differentials', open: nDx + nSt > 0 || foldOpen.dx, ontoggle: (e) => { foldOpen.dx = e.target.open; } }, [
    h('summary', { class: 'hu-head' }, [h('h2', { id: 'dx-h', text: 'Differentials and additional studies' }), sum]),
    h('p', { class: 'fine', text: 'Tap a differential to add it to the interpretation (one sentence per finding) and a study to list it under "Additional studies to consider". Tap again to remove.' })
  ]);
  groups.forEach(g => card.appendChild(h('div', { class: 'dx-group', 'data-dx-group': g.key }, [
    h('h3', { text: 'For ' + g.title }),
    g.dx.length ? dxRow('Differential considerations', g.dx, 'dx', g.key) : null,
    g.studies.length ? dxRow('Additional studies', g.studies, 'study', g.key) : null
  ])));
  return card;
}
function studiesBlock(cls) {
  const st = R.studies || [];
  if (!st.length) return null;
  return h('div', { class: 'studies' + (cls ? ' ' + cls : ''), 'data-studies': String(st.length) }, [h('h3', { text: 'Additional studies to consider' }), h('p', { text: cap(st.join('; ')) + '.' })]);
}

/* ------------------------------------------------------------- step: report */
function reportText() { return R.text; }
/* A small picture of each loop named in a "look for" tip, drawn with the same shapes as the gallery. */
function lookFigures(look) {
  return h('div', { class: 'look-figs' }, (look || []).map(l => h('figure', { class: 'look-fig', 'data-loop': l.k }, [loopSvg(l.k), h('figcaption', { text: l.cap })])));
}
function huItem(x) {
  const fbk = fbGet(x.id), canRate = true;
  const rate = h('div', { class: 'hu-rate' }, [
    h('span', { class: 'fine', text: 'Was this useful?' }),
    h('button', { type: 'button', class: 'rt', 'aria-pressed': String(fbk === 'u'), 'data-rate': 'u', text: 'Useful', onclick: () => { fbSet(x.id, x.title, fbGet(x.id) === 'u' ? '' : 'u'); repaintRate(); } }),
    h('button', { type: 'button', class: 'rt', 'aria-pressed': String(fbk === 'n'), 'data-rate': 'n', text: 'Not useful', onclick: () => { fbSet(x.id, x.title, fbGet(x.id) === 'n' ? '' : 'n'); repaintRate(); } })
  ]);
  function repaintRate() { rate.querySelectorAll('.rt').forEach(b => b.setAttribute('aria-pressed', String(fbGet(x.id) === b.getAttribute('data-rate')))); }
  return h('details', { class: 'hu-item', 'data-lvl': x.lvl, 'data-id': x.id, open: x.lvl === 'alert' }, [
    h('summary', {}, [h('span', { class: 'chip ' + x.lvl, text: LVL[x.lvl] || x.lvl }), h('span', { class: 'hu-t', text: x.title })]),
    h('div', { class: 'hu-b' }, [h('span', { class: 'cat', text: x.cat }), h('p', { text: x.text }), x.look && x.look.length ? lookFigures(x.look) : null, canRate ? rate : null])
  ]);
}
function headsupCard() {
  const rank = { alert: 0, caution: 1, tip: 2, note: 3 };
  const all = R.headsup.map((x, i) => ({ x: x, i: i })).sort((a, b) => (rank[a.x.lvl] - rank[b.x.lvl]) || (a.i - b.i)).map(o => o.x);
  const quiet = all.filter(x => fbQuiet(x)), items = all.filter(x => !fbQuiet(x));
  const c = R.counts;
  const sum = h('div', { class: 'hu-sum' }, ['alert', 'caution', 'tip', 'note'].filter(k => c[k]).map(k => h('span', { class: 'chip ' + k, text: c[k] + ' ' + (k === 'tip' ? 'look-for' : k) })));
  const card = h('details', { class: 'card hu fold-card', id: 'headsup', 'aria-labelledby': 'hu-h', open: c.alert > 0 || foldOpen.hu, ontoggle: (e) => { foldOpen.hu = e.target.open; } }, [
    h('summary', { class: 'hu-head' }, [h('h2', { id: 'hu-h', text: 'Heads-up' }), sum]),
    h('p', { class: 'fine', text: 'For you, not the report: discordance, data-entry checks, technique, what to look for on the tracing, and missing tests that would change the reading. Tap an item to open it.' })
  ]);
  if (!all.length) {
    card.appendChild(h('div', { class: 'hu-empty' }, [h('span', { class: 'chip ok', text: R.anyData ? 'Clear' : 'Waiting' }),
      h('span', { text: R.anyData ? 'No discordance detected among the values entered.' : 'Enter values to check them for discordance.' })]));
  }
  items.forEach(x => card.appendChild(huItem(x)));
  if (quiet.length) {
    card.appendChild(h('details', { class: 'plain hu-quiet' }, [h('summary', { text: plural(quiet.length, 'quieter item') + ' (you rated these not useful)' }),
      h('div', {}, quiet.map(huItem)), h('p', { class: 'fine', text: 'Only notes and look-for tips are ever quieted. Alerts and cautions always stay visible. Change the rating to bring an item back.' })]));
  }
  return card;
}
/* prompts from every step, listed on the report so nothing useful is left unasked */
function promptsCard() {
  const list = R.prompts || [];
  if (!list.length) return null;
  return h('details', { class: 'card prompts-card fold-card', id: 'prompts', open: foldOpen.prompts, ontoggle: (e) => { foldOpen.prompts = e.target.open; } }, [
    h('summary', { class: 'hu-head' }, [h('h2', { text: 'Values that would help' }), h('span', { class: 'chip note', text: String(list.length) })]),
    h('div', { class: 'prompts' }, list.map(p => h('div', { class: 'prompt', 'data-prompt': p.id }, [h('span', { class: 'prompt-t', text: p.text }),
      h('button', { type: 'button', class: 'btn sm', text: p.test ? 'Add ' + (SHORT[p.test] || p.test) : 'Go to ' + (p.mod === 'ctx' ? 'Details' : (SHORT[p.mod] || p.mod)), onclick: () => { if (p.test) { S.tests[p.test] = true; goto(p.test); } else { goto(p.mod); setTimeout(() => revealField(p.mod, p.field), 30); } } })])))
  ]);
}
/* ------------------------------------------------- the report column (right-hand side) */
/* The report as it will read builds here in real time. It is the whole report: the sections and the INTERPRETATION,
   the copy buttons, and beneath them the optional wording, differentials, prompts and the heads-up list. */
let pvPrev = null, pvKey = null;
function pvShown() { return mode === 'case'; }
/* On a phone or a narrow window the report is docked at the foot of the screen, so the reading changes in view while the form is
   scrolled and tapped above it. It folds down to one line (the first sentence of the interpretation) and remembers which. */
const PV_MIN_KEY = 'pft.pvmin.v1';
let pvMin = prefGet(PV_MIN_KEY) === true;
function pvDock() {
  const pv = $('pv'); if (!pv) return; pv.classList.toggle('min', pvMin);
  const b = pv.querySelector('[data-pv-min]'); if (b) { b.setAttribute('aria-expanded', String(!pvMin)); b.setAttribute('aria-label', pvMin ? 'Show the report' : 'Fold the report down'); b.textContent = pvMin ? '▴' : '▾'; }
  const g = pv.querySelector('[data-pv-gist]'); if (g) { const first = pv.querySelector('.interp p, .interp li'); g.textContent = first && first.textContent.trim() ? first.textContent.trim() : 'Nothing entered yet'; }
}
function pvToggle() { pvMin = !pvMin; prefSet(PV_MIN_KEY, pvMin); pvDock(); }
function paintPreview() {
  const pv = $('pv'); if (!pv) return;
  const cur = SECKEY[step] || step, prev = pvPrev || {}, next = { sec: {}, impr: [] };
  const full = S.settings.copy === 'full';
  const dxKey = (R.differentials || []).map(g => g.key + ':' + g.dx.concat(g.studies).map(x => x.on ? '1' : '0').join('')).join(',');
  const key = R.text + '|' + R.textFull + '|' + (R.suggestions || []).map(x => x.id + (x.on ? '1' : '0') + (x.superseded ? 's' : '')).join(',') + '|' + dxKey + '|' + R.headsup.map(x => x.id).join(',') + '|' + S.settings.copy + '|' + (R.prompts || []).map(p => p.id).join(',') + '|' + step;
  if (key === pvKey) return;
  pvKey = key;
  const doc = h('article', { class: 'doc pv-doc', id: 'doc' }, [
    full ? h('div', { class: 'meta' }, (R.header || []).map(t => h('span', { text: t }))) : null
  ]);
  R.sections.forEach(s => {
    if (!full && s.key === 'qual') return;
    const txt = s.empty ? '' : s.lines.join(' ');
    next.sec[s.key] = txt;
    const changed = !!txt && prev.sec && prev.sec[s.key] !== undefined && prev.sec[s.key] !== txt;
    doc.appendChild(h('div', { class: 'sec' + (s.key === cur ? ' cur' : '') + (changed ? ' chg' : ''), 'data-sec': s.key }, [
      h('h3', { text: s.title + ':' }),
      txt ? h('p', { text: txt }) : h('p', { class: 'pv-empty', text: 'Not entered yet.' })
    ]));
  });
  next.impr = R.impression.slice();
  const codes = uniq(R.sections.reduce((a, s) => a.concat(s.codes || []), []));
  const had = prev.impr || [];
  doc.appendChild(h('div', { class: 'interp' }, [h('h3', { text: 'INTERPRETATION:' }),
    R.impression.length
      ? h('p', { class: 'impr-p' }, R.impression.map(t => h('span', { class: 'impr-s' + (prev.impr && had.indexOf(t) < 0 ? ' chg' : ''), text: t + ' ' })))
      : h('p', { class: 'pv-empty', text: 'The interpretation appears here as values are entered.' }),
    codes.length ? h('div', { class: 'codes-row', 'data-codes': codes.join(',') }, [h('span', { class: 'fine' }, ['Annals ATS 2025 codes', h('span', { class: 'noprint', text: ' (tap for meaning)' })]), h('span', { class: 'codes' }, codes.map(codeChip))]) : null]));
  const body = pv.querySelector('.pv-body'), keepTop = body ? body.scrollTop : 0;
  pv.textContent = '';
  pv.appendChild(h('div', { class: 'pv-head' }, [
    h('h2', { text: 'Report' }),
    h('button', { type: 'button', class: 'pv-gist', 'data-pv-gist': '1', title: 'Show the report', onclick: pvToggle }),
    h('div', { class: 'pv-btns' }, [
      h('button', { type: 'button', class: 'btn sm primary', id: 'copy-report', text: 'Copy', onclick: () => copyText(reportText(), 'Report copied') }),
      h('button', { type: 'button', class: 'btn sm', id: 'copy-all', title: 'Copy the report with the heads-up list appended', text: '+ heads-up', onclick: () => copyText(R.textWithHeadsup, 'Report and heads-up copied') }),
      h('button', { type: 'button', class: 'btn sm', id: 'save-bank', text: 'Save', title: 'Save to the case bank', onclick: () => { const pn = $('bank-save'); if (pn) { pn.hidden = !pn.hidden; if (!pn.hidden) { const i = pn.querySelector('input[type=text]'); if (i) i.focus(); } } } })
    ])
  ]));
  const nb = h('div', { class: 'pv-body' }, [
    bankSavePanel(),
    h('div', { id: 'fallback', class: 'fallback' }),
    doc,
    suggestCard(), dxCard(), promptsCard(), headsupCard(), similarCard(),
    h('details', { class: 'plain', id: 'plain-fold' }, [h('summary', { text: 'Plain text' }), h('pre', { class: 'plain', id: 'plain', text: reportText() })]),
    caseCodeFold()
  ]);
  pv.appendChild(nb);
  pvPrev = next;
  nb.scrollTop = keepTop;
  const head = pv.querySelector('.pv-head'); if (head) head.appendChild(h('button', { type: 'button', class: 'pv-min', 'data-pv-min': '1', 'aria-controls': 'pv', onclick: pvToggle }));
  pvDock();
}
function caseCodeFold() {
  const caseBox = h('textarea', { class: 'case', id: 'case-box', rows: '3', placeholder: 'Paste a case code here to load it', 'aria-label': 'Case code' });
  return h('details', { class: 'plain' }, [h('summary', { text: 'Save or load a case code' }), h('div', { class: 'fallback' }, [
    h('p', { class: 'fine', text: 'A case code holds every entry on this page so the case can be reopened later. It contains no patient identifiers unless you typed some into a free-text field.' }),
    caseBox,
    h('div', { class: 'btns', style: 'display:flex;flex-wrap:wrap;gap:8px' }, [
      h('button', { type: 'button', class: 'btn sm', id: 'copy-case', text: 'Copy case code', onclick: () => copyText(encodeCase(), 'Case code copied') }),
      h('button', { type: 'button', class: 'btn sm', id: 'load-case', text: 'Load from box', onclick: () => {
        const st = decodeCase(caseBox.value);
        if (st) loadState(st, 'ctx', 'Case loaded'); else toast('That is not a valid case code');
      } })
    ])
  ])]);
}
function renderPreview() {
  const pv = $('pv'), work = $('work');
  const show = pvShown();
  pv.hidden = !show; work.classList.toggle('has-pv', show);
  if (!show) { pv.textContent = ''; pvPrev = null; pvKey = null; return; }
  pvKey = null;
  widgets.push(paintPreview);
}
/* The panel is sticky; give it the height that is actually left on screen so it never runs off the bottom. */
let fitQueued = false;
function fitPreview() {
  fitQueued = false;
  const pv = $('pv'); if (!pv || pv.hidden || !pv.offsetParent) return;
  if (!$('work').classList.contains('has-pv') || window.innerWidth < 900) { pv.style.height = ''; return; }
  // the column is as tall as the window allows; its body scrolls
  const work = $('work').getBoundingClientRect();
  const stick = parseFloat(getComputedStyle(pv).top) || 0;
  const top = Math.max(stick, work.top);
  const avail = Math.min(window.innerHeight - top - 16, work.bottom - top);
  pv.style.height = Math.max(240, avail) + 'px';
}
function queueFit() { if (!fitQueued) { fitQueued = true; requestAnimationFrame(fitPreview); } }
function wirePreview() { window.addEventListener('scroll', queueFit, { passive: true }); window.addEventListener('resize', queueFit); }
function measureSteps() { document.documentElement.style.setProperty('--steps-h', '0px'); }

/* ---------------------------------------------------------------- theme */
const THEME_KEY = 'pft.theme.v1';
function applyTheme(t) {
  const root = document.documentElement;
  if (t === 'dark' || t === 'light') root.setAttribute('data-theme', t); else root.removeAttribute('data-theme');
  const b = $('theme'); if (b) { const dark = (t === 'dark') || (t !== 'light' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches); b.textContent = dark ? 'Light theme' : 'Dark theme'; b.setAttribute('aria-pressed', String(dark)); }
}
function wireTheme() {
  const saved = prefGet(THEME_KEY);
  applyTheme(saved === 'dark' || saved === 'light' ? saved : '');
  const b = $('theme'); if (!b) return;
  b.addEventListener('click', () => {
    const cur = document.documentElement.getAttribute('data-theme');
    const dark = cur === 'dark' || (cur !== 'light' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    const next = dark ? 'light' : 'dark';
    prefSet(THEME_KEY, next); applyTheme(next);
  });
}


/* ------------------------------------------------------------------ where the reader has been (v8.18)
   Every place shown (home, a side, the interpreter, the case bank, a Learn page, an area's list) is an entry in NAV. Going
   somewhere new adds an entry and, where the browser allows it, a history entry with it, so the browser's own Back, an edge
   or trackpad swipe, the Back button here and a swipe to the right on the page all walk the same list. Coming back restores
   the scroll position. Nothing is stored: a reload starts a new list at home. */
const NAV = { stack: [], idx: -1, n: 0, moves: 0, sid: Math.random().toString(36).slice(2), hist: true, applying: false, y0: 0, popAt: 0 };
function navHere() {
  const e = { mode: mode, y: 0 }; if (mode === 'learn') { e.topic = learnTopic; e.index = learnIndex; } if (mode === 'side') e.side = sideId;
  e.key = mode + (mode === 'learn' ? ':' + learnTopic + (learnIndex ? ':index' : '') : mode === 'side' ? ':' + sideId : ''); return e;
}
function navTitle(e) {
  if (!e) return ''; if (e.mode === 'home') return 'Home'; if (e.mode === 'side') return SIDES[e.side].title; if (e.mode === 'case') return 'PFT interpreter'; if (e.mode === 'bank') return 'Case bank'; if (e.mode === 'lib') return 'Library'; if (e.mode === 'labs') return 'Labs'; if (e.mode === 'calcs') return 'Calculators'; if (e.mode === 'rounds') return 'Rounds'; if (e.mode === 'ask') return 'Ask'; if (e.mode === 'note') return 'Note writer';
  const cat = learnCatOf(e.topic); return e.index ? cat.title : ((cat.topics[e.topic] || {}).title || cat.title);
}
function navCan(d) { const i = NAV.idx + d; return i >= 0 && i < NAV.stack.length; }
/* called at the end of every render: a new place becomes a new entry */
function navSync() {
  const here = navHere(), cur = NAV.stack[NAV.idx];
  if (NAV.applying || (cur && cur.key === here.key)) { navPaint(); return; }
  if (cur) cur.y = NAV.y0;
  here.n = ++NAV.n; NAV.moves++; NAV.stack.length = NAV.idx + 1; NAV.stack.push(here); NAV.idx = NAV.stack.length - 1;
  if (NAV.hist) { try { const st = { pcd: here.n, s: NAV.sid }; if (NAV.idx === 0) window.history.replaceState(st, ''); else window.history.pushState(st, ''); } catch (err) { NAV.hist = false; } }
  navPaint();
}
function navApply(i) {
  const e = NAV.stack[i]; if (!e) return; NAV.idx = i; NAV.moves++; NAV.applying = true;
  try { if (e.mode === 'learn') setMode('learn', { topic: e.topic, index: e.index }); else if (e.mode === 'side') setMode('side', { side: e.side }); else setMode(e.mode); } finally { NAV.applying = false; }
  const y = e.y || 0; if (y) { window.scrollTo(0, y); requestAnimationFrame(() => { if (NAV.stack[NAV.idx] === e) window.scrollTo(0, y); }); }
  navPaint();
}
/* back (-1) or forward (+1). Through the browser's history when it is keeping step, so the two never disagree; directly otherwise. */
function navGo(d) {
  if (!navCan(d)) return false;
  const was = NAV.idx, moves = NAV.moves, cur = NAV.stack[was]; if (cur) cur.y = window.scrollY;
  if (NAV.hist) {
    try { window.history.go(d); } catch (err) { NAV.hist = false; }
    if (NAV.hist) { setTimeout(() => { if (NAV.moves === moves) { NAV.hist = false; navApply(was + d); } }, 400); return true; }   // nothing has moved, so the browser did not answer: walk the list ourselves from now on
  }
  navApply(was + d); return true;
}
function navPaint() {
  const prev = NAV.stack[NAV.idx - 1], label = prev ? 'Back to ' + navTitle(prev) : 'Back';
  document.querySelectorAll('[data-nav-back]').forEach(b => { b.disabled = !prev; b.setAttribute('aria-label', label); b.title = label; });
  document.documentElement.setAttribute('data-can-back', String(!!prev));
  if (typeof pgPaint === 'function' && PG.art) pgPaint();
}
/* a swipe to the right goes back. Not from inside anything that scrolls or drags sideways, and not from the very edge of the
   screen, which belongs to the browser's own gesture. */
function swipeBlocked(el) {
  for (let n = el; n && n !== document.body && n.nodeType === 1; n = n.parentNode) {
    const tag = n.tagName ? n.tagName.toLowerCase() : '';
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || tag === 'canvas' || tag === 'svg' || tag === 'video' || n.isContentEditable || (n.hasAttribute && n.hasAttribute('data-noswipe'))) return true;
    if (n.scrollWidth > n.clientWidth + 4) { const ox = window.getComputedStyle(n).overflowX; if (ox === 'auto' || ox === 'scroll') return true; }
  }
  return false;
}
function wireNav() {
  try { if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual'; } catch (err) { /* not everywhere */ }
  window.addEventListener('popstate', (ev) => {
    const st = ev.state; if (!st || st.s !== NAV.sid) return;
    const i = NAV.stack.findIndex(e => e.n === st.pcd); if (i < 0 || i === NAV.idx) return;
    const cur = NAV.stack[NAV.idx]; if (cur) cur.y = window.scrollY;
    NAV.popAt = Date.now(); navApply(i);
  });
  document.querySelectorAll('[data-nav-back]').forEach(b => b.addEventListener('click', () => navGo(-1)));
  /* the gesture */
  const hint = h('div', { class: 'swipe-back', id: 'swipe-back', 'aria-hidden': 'true' }, [h('span', { text: '‹' })]); document.body.appendChild(hint);
  let sw = null; const NEED = 84, end = () => { sw = null; hint.classList.remove('on', 'go'); hint.style.transform = ''; };
  document.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1 || !navCan(-1)) { sw = null; return; }
    const t = e.touches[0]; if (t.clientX < 18 || swipeBlocked(e.target)) { sw = null; return; }
    sw = { x: t.clientX, y: t.clientY, t: e.timeStamp, at: Date.now(), ok: null };   // the event's own clock times the gesture, so a busy page does not make a quick swipe look slow
  }, { passive: true });
  document.addEventListener('touchmove', (e) => {
    if (!sw) return; if (e.touches.length !== 1) { end(); return; }
    const t = e.touches[0], dx = t.clientX - sw.x, dy = t.clientY - sw.y;
    if (sw.ok === null && (Math.abs(dx) > 14 || Math.abs(dy) > 14)) sw.ok = dx > 0 && Math.abs(dx) > 1.8 * Math.abs(dy);   // decided once: a mostly horizontal move to the right
    if (sw.ok === false) { end(); return; }
    if (sw.ok) { hint.classList.add('on'); hint.classList.toggle('go', dx >= NEED); hint.style.transform = 'translate(' + Math.min(64, Math.max(0, dx * 0.6)) + 'px, -50%)'; }
  }, { passive: true });
  document.addEventListener('touchend', (e) => {
    if (!sw) return; const t = e.changedTouches[0], dx = t.clientX - sw.x, dy = t.clientY - sw.y, ok = sw.ok && dx >= NEED && Math.abs(dy) < 90 && e.timeStamp - sw.t < 900, since = sw.at; end();
    if (ok && NAV.popAt < since) navGo(-1);   // unless the browser's own gesture has already gone back
  }, { passive: true });
  document.addEventListener('touchcancel', end, { passive: true });
  /* the desktop app has no browser around it: give it the usual keys and the mouse's back button */
  if (/Electron/i.test(window.navigator.userAgent || '')) {
    document.addEventListener('keydown', (e) => { const back = (e.altKey && e.key === 'ArrowLeft') || (e.metaKey && e.key === '['), fwd = (e.altKey && e.key === 'ArrowRight') || (e.metaKey && e.key === ']');
      if ((back || fwd) && !/^(input|textarea|select)$/i.test((e.target && e.target.tagName) || '')) { e.preventDefault(); navGo(back ? -1 : 1); } });
    window.addEventListener('mouseup', (e) => { if (e.button === 3 || e.button === 4) { e.preventDefault(); navGo(e.button === 3 ? -1 : 1); } });
    /* and the two-finger swipe of a trackpad, which a browser would have turned into Back by itself */
    let wx = 0, wt = 0, lock = 0;
    window.addEventListener('wheel', (e) => { const now = Date.now(); if (now < lock) return; if (now - wt > 240) wx = 0; wt = now;
      if (e.ctrlKey || Math.abs(e.deltaY) >= Math.abs(e.deltaX) || swipeBlocked(e.target)) { wx = 0; return; }
      wx += e.deltaX; if (Math.abs(wx) >= 180) { const d = wx < 0 ? -1 : 1; wx = 0; lock = now + 900; navGo(d); } }, { passive: true });
  }
}
/* the interpreter and its case bank are one tool on the pulmonary side: a bar says where they sit and switches between them */
function toolBar() {
  const n = bankCount();
  return h('div', { class: 'toolbar', 'data-toolbar': mode }, [
    h('nav', { class: 'crumbs', 'aria-label': 'Where this page sits' }, [h('button', { type: 'button', class: 'lnk', 'data-crumb-side': 'pulm', text: 'Pulmonary', onclick: () => setMode('side', { side: 'pulm' }) }), h('span', { 'aria-hidden': 'true', text: '›' }), h('span', { class: 'tb-step', text: 'Function' }), h('span', { 'aria-hidden': 'true', text: '›' }), h('b', { text: 'PFT interpreter' })]),
    h('div', { class: 'views sub', role: 'group', 'aria-label': 'PFT interpreter' }, [
      h('button', { type: 'button', class: 'vw', 'data-view': 'case', text: 'Interpret', onclick: () => setMode('case') }),
      h('button', { type: 'button', class: 'vw', 'data-view': 'bank', onclick: () => setMode('bank') }, ['Case bank', h('span', { class: 'bn', id: 'bank-n', hidden: n ? null : '', text: n ? String(n) : '' })])])]);
}

/* ---------------------------------------------------------------- dispatcher */
function render() {
  if (!stepList().some(x => x.id === step)) step = 'ctx';
  closePop();
  widgets = [];
  NAV.y0 = window.scrollY;   // where the page being replaced was scrolled to
  readerLeave(); roundsLeave();
  const main = $('main'); main.textContent = '';
  if (ED && mode !== 'learn') mode = 'home';   // an edition has a front page and its pages, nothing else
  if (mode === 'home') { lastSide = null; stepHome(); }
  else if (mode === 'side') stepSide();
  else if (mode === 'lib') stepLibrary();
  else if (mode === 'labs') stepLabs();
  else if (mode === 'calcs') stepCalcs();
  else if (mode === 'rounds') stepRounds();
  else if (mode === 'ask') stepAsk();
  else if (mode === 'note') stepNote();
  else if (mode === 'learn') stepLearn();
  else if (mode === 'bank') stepBank();
  else {
    main.appendChild(toolBar());
    main.appendChild(topCard());
    P.TESTS.forEach(t => { if (S.tests[t.key] && !t.hidden) main.appendChild(testSection(t.key)); });
    if (!P.TESTS.some(t => S.tests[t.key] && !t.hidden)) main.appendChild(h('p', { class: 'fine empty-page', text: 'Tap the tests that were performed, or pick a quick set.' }));
  }
  const sn = sideNow(); if (sn) lastSide = sn;
  renderPreview();
  sync();
  measureSteps();
  fitPreview();
  navSync();
}

/* ------------------------------------------------------------------ new case */
function wireHeader() {
  const b = $('new-case');
  b.addEventListener('click', () => {
    if (!newArmed) {
      newArmed = true; b.textContent = 'Click again to clear'; b.classList.add('danger');
      clearTimeout(newTimer); newTimer = setTimeout(() => { newArmed = false; b.textContent = 'New case'; b.classList.remove('danger'); }, 3500);
      return;
    }
    clearTimeout(newTimer); newArmed = false; b.textContent = 'New case'; b.classList.remove('danger');
    priorAdded = false; loadState(freshState(), 'ctx', 'Cleared');
  });
  // the report marks the section that is being edited: follow the focus on the page
  $('main').addEventListener('focusin', (e) => {
    const sec = e.target.closest && e.target.closest('[data-mod]');
    const id = sec ? sec.getAttribute('data-mod') : (e.target.closest && e.target.closest('#top') ? 'ctx' : '');
    if (!id || id === step) return;
    step = id;
    const cur = SECKEY[step] || step;
    document.querySelectorAll('#pv .sec').forEach(el => el.classList.toggle('cur', el.getAttribute('data-sec') === cur));
  });
  const brand = document.querySelector('.brand');
  if (brand) { brand.setAttribute('role', 'link'); brand.setAttribute('tabindex', '0'); brand.title = 'Home'; brand.addEventListener('click', () => setMode('home')); brand.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setMode('home'); } }); }
  const openView = (v) => { if (v.indexOf('ed:') === 0) edOpen(v.slice(3)); else if (SIDES[v]) setMode('side', { side: v }); else setMode(v); };
  document.querySelectorAll('header.top .vw').forEach(v => v.addEventListener('click', () => openView(v.getAttribute('data-view'))));
  document.querySelectorAll('.tb[data-tab]').forEach(t => { if (!t.hasAttribute('data-nav-back')) t.addEventListener('click', () => openView(t.getAttribute('data-tab'))); });
  wireNav();
  /* the magnifier opens the library with its search ready (an edition has no library: its front page has the search) */
  const find = $('find'); if (find) find.addEventListener('click', () => { const to = ED ? 'home' : 'lib'; if (mode !== to) setMode(to); const q = $(ED ? 'home-search' : 'lib-search'); if (q) { q.focus(); q.select(); } });
  /* v8.34: the speech bubble opens Ask; there is none in an edition or in the desktop app, which never contacts the internet */
  const ask = $('ask'); if (ask) { if (!askAvail()) ask.hidden = true; else ask.addEventListener('click', () => { if (mode !== 'ask') setMode('ask'); const q = $('ask-q'); if (q) q.focus(); }); }
  /* v8.41: the page icon opens the note writer; an edition has none */
  const note = $('note'); if (note) { if (!noteAvail()) note.hidden = true; else note.addEventListener('click', () => { if (mode !== 'note') setMode('note'); }); }
  wireTheme(); wirePalette(); roundsProbe();
}
