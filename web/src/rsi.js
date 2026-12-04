/* ------------------------------------------------------------------ rapid sequence intubation, part 1: the numbers and the tables
   PFT_RSI holds everything the RSI pages calculate or look up: body weights and drug doses, the MACOCHA score, the checks for a
   physiologically difficult airway, a teaching model of desaturation during apnoea, the sequence as a timeline, the induction agents
   and paralytics, the plan for a failed airway, the special situations, laryngoscopic views, capnography traces and the trials.
   Figures quoted from trials and guidelines carry their source in SRC. No DOM; node-testable. rsi2.js turns this into pages. */
(function (root) {
  'use strict';
  const R = {};
  const num = (v) => { if (typeof v === 'number') return v; const x = parseFloat(String(v === undefined || v === null ? '' : v).trim().replace(',', '.')); return isFinite(x) ? x : NaN; };
  const r1 = (x) => Math.round(x * 10) / 10;

  /* ================================================================== weights */
  R.num = num;
  /* Devine: 50 kg (men) or 45.5 kg (women) plus 2.3 kg for each inch over five feet; held at the five-foot value below that */
  R.ibw = (sex, cm) => { const inch = Math.max(0, num(cm) / 2.54 - 60); return (sex === 'f' ? 45.5 : 50) + 2.3 * inch; };
  R.weights = function (kg, cm, sex) {
    const w = num(kg), hgt = num(cm);
    if (!isFinite(w) || w < 30 || w > 300) return { error: 'Weight between 30 and 300 kg' };
    if (!isFinite(hgt) || hgt < 130 || hgt > 220) return { error: 'Height between 130 and 220 cm' };
    const ibw = R.ibw(sex, hgt), bmi = w / Math.pow(hgt / 100, 2), adj = w > ibw ? ibw + 0.4 * (w - ibw) : w;
    return { tbw: w, cm: hgt, sex: sex === 'f' ? 'f' : 'm', ibw: ibw, adj: adj, bmi: bmi, obese: bmi >= 30, severe: bmi >= 40 };
  };

  /* ================================================================== drugs
     lo/hi in mg/kg (mcg/kg where unit is mcg). basis: which weight when the patient is obese ('tbw', 'ibw', 'adj40' = adjusted
     weight only from a BMI of 40, 'adj30' = adjusted from 30). shock: the range commonly used when the patient is in shock. */
  R.DRUGS = [
    { id: 'eto', kind: 'ind', name: 'Etomidate', lo: 0.2, hi: 0.3, shock: [0.1, 0.2], unit: 'mg', conc: [2], basis: 'adj40', onset: [15, 45], dur: [3, 12] },
    { id: 'ket', kind: 'ind', name: 'Ketamine', lo: 1, hi: 2, shock: [0.5, 1], unit: 'mg', conc: [50, 10, 100], basis: 'adj40', onset: [30, 60], dur: [10, 20] },
    { id: 'pro', kind: 'ind', name: 'Propofol', lo: 1, hi: 2, shock: [0.5, 1], unit: 'mg', conc: [10], basis: 'adj30', onset: [15, 45], dur: [5, 10] },
    { id: 'mid', kind: 'ind', name: 'Midazolam', lo: 0.1, hi: 0.3, shock: [0.05, 0.1], unit: 'mg', conc: [5, 1], basis: 'adj40', onset: [60, 150], dur: [15, 30] },
    { id: 'roc', kind: 'nmb', name: 'Rocuronium', lo: 1.0, hi: 1.2, shock: [1.2, 1.2], unit: 'mg', conc: [10], basis: 'ibw', onset: [45, 60], dur: [45, 70] },
    { id: 'sux', kind: 'nmb', name: 'Succinylcholine', lo: 1.0, hi: 1.5, shock: [1.5, 1.5], unit: 'mg', conc: [20], basis: 'tbw', onset: [30, 60], dur: [6, 10] },
    { id: 'sug', kind: 'rev', name: 'Sugammadex, immediate reversal', lo: 16, hi: 16, unit: 'mg', conc: [100], basis: 'tbw' },
    { id: 'fen', kind: 'adj', name: 'Fentanyl, if the pressor response matters', lo: 1, hi: 3, unit: 'mcg', conc: [50], basis: 'adj40' }];
  R.drug = (id) => R.DRUGS.filter(d => d.id === id)[0] || null;
  R.basisWeight = (d, W) => (d.basis === 'tbw' ? W.tbw : d.basis === 'ibw' ? Math.min(W.tbw, W.ibw) : d.basis === 'adj30' ? (W.obese ? W.adj : W.tbw) : (W.severe ? W.adj : W.tbw));
  R.basisName = (d, W) => (d.basis === 'tbw' ? 'actual' : d.basis === 'ibw' ? (W.tbw > W.ibw ? 'ideal' : 'actual') : d.basis === 'adj30' ? (W.obese ? 'adjusted' : 'actual') : (W.severe ? 'adjusted' : 'actual'));
  /* one drug for one patient: the range in mg and in mL of the chosen strength, each rounded to something a syringe can give */
  R.dose = function (id, W, o) {
    const d = R.drug(id); if (!d || !W || W.error) return null; o = o || {};
    const range = o.shock && d.shock ? d.shock : [d.lo, d.hi], kg = R.basisWeight(d, W), conc = o.conc && d.conc.indexOf(o.conc) >= 0 ? o.conc : d.conc[0];
    const step = d.unit === 'mcg' ? 25 : d.id === 'mid' ? 1 : d.id === 'eto' ? 2 : 10, rnd = (x) => Math.max(step, Math.round(x / step) * step);
    /* sleep is rounded down and paralysis up: too much induction agent and too little paralytic are the errors that matter */
    const up = d.kind === 'nmb' || d.kind === 'rev', cut = (x) => Math.max(step, (up ? Math.ceil(x / step - 1e-9) : Math.floor(x / step + 1e-9)) * step);
    const hi = cut(range[1] * kg), lo = Math.min(hi, up ? cut(range[0] * kg) : rnd(range[0] * kg));
    return { id: id, name: d.name, unit: d.unit, kg: kg, basis: R.basisName(d, W), perKg: range, lo: lo, hi: hi, conc: conc, mlLo: r1(lo / conc), mlHi: r1(hi / conc), shock: !!(o.shock && d.shock) };
  };
  R.doses = (W, o) => (W && !W.error ? R.DRUGS.map(d => R.dose(d.id, W, Object.assign({}, o, { conc: d.id === 'ket' ? (o || {}).ketConc : undefined }))) : []);
  /* what else the weight and height decide: tube, depth at the teeth, the first tidal volume */
  R.tube = (W) => (!W || W.error ? null : { size: W.sex === 'f' ? '7.0–7.5' : '7.5–8.0', depth: W.sex === 'f' ? 21 : 23, vtLo: Math.round(6 * W.ibw / 10) * 10, vtHi: Math.round(8 * W.ibw / 10) * 10 });
  R.PUSH = [{ name: 'Phenylephrine', mix: '10 mg in 100 mL of saline', conc: '100 mcg/mL', dose: '50–200 mcg (0.5–2 mL) every 2–5 min', note: 'Pure vasoconstrictor; the heart rate may fall.' },
    { name: 'Epinephrine', mix: '1 mL of 0.1 mg/mL (the arrest syringe) into 9 mL of saline', conc: '10 mcg/mL', dose: '5–20 mcg (0.5–2 mL) every 2–5 min', note: 'Squeeze and inotropy; a tenfold error is easy, so label the syringe.' }];

  /* ================================================================== MACOCHA: how hard will the anatomy be */
  R.MACOCHA = [{ id: 'mall', pts: 5, label: 'Mallampati III or IV', group: 'Patient' }, { id: 'osa', pts: 2, label: 'Obstructive sleep apnoea', group: 'Patient' },
    { id: 'neck', pts: 1, label: 'Reduced movement of the cervical spine', group: 'Patient' }, { id: 'mouth', pts: 1, label: 'Mouth opening under 3 cm', group: 'Patient' },
    { id: 'coma', pts: 1, label: 'Coma', group: 'Illness' }, { id: 'hypox', pts: 1, label: 'Severe hypoxaemia, saturation under 80%', group: 'Illness' },
    { id: 'op', pts: 1, label: 'Operator is not an anaesthetist', group: 'Operator' }];
  R.macocha = function (on) { on = on || {}; const score = R.MACOCHA.reduce((n, m) => n + (on[m.id] ? m.pts : 0), 0); return { score: score, max: 12, hard: score >= 3 }; };

  /* ================================================================== the physiologically difficult airway */
  R.shockIndex = (hr, sbp) => { const a = num(hr), b = num(sbp); return isFinite(a) && isFinite(b) && b > 0 ? a / b : NaN; };
  R.PHYS = [
    { id: 'hypox', name: 'Hypoxaemia', test: 'Saturation under 93% on the support the patient is on now, or PaO2/FiO2 under 150', why: 'Shunt cannot be preoxygenated away, so the saturation falls within a minute of apnoea.',
      act: ['Preoxygenate with non-invasive ventilation, head up', 'Mask ventilation with a PEEP valve while the drugs work', 'The most experienced operator takes the first attempt', 'If agitated: ketamine first, then preoxygenate, then paralyse'] },
    { id: 'shock', name: 'Hypotension', test: 'Systolic under 90 mm Hg, a vasopressor running, or a shock index (heart rate ÷ systolic) above 0.8', why: 'Induction removes sympathetic drive and positive pressure cuts venous return.',
      act: ['Vasopressor attached and running before induction', 'Fluid only if you expect it to raise the output', 'Etomidate, or ketamine, at a reduced dose; not propofol', 'A push-dose syringe labelled and in a hand'] },
    { id: 'acid', name: 'Severe metabolic acidosis', test: 'pH under 7.2 held up by a very high minute ventilation', why: 'The breathing is the compensation. A minute of apnoea, then an ordinary ventilator rate, lets the pH fall further.',
      act: ['Treat the cause and try to avoid the tube', 'If you must: the shortest apnoea you can manage', 'Set the ventilator to the minute ventilation the patient had', 'Blood gas within fifteen minutes'] },
    { id: 'rv', name: 'Right-ventricular failure', test: 'Pulmonary hypertension, a large pulmonary embolism, a dilated right ventricle on echo', why: 'Hypoxaemia, hypercapnia and positive pressure all raise the load on a ventricle that cannot take it.',
      act: ['Avoid intubation if there is another way', 'Norepinephrine running first; no fluid bolus into a distended ventricle', 'Inhaled pulmonary vasodilator before induction if you have one', 'Etomidate; low PEEP and low mean airway pressure afterwards'] }];
  /* which of the four apply, from what is typed; a blank is not counted */
  R.phys = function (v) {
    v = v || {}; const spo2 = num(v.spo2), sbp = num(v.sbp), hr = num(v.hr), ph = num(v.ph), si = R.shockIndex(hr, sbp), out = [];
    if ((isFinite(spo2) && spo2 < 93) || v.pf) out.push('hypox');
    if ((isFinite(sbp) && sbp < 90) || (isFinite(si) && si > 0.8) || v.pressor) out.push('shock');
    if (isFinite(ph) && ph < 7.2) out.push('acid');
    if (v.rv) out.push('rv');
    return { flags: out, si: si, siHigh: isFinite(si) && si > 0.8, siArrest: isFinite(si) && si > 0.9 };
  };

  /* ================================================================== desaturation during apnoea: a teaching model
     The lung is one bag of oxygen. During apnoea the body draws vo2 mL/min out of it and nothing is put back. Alveolar PO2 follows
     the fraction left; end-capillary blood equilibrates with it (Severinghaus); a shunted fraction s of the output bypasses the lung
     at mixed venous content (arterio-venous difference held at 5 mL/dL); arterial saturation is read back from the mixed content. */
  R.sat = (po2) => { if (!(po2 > 0)) return 0; const x = po2 * po2 * po2 + 150 * po2; return x / (x + 23400); };
  R.DESAT = { hb: 12, avd: 5, pb: 713 };
  const content = (po2) => 1.34 * R.DESAT.hb * R.sat(po2) + 0.003 * po2;
  const po2For = (c) => { let lo = 0.5, hi = 760; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (content(m) < c) lo = m; else hi = m; } return (lo + hi) / 2; };
  R.desat = function (p) {
    const frc = Math.max(300, num(p.frc) * 1000), vo2 = Math.max(100, num(p.vo2)), s = Math.min(0.6, Math.max(0, num(p.shunt) / 100)), f0 = Math.min(0.95, Math.max(0.1, num(p.eto2) / 100));
    const pts = []; let t90 = null, t70 = null;
    for (let t = 0; t <= 600; t += 5) {
      const fa = Math.max(0, f0 - vo2 * (t / 60) / frc), pA = R.DESAT.pb * fa, ca = Math.max(0.5, content(pA) - s / (1 - s) * R.DESAT.avd), sa = 100 * R.sat(po2For(ca));
      pts.push({ t: t, sa: sa, pa: pA });
      if (t90 === null && sa < 90) t90 = t; if (t70 === null && sa < 70) t70 = t;
    }
    return { pts: pts, start: pts[0].sa, t90: t90, t70: t70, cliff: t90 !== null && t70 !== null ? t70 - t90 : null, store: Math.round(frc * f0) };
  };
  R.DESAT_PRESETS = [
    { id: 'healthy', name: 'Healthy adult', frc: 2.45, vo2: 245, shunt: 5, eto2: 90 },
    { id: 'ill', name: 'Moderately ill', frc: 2.1, vo2: 300, shunt: 10, eto2: 85 },
    { id: 'obese', name: 'Obese, 127 kg', frc: 1.35, vo2: 355, shunt: 10, eto2: 90 },
    { id: 'pna', name: 'Pneumonia', frc: 1.8, vo2: 320, shunt: 25, eto2: 85 },
    { id: 'ards', name: 'Severe ARDS', frc: 1.1, vo2: 350, shunt: 35, eto2: 80 }];

  /* ================================================================== the sequence */
  R.TIMELINE = [
    { id: 'decide', at: '−15 min', name: 'Decide and size it up', aim: 'Is the tube needed now, and what will make this one dangerous?',
      todo: ['Say the indication in one sentence', 'Anatomy: mouth, neck, jaw, MACOCHA', 'Physiology: oxygen, pressure, acid, right heart', 'Could this be avoided, delayed or done awake?', 'Call the help you will want before you want it'],
      trap: 'Waiting until the patient is exhausted. The preoxygenation you could have had is gone.' },
    { id: 'resus', at: '−10 min', name: 'Resuscitate', aim: 'Make the patient fit to lose their own breathing and their sympathetic drive.',
      todo: ['Two working lines', 'Vasopressor attached and running if the pressure is soft', 'Fluid only if you believe it will raise the output', 'Fix what takes minutes: pneumothorax, tamponade, bronchospasm, potassium'],
      trap: 'Treating intubation as the resuscitation. In shock it is the most dangerous thing you will do today.' },
    { id: 'prep', at: '−5 min', name: 'Position, kit, people', aim: 'Everything in reach, everyone with a job, the plan said aloud.',
      todo: ['Head up; ear level with the sternal notch; bed at your xiphoid', 'Two suctions on. Video laryngoscope, spare blade, tube with stylet, a size smaller, bougie', 'Supraglottic airway and scalpel in the room', 'Capnography connected and showing a line', 'Drugs drawn and labelled, pressor included', 'Roles: tube, drugs, assistant, one person watching the monitor and the clock', 'Plans A to D aloud'],
      trap: 'Finding the capnograph after the tube is in.' },
    { id: 'preox', at: '−3 min', name: 'Preoxygenate', aim: 'Fill the lung with oxygen: it is the only reserve the patient will have.',
      todo: ['Non-invasive ventilation, FiO2 1.0, if the patient is hypoxaemic and can take it', 'Otherwise a tight-fitting mask at flush-rate oxygen, or high-flow nasal oxygen', 'Three minutes of quiet breathing, or eight deep breaths', 'Nasal cannula at 15 L/min stays on throughout', 'Fighting the mask: ketamine first, then oxygen, then paralyse'],
      trap: 'A non-rebreather at 15 L/min. It delivers far less than 100%.' },
    { id: 'induce', at: '0', name: 'Induce and paralyse', aim: 'One drug to sleep, one to stop moving, back to back.',
      todo: ['Induction agent at the dose you decided', 'Paralytic straight after it, full dose', 'Flush. Say the time aloud', 'Hand on the pressor'],
      trap: 'A timid dose of paralytic. The patient is harder to intubate and is still not breathing.' },
    { id: 'apnoea', at: '+0 to 1 min', name: 'The minute of apnoea', aim: 'Keep oxygen going in while the drugs take effect.',
      todo: ['Jaw thrust, two-handed mask seal', 'Gentle breaths through a PEEP valve, about ten a minute', 'Hold off only if the patient is vomiting or bleeding into the airway', 'Wait 45 to 60 seconds; longer if the circulation is slow'],
      trap: 'Starting laryngoscopy while the jaw is still tight.' },
    { id: 'scope', at: '+1 to 2 min', name: 'Laryngoscopy and tube', aim: 'The first attempt is the best attempt.',
      todo: ['Suction first', 'Blade down the midline: uvula, epiglottis, then lift', 'Tube from the right corner of the mouth; watch the cuff pass the cords', 'Stylet out, cuff up', 'Saturation falling through 93%: stop and reoxygenate'],
      trap: 'Persisting. Three attempts at most, and something changes each time.' },
    { id: 'confirm', at: '+2 min', name: 'Confirm', aim: 'Carbon dioxide, breath after breath.',
      todo: ['A capnography wave that rises and falls with each breath', 'The same or bigger over seven breaths', 'Operator and assistant both say it aloud', 'No sustained trace: the tube comes out', 'Then listen, note the depth at the teeth, and tie it in'],
      trap: 'Trusting misting, chest rise or a stethoscope.' },
    { id: 'after', at: '+2 to 15 min', name: 'The first ten minutes', aim: 'The paralytic outlasts the sleep. Do not leave an awake patient paralysed.',
      todo: ['Sedation and analgesia running now', 'Pressure every minute; treat a fall as it starts', 'Ventilator: 6–8 mL/kg of predicted weight, a rate that matches what the patient needed', 'Film, blood gas, gastric tube, head up 30°', 'Write down the view, the blade, the attempts and the depth'],
      trap: 'Walking away once the tube is in.' }];

  /* ================================================================== induction agents and paralytics */
  R.AGENTS = {
    ind: [
      { id: 'eto', name: 'Etomidate', dose: '0.2–0.3 mg/kg', pressure: 'Least effect on blood pressure', pick: 'The default in shock and when you do not know.',
        how: ['Works at the GABA receptor', 'Asleep in 15–45 seconds, for 3–12 minutes', 'No analgesia'],
        good: ['Blood pressure barely moves', 'Lowers intracranial pressure while keeping cerebral perfusion', 'Less cardiovascular collapse than ketamine in the largest trial (17.0% against 22.1%)'],
        bad: ['Blocks cortisol synthesis for a day or more after one dose', 'No difference in death by day 28 against ketamine (29.1% against 28.1%)', 'Myoclonus', 'Pain on injection, nausea'],
        note: 'Do not give hydrocortisone to make up for it: the SCCM guideline suggests against.' },
      { id: 'ket', name: 'Ketamine', dose: '1–2 mg/kg', pressure: 'Usually up; can fall in exhausted shock', pick: 'Bronchospasm, and the agitated patient who needs oxygen before paralysis.',
        how: ['Blocks the NMDA receptor: dissociation, with breathing and airway reflexes kept if given slowly', 'Asleep in 30–60 seconds, for 10–20 minutes', 'Analgesic'],
        good: ['Bronchodilator', 'Releases catecholamines: pressure and heart rate usually rise', 'Lets you preoxygenate a patient who was fighting the mask', 'The only induction agent that treats pain'],
        bad: ['More cardiovascular collapse than etomidate in the largest trial (22.1% against 17.0%)', 'A direct myocardial depressant when the catecholamines are spent', 'Secretions, laryngospasm rarely, emergence reactions', 'Tachycardia and hypertension: care in ischaemia and dissection'],
        note: 'The old worry about intracranial pressure does not hold in a ventilated, sedated patient.' },
      { id: 'pro', name: 'Propofol', dose: '1–2 mg/kg; 0.5–1 mg/kg if frail', pressure: 'Falls, often a lot', pick: 'The hypertensive patient with a good heart: status epilepticus, a head bleed with a high pressure.',
        how: ['Works at the GABA receptor', 'Asleep in 15–45 seconds, for 5–10 minutes', 'No analgesia'],
        good: ['Best intubating conditions; blunts airway reflexes', 'Anticonvulsant', 'Bronchodilates', 'Lowers intracranial pressure'],
        bad: ['Vasodilation and myocardial depression', 'Linked to hypotension in observational studies of emergency intubation; never tested in a trial there', 'Pain on injection'],
        note: 'If you reach for it in a sick patient, halve the dose and have the pressor running.' },
      { id: 'mid', name: 'Midazolam', dose: '0.1–0.3 mg/kg', pressure: 'Falls at induction doses', pick: 'When nothing else is to hand.',
        how: ['A benzodiazepine', 'Slow: 60–150 seconds to work, 15–30 minutes to wear off', 'Amnesia, no analgesia'],
        good: ['Anticonvulsant', 'Amnesia'],
        bad: ['Slow onset makes the sequence anything but rapid', 'Usually underdosed, so the patient is paralysed and aware', 'Hypotension at a full dose'],
        note: 'Better kept for sedation after the tube.' }],
    nmb: [
      { id: 'roc', name: 'Rocuronium', dose: '1.0–1.2 mg/kg', pressure: 'None', pick: 'Whenever succinylcholine is in doubt, and by many as the default.',
        how: ['Competes with acetylcholine at the motor end-plate; no fasciculation', 'Intubating conditions in 45–60 seconds at 1.2 mg/kg', 'Lasts 45–70 minutes, longer in liver disease and the elderly'],
        good: ['No contraindication other than allergy', 'No rise in potassium', 'Slower desaturation than after succinylcholine, which burns oxygen fasciculating', 'Reversible within minutes by sugammadex 16 mg/kg'],
        bad: ['Outlasts every induction agent: start sedation at once', 'No neurological examination for an hour', 'Slower at lower doses: 0.6 mg/kg is not a rapid-sequence dose'],
        note: 'Sugammadex reverses the paralysis, not the induction agent and not the swollen airway.' },
      { id: 'sux', name: 'Succinylcholine', dose: '1.0–1.5 mg/kg of actual weight', pressure: 'None; bradycardia with a second dose', pick: 'When you want the paralysis gone in ten minutes: a neurological examination, status epilepticus.',
        how: ['Depolarises the end-plate: fasciculation, then paralysis', 'Intubating conditions in 30–60 seconds', 'Gone in 6–10 minutes, broken down by plasma cholinesterase'],
        good: ['Fastest onset', 'Short: the examination comes back'],
        bad: ['Potassium rises about 0.5 mEq/L in anyone, and dangerously after burns, crush or denervation', 'Malignant hyperthermia trigger', 'Fasciculation raises oxygen consumption', 'Lasts hours with cholinesterase deficiency'],
        note: 'Its brevity is not a rescue: a patient who cannot be oxygenated desaturates long before the drug wears off.' }] };
  R.SUX_NO = ['Potassium already high, or ECG changes of hyperkalaemia', 'Burns, crush injury or major trauma more than a day or two old', 'Stroke, spinal cord injury or other denervation more than three days old', 'Guillain–Barré, muscular dystrophy and other neuromuscular disease', 'Weeks of immobility in an ICU bed', 'Malignant hyperthermia in the patient or the family', 'Known plasma cholinesterase deficiency'];
  /* the awake-and-paralysed window: minutes between the induction agent wearing off and the paralytic wearing off */
  R.gap = function (ind, nmb) { const a = R.drug(ind), b = R.drug(nmb); if (!a || !b || a.kind !== 'ind' || b.kind !== 'nmb') return null;
    return { sleep: a.dur, block: b.dur, from: a.dur[0], to: b.dur[1], gap: Math.max(0, b.dur[1] - a.dur[0]), exposed: b.dur[1] > a.dur[0] + 5 }; };

  /* ================================================================== when the tube does not go in */
  R.PLANS = [
    { id: 'A', name: 'Plan A: laryngoscopy', limit: 3, aim: 'A tube in the trachea within three attempts.',
      todo: ['An attempt is a blade past the teeth', 'Between attempts: mask ventilate back above 95%', 'Change something every time: position, blade, bougie, operator, external pressure on the larynx', 'A fourth attempt only by someone more expert'],
      fail: 'Say it aloud: “failed intubation”. Stop trying to intubate and start trying to oxygenate.' },
    { id: 'B', name: 'Plans B and C: rescue oxygenation', limit: 3, aim: 'Oxygen in by any upper airway route.',
      todo: ['Second-generation supraglottic airway, or a two-person face mask with oral and nasal airways', 'Up to three tries at each, changing size or type or operator', 'Open the front-of-neck set now, whatever happens next', 'Full paralysis if it has worn off'],
      fail: 'Say it aloud: “cannot intubate, cannot oxygenate”. Move to the neck without another attempt from above.' },
    { id: 'S', name: 'Oxygenating: stop and think', limit: 0, aim: 'The emergency is over for the moment. Choose the next step deliberately.',
      todo: ['Wait for an expert', 'Intubate through the supraglottic airway with a bronchoscope, one attempt', 'Front-of-neck airway while the saturation is good', 'Waking the patient is rarely an option in the ICU'],
      fail: '' },
    { id: 'D', name: 'Plan D: front of neck', limit: 0, aim: 'A cuffed tube through the cricothyroid membrane.',
      todo: ['Neck extended; keep oxygen going from above', 'Check the oxygen supply and the circuit are not the problem', 'Scalpel, bougie, 6.0 cuffed tube', 'Transverse stab through the membrane; turn the blade; bougie along it; tube over the bougie', 'Cannot feel the membrane: long vertical incision first'],
      fail: '' }];

  /* ================================================================== special situations */
  R.SITS = [
    { id: 'shock', name: 'Shock', rows: [['Before', 'Vasopressor running. Fluid only if it will raise the output. Push-dose syringe in a hand.'], ['Oxygen', 'As usual; positive pressure will cost some venous return.'], ['Drugs', 'Etomidate, or ketamine, at about half the usual dose. Full-dose paralytic, and wait longer for it: the circulation is slow.'], ['After', 'Modest tidal volume and PEEP at first. Sedation in small steps.']], trap: 'Propofol, and a normal dose of anything.' },
    { id: 'hypox', name: 'Severe hypoxaemia', rows: [['Before', 'Most experienced operator. Consider keeping the patient breathing: an awake technique.'], ['Oxygen', 'Non-invasive ventilation with PEEP, sitting up. Mask ventilation through a PEEP valve while the drugs work. Nasal oxygen left on.'], ['Drugs', 'Ketamine first if agitation is stopping preoxygenation. Rocuronium: no fasciculation.'], ['After', 'Recruit and set PEEP early. Expect the saturation to lag the tube by a minute.']], trap: 'Believing a saturation of 95% on 100% oxygen is a reserve. It is the top of a cliff.' },
    { id: 'acid', name: 'Severe metabolic acidosis', rows: [['Before', 'Treat the cause. Non-invasive support may buy the time.'], ['Oxygen', 'Keep the patient breathing as long as possible.'], ['Drugs', 'The fastest sequence you have. Some keep spontaneous breathing with ketamine alone.'], ['After', 'Match the minute ventilation the patient was generating: a high rate and a generous tidal volume. Gas at fifteen minutes.']], trap: 'A ventilator set to 14 breaths a minute for a patient who was taking 35.' },
    { id: 'rv', name: 'Right-heart failure, pulmonary hypertension, large embolism', rows: [['Before', 'Avoid the tube if you can. Norepinephrine running; vasopressin spares the pulmonary circulation. No fluid bolus into a distended ventricle. Tamponade: drain it first.'], ['Oxygen', 'Never let the saturation or the carbon dioxide slip. Inhaled nitric oxide or epoprostenol through the circuit if available.'], ['Drugs', 'Etomidate. An awake bronchoscopic intubation is a real option.'], ['After', 'Lowest PEEP and mean airway pressure that oxygenate. Avoid hypercapnia.']], trap: 'Inducing first and starting the vasopressor when the pressure falls.' },
    { id: 'icp', name: 'Raised intracranial pressure', rows: [['Before', 'Head up 30°, neck straight. Record the neurological examination. Keep the pressure up: hypotension harms more than the laryngoscope.'], ['Oxygen', 'As usual; avoid hypercapnia during apnoea.'], ['Drugs', 'Etomidate, or ketamine. Fentanyl 1–3 mcg/kg three minutes before if the pressure can stand it. Either paralytic; succinylcholine if you need the examination back.'], ['After', 'PaCO2 35–40 mm Hg. Hyperventilate only for a herniating brain. Sedate well before suctioning.']], trap: 'Light anaesthesia. Coughing on the tube is the highest intracranial pressure of the day.' },
    { id: 'asthma', name: 'Severe asthma and COPD', rows: [['Before', 'Exhaust non-invasive ventilation and bronchodilators first. Fluid: these patients are dry and about to lose venous return.'], ['Oxygen', 'Sitting up, non-invasive ventilation.'], ['Drugs', 'Ketamine. Either paralytic. A large tube, 8.0 if it will pass.'], ['After', 'Slow rate, long expiratory time, 6–8 mL/kg, accept a high carbon dioxide. Deep sedation.']], trap: 'Hypotension after the tube is breath stacking until proved otherwise: disconnect the circuit and let the chest empty.' },
    { id: 'obese', name: 'Obesity', rows: [['Before', 'Ramp until the ear is level with the sternal notch. Two-person mask technique planned. Supraglottic airway out.'], ['Oxygen', 'Non-invasive ventilation, head up. Expect about three minutes of safe apnoea at best.'], ['Drugs', 'Succinylcholine by actual weight; rocuronium by ideal weight; induction agents by adjusted weight when the BMI is 40 or more.'], ['After', 'PEEP from the start. Tidal volume by height, not weight.']], trap: 'Laying the patient flat.' },
    { id: 'preg', name: 'Pregnancy', rows: [['Before', 'Call obstetrics and anaesthesia. Displace the uterus to the left after 20 weeks.'], ['Oxygen', 'Less reserve and more demand: desaturation is fast.'], ['Drugs', 'Usual agents and doses. A smaller tube, 6.0–7.0: the airway is swollen and bleeds.'], ['After', 'PaCO2 near 30 mm Hg is normal in pregnancy. Avoid hyperoxia and alkalosis.']], trap: 'Treating her as a standard adult airway. Failed intubation is several times more common.' },
    { id: 'gi', name: 'Vomiting or bleeding into the airway', rows: [['Before', 'Head up. Two large-bore suctions. Empty the stomach by tube first if it can be done safely.'], ['Oxygen', 'Weigh mask ventilation against what it will push down.'], ['Drugs', 'Usual agents; be quick.'], ['After', 'Suction the tube before the first breaths if you saw soiling. Bronchoscopy if the airway pressures are high.']], trap: 'One suction, which then blocks.' },
    { id: 'nm', name: 'Neuromuscular disease and hyperkalaemia risk', rows: [['Before', 'Ask how long the patient has been weak or in bed, and look at the potassium.'], ['Oxygen', 'As usual; these patients fail by fatigue, so do not wait for the gas.'], ['Drugs', 'Rocuronium, not succinylcholine, in denervation, Guillain–Barré, burns or crush after the first day or two, and long immobility. Myasthenia: sensitive to rocuronium, so use about half; resistant to succinylcholine.'], ['After', 'Expect a long wean. Record what you gave.']], trap: 'Succinylcholine in a patient who has been in an ICU bed for three weeks.' },
    { id: 'obstruct', name: 'Upper airway obstruction', rows: [['Before', 'Angioedema, epiglottitis, tumour, deep neck infection. Anaesthesia and ENT in the room. Neck marked, scalpel open.'], ['Oxygen', 'Sitting up, humidified high-flow oxygen. Do not lie the patient down.'], ['Drugs', 'Do not paralyse. Topical anaesthesia and an awake nasal bronchoscopic intubation.'], ['After', 'A leak test and steroids before the tube comes out again.']], trap: 'Taking away breathing you cannot replace.' },
    { id: 'arrest', name: 'Cardiac arrest', rows: [['Before', 'A mask or a supraglottic airway is enough to start. Compressions do not stop for the tube.'], ['Oxygen', 'Bag ventilation at ten breaths a minute.'], ['Drugs', 'None are needed.'], ['After', 'Capnography still decides where the tube is: a low but regular wave is a tracheal tube in a low-flow state.']], trap: 'Assuming a flat trace is “just the arrest”.' }];

  /* ================================================================== the view at laryngoscopy (Cormack and Lehane) */
  R.GRADES = [{ g: '1', name: 'All of the glottis', seen: 'Both cords, front to back', act: 'Pass the tube.' }, { g: '2', name: 'Part of the glottis', seen: 'The back of the cords, or only the arytenoids', act: 'External pressure on the larynx; stylet or bougie.' },
    { g: '3', name: 'Epiglottis only', seen: 'No part of the glottis', act: 'Bougie under the epiglottis; change the blade or the position.' }, { g: '4', name: 'Nothing recognisable', seen: 'Neither glottis nor epiglottis', act: 'Come out, oxygenate, change the plan.' }];

  /* ================================================================== capnography after the tube: four traces and what each means */
  R.CAPNO = [
    { id: 'trachea', name: 'Tracheal', amp: [36, 37, 36, 38, 37, 37, 38, 37], verdict: 'v0', head: 'Sustained exhaled carbon dioxide', text: 'Rises on every exhalation, falls on every inspiration, and is as tall at the seventh breath as at the first. The tube is in the airway.' },
    { id: 'oesoph', name: 'Oesophageal', amp: [18, 12, 7, 4, 2, 1, 0, 0], verdict: 'v2', head: 'Not sustained: take the tube out', text: 'Gas from the stomach gives a few shrinking waves. A trace that fades over the first breaths is an oesophageal tube.' },
    { id: 'arrest', name: 'Tracheal, in cardiac arrest', amp: [11, 12, 11, 12, 12, 11, 12, 12], verdict: 'v1', head: 'Sustained, but low', text: 'A small regular wave more than 7.5 mm Hg above the baseline. The tube is in the trachea; the low value is the low output.' },
    { id: 'flat', name: 'Flat', amp: [0, 0, 0, 0, 0, 0, 0, 0], verdict: 'v2', head: 'No trace: take the tube out', text: 'A flat line is an oesophageal tube until proved otherwise, in an arrest as much as at any other time. Check that the capnograph is connected, then act.' }];
  /* the four tests of the consensus guideline, applied to a trace's peak values (mm Hg) */
  R.sustained = function (amp) { const rises = amp.every(a => a > 0), steady = amp.length >= 7 && amp[amp.length - 1] >= amp[0] * 0.9, tall = Math.min.apply(null, amp) > 7.5; return { rises: rises, steady: steady, tall: tall, ok: rises && steady && tall }; };

  /* ================================================================== the trials */
  R.STEPS = [['all', 'All'], ['oxygen', 'Oxygen'], ['pressure', 'Pressure'], ['drugs', 'Drugs'], ['tube', 'The tube'], ['risk', 'The risk']];
  R.TRIALS = [
    { id: 'preoxi', step: 'oxygen', name: 'PREOXI', year: 2024, n: 1301, where: '24 emergency departments and ICUs', q: 'Preoxygenate with non-invasive ventilation or an oxygen mask?', a: ['Non-invasive ventilation', 9.1], b: ['Oxygen mask', 18.5], out: 'Saturation under 85% during intubation', low: true, take: 'Non-invasive ventilation halves hypoxaemia. Cardiac arrest 0.2% against 1.1%.' },
    { id: 'florali2', step: 'oxygen', name: 'FLORALI-2', year: 2019, n: 313, where: '28 French ICUs', q: 'Non-invasive ventilation or high-flow nasal oxygen?', a: ['Non-invasive ventilation', 23], b: ['High-flow nasal oxygen', 27], out: 'Saturation under 80%', low: true, take: 'No difference overall. In those with a PaO2/FiO2 of 200 or less: 24% against 35%.' },
    { id: 'prevent', step: 'oxygen', name: 'PreVent', year: 2019, n: 401, where: '7 ICUs', q: 'Mask ventilation between induction and laryngoscopy, or none?', a: ['Mask ventilation', 10.9], b: ['No ventilation', 22.8], out: 'Saturation under 80%', low: true, take: 'Ventilating halves severe hypoxaemia. Aspiration was no more common: 2.5% against 4.0%.' },
    { id: 'apnoeic', step: 'oxygen', name: 'FELLOW and ENDAO', year: 2016, n: 356, where: 'ICU and emergency department', q: 'Nasal cannula at 15 L/min during laryngoscopy, or nothing?', out: 'Lowest saturation', take: 'No effect in either trial. Cheap and harmless, but not a substitute for positive pressure.' },
    { id: 'ramp', step: 'oxygen', name: 'Ramped or sniffing', year: 2017, n: 260, where: '4 ICUs', q: 'Bed head up 25° or flat with the head raised?', a: ['Ramped', 76.2], b: ['Sniffing', 85.4], out: 'Intubated at the first attempt', take: 'Ramping did not improve the lowest saturation (93% against 92%) and gave a worse view. Raise the head as well as the bed.' },
    { id: 'dsi', step: 'oxygen', name: 'Delayed sequence', year: 2015, n: 62, where: 'Observational', q: 'Ketamine to allow preoxygenation in patients fighting the mask', a: ['After ketamine', 98.8], b: ['Before', 89.9], out: 'Saturation before the paralytic', take: 'Sedation for the procedure of preoxygenation. No trial yet.' },
    { id: 'prepare2', step: 'pressure', name: 'PrePARE and PREPARE II', year: 2022, n: 1065, where: '11 ICUs', q: 'A 500 mL fluid bolus before induction, or none?', a: ['Fluid bolus', 21.0], b: ['No bolus', 18.2], out: 'Cardiovascular collapse', low: true, take: 'A routine bolus prevents nothing. Give fluid for a reason.' },
    { id: 'rsi', step: 'drugs', name: 'RSI', year: 2025, n: 2365, where: '14 emergency departments and ICUs', q: 'Ketamine or etomidate?', a: ['Ketamine', 22.1], b: ['Etomidate', 17.0], out: 'Cardiovascular collapse during intubation', low: true, take: 'Death in hospital by day 28 was the same: 28.1% against 29.1%. Collapse was commoner with ketamine.' },
    { id: 'evk', step: 'drugs', name: 'EvK', year: 2022, n: 801, where: 'One centre', q: 'Etomidate or ketamine?', a: ['Ketamine', 85.1], b: ['Etomidate', 77.3], out: 'Alive at day 7', take: 'The difference had gone by day 28 (66.8% against 64.1%) and was not repeated in the larger trial.' },
    { id: 'ketased', step: 'drugs', name: 'KETASED', year: 2009, n: 469, where: 'French emergency services', q: 'Etomidate or ketamine?', out: 'Worst organ-failure score in three days', take: 'No difference: 10.3 against 9.6. Adrenal suppression was commoner after etomidate.' },
    { id: 'curasmur', step: 'drugs', name: 'CURASMUR', year: 2019, n: 1248, where: 'Out of hospital, France', q: 'Rocuronium 1.2 mg/kg or succinylcholine 1 mg/kg?', a: ['Rocuronium', 74.6], b: ['Succinylcholine', 79.4], out: 'Intubated at the first attempt', take: 'Non-inferiority was not shown. In hospital registries the two are level (87.5% against 87.0%).' },
    { id: 'device', step: 'tube', name: 'DEVICE', year: 2023, n: 1417, where: '17 emergency departments and ICUs', q: 'Video or direct laryngoscope?', a: ['Video', 85.1], b: ['Direct', 70.8], out: 'Intubated at the first attempt', take: 'Video first, for everyone. Nine in ten operators were residents or fellows.' },
    { id: 'styleto', step: 'tube', name: 'STYLETO', year: 2021, n: 999, where: '32 French ICUs', q: 'A stylet in the tube, or the tube alone?', a: ['Stylet', 78.2], b: ['Tube alone', 71.5], out: 'Intubated at the first attempt', take: 'Never the tube alone.' },
    { id: 'bougie', step: 'tube', name: 'BOUGIE', year: 2021, n: 1102, where: '15 emergency departments and ICUs', q: 'Bougie or styletted tube?', a: ['Bougie', 80.4], b: ['Stylet', 83.0], out: 'Intubated at the first attempt', take: 'No difference. Either; the bougie earns its place when the view is poor.' },
    { id: 'beam', step: 'tube', name: 'BEAM', year: 2018, n: 757, where: 'One emergency department', q: 'Bougie or styletted tube?', a: ['Bougie', 98], b: ['Stylet', 87], out: 'Intubated at the first attempt', take: 'A department that used the bougie daily. Not repeated across fifteen sites.' },
    { id: 'iris', step: 'tube', name: 'IRIS', year: 2019, n: 3472, where: 'Operating theatres, France', q: 'Cricoid pressure or a sham?', a: ['Cricoid pressure', 0.6], b: ['Sham', 0.5], out: 'Pulmonary aspiration', low: true, take: 'No fewer aspirations with pressure on, and a worse view. Too small to prove the two equal. Not routine; let go if it is in the way.' },
    { id: 'intube', step: 'risk', name: 'INTUBE', year: 2021, n: 2964, where: '197 sites, 29 countries; observational', q: 'How often does emergency intubation go wrong?', out: 'A major adverse event', take: '45.2% had at least one: cardiovascular instability in 42.6%, severe hypoxaemia in 9.3%, cardiac arrest in 3.1%.' }];
  R.ONGOING = ['Hyperangulated or standard-shaped video blade (ANGLE, 28 sites in the United States)', 'Sedation alone or sedation with a paralytic (INSPIRE)', 'A norepinephrine infusion started before induction'];
  R.trials = (step) => R.TRIALS.filter(t => !step || step === 'all' || t.step === step);

  /* ================================================================== sources */
  R.SRC = {
    sccm: 'Acquisto NM, Mosier JM, Bittner EA, et al. Society of Critical Care Medicine clinical practice guidelines for rapid sequence intubation in the critically ill adult patient. Crit Care Med 2023;51:1411–30.',
    rev: 'DeMasi SC, Casey JD, Semler MW. Evidence-based emergency tracheal intubation. Am J Respir Crit Care Med 2025;211:1156–64.',
    das18: 'Higgs A, McGrath BA, Goddard C, et al. Guidelines for the management of tracheal intubation in critically ill adults. Br J Anaesth 2018;120:323–52.',
    das25: 'Ahmad I, El-Boghdadly K, Iliff H, et al. Difficult Airway Society 2025 guidelines for management of unanticipated difficult tracheal intubation in adults. Br J Anaesth 2025;136:283–307.',
    intube: 'Russotto V, Myatra SN, Laffey JG, et al. Intubation practices and adverse peri-intubation events in critically ill patients from 29 countries (INTUBE). JAMA 2021;325:1164–72.',
    macocha: 'De Jong A, Molinari N, Terzi N, et al. Early identification of patients at risk for difficult intubation in the intensive care unit: development and validation of the MACOCHA score. Am J Respir Crit Care Med 2013;187:832–9.',
    sam: 'Kornas RL, Owyang CG, Sakles JC, Foley LJ, Mosier JM. Evaluation and management of the physiologically difficult airway: consensus recommendations from Society for Airway Management. Anesth Analg 2021;132:395–405.',
    mosier: 'Mosier JM, Joshi R, Hypes C, Pacheco G, Valenzuela T, Sakles JC. The physiologically difficult airway. West J Emerg Med 2015;16:1109–17.',
    heffner12: 'Heffner AC, Swords DS, Nussbaum ML, Kline JA, Jones AE. Predictors of the complication of postintubation hypotension during emergency airway management. J Crit Care 2012;27:587–93.',
    heffner13: 'Heffner AC, Swords DS, Neale MN, Jones AE. Incidence and factors associated with cardiac arrest complicating emergency airway management. Resuscitation 2013;84:1500–4.',
    preoxi: 'Gibbs KW, Semler MW, Driver BE, et al. Noninvasive ventilation for preoxygenation during emergency intubation (PREOXI). N Engl J Med 2024;390:2165–77.',
    prevent: 'Casey JD, Janz DR, Russell DW, et al. Bag-mask ventilation during tracheal intubation of critically ill adults (PreVent). N Engl J Med 2019;380:811–21.',
    florali2: 'Frat JP, Ricard JD, Quenot JP, et al. Non-invasive ventilation versus high-flow nasal cannula oxygen therapy with apnoeic oxygenation for preoxygenation before intubation (FLORALI-2). Lancet Respir Med 2019;7:303–12.',
    ramp: 'Semler MW, Janz DR, Russell DW, et al. A multicenter, randomized trial of ramped position vs sniffing position during endotracheal intubation of critically ill adults. Chest 2017;152:712–22.',
    fellow: 'Semler MW, Janz DR, Lentz RJ, et al. Randomized trial of apneic oxygenation during endotracheal intubation of the critically ill (FELLOW). Am J Respir Crit Care Med 2016;193:273–80.',
    endao: 'Caputo N, Azan B, Domingues R, et al. Emergency department use of apneic oxygenation versus usual care during rapid sequence intubation (ENDAO). Acad Emerg Med 2017;24:1387–94.',
    benumof: 'Benumof JL, Dagg R, Benumof R. Critical hemoglobin desaturation will occur before return to an unparalyzed state following 1 mg/kg intravenous succinylcholine. Anesthesiology 1997;87:979–82.',
    dsi: 'Weingart SD, Trueger NS, Wong N, Scofi J, Singh N, Rudolph SS. Delayed sequence intubation: a prospective observational study. Ann Emerg Med 2015;65:349–55.',
    prepare: 'Janz DR, Casey JD, Semler MW, et al. Effect of a fluid bolus on cardiovascular collapse among critically ill adults undergoing tracheal intubation (PrePARE). Lancet Respir Med 2019;7:1039–47.',
    prepare2: 'Russell DW, Casey JD, Gibbs KW, et al. Effect of fluid bolus administration on cardiovascular collapse among critically ill patients undergoing tracheal intubation (PREPARE II). JAMA 2022;328:270–9.',
    pdp: 'Weingart S. Push-dose pressors for immediate blood pressure control. Clin Exp Emerg Med 2015;2:131–2.',
    rsi: 'Casey JD, Seitz KP, Driver BE, et al; RSI Investigators and the Pragmatic Critical Care Research Group. Ketamine or etomidate for tracheal intubation of critically ill adults. N Engl J Med 2025 (doi:10.1056/NEJMoa2511420).',
    evk: 'Matchett G, Gasanova I, Riccio CA, et al. Etomidate versus ketamine for emergency endotracheal intubation: a randomized clinical trial (EvK). Intensive Care Med 2022;48:78–91.',
    ketased: 'Jabre P, Combes X, Lapostolle F, et al. Etomidate versus ketamine for rapid sequence intubation in acutely ill patients (KETASED). Lancet 2009;374:293–300.',
    curasmur: 'Guihard B, Chollet-Xémard C, Lakhnati P, et al. Effect of rocuronium vs succinylcholine on endotracheal intubation success rate among patients undergoing out-of-hospital rapid sequence intubation (CURASMUR). JAMA 2019;322:2303–12.',
    near: 'April MD, Arana A, Pallin DJ, et al. Emergency department intubation success with succinylcholine versus rocuronium: a National Emergency Airway Registry study. Ann Emerg Med 2018;72:645–53.',
    sug: 'Sugammadex injection (Bridion): US prescribing information. 16 mg/kg for reversal about 3 minutes after rocuronium 1.2 mg/kg.',
    ingrande: 'Ingrande J, Lemmens HJM. Dose adjustment of anaesthetics in the morbidly obese. Br J Anaesth 2010;105(suppl 1):i16–23.',
    device: 'Prekker ME, Driver BE, Trent SA, et al. Video versus direct laryngoscopy for tracheal intubation of critically ill adults (DEVICE). N Engl J Med 2023;389:418–29.',
    styleto: 'Jaber S, Rollé A, Godet T, et al. Effect of the use of an endotracheal tube and stylet versus an endotracheal tube alone on first-attempt intubation success (STYLETO). Intensive Care Med 2021;47:653–64.',
    bougie: 'Driver BE, Semler MW, Self WH, et al. Effect of use of a bougie vs endotracheal tube with stylet on successful intubation on the first attempt among critically ill patients (BOUGIE). JAMA 2021;326:2488–97.',
    beam: 'Driver BE, Prekker ME, Klein LR, et al. Effect of use of a bougie vs endotracheal tube and stylet on first-attempt intubation success among patients with difficult airways (BEAM). JAMA 2018;319:2179–89.',
    iris: 'Birenbaum A, Hajage D, Roche S, et al. Effect of cricoid pressure compared with a sham procedure in the rapid sequence induction of anesthesia (IRIS). JAMA Surg 2019;154:9–17.',
    puma: 'Chrimes N, Higgs A, Hagberg CA, et al. Preventing unrecognised oesophageal intubation: a consensus guideline from the Project for Universal Management of Airways and international airway societies. Anaesthesia 2022;77:1395–415.' };

  root.PFT_RSI = R;
  if (typeof module !== 'undefined' && module.exports) module.exports = R;
})(typeof window !== 'undefined' ? window : globalThis);
