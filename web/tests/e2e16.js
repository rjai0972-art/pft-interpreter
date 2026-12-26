// v8.13 in the browser: the Procedures area (twenty-three pages, each with indications and contraindications at a glance,
// the approaches with a landmark drawing, a checklist to tick through and a one-page sheet to preview and save; a first
// page with the directory, the shared checklist and the lidocaine ceiling) and the burnt-orange and charcoal theme.
// Only failures print.
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const path = require('path'), fs = require('fs');
const FILE = 'file://' + path.resolve(__dirname, '..', 'dist', 'PulmCritDaddy_standalone.html');
let fails = 0, passes = 0;
const ok = (c, m) => { if (c) passes++; else { fails++; console.log('FAIL:', m); } };
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const ctx = await browser.newContext({ viewport: { width: 1380, height: 1000 }, colorScheme: 'light', acceptDownloads: true });
  const page = await ctx.newPage();
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  const mk = (pg) => ({
    txt: (sel) => pg.$eval(sel, e => e.textContent), count: (sel) => pg.locator(sel).count(), attr: (sel, a) => pg.getAttribute(sel, a),
    shown: (sel) => pg.$eval(sel, e => { const s = getComputedStyle(e); return s.display !== 'none' && s.visibility !== 'hidden' && e.getBoundingClientRect().width > 0; }),
    over: () => pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
    css: (sel, prop) => pg.$eval(sel, (e, p) => getComputedStyle(e)[p], prop),
    go: async (topic) => { await pg.evaluate((t) => window.__pft.setMode('learn', { topic: t }), topic); await pg.waitForSelector('.learn-body[data-topic="' + topic + '"]'); await pg.waitForTimeout(80); },
    home: async () => { await pg.evaluate(() => window.__pft.setMode('home')); await pg.waitForSelector('[data-home]'); } });
  const D = mk(page);
  await page.goto(FILE); await page.waitForSelector('[data-home]');
  const K = await page.evaluate(() => { const P = window.PFT_PROC; return { order: P.ORDER, groups: P.groups, recs: P.ORDER.filter(id => !P.P[id].blocks).map(id => { const r = P.P[id]; return { id: id, title: r.title, fig: r.fig || '', aps: r.aps.map(a => a.id), names: r.aps.map(a => a.name), ind: r.ind.length, abs: r.contra.abs.length, rel: r.contra.rel.length, nums: r.nums.length, checks: P.countChecks(id), phases: r.check.length, file: P.fileName(id), links: (r.links || []).map(l => l[0]) }; }) }; });

  // ================================================================ the theme, light
  const tok = (p) => page.evaluate((n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim(), p);
  ok(await tok('--accent') === '#BF5700' && await tok('--brand') === '#BF5700' && await tok('--ink') === '#333F48' && await D.css('body', 'backgroundColor') === 'rgb(245, 243, 238)', 'light: burnt orange on a limestone ground with charcoal ink');
  ok(/^"?Libre Franklin/.test(await D.css('body', 'fontFamily')) && /Charis SIL/.test(await tok('--font-doc')), 'the interface is set in Libre Franklin and the headings of a page in Charis SIL');
  ok(await D.css('.home-word i', 'backgroundColor') === 'rgb(191, 87, 0)' && await D.css('.home-h', 'color') === 'rgb(191, 87, 0)', 'the dot after the wordmark and the small headings are burnt orange');
  const bodyText = await page.evaluate(() => document.body.innerText);
  ok(!/\b(UT Austin|University of Texas|Dell Med|Longhorns?|Hook ’em|Hook 'em)\b/i.test(bodyText) && await D.count('img[src*="logo" i], svg[aria-label*="Texas" i]') === 0 && /not a publication of any hospital or university/.test(await D.txt('.home-foot')), 'colours and type only: no institution is named, no mark is shown, and the foot says whose this is');

  // ================================================================ the tiles, on each side's page (v8.18: the home page is two doors; the tiles moved to the sides)
  const toSide = async (pg, sid) => { await pg.evaluate((s) => window.__pft.setMode('side', { side: s }), sid); await pg.waitForSelector('.side[data-side="' + sid + '"]'); };
  ok(await page.evaluate(() => { window.__pft.setMode('labs'); const n = document.querySelectorAll('[data-lib-row="lab:proc_start"]').length; window.__pft.setMode('home'); return n; }) === 1, 'the checklists are one of the labs on the home page');
  await toSide(page, 'pulm');
  ok(await D.count('[data-home-grid] > [data-home-tile]') === 9 && await D.count('[data-home-grid] > [data-home-tile].learn') === 8 && await D.attr('[data-home-grid="function"] > [data-home-tile]:first-child', 'data-home-tile') === 'pft', 'the pulmonary side holds nine tiles: eight of pages and procedures, and the interpreter beside its area (v8.33)');
  const grid = await page.$eval('[data-home-grid="function"]', e => e.getBoundingClientRect().width), ban = await page.$eval('[data-home-tile="interpret"]', e => { const r = e.getBoundingClientRect(); return { w: r.width, h: r.height, bg: getComputedStyle(e).backgroundColor, fg: getComputedStyle(e.querySelector('h3')).color }; });
  ok(ban.w < grid * 0.6 && ban.bg !== 'rgb(191, 87, 0)' && ban.fg !== 'rgb(255, 255, 255)', 'the interpreter is a tile among the others, no longer an orange banner across its step (v8.33)');
  await toSide(page, 'cc');
  ok(await D.count('[data-home-grid] > [data-home-tile]') === 21 && await D.count('[data-home-grid] > [data-home-tile].learn') === 21, 'the critical care side holds twenty-one tiles (v8.33: five pages of anatomy, the physiology, and no calculators banner)');
  const rows = await page.$$eval('[data-home-grid="circulation"] > [data-home-tile].learn', a => { const m = {}; a.forEach(e => { const y = Math.round(e.getBoundingClientRect().top); m[y] = (m[y] || 0) + 1; }); return Object.keys(m).map(k => m[k]); });
  ok(rows.join() === '2,2', 'the four tiles of Circulation sit two to a row');
  const tints = await page.$$eval('[data-home-grid="circulation"] > [data-home-tile].learn', a => a.map(e => getComputedStyle(e).backgroundColor));
  ok(new Set(tints).size === 2 && tints[0] !== tints[1] && tints[0] !== tints[2] && tints[0] === tints[3], 'the two soft tones alternate along a row and down a column');
  const lineIds = await page.evaluate(() => window.PFT_PROC.HUBS.filter(x => x.key === 'lines')[0].ids.slice(0, 4).join());
  ok(/^5 pages$/.test(await D.txt('[data-home-tile="proc_g_lines"] .ht-n')) && /^Lines and access$/.test(await D.txt('[data-home-tile="proc_g_lines"] h3')) && (await page.$$eval('[data-home-tile="proc_g_lines"] [data-home-link]', a => a.map(e => e.getAttribute('data-home-link')).join())) === lineIds && (await page.$$eval('[data-side-step="access"] [data-home-tile]', a => a.map(e => e.getAttribute('data-home-tile')).join())) === 'proc_g_lines,proc_g_abdo,proc_g_heart,proc_g_bedside', 'Lines and procedures: four tiles; the Lines and access card has five pages and four doors');
  await D.home();
  await page.fill('#home-search', 'thoracentesis'); await page.waitForTimeout(120);
  ok(await D.count('[data-home-hit="proc_thora"]') === 1, 'search finds a procedure by name');
  await page.fill('#home-search', 'iliac crests spinous'); await page.waitForTimeout(120); const hitLp = await D.count('[data-home-hit="proc_lp"]');
  await page.fill('#home-search', 'hand on the wire'); await page.waitForTimeout(120);
  ok(hitLp === 1 && await D.count('[data-home-hit="proc_cvc"]') === 1, 'and by a landmark or a checklist line inside its page');
  await page.fill('#home-search', ''); await page.waitForTimeout(80);
  await toSide(page, 'cc'); await page.click('[data-side-more="proc"]'); await page.waitForSelector('[data-learn-index="proc"]');
  ok(/Procedures/.test(await D.txt('.ix-title')) && await D.txt('.ix-count') === '8 groups · 26 pages' && await D.count('.learn-body') === 0, 'the card opens the area as a list of its seven groups (v8.16)');

  // ================================================================ the area in Learn
  await D.go('proc_start');
  ok(await page.$eval('#learn-cat', e => e.value) === 'proc' && await page.$$eval('#learn-cat option', a => a.map(o => o.value).join()) === 'airway,pft,cancer,hemo,hl,vent,monitor,echo,ecg,drips,ecmo,proc,calc,intro' && (await page.$$eval('#learn-cat optgroup:last-child option', a => a.map(o => o.value).join())) === 'proc,calc,intro', 'Procedures is listed with the calculators and the introductions under Both sides (v8.18: the picker is grouped by side)');
  ok(await D.count('#learn-nav .ln-group') === 9 && await D.count('#learn-nav .ln-btn[data-topic^="proc_"]') === 32 && await D.count('#learn-nav .ln-btn[data-topic^="rsi_"]') === 1 && await D.count('#learn-nav .ln-btn[data-topic^="sed_"]') === 2, 'eight groups in the side list (v8.16): the start page, seven hubs, 23 procedures and the buddy');
  ok(await D.attr('[data-pc]', 'data-pc') === '8' && await D.count('[data-pc] [data-pc-go]') === 8 && /Central line · Dialysis catheter/.test(await D.txt('[data-pc-go="proc_g_lines"]')), 'the first page lists the seven groups, each with what is inside it (v8.16)');
  ok(await D.attr('[data-pr-check="proc_start"]', 'data-pr-total') === '15' && await D.count('[data-pr-check="proc_start"] [data-pr-item]') === 15 && await D.count('[data-pr-one]') === 0, 'and carries the shared checklist of 15, with no sheet of its own');
  // lidocaine
  ok(/Type a weight/.test(await D.txt('[data-pr-lido-out]')), 'the lidocaine tool waits for a weight');
  await page.fill('[data-pr-wt]', '70'); await page.waitForTimeout(60);
  const lido = await page.$$eval('[data-pr-lido]', a => a.map(e => e.getAttribute('data-mg') + '/' + e.getAttribute('data-ml') + '/' + e.querySelector('b').textContent));
  ok(lido.join() === '300/30/30 mL,300/15/15 mL,490/49/49 mL,490/24.5/24.5 mL' && /the ceiling/.test(await D.txt('[data-pr-lido="0"]')) && /210 mg/.test(await D.txt('[data-pr-lido-out]')), '70 kg: 30 and 15 mL plain at the ceiling, 49 and 24.5 mL with adrenaline, and the cautious 3 mg/kg beside them');
  await page.fill('[data-pr-wt]', '10'); await page.waitForTimeout(60);
  ok(await D.count('[data-pr-lido-err]') === 1 && await D.count('[data-pr-lido]') === 0, 'a weight outside the range is refused, with no numbers shown');
  await page.fill('[data-pr-wt]', '55,5'); await page.waitForTimeout(60);
  ok(await D.attr('[data-pr-lido="0"]', 'data-mg') === '250' && await D.attr('[data-pr-lido="0"]', 'data-ml') === '24.9', 'a comma is read as a decimal point and the volume is rounded down, never up');
  await page.click('[data-pc-go="proc_g_abdo"]'); await page.waitForSelector('.learn-body[data-topic="proc_g_abdo"]');
  await page.click('[data-ph-go="proc_para"]'); await page.waitForSelector('.learn-body[data-topic="proc_para"]');
  ok(/Paracentesis/.test(await D.txt('.learn-body h2, .learn-body h1')), 'a group opens its hub, and a card on the hub opens the page');

  // ================================================================ every page
  const goTargets = new Set();
  for (const r of K.recs) {
    await D.go(r.id); const tag = r.id + ': ';
    await page.$$eval('.learn-body details.edu-sec', a => a.forEach(d => { d.open = true; })); await page.waitForTimeout(30);   // v8.16: on the intubation page these tools sit inside sections
    ok(await D.count('[data-pr-glance="' + r.id + '"] .pr-card.ind li') === r.ind && await D.count('[data-pr-glance="' + r.id + '"] ul.pr-abs li') === r.abs && await D.count('[data-pr-glance="' + r.id + '"] ul.pr-rel li') === r.rel && await D.count('[data-pr-glance="' + r.id + '"] .pr-num') === r.nums, tag + 'indications, the two kinds of contraindication and the numbers at a glance');
    ok(await D.count('[data-pr-ap="' + r.id + '"] [data-pr-ap-btn]') === r.aps.length && await D.count('[data-pr-ap="' + r.id + '"] [data-pr-ap-btn][aria-checked="true"]') === 1, tag + 'one approach chosen out of ' + r.aps.length);
    let good = true, figs = 0, clip = '';
    for (let i = 0; i < r.aps.length; i++) {
      await page.click('[data-pr-ap-btn="' + r.aps[i] + '"]'); await page.waitForTimeout(25);
      const s = await page.$eval('[data-pr-ap="' + r.id + '"]', (root) => { const out = root.querySelector('[data-pr-ap-out]'), pic = root.querySelector('.pr-pic'), svg = pic.querySelector('svg.pf-svg'); let bad = '';
        if (svg && !pic.hidden) svg.querySelectorAll('text').forEach(t => { const b = t.getBBox(); if (b.x < -0.5 || b.y < -0.5 || b.x + b.width > 340.5 || b.y + b.height > 230.5) bad += t.textContent + ';'; });
        return { on: out.getAttribute('data-pr-ap-on'), h: out.querySelector('h4').textContent, subs: out.querySelectorAll('.pr-sub').length, fig: !!svg && !pic.hidden, cap: (pic.querySelector('[data-pr-cap]') || {}).textContent || '', one: root.querySelector('.pr-two').classList.contains('one'), hi: svg ? svg.querySelectorAll('.pf-needle.on, .pf-spot.on').length : 0, bad: bad }; });
      if (s.on !== r.aps[i] || s.h !== r.names[i] || s.subs < 4) good = false;
      if (s.fig) { figs++; if (s.cap.length < 40 || s.hi < 1 || s.one) good = false; clip += s.bad; } else if (!s.one) good = false;
    }
    ok(good, tag + 'each approach shows its name, landmarks, technique, and the case for and against');
    ok(r.fig ? figs >= 1 && clip === '' : figs === 0, tag + (r.fig ? 'a landmark drawing with the chosen site marked, a caption under it, and every label inside the frame' + (clip ? ' (' + clip + ')' : '') : 'no drawing, and the text takes the full width'));
    await page.click('[data-pr-cmp="' + r.id + '"] summary'); await page.waitForTimeout(25);
    ok(await D.count('[data-pr-cmp="' + r.id + '"] tbody tr') === r.aps.length, tag + 'side by side: a row for each approach');
    ok(await D.attr('[data-pr-check="' + r.id + '"]', 'data-pr-total') === String(r.checks) && await D.count('[data-pr-check="' + r.id + '"] [data-pr-item]') === r.checks && await D.count('[data-pr-check="' + r.id + '"] [data-pr-phase]') === r.phases && await page.$$eval('[data-pr-check="' + r.id + '"] label', a => a.every(l => document.getElementById(l.getAttribute('for')))), tag + r.checks + ' labelled tick boxes in ' + r.phases + ' phases');
    ok(await D.count('[data-pr-save="' + r.id + '"]') === 1 && await D.count('[data-pr-prev="' + r.id + '"]') === 1 && await D.over() <= 0, tag + 'a sheet to save and preview, and the page does not scroll sideways');
    (await page.$$eval('.learn-body [data-go-topic]', a => a.map(e => e.getAttribute('data-go-topic')))).forEach(t => goTargets.add(t));
  }
  let missing = '';
  for (const t of goTargets) { await page.evaluate((x) => window.__pft.setMode('learn', { topic: x }), t); await page.waitForTimeout(60); if (!(await D.count('.learn-body[data-topic="' + t + '"]'))) missing += t + ' '; }
  ok(goTargets.size >= 25 && missing === '', 'every “see also” on the ' + K.recs.length + ' pages opens a page that exists (' + goTargets.size + ' targets' + (missing ? '; missing ' + missing : '') + ')');

  // ================================================================ the approach picker and its drawings
  await D.go('proc_cvc'); await page.click('[data-pr-ap-btn="ij"]');
  ok(await D.attr('.pr-pic svg', 'data-pf-panel') === 'neck' && /apex of the triangle/.test(await D.txt('.pr-pic svg')) && /nipple/.test(await D.txt('[data-pr-cap]')), 'central line, internal jugular: the neck, the apex of the triangle, aim at the nipple');
  await page.click('[data-pr-ap-btn="sc"]');
  ok(await D.attr('.pr-pic svg', 'data-pf-panel') === 'clavicle' && /medial third/.test(await D.txt('.pr-pic svg')) && /sternal notch/.test(await D.txt('[data-pr-cap]')) && /Subclavian/.test(await D.txt('[data-pr-ap-out] h4')), 'subclavian: the clavicle in thirds, aim at the sternal notch');
  await page.click('[data-pr-ap-btn="fem"]');
  ok(await D.attr('.pr-pic svg', 'data-pf-panel') === 'groin' && /nerveartery|nerve.*artery.*vein/.test(await D.txt('.pr-pic svg')) && /inside the pulse/.test(await D.txt('[data-pr-cap]')), 'femoral: nerve, artery, vein, and the vein inside the pulse');
  await D.go('proc_lp'); await D.go('proc_cvc');
  ok(await D.attr('[data-pr-ap-btn="fem"]', 'aria-checked') === 'true' && await D.attr('.pr-pic svg', 'data-pf-panel') === 'groin', 'the approach chosen is still chosen on coming back to the page');
  await D.go('proc_art'); await page.click('[data-pr-ap-btn="radial"]'); const wrist = await D.attr('.pr-pic svg', 'data-pf-panel');
  await page.click('[data-pr-ap-btn="femoral"]'); const groin = await D.attr('.pr-pic svg', 'data-pf-panel'), capA = await D.txt('[data-pr-cap]');
  await page.click('[data-pr-ap-btn="axillary"]');
  ok(wrist === 'wrist' && groin === 'groin' && /never above the ligament/.test(capA) && await page.$eval('.pr-pic', e => e.hidden) && await page.$eval('[data-pr-ap] .pr-two', e => e.classList.contains('one')), 'arterial line: the wrist, the groin for the femoral, and no drawing where there is none to show');
  await D.go('proc_lp'); await page.click('[data-pr-ap-btn="landmark"]'); const lpA = await D.count('.pr-pic .pf-probe');
  await page.click('[data-pr-ap-btn="us"]');
  ok(lpA === 0 && await D.count('.pr-pic .pf-probe') === 1 && /L3–4/.test(await D.txt('.pr-pic svg')) && /iliac crests/.test(await D.txt('.pr-pic svg')) && /depth/.test(await D.txt('.pr-pic svg')), 'lumbar puncture: the spine from the side with the iliac crest line; ultrasound adds the probe and the depth');
  await D.go('proc_thora'); await page.click('[data-pr-ap-btn="usmark"]'); const tA = await D.txt('.pr-pic .pf-spot.on');
  await page.click('[data-pr-ap-btn="supine"]'); const tB = await D.txt('.pr-pic .pf-spot.on');
  ok(/posterior/.test(tA) && /supine/.test(tB) && /V/.test(await D.txt('.pr-pic svg')) && /over the top of the rib below/.test(await D.txt('[data-pr-cap]')), 'thoracentesis: the bundle under the rib, and the site moves from the back to the side when supine');
  await D.go('proc_decomp'); await page.click('[data-pr-ap-btn="needleant"]'); const dA = await D.txt('.pr-pic .pf-spot.on');
  await page.click('[data-pr-ap-btn="finger"]');
  ok(/2nd space/.test(dA) && /4th–5th space/.test(await D.txt('.pr-pic .pf-spot.on')) && await D.count('.pr-pic .pf-safe') === 1, 'decompression: the second space in front, or the fourth to fifth in the triangle of safety');
  await D.go('proc_cric'); await page.click('[data-pr-ap-btn="cricv"]');
  ok(await D.count('.pr-pic .pf-cut') === 1 && /stab here/.test(await D.txt('.pr-pic .pf-spot.on')) && /cricothyroid membrane/.test(await D.txt('.pr-pic svg')), 'front-of-neck airway: the membrane marked, and the vertical incision when the neck cannot be felt');
  await D.go('proc_para'); await page.click('[data-pr-ap-btn="midline"]'); const pA = await D.txt('.pr-pic .pf-spot.on');
  await page.click('[data-pr-ap-btn="llq"]');
  ok(/midline/.test(pA) && /left lower quadrant/.test(await D.txt('.pr-pic .pf-spot.on')) && /epigastric/.test(await D.txt('.pr-pic svg')), 'paracentesis: the abdomen with the epigastric arteries and the chosen site');
  await D.go('proc_peri'); await page.click('[data-pr-ap-btn="sub"]'); const hA = await D.count('.pr-pic .pf-needle.on');
  await page.click('[data-pr-ap-btn="para"]');
  ok(hA === 1 && await D.count('.pr-pic .pf-needle.on') === 0 && /parasternal/.test(await D.txt('.pr-pic .pf-spot.on')) && /internal mammary/.test(await D.txt('.pr-pic svg')), 'pericardiocentesis: three routes on one chest, one marked at a time');
  await D.go('proc_ctube'); await page.click('[data-pr-ap-btn="blunt"]');
  ok(await D.count('[data-pr-ap-out] ol li') >= 6 && /Finger sweep/.test(await D.txt('[data-pr-ap-out] ol')) && await D.count('.learn-body h3:text("The procedure, in order")') === 0, 'chest tube: each technique carries its own steps');

  // ================================================================ the checklist
  await D.go('proc_lp'); const total = K.recs.filter(r => r.id === 'proc_lp')[0].checks;
  const store0 = await page.evaluate(() => JSON.stringify(Object.assign({}, localStorage)) + '|' + JSON.stringify(Object.assign({}, sessionStorage)));
  const tick = async (n) => { const boxes = page.locator('[data-pr-check="proc_lp"] [data-pr-item]'); for (let i = 0; i < n; i++) { if (!(await boxes.nth(i).isChecked())) await boxes.nth(i).check(); } };
  ok(/^0 of 16$/.test(await D.txt('[data-pr-check="proc_lp"] [data-pr-done]')) && total === 16, 'the lumbar puncture checklist starts at 0 of 16');
  await tick(5);
  ok(/^5 of 16$/.test(await D.txt('[data-pr-check="proc_lp"] [data-pr-done]')) && await page.$eval('[data-pr-check="proc_lp"] [data-pr-phase="0"]', e => e.classList.contains('done')) && /^5\/5$/.test(await D.txt('[data-pr-check="proc_lp"] [data-pr-phase="0"] .pr-phase-n')) && !(await page.$eval('[data-pr-check="proc_lp"] [data-pr-phase="1"]', e => e.classList.contains('done'))), 'five ticks finish the first phase, and it says so');
  await page.waitForTimeout(320);
  const barW = await page.$eval('[data-pr-check="proc_lp"] .pr-bar i', e => e.getBoundingClientRect().width / e.parentNode.getBoundingClientRect().width);
  ok(Math.abs(barW - 5 / 16) < 0.02 && await D.css('[data-pr-check="proc_lp"] .pr-check-head', 'position') === 'sticky', 'the bar shows the fraction done and stays in view while scrolling');
  await page.click('[data-pr-check="proc_lp"] label >> nth=7');
  ok(/^6 of 16$/.test(await D.txt('[data-pr-check="proc_lp"] [data-pr-done]')), 'a tap on the words ticks the box');
  ok(await page.evaluate(() => JSON.stringify(Object.assign({}, localStorage)) + '|' + JSON.stringify(Object.assign({}, sessionStorage))) === store0, 'ticking writes nothing to storage');
  await D.go('proc_cvc'); await D.go('proc_lp');
  ok(/^6 of 16$/.test(await D.txt('[data-pr-check="proc_lp"] [data-pr-done]')) && await page.locator('[data-pr-check="proc_lp"] [data-pr-item]').nth(7).isChecked() && /^0 of /.test(await page.evaluate(() => { window.__pft.setMode('learn', { topic: 'proc_cvc' }); return document.querySelector('[data-pr-check="proc_cvc"] [data-pr-done]').textContent; })), 'the ticks are kept for the session, each page its own');
  await D.go('proc_lp'); await tick(16);
  ok(/^16 of 16$/.test(await D.txt('[data-pr-check="proc_lp"] [data-pr-done]')) && await page.$eval('[data-pr-check="proc_lp"]', e => e.classList.contains('done')) && await D.count('[data-pr-check="proc_lp"] [data-pr-phase].done') === 4, 'all sixteen: the list is complete');
  await page.click('[data-pr-reset="proc_lp"]');
  ok(/^0 of 16$/.test(await D.txt('[data-pr-check="proc_lp"] [data-pr-done]')) && await page.$$eval('[data-pr-check="proc_lp"] [data-pr-item]', a => a.every(c => !c.checked)) && !(await page.$eval('[data-pr-check="proc_lp"]', e => e.classList.contains('done'))), 'Clear empties it for the next patient');
  await page.reload(); await page.waitForSelector('[data-home]'); await D.go('proc_lp');
  ok(/^0 of 16$/.test(await D.txt('[data-pr-check="proc_lp"] [data-pr-done]')), 'and nothing survives closing the app');

  // ================================================================ the one-pager: preview
  await page.click('[data-pr-prev="proc_lp"] summary'); await page.waitForFunction(() => { const s = document.querySelector('.pr-one-stage'); return s && s.getAttribute('data-pr-h'); });
  const pv = await page.$eval('[data-pr-one="proc_lp"]', (root) => { const stage = root.querySelector('.pr-one-stage'), host = root.querySelector('.pr-one-hold'), sh = host.shadowRoot, sheet = sh.querySelector('.op-sheet'), li = sheet.querySelector('.op-sec li');
    return { shadow: !!sh, style: !!sh.querySelector('style'), k: +stage.getAttribute('data-pr-k'), h: +stage.getAttribute('data-pr-h'), w: sheet.offsetWidth, sw: stage.clientWidth, stH: stage.getBoundingClientRect().height, color: getComputedStyle(sheet).color, bg: getComputedStyle(sheet).backgroundColor, liF: getComputedStyle(li).fontSize, shF: getComputedStyle(sheet).fontSize, liC: getComputedStyle(li).color, h2: [...sheet.querySelectorAll('h2')].map(x => x.textContent).join('|'), boxes: sheet.querySelectorAll('.op-check li').length }; });
  ok(pv.shadow && pv.style && pv.w === 816 && pv.h >= 1056 && pv.h <= 1057 && Math.abs(pv.k - Math.min(1, pv.sw / 816)) < 0.01 && Math.abs(pv.stH - pv.h * pv.k) < 2, 'the preview is the letter sheet itself, scaled to the width of the page');
  ok(pv.bg === 'rgb(255, 255, 255)' && pv.color === 'rgb(51, 63, 72)' && pv.liC === pv.color && pv.liF === pv.shF && parseFloat(pv.shF) >= 8.5, 'the page’s own styles do not reach into the sheet: its ink, its paper, one type size of at least 8.5 px');
  ok(pv.h2 === 'Indications|Contraindications|How the space is found|Steps|Checklist|Monitoring|Complications|Pearls|Numbers' && pv.boxes === 16, 'nine sections, with a box for each of the sixteen checks');

  // ================================================================ the one-pager: save
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-pr-save="proc_lp"]')]);
  const saved = fs.readFileSync(await dl.path(), 'utf8'), want = await page.evaluate(() => window.PFT_PROC.onePager('proc_lp'));
  ok(dl.suggestedFilename() === 'lumbar-puncture-one-pager.html' && saved === want && /^<!doctype html>/.test(saved) && /Lumbar puncture · one-pager<\/title>/.test(saved), 'Save hands over a whole page named for the procedure');

  // every saved sheet, opened on its own: one letter page on screen and in print
  const sheet = await ctx.newPage(); await sheet.setViewportSize({ width: 900, height: 1200 }); await sheet.route('**/fonts.googleapis.com/**', r => r.abort());
  const docs = await page.evaluate(() => window.PFT_PROC.ORDER.filter(id => !window.PFT_PROC.P[id].blocks).map(id => [id, window.PFT_PROC.onePager(id)]));
  let tall = '', small = '', pages = '', wide = '';
  for (const d of docs) {
    await sheet.setContent(d[1], { waitUntil: 'load' }); await sheet.waitForTimeout(40);
    const m = await sheet.evaluate(() => { const s = document.querySelector('.op-sheet'); return { h: s.offsetHeight, w: s.offsetWidth, f: parseFloat(getComputedStyle(s).fontSize), over: document.documentElement.scrollWidth - document.documentElement.clientWidth, clip: [...s.querySelectorAll('td, li')].some(e => e.scrollWidth > e.clientWidth + 1) }; });
    if (m.h > 1057 || m.h < 1056) tall += d[0] + ':' + m.h + ' '; if (m.f < 8.5) small += d[0] + ':' + m.f + ' '; if (m.w !== 816 || m.over > 0 || m.clip) wide += d[0] + ' ';
    const pdf = await sheet.pdf({ preferCSSPageSize: true, printBackground: true }); const n = (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length; if (n !== 1) pages += d[0] + ':' + n + ' ';
  }
  ok(docs.length === 23 && tall === '' && wide === '', 'all 23 sheets are exactly one letter page on screen, nothing cut off at the side' + (tall || wide ? ' (' + tall + wide + ')' : ''));
  ok(small === '', 'none has to drop below 8.5 px type to fit' + (small ? ' (' + small + ')' : ''));
  ok(pages === '', 'and each prints as a single page' + (pages ? ' (' + pages + ')' : ''));
  // a wider typeface on the reader's machine: the sheet steps down and still fits
  await sheet.setContent(docs[0][1].replace('</style>', '.op-sheet{font-family:"DejaVu Sans",Verdana,sans-serif !important;letter-spacing:.02em}</style>'), { waitUntil: 'load' }); await sheet.waitForTimeout(60);
  const wideFit = await sheet.evaluate(() => { const s = document.querySelector('.op-sheet'); return { h: s.offsetHeight, f: parseFloat(getComputedStyle(s).fontSize) }; });
  ok(wideFit.h <= 1057 && wideFit.f >= 7 && wideFit.f < 12, 'a wider typeface on the reader’s machine: the type steps down and the sheet is still one page');
  await sheet.close();

  // ================================================================ the dark theme, on a phone
  const pctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: 'dark', deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const ph = await pctx.newPage(); const perr = []; ph.on('pageerror', e => perr.push(e.message)); const M = mk(ph);
  await ph.goto(FILE); await ph.waitForSelector('[data-home]');
  const ptok = (p) => ph.evaluate((n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim(), p);
  ok(await ptok('--accent') === '#E67A2E' && await ptok('--brand') === '#BF5700' && await M.css('body', 'backgroundColor') === 'rgb(30, 38, 44)' && await ptok('--ink') === '#F4F2EC', 'dark: charcoal ground, a lighter orange for text and lines, the solid orange unchanged');
  await toSide(ph, 'pulm');
  ok(await M.css('.tb[aria-current="page"]', 'backgroundColor') === 'rgb(191, 87, 0)' && await M.css('[data-home-tile="interpret"]', 'backgroundColor') !== 'rgb(191, 87, 0)', 'the active tab is solid burnt orange; the interpreter tile no longer is (v8.33)');
  await toSide(ph, 'cc');
  const prow = await ph.$$eval('[data-home-grid] > [data-home-tile]', a => { const m = {}; a.forEach(e => { const y = Math.round(e.getBoundingClientRect().top); m[y] = (m[y] || 0) + 1; }); return Object.keys(m).sort((x, y) => x - y).map(k => m[k]); });
  ok(prow.join() === '1,2,2,1,2,2,1,2,2,1,1,2,2' && await M.over() <= 0, 'phone, the critical care side: tiles two to a row (' + prow.join() + ')');
  const ptints = await ph.$$eval('[data-home-grid="circulation"] > [data-home-tile].learn', a => a.map(e => getComputedStyle(e).backgroundColor));
  ok(new Set(ptints).size === 2 && ptints[0] !== ptints[1] && ptints[0] !== ptints[2] && ptints[0] === ptints[3], 'and the two tones make a chequer');
  await M.go('proc_cvc');
  ok(await M.over() <= 0 && await ph.$eval('[data-pr-ap] .pr-two', e => getComputedStyle(e).gridTemplateColumns.split(' ').length) === 1 && await ph.$eval('.pr-pic svg', e => e.getBoundingClientRect().width) <= 390, 'phone: the drawing sits above the text and nothing runs off the side');
  ok(await M.css('.pr-pic svg', 'backgroundColor') === 'rgb(51, 63, 72)' && await ph.$eval('.pr-pic svg .pf-t', e => getComputedStyle(e).fill) === 'rgb(205, 212, 217)', 'the drawing takes the dark theme: charcoal ground, pale labels');
  await ph.click('[data-pr-cmp="proc_cvc"] summary'); await ph.waitForTimeout(60);
  ok(await M.over() <= 0 && await ph.$eval('[data-pr-cmp="proc_cvc"] .tbl-wrap', e => { const t = e.querySelector('table'), td = t.querySelector('td'); return e.scrollWidth <= e.clientWidth + 1 && getComputedStyle(t).display === 'block' && getComputedStyle(t.querySelector('tbody tr')).display === 'grid' && getComputedStyle(td, '::before').content === '"' + td.getAttribute('data-label') + '"'; }), 'the side-by-side table becomes a card for each row on a phone, each cell labelled by its column, and nothing scrolls sideways');
  await ph.tap('[data-pr-check="proc_cvc"] [data-pr-item] >> nth=0');
  ok(/^1 of 21$/.test(await M.txt('[data-pr-check="proc_cvc"] [data-pr-done]')) && await ph.$eval('[data-pr-check="proc_cvc"] [data-pr-item]', e => e.getBoundingClientRect().width >= 20), 'a tick box is big enough to tap');
  await ph.click('[data-pr-prev="proc_cvc"] summary'); await ph.waitForFunction(() => { const s = document.querySelector('.pr-one-stage'); return s && s.getAttribute('data-pr-h'); });
  const ppv = await ph.$eval('[data-pr-one="proc_cvc"]', (root) => { const stage = root.querySelector('.pr-one-stage'), sheet = root.querySelector('.pr-one-hold').shadowRoot.querySelector('.op-sheet'); return { k: +stage.getAttribute('data-pr-k'), sw: stage.clientWidth, color: getComputedStyle(sheet).color, bg: getComputedStyle(sheet).backgroundColor, liC: getComputedStyle(sheet.querySelector('li')).color, h: sheet.offsetHeight }; });
  ok(ppv.k < 0.5 && Math.abs(ppv.k - ppv.sw / 816) < 0.01 && ppv.bg === 'rgb(255, 255, 255)' && ppv.color === 'rgb(51, 63, 72)' && ppv.liC === ppv.color && ppv.h <= 1057 && await M.over() <= 0, 'phone, dark: the sheet is shown whole as white paper with dark ink');
  await M.go('proc_start');
  ok(await M.over() <= 0 && await M.count('[data-pc] [data-pc-go]') === 8 && await ph.$eval('[data-pc-go="proc_g_lines"] .ix-s', e => e.scrollWidth >= e.clientWidth), 'phone: the seven groups are one column of rows');

  ok(errs.length === 0 && perr.length === 0, 'no script errors' + (errs.concat(perr).length ? ': ' + errs.concat(perr).slice(0, 3).join(' | ') : ''));
  console.log('e2e16 ' + passes + ' passed, ' + fails + ' failed');
  await browser.close();
  process.exit(fails ? 1 : 0);
})();
