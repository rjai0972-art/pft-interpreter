/* ========================================================================== Home
   The front door: the fellow's guide through the fellowship — a hero, a progress strip (resume, the case bank, the echo
   logbook, the next exam), then the areas grouped by where the fellow stands: clinic, bronchoscopy suite, ICU, the probe,
   the record — each a tile with its featured topics and labs. */
const LAST_KEY = 'pft.last.v1';
function lastVisited() { try { const v = JSON.parse(localStorage.getItem(LAST_KEY) || 'null'); return v && v.topic ? v : null; } catch (e) { return null; } }
function rememberVisit(topic) {
  try { const cat = learnCatOf(topic); const t = cat.topics[topic]; if (t) localStorage.setItem(LAST_KEY, JSON.stringify({ topic: topic, title: t.title, cat: cat.title })); } catch (e) { /* storage is a convenience */ }
}
/* the featured links of each area: topic ids (missing ones are skipped) */
const HOME_AREAS = [
  { id: 'airway', title: 'Anatomy & bronchoscopy', icon: 'lungs', sub: 'From the cells of the airway to the Campbell diagram; the bronchial tree in 3D, CT anatomy (drawn and real scans), EBUS stations, bronchoscopy practice', links: [['start', 'Syllabus'], ['tree', 'Bronchial tree 3D'], ['ct', 'CT anatomy'], ['stations', 'EBUS stations'], ['heartlung', 'Heart–lung lab'], ['transport', 'Oxygen lab']] },
  { id: 'vent', icon: 'vent', sub: 'Invasive and non-invasive support, every setting on the ventilator, the waveforms, and a simulator with a screen and breathing lungs', links: [['vent_basics', 'Modes'], ['vent_settings', 'Settings'], ['vent_waves', 'Waveforms'], ['vent_sim', 'Simulator']] },
  { id: 'ecmo', icon: 'circuit', sub: 'VV and VA: the circuit, the physiology, selection, anticoagulation, emergencies, liberation — a circuit lab with guided scenarios, and fourteen bedside scenarios', links: [['ecmo_lab', 'Circuit lab'], ['ecmo_cases', 'Scenarios'], ['ecmo_vv', 'VV physiology'], ['ecmo_va', 'VA physiology']] },
  { id: 'hl', title: 'Heart–lung interaction', icon: 'hl', sub: 'Kenny’s approach to mechanical heart–lung interaction: the bag, the box and the tube; the Campbell diagram and the work of breathing; the Guyton diagram; the two on one axis, animated through a breath in health and in sickness (auto-PEEP, pulmonary oedema, the two ARDS, cirrhosis, weaning)', links: [['hl_start', 'The approach'], ['hl_campbell', 'Campbell diagram'], ['hl_guyton', 'Guyton diagram'], ['hl_union', 'On one axis'], ['hl_sick', 'In sickness']] },
  { id: 'hemo', title: 'Haemodynamics', icon: 'heart', sub: 'Filling pressures and gradients, the pulmonary artery catheter on a beating heart and floated in three dimensions, the numbers (TPG, DPG, PAPi, CPO) with a hemos calculator and the limits of each, shock and the right ventricle', links: [['hemo_lab', 'Swan–Ganz lab'], ['hemo_float', 'Float the Swan in 3D'], ['hemo_calc', 'Hemos calculator'], ['hemo_cases', 'Shock scenarios'], ['ln_fix', 'Fix the line'], ['ln_us', 'Vascular ultrasound'], ['hemo_numbers', 'The numbers'], ['hemo_shock', 'Shock']] },
  { id: 'drips', title: 'ICU infusions', icon: 'drip', sub: 'Pressors, inotropes, vasodilators, sedation, analgesia and paralysis: indications, dosing and titration, monitoring, contraindications, and the trials — with a drip calculator', links: [['drips_vaso', 'Vasopressors'], ['drips_sed', 'Sedation'], ['drips_calc', 'Drip calculator'], ['drips_cases', 'Scenarios']] },
  { id: 'echo', icon: 'probe', sub: 'Point-of-care echo: the windows and views (drawn and real), the anatomy on the screen, LV/RV/pericardium/IVC, RUSH and lung ultrasound, then the full study by the numbers (chamber sizes, diastology, the valves, venous Doppler) — with a scanning simulator, a quiz, and your case logbook for the boards', links: [['echo_views', 'The views'], ['echo_lab', 'Scanning lab'], ['echo_valves', 'Valves'], ['echo_diastology', 'Diastology']] },
  { id: 'monitor', icon: 'monitor', sub: 'The arterial line and its fluid column, CVP and its waves, cardiac output without a Swan (FloTrac and the HemoSphere, the ClearSight cuff, PiCCO), capnography, oximetry, NIRS, ICP, oesophageal and bladder pressures — set-up, pitfalls, troubleshooting; waveform patterns checked against real recordings; putting lines in with ultrasound', links: [['ln_art_patterns', 'Waveform patterns'], ['ln_fix', 'Fix the line'], ['ln_cvc', 'Line insertion'], ['mon_co', 'Output without a Swan'], ['mon_capno', 'Capnography'], ['mon_art', 'Arterial line'], ['mon_screen', 'Screen scenarios']] },
  { id: 'ecg', title: 'Conduction & ECG', icon: 'ecg', sub: 'How conduction writes the twelve leads — the classic lesions played, and a bench where every element of the system and every wall is a dial, each lead is shown as the sum of its parts, and the reading is made from the traces', links: [['ecglab', 'ECG lab'], ['conduction', 'Conduction bench'], ['leads', 'Lead placement']] },
  { id: 'cancer', title: 'Nodules & screening', icon: 'nodule', sub: 'Nodules, incidental findings and screening: Fleischner, Lung-RADS, the risk models, the VA programme', links: [['nodules', 'Nodules'], ['screening', 'Screening'], ['incidentals', 'Incidentals']] },
  { id: 'proc', icon: 'needle', sub: 'Twenty-three bedside procedures in eight groups, from lines and access to the pleura. Each has when to do it and when not to, the sites side by side with a landmark drawing, the steps, a checklist and a one-page sheet. Intubation is one page, with a buddy that works out the plan for one patient. Procedural sedation has its evidence on one page and a recorder that charts vitals and doses and writes the note', links: [['proc_g_lines', 'Lines & access'], ['proc_rsi', 'Intubation'], ['rsi_buddy', 'Intubation buddy'], ['sed_record', 'Sedation recorder']] },
  { id: 'pft', icon: 'loop', sub: 'How a study is read: z-scores, patterns, DLCO, volumes, challenge tests, the phrasing — with the examples', links: [['basics', 'Reading a PFT'], ['spiro', 'Spirometry'], ['vol', 'Lung volumes'], ['dlco', 'DLCO']] }
];
function homeIcon(kind) {
  const svg = sv('svg', { viewBox: '0 0 64 48', class: 'ht-icon', 'aria-hidden': 'true' });
  const p = (d, cls) => svg.appendChild(sv('path', { d: d, class: cls || 'hi-line' }));
  if (kind === 'calc') { p('M14 6 H50 V42 H14 Z', 'hi-fill'); p('M20 12 H44 V20 H20 Z', 'hi-line'); [[22, 27], [32, 27], [42, 27], [22, 35], [32, 35]].forEach(q => p('M' + (q[0] - 2) + ' ' + q[1] + ' h4', 'hi-line')); p('M42 33 v5 M39.5 35.5 h5', 'hi-line'); }
  if (kind === 'loop') { p('M8 40 L8 8', 'hi-axis'); p('M8 40 L58 40', 'hi-axis'); p('M12 40 C 14 12 30 6 44 14 C 52 20 56 34 56 40 C 48 44 20 44 12 40 Z', 'hi-fill'); p('M12 40 C 14 12 30 6 44 14 C 52 20 56 34 56 40', 'hi-line hi-anim'); }
  if (kind === 'lungs') { p('M32 6 L32 20', 'hi-line'); p('M32 20 L22 28 M32 20 L42 28', 'hi-line'); p('M28 22 C 14 22 8 34 10 44 L26 44 C 30 44 30 36 28 22 Z', 'hi-fill'); p('M36 22 C 50 22 56 34 54 44 L38 44 C 34 44 34 36 36 22 Z', 'hi-fill'); }
  if (kind === 'vent') { p('M6 36 L14 36 L14 12 L26 12 L26 36 L40 36 C 46 36 48 30 48 24', 'hi-line hi-anim'); p('M6 44 L58 44', 'hi-axis'); p('M50 36 L58 36', 'hi-line'); }
  if (kind === 'circuit') { p('M18 10 C 10 10 10 38 18 38 L34 38', 'hi-line hi-anim'); p('M34 38 L46 38 C 54 38 54 10 46 10 L18 10', 'hi-line hi-anim2'); svg.appendChild(sv('rect', { x: 40, y: 16, width: 12, height: 16, rx: 2, class: 'hi-fill' })); svg.appendChild(sv('circle', { cx: 18, cy: 38, r: 5, class: 'hi-fill' })); }
  if (kind === 'hl') { p('M8 40 L8 8', 'hi-axis'); p('M8 40 L58 40', 'hi-axis'); p('M12 12 C 20 30 30 36 56 38', 'hi-line'); p('M12 38 C 24 36 34 24 40 10', 'hi-line hi-anim'); p('M14 30 L30 18 L50 14', 'hi-axis'); svg.appendChild(sv('circle', { cx: 31, cy: 29, r: 3.5, class: 'hi-fill' })); }
  if (kind === 'heart') { p('M32 44 C 10 30 6 16 16 10 C 24 6 30 12 32 16 C 34 12 40 6 48 10 C 58 16 54 30 32 44 Z', 'hi-fill'); p('M8 26 L22 26 L26 18 L30 34 L34 22 L38 26 L56 26', 'hi-line hi-anim'); }
  if (kind === 'ecg') { p('M4 28 L16 28 L20 20 L24 36 L28 10 L32 40 L36 28 L60 28', 'hi-line hi-anim'); }
  if (kind === 'drip') { svg.appendChild(sv('rect', { x: 22, y: 4, width: 20, height: 26, rx: 4, class: 'hi-fill' })); p('M22 14 L42 14 M32 30 L32 44', 'hi-line'); svg.appendChild(sv('circle', { cx: 32, cy: 36, r: 2.5, class: 'hi-dot' })); p('M26 22 L38 22', 'hi-line hi-anim'); }
  if (kind === 'monitor') { svg.appendChild(sv('rect', { x: 6, y: 6, width: 52, height: 36, rx: 4, class: 'hi-fill' })); p('M10 30 L18 30 L22 14 L26 34 L30 24 L34 30 L54 30', 'hi-line hi-anim'); p('M10 36 L54 36', 'hi-axis'); }
  if (kind === 'probe') { p('M32 8 L12 42 L52 42 Z', 'hi-fill'); svg.appendChild(sv('rect', { x: 26, y: 2, width: 12, height: 8, rx: 2, class: 'hi-line' })); p('M24 24 C 28 20 36 20 40 24 M20 32 C 27 26 37 26 44 32', 'hi-line hi-anim'); }
  if (kind === 'nodule') { svg.appendChild(sv('circle', { cx: 32, cy: 24, r: 20, class: 'hi-fill' })); svg.appendChild(sv('circle', { cx: 32, cy: 24, r: 20, class: 'hi-line' })); svg.appendChild(sv('circle', { cx: 40, cy: 18, r: 5, class: 'hi-dot' })); p('M14 24 C 20 14 44 14 50 24', 'hi-line'); }
  if (kind === 'needle') { p('M8 42 L24 26', 'hi-line hi-anim'); p('M22 28 L40 10 L46 16 L28 34 Z', 'hi-fill'); p('M22 28 L40 10 L46 16 L28 34 Z', 'hi-line'); p('M43 13 L52 4 M47 1 L55 9 M30 20 L34 24 M35 15 L39 19', 'hi-line'); }
  if (kind === 'bank') { svg.appendChild(sv('rect', { x: 10, y: 10, width: 44, height: 30, rx: 3, class: 'hi-fill' })); p('M10 18 L54 18 M18 26 L46 26 M18 32 L38 32', 'hi-line'); }
  if (kind === 'tool') { p('M10 40 L10 8 L54 8 L54 40 Z', 'hi-fill'); p('M16 32 L22 22 L28 28 L34 16 L40 26 L48 18', 'hi-line hi-anim'); }
  return svg;
}
/* v8.13: the interpreter is a banner across the top of the grid and the twelve areas sit below it in full rows.
   v8.7: one balanced grid. Twelve equal tiles (the interpreter and the eleven areas) — four, three, two or one to a row, every row
   full — each with its setting, its icon and name, two lines of what is inside (the whole description on hover) and four doors;
   then the record as three equal tiles, and the labs as chips. */
function homeTile(o) {
  const links = (o.links || []).slice(0, 4);
  const linkEls = links.length ? h('div', { class: 'ht-links' }, links.map(l => h('button', { type: 'button', class: 'ht-link', 'data-home-link': l[0], text: l[1], onclick: (e) => { e.stopPropagation(); l[2](); } }))) : null;
  const head = h('div', { class: 'ht-head' }, [homeIcon(o.icon), h('div', { class: 'ht-name' }, [h('h3', { text: o.title }), h('span', { class: 'ht-badge' }, [o.tag && o.badge ? h('span', { class: 'ht-tag', text: o.tag + ' · ' }) : null, h('span', { class: 'ht-n', text: o.badge || o.tag || '' })])])]);
  const sub = tip(h('p', { class: 'ht-sub', text: o.sub }), o.sub, o.title);
  return h('div', { class: 'ht' + (o.kind ? ' ' + o.kind : ''), 'data-home-tile': o.id, 'data-home-setting': o.setting || null, role: 'link', tabindex: '0', 'aria-label': o.title,
    onclick: () => o.go(), onkeydown: (e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); o.go(); } } }, [head, sub, linkEls]);
}
const HOME_ORDER = [['interpret', 'clinic'], ['calc', 'bedside'], ['pft', 'clinic'], ['cancer', 'clinic'], ['airway', 'bronch'], ['proc', 'bedside'], ['vent', 'icu'], ['ecmo', 'icu'], ['hemo', 'icu'], ['hl', 'icu'], ['drips', 'icu'], ['monitor', 'icu'], ['ecg', 'icu'], ['echo', 'probe']];
const HOME_SETTING = { clinic: 'Clinic', bronch: 'Bronchoscopy suite', bedside: 'Bedside', icu: 'ICU', probe: 'With the probe', record: 'The record' };
function homeProgress(goLearn) {
  const chips = [];
  const last = lastVisited();
  const n = bankCount(); chips.push(h('button', { type: 'button', class: 'ch home-chip', 'data-home-prog': 'bank', text: 'Case bank: ' + (n ? n + ' saved' : 'empty'), onclick: () => setMode('bank') }));
  try {
    if (typeof elLoad === 'function' && typeof ELOG !== 'undefined') {
      const c = ELOG.counters(elLoad(), new Date());
      chips.push(h('button', { type: 'button', class: 'ch home-chip', 'data-home-prog': 'log', text: 'Echo log: TTE ' + c.tte + '/150 · TEE ' + c.tee + '/50', onclick: goLearn('echo_log') }));
    }
  } catch (e) { /* the logbook is optional here */ }
  chips.push(tip(h('span', { class: 'home-chip static', 'data-home-prog': 'nbe', tabindex: '0', text: 'CCEeXAM 26 Jan 2027' }), 'NBE Examination of Special Competence in Critical Care Echocardiography: 26 January 2027; registration closes 22 December 2026. The logbook counts toward the 150 TTE and 50 TEE.', 'The next exam'));
  return h('div', { class: 'home-progress', 'data-home-progress': '1' }, chips);
}
function stepHome() {
  const goLearn = (topic) => () => { learnTerm = ''; setMode('learn', { topic: topic }); };
  const goCase = () => { mode = 'case'; render(); window.scrollTo(0, 0); const mm = $('main'); if (mm) mm.focus({ preventScroll: true }); };
  const areaTile = (id, setting) => {
    if (id === 'interpret') return homeTile({ id: 'interpret', setting: setting, tag: HOME_SETTING[setting], kind: 'tool', icon: 'loop', title: 'PFT interpreter', badge: 'tool', sub: 'Enter a study — spirometry, lung volumes, DLCO, challenge tests, 6MWD — and get a clinic-ready reading in the ERS/ATS 2022 language, with the prior for comparison.', go: goCase,
      links: [['case', 'New case', () => { priorAdded = false; loadState(freshState(), 'ctx'); }], ['examples', 'Worked examples', goLearn('examples')], ['bank', 'Case bank', () => setMode('bank')], ['basics', 'How it reads', goLearn('basics')]] });
    if (id === 'calc') { const n = window.PFT_CALC.ORDER.length;
      return homeTile({ id: 'calc', setting: setting, tag: HOME_SETTING[setting], kind: 'tool calc', icon: 'calc', title: 'Scores & calculators', badge: 'tool', sub: 'An acid-base analyser that works a gas through to its likely causes, and ' + n + ' scores with their arithmetic and sources: MELD-Na, Child-Pugh, ASCVD, Wells, SOFA, eGFR and the rest.', go: goLearn('calc_start'),
        links: [['calc_acid', 'Acid-base', goLearn('calc_acid')], ['calc_meld', 'MELD-Na', goLearn('calc_meld')], ['calc_ascvd', 'ASCVD', goLearn('calc_ascvd')], ['calc_start', 'All ' + n, goLearn('calc_start')]] }); }
    const a = HOME_AREAS.filter(x => x.id === id)[0]; if (!a) return null;
    const cat = LEARN_CATS.filter(c => c.id === a.id)[0]; if (!cat) return null;
    const first = cat.groups[0].ids[0];
    const links = a.links.filter(l => cat.topics[l[0]]).map(l => [l[0], l[1], goLearn(l[0])]);
    cat.groups.reduce((x, g) => x.concat(g.ids), []).forEach(tid => { if (links.length < 4 && cat.topics[tid] && !links.some(l => l[0] === tid)) links.push([tid, cat.topics[tid].short || cat.topics[tid].title.split(/[:—(]/)[0].trim(), goLearn(tid)]); });
    const n = cat.groups.reduce((x, g) => x + g.ids.filter(tid => cat.topics[tid]).length, 0);
    return homeTile({ id: a.id, setting: setting, tag: HOME_SETTING[setting], kind: 'learn', icon: a.icon, title: a.title || cat.title, badge: n + (n === 1 ? ' topic' : ' topics'), sub: a.sub, go: () => { learnTerm = ''; setMode('learn', { topic: first, index: true }); }, links: links });
  };
  const last = lastVisited(), lastOk = last && LEARN_CATS.some(c => c.topics[last.topic]);
  const results = h('div', { class: 'ix-list home-results', 'data-home-results': '1', hidden: true, 'aria-live': 'polite' }, []);
  const search = h('div', { class: 'home-search' }, [(() => { const g = sv('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false' }); g.appendChild(sv('circle', { cx: 10.5, cy: 10.5, r: 6.5 })); g.appendChild(sv('path', { d: 'M15.5 15.5 21 21' })); return g; })(),
    h('input', { type: 'search', id: 'home-search', 'data-home-search': '1', placeholder: 'Search topics, labs, thresholds', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Search the guide', oninput: (e) => {
      const hits = homeSearch(e.target.value), root = document.querySelector('[data-home]'); results.textContent = ''; results.hidden = !hits; if (root) root.classList.toggle('searching', !!hits);
      if (hits) { hits.forEach(x => results.appendChild(h('button', { type: 'button', class: 'ix-row', 'data-home-hit': x.id, onclick: goLearn(x.id) }, [h('span', { class: 'ix-tx' }, [h('span', { class: 'ix-t', text: x.title }), h('span', { class: 'ix-s', text: x.cat + (x.where ? ' · ' + x.where : '') })])]))); if (!hits.length) results.appendChild(h('p', { class: 'ix-none', text: 'Nothing matches. Try a shorter word.' })); }
    } })]);
  const hero = h('section', { class: 'home-top' }, [
    h('h2', { class: 'home-word' }, ['PulmCrit Daddy', h('i', { 'aria-hidden': 'true' })]),
    h('p', { class: 'home-tag', text: 'A fellow’s guide through pulmonary & critical care.' }),
    search, results,
    lastOk ? h('button', { type: 'button', class: 'home-continue', 'data-home-resume': last.topic, onclick: goLearn(last.topic) }, [h('span', { class: 'k', text: 'Continue' }), h('b', { text: last.title })]) : null,
    homeProgress(goLearn)]);
  const grid = h('section', { class: 'home-grid', 'data-home-grid': '1', 'aria-label': 'The guide' }, HOME_ORDER.map(x => areaTile(x[0], x[1])).filter(Boolean));
  const record = h('section', { class: 'home-record', 'data-home-record': '1', 'aria-label': 'Keeping the record' }, [
    homeTile({ id: 'bank', setting: 'record', tag: HOME_SETTING.record, kind: 'tool', icon: 'bank', title: 'Case bank', badge: bankCount() ? bankCount() + ' saved' : 'empty', sub: 'PFT cases saved on this computer with their readings, review notes and ratings. Export a backup before moving machines.', go: () => setMode('bank'), links: [] }),
    homeTile({ id: 'log', setting: 'record', tag: HOME_SETTING.record, kind: 'tool', icon: 'probe', title: 'Echo logbook', badge: '150 TTE · 50 TEE', sub: 'Your de-identified case log toward the echo boards: values, derived numbers, images, review, counters against the 150 TTE / 50 TEE targets, exports and a printable packet.', go: goLearn('echo_log'), links: [] }),
    homeTile({ id: 'boards', setting: 'record', tag: HOME_SETTING.record, kind: 'tool', icon: 'tool', title: 'Boards and certificates', badge: 'ABIM · NBE · ELSO', sub: 'ABIM Pulmonary Disease and Critical Care Medicine: the areas here map to the blueprint. NBE CCEeXAM (critical care echo): 26 January 2027, registration closes 22 December 2026; 150 TTE and 50 TEE in the logbook. ELSO adult ECMO certification counts hours outside fellowship — keep that log separately.', go: goLearn('echo_log'), links: [] })
  ]);
  const labs = h('section', { class: 'home-labs' }, [h('h3', { text: 'Labs and scenarios' }), h('div', { class: 'home-chips' }, [
    ['calc_acid', 'Acid-base analyser'], ['heartlung', 'Heart–lung lab'], ['transport', 'Oxygen-dissociation lab'], ['ventilation', 'Spirometer & A–a'], ['tree', 'Bronchial tree 3D'], ['ct', 'CT anatomy'], ['stations', 'EBUS stations'], ['vent_waves', 'Ventilator waveforms'], ['vent_sim', 'Ventilator simulator'], ['ecmo_lab', 'ECMO circuit lab'], ['ecmo_cases', 'ECMO scenarios'], ['hemo_lab', 'Swan–Ganz lab'], ['hemo_float', 'Float the Swan (3D)'], ['hemo_calc', 'Hemos calculator'], ['mon_co', 'Which output monitor?'], ['mon_flotrac', 'FloTrac & HemoSphere'], ['mon_tptd', 'PiCCO curve'], ['ln_fix', 'Fix the line'], ['ln_us', 'Vascular ultrasound'], ['rsi_buddy', 'Intubation buddy'], ['sed_record', 'Sedation recorder'], ['proc_start', 'Procedure checklists'], ['rsi_preox', 'Safe apnoea time'], ['hemo_cases', 'Shock scenarios'], ['drips_calc', 'Drip calculator'], ['drips_cases', 'Drip scenarios'], ['echo_lab', 'Echo scanning lab'], ['echo_quiz', 'Echo quiz'], ['echo_log', 'Echo logbook'], ['echo_values', 'Chamber sizes'], ['echo_diastology', 'Diastology'], ['echo_valves', 'Valve calculators'], ['echo_veins', 'Venous Doppler'], ['mon_art', 'Arterial-line lab'], ['mon_screen', 'Haemodynamic screen'], ['mon_capno', 'Capnography lab'], ['ecglab', 'ECG lab'], ['conduction', 'Conduction bench'], ['leads', 'Lead placement'], ['nodules', 'Nodule advisor'], ['histo', 'Airway quiz'], ['hl_union', 'Heart–lung on one axis']
  ].filter(x => LEARN_CATS.some(c => c.topics[x[0]]) || ((window.PFT_PROC || {}).alias || {})[x[0]]).map(x => h('button', { type: 'button', class: 'ch home-chip', 'data-home-lab': x[0], text: x[1], onclick: goLearn(x[0]) })))]);
  $('main').appendChild(h('div', { class: 'home', 'data-home': '1' }, [hero, h('h3', { class: 'home-h', text: 'Areas' }), grid, h('h3', { class: 'home-h', text: 'The record' }), record, labs,
    h('p', { class: 'fine home-foot', text: 'Everything runs on this device; nothing is sent anywhere. Teaching models throughout: the directions are right, the numbers are illustrative, the local protocol governs care. A fellow’s own study aid, not a publication of any hospital or university.' })]));
}
/* search: every topic by its title, then by its kicker and headings, then by its text; all the words must be found at the same level */
let HOME_IX = null;
function homeText(v) { if (v == null) return ''; if (typeof v === 'string') return v; if (Array.isArray(v)) return v.map(homeText).join(' '); if (typeof v === 'object') return Object.keys(v).filter(k => k !== 'widget' && k !== 'fig' && k !== 'cls' && k !== 'links' && k !== 'src' && k !== 'go').map(k => homeText(v[k])).join(' '); return ''; }
function homeSearch(q) {
  const words = String(q || '').toLowerCase().split(/\s+/).filter(Boolean); if (!words.length || String(q).trim().length < 2) return null;
  if (!HOME_IX) { HOME_IX = []; LEARN_CATS.forEach(c => c.groups.forEach(g => g.ids.forEach(id => { const t = c.topics[id]; if (!t) return; const bl = t.blocks || [];
    const secs = bl.filter(x => x.sec), flat = secs.length ? bl.filter(x => !x.sec) : bl, al = (window.PFT_PROC || {}).alias || {};
    HOME_IX.push({ id: id, title: t.title, cat: c.title, a: (t.title + ' ' + (t.short || '') + ' ' + (t.alt || '')).toLowerCase(), b: ((t.kicker || '') + ' ' + c.title + ' ' + bl.map(x => (x.h || '') + ' ' + (typeof x.fold === 'string' ? x.fold : '')).join(' ')).toLowerCase(), c: homeText(flat).toLowerCase() });
    /* v8.16: each section of a long page is found on its own, under the id that opens it */
    secs.forEach(x => { const sid = Object.keys(al).filter(k => al[k][0] === id && al[k][1] === 'sec-' + x.sec)[0]; if (!sid) return;
      HOME_IX.push({ id: sid, title: x.title, cat: c.title + ' · ' + t.title, a: (x.title + ' ' + (x.alt || '')).toLowerCase(), b: ((x.sub || '') + ' ' + (x.blocks || []).map(y => y.h || '').join(' ')).toLowerCase(), c: homeText(x.blocks || []).toLowerCase() }); }); }))); }
  const all = (hay) => words.every(w => hay.indexOf(w) >= 0), out = [[], [], []];
  HOME_IX.forEach(x => { if (all(x.a)) out[0].push(x); else if (all(x.a + ' ' + x.b)) out[1].push(x); else if (all(x.a + ' ' + x.b + ' ' + x.c)) out[2].push({ id: x.id, title: x.title, cat: x.cat, where: 'in the text' }); });
  return out[0].concat(out[1], out[2]).slice(0, 40);
}
