// v8.17: procedural sedation (src/sed.js, src/sed2.js).
// The recorder's arithmetic and rules against values worked by hand; the note, the CSV and the sheet; the reference doses;
// the two pages, their sections, aliases and sources; the new group in the Procedures tree. Only failures print.
global.window = global;
const K = require('../src/proc.js'); require('../src/proc2.js'); require('../src/proc3.js');
require('../src/rsi.js'); require('../src/rsi2.js'); require('../src/rsi3.js');
const BEFORE = { count: K.learnCount, groups: K.learnGroups.length, hubs: K.HUBS.length, alias: Object.keys(K.alias).length };
const S = require('../src/sed.js'); require('../src/sed2.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const MIN = 60000, T0 = new Date(2026, 11, 8, 14, 0, 0).getTime(), at = (m) => T0 + Math.round(m * MIN);
const rec = (kg) => { const r = S.newRecord(); if (kg) r.pre.kg = String(kg); return r; };

// ------------------------------------------------------------------ entries are checked before they are stored
ok(S.vitals({}).error && S.vitals({ hr: 'x' }).error && S.vitals({ hr: 400 }).error && S.vitals({ spo2: 101 }).error && S.vitals({ spo2: 30 }).error && S.vitals({ sbp: 30 }).error && S.vitals({ rr: 80 }).error && S.vitals({ co2: 200 }).error, 'impossible vital signs are refused');
ok(/Diastolic/.test(S.vitals({ sbp: 90, dbp: 95 }).error) && !S.vitals({ sbp: 90, dbp: 60 }).error, 'a diastolic at or above the systolic is refused');
{ const v = S.vitals({ hr: '88', sbp: '124', dbp: '70', spo2: '97', rr: '', co2: ' ', depth: 'mod' }); ok(v.k === 'vit' && v.hr === 88 && v.sbp === 124 && v.dbp === 70 && v.spo2 === 97 && v.rr === undefined && v.co2 === undefined && v.depth === 'mod', 'blank fields are left out, the rest become numbers'); }
ok(S.vitals({ spo2: '94,5' }).spo2 === 94.5 && S.vitals({ depth: 'deep' }).depth === 'deep' && S.vitals({ hr: 80, depth: 'nonsense' }).depth === undefined, 'a comma decimal reads; depth alone is a valid entry; an unknown depth is dropped');
ok(S.map(120, 60) === 80 && S.map(98, 54) === 69 && isNaN(S.map(120, '')), 'mean pressure = (systolic + 2 × diastolic) ÷ 3');
ok(S.dose('midaz', 0).error && S.dose('midaz', -1).error && S.dose('midaz', 'x').error && S.dose('other', 5, '').error, 'a dose needs an amount above zero, and an unlisted drug needs a name');
{ const d = S.dose('fent', '12,5'), x = S.dose('other', 4, ' Dexamethasone ', 'mg'); ok(d.k === 'drug' && d.dose === 12.5 && d.unit === 'mcg' && d.name === 'Fentanyl' && x.id === 'x:dexamethasone' && x.name === 'Dexamethasone' && x.unit === 'mg', 'listed drugs carry their unit; an unlisted one keeps the name typed'); }
ok(S.rate('propinf', 25).rate === 25 && S.rate('propinf', 0).rate === 0 && S.rate('propinf', -1).error && S.rate('nope', 5).error && S.rate('dexinf', 0.4).unit === 'mcg/kg/h', 'an infusion rate may be zero (stopped) but not negative');
ok(S.ev('start').cls === 'proc' && S.ev('jaw').cls === 'airway' && S.ev('desat').cls === 'adverse' && S.ev('nope').error && S.ev('o2up', ' 6 L/min ').note === '6 L/min', 'events carry their class and an optional note');
ok(S.aldrete({ act: 2, resp: 2, circ: 2, cons: 2, sat: 2 }) === 10 && S.aldrete({ act: 2, resp: 2, circ: 2, cons: 1, sat: 1 }) === 8 && S.aldrete({}) === 0 && S.aldrete({ act: 5, resp: -3 }) === 2 && S.ALDRETE.length === 5 && S.ALDRETE.every(a => a.opts.length === 3), 'the Aldrete score: five items of 0 to 2');
ok(S.DRUGS.length === 12 && S.DRUGS.every(d => d.steps.length && d.unit) && S.drug('midaz').wait === 240 && S.drug('fent').wait === 180 && S.drug('fent').lateEnd === 900 && S.drug('etom').wait === 60 && S.drug('prop').wait === 120 && S.drug('remi').wait === 180 && S.EVENTS.length === 21 && S.DEPTH.length === 5 && S.MONITORS.length === 8, 'twelve drugs with their waits, twenty-one events, five depths, eight checks');

// ------------------------------------------------------------------ the log stays in time order
{ const r = rec(70); S.add(r, S.dose('midaz', 0.5), at(5)); S.add(r, S.vitals({ hr: 80 }), at(0)); S.add(r, S.ev('start'), at(8)); S.add(r, S.dose('fent', 25), at(3));
  ok(r.log.map(e => e.k).join() === 'vit,drug,drug,ev' && r.t0 === at(0) && r.log[1].name === 'Fentanyl', 'a back-timed entry is filed where its time puts it, and the record starts at the earliest');
  ok(S.add(r, S.ev('end'), at(8)) === 4, 'an entry at the same minute goes after the one already there');
  S.remove(r, 1); ok(r.log.length === 4 && r.log[1].name === 'Midazolam', 'an entry can be removed');
  const e = rec(); S.add(e, S.ev('timeout'), at(0)); S.remove(e, 0); ok(e.log.length === 0 && e.t0 === null, 'removing the only entry empties the record'); }

// ------------------------------------------------------------------ totals, times and extremes
{ const r = rec(70);
  S.add(r, S.vitals({ hr: 88, sbp: 124, dbp: 70, spo2: 97, rr: 16, co2: 36, depth: 'awake' }), at(0)); S.add(r, S.ev('timeout'), at(1));
  S.add(r, S.dose('midaz', 0.5), at(2)); S.add(r, S.dose('fent', 25), at(5)); S.add(r, S.ev('start'), at(7));
  S.add(r, S.vitals({ hr: 80, sbp: 104, dbp: 60, spo2: 93, rr: 10, co2: 44, depth: 'mod' }), at(8)); S.add(r, S.dose('midaz', 0.5), at(8.5)); S.add(r, S.rate('propinf', 25), at(9));
  S.add(r, S.vitals({ hr: 48, sbp: 86, dbp: 48, spo2: 88, rr: 7, co2: 52, depth: 'deep' }), at(13)); S.add(r, S.ev('jaw'), at(13.2)); S.add(r, S.dose('nalox', 0.04), at(14));
  S.add(r, S.rate('propinf', 0), at(15)); S.add(r, S.ev('end'), at(20));
  let s = S.summary(r);
  ok(s.n === 13 && s.vitN === 3 && s.start === at(0) && s.sedStart === at(2) && s.procStart === at(7) && s.procEnd === at(20), 'the first sedative, not the time-out or the baseline, starts the sedation clock');
  ok(s.sedMin === 18 && s.sedEndBy === 'end' && s.procMin === 13, 'without a handover, sedation time runs to the end of the procedure: 18 min');
  const mid = s.totals.filter(x => x.id === 'midaz')[0], fen = s.totals.filter(x => x.id === 'fent')[0];
  ok(mid.total === 1 && mid.n === 2 && mid.perKg === 0.01 && mid.first === at(2) && mid.last === at(8.5) && fen.total === 25 && fen.perKg === 0.36 && s.totals.map(x => x.id).join() === 'midaz,fent,nalox', 'totals by drug, per kilogram, in the order first given');
  ok(s.low.spo2 === 88 && s.low.sbp === 86 && s.low.hr === 48 && s.low.rr === 7 && s.low.map === 61 && s.high.co2 === 52 && s.deepest === 'deep', 'lowest saturation, pressure, rate; highest end-tidal carbon dioxide; deepest level');
  ok(s.gapMin === 7 && s.airway.length === 1 && s.adverse.length === 0 && s.reversal.length === 1 && s.reversal[0].id === 'nalox' && s.rates.length === 2, 'the longest gap in vital signs while sedated is 7 min (13:00 to 20:00); one airway maneuver; one reversal');
  ok(s.flagged.length === 1 && s.flagged[0].t === at(13) && s.flagged[0].flags.length === 6, 'one set crossed the thresholds, six of them');
  S.add(r, S.ev('handoff'), at(31)); S.add(r, S.ald({ act: 2, resp: 2, circ: 2, cons: 2, sat: 1 }), at(30)); s = S.summary(r);
  ok(s.sedMin === 29 && s.sedEndBy === 'handoff' && s.sedEnd === at(31) && s.aldrete.score === 9 && s.aldrete.t === at(30) && s.gapMin === 18, 'a handover moves the end of sedation time to when attendance ended, and exposes the unmonitored stretch');
  const r2 = rec(); S.add(r2, S.dose('nalox', 0.1), at(0)); S.add(r2, S.dose('ondan', 4), at(1)); ok(S.summary(r2).sedStart === null && S.summary(r2).sedMin === null && S.summary(r2).totals[0].perKg === null, 'a reversal agent or an antiemetic does not start the clock; no weight, no per-kilogram figure');
  const r3 = rec(80); S.add(r3, S.rate('dexinf', 0.4), at(0)); ok(S.summary(r3).sedStart === at(0), 'a running infusion does');
  // the note
  const n = S.note(r).split('\n');
  ok(n[0] === 'PROCEDURAL SEDATION RECORD' && /^Procedure: EGD\.$/.test(n[1]) && /First sedative 14:02/.test(n[2]) && /Procedure 14:07–14:20/.test(n[2]) && /Sedation time 29 min \(first sedative to handover at 14:31\)/.test(n[2]), 'the note opens with the procedure and the times');
  ok(n.some(l => l === '  Midazolam 1 mg total (0.01 mg/kg): 0.5 at 14:02, 0.5 at 14:08') && n.some(l => l === '  Fentanyl 25 mcg total (0.36 mcg/kg): 25 at 14:05') && n.some(l => l === '  14:09 Propofol infusion 25 mcg/kg/min (10.5 mL/h)') && n.some(l => l === '  14:15 Propofol infusion stopped'), 'each drug with its total and every dose time; infusion changes with mL/h');
  ok(n.some(l => l === '  14:13  HR 48  BP 86/48 (61)  SpO2 88%  RR 7  EtCO2 52  deep') && n.some(l => /^Vital signs \(3 sets; longest interval while sedated 18 min\):$/.test(l)) && n.some(l => /Lowest SpO2 88%; lowest systolic 86; lowest MAP 61; highest EtCO2 52; deepest level deep\./.test(l)), 'each set of vital signs on a line, then the extremes');
  ok(n.some(l => l === 'Airway interventions: jaw thrust or chin lift.') && n.some(l => l === 'Adverse events: none recorded. Reversal given: naloxone 0.04 mg.') && n.some(l => l === 'Recovery: Aldrete 9/10 at 14:30.'), 'airway, adverse events, reversal and recovery each get a sentence');
  ok(!/undefined|NaN|null/.test(S.note(r)) && S.note(rec()) === '', 'no stray values; an empty record has no note');
  ok(n.some(l => /^Reassessment: 8 timed checks .*; 5 recorded within 2 min; 3 not recorded \(threshold crossing at 14:13, recheck due 14:15; naloxone 0\.04 mg given 14:14, response check due 14:16; scope out at 14:20, scope-out check due 14:20\)\.$/.test(l)) && n.some(l => l === 'Reversal watch: observe for resedation until 16:14, 2 h after the last reversal dose at 14:14.'), 'the note counts the timed checks and names those with no entry; a reversal dose sets a 2-hour watch');
  // the csv and the sheet
  const c = S.csv(r).split('\n');
  ok(c.length === r.log.length + 1 && c[0] === '"time","minutes","type","entry","hr","sbp","dbp","map","spo2","rr","etco2","depth","drug","dose","unit","reassessment"' && /^"14:02","2","drug","Midazolam 0\.5 mg","","","","","","","","","Midazolam","0\.5","mg",""$/.test(c[3]) && /^"14:13","13","vit",.*,"48","86","48","61","88","7","52","deep","","","","Fentanyl 25 mcg \+8:00; Midazolam 0\.5 mg \+4:30; Propofol infusion 25 mcg\/kg\/min \+4:00"$/.test(c[9]), 'the log as CSV: one row an entry, the vital signs in their own columns');
  const sh = S.sheet(r, '<svg class="x"></svg>'); ok(/^<!doctype html>/.test(sh) && sh.indexOf('<svg class="x"></svg>') > 0 && sh.indexOf('PROCEDURAL SEDATION RECORD') > 0 && /hospital record is the legal record/.test(sh) && !/<script/.test(sh) && S.sheet(rec()) === '', 'the saved page carries the chart, the note and the caution, and no script');
  const esc = rec(); esc.pre.ind = '<b>x</b> & y'; S.add(esc, S.ev('note', '<img src=x>'), at(0)); ok(S.sheet(esc).indexOf('&lt;b&gt;x&lt;/b&gt; &amp; y') > 0 && S.sheet(esc).indexOf('<img') < 0, 'typed text is escaped in the saved page'); }

// ------------------------------------------------------------------ thresholds
{ const f = (o, b) => S.flags(Object.assign({ k: 'vit' }, o), b);
  ok(f({ spo2: 89 }).length === 1 && f({ spo2: 90 }).length === 0 && f({ rr: 7 }).length === 1 && f({ rr: 8 }).length === 0 && f({ sbp: 89, dbp: 60 }).length === 1 && f({ sbp: 100, dbp: 45 }).join() === 'MAP under 65' && f({ hr: 49 }).length === 1 && f({ hr: 50 }).length === 0, 'saturation under 90, rate under 8, systolic under 90, mean under 65, heart rate under 50');
  ok(f({ co2: 51 }).join() === 'EtCO₂ over 50' && f({ co2: 47 }, { co2: 36 }).join() === 'EtCO₂ 10 or more from baseline' && f({ co2: 26 }, { co2: 36 }).length === 1 && f({ co2: 45 }, { co2: 36 }).length === 0 && f({ co2: 45 }).length === 0, 'end-tidal carbon dioxide over 50, or 10 either way from the first reading (a fall is a warning too)');
  ok(f({ depth: 'ga' }).join() === 'Unrousable' && f({ depth: 'deep' }).length === 0 && S.flags({ k: 'drug' }).length === 0 && S.flags(null).length === 0, 'an unrousable patient is flagged; deep sedation alone is not'); }

// ------------------------------------------------------------------ the clock strip
{ const r = rec(70); let s = S.since(r, at(0)); ok(s.elapsed === null && s.vit === null && !s.vitDue && !s.active && s.drug === null, 'an empty record asks for nothing');
  S.add(r, S.vitals({ hr: 80, spo2: 97 }), at(0)); s = S.since(r, at(9)); ok(s.elapsed === 540 && s.vit === 540 && !s.vitDue && !s.active, 'before the first sedative, vital signs are never overdue');
  S.add(r, S.dose('midaz', 0.5), at(10)); s = S.since(r, at(11)); ok(s.active && s.vitDue && s.drug.sec === 60 && s.drug.wait === 240 && !s.drug.ready, 'once sedated, a set older than 5 min is due; a midazolam dose cannot be judged for 4 min');
  s = S.since(r, at(14)); ok(s.drug.ready && s.drug.sec === 240, 'at 4 min it can');
  S.add(r, S.vitals({ hr: 78, spo2: 96 }), at(14)); ok(!S.since(r, at(18.9)).vitDue && S.since(r, at(19)).vitDue, 'the next set is due 5 min after the last');
  S.add(r, S.dose('nalox', 0.04), at(15)); ok(S.since(r, at(16)).drug.id === 'midaz', 'the last dose shown is the last sedative, not the reversal');
  S.add(r, S.dose('fent', 25), at(16)); s = S.since(r, at(18)); ok(s.drug.id === 'fent' && !s.drug.ready && !s.drug.late && S.since(r, at(19)).drug.ready && /5–15 min/.test(S.since(r, at(19)).drug.late) && /5–15/.test(S.since(r, at(30)).drug.late) && S.since(r, at(31.1)).drug.late === '', 'fentanyl can be judged from 3 min, and the strip keeps warning of the respiratory peak until 15 min');
  S.add(r, S.ev('end'), at(22)); ok(S.since(r, at(30)).active && S.since(r, at(30)).vitDue, 'vital signs stay due after the scope is out');
  S.add(r, S.ev('recov'), at(31)); ok(!S.since(r, at(40)).active && !S.since(r, at(40)).vitDue, 'until recovery criteria are met');
  const n = rec(); S.add(n, S.dose('prop', 10), at(0)); ok(!S.since(n, at(0.9)).vitDue && S.since(n, at(1.1)).vitDue, 'sedated with no vital signs at all: due after a minute');
  ok(S.mmss(0) === '0:00' && S.mmss(65) === '1:05' && S.mmss(600) === '10:00' && S.mmss(null) === '–' && S.clock(at(0)) === '14:00' && S.date(at(0)) === '2026-12-08', 'times print as m:ss and HH:MM'); }

// ------------------------------------------------------------------ infusions in mL/h, and the reference doses
ok(S.mlh('propinf', 25, 70) === 10.5 && S.mlh('propinf', 5, 70) === 2.1 && S.mlh('propinf', 50, 100) === 30 && S.mlh('dexinf', 0.6, 70) === 10.5 && S.mlh('dexinf', 0.2, 80) === 4 && isNaN(S.mlh('propinf', 25, '')), 'propofol 25 mcg/kg/min at 70 kg is 10.5 mL/h at 10 mg/mL; dexmedetomidine 0.6 mcg/kg/h at 70 kg is 10.5 mL/h at 4 mcg/mL');
{ const d = S.doses('70', false), row = (drug, use) => d.rows.filter(r => r[0] === drug && (!use || r[1] === use))[0];
  ok(d.rows.length === 13 && d.rows.every(r => r.length === 4 && r.every(c => typeof c === 'string' && c)), 'thirteen rows of four cells');
  ok(/^35 mg over 3–5 min/.test(row('Propofol', 'Label: sedation initiation')[2]) && /= 10\.5–31\.5 mL\/h$/.test(row('Propofol', 'Label: sedation maintenance')[2]) && /= 2\.1–21 mL\/h$/.test(row('Propofol', 'Already intubated, ICU')[2]), 'propofol at 70 kg: 35 mg; 10.5–31.5 mL/h; 2.1–21 mL/h');
  ok(/^70 mcg over 10 min \(1 mcg\/kg\)$/.test(row('Dexmedetomidine', 'Label load')[2]) && /= 3\.5–17\.5 mL\/h$/.test(row('Dexmedetomidine', 'Infusion')[2]) && /^10\.5 mg once/.test(row('Ketamine')[2]) && /^7 mg, then 3\.5 mg/.test(row('Etomidate')[2]) && /^5 mg over 1 min$/.test(row('Remimazolam')[2]), 'dexmedetomidine, ketamine, etomidate and remimazolam at 70 kg');
  const o = S.doses(70, true), orow = (drug, use) => o.rows.filter(r => r[0] === drug && (!use || r[1] === use))[0];
  ok(/^35 mcg over 10 min \(0\.5 mcg\/kg\)$/.test(orow('Dexmedetomidine', 'Label load')[2]) && /^2\.5–5 mg over 1 min/.test(orow('Remimazolam')[2]) && /^1\.25–2\.5 mg/.test(orow('Remimazolam')[3]) && /1\.5 mg at first/.test(orow('Midazolam')[3]) && /3\.5 mg/.test(orow('Midazolam')[3]), 'older or frail: half the dexmedetomidine load, the smaller remimazolam doses, the midazolam limits');
  ok(S.doses('').error && S.doses(20).error && S.doses(400).error && S.doses('x').error && !S.doses(30).error && !S.doses(300).error, 'weights from 30 to 300 kg'); }

// ------------------------------------------------------------------ the example record
{ const now = at(60), r = S.example(now), s = S.summary(r);
  ok(r.log.length === 18 && r.log.every((e, i) => !i || e.t >= r.log[i - 1].t) && r.log[r.log.length - 1].t <= now && s.vitN === 7 && s.sedMin === 25 && s.sedEndBy === 'handoff' && s.low.spo2 === 88 && s.flagged.length === 1 && s.aldrete.score === 8 && s.gapMin === 5, 'the example: 18 entries in order, ending before now; 25 min of sedation; one flagged set');
  ok(s.totals.map(x => x.name + ' ' + x.total).join() === 'Fentanyl 25,Midazolam 1' && s.adverse.length === 1 && s.airway.length === 2 && r.pre.kg === '78' && Object.keys(r.pre.mon).length === 8, 'fentanyl then midazolam; one adverse event and two airway steps; every check ticked');
  ok(JSON.stringify(JSON.parse(JSON.stringify(r))) === JSON.stringify(r) && S.note(JSON.parse(JSON.stringify(r))) === S.note(r), 'a record survives being stored as text'); }

// ------------------------------------------------------------------ v8.19: reassessment at the expected peak
{ const ids = Object.keys(S.CHECKS), all = ids.reduce((a, id) => a.concat(S.CHECKS[id]), []).concat(S.INFCHECKS.propinf, S.INFCHECKS.dexinf), F = ['depth', 'rr', 'co2', 'spo2', 'sbp', 'hr'];
  ok(ids.join() === 'midaz,fent,prop,remi,ket,etom,nalox,flum,phen' && ids.every(id => S.drug(id)) && Object.keys(S.INFCHECKS).join() === 'propinf,dexinf' && Object.keys(S.INFCHECKS).every(id => S.inf(id)), 'nine drugs and both infusions carry a reassessment time; lidocaine, ondansetron and glycopyrrolate do not');
  ok(ids.filter(id => S.drug(id).wait > 0).every(id => S.CHECKS[id][0].at === S.drug(id).wait), 'the first check falls at the earliest time the strip says the dose can be judged');
  ok(all.every(c => c.from >= 0 && c.from <= c.at && c.fields.length && c.fields.every(f => F.indexOf(f) >= 0) && c.short && c.title && c.look && !/—/.test(c.title + c.look)), 'every check has a window that opens no later than it falls due, something to look at, and values that count');
  ok(S.CHECKS.midaz[0].at === 240 && S.CHECKS.fent.map(c => c.at).join() === '180,480' && S.CHECKS.fent[1].from === 300 && S.CHECKS.prop[0].at === 120 && S.CHECKS.remi[0].at === 180 && S.CHECKS.etom[0].at === 60 && S.CHECKS.nalox[0].at === 120 && S.CHECKS.flum.map(c => c.at).join() === '60,360' && S.CHECKS.phen[0].at === 120 && S.INFCHECKS.propinf[0].at === 300 && S.INFCHECKS.dexinf.map(c => c.at).join() === '600,1200', 'midazolam 4 min; fentanyl 3 and 8 (a look from 5 counts); propofol 2; remimazolam 3; etomidate 1; naloxone 2; flumazenil 1 and 6; phenylephrine 2; propofol rate 5; dexmedetomidine 10 and 20');
  ok(S.LATE === 120 && S.STALE === 1800 && S.WATCH === 7200 && S.ROUTINE === 300 && S.checks(rec(), at(0)).list.length === 0 && S.checks(rec(), at(0)).alert === '' && S.checkNote(rec()) === '', 'an empty record asks for nothing'); }
{ // one dose of midazolam, followed through
  const r = rec(70); S.add(r, S.vitals({ hr: 80, sbp: 120, dbp: 70, spo2: 97, rr: 16, depth: 'awake' }), at(-1)); S.add(r, S.dose('midaz', 0.5), at(0));
  let k = S.checks(r, at(1)); const c = k.list[0];
  ok(k.list.length === 1 && c.kind === 'drug' && c.name === 'Midazolam 0.5 mg' && c.due === at(4) && c.from === at(3.5) && c.state === 'wait' && k.alert === '' && k.due.length === 0 && k.stats.open === 1 && k.stats.n === 0, 'a dose starts one check, due 4 min later; until then nothing is asked');
  ok(k.routine && k.routine.due === at(4) && k.routine.state === 'wait' && k.open.length === 2 && k.next && k.next.due === at(4), 'the standing 5-minute set runs beside it');
  ok(S.checks(r, at(3.99)).alert === '' && S.checks(r, at(4)).alert === 'due' && S.checks(r, at(4)).due.length === 2 && S.checks(r, at(5.99)).alert === 'due' && S.checks(r, at(6)).alert === 'over' && S.checks(r, at(6)).list[0].state === 'over', 'due at 4:00, overdue from 6:00');
  const early = JSON.parse(JSON.stringify(r)); S.add(early, S.vitals({ depth: 'mod' }), at(3.4)); ok(S.checks(early, at(5)).list[0].state === 'due', 'a look more than 30 s early does not count');
  const bp = JSON.parse(JSON.stringify(r)); S.add(bp, S.vitals({ hr: 78, sbp: 118, dbp: 66 }), at(4.2)); k = S.checks(bp, at(4.5));
  ok(k.list[0].state === 'due' && k.routine.state === 'wait' && k.routine.due === at(9.2) && k.due.length === 1, 'pressure and heart rate alone restart the 5-minute clock but are not a look at a sedative');
  const tap = JSON.parse(JSON.stringify(r)); S.add(tap, S.vitals({ depth: 'mod' }), at(3.5)); k = S.checks(tap, at(4.5));
  ok(k.list[0].state === 'done' && k.list[0].lag === -30 && k.list[0].doneAt === at(3.5) && k.list[0].by === 2 && k.byVit[2].length === 1 && k.bySrc[1][0].state === 'done' && k.routine.state === 'due' && k.alert === 'due' && k.stats.done === 1 && k.stats.n === 1, 'the depth alone, from 30 s before, is the look; it does not stand in for a set of vital signs');
  ok(S.since(tap, at(4.5)).vit === 330 && S.since(tap, at(4.5)).vitDue && S.since(tap, at(4.5)).vitAt === at(4) && !S.since(tap, at(3.9)).vitDue && S.hasNum(tap.log[0]) && !S.hasNum(tap.log[2]), 'the strip counts from the last set that holds a number');
  const on = JSON.parse(JSON.stringify(r)); S.add(on, S.vitals({ spo2: 96, rr: 14 }), at(6)); const late = JSON.parse(JSON.stringify(r)); S.add(late, S.vitals({ spo2: 96, rr: 14 }), at(6.02));
  ok(S.checks(on, at(7)).list[0].state === 'done' && S.checks(on, at(7)).list[0].lag === 120 && S.checks(late, at(7)).list[0].state === 'late' && S.checks(late, at(7)).stats.late === 1 && S.checks(late, at(7)).alert === '', 'recorded within 2 min is on time; after that it is late, and the prompt clears either way'); }
{ // fentanyl asks twice; the second look can be any time in the 5 to 15 min window, up to 8 min
  const r = rec(70); S.add(r, S.dose('fent', 25), at(0)); let k = S.checks(r, at(1));
  ok(k.list.length === 2 && k.list.map(c => c.short).join() === 'peak check,breathing check' && k.list[1].due === at(8) && k.list[1].from === at(5) && k.list[0].id !== k.list[1].id && k.routine.due === at(1), 'fentanyl: a peak check at 3 min and a breathing check at 8');
  S.add(r, S.vitals({ spo2: 97, rr: 14, depth: 'min' }), at(3)); k = S.checks(r, at(4)); ok(k.list[0].state === 'done' && k.list[1].state === 'wait' && k.alert === '', 'the 3-minute set answers the first only');
  const a = JSON.parse(JSON.stringify(r)); S.add(a, S.vitals({ spo2: 96, rr: 12, depth: 'mod' }), at(5)); ok(S.checks(a, at(8.5)).list[1].state === 'done' && S.checks(a, at(8.5)).list[1].lag === -180, 'a set at 5 min is inside the window and answers the second');
  ok(S.checks(r, at(8)).alert === 'due' && S.checks(r, at(8)).due.map(c => c.kind).join() === 'drug,routine' && S.checks(r, at(10)).alert === 'over', 'with no look by 8 min it asks, with the 5-minute set');
  const d = JSON.parse(JSON.stringify(r)); S.add(d, S.vitals({ depth: 'mod' }), at(6)); ok(S.checks(d, at(8.5)).list[1].state === 'due' && S.CHECKS.fent[1].fields.join() === 'rr,co2,spo2' && S.CHECKS.fent[0].fields.indexOf('depth') === 0, 'the depth alone answers the peak check but not the breathing check: that one wants a breathing value'); }
{ // repeated doses
  const p = rec(70); S.add(p, S.dose('prop', 10), at(0)); S.add(p, S.dose('prop', 10), at(1)); let k = S.checks(p, at(1.5));
  ok(k.list.map(c => c.state).join() === 'redosed,wait' && k.stats.redosed === 1 && k.stats.n === 0 && k.list[0].endAt === at(1), 'propofol repeated before its check fell due: the first check passes to the new dose');
  const m = rec(70); S.add(m, S.dose('midaz', 0.5), at(0)); S.add(m, S.dose('midaz', 0.5), at(5)); k = S.checks(m, at(6));
  ok(k.list.map(c => c.state).join() === 'missed,wait' && k.stats.missed === 1 && k.stats.n === 1 && k.alert === 'over' && k.due.length === 1 && k.due[0].kind === 'routine', 'midazolam repeated after 5 min with no look recorded: the first check counts as not recorded, and only the 5-minute set is still asked for');
  const tw = rec(70); S.add(tw, S.dose('prop', 10), at(0)); S.add(tw, S.dose('prop', 10), at(0)); k = S.checks(tw, at(1)); ok(k.list.length === 2 && k.list[0].id !== k.list[1].id && /#2$/.test(k.list[1].id), 'two doses stamped at the same instant keep separate checks');
  const f = rec(70); S.add(f, S.dose('flum', 0.2), at(0)); S.add(f, S.dose('flum', 0.2), at(1)); S.add(f, S.dose('flum', 0.2), at(2)); k = S.checks(f, at(2.5));
  ok(k.list.length === 6 && k.list.filter(c => c.state === 'redosed').length === 4 && k.list.filter(c => c.state === 'wait').length === 2 && k.stats.missed === 0 && k.routine === null, 'a reversal agent repeated by its regimen is never a missed check, and does not start the 5-minute clock');
  ok(k.watch && k.watch.t === at(2) && k.watch.until === at(122) && k.watch.on && k.watch.names.join() === 'flumazenil' && !S.checks(f, at(123)).watch.on && S.checks(p, at(2)).watch === null, 'resedation is watched for 2 h after the last reversal dose');
  ok(/^Reversal watch: observe for resedation until 16:02, 2 h after the last reversal dose at 14:02\.$/m.test(S.note(f)), 'and the note says until when'); }
{ // infusions: asked after a start or an increase
  const r = rec(70); S.add(r, S.rate('propinf', 25), at(0)); S.add(r, S.rate('propinf', 10), at(2)); S.add(r, S.rate('propinf', 50), at(3)); let k = S.checks(r, at(4));
  ok(k.list.length === 2 && k.list[0].state === 'redosed' && k.list[1].state === 'wait' && k.list[1].due === at(8) && k.list[1].name === 'Propofol infusion 50 mcg/kg/min' && k.list[1].from === at(6), 'propofol infusion: a check 5 min after a start or an increase, none after a decrease');
  const d = rec(70); S.add(d, S.rate('dexinf', 0.4), at(0)); k = S.checks(d, at(1)); ok(k.list.map(c => c.due).join() === [at(10), at(20)].join() && k.list.map(c => c.short).join() === 'onset check,peak check', 'dexmedetomidine: at 10 and 20 min');
  S.add(d, S.rate('dexinf', 0), at(5)); ok(S.checks(d, at(6)).list.every(c => c.state === 'redosed'), 'stopping the infusion withdraws them'); }
{ // scope out, threshold crossings, handover
  const r = rec(70); S.add(r, S.vitals({ spo2: 88, hr: 80 }), at(-2)); S.add(r, S.ev('end'), at(-1)); ok(S.checks(r, at(0)).list.length === 0, 'before any sedative neither scope out nor a low baseline asks for anything');
  S.add(r, S.dose('fent', 25), at(0)); S.add(r, S.vitals({ spo2: 97, rr: 14, depth: 'min' }), at(3)); S.add(r, S.vitals({ spo2: 86, rr: 7 }), at(6)); let k = S.checks(r, at(6.2)); let fl = k.list.filter(c => c.kind === 'flag')[0];
  ok(fl && fl.due === at(8) && fl.from === at(6.5) && fl.fields.join() === 'spo2,rr' && /SpO₂ under 90%, Respiratory rate under 8/.test(fl.title) && fl.state === 'wait' && k.list.filter(c => c.key === 'resp')[0].state === 'done', 'a set that crosses a threshold asks for those values again within 2 min');
  const hr = JSON.parse(JSON.stringify(r)); S.add(hr, S.vitals({ hr: 70, sbp: 110, dbp: 60 }), at(7)); ok(S.checks(hr, at(7.5)).list.filter(c => c.kind === 'flag')[0].state === 'wait', 'a set without them does not answer it');
  S.add(r, S.vitals({ spo2: 87, rr: 9 }), at(7)); k = S.checks(r, at(7.2)); ok(k.list.filter(c => c.kind === 'flag').map(c => c.state).join() === 'done,wait' && k.list.filter(c => c.kind === 'flag')[1].fields.join() === 'spo2', 'and if they are still across, the new set asks again');
  S.add(r, S.vitals({ spo2: 95, rr: 12, depth: 'mod' }), at(8)); S.add(r, S.ev('end'), at(12)); k = S.checks(r, at(12.5)); const en = k.list.filter(c => c.kind === 'ev')[0];
  ok(en && en.due === at(12) && en.state === 'due' && en.name === 'Scope out' && k.alert === 'due' && S.checks(r, at(14)).list.filter(c => c.kind === 'ev')[0].state === 'over', 'scope out asks for a look straight away');
  S.add(r, S.vitals({ depth: 'mod' }), at(12.8)); ok(S.checks(r, at(13)).list.filter(c => c.kind === 'ev')[0].state === 'done', 'and a depth answers it');
  const h = rec(70); S.add(h, S.dose('fent', 25), at(0)); S.add(h, S.ev('handoff'), at(4)); k = S.checks(h, at(30));
  ok(k.list.map(c => c.state).join() === 'missed,closed' && k.open.length === 0 && k.routine === null && k.alert === '' && k.stats.n === 1 && k.stats.closed === 1 && !k.stale, 'handover ends the prompts: a check already due is not recorded, one not yet due is closed');
  ok(/^Reassessment: 1 timed check \(dose peaks, rate changes, threshold crossings, scope out\); 0 recorded within 2 min; 1 not recorded \(fentanyl 25 mcg given 14:00, peak check due 14:03\)\.$/m.test(S.note(h)), 'the note says which check has no entry'); }
{ // the standing set, and a record left idle
  const r = rec(70); S.add(r, S.vitals({ hr: 80, spo2: 97 }), at(-10)); S.add(r, S.dose('prop', 10), at(0)); let k = S.checks(r, at(0.5));
  ok(k.routine.due === at(1) && k.routine.state === 'wait' && S.checks(r, at(1)).routine.state === 'due' && S.checks(r, at(3)).routine.state === 'over' && /5 min since the last set/.test(k.routine.title), 'a baseline taken long before the first dose does not make the first set overdue at once: it is due a minute after the dose');
  S.add(r, S.vitals({ hr: 78, sbp: 110, dbp: 60, spo2: 96, rr: 14, depth: 'mod' }), at(2)); k = S.checks(r, at(31.9));
  ok(k.routine.due === at(7) && k.routine.state === 'over' && k.alert === 'over' && !k.stale && k.idle === 1794, 'thirty minutes without an entry still alerts');
  k = S.checks(r, at(32.1)); ok(k.stale && k.alert === '' && k.due.length === 1 && k.idle === 1806, 'after that the prompts pause until something is recorded');
  S.add(r, S.vitals({ hr: 76, spo2: 97 }), at(40)); ok(!S.checks(r, at(41)).stale && S.checks(r, at(41)).alert === '' && S.checks(r, at(45)).alert === 'due', 'a new entry resumes them'); }
{ // a depth tapped alone is a look, not a set
  const r = rec(70); S.add(r, S.vitals({ hr: 80, sbp: 120, dbp: 70, spo2: 97 }), at(0)); S.add(r, S.dose('midaz', 0.5), at(1)); S.add(r, S.vitals({ depth: 'mod' }), at(5)); S.add(r, S.vitals({ hr: 78, spo2: 96, depth: 'mod' }), at(9)); S.add(r, S.ev('end'), at(12));
  const s = S.summary(r); ok(s.vitN === 3 && s.setN === 2 && s.lookN === 1 && s.gapMin === 8 && s.deepest === 'mod', 'two sets and one depth check; the depth check does not shorten the longest gap between sets');
  ok(/^Vital signs \(2 sets and 1 depth check; longest interval while sedated 8 min\):$/m.test(S.note(r)) && /^  14:05  moderate$/m.test(S.note(r)), 'the note counts them apart and still lists the look'); }
{ // the recorder's page explains the prompts from the same table
  const t = K.learnTopics.sed_record, i = t.blocks.findIndex(b => b.h === 'When it asks you to reassess'), tb = t.blocks[i + 2].table;
  ok(i > 0 && i < t.blocks.findIndex(b => b.h === 'What an anesthesia record holds') && tb.head.join('|') === 'Drug|Asks after|Why then, and what to look at' && JSON.stringify(tb.rows) === JSON.stringify(S.checkRows()) && t.blocks[i + 3].ul.length === 8 && /locked phone does not ring/.test(t.blocks[i + 4].note) && t.blocks[i + 5].fold === 'Where the times come from' && t.blocks[i + 5].blocks[0].ul.length === 11, 'the page has a section on the prompts: the table the engine uses, how they behave, their limits, and where each time comes from');
  ok(/asks for a reassessment when each dose is due to peak/.test(t.blocks[0].p) && /reassess/.test(t.alt) && !/—/.test(JSON.stringify(t.blocks.slice(i, i + 6))), 'and its opening line says so'); }
{ // the example, the note, the csv and the reference rows
  const ex = S.example(at(27)), k = S.checks(ex, at(27)), st = k.stats;
  ok(st.n === 6 && st.done === 5 && st.late === 1 && st.missed === 0 && st.open === 0 && k.open.length === 0 && k.alert === '' && k.list.map(c => c.kind).join() === 'drug,drug,drug,drug,flag,ev', 'the example record: six checks, five on time, the scope-out look 4 min late');
  ok(S.checkNote(ex) === 'Reassessment: 6 timed checks (dose peaks, rate changes, threshold crossings, scope out); 5 recorded within 2 min; 1 later (scope out at 14:21, recorded 14:25).' && S.note(ex).split('\n').indexOf(S.checkNote(ex)) > 0 && !/Reversal watch/.test(S.note(ex)) && !/undefined|NaN|null/.test(S.note(ex)), 'its note carries one sentence on reassessment, and no reversal watch');
  const c = S.csv(ex).split('\n'); ok(/,"Fentanyl 25 mcg \+3:00"$/.test(c[4]) && /,"Fentanyl 25 mcg \+8:00; Midazolam 0\.5 mg \+4:00"$/.test(c[6]) && /,"threshold recheck \+2:30"$/.test(c[14]) && /,"scope out \+4:00"$/.test(c[16]) && c.every(l => l.split('","').length === 16), 'the csv names the checks each set answered');
  const rows = S.checkRows(); ok(rows.length === 11 && rows[0].join('|').indexOf('Midazolam|4:00|Can be judged now') === 0 && rows[1][1] === '3:00 and 8:00' && rows[10][0] === 'Dexmedetomidine infusion, started or raised' && rows[10][1] === '10:00 and 20:00' && rows.every(r => r.length === 3 && r[2].length > 20), 'the reference rows are built from the same times the prompts use');
  ok(JSON.stringify(S.checks(JSON.parse(JSON.stringify(ex)), at(27)).stats) === JSON.stringify(st), 'the checks are derived from the log: a stored record gives the same answer'); }

// ------------------------------------------------------------------ the pages
const L = K.learnTopics, G = S.GUIDE, R = S.RECORD;
const flat = (bl) => bl.reduce((a, b) => a.concat([b], b.blocks ? flat(b.blocks) : []), []);
const text = (t) => flat(t.blocks).map(b => [b.h, b.p, b.note, typeof b.fold === 'string' ? b.fold : '', b.title, b.sub].concat(b.ul || [], b.ol || [], b.table ? b.table.head.concat(...b.table.rows) : []).filter(Boolean).join(' ')).join(' ');
ok(K.learnCount === BEFORE.count + 3 && K.learnCount === 35 && L.sed_guide === G && L.sed_record === R && L.proc_g_sed.hub === 'sed', 'three pages added to Procedures: the reference, the recorder and the group page');
ok(K.learnGroups.length === BEFORE.groups + 1 && K.learnGroups.map(g => g.ids.length).join() === '1,6,5,3,6,4,3,4,3' && K.learnGroups[3].key === 'sed' && K.learnGroups[3].hub === 'proc_g_sed' && K.learnGroups[3].ids.join() === 'proc_g_sed,sed_guide,sed_record' && K.learnGroups[2].key === 'airway', 'a ninth group, placed after Airway');
ok(K.HUBS.length === BEFORE.hubs + 1 && K.HUBS[2].key === 'sed' && K.HUBS[2].ids.join() === 'sed_guide,sed_record' && K.HUBS[2].kicker && K.short('sed_guide') === 'Sedation' && K.short('sed_record') === 'Sedation recorder' && K.short('rsi_buddy') === 'Intubation buddy' && K.short('proc_cvc') === 'Central line', 'eight hubs; short names for the new pages and the old');
const secs = G.blocks.filter(b => b.sec);
ok(secs.length === 15 && S.SECS.length === 15 && secs.every(s => /^sd-/.test(s.sec) && s.title && s.sub && s.alt && s.blocks.length) && new Set(S.SECS).size === 15, 'the reference page has fifteen numbered sections, each with a title, a line and search words');
ok(G.blocks.filter(b => b.h).map(b => b.h).join('|') === 'Decide|The drugs|During|Variations and evidence|Afterward' && G.blocks.filter(b => b.secctl).length === 1, 'under five headings, with one open-all control');
ok(Object.keys(K.alias).length === BEFORE.alias + 15 && S.SECS.every(id => { const a = K.alias['sed_' + id.slice(3)]; return a && a[0] === 'sed_guide' && a[1] === 'sec-' + id; }) && K.alias.rsi_preox[0] === 'proc_rsi', 'every section has an id that opens it; the intubation aliases are untouched');
{ const other = require('../src/rsi3.js'), taken = (K.learnTopics.proc_rsi.blocks.filter(b => b.sec).map(b => b.sec)); ok(S.SECS.every(id => taken.indexOf(id) < 0), 'section ids do not collide with the intubation page'); }
ok(K.hubSecs.sed_guide.length === 6 && K.hubSecs.sed_guide.every(x => S.SECS.indexOf(x[0].slice(4)) >= 0), 'the group card offers six jumps, each to a real section');
const widgets = (t) => flat(t.blocks).filter(b => b.widget).map(b => b.widget).join();
ok(widgets(G) === 'seddose,sedclock' && widgets(R) === 'sedrec' && widgets(L.proc_g_sed) === 'prochub:sed', 'the widgets: reference doses and the dose clock; the recorder; the group cards');
{ const known = ['drips_sed'], gos = flat(G.blocks).concat(flat(R.blocks), flat(L.proc_g_sed.blocks)).filter(b => b.go).reduce((a, b) => a.concat(b.go), []);
  ok(gos.length >= 10 && gos.every(g => L[g[0]] || K.alias[g[0]] || known.indexOf(g[0]) >= 0) && gos.every(g => g[1] && g[2]), 'every link goes to a page that exists and says where it goes'); }
{ const tabs = flat(G.blocks).concat(flat(R.blocks)).filter(b => b.table); ok(tabs.length >= 16 && tabs.every(b => b.table.rows.length && b.table.rows.every(r => r.length === b.table.head.length && r.every(c => typeof c === 'string'))), 'every table row has as many cells as its head'); }
{ const src = G.blocks.filter(b => b.src)[0].src, rs = R.blocks.filter(b => b.src)[0].src;
  ok(src.length >= 35 && rs.length === 9 && src.concat(rs).every(x => /\d{4}/.test(x) || /DailyMed/.test(x)) && new Set(src).size === src.length, 'thirty-five or more sources on the reference page, nine on the recorder, none repeated');
  ['Bailey PL', 'Wadhwa V', 'Chen SH', 'Riphaus A', 'Kim MG', 'Tandon M', 'Saunders R', 'Nay MA', 'Lin Y', 'Hayat U', 'Rehman A', 'Alshamsi F', 'Chaudhuri D', 'Bellolio MF', 'Aldrete JA', 'Chernik DA', 'Triantafyllou K', 'Gralnek IM'].forEach(a => ok(src.some(x => x.indexOf(a) === 0 || x.indexOf(a) > 0), 'cites ' + a)); }
{ const g = text(G), r = text(R);
  ['0.82 (0.63–1.07)', '0.92 (0.64–1.32)', '0.61, 0.38–0.99', '97.34%', '13.04% against 42.86%', '1.09% against 6.88%', '7.8 minutes after propofol against 18.4', '34.38% against 51.56%', '9.4% with high flow against 33.5%', '2.0% against 21.2%', '0% against 8.4%', '5.2% against 27.2%',
    '0.59, 0.43–0.81', '0.61 (0.49–0.77)', '1.44, 1.16–1.79', '20% of the intubated against 6%', '3.85 (1.46–10.25)', '4.17 (1.82–9.57)', '6.58 (4.91–8.81)', '2.59 (1.01–6.64)', '53% against 45%', '40.2 per 1,000', 'eleven of the twelve', '0.40 (0.28–0.57)', '0.36 (0.26–0.48'].forEach(x => ok(g.indexOf(x) >= 0, 'the figure is on the page: ' + x));
  ['10 mg slowly', '0.5 mg over at least 2 minutes', '12.5–25 mcg', '5 to 15 minutes', '25–75 mcg/kg/min', '10.5 mL an hour', '2.5–5 mg over 1 minute', '0.2 mcg/kg/h', '0.15 mg/kg', '0.1–0.2 mg every 2–3 minutes', '0.04 mg', '0.2 mg over 15 seconds', '120 minutes', '2 hours for clear liquids', 'no more than 1.5 mg', '3.5 mg'].forEach(x => ok(g.indexOf(x) >= 0, 'the dose or interval is on the page: ' + x));
  ok(/does not show|does not establish/i.test(g) && (g.match(/What this does not show/g) || []).length >= 4 && /No randomized trial exists/.test(g) && /observational/.test(g), 'each block of evidence says what it does not show');
  ok(/not standing orders/.test(g) && /privileges/.test(g) && /legal record/.test(r) && /identifies the patient/.test(r) && /name or record number/.test(r), 'the cautions: not an order set; the hospital record is the record; no identifiers');
  const all = g + ' ' + r + ' ' + text(L.proc_g_sed);
  ok(all.indexOf('—') < 0 && !/\b(anaesthe|haemodynamic|hypoxaemia|apnoea|haematemesis|manoeuvre|oesophag|randomised|oxygenation index)/i.test(all) && /anesth/.test(all) && /hematemesis/.test(all) && /maneuver/.test(all), 'American spelling (v8.46) and no em dashes in the running text');
  ok(/epinephrine|norepinephrine/.test(all) === false && !/adrenaline|noradrenaline|suxamethonium|pethidine/i.test(all), 'US drug names only');
  ok(G.title === 'Sedation: plan, drugs and evidence' && G.short === 'Sedation' && R.title === 'Sedation recorder' && L.proc_g_sed.title === 'Procedural sedation' && G.kicker && R.kicker && G.alt && R.alt, 'titles, short names and search words'); }

console.log('sed ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
