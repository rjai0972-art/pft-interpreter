// v8.37 in the browser: the PFT form on a phone. A row's grades share one line in six fixed columns, under short names drawn by
// the stylesheet (the button's own text stays whole); the report is a dock at the foot of the screen, above the tab bar, that
// stays put while the form scrolls and folds down to one line. On a wide screen nothing changes.
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const path = require('path');
const URL = 'file://' + path.resolve(__dirname, '..', 'dist', 'PulmCritDaddy_standalone.html');
let fails = 0, passes = 0; const ok = (c, m) => { if (c) passes++; else { fails++; console.log('FAIL:', m); } };
(async () => {
  const b = await chromium.launch(); const errs = [];
  const open = async (w, h) => { const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: w < 500 }), pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(e.message.slice(0, 160)));
    await pg.goto(URL); await pg.waitForSelector('[data-home]'); await pg.evaluate(() => { const s = window.__pft.state; s.tests.spiro = s.tests.vol = s.tests.dlco = true; window.__pft.setMode('case'); }); await pg.waitForSelector('#sec-dlco'); await pg.waitForTimeout(150); return { pg, ctx }; };
  try {
    const { pg, ctx } = await open(393, 852);
    const rows = await pg.evaluate(() => [...document.querySelectorAll('.tsec .ix')].filter(r => r.offsetParent && r.querySelector('.ix-seg .sg')).map(r => { const bs = [...r.querySelectorAll('.ix-seg .sg')].map(x => x.getBoundingClientRect()); return { id: r.getAttribute('data-field'), lines: new Set(bs.map(x => Math.round(x.top))).size, n: bs.length, right: Math.max(...bs.map(x => x.right)), minW: Math.min(...bs.map(x => x.width)), h: r.getBoundingClientRect().height }; }));
    ok(rows.length >= 9 && rows.every(r => r.lines === 1), 'phone: every row’s grades are on one line (' + rows.filter(r => r.lines !== 1).map(r => r.id).join() + ')');
    ok(rows.every(r => r.right <= 393 && r.minW >= 30 && r.h <= 44) && await pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth) <= 0, 'they stay inside the screen, each still wide enough to tap, and a row is one short line high');
    const b1 = await pg.$eval('[data-field="spiro.fev1"] .sg[data-v="mod"]', e => ({ t: e.textContent, s: e.getAttribute('data-s'), after: getComputedStyle(e, '::after').content, fs: getComputedStyle(e).fontSize, label: e.getAttribute('aria-label') }));
    ok(b1.t === 'Moderate' && b1.s === 'Mod' && b1.after === '"Mod"' && b1.fs === '0px' && /Moderate/.test(b1.label), 'a button shows a short word (Mod) and keeps its full name for readers: ' + JSON.stringify(b1));
    const col = (f, v) => pg.$eval('[data-field="' + f + '"] .sg[data-v="' + v + '"]', e => Math.round(e.getBoundingClientRect().left));
    ok(await col('spiro.ratio', 'wnl') === await col('spiro.fvc', 'wnl') && await col('spiro.ratio', 'high') === await col('spiro.fvc', 'high') && await col('spiro.fev1', 'sev') === await col('vol.tlc', 'sev') && await col('spiro.ratio', 'low') === await col('spiro.fev1', 'mild'), 'the grades line up in columns down the page: Low under Mild, High under High');
    await pg.click('[data-field="spiro.ratio"] .sg[data-v="low"]'); await pg.click('[data-field="spiro.fev1"] .sg[data-v="mod"]'); await pg.waitForTimeout(250);
    ok(await pg.$eval('[data-field="spiro.fev1"] .sg[data-v="mod"]', e => e.getAttribute('aria-pressed')) === 'true' && /Moderate obstructive defect/.test(await pg.$eval('#pv .interp', e => e.innerText)), 'tapping a small button still grades the row, and the report reads it');
    await pg.click('[data-field="spiro.fev1"] .ib'); await pg.waitForTimeout(200);
    ok(await pg.$$eval('.pop', a => a.some(e => e.offsetParent !== null || getComputedStyle(e).display !== 'none')), 'the (i) at the end of a row still opens its note'); await pg.keyboard.press('Escape'); await pg.mouse.click(5, 5); await pg.waitForTimeout(150);
    /* the dock */
    const geo = () => pg.evaluate(() => { const r = document.getElementById('pv').getBoundingClientRect(), t = document.querySelector('.tabbar').getBoundingClientRect(); return { pos: getComputedStyle(document.getElementById('pv')).position, top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), tab: Math.round(t.top), w: Math.round(r.width) }; });
    const g0 = await geo(); await pg.evaluate(() => window.scrollBy(0, 700)); await pg.waitForTimeout(150); const g1 = await geo();
    ok(g0.pos === 'fixed' && g0.bottom <= g0.tab && g0.h <= 0.36 * 852 && g0.w >= 370 && g1.top === g0.top && g1.bottom === g0.bottom, 'the report is docked above the tab bar, a third of the screen at most, and stays there while the form scrolls: ' + JSON.stringify(g0));
    ok(await pg.evaluate(() => { const i = document.querySelector('#pv .interp').getBoundingClientRect(), s = document.querySelector('#pv .pv-doc .sec').getBoundingClientRect(); return i.top < s.top; }) && await pg.$eval('#pv .pv-body', e => getComputedStyle(e).overflowY) === 'auto', 'in the dock the interpretation comes first, and the rest scrolls inside it');
    ok(await pg.evaluate(() => { window.scrollTo(0, document.documentElement.scrollHeight); const last = [...document.querySelectorAll('.tsec')].pop().getBoundingClientRect(), pv = document.getElementById('pv').getBoundingClientRect(); return last.bottom <= pv.top + 4; }), 'the end of the form can be scrolled clear of the dock');
    await pg.click('[data-pv-min]'); await pg.waitForTimeout(150); const g2 = await geo();
    ok(g2.h <= 56 && await pg.$eval('#pv', e => e.classList.contains('min')) && await pg.$eval('[data-pv-min]', e => e.getAttribute('aria-expanded')) === 'false' && await pg.$eval('[data-pv-gist]', e => e.textContent) === 'Moderate obstructive defect.' && await pg.$eval('#pv .pv-body', e => getComputedStyle(e).display) === 'none', 'folded, it is one line: the first sentence of the interpretation');
    await pg.click('[data-field="spiro.fev1"] .sg[data-v="sev"]'); await pg.waitForTimeout(250);
    ok(await pg.$eval('[data-pv-gist]', e => e.textContent) === 'Severe obstructive defect.' && await pg.$eval('#pv', e => e.classList.contains('min')), 'and that line follows the taps while it stays folded');
    await pg.reload(); await pg.waitForSelector('[data-home]'); await pg.evaluate(() => { const s = window.__pft.state; s.tests.spiro = true; window.__pft.setMode('case'); }); await pg.waitForSelector('#sec-spiro'); await pg.waitForTimeout(150);
    ok(await pg.$eval('#pv', e => e.classList.contains('min')), 'the fold is remembered');
    await pg.click('[data-pv-gist]'); await pg.waitForTimeout(150);
    ok(!(await pg.$eval('#pv', e => e.classList.contains('min'))) && await pg.$eval('[data-pv-min]', e => e.getAttribute('aria-expanded')) === 'true' && await pg.$eval('#pv .pv-body', e => getComputedStyle(e).display) !== 'none', 'tapping the line opens it again');
    await ctx.close();
    /* a narrow window with no tab bar, and a wide one */
    const T = await open(820, 1000);
    ok(await T.pg.evaluate(() => { const p = document.getElementById('pv'), r = p.getBoundingClientRect(); return getComputedStyle(p).position === 'fixed' && r.bottom <= window.innerHeight && r.bottom >= window.innerHeight - 12 && getComputedStyle(document.querySelector('[data-field="spiro.fev1"] .sg[data-v="mod"]')).fontSize !== '0px'; }), 'a narrow window without the tab bar: the dock sits at the foot, and the buttons keep their full words');
    await T.ctx.close();
    const D = await open(1280, 900);
    ok(await D.pg.evaluate(() => { const p = document.getElementById('pv'); return getComputedStyle(p).position === 'sticky' && getComputedStyle(document.querySelector('[data-pv-min]')).display === 'none' && getComputedStyle(document.querySelector('[data-pv-gist]')).display === 'none' && getComputedStyle(document.querySelector('[data-field="spiro.fev1"] .sg[data-v="mod"]'), '::after').content === 'none'; }), 'a wide screen is as it was: the report beside the form, no fold control, full words on the buttons');
    await D.ctx.close();
    ok(errs.length === 0, 'no console errors: ' + errs.slice(0, 3).join(' | '));
  } catch (e) { fails++; console.error(e); }
  await b.close(); console.log('e2e36: ' + passes + ' passed, ' + fails + ' failed'); process.exit(fails ? 1 : 0);
})();
