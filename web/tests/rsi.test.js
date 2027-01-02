// v8.14: rapid sequence intubation — weights and doses, the MACOCHA score, the four physiological checks, the desaturation
// model, the tables behind the widgets (sequence, agents, plans, situations, views, capnography, trials) and the twelve pages.
// Only failures print.
global.window = global;
const K = require('../src/proc.js'); require('../src/proc2.js'); require('../src/proc3.js');
const R = require('../src/rsi.js'); require('../src/rsi2.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const near = (a, b, t) => Math.abs(a - b) <= (t === undefined ? 1e-9 : t);

// ---------------------------------------------------------------- weights
ok(near(R.ibw('m', 175), 70.46, 0.01) && near(R.ibw('f', 165), 56.91, 0.01) && R.ibw('m', 150) === 50 && R.ibw('f', 140) === 45.5, 'ideal weight: 50 or 45.5 kg plus 2.3 kg an inch over five feet, held below that');
const W = R.weights(80, 175, 'm'), O = R.weights(140, 165, 'f'), T = R.weights('55,5', 160, 'f');
ok(!W.obese && !W.severe && near(W.bmi, 26.12, 0.01) && near(W.adj, 74.28, 0.01), '80 kg at 175 cm: BMI 26, adjusted weight 74 kg');
ok(O.obese && O.severe && near(O.bmi, 51.4, 0.05) && near(O.adj, 90.1, 0.1) && near(T.tbw, 55.5) && !T.obese && R.dose('eto', T).basis === 'actual' && R.weights(45, 170, 'm').adj === 45, 'obesity is flagged at 30 and 40; a comma is a decimal point; a light patient is dosed on actual weight');
ok(R.weights(20, 175, 'm').error && R.weights(80, 100, 'm').error && R.weights('', 175, 'm').error && R.weights(80, 'x', 'm').error && R.weights(301, 175, 'm').error, 'weights and heights outside adult range are refused');

// ---------------------------------------------------------------- doses
const D = (id, w, o) => R.dose(id, w, o);
ok(D('eto', W).lo === 16 && D('eto', W).hi === 24 && D('eto', W).mlLo === 8 && D('eto', W).mlHi === 12 && D('eto', W).basis === 'actual', 'etomidate, 80 kg: 16–24 mg, 8–12 mL of 2 mg/mL');
ok(D('ket', W).lo === 80 && D('ket', W).hi === 160 && D('ket', W).conc === 50 && D('ket', W).mlHi === 3.2 && D('ket', W, { conc: 10 }).mlHi === 16 && D('ket', W, { conc: 100 }).mlLo === 0.8 && D('ket', W, { conc: 7 }).conc === 50, 'ketamine: 80–160 mg, and the volume follows the vial chosen');
ok(D('pro', W).hi === 160 && D('mid', W).lo === 8 && D('mid', W).hi === 24 && D('fen', W).lo === 75 && D('fen', W).hi === 225 && D('fen', W).unit === 'mcg', 'propofol, midazolam and fentanyl to syringe-sized steps, the top rounded down');
ok(D('roc', W).basis === 'ideal' && near(D('roc', W).kg, 70.46, 0.01) && D('roc', W).lo === 80 && D('roc', W).hi === 90 && D('sux', W).lo === 80 && D('sux', W).hi === 120 && D('sux', W).basis === 'actual', 'paralytics are rounded up: rocuronium 80–90 mg by ideal weight, succinylcholine 80–120 mg by actual');
ok(D('sug', W).lo === 1280 && D('sug', W).hi === 1280 && D('sug', W).mlHi === 12.8, 'sugammadex 16 mg/kg: 1,280 mg, 12.8 mL');
const sh = { shock: true };
ok(D('eto', W, sh).lo === 8 && D('eto', W, sh).hi === 16 && D('ket', W, sh).lo === 40 && D('ket', W, sh).hi === 80 && D('pro', W, sh).hi === 80 && D('eto', W, sh).shock, 'in shock the induction doses are about half');
ok(D('roc', W, sh).lo === 90 && D('roc', W, sh).hi === 90 && D('sux', W, sh).lo === 120 && D('sux', W, sh).hi === 120 && !D('sug', W, sh).shock, 'and the paralytic is given in full');
ok(D('eto', O).basis === 'adjusted' && near(D('eto', O).kg, 90.1, 0.1) && D('eto', O).hi === 26 && D('sux', O).kg === 140 && D('sux', O).hi === 210 && D('roc', O).basis === 'ideal' && D('roc', O).hi === 70 && D('sug', O).hi === 2240, 'BMI 51: induction by adjusted weight, succinylcholine by actual (210 mg), rocuronium by ideal, sugammadex by actual');
const mid = R.weights(100, 175, 'm');
ok(mid.obese && !mid.severe && D('eto', mid).basis === 'actual' && D('pro', mid).basis === 'adjusted' && D('ket', mid).basis === 'actual', 'between a BMI of 30 and 40 only propofol moves to adjusted weight');
ok(R.doses(W, {}).length === 8 && R.doses(W, { ketConc: 10 })[1].conc === 10 && R.doses(W, { ketConc: 10 })[0].conc === 2 && R.doses(R.weights(1, 1, 'm'), {}).length === 0 && R.dose('nope', W) === null, 'eight rows for a valid patient, none otherwise');
ok(R.DRUGS.every(d => R.dose(d.id, W).lo <= R.dose(d.id, W).hi && R.dose(d.id, W).lo > 0) && R.DRUGS.filter(d => d.kind === 'ind').every(d => R.dose(d.id, W).hi <= d.hi * W.tbw + 1e-9), 'no induction dose ever exceeds its per-kilogram ceiling');
ok(R.tube(W).size === '7.5–8.0' && R.tube(W).depth === 23 && R.tube(W).vtLo === 420 && R.tube(W).vtHi === 560 && R.tube(O).size === '7.0–7.5' && R.tube(O).depth === 21 && R.tube(O).vtLo === 340 && R.tube({ error: 'x' }) === null, 'tube, depth and tidal volume from sex and height, not weight');
ok(R.PUSH.length === 2 && /100 mcg\/mL/.test(R.PUSH[0].conc) && /50–200 mcg/.test(R.PUSH[0].dose) && /10 mcg\/mL/.test(R.PUSH[1].conc) && /5–20 mcg/.test(R.PUSH[1].dose), 'the two push-dose syringes');

// ---------------------------------------------------------------- MACOCHA and physiology
ok(R.MACOCHA.length === 7 && R.MACOCHA.reduce((n, m) => n + m.pts, 0) === 12 && R.MACOCHA[0].pts === 5 && R.MACOCHA[1].pts === 2, 'MACOCHA: seven items, twelve points, five of them for Mallampati III or IV');
ok(R.macocha({}).score === 0 && !R.macocha({}).hard && R.macocha({ osa: 1 }).score === 2 && !R.macocha({ osa: 1 }).hard && R.macocha({ osa: 1, coma: 1 }).hard && R.macocha({ mall: 1 }).hard && R.macocha({ mall: 1, osa: 1, neck: 1, mouth: 1, coma: 1, hypox: 1, op: 1 }).score === 12, 'three or more predicts a difficult intubation');
ok(near(R.shockIndex(110, 100), 1.1) && isNaN(R.shockIndex('', 100)) && isNaN(R.shockIndex(100, 0)), 'shock index is heart rate over systolic pressure');
const ph = (v) => R.phys(v).flags.join();
ok(ph({}) === '' && ph({ spo2: 92 }) === 'hypox' && ph({ spo2: 93 }) === '' && ph({ pf: true }) === 'hypox' && ph({ sbp: 89 }) === 'shock' && ph({ sbp: 120, hr: 100 }) === 'shock' && ph({ sbp: 130, hr: 100 }) === '' && ph({ pressor: true }) === 'shock', 'hypoxemia under 93% or a P/F under 150; hypotension under 90, a shock index over 0.8 or a pressor');
ok(ph({ ph: 7.19 }) === 'acid' && ph({ ph: 7.2 }) === '' && ph({ rv: true }) === 'rv' && ph({ spo2: 89, sbp: 86, hr: 124, ph: 7.18, rv: true }) === 'hypox,shock,acid,rv' && R.phys({ sbp: 100, hr: 95 }).siArrest && !R.phys({ sbp: 100, hr: 85 }).siArrest && R.phys({ sbp: 100, hr: 85 }).siHigh, 'acidosis under 7.2, the right ventricle by declaration, and the 0.9 mark for arrest');
ok(R.PHYS.length === 4 && R.PHYS.every(x => x.name && x.test && x.why && x.act.length === 4), 'each of the four comes with why it matters and four things to do');

// ---------------------------------------------------------------- desaturation
ok(near(R.sat(26.7), 0.5, 0.01) && near(R.sat(60), 0.905, 0.01) && near(R.sat(100), 0.975, 0.005) && R.sat(0) === 0 && R.sat(40) < R.sat(41), 'the dissociation curve: half saturated at 27 mm Hg, 90% at 60');
const pre = {}; R.DESAT_PRESETS.forEach(p => { pre[p.id] = R.desat(p); });
ok(pre.healthy.t90 >= 450 && pre.healthy.t90 <= 510 && pre.ill.t90 >= 290 && pre.ill.t90 <= 340 && pre.obese.t90 >= 165 && pre.obese.t90 <= 205, 'the textbook figures: about eight minutes healthy, five moderately ill, three obese');
ok(pre.ards.start < 95 && pre.ards.t90 <= 60 && pre.pna.start < 99.5 && pre.pna.t90 < pre.ill.t90 && pre.healthy.start > 99.5, 'shunt lowers the starting saturation and shortens the time, whatever the preoxygenation');
const air = R.desat(Object.assign({}, R.DESAT_PRESETS[0], { eto2: 14 }));
ok(air.t90 > 0 && air.t90 <= 60 && air.start > 94 && air.start < 99, 'without preoxygenation a healthy adult has under a minute');
ok(Object.keys(pre).every(k => pre[k].pts.length === 121 && pre[k].pts.every((p, i, a) => i === 0 || p.sa <= a[i - 1].sa + 1e-9)), 'saturation never rises during apnea');
const base = { frc: 2, vo2: 300, shunt: 10, eto2: 85 }, t = (o) => R.desat(Object.assign({}, base, o)).t90;
ok(t({ frc: 2.5 }) > t({}) && t({ frc: 1.2 }) < t({}) && t({ vo2: 400 }) < t({}) && t({ vo2: 220 }) > t({}) && t({ eto2: 95 }) > t({}) && t({ eto2: 50 }) < t({}) && t({ shunt: 30 }) < t({}), 'more lung, more oxygen and less demand each lengthen it; shunt shortens it');
ok(pre.healthy.cliff > 0 && pre.healthy.cliff <= 30 && pre.healthy.store === 2205 && R.desat({ frc: 0.1, vo2: 9999, shunt: 99, eto2: 200 }).pts.length === 121, 'the fall from 90% to 70% takes seconds; inputs are held in range');

// ---------------------------------------------------------------- the tables behind the widgets
ok(R.TIMELINE.length === 9 && new Set(R.TIMELINE.map(x => x.id)).size === 9 && R.TIMELINE.every(x => x.at && x.name && x.aim && x.trap && x.todo.length >= 4) && R.TIMELINE[0].id === 'decide' && R.TIMELINE[4].at === '0' && R.TIMELINE[8].id === 'after', 'nine steps, each with an aim, things to do and a trap');
ok(R.AGENTS.ind.map(a => a.id).join() === 'eto,ket,pro,mid' && R.AGENTS.nmb.map(a => a.id).join() === 'roc,sux' && R.AGENTS.ind.concat(R.AGENTS.nmb).every(a => R.drug(a.id) && a.dose && a.pressure && a.pick && a.note && a.how.length >= 3 && a.good.length >= 2 && a.bad.length >= 3), 'four induction agents and two paralytics, each with dose, effect on pressure, and the case for and against');
ok(/17\.0% against 22\.1%/.test(R.AGENTS.ind[0].good.join()) && /22\.1% against 17\.0%/.test(R.AGENTS.ind[1].bad.join()) && /29\.1% against 28\.1%/.test(R.AGENTS.ind[0].bad.join()) && /16 mg\/kg/.test(R.AGENTS.nmb[0].good.join()), 'the agents quote the trial and the label');
ok(R.SUX_NO.length === 7 && /hyperkal/i.test(R.SUX_NO[0]) && /burn/i.test(R.SUX_NO.join()) && /malignant hyperthermia/i.test(R.SUX_NO.join()), 'seven reasons not to give succinylcholine');
ok(R.gap('eto', 'roc').gap === 67 && R.gap('eto', 'roc').exposed && R.gap('ket', 'roc').gap === 60 && !R.gap('ket', 'sux').exposed && R.gap('ket', 'sux').gap === 0 && !R.gap('pro', 'sux').exposed && R.gap('roc', 'eto') === null && R.gap('x', 'y') === null, 'rocuronium outlasts every induction agent by about an hour; succinylcholine does not');
ok(R.PLANS.map(p => p.id).join('') === 'ABSD' && R.PLANS[0].limit === 3 && R.PLANS[1].limit === 3 && /failed intubation/.test(R.PLANS[0].fail) && /cannot intubate, cannot oxygenate/.test(R.PLANS[1].fail) && /6\.0 cuffed tube/.test(R.PLANS[3].todo.join()) && R.PLANS.every(p => p.todo.length >= 4), 'plans A to D with their limits and the words to say');
ok(R.SITS.length === 12 && new Set(R.SITS.map(s => s.id)).size === 12 && R.SITS.every(s => s.name && s.trap && s.rows.length === 4 && s.rows.map(r => r[0]).join() === 'Before,Oxygen,Drugs,After' && s.rows.every(r => r[1].length > 10)), 'twelve situations, each read the same way: before, oxygen, drugs, after, and the trap');
ok(R.GRADES.map(g => g.g).join('') === '1234' && R.GRADES.every(g => g.name && g.seen && g.act), 'four laryngoscopic views');
ok(R.CAPNO.map(c => c.id).join() === 'trachea,oesoph,arrest,flat' && R.CAPNO.map(c => R.sustained(c.amp).ok).join() === 'true,false,true,false' && R.CAPNO.every(c => c.amp.length === 8) && R.sustained([10, 10, 10, 10, 10, 10]).steady === false && R.sustained([7, 7, 7, 7, 7, 7, 7]).tall === false && R.sustained([20, 20, 20, 20, 20, 20, 12]).steady === false, 'sustained exhaled carbon dioxide: every breath, seven of them, above 7.5 mm Hg, not fading');

// ---------------------------------------------------------------- the trials say what the papers say
const tr = {}; R.TRIALS.forEach(x => { tr[x.id] = x; });
ok(R.TRIALS.length === 17 && new Set(R.TRIALS.map(x => x.id)).size === 17 && R.TRIALS.every(x => x.name && x.year >= 2009 && x.year <= 2025 && x.n > 50 && x.where && x.q && x.out && x.take && R.STEPS.some(s => s[0] === x.step)), 'seventeen entries, each with a question, an outcome and a line on what to take from it');
const ab = (id, a, b, n) => tr[id].a[1] === a && tr[id].b[1] === b && tr[id].n === n;
ok(ab('preoxi', 9.1, 18.5, 1301) && ab('florali2', 23, 27, 313) && ab('prevent', 10.9, 22.8, 401) && ab('ramp', 76.2, 85.4, 260) && ab('dsi', 98.8, 89.9, 62), 'oxygen: PREOXI, FLORALI-2, PreVent, the ramp trial, delayed sequence');
ok(ab('prepare2', 21.0, 18.2, 1065) && ab('rsi', 22.1, 17.0, 2365) && ab('evk', 85.1, 77.3, 801) && ab('curasmur', 74.6, 79.4, 1248) && /28\.1% against 29\.1%/.test(tr.rsi.take) && /66\.8% against 64\.1%/.test(tr.evk.take), 'pressure and drugs: PREPARE II, RSI, EvK, CURASMUR');
ok(ab('device', 85.1, 70.8, 1417) && ab('styleto', 78.2, 71.5, 999) && ab('bougie', 80.4, 83.0, 1102) && ab('beam', 98, 87, 757) && ab('iris', 0.6, 0.5, 3472), 'the tube: DEVICE, STYLETO, BOUGIE, BEAM, IRIS');
ok(tr.intube.n === 2964 && /45\.2%/.test(tr.intube.take) && /42\.6%/.test(tr.intube.take) && /9\.3%/.test(tr.intube.take) && /3\.1%/.test(tr.intube.take) && !tr.intube.a && tr.apneic.n === 356 && !tr.apneic.a && /10\.3 against 9\.6/.test(tr.ketased.take), 'INTUBE, the two trials of nasal oxygen and KETASED carry their figures in words');
ok(R.trials('all').length === 17 && R.trials().length === 17 && R.trials('oxygen').length === 6 && R.trials('pressure').length === 1 && R.trials('drugs').length === 4 && R.trials('tube').length === 5 && R.trials('risk').length === 1 && R.ONGOING.length === 3, 'filtered by the step they changed');
ok(Object.keys(R.SRC).length >= 34 && Object.keys(R.SRC).every(k => /(19|20)\d\d|prescribing information/.test(R.SRC[k]) && R.SRC[k].length > 50), 'every source is a full citation');

// ---------------------------------------------------------------- the pages
const ids = R.ORDER, known = new Set(Object.keys(K.learnTopics));
ok(ids.length === 12 && ids.every(id => R.topics[id]) && K.learnCount === 36 && Object.keys(K.topics).length === 24, 'twelve pages added to the twenty-four of the Procedures area');
ok(K.learnGroups.length === 9 && K.learnGroups.map(g => g.title).join('|') === 'Start|Lines and access|Airway|Rapid sequence intubation|Pleura|Bronchoscopy|Abdomen and spine|Heart|At the bedside' && K.learnGroups[3].ids.join() === ids.join() && K.groups.length === 8, 'filed as their own group straight after the airway procedures');
ids.forEach(id => { const p = R.topics[id], w = p.blocks.filter(b => b.widget).map(b => b.widget), go = p.blocks.filter(b => b.go).reduce((a, b) => a.concat(b.go), []);
  ok(p.title && p.short && p.short.length <= 22 && p.kicker && p.blocks[0].p && p.blocks[0].p.length > 150 && p.blocks.some(b => b.src && b.src.length >= 3 && b.src.every(s => s && s.length > 50)), id + ': a title, a lead paragraph and at least three sources');
  ok(w.length >= (id === 'rsi_haemo' ? 0 : 1) && w.every(x => /^rsi/.test(x)) && go.length >= (id === 'rsi_trials' ? 0 : 3) && go.every(g => g.length === 3 && (g[0].indexOf('rsi_') !== 0 && g[0].indexOf('proc_') !== 0 || known.has(g[0]))), id + ': its tool, and links that exist'); });
const widgets = ids.reduce((a, id) => a.concat(R.topics[id].blocks.filter(b => b.widget).map(b => b.widget)), []);
ok(widgets.join() === 'rsitime,rsimacocha,rsiphys,rsidesat,rsiagent:ind,rsiagent:nmb,rsikin,rsidose,rsigrades,rsicapno,rsiplan,rsisit,rsitrials', 'thirteen tools across the twelve pages');
ok(R.topics.rsi_start.blocks.some(b => b.table && b.table.rows.length === 10 && /Society of Critical Care Medicine, 2023/.test(b.table.head[1])) && /45\.2%/.test(R.topics.rsi_start.blocks[0].p), 'the first page carries the guideline’s ten statements and the size of the risk');
ok(K.P.proc_rsi.links[0][0] === 'rsi_start' && K.topics.proc_rsi.blocks.some(b => b.go && b.go[0][0] === 'rsi_start') && R.topics.rsi_start.blocks.some(b => b.go && b.go[0][0] === 'proc_rsi'), 'the intubation page and the new group point at each other');
ok(ids.filter(id => R.topics[id].blocks.some(b => b.find && b.find.length > 200)).length >= 8, 'what the tools show is open to the search');

// ---------------------------------------------------------------- the writing
const run = []; const walk = (v, key) => { if (key === 'src' || key === 'SRC' || key === 'find') return; if (typeof v === 'string') run.push(v); else if (Array.isArray(v)) v.forEach(x => walk(x)); else if (v && typeof v === 'object') Object.keys(v).forEach(k => { if (typeof v[k] !== 'function') walk(v[k], k); }); };
walk(R.topics); walk(R.TIMELINE); walk(R.AGENTS); walk(R.PLANS); walk(R.SITS); walk(R.PHYS); walk(R.TRIALS); walk(R.CAPNO); walk(R.GRADES); walk(R.SUX_NO); walk(R.PUSH); walk(R.ONGOING);
const text = run.join('\n');
ok(run.length > 900 && text.length > 45000, 'the group is ' + run.length + ' lines of text');
ok(!/—/.test(text) && !/ {2,}/.test(text) && !/\?\?|TODO|TBD|lorem ipsum|undefined|\bNaN\b/.test(text), 'no em dashes, double spaces or placeholders');
ok(!/\b(anaesthe\w*|haemorrhag\w*|haemodynam\w*|oedema|oesophag\w*|hypoxaemi\w*|ischaemi\w*|fibreoptic|centre|litre|apnoea|apnoeic|adrenaline|noradrenaline|manoeuvr\w*|(?!improvisation\b)\w+isation|(?!(?:raised|advised|revised|supervised|unsupervised|compromised|immunocompromised|exercised|excised|incised|promised|surprised|comprised|devised|disguised|improvised|bruised|poised|praised|premised)\b)\w+ised|paralyse\w*)\b/i.test(text), 'American spelling (v8.46), with drug names as they are on the vial and in the infusions area');
ok(!/\b(UT|Dell|Longhorns?|Texas|Austin|Seton|Vanderbilt)\b/.test(text), 'no institution is named');
ok(ids.every(id => R.topics[id].blocks.some(b => (b.note || '').length > 60)), 'every page says it is a study aid and that the local protocol governs');

console.log('rsi ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
