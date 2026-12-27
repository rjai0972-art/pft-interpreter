// v8.35 in the browser: filling the PFT form from a report. Pasted text, and a picture read in the page by the real engine in
// app/ocr (the test draws its own made-up report as a picture, so nothing here is anybody's data). It also checks that the
// reader asks the network for nothing but the engine's own files, and that it says so plainly when the engine is not there.
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const path = require('path'), fs = require('fs'), http = require('http');
const DIST = path.resolve(__dirname, '..', 'dist'), OCR = path.resolve(__dirname, '..', '..', 'app', 'ocr');
let fails = 0, passes = 0; const ok = (c, m) => { if (c) passes++; else { fails++; console.log('FAIL:', m); } };
const full = fs.readFileSync(path.join(DIST, 'PulmCritDaddy_standalone.html'), 'utf8'), shared = fs.readFileSync(path.join(DIST, 'PulmCritDaddy_shared.html'), 'utf8');
const MIME = { '.js': 'text/javascript', '.wasm': 'application/wasm', '.gz': 'application/gzip' }, asked = [];
const site = http.createServer((q, r) => { const p = q.url.split('?')[0]; asked.push(p);
  if (p === '/' || p === '/noocr/') { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end(full); }
  else if (p === '/shared.html') { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end(shared); }
  else if (/^\/ocr\/[\w.-]+$/.test(p) && fs.existsSync(path.join(OCR, p.slice(5)))) { r.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(path.join(OCR, p.slice(5))).pipe(r); }
  else { r.writeHead(404); r.end('no'); } });
const TEXT = ['Patient: SAMPLE, PERSON    MRN 00000000', 'Age: 67   Sex: Female   Height: 162 cm   Weight: 71 kg', '                 Pred   LLN   Actual  %Pred  Z-Score', 'FVC (L)          4.20   3.36   3.90    93    -0.60', 'FEV1 (L)         3.10   2.45   2.31    75    -1.90', 'FEV1/FVC (%)     78     68     59      76    -2.80', 'TLC (L)          6.50   5.20   7.10   109     0.80', 'RV 3.20 L', 'DLCO (mL/min/mmHg) 24.1 18.0 15.2 63 -2.60'].join('\n');
/* a made-up report, drawn in the page as a picture: dark on light, or light on dark like a screen at night */
const DRAW = (dark) => { const c = document.createElement('canvas'); c.width = 1200; c.height = 560; const g = c.getContext('2d'); g.fillStyle = dark ? '#101418' : '#ffffff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = dark ? '#f2f2f2' : '#111111'; g.font = '30px Arial, Helvetica, sans-serif'; g.textBaseline = 'middle';
  const X = [40, 420, 580, 740, 900, 1040], rows = [['', 'Pred', 'LLN', 'Actual', '%Pred', 'Z-Score'], ['FVC (L)', '4.20', '3.36', '3.90', '93', '-0.60'], ['FEV1 (L)', '3.10', '2.45', '2.31', '75', '-1.90'], ['FEV1/FVC (%)', '78', '68', '59', '76', '-2.80'], ['TLC (L)', '6.50', '5.20', '7.10', '109', '0.80'], ['RV (L)', '2.20', '1.50', '3.20', '145', '2.10'], ['DLCO (mL/min/mmHg)', '24.1', '18.0', '15.2', '63', '-2.60'], ['VA (L)', '6.10', '4.90', '5.80', '95', '-0.40']];
  rows.forEach((r, i) => r.forEach((t, j) => g.fillText(t, X[j], 50 + i * 64))); return c.toDataURL('image/png').split(',')[1]; };

(async () => {
  await new Promise(res => site.listen(0, res)); const base = 'http://127.0.0.1:' + site.address().port;
  const b = await chromium.launch(); const errs = [];
  const open = async (url, w, h) => { const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: w < 500 }), pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(e.message.slice(0, 160)));
    await pg.goto(base + url); await pg.waitForSelector('[data-home]'); await pg.waitForTimeout(200);
    return { pg, ctx, count: (s) => pg.$$eval(s, a => a.length), attr: (s, a) => pg.$eval(s, (e, a) => e.getAttribute(a), a).catch(() => null), text: (s) => pg.$eval(s, e => e.innerText.replace(/\s+/g, ' ').trim()).catch(() => ''), val: (k) => pg.$eval('[data-read-val="' + k + '"]', e => e.value !== undefined ? e.value : e.textContent).catch(() => null),
      st: (f) => pg.evaluate(new Function('return (' + f + ')(window.__pft.state)')), over: () => pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), click: (s) => pg.click(s).then(() => pg.waitForTimeout(200)),
      form: async () => { await pg.evaluate(() => window.__pft.setMode('case')); await pg.waitForSelector('[data-read]'); } }; };
  const picture = async (A, dark) => { const b64 = await A.pg.evaluate(DRAW, dark); await A.pg.setInputFiles('#rd-file', { name: 'report.png', mimeType: 'image/png', buffer: Buffer.from(b64, 'base64') }); };
  try {
    /* ---------------------------------------------------------------- pasted text */
    const A = await open('/', 1280, 900); await A.form();
    ok(await A.attr('[data-read]', 'data-read') === 'closed' && await A.count('[data-read-open]') === 2 && await A.attr('[data-read]', 'data-read-pic') === 'true' && /Nothing is sent/.test(await A.text('[data-read]')), 'the form opens with a row: fill from a report, by its text or a picture, and nothing is sent');
    await A.click('[data-read-open="text"]');
    ok(await A.attr('[data-read]', 'data-read') === 'text' && await A.count('#rd-text') === 1 && await A.pg.evaluate(() => document.activeElement && document.activeElement.id) === 'rd-text', 'Paste its text opens a box and puts the cursor in it');
    await A.pg.fill('#rd-text', 'Seen in clinic today. No results attached.'); await A.click('[data-read-parse]');
    ok(/No results were found/.test(await A.text('[data-read-err]')) && await A.count('[data-read-review]') === 0, 'text with no results says so');
    await A.pg.fill('#rd-text', TEXT); await A.click('[data-read-parse]');
    ok(await A.attr('[data-read-review]', 'data-read-review') === '19' && await A.val('spiro.fev1_abs') === '2.31' && await A.val('spiro.fev1_pct') === '75' && await A.val('spiro.fev1') === '-1.9' && await A.val('spiro.ratio_abs') === '59' && await A.val('vol.tlc_abs') === '7.1' && await A.val('dlco.dlco_abs') === '15.2' && await A.val('ctx.age') === '67' && await A.val('ctx.sex') === 'Female', 'the numbers are laid out for checking: value, percent and z for each row, and age, sex, height and weight');
    ok(await A.attr('[data-read-row="spiro.fev1_abs"]', 'data-read-ok') === 'true' && await A.attr('[data-read-row="vol.rv_abs"]', 'data-read-ok') === 'false' && /1 could not be confirmed/.test(await A.text('[data-read-sum]')) && /Read from: FEV1 \(L\)/.test(await A.attr('[data-read-row="spiro.fev1_abs"]', 'title')), 'each says whether its heading or arithmetic confirms it; the one that nothing confirms is marked "check"');
    ok(!/SAMPLE|PERSON|00000000/.test(await A.text('[data-read]')) && await A.st('s => s.spiro.fev1_abs') === '', 'the name and record number are not shown, and nothing is in the form yet');
    await A.pg.fill('[data-read-val="vol.tlc_abs"]', '7.15'); await A.pg.uncheck('[data-read-on="vol.rv_abs"]'); await A.click('[data-read-apply]');
    const s1 = await A.st('s => ({ f: s.spiro.fev1_abs, fp: s.spiro.fev1_pct, fz: s.spiro.fev1.z, fc: s.spiro.fev1.c, r: s.spiro.ratio_abs, rz: s.spiro.ratio.z, tlc: s.vol.tlc_abs, rv: s.vol.rv_abs, d: s.dlco.dlco_abs, dz: s.dlco.dlco.z, age: s.ctx.age, sex: s.ctx.sex, ht: s.ctx.ht, len: s.units.len, wt: s.ctx.wt, t: [s.tests.spiro, s.tests.vol, s.tests.dlco].join() })');
    ok(s1.f === '2.31' && s1.fp === '75' && s1.fz === '-1.9' && s1.fc !== 'nm' && s1.r === '59' && s1.rz === '-2.8' && s1.d === '15.2' && s1.dz === '-2.6' && s1.age === '67' && s1.sex === 'F' && s1.ht === '162' && s1.len === 'cm' && s1.wt === '71' && s1.t === 'true,true,true', 'Fill the form puts each number in its field, grades each z-score, and turns on the three tests');
    ok(s1.tlc === '7.15' && s1.rv === '', 'a corrected number goes in as corrected, and an unticked one is left out');
    ok(await A.attr('[data-read]', 'data-read') === 'closed' && await A.count('[data-read-review]') === 0 && await A.pg.$eval('[data-field="spiro.fev1_abs"] input, [data-cell="spiro.fev1_abs"] input', e => e.value).catch(() => '') === '2.31' && /obstruct/i.test(await A.text('#pv')), 'the reader closes, the form shows the numbers, and the report reads them');
    await A.click('[data-read-open="text"]'); ok(await A.pg.$eval('#rd-text', e => e.value) === '', 'the pasted text was dropped');
    await A.pg.fill('#rd-text', TEXT); await A.click('[data-read-parse]'); await A.click('[data-read-cancel]');
    ok(await A.attr('[data-read]', 'data-read') === 'closed' && await A.count('#rd-text') === 0, 'Discard closes the reader and keeps nothing');

    /* ---------------------------------------------------------------- a picture, read in the page */
    const B = await open('/', 1280, 900); await B.form(); asked.length = 0;
    await B.click('[data-read-open="pic"]');
    ok(await B.count('#rd-file') === 1 && await B.attr('#rd-file', 'accept') === 'image/*' && /stays in this page/.test(await B.text('[data-read-body="pic"]')) && asked.join() === '/ocr/worker.js', 'Read a picture offers a camera or a file; so far the page has only asked whether the engine is there');
    await picture(B, false); await B.pg.waitForSelector('[data-read-prog], [data-read-review]', { timeout: 20000 });
    await B.pg.waitForSelector('[data-read-review], [data-read-err]', { timeout: 150000 });
    const got = {}; for (const k of ['spiro.fvc_abs', 'spiro.fvc_pct', 'spiro.fvc', 'spiro.fev1_abs', 'spiro.fev1_pct', 'spiro.fev1', 'spiro.ratio_abs', 'vol.tlc_abs', 'vol.rv_abs', 'vol.rv_pct', 'dlco.dlco_abs', 'dlco.dlco_pct', 'dlco.va_abs']) got[k] = await B.val(k);
    ok(got['spiro.fev1_abs'] === '2.31' && got['spiro.fev1_pct'] === '75' && got['spiro.fvc_abs'] === '3.9' && got['spiro.fvc_pct'] === '93' && got['spiro.ratio_abs'] === '59' && got['vol.tlc_abs'] === '7.1' && got['vol.rv_abs'] === '3.2' && got['vol.rv_pct'] === '145' && got['dlco.dlco_abs'] === '15.2' && got['dlco.dlco_pct'] === '63' && got['dlco.va_abs'] === '5.8', 'the engine reads the picture and the table comes out right: ' + JSON.stringify(got) + ' ' + await B.text('[data-read-err]'));
    ok(got['spiro.fev1'] === '-1.9' && got['spiro.fvc'] === '-0.6', 'z-scores with their minus signs: ' + got['spiro.fev1'] + ' ' + got['spiro.fvc']);
    ok(await B.count('[data-read-img]') === 1 && /^blob:/.test(await B.attr('[data-read-img]', 'src')), 'the picture is shown beside the numbers for comparing');
    const files = Array.from(new Set(asked.filter(p => p !== '/'))).sort().join();
    ok(/^\/ocr\/eng\.traineddata\.gz,\/ocr\/tesseract-core(-simd)?-lstm\.js,\/ocr\/tesseract-core(-simd)?-lstm\.wasm,\/ocr\/worker\.js$/.test(files), 'the reader fetched its own four files and nothing else: ' + files);
    await B.click('[data-read-apply]');
    ok(await B.st('s => s.spiro.fev1_abs + "|" + s.dlco.dlco_abs + "|" + s.tests.vol') === '2.31|15.2|true' && await B.count('[data-read-img]') === 0, 'Fill the form fills it, and the picture is dropped');
    asked.length = 0; await B.click('[data-read-open="pic"]'); await picture(B, true); await B.pg.waitForSelector('[data-read-review], [data-read-err]', { timeout: 150000 });
    ok(await B.val('spiro.fev1_abs') === '2.31' && await B.val('vol.tlc_abs') === '7.1' && asked.length === 0, 'a light-on-dark picture (a screen at night) reads too, and the engine is not fetched twice: ' + await B.val('spiro.fev1_abs') + ' ' + await B.text('[data-read-err]'));
    await B.click('[data-read-cancel]');
    await B.click('[data-read-open="pic"]'); await B.pg.setInputFiles('#rd-file', { name: 'notes.png', mimeType: 'image/png', buffer: Buffer.from('this is not a picture') }); await B.pg.waitForSelector('[data-read-err]', { timeout: 20000 });
    ok(/could not be opened as a picture/.test(await B.text('[data-read-err]')), 'a file that is not a picture says so');
    await B.ctx.close();

    /* ---------------------------------------------------------------- where the engine is not there; a phone; the shared edition */
    const C = await open('/noocr/', 390, 844); await C.form(); const o0 = await C.over();
    await C.click('[data-read-open="pic"]'); await C.pg.waitForSelector('[data-read-err]', { timeout: 30000 });
    ok(/needs the website copy of this guide.* paste the report’s text instead/.test(await C.text('[data-read-err]')) && await C.count('#rd-file') === 0, 'without the engine beside the page, the reader says so before any picture is chosen, and points to pasting');
    await C.click('[data-read-open="text"]'); await C.pg.fill('#rd-text', TEXT); await C.click('[data-read-parse]');
    ok(o0 <= 0 && await C.over() <= 0 && await C.count('[data-read-row]') === 19, 'on a phone the reader and its checking table fit the screen');
    await C.ctx.close();
    const S = await open('/shared.html', 1280, 900);
    ok(await S.count('[data-read]') === 0, 'the shared edition, which has no PFT form, has no reader');
    await S.ctx.close(); await A.ctx.close();
    ok(errs.length === 0, 'no console errors: ' + errs.slice(0, 3).join(' | '));
  } catch (e) { fails++; console.error(e); }
  await b.close(); site.close();
  console.log('e2e35: ' + passes + ' passed, ' + fails + ' failed'); process.exit(fails ? 1 : 0);
})();
