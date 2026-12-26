/* ========================================================================== Home and the two sides
   The front door welcomes whoever arrives and shows the guide as two sides, Pulmonary and Critical care, each a numbered
   path. A side has its own page (stepSide) where every step carries its areas and tools as tiles. */
const LAST_KEY = 'pft.last.v1';
function lastVisited() { try { const v = JSON.parse(localStorage.getItem(LAST_KEY) || 'null'); return v && v.topic ? v : null; } catch (e) { return null; } }
function rememberVisit(topic) {
  try { const cat = learnCatOf(topic); const t = cat.topics[topic]; if (t) localStorage.setItem(LAST_KEY, JSON.stringify({ topic: topic, title: t.title, cat: cat.title })); } catch (e) { /* storage is a convenience */ }
  noteRecent(topic);
}
/* the featured links of each area: topic ids (missing ones are skipped) */
const HOME_AREAS = [
  { id: 'airway', title: 'Anatomy & bronchoscopy', icon: 'lungs', sub: 'From the cells of the airway to the Campbell diagram; the bronchial tree in 3D, CT anatomy (drawn and real scans), EBUS stations, bronchoscopy practice', links: [['start', 'Syllabus'], ['tree', 'Bronchial tree 3D'], ['ct', 'CT anatomy'], ['stations', 'EBUS stations'], ['heartlung', 'Heart–lung lab'], ['transport', 'Oxygen lab']] },
  { id: 'vent', icon: 'vent', sub: 'Invasive and non-invasive support, every setting on the ventilator, the waveforms, and a simulator with a screen and breathing lungs', links: [['vent_basics', 'Modes'], ['vent_settings', 'Settings'], ['vent_waves', 'Waveforms'], ['vent_sim', 'Simulator']] },
  { id: 'ecmo', icon: 'circuit', sub: 'VV and VA: the circuit, the physiology, selection, anticoagulation, emergencies, liberation. At the bedside: a check that reads your numbers, the console value by value, and the labs to trend', links: [['ecmo_check', 'Bedside check'], ['ecmo_console', 'The console'], ['ecmo_labs', 'Labs to trend'], ['ecmo_lab', 'Circuit lab'], ['ecmo_cases', 'Scenarios'], ['ecmo_vv', 'VV physiology']] },
  { id: 'hl', title: 'Heart–lung interaction', icon: 'hl', sub: 'Kenny’s approach to mechanical heart–lung interaction: the bag, the box and the tube; the Campbell diagram and the work of breathing; the Guyton diagram; the two on one axis, animated through a breath in health and in sickness (auto-PEEP, pulmonary oedema, the two ARDS, cirrhosis, weaning)', links: [['hl_start', 'The approach'], ['hl_campbell', 'Campbell diagram'], ['hl_guyton', 'Guyton diagram'], ['hl_union', 'On one axis'], ['hl_sick', 'In sickness']] },
  { id: 'hemo', title: 'Haemodynamics', icon: 'heart', sub: 'Filling pressures and gradients, the pulmonary artery catheter on a beating heart and floated in three dimensions, the numbers (TPG, DPG, PAPi, CPO) with a hemos calculator and the limits of each, shock and the right ventricle', links: [['hemo_lab', 'Swan–Ganz lab'], ['hemo_float', 'Float the Swan in 3D'], ['hemo_calc', 'Hemos calculator'], ['hemo_cases', 'Shock scenarios'], ['ln_fix', 'Fix the line'], ['ln_us', 'Vascular ultrasound'], ['hemo_numbers', 'The numbers'], ['hemo_shock', 'Shock']] },
  { id: 'drips', title: 'ICU infusions', icon: 'drip', sub: 'Pressors, inotropes, vasodilators, sedation, analgesia and paralysis: indications, dosing and titration, monitoring, contraindications, and the trials — with a drip calculator', links: [['drips_vaso', 'Vasopressors'], ['drips_sed', 'Sedation'], ['drips_calc', 'Drip calculator'], ['drips_cases', 'Scenarios']] },
  { id: 'echo', icon: 'probe', sub: 'Point-of-care echo: the windows and views (drawn and real), the anatomy on the screen, LV/RV/pericardium/IVC, RUSH and lung ultrasound, then the full study by the numbers (chamber sizes, diastology, the valves, venous Doppler) — with a scanning simulator, a quiz, and your case logbook for the boards', links: [['echo_views', 'The views'], ['echo_lab', 'Scanning lab'], ['echo_valves', 'Valves'], ['echo_diastology', 'Diastology']] },
  { id: 'monitor', icon: 'monitor', sub: 'The arterial line and its fluid column, CVP and its waves, cardiac output without a Swan (FloTrac and the HemoSphere, the ClearSight cuff, PiCCO), capnography, oximetry, NIRS, ICP, oesophageal and bladder pressures — set-up, pitfalls, troubleshooting; waveform patterns checked against real recordings; putting lines in with ultrasound', links: [['ln_art_patterns', 'Waveform patterns'], ['ln_fix', 'Fix the line'], ['ln_cvc', 'Line insertion'], ['mon_co', 'Output without a Swan'], ['mon_capno', 'Capnography'], ['mon_art', 'Arterial line'], ['mon_screen', 'Screen scenarios']] },
  { id: 'ecg', title: 'Conduction & ECG', icon: 'ecg', sub: 'How conduction writes the twelve leads — the classic lesions played, and a bench where every element of the system and every wall is a dial, each lead is shown as the sum of its parts, and the reading is made from the traces', links: [['ecglab', 'ECG lab'], ['conduction', 'Conduction bench'], ['leads', 'Lead placement']] },
  { id: 'cancer', title: 'Nodules & screening', icon: 'nodule', sub: 'Nodules, incidental findings and screening: Fleischner, Lung-RADS, the risk models, the VA programme', links: [['nodules', 'Nodules'], ['screening', 'Screening'], ['incidentals', 'Incidentals']] },
  { id: 'proc', icon: 'needle', sub: 'Twenty-three bedside procedures in eight groups, from lines and access to the pleura. Each has when to do it and when not to, the sites side by side with a landmark drawing, the steps, a checklist and a one-page sheet. Intubation is one page, with a buddy that works out the plan for one patient. Procedural sedation has its evidence on one page and a recorder that charts vitals and doses and writes the note', links: [['proc_g_lines', 'Lines & access'], ['proc_rsi', 'Intubation'], ['rsi_buddy', 'Intubation buddy'], ['sed_record', 'Sedation recorder']] },
  { id: 'pft', title: 'Lung function tests', icon: 'loop', sub: 'How a study is read: z-scores, patterns, DLCO, volumes, challenge tests and the phrasing, with worked examples', links: [['basics', 'Reading a PFT'], ['spiro', 'Spirometry'], ['vol', 'Lung volumes'], ['dlco', 'DLCO']] }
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
  if (kind === 'tree') { p('M32 3 L32 17', 'hi-line'); p('M32 17 L19 28 M32 17 L45 28', 'hi-line'); p('M19 28 L11 42 M19 28 L25 42 M45 28 L39 42 M45 28 L53 42', 'hi-line hi-anim'); svg.appendChild(sv('circle', { cx: 25, cy: 23, r: 3.5, class: 'hi-dot' })); }
  if (kind === 'tool') { p('M10 40 L10 8 L54 8 L54 40 Z', 'hi-fill'); p('M16 32 L22 22 L28 28 L34 16 L40 26 L48 18', 'hi-line hi-anim'); }
  return svg;
}
/* v8.13: the interpreter is a banner across the top of the grid and the twelve areas sit below it in full rows.
   v8.7: one balanced grid. Twelve equal tiles (the interpreter and the eleven areas) — four, three, two or one to a row, every row
   full — each with its setting, its icon and name, two lines of what is inside (the whole description on hover) and four doors;
   then the record as three equal tiles, and the labs as chips. */
function homeTile(o) {
  const links = o.all ? (o.links || []) : (o.links || []).slice(0, 4);   // an edition's tile lists every page in it
  const linkEls = links.length ? h('div', { class: 'ht-links' }, links.map(l => h('button', { type: 'button', class: 'ht-link', 'data-home-link': l[0], text: l[1], onclick: (e) => { e.stopPropagation(); l[2](); } }))) : null;
  const head = h('div', { class: 'ht-head' }, [homeIcon(o.icon), h('div', { class: 'ht-name' }, [h('h3', { text: o.title }), h('span', { class: 'ht-badge' }, [o.tag && o.badge ? h('span', { class: 'ht-tag', text: o.tag + ' · ' }) : null, h('span', { class: 'ht-n', text: o.badge || o.tag || '' })])])]);
  const sub = tip(h('p', { class: 'ht-sub', text: o.sub }), o.sub, o.title);
  return h('div', { class: 'ht' + (o.kind ? ' ' + o.kind : ''), 'data-home-tile': o.id, 'data-home-setting': o.setting || null, role: 'link', tabindex: '0', 'aria-label': o.title,
    onclick: () => o.go(), onkeydown: (e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); o.go(); } } }, [head, sub, linkEls]);
}
/* v8.18: two sides. The guide is an approach to pulmonary and critical care, not a list of areas: each side is a numbered
   path of steps in the order the work is done, and every area, tool and group of procedures sits on a step. An area belongs
   to one side; Procedures splits by group; the calculators and the procedure basics belong to both.
   tiles: a Learn area id, 'a:<area>:<group>' for one group of an area, 'interpret' (the PFT interpreter), 'calc', or
   'g:<key>' for a group of procedures. */
const SIDES = {
  pulm: { id: 'pulm', title: 'Pulmonary', word: 'the pulmonary side', icon: 'lungs', kicker: 'The chest, from structure to the clinic',
    lead: 'Anatomy first, then physiology, then what is built on them: how lung function is measured and read, what a nodule needs, the bronchoscope and the pleura.',
    steps: [
      { key: 'intro', title: 'Introduction', line: 'What is on this side, and the order to read it in.', tiles: ['p:intro_pulm'] },
      { key: 'anatomy', title: 'Anatomy', line: 'Lobes, segments and nodes: on the model, on CT and through the scope.', tiles: ['a:airway:Anatomy'] },
      { key: 'physiology', title: 'Physiology', line: 'How the lung moves air and gas, before anything is measured.', tiles: ['a:airway:Physiology'] },
      { key: 'function', title: 'Lung function', line: 'How each part of the physiology is measured, and how a study is read.', tiles: ['pft', 'interpret'] },
      { key: 'nodule', title: 'The nodule', line: 'Found by accident or by screening: who is followed and who is sampled.', tiles: ['cancer'] },
      { key: 'bronchoscopy', title: 'Bronchoscopy', line: 'Deciding on it, preparing for it, and sampling through it.', tiles: ['a:airway:Bronchoscopy', 'g:bronch'] },
      { key: 'pleura', title: 'Pleura', line: 'Fluid and air: the needle, the drain and the emergency.', tiles: ['g:pleura'] }] },
  cc: { id: 'cc', title: 'Critical care', word: 'the critical care side', icon: 'monitor', kicker: 'The unit, from physiology to the bedside',
    lead: 'The anatomy the unit works on and the physiology that joins the ventilator to the circulation; then the order of a resuscitation: airway, breathing, circulation, the drugs and the machines that hold the patient there, and the lines that make it possible.',
    steps: [
      { key: 'intro', title: 'Introduction', line: 'What is on this side, and the order to read it in.', tiles: ['p:intro_cc'] },
      { key: 'anatomy', title: 'Anatomy', line: 'The heart on the screen, its wiring, the route through it, and the vessels under the probe.', tiles: ['p:echo_anatomy', 'p:conduction', 'p:leads', 'p:hemo_float', 'p:ln_us'] },
      { key: 'physiology', title: 'Physiology', line: 'Pressure, flow and resistance; and what a breath does to the heart.', tiles: ['a:hemo:Start', 'hl'] },
      { key: 'airway', title: 'Airway', line: 'Decide, prepare and intubate; and sedate safely for everything else.', tiles: ['g:airway', 'g:sed'] },
      { key: 'breathing', title: 'Breathing', line: 'The ventilator: how it breathes, every setting, the waveforms, and patients to set it for.', tiles: ['vent'] },
      { key: 'circulation', title: 'Circulation', line: 'Pressure, flow and the pump: measure them, watch them, image them, read the rhythm.', tiles: ['hemo', 'monitor', 'echo', 'ecg'] },
      { key: 'drugs', title: 'Drugs', line: 'What runs through the pumps: pressors, inotropes, sedation, paralysis.', tiles: ['drips'] },
      { key: 'support', title: 'Support', line: 'When the lungs or the heart need a circuit.', tiles: ['ecmo'] },
      { key: 'access', title: 'Lines and procedures', line: 'Access, drains and the bedside procedures of the unit.', tiles: ['g:lines', 'g:abdo', 'g:heart', 'g:bedside'] }] }
};
const SIDE_ORDER = ['pulm', 'cc'];
/* a part of an area shown as a stop of its own, and a group of procedures named for where it is shown */
const SIDE_PARTS = {
  'a:airway:Physiology': { title: 'Respiratory physiology', icon: 'hl', sub: 'Mechanics, airflow, ventilation and dead space, diffusion, V/Q, gas transport and the control of breathing, with the heart–lung lab, the oxygen dissociation lab and a spirometer you can breathe', links: [['heartlung', 'Heart–lung lab'], ['transport', 'Oxygen lab'], ['ventilation', 'Spirometer & A–a'], ['mechanics', 'Mechanics']] },
  'a:airway:Anatomy': { title: 'Anatomy and CT', icon: 'lungs', sub: 'The lungs from the lobes to the wall of the airway; the bronchial tree in 3D, CT anatomy (drawn and real scans) and the mediastinal nodal stations', links: [['tree', 'Bronchial tree 3D'], ['ct', 'CT anatomy'], ['stations', 'Nodal stations'], ['histo', 'Airway wall']] },
  'a:airway:Bronchoscopy': { title: 'Bronchoscopy: the practice', icon: 'lungs', sub: 'When it is indicated and how safe it is, the preparation, sedation and topical anaesthesia, antithrombotics, lavage, biopsy and needle, infection and the ICU, EBUS-TBNA', links: [['bronch_basics', 'When and how safe'], ['bal', 'Lavage'], ['sampling', 'Biopsy & needle'], ['ebus', 'EBUS-TBNA']] },
  'g:bronch': { title: 'Bronchoscopy: step by step' },
  /* v8.33: a single page as a stop (p:<page>), and the opening group of the haemodynamics area as the circulation's physiology */
  'p:intro_pulm': { title: 'Start here', icon: 'lungs', sub: 'What the pulmonary side holds and the order to read it in: anatomy, physiology, then lung function, the nodule, bronchoscopy and the pleura' },
  'p:intro_cc': { title: 'Start here', icon: 'monitor', sub: 'What the critical care side holds and the order to read it in: anatomy, physiology, then airway, breathing, circulation, drugs, ECMO and the lines' },
  'p:echo_anatomy': { title: 'The heart on the screen', icon: 'probe', sub: 'The chambers, the valves and the walls as each echo view cuts them' },
  'p:conduction': { title: 'The conduction system', icon: 'ecg', sub: 'From the node to the fibre, element by element, and what a lesion in each writes on the trace' },
  'p:leads': { title: 'Where the leads sit', icon: 'ecg', sub: 'The electrodes on the chest and limbs, and what each lead looks at' },
  'p:hemo_float': { title: 'The right heart, from inside', icon: 'heart', sub: 'The route of a catheter from the vein to the wedge, in three dimensions and by its real distances' },
  'p:ln_us': { title: 'The vessels under the probe', icon: 'needle', sub: 'Artery from vein on ultrasound, and the anatomy of each access site' },
  'a:hemo:Start': { title: 'Pressure, flow and resistance', icon: 'heart', sub: 'The circulation as a circuit, what a pulmonary artery catheter measures, and preload, afterload and contractility', links: [['hemo_intro', 'Pressure and flow'], ['hemo_swan', 'The catheter'], ['hemo_determinants', 'Preload, afterload']] }
};
const tileCat = (t) => (t.indexOf('a:') === 0 ? t.split(':')[1] : t);
const partGroup = (t) => { const p = t.split(':'), cat = LEARN_CATS.filter(c => c.id === p[1])[0]; return cat ? cat.groups.filter(g => g.title === p[2])[0] || null : null; };
let sideId = 'pulm', lastSide = null;   // the side page being shown; the last side the reader was demonstrably on
const procHub = (key) => ((window.PFT_PROC || {}).HUBS || []).filter(x => x.key === key)[0] || null;
/* which side a topic is on: 'pulm', 'cc', or null when it serves both (the calculators, Before you start) */
function sideOfTopic(id) {
  const viaPage = SIDE_ORDER.filter(sid => SIDES[sid].steps.some(st => st.tiles.indexOf('p:' + id) >= 0)); if (viaPage.length === 1) return viaPage[0];
  const cat = learnCatOf(id), hit = (sid, t) => SIDES[sid].steps.some(st => st.tiles.some(x => tileCat(x) === t));
  if (cat.id === 'proc') { const g = cat.groups.filter(x => x.ids.indexOf(id) >= 0)[0]; if (!g || !g.key) return null; return SIDE_ORDER.filter(sid => hit(sid, 'g:' + g.key))[0] || null; }
  const on = SIDE_ORDER.filter(sid => hit(sid, cat.id)); return on.length === 1 ? on[0] : null;
}
/* the Learn areas of a side in the order of its steps ('' for the areas that serve both: Procedures, the calculators) */
function catsOfSide(sid) {
  const own = (c) => SIDE_ORDER.filter(x => SIDES[x].steps.some(st => st.tiles.some(t => tileCat(t) === c.id)));
  if (!sid) return LEARN_CATS.filter(c => own(c).length !== 1);
  if (!SIDES[sid]) return [];
  return SIDES[sid].steps.reduce((a, st) => a.concat(st.tiles), []).map(t => LEARN_CATS.filter(c => c.id === tileCat(t) && own(c).length === 1)[0]).filter((c, i, a) => c && a.indexOf(c) === i);
}
/* the side to show as current: the page's own, or for a page on both sides the one the reader came from */
function sideNow() { return mode === 'home' || mode === 'lib' || mode === 'labs' || mode === 'calcs' || mode === 'rounds' || mode === 'ask' || (mode === 'learn' && learnCatOf(learnTopic).id === 'calc') ? null : mode === 'side' ? sideId : (mode === 'case' || mode === 'bank') ? 'pulm' : (sideOfTopic(learnTopic) || lastSide); }
/* a side as a walk: every tile in order, with where it leads */
function sideStops(sid) { const out = []; SIDES[sid].steps.forEach((st, i) => st.tiles.forEach(t => { if (t === 'interpret') return; const x = stopInfo(t);   // v8.33: the interpreter is a tool beside the path, not a stop on it
  if (x) out.push(Object.assign({}, x, { stop: t, side: sid, step: st, stepN: i + 1 })); })); return out; }
function stopInfo(t) {
  if (t === 'interpret') return { title: 'PFT interpreter', go: () => setMode('case') };
  if (t === 'calc') return { title: 'Scores & calculators', topic: 'calc_start', go: () => setMode('learn', { topic: 'calc_start', index: true }) };
  if (t.indexOf('p:') === 0) { const id = t.slice(2), c = LEARN_CATS.filter(x => x.topics[id])[0]; return c && edHas(id) ? { title: (SIDE_PARTS[t] || {}).title || c.topics[id].short || c.topics[id].title, topic: id, go: () => setMode('learn', { topic: id }) } : null; }
  if (t.indexOf('g:') === 0) { const hb = procHub(t.slice(2)); return hb ? { title: (SIDE_PARTS[t] || hb).title, topic: hb.id, n: hb.ids.length, go: () => setMode('learn', { topic: hb.id }) } : null; }
  if (t.indexOf('a:') === 0) { const g = partGroup(t); return g ? { title: SIDE_PARTS[t].title, topic: g.ids[0], n: g.ids.length, go: () => setMode('learn', { topic: g.ids[0] }) } : null; }
  const cat = LEARN_CATS.filter(c => c.id === t)[0], a = HOME_AREAS.filter(x => x.id === t)[0]; if (!cat) return null;
  return { title: (a && a.title) || cat.title, topic: cat.groups[0].ids[0], n: cat.groups.reduce((x, g) => x + g.ids.filter(id => cat.topics[id]).length, 0), go: () => setMode('learn', { topic: cat.groups[0].ids[0], index: true }) };
}
/* where the page being read sits on its side, and the stops before and after it */
function sideFlow() {
  const sid = sideNow(); if (!sid || mode === 'home' || mode === 'side') return null;
  const stops = sideStops(sid); let cur = null;
  if (mode === 'case' || mode === 'bank') cur = 'interpret';
  else { const cat = learnCatOf(learnTopic), g = cat.groups.filter(x => x.ids.indexOf(learnTopic) >= 0)[0];
    if (cat.id === 'proc') cur = g && g.key ? 'g:' + g.key : null;
    else { const mine = stops.filter(x => tileCat(x.stop) === cat.id), part = g ? mine.filter(x => x.stop === 'a:' + cat.id + ':' + g.title)[0] : null, whole = mine.filter(x => x.stop === cat.id)[0]; cur = (learnIndex && whole) ? whole.stop : part ? part.stop : whole ? whole.stop : mine.length ? mine[0].stop : null; } }   // an area shown in parts: the part this topic is in, else the area whole
  if (stops.some(x => x.stop === 'p:' + learnTopic) && mode === 'learn' && !learnIndex) cur = 'p:' + learnTopic;   // v8.33: a page that is a stop of its own
  const i = stops.findIndex(x => x.stop === cur); if (i < 0) return null;
  return { side: SIDES[sid], at: stops[i], prev: stops[i - 1] || null, next: stops[i + 1] || null, pos: i + 1, of: stops.length };
}
function homeProgress(goLearn) {
  const chips = [];
  const n = bankCount(); chips.push(h('button', { type: 'button', class: 'ch home-chip', 'data-home-prog': 'bank', text: 'PFT case bank: ' + (n ? n + ' saved' : 'empty'), onclick: () => setMode('bank') }));
  try {
    if (typeof elLoad === 'function' && typeof ELOG !== 'undefined') {
      const c = ELOG.counters(elLoad(), new Date());
      chips.push(h('button', { type: 'button', class: 'ch home-chip', 'data-home-prog': 'log', text: 'Echo log: TTE ' + c.tte + '/150 · TEE ' + c.tee + '/50', onclick: goLearn('echo_log') }));
    }
  } catch (e) { /* the logbook is optional here */ }
  chips.push(tip(h('span', { class: 'home-chip static', 'data-home-prog': 'nbe', tabindex: '0', text: 'CCEeXAM 26 Jan 2027' }), 'NBE Examination of Special Competence in Critical Care Echocardiography: 26 January 2027; registration closes 22 December 2026. The logbook counts toward the 150 TTE and 50 TEE.', 'The next exam'));
  return h('div', { class: 'home-progress', 'data-home-progress': '1' }, chips);
}
const goLearnTopic = (topic) => () => { learnTerm = ''; setMode('learn', { topic: topic }); };
/* one tile of a step: the interpreter, the calculators, a group of procedures, or a Learn area */
function sideTile(t, sid, step) {
  const goLearn = goLearnTopic, tag = step ? step.title : '';
  if (t === 'interpret') return homeTile({ id: 'interpret', setting: step && step.key, tag: tag, kind: 'lab', icon: 'loop', title: 'PFT interpreter', badge: 'tool', sub: 'Enter a study (spirometry, lung volumes, DLCO, challenge tests, a walk) and get a reading in the ERS/ATS 2022 language, with the prior for comparison.', go: () => setMode('case'),
    links: [['case', 'New case', () => { priorAdded = false; loadState(freshState(), 'ctx'); }], ['examples', 'Worked examples', goLearn('examples')], ['bank', 'Case bank', () => setMode('bank')], ['basics', 'How it reads', goLearn('basics')]] });
  if (t === 'calc') { const n = window.PFT_CALC.ORDER.length, pick = sid === 'pulm' ? [['calc_acid', 'Acid-base'], ['calc_aagrad', 'A–a gradient'], ['calc_lights', 'Light’s criteria']] : [['calc_acid', 'Acid-base'], ['calc_sofa', 'SOFA'], ['calc_meld', 'MELD-Na']];
    return homeTile({ id: 'calc', setting: step && step.key, tag: tag, kind: 'tool calc', icon: 'calc', title: 'Scores & calculators', badge: 'tool', sub: 'An acid-base analyser that works a gas through to its likely causes, and ' + n + ' scores with their arithmetic and sources: MELD-Na, Child-Pugh, ASCVD, Wells, SOFA, eGFR and the rest.', go: goLearn('calc_start'),
      links: pick.filter(l => window.PFT_CALC.topics[l[0]]).map(l => [l[0], l[1], goLearn(l[0])]).concat([['calc_start', 'All ' + n, goLearn('calc_start')]]) }); }
  if (t.indexOf('p:') === 0) { const id = t.slice(2), c = LEARN_CATS.filter(x => x.topics[id])[0], sp = SIDE_PARTS[t] || {}; if (!c || !edHas(id)) return null; const tp = c.topics[id], ar = HOME_AREAS.filter(x => x.id === c.id)[0];
    return homeTile({ id: t, setting: step && step.key, tag: tag, kind: 'learn page', icon: sp.icon || (ar && ar.icon) || 'bank', title: sp.title || tp.short || tp.title, badge: c.id === 'intro' ? 'one page' : 'in ' + ((ar && ar.title) || c.title), sub: sp.sub || tp.kicker || tp.title, go: goLearn(id), links: [] }); }
  if (t.indexOf('a:') === 0) { const g = partGroup(t), sp = SIDE_PARTS[t], cat = LEARN_CATS.filter(c => c.id === tileCat(t))[0]; if (!g || !sp) return null;
    return homeTile({ id: t, setting: step && step.key, tag: tag, kind: 'learn', icon: sp.icon, title: sp.title, badge: g.ids.length + (g.ids.length === 1 ? ' topic' : ' topics'), sub: sp.sub, go: goLearn(g.ids[0]), links: sp.links.filter(l => cat.topics[l[0]]).map(l => [l[0], l[1], goLearn(l[0])]) }); }
  if (t.indexOf('g:') === 0) { const hb = procHub(t.slice(2)), PKK = window.PFT_PROC; if (!hb) return null;
    return homeTile({ id: hb.id, setting: step && step.key, tag: tag, kind: 'learn', icon: 'needle', title: (SIDE_PARTS[t] || hb).title, badge: hb.ids.length + (hb.ids.length === 1 ? ' page' : ' pages'), sub: hb.kicker, go: goLearn(hb.id), links: hb.ids.slice(0, 4).map(id => [id, PKK.short(id), goLearn(id)]) }); }
  const a = HOME_AREAS.filter(x => x.id === t)[0]; if (!a) return null;
  const cat = LEARN_CATS.filter(c => c.id === a.id)[0]; if (!cat) return null;
  const first = cat.groups[0].ids[0];
  const links = a.links.filter(l => cat.topics[l[0]]).map(l => [l[0], l[1], goLearn(l[0])]);
  cat.groups.reduce((x, g) => x.concat(g.ids), []).forEach(tid => { if (links.length < 4 && cat.topics[tid] && !links.some(l => l[0] === tid)) links.push([tid, cat.topics[tid].short || cat.topics[tid].title.split(/[:—(]/)[0].trim(), goLearn(tid)]); });
  const n = cat.groups.reduce((x, g) => x + g.ids.filter(tid => cat.topics[tid]).length, 0);
  return homeTile({ id: a.id, setting: step && step.key, tag: tag, kind: 'learn', icon: a.icon, title: a.title || cat.title, badge: n + (n === 1 ? ' topic' : ' topics'), sub: a.sub, go: () => { learnTerm = ''; setMode('learn', { topic: first, index: true }); }, links: links });
}
/* the labs and tools, each on its side (or on both) */
const HOME_LABS = [['calc_acid', 'Acid-base analyser'], ['heartlung', 'Heart–lung lab'], ['transport', 'O₂ dissociation lab'], ['ventilation', 'Spirometer & A–a'], ['tree', 'Bronchial tree 3D'], ['ct', 'CT anatomy'], ['stations', 'EBUS stations'], ['vent_waves', 'Ventilator waveforms'], ['vent_sim', 'Ventilator simulator'], ['ecmo_check', 'ECMO bedside check'], ['ecmo_console', 'ECMO console'], ['ecmo_lab', 'ECMO circuit lab'], ['ecmo_cases', 'ECMO scenarios'], ['hemo_lab', 'Swan–Ganz lab'], ['hemo_float', 'Float the Swan (3D)'], ['hemo_calc', 'Hemos calculator'], ['mon_co', 'Output monitors'], ['mon_flotrac', 'FloTrac & HemoSphere'], ['mon_tptd', 'PiCCO curve'], ['ln_fix', 'Fix the line'], ['ln_us', 'Vascular ultrasound'], ['rsi_buddy', 'Intubation buddy'], ['sed_record', 'Sedation recorder'], ['proc_start', 'Checklists'], ['rsi_preox', 'Safe apnoea time'], ['hemo_cases', 'Shock scenarios'], ['drips_calc', 'Drip calculator'], ['drips_cases', 'Drip scenarios'], ['echo_lab', 'Echo scanning lab'], ['echo_quiz', 'Echo quiz'], ['echo_log', 'Echo logbook'], ['echo_values', 'Chamber sizes'], ['echo_diastology', 'Diastology'], ['echo_valves', 'Valve calculators'], ['echo_veins', 'Venous Doppler'], ['mon_art', 'Arterial-line lab'], ['mon_screen', 'Haemodynamic screen'], ['mon_capno', 'Capnography lab'], ['ecglab', 'ECG lab'], ['conduction', 'Conduction bench'], ['leads', 'Lead placement'], ['nodules', 'Nodule advisor'], ['histo', 'Airway quiz'], ['hl_union', 'Heart–lung axis']];
function homeLabs() { const al = (window.PFT_PROC || {}).alias || {};
  return HOME_LABS.filter(x => (LEARN_CATS.some(c => c.topics[x[0]]) || al[x[0]]) && edHas(al[x[0]] ? al[x[0]][0] : x[0])).map(x => ({ id: x[0], label: x[1], side: sideOfTopic(al[x[0]] ? al[x[0]][0] : x[0]) })); }
function homeSearchBox(goLearn) {
  const results = h('div', { class: 'ix-list home-results', 'data-home-results': '1', hidden: true, 'aria-live': 'polite' }, []);
  const search = h('div', { class: 'home-search' }, [(() => { const g = sv('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false' }); g.appendChild(sv('circle', { cx: 10.5, cy: 10.5, r: 6.5 })); g.appendChild(sv('path', { d: 'M15.5 15.5 21 21' })); return g; })(),
    h('input', { type: 'search', id: 'home-search', 'data-home-search': '1', placeholder: ED ? 'Search this edition: pages, figures, terms' : 'Search both sides: topics, tools, thresholds', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Search the guide', oninput: (e) => {
      const hits = homeSearch(e.target.value), root = document.querySelector('[data-home]'); results.textContent = ''; results.hidden = !hits; if (root) root.classList.toggle('searching', !!hits);
      if (hits) { hits.forEach(x => results.appendChild(h('button', { type: 'button', class: 'ix-row', 'data-home-hit': x.id, onclick: goLearn(x.id) }, [h('span', { class: 'ix-tx' }, [h('span', { class: 'ix-t', text: x.title }), h('span', { class: 'ix-s', text: x.cat + (x.where ? ' · ' + x.where : '') })])]))); if (!hits.length) results.appendChild(h('p', { class: 'ix-none', text: 'Nothing matches. Try a shorter word.' })); }
    } })]);
  return [search, results];
}
/* v8.33: four parts. The home page is a welcome, a search box and four doors of equal weight: the pulmonary side, the
   critical care side, the calculators and the lab (and Rounds, where this copy carries it). A side's door lists its chapters
   in order: introduction, anatomy, physiology, then the clinical chapters. The lab's door lists its domains with their cases. */
const partsData = () => window.PFT_PARTS || { LAB_DOMAINS: [], PURPOSES: [], CALC_PURPOSE: {}, SIDE_CALCS: {}, ROUNDS_TAGS: {}, ROUNDS_TOPICS: {} };
function partHead(icon, kicker, title, open, attrs) {
  return h('div', Object.assign({ class: 'door-head', role: 'link', tabindex: '0', onclick: open, onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } } }, attrs || {}), [
    homeIcon(icon), h('div', { class: 'door-name' }, [h('p', { class: 'door-k', text: kicker }), h('h3', { text: title })]), h('span', { class: 'door-arrow', 'aria-hidden': 'true', text: '→' })]);
}
/* open a side at one of its chapters */
function goSideStep(sid, key) { return () => { setMode('side', { side: sid }); const el = document.getElementById('side-step-' + key); if (el) { el.scrollIntoView({ block: 'start' }); el.focus({ preventScroll: true }); } }; }
function homeDoor(sid) {
  const sd = SIDES[sid], open = () => setMode('side', { side: sid });
  /* what a chapter holds, each a way straight in: an area, a part of one, a group of procedures, a page or a tool, with how much is in it */
  const what = (st) => st.tiles.map(t => { const x = stopInfo(t); if (!x) return null; const hb = t.indexOf('g:') === 0 ? procHub(t.slice(2)) : null;
    return h('button', { type: 'button', class: 'lnk ds-i', 'data-door-link': hb ? hb.id : t, onclick: x.go }, [x.title, x.n != null ? h('span', { class: 'lr-n' }, ['(', h('span', { class: 'dl-n', text: String(x.n) }), ')']) : null]); }).filter(Boolean);
  return h('article', { class: 'door part ' + sid, 'data-door': sid }, [
    partHead(sd.icon, sd.kicker, sd.title, open, { 'data-door-open': sid, 'aria-label': 'Open ' + sd.word }),
    h('p', { class: 'door-lead', text: sd.lead }),
    h('ol', { class: 'door-steps', 'data-door-rows': String(sd.steps.length) }, sd.steps.map((st, i) => h('li', { class: 'door-step', 'data-door-step': st.key }, [h('span', { class: 'ds-n', 'aria-hidden': 'true', text: String(i + 1) }),
      h('button', { type: 'button', class: 'lnk ds-t', 'data-door-step-go': st.key, text: st.title, onclick: goSideStep(sid, st.key) }), h('span', { class: 'ds-w' }, what(st))]))),
    h('button', { type: 'button', class: 'btn door-go', 'data-door-go': sid, text: 'Open ' + sd.word + ' →', onclick: open })]);
}
const HOME_CALCS = ['calc_acid', 'calc_sofa', 'calc_wellspe', 'calc_aagrad', 'calc_meld', 'drips_calc'];
function homeCalcDoor() {
  const items = calcItems(), star = calcStars().filter(id => items.some(x => x.id === id)).slice(0, 6), open = () => setMode('calcs');
  const pick = (star.length ? star : HOME_CALCS).map(id => items.filter(x => x.id === id)[0]).filter(Boolean);
  return h('article', { class: 'door part calcs', 'data-door': 'calcs' }, [
    partHead('calc', 'Scores, formulas and the unit’s sums', 'Calculators', open, { 'data-home-way': 'calcs', 'aria-label': 'Open the calculators' }),
    h('p', { class: 'door-lead', text: items.length + ' calculators. Search by name, filter by what a calculator is for, and star the ones you use. Each shows its working, its pitfalls and its sources.' }),
    h('div', { class: 'part-chips', 'data-part-chips': 'calcs' }, [h('span', { class: 'rs-lab', text: star.length ? 'Starred' : 'Often used' })].concat(pick.map(x => h('button', { type: 'button', class: 'ch home-chip', 'data-home-calc': x.id, text: x.short || x.title, onclick: x.go })))),
    h('button', { type: 'button', class: 'btn door-go', 'data-door-go': 'calcs', text: 'All calculators →', onclick: open })]);
}
function homeLabDoor() {
  const D = labDomains(), cases = D.reduce((a, d) => a + d.cases, 0), n = D.reduce((a, d) => a + d.rows.length, 0), open = () => setMode('labs');
  return h('article', { class: 'door part labs', 'data-door': 'labs' }, [
    partHead('tool', 'Cases and simulators, by domain', 'Lab', open, { 'data-home-way': 'labs', 'aria-label': 'Open the lab' }),
    h('p', { class: 'door-lead', 'data-home-lab-count': cases + ':' + n, text: cases + ' cases and ' + n + ' simulators and tools in ' + D.length + ' domains. Pick a domain, work its cases, then take the model apart.' }),
    h('div', { class: 'part-chips', 'data-part-chips': 'labs' }, D.map(d => h('button', { type: 'button', class: 'ch home-chip', 'data-home-domain': d.id, onclick: goLabDomain(d.id) }, [d.title, d.cases ? h('span', { class: 'chip-n', text: String(d.cases) }) : null]))),
    h('button', { type: 'button', class: 'btn door-go', 'data-door-go': 'labs', text: 'Open the lab →', onclick: open })]);
}
/* Rounds is the fifth door where there is one: inside the guide when its page is among this page's files, else a link */
function homeRoundsDoor() {
  const rl = roundsLink(), lead = 'What to do, with the doses and the sources: the specialties of the wards, a page to a topic.';
  if (roundsOn()) { const open = () => setMode('rounds');
    return h('article', { class: 'door part rounds', 'data-door': 'rounds' }, [partHead('bank', 'The reference, by specialty', 'Rounds', open, { 'data-home-way': 'rounds', 'data-home-rounds': 'in', 'aria-label': 'Open Rounds' }),
      h('p', { class: 'door-lead', text: lead + ' The chapters and pages of this guide carry tags to the Rounds topics on the same subject.' })]); }
  if (!rl) return null;
  return h('a', { class: 'door part rounds hq-ext', 'data-door': 'rounds', 'data-home-way': 'rounds', 'data-home-rounds': '1', href: rl, target: '_blank', rel: 'noopener noreferrer' }, [
    h('div', { class: 'door-head' }, [homeIcon('bank'), h('div', { class: 'door-name' }, [h('p', { class: 'door-k', text: 'The reference, on its own page' }), h('h3', { text: 'Rounds ↗' })])]), h('p', { class: 'door-lead', text: lead })]);
}
function stepHome() {
  if (ED) { stepHomeEdition(); return; }
  const goLearn = goLearnTopic;
  const last = lastVisited(), lastOk = last && LEARN_CATS.some(c => c.topics[last.topic]);
  const rec = recentList().filter(id => !last || last.topic !== id).slice(0, 4), nSaved = savedList().length;
  const lead = h('p', { class: 'home-lead', id: 'home-lead', 'data-home-lead': '1', text: 'Come in. This guide is kept by a fellow for fellows, and it is open to whoever is visiting: residents and students on rotation, nurses, respiratory therapists, pharmacists, colleagues from other services. It has four parts. Two are sides to read, pulmonary and critical care, each opening with its anatomy and physiology. Two are for doing: the calculators, and a lab of cases and simulators.' });
  /* on a phone the welcome is three lines until asked for, so the doors start on the first screen */
  const more = h('button', { type: 'button', class: 'lnk home-more', 'data-home-more': '1', 'aria-expanded': 'false', 'aria-controls': 'home-lead', text: 'Read the welcome', onclick: () => { const o = lead.classList.toggle('open'); more.setAttribute('aria-expanded', String(o)); more.textContent = o ? 'Show less' : 'Read the welcome'; } });
  const hero = h('section', { class: 'home-top' }, [
    h('p', { class: 'home-hello', 'data-home-hello': '1', text: 'Welcome' }),
    h('h2', { class: 'home-word' }, ['PulmCrit Daddy', h('i', { 'aria-hidden': 'true' })]),
    h('p', { class: 'home-tag', text: 'An approach to pulmonary and critical care medicine.' }),
    lead, more
  ].concat(homeSearchBox(goLearn), [
    lastOk ? h('button', { type: 'button', class: 'home-continue', 'data-home-resume': last.topic, onclick: goLearn(last.topic) }, [h('span', { class: 'k', text: 'Continue' }), h('b', { text: last.title })]) : null,
    rec.length ? h('div', { class: 'hq-recent', 'data-home-recent': String(rec.length) }, [h('span', { class: 'rs-lab', text: 'Recently read' }), h('div', { class: 'home-chips' }, rec.map(id => h('button', { type: 'button', class: 'ch home-chip', 'data-home-recent-go': id, text: topicRow(id).title, onclick: goLearn(id) })))]) : null]));
  const rounds = homeRoundsDoor();
  const parts = h('section', { class: 'home-sides home-parts', 'data-home-sides': '1', 'data-home-parts': rounds ? '5' : '4', 'aria-label': 'The parts of the guide' }, [homeDoor('pulm'), homeDoor('cc'), homeCalcDoor(), homeLabDoor(), rounds]);
  const lib = h('button', { type: 'button', class: 'lib-row home-lib', 'data-home-way': 'lib', 'data-home-lib': '1', onclick: () => setMode('lib') }, [homeIcon('bank'),
    h('span', { class: 'lr-tx' }, [h('b', { text: 'Library' }), h('span', { text: 'Every page of the guide in one list, by area' + (nSaved ? ' · ' + nSaved + ' saved' : '') })]), h('span', { class: 'lr-go', 'aria-hidden': 'true', text: '›' })]);
  const how = h('ul', { class: 'home-how', 'data-home-how': '1', 'aria-label': 'Getting around' }, [
    h('li', {}, [h('b', { text: 'Two sides to read.' }), ' Pulmonary and critical care: an introduction, the anatomy, the physiology, then the clinical chapters.']),
    h('li', {}, [h('b', { text: 'Two parts for doing.' }), ' Calculators to search, filter and star; a lab of cases and simulators, by domain.']),
    h('li', {}, [h('b', { text: 'On a page.' }), ' Headings fold. Contents lists the page and its neighbours; Find searches it.']),
    h('li', {}, [h('b', { text: 'Back.' }), ' Swipe right on a touch screen, or press Back, to return to where you were.'])]);
  $('main').appendChild(h('div', { class: 'home', 'data-home': '1' }, [hero, parts, h('div', { class: 'lib-rows home-also', 'data-home-quick': '1' }, [lib, homeAskRow()]), how,
    h('h3', { class: 'home-h', text: 'Your records' }), homeProgress(goLearn),
    h('p', { class: 'fine home-foot', text: 'Everything runs on this device; nothing is sent anywhere' + (askAvail() ? ', except a question you choose to send from Ask' : '') + '. Teaching models throughout: the directions are right, the numbers are illustrative, the local protocol governs care. A fellow’s own study aid, not a publication of any hospital or university.' })]));
}
/* a side as its own page: what it is in a paragraph, then every chapter with its areas and pages as tiles, and under each
   chapter the tags to the Rounds topics on the same subject (where this copy carries Rounds) */
function stepSide() {
  const sd = SIDES[sideId] || SIDES.pulm, other = SIDES[sideId === 'pulm' ? 'cc' : 'pulm'] || sd, goLearn = goLearnTopic;
  const jump = (key) => () => { const el = document.getElementById('side-step-' + key); if (el) { el.scrollIntoView({ block: 'start', behavior: 'smooth' }); el.focus({ preventScroll: true }); } };
  const steps = sd.steps.map((st, i) => h('section', { class: 'side-step', id: 'side-step-' + st.key, 'data-side-step': st.key, tabindex: '-1', 'aria-label': 'Step ' + (i + 1) + ': ' + st.title }, [
    h('div', { class: 'ss-head' }, [h('span', { class: 'ss-n', 'aria-hidden': 'true', text: String(i + 1) }), h('div', {}, [h('h3', { text: st.title }), h('p', { text: st.line })])]),
    h('div', { class: 'home-grid side-grid', 'data-home-grid': st.key }, st.tiles.map(t => sideTile(t, sd.id, st)).filter(Boolean)),
    roundsChips(st.tiles, 6),
    st.key === 'access' || st.key === 'pleura' ? h('p', { class: 'ss-more' }, [h('button', { type: 'button', class: 'lnk', 'data-side-more': 'proc_start', text: 'Before any procedure: consent, time-out, local anaesthetic, bleeding risk', onclick: goLearn('proc_start') }), ' · ', h('button', { type: 'button', class: 'lnk', 'data-side-more': 'proc', text: 'All procedures', onclick: () => setMode('learn', { topic: 'proc_start', index: true }) })]) : null]));
  const labs = homeLabs().filter(x => x.side === sd.id || !x.side), items = calcItems(), calcs = (partsData().SIDE_CALCS[sd.id] || []).map(id => items.filter(x => x.id === id)[0]).filter(Boolean);
  $('main').appendChild(h('div', { class: 'home side ' + sd.id, 'data-side': sd.id }, [
    h('section', { class: 'home-top side-top' }, [
      h('nav', { class: 'crumbs', 'aria-label': 'Where this page sits' }, [h('button', { type: 'button', class: 'lnk', 'data-crumb': 'home', text: 'Home', onclick: () => setMode('home') })]),
      h('p', { class: 'home-hello', text: sd.kicker }),
      h('h2', { class: 'home-word side-word' }, [sd.title, h('i', { 'aria-hidden': 'true' })]),
      h('p', { class: 'home-lead', text: sd.lead }),
      h('div', { class: 'side-path', role: 'navigation', 'aria-label': 'Steps on this side' }, sd.steps.map((st, i) => h('button', { type: 'button', class: 'ch side-jump', 'data-side-jump': st.key, onclick: jump(st.key) }, [h('span', { class: 'sj-n', 'aria-hidden': 'true', text: String(i + 1) }), st.title])))]),
    h('div', { class: 'side-steps' }, steps),
    calcs.length ? h('section', { class: 'home-labs side-calcs', 'data-side-calcs': String(calcs.length) }, [h('div', { class: 'lib-h' }, [h('h3', { text: 'Calculators for this side' }), h('button', { type: 'button', class: 'lnk lib-more', 'data-side-allcalcs': '1', text: 'All calculators →', onclick: () => setMode('calcs') })]),
      h('div', { class: 'home-chips' }, calcs.map(x => h('button', { type: 'button', class: 'ch home-chip', 'data-side-calc': x.id, text: x.short || x.title, onclick: x.go })))]) : null,
    h('section', { class: 'home-labs' }, [h('div', { class: 'lib-h' }, [h('h3', { text: 'In the lab for this side' }), h('button', { type: 'button', class: 'lnk lib-more', 'data-side-alllabs': '1', text: 'The lab →', onclick: () => setMode('labs') })]),
      h('div', { class: 'home-chips' }, labs.map(x => h('button', { type: 'button', class: 'ch home-chip', 'data-side-lab': x.id, text: x.label, onclick: goLearn(x.id) })))]),
    h('div', { class: 'nav side-nav' }, [h('button', { type: 'button', class: 'btn', 'data-side-home': '1', text: '← Home', onclick: () => setMode('home') }), h('button', { type: 'button', class: 'btn primary', 'data-side-other': other.id, text: other.title + ' →', onclick: () => setMode('side', { side: other.id }) })])]));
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
