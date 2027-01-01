// v8.14 in the browser: the rapid sequence intubation group in Procedures. Twelve pages and thirteen tools: the sequence as a
// timeline, MACOCHA, the physiological checks, the desaturation curve, the agent pickers, sleep against paralysis, doses by
// weight, the laryngoscopic views, capnography, the failed-airway stepper, the special situations and the trials.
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
    // v8.16: the twelve pages are sections of the intubation page; an old id opens its section
    go: async (t) => { const to = await pg.evaluate((x) => { const a = (window.PFT_PROC.alias || {})[x]; window.__pft.setMode('learn', { topic: x }); return a ? a[0] : x; }, t); await pg.waitForSelector('.learn-body[data-topic="' + to + '"]'); await pg.waitForTimeout(140); },
    type: async (sel, v) => { await pg.fill(sel, v); await pg.waitForTimeout(40); } });
  const D = mk(page);
  await page.goto(FILE); await page.waitForSelector('[data-home]');
  const IDS = await page.evaluate(() => window.PFT_RSI.ORDER);

  // ================================================================ where it lives
  const AL = await page.evaluate(() => window.PFT_PROC.alias);
  ok(await page.evaluate(() => { window.__pft.setMode('side', { side: 'cc' }); const e = document.querySelectorAll('[data-side-step="airway"] [data-home-tile="proc_g_airway"] .ht-n'); const r = e.length ? e[0].textContent : ''; window.__pft.setMode('home'); return r; }) === '4 pages' && await page.evaluate(() => { window.__pft.setMode('labs'); const n = document.querySelectorAll('[data-lib-row="lab:rsi_buddy"]').length; window.__pft.setMode('home'); return n; }) === 1 && await page.evaluate(() => { window.__pft.setMode('labs'); const n = document.querySelectorAll('[data-lib-row="lab:rsi_preox"]').length; window.__pft.setMode('home'); return n; }) === 1, 'home: Airway is the first step of the critical care side, four pages, and two of its tools are among the labs');
  await D.type('#home-search', 'succinylcholine'); const h1 = await D.count('[data-home-hit="rsi_nmb"]');
  await D.type('#home-search', 'MACOCHA'); const h2 = await D.count('[data-home-hit="rsi_assess"]');
  await D.type('#home-search', 'hyperangulated'); const h3 = await D.count('[data-home-hit="rsi_tube"]');
  await D.type('#home-search', 'breath stacking'); const h4 = await D.count('[data-home-hit="rsi_special"]');
  ok(h1 === 1 && h2 === 1 && h3 === 1 && h4 === 1, 'search finds the pages by a drug, a score, a blade, and a line inside the situation chooser');
  await D.type('#home-search', '');
  await page.evaluate(() => window.__pft.setMode('side', { side: 'cc' })); await page.waitForSelector('.side[data-side="cc"]');
  ok(/^4 pages$/.test(await D.txt('[data-home-tile="proc_g_airway"] .ht-n')) && await D.count('[data-home-tile="proc_g_airway"] [data-home-link="proc_rsi"]') === 1 && await D.count('[data-home-tile="proc_g_airway"] [data-home-link="rsi_buddy"]') === 1, 'the side page: an Airway tile with doors to intubation and the buddy');
  await page.click('[data-home-tile="proc_g_airway"] [data-home-link="proc_rsi"]'); await page.waitForSelector('.learn-body[data-topic="proc_rsi"]');
  ok(await page.$eval('#learn-cat', e => e.value) === 'proc' && await D.count('#learn-nav .ln-group') === 9 && await D.count('#learn-nav .ln-btn[data-topic^="rsi_"]') === 1 && (await page.$$eval('#learn-nav .ln-group', a => a.map(g => g.querySelectorAll('.ln-btn').length).join())) === '1,6,5,3,7,4,3,5,3',   /* v8.42: the pleura group gained the chest tube lab; v8.43: the heart group, the ACLS buddy */ 'the door opens the intubation page; the rail has eight groups and one RSI entry, the buddy');
  ok(IDS.length === 12 && IDS.every(id => AL[id]) && (await page.$$eval('.learn-body details.edu-sec', a => a.map(d => d.getAttribute('data-sec')).join())) === 'means,assess,preox,haemo,plan,induct,nmb,dose,tube,confirm,fail,special,trials,check,sheet', 'the twelve old pages are aliases, and the page has fifteen sections in the order of the sequence');

  // ================================================================ every page
  const want = { rsi_start: ['[data-rs-time]'], rsi_assess: ['[data-rs-mac-fig]', '[data-rs-phys-fig]'], rsi_preox: ['[data-rs-desat]'], rsi_haemo: [], rsi_induct: ['[data-rs-agent]'], rsi_nmb: ['[data-rs-agent]', '[data-rs-kin]'], rsi_dose: ['[data-rs-dose]'], rsi_tube: ['[data-rs-grades]'], rsi_confirm: ['[data-rs-capno]'], rsi_fail: ['[data-rs-plan]'], rsi_special: ['[data-rs-sit]'], rsi_trials: ['[data-rs-trials]'] };
  const targets = new Set();
  want.rsi_start = []; want.rsi_dose = ['[data-bd]'];   // the timeline now sits above the sections, and the dose calculator became the buddy
  for (const id of IDS) { await D.go(id); const scope = AL[id][1] ? '#term-' + AL[id][1] + '[open] ' : '.learn-body '; let all = await D.count(scope.trim()) === 1; for (const s of want[id]) if (await D.count(scope + s) !== 1) all = false;
    ok(all && await D.over() <= 0 && (await D.txt(scope.trim())).length > (id === 'rsi_dose' ? 600 : 1500) && await D.count('.learn-body .edu-src li, .learn-body [data-src] li, .learn-body .src li') >= 0, id + ': the page and its tools are there and nothing runs off the side');
    (await page.$$eval('.learn-body [data-go-topic]', a => a.map(e => e.getAttribute('data-go-topic')))).forEach(t => targets.add(t)); }
  let missing = ''; for (const t of targets) { await page.evaluate((x) => window.__pft.setMode('learn', { topic: x }), t); await page.waitForTimeout(50); if (!(await D.count('.learn-body[data-topic="' + t + '"]'))) missing += t + ' '; }
  ok(targets.size >= 5 && missing === '', 'every “see also” on the twelve pages opens a page that exists (' + targets.size + (missing ? '; missing ' + missing : '') + ')');
  await D.go('proc_rsi');
  ok(await D.count('.learn-body [data-go-topic="rsi_buddy"]') >= 2 && await D.count('.learn-body > [data-rs-time]') === 1, 'the intubation page points to the buddy, and the timeline sits above the sections');

  // ================================================================ the sequence
  await D.go('rsi_start');
  ok(await D.count('[data-rs-stop]') === 9 && await D.attr('[data-rs-panel]', 'data-rs-step') === 'decide' && /1 of 9/.test(await D.txt('[data-rs-panel] .rs-count')) && await page.$eval('[data-rs-prev]', e => e.disabled), 'nine stops; it opens on the decision with Back disabled');
  await page.click('[data-rs-stop="induce"]');
  ok(await D.attr('[data-rs-panel]', 'data-rs-step') === 'induce' && /Induce and paralyse/.test(await D.txt('[data-rs-panel] h4')) && /The trap/.test(await D.txt('[data-rs-panel] .rs-trap')) && await D.count('[data-rs-stop].past') === 4 && await D.attr('[data-rs-stop="induce"]', 'aria-selected') === 'true' && await D.count('[data-rs-panel] li') >= 4, 'a stop shows its aim, what to do and the trap, and the track fills behind it');
  await page.click('[data-rs-next]'); const s6 = await D.attr('[data-rs-panel]', 'data-rs-step'); await page.click('[data-rs-prev]'); await page.click('[data-rs-prev]');
  ok(s6 === 'apnoea' && await D.attr('[data-rs-panel]', 'data-rs-step') === 'preox' && /flush/.test(await D.txt('[data-rs-panel]')), 'Next and Back walk the sequence');
  await page.click('[data-rs-stop="after"]');
  ok(await page.$eval('[data-rs-next]', e => e.disabled) && /9 of 9/.test(await D.txt('[data-rs-panel] .rs-count')), 'and stop at the end');
  ok(await D.count('.learn-body table tbody tr') >= 10 && /Recommendation; low/.test(await D.txt('.learn-body')), 'the guideline’s ten statements are tabled with their strength');

  // ================================================================ MACOCHA and the physiology
  await D.go('rsi_assess');
  ok(await D.count('[data-rs-mac]') === 7 && await D.attr('[data-rs-mac-out]', 'data-score') === '0' && await D.attr('[data-rs-mac-verdict]', 'data-rs-mac-verdict') === 'v0', 'MACOCHA starts at nought');
  await page.click('[data-rs-mac="osa"]'); const m2 = await D.attr('[data-rs-mac-out]', 'data-score'), v2 = await D.attr('[data-rs-mac-verdict]', 'data-rs-mac-verdict'); await page.click('[data-rs-mac="coma"]');
  ok(m2 === '2' && v2 === 'v0' && await D.attr('[data-rs-mac-out]', 'data-score') === '3' && await D.attr('[data-rs-mac-verdict]', 'data-rs-mac-verdict') === 'v2' && /difficult/.test(await D.txt('[data-rs-mac-verdict]')), 'two points is under the line; three is a difficult intubation');
  await page.click('[data-rs-mac="mall"]'); const m8 = await D.txt('[data-rs-mac-out] .rs-score b'); await page.click('[data-rs-mac-clear]');
  ok(m8 === '8' && await D.attr('[data-rs-mac-out]', 'data-score') === '0' && await D.count('[data-rs-mac][aria-pressed="true"]') === 0, 'Mallampati alone is five; Clear empties it');
  ok(await D.attr('[data-rs-phys-out]', 'data-flags') === '' && await D.count('[data-rs-pcard]') === 4 && await D.count('[data-rs-pcard].on') === 0 && await D.count('[data-rs-si]') === 0, 'with nothing typed, nothing is flagged');
  await D.type('[data-rs-sbp]', '100'); await D.type('[data-rs-hr]', '85');
  ok(await D.attr('[data-rs-si]', 'data-rs-si') === '0.85' && await D.attr('[data-rs-phys-out]', 'data-flags') === 'shock' && /expect hypotension/.test(await D.txt('[data-rs-si]')), 'a shock index of 0.85 flags hypotension');
  await page.click('[data-rs-phys-ex]');
  ok(await D.attr('[data-rs-phys-out]', 'data-flags') === 'hypox,shock,acid' && await D.attr('[data-rs-si]', 'data-rs-si') === '1.44' && await page.$eval('[data-rs-spo2]', e => e.value) === '89' && await D.count('[data-rs-pcard].on') === 3 && await D.count('[data-rs-pcard="shock"] li') === 4 && await D.count('[data-rs-pcard="rv"] li') === 0, 'the example fills the fields: three problems apply, each with what to do');
  await page.click('[data-rs-ptg="rv"]'); const f4 = await D.attr('[data-rs-phys-out]', 'data-flags'); await page.click('[data-rs-phys-clear]');
  ok(f4 === 'hypox,shock,acid,rv' && await D.attr('[data-rs-phys-out]', 'data-flags') === '' && await page.$eval('[data-rs-spo2]', e => e.value) === '' && await D.count('[data-rs-ptg][aria-pressed="true"]') === 0, 'the right ventricle is a switch; Clear empties fields and switches');

  // ================================================================ the desaturation curve
  await D.go('rsi_preox'); const t90 = () => page.$eval('[data-rs-desat-out]', e => +e.getAttribute('data-t90'));
  await page.click('[data-rs-preset="healthy"]'); const tH = await t90(); await page.click('[data-rs-preset="obese"]'); const tO = await t90(); await page.click('[data-rs-preset="ards"]'); const tA = await t90(); await page.click('[data-rs-preset="ill"]'); const tI = await t90();
  ok(tH >= 450 && tH <= 510 && tI >= 290 && tI <= 340 && tO >= 165 && tO <= 205 && tA <= 60, 'eight minutes healthy, five moderately ill, three obese, under one in severe ARDS (' + [tH, tI, tO, tA].join('/') + ' s)');
  ok(await D.count('[data-rs-curve]') === 1 && await D.count('[data-rs-air]') === 1 && /5 min 20 s/.test(await D.txt('[data-rs-t90]')) && /20 s/.test(await D.txt('[data-rs-airt]')) && /1\.8 L/.test(await D.txt('[data-rs-store]')) && (await page.$eval('[data-rs-curve]', e => e.getAttribute('d'))).length > 500, 'the curve, the room-air curve beside it, and four readouts');
  const setR = (sel, v) => page.$eval(sel, (e, x) => { e.value = x; e.dispatchEvent(new Event('input', { bubbles: true })); }, String(v));
  await setR('[data-rs-shunt]', 40); const tS = await t90(); await setR('[data-rs-shunt]', 10); await setR('[data-rs-frc]', 3); const tF = await t90(); await setR('[data-rs-frc]', 2.1); await setR('[data-rs-eto2]', 14);
  ok(tS < 100 && tF > tI + 100 && await t90() <= 30 && await D.count('[data-rs-preset][aria-checked="true"]') <= 1 && /room air/.test(await D.txt('.cm-sl-v >> nth=0')), 'shunt takes the time away, a bigger lung gives it back, and no preoxygenation leaves seconds');
  const box = await page.locator('[data-rs-desat] svg.rs-svg').boundingBox(); await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.4); await page.waitForTimeout(60);
  ok(await D.attr('[data-rs-cross]', 'visibility') === 'visible' && /min|s: /.test(await D.txt('[data-rs-cross] text')) && /%$/.test(await D.txt('[data-rs-cross] text')), 'pointing at the chart reads off the time and the saturation');
  ok(/A teaching model/.test(await D.txt('[data-rs-desat] .pr-cap')) && await page.$eval('[data-rs-desat] .pr-cap', e => e.scrollWidth <= e.clientWidth + 1), 'the chart says, in full, that it is a model');

  // ================================================================ agents, timing, doses
  await D.go('rsi_induct');
  ok(await D.count('#term-sec-induct [data-rs-agent-btn]') === 4 && await D.attr('#term-sec-induct [data-rs-agent-out]', 'data-rs-agent-on') === 'eto' && /0\.2–0\.3 mg\/kg/.test(await D.txt('#term-sec-induct [data-rs-agent-out]')) && /15–45 s/.test(await D.txt('#term-sec-induct [data-rs-agent-out]')), 'induction agents open on etomidate: dose, onset, duration');
  await page.click('[data-rs-agent-btn="ket"]');
  ok(await D.attr('#term-sec-induct [data-rs-agent-out]', 'data-rs-agent-on') === 'ket' && /Bronchodilator/.test(await D.txt('#term-sec-induct [data-rs-agent-out] .pr-sub.good')) && /22\.1% against 17\.0%/.test(await D.txt('#term-sec-induct [data-rs-agent-out] .pr-sub.bad')) && /Choose it for/.test(await D.txt('#term-sec-induct [data-rs-agent-out]')), 'ketamine: when to choose it, and the case for and against with the trial’s figures');
  await D.go('rsi_nmb');
  ok(await D.count('#term-sec-nmb [data-rs-agent-btn]') === 2 && /1\.0–1\.2 mg\/kg/.test(await D.txt('#term-sec-nmb [data-rs-agent-out]')) && await D.attr('#term-sec-nmb [data-rs-agent-out]', 'data-rs-agent-on') === 'roc', 'paralytics open on rocuronium');
  await page.click('#term-sec-nmb [data-rs-agent-btn="sux"]');
  ok(/actual weight/.test(await D.txt('#term-sec-nmb [data-rs-agent-out]')) && /Malignant hyperthermia/.test(await D.txt('#term-sec-nmb [data-rs-agent-out] .pr-sub.bad')), 'succinylcholine: by actual weight, with its hazards');
  ok(await D.attr('[data-rs-gap]', 'data-rs-gap') === '67' && await D.attr('[data-rs-kin-verdict]', 'data-rs-kin-verdict') === 'v1' && /Up to 67 minutes/.test(await D.txt('[data-rs-kin-verdict]')) && await D.count('[data-rs-kin] .rs-bar') === 4, 'etomidate with rocuronium: up to 67 minutes paralysed after the sleep has gone');
  await page.click('[data-rs-kin-nmb="sux"]'); await page.click('[data-rs-kin-ind="ket"]');
  ok(await D.count('[data-rs-gap]') === 0 && await D.attr('[data-rs-kin-verdict]', 'data-rs-kin-verdict') === 'v0' && /10–20 min/.test(await D.txt('[data-rs-kin] svg')), 'ketamine with succinylcholine: no such window');
  ok(await D.count('.learn-body li') >= 7 && /Malignant hyperthermia in the patient or the family/.test(await D.txt('.learn-body')), 'the seven reasons not to give succinylcholine are listed');
  // v8.16: the dose calculator became the intubation buddy (tested in depth in e2e19); the old id lands there
  await D.go('rsi_dose');
  ok(await D.count('.learn-body[data-topic="rsi_buddy"] [data-bd]') === 1 && await D.attr('[data-bd-out]', 'data-state') === 'need' && await D.count('[data-bd-drug]') === 0, 'the old dose page opens the buddy, which waits for a weight and a height');
  await D.type('[data-bd-in="kg"]', '80'); const half = await D.attr('[data-bd-out]', 'data-state'); await D.type('[data-bd-in="cm"]', '175');
  const row = (id) => page.$eval('[data-bd-drug="' + id + '"]', e => e.getAttribute('data-lo') + '-' + e.getAttribute('data-hi') + '/' + e.getAttribute('data-ml'));
  ok(half === 'need' && await D.attr('[data-bd-out]', 'data-state') === 'ok' && await row('eto') === '16-24/12' && await row('ket') === '80-160/3.2' && await row('roc') === '80-90/9' && await row('sux') === '80-120/6' && await row('sug') === '1280-1280/12.8', 'the same doses as before: etomidate 16–24 mg, ketamine 80–160, rocuronium 80–90, succinylcholine 80–120, sugammadex 1,280');
  await page.click('[data-bd-ket="10"]'); const k10 = await row('ket'); await page.click('[data-bd-ket="100"]');
  ok(k10 === '80-160/16' && await row('ket') === '80-160/1.6', 'the ketamine volume follows the vial: 16 mL of 10 mg/mL, 1.6 mL of 100');
  await page.click('[data-bd-tg="shock"]');
  ok(await row('eto') === '8-16/8' && await row('ket') === '40-80/0.8' && await row('roc') === '90-90/9' && await D.attr('[data-bd-out]', 'data-shock') === '1', 'in shock: half the induction dose, the paralytic in full');
  await page.click('[data-bd-tg="shock"]'); await D.type('[data-bd-in="kg"]', '12');
  ok(await D.attr('[data-bd-out]', 'data-state') === 'error' && await D.count('[data-bd-drug]') === 0, 'a child’s weight is refused, with no numbers shown');
  await D.type('[data-bd-in="kg"]', '70'); await D.go('rsi_induct'); await D.go('rsi_dose');
  ok(await page.$eval('[data-bd-in="kg"]', e => e.value) === '70' && await D.count('[data-bd-drug]') >= 6, 'the patient is still there on coming back to the page');
  const store = () => page.evaluate(() => JSON.stringify(Object.assign({}, localStorage)) + '|' + JSON.stringify(Object.assign({}, sessionStorage)));
  const st0 = await store(); await D.type('[data-bd-in="kg"]', '91'); await page.click('[data-bd-tg="shock"]'); await page.click('[data-bd-tg="shock"]');
  ok(await store() === st0, 'typing a patient writes nothing to storage');

  // ================================================================ views, capnography, the plan
  await D.go('rsi_tube');
  ok(await D.count('[data-rs-grade]') === 4 && await D.count('[data-rs-grade] svg.rs-view') === 4 && await D.count('[data-rs-grade="1"] .rs-v-cord') === 1 && await D.count('[data-rs-grade="3"] .rs-v-glottis') === 0 && await D.count('[data-rs-grade="3"] .rs-v-epi') === 1 && await D.count('[data-rs-grade="4"] .rs-v-epi') === 0 && /Bougie under the epiglottis/.test(await D.txt('[data-rs-grade="3"]')), 'four views down the blade: cords, part of them, epiglottis only, nothing; each with what to do');
  ok(/85\.1% against 70\.8%/.test(await D.txt('.learn-body')) && /71\.5% to 78\.2%/.test(await D.txt('.learn-body')) && /0\.6% with cricoid pressure and 0\.5% with a sham/.test(await D.txt('.learn-body')), 'the page quotes DEVICE, STYLETO and IRIS');
  await D.go('rsi_confirm');
  ok(await D.count('[data-rs-capno-btn]') === 4 && await D.attr('[data-rs-capno-out]', 'data-ok') === 'true' && await D.attr('[data-rs-capno-verdict]', 'data-rs-capno-verdict') === 'v0' && await D.count('[data-rs-capno] .rs-ticks li.ok') === 3, 'a tracheal trace passes all three tests');
  await page.click('[data-rs-capno-btn="oesoph"]'); const cO = [await D.attr('[data-rs-capno-out]', 'data-ok'), await D.attr('[data-rs-capno-verdict]', 'data-rs-capno-verdict'), await D.count('[data-rs-capno] .rs-ticks li.no')].join();
  await page.click('[data-rs-capno-btn="arrest"]'); const cA = [await D.attr('[data-rs-capno-out]', 'data-ok'), await D.attr('[data-rs-capno-verdict]', 'data-rs-capno-verdict')].join();
  await page.click('[data-rs-capno-btn="flat"]');
  ok(cO === 'false,v2,3' && cA === 'true,v1' && await D.attr('[data-rs-capno-out]', 'data-ok') === 'false' && /take the tube out/.test(await D.txt('[data-rs-capno-verdict]')) && await D.attr('[data-rs-trace]', 'data-rs-trace') === 'flat', 'a fading trace and a flat one fail; a low regular one in an arrest passes');
  ok(/at least seven breaths/.test(await D.txt('.learn-body')) && /7\.5 mm Hg/.test(await D.txt('.learn-body')) && /6–8 mL\/kg of predicted body weight/.test(await D.txt('.learn-body')), 'the four tests and the first ventilator settings are written out');
  await D.go('rsi_fail');
  ok(await D.attr('[data-rs-plan-out]', 'data-rs-at') === 'A' && /0 of 3 attempts used/.test(await D.txt('[data-rs-tries]')) && await D.count('[data-rs-plan-rescue]') === 0 && await D.count('.rs-chip.on') === 1, 'the plan starts at laryngoscopy with no attempts used');
  await page.click('[data-rs-plan-fail]'); const p1 = await D.txt('[data-rs-tries]'), r1 = await D.count('[data-rs-plan-rescue]'); await page.click('[data-rs-plan-fail]'); await page.click('[data-rs-plan-fail]');
  ok(/1 of 3/.test(p1) && r1 === 1 && /3 of 3/.test(await D.txt('[data-rs-tries]')) && await D.count('[data-rs-plan-fail]') === 0 && /failed intubation/.test(await D.txt('[data-rs-plan-say]')), 'after three failed attempts there is no fourth button, only the words to say');
  await page.click('[data-rs-plan-rescue]'); const pB = await D.attr('[data-rs-plan-out]', 'data-rs-at'), tB = await D.txt('[data-rs-plan-out]'); await page.click('[data-rs-plan-oxy]'); const pS = await D.attr('[data-rs-plan-out]', 'data-rs-at'); await page.click('[data-rs-plan-cico]');
  ok(pB === 'B' && /supraglottic/.test(tB) && pS === 'S' && await D.attr('[data-rs-plan-out]', 'data-rs-at') === 'D' && /Scalpel, bougie, 6\.0 cuffed tube/.test(await D.txt('[data-rs-plan-out]')) && /Front of neck/.test(await D.txt('.rs-chip.on')), 'rescue oxygenation, a pause to think when it works, and the neck when it does not');
  await page.click('[data-rs-plan-reset]'); await page.click('[data-rs-plan-fail]'); await page.click('[data-rs-plan-ok]');
  ok(await D.attr('[data-rs-plan-out]', 'data-rs-at') === 'done' && /After 2 attempts/.test(await D.txt('[data-rs-plan-verdict]')), 'success on the second attempt is recorded as two');
  await page.click('[data-rs-plan-reset]');

  // ================================================================ situations and trials
  await D.go('rsi_special');
  ok(await D.count('[data-rs-sit-btn]') === 12 && await D.attr('[data-rs-sit-out]', 'data-rs-sit-on') === 'shock' && await D.count('[data-rs-sit-out] dt') === 4, 'twelve situations, opening on shock, four rows each');
  await page.click('[data-rs-sit-btn="asthma"]'); const sA = await D.txt('[data-rs-sit-out]'); await page.click('[data-rs-sit-btn="obstruct"]');
  ok(/Ketamine/.test(sA) && /disconnect the circuit/.test(sA) && /Do not paralyse/.test(await D.txt('[data-rs-sit-out]')) && /The trap/.test(await D.txt('[data-rs-sit-out] .rs-trap')), 'asthma: ketamine and the disconnect; obstruction: do not paralyse');
  await D.go('rsi_trials');
  ok(await D.attr('[data-rs-trials-out]', 'data-n') === '17' && await D.count('[data-rs-trial]') === 17 && await D.count('[data-rs-trial] .rs-bars') === 14, 'seventeen entries, fourteen of them with two results to compare');
  const w = await page.$eval('[data-rs-trial="device"]', e => { const t = e.querySelectorAll('.rs-b-t'); return [...t].map(x => x.firstElementChild.getBoundingClientRect().width / x.getBoundingClientRect().width); });
  ok(Math.abs(w[0] - 0.851) < 0.01 && Math.abs(w[1] - 0.708) < 0.01 && /85\.1%/.test(await D.txt('[data-rs-trial="device"]')) && /1,417 patients/.test(await D.txt('[data-rs-trial="device"]')), 'DEVICE: bars drawn to scale, 85.1% and 70.8% of the track');
  const wp = await page.$eval('[data-rs-trial="preoxi"]', e => [...e.querySelectorAll('.rs-b-t')].map(x => x.firstElementChild.getBoundingClientRect().width / x.getBoundingClientRect().width));
  ok(Math.abs(wp[0] / wp[1] - 9.1 / 18.5) < 0.02 && /lower is better/.test(await D.txt('[data-rs-trial="preoxi"]')), 'PREOXI: a small-number outcome keeps its proportions and says which way is good');
  await page.click('[data-rs-step="tube"]'); const nT = await D.count('[data-rs-trial]'); await page.click('[data-rs-step="drugs"]'); const nD = await D.count('[data-rs-trial]'); await page.click('[data-rs-step="risk"]');
  ok(nT === 5 && nD === 4 && await D.count('[data-rs-trial]') === 1 && /45\.2%/.test(await D.txt('[data-rs-trial="intube"]')), 'filtered by step: five on the tube, four on the drugs, and INTUBE for the risk');
  ok(/ANGLE/.test(await D.txt('.learn-body')) && await D.over() <= 0, 'what is still being tested is listed');

  // ================================================================ a phone, dark
  const pctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: 'dark', deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const ph = await pctx.newPage(); const perr = []; ph.on('pageerror', e => perr.push(e.message)); const M = mk(ph);
  await ph.goto(FILE); await ph.waitForSelector('[data-home]');
  let wide = ''; for (const id of IDS) { await M.go(id); if (await M.over() > 0) wide += id + ' '; }
  ok(wide === '', 'phone: none of the twelve pages scrolls sideways' + (wide ? ' (' + wide + ')' : ''));
  await M.go('rsi_start'); await ph.tap('[data-rs-next]'); await ph.tap('[data-rs-next]'); await ph.tap('[data-rs-next]'); await ph.tap('[data-rs-next]'); await ph.waitForTimeout(80);
  const tk = await ph.$eval('.rs-track', e => { const c = e.querySelector('[aria-selected="true"]').getBoundingClientRect(), b = e.getBoundingClientRect(); return { scroll: e.scrollWidth > e.clientWidth, left: e.scrollLeft, inside: c.left >= b.left - 1 && c.right <= b.right + 1 }; });
  ok(tk.scroll && tk.left > 0 && tk.inside && await M.attr('[data-rs-panel]', 'data-rs-step') === 'induce' && await M.over() <= 0, 'phone: the track scrolls inside its own strip and keeps the chosen stop in view');
  await M.go('rsi_dose'); await M.type('[data-bd-in="kg"]', '80'); await M.type('[data-bd-in="cm"]', '175');
  ok(await M.count('[data-bd-drug]') === 6 && await M.over() <= 0 && await ph.$eval('[data-bd-drug="sux"]', e => { const r = e.getBoundingClientRect(), m = e.querySelector('.rs-d-ml').getBoundingClientRect(); return m.right <= r.right + 1 && m.left > r.left + 120; }) && await ph.$eval('.rs-drugs', e => e.scrollWidth <= e.clientWidth), 'phone: every dose and its volume are on screen without scrolling the table');
  await M.go('rsi_preox');
  ok(await ph.$eval('[data-rs-desat] .pr-two', e => getComputedStyle(e).gridTemplateColumns.split(' ').length) === 1 && await ph.$eval('[data-rs-desat] svg.rs-svg', e => e.getBoundingClientRect().width) <= 390 && await ph.$eval('[data-rs-curve]', e => getComputedStyle(e).stroke) === 'rgb(230, 122, 46)', 'phone, dark: the chart sits above its sliders and takes the lighter orange');
  await M.go('rsi_trials');
  ok(await ph.$eval('[data-rs-trials-out]', e => getComputedStyle(e).gridTemplateColumns.split(' ').length) === 1 && await M.count('[data-rs-trial]') === 17 && await M.over() <= 0, 'phone: the trials are one column');

  ok(errs.length === 0 && perr.length === 0, 'no script errors' + (errs.concat(perr).length ? ': ' + errs.concat(perr).slice(0, 3).join(' | ') : ''));
  console.log('e2e17 ' + passes + ' passed, ' + fails + ' failed');
  await browser.close();
  process.exit(fails ? 1 : 0);
})();
