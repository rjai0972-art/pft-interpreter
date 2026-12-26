// v8.18 in the browser: the welcome and the two sides (home, each side's own page, the header and the tab bar), where a page
// sits on its side (crumbs, the area picker, the flow bar walked end to end), the interpreter as a tool on the pulmonary side,
// and the way back: the list of visited places, the Back button, the browser's own back and forward, scroll restored, and the
// swipe to the right on a touch screen with everything that must not trigger it. Only failures print.
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const path = require('path');
const FILE = 'file://' + path.resolve(__dirname, '..', 'dist', 'PulmCritDaddy_standalone.html');
let fails = 0, passes = 0;
const ok = (c, m) => { if (c) passes++; else { fails++; console.log('FAIL:', m); } };
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const errs = [];
  const mk = (pg) => ({ txt: (sel) => pg.$eval(sel, e => e.textContent), count: (sel) => pg.locator(sel).count(), attr: (sel, a) => pg.getAttribute(sel, a),
    all: (sel, a) => pg.$$eval(sel, (els, a) => els.map(e => (a ? e.getAttribute(a) : e.textContent)).join(), a),
    over: () => pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
    mode: () => pg.evaluate(() => document.documentElement.getAttribute('data-mode')), side: () => pg.evaluate(() => document.documentElement.getAttribute('data-side')),
    cur: () => pg.$$eval('header.top .vw[aria-current="page"]', a => a.map(e => e.getAttribute('data-view')).join()),
    topic: () => pg.evaluate(() => { const b = document.querySelector('.learn-body'); return b ? b.getAttribute('data-topic') : (document.querySelector('[data-learn-index]') ? 'index:' + document.querySelector('[data-learn-index]').getAttribute('data-learn-index') : ''); }),
    nav: () => pg.evaluate(() => ({ list: window.__pft.nav.list.join(' > '), at: window.__pft.nav.at, y: Math.round(window.scrollY), hist: window.__pft.nav.history })),
    set: async (m, o) => { await pg.evaluate((a) => window.__pft.setMode(a[0], a[1] || {}), [m, o]); await pg.waitForTimeout(120); },
    click: async (sel) => { await pg.click(sel); await pg.waitForTimeout(110); } });
  const ctx = await browser.newContext({ viewport: { width: 1380, height: 1000 }, colorScheme: 'light' });
  const page = await ctx.newPage(); page.on('pageerror', e => errs.push(e.message)); const D = mk(page);
  await page.goto(FILE); await page.waitForSelector('[data-home]');
  const K = await page.evaluate(() => ({ calc: window.PFT_CALC.ORDER.length, hubs: window.PFT_PROC.HUBS.map(h => h.key + ':' + h.ids.length).join() }));

  // ================================================================ the welcome
  ok(await D.txt('[data-home-hello]') === 'Welcome' && /^PulmCrit Daddy$/.test(await D.txt('.home-word')) && await D.txt('.home-tag') === 'An approach to pulmonary and critical care medicine.', 'home opens with a welcome, the name, and what the guide is');
  { const lead = await D.txt('[data-home-lead]'); ok(/^Come in\./.test(lead) && /whoever is visiting/.test(lead) && /residents and students/.test(lead) && /four parts/.test(lead) && /each opening with its anatomy and physiology/.test(lead), 'the introduction welcomes whoever is visiting and says how the guide is laid out'); }
  ok(await D.mode() === 'home' && await D.side() === '' && await D.cur() === 'home' && await D.all('header.top .vw', 'data-view') === 'home,pulm,cc,calcs,labs,lib' && await D.all('header.top .vw') === 'Home,Pulmonary,Critical care,Calculators,Lab,Library', 'the header offers Home, the two sides, the calculators, the lab and the library (v8.33)');
  ok(await page.$eval('#new-case', e => getComputedStyle(e).display) === 'none' && await D.count('.vw[data-view="case"]') === 0 && await D.count('.vw[data-view="learn"]') === 0 && /approach to pulmonary/.test(await D.txt('.brand p')), 'the interpreter’s buttons are not in the header any more');
  ok(await D.count('[data-home-how] li') === 4 && /Swipe right on a touch screen, or press Back/.test(await D.txt('[data-home-how]')) && /Headings fold/.test(await D.txt('[data-home-how]')), 'four lines on getting around, one of them the way back');
  // the doors
  ok(await D.all('[data-home-sides] [data-door]', 'data-door') === 'pulm,cc,calcs,labs' && await D.all('[data-door] .door-head h3') === 'Pulmonary,Critical care,Calculators,Lab', 'four doors (v8.33): Pulmonary, Critical care, then the calculators and the lab');
  ok(await D.all('[data-door="pulm"] [data-door-step]', 'data-door-step') === 'intro,anatomy,physiology,function,nodule,bronchoscopy,pleura' && await D.all('[data-door="pulm"] .ds-n') === '1,2,3,4,5,6,7', 'Pulmonary is seven numbered chapters: introduction, anatomy, physiology, lung function, the nodule, bronchoscopy, pleura');
  ok(await D.all('[data-door="cc"] [data-door-step]', 'data-door-step') === 'intro,anatomy,physiology,airway,breathing,circulation,drugs,support,access' && await D.all('[data-door="cc"] .ds-n') === '1,2,3,4,5,6,7,8,9', 'Critical care is nine: introduction, anatomy, physiology, then airway, breathing, circulation, drugs, support, lines and procedures');
  ok(await D.all('[data-door="pulm"] [data-door-link]', 'data-door-link') === 'p:intro_pulm,a:airway:Anatomy,a:airway:Physiology,pft,interpret,cancer,a:airway:Bronchoscopy,proc_g_bronch,proc_g_pleura', 'every pulmonary area, tool and group of procedures is on a chapter');
  ok(await D.all('[data-door="cc"] [data-door-link]', 'data-door-link') === 'p:intro_cc,p:echo_anatomy,p:conduction,p:leads,p:hemo_float,p:ln_us,a:hemo:Start,hl,proc_g_airway,proc_g_sed,vent,hemo,monitor,echo,ecg,drips,ecmo,proc_g_lines,proc_g_abdo,proc_g_heart,proc_g_bedside', 'and every critical care one');
  ok(await D.txt('[data-door="cc"] [data-door-link="vent"] .dl-n') === '5' && await D.txt('[data-door="pulm"] [data-door-link="pft"] .dl-n') === '21' && await D.txt('[data-door="pulm"] [data-door-link="a:airway:Physiology"] .dl-n') === '8' && await D.txt('[data-door="cc"] [data-door-link="a:hemo:Start"] .dl-n') === '4' && await D.count('[data-door-link="interpret"] .dl-n') === 0, 'each link says how much is behind it');
  ok(await page.$eval('[data-home-sides]', e => getComputedStyle(e).gridTemplateColumns.split(' ').length) === 2 && await page.$$eval('[data-door]', a => Math.abs(a[0].getBoundingClientRect().height - a[1].getBoundingClientRect().height) < 2) && await D.over() <= 0, 'the doors sit side by side at the same height');
  ok(await D.count('[data-home-grid]') === 0 && await D.count('[data-home] [data-home-tile]') === 0 && await D.all('[data-home-progress] [data-home-prog]', 'data-home-prog') === 'bank,log,nbe', 'the home page carries no tiles: the record is three chips (v8.33)');
  ok(await D.count('[data-door="labs"] [data-home-domain]') === 11 && await D.count('[data-home-lab]') === 0 && await D.count('[data-door="calcs"] [data-home-calc]') === 6, 'the lab’s door lists its eleven domains and the calculators’ door six calculators; the long row of lab chips is gone (v8.33)');
  // where the door links lead
  const door = async (sid, id) => { await D.set('home'); await D.click('[data-door="' + sid + '"] [data-door-link="' + id + '"]'); return (await D.mode()) + ':' + (await D.topic()) + ':' + (await D.side()); };
  ok(await door('cc', 'vent') === 'learn:index:vent:cc' && await door('pulm', 'pft') === 'learn:index:pft:pulm' && await door('pulm', 'cancer') === 'learn:index:cancer:pulm', 'an area opens as its list, on its side');
  ok(await door('pulm', 'a:airway:Physiology') === 'learn:mechanics:pulm' && await door('pulm', 'a:airway:Anatomy') === 'learn:lunganat:pulm' && await door('pulm', 'a:airway:Bronchoscopy') === 'learn:bronch_basics:pulm', 'a part of an area opens at its first page');
  ok(await door('pulm', 'proc_g_pleura') === 'learn:proc_g_pleura:pulm' && await door('cc', 'proc_g_sed') === 'learn:proc_g_sed:cc' && await door('cc', 'proc_g_lines') === 'learn:proc_g_lines:cc', 'a group of procedures opens at its own page, on the side that does them');
  ok(await door('pulm', 'interpret') === 'case::pulm' && await (async () => { await D.set('home'); await D.click('[data-home-calc="calc_acid"]'); return (await D.mode()) + ':' + (await D.topic()) + ':' + (await D.side()); })() === 'learn:calc_acid:' && await (async () => { await D.set('home'); await D.click('[data-door-go="calcs"]'); return (await D.mode()) + '::' + (await D.side()); })() === 'calcs::', 'the interpreter is pulmonary; the calculators belong to neither side and have a door of their own (v8.33)');
  await D.set('home'); await D.click('[data-door-go="cc"]'); ok(await D.mode() === 'side' && await D.side() === 'cc' && await D.count('.side[data-side="cc"]') === 1, 'Open the critical care side goes to its page');
  await D.set('home'); await D.click('[data-door-open="pulm"]'); ok(await D.mode() === 'side' && await D.side() === 'pulm', 'and the heading of a door does the same');

  // ================================================================ a side's own page
  ok(await D.cur() === 'pulm' && await D.txt('.side-word') === 'Pulmonary' && /Anatomy first, then physiology/.test(await D.txt('.side-top .home-lead')) && await D.all('.side-top [data-crumb]', 'data-crumb') === 'home' && await page.$eval('.brand', e => getComputedStyle(e).visibility) === 'visible', 'the pulmonary side: its name, its approach in a paragraph, a way home');
  ok(await D.all('[data-side-step]', 'data-side-step') === 'intro,anatomy,physiology,function,nodule,bronchoscopy,pleura' && await D.all('.ss-n') === '1,2,3,4,5,6,7' && await D.all('[data-side-jump]', 'data-side-jump') === 'intro,anatomy,physiology,function,nodule,bronchoscopy,pleura', 'seven chapters, each numbered, with a jump to each');
  ok(await D.all('[data-side="pulm"] [data-home-tile]', 'data-home-tile') === 'p:intro_pulm,a:airway:Anatomy,a:airway:Physiology,pft,interpret,cancer,a:airway:Bronchoscopy,proc_g_bronch,proc_g_pleura' && await D.all('[data-side-step="bronchoscopy"] .ht h3') === 'Bronchoscopy: the practice,Bronchoscopy: step by step', 'every step carries its tiles; the two bronchoscopy tiles say which is which');
  ok(/^8 topics$/.test(await D.txt('[data-home-tile="a:airway:Physiology"] .ht-n')) && await D.all('[data-home-tile="a:airway:Physiology"] [data-home-link]', 'data-home-link') === 'heartlung,transport,ventilation,mechanics' && /^5 pages$/.test(await D.txt('[data-home-tile="proc_g_pleura"] .ht-n')) && (await D.all('[data-side-calcs] [data-side-calc]', 'data-side-calc')).indexOf('calc_acid,calc_aagrad,calc_wellspe') === 0, 'tiles count what is inside and offer four doors; the side ends with its own calculators, the lung ones first');
  ok(await page.$eval('[data-home-tile="interpret"]', e => getComputedStyle(e).backgroundColor) !== 'rgb(191, 87, 0)' && await page.$eval('[data-home-tile="interpret"]', e => { const w = e.getBoundingClientRect().width; return w > 500 && w < 700; }) && await page.$eval('[data-home-tile="pft"]', e => { const w = e.getBoundingClientRect().width; return w > 500 && w < 700; }), 'the interpreter is a tile like its neighbour, half the width, no longer a banner (v8.33)');
  await D.click('[data-side-jump="nodule"]'); await page.waitForTimeout(700); ok(await page.$eval('#side-step-nodule', e => { const r = e.getBoundingClientRect(); return r.top >= -4 && r.top < 500; }), 'a jump scrolls to its step');
  ok(await D.all('[data-side-step="pleura"] [data-side-more]', 'data-side-more') === 'proc_start,proc' && await D.count('[data-side="pulm"] [data-side-lab]') === 10 && await D.count('[data-side-lab="calc_acid"]') === 1, 'the procedure step links to the basics and to all procedures; the side lists its own labs and the shared ones');
  await D.click('[data-home-tile="pft"] h3'); ok(await D.topic() === 'index:pft' && await D.txt('[data-ix-kicker]') === 'Pulmonary · Lung function' && await D.attr('[data-ix-up]', 'data-ix-up') === 'pulm', 'a tile opens its area’s list, which says where it sits');
  await D.click('[data-ix-up]'); ok(await D.mode() === 'side' && await D.side() === 'pulm', 'and the chevron on the list returns to the side');
  await D.click('[data-side-other="cc"]'); ok(await D.side() === 'cc' && await D.cur() === 'cc' && await D.txt('.side-word') === 'Critical care' && /the order of a resuscitation/.test(await D.txt('.side-top .home-lead')), 'the foot of one side leads to the other');
  ok(await D.all('[data-side="cc"] [data-home-tile]', 'data-home-tile') === 'p:intro_cc,p:echo_anatomy,p:conduction,p:leads,p:hemo_float,p:ln_us,a:hemo:Start,hl,proc_g_airway,proc_g_sed,vent,hemo,monitor,echo,ecg,drips,ecmo,proc_g_lines,proc_g_abdo,proc_g_heart,proc_g_bedside' && await D.all('[data-side-step="circulation"] [data-home-tile]', 'data-home-tile') === 'hemo,monitor,echo,ecg' && (await D.all('[data-side-calcs] [data-side-calc]', 'data-side-calc')).indexOf('calc_acid,calc_sofa,calc_qsofa') === 0, 'critical care: twenty-one tiles on nine chapters, four of them under Circulation');
  ok(await D.count('[data-side="cc"] [data-side-lab]') === 36 && await D.count('[data-side-lab="sed_record"]') === 1 && await D.count('[data-side-lab="tree"]') === 0 && await D.over() <= 0, 'its labs are the critical care ones');
  await D.click('[data-home-tile="proc_g_sed"] [data-home-link="sed_record"]'); ok(await D.topic() === 'sed_record' && await D.side() === 'cc', 'a link on a tile goes straight to its page');
  await D.click('header.top .vw[data-view="pulm"]'); ok(await D.mode() === 'side' && await D.side() === 'pulm', 'the header reaches a side from anywhere');
  await D.click('[data-side-home]'); ok(await D.mode() === 'home', 'and Home is one step away');

  // ================================================================ where a page sits
  await D.set('learn', { topic: 'vent_settings' });
  ok(await D.cur() === 'cc' && await D.attr('.learn-body .crumbs [data-crumb-side]', 'data-crumb-side') === 'cc' && await D.txt('.learn-body .crumbs [data-crumb-side]') === 'Critical care' && await D.all('.learn-body .crumbs [data-crumb]', 'data-crumb') === 'area', 'a ventilation page says Critical care › Mechanical ventilation');
  ok(await D.attr('.learn-body [data-flow]', 'data-flow') === 'cc' && /Critical care · step 5 of 9/.test(await D.txt('[data-flow-at]')) && /Breathing/.test(await D.txt('[data-flow-at]')) && /Procedural sedation/.test(await D.txt('[data-flow-go="prev"]')) && /^Next: Circulation\s*Haemodynamics/.test((await D.txt('[data-flow-go="next"]')).replace(/›/, '').trim()), 'and its foot shows the step it is on with the stops either side');
  await D.click('.learn-body .crumbs [data-crumb-side]'); ok(await D.mode() === 'side' && await D.side() === 'cc', 'the side’s crumb opens the side');
  await D.set('learn', { topic: 'bal' }); ok(await D.side() === 'pulm' && /Pulmonary · step 6 of 7/.test(await D.txt('[data-flow-at]')) && /Bronchoscopy: step by step/.test(await D.txt('[data-flow-go="next"]')) && /Nodules & screening/.test(await D.txt('[data-flow-go="prev"]')), 'a lavage page is on the bronchoscopy step, between the nodule and the procedure pages');
  await D.set('learn', { topic: 'tree' }); ok(/step 2 of 7/.test(await D.txt('[data-flow-at]')) && /Anatomy/.test(await D.txt('[data-flow-at]')), 'the bronchial tree is on the anatomy step of the same area');
  await D.set('learn', { topic: 'proc_thora' }); ok(await D.side() === 'pulm' && await D.all('.learn-body .crumbs .lnk') === 'Pulmonary,Procedures,Pleura' && /step 7 of 7/.test(await D.txt('[data-flow-at]')), 'thoracentesis: Pulmonary › Procedures › Pleura');
  await D.set('learn', { topic: 'proc_cvc' }); ok(await D.side() === 'cc' && await D.all('.learn-body .crumbs .lnk') === 'Critical care,Procedures,Lines and access' && /step 9 of 9/.test(await D.txt('[data-flow-at]')), 'a central line: Critical care › Procedures › Lines and access');
  // pages that serve both sides follow the reader
  await D.set('learn', { topic: 'calc_sofa' }); ok(await D.side() === '' && await D.cur() === 'calcs' && await D.count('.learn-body .crumbs [data-crumb-side]') === 0 && await D.count('[data-flow-at]') === 0, 'a calculator has no side: after a critical care page it is still marked as the calculators (v8.33)');
  await D.set('learn', { topic: 'bal' }); await D.set('learn', { topic: 'calc_sofa' }); ok(await D.side() === '' && await D.cur() === 'calcs' && await D.count('[data-flow-at]') === 0, 'and the same after a pulmonary page');
  await D.set('home'); await D.set('learn', { topic: 'calc_sofa' }); ok(await D.side() === '' && await D.cur() === 'calcs' && await D.count('[data-flow]') === 0, 'straight from home it is on neither');
  await D.set('learn', { topic: 'calc_start', index: true }); ok(await D.txt('[data-ix-kicker]') === 'Both sides' && await D.attr('[data-ix-up]', 'data-ix-up') === 'home', 'its list says Both sides and goes back home');
  // the area picker
  ok(await D.all('#learn-cat optgroup', 'label') === 'Pulmonary,Critical care,Both sides' && await D.all('#learn-cat option', 'value') === 'airway,pft,cancer,hemo,hl,vent,monitor,echo,ecg,drips,ecmo,proc,calc,intro', 'the area picker is grouped by side, each side in the order of its steps');
  // walking a whole side by the foot of the page
  const walk = async (start, sid) => { await D.set('home'); await D.set('learn', start); const seen = []; for (let i = 0; i < 30; i++) { seen.push((await D.mode()) === 'case' ? 'interpret' : await D.topic()); if (!(await D.count('[data-flow-go="next"]'))) break; await D.click('[data-flow-go="next"]'); } return { seen: seen.join(), end: await D.count('[data-flow-go="other"]'), side: await D.side() === sid }; };
  { const w = await walk({ topic: 'mechanics' }, 'pulm'); ok(w.seen === 'mechanics,index:pft,index:cancer,bronch_basics,proc_g_bronch,proc_g_pleura' && w.end === 1, 'from physiology, Next walks on through lung function to the pleura; the interpreter is a tool beside the path, not a stop on it (v8.33): ' + w.seen); }
  await D.set('case'); ok(await D.count('[data-toolbar="case"]') === 1 && await D.count('[data-flow]') === 0, 'the interpreter has its own bar instead of a foot');
  { const w = await walk({ topic: 'basics', index: true }, 'pulm'); ok(w.seen === 'index:pft,index:cancer,bronch_basics,proc_g_bronch,proc_g_pleura' && w.end === 1 && w.side, 'from the PFT area, Next walks the rest of the pulmonary side in order: ' + w.seen); }
  await D.click('[data-flow-go="other"]'); ok(await D.mode() === 'side' && await D.side() === 'cc', 'and from the last stop, on to the other side');
  { const w = await walk({ topic: 'proc_g_airway' }, 'cc'); ok(w.seen === 'proc_g_airway,proc_g_sed,index:vent,index:hemo,index:monitor,index:echo,index:ecg,index:drips,index:ecmo,proc_g_lines,proc_g_abdo,proc_g_heart,proc_g_bedside' && w.end === 1 && w.side, 'the critical care side walks airway to the bedside procedures in thirteen stops: ' + w.seen); }
  { const w = await walk({ topic: 'intro_cc' }, 'cc'); ok(w.seen.indexOf('intro_cc,echo_anatomy,conduction,leads,hemo_float,ln_us,hemo_intro,index:hl,proc_g_airway') === 0 && w.end === 1, 'from its introduction the side walks the anatomy page by page, then the physiology, then on to the airway (v8.33): ' + w.seen.slice(0, 90)); }
  await D.set('learn', { topic: 'intro_cc' }); ok(await D.attr('[data-flow] .flow-go.prev', 'data-flow-go') === 'side' && /Start of/.test(await D.txt('[data-flow] .flow-go.prev')), 'the first stop of a side points back to the side itself');

  // ================================================================ the interpreter, as a tool on the pulmonary side
  await D.set('case');
  ok(await D.cur() === 'pulm' && await D.all('[data-toolbar] .crumbs > *') === 'Pulmonary,›,Function,›,PFT interpreter' && await D.all('[data-toolbar] .vw', 'data-view') === 'case,bank' && await D.attr('[data-toolbar] .vw[aria-current="page"]', 'data-view') === 'case' && await page.$eval('#new-case', e => getComputedStyle(e).display) !== 'none', 'the interpreter: Pulmonary › Function, a switch to its case bank, and New case in the header');
  await D.click('[data-toolbar] .vw[data-view="bank"]'); ok(await D.mode() === 'bank' && await D.cur() === 'pulm' && await D.attr('[data-toolbar] .vw[aria-current="page"]', 'data-view') === 'bank' && await D.count('#bank-n') === 1 && /Case bank/.test(await D.txt('.main h2')), 'the bank is the same tool');
  await D.click('[data-toolbar] .vw[data-view="case"]'); ok(await D.mode() === 'case', 'and back');
  await D.click('[data-toolbar] [data-crumb-side="pulm"]'); ok(await D.mode() === 'side' && await D.side() === 'pulm', 'its crumb leads to the pulmonary side');
  await D.click('[data-home-tile="interpret"] [data-home-link="bank"]'); ok(await D.mode() === 'bank', 'the tile’s links reach the bank');

  // ================================================================ the way back
  await page.reload(); await page.waitForSelector('[data-home]');
  let n = await D.nav();
  ok(n.list === 'home' && n.at === 0 && n.hist && await page.$eval('#back', e => e.disabled && e.getAttribute('aria-label') === 'Back') && await page.evaluate(() => document.documentElement.getAttribute('data-can-back')) === 'false', 'a fresh visit starts a list of one place, with nothing to go back to');
  await D.click('header.top .vw[data-view="cc"]'); await D.click('[data-home-tile="vent"] h3'); await D.click('.ln-btn[data-topic="vent_basics"]');
  n = await D.nav(); ok(n.list === 'home > side:cc > learn:vent_basics:index > learn:vent_basics' && n.at === 3 && await page.$eval('#back', e => !e.disabled && e.getAttribute('aria-label')) === 'Back to Mechanical ventilation', 'each place visited is added, and Back names where it leads');
  await D.set('learn', { topic: 'vent_basics' }); await page.click('#theme'); await page.click('#theme'); ok((await D.nav()).list === n.list, 'showing the same page again, or redrawing it, adds nothing');
  await page.evaluate(() => window.scrollTo(0, 700)); await page.waitForTimeout(80);
  await D.set('learn', { topic: 'hemo_calc' }); ok((await D.nav()).y === 0 && (await D.nav()).at === 4, 'a new page opens at its top');
  await D.click('#back'); await page.waitForTimeout(250); n = await D.nav();
  ok(await D.topic() === 'vent_basics' && n.at === 3 && n.y === 700 && n.list.split(' > ').length === 5, 'Back returns to the page before, scrolled to where it was left');
  await page.goBack(); await page.waitForTimeout(300);   // the browser's own Back, from the middle of the page
  ok(await D.topic() === 'index:vent' && (await D.nav()).at === 2 && await page.$eval('#back', e => e.getAttribute('aria-label')) === 'Back to Critical care', 'the browser’s own Back walks the same list: the area’s list');
  await page.goBack(); await page.waitForTimeout(250); ok(await D.mode() === 'side' && await D.side() === 'cc' && (await D.nav()).at === 1, 'and again: the side');
  await page.goForward(); await page.waitForTimeout(250); await page.goForward(); await page.waitForTimeout(250); n = await D.nav(); ok(await D.topic() === 'vent_basics' && n.at === 3 && n.y === 700, 'and its Forward returns, scroll and all');
  await page.evaluate(() => window.__pft.nav.forward()); await page.waitForTimeout(250); ok(await D.topic() === 'hemo_calc' && (await D.nav()).at === 4, 'forward again reaches the last page');
  await D.click('#back'); await page.waitForTimeout(250); await D.set('learn', { topic: 'echo_views' }); n = await D.nav();
  ok(n.list === 'home > side:cc > learn:vent_basics:index > learn:vent_basics > learn:echo_views' && n.at === 4 && !(await page.evaluate(() => window.__pft.nav.forward())), 'going somewhere new after going back drops the pages that were ahead');
  await D.set('case'); await page.evaluate(() => window.__pft.goto('spiro')); await page.waitForTimeout(100); await D.set('bank'); n = await D.nav();
  ok(n.list.split(' > ').slice(-2).join() === 'case,bank', 'the interpreter is one place however it is scrolled; the bank is another');
  for (let i = 0; i < 6; i++) { await page.evaluate(() => window.__pft.nav.back()); await page.waitForTimeout(160); }
  ok(await D.mode() === 'home' && (await D.nav()).at === 0 && await page.$eval('#back', e => e.disabled) && !(await page.evaluate(() => window.__pft.nav.back())), 'Back runs out at home and says so');
  // a section reached by its own id is the page it lives on
  await D.set('learn', { topic: 'sed_rescue' }); await page.waitForTimeout(200); await D.set('learn', { topic: 'sed_ugib' }); await page.waitForTimeout(200); ok((await D.nav()).list === 'home > learn:sed_guide', 'two sections of one page are one place');

  // ================================================================ dark theme
  const dctx = await browser.newContext({ viewport: { width: 1380, height: 1000 }, colorScheme: 'dark' }), dk = await dctx.newPage(); dk.on('pageerror', e => errs.push('dark: ' + e.message)); const Kd = mk(dk);
  await dk.goto(FILE); await dk.waitForSelector('[data-home]');
  { const c = await dk.evaluate(() => { const g = (q, p) => getComputedStyle(document.querySelector(q))[p]; return { door: g('[data-door="pulm"]', 'backgroundColor'), page: g('body', 'backgroundColor'), n1: g('[data-door="pulm"] .ds-n', 'backgroundColor'), n2: g('[data-door="cc"] .ds-n', 'backgroundColor'), n2c: g('[data-door="cc"] .ds-n', 'color'), lead: g('[data-home-lead]', 'color') }; });
    ok(c.door !== c.page && c.n1 === 'rgb(191, 87, 0)' && c.n2 === 'rgb(244, 242, 236)' && c.n2c === 'rgb(30, 38, 44)' && c.lead !== c.page && await Kd.over() <= 0, 'dark: the doors lift off the page; pulmonary numbers are orange, critical care numbers ink'); }
  await Kd.set('side', { side: 'cc' }); ok(await Kd.over() <= 0 && await dk.$eval('.ss-n', e => getComputedStyle(e).backgroundColor) === 'rgb(244, 242, 236)', 'dark: a side page');
  await dctx.close();

  // ================================================================ the desktop app has no browser around it: keys, the mouse, the trackpad
  const ectx = await browser.newContext({ viewport: { width: 1280, height: 900 }, userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) PulmCritDaddy/8.18.0 Chrome/140.0.0.0 Electron/44.0.0 Safari/537.36' }), el = await ectx.newPage(); el.on('pageerror', e => errs.push('desktop: ' + e.message)); const E = mk(el);
  await el.goto(FILE); await el.waitForSelector('[data-home]'); await E.set('side', { side: 'cc' }); await E.set('learn', { topic: 'vent_basics' });
  await el.keyboard.press('Alt+ArrowLeft'); await el.waitForTimeout(300); ok(await E.mode() === 'side' && (await E.nav()).at === 1, 'desktop app: Alt+Left goes back');
  await el.keyboard.press('Alt+ArrowRight'); await el.waitForTimeout(300); ok(await E.topic() === 'vent_basics' && (await E.nav()).at === 2, 'desktop app: Alt+Right goes forward');
  await el.keyboard.press('Meta+['); await el.waitForTimeout(300); ok(await E.mode() === 'side', 'desktop app: so does Cmd+[');
  await el.evaluate(() => window.dispatchEvent(new MouseEvent('mouseup', { button: 4, bubbles: true }))); await el.waitForTimeout(300); ok(await E.topic() === 'vent_basics', 'desktop app: the mouse’s forward button');
  await el.evaluate(() => window.dispatchEvent(new MouseEvent('mouseup', { button: 3, bubbles: true }))); await el.waitForTimeout(300); ok(await E.mode() === 'side', 'desktop app: and its back button');
  await E.set('learn', { topic: 'vent_basics' }); { const b = await el.$eval('.learn-body h2', e => { const r = e.getBoundingClientRect(); return { x: r.left + 40, y: r.top + r.height / 2 }; }); await el.mouse.move(b.x, b.y); }
  for (let i = 0; i < 6; i++) { await el.mouse.wheel(0, -40); await el.waitForTimeout(20); } await el.waitForTimeout(300); ok(await E.topic() === 'vent_basics', 'desktop app: scrolling up and down is not a swipe');
  for (let i = 0; i < 3; i++) { await el.mouse.wheel(-40, 0); await el.waitForTimeout(20); } await el.waitForTimeout(400); ok(await E.topic() === 'vent_basics', 'desktop app: nor is a small sideways nudge of the trackpad');
  for (let i = 0; i < 6; i++) { await el.mouse.wheel(-40, 0); await el.waitForTimeout(20); } await el.waitForTimeout(400); ok(await E.mode() === 'side' && (await E.nav()).at === 1, 'desktop app: two fingers swept to the right go back');
  await el.waitForTimeout(700); { const b = await el.$eval('.side-word', e => { const r = e.getBoundingClientRect(); return { x: r.left + 40, y: r.top + r.height / 2 }; }); await el.mouse.move(b.x, b.y); }
  for (let i = 0; i < 6; i++) { await el.mouse.wheel(40, 0); await el.waitForTimeout(20); } await el.waitForTimeout(400); ok(await E.topic() === 'vent_basics', 'desktop app: and to the left, forward');
  await ectx.close();
  await D.set('learn', { topic: 'vent_basics' }); { const before = (await D.nav()).at; await page.keyboard.press('Alt+ArrowLeft'); await page.waitForTimeout(250); const b = await page.$eval('.learn-body h2', e => { const r = e.getBoundingClientRect(); return { x: r.left + 40, y: r.top + r.height / 2 }; }); await page.mouse.move(b.x, b.y); for (let i = 0; i < 8; i++) { await page.mouse.wheel(-40, 0); await page.waitForTimeout(20); } await page.waitForTimeout(400);
    ok((await D.nav()).at === before && await D.topic() === 'vent_basics', 'in a browser those keys and that swipe are the browser’s own: the page does not answer them a second time'); }

  // ================================================================ a phone: the tab bar and the swipe
  const pctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: 'light', deviceScaleFactor: 2, hasTouch: true, isMobile: true }), ph = await pctx.newPage(); ph.on('pageerror', e => errs.push('phone: ' + e.message)); const M = mk(ph);
  await ph.goto(FILE); await ph.waitForSelector('[data-home]');
  ok(await M.all('.tabbar .tb', 'data-tab') === 'home,pulm,cc,calcs,labs,back' && await M.all('.tabbar .tb span') === 'Home,Pulm,Crit care,Calcs,Lab,Back' && await ph.$eval('.tb[data-tab="back"]', e => e.disabled) && await ph.$eval('#back', e => getComputedStyle(e).display) === 'none' && await ph.$eval('.tabbar', e => getComputedStyle(e).display) !== 'none', 'phone: the tab bar is Home, the two sides, the calculators, the lab and Back (v8.33)');
  ok(await ph.$eval('[data-home-sides]', e => getComputedStyle(e).gridTemplateColumns.split(' ').length) === 1 && await M.over() <= 0 && await ph.$$eval('[data-door-link]', a => a.every(e => e.getBoundingClientRect().height >= 32)), 'phone: the doors stack, nothing is wider than the screen, every link is a finger high');
  await ph.tap('[data-door-open="cc"]'); await ph.waitForSelector('.side[data-side="cc"]'); ok(await M.side() === 'cc' && await M.attr('.tb[aria-current="page"]', 'data-tab') === 'cc' && await M.over() <= 0 && await ph.$eval('.home .side-grid', e => getComputedStyle(e).gridTemplateColumns.split(' ').length) === 2, 'phone: a door opens its side, tiles two to a row; the side’s own tab is lit (v8.33)');
  await ph.tap('[data-home-tile="hemo"] h3'); await ph.waitForSelector('[data-learn-index="hemo"]'); await ph.tap('.ln-btn[data-topic="hemo_calc"]'); await ph.waitForSelector('.learn-body[data-topic="hemo_calc"]');
  ok(await M.attr('.tb[aria-current="page"]', 'data-tab') === 'labs' && !(await ph.$eval('.tb[data-tab="back"]', e => e.disabled)) && await M.over() <= 0 && await ph.$eval('.learn-body .flow', e => getComputedStyle(e).gridTemplateColumns.split(' ').length) === 2, 'phone: on a calculator of the unit the Labs tab is lit, Back wakes up, the foot fits');
  await ph.tap('.tb[data-tab="back"]'); await ph.waitForTimeout(300); ok(await M.topic() === 'index:hemo', 'phone: the Back tab goes back');
  await ph.tap('.ln-btn[data-topic="hemo_calc"]'); await ph.waitForSelector('.learn-body[data-topic="hemo_calc"]');
  const cdp = await pctx.newCDPSession(ph);
  const swipe = async (x0, y0, x1, y1, o) => { o = o || {}; const steps = o.steps || 8; await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0 }] });
    for (let i = 1; i <= steps; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + (x1 - x0) * i / steps, y: y0 + (y1 - y0) * i / steps }] }); await ph.waitForTimeout(o.slow ? 140 : 14); }
    const cls = await ph.evaluate(() => document.getElementById('swipe-back').className); if (o.cancel) await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] }); else await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await ph.waitForTimeout(380); return cls; };
  const at = async (sel) => ph.evaluate((s) => { const e = document.querySelector(s); e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: Math.round(r.left + 24), y: Math.round(r.top + r.height / 2) }; }, sel);
  let p = await at('.learn-body h2');
  ok(/\bon\b/.test(await swipe(40, p.y, 110, p.y + 4)) && await M.topic() === 'hemo_calc', 'a short swipe shows the chevron but does not go back');
  ok(!/\bgo\b/.test(await ph.evaluate(() => document.getElementById('swipe-back').className)) && await ph.$eval('#swipe-back', e => getComputedStyle(e).opacity) === '0', 'and the chevron goes away');
  ok(!/\bon\b/.test(await swipe(60, p.y, 70, p.y + 260)) && await M.topic() === 'hemo_calc', 'scrolling down is not a swipe');
  ok(!/\bon\b/.test(await swipe(260, p.y, 40, p.y + 4)) && await M.topic() === 'hemo_calc', 'nor is a swipe to the left');
  ok(!/\bon\b/.test(await swipe(60, p.y, 200, p.y + 150)) && await M.topic() === 'hemo_calc', 'nor a diagonal drag');
  ok(!/\bon\b/.test(await swipe(6, p.y, 240, p.y + 4)) && await M.topic() === 'hemo_calc', 'the very edge of the screen is left to the browser');
  await swipe(40, p.y, 260, p.y + 4, { cancel: true }); ok(await M.topic() === 'hemo_calc', 'a gesture the system takes over is dropped');
  await swipe(40, p.y, 260, p.y + 4, { slow: true }); ok(await M.topic() === 'hemo_calc', 'a slow drag is not a swipe');
  { const inp = await at('.learn-body [data-hc] input, .learn-body input'); await swipe(inp.x, inp.y, inp.x + 220, inp.y + 3); ok(await M.topic() === 'hemo_calc', 'a swipe that starts in a field is left alone'); }
  p = await at('.learn-body h2'); const cls = await swipe(40, p.y, 250, p.y + 6);
  ok(/\bon\b/.test(cls) && /\bgo\b/.test(cls) && await M.topic() === 'index:hemo' && (await M.nav()).at === 2, 'a swipe to the right goes back, the chevron turning orange first');
  p = await at('.ix-title'); await swipe(50, p.y, 260, p.y); ok(await M.mode() === 'side' && await M.side() === 'cc', 'again: back to the side');
  p = await at('.side-word'); await swipe(50, p.y, 260, p.y); ok(await M.mode() === 'home' && (await M.nav()).at === 0, 'and home');
  p = await at('.home-word'); ok(!/\bon\b/.test(await swipe(50, p.y, 260, p.y)) && await M.mode() === 'home', 'at home there is nowhere to go back to, and the chevron does not show');
  // things that scroll or drag sideways keep the gesture
  await M.set('learn', { topic: 'sed_record' }); await ph.tap('[data-sr-ex]'); await ph.waitForTimeout(200);
  { const c = await at('.sr-chartbox .sr-chart-wrap'); await swipe(c.x + 60, c.y, c.x + 280, c.y + 4); ok(await M.topic() === 'sed_record', 'a chart that scrolls sideways is not a place to swipe back from'); }
  await M.set('learn', { topic: 'tree' }); await ph.waitForTimeout(500);
  { const has = await ph.$('.learn-body canvas'); if (has) { const c = await at('.learn-body canvas'); await swipe(c.x + 40, c.y, c.x + 260, c.y + 4); } ok(await M.topic() === 'tree', 'nor is a 3D model you turn with a finger'); }
  await M.set('learn', { topic: 'vent_basics' }); { const t = await at('.learn-body h2'); await swipe(40, t.y, 260, t.y + 4); await ph.waitForSelector('.learn-body[data-topic="tree"]', { timeout: 3000 }).catch(() => null); ok(await M.topic() === 'tree', 'from the next page a swipe returns to it'); }
  await M.set('case'); ok(await M.attr('.tb[aria-current="page"]', 'data-tab') === 'labs' && await ph.$eval('#new-case', e => getComputedStyle(e).display) !== 'none' && await M.count('[data-toolbar] .vw') === 2 && await M.over() <= 0, 'phone: the interpreter lights the Labs tab and shows its own bar');
  await pctx.close();

  ok(errs.length === 0, 'no page errors: ' + errs.slice(0, 3).join(' | '));
  console.log('e2e21 ' + passes + ' passed, ' + fails + ' failed');
  await browser.close(); process.exit(fails ? 1 : 0);
})();
