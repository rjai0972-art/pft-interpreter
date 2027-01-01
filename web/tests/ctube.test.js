// v8.42: the chest tube lab. The unit's model (what the float, the water seal, the air-leak meter and the warnings do for
// every setting), then the patients: every step is well formed, every job on the unit can be done and is not done before
// the reader starts, every unfinished setting gets an answer, and the figures quoted agree with each other. Last, the page
// joins the procedures area after the chest tube page. Only failures print.
global.window = global;
['proc', 'proc2', 'proc3', 'rsi', 'rsi2', 'rsi3', 'sed', 'sed2'].forEach(f => require('../src/' + f + '.js'));
const C = require('../src/ctube.js'), K = global.PFT_PROC;
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ' — got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b));
const R = (u, s) => C.read(C.unit(u), C.scene(s));
const say = (r, k) => (r.says.filter(x => x[0] === k)[0] || [])[1] || '';

/* ---------------------------------------------------------------- the unit */
eq(C.unit(), { water: false, tube: false, suction: false, wall: 0, dial: 20, clamp: false }, 'a new unit: empty, unconnected, dial preset at 20');
eq(C.DIAL, [10, 15, 20, 30, 40], 'the dial has the five stops');
/* the water seal */
eq(R({ tube: true }, { leak: 2 }).danger, ['noseal'], 'a patient on a unit with no water: no seal');
ok(R({ tube: true }, { leak: 2 }).meter === 0 && R({ tube: true }, {}).swing === 0, 'and nothing to read in an empty seal');
eq(R({ water: true, tube: true }, { leak: 0 }).danger, [], 'filled and connected, no leak: no warning');
/* swing */
ok(R({ water: true, tube: true }, {}).swing === 4 && R({ water: true, tube: true }, { mode: 'ppv' }).swing === 3, 'the water swings with the breath, on a ventilator too');
ok(/rises on breathing in/.test(say(R({ water: true, tube: true }, {}), 'Swing')) && /falls as the ventilator gives the breath/.test(say(R({ water: true, tube: true }, { mode: 'ppv' }), 'Swing')), 'and the direction is said for each');
ok(R({ water: true, tube: true }, { up: true }).swing === 0 && R({ water: true, tube: true }, { blocked: true }).swing === 0 && R({ water: true, tube: true, clamp: true }, {}).swing === 0, 'no swing with the lung up, a blocked tube or a clamp');
ok(/lung is up against the tube, or the tube is blocked/.test(say(R({ water: true, tube: true }, { up: true }), 'Swing')) && /clamped/.test(say(R({ water: true, tube: true, clamp: true }, {}), 'Swing')), 'and the two meanings of no swing are said');
/* the meter */
for (let leak = 0; leak <= 7; leak++) ok(R({ water: true, tube: true }, { leak: leak }).meter === leak, 'on water seal the meter reads the leak: ' + leak);
ok(R({ water: true, tube: true, suction: true, wall: 2, dial: 20 }, { leak: 3 }).meter === 4 && R({ water: true, tube: true, suction: true, wall: 2, dial: 10 }, { leak: 3 }).meter === 3 && R({ water: true, tube: true, suction: true, wall: 3, dial: 40 }, { leak: 7 }).meter === 7, 'suction of −20 or more draws a little more air through a leak, never past column 7');
ok(R({ water: true, tube: true, suction: true, wall: 2 }, { leak: 0 }).meter === 0, 'suction does not invent a leak');
eq([1, 2, 3, 4, 6].map(l => R({ water: true, tube: true }, { leak: l }).pattern), ['cough', 'expiratory', 'expiratory', 'continuous', 'continuous'], 'a leak is timed by its size');
ok(R({ water: true, tube: true }, { leak: 2, mode: 'ppv' }).pattern === 'continuous', 'and is continuous on positive pressure');
const sys = R({ water: true, tube: true }, { leak: 2, sys: true }); ok(sys.meter === 7 && sys.pattern === 'steady' && /not in time with the breath/.test(say(sys, 'Air leak')), 'a loose connector: all seven columns, steadily');
ok(R({ water: true, tube: true, clamp: true }, { leak: 5 }).meter === 0 && /not stopping the leak/.test(say(R({ water: true, tube: true, clamp: true }, { leak: 5 }), 'Air leak')), 'a clamp stops the bubbling at the unit, not the leak');
/* the float */
ok(!R({ water: true, tube: true, suction: true, wall: 1 }, { leak: 2 }).float && R({ water: true, tube: true, suction: true, wall: 2 }, { leak: 2 }).float, 'the float needs enough flow from the wall');
ok(!R({ water: true, tube: true, suction: true, wall: 2 }, { leak: 5 }).float && R({ water: true, tube: true, suction: true, wall: 3 }, { leak: 5 }).float, 'a large leak needs more');
ok(!R({ water: true, tube: true, wall: 3 }, { leak: 2 }).float, 'no float without the tubing on the port');
C.DIAL.forEach(d => { const r = R({ water: true, tube: true, suction: true, wall: 3, dial: d }, { leak: 1 }); ok(r.applied === d && r.negativity === d + r.level && new RegExp('−' + d + ' cm H2O, as dialled').test(say(r, 'Suction')), 'the dial sets the suction: ' + d); });
ok(R({ water: true, tube: true, suction: true, wall: 2, dial: 20 }, {}).applied === R({ water: true, tube: true, suction: true, wall: 3, dial: 20 }, {}).applied, 'more wall suction does not pull harder than the dial');
ok(R({ water: true, tube: true, suction: true, wall: 1 }, {}).applied === 0 && /not delivering enough flow/.test(say(R({ water: true, tube: true, suction: true, wall: 1 }, {}), 'Suction')), 'without the float the setting is not being delivered');
/* the warnings */
eq(R({ water: true, tube: true, clamp: true }, { leak: 3 }).danger, ['tension'], 'a clamp on a leaking lung');
eq(R({ water: true, tube: true, suction: true, wall: 0 }, { leak: 3 }).danger, ['tension'], 'suction tubing on a wall outlet that is off, with a leak');
eq(R({ water: true, tube: true, suction: true, wall: 0 }, { leak: 0 }).danger, [], 'the same with no leak: no warning');
eq(R({ water: true, tube: true, clamp: true }, { leak: 0 }).danger, [], 'a clamp with no leak: no warning (the effusion that is draining too fast)');
eq(R({ water: true, tube: true }, { leak: 3, blocked: true }).danger, ['blocked'], 'a blocked tube on a leaking lung');
ok(Object.keys(C.DANGER).join() === 'noseal,tension,blocked' && Object.keys(C.DANGER).every(k => C.DANGER[k].length > 30), 'each warning has its words');
ok(/1,200 mL\./.test(say(R({ water: true, tube: true }, { ml: 1200 }), 'Collected')) && /of blood/.test(say(R({ water: true, tube: true }, { ml: 830, fluid: 'blood' }), 'Collected')) && say(R({ water: true, tube: true }, {}), 'Collected') === '', 'the collection chamber is read in words');

/* ---------------------------------------------------------------- the patients */
eq(C.CASES.map(c => c.id + ':' + c.steps.length), ['ssp:10', 'effusion:6', 'vent:6', 'htx:4'], 'four patients and their steps');
const all = []; for (const w of [false, true]) for (const t of [false, true]) for (const s of [false, true]) for (const wall of [0, 1, 2, 3]) for (const d of C.DIAL) for (const cl of [false, true]) all.push({ water: w, tube: t, suction: s, wall: wall, dial: d, clamp: cl });
const PHASES = {};
C.CASES.forEach(c => {
  ok(c.title && c.who && c.story.length > 60, c.id + ': title, who and story');
  ok(new Set(c.steps.map(s => s.id)).size === c.steps.length, c.id + ': step ids are its own');
  ok(c.steps[0].unit === null && c.steps[c.steps.length - 1].phase === 'Removal', c.id + ': begins before there is a unit and ends with removal');
  c.steps.forEach(s => { const at = c.id + '/' + s.id; PHASES[s.phase] = 1;
    ok(s.phase && s.ask && s.learn && s.learn.length > 40 && Array.isArray(s.src) && s.src.length && s.src.every(k => C.SRC[k]), at + ': phase, question, take-away and named sources');
    ok(['choose', 'site', 'do'].indexOf(s.kind) >= 0, at + ': a known kind');
    if (s.kind === 'do') { const u0 = C.unit(s.unit), sc = C.scene(s.scene);
      ok(typeof s.goal === 'function' && typeof s.hint === 'function' && s.done && s.done.length > 20, at + ': a job has a goal, hints and a last word');
      ok(!s.goal(u0, C.read(u0, sc)), at + ': the job is not done before the reader starts');
      const wins = all.filter(u => s.goal(u, C.read(u, sc))); ok(wins.length > 0, at + ': the job can be done');
      ok(wins.every(u => C.read(u, sc).danger.length === 0), at + ': and never by a dangerous setting');
      ok(all.filter(u => !s.goal(u, C.read(u, sc))).every(u => { const hh = s.hint(u, C.read(u, sc)); return hh && typeof hh.t === 'string' && hh.t.length > 15; }), at + ': every unfinished setting gets an answer');
      ok(all.filter(u => C.read(u, sc).danger.indexOf('tension') >= 0).every(u => (s.hint(u, C.read(u, sc)) || {}).bad), at + ': a setting that risks tension is told so, and counted'); }
    else { ok(Array.isArray(s.opts) && s.opts.length >= 3 && s.opts.length <= 4, at + ': three or four options');
      ok(s.opts.every(o => o.t && o.say && o.say.length > 25 && ['best', 'ok', 'no'].indexOf(o.v) >= 0), at + ': every option answers back');
      ok(s.opts.some(o => o.v === 'best') && s.opts.some(o => o.v === 'no'), at + ': at least one right answer and one wrong one');
      ok(new Set(s.opts.map(o => o.t)).size === s.opts.length, at + ': no option twice');
      if (s.kind === 'site') ok(s.opts.map(o => o.at).join() === 'a,b,c', at + ': each site has its mark'); }
    if (s.unit) { const r = C.read(C.unit(s.unit), C.scene(s.scene)); if (s.kind !== 'do') ok(r.danger.filter(d => d !== 'blocked').length === 0, at + ': the story never starts the reader in a dangerous setting'); }
    if (s.after) ok(!!(s.after.unit || s.after.scene), at + ': what follows the answer changes the unit or the patient'); });
});
ok(Object.keys(PHASES).length >= 10, 'the stages are named: ' + Object.keys(PHASES).join(', '));
['Choose the drain', 'Place it', 'Connect the unit', 'Read the unit', 'Apply suction', 'Water seal', 'The clamp', 'Removal'].forEach(p => ok(PHASES[p], 'the walk has the stage: ' + p));
ok(Object.keys(C.SRC).every(k => C.CASES.some(c => c.steps.some(s => s.src.indexOf(k) >= 0))), 'every named source is used by a step');
/* what the stories say and what the unit shows agree */
const step = (c, s) => C.CASES.filter(x => x.id === c)[0].steps.filter(x => x.id === s)[0];
ok(C.read(C.unit(step('ssp', 'read').unit), C.scene(step('ssp', 'read').scene)).meter === 3 && /columns 1 to 3/.test(step('ssp', 'read').story), 'the first patient: columns 1 to 3, in the story and on the meter');
const vr = C.read(C.unit(step('vent', 'read').unit), C.scene(step('vent', 'read').scene)); ok(vr.meter === 5 && vr.pattern === 'continuous' && /columns 1 to 5 without a pause/.test(step('vent', 'read').story), 'the ventilated patient: columns 1 to 5, continuously');
ok(C.read(C.unit(step('vent', 'fault').unit), C.scene(step('vent', 'fault').scene)).meter === 7 && C.read(C.unit(step('vent', 'fault').unit), C.scene(Object.assign({}, step('vent', 'fault').scene, step('vent', 'fault').after.scene))).meter === 6, 'the loose connector: seven columns, and back down once it is pushed home');
ok(step('htx', 'chamber').scene.ml === 700 + 60 + 40 + 30 && /700 mL/.test(step('htx', 'chamber').story), 'the haemothorax: the chamber holds what the story counts');
ok(/140 mL/.test(step('htx', 'out').opts[0].say) && /70 kg/.test(step('htx', 'out').story) && 2 * 70 === 140, '2 mL/kg for 70 kg is 140 mL');
ok(step('effusion', 'cough').scene.ml === 1200 && step('effusion', 'cough').after.unit.clamp === true && C.read(C.unit(Object.assign({}, step('effusion', 'cough').unit, step('effusion', 'cough').after.unit)), C.scene(step('effusion', 'cough').scene)).danger.length === 0, 'the effusion: 1,200 mL, and the clamp that answers it is not a danger');
ok(214 + 285 === 499 && /499 trauma patients/.test(step('ssp', 'clamp').learn) && /2 of 214/.test(step('ssp', 'clamp').learn), 'the clamp cohort adds up');

/* ---------------------------------------------------------------- the page */
const T = C.topic, text = JSON.stringify(T.blocks.filter(b => !b.src)), cases = JSON.stringify(C.CASES, (k, v) => (typeof v === 'function' ? undefined : v));
ok(T.blocks.filter(b => b.widget).map(b => b.widget).join() === 'ctube_lab,ctube_unit', 'the page has the walk and the unit on its own');
ok(T.blocks.filter(b => b.src)[0].src.length === 16 && T.blocks.filter(b => b.src)[0].src.every(x => x.length > 40), 'sixteen sources, each written out');
ok(!/Pleur-?evac|Teleflex|Atrium|Oasis|Cactus/i.test(text) && !/Pleur-?evac|Teleflex|Atrium|Oasis|Cactus/i.test(cases), 'no maker is named outside the list of sources');
ok(/not from the papers themselves/.test(text), 'the page says which figures come from reviews');
ok(K.learnTopics.ctube_lab === T && K.short('ctube_lab') === 'Chest tube lab' && K.short('proc_ctube') === 'Chest tube', 'the page is in the procedures area under its short name');
const ids = K.HUBS.filter(x => x.key === 'pleura')[0].ids, gids = K.learnGroups.filter(g => g.key === 'pleura')[0].ids;
ok(ids.indexOf('ctube_lab') === ids.indexOf('proc_ctube') + 1 && gids.indexOf('ctube_lab') === gids.indexOf('proc_ctube') + 1 && ids.filter(x => x === 'ctube_lab').length === 1, 'after the chest tube page, once, in the hub and in the list');
ok(K.learnCount === Object.keys(K.learnTopics).length, 'the count of pages is kept');
eq(K.learnTopics.proc_ctube.blocks.filter(b => b.go)[0].go[0].slice(0, 2), ['ctube_lab', 'Chest tube lab'], 'the chest tube page points to the lab first');
ok(T.blocks.filter(b => b.go)[0].go.every(l => K.learnTopics[l[0]]), 'and the lab points back to pages that exist');
console.log('ctube', pass, 'passed,', fail, 'failed');
if (fail) process.exit(1);
