// v8.19 in the browser: the sedation recorder asks for a reassessment when each dose is expected to peak. The prompts panel
// (what is coming, due, overdue), the sound and the buzz, the one-tap depth and the full set as answers, the line above the dose
// buttons, the 5-minute set, a threshold recheck, scope out, a reversal watch, handover, the pause after 30 idle minutes, the bar
// on other pages and at start-up, the tap that lands as the panel moves, dark theme, a phone and print. Only failures print.
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const path = require('path');
const FILE = 'file://' + path.resolve(__dirname, '..', 'dist', 'PulmCritDaddy_standalone.html');
let fails = 0, passes = 0;
const ok = (c, m) => { if (c) passes++; else { fails++; console.log('FAIL:', m); } };
/* a clock the test owns (14:00 today, moved on by hand, shared by every page of a context) and a stand-in for the sound and the buzz */
const INIT = () => { const d = new Date(); d.setHours(14, 0, 0, 0); const t0 = d.getTime(); const off = () => { try { return +(localStorage.getItem('__off') || 0); } catch (e) { return 0; } };
  window.__pftNow = () => t0 + off(); window.__osc = 0; window.__vib = 0;
  class FakeAC { constructor() { this.state = 'running'; this.currentTime = 0; this.destination = {}; } resume() { return Promise.resolve(); }
    createOscillator() { window.__osc++; return { type: '', frequency: { value: 0 }, connect() { }, start() { }, stop() { } }; } createGain() { return { gain: { setValueAtTime() { }, exponentialRampToValueAtTime() { } }, connect() { } }; } }
  window.AudioContext = FakeAC; try { Object.defineProperty(navigator, 'vibrate', { value: () => { window.__vib++; return true; }, configurable: true }); } catch (e) { /* no buzz to count */ } };
const mk = (pg) => ({ txt: (sel) => pg.$eval(sel, e => e.textContent), count: (sel) => pg.locator(sel).count(), attr: (sel, a) => pg.getAttribute(sel, a),
  over: () => pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
  go: async (t) => { await pg.evaluate((x) => window.__pft.setMode('learn', { topic: x }), t); await pg.waitForSelector('.learn-body[data-topic="' + t + '"]'); await pg.waitForTimeout(140); },
  click: async (sel) => { await pg.click(sel); await pg.waitForTimeout(70); },
  /* move the clock on, then give the recorder's one-second tick time to see it and its 300 ms tap guard time to pass */
  tick: async (min) => { await pg.evaluate((m) => { localStorage.setItem('__off', String(+(localStorage.getItem('__off') || 0) + Math.round(m * 60000))); }, min); await pg.waitForTimeout(1450); },
  vit: async (o) => { for (const k of ['hr', 'sbp', 'dbp', 'spo2', 'rr', 'co2']) await pg.fill('[data-sr-in="' + k + '"]', o[k] === undefined ? '' : String(o[k])); if (o.depth) await pg.click('[data-sr-depth="' + o.depth + '"]'); await pg.click('[data-sr-vit-add]'); await pg.waitForTimeout(90); },
  dose: async (id, amt) => { if (!(await pg.locator('[data-sr-drug="' + id + '"]').count())) await pg.click('[data-sr-more]'); await pg.click('[data-sr-drug="' + id + '"]'); await pg.click('[data-sr-amt="' + amt + '"]'); await pg.waitForTimeout(90); },
  ev: async (id) => { await pg.click('[data-sr-tab="ev"]'); await pg.click('[data-sr-ev="' + id + '"]'); await pg.waitForTimeout(90); await pg.click('[data-sr-tab="drug"]'); },
  due: (a) => pg.getAttribute('[data-sr-due]', a), out: (a) => pg.getAttribute('[data-sr-out]', a),
  rings: () => pg.evaluate(() => window.__pft.sed.rings.join()), osc: () => pg.evaluate(() => window.__osc), vib: () => pg.evaluate(() => window.__vib),
  items: (sel) => pg.$$eval(sel + ' [data-sr-item]', a => a.map(e => e.getAttribute('data-kind') + ':' + e.getAttribute('data-state')).join()) });
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1380, height: 1000 }, colorScheme: 'light' }); await ctx.addInitScript(INIT);
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message)); const D = mk(page);
  await page.goto(FILE); await page.waitForSelector('[data-home]'); await page.evaluate(() => { localStorage.removeItem('pcd.sedrec.v1'); localStorage.removeItem('pcd.sedsound.v1'); localStorage.setItem('__off', '0'); });
  await page.reload(); await page.waitForSelector('[data-home]');

  // ================================================================ the page, and an empty record
  await D.go('sed_record');
  ok(await D.count('[data-sr-due]') === 1 && await D.due('data-alert') === '' && await D.due('data-due') === '0' && await D.due('data-wait') === '0' && await D.count('[data-sr-alert]') === 0 && await D.count('[data-sr-next]') === 0, 'an empty record: the prompts panel is there and asks for nothing');
  ok(/Each dose sets a timer to its expected peak/.test(await D.txt('[data-sr-tally]')) && await D.attr('[data-sr-snd]', 'aria-pressed') === 'true' && await D.txt('[data-sr-snd]') === 'Sound on' && await page.$eval('[data-sr-hold]', e => e.hidden) && await D.count('[data-sr-nextcell]') === 0, 'it says what it will do, sound is on, and nothing sits above the dose buttons yet');
  ok((await page.$$eval('.learn-body > h3, .learn-body h3', a => a.map(e => e.textContent))).indexOf('When it asks you to reassess') >= 0 && await page.$$eval('.learn-body .edu-tbl', a => a.some(t => /Asks after/.test(t.textContent) && t.querySelectorAll('tbody tr').length === 11 && /Midazolam\s*4:00/.test(t.textContent) && /Fentanyl\s*3:00 and 8:00/.test(t.textContent))) && await D.count('.learn-body details.edu-fold') === 4 && await D.count('.learn-body .srcs li') === 9, 'the page explains the prompts: eleven rows of drug, time and reason, and where the times come from');

  // ================================================================ a dose starts its clock
  await D.vit({ hr: 92, sbp: 128, dbp: 72, spo2: 97, rr: 18, co2: 36, depth: 'awake' });
  ok(await D.due('data-wait') === '0' && await D.due('data-alert') === '' && !(await page.$eval('[data-sr-hold]', e => e.hidden)) && /No dose is waiting/.test(await D.txt('[data-sr-hold]')), 'a baseline alone starts no timer');
  await D.tick(2); await D.dose('fent', '25');
  ok(await D.due('data-wait') === '3' && await D.items('[data-sr-next]') === 'drug:wait,routine:wait,drug:wait' && (await page.$$eval('[data-sr-next] .sr-nx-w', a => a.map(e => e.textContent).join())) === 'peak check,next set,breathing check' && /^in (3:00|2:5\d)$/.test(await D.txt('[data-sr-next] [data-sr-cd]')), 'fentanyl at 14:02: a peak check in 3 min, the 5-minute set, and a breathing check at 8');
  ok(await D.attr('[data-sr-nextcell]', 'data-sr-nextcell') === 'wait' && /Next check/.test(await D.txt('[data-sr-nextcell]')) && /Fentanyl · (3:00|2:5\d)/.test(await D.txt('[data-sr-nextcell]')) && await D.attr('[data-sr-hold]', 'data-sr-hold') === 'wait' && /^Too early to judge Fentanyl 25 mcg: (3:00|2:5\d) to go\.$/.test(await D.txt('[data-sr-hold]')), 'the strip counts down to it, and the line above the dose buttons says it is too early to judge');
  await D.tick(1); await D.dose('midaz', '0.5');
  ok(await D.due('data-wait') === '4' && await D.count('[data-sr-next] [data-sr-item]') === 3 && await D.txt('.sr-nx-more') === '+ 1 more' && /^in (2:00|1:5\d)$/.test(await D.txt('[data-sr-next] [data-sr-cd]')) && await page.$eval('[data-sr-bar]', e => parseFloat(e.style.width) > 20 && parseFloat(e.style.width) < 50), 'midazolam at 14:03 adds its own; the first countdown has moved and its bar has filled a third');
  ok(await D.rings() === '' && await D.osc() === 0 && await D.count('.sr-vit .ck-in.need') === 0, 'nothing has sounded, and no field is marked');

  // ================================================================ due, then overdue
  await D.tick(2);
  ok(await D.due('data-alert') === 'due' && await D.due('data-due') === '2' && await D.attr('[data-sr]', 'data-alert') === 'due' && await D.attr('[data-sr-alert]', 'data-sr-alert') === 'due' && await D.txt('.sr-al-h b') === 'Reassess now' && /2 prompts/.test(await D.txt('.sr-al-h')) && await D.items('[data-sr-alert]') === 'drug:due,routine:due', '14:05: the fentanyl peak check and the 5-minute set fall due together, in one card');
  ok(/Fentanyl 25 mcg analgesia at its peak \(3–5 min\)/.test(await D.txt('[data-sr-alert] li')) && /Comfort and breathing/.test(await D.txt('[data-sr-alert] li em')) && /^(now|due 0:0\d ago)$/.test(await D.txt('[data-sr-alert] li time')) && await D.count('[data-sr-qd]') === 5 && await D.txt('[data-sr-full]') === 'Enter a full set', 'the card names the dose, why now and what to look at, and offers the five depths and a full set');
  ok(await D.rings() === 'due' && await D.osc() === 2 && await D.vib() === 1, 'it sounded once, two tones, and buzzed');
  ok(await D.attr('[data-sr-nextcell]', 'data-sr-nextcell') === 'due' && /Reassess/.test(await D.txt('[data-sr-nextcell]')) && /Fentanyl · now/.test(await D.txt('[data-sr-nextcell]')) && await D.attr('[data-sr-strip]', 'data-alert') === 'due' && await D.attr('[data-sr-hold]', 'data-sr-hold') === 'due' && /^Reassess before another dose: Fentanyl 25 mcg is due a look\.$/.test(await D.txt('[data-sr-hold]')), 'the strip and the line above the dose buttons say the same');
  ok((await page.$$eval('.sr-vit .ck-in.need [data-sr-in]', a => a.map(e => e.getAttribute('data-sr-in')).join())) === 'hr,sbp,spo2,rr,co2' && await page.$eval('.sr-alert', e => getComputedStyle(e).backgroundColor !== getComputedStyle(document.querySelector('.sr-due')).backgroundColor), 'the fields that would answer are marked, and the card stands out from its panel');
  await D.tick(1); ok(await D.due('data-alert') === 'due' && await D.rings() === 'due' && /^due 1:0\d ago$/.test(await D.txt('[data-sr-alert] li time')), 'a minute on it is still due and has not sounded again');
  await D.tick(1);
  ok(await D.due('data-alert') === 'over' && await D.txt('.sr-al-h b') === 'Reassessment overdue' && await D.items('[data-sr-alert]') === 'drug:over,routine:over,drug:due' && /^overdue 2:0\d$/.test(await D.txt('[data-sr-alert] li time')) && await D.rings() === 'due,over' && await D.osc() === 6 && /Fentanyl · overdue/.test(await D.txt('[data-sr-nextcell]')), '14:07: two minutes past, the card turns to overdue and sounds again with four tones; the midazolam check joins it');
  ok(await page.$eval('.sr-alert.over', e => getComputedStyle(e).animationName === 'sr-pulse') && /Midazolam 0\.5 mg can be judged now \(sedation is reached at 3–5 min\)/.test(await D.txt('[data-sr-alert] li:nth-child(3)')), 'the overdue card pulses; midazolam is named with its reason');
  await D.tick(0.6); ok(await D.rings() === 'due,over,over', 'unanswered, it sounds again after 30 s');

  // ================================================================ answering
  await page.fill('[data-sr-at]', '13:30'); const n0 = +(await D.out('data-n')); await D.click('[data-sr-qd="mod"]');
  ok(+(await D.out('data-n')) === n0 + 1 && await D.out('data-checks') === '2' && await D.out('data-checks-done') === '1' && await D.out('data-checks-late') === '1' && await D.items('[data-sr-alert]') === 'routine:over' && await D.count('[data-sr-qd]') === 0 && await D.txt('[data-sr-full]') === 'Enter vital signs', 'one tap on Moderate is recorded and answers both dose checks (fentanyl late, midazolam on time); the 5-minute set still wants numbers');
  ok(await page.$eval('[data-sr-log] [data-sr-row] time', e => e.textContent) === '14:07' && await page.$eval('[data-sr-at]', e => e.value) === '13:30', 'the tapped answer is stamped now, and a time waiting in the Time box stays for the entry it was typed for'); await page.fill('[data-sr-at]', '');
  ok(/^Fentanyl 25 mcg: breathing is most depressed \(5–15 min after the dose\)\. Given 5:\d\d ago\.$/.test(await D.txt('[data-sr-hold]')) && await D.attr('[data-sr-hold]', 'data-sr-hold') === 'late', 'the line above the dose buttons now carries the fentanyl breathing window');
  await D.click('[data-sr-full]'); ok(await page.evaluate(() => document.activeElement && document.activeElement.getAttribute('data-sr-in')) === 'hr', 'Enter vital signs puts the cursor in the first field wanted');
  await D.vit({ hr: 84, sbp: 110, dbp: 60, spo2: 95, rr: 12, co2: 42, depth: 'mod' });
  ok(await D.due('data-alert') === '' && await D.due('data-due') === '0' && await D.count('[data-sr-alert]') === 0 && await D.out('data-checks') === '3' && await D.out('data-checks-done') === '2' && await D.txt('[data-sr-tally]') === '2 of 3 checks on time, 1 late.' && /No dose is waiting/.test(await D.txt('[data-sr-hold]')) && await D.count('.sr-vit .ck-in.need') === 0, 'a full set clears the card; it is inside the fentanyl window, so it answers the breathing check too');
  const row = (re) => page.$$eval('[data-sr-log] [data-sr-row]', (a, src) => { const r = a.filter(e => new RegExp(src).test(e.querySelector('.sr-txt').firstChild.textContent))[0]; return r ? { tags: Array.from(r.querySelectorAll('.sr-ck')).map(x => x.className.replace('sr-ck', '').trim() + '|' + x.textContent).join(';'), attr: r.getAttribute('data-checks') } : null; }, re.source);
  { const f = await row(/^Fentanyl 25/), m = await row(/^Midazolam 0\.5/);
    ok(f && f.tags === 'warn|Peak check due 14:05, recorded 14:07;ok|Breathing check 14:07 ✓' && f.attr === 'warn ok' && m && m.tags === 'ok|Peak check 14:07 ✓', 'in the log each dose carries what became of its checks'); }
  ok(await page.$$eval('.sr-tiles .pr-num', a => a.some(t => /Timed checks/.test(t.textContent) && /2 of 3 on time/.test(t.textContent) && /1 late/.test(t.textContent)) && a.some(t => /Vital signs/.test(t.textContent) && /2 sets/.test(t.textContent) && /1 depth check/.test(t.textContent))), 'the summary has a Timed checks tile, and counts the tapped depth apart from the sets');
  { const note = await D.txt('[data-sr-note]'); ok(/Reassessment: 3 timed checks \(dose peaks, rate changes, threshold crossings, scope out\); 2 recorded within 2 min; 1 later \(fentanyl 25 mcg given 14:02, recorded 14:07\)\./.test(note) && /Vital signs \(2 sets and 1 depth check; longest interval while sedated/.test(note), 'the note carries the sentence'); }

  // ================================================================ sound off, a repeated dose, sound on
  await D.tick(0.4); await D.click('[data-sr-snd]');
  ok(await D.attr('[data-sr-snd]', 'aria-pressed') === 'false' && await D.txt('[data-sr-snd]') === 'Sound off' && await page.evaluate(() => localStorage.getItem('pcd.sedsound.v1')) === '0', 'sound can be turned off, and the choice is kept');
  const o0 = await D.osc(), v0 = await D.vib(); await D.dose('prop', '10');
  ok(/^Too early to judge Propofol 10 mg: (2:00|1:5\d) to go\.$/.test(await D.txt('[data-sr-hold]')), 'propofol at 14:08: too early to judge for 2 min');
  await D.tick(1); await D.dose('prop', '10');
  { const rws = await page.$$eval('[data-sr-log] [data-sr-row]', a => a.filter(e => /^Propofol 10/.test(e.querySelector('.sr-txt').firstChild.textContent)).map(r => Array.from(r.querySelectorAll('.sr-ck')).map(x => x.textContent).join()));
    ok(rws.length === 2 && rws[0] === 'Peak check at 14:11' && rws[1] === 'Peak check passed to the next dose' && await D.out('data-checks') === '3', 'repeated a minute later: the first dose’s check passes to the second, and nothing counts as missed'); }
  await D.tick(2);
  ok(await D.due('data-alert') === 'due' && await D.items('[data-sr-alert]') === 'drug:due' && /Propofol 10 mg at its expected peak \(about 2 min\)/.test(await D.txt('[data-sr-alert] li')) && /due,over,over,due$/.test(await D.rings()) && await D.osc() === o0 && await D.vib() === v0, '14:11: the propofol check falls due and is shown, in silence');
  await D.click('[data-sr-qd="deep"]'); ok(await D.due('data-alert') === '' && await D.out('data-checks') === '4' && await D.out('data-checks-done') === '3', 'Deep answers it');
  await D.click('[data-sr-snd]'); ok(await D.attr('[data-sr-snd]', 'aria-pressed') === 'true' && await D.osc() === o0 + 2 && await page.evaluate(() => localStorage.getItem('pcd.sedsound.v1')) === '1', 'turning sound back on plays it once, so you know it works');

  // ================================================================ a threshold crossing, scope out, a reversal agent, handover
  await D.tick(1); await D.vit({ hr: 70, spo2: 86, rr: 7 });
  ok(await D.out('data-flags') === '1' && (await D.items('[data-sr-next]')).indexOf('flag:wait') === 0 && /Recheck/.test(await D.txt('[data-sr-next] [data-kind="flag"]')) && /^in (2:00|1:5\d)$/.test(await D.txt('[data-sr-next] [data-kind="flag"] [data-sr-cd]')), '14:12: a set with a saturation of 86% and a rate of 7 asks for a recheck in 2 min');
  await D.tick(2);
  ok(await D.due('data-alert') === 'due' && await D.items('[data-sr-alert]') === 'flag:due' && /Recheck SpO₂ under 90%, Respiratory rate under 8/.test(await D.txt('[data-sr-alert] li')) && (await page.$$eval('.sr-vit .ck-in.need [data-sr-in]', a => a.map(e => e.getAttribute('data-sr-in')).join())) === 'spo2,rr' && await D.count('[data-sr-qd]') === 0, '14:14: it asks for exactly those two values, and a depth would not answer it');
  await D.vit({ spo2: 95, rr: 12 }); ok(await D.due('data-alert') === '' && await D.out('data-checks-done') === '4', 'the two values back inside clear it');
  const r0 = (await D.rings()).split(',').length; await D.ev('end'); await page.waitForTimeout(1200);
  ok(await D.due('data-alert') === 'due' && await D.items('[data-sr-alert]') === 'ev:due' && /Scope out the stimulus is gone/.test(await D.txt('[data-sr-alert] li')) && (await D.rings()).split(',').length === r0 + 1 && await D.count('[data-sr-qd]') === 5, 'scope out asks for a look at once, with a sound');
  await D.click('[data-sr-qd="mod"]'); ok(await D.due('data-alert') === '' && await D.out('data-checks') === '6' && await D.out('data-checks-done') === '5', 'and a depth answers it');
  await D.dose('flum', '0.2');
  ok(await D.count('[data-sr-watch]') === 1 && /^Reversal watch: flumazenil, last dose 14:14\. Observe for resedation until 16:14, and say so at handover\.$/.test(await D.txt('[data-sr-watch]')) && (await D.items('[data-sr-next]')).indexOf('drug:wait') === 0 && /response check/.test(await D.txt('[data-sr-next] li')) && /No dose is waiting/.test(await D.txt('[data-sr-hold]')), 'flumazenil starts a response check and a 2-hour resedation watch; it does not hold up the dose buttons');
  await D.ev('handoff');
  ok(await D.due('data-alert') === '' && await D.due('data-wait') === '0' && await D.count('[data-sr-next]') === 0 && await D.count('[data-sr-watch]') === 1 && await D.count('[data-sr-nextcell]') === 0 && await D.out('data-checks') === '6', 'handover ends the prompts and keeps the watch on screen');
  { const f = await row(/^Flumazenil 0\.2/), note = await D.txt('[data-sr-note]');
    ok(f && f.tags === '|Response check not due before handover;|Peak check not due before handover' && /Reversal watch: observe for resedation until 16:14, 2 h after the last reversal dose at 14:14\./.test(note) && /Reassessment: 6 timed checks .*; 5 recorded within 2 min; 1 later/.test(note), 'the flumazenil checks are closed, not missed; the note says until when to watch'); }

  // ================================================================ on other pages, at start-up, and a record left idle
  await D.click('[data-sr-clear]'); await D.click('[data-sr-clear]'); ok(await D.out('data-n') === '0' && await D.due('data-wait') === '0' && await D.count('[data-sr-watch]') === 0, 'clearing the record clears the prompts');
  await D.dose('prop', '10'); await D.go('sed_guide'); await page.waitForTimeout(1200);
  ok(await page.evaluate(() => { const b = document.getElementById('sed-alert'); return !b || b.hidden; }), 'on another page, with nothing due, there is no bar');
  const r1 = (await D.rings()).split(',').length; await D.tick(2);
  ok(await page.evaluate(() => { const b = document.getElementById('sed-alert'); return !!b && !b.hidden && b.getAttribute('role') === 'alert'; }) && /^Sedation record: reassess now\. Vital signs, Propofol 10 mg$/.test(await D.txt('#sed-alert [data-sa-text]')) && await D.attr('#sed-alert', 'data-sed-alert') === 'due' && (await D.rings()).split(',').length === r1 + 1, 'two minutes later a bar at the foot of the page says what is due, with the same sound');
  await page.evaluate(() => window.__pft.setMode('home')); await page.waitForSelector('[data-home]'); await page.waitForTimeout(1200);
  ok(await page.evaluate(() => { const b = document.getElementById('sed-alert'), r = b.getBoundingClientRect(); return !b.hidden && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth && getComputedStyle(b).position === 'fixed'; }), 'the bar follows to the home page, fixed inside the window');
  { const p2 = await ctx.newPage(); p2.on('pageerror', e => errs.push('second page: ' + e.message)); await p2.goto(FILE); await p2.waitForSelector('[data-home]'); await p2.waitForTimeout(1500);
    ok(await p2.evaluate(() => { const b = document.getElementById('sed-alert'); return !!b && !b.hidden && /reassess/i.test(b.textContent); }), 'opened afresh, the guide finds the running record and asks straight away'); await p2.close(); }
  await D.click('#sed-alert [data-sa-open]'); await page.waitForSelector('[data-sr]'); await page.waitForTimeout(150);
  ok(await page.evaluate(() => document.getElementById('sed-alert').hidden) && await D.due('data-alert') !== '' && await D.items('[data-sr-alert]') === 'routine:' + (await D.due('data-alert')) + ',drug:' + (await D.due('data-alert')), 'its button opens the recorder, where the card takes over');
  await D.tick(31);
  ok(await D.due('data-stale') === 'true' && await D.due('data-alert') === '' && await D.count('[data-sr-alert]') === 0 && /^No entry for 33 min, so the prompts have paused\./.test(await D.txt('[data-sr-stale]')) && await D.count('[data-sr-nextcell]') === 0, 'after half an hour without an entry the prompts pause and say so');
  await D.go('sed_guide'); await page.waitForTimeout(1200); ok(await page.evaluate(() => document.getElementById('sed-alert').hidden), 'and the bar on other pages goes quiet');
  await D.go('sed_record'); await D.vit({ hr: 80, sbp: 118, dbp: 64, spo2: 97, rr: 14, depth: 'min' });
  ok(await D.due('data-stale') === 'false' && await D.count('[data-sr-stale]') === 0 && await D.due('data-alert') === '' && await D.items('[data-sr-next]') === 'routine:wait', 'a new set resumes them');

  // ================================================================ a tap that lands as the panel moves
  await D.dose('prop', '10'); await page.waitForTimeout(400);
  { const g = await page.evaluate(() => new Promise((res) => { const box = document.querySelector('[data-sr-due]'), out = document.querySelector('[data-sr-out]');
      const mo = new MutationObserver(() => { if (box.getAttribute('data-alert') !== 'due') return; mo.disconnect(); const a = out.getAttribute('data-n'); document.querySelector('[data-sr-amt="20"]').click(); res({ a: a, b: out.getAttribute('data-n'), toast: (document.querySelector('.toast') || {}).textContent || '' }); });
      mo.observe(box, { attributes: true }); localStorage.setItem('__off', String(+localStorage.getItem('__off') + 120000)); }));
    ok(g.a === g.b && /screen moved/i.test(g.toast), 'a dose tapped in the instant the card appears is not recorded, and says so');
    await page.waitForTimeout(450); await D.click('[data-sr-amt="20"]'); ok(+(await D.out('data-n')) === +g.a + 1, 'the same tap a moment later is'); }

  // ================================================================ print
  await page.emulateMedia({ media: 'print' }); ok(await page.$eval('[data-sr-due]', e => getComputedStyle(e).display === 'none') && await page.$eval('[data-sr-hold]', e => getComputedStyle(e).display === 'none'), 'printed, the prompts are left out'); await page.emulateMedia({ media: 'screen' });
  await ctx.close();

  // ================================================================ dark theme
  const dctx = await browser.newContext({ viewport: { width: 1380, height: 1000 }, colorScheme: 'dark' }); await dctx.addInitScript(INIT); const dk = await dctx.newPage(); dk.on('pageerror', e => errs.push('dark: ' + e.message)); const K = mk(dk);
  await dk.goto(FILE); await dk.waitForSelector('[data-home]'); await dk.evaluate(() => { localStorage.removeItem('pcd.sedrec.v1'); localStorage.setItem('__off', '0'); }); await dk.reload(); await dk.waitForSelector('[data-home]');
  await K.go('sed_record'); await K.vit({ hr: 80, sbp: 120, dbp: 70, spo2: 97, rr: 14, depth: 'awake' }); await K.dose('midaz', '1'); await K.tick(4);
  { const c = await dk.evaluate(() => { const g = (q, p) => getComputedStyle(document.querySelector(q))[p]; return { card: g('.sr-alert', 'backgroundColor'), panel: g('.sr-due', 'backgroundColor'), ink: g('.sr-alert b', 'color'), page: g('body', 'backgroundColor'), em: g('.sr-al-list em', 'color'), qd: g('.sr-qd .ch', 'backgroundColor'), qdInk: g('.sr-qd .ch', 'color') }; });
    ok(await K.due('data-alert') === 'due' && await dk.$eval('.sr-alert', e => getComputedStyle(e).borderLeftColor) === 'rgb(217, 154, 123)' && c.card !== c.panel && c.card !== c.page && c.ink === 'rgb(244, 242, 236)' && c.qd !== c.qdInk && c.em !== c.card && await K.over() <= 0, 'dark: the card is tinted, its text is the light ink, and the depth buttons read'); }
  await K.tick(2); ok(await K.due('data-alert') === 'over' && await dk.$eval('.sr-alert.over', e => getComputedStyle(e).borderLeftColor) === 'rgb(217, 138, 134)', 'dark: overdue takes the red of this theme');
  await K.go('sed_guide'); await dk.waitForTimeout(1200); ok(await dk.$eval('#sed-alert', e => !e.hidden && getComputedStyle(e).backgroundColor !== getComputedStyle(document.body).backgroundColor && getComputedStyle(e).borderTopColor === 'rgb(217, 138, 134)'), 'dark: the bar on other pages too');
  await dctx.close();

  // ================================================================ phone
  const pctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: 'light', deviceScaleFactor: 2, hasTouch: true, isMobile: true }); await pctx.addInitScript(INIT); const ph = await pctx.newPage(); ph.on('pageerror', e => errs.push('phone: ' + e.message)); const M = mk(ph);
  await ph.goto(FILE); await ph.waitForSelector('[data-home]'); await ph.evaluate(() => { localStorage.removeItem('pcd.sedrec.v1'); localStorage.setItem('__off', '0'); }); await ph.reload(); await ph.waitForSelector('[data-home]');
  await M.go('sed_record'); await M.vit({ hr: 90, sbp: 120, dbp: 70, spo2: 97, rr: 16, depth: 'awake' }); await M.dose('fent', '25'); await M.dose('midaz', '0.5');
  const h1 = await ph.$eval('.sr-strip', e => e.getBoundingClientRect().height);
  ok(await M.over() <= 0 && await M.due('data-wait') === '4' && await ph.$eval('[data-sr-next]', e => e.getBoundingClientRect().width <= 390), 'phone: the coming checks fit the screen');
  await M.tick(4.2);
  const h2 = await ph.$eval('.sr-strip', e => e.getBoundingClientRect().height);
  ok(await M.due('data-alert') === 'due' && await M.over() <= 0 && h2 <= h1 + 6 && await ph.$eval('.sr-strip .sr-cell.wide', e => getComputedStyle(e).display === 'none') && await M.count('[data-sr-nextcell]') === 1, 'phone: when a prompt is live the strip does not grow, the last-dose row giving way to it');
  ok(await ph.$$eval('[data-sr-qd]', a => a.length === 5 && a.every(b => b.getBoundingClientRect().height >= 36 && b.getBoundingClientRect().right <= 390)) && await ph.$eval('.sr-alert', e => e.getBoundingClientRect().right <= 390 && e.scrollWidth <= e.clientWidth + 1), 'phone: the five depths are finger-sized and inside the card');
  await ph.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await ph.waitForTimeout(100); await ph.tap('[data-sr-strip]'); await ph.waitForTimeout(300);
  ok(await ph.$eval('[data-sr-alert]', e => { const r = e.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; }), 'phone: from the foot of the page, a tap on the strip brings the card into view');
  await ph.tap('[data-sr-qd="mod"]'); await ph.waitForTimeout(150); ok(await M.items('[data-sr-alert]') === 'routine:due' || await M.due('data-alert') === '', 'phone: a tap on a depth answers the dose checks');
  await M.go('sed_guide'); await M.tick(3);
  ok(await ph.evaluate(() => { const b = document.getElementById('sed-alert'), t = document.querySelector('.tabbar'); if (!b || b.hidden) return false; const r = b.getBoundingClientRect(), tr = t.getBoundingClientRect(); return r.bottom <= tr.top + 1 && r.left >= 0 && r.right <= innerWidth; }) && await M.over() <= 0, 'phone: on another page the bar sits above the tab bar');
  await pctx.close();

  ok(errs.length === 0, 'no page errors: ' + errs.slice(0, 3).join(' | '));
  console.log('e2e22 ' + passes + ' passed, ' + fails + ' failed');
  await browser.close(); process.exit(fails ? 1 : 0);
})();
