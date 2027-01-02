// v8.45 in the browser: the ACLS buddy's numbers and words. The energy of the next shock: the guideline's range until the
// reader enters the energies of their own defibrillator, then the number, on the Shock button, in the rhythm-check card
// and in the tree, rising shock by shock. The doses and routes on the drug buttons and in the tree. "What to say": the
// words for the leader at each moment of a code run against a clock the test owns, the thirty-second call with its
// alert, the recap, the question for the room at twenty minutes. What is kept, a phone, and both themes' contrast.
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const path = require('path');
const URL = 'file://' + path.resolve(__dirname, '..', 'dist', 'PulmCritDaddy_standalone.html');
let fails = 0, passes = 0; const ok = (c, m) => { if (c) passes++; else { fails++; console.log('FAIL:', m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ' — got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b));
const INIT = () => { const d = new Date(); d.setHours(14, 2, 10, 0); const t0 = d.getTime(); const off = () => { try { return +(localStorage.getItem('__off') || 0); } catch (e) { return 0; } };
  window.__pftNow = () => t0 + off(); window.__osc = 0; window.__vib = 0;
  class FakeAC { constructor() { this.state = 'running'; this.destination = {}; } get currentTime() { return performance.now() / 1000; } resume() { return Promise.resolve(); }
    createOscillator() { window.__osc++; return { type: '', frequency: { value: 0 }, connect() { }, start() { }, stop() { } }; } createGain() { return { gain: { setValueAtTime() { }, exponentialRampToValueAtTime() { } }, connect() { } }; } }
  window.AudioContext = FakeAC; try { Object.defineProperty(navigator, 'vibrate', { value: () => { window.__vib++; return true; }, configurable: true }); } catch (e) { /* no buzz to count */ } };
(async () => {
  const b = await chromium.launch(); const errs = [];
  const open = async (w, h) => { const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: w < 500 }), pg = await ctx.newPage();
    await pg.addInitScript(INIT); pg.on('pageerror', e => errs.push(e.message.slice(0, 160))); await pg.goto(URL); await pg.waitForSelector('[data-home]'); await pg.waitForTimeout(150);
    await pg.evaluate(() => window.__pft.setMode('learn', { topic: 'acls_buddy' })); await pg.waitForSelector('[data-acls]'); return pg; };
  const tap = async (pg, sel) => { await pg.$eval(sel, e => e.click()); await pg.waitForTimeout(40); };
  const act = (pg, k) => tap(pg, '[data-acls] [data-ac-do="' + k + '"]');
  const adv = async (pg, s) => { await pg.evaluate((s) => localStorage.setItem('__off', String(+(localStorage.getItem('__off') || 0) + s * 1000)), s); await pg.waitForTimeout(1150); };
  const type = async (pg, sel, v) => { await pg.fill(sel, v); await pg.$eval(sel, e => e.dispatchEvent(new Event('change', { bubbles: true }))); await pg.waitForTimeout(60); };
  const say = (pg) => pg.$$eval('[data-ac-say] .ac-line', a => a.map(x => x.textContent));
  const nums = (pg) => pg.$eval('[data-acls]', f => { const q = (s) => f.querySelector(s), tx = (s) => (q(s) ? q(s).textContent : null);
    return { card: q('[data-ac-energy]') ? q('[data-ac-energy]').getAttribute('data-ac-energy') : null, cardText: tx('[data-ac-energy]'), btn: tx('[data-ac-do="shock"] span'), tree: q('[data-ac-tree-j]') ? q('[data-ac-tree-j]').getAttribute('data-ac-tree-j') + ':' + tx('[data-ac-tree-j]') : null,
      s3: Array.from(f.querySelectorAll('[data-ac-node="s3"] .ac-nl')).map(x => x.textContent), pre: q('[data-ac-say]') ? q('[data-ac-say]').getAttribute('data-ac-pre') : null }; });
  const prefs = (pg) => pg.evaluate(() => JSON.parse(localStorage.getItem('pcd.aclssound.v1') || 'null'));
  try {
    /* ---------------------------------------------------------------- before the start */
    const pg = await open(1280, 900); let l = await say(pg), n;
    ok(l.length === 4 && /^I am leading this code\. Tell me your name and your job: compressions, airway, monitor and defibrillator, access and drugs, timer and recorder\.$/.test(l[0]) && /step back from the bed/.test(l[1]) && /Repeat every order back/.test(l[2]) && /^Start compressions/.test(l[3]), 'before the start the words name the leader, the five jobs and the first order');
    ok(await pg.$eval('[data-ac-say]', d => d.open && /What to say/.test(d.querySelector('summary').textContent) && /suggested words/.test(d.querySelector('summary').textContent)) && await pg.evaluate(() => { const r = (s) => document.querySelector(s).getBoundingClientRect(); return r('[data-ac-say]').top > r('.ac-rhythm').bottom - 1 && r('[data-ac-say]').left < r('.ac-treebox').left; }), 'they stand open under the Start button, marked as suggested words');
    ok(await pg.$eval('.ac-setup', e => !!e.querySelector('[data-ac-j]') && !!e.querySelector('[data-ac-wt]') && /Defibrillator energies, J/.test(e.textContent)) && await prefs(pg) === null, 'the energies of the defibrillator and the weight can be entered before the start; nothing is stored until then');

    /* ---------------------------------------------------------------- the guideline's range, then the reader's own numbers */
    await act(pg, 'start'); n = await nums(pg); l = await say(pg);
    ok(n.card === 'range' && /Shock energy: Biphasic: the dose the defibrillator’s maker recommends, for example 120 to 200 J; the maximum if that is not known\. Monophasic: 360 J\. Later shocks: the same or higher\./.test(n.cardText) && n.btn === 'VF or pulseless VT' && n.tree === 'range:120–200 J, or 360 J mono', 'with no energies entered the card and the tree give the guideline’s range, and the button no number');
    ok(l.length === 3 && /“Charging\. Keep compressing until I say clear\. Everyone clear\. Shock\. Back on the chest\.”/.test(l[1]) && /“No shock\. Back on the chest\. Epinephrine 1 mg, IV or IO, as soon as there is access\.”/.test(l[2]), 'the first rhythm check: the words for a shock and for no shock');
    await type(pg, '[data-ac-j]', '360, 200 J; 300'); n = await nums(pg);
    ok(await pg.inputValue('[data-ac-j]') === '200, 300, 360' && (await prefs(pg)).j === '200, 300, 360', 'energies typed in any order are kept in rising order, on the device');
    ok(n.card === '200' && /^Shock energy: 200 J\. Shock 1, from the energies entered for this defibrillator \(200, 300, 360 J\)\. Later shocks: the same or higher\.$/.test(n.cardText) && n.btn === 'VF or pulseless VT · 200 J' && n.tree === '200:next shock 200 J' && /“Charging to 200 J\./.test((await say(pg))[1]), 'then the first shock is 200 J: in the card, on the button, in the tree and in the words');
    await type(pg, '[data-ac-j]', 'abc, 20, 999'); n = await nums(pg); ok(n.card === 'range' && await pg.inputValue('[data-ac-j]') === '' && (await prefs(pg)).j === undefined, 'numbers outside 50 to 360 J are not taken: the range returns');
    await type(pg, '[data-ac-j]', '200, 300, 360');

    /* ---------------------------------------------------------------- a code, in words */
    await adv(pg, 20); await act(pg, 'shock'); eq(await say(pg), ['Access: IV now; IO if it is not quick. Tell me when it is in.'], 'after shock 1: the order for access');
    ok((await nums(pg)).btn === 'VF or pulseless VT · 300 J' && (await nums(pg)).tree === '300:next shock 300 J', 'the next shock is 300 J');
    await act(pg, 'access'); eq(await say(pg), ['Compressions go on. Rhythm check at 02:20 on the arrest clock.'], 'access in: nothing to order, the time of the next check');
    await adv(pg, 89); ok((await nums(pg)).pre === '0', 'thirty-one seconds before the check: no call yet');
    const v0 = await pg.evaluate(() => window.__vib); await adv(pg, 1); l = await say(pg); n = await nums(pg);
    ok(n.pre === '1' && l[0] === 'Thirty seconds to the rhythm check. Next compressor, get ready.' && await pg.$eval('[data-ac-say] .ac-line', e => e.classList.contains('pre')) && await pg.evaluate((v) => window.__vib > v, v0), 'at thirty seconds the next compressor is called, with an alert');
    await adv(pg, 30); l = await say(pg); n = await nums(pg);
    ok(n.card === '300' && /^Shock energy: 300 J\. Shock 2,/.test(n.cardText) && n.pre === '0', 'the rhythm check: the card gives 300 J for shock 2');
    eq(l, ['Stop compressions. Rhythm check. Feel for a pulse only if the rhythm is organized, and keep the pause short.', 'If VF or pulseless VT: “Charging to 300 J. Keep compressing until I say clear. Everyone clear. Shock. Back on the chest.”', 'If asystole or PEA: “No shock. Back on the chest.”', 'New compressor on the chest.',
      'Recap: 2 minutes in; 1 shock; no epinephrine yet; access is in; no advanced airway.'], 'and the words: stop, the two answers, the new compressor, the recap');
    await act(pg, 'shock'); eq(await say(pg), ['Epinephrine 1 mg, IV or IO, now. Tell me when it is in.', 'Airway: is the bag moving the chest? Capnography on. Do we need an advanced airway?'], 'after shock 2: epinephrine with its dose and route, and the airway');
    eq(await pg.$$eval('.ac-drugs .ac-big', a => a.map(x => x.querySelector('b').textContent + ' | ' + x.querySelector('span').textContent)), ['Epinephrine 1 mg | first dose · IV or IO', 'Amiodarone 300 mg | first dose · IV or IO bolus', 'Lidocaine | 1 to 1.5 mg/kg · IV or IO'], 'the drug buttons carry dose and route');
    await act(pg, 'epi'); ok((await say(pg))[0] === 'The next epinephrine can be given from 05:20 on the arrest clock.', 'epinephrine in: when the next can be given');
    await tap(pg, '[data-ac-skip="airway"]'); ok(!(await say(pg)).some(x => /^Airway/.test(x)), 'the airway, set aside on the to-do list, is not asked for again');
    await adv(pg, 120); ok((await nums(pg)).card === '360', 'shock 3 is 360 J'); await act(pg, 'shock'); l = await say(pg); n = await nums(pg);
    ok(l.indexOf('Amiodarone 300 mg, IV or IO, now; or lidocaine 1 to 1.5 mg/kg. Tell me when it is in.') >= 0 && l[l.length - 1] === 'What could be causing this? Go through the Hs and Ts with me.', 'after shock 3: the antiarrhythmic with its dose, and the causes');
    eq(n.s3, ['Amiodarone 300 mg', 'or lidocaine', '1 to 1.5 mg/kg.', 'Reversible causes'], 'the tree’s antiarrhythmic step carries the dose');
    await type(pg, '[data-ac-wt]', '80'); ok((await say(pg)).indexOf('Amiodarone 300 mg, IV or IO, now; or lidocaine 80 to 120 mg. Tell me when it is in.') >= 0 && (await nums(pg)).s3[2] === '80 to 120 mg.', 'with a weight, lidocaine is in milligrams in the words and in the tree');
    await act(pg, 'amio'); eq((await nums(pg)).s3, ['Amiodarone 150 mg', 'or lidocaine', '40 to 60 mg.', 'Reversible causes'], 'amiodarone given: the tree moves to the second dose');
    ok((await nums(pg)).btn === 'VF or pulseless VT · 360 J' && (await nums(pg)).tree === '360:next shock 360 J', 'from the third shock on, the last energy of the list stays');
    await adv(pg, 120); await act(pg, 'rosc'); l = await say(pg);
    ok(l.length === 3 && l[0] === 'We have a pulse. Stop compressions. Time of ROSC: 14:08:30.' && /12-lead ECG/.test(l[1]) && !(await pg.$('.ac-setup')), 'ROSC: the time to give the recorder, and the first orders');
    ok(!(await pg.evaluate(() => /AHA|©|American Heart/.test(Array.from(document.querySelectorAll('[data-ac-say], .ac-tree')).map(x => x.textContent).join(' ')))), 'the words and the tree carry no mark of the Association');

    /* ---------------------------------------------------------------- folded, kept, cleared */
    await tap(pg, '[data-ac-say] summary'); await pg.waitForTimeout(80); ok((await prefs(pg)).say === false && await pg.$eval('[data-ac-say]', d => !d.open), 'the words can be folded away');
    await act(pg, 'rearrest'); ok(await pg.$eval('[data-ac-say]', d => !d.open), 'and stay folded as the code goes on');
    await tap(pg, '[data-ac-say] summary'); await pg.waitForTimeout(80); ok((await prefs(pg)).say === true && await pg.$eval('[data-ac-say]', d => d.open), 'until they are opened again');
    await tap(pg, '[data-ac-clear]'); await tap(pg, '[data-ac-clear]');
    ok(await pg.inputValue('[data-ac-wt]') === '' && await pg.inputValue('[data-ac-j]') === '200, 300, 360', 'Clear empties the weight, which was one patient’s, and keeps the energies, which are the defibrillator’s');
    await pg.reload(); await pg.waitForSelector('[data-home]'); await pg.evaluate(() => { localStorage.setItem('__off', '0'); window.__pft.setMode('learn', { topic: 'acls_buddy' }); }); await pg.waitForSelector('[data-acls]');
    ok(await pg.inputValue('[data-ac-j]') === '200, 300, 360', 'the energies are there after a reload');

    /* ---------------------------------------------------------------- twenty minutes on */
    await act(pg, 'start'); await act(pg, 'noshock'); await act(pg, 'epi'); await adv(pg, 1195); l = await say(pg);
    ok(l.length === 5 && !l.some(x => /stopping/.test(x)) && /^Recap: 19 minutes in; no shocks; epinephrine once, the last 19 minutes ago; access is in; no advanced airway\.$/.test(l[4]), 'a long code: the recap keeps count');
    await adv(pg, 5); l = await say(pg); ok(l.length === 6 && l[5] === 'If stopping is being considered: ask the room for anything left to try, and for any objection, before the decision.', 'from twenty minutes the words add a question for the room before any decision to stop');
    await type(pg, '[data-ac-j]', ''); await tap(pg, '[data-ac-clear]'); await tap(pg, '[data-ac-clear]');

    /* ---------------------------------------------------------------- a phone */
    const ph = await open(393, 852); await ph.evaluate(() => localStorage.setItem('__off', '0')); await act(ph, 'start'); await act(ph, 'shock'); await adv(ph, 125); await act(ph, 'shock');
    await ph.evaluate(() => document.querySelector('[data-acls]').scrollIntoView({ block: 'start' })); await ph.waitForTimeout(120);
    let m = await ph.evaluate(() => { const r = (s) => document.querySelector(s).getBoundingClientRect(); return { card: r('.ac-now').top, rhythm: r('.ac-rhythm').top, drugs: r('.ac-drugs').top, db: r('.ac-drugs').bottom, say: r('[data-ac-say]').top, tiles: r('.ac-tiles').top, over: document.documentElement.scrollWidth - window.innerWidth,
      fs: parseFloat(getComputedStyle(document.querySelector('.ac-line')).fontSize), sum: r('[data-ac-say] summary').height }; });
    ok(m.card < m.rhythm && m.rhythm < m.drugs && m.drugs < m.say && m.say < m.tiles && m.db < 780 && m.say < 780 && m.over <= 0 && m.fs >= 15 && m.sum >= 36, 'phone: the card, the rhythm buttons and the drugs come first, then the words, which start on the first screen ' + JSON.stringify(m));
    await tap(ph, '[data-ac-sound="tree"]'); m = await ph.evaluate(() => { const r = (s) => document.querySelector(s).getBoundingClientRect(); return { rhythm: r('.ac-rhythm').top, tree: r('.ac-treebox').top, drugs: r('.ac-drugs').top, say: r('[data-ac-say]').top, tiles: r('.ac-tiles').top, over: document.documentElement.scrollWidth - window.innerWidth,
      j: document.querySelector('[data-ac-tree-j]').getBoundingClientRect().width, lane: document.querySelector('[data-ac-node="s1"] rect').getBoundingClientRect().width }; });
    ok(m.rhythm < m.tree && m.tree < m.drugs && m.drugs < m.say && m.say < m.tiles && m.over <= 0 && m.j <= m.lane + 12, 'phone, tree on: buttons, tree, drugs, words; the energy line fits over its side ' + JSON.stringify(m));
    await tap(ph, '[data-ac-sound="tree"]'); await tap(ph, '[data-ac-clear]'); await tap(ph, '[data-ac-clear]');

    /* ---------------------------------------------------------------- both themes */
    const lum = (c) => { const v = c.match(/\d+(\.\d+)?/g).map(Number).slice(0, 3).map(x => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
    const con = (p) => { const x = lum(p[0]), y = lum(p[1]); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
    for (const theme of ['light', 'dark']) {
      const dk = await open(1280, 900); await dk.evaluate((th) => { localStorage.setItem('__off', '0'); document.documentElement.setAttribute('data-theme', th); }, theme); await type(dk, '[data-ac-j]', '200'); await act(dk, 'start');
      const pairs = (sel) => dk.$$eval(sel, a => a.map(e => { let bg = e; while (bg && /rgba\(0, 0, 0, 0\)|transparent/.test(getComputedStyle(bg).backgroundColor)) bg = bg.parentElement; return [getComputedStyle(e).color, getComputedStyle(bg || document.body).backgroundColor, e.textContent.slice(0, 18)]; }));
      let cs = await pairs('.ac-line, .ac-energy, .ac-energy b, [data-ac-say] summary b, [data-ac-say] summary .ac-fine, .ac-setup .nod-l, [data-ac-do="shock"] span');
      await act(dk, 'shock'); await adv(dk, 95); cs = cs.concat(await pairs('.ac-line, .ac-drugs .ac-big span'));
      const jt = await dk.$eval('[data-ac-tree-j]', e => [getComputedStyle(e).fill, getComputedStyle(e.closest('svg')).backgroundColor, e.textContent]); cs.push(jt);
      const low = cs.filter(p => con(p) < 4.5);
      ok(cs.length >= 14 && low.length === 0, theme + ' theme: the energies and the words are readable (lowest ' + Math.min.apply(null, cs.map(con)).toFixed(1) + ' of ' + cs.length + '; low: ' + low.slice(0, 5).map(p => con(p).toFixed(1) + ' ' + p[2]).join(' | ') + ')');
      await type(dk, '[data-ac-j]', ''); await tap(dk, '[data-ac-clear]'); await tap(dk, '[data-ac-clear]'); }
    ok(errs.length === 0, 'no console errors: ' + errs.slice(0, 3).join(' | '));
  } catch (e) { fails++; console.error(e); }
  await b.close(); console.log('e2e44: ' + passes + ' passed, ' + fails + ' failed'); process.exit(fails ? 1 : 0);
})();
