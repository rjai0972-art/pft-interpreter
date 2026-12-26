// v8.12 in the browser: the new layout (the wordmark, search, the Continue bar, compact two-tint area cards, an area as a
// list of rows, the tab bar on a phone) and the four pages on cardiac output without a Swan with their six tools.
// Only failures print.
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const path = require('path');
const FILE = 'file://' + path.resolve(__dirname, '..', 'dist', 'PulmCritDaddy_standalone.html');
let fails = 0, passes = 0;
const ok = (c, m) => { if (c) passes++; else { fails++; console.log('FAIL:', m); } };
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const ctx = await browser.newContext({ viewport: { width: 1380, height: 1000 }, colorScheme: 'dark' });
  const page = await ctx.newPage();
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  const mk = (pg) => ({
    txt: (sel) => pg.$eval(sel, e => e.textContent), count: (sel) => pg.locator(sel).count(), attr: (sel, a) => pg.getAttribute(sel, a),
    shown: (sel) => pg.$eval(sel, e => { const s = getComputedStyle(e); return s.display !== 'none' && s.visibility !== 'hidden' && e.getBoundingClientRect().width > 0; }),
    over: () => pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
    go: async (topic, sel) => { await pg.evaluate((t) => window.__pft.setMode('learn', { topic: t }), topic); await pg.waitForSelector(sel || '.learn-body[data-topic="' + topic + '"]'); await pg.waitForTimeout(150); },
    slide: async (sel, v) => { await pg.locator(sel).evaluate((el, val) => { el.value = String(val); el.dispatchEvent(new Event('input', { bubbles: true })); }, v); await pg.waitForTimeout(40); },
    mode: () => pg.evaluate(() => document.documentElement.getAttribute('data-mode')) });
  const D = mk(page);
  await page.goto(FILE); await page.waitForSelector('[data-home]');

  // ================================================================ the home page, wide
  const side = async (pg, sid) => { await pg.evaluate((s) => window.__pft.setMode('side', { side: s }), sid); await pg.waitForSelector('.side[data-side="' + sid + '"]'); };
  const home = async (pg) => { await pg.evaluate(() => window.__pft.setMode('home')); await pg.waitForSelector('[data-home]'); };
  ok(/^PulmCrit Daddy$/.test(await D.txt('.home-word')) && /approach to pulmonary and critical care/.test(await D.txt('.home-tag')) && await D.count('#home-search') === 1 && await D.mode() === 'home', 'the home page opens on the wordmark, a line under it and the search field');
  ok(await D.count('[data-home-sides] > [data-door]') === 4 && await D.count('[data-home-progress] [data-home-prog]') === 3 && await D.count('.home-h') === 1, 'four doors (v8.33), and the record as three chips under a small heading');
  await side(page, 'cc');
  ok(await page.$$eval('[data-home-grid] > [data-home-tile] .ht-n', a => a.filter(e => /^\d+ (topics?|pages?)$/.test(e.textContent)).length) === 15 && /^25 topics$/.test(await D.txt('[data-home-tile="monitor"] .ht-n')), 'on a side, each area and group says how much it holds; monitoring has 25 topics');
  const tints = await page.$$eval('[data-home-grid="circulation"] > [data-home-tile].learn', a => a.map(e => getComputedStyle(e).backgroundColor));
  ok(new Set(tints).size === 2 && tints[0] !== tints[1] && tints[0] === tints[3], 'the cards alternate between two tints');
  await home(page);
  ok(!(await D.shown('.tabbar')) && await D.shown('header.top .views') && !(await D.shown('.brand')) && await D.shown('#find'), 'wide: the header keeps its sections, the tab bar is absent, and the brand gives way to the wordmark on the home page');
  ok(await page.evaluate(() => getComputedStyle(document.body).backgroundColor) === 'rgb(30, 38, 44)' && await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()) === '#E67A2E', 'the dark theme is charcoal with the lighter orange (v8.13)');
  ok(await D.count('[data-home-resume]') === 0, 'no Continue bar before anything has been opened');

  // ---- search
  await page.fill('#home-search', 'f'); ok(await page.locator('[data-home-results]').isHidden() && await D.shown('[data-home-sides]'), 'one letter does not search');
  await page.fill('#home-search', 'flotrac'); await page.waitForTimeout(80);
  let hits = await page.$$eval('[data-home-hit]', a => a.map(e => e.getAttribute('data-home-hit')));
  ok(hits.indexOf('mon_flotrac') === 0 && hits.indexOf('mon_pulse') === 1 && hits.indexOf('mon_co') > 1 && !(await D.shown('[data-home-sides]')), 'FloTrac: the pages with it in the title first, then those that mention it; the cards step aside');
  ok(/Bedside monitoring/.test(await D.txt('[data-home-hit="mon_flotrac"] .ix-s')) && /in the text/.test(await D.txt('[data-home-hit="mon_co"] .ix-s')), 'each result says which area it is in, and when the match is in the text');
  await page.fill('#home-search', 'lung water picco'); await page.waitForTimeout(80);
  ok((await page.$$eval('[data-home-hit]', a => a.map(e => e.getAttribute('data-home-hit')))).indexOf('mon_tptd') >= 0, 'several words must all be found');
  await page.fill('#home-search', 'zzzqqq'); await page.waitForTimeout(80); ok(await D.count('[data-home-hit]') === 0 && /Nothing matches/.test(await D.txt('[data-home-results]')), 'nothing found says so');
  await page.fill('#home-search', ''); await page.waitForTimeout(80); ok(await page.locator('[data-home-results]').isHidden() && await D.shown('[data-home-sides]'), 'clearing the field brings the doors back');
  await page.fill('#home-search', 'wedge'); await page.waitForTimeout(80); const first = await D.attr('[data-home-hit]', 'data-home-hit');
  await page.click('[data-home-hit]'); await page.waitForSelector('.learn-body'); ok(await D.attr('.learn-body', 'data-topic') === first && await D.mode() === 'learn' && await D.shown('.brand'), 'a result opens its page');
  await page.click('#find'); await page.waitForTimeout(150); ok(await D.mode() === 'lib' && await page.evaluate(() => document.activeElement && document.activeElement.id) === 'lib-search', 'the search button in the header goes to the library’s search from anywhere');
  await page.evaluate(() => window.__pft.setMode('home')); await page.waitForTimeout(150);

  // ---- the Continue bar
  ok(await D.count('[data-home-resume]') === 1 && await D.attr('[data-home-resume]', 'data-home-resume') === first && /^Continue/.test(await D.txt('[data-home-resume]')), 'the Continue bar names the last page opened');
  await page.click('[data-home-resume]'); await page.waitForSelector('.learn-body'); ok(await D.attr('.learn-body', 'data-topic') === first, 'and returns to it');

  // ---- an area as a list
  await page.click('.vw[data-view="home"]'); await page.waitForSelector('[data-home]');
  await page.click('.vw[data-view="cc"]'); await page.waitForSelector('.side[data-side="cc"]');
  await page.click('[data-home-tile="hemo"]'); await page.waitForSelector('[data-learn-index]');
  ok(await D.attr('[data-learn-index]', 'data-learn-index') === 'hemo' && /Haemodynamics/.test(await D.txt('.ix-title')) && await D.txt('.ix-count') === '13 topics' && await D.count('.learn-body') === 0, 'a card opens the area as a list: its name and its count');
  ok(await D.count('.learn-index .ln-btn[data-topic]') === 13 && await D.count('.learn-index .ln-group') === 4 && await D.shown('.learn-index .learn-nav') && await page.locator('#learn-cat').inputValue() === 'hemo', 'every topic is a row, in its groups');
  ok(await page.evaluate(() => JSON.parse(localStorage.getItem('pft.last.v1')).topic) === first, 'looking at a list does not change what Continue points to');
  await page.selectOption('#learn-cat', 'echo'); await page.waitForTimeout(150); ok(await D.attr('[data-learn-index]', 'data-learn-index') === 'echo' && await D.txt('.ix-count') === '13 topics', 'the area can be switched without leaving the list');
  await page.selectOption('#learn-cat', 'hemo'); await page.waitForTimeout(150);
  await page.click('.learn-index .ln-btn[data-topic="hemo_swan"]'); await page.waitForSelector('.learn-body[data-topic="hemo_swan"]');
  ok(await D.count('[data-learn-index]') === 0 && await D.count('[data-learn-back="hemo"]') === 1 && await D.count('[data-go-topic="mon_co"]') === 1, 'a row opens the page, which has a way back and now points to the monitors without a Swan');
  await page.click('[data-learn-back]'); await page.waitForSelector('[data-learn-index="hemo"]'); ok(await D.count('.learn-body') === 0, 'the chevron on a page returns to the list');
  await page.click('[data-ix-up]'); await page.waitForSelector('.side[data-side="cc"]'); ok(await D.mode() === 'side', 'and the chevron on the list returns to its side (v8.18)');
  for (const id of ['pft', 'cancer', 'vent', 'ecmo', 'hl', 'drips', 'monitor', 'ecg', 'echo']) {
    const sid = id === 'pft' || id === 'cancer' ? 'pulm' : 'cc'; await side(page, sid);
    await page.click('[data-home-tile="' + id + '"]'); await page.waitForSelector('[data-learn-index="' + id + '"]');
    const n = await D.count('.learn-index .ln-btn[data-topic]'); ok(n > 0 && await D.txt('.ix-count') === n + (n === 1 ? ' topic' : ' topics'), id + ': the list and its count agree');
    await page.click('[data-ix-up]'); await page.waitForSelector('.side[data-side="' + sid + '"]');
  }
  await page.evaluate(() => window.__pft.setMode('learn', { topic: 'start', index: true })); await page.waitForSelector('[data-learn-index="airway"]');
  { const n = await D.count('.learn-index .ln-btn[data-topic]'); ok(n === 23 && await D.txt('.ix-count') === '23 topics' && await D.attr('[data-ix-up]', 'data-ix-up') === 'pulm', 'airway: the list and its count agree, and it is on the pulmonary side'); }
  await side(page, 'pulm'); await page.click('[data-home-tile="interpret"]'); await page.waitForTimeout(200); ok(await D.mode() === 'case', 'the interpreter card still opens the interpreter');
  await side(page, 'cc');
  await page.click('[data-home-tile="hemo"] [data-home-link="hemo_calc"]'); await page.waitForSelector('.learn-body[data-topic="hemo_calc"]'); ok(true, 'a quick link on a card still goes straight to its page');

  // ================================================================ a phone
  const pctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: 'dark' });
  const ph = await pctx.newPage(); const perrs = []; ph.on('pageerror', e => perrs.push(e.message)); const P = mk(ph);
  await ph.goto(FILE); await ph.waitForSelector('[data-home]');
  ok(await P.shown('.tabbar') && await P.count('.tb') === 6 && !(await P.shown('header.top .views')) && !(await P.shown('.brand')) && await P.attr('.tb[aria-current="page"]', 'data-tab') === 'home', 'phone: a tab bar of six (Home, the four parts, Back) replaces the header sections');
  ok(await ph.$eval('[data-door="pulm"] .door-head', e => e.getBoundingClientRect().bottom < 844) && await ph.$eval('#home-lead', e => e.getBoundingClientRect().height < 90) && await P.shown('[data-home-more]'), 'the welcome is three lines until asked for, so the first door starts on the first screen (v8.18)');
  await ph.click('[data-home-more]'); ok(await ph.$eval('#home-lead', e => e.getBoundingClientRect().height > 150) && await P.txt('[data-home-more]') === 'Show less' && await P.over() === 0, 'and opens in full');
  await ph.click('[data-door-open="cc"]'); await ph.waitForSelector('.side[data-side="cc"]');   // v8.24: the sides open from their doors; the tabs are Home, Library, Labs, Calculators
  const boxes = await ph.$$eval('[data-home-grid="anatomy"] > [data-home-tile].learn', a => a.map(e => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; }));
  ok(boxes[0].y === boxes[1].y && boxes[1].x > boxes[0].x + boxes[0].w && boxes[2].y > boxes[0].y && boxes.every(b => b.h <= 125 && b.w < 195), 'on a side the cards sit two to a row and are short');
  ok(!(await P.shown('[data-home-tile="hemo"] .ht-sub')) && !(await P.shown('[data-home-tile="hemo"] .ht-links')) && !(await P.shown('[data-home-tile="hemo"] .ht-icon')) && /^13 topics$/.test(await P.txt('[data-home-tile="hemo"] .ht-n')), 'a card is its name and its count; the description and quick links are for wide screens');
  ok(await P.over() === 0, 'the home page does not scroll sideways');
  const tb = await ph.$eval('.tabbar', e => { const r = e.getBoundingClientRect(); return { b: window.innerHeight - r.bottom, pos: getComputedStyle(e).position }; }); ok(tb.pos === 'fixed' && tb.b >= 0 && tb.b < 40, 'the tab bar floats at the foot of the screen');
  await P.go('mon_art'); ok(await P.mode() === 'learn' && await P.attr('.tb[aria-current="page"]', 'data-tab') === 'labs' && await P.shown('.brand'), 'an interactive page lights the Labs tab (v8.24)');
  await ph.click('.tb[data-tab="home"]'); await ph.waitForSelector('[data-home-sides]'); await ph.click('[data-door-open="pulm"]'); await ph.waitForSelector('.side[data-side="pulm"]'); await ph.click('[data-home-tile="interpret"]'); await ph.waitForTimeout(200); ok(await P.mode() === 'case' && await P.shown('#new-case') && await P.attr('.tb[aria-current="page"]', 'data-tab') === 'labs' && await P.over() === 0, 'the interpreter, with New case in the header and nothing off the side');
  await ph.click('[data-toolbar] .vw[data-view="bank"]'); await ph.waitForTimeout(200); ok(await P.mode() === 'bank' && await P.attr('.tb[aria-current="page"]', 'data-tab') === 'labs', 'its bar leads to the case bank');
  await ph.click('.tb[data-tab="home"]'); await ph.waitForSelector('[data-home]'); ok(!(await P.shown('#new-case')), 'Home');
  await ph.click('[data-door-open="cc"]'); await ph.waitForSelector('.side[data-side="cc"]'); await ph.click('[data-home-tile="monitor"]'); await ph.waitForSelector('[data-learn-index="monitor"]');
  ok(await P.count('.learn-index .ln-btn[data-topic]') === 25 && await P.over() === 0 && await ph.$$eval('.learn-index .ln-group h3', a => a.map(e => e.textContent).indexOf('Cardiac output without a Swan')) === 4, 'the monitoring list: 25 rows, the new group after the lines');
  const rows = await ph.$$eval('.learn-index .ln-btn', a => a.slice(0, 4).map(e => e.getBoundingClientRect().height)); ok(rows.every(h => h >= 40 && h <= 70), 'rows are a comfortable size to tap');
  await ph.click('.learn-index .ln-btn[data-topic="mon_co"]'); await ph.waitForSelector('[data-cm-pick]'); ok(await P.over() === 0 && await P.shown('[data-learn-back]'), 'a row opens its page');
  await ph.click('#theme'); await ph.waitForTimeout(150); ok(await ph.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()) === '#BF5700' && await ph.evaluate(() => getComputedStyle(document.body).backgroundColor) === 'rgb(245, 243, 238)', 'the theme button still switches; the light theme is limestone with burnt orange (v8.13)');
  for (const t of ['mon_flotrac', 'mon_cuff', 'mon_tptd']) { await P.go(t); ok(await P.over() === 0, t + ' fits a phone'); }
  await ph.setViewportSize({ width: 360, height: 740 }); await P.go('mon_co'); ok(await P.over() === 0, 'and 360 px'); await ph.click('.tb[data-tab="home"]'); await ph.waitForSelector('[data-home]'); ok(await P.over() === 0, 'home at 360 px');
  ok(perrs.length === 0, 'no errors on the phone: ' + perrs.join(' | '));
  await pctx.close();

  // ================================================================ which monitor?
  await D.go('mon_co', '[data-cm-pick]');
  ok(await page.locator('#learn-cat').inputValue() === 'monitor' && await D.count('.ln-btn[data-topic]') === 25 && /Cardiac output without a Swan/.test(await D.txt('.learn-body h2')), 'the page is in the monitoring area');
  const pick = () => D.txt('[data-cm-pick-out] b'), lvl = (id) => D.attr('[data-cm-row="' + id + '"]', 'data-level');
  ok(await D.count('[data-cm-row]') === 7 && await D.count('[data-cm-tier]') === 4 && /FloTrac/.test(await pick()) && await D.count('[data-cm-row][data-level="2"]') === 7 && await D.count('.cm-dev.pick') === 1, 'seven monitors on four rungs; with nothing ticked the sensor on the arterial line is picked');
  await page.click('[data-cm-ctx="noart"]'); ok(/Finger cuff/.test(await pick()) && await lvl('flotrac') === '0' && /needs an arterial line/.test(await D.txt('[data-cm-row="flotrac"]')), 'no arterial line: the cuff, and the reason the FloTrac is out');
  await page.click('[data-cm-ctx="cold"]'); ok(/Bioreactance/.test(await pick()) && await lvl('cuff') === '0', 'cold hands: not the cuff');
  await page.click('[data-cm-ctx="noart"]'); await page.click('[data-cm-ctx="cold"]'); await page.click('[data-cm-ctx="tone"]'); await page.click('[data-cm-ctx="af"]');
  ok(/PiCCO/.test(await pick()) && await lvl('flotrac') === '1' && await lvl('tptd') === '2' && /Recalibrate/.test(await D.txt('[data-cm-row="tptd"]')) && await D.attr('[data-cm-pick-out]', 'data-cm-pick-out') === 'vi', 'changing tone with AF: the calibrated system, with its instruction');
  await page.click('[data-cm-ctx="ecmo"]'); ok(await D.attr('[data-cm-pick-out]', 'data-cm-pick-out') === 'v1' && /Nothing fits cleanly/.test(await D.txt('[data-cm-pick-out]')) && await lvl('tptd') === '0', 'add VA-ECMO: nothing fits cleanly');
  await page.click('[data-cm-ctx="ecmo"]'); await page.click('[data-cm-ctx="tone"]'); await page.click('[data-cm-ctx="af"]');
  await page.click('[data-cm-q="pa"]'); ok(/Swan/.test(await pick()) && await D.count('[data-cm-row][data-level="0"]') === 5 && await D.attr('[data-cm-q="pa"]', 'aria-checked') === 'true', 'the right-heart question: the Swan');
  await page.click('[data-cm-q="lung"]'); ok(/PiCCO/.test(await pick()), 'the lung-water question: PiCCO or VolumeView');
  await page.click('[data-cm-more="tptd"] summary'); await page.click('[data-cm-q="flow"]'); ok(await page.$eval('[data-cm-more="tptd"]', e => e.open) && /thermistor/.test(await D.txt('[data-cm-more="tptd"]')), 'an opened card stays open when the answer is redrawn');
  ok(await D.count('.learn-body > details.edu-fold') === 2 && await D.count('.learn-body > details.edu-fold[open]') === 0 && await D.count('.learn-body .srcs li') === 6, 'the table and the note on error are folded; six sources');
  await page.click('.learn-body > details.edu-fold >> nth=0'); ok(await page.locator('.learn-body > details.edu-fold >> nth=0').locator('tbody tr').count() === 8, 'the table lists all eight monitors');
  await page.click('[data-go-topic="mon_flotrac"]'); await page.waitForSelector('[data-cc]'); ok(await D.attr('.learn-body', 'data-topic') === 'mon_flotrac', 'onward to the FloTrac page');

  // ================================================================ the contour
  const cc = async () => ({ sd: +(await D.txt('[data-cc-out="sd"]')), chi: +(await D.txt('[data-cc-out="chi"]')), shown: parseFloat(await D.txt('[data-cc-out="shown"]')), cls: await D.attr('[data-cc-err]', 'data-cc-err'), t: await D.txt('[data-cc-err]') });
  let c = await cc(); ok(c.shown === 75 && c.cls === 'v0' && /No error/.test(c.t) && Math.abs(c.sd * c.chi - 75) < 0.6, 'at ordinary tone the printed stroke volume is the true one, and it is SD × χ');
  const d0 = await D.attr('[data-cc] path.cm-wave', 'd'), band0 = +(await D.attr('[data-cc] rect.cm-band', 'height'));
  await D.slide('[data-cc-tone]', 0.6); c = await cc();
  ok(c.shown < 70 && c.shown > 55 && c.cls === 'v1' && /low/.test(c.t) && await D.attr('[data-cc-true]', 'data-cc-true') === '75' && await D.attr('[data-cc] path.cm-wave', 'd') !== d0 && +(await D.attr('[data-cc] rect.cm-band', 'height')) < band0, 'vasodilate: the wave and its shaded band shrink, the true volume does not move, and the monitor reads low');
  ok(/vasoplegic/.test(await D.txt('[data-cc] .cm-sl-v >> nth=0')), 'the slider names the tone');
  await page.click('[data-cc-mode="cal"]'); c = await cc(); ok(c.shown === 75 && c.cls === 'v0' && /Just calibrated/.test(c.t) && /cold bolus/.test(await D.txt('[data-cc-note]')), 'calibrate: right again');
  await page.click('[data-cc-mode="stale"]'); c = await cc(); ok(c.shown === 45 && c.cls === 'v2', 'a calibration from before the change: 40% low');
  await D.slide('[data-cc-tone]', 1.4); c = await cc(); ok(c.shown > 100 && /high/.test(c.t), 'constrict: it reads high');
  await page.click('[data-cc-mode="auto"]'); await D.slide('[data-cc-tone]', 1); await D.slide('[data-cc-sv]', 50); c = await cc(); ok(c.shown === 50 && /CO printed 4\.0, true 4\.0/.test(c.t), 'a change in stroke volume at a steady tone is followed exactly');
  await D.slide('[data-cc-hr]', 100); ok(/CO printed 5\.0/.test((await cc()).t), 'heart rate enters the output');

  // ================================================================ SVV
  ok(await D.count('[data-sv] [data-ev-f]') === 4 && await D.count('[data-sv-flag]') === 6 && await D.attr('[data-sv-read]', 'data-sv-read') === 'vn', 'four fields and six ticks; empty reads nothing');
  await page.click('[data-sv] [data-ev-ex]'); await page.waitForSelector('[data-sv-read]');
  ok(await D.attr('[data-sv-read]', 'data-sv-read') === 'v1' && /does not rule out/.test(await D.txt('[data-sv-read]')) && await D.count('[data-sv-fail="vt"]') === 1 && await D.count('[data-sv-test="vtc"]') === 1 && await D.attr('[data-sv-ratio]', 'data-sv-ratio') === '4.4', 'the example (8% on 6 mL/kg): not excluded, and the tidal-volume challenge');
  await page.fill('[data-sv] [data-ev="svv"]', '16'); ok(await D.attr('[data-sv-read]', 'data-sv-read') === 'v0' && await D.count('[data-sv-test]') === 0, '16% on 6 mL/kg still counts');
  ok(await page.evaluate(() => document.activeElement && document.activeElement.getAttribute('data-ev')) === 'svv', 'typing does not lose the caret');
  await page.click('[data-sv-flag="irregular"]'); ok(await D.attr('[data-sv-read]', 'data-sv-read') === 'v2' && /Do not read 16%/.test(await D.txt('[data-sv-read]')) && await D.count('[data-sv-test="plr"]') === 1 && await D.attr('[data-sv-flag="irregular"]', 'aria-pressed') === 'true', 'tick AF: do not read it; do a leg raise');
  await page.fill('[data-sv] [data-ev="vt"]', '99'); ok(await D.attr('[data-sv] [data-ev-f="vt"]', 'data-state') === 'bad' && /Outside/.test(await D.txt('[data-sv] [data-ev-msg="vt"]')), 'an impossible entry is flagged at its field');
  await page.click('[data-sv] [data-ev-clear]'); await page.waitForSelector('[data-sv-read]'); ok(await D.attr('[data-sv-read]', 'data-sv-read') === 'vn' && await page.inputValue('[data-sv] [data-ev="svv"]') === '' && await D.count('[data-sv-flag][aria-pressed="true"]') === 0, 'Clear clears');

  // ================================================================ the HemoSphere
  const lit = () => page.$$eval('[data-cs-param][data-on="true"]', a => a.map(e => e.getAttribute('data-cs-param')).join());
  ok(await D.count('[data-cs-sensor]') === 8 && await D.count('[data-cs-param]') === 15 && await lit() === 'co,sv,svv,ppv,bp,svr' && await D.attr('[data-cs-count]', 'data-cs-count') === '6', 'a FloTrac sensor to start with: six numbers');
  await page.click('[data-cs-sensor="iq"]'); ok(/hpi/.test(await lit()) && /eadyn/.test(await lit()) && /FloTrac sensor \+ Acumen IQ sensor/.test(await D.txt('[data-cs-param="co"]')), 'add the Acumen IQ sensor: HPI, Ea dyn and dP/dt appear');
  await page.click('[data-cs-kit="shock"]'); ok(await lit() === 'co,sv,cvp,pap,svr,pvr,rvef,svo2' && await D.count('[data-cs-sensor][aria-pressed="true"]') === 3, 'the cardiogenic-shock set-up: a Swan, a transducer and the oximetry cable');
  await page.click('[data-cs-sensor="dpt"]'); ok(!/pap/.test(await lit()) && /also needs TruWave transducer/.test(await D.txt('[data-cs-param="pap"]')), 'unplug the transducer: PA pressures go, and the tile says what is missing');
  await page.click('[data-cs-kit="none"]'); ok(await lit() === '' && await D.attr('[data-cs-count]', 'data-cs-count') === '0', 'nothing plugged in, nothing shown');
  await page.click('[data-cs-kit="ward"]'); ok(/hpi/.test(await lit()) && await D.attr('[data-cs-sensor="cuffiq"]', 'aria-pressed') === 'true', 'the finger-cuff set-up');
  ok(await D.count('.learn-body > details.edu-fold') === 2 && /at least one minute/.test(await page.$eval('.learn-body > details.edu-fold', e => e.textContent)) && await D.count('.learn-body .srcs li') === 9, 'HPI and the set-up are folded; nine sources');

  // ================================================================ the cuff
  await D.go('mon_cuff', '[data-cf]');
  ok(await D.count('[data-cf] svg.cm-svg') === 1 && /Physiocal every 70 beats/.test(await D.txt('[data-cf-verdict]')) && await D.attr('[data-cf-verdict]', 'data-cf-verdict') === 'v0', 'a warm finger: Physiocal at 70 beats');
  const artR = async (t) => { await page.evaluate((x) => window.__cmon.tick(x), t); return +(await D.attr('[data-cf] circle.cm-art', 'r')); };
  ok(await artR(1.02) === 6 && await artR(1.1) === 6 && await artR(1.4) === 6, 'clamp on: the artery keeps its size through the beat');
  const p1 = await D.attr('[data-cf] path.cm-wave', 'd'); await artR(2.3); ok(await D.attr('[data-cf] path.cm-wave', 'd') !== p1 && /Cuff pressure \d+ mm Hg/.test(await D.txt('[data-cf] svg')), 'and the cuff pressure follows the pulse');
  await page.click('[data-cf-clamp="false"]'); const ra = await artR(1.02), rb = await artR(1.1); ok(ra !== rb && /Clamp off/.test(await D.txt('[data-cf-verdict]')) && /pulsing/.test(await D.txt('[data-cf] svg')), 'clamp off: the artery pulses under a fixed cuff');
  await page.click('[data-cf-clamp="true"]'); await page.click('[data-cf-perf="cold"]'); ok(/every 10 beats/.test(await D.txt('[data-cf-verdict]')) && await D.attr('[data-cf-verdict]', 'data-cf-verdict') === 'v2', 'a cold finger: Physiocal never settles');
  ok(await artR(60 / 72 * 11.5) !== 6 && /Physiocal/.test(await D.txt('[data-cf] svg')), 'during a Physiocal the clamp lets go');
  await D.slide('[data-cf-height]', 20); ok(await D.attr('[data-cf-height-out]', 'data-cf-height-out') === '0.0' && /removes 16 mm Hg/.test(await D.txt('[data-cf-height-out]')), 'hand 20 cm down with the reference sensor: corrected');
  await page.uncheck('[data-cf-hrs]'); ok(await D.attr('[data-cf-height-out]', 'data-cf-height-out') === '15.6' && /16 mm Hg high/.test(await D.txt('[data-cf-height-out]')), 'without it: 16 mm Hg high');
  await page.check('[data-cf-hrs]'); await D.slide('[data-cf-height]', 0);
  ok(await page.locator('.learn-body table tbody tr').count() === 3 && await D.count('[data-go-topic="hemo_echo"]') === 1, 'the other three no-needle monitors in a table, and a link to echo');

  // ================================================================ thermodilution
  await D.go('mon_tptd', '[data-ct]');
  const tv = (k) => D.attr('[data-ct-out="' + k + '"]', 'data-v'), says = () => page.$$eval('[data-ct-say]', a => a.map(e => e.getAttribute('data-ct-say') + ':' + e.querySelector('b').textContent).join(' | '));
  ok(await D.count('[data-ct-state]') === 5 && await tv('gedi') === '740' && await tv('elwi') === '6.0' && /^v0:.*\| v0:Lungs dry \| v0:/.test(await says()) && await D.count('[data-ct-out].off') === 0, 'normal: every number in range');
  ok(await D.count('[data-ct-sum]') === 5 && /2\d\d\d − \d+ = 14\d\d mL/.test(await D.txt('[data-ct-sum="gedv"]')), 'the arithmetic is written out');
  const curve0 = await D.attr('[data-ct] path.cm-td', 'd');
  await page.click('[data-ct-state="ards"]'); ok(await tv('elwi') === '18.0' && await tv('pvpi') === '3.6' && /Pulmonary oedema/.test(await says()) && /a leak/.test(await D.txt('[data-ct-read]')) && await D.attr('[data-ct] path.cm-td', 'd') !== curve0, 'ARDS: wet lungs by leak, and a different curve');
  await page.click('[data-ct-state="pump"]'); ok(/hydrostatic/.test(await D.txt('[data-ct-read]')) && /Systolic function low/.test(await says()) && /Preload volume high/.test(await says()) && /mean transit 4\d/.test(await D.txt('[data-ct] svg')), 'cardiogenic oedema: full, weak, wet by pressure, and a long transit');
  await D.slide('[data-ct-elwi]', 5); ok(/Lungs dry/.test(await says()) && await tv('elwi') === '5.0', 'dry the lungs with the slider');
  await D.slide('[data-ct-gedi]', 560); await D.slide('[data-ct-ci]', 3); ok(/Preload volume low/.test(await says()) && await D.count('[data-ct-out="gedi"].off') === 1, 'empty the heart');
  await page.click('[data-ct-state="normal"]'); ok(await tv('gedi') === '740' && await page.inputValue('[data-ct-gedi]') === '740', 'a preset resets the sliders');
  ok(await D.count('.learn-body > details.edu-fold') === 2 && await D.count('.learn-body .srcs li') === 3, 'normal values and the pitfalls are folded; three sources');

  // ================================================================ the rest of the app is where it was
  await page.click('.vw[data-view="home"]'); await page.waitForSelector('[data-home]');
  ok(await page.evaluate(() => { window.__pft.setMode('labs'); const n = document.querySelectorAll('[data-lib-row="lab:mon_co"]').length; window.__pft.setMode('home'); return n; }) === 1 && await page.evaluate(() => { window.__pft.setMode('labs'); const n = document.querySelectorAll('[data-lib-row="lab:mon_tptd"]').length; window.__pft.setMode('home'); return n; }) === 1, 'the home page points at the new pages');
  await side(page, 'cc'); ok(/Output without a Swan/.test(await D.txt('[data-home-tile="monitor"]')), 'and so does the monitoring card on the critical care side');
  await D.go('mon_screen', '[data-monscreen]'); ok(await D.count('.ln-btn[data-topic="mon_screen"][aria-current]') === 1, 'the older scenario lab still opens');
  const keys = await page.evaluate(() => { try { return Object.keys(localStorage).sort().join(); } catch (e) { return 'x'; } });
  ok(keys.split(',').every(k => /^pft\./.test(k)) && !/cmon|svv/.test(keys), 'nothing typed into the tools was stored (' + keys + ')');
  ok(errs.length === 0, 'no page errors: ' + errs.join(' | '));

  console.log((fails ? 'FAILED' : 'ok') + ' — e2e15: ' + passes + ' passed, ' + fails + ' failed');
  await browser.close(); process.exit(fails ? 1 : 0);
})();
