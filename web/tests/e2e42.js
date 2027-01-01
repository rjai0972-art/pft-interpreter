// v8.43 in the browser: the ACLS buddy. The ways in (the top of the home page, the Lab list, the heart hub, search), then a
// code run against a clock the test owns: start, the first rhythm check, three shocks with access, epinephrine and
// amiodarone at their cycles, the two minutes counted down and called, epinephrine's three-to-five-minute window, a double
// tap, the other pathways opened while the clock runs, a reload in the middle, ROSC, the pulse lost again, the record
// copied, the code ended and cleared. Then what is kept and where, the sound, a phone, dark theme and the shared edition.
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const path = require('path');
const URL = 'file://' + path.resolve(__dirname, '..', 'dist', 'PulmCritDaddy_standalone.html');
let fails = 0, passes = 0; const ok = (c, m) => { if (c) passes++; else { fails++; console.log('FAIL:', m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ' — got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b));
/* a clock the test owns (14:02:10 today, moved on by hand, kept across a reload) and a stand-in for the sound and the buzz */
const INIT = () => { const d = new Date(); d.setHours(14, 2, 10, 0); const t0 = d.getTime(); const off = () => { try { return +(localStorage.getItem('__off') || 0); } catch (e) { return 0; } };
  window.__pftNow = () => t0 + off(); window.__osc = 0; window.__vib = 0;
  class FakeAC { constructor() { this.state = 'running'; this.destination = {}; } get currentTime() { return performance.now() / 1000; } resume() { return Promise.resolve(); }
    createOscillator() { window.__osc++; return { type: '', frequency: { value: 0 }, connect() { }, start() { }, stop() { } }; } createGain() { return { gain: { setValueAtTime() { }, exponentialRampToValueAtTime() { } }, connect() { } }; } }
  window.AudioContext = FakeAC; try { Object.defineProperty(navigator, 'vibrate', { value: () => { window.__vib++; return true; }, configurable: true }); } catch (e) { /* no buzz to count */ } };
(async () => {
  const b = await chromium.launch(); const errs = [], reqs = [];
  const open = async (w, h, o) => { o = o || {}; const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: w < 500, permissions: ['clipboard-read', 'clipboard-write'] }), pg = await ctx.newPage();
    await pg.addInitScript(INIT); pg.on('pageerror', e => errs.push(e.message.slice(0, 160))); pg.on('request', r => { if (!/^(file|data|blob):/.test(r.url()) && !/^https:\/\/fonts\.(googleapis|gstatic)\.com\//.test(r.url())) reqs.push(r.url().slice(0, 80)); });   // the page's own typeface aside
    await pg.goto(URL + (o.query || '')); await pg.waitForSelector('[data-home]'); await pg.waitForTimeout(150); return pg; };
  const buddy = async (pg) => { await pg.evaluate(() => window.__pft.setMode('learn', { topic: 'acls_buddy' })); await pg.waitForSelector('[data-acls]'); };
  const tap = async (pg, sel) => { await pg.$eval(sel, e => e.click()); await pg.waitForTimeout(40); };
  const act = (pg, k) => tap(pg, '[data-acls] [data-ac-do="' + k + '"]'), mode = (pg, m) => tap(pg, '[data-ac-mode="' + m + '"]'), pick = (pg, k) => tap(pg, '[data-ac-pick="' + k + '"]');
  /* move the clock on, and give the page's one-second tick time to see it */
  const adv = async (pg, s) => { await pg.evaluate((s) => localStorage.setItem('__off', String(+(localStorage.getItem('__off') || 0) + s * 1000)), s); await pg.waitForTimeout(1150); };
  const at = (pg) => pg.$eval('[data-acls]', f => { const q = (s) => f.querySelector(s), tx = (s) => q(s) ? q(s).textContent : null, n = (k) => q('[data-ac-tile="' + k + '"]') ? +q('[data-ac-tile="' + k + '"]').getAttribute('data-n') : null;
    return { mode: f.getAttribute('data-acls'), phase: f.getAttribute('data-ac-phase'), total: tx('#ac-total'), tab: tx('#ac-tabclock'), head: tx('.ac-now h4'), left: tx('#ac-left'), sub: tx('.ac-now .ac-sub'),
      tasks: Array.from(f.querySelectorAll('.ac-tasks li')).map(x => x.textContent), rhythm: q('[data-ac-rhythm]') ? q('[data-ac-rhythm]').getAttribute('data-ac-rhythm') : null,
      shocks: n('shocks'), epi: n('epi'), anti: n('anti'), cycle: n('cycle'), epiText: tx('#ac-epi'), epiHot: !!q('[data-ac-tile="epi"].hot'), epiBtnHot: !!q('[data-ac-do="epi"].hot'),
      log: q('[data-ac-log]') ? +q('[data-ac-log]').getAttribute('data-ac-log') : 0, first: tx('[data-ac-log] li'), call: !!q('[data-ac-call]'), does: Array.from(f.querySelectorAll('[data-ac-do]')).map(x => x.getAttribute('data-ac-do') + (x.disabled ? '-' : '')).join() }; });
  const kept = (pg) => pg.evaluate(() => JSON.parse(localStorage.getItem('pcd.acls.v1') || 'null'));
  try {
    /* ---------------------------------------------------------------- the ways in */
    const pg = await open(1280, 900);
    ok(await pg.$eval('[data-home-acls]', e => e.closest('.home-top') && /ACLS buddy/.test(e.textContent) && /Arrest clock and the four pathways/.test(e.textContent) && e.getBoundingClientRect().bottom < document.querySelector('[data-door="pulm"]').getBoundingClientRect().top), 'home: the ACLS buddy is at the top, above the doors');
    eq(await pg.getAttribute('[data-home-quick]', 'data-home-quick'), '2', 'the note writer and Ask keep their two rows under the doors');
    await tap(pg, '[data-home-acls]'); await pg.waitForSelector('[data-acls]');
    ok(await pg.$eval('.learn-body, #main', e => /not a product of the American Heart Association/.test(e.textContent) && /holds times and events and no name/.test(e.textContent)), 'the page says it is not the Association’s, and what its record holds');
    ok(!(await pg.evaluate(() => /AHA ACLS|©/.test(document.querySelector('#main').textContent))), 'and carries no mark of the Association’s app');
    await pg.evaluate(() => window.__pft.setMode('labs')); await pg.waitForTimeout(150);
    ok(await pg.evaluate(() => Array.from(document.querySelectorAll('#main button, #main a')).some(x => /ACLS buddy/.test(x.textContent))), 'the Lab lists it');
    await pg.evaluate(() => window.__pft.setMode('learn', { topic: 'proc_g_heart' })); await pg.waitForTimeout(150);
    ok(await pg.evaluate(() => /ACLS buddy/.test(document.querySelector('#main').textContent)), 'the heart hub of the procedures lists it');
    await pg.evaluate(() => window.__pft.setMode('home')); await pg.waitForSelector('[data-home]'); await pg.fill('[data-home] input[type="search"], [data-home] .home-find input', 'ACLS'); await pg.waitForTimeout(200);
    ok(await pg.evaluate(() => /ACLS buddy/.test(document.querySelector('[data-home]').textContent) && getComputedStyle(document.querySelector('[data-home-acls]')).display === 'none'), 'search finds it, and the row steps aside for the results');

    /* ---------------------------------------------------------------- before the start */
    await buddy(pg); let s = await at(pg);
    ok(s.mode === 'arrest' && s.phase === 'ready' && s.head === 'Start CPR' && s.does === 'start' && s.total === '00:00' && s.tab === null && s.log === 0 && s.shocks === null, 'before the start: one button, no clock in the tab, no record');
    eq(await pg.$$eval('[data-ac-mode]', a => a.map(x => x.getAttribute('aria-label') + ':' + x.getAttribute('aria-selected'))), ['Cardiac arrest:true', 'Tachycardia:false', 'Bradycardia:false', 'After ROSC:false'], 'four pathways on one toggle');
    eq(await pg.$$eval('[data-ac-refs="arrest"] [data-ac-ref]', a => a.map(x => x.getAttribute('data-ac-ref') + (x.open ? '+' : ''))), ['High-quality CPR', 'Shock energy', 'Drugs', 'Advanced airway', 'Reversible causes', 'Signs the pulse is back', 'When it is not working'], 'seven folded lists under the arrest');
    await tap(pg, '[data-ac-ref="Reversible causes"] summary'); ok(await pg.$eval('[data-ac-ref="Reversible causes"]', d => d.open && d.querySelectorAll('li').length === 10), 'the reversible causes open to ten');

    /* ---------------------------------------------------------------- a code, by the clock */
    await act(pg, 'start'); s = await at(pg);
    ok(s.phase === 'check' && /Check the rhythm/.test(s.head) && s.total === '00:00' && s.tab === '00:00' && s.rhythm === 'due' && s.does === 'shock,noshock,rosc,epi,amio,lido,access,airway,note' && s.log === 1, 'start: the rhythm check is asked for at once, and every button is there');
    ok(await pg.$eval('[data-ac-ref="Reversible causes"]', d => d.open), 'a folded list that was open stays open when the page redraws');
    await adv(pg, 20); s = await at(pg); ok(s.total === '00:20' && s.tab === '00:20' && s.phase === 'check', 'the clock runs, in the panel and in the tab');
    await act(pg, 'shock'); s = await at(pg);
    ok(s.phase === 'cpr' && s.head === 'CPR' && s.left === '02:00' && s.tasks.join('|') === 'IV access; IO if IV is not quick' && s.shocks === 1 && s.cycle === 1 && s.rhythm === 'early' && s.log === 2 && /^00:20.*Shock 1\. CPR resumed$/.test(s.first), 'shock 1: two minutes of CPR, and this cycle is for access');
    await adv(pg, 45); s = await at(pg); ok(s.left === '01:15' && s.total === '01:05' && await pg.$eval('#ac-bar', e => Math.abs(parseFloat(e.style.width) - 38) <= 1), 'the two minutes count down and the bar fills');
    await act(pg, 'access'); s = await at(pg); ok(s.tasks.length === 0 && !/access/.test(s.does) && s.log === 3, 'access logged: the job is done and its row has left the to-do list (v8.44)');
    await adv(pg, 74); ok((await at(pg)).phase === 'cpr' && (await at(pg)).left === '00:01', 'one second before the two minutes the page still says CPR');
    const vib0 = await pg.evaluate(() => window.__vib), osc0 = await pg.evaluate(() => window.__osc);
    await adv(pg, 1); s = await at(pg);
    ok(s.phase === 'check' && s.head === 'Rhythm check' && /Change the compressor/.test(s.sub) && s.tasks.length === 3 && s.rhythm === 'due' && s.total === '02:20', 'at two minutes the page calls the rhythm check and the change of compressor');
    ok(await pg.evaluate((v) => window.__vib > v, vib0), 'and the device buzzes'); ok(await pg.evaluate(() => window.__osc) === osc0 + 5, 'and sounds five tones: Start was a press of a button, which is what lets a page make sound');
    await act(pg, 'shock'); s = await at(pg);
    ok(s.shocks === 2 && s.tasks[0] === 'Epinephrine 1 mg now' && /advanced airway/.test(s.tasks[1]) && s.epiHot && s.epiBtnHot && s.epiText === 'give now', 'shock 2: epinephrine now, and the airway');
    await act(pg, 'epi'); s = await at(pg); ok(s.epi === 1 && !s.epiHot && !s.epiBtnHot && s.epiText === '00:00 ago · next in 03:00' && /Epinephrine 1 mg \(dose 1\)/.test(s.first), 'epinephrine given: counted, timed, and not asked for again for three minutes');
    await act(pg, 'epi'); ok((await at(pg)).epi === 1 && (await at(pg)).log === 5, 'a double tap is one dose');
    await adv(pg, 10); s = await at(pg); ok(s.epiText === '00:10 ago · next in 02:50' && s.left === '01:50', 'the time since epinephrine runs beside the count-down');
    await act(pg, 'airway'); ok((await at(pg)).tasks.length === 0 && !/airway/.test((await at(pg)).does), 'airway logged');
    await adv(pg, 110); ok((await at(pg)).phase === 'check', 'two minutes later: check again');
    await act(pg, 'shock'); s = await at(pg);
    ok(s.shocks === 3 && s.tasks[0] === 'Amiodarone 300 mg, or lidocaine 1 to 1.5 mg/kg' && s.tasks[1] === 'Treat reversible causes' && await pg.$eval('[data-ac-do="amio"] b', e => e.textContent) === 'Amiodarone 300 mg', 'shock 3: the antiarrhythmic, first dose');
    await pg.fill('[data-ac-wt]', '80'); await pg.$eval('[data-ac-wt]', e => e.dispatchEvent(new Event('change', { bubbles: true }))); await pg.waitForTimeout(60); s = await at(pg);
    ok(s.tasks[0] === 'Amiodarone 300 mg, or lidocaine 80 to 120 mg' && await pg.$eval('[data-ac-do="lido"] span', e => e.textContent) === '80 to 120 mg · IV or IO' && await pg.inputValue('[data-ac-wt]') === '80', 'a weight turns the lidocaine dose into milligrams');
    await act(pg, 'amio'); s = await at(pg); ok(s.anti === 1 && await pg.$eval('[data-ac-do="amio"] b', e => e.textContent) === 'Amiodarone 150 mg' && await pg.$eval('[data-ac-do="lido"] span', e => e.textContent) === '40 to 60 mg · IV or IO' && /^04:20.*Amiodarone 300 mg$/.test(s.first), 'amiodarone 300 mg given: the buttons move to the second dose');
    /* epinephrine's window: given at 02:20; can be repeated from 05:20; due at 07:20 */
    await adv(pg, 59); s = await at(pg); ok(s.total === '05:19' && !s.epiHot && /next in 00:01/.test(s.epiText), 'a second before three minutes epinephrine still waits');
    await adv(pg, 1); s = await at(pg); ok(s.epiHot && s.epiBtnHot && /can be repeated$/.test(s.epiText) && s.tasks.some(x => /Epinephrine 1 mg can be repeated \(3 to 5 min since the last\)/.test(x)), 'at three minutes it can be repeated, and the page says so');

    /* ---------------------------------------------------------------- the other pathways, with the clock running */
    await mode(pg, 'tachy'); s = await at(pg);
    ok(s.mode === 'tachy' && s.tab === '05:20' && await pg.$eval('[data-ac-panel="tachy"] [data-ac-card]', e => e.getAttribute('data-ac-card') === 'stable' && e.querySelectorAll('.ac-signs li').length === 5), 'tachycardia opens on the question of stability, with the five signs, and the arrest clock stays in the tab');
    await adv(pg, 5); ok((await at(pg)).tab === '05:25', 'and keeps running there');
    await pick(pg, 'stable:false'); ok(await pg.$eval('[data-ac-panel="tachy"] [data-ac-card]', e => /Synchronised cardioversion/.test(e.querySelector('h4').textContent) && /at least 200 J/.test(e.textContent) && /If it does not convert/.test(e.textContent)), 'unstable: cardioversion');
    await pick(pg, 'stable:true'); await pick(pg, 'wide:true'); await pick(pg, 'regular:true');
    ok(await pg.$eval('[data-ac-panel="tachy"] [data-ac-card]', e => /Wide, regular and monomorphic/.test(e.querySelector('h4').textContent) && /1360 mg has been given/.test(e.textContent) && /No verapamil or diltiazem/.test(e.querySelector('[data-ac-warn]').textContent)), 'stable, wide, regular: procainamide’s ceiling by the weight already entered, and the warning');
    await pick(pg, 'wide:false'); ok(await pg.$eval('[data-ac-panel="tachy"]', e => e.querySelector('[data-ac-card]').getAttribute('data-ac-card') === 'regular' && !e.querySelector('[data-ac-pick="regular:true"][aria-checked="true"]')), 'changing an earlier answer clears the later one');
    await pick(pg, 'regular:true'); ok(await pg.$eval('[data-ac-panel="tachy"] [data-ac-card]', e => /Adenosine 6 mg/.test(e.textContent) && !e.querySelector('[data-ac-warn]')), 'narrow and regular: vagal manoeuvres and adenosine');
    await tap(pg, '[data-ac-reset="tachy"]'); ok(await pg.$eval('[data-ac-panel="tachy"] [data-ac-card]', e => e.getAttribute('data-ac-card') === 'stable'), 'Start again returns to the first question');
    await mode(pg, 'brady'); await pick(pg, 'compromise:true');
    ok(await pg.$eval('[data-ac-panel="brady"]', e => /Atropine 1 mg as a bolus/.test(e.textContent) && /dopamine \(400 to 1600 mcg\/min\)/.test(e.textContent) && e.querySelector('[data-ac-atro]').getAttribute('data-ac-atro') === 'now'), 'bradycardia with compromise: atropine, then pacing or an infusion, dopamine by the weight');
    await act(pg, 'atro'); ok(await pg.$eval('[data-ac-atro]', e => e.getAttribute('data-ac-atro') === 'wait' && e.getAttribute('data-n') === '1' && /1 mg given/.test(e.textContent) && /Can be repeated in 03:00/.test(e.textContent)), 'atropine given: counted, with three minutes to wait');
    await adv(pg, 100); s = await at(pg);   // the arrest's two minutes are up while the reader is elsewhere: 04:20 + 2:00 = 06:20
    ok(s.mode === 'brady' && s.call && s.total === null && s.tab === '07:05', 'when the rhythm check falls due on another pathway, a banner calls the reader back');
    ok(await pg.$eval('#ac-atro', e => e.textContent) === 'Can be repeated in 01:20', 'the atropine wait counts down meanwhile');
    await adv(pg, 80); ok(await pg.$eval('[data-ac-atro]', e => e.getAttribute('data-ac-atro') === 'window' && /Can be repeated now/.test(e.textContent)), 'at three minutes atropine can be repeated');
    await act(pg, 'atro'); await adv(pg, 2); await act(pg, 'atro');
    ok(await pg.$eval('[data-ac-atro]', e => e.getAttribute('data-ac-atro') === 'max' && e.querySelector('[data-ac-do="atro"]').disabled && /3 mg given/.test(e.textContent) && /pacing or an infusion/.test(e.textContent)), 'after 3 mg the button rests and the page points to pacing or an infusion');
    await tap(pg, '[data-ac-atro-undo]'); ok(await pg.$eval('[data-ac-atro]', e => e.getAttribute('data-n') === '2'), 'a dose can be taken back');
    await tap(pg, '[data-ac-call]'); s = await at(pg); ok(s.mode === 'arrest' && s.phase === 'check' && s.epiHot && /due$/.test(s.epiText) && s.tasks.length === 3, 'the banner leads back to the arrest; epinephrine, five minutes on, is due');

    /* ---------------------------------------------------------------- a reload in the middle of the code */
    const before = await at(pg); await pg.reload(); await pg.waitForSelector('[data-home]');
    ok(await pg.$eval('[data-home-acls]', e => e.getAttribute('data-home-acls') === 'running' && /A code is running: 08:27/.test(e.textContent)), 'after a reload the home page says a code is running, with its clock');
    await tap(pg, '[data-home-acls]'); await pg.waitForSelector('[data-acls]'); s = await at(pg);
    ok(s.total === before.total && s.shocks === 3 && s.epi === 1 && s.anti === 1 && s.log === before.log && s.phase === 'check' && await pg.inputValue('[data-ac-wt]') === '80', 'and the page resumes where it was: the clock, the counts, the record, the weight');
    await act(pg, 'noshock'); s = await at(pg); ok(s.phase === 'cpr' && s.left === '02:00' && s.tasks[0] === 'Epinephrine 1 mg is due (over 5 min since the last)' && /asystole or PEA\. No shock/.test(s.first), 'VF that has become asystole: CPR, and epinephrine');
    await act(pg, 'epi'); await adv(pg, 30);
    await act(pg, 'note'); ok((await at(pg)).log === 10, 'an empty note is not added'); await pg.fill('#ac-note', 'family at the bedside'); await act(pg, 'note'); s = await at(pg); ok(s.log === 11 && /Note: family at the bedside$/.test(s.first), 'a note joins the record');
    await tap(pg, '[data-ac-undo]'); ok((await at(pg)).log === 10 && !/Note/.test((await at(pg)).first), 'Undo takes back the last entry');

    /* ---------------------------------------------------------------- ROSC, the pulse lost, the end */
    await act(pg, 'rosc'); s = await at(pg); const roscAt = s.total;
    ok(s.phase === 'rosc' && s.head === 'Pulse is back' && s.does === 'torosc,rearrest,note' && roscAt === '08:57' && /^08:57.*ROSC$/.test(s.first), 'ROSC: the clock stops, and the page offers the care after ROSC or a second arrest');
    await adv(pg, 30); ok((await at(pg)).total === roscAt && (await at(pg)).tab === roscAt, 'the clock stays stopped');
    await act(pg, 'torosc'); s = await at(pg);
    ok(s.mode === 'rosc' && await pg.$eval('[data-ac-panel="rosc"]', e => /ROSC at 14:11:07/.test(e.querySelector('[data-ac-roscat]').textContent) && e.querySelectorAll('[data-ac-group]').length === 4 && e.querySelectorAll('[data-ac-tick]').length === 14), 'After ROSC: the time of ROSC, four groups, fourteen things to tick');
    await tap(pg, '[data-ac-tick="oxygen"]'); await tap(pg, '[data-ac-tick="map"]'); await mode(pg, 'arrest'); await mode(pg, 'rosc');
    eq(await pg.$$eval('[data-ac-tick][aria-checked="true"]', a => a.map(x => x.getAttribute('data-ac-tick'))), ['oxygen', 'map'], 'ticks stay while the reader moves between pathways');
    ok(await pg.$eval('[data-ac-tick="oxygen"]', e => /SpO2 90 to 98%/.test(e.textContent)) && await pg.$eval('[data-ac-panel="rosc"]', e => /32 and 37\.5 °C/.test(e.textContent) && /72 hours or more/.test(e.textContent)), 'with the targets in them');
    await tap(pg, '[data-ac-reset="rosc"]'); ok(await pg.locator('[data-ac-tick][aria-checked="true"]').count() === 0, 'Untick all');
    await mode(pg, 'arrest'); await act(pg, 'rearrest'); s = await at(pg);
    ok(s.phase === 'check' && s.total === '09:27' && s.rhythm === 'due' && /Pulse lost\. CPR restarted/.test(s.first) && s.shocks === 3, 'the pulse is lost: CPR again, the rhythm check due, the clock counting from the first start');
    await act(pg, 'shock'); await adv(pg, 33);
    await tap(pg, '[data-ac-copy]'); await pg.waitForTimeout(150); const clip = await pg.evaluate(() => navigator.clipboard.readText());
    ok(clip.indexOf('CARDIAC ARREST RECORD\n\nClock started 14:02:10\nRunning for 10:00\nShocks: 4. Epinephrine: 2 doses. Amiodarone: 1. Lidocaine: 0.\n\n00:00  14:02:10  Clock started. CPR\n00:20  14:02:30  Rhythm check: VF or pulseless VT. Shock 1. CPR resumed\n') === 0 && /\n09:27 {2}14:11:37 {2}Rhythm check: VF or pulseless VT\. Shock 4\. CPR resumed\n$/.test(clip) && clip.split('\n').length === 20, 'Copy puts the record on the clipboard as plain text, every event with both its times');
    ok(await pg.$eval('[data-ac-copy]', e => e.textContent) === 'Copied', 'and says so');
    await tap(pg, '[data-ac-end]'); ok(await pg.$eval('[data-ac-end]', e => e.hasAttribute('data-armed') && e.textContent === 'End the code?') && (await at(pg)).phase === 'cpr', 'End asks first');
    await tap(pg, '[data-ac-end]'); s = await at(pg); ok(s.phase === 'ended' && s.does === '' && s.total === '10:00' && !(await pg.$('[data-ac-end]')) && /Code ended$/.test(s.first), 'and then ends the code: no more buttons, the record stays');
    await adv(pg, 20); ok((await at(pg)).total === '10:00', 'an ended code’s clock does not move');
    const k = await kept(pg); ok(k && Object.keys(k).sort().join() === 'atro,ev,tick,wt' && k.ev.length === 14 && k.ev.every(e => Object.keys(e).every(x => x === 't' || x === 'k' || x === 'x')) && k.wt === '80', 'what is kept on the device: events and their times, the atropine times, the ticks and the weight');
    eq(await pg.evaluate(() => Object.keys(localStorage).filter(x => /acls/i.test(x)).sort()), ['pcd.acls.v1'], 'under one key');
    await tap(pg, '[data-ac-clear]'); ok(await pg.$eval('[data-ac-clear]', e => e.textContent === 'Clear the record?'), 'Clear asks first'); await tap(pg, '[data-ac-clear]'); s = await at(pg);
    ok(s.phase === 'ready' && s.log === 0 && s.does === 'start' && (await kept(pg)).ev.length === 0 && (await kept(pg)).atro.length === 0 && (await kept(pg)).wt === '', 'and then empties the record, on the page and on the device, the weight with it (v8.45: the next patient is someone else)');
    ok(reqs.length === 0, 'nothing was sent anywhere: ' + reqs.slice(0, 3).join(' '));

    /* ---------------------------------------------------------------- the sound */
    eq(await pg.$$eval('[data-ac-sound]', a => a.map(x => x.getAttribute('data-ac-sound') + ':' + x.getAttribute('aria-checked') + ':' + x.textContent)), ['tree:true:Tree on', 'metro:false:Metronome off', 'alert:true:Alerts on'], 'alerts start on, the metronome off; on a wide screen the tree is shown (v8.44)');
    await act(pg, 'start'); await act(pg, 'noshock'); const o1 = await pg.evaluate(() => window.__osc); await pg.waitForTimeout(1200);
    ok(await pg.evaluate(() => window.__osc) === o1, 'no metronome until it is switched on');
    await tap(pg, '[data-ac-sound="metro"]'); await pg.waitForTimeout(2300); const o2 = await pg.evaluate(() => window.__osc);
    ok(o2 - o1 >= 3 && o2 - o1 <= 6 && await pg.$eval('[data-ac-sound="metro"]', e => e.getAttribute('aria-checked') === 'true' && e.textContent === 'Metronome on'), 'the metronome clicks at about 110 a minute while compressions go on (' + (o2 - o1) + ' clicks in 2.3 s)');
    await adv(pg, 120); const o3 = await pg.evaluate(() => window.__osc); ok(o3 - o2 >= 5, 'with sound started, the rhythm check is called aloud');
    await act(pg, 'rosc'); await pg.waitForTimeout(300); const o4 = await pg.evaluate(() => window.__osc); await pg.waitForTimeout(1300); ok(await pg.evaluate(() => window.__osc) === o4, 'the metronome stops at ROSC');
    await tap(pg, '[data-ac-sound="alert"]'); eq(await pg.evaluate(() => JSON.parse(localStorage.getItem('pcd.aclssound.v1'))), { alert: false, metro: true }, 'the two choices are remembered');
    await tap(pg, '[data-ac-sound="metro"]'); await tap(pg, '[data-ac-sound="alert"]'); await tap(pg, '[data-ac-clear]'); await tap(pg, '[data-ac-clear]');

    /* ---------------------------------------------------------------- a phone */
    const ph = await open(393, 852); await ph.evaluate(() => localStorage.setItem('__off', '0'));
    ok(await ph.$eval('[data-home-acls]', e => e.getBoundingClientRect().bottom < 600 && e.getBoundingClientRect().height >= 44), 'phone: the way in is on the first screen of the home page');
    await tap(ph, '[data-home-acls]'); await ph.waitForSelector('[data-acls]'); await act(ph, 'start'); await act(ph, 'shock'); await adv(ph, 125); await act(ph, 'shock');
    await ph.evaluate(() => document.querySelector('[data-acls]').scrollIntoView({ block: 'start' })); await ph.waitForTimeout(120);
    const box = await ph.evaluate(() => { const r = (s) => document.querySelector(s).getBoundingClientRect(); return { now: r('.ac-now').top, rhythm: r('.ac-rhythm').bottom, drugs: r('.ac-drugs').bottom, tabs: r('.ac-tabs').height, over: document.documentElement.scrollWidth - window.innerWidth,
      small: Array.from(document.querySelectorAll('[data-acls] .ac-big, [data-acls] .ac-tab')).filter(x => x.getBoundingClientRect().height < 44).length, short: Array.from(document.querySelectorAll('.ac-ts')).map(x => getComputedStyle(x).display === 'none' ? '' : x.textContent).join(), long: Array.from(document.querySelectorAll('.ac-tl')).filter(x => getComputedStyle(x).display !== 'none').length }; });
    ok(box.over <= 0 && box.small === 0 && box.tabs < 70 && box.short === 'Arrest,Tachy,Brady,After ROSC' && box.long === 0, 'phone: nothing spills sideways, every button is at least 44 px tall, the toggle is one row of short names ' + JSON.stringify(box));
    ok(box.rhythm < 480 && box.drugs < 780, 'phone: the card, the three rhythm buttons and the drugs are on one screen (' + Math.round(box.rhythm) + ', ' + Math.round(box.drugs) + ')');
    for (const m of ['tachy', 'brady', 'rosc']) { await mode(ph, m); if (m === 'tachy') { await pick(ph, 'stable:true'); await pick(ph, 'wide:true'); await pick(ph, 'regular:true'); } if (m === 'brady') await pick(ph, 'compromise:true');
      ok(await ph.evaluate(() => document.documentElement.scrollWidth - window.innerWidth) <= 0, 'phone: ' + m + ' does not spill sideways'); }
    await ph.evaluate(() => window.scrollTo(0, 900)); await ph.waitForTimeout(120);
    ok(await ph.$eval('.ac-tabs', e => { const r = e.getBoundingClientRect(); return r.top >= -1 && r.top < 30; }), 'phone: the toggle stays at the top of the screen while the page scrolls');
    await mode(ph, 'arrest'); await tap(ph, '[data-ac-clear]'); await tap(ph, '[data-ac-clear]');

    /* ---------------------------------------------------------------- dark theme, and the shared edition */
    const lum = (c) => { const v = c.match(/\d+(\.\d+)?/g).map(Number).slice(0, 3).map(x => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
    const con = (p) => { const x = lum(p[0]), y = lum(p[1]); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
    for (const theme of ['light', 'dark']) {
      const dk = await open(1280, 900); await dk.evaluate((t) => { localStorage.setItem('__off', '0'); document.documentElement.setAttribute('data-theme', t); }, theme); await buddy(dk); await act(dk, 'start');
      const pairs = (sel) => dk.$$eval(sel, a => a.map(e => { let bg = e; while (bg && /rgba\(0, 0, 0, 0\)|transparent/.test(getComputedStyle(bg).backgroundColor)) bg = bg.parentElement; return [getComputedStyle(e).color, getComputedStyle(bg || document.body).backgroundColor]; }));
      let cs = await pairs('.ac-now h4, .ac-now .ac-sub, .ac-tasks li, [data-ac-do="shock"] b, [data-ac-do="shock"] span, [data-ac-do="rosc"] b, [data-ac-do="rosc"] span, .ac-tab[aria-selected="true"] .ac-tl, #ac-tabclock, .ac-total .nod-l');
      await act(dk, 'shock'); await adv(dk, 125); await act(dk, 'shock'); cs = cs.concat(await pairs('[data-ac-tile="epi"] .nod-l, [data-ac-tile="epi"] b, #ac-epi, [data-ac-do="epi"] b, [data-ac-do="epi"] span, .ac-log li span, .ac-log time, .ac-wall, .ac-ref summary, [data-ac-sound]'));
      await mode(dk, 'tachy'); await pick(dk, 'stable:false'); cs = cs.concat(await pairs('[data-ac-card] h4, [data-ac-card] li, [data-ac-card] h5'));
      await pick(dk, 'stable:true'); await pick(dk, 'wide:true'); await pick(dk, 'regular:false'); cs = cs.concat(await pairs('[data-ac-card] h4, [data-ac-card] li, [data-ac-warn], .ac-seg .ch'));
      await mode(dk, 'brady'); await pick(dk, 'compromise:true'); await act(dk, 'atro'); cs = cs.concat(await pairs('[data-ac-atro] .ac-sub, [data-ac-do="atro"] b, [data-ac-do="atro"] span, [data-ac-atro-undo]'));
      await mode(dk, 'rosc'); await tap(dk, '[data-ac-tick="oxygen"]'); cs = cs.concat(await pairs('[data-ac-tick="oxygen"] span + span, [data-ac-tick="map"] span + span, .ac-group h5'));
      ok(cs.length >= 45 && cs.every(p => con(p) >= 4.5), theme + ' theme: the card, the buttons, the counters, the record, the pathway cards and the ticks are readable (lowest ' + Math.min.apply(null, cs.map(con)).toFixed(1) + ' of ' + cs.length + '; low: ' + cs.map((p, i) => i + ':' + con(p).toFixed(1) + ' ' + p.join('/')).filter(x => +x.split(':')[1].split(' ')[0] < 4.5).join(' ') + ')');
      await mode(dk, 'arrest'); await tap(dk, '[data-ac-clear]'); await tap(dk, '[data-ac-clear]'); }
    const ed = await open(1280, 900, { query: '?edition=shared' }); await ed.evaluate(() => window.__pft.setMode('learn', { topic: 'acls_buddy' })); await ed.waitForTimeout(150);
    ok(!(await ed.$('[data-acls]')) && !(await ed.$('[data-home-acls]')) && !(await ed.evaluate(() => /ACLS buddy/.test(document.body.innerText))), 'the shared edition does not have it');
    ok(errs.length === 0, 'no console errors: ' + errs.slice(0, 3).join(' | '));
  } catch (e) { fails++; console.error(e); }
  await b.close(); console.log('e2e42: ' + passes + ' passed, ' + fails + ' failed'); process.exit(fails ? 1 : 0);
})();
