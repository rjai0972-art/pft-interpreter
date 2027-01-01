// v8.16 in the browser: Procedures as a tree (area list, rail, hubs, site chips, breadcrumbs, back), intubation on one page
// (sections, open-all, old ids as links into sections, search by section), and the intubation buddy (examples, typed patient,
// units, situation, toggles, choices, the saved sheet), in both themes and on a phone. Only failures print.
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const path = require('path');
const FILE = 'file://' + path.resolve(__dirname, '..', 'dist', 'PulmCritDaddy_standalone.html');
let fails = 0, passes = 0;
const ok = (c, m) => { if (c) passes++; else { fails++; console.log('FAIL:', m); } };
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const ctx = await browser.newContext({ viewport: { width: 1380, height: 1000 }, colorScheme: 'light', acceptDownloads: true });
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
  const mk = (pg) => ({ txt: (sel) => pg.$eval(sel, e => e.textContent), count: (sel) => pg.locator(sel).count(), attr: (sel, a) => pg.getAttribute(sel, a),
    over: () => pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
    go: async (t) => { const to = await pg.evaluate((x) => { const a = (window.PFT_PROC.alias || {})[x]; window.__pft.setMode('learn', { topic: x }); return a ? a[0] : x; }, t); await pg.waitForSelector('.learn-body[data-topic="' + to + '"]'); await pg.waitForTimeout(140); },
    home: async () => { await pg.evaluate(() => window.__pft.setMode('home')); await pg.waitForSelector('[data-home]'); },
    type: async (sel, v) => { await pg.fill(sel, v); await pg.waitForTimeout(40); }, click: async (sel) => { await pg.click(sel); await pg.waitForTimeout(70); } });
  const D = mk(page);
  await page.goto(FILE); await page.waitForSelector('[data-home]');
  const K = await page.evaluate(() => ({ hubs: window.PFT_PROC.HUBS.map(h => ({ key: h.key, id: h.id, title: h.title, ids: h.ids })), secs: window.PFT_RSI.SECS, alias: window.PFT_PROC.alias, ex: window.PFT_RSI.EXAMPLES.map(x => x.id), aps: Object.keys(window.PFT_PROC.P).reduce((o, id) => { o[id] = (window.PFT_PROC.P[id].aps || []).map(a => a.id); return o; }, {}) }));

  // ================================================================ home → the area as groups
  await page.evaluate(() => window.__pft.setMode('side', { side: 'cc' })); await D.click('[data-side-more="proc"]'); await page.waitForSelector('[data-learn-index="proc"]');
  ok(await D.txt('.ix-count') === '8 groups · 28 pages' && await D.attr('.ix-count', 'data-ix-count') === '37', 'the area opens as seven groups holding 24 pages');
  const rows = await page.$$eval('#learn-nav .ln-btn', a => a.filter(e => e.offsetParent !== null).map(e => e.getAttribute('data-topic')));
  ok(rows.join() === ['proc_start'].concat(K.hubs.map(h => h.id)).join(), 'the list shows Before you start, then one row for each group: ' + rows.join());
  ok(/Central line · Dialysis catheter · Arterial line/.test(await D.txt('[data-ln-group="lines"] .ln-sub')) && await D.txt('[data-ln-group="lines"] .ln-n') === '5' && await D.txt('[data-ln-group="airway"] .ln-n') === '4' && await page.$eval('[data-ln-group="lines"] .ln-sub', e => getComputedStyle(e).display !== 'none'), 'each group row says what is inside it and how many');
  ok(await page.$$eval('#learn-nav .ln-group.tree > ul', a => a.every(u => u.hidden)), 'no group is open in the list');
  await D.click('[data-ln-group="lines"] .ln-head'); await page.waitForSelector('.learn-body[data-topic="proc_g_lines"]');

  // ================================================================ a hub
  ok((await D.txt('.learn-body h2')) === 'Lines and access' && await D.count('[data-ph-hub="lines"] [data-ph]') === 5 && (await page.$$eval('[data-ph-hub="lines"] [data-ph]', a => a.map(e => e.getAttribute('data-ph')).join())) === 'proc_cvc,proc_hd,proc_art,proc_pac,proc_io', 'Lines and access: five cards in order');
  ok(await D.count('[data-ph="proc_cvc"] [data-ph-ap]') === 3 && /Which vein/i.test(await D.txt('[data-ph="proc_cvc"] .ph-sites i')) && await D.count('[data-ph-hub="lines"] [data-ph-ap]') === K.hubs[0].ids.reduce((n, id) => n + K.aps[id].length, 0), 'each line shows its sites as chips (17 in all)');
  ok(await D.count('.learn-body .edu-tbl') === 2 && /Which line for the job/i.test(await D.txt('.learn-body')) && await D.count('.learn-body .edu-tbl >> nth=1 >> tbody tr') === 3, 'with which line for the job, and the three central veins side by side');
  ok(await D.count('.crumbs [data-crumb]') === 1 && await D.txt('.crumbs [data-crumb="area"]') === 'Procedures' && await D.attr('[data-learn-back]', 'data-back-to') === 'index', 'on a hub the breadcrumb and the back arrow lead to the area');
  const rail = () => page.$$eval('#learn-nav .ln-group.tree', a => a.map(g => g.getAttribute('data-ln-group') + ':' + (g.querySelector('ul').hidden ? 0 : g.querySelectorAll('ul .ln-btn').length)).join());
  ok(await rail() === 'lines:5,airway:0,sed:0,pleura:0,bronch:0,abdo:0,heart:0,bedside:0' && await D.attr('[data-ln-group="lines"] .ln-head', 'aria-current') === 'true' && await D.attr('[data-ln-group="lines"] .ln-head', 'aria-expanded') === 'true' && await D.attr('[data-ln-group="airway"] .ln-head', 'aria-expanded') === 'false', 'the rail opens only the group you are in');
  ok(await page.$eval('[data-ln-group="lines"] .ln-sub', e => getComputedStyle(e).display === 'none'), 'and keeps its rows short');
  // a site chip opens the page on that site
  await D.click('[data-ph-ap="proc_cvc:fem"]'); await page.waitForSelector('.learn-body[data-topic="proc_cvc"]'); await page.waitForTimeout(150);
  ok(await D.attr('[data-pr-ap="proc_cvc"] [data-pr-ap-btn="fem"]', 'aria-checked') === 'true' && /Femoral/.test(await D.txt('[data-pr-ap="proc_cvc"] [data-pr-ap-out] h4')) && await page.$eval('#term-ap-proc_cvc', e => { const r = e.getBoundingClientRect(); return r.top < window.innerHeight && r.bottom > 0; }), 'the femoral chip opens the central line page with the femoral vein chosen and in view');
  ok(await D.count('.crumbs [data-crumb]') === 2 && await D.txt('.crumbs [data-crumb="group"]') === 'Lines and access' && await D.attr('[data-learn-back]', 'data-back-to') === 'proc_g_lines' && await D.attr('#learn-nav .ln-btn[data-topic="proc_cvc"]', 'aria-current') === 'true' && (await rail()).indexOf('lines:5') === 0, 'on a page the breadcrumb names the group, and the rail keeps it open');
  await D.click('[data-learn-back]'); ok(await D.count('.learn-body[data-topic="proc_g_lines"]') === 1, 'back goes up one level, to the group');
  await D.click('[data-ph-ap="proc_art:femoral"]'); await page.waitForSelector('.learn-body[data-topic="proc_art"]'); ok(await D.attr('[data-pr-ap="proc_art"] [data-pr-ap-btn="femoral"]', 'aria-checked') === 'true', 'the same for an arterial site');
  await D.click('.crumbs [data-crumb="group"]'); await D.click('[data-ph-go="proc_io"]'); ok(await D.count('.learn-body[data-topic="proc_io"]') === 1, 'a card opens its page');
  await D.click('.crumbs [data-crumb="area"]'); ok(await D.count('[data-learn-index="proc"]') === 1, 'the area crumb returns to the list of groups');
  // every hub
  let bad = [];
  for (const hb of K.hubs) { await D.go(hb.id); const r = await page.evaluate((hb) => ({ h: document.querySelector('.learn-body h2').textContent, cards: [...document.querySelectorAll('[data-ph-hub="' + hb.key + '"] [data-ph]')].map(e => e.getAttribute('data-ph')).join(), open: [...document.querySelectorAll('#learn-nav .ln-group.tree.open')].map(g => g.getAttribute('data-ln-group')).join(), start: document.querySelectorAll('.learn-body [data-go-topic="proc_start"]').length }), hb);
    if (r.h !== hb.title || r.cards !== hb.ids.join() || r.open !== hb.key || r.start !== 1 || await D.over() > 0) bad.push(hb.key + JSON.stringify(r)); }
  ok(bad.length === 0, 'all seven hubs list their pages, open their own group in the rail and link back to the start page ' + bad.join(' | '));
  await D.go('proc_g_airway');
  ok(await D.count('[data-ph="proc_rsi"] [data-ph-sec]') === 6 && await D.count('[data-ph="rsi_buddy"] .ph-sites') === 0 && await D.count('[data-ph="proc_cric"] [data-ph-ap]') === 2, 'the airway hub: intubation offers its main steps, the buddy has none, the neck has its two approaches');
  await D.click('[data-ph-sec="sec-fail"]'); await page.waitForSelector('.learn-body[data-topic="proc_rsi"]'); await page.waitForTimeout(150);
  ok(await page.$eval('#term-sec-fail', e => e.open) && await page.$$eval('.learn-body details.edu-sec', a => a.filter(d => d.open).length) === 1, 'a step chip opens the intubation page at that step');
  await page.$eval('#term-sec-fail', d => { d.open = false; }); await page.waitForTimeout(60);
  // prev / next walks hubs and pages in order
  await D.go('proc_start'); const seq = ['proc_start']; for (let i = 0; i < 8; i++) { await page.click('.learn-body .nav .btn.primary'); await page.waitForTimeout(80); seq.push(await D.attr('.learn-body', 'data-topic')); }
  ok(seq.join() === 'proc_start,proc_g_lines,proc_cvc,proc_hd,proc_art,proc_pac,proc_io,proc_g_airway,proc_rsi', 'Next walks start, hub, its pages, the next hub');
  await D.go('proc_start');
  ok((await D.txt('.learn-body h2')) === 'Before you start' && await D.count('[data-pc] [data-pc-go]') === 8 && await D.count('[data-pr-check="proc_start"]') === 1 && await D.count('[data-pr-lido-fig]') === 1 && await D.count('.crumbs [data-crumb]') === 1, 'Before you start: the groups, the shared checklist and the local anaesthetic calculator');
  ok(await page.$eval('#learn-nav', n => n.querySelectorAll('.ln-group.tree.open').length) === 0 && await D.attr('#learn-nav .ln-btn[data-topic="proc_start"]', 'aria-current') === 'true', 'with no group open in the rail');
  // other areas are untouched
  await D.go('calc_meld'); ok(await D.count('#learn-nav.tree') === 0 && (await page.$$eval('.learn-body .crumbs [data-crumb]', a => a.map(e => e.getAttribute('data-crumb')).join())) === 'area' && await D.count('#learn-nav .ln-group h3') === 8 && await D.attr('[data-learn-back]', 'data-back-to') === 'index', 'areas that are not trees keep their headed lists, with the area as their only breadcrumb');

  // ================================================================ intubation on one page
  await D.go('proc_rsi');
  ok(await D.count('.learn-body details.edu-sec') === 15 && (await page.$$eval('.learn-body details.edu-sec', a => a.map(d => d.getAttribute('data-sec')).join())) === K.secs.join() && await page.$$eval('.learn-body details.edu-sec', a => a.every(d => !d.open)), 'fifteen steps, all closed on arrival');
  ok((await page.$$eval('.learn-body .sec-n', a => a.map(e => e.textContent).join())) === '1,2,3,4,5,6,7,8,9,10,11,12,13,14,15' && await page.$$eval('.learn-body details.edu-sec > summary', a => a.every(s => s.querySelector('.sec-t b').textContent.length > 4 && s.querySelector('.sec-t span').textContent.length > 20)), 'numbered, each with a title and a line of description');
  ok(await D.count('.learn-body > [data-rs-time]') === 1 && await D.count('.learn-body > [data-pr-glance="proc_rsi"]') === 1 && await D.count('.learn-body > .edu-go [data-go-topic="rsi_buddy"]') >= 1 && (await page.$$eval('.learn-body > h3', a => a.map(e => e.textContent).join('|'))).indexOf('Before the drugs|The drugs|The tube|Variations and evidence|At the bedside') === 0, 'above them the buddy, the timeline and the at-a-glance card; between them five headings');
  ok(/15 steps/.test(await D.txt('[data-sec-ctl]')) && await D.count('.learn-body .edu-lead.clamp') === 0, 'the control says how many; nothing on the page is clamped');
  const tools = { assess: ['[data-rs-mac-fig]', '[data-rs-phys-fig]'], preox: ['[data-rs-desat]'], plan: ['[data-pr-ap="proc_rsi"]'], induct: ['[data-rs-agent]'], nmb: ['[data-rs-agent]', '[data-rs-kin]'], tube: ['[data-rs-grades]'], confirm: ['[data-rs-capno]'], fail: ['[data-rs-plan]'], special: ['[data-rs-sit]'], trials: ['[data-rs-trials]'], check: ['[data-pr-check="proc_rsi"]'], sheet: ['[data-pr-one="proc_rsi"]'] };
  let tb = []; for (const s of Object.keys(tools)) for (const t of tools[s]) if (await D.count('#term-sec-' + s + ' ' + t) !== 1) tb.push(s + ' ' + t);
  ok(tb.length === 0 && await D.count('.learn-body [data-rs-dose]') === 0, 'each tool sits in its step; the old dose calculator is gone from this page ' + tb.join());
  await D.click('#term-sec-preox > summary');
  ok(await page.$eval('#term-sec-preox', e => e.open) && await page.$eval('#term-sec-preox [data-rs-desat]', e => e.getBoundingClientRect().height > 200) && await page.$$eval('.learn-body details.edu-sec', a => a.filter(d => d.open).length) === 1, 'a step opens in place, alone');
  await D.click('[data-rs-preset="obese"]'); ok(await D.attr('[data-rs-preset="obese"]', 'aria-checked') === 'true' && +(await D.attr('[data-rs-desat-out]', 'data-t90')) < 300, 'and its tool works where it is');
  await D.click('[data-sec-all="open"]'); await page.waitForTimeout(200);
  ok(await page.$$eval('.learn-body details.edu-sec', a => a.every(d => d.open)) && await D.over() <= 0 && await page.$eval('.learn-body', e => e.scrollHeight) > 12000, 'Open all opens every step, and the page still fits its width');
  await D.click('#term-sec-sheet [data-pr-prev] summary'); await page.waitForTimeout(250);
  ok(+(await D.attr('#term-sec-sheet .pr-one-stage', 'data-pr-h')) > 900 && +(await D.attr('#term-sec-sheet .pr-one-stage', 'data-pr-k')) > 0.3, 'the one-pager previews inside its step, fitted to one sheet');
  await D.click('#term-sec-check [data-pr-item] >> nth=0'); const ticked = await D.txt('#term-sec-check [data-pr-check] .pr-count, #term-sec-check [data-pr-check] [data-pr-done]');
  ok(/1 of \d+/.test(ticked), 'the checklist ticks inside its step (' + ticked.trim().slice(0, 20) + ')');
  await D.click('[data-sec-all="close"]'); ok(await page.$$eval('.learn-body details.edu-sec', a => a.every(d => !d.open)), 'Close all closes them');
  await D.go('proc_cvc'); await D.go('proc_rsi'); ok(await page.$$eval('.learn-body details.edu-sec', a => a.every(d => !d.open)), 'and the page remembers that on return');
  await D.click('#term-sec-nmb > summary'); await D.go('proc_cvc'); await D.go('proc_rsi'); ok(await page.$eval('#term-sec-nmb', e => e.open), 'as it remembers a step left open');
  await D.click('#term-sec-nmb > summary');
  // old ids are links into steps
  let ab = []; for (const id of Object.keys(K.alias)) { await D.go(id); const [to, term] = K.alias[id];
    const r = await page.evaluate((a) => { const t = document.querySelector('.learn-body').getAttribute('data-topic'), d = a[1] ? document.getElementById('term-' + a[1]) : null; return { t: t, open: d ? d.open : null, inView: d ? (() => { const b = d.getBoundingClientRect(); return b.top >= 0 && b.top < window.innerHeight; })() : null, cur: (document.querySelector('#learn-nav .ln-btn[aria-current="true"]') || { getAttribute: () => '' }).getAttribute('data-topic') }; }, [to, term]);
    if (r.t !== to || r.cur !== to || (term && (!r.open || !r.inView))) ab.push(id + JSON.stringify(r)); if (term) await page.$eval('#term-' + term, d => { d.open = false; }); }
  ok(ab.length === 0, 'all fifteen old page ids open the right page, and the right step in view ' + ab.join(' | '));
  await D.go('rsi_start'); await D.click('[data-rs-stop="confirm"]'); ok(await D.attr('[data-rs-panel]', 'data-rs-step') === 'confirm', 'the timeline above the steps still walks the sequence');
  // search finds steps
  await D.home();
  const hit = async (q, id) => { await D.type('#home-search', q); return { n: await D.count('[data-home-hit="' + id + '"]'), page: await D.count('[data-home-hit="proc_rsi"]') }; };
  const h1 = await hit('MACOCHA', 'rsi_assess'), h2 = await hit('safe apnoea', 'rsi_preox'), h3 = await hit('sugammadex', 'rsi_nmb'), h4 = await hit('intubation buddy', 'rsi_buddy'), h5 = await hit('lines and access', 'proc_g_lines'), h6 = await hit('tracheal intubation', 'proc_rsi');
  ok(h1.n === 1 && h2.n === 1 && h3.n === 1 && h4.n === 1 && h5.n === 1 && h6.n === 1, 'search finds a step by what is in it, and the buddy, a hub and the page by name');
  await D.type('#home-search', 'MACOCHA'); ok(/Tracheal intubation/.test(await D.txt('[data-home-hit="rsi_assess"]')), 'a step’s hit says which page it is on');
  await D.click('[data-home-hit="rsi_assess"]'); await page.waitForSelector('.learn-body[data-topic="proc_rsi"]'); await page.waitForTimeout(150);
  ok(await page.$eval('#term-sec-assess', e => e.open) && await page.$eval('#term-sec-assess [data-rs-mac-fig]', e => e.getBoundingClientRect().height > 50), 'and opens it there');
  await page.$eval('#term-sec-assess', d => { d.open = false; }); await D.home(); await D.type('#home-search', '');
  await page.evaluate(() => window.__pft.setMode('labs')); await D.click('[data-lib-row="lab:rsi_preox"]'); await page.waitForTimeout(150); ok(await page.$eval('#term-sec-preox', e => e.open), 'the safe-apnoea lab on the home page opens its step');
  await D.home(); await page.evaluate(() => window.__pft.setMode('labs')); await D.click('[data-lib-row="lab:rsi_buddy"]'); ok(await D.count('.learn-body[data-topic="rsi_buddy"] [data-bd]') === 1, 'and the buddy is one tap from home');

  // ================================================================ the buddy
  await D.click('[data-bd-clear]');
  ok(await D.attr('[data-bd-out]', 'data-state') === 'need' && await D.count('[data-bd-in]') === 8 && await D.count('[data-bd-g]') === 4 && await D.count('[data-bd-ex]') === 5 && await D.count('[data-bd-scen]') === 5 && await D.count('[data-bd-tg]') === 4, 'empty: eight boxes in four groups, five situations, four switches, five examples');
  ok((await D.txt('.learn-body h2')) === 'Intubation buddy' && await D.count('.crumbs [data-crumb="group"]') === 1 && await D.txt('.crumbs [data-crumb="group"]') === 'Airway', 'it lives in the airway group');
  await D.type('[data-bd-in="cm"]', '175'); ok(await D.attr('[data-bd-out]', 'data-state') === 'need', 'height alone is not enough');
  await D.type('[data-bd-in="kg"]', '80');
  const O = (a) => D.attr('[data-bd-out]', a), drug = (id) => page.$eval('[data-bd-drug="' + id + '"]', e => e.getAttribute('data-lo') + '-' + e.getAttribute('data-hi') + '/' + e.getAttribute('data-ml') + '/' + e.getAttribute('data-on')), line = (k) => D.txt('[data-bd-line="' + k + '"]');
  ok(await O('data-state') === 'ok' && await O('data-pbw') === '70.5' && await O('data-tube') === '7.5' && await O('data-depth') === '21.5' && await O('data-vt') === '490' && await O('data-rr') === '16' && await O('data-peep') === '5' && await O('data-ind') === 'eto' && await O('data-nmb') === 'roc' && await O('data-shock') === '0', 'an 80 kg, 175 cm man: tube 7.5 at 21.5 cm, 490 mL × 16, PEEP 5, etomidate and rocuronium');
  ok(await drug('eto') === '16-24/12/1' && await drug('ket') === '80-160/3.2/0' && await drug('roc') === '80-90/9/1' && await drug('sux') === '80-120/6/0' && await drug('sug') === '1280-1280/12.8/0' && await D.count('[data-bd-drug]') === 6, 'six dose rows; the suggested induction agent and paralytic are marked');
  ok(/Etomidate 16–24 mg \(8–12 mL\), then rocuronium 80–90 mg \(8–9 mL\)/.test(await line('Drugs')) && /size 3; 7\.5 tube on a stylet.*21\.5 cm at the teeth/.test(await line('Plan A')) && /i-gel size 4/.test(await line('Plan B')) && /490 mL × 16, PEEP 5/.test(await line('After')) && await D.count('[data-bd-line]') === 7, 'the briefing says the same in seven lines');
  ok(await D.count('[data-bd-alerts]') === 0 && /predicted 70 kg/.test((await D.txt('[data-bd-wts]')).replace(/\s+/g, ' ')) && await D.count('[data-bd-card]') === 4 && await D.count('[data-bd-push]') === 2 && await D.count('[data-bd-inf]') === 3 && await D.attr('[data-bd-inf="prop"] [data-bd-rate]', 'data-bd-rate') === '2.4–24 mL/h', 'four cards: drugs with the two push-dose syringes, tube and blade, ventilator, and the first hour as pump rates');
  ok(/the 21\/23 rule says 23/.test(await D.txt('[data-bd-depth]')) && /a 7\.0 ready/.test(await D.txt('[data-bd-tube]')) && /trust the height/.test(await D.txt('[data-bd-card="tube"]')), 'the depth is by height, with the old rule beside it and a note when they differ');
  // vital signs
  await D.type('[data-bd-in="sbp"]', '118'); await D.type('[data-bd-in="hr"]', '112');
  ok(await O('data-shock') === 'risk' && await D.count('[data-bd-alert="risk"]') === 1 && /Shock index 0\.9/.test(await D.txt('[data-bd-alert="risk"]')) && await drug('eto') === '16-24/12/1' && /Norepinephrine connected/.test(await line('Pressure')), 'a shock index of 0.95 warns and changes the briefing, not the dose');
  await D.type('[data-bd-in="sbp"]', '84');
  ok(await O('data-shock') === '1' && await D.count('[data-bd-alert="shock"]') === 1 && await D.count('[data-bd-alert="risk"]') === 0 && await drug('eto') === '8-16/8/1' && await drug('roc') === '90-90/9/1' && /doses for shock/.test(await D.txt('[data-bd-wts]')) && /Norepinephrine running/.test(await line('Pressure')), 'a systolic of 84 switches to shock doses: induction halved, paralytic in full');
  await D.type('[data-bd-in="sbp"]', '130'); await D.type('[data-bd-in="hr"]', '80'); await D.type('[data-bd-in="spo2"]', '88');
  ok(await D.count('[data-bd-alert="hypox"]') === 1 && /Non-invasive/.test(await line('Oxygen')) && await O('data-peep') === '8–10', 'a saturation of 88% changes the preoxygenation and the starting PEEP');
  await D.type('[data-bd-in="spo2"]', '430'); ok(await O('data-state') === 'error' && /Saturation between 40 and 100/.test(await D.txt('[data-bd-out]')) && await D.count('[data-bd-drug]') === 0, 'an impossible value is refused with its range, and no numbers are shown');
  await D.type('[data-bd-in="spo2"]', '');
  // units
  await D.click('[data-bd-hu="in"]'); ok(await page.$eval('[data-bd-in="cm"]', e => e.value) === '69' && await D.attr('[data-bd-hu="in"]', 'aria-checked') === 'true' && Math.abs(+(await O('data-pbw')) - 70.7) < 0.3, 'switching to inches converts what was typed (175 cm → 69 in) and keeps the patient');
  await D.type('[data-bd-in="cm"]', '63'); await D.click('[data-bd-sex="f"]');
  ok(await O('data-tube') === '7.0' && await O('data-depth') === '20' && Math.abs(+(await O('data-pbw')) - 52.4) < 0.2 && await O('data-vt') === '370', 'a 63-inch woman: tube 7.0 at 20 cm, 370 mL');
  await D.click('[data-bd-wu="lb"]'); const lb = await page.$eval('[data-bd-in="kg"]', e => e.value); await D.type('[data-bd-in="kg"]', '300');
  ok(lb === '176' && /Actual 136 kg/.test((await D.txt('[data-bd-wts]')).replace(/\s+/g, ' ')) && await D.count('[data-bd-alert="obese"]') === 1 && await O('data-vt') === '370' && /i-gel size 5/.test(await line('Plan B')), 'pounds likewise; at 300 lb the ramp is called for, the rescue airway is a 5 and the tidal volume has not moved');
  await D.click('[data-bd-hu="cm"]'); await D.click('[data-bd-wu="kg"]'); ok(await page.$eval('[data-bd-in="cm"]', e => e.value) === '160' && await page.$eval('[data-bd-in="kg"]', e => e.value) === '136', 'and back');
  // situation
  await D.type('[data-bd-in="kg"]', '60');
  const vent = async (id) => { await D.click('[data-bd-scen="' + id + '"]'); return (await O('data-vt')) + 'x' + (await O('data-rr')) + ' peep ' + (await O('data-peep')) + ' ' + (await O('data-ind')); };
  ok(await vent('ards') === '310x22 peep 10 eto' && await vent('obs') === '370x10 peep 0–5 ket' && await vent('acid') === '420x28 peep 5 eto' && await vent('neuro') === '370x16 peep 5 eto' && await vent('std') === '370x16 peep 5 eto', 'the situation sets the ventilator, and asthma suggests ketamine');
  await D.click('[data-bd-scen="obs"]'); ok(/1:4/.test(await D.txt('[data-bd-ie]')) && /Time to breathe out/.test(await D.txt('[data-bd-card="vent"] .bd-notes')) && await D.attr('[data-bd-inf] >> nth=1', 'data-bd-inf') === 'ket' && /suggested/.test(await D.txt('[data-bd-drug="ket"]')), 'asthma: I:E 1:4, the reason, and ketamine first among the sedatives');
  await D.click('[data-bd-scen="acid"]'); await D.type('[data-bd-in="hco3"]', '6'); ok(/aim for is about 17/.test(await D.txt('[data-bd-card="vent"] .bd-notes')), 'acidosis with a bicarbonate of 6: aim for a PaCO2 of about 17');
  await D.click('[data-bd-scen="neuro"]'); await D.type('[data-bd-in="sbp"]', '190');
  ok(await D.count('[data-bd-drug="fen"]') === 1 && await D.count('[data-bd-alert="htn"]') === 1 && /^Fentanyl/.test(await line('Drugs')), 'brain injury with a systolic of 190: fentanyl ahead of the induction');
  await D.type('[data-bd-in="sbp"]', ''); await D.type('[data-bd-in="hco3"]', ''); await D.click('[data-bd-scen="std"]');
  // switches and choices
  await D.click('[data-bd-tg="bronch"]'); ok(await O('data-tube') === '7.5' && /2 mm wider/.test(await D.txt('[data-bd-card="tube"]')), 'bronchoscopy likely: half a size larger, with the reason');
  await D.click('[data-bd-tg="diff"]'); ok(/Hyperangulated/.test(await D.txt('[data-bd-blade]')) && /rigid stylet/.test(await line('Plan A')) && await D.count('[data-bd-alert="diff"]') === 1, 'difficult anatomy: a hyperangulated blade and a rigid stylet');
  await D.click('[data-bd-tg="bronch"]'); await D.click('[data-bd-tg="diff"]');
  await D.click('[data-bd-nmb="sux"]'); ok(await O('data-nmb') === 'sux' && await D.count('[data-bd-drug="sug"]') === 0 && /succinylcholine 60–90 mg/.test(await line('Drugs')), 'choosing succinylcholine puts it in the briefing and drops the sugammadex');
  await D.click('[data-bd-tg="nosux"]'); ok(await O('data-nmb') === 'roc' && await D.count('[data-bd-warn="sux"]') === 1 && await D.count('[data-bd-drug="sux"]') === 0 && await D.count('[data-bd-drug="sug"]') === 1, 'marked as contraindicated: rocuronium is used, succinylcholine leaves the table, and the tool says why');
  await D.click('[data-bd-tg="nosux"]'); await D.click('[data-bd-nmb="roc"]');
  await D.click('[data-bd-ind="pro"]'); await D.click('[data-bd-tg="shock"]'); ok(await O('data-ind') === 'pro' && await D.count('[data-bd-warn="pro"]') === 1 && /chosen/.test(await D.txt('[data-bd-drug="pro"]')), 'propofol chosen in shock is allowed, and flagged');
  await D.click('[data-bd-tg="shock"]'); await D.click('[data-bd-scen="obs"]'); ok(await D.attr('[data-bd-ind="auto"]', 'aria-checked') === 'true' && await O('data-ind') === 'ket', 'changing the situation returns the induction agent to the suggestion');
  await D.click('[data-bd-ket="100"]'); ok(/of 100 mg\/mL/.test(await D.txt('[data-bd-drug="ket"]')), 'the ketamine vial strength carries through');
  // examples
  const exs = {}; for (const id of K.ex) { await D.click('[data-bd-ex="' + id + '"]'); exs[id] = { st: await O('data-state'), sh: await O('data-shock'), ind: await O('data-ind'), rr: await O('data-rr'), pressed: await D.count('[data-bd-ex][aria-pressed="true"]'), al: (await page.$$eval('[data-bd-alert]', a => a.map(e => e.getAttribute('data-bd-alert')).join())), t: await D.txt('[data-bd-out]') }; }
  ok(K.ex.every(id => exs[id].st === 'ok' && exs[id].pressed === 1 && !/NaN|undefined/.test(exs[id].t)) && exs.shock.sh === '1' && exs.shock.al === 'shock,obese' && exs.asthma.ind === 'ket' && exs.dka.rr === '28' && exs.ich.al === 'htn' && exs.pna.al === 'hypox,risk', 'the five examples each fill the form and read as intended');
  // the saved sheet
  await D.click('[data-bd-ex="shock"]');
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 8000 }).catch(() => null), page.click('[data-bd-save]')]);
  const sheet = dl ? require('fs').readFileSync(await dl.path(), 'utf8') : '';
  ok(dl && dl.suggestedFilename() === 'intubation-plan.html' && /<h1>Intubation plan<\/h1>/.test(sheet) && /130 kg/.test(sheet) && /Norepinephrine running/.test(sheet) && /i-gel size 5/.test(sheet) && !/<script/i.test(sheet) && sheet.length > 2500, 'Save the plan downloads a one-page sheet with the same plan and no script');
  // nothing stored; state kept for the session only
  const store = () => page.evaluate(() => JSON.stringify(Object.assign({}, localStorage)) + '|' + JSON.stringify(Object.assign({}, sessionStorage)));
  const st0 = await store(); await D.type('[data-bd-in="kg"]', '97'); await D.click('[data-bd-tg="diff"]'); await D.click('[data-bd-tg="diff"]'); ok(await store() === st0, 'typing a patient writes nothing to storage');
  await D.go('proc_rsi'); await D.go('rsi_buddy'); ok(await page.$eval('[data-bd-in="kg"]', e => e.value) === '97' && await O('data-state') === 'ok', 'the patient is still there on coming back');
  await D.click('[data-bd-clear]'); ok(await O('data-state') === 'need' && await page.$eval('[data-bd-in="kg"]', e => e.value) === '' && await D.attr('[data-bd-scen="std"]', 'aria-checked') === 'true' && await D.count('[data-bd-tg][aria-pressed="true"]') === 0, 'Clear empties everything');
  ok(await D.count('.learn-body .edu-tbl') >= 1 && await D.count('.learn-body details.edu-fold') === 3 && /Chula/.test(await D.txt('.learn-body')) && await D.over() <= 0, 'under the tool: the rules it applies, three folded explanations, sources');
  await D.click('[data-bd-ex="pna"]'); ok(await page.$eval('.bd-cards', e => getComputedStyle(e).gridTemplateColumns.split(' ').length) === 2, 'on a wide screen the cards sit two across');

  // ================================================================ dark theme
  const dctx = await browser.newContext({ viewport: { width: 1380, height: 1000 }, colorScheme: 'dark' }), dk = await dctx.newPage(); dk.on('pageerror', e => errs.push('dark: ' + e.message)); const Kd = mk(dk);
  await dk.goto(FILE); await dk.waitForSelector('[data-home]'); await Kd.go('rsi_buddy'); await Kd.click('[data-bd-ex="shock"]');
  const lum = (c) => { const m = c.match(/[\d.]+/g).map(Number); return (0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]) / 255; };
  const dc = await dk.evaluate(() => { const q = (s, p) => getComputedStyle(document.querySelector(s))[p]; return { brief: q('.bd-brief dd', 'color'), card: q('.bd-card', 'backgroundColor'), alert: q('.bd-alert', 'color'), alertBg: q('.bd-alert', 'backgroundColor'), tile: q('.bd-tile b', 'color'), tileBg: q('.bd-tile', 'backgroundColor'), inp: q('[data-bd-in="kg"]', 'color') }; });
  ok(lum(dc.brief) > 0.7 && lum(dc.card) < 0.3 && lum(dc.tile) > 0.7 && lum(dc.tileBg) < 0.4 && lum(dc.inp) > 0.7 && Math.abs(lum(dc.alert) - lum(dc.alertBg)) > 0.4, 'dark theme: light text on dark cards, tiles and warnings');
  await Kd.go('proc_g_lines'); await Kd.go('rsi_tube');
  const ds = await dk.evaluate(() => { const q = (s, p) => getComputedStyle(document.querySelector(s))[p]; return { n: q('.sec-n', 'backgroundColor'), nt: q('.sec-n', 'color'), sum: q('#term-sec-tube > summary', 'backgroundColor'), t: q('#term-sec-tube .sec-t b', 'color') }; });
  ok(Math.abs(lum(ds.n) - lum(ds.nt)) > 0.5 && Math.abs(lum(ds.sum) - lum(ds.t)) > 0.5, 'dark theme: step numbers and open step headers stay readable');

  // ================================================================ phone, dark
  const pctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: 'dark', deviceScaleFactor: 2 }), ph = await pctx.newPage(); ph.on('pageerror', e => errs.push('phone: ' + e.message)); const M = mk(ph);
  await ph.goto(FILE); await ph.waitForSelector('[data-home]');
  await ph.evaluate(() => window.__pft.setMode('side', { side: 'cc' })); await M.click('[data-side-more="proc"]'); await ph.waitForSelector('[data-learn-index="proc"]');
  ok(await M.over() <= 0 && (await ph.$$eval('#learn-nav .ln-btn', a => a.filter(e => e.offsetParent !== null).length)) === 9 && await ph.$eval('[data-ln-group="pleura"] .ln-sub', e => e.scrollWidth > e.clientWidth && getComputedStyle(e).textOverflow === 'ellipsis'), 'phone: the area is eight rows; a long list of contents is cut with an ellipsis, not wrapped');
  await M.click('[data-ln-group="lines"] .ln-head'); await ph.waitForSelector('.learn-body[data-topic="proc_g_lines"]');
  ok(await M.over() <= 0 && await ph.$eval('.ph-fig', e => getComputedStyle(e).gridTemplateColumns.split(' ').length) === 1 && await M.count('[data-ph-ap]') === 17, 'phone: the hub is one column of cards with their chips');
  await M.click('[data-ph-ap="proc_cvc:sc"]'); await ph.waitForSelector('.learn-body[data-topic="proc_cvc"]'); ok(await M.attr('[data-pr-ap-btn="sc"]', 'aria-checked') === 'true' && await M.over() <= 0, 'phone: a site chip opens the page on that site');
  await M.click('[data-learn-back]'); ok(await M.count('.learn-body[data-topic="proc_g_lines"]') === 1, 'phone: back returns to the hub'); await M.click('[data-learn-back]'); ok(await M.count('[data-learn-index="proc"]') === 1, 'phone: and back again to the groups');
  await M.go('proc_rsi'); await M.click('[data-sec-all="open"]'); await ph.waitForTimeout(250);
  ok(await M.over() <= 0 && await ph.$$eval('.learn-body details.edu-sec', a => a.every(d => d.open)) && await ph.$$eval('.learn-body .tbl-wrap', a => a.every(w => w.getBoundingClientRect().right <= window.innerWidth + 1)), 'phone: the whole intubation page open at once does not scroll sideways');
  await M.click('[data-sec-all="close"]'); ok(await ph.$$eval('.learn-body details.edu-sec > summary', a => a.every(s => s.getBoundingClientRect().height < 110 && s.querySelector('.sec-t').scrollWidth <= s.querySelector('.sec-t').clientWidth + 1)), 'phone: closed, every step header fits');
  await M.go('rsi_buddy'); let pb = []; for (const id of K.ex) { await M.click('[data-bd-ex="' + id + '"]'); if (await M.over() > 0) pb.push(id); }
  const pm = await ph.evaluate(() => ({ cols: getComputedStyle(document.querySelector('.bd-cards')).gridTemplateColumns.split(' ').length, fs: Math.min(...[...document.querySelectorAll('[data-bd-in]')].map(e => parseFloat(getComputedStyle(e).fontSize))), rows: [...document.querySelectorAll('.bd-drow')].every(r => { const a = r.getBoundingClientRect(); return [...r.children].every(c => { const b = c.getBoundingClientRect(); return b.right <= a.right + 1 && b.left >= a.left - 1; }); }), mode: document.querySelector('[data-bd-in="kg"]').getAttribute('inputmode'), dt: getComputedStyle(document.querySelector('.bd-brief dl')).gridTemplateColumns.split(' ').length }));
  ok(pb.length === 0 && pm.cols === 1 && pm.fs >= 16 && pm.rows && pm.mode === 'decimal' && pm.dt === 1, 'phone: the buddy fits on every example, one card across, 16 px inputs with a decimal keypad, dose rows inside their cards ' + pb.join());
  await M.click('[data-bd-hu="in"]'); await M.click('[data-bd-wu="lb"]'); ok(await M.over() <= 0 && await M.attr('[data-bd-out]', 'data-state') === 'ok', 'phone: and still fits in inches and pounds');

  ok(errs.length === 0, 'no page errors: ' + errs.slice(0, 3).join(' | '));
  console.log('e2e19 ' + passes + ' passed, ' + fails + ' failed');
  await browser.close(); process.exit(fails ? 1 : 0);
})();
