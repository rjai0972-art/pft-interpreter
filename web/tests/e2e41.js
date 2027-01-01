// v8.42 in the browser: the chest tube lab. The way in (the Lab list, the pleura hub, the chest tube page), then the first
// patient walked from the choice of drain to removal the way a reader would: wrong answers first where they teach, every
// job done on the unit's own buttons, the drawing and the read-out checked against each other at each step. Then the
// ventilated patient's reversed swing and hungry float, the unit on its own, a phone, reduced motion, dark theme and the
// shared edition.
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const path = require('path');
const URL = 'file://' + path.resolve(__dirname, '..', 'dist', 'PulmCritDaddy_standalone.html');
let fails = 0, passes = 0; const ok = (c, m) => { if (c) passes++; else { fails++; console.log('FAIL:', m); } };
(async () => {
  const b = await chromium.launch(); const errs = [];
  const open = async (w, h, o) => { o = o || {}; const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: w < 500, reducedMotion: o.reduce ? 'reduce' : 'no-preference' }), pg = await ctx.newPage();
    pg.on('pageerror', e => errs.push(e.message.slice(0, 160))); await pg.goto(URL + (o.query || '')); await pg.waitForSelector('[data-home]'); await pg.waitForTimeout(150); return pg; };
  const lab = async (pg) => { await pg.evaluate(() => window.__pft.setMode('learn', { topic: 'ctube_lab' })); await pg.waitForSelector('[data-ct-lab]'); };
  const tap = async (pg, sel) => { await pg.$eval(sel, e => e.click()); await pg.waitForTimeout(40); };
  const pick = (pg, k) => tap(pg, '[data-ct-lab] [data-ct-pick="' + k + '"]'), act = (pg, k) => tap(pg, '[data-ct-lab] [data-ct-do="' + k + '"]'), next = (pg) => tap(pg, '[data-ct-next]');
  /* the state of the walk, read off the page */
  const at = (pg) => pg.$eval('[data-ct-lab]', f => { const q = (s) => f.querySelector(s), card = q('[data-ct-step]');
    return { i: f.getAttribute('data-ct-i'), step: card ? card.getAttribute('data-ct-step') : '', kind: card ? card.getAttribute('data-ct-kind') : '', solved: card ? card.getAttribute('data-ct-solved') : '',
      float: !!q('[data-ct-float]'), cols: f.querySelectorAll('[data-ct-col][data-on="true"]').length, swing: q('[data-ct-water]') ? q('[data-ct-water]').getAttribute('data-ct-swing') : null, clamp: !!q('[data-ct-clamp]'),
      danger: q('[data-ct-danger]') ? q('[data-ct-danger]').getAttribute('data-ct-danger') : '', hint: q('[data-ct-hint]') ? q('[data-ct-hint]').getAttribute('data-ct-hint') + '|' + q('[data-ct-hint]').textContent : '',
      fb: Array.from(f.querySelectorAll('[data-ct-fb]')).map(x => x.getAttribute('data-ct-fb')).join(), learn: !!q('[data-ct-learn]'), live: q('[data-ct-controls]') ? q('[data-ct-controls]').getAttribute('data-ct-controls') : '',
      says: Array.from(f.querySelectorAll('[data-ct-say]')).map(x => x.getAttribute('data-ct-say') + ': ' + x.textContent).join(' | ') }; });
  try {
    /* ------------------------------------------------------------------ the ways in */
    const pg = await open(1280, 900);
    await pg.evaluate(() => window.__pft.setMode('labs')); await pg.waitForSelector('[data-labs]');
    ok(await pg.$eval('[data-lab-domain="pleura"]', e => /Pleura and chest drains/.test(e.textContent) && e.getAttribute('data-lab-domain-cases') === '4') && await pg.$eval('[data-lab-domain="pleura"] .lib-row', e => /Chest tube lab/.test(e.textContent) && /4 patients/.test(e.textContent)), 'the Lab lists a pleura domain with the chest tube lab and its four patients');
    await tap(pg, '[data-lab-domain="pleura"] .lib-row'); await pg.waitForSelector('[data-ct-lab]');
    ok(await pg.$eval('.learn-body h2, .learn-body h1, .pg-title, .learn-title', e => /Chest tube lab/.test(e.textContent)).catch(() => pg.evaluate(() => /Chest tube lab: from placement to removal/.test(document.body.innerText))), 'the row opens the page');
    await pg.evaluate(() => window.__pft.setMode('learn', { topic: 'proc_g_pleura' })); await pg.waitForSelector('[data-ph-hub="pleura"]');
    ok(await pg.$$eval('[data-ph-hub="pleura"] [data-ph]', a => a.map(x => x.getAttribute('data-ph')).join()) === 'proc_thora,proc_ctube,ctube_lab,proc_decomp,proc_ipc,proc_lytic', 'the pleura hub lists the lab after the chest tube page');
    await pg.evaluate(() => window.__pft.setMode('learn', { topic: 'proc_ctube' })); await pg.waitForSelector('[data-go-topic="ctube_lab"]');
    const reqs = []; pg.on('request', r => reqs.push(r.url()));
    await tap(pg, '[data-go-topic="ctube_lab"]'); await pg.waitForSelector('[data-ct-lab="ssp"]'); ok(true, 'the chest tube page has a button to the lab');

    /* ------------------------------------------------------------------ the first patient, start to finish */
    let s = await at(pg);
    ok(s.i === '0' && s.step === 'drain' && s.kind === 'choose' && !s.learn && await pg.$eval('[data-ct-story]', e => /68-year-old man with COPD/.test(e.textContent)) && !(await pg.$('[data-ct-lab] .ct-svg')), 'step 1: the story and a choice, before there is a unit');
    ok(await pg.$$eval('.ct-trail li', a => a.length === 10 && a[0].className === 'now' && a[0].textContent === 'Choose the drain' && a[9].textContent === 'Removal'), 'the ten stages are laid out, the first one current');
    await pick(pg, 2); s = await at(pg); ok(s.fb === 'no' && !s.learn && s.solved === '' && await pg.$eval('[data-ct-opt="2"] .ct-say', e => /^✗ No\. The trocar technique is avoided/.test(e.textContent)), 'a wrong answer answers back and the step stays open');
    ok(await pg.$eval('[data-ct-pick="2"]', e => e.disabled) && await pg.$eval('[data-ct-pick="0"]', e => !e.disabled), 'it cannot be picked twice; the others can');
    await pick(pg, 0); s = await at(pg); ok(s.solved === 'best' && s.learn && /Size follows the job/.test(await pg.$eval('[data-ct-learn]', e => e.textContent)) && /From: BTS 2023\./.test(await pg.$eval('[data-ct-learn]', e => e.textContent)), 'the right answer brings the take-away and where it is from');
    await next(pg); s = await at(pg);
    ok(s.step === 'site' && await pg.$$eval('.ct-site [data-ct-mark]', a => a.map(x => x.getAttribute('data-ct-mark')).join()) === 'a,b,c', 'step 2 is a drawing of the chest with three marked sites');
    await pick(pg, 1); ok(await pg.$eval('.ct-site [data-ct-mark="b"]', e => e.getAttribute('data-v')) === 'no', 'a wrong site is marked on the drawing');
    await pick(pg, 0); ok(await pg.$eval('.ct-site [data-ct-mark="a"]', e => e.getAttribute('data-v')) === 'best' && /^✓ Right\. The triangle of safety/.test(await pg.$eval('[data-ct-opt="0"] .ct-say', e => e.textContent)), 'the triangle of safety is right, said once');
    await next(pg); s = await at(pg);
    ok(s.step === 'connect' && s.kind === 'do' && s.live === 'live' && s.cols === 0 && s.swing === null && /Water seal: Empty/.test(s.says) && /Patient tube: Not connected/.test(s.says), 'step 3 is a job: an empty, unconnected unit with live buttons');
    await act(pg, 'tube'); s = await at(pg); ok(s.danger === 'noseal' && /^bad\|The tube is on a unit with no water/.test(s.hint), 'connecting him before the seal is filled is called out');
    await act(pg, 'water'); s = await at(pg); ok(s.solved === 'best' && s.learn && s.cols === 3 && s.swing === '4' && s.danger === '' && s.live === 'set' && /Bubbling to column 3 of 7, with each breath out/.test(s.says), 'filled and connected: the job is done, and the unit swings and bubbles to column 3');
    ok(await pg.$eval('[data-ct-lab] .ct-water', e => e.classList.contains('swing') && getComputedStyle(e).animationName === 'ct-tide' && parseFloat(e.style.getPropertyValue('--ct-a')) > parseFloat(e.style.getPropertyValue('--ct-b'))) && await pg.$$eval('[data-ct-lab] .ct-bub', a => a.length === 6 && a.every(x => getComputedStyle(x).animationName === 'ct-bub-gap')), 'the water moves up on the breath in, and the bubbles come in time with the breath');
    await next(pg); s = await at(pg); ok(s.step === 'read' && s.live === 'set' && await pg.$$eval('[data-ct-lab] [data-ct-do]', a => a.every(x => x.disabled)), 'on a step that is a choice the unit is as the story left it');
    await pick(pg, 1); await pick(pg, 0); await next(pg);
    await pick(pg, 2); s = await at(pg); ok(s.fb === 'no' && /A bubbling drain is never clamped|clamp a bubbling drain/i.test(await pg.$eval('[data-ct-opt="2"] .ct-say', e => e.textContent)), 'clamping a bubbling drain is refused, with the reason');
    await pick(pg, 0); await next(pg); s = await at(pg);
    ok(s.step === 'suction' && s.kind === 'do' && !s.float, 'step 6: apply −20');
    await act(pg, 'suction'); s = await at(pg); ok(s.danger === 'tension' && /^bad\|The tubing is on the port but the wall suction is off/.test(s.hint) && /port is closed to air/.test(s.says), 'tubing on a wall outlet that is off closes the port: a warning');
    await act(pg, 'wall:1'); s = await at(pg); ok(!s.float && s.danger === '' && /^\|The float is not in the window/.test(s.hint), 'low wall suction: no float yet');
    await act(pg, 'dial:40'); await act(pg, 'wall:2'); s = await at(pg); ok(s.float && s.solved === '' && /at −40\. The order is −20/.test(s.hint) && /−40 cm H2O, as dialled/.test(s.says) && /About −43 cm H2O/.test(s.says), 'the float shows at −40, and the order was −20');
    await act(pg, 'dial:20'); s = await at(pg); ok(s.solved === 'best' && s.float && s.cols === 4 && /About −23 cm H2O \(the dial plus the reading on the water-seal scale\)/.test(s.says), 'at −20 with the float in the window the job is done; the chest pressure is the dial plus the scale');
    await next(pg); s = await at(pg); ok(s.step === 'travel' && s.float, 'step 7: transport, starting on suction');
    await act(pg, 'clamp'); s = await at(pg); ok(s.clamp && s.danger === 'tension' && s.cols === 0 && /^bad\|Not the clamp/.test(s.hint) && /holding the air in the chest, not stopping the leak/.test(s.says), 'a clamp for transport: the bubbling stops at the unit and the warning says why that is worse');
    await act(pg, 'clamp'); await act(pg, 'wall:0'); s = await at(pg); ok(s.danger === 'tension' && /^bad\|Turning the wall off is not enough/.test(s.hint), 'turning the wall off with the tubing still on is not water seal');
    await act(pg, 'suction'); s = await at(pg); ok(s.solved === 'best' && !s.float && s.danger === '' && /port is open to air: the unit is on water seal/.test(s.says), 'tubing off, port open, unclamped: he travels on water seal');
    await next(pg); await pick(pg, 1); s = await at(pg); ok(s.solved === 'ok' && s.fb === 'ok' && await pg.$eval('[data-ct-first]', e => /The first choice here: take the suction off and watch him on water seal\./.test(e.textContent)), 'a defensible answer is accepted, and the first choice is named');
    await next(pg); await pick(pg, 0); await next(pg); s = await at(pg); ok(s.step === 'out' && s.cols === 0 && s.swing === '0' && /lung is up against the tube, or the tube is blocked/.test(s.says), 'the last step: no bubbling, and no swing because the lung is up');
    await pick(pg, 0); await next(pg);
    ok(await pg.$eval('[data-ct-end]', e => e.getAttribute('data-ct-end')) === '2/10' && await pg.$$eval('.ct-points li', a => a.length === 10) && await pg.$eval('[data-ct-score]', e => e.textContent) === '1 of 4 patients walked' && await pg.$eval('[data-ct-case] option', e => /^✓ /.test(e.textContent)), 'the end: the tally of steps right the first time, the ten take-aways, and the patient ticked');
    ok(reqs.length === 0, 'no request was made during the walk: ' + reqs.slice(0, 2).join(' '));

    /* ------------------------------------------------------------------ the ventilated patient */
    await tap(pg, '[data-ct-again]'); await pg.selectOption('[data-ct-case]', 'vent'); await pg.waitForSelector('[data-ct-lab="vent"]'); await pick(pg, 0); await next(pg); s = await at(pg);
    ok(s.step === 'read' && s.cols === 5 && s.swing === '3' && /falls as the ventilator gives the breath/.test(s.says) && /through inspiration and expiration/.test(s.says), 'on a ventilator: five columns without a pause, and the swing described the other way round');
    ok(await pg.$eval('[data-ct-lab] .ct-water', e => parseFloat(e.style.getPropertyValue('--ct-a')) < parseFloat(e.style.getPropertyValue('--ct-b'))) && await pg.$$eval('[data-ct-lab] .ct-bub', a => a.every(x => getComputedStyle(x).animationName === 'ct-bub')), 'the drawing swings the other way and bubbles continuously');
    await pick(pg, 0); await next(pg); await act(pg, 'suction'); await act(pg, 'wall:2'); s = await at(pg); ok(!s.float && /A large leak uses up the flow/.test(s.hint), 'a large leak: medium wall suction does not raise the float');
    await act(pg, 'wall:3'); s = await at(pg); ok(s.float && s.solved === 'best' && s.cols === 6, 'high does');
    await next(pg); s = await at(pg); ok(s.step === 'fault' && s.cols === 7 && /all seven columns, steadily/.test(s.says) && await pg.$$eval('[data-ct-lab] .ct-bub', a => a.length === 14), 'the loose connector: all seven columns');
    await pick(pg, 2); await pick(pg, 0); s = await at(pg); ok(s.solved === 'best' && s.cols === 6 && s.fb.split(',').sort().join() === 'best,no', 'found and pushed home: the meter falls back');

    /* ------------------------------------------------------------------ the unit on its own */
    const free = (sel) => pg.$eval('[data-ct-free]', (f, q) => { const e = f.querySelector(q); return e ? (e.getAttribute('data-ct-danger') || e.textContent) : ''; }, sel);
    ok(await pg.$eval('[data-ct-free]', f => f.querySelectorAll('[data-ct-col][data-on="true"]').length === 2 && f.querySelector('[data-ct-fluid]').getAttribute('data-ct-fluid') === 'serous' && f.querySelector('[data-ct-controls]').getAttribute('data-ct-controls') === 'live'), 'the unit on its own starts with a small leak, some fluid and live buttons');
    await tap(pg, '[data-ct-free] [data-ct-sc="leak:6"]'); await tap(pg, '[data-ct-free] [data-ct-do="clamp"]'); ok(await free('[data-ct-danger]') === 'tension', 'a clamp on a large leak: the warning');
    await tap(pg, '[data-ct-free] [data-ct-do="clamp"]'); await tap(pg, '[data-ct-free] [data-ct-sc="blocked:true"]'); ok(await free('[data-ct-danger]') === 'blocked' && /blocked or kinked/.test(await free('[data-ct-say="Swing"]')), 'a blocked tube on a leaking lung: no swing, and a warning');
    await tap(pg, '[data-ct-free] [data-ct-sc="blocked:false"]'); await tap(pg, '[data-ct-free] [data-ct-sc="sys:true"]'); ok(await pg.$eval('[data-ct-free]', f => f.querySelectorAll('[data-ct-col][data-on="true"]').length) === 7, 'a loose connector: seven columns');
    ok(await pg.$eval('[data-ct-lab]', f => f.getAttribute('data-ct-lab') === 'vent' && f.querySelector('[data-ct-step]').getAttribute('data-ct-step') === 'fault'), 'playing with the unit leaves the walk where it was');
    ok(await pg.evaluate(() => { let t = ''; try { for (let i = 0; i < localStorage.length; i++) t += localStorage.key(i) + localStorage.getItem(localStorage.key(i)); } catch (e) { t = ''; } return !/"ssp"|"vent"|picks|"first"|"done"/.test(t); }), 'nothing of the walk is kept on the device (only the guide’s own note of the last page opened)');

    /* ------------------------------------------------------------------ a phone */
    const ph = await open(393, 852); await lab(ph); await tap(ph, '[data-ct-pick="0"]'); await tap(ph, '[data-ct-next]'); await tap(ph, '[data-ct-pick="0"]'); await tap(ph, '[data-ct-next]');
    await tap(ph, '[data-ct-lab] [data-ct-do="tube"]');
    const m = await ph.evaluate(() => { const f = document.querySelector('[data-ct-lab]'), y = (s) => f.querySelector(s).getBoundingClientRect().top;
      return { over: document.documentElement.scrollWidth - window.innerWidth, order: [y('.ct-ask'), y('.ct-svg'), y('.ct-controls'), y('[data-ct-hint]'), y('[data-ct-says]')], trail: getComputedStyle(f.querySelector('.ct-trail')).display, svgW: f.querySelector('.ct-svg').getBoundingClientRect().width, btn: f.querySelector('[data-ct-do="water"]').getBoundingClientRect().height }; });
    ok(m.over <= 0, 'a phone: the page does not scroll sideways (' + m.over + ')');
    ok(m.order.every((v, k) => k === 0 || v > m.order[k - 1]), 'a job reads down the page: the question, the unit, its buttons, the answer, the read-out (' + m.order.map(Math.round).join() + ')');
    ok(m.trail === 'none' && m.svgW > 300 && m.btn >= 34, 'the stage list gives way to "Step n of m", the drawing fills the width, the buttons can be hit');
    await tap(ph, '[data-ct-lab] [data-ct-do="water"]'); await tap(ph, '[data-ct-next]');
    const m2 = await ph.evaluate(() => { const f = document.querySelector('[data-ct-lab]'), y = (s) => f.querySelector(s).getBoundingClientRect().top; return [y('.ct-ask'), y('[data-ct-opts]'), y('.ct-svg')]; });
    ok(m2[0] < m2[1] && m2[1] < m2[2], 'a choice reads down the page: the question, the options, then the unit');

    /* ------------------------------------------------------------------ reduced motion, dark theme, the shared edition */
    const rm = await open(1280, 900, { reduce: true }); await lab(rm); await pick(rm, 0); await next(rm); await pick(rm, 0); await next(rm); await act(rm, 'water'); await act(rm, 'tube');
    ok(await rm.$eval('[data-ct-lab] .ct-water', e => getComputedStyle(e).animationName === 'none' && /matrix\(1, 0, 0, 0\.\d+/.test(getComputedStyle(e).transform)) && await rm.$$eval('[data-ct-lab] .ct-bub', a => a.length === 6 && a.every(x => getComputedStyle(x).animationName === 'none')), 'with reduced motion the water rests at its level and the bubbles are still');
    const dk = await open(1280, 900); await dk.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark')); await lab(dk); await pick(dk, 2); await pick(dk, 1);
    const lum = (c) => { const v = c.match(/\d+(\.\d+)?/g).map(Number).slice(0, 3).map(x => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
    const con = (p) => { const x = lum(p[0]), y = lum(p[1]); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
    const cs = await dk.$$eval('[data-ct-lab] .ct-say, [data-ct-lab] [data-ct-learn]', a => a.map(e => [getComputedStyle(e).color, getComputedStyle(e).backgroundColor]));
    await next(dk); await pick(dk, 0); const cs2 = await dk.$$eval('[data-ct-lab] .ct-say, [data-ct-lab] [data-ct-learn]', a => a.map(e => [getComputedStyle(e).color, getComputedStyle(e).backgroundColor]));
    ok(cs.length === 3 && cs2.length === 2 && cs.concat(cs2).every(p => con(p) >= 4.5), 'dark theme: a wrong, a defensible and a right answer and the take-away are readable (' + cs.concat(cs2).map(p => con(p).toFixed(1)).join(', ') + ')');
    const ed = await open(1280, 900, { query: '?edition=shared' }); await ed.evaluate(() => window.__pft.setMode('learn', { topic: 'ctube_lab' })); await ed.waitForTimeout(150);
    ok(!(await ed.$('[data-ct-lab]')) && !(await ed.evaluate(() => /Chest tube lab/.test(document.body.innerText))), 'the shared edition does not have the lab');
    ok(errs.length === 0, 'no console errors: ' + errs.slice(0, 3).join(' | '));
  } catch (e) { fails++; console.error(e); }
  await b.close(); console.log('e2e41: ' + passes + ' passed, ' + fails + ' failed'); process.exit(fails ? 1 : 0);
})();
