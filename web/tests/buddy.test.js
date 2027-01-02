// v8.16: the intubation buddy, intubation on one page, and Procedures as a tree (src/rsi3.js).
// The buddy's arithmetic and rules against values worked by hand; the one page against the twelve it replaced; the aliases;
// the hubs and groups. Only failures print.
global.window = global;
const K = require('../src/proc.js'); require('../src/proc2.js'); require('../src/proc3.js');
const R = require('../src/rsi.js'); require('../src/rsi2.js');
const OLD = Object.assign({}, R.topics), OLDCOUNT = K.learnCount;
require('../src/rsi3.js');
const D = require('../src/drips.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const near = (a, b, t) => Math.abs(a - b) <= (t === undefined ? 1e-9 : t);
const B = (o) => R.buddy(Object.assign({ sex: 'm', cm: '175', kg: '80' }, o || {}));
const row = (rows, id) => rows.filter(x => x.id === id)[0], line = (b, k) => b.brief.filter(x => x[0] === k)[0][1];

// ------------------------------------------------------------------ inputs
ok(R.buddy({}).need && R.buddy({ kg: '80' }).need && R.buddy({ cm: '175' }).need, 'height and weight are both needed');
ok(R.buddy({ kg: '20', cm: '175' }).error && R.buddy({ kg: '80', cm: '100' }).error && R.buddy({ kg: 'x', cm: '175' }).error, 'impossible sizes are refused');
ok(B({ spo2: '120' }).error && B({ sbp: '5' }).error && B({ hr: '400' }).error && B({ ph: '9' }).error && B({ hco3: '90' }).error && B({ age: '3' }).error, 'and impossible vital signs');
ok(!B({ spo2: '', sbp: '', hr: '', ph: '', hco3: '', age: '' }).error, 'blank vital signs are simply not used');
{ const b = B(); ok(near(b.pbw, 70.46, 0.01) && b.scen === 'std' && !b.shock && !b.risk && b.alerts.length === 0, 'an 80 kg, 175 cm man: predicted weight 70.5 kg, no warnings'); }

// ------------------------------------------------------------------ tube depth, size, blade, rescue
ok(R.depth(150) === 19 && R.depth(175) === 21.5 && R.depth(190) === 23 && R.depth(163) === 20.5 && R.depth(168) === 21, 'depth at the teeth = height ÷ 10 + 4, to the half centimeter');
ok(R.depthRule('f') === 21 && R.depthRule('m') === 23, 'the older rule by sex is kept for comparison');
ok(B().tube.size === '7.5' && B().tube.ready === '7.0' && B({ bronch: true }).tube.size === '8.0' && B({ sex: 'f' }).tube.size === '7.0' && B({ sex: 'f' }).tube.ready === '6.5' && B({ sex: 'f', bronch: true }).tube.size === '7.5', 'tube 7.5 for a man and 7.0 for a woman, half a size up for a bronchoscope, half a size down ready');
ok(B().tube.depth === 21.5 && B().tube.rule === 23 && B().tube.far && !B({ cm: '185' }).tube.far && B({ sex: 'f', cm: '150', kg: '50' }).tube.far, 'a depth 1.5 cm or more from the rule is called out');
ok(/size 3/.test(B().blade.first) && /Size 4/.test(B().blade.ready) && /size 4/.test(B({ cm: '185' }).blade.first) && /Size 3/.test(B({ cm: '185' }).blade.ready) && /size 3/.test(B({ cm: '184' }).blade.first), 'a standard video blade size 3, the 4 from 185 cm, the other size ready');
ok(/Hyperangulated/.test(B({ diff: true }).blade.first) && /rigid stylet/.test(B({ diff: true }).blade.with) && /bougie/.test(B({ diff: true }).blade.ready) && B({ diff: true }).alerts.some(a => a.id === 'diff'), 'difficult anatomy: a hyperangulated blade, a rigid stylet, and a warning');
ok(/Macintosh 3$/.test(B().blade.dl), 'the direct fallback is a Macintosh 3');
ok(R.igel(45).size === '3' && R.igel(50).size === '4' && R.igel(55).note !== '' && R.igel(70).note === '' && R.igel(90).size === '4' && R.igel(91).size === '5', 'i-gel 3 under 50 kg, 4 to 90 kg, 5 above; the overlap is mentioned');
ok(B().rescue.sga === 'i-gel size 4' && /6\.0 cuffed tube/.test(B().rescue.fona), 'plan B and plan C are named with their sizes');

// ------------------------------------------------------------------ shock, risk and the drugs
{ const calm = B({ sbp: '130', hr: '80' }), risk = B({ sbp: '118', hr: '112' }), low = B({ sbp: '84', hr: '124' }), said = B({ sbp: '130', hr: '80', shock: true });
  ok(!calm.shock && !calm.risk && !risk.shock && risk.risk && low.shock && !low.risk && said.shock, 'shock is a systolic under 90 or being told so; a shock index above 0.8 alone is a warning');
  ok(risk.alerts.some(a => a.id === 'risk' && /0\.9/.test(a.text)) && low.alerts.some(a => a.id === 'shock') && !calm.alerts.length, 'each has its own warning');
  const e0 = row(calm.ind.rows, 'eto'), e1 = row(low.ind.rows, 'eto'), e2 = row(risk.ind.rows, 'eto');
  ok(e0.lo === 16 && e0.hi === 24 && e1.hi < e0.hi && e1.lo < e0.lo && e2.lo === e0.lo && e2.hi === e0.hi, 'etomidate 16–24 mg at 80 kg; reduced in shock, not for the warning alone');
  ok(row(calm.nmb.rows, 'roc').hi <= row(low.nmb.rows, 'roc').hi && row(low.nmb.rows, 'roc').lo === row(low.nmb.rows, 'roc').hi, 'the paralytic is never reduced: in shock it is the full 1.2 mg/kg');
  ok(/Norepinephrine running/.test(line(low, 'Pressure')) && /Norepinephrine connected/.test(line(risk, 'Pressure')) && /drawn up and labeled/.test(line(calm, 'Pressure')), 'the briefing matches: running, connected, or drawn up'); }
ok(B().ind.pick === 'eto' && B().ind.auto === 'eto' && B({ scen: 'obs' }).ind.pick === 'ket' && B({ scen: 'neuro' }).ind.pick === 'eto' && B({ scen: 'ards', shock: true }).ind.pick === 'eto', 'etomidate is suggested, ketamine in asthma and COPD');
ok(B({ ind: 'ket' }).ind.pick === 'ket' && B({ ind: 'pro' }).ind.pick === 'pro' && B({ scen: 'obs', ind: 'eto' }).ind.pick === 'eto' && B({ ind: 'zzz' }).ind.pick === 'eto', 'the operator can choose another');
ok(B({ ind: 'pro', shock: true }).ind.warn && !B({ ind: 'pro' }).ind.warn && !B({ shock: true }).ind.warn, 'propofol in shock is flagged');
ok(B().ind.rows.length === 3 && B().nmb.rows.length === 2 && B().ind.rows.every(d => d.lo > 0 && d.mlHi > 0), 'three induction agents and two paralytics, each with a dose and a volume');
ok(B().nmb.pick === 'roc' && B({ nmb: 'sux' }).nmb.pick === 'sux' && B({ nmb: 'sux', nosux: true }).nmb.pick === 'roc' && /contraindicated/.test(B({ nmb: 'sux', nosux: true }).nmb.warn) && B().nmb.warn === '', 'rocuronium by default; succinylcholine is refused when marked as contraindicated');
ok(B().rev && B().rev.lo === 1280 && B({ nmb: 'sux' }).rev === null, 'sugammadex 16 mg/kg is listed with rocuronium only');
ok(B({ ketConc: 100, ind: 'ket' }).ind.rows[1].conc === 100 && B({ ketConc: 10, ind: 'ket' }).ind.rows[1].mlHi === 10 * B({ ketConc: 100, ind: 'ket' }).ind.rows[1].mlHi, 'the ketamine volume follows the vial strength');
ok(B().push.length === 2 && /Phenylephrine/.test(B().push[0].name), 'both push-dose pressors are carried over');
{ const n = B({ scen: 'neuro', sbp: '196', hr: '72' }), q = B({ scen: 'neuro', sbp: '130', hr: '72' });
  ok(n.pre && n.pre.id === 'fen' && n.alerts.some(a => a.id === 'htn') && /^Fentanyl/.test(line(n, 'Drugs')) && q.pre && !q.alerts.some(a => a.id === 'htn') && !/^Fentanyl/.test(line(q, 'Drugs')) && B().pre === null, 'brain injury offers fentanyl ahead; with a systolic of 160 or more it goes into the briefing'); }
{ const w = B({ kg: '130' }); ok(row(w.nmb.rows, 'roc').kg < 75 && row(w.nmb.rows, 'sux').kg === 130 && w.alerts.some(a => a.id === 'obese') && near(w.pbw, B().pbw), 'at 130 kg rocuronium is still on ideal weight, succinylcholine on actual, and the ramp is called for'); }
ok(B({ age: '75' }).alerts.some(a => a.id === 'age') && !B({ age: '60' }).alerts.length, 'over 70 earns a note about the lower end of the range');
ok(B({ spo2: '88' }).alerts.some(a => a.id === 'hypox') && /Non-invasive/.test(line(B({ spo2: '88' }), 'Oxygen')) && /Tight mask/.test(line(B({ spo2: '97' }), 'Oxygen')), 'a saturation under 93% changes the preoxygenation plan');
ok(B({ ph: '7.05' }).alerts.some(a => a.id === 'acid') && !B({ ph: '7.30' }).alerts.length, 'a pH under 7.2 is flagged');

// ------------------------------------------------------------------ ventilator
ok(R.SCEN.length === 5 && R.SCEN.every(s => s.vtLo <= s.vt && s.vt <= s.vtHi && s.rrLo <= s.rr && s.rr <= s.rrHi && s.notes.length >= 2 && s.vt >= 6 && s.vt <= 8), 'five situations, each within 6–8 mL/kg and inside its own ranges');
{ const v = B().vent; ok(v.vt === 490 && v.vtLo === 420 && v.vtHi === 560 && v.rr === 16 && near(v.mv, 7.8) && v.peep === 5 && v.ie === '1:2' && v.fio2 === '1.0', 'no lung disease, 70.5 kg predicted: 490 mL (7 mL/kg) × 16, PEEP 5');
  const a = B({ scen: 'ards' }).vent; ok(a.vt === 420 && a.vtLo === 280 && a.vtHi === 420 && a.rr === 22 && a.peep === 10 && a.perKg === 6, 'ARDS: 6 mL/kg = 420 mL, range down to 4 mL/kg, rate 22, PEEP 10');
  const o = B({ scen: 'obs' }).vent; ok(o.rr === 10 && o.peepTxt === '0–5' && /1:4/.test(o.ie) && near(o.mv, 4.9), 'asthma and COPD: rate 10, PEEP 0–5, I:E 1:4 or longer');
  const m = B({ scen: 'acid', hco3: '5' }).vent; ok(m.rr === 28 && m.perKg === 8 && m.vt === 560 && /about 16 /.test(m.notes[0]) && !/bicarbonate of/.test(B({ scen: 'acid' }).vent.notes[0]), 'acidosis: 8 mL/kg × 28, and the PaCO2 to aim for from the bicarbonate (1.5 × 5 + 8 = 16)');
  const n = B({ scen: 'neuro' }).vent; ok(n.rr === 16 && /35–40/.test(n.notes[0]) && n.sat === '94–98%', 'brain injury: a PaCO2 of 35–40'); }
ok(B({ sex: 'f', cm: '152.4', kg: '50', scen: 'ards' }).vent.vt === 270 && B({ kg: '160' }).vent.vt === B({ kg: '60' }).vent.vt, 'tidal volume follows height and sex, never weight');
ok(B({ kg: '110' }).vent.peepTxt === '8–10' && B({ spo2: '90' }).vent.peepTxt === '8–10' && B({ kg: '110', scen: 'obs' }).vent.peepTxt === '0–5' && B({ kg: '110', scen: 'ards' }).vent.peep === 10, 'obesity or hypoxemia starts PEEP at 8–10, except where the situation already sets it');
ok(B({ scen: 'ards', shock: true }).vent.peep === 8 && B({ kg: '110', shock: true }).vent.peep === 5 && /venous return/.test(B({ scen: 'ards', shock: true }).vent.notes[0]) && B({ shock: true }).vent.peep === 5, 'in shock the starting PEEP is held back');
ok(B().vent.goals.length === 3 && /30/.test(B().vent.goals[0]) && /15/.test(B().vent.goals[1]), 'plateau and driving pressure limits are stated');

// ------------------------------------------------------------------ the first hour, against the infusions area
{ const a = B().after, drug = (id) => D.DRUGS.filter(x => x.id === id)[0];
  ok(a.length === 3 && a[0].id === 'fent' && a[1].id === 'prop' && a[2].id === 'ket' && B({ shock: true }).after[1].id === 'ket' && B({ scen: 'obs' }).after[1].id === 'ket', 'fentanyl first, then propofol; ketamine moves up in shock and in asthma');
  ok(a[0].rate === '2.5–20 mL/h' && a[1].rate === '2.4–24 mL/h' && a[2].rate === '10–40 mL/h', 'rates at 80 kg: fentanyl 2.5–20, propofol 2.4–24, ketamine 10–40 mL/h');
  ok(near(D.rateFor(5, 'mcg/kg/min', 80, 10000), 2.4) && near(D.rateFor(50, 'mcg/kg/min', 80, 10000), 24) && near(D.rateFor(0.5, 'mg/kg/h', 80, 4), 10), 'the same arithmetic as the infusions area');
  ok(drug('propofol').dose.usual === '5–50' && /25–200/.test(drug('fent').dose.usual) && /0\.5–2/.test(drug('ketamine').dose.usual) && drug('fent').conc[0][1] === 10 && drug('propofol').conc[0][1] === 10000 && drug('ketamine').conc[1][1] === 4, 'and the same ranges and bag strengths');
  ok(/Rocuronium outlasts/.test(B().afterNote) && !/Rocuronium/.test(B({ nmb: 'sux' }).afterNote), 'the note about paralysis outlasting sedation is tied to rocuronium'); }

// ------------------------------------------------------------------ the briefing and the sheet
for (const x of R.EXAMPLES) { const b = R.buddy(x.v);
  ok(!b.error && !b.need && b.brief.length === 7 && b.brief.map(l => l[0]).join() === 'Oxygen,Pressure,Drugs,Plan A,Plan B,Plan C,After', x.id + ': a seven-line briefing');
  ok(!/NaN|undefined|Infinity|null/.test(JSON.stringify([b.brief, b.alerts, b.tube, b.blade, b.rescue, b.vent, b.after])), x.id + ': no stray NaN or undefined');
  ok(new RegExp(b.tube.size.replace('.', '\\.') + ' tube').test(line(b, 'Plan A')) && new RegExp(String(b.vent.vt) + ' mL × ' + b.vent.rr).test(line(b, 'After')) && line(b, 'After').indexOf('PEEP ' + b.vent.peepTxt) > 0, x.id + ': the briefing carries the tube and the ventilator numbers shown in the cards');
  const s = R.sheet(x.v); ok(s.indexOf('<!doctype html>') === 0 && /<h1>Intubation plan<\/h1>/.test(s) && s.indexOf(b.vent.vt + ' mL') > 0 && !/NaN|undefined/.test(s) && !/<script/i.test(s), x.id + ': the sheet is a plain page with the same numbers and no script'); }
ok(R.EXAMPLES.length === 5 && R.buddy(R.EXAMPLES[1].v).shock && R.buddy(R.EXAMPLES[2].v).ind.pick === 'ket' && R.buddy(R.EXAMPLES[3].v).vent.rr === 28 && R.buddy(R.EXAMPLES[4].v).pre, 'the five examples show shock, asthma, acidosis and a brain injury');
ok(R.sheet({}) === '' && R.sheet({ kg: '1', cm: '1' }) === '', 'no sheet without a valid patient');
ok(R.sheet({ sex: 'm', cm: '175', kg: '80', scen: '<b>' }).indexOf('<b>') < 0, 'nothing typed reaches the sheet as markup');

// ------------------------------------------------------------------ intubation on one page
const L = K.learnTopics, U = L.proc_rsi, secs = U.blocks.filter(b => b.sec);
ok(U === R.UNI && U.title === 'Tracheal intubation' && secs.length === 15 && R.SECS.length === 15 && new Set(R.SECS).size === 15, 'the intubation page has fifteen sections');
ok(secs.map(s => s.sec).join() === 'means,assess,preox,haemo,plan,induct,nmb,dose,tube,confirm,fail,special,trials,check,sheet', 'in the order the procedure runs');
ok(secs.every(s => s.title && s.sub && s.blocks.length >= 2) && U.blocks.filter(b => b.h).map(b => b.h).join() === 'Before the drugs,The drugs,The tube,Variations and evidence,At the bedside', 'each has a title and a line of description, under five headings');
ok(U.blocks[0].p.length < 240 && U.blocks[2].widget === 'rsitime' && U.blocks[3].widget === 'procglance:proc_rsi' && U.blocks[4].secctl && U.blocks[1].go[0][0] === 'rsi_buddy', 'above them: a short lead, the buddy, the timeline, the at-a-glance card and the open-all control');
const wid = (bl) => bl.reduce((a, b) => a.concat(b.widget ? [b.widget] : [], b.blocks ? wid(b.blocks) : []), []);
ok(wid(U.blocks).sort().join() === ['procap:proc_rsi', 'proccheck:proc_rsi', 'procglance:proc_rsi', 'procone:proc_rsi', 'rsiagent:ind', 'rsiagent:nmb', 'rsicapno', 'rsidesat', 'rsigrades', 'rsikin', 'rsimacocha', 'rsiphys', 'rsiplan', 'rsisit', 'rsitime', 'rsitrials'].sort().join(), 'every tool from the old pages is on it once; the dose calculator moved to the buddy');
const MAP = { means: 'rsi_start', assess: 'rsi_assess', preox: 'rsi_preox', haemo: 'rsi_haemo', induct: 'rsi_induct', nmb: 'rsi_nmb', dose: 'rsi_dose', tube: 'rsi_tube', confirm: 'rsi_confirm', fail: 'rsi_fail', special: 'rsi_special', trials: 'rsi_trials' };
const text = (bl) => JSON.stringify(bl.map(b => { const c = Object.assign({}, b); delete c.widget; delete c.go; delete c.find; return c; }));
for (const s of secs.filter(x => MAP[x.sec])) { const old = OLD[MAP[s.sec]].blocks, kept = old.filter(b => (b.h || b.ul || b.ol || b.table) && !b.go);
  ok(kept.every(b => s.blocks.indexOf(b) >= 0), s.sec + ': every heading, list and table of the old page is in the section');
  ok(!s.blocks.some(b => b.go && b.go.some(g => /^rsi_(?!buddy)/.test(g[0]))) && s.blocks.filter(b => b.src).length === old.filter(b => b.src).length, s.sec + ': links between the old pages are gone, sources stay'); }
ok(secs.filter(s => s.sec === 'dose')[0].blocks.some(b => b.table && b.table.rows.length === 6) && secs.filter(s => s.sec === 'dose')[0].blocks.some(b => b.go && b.go[0][0] === 'rsi_buddy') && !wid(secs.filter(s => s.sec === 'dose')[0].blocks).length, 'the dose section keeps a table and points at the buddy');
ok(wid(secs.filter(s => s.sec === 'plan')[0].blocks).join() === 'procap:proc_rsi' && wid(secs.filter(s => s.sec === 'check')[0].blocks).join() === 'proccheck:proc_rsi' && wid(secs.filter(s => s.sec === 'sheet')[0].blocks).join() === 'procone:proc_rsi', 'the plan picker, the checklist and the one-pager each sit in their own section');
ok(!/—/.test(text(U.blocks)) && !/\bundefined\b|NaN/.test(text(U.blocks)), 'no em dashes or undefined in the page');

// ------------------------------------------------------------------ aliases
const AL = K.alias;
ok(Object.keys(AL).length === 15 && Object.keys(OLD).every(id => AL[id]) && Object.keys(AL).every(id => !L[id]), 'every old page id is an alias, and none is still a page');
ok(Object.keys(AL).every(id => L[AL[id][0]] && (AL[id][1] === '' || (AL[id][0] === 'proc_rsi' && R.SECS.indexOf(AL[id][1].replace('sec-', '')) >= 0))), 'each points at a page that exists, and at a section that exists');
ok(AL.rsi_dose[0] === 'rsi_buddy' && AL.rsi_preox.join() === 'proc_rsi,sec-preox' && R.SECS.every(s => Object.keys(AL).some(id => AL[id][1] === 'sec-' + s) || s === 'dose'), 'the dose page goes to the buddy; every other section can be reached by an id');
ok(K.P.proc_rsi.links[0][0] === 'rsi_buddy' && !K.P.proc_rsi.links.some(l => l[0] === 'rsi_start'), 'the intubation record links to the buddy');

// ------------------------------------------------------------------ the buddy's page
const BP = L.rsi_buddy;
ok(BP === R.BUDDY && BP.blocks[1].widget === 'rsibuddy' && BP.blocks[0].p.length < 240 && BP.blocks.filter(b => b.fold).length === 3 && BP.blocks.some(b => b.src && b.src.length >= 12), 'the buddy page: the tool, how it decides, three folded explanations, sources');
{ const t = BP.blocks.filter(b => b.table)[0].table; ok(t.rows.length === 8 && t.rows.every(r => r.length === 3 && r[0].length > 3 && r[1].length > 20 && r[2].length > 20), 'an eight-row table of the rules it applies');
  const v = BP.blocks.filter(b => b.fold && /ventilator/.test(b.fold))[0].blocks[0].table; ok(v.rows.length === 5 && v.rows[1][1] === '6 (4–6)' && v.rows[2][2] === '10 (8–12)' && v.rows[2][3] === '0–5', 'the ventilator table is built from the same data as the tool'); }
ok(BP.blocks.filter(b => b.go)[0].go.every(g => L[g[0]] || /^(vent_|drips_|calc_)/.test(g[0])), 'its links stay inside the app');
ok(!/—/.test(text(BP.blocks)) && !/\b(colour|centre|haemorrhage|anaesthe\w*|oedema)\b/i.test(JSON.stringify(BP.blocks.filter(b => !b.src))), 'American spelling (v8.46), no em dashes');

// ------------------------------------------------------------------ the tree
ok(K.tree === true && K.learnCount === 32 && Object.keys(L).length === 32 && OLDCOUNT === 36, 'thirty-two pages where there were thirty-six: 23 procedures, the start page, the buddy and seven hubs');
ok(K.learnGroups.length === 8 && K.learnGroups.map(g => g.ids.length).join() === '1,6,5,6,4,3,4,3' && K.learnGroups[0].title === 'Before you start' && K.learnGroups[0].ids[0] === 'proc_start' && !K.learnGroups[0].hub, 'Before you start, then seven groups');
ok(K.learnGroups.slice(1).every(g => g.hub && g.ids[0] === g.hub && L[g.hub] && L[g.hub].title === g.title && g.key && g.hub === 'proc_g_' + g.key), 'each group opens with its own hub page');
ok(K.learnGroups.reduce((a, g) => a.concat(g.ids), []).every(id => L[id]) && new Set(K.learnGroups.reduce((a, g) => a.concat(g.ids), [])).size === 32, 'every page is in exactly one group');
ok(K.ORDER.filter(id => id !== 'proc_start').length === 23 && K.ORDER.filter(id => id !== 'proc_start').every(id => K.learnGroups.some(g => g.ids.indexOf(id) > 0)), 'all twenty-three procedures are still there');
ok(K.learnGroups[1].title === 'Lines and access' && K.learnGroups[1].ids.slice(1).join() === 'proc_cvc,proc_hd,proc_art,proc_pac,proc_io' && K.learnGroups[2].ids.slice(1).join() === 'proc_rsi,rsi_buddy,proc_pdt,proc_cric', 'lines and access first; the airway group holds intubation, the buddy and the two surgical airways');
ok(K.HUBS.length === 7 && K.HUBS.every(hb => hb.kicker && hb.ids.length >= 2), 'seven hubs with a line of description each');
for (const hb of K.HUBS) { const t = L[hb.id]; ok(t.hub === hb.key && t.blocks[0].p.length < 240 && t.blocks[1].widget === 'prochub:' + hb.key && t.blocks.some(b => b.find) && t.blocks.some(b => b.go && b.go[0][0] === 'proc_start'), hb.key + ': lead, cards, a way back to the start page, search text'); }
{ const t = L.proc_g_lines.blocks.filter(b => b.table).map(b => b.table); ok(t.length === 2 && t[0].rows.length === 6 && t[0].head.length === 3 && t[1].rows.length === 3 && t[1].head[0] === 'Which vein', 'the lines hub adds which line for the job, and the three central veins side by side'); }
ok(L.proc_start.title === 'Before you start' && L.proc_start.blocks[1].widget === 'proccats' && L.proc_start.blocks.some(b => b.widget === 'proclido') && K.topics.proc_start.blocks[1].widget === 'procdir', 'the start page is renamed and lists the groups; the original record is untouched');
ok(K.short('proc_cvc') === 'Central line' && K.short('rsi_buddy') === 'Intubation buddy', 'short names for the rows');

console.log('buddy ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
