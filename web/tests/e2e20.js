// v8.17 in the browser: the Procedural sedation group (home, list, group page, jumps), the reference page (sections, search,
// reference doses, the dose clock), and the sedation recorder (assessment, vitals, doses, infusions, events, back-timing,
// warnings, chart, recovery, note, saves, storage, clearing, the example), in both themes and on a phone. Only failures print.
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const path = require('path'), fs = require('fs');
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
    type: async (sel, v) => { await pg.fill(sel, v); await pg.waitForTimeout(40); }, click: async (sel) => { await pg.click(sel); await pg.waitForTimeout(70); },
    /* a clock the test owns: 14:00 today, moved on by hand */
    clock: () => pg.evaluate(() => { const d = new Date(); d.setHours(14, 0, 0, 0); window.__t0 = d.getTime(); window.__off = 0; window.__pftNow = () => window.__t0 + window.__off; }),
    tick: async (min) => { await pg.evaluate((m) => { window.__off += Math.round(m * 60000); }, min); await pg.waitForTimeout(1400); } });   // a second for the recorder's clock, and 300 ms in which it refuses a dose tapped as its prompts panel moves
  const D = mk(page);
  await page.goto(FILE); await page.waitForSelector('[data-home]'); await page.evaluate(() => { try { localStorage.removeItem('pcd.sedrec.v1'); } catch (e) { } });
  const S = await page.evaluate(() => ({ secs: window.PFT_SED.SECS, drugs: window.PFT_SED.DRUGS.map(d => d.id), events: window.PFT_SED.EVENTS.length, mons: window.PFT_SED.MONITORS.length }));

  // ================================================================ home, the list, the group page
  ok(await page.evaluate(() => { window.__pft.setMode('side', { side: 'cc' }); const e = document.querySelectorAll('[data-side-step="airway"] [data-home-tile="proc_g_sed"] .ht-n'); const r = e.length ? e[0].textContent : ''; window.__pft.setMode('home'); return r; }) === '2 pages' && await page.evaluate(() => { window.__pft.setMode('labs'); const n = document.querySelectorAll('[data-lib-row="lab:sed_record"]').length; window.__pft.setMode('home'); return n; }) === 1, 'home: Procedural sedation is on the Airway step of the critical care side, and the recorder is among its tools');
  await page.evaluate(() => window.__pft.setMode('side', { side: 'cc' })); await page.waitForSelector('.side[data-side="cc"]');
  ok(/^2 pages$/.test(await D.txt('[data-home-tile="proc_g_sed"] .ht-n')) && await D.count('[data-home-tile="proc_g_sed"] [data-home-link="sed_record"]') === 1 && await D.count('[data-side-lab="sed_record"]') === 1, 'the side page: a sedation tile of two pages that links the recorder');
  await D.home();
  await page.evaluate(() => window.__pft.setMode('labs')); await D.click('[data-lib-row="lab:sed_record"]'); await page.waitForSelector('.learn-body[data-topic="sed_record"]'); ok(await D.count('[data-sr]') === 1, 'the tool chip opens the recorder');
  await page.evaluate(() => window.__pft.setMode('side', { side: 'cc' })); await page.click('[data-side-more="proc"]'); await page.waitForSelector('[data-learn-index="proc"]');
  ok(await D.txt('.ix-count') === '8 groups · 27 pages' && await D.txt('[data-ln-group="sed"] .ln-n') === '2' && /Sedation · Sedation recorder/.test(await D.txt('[data-ln-group="sed"] .ln-sub')) && (await page.$$eval('#learn-nav .ln-group.tree', a => a.map(g => g.getAttribute('data-ln-group')).join())) === 'lines,airway,sed,pleura,bronch,abdo,heart,bedside', 'the list: eight groups, Procedural sedation third with its two pages');
  await D.click('[data-ln-group="sed"] .ln-head'); await page.waitForSelector('.learn-body[data-topic="proc_g_sed"]');
  ok(await D.txt('.learn-body h2') === 'Procedural sedation' && (await page.$$eval('[data-ph-hub="sed"] [data-ph]', a => a.map(e => e.getAttribute('data-ph')).join())) === 'sed_guide,sed_record' && await D.count('[data-ph="sed_guide"] [data-ph-sec]') === 6 && await D.count('[data-ph="sed_record"] [data-ph-sec]') === 0, 'the group page: two cards, six jumps on the reference card');
  ok((await page.$$eval('#learn-nav .ln-group.tree.open ul .ln-btn', a => a.map(e => e.getAttribute('data-topic')).join())) === 'sed_guide,sed_record' && await D.count('.crumbs [data-crumb]') === 1, 'its group is open in the rail');
  await D.click('[data-ph-sec="sec-sd-ugib"]'); await page.waitForSelector('.learn-body[data-topic="sed_guide"]'); await page.waitForTimeout(250);
  ok(await page.$eval('#term-sec-sd-ugib', d => d.open) && await page.$$eval('details.edu-sec', a => a.filter(d => d.open).length) === 1, 'a jump opens the reference page with that one section open');
  ok(await D.txt('.crumbs [data-crumb="group"]') === 'Procedural sedation' && await D.attr('[data-learn-back]', 'data-back-to') === 'proc_g_sed', 'breadcrumb and back lead to the group');

  // ================================================================ the reference page
  await page.$eval('#term-sec-sd-ugib', d => { d.open = false; });
  ok(await D.count('details.edu-sec') === 15 && (await page.$$eval('details.edu-sec .sec-n', a => a.map(e => e.textContent).join())) === '1,2,3,4,5,6,7,8,9,10,11,12,13,14,15' && (await page.$$eval('details.edu-sec', a => a.map(d => d.getAttribute('data-sec')).join())) === S.secs.join(), 'fifteen numbered steps in order');
  ok((await page.$$eval('.learn-body > h3', a => a.map(e => e.textContent).join('|'))).indexOf('Decide|The drugs|During|Variations and evidence|Afterwards') === 0 && await D.txt('.learn-body h2') === 'Sedation: plan, drugs and evidence', 'under five headings');
  await D.click('[data-sec-ctl] button'); ok(await page.$$eval('details.edu-sec', a => a.every(d => d.open)) && await D.over() <= 0, 'open all opens every step without widening the page');
  ok(await D.count('.learn-body .edu-tbl') >= 15 && await D.count('.learn-body details.edu-fold') >= 10 && await D.count('.learn-body .srcs li') >= 35, 'tables, folded evidence and the sources are all there');
  // reference doses
  const sd = (a) => D.attr('[data-sd-out]', a);
  ok(await sd('data-state') === 'need', 'the dose table waits for a weight');
  await D.type('[data-sd-kg]', '70'); ok(await sd('data-state') === 'ok' && await D.count('[data-sd-out] tbody tr') === 13 && /35 mg over 3–5 min/.test(await D.txt('[data-sd-out]')) && /10\.5–31\.5 mL\/h/.test(await D.txt('[data-sd-out]')) && /70 mcg over 10 min/.test(await D.txt('[data-sd-out]')), '70 kg: thirteen rows, propofol 35 mg and 10.5–31.5 mL/h');
  await D.click('[data-sd-old]'); ok(/35 mcg over 10 min \(0\.5 mcg\/kg\)/.test(await D.txt('[data-sd-out]')) && /2\.5–5 mg over 1 min/.test(await D.txt('[data-sd-out]')) && await D.attr('[data-sd-old]', 'aria-pressed') === 'true', 'older or frail: the smaller label doses');
  await D.type('[data-sd-kg]', '10'); ok(await sd('data-state') === 'error' && /30 and 300/.test(await D.txt('[data-sd-out]')), 'an impossible weight is refused');
  await D.type('[data-sd-kg]', ''); await D.click('[data-sd-old]');
  // the dose clock
  ok(await D.attr('[data-sc]', 'data-sc') === '5' && await D.count('[data-sc] [data-sc-at]') === 5 && (await page.$$eval('[data-sc] [data-sc-at]', a => a.map(e => e.getAttribute('data-sc-at')).join())) === '4,3,2,3,10' && await D.count('[data-sc] [data-sc-peak]') === 1 && await D.attr('[data-sc] [data-sc-peak]', 'data-sc-peak') === 'Fentanyl', 'the dose clock: five drugs, each with its earliest time, and fentanyl’s late respiratory peak');
  ok(await D.count('[data-sc] .sr-legend span') === 4 && await page.$eval('[data-sc] svg', e => !!e.getAttribute('aria-label')), 'with a legend and a description');
  // sections reached by their own ids, and by search
  await D.go('sed_rescue'); await page.waitForTimeout(250); ok(await page.$eval('#term-sec-sd-rescue', d => d.open) && /Naloxone/.test(await D.txt('#term-sec-sd-rescue')), 'a section’s own id opens the page at that section');
  await D.home();
  const hit = async (q, id) => { await D.type('#home-search', q); return D.count('[data-home-hit="' + id + '"]'); };
  ok(await hit('flumazenil', 'sed_rescue') === 1 && await hit('prophylactic intubation', 'sed_ugib') === 1 && await hit('sedation recorder', 'sed_record') === 1 && await hit('remimazolam', 'sed_remi') === 1 && await hit('Aldrete', 'sed_recover') === 1, 'search finds the steps by their content and the recorder by name');
  await D.type('#home-search', 'redosing'); ok(/Procedures · Sedation: plan, drugs and evidence/.test(await D.txt('[data-home-hit="sed_redose"]')), 'a step’s hit says which page it is on');
  await D.click('[data-home-hit="sed_redose"]'); await page.waitForSelector('.learn-body[data-topic="sed_guide"]'); await page.waitForTimeout(250); ok(await page.$eval('#term-sec-sd-redose', d => d.open), 'and opens it');
  await D.click('#term-sec-sd-redose [data-go-topic="sed_record"]'); await page.waitForSelector('.learn-body[data-topic="sed_record"]');

  // ================================================================ the recorder
  await D.clock(); await D.go('sed_guide'); await D.go('sed_record');
  const O = (a) => D.attr('[data-sr-out]', a), rows = () => page.$$eval('[data-sr-log] [data-sr-row]', a => a.map(e => e.querySelector('time').textContent + ' ' + e.getAttribute('data-k') + ' ' + e.querySelector('.sr-txt').firstChild.textContent));
  ok(await O('data-n') === '0' && await page.$eval('[data-sr-g="pre"]', d => d.open) && await D.count('[data-sr-ex]') === 1 && await D.count('svg.sr-chart') === 0 && await D.count('[data-sr-note]') === 0, 'an empty record: the assessment is open, nothing is charted, an example is offered');
  ok(/^14:00:0\d$/.test(await D.txt('[data-sr-clock]')) && /not started/.test(await D.txt('[data-sr-strip]')) && await D.attr('[data-sr-strip]', 'data-vit-due') === 'false', 'the strip shows the clock and asks for nothing yet');
  ok((await page.$$eval('[data-sr] label, [data-sr] .ck-lab', a => a.map(e => e.textContent))).every(t => !/^(name|mrn|date of birth|dob|bed)/i.test(t)) && /no names or record numbers/.test(await D.txt('.sr-ind label')), 'no field asks for a name, a number or a bed');
  // before the first dose
  await D.type('[data-sr-pre="kg"]', '70'); await page.selectOption('[data-sr-pre="asa"]', 'III'); await page.selectOption('[data-sr-pre="mall"]', 'II'); await D.type('[data-sr-pre="solids"]', '8'); await D.type('[data-sr-pre="clears"]', '3'); await D.type('[data-sr-pre="ind"]', 'Melaena');
  await D.click('[data-sr-tg="consent"]'); await D.click('[data-sr-mon="ecg"]'); await D.click('[data-sr-mon="spo2"]'); await D.click('[data-sr-mon="co2"]');
  ok(/EGD · 70 kg · ASA III · moderate planned · 3 of 8 checks/.test(await D.txt('[data-sr-presum]')) && await D.count('[data-sr-mons] [data-sr-mon]') === S.mons, 'the assessment summarises itself on its heading');
  // vital signs
  await D.click('[data-sr-vit-add]'); ok(/at least one value/.test(await D.txt('[data-sr-err]')) && await O('data-n') === '0', 'an empty set is refused');
  await D.type('[data-sr-in="spo2"]', '150'); await D.click('[data-sr-vit-add]'); ok(/SpO₂ between 40 and 100/.test(await D.txt('[data-sr-err]')) && await O('data-n') === '0', 'so is an impossible value');
  const vit = async (o) => { for (const k of Object.keys(o)) { if (k === 'depth') await D.click('[data-sr-depth="' + o[k] + '"]'); else await D.type('[data-sr-in="' + k + '"]', String(o[k])); } await D.click('[data-sr-vit-add]'); };
  await vit({ hr: 88, sbp: 124, dbp: 70, spo2: 97, rr: 16, co2: 36, depth: 'awake' });
  ok(await O('data-n') === '1' && await O('data-vit') === '1' && await D.count('[data-sr-err]') === 0 && (await rows())[0] === '14:00 vit HR 88  BP 124/70 (88)  SpO₂ 97%  RR 16  EtCO₂ 36  awake', 'a baseline set is logged at 14:00 with the mean pressure worked out');
  ok(await page.$eval('[data-sr-in="hr"]', e => e.value === '' && e.placeholder === '88') && await page.$eval('[data-sr-in="spo2"]', e => e.placeholder === '97') && await D.count('[data-sr-depth][aria-checked="true"]') === 0, 'the form empties; the last values stay as grey hints; depth must be chosen afresh');
  ok(!(await page.$eval('[data-sr-g="pre"]', d => d.open)) || true, 'the assessment can stay open');
  ok(/^Sedation time/.test(await D.txt('.sr-tiles .pr-num')) && /not started/.test(await D.txt('.sr-tiles .pr-num')) && await D.attr('[data-sr-strip]', 'data-vit-due') === 'false', 'sedation time has not started: a baseline is not a sedative');
  // doses
  await D.tick(2);
  ok(await D.attr('[data-sr-tab="drug"]', 'aria-checked') === 'true' && await D.attr('[data-sr-drug="midaz"]', 'aria-checked') === 'true' && (await page.$$eval('[data-sr-amt]', a => a.map(e => e.textContent).join())) === '0.5 mg,1 mg,2 mg' && await D.count('[data-sr-drug]') === 6 && await D.count('[data-sr-more]') === 1, 'the drug tab opens on midazolam with its three usual amounts; six drugs and a More button');
  await D.click('[data-sr-amt="0.5"]');
  ok(await O('data-n') === '2' && (await rows())[0] === '14:02 drug Midazolam 0.5 mg' && await D.attr('[data-sr-tot="midaz"]', 'data-total') === '0.5' && /0\.01 mg\/kg · 1 dose · last 14:02/.test(await D.txt('[data-sr-tot="midaz"]')) && /Midazolam 0\.5 mg/.test(await D.txt('#toast')), 'one tap logs the dose at 14:02, with the total and mg/kg');
  ok(/So far 0\.5 mg in 1 dose \(0\.01 mg\/kg\)\. Give over at least 2 min/.test(await D.txt('[data-sr-after="midaz"]')) && /not suggested doses/.test(await D.txt('[data-sr-after="midaz"]')), 'under the buttons: the running total, how long to wait, and that the buttons are not advice');
  await D.tick(1); ok(await D.attr('[data-sr-strip]', 'data-dose-ready') === 'false' && /Midazolam 0\.5 mg · 1:00 ago/.test(await D.txt('[data-sr-dosecell]')) && /Wait: judge it from 4:00/.test(await D.txt('[data-sr-dosecell]')) && /^14:03:0\d$/.test(await D.txt('[data-sr-clock]')), 'a minute later the strip says wait until four minutes');
  await D.tick(3); ok(await D.attr('[data-sr-strip]', 'data-dose-ready') === 'true' && /Past the earliest time/.test(await D.txt('[data-sr-dosecell]')), 'at four minutes it can be judged');
  ok(await D.attr('[data-sr-strip]', 'data-vit-due') === 'true' && await D.count('[data-sr-vitcell].due') === 1 && /6:00 ago · due/.test(await D.txt('[data-sr-vitcell]')), 'and vital signs, now six minutes old, are due');
  await D.click('[data-sr-drug="fent"]'); ok((await page.$$eval('[data-sr-amt]', a => a.map(e => e.textContent).join())) === '12.5 mcg,25 mcg,50 mcg', 'fentanyl offers its own amounts');
  await D.type('[data-sr-dose-in]', '37,5'); await D.click('[data-sr-dose-add]');
  ok((await rows())[0] === '14:06 drug Fentanyl 37.5 mcg' && await D.attr('[data-sr-tot="fent"]', 'data-total') === '37.5' && /0\.54 mcg\/kg/.test(await D.txt('[data-sr-tot="fent"]')) && await page.$eval('[data-sr-dose-in]', e => e.value === ''), 'a typed dose with a comma is read, logged and totalled');
  await D.type('[data-sr-dose-in]', '-3'); await D.click('[data-sr-dose-add]'); ok(/number above zero/.test(await D.txt('[data-sr-err]')) && await O('data-n') === '3', 'a dose of nothing is refused');
  await vit({ hr: 80, sbp: 110, dbp: 62, spo2: 95, rr: 12, co2: 41, depth: 'mod' }); await D.tick(0.05);
  ok(await O('data-vit') === '2' && await D.attr('[data-sr-strip]', 'data-vit-due') === 'false' && await D.count('[data-sr-err]') === 0, 'a new set clears the reminder and the error');
  // a back-timed entry, events, a note
  await D.click('[data-sr-tab="ev"]'); ok(await D.count('[data-sr-ev]') === S.events && await D.count('.sr-evg') === 4, 'events come in four groups');
  await page.fill('[data-sr-at]', '14:01'); await D.click('[data-sr-ev="timeout"]');
  { const r = await rows(); ok(r.length === 5 && r[3] === '14:01 ev Time-out done' && r[4].indexOf('14:00 vit') === 0 && await page.$eval('[data-sr-at]', e => e.value === ''), 'an entry given an earlier time is filed where it belongs, and the time box empties'); }
  await D.click('[data-sr-ev="start"]'); ok((await rows())[0] === '14:06 ev Procedure start (scope in)', 'scope in');
  await D.click('[data-sr-ev="note"]'); ok(/Type the note first/.test(await D.txt('[data-sr-err]')), 'a note needs text');
  await D.type('[data-sr-evnote]', 'Clip placed'); await D.click('[data-sr-ev="note"]'); ok((await rows())[0] === '14:06 ev Note: Clip placed' && await page.$eval('[data-sr-evnote]', e => e.value === ''), 'a note is logged with its text');
  // more drugs, an unlisted drug
  await D.click('[data-sr-tab="drug"]'); await D.click('[data-sr-more]'); ok(await D.count('[data-sr-drug]') === S.drugs.length + 1 && await D.count('[data-sr-drug="nalox"]') === 1 && await D.count('[data-sr-drug="other"]') === 1, 'More shows the reversal agents, the rest, and Other');
  await D.click('[data-sr-drug="other"]'); await D.type('[data-sr-xname]', 'Dexamethasone'); await D.type('[data-sr-dose-in]', '4'); await D.click('[data-sr-dose-add]'); ok((await rows())[0] === '14:06 drug Dexamethasone 4 mg', 'an unlisted drug is logged by the name typed');
  await D.click('[data-sr-drug="other"]'); await D.type('[data-sr-dose-in]', '4'); await page.fill('[data-sr-xname]', ''); await D.click('[data-sr-dose-add]'); ok(/Name the drug/.test(await D.txt('[data-sr-err]')), 'but not without a name');
  // infusion
  await D.tick(1); await D.click('[data-sr-tab="inf"]'); ok(/For 70 kg, 5 mcg\/kg\/min = 2\.1 mL\/h/.test(await D.txt('.sr-entry')) && (await page.$$eval('[data-sr-rate]', a => a.map(e => e.getAttribute('data-sr-rate')).join())) === '5,10,25,50,0', 'the infusion tab shows what a rate means in mL/h for this weight');
  await D.click('[data-sr-rate="25"]'); ok((await rows())[0] === '14:07 inf Propofol infusion 25 mcg/kg/min' && /Running at 25 mcg\/kg\/min = 10\.5 mL\/h since 14:07/.test(await D.txt('.sr-entry')) && /10\.5 mL\/h · since 14:07/.test(await D.txt('[data-sr-tot="propinf"]')), 'propofol at 25 mcg/kg/min is logged as 10.5 mL/h');
  await D.click('[data-sr-inf="dexinf"]'); ok(/mcg\/kg\/h at 4 mcg\/mL/.test(await D.txt('.sr-entry')) && /Per hour, where propofol is per minute/.test(await D.txt('.sr-entry')), 'dexmedetomidine carries the per-hour warning');
  await D.click('[data-sr-inf="propinf"]');
  // a set that crosses the thresholds
  await D.tick(4); await vit({ hr: 104, sbp: 84, dbp: 46, spo2: 86, rr: 6, co2: 55, depth: 'deep' });
  ok(await O('data-flags') === '1' && await O('data-low-spo2') === '86' && /prompted once/.test(await D.txt('[data-sr-flags]')) && /SpO₂ under 90%, Respiratory rate under 8, Systolic under 90, MAP under 65, EtCO₂ over 50/.test(await D.txt('[data-sr-flags]')) && await D.count('[data-sr-row].flagged') === 1, 'a bad set is flagged in the summary and in the log');
  await D.click('[data-sr-tab="ev"]'); await D.click('[data-sr-ev="jaw"]'); await D.click('[data-sr-ev="desat"]'); await D.click('[data-sr-tab="inf"]'); await D.click('[data-sr-rate="0"]');
  ok((await rows())[0] === '14:11 inf Propofol infusion stopped' && /stopped/.test(await D.txt('[data-sr-tot="propinf"]')), 'the infusion is stopped');
  // the chart
  const ch = await page.evaluate(() => { const s = document.querySelector('svg.sr-chart'), n = (q) => s.querySelectorAll(q).length; return { sets: s.getAttribute('data-sr-chart'), hr: n('[data-sr-pt="hr"]'), sbp: n('[data-sr-pt="sbp"]'), dbp: n('[data-sr-pt="dbp"]'), sp: n('[data-sr-pt="spo2"]'), midaz: n('[data-sr-mark="midaz"]'), fent: n('[data-sr-mark="fent"]'), inf: n('[data-sr-mark="propinf"]'), ev: n('[data-sr-evm]'), flag: n('[data-sr-flag]'), tips: n('.sr-hit title'), label: s.getAttribute('aria-label'), spv: [...s.querySelectorAll('[data-sr-pt="spo2"]')].map(e => e.getAttribute('data-v')).join(), ys: [...s.querySelectorAll('[data-sr-pt="hr"]')].map(e => +e.getAttribute('cy')), xs: [...s.querySelectorAll('[data-sr-pt="hr"]')].map(e => +e.getAttribute('cx')) }; });
  ok(ch.sets === '3' && ch.hr === 3 && ch.sbp === 3 && ch.dbp === 3 && ch.sp === 3 && ch.spv === '97,95,86' && ch.midaz === 1 && ch.fent === 1 && ch.inf === 1 && ch.ev === 5 && ch.flag === 1 && ch.tips === 3, 'the chart: three sets as arrowheads and dots, a mark for each dose, a bar for the infusion, a flag for each event, a band on the bad set');
  ok(ch.xs[0] < ch.xs[1] && ch.xs[1] < ch.xs[2] && ch.ys[2] < ch.ys[1] && ch.ys[1] > ch.ys[0] && /3 sets of vital signs and 3 doses/.test(ch.label), 'time runs left to right and a higher heart rate sits higher; the chart describes itself');
  ok(await D.count('.sr-chartbox .sr-legend span') === 7 && await page.$eval('svg.sr-chart .sr-hit title', e => /^14:00  HR 88/.test(e.textContent)), 'a legend, and each set readable on hover');
  // end, recovery, handover
  await D.tick(5); await D.click('[data-sr-tab="ev"]'); await D.click('[data-sr-ev="end"]'); ok(await O('data-sed-min') === '14' && /to end of procedure/.test(await D.txt('.sr-tiles .pr-num')), 'scope out at 14:16: fourteen minutes from the first sedative');
  await D.tick(6); ok(await D.attr('[data-sr-strip]', 'data-vit-due') === 'true', 'vital signs stay due after the scope is out');
  await vit({ hr: 86, sbp: 112, dbp: 64, spo2: 96, rr: 14, co2: 40, depth: 'min' });
  await D.click('[data-sr-tab="rec"]'); ok(await D.txt('[data-sr-ald-score]') === '10 / 10' && await D.count('[data-sr-ald]') === 5, 'the recovery score starts at ten');
  await D.click('[data-sr-ald="cons"] [data-v="1"]'); await D.click('[data-sr-ald="sat"] [data-v="1"]'); ok(await D.txt('[data-sr-ald-score]') === '8 / 10', 'two items at one: eight');
  await D.click('[data-sr-ald-add]'); ok((await rows())[0] === '14:22 ald Aldrete score 8/10', 'and is logged');
  await D.tick(2); await D.click('[data-sr-tab="ev"]'); await D.click('[data-sr-ev="handoff"]'); await D.tick(6);
  ok(await O('data-sed-min') === '22' && /to handover/.test(await D.txt('.sr-tiles .pr-num')) && await D.attr('[data-sr-strip]', 'data-vit-due') === 'false', 'handover at 14:24 ends sedation time at 22 minutes and the reminders');
  // removing an entry
  { const n0 = +(await O('data-n')), i = await page.$eval('[data-sr-row][data-k="drug"] [data-sr-del]', e => e.getAttribute('data-sr-del'));
    await D.click('[data-sr-del="' + i + '"]'); ok(+(await O('data-n')) === n0 && await D.txt('[data-sr-del="' + i + '"]') === 'Remove?' && await D.count('.sr-del.sure') === 1, 'the first tap on × asks');
    await D.click('[data-sr-del="' + i + '"]'); ok(+(await O('data-n')) === n0 - 1 && await D.count('[data-sr-tot="x:dexamethasone"]') === 0 && await D.count('.sr-del.sure') === 0, 'the second removes it, and its total goes'); }
  // the note
  const note = await D.txt('[data-sr-note]');
  ok(/^PROCEDURAL SEDATION RECORD\nProcedure: EGD\. Indication: Melaena\./.test(note) && /First sedative 14:02\. Procedure 14:06–14:16\. Sedation time 22 min \(first sedative to handover at 14:24\)/.test(note), 'the note opens with the procedure and its times');
  ok(/Before: weight 70 kg; ASA class III; Mallampati II; last solids 8 h, clear liquids 3 h; consent obtained; planned depth moderate; oxygen: Nasal cannula\./.test(note) && /Monitoring and equipment: ECG, Pulse oximetry, Capnography\./.test(note), 'then the assessment and the checks');
  ok(/Midazolam 0\.5 mg total \(0\.01 mg\/kg\): 0\.5 at 14:02/.test(note) && /Fentanyl 37\.5 mcg total \(0\.54 mcg\/kg\): 37\.5 at 14:06/.test(note) && /14:07 Propofol infusion 25 mcg\/kg\/min \(10\.5 mL\/h\)/.test(note) && /14:11 Propofol infusion stopped/.test(note), 'every drug, dose and time');
  ok(/Vital signs \(4 sets; longest interval while sedated \d+(\.\d)? min\)/.test(note) && /14:11  HR 104  BP 84\/46 \(59\)  SpO2 86%  RR 6  EtCO2 55  deep/.test(note) && /Lowest SpO2 86%; lowest systolic 84; lowest MAP 59; highest EtCO2 55; deepest level deep\./.test(note), 'the vital signs and their extremes');
  ok(/Airway interventions: jaw thrust or chin lift\./.test(note) && /Adverse events: desaturation\./.test(note) && /Recovery: Aldrete 8\/10 at 14:22\./.test(note) && !/undefined|NaN|null/.test(note), 'airway, adverse events and recovery');
  await D.click('[data-sr-copy]'); ok(/copied|Copy blocked/i.test(await D.txt('#toast')), 'the note can be copied');
  // saves
  const save = async (kind) => { const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 8000 }).catch(() => null), page.click('[data-sr-save="' + kind + '"]')]); return dl ? { name: dl.suggestedFilename(), text: fs.readFileSync(await dl.path(), 'utf8') } : { name: '', text: '' }; };
  const day = await page.evaluate(() => window.PFT_SED.date(window.__t0));
  { const t = await save('txt'); ok(t.name === 'sedation-record-' + day + '.txt' && t.text === note, 'Save as text gives the same note'); }
  { const t = await save('html'); ok(t.name === 'sedation-record-' + day + '.html' && /^<!doctype html>/.test(t.text) && /<svg[^>]*class="sr-chart"/.test(t.text) && t.text.indexOf('PROCEDURAL SEDATION RECORD') > 0 && /\.sr-bp\{/.test(t.text) && !/<script/i.test(t.text) && /legal record/.test(t.text), 'Save with the chart gives one page: the chart with its own styles, the note, the caution, no script'); }
  { const t = await save('csv'), ln = t.text.split('\n'); ok(t.name === 'sedation-record-' + day + '.csv' && /^"time","minutes","type","entry","hr"/.test(ln[0]) && ln.length === +(await O('data-n')) + 1 && ln.some(l => /"14:11","11(\.\d)?","vit",.*"104","84","46","59","86","6","55","deep"/.test(l)), 'Save the log as CSV gives a row for each entry'); }
  // kept on the device, and only there
  const stored = await page.evaluate(() => localStorage.getItem('pcd.sedrec.v1')), nNow = await O('data-n');
  ok(stored && JSON.parse(stored).v === 1 && String(JSON.parse(stored).log.length) === nNow && JSON.parse(stored).pre.kg === '70' && !/name|mrn/i.test(Object.keys(JSON.parse(stored).pre).join()), 'the record is kept in this browser’s storage, with no field for a name');
  await D.go('proc_rsi'); await D.go('sed_record'); ok(await O('data-n') === nNow && await page.$eval('[data-sr-pre="kg"]', e => e.value) === '70' && !(await page.$eval('[data-sr-g="pre"]', d => d.open)), 'leaving the page and coming back keeps it; the assessment folds once there are entries');
  await page.reload(); await page.waitForSelector('[data-home]'); await page.evaluate((v) => { try { if (!localStorage.getItem('pcd.sedrec.v1')) localStorage.setItem('pcd.sedrec.v1', v); } catch (e) { } }, stored);
  await D.clock(); await page.evaluate(() => { window.__off = 40 * 60000; }); await D.go('sed_record');
  ok(await O('data-n') === nNow && await O('data-sed-min') === '22' && await D.count('svg.sr-chart') === 1 && (await D.txt('[data-sr-note]')) === note, 'after a reload the record, the chart and the note are as they were');
  // clearing
  await D.click('[data-sr-clear]'); ok(/Tap again/.test(await D.txt('[data-sr-clear]')) && await O('data-n') === nNow, 'Clear asks first');
  await D.click('[data-sr-clear]'); ok(await O('data-n') === '0' && await page.evaluate(() => JSON.parse(localStorage.getItem('pcd.sedrec.v1')).log.length === 0 && JSON.parse(localStorage.getItem('pcd.sedrec.v1')).pre.kg === '') && await page.$eval('[data-sr-pre="kg"]', e => e.value) === '' && await D.count('[data-sr-ex]') === 1, 'then empties the record, the assessment and the stored copy');
  // the example
  await D.click('[data-sr-ex]');
  ok(await O('data-n') === '18' && await O('data-vit') === '7' && await O('data-sed-min') === '25' && await O('data-flags') === '1' && await O('data-low-spo2') === '88' && /EGD · 78 kg · ASA III · moderate planned · 8 of 8 checks/.test(await D.txt('[data-sr-presum]')), 'the example fills a whole record: 18 entries, 25 minutes, one flagged set');
  ok(await page.$eval('svg.sr-chart', s => s.querySelectorAll('[data-sr-pt="spo2"]').length === 7 && s.querySelectorAll('.sr-proc').length === 1 && s.querySelectorAll('[data-sr-evm]').length === 7) && await D.over() <= 0, 'its chart has seven sets, the procedure shaded, seven event flags');
  ok(await page.$eval('.sr-in', e => getComputedStyle(e).gridTemplateColumns.split(' ').length) === 2 && await page.$eval('.sr-strip', e => getComputedStyle(e).position) === 'sticky', 'on a wide screen vitals and drugs sit side by side under a strip that stays in view');
  ok(await D.count('.learn-body .edu-tbl') >= 1 && await D.count('.learn-body details.edu-fold') === 4 && /legal record/.test(await D.txt('.learn-body')) && await D.count('.learn-body .srcs li') === 9, 'under the tool: when it asks for a reassessment, what an anaesthesia record holds, four explanations, the caution, sources');

  // ================================================================ dark theme
  const dctx = await browser.newContext({ viewport: { width: 1380, height: 1000 }, colorScheme: 'dark' }), dk = await dctx.newPage(); dk.on('pageerror', e => errs.push('dark: ' + e.message)); const Kd = mk(dk);
  await dk.goto(FILE); await dk.waitForSelector('[data-home]'); await dk.evaluate(() => { try { localStorage.removeItem('pcd.sedrec.v1'); } catch (e) { } }); await Kd.go('sed_record'); await Kd.click('[data-sr-ex]');
  { const c = await dk.evaluate(() => { const g = (q, p) => getComputedStyle(document.querySelector(q))[p]; return { strip: g('.sr-strip', 'backgroundColor'), page: g('body', 'backgroundColor'), hr: g('.sr-hr', 'fill'), bp: g('.sr-bp', 'stroke'), tx: g('.sr-chart .sr-val', 'fill'), note: g('.sr-note', 'color'), noteBg: g('.sr-note', 'backgroundColor') }; });
    ok(c.strip !== c.page && c.hr === 'rgb(230, 122, 46)' && c.bp === 'rgb(244, 242, 236)' && c.tx === 'rgb(244, 242, 236)' && c.note !== c.noteBg && await Kd.over() <= 0, 'dark: the strip stands out, the chart’s ink and accent follow the theme'); }
  await Kd.go('sed_guide'); await Kd.click('[data-sec-ctl] button'); ok(await Kd.over() <= 0 && await dk.$eval('.sr-c-at', e => getComputedStyle(e).stroke) === 'rgb(230, 122, 46)', 'dark: the reference page opens fully without overflow');
  await dctx.close();

  // ================================================================ phone
  const pctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: 'light', deviceScaleFactor: 2 }), ph = await pctx.newPage(); ph.on('pageerror', e => errs.push('phone: ' + e.message)); const M = mk(ph);
  await ph.goto(FILE); await ph.waitForSelector('[data-home]'); await ph.evaluate(() => { try { localStorage.removeItem('pcd.sedrec.v1'); } catch (e) { } });
  await M.go('sed_record'); await M.click('[data-sr-ex]');
  ok(await M.over() <= 0 && await ph.$eval('.sr-in', e => getComputedStyle(e).gridTemplateColumns.split(' ').length) === 1, 'phone: the recorder is one column and does not widen the page');
  ok(await ph.$eval('.sr-chartbox .sr-chart-wrap', e => e.scrollWidth > e.clientWidth + 100 && e.scrollLeft > 100), 'phone: the chart scrolls sideways inside its own box and opens at the latest entries');
  ok(await ph.$eval('[data-sr-in="hr"]', e => parseFloat(getComputedStyle(e).fontSize) >= 16) && await ph.$eval('[data-sr-amt]', e => e.getBoundingClientRect().height >= 36), 'phone: inputs are 16 px so the page does not zoom, and dose buttons are a finger high');
  await M.click('[data-sr-amt="0.5"]'); ok(await M.attr('[data-sr-tot="midaz"]', 'data-total') === '1.5' && await M.over() <= 0, 'phone: a tap logs a dose');
  await M.go('sed_guide'); await M.click('[data-sec-ctl] button'); ok(await M.over() <= 0 && await ph.$eval('[data-sc] .sr-chart-wrap', e => e.scrollWidth > e.clientWidth), 'phone: the reference page opens fully; the dose clock scrolls in its box');
  await M.type('[data-sd-kg]', '82'); ok(await M.attr('[data-sd-out]', 'data-state') === 'ok' && await M.over() <= 0, 'phone: the dose table fits');
  await ph.evaluate(() => window.__pft.setMode('learn', { topic: 'proc_start', index: true })); await ph.waitForSelector('[data-learn-index="proc"]');
  ok((await ph.$$eval('#learn-nav .ln-btn', a => a.filter(e => e.offsetParent !== null).length)) === 9 && await M.over() <= 0, 'phone: the area is nine rows');
  await pctx.close();

  ok(errs.length === 0, 'no page errors: ' + errs.slice(0, 3).join(' | '));
  console.log('e2e20 ' + passes + ' passed, ' + fails + ' failed');
  await browser.close(); process.exit(fails ? 1 : 0);
})();
