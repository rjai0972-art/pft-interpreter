// ECMO at the bedside: the check (numbers in, findings out), the labs, the console and the equations, in node
require('../src/physio.js'); const E = require('../src/ecmo.js'); require('../src/ecmo2.js'); require('../src/ecmo3.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const near = (a, b, t) => Math.abs(a - b) <= t;
const B = (o) => E.bedside(Object.assign({ mode: 'vv' }, o));
const ids = (r) => r.findings.map(f => f.id);
const F = (r, id) => r.findings.filter(f => f.id === id)[0] || null;
const D = (r, id) => (r.derived.filter(d => d.id === id)[0] || {}).v;

// ---- content
ok(Object.keys(E.topics).length === 15 && E.groups.length === 5 && E.groups.reduce((n, g) => n + g.ids.length, 0) === 15, 'fifteen topics in five groups (v8.30 adds cannulating, step by step)');
ok(E.groups[0].title === 'Introduction' && E.groups[1].title === 'Physiology' && E.groups[2].title === 'At the bedside' && E.groups[2].ids.join() === 'ecmo_check,ecmo_console,ecmo_labs', 'v8.30: Introduction, then Physiology, then the bedside group: check, console, labs');
ok(E.topics.ecmo_check.blocks.some(b => b.widget === 'ecmocheck') && E.topics.ecmo_labs.blocks.some(b => b.widget === 'ecmolabs') && E.topics.ecmo_console.blocks.some(b => b.widget === 'ecmoconsole'), 'each new page carries its widget');
ok(['ecmo_check', 'ecmo_labs', 'ecmo_console'].every(id => E.topics[id].blocks.some(b => b.src && b.src.length >= 4) && E.topics[id].blocks.some(b => b.note) && E.topics[id].blocks.some(b => b.go)), 'each has sources, a caveat and onward links');
ok(['ecmo_check', 'ecmo_labs', 'ecmo_console'].every(id => E.topics[id].blocks.filter(b => b.go).every(b => b.go.every(l => E.topics[l[0]]))), 'the onward links exist');
ok(E.topics.ecmo_circuit.blocks.some(b => b.go && b.go.some(l => l[0] === 'ecmo_console')) && E.topics.ecmo_daily.blocks.some(b => b.go && b.go.some(l => l[0] === 'ecmo_labs')), 'the circuit page leads to the console, the daily page to the labs');
const eqb = E.topics.ecmo_vv.blocks.filter(b => b.eqs)[0];
ok(eqb && eqb.eqs.length === 10 && eqb.eqs.every(id => E.EQS.some(e => e.id === id)) && !E.topics.ecmo_vv.blocks.some(b => b.h === 'The equations' && b.ul), 'the VV page: ten equations as cards, the old list gone');
ok(E.EQS.every(e => e.name && e.f && e.unit && e.read && e.where.length >= 1) && E.EQS.filter(e => e.f.indexOf('}/{') >= 0).length >= 5, 'every equation has a name, a unit, a legend and a reading; five or more are fractions');
ok(E.EQS.every(e => { let d = 0; for (const c of e.f) { if (c === '{') d++; if (c === '}') d--; if (d < 0) return false; } return d === 0 && (e.f.split('"').length % 2 === 1); }), 'the formula text is well formed: braces and quotes balance');
const NEW = JSON.stringify([E.topics.ecmo_check, E.topics.ecmo_labs, E.topics.ecmo_console, E.LABS, E.CVALS, E.CONSOLES, E.CSCEN, E.EQS, E.CHECK_FIELDS, E.LAB_PATTERNS]);
ok(NEW.indexOf('—') < 0 && !/\bcolor\b|\bcenter\b|hemoglobin is|hemolysis\b(?! index)/.test(NEW.replace(/"src":\[[^\]]*\]/g, '')), 'the new text: no em dashes, British spelling outside the references');
ok(JSON.stringify([E.topics.ecmo_circuit, E.topics.ecmo_vv]).indexOf('—') < 0, 'the circuit and VV pages are free of em dashes too');

// ---- the check: its fields
ok(new Set(E.CHECK_FIELDS.map(f => f.id)).size === E.CHECK_FIELDS.length && E.CHECK_FIELDS.every(f => f.lo < f.hi && f.l && E.CHECK_GROUPS.some(g => g[0] === f.g)), 'fields: unique ids, a range and a group each');
ok(E.CHECK_GROUPS.length === 5 && E.CHECK_GROUPS[4][0] === 'wean' && E.CHECK_GROUPS.every(g => E.CHECK_FIELDS.filter(f => f.g === g[0]).length >= 6) && E.CHECK_TICKS.length === 3, 'five groups of six or more fields (v8.30 adds the weaning group), three ticks');
(function () {
  const r = B({});
  ok(r.n === 0 && r.findings.length === 0 && r.derived.length === 0 && r.fine.length === 0 && r.bad.length === 0, 'nothing entered: nothing said');
  const t = E.bedside();
  ok(t.mode === 'vv' && t.n === 0, 'no argument at all is an empty VV check');
})();
// ---- the two worked examples
(function () {
  const r = E.bedside(Object.assign({ pvenAbs: true }, E.CHECK_EX.vv));
  ok(r.mode === 'vv' && r.bad.length === 0 && r.n >= 28, 'the VV example reads cleanly: ' + r.n + ' entries');
  ok(r.findings[0].id === 'drain' && r.findings[0].sev === 2 && /−118/.test(r.findings[0].why) && /chatter/.test(r.findings[0].why), 'VV example: the drainage pressure leads');
  ok(F(r, 'hypox') && /recirculation/.test(F(r, 'hypox').why) && /54%/.test(F(r, 'hypox').why) && F(r, 'hypox').sev === 1, 'VV example: hypoxaemia ranked by recirculation and a circuit taking 54% of the output');
  ok(F(r, 'lact') && F(r, 'lact').sev === 2 && /rising/.test(F(r, 'lact').t), 'VV example: a rising lactate is acted on');
  ok(F(r, 'co2hi') && /5\.4 L\/min/.test(F(r, 'co2hi').why) && D(r, 'sweep') === '5.4', 'VV example: respiratory acidosis with a sweep of 5.4 to aim for');
  ok(F(r, 'pfhb') && F(r, 'pfhb').sev === 1 && /drainage pressure −118/.test(F(r, 'pfhb').why), 'VV example: haemolysis tied to the pressure that causes it');
  ok(F(r, 'axa') && F(r, 'axa').sev === 0 && /reading low/.test(F(r, 'axa').t), 'VV example: the low anti-Xa is flagged as possibly spurious');
  ok(D(r, 'dp') === '28' && D(r, 'res') === '6.1' && D(r, 'perkg') === '56' && D(r, 'ratio') === '54%' && D(r, 'cao2') === '9.4' && D(r, 'do2') === '797', 'VV example: ΔP 28, 6.1 per L/min, 56 mL/kg/min, 54%, CaO2 9.4, DO2 797');
  ok(D(r, 'dv') === 'not readable' && near(parseFloat(D(r, 'xfer')), 159, 6), 'VV example: DO2:VO2 withheld under recirculation; transfer about 159 mL/min');
  ok(!F(r, 'membrane') && !F(r, 'dp') && r.fine.indexOf('ΔP') >= 0 && r.fine.indexOf('post-membrane PO2') >= 0, 'VV example: the membrane is not blamed');
  const v = E.bedside(Object.assign({ pvenAbs: true }, E.CHECK_EX.va));
  ok(v.mode === 'va' && v.bad.length === 0 && v.findings[0].id === 'membrane' && /ΔP 104/.test(v.findings[0].why) && /D-dimer/.test(v.findings[0].why), 'VA example: several membrane signs reported first as one');
  ok(F(v, 'diff') && F(v, 'diff').sev === 2 && F(v, 'dp').sev === 2 && F(v, 'postfd') && F(v, 'dd') && F(v, 'co2x'), 'VA example: differential hypoxaemia, ΔP over 100, a gas that cannot be judged, D-dimer, CO2');
  ok(v.given.indexOf('co') < 0 && v.given.indexOf('pp') >= 0 && r.given.indexOf('pp') < 0 && r.given.indexOf('co') >= 0, 'cardiac output is a VV field and pulse pressure a VA one');
  ok(v.findings.every((f, i) => i === 0 || v.findings[i - 1].sev >= f.sev) && r.findings.every((f, i) => i === 0 || r.findings[i - 1].sev >= f.sev), 'findings are ordered by urgency');
})();
// ---- the pressures
(function () {
  ok(B({ pven: '-47' }).fine.indexOf('drainage pressure') >= 0 && ids(B({ pven: '-47' })).length === 0, 'P ven −47: in range');
  ok(B({ pven: '47', pvenAbs: true }).fine.indexOf('drainage pressure') >= 0 && B({ pven: '−47', pvenAbs: true }).fine.length === 1, 'the form’s drainage field takes 47 as −47 (a phone keypad has no minus)');
  ok(F(B({ pven: '-85' }), 'drain').sev === 1 && F(B({ pven: '-120' }), 'drain').sev === 2 && /past −100/.test(F(B({ pven: '-120' }), 'drain').t), 'P ven −85 is close; −120 is past the limit');
  ok(F(B({ chatter: true }), 'drain').sev === 2 && /Chatter/.test(F(B({ chatter: true }), 'drain').t), 'chatter alone is a drainage finding');
  ok(F(B({ pven: '12' }), 'pvenpos') && !F(B({ pven: '12' }), 'drain'), 'a positive drainage pressure is a transducer question');
  let r = B({ pint: '320', part: '310' });
  ok(F(r, 'return').sev === 2 && !F(r, 'dp') && !F(r, 'pre') && D(r, 'dp') === '10', 'both post-pump pressures high, ΔP 10: the return limb');
  ok(/pneumothorax/.test(F(r, 'return').check.join(' ')) && /MAP 96/.test(F(E.bedside({ mode: 'va', pint: '320', part: '310', map: '96' }), 'return').check.join(' ')), 'the return finding names the chest on VV and the blood pressure on VA');
  ok(F(B({ part: '270' }), 'return').sev === 1, 'P art 270: a warning');
  r = B({ pint: '280' });
  ok(F(r, 'pre').sev === 1 && /Enter the post-membrane pressure/.test(F(r, 'pre').why), 'a high pre-membrane pressure alone asks for the other one');
  ok(F(B({ pint: '310', part: '280' }), 'pre') === null && F(B({ pint: '310', part: '240' }), 'dp').sev === 1, 'ΔP 70 from 310 and 240: the membrane, not a second pre-membrane finding');
  r = B({ pint: '320', part: '200', flow: '4' });
  ok(F(r, 'dp').sev === 2 && /120 mm Hg at 4 L\/min \(30 mm Hg per L\/min\)/.test(F(r, 'dp').why) && D(r, 'res') === '30', 'ΔP 120 at 4 L/min: obstructed, 30 mm Hg per L/min');
  ok(F(B({ dp: '70' }), 'dp').sev === 1 && B({ dp: '30' }).fine.indexOf('ΔP') >= 0 && !D(B({ dp: '30' }), 'dp'), 'a ΔP typed from the console is read as is and not shown again as derived');
  ok(F(B({ pint: '150', part: '160' }), 'dpneg') && !F(B({ pint: '150', part: '160' }), 'dp'), 'a negative ΔP is a transducer problem');
  ok(B({ flow: '0', rpm: '0' }).findings[0].id === 'noflow' && /Clamp the return line/.test(F(B({ flow: '0' }), 'noflow').act[0]), 'no flow: clamp first');
  ok(F(B({ flow: '1.5' }), 'lowflow') && !F(B({ flow: '2.5' }), 'lowflow'), 'a flow under 2 L/min is noted');
  ok(/drainage side/.test(F(B({ flowdrop: true, pven: '-110' }), 'flowdrop').why) && /in the membrane/.test(F(B({ flowdrop: true, pint: '300', part: '200' }), 'flowdrop').why) && /return limb/.test(F(B({ flowdrop: true, pint: '320', part: '305' }), 'flowdrop').why), 'a fall in flow is localised by the pressures');
  ok(/three pressures/.test(F(B({ flowdrop: true }), 'flowdrop').why) && /flow probe/.test(F(B({ flowdrop: true, pven: '-50', pint: '200', part: '180' }), 'flowdrop').check.join(' ')), 'with no pressures it asks for them; with normal ones it looks at the probe and the pump');
})();
// ---- the membrane
(function () {
  ok(F(B({ popost: '150', fdo2: '100' }), 'post').sev === 2 && F(B({ popost: '150' }), 'post').sev === 2 && /taken as on FdO2 1.0/.test(F(B({ popost: '150' }), 'post').why), 'post-membrane PO2 150: failing (FdO2 assumed 1.0 when not given)');
  ok(F(B({ popost: '150', fdo2: '60' }), 'postfd') && !F(B({ popost: '150', fdo2: '60' }), 'post'), 'at an FdO2 of 60% the same PO2 cannot be judged');
  ok(F(B({ popost: '150', fdo2: '1.0' }), 'post') && F(B({ popost: '150', fdo2: '0.6' }), 'postfd'), 'an FdO2 typed as a fraction is understood');
  ok(F(B({ popost: '250' }), 'post').sev === 1 && B({ popost: '420' }).fine.indexOf('post-membrane PO2') >= 0, '250 is lower than healthy; 420 is fine');
  ok(F(B({ pcpre: '50', pcpost: '45', sweep: '4' }), 'co2x').sev === 1 && F(B({ pcpre: '50', pcpost: '45', sweep: '0.5' }), 'co2x').sev === 0 && B({ pcpre: '50', pcpost: '34' }).fine.indexOf('CO2 transfer') >= 0, 'a CO2 difference under 10: poor transfer, unless the sweep is nearly off');
  const r = B({ flow: '4', hb: '10', spre: '70', popost: '400' });
  ok(near(parseFloat(D(r, 'xfer')), 204, 6), 'oxygen transfer at 4 L/min, Hb 10, 70% to PO2 400: about 160 mL/min on haemoglobin and 44 dissolved (' + D(r, 'xfer') + ')');
  const m = B({ dp: '70', dd: '10', dd0: '5' });
  ok(m.findings[0].id === 'membrane' && m.findings[0].sev === 2 && F(m, 'dp') && F(m, 'dd'), 'ΔP 70 with a doubling D-dimer: the membrane finding leads');
  ok(!F(B({ dp: '70' }), 'membrane') && !F(B({ dd: '10', dd0: '5' }), 'membrane'), 'one sign alone is not the cluster');
  const x = B({ flow: '4.5', hb: '9', spre: '68', popost: '50', fdo2: '100' });
  ok(F(x, 'membrane') && /oxygen transfer/.test(F(x, 'membrane').why), 'a failing gas with a low transfer at full flow: the cluster again');
})();
// ---- oxygenation and the circulation
(function () {
  ok(F(B({ sao2: '78' }), 'hypox').sev === 2 && F(B({ sao2: '83' }), 'hypox').sev === 1 && !F(B({ sao2: '86' }), 'hypox') && B({ sao2: '86' }).fine.indexOf('arterial saturation') >= 0, 'VV: under 80 act, under 85 look, 86 accepted');
  ok(F(B({ sao2: '0.78' }), 'hypox') && /78%/.test(F(B({ sao2: '0.78' }), 'hypox').why), 'a saturation typed as a fraction is understood');
  ok(/Add the drainage saturation/.test(F(B({ sao2: '78' }), 'hypox').why) && /demand outruns delivery/.test(F(B({ sao2: '78', spre: '52' }), 'hypox').why) && /little haemoglobin/.test(F(B({ sao2: '78', hb: '6.8' }), 'hypox').why), 'the hypoxaemia finding ranks what it is given');
  ok(F(B({ sao2: '92', spre: '82' }), 'recirc').sev === 1 && F(B({ sao2: '92', spre: '76' }), 'recirc').sev === 0 && !F(E.bedside({ mode: 'va', sao2: '97', spre: '82' }), 'recirc'), 'a bright drainage line with a good saturation is noted on VV only');
  ok(F(B({ spre: '55' }), 'svo2').sev === 1 && F(B({ spre: '45' }), 'svo2').sev === 2 && !F(B({ spre: '62' }), 'svo2') && F(E.bedside({ mode: 'va', spre: '62' }), 'svo2'), 'venous saturation: under 60 on VV, under 65 on VA');
  ok(D(B({ sao2: '95', spre: '65' }), 'dv') === '3.2 : 1' && F(B({ sao2: '95', spre: '50' }), 'svo2').sev === 1 && F(B({ sao2: '88', spre: '52' }), 'svo2').sev === 1 && F(B({ sao2: '95', spre: '48' }), 'svo2').sev === 2, 'DO2:VO2 from the two saturations: 95 and 65 give 3.2; a ratio under 2 is acted on');
  const va = (o) => E.bedside(Object.assign({ mode: 'va' }, o));
  ok(F(va({ sao2: '85' }), 'diff').sev === 2 && !F(va({ sao2: '94' }), 'diff') && !F(va({ sao2: '80' }), 'hypox'), 'VA: a right-arm saturation under 90 is differential hypoxaemia, never the VV finding');
  ok(F(va({ pao2: '350' }), 'hyperox') && !F(B({ pao2: '350' }), 'hyperox'), 'VA: a PaO2 over 300 is flagged');
  ok(F(va({ pp: '6' }), 'pp').sev === 2 && va({ pp: '25' }).fine.indexOf('pulse pressure') >= 0 && !F(B({ pp: '6' }), 'pp'), 'VA: a pulse pressure under 10 is a silent ventricle');
  ok(F(va({ map: '95' }), 'maphi') && !F(B({ map: '95' }), 'maphi') && F(B({ map: '60' }), 'map').sev === 1 && F(va({ map: '50' }), 'map').sev === 2, 'MAP: low in either mode, high only on VA');
  ok(/VV adds no circulatory support/.test(F(B({ map: '60' }), 'map').act[0]), 'on VV a low MAP is treated as shock in any patient');
  ok(F(B({ paco2: '60', ph: '7.25', sweep: '3' }), 'co2hi').sev === 1 && D(B({ paco2: '60', ph: '7.25', sweep: '3' }), 'sweep') === '4.5' && F(B({ paco2: '70', ph: '7.15' }), 'co2hi').sev === 2, 'PaCO2 60 on a sweep of 3: aim for 4.5');
  ok(F(B({ paco2: '30', ph: '7.50', sweep: '6' }), 'co2lo') && D(B({ paco2: '30', sweep: '6' }), 'sweep') === '4.5' && B({ paco2: '40' }).fine.indexOf('PaCO2') >= 0, 'PaCO2 30: lower the sweep; 40 is fine');
  ok(!F(B({ paco2: '60', ph: '7.40' }), 'co2hi') && F(B({ ph: '7.20', paco2: '38' }), 'metab') && !F(B({ ph: '7.20', paco2: '65' }), 'metab'), 'a compensated high PaCO2 is left alone; an acidaemia with a normal PaCO2 is metabolic');
  ok(F(B({ lact: '5' }), 'lact').sev === 2 && F(B({ lact: '3', lact0: '4' }), 'lact').sev === 1 && /falling/.test(F(B({ lact: '3', lact0: '4' }), 'lact').t) && B({ lact: '1.5' }).fine.indexOf('lactate') >= 0, 'lactate: over 4 or rising is acted on');
  ok(/cannulated leg/.test(F(va({ lact: '5' }), 'lact').check.join(' ')) && /VV supports gas exchange only/.test(F(B({ lact: '5' }), 'lact').check.join(' ')), 'the lactate finding is mode-specific');
  ok(F(B({ hb: '6.5' }), 'hb') && B({ hb: '8' }).fine.indexOf('haemoglobin') >= 0, 'haemoglobin under 7');
  ok(D(B({ hb: '10', sao2: '90' }), 'cao2') === '12.1' && D(B({ hb: '10', sao2: '90', pao2: '60' }), 'cao2') === '12.2' && D(B({ hb: '10', sao2: '90', co: '5' }), 'do2') === '603', 'CaO2 12.1 at Hb 10 and 90%; DO2 603 at 5 L/min');
  ok(D(B({ flow: '4', wt: '80' }), 'perkg') === '50' && D(B({ flow: '3', co: '6' }), 'ratio') === '50%', 'flow per kg and flow over cardiac output');
})();
// ---- the labs in the check
(function () {
  ok(F(B({ pfhb: '120' }), 'pfhb').sev === 2 && /Severe/.test(F(B({ pfhb: '120' }), 'pfhb').t) && F(B({ pfhb: '30' }), 'pfhb').sev === 0 && B({ pfhb: '6' }).fine.indexOf('plasma free Hb') >= 0, 'plasma free Hb: 120 severe, 30 a note, 6 normal');
  ok(/clot in the pump head/.test(F(B({ pfhb: '60', pven: '-50', pint: '200', part: '180' }), 'pfhb').why) && /pre-membrane pressure 290/.test(F(B({ pfhb: '60', pint: '290', part: '240' }), 'pfhb').why), 'haemolysis with normal pressures points at the pump head; with a high one, at the pressure');
  ok(F(B({ ldh: '2500' }), 'ldh') && !F(B({ ldh: '1500' }), 'ldh'), 'LDH over 2,000');
  ok(F(B({ dd: '10', dd0: '5' }), 'dd') && !F(B({ dd: '5.5', dd0: '5' }), 'dd') && !F(B({ dd: '10' }), 'dd'), 'D-dimer needs a previous value and a real rise');
  ok(F(B({ fib: '90' }), 'fib').sev === 1 && F(B({ fib: '140', bleed: true }), 'fib').sev === 2 && !F(B({ fib: '140' }), 'fib'), 'fibrinogen: under 100, or under 150 when bleeding');
  ok(F(B({ plt: '40' }), 'plt').sev === 1 && F(B({ plt: '40', bleed: true }), 'plt').sev === 2 && F(B({ plt: '15' }), 'plt').sev === 2 && !F(B({ plt: '60' }), 'plt'), 'platelets under 50');
  ok(F(B({ axa: '0.9' }), 'axa').sev === 1 && F(B({ axa: '0.2' }), 'axa').sev === 1 && F(B({ axa: '0.2', pfhb: '80' }), 'axa').sev === 0 && B({ axa: '0.5' }).fine.indexOf('anti-Xa') >= 0, 'anti-Xa outside 0.3–0.7; low with haemolysis may be spurious');
  ok(F(B({ aptt: '90' }), 'aptt') && /besides heparin/.test(F(B({ aptt: '90', axa: '0.5' }), 'aptt').why) && !F(B({ aptt: '60' }), 'aptt'), 'aPTT over 75, and what it means when the anti-Xa is in range');
})();
// ---- entries that cannot be read
(function () {
  ok(B({ flow: 'abc' }).bad.join() === 'Blood flow' && B({ flow: '25' }).bad.length === 1 && B({ flow: '4,2' }).given.join() === 'flow', 'letters and impossible values are set aside and named; a decimal comma is read');
  ok(B({ flow: ' ' }).n === 0 && B({ flow: 4.2 }).given.length === 1, 'blank is nothing; a number is a number');
  const t = E.bedsideText(Object.assign({ pvenAbs: true }, E.CHECK_EX.vv));
  ok(/^ECMO bedside check \(VV\)/.test(t) && /ACT ON: Drainage pressure/.test(t) && /Do: Turn the speed down/.test(t) && /In range: /.test(t) && /teaching aid/.test(t), 'the reading as text: header, findings, actions, what is in range, the caveat');
  ok(/Nothing outside the usual ranges/.test(E.bedsideText({ mode: 'vv', pven: '-40' })), 'an unremarkable set says so');
})();
// ---- the labs page
(function () {
  ok(E.LABS.length >= 19 && new Set(E.LABS.map(l => l.id)).size === E.LABS.length && E.LABS.every(l => E.LAB_GROUPS.some(g => g[0] === l.g)), E.LABS.length + ' labs, unique, each in a group');
  ok(E.LABS.every(l => l.name && l.often && l.range && l.why && l.then && l.conf.length >= 2 && ((l.up && l.up.length) || (l.down && l.down.length))), 'each lab: schedule, range, why, two or more confounders, what to consider on a change, what then');
  ok(E.LAB_GROUPS.every(g => E.LABS.some(l => l.g === g[0])), 'no empty group');
  const L = (id) => E.LABS.filter(l => l.id === id)[0];
  ok(/50–100/.test(L('pfhb').range) && /pump head/.test(L('pfhb').up.join(' ')) && /difficult or slow blood draw/.test(L('pfhb').conf.join(' ')), 'plasma free Hb: thresholds, the pump head, the haemolysed sample');
  ok(/trend/i.test(L('dd').range) && /membrane/.test(L('dd').up[0]) && /FEU/.test(L('dd').conf.join(' ')), 'D-dimer: the trend, the membrane, the units');
  ok(/LOW/.test(L('axa').conf[0]) && /0\.3–0\.7/.test(L('axa').range) && /epinephrine/i.test(L('lact').conf[0]) && /recirculation/i.test(L('svo2').conf[0]), 'anti-Xa, lactate and venous saturation carry their main confounder first');
  ok(E.LAB_PATTERNS.head.length === 3 && E.LAB_PATTERNS.rows.length === 8 && E.LAB_PATTERNS.rows.every(r => r.length === 3), 'eight patterns read across three columns');
})();
// ---- the console
(function () {
  ok(E.CTILES.length === 10 && E.CTILES.concat(['sweep', 'fdo2']).every(k => { const c = E.CVALS[k]; return c && c.l && c.what && c.usual && c.up && c.down && c.first; }), 'ten tiles and two gas settings, each explained five ways');
  ok(E.CONSOLES.length === 8 && E.CONSOLES[0].id === 'generic' && E.CONSOLES.every(c => c.name && c.line && E.CTILES.every(k => c.has[k] && ['own', 'opt', 'ext', 'unk'].indexOf(c.has[k][0]) >= 0 && (c.has[k][0] === 'ext' || c.has[k][0] === 'unk' || c.has[k][1]))), 'eight consoles; every tile has a state on each, and a label where the console shows it');
  const C = E.consoleOf;
  ok(E.CTILES.every(k => C('cardiohelp').has[k][0] === 'own') && C('cardiohelp').has.pven[1] === 'pVen' && C('cardiohelp').has.pint[1] === 'pInt' && C('cardiohelp').has.part[1] === 'pArt', 'Cardiohelp: every tile its own, labelled pVen, pInt, pArt');
  ok(C('novalung').has.pven[1] === 'p1' && C('novalung').has.pint[1] === 'p2' && C('novalung').has.part[1] === 'p3', 'Novalung numbers the pressures along the blood path');
  ok(['pven', 'pint', 'part', 'dp', 'svo2'].every(k => C('rotaflow').has[k][0] === 'ext') && C('rotaflow').has.flow[0] === 'own', 'Rotaflow: speed and flow; the rest from other monitors');
  ok(['pven', 'pint', 'part'].every(k => C('centrimag').has[k][0] === 'opt' && C('bioconsole').has[k][0] === 'opt'), 'CentriMag and Bio-Console: pressure channels are optional and user-placed');
  ok(['pven', 'pint', 'part'].every(k => C('lifesparc').has[k][0] === 'unk') && /No pressure display was found/.test(C('lifesparc').line), 'LifeSparc: what could not be confirmed is marked so');
  ok(C('nope').id === 'generic', 'an unknown console falls back to the generic names');
  ok(E.CSCEN.length === 6 && E.CSCEN.every(s => E.CTILES.concat(['sweep', 'fdo2']).every(k => typeof s.v[k] === 'number') && s.hot.every(k => E.CVALS[k]) && s.say && Math.abs(s.v.pint - s.v.part - s.v.dp) <= 1), 'six scenarios with every value, and ΔP equal to the difference of its two pressures');
  const S = (id) => E.CSCEN.filter(s => s.id === id)[0];
  ok(S('drain').v.pven < -100 && S('membrane').v.dp > 60 && S('return').v.part > 300 && S('recirc').v.svo2 > 80 && S('stop').v.flow === 0 && !S('stable').alarm && S('drain').alarm, 'each scenario shows its mechanism in the numbers');
  /* the console's scenarios and the bedside check tell the same story */
  const chk = (s) => E.bedside({ mode: 'vv', flow: String(s.v.flow), rpm: String(s.v.rpm), pven: String(s.v.pven), pint: String(s.v.pint), part: String(s.v.part), spre: String(s.v.svo2), hb: String(s.v.hb), sweep: String(s.v.sweep), fdo2: String(s.v.fdo2) });
  ok(chk(S('stable')).findings.filter(f => f.sev > 0).length === 0, 'the quiet run passes the check');
  ok(F(chk(S('drain')), 'drain').sev === 2 && F(chk(S('membrane')), 'dp') && !F(chk(S('membrane')), 'return') && F(chk(S('return')), 'return').sev === 2 && !F(chk(S('return')), 'dp') && F(chk(S('recirc')), 'recirc') && chk(S('stop')).findings[0].id === 'noflow', 'each trouble on the console is the finding the check gives for the same numbers');
})();
console.log('ecmo2 ' + pass + ' passed, ' + fail + ' failed');
