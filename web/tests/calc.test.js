// v8.15: scores and calculators, and the acid-base analysis. Every calculator's definition, its example, its bounds and its
// arithmetic against values worked by hand or published; the acid-base engine against the rules it states; the pages built
// from both. Only failures print.
global.window = global;
const A = require('../src/acid.js');
const C = require('../src/calc.js'); require('../src/calc2.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const near = (a, b, t) => Math.abs(a - b) <= (t === undefined ? 1e-9 : t);
const run = (id, v) => C.run(id, v), val = (id, v) => { const r = run(id, v); return r && r.val !== undefined ? r.val : JSON.stringify(r); };

// ------------------------------------------------------------------ the catalog
ok(C.ORDER.length === 39, 'thirty-nine calculators, got ' + C.ORDER.length);
ok(C.GROUPS.length === 6 && C.GROUPS.every(g => C.ORDER.some(id => C.DEF[id].g === g[0])), 'six groups, none empty');
ok(new Set(C.ORDER).size === C.ORDER.length, 'ids are unique');
for (const id of C.ORDER) { const d = C.DEF[id];
  ok(d.title && d.short && d.kicker && d.lead && d.lead.length > 80, id + ': title, short name, kicker and a lead paragraph');
  ok(d.short.length <= 20, id + ': the short name fits a chip (' + d.short + ')');
  ok(C.GROUPS.some(g => g[0] === d.g), id + ': belongs to a known group');
  ok(Array.isArray(d.fields) && d.fields.length >= 2 && new Set(d.fields.map(f => f.id)).size === d.fields.length, id + ': at least two fields with unique ids');
  for (const f of d.fields) { ok(['n', 'b', 's'].indexOf(f.t) >= 0 && f.l && f.l.length <= 100, id + '.' + f.id + ': a typed, labeled field');
    if (f.t === 'n') ok(isFinite(f.min) && isFinite(f.max) && f.min < f.max, id + '.' + f.id + ': a numeric range');
    if (f.t === 'n' && f.ph) ok(+f.ph >= f.min && +f.ph <= f.max, id + '.' + f.id + ': the placeholder is inside the range');
    if (f.t === 's') ok(f.o.length >= 2 && new Set(f.o.map(o => String(o[0]))).size === f.o.length && (f.d || 0) < f.o.length, id + '.' + f.id + ': distinct options and a valid default'); }
  ok(d.how.length >= 1 && d.how.every(r => r.length === 2 && r[0] && r[1]), id + ': how it is scored, as two-column rows');
  ok(d.read.length >= 2 && d.read.every(r => r.length === 2 && r[0] && r[1]), id + ': how to read it');
  ok(d.pearls.length >= 2 && d.pearls.every(p => p.length > 30 && /[.]$/.test(p)), id + ': at least two pearls, each a sentence');
  ok(d.src.length >= 1 && d.src.every(s => /\b(19|20)\d\d\b/.test(s) && /[.]$/.test(s)), id + ': dated sources');
  const r = run(id, d.ex);
  ok(r && !r.need && !r.error && typeof r.val === 'number' && isFinite(r.val), id + ': the example computes (' + JSON.stringify(r).slice(0, 90) + ')');
  if (r && r.val !== undefined) { ok(['v0', 'v1', 'v2'].indexOf(r.cls) >= 0 && r.band && r.text.length > 20, id + ': a band, a severity class and a sentence');
    ok(!/NaN|undefined|Infinity|null/.test(JSON.stringify(r)), id + ': no stray NaN or undefined in the example result');
    ok(r.extra.every(x => x.length === 2 && x[0] && String(x[1]).length), id + ': detail rows are label and value'); }
  const blank = run(id, {}), nums = d.fields.filter(f => f.t === 'n' && !f.opt);
  ok(nums.length ? (blank.need && blank.need.length === nums.length) : (typeof blank.val === 'number'), id + ': blank asks for every required number, or scores zero');
  for (const f of d.fields.filter(x => x.t === 'n')) { const lo = Object.assign({}, d.ex, { [f.id]: String(f.min - 1) }), hi = Object.assign({}, d.ex, { [f.id]: String(f.max + 1) }), bad = Object.assign({}, d.ex, { [f.id]: 'abc' });
    ok(run(id, lo).error && run(id, hi).error && run(id, bad).error, id + '.' + f.id + ': out of range and non-numeric entries are refused');
    const a = run(id, Object.assign({}, d.ex, { [f.id]: String(f.min) })), b = run(id, Object.assign({}, d.ex, { [f.id]: String(f.max) }));
    ok(!/NaN|Infinity/.test(JSON.stringify(a)) && !/NaN|Infinity/.test(JSON.stringify(b)), id + '.' + f.id + ': the ends of the range still give finite results'); }
  const text = [d.title, d.kicker, d.lead].concat(d.pearls, d.how.map(x => x.join(' ')), d.read.map(x => x.join(' ')), d.fields.map(f => f.l)).join(' ');
  ok(!/—/.test(text), id + ': no em dashes in the text');
  ok(!/\b(colour|centre|haemoglobin|anaemia|oedema|haemorrhage|ischaemi\w*|dyspnoea|fibre)\b/i.test(text), id + ': American spelling (v8.46)');
}
ok(run('nope', {}) === null, 'an unknown id returns null');
ok(val('qtc', { qt: '400,0', hr: '60' }) === 400, 'a decimal comma is read as a point');

// ------------------------------------------------------------------ liver
{ const m = C.meld({ bili: 3.2, inr: 1.8, cr: 1.4, na: 131, alb: 2.8, sex: 'f' });
  ok(m.meld === 21 && m.meldna === 25, 'MELD 21 and MELD-Na 25 for bilirubin 3.2, INR 1.8, creatinine 1.4, sodium 131 (worked by hand)');
  ok(m.meld3 === 26, 'MELD 3.0 is 26 for the same woman with albumin 2.8, got ' + m.meld3);
  ok(C.meld({ bili: 3.2, inr: 1.8, cr: 1.4, na: 131, alb: 2.8, sex: 'm' }).meld3 === 25, 'and one point lower for a man (1.33 rounds across the boundary)');
  ok(C.meld({ bili: 0.4, inr: 0.9, cr: 0.6, na: 140 }).meld === 6, 'values under 1.0 are set to 1.0: the floor is 6');
  ok(C.meld({ bili: 40, inr: 8, cr: 9, na: 120 }).meld === 40 && C.meld({ bili: 40, inr: 8, cr: 9, na: 120 }).meldna === 40, 'the ceiling is 40');
  ok(C.meld({ bili: 1, inr: 1, cr: 9, na: 140 }).meld === C.meld({ bili: 1, inr: 1, cr: 4, na: 140 }).meld, 'creatinine is capped at 4.0');
  ok(C.meld({ bili: 1, inr: 1, cr: 1, na: 140, dial: true }).meld === C.meld({ bili: 1, inr: 1, cr: 4, na: 140 }).meld, 'dialysis sets creatinine to 4.0');
  ok(C.meld({ bili: 1.5, inr: 1.2, cr: 1, na: 120 }).meld === 10 && C.meld({ bili: 1.5, inr: 1.2, cr: 1, na: 120 }).meldna === 10, 'sodium is not applied at a MELD of 11 or less');
  ok(C.meld({ bili: 2, inr: 1.5, cr: 1.2, na: 110 }).meldna === C.meld({ bili: 2, inr: 1.5, cr: 1.2, na: 125 }).meldna, 'sodium below 125 counts as 125');
  ok(C.meld({ bili: 2, inr: 1.5, cr: 1.2, na: 150 }).meldna === C.meld({ bili: 2, inr: 1.5, cr: 1.2, na: 137 }).meld, 'sodium above 137 adds nothing');
  ok(C.meld({ bili: 2, inr: 1.5, cr: 6, na: 137, alb: 3.5, sex: 'm' }).meld3 === C.meld({ bili: 2, inr: 1.5, cr: 3, na: 137, alb: 3.5, sex: 'm' }).meld3, 'MELD 3.0 caps creatinine at 3.0');
  ok(C.meld({ bili: 2, inr: 1.5, cr: 1, na: 137, alb: 5, sex: 'm' }).meld3 === C.meld({ bili: 2, inr: 1.5, cr: 1, na: 137, alb: 3.5, sex: 'm' }).meld3 && C.meld({ bili: 2, inr: 1.5, cr: 1, na: 137, alb: 1, sex: 'm' }).meld3 === C.meld({ bili: 2, inr: 1.5, cr: 1, na: 137, alb: 1.5, sex: 'm' }).meld3, 'and holds albumin between 1.5 and 3.5');
  ok(run('meld', { bili: '3.2', inr: '1.8', cr: '1.4', na: '131' }).extra[2][1] === 'needs albumin', 'MELD 3.0 waits for an albumin'); }
ok(val('child', { bili: '1.5', alb: '3.8', inr: '1.2', asc: '1', enc: '1' }) === 5 && run('child', { bili: '1.5', alb: '3.8', inr: '1.2' }).band === 'Class A', 'Child-Pugh: the best case is 5, class A');
ok(val('child', { bili: '4', alb: '2.5', inr: '2.5', asc: '3', enc: '3' }) === 15 && run('child', { bili: '4', alb: '2.5', inr: '2.5', asc: '3', enc: '3' }).band === 'Class C', 'the worst is 15, class C');
ok(run('child', { bili: '2.0', alb: '3.5', inr: '1.7', asc: '1', enc: '1' }).val === 8 && run('child', { bili: '2.0', alb: '3.5', inr: '1.7' }).band === 'Class B', 'the middle bands include their edges: bilirubin 2, albumin 3.5, INR 1.7 score 2 each');
ok(run('child', { bili: '1', alb: '4', inr: '1', asc: '2', enc: '1' }).band === 'Class A' && run('child', { bili: '1', alb: '4', inr: '1', asc: '2', enc: '2' }).band === 'Class B', 'class changes between 6 and 7');
ok(near(val('maddrey', { pt: '21', ptc: '12', bili: '14' }), 55.4, 0.01) && run('maddrey', { pt: '18', ptc: '12', bili: '4.3' }).band === 'Not severe' && run('maddrey', { pt: '18', ptc: '12', bili: '4.4' }).band === 'Severe', 'Maddrey: 4.6 × (PT − control) + bilirubin, severe at 32');
ok(val('gbs', { bun: '12', hb: '14', sex: 'm', sbp: '120', hr: '80' }) === 0 && run('gbs', { bun: '12', hb: '14', sbp: '120', hr: '80' }).band === 'Very low risk', 'Blatchford is 0 when everything is normal');
ok(val('gbs', { bun: '80', hb: '9', sex: 'm', sbp: '85', hr: '110', mel: true, syn: true, liv: true, hf: true }) === 23, 'and 23 at most');
ok(val('gbs', { bun: '12', hb: '12.5', sex: 'm', sbp: '120', hr: '80' }) === 1 && val('gbs', { bun: '12', hb: '12.5', sex: 'f', sbp: '120', hr: '80' }) === 0 && val('gbs', { bun: '12', hb: '11', sex: 'm', sbp: '120', hr: '80' }) === 3 && val('gbs', { bun: '12', hb: '11', sex: 'f', sbp: '120', hr: '80' }) === 1, 'hemoglobin is scored differently in men and women');
ok([[18.1, 0], [18.2, 2], [22.4, 3], [28, 4], [69.9, 4], [70, 6]].every(q => val('gbs', { bun: String(q[0]), hb: '15', sbp: '120', hr: '80' }) === q[1]), 'urea nitrogen steps at 18.2, 22.4, 28 and 70');
ok([[110, 0], [109, 1], [100, 1], [99, 2], [90, 2], [89, 3]].every(q => val('gbs', { bun: '10', hb: '15', sbp: String(q[0]), hr: '80' }) === q[1]), 'systolic pressure steps at 110, 100 and 90');

// ------------------------------------------------------------------ heart
{ const o = { age: 55, tc: 213, hdl: 50, sbp: 120, bptx: false, dm: false, smoke: false }, p = (sex, race, extra) => C.pce(Object.assign({ sex: sex, race: race }, o, extra || {}));
  ok(near(p('f', 'w'), 2.1, 0.06), 'pooled cohort equations, guideline example: white woman 2.1%, got ' + p('f', 'w').toFixed(2));
  ok(near(p('f', 'b'), 3.0, 0.06), 'African American woman 3.0%, got ' + p('f', 'b').toFixed(2));
  ok(near(p('m', 'w'), 5.3, 0.1), 'white man 5.3%, got ' + p('m', 'w').toFixed(2));
  ok(near(p('m', 'b'), 6.1, 0.06), 'African American man 6.1%, got ' + p('m', 'b').toFixed(2));
  for (const g of [['f', 'w'], ['f', 'b'], ['m', 'w'], ['m', 'b']]) { const base = p(g[0], g[1]);
    ok(p(g[0], g[1], { smoke: true }) > base && p(g[0], g[1], { dm: true }) > base && p(g[0], g[1], { bptx: true }) > base && p(g[0], g[1], { sbp: 160 }) > base && p(g[0], g[1], { hdl: 30 }) > base && p(g[0], g[1], { age: 70 }) > base, g.join('') + ': smoking, diabetes, treatment, pressure, low HDL and age each raise the risk');
    ok(p(g[0], g[1], { age: 40, tc: 150, hdl: 80, sbp: 100 }) < 2 && p(g[0], g[1], { age: 79, tc: 300, hdl: 25, sbp: 190, smoke: true, dm: true, bptx: true }) > 50, g.join('') + ': plausible at both extremes'); }
  ok(run('ascvd', { age: '39', tc: '200', hdl: '50', sbp: '120' }).error && run('ascvd', { age: '80', tc: '200', hdl: '50', sbp: '120' }).error, 'ages outside 40 to 79 are refused');
  ok(run('ascvd', { age: '55', tc: '213', hdl: '50', sbp: '120', sex: 'f' }).band === 'Low' && run('ascvd', { age: '55', tc: '213', hdl: '50', sbp: '120', sex: 'm' }).band === 'Borderline' && run('ascvd', C.DEF.ascvd.ex).band === 'Intermediate', 'bands at 5%, 7.5% and 20%'); }
ok(val('chads', {}) === 0 && val('chads', { age: '2', sex: 'f', chf: true, htn: true, str: true, vasc: true, dm: true }) === 9, 'CHA2DS2-VASc runs 0 to 9');
ok(run('chads', { sex: 'f' }).val === 1 && run('chads', { sex: 'f' }).band === 'Low risk' && run('chads', { sex: 'f', htn: true }).band === 'Consider anticoagulation' && run('chads', { htn: true, dm: true }).band === 'Anticoagulate', 'female sex alone does not earn an anticoagulant');
ok(val('hasbled', { htn: true, ren: true, liv: true, str: true, bld: true, inr: true, age: true, drug: true, alc: true }) === 9 && run('hasbled', { htn: true, age: true }).band === 'Moderate', 'HAS-BLED runs to 9');
ok(val('heart', { hx: '2', ecg: '2', age: '2', rf: '2', tn: '2' }) === 10 && run('heart', { hx: '1', ecg: '1', age: '1', rf: '1' }).band === 'Moderate' && run('heart', { hx: '1', ecg: '1', age: '1' }).band === 'Low', 'HEART: low to 3, moderate 4 to 6');
ok(val('rcri', { surg: true, ihd: true, hf: true, cva: true, ins: true, cr: true }) === 6 && run('rcri', {}).band === 'Low', 'RCRI runs to 6');
{ const r = run('qtc', { qt: '400', hr: '60' }); ok(r.val === 400 && r.extra.every(x => x[1] === '400 ms'), 'at 60 a minute all four corrections return the measured QT');
  const f = run('qtc', { qt: '360', hr: '120' }); ok(f.val === Math.round(360 / Math.cbrt(0.5)) && f.extra[1][1] === Math.round(360 / Math.sqrt(0.5)) + ' ms' && +f.extra[1][1].replace(' ms', '') > f.val, 'at 120 Bazett is higher than Fridericia'); }

// ------------------------------------------------------------------ clots
ok(val('wellspe', { dvt: true, alt: true, hr: true, imm: true, prev: true, haem: true, ca: true }) === 12.5 && run('wellspe', { hr: true, imm: true, haem: true }).band === 'PE unlikely' && run('wellspe', { hr: true, alt: true }).band === 'PE likely', 'Wells PE: likely above 4');
ok(run('perc', {}).band === 'PERC negative' && run('perc', { age: true }).band === 'PERC positive', 'PERC: any one criterion makes it positive');
ok(val('geneva', { age: true, prev: true, surg: true, ca: true, pain: true, haem: true, hr: '5', palp: true }) === 22 && run('geneva', { hr: '3' }).band === 'Low' && run('geneva', { hr: '3', age: true }).band === 'Intermediate' && run('geneva', { hr: '5', pain: true, prev: true }).band === 'High', 'revised Geneva: 4 and 11');
{ const r = run('pesi', { age: '50', sex: 'f' }); ok(r.val === 50 && r.band === 'Class I', 'PESI: age alone');
  ok(run('pesi', { age: '56', sex: 'm' }).band === 'Class II' && run('pesi', { age: '76', sex: 'm' }).band === 'Class III' && run('pesi', { age: '76', sex: 'm', hr: true }).band === 'Class IV' && run('pesi', { age: '76', sex: 'm', hr: true, sbp: true }).band === 'Class V', 'classes change at 65, 85, 105 and 125');
  ok(val('pesi', { age: '70', sex: 'm', ca: true, hf: true, lung: true, hr: true, sbp: true, rr: true, temp: true, ams: true, sat: true }) === 300, 'every item: 70 + 230');
  ok(/Simplified PESI 0 /.test(run('pesi', { age: '80', sex: 'm' }).text) && /Simplified PESI 1 /.test(run('pesi', { age: '81', sex: 'f' }).text) && /Simplified PESI 1 /.test(run('pesi', { age: '50', sex: 'f', hf: true, lung: true }).text), 'simplified PESI: age over 80 counts, heart and lung disease share one point'); }
ok(val('wellsdvt', { alt: true }) === -2 && val('wellsdvt', { ca: true, par: true, bed: true, tend: true, leg: true, calf: true, pit: true, coll: true, prev: true }) === 9 && run('wellsdvt', { calf: true, pit: true, alt: true }).band === 'DVT unlikely', 'Wells DVT: an alternative diagnosis takes two away');
ok(val('fourt', {}) === 0 && val('fourt', { t1: '2', t2: '2', t3: '2', t4: '2' }) === 8 && run('fourt', { t1: '2', t2: '1' }).band === 'Low' && run('fourt', { t1: '2', t2: '2' }).band === 'Intermediate' && run('fourt', { t1: '2', t2: '2', t4: '2' }).band === 'High', '4Ts: 4 and 6');
ok(val('padua', { ca: true, prev: true, mob: true, thr: true, surg: true, age: true, hf: true, mi: true, inf: true, bmi: true, horm: true }) === 20 && run('padua', { mob: true }).band === 'Low risk' && run('padua', { mob: true, age: true }).band === 'High risk', 'Padua: high at 4');
ok(val('dic', { plt: '2', dd: '3', pt: '2', fib: '1' }) === 8 && run('dic', { plt: '2', dd: '2' }).band === 'Not overt DIC' && run('dic', { plt: '2', dd: '3' }).band === 'Overt DIC', 'ISTH: overt at 5');

// ------------------------------------------------------------------ lung
{ const r = run('aagrad', { pao2: '100', paco2: '40', fio2: '21', age: '20' }); ok(near(r.val, 0, 1) && r.band === 'Normal', 'A–a gradient is about zero at PaO2 100, PaCO2 40 on room air');
  ok(run('aagrad', { pao2: '60', paco2: '80', fio2: '21', age: '40' }).val <= 0 + 1, 'pure hypoventilation leaves it normal');
  ok(run('aagrad', { pao2: '60', paco2: '40', fio2: '50', age: '40' }).extra[3][1] === '120', 'P/F ratio 120 at PaO2 60 on 50%');
  ok(run('aagrad', { pao2: '62', paco2: '34', fio2: '21', age: '54', patm: '630' }).val < run('aagrad', { pao2: '62', paco2: '34', fio2: '21', age: '54' }).val, 'a lower barometric pressure lowers the alveolar value'); }
ok(near(val('rox', { spo2: '92', fio2: '60', rr: '30' }), 5.11, 0.005) && run('rox', { spo2: '90', fio2: '80', rr: '32', t: '12' }).band === 'High risk of failure' && run('rox', { spo2: '90', fio2: '80', rr: '32', t: '2' }).band === 'Indeterminate', 'ROX: (SpO2 ÷ FiO2) ÷ rate, read against the hour');
ok(run('rox', { spo2: '95', fio2: '50', rr: '39', t: '12' }).band === 'Indeterminate' && run('rox', { spo2: '95', fio2: '50', rr: '38', t: '12' }).band === 'Low risk of failure', 'the low-risk line is 4.88');
ok(val('rsbi', { rr: '30', vt: '250' }) === 120 && run('rsbi', { rr: '30', vt: '250' }).band === 'Unfavorable' && run('rsbi', { rr: '26', vt: '250' }).band === 'Favorable', 'RSBI: unfavorable at 105');
ok(near(val('pbw', { cm: '152.4', sex: 'm' }), 50, 0.01) && near(val('pbw', { cm: '152.4', sex: 'f' }), 45.5, 0.01) && near(val('pbw', { cm: '177.8', sex: 'm' }), 73.1, 0.11) && run('pbw', { cm: '177.8', sex: 'm' }).extra[1][1] === '440 mL', 'predicted body weight: 50 or 45.5 kg at 60 inches, 2.3 kg an inch above');
{ const t = { pp: '2.0', sp: '5.0', pl: '90', sl: '200', uln: '222' }; ok(run('lights', t).band === 'Transudate' && run('lights', Object.assign({}, t, { pp: '2.6' })).band === 'Exudate' && run('lights', Object.assign({}, t, { pl: '125' })).band === 'Exudate' && run('lights', Object.assign({}, t, { pl: '150', sl: '400' })).band === 'Exudate', 'Light: each criterion alone makes an exudate');
  ok(/transudate by gradient/.test(run('lights', { pp: '3.2', sp: '6.0', pl: '100', sl: '220', uln: '222', sa: '3.6', pa: '2.2' }).band) && /transudate by gradient/.test(run('lights', { pp: '2.6', sp: '5.8', pl: '160', sl: '240', uln: '222' }).band), 'a wide albumin or protein gradient flags the diuresed transudate'); }
ok(val('curb', { c: true, u: true, r: true, b: true, a: true }) === 5 && run('curb', { a: true }).band === 'Low' && run('curb', { a: true, u: true, r: true }).band === 'Severe', 'CURB-65');
ok(val('bode', { fev1: '70', walk: '400', mrc: '0', bmi: '25' }) === 0 && val('bode', { fev1: '30', walk: '100', mrc: '4', bmi: '19' }) === 10 && run('bode', { fev1: '50', walk: '350', mrc: '2', bmi: '21' }).val === 3, 'BODE: 0 to 10, with the boundaries where the paper puts them');
ok(val('gap', { sex: 'f', age: '60', fvc: '80', dlco: '60' }) === 0 && val('gap', { sex: 'm', age: '70', fvc: '45', cant: true }) === 8 && run('gap', { sex: 'm', age: '63', fvc: '75', dlco: '55' }).val === 4 && run('gap', { sex: 'm', age: '63', fvc: '75', dlco: '55' }).band === 'Stage II', 'GAP: 0 to 8, cannot perform scores 3');
ok(run('gap', { sex: 'm', age: '63', fvc: '75' }).need, 'GAP asks for a DLCO unless it could not be done');
ok(run('stopbang', { s: true, t: true }).band === 'Low risk' && run('stopbang', { s: true, t: true, g: true }).band === 'High risk' && run('stopbang', { s: true, a: true, p: true }).band === 'Intermediate' && val('stopbang', { s: true, t: true, o: true, p: true, b: true, a: true, n: true, g: true }) === 8, 'STOP-BANG: two STOP items with male sex is high risk');
ok(val('rapid', { bun: '10', age: '40', pur: '0', src: '0', alb: '3.5' }) === 0 && val('rapid', { bun: '30', age: '75', pur: '1', src: '1', alb: '2' }) === 7 && run('rapid', { bun: '14', age: '50', pur: '1', src: '0', alb: '3' }).val === 3, 'RAPID: 0 to 7');

// ------------------------------------------------------------------ ICU
{ const z = { pf: '450', plt: '200', bili: '0.8', cv: '0', gcs: '15', cr: '0.9' }; ok(val('sofa', z) === 0, 'SOFA is 0 with everything normal');
  ok(val('sofa', { pf: '80', vent: true, plt: '10', bili: '13', cv: '4', gcs: '3', cr: '6' }) === 24, 'and 24 at most');
  ok(val('sofa', Object.assign({}, z, { pf: '150' })) === 2 && val('sofa', Object.assign({}, z, { pf: '150', vent: true })) === 3 && val('sofa', Object.assign({}, z, { pf: '90', vent: true })) === 4, 'the respiratory score passes 2 only on ventilatory support');
  ok(val('sofa', Object.assign({}, z, { uo: '400' })) === 3 && val('sofa', Object.assign({}, z, { uo: '150' })) === 4 && val('sofa', Object.assign({}, z, { cr: '5.5', uo: '2000' })) === 4, 'urine output can raise the renal score, never lower it');
  ok([[149, 1], [99, 2], [49, 3], [19, 4]].every(q => val('sofa', Object.assign({}, z, { plt: String(q[0]) })) === q[1]) && [[14, 1], [12, 2], [9, 3], [5, 4]].every(q => val('sofa', Object.assign({}, z, { gcs: String(q[0]) })) === q[1]), 'platelet and coma-scale steps'); }
ok(val('qsofa', { rr: true, ams: true, sbp: true }) === 3 && run('qsofa', { rr: true }).band === 'Negative' && run('qsofa', { rr: true, sbp: true }).band === 'Positive', 'qSOFA: positive at 2');
ok(val('gcs', {}) === 15 && val('gcs', { e: '1', v: '1', m: '1' }) === 3 && run('gcs', { e: '2', v: '2', m: '4' }).band === 'Severe' && /E2 V2 M4/.test(run('gcs', { e: '2', v: '2', m: '4' }).text) && run('gcs', { e: '3', v: '4', m: '5' }).band === 'Moderate', 'Glasgow coma scale: 3 to 15, reported by component');
ok(val('ich', { gcs: '2', vol: true, ivh: true, inf: true, age: true }) === 6 && /about 26%/.test(run('ich', { gcs: '1', vol: true }).text) && /about 0%/.test(run('ich', {}).text), 'ICH score: 0 to 6 with the original mortality');

// ------------------------------------------------------------------ kidney
ok(near(C.ckdepi(1.0, 60, 'm'), 142 * Math.pow(1 / 0.9, -1.2) * Math.pow(0.9938, 60), 1e-9) && Math.round(C.ckdepi(1.0, 60, 'm')) === 86, 'CKD-EPI 2021: a 60-year-old man with creatinine 1.0 has an eGFR of 86');
ok(Math.round(C.ckdepi(0.6, 50, 'f')) === 109 && C.ckdepi(0.7, 50, 'f') > C.ckdepi(0.7, 50, 'm') * 0 && near(C.ckdepi(0.7, 0, 'f'), 142 * 1.012, 1e-9), 'the female spline: 109 at creatinine 0.6, age 50; 142 × 1.012 at the knot');
ok(run('egfr', { cr: '1.4', age: '67', sex: 'f', kg: '78' }).extra[1][1] === Math.round((140 - 67) * 78 / (72 * 1.4) * 0.85) + ' mL/min' && run('egfr', { cr: '1.4', age: '67' }).extra[1][1] === 'needs weight', 'Cockcroft-Gault alongside, when a weight is given');
ok(['G1', 'G2', 'G3a', 'G3b', 'G4', 'G5'].every((s, i) => run('egfr', { cr: ['0.7', '1.1', '1.4', '1.9', '3', '6'][i], age: '60', sex: 'm' }).band === 'Stage ' + s), 'stages G1 to G5');
ok(near(val('fena', { una: '20', pna: '140', ucr: '100', pcr: '2' }), 0.29, 0.005) && run('fena', { una: '60', pna: '140', ucr: '40', pcr: '3' }).band === 'Tubular injury pattern' && /35% supports a prerenal/.test(run('fena', C.DEF.fena.ex).text), 'FENa and FEUrea');
ok(near(val('nagluc', { na: '130', glu: '600' }), 138, 0.01) && run('nagluc', { na: '130', glu: '600' }).extra[1][1] === '142 mEq/L' && val('nagluc', { na: '140', glu: '100' }) === 140, 'sodium corrected for glucose: 1.6 and 2.4 per 100 mg/dL');
ok(near(val('fwd', { na: '154', kg: '70', age: '40', sex: 'm' }), 4.2, 0.01) && near(val('fwd', { na: '154', kg: '70', age: '80', sex: 'f' }), 3.2, 0.06), 'free water deficit: 0.6 × weight in a younger man, 0.45 in an older woman');
{ const r = run('nainf', { na: '110', kg: '70', age: '40', sex: 'm', fl: '513' }); ok(near(r.val, (513 - 110) / 43, 0.05) && /mL\/h/.test(r.text), 'Adrogué-Madias: 3% saline raises a sodium of 110 by 9.4 per liter in 42 L of water');
  ok(run('nainf', { na: '160', kg: '70', age: '40', sex: 'm', fl: '0' }).val < 0 && run('nainf', { na: '154', kg: '70', age: '40', sex: 'm', fl: '154' }).band === 'No change', 'dextrose lowers it; isotonic fluid does nothing');
  ok(run('nainf', { na: '110', kg: '70', age: '40', sex: 'm', fl: '77', k: '40' }).val > run('nainf', { na: '110', kg: '70', age: '40', sex: 'm', fl: '77' }).val, 'added potassium counts as sodium'); }
ok(near(val('cacorr', { ca: '7.6', alb: '2.1' }), 9.1, 0.06) && val('cacorr', { ca: '9', alb: '4' }) === 9, 'calcium: 0.8 mg/dL for each gram of albumin below 4');
ok(val('osmgap', { mosm: '290', na: '140', glu: '90', bun: '14' }) === 0 && val('osmgap', { mosm: '338', na: '139', glu: '108', bun: '18' }) === 48 && val('osmgap', { mosm: '338', na: '139', glu: '108', bun: '18', etoh: '185' }) === -2, 'osmolar gap: ethanol is counted at mg/dL ÷ 3.7');

// ------------------------------------------------------------------ acid-base: the arithmetic
ok(near(A.HH(24, 40), 7.40, 0.002) && near(A.bicarb(7.40, 40), 24, 0.1) && near(A.bicarb(7.10, 80), 24, 0.3), 'Henderson-Hasselbalch round trip');
const an = (v) => A.analyze(v), ids = (v) => an(v).disorders.map(d => d.id).join(','), stepOf = (o, k) => o.steps.filter(s => s.k === k)[0];
ok(an({}).need && an({}).need.length === 2 && an({ ph: '7.4' }).need.length === 1, 'pH and PaCO2 are required');
ok(an({ ph: '9', pco2: '40' }).error && an({ ph: '7.4', pco2: 'x' }).error && an({ ph: '7.4', pco2: '40', na: '400' }).error, 'out of range values are refused');
{ const o = an({ ph: '7.40', pco2: '40' }); ok(o.disorders.length === 0 && o.summary === 'No acid-base disorder identified' && near(o.hco3, 24, 0.15) && o.primary === 'none', 'a normal gas reads as normal, with the bicarbonate taken from the gas'); }
ok(an({ ph: '7.40', pco2: '40', hco3: '24' }).consistent && !an({ ph: '7.40', pco2: '40', hco3: '14' }).consistent && stepOf(an({ ph: '7.40', pco2: '40', hco3: '14' }), 'check').cls === 'v1', 'three numbers that cannot go together are flagged');
// metabolic acidosis and Winters
{ const o = an({ ph: '7.29', pco2: '30', hco3: '14' }); ok(o.primary === 'macid' && near(o.comp.exp, 29, 1e-9) && ids({ ph: '7.29', pco2: '30', hco3: '14' }) === 'macid', 'metabolic acidosis with a PaCO2 inside Winters ± 2 is a single disorder');
  ok(ids({ ph: '7.20', pco2: '36', hco3: '14' }) === 'macid,racid' && ids({ ph: '7.38', pco2: '24', hco3: '14' }).indexOf('ralk') > 0, 'a PaCO2 above the band adds a respiratory acidosis; below it, a respiratory alkalosis');
  ok(ids({ ph: '7.28', pco2: '31', hco3: '14' }) === 'macid' && ids({ ph: '7.27', pco2: '31.5', hco3: '14' }) === 'macid,racid', 'the edge is expected + 2'); }
// metabolic alkalosis
{ const o = an({ ph: '7.52', pco2: '48', hco3: '38' }); ok(o.primary === 'malk' && near(o.comp.exp, 46.6, 1e-9) && o.disorders.length === 1, 'metabolic alkalosis: expected PaCO2 0.7 × 38 + 20 = 46.6');
  ok(ids({ ph: '7.62', pco2: '38', hco3: '38' }) === 'malk,ralk' && ids({ ph: '7.44', pco2: '58', hco3: '38' }) === 'malk,racid', 'more than 5 either side adds a respiratory disorder'); }
// respiratory acidosis: acute, chronic, between, either, and the metabolic additions
{ const r = A.resp(80, 28); ok(near(r.hA, 28) && near(r.hC, 38) && near(r.phA, A.HH(28, 80)) && near(r.sA, 7.08) && near(r.sC, 7.28) && r.time === 'acute', 'PaCO2 80: bicarbonate 28 if acute, 38 if chronic; the shortcut gives 7.08 and 7.28');
  ok(r.phA > r.sA + 0.05, 'the Henderson-Hasselbalch value for acute hypercapnia at 80 is well above the shortcut (' + r.phA.toFixed(2) + ' against ' + r.sA.toFixed(2) + ')');
  ok(A.resp(80, 38).time === 'chronic' && A.resp(80, 33).time === 'between' && A.resp(50, 26).time === 'either' && A.resp(80, 25).add === 'macid' && A.resp(80, 42).add === 'malk', 'chronic, between, too close to call, and a metabolic disorder on either side');
  const o = an({ ph: '7.21', pco2: '70', hco3: '27' }); ok(o.primary === 'racid' && o.disorders[0].name === 'Acute respiratory acidosis' && o.disorders[0].time === 'acute', 'the disorder is named acute');
  ok(an({ ph: '7.34', pco2: '70', hco3: '36' }).disorders[0].name === 'Chronic respiratory acidosis' && an({ ph: '7.25', pco2: '78', hco3: '33' }).disorders[0].name === 'Acute-on-chronic respiratory acidosis', 'or chronic, or acute-on-chronic');
  ok(stepOf(o, 'comp').rows.length === 4 && /If acute/.test(stepOf(o, 'comp').rows[0][0]) && /pH 7\.\d\d/.test(stepOf(o, 'comp').rows[0][1]) && /shortcut/.test(stepOf(o, 'comp').rows[3][0]), 'the step shows the expected pH if acute and if chronic, and the shortcut'); }
// respiratory alkalosis
{ const r = A.resp(20, 20); ok(near(r.hA, 20) && near(r.hC, 16) && r.time === 'acute' && A.resp(20, 16).time === 'chronic' && A.resp(20, 24).add === 'malk' && A.resp(20, 12).add === 'macid', 'PaCO2 20: bicarbonate 20 if acute, 16 if chronic');
  ok(near(A.resp(5, 10).hC, 12), 'chronic compensation has a floor of 12');
  ok(an({ ph: '7.51', pco2: '22', hco3: '17' }).disorders[0].name === 'Chronic respiratory alkalosis', 'named chronic when the bicarbonate has fallen that far'); }
// two primaries and canceling pairs
ok(an({ ph: '6.98', pco2: '62', hco3: '14' }).primary === 'both-acid' && an({ ph: '7.62', pco2: '30', hco3: '30' }).primary === 'both-alk', 'opposite movements are two primary disorders');
ok(an({ ph: '7.40', pco2: '25', hco3: '15' }).primary === 'norm-low' && ids({ ph: '7.40', pco2: '25', hco3: '15' }) === 'macid,ralk' && an({ ph: '7.41', pco2: '60', hco3: '37' }).primary === 'norm-high', 'a normal pH with both values abnormal is two disorders');
// anion gap, albumin, hidden acidosis
{ const o = an({ ph: '7.28', pco2: '24', hco3: '11', na: '137', cl: '104', alb: '2.2' }); ok(near(o.ag.raw, 22) && near(o.ag.corr, 26.5) && o.ag.counts && o.disorders[0].id === 'hagma', 'anion gap 22, corrected to 26.5 for an albumin of 2.2');
  ok(ids({ ph: '7.29', pco2: '30', hco3: '14', na: '138', cl: '114' }) === 'nagma', 'a normal gap makes it a normal anion gap acidosis');
  ok(ids({ ph: '7.33', pco2: '33', hco3: '17', na: '136', cl: '109', alb: '2.0' }).indexOf('hagma') === 0 && ids({ ph: '7.33', pco2: '33', hco3: '17', na: '136', cl: '109' }) === 'nagma', 'correcting for a low albumin can turn a normal gap into a raised one');
  const h = an({ ph: '7.42', pco2: '41', hco3: '26', na: '142', cl: '94' }); ok(h.ag.corr === 22 && h.disorders.map(d => d.id).join(',') === 'hagma,malk', 'a gap of 22 with a normal gas uncovers a gap acidosis and a metabolic alkalosis');
  const m = an({ ph: '7.50', pco2: '46', hco3: '35', na: '140', cl: '91' }); ok(m.ag.raised && !m.ag.counts && m.disorders.map(d => d.id).join(',') === 'malk', 'a gap of 14 in an alkalosis is not called an acidosis');
  ok(an({ ph: '7.40', pco2: '40', hco3: '24', na: '132', cl: '108' }).ag.low, 'a gap of zero is flagged as low'); }
// delta-delta
{ const dd = (v) => an(v).dd, base = { ph: '7.30', pco2: '29' };
  const pure = an(Object.assign({ hco3: '14', na: '140', cl: '104' }, base)); ok(near(pure.dd.ratio, 1) && near(pure.dd.gap, 0) && near(pure.dd.corr, 24) && pure.disorders.length === 1, 'gap 22, bicarbonate 14: ratio 1, delta gap 0, corrected bicarbonate 24');
  ok(ids(Object.assign({ hco3: '14', na: '140', cl: '108' }, base)) === 'hagma,nagma' && near(dd(Object.assign({ hco3: '14', na: '140', cl: '108' }, base)).ratio, 0.6), 'ratio 0.6: a normal-gap acidosis as well');
  ok(ids(Object.assign({ hco3: '14', na: '140', cl: '111' }, base)) === 'nagma' && near(dd(Object.assign({ hco3: '14', na: '140', cl: '111' }, base)).ratio, 0.3), 'ratio 0.3: read as a normal-gap acidosis');
  ok(ids(Object.assign({ hco3: '14', na: '140', cl: '90' }, base)) === 'hagma,malk' && near(dd(Object.assign({ hco3: '14', na: '140', cl: '90' }, base)).ratio, 2.4) && near(dd(Object.assign({ hco3: '14', na: '140', cl: '90' }, base)).corr, 38), 'ratio 2.4: a metabolic alkalosis as well, corrected bicarbonate 38');
  const lac = an(Object.assign({ hco3: '12', na: '140', cl: '98' }, { ph: '7.25', pco2: '26' })); ok(near(lac.dd.ratio, 1.5) && lac.disorders.length === 1 && /one-for-one/.test(stepOf(lac, 'dd').text), 'ratio 1.5 is a gap acidosis alone, and the disagreement with the one-for-one method is explained');
  const co2 = an({ ph: '7.20', pco2: '75', hco3: '28', na: '140', cl: '86' }); ok(co2.dd && co2.disorders.every(d => d.id !== 'malk') && /chronic hypercapnia/.test(stepOf(co2, 'dd').text), 'with a respiratory acidosis the high starting bicarbonate is put down to chronic hypercapnia'); }
// osmolar gap, urine, A–a
{ const o = an({ ph: '7.12', pco2: '18', hco3: '6', na: '140', cl: '100', glu: '100', bun: '14', mosm: '345' }); ok(near(o.osm.calc, 280 + 100 / 18 + 5, 1e-9) && Math.round(o.osm.gap) === 54 && o.osm.raised && o.causes[0].items[0].t === 'Toxic alcohols' && o.causes[0].items[0].hit, 'an osmolar gap of 54 puts toxic alcohols first');
  const u = an({ ph: '7.29', pco2: '30', hco3: '14', na: '138', cl: '114', una: '30', uk: '25', ucl: '85' }); ok(u.uag.val === -30 && u.uag.neg && u.causes[0].items[0].t === 'Loss from the gut', 'a negative urine anion gap points to the gut');
  const k = an({ ph: '7.29', pco2: '30', hco3: '14', na: '138', cl: '114', una: '40', uk: '30', ucl: '50' }); ok(k.uag.val === 20 && k.causes[0].items[0].t === 'Renal tubular acidosis', 'a positive one to the kidney');
  ok(/unreliable/.test(stepOf(an({ ph: '7.29', pco2: '30', hco3: '14', na: '138', cl: '114', una: '10', uk: '25', ucl: '45' }), 'uag').text), 'and a low urine sodium is called out');
  const c = an({ ph: '7.52', pco2: '48', hco3: '38', na: '136', cl: '86', ucl: '8' }); ok(c.ucl.low && c.causes[0].items[0].t === 'Chloride-responsive' && an({ ph: '7.52', pco2: '48', hco3: '38', ucl: '60' }).causes[0].items[0].hit, 'urine chloride sorts a metabolic alkalosis');
  const a = an({ ph: '7.21', pco2: '70', hco3: '27', pao2: '62', fio2: '21', age: '31' }); ok(Math.round(a.aa.val) === 0 && !a.aa.wide && a.causes[0].items[0].hit && /drive/.test(a.causes[0].items[0].t), 'a normal A–a gradient in hypercapnia points to the drive');
  ok(an({ ph: '7.25', pco2: '78', hco3: '33', pao2: '58', fio2: '28', age: '68' }).aa.wide, 'a wide one to the lung'); }
// hints and patterns
ok(an({ ph: '7.29', pco2: '30', hco3: '14' }).hints.length === 1 && an({ ph: '7.29', pco2: '30', hco3: '14', na: '138', cl: '114' }).hints.some(t => /urine anion gap/.test(t)) && an({ ph: '7.40', pco2: '40' }).hints.length === 0, 'missing inputs are suggested only when they would help');
for (const x of A.EXAMPLES) { const o = an(x.v); ok(!o.error && !o.need && o.consistent, x.id + ': the example is internally consistent'); ok(!/NaN|undefined|Infinity/.test(JSON.stringify([o.steps, o.causes, o.summary, o.pattern, o.hints])), x.id + ': no stray NaN in the reading'); }
const EXP = { dka: ['hagma,malk', /vomiting/], sepsis: ['hagma', null], copd: ['racid', null], opioid: ['racid', null], asa: ['ralk,hagma', /salicylate/], diarrhea: ['nagma', null], vomit: ['malk', null], methanol: ['hagma', null], arrest: ['hagma,racid', /cardiac arrest/] };
for (const x of A.EXAMPLES) { const o = an(x.v), e = EXP[x.id]; ok(e && o.disorders.map(d => d.id).join(',') === e[0], x.id + ': reads as ' + (e && e[0]) + ', got ' + o.disorders.map(d => d.id).join(',')); if (e && e[1]) ok(e[1].test(o.pattern), x.id + ': the pattern line names the classic cause'); }
ok(an(A.EXAMPLES[1].v).causes[0].items[0].t === 'Lactic acidosis' && /lactate 9.5/.test(an(A.EXAMPLES[1].v).causes[0].items[0].why), 'septic shock: lactate leads the list, with the number');
ok(/another anion/.test(an({ ph: '7.20', pco2: '22', hco3: '8', na: '140', cl: '100', lac: '3' }).causes[0].lead), 'a lactate that explains only part of the gap is said to');
ok(A.RULES.length === 6 && A.CAUSETABLE.length === 5 && A.SRC.length >= 8 && A.EXAMPLES.length === 9, 'the reference tables behind the page');

// ------------------------------------------------------------------ the pages
const T = C.topics, tids = Object.keys(T);
ok(tids.length === 41 && C.count === 41, 'forty-one pages: a directory, the analyzer and thirty-nine calculators');
ok(C.groups.length === 8 && C.groups[0].ids[0] === 'calc_start' && C.groups[1].ids[0] === 'calc_acid' && C.groups.reduce((n, g) => n + g.ids.length, 0) === 41 && C.groups.every(g => g.ids.every(id => T[id])), 'eight groups that cover every page once');
for (const id of C.ORDER) { const t = T['calc_' + id]; ok(t && t.title === C.DEF[id].title && t.blocks.some(b => b.widget === 'calc:' + id) && t.blocks.some(b => b.find) && t.blocks.some(b => b.src) && t.blocks.filter(b => b.table).length === 2, id + ': its page has the tool, two tables, sources and search text'); }
ok(T.calc_start.blocks.some(b => b.widget === 'calcdir') && T.calc_acid.blocks.some(b => b.widget === 'acid') && T.calc_acid.blocks.filter(b => b.fold).length === 3, 'the directory and the analyzer pages');
const KNOWN = new Set(tids.concat(['vent_start']));
for (const id of tids) for (const b of T[id].blocks) if (b.go) ok(b.go.every(g => KNOWN.has(g[0])), id + ': links go to pages that exist');
const flat = JSON.stringify(T);
ok(!/—/.test(flat) && !/\bundefined\b|NaN/.test(flat), 'no em dashes, undefined or NaN anywhere in the pages');

/* ------------------------------------------------------------------ v8.27: acute or chronic? (A.timing) */
{ const t = (v) => A.timing(v), vid = (v) => t(v).verdict.id, row = (o, k) => o.rows.filter(r => r.k === k)[0];
  ok(JSON.stringify(t({}).need) === JSON.stringify(['pH', 'PCO₂']) && t({ ph: '7.2' }).need.length === 1, 'timing: a pH and a PCO2 are needed, nothing else');
  ok(/pH between 6.5 and 8/.test(t({ ph: '9', pco2: '40' }).error) && /Usual bicarbonate between 8 and 55 mEq\/L/.test(t({ ph: '7.3', pco2: '60', base: '70' }).error) && /a number is needed/.test(t({ ph: 'x', pco2: '60' }).error), 'timing: values out of range are refused by name');
  // the arithmetic, against the rules worked by hand
  { const o = t({ ph: '7.25', pco2: '78', hco3: '33' }), a = row(o, 'acute'), c = row(o, 'chronic'), n = row(o, 'now');
    ok(o.kind === 'racid' && near(a.hco3, 27.8) && near(c.hco3, 37.3) && near(a.ph, A.HH(27.8, 78)) && near(c.ph, A.HH(37.3, 78)) && near(n.ph, 7.25) && n.hco3 === 33, 'PCO2 78: bicarbonate 27.8 if acute and 37.3 if chronic, each with the pH Henderson-Hasselbalch gives');
    ok(o.verdict.id === 'between' && o.verdict.big === 'Acute on chronic' && o.pct === 55 && /55% of the way/.test(o.verdict.text), 'a bicarbonate of 33 is 55% of the way: acute on chronic');
    ok(o.usual && o.usual.from === 'rules' && near(o.usual.pco2, (33 - 10 - 7.8) / 0.25) && Math.round(o.usual.pco2) === 61 && near(24 + 0.35 * (o.usual.pco2 - 40) + 0.1 * (78 - o.usual.pco2), 33), 'the usual PCO2 the two rules imply is 61, and it reproduces the bicarbonate');
    ok(o.steady === null && c.ph2 === undefined && near(o.short.a, 7.40 - 0.008 * 38) && near(o.short.c, 7.40 - 0.003 * 38) && /if acute, a bicarbonate near 27\.8 and a pH near 7\.17; if chronic, a bicarbonate near 37\.3 and a pH near 7\.30/.test(o.expect), 'above a PCO2 of 70 the chronic value is the classic rule alone; the shortcut values ride along'); }
  { const o = t({ ph: '7.21', pco2: '70', hco3: '27' }), c = row(o, 'chronic'); ok(o.verdict.id === 'acute' && o.verdict.cls === 'v2' && o.pct === 0 && o.steady && near(o.steady.hco3, 39) && near(c.hco32, 39) && near(c.ph2, A.HH(39, 70)) && !o.steady.within && o.usual === null, 'PCO2 70, bicarbonate 27: acute; the chronic range runs from 34.5 to 39'); }
  { const o = t({ ph: '7.36', pco2: '62', hco3: '34' }); ok(o.verdict.id === 'chronic' && o.verdict.cls === 'v0' && o.steady.within && near(o.steady.hco3, 35) && near(o.steady.lo, 33) && near(o.steady.hi, 37) && /a bicarbonate of 31\.7 to 35 and a pH of 7\.33 to 7\.37/.test(o.expect), 'a stable retainer: chronic, inside the range stable outpatients show'); }
  { const o = t({ ph: '7.38', pco2: '60', hco3: '35' }), p = t({ ph: '7.40', pco2: '60', hco3: '38' }); ok(o.verdict.id === 'plus-malk' && /^Chronic, with a metabolic alkalosis$/.test(o.verdict.big) && /range runs up to 36/.test(o.verdict.text) && p.verdict.id === 'plus-malk' && !/One caution/.test(p.verdict.text), 'more bicarbonate than the classic rule allows: a metabolic alkalosis, with a caution while it is still inside the outpatient range'); }
  { const o = t({ ph: '7.10', pco2: '70', hco3: '21' }); ok(o.verdict.id === 'plus-macid' && o.verdict.big === 'Metabolic acidosis as well' && /hides the timing/.test(o.verdict.text) && o.rows.length === 3, 'less bicarbonate than even an acute rise leaves: a metabolic acidosis as well'); }
  ok(vid({ ph: '7.34', pco2: '48', hco3: '25' }) === 'either', 'close to 40 the two values cannot be told apart');
  // respiratory alkalosis
  { const a = t({ ph: '7.58', pco2: '22', hco3: '20' }), c = t({ ph: '7.47', pco2: '22', hco3: '15.5' }), b = t({ ph: '7.52', pco2: '22', hco3: '18.6' });
    ok(a.kind === 'ralk' && a.verdict.id === 'acute' && near(row(a, 'acute').hco3, 20.4) && near(row(a, 'chronic').hco3, 16.8) && a.steady === null, 'PCO2 22: bicarbonate 20.4 if acute, 16.8 if chronic');
    ok(c.verdict.id === 'chronic' && b.verdict.id === 'between' && b.verdict.big === 'Between acute and chronic' && b.usual === null, 'alkalosis: chronic, and between the two');
    ok(vid({ ph: '7.66', pco2: '22', hco3: '24' }) === 'plus-malk' && t({ ph: '7.40', pco2: '22', hco3: '13' }).verdict.big === 'Chronic, with a metabolic acidosis', 'alkalosis: a metabolic disorder on either side'); }
  // the pH on the far side of 7.40: the PCO2 answers a metabolic disorder
  { const a = t({ ph: '7.48', pco2: '48', hco3: '35' }), b = t({ ph: '7.44', pco2: '60', hco3: '40' }), c = t({ ph: '7.31', pco2: '29', hco3: '14' }), d = t({ ph: '7.20', pco2: '20', hco3: '14' });
    ok(a.kind === 'meta' && a.verdict.id === 'compensation' && near(a.meta.exp, 44.5) && a.rows.length === 1 && a.rows[0].k === 'meta' && a.rows[0].text === '45 (40 to 50)' && a.pct === null, 'alkaline pH with a high PCO2 inside 0.7 × bicarbonate + 20 ± 5: compensation, nothing to time');
    ok(b.verdict.id === 'plus-malk' && b.verdict.big === 'Two disorders' && b.meta.beyond && /cannot say whether/.test(b.verdict.text), 'a PCO2 above that: a respiratory acidosis as well, and the bicarbonate cannot time it');
    ok(c.verdict.id === 'compensation' && near(c.meta.exp, 29) && c.rows[0].text === '29 (27 to 31)' && d.verdict.id === 'plus-macid' && d.meta.beyond, 'acid pH with a low PCO2: Winters decides between compensation and a second disorder'); }
  { const o = t({ ph: '7.40', pco2: '40' }); ok(o.kind === 'none' && o.verdict.id === 'normal' && o.rows.length === 0 && o.fromGas && near(o.hco3, Math.round(A.bicarb(7.40, 40) * 10) / 10), 'a normal PCO2: nothing to time; a blank bicarbonate is worked out from the gas'); }
  // a venous gas
  { const p = t({ sample: 'pv', ph: '7.24', pco2: '83', hco3: '33' }), c = t({ sample: 'cv', ph: '7.24', pco2: '83', hco3: '33' }), a = t({ sample: 'art', ph: '7.24', pco2: '83', hco3: '33' });
    ok(p.venous && near(p.ph, 7.273) && near(p.pco2, 78.6) && near(c.ph, 7.267) && near(c.pco2, 79.2) && !a.venous && a.ph === 7.24 && a.pco2 === 83, 'a venous gas is read as arterial: pH + 0.033 and PCO2 − 4.4 peripheral, + 0.027 and − 3.8 central');
    ok(p.notes.length === 1 && /peripheral venous/.test(p.notes[0]) && /20 below to 26 above/.test(p.notes[0]) && /5 below to 12 above/.test(c.notes[0]) && /arterial sample/.test(c.notes[0]) && a.notes.length === 0, 'and says how far one venous PCO2 can sit from the arterial one');
    ok(row(p, 'now').label === 'This gas, as arterial' && row(a, 'now').label === 'This gas' && p.verdict.id === 'between' && t({ sample: 'bogus', ph: '7.24', pco2: '83' }).sample === 'art', 'the patient\'s row says it is an estimate; an unknown sample is arterial');
    const n1 = t({ sample: 'pv', ph: '7.35', pco2: '44' }), n2 = t({ sample: 'cv', ph: '7.33', pco2: '47' });
    ok(n1.verdict.id === 'normal' && /fair screen/.test(n1.verdict.text) && n2.verdict.id === 'normal' && /above 45/.test(n2.verdict.text) && !/fair screen/.test(n2.verdict.text), 'a normal venous PCO2 screens out hypercapnia; one just above 45 does not get that reassurance'); }
  ok(t({ ph: '7.20', pco2: '20', hco3: '14' }).notes.some(x => /imply a bicarbonate of 7\.6, not 14/.test(x)) && t({ ph: '7.25', pco2: '78', hco3: '33' }).notes.length === 0, 'a bicarbonate that does not fit the gas is pointed out');
  // a usual bicarbonate settles it
  { const o = t({ ph: '7.20', pco2: '90', hco3: '34', base: '32' }), b = row(o, 'base');
    ok(o.base && near(o.base.pco2, 40 + 8 / 0.35) && near(o.base.now, 32 + 0.1 * (90 - o.base.pco2)) && near(b.hco3, o.base.now) && near(b.ph, A.HH(o.base.now, 90)) && b.label === 'Acute change from the usual 32' && o.rows.map(r => r.k).join() === 'acute,chronic,base,now', 'usual bicarbonate 32: a usual PCO2 near 63, and an acute rise from there to 90 leaves 34.7');
    ok(o.verdict.id === 'between' && o.verdict.big === 'Acute on chronic' && /usual PCO₂ near 63/.test(o.verdict.text) && o.usual.from === 'base', 'which the gas matches: acute on chronic');
    ok(vid({ ph: '7.30', pco2: '60', hco3: '29', base: '24' }) === 'days' && vid({ ph: '7.21', pco2: '70', hco3: '27', base: '24' }) === 'acute' && t({ ph: '7.33', pco2: '64', hco3: '32.5', base: '32' }).verdict.big === 'Chronic, at the usual level' && vid({ ph: '7.15', pco2: '90', hco3: '30', base: '32' }) === 'plus-macid', 'a normal baseline with a risen bicarbonate is days old; at baseline is chronic; below the acute-on-chronic value is a metabolic acidosis');
    const k = t({ ph: '7.58', pco2: '18', hco3: '16.5', base: '18' }); ok(k.kind === 'ralk' && near(k.base.pco2, 25) && near(k.base.now, 18 - 0.2 * 7) && k.verdict.big === 'Acute on chronic' && vid({ ph: '7.62', pco2: '18', hco3: '20', base: '18' }) === 'plus-malk', 'alkalosis with a usual bicarbonate of 18: a usual PCO2 of 25, and an acute fall on it'); }
  // it never disagrees with the analyzer
  { let n = 0, bad = 0; for (let pc = 15; pc <= 100; pc += 5) { if (pc >= 35 && pc <= 45) continue; for (let hc = 8; hc <= 50; hc += 1) { const ph = (Math.round(A.HH(hc, pc) * 100) / 100).toFixed(2); if (+ph < 6.5 || +ph > 8) continue;
        const m = A.analyze({ ph: ph, pco2: String(pc), hco3: String(hc) }), o = A.timing({ ph: ph, pco2: String(pc), hco3: String(hc) }); if (!(m.primary === 'racid' || m.primary === 'ralk') || !(o.kind === 'racid' || o.kind === 'ralk')) continue; n++;
        const want = m.comp.add ? 'plus-' + m.comp.add : m.comp.time; if (o.verdict.id !== want || o.kind !== m.primary) bad++; } }
    ok(n > 120 && bad === 0, 'timing and the analyzer give the same reading for every respiratory gas on a grid (' + n + ' gases, ' + bad + ' apart)'); }
  { const st = (v) => A.analyze(v).steps.filter(x => x.k === 'comp')[0].text; ok(/One caution: stable outpatients compensate further than the classic rule, up to about 41 at this PaCO₂/.test(st({ ph: '7.36', pco2: '70', hco3: '38.5' })) && A.analyze({ ph: '7.36', pco2: '70', hco3: '38.5' }).disorders.map(d => d.id).join() === 'racid,malk' && /metabolic alkalosis is present too\.$/.test(st({ ph: '7.36', pco2: '80', hco3: '43' })), 'the analyzer carries the same caution, only inside the range the outpatient study measured'); }
  ok(A.TEX.map(x => x.id + ':' + vid(x.v)).join() === 'copd:between,opioid:acute,stable:chronic,vbg:between,known:between,panic:acute,liver:chronic', 'each example reads as labeled');
  ok(A.SAMPLES.map(x => x[0]).join() === 'art,cv,pv' && A.TFIELDS.map(f => f[0]).join() === 'ph,pco2,hco3,base' && A.TSRC.length === 10 && A.TSRC.every(x => /(19|20)\d\d;/.test(x)) && A.TSRC.some(x => /González/.test(x)) && A.TSRC.some(x => /Bloom/.test(x)) && A.TSRC.some(x => /Treger/.test(x)), 'three samples, four fields, ten sources');
  const acidPage = C.topics.calc_acid.blocks, hi = acidPage.findIndex(b => b.h === 'Acute or chronic?'), wi = acidPage.findIndex(b => b.widget === 'acidtime');
  ok(hi > acidPage.findIndex(b => b.widget === 'acid') && wi === hi + 2 && acidPage[wi + 1].fold && acidPage[wi + 1].blocks.some(b => b.src === A.TSRC) && acidPage.findIndex(b => b.h === 'The rules it applies') > wi, 'the page: the subsection sits under the analyzer, with its tool, its explanation and its sources'); }

console.log('calc ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
