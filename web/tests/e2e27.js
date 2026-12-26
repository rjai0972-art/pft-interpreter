// v8.24 in the browser: the home page in rows, and two new places. The doors of the home page are numbered headings over
// rows like the library's (no chips); Labs lists every interactive page by area and Calculators every score and calculator,
// each with a box that narrows the list; the phone's tabs are Home, Library, Labs, Calculators, Back. Only failures print.
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const path = require('path');
const DIST = path.resolve(__dirname, '..', 'dist'), U = (f) => 'file://' + path.join(DIST, f);
let fails = 0, passes = 0;
const ok = (c, m) => { if (c) passes++; else { fails++; console.log('FAIL:', m); } };
const mk = (pg) => ({ txt: (sel) => pg.$eval(sel, e => e.textContent), count: (sel) => pg.locator(sel).count(), attr: (sel, a) => pg.getAttribute(sel, a),
  all: (sel, a) => pg.$$eval(sel, (els, a) => els.map(e => a ? e.getAttribute(a) : e.textContent).join(), a || null),
  over: () => pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
  mode: () => pg.evaluate(() => document.documentElement.getAttribute('data-mode')),
  tab: () => pg.evaluate(() => { const t = document.querySelector('#tabbar .tb[aria-current="page"]'); return t ? t.getAttribute('data-tab') : ''; }),
  view: () => pg.$$eval('header.top .vw[aria-current="page"]', a => a.map(e => e.getAttribute('data-view')).join()),
  go: async (t) => { await pg.evaluate((x) => window.__pft.setMode('learn', { topic: x }), t); await pg.waitForSelector('.learn-body[data-topic="' + t + '"]'); await pg.waitForTimeout(150); },
  set: async (m, o) => { await pg.evaluate((a) => window.__pft.setMode(a[0], a[1] || {}), [m, o]); await pg.waitForTimeout(180); },
  click: async (sel) => { await pg.click(sel); await pg.waitForTimeout(120); },
  topic: () => pg.evaluate(() => { const a = document.querySelector('.learn-body'), i = document.querySelector('[data-learn-index]'); return i ? 'index:' + i.getAttribute('data-learn-index') : a ? a.getAttribute('data-topic') : ''; }),
  shownRows: (root) => pg.$$eval(root + ' .lib-row[data-f]', a => a.filter(r => r.offsetParent !== null).map(r => r.getAttribute('data-lib-row'))) });

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const errs = [];
  const open = async (url, w, h, scheme) => { const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: scheme || 'light', hasTouch: w < 500 }), pg = await ctx.newPage();
    pg.on('pageerror', e => errs.push(String(e))); pg.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errs.push(m.text()); });
    await pg.goto(url); await pg.waitForSelector('[data-home]'); return Object.assign({ pg: pg, ctx: ctx }, mk(pg)); };

  /* ---------------------------------------------------------------- desktop: the home page */
  const D = await open(U('PulmCritDaddy_standalone.html'), 1280, 900), page = D.pg;
  ok(await D.all('header.top .vw', 'data-view') === 'home,pulm,cc,calcs,labs,lib' && await D.view() === 'home', 'the header: Home, the two sides, Calculators, Lab, Library (v8.33)');
  ok(await D.all('[data-home-parts] [data-home-way]', 'data-home-way') === 'calcs,labs' && await D.all('[data-home-parts] > [data-door] h3') === 'Pulmonary,Critical care,Calculators,Lab', 'home: four doors (v8.33): the two sides, the calculators, the lab');
  const nLabs = await page.evaluate(() => window.PFT_PARTS.LAB_DOMAINS.reduce((a, d) => a + d.rows.length, 0)) - 1, nCalc = await page.evaluate(() => window.PFT_CALC.ORDER.length);
  ok(new RegExp(' ' + (nLabs + 1) + ' simulators and tools').test(await D.txt('[data-door="labs"] .door-lead')) && new RegExp('^' + (nCalc + 11) + ' calculators').test(await D.txt('[data-door="calcs"] .door-lead')), 'the lab and the calculators each say how much is behind them');
  ok(await page.$$eval('[data-home-parts] > [data-door]', a => { const r = a.map(e => e.getBoundingClientRect()); return r.length === 4 && r.every(x => Math.abs(x.width - r[0].width) < 2) && Math.abs(r[0].top - r[1].top) < 1 && Math.abs(r[2].top - r[3].top) < 1 && r[2].top > r[0].bottom; }), 'four equal doors, two to a row');
  // a side's door is the list of its chapters
  ok(await D.count('.door-grp') === 0 && await D.count('[data-door="pulm"] .door-steps') === 1 && await D.count('[data-door="cc"] .door-steps') === 1, 'a side’s door is one list of its chapters');
  ok(await D.count('[data-door="pulm"] .door-step') === 7 && await D.count('[data-door="cc"] .door-step') === 9 && await D.all('[data-door="cc"] .ds-t') === 'Introduction,Anatomy,Physiology,Airway,Breathing,Circulation,Drugs,Support,Lines and procedures', 'seven chapters and nine, each opening with introduction, anatomy and physiology');
  ok(await D.count('[data-door="pulm"] [data-door-link]') === 9 && await D.count('[data-door="cc"] [data-door-link]') === 21, 'beside each chapter a link for every area, page, tool and group of procedures in it: nine and twenty-one');
  ok(await page.$$eval('[data-door] [data-door-link]', a => a.every(r => r.firstChild.textContent.length > 2)), 'every link has its name');
  ok(await D.txt('[data-door="cc"] [data-door-link="ecmo"] .lr-n') === '(15)' && /^Lines and access/.test(await D.txt('[data-door="cc"] [data-door-link="proc_g_lines"]')), 'the count sits in brackets after the name');
  ok(await page.$$eval('[data-door]', a => a.every(d => { const b = d.getBoundingClientRect(); return [...d.querySelectorAll('[data-door-link]')].every(l => l.getBoundingClientRect().right <= b.right); })), 'the links stay inside their door');
  ok(await page.$$eval('[data-door]', a => Math.abs(a[0].getBoundingClientRect().height - a[1].getBoundingClientRect().height) < 2 && a.every(d => { const g = d.querySelector('.door-go').getBoundingClientRect(), b = d.getBoundingClientRect(); return b.bottom - g.bottom < 30; })) && await D.over() <= 0, 'the two doors end level, each on its button');
  ok(await D.count('[data-home-domain]') === 11 && await D.count('[data-home-lab]') === 0, 'the lab’s door lists its domains; the long row of lab chips is gone from the home page');
  await D.click('[data-door-go="labs"]'); ok(await D.mode() === 'labs', 'its button opens the lab'); await D.set('home');
  await D.click('[data-door-go="calcs"]'); ok(await D.mode() === 'calcs', 'the calculators door opens Calculators'); await D.set('home');
  await D.click('[data-home-calc="calc_acid"]'); ok(await D.topic() === 'calc_acid', 'and a chip on it opens its calculator'); await D.set('home');

  /* ---------------------------------------------------------------- desktop: Labs */
  const homeLabIds = await page.evaluate(() => window.PFT_PARTS.LAB_DOMAINS.reduce((a, d) => a.concat(d.rows.map(r => r[0])), []).filter(x => x !== 'interpret'));
  await D.click('[data-home-way="labs"]');
  ok(await D.mode() === 'labs' && await D.view() === 'labs' && await D.count('[data-labs]') === 1 && await D.txt('.labs .home-word') === 'Lab', 'the lab is a place of its own, marked in the header');
  const labRows = await page.$$eval('[data-labs] .lib-row[data-f]', a => a.map(r => r.getAttribute('data-lib-row')));
  ok(labRows.length === nLabs + 1 && Number(await D.attr('[data-labs]', 'data-labs')) === labRows.length && new Set(labRows).size === labRows.length && new RegExp(' ' + labRows.length + ' simulators').test(await D.txt('.labs .home-tag')), 'it lists every lab once, and says how many');
  ok(homeLabIds.every(id => labRows.indexOf('lab:' + id) >= 0) && labRows.indexOf('lab:interpret') >= 0, 'every interactive page of the guide is there, and the PFT interpreter');
  ok(['tree', 'ct', 'stations', 'ecmo_check', 'ecmo_console', 'hemo_float', 'vent_sim', 'echo_valves', 'rsi_buddy', 'sed_record', 'drips_calc'].every(id => labRows.indexOf('lab:' + id) >= 0), 'the bronchial tree, CT, the stations, ECMO, the Swan, the ventilator, echo, the buddy, the recorder, the drips');
  const secs = await page.$$eval('[data-labs] .lib-sec', a => a.map(s => ({ k: s.getAttribute('data-lib-sec'), t: s.querySelector('h3').textContent, n: s.querySelectorAll('.lib-row').length })));
  ok(secs.length === 11 && secs.every(s => s.n >= 1 && /^lab:/.test(s.k)) && secs[0].k === 'lab:vent' && secs[1].k === 'lab:ecmo' && secs[10].k === 'lab:lung', 'grouped by domain (v8.33): ventilation first, then ECMO, the lung last');
  ok(await page.$$eval('[data-labs] .lib-row', a => a.every(r => r.querySelector('.lr-tx b').textContent.length > 1 && r.querySelector('.lr-tx span') && r.querySelector('.lr-tx span').textContent.length > 3)), 'every lab has a line on what it is');
  // the filter
  await page.fill('[data-lib-filter="labs"]', 'swan'); await page.waitForTimeout(80);
  { const s = await D.shownRows('[data-labs]'); ok(s.length >= 2 && s.length < 8 && s.indexOf('lab:hemo_float') >= 0 && await page.$$eval('[data-labs] .lib-row[data-f]', a => a.filter(r => r.offsetParent !== null).every(r => r.getAttribute('data-f').indexOf('swan') >= 0)) && await page.$$eval('[data-labs] .lib-sec', a => a.filter(x => x.offsetParent !== null).length) <= 3, 'typing narrows the list: "swan" leaves the Swan labs and hides the other areas'); }
  await page.fill('[data-lib-filter="labs"]', 'ecmo'); await page.waitForTimeout(80);
  { const s = await D.shownRows('[data-labs]'); ok(s.length >= 4 && s.every(x => /ecmo/.test(x)), 'an area\'s name finds its labs'); }
  await page.fill('[data-lib-filter="labs"]', 'zzzq'); await page.waitForTimeout(80);
  ok((await D.shownRows('[data-labs]')).length === 0 && await page.$eval('[data-labs] [data-lib-none]', e => !e.hidden && e.offsetParent !== null), 'nothing found says so');
  await page.fill('[data-lib-filter="labs"]', ''); await page.waitForTimeout(80);
  ok((await D.shownRows('[data-labs]')).length === labRows.length && await page.$eval('[data-labs] [data-lib-none]', e => e.hidden), 'and clearing the box brings the list back');
  await D.click('[data-lib-row="lab:tree"]'); ok(await D.mode() === 'learn' && await D.topic() === 'tree', 'a row opens its lab');
  await D.click('#back'); ok(await D.mode() === 'labs', 'and Back returns to Labs');
  await D.click('[data-lib-row="lab:interpret"]'); ok(await D.mode() === 'case', 'the interpreter opens from Labs'); await D.set('labs');
  await D.click('[data-labs-area="ecmo"]'); ok(await D.topic() === 'index:ecmo', 'the link beside an area opens the area'); await D.set('labs');
  { const al = await page.$eval('[data-lib-row="lab:rsi_preox"] .lr-tx span', e => e.textContent); ok(/^In /.test(al), 'a lab that lives inside a longer page says which page'); }
  await page.setViewportSize({ width: 800, height: 800 }); await page.waitForTimeout(120); ok(await D.over() <= 0, 'Labs fits a narrow window'); await page.setViewportSize({ width: 1280, height: 900 });

  /* ---------------------------------------------------------------- desktop: Calculators */
  await D.click('header.top .vw[data-view="calcs"]');
  ok(await D.mode() === 'calcs' && await D.view() === 'calcs' && await D.txt('.calcs .home-word') === 'Calculators', 'Calculators is a place of its own');
  const csecs = await page.$$eval('[data-calcs] .lib-sec:not([data-calc-mine]):not([data-calc-hint])', a => a.map(s => ({ k: s.getAttribute('data-lib-sec'), t: s.querySelector('h3').textContent, n: s.querySelectorAll('.lib-row').length })));
  ok(csecs.map(s => s.t).join() === 'At the bedside,Liver and gut,Heart,Clots and bleeding,Lung,ICU and brain,Kidney and electrolytes', 'the calculators of the unit first, then the scores by organ system');
  ok(csecs.slice(1).reduce((a, s) => a + s.n, 0) === nCalc && Number(await D.attr('[data-calcs]', 'data-calcs')) === nCalc && csecs[0].n === 11 && new RegExp('^' + nCalc + ' scores').test(await D.txt('.calcs .home-tag')), 'every score once (' + nCalc + '), and eleven calculators at the bedside');
  ok(await D.all('[data-lib-sec="calc:bedside"] .lr-tx b') === 'Acid-base analyser,Acute or chronic?,Drip calculator,Hemos calculator,ECMO bedside check,Safe apnoea time,Intubation buddy,Valve calculators,Diastology,Nodule advisor,PFT interpreter', 'the bedside eleven, by name (v8.27 adds the acute-or-chronic tool)');
  ok(await page.$$eval('[data-calcs] .lib-row', a => a.every(r => r.querySelector('.lr-tx span') && r.querySelector('.lr-tx span').textContent.length > 3)), 'every calculator has a line on what it is for');
  await page.fill('[data-lib-filter="calcs"]', 'meld'); await page.waitForTimeout(80);
  { const s = await D.shownRows('[data-calcs]'); ok(s.length >= 1 && s.length <= 3 && s.indexOf('calc:calc_meld') >= 0, 'the box finds a score by name'); }
  await D.click('[data-lib-row="calc:calc_meld"]'); ok(await D.topic() === 'calc_meld', 'and a row opens it');
  await D.click('#back'); ok(await D.mode() === 'calcs' && await page.$eval('[data-lib-filter="calcs"]', e => e.value) === '', 'Back returns to the whole list');
  for (const [row, topic] of [['calc:drips_calc', 'drips_calc'], ['calc:hemo_calc', 'hemo_calc'], ['calc:ecmo_check', 'ecmo_check'], ['calc:echo_valves', 'echo_valves'], ['calc:nodules', 'nodules']]) { await D.set('calcs'); await D.click('[data-lib-row="' + row + '"]'); ok(await D.topic() === topic, 'at the bedside: ' + topic + ' opens'); }
  await D.set('calcs'); await page.fill('[data-lib-filter="calcs"]', 'kidney'); await page.waitForTimeout(80);
  { const s = await D.shownRows('[data-calcs]'); ok(s.length === csecs[6].n, 'an organ system\'s name lists its scores'); }
  await D.set('lib'); await D.click('[data-lib-row="tool:calc"]'); ok(await D.mode() === 'calcs', 'the library\'s calculators row opens Calculators');
  await D.set('lib'); await D.click('[data-lib-row="tool:labs"]'); ok(await D.mode() === 'labs', 'and its labs row opens Labs');
  // dark
  const K = await open(U('PulmCritDaddy_standalone.html'), 1280, 900, 'dark');
  await K.set('labs'); { const c = await K.pg.evaluate(() => { const g = (q, p) => getComputedStyle(document.querySelector(q))[p]; return { row: g('[data-labs] .lib-rows', 'backgroundColor'), page: g('body', 'backgroundColor'), ink: g('[data-labs] .lr-tx b', 'color') }; }); ok(c.row !== c.page && c.ink !== c.row, 'dark: the rows lift off the page and can be read'); }
  await K.set('home'); ok(await K.pg.$eval('[data-door="pulm"]', e => getComputedStyle(e).backgroundColor) !== 'rgba(0, 0, 0, 0)' && await K.over() <= 0, 'dark: the doors have their surface');
  await K.ctx.close();

  /* ---------------------------------------------------------------- phone */
  const P = await open(U('PulmCritDaddy_standalone.html'), 390, 844), pp = P.pg;
  ok(await P.all('#tabbar .tb', 'data-tab') === 'home,pulm,cc,calcs,labs,back' && await P.all('#tabbar .tb span') === 'Home,Pulm,Crit care,Calcs,Lab,Back' && await P.tab() === 'home', 'phone: the tabs are Home, the four parts and Back (v8.33)');
  ok(await pp.$$eval('#tabbar .tb', a => { const r = a.map(b => b.getBoundingClientRect()); return r.every(x => Math.abs(x.top - r[0].top) < 1 && x.width > 50 && x.right <= window.innerWidth) && a.every(b => b.querySelector('svg') && b.scrollWidth <= b.clientWidth + 1); }), 'six on one line, each with its drawing, none clipped');
  ok(await pp.$eval('[data-home-sides]', e => getComputedStyle(e).gridTemplateColumns.split(' ').length) === 1 && await P.over() <= 0, 'phone home: the doors stack');
  ok(await pp.$$eval('[data-door] [data-door-link], [data-door] [data-door-step-go]', a => a.every(r => { const b = r.getBoundingClientRect(); return b.height >= 28 && b.right <= window.innerWidth; })) && await pp.$$eval('[data-door] .door-go, [data-door] .home-chip', a => a.every(r => r.getBoundingClientRect().right <= window.innerWidth)), 'every link on a door can be tapped and is inside the screen');
  await pp.tap('.tb[data-tab="labs"]'); await pp.waitForTimeout(200);
  ok(await P.mode() === 'labs' && await P.tab() === 'labs' && await P.over() <= 0 && await pp.$$eval('[data-labs] .lib-row', a => a.every(r => { const b = r.getBoundingClientRect(); return b.height >= 44 && b.right <= window.innerWidth; })), 'phone: the Labs tab opens Labs; every row is a finger high and inside the screen');
  ok(await pp.$eval('[data-lib-filter="labs"]', e => parseFloat(getComputedStyle(e).fontSize)) >= 16, 'the box is large enough that a phone does not zoom into it');
  await pp.tap('[data-lib-row="lab:hemo_float"]'); await pp.waitForSelector('.learn-body[data-topic="hemo_float"]'); ok(await P.tab() === 'labs' && await P.over() <= 0, 'a lab keeps the Labs tab lit');
  await pp.tap('.tb[data-tab="back"]'); await pp.waitForTimeout(300); ok(await P.mode() === 'labs', 'the Back tab returns to the list');
  await pp.tap('.tb[data-tab="calcs"]'); await pp.waitForTimeout(200);
  ok(await P.mode() === 'calcs' && await P.tab() === 'calcs' && await P.over() <= 0 && await pp.$$eval('[data-calcs] .lib-row', a => a.every(r => { const b = r.getBoundingClientRect(); return b.height >= 44 && b.right <= window.innerWidth; })), 'phone: the Calculators tab opens Calculators');
  await pp.tap('[data-lib-row="calc:calc_wells_pe"], [data-lib-row^="calc:calc_wells"]'); await pp.waitForTimeout(250); ok(await P.mode() === 'learn' && await P.tab() === 'calcs', 'a score keeps the Calculators tab lit');
  await P.go('vent_basics'); ok(await P.tab() === 'cc', 'a reading page lights its side (v8.33)');
  await P.go('ecmo_console'); ok(await P.tab() === 'labs', 'an interactive page lights Labs, however it was reached');
  await P.set('learn', { topic: 'ecmo_intro', index: true }); ok(await P.tab() === 'cc', 'an area\'s list lights its side');
  await P.set('side', { side: 'cc' }); ok(await P.tab() === 'cc', 'a side lights its own tab');
  await P.set('case'); ok(await P.tab() === 'labs', 'the interpreter lights Labs');
  await P.set('lib'); ok(await P.mode() === 'lib' && await P.tab() === 'home', 'the library lights Home, where its row is');
  await pp.tap('.tb[data-tab="home"]'); await pp.waitForTimeout(200); ok(await P.mode() === 'home' && await P.tab() === 'home', 'and Home');
  await pp.setViewportSize({ width: 320, height: 640 }); await pp.waitForTimeout(150);
  ok(await P.over() <= 0 && await pp.$$eval('#tabbar .tb', a => a.every(b => b.scrollWidth <= b.clientWidth + 1)), '320 px: home fits and no tab is clipped');
  await P.set('labs'); ok(await P.over() <= 0, '320 px: Labs fits'); await P.set('calcs'); ok(await P.over() <= 0, '320 px: Calculators fits');
  await P.ctx.close();

  /* ---------------------------------------------------------------- the shared edition */
  const S = await open(U('PulmCritDaddy_shared.html'), 1280, 900);
  ok(await S.count('.tb[data-tab="labs"], .tb[data-tab="calcs"], header.top .vw[data-view="labs"], header.top .vw[data-view="calcs"], [data-home-parts]') === 0, 'the shared edition has neither section: its front page is its contents');
  await S.set('labs'); ok(await S.mode() === 'home' && await S.count('[data-labs]') === 0, 'and cannot be sent to one'); await S.set('calcs'); ok(await S.mode() === 'home' && await S.count('[data-calcs]') === 0, 'nor the other');
  await S.ctx.close();

  ok(errs.length === 0, 'no console errors: ' + errs.slice(0, 3).join(' | '));
  await D.ctx.close(); await browser.close();
  console.log('e2e27: ' + passes + ' passed, ' + fails + ' failed'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
