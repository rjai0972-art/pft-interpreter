// v8.25 in the browser: Rounds as a section. Where a page named by window.__PCD_ROUNDS is among the guide's own files it runs
// in a frame under the header (a slim strip replaces the header and tabs on a phone), is kept alive between visits, follows the
// guide's light or dark choice and is handed the runtime its Ask needs; where it is not there, nothing changes. The inner page
// here is a small stand-in written for the test. Served over a local server, since a page cannot look for its files on file://.
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const path = require('path'), fs = require('fs'), http = require('http');
const DIST = path.resolve(__dirname, '..', 'dist');
let fails = 0, passes = 0;
const ok = (c, m) => { if (c) passes++; else { fails++; console.log('FAIL:', m); } };
/* the stand-in keeps its colours the way Rounds does: variables on the root, a mode attribute, a palette written inline on the
   root at start and at every route, all inside a closure the host cannot call into */
const STUB = '<!DOCTYPE html><html><head><meta charset="utf-8"><title>Rounds stub</title><style>:root{--bg:#EEE2D5;--surface:#FBF8F3;--surface2:#E6D9CB;--ink:#2E241D;--mut:#5F4C3E;--rule:#D8C7B8;--rule2:#E4D7C9;--acc:#4F6B50;--acc-soft:#DCE4D6;--acc-ink:#FFFFFF;--sage:#8DA28B;--tan:#C8B1A0;--t0:#D9E2D3;--t1:#E8D3C4;--t2:#DFD1C3;--t3:#CFDACB}:root[data-theme="dark"]{--bg:#1F1814;--ink:#F1E7DB}body{background:var(--bg);color:var(--ink)}</style></head><body><h1>Inner page</h1><a href="#tools" id="go">tools</a> <button id="ask">ask</button> <button id="mode-dark">dark</button> <button id="mode-light">light</button> <button id="pal-ut">ut</button> <button id="pal-ohsu">ohsu</button> <button id="pal-sage">sage</button><p id="out"></p><script>(function(){"use strict";' +
  'var PALS={sage:["#4F6B50",null],ut:["#BF5700",{"--bg":"#FBFAF7","--ink":"#333F48","--sage":"#F8971F"}],ohsu:["#2F6FA8",{"--bg":"#F4F7FA","--ink":"#2B3033","--sage":"#56B146"}]},VARS=["--bg","--ink","--sage"];' +
  'var store={get:function(k,d){try{var v=localStorage.getItem("rounds2."+k);if(v!==null)return JSON.parse(v);}catch(e){}return d;},set:function(k,v){try{localStorage.setItem("rounds2."+k,JSON.stringify(v));}catch(e){}}};' +
  'function applyTheme(){var t=store.get("theme","auto"),r=document.documentElement,p=PALS[store.get("pal","sage")]||PALS.sage;if(t==="auto")r.removeAttribute("data-theme");else r.setAttribute("data-theme",t);r.style.setProperty("--acc",p[0]);VARS.forEach(function(k){if(p[1]&&p[1][k])r.style.setProperty(k,p[1][k]);else r.style.removeProperty(k);});}' +
  'window.addEventListener("hashchange",applyTheme);applyTheme();window.__born=String(Math.random());' +
  '[["mode-dark","theme","dark"],["mode-light","theme","light"],["pal-ut","pal","ut"],["pal-ohsu","pal","ohsu"],["pal-sage","pal","sage"]].forEach(function(x){document.getElementById(x[0]).onclick=function(){store.set(x[1],x[2]);applyTheme();};});' +
  'document.getElementById("ask").onclick=async function(){var s=(window.claude&&window.claude.use)?await window.claude.use("sample"):null;document.getElementById("out").textContent=s?"has sample":"no sample";};})();</script></body></html>';
const inject = (html, js) => { const a = '<div class="app">'; if (html.indexOf(a) < 0) throw new Error('no app mark'); return html.replace(a, '<script>' + js + '</script>\n' + a); };
const full = fs.readFileSync(path.join(DIST, 'PulmCritDaddy_standalone.html'), 'utf8'), shared = fs.readFileSync(path.join(DIST, 'PulmCritDaddy_shared.html'), 'utf8');
const PAGES = {
  '/': inject(full, 'window.__PCD_ROUNDS={"embed":"rounds/index.html"};window.__PCD_LINKS={"rounds":"https://claude.ai/artifact/example"};'),
  '/plain.html': full,
  '/missing.html': inject(full, 'window.__PCD_ROUNDS={"embed":"nothere/index.html"};'),
  '/missing-link.html': inject(full, 'window.__PCD_ROUNDS={"embed":"nothere/index.html"};window.__PCD_LINKS={"rounds":"https://claude.ai/artifact/example"};'),
  '/shared.html': inject(shared, 'window.__PCD_ROUNDS={"embed":"rounds/index.html"};'),
  '/rounds/index.html': STUB };
/* v8.31: the page built for the website (app/index.html), once with Rounds beside it and once without */
const site = fs.readFileSync(path.resolve(__dirname, '..', '..', 'app', 'index.html'), 'utf8');
PAGES['/site/'] = site; PAGES['/site/rounds/index.html'] = STUB; PAGES['/bare/'] = site;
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
    ok(await D.all('[data-home-parts] [data-home-way]', 'data-home-way') === 'calcs,labs,rounds,lib' && await D.attr('[data-home-parts]', 'data-home-parts') === '5' && await page.$eval('[data-home-way="rounds"]', e => e.getAttribute('role') + ':' + e.getAttribute('data-home-rounds')) === 'link:in', 'home: Rounds is the fifth door, before the library (v8.36), and it opens inside the guide');
    ok(await page.$$eval('[data-home-parts] > [data-door]', a => { const r = a.map(e => e.getBoundingClientRect()); return r.length === 6 && r.every(x => Math.abs(x.width - r[0].width) < 2) && Math.abs(r[0].top - r[1].top) < 1 && Math.abs(r[2].top - r[3].top) < 1 && Math.abs(r[4].top - r[5].top) < 1 && r[4].top > r[2].bottom; }) && await D.over() <= 0, 'six doors of one width, two to a row: Rounds sits beside the library');
    ok(await D.all('header.top .vw', 'data-view') === 'home,pulm,cc,calcs,labs,lib,rounds' && await D.box('header.top').then(b => b.h < 70), 'the header gains Rounds and stays one row');
    await D.click('[data-home-way="rounds"]'); await page.waitForSelector('[data-rounds-loaded]');
    ok(await D.mode() === 'rounds' && await D.all('header.top .vw[aria-current="page"]', 'data-view') === 'rounds' && await D.disp('main') === 'none' && await D.disp('#rounds-host') !== 'none', 'Rounds opens as a section: its view is lit, the guide\'s own page gives way');
    { const hd = await D.box('header.top'), fr = await D.box('.rounds-frame'), vh = await page.evaluate(() => window.innerHeight); ok(Math.abs(fr.t - hd.b) <= 1 && Math.abs(fr.b - vh) <= 1 && fr.w === 1280 && await D.disp('.rounds-strip') === 'none' && await D.over() <= 0, 'the frame fills the window under the header (' + fr.t + ' to ' + fr.b + ')'); }
    const inner = D.inner();
    ok(inner && await inner.title() === 'Rounds stub' && /\/rounds\/index\.html$/.test(inner.url()), 'the inner page is the guide\'s own file');
    ok(await inner.evaluate(() => localStorage.getItem('rounds2.theme')) === '"auto"' && await inner.evaluate(() => document.documentElement.getAttribute('data-theme')) === null, 'no theme chosen in the guide: Rounds follows the system');
    await D.click('#theme');
    { const top = await page.evaluate(() => document.documentElement.getAttribute('data-theme')); ok((top === 'dark' || top === 'light') && await inner.evaluate(() => localStorage.getItem('rounds2.theme')) === JSON.stringify(top) && await inner.evaluate(() => document.documentElement.getAttribute('data-theme')) === top, 'the guide\'s light or dark choice reaches Rounds at once (' + top + ')'); }
    await D.click('#theme');
    /* ---- one colour scheme (v8.28) */
    const same = () => page.evaluate(() => { const f = document.querySelector('.rounds-frame'), w = f.contentWindow, ic = w.getComputedStyle(w.document.documentElement), oc = getComputedStyle(document.documentElement), g = (c, k) => c.getPropertyValue(k).trim().toLowerCase();
      const pairs = [['--bg', '--bg'], ['--surface', '--surface'], ['--surface2', '--surface-2'], ['--ink', '--ink'], ['--mut', '--ink-2'], ['--rule', '--line-strong'], ['--rule2', '--line'], ['--acc', '--accent'], ['--acc-ink', '--accent-ink'], ['--acc-soft', '--accent-soft'], ['--t0', '--tint-a'], ['--t1', '--tint-b']];
      return { all: pairs.every(x => g(ic, x[0]) === g(oc, x[1]) && g(ic, x[0]) !== ''), body: w.getComputedStyle(w.document.body).backgroundColor === getComputedStyle(document.body).backgroundColor, sage: g(ic, '--sage'), brand2: g(oc, '--brand-2'), pal: w.localStorage.getItem('rounds2.pal'), theme: w.localStorage.getItem('rounds2.theme'), attr: w.document.documentElement.getAttribute('data-theme'), skin: f.getAttribute('data-rounds-skin'), sheet: !!w.document.getElementById('pcd-skin'), app: (document.documentElement.getAttribute('data-theme') || '') + '/' + (document.documentElement.getAttribute('data-palette') || 'orange') }; });
    { const c = await same(); ok(c.sheet && c.all && c.body && c.pal === '"ut"' && c.sage === '#f8971f' && /^orange:/.test(c.skin), 'Rounds wears the guide\'s colours: its ground, surfaces, ink, rules, accent and tints are the guide\'s own values, on the matching palette of its own'); }
    await D.click('#palette'); await page.waitForTimeout(150);
    { const c = await same(); ok(c.app.split('/')[1] === 'blue' && c.all && c.body && c.pal === '"ohsu"' && c.sage === c.brand2 && c.brand2 !== '' && /^blue:/.test(c.skin), 'the guide\'s other palette reaches Rounds at once, second colour included'); }
    await D.click('#theme'); await page.waitForTimeout(150);
    { const c = await same(), t = c.app.split('/')[0]; ok((t === 'dark' || t === 'light') && c.all && c.body && c.theme === JSON.stringify(t) && c.attr === t, 'and so does light or dark, though Rounds\' own switch is private to it (' + t + ')'); }
    await inner.click('#go'); await page.waitForTimeout(150);
    { const c = await same(); ok(await inner.evaluate(() => location.hash) === '#tools' && await inner.evaluate(() => document.documentElement.style.getPropertyValue('--bg')) === '#F4F7FA' && c.all && c.body, 'a route inside Rounds rewrites its own palette on its root, and the guide\'s colours still hold'); }
    // Rounds' own appearance controls drive the guide where they map onto it
    await inner.click('#mode-light'); await page.waitForTimeout(200);
    { const c = await same(); ok(c.app.split('/')[0] === 'light' && c.attr === 'light' && c.all, 'choosing light inside Rounds turns the whole guide light'); }
    await inner.click('#mode-dark'); await page.waitForTimeout(200);
    { const c = await same(); ok(c.app.split('/')[0] === 'dark' && c.all && await page.evaluate(() => { try { return JSON.stringify(localStorage.getItem('pft.theme.v1') || '').indexOf('dark') >= 0; } catch (e) { return true; } }), 'and dark turns it dark, and the guide remembers it'); }
    await inner.click('#pal-ut'); await page.waitForTimeout(200);
    { const c = await same(); ok(c.app.split('/')[1] === 'orange' && c.pal === '"ut"' && c.all && /^orange:dark/.test(c.skin), 'choosing the matching palette inside Rounds changes the guide\'s palette'); }
    await inner.click('#pal-sage'); await page.waitForTimeout(200);
    { const c = await same(); ok(c.app.split('/')[1] === 'orange' && c.pal === '"ut"' && c.all && c.body, 'a palette the guide does not have snaps back: the two stay the same'); }
    await D.click('#theme'); await page.waitForTimeout(150);
    await inner.click('#ask'); await page.waitForTimeout(150); ok(await inner.evaluate(() => window.claude === window.parent.claude) && await inner.$eval('#out', e => e.textContent) === 'has sample', 'the inner page is handed the runtime its Ask needs');
    ok(await inner.evaluate(() => location.hash) === '#tools' && await page.evaluate(() => location.hash) === '', 'Rounds moves inside its frame; the guide\'s own address is untouched');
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
    ok(await pp.$$eval('[data-home-parts] > [data-door]', a => { const r = a.map(e => e.getBoundingClientRect()); return r.length === 6 && new Set(r.map(x => Math.round(x.top))).size === 6 && r.every(x => x.right <= window.innerWidth && x.width > 300); }) && await P.over() <= 0, 'phone home: the six doors are stacked, each the width of the screen');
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
    ok(seen.filter(p => p === '/nothere/index.html').length === 1 && !(await M.pg.evaluate(() => document.documentElement.hasAttribute('data-rounds'))) && await M.count('[data-home-way="rounds"], header.top .vw[data-view="rounds"], [data-lib-sec="rounds"]') === 0 && await M.attr('[data-home-parts]', 'data-home-parts') === '4', 'no Rounds page among the files: no way in is offered');
    await M.set('rounds'); ok(await M.count('#rounds-host') === 0 && /not part of this copy/.test(await M.txt('[data-rounds-off]')) && await M.disp('main') !== 'none', 'and asking for it says so plainly'); await M.ctx.close();
    const L = await open('/missing-link.html', 1280, 900);
    ok(await L.pg.$eval('[data-home-way="rounds"]', e => e.tagName + ':' + e.target + ':' + e.getAttribute('data-home-rounds') + ':' + e.href) === 'A:_blank:1:https://claude.ai/artifact/example' && await L.count('header.top .vw[data-view="rounds"]') === 0, 'with only a link, the tile opens Rounds on its own page, as before');
    await L.set('lib'); ok(await L.pg.$eval('[data-lib-row="ext:rounds"]', e => e.tagName) === 'A' && await L.count('[data-lib-row="rounds:open"]') === 0, 'and so does the library row'); await L.ctx.close();
    const before = seen.length;
    const C = await open('/plain.html', 1280, 900);
    ok(seen.slice(before).every(p => p === '/plain.html' || !/rounds|nothere/.test(p)) && await C.count('[data-home-way="rounds"], [data-home-rounds], header.top .vw[data-view="rounds"]') === 0 && await C.all('[data-home-way]', 'data-home-way') === 'calcs,labs,lib', 'a page without the setting does not look for Rounds and offers none');
    await C.set('rounds'); ok(/not part of this copy/.test(await C.txt('[data-rounds-off]')), 'sent there anyway, it says Rounds is not in this copy'); await C.ctx.close();
    const b2 = seen.length;
    const S = await open('/shared.html', 1280, 900);
    ok(seen.slice(b2).every(p => !/rounds/.test(p)) && await S.count('[data-home-way], header.top .vw[data-view="rounds"], #rounds-host') === 0, 'the shared edition never looks for it');
    await S.set('rounds'); ok(await S.mode() === 'home', 'and cannot be sent there'); await S.ctx.close();
    /* v8.31: the website's page looks for Rounds beside it */
    ok(/window\.__PCD_ROUNDS=\{"embed":"rounds\/index\.html"\}/.test(site) && !/__PCD_LINKS\s*=|claude\.ai\/artifact\//.test(site), 'the page built for the website looks for rounds/index.html beside it, and carries no private link');
    const b3 = seen.length, W = await open('/site/', 1280, 900);
    await W.pg.waitForSelector('[data-home-way="rounds"]');
    ok(seen.slice(b3).indexOf('/site/rounds/index.html') >= 0 && await W.all('[data-home-way]', 'data-home-way') === 'calcs,labs,rounds,lib' && await W.count('header.top .vw[data-view="rounds"]') === 1, 'on the website, with Rounds beside the page: a fourth tile and a view in the header');
    await W.click('[data-home-way="rounds"]'); await W.pg.waitForSelector('[data-rounds-loaded]');
    ok(await W.mode() === 'rounds' && /Rounds stub/.test(await W.inner().title()) && await W.inner().evaluate(() => typeof window.claude) === 'undefined' && await W.over() <= 0, 'it opens as a section; outside Claude there is no runtime to hand in, and Rounds is left to say so itself');
    await W.ctx.close();
    /* the Rounds page itself is written elsewhere and placed whole at app/rounds/index.html; where it is there, it is checked for what must not go out with it */
    { const rf = path.resolve(__dirname, '..', '..', 'app', 'rounds', 'index.html'), pk = JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', '..', 'package.json'), 'utf8'));
      ok((pk.build.files || []).indexOf('!app/rounds/**') >= 0, 'the desktop app is packed without the Rounds page, which it does not show');
      if (fs.existsSync(rf)) { const r = fs.readFileSync(rf, 'utf8');
        ok(/<title>Rounds<\/title>/.test(r.slice(0, 4000)) && r.length > 100000 && r.length < 40e6, 'the Rounds page on the website is a Rounds page of a size the site can serve (' + (r.length / 1e6).toFixed(1) + ' MB)');
        ok(!/claude\.ai\/artifact\/|anthropic\.com|\/home\/claude|\/mnt\/user-data/.test(r) && !/data:image\//.test(r), 'and carries no private link, no workspace path and no embedded picture'); } }
    const b4 = seen.length, N = await open('/bare/', 1280, 900);
    await N.pg.waitForTimeout(600);
    ok(seen.slice(b4).indexOf('/bare/rounds/index.html') >= 0 && await N.count('[data-home-way="rounds"], header.top .vw[data-view="rounds"]') === 0 && await N.all('[data-home-way]', 'data-home-way') === 'calcs,labs,lib', 'on the website with no Rounds beside the page, it looks once and nothing changes');
    await N.ctx.close();
    ok(errs.length === 0, 'no console errors: ' + errs.slice(0, 3).join(' | '));
  } catch (e) { fails++; console.error(e); }
  await browser.close(); srv.close();
  console.log('e2e28: ' + passes + ' passed, ' + fails + ' failed'); process.exit(fails ? 1 : 0);
});
