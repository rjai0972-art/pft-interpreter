// v8.25 in the browser: Rounds as a section. Where a page named by window.__PCD_ROUNDS is among the guide's own files it runs
// in a frame under the header (a slim strip replaces the header and tabs on a phone), is kept alive between visits, follows the
// guide's light or dark choice and is handed the runtime its Ask needs; where it is not there, nothing changes. The inner page
// here is a small stand-in written for the test. Served over a local server, since a page cannot look for its files on file://.
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const path = require('path'), fs = require('fs'), http = require('http');
const DIST = path.resolve(__dirname, '..', 'dist');
let fails = 0, passes = 0;
const ok = (c, m) => { if (c) passes++; else { fails++; console.log('FAIL:', m); } };
const STUB = '<!DOCTYPE html><html><head><meta charset="utf-8"><title>Rounds stub</title></head><body><h1>Inner page</h1><a href="#tools" id="go">tools</a> <button id="ask">ask</button><p id="out"></p><script>' +
  'function applyTheme(){var t="auto";try{t=JSON.parse(localStorage.getItem("rounds2.theme")||"\\"auto\\"");}catch(e){}if(t==="auto")document.documentElement.removeAttribute("data-theme");else document.documentElement.setAttribute("data-theme",t);}' +
  'applyTheme();window.__born=String(Math.random());document.getElementById("ask").onclick=async function(){var s=(window.claude&&window.claude.use)?await window.claude.use("sample"):null;document.getElementById("out").textContent=s?"has sample":"no sample";};</script></body></html>';
const inject = (html, js) => { const a = '<div class="app">'; if (html.indexOf(a) < 0) throw new Error('no app mark'); return html.replace(a, '<script>' + js + '</script>\n' + a); };
const full = fs.readFileSync(path.join(DIST, 'PulmCritDaddy_standalone.html'), 'utf8'), shared = fs.readFileSync(path.join(DIST, 'PulmCritDaddy_shared.html'), 'utf8');
const PAGES = {
  '/': inject(full, 'window.__PCD_ROUNDS={"embed":"rounds/index.html"};window.__PCD_LINKS={"rounds":"https://claude.ai/artifact/example"};'),
  '/plain.html': full,
  '/missing.html': inject(full, 'window.__PCD_ROUNDS={"embed":"nothere/index.html"};'),
  '/missing-link.html': inject(full, 'window.__PCD_ROUNDS={"embed":"nothere/index.html"};window.__PCD_LINKS={"rounds":"https://claude.ai/artifact/example"};'),
  '/shared.html': inject(shared, 'window.__PCD_ROUNDS={"embed":"rounds/index.html"};'),
  '/rounds/index.html': STUB };
const seen = [];
const srv = http.createServer((q, r) => { const p = q.url.split('?')[0].split('#')[0]; seen.push(p); if (PAGES[p] == null) { r.writeHead(404, { 'content-type': 'text/plain' }); r.end('not found'); return; } r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end(PAGES[p]); });
const mk = (pg) => ({ txt: (sel) => pg.$eval(sel, e => e.textContent), count: (sel) => pg.locator(sel).count(), attr: (sel, a) => pg.getAttribute(sel, a),
  all: (sel, a) => pg.$$eval(sel, (els, a) => els.map(e => a ? e.getAttribute(a) : e.textContent).join(), a || null),
  over: () => pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
  mode: () => pg.evaluate(() => document.documentElement.getAttribute('data-mode')),
  set: async (m, o) => { await pg.evaluate((a) => window.__pft.setMode(a[0], a[1] || {}), [m, o]); await pg.waitForTimeout(180); },
  click: async (sel) => { await pg.click(sel); await pg.waitForTimeout(140); },
  disp: (sel) => pg.$eval(sel, e => getComputedStyle(e).display),
  box: (sel) => pg.$eval(sel, e => { const r = e.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) }; }),
  inner: () => pg.frame({ name: 'pcd-rounds' }) });

srv.listen(0, '127.0.0.1', async () => {
  const BASE = 'http://127.0.0.1:' + srv.address().port, errs = [];
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const open = async (url, w, h, before) => { const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 500 }), pg = await ctx.newPage();
    pg.on('pageerror', e => errs.push(String(e))); pg.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errs.push(m.text()); });
    if (before) await pg.addInitScript(before);
    await pg.goto(BASE + url); await pg.waitForSelector('[data-home]'); await pg.waitForTimeout(500); return Object.assign({ pg: pg, ctx: ctx }, mk(pg)); };
  try {
    /* ---------------------------------------------------------------- desktop, the page is there */
    const D = await open('/', 1280, 900, () => { if (window.top === window) window.claude = { use: async (n) => (n === 'sample' ? function sample() {} : null) }; }), page = D.pg;
    ok(await page.evaluate(() => document.documentElement.hasAttribute('data-rounds')) && seen.filter(p => p === '/rounds/index.html').length === 1, 'the guide looks once for the Rounds page among its files, and finds it');
    ok(await D.all('[data-home-ways] [data-home-way]', 'data-home-way') === 'lib,labs,calcs,rounds' && await D.attr('[data-home-ways]', 'data-home-ways') === '4' && await page.$eval('[data-home-way="rounds"]', e => e.tagName + ':' + e.getAttribute('data-home-rounds')) === 'BUTTON:in', 'home: Rounds is the fourth way in, and it opens inside the guide');
    ok(await page.$$eval('[data-home-way]', a => { const r = a.map(e => e.getBoundingClientRect()); return r.every(x => Math.abs(x.top - r[0].top) < 1 && Math.abs(x.width - r[0].width) < 2); }) && await D.over() <= 0, 'four equal tiles on one line');
    ok(await D.all('header.top .vw', 'data-view') === 'home,pulm,cc,lib,labs,calcs,rounds' && await D.box('header.top').then(b => b.h < 70), 'the header gains Rounds and stays one row');
    await D.click('[data-home-way="rounds"]'); await page.waitForSelector('[data-rounds-loaded]');
    ok(await D.mode() === 'rounds' && await D.all('header.top .vw[aria-current="page"]', 'data-view') === 'rounds' && await D.disp('main') === 'none' && await D.disp('#rounds-host') !== 'none', 'Rounds opens as a section: its view is lit, the guide\'s own page gives way');
    { const hd = await D.box('header.top'), fr = await D.box('.rounds-frame'), vh = await page.evaluate(() => window.innerHeight); ok(Math.abs(fr.t - hd.b) <= 1 && Math.abs(fr.b - vh) <= 1 && fr.w === 1280 && await D.disp('.rounds-strip') === 'none' && await D.over() <= 0, 'the frame fills the window under the header (' + fr.t + ' to ' + fr.b + ')'); }
    const inner = D.inner();
    ok(inner && await inner.title() === 'Rounds stub' && /\/rounds\/index\.html$/.test(inner.url()), 'the inner page is the guide\'s own file');
    ok(await inner.evaluate(() => localStorage.getItem('rounds2.theme')) === '"auto"' && await inner.evaluate(() => document.documentElement.getAttribute('data-theme')) === null, 'no theme chosen in the guide: Rounds follows the system');
    await D.click('#theme');
    { const top = await page.evaluate(() => document.documentElement.getAttribute('data-theme')); ok((top === 'dark' || top === 'light') && await inner.evaluate(() => localStorage.getItem('rounds2.theme')) === JSON.stringify(top) && await inner.evaluate(() => document.documentElement.getAttribute('data-theme')) === top, 'the guide\'s light or dark choice reaches Rounds at once (' + top + ')'); }
    await D.click('#theme');
    await inner.click('#ask'); await page.waitForTimeout(150); ok(await inner.evaluate(() => window.claude === window.parent.claude) && await inner.$eval('#out', e => e.textContent) === 'has sample', 'the inner page is handed the runtime its Ask needs');
    await inner.click('#go'); await page.waitForTimeout(120); ok(await inner.evaluate(() => location.hash) === '#tools' && await page.evaluate(() => location.hash) === '', 'Rounds moves inside its frame; the guide\'s own address is untouched');
    const born = await inner.evaluate(() => window.__born);
    await D.click('header.top .vw[data-view="labs"]'); ok(await D.mode() === 'labs' && await D.disp('#rounds-host') === 'none' && await D.disp('main') !== 'none', 'another section hides it');
    ok(await D.attr('#back', 'title') === 'Back to Rounds', 'and Back names it');
    await D.click('#back'); await page.waitForTimeout(250);
    ok(await D.mode() === 'rounds' && await D.inner().evaluate(() => window.__born) === born && await D.inner().evaluate(() => location.hash) === '#tools' && await D.count('.rounds-frame') === 1, 'coming back finds Rounds where it was left: the frame is kept, not reloaded');
    await D.set('lib'); ok(await D.count('[data-lib-sec="rounds"] [data-lib-row="rounds:open"]') === 1 && await page.$eval('[data-lib-row="ext:rounds"]', e => e.tagName + ':' + e.target) === 'A:_blank', 'the library has Rounds as a row, and the link to its own page under it');
    await D.click('[data-lib-row="rounds:open"]'); ok(await D.mode() === 'rounds', 'the row opens the section');
    await D.click('#back'); await page.waitForTimeout(700); ok(await D.mode() === 'lib', 'Back from Rounds returns to the library');
    await D.set('rounds'); await page.setViewportSize({ width: 800, height: 700 }); await page.waitForTimeout(200);
    { const hd = await D.box('header.top'), fr = await D.box('.rounds-frame'); ok(Math.abs(fr.t - hd.b) <= 1 && fr.b === 700 && await D.over() <= 0, 'a narrower window: the frame still starts where the header ends (' + hd.b + ')'); }
    await D.ctx.close();

    /* ---------------------------------------------------------------- phone */
    const P = await open('/', 390, 844), pp = P.pg;
    ok(await pp.$$eval('[data-home-way]', a => { const r = a.map(e => e.getBoundingClientRect()); return new Set(r.map(x => Math.round(x.top))).size === 2 && r.every(x => x.right <= window.innerWidth && x.width > 150); }) && await P.over() <= 0, 'phone home: the four ways in sit two to a row');
    await pp.tap('[data-home-way="rounds"]'); await pp.waitForSelector('[data-rounds-loaded]');
    ok(await P.mode() === 'rounds' && await P.disp('header.top') === 'none' && await P.disp('#tabbar') === 'none' && await P.disp('.rounds-strip') !== 'none', 'phone: Rounds takes the screen; a slim strip replaces the guide\'s header and tabs');
    { const st = await P.box('.rounds-strip'), fr = await P.box('.rounds-frame'); ok(st.t === 0 && st.h >= 36 && st.h <= 48 && Math.abs(fr.t - st.b) <= 1 && fr.b === 844 && fr.w === 390 && await P.over() <= 0, 'the strip is one line and the frame has the rest (' + st.h + ' px, then ' + fr.t + ' to ' + fr.b + ')'); }
    ok(/PulmCrit Daddy/.test(await P.txt('[data-rounds-back]')) && await P.txt('.rounds-name') === 'Rounds' && await pp.$eval('[data-rounds-own]', e => e.href) === 'https://claude.ai/artifact/example' && await pp.$eval('[data-rounds-back]', e => e.getBoundingClientRect().height) >= 36, 'the strip: the way back, the name, and the link to Rounds on its own');
    await pp.tap('[data-rounds-back]'); await pp.waitForTimeout(250);
    ok(await P.mode() === 'home' && await P.disp('header.top') !== 'none' && await P.disp('#tabbar') !== 'none' && await P.disp('#rounds-host') === 'none', 'the way back returns to the guide, header and tabs with it');
    await P.set('lib'); await pp.tap('[data-lib-row="rounds:open"]'); await pp.waitForTimeout(200); await pp.tap('[data-rounds-back]'); await pp.waitForTimeout(250); ok(await P.mode() === 'lib', 'and to wherever Rounds was opened from');
    await P.ctx.close();

    /* ---------------------------------------------------------------- the page is not there */
    const M = await open('/missing.html', 1280, 900);
    ok(seen.filter(p => p === '/nothere/index.html').length === 1 && !(await M.pg.evaluate(() => document.documentElement.hasAttribute('data-rounds'))) && await M.count('[data-home-way="rounds"], header.top .vw[data-view="rounds"], [data-lib-sec="rounds"]') === 0 && await M.attr('[data-home-ways]', 'data-home-ways') === '3', 'no Rounds page among the files: no way in is offered');
    await M.set('rounds'); ok(await M.count('#rounds-host') === 0 && /not part of this copy/.test(await M.txt('[data-rounds-off]')) && await M.disp('main') !== 'none', 'and asking for it says so plainly'); await M.ctx.close();
    const L = await open('/missing-link.html', 1280, 900);
    ok(await L.pg.$eval('[data-home-way="rounds"]', e => e.tagName + ':' + e.target + ':' + e.getAttribute('data-home-rounds') + ':' + e.href) === 'A:_blank:1:https://claude.ai/artifact/example' && await L.count('header.top .vw[data-view="rounds"]') === 0, 'with only a link, the tile opens Rounds on its own page, as before');
    await L.set('lib'); ok(await L.pg.$eval('[data-lib-row="ext:rounds"]', e => e.tagName) === 'A' && await L.count('[data-lib-row="rounds:open"]') === 0, 'and so does the library row'); await L.ctx.close();
    const before = seen.length;
    const C = await open('/plain.html', 1280, 900);
    ok(seen.slice(before).every(p => p === '/plain.html' || !/rounds|nothere/.test(p)) && await C.count('[data-home-way="rounds"], [data-home-rounds], header.top .vw[data-view="rounds"]') === 0 && await C.all('[data-home-way]', 'data-home-way') === 'lib,labs,calcs', 'the public build does not look for Rounds and offers none');
    await C.set('rounds'); ok(/not part of this copy/.test(await C.txt('[data-rounds-off]')), 'sent there anyway, it says Rounds is not in this copy'); await C.ctx.close();
    const b2 = seen.length;
    const S = await open('/shared.html', 1280, 900);
    ok(seen.slice(b2).every(p => !/rounds/.test(p)) && await S.count('[data-home-way], header.top .vw[data-view="rounds"], #rounds-host') === 0, 'the shared edition never looks for it');
    await S.set('rounds'); ok(await S.mode() === 'home', 'and cannot be sent there'); await S.ctx.close();
    ok(errs.length === 0, 'no console errors: ' + errs.slice(0, 3).join(' | '));
  } catch (e) { fails++; console.error(e); }
  await browser.close(); srv.close();
  console.log('e2e28: ' + passes + ' passed, ' + fails + ' failed'); process.exit(fails ? 1 : 0);
});
