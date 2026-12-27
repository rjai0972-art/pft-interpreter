// v8.40: the words match the inputs. Every combination of grades in spirometry, lung volumes and diffusion is interpreted in
// each wording, alone and together, and the sentences are read back against the choices that produced them:
//   - nothing entered is called "not entered", and nothing is called normal, low or high that was graded otherwise;
//   - a grade of severity that is said is the one entered, and every graded reduction has its grade said somewhere;
//   - "normal lung volumes", "normal spirometry", "normal pulmonary function", "no air trapping" and "a normal TLC" are only
//     said when every index they cover agrees;
//   - no choice in these three sections leaves the report unchanged.
// Then the other inputs (quality, technique, hemoglobin, bronchodilator, loop, challenge, walk, exercise, gases) are set one at
// a time, in the setting where each applies, and each must change the report. The engine is loaded from dist (see helpers).
const { P } = require('./helpers');
let passes = 0, fails = 0; const ok = (c, m) => { if (c) passes++; else { fails++; if (fails <= 40) console.log('FAIL:', m); } };

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&');
const LOWS = { mild: 1, mod: 1, sev: 1, low: 1 };
const ALLN = ['FEV1/FVC', 'RV/TLC', 'FRC/TLC', 'DLCO/VA', 'FEV1', 'FVC', 'TLC', 'RV', 'FRC', 'DLCO', 'VA', 'KCO', 'ratio'];
const IDOF = { 'FEV1/FVC': 'ratio', ratio: 'ratio', FEV1: 'fev1', FVC: 'fvc', TLC: 'tlc', RV: 'rv', 'RV/TLC': 'rvtlc', FRC: 'frc', 'FRC/TLC': 'frctlc', DLCO: 'dlco', VA: 'va', KCO: 'kco', 'DLCO/VA': 'kco' };
const NM = '(?<![A-Za-z0-9/])(?:' + ALLN.map(esc).join('|') + ')(?![A-Za-z0-9/%])', LIST = '(' + NM + '(?:(?:,? and |, )' + NM + ')*)';
const names = (list) => list.match(new RegExp(NM, 'g')) || [];
function claims(txt, pre, post) {
  const out = []; let m; const a = new RegExp('(?:' + pre + ') ' + LIST, 'g'), b = new RegExp(LIST + ' (?:is |are |was |were |remains |remain )?(?:' + post + ')', 'g');
  while ((m = a.exec(txt))) names(m[1]).forEach(n => out.push(n));
  while ((m = b.exec(txt))) names(m[1]).forEach(n => out.push(n));
  return out;
}
/* every way the words can disagree with the grades; returns a list of plain-language complaints */
function check(vals, txt) {
  const bad = [], seen = {}, say = (t) => { if (!seen[t]) { seen[t] = 1; bad.push(t); } };
  Object.keys(vals).forEach(id => { const c = vals[id]; ALLN.filter(n => IDOF[n] === id && n !== 'ratio').forEach(n => {
    const solo = '(?<![A-Za-z0-9/])' + esc(n) + '(?![A-Za-z0-9/%])';
    if (c !== 'nm' && new RegExp(solo + ' (?:was |were |is |are )?not (?:entered|reported|given|available|measured)', 'i').test(txt)) say(n + ' entered (' + c + ') but called not entered'); }); });
  const cmp = (list, what, okFn) => list.forEach(n => { const id = IDOF[n]; if (vals[id] === undefined) return; if (!okFn(vals[id])) say(n + ' called ' + what + ' but graded ' + vals[id]); });
  cmp(claims(txt, 'normal|Normal|preserved', 'normal(?! but)\\b|within normal limits|preserved'), 'normal', c => c === 'wnl' || c === 'bl');
  cmp(claims(txt, 'reduced|Reduced|decreased|[Rr]eduction in(?: the)?|\\ba low|\\bLow', 'reduced|decreased|low\\b|below the LLN'), 'low', c => !!LOWS[c]);
  cmp(claims(txt, 'increased|Increased|elevated|Elevated|\\ba high|\\bHigh|raised', 'increased|elevated|high\\b|raised|above the ULN'), 'high', c => c === 'high');
  // whole-section claims
  const okN = (id) => vals[id] === undefined || vals[id] === 'nm' || vals[id] === 'wnl' || vals[id] === 'bl', notHigh = (id) => vals[id] === undefined || vals[id] !== 'high';
  if (/normal lung volumes|lung volumes are normal|normal spirometry and lung volumes|normal spirometry, lung volumes/i.test(txt)) ['tlc', 'rv', 'rvtlc', 'frc', 'frctlc'].forEach(id => { if (!okN(id)) say('"normal lung volumes" said but ' + id + ' graded ' + vals[id]); });
  if (/normal pulmonary function/i.test(txt)) Object.keys(vals).forEach(id => { if (!okN(id) && !(id === 'ratio' && vals[id] === 'high')) say('"normal pulmonary function" said but ' + id + ' graded ' + vals[id]); });
  if (/normal spirometry|spirometry is normal|spirometry and lung volumes are normal/i.test(txt)) {
    ['fev1', 'fvc'].forEach(id => { if (!okN(id)) say('"normal spirometry" said but ' + id + ' graded ' + vals[id]); });
    if (vals.ratio !== undefined && (vals.ratio === 'low' || vals.ratio === 'nm')) say('"normal spirometry" said but ratio graded ' + vals.ratio);
  }
  if (/no hyperinflation or air trapping|without hyperinflation or air trapping/i.test(txt)) ['tlc', 'rvtlc', 'frc', 'frctlc'].forEach(id => { if (!notHigh(id)) say('"no hyperinflation or air trapping" said but ' + id + ' graded high'); });
  if (/(?:^|[^a-z])no air trapping|without air trapping|there is no air trapping/i.test(txt) && vals.rvtlc !== undefined && (vals.rvtlc === 'high' || vals.rvtlc === 'nm')) say('"no air trapping" said but rvtlc graded ' + vals.rvtlc);
  if (/with a normal TLC|(?<![\/A-Za-z])TLC is normal|(?<![\/A-Za-z])TLC normal\b|(?<![\/A-Za-z] )normal TLC\b/.test(txt) && vals.tlc !== undefined && !okN('tlc')) say('"normal TLC" said but tlc graded ' + vals.tlc);
  if (/with a normal TLC|(?<![\/A-Za-z])TLC is normal|(?<![\/A-Za-z])TLC normal\b|(?<![\/A-Za-z] )normal TLC\b/.test(txt) && vals.tlc === 'nm') say('"normal TLC" said but tlc not entered');
  // severity
  const SV = { mild: 'mild', moderate: 'mod', severe: 'sev', mildly: 'mild', moderately: 'mod', severely: 'sev' }, got = {};
  const note = (n, w) => { const id = IDOF[n] || n; if (vals[id] === undefined) return; (got[id] = got[id] || {})[SV[w.toLowerCase()]] = 1; };
  let m; const t2 = txt.replace(/DIFFUSING CAPACITY: (Mildly|Moderately|Severely) reduced/g, 'DLCO $1 reduced').replace(/diffusi(?:ng|on) capacity/gi, 'DLCO').replace(/total lung capacity(?: \(TLC\))?/gi, 'TLC').replace(/\((mild|moderate|severe) impairment of gas transfer\)/gi, 'DLCO $1ly reduced');
  const r1 = new RegExp('(mild|moderate|severe) (?:reduction|decrease|impairment) in (?:the )?' + LIST, 'gi'), r2 = new RegExp('(mildly|moderately|severely) (?:reduced|decreased|impaired) ' + LIST, 'gi'),
    r3 = new RegExp(LIST + ' (?:is |are |was |were )?(mildly|moderately|severely) (?:reduced|decreased|impaired)', 'gi');
  while ((m = r1.exec(t2))) names(m[2]).forEach(n => note(n, m[1]));
  while ((m = r2.exec(t2))) names(m[2]).forEach(n => note(n, m[1]));
  while ((m = r3.exec(t2))) names(m[1]).forEach(n => note(n, m[2]));
  const r4 = /(mild|moderate|severe)(?:ly)? (?:obstructi|restricti)(ve|on)/gi;
  while ((m = r4.exec(t2))) { const w = m[0].toLowerCase(); if (/obstructi/.test(w) && vals.fev1 !== undefined && vals.ratio === 'low') note('fev1', m[1]); if (/restricti/.test(w) && vals.tlc !== undefined) note('tlc', m[1]); }
  Object.keys(vals).forEach(id => { const c = vals[id];
    if (!{ mild: 1, mod: 1, sev: 1 }[c]) { if (got[id]) say(id + ' given a severity (' + Object.keys(got[id]).join('/') + ') but graded ' + c); return; }
    const g = got[id] || {}; Object.keys(g).forEach(x => { if (x !== c) say(id + ' called ' + x + ' but graded ' + c); }); if (!g[c]) say(id + ' graded ' + c + ' but its severity is not stated'); });
  return bad;
}
const report = (st, style) => { st.settings.wording = style; const r = P.interpret(st); return r.sections.map(s => s.title + ': ' + s.lines.join(' ')).join(' | ') + ' || ' + r.impression.join(' '); };
const STYLES = ['std', 'min', 'full'];

// the checker catches what it is meant to catch (so a clean sweep means something)
ok(check({ tlc: 'high', rv: 'wnl', rvtlc: 'wnl' }, 'LUNG VOLUMES: Increased TLC; RV/TLC not entered, so large lungs and hyperinflation cannot be told apart.').some(b => /RV\/TLC entered \(wnl\) but called not entered/.test(b)), 'checker: "RV/TLC not entered" over an entered RV/TLC is caught (the report that started this)');
ok(check({ ratio: 'high', fev1: 'wnl', fvc: 'wnl' }, 'SPIROMETRY: Normal FVC, FEV1, and ratio.').some(b => /ratio called normal but graded high/.test(b)), 'checker: a ratio above the ULN called normal is caught');
ok(check({ ratio: 'wnl', fev1: 'mild', fvc: 'sev' }, 'Mild reduction in FEV1 and FVC with a normal FEV1/FVC.').some(b => /fvc called mild but graded sev/.test(b)), 'checker: one grade stretched over two indices is caught');
ok(check({ ratio: 'low', fev1: 'mod', fvc: 'sev' }, 'Moderate obstructive defect. The reduced FVC may represent air trapping.').some(b => /fvc graded sev but its severity is not stated/.test(b)), 'checker: a graded reduction with no grade said is caught');
ok(check({ tlc: 'wnl', frc: 'high' }, 'Lung volumes are normal; there is no evidence of a restrictive ventilatory defect.').some(b => /normal lung volumes/.test(b)), 'checker: "lung volumes are normal" over an increased FRC is caught');
ok(check({ ratio: 'wnl', fev1: 'wnl', fvc: 'high', tlc: 'high' }, 'There is no evidence of an obstructive ventilatory defect with a normal TLC.').some(b => /normal TLC/.test(b)), 'checker: "a normal TLC" over an increased TLC is caught');
ok(check({ tlc: 'wnl', rvtlc: 'wnl', frc: 'wnl' }, 'LUNG VOLUMES: TLC and RV/TLC within normal limits; FRC normal. || Normal lung volumes.').length === 0, 'checker: a correct report passes');

// 1. each section alone: every combination, every wording, and no choice that changes nothing
const GRID = {
  spiro: { ratio: ['nm', 'wnl', 'bl', 'low', 'high'], fev1: ['nm', 'wnl', 'bl', 'mild', 'mod', 'sev'], fvc: ['nm', 'wnl', 'bl', 'mild', 'mod', 'sev', 'high'] },
  vol: { tlc: ['nm', 'wnl', 'bl', 'mild', 'mod', 'sev', 'high'], rv: ['nm', 'wnl', 'low', 'high'], rvtlc: ['nm', 'wnl', 'low', 'high'], frc: ['nm', 'wnl', 'low', 'high'], frctlc: ['nm', 'wnl', 'low', 'high'] },
  dlco: { dlco: ['nm', 'wnl', 'bl', 'mild', 'mod', 'sev', 'high'], va: ['nm', 'wnl', 'low', 'high'], kco: ['nm', 'wnl', 'low', 'high'] }
};
Object.keys(GRID).forEach(mod => {
  const ids = Object.keys(GRID[mod]), flags = {}, dead = {}; let n = 0;
  const build = (vals, blank) => { const st = P.defaultState(); st.tests[mod] = true; ids.forEach(id => { st[mod][id] = { c: id === blank ? 'nm' : vals[id], z: '' }; }); return st; };
  const rec = (i, vals) => {
    if (i === ids.length) { n++;
      STYLES.forEach(style => { const txt = report(build(vals), style);
        check(vals, txt).forEach(b => { const k = style + ': ' + b; if (!flags[k]) flags[k] = JSON.stringify(vals) + ' => ' + txt.slice(0, 260); });
        ids.forEach(id => { if (vals[id] === 'nm') return; if (report(build(vals, id), style) === txt) { const k = style + ': ' + id + '=' + vals[id]; if (!dead[k]) dead[k] = JSON.stringify(vals); }
          /* "near the LLN" must read differently from a plain normal */
          if (vals[id] === 'bl') { const st2 = build(vals); st2[mod][id] = { c: 'wnl', z: '' }; if (report(st2, style) === txt) { const k = style + ': ' + id + '=near reads as normal'; if (!dead[k]) dead[k] = JSON.stringify(vals); } } }); });
      return; }
    GRID[mod][ids[i]].forEach(c => { vals[ids[i]] = c; rec(i + 1, vals); });
  };
  rec(0, {});
  const fk = Object.keys(flags), dk = Object.keys(dead);
  ok(fk.length === 0, mod + ': the words match the grades in all ' + n + ' combinations and three wordings' + (fk.length ? ' — ' + fk.length + ' kinds of mismatch, e.g. ' + fk[0] + ' :: ' + flags[fk[0]] : ''));
  ok(dk.length === 0, mod + ': every choice changes the report' + (dk.length ? ' — ' + dk.length + ' that do not, e.g. ' + dk[0] + ' in ' + dead[dk[0]] : ''));
});

// 2. the three sections together (the impression joins them): 49,152 combinations in the two wordings in daily use
(() => {
  const G = { spiro: { ratio: ['nm', 'wnl', 'low', 'high'], fev1: ['wnl', 'mild', 'sev'], fvc: ['wnl', 'mild', 'sev', 'high'] },
    vol: { tlc: ['nm', 'wnl', 'mod', 'high'], rv: ['nm', 'high'], rvtlc: ['nm', 'wnl', 'low', 'high'], frc: ['nm', 'high'] },
    dlco: { dlco: ['nm', 'wnl', 'mild', 'high'], va: ['nm', 'low'], kco: ['nm', 'high'] } };
  const flat = []; Object.keys(G).forEach(mod => Object.keys(G[mod]).forEach(id => flat.push([mod, id, G[mod][id]])));
  const flags = {}; let n = 0;
  const rec = (i, vals) => {
    if (i === flat.length) { n++;
      ['std', 'min'].forEach(style => { const st = P.defaultState(); st.tests.spiro = true; st.tests.vol = Object.keys(G.vol).some(id => vals[id] !== 'nm'); st.tests.dlco = Object.keys(G.dlco).some(id => vals[id] !== 'nm');
        flat.forEach(x => { st[x[0]][x[1]] = { c: vals[x[1]], z: '' }; });
        const txt = report(st, style); check(vals, txt).forEach(b => { const k = style + ': ' + b; if (!flags[k]) flags[k] = JSON.stringify(vals) + ' => ' + txt.slice(0, 300); }); });
      return; }
    flat[i][2].forEach(c => { vals[flat[i][1]] = c; rec(i + 1, vals); });
  };
  rec(0, {});
  const fk = Object.keys(flags);
  ok(fk.length === 0, 'together: spirometry, lung volumes and diffusion agree with the grades in all ' + n + ' combinations' + (fk.length ? ' — ' + fk.length + ' kinds of mismatch, e.g. ' + fk[0] + ' :: ' + flags[fk[0]] : ''));
})();

// 3. the report that started this, and its neighbours, word for word
const mk = (on, set, style) => { const st = P.defaultState(); on.forEach(k => { st.tests[k] = true; }); Object.keys(set).forEach(k => { const [m, id] = k.split('.'); const cur = st[m][id]; st[m][id] = cur && typeof cur === 'object' && 'c' in cur ? { c: set[k], z: '' } : set[k]; }); return report(st, style || 'min'); };
let t = mk(['vol'], { 'vol.tlc': 'high', 'vol.rv': 'wnl', 'vol.rvtlc': 'wnl' });
ok(/Increased TLC with a normal RV\/TLC \(no air trapping; favors large lungs\); FRC not entered; RV normal\./.test(t) && !/RV\/TLC not entered/.test(t), 'TLC high, RV and RV/TLC normal: the report names the normal RV/TLC and says only FRC is missing');
t = mk(['vol'], { 'vol.tlc': 'high' });
ok(/Increased TLC; RV\/TLC not entered, so large lungs and hyperinflation cannot be told apart/.test(t), 'TLC high alone: RV/TLC is the missing piece, and the report says so');
t = mk(['vol'], { 'vol.tlc': 'high', 'vol.rvtlc': 'low', 'vol.frc': 'wnl' });
ok(/Increased TLC with a low RV\/TLC and a normal FRC \(large lungs rather than hyperinflation\)/.test(t), 'a low RV/TLC is called low, not normal');
t = mk(['vol'], { 'vol.tlc': 'high', 'vol.frc': 'high' });
ok(/Hyperinflation \(TLC above the ULN with an increased FRC\); RV\/TLC not entered/.test(t), 'TLC and FRC high: hyperinflation, with the missing RV/TLC named');
t = mk(['vol'], { 'vol.tlc': 'wnl', 'vol.frc': 'high' });
ok(!/Normal lung volumes|Lung volumes are normal/.test(t) && /FRC increased/.test(t), 'a normal TLC with an increased FRC is not "normal lung volumes"');
t = mk(['vol'], { 'vol.rvtlc': 'high' }, 'std');
ok(/RV\/TLC is elevated, which indicates air trapping/.test(t) && !/No hyperinflation or air trapping/.test(t), 'an elevated RV/TLC without a TLC is air trapping, never "no air trapping"');
t = mk(['spiro'], { 'spiro.ratio': 'high', 'spiro.fev1': 'wnl', 'spiro.fvc': 'wnl' }, 'std');
ok(/Normal FVC and FEV1 with a ratio above the ULN/.test(t) && /FEV1\/FVC is above the ULN, which by itself is not classed as abnormal/.test(t), 'a ratio above the ULN is said as such in the section and the impression');
t = mk(['spiro'], { 'spiro.ratio': 'wnl', 'spiro.fev1': 'mild', 'spiro.fvc': 'sev' });
ok(/Mild reduction in FEV1 and severe reduction in FVC with a normal FEV1\/FVC/.test(t), 'FEV1 and FVC each keep their own grade in the impression');
t = mk(['spiro'], { 'spiro.fef': 'low' });
ok(/FEV1\/FVC not entered; obstruction cannot be assessed/.test(t) && /FEF25–75% reduced/.test(t) && !/No obstruction/.test(t), 'FEF25–75% alone: said, and never read as "no obstruction"');
t = mk(['spiro', 'vol'], { 'spiro.ratio': 'low', 'spiro.fev1': 'mod', 'spiro.fvc': 'wnl', 'vol.tlc': 'high' });
ok(/Moderate obstructive defect with an increased TLC/.test(t) && !/normal lung volumes/.test(t), 'obstruction with an increased TLC is not "with normal lung volumes"');
t = mk(['dlco'], { 'dlco.dlco': 'mild', 'dlco.va': 'high', 'dlco.kco': 'low' });
ok(/KCO reduced with an increased VA/.test(t) && !/a normal VA/.test(t), 'an increased VA is not called a normal VA');
t = mk(['dlco'], { 'dlco.dlco': 'wnl' });
ok(/DLCO normal\./.test(t), 'a normal DLCO on its own has an impression');

// 4. the other inputs, one at a time where each applies: each must change the report
const one = (on, baseSet, set, label, style) => { const a = mk(on, baseSet, style), b = mk(on, Object.assign({}, baseSet, set), style); ok(a !== b, label + ' changes the report (' + (style || 'min') + ')'); return b; };
['min', 'std'].forEach(style => {
  const SP = { 'spiro.ratio': 'low', 'spiro.fev1': 'mod', 'spiro.fvc': 'wnl' };
  ['low', 'wnl', 'high'].forEach(c => one(['spiro'], SP, { 'spiro.fef': c }, 'FEF25–75% ' + c, style));
  one(['spiro'], { 'spiro.ratio': 'wnl', 'spiro.fev1': 'mild', 'spiro.fvc': 'sev' }, { 'spiro.effort': 'poor' }, 'spirometry effort', style);
  ['wnl', 'mild', 'high'].forEach(c => one(['vol'], { 'vol.tlc': 'wnl' }, { 'vol.svc': c }, 'SVC ' + c, style));
  ['low', 'wnl', 'high'].forEach(c => { one(['vol'], { 'vol.tlc': 'wnl' }, { 'vol.erv': c }, 'ERV ' + c, style); one(['vol'], { 'vol.tlc': 'wnl' }, { 'vol.ic': c }, 'IC ' + c, style); });
  ['pleth', 'n2', 'he', 'sb'].forEach(c => one(['vol'], { 'vol.tlc': 'wnl' }, { 'vol.method': c }, 'lung-volume technique ' + c, style));
  ['limited', 'inv'].forEach(c => { one(['vol'], { 'vol.tlc': 'wnl' }, { 'vol.qc': c }, 'lung-volume quality ' + c, style); one(['dlco'], { 'dlco.dlco': 'mild' }, { 'dlco.qc': c }, 'DLCO quality ' + c, style); });
  const DL = { 'dlco.dlco': 'mild' };
  ['un', 'adj'].forEach(c => one(['dlco'], DL, { 'dlco.basis': c }, 'DLCO reported as ' + c, style));
  ['low', 'nl', 'high'].forEach(c => one(['dlco'], Object.assign({ 'dlco.basis': 'un' }, DL), { 'dlco.hbcat': c }, 'hemoglobin ' + c, style));
  ['wnl', 'mild'].forEach(c => one(['dlco'], Object.assign({ 'dlco.basis': 'un' }, DL), { 'dlco.dlco_adj': c }, 'Hb-corrected DLCO ' + c, style));
  ['ok', 'low'].forEach(c => one(['dlco'], DL, { 'dlco.vatlc': c }, 'VA/TLC ' + c, style));
  one(['dlco'], DL, { 'dlco.cohbcat': 'hi' }, 'carboxyhemoglobin high', style);
  one(['dlco'], DL, { 'dlco.single': 'one' }, 'a single DLCO maneuver', style);
  ['none', 'fev1', 'fvc', 'both', 'ind'].forEach(c => one(['spiro', 'bd'], SP, { 'bd.resp': c }, 'bronchodilator response ' + c, style));
  ['wnl', 'low', 'high'].forEach(c => one(['spiro', 'bd'], Object.assign({ 'bd.resp': 'none' }, SP), { 'bd.post_ratio': c }, 'post-bronchodilator ratio ' + c, style));
  ['wnl', 'mild', 'sev'].forEach(c => one(['spiro', 'bd'], Object.assign({ 'bd.resp': 'none' }, SP), { 'bd.post_fev1': c }, 'post-bronchodilator FEV1 ' + c, style));
  one(['spiro', 'bd'], Object.assign({ 'bd.resp': 'none' }, SP), { 'bd.agent': 'albuterol 400 mcg' }, 'bronchodilator given', style);
  one(['spiro', 'bd'], Object.assign({ 'bd.resp': 'none' }, SP), { 'bd.held': 'n' }, 'home bronchodilators not held', style);
  ['limited', 'inv'].forEach(c => one(['spiro', 'bd'], Object.assign({ 'bd.resp': 'none' }, SP), { 'bd.qc': c }, 'post-bronchodilator quality ' + c, style));
  ['normal', 'concave', 'sevobs', 'convex', 'effort', 'slow', 'weak', 'expflat', 'inspflat', 'bothflat', 'saw', 'unilat', 'cough', 'early'].forEach(c => one(['fvl'], {}, { 'fvl.loop': c }, 'loop shape ' + c, style));
  one(['fvl'], { 'fvl.loop': 'expflat' }, { 'fvl.loop_repro': true }, 'loop flattening reproducible', style);
  ['hi', 'ok'].forEach(c => one(['fvl'], {}, { 'fvl.fevpef': c }, 'FEV1/PEF ' + c, style));
  ['lt', 'eq', 'gt'].forEach(c => one(['fvl'], {}, { 'fvl.fifratio': c }, 'FIF50/FEF50 ' + c, style));
  ['wnl', 'high'].forEach(c => { one(['raw'], {}, { 'raw.raw': c }, 'Raw ' + c, style); one(['osc'], {}, { 'osc.r5': c }, 'R5 ' + c, style); });
  ['imp', 'none'].forEach(c => one(['raw'], { 'raw.raw': 'high' }, { 'raw.bd': c }, 'resistance after bronchodilator ' + c, style));
  ['pos', 'neg'].forEach(c => one(['osc'], { 'osc.r5': 'high' }, { 'osc.bdr': c }, 'oscillometry bronchodilator response ' + c, style));
  ['wnl', 'low'].forEach(c => ['mip', 'mep', 'snip'].forEach(k => one(['mip'], {}, { ['mip.' + k]: c }, k.toUpperCase() + ' ' + c, style)));
  ['low', 'wnl', 'high'].forEach(c => one(['mip'], {}, { 'mip.p01': c }, 'P0.1 ' + c, style));
  ['ok', 'low', 'vlow'].forEach(c => one(['mip'], {}, { 'mip.cpfcat': c }, 'cough peak flow ' + c, style));
  ['poor', 'bulbar', 'inv'].forEach(c => one(['mip'], { 'mip.mip': 'low' }, { 'mip.effort': c }, 'pressure effort ' + c, style));
  ['lt10', 'b10_20', 'b20_30', 'ge30'].forEach(c => one(['post'], {}, { 'post.fall': c }, 'supine fall ' + c, style));
  one(['post'], { 'post.fall': 'b20_30' }, { 'post.which': 'svc' }, 'supine fall measured as SVC', style);
  ['no', 'yes'].forEach(c => one(['post'], {}, { 'post.orthodeox': c }, 'orthodeoxia ' + c, style));
  ['orthop', 'platyp', 'limited'].forEach(k => one(['post'], {}, { ['post.' + k]: true }, 'positional ' + k, style));
  ['low', 'int', 'high'].forEach(c => one(['feno'], {}, { 'feno.band': c }, 'FeNO ' + c, style));
  ['y', 'n'].forEach(c => one(['feno'], { 'feno.band': 'high' }, { 'feno.ics': c }, 'FeNO on corticosteroids ' + c, style));
  one(['feno'], { 'feno.band': 'high' }, { 'feno.confound': true }, 'FeNO confounder', style);
  const MC = { 'bronch.type': 'mch', 'bronch.mch_cat': 'mild' };
  ['neg', 'bl', 'mild', 'mod', 'marked'].forEach(c => one(['bronch'], { 'bronch.type': 'mch' }, { 'bronch.mch_cat': c }, 'methacholine category ' + c, style));
  ['ok', 'low'].forEach(c => one(['bronch'], MC, { 'bronch.base_ok': c }, 'challenge baseline FEV1 ' + c, style));
  ['y', 'n'].forEach(c => { one(['bronch'], MC, { 'bronch.ics': c }, 'challenge corticosteroids ' + c, style); one(['bronch'], MC, { 'bronch.held': c }, 'challenge medications ' + c, style); one(['bronch'], MC, { 'bronch.complete': c }, 'challenge protocol ' + c, style); one(['bronch'], MC, { 'bronch.rev': c }, 'challenge reversal ' + c, style); });
  ['diluent', 'indet', 'mch_neg'].forEach(k => one(['bronch'], { 'bronch.type': 'mch' }, { ['bronch.' + k]: true }, 'challenge ' + k, style));
  ['pos', 'neg'].forEach(c => one(['bronch'], { 'bronch.type': 'man' }, { 'bronch.man_res': c }, 'mannitol ' + c, style));
  one(['bronch'], { 'bronch.type': 'man' }, { 'bronch.man_incr': true }, 'mannitol incremental fall', style);
  ['neg', 'mild', 'mod', 'sev', 'ind'].forEach(c => { one(['bronch'], { 'bronch.type': 'ex' }, { 'bronch.ex_res': c }, 'exercise challenge ' + c, style); one(['bronch'], { 'bronch.type': 'evh' }, { 'bronch.ex_res': c }, 'EVH ' + c, style); });
  ['mild', 'mod', 'sev'].forEach(c => { const b = one(['bronch'], { 'bronch.type': 'ex', 'bronch.ex_consec': true }, { 'bronch.ex_res': c }, 'exercise grade ' + c + ' with the two-time-points box ticked', style); ok(new RegExp({ mild: 'mild', mod: 'moderate', sev: 'severe' }[c] + ' bronchoconstriction').test(b), 'exercise grade ' + c + ' is kept when the two-time-points box is ticked (' + style + ')'); });
  ['wnl', 'low'].forEach(c => one(['sixmw'], {}, { 'sixmw.dist_cat': c }, 'walk distance ' + c, style));
  ['none', 'fall', 'le88'].forEach(c => one(['sixmw'], {}, { 'sixmw.desat': c }, 'walk desaturation ' + c, style));
  ['nl', 'abn'].forEach(c => one(['sixmw'], {}, { 'sixmw.hrr': c }, 'walk heart-rate recovery ' + c, style));
  one(['sixmw'], { 'sixmw.desat': 'le88' }, { 'sixmw.o2': 'o2' }, 'walk on oxygen', style);
  one(['sixmw'], { 'sixmw.dist_cat': 'low' }, { 'sixmw.stop': 'early' }, 'walk stopped early', style);
  ['cycle', 'tm'].forEach(c => one(['cpet'], { 'cpet.vo2_c': 'low' }, { 'cpet.mode': c }, 'exercise mode ' + c, style));
  ['max', 'sub'].forEach(c => one(['cpet'], { 'cpet.vo2_c': 'low' }, { 'cpet.effort': c }, 'exercise effort ' + c, style));
  ['dysp', 'leg', 'both', 'cp', 'ecg', 'bp', 'other'].forEach(c => one(['cpet'], { 'cpet.vo2_c': 'low' }, { 'cpet.stop': c }, 'exercise stopping reason ' + c, style));
  [['vo2_c', ['nl', 'low']], ['lt_c', ['nl', 'low']], ['rer_c', ['ok', 'lo']], ['hr_c', ['nl', 'low']], ['o2p_c', ['nl', 'low']], ['hrr_c', ['nl', 'abn']], ['vent_c', ['nl', 'low']], ['slope_c', ['nl', 'high']], ['petco2_c', ['nl', 'low']], ['desat_c', ['nl', 'abn']]]
    .forEach(x => x[1].forEach(c => one(['cpet'], {}, { ['cpet.' + x[0]]: c }, 'exercise ' + x[0] + ' ' + c, style)));
  [['ph_c', ['acid', 'nl', 'alk']], ['co2_c', ['hypo', 'nl', 'hyper']], ['hco3_c', ['lo', 'nl', 'hi']], ['o2_c', ['nl', 'mild', 'hyp']], ['aa_c', ['nl', 'wide']]].forEach(x => x[1].forEach(c => one(['gas'], {}, { ['gas.' + x[0]]: c }, 'blood gas ' + x[0] + ' ' + c, style)));
  one(['gas'], { 'gas.o2_c': 'hyp' }, { 'gas.fio2_c': 'o2' }, 'blood gas on oxygen', style);
});
// sentences that used to assume something that was not entered
t = mk(['cpet'], { 'cpet.slope_c': 'high' });
ok(!/despite preserved peak VO2/.test(t) && /peak VO2 was not entered/.test(t), 'exercise test: "despite preserved peak VO2" only when the peak VO2 was entered');
t = mk(['fvl'], { 'fvl.loop': 'concave' });
ok(!/with a normal FEV1\/FVC/.test(t) && /FEV1\/FVC was not entered/.test(t), 'curvilinear loop: "with a normal FEV1/FVC" only when the ratio was entered');
t = mk(['spiro', 'bd'], { 'spiro.ratio': 'low', 'spiro.fev1': 'mod', 'spiro.fvc': 'wnl', 'bd.resp': 'both' });
ok(!/\( of predicted/.test(t) && /Significant bronchodilator response in FEV1 and FVC \(ERS\/ATS 2022\)/.test(t), 'bronchodilator response in both: no empty "( of predicted" bracket');
t = mk(['vol'], { 'vol.tlc': 'mild', 'vol.rvtlc': 'high' }, 'std');
ok(!/with a normal FEV1\/FVC/.test(t) && /RV\/TLC is elevated \(complex restriction\)/.test(t), 'complex restriction: no "normal FEV1/FVC" when spirometry was not entered');
t = mk(['fvl'], { 'fvl.fevpef': 'ok' });
ok(/FEV1\/PEF is 8 mL\/L\/min or less/.test(t) && !/incomplete/.test(t), 'FEV1/PEF at or below 8 is said, not "values incomplete"');

console.log('phrases ' + passes + ' passed, ' + fails + ' failed'); process.exit(fails ? 1 : 0);
