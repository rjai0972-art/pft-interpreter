// v8.33 in the browser: four parts. The home page has four doors of equal weight (the pulmonary side, the critical care side,
// the calculators, the lab); each side opens with an introduction, its anatomy and its physiology; the lab is laid out by
// domain with the cases first; the calculators can be filtered by what they are for and starred; and, where a copy carries
// Rounds, chapters and pages show tags that open the Rounds topic on the same subject. The PFT interpreter is one tile, one
// row and one calculator among the others.
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const path = require('path'), fs = require('fs'), http = require('http');
const DIST = path.resolve(__dirname, '..', 'dist');
let fails = 0, passes = 0;
const ok = (c, m) => { if (c) passes++; else { fails++; console.log('FAIL:', m); } };
globalThis.window = globalThis; require('../src/parts.js'); const PARTS = globalThis.PFT_PARTS;
const full = fs.readFileSync(path.join(DIST, 'PulmCritDaddy_standalone.html'), 'utf8'), shared = fs.readFileSync(path.join(DIST, 'PulmCritDaddy_shared.html'), 'utf8');
const inject = (html, js) => { const a = '<div class="app">'; if (html.indexOf(a) < 0) throw new Error('no app mark'); return html.replace(a, '<script>' + js + '</script>\n' + a); };
/* a stand-in for Rounds: it shows which topic its address asks for, the way Rounds routes by the fragment */
const STUB = '<!DOCTYPE html><html><head><meta charset="utf-8"><title>Rounds stub</title></head><body><h1 id="t"></h1><script>function route(){document.getElementById("t").textContent=location.hash||"home";}window.addEventListener("hashchange",route);route();</script></body></html>';
const PAGES = { '/': inject(full, 'window.__PCD_ROUNDS={"embed":"rounds/index.html"};'), '/plain.html': full, '/shared.html': shared, '/rounds/index.html': STUB };
const srv = http.createServer((q, r) => { const p = q.url.split('?')[0]; if (PAGES[p]) { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end(PAGES[p]); } else { r.writeHead(404); r.end('no'); } });

(async () => {
  await new Promise(res => srv.listen(0, res)); const base = 'http://127.0.0.1:' + srv.address().port;
  const b = await chromium.launch(); const errs = [];
  const open = async (url, w, h) => { const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: w < 500 }), pg = await ctx.newPage();
    pg.on('pageerror', e => errs.push(e.message.slice(0, 160))); await pg.goto(base + url); await pg.waitForSelector('[data-home]'); await pg.waitForTimeout(250);
    const o = { pg, ctx, attr: (s, a) => pg.$eval(s, (e, a) => e.getAttribute(a), a).catch(() => null), all: (s, a) => pg.$$eval(s, (els, a) => els.map(e => a ? e.getAttribute(a) : e.textContent.replace(/\s+/g, ' ').trim()).join(','), a),
      count: (s) => pg.$$eval(s, a => a.length), mode: () => pg.evaluate(() => document.documentElement.getAttribute('data-mode')), text: (s) => pg.$eval(s, e => e.innerText.replace(/\s+/g, ' ').trim()).catch(() => ''),
      over: () => pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), view: (v) => pg.click(w >= 760 ? 'header.top .vw[data-view="' + v + '"]' : '.tb[data-tab="' + v + '"]').then(() => pg.waitForTimeout(250)),
      click: (s) => pg.click(s).then(() => pg.waitForTimeout(250)), cur: () => pg.$$eval('header.top .vw[aria-current="page"]', a => a.map(e => e.getAttribute('data-view')).join()), tab: () => pg.$$eval('.tb[aria-current="page"]', a => a.map(e => e.getAttribute('data-tab')).join()) };
    return o; };
  try {
    /* ---------------------------------------------------------------- the data behind the parts */
    const tagIds = new Set(); Object.keys(PARTS.ROUNDS_TAGS).forEach(k => PARTS.ROUNDS_TAGS[k].forEach(id => tagIds.add(id)));
    ok([...tagIds].every(id => PARTS.ROUNDS_TOPICS[id]) && Object.keys(PARTS.ROUNDS_TOPICS).every(id => tagIds.has(id)), 'every tag has a Rounds title and every title is used by a tag');
    const rf = path.resolve(__dirname, '..', '..', 'app', 'rounds', 'index.html');
    if (fs.existsSync(rf)) { const r = fs.readFileSync(rf, 'utf8'), have = {}; const re = /\{"id":"([^"]+)","t":"([^"]+)"/g; let m; while ((m = re.exec(r))) have[m[1]] = m[2];
      const off = Object.keys(PARTS.ROUNDS_TOPICS).filter(id => have[id] !== PARTS.ROUNDS_TOPICS[id]);
      ok(Object.keys(have).length > 150 && off.length === 0, 'every tagged topic is in the Rounds page published with the site, under the same title (' + off.slice(0, 4).join(', ') + ')');
      ok(/href="#a_'\+/.test(r) && /addEventListener\('hashchange',route\)/.test(r), 'Rounds still routes by a fragment of the form #a_<topic>'); }
    const labRows = PARTS.LAB_DOMAINS.reduce((a, d) => a.concat(d.rows.map(r => r[0])), []);
    ok(PARTS.LAB_DOMAINS.length === 11 && labRows.length === 45 && new Set(labRows).size === 45, 'the lab has eleven domains and each of its 45 pages is in one of them');
    ok(PARTS.PURPOSES.length === 5 && Object.keys(PARTS.CALC_PURPOSE).every(k => PARTS.CALC_PURPOSE[k].length && PARTS.CALC_PURPOSE[k].every(p => PARTS.PURPOSES.some(x => x[0] === p))), 'every purpose given to a calculator is one of the five');
    ok(/intro_pulm/.test(JSON.stringify(PARTS.groups)) && PARTS.topics.intro_pulm.blocks.length >= 8 && PARTS.topics.intro_cc.blocks.length >= 8 && !/—/.test(JSON.stringify(PARTS.topics)), 'an introduction to each side, written without dashes');

    /* ---------------------------------------------------------------- home: four doors */
    const A = await open('/plain.html', 1280, 900);
    ok(await A.all('header.top .vw', 'data-view') === 'home,pulm,cc,calcs,labs,lib' && /Lab$/.test(await A.text('header.top .vw[data-view="labs"]')), 'the header runs Home, Pulmonary, Critical care, Calculators, Lab, Library');
    ok(await A.attr('[data-home-parts]', 'data-home-parts') === '4' && await A.all('[data-home-parts] > [data-door]', 'data-door') === 'pulm,cc,calcs,labs', 'four doors on the home page: the two sides, the calculators, the lab');
    ok(await A.all('[data-door="pulm"] [data-door-step]', 'data-door-step') === 'intro,anatomy,physiology,function,nodule,bronchoscopy,pleura', 'the pulmonary side: introduction, anatomy, physiology, then lung function, the nodule, bronchoscopy, the pleura');
    ok(await A.all('[data-door="cc"] [data-door-step]', 'data-door-step') === 'intro,anatomy,physiology,airway,breathing,circulation,drugs,support,access', 'the critical care side: introduction, anatomy, physiology, then airway to lines');
    ok(await A.all('[data-door="cc"] [data-door-step] .ds-t') .then(t => t.indexOf('Introduction,Anatomy,Physiology') === 0), 'each side opens with Introduction, Anatomy, Physiology');
    const homeText = await A.text('[data-home]');
    ok(!/function lab|Case bank: |Straight to a lab/.test(homeText) && /PFT case bank/.test(homeText) && (homeText.match(/PFT/g) || []).length <= 3 && /four parts/.test(homeText), 'the home page no longer leads with the function lab: PFT is named for its tile and its case bank only');
    ok(await A.all('[data-home-way]', 'data-home-way') === 'calcs,labs,lib' && await A.over() <= 0, 'the calculators, the lab and the library are each one tap from home');
    ok(await A.all('[data-door="cc"] [data-door-step="circulation"] [data-door-link]', 'data-door-link') === 'hemo,monitor,echo,ecg' && await A.text('[data-door="cc"] [data-door-link="ecmo"] .dl-n') === '15' && await A.all('[data-door="pulm"] [data-door-step="function"] [data-door-link]', 'data-door-link') === 'pft,interpret', 'under each chapter, what it holds: each a way straight in, with how much is in it');
    const labCount = await A.attr('[data-home-lab-count]', 'data-home-lab-count');
    await A.click('[data-door="pulm"] [data-door-step-go="physiology"]');
    ok(await A.mode() === 'side' && await A.pg.evaluate(() => { const r = document.getElementById('side-step-physiology').getBoundingClientRect(); return r.top > -5 && r.top < 200; }), 'a chapter on a door opens its side at that chapter');

    /* ---------------------------------------------------------------- the pulmonary side */
    ok(await A.all('[data-side="pulm"] [data-side-step]', 'data-side-step') === 'intro,anatomy,physiology,function,nodule,bronchoscopy,pleura' && await A.cur() === 'pulm', 'the side page has the same seven chapters, and the header marks the side');
    ok(await A.all('[data-side-step="function"] [data-home-tile]', 'data-home-tile') === 'pft,interpret' && /Lung function tests/.test(await A.text('[data-home-tile="pft"]')), 'lung function is one chapter: the area first, the interpreter beside it');
    ok(await A.pg.evaluate(() => { const t = document.querySelector('[data-home-tile="interpret"]'), g = t.parentNode.getBoundingClientRect(), r = t.getBoundingClientRect(), a = document.querySelector('[data-home-tile="pft"]').getBoundingClientRect(); return !t.classList.contains('tool') && r.width < g.width * 0.6 && Math.abs(r.width - a.width) < 2 && getComputedStyle(t).backgroundColor !== getComputedStyle(document.documentElement).getPropertyValue('--brand'); }), 'the interpreter is a tile the size of its neighbour, not a banner across the page');
    ok(await A.count('[data-side] .rtags') === 0 && await A.count('[data-side-calcs] [data-side-calc]') >= 10 && await A.count('[data-side-lab]') >= 8, 'with no Rounds in this copy there are no tags; the side ends with its calculators and its part of the lab');
    await A.click('[data-home-tile="p:intro_pulm"]');
    ok(await A.mode() === 'learn' && /The pulmonary side: start here/.test(await A.text('main')) && await A.count('[data-go-topic="lunganat"]') === 1 && await A.cur() === 'pulm', 'the introduction is a page of its own, on the pulmonary side, with a way on to the anatomy');
    await A.click('[data-go-topic="lunganat"]');
    ok(/gross anatomy/i.test(await A.text('main')), 'and its button opens the first page of the anatomy');

    /* ---------------------------------------------------------------- the critical care side */
    await A.view('cc');
    ok(await A.count('[data-side="cc"] [data-side-step]') === 9 && await A.all('[data-side-step="anatomy"] [data-home-tile]', 'data-home-tile') === 'p:echo_anatomy,p:conduction,p:leads,p:hemo_float,p:ln_us', 'critical care has nine chapters; its anatomy is five pages drawn from four areas');
    ok(await A.all('[data-side-step="physiology"] [data-home-tile]', 'data-home-tile') === 'a:hemo:Start,hl' && await A.all('[data-side-step="breathing"] [data-home-tile]', 'data-home-tile') === 'vent', 'its physiology is the circulation as a circuit and heart-lung interaction; breathing is the ventilator');
    await A.click('[data-home-tile="p:conduction"]');
    ok(await A.mode() === 'learn' && /conduction system/i.test(await A.text('main')) && await A.cur() === 'cc', 'a single page on a chapter opens that page');

    /* ---------------------------------------------------------------- the lab */
    await A.view('labs');
    const dom = await A.pg.$$eval('[data-lab-domain]', a => a.map(s => ({ id: s.getAttribute('data-lab-domain'), n: Number(s.getAttribute('data-lab-domain-cases')), rows: [...s.querySelectorAll('.lib-row')].map(r => Number(r.getAttribute('data-lab-cases') || 0)) })));
    const sum = dom.reduce((a, d) => a + d.rows.reduce((x, y) => x + y, 0), 0), nRows = dom.reduce((a, d) => a + d.rows.length, 0);
    ok(await A.attr('[data-labs]', 'data-labs') === '45' && dom.length === 11 && nRows === 45 && dom.map(d => d.id).join() === PARTS.LAB_DOMAINS.map(d => d.id).join(), 'the lab lists its 45 pages in eleven domains, in the order given');
    ok(sum === 148 && String(sum) === await A.attr('[data-labs]', 'data-lab-cases-all') && labCount === sum + ':45' && dom.every(d => d.n === d.rows.reduce((x, y) => x + y, 0)), 'the cases add up: ' + sum + ' in all, the same number on the home page and on each domain');
    ok(dom.every(d => { const first0 = d.rows.findIndex(x => !x); return first0 < 0 || d.rows.slice(first0).every(x => !x); }) && dom.filter(d => d.id === 'vent')[0].rows[0] === 8 && dom.filter(d => d.id === 'ecmo')[0].rows[0] === 34, 'in each domain the pages with cases come first (the ventilator’s 8 patients, the circuit’s 34 cases)');
    ok(await A.pg.$eval('[data-lab-domain="lung"]', s => [...s.querySelectorAll('.lib-row')].map(r => r.getAttribute('data-lib-row')).join()) === 'lab:interpret,lab:nodules,lab:tree,lab:ct,lab:stations,lab:histo', 'the PFT interpreter is one row of the lung domain');
    await A.pg.fill('[data-lib-filter="labs"]', 'ecmo'); await A.pg.waitForTimeout(150);
    ok(await A.pg.$$eval('[data-lab-domain]', a => a.filter(s => !s.hidden).map(s => s.getAttribute('data-lab-domain')).join()) === 'ecmo' && await A.attr('[data-labs]', 'data-lib-shown') === '4', 'the box narrows the lab to a domain');
    await A.pg.fill('[data-lib-filter="labs"]', ''); await A.click('[data-lib-row="lab:vent_sim"]');
    ok(await A.mode() === 'learn' && await A.count('.vs-cases [data-case]') === 8, 'a row with cases opens on them');

    /* ---------------------------------------------------------------- the calculators */
    await A.view('calcs');
    const items = await A.pg.$$eval('.calc-item', a => a.map(e => [e.getAttribute('data-calc-item'), e.getAttribute('data-calc-purpose')]));
    ok(items.length === 50 && await A.attr('[data-calcs]', 'data-calc-all') === '50' && items.every(x => x[1]) && await A.count('[data-calc-pick]') === 6 && await A.count('[data-calc-hint]') === 1, 'fifty calculators, each with what it is for, under six filter buttons');
    await A.click('[data-calc-pick="out"]');
    ok(await A.pg.$$eval('.calc-item', a => a.filter(e => !e.hidden).map(e => e.getAttribute('data-calc-item')).sort().join()) === 'calc_gbs,calc_heart,calc_perc' && await A.attr('[data-calc-pick="out"]', 'aria-pressed') === 'true' && await A.attr('[data-calcs]', 'data-lib-shown') === '3', 'Rule out leaves PERC, Glasgow-Blatchford and HEART');
    await A.pg.fill('[data-lib-filter="calcs"]', 'embol'); await A.pg.waitForTimeout(150);
    ok(await A.pg.$$eval('.calc-item', a => a.filter(e => !e.hidden).map(e => e.getAttribute('data-calc-item')).join()) === 'calc_perc', 'a word and a purpose narrow together');
    await A.click('[data-calc-pick="all"]');
    ok(await A.attr('[data-calcs]', 'data-lib-shown') === '4' && await A.count('.lib-sec:not([hidden]) .calc-item:not([hidden])') === 4, 'back to All: the word alone finds the four embolism scores');
    await A.pg.fill('[data-lib-filter="calcs"]', ''); await A.pg.waitForTimeout(100);
    await A.click('[data-calc-star="calc_perc"]');
    ok(await A.count('[data-calc-mine="starred"] .calc-item') === 1 && await A.attr('[data-calc-mine="starred"] .calc-item', 'data-calc-item') === 'calc_perc' && await A.attr('[data-lib-row="calc:calc_perc"] ~ [data-calc-star]', 'aria-pressed') === 'true' && await A.count('[data-calc-hint]') === 0 && await A.attr('[data-calcs]', 'data-lib-shown') === '50', 'a star puts the calculator in a list of its own at the top, without counting it twice');
    await A.click('[data-lib-row="calc:calc_curb"]');
    ok(await A.mode() === 'learn' && await A.cur() === 'calcs' && await A.count('.pg-rtags') === 0, 'a calculator’s page is marked as the calculators in the header, whichever side was read last');
    await A.view('calcs');
    ok(await A.count('[data-calc-mine="recent"] [data-calc-item="calc_curb"]') === 1, 'and it is then listed under Recently used');
    await A.view('home');
    ok(await A.all('[data-part-chips="calcs"] [data-home-calc]', 'data-home-calc') === 'calc_perc' && /Starred/.test(await A.text('[data-part-chips="calcs"]')), 'the home page’s calculators door shows the starred ones');
    await A.click('[data-home-way="lib"]');
    ok(/14 areas, 223 pages/.test(await A.text('[data-lib]')) && await A.count('[data-lib-row="area:intro"]') === 1, 'the library counts the two introductions: 14 areas, 223 pages');
    await A.ctx.close();

    /* ---------------------------------------------------------------- on a phone */
    const P = await open('/plain.html', 390, 844);
    ok(await P.all('.tb', 'data-tab') === 'home,pulm,cc,calcs,labs,back' && await P.pg.$$eval('.tb', a => a.every(e => { const r = e.getBoundingClientRect(), s = e.querySelector('span'); return r.width >= 44 && s.scrollWidth <= s.clientWidth + 1; })) && await P.over() <= 0, 'the phone’s tabs are Home, the two sides, the calculators, the lab and Back, each wide enough for its word');
    await P.view('pulm'); const o1 = await P.over();
    ok(await P.mode() === 'side' && await P.tab() === 'pulm' && o1 <= 0, 'a side’s tab opens the side and stays lit');
    await P.view('labs'); const o2 = await P.over(); await P.click('[data-lib-row="lab:vent_sim"]');
    ok(o2 <= 0 && await P.tab() === 'labs', 'a page of the lab lights the lab');
    await P.view('calcs'); const o3 = await P.over(); await P.click('[data-lib-row="calc:calc_sofa"]');
    ok(o3 <= 0 && await P.tab() === 'calcs' && await P.pg.$eval('.calc-star', e => e.getBoundingClientRect().width >= 44).catch(() => true), 'a calculator lights the calculators');
    await P.view('cc'); await P.click('[data-home-tile="vent"]');
    ok(await P.mode() === 'learn' && await P.tab() === 'cc', 'a page of a side lights that side');
    await P.ctx.close();

    /* ---------------------------------------------------------------- with Rounds: tags */
    const R = await open('/', 1280, 900);
    await R.pg.waitForSelector('[data-home-way="rounds"]');
    ok(await R.attr('[data-home-parts]', 'data-home-parts') === '5' && await R.all('[data-home-parts] > [data-door]', 'data-door') === 'pulm,cc,calcs,labs,rounds', 'where a copy carries Rounds it is the fifth door');
    await R.view('cc');
    const rows = await R.pg.$$eval('[data-side] .rtags', a => a.map(e => e.closest('[data-side-step]').getAttribute('data-side-step') + ':' + e.getAttribute('data-rtags')));
    ok(rows.length === 8 && rows.some(x => x === 'breathing:vent niv ards hypox') && rows.every(x => x.split(':')[1].split(' ').length <= 6) && !rows.some(x => /^intro:/.test(x)), 'eight of the nine chapters carry tags to Rounds (the ventilator: Mechanical Ventilation, NIV, ARDS, Hypoxemia)');
    ok(/Mechanical Ventilation/.test(await R.text('[data-side-step="breathing"] .rtags')) && /in rounds/i.test(await R.text('[data-side-step="breathing"] .rtags')), 'a tag carries the Rounds topic’s own title');
    await R.click('[data-side-step="breathing"] .rtag[data-rtag="ards"]'); await R.pg.waitForSelector('[data-rounds-loaded]');
    const fr = () => R.pg.frames().find(f => f.name() === 'pcd-rounds');
    ok(await R.mode() === 'rounds' && await fr().evaluate(() => location.hash + '|' + document.getElementById('t').textContent) === '#a_ards|#a_ards', 'a tag opens Rounds at its topic');
    await R.view('calcs'); await R.click('[data-lib-row="calc:calc_curb"]');
    ok(await R.all('.pg-rtags .rtag', 'data-rtag') === 'community-acquired-pneumonia', 'a calculator’s page carries the tag of the topic its number is used in');
    await R.click('.pg-rtags .rtag');
    ok(await R.mode() === 'rounds' && await fr().evaluate(() => location.hash + '|' + document.getElementById('t').textContent) === '#a_community-acquired-pneumonia|#a_community-acquired-pneumonia' && R.pg.frames().filter(f => f.name() === 'pcd-rounds').length === 1, 'and with Rounds already open the same frame is sent to the new topic');
    await R.view('pulm'); await R.click('[data-home-tile="pft"]'); await R.pg.waitForTimeout(200);
    await R.view('pulm'); await R.click('[data-home-tile="a:airway:Physiology"] [data-home-link="mechanics"]');
    ok(await R.all('.pg-rtags .rtag', 'data-rtag') === 'hypox,distress,acid-base-disorders', 'a page takes the tags of the chapter it belongs to');
    await R.ctx.close();

    /* ---------------------------------------------------------------- the shared edition is as it was */
    const S = await open('/shared.html', 390, 844);
    ok(await S.count('.tb[data-tab="pulm"], .tb[data-tab="cc"], .tb[data-tab="labs"], .tb[data-tab="calcs"]') === 0 && await S.count('[data-home-parts]') === 0 && await S.count('.rtags') === 0 && await S.over() <= 0, 'the shared edition keeps its own front page and tabs');
    await S.ctx.close();
    ok(errs.length === 0, 'no console errors: ' + errs.slice(0, 3).join(' | '));
  } catch (e) { fails++; console.error(e); }
  await b.close(); srv.close();
  console.log('e2e33: ' + passes + ' passed, ' + fails + ' failed');
  process.exit(fails ? 1 : 0);
})();
