// v8.40 in the browser: the report reads what was tapped, and the phone form is smaller again. The first part taps the grades
// of the report that started the check (TLC above the ULN, RV and RV/TLC normal) and its neighbours and reads the docked
// report; the second measures the number boxes and the section title line at phone width.
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const path = require('path');
const URL = 'file://' + path.resolve(__dirname, '..', 'dist', 'PulmCritDaddy_standalone.html');
let fails = 0, passes = 0; const ok = (c, m) => { if (c) passes++; else { fails++; console.log('FAIL:', m); } };
(async () => {
  const b = await chromium.launch(); const errs = [];
  const open = async (w, h) => { const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: w < 500 }), pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(e.message.slice(0, 160)));
    await pg.goto(URL); await pg.waitForSelector('[data-home]'); await pg.evaluate(() => { const s = window.__pft.state; ['spiro', 'vol', 'dlco'].forEach(k => { s.tests[k] = true; }); window.__pft.setMode('case'); }); await pg.waitForSelector('#sec-dlco'); await pg.waitForTimeout(150);
    return pg; };
  const tap = async (pg, field, v) => { await pg.$eval('[data-field="' + field + '"] .sg[data-v="' + v + '"]', e => e.click()); await pg.waitForTimeout(120); };
  const report = (pg) => pg.$eval('#pv', e => e.innerText.replace(/\s+/g, ' '));
  try {
    /* ---------------------------------------------------------------- the words follow the taps (phone, short wording) */
    const pg = await open(393, 852);
    await pg.evaluate(() => { window.__pft.state.settings.wording = 'min'; window.__pft.setMode('case'); }); await pg.waitForTimeout(150);
    await tap(pg, 'vol.tlc', 'high'); await tap(pg, 'vol.rv', 'wnl'); await tap(pg, 'vol.rvtlc', 'wnl');
    let t = await report(pg);
    ok(/Increased TLC with a normal RV\/TLC \(no air trapping; favors large lungs\); FRC not entered; RV normal\./.test(t), 'TLC high, RV and RV/TLC normal: the report names the normal RV/TLC and the missing FRC');
    ok(!/RV\/TLC not entered/.test(t), 'and it no longer says "RV/TLC not entered" over an entered RV/TLC');
    ok(/TLC increased without air trapping \(RV\/TLC normal\), which favors large lungs/.test(t), 'the interpretation says the same');
    await tap(pg, 'vol.rvtlc', 'low'); t = await report(pg);
    ok(/Increased TLC with a low RV\/TLC/.test(t) && !/a normal RV\/TLC/.test(t), 'changing RV/TLC to low changes the word to low');
    await tap(pg, 'vol.rvtlc', 'high'); t = await report(pg);
    ok(/Hyperinflation \(TLC above the ULN\) with air trapping \(RV\/TLC above the ULN\); RV normal\./.test(t), 'and to high makes it hyperinflation with air trapping');
    await tap(pg, 'vol.rvtlc', 'high'); t = await report(pg);   // a second tap clears the grade
    ok(/Increased TLC; RV\/TLC not entered, so large lungs and hyperinflation cannot be told apart; RV normal\./.test(t), 'clearing RV/TLC brings back "RV/TLC not entered", now true');
    await tap(pg, 'spiro.ratio', 'high'); await tap(pg, 'spiro.fev1', 'wnl'); await tap(pg, 'spiro.fvc', 'wnl'); t = await report(pg);
    ok(/FEV1\/FVC above the ULN; FEV1 and FVC within normal limits\./.test(t) && !/FEV1\/FVC, FEV1 and FVC within normal limits/.test(t), 'a ratio tapped High is reported above the ULN, not normal');
    await tap(pg, 'spiro.ratio', 'low'); await tap(pg, 'spiro.fev1', 'mild'); await tap(pg, 'spiro.fvc', 'sev'); t = await report(pg);
    ok(/FEV1\/FVC below the LLN with mild reduction in FEV1 and severe reduction in FVC/.test(t) && /Mild obstructive defect with an increased TLC/.test(t), 'FEV1 and FVC keep their own grades, and the increased TLC follows the obstruction');
    await tap(pg, 'dlco.dlco', 'mod'); await tap(pg, 'dlco.va', 'high'); await tap(pg, 'dlco.kco', 'low'); t = await report(pg);
    ok(/Moderately reduced/.test(t) && /VA increased, KCO reduced/.test(t) && /KCO reduced with an increased VA/.test(t) && !/a normal VA/.test(t), 'diffusion: the grade, an increased VA and a reduced KCO as tapped');

    /* ---------------------------------------------------------------- the phone form, smaller again */
    for (let i = 0; i < 4; i++) { const more = await pg.evaluate(() => { const c = [...document.querySelectorAll('.tsec input[type=checkbox]')].find(x => /Values/.test(x.parentElement.textContent || '') && !x.checked); if (c) c.click(); return !!c; }); await pg.waitForTimeout(250); if (!more) break; }
    const m = await pg.evaluate(() => {
      const r = (el) => { const q = el.getBoundingClientRect(); return { w: Math.round(q.width), h: Math.round(q.height), right: Math.round(q.right) }; };
      const nums = [...document.querySelectorAll('.tsec table.ct input.num')].map(r), zs = [...document.querySelectorAll('.tsec table.ct .ix-c.zc input.num')].map(r);
      const sums = [...document.querySelectorAll('details.tsec > summary')].map(s => { const q = s.getBoundingClientRect(), side = s.querySelector('.tsec-side').getBoundingClientRect(), h2 = s.querySelector('h2').getBoundingClientRect();
        const ql = s.querySelector('.tsec-ql'); return { h: Math.round(q.height), sameLine: Math.abs((side.top + side.height / 2) - (h2.top + h2.height / 2)) < 8, sideIn: side.right <= q.right + 0.5, q: ql ? getComputedStyle(ql, '::after').content : '', full: ql ? ql.textContent : '' }; });
      const tables = [...document.querySelectorAll('.tsec table.ct')].map(tb => tb.getBoundingClientRect().right <= tb.closest('.tsec').getBoundingClientRect().right + 0.5);
      return { nums, zs, sums, tables, sw: document.documentElement.scrollWidth, vw: window.innerWidth }; });
    ok(m.nums.length >= 9 && m.nums.every(n => n.h <= 22) && m.nums.every(n => n.w <= 56), 'number boxes are at most 22px tall and 56px wide on a phone (' + m.nums.length + ' boxes, widest ' + Math.max.apply(null, m.nums.map(n => n.w)) + ')');
    ok(m.zs.length >= 3 && m.zs.every(n => n.w <= 34), 'z-score boxes are at most 34px wide');
    ok(m.tables.length === 3 && m.tables.every(Boolean), 'each values table stays inside its card');
    ok(m.sums.length === 3 && m.sums.every(s => s.sameLine && s.sideIn && s.h <= 48), 'each section title is one line with its information and remove buttons on it (heights ' + m.sums.map(s => s.h).join(', ') + ')');
    ok(m.sums.every(s => /Quality/.test(s.q)) && m.sums.some(s => s.full === 'Method and test quality') && m.sums.some(s => s.full === 'Test quality'), 'the quality link reads "Quality" on a phone and keeps its full name in the page');
    ok(m.sw <= m.vw, 'the page does not scroll sideways (' + m.sw + ' in ' + m.vw + ')');
    await pg.click('#sec-vol summary .tsec-q'); await pg.waitForTimeout(200);
    ok(await pg.$eval('#sec-vol summary .tsec-q', e => e.getAttribute('aria-expanded')) === 'true', 'the short quality link still opens the quality options');

    /* ---------------------------------------------------------------- a desktop window keeps the full names */
    const dk = await open(1280, 900);
    const d = await dk.evaluate(() => { const ql = document.querySelector('#sec-vol .tsec-ql'), n = document.querySelector('.tsec input.num'); return { fs: getComputedStyle(ql).fontSize, after: getComputedStyle(ql, '::after').content, text: ql.textContent }; });
    ok(d.text === 'Method and test quality' && parseFloat(d.fs) > 0 && (d.after === 'none' || d.after === 'normal'), 'a wide window shows the full quality link');
    await dk.evaluate(() => { window.__pft.state.settings.wording = 'std'; window.__pft.setMode('case'); }); await dk.waitForTimeout(150);
    await tap(dk, 'vol.tlc', 'wnl'); await tap(dk, 'vol.frc', 'high').catch(() => {});
    await dk.evaluate(() => { const s = window.__pft.state; s.vol.frc = { c: 'high', z: '' }; window.__pft.setMode('case'); }); await dk.waitForTimeout(200);
    t = await report(dk);
    ok(/The functional residual capacity is increased/.test(t) && !/Lung volumes are normal/.test(t) && /FRC is increased/.test(t), 'standard wording: a normal TLC with an increased FRC is not "lung volumes are normal"');
    ok(errs.length === 0, 'no console errors: ' + errs.slice(0, 3).join(' | '));
  } catch (e) { fails++; console.error(e); }
  await b.close(); console.log('e2e39: ' + passes + ' passed, ' + fails + ' failed'); process.exit(fails ? 1 : 0);
})();
