// v8.20 in the browser: the shared edition. The same guide cut down to lung anatomy, respiratory physiology and the bronchial
// tree navigator, at its own link: its front page, header and tabs; every page it holds, with the same words and figures as
// in the full guide and the same colours; nothing else reachable (the sides, the interpreter, the case bank, other pages,
// search, the glossary's links); the two ways it is chosen (a published file, ?edition=shared); a phone. Only failures print.
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const path = require('path'), fs = require('fs');
const DIST = path.resolve(__dirname, '..', 'dist'), FULL = 'file://' + path.join(DIST, 'PulmCritDaddy_standalone.html'), SHARED = 'file://' + path.join(DIST, 'PulmCritDaddy_shared.html');
const APP = path.resolve(__dirname, '..', '..', 'app');
let fails = 0, passes = 0;
const ok = (c, m) => { if (c) passes++; else { fails++; console.log('FAIL:', m); } };
const PARTS = [['anatomy', ['lunganat', 'histo', 'airway', 'ct', 'stations']], ['physiology', ['mechanics', 'airflow', 'ventilation', 'diffusion', 'vq', 'transport', 'control', 'heartlung']], ['navigator', ['tree']]];
const IDS = PARTS.reduce((a, p) => a.concat(p[1]), []);
const mk = (pg) => ({ txt: (sel) => pg.$eval(sel, e => e.textContent), count: (sel) => pg.locator(sel).count(), attr: (sel, a) => pg.getAttribute(sel, a),
  over: () => pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
  go: async (t) => { await pg.evaluate((x) => window.__pft.setMode('learn', { topic: x }), t); await pg.waitForSelector('.learn-body[data-topic="' + t + '"]'); await pg.waitForTimeout(160); },
  home: async () => { await pg.evaluate(() => window.__pft.setMode('home')); await pg.waitForSelector('[data-home]'); await pg.waitForTimeout(60); },
  click: async (sel) => { await pg.click(sel); await pg.waitForTimeout(90); },
  topic: () => pg.evaluate(() => { const a = document.querySelector('.learn-body'); return a ? a.getAttribute('data-topic') : document.querySelector('[data-home]') ? 'home' : '?'; }),
  /* the words and figures of a page, without the parts that say where it sits (crumbs, the two navigation bars) */
  body: () => pg.evaluate(() => { const a = document.querySelector('.learn-body').cloneNode(true); a.querySelectorAll('.crumbs, .flow, .nav').forEach(x => x.remove());
    const src = document.querySelector('.learn-body'); return { text: a.textContent.replace(/\s+/g, ' ').trim(), figs: src.querySelectorAll('figure').length, svgs: src.querySelectorAll('figure svg').length, canvases: src.querySelectorAll('canvas').length, terms: src.querySelectorAll('.gt').length, h3: src.querySelectorAll('h3').length }; }),
  tokens: () => pg.evaluate(() => { const cs = getComputedStyle(document.documentElement), o = {}; ['--bg', '--surface', '--ink', '--ink-2', '--muted', '--line', '--line-strong', '--accent', '--accent-soft', '--brand', '--brand-ink', '--tint-a', '--tint-b', '--c-sev', '--c-mod', '--c-sev-bg', '--c-mod-bg'].forEach(k => { o[k] = cs.getPropertyValue(k).trim(); });
    o.body = getComputedStyle(document.body).backgroundColor; o.font = getComputedStyle(document.body).fontFamily; return o; }) });
(async () => {
  const browser = await chromium.launch(); const errs = [];
  const open = async (url, o) => { const ctx = await browser.newContext(Object.assign({ viewport: { width: 1380, height: 1000 }, colorScheme: 'light' }, o || {})); const pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(url.split('/').pop() + ': ' + e.message)); await pg.goto(url); await pg.waitForSelector('[data-home]'); return { ctx: ctx, pg: pg, D: mk(pg) }; };

  // ================================================================ the front page
  const S = await open(SHARED), page = S.pg, D = S.D;
  ok(await D.attr('html', 'data-edition') === 'shared' && await page.title() === 'PulmCrit Daddy Shared' && JSON.stringify((await page.evaluate(() => window.__pft.edition)).steps) === JSON.stringify(PARTS.map(p => ({ key: p[0], ids: p[1] }))), 'the published file is the shared edition: its own title, three parts, fourteen pages');
  ok((await page.$$eval('header.top .vw', a => a.map(b => b.getAttribute('data-view') + ':' + b.textContent).join())) === 'home:Home,ed:anatomy:Anatomy,ed:physiology:Physiology,ed:navigator:Navigator' && await D.attr('header.top .vw[aria-current]', 'data-view') === 'home' && await D.count('.vw[data-view="pulm"], .vw[data-view="cc"], .tb[data-tab="pulm"], .tb[data-tab="cc"]') === 0, 'the header names Home and the three parts; the two sides are gone');
  ok(await page.$eval('#new-case', e => getComputedStyle(e).display === 'none') && await D.count('#find') === 1 && await D.count('#theme') === 1 && await D.count('#back') === 1 && /^Shared edition · lung anatomy, physiology and the bronchoscopy navigator$/.test(await D.txt('.brand p')), 'search, theme and Back stay; New case does not; the line under the name says which edition this is');
  ok(await D.txt('[data-home-hello]') === 'Welcome' && /^PulmCrit Daddy/.test(await D.txt('.home-word')) && await D.txt('[data-ed-tag]') === 'Shared edition: lung anatomy, physiology and the bronchoscopy navigator.' && /out for comment/.test(await D.txt('[data-home-lead]')) && /tell whoever sent you the link/.test(await D.txt('[data-home-lead]')), 'the front page welcomes the reader, says what this is and asks for comment');
  ok(await D.count('[data-ed-grid] [data-home-tile]') === 3 && (await page.$$eval('[data-ed-grid] [data-home-tile]', a => a.map(t => t.getAttribute('data-home-tile') + '|' + t.querySelector('h3').textContent + '|' + t.querySelector('.ht-badge').textContent.replace(/\s+/g, ' ')).join(';'))) === 'ed:anatomy|Lung anatomy|Part 1 · 5 pages;ed:physiology|Respiratory physiology|Part 2 · 8 pages;ed:navigator|Bronchial tree navigator|Part 3 · 1 page', 'three tiles: lung anatomy (5 pages), respiratory physiology (8), the bronchial tree navigator (1)');
  ok((await page.$$eval('[data-ed-grid] [data-home-link]', a => a.map(b => b.getAttribute('data-home-link')).join())) === IDS.join() && await page.$$eval('[data-ed-grid] .ht', a => { const t = a.map(x => Math.round(x.getBoundingClientRect().top)); return t[0] === t[1] && t[1] === t[2]; }), 'every page is one tap away on its tile, and the three tiles sit in one row');
  ok(await D.count('[data-home-sides]') === 0 && await D.count('[data-home-record]') === 0 && await D.count('[data-home-progress]') === 0 && await D.count('[data-door]') === 0 && (await page.$$eval('[data-home-lab]', a => a.map(b => b.getAttribute('data-home-lab')).join())) === 'heartlung,transport,ventilation,tree,ct,stations,histo', 'no sides, no case bank, no logbook; the labs are the seven this edition holds');
  ok(/^The shared edition of PulmCrit Daddy \d+\.\d+\.\d+:/.test(await D.txt('[data-ed-foot]')) && /3 parts, 14 pages/.test(await D.txt('[data-home-how]')) && await D.attr('#home-search', 'placeholder') === 'Search this edition: pages, figures, terms' && await D.over() <= 0, 'the foot says which edition and version; the page fits its window');

  // ================================================================ the same pages, words and figures as the full guide
  const F = await open(FULL), full = F.pg, FD = F.D;
  ok(await FD.attr('html', 'data-edition') === null && await full.title() === 'PulmCrit Daddy' && (await full.$$eval('header.top .vw', a => a.map(b => b.getAttribute('data-view')).join())) === 'home,pulm,cc,calcs,labs,lib' && await FD.count('[data-home-sides] > [data-door]') === 5 && await full.evaluate(() => window.__pft.edition) === null, 'the full guide is untouched: no edition, its five doors (v8.36)');
  let same = 0, figs = 0; const diff = [];
  for (const id of IDS) { await D.go(id); await FD.go(id); const a = await D.body(), b = await FD.body();
    if (id === 'heartlung') { const num = (t) => t.replace(/[-−]?\d+(\.\d+)?/g, '#'); a.text = num(a.text); b.text = num(b.text); }   // its lab is breathing: the readouts move, the words do not
    if (a.text === b.text && a.figs === b.figs && a.svgs === b.svgs && a.canvases === b.canvases && a.h3 === b.h3 && a.text.length > 800) same++; else diff.push(id + ' ' + a.text.length + '/' + b.text.length + ' figs ' + a.figs + '/' + b.figs);
    figs += a.figs; }
  ok(same === IDS.length && figs >= 14, 'all fourteen pages carry exactly the words, headings and figures they have in the full guide (' + diff.join('; ') + ')');
  for (const th of ['light', 'dark']) { await page.emulateMedia({ colorScheme: th }); await full.emulateMedia({ colorScheme: th }); const a = await D.tokens(), b = await FD.tokens();
    ok(JSON.stringify(a) === JSON.stringify(b) && a['--bg'] && a['--accent'] && a.body !== 'rgba(0, 0, 0, 0)', th + ': every colour and the typeface are the same as the full guide'); }
  await page.emulateMedia({ colorScheme: 'light' }); await full.emulateMedia({ colorScheme: 'light' });

  // ================================================================ a page: where it sits, the rail, the walk through the parts
  await D.go('ventilation');
  ok((await page.$$eval('.learn-body .crumbs button', a => a.map(b => b.textContent).join(' > '))) === 'Home > Lung anatomy, physiology & the navigator' && await page.$eval('#learn-cat', e => e.tagName === 'B' && e.textContent === 'Lung anatomy, physiology & the navigator') && await D.count('select#learn-cat') === 0, 'a page: crumbs lead Home and to the list of pages; there is no picker of other areas');
  ok((await page.$$eval('#learn-nav .ln-group', a => a.map(g => g.querySelector('h3').textContent + ':' + g.querySelectorAll('.ln-btn').length).join())) === 'Anatomy:5,Physiology:8,Bronchoscopy navigator:1' && await D.attr('#learn-nav .ln-btn[aria-current="true"]', 'data-topic') === 'ventilation' && await D.attr('header.top .vw[aria-current]', 'data-view') === 'ed:physiology', 'the rail lists the three parts and their pages, and the header marks the part being read');
  ok(await D.attr('.flow', 'data-flow') === 'pulm' && /^Part 2 of 3/.test(await D.txt('[data-flow-at]')) && /Physiology/.test(await D.txt('[data-flow-at]')) && /Lung anatomy/.test(await D.txt('[data-flow-go="prev"]')) && /Bronchial tree navigator/.test(await D.txt('[data-flow-go="next"]')), 'the bar at the foot says part 2 of 3, with anatomy before and the navigator after');
  await D.click('[data-flow-go="next"]'); ok(await D.topic() === 'tree' && /^Part 3 of 3/.test(await D.txt('[data-flow-at]')) && await D.count('[data-flow-go="other"]') === 0 && /Back to the contents/.test(await D.txt('[data-flow-go="home"]')), 'next goes to the navigator, the last part, which offers the way back to the contents');
  await D.click('[data-flow-go="home"]'); ok(await D.topic() === 'home', 'and that leads home');
  await D.go('lunganat'); ok(/^Part 1 of 3/.test(await D.txt('[data-flow-at]')) && /Back to/.test(await D.txt('[data-flow-go="side"]')) && /the contents/.test(await D.txt('[data-flow-go="side"]')), 'the first part offers the contents before it');
  await D.click('[data-flow-at]'); ok(await D.topic() === 'home', 'the middle of the bar leads home too');
  { let n = 1; await D.go(IDS[0]); for (let i = 1; i < IDS.length; i++) { await page.click('.learn-body .nav .btn.primary'); await page.waitForTimeout(120); if (await D.topic() === IDS[i]) n++; }
    ok(n === IDS.length && await D.count('.learn-body .nav .btn.primary') === 0, 'the Next button at the foot of each page walks all fourteen in order and stops'); }
  await page.evaluate(() => window.__pft.setMode('learn', { topic: 'lunganat', index: true })); await page.waitForSelector('[data-learn-index]');
  ok(await D.attr('[data-learn-index]', 'data-learn-index') === 'airway' && await D.attr('[data-ix-count]', 'data-ix-count') === '14' && await D.txt('[data-ix-kicker]') === 'Shared edition' && await D.attr('[data-ix-up]', 'aria-label') === 'Home' && await D.count('[data-learn-index] .ln-btn') === 14, 'the list of pages: fourteen, under the edition’s name');
  await D.click('[data-ix-up]'); ok(await D.topic() === 'home', 'its back arrow leads home');

  // ================================================================ the header, the tiles and Back
  await D.click('.vw[data-view="ed:navigator"]'); ok(await D.topic() === 'tree' && await D.attr('header.top .vw[aria-current]', 'data-view') === 'ed:navigator', 'Navigator in the header opens the bronchial tree navigator');
  ok(await D.count('.learn-body canvas') >= 1 && await D.count('.learn-body figure') >= 2 && /Start at the larynx/.test(await D.txt('.learn-body')) && await D.count('.learn-body .edu-links a') === 5, 'with its map, its scope view, the tree in three dimensions and its outside links');
  await D.click('.vw[data-view="ed:anatomy"]'); ok(await D.topic() === 'lunganat', 'Anatomy opens the first anatomy page');
  await D.click('.vw[data-view="ed:physiology"]'); ok(await D.topic() === 'mechanics', 'Physiology opens the first physiology page');
  ok(await page.$eval('#back', b => !b.disabled && /Back to/.test(b.getAttribute('aria-label') || b.title || '')), 'Back knows where it leads'); await D.click('#back'); await page.waitForTimeout(250); ok(await D.topic() === 'lunganat', 'and goes there');
  await D.click('.vw[data-view="home"]'); await D.click('[data-home-tile="ed:physiology"] h3'); ok(await D.topic() === 'mechanics', 'a tile opens its part');
  await D.home(); await D.click('[data-home-link="stations"]'); ok(await D.topic() === 'stations', 'a link on a tile opens its page');
  await D.home(); await D.click('[data-home-lab="transport"]'); ok(await D.topic() === 'transport', 'a lab chip opens its lab');
  await D.home(); ok(await D.attr('[data-home-resume]', 'data-home-resume') === 'transport', 'home offers the page last read');

  // ================================================================ nothing else can be reached
  const tryMode = (m, o) => page.evaluate((a) => { window.__pft.setMode(a[0], a[1]); return document.querySelector('[data-home]') ? 'home' : (document.querySelector('.learn-body') || { getAttribute: () => '?' }).getAttribute('data-topic'); }, [m, o || null]);
  ok(await tryMode('case') === 'home' && await tryMode('bank') === 'home' && await tryMode('side', { side: 'cc' }) === 'home' && await tryMode('side', { side: 'pulm' }) === 'home' && await D.count('.toolbar, .side[data-side], #top') === 0, 'the interpreter, the case bank and the sides all lead to the front page');
  await D.go('vq'); let stay = 0;
  for (const t of ['vent_basics', 'basics', 'spiro', 'sed_record', 'proc_start', 'calc_acid', 'ecmo_lab', 'hemo_lab', 'bronch_basics', 'ebus', 'sedation', 'bal', 'start', 'nodules', 'echo_views', 'rsi_buddy']) { if (await tryMode('learn', { topic: t }) === 'vq') stay++; }
  ok(stay === 16 && /^That page is not in this shared edition\.$/.test(await D.txt('#toast')), 'sixteen pages from the rest of the guide, the bronchoscopy practice pages among them, are refused and the reader stays put');
  await D.home(); const search = async (q) => { await page.fill('#home-search', q); await page.waitForTimeout(120); return page.$$eval('[data-home-results] [data-home-hit]', a => a.map(b => b.getAttribute('data-home-hit'))); };
  { const a = await search('dead space'), b = await search('segment'), c = await search('ventilator'), e = await search('propofol'), f = await search('FEV1'), g = await search('sofa'), d = await search('MELD');
    ok(a.indexOf('ventilation') >= 0 && b.indexOf('airway') >= 0 && b.indexOf('tree') >= 0 && a.concat(b, c, e, f, g).every(id => IDS.indexOf(id) >= 0) && e.length === 0 && d.length === 0 && /Nothing matches/.test(await D.txt('[data-home-results]')), 'search finds this edition’s pages and only them: nothing for MELD or propofol'); }
  await page.fill('#home-search', ''); await D.click('#find'); ok(await page.evaluate(() => document.activeElement && document.activeElement.id) === 'home-search', 'the search button puts the cursor in the search box');
  /* the glossary: a term keeps its definition, and offers Learn more only where the page exists */
  const pops = async (pg) => pg.evaluate(async () => { const out = []; const gts = Array.from(document.querySelectorAll('.learn-body .gt')).slice(0, 40);
    for (const g of gts) { g.click(); await new Promise(r => setTimeout(r, 30)); const pop = document.getElementById('pop'), more = pop.querySelector('.pop-more'); out.push({ key: g.getAttribute('data-gloss'), open: !pop.hidden, words: (pop.textContent || '').length, more: more ? more.getAttribute('data-learn') : '' }); document.body.click(); await new Promise(r => setTimeout(r, 10)); }
    return out; });
  { let outside = 0, kept = 0, bad = 0, defs = 0, n = 0;
    for (const id of ['ventilation', 'mechanics', 'diffusion']) { await D.go(id); await FD.go(id); const a = await pops(page), b = await pops(full); n += a.length;
      a.forEach((x, i) => { const y = b[i]; if (!y || y.key !== x.key) { bad++; return; } if (x.open && x.words > 20) defs++; if (y.more && IDS.indexOf(y.more) < 0) { outside++; if (x.more) bad++; } else if (y.more) { if (x.more === y.more) kept++; else bad++; } else if (x.more) bad++; }); }
    ok(n >= 10 && defs === n && outside >= 3 && bad === 0, 'glossary terms keep their definitions (' + n + ' tried); ' + outside + ' that lead to pages outside this edition no longer offer Learn more, and ' + kept + ' inside it still do'); }

  // ================================================================ the other way in: the full page told which edition to be
  const Q = await open(FULL + '?edition=shared'), qp = Q.pg, QD = Q.D;
  ok(await QD.attr('html', 'data-edition') === 'shared' && await qp.title() === 'PulmCrit Daddy Shared' && await QD.count('[data-ed-grid] [data-home-tile]') === 3 && await QD.count('header.top .vw') === 4 && await qp.evaluate(() => (window.__pft.setMode('case'), !!document.querySelector('[data-home]'))), '?edition=shared on the full page gives the same edition');
  const N = await open(FULL + '?edition=nothing'); ok(await N.D.attr('html', 'data-edition') === null && await N.D.count('[data-home-sides] > [data-door]') === 5, 'an edition that does not exist leaves the guide whole'); await N.ctx.close(); await Q.ctx.close();
  { const f = path.join(APP, 'shared', 'index.html'), html = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '';
    ok(html.length > 200 && html.length < 2000 && /location\.replace\('\.\.\/index\.html\?edition=shared' \+ location\.hash\)/.test(html) && /<title>PulmCrit Daddy Shared<\/title>/.test(html) && /noindex/.test(html), 'app/shared/index.html is a small page that sends the visitor to the full page as the shared edition');
    const R = await browser.newContext({ viewport: { width: 1280, height: 900 } }), rp = await R.newPage(); rp.on('pageerror', e => errs.push('redirect: ' + e.message)); await rp.goto('file://' + f); await rp.waitForSelector('[data-ed-home]', { timeout: 30000 });
    ok(/app\/index\.html\?edition=shared$/.test(rp.url()) && await rp.getAttribute('html', 'data-edition') === 'shared' && await rp.locator('[data-ed-grid] [data-home-tile]').count() === 3, 'opened, it lands on the shared edition'); await R.close(); }
  { const a = fs.readFileSync(path.join(DIST, 'pcd_shared.artifact.html'), 'utf8'), b = fs.readFileSync(path.join(DIST, 'pft_interpreter.artifact.html'), 'utf8'), uris = (x) => (x.match(/data:image\//g) || []).length;
    ok(a.indexOf('<title>PulmCrit Daddy Shared</title>') > 0 && a.indexOf('<title>PulmCrit Daddy Shared</title>') < 8000 && (a.match(/window\.__PCD_EDITION="shared"/g) || []).length === 1 && a.indexOf('window.__PCD_EDITION="shared"') < a.indexOf('<div class="app">') && b.indexOf('__PCD_EDITION="shared"') < 0 && /safe-area-inset-top/.test(a.slice(0, 2000)), 'the file published as the shared page: its title in the head and the edition set once, before the app');
    ok(/<title>PulmCrit Daddy Shared<\/title>\n<meta name="claude:search" content="The shared edition of PulmCrit Daddy, [^"]{200,560}">/.test(a) && /<title>PulmCrit Daddy<\/title>\n<meta name="claude:search" content="PulmCrit Daddy is a study guide [^"]{200,560}">/.test(b), 'each page says what it is in a line for search, right after its title');
    ok(a.length < 9.0 * 1024 * 1024 && b.length - a.length > 5 * 1024 * 1024   /* v8.42: 8.8 became 8.9; the edition carries the guide's code, which grew by the chest tube lab; v8.44: 9.0, the ACLS buddy's tree and lists left 4 KB to spare */ && a.indexOf('root.PFT_CTREAL = ') > 0 && a.indexOf('root.PFT_ECHOREAL = ') < 0 && a.indexOf('root.PFT_NODREAL = ') < 0 && a.indexOf('root.PFT_USREAL = ') < 0 && b.indexOf('root.PFT_ECHOREAL = ') > 0 && uris(a) < 120 && uris(b) > uris(a), 'it leaves out the echo, nodule and ultrasound pictures it has no page for (' + (a.length / 1048576).toFixed(1) + ' MB against ' + (b.length / 1048576).toFixed(1) + '), and keeps the CT scans'); }
  await S.ctx.close(); await F.ctx.close();

  // ================================================================ dark, and a phone
  const P = await open(SHARED, { viewport: { width: 390, height: 844 }, colorScheme: 'dark', deviceScaleFactor: 2, hasTouch: true, isMobile: true }), ph = P.pg, M = P.D;
  ok((await ph.$$eval('#tabbar .tb', a => a.map(b => b.getAttribute('data-tab')).join())) === 'home,ed:anatomy,ed:physiology,ed:navigator,back' && await ph.$$eval('#tabbar .tb', a => { const r = a.map(b => b.getBoundingClientRect()); return r.every(x => Math.abs(x.top - r[0].top) < 2 && x.width >= 56 && x.right <= innerWidth) && a.every(b => b.querySelector('svg') && b.scrollWidth <= b.clientWidth + 1); }) && await M.over() <= 0, 'phone: the tab bar is Home, the three parts and Back on one row, each label inside its tab');
  ok(await ph.$$eval('[data-ed-grid] .ht', a => a.length === 3 && a.every(t => getComputedStyle(t.querySelector('.ht-links')).display !== 'none' && getComputedStyle(t.querySelector('.ht-sub')).display !== 'none') && a[1].getBoundingClientRect().top > a[0].getBoundingClientRect().bottom - 1) && await ph.$$eval('[data-ed-grid] [data-home-link]', a => a.length === 14 && a.every(b => b.getBoundingClientRect().height >= 30 && b.getBoundingClientRect().right <= innerWidth)), 'phone: the three tiles stack, each still listing its pages');
  await ph.tap('.tb[data-tab="ed:physiology"]'); await ph.waitForTimeout(200); ok(await M.topic() === 'mechanics' && await M.attr('#tabbar .tb[aria-current]', 'data-tab') === 'ed:physiology', 'phone: a tab opens its part and is marked');
  await ph.tap('.tb[data-tab="ed:navigator"]'); await ph.waitForTimeout(300); ok(await M.topic() === 'tree', 'phone: Navigator opens the navigator');
  await ph.tap('.tb[data-tab="back"]'); await ph.waitForTimeout(350); ok(await M.topic() === 'mechanics', 'phone: Back returns');
  { let wide = []; for (const id of IDS) { await M.go(id); if (await M.over() > 0) wide.push(id); } ok(wide.length === 0, 'phone: none of the fourteen pages scrolls sideways (' + wide.join() + ')'); }
  await M.home(); { const c = await ph.evaluate(() => { const g = (q, p) => getComputedStyle(document.querySelector(q))[p]; return { page: g('body', 'backgroundColor'), tile: g('[data-ed-grid] .ht', 'backgroundColor'), tile2: g('[data-ed-grid] .ht:nth-child(2)', 'backgroundColor'), ink: g('.home-word', 'color'), link: g('[data-ed-grid] .ht-link', 'color'), linkBg: g('[data-ed-grid] .ht-link', 'backgroundColor') }; });
    ok(c.page === 'rgb(30, 38, 44)' && c.tile !== c.page && c.tile2 !== c.tile && c.ink === 'rgb(244, 242, 236)' && c.link !== c.linkBg, 'dark: the front page takes the dark palette, tiles tinted in turn'); }
  await P.ctx.close();

  ok(errs.length === 0, 'no page errors: ' + errs.slice(0, 3).join(' | '));
  console.log('e2e23 ' + passes + ' passed, ' + fails + ' failed');
  await browser.close(); process.exit(fails ? 1 : 0);
})();
