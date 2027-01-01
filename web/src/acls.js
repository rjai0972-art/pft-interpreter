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

  /* ---------------------------------------------------------------- shock energy
     The guideline gives no single number for a biphasic shock: it is the dose the defibrillator's maker recommends (for
     example a first shock of 120 to 200 J), the maximum if that is not known, and the same or a higher dose for later
     shocks; a monophasic shock is 360 J. So the page shows that range until the reader enters the energies their own
     defibrillator is set for (one number, or a rising list such as 200, 300, 360). Then it names the energy of the next
     shock. The list is put in rising order, because a later shock is never weaker than an earlier one. */
  const J_MIN = 50, J_MAX = 360;
  function joules(v) { return String(v == null ? '' : v).split(/[^0-9.]+/).map(x => Math.round(parseFloat(x))).filter((x, i, a) => isFinite(x) && x >= J_MIN && x <= J_MAX && a.indexOf(x) === i).sort((a, b) => a - b).slice(0, 6); }
  function energy(v, n) {
    const list = joules(v); n = Math.max(1, n || 1);
    if (!list.length) return { set: false, j: null, text: '', short: '120–200 J, or 360 J mono', fine: 'Biphasic: the dose the defibrillator’s maker recommends, for example 120 to 200 J; the maximum if that is not known. Monophasic: 360 J. Later shocks: the same or higher.' };
    const j = list[Math.min(n, list.length) - 1];
    return { set: true, j: j, text: j + ' J', short: 'next shock ' + j + ' J', fine: 'Shock ' + n + ', from the energies entered for this defibrillator (' + list.join(', ') + ' J). Later shocks: the same or higher.' };
  }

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

  /* ---------------------------------------------------------------- the to-do list of a code
     Things that are done once. Each is open until it is ticked (or set aside), and overdue once the arrest has run for
     `due` seconds: an overdue item is marked on the page and named again at every rhythm check until it is dealt with.
     Two of them are the record's own events (access, airway) and two close by themselves: the pads once a rhythm has
     been read, access once a drug has gone in. The reader's own items are called from five minutes. The times are this
     guide's, chosen so that a reminder comes at the rhythm check after the job was first asked for; the guideline gives
     no times for them. */
  const OWN_DUE_S = 300, CAUSE_DUE_S = 240, OWN_MAX = 12, OWN_LEN = 40;
  const TODO = [
    { id: 'o2', label: 'Oxygen and bag-mask ventilation', due: 60 },
    { id: 'pads', label: 'Monitor and defibrillator pads on', due: 60 },
    { id: 'access', label: 'IV or IO access', fine: 'IO if IV is not quick', due: 120, ev: 'access' },
    { id: 'capno', label: 'Waveform capnography connected', due: 240 },
    { id: 'airway', label: 'Advanced airway placed', fine: 'or set aside, if the bag and mask are enough', due: 240, ev: 'airway' }];
  const ownItems = (own) => (own || []).map(x => String(x || '').replace(/\s+/g, ' ').trim().slice(0, OWN_LEN)).filter((x, i, a) => x && a.indexOf(x) === i).slice(0, OWN_MAX);
  const todoLabel = (x) => { const d = TODO.filter(t => t.id === x)[0]; return d ? d.label : /^own:/.test(String(x)) ? String(x).slice(4) : String(x || ''); };
  function todo(rec, now, own) {
    const s = state(rec, now), ev = rec.ev || [], done = {}, skip = {}, auto = {};
    ev.forEach(e => { if (e.k === 'task') done[e.x] = e.t; else if (e.k === 'skip') skip[e.x] = e.t; else if (e.k === 'access' || e.k === 'airway') done[e.k] = e.t; });
    const read = ev.filter(e => e.k === 'shock' || e.k === 'noshock')[0], drug = ev.filter(e => e.k === 'epi' || e.k === 'amio' || e.k === 'lido')[0];
    if (read && done.pads == null && skip.pads == null) { done.pads = read.t; auto.pads = true; }
    if (drug && done.access == null && skip.access == null) { done.access = drug.t; auto.access = true; }
    const items = TODO.concat(ownItems(own).map(x => ({ id: 'own:' + x, label: x, due: OWN_DUE_S, own: true }))).map(it => {
      const d = done[it.id] != null, k = !d && skip[it.id] != null;
      return { id: it.id, label: it.label, fine: it.fine || '', due: it.due, ev: it.ev || null, own: !!it.own, done: d, skipped: k, auto: !!auto[it.id], at: d ? done[it.id] : k ? skip[it.id] : null,
        overdue: !d && !k && s.running && s.elapsed >= it.due }; });
    return { open: items.filter(x => !x.done && !x.skipped), closed: items.filter(x => x.done || x.skipped), overdue: items.filter(x => x.overdue) };
  }

  /* ---------------------------------------------------------------- the reversible causes, as a list to tick off
     The ten causes are the guideline's. The line under each is this guide's own prompt of what to look at; it is not a
     treatment and it is not from the guideline. */
  const CAUSES = [
    ['hypovol', 'Hypovolaemia', 'Bleeding or fluid loss in the history; an empty heart on ultrasound'],
    ['hypoxia', 'Hypoxia', 'Airway open, oxygen on, chest rising on both sides, tube in place'],
    ['acid', 'Hydrogen ion (acidosis)', 'Blood gas; is the ventilation enough'],
    ['potassium', 'Hypokalaemia or hyperkalaemia', 'Potassium on the gas; kidney failure, dialysis, drugs'],
    ['cold', 'Hypothermia', 'Core temperature'],
    ['tension', 'Tension pneumothorax', 'Breath sounds, a bag that is hard to squeeze, lung sliding on ultrasound'],
    ['tamponade', 'Tamponade', 'Fluid around the heart on ultrasound; a recent cardiac procedure or operation'],
    ['toxins', 'Toxins', 'Drugs taken or given; infusions that are running'],
    ['pe', 'Thrombosis in the lung', 'Clot risk in the history; a large right ventricle on ultrasound'],
    ['mi', 'Thrombosis in a coronary artery', 'Chest pain before the arrest; the ECG before it or after ROSC']];
  const causeName = (x) => { const c = CAUSES.filter(c => c[0] === x)[0]; return c ? c[1] : String(x || ''); };
  function causes(rec, now) {
    const ev = rec.ev || [], at = {}; let from = 0; ev.forEach((e, i) => { if (e.k === 'causes0') from = i + 1; });
    ev.slice(from).forEach(e => { if (e.k === 'cause') at[e.x] = e.t; });
    const all = CAUSES.map(c => ({ id: c[0], name: c[1], look: c[2], done: at[c[0]] != null, at: at[c[0]] != null ? at[c[0]] : null })), open = all.filter(c => !c.done), s = state(rec, now === undefined ? 0 : now);
    return { open: open, done: all.filter(c => c.done), all: open.length === 0, lastAt: open.length ? null : Math.max.apply(null, all.map(c => c.at)), due: now !== undefined && s.running && open.length > 0 && s.elapsed >= CAUSE_DUE_S };
  }
  /* what is overdue, as the names the rhythm-check card lists */
  function still(rec, now, own) { const out = todo(rec, now, own).overdue.map(x => x.label), c = causes(rec, now); if (c.due) out.push('Reversible causes (' + c.open.length + ' left)'); return out; }

  /* ---------------------------------------------------------------- the algorithm as a tree, and where the code is on it
     The steps and their order are the guideline's; the drawing, its words and its arrangement are this guide's. */
  const TREE = {
    start: { title: 'Start CPR', lines: ['Oxygen. Monitor and pads.'] },
    check: { title: 'Rhythm check', lines: ['every 2 minutes'] },
    s1: { title: 'Shock. CPR', lines: ['IV or IO access'] },
    s2: { title: 'Shock. CPR', lines: ['Epinephrine 1 mg,', 'every 3 to 5 min.', 'Airway, capnography'] },
    s3: { title: 'Shock. CPR', lines: ['Amiodarone or', 'lidocaine.', 'Reversible causes'] },
    n1: { title: 'CPR', lines: ['Epinephrine 1 mg now,', 'then every 3 to 5 min.', 'Access. Airway'] },
    n2: { title: 'CPR', lines: ['Reversible causes'] },
    time: '2 min',
    rosc: { title: 'Pulse back: ROSC', lines: ['go to After ROSC'] },
    sides: { shock: 'VF or pulseless VT', noshock: 'Asystole or PEA', pulse: 'organised rhythm and a pulse' },
    key: ['◆ is a rhythm check: the rhythm picks the side.', 'A rhythm that changes sides joins the other', 'side at its epinephrine step.'],
    names: { start: 'before the start', check: 'a rhythm check', s1: 'CPR after the first shock: access', s2: 'CPR after a shock: epinephrine and the airway', s3: 'CPR after a shock: amiodarone or lidocaine, and the causes',
      n1: 'CPR without a shock: epinephrine, access and the airway', n2: 'CPR without a shock: the reversible causes', rosc: 'the pulse is back', end: 'the code has ended' } };
  const treeNode = (st) => (st.path === 'shock' ? (st.step === 'access' ? 's1' : st.step === 'epi' ? 's2' : 's3') : st.path === 'noshock' ? (st.step === 'epi' ? 'n1' : 'n2') : null);
  function tree(rec, now) {
    const ev = rec.ev || [], s = state(rec, now), seen = { s1: 0, s2: 0, s3: 0, n1: 0, n2: 0 };
    ev.forEach((e, i) => { if (e.k === 'shock' || e.k === 'noshock') { const n = treeNode(state({ ev: ev.slice(0, i + 1) }, e.t)); if (n) seen[n]++; } });
    const cur = treeNode(s), at = !s.started ? 'start' : s.ended ? 'end' : s.rosc ? 'rosc' : s.checkDue ? 'check' : cur;
    const L = lido(rec.wt), s3 = s.anti >= 2 ? ['Both antiarrhythmic', 'doses are in.', 'Reversible causes'] : ['Amiodarone ' + (s.anti === 0 ? '300' : '150') + ' mg', 'or lidocaine', (s.anti === 0 ? L.first : L.second) + '.', 'Reversible causes'];
    return { at: at, seen: seen, left: s.cycleLeft, checks: s.cycle, from: at === 'check' ? cur : null, name: TREE.names[at] || '', lines: { s3: s3 } };
  }

  /* ---------------------------------------------------------------- what to say
     Suggested words for the team leader at the moment the code is at, short enough to say aloud, with the energy and the
     dose in them. The wording is this guide's own. The guideline gives the steps; the team teaching that goes with it
     asks for a named leader, named jobs, orders that are repeated back and reported done, and a summary said aloud.
     `pre` is true in the last thirty seconds before a rhythm check, when the next compressor is called. */
  const ROLES = ['compressions', 'airway', 'monitor and defibrillator', 'access and drugs', 'timer and recorder'];
  const PRE_S = 30, STOP_ASK_S = 1200;
  const spoken = (sec) => { const m = Math.floor(Math.max(0, sec) / 60); return m < 1 ? 'under a minute' : m === 1 ? '1 minute' : m + ' minutes'; };
  const times = (n) => (n === 1 ? 'once' : n === 2 ? 'twice' : n + ' times');
  function recap(rec, now) {
    const s = state(rec, now); if (!s.started) return '';
    return ['Recap: ' + spoken(s.elapsed) + ' in', s.shocks ? s.shocks + (s.shocks === 1 ? ' shock' : ' shocks') : 'no shocks', s.epi ? 'epinephrine ' + times(s.epi) + ', the last ' + spoken(s.epiSince) + ' ago' : 'no epinephrine yet',
      s.amio ? 'amiodarone ' + times(s.amio) : '', s.lido ? 'lidocaine ' + times(s.lido) : '', s.access || s.epi || s.anti ? 'access is in' : 'no access yet', s.airway ? 'an advanced airway is in' : 'no advanced airway'].filter(Boolean).join('; ') + '.';
  }
  function calls(rec, now, own, jv) {
    const s = state(rec, now), L = lido(rec.wt), E = energy(jv, s.shocks + 1), told = 'Tell me when it is in.';
    const shockLine = 'If VF or pulseless VT: “Charging' + (E.set ? ' to ' + E.text : '') + '. Keep compressing until I say clear. Everyone clear. Shock. Back on the chest.”';
    if (!s.started) return { pre: false, lines: ['I am leading this code. Tell me your name and your job: ' + ROLES.join(', ') + '.', 'If you do not have a job, please step back from the bed.',
      'Repeat every order back to me, and tell me when it is done. If you see a problem, say so.', 'Start compressions. Pads on. Tell me when the monitor is ready.'] };
    if (s.ended) return { pre: false, lines: ['The code has ended. Thank you, everyone.', 'Recorder: read back the times of the start, the shocks and the drugs.'] };
    if (s.rosc) return { pre: false, lines: ['We have a pulse. Stop compressions. Time of ROSC: ' + wall(s.roscAt) + '.', 'Blood pressure and a 12-lead ECG now. Check the airway, the oxygen and the saturation.', 'The pads stay on. If the pulse is lost, compressions start again at once.'] };
    if (s.first) return { pre: false, lines: ['Is the monitor on? Stop compressions. Rhythm check.', shockLine, 'If asystole or PEA: “No shock. Back on the chest. Epinephrine 1 mg, IV or IO, as soon as there is access.”'] };
    if (s.checkDue) return { pre: false, lines: ['Stop compressions. Rhythm check. Feel for a pulse only if the rhythm is organised, and keep the pause short.', shockLine, 'If asystole or PEA: “No shock. Back on the chest.”', 'New compressor on the chest.', recap(rec, now)]
      .concat(s.elapsed >= STOP_ASK_S ? ['If stopping is being considered: ask the room for anything left to try, and for any objection, before the decision.'] : []) };
    const out = [], pre = s.cycleLeft <= PRE_S, epiNow = s.epiStatus === 'now' || s.epiStatus === 'window' || s.epiStatus === 'due', line = s.access || s.epi > 0 || s.anti > 0;
    const shut = {}; (rec.ev || []).forEach(e => { if (e.k === 'skip' || e.k === 'task') shut[e.x] = true; });
    if (pre) out.push('Thirty seconds to the rhythm check. Next compressor, get ready.');
    if (!line && (s.step === 'access' || s.step === 'epi') && !shut.access) out.push('Access: IV now; IO if it is not quick. ' + told);
    if (epiNow && s.step !== 'access') out.push('Epinephrine 1 mg, IV or IO, now. ' + told);
    else if (s.epiStatus === 'wait') out.push('The next epinephrine can be given from ' + clock(s.elapsed + s.epiIn) + ' on the arrest clock.');
    if (s.step === 'epi' && !s.airway && !shut.airway) out.push('Airway: is the bag moving the chest? Capnography on. Do we need an advanced airway?');
    if (s.step === 'anti' && s.anti < 2) out.push('Amiodarone ' + (s.anti === 0 ? '300' : '150') + ' mg, IV or IO, now; or lidocaine ' + (s.anti === 0 ? L.first : L.second) + '. ' + told);
    if (s.step === 'anti' || s.step === 'causes') out.push('What could be causing this? Go through the Hs and Ts with me.');
    if (!out.length) out.push('Compressions go on. Rhythm check at ' + clock(s.elapsed + s.cycleLeft) + ' on the arrest clock.');
    return { pre: pre, lines: out };
  }

  /* what the team is doing now, and what this cycle is for */
  function prompt(rec, now, own) {
    const s = state(rec, now), L = lido(rec.wt), tasks = [], open = s.running ? still(rec, now, own) : [];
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
    if (s.checkDue) return { phase: 'check', head: 'Rhythm check', sub: 'Two minutes are up. Change the compressor.', tasks: ['VF or pulseless VT: shock, then CPR at once', 'Asystole or PEA: CPR at once', 'An organised rhythm: feel for a pulse'], still: open };
    return { phase: 'cpr', head: 'CPR', sub: 'Rhythm check in ' + clock(s.cycleLeft), tasks: tasks, still: open };
  }

  /* one event in words */
  function say(e, n) {
    return e.k === 'start' ? 'Clock started. CPR' : e.k === 'shock' ? 'Rhythm check: VF or pulseless VT. Shock ' + n.shock + '. CPR resumed' : e.k === 'noshock' ? 'Rhythm check: asystole or PEA. No shock. CPR resumed'
      : e.k === 'epi' ? 'Epinephrine 1 mg (dose ' + n.epi + ')' : e.k === 'amio' ? 'Amiodarone ' + (n.anti === 1 ? '300' : '150') + ' mg' : e.k === 'lido' ? 'Lidocaine, ' + (n.anti === 1 ? 'first' : 'second') + ' dose'
      : e.k === 'access' ? 'IV or IO access' : e.k === 'airway' ? 'Advanced airway placed' : e.k === 'rosc' ? 'ROSC' : e.k === 'rearrest' ? 'Pulse lost. CPR restarted' : e.k === 'end' ? 'Code ended' : e.k === 'note' ? 'Note: ' + (e.x || '')
      : e.k === 'task' ? 'Done: ' + todoLabel(e.x) : e.k === 'skip' ? 'Set aside: ' + todoLabel(e.x) : e.k === 'cause' ? 'Reversible cause checked: ' + causeName(e.x) : e.k === 'causes0' ? 'Reversible causes: checking again' : e.k;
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
      { p: 'Four pathways of adult advanced life support on one page, with a toggle between them. The arrest pathway keeps the clock: the two minutes between rhythm checks, the time since the last epinephrine, the shocks and the doses. Changing pathway does not stop it. The algorithm can be shown as a tree with the step the code is at lit up. A to-do list and the ten reversible causes are ticked off as they are dealt with, and what is still open is named again at each rhythm check. Under the rhythm buttons are suggested words to say aloud at that moment, with the shock energy and the dose in them. The record can be copied as text when the code is over.' },
      { widget: 'acls', cls: 'full' },
      { note: 'A bedside aid and a study aid, built from the American Heart Association’s 2025 guidelines and written in this guide’s own words. It is not a product of the American Heart Association and it does not replace its algorithms, an ACLS course or the hospital’s policy. The record holds times and events and no name; it is kept on this device until it is cleared, so that a reload or a sleeping phone does not lose the clock. The words under “What to say”, the times at which a to-do item counts as overdue and the line under each reversible cause are this guide’s suggestions, not the guideline’s. A shock energy is named only from the numbers entered for the defibrillator in use.' },
      { go: [['proc_cv', 'Cardioversion and defibrillation', 'the pads, the energy and the sedation'], ['proc_tvp', 'Transvenous pacing', 'when atropine and the pads are not enough'], ['rsi_buddy', 'Intubation buddy', 'the airway plan after ROSC']] },
      { src: ['Part 9: Adult Advanced Life Support. 2025 American Heart Association Guidelines for Cardiopulmonary Resuscitation and Emergency Cardiovascular Care. Circulation 2025;152(16 suppl 2):S538–S577. doi:10.1161/CIR.0000000000001376.',
        'Part 11: Post–Cardiac Arrest Care. 2025 American Heart Association Guidelines for Cardiopulmonary Resuscitation and Emergency Cardiovascular Care. Circulation 2025;152(16 suppl 2). doi:10.1161/CIR.0000000000001375.',
        'American Heart Association. Adult Cardiac Arrest Algorithm; Adult Tachyarrhythmia With a Pulse Algorithm; Adult Bradycardia With a Pulse Algorithm; Adult Post–Cardiac Arrest Care Algorithm. 2025 (cpr.heart.org; read January 2027).'] },
      { find: 'ACLS buddy cardiac arrest code clock CPR timer rhythm check epinephrine timer shock counter amiodarone lidocaine VF pVT asystole PEA ROSC tachycardia cardioversion adenosine procainamide bradycardia atropine pacing dopamine post-arrest temperature control reversible causes Hs and Ts code record algorithm tree flowchart checklist to-do list joules shock energy biphasic monophasic what to say call-outs closed-loop team leader roles recap' }] };
  if (PK && PK.learnTopics && PK.learnGroups && !PK.learnTopics.acls_buddy) {
    PK.learnTopics.acls_buddy = TOPIC;
    const put = (ids) => { if (ids && ids.indexOf('acls_buddy') < 0) ids.splice(ids[0] && /^proc_g_/.test(ids[0]) ? 1 : 0, 0, 'acls_buddy'); };
    put((PK.learnGroups.filter(g => g.key === 'heart')[0] || {}).ids); put(((PK.HUBS || []).filter(x => x.key === 'heart')[0] || {}).ids);
    PK.learnCount = Object.keys(PK.learnTopics).length;
    const short0 = PK.short; PK.short = (id) => (id === 'acls_buddy' ? TOPIC.short : short0 ? short0(id) : id);
  }

  root.PFT_ACLS = { CYCLE_S: CYCLE_S, EPI_LO_S: EPI_LO_S, EPI_HI_S: EPI_HI_S, ATRO_MAX: ATRO_MAX, RATE: RATE, blank: blank, clock: clock, wall: wall, lido: lido, dopa: dopa, procMax: procMax,
    state: state, prompt: prompt, rows: rows, text: text, TODO: TODO, CAUSES: CAUSES, TREE: TREE, ROLES: ROLES, PRE_S: PRE_S, STOP_ASK_S: STOP_ASK_S, joules: joules, energy: energy, recap: recap, calls: calls, OWN_MAX: OWN_MAX, OWN_LEN: OWN_LEN, OWN_DUE_S: OWN_DUE_S, CAUSE_DUE_S: CAUSE_DUE_S, ownItems: ownItems, todo: todo, causes: causes, still: still, tree: tree, tachy: tachy, brady: brady, atropine: atropine, UNSTABLE: UNSTABLE, REF: REF, ROSC: ROSC, topic: TOPIC };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.PFT_ACLS;
})(typeof window !== 'undefined' ? window : globalThis);
