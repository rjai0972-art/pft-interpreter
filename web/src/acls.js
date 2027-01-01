/* ------------------------------------------------------------------ the ACLS buddy (v8.43)
   One page for the four situations of adult advanced life support: cardiac arrest, a fast rhythm with a pulse, a slow
   rhythm with a pulse, and the care after the pulse returns. This file is the logic and the words; the page is
   ui_4w2_acls.js.

   The arrest is a record of events, each with its time: the clock started, a rhythm check that ended in a shock or in no
   shock, a drug given, the pulse back, the code ended. state() reads the record at a given moment and says where the
   team is: how long the arrest has run, how much of the two minutes of CPR is left, whether a rhythm check is due, how
   many shocks and doses have been given and when epinephrine can be given again, and what this cycle is for. text() is
   the same record as plain text, to paste into the chart. Nothing in a record names a patient.

   The steps, doses and targets are those of the American Heart Association's 2025 guidelines (Part 9, adult advanced life
   support; Part 11, post-cardiac arrest care) and its four adult algorithms, read in January 2027 and written here in
   this guide's own words and order. The arrangement and the wording are this guide's; this is not a product of the
   American Heart Association, and it does not replace its algorithms, a course, or the hospital's own policy. */
(function (root) {
  'use strict';

  const CYCLE_S = 120;                 // CPR between rhythm checks
  const EPI_LO_S = 180, EPI_HI_S = 300; // epinephrine: every 3 to 5 minutes
  const ATRO_MAX = 3;                  // atropine: 1 mg doses to a total of 3 mg
  const RATE = 110;                    // the metronome: compressions at 100 to 120 a minute

  const blank = () => ({ ev: [], atro: [], wt: '', tick: {} });
  const clock = (s) => { s = Math.max(0, Math.floor(s)); const m = Math.floor(s / 60), r = s % 60; return (m < 10 ? '0' : '') + m + ':' + (r < 10 ? '0' : '') + r; };
  const wall = (t) => { const d = new Date(t), p = (n) => (n < 10 ? '0' : '') + n; return p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds()); };
  const num = (v) => { const n = parseFloat(v); return isFinite(n) && n > 0 ? n : null; };
  const r5 = (x) => Math.round(x / 5) * 5;

  /* ---------------------------------------------------------------- doses that depend on weight */
  function lido(wt) { const w = num(wt); return { first: w ? r5(w) + ' to ' + r5(1.5 * w) + ' mg' : '1 to 1.5 mg/kg', second: w ? r5(0.5 * w) + ' to ' + r5(0.75 * w) + ' mg' : '0.5 to 0.75 mg/kg' }; }
  function dopa(wt) { const w = num(wt); return w ? Math.round(5 * w) + ' to ' + Math.round(20 * w) + ' mcg/min' : '5 to 20 mcg/kg/min'; }
  function procMax(wt) { const w = num(wt); return w ? Math.round(17 * w) + ' mg' : '17 mg/kg'; }

  /* ---------------------------------------------------------------- the arrest, read from its record */
  const MARKS = ['start', 'shock', 'noshock', 'rosc', 'rearrest'];
  function state(rec, now) {
    const ev = rec.ev || [], of = (k) => ev.filter(e => e.k === k), last = (a) => (a.length ? a[a.length - 1] : null);
    const start = of('start')[0] || null, end = of('end')[0] || null, t0 = start ? start.t : null, at = end ? end.t : now;
    const marks = ev.filter(e => MARKS.indexOf(e.k) >= 0), lm = last(marks), rosc = !!lm && lm.k === 'rosc';
    const roscAt = rosc ? lm.t : null, stopAt = end ? end.t : roscAt;
    const running = t0 !== null && !end && !rosc;
    const inCycle = !!lm && (lm.k === 'shock' || lm.k === 'noshock');
    const cycleLeft = running && inCycle ? Math.max(0, CYCLE_S - Math.floor((at - lm.t) / 1000)) : 0;
    const checkDue = running && (!inCycle || cycleLeft === 0), first = running && !inCycle;
    const shocks = of('shock').length, epi = of('epi'), amio = of('amio').length, lidoN = of('lido').length, anti = amio + lidoN;
    const epiSince = epi.length ? Math.floor((at - last(epi).t) / 1000) : null;
    /* the run of like decisions at the end of the record, and whether the arrest began shockable */
    let run = 0; for (let i = marks.length - 1; i >= 0 && marks[i].k === (lm ? lm.k : ''); i--) run++;
    const decisions = marks.filter(m => m.k === 'shock' || m.k === 'noshock');
    const path = inCycle ? lm.k : null;
    /* which step of the pathway this cycle of CPR is: access (after the first shock of an arrest that began shockable),
       epi (epinephrine, airway), anti (antiarrhythmic, causes), causes (reversible causes) */
    let step = null;
    if (path === 'shock') { const fromStart = decisions.length === run, j = fromStart ? run - 1 : run; step = j === 0 ? 'access' : j % 2 === 1 ? 'epi' : 'anti'; }
    else if (path === 'noshock') step = run % 2 === 1 ? 'epi' : 'causes';
    const epiStatus = !running ? 'off' : !epi.length ? (path === 'shock' && step === 'access' ? 'later' : path ? 'now' : 'later') : epiSince < EPI_LO_S ? 'wait' : epiSince < EPI_HI_S ? 'window' : 'due';
    return { started: t0 !== null, ended: !!end, rosc: rosc, running: running, t0: t0, elapsed: t0 === null ? 0 : Math.floor(((stopAt || now) - t0) / 1000), roscAt: roscAt,
      inCycle: inCycle, cycle: decisions.length, cycleLeft: cycleLeft, checkDue: checkDue, first: first, path: path, step: step, run: run,
      shocks: shocks, epi: epi.length, epiSince: epiSince, epiStatus: epiStatus, epiIn: epi.length && epiSince < EPI_LO_S ? EPI_LO_S - epiSince : 0, amio: amio, lido: lidoN, anti: anti,
      airway: of('airway').length > 0, access: of('access').length > 0 };
  }

  /* what the team is doing now, and what this cycle is for */
  function prompt(rec, now) {
    const s = state(rec, now), L = lido(rec.wt), tasks = [];
    if (!s.started) return { phase: 'ready', head: 'Start CPR', sub: 'Start the clock with the first compression.', tasks: ['Bag-mask ventilation with oxygen', 'Attach the monitor and defibrillator'] };
    if (s.ended) return { phase: 'ended', head: 'Code ended', sub: 'The record below can be copied. Clear it when you are done.', tasks: [] };
    if (s.rosc) return { phase: 'rosc', head: 'Pulse is back', sub: 'ROSC at ' + clock(s.elapsed) + '. Go to After ROSC.', tasks: ['Airway, oxygen and ventilation, blood pressure', '12-lead ECG', 'If the pulse is lost again, restart CPR here'] };
    const epiLine = s.epiStatus === 'now' ? 'Epinephrine 1 mg' + (s.path === 'noshock' ? ' as soon as there is access' : ' now') : s.epiStatus === 'window' ? 'Epinephrine 1 mg can be repeated (3 to 5 min since the last)'
      : s.epiStatus === 'due' ? 'Epinephrine 1 mg is due (over 5 min since the last)' : null;
    if (s.first) return { phase: 'check', head: 'Check the rhythm', sub: 'As soon as the monitor is on. Compressions go on until it is.', tasks: ['VF or pulseless VT: shock, then CPR at once', 'Asystole or PEA: CPR at once'].concat(epiLine && s.epi ? [epiLine] : []) };
    const line = s.access || s.epi > 0 || s.anti > 0;   // a drug given means there is a line, logged or not
    if (s.step === 'access' && !line) tasks.push('IV access; IO if IV is not quick');
    if (s.step === 'epi') { if (epiLine) tasks.push(epiLine); if (!line) tasks.push('IV access; IO if IV is not quick'); if (!s.airway) tasks.push('Consider an advanced airway, with capnography'); }
    if (s.step === 'anti') { tasks.push(s.anti === 0 ? 'Amiodarone 300 mg, or lidocaine ' + L.first : s.anti === 1 ? 'Second dose if it is still VF or pulseless VT: amiodarone 150 mg, or lidocaine ' + L.second : 'Both antiarrhythmic doses are in'); tasks.push('Treat reversible causes'); }
    if (s.step === 'causes') tasks.push('Treat reversible causes');
    if (s.step !== 'epi' && epiLine) tasks.push(epiLine);
    if (s.checkDue) return { phase: 'check', head: 'Rhythm check', sub: 'Two minutes are up. Change the compressor.', tasks: ['VF or pulseless VT: shock, then CPR at once', 'Asystole or PEA: CPR at once', 'An organised rhythm: feel for a pulse'] };
    return { phase: 'cpr', head: 'CPR', sub: 'Rhythm check in ' + clock(s.cycleLeft), tasks: tasks };
  }

  /* one event in words */
  function say(e, n) {
    return e.k === 'start' ? 'Clock started. CPR' : e.k === 'shock' ? 'Rhythm check: VF or pulseless VT. Shock ' + n.shock + '. CPR resumed' : e.k === 'noshock' ? 'Rhythm check: asystole or PEA. No shock. CPR resumed'
      : e.k === 'epi' ? 'Epinephrine 1 mg (dose ' + n.epi + ')' : e.k === 'amio' ? 'Amiodarone ' + (n.anti === 1 ? '300' : '150') + ' mg' : e.k === 'lido' ? 'Lidocaine, ' + (n.anti === 1 ? 'first' : 'second') + ' dose'
      : e.k === 'access' ? 'IV or IO access' : e.k === 'airway' ? 'Advanced airway placed' : e.k === 'rosc' ? 'ROSC' : e.k === 'rearrest' ? 'Pulse lost. CPR restarted' : e.k === 'end' ? 'Code ended' : e.k === 'note' ? 'Note: ' + (e.x || '') : e.k;
  }
  /* the record as rows: time on the wall, time into the arrest, and the event in words */
  function rows(rec) {
    const ev = rec.ev || [], t0 = ev.length && ev[0].k === 'start' ? ev[0].t : (ev[0] || {}).t, n = { shock: 0, epi: 0, anti: 0 };
    return ev.map(e => { if (e.k === 'shock') n.shock++; if (e.k === 'epi') n.epi++; if (e.k === 'amio' || e.k === 'lido') n.anti++;
      return { t: e.t, k: e.k, wall: wall(e.t), at: clock((e.t - t0) / 1000), text: say(e, n) }; });
  }
  /* the record as plain text */
  function text(rec, now) {
    const ev = rec.ev || []; if (!ev.length) return '';
    const s = state(rec, now), R = rows(rec), out = ['CARDIAC ARREST RECORD', ''];
    out.push('Clock started ' + wall(s.t0));
    out.push((s.rosc ? 'ROSC after ' : s.ended ? 'Ended after ' : 'Running for ') + clock(s.elapsed));
    out.push('Shocks: ' + s.shocks + '. Epinephrine: ' + s.epi + (s.epi === 1 ? ' dose' : ' doses') + '. Amiodarone: ' + s.amio + '. Lidocaine: ' + s.lido + '.');
    out.push('');
    R.forEach(r => out.push(r.at + '  ' + r.wall + '  ' + r.text));
    return out.join('\n') + '\n';
  }

  /* ---------------------------------------------------------------- a fast rhythm with a pulse */
  const UNSTABLE = ['Hypotension', 'Acutely altered mental status', 'Signs of shock', 'Ischaemic chest discomfort', 'Acute heart failure'];
  function tachy(sel, wt) {
    sel = sel || {};
    if (sel.stable == null) return { ask: 'stable', head: 'Is the rhythm causing any of these?', list: UNSTABLE };
    if (sel.stable === false) return { head: 'Synchronised cardioversion', tone: 'act', lines: ['Sedate first whenever that is feasible.',
      'Energy: what the defibrillator’s maker recommends. If that is not known, the maximum setting.', 'Atrial fibrillation: a first shock of at least 200 J. Atrial flutter: 200 J.',
      'Regular and narrow: adenosine can be considered.', 'Polymorphic VT is defibrillated, not cardioverted: an unsynchronised shock at once.'],
      after: { head: 'If it does not convert', lines: ['Look for the underlying cause.', 'Raise the energy for the next shock.', 'Add an antiarrhythmic drug.', 'Ask for expert help.'] } };
    if (sel.wide == null) return { ask: 'wide', head: 'Is the QRS wide (0.12 s or more)?' };
    if (sel.regular == null) return { ask: 'regular', head: sel.wide ? 'Is it regular and monomorphic?' : 'Is it regular?' };
    if (!sel.wide) return sel.regular
      ? { head: 'Narrow and regular', tone: 'go', lines: ['Vagal manoeuvres.', 'Adenosine 6 mg as a rapid push, followed by a saline flush. A second dose of 12 mg if needed.', 'Then a beta-blocker or a calcium channel blocker (diltiazem or verapamil).', 'Consider expert consultation.'] }
      : { head: 'Narrow and irregular', tone: 'go', lines: ['Control the rate with a beta-blocker or a calcium channel blocker (diltiazem or verapamil).', 'Vagal manoeuvres and adenosine are for regular rhythms.', 'Consider expert consultation.'] };
    return sel.regular
      ? { head: 'Wide, regular and monomorphic', tone: 'go', lines: ['Adenosine can be considered, only because the rhythm is regular and monomorphic: 6 mg, then 12 mg.',
          'Procainamide 20 to 50 mg/min until the rhythm is suppressed, the pressure falls, the QRS widens by more than half, or ' + procMax(wt) + ' has been given. Then 1 to 4 mg/min. Not with a long QT or heart failure.',
          'Or amiodarone 150 mg over 10 minutes, repeated if VT recurs. Then 1 mg/min for the first 6 hours.', 'Expert consultation.'], warn: 'No verapamil or diltiazem in a wide-complex tachycardia.' }
      : { head: 'Wide and irregular, or polymorphic', tone: 'warn', lines: ['No adenosine: it is only for a regular, monomorphic rhythm.', 'Polymorphic VT is always unstable: defibrillate at once.',
          'Magnesium can be considered for polymorphic VT that recurs with a long QT.', 'An antiarrhythmic infusion and expert consultation.'], warn: 'No verapamil or diltiazem in a wide-complex tachycardia.' };
  }
  /* ---------------------------------------------------------------- a slow rhythm with a pulse */
  function brady(sel, wt) {
    sel = sel || {};
    if (sel.compromise == null) return { ask: 'compromise', head: 'Is the slow rate causing any of these?', list: UNSTABLE };
    if (sel.compromise === false) return { head: 'Find the cause and watch', tone: 'go', lines: ['Identify and treat the underlying cause.', 'Support airway, breathing and circulation. Consider oxygen.', '12-lead ECG.', 'Observe.'] };
    return { head: 'Atropine, then pace or infuse', tone: 'act', lines: ['Airway and oxygen; assist ventilation if it is needed; monitor; watch the pulse.', 'Atropine 1 mg as a bolus. Repeat every 3 to 5 minutes, to a total of 3 mg.',
      'If atropine does not work: transcutaneous pacing, and/or an infusion of dopamine (' + dopa(wt) + ') or epinephrine (2 to 10 mcg/min), titrated to the response.', 'Consider expert consultation and transvenous pacing.'] };
  }
  /* atropine given so far, and when it can be repeated */
  function atropine(rec, now) {
    const a = rec.atro || [], n = a.length, since = n ? Math.floor((now - a[n - 1]) / 1000) : null;
    return { n: n, mg: n, left: ATRO_MAX - n, since: since, status: n >= ATRO_MAX ? 'max' : n === 0 ? 'now' : since < EPI_LO_S ? 'wait' : 'window', wait: n && since < EPI_LO_S ? EPI_LO_S - since : 0 };
  }

  /* ---------------------------------------------------------------- what to have at hand: the folded lists under each pathway */
  const REF = {
    arrest: [
      ['High-quality CPR', ['Push hard: at least 5 cm (2 inches). Push fast: 100 to 120 a minute. Let the chest recoil fully.', 'Keep pauses in compressions as short as they can be.', 'Do not over-ventilate.',
        'Change the compressor every 2 minutes, or sooner if tired.', 'No advanced airway: 30 compressions to 2 breaths.', 'Advanced airway in place: 1 breath every 6 seconds (10 a minute), with compressions continuous.',
        'Waveform capnography throughout: if the end-tidal CO2 is low or falling, look again at the quality of CPR.']],
      ['Shock energy', ['Biphasic: what the maker recommends (for example, a first shock of 120 to 200 J). If that is not known, the maximum.', 'Later shocks: the same energy; a higher one can be considered.', 'Monophasic: 360 J.',
        'One shock, then CPR at once: not stacked shocks.']],
      ['Drugs', ['Epinephrine 1 mg IV or IO, every 3 to 5 minutes. In asystole or PEA, as soon as it can be given. In VF or pulseless VT, once the first shocks have failed.',
        'Amiodarone IV or IO: 300 mg as a bolus, then 150 mg.', 'Or lidocaine IV or IO: 1 to 1.5 mg/kg, then 0.5 to 0.75 mg/kg.', 'IV access first; IO if IV is not feasible or is delayed.',
        'Calcium, sodium bicarbonate and magnesium are not given routinely in cardiac arrest.']],
      ['Advanced airway', ['Tracheal intubation or a supraglottic airway.', 'Waveform capnography or capnometry to confirm the tube and to keep watch on it.', 'Once it is in: 1 breath every 6 seconds, compressions continuous.']],
      ['Reversible causes', ['Hypovolaemia', 'Hypoxia', 'Hydrogen ion (acidosis)', 'Hypokalaemia or hyperkalaemia', 'Hypothermia', 'Tension pneumothorax', 'Tamponade', 'Toxins', 'Thrombosis in the lung', 'Thrombosis in a coronary artery']],
      ['Signs the pulse is back', ['A pulse and a blood pressure.', 'An abrupt rise in the end-tidal CO2.', 'A waveform on the arterial line without compressions.']],
      ['When it is not working', ['A change of pad position and double sequential defibrillation have no established benefit for VF that persists after three or more shocks.',
        'Ultrasound can be used by someone experienced to look for a reversible cause, if it does not interrupt CPR.', 'In an intubated patient, an end-tidal CO2 under 10 mm Hg after 20 minutes of advanced life support can be one part of the decision to stop. It is never the only one.',
        'Consider whether going on is appropriate.']]],
    tachy: [
      ['First', ['A tachyarrhythmia is typically 150 a minute or more. Ask whether the rate fits the patient’s condition.', 'Airway; help the breathing if needed; oxygen if hypoxaemic.', 'Monitor the rhythm, the blood pressure and the saturation.', 'IV access.', '12-lead ECG if one is available.']],
      ['Doses', ['Adenosine: 6 mg as a rapid IV push with a saline flush; then 12 mg if needed.', 'Procainamide: 20 to 50 mg/min until the rhythm is suppressed, the pressure falls, the QRS widens by more than 50%, or 17 mg/kg is given. Maintenance 1 to 4 mg/min. Avoid with a long QT or heart failure.',
        'Amiodarone: 150 mg over 10 minutes; repeat if VT recurs. Then 1 mg/min for the first 6 hours.', 'Cardioversion: the energy the maker of the defibrillator recommends; if not known, the maximum. Atrial fibrillation: at least 200 J for the first shock.']]],
    brady: [
      ['First', ['A bradyarrhythmia is typically under 50 a minute. Ask whether the rate fits the patient’s condition.']],
      ['Doses', ['Atropine: 1 mg IV bolus; repeat every 3 to 5 minutes; no more than 3 mg in all.', 'Dopamine: 5 to 20 mcg/kg/min, titrated to the response; taper slowly.', 'Epinephrine: 2 to 10 mcg/min, titrated to the response.']],
      ['Possible causes', ['Myocardial ischaemia or infarction', 'Drugs and poisons: calcium channel blockers, beta-blockers, digoxin', 'Hypoxia', 'An electrolyte disorder, such as hyperkalaemia']]]
  };
  /* after the pulse returns: two lists to tick, and what depends on whether the patient follows commands */
  const ROSC = [
    ['First minutes', [['airway', 'Airway', 'Assess it. Place an advanced airway or change the one in place if needed. Confirm its position, usually with waveform capnography.'],
      ['oxygen', 'Oxygen and ventilation', '100% oxygen until the saturation can be trusted; then titrate to SpO2 90 to 98% (PaO2 60 to 105 mm Hg). PCO2 35 to 45 mm Hg, unless the acidaemia is severe.'],
      ['map', 'Blood pressure', 'Mean arterial pressure 65 mm Hg or more, with fluid and vasopressors as needed.'],
      ['ecg', '12-lead ECG', 'For ischaemia and arrhythmia.'], ['image', 'Imaging', 'Consider CT of the head, chest, abdomen or pelvis for the cause of the arrest and for injuries from CPR. Bedside ultrasound or echocardiography may help.']]],
    ['Next', [['cause', 'Treat the cause and the complications', 'Whatever stopped the heart is still there.'],
      ['cath', 'Emergency coronary angiography', 'Consider it, and mechanical circulatory support, for persistent ST elevation, cardiogenic shock, ventricular arrhythmias that recur or do not respond, or severe myocardial ischaemia.'],
      ['wake', 'Following commands', 'Ask whether the patient follows commands, off sedation and neuromuscular blockade if that is possible.']]],
    ['Not following commands, or cannot tell', [['temp', 'Temperature control', 'Start a deliberate strategy as soon as possible: a goal between 32 and 37.5 °C, kept for at least 36 hours.'],
      ['eeg', 'EEG', 'Look for clinical seizures and get an EEG.'], ['prog', 'Prognosis', 'Not early, and not from one test: 72 hours or more after ROSC or after normothermia is reached.']]],
    ['Throughout', [['icu', 'Critical care', 'PaO2 60 to 105 mm Hg. PCO2 35 to 45 mm Hg. Mean arterial pressure 65 or more. Glucose between 70 and 180 mg/dL.'], ['abx', 'Antibiotics', 'Consider them.'], ['angio', 'Coronary angiography', 'When appropriate, if it was not done as an emergency.']]]
  ];

  /* ---------------------------------------------------------------- the page */
  const PK = root.PFT_PROC;
  const TOPIC = { title: 'ACLS buddy: the arrest clock and the four pathways on one page', short: 'ACLS buddy', kicker: 'Cardiac arrest, a fast rhythm, a slow rhythm and the care after the pulse returns: one toggle, with the clock, the doses and the record',
    blocks: [
      { p: 'Four pathways of adult advanced life support on one page, with a toggle between them. The arrest pathway keeps the clock: the two minutes between rhythm checks, the time since the last epinephrine, the shocks and the doses. Changing pathway does not stop it. The record can be copied as text when the code is over.' },
      { widget: 'acls', cls: 'full' },
      { note: 'A bedside aid and a study aid, built from the American Heart Association’s 2025 guidelines and written in this guide’s own words. It is not a product of the American Heart Association and it does not replace its algorithms, an ACLS course or the hospital’s policy. The record holds times and events and no name; it is kept on this device until it is cleared, so that a reload or a sleeping phone does not lose the clock.' },
      { go: [['proc_cv', 'Cardioversion and defibrillation', 'the pads, the energy and the sedation'], ['proc_tvp', 'Transvenous pacing', 'when atropine and the pads are not enough'], ['rsi_buddy', 'Intubation buddy', 'the airway plan after ROSC']] },
      { src: ['Part 9: Adult Advanced Life Support. 2025 American Heart Association Guidelines for Cardiopulmonary Resuscitation and Emergency Cardiovascular Care. Circulation 2025;152(16 suppl 2):S538–S577. doi:10.1161/CIR.0000000000001376.',
        'Part 11: Post–Cardiac Arrest Care. 2025 American Heart Association Guidelines for Cardiopulmonary Resuscitation and Emergency Cardiovascular Care. Circulation 2025;152(16 suppl 2). doi:10.1161/CIR.0000000000001375.',
        'American Heart Association. Adult Cardiac Arrest Algorithm; Adult Tachyarrhythmia With a Pulse Algorithm; Adult Bradycardia With a Pulse Algorithm; Adult Post–Cardiac Arrest Care Algorithm. 2025 (cpr.heart.org; read January 2027).'] },
      { find: 'ACLS buddy cardiac arrest code clock CPR timer rhythm check epinephrine timer shock counter amiodarone lidocaine VF pVT asystole PEA ROSC tachycardia cardioversion adenosine procainamide bradycardia atropine pacing dopamine post-arrest temperature control reversible causes Hs and Ts code record' }] };
  if (PK && PK.learnTopics && PK.learnGroups && !PK.learnTopics.acls_buddy) {
    PK.learnTopics.acls_buddy = TOPIC;
    const put = (ids) => { if (ids && ids.indexOf('acls_buddy') < 0) ids.splice(ids[0] && /^proc_g_/.test(ids[0]) ? 1 : 0, 0, 'acls_buddy'); };
    put((PK.learnGroups.filter(g => g.key === 'heart')[0] || {}).ids); put(((PK.HUBS || []).filter(x => x.key === 'heart')[0] || {}).ids);
    PK.learnCount = Object.keys(PK.learnTopics).length;
    const short0 = PK.short; PK.short = (id) => (id === 'acls_buddy' ? TOPIC.short : short0 ? short0(id) : id);
  }

  root.PFT_ACLS = { CYCLE_S: CYCLE_S, EPI_LO_S: EPI_LO_S, EPI_HI_S: EPI_HI_S, ATRO_MAX: ATRO_MAX, RATE: RATE, blank: blank, clock: clock, wall: wall, lido: lido, dopa: dopa, procMax: procMax,
    state: state, prompt: prompt, rows: rows, text: text, tachy: tachy, brady: brady, atropine: atropine, UNSTABLE: UNSTABLE, REF: REF, ROSC: ROSC, topic: TOPIC };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.PFT_ACLS;
})(typeof window !== 'undefined' ? window : globalThis);
