// v8.27 in the browser: "Acute or chronic?", a subsection of the acid-base analyser. One gas, arterial or venous, with the
// bicarbonate and the usual bicarbonate if known; the pH and bicarbonate an acute and a chronic disorder would give at that
// PCO2 beside the patient's own; a verdict; the scale; a venous caution. Phone and desktop, light and dark. Only failures print.
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const path = require('path');
const DIST = path.resolve(__dirname, '..', 'dist'), U = (f) => 'file://' + path.join(DIST, f);
let fails = 0, passes = 0;
const ok = (c, m) => { if (c) passes++; else { fails++; console.log('FAIL:', m); } };
const mk = (pg) => ({ txt: (sel) => pg.$eval(sel, e => e.textContent), count: (sel) => pg.locator(sel).count(), attr: (sel, a) => pg.getAttribute(sel, a),
  all: (sel, a) => pg.$$eval(sel, (els, a) => els.map(e => a ? e.getAttribute(a) : e.textContent).join('|'), a || null),
  over: () => pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
  mode: () => pg.evaluate(() => document.documentElement.getAttribute('data-mode')),
  go: async (t) => { await pg.evaluate((x) => window.__pft.setMode('learn', { topic: x }), t); await pg.waitForSelector('.learn-body[data-topic="' + t + '"]'); await pg.waitForTimeout(200); },
  set: async (m, o) => { await pg.evaluate((a) => window.__pft.setMode(a[0], a[1] || {}), [m, o]); await pg.waitForTimeout(180); },
  click: async (sel) => { await pg.click(sel); await pg.waitForTimeout(140); },
  type: async (k, v) => { await pg.fill('[data-at-in="' + k + '"]', v); await pg.waitForTimeout(60); },
  row: (k) => pg.$$eval('[data-at-row="' + k + '"] > *', a => a.map(e => e.textContent).join('|')),
  topic: () => pg.evaluate(() => { const a = document.querySelector('.learn-body'); return a ? a.getAttribute('data-topic') : ''; }) });

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const errs = [];
  const open = async (url, w, h, scheme) => { const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: scheme || 'light', hasTouch: w < 500 }), pg = await ctx.newPage();
    pg.on('pageerror', e => errs.push(String(e))); pg.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errs.push(m.text()); });
    await pg.goto(url); await pg.waitForSelector('[data-home]'); return Object.assign({ pg: pg, ctx: ctx }, mk(pg)); };

  /* ---------------------------------------------------------------- desktop */
  const D = await open(U('PulmCritDaddy_standalone.html'), 1280, 900), page = D.pg;
  await D.go('calc_acid');
  const heads = await page.$$eval('.learn-body > h3.pg-h', a => a.map(e => e.getAttribute('data-pg-title')));
  ok(heads.indexOf('Acute or chronic?') === 0 && heads.indexOf('The rules it applies') === 1 && await D.count('[data-ab]') === 1 && await D.count('[data-at]') === 1, 'the analyser page has the subsection first among its headings, with a tool of its own under the analyser');
  ok(await page.evaluate(() => { const a = document.querySelector('[data-ab]'), t = document.querySelector('[data-at]'), hd = [...document.querySelectorAll('.pg-h')].filter(x => x.getAttribute('data-pg-title') === 'Acute or chronic?')[0]; return a.getBoundingClientRect().bottom <= hd.getBoundingClientRect().top + 1 && hd.getBoundingClientRect().bottom <= t.getBoundingClientRect().top + 1; }), 'in reading order: the analyser, the heading, the tool');
  ok(await D.attr('[data-at-out]', 'data-state') === 'need' && /Enter a pH and a PCO₂/.test(await D.txt('[data-at-out]')) && await D.all('[data-at-in]', 'data-at-in') === 'ph|pco2|hco3|base' && await D.all('[data-at-sample]', 'data-at-sample') === 'art|cv|pv' && await D.attr('[data-at-sample="art"]', 'aria-checked') === 'true', 'it opens empty: four fields, three kinds of sample, arterial chosen');
  ok(await D.all('[data-at-ex]', 'data-at-ex') === 'copd|opioid|stable|vbg|known|panic|liver', 'seven examples');
  // acute on chronic
  await D.click('[data-at-ex="copd"]');
  ok(await D.attr('[data-at-out]', 'data-at-verdict') === 'between' && await D.txt('[data-at-big]') === 'Acute on chronic' && await D.attr('[data-at-out]', 'data-at-pct') === '55' && await D.txt('.at-sum i') === 'Respiratory acidosis' && await D.attr('[data-at-ex="copd"]', 'aria-pressed') === 'true', 'COPD example: a respiratory acidosis, acute on chronic, 55% of the way');
  ok(await D.row('acute') === 'If acute|7.17|27.8' && await D.row('chronic') === 'If chronic|7.30|37.3' && await D.row('now') === 'This gas|7.25|33' && await D.all('.at-table thead th') === 'At PCO₂ 78|pH|Bicarbonate', 'the table: pH and bicarbonate if acute, if chronic, and the patient\'s own');
  ok(/At a PCO₂ of 78: if acute, a bicarbonate near 27\.8 and a pH near 7\.17; if chronic, a bicarbonate near 37\.3 and a pH near 7\.30\./.test(await D.txt('[data-at-expect]')), 'and the same in a sentence');
  ok(/Measured 7\.25/.test(await D.txt('[data-at-out] [data-ab-scale]')) && /If acute 7\.17/.test(await D.txt('[data-at-out] [data-ab-scale]')) && /If chronic 7\.30(?! to)/.test(await D.txt('[data-at-out] [data-ab-scale]')) && await D.count('[data-at-out] .ab-span.chron') === 0, 'the scale places the measured pH between the two');
  { const rows = await D.all('[data-at-out] .at-rows dd'); ok(/55% of the way/.test(rows) && /near 61 mm Hg \(an estimate from the two rules/.test(rows) && /pH 7\.10 acute, 7\.29 chronic/.test(rows) && /33 mEq\/L, as entered/.test(rows) && await D.count('[data-at-notes]') === 0, 'the working: how far along, the usual PCO2 the rules imply, the shortcut, the bicarbonate used'); }
  // chronic, with the outpatient range
  await D.click('[data-at-ex="stable"]');
  ok(await D.attr('[data-at-out]', 'data-at-verdict') === 'chronic' && await D.row('chronic') === 'If chronic|7.33–7.37|31.7–35' && await D.row('now') === 'This gas|7.36|34' && /If chronic 7\.33 to 7\.37/.test(await D.txt('[data-at-out] [data-ab-scale]')) && await D.count('[data-at-out] .ab-span.chron') === 1 && /classic rule \(3\.5 per 10 mm Hg\)/.test(await D.all('[data-at-out] .at-rows dd')), 'a stable retainer: chronic, with the chronic values as a range up to a PCO2 of 70, on the scale too');
  await D.click('[data-at-ex="opioid"]'); ok(await D.attr('[data-at-out]', 'data-at-verdict') === 'acute' && await D.txt('[data-at-big]') === 'Acute' && await page.$eval('.at-sum', e => e.classList.contains('v2')), 'opioid example: acute, marked as the dangerous one');
  // a venous gas
  await D.click('[data-at-ex="vbg"]');
  ok(await D.attr('[data-at-sample="pv"]', 'aria-checked') === 'true' && await D.row('now') === 'This gas, as arterial|7.27|33' && await D.attr('[data-at-notes]', 'data-at-notes') === '1' && /peripheral venous sample runs 0\.03 lower in pH and 4\.4 mm Hg higher/.test(await D.txt('[data-at-notes]')) && /20 below to 26 above/.test(await D.txt('[data-at-notes]')) && await D.txt('[data-at-notes] i') === 'A venous gas', 'a venous example: read as arterial, with how far a venous PCO2 can be off');
  await D.click('[data-at-sample="cv"]'); ok(/central venous/.test(await D.txt('[data-at-notes]')) && /5 below to 12 above/.test(await D.txt('[data-at-notes]')) && await D.all('.at-table thead th') === 'At PCO₂ 79|pH|Bicarbonate', 'central venous has its own offsets and limits');
  await D.click('[data-at-sample="art"]'); ok(await D.row('now') === 'This gas|7.24|33' && await D.count('[data-at-notes]') === 0 && await D.all('.at-table thead th') === 'At PCO₂ 83|pH|Bicarbonate' && await page.$eval('[data-at-in="pco2"]', e => e.value) === '83', 'switching to arterial reads the same numbers as they stand');
  // the usual bicarbonate
  await D.click('[data-at-ex="known"]');
  ok(await page.$eval('[data-at-in="base"]', e => e.value) === '32' && await D.all('[data-at-row]', 'data-at-row') === 'acute|chronic|base|now' && await D.row('base') === 'Acute change from the usual 32|7.21|34.7' && await D.txt('[data-at-big]') === 'Acute on chronic' && /usual PCO₂ near 63/.test(await D.txt('.at-sum span')) && /near 63 mm Hg$/.test((await D.all('[data-at-out] .at-rows dd')).split('|')[1]), 'a usual bicarbonate adds its own row and settles the reading');
  await D.type('base', '24'); ok(await D.attr('[data-at-out]', 'data-at-verdict') === 'plus-macid' || await D.attr('[data-at-out]', 'data-at-verdict') === 'days', 'changing it re-reads the gas at once');
  // alkalosis
  await D.click('[data-at-ex="panic"]'); ok(await D.txt('.at-sum i') === 'Respiratory alkalosis' && await D.txt('[data-at-big]') === 'Acute' && await D.row('acute') === 'If acute|7.59|20.4' && await D.row('chronic') === 'If chronic|7.51|16.8', 'a low PCO2 works the same way: 20.4 and 16.8');
  await D.click('[data-at-ex="liver"]'); ok(await D.attr('[data-at-out]', 'data-at-verdict') === 'chronic', 'and a chronic one reads chronic');
  // typed in: compensation, normal, blank bicarbonate, an error
  await D.click('[data-at-clear]'); ok(await D.attr('[data-at-out]', 'data-state') === 'need' && await page.$eval('[data-at-in="ph"]', e => e.value) === '', 'Clear empties it');
  await D.type('ph', '7.48'); await D.type('pco2', '48'); await D.type('hco3', '35');
  ok(await D.attr('[data-at-out]', 'data-at-verdict') === 'compensation' && await D.attr('[data-at-out]', 'data-at-kind') === 'meta' && await D.count('[data-at-table]') === 0 && await D.count('[data-at-out] [data-ab-scale]') === 0 && /45 \(40 to 50\) mm Hg, by 0\.7 × bicarbonate \+ 20/.test(await D.all('[data-at-out] .at-rows dd')) && /never carries the pH past 7\.40/.test(await D.txt('.at-sum span')), 'an alkaline pH with a high PCO2 is called compensation, with the PCO2 that bicarbonate calls for');
  await D.type('ph', '7.40'); await D.type('pco2', '40'); await D.type('hco3', '');
  ok(await D.attr('[data-at-out]', 'data-at-verdict') === 'normal' && /worked out from the pH and PCO₂/.test(await D.all('[data-at-out] .at-rows dd')), 'a normal PCO2 has nothing to time; a blank bicarbonate comes from the gas');
  await D.type('ph', '9'); ok(await D.attr('[data-at-out]', 'data-state') === 'error' && /pH between 6\.5 and 8/.test(await D.txt('[data-at-out]')), 'a pH of 9 is refused by name');
  // the gas above
  await D.click('[data-at-clear]'); await D.click('[data-ab-clear]'); await D.click('[data-at-above]');
  ok(await D.count('[data-at-none]') === 1 && /no gas in the analyser above/.test(await D.txt('[data-at-none]')), '"Use the gas above" with nothing above says so');
  await D.click('[data-ab-ex="opioid"]'); await D.click('[data-at-above]');
  ok(await page.$eval('[data-at-in="ph"]', e => e.value) === '7.21' && await page.$eval('[data-at-in="pco2"]', e => e.value) === '70' && await page.$eval('[data-at-in="hco3"]', e => e.value) === '27' && await D.attr('[data-at-out]', 'data-at-verdict') === 'acute' && /Acute respiratory acidosis/.test(await D.attr('[data-ab-out]', 'data-ab-sum')), 'with a gas above it copies it down, and the two tools agree');
  // the explanation and its sources; folding; the contents
  ok(await page.evaluate(() => { const d = [...document.querySelectorAll('.learn-body details')].filter(x => /How a venous gas is read/.test(x.querySelector('summary').textContent))[0]; return !!d && /0\.033 lower/.test(d.textContent) && /5 per 10/.test(d.textContent) && /González/.test(d.textContent) && /Bloom/.test(d.textContent) && /Treger/.test(d.textContent); }), 'a fold explains the venous reading and the chronic figures, with the sources');
  await page.evaluate(() => { const hd = [...document.querySelectorAll('.pg-h')].filter(x => x.getAttribute('data-pg-title') === 'Acute or chronic?')[0]; hd.querySelector('.pg-chev').click(); }); await page.waitForTimeout(150);
  ok(await page.$eval('[data-at]', e => e.offsetParent === null) && await page.$eval('[data-ab]', e => e.offsetParent !== null), 'the subsection folds on its heading without touching the analyser');
  await page.evaluate(() => { const hd = [...document.querySelectorAll('.pg-h')].filter(x => x.getAttribute('data-pg-title') === 'Acute or chronic?')[0]; hd.querySelector('.pg-chev').click(); }); await page.waitForTimeout(150);
  ok(await page.$eval('[data-at]', e => e.offsetParent !== null) && await page.$eval('[data-at-in="ph"]', e => e.value) === '7.21', 'and unfolds with what was typed still there');
  // from the Calculators list
  await D.set('calcs');
  ok(await D.all('[data-lib-sec="calc:bedside"] .lib-row', 'data-lib-row').then(x => x.split('|').slice(0, 2).join()) === 'calc:calc_acid,calc:acidtime' && /One gas, arterial or venous/.test(await D.txt('[data-lib-row="calc:acidtime"] .lr-tx span')), 'Calculators lists it under the analyser');
  await page.fill('[data-lib-filter="calcs"]', 'vbg'); await page.waitForTimeout(80); ok(await page.$$eval('[data-calcs] .lib-row[data-f]', a => a.filter(r => r.offsetParent !== null).map(r => r.getAttribute('data-lib-row')).join()) === 'calc:acidtime', '"vbg" finds it');
  await D.click('[data-lib-row="calc:acidtime"]'); await page.waitForTimeout(400);
  ok(await D.topic() === 'calc_acid' && await page.evaluate(() => { const hd = [...document.querySelectorAll('.pg-h')].filter(x => x.getAttribute('data-pg-title') === 'Acute or chronic?')[0], r = hd.getBoundingClientRect(); return r.top >= 0 && r.top < window.innerHeight * 0.6 && hd.getAttribute('data-pg-open') === '1'; }), 'and its row opens the analyser page at the subsection');
  ok(await D.over() <= 0, 'desktop: nothing runs off the side');
  // dark
  const K = await open(U('PulmCritDaddy_standalone.html'), 1280, 900, 'dark'); await K.go('calc_acid'); await K.click('[data-at-ex="stable"]');
  { const c = await K.pg.evaluate(() => { const g = (q, p) => getComputedStyle(document.querySelector(q))[p]; return { page: g('body', 'backgroundColor'), tb: g('.at-table', 'backgroundColor'), now: g('.at-table tr.now td', 'backgroundColor'), ink: g('.at-table tr.now td', 'color'), head: g('.at-table thead th', 'backgroundColor') }; }); ok(c.tb !== c.page && c.now !== c.tb && c.ink !== c.now && c.head !== 'rgba(0, 0, 0, 0)', 'dark: the table stands off the page and the patient\'s row stands out in it'); }
  await K.ctx.close();

  /* ---------------------------------------------------------------- phone */
  const P = await open(U('PulmCritDaddy_standalone.html'), 390, 844), pp = P.pg;
  await P.go('calc_acid'); await pp.tap('[data-at-ex="stable"]'); await pp.waitForTimeout(150);
  ok(await P.over() <= 0 && await pp.$eval('[data-at]', e => e.getBoundingClientRect().right <= window.innerWidth) && await pp.$eval('.at-table', e => e.scrollWidth <= e.clientWidth + 1 && e.getBoundingClientRect().right <= window.innerWidth), 'phone: the tool and its table fit the screen');
  ok(await pp.$$eval('[data-at-sample]', a => a.every(b => b.scrollWidth <= b.clientWidth + 1 && b.getBoundingClientRect().height >= 30 && b.getBoundingClientRect().right <= window.innerWidth)) && await P.all('[data-at-sample]') === 'Arterial|Central venous|Peripheral venous', 'the three sample buttons show their whole names');
  ok(await pp.$$eval('.at-table td', a => a.every(c => c.getBoundingClientRect().height < 48)) && await P.row('chronic') === 'If chronic|7.33–7.37|31.7–35', 'no cell wraps: a range is written 7.33–7.37');
  ok(await pp.$$eval('[data-at-in]', a => a.every(i => parseFloat(getComputedStyle(i).fontSize) >= 16 && i.getAttribute('inputmode') === 'decimal')), 'the fields bring up the number pad and do not make the phone zoom');
  await pp.tap('[data-at-sample="pv"]'); await pp.waitForTimeout(120); ok(await pp.getAttribute('[data-at-sample="pv"]', 'aria-checked') === 'true' && await P.count('[data-at-notes]') === 1 && await P.over() <= 0 && await pp.$eval('[data-at-notes]', e => e.getBoundingClientRect().right <= window.innerWidth), 'a tap changes the sample; the venous caution fits');
  await pp.evaluate(() => window.__pft.setMode('calcs')); await pp.waitForTimeout(200); await pp.tap('[data-lib-row="calc:acidtime"]'); await pp.waitForTimeout(450);
  ok(await P.topic() === 'calc_acid' && await pp.evaluate(() => { const hd = [...document.querySelectorAll('.pg-h')].filter(x => x.getAttribute('data-pg-title') === 'Acute or chronic?')[0], r = hd.getBoundingClientRect(); return r.top >= 0 && r.top < window.innerHeight * 0.7; }) && await pp.evaluate(() => (document.querySelector('#tabbar .tb[aria-current="page"]') || { getAttribute: () => '' }).getAttribute('data-tab')) === 'calcs', 'phone: the Calculators row lands on the subsection, with the Calculators tab lit');
  await pp.setViewportSize({ width: 320, height: 640 }); await pp.waitForTimeout(150); await pp.tap('[data-at-ex="known"]'); await pp.waitForTimeout(150);
  ok(await P.over() <= 0 && await pp.$eval('.at-table', e => e.getBoundingClientRect().right <= window.innerWidth + 0.5) && await pp.$$eval('.pg-tools .pg-b', a => a.filter(b => b.offsetParent !== null).every(b => b.getBoundingClientRect().right <= window.innerWidth)), '320 px: four rows and it still fits, and the page tools stay on screen');
  await P.ctx.close();

  ok(errs.length === 0, 'no console errors: ' + errs.slice(0, 3).join(' | '));
  await D.ctx.close(); await browser.close();
  console.log('e2e29: ' + passes + ' passed, ' + fails + ' failed'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
