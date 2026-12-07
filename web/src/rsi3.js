/* ------------------------------------------------------------------ v8.16: the intubation buddy, intubation on one page,
   and Procedures as a tree. Loads after rsi2.js. No DOM; node-testable.
   1. R.buddy(patient) turns sex, height, weight, a few vital signs and the clinical situation into one plan: drugs in mg and mL,
      tube and depth, blade, rescue devices, first ventilator settings, sedation for the first hour, and a briefing to read aloud.
   2. The twelve RSI pages become sections of the one intubation page (proc_rsi). Their old ids stay valid as aliases that open
      the right section, so links, search hits and remembered visits still land.
   3. The Procedures area gets a hub page for each group; Learn draws it as a tree: Procedures > Lines and access > Central line. */
(function (root) {
  'use strict';
  const R = root.PFT_RSI, K = root.PFT_PROC, T = R.topics, num = R.num;
  const half = (x) => Math.round(x * 2) / 2, r1 = (x) => Math.round(x * 10) / 10, ten = (x) => Math.round(x / 10) * 10, fx = (x) => x.toFixed(1);

  /* ================================================================== the buddy */
  /* first ventilator settings by situation: mL/kg of predicted weight, rate, PEEP, I:E, saturation target */
  R.SCEN = [
    { id: 'std', name: 'No lung disease', hint: 'Airway protection, overdose, a procedure', vt: 7, vtLo: 6, vtHi: 8, rr: 16, rrLo: 14, rrHi: 18, peep: 5, ie: '1:2', sat: '92–96%',
      notes: ['Normal lungs are still injured by large breaths: stay at 6–8 mL/kg of predicted weight.', 'Blood gas at 15–30 minutes; adjust the rate for the PaCO₂, not the volume.'] },
    { id: 'ards', name: 'Hypoxaemic, ARDS likely', hint: 'Pneumonia, aspiration, sepsis with bilateral infiltrates', vt: 6, vtLo: 4, vtHi: 6, rr: 22, rrLo: 20, rrHi: 30, peep: 10, ie: '1:1.5 to 1:2', sat: '88–95%',
      notes: ['Plateau pressure above 30: step down toward 4 mL/kg and accept a higher PaCO₂, to a pH of about 7.20–7.25.', 'Rate up to 35 to keep the minute ventilation the patient had; watch the flow trace for breath stacking.', 'PEEP by the FiO₂ table: 8–10 at an FiO₂ of 0.5–0.6, 10–14 at 0.7–0.8, more above that.', 'P/F still under 150 after the first hours: think about turning prone.'] },
    { id: 'obs', name: 'Asthma or COPD', hint: 'Air trapping is the danger', vt: 7, vtLo: 6, vtHi: 8, rr: 10, rrLo: 8, rrHi: 12, peep: 5, peepTxt: '0–5', ie: '1:4 or longer', sat: '88–92% in COPD, 92–96% in asthma',
      notes: ['Time to breathe out is the treatment: a low rate, a short inspiration (flow 60–80 L/min or more), I:E 1:4 or longer.', 'Accept a high PaCO₂ while the pH stays above about 7.20.', 'Check that expiratory flow returns to zero before each breath, and measure intrinsic PEEP with an expiratory hold.', 'Sudden hypotension: disconnect the circuit and let the chest empty, then think of a pneumothorax.'] },
    { id: 'acid', name: 'Severe metabolic acidosis', hint: 'Ketoacidosis, salicylate, lactic acidosis', vt: 8, vtLo: 6, vtHi: 8, rr: 28, rrLo: 24, rrHi: 32, peep: 5, ie: '1:2', sat: '92–96%',
      notes: ['The patient was breathing 20–30 L/min to hold the pH. An ordinary rate lets the PaCO₂ climb and the pH collapse.', 'Blood gas at 15 minutes. Raise the rate first, then the volume.', 'At rates above 30 watch for breath stacking.'] },
    { id: 'neuro', name: 'Brain injury', hint: 'Stroke, haemorrhage, trauma, raised intracranial pressure', vt: 7, vtLo: 6, vtHi: 8, rr: 16, rrLo: 14, rrHi: 20, peep: 5, ie: '1:2', sat: '94–98%',
      notes: ['Aim for a PaCO₂ of 35–40: a high value raises intracranial pressure, and hyperventilation cuts blood flow to the brain.', 'Head up 30°, and tie the tube without compressing the neck veins.', 'Hyperventilate only as a bridge while herniation is being treated.'] }];
  R.scen = (id) => R.SCEN.filter(s => s.id === id)[0] || R.SCEN[0];
  /* tube depth at the upper teeth from height (the "Chula" formula), to the nearest half centimetre; and the older rule by sex */
  R.depth = (cm) => half(num(cm) / 10 + 4);
  R.depthRule = (sex) => (sex === 'f' ? 21 : 23);
  /* i-gel by the maker's weight bands: 3 for 30–60 kg, 4 for 50–90, 5 above 90 */
  R.igel = (kg) => { const w = num(kg); return w < 50 ? { size: '3', band: '30–60 kg', note: '' } : w <= 90 ? { size: '4', band: '50–90 kg', note: w <= 60 ? 'a 3 also covers this weight' : '' } : { size: '5', band: 'over 90 kg', note: 'in obesity size by build: often a 4' }; };
  R.EXAMPLES = [
    { id: 'pna', label: 'Pneumonia, 82 kg man', v: { sex: 'm', cm: '178', kg: '82', spo2: '88', sbp: '118', hr: '112', scen: 'ards' } },
    { id: 'shock', label: 'Septic shock, 130 kg', v: { sex: 'm', cm: '175', kg: '130', spo2: '94', sbp: '84', hr: '124', scen: 'ards', shock: true } },
    { id: 'asthma', label: 'Asthma, 58 kg woman', v: { sex: 'f', cm: '160', kg: '58', spo2: '91', sbp: '134', hr: '128', scen: 'obs' } },
    { id: 'dka', label: 'Ketoacidosis, pH 7.02', v: { sex: 'f', cm: '168', kg: '64', spo2: '98', sbp: '102', hr: '118', ph: '7.02', hco3: '5', scen: 'acid' } },
    { id: 'ich', label: 'Brain haemorrhage', v: { sex: 'm', cm: '183', kg: '90', spo2: '97', sbp: '196', hr: '72', scen: 'neuro' } }];

  R.buddy = function (o) {
    o = o || {}; const blank = (x) => x === undefined || x === null || String(x).trim() === '';
    if (blank(o.kg) || blank(o.cm)) return { need: true };
    const W = R.weights(o.kg, o.cm, o.sex); if (W.error) return { error: W.error };
    for (const f of [['spo2', 'Saturation', 40, 100], ['sbp', 'Systolic pressure', 30, 300], ['hr', 'Heart rate', 20, 250], ['ph', 'pH', 6.5, 7.8], ['hco3', 'Bicarbonate', 1, 60], ['age', 'Age', 16, 110]]) {
      if (blank(o[f[0]])) continue; const x = num(o[f[0]]); if (!isFinite(x) || x < f[2] || x > f[3]) return { error: f[1] + ' between ' + f[2] + ' and ' + f[3] }; }
    const P = R.phys({ spo2: o.spo2, sbp: o.sbp, hr: o.hr, ph: o.ph }), flag = (id) => P.flags.indexOf(id) >= 0, sbp = num(o.sbp);
    /* shock (a systolic under 90, or said to be) halves the induction dose; a high shock index alone only warns */
    const shock = !!o.shock || (isFinite(sbp) && sbp < 90), risk = !shock && P.siHigh, hypox = flag('hypox'), acid = flag('acid'), sc = R.scen(o.scen), big = W.bmi >= 35, age = num(o.age);
    const out = { W: W, pbw: W.ibw, scen: sc.id, shock: shock, risk: risk, si: P.si, alerts: [] };
    const A = (id, title, text) => out.alerts.push({ id: id, title: title, text: text });
    if (hypox) A('hypox', 'Oxygen first', 'Saturation ' + num(o.spo2) + '% on the support the patient has now. Preoxygenate with non-invasive ventilation or high flow, head up, and keep oxygen running through the attempt. The most experienced operator takes the first look.');
    if (shock) A('shock', 'Pressure first', (isFinite(sbp) ? 'Systolic ' + sbp + (isFinite(P.si) ? ', shock index ' + fx(P.si) : '') + '. ' : '') + 'Have a vasopressor running and a push-dose syringe in a hand before induction. The induction doses below are reduced; the paralytic is not.');
    if (risk) A('risk', 'The pressure is likely to fall', 'Shock index ' + fx(P.si) + ' (heart rate ÷ systolic; above 0.8 predicts hypotension after the tube). Norepinephrine connected, a push-dose syringe in a hand, and the lower end of the induction range. Tick “in shock” if the patient is already on a pressor.');
    if (sc.id === 'neuro' && isFinite(sbp) && sbp >= 160) A('htn', 'Laryngoscopy will push the pressure higher', 'Systolic ' + sbp + '. Fentanyl three minutes before induction blunts the surge; have a short-acting antihypertensive drawn up.');
    if (acid) A('acid', 'The breathing is holding the pH', 'pH ' + num(o.ph) + '. Keep the apnoea as short as you can, and set the ventilator to the minute ventilation the patient had.');
    if (big) A('obese', 'Ramp', 'BMI ' + Math.round(W.bmi) + '. Build the ramp until the ear is level with the sternal notch, and preoxygenate sitting up with CPAP or non-invasive ventilation. The safe apnoea time is short.');
    if (o.diff) A('diff', 'Difficult anatomy expected', 'Ask whether this can be done awake. Second operator in the room, front-of-neck kit open, and the failed-airway plan said aloud.');
    if (isFinite(age) && age >= 70) A('age', 'Over 70', 'Induction agents act for longer and drop the pressure further: use the lower end of each range.');

    /* drugs */
    const D = (id) => R.dose(id, W, { shock: shock, conc: id === 'ket' ? o.ketConc : undefined });
    const autoInd = sc.id === 'obs' ? 'ket' : 'eto', ind = ['eto', 'ket', 'pro'].indexOf(o.ind) >= 0 ? o.ind : autoInd;
    const whyInd = { eto: shock ? 'Etomidate moves the pressure least; the default in shock.' : sc.id === 'neuro' ? 'Etomidate lowers intracranial pressure and keeps the blood pressure.' : 'Etomidate is the default when nothing argues for another agent.',
      ket: sc.id === 'obs' ? 'Ketamine relaxes the airways, and the patient keeps breathing until the paralytic works.' : 'Ketamine keeps the airway reflexes and adds analgesia; in the largest trial it caused more cardiovascular collapse than etomidate.',
      pro: shock ? 'Propofol drops the pressure most of the three. In shock choose another agent.' : 'Propofol suits the hypertensive patient with a seizure or a head injury; it drops the pressure most.' };
    out.ind = { pick: ind, auto: autoInd, why: whyInd[ind], warn: ind === 'pro' && shock, rows: ['eto', 'ket', 'pro'].map(D) };
    let nmb = o.nmb === 'sux' ? 'sux' : 'roc', nwarn = '';
    if (nmb === 'sux' && o.nosux) { nmb = 'roc'; nwarn = 'Succinylcholine is marked as contraindicated, so rocuronium is used.'; }
    out.nmb = { pick: nmb, why: nmb === 'roc' ? 'Rocuronium has no contraindication that matters here. It lasts about an hour: sedation must be running before the induction agent wears off.' : 'Succinylcholine wears off in under ten minutes. Not with a raised potassium, burns or crush injury more than a day old, denervation, myopathy, or a history of malignant hyperthermia.', warn: nwarn, nosux: !!o.nosux, rows: ['roc', 'sux'].map(D) };
    out.rev = nmb === 'roc' ? D('sug') : null;
    out.pre = sc.id === 'neuro' ? D('fen') : null;
    out.push = R.PUSH;

    /* tube, depth, blade, rescue */
    const f = W.sex === 'f', size = f ? (o.bronch ? 7.5 : 7.0) : (o.bronch ? 8.0 : 7.5), dep = R.depth(W.cm), rule = R.depthRule(W.sex);
    out.tube = { size: fx(size), ready: fx(size - 0.5), range: f ? '7.0–7.5' : '7.5–8.0', depth: dep, rule: rule, far: Math.abs(dep - rule) >= 1.5,
      why: o.bronch ? 'The larger size because a bronchoscope is likely: the tube should be 2 mm wider than the scope, so 8.0 for a therapeutic scope and 7.5 for a diagnostic one.' : 'The usual size for ' + (f ? 'a woman' : 'a man') + '. Choose ' + fx(size + 0.5) + ' if a bronchoscope will be needed.' };
    const tall = W.cm >= 185;
    out.blade = o.diff ? { first: 'Hyperangulated video blade', with: 'on a rigid stylet shaped to the blade', ready: 'Standard video blade size 3, and a bougie', why: 'A stiff neck, a small mouth or a high larynx: the sharper curve sees round the tongue. A good view can still be a hard pass, so shape the stylet to the blade.' }
      : { first: 'Video laryngoscope, standard blade, size ' + (tall ? '4' : '3'), with: 'on a stylet (straight to the cuff, then bent 30°)', ready: 'Size ' + (tall ? '3' : '4') + ' blade, and a bougie', why: tall ? 'A size 4 is reasonable at this height. With a video blade the two sizes performed alike; with a direct blade the 3 did better.' : 'A size 3 fits most adults. With a direct laryngoscope the 3 had better first-attempt success than the 4 in two ICU cohorts.' };
    out.blade.dl = 'Direct laryngoscope: Macintosh ' + (tall ? '3 or 4' : '3');
    const g = R.igel(W.tbw);
    out.rescue = { sga: 'i-gel size ' + g.size, band: g.band, note: g.note, mask: 'Two-person mask with oral and nasal airways', fona: 'Scalpel with a broad blade, bougie, 6.0 cuffed tube' };

    /* ventilator */
    const vt = ten(sc.vt * W.ibw), rr = sc.rr; let peep = sc.peep, peepTxt = sc.peepTxt || String(sc.peep); const vn = sc.notes.slice();
    if ((big || hypox) && sc.id !== 'ards' && sc.id !== 'obs') { peep = 8; peepTxt = '8–10'; vn.unshift((big ? 'Obesity' : 'Hypoxaemia') + ': start with more PEEP, 8–10, if the blood pressure allows.'); }
    if (shock && peep >= 8) { peep = sc.id === 'ards' ? 8 : 5; peepTxt = String(peep); vn.unshift('In shock, PEEP and a large breath both cut venous return: start at ' + peep + ' and go up toward ' + (sc.id === 'ards' ? '10–14' : '8–10') + ' as the pressure is secured.'); }
    if (sc.id === 'acid' && !blank(o.hco3)) vn.unshift('With a bicarbonate of ' + num(o.hco3) + ' the PaCO₂ to aim for is about ' + Math.round(1.5 * num(o.hco3) + 8) + ' (1.5 × bicarbonate + 8), until the acidosis is treated.');
    out.vent = { mode: 'Volume control (assist-control)', perKg: sc.vt, vt: vt, vtLo: ten(sc.vtLo * W.ibw), vtHi: ten(sc.vtHi * W.ibw), rr: rr, rrLo: sc.rrLo, rrHi: sc.rrHi, mv: r1(vt * rr / 1000), peep: peep, peepTxt: peepTxt, fio2: '1.0', ie: sc.ie, sat: sc.sat, notes: vn,
      goals: ['Plateau pressure 30 or less', 'Driving pressure (plateau − PEEP) 15 or less', 'FiO₂ down to a saturation of ' + sc.sat + ' within the hour'] };

    /* the first hour: analgesia, then a sedative, in mL/h at the usual bag strengths */
    const mlh = (lo, hi, perMl) => r1(lo / perMl) + '–' + r1(hi / perMl) + ' mL/h', kg = W.tbw;
    const prop = { id: 'prop', name: 'Propofol', dose: '5–50 mcg/kg/min', rate: mlh(5 * kg * 60 / 1000, 50 * kg * 60 / 1000, 10), bag: '10 mg/mL', note: shock ? 'Start low, once the pressure is held.' : 'No bolus in a patient whose pressure is soft.' };
    const ket = { id: 'ket', name: 'Ketamine', dose: '0.5–2 mg/kg/h', rate: mlh(0.5 * kg, 2 * kg, 4), bag: '4 mg/mL', note: (sc.id === 'obs' ? 'Bronchodilates; a reasonable first sedative here.' : 'Holds the pressure better than propofol.') + ' Bag: 1,000 mg in 250 mL.' };
    out.after = [{ id: 'fent', name: 'Fentanyl', dose: '25–100 mcg bolus, then 25–200 mcg/h', rate: mlh(25, 200, 10), bag: '10 mcg/mL', note: 'Analgesia first.' }].concat(shock || sc.id === 'obs' ? [ket, prop] : [prop, ket]);
    out.afterNote = nmb === 'roc' ? 'Rocuronium outlasts the induction agent by nearly an hour. Start these as soon as the tube is tied; dexmedetomidine alone is not deep enough while the patient is paralysed.' : 'Start these as soon as the tube is tied.';

    /* the briefing, to be read aloud before the drugs */
    const pick = (rows, id) => rows.filter(x => x.id === id)[0], amt = (d) => (d.lo === d.hi ? d.lo : d.lo + '–' + d.hi) + ' ' + d.unit, ml = (d) => (d.mlLo === d.mlHi ? d.mlLo : d.mlLo + '–' + d.mlHi) + ' mL';
    const di = pick(out.ind.rows, ind), dn = pick(out.nmb.rows, nmb);
    out.brief = [
      ['Oxygen', hypox || big ? 'Non-invasive ventilation or high flow, head up, three minutes; oxygen stays on through the attempt.' : 'Tight mask at 15 L/min or more, head up, three minutes; nasal oxygen stays on through the attempt.'],
      ['Pressure', shock ? 'Norepinephrine running. Push-dose phenylephrine 50–200 mcg in a hand.' : risk ? 'Norepinephrine connected. Push-dose phenylephrine 50–200 mcg in a hand.' : 'Push-dose phenylephrine 50–200 mcg drawn up and labelled.'],
      ['Drugs', (out.pre && isFinite(sbp) && sbp >= 160 ? 'Fentanyl ' + amt(out.pre) + ' three minutes ahead. ' : '') + di.name + ' ' + amt(di) + ' (' + ml(di) + '), then ' + dn.name.toLowerCase() + ' ' + amt(dn) + ' (' + ml(dn) + ').'],
      ['Plan A', out.blade.first + '; ' + out.tube.size + ' tube ' + out.blade.with + '; ' + fx(dep).replace('.0', '') + ' cm at the teeth. Three attempts at most.'],
      ['Plan B', out.rescue.sga + ', or a two-person mask with airways.'],
      ['Plan C', 'Front of neck: scalpel, bougie, 6.0 tube.'],
      ['After', 'Carbon dioxide for seven breaths. Ventilator ' + vt + ' mL × ' + rr + ', PEEP ' + peepTxt + ', FiO₂ 1.0. Fentanyl and ' + out.after[1].name.toLowerCase() + ' running.']];
    return out;
  };
  /* the plan as a one-page sheet: plain HTML, no patient identifiers */
  R.sheet = function (o) {
    const b = R.buddy(o); if (!b || b.need || b.error) return ''; const e = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'), W = b.W;
    const amt = (d) => (d.lo === d.hi ? d.lo : d.lo + '–' + d.hi) + ' ' + d.unit, ml = (d) => (d.mlLo === d.mlHi ? d.mlLo : d.mlLo + '–' + d.mlHi) + ' mL', row = (a, c) => '<tr><th>' + e(a) + '</th><td>' + e(c) + '</td></tr>';
    const di = b.ind.rows.filter(x => x.id === b.ind.pick)[0], dn = b.nmb.rows.filter(x => x.id === b.nmb.pick)[0];
    return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Intubation plan</title><style>body{font:14px/1.45 system-ui,sans-serif;color:#222;max-width:720px;margin:24px auto;padding:0 16px}h1{font-size:22px;margin:0 0 2px}h2{font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:#555;margin:18px 0 4px;border-bottom:1px solid #ccc;padding-bottom:2px}table{border-collapse:collapse;width:100%}th{text-align:left;font-weight:600;width:34%;vertical-align:top;padding:3px 8px 3px 0}td{padding:3px 0}p{margin:4px 0}.s{color:#555;font-size:12px}@media print{body{margin:0}}</style></head><body>' +
      '<h1>Intubation plan</h1><p class="s">' + e((W.sex === 'f' ? 'Woman' : 'Man') + ', ' + W.cm + ' cm, ' + W.tbw + ' kg · predicted weight ' + Math.round(W.ibw) + ' kg · BMI ' + Math.round(W.bmi) + ' · ' + R.scen(b.scen).name + (b.shock ? ' · shock' : '')) + '</p>' +
      (b.alerts.length ? '<h2>Before the drugs</h2>' + b.alerts.map(a => '<p><b>' + e(a.title) + '.</b> ' + e(a.text) + '</p>').join('') : '') +
      '<h2>Briefing</h2><table>' + b.brief.map(x => row(x[0], x[1])).join('') + '</table>' +
      '<h2>Drugs</h2><table>' + row(di.name, amt(di) + ' = ' + ml(di) + ' of ' + di.conc + ' ' + di.unit + '/mL') + row(dn.name, amt(dn) + ' = ' + ml(dn) + ' of ' + dn.conc + ' ' + dn.unit + '/mL') + (b.rev ? row('Sugammadex, rescue', amt(b.rev) + ' = ' + ml(b.rev)) : '') + b.push.map(p => row(p.name + ', push dose', p.dose + ' of ' + p.conc)).join('') + '</table>' +
      '<h2>Tube and blade</h2><table>' + row('Tube', b.tube.size + ' (a ' + b.tube.ready + ' ready)') + row('Depth at the teeth', b.tube.depth + ' cm by height; the 21/23 rule says ' + b.tube.rule) + row('Blade', b.blade.first + '; ' + b.blade.ready.charAt(0).toLowerCase() + b.blade.ready.slice(1) + ' ready') + row('Rescue', b.rescue.sga + '; ' + b.rescue.fona.charAt(0).toLowerCase() + b.rescue.fona.slice(1)) + '</table>' +
      '<h2>Ventilator</h2><table>' + row('Mode', b.vent.mode) + row('Tidal volume', b.vent.vt + ' mL (' + b.vent.perKg + ' mL/kg predicted; range ' + b.vent.vtLo + '–' + b.vent.vtHi + ')') + row('Rate', b.vent.rr + ' (' + b.vent.rrLo + '–' + b.vent.rrHi + '); minute ventilation ' + b.vent.mv + ' L/min') + row('PEEP', b.vent.peepTxt) + row('FiO₂', '1.0, then down to ' + b.vent.sat) + row('I:E', b.vent.ie) + '</table>' + b.vent.notes.map(n => '<p class="s">' + e(n) + '</p>').join('') +
      '<h2>First hour</h2><table>' + b.after.map(a => row(a.name, a.dose + ' = ' + a.rate + ' of ' + a.bag)).join('') + '</table>' +
      '<p class="s">A study aid. Adult doses; check every vial strength. The local protocol and the supervising physician govern what is done.</p></body></html>';
  };

  /* ================================================================== intubation on one page */
  const NOTE = T.rsi_trials.blocks.filter(b => b.note && Object.keys(b).length === 1)[0];
  const body = (id, drop) => T[id].blocks.filter(b => !b.go && b !== NOTE && !(drop && drop(b)));
  const P0 = K.topic('proc_rsi').blocks, at = (h) => P0.findIndex(b => b.h === h), cut = (a, b) => P0.slice(at(a), b ? at(b) : P0.length).filter(x => !x.go && !x.note && !x.src && !x.find);
  /* alt: the name the section had as a page of its own, so a search for the old title still finds it */
  const sec = (id, title, sub, blocks) => ({ sec: id, title: title, sub: sub, alt: T['rsi_' + id] ? T['rsi_' + id].title + ' ' + (T['rsi_' + id].short || '') : id === 'means' ? T.rsi_start.title + ' ' + T.rsi_start.short : '', blocks: blocks });
  const NUMS = { table: { head: ['Drug', 'Dose', 'Weight used'], rows: [['Etomidate', '0.2–0.3 mg/kg', 'Actual; adjusted from a BMI of 40'], ['Ketamine', '1–2 mg/kg', 'Actual; adjusted from a BMI of 40'], ['Propofol', '1–2 mg/kg', 'Actual; adjusted from a BMI of 30'], ['Rocuronium', '1.0–1.2 mg/kg', 'Ideal'], ['Succinylcholine', '1.0–1.5 mg/kg', 'Actual'], ['Sugammadex, rescue', '16 mg/kg', 'Actual']] } };
  const BUD = [['rsi_buddy', 'Open the intubation buddy', 'the doses, tube, blade and ventilator for this patient']];
  const SECS = [
    ['Before the drugs', [
      sec('means', 'What “rapid sequence” means now', 'The definition has moved; what the guideline says', body('rsi_start', b => b.widget === 'rsitime' || b === T.rsi_start.blocks[0])),
      sec('assess', 'Assess: how hard will this be', T.rsi_assess.kicker, body('rsi_assess')),
      sec('preox', 'Preoxygenate, and the safe apnoea time', T.rsi_preox.kicker, body('rsi_preox')),
      sec('haemo', 'Blood pressure: resuscitate first', T.rsi_haemo.kicker, body('rsi_haemo')),
      sec('plan', 'The plan and the kit', 'Video or direct, awake or asleep, and what must be on the bed', cut('The plan', 'The procedure, in order'))]],
    ['The drugs', [
      sec('induct', 'Induction agent', T.rsi_induct.kicker, body('rsi_induct')),
      sec('nmb', 'Paralytic', T.rsi_nmb.kicker, body('rsi_nmb')),
      sec('dose', 'Doses by weight', 'Which weight each drug follows; the buddy does the arithmetic', [{ p: 'Every dose in the sequence is by weight, and not all by the same weight. The table gives the range and the weight each drug follows; the intubation buddy turns them into milligrams and millilitres for one patient.' }, NUMS, { go: BUD }].concat(body('rsi_dose', b => b.widget === 'rsidose' || b === T.rsi_dose.blocks[0])))]],
    ['The tube', [
      sec('tube', 'Laryngoscopy and passing the tube', T.rsi_tube.kicker, body('rsi_tube')),
      sec('confirm', 'Confirm, and the first ten minutes', T.rsi_confirm.kicker, body('rsi_confirm')),
      sec('fail', 'When the tube does not go in', T.rsi_fail.kicker, body('rsi_fail'))]],
    ['Variations and evidence', [
      sec('special', 'Special situations', T.rsi_special.kicker, body('rsi_special')),
      sec('trials', 'The trials in one table', T.rsi_trials.kicker, body('rsi_trials'))]],
    ['At the bedside', [
      sec('check', 'Steps, checklist, monitoring, complications', 'The sequence to follow and tick through, and what to watch afterwards', cut('The procedure, in order', 'One-pager')),
      sec('sheet', 'One-pager', 'A single sheet to save and print', cut('One-pager'))]]];
  const UNI = { title: 'Tracheal intubation', short: 'Intubation', alt: 'RSI rapid sequence intubation', kicker: 'Rapid sequence intubation on one page, in the order you do it', blocks: [
    { p: 'In the ICU the danger is rarely the view. It is the fall in oxygen and pressure around induction. Each step below opens in place; the timeline shows where it sits in the sequence.' },
    { go: BUD }, { widget: 'rsitime', cls: 'full' }, { widget: 'procglance:proc_rsi', cls: 'full' }, { secctl: 'proc_rsi' }]
    .concat(SECS.reduce((a, g) => a.concat([{ h: g[0] }], g[1]), []), [
      { go: [['rsi_buddy', 'Intubation buddy', 'this patient’s plan'], ['proc_cric', 'Front-of-neck airway', 'when you cannot intubate and cannot oxygenate'], ['drips_sed', 'Sedation', 'what to run afterwards'], ['vent_settings', 'The settings, one by one', 'the ventilator after the tube']] },
      NOTE, { find: 'RSI rapid sequence intubation induction paralytic etomidate ketamine propofol rocuronium succinylcholine sugammadex preoxygenation MACOCHA laryngoscopy bougie stylet capnography failed airway' }]) };
  R.SECS = SECS.reduce((a, g) => a.concat(g[1].map(s => s.sec)), []);
  /* old page ids open the section that now holds them */
  const ALIAS = { rsi_start: ['proc_rsi', 'sec-means'], rsi_assess: ['proc_rsi', 'sec-assess'], rsi_preox: ['proc_rsi', 'sec-preox'], rsi_haemo: ['proc_rsi', 'sec-haemo'], rsi_induct: ['proc_rsi', 'sec-induct'], rsi_nmb: ['proc_rsi', 'sec-nmb'],
    rsi_dose: ['rsi_buddy', ''], rsi_tube: ['proc_rsi', 'sec-tube'], rsi_confirm: ['proc_rsi', 'sec-confirm'], rsi_fail: ['proc_rsi', 'sec-fail'], rsi_special: ['proc_rsi', 'sec-special'], rsi_trials: ['proc_rsi', 'sec-trials'],
    rsi_plan: ['proc_rsi', 'sec-plan'], rsi_check: ['proc_rsi', 'sec-check'], rsi_sheet: ['proc_rsi', 'sec-sheet'] };

  const BUDDY = { title: 'Intubation buddy', short: 'Intubation buddy', alt: 'RSI dose calculator drug doses by weight tube size ventilator settings', kicker: 'Enter the patient; read back the drugs, the tube, the blade and the first ventilator settings as one plan', blocks: [
    { p: 'Sex, height and weight are enough to start. Vital signs and the situation change the doses and the ventilator. Nothing typed is stored or sent.' },
    { widget: 'rsibuddy', cls: 'full' },
    { h: 'How it decides' },
    { table: { head: ['Item', 'Rule it applies', 'Where the rule comes from'], rows: [
      ['Predicted weight', '50 kg (men) or 45.5 kg (women) plus 2.3 kg for each inch over five feet', 'The ARDS Network formula. Tidal volume follows it, because lungs do not grow with weight.'],
      ['Induction and paralytic doses', 'The ranges on the intubation page, each on the weight that drug follows; induction about halved in shock', 'SCCM guideline 2023 for the agents. The dose reduction in shock is common practice, not trial evidence.'],
      ['Tube size', '7.0 for a woman and 7.5 for a man; half a size larger when a bronchoscope is likely', 'Convention, and the rule that a tube should be 2 mm wider than the scope passed through it.'],
      ['Tube depth', 'Height in cm ÷ 10, plus 4, at the upper teeth', 'The Chula formula. Height predicts depth; sex adds nothing once height is known, so the 21 and 23 cm rule is shown only for comparison.'],
      ['Blade', 'Standard-shape video blade size 3; size 4 from 185 cm; hyperangulated when difficult anatomy is expected', 'Video over direct from the DEVICE trial. Size 3 over 4 from two observational ICU cohorts with a direct blade.'],
      ['Rescue airway', 'i-gel 3 under 50 kg, 4 from 50 to 90 kg, 5 above', 'The maker’s weight bands, which overlap.'],
      ['Ventilator', '6–8 mL/kg of predicted weight; rate, PEEP and I:E by the situation', 'ARDS Network for the volume; the situation rows are below.'],
      ['Sedation', 'Fentanyl, then propofol or ketamine, as mL/h at the usual bag strengths', 'The same ranges as the infusions area.']] } },
    { fold: 'First ventilator settings, by situation', blocks: [
      { table: { head: ['Situation', 'Volume, mL/kg predicted', 'Rate', 'PEEP', 'I:E', 'Saturation'], rows: R.SCEN.map(s => [s.name, s.vt + ' (' + s.vtLo + '–' + s.vtHi + ')', s.rr + ' (' + s.rrLo + '–' + s.rrHi + ')', s.peepTxt || String(s.peep), s.ie, s.sat]) } },
      { p: 'These are starting values for the first minutes. A blood gas at 15 to 30 minutes, the plateau pressure and the flow trace decide what happens next. Obesity or hypoxaemia moves the starting PEEP to 8–10 when the blood pressure allows.' }] },
    { fold: 'Tube depth: height, not sex', blocks: [
      { p: 'The 21 cm for women and 23 cm for men rule came from 83 adults in one US hospital. Later work found that height is what predicts the distance from teeth to mid-trachea, and that sex adds nothing once height is in the model. The rule puts the tube too deep in short patients: in one series of 240 adults, fixing the tube at 21 or 23 cm placed it too deep in 36%.' },
      { p: 'The height formula puts a 150 cm patient at 19 cm and a 190 cm patient at 23 cm. Whatever the number, the cuff should sit just past the cords under vision, both sides of the chest should move, and the film should show the tip 3–5 cm above the carina with the head neutral.' }] },
    { fold: 'Blade size: why the 3', blocks: [
      { ul: ['Direct laryngoscope, six trials pooled (584 intubations): first-attempt success 81.2% with a size 3 against 71.1% with a size 4, after weighting for who was given which.', 'Direct laryngoscope, French ICUs (2,139 intubations): 79.5% with a 3 against 73.3% with a 4.', 'Standard-shape video blade, two trials pooled (1,220 patients): 84.6% with a 3 against 87.6% with a 4, a difference that chance explains.', 'All three are observational. Operators reach for a 4 in patients who look difficult, and weighting cannot remove all of that.'] }] },
    NOTE,
    { go: [['proc_rsi', 'Tracheal intubation', 'every step on one page'], ['vent_settings', 'The settings, one by one', 'after the first numbers'], ['drips_sed', 'Sedation', 'the infusions in full'], ['calc_pbw', 'Predicted body weight', 'the calculator alone']] },
    { src: ['Acquisto NM, Mosier JM, Bittner EA, et al. Society of Critical Care Medicine clinical practice guidelines for rapid sequence intubation in the critically ill adult patient. Crit Care Med 2023;51:1411–30.',
      'Techanivate A, Rodanant O, Charoenraj P, Kumwilaisak K. Depth of endotracheal tubes in Thai adult patients. J Med Assoc Thai 2005;88:775–81.',
      'Roberts JR, Spadafora M, Cone DC. Proper depth placement of oral endotracheal tubes in adults prior to radiographic confirmation. Acad Emerg Med 1995;2:20–4.',
      'Varshney M, Sharma K, Kumar R, Varshney PG. Appropriate depth of placement of oral endotracheal tube and its possible determinants in Indian adult patients. Indian J Anaesth 2011;55:488–93.',
      'Mandal D, Ghosh TR, Pahari S. Accuracy in placing oral cuffed endotracheal tube to correct depth in Indian adults based on conventional guidelines. World J Biol Pharm Health Sci 2024;18(1). doi:10.30574/wjbphs.2024.18.1.0128.',
      'Landefeld KR, Koike S, Ran R, et al. Effect of laryngoscope blade size on first pass success of tracheal intubation in critically ill adults. Crit Care Explor 2023;5:e0855.',
      'Godet T, De Jong A, Garin C, et al. Impact of Macintosh blade size on endotracheal intubation success in intensive care units: a retrospective multicenter observational MacSize-ICU study. Intensive Care Med 2022;48:1176–84.',
      'Landefeld KR, Singer-Englar T, Aggarwal NR, et al. Secondary analysis of two randomised trials comparing size 3 and size 4 standard-geometry video laryngoscope blades in critically ill adults. Chest Crit Care 2026;4:100257. doi:10.1016/j.chstcc.2026.100257.',
      'Prekker ME, Driver BE, Trent SA, et al. Video versus direct laryngoscopy for tracheal intubation of critically ill adults (DEVICE). N Engl J Med 2023;389:418–29.',
      'Du Rand IA, Blaikley J, Booton R, et al. British Thoracic Society guideline for diagnostic flexible bronchoscopy in adults. Thorax 2013;68(suppl 1):i1–44.',
      'Intersurgical. i-gel supraglottic airway: instructions for use and size guide (3: 30–60 kg; 4: 50–90 kg; 5: 90 kg and over).',
      'Acute Respiratory Distress Syndrome Network. Ventilation with lower tidal volumes as compared with traditional tidal volumes for acute lung injury and the acute respiratory distress syndrome. N Engl J Med 2000;342:1301–8.',
      'Weingart SD. Managing initial mechanical ventilation in the emergency department. Ann Emerg Med 2016;68:614–7.',
      'Leatherman J. Mechanical ventilation for severe asthma. Chest 2015;147:1671–80.',
      'Devlin JW, Skrobik Y, Gélinas C, et al. Clinical practice guidelines for the prevention and management of pain, agitation/sedation, delirium, immobility, and sleep disruption in adult patients in the ICU. Crit Care Med 2018;46:e825–73.'] },
    { find: 'RSI dose calculator intubation buddy etomidate ketamine propofol rocuronium succinylcholine sugammadex mg mL endotracheal tube size depth blade Macintosh video laryngoscope i-gel tidal volume predicted body weight PEEP ventilator settings fentanyl propofol infusion' }] };

  /* ================================================================== Procedures as a tree */
  const HUBS = [
    ['lines', 'Lines and access', 'Vein, artery, pulmonary artery and bone: which line for the job, and which site for the line', 'Choose the line by what it has to do, then the site by what could go wrong in this patient. Each line below opens to its sites, landmarks, steps and checklist.', ['proc_cvc', 'proc_hd', 'proc_art', 'proc_pac', 'proc_io']],
    ['airway', 'Airway', 'The tube, the plan for this patient, the tracheostomy and the front of the neck', 'Intubation is one page that runs in the order you do it, with a buddy that works out the plan for one patient. The two surgical airways follow.', ['proc_rsi', 'rsi_buddy', 'proc_pdt', 'proc_cric']],
    ['pleura', 'Pleura', 'Fluid and air: the needle, the drain, the emergency, and what goes down the drain', 'Ultrasound chooses the site for fluid; the safe triangle is the default for air. Each page has its approaches side by side.', ['proc_thora', 'proc_ctube', 'proc_decomp', 'proc_ipc', 'proc_lytic']],
    ['bronch', 'Bronchoscopy', 'Looking, washing, sampling the airway and the nodes beside it', 'The route in, the lavage, the biopsy and the staging examination, each with what to check before and what to watch after.', ['proc_bronch', 'proc_bx', 'proc_ebus']],
    ['abdo', 'Abdomen and spine', 'Ascites and cerebrospinal fluid', 'Two needles where the landmarks are reliable and ultrasound makes them more so.', ['proc_para', 'proc_lp']],
    ['heart', 'Heart', 'Draining the pericardium, shocking and pacing', 'The procedures that cannot wait for someone else to arrive.', ['proc_peri', 'proc_cv', 'proc_tvp']],
    ['bedside', 'At the bedside', 'Turning the patient prone, and the apnoea test', 'Two team procedures in which the checklist does most of the work.', ['proc_prone', 'proc_apnea']]];
  const LINES_EXTRA = [
    { h: 'Which line for the job' },
    { table: { head: ['You need', 'Line', 'First site'], rows: [
      ['Vasopressors for more than a few hours, irritant drugs, no peripheral access, central venous saturation', 'Central venous catheter', 'Right internal jugular under ultrasound; subclavian if it will stay long and the lung and clotting allow'],
      ['Dialysis, continuous renal replacement, plasma exchange', 'Dialysis catheter', 'Right internal jugular, then femoral, then left internal jugular; not the subclavian'],
      ['Beat-to-beat pressure, frequent blood gases, a vasoactive drug being titrated', 'Arterial line', 'Radial; femoral in shock when the radial cannot be felt'],
      ['Pulmonary pressures, cardiac output or mixed venous saturation that will change what you do', 'Pulmonary artery catheter', 'Right internal jugular, through an introducer sheath'],
      ['Arrest or near-arrest with no vein', 'Intraosseous needle', 'Proximal humerus or proximal tibia; replace within a day'],
      ['Litres of fluid or blood, fast', 'Two large peripheral cannulas, or an introducer sheath', 'A triple-lumen catheter is long and narrow, and slow']] } },
    { h: 'The three central veins, side by side' }, { table: K.compare('proc_cvc') }];
  const short = (id) => (K.P[id] ? K.P[id].short : id === 'rsi_buddy' ? 'Intubation buddy' : id);
  const hubTopic = (hb) => ({ title: hb[1], short: hb[1], kicker: hb[2], hub: hb[0], blocks: [{ p: hb[3] }, { widget: 'prochub:' + hb[0], cls: 'full' }].concat(hb[0] === 'lines' ? LINES_EXTRA : [],
    [{ go: [['proc_start', 'Before you start', 'consent, time-out, local anaesthetic, bleeding risk']] }, { find: hb[4].map(short).join(' · ') }]) });

  if (K && K.topics) {
    const rec = K.P.proc_rsi; rec.links = rec.links.filter(l => l[0] !== 'rsi_start'); rec.links.unshift(['rsi_buddy', 'Intubation buddy', 'the plan for this patient']);
    const L = Object.assign({}, K.topics); L.proc_rsi = UNI; L.rsi_buddy = BUDDY;
    L.proc_start = Object.assign({}, K.topics.proc_start, { title: 'Before you start', short: 'Before you start', blocks: K.topics.proc_start.blocks.map(b => (b.widget === 'procdir' ? { widget: 'proccats', cls: 'full' } : b)) });
    HUBS.forEach(hb => { L['proc_g_' + hb[0]] = hubTopic(hb); });
    K.learnTopics = L;
    K.learnGroups = [{ title: 'Before you start', ids: ['proc_start'] }].concat(HUBS.map(hb => ({ title: hb[1], key: hb[0], hub: 'proc_g_' + hb[0], ids: ['proc_g_' + hb[0]].concat(hb[4]) })));
    K.learnCount = Object.keys(L).length; K.tree = true; K.HUBS = HUBS.map(hb => ({ key: hb[0], id: 'proc_g_' + hb[0], title: hb[1], kicker: hb[2], ids: hb[4] })); K.alias = ALIAS; K.short = short;
  }
  R.UNI = UNI; R.BUDDY = BUDDY; R.ALIAS = ALIAS;
})(typeof window !== 'undefined' ? window : globalThis);
