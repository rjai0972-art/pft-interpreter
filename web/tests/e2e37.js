// v8.38 in the browser: the PFT form made smaller still. A date is a small box of numbers with the device's calendar behind a
// button; on a phone the details fit two short rows, the values table (with a prior study) stays inside the card, and names
// and choices that wrapped have short forms drawn by the stylesheet, their full text kept in the page.
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const path = require('path');
const URL = 'file://' + path.resolve(__dirname, '..', 'dist', 'PulmCritDaddy_standalone.html');
let fails = 0, passes = 0; const ok = (c, m) => { if (c) passes++; else { fails++; console.log('FAIL:', m); } };
(async () => {
  const b = await chromium.launch(); const errs = [];
  const open = async (w, h, all) => { const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: w < 500 }), pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(e.message.slice(0, 160)));
    await pg.goto(URL); await pg.waitForSelector('[data-home]'); await pg.evaluate((all) => { const s = window.__pft.state; (all ? Object.keys(s.tests) : ['spiro', 'vol', 'dlco']).forEach(k => { s.tests[k] = true; }); window.__pft.setMode('case'); }, all); await pg.waitForSelector('#sec-dlco'); await pg.waitForTimeout(150);
    return { pg, ctx, st: (f) => pg.evaluate(new Function('return (' + f + ')(window.__pft.state)')) }; };
  const T = '[data-field="ctx.date"] [data-date-text]', type = async (pg, sel, v) => { await pg.fill(sel, v); await pg.press(sel, 'Tab'); await pg.waitForTimeout(120); };
  try {
    /* ---------------------------------------------------------------- the date box */
    const D = await open(1280, 900), pg = D.pg, now = new Date(), today = (now.getMonth() + 1) + '/' + now.getDate() + '/' + now.getFullYear();
    ok(await pg.$eval(T, e => e.value) === today && await pg.$eval(T, e => e.getAttribute('inputmode')) === 'numeric' && await pg.$$eval('[data-field="ctx.date"] input[type="date"]', a => a.length) === 1, 'the study date is a box of numbers (today, as m/d/yyyy) with the device’s calendar kept beside it');
    await type(pg, T, '3/5/2025'); ok(await D.st('s => s.ctx.date') === '2025-03-05' && await pg.$eval(T, e => e.value) === '3/5/2025', 'a typed date is taken');
    await type(pg, T, '122726'); ok(await D.st('s => s.ctx.date') === '2026-12-27' && await pg.$eval(T, e => e.value) === '12/27/2026', 'six digits without slashes are a date too');
    await type(pg, T, '2026-01-09'); ok(await D.st('s => s.ctx.date') === '2026-01-09' && await pg.$eval(T, e => e.value) === '1/9/2026', 'and so is year-month-day');
    await type(pg, T, '2/30/2026'); ok(await D.st('s => s.ctx.date') === '2026-01-09' && await pg.$eval(T, e => e.value) === '1/9/2026', 'a date that does not exist is refused and the box goes back');
    await pg.fill(T, ''); await pg.type(T, '0412'); ok(await pg.$eval(T, e => e.value) === '04/12/', 'slashes are put in while typing'); await pg.type(T, '2024'); await pg.press(T, 'Tab'); await pg.waitForTimeout(120);
    ok(await D.st('s => s.ctx.date') === '2024-04-12', 'typed straight through, digits only');
    await pg.fill('[data-field="ctx.date"] input[type="date"]', '2023-11-02'); await pg.waitForTimeout(150);
    ok(await D.st('s => s.ctx.date') === '2023-11-02' && await pg.$eval(T, e => e.value) === '11/2/2023', 'a date picked from the calendar shows in the box');
    await type(pg, T, ''); ok(await D.st('s => s.ctx.date') === '', 'the date can be cleared');
    await pg.evaluate(() => { const c = [...document.querySelectorAll('#sec-spiro input[type=checkbox]')].filter(x => /Prior study/.test(x.parentElement.textContent))[0]; if (c && !c.checked) c.click(); }); await pg.waitForTimeout(250);
    await pg.fill('[data-prior-date="1"]', '2025-06-01'); await pg.waitForTimeout(150);
    ok(await D.st('s => s.prior.list[0].date') === '2025-06-01' && await pg.$eval('[data-prior-hd="1"] [data-date-text]', e => e.value) === '6/1/2025', 'the prior study’s date is the same small box');
    ok(await pg.evaluate(() => { const l = [...document.querySelectorAll('.tsec .prm-l')].filter(x => x.textContent === 'Hemoglobin')[0], x = document.querySelector('.tsec-x'); return getComputedStyle(l).fontSize !== '0px' && getComputedStyle(x).fontSize !== '0px' && getComputedStyle(l, '::after').content === 'none'; }), 'on a wide screen names and choices are written in full');
    await D.ctx.close();
    /* ---------------------------------------------------------------- a phone */
    const P = await open(393, 852), pp = P.pg;
    const strip = await pp.evaluate(() => { const c = [...document.querySelectorAll('.ps-cell')].map(x => x.getBoundingClientRect()), t = document.querySelector('[data-field="ctx.date"] [data-date-text]'); return { rows: new Set(c.map(r => Math.round(r.bottom / 10))).size, h: Math.round(document.querySelector('.pstrip').getBoundingClientRect().height), right: Math.max(...c.map(r => r.right)), dw: Math.round(t.getBoundingClientRect().width), clip: t.scrollWidth - t.clientWidth, num: [...document.querySelectorAll('.ps-cell .ix-c input')].map(i => Math.round(i.getBoundingClientRect().width)) }; });
    ok(strip.rows === 2 && strip.h <= 100 && strip.right <= 393 && strip.dw <= 100 && strip.clip <= 0 && strip.num.every(w => w <= 60), 'phone: date, age, sex, smoking, height and weight fit two short rows; the date shows whole in a small box: ' + JSON.stringify(strip));
    await pp.evaluate(() => { document.querySelectorAll('.tsec input[type=checkbox]').forEach(c => { if (/Values|Prior study/.test(c.parentElement.textContent) && !c.checked) c.click(); }); }); await pp.waitForTimeout(400);
    const tabs = await pp.evaluate(() => [...document.querySelectorAll('table.ct')].map(t => ({ r: Math.round(t.getBoundingClientRect().right), w: Math.round(t.parentElement.getBoundingClientRect().right), box: Math.max(...[...t.querySelectorAll('.ix-c input')].map(i => i.getBoundingClientRect().width)), pri: t.querySelectorAll('.ct-grp.pri').length })));
    ok(tabs.length === 3 && tabs.every(t => t.pri === 1 && t.r <= t.w && t.box <= 62), 'the values table, with a prior study beside this one, stays inside the card; no box is wider than 62: ' + JSON.stringify(tabs));
    const sh = await pp.evaluate(() => { const lab = (t) => [...document.querySelectorAll('.tsec .prm-l')].filter(x => x.textContent === t)[0], row = (t) => lab(t).closest('.ix'), one = (r) => new Set([...r.querySelectorAll('.ix-seg > *')].map(x => Math.round(x.getBoundingClientRect().top))).size;
      const rep = row('Reported as'), hb = row('Hemoglobin'), c0 = rep.querySelector('.ch'); return { repLines: one(rep), hbLines: one(hb), repH: Math.round(rep.getBoundingClientRect().height), hbH: Math.round(hb.getBoundingClientRect().height), s: c0.getAttribute('data-s'), text: c0.textContent, after: getComputedStyle(c0, '::after').content.replace(/ \/ ""$/, ''), labS: lab('Hemoglobin').getAttribute('data-s'), labFs: getComputedStyle(lab('Hemoglobin')).fontSize, kco: lab('KCO (DLCO/VA)').getAttribute('data-s') }; });
    ok(sh.repLines === 1 && sh.hbLines === 1 && sh.repH <= 44 && sh.hbH <= 44 && sh.s === 'Uncorrected' && sh.text === 'Not corrected for Hb' && /Uncorrected/.test(sh.after) && sh.labS === 'Hb' && sh.labFs === '0px' && sh.kco === 'KCO', 'the haemoglobin-correction row and its neighbours are one line each, under short names, the full words kept: ' + JSON.stringify(sh));
    const x = await pp.$eval('#sec-vol .tsec-x', e => ({ fs: getComputedStyle(e).fontSize, after: getComputedStyle(e, '::after').content, label: e.getAttribute('aria-label'), top: Math.round(e.getBoundingClientRect().top), ttop: Math.round(e.closest('summary').querySelector('h2, h3, .tsec-t, b').getBoundingClientRect().top) }));
    ok(x.fs === '0px' && x.after === '"✕"' && /^Remove /.test(x.label) && Math.abs(x.top - x.ttop) < 16, 'a section’s heading is one line: remove is a cross, still named for readers: ' + JSON.stringify(x));
    await pp.click('#sec-vol .tsec-x'); await pp.waitForTimeout(250); ok(await pp.$$eval('#sec-vol', a => a.length) === 0 && await P.st('s => s.tests.vol') === false, 'and the cross still removes the section');
    await P.ctx.close();
    const A = await open(393, 852, true), pa = A.pg;
    await pa.evaluate(() => { document.querySelectorAll('.tsec').forEach(d => { d.open = true; }); document.querySelectorAll('.tsec input[type=checkbox]').forEach(c => { if (/Values|Prior study/.test(c.parentElement.textContent) && !c.checked) c.click(); }); document.querySelectorAll('.more-btn').forEach(m => m.click()); }); await pa.waitForTimeout(500);
    const all = await pa.evaluate(() => ({ over: document.documentElement.scrollWidth - document.documentElement.clientWidth, wraps: [...document.querySelectorAll('.tsec .ix-l .prm-l')].filter(l => l.offsetParent && l.getBoundingClientRect().height > 34).map(l => l.textContent), n: document.querySelectorAll('.tsec').length }));
    ok(all.over <= 0 && all.n >= 10 && all.wraps.length === 0, 'with every study on the page, values, priors and the extra rows shown, nothing is wider than the screen and no row name runs past two lines: ' + JSON.stringify(all).slice(0, 300));
    await A.ctx.close();
    ok(errs.length === 0, 'no console errors: ' + errs.slice(0, 3).join(' | '));
  } catch (e) { fails++; console.error(e); }
  await b.close(); console.log('e2e37: ' + passes + ' passed, ' + fails + ' failed'); process.exit(fails ? 1 : 0);
})();
