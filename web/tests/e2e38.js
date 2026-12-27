// v8.39 in the browser: an MRN for a saved PFT read, typed or scanned, kept encrypted under a passcode. The numbers, the
// name and the passcode in this test are made up. It checks that no MRN and no passcode is ever in the browser's storage in
// the clear, that the bank's own records never hold one, that a locked vault shows nothing, and that a scan offers only numbers.
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const path = require('path'), fs = require('fs'), http = require('http');
const DIST = path.resolve(__dirname, '..', 'dist'), OCR = path.resolve(__dirname, '..', '..', 'app', 'ocr');
let fails = 0, passes = 0; const ok = (c, m) => { if (c) passes++; else { fails++; console.log('FAIL:', m); } };
const full = fs.readFileSync(path.join(DIST, 'PulmCritDaddy_standalone.html'), 'utf8');
const site = http.createServer((q, r) => { const p = q.url.split('?')[0];
  if (p === '/') { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end(full); }
  else if (/^\/ocr\/[\w.-]+$/.test(p) && fs.existsSync(path.join(OCR, p.slice(5)))) { r.writeHead(200, { 'content-type': p.endsWith('.wasm') ? 'application/wasm' : 'text/javascript' }); fs.createReadStream(path.join(OCR, p.slice(5))).pipe(r); }
  else { r.writeHead(404); r.end('no'); } });
const BAND = () => { const c = document.createElement('canvas'); c.width = 900; c.height = 330; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 900, 330); g.fillStyle = '#111'; g.font = '34px Arial'; g.textBaseline = 'middle';
  ['SAMPLE, PERSON', 'DOB 03/14/1961', 'MRN: 24681357', 'Acct 9988776655'].forEach((t, i) => g.fillText(t, 40, 55 + i * 72)); return c.toDataURL('image/png').split(',')[1]; };
(async () => {
  await new Promise(res => site.listen(0, res)); const base = 'http://127.0.0.1:' + site.address().port + '/';
  const b = await chromium.launch(); const errs = [];
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } }), pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(e.message.slice(0, 160)));
  const store = (k) => pg.evaluate((k) => window.localStorage.getItem(k) || '', k), all = () => pg.evaluate(() => { let s = ''; for (let i = 0; i < localStorage.length; i++) s += localStorage.key(i) + '=' + localStorage.getItem(localStorage.key(i)) + '\n'; return s; });
  const count = (s) => pg.$$eval(s, a => a.length), text = (s) => pg.$eval(s, e => e.innerText.replace(/\s+/g, ' ').trim()).catch(() => '');
  const form = async () => { await pg.evaluate(() => { const s = window.__pft.state; s.tests.spiro = true; window.__pft.setMode('case'); }); await pg.waitForSelector('#sec-spiro'); await pg.waitForTimeout(150); };
  const panel = async () => { if (await pg.$eval('#bank-save', e => e.hidden)) await pg.click('#save-bank'); await pg.waitForTimeout(100); };
  const bank = async () => { await pg.evaluate(() => window.__pft.setMode('bank')); await pg.waitForSelector('#bank-list'); await pg.waitForTimeout(150); };
  try {
    await pg.goto(base); await pg.waitForSelector('[data-home]'); await form();
    await pg.click('[data-field="spiro.ratio"] .sg[data-v="low"]'); await pg.click('[data-field="spiro.fev1"] .sg[data-v="mod"]'); await pg.waitForTimeout(200); await panel();
    ok(await count('[data-mrn-save] #bank-mrn') === 1 && await pg.$eval('#bank-mrn', e => e.getAttribute('autocomplete')) === 'off' && await count('[data-mrn-scan]') === 1 && /encrypted in this browser under your passcode; never in the bank’s exports, never sent/.test(await text('[data-mrn-save]')), 'saving a case offers an MRN box, typed or scanned, and says how it is kept');
    await pg.fill('#bank-label', 'ILD follow-up'); await pg.fill('#bank-mrn', '1234-5678'); await pg.click('#bank-save-go'); await pg.waitForSelector('[data-mrn-box="new"]');
    ok(await store('pft.bank.v1') === '' && await count('[data-mrn-pass]') === 1 && await count('[data-mrn-pass2]') === 1 && await pg.$eval('[data-mrn-pass]', e => e.type) === 'password', 'with an MRN and no passcode yet, nothing is saved until a passcode is chosen, twice');
    await pg.fill('[data-mrn-pass]', 'abc'); await pg.fill('[data-mrn-pass2]', 'abc'); await pg.click('[data-mrn-unlock]'); ok(/6 characters or more/.test(await text('[data-mrn-err]')), 'a passcode under six characters is refused');
    await pg.fill('[data-mrn-pass]', 'made-up-1'); await pg.fill('[data-mrn-pass2]', 'made-up-2'); await pg.click('[data-mrn-unlock]'); ok(/do not match/.test(await text('[data-mrn-err]')) && await store('pft.mrn.v1') === '', 'two that differ are refused');
    await pg.fill('[data-mrn-pass]', 'made-up-1'); await pg.fill('[data-mrn-pass2]', 'made-up-1'); await pg.click('[data-mrn-unlock]'); await pg.waitForFunction(() => document.getElementById('bank-save').hidden, null, { timeout: 15000 }); await pg.waitForTimeout(200);
    const v1 = JSON.parse(await store('pft.mrn.v1')), bank1 = JSON.parse(await store('pft.bank.v1'));
    ok(bank1.length === 1 && bank1[0].label === 'ILD follow-up' && v1.v === 1 && v1.iter >= 300000 && Object.keys(v1.items).join() === bank1[0].id && v1.items[bank1[0].id].ct.length > 20, 'the case is saved, and its MRN is in a store of its own as a sealed entry under the case’s id');
    ok(!/12345678|1234-5678|made-up/.test(await all()), 'neither the MRN nor the passcode is anywhere in the browser’s storage in the clear');
    await panel(); await pg.fill('#bank-label', 'Second'); await pg.fill('#bank-mrn', '87654321'); await pg.click('#bank-save-go'); await pg.waitForFunction(() => document.getElementById('bank-save').hidden, null, { timeout: 15000 });
    await panel(); await pg.fill('#bank-label', 'Third, no number'); await pg.click('#bank-save-go'); await pg.waitForFunction(() => document.getElementById('bank-save').hidden, null, { timeout: 15000 }); await pg.waitForTimeout(150);
    ok(Object.keys(JSON.parse(await store('pft.mrn.v1')).items).length === 2 && JSON.parse(await store('pft.bank.v1')).length === 3 && await count('[data-mrn-box]') === 0, 'once unlocked, a second MRN is kept without asking again; a case without one is saved as before');
    /* the bank page */
    await bank();
    ok(await pg.$eval('[data-mrn-bar]', e => e.getAttribute('data-mrn-bar')) === 'open' && (await pg.$$eval('[data-mrn-v]', a => a.map(e => e.textContent).join())) === 'MRN 87654321,MRN 12345678' && await count('[data-mrn-tag="none"]') === 1, 'the bank shows each read’s MRN while unlocked');
    await pg.fill('[data-mrn-find]', '8765'); await pg.waitForTimeout(150);
    ok(await count('#bank-list [data-case]') === 1 && /Second/.test(await text('#bank-list [data-case]')), 'a read is found by typing part of its MRN');
    await pg.fill('[data-mrn-find]', ''); await pg.waitForTimeout(150); ok(await count('#bank-list [data-case]') === 3, 'and the list comes back');
    await pg.click('[data-mrn-tag="none"] [data-mrn-edit]'); await pg.fill('#bank-list input[data-mrn-in]', '555000111'); await pg.click('[data-mrn-set]'); await pg.waitForTimeout(400);
    ok(await count('[data-mrn-v]') === 3 && Object.keys(JSON.parse(await store('pft.mrn.v1')).items).length === 3, 'an MRN can be added to a read saved without one');
    await pg.click('[data-mrn-lock]'); await pg.waitForTimeout(250);
    ok(await pg.$eval('[data-mrn-bar]', e => e.getAttribute('data-mrn-bar')) === 'locked' && await count('[data-mrn-v]') === 0 && await count('[data-mrn-tag="locked"]') === 3 && !/12345678|87654321|555000111/.test(await pg.evaluate(() => document.body.innerText)) && /3 reads have an MRN, locked/.test(await text('[data-mrn-bar]')), 'locked, the page shows that three reads have an MRN and none of the numbers');
    await pg.reload(); await pg.waitForSelector('[data-home]'); await bank();
    ok(await pg.$eval('[data-mrn-bar]', e => e.getAttribute('data-mrn-bar')) === 'locked' && await count('[data-mrn-v]') === 0, 'closing the page locks it: the key is kept nowhere');
    await pg.fill('[data-mrn-pass]', 'not-the-one'); await pg.click('[data-mrn-unlock]'); await pg.waitForSelector('[data-mrn-err]:not([hidden])', { timeout: 15000 });
    ok(/not the passcode/.test(await text('[data-mrn-err]')) && await count('[data-mrn-v]') === 0, 'a wrong passcode opens nothing');
    await pg.fill('[data-mrn-pass]', 'made-up-1'); await pg.click('[data-mrn-unlock]'); await pg.waitForSelector('[data-mrn-v]', { timeout: 15000 });
    ok((await pg.$$eval('[data-mrn-v]', a => a.map(e => e.textContent).sort().join())) === 'MRN 12345678,MRN 555000111,MRN 87654321', 'the right one shows them again');
    const del = '#bank-list [data-case] [data-act="delete"]'; await pg.click(del); await pg.click(del); await pg.waitForTimeout(300);
    ok(JSON.parse(await store('pft.bank.v1')).length === 2 && Object.keys(JSON.parse(await store('pft.mrn.v1')).items).length === 2, 'deleting a read deletes its MRN');
    ok(!/12345678|87654321|555000111/.test(await store('pft.bank.v1')), 'the bank’s own records, which are what an export holds, never contain an MRN');
    /* a scan */
    await form(); await panel(); const b64 = await pg.evaluate(BAND); await pg.setInputFiles('#bank-save [data-mrn-file]', { name: 'band.png', mimeType: 'image/png', buffer: Buffer.from(b64, 'base64') });
    await pg.waitForFunction(() => document.getElementById('bank-mrn').value !== '' || /No record number|could not|needs the website/.test(document.querySelector('#bank-save [data-mrn-found]').textContent), null, { timeout: 150000 });
    ok(await pg.$eval('#bank-mrn', e => e.value) === '24681357' && /Read 24681357\. Check it against the band/.test(await text('#bank-save [data-mrn-found]')), 'a picture of a band is read in the page and the number named MRN goes in the box: ' + await pg.$eval('#bank-mrn', e => e.value) + ' ' + await text('#bank-save [data-mrn-found]'));
    ok(!/SAMPLE|PERSON|1961|9988776655/.test(await pg.evaluate(() => document.body.innerText)) && !/SAMPLE|PERSON|24681357/.test(await all()), 'nothing else from the picture is shown or kept: not the name, the date of birth or the account number');
    await pg.click('#bank-save-go'); await pg.waitForFunction(() => document.getElementById('bank-save').hidden, null, { timeout: 15000 }); await pg.waitForTimeout(150);
    ok(Object.keys(JSON.parse(await store('pft.mrn.v1')).items).length === 3, 'and the scanned number is saved, sealed, with the read');
    /* forgotten passcode */
    await bank(); await pg.click('[data-mrn-lock]'); await pg.waitForTimeout(200); await pg.click('[data-mrn-reset]'); await pg.click('[data-mrn-reset]'); await pg.waitForTimeout(300);
    ok(await store('pft.mrn.v1') === '' && JSON.parse(await store('pft.bank.v1')).length === 3 && await count('[data-mrn-bar]') === 0 && await count('#bank-list [data-case]') === 3, 'Reset erases the MRNs and keeps the reads');
    ok(errs.length === 0, 'no console errors: ' + errs.slice(0, 3).join(' | '));
  } catch (e) { fails++; console.error(e); }
  await b.close(); site.close(); console.log('e2e38: ' + passes + ' passed, ' + fails + ' failed'); process.exit(fails ? 1 : 0);
})();
