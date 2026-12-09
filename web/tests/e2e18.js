// v8.15 in the browser: Scores & calculators. The second banner on the home page, the directory and its filter, every
// calculator page, one calculator of each input style driven by hand, and the acid-base analyser: its examples, the map, the
// acute-to-chronic scale, the causes it promotes, typed values, errors, and the phone layout in the dark theme.
// Only failures print.
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const path = require('path');
const FILE = 'file://' + path.resolve(__dirname, '..', 'dist', 'PulmCritDaddy_standalone.html');
let fails = 0, passes = 0;
const ok = (c, m) => { if (c) passes++; else { fails++; console.log('FAIL:', m); } };
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const ctx = await browser.newContext({ viewport: { width: 1380, height: 1000 }, colorScheme: 'light' });
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
  const mk = (pg) => ({ txt: (sel) => pg.$eval(sel, e => e.textContent), count: (sel) => pg.locator(sel).count(), attr: (sel, a) => pg.getAttribute(sel, a),
    over: () => pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
    go: async (t) => { await pg.evaluate((x) => window.__pft.setMode('learn', { topic: x }), t); await pg.waitForSelector('.learn-body[data-topic="' + t + '"]'); await pg.waitForTimeout(60); },
    home: async () => { await pg.evaluate(() => window.__pft.setMode('home')); await pg.waitForSelector('[data-home]'); },
    type: async (sel, v) => { await pg.fill(sel, v); await pg.waitForTimeout(40); },
    click: async (sel) => { await pg.click(sel); await pg.waitForTimeout(50); } });
  const D = mk(page);
  await page.goto(FILE); await page.waitForSelector('[data-home]');
  const INFO = await page.evaluate(() => ({ order: window.PFT_CALC.ORDER, topics: Object.keys(window.PFT_CALC.topics), titles: window.PFT_CALC.ORDER.map(id => window.PFT_CALC.DEF[id].title), ex: window.PFT_ACID.EXAMPLES.map(x => x.id) }));
  ok(INFO.order.length === 39 && INFO.topics.length === 41 && INFO.ex.length === 9, 'the page carries 39 calculators, 41 pages and 9 worked gases');

  // ================================================================ the last step of each side: Numbers
  const side = async (pg, sid) => { await pg.evaluate((s) => window.__pft.setMode('side', { side: s }), sid); await pg.waitForSelector('.side[data-side="' + sid + '"]'); };
  const links = (sid) => page.$$eval('[data-door="' + sid + '"] [data-door-step="numbers"] [data-door-link]', x => x.map(e => e.getAttribute('data-door-link')).join());
  ok(await links('pulm') === 'calc_acid,calc' && await links('cc') === 'calc_acid,calc' && await D.txt('[data-door="cc"] [data-door-link="calc"] .dl-n') === '39', 'home: both sides end on Numbers, with the analyser and the 39 scores');
  await side(page, 'pulm');
  const geo = await page.evaluate(() => { const q = (id) => { const e = document.querySelector('[data-home-tile="' + id + '"]'), r = e.getBoundingClientRect(), cs = getComputedStyle(e); return { w: r.width, g: e.parentNode.getBoundingClientRect().width, bg: cs.backgroundColor, fg: getComputedStyle(e.querySelector('h3')).color }; }; return { a: q('interpret'), b: q('calc'), last: [...document.querySelectorAll('[data-side-step]')].pop().getAttribute('data-side-step') }; });
  ok(Math.abs(geo.b.w - geo.b.g) < 1 && geo.last === 'numbers' && await D.count('[data-side-step="numbers"] [data-home-tile]') === 1, 'on a side page it is a full-width banner on the last step');
  ok(geo.b.bg !== geo.a.bg && geo.b.bg !== geo.b.fg && geo.b.bg === 'rgb(51, 63, 72)', 'in charcoal, not the interpreter’s orange (' + geo.b.bg + ')');
  ok((await D.txt('[data-home-tile="calc"] h3')) === 'Scores & calculators' && /39 scores/.test(await D.txt('[data-home-tile="calc"] .ht-sub')) && await D.count('[data-home-tile="calc"] .ht-link') === 4, 'titled, described, with four shortcuts');
  await side(page, 'cc'); await D.click('[data-home-tile="calc"] [data-home-link="calc_meld"]'); ok(await D.count('.learn-body[data-topic="calc_meld"]') === 1, 'a shortcut opens its calculator');
  await side(page, 'cc'); await D.click('[data-home-tile="calc"] h3'); ok(await D.count('.learn-body[data-topic="calc_start"]') === 1, 'the banner opens the directory');
  ok(await page.$eval('#learn-cat', e => e.value) === 'calc' && (await page.$$eval('#learn-nav .ln-group', a => a.map(g => g.querySelectorAll('.ln-btn').length).join())) === '1,1,4,6,8,10,4,7', 'Learn lists the area in eight groups');
  await D.home();
  const hit = async (q, t) => { await D.type('#home-search', q); return await D.count('[data-home-hit="' + t + '"]'); };
  ok(await hit('MELD', 'calc_meld') === 1 && await hit('Child-Pugh', 'calc_child') === 1 && await hit('delta-delta', 'calc_acid') === 1 && await hit('CHA2DS2', 'calc_chads') === 1 && await hit('Blood in the ventricles', 'calc_ich') === 1, 'home search finds calculators by name, by a term on the page and by a field label');
  await D.type('#home-search', '');
  await D.click('[data-home-lab="calc_acid"]'); ok(await D.count('.learn-body[data-topic="calc_acid"] [data-ab]') === 1, 'the analyser is among the labs on the home page'); await D.home();

  // ================================================================ the directory
  await D.go('calc_start');
  ok(await D.count('[data-ck-dir] [data-ck-go]') === 40 && await D.attr('[data-ck-dir]', 'data-ck-shown') === '40' && await D.count('[data-ck-dir] .pr-dir-g') === 7, 'the directory lists the analyser and 39 calculators in seven sections');
  await D.type('[data-ck-q]', 'sodium'); const vis = await page.$$eval('[data-ck-dir] [data-ck-go]', a => a.filter(e => !e.hidden).map(e => e.getAttribute('data-ck-go')));
  ok(vis.length >= 3 && vis.indexOf('calc_nainf') >= 0 && vis.indexOf('calc_fena') >= 0 && vis.indexOf('calc_gcs') < 0 && await D.attr('[data-ck-dir]', 'data-ck-shown') === String(vis.length), 'typing filters the rows (' + vis.length + ' for sodium)');
  ok(await page.$$eval('[data-ck-dir] .pr-dir-g', a => a.filter(e => !e.hidden).every(s => [...s.querySelectorAll('[data-ck-go]')].some(r => !r.hidden))), 'and hides sections left empty');
  await D.type('[data-ck-q]', 'pulmonary embolism'); ok((await page.$$eval('[data-ck-dir] [data-ck-go]', a => a.filter(e => !e.hidden).length)) >= 3, 'two words must both match');
  await D.type('[data-ck-q]', 'zzzz'); ok(await D.attr('[data-ck-dir]', 'data-ck-shown') === '0' && await page.$eval('[data-ck-dir] .ck-none', e => !e.hidden), 'nothing found says so');
  await D.type('[data-ck-q]', ''); ok(await D.attr('[data-ck-dir]', 'data-ck-shown') === '40' && await page.$eval('[data-ck-dir] .ck-none', e => e.hidden), 'clearing restores the list');
  await D.click('[data-ck-go="calc_sofa"]'); ok(await D.count('.learn-body[data-topic="calc_sofa"] [data-ck="sofa"]') === 1, 'a row opens its page');

  // ================================================================ every page
  let bad = [];
  for (let i = 0; i < INFO.order.length; i++) { const id = INFO.order[i]; await D.go('calc_' + id);
    const r = await page.evaluate((id) => { const f = document.querySelector('[data-ck="' + id + '"]'), o = f && f.querySelector('[data-ck-out]'); return { h: document.querySelector('.step-head h2').textContent, st: o && o.getAttribute('data-state'), n: f ? f.querySelectorAll('[data-ck-in], [data-ck-b], [data-ck-s], [data-ck-seg]').length : 0, tbl: document.querySelectorAll('.learn-body .edu-tbl').length, ex: !!(f && f.querySelector('[data-ck-ex]')) }; }, id);
    if (r.h !== INFO.titles[i] || !r.st || r.n < 2 || r.tbl !== 2 || await D.over() > 0) bad.push(id + ':' + JSON.stringify(r));
    if (r.ex) { await D.click('[data-ck-ex]'); const s = await page.evaluate(() => { const o = document.querySelector('[data-ck-out]'); return { st: o.getAttribute('data-state'), v: o.getAttribute('data-val'), band: (o.querySelector('.ck-band') || {}).textContent, t: o.textContent }; });
      if (s.st !== 'ok' || !isFinite(+s.v) || !s.band || /NaN|undefined/.test(s.t)) bad.push(id + ' example:' + JSON.stringify(s).slice(0, 120)); } }
  ok(bad.length === 0, 'all 39 pages render their tool, two tables and a working example without overflow: ' + bad.slice(0, 3).join(' | '));

  // ================================================================ numbers: MELD
  await D.go('calc_meld'); await D.click('[data-ck-clear]');
  ok(await D.attr('[data-ck-out]', 'data-state') === 'need' && /bilirubin, INR, creatinine and sodium/.test(await D.txt('[data-ck-out]')), 'blank: it asks for the four numbers it needs, in words');
  await D.type('[data-ck-in="bili"]', '3.2'); await D.type('[data-ck-in="inr"]', '1.8'); await D.type('[data-ck-in="cr"]', '1.4');
  ok(await D.attr('[data-ck-out]', 'data-state') === 'need' && /Enter sodium\./.test(await D.txt('[data-ck-out]')), 'three in: it asks for the last');
  await D.type('[data-ck-in="na"]', '131');
  ok(await D.attr('[data-ck-out]', 'data-val') === '25' && await D.attr('[data-ck-out]', 'data-cls') === 'v2' && (await D.txt('[data-ck-out] .ck-val b')) === '25' && /needs albumin/.test(await D.txt('[data-ck-out] .ck-rows')), 'typed in: MELD-Na 25, and MELD 3.0 waiting for albumin');
  await D.type('[data-ck-in="alb"]', '2.8'); await D.click('[data-ck-seg="sex"] [data-ck-o="f"]');
  ok(/MELD 3\.026/.test((await D.txt('[data-ck-out] .ck-rows')).replace(/\s/g, '').replace('MELD3.0', 'MELD 3.0')) && await D.attr('[data-ck-seg="sex"] [data-ck-o="f"]', 'aria-checked') === 'true', 'albumin and sex complete MELD 3.0 at 26');
  await D.type('[data-ck-in="na"]', '137'); ok(await D.attr('[data-ck-out]', 'data-val') === '21', 'a normal sodium brings it back to the MELD of 21');
  await D.click('[data-ck-b="dial"]'); ok(await D.attr('[data-ck-b="dial"]', 'aria-pressed') === 'true' && +(await D.attr('[data-ck-out]', 'data-val')) > 21, 'ticking dialysis raises it');
  await D.type('[data-ck-in="inr"]', '99'); ok(await D.attr('[data-ck-out]', 'data-state') === 'error' && /INR between 0.5 and 15/.test(await D.txt('[data-ck-out]')), 'an impossible value is refused with the range');
  await D.type('[data-ck-in="inr"]', '1.8'); await D.go('calc_child'); await D.go('calc_meld');
  ok(await page.$eval('[data-ck-in="bili"]', e => e.value) === '3.2' && await D.attr('[data-ck-b="dial"]', 'aria-pressed') === 'true', 'what was typed is still there after visiting another page');
  await D.click('[data-ck-clear]'); ok(await page.$eval('[data-ck-in="bili"]', e => e.value) === '' && await D.attr('[data-ck-out]', 'data-state') === 'need', 'Clear empties it');
  await page.reload(); await page.waitForSelector('[data-home]'); await D.go('calc_child'); ok(await page.$eval('[data-ck-in="bili"]', e => e.value) === '', 'and nothing survives a reload');

  // ================================================================ ticks and pickers: CHA2DS2-VASc, GCS, 4Ts
  await D.go('calc_chads');
  ok(await D.attr('[data-ck-out]', 'data-val') === '0' && await D.count('[data-ck-b]') === 5 && await D.count('[data-ck-seg]') === 2, 'a tick-list scores zero until something is ticked');
  await D.click('[data-ck-b="str"]'); await D.click('[data-ck-b="htn"]'); await D.click('[data-ck-seg="age"] [data-ck-o="2"]');
  ok(await D.attr('[data-ck-out]', 'data-val') === '5' && (await D.txt('[data-ck-out] .ck-band')) === 'Anticoagulate' && /\+2/.test(await D.txt('[data-ck-b="str"]')), 'stroke, hypertension and age over 75 make 5; each tick shows its points');
  await D.click('[data-ck-b="str"]'); ok(await D.attr('[data-ck-out]', 'data-val') === '3' && await D.attr('[data-ck-b="str"]', 'aria-pressed') === 'false', 'un-ticking takes them back');
  await D.go('calc_gcs'); ok(await D.attr('[data-ck-out]', 'data-val') === '15' && await D.count('[data-ck-s]') === 3, 'the coma scale starts at 15');
  await page.selectOption('[data-ck-s="e"]', '2'); await page.selectOption('[data-ck-s="v"]', '2'); await page.selectOption('[data-ck-s="m"]', '4'); await page.waitForTimeout(40);
  ok(await D.attr('[data-ck-out]', 'data-val') === '8' && /E2 V2 M4/.test(await D.txt('[data-ck-out]')), 'three pickers give E2 V2 M4 = 8');
  await D.go('calc_fourt'); ok(await D.attr('[data-ck-out]', 'data-val') === '0' && (await D.txt('[data-ck-out] .ck-band')) === 'Low', 'the 4Ts start from the low-scoring options');
  await D.go('calc_ascvd'); await D.click('[data-ck-ex]'); const base = +(await D.attr('[data-ck-out]', 'data-val')); await D.click('[data-ck-b="smoke"]'); const smoke = +(await D.attr('[data-ck-out]', 'data-val')); await page.selectOption('[data-ck-s="race"]', 'b'); await page.waitForTimeout(40);
  ok(base === 11.3 && smoke > base && +(await D.attr('[data-ck-out]', 'data-val')) !== smoke && (await D.txt('[data-ck-out] .ck-val span')) === '%', 'ASCVD: the example is 11.3%, smoking raises it, race changes the equation');
  await D.type('[data-ck-in="age"]', '85'); ok(await D.attr('[data-ck-out]', 'data-state') === 'error', 'and it refuses an age it was not built for');
  await D.go('calc_perc'); ok(await D.count('[data-ck-ex]') === 0 && await D.count('[data-ck-clear]') === 1 && await D.attr('[data-ck-out]', 'data-cls') === 'v0', 'a rule with nothing to fill in has no Example button');
  ok(await page.$eval('.ck-list', e => getComputedStyle(e).gridTemplateColumns.split(' ').length) === 2, 'long tick-lists run in two columns on a wide screen');

  // ================================================================ the acid-base analyser
  await D.go('calc_acid');
  ok(await D.attr('[data-ab-out]', 'data-state') === 'need' && await D.count('[data-ab-in]') === 17 && await D.count('[data-ab-g]') === 5 && await D.count('[data-ab-ex]') === 9, 'the analyser opens empty: seventeen inputs in five groups and nine examples');
  const EXP = { dka: 'hagma,malk', sepsis: 'hagma', copd: 'racid', opioid: 'racid', asa: 'ralk,hagma', diarrhoea: 'nagma', vomit: 'malk', methanol: 'hagma', arrest: 'hagma,racid' };
  const got = {}; for (const id of INFO.ex) { await D.click('[data-ab-ex="' + id + '"]'); got[id] = await page.evaluate(() => { const o = document.querySelector('[data-ab-out]'); return { ids: o.getAttribute('data-ab-ids'), st: o.getAttribute('data-state'), steps: [...o.querySelectorAll('[data-ab-step]')].map(e => e.getAttribute('data-ab-step')).join(), hits: o.querySelectorAll('.ab-item.hit').length, pt: (o.querySelector('[data-ab-pt]') || { getAttribute: () => '' }).getAttribute('data-ab-pt'), scale: o.querySelectorAll('[data-ab-scale]').length, causes: o.querySelectorAll('[data-ab-cause]').length, t: o.textContent, pressed: document.querySelectorAll('[data-ab-ex][aria-pressed="true"]').length }; }); }
  ok(INFO.ex.every(id => got[id].st === 'ok' && got[id].ids === EXP[id]), 'each example reads as expected: ' + INFO.ex.filter(id => got[id].ids !== EXP[id]).map(id => id + '=' + got[id].ids).join());
  ok(INFO.ex.every(id => got[id].pressed === 1 && got[id].causes === EXP[id].split(',').length && !/NaN|undefined/.test(got[id].t)), 'with one chip lit, a causes card for each disorder and no stray NaN');
  ok(got.dka.steps === 'check,primary,comp,ag,dd' && got.methanol.steps === 'check,primary,comp,ag,dd,osm' && got.diarrhoea.steps === 'check,primary,comp,ag,uag' && got.vomit.steps === 'check,primary,comp,ag,ucl' && got.copd.steps === 'check,primary,comp,ag,aa', 'the steps shown follow the numbers given');
  ok(got.copd.scale === 1 && got.opioid.scale === 1 && got.dka.scale === 0 && got.dka.pt === '29,14' && got.copd.pt === '78,33', 'respiratory disorders get the acute-to-chronic scale; the map plots the gas');
  ok(got.sepsis.hits >= 1 && got.methanol.hits >= 2 && got.diarrhoea.hits === 1 && got.vomit.hits === 1, 'causes the numbers point to are marked');
  await D.click('[data-ab-ex="copd"]');
  ok(/Acute-on-chronic respiratory acidosis/.test(await D.attr('[data-ab-out]', 'data-ab-sum')) && /If acute 7\.\d\d/.test(await D.txt('[data-ab-scale]')) && /If chronic 7\.\d\d/.test(await D.txt('[data-ab-scale]')) && /Measured 7\.25/.test(await D.txt('[data-ab-scale]')), 'COPD: named acute-on-chronic, with the measured pH between the two expected values');
  const compRows = await page.$$eval('[data-ab-step="comp"] dd', a => a.map(e => e.textContent));
  ok(compRows.length === 4 && /bicarbonate 27\.8, pH 7\.17/.test(compRows[0]) && /bicarbonate 37\.3, pH 7\.30/.test(compRows[1]) && /pH 7\.10 acute, 7\.29 chronic/.test(compRows[3]), 'expected bicarbonate and pH if acute and if chronic, and the shortcut values beside them');
  const lab = await page.evaluate(() => { const svg = document.querySelector('svg.ab-map'), vb = svg.viewBox.baseVal, out = []; svg.querySelectorAll('text').forEach(t => { const b = t.getBBox(), m = t.getCTM(), s = svg.getCTM(); if (!t.getAttribute('transform') && (b.x < -0.5 || b.y < -0.5 || b.x + b.width > vb.width + 0.5 || b.y + b.height > vb.height + 0.5)) out.push(t.textContent); }); return { out: out, bands: svg.querySelectorAll('.ab-band').length, iso: svg.querySelectorAll('.ab-iso').length, titles: svg.querySelectorAll('title').length }; });
  ok(lab.out.length === 0 && lab.bands === 6 && lab.iso === 4 && lab.titles === 8, 'the map has six bands, four pH lines, hover text, and every label inside the frame ' + lab.out.join());
  await D.click('[data-ab-ex="dka"]');
  ok(/High anion gap metabolic acidosis with metabolic alkalosis/.test(await D.txt('.ab-sum b')) && /2 disorders/.test(await D.txt('.ab-sum i')) && /vomiting/.test(await D.txt('.ab-sum span')) && await D.attr('[data-ab-step="dd"]', 'data-ab-big') === '2.35', 'ketoacidosis with vomiting: two disorders, delta ratio 2.35');
  ok(/Ketoacidosis/.test(await D.txt('[data-ab-cause="hagma"] .ab-item:first-child')) && /glucose 520/.test(await D.txt('[data-ab-cause="hagma"] .ab-item.hit .ab-why')) && await D.attr('[data-ab-hints]', 'data-ab-hints') === '2', 'the glucose puts ketoacidosis first; two further tests are suggested');
  await D.type('[data-ab-in="ucl"]', '9'); ok(await D.count('[data-ab-step="ucl"]') === 1 && /Chloride-responsive/.test(await D.txt('[data-ab-cause="malk"] .ab-item.hit')) && await D.attr('[data-ab-hints]', 'data-ab-hints') === '1' && await page.$eval('[data-ab-in="ucl"]', e => document.activeElement === e), 'adding a urine chloride answers one of them without losing the cursor');
  // typed from nothing
  await D.click('[data-ab-clear]'); ok(await D.attr('[data-ab-out]', 'data-state') === 'need' && await D.count('[data-ab-ex][aria-pressed="true"]') === 0, 'Clear empties the analyser');
  await D.type('[data-ab-in="ph"]', '7.10'); ok(await D.attr('[data-ab-out]', 'data-state') === 'need', 'a pH alone is not enough');
  await D.type('[data-ab-in="pco2"]', '60');
  ok(await D.attr('[data-ab-out]', 'data-ab-ids') === 'macid,racid' && /calculated|implied/.test(await D.txt('[data-ab-step="check"]')) && /sodium and chloride/.test(await D.txt('[data-ab-hints]')), 'pH 7.10 with PaCO2 60: two acidoses, the bicarbonate taken from the gas, and a prompt for the chemistry');
  await D.type('[data-ab-in="na"]', '140'); await D.type('[data-ab-in="cl"]', '100'); await D.type('[data-ab-in="lac"]', '12');
  ok(await D.attr('[data-ab-out]', 'data-ab-ids') === 'hagma,racid' && /lactate 12/.test(await D.txt('[data-ab-cause="hagma"] .ab-item.hit')) && /cardiac arrest/.test(await D.txt('.ab-sum span')), 'the chemistry names it a gap acidosis with a raised lactate');
  await D.type('[data-ab-in="hco3"]', '30'); ok(await D.attr('[data-ab-step="check"]', 'data-ab-big') === 'No' && /should be/.test(await D.txt('[data-ab-step="check"]')), 'a bicarbonate that cannot go with that gas is called out');
  await D.type('[data-ab-in="hco3"]', ''); await D.type('[data-ab-in="ph"]', '9.2'); ok(await D.attr('[data-ab-out]', 'data-state') === 'error' && /pH between 6.5 and 8/.test(await D.txt('[data-ab-out]')), 'an impossible pH is refused');
  await D.type('[data-ab-in="ph"]', '7.40'); await D.type('[data-ab-in="pco2"]', '40'); await D.type('[data-ab-in="na"]', ''); await D.type('[data-ab-in="cl"]', ''); await D.type('[data-ab-in="lac"]', '');
  ok(await D.attr('[data-ab-out]', 'data-ab-ids') === '' && /No acid-base disorder identified/.test(await D.txt('.ab-sum b')) && await D.count('[data-ab-cause]') === 0 && await D.count('.ab-sum.v0') === 1, 'a normal gas reads as normal');
  ok(await D.count('.learn-body .edu-tbl') === 2 && await D.count('.learn-body details') >= 2 && await D.over() <= 0, 'the page carries the rules, the causes table and two folded explanations');
  const two = await page.evaluate(() => { document.querySelector('[data-ab-ex="dka"]').click(); const b = document.querySelector('.ab-two'); return getComputedStyle(b).gridTemplateColumns.split(' ').length; });
  ok(two === 2, 'on a wide screen the map sits beside the steps');

  // ================================================================ dark theme, desktop
  const dctx = await browser.newContext({ viewport: { width: 1380, height: 1000 }, colorScheme: 'dark' }), dk = await dctx.newPage(); dk.on('pageerror', e => errs.push('dark: ' + e.message)); const K = mk(dk);
  await dk.goto(FILE); await dk.waitForSelector('[data-home]'); await side(dk, 'cc');
  const dgeo = await dk.evaluate(() => { const e = document.querySelector('[data-home-tile="calc"]'), lum = (c) => { const m = c.match(/\d+/g).map(Number); return (0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]) / 255; }; return { bg: lum(getComputedStyle(e).backgroundColor), fg: lum(getComputedStyle(e.querySelector('h3')).color), page: lum(getComputedStyle(document.body).backgroundColor) }; });
  ok(dgeo.bg > 0.8 && dgeo.fg < 0.25 && dgeo.page < 0.2, 'dark theme: the banner inverts to a light tile with dark text');
  await K.go('calc_acid'); await K.click('[data-ab-ex="copd"]');
  const dcol = await dk.evaluate(() => { const lum = (c) => { const m = c.match(/[\d.]+/g).map(Number); return (0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]) / 255; }, q = (s, p) => lum(getComputedStyle(document.querySelector(s))[p]); return { text: q('.ab-step p', 'color'), card: q('.ab-step', 'backgroundColor'), lab: q('svg.ab-map .ab-lab', 'fill'), pt: q('svg.ab-map .ab-pt', 'fill'), inp: q('[data-ab-in="ph"]', 'color') }; });
  ok(dcol.text > 0.7 && dcol.card < 0.3 && dcol.lab > 0.7 && dcol.pt > 0.7 && dcol.inp > 0.7, 'dark theme: light text on dark cards, and the map’s labels and point are light');

  // ================================================================ phone, dark
  const pctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: 'dark', deviceScaleFactor: 2 }), ph = await pctx.newPage(); ph.on('pageerror', e => errs.push('phone: ' + e.message)); const M = mk(ph);
  await ph.goto(FILE); await ph.waitForSelector('[data-home]'); await side(ph, 'pulm');
  const prow = await ph.$$eval('[data-home-grid] > [data-home-tile]', a => { const m = {}; a.forEach(e => { const y = Math.round(e.getBoundingClientRect().top); m[y] = (m[y] || 0) + 1; }); return Object.keys(m).sort((x, y) => x - y).map(k => m[k]); });
  ok(prow.join() === '1,1,1,1,1,2,1,1' && await M.over() <= 0, 'phone, the pulmonary side: banners across, tiles two to a row where a step has two (' + prow.join() + ')');
  let pbad = []; for (const t of INFO.topics) { await M.go(t); if (await M.over() > 0) pbad.push(t); else if (await ph.locator('[data-ck-ex]').count()) { await M.click('[data-ck-ex]'); if (await M.over() > 0) pbad.push(t + ' (filled)'); } }
  ok(pbad.length === 0, 'phone: none of the 41 pages scrolls sideways, empty or filled: ' + pbad.join());
  await M.go('calc_acid'); let abad = []; for (const id of INFO.ex) { await M.click('[data-ab-ex="' + id + '"]'); if (await M.over() > 0) abad.push(id); }
  ok(abad.length === 0, 'phone: nor does the analyser on any example: ' + abad.join());
  const pm = await ph.evaluate(() => ({ two: getComputedStyle(document.querySelector('.ab-two')).gridTemplateColumns.split(' ').length, fs: Math.min(...[...document.querySelectorAll('[data-ab-in]')].map(e => parseFloat(getComputedStyle(e).fontSize))), w: document.querySelector('svg.ab-map').getBoundingClientRect().width, clip: [...document.querySelectorAll('.ab-why')].filter(e => e.scrollWidth > e.clientWidth + 1).length }));
  ok(pm.two === 1 && pm.fs >= 16 && pm.w > 300 && pm.clip === 0, 'phone: one column, inputs at 16 px so the keyboard does not zoom, a full-width map, no clipped chips');
  await M.go('calc_sofa'); await M.click('[data-ck-ex]');
  const ps = await ph.evaluate(() => ({ fs: Math.min(...[...document.querySelectorAll('[data-ck-in]')].map(e => parseFloat(getComputedStyle(e).fontSize))), selw: document.querySelector('[data-ck-s]').getBoundingClientRect().width, figw: document.querySelector('[data-ck]').getBoundingClientRect().width, mode: document.querySelector('[data-ck-in]').getAttribute('inputmode') }));
  ok(ps.fs >= 16 && ps.selw <= ps.figw + 0.5 && ps.mode === 'decimal' && await M.attr('[data-ck-out]', 'data-val') === '11', 'phone: SOFA fits, with a decimal keypad and a picker no wider than the page');
  await M.go('calc_start'); ok(await M.count('[data-ck-dir] [data-ck-go]') === 40 && await M.over() <= 0, 'phone: the directory fits');

  ok(errs.length === 0, 'no page errors: ' + errs.slice(0, 3).join(' | '));
  console.log('e2e18 ' + passes + ' passed, ' + fails + ' failed');
  await browser.close(); process.exit(fails ? 1 : 0);
})();
