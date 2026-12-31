// v8.41 in the browser: the note writer. A note is written the way a reader would (typing, tapping the review of systems,
// the Normal buttons, the laboratory boxes, the plan by problem and by system) and the plain text beside the form is read
// back; Copy puts exactly that text on the clipboard, and where the browser refuses, the note is selected instead. Then the
// promise the page makes: nothing typed reaches the device's storage or the network, the note survives a walk to another
// page of the guide and does not survive a reload, and Clear asks once and empties it. Last, the phone width, the shared
// edition (which has no note writer) and the marks on every box.
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const path = require('path');
const URL = 'file://' + path.resolve(__dirname, '..', 'dist', 'PulmCritDaddy_standalone.html');
let fails = 0, passes = 0; const ok = (c, m) => { if (c) passes++; else { fails++; console.log('FAIL:', m); } };
const eq = (a, b, m) => ok(a === b, m + '\n   got: ' + JSON.stringify(a) + '\n  want: ' + JSON.stringify(b));
/* words that appear nowhere else in the page, to look for where they must not be */
const MARK = { story: 'zebrafinch dyspnea for three days', reason: 'quokka shortness of breath', plan: 'axolotl ceftriaxone', lab: '138.25' };
(async () => {
  const b = await chromium.launch(); const errs = [];
  const open = async (w, h, o) => { o = o || {};
    const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: w < 500, permissions: o.noClip ? [] : ['clipboard-read', 'clipboard-write'] }), pg = await ctx.newPage();
    pg.on('pageerror', e => errs.push(e.message.slice(0, 160))); pg.on('dialog', d => d.accept().catch(() => {}));
    if (o.init) await pg.addInitScript(o.init);
    await pg.goto(URL + (o.query || '')); await pg.waitForSelector('[data-home]'); await pg.waitForTimeout(150); return pg; };
  const pre = (pg) => pg.$eval('#nt-pre', e => e.hidden ? '' : e.textContent);
  const fill = async (pg, sel, v) => { await pg.fill(sel, v); };
  const tap = async (pg, sel) => { await pg.$eval(sel, e => e.click()); await pg.waitForTimeout(30); };
  try {
    /* ------------------------------------------------------------------ a wide window: the way in, and an empty page */
    const pg = await open(1280, 900);
    ok(await pg.$eval('[data-home-note] b', e => e.textContent) === 'Note writer', 'the home page has a Note writer row');
    ok(await pg.$eval('[data-home-quick]', e => e.firstElementChild.hasAttribute('data-home-note') && e.children.length === 2), 'it sits above Ask in the same list');
    ok(await pg.$eval('#note', e => !e.hidden && e.getAttribute('aria-label') === 'Write a note' && e.getBoundingClientRect().width > 20), 'the header has a page icon for it');
    const reqs = []; pg.on('request', r => reqs.push(r.url()));
    await pg.click('#note'); await pg.waitForSelector('[data-note="hp"]');
    ok(await pg.$eval('.note .home-word', e => e.textContent.trim()) === 'Note writer' && await pg.$eval('[data-nt-warn]', e => /never saved on this device and never sent anywhere/.test(e.textContent) && /no box for a name, a date of birth or a record number/.test(e.textContent)), 'the page says what it is and what it does not keep');
    ok(await pg.$eval('#nt-none', e => !e.hidden) && await pre(pg) === '' && await pg.$$eval('[data-nt-copy]', a => a.length === 2 && a.every(x => x.disabled)), 'an empty page: no note yet, and nothing to copy');
    ok(await pg.$$eval('.nt-sec', a => a.map(s => s.getAttribute('data-nt-sec')).join()) === 'story,ros,history,vitals,labs,studies,plan' && await pg.$$eval('.nt-sec', a => a.every(s => s.open)), 'seven parts, all open');
    ok(await pg.$$eval('[data-nt-dot]', a => a.length === 14 && a.every(d => d.getAttribute('data-on') === 'false')), 'no part is marked as filled');
    ok(await pg.$eval('.note', e => !e.querySelector('form') && !e.querySelector('[name]') && !e.querySelector('input[type="date"], input[type="tel"], input[type="email"]')), 'no form to submit, no named box, no date box');
    ok(await pg.$$eval('.note .nt-in, .note .nt-ta', a => a.length > 60 && a.every(x => x.getAttribute('autocomplete') === 'off' && x.getAttribute('spellcheck') === 'false' && x.getAttribute('data-gramm') === 'false' && x.getAttribute('data-ms-editor') === 'false')), 'every box tells the browser and writing assistants to leave it alone');
    ok(await pg.$$eval('.note .nt-l, .note [placeholder]', a => !a.some(x => /\b(name|mrn|dob|birth|record number|ssn)\b/i.test(x.textContent + ' ' + (x.getAttribute('placeholder') || '')))), 'no box asks for an identifier');

    /* ------------------------------------------------------------------ writing the note */
    await fill(pg, '[data-nt="reason"]', MARK.reason); await fill(pg, '[data-nt="story"]', MARK.story + '\nNo sick contacts.');
    eq(await pre(pg), 'HISTORY AND PHYSICAL\n\nCHIEF COMPLAINT / REASON FOR CONSULT\n' + MARK.reason + '\n\nHISTORY OF PRESENT ILLNESS\n' + MARK.story + '\nNo sick contacts.\n', 'the story appears as it is typed');
    ok(await pg.$$eval('[data-nt-dot="story"]', a => a.every(d => d.getAttribute('data-on') === 'true')) && await pg.$$eval('[data-nt-copy]', a => a.every(x => !x.disabled)) && await pg.$eval('#nt-count', e => e.textContent) === '8 lines', 'the part is marked, Copy wakes, and the lines are counted');
    ok(await pg.$eval('[data-nt="story"]', e => document.activeElement === e), 'typing does not move the cursor out of the box');
    /* the review of systems: once reports, twice denies, a third time clears */
    const chip = (k) => pg.$eval('[data-nt-ros="' + k + '"]', e => e.getAttribute('data-s') + '|' + e.getAttribute('aria-label') + '|' + e.textContent);
    await tap(pg, '[data-nt-ros="resp:cough"]'); eq(await chip('resp:cough'), 'pos|cough: reports|+cough', 'one tap: reports');
    await tap(pg, '[data-nt-ros="resp:cough"]'); eq(await chip('resp:cough'), 'neg|cough: denies|−cough', 'two taps: denies');
    await tap(pg, '[data-nt-ros="resp:cough"]'); eq(await chip('resp:cough'), '|cough: not asked|cough', 'three taps: cleared');
    await tap(pg, '[data-nt-ros="resp:dyspnea"]'); await tap(pg, '[data-nt-ros="const:fever"]'); await tap(pg, '[data-nt-rest="resp"]'); await pg.check('[data-nt="rosRest"]');
    ok(/REVIEW OF SYSTEMS\nConstitutional: reports fever\.\nRespiratory: reports dyspnea; denies cough, sputum, hemoptysis, wheeze, pleuritic chest pain\.\nAll other systems reviewed and negative\.\n/.test(await pre(pg)), 'the review of systems reads as tapped, and "denies the rest" fills only the unanswered');
    await fill(pg, '[data-nt="history.pmh"]', 'COPD'); await fill(pg, '[data-nt="history.meds"]', 'Tiotropium\nLisinopril');
    /* vital signs, and an examination where a normal line is written only on a tap */
    await fill(pg, '[data-nt="vitals.t"]', '38.4'); await fill(pg, '[data-nt="vitals.hr"]', '112'); await fill(pg, '[data-nt="vitals.bp"]', '92/54'); await fill(pg, '[data-nt="vitals.spo2"]', '91'); await fill(pg, '[data-nt="vitals.o2"]', '4 L nasal cannula');
    ok(!/Exam:/.test(await pre(pg)), 'no examination is written before anything is entered');
    const norm = (id) => pg.$eval('[data-nt-normal="' + id + '"]', e => e.textContent + '|' + e.disabled);
    eq(await norm('cv'), 'Normal|false', 'an empty system offers Normal');
    await tap(pg, '[data-nt-normal="cv"]'); eq(await norm('cv'), 'Clear|false', 'after the tap the button clears it again');
    ok(await pg.$eval('[data-nt="exam.cv"]', e => e.value) === 'Regular rate and rhythm. No murmurs, rubs or gallops.', 'the normal line is in the box, to be edited');
    await fill(pg, '[data-nt="exam.lungs"]', 'Crackles at the right base.'); eq(await norm('lungs'), 'Normal|true', 'a box with the reader’s own words cannot be overwritten by Normal');
    await tap(pg, '[data-nt-normal="abd"]'); await tap(pg, '[data-nt-normal="abd"]'); ok(await pg.$eval('[data-nt="exam.abd"]', e => e.value) === '', 'Clear takes the normal line out');
    ok(/OBJECTIVE\nVitals: T 38\.4 \| HR 112 \| BP 92\/54 \| SpO2 91% on 4 L nasal cannula\nExam:\n  Cardiovascular: Regular rate and rhythm\. No murmurs, rubs or gallops\.\n  Lungs: Crackles at the right base\.\n/.test(await pre(pg)), 'vital signs and examination as entered, in the page’s order');
    await fill(pg, '[data-nt="labs.na"]', MARK.lab); await fill(pg, '[data-nt="labs.cr"]', '1.4'); await fill(pg, '[data-nt="labs.wbc"]', '14.2'); await fill(pg, '[data-nt="labs.ph"]', '7.31'); await fill(pg, '[data-nt="labs.gasnote"]', 'arterial');
    await fill(pg, '[data-nt="labs.lac"]', '3.1'); await fill(pg, '[data-nt="labsMore"]', 'Urinalysis: negative'); await fill(pg, '[data-nt="micro"]', 'Blood cultures x2 pending'); await fill(pg, '[data-nt="studies.cxr"]', 'Right lower lobe consolidation.');
    ok(/Labs:\n  Chemistry: Na 138\.25, Cr 1\.4\n  CBC: WBC 14\.2\n  Blood gas: pH 7\.31 \(arterial\)\n  Other: Lactate 3\.1\n  Urinalysis: negative\nMicrobiology: Blood cultures x2 pending\nImaging and studies:\n  Chest radiograph: Right lower lobe consolidation\.\n/.test(await pre(pg)), 'laboratory values by group, then microbiology and imaging');
    /* the plan: by problem, then by system */
    await fill(pg, '[data-nt="assessment"]', 'Sepsis from pneumonia.'); await fill(pg, '[data-nt-prob="0"] [data-nt="problem.title"]', 'Pneumonia'); await fill(pg, '[data-nt-prob="0"] [data-nt="problem.plan"]', MARK.plan + '\nfollow cultures');
    await pg.click('[data-nt-add]'); ok(await pg.$$eval('[data-nt-prob]', a => a.length) === 2 && await pg.$eval('[data-nt-prob="1"] [data-nt="problem.title"]', e => document.activeElement === e), 'Add a problem adds a row and puts the cursor in it');
    await fill(pg, '[data-nt-prob="1"] [data-nt="problem.title"]', 'AKI'); await fill(pg, '[data-nt="closing.code"]', 'Full code');
    ok(/ASSESSMENT\nSepsis from pneumonia\.\n\nPLAN\n1\. Pneumonia\n   - axolotl ceftriaxone\n   - follow cultures\n2\. AKI\n\nCode status: Full code\n$/.test(await pre(pg)), 'the plan is numbered by problem, each step on a dash, and ends on the closing lines');
    await pg.click('[data-nt-systems]'); ok(await pg.$$eval('[data-nt-prob]', a => a.length) === 10 && /2\. AKI\n\nCode status/.test(await pre(pg)), 'Plan by system adds eight headings, and none is printed without a plan');
    await fill(pg, '[data-nt-prob="4"] [data-nt="problem.plan"]', 'Wean oxygen'); ok(/2\. AKI\n3\. Respiratory\n   - Wean oxygen\n\nCode status/.test(await pre(pg)), 'a system is printed once it has a plan');
    /* removing: at once when the row is empty, after a second tap when it holds something */
    await pg.click('[data-nt-rm="9"]'); ok(await pg.$$eval('[data-nt-prob]', a => a.length) === 9, 'an empty row goes at once');
    await pg.click('[data-nt-rm="4"]'); ok(await pg.$eval('[data-nt-rm="4"]', e => e.textContent + '|' + e.hasAttribute('data-armed')) === 'Remove it?|true' && await pg.$$eval('[data-nt-prob]', a => a.length) === 9, 'a row with a plan asks first');
    await pg.click('[data-nt-rm="4"]'); ok(await pg.$$eval('[data-nt-prob]', a => a.length) === 8 && !/\d\. Respiratory/.test(await pre(pg)), 'and goes on the second tap');
    ok(await pg.$$eval('[data-nt-dot]', a => a.every(d => d.getAttribute('data-on') === 'true')), 'every part is now marked as filled');
    const full = await pre(pg);
    ok(await pg.evaluate(() => window.PFT_NOTE && typeof window.PFT_NOTE.text === 'function') && !/[ \t]\n/.test(full) && !/\n\n\n/.test(full), 'the text is tidy: no trailing spaces, no doubled blank lines');

    /* ------------------------------------------------------------------ Copy */
    await pg.click('.nt-out [data-nt-copy]'); await pg.waitForTimeout(150);
    eq(await pg.evaluate(() => navigator.clipboard.readText()), full, 'Copy puts the note on the clipboard, exactly as shown');
    ok(await pg.$eval('.nt-out [data-nt-copy]', e => e.textContent) === 'Copied' && /Note copied/.test(await pg.$eval('#toast', e => e.textContent)), 'and says so');
    await pg.waitForTimeout(1900); ok(await pg.$eval('.nt-out [data-nt-copy]', e => e.textContent) === 'Copy note', 'the button goes back to its name');

    /* ------------------------------------------------------------------ nothing kept, nothing sent */
    const kept = await pg.evaluate(async (marks) => { const dump = (s) => { let t = ''; try { for (let i = 0; i < s.length; i++) { const k = s.key(i); t += k + '=' + s.getItem(k) + '\n'; } } catch (e) { t = ''; } return t; };
      const all = dump(localStorage) + dump(sessionStorage) + document.cookie + location.href + JSON.stringify(history.state || {}); let dbs = []; try { dbs = (await indexedDB.databases()).map(d => d.name); } catch (e) { dbs = []; }
      return { hit: marks.filter(m => all.indexOf(m) >= 0), dbs: dbs, attrs: Array.from(document.querySelectorAll('.note [value]')).filter(e => marks.some(m => (e.getAttribute('value') || '').indexOf(m) >= 0)).length }; }, Object.values(MARK));
    ok(kept.hit.length === 0, 'nothing typed is in the device’s storage, a cookie, the address or the history entry: ' + kept.hit.join());
    ok(reqs.length === 0, 'no request was made while the note was written and copied: ' + reqs.slice(0, 3).join(' '));
    /* a walk to another page and back keeps the note; the Back button names the page */
    await pg.evaluate(() => window.__pft.setMode('calcs')); await pg.waitForTimeout(150);
    ok(/Note writer/.test(await pg.$eval('#back', e => (e.getAttribute('aria-label') || '') + ' ' + (e.getAttribute('title') || ''))), 'Back is labelled with the note writer');
    ok(!(await pg.$('.note')) && !(await pg.evaluate((m) => document.body.innerText.indexOf(m) >= 0, MARK.story)), 'on another page of the guide none of the note is on screen');
    await pg.click('#back'); await pg.waitForSelector('.note'); eq(await pre(pg), full, 'coming back, the note is as it was left');
    ok(await pg.$eval('[data-nt="story"]', e => e.value.indexOf('zebrafinch') === 0) && await pg.$eval('[data-nt-ros="resp:dyspnea"]', e => e.getAttribute('data-s')) === 'pos' && await pg.$eval('[data-nt="rosRest"]', e => e.checked), 'and so are the boxes, the taps and the tick');
    /* the two kinds of note */
    await pg.click('[data-nt-type="progress"]'); await pg.waitForSelector('[data-note="progress"]'); const prog = await pre(pg);
    ok(prog.indexOf('PROGRESS NOTE\n\nINTERVAL EVENTS / SUBJECTIVE\n' + MARK.story) === 0 && !/CHIEF COMPLAINT|PAST MEDICAL|MEDICATIONS/.test(prog) && !(await pg.$('[data-nt-sec="history"]')) && !(await pg.$('[data-nt="reason"]')), 'a progress note has its own head and no first-note history');
    ok(await pg.$eval('[data-nt-type="progress"]', e => e.getAttribute('aria-checked') === 'true' && document.activeElement === e), 'the choice is marked and keeps the focus');
    await pg.click('[data-nt-type="hp"]'); await pg.waitForSelector('[data-note="hp"]'); eq(await pre(pg), full, 'going back to an H&P loses nothing');
    /* Clear asks once */
    await pg.click('[data-nt-clear]'); ok(await pg.$eval('[data-nt-clear]', e => e.textContent) === 'Clear everything?' && await pre(pg) === full, 'Clear asks first');
    await pg.click('[data-nt-clear]'); await pg.waitForTimeout(100);
    ok(await pre(pg) === '' && await pg.$$eval('.note .nt-in, .note .nt-ta', a => a.every(x => x.value === '')) && await pg.$$eval('[data-nt-ros]', a => a.every(x => x.getAttribute('data-s') === '')) && !(await pg.$eval('[data-nt="rosRest"]', e => e.checked)) && await pg.$$eval('[data-nt-prob]', a => a.length) === 1, 'and then every box, tap and tick is empty');
    ok(!(await pg.evaluate((m) => document.documentElement.innerHTML.indexOf(m) >= 0, MARK.story)), 'none of the cleared text is left anywhere in the page');
    /* a reload starts empty */
    await fill(pg, '[data-nt="story"]', MARK.story); await pg.reload(); await pg.waitForSelector('[data-home]'); await pg.evaluate(() => window.__pft.setMode('note')); await pg.waitForSelector('.note');
    ok(await pre(pg) === '' && await pg.$eval('[data-nt="story"]', e => e.value) === '', 'after a reload the note is gone');

    /* ------------------------------------------------------------------ where the browser will not copy */
    const blocked = await open(1280, 900, { noClip: true, init: 'Object.defineProperty(navigator, "clipboard", { value: { writeText: function () { return Promise.reject(new Error("no")); } }, configurable: true }); document.execCommand = function () { return false; };' });
    await blocked.evaluate(() => window.__pft.setMode('note')); await blocked.waitForSelector('.note'); await fill(blocked, '[data-nt="story"]', 'Only this.');
    await blocked.click('.nt-out [data-nt-copy]'); await blocked.waitForTimeout(150);
    ok(await blocked.evaluate(() => window.getSelection().toString().replace(/\r/g, '')) === 'HISTORY AND PHYSICAL\n\nHISTORY OF PRESENT ILLNESS\nOnly this.' && /selected/.test(await blocked.$eval('#toast', e => e.textContent)), 'the note is selected for the reader’s own Copy, and the page says so');

    /* ------------------------------------------------------------------ a phone */
    const ph = await open(393, 852); await tap(ph, '[data-home-note]'); await ph.waitForSelector('.note');
    await fill(ph, '[data-nt="story"]', 'Short of breath since Monday.'); await tap(ph, '[data-nt-ros="resp:cough"]'); await tap(ph, '[data-nt-normal="gen"]'); await fill(ph, '[data-nt="labs.k"]', '4.1');
    const m = await ph.evaluate(() => { const r = (s) => document.querySelector(s).getBoundingClientRect(), cs = (s) => getComputedStyle(document.querySelector(s));
      return { over: document.documentElement.scrollWidth - window.innerWidth, fs: [cs('[data-nt="story"]').fontSize, cs('[data-nt="labs.k"]').fontSize, cs('[data-nt="vitals.hr"]').fontSize], barCopy: r('.nt-bar-copy').width, chip: r('[data-nt-ros="resp:cough"]').height, cols: cs('.nt-cols').gridTemplateColumns.split(' ').length,
        tab: (document.querySelector('.tb[aria-current="page"]') || { getAttribute: () => '' }).getAttribute('data-tab'), keys: [cs('[data-nt="vitals.hr"]'), 0].length && document.querySelector('[data-nt="labs.k"]').getAttribute('inputmode') }; });
    ok(m.over <= 0, 'a phone: the page does not scroll sideways (' + m.over + ')'); ok(m.fs.every(f => parseFloat(f) >= 16), 'boxes are 16 px so that a phone does not zoom into them: ' + m.fs.join());
    ok(m.barCopy > 60 && m.cols === 1 && m.chip >= 30 && m.tab === 'home' && m.keys === 'decimal', 'one column, Copy in the bar, chips a finger can hit, the Home tab lit, a number pad for laboratory values');
    await ph.evaluate(() => window.scrollTo(0, 2400)); await ph.waitForTimeout(120);
    ok(await ph.evaluate(() => { const r = document.querySelector('.nt-bar').getBoundingClientRect(); return r.top >= -1 && r.top < 8 && r.bottom < 70; }), 'the bar of parts stays at the top while the form scrolls');
    await tap(ph, '[data-nt-go="plan"]'); await ph.waitForTimeout(120);
    ok(await ph.evaluate(() => { const r = document.querySelector('#nt-sec-plan').getBoundingClientRect(); return r.top > 40 && r.top < 120; }), 'a tap on a part brings it up under the bar');
    await tap(ph, '.nt-bar-copy'); await ph.waitForTimeout(150);
    eq(await ph.evaluate(() => navigator.clipboard.readText()), 'HISTORY AND PHYSICAL\n\nHISTORY OF PRESENT ILLNESS\nShort of breath since Monday.\n\nREVIEW OF SYSTEMS\nRespiratory: reports cough.\n\nOBJECTIVE\nExam:\n  General: No acute distress.\nLabs:\n  Chemistry: K 4.1\n', 'the bar’s Copy copies the same note');
    /* a folded part keeps what is in it, and its boxes grow when it is opened again */
    await ph.$eval('#nt-sec-story', e => { e.open = false; }); await ph.waitForTimeout(60); await ph.evaluate(() => window.__pft.setMode('home')); await ph.evaluate(() => window.__pft.setMode('note')); await ph.waitForSelector('.note');
    ok(await ph.$eval('#nt-sec-story', e => !e.open) && /Short of breath since Monday/.test(await pre(ph)), 'a part folded shut stays folded and stays in the note');

    /* ------------------------------------------------------------------ dark theme, and the shared edition */
    const dk = await open(1280, 900); await dk.evaluate(() => { document.documentElement.setAttribute('data-theme', 'dark'); window.__pft.setMode('note'); }); await dk.waitForSelector('.note'); await fill(dk, '[data-nt="story"]', 'x'); await tap(dk, '[data-nt-ros="cv:chest pain"]');
    const lum = (c) => { const m2 = c.match(/\d+(\.\d+)?/g).map(Number).slice(0, 3).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * m2[0] + 0.7152 * m2[1] + 0.0722 * m2[2]; };
    const con = (a, c) => { const x = lum(a), y = lum(c); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
    const dc = await dk.evaluate(() => { const cs = (s) => getComputedStyle(document.querySelector(s)); return { box: [cs('[data-nt="story"]').color, cs('[data-nt="story"]').backgroundColor], pre: [cs('#nt-pre').color, cs('#nt-pre').backgroundColor], chip: [cs('[data-nt-ros="cv:chest pain"]').color, cs('[data-nt-ros="cv:chest pain"]').backgroundColor] }; });
    ok(con(dc.box[0], dc.box[1]) >= 4.5 && con(dc.pre[0], dc.pre[1]) >= 4.5 && con(dc.chip[0], dc.chip[1]) >= 4.5, 'dark theme: boxes, the note and a tapped chip are readable (' + [con(dc.box[0], dc.box[1]), con(dc.pre[0], dc.pre[1]), con(dc.chip[0], dc.chip[1])].map(x => x.toFixed(1)).join(', ') + ')');
    const ed = await open(1280, 900, { query: '?edition=shared' });
    ok(!(await ed.$('[data-home-note]')) && await ed.$eval('#note', e => e.hidden), 'the shared edition has no note writer row and no icon');
    await ed.evaluate(() => window.__pft.setMode('note')); await ed.waitForTimeout(120); ok(!(await ed.$('.note')), 'and asking for the page there shows the edition’s front page');
    ok(errs.length === 0, 'no console errors: ' + errs.slice(0, 3).join(' | '));
  } catch (e) { fails++; console.error(e); }
  await b.close(); console.log('e2e40: ' + passes + ' passed, ' + fails + ' failed'); process.exit(fails ? 1 : 0);
})();
