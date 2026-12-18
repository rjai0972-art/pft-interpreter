// v8.30 in the browser: ECMO revisited. Tables that fill their width; sources folded; the trials with their cards; the bedside check with
// three gases, the base excess, the oxygen uptake, the weaning read and the numbers in the order they are said; the configurations drawn
// on the body, the cannula arithmetic and the nine steps; the consoles in their own order with a place for the reader's photograph; and
// the circuit lab as cases, with interventions chosen one at a time. Phone and desktop, light and dark. Only failures print.
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const path = require('path');
const DIST = path.resolve(__dirname, '..', 'dist'), U = (f) => 'file://' + path.join(DIST, f);
let fails = 0, passes = 0;
const ok = (c, m) => { if (c) passes++; else { fails++; console.log('FAIL:', m); } };
const mk = (pg) => ({ txt: (sel) => pg.$eval(sel, e => e.textContent), count: (sel) => pg.locator(sel).count(), attr: (sel, a) => pg.getAttribute(sel, a),
  all: (sel, a) => pg.$$eval(sel, (els, a) => els.map(e => a ? e.getAttribute(a) : e.textContent).join('|'), a || null),
  over: () => pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
  go: async (t) => { await pg.evaluate((x) => window.__pft.setMode('learn', { topic: x }), t); await pg.waitForSelector('.learn-body[data-topic="' + t + '"]'); await pg.waitForTimeout(220); },
  click: async (sel) => { await pg.click(sel); await pg.waitForTimeout(160); },
  fill: async (k, v) => { await pg.fill('[data-ecx-in="' + k + '"]', v); await pg.waitForTimeout(50); },
  setEc: async (k, v) => { if (!(await pg.locator('[data-ec-deck] [data-ec="' + k + '"]').count())) { await pg.click('[data-ec-add="' + k + '"]'); await pg.waitForTimeout(140); }
    await pg.locator('[data-ec-deck] [data-ec="' + k + '"]').evaluate((e, val) => { e.value = String(val); e.dispatchEvent(new Event('input', { bubbles: true })); }, v); await pg.waitForTimeout(130); },
  vis: (sel) => pg.$eval(sel, e => !!(e.offsetParent || e.getClientRects().length)) });

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const errs = [];
  const open = async (url, w, h, scheme) => { const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: scheme || 'light', hasTouch: w < 500 }), pg = await ctx.newPage();
    pg.on('pageerror', e => errs.push(String(e))); pg.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errs.push(m.text()); });
    await pg.goto(url); await pg.waitForSelector('[data-home]'); return Object.assign({ pg: pg, ctx: ctx }, mk(pg)); };

  /* ================================================================ desktop */
  const D = await open(U('PulmCritDaddy_standalone.html'), 1280, 900), page = D.pg;

  /* ---- the introduction: group names, a table that fills its width, sources folded, the trials */
  await D.go('ecmo_intro');
  const tb = await page.evaluate(() => { const t = document.querySelector('.learn-body table.edu-tbl.c2'), w = t.parentElement.getBoundingClientRect(), hd = t.querySelector('thead').getBoundingClientRect(), bd = t.querySelector('tbody').getBoundingClientRect();
    return { disp: getComputedStyle(t).display, fill: Math.round(bd.width / w.width * 100), under: bd.top >= hd.bottom - 1, left: Math.round(bd.left - hd.left) }; });
  ok(tb.disp === 'table' && tb.fill >= 97 && tb.under && tb.left === 0, 'a two-column table is a table again: its body fills the width under its head (' + JSON.stringify(tb) + ')');
  ok(await D.count('.edu-tbl.stk.two') === 0, 'no guide table carries the class that the old grid rule caught');
  const src = await page.evaluate(() => { const hd = document.querySelector('.learn-body h3.srcs-h'), ul = document.querySelector('.learn-body ul.srcs'); return { open: hd.getAttribute('data-pg-open'), hidden: ul.classList.contains('pg-folded') && !ul.getClientRects().length, n: ul.children.length }; });
  ok(src.open === '0' && src.hidden && src.n >= 12, 'the sources start folded: ' + JSON.stringify(src));
  await D.click('.learn-body h3.srcs-h');
  ok(await D.vis('.learn-body ul.srcs') && await D.attr('.learn-body h3.srcs-h', 'data-pg-open') === '1', 'and the heading opens them');
  ok(await D.count('[data-ecx="trials"] [data-tr]') === 9 && await D.all('[data-tr]', 'data-tr') === 'cesar|eolia|pronecmo|rest|eclsshock|arrest|inception|levoecmo|rate', 'nine trials listed');
  const links = await page.$$eval('[data-tr-a]', a => a.map(e => e.href + ' ' + e.target + ' ' + e.rel));
  ok(links.length === 9 && links.every(l => /^https:\/\/\S+ _blank noopener noreferrer$/.test(l)) && /pubmed\.ncbi\.nlm\.nih\.gov\/29791822/.test(links[1]), 'each name is a link to the paper, opening in a new tab');
  ok(await D.attr('[data-tr-pane]', 'data-tr-pane') === 'eolia' && /very severe ARDS/.test(await D.txt('[data-tr-pane]')) && await D.vis('[data-tr-pane]'), 'on a wide screen the card of one trial sits beside the list');
  await page.hover('[data-tr="eclsshock"]'); await page.waitForTimeout(120);
  const pane = await D.txt('[data-tr-pane]');
  ok(await D.attr('[data-tr-pane]', 'data-tr-pane') === 'eclsshock' && /Who/.test(pane) && /Arms/.test(pane) && /Entry/.test(pane) && /Excluded/.test(pane) && /lactate above 3/i.test(pane) && /Bottom line/.test(pane), 'pointing at a row brings its card: who, arms, entry, exclusions, result, bottom line');
  await page.hover('h1, .step-head'); await page.waitForTimeout(120);
  ok(await D.attr('[data-tr-pane]', 'data-tr-pane') === 'eolia', 'and it returns to the chosen trial when the pointer leaves');
  await D.click('[data-tr="rate"] .tr-tested');
  ok(await D.attr('[data-tr-pane]', 'data-tr-pane') === 'rate' && /non-inferior|no anticoagulation/.test(await D.txt('[data-tr-pane]')), 'a click chooses a trial');
  const g = await page.evaluate(() => window.PFT_ECMO.groups.map(x => x.title).join('|'));
  ok(g === 'Introduction|Physiology|At the bedside|The patient|Practice', 'the groups: Introduction first, Physiology before the bedside');
  ok(await D.over() <= 0, 'nothing runs off the page');

  /* ---- the bedside check */
  await D.go('ecmo_check');
  ok(await D.count('[data-ecx-gg] .gg-in') === 16 && await D.all('[data-ecx-gr]', 'data-ecx-gr') === 'ph|pco2|po2|so2|hco3|be' && await D.count('[data-ecx-grp]') === 5, 'the gases are a grid: six rows, three samples, sixteen cells; five groups');
  const box = await page.evaluate(() => { const i = document.querySelector('[data-ecx-in="flow"]'), w = i.closest('.ck-in').getBoundingClientRect(), gi = document.querySelector('.gg-in').getBoundingClientRect(); return { h: Math.round(w.height), w: Math.round(w.width), gh: Math.round(gi.height) }; });
  ok(box.h <= 36 && box.w <= 170 && box.gh <= 36, 'the fields are compact: ' + JSON.stringify(box));
  ok(await D.attr('[data-ecx-out]', 'data-state') === 'need' && await D.count('[data-ecx-wean]') === 0, 'empty: it asks, and offers no weaning read');
  await D.click('[data-ecx-ex]');
  ok(await D.attr('[data-ecx-need]', 'data-ecx-need') === '0' && /V′O2 across the membrane/.test(await D.txt('[data-ecx-d="xfer"]')) && /159/.test(await D.txt('[data-ecx-d="xfer"]')), 'the example is complete and gives the oxygen uptake across the membrane');
  ok(await D.attr('[data-ecx-wean]', 'data-ecx-wean') === 'fix' && await D.attr('[data-ecx-wean]', 'data-wn-cls') === 'hold' && /Fix the circuit before weaning/.test(await D.txt('[data-wn-big]')) && await D.count('[data-wn-ok]') === 7, 'its weaning read: fix the circuit first, with seven criteria marked');
  ok(await D.count('[data-wn-ok="n"]') === 2 && await D.count('[data-wn-next]') === 1 && +(await D.attr('[data-wn-opt]', 'data-wn-opt')) >= 3, 'two not met; a next step and things to optimise');
  ok(+(await D.attr('[data-ecx-say]', 'data-ecx-say')) >= 8 && /^Flow/.test(await D.txt('.say-dl dt')) && /sweep 4 L\/min, FdO2 1\.00/.test(await D.txt('.say-dl')), 'the numbers are set out in the order they are said');
  await D.click('[data-ecx-clearall]');
  for (const kv of [['sweep', '1.5'], ['fdo2', '21'], ['sao2', '95'], ['ph', '7.40'], ['paco2', '42']]) await D.fill(kv[0], kv[1]);
  await page.evaluate(() => { const d = document.querySelector('[data-ecx-grp="wean"]'); d.open = true; });
  for (const kv of [['vfio2', '40'], ['peep', '8'], ['pplat', '22'], ['vt', '6'], ['rr', '20']]) await D.fill(kv[0], kv[1]);
  ok(await D.attr('[data-ecx-wean]', 'data-ecx-wean') === 'trial' && await D.attr('[data-ecx-wean]', 'data-wn-cls') === 'go' && /Ready for a sweep-off trial/.test(await D.txt('[data-wn-big]')) && await D.count('[data-wn-ok="y"]') === 7, 'typed by hand: a sweep of 1.5 on FdO2 0.21 with a rested ventilator is ready for the sweep-off trial');
  await D.fill('peep', '14');
  ok(await D.attr('[data-ecx-wean]', 'data-wn-cls') === 'step' && await D.count('[data-wn-ok="n"]') === 1, 'PEEP 14 takes it back to "close"');
  await D.fill('be', '-9');
  ok(await D.count('[data-ecx-find="bd"]') === 1 && /Base deficit 9/.test(await D.txt('[data-ecx-find="bd"]')), 'a base excess of −9 is read as a base deficit of 9');
  await D.click('[data-ecx-be="bd"]');
  ok(await D.attr('[data-ecx-be="bd"]', 'aria-checked') === 'true' && /Base deficit/.test(await D.txt('[data-ecx-gr="be"] .gg-l')) && await D.count('[data-ecx-find="bd"]') === 0 && await D.count('[data-ecx-find="bex"]') === 1, 'switched to "typed as a deficit", the same −9 is a deficit of −9: an excess');
  await D.fill('be', '9');
  ok(await D.count('[data-ecx-find="bd"]') === 1, 'and 9 typed as a deficit is the deficit');
  await D.click('[data-ecx-mode="va"]'); await D.click('[data-ecx-ex]');
  ok(await D.attr('[data-ecx-wean]', 'data-ecx-wean') === 'ready' && /Not yet ready for a flow-down trial/.test(await D.txt('[data-wn-big]')) && /Patient \(right arm\)/.test(await D.txt('.gg-h')) && await D.count('[data-ecx-in="ne"]') === 1 && await D.count('[data-ecx-in="peep"]') === 0, 'VA: the right arm, the VA weaning fields, and a flow-down read');
  for (const kv of [['flow', '1.2'], ['sao2', '97'], ['vti', '13'], ['tdsa', '7'], ['cvp', '8'], ['spre', '68'], ['lact', '1.2'], ['lact0', '1.4'], ['pint', '120'], ['part', '100'], ['popost', '250']]) await D.fill(kv[0], kv[1]);
  ok(await D.attr('[data-ecx-wean]', 'data-ecx-wean') === 'trial' && await D.attr('[data-ecx-wean]', 'data-wn-cls') === 'go' && /Passing at minimal flow/.test(await D.txt('[data-wn-big]')), 'at 1.2 L/min with the echo criteria met: passing at minimal flow');
  await D.click('[data-ecx-wean] [data-ecx-read="ecmo_wean"]');
  ok(await page.evaluate(() => document.querySelector('.learn-body').getAttribute('data-topic')) === 'ecmo_wean', 'the card leads to the Liberation page');
  await D.go('ecmo_check');
  const heads = await page.$$eval('.learn-body > h3.pg-h', a => a.map(e => e.getAttribute('data-pg-title')));
  ok(heads.join('|') === 'Presenting the circuit|What does not wait for rounds|Why the base excess is asked for|How the check reads the rest|Sources', 'the page: how to present, what does not wait, why the base excess, how the rest is read');

  /* ---- cannulation */
  await D.go('ecmo_cannulation');
  const grid = await page.evaluate(() => { const it = [...document.querySelectorAll('.ec-cfg-grid.v2 .ec-cfg-item')], tops = [...new Set(it.map(e => Math.round(e.getBoundingClientRect().top)))], w = it.map(e => Math.round(e.getBoundingClientRect().width)); return { n: it.length, rows: tops.length, even: Math.max.apply(null, w) - Math.min.apply(null, w) <= 1, svg: document.querySelectorAll('svg.ec-cfg.cf2').length, pump: document.querySelectorAll('.cf-pump').length, mem: document.querySelectorAll('.cf-mem').length }; });
  ok(grid.n === 8 && grid.rows === 2 && grid.even && grid.svg === 8 && grid.pump === 8 && grid.mem === 8, 'eight configurations in two even rows of four, each drawn with its pump and membrane: ' + JSON.stringify(grid));
  ok(await D.all('[data-cfg]', 'data-cfg') === 'fj|dl|ff|vpa|pf|ax|ce|vav' && await D.count('.cf-key .cf-ki') === 5, 'venous configurations in the first row, arterial in the second; a key beneath');
  await D.click('[data-go-topic="ecmo_cannulate"]');
  ok(await page.evaluate(() => document.querySelector('.learn-body').getAttribute('data-topic')) === 'ecmo_cannulate' && await D.count('details.edu-sec') === 9 && await D.count('[data-ecx="cannula"]') === 1, 'it links to the step-by-step page: nine steps and the cannula arithmetic');
  ok(await D.attr('[data-cn-out]', 'data-cn-target') === '4.8-6.4' && /8\.3/.test(await D.txt('[data-cn-d="drainod"]')) && /about 6/.test(await D.txt('[data-cn-d="cap"]')), '80 kg on VV: 4.8 to 6.4 L/min; a 25 Fr is 8.3 mm across and gives about 6');
  await D.click('[data-cn-drain="21"]');
  ok(/about 4/.test(await D.txt('[data-cn-d="cap"]')) && await page.$eval('[data-cn-d="cap"]', e => e.classList.contains('bad')) && /short of the target/.test(await D.txt('[data-cn-notes]')), 'a 21 Fr drainage is short of the target, and says what to do');
  await page.fill('[data-cn-in="vessel"]', '6'); await page.waitForTimeout(80);
  ok(/up to 18/.test(await D.txt('[data-cn-d="vessel"]')) && /Neither cannula fits/.test(await D.txt('[data-cn-notes]')), 'a 6 mm vessel takes 18 Fr at most');
  await D.click('[data-cn-mode="va"]');
  ok(await D.all('[data-cn-ret]', 'data-cn-ret') === '15|17|19|21' && /per m²/.test(await D.txt('[data-cn-d="target"]')) && /distal perfusion catheter/.test(await D.txt('[data-cn-notes]')), 'VA: arterial sizes, a target by body surface, the catheter for the leg');
  await D.click('details.edu-sec[data-sec="c2"] > summary');
  ok(/three times the vessel’s diameter is the ceiling/.test(await D.txt('details.edu-sec[data-sec="c2"]')), 'step two gives the rule for sizing');

  /* ---- the consoles */
  await D.go('ecmo_console');
  ok(await D.count('[data-ecx-devb]') === 8 && await D.count('[data-ecx-face="generic"]') === 1 && await D.count('[data-ecx-photo]') === 0, 'eight consoles; the generic one explains itself and has no photograph slot');
  await D.click('[data-ecx-devb="cardiohelp"]');
  ok(await D.attr('.ecx-tiles:not(.two)', 'data-ecx-cols') === '2' && (await D.attr('.ecx-tiles:not(.two)', 'data-ecx-order')).indexOf('flow rpm pven part pint tart dp svo2') === 0 && await D.count('.ecx-tiles:not(.two) [data-ecx-tile]') === 10, 'the Cardiohelp: two columns, its own order, all ten tiles');
  ok(/How it is driven/.test(await D.txt('[data-ecx-face="cardiohelp"]')) && /rotary knob/.test(await D.txt('[data-ecx-face="cardiohelp"]')) && await D.attr('[data-ecx-photo]', 'data-ecx-photo') === '0', 'how it is driven, and a place for your own photograph');
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAgAAAAGCAYAAAD+Bd/7AAAAFUlEQVR42mNk+M9Qz0AEYBxVSF+FAP5FDvcfRYWgAAAAAElFTkSuQmCC', 'base64');
  await page.setInputFiles('[data-ecx-photo-in="cardiohelp"]', { name: 'console.png', mimeType: 'image/png', buffer: png }); await page.waitForTimeout(500);
  ok(await D.attr('[data-ecx-photo]', 'data-ecx-photo') === '1' && /^data:image\/jpeg/.test(await page.$eval('[data-ecx-photo] img', e => e.src)) && /this device only/.test(await D.txt('[data-ecx-photo]')), 'a picture chosen from the device is shown beside the tiles and kept on the device');
  await D.click('[data-ecx-devb="novalung"]');
  ok(await D.attr('[data-ecx-photo]', 'data-ecx-photo') === '0' && await D.attr('.ecx-tiles:not(.two)', 'data-ecx-cols') === '3', 'another console has its own slot, and its own layout');
  await D.click('[data-ecx-devb="cardiohelp"]'); await D.click('[data-ecx-photo-del="cardiohelp"]');
  ok(await D.attr('[data-ecx-photo]', 'data-ecx-photo') === '0' && await page.evaluate(() => window.localStorage.getItem('pcd.console.photo.cardiohelp')) === null, 'and it can be removed');
  await D.click('[data-ecx-devb="vitalflow"]');
  ok(/not confirmed/.test(await D.txt('[data-ecx-devline="vitalflow"]')) && await D.count('.ecx-tiles:not(.two) [data-ecx-tile][data-ecx-state="unk"]') === 8, 'what is not confirmed for a console is marked so');
  await D.click('[data-ecx-devb="generic"]');

  /* ---- the lab: the shelf */
  await D.go('ecmo_lab');
  ok(await D.attr('[data-ecmolab]', 'data-ec-view') === 'shelf' && await D.count('[data-ec-shelf] .ec-card') === 34 && await D.count('[data-ec-theme]') === 7 && await D.count('[data-ec-scenario]') === 0 && await D.count('[data-ec-deck]') === 0, 'the lab opens on its cases: thirty-four cards under seven themes, and no dials');
  ok(await D.all('[data-ec-theme]', 'data-ec-theme') === 'dials|drain|hypox|mem|va|wean|calls' && await D.attr('[data-ec-shelf] .ec-card', 'data-ec-pick') === 'r_alk', 'the themes in teaching order, starting with the simplest round');
  await D.click('[data-ec-filter="va"]');
  ok(await D.count('[data-ec-shelf] .ec-card') === 12 && await D.count('[data-ec-theme="hypox"]') === 0, 'filtered to VA: twelve cases');
  await D.click('[data-ec-filter="all"]');
  ok(await page.$$eval('.learn-body > h3.pg-h', a => a.map(e => e.getAttribute('data-pg-title')).join('|')) === 'Pressors and inotropes on the circuit', 'the rules are no longer a section of the page');

  /* ---- a round: choose the intervention, set it, send the gases */
  await D.click('[data-ec-pick="r_alk"]');
  ok(await D.attr('[data-ecmolab]', 'data-ec-view') === 'play' && await D.attr('[data-ecmolab]', 'data-ec-kind') === 'round' && await D.attr('[data-ec-deck]', 'data-ec-tray') === '0' && await D.count('[data-ec-deck] input') === 0 && /Nothing chosen yet/.test(await D.txt('[data-ec-deck]')), 'a round opens with the patient, the targets and an empty tray');
  ok(await D.all('[data-ec-pg]', 'data-ec-pg') === 'Circuit|At the bedside|Patient and ventilator|Drips' && await D.count('[data-ec-add]') === 18 && await D.count('[data-ec-action]') === 3 && await D.count('[data-ec-rules]') === 0, 'what can be done is offered as choices in four groups; the rule is not shown yet');
  await D.click('[data-ec-add="sweep"]');
  ok(await D.attr('[data-ec-add="sweep"]', 'aria-pressed') === 'true' && await D.attr('[data-ec-deck]', 'data-ec-tray') === '1' && await D.count('[data-ec-ctlk="sweep"] input[data-ec="sweep"]') === 1, 'choosing the sweep brings its control into the tray');
  await D.setEc('sweep', 2.5);
  ok(await D.attr('[data-ec-pending]', 'data-ec-pending') === '1' && /Sweep gas 5 → 2\.5/.test(await D.txt('[data-ec-order="sweep"]')), 'turning it writes the order');
  await D.click('[data-ec-send]');
  ok(await D.attr('[data-ec-targets]', 'data-ec-targets') === '3/3' && await D.count('[data-ec-solved]') === 1 && await D.attr('[data-ec-rules]', 'data-ec-rules') === 'memco2' && /Carbon dioxide leaves with the sweep/.test(await D.txt('[data-ec-rule="memco2"]')), 'the gases come back in range, and the rule the case runs on is given');
  await D.click('[data-ec-remove="sweep"]');
  ok(await D.attr('[data-ec-deck]', 'data-ec-tray') === '0' && await D.attr('[data-ec-add="sweep"]', 'aria-pressed') === 'false', 'the control can be taken back');
  await D.click('[data-ec-back]');
  ok(await D.attr('[data-ecmolab]', 'data-ec-view') === 'shelf' && await D.attr('[data-ec-pick="r_alk"]', 'data-ec-done') === 'best' && /1 of 34 worked/.test(await D.txt('[data-ec-progress]')), 'back on the shelf the case is ticked');

  /* ---- a guided case: the move is made on the circuit, and its dial appears */
  await D.click('[data-ec-pick="lab_chatter"]');
  ok(await D.attr('[data-ecmolab]', 'data-ec-kind') === 'guide' && await D.count('[data-ec-gopt]') === 4 && await D.attr('[data-ec-deck]', 'data-ec-tray') === '0', 'a guided case asks its first question beside the live circuit');
  const flow0 = await D.txt('[data-ec-console] [data-tile="Flow"] .vsc-v');
  await page.locator('[data-ec-gopt]').first().click(); await page.waitForTimeout(220);
  ok(await D.count('[data-ec-gverdict]') === 1 && +(await D.attr('[data-ec-deck]', 'data-ec-tray')) >= 1 && await D.count('[data-ec-gafter]') >= 1, 'the chosen move is made, tabled before and after, and the dial it turned is now in the tray');

  /* ---- a call: one decision, then the fix on the circuit */
  await page.selectOption('[data-ec-scenario]', 'call_harlequin'); await page.waitForTimeout(220);
  ok(await D.attr('[data-ecmolab]', 'data-ec-kind') === 'call' && await D.attr('[data-ec-call]', 'data-ec-call') === 'open' && await D.count('[data-ec-opt]') === 4 && /R radial|Right radial/.test(await D.txt('[data-ec-gasslot]')), 'a call plays in the lab with its patient on the circuit');
  const rr0 = await D.txt('[data-ec-cell="Right radial PaO2"] b');
  await page.locator('[data-ec-opt]').nth(3).click(); await page.waitForTimeout(200);
  ok(await D.attr('[data-ec-call]', 'data-ec-call') === 'answered' && await D.count('[data-ec-verdict]') === 1 && await D.count('.ec-fix li') === 4 && await D.attr('[data-ec-rules]', 'data-ec-rules') === 'vamix', 'answered: the verdict, the sequence and the rule');
  await D.click('[data-ec-showlab]');
  const rr1 = await D.txt('[data-ec-cell="Right radial PaO2"] b');
  ok(await D.count('[data-ec-gafter="fix"]') === 1 && +rr1 > +rr0 + 50 && await D.count('[data-ec-showlab]') === 0, 'the fix is shown on the circuit: the right radial PaO2 goes from ' + rr0 + ' to ' + rr1);
  await D.click('[data-ec-again]');
  ok(await D.attr('[data-ec-call]', 'data-ec-call') === 'open', 'it can be answered again');
  await page.selectOption('[data-ec-scenario]', 'call_bleed'); await page.waitForTimeout(200);
  ok(/decided at the bedside/.test(await D.txt('[data-ec-note]')), 'a call with no model behind it says so');

  /* ---- the open circuit: everything, still chosen one at a time; the drawing and the console keys */
  await page.selectOption('[data-ec-scenario]', ''); await page.waitForTimeout(220);
  ok(await D.attr('[data-ecmolab]', 'data-ec-kind') === 'sandbox' && await D.all('[data-ec-ctlk]', 'data-ec-ctlk') === 'rpm|sweep|fdo2' && await D.count('[data-ec-pg="Set up a problem"]') === 1 && await D.count('[data-ec-mode]') === 2 && await D.count('[data-ec-model]') === 1, 'with no case: the three circuit dials, a group for setting up a problem, VV or VA, and how the model behaves');
  await D.click('[data-ec-remove="rpm"]');
  await page.locator('[data-ec-hot="rpm"]').dispatchEvent('click'); await page.waitForTimeout(160);
  ok(await D.count('[data-ec-ctlk="rpm"]') === 1 && await D.count('[data-ec-hot]') === 2, 'tapping the pump in the drawing brings the speed back; the membrane can be tapped too');
  const r0 = await page.$eval('[data-ec-deck] [data-ec="rpm"]', e => +e.value); await D.click('[data-pc-nudge="50"]');
  ok(await page.$eval('[data-ec-deck] [data-ec="rpm"]', e => +e.value) === r0 + 50, 'the console’s keys turn the speed');
  await D.click('[data-ec-add="drip:ne"]');
  await page.locator('[data-ec-dose="ne"]').evaluate((e) => { e.value = '0.2'; e.dispatchEvent(new Event('input', { bubbles: true })); }); await page.waitForTimeout(150);
  ok(await D.count('[data-ec-dripslot]') === 1 && await D.count('[data-ec-dripsoff]') === 1, 'a drip that is hung shows what the drips are doing');
  await D.click('[data-ec-dripsoff]');
  ok(await D.count('[data-ec-ctlk="drip:ne"]') === 0, 'all drips off clears them');
  await page.selectOption('[data-ec-scenario]', 'va_distension'); await page.waitForTimeout(220);
  ok(await D.attr('[data-ecmolab]', 'data-ec-kind') === 'sandbox' && await D.attr('[data-ec-mode="va"]', 'aria-checked') === 'true' && /closed/.test(await D.txt('[data-ec-cell="Aortic valve"]')), 'a situation loads into the open circuit');
  await D.click('[data-ec-add="unload"]'); await page.selectOption('[data-ec-unload]', 'impella'); await page.waitForTimeout(200);
  ok(+(await D.txt('[data-ec-cell="LVEDP"] b')) < 20, 'and unloading the ventricle brings its filling pressure down');
  ok(await D.over() <= 0, 'nothing runs off the page');

  /* ---- the index of cases opens the lab */
  await D.go('ecmo_cases');
  ok(await D.count('[data-ecmocases] .ec-card') === 34 && /by problem/.test(await D.txt('.step-head')), 'the old page of calls is an index of every case');
  await D.click('[data-ecmocases] [data-ec-pick="call_chatter"]');
  ok(await page.evaluate(() => document.querySelector('.learn-body').getAttribute('data-topic')) === 'ecmo_lab' && await D.attr('[data-ecmolab]', 'data-ec-case') === 'call_chatter', 'a card there opens its case in the lab');
  await D.ctx.close();

  /* ================================================================ phone, dark */
  const P = await open(U('PulmCritDaddy_standalone.html'), 390, 844, 'dark'), pp = P.pg;
  await P.go('ecmo_intro');
  ok(await pp.$eval('[data-tr-pane]', e => getComputedStyle(e).display) === 'none' && await P.count('[data-tr-more]') === 9, 'phone: no side pane; each trial has a Details button');
  await P.click('[data-tr-more="cesar"]');
  ok(await P.attr('[data-tr-more="cesar"]', 'aria-expanded') === 'true' && await P.vis('[data-tr-card="cesar"][data-tr-where="inline"]') && /Murray score above 3\.0/.test(await P.txt('[data-tr-card="cesar"][data-tr-where="inline"]')), 'which opens the card under its row');
  ok(await P.over() <= 0, 'phone: the introduction fits');
  await P.go('ecmo_check'); await P.click('[data-ecx-ex]');
  const ph = await pp.evaluate(() => { const vw = document.documentElement.clientWidth, ins = [...document.querySelectorAll('[data-ecx="check"] input')].filter(e => e.getClientRects().length); const g = document.querySelector('[data-ecx-gg]').getBoundingClientRect(), dr = document.querySelector('[data-ecx-in="pven"]');
    return { fs: Math.min.apply(null, ins.map(e => parseFloat(getComputedStyle(e).fontSize))), right: Math.max.apply(null, ins.map(e => e.getBoundingClientRect().right)) <= vw, gg: g.right <= vw && g.width > 250, clip: dr.scrollWidth > dr.clientWidth + 1 }; });
  ok(ph.fs >= 16 && ph.right && ph.gg && !ph.clip, 'phone: every field at 16 px, inside the screen, the gas grid whole, no value cut off: ' + JSON.stringify(ph));
  ok(await P.count('[data-ecx-wean]') === 1 && await P.count('[data-ecx-say]') === 1 && await P.over() <= 0, 'phone: the weaning read and the order of presentation fit');
  await P.go('ecmo_cannulation');
  const pg2 = await pp.evaluate(() => { const it = [...document.querySelectorAll('.ec-cfg-grid.v2 .ec-cfg-item')]; return new Set(it.map(e => Math.round(e.getBoundingClientRect().top))).size; });
  ok(pg2 === 4 && await P.over() <= 0, 'phone: the configurations in four even rows of two');
  await P.go('ecmo_lab');
  ok(await P.count('[data-ec-shelf] .ec-card') === 34 && await P.over() <= 0, 'phone: the shelf fits');
  await P.click('[data-ec-pick="r_chatter"]');
  await P.setEc('cvp', 10);
  ok(await P.attr('[data-ec-deck]', 'data-ec-tray') === '1' && +(await P.attr('[data-ec-pending]', 'data-ec-pending')) === 1 && await P.over() <= 0, 'phone: a round, an intervention chosen and set, nothing off the screen');
  const chips = await pp.$$eval('.ec-chip', a => Math.min.apply(null, a.map(e => e.getBoundingClientRect().height)));
  ok(chips >= 32, 'phone: the choices are big enough to tap (' + Math.round(chips) + ' px)');
  await P.ctx.close();

  /* ================================================================ the shared edition is untouched by the lab */
  const S = await open(U('PulmCritDaddy_shared.html'), 1100, 800);
  ok(await S.pg.evaluate(() => !document.querySelector('[data-ecmolab]')) && await S.over() <= 0, 'the shared edition still opens');
  await S.ctx.close();

  ok(errs.length === 0, 'no console errors: ' + errs.slice(0, 3).join(' | '));
  await browser.close();
  console.log('e2e31: ' + passes + ' passed, ' + fails + ' failed'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
