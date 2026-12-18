// ECMO, part three (v8.30): the trials, the three gases and the weaning read, the cannula arithmetic, the consoles, the lab's cases
require('../src/physio.js'); const E = require('../src/ecmo.js'); require('../src/ecmo2.js'); require('../src/ecmo3.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const near = (a, b, t) => Math.abs(a - b) <= t;
const B = (o) => E.bedside3(Object.assign({ mode: 'vv' }, o)), W = (o) => B(o).wean, WA = (o) => E.bedside3(Object.assign({ mode: 'va' }, o)).wean;
const fid = (r, id) => r.findings.filter(f => f.id === id)[0];

// ---- the trials
{
  const T = E.TRIALS;
  ok(T.length === 9 && T.map(t => t.id).join() === 'cesar,eolia,pronecmo,rest,eclsshock,arrest,inception,levoecmo,rate', 'nine trials, in the order of the page');
  ok(T.every(t => /^https:\/\/(doi\.org|pubmed\.ncbi\.nlm\.nih\.gov|pmc\.ncbi\.nlm\.nih\.gov|jamanetwork\.com|clinicaltrials\.gov)\//.test(t.url)), 'each links to the paper or its record');
  ok(T.every(t => t.name && t.year >= 2009 && t.n > 0 && t.cite && t.tested && t.found && t.pop && t.arms.length >= 2 && t.incl.length >= 1 && t.excl.length >= 1 && t.primary && t.caveat && t.line), 'each has who, arms, entry, exclusion, result, caveat and a bottom line');
  ok(/63%/.test(E.trial('cesar').found) && /0\.69/.test(E.trial('cesar').primary) && /75%/.test(E.trial('cesar').arms[0]), 'CESAR: 63 against 47%, relative risk 0.69, three quarters received ECMO');
  ok(/below 50 mm Hg for more than 3 hours/.test(E.trial('eolia').incl[0]) && /below 80 mm Hg for more than 6 hours/.test(E.trial('eolia').incl[1]) && /7\.25/.test(E.trial('eolia').incl[2]) && /28%/.test(E.trial('eolia').arms[1]) && /0\.76/.test(E.trial('eolia').primary), 'EOLIA: the three entry criteria, the crossover, the result');
  ok(/47\.8%/.test(E.trial('eclsshock').primary) && /23\.4% against 9\.6%/.test(E.trial('eclsshock').caveat) && /lactate above 3/i.test(E.trial('eclsshock').incl.join(' ')), 'ECLS-SHOCK: mortality, bleeding, the lactate criterion');
  ok(E.trial('levoecmo').year === 2026 && /Combes/.test(E.trial('levoecmo').cite) && /68\.3%/.test(E.trial('levoecmo').found) && E.trial('rate').n === 330 && /81%/.test(E.trial('rate').primary), 'LEVOECMO and RATE carry their published figures');
  const b = E.topics.ecmo_intro.blocks;
  ok(b.some(x => x.widget === 'ecmotrials') && !b.some(x => x.table && /Trial/.test(x.table.head[0])), 'the page shows the trials as a list with cards, not as a table');
  ok(E.topics.ecmo_wean.blocks.filter(x => x.src)[0].src.some(x => /Combes A.*LEVOECMO.*2026/.test(x)) && !E.topics.ecmo_wean.blocks.filter(x => x.src)[0].src.some(x => /Grant AA/.test(x)), 'the liberation page names the right author for LEVOECMO');
  ok(E.trial('nope') === null, 'an unknown trial is null');
}

// ---- the three gases, the base excess, the oxygen uptake
{
  ok(E.GAS_COLS.length === 3 && E.GAS_ROWS.length === 6 && E.GAS_ROWS.map(r => r[0]).join() === 'ph,pco2,po2,so2,hco3,be', 'a grid of three samples by six values');
  const ids = []; E.GAS_COLS.forEach(c => E.GAS_ROWS.forEach(r => { const id = (E.GAS_ID[c[0]] || {})[r[0]]; if (id) ids.push(id); }));
  ok(ids.length === 16 && ids.every(id => E.CHECK_FIELDS.some(f => f.id === id)) && new Set(ids).size === 16, 'sixteen cells, each a field of the check');
  ok(near(E.sbe(7.40, 24.4), 0, 0.01) && near(E.sbe(7.20, 15), -11.5, 0.2) && E.sbe(7.50, 32) > 7, 'the standard base excess: zero at 7.40 and 24.4, −11.5 at 7.20 and 15');
  // V'O2 across the membrane: 4.6 L/min, Hb 8.4, pre 79% (PO2 44), post 100% (PO2 410)
  const ex = E.bedside3(Object.assign({ pvenAbs: true }, E.CHECK_EX.vv)), x = ex.derived.filter(d => d.id === 'xfer')[0];
  const want = 4.6 * 10 * (1.34 * 8.4 * (1.00 - 0.79) + 0.003 * (410 - 44));
  ok(x && /V′O2 across the membrane/.test(x.l) && near(+x.v, want, 1.5) && near(ex.vo2m, want, 1.5), 'V′O2 across the membrane = flow × (post − pre content) × 10: ' + (x && x.v) + ' against ' + want.toFixed(0));
  ok(/mL\/kg\/min/.test(x.note), 'and per kilogram when the weight is known');
  ok(ex.need.length === 0 && ex.say.length >= 8 && ex.say[0][0] === 'Flow' && ex.say[ex.say.length - 1][0] === 'Concern', 'the example is complete, and is said in order from the flow to the concern');
  const half = B({ flow: '4', hb: '9', spre: '70' });
  ok(half.need.indexOf('post-membrane PO2') >= 0 && half.need.indexOf('blood flow') < 0 && half.vo2m === null, 'what is missing is listed; no uptake without the post-membrane gas');
  // Fick for the body where the drainage is truly venous
  const fk = B({ flow: '4.5', hb: '10', co: '6', sao2: '94', spre: '68', popost: '400', sopost: '100' }), body = fk.derived.filter(d => d.id === 'vo2body')[0];
  ok(body && near(+body.v, 6 * 10 * 1.34 * 10 * 0.26, 2) && /the membrane supplies/.test(body.note), 'Fick: output × (arterial − venous content) × 10, with the membrane’s share');
  ok(!B({ flow: '4.5', hb: '10', co: '6', sao2: '94', spre: '80', popost: '400' }).derived.some(d => d.id === 'vo2body'), 'no Fick figure when the drainage saturation is raised by recirculation');
  // the base excess
  const bd = B({ ph: '7.38', paco2: '30', be: '-8', lact: '4' });
  ok(fid(bd, 'bd') && fid(bd, 'bd').sev === 1 && /behind a normal pH/.test(fid(bd, 'bd').t) && /sweep/.test(fid(bd, 'bd').why), 'a base deficit behind a normal pH is a finding: the sweep can hide it');
  ok(fid(B({ ph: '7.21', be: '-12' }), 'bd').sev === 2, 'a deficit past 10 is one to act on');
  const asDef = E.bedside3({ mode: 'vv', beAsDeficit: true, ph: '7.38', be: '8' });
  ok(fid(asDef, 'bd') && near(asDef.be, -8, 0.01), 'typed as a deficit, 8 is an excess of −8');
  const calc = B({ ph: '7.20', paco2: '40' });
  ok(calc.beFrom === 'calc' && calc.be < -10 && calc.derived.some(d => d.id === 'be') && fid(calc, 'bd'), 'not typed: worked out from the pH and the PaCO2');
  ok(fid(B({ ph: '7.44', be: '8' }), 'bex') && !fid(B({ ph: '7.40', be: '1' }), 'bd') && !fid(B({ ph: '7.40', be: '1' }), 'bex'), 'a retained bicarbonate is a note; a normal base excess is nothing');
  ok(fid(B({ be: '-2', bepre: '-9' }), 'bespread') && !fid(B({ be: '-2', bepre: '-3', bepost: '-1' }), 'bespread'), 'samples that disagree by more than 4 are flagged');
  ok(B({}).wean === null && B({}).say.length === 0 && B({}).need.length === 0, 'nothing typed: no weaning read, nothing to say');
  const txt = E.bedsideText3(Object.assign({ pvenAbs: true }, E.CHECK_EX.vv));
  ok(/^ECMO bedside check \(VV\)/.test(txt) && /Flow: 4\.6 L\/min/.test(txt) && /Weaning: /.test(txt) && /teaching aid/.test(txt), 'the text for a note carries the numbers, the findings and the weaning read');
}

// ---- weaning: VV
{
  const base = { sao2: '96', ph: '7.42', paco2: '38' };
  let w = W(Object.assign({ sweep: '4', fdo2: '100' }, base));
  ok(w.stage === 'fdo2' && w.cls === 'step' && /FdO2 from 1\.00 towards 0\.21/.test(w.next[0]), 'on FdO2 1.0: wean the FdO2 first');
  w = W({ sweep: '4', fdo2: '100', sao2: '90', ph: '7.40' });
  ok(w.stage === 'fdo2' && /leaves no room/.test(w.next[0]), 'with an SaO2 of 90 the FdO2 is held');
  w = W(Object.assign({ sweep: '4', fdo2: '30' }, base));
  ok(w.stage === 'sweep' && /Sweep from 4 down/.test(w.next[0]) && /at most about 51/.test(w.next[1]), 'then the sweep, with the PaCO2 the step could reach: ' + w.next[1]);
  const vent = { vfio2: '40', peep: '8', pplat: '22', vt: '6', rr: '20' };
  w = W(Object.assign({ sweep: '1.5', fdo2: '21' }, base, vent));
  ok(w.stage === 'trial' && w.cls === 'go' && /Ready for a sweep-off trial/.test(w.big) && w.items.every(i => i.ok === true), 'a sweep under 2 with the ventilator at acceptable settings: ready for the trial');
  w = W(Object.assign({ sweep: '1.5', fdo2: '21' }, base, vent, { peep: '14' }));
  ok(w.cls === 'step' && /not yet at settings/.test(w.big) && w.items.filter(i => i.ok === false).length === 1 && w.opt.some(x => /PEEP 14/.test(x)), 'PEEP 14: close, but not yet');
  w = W(Object.assign({ sweep: '1.5', fdo2: '21' }, base));
  ok(w.cls === 'need' && w.need.indexOf('PEEP') >= 0 && w.need.indexOf('sweep') < 0, 'without the ventilator settings it asks for them');
  w = W(Object.assign({ sweep: '0', fdo2: '21', pao2: '82' }, base, vent));
  ok(w.stage === 'off' && w.cls === 'go' && /2 to 3 hours/.test(w.next[0]), 'sweep at zero: this is the trial, held for hours');
  w = W(Object.assign({ sweep: '0', fdo2: '21', pao2: '58' }, base, vent));
  ok(w.stage === 'off' && w.cls === 'hold' && /Sweep back on/.test(w.next[0]), 'a PaO2 of 58 with the sweep off: failing, sweep back on');
  w = W({ sweep: '3', fdo2: '100', sao2: '82', ph: '7.42' });
  ok(w.stage === 'hold' && /Hypoxaemic on the circuit/.test(w.next[0]), 'hypoxaemic on full support: not yet');
  w = W({ sweep: '3', fdo2: '60', sao2: '95', ph: '7.22' });
  ok(w.stage === 'hold' && /Acidaemic/.test(w.next[0]), 'acidaemic: not yet');
  w = W(Object.assign({ sweep: '3', fdo2: '60', pint: '300', part: '180' }, base));
  ok(w.stage === 'fix' && /Fix the circuit/.test(w.big), 'a ΔP of 120: fix the circuit before weaning');
  ok(W(Object.assign({ sweep: '3', fdo2: '50' }, base)).next.some(x => /never the flow/.test(x)), 'the flow stays: on VV the wean is the gas');
  ok(W(Object.assign({ sweep: '3', fdo2: '50', hb: '6.5', lact: '3', lact0: '2', be: '-7' }, base)).opt.length >= 4, 'haemoglobin, lactate and base deficit are named as things to optimise');
  ok(W({ hb: '9' }).stage === 'need', 'no sweep and no FdO2: it asks');
}
// ---- weaning: VA
{
  const ready = { flow: '3.8', ne: '0.05', lact: '1.2', pp: '32', map: '72', ef: '30', sao2: '97' };
  let w = WA(ready);
  ok(w.stage === 'ready' && w.cls === 'go' && /Heparin/.test(w.next[0]) && /0\.5 L\/min steps/.test(w.next[1]) && /sweep stays on/i.test(w.next[2]), 'ready: heparin, flow down in steps, the sweep stays on');
  w = WA(Object.assign({}, ready, { ne: '0.25', lact: '3.2' }));
  ok(w.cls === 'hold' && /norepinephrine/.test(w.next[0]) && /lactate/.test(w.next[0]) && w.opt.some(x => /Adding pressor to pass it is a fail/.test(x)), 'pressor above 0.1 and a raised lactate: not yet');
  w = WA({ flow: '4', pp: '6' });
  ok(w.stage === 'hold' && /not ejecting/.test(w.big), 'a pulse pressure of 6: the ventricle is not ejecting');
  w = WA(Object.assign({}, ready, { flow: '1.2', pp: '38', vti: '13', tdsa: '7', cvp: '8', spre: '68' }));
  ok(w.stage === 'trial' && w.cls === 'go' && /Passing at minimal flow/.test(w.big) && /Decannulate promptly/.test(w.next[0]) && w.items.length === 10, 'at 1.2 L/min with VTI 13, S′ 7, CVP 8, SvO2 68: passing');
  w = WA(Object.assign({}, ready, { flow: '1.2', vti: '7', tdsa: '4', cvp: '14', spre: '55' }));
  ok(w.cls === 'hold' && /LVOT VTI/.test(w.next[0]) && /CVP/.test(w.next[0]) && /SvO2/.test(w.next[0]) && /last flow that was tolerated/.test(w.next[1]), 'VTI 7, S′ 4, CVP 14: not passing, and the acronyms keep their capitals');
  ok(WA({ flow: '1.2' }).cls === 'need' && WA({ flow: '3.5' }).cls === 'need' && WA({ map: '70' }).stage === 'need', 'too little typed: it asks');
  ok(WA(Object.assign({}, ready, { sao2: '86' })).opt.some(x => /conversion to VV/.test(x)), 'heart ready, lungs not: convert to VV');
  ok(WA(Object.assign({}, ready, { popost: '420' })).opt.some(x => /blend the FdO2 down/.test(x)), 'a post-membrane PO2 of 420 on VA: blend down');
}

// ---- cannulating
{
  const t = E.topics.ecmo_cannulate;
  ok(t && E.groups[0].ids.join() === 'ecmo_intro,ecmo_circuit,ecmo_cannulation,ecmo_cannulate' && t.blocks.filter(b => b.sec).length === 9 && t.blocks.some(b => b.widget === 'ecmocannula') && t.blocks.some(b => b.secctl), 'the page: nine steps that open in place, and the cannula arithmetic');
  ok(t.blocks.filter(b => b.table)[0].table.rows.length === 6 && t.blocks.filter(b => b.src)[0].src.length >= 5, 'a table of what goes wrong, and its sources');
  ok(E.topics.ecmo_cannulation.blocks.some(b => b.go && b.go[0][0] === 'ecmo_cannulate'), 'the configurations page links to it');
  let c = E.cannula({ mode: 'vv', wt: '80', ht: '175', drain: 25, ret: 21 });
  ok(near(c.target[0], 4.8, 0.01) && near(c.target[1], 6.4, 0.01) && near(c.drainOD, 8.33, 0.01) && near(c.retOD, 7, 0.01) && c.cap === 6, 'VV 80 kg: 4.8 to 6.4 L/min; 25 Fr is 8.3 mm, 21 Fr is 7 mm');
  ok(c.rows.filter(r => r.id === 'cap')[0].cls === 'warn' && /lower end of the target/.test(c.notes[0]) && /×1\.4/.test(c.rows.filter(r => r.id === 'pois')[0].v), 'a 25 Fr reaches the lower end only; 1.4 times the flow of a 23 Fr');
  c = E.cannula({ mode: 'va', wt: '110', ht: '190', drain: 21, ret: 19 });
  ok(near(c.bsa, Math.sqrt(110 * 190 / 3600), 0.001) && near(c.target[0], c.bsa * 2.2, 0.01) && c.rows.filter(r => r.id === 'cap')[0].cls === 'bad' && c.notes.some(x => /short of the target/.test(x)) && c.notes.some(x => /distal perfusion catheter/.test(x)), 'VA by body surface; a 21 Fr drainage is short for a large patient; the leg needs its catheter');
  c = E.cannula({ mode: 'vv', wt: '80', drain: 25, ret: 21, vessel: '8' });
  ok(c.maxFr === 24 && c.notes.some(x => /drainage cannula is too large/.test(x)), 'an 8 mm vessel takes 24 Fr at most: 25 Fr does not fit');
  ok(E.cannula({ mode: 'va', wt: '80', drain: 25, ret: 17 }).target === null && E.cannula({}).rows.length >= 2, 'VA needs the height for a target; with nothing typed the sizes are still given');
}

// ---- consoles
{
  const C = E.CONSOLES;
  ok(C.length === 8 && C[C.length - 1].id === 'vitalflow' && C.filter(c => c.face).length === 7, 'eight consoles; how each is driven');
  ok(C.every(c => !c.order || (c.order.every(k => E.CTILES.indexOf(k) >= 0) && new Set(c.order).size === c.order.length)), 'each order of tiles uses the tiles that exist, once');
  ok(E.consoleOf('cardiohelp').order.join() === 'flow,rpm,pven,part,pint,tart,dp,svo2' && E.consoleOf('cardiohelp').cols === 2 && E.consoleOf('novalung').order.slice(2).join() === 'pven,pint,part,dp', 'Cardiohelp in two columns; Novalung with p1, p2, p3 in the order of the blood');
  ok(/not confirmed/.test(E.consoleOf('vitalflow').line) && E.consoleOf('vitalflow').has.pven[0] === 'unk', 'what is not confirmed is said to be');
}

// ---- the lab's cases
{
  const K = E.CASES;
  ok(K.length === 34 && K.filter(c => c.src === 'round').length === 10 && K.filter(c => c.src === 'guide').length === 10 && K.filter(c => c.src === 'call').length === 14, 'thirty-four cases: ten rounds, ten guided, fourteen calls');
  ok(new Set(K.map(c => c.id)).size === 34 && K.every(c => E.caseOf(c.id) === c && c.ref && c.title && (c.mode === 'vv' || c.mode === 'va')), 'each with its own id, its source and its mode');
  ok(E.THEMES.length === 7 && K.every(c => E.THEMES.some(t => t[0] === c.theme)) && E.THEMES.every(t => K.some(c => c.theme === t[0])), 'seven themes, none empty, every case in one');
  ok(K[0].id === 'r_alk' && K[0].theme === 'dials', 'the list starts with the simplest round');
  ok(K.every(c => c.rules.every(r => E.LABRULES[r])) && K.filter(c => c.rules.length).length >= 28 && Object.keys(E.LABRULES).length === 10, 'ten rules of the model, taught inside the cases');
  ok(K.filter(c => c.src === 'call').every(c => c.id === 'call_' + c.ref.id && c.ref.options.filter(o => o[2] === 'best').length === 1 && c.ref.fix.length >= 4), 'each call has one best move and its sequence');
  ok(K.filter(c => c.src === 'call' && c.ref.before).every(c => E.preset(c.ref.before)) && K.filter(c => c.src === 'call' && c.ref.after).every(c => E.preset(c.ref.after)), 'the problem and the fix of a call are presets of the lab');
  ok(!E.topics.ecmo_lab.blocks.some(b => b.h === 'The rules the lab plays by') && E.topics.ecmo_cases.blocks.some(b => b.widget === 'ecmocases') && /by problem/.test(E.topics.ecmo_cases.title), 'the rules left the page for the cases; the old list is an index');
}

// ---- the page around the check
{
  const b = E.topics.ecmo_check.blocks;
  ok(b.some(x => x.h === 'Presenting the circuit' && x.ol.length === 8) && b.some(x => x.h === 'What does not wait for rounds') && b.some(x => x.h === 'Why the base excess is asked for' && /sweep cannot change/.test(x.p)), 'how to present, what does not wait, why the base excess');
  ok(b.some(x => x.h === 'How the check reads the rest' && x.ul.length === 7 && x.ul.some(y => /oxygen uptake across the membrane/.test(y))), 'and how the rest is read');
}
console.log('ecmo3 ' + pass + ' passed, ' + fail + ' failed');
