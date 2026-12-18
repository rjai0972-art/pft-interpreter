/* ECMO, part three (v8.30): the trials behind the evidence table, the three gases and the weaning read of the bedside check,
   cannulating step by step with the cannula arithmetic, what each family of console shows, and the lab's cases as one list.
   Loaded after ecmo.js and ecmo2.js; adds to window.PFT_ECMO. Teaching material: thresholds differ between units. */
(function (root) {
  'use strict';
  const E = root.PFT_ECMO, T = E.topics, PH = root.PFT_PHYS;
  const P50 = 26.8;
  const satOf = (po2) => PH.sat(Math.max(0, po2), P50);
  const po2Of = (s) => { s = Math.max(0.0005, Math.min(0.9995, s)); return P50 * Math.pow(s / (1 - s), 1 / 2.7); };
  const r1 = (x) => Math.round(x * 10) / 10, r0 = (x) => Math.round(x);
  const sgn = (x) => (x < 0 ? '−' + Math.abs(x) : (x > 0 ? '+' + x : '0'));

  /* ================================================================== the trials ================================================================== */
  /* one entry per trial: the short row the page shows, and the card behind it (who was studied, the arms, entry and exclusion, the result, how to read it).
     Each was checked against its abstract or the journal page in December 2026; the link opens the paper or its record. */
  const TRIALS = [
    { id: 'cesar', name: 'CESAR', year: 2009, n: 180, tag: 'VV', cite: 'Peek GJ, et al. Lancet 2009;374:1351–63', url: 'https://doi.org/10.1016/S0140-6736(09)61069-2',
      tested: 'Referral to one ECMO centre against conventional care in severe respiratory failure',
      found: 'Survival without severe disability at 6 months 63% against 47%',
      pop: 'Adults aged 18 to 65 in the United Kingdom, 2001 to 2006, with severe but potentially reversible respiratory failure; 766 screened, 180 randomised.',
      arms: ['Transfer to a single ECMO centre to be considered for ECMO (90); 68 of them (75%) received it', 'Continued conventional management at the referring hospital (90); ventilation was not protocolised'],
      incl: ['Murray score above 3.0, or pH below 7.20 from hypercapnia, on optimal conventional management'],
      excl: ['Peak inspiratory pressure above 30 cm H2O or FiO2 above 0.8 for more than 7 days', 'Intracranial bleeding', 'Any contraindication to limited heparin', 'Any contraindication to continuing active treatment'],
      primary: 'Death or severe disability at 6 months: survival without disability 57 of 90 (63%) against 41 of 87 (47%), relative risk 0.69 (95% CI 0.05 to 0.97), P = 0.03.',
      caveat: 'It tested a referral strategy, not the device: a quarter of the ECMO arm never went on the circuit, and the control arm was not held to lung-protective ventilation.',
      line: 'Transfer severe, potentially reversible respiratory failure to a centre that can offer ECMO early, before a week of injurious ventilation.' },
    { id: 'eolia', name: 'EOLIA', year: 2018, n: 249, tag: 'VV', cite: 'Combes A, et al. N Engl J Med 2018;378:1965–75', url: 'https://pubmed.ncbi.nlm.nih.gov/29791822/',
      tested: 'Immediate VV ECMO against conventional care, with rescue crossover, in very severe ARDS',
      found: '60-day mortality 35% against 46%, relative risk 0.76 (0.55 to 1.04), P = 0.09',
      pop: 'Adults with very severe ARDS, intubated for less than 7 days, in 64 centres (most in France), after optimised ventilation with paralysis and proning encouraged.',
      arms: ['Immediate VV ECMO (124)', 'Continued conventional treatment (125), with crossover to ECMO allowed for refractory hypoxaemia: 35 patients (28%) crossed over at a mean of 6.5 days, and 57% of them died'],
      incl: ['PaO2 : FiO2 below 50 mm Hg for more than 3 hours, or', 'PaO2 : FiO2 below 80 mm Hg for more than 6 hours, or', 'pH below 7.25 with a PaCO2 of 60 mm Hg or more for more than 6 hours, at a respiratory rate raised to 35 and a plateau pressure held at 32 cm H2O or less'],
      excl: ['Mechanical ventilation for more than 7 days', 'Age under 18, pregnancy', 'Weight above 1 kg per cm of height, or a body mass index above 45', 'A contraindication to heparin or to vascular access; moribund or with an irreversible neurological injury'],
      primary: 'Death at 60 days: 35% against 46%, relative risk 0.76 (95% CI 0.55 to 1.04), P = 0.09. Stopped early at the planned futility boundary.',
      caveat: 'The crossover makes the comparison ECMO first against ECMO as rescue. The as-treated and the Bayesian re-analyses favour ECMO.',
      line: 'In very severe ARDS that meets these thresholds despite proning, VV ECMO at an experienced centre is reasonable; the EOLIA criteria are now the working indication.' },
    { id: 'pronecmo', name: 'PRONECMO', year: 2023, n: 170, tag: 'VV', cite: 'Schmidt M, et al. JAMA 2023;330:2343–53', url: 'https://jamanetwork.com/journals/jama/fullarticle/2812529',
      tested: 'Routine early prone positioning on VV ECMO',
      found: 'Weaned from ECMO by day 60: 44% against 44%',
      pop: 'Adults with severe ARDS, most with COVID-19, on VV ECMO for less than 48 hours in 14 French intensive care units, March to December 2021; 96% had been proned before ECMO.',
      arms: ['Prone positioning, at least 4 sessions of 16 hours (86)', 'Supine positioning (84)'],
      incl: ['Severe ARDS refractory to conventional therapy, on VV ECMO within the preceding 48 hours'],
      excl: ['Age under 18 or over 75; pregnancy', 'More than 10 minutes of resuscitation before ECMO', 'Irreversible neurological injury, end-stage chronic lung disease, a contraindication to proning', 'Moribund on the day of randomisation'],
      primary: 'Time to successful weaning within 60 days: 38 of 86 (44%) against 37 of 84 (44%); risk difference 0.1% (95% CI −14.9 to 15.2).',
      caveat: 'A COVID-19 population late in the pandemic, with long runs; nearly all had already been proned.',
      line: 'Proning before ECMO stays core practice. Proning on ECMO is not routine: keep it for the patient it is expected to help.' },
    { id: 'rest', name: 'REST', year: 2021, n: 412, tag: 'ECCO2R', cite: 'McNamee JJ, et al. JAMA 2021;326:1013–23', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8408762',
      tested: 'Extracorporeal CO2 removal to allow lower tidal volumes in hypoxaemic respiratory failure',
      found: '90-day mortality 41.5% against 39.5%; more serious adverse events',
      pop: 'Adults ventilated for acute hypoxaemic respiratory failure in 51 United Kingdom intensive care units, 2016 to 2019; 412 of a planned 1,120.',
      arms: ['Lower tidal volume ventilation made possible by extracorporeal CO2 removal', 'Standard care with conventional low tidal volume ventilation'],
      incl: ['Invasive ventilation for acute hypoxaemic respiratory failure'],
      excl: ['See the paper'],
      primary: 'Death at 90 days: 41.5% against 39.5%, risk ratio 1.05 (95% CI 0.83 to 1.33), P = 0.68. Stopped early for futility and feasibility.',
      caveat: 'Fewer ventilator-free days with the device (7.1 against 9.2). Serious adverse events 31% against 9%, with intracranial haemorrhage in 4.5% against none.',
      line: 'No routine extracorporeal CO2 removal to chase ultra-low tidal volumes: harm without benefit outside a trial.' },
    { id: 'eclsshock', name: 'ECLS-SHOCK', year: 2023, n: 420, tag: 'VA', cite: 'Thiele H, et al. N Engl J Med 2023;389:1286–97', url: 'https://pubmed.ncbi.nlm.nih.gov/37634145/',
      tested: 'Routine early VA ECMO in infarct-related cardiogenic shock',
      found: '30-day mortality 47.8% against 49.0%; more bleeding',
      pop: 'Adults with acute myocardial infarction and cardiogenic shock, early revascularisation planned, in 44 centres in Germany and Slovenia.',
      arms: ['Early VA ECMO with usual treatment (209 analysed)', 'Usual treatment alone (208 analysed); ECMO was started as escalation in 12.5%'],
      incl: ['Systolic pressure below 90 mm Hg for more than 30 minutes, or vasoactive drugs to hold it', 'Impaired organ perfusion: altered mental state, cold clammy skin or urine output below 30 mL per hour', 'Arterial lactate above 3 mmol/L'],
      excl: ['Resuscitation for more than 45 minutes', 'A mechanical cause of the shock'],
      primary: 'Death at 30 days: 100 of 209 (47.8%) against 102 of 208 (49.0%), relative risk 0.98 (95% CI 0.80 to 1.19), P = 0.81.',
      caveat: 'Moderate or severe bleeding 23.4% against 9.6%, and more vascular complications. Ventilated for a median of 7 days against 5.',
      line: 'No routine early VA ECMO for infarct shock. It says nothing about rescue use, myocarditis, intoxication or right ventricular failure.' },
    { id: 'arrest', name: 'ARREST', year: 2020, n: 30, tag: 'ECPR', cite: 'Yannopoulos D, et al. Lancet 2020;396:1807–16', url: 'https://pubmed.ncbi.nlm.nih.gov/33197396/',
      tested: 'ECMO-facilitated resuscitation against standard ACLS in refractory ventricular fibrillation',
      found: 'Survival to discharge 43% against 7%',
      pop: 'Adults aged 18 to 75 brought to one centre (University of Minnesota) with out-of-hospital arrest and refractory ventricular fibrillation, 2019 to 2020. Stopped after 30 of a planned 150, for superiority.',
      arms: ['Early ECMO in the catheterisation laboratory with coronary angiography (15)', 'Standard advanced cardiac life support (15)'],
      incl: ['Initial ventricular fibrillation or pulseless ventricular tachycardia', 'No return of circulation after three shocks', 'Mechanical chest compression in progress', 'Estimated transfer time under 30 minutes'],
      excl: ['See the paper: six of 36 assessed were excluded before randomisation'],
      primary: 'Survival to hospital discharge: 6 of 14 (43%) against 1 of 15 (7%); posterior probability of superiority 0.99. Survival at 6 months 43% against none.',
      caveat: 'One expert centre with a rehearsed pathway; thirty patients.',
      line: 'What an ECPR system can do at its best. The result belongs to the system, not to the pump.' },
    { id: 'inception', name: 'INCEPTION', year: 2023, n: 160, tag: 'ECPR', cite: 'Suverein MM, et al. N Engl J Med 2023;388:299–309', url: 'https://doi.org/10.1056/NEJMoa2204511',
      tested: 'ECPR against conventional CPR in refractory out-of-hospital arrest, across ten centres',
      found: 'Good neurological survival at 30 days 20% against 16%, not significant',
      pop: 'Adults aged 18 to 70 in ten Dutch centres with an out-of-hospital arrest; 160 randomised, 134 analysed after exclusions at hospital arrival.',
      arms: ['Extracorporeal CPR (70)', 'Conventional CPR (64)'],
      incl: ['Bystander CPR', 'An initial ventricular arrhythmia', 'No return of circulation within 15 minutes of CPR'],
      excl: ['Not meeting the criteria on arrival at hospital'],
      primary: 'Survival with a Cerebral Performance Category of 1 or 2 at 30 days: 14 (20%) against 10 (16%), odds ratio 1.4 (95% CI 0.5 to 3.5), P = 0.52.',
      caveat: 'Pragmatic: ten centres, with cannulation in the emergency department or the catheterisation laboratory.',
      line: 'ECPR is a system, not a device: selection, time to flow and volume decide. A pooled analysis of ARREST and the Prague trial favoured the invasive approach in organised, experienced centres.' },
    { id: 'levoecmo', name: 'LEVOECMO', year: 2026, n: 205, tag: 'VA', cite: 'Combes A, et al. JAMA 2026;335:60–9', url: 'https://jamanetwork.com/journals/jama/fullarticle/2842189',
      tested: 'Early levosimendan to speed weaning from VA ECMO',
      found: 'Weaned by day 30: 68.3% against 68.3%; more ventricular arrhythmia',
      pop: 'Adults with severe but potentially reversible cardiogenic shock on VA ECMO for less than 48 hours, in 11 French intensive care units, 2021 to 2024: after cardiotomy 39%, myocardial infarction 27%, myocarditis 14%.',
      arms: ['Levosimendan 0.15 µg/kg/min, raised to 0.20 after 2 hours, for 24 hours', 'Placebo, double-blind'],
      incl: ['Acute cardiogenic shock refractory to conventional treatment', 'VA ECMO started within the preceding 48 hours'],
      excl: ['See the paper'],
      primary: 'Time to successful weaning within 30 days: weaned in 68.3% of each group. No difference in the length of stay or in 60-day mortality.',
      caveat: 'More ventricular arrhythmia with levosimendan.',
      line: 'No routine levosimendan to help the heart off VA ECMO.' },
    { id: 'rate', name: 'RATE', year: 2026, n: 330, tag: 'VV and VA', cite: 'van Minnen O, et al. Lancet 2026 (online 7 July)', url: 'https://clinicaltrials.gov/study/NCT04536272',
      tested: 'Standard heparin against lower-dose heparin and against therapeutic low-molecular-weight heparin on ECMO',
      found: 'Severe bleeding, severe thromboembolism or death at 6 months: 81%, 72% and 75%; both alternatives non-inferior',
      pop: 'Adults on VV or VA ECMO in seven Dutch intensive care units, 2020 to 2024, with no separate vital indication for full anticoagulation.',
      arms: ['Unfractionated heparin to an aPTT of 2.0 to 2.5 times baseline (110)', 'Unfractionated heparin to an aPTT of 1.5 to 2.0 times baseline (110)', 'Therapeutic subcutaneous low-molecular-weight heparin, by weight and kidney function (110)'],
      incl: ['Age 18 or older, supported with VV or VA ECMO in the intensive care unit'],
      excl: ['A compelling reason for full anticoagulation: a mechanical mitral valve, proven pulmonary embolism, intracardiac thrombus', 'Heparin-induced thrombocytopenia', 'ECMO for a procedure only'],
      primary: 'Composite of severe bleeding or severe thromboembolism on ECMO, or death at 6 months: 87 of 107 (81%), 78 of 108 (72%; difference −9.1 points, 95% CI −20.3 to 2.1) and 79 of 105 (75%).',
      caveat: 'Open label. Severe bleeding 65%, 58% and 59%; severe thromboembolism 10% and 9% in the two alternative groups, with no excess.',
      line: 'A lower heparin target, or low-molecular-weight heparin, is defensible. It is not a licence for no anticoagulation.' }
  ];
  E.TRIALS = TRIALS;
  E.trial = (id) => TRIALS.filter(t => t.id === id)[0] || null;
  /* the page: the table gives way to the list with its cards */
  (function () {
    const b = T.ecmo_intro.blocks, i = b.findIndex(x => x.h === 'Where the evidence stands');
    if (i >= 0) b.splice(i, 1, { h: 'Where the evidence stands', p: 'Nine trials carry most of the argument. Each name opens the paper. Point at a row, or tap it, for who was studied, the arms, the entry and exclusion criteria, the result and the bottom line.' }, { widget: 'ecmotrials' });
    const s = T.ecmo_intro.blocks.filter(x => x.src)[0];
    if (s) ['Schmidt M, et al. PRONECMO. JAMA 2023;330:2343–53.', 'McNamee JJ, et al. REST. JAMA 2021;326:1013–23.', 'Yannopoulos D, et al. ARREST. Lancet 2020;396:1807–16.', 'Suverein MM, et al. INCEPTION. N Engl J Med 2023;388:299–309.', 'Combes A, et al. LEVOECMO. JAMA 2026;335:60–9.', 'van Minnen O, et al. RATE. Lancet 2026.'].forEach(x => s.src.push(x));
    /* the liberation page named the wrong first author for LEVOECMO */
    const w = T.ecmo_wean.blocks.filter(x => x.src)[0];
    if (w) w.src = w.src.map(x => (/LEVOECMO/.test(x) ? 'Combes A, et al. Levosimendan to facilitate weaning from ECMO in severe cardiogenic shock (LEVOECMO). JAMA 2026;335:60–9.' : x));
  })();

  /* ================================================================== the bedside check: three gases, the base excess, the oxygen uptake, weaning ================================================================== */
  /* the gases are entered as a grid: one row per value, one column per sample. The ids of the first version are kept. */
  const GAS_COLS = [['pre', 'Pre-membrane'], ['post', 'Post-membrane'], ['art', 'Patient (arterial)']];
  const GAS_ROWS = [['ph', 'pH', ''], ['pco2', 'PCO2', 'mm Hg'], ['po2', 'PO2', 'mm Hg'], ['so2', 'SO2', '%'], ['hco3', 'HCO3', 'mmol/L'], ['be', 'Base excess', 'mmol/L']];
  const GAS_ID = { pre: { ph: 'phpre', pco2: 'pcpre', po2: 'popre', so2: 'spre', be: 'bepre' }, post: { ph: 'phpost', pco2: 'pcpost', po2: 'popost', so2: 'sopost', be: 'bepost' }, art: { ph: 'ph', pco2: 'paco2', po2: 'pao2', so2: 'sao2', hco3: 'hco3', be: 'be' } };
  [ { g: 'gas', id: 'phpre', l: 'Pre-membrane pH', u: '', lo: 6.5, hi: 8 }, { g: 'gas', id: 'popre', l: 'Pre-membrane PO2', u: 'mm Hg', lo: 10, hi: 300 }, { g: 'gas', id: 'bepre', l: 'Pre-membrane base excess', u: 'mmol/L', lo: -30, hi: 30, be: true },
    { g: 'gas', id: 'phpost', l: 'Post-membrane pH', u: '', lo: 6.5, hi: 8 }, { g: 'gas', id: 'sopost', l: 'Post-membrane SO2', u: '%', lo: 20, hi: 100, pct: true }, { g: 'gas', id: 'bepost', l: 'Post-membrane base excess', u: 'mmol/L', lo: -30, hi: 30, be: true },
    { g: 'gas', id: 'hco3', l: 'Bicarbonate', u: 'mmol/L', lo: 2, hi: 60 }, { g: 'gas', id: 'be', l: 'Base excess', u: 'mmol/L', lo: -30, hi: 30, be: true },
    { g: 'wean', id: 'vfio2', l: 'Ventilator FiO2', u: '%', lo: 21, hi: 100, pct: true, only: 'vv' }, { g: 'wean', id: 'peep', l: 'PEEP', u: 'cm H2O', lo: 0, hi: 30, only: 'vv' },
    { g: 'wean', id: 'pplat', l: 'Plateau pressure', u: 'cm H2O', lo: 5, hi: 60, only: 'vv' }, { g: 'wean', id: 'vt', l: 'Tidal volume', u: 'mL/kg', lo: 1, hi: 15, only: 'vv' }, { g: 'wean', id: 'rr', l: 'Respiratory rate', u: '/min', lo: 4, hi: 60, only: 'vv' },
    { g: 'wean', id: 'ne', l: 'Norepinephrine', u: 'µg/kg/min', lo: 0, hi: 3, only: 'va' }, { g: 'wean', id: 'ef', l: 'LVEF', u: '%', lo: 5, hi: 80, only: 'va' }, { g: 'wean', id: 'vti', l: 'LVOT VTI', u: 'cm', lo: 2, hi: 40, only: 'va' },
    { g: 'wean', id: 'tdsa', l: 'Lateral mitral S′', u: 'cm/s', lo: 1, hi: 25, only: 'va' }, { g: 'wean', id: 'cvp', l: 'CVP', u: 'mm Hg', lo: 0, hi: 40, only: 'va' } ].forEach(f => E.CHECK_FIELDS.push(f));
  E.CHECK_GROUPS.push(['wean', 'For weaning']);
  Object.assign(E.CHECK_EX.vv, { phpre: '7.27', popre: '44', bepre: '-2', phpost: '7.44', sopost: '100', bepost: '-2', hco3: '26', be: '-2', vfio2: '50', peep: '12', pplat: '24', vt: '4', rr: '14' });
  Object.assign(E.CHECK_EX.va, { phpre: '7.34', popre: '38', bepre: '-1', phpost: '7.41', sopost: '99', bepost: '-1', hco3: '24', be: '-1', ne: '0.08', ef: '25', vti: '9', tdsa: '5', cvp: '11' });
  /* what a full read needs, by mode: shown as "still needed" until it is typed */
  const NEED = [['flow', 'blood flow'], ['sweep', 'sweep'], ['fdo2', 'FdO2'], ['hb', 'haemoglobin'], ['spre', 'pre-membrane SO2'], ['pcpre', 'pre-membrane PCO2'], ['popost', 'post-membrane PO2'], ['pcpost', 'post-membrane PCO2'],
    ['ph', 'arterial pH'], ['paco2', 'PaCO2'], ['pao2', 'PaO2'], ['sao2', 'SaO2'], ['be', 'base excess']];
  function parse3(inp) {
    inp = inp || {}; const vv = inp.mode !== 'va', v = {};
    E.CHECK_FIELDS.forEach(f => { const raw = inp[f.id]; v[f.id] = null;
      if (raw === undefined || raw === null || String(raw).trim() === '') return; if (f.only && f.only !== (vv ? 'vv' : 'va')) return;
      let x = parseFloat(String(raw).replace(',', '.').replace('−', '-')); if (!isFinite(x)) return;
      if (f.pct && x > 0 && x <= 1) x = x * 100; if (f.id === 'pven' && inp.pvenAbs) x = -Math.abs(x);
      if (f.be && inp.beAsDeficit) x = -x;                                  // typed as a base deficit: a deficit of 6 is an excess of −6
      if (x < f.lo || x > f.hi) return; v[f.id] = x; });
    return v;
  }
  /* standard base excess from the pH and the bicarbonate (Van Slyke, as the analysers print it) */
  const sbe = (ph, hco3) => 0.9287 * (hco3 - 24.4 + 14.83 * (ph - 7.4));
  const hco3Of = (ph, pco2) => 0.03 * pco2 * Math.pow(10, ph - 6.1);

  const lowFirst = (t) => (/^[A-Z][a-z]+[\s:,]/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t);
  function weanRead(v, vv, r) {
    const has = (k) => v[k] !== null && v[k] !== undefined, items = [], next = [], opt = [], need = [];
    const it = (ok, t, d) => items.push({ ok: ok, t: t, d: d || '' });
    const fid = (id) => r.findings.filter(f => f.id === id)[0];
    const fd = has('fdo2') ? v.fdo2 / 100 : null, lactUp = has('lact') && has('lact0') && v.lact > v.lact0 + 0.3;
    let stage = 'need', big = '', cls = 'need';
    if (vv) {
      const oxy = has('sao2') ? v.sao2 >= 88 : (has('pao2') ? v.pao2 >= 55 : null), ph = has('ph') ? v.ph >= 7.3 : null;
      it(oxy, 'Oxygenation holds on the present support', has('sao2') ? 'SaO2 ' + r0(v.sao2) + '%' : (has('pao2') ? 'PaO2 ' + r0(v.pao2) : 'enter the arterial gas'));
      it(ph, 'pH 7.30 or more', has('ph') ? 'pH ' + v.ph.toFixed(2) : 'enter the arterial pH');
      it(has('vfio2') ? v.vfio2 <= 60 : null, 'Ventilator FiO2 0.6 or less', has('vfio2') ? 'FiO2 ' + (v.vfio2 / 100).toFixed(2) : '');
      it(has('peep') ? v.peep <= 10 : null, 'PEEP 10 cm H2O or less', has('peep') ? 'PEEP ' + r0(v.peep) : '');
      it(has('pplat') ? v.pplat <= 28 : null, 'Plateau pressure 28 or less', has('pplat') ? 'plateau ' + r0(v.pplat) : '');
      it(has('vt') ? v.vt <= 6 : null, 'Tidal volume 6 mL/kg or less', has('vt') ? r1(v.vt) + ' mL/kg' : '');
      it(has('rr') ? v.rr <= 28 : null, 'Respiratory rate 28 or less', has('rr') ? r0(v.rr) + '/min' : '');
      const vent = ['vfio2', 'peep', 'pplat', 'vt', 'rr'], ventKnown = vent.filter(has).length, ventBad = items.slice(2).filter(x => x.ok === false).length;
      const sev2 = (id) => { const f = fid(id); return f && f.sev === 2 ? f : null; }, circuit = fid('membrane') || fid('noflow') || sev2('drain') || sev2('dp');
      if (!has('sweep') && fd === null) { stage = 'need'; big = 'Enter the sweep and the FdO2 to place this patient on the wean'; }
      else if (circuit) { stage = 'fix'; cls = 'hold'; big = 'Fix the circuit before weaning'; next.push('A wean judged on a failing circuit tests the circuit, not the lung: ' + lowFirst(circuit.t) + '.'); }
      else if (oxy === false || ph === false) { stage = 'hold'; cls = 'hold'; big = 'Not yet: the patient is not holding on the present support';
        next.push(oxy === false ? 'Hypoxaemic on the circuit: work through the oxygenation finding above (membrane, recirculation, flow against cardiac output, demand, haemoglobin) before taking any gas away.' : 'Acidaemic on the circuit: correct the pH (sweep for the respiratory part, the cause for the metabolic part) before weaning.'); }
      else if (has('sweep') && v.sweep === 0) { stage = 'off'; const pass = (has('pao2') ? v.pao2 >= 70 : null);
        if (pass === false || ventBad) { cls = 'hold'; big = 'Sweep is off and the trial is failing'; next.push('Sweep back on. Find why (fluid, secretions, effort, infection) and try again in a day.'); }
        else { cls = 'go'; big = 'Sweep is off: this is the trial'; next.push('Hold for 2 to 3 hours or longer, with a gas at 1 to 2 hours. The ventilator stays at settings you would accept after decannulation; it is not escalated to pass.');
          next.push('Pass: PaO2 70 or more on FiO2 0.6 or less, pH 7.30 or more, respiratory rate and plateau 28 or less, no distress, haemodynamics unchanged. Then heparin off for an hour and decannulate.'); } }
      else if (fd !== null && fd > 0.3) { stage = 'fdo2'; cls = 'step'; big = 'Wean the FdO2 first';
        const hold = has('sao2') && v.sao2 < 92 && !(has('pao2') && v.pao2 >= 70);
        next.push(hold ? 'SaO2 ' + r0(v.sao2) + '% leaves no room yet: hold the FdO2 at ' + fd.toFixed(2) + ' and look for what would raise the saturation (haemoglobin, recirculation, demand, the native lung).'
          : 'FdO2 from ' + fd.toFixed(2) + ' towards 0.21 in steps of about 0.2, keeping SpO2 above 92% (PaO2 70 or more), with a gas after each step.');
        next.push('The sweep comes next, once the FdO2 is near 0.21 to 0.3.'); }
      else if (has('sweep') && v.sweep >= 2) { stage = 'sweep'; cls = 'step'; big = 'Wean the sweep';
        const to = Math.max(1, v.sweep - 1);
        next.push('Sweep from ' + r1(v.sweep) + ' down by 0.5 to 1 L/min at a time towards 1 L/min, with a gas at each step. Hold if the pH falls below 7.30 or the work of breathing climbs.');
        if (has('paco2')) next.push('At a sweep of ' + r1(to) + ' the PaCO2 would be at most about ' + r0(v.paco2 * v.sweep / to) + ' mm Hg, and less as the native lung takes its share: that gap is what the step measures.'); }
      else if (has('sweep')) { stage = 'trial';
        if (ventKnown === vent.length && !ventBad) { cls = 'go'; big = 'Ready for a sweep-off trial'; next.push('Sweep to zero with the gas line capped; the blood keeps circulating. Gas at 1 to 2 hours; watch for 2 to 3 hours or longer.'); }
        else if (ventBad) { cls = 'step'; big = 'Close: the ventilator is not yet at settings to decannulate on'; next.push('Tolerating a sweep below 2 L/min is the gate. Bring the ventilator to FiO2 0.6 or less, PEEP 10 or less, plateau 28 or less and 6 mL/kg or less first, then try the sweep off.'); }
        else { cls = 'need'; big = 'Tolerating a sweep below 2: enter the ventilator settings to judge a sweep-off trial'; } }
      else { stage = 'need'; big = 'Enter the sweep to place this patient on the wean'; }
      if (stage !== 'need') next.push('Blood flow stays where it is (above 2 to 3 L/min) throughout: on VV the wean is the gas, never the flow.');
      if (has('hb') && v.hb < 7) opt.push('Haemoglobin ' + r1(v.hb) + ' g/dL: oxygen content is the cheapest delivery to add before a trial.');
      if (fid('recirc') || (has('spre') && v.spre >= 75 && has('sao2') && v.sao2 < 90)) opt.push('Recirculation: a bright drainage line with a low arterial saturation is a cannula problem. Fix it before judging the lung.');
      if (lactUp) opt.push('Lactate is rising (' + r1(v.lact0) + ' → ' + r1(v.lact) + '): find the cause before taking support away.');
      if (has('be') && v.be <= -5) opt.push('Base deficit ' + r1(-v.be) + ': a metabolic acidosis raises the drive and the CO2 the lung must clear once the sweep is off. Treat it first.');
      if (has('be') && v.be >= 5) opt.push('Base excess ' + sgn(r1(v.be)) + ': the bicarbonate is retained, so the patient’s own PaCO2 is above 40. Wean the sweep to the pH.');
      if (has('peep') && v.peep > 10) opt.push('PEEP ' + r0(v.peep) + ': a negative fluid balance and a recruited, drier lung are what bring it down.');
      opt.push('What makes a sweep-off trial pass: a negative fluid balance, cleared secretions, a settled patient (low demand and drive), and a treated infection.');
      [['sweep', 'sweep'], ['fdo2', 'FdO2'], ['sao2', 'SaO2'], ['ph', 'arterial pH'], ['paco2', 'PaCO2'], ['vfio2', 'ventilator FiO2'], ['peep', 'PEEP'], ['pplat', 'plateau pressure'], ['vt', 'tidal volume'], ['rr', 'respiratory rate']].forEach(x => { if (!has(x[0])) need.push(x[1]); });
    } else {
      const low = has('flow') && v.flow <= 1.5;
      it(has('ne') ? v.ne <= 0.1 : null, 'Norepinephrine 0.1 µg/kg/min or less, no high-dose inotrope', has('ne') ? r1(v.ne * 100) / 100 + ' µg/kg/min' : '');
      it(has('lact') ? (v.lact < 2 && !lactUp) : null, 'Lactate normal and not rising', has('lact') ? r1(v.lact) + ' mmol/L' + (has('lact0') ? ' (was ' + r1(v.lact0) + ')' : '') : '');
      it(has('pp') ? v.pp >= 20 : null, 'Pulsatile trace: pulse pressure above 20', has('pp') ? 'pulse pressure ' + r0(v.pp) : '');
      it(has('map') ? v.map >= 65 : null, 'MAP 65 or more without new pressor', has('map') ? 'MAP ' + r0(v.map) : '');
      it(has('ef') ? v.ef >= 20 : null, 'LVEF 20 to 25% or more, and rising', has('ef') ? 'LVEF ' + r0(v.ef) + '%' : '');
      it(has('sao2') ? v.sao2 >= 92 : null, 'The lungs can oxygenate: right-arm SaO2 92% or more', has('sao2') ? 'SaO2 ' + r0(v.sao2) + '%' : '');
      const ready = items.slice(), rBad = ready.filter(x => x.ok === false), rUnknown = ready.filter(x => x.ok === null);
      if (low) {
        it(has('vti') ? v.vti >= 10 : null, 'LVOT VTI 10 cm or more (12 per ELSO)', has('vti') ? r1(v.vti) + ' cm' : '');
        it(has('tdsa') ? v.tdsa >= 6 : null, 'Lateral mitral annular S′ 6 cm/s or more', has('tdsa') ? r1(v.tdsa) + ' cm/s' : '');
        it(has('cvp') ? v.cvp <= 10 : null, 'CVP 10 or less, no LV dilation', has('cvp') ? 'CVP ' + r0(v.cvp) : '');
        it(has('spre') ? v.spre > 65 : null, 'SvO2 above 65%', has('spre') ? r0(v.spre) + '%' : '');
      }
      const bad = items.filter(x => x.ok === false), unknown = items.filter(x => x.ok === null);
      if (!has('flow')) { stage = 'need'; big = 'Enter the flow to place this patient on the wean'; }
      else if (has('pp') && v.pp < 10 && !low) { stage = 'hold'; cls = 'hold'; big = 'Not yet: the ventricle is not ejecting'; next.push('A pulse pressure of ' + r0(v.pp) + ' means the aortic valve barely opens. Unload and treat the distension first; a heart that cannot open its valve against the circuit will not carry the circulation.'); }
      else if (!low) { stage = 'ready';
        if (rBad.length) { cls = 'hold'; big = 'Not yet ready for a flow-down trial'; next.push('Not met: ' + rBad.map(x => lowFirst(x.t)).join('; ') + '.'); next.push('Most hearts are tried between day 3 and day 7, once the cause is treated or recovering.'); }
        else if (rUnknown.length > 2) { cls = 'need'; big = 'Enter the pressor dose, the lactate, the pulse pressure and the echo to judge readiness'; }
        else { cls = 'go'; big = 'Ready for a flow-down trial';
          next.push('Heparin bolus (or an ACT above 200) first: low flow is when the circuit clots.');
          next.push('Flow down from ' + r1(v.flow) + ' in 0.5 L/min steps every 5 to 10 minutes to 1 to 1.5 L/min, with echo and haemodynamics at each step. Hold 30 to 60 minutes at the minimum; never lower for long.');
          next.push('The sweep stays on: with the gas off, the circuit returns venous blood straight into the artery.'); } }
      else { stage = 'trial';
        if (bad.length) { cls = 'hold'; big = 'At minimal flow, and not passing'; next.push('Not met: ' + bad.map(x => lowFirst(x.t)).join('; ') + '.'); next.push('Back to the last flow that was tolerated. Look for the cause (volume, ischaemia, rhythm, a valve). Without recovery by 5 to 7 days, the next device or the limit of the trial is the conversation.'); }
        else if (unknown.length > 2) { cls = 'need'; big = 'At minimal flow: enter the echo (VTI, S′, LVEF) and the CVP to read the trial'; }
        else { cls = 'go'; big = 'Passing at minimal flow'; next.push('Decannulate promptly after a pass: a circuit at 1 L/min is a clot waiting to form.'); next.push('Watch the leg and the groin afterwards.'); } }
      if (has('ne') && v.ne > 0.1) opt.push('Norepinephrine ' + r1(v.ne * 100) / 100 + ' µg/kg/min: bring the pressors down before the trial. Adding pressor to pass it is a fail.');
      if (has('cvp') && v.cvp > 12) opt.push('CVP ' + r0(v.cvp) + ': offload volume. A full right heart fails a flow-down trial, and the flow you take away returns to it.');
      if (lactUp) opt.push('Lactate is rising (' + r1(v.lact0) + ' → ' + r1(v.lact) + '): the present support is not enough; this is not the day.');
      if (has('popost') && v.popost > 300) opt.push('Post-membrane PO2 ' + r0(v.popost) + ': blend the FdO2 down. Hyperoxic blood goes straight into the aorta on VA.');
      if (has('sao2') && v.sao2 < 92) opt.push('If the heart recovers and the lungs do not, the answer is conversion to VV, not a forced decannulation.');
      if (has('be') && v.be <= -5) opt.push('Base deficit ' + r1(-v.be) + ': an unexplained metabolic acidosis is a perfusion question (flow, limb, gut) before it is a weaning question.');
      opt.push('What makes a flow-down trial pass: a treated cause, a dry patient, a stable rhythm, and an echo that improves as the flow falls.');
      [['flow', 'flow'], ['ne', 'norepinephrine dose'], ['lact', 'lactate'], ['pp', 'pulse pressure'], ['map', 'MAP'], ['ef', 'LVEF'], ['vti', 'LVOT VTI'], ['tdsa', 'lateral S′'], ['cvp', 'CVP']].forEach(x => { if (!has(x[0])) need.push(x[1]); });
    }
    return { mode: vv ? 'vv' : 'va', stage: stage, cls: cls, big: big, items: items, next: next, opt: opt, need: need };
  }

  /* the numbers in the order they are said on rounds */
  function sayLines(v, vv, r, x) {
    const has = (k) => v[k] !== null && v[k] !== undefined, L = [], P = (a) => a.filter(Boolean).join(', ');
    const fm = (n) => (n < 0 ? '−' + Math.abs(r0(n)) : String(r0(n)));
    if (has('flow') || has('rpm')) L.push(['Flow', P([has('flow') ? r1(v.flow) + ' L/min' : '', has('rpm') ? 'at ' + r0(v.rpm).toLocaleString('en-US') + ' rpm' : '', has('flow') && has('wt') ? r0(v.flow * 1000 / v.wt) + ' mL/kg/min' : ''])]);
    if (has('pven') || has('pint') || has('part')) L.push(['Pressures', P([has('pven') ? 'drainage ' + fm(v.pven) : '', has('pint') ? 'pre-membrane ' + fm(v.pint) : '', has('part') ? 'post-membrane ' + fm(v.part) : '', x.dP !== null ? 'ΔP ' + fm(x.dP) : ''])]);
    if (has('sweep') || has('fdo2')) L.push(['Gas', P([has('sweep') ? 'sweep ' + r1(v.sweep) + ' L/min' : '', has('fdo2') ? 'FdO2 ' + (v.fdo2 / 100).toFixed(2) : ''])]);
    const g = (c) => { const m = GAS_ID[c]; return P([has(m.ph) ? 'pH ' + v[m.ph].toFixed(2) : '', has(m.pco2) ? 'PCO2 ' + r0(v[m.pco2]) : '', has(m.po2) ? 'PO2 ' + r0(v[m.po2]) : '', has(m.so2) ? 'SO2 ' + r0(v[m.so2]) + '%' : '', m.hco3 && has(m.hco3) ? 'HCO3 ' + r0(v[m.hco3]) : '', has(m.be) ? 'base excess ' + sgn(r1(v[m.be])) : '']); };
    if (g('post')) L.push(['Post-membrane', g('post')]);
    if (g('pre')) L.push(['Pre-membrane', g('pre')]);
    if (g('art')) L.push([vv ? 'Patient' : 'Patient, right arm', g('art')]);
    if (x.vo2m !== null) L.push(['Oxygen', 'V′O2 across the membrane ' + r0(Math.max(0, x.vo2m)) + ' mL/min' + (has('wt') ? ' (' + r1(Math.max(0, x.vo2m) / v.wt) + ' mL/kg/min)' : '')]);
    if (has('hb') || has('lact')) L.push(['Blood', P([has('hb') ? 'haemoglobin ' + r1(v.hb) : '', has('lact') ? 'lactate ' + r1(v.lact) + (has('lact0') ? ' (was ' + r1(v.lact0) + ')' : '') : '', has('map') ? 'MAP ' + r0(v.map) : ''])]);
    if (r.findings.length) L.push(['Concern', r.findings.slice(0, 2).map(f => f.t).join('; ')]);
    else if (L.length) L.push(['Concern', 'none in what was entered']);
    return L;
  }

  function bedside3(inp) {
    const r = E.bedside(inp), v = parse3(inp), vv = r.mode === 'vv', has = (k) => v[k] !== null && v[k] !== undefined;
    const D = r.derived, add = (sev, id, t, why, check, act, read) => r.findings.push({ sev: sev, id: id, t: t, why: why, check: check || [], act: act || [], read: read || null });
    const dP = has('dp') ? v.dp : (has('pint') && has('part') ? v.pint - v.part : null);
    /* the oxygen uptake across the membrane, from the measured saturations where they were typed */
    const sPre = has('spre') ? v.spre / 100 : (has('popre') ? satOf(v.popre) : null), pPre = has('popre') ? v.popre : (sPre !== null ? po2Of(sPre) : null);
    const sPost = has('sopost') ? v.sopost / 100 : (has('popost') ? satOf(v.popost) : null), pPost = has('popost') ? v.popost : (sPost !== null ? Math.min(150, po2Of(sPost)) : null);
    let vo2m = null;
    if (has('flow') && v.flow > 0 && has('hb') && sPre !== null && sPost !== null) {
      vo2m = v.flow * 10 * (1.34 * v.hb * (sPost - sPre) + 0.003 * (pPost - pPre));
      const i = D.findIndex(d => d.id === 'xfer'), row = { id: 'xfer', l: 'V′O2 across the membrane', v: String(r0(Math.max(0, vo2m))), u: 'mL/min', note: 'flow × (post − pre oxygen content) × 10' + (has('wt') ? '; ' + r1(Math.max(0, vo2m) / v.wt) + ' mL/kg/min' : ''), cls: '' };
      if (i >= 0) D[i] = row; else D.push(row);
    }
    /* the body's uptake by Fick, where the cardiac output is known and the drainage blood is truly venous */
    if (vv && has('co') && has('hb') && has('sao2') && has('spre') && v.spre < 75 && v.sao2 > v.spre) {
      const body = v.co * 10 * 1.34 * v.hb * (v.sao2 - v.spre) / 100;
      D.push({ id: 'vo2body', l: 'V′O2 of the body (Fick)', v: String(r0(body)), u: 'mL/min', note: 'cardiac output × (arterial − venous content) × 10' + (vo2m !== null && body > 0 ? '; the membrane supplies ' + r0(Math.min(100, Math.max(0, vo2m) / body * 100)) + '% of it' : ''), cls: '' });
    }
    /* the base excess: typed, or worked out from the pH with the bicarbonate or the PCO2 */
    let be = has('be') ? v.be : null, beFrom = 'typed';
    if (be === null && has('ph') && (has('hco3') || has('paco2'))) { be = sbe(v.ph, has('hco3') ? v.hco3 : hco3Of(v.ph, v.paco2)); beFrom = 'calc';
      D.push({ id: 'be', l: 'Base excess, worked out', v: sgn(r1(be)), u: 'mmol/L', note: 'from the pH and the ' + (has('hco3') ? 'bicarbonate' : 'PaCO2') + ': the metabolic part of the acid-base state', cls: be <= -5 ? 'warn' : '' }); }
    if (be !== null && be <= -5) add(be <= -10 ? 2 : 1, 'bd', 'Base deficit ' + r1(-be) + ': a metabolic acidosis' + (has('ph') && v.ph >= 7.35 ? ' behind a normal pH' : ''),
      'Base excess ' + sgn(r1(be)) + ' mmol/L' + (has('ph') ? ', pH ' + v.ph.toFixed(2) : '') + (has('paco2') ? ', PaCO2 ' + r0(v.paco2) : '') + '. The sweep sets the PaCO2, so it can hold the pH normal while acid accumulates; the base excess is the part the sweep cannot change.',
      ['Lactate and its trend; perfusion: flow, MAP, the limb, the gut', 'Kidney function, chloride load, ketones', vv ? 'Whether the sweep has been turned up to cover it' : 'Whether the flow meets the demand: SvO2, urine output'],
      ['Treat the cause; do not chase it with the sweep', 'Trend it with the lactate on every gas'], 'ecmo_daily');
    else if (be !== null && be >= 5 && vv) add(0, 'bex', 'Base excess ' + sgn(r1(be)) + ': retained bicarbonate',
      'Chronic hypercapnia before ECMO, diuretics or citrate. This patient’s own PaCO2 is above 40.', ['The PaCO2 before the illness, if known'], ['Titrate the sweep to the pH, not to a PaCO2 of 40'], 'ecmo_vv');
    const bes = [['bepre', 'pre-membrane'], ['bepost', 'post-membrane'], ['be', 'arterial']].filter(k => has(k[0]));
    if (bes.length >= 2) { const xs = bes.map(k => v[k[0]]), spread = Math.max.apply(null, xs) - Math.min.apply(null, xs);
      if (spread > 4) add(0, 'bespread', 'The base excess differs between the samples', bes.map(k => k[1] + ' ' + sgn(r1(v[k[0]]))).join(', ') + '. The membrane changes the PCO2, not the base excess: samples drawn together should agree within a few mmol/L.', ['Labels, timing, and an air bubble or a delay in one sample'], [], null); }
    /* the first check has put its findings in order (severity, then what leads); the new ones join by severity, behind their equals */
    r.findings.sort((a, b) => b.sev - a.sev);
    const need = NEED.filter(k => !has(k[0])).map(k => k[1]);
    const any = r.n > 0;
    return Object.assign(r, { v: v, need: any ? need : [], wean: any ? weanRead(v, vv, r) : null, say: any ? sayLines(v, vv, r, { dP: dP, vo2m: vo2m }) : [], vo2m: vo2m, be: be, beFrom: beFrom });
  }
  function bedsideText3(inp) {
    const r = bedside3(inp), L = ['ECMO bedside check (' + (r.mode === 'vv' ? 'VV' : 'VA') + ')'];
    r.say.forEach(x => L.push(x[0] + ': ' + x[1]));
    if (r.derived.length) L.push('Derived: ' + r.derived.map(d => d.l + ' ' + d.v + (d.u ? ' ' + d.u : '')).join('; '));
    r.findings.forEach(f => { L.push((f.sev === 2 ? 'ACT ON: ' : (f.sev === 1 ? 'Look at: ' : 'Note: ')) + f.t + '. ' + f.why); if (f.act.length) L.push('  Do: ' + f.act.join('; ')); });
    if (r.wean && r.wean.big) { L.push('Weaning: ' + r.wean.big + '.'); r.wean.next.forEach(x => L.push('  ' + x)); }
    L.push('A teaching aid; thresholds vary by unit.');
    return L.join('\n');
  }
  E.GAS_COLS = GAS_COLS; E.GAS_ROWS = GAS_ROWS; E.GAS_ID = GAS_ID; E.bedside3 = bedside3; E.bedsideText3 = bedsideText3; E.weanRead = weanRead; E.sbe = sbe;

  /* the page around the check */
  (function () {
    const t = T.ecmo_check, b = t.blocks;
    t.kicker = 'The console and three gases in; what to look at first, where the wean stands, and how to say it';
    b[0] = { p: 'Standing at the pump with a console full of numbers and three gases in your hand, the question is which of them matters. Enter the console values and the three gases: before the membrane, after it, and the patient’s. The check works out what the console does not show (ΔP and its quotient, flow per kilogram, the oxygen uptake across the membrane, DO2 : VO2, the base excess if it was not typed, a sweep to aim for), lists what is outside the usual range with the most urgent first, says where the patient stands on the wean, and sets the numbers out in the order they are presented.' };
    const i = b.findIndex(x => x.h === 'How it reads the numbers'), old = i >= 0 ? b[i].ul : [];
    const fresh = [
      { h: 'Presenting the circuit', ol: [
        'The day of the run, why it was started, the configuration and the cannula sizes.',
        'Flow and pump speed, and whether the same speed still gives the same flow: a flow that falls at a fixed speed is the earliest sign of a drainage problem or of clot.',
        'The three pressures and ΔP, each against yesterday’s. The trend at the same flow matters more than the number.',
        'The gas you give: sweep and FdO2.',
        'What the membrane does with it: the post-membrane gas (on an FdO2 of 1.0 if the membrane is in question), then the pre-membrane saturation.',
        'What the patient does with it: the arterial gas with its base excess, the haemoglobin, the lactate and its direction.',
        'Anticoagulation and the circuit labs: anti-Xa or aPTT, platelets, fibrinogen, plasma free haemoglobin, D-dimer.',
        'One concern and one plan: what is being watched, and the wean step of the day.'] },
      { h: 'What does not wait for rounds', ul: [
        'No flow, or a flow that has fallen at the same speed.',
        'A drainage pressure past −100 mm Hg, or a chattering line.',
        'A ΔP above 100 mm Hg, or one that climbs while the post-membrane PO2 falls.',
        'Air anywhere in the circuit.',
        'On VA: a new desaturation in the right arm, a pulse pressure under 10, a cold leg.',
        'Bleeding, dark urine, or a sudden change in the neurological examination.'] },
      { h: 'Why the base excess is asked for', p: 'On ECMO the sweep sets the PaCO2, so the pH can be held normal while acid accumulates. The base excess (charted in some records as its mirror, the base deficit) is the metabolic part of the acid-base state: the part the sweep cannot change. A deficit that grows beside a rising lactate is a perfusion problem until proved otherwise; a deficit with a normal lactate points at the kidney, the chloride load or ketones. The three samples should agree, because the membrane changes the PCO2 and the pH but not the base excess: a difference of more than a few mmol/L between samples drawn together is a labelling or handling error.' },
      { h: 'How the check reads the rest', ul: old.slice(0, 4).concat([
        'The oxygen uptake across the membrane is flow × (post-membrane − pre-membrane oxygen content) × 10, with content = 1.34 × haemoglobin × saturation + 0.003 × PO2. It is what the membrane hands to the blood, not the whole of the patient’s consumption: the native lung adds its share, and where the cardiac output is known the check gives the body’s uptake by Fick beside it.',
        'The weaning read applies the criteria of the Liberation page to what was typed. On VV: the FdO2 first, then the sweep, then a sweep-off trial at ventilator settings you would accept afterwards. On VA: readiness, then a flow-down trial read on the echo at minimal flow. It names the step and what stands in its way; it does not make the decision.'], old.slice(4)) }];
    if (i >= 0) b.splice.apply(b, [i, 1].concat(fresh));
    const g = b.filter(x => x.go)[0]; if (g) g.go = [['ecmo_wean', 'Liberation'], ['ecmo_console', 'The console, value by value'], ['ecmo_labs', 'Labs to trend']];
    const s = b.filter(x => x.src)[0]; if (s) s.src.push('Aissaoui N, et al. Predictors of successful VA ECMO weaning after assistance for refractory cardiogenic shock. Intensive Care Med 2011;37:1738–45.', 'Siggaard-Andersen O. The Van Slyke equation. Scand J Clin Lab Invest Suppl 1977;146:15–20 (standard base excess).');
  })();

  /* ================================================================== cannulating: the steps, and the arithmetic of a cannula ================================================================== */
  /* sizes the lab already uses: what a drainage cannula can give with a filled vein, and the pressure a return cannula costs per litre. Teaching figures,
     not a maker's chart: the pressure-flow chart of the cannula in the hand is the real answer. */
  const VESSEL_FR = 3;                                      // French gauge is three times the outer diameter in millimetres
  function cannula(inp) {
    inp = inp || {}; const vv = inp.mode !== 'va', num = (x) => { const n = parseFloat(String(x === undefined || x === null ? '' : x).replace(',', '.')); return isFinite(n) ? n : null; };
    const wt = num(inp.wt), ht = num(inp.ht), ves = num(inp.vessel), drain = +inp.drain || 25, ret = +inp.ret || (vv ? 21 : 17);
    const okW = wt !== null && wt >= 30 && wt <= 250, okH = ht !== null && ht >= 120 && ht <= 220;
    const bsa = okW && okH ? Math.sqrt(wt * ht / 3600) : null;
    const target = vv ? (okW ? [wt * 0.06, wt * 0.08] : null) : (bsa !== null ? [bsa * 2.2, bsa * 2.4] : null);
    const cap = E.DRAIN[drain] || null, mid = target ? (target[0] + target[1]) / 2 : null;
    const out = { mode: vv ? 'vv' : 'va', bsa: bsa, target: target, drain: drain, ret: ret, drainOD: drain / VESSEL_FR, retOD: ret / VESSEL_FR, cap: cap, rows: [], notes: [] };
    if (target) out.rows.push({ id: 'target', l: 'Flow to aim for', v: r1(target[0]) + ' to ' + r1(target[1]), u: 'L/min', note: vv ? '60 to 80 mL/kg/min' : '2.2 to 2.4 L/min per m² (body surface ' + r1(bsa * 10) / 10 + ' m²)' });
    out.rows.push({ id: 'drainod', l: 'Drainage cannula, ' + drain + ' Fr', v: r1(out.drainOD), u: 'mm across', note: 'French size ÷ 3; the vein must be wider than this' });
    out.rows.push({ id: 'retod', l: (vv ? 'Return' : 'Arterial') + ' cannula, ' + ret + ' Fr', v: r1(out.retOD), u: 'mm across', note: vv ? 'the vein must be wider than this' : 'the artery must be wider than this, with room for blood to pass' });
    if (cap) out.rows.push({ id: 'cap', l: 'Most this drainage gives', v: 'about ' + r1(cap), u: 'L/min', note: 'with a filled vein and a well-placed tip', cls: mid !== null && cap < target[0] ? 'bad' : (mid !== null && cap < target[1] ? 'warn' : '') });
    const sizes = Object.keys(E.DRAIN).map(Number), i = sizes.indexOf(drain);
    if (i > 0) out.rows.push({ id: 'pois', l: 'Against a ' + sizes[i - 1] + ' Fr', v: '×' + r1(Math.pow(drain / sizes[i - 1], 4)), u: 'the flow for the same suction', note: 'Poiseuille: the fourth power of the radius, for the same length' });
    if (ves !== null && ves >= 3 && ves <= 30) { const maxFr = Math.floor(ves * VESSEL_FR); out.maxFr = maxFr;
      out.rows.push({ id: 'vessel', l: 'A ' + r1(ves) + ' mm vessel takes', v: 'up to ' + maxFr, u: 'Fr', note: 'three times the diameter measured by ultrasound is the ceiling', cls: '' }); }
    /* what to say about this choice */
    if (mid !== null && cap && cap < target[0]) out.notes.push('This drainage cannula is short of the target: a larger one, or a second drainage cannula, is the answer. More pump speed gives suction, not flow.');
    else if (mid !== null && cap && cap < target[1]) out.notes.push('This drainage cannula reaches the lower end of the target only when the vein is full and the tip well placed.');
    if (!vv) out.notes.push(ret <= 17 ? 'A 15 to 17 Fr arterial cannula gives more than 4 L/min in most adults.' : 'A 19 to 21 Fr arterial cannula is for a large patient or for septic vasoplegia, where more than 5 L/min is wanted.');
    if (vv) out.notes.push('The return cannula sets the post-membrane pressure: if it runs above 250 to 300 mm Hg at the flow you need, the cannula is a size too small.');
    if (!vv && ret >= 19) out.notes.push('A 19 Fr or larger arterial cannula fills most femoral arteries: the leg depends entirely on the distal perfusion catheter.');
    if (!vv) out.notes.push('Any femoral arterial cannula gets a distal perfusion catheter, placed at cannulation and checked for flow.');
    if (vv && drain >= 29) out.notes.push('A 29 to 31 Fr cannula is a dual-lumen jugular size: flows are limited to about 4 to 5 L/min by its lumens, and it is placed with fluoroscopy or echo.');
    if (out.maxFr !== undefined) { if (drain > out.maxFr && ret > out.maxFr) out.notes.push('Neither cannula fits a vessel of this size.'); else if (drain > out.maxFr) out.notes.push('The drainage cannula is too large for a vessel of this size.'); else if (ret > out.maxFr) out.notes.push('The ' + (vv ? 'return' : 'arterial') + ' cannula is too large for a vessel of this size.'); }
    return out;
  }
  E.cannula = cannula;
  T.ecmo_cannulate = { title: 'Cannulating, step by step', kicker: 'Percutaneous femoral and jugular cannulation: what is done, in what order, and why', blocks: [
    { p: 'Cannulation is the most dangerous hour of the run: a wire or a dilator in the wrong place cannot be taken back. The sequence below is the percutaneous approach that the ELSO guidance and the intensivist position paper describe: ultrasound for every puncture, imaging for every wire, and a cannula sized to the vessel that was measured. It is a map for the trainee who assists and learns; the cannulation itself belongs to those trained and credentialed for it, by your unit’s protocol.' },
    { widget: 'ecmocannula' },
    { secctl: true },
    { sec: 'c1', title: 'Decide, brief, prepare', sub: 'Before anyone scrubs', blocks: [{ ul: [
      'Agree the configuration and the reason out loud: lungs only (venous return) or heart as well (arterial return).',
      'Echo first on the way to VA: moderate to severe aortic regurgitation rules it out (the circuit would fill the ventricle through the valve). Look at both ventricles and for an effusion.',
      'Roles: one cannulator, one assistant, the ECMO specialist or perfusionist with a primed circuit, a nurse for drugs, one person for the airway and the echo probe, one for the clock.',
      'On the table: micropuncture kit, a long stiff wire for each cannula, serial dilators, two sizes of each cannula, clamps, saline for a wet connection, sutures. Blood available.',
      'Lines: on VA the arterial line goes in the right radial, where the blood of the native heart is sampled.'] }, { go: [['ecmo_select', 'Who is offered ECMO'], ['ecmo_cannulation', 'The configurations']] }] },
    { sec: 'c2', title: 'Scan the vessels and choose the size', sub: 'Ultrasound, both groins and the neck', blocks: [{ ul: [
      'Patency, depth, diameter, calcification, and where the femoral artery divides. A vein with thrombus or an artery with heavy plaque changes the plan.',
      'The diameter picks the cannula: French size is three times the outer diameter in millimetres, so three times the vessel’s diameter is the ceiling. An 8 mm vein takes at most 24 Fr; a 6 mm artery at most 18 Fr.',
      'Drainage: the largest that fits. It is the bottleneck of every circuit, and flow goes with the fourth power of the radius.',
      'Arterial: the smallest that gives the flow, because the cannula shares the artery with the blood to the leg.'] }] },
    { sec: 'c3', title: 'Position, prepare, drape', sub: 'As for surgery', blocks: [{ ul: [
      'Full barrier precautions and a wide preparation that leaves both groins and the neck in the field: the second site is ready when the first fails.',
      'Head down for the jugular if the patient tolerates it: an open vein above the heart entrains air.',
      'Ultrasound probe in a sterile cover; echo or fluoroscopy in place before the first puncture.'] }] },
    { sec: 'c4', title: 'Puncture under ultrasound, and prove the wire', sub: 'One wall, one pass, the right vessel', blocks: [{ ul: [
      'Real-time ultrasound for every puncture: the common femoral vessel over the femoral head, below the inguinal ligament and above the division of the artery. The needle tip is followed into the lumen.',
      'Before any dilator: see the wire in the vessel. Venous wire in the IVC and right atrium on a subcostal view; arterial wire in the descending aorta. A wire not proved is a wire in the wrong place.',
      'For a jugular return or a dual-lumen cannula the wire is followed into the IVC, not left curled in the atrium or across the tricuspid valve.'] }] },
    { sec: 'c5', title: 'Heparin', sub: 'After the wires, before the dilators', blocks: [{ ul: [
      'Unfractionated heparin once the wires are in place and before the vessel is dilated: commonly 50 to 100 units/kg, and many adult units give a fixed 5,000 units.',
      'Less, or none, with active bleeding, recent surgery or a long resuscitation: the team decides before the needle, not at the dilator.'] }, { go: [['ecmo_daily', 'Anticoagulation on the run']] }] },
    { sec: 'c6', title: 'Dilate over a stiff wire', sub: 'Serial, gentle, watched', blocks: [{ ul: [
      'Serial dilators up to the size of the cannula. A small skin nick or none: a track that grips the cannula bleeds less around it.',
      'The wire must slide freely inside each dilator. Resistance, or a wire that will not move, means a kink: stop, withdraw to the wire, look.',
      'The injuries of this step are the ones that kill: a torn iliac vein or artery and a retroperitoneal bleed, the back wall of the atrium, the right ventricle.'] }] },
    { sec: 'c7', title: 'Place the cannula', sub: 'Tip position under imaging', blocks: [{ ul: [
      'The cannula goes in over the wire with its introducer, the tip followed to its place by echo or fluoroscopy.',
      'Femoral drainage: the tip at the junction of the IVC and the right atrium. Jugular return: the tip in the right atrium, 10 to 15 cm from the drainage tip.',
      'Dual-lumen: the distal tip in the IVC below the hepatic veins, the return port facing the tricuspid valve.',
      'Femoral arterial: the tip in the iliac artery. Then the distal perfusion catheter, antegrade into the superficial femoral artery under ultrasound, before the drapes come down.'] }, { go: [['ecmo_cannulation', 'Positions worth knowing by heart']] }] },
    { sec: 'c8', title: 'Connect without air, and start', sub: 'Wet to wet', blocks: [{ ul: [
      'Clamp, remove the introducer and the wire, let the cannula back-bleed, and join it to the circuit under a stream of saline. Look along every centimetre for a bubble before a clamp is released.',
      'Bring the pump up before the clamps come off, so that blood cannot run backwards through it on VA (commonly taught as about 1,500 rpm; use your unit’s figure). Then raise the flow to the target over a few minutes.',
      'Start the sweep low and titrate to the gas: a PaCO2 that falls fast constricts the cerebral vessels.'] }, { go: [['ecmo_lab', 'Practise the first settings in the lab']] }] },
    { sec: 'c9', title: 'Secure, confirm, record', sub: 'The first hour', blocks: [{ ul: [
      'Sutures at several points and a dressing that shows the site; the depth at the skin written down, so that migration can be seen tomorrow.',
      'A chest radiograph after every cannulation, and an echo for the tips.',
      'Gases before the membrane, after it and from the patient; a baseline plasma free haemoglobin; the anticoagulation plan.',
      'On VA: the right-hand saturation, the pulse pressure, and the leg (Doppler or near-infrared) every hour.',
      'The ventilator to rest settings once the flow is stable.'] }, { go: [['ecmo_check', 'Bedside check'], ['ecmo_daily', 'The daily round']] }] },
    { h: 'What goes wrong, and where', table: { head: ['Step', 'Complication', 'How it shows', 'What prevents it'], rows: [
      ['Puncture', 'Artery entered for a vein, back wall, a puncture above the ligament', 'Pulsatile bright blood, a groin or flank haematoma, falling haemoglobin', 'Real-time ultrasound, one wall, the common femoral over the femoral head'],
      ['Wire', 'Wire in the wrong vessel, curled in the heart, lost or kinked', 'Ectopy, a wire that will not slide, a wire not seen where it should be', 'See the wire on echo before dilating; never let go of it'],
      ['Dilation', 'Vessel tear, retroperitoneal bleed, cardiac perforation', 'Sudden hypotension, tamponade on echo, a flow that never comes', 'A stiff wire, gentle serial dilators, stop at resistance'],
      ['Connection', 'Air in the circuit', 'Bubbles in the line, an air-locked pump, a sudden neurological change on VA', 'Wet-to-wet connection, clamps, inspection before the pump runs'],
      ['Position', 'Tip in a hepatic vein, across the tricuspid, too close to the return', 'Poor flow and chatter, recirculation, arrhythmia', 'Imaging at placement, the depth marked, a radiograph'],
      ['Leg', 'Limb ischaemia below a femoral arterial cannula', 'A cold, pale or mottled foot, falling near-infrared saturation', 'The smallest arterial cannula that gives the flow, a distal perfusion catheter with proven flow']] } },
    { note: 'A teaching outline, not a protocol. Sizes, doses and the order of steps differ between units, and cannulation is done by those credentialed to do it.' },
    { src: ['Nanjayya VB, Murphy D. Ultrasound guidance for extracorporeal membrane oxygenation: general, veno-venous and veno-arterial guidelines. Extracorporeal Life Support Organization, 2015.',
      'DellaVolpe J, et al. Joint Society of Critical Care Medicine and Extracorporeal Life Support Organization task force position paper on the role of the intensivist in the initiation and management of ECMO. Crit Care Med 2020;48:838–46.',
      'Burrell AJC, et al. Cannulation technique: femoro-femoral. J Thorac Dis 2018;10(Suppl 5):S616–23.',
      'Tonna JE, et al. ELSO adult VV guideline. ASAIO J 2021;67:601–10. Lorusso R, et al. ELSO interim VA guideline. ASAIO J 2021;67:827–44.',
      'McMichael ABV, et al. 2021 ELSO adult and pediatric anticoagulation guidelines. ASAIO J 2022;68:303–10.',
      'Banfi C, et al. Veno-venous ECMO: cannulation techniques. J Thorac Dis 2016;8:3762–73.'] }
  ] };
  E.groups[0].ids.push('ecmo_cannulate');
  (function () { const b = T.ecmo_cannulation.blocks, i = b.findIndex(x => x.src); b.splice(i < 0 ? b.length : i, 0, { go: [['ecmo_cannulate', 'Cannulating, step by step', 'the sequence, and the cannula arithmetic']] }); })();

  /* ================================================================== the consoles: how each is laid out and driven ================================================================== */
  /* order = the tiles in the order one common screen of that console gives them; face = what is on the front of it and how it is driven. Taken from the makers'
     published documents and brochures; a console's screens are configurable, so the unit's own set-up decides. Nothing here copies a maker's screen design. */
  (function () {
    const C = E.CONSOLES, by = (id) => C.filter(c => c.id === id)[0];
    by('generic').face = 'The same values under their anatomical names. Learn the sites here; then pick your console to see what it calls them, which of them it measures itself, and how it is driven.';
    Object.assign(by('cardiohelp'), { order: ['flow', 'rpm', 'pven', 'part', 'pint', 'tart', 'dp', 'svo2'], cols: 2,
      face: 'A touch screen of value tiles in two columns, with tabs for its other screens along the bottom. One rotary knob sets the speed. Keys beside the screen lock it against an accidental touch and bring the pump to zero flow. Unlock before you turn the knob, and lock again after.' });
    Object.assign(by('rotaflow'), { order: ['flow', 'rpm'], face: 'Two numbers on the console, the flow and the speed, and a control for the speed. Everything else on this page is read from other monitors at the bedside: find where your unit keeps the pressures before you need them.' });
    Object.assign(by('centrimag'), { order: ['rpm', 'flow', 'pven', 'pint', 'part'], face: 'Each pump has its own console: a small display of speed and flow with keys beneath it. A separate monitor can stand above and show two pumps side by side, each with its speed, its flow and any pressure channel that has been switched on.' });
    Object.assign(by('novalung'), { order: ['flow', 'rpm', 'pven', 'pint', 'part', 'dp'], cols: 3, face: 'One screen: the flow and the speed, the three pressures p1, p2 and p3 in the order of the blood with Δp beside them, and a trend graph beneath. A rotary knob and a row of keys under the screen drive it.' });
    Object.assign(by('bioconsole'), { order: ['flow', 'rpm', 'pven', 'part'], face: 'A touch screen with a colour-coded status line: the flow with a bar and a cardiac-index target, the speed with a bar, three timers and two pressures. One large knob under the screen sets the speed. The maker lists selectable responses to a pump stop and an arterial-line clamp against backflow.' });
    by('lifesparc').order = ['rpm', 'flow'];
    C.push({ id: 'vitalflow', name: 'VitalFlow', maker: 'MC3 (Medtronic)', line: 'A console with a touch screen that shows data from sensors integrated in its circuit, with bubble detection and a battery that reports its run time in minutes. Which pressure and saturation channels are shown was not confirmed for this guide: check your unit’s set-up.',
      order: ['flow', 'rpm'], face: 'A touch screen with hard keys under it and a knob that sets the speed in coarse or fine steps; a second speed indicator sits beside the screen, and a light bar shows alarms from any side of the bed.',
      has: { flow: ['own', 'Flow (L/min)'], rpm: ['own', 'RPM'], pven: ['unk', ''], pint: ['unk', ''], part: ['unk', ''], dp: ['unk', ''], svo2: ['unk', ''], hb: ['unk', ''], tven: ['unk', ''], tart: ['unk', ''] } });
    const t = T.ecmo_console, b = t.blocks;
    b[0] = { p: 'Every console shows the same few things in its own words. Pick yours: the tiles take its names and its order, the ones it does not measure itself are marked, and a line says how it is driven. Tap any number for what it is, its usual range, what a rise or a fall means and the first move. You can keep a photograph of your own unit’s console beside it; it stays on this device.' };
  })();

  /* ================================================================== the lab's cases, as one list ================================================================== */
  /* three kinds of case share the lab: a round (the gases arrive, you write the orders and send them again), a guided case (a question at each step, and the
     chosen move is made on the circuit), and a call (one decision, then the fix shown on the circuit). The rules of the model are taught inside the cases. */
  const LABRULES = {
    pump: ['The speed asks, the vein answers', 'The pump is set by its speed (in this model about 1.9 L/min for each 1,000 rpm above 1,000). The drainage gives what the cannula and the venous reservoir allow: a 25 Fr cannula about 6 L/min at a CVP of 8. Ask for more and the vein collapses on the cannula: the flow falls and swings (chatter) and the drainage pressure dives.'],
    press: ['Three pressures, three places', 'Drainage pressure is the suction before the pump. Return pressure is the return cannula’s resistance times the flow, plus the arterial pressure on VA. ΔP across the membrane rises with flow and with clot.'],
    memo2: ['What a membrane can add', 'A new membrane on 100% oxygen returns blood at a PO2 near 480. That falls as the membrane clots or as the flow passes its rated 7 L/min, and its oxygen transfer is capped near 65 mL/min for each litre of flow.'],
    memco2: ['Carbon dioxide leaves with the sweep', 'CO2 leaves in proportion to the ratio of sweep to blood flow: post-membrane PCO2 ≈ pre-membrane × e^(−0.4 × sweep ÷ flow). The sweep moves the PaCO2 and the pH, and almost nothing else.'],
    vvmix: ['On VV the arterial blood is a mixture', 'Effective flow = flow × (1 − recirculation). The blood that reaches the lungs is the flow-weighted mix of circuit blood and venous blood, and the native lung lifts only the part that is not shunted. The saturation follows the share of the cardiac output that the circuit captures.'],
    vvco2: ['Who carries the carbon dioxide', 'The PaCO2 settles where what the body makes equals what the membrane and the native alveolar ventilation remove together. The pH follows from the bicarbonate.'],
    vaload: ['On VA, flow is afterload', 'The native ventricle ejects what its contractility allows, less what the pressure of the circuit takes away. MAP = (circuit flow + native flow) × resistance. As the ventricle fails to eject, or as flow and venous pressure rise, its filling pressure climbs: above 20 mm Hg with a closed valve it is distended and the lung floods. A vent brings it down.'],
    vamix: ['Two streams meet in the aorta', 'Blood from the native heart takes the branches nearest the root in order: coronaries, innominate, left carotid, left subclavian, then the descending aorta. Circuit blood from a femoral cannula supplies whatever is left. A central or an axillary return mixes at the root instead.'],
    drips: ['A drip acts on the patient before the circuit', 'Each vasoactive works through its receptors on resistance, contractility, heart rate, venous tone and pulmonary resistance. On VA resistance is pressure, and also the afterload of the ventricle. On VV a higher native output means a smaller share for the circuit: the saturation falls while the delivery rises.'],
    model: ['A model, not a patient', 'The directions and the orders of magnitude are right; the exact numbers are a teaching fiction.']
  };
  const THEMES = [
    ['dials', 'Start here: which dial does what', 'Blood flow and FdO2 are the oxygen dials. The sweep is the carbon dioxide dial.'],
    ['drain', 'Drainage and flow', 'The speed asks for a flow; the vein decides what it gets.'],
    ['hypox', 'Hypoxaemia on VV', 'The saturation is a mixture of circuit blood and of blood that went past it.'],
    ['mem', 'The membrane lung', 'A membrane is judged by what it adds: the PO2 after it, the pressure across it, the CO2 it removes.'],
    ['va', 'VA: the ventricle, the aorta, the leg', 'The circuit gives flow, the ventricle pays for it in afterload, and the two streams meet somewhere in the aorta.'],
    ['wean', 'Coming off', 'VV: take the gas away. VA: take the flow away.'],
    ['calls', 'Decided at the bedside', 'Some calls are not answered on a dial.']];
  const PLAN = { r_alk: ['dials', ['memco2']], r_co2: ['dials', ['memco2', 'vvco2']], r_fdo2: ['dials', ['memo2', 'memco2']], lab_co2: ['dials', ['memco2', 'vvco2']],
    r_chatter: ['drain', ['pump', 'press']], lab_chatter: ['drain', ['pump', 'press']], call_chatter: ['drain', ['pump', 'press']], call_air: ['drain', ['press']],
    r_recirc: ['hypox', ['vvmix']], lab_recirc: ['hypox', ['vvmix']], call_recirc: ['hypox', ['vvmix']], r_demand: ['hypox', ['vvmix']], lab_highco: ['hypox', ['vvmix', 'drips']], call_highco: ['hypox', ['vvmix']],
    r_membrane: ['mem', ['memo2', 'press']], lab_oxyfail: ['mem', ['memo2', 'press']], call_oxyfail: ['mem', ['memo2', 'press']], call_hemolysis: ['mem', ['pump', 'press']],
    r_harlequin: ['va', ['vamix']], lab_harlequin: ['va', ['vamix']], call_harlequin: ['va', ['vamix']], r_distension: ['va', ['vaload', 'drips']], lab_distension: ['va', ['vaload']], call_distension: ['va', ['vaload']],
    lab_limb: ['va', []], call_limb: ['va', []], call_pumpstop: ['va', []],
    r_wean: ['wean', ['vvco2', 'memco2']], lab_vvwean: ['wean', ['vvco2', 'memco2']], call_vvwean: ['wean', ['vvco2']], lab_vawean: ['wean', ['vaload']], call_vawean: ['wean', ['vaload']],
    call_bleed: ['calls', []], call_referral: ['calls', []] };
  const KIND_ORDER = { guide: 0, round: 1, call: 2 };
  const ko = (c) => (c.theme === 'dials' ? { round: 0, guide: 1, call: 2 } : KIND_ORDER)[c.src];   // the first theme starts with the simplest round
  const CASES = [].concat(
    E.ROUNDS.map(c => ({ id: c.id, src: 'round', ref: c, mode: c.mode, title: c.title, level: c.level })),
    E.LABCASES.map(c => ({ id: c.id, src: 'guide', ref: c, mode: c.mode, title: c.title })),
    E.SCENARIOS.map(c => ({ id: 'call_' + c.id, src: 'call', ref: c, mode: c.mode, title: c.title })));
  CASES.forEach(c => { const pl = PLAN[c.id] || ['calls', []]; c.theme = pl[0]; c.rules = pl[1]; });
  CASES.sort((a, b) => (THEMES.findIndex(t => t[0] === a.theme) - THEMES.findIndex(t => t[0] === b.theme)) || (ko(a) - ko(b)));
  E.CASES = CASES; E.THEMES = THEMES; E.LABRULES = LABRULES; E.caseOf = (id) => CASES.filter(c => c.id === id)[0] || null;
  /* the pages: the lab opens on its cases; the rules are met inside them; the old list of calls becomes an index into the lab */
  (function () {
    const t = T.ecmo_lab, b = t.blocks;
    t.kicker = 'Thirty-four cases on a working circuit: read the numbers, choose what to do, see what it does';
    b[0] = { p: 'A model of an adult on VV or VA ECMO, played as cases. Each gives you a patient, the console and the gases. Some ask a question at every step and make your move on the circuit; some hand you the orders, and you choose an intervention, set it, and send the gases again; some are one decision, and then the fix is shown. The circuit is live throughout: the pump and the membrane in the drawing can be tapped, and whatever you choose to do appears as a control you can turn. The rule each case runs on is given when the case is done.' };
    const i = b.findIndex(x => x.h === 'The rules the lab plays by'); if (i >= 0) b.splice(i, 1);
    const c = T.ecmo_cases; c.title = 'The cases, by problem'; c.kicker = 'Every case of the circuit lab in one list';
    c.blocks = [{ p: 'The calls from the nurse, the perfusionist and the monitor now play inside the circuit lab, beside the step-by-step cases and the gas rounds. Pick one: it opens in the lab with its patient on the circuit.' }, { widget: 'ecmocases' },
      { note: 'The verdicts follow the ELSO guidelines and the sources on the other pages. The sequence at a given centre is its own protocol’s, and the ECMO specialist at the bedside outranks any card.' }];
  })();

  if (typeof module !== 'undefined' && module.exports) module.exports = E;
})(typeof window !== 'undefined' ? window : globalThis);
