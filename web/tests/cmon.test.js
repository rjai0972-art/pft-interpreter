// v8.12: cardiac output without a Swan — the monitors as a table and the chooser that grades them, the contour (stroke
// volume = the standard deviation of the pressure × a factor for tone), the conditions for SVV, the HemoSphere as a map from
// what is plugged in to what is shown, the finger cuff, transpulmonary thermodilution there and back, and the pages.
// Only failures print.
global.window = global;
require('../src/physio.js');
require('../src/waves.js');
const M = require('../src/monitor.js');
const C = require('../src/cmon.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const near = (a, b, t) => Math.abs(a - b) <= (t === undefined ? 1e-9 : t);

// ---------------------------------------------------------------- the monitors
ok(C.DEVICES.length === 8 && C.DEVICES.every(d => C.TIERS.some(t => t.id === d.tier) && d.name && d.needs && d.how && d.cal && d.gives && d.miss && d.base), 'eight monitors, each with what it needs, how it works, what it gives and its limit');
ok(C.TIERS.map(t => t.id).join() === 'non,mini,cal,pac' && C.TIERS.every(t => C.DEVICES.some(d => d.tier === t.id)), 'four rungs of invasiveness, none empty');
ok(C.CHOOSER.every(id => C.DEV[id]) && C.CHOOSER.indexOf('lidco') < 0 && Object.keys(C.RULES).every(id => C.DEV[id]), 'the chooser grades seven of them');
ok(Object.keys(C.RULES).every(id => C.RULES[id].every(r => (r[0].indexOf('q:') === 0 ? C.QUESTIONS.some(q => q.id === r[0].slice(2)) : C.CTX.some(c => c.k === r[0])) && [0, 1, 2].indexOf(r[1]) >= 0 && r[2].length > 20)), 'every rule names a real condition, a level and a reason');
ok(C.CTX.every(c => Object.keys(C.RULES).some(id => C.RULES[id].some(r => r[0] === c.k))), 'every condition on the list changes something');

// ---------------------------------------------------------------- the chooser
const lv = (ctx) => { const o = {}; C.choose(ctx).rows.forEach(r => { o[r.id] = r.level; }); return o; };
let r = C.choose({});
ok(r.rows.length === 7 && r.rows.every(x => x.level === 2 && x.why.length === 0) && r.pick === 'flotrac' && !r.care && /FloTrac/.test(r.text), 'an uncomplicated patient with an arterial line: everything fits, and the sensor on the line is the pick');
r = C.choose({ noart: true });
ok(r.pick === 'cuff' && lv({ noart: true }).flotrac === 0 && lv({ noart: true }).tptd === 1, 'without an arterial line the finger cuff is the pick and the FloTrac is out');
ok(C.choose({ noart: true, cold: true }).pick === 'bio' && lv({ cold: true }).cuff === 0, 'cold hands rule out the cuff');
ok(['cuff', 'flotrac', 'dopp'].every(id => lv({ iabp: true })[id] === 0) && lv({ iabp: true }).tptd === 1 && lv({ iabp: true }).pac === 2, 'a balloon pump rules out the contour devices and the Doppler; the thermodilution bolus stands');
ok(['cuff', 'flotrac'].every(id => lv({ ar: true })[id] === 0) && C.choose({ ar: true }).pick === 'pac', 'severe aortic regurgitation: no contour; the pick is the catheter');
ok(['cuff', 'flotrac', 'dopp', 'tptd'].every(id => lv({ ecmo: true })[id] === 0) && lv({ ecmo: true }).pac === 1 && lv({ ecmo: true }).echo === 1 && C.choose({ ecmo: true }).care, 'VA-ECMO: thermodilution through the lungs cannot be used, and nothing fits cleanly');
r = C.choose({ tone: true, af: true });
ok(r.pick === 'tptd' && !r.care && lv({ tone: true }).flotrac === 1 && lv({ tone: true }).cuff === 1 && lv({ tone: true }).bio === 1 && lv({ tone: true, af: true }).tptd === 2, 'changing tone and an irregular rhythm: the calibrated system is the one that fits');
ok(C.fit('tptd', { tone: true }).why.length === 1 && /Recalibrate/.test(C.fit('tptd', { tone: true }).why[0].text) && C.fit('tptd', { tone: true }).why[0].level === 2, 'a fitting monitor can still carry an instruction');
r = C.choose({ q: 'pa' });
ok(r.pick === 'pac' && /needs the catheter/.test(r.text) && ['cuff', 'bio', 'dopp', 'flotrac', 'tptd'].every(id => lv({ q: 'pa' })[id] === 0) && lv({ q: 'pa' }).echo === 1, 'the right-heart question: only the Swan fits, echo with care');
r = C.choose({ q: 'lung' });
ok(r.pick === 'tptd' && lv({ q: 'lung' }).pac === 1 && lv({ q: 'lung' }).flotrac === 0, 'the lung-water question: transpulmonary thermodilution');
ok(C.choose({ q: 'lung', ecmo: true }).pick === 'pac' && C.choose({ q: 'lung', ecmo: true }).care, 'lung water on ECMO: nothing measures it; the catheter with care');
ok(lv({ awake: true }).dopp === 0 && lv({ wet: true }).bio === 1 && lv({ af: true }).echo === 1, 'awake rules out the oesophageal probe; wet lungs and AF add cautions');
ok(C.fit('cuff', { cold: true, af: true }).why[0].level === 0 && C.fit('cuff', { cold: true, af: true }).level === 0 && C.fit('cuff', { cold: true, af: true }).label === 'Not this one', 'the worst reason sets the level and is listed first');
ok(C.choose({ noart: true, cold: true, ar: true, q: 'flow' }).rows.every(x => x.label === C.LEVELS[x.level]), 'labels match levels');

// ---------------------------------------------------------------- the contour
let s = 0, n = 5000, s2 = 0, mx = 0, mn = 9; for (let i = 0; i < n; i++) { const v = C.artShape(i / n); s += v; s2 += v * v; mx = Math.max(mx, v); mn = Math.min(mn, v); }
ok(near(mx, 1, 1e-3) && mn >= 0 && mn < 0.02 && near(C.artShape(0.12), 1, 1e-9) && near(C.artShape(1.12), C.artShape(0.12), 1e-9), 'the beat runs from 0 to 1 and repeats');
ok(near(Math.sqrt(s2 / n - (s / n) * (s / n)), C.SHAPE_SD, 2e-3) && C.SHAPE_SD > 0.2 && C.SHAPE_SD < 0.4, 'its standard deviation is a fixed share of the pulse pressure');
let o = C.contour({ sv: 75, hr: 80, tone: 1, mode: 'auto' });
ok(near(o.pp, 50, 1e-9) && near(o.co, 6, 1e-9) && Math.round(o.sbp) === 120 && Math.round(o.dbp) === 70 && Math.round(o.map) === 85, 'ordinary tone: 75 mL makes 120/70');
ok(near(o.sd, 50 * C.SHAPE_SD, 1e-9) && near(o.sd * o.chiUsed, 75, 1e-9) && near(o.chiTrue, o.chiUsed, 1e-9) && near(o.err, 0, 1e-9) && o.cls === 'v0', 'and the factor is right: SD × χ = the stroke volume');
// the standard deviation of 2,000 samples at 100 Hz, as the monitor would take it
(() => { let a = 0, b = 0; const N = 2000; for (let i = 0; i < N; i++) { const v = C.contourWave(o, i / 100); a += v; b += v * v; } const sd = Math.sqrt(b / N - (a / N) * (a / N)); ok(near(sd, o.sd, 0.35) && near(a / N, o.map, 1), 'sampled at 100 Hz for 20 s, the wave gives that standard deviation and that mean'); })();
o = C.contour({ sv: 75, hr: 80, tone: 0.6, mode: 'auto' });
ok(o.pp < 50 && o.err < -10 && o.err > -30 && o.shownSv < 75 && near(o.sv, 75, 1e-9) && /low/.test(o.text) && o.dir === 'dilated' && near(o.shownSv, 75 * Math.pow(0.6, 0.4), 1e-6), 'vasodilated: a smaller pulse for the same stroke volume, and the uncalibrated monitor reads low');
ok(C.contour({ sv: 75, tone: 1.4, mode: 'auto' }).err > 10 && /high/.test(C.contour({ sv: 75, tone: 1.4, mode: 'auto' }).text), 'vasoconstricted: it reads high');
ok(near(C.contour({ sv: 75, tone: 0.6, mode: 'cal' }).err, 0, 1e-9) && near(C.contour({ sv: 60, tone: 1.5, mode: 'cal' }).shownSv, 60, 1e-9), 'just calibrated: right at any tone');
ok(Math.abs(C.contour({ tone: 0.6, mode: 'stale' }).err) > Math.abs(C.contour({ tone: 0.6, mode: 'auto' }).err) && near(C.contour({ sv: 75, tone: 0.6, mode: 'stale' }).shownSv, 45, 1e-6) && C.contour({ tone: 0.6, mode: 'stale' }).cls === 'v2', 'calibrated before the change: the whole of the change is error');
ok([0.5, 0.7, 1, 1.3, 1.5].every(t => near(C.contour({ sv: 90, tone: t, mode: 'auto' }).shownSv / C.contour({ sv: 45, tone: t, mode: 'auto' }).shownSv, 2, 1e-9)), 'at a steady tone a doubling of stroke volume is printed as a doubling: the trend survives');
ok(C.contour({ tone: 9 }).tone === 1.5 && C.contour({ tone: 0.1 }).tone === 0.5 && C.contour({ sv: 999 }).sv === 160 && C.contour({ mode: 'x' }).mode === 'auto' && C.MODES.length === 3 && C.MODES.every(m => C.TRACK[m.id] !== undefined), 'inputs are clamped');

// ---------------------------------------------------------------- SVV
let k = C.svvCheck({ svv: '15', vt: '8', hr: '90', rr: '18' });
ok(k.valid && k.fails.length === 0 && k.read.cls === 'v0' && /likely to respond/.test(k.read.head) && k.tests.length === 0 && near(k.ratio, 5, 1e-9), 'every condition met, 15%: likely to respond');
k = C.svvCheck({ svv: '6', vt: '8', hr: '90', rr: '18' }); ok(k.valid && /unlikely/.test(k.read.head) && k.tests.length === 0, '6%: unlikely');
k = C.svvCheck({ svv: '11', vt: '8', hr: '90', rr: '18' }); ok(k.valid && /grey zone/.test(k.read.head) && k.tests.map(t => t.id).join() === 'plr', '11%: the grey zone, and a leg raise');
ok(/grey/.test(C.svvCheck({ svv: '9', vt: 8 }).read.head) && /likely to respond/.test(C.svvCheck({ svv: '13', vt: 8 }).read.head) && /unlikely/.test(C.svvCheck({ svv: '8.9', vt: 8 }).read.head), 'the edges: 9 is grey, 13 is high');
k = C.svvCheck({ svv: '8', vt: '6', hr: '96', rr: '22' });
ok(!k.valid && k.lowOnly && k.fails.map(f => f.id).join() === 'vt' && k.read.cls === 'v1' && /does not rule out/.test(k.read.head) && k.tests.map(t => t.id).join() === 'vtc' && /3\.5 points in PPV, or 2\.5 in SVV/.test(k.tests[0].text), 'low tidal volume and a low number: not excluded; the tidal-volume challenge with its two marks');
k = C.svvCheck({ svv: '16', vt: '6', hr: '96', rr: '22' }); ok(k.lowOnly && k.read.cls === 'v0' && /likely to respond/.test(k.read.head) && k.tests.length === 0, 'low tidal volume and a high number: it still counts');
k = C.svvCheck({ svv: '18', vt: '8', hr: '100', rr: '20', irregular: true });
ok(!k.valid && !k.lowOnly && k.read.cls === 'v2' && /Do not read 18%/.test(k.read.head) && k.tests[0].id === 'plr', 'an irregular rhythm voids it whatever the value');
k = C.svvCheck({ svv: '18', vt: '8', rv: true }); ok(k.read.cls === 'v2' && k.tests[0].id === 'echo' && /fluid makes that worse/.test(k.fails[0].effect), 'a failing right ventricle: a high value is not a reason for fluid');
k = C.svvCheck({ svv: '7', vt: '8', hr: '70', rr: '28' }); ok(k.fails.map(f => f.id).join() === 'ratio' && near(k.ratio, 2.5, 1e-9) && k.lowOnly, 'HR/RR under 3.6');
ok(C.svvCheck({ vt: 8, hr: 72, rr: 20 }).fails.length === 0 && C.svvCheck({ vt: 8, hr: 71, rr: 20 }).fails.length === 1, 'the ratio at 3.6 passes');
k = C.svvCheck({ svv: '14', vt: '8', effort: true, open: true, iah: true, stiff: true }); ok(k.fails.length === 4 && /3 conditions/.test(k.read.text) && k.tests.length >= 2, 'several at once');
k = C.svvCheck({ svv: 'abc', vt: '40', hr: '', rr: '12' }); ok(k.bad.svv === 'Not a number.' && /Outside/.test(k.bad.vt) && k.num.rr === 12 && k.ratio === null && k.read.cls === 'vn', 'typing errors are named and nothing is read from them');
ok(C.svvCheck({}).read.cls === 'vn' && C.svvCheck({}).fails.length === 0 && C.svvCheck({ svv: '12,5', vt: 8 }).num.svv === 12.5, 'empty is empty; a decimal comma is read');
ok(C.SVV_FLAGS.every(f => { const q = { svv: 14, vt: 8 }; q[f.k] = true; return C.svvCheck(q).fails.length === 1; }) && Object.keys(C.TESTS).length === 4, 'every tick adds one failed condition');

// ---------------------------------------------------------------- the HemoSphere
const on = (sel) => C.unlocked(sel).filter(p => p.on).map(p => p.id).join();
ok(C.SENSORS.length === 8 && C.PARAMS.length === 15 && on([]) === '', 'eight things to plug in, fifteen numbers, none without a sensor');
ok(on(['flotrac']) === 'co,sv,svv,ppv,bp,svr' && on(['cuff']) === on(['flotrac']), 'a FloTrac sensor or a ClearSight cuff: flow, variation, pressure, resistance');
ok(on(['iq']) === 'co,sv,svv,ppv,bp,svr,eadyn,dpdt,hpi' && on(['cuffiq']) === on(['iq']), 'the Acumen IQ versions add Ea dyn, dP/dt and HPI');
ok(on(['swan']) === 'co,sv,svr,rvef' && on(['swan', 'dpt']) === 'co,sv,cvp,pap,svr,pvr,rvef' && on(['swan', 'dpt', 'oxi']) === 'co,sv,cvp,pap,svr,pvr,rvef,svo2', 'a Swan gives flow; its pressures need a transducer and its saturation the oximetry cable');
ok(on(['tissue']) === 'sto2' && on(['oxi']) === 'svo2' && on(['dpt']) === 'cvp', 'the single-purpose connections');
ok(C.unlocked(['swan']).filter(p => p.id === 'pap')[0].need.join() === 'TruWave transducer' && C.unlocked(['flotrac', 'iq']).filter(p => p.id === 'co')[0].via.length === 2 && /CVP/.test(C.unlocked(['flotrac']).filter(p => p.id === 'svr')[0].hint), 'what is missing is named; SVR carries its CVP caveat');
ok(C.KITS.length === 5 && C.KITS.every(kit => kit.sel.every(id => C.SENSORS.some(x => x.id === id))) && on(C.KITS.filter(x => x.id === 'shock')[0].sel).split(',').length === 8, 'the set-ups use real sensors');
ok(on(C.SENSORS.map(x => x.id)).split(',').length === 15, 'everything plugged in lights everything');

// ---------------------------------------------------------------- the cuff
ok(near(C.cuffHeight(20, false).shownError, 15.6, 1e-9) && C.cuffHeight(20, true).shownError === 0 && near(C.cuffHeight(-10, false).offset, -7.8, 1e-9) && /high/.test(C.cuffHeight(20, false).text) && /low/.test(C.cuffHeight(-10, false).text) && /nothing to correct/.test(C.cuffHeight(0, false).text), 'hand height: 0.78 mm Hg a centimetre, removed by the reference sensor');
ok(C.PERFUSION.map(p => p.interval).join() === '70,30,10' && C.PERFUSION.map(p => p.cls).join() === 'v0,v1,v2', 'the Physiocal interval shortens as the finger shuts down');

// ---------------------------------------------------------------- transpulmonary thermodilution
ok(near(C.pbw('m', 175), 70.566, 1e-3) && near(C.pbw('f', 160), 52.416, 1e-3) && near(C.bsa(175, 80), Math.sqrt(175 * 80 / 3600), 1e-12), 'predicted body weight and body surface area');
let t = C.tptd({ co: 6, mtt: 20, dst: 8, hr: 75 });
ok(near(t.ittv, 2000, 1e-9) && near(t.ptv, 800, 1e-9) && near(t.gedv, 1200, 1e-9) && near(t.itbv, 1500, 1e-9) && near(t.evlw, 500, 1e-9) && near(t.pbv, 300, 1e-9) && near(t.pvpi, 500 / 300, 1e-9), '6 L/min, 20 s, 8 s: 2000 − 800 = 1200 in the heart, 500 of water');
ok(near(t.cfi, 5, 1e-9) && near(t.sv, 80, 1e-9) && near(t.gef, 4 * 80 / 1200 * 100, 1e-9) && near(t.elwi, 500 / C.pbw('m', 175), 1e-9) && near(t.gedi, 1200 / C.bsa(175, 80), 1e-9), 'CFI, GEF and the indices');
ok(/needed/.test(C.tptd({ co: 6, mtt: 20 }).error) && /cannot be as long/.test(C.tptd({ co: 6, mtt: 8, dst: 8 }).error) && /no room for lung water/.test(C.tptd({ co: 6, mtt: 20, dst: 3 }).error), 'impossible entries are refused with the reason');
C.TD_STATES.forEach(S => {
  const m = C.tptdFrom(S.s), b = C.tptd(m);
  ok(near(b.ci, S.s.ci, 1e-9) && near(b.gedi, S.s.gedi, 1e-6) && near(b.elwi, S.s.elwi, 1e-9) && m.dst < m.mtt && m.mtt > 8 && m.mtt < 70, S.id + ': from the patient to the two times and back');
  const c = C.tdCurve(m.co, m.mtt, m.dst);
  ok(near(c.mttOf, m.mtt, m.mtt * 0.02) && c.peak > 0.05 && c.peak < 0.45 && c.tpeak > c.at && c.tpeak < m.mtt && c.pts[0][1] === 0, S.id + ': the curve has that mean transit time and a plausible height');
  // the tail decays with the downslope time: between two late points the log-slope is −1/dst
  const i1 = Math.round((m.mtt * 2.2) / c.dt), i2 = Math.round((m.mtt * 3) / c.dt), tau = (c.pts[i2][0] - c.pts[i1][0]) / Math.log(c.pts[i1][1] / c.pts[i2][1]);
  ok(near(tau, m.dst, m.dst * 0.06), S.id + ': and its tail decays with the downslope time');
});
const say = (id) => { const S = C.TD_STATES.filter(x => x.id === id)[0]; const R = {}; C.tptdRead(C.tptd(C.tptdFrom(S.s))).forEach(x => { R[x.id] = x; }); return R; };
ok(say('normal').preload.cls === 'v0' && say('normal').lung.cls === 'v0' && say('normal').pump.cls === 'v0', 'normal reads normal on all three');
ok(/low/.test(say('dry').preload.head) && say('dry').pump.cls === 'v0' && /static/i.test(say('dry').preload.text), 'hypovolaemia: a small heart that works');
ok(/high/.test(say('pump').preload.head) && /hydrostatic/.test(say('pump').lung.text) && /low/.test(say('pump').pump.head), 'cardiogenic oedema: full, wet by pressure, weak');
ok(say('ards').preload.cls === 'v0' && /a leak/.test(say('ards').lung.text) && say('ards').pump.cls === 'v0', 'ARDS: wet by leak with a normal heart');
ok(/above normal/.test(say('sepsis').lung.head) && say('sepsis').lung.cls === 'v1', 'between 7 and 10 mL/kg is above normal, not yet oedema');
const area = (co) => { const c = C.tdCurve(co, 20, 8); return c.pts.reduce((a, p) => a + p[1] * c.dt, 0); };
ok(near(area(6) / area(3), 0.5, 0.01) && near(area(6), 15 * 33 / 100, 0.02), 'Stewart–Hamilton: twice the output, half the area');
ok(C.tptdRead({ error: 'x' }).length === 0 && C.tptdRead(null).length === 0 && C.NORMS.gedi.join() === '680,800' && C.NORMS.elwi.join() === '3,7' && C.NORMS.pvpi.join() === '1,3' && C.NORMS.cfi.join() === '4.5,6.5' && C.NORMS.gef.join() === '25,35', 'the published normal ranges');

// ---------------------------------------------------------------- the pages
const ids = ['mon_co', 'mon_flotrac', 'mon_cuff', 'mon_tptd'];
ok(ids.every(id => M.topics[id] === C.topics[id] && C.topics[id].title && C.topics[id].kicker && C.topics[id].short), 'four pages, registered in the monitoring area');
const g = M.groups.filter(x => x.ids.indexOf('mon_co') >= 0)[0];
ok(g && g.title === 'Cardiac output without a Swan' && g.ids.join() === 'mon_co,mon_flotrac,mon_cuff,mon_tptd,mon_pulse,mon_screen' && M.groups.filter(x => x.title === 'Oxygen')[0].ids.join() === 'mon_svo2,mon_spo2,mon_nirs', 'in their own group with the two older pages; the oxygen pages keep theirs');
const all = M.groups.reduce((a, x) => a.concat(x.ids), []);
ok(all.length === new Set(all).size && all.every(id => M.topics[id]), 'no page listed twice or missing');
const widgets = { mon_co: ['cmonpick'], mon_flotrac: ['cmoncontour', 'cmonsvv', 'cmonsphere'], mon_cuff: ['cmoncuff'], mon_tptd: ['cmontptd'] };
ids.forEach(id => {
  const B = C.topics[id].blocks, flat = B.reduce((a, b) => a.concat(b.blocks ? [b].concat(b.blocks) : [b]), []);
  ok(widgets[id].every(w => B.some(b => b.widget === w)) && typeof B[0].p === 'string' && B[0].p.length > 200, id + ' opens with a paragraph and carries its tools');
  ok(B.some(b => b.h === 'Pearls' && b.ul.length >= 5) && B.some(b => b.go) && B[B.length - 1].src.length >= 3 && B[B.length - 1].src.every(x => typeof x === 'string' && x.length > 30), id + ' has pearls, onward links and sources');
  ok(flat.filter(b => b.go).every(b => b.go.every(x => M.topics[x[0]] || /^(hemo_|echo_)/.test(x[0]))), id + ' links only to pages that exist');
  ok(B.filter(b => b.fold).every(b => b.blocks && b.blocks.length), id + ' folds are not empty');
});
const text = JSON.stringify(C.topics) + JSON.stringify(C.DEVICES) + JSON.stringify(C.RULES);
ok(!/—/.test(JSON.stringify(ids.map(id => C.topics[id].blocks.filter(b => !b.src)))) , 'no dashes in the running text of the pages');
ok(/2,000 samples over 20 seconds/.test(text) && /at least one minute/.test(text) && /set at 85/.test(text) && /917 patients/.test(text), 'the facts that are checked against their sources: the sampling, the HPI event and threshold, the trial');
ok(/12% or more/.test(text) && /Above 10 mL\/kg/.test(text) && /3 or more is a leak/.test(text) && /cannot be used on ECMO/.test(text), 'thermodilution: least significant change, oedema, PVPI, ECMO');
ok(/1,000 times a second/.test(text) && /up to 72 hours/.test(text) && /Eight hours on one finger/.test(text) && /about 43%/.test(text), 'the cuff: the servo rate, the hours, the pooled error');
ok(!/\b(patient name|MRN|bed \d)/i.test(text), 'nothing that identifies anyone');

console.log('cmon ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
