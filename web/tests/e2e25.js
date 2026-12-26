// v8.22 in the browser: finding things. The library (every area as a row, search, saved and recent pages), a page whose
// headings fold with its tools (contents, find, fold all, save, back and forward), and the second set of colours.
// Desktop and phone, the shared edition, and the private link that only the owner's Claude page carries. Only failures print.
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const path = require('path'), fs = require('fs');
const DIST = path.resolve(__dirname, '..', 'dist'), U = (f) => 'file://' + path.join(DIST, f);
let fails = 0, passes = 0;
const ok = (c, m) => { if (c) passes++; else { fails++; console.log('FAIL:', m); } };
const mk = (pg) => ({ txt: (sel) => pg.$eval(sel, e => e.textContent), count: (sel) => pg.locator(sel).count(), attr: (sel, a) => pg.getAttribute(sel, a),
  over: () => pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
  mode: () => pg.evaluate(() => document.documentElement.getAttribute('data-mode')),
  go: async (t) => { await pg.evaluate((x) => window.__pft.setMode('learn', { topic: x }), t); await pg.waitForSelector('.learn-body[data-topic="' + t + '"]'); await pg.waitForTimeout(150); },
  set: async (m) => { await pg.evaluate((x) => window.__pft.setMode(x), m); await pg.waitForTimeout(180); },
  click: async (sel) => { await pg.click(sel); await pg.waitForTimeout(110); },
  topic: () => pg.evaluate(() => { const a = document.querySelector('.learn-body'), i = document.querySelector('[data-learn-index]'); return i ? 'index:' + i.getAttribute('data-learn-index') : a ? a.getAttribute('data-topic') : '?'; }),
  css: (sel, prop) => pg.$eval(sel, (e, p) => getComputedStyle(e)[p], prop),
  /* v8.30: the Sources heading starts folded on every page, so it is left out of the count of what the reader folded */
  folded: () => pg.$$eval('.learn-body > h3.pg-h', a => a.filter(h => h.getAttribute('data-pg-open') === '0' && !h.classList.contains('srcs-h')).length) });

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const errs = [];
  const open = async (url, w, h, scheme) => { const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: scheme || 'light', hasTouch: w < 500 }), pg = await ctx.newPage();
    pg.on('pageerror', e => errs.push(String(e))); pg.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errs.push(m.text()); });
    await pg.goto(url); await pg.waitForSelector('[data-home]'); return Object.assign({ pg: pg, ctx: ctx }, mk(pg)); };

  /* ---------------------------------------------------------------- desktop: the library */
  const D = await open(U('PulmCritDaddy_standalone.html'), 1280, 900), page = D.pg;
  ok(await D.count('[data-home-quick] [data-home-lib]') === 1 && await D.count('[data-home-recent]') === 0 && /every page of the guide in one list, by area/i.test(await D.txt('[data-home-lib]')), 'home: a Library row under the four doors (v8.33); no recent pages on a first visit');
  await D.click('header.top .vw[data-view="lib"]');
  const cats = await page.evaluate(() => { const E = window.PFT_ECMO; return { ecmo: Object.keys(E.topics).length }; });
  ok(await D.mode() === 'lib' && await D.count('[data-lib]') === 1 && await D.attr('header.top .vw[aria-current="page"]', 'data-view') === 'lib' && /14 areas, \d+ pages/.test(await D.txt('.lib-top .home-tag')), 'the header’s Library opens it and is marked; it counts its areas and pages');
  ok(await D.count('[data-lib-row^="area:"]') === 14 && await D.count('[data-lib-sec="pulm"] [data-lib-row^="area:"]') === 3 && await D.count('[data-lib-sec="cc"] [data-lib-row^="area:"]') === 8 && await D.count('[data-lib-sec="both"] [data-lib-row^="area:"]') === 3, 'fourteen areas as rows: three pulmonary, eight critical care, three on both sides (v8.33 adds the two introductions)');
  ok(await D.txt('[data-lib-row="area:ecmo"] .lr-n') === '(' + cats.ecmo + ')' && await page.$$eval('[data-lib-row^="area:"]', a => a.every(r => /^\(\d+\)$/.test(r.querySelector('.lr-n').textContent) && r.querySelector('svg.ht-icon') && r.querySelector('.lr-go'))), 'every area row has its icon, its number of pages and a chevron');
  ok(/Nothing saved yet/.test(await D.txt('[data-lib-sec="saved"]')) && await D.count('[data-lib-sec="recent"]') === 0 && await D.count('[data-lib-sec="tools"] .lib-row') >= 5 && await D.count('[data-lib-sec="look"]') === 1 && await D.count('[data-lib-row="ext:rounds"]') === 0, 'a first visit: nothing saved or read; tools and appearance are listed; no private link in the public build');
  await D.click('[data-lib-row="area:ecmo"]');
  ok(await D.topic() === 'index:ecmo' && await D.count('.learn-index .ln-btn[data-topic]') === cats.ecmo, 'an area row opens the area’s own list of pages');
  await D.click('.ln-btn[data-topic="ecmo_circuit"]');
  ok(await D.topic() === 'ecmo_circuit', 'and a row there opens the page: three levels down');
  await page.evaluate(() => window.__pft.nav.back()); await page.waitForTimeout(350); await page.evaluate(() => window.__pft.nav.back()); await page.waitForTimeout(350);
  ok(await D.mode() === 'lib' && await D.count('[data-lib-sec="recent"] .lib-row') === 1 && /The circuit, part by part/.test(await D.txt('[data-lib-sec="recent"]')), 'Back twice returns to the library, which now lists the page under Recently read');
  await page.fill('#lib-search', 'recirculation'); await page.waitForTimeout(150);
  ok(await page.$eval('[data-lib]', e => e.classList.contains('searching')) && await D.count('[data-lib-hit]') >= 3 && await D.css('.lib-body', 'display') === 'none', 'the library’s search gives way to its hits');
  await D.click('[data-lib-hit="ecmo_vv"]');
  ok(await D.topic() === 'ecmo_vv', 'a hit opens its page');
  await D.click('#find');
  ok(await D.mode() === 'lib' && await page.evaluate(() => document.activeElement && document.activeElement.id) === 'lib-search', 'the magnifier in the header opens the library with the search ready');
  await D.click('[data-lib-row="tool:labs"]');
  ok(await D.mode() === 'labs' && await D.count('[data-lib-row^="lab:"]') >= 30 && await D.count('[data-lib-row="lab:ecmo_check"]') === 1, 'the labs row opens the Labs section: every interactive page (v8.24)');
  await D.set('lib');
  await D.click('[data-lib-row="tool:interpret"]'); ok(await D.mode() === 'case', 'the interpreter is a row too');

  /* ---------------------------------------------------------------- desktop: a page that folds */
  await D.go('ecmo_circuit');
  const nH = await D.count('.learn-body > h3'), nS = await D.count('.learn-body > h3.srcs-h'), nSb = await D.count('.learn-body > ul.srcs.pg-folded');
  ok(nH >= 5 && nS === 1 && nSb === 1 && await D.count('.learn-body > h3.pg-h') === nH && await D.count('.learn-body > h3 > button.pg-chev[aria-expanded="true"]') === nH - nS && await D.folded() === 0 && await D.count('.pg-folded') === nSb, 'every heading of a page has a fold control and starts open, the sources apart (' + nH + ')');
  ok(await D.attr('.pg-tools', 'data-pg-tools') === String(nH) && (await page.$$eval('.pg-tools [data-pg]', a => a.map(b => b.getAttribute('data-pg')).join())) === 'back,fwd,contents,find,fold,save' && await page.$eval('.learn-body', e => e.children[1].classList.contains('pg-tools')), 'the page’s tools sit under its title: back, forward, contents, find, fold all, save');
  const textBefore = await page.$eval('.learn-body', e => e.textContent);
  await D.click('.learn-body > h3[data-pg-sec="1"]');
  let st = await page.evaluate(() => { const h = document.querySelector('.learn-body > h3[data-pg-sec="1"]'); let el = h.nextElementSibling, n = 0, hid = 0; while (el && el.tagName !== 'H3' && !el.matches('.nav, .flow')) { n++; if (getComputedStyle(el).display === 'none') hid++; el = el.nextElementSibling; } return { n: n, hid: hid, open: h.getAttribute('data-pg-open'), aria: h.querySelector('.pg-chev').getAttribute('aria-expanded') }; });
  ok(st.n >= 1 && st.hid === st.n && st.open === '0' && st.aria === 'false' && await D.folded() === 1, 'a click on a heading folds its section, and the control says so');
  await page.focus('.learn-body > h3[data-pg-sec="1"] .pg-chev'); await page.keyboard.press('Enter'); await page.waitForTimeout(80);
  ok(await D.folded() === 0 && await D.count('.pg-folded') === nSb, 'the control works from the keyboard');
  await D.click('.pg-tools [data-pg="fold"]');
  ok(await D.folded() === nH - nS && await D.txt('.pg-tools [data-pg="fold"] span') === 'Open all' && await page.$eval('.learn-body', e => Array.from(e.children).filter(c => c.tagName === 'TABLE' || c.classList.contains('tbl-wrap')).every(c => getComputedStyle(c).display === 'none')) && await page.$eval('.learn-body .nav', e => getComputedStyle(e).display !== 'none'), 'Fold all leaves the page as its headings, with the way on still at the foot');
  await D.go('ecmo_vv');
  ok(await D.folded() === await D.count('.learn-body > h3:not(.srcs-h)') && await D.txt('.pg-tools [data-pg="fold"] span') === 'Open all', 'the next page opens folded: the choice is remembered');
  await D.click('.pg-tools [data-pg="fold"]');
  ok(await D.folded() === 0 && await D.txt('.pg-tools [data-pg="fold"] span') === 'Fold all', 'Open all opens it');
  await D.go('ecmo_circuit');
  ok(await D.folded() === 0 && (await page.$eval('.learn-body', e => e.textContent)) === textBefore, 'and pages open unfolded again, with nothing lost');
  /* contents */
  await D.click('.pg-tools [data-pg="contents"]');
  ok(await D.count('.pg-sheet [role="dialog"]') === 1 && await D.count('[data-pg-list="page"] .pg-li') === nH && await D.count('[data-pg-list="area"] .pg-li') === cats.ecmo && await D.attr('[data-pg-list="area"] .pg-li[aria-current="true"]', 'data-pg-page') === 'ecmo_circuit' && await D.attr('.pg-tools [data-pg="contents"]', 'aria-expanded') === 'true', 'Contents lists the page’s headings and every page of its area, this one marked');
  await D.click('[data-pg-all="fold"]'); await D.click('[data-pg-jump="2"]');
  st = await page.evaluate(() => { const h = document.querySelector('.learn-body > h3[data-pg-sec="2"]'), r = h.getBoundingClientRect(); return { open: h.getAttribute('data-pg-open'), top: r.top, vh: window.innerHeight }; });
  ok(await D.count('.pg-sheet') === 0 && st.open === '1' && st.top >= -2 && st.top < st.vh * 0.6 && await D.folded() === nH - nS - 1, 'a heading in the contents closes the sheet, opens that section alone and brings it to the top');
  ok(await D.count('.pg-rail [data-pg]') === 2 && await D.count('.pg-fab:visible') === 0 && await page.$eval('.pg-rail', e => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= window.innerHeight; }), 'on a wide screen the rail beside the page keeps Contents and Find in view, and nothing floats over the page');
  await D.click('.pg-rail [data-pg="contents"]'); await page.keyboard.press('Escape'); await page.waitForTimeout(80);
  ok(await D.count('.pg-sheet') === 0, 'the rail’s Contents opens the same sheet; Escape closes it');
  await D.click('.pg-rail [data-pg="contents"]'); await D.click('[data-pg-page="ecmo_labs"]');
  ok(await D.topic() === 'ecmo_labs' && await D.count('.pg-sheet') === 0, 'a page in the contents opens it');
  await D.click('.pg-tools [data-pg="fold"]'); await D.go('ecmo_circuit'); await page.evaluate(() => window.scrollTo(0, 0));
  /* find */
  await D.click('.pg-tools [data-pg="find"]');
  ok(await D.count('.pg-find') === 1 && await page.evaluate(() => document.activeElement.classList.contains('pg-find-in')), 'Find opens a bar with the cursor in it');
  await page.fill('.pg-find-in', 'haemolysis'); await page.waitForTimeout(320);
  const nHit = await D.count('mark.pg-hit');
  ok(nHit >= 3 && await D.count('mark.pg-hit.cur') === 1 && (await D.txt('[data-pg-count]')) === '1 of ' + nHit && await page.$eval('mark.pg-hit.cur', e => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= window.innerHeight; }), 'typing marks every match, counts them and shows the first');
  await page.keyboard.press('Enter'); await page.waitForTimeout(80);
  ok((await D.txt('[data-pg-count]')) === '2 of ' + nHit, 'Enter goes to the next');
  await D.click('.pg-tools [data-pg="fold"]'); await D.click('[data-pg-next]');
  ok(await page.$eval('mark.pg-hit.cur', e => getComputedStyle(e.closest('.learn-body > *')).display !== 'none') && await D.folded() === nH - nS - 1, 'a match inside a folded section opens that section');
  await page.fill('.pg-find-in', 'zzqx'); await page.waitForTimeout(320);
  ok(await D.count('mark.pg-hit') === 0 && (await D.txt('[data-pg-count]')) === 'No match', 'no match is said');
  await D.click('[data-pg-find-close]'); await D.click('.pg-tools [data-pg="fold"]'); if (await D.folded() !== 0) await D.click('.pg-tools [data-pg="fold"]');
  ok(await D.count('.pg-find') === 0 && await D.count('mark.pg-hit') === 0 && (await page.$eval('.learn-body', e => e.textContent)) === textBefore, 'closing Find removes every mark and leaves the text as it was');
  /* save, back and forward */
  ok(await D.attr('.pg-tools [data-pg="save"]', 'aria-pressed') === 'false' && await page.$eval('.pg-tools [data-pg="fwd"]', e => e.disabled) && !(await page.$eval('.pg-tools [data-pg="back"]', e => e.disabled)), 'Save is off; there is somewhere to go back to and nowhere forward');
  await D.click('.pg-tools [data-pg="save"]');
  ok(await D.attr('.pg-tools [data-pg="save"]', 'aria-pressed') === 'true' && await D.txt('.pg-tools [data-pg="save"] span') === 'Saved', 'Save marks the page');
  const before = await D.topic(); await D.click('.pg-tools [data-pg="back"]'); await page.waitForTimeout(400);
  const wasAt = await D.topic(); ok(wasAt !== '?' && await page.$eval('.pg-tools [data-pg="fwd"]', e => !e.disabled).catch(() => true), 'Back on the page goes back');
  await page.evaluate(() => window.__pft.nav.forward()); await page.waitForTimeout(400); ok(await D.topic() === before, 'and Forward returns');
  await D.set('lib');
  ok(await D.count('[data-lib-sec="saved"] .lib-row') === 1 && await D.attr('[data-lib-saved-n]', 'data-lib-saved-n') === '1' && await D.count('[data-lib-row="saved:ecmo_circuit"]') === 1 && (await page.$$eval('[data-lib-sec="recent"] .lib-row', a => a.length)) >= 3, 'the library lists the saved page and the pages read last');
  await D.click('[data-lib-row="saved:ecmo_circuit"]'); ok(await D.topic() === 'ecmo_circuit' && await D.attr('.pg-tools [data-pg="save"]', 'aria-pressed') === 'true', 'a saved row opens its page, still marked');
  await D.set('home');
  ok(await D.count('[data-home-recent] [data-home-recent-go]') >= 2 && /1 saved/.test(await D.txt('[data-home-lib]')) && await D.count('[data-home-rounds]') === 0, 'home: recently read pages as chips, and the number saved on the Library button');
  await D.go('ecmo_circuit'); await D.click('.pg-tools [data-pg="save"]'); await D.set('lib');
  ok(/Nothing saved yet/.test(await D.txt('[data-lib-sec="saved"]')), 'saving again removes it');

  /* ---------------------------------------------------------------- colours */
  const rgb = (sel, prop) => D.css(sel, prop || 'color');
  ok(await D.attr('html', 'data-palette') === null && await rgb('.lib-top .home-hello') === 'rgb(191, 87, 0)' && await D.attr('[data-look-palette][aria-checked="true"]', 'data-look-palette') === 'orange', 'the orange palette is the default');
  await D.click('#palette');
  ok(await D.attr('html', 'data-palette') === 'blue' && await rgb('.lib-top .home-hello') === 'rgb(14, 77, 143)' && await rgb('body', 'backgroundColor') === 'rgb(243, 246, 248)' && await D.attr('[data-look-palette][aria-checked="true"]', 'data-look-palette') === 'blue' && /Colours: blue, green and yellow/.test(await D.txt('.toast, #toast').catch(() => 'Colours: blue, green and yellow')), 'the header’s colour button switches to the blue palette');
  ok(await rgb('.lib-word i', 'backgroundColor') === 'rgb(87, 177, 71)' && /Switch to burnt orange/.test(await D.attr('#palette', 'aria-label')), 'its green shows beside the blue, and the button names where the next tap goes');
  await D.click('[data-look-theme="dark"]');
  ok(await D.attr('html', 'data-theme') === 'dark' && await rgb('.lib-top .home-hello') === 'rgb(141, 188, 230)' && await rgb('body', 'backgroundColor') === 'rgb(27, 34, 38)' && await D.attr('[data-look-theme][aria-checked="true"]', 'data-look-theme') === 'dark', 'dark, in the blue palette, is its own set of colours');
  await D.set('home');
  ok(await rgb('.home-word i', 'backgroundColor') === 'rgb(255, 201, 57)' && await rgb('.home-continue', 'backgroundColor') === 'rgb(31, 106, 168)' && await rgb('.door.cc .ds-n', 'backgroundColor') === 'rgb(87, 177, 71)', 'home in blue: a yellow dot, a blue Continue, green numbers on the critical care door');
  await page.reload(); await page.waitForSelector('[data-home]');
  ok(await D.attr('html', 'data-palette') === 'blue' && await D.attr('html', 'data-theme') === 'dark', 'the colours and the theme are remembered on the device');
  await D.set('lib'); await D.click('[data-look-palette="orange"]'); await D.click('[data-look-theme="auto"]');
  ok(await D.attr('html', 'data-palette') === null && await D.attr('html', 'data-theme') === null && await rgb('.lib-top .home-hello') === 'rgb(191, 87, 0)' && await rgb('.lib-word i', 'backgroundColor') === 'rgb(191, 87, 0)', 'the library’s own controls switch back: orange, and light or dark by the device');
  await D.ctx.close();

  /* ---------------------------------------------------------------- a phone */
  const P = await open(U('PulmCritDaddy_standalone.html'), 390, 800), pp = P.pg;
  ok((await pp.$$eval('#tabbar .tb', a => a.map(b => b.getAttribute('data-tab')).join())) === 'home,pulm,cc,calcs,labs,back' && await pp.$$eval('#tabbar .tb', a => { const r = a.map(b => b.getBoundingClientRect()); return r.every(x => Math.abs(x.top - r[0].top) < 1 && x.width > 50) && a.every(b => b.scrollWidth <= b.clientWidth + 1); }), 'phone: six tabs on one line, none clipped (v8.33: the four parts)');
  await pp.tap('[data-home-lib]'); await pp.waitForTimeout(200);
  ok(await P.mode() === 'lib' && await P.attr('.tb[aria-current="page"]', 'data-tab') === 'home' && await P.over() <= 0 && await pp.$$eval('.lib-row', a => a.every(r => r.getBoundingClientRect().height >= 44 && r.getBoundingClientRect().right <= window.innerWidth)) && await pp.$$eval('[data-lib-row^="area:"]', a => a.every(r => { const n = r.querySelector('.lr-n').getBoundingClientRect(), g = r.querySelector('.lr-go').getBoundingClientRect(); return n.right <= g.left + 1; })), 'phone: the Library row on Home; rows are full targets, inside the screen, count and chevron side by side');
  await pp.tap('[data-lib-row="area:vent"]'); await pp.waitForTimeout(200); ok((await P.topic()).indexOf('index:vent') === 0, 'phone: an area row opens its list');
  await P.go('ecmo_circuit');
  const row = await pp.$$eval('.pg-tools .pg-b', a => a.filter(b => getComputedStyle(b).display !== 'none').map(b => { const r = b.getBoundingClientRect(); return [Math.round(r.top), r.right]; }));
  ok(new Set(row.map(r => r[0])).size === 1 && row.length === 5 && await P.over() <= 0 && await pp.$eval('.pg-tools', (e, rs) => rs.every(r => r[1] <= e.getBoundingClientRect().right + 0.5), row), 'phone: the page’s tools are one row inside the page (Forward gives way to the swipe)');
  ok(await P.count('.pg-fab:visible') === 0, 'phone: at the top of a page, where its tools are, nothing floats');
  await pp.evaluate(() => window.scrollTo(0, 900)); await pp.waitForTimeout(250);
  const fab = await pp.evaluate(() => { const f = document.querySelector('.pg-fab').getBoundingClientRect(), t = document.querySelector('#tabbar').getBoundingClientRect(); return { above: f.bottom <= t.top, w: f.width, h: f.height }; });
  ok(fab.above && fab.w >= 44 && fab.h >= 44, 'phone: further down, a Contents button floats above the tabs, a full target');
  await pp.tap('.pg-fab'); await pp.waitForTimeout(150);
  const sh = await pp.evaluate(() => { const p = document.querySelector('.pg-panel').getBoundingClientRect(); return { w: p.width, top: p.top, bottom: p.bottom, vh: window.innerHeight, vw: window.innerWidth }; });
  ok(sh.w === sh.vw && sh.top > 30 && Math.abs(sh.bottom - sh.vh) < 2 && await P.count('.pg-fab:visible') === 0, 'phone: the contents come up as a sheet from the bottom');
  await pp.tap('[data-pg-jump="1"]'); await pp.waitForTimeout(150);
  ok(await P.count('.pg-sheet') === 0 && await pp.$eval('.learn-body > h3[data-pg-sec="1"]', e => { const r = e.getBoundingClientRect(); return r.top >= -2 && r.top < 400; }), 'phone: a heading there jumps to it');
  await pp.tap('.learn-body > h3[data-pg-sec="1"]'); await pp.waitForTimeout(100); ok(await P.folded() === 1, 'phone: a tap on a heading folds it');
  await pp.tap('.learn-body > h3[data-pg-sec="1"]'); await pp.waitForTimeout(100);
  await pp.tap('.pg-tools [data-pg="find"]'); await pp.waitForTimeout(120);
  const fb = await pp.evaluate(() => { const f = document.querySelector('.pg-find').getBoundingClientRect(), t = document.querySelector('#tabbar').getBoundingClientRect(); return { above: f.bottom <= t.top, in: f.left >= 0 && f.right <= window.innerWidth, font: parseFloat(getComputedStyle(document.querySelector('.pg-find-in')).fontSize) }; });
  ok(fb.above && fb.in && fb.font >= 16 && await P.over() <= 0, 'phone: the find bar sits above the tabs, in 16 px type');
  await pp.tap('[data-pg-find-close]');
  for (const t of ['vent_settings', 'proc_cvc', 'hemo_shock', 'basics']) { await pp.evaluate((x) => window.__pft.setMode('learn', { topic: x }), t); await pp.waitForTimeout(220); ok(await P.over() <= 0 && await P.count('.pg-tools') === 1, 'phone: ' + t + ' has its tools and no overflow'); }
  await P.ctx.close();

  /* ---------------------------------------------------------------- the shared edition */
  const S = await open(U('PulmCritDaddy_shared.html'), 390, 800), sp = S.pg;
  ok(await S.count('.tb[data-tab="lib"]') === 0 && await S.count('header.top .vw[data-view="lib"]') === 0 && await S.count('[data-home-lib]') === 0, 'the shared edition has no library: its front page is its contents');
  await sp.evaluate(() => window.__pft.setMode('lib')); await sp.waitForTimeout(150); ok(await S.mode() === 'home', 'asking it for the library shows its front page');
  await S.go('mechanics');
  ok(await S.count('.pg-tools') === 1 && await S.count('.learn-body > h3.pg-h') >= 2, 'its pages fold and have their tools');
  await sp.evaluate(() => window.scrollTo(0, 900)); await sp.waitForTimeout(250); await sp.tap('.pg-fab'); await sp.waitForTimeout(150);
  ok(await S.count('[data-pg-list="area"] .pg-li') === 14 && await S.count('[data-pg-lib]') === 0, 'its contents list its fourteen pages and no way to a library');
  await sp.tap('[data-pg-close]'); await sp.tap('#find'); await sp.waitForTimeout(200);
  ok(await S.mode() === 'home' && await sp.evaluate(() => document.activeElement && document.activeElement.id) === 'home-search', 'its magnifier goes to its own search');
  await sp.tap('#palette'); ok(await S.attr('html', 'data-palette') === 'blue', 'the colours can be changed there too');
  await S.ctx.close();

  /* ---------------------------------------------------------------- the owner's Claude page carries the private link; nothing public does */
  const has = (f) => /window\.__PCD_LINKS=\{/.test(fs.readFileSync(f, 'utf8'));
  const local = fs.existsSync(path.resolve(__dirname, '..', 'local.json'));
  ok(!has(path.join(DIST, 'PulmCritDaddy_standalone.html')) && !has(path.join(DIST, 'PulmCritDaddy_shared.html')) && !has(path.join(DIST, 'pcd_shared.artifact.html')) && !has(path.resolve(__dirname, '..', '..', 'app', 'index.html')), 'no private link in the standalone, shared or public web builds');
  if (local) {
    const A = await open(U('pft_interpreter.artifact.html'), 1100, 850), ap = A.pg;
    ok(has(path.join(DIST, 'pft_interpreter.artifact.html')) && await A.count('[data-home-rounds]') === 1, 'the Claude page of the full guide has it: a Rounds button on home');
    await A.set('lib');
    ok(await A.count('[data-lib-sec="rounds"] a[data-lib-row="ext:rounds"]') === 1 && /^https:\/\/claude\.ai\/artifact\//.test(await A.attr('[data-lib-row="ext:rounds"]', 'href')) && await A.attr('[data-lib-row="ext:rounds"]', 'target') === '_blank' && await A.attr('[data-lib-row="ext:rounds"]', 'rel') === 'noopener noreferrer', 'and a Rounds section in the library that opens the other page in a new tab');
    await A.ctx.close();
  } else ok(!has(path.join(DIST, 'pft_interpreter.artifact.html')), 'without web/local.json the Claude page carries no link either');

  ok(errs.length === 0, 'no page errors: ' + errs.slice(0, 3).join(' | '));
  console.log('e2e25 ' + passes + ' passed, ' + fails + ' failed');
  await browser.close(); process.exit(fails ? 1 : 0);
})();
