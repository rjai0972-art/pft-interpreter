/* ========================================================================== Ask (v8.34)
   A question to an AI engine, from inside the guide. It can be answered two ways:
     - inside Claude, by Claude, through the page's own access (the `sample` capability): no key is needed;
     - anywhere else, by any engine the reader chooses, with the reader's own key: Anthropic, OpenAI, Google, any service that
       speaks the OpenAI chat format (OpenRouter and most others), or an engine running on the reader's own computer.
   The key is held in the page for the visit unless the reader asks for it to be kept on the device. It is sent only to the
   address shown in the settings, in a request header, never in an address. The desktop app never contacts the internet and
   has no Ask; nor has an edition.
   Nothing an engine returns is treated as markup: an answer is drawn as text. Every answer is marked as unchecked and is
   followed by the pages of the guide on the same words, so the reader has somewhere to check it. */
const ASK_KEY = 'pft.ask.v1';
const ASK_ENGINES = [
  { id: 'anthropic', name: 'Anthropic (Claude)', kind: 'anthropic', base: 'https://api.anthropic.com/v1', model: 'claude-sonnet-5-5' },
  { id: 'openai', name: 'OpenAI', kind: 'openai', base: 'https://api.openai.com/v1', model: '' },
  { id: 'gemini', name: 'Google (Gemini)', kind: 'gemini', base: 'https://generativelanguage.googleapis.com/v1beta', model: '' },
  { id: 'openrouter', name: 'OpenRouter (many engines, one key)', kind: 'openai', base: 'https://openrouter.ai/api/v1', model: '' },
  { id: 'local', name: 'An engine on this computer (Ollama, LM Studio)', kind: 'openai', base: 'http://localhost:11434/v1', model: '', nokey: true },
  { id: 'other', name: 'Another service (OpenAI-compatible)', kind: 'openai', base: '', model: '' }];
const ASK_CLAUDE = { id: 'claude', name: 'Claude (through this page)', kind: 'sample' };
const ASK_SYSTEM = 'You are answering a quick question from a clinician (a physician, nurse, pharmacist or respiratory therapist) inside a study guide to pulmonary and critical care medicine. Rules. 1: Lead with the answer in one or two sentences, then the few numbers or steps that matter, with units. 2: Use United States practice, drug names and units unless asked otherwise. 3: Name the guideline or trial you rely on, with its year, only when you are confident it exists; never invent a citation, a dose or a statistic. 4: Say plainly when you are unsure, when the evidence is weak or disputed, and when your knowledge may be out of date. 5: This is general information for a professional, not advice about a particular patient; do not ask for, and do not repeat, anything that could identify a patient. 6: Keep it under about 250 words unless asked for more. Write plain text in short paragraphs, with simple dashes for lists and no tables.';
const ASK_EXAMPLES = ['What are Light’s criteria, and when do they mislead?', 'How is driving pressure measured, and what target is used in ARDS?', 'How do I recognise auto-PEEP on the ventilator screen, and what do I do first?', 'What does a rising lactate with a normal blood pressure make you look for?'];
/* things that look like they could identify a patient: asked about before anything is sent */
const ASK_PHI = /\b(mrn|dob|ssn)\b|\b\d{7,}\b|\b\d{1,2}[\/-]\d{1,2}[\/-](19|20)\d{2}\b|\b\d{3}-\d{2}-\d{4}\b/i;
const ASK = { engine: 'anthropic', bases: {}, models: {}, keys: {}, remember: false, open: false, turns: [], busy: false, ctrl: null, sample: undefined, list: null, note: '', phi: '', draft: '', loaded: false };

const askAvail = () => !ED && window.location.protocol !== 'pft:';
function askLoad() {
  if (ASK.loaded) return; ASK.loaded = true; const s = prefGet(ASK_KEY); if (!s || typeof s !== 'object') return;
  const obj = (v) => { const o = {}; if (v && typeof v === 'object') Object.keys(v).forEach(k => { if (typeof v[k] === 'string') o[k] = v[k]; }); return o; };
  if (ASK_ENGINES.some(e => e.id === s.engine)) ASK.engine = s.engine; ASK.bases = obj(s.bases); ASK.models = obj(s.models); ASK.remember = s.remember === true; if (ASK.remember) ASK.keys = obj(s.keys);
}
/* what is kept on the device: the engine, its address and its name always; a key only when the reader asked for that */
function askSave() { prefSet(ASK_KEY, { engine: ASK.engine === 'claude' ? 'anthropic' : ASK.engine, bases: ASK.bases, models: ASK.models, remember: ASK.remember, keys: ASK.remember ? ASK.keys : undefined }); }
/* inside Claude the page can ask Claude itself; found out once, and the page is drawn again when the answer comes */
function askSample() {
  if (ASK.sample !== undefined) return; ASK.sample = null; const c = window.claude; if (!c || typeof c.use !== 'function') return;
  try { Promise.resolve(c.use('sample')).then(s => { if (typeof s === 'function') { ASK.sample = s; ASK.engine = 'claude'; if (mode === 'ask') render(); } }).catch(() => { /* not offered here */ }); } catch (e) { /* not offered here */ }
}
const askEngines = () => (ASK.sample ? [ASK_CLAUDE] : []).concat(ASK_ENGINES);
const askEngine = () => askEngines().filter(e => e.id === ASK.engine)[0] || askEngines()[0];
const askBase = (e) => String(ASK.bases[e.id] != null ? ASK.bases[e.id] : e.base || '').trim().replace(/\/+$/, '');
const askModel = (e) => String(ASK.models[e.id] != null ? ASK.models[e.id] : e.model || '').trim();
const askKeyOf = (e) => String(ASK.keys[e.id] || '').trim();
const askReady = () => { const e = askEngine(); return e.kind === 'sample' ? !!ASK.sample : !!(askBase(e) && askModel(e) && (e.nokey || askKeyOf(e))); };

/* ---------------------------------------------------------------- the three ways a service is spoken to */
function askJson(r) {
  return r.text().then(t => { let d = null; try { d = JSON.parse(t); } catch (e) { /* not JSON */ }
    if (!r.ok) { const m = d && (d.error ? (d.error.message || d.error) : d.message), err = new Error(typeof m === 'string' ? m : ''); err.status = r.status; throw err; }
    if (!d) throw new Error('The service did not answer in the form expected.'); return d; });
}
function askHeaders(e, key) {
  return e.kind === 'anthropic' ? { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' } : e.kind === 'gemini' ? { 'x-goog-api-key': key } : key ? { authorization: 'Bearer ' + key } : {};
}
function askRequest(e, msgs, signal) {
  const base = askBase(e), model = askModel(e), hd = Object.assign({ 'content-type': 'application/json' }, askHeaders(e, askKeyOf(e))), post = (url, body) => fetch(url, { method: 'POST', signal: signal, headers: hd, body: JSON.stringify(body) }).then(askJson);
  if (e.kind === 'anthropic') return post(base + '/messages', { model: model, max_tokens: 1200, system: ASK_SYSTEM, messages: msgs }).then(d => (d.content || []).filter(x => x && x.type === 'text').map(x => x.text).join(''));
  if (e.kind === 'gemini') return post(base + '/models/' + encodeURIComponent(model.replace(/^models\//, '')) + ':generateContent', { system_instruction: { parts: [{ text: ASK_SYSTEM }] }, contents: msgs.map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })) })
    .then(d => ((((d.candidates || [])[0] || {}).content || {}).parts || []).map(p => (p && p.text) || '').join(''));
  return post(base + '/chat/completions', { model: model, messages: [{ role: 'system', content: ASK_SYSTEM }].concat(msgs) }).then(d => { const c = (((d.choices || [])[0] || {}).message || {}).content; return typeof c === 'string' ? c : Array.isArray(c) ? c.map(x => (x && x.text) || '').join('') : ''; });
}
function askListModels(e) {
  return fetch(askBase(e) + '/models', { headers: askHeaders(e, askKeyOf(e)) }).then(askJson).then(d => (e.kind === 'gemini'
    ? (d.models || []).filter(m => !m.supportedGenerationMethods || m.supportedGenerationMethods.indexOf('generateContent') >= 0).map(m => String(m.name || '').replace(/^models\//, ''))
    : (d.data || []).map(m => m && m.id)).filter(x => typeof x === 'string' && x).slice(0, 300));
}
function askWhy(err, e) {
  if (err && (err.name === 'AbortError' || err.code === 'cancelled')) return 'Stopped.';
  if (err && err.code === 'not_granted') return 'Claude was not allowed to answer from this page.';
  if (err && err.code === 'rate_limited') return 'Claude is busy for this account. Try again shortly.';
  const s = err && err.status, m = err && err.message ? ' The service said: ' + String(err.message).slice(0, 220) : '';
  if (s === 401 || s === 403) return 'The service refused the key.' + (e.kind === 'anthropic' ? ' Anthropic also refuses requests from a web page for organisations with some data-retention or HIPAA settings.' : '') + m;
  if (s === 404) return 'The service does not know that engine name, or the address is wrong.' + m;
  if (s === 429) return 'The service says this key has reached its limit. Try again shortly.' + m;
  if (s) return 'The service answered with an error (' + s + ').' + m;
  if (err && err.code) return 'Claude could not answer (' + err.code + ').';
  return 'The request did not reach the service. Check the address and the connection. Some services do not accept requests from a web page, and a hospital network or a browser extension can block them.';
}

/* ---------------------------------------------------------------- the pages of the guide on the same words */
const ASK_STOP = ' the and for with without what when why how are was were does did can could should would which who this that these those from into than then there their about after before between during over under your you our its been being have has had not any some more most less very much many first second used use tell look make made give given ';
function askHits(q) {
  homeSearch('zz'); if (!HOME_IX) return [];
  const words = String(q).toLowerCase().replace(/[^a-z0-9\s-]/g, ' ').split(/\s+/).filter((w, i, a) => w.length >= 3 && ASK_STOP.indexOf(' ' + w + ' ') < 0 && a.indexOf(w) === i).slice(0, 12); if (!words.length) return [];
  return HOME_IX.map(x => { let s = 0; words.forEach(w => { if (x.a.indexOf(w) >= 0) s += 6; else if (x.b.indexOf(w) >= 0) s += 2; else if (x.c.indexOf(w) >= 0) s += 1; }); return { x: x, s: s }; })
    .filter(r => r.s >= 6 && topicKnown(((window.PFT_PROC || {}).alias || {})[r.x.id] ? ((window.PFT_PROC || {}).alias || {})[r.x.id][0] : r.x.id)).sort((p, n) => n.s - p.s).slice(0, 3).map(r => r.x);
}

/* ---------------------------------------------------------------- an answer, drawn as text */
function askInline(s) { return String(s).split(/(\*\*[^*\n]+\*\*)/g).filter(Boolean).map(p => /^\*\*[^*\n]+\*\*$/.test(p) ? h('b', { text: p.slice(2, -2) }) : document.createTextNode(p.replace(/`/g, ''))); }
function askText(t) {
  const out = [], item = /^\s*([-*•]|\d+[.)])\s+/;
  String(t).replace(/\r/g, '').split(/\n{2,}/).forEach(par => { const lines = par.split('\n').filter(l => l.trim()); if (!lines.length) return;
    if (lines.every(l => item.test(l))) { out.push(h('ul', { class: 'ask-ul' }, lines.map(l => h('li', {}, askInline(l.replace(item, '')))))); return; }
    lines.forEach(l => { const hd = l.match(/^\s*#{1,4}\s+(.*)$/); out.push(hd ? h('p', { class: 'ask-h' }, askInline(hd[1])) : item.test(l) ? h('p', { class: 'ask-li' }, askInline('– ' + l.replace(item, ''))) : h('p', {}, askInline(l))); }); });
  return out;
}
function askAnswer(t, i) {
  const live = ASK.busy && i === ASK.turns.length - 1;
  return h('div', { class: 'ask-a' + (t.err ? ' bad' : ''), 'data-ask-a': String(i), 'aria-live': 'polite' }, [h('p', { class: 'ask-by', text: t.by })].concat(
    t.a ? askText(t.a) : [], t.err ? [h('p', { class: 'ask-err', 'data-ask-err': '1', text: t.err })] : [], live && !t.a ? [h('p', { class: 'ask-wait', 'data-ask-wait': '1', text: 'Thinking…' })] : []));
}
function askPaint(i) { const old = document.querySelector('[data-ask-a="' + i + '"]'); if (old && ASK.turns[i]) old.parentNode.replaceChild(askAnswer(ASK.turns[i], i), old); }

/* ---------------------------------------------------------------- asking */
function askSend(q, sure) {
  q = String(q || '').trim(); if (!q || ASK.busy) return;
  if (!askReady()) { ASK.open = true; ASK.note = 'Choose an engine first.'; ASK.draft = q; render(); return; }
  if (!sure && ASK_PHI.test(q)) { ASK.phi = q; ASK.draft = q; render(); return; }
  const e = askEngine(), turn = { q: q, a: '', err: '', by: e.kind === 'sample' ? 'Claude' : e.name.split(' (')[0] + ' · ' + askModel(e), hits: askHits(q) };
  const msgs = []; ASK.turns.slice(-5).forEach(t => { if (t.a) { msgs.push({ role: 'user', content: t.q }); msgs.push({ role: 'assistant', content: t.a }); } }); msgs.push({ role: 'user', content: q });
  ASK.turns.push(turn); ASK.phi = ''; ASK.draft = ''; ASK.note = ''; ASK.busy = true; ASK.ctrl = typeof AbortController === 'function' ? new AbortController() : null; const i = ASK.turns.length - 1, signal = ASK.ctrl ? ASK.ctrl.signal : undefined;
  render();
  const run = e.kind === 'sample'
    ? Promise.resolve().then(() => ASK.sample(msgs.map((m, k) => (k === 0 ? { role: 'user', content: ASK_SYSTEM + '\n\n' + m.content } : m)), { signal: signal, cache: false, onText: (x) => { if (x && typeof x.text === 'string') { turn.a = x.text; askPaint(i); } } })).then(r => (r && r.text) || turn.a)
    : askRequest(e, msgs, signal);
  run.then(txt => { turn.a = String(txt || '').trim(); if (!turn.a) turn.err = 'The engine returned nothing.'; }, err => { if (err && typeof err.text === 'string' && err.text) turn.a = err.text; turn.err = askWhy(err, e); })
    .then(() => { ASK.busy = false; ASK.ctrl = null; if (mode === 'ask') { render(); const box = $('ask-q'); if (box && !('ontouchstart' in window)) box.focus(); } });
}
function askStop() { if (ASK.ctrl) ASK.ctrl.abort(); }

/* ---------------------------------------------------------------- the page */
function askIcon() { const svg = sv('svg', { viewBox: '0 0 64 48', class: 'ht-icon', 'aria-hidden': 'true' }); svg.appendChild(sv('path', { d: 'M10 8 H54 a4 4 0 0 1 4 4 V30 a4 4 0 0 1-4 4 H30 L20 43 V34 H10 a4 4 0 0 1-4-4 V12 a4 4 0 0 1 4-4 Z', class: 'hi-fill' })); svg.appendChild(sv('path', { d: 'M17 17 H47 M17 24 H38', class: 'hi-line' })); return svg; }
function askSettings() {
  const e = askEngine(), id = e.id, fld = (label, node, hint) => h('label', { class: 'ask-f' }, [h('span', { class: 'ask-fl', text: label }), node, hint ? h('span', { class: 'fine', text: hint }) : null]);
  const set = (store) => (ev) => { store[id] = ev.target.value; askSave(); askSummary(); };
  const sel = h('select', { id: 'ask-engine', 'data-ask-set': 'engine', onchange: (ev) => { ASK.engine = ev.target.value; ASK.list = null; ASK.note = ''; askSave(); render(); } }, askEngines().map(x => h('option', { value: x.id, selected: x.id === id, text: x.name })));
  if (e.kind === 'sample') return h('div', { class: 'ask-set', 'data-ask-settings': '1' }, [fld('Engine', sel, 'Claude answers through this page, under the account of whoever has it open. No key is needed.'),
    h('div', { class: 'ask-set-foot' }, [h('button', { type: 'button', class: 'btn sm', 'data-ask-done': '1', text: 'Done', onclick: () => { ASK.open = false; render(); } })])]);
  const list = h('datalist', { id: 'ask-models' }, (ASK.list || []).map(m => h('option', { value: m })));
  const listBtn = h('button', { type: 'button', class: 'btn sm quiet', 'data-ask-list': '1', text: 'List its engines', onclick: () => { ASK.note = 'Asking the service…'; askNote();
    askListModels(e).then(a => { ASK.list = a; ASK.note = a.length ? a.length + ' engines listed: choose one in the box.' : 'The service listed no engines.'; if (a.length && !askModel(e)) ASK.models[id] = a[0]; askSave(); if (mode === 'ask') render(); }, err => { ASK.note = askWhy(err, e); askNote(); }); } });
  return h('div', { class: 'ask-set', 'data-ask-settings': '1' }, [
    fld('Engine', sel, id === 'local' ? 'Nothing leaves this computer. The local engine has to be running and has to allow requests from this page.' : id === 'other' ? 'Any service that accepts the OpenAI chat format: give its address.' : null),
    fld('Address', h('input', { type: 'url', id: 'ask-base', 'data-ask-set': 'base', value: askBase(e), placeholder: 'https://…/v1', autocomplete: 'off', spellcheck: 'false', oninput: set(ASK.bases) }), 'The question and the key go to this address and nowhere else.'),
    e.nokey ? null : fld('Your key', h('input', { type: 'password', id: 'ask-key', 'data-ask-set': 'key', value: askKeyOf(e), placeholder: 'Paste the key from your own account', autocomplete: 'off', spellcheck: 'false', oninput: (ev) => { ASK.keys[id] = ev.target.value.trim(); askSave(); askSummary(); } }), 'From your own account with that service. It is never part of this guide and is not sent to its author.'),
    fld('Engine name', h('div', { class: 'ask-row' }, [h('input', { type: 'text', id: 'ask-model', 'data-ask-set': 'model', list: 'ask-models', value: askModel(e), placeholder: 'the model’s name, as the service spells it', autocomplete: 'off', spellcheck: 'false', oninput: set(ASK.models) }), list, listBtn])),
    e.nokey ? null : h('label', { class: 'ask-check' }, [h('input', { type: 'checkbox', 'data-ask-set': 'remember', checked: ASK.remember, onchange: (ev) => { ASK.remember = ev.target.checked; askSave(); askSummary(); } }), h('span', { text: 'Keep the key on this device. Leave this off on a shared computer: the key is then forgotten when the page is closed.' })]),
    h('p', { class: 'fine ask-note', 'data-ask-note': '1', 'aria-live': 'polite', text: ASK.note }),
    h('div', { class: 'ask-set-foot' }, [
      e.nokey ? null : h('button', { type: 'button', class: 'btn sm quiet', 'data-ask-forget': '1', text: 'Forget the key', onclick: () => { delete ASK.keys[id]; askSave(); ASK.note = 'Key forgotten.'; render(); } }),
      h('button', { type: 'button', class: 'btn sm', 'data-ask-done': '1', text: 'Done', onclick: () => { ASK.open = false; ASK.note = ''; render(); } })])]);
}
function askNote() { const n = document.querySelector('[data-ask-note]'); if (n) n.textContent = ASK.note; }
function askSummaryText() {
  const e = askEngine(); if (e.kind === 'sample') return 'Engine: Claude, through this page. No key is needed.';
  if (!askReady()) return 'No engine is set up yet. Choose one and add your own key; nothing is sent until you ask.';
  return 'Engine: ' + e.name.split(' (')[0] + ' · ' + askModel(e) + '. ' + (e.nokey ? 'It runs on this computer.' : ASK.remember ? 'The key is kept on this device.' : 'The key is held for this visit only.');
}
function askSummary() { const n = document.querySelector('[data-ask-summary]'); if (n) { n.textContent = askSummaryText(); n.parentNode.setAttribute('data-ask-ready', String(askReady())); } }
function stepAsk() {
  const main = $('main');
  if (!askAvail()) { main.appendChild(h('div', { class: 'home lib ask', 'data-ask': 'off' }, [h('section', { class: 'home-top lib-top' }, [h('h2', { class: 'home-word lib-word' }, ['Ask', h('i', { 'aria-hidden': 'true' })]), h('p', { class: 'home-tag', text: 'Ask is not part of the desktop app, which never contacts the internet. It is on the website.' })])])); return; }
  askLoad(); askSample();
  const open = ASK.open || !askReady(), send = () => { const box = $('ask-q'); askSend(box ? box.value : ''); };
  const turns = ASK.turns.map((t, i) => h('article', { class: 'ask-turn', 'data-ask-turn': String(i) }, [
    h('p', { class: 'ask-q' }, [h('span', { class: 'ask-by', text: 'You' }), t.q]), askAnswer(t, i),
    t.a ? h('div', { class: 'ask-under' }, [h('p', { class: 'fine ask-flag', text: 'An AI answer. Nobody has checked it: confirm any dose or threshold before acting on it.' }),
      h('button', { type: 'button', class: 'lnk', 'data-ask-copy': String(i), text: 'Copy', onclick: () => { const done = () => toast('Answer copied'); try { navigator.clipboard.writeText(t.a).then(done, () => toast('Copying is not allowed here. Select the text instead.')); } catch (e) { toast('Copying is not allowed here. Select the text instead.'); } } })]) : null,
    t.hits.length ? h('div', { class: 'ask-hits', 'data-ask-hits': String(t.hits.length) }, [h('span', { class: 'rtags-k', text: 'In this guide' })].concat(t.hits.map(x => h('button', { type: 'button', class: 'ch home-chip', 'data-ask-hit': x.id, title: x.cat, text: x.title, onclick: goLearnTopic(x.id) })))) : null,
    t.hits.length ? roundsChips(t.hits.reduce((a, x) => a.concat(roundsKeysOfTopic(((window.PFT_PROC || {}).alias || {})[x.id] ? ((window.PFT_PROC || {}).alias || {})[x.id][0] : x.id)), []), 4) : null]));
  const box = h('textarea', { id: 'ask-q', class: 'ask-box', rows: '3', 'data-ask-q': '1', placeholder: 'A question a colleague could answer in a minute. No names, dates of birth or record numbers.', 'aria-label': 'Your question',
    onkeydown: (ev) => { if (ev.key === 'Enter' && (ev.metaKey || ev.ctrlKey)) { ev.preventDefault(); send(); } } }); box.value = ASK.draft || '';
  main.appendChild(h('div', { class: 'home lib ask', 'data-ask': 'on', 'data-ask-engine': askEngine().id }, [
    h('section', { class: 'home-top lib-top' }, [h('nav', { class: 'crumbs', 'aria-label': 'Where this page sits' }, [h('button', { type: 'button', class: 'lnk', 'data-crumb': 'home', text: 'Home', onclick: () => setMode('home') })]),
      h('p', { class: 'home-hello', text: 'A quick question' }), h('h2', { class: 'home-word lib-word' }, ['Ask', h('i', { 'aria-hidden': 'true' })]),
      h('p', { class: 'home-tag', text: 'An answer from an AI engine of your choosing. Read it as a colleague’s first thought, then check it.' })]),
    h('ul', { class: 'ask-warn', 'data-ask-warn': '1' }, [
      h('li', {}, [h('b', { text: 'Where it goes.' }), ' Your question leaves this device and goes to the engine you choose, under your own account. Nothing else in the guide does.']),
      h('li', {}, [h('b', { text: 'No patients.' }), ' Do not type a name, a date of birth, a record number or anything else that could identify someone.']),
      h('li', {}, [h('b', { text: 'Unchecked.' }), ' An engine can be confidently wrong, its knowledge stops at a date, and it does not know your patient or your local protocol.'])]),
    h('section', { class: 'ask-engine', 'data-ask-ready': String(askReady()) }, [h('p', { class: 'ask-sum', 'data-ask-summary': '1', text: askSummaryText() }),
      open ? null : h('button', { type: 'button', class: 'lnk', 'data-ask-change': '1', text: 'Change', onclick: () => { ASK.open = true; render(); } })]),
    open ? askSettings() : null,
    h('div', { class: 'ask-log', 'data-ask-log': String(ASK.turns.length) }, turns),
    ASK.phi ? h('div', { class: 'ask-phi', 'data-ask-phi': '1', role: 'alert' }, [h('p', { text: 'This looks as if it may hold something that identifies a patient (a long number, a date, or the letters MRN or DOB). Take it out before sending.' }),
      h('div', { class: 'ask-row' }, [h('button', { type: 'button', class: 'btn sm', 'data-ask-edit': '1', text: 'Edit the question', onclick: () => { ASK.phi = ''; render(); const b = $('ask-q'); if (b) b.focus(); } }),
        h('button', { type: 'button', class: 'btn sm quiet', 'data-ask-sure': '1', text: 'It identifies no one: send', onclick: () => askSend(ASK.phi, true) })])]) : null,
    h('div', { class: 'ask-form' }, [box,
      h('div', { class: 'ask-row' }, [ASK.busy ? h('button', { type: 'button', class: 'btn', 'data-ask-stop': '1', text: 'Stop', onclick: askStop }) : h('button', { type: 'button', class: 'btn primary', 'data-ask-send': '1', text: 'Ask', onclick: send }),
        ASK.turns.length && !ASK.busy ? h('button', { type: 'button', class: 'btn quiet', 'data-ask-clear': '1', text: 'Clear the conversation', onclick: () => { ASK.turns = []; ASK.phi = ''; ASK.draft = ''; render(); } }) : null,
        h('span', { class: 'fine', text: 'Ctrl or ⌘ with Enter sends.' })]),
      ASK.turns.length ? null : h('div', { class: 'home-chips ask-ex', 'data-ask-examples': '1' }, [h('span', { class: 'rs-lab', text: 'For example' })].concat(ASK_EXAMPLES.map(x => h('button', { type: 'button', class: 'ch home-chip', 'data-ask-example': '1', text: x, onclick: () => { const b = $('ask-q'); if (b) { b.value = x; b.focus(); } } }))))]),
    h('p', { class: 'fine home-foot', text: 'The conversation is kept in this page only and is gone when the page is closed. The guide’s author sees none of it.' })]));
}
/* the way in from the home page: a row beside the library's */
function homeAskRow() {
  if (!askAvail()) return null;
  return h('button', { type: 'button', class: 'lib-row home-lib home-ask', 'data-home-ask': '1', onclick: () => setMode('ask') }, [askIcon(),
    h('span', { class: 'lr-tx' }, [h('b', { text: 'Ask' }), h('span', { text: 'A quick question to an AI engine of your choosing; its answers are unchecked' })]), h('span', { class: 'lr-go', 'aria-hidden': 'true', text: '›' })]);
}
