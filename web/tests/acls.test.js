// v8.43: the ACLS buddy. The arrest read from its record at chosen moments: the two minutes between rhythm checks, what
// each cycle is for on the shockable and the non-shockable side and when the two cross, epinephrine's three-to-five-minute
// window, the antiarrhythmic doses, ROSC and a second arrest; the record as text; the doses that depend on weight; the fast
// and slow pathways for every answer; the lists. Every figure is checked against the numbers of the 2025 algorithms.
// v8.44: the to-do list (open, overdue, closed by a tick, by being set aside or by the record itself), the reversible causes
// as a list to tick, what the rhythm-check card names as still to do, and where the code is on the tree.
// v8.45: the energy of the next shock (the guideline's range, or the reader's own list), the words to say at each moment
// of a code, the recap, and the tree's next antiarrhythmic dose.
global.window = global;
['proc', 'proc2', 'proc3', 'rsi', 'rsi2', 'rsi3', 'sed', 'sed2', 'ctube'].forEach(f => require('../src/' + f + '.js'));
const A = require('../src/acls.js'), K = global.PFT_PROC;
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ' — got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b));
const T0 = new Date(2027, 0, 1, 14, 2, 10).getTime(), at = (s) => T0 + s * 1000;
const rec = (list) => { const r = A.blank(); list.forEach(x => r.ev.push({ t: at(x[0]), k: x[1], x: x[2] })); return r; };
const S = (list, s) => A.state(rec(list), at(s)), P = (list, s, wt) => { const r = rec(list); if (wt) r.wt = wt; return A.prompt(r, at(s)); };

/* ---------------------------------------------------------------- the constants are the guideline's */
ok(A.CYCLE_S === 120 && A.EPI_LO_S === 180 && A.EPI_HI_S === 300 && A.ATRO_MAX === 3 && A.RATE >= 100 && A.RATE <= 120, 'two minutes of CPR, epinephrine every 3 to 5 minutes, atropine to 3 mg, a metronome between 100 and 120');
eq([A.clock(0), A.clock(59), A.clock(60), A.clock(754), A.clock(-3), A.clock(3600)], ['00:00', '00:59', '01:00', '12:34', '00:00', '60:00'], 'the clock reads minutes and seconds');
eq(A.wall(T0), '14:02:10', 'the time on the wall');

/* ---------------------------------------------------------------- before the start, and the first rhythm check */
let p = A.prompt(A.blank(), T0); ok(p.phase === 'ready' && p.head === 'Start CPR' && p.tasks.length === 2, 'before the clock: start CPR, ventilate, attach the monitor');
let s = S([[0, 'start']], 20); ok(s.running && s.first && s.checkDue && s.elapsed === 20 && s.cycle === 0 && s.path === null && s.epiStatus === 'later', 'after the start the rhythm check is due as soon as the monitor is on');
ok(P([[0, 'start']], 20).phase === 'check' && /Check the rhythm/.test(P([[0, 'start']], 20).head), 'and the page asks for it');

/* ---------------------------------------------------------------- the shockable side */
const VF = [[0, 'start'], [30, 'shock']];
s = S(VF, 31); ok(s.inCycle && !s.checkDue && s.cycleLeft === 119 && s.shocks === 1 && s.step === 'access' && s.epiStatus === 'later' && s.cycle === 1, 'first shock: two minutes of CPR begin, and this cycle is for access');
p = P(VF, 60); ok(p.phase === 'cpr' && p.sub === 'Rhythm check in 01:30' && p.tasks.join('|') === 'IV access; IO if IV is not quick', 'the page counts down and names the job');
s = S(VF, 150); ok(s.cycleLeft === 0 && s.checkDue && !s.first, 'at two minutes the rhythm check is due'); ok(S(VF, 149).cycleLeft === 1 && !S(VF, 149).checkDue && S(VF, 400).cycleLeft === 0, 'not a second early, and it stays due');
ok(P(VF, 150).phase === 'check' && /Change the compressor/.test(P(VF, 150).sub), 'with a reminder to change the compressor');
const VF2 = VF.concat([[152, 'shock']]); s = S(VF2, 160); ok(s.shocks === 2 && s.step === 'epi' && s.epiStatus === 'now' && s.cycleLeft === 112, 'second shock: epinephrine now');
p = P(VF2, 160); eq(p.tasks, ['Epinephrine 1 mg now', 'IV access; IO if IV is not quick', 'Consider an advanced airway, with capnography'], 'the second cycle: epinephrine and the airway, and access if none has been logged');
ok(P(VF.concat([[60, 'access']]), 61).tasks.length === 0 && P(VF.concat([[60, 'access'], [152, 'shock']]), 160).tasks.join('|') === 'Epinephrine 1 mg now|Consider an advanced airway, with capnography', 'once access is logged it is not asked for again');
const VF2e = VF2.concat([[170, 'epi'], [200, 'airway']]); p = P(VF2e, 210); ok(p.tasks.length === 0 && S(VF2e, 210).epi === 1 && S(VF2e, 210).epiStatus === 'wait' && S(VF2e, 210).epiIn === 140 && S(VF2e, 210).airway, 'once both are done the cycle asks for nothing more, and epinephrine waits 3 minutes');
const VF3 = VF2e.concat([[275, 'shock']]); s = S(VF3, 280); ok(s.shocks === 3 && s.step === 'anti' && s.anti === 0, 'third shock: the antiarrhythmic');
eq(P(VF3, 280).tasks, ['Amiodarone 300 mg, or lidocaine 1 to 1.5 mg/kg', 'Treat reversible causes'], 'first dose, and the causes');
eq(P(VF3, 280, '80').tasks[0], 'Amiodarone 300 mg, or lidocaine 80 to 120 mg', 'with a weight the lidocaine dose is worked out');
ok(S(VF3, 349).epiStatus === 'wait' && S(VF3, 350).epiStatus === 'window' && S(VF3, 469).epiStatus === 'window' && S(VF3, 470).epiStatus === 'due', 'epinephrine: waiting under 3 minutes, can be repeated from 3, due at 5');
ok(/can be repeated \(3 to 5 min since the last\)/.test(P(VF3, 360).tasks.join('|')) && /Amiodarone 300 mg/.test(P(VF3, 360).tasks[0]), 'the reminder joins the cycle’s own job');
const VF4 = VF3.concat([[300, 'amio'], [360, 'epi'], [398, 'shock']]); s = S(VF4, 400); ok(s.shocks === 4 && s.step === 'epi' && s.amio === 1 && s.epi === 2 && s.epiStatus === 'wait', 'fourth shock: back to the epinephrine cycle');
const VF5 = VF4.concat([[520, 'shock']]); ok(S(VF5, 521).step === 'anti' && /Second dose if it is still VF or pulseless VT: amiodarone 150 mg, or lidocaine 0.5 to 0.75 mg\/kg/.test(P(VF5, 521).tasks[0]), 'fifth shock: the second antiarrhythmic dose');
const VF7 = VF5.concat([[530, 'lido'], [640, 'shock'], [760, 'shock']]); ok(S(VF7, 761).step === 'anti' && S(VF7, 761).anti === 2 && S(VF7, 761).lido === 1 && P(VF7, 761).tasks[0] === 'Both antiarrhythmic doses are in', 'after two doses no third is offered');

/* ---------------------------------------------------------------- the non-shockable side */
const PEA = [[0, 'start'], [25, 'noshock']];
s = S(PEA, 26); ok(s.path === 'noshock' && s.step === 'epi' && s.epiStatus === 'now' && s.shocks === 0, 'asystole or PEA: epinephrine straight away');
eq(P(PEA, 26).tasks, ['Epinephrine 1 mg as soon as there is access', 'IV access; IO if IV is not quick', 'Consider an advanced airway, with capnography'], 'the first cycle: epinephrine, access, airway');
const PEA2 = PEA.concat([[40, 'access'], [45, 'epi'], [146, 'noshock']]); ok(S(PEA2, 150).step === 'causes' && P(PEA2, 150).tasks.join() === 'Treat reversible causes', 'the second cycle: reversible causes');
const PEA3 = PEA2.concat([[268, 'noshock']]); ok(S(PEA3, 270).step === 'epi' && S(PEA3, 270).epiStatus === 'window' && /can be repeated/.test(P(PEA3, 270).tasks[0]) && P(PEA3, 270).tasks.indexOf('IV access; IO if IV is not quick') < 0, 'the third: epinephrine again, and access is not asked for twice');
/* crossing over */
const X1 = PEA3.concat([[390, 'shock']]); s = S(X1, 392); ok(s.path === 'shock' && s.run === 1 && s.step === 'epi' && s.shocks === 1, 'a shockable rhythm after asystole joins the shock side at its epinephrine cycle, not at access');
const X2 = X1.concat([[512, 'shock']]); ok(S(X2, 513).step === 'anti', 'and the next shock is followed by the antiarrhythmic');
const X3 = VF2.concat([[275, 'noshock']]); ok(S(X3, 276).path === 'noshock' && S(X3, 276).step === 'epi' && S(X3, 276).epiStatus === 'now', 'VF that becomes asystole joins the other side at epinephrine');

/* ---------------------------------------------------------------- the pulse returns, is lost, and the code ends */
const R1 = VF3.concat([[395, 'rosc']]); s = S(R1, 500); ok(s.rosc && !s.running && !s.checkDue && s.elapsed === 395 && s.roscAt === at(395) && s.epiStatus === 'off', 'ROSC stops the arrest clock at the moment it was pressed');
ok(A.prompt(rec(R1), at(500)).phase === 'rosc' && /ROSC at 06:35/.test(A.prompt(rec(R1), at(500)).sub), 'and the page points to the care after ROSC');
const R2 = R1.concat([[620, 'rearrest']]); s = S(R2, 625); ok(!s.rosc && s.running && s.first && s.checkDue && s.elapsed === 625 && s.shocks === 3, 'a second arrest restarts CPR with the rhythm check due, and the clock counts from the first start');
const R3 = R2.concat([[640, 'noshock'], [700, 'end']]); s = S(R3, 9999); ok(s.ended && !s.running && s.elapsed === 700 && !s.checkDue && A.prompt(rec(R3), at(9999)).phase === 'ended', 'ending the code stops everything at that time');

/* ---------------------------------------------------------------- the record */
const rows = A.rows(rec(VF4)); eq(rows.map(r => r.at + ' ' + r.text), ['00:00 Clock started. CPR', '00:30 Rhythm check: VF or pulseless VT. Shock 1. CPR resumed', '02:32 Rhythm check: VF or pulseless VT. Shock 2. CPR resumed', '02:50 Epinephrine 1 mg (dose 1)',
  '03:20 Advanced airway placed', '04:35 Rhythm check: VF or pulseless VT. Shock 3. CPR resumed', '05:00 Amiodarone 300 mg', '06:00 Epinephrine 1 mg (dose 2)', '06:38 Rhythm check: VF or pulseless VT. Shock 4. CPR resumed'], 'each event in words, with its time into the arrest');
ok(rows[0].wall === '14:02:10' && rows[3].wall === '14:05:00', 'and its time on the wall');
const txt = A.text(rec(R3.concat([[650, 'note', 'family at bedside']]).sort((a, b) => a[0] - b[0])), at(9999));
ok(txt.indexOf('CARDIAC ARREST RECORD\n\nClock started 14:02:10\nEnded after 11:40\nShocks: 3. Epinephrine: 1 dose. Amiodarone: 0. Lidocaine: 0.\n\n00:00  14:02:10  Clock started. CPR\n') === 0, 'the text opens with the start, the length and the counts');
ok(/06:35 {2}14:08:45 {2}ROSC\n10:20 {2}14:12:30 {2}Pulse lost\. CPR restarted\n10:40 {2}14:12:50 {2}Rhythm check: asystole or PEA\. No shock\. CPR resumed\n10:50 {2}14:13:00 {2}Note: family at bedside\n11:40 {2}14:13:50 {2}Code ended\n$/.test(txt), 'and lists every event to the end');
ok(A.text(A.blank(), T0) === '' && /^ROSC after 06:35$/m.test(A.text(rec(R1), at(999))) && /^Running for 00:31$/m.test(A.text(rec(VF), at(31))), 'no record, no text; a record says whether it ended, reached ROSC or is still running');
eq(A.rows(rec(VF7)).filter(r => r.k === 'amio' || r.k === 'lido').map(r => r.text), ['Amiodarone 300 mg', 'Lidocaine, second dose'], 'the second antiarrhythmic is named as the second whichever drug it is');

/* ---------------------------------------------------------------- doses by weight */
eq([A.lido('70'), A.lido(''), A.lido('abc')], [{ first: '70 to 105 mg', second: '35 to 55 mg' }, { first: '1 to 1.5 mg/kg', second: '0.5 to 0.75 mg/kg' }, { first: '1 to 1.5 mg/kg', second: '0.5 to 0.75 mg/kg' }], 'lidocaine: 1 to 1.5 mg/kg, then 0.5 to 0.75, rounded to 5 mg');
eq([A.dopa('70'), A.dopa(''), A.procMax('70'), A.procMax('')], ['350 to 1400 mcg/min', '5 to 20 mcg/kg/min', '1190 mg', '17 mg/kg'], 'dopamine 5 to 20 mcg/kg/min; procainamide to 17 mg/kg');

/* ---------------------------------------------------------------- a fast rhythm */
ok(A.tachy({}).ask === 'stable' && A.tachy({}).list.length === 5 && A.UNSTABLE.join('|') === 'Hypotension|Acutely altered mental status|Signs of shock|Ischaemic chest discomfort|Acute heart failure', 'the first question is stability, by the five signs');
let t = A.tachy({ stable: false }); ok(t.head === 'Synchronised cardioversion' && /Sedate first/.test(t.lines[0]) && /maximum setting/.test(t.lines[1]) && /at least 200 J/.test(t.lines[2]) && /Polymorphic VT is defibrillated/.test(t.lines[4]) && t.after.lines.length === 4, 'unstable: cardioversion, with the energy and what to do if it fails');
ok(A.tachy({ stable: true }).ask === 'wide' && A.tachy({ stable: true, wide: false }).ask === 'regular' && /regular and monomorphic/.test(A.tachy({ stable: true, wide: true }).head), 'stable: width, then regularity');
t = A.tachy({ stable: true, wide: false, regular: true }); ok(/Vagal/.test(t.lines[0]) && /Adenosine 6 mg.*12 mg/.test(t.lines[1]) && /beta-blocker or a calcium channel blocker/.test(t.lines[2]) && !t.warn, 'narrow and regular: vagal manoeuvres, adenosine 6 then 12, then rate control');
t = A.tachy({ stable: true, wide: false, regular: false }); ok(/Control the rate/.test(t.lines[0]) && !/Adenosine \d/.test(t.lines.join(' ')), 'narrow and irregular: rate control, and no adenosine dose');
t = A.tachy({ stable: true, wide: true, regular: true }, '70'); ok(/only because the rhythm is regular and monomorphic: 6 mg, then 12 mg/.test(t.lines[0]) && /20 to 50 mg\/min/.test(t.lines[1]) && /1190 mg has been given/.test(t.lines[1]) && /1 to 4 mg\/min/.test(t.lines[1]) && /150 mg over 10 minutes.*1 mg\/min for the first 6 hours/.test(t.lines[2]) && /No verapamil or diltiazem/.test(t.warn), 'wide, regular, monomorphic: adenosine allowed, procainamide or amiodarone by the numbers, no verapamil or diltiazem');
t = A.tachy({ stable: true, wide: true, regular: false }); ok(/^No adenosine/.test(t.lines[0]) && /defibrillate at once/.test(t.lines[1]) && /Magnesium/.test(t.lines[2]) && t.tone === 'warn' && /No verapamil or diltiazem/.test(t.warn), 'wide and irregular or polymorphic: no adenosine, defibrillate polymorphic VT');

/* ---------------------------------------------------------------- a slow rhythm */
ok(A.brady({}).ask === 'compromise' && /Find the cause/.test(A.brady({ compromise: false }).head) && A.brady({ compromise: false }).lines.length === 4, 'the first question is compromise; without it, find the cause and watch');
let b = A.brady({ compromise: true }, '70'); ok(/Atropine 1 mg as a bolus\. Repeat every 3 to 5 minutes, to a total of 3 mg/.test(b.lines[1]) && /dopamine \(350 to 1400 mcg\/min\) or epinephrine \(2 to 10 mcg\/min\)/.test(b.lines[2]) && /transvenous pacing/.test(b.lines[3]), 'with it: atropine, then pacing or an infusion, by the numbers');
const atro = (times, now) => { const r = A.blank(); r.atro = times.map(at); return A.atropine(r, at(now)); };
eq([atro([], 0).status, atro([0], 100).status, atro([0], 100).wait, atro([0], 180).status, atro([0, 200], 300).mg, atro([0, 200, 400], 401).status, atro([0, 200, 400], 401).left], ['now', 'wait', 80, 'window', 2, 'max', 0], 'atropine: now, wait three minutes, again, and no more after 3 mg');

/* ---------------------------------------------------------------- the lists */
const flat = JSON.stringify(A.REF), R = (k, name) => A.REF[k].filter(x => x[0] === name)[0][1];
ok(R('arrest', 'Reversible causes').length === 10 && R('arrest', 'High-quality CPR').length === 7 && A.REF.arrest.length === 7 && A.REF.tachy.length === 2 && A.REF.brady.length === 3, 'the lists are whole: ten reversible causes among them');
[/at least 5 cm \(2 inches\)/, /100 to 120 a minute/, /30 compressions to 2 breaths/, /1 breath every 6 seconds \(10 a minute\)/, /120 to 200 J/, /Monophasic: 360 J/, /Epinephrine 1 mg IV or IO, every 3 to 5 minutes/, /300 mg as a bolus, then 150 mg/, /1 to 1\.5 mg\/kg, then 0\.5 to 0\.75 mg\/kg/,
  /under 10 mm Hg after 20 minutes/, /6 mg as a rapid IV push with a saline flush; then 12 mg/, /17 mg\/kg/, /150 mg over 10 minutes/, /1 mg IV bolus; repeat every 3 to 5 minutes; no more than 3 mg/, /5 to 20 mcg\/kg\/min/, /2 to 10 mcg\/min/, /typically 150 a minute or more/, /typically under 50 a minute/]
  .forEach(re => ok(re.test(flat), 'the lists hold ' + re));
const rosc = JSON.stringify(A.ROSC), keys = A.ROSC.reduce((a, g) => a.concat(g[1].map(x => x[0])), []);
ok(A.ROSC.length === 4 && keys.length === 14 && new Set(keys).size === 14, 'after ROSC: four groups, fourteen things to tick, each with its own key');
[/SpO2 90 to 98% \(PaO2 60 to 105 mm Hg\)/, /PCO2 35 to 45 mm Hg/, /65 mm Hg or more/, /between 32 and 37\.5 °C, kept for at least 36 hours/, /72 hours or more/, /between 70 and 180 mg\/dL/, /persistent ST elevation, cardiogenic shock/].forEach(re => ok(re.test(rosc), 'after ROSC holds ' + re));

/* ---------------------------------------------------------------- the page */
const T = A.topic, body = JSON.stringify(T.blocks.filter(x => !x.src)) + flat + rosc;
ok(T.blocks.filter(x => x.widget).map(x => x.widget).join() === 'acls' && T.blocks.filter(x => x.src)[0].src.length === 3 && /10\.1161\/CIR\.0000000000001376/.test(T.blocks.filter(x => x.src)[0].src[0]), 'one figure and three sources, the guideline by its DOI');
ok(/not a product of the American Heart Association/.test(body) && !/AHA ACLS|©/.test(body), 'the page says whose it is not, and does not carry the Association’s mark');
ok(/holds times and events and no name/.test(body) && /kept on this device until it is cleared/.test(body), 'and says what the record holds and where it is kept');
ok(K.learnTopics.acls_buddy === T && K.short('acls_buddy') === 'ACLS buddy' && K.short('ctube_lab') === 'Chest tube lab' && K.short('proc_cv').length > 3, 'the page is in the procedures area under its short name, and the others keep theirs');
eq(K.HUBS.filter(x => x.key === 'heart')[0].ids, ['acls_buddy', 'proc_peri', 'proc_cv', 'proc_tvp'], 'first in the heart hub');
ok(K.learnGroups.filter(g => g.key === 'heart')[0].ids[1] === 'acls_buddy' && /^proc_g_/.test(K.learnGroups.filter(g => g.key === 'heart')[0].ids[0]) && K.learnCount === Object.keys(K.learnTopics).length, 'and after the hub’s own page in the list');
ok(T.blocks.filter(x => x.go)[0].go.every(l => K.learnTopics[l[0]]), 'its links lead to pages that exist');

/* ---------------------------------------------------------------- v8.44: the to-do list */
const TD = (list, sec, own) => A.todo(rec(list), at(sec), own), ids = (a) => a.map(x => x.id).join();
eq(A.TODO.map(x => x.id + ':' + x.due), ['o2:60', 'pads:60', 'access:120', 'capno:240', 'airway:240'], 'five things done once, each with the time from which it is overdue');
let td = TD([[0, 'start']], 30); ok(ids(td.open) === 'o2,pads,access,capno,airway' && td.closed.length === 0 && td.overdue.length === 0, 'at the start all five are open and none is overdue');
td = TD([[0, 'start']], 60); ok(ids(td.overdue) === 'o2,pads', 'at one minute oxygen and the pads are overdue'); ok(ids(TD([[0, 'start']], 59).overdue) === '', 'not a second before');
td = TD([[0, 'start'], [30, 'shock']], 125); ok(ids(td.open) === 'o2,access,capno,airway' && ids(td.overdue) === 'o2,access' && td.closed[0].id === 'pads' && td.closed[0].auto, 'a rhythm that has been read closes the pads by itself; access is overdue at two minutes');
td = TD([[0, 'start'], [30, 'noshock'], [50, 'epi']], 130); ok(ids(td.overdue) === 'o2' && td.closed.filter(x => x.id === 'access')[0].auto, 'a drug that has gone in closes access by itself');
td = TD([[0, 'start'], [20, 'task', 'o2'], [30, 'shock'], [60, 'access'], [200, 'task', 'capno'], [210, 'skip', 'airway']], 400);
ok(td.open.length === 0 && td.overdue.length === 0 && td.closed.length === 5 && td.closed.filter(x => x.skipped).map(x => x.id).join() === 'airway' && td.closed.filter(x => x.id === 'access')[0].at === at(60) && !td.closed.filter(x => x.id === 'access')[0].auto, 'ticked or set aside, an item is closed and is never overdue');
td = TD([[0, 'start'], [30, 'shock']], 250); ok(ids(td.overdue) === 'o2,access,capno,airway', 'at four minutes capnography and the airway join the overdue');
td = TD([[0, 'start']], 299, ['Family updated', 'Labs sent']); ok(ids(td.open) === 'o2,pads,access,capno,airway,own:Family updated,own:Labs sent' && td.overdue.filter(x => x.own).length === 0 && TD([[0, 'start']], 300, ['Family updated']).overdue.filter(x => x.own).length === 1, 'the reader’s own items join the list and are called from five minutes');
td = TD([[0, 'start'], [100, 'task', 'own:Family updated']], 400, ['Family updated', 'Labs sent']); ok(td.closed.filter(x => x.own).map(x => x.label).join() === 'Family updated' && td.overdue.filter(x => x.own).map(x => x.label).join() === 'Labs sent', 'and are ticked like the others');
eq(A.ownItems(['  Family   updated ', '', 'Family updated', 'x'.repeat(60), null].concat(new Array(20).fill(0).map((x, i) => 'item ' + i))).slice(0, 3), ['Family updated', 'x'.repeat(40), 'item 0'], 'own items are trimmed, cut to forty letters and not repeated');
ok(A.ownItems(new Array(20).fill(0).map((x, i) => 'item ' + i)).length === A.OWN_MAX && A.OWN_MAX === 12, 'and there are twelve at most');
ok(TD([[0, 'start'], [30, 'shock'], [100, 'rosc']], 500).overdue.length === 0 && TD([[0, 'start'], [30, 'shock'], [100, 'end']], 500).overdue.length === 0, 'nothing is overdue once the pulse is back or the code has ended');

/* ---------------------------------------------------------------- v8.44: the reversible causes as a list */
const CS = (list, sec) => A.causes(rec(list), at(sec));
ok(A.CAUSES.length === 10 && new Set(A.CAUSES.map(c => c[0])).size === 10 && A.CAUSES.every(c => c[1] && c[2] && !/\d+ ?(mg|mL|J|mcg)/.test(c[2])), 'ten causes, each with a line of where to look and no dose');
eq(A.CAUSES.map(c => c[1]), R('arrest', 'Reversible causes'), 'the same ten, in the same order, as the folded list');
let cs = CS([[0, 'start']], 100); ok(cs.open.length === 10 && cs.done.length === 0 && !cs.all && !cs.due, 'all ten are open at the start, and not yet called');
ok(CS([[0, 'start']], 239).due === false && CS([[0, 'start']], 240).due === true, 'from four minutes the open causes are called');
cs = CS([[0, 'start'], [100, 'cause', 'hypoxia'], [110, 'cause', 'tension']], 300); ok(cs.open.length === 8 && cs.done.map(c => c.id).join() === 'hypoxia,tension' && cs.due && cs.open[0].id === 'hypovol', 'a cause that is ticked leaves the open list');
const allTen = [[0, 'start']].concat(A.CAUSES.map((c, i) => [200 + i, 'cause', c[0]]));
cs = CS(allTen, 400); ok(cs.all && cs.open.length === 0 && !cs.due && cs.lastAt === at(209), 'all ten ticked: nothing is open, nothing is called, and the time of the last is kept');
cs = CS(allTen.concat([[500, 'causes0']]), 600); ok(cs.open.length === 10 && cs.due, 'Check again opens all ten once more');
cs = CS(allTen.concat([[500, 'causes0'], [520, 'cause', 'toxins']]), 600); ok(cs.open.length === 9 && cs.done[0].id === 'toxins', 'and they are ticked afresh');
eq(A.still(rec([[0, 'start'], [30, 'shock'], [100, 'cause', 'hypoxia']]), at(250), ['Labs sent']), ['Oxygen and bag-mask ventilation', 'IV or IO access', 'Waveform capnography connected', 'Advanced airway placed', 'Reversible causes (9 left)'], 'what is overdue, by name, with the causes last');
p = A.prompt(rec([[0, 'start'], [30, 'shock'], [60, 'access'], [65, 'task', 'o2']]), at(150)); ok(p.phase === 'check' && p.still.length === 0, 'at the first two-minute call nothing is named if the early jobs are done');
p = A.prompt(rec([[0, 'start'], [30, 'shock']]), at(150)); eq(p.still, ['Oxygen and bag-mask ventilation', 'IV or IO access'], 'at a rhythm check the card names what is overdue');
ok(A.prompt(rec([[0, 'start'], [30, 'shock'], [100, 'rosc']]), at(600)).still === undefined && A.prompt(A.blank(), T0).still === undefined, 'and names nothing before the start or after ROSC');
eq(A.rows(rec([[0, 'start'], [10, 'task', 'capno'], [20, 'skip', 'airway'], [30, 'task', 'own:Family updated'], [40, 'cause', 'pe'], [50, 'causes0']])).slice(1).map(r => r.text),
  ['Done: Waveform capnography connected', 'Set aside: Advanced airway placed', 'Done: Family updated', 'Reversible cause checked: Thrombosis in the lung', 'Reversible causes: checking again'], 'the ticks are in the record, in words');
s = S([[0, 'start'], [10, 'task', 'o2'], [20, 'cause', 'pe'], [30, 'shock'], [40, 'skip', 'capno']], 50); ok(s.cycle === 1 && s.shocks === 1 && s.inCycle && s.cycleLeft === 100 && s.step === 'access', 'ticks do not move the clock or the cycle');

/* ---------------------------------------------------------------- v8.44: the algorithm as a tree */
const TR = (list, sec) => A.tree(rec(list), at(sec));
ok(TR([], 0).at === 'start' && TR([[0, 'start']], 10).at === 'check' && TR([[0, 'start']], 10).from === null, 'the tree: before the start, then at the rhythm check');
let tr = TR(VF, 60); ok(tr.at === 's1' && tr.left === 90 && tr.seen.s1 === 1 && tr.checks === 1, 'after the first shock: the access step, with its count-down');
tr = TR(VF, 150); ok(tr.at === 'check' && tr.from === 's1', 'when the two minutes are up: the rhythm check, come from that step');
ok(TR(VF2, 160).at === 's2' && TR(VF3, 280).at === 's3' && TR(VF4, 400).at === 's2' && TR(VF5, 521).at === 's3', 'then epinephrine, the antiarrhythmic, and the two in turn');
eq(TR(VF7, 761).seen, { s1: 1, s2: 3, s3: 3, n1: 0, n2: 0 }, 'each step counts how often the code has been through it');
ok(TR(PEA, 26).at === 'n1' && TR(PEA2, 150).at === 'n2' && TR(PEA3, 270).at === 'n1', 'without a shock: epinephrine, the causes, and the two in turn');
tr = TR(X1, 392); ok(tr.at === 's2' && tr.seen.s1 === 0 && tr.seen.n1 === 2 && tr.seen.n2 === 1 && tr.seen.s2 === 1, 'a rhythm that turns shockable joins the shock side at its epinephrine step, not at access');
ok(TR(X3, 276).at === 'n1', 'and one that stops being shockable joins the other side at epinephrine');
ok(TR(R1, 500).at === 'rosc' && TR(R2, 625).at === 'check' && TR(R3, 9999).at === 'end', 'ROSC, a second arrest, the end');
const TN = A.TREE; ok(['start', 'check', 's1', 's2', 's3', 'n1', 'n2', 'rosc'].every(k => TN[k].title && TN[k].lines.length >= 1 && TN[k].lines.every(l => l.length <= (/^[sn]\d$/.test(k) ? 24 : 30))) && TN.time === '2 min' && TN.key.length === 3 && Object.keys(TN.names).length === 9, 'every step of the tree has a title and lines short enough for its box');
ok(/IV or IO access/.test(TN.s1.lines.join(' ')) && /Epinephrine 1 mg, every 3 to 5 min\./.test(TN.s2.lines.join(' ')) && /Amiodarone or lidocaine\. Reversible causes/.test(TN.s3.lines.join(' ')) && /Epinephrine 1 mg now, then every 3 to 5 min\./.test(TN.n1.lines.join(' ')) && TN.n2.lines.join() === 'Reversible causes', 'and its jobs are those the card names for the same step');
ok(!/AHA|©|American Heart/.test(JSON.stringify(TN)), 'the tree carries no mark of the Association');

/* ---------------------------------------------------------------- v8.45: shock energy */
eq([A.joules(''), A.joules('200'), A.joules('360, 200 J; 300'), A.joules('abc, 20, 999, 49, 361'), A.joules('200, 200, 150.4'), A.joules('120 150 200 250 300 360 360')], [[], [200], [200, 300, 360], [], [150, 200], [120, 150, 200, 250, 300, 360]], 'energies: numbers from 50 to 360 J, each once, in rising order, six at most');
let en = A.energy('', 1); ok(!en.set && en.j === null && en.text === '' && /for example 120 to 200 J; the maximum if that is not known\. Monophasic: 360 J\. Later shocks: the same or higher\./.test(en.fine) && en.short === '120–200 J, or 360 J mono', 'with nothing entered the page gives the guideline’s range, not a number of its own');
eq([1, 2, 3, 4, 9].map(n => A.energy('200, 300, 360', n).j), [200, 300, 360, 360, 360], 'with a list entered, each shock takes the next energy and the last one stays');
en = A.energy('150', 3); ok(en.set && en.text === '150 J' && en.short === 'next shock 150 J' && /^Shock 3, from the energies entered for this defibrillator \(150 J\)/.test(en.fine), 'one number serves every shock');
ok(A.energy('360,200', 1).j === 200 && A.energy('360,200', 2).j === 360, 'a list entered the wrong way round is used in rising order: a later shock is never the weaker');

/* ---------------------------------------------------------------- v8.45: what to say */
const SAY = (list, sec, j, wt) => { const r = rec(list); if (wt) r.wt = wt; return A.calls(r, at(sec), [], j); };
let sy = A.calls(A.blank(), T0, [], ''); ok(sy.lines.length === 4 && !sy.pre && /Tell me your name and your job: compressions, airway, monitor and defibrillator, access and drugs, timer and recorder\./.test(sy.lines[0]) && /step back from the bed/.test(sy.lines[1]) && /Repeat every order back to me, and tell me when it is done/.test(sy.lines[2]) && /^Start compressions\. Pads on\./.test(sy.lines[3]), 'before the start: the leader, the five jobs, room for the team, orders repeated back, and the first order');
eq(A.ROLES, ['compressions', 'airway', 'monitor and defibrillator', 'access and drugs', 'timer and recorder'], 'the five jobs');
sy = SAY([[0, 'start']], 10, '200,300,360'); ok(sy.lines.length === 3 && /Rhythm check\.$/.test(sy.lines[0]) && /“Charging to 200 J\. Keep compressing until I say clear\. Everyone clear\. Shock\. Back on the chest\.”/.test(sy.lines[1]) && /“No shock\. Back on the chest\. Epinephrine 1 mg, IV or IO, as soon as there is access\.”/.test(sy.lines[2]), 'the first rhythm check: the words for a shock, with the energy, and the words for no shock');
ok(/“Charging\. Keep compressing/.test(SAY([[0, 'start']], 10, '').lines[1]), 'with no energy entered the words name none');
sy = SAY(VF, 40, ''); eq(sy.lines, ['Access: IV now; IO if it is not quick. Tell me when it is in.'], 'after the first shock: the order for access, to be reported done');
sy = SAY(VF.concat([[60, 'access']]), 100, ''); eq(sy.lines, ['Compressions go on. Rhythm check at 02:30 on the arrest clock.'], 'with nothing to order, the time of the next check');
sy = SAY(VF.concat([[60, 'access']]), 119, ''); ok(!sy.pre && SAY(VF.concat([[60, 'access']]), 120, '').pre, 'the last thirty seconds begin at thirty');
sy = SAY(VF.concat([[60, 'access']]), 125, ''); ok(sy.pre && sy.lines[0] === 'Thirty seconds to the rhythm check. Next compressor, get ready.', 'and open with the call for the next compressor');
sy = SAY(VF.concat([[60, 'access']]), 150, '200,300,360'); ok(!sy.pre && sy.lines.length === 5 && /^Stop compressions\. Rhythm check\./.test(sy.lines[0]) && /keep the pause short/.test(sy.lines[0]) && /Charging to 300 J/.test(sy.lines[1]) && sy.lines[2] === 'If asystole or PEA: “No shock. Back on the chest.”' && sy.lines[3] === 'New compressor on the chest.' && sy.lines[4] === 'Recap: 2 minutes in; 1 shock; no epinephrine yet; access is in; no advanced airway.', 'a later rhythm check: stop, the two answers with the second energy, the new compressor, and the recap');
sy = SAY(VF2, 160, ''); eq(sy.lines, ['Access: IV now; IO if it is not quick. Tell me when it is in.', 'Epinephrine 1 mg, IV or IO, now. Tell me when it is in.', 'Airway: is the bag moving the chest? Capnography on. Do we need an advanced airway?'], 'after the second shock: access if there is none, epinephrine with its dose and route, and the airway');
sy = SAY(VF2e, 210, ''); eq(sy.lines, ['The next epinephrine can be given from 05:50 on the arrest clock.'], 'once it is in: when the next can be given');
sy = SAY(VF3, 280, ''); ok(sy.lines.indexOf('Amiodarone 300 mg, IV or IO, now; or lidocaine 1 to 1.5 mg/kg. Tell me when it is in.') >= 0 && sy.lines[sy.lines.length - 1] === 'What could be causing this? Go through the Hs and Ts with me.', 'after the third shock: the antiarrhythmic with its dose, and the causes');
ok(SAY(VF3, 280, '', '80').lines.indexOf('Amiodarone 300 mg, IV or IO, now; or lidocaine 80 to 120 mg. Tell me when it is in.') >= 0, 'with a weight the lidocaine dose is in milligrams');
ok(SAY(VF5, 521, '').lines.some(x => /^Amiodarone 150 mg, IV or IO, now; or lidocaine 0\.5 to 0\.75 mg\/kg\./.test(x)) && !SAY(VF7, 761, '').lines.some(x => /Amiodarone|lidocaine/.test(x)), 'the second dose is 150 mg, and after two doses none is ordered');
sy = SAY(PEA, 26, ''); eq(sy.lines.slice(0, 2), ['Access: IV now; IO if it is not quick. Tell me when it is in.', 'Epinephrine 1 mg, IV or IO, now. Tell me when it is in.'], 'without a shock: access and epinephrine at once');
ok(SAY(PEA2, 150, '').lines.join('|') === 'The next epinephrine can be given from 03:45 on the arrest clock.|What could be causing this? Go through the Hs and Ts with me.', 'then the causes');
ok(!SAY(VF2.concat([[155, 'skip', 'airway']]), 160, '').lines.some(x => /^Airway/.test(x)) && !SAY(VF.concat([[35, 'skip', 'access']]), 40, '').lines.some(x => /^Access/.test(x)), 'what has been set aside on the to-do list is not ordered again');
const long = [[0, 'start'], [20, 'noshock'], [30, 'epi'], [140, 'noshock']];
ok(!SAY(long, 1199, '').lines.some(x => /stopping/.test(x)) && /^If stopping is being considered: ask the room for anything left to try, and for any objection, before the decision\.$/.test(SAY(long, 1260, '').lines[5]), 'from twenty minutes the rhythm check adds a question for the room before any decision to stop');
eq(A.recap(rec(long), at(1260)), 'Recap: 21 minutes in; no shocks; epinephrine once, the last 20 minutes ago; access is in; no advanced airway.', 'the recap counts from the record');
eq(A.recap(rec(VF4.concat([[410, 'lido']])), at(430)), 'Recap: 7 minutes in; 4 shocks; epinephrine twice, the last 1 minute ago; amiodarone once; lidocaine once; access is in; an advanced airway is in.', 'with every drug given and the airway in');
ok(A.recap(A.blank(), T0) === '', 'and is empty before the start');
sy = SAY(R1, 500, ''); ok(sy.lines.length === 3 && sy.lines[0] === 'We have a pulse. Stop compressions. Time of ROSC: 14:08:45.' && /12-lead ECG/.test(sy.lines[1]) && /compressions start again at once/.test(sy.lines[2]), 'ROSC: the time, the first orders, and what to do if the pulse is lost');
ok(SAY(R3, 9999, '').lines[0] === 'The code has ended. Thank you, everyone.', 'the end');
const everySay = [A.calls(A.blank(), T0, [], ''), SAY([[0, 'start']], 10, '200'), SAY(VF, 40, ''), SAY(VF, 150, ''), SAY(VF2, 160, ''), SAY(VF3, 280, ''), SAY(PEA, 26, ''), SAY(PEA2, 150, ''), SAY(R1, 500, ''), SAY(R3, 9999, ''), SAY(long, 1260, '')];
ok(everySay.every(c => c.lines.length >= 1 && c.lines.length <= 6 && c.lines.every(l => l.length <= 150 && !/AHA|American Heart|©/.test(l))), 'every set of words is one to six lines, each short enough to say, with no mark of the Association');

/* ---------------------------------------------------------------- v8.45: the tree's antiarrhythmic step carries the next dose */
eq([TR(VF, 60).lines.s3, A.tree((() => { const r = rec(VF4); r.wt = '80'; return r; })(), at(400)).lines.s3, TR(VF7, 761).lines.s3], [['Amiodarone 300 mg', 'or lidocaine', '1 to 1.5 mg/kg.', 'Reversible causes'], ['Amiodarone 150 mg', 'or lidocaine', '40 to 60 mg.', 'Reversible causes'], ['Both antiarrhythmic', 'doses are in.', 'Reversible causes']], 'first dose, second dose by the weight, and none after two');
ok([TR(VF, 60), TR(VF7, 761)].every(t => t.lines.s3.length <= 4 && t.lines.s3.every(l => l.length <= 24)), 'in lines that fit its box');
console.log('acls', pass, 'passed,', fail, 'failed');
if (fail) process.exit(1);
