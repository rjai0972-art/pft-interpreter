/* v8.35: fill the PFT form from a report. Two ways in: paste the report's text, or give a picture of it, which is read into text
   in this page by the Tesseract engine in ocr/ (website and Claude pages; the desktop app's policy allows no worker). Nothing is
   sent anywhere by either. What was found is laid out for checking first: each number can be corrected or left out before the
   form is filled, and one that neither the column headings nor the arithmetic confirms is marked. The picture and the text are
   dropped as soon as the form is filled or the reader is closed. */
const RD = { open: '', text: '', busy: false, prog: 0, state: '', res: null, from: '', err: '', img: '', worker: null, edits: {}, off: {} };
const readPicAvail = () => /^https?:$/.test(window.location.protocol) && typeof Worker !== 'undefined' && typeof WebAssembly === 'object';
/* is the engine beside this page? Asked once, when the picture reader is first opened, so that nobody picks a picture for nothing */
let RD_ENGINE = null;
async function rdProbe() { if (RD_ENGINE !== null) return RD_ENGINE; try { const r = await fetch('ocr/worker.js', { method: 'HEAD', cache: 'no-store' }); RD_ENGINE = !!r.ok; } catch (e) { RD_ENGINE = false; } return RD_ENGINE; }
function rdPaint() { const el = document.querySelector('[data-read]'); if (el) el.replaceWith(readStrip()); }
function rdReset(keep) { if (RD.img) { try { URL.revokeObjectURL(RD.img); } catch (e) { /* already gone */ } } RD.text = ''; RD.res = null; RD.err = ''; RD.img = ''; RD.busy = false; RD.prog = 0; RD.state = ''; RD.edits = {}; RD.off = {}; if (!keep) RD.open = ''; }
function rdParse(text, from) {
  const r = PFT_READ.parse(text); RD.res = r.fields.length ? r : null; RD.from = from; RD.edits = {}; RD.off = {};
  RD.err = r.fields.length ? '' : (from === 'pic' ? 'No results table was found in the picture. Try a sharper, straighter picture of the table alone, or paste the report’s text.' : 'No results were found in that text. Paste the lines of the results table, with their row names (FEV1, FVC, TLC, DLCO).');
  rdPaint();
}
const RD_WHY = { start: 'Reading a picture needs the website copy of this guide, where the reader’s engine is kept. Here, paste the report’s text instead.', 'old-browser': 'This browser is too old for the picture reader. Paste the report’s text instead.', image: 'That file could not be opened as a picture. Use a photo or a screenshot (JPEG or PNG).', slow: 'Reading took too long and was stopped. Try a picture of the results table alone.' };
const rdWhy = (e) => { const k = String((e && e.message) || e); return RD_WHY[k] || (/^missing/.test(k) || k === 'init' ? RD_WHY.start : RD_WHY.image); };
/* the picture as the reader wants it: upright, gray, dark letters on a light ground, the lighting evened out (each point is
   set against the brightest paper near it, so a shadow or a dim corner does not swallow the print), and scaled so letters are a readable size */
async function rdBitmap(file) { try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (e) { try { return await createImageBitmap(file); } catch (e2) { throw new Error('image'); } } }
const rdScale = (bmp) => { const long = Math.max(bmp.width, bmp.height); return long > 2600 ? 2600 / long : (long < 1500 ? Math.min(2.5, 1800 / long) : 1); };
async function rdRender(bmp, sc) {
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(bmp.width * sc)); c.height = Math.max(1, Math.round(bmp.height * sc));
  const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
  const d = g.getImageData(0, 0, c.width, c.height), a = d.data, n = a.length / 4; let sum = 0;
  for (let i = 0; i < a.length; i += 4) { const y = (a[i] * 77 + a[i + 1] * 151 + a[i + 2] * 28) >> 8; a[i] = y; sum += y; }
  const dark = sum / n < 105;
  for (let i = 0; i < a.length; i += 4) { const y = dark ? 255 - a[i] : a[i]; a[i] = a[i + 1] = a[i + 2] = y; a[i + 3] = 255; }
  g.putImageData(d, 0, 0);
  /* the paper: the picture at a twelfth of its size, each cell given the brightest value within two cells of it, drawn back up smoothly */
  const sw = Math.max(4, Math.round(c.width / 12)), sh = Math.max(4, Math.round(c.height / 12)), sc2 = document.createElement('canvas'); sc2.width = sw; sc2.height = sh;
  const sg = sc2.getContext('2d', { willReadFrequently: true }); sg.imageSmoothingQuality = 'high'; sg.drawImage(c, 0, 0, sw, sh);
  const sd = sg.getImageData(0, 0, sw, sh), sa = sd.data, src = new Uint8Array(sw * sh); for (let i = 0; i < sw * sh; i++) src[i] = sa[i * 4];
  for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) { let m = 0; for (let v = Math.max(0, y - 2); v <= Math.min(sh - 1, y + 2); v++) for (let u = Math.max(0, x - 2); u <= Math.min(sw - 1, x + 2); u++) { const k = src[v * sw + u]; if (k > m) m = k; } const o = (y * sw + x) * 4; sa[o] = sa[o + 1] = sa[o + 2] = m; sa[o + 3] = 255; }
  sg.putImageData(sd, 0, 0);
  const bc = document.createElement('canvas'); bc.width = c.width; bc.height = c.height; const bg = bc.getContext('2d', { willReadFrequently: true }); bg.imageSmoothingQuality = 'high'; bg.drawImage(sc2, 0, 0, c.width, c.height);
  const b = bg.getImageData(0, 0, c.width, c.height).data;
  for (let i = 0; i < a.length; i += 4) { const r = a[i] / Math.max(24, b[i]), y = Math.max(0, Math.min(255, Math.round((r - 0.15) / 0.8 * 255))); a[i] = a[i + 1] = a[i + 2] = y; }
  g.putImageData(d, 0, 0);
  const blob = await new Promise(r => c.toBlob(r, 'image/png')); if (!blob) throw new Error('image');
  return new Uint8Array(await blob.arrayBuffer());
}
function rdOcr(bytes) {
  return new Promise((res, rej) => {
    let w = RD.worker; if (!w) { try { w = RD.worker = new Worker('ocr/worker.js'); } catch (e) { rej(new Error('start')); return; } }
    const end = (f, v, kill) => { clearTimeout(t); w.onmessage = w.onerror = null; if (kill) { try { w.terminate(); } catch (e) { /* gone */ } RD.worker = null; } f(v); };
    const t = setTimeout(() => end(rej, new Error('slow'), true), 180000);
    w.onerror = () => end(rej, new Error('start'), true);
    w.onmessage = (e) => { const m = e.data || {};
      if (m.type === 'progress') { RD.prog = m.p; const b = document.querySelector('[data-read-prog]'); if (b) b.value = Math.max(0, Math.min(100, m.p)); }
      else if (m.type === 'state') { RD.state = 'Reading the picture'; const s = document.querySelector('[data-read-state]'); if (s) s.textContent = RD.state; }
      else if (m.type === 'done') end(res, m.tsv); else if (m.type === 'error') end(rej, new Error(m.why), /^missing|init|old-browser/.test(m.why)); };
    w.postMessage({ type: 'read', image: bytes }, [bytes.buffer]);
  });
}
async function rdPicture(file) {
  if (!file || RD.busy) return; rdReset(true); RD.open = 'pic'; RD.busy = true; RD.state = 'Opening the picture'; rdPaint();
  try { const bmp = await rdBitmap(file), sc = rdScale(bmp), long = Math.max(bmp.width, bmp.height); RD.img = URL.createObjectURL(file); RD.state = 'Starting the reader (a few seconds the first time)'; rdPaint();
    let tsv = await rdOcr(await rdRender(bmp, sc));
    /* small print: letters under about 22 dots high read poorly, so the picture is enlarged and read once more */
    const mh = PFT_READ.wordHeight(tsv), up = mh > 0 && mh < 22 ? Math.min(sc * 32 / mh, Math.max(sc, Math.min(3, 3600 / long))) : sc;
    if (up > sc * 1.25) { RD.state = 'Small print: reading again, enlarged'; RD.prog = 0; rdPaint(); const again = await rdOcr(await rdRender(bmp, up)); if (PFT_READ.parse(PFT_READ.linesFromTsv(again)).fields.length >= PFT_READ.parse(PFT_READ.linesFromTsv(tsv)).fields.length) tsv = again; }
    if (bmp.close) bmp.close();
    RD.busy = false; rdParse(PFT_READ.linesFromTsv(tsv), 'pic'); }
  catch (e) { RD.busy = false; RD.err = rdWhy(e); rdPaint(); }
}
function rdApply() {
  const r = RD.res; if (!r) return; let n = 0;
  r.fields.forEach(f => { if (RD.off[f.key]) return; const v = (RD.edits[f.key] !== undefined ? RD.edits[f.key] : f.value).trim(); if (v === '' || !S[f.mod]) return;
    if (f.kind === 'z') { const def = fieldDef(f.mod, f.id), p = S[f.mod][f.id]; if (!def || !p || !hasNum(v)) return; p.z = v; p.c = P.res({ c: p.c, z: v }, def.kind).cat; }
    else { if (f.kind === 'num' && !hasNum(v)) return; S[f.mod][f.id] = v; }
    if (f.key === 'ctx.ht' && r.units.len) S.units.len = r.units.len; if (f.key === 'ctx.wt' && r.units.wt) S.units.wt = r.units.wt; if (f.key === 'dlco.dlco_abs' && r.units.dlco) S.units.dlco = r.units.dlco;
    if (f.mod !== 'ctx' && S.tests[f.mod] !== undefined) S.tests[f.mod] = true; n++; });
  rdReset(); render(); toast(n + (n === 1 ? ' number' : ' numbers') + ' filled in. Check them against the report.');
}
const RD_MOD = { ctx: 'Details', spiro: 'Spirometry', bd: 'After bronchodilator', vol: 'Lung volumes', dlco: 'Diffusing capacity' };
function rdReview() {
  const r = RD.res, groups = []; r.fields.forEach(f => { let g = groups.filter(x => x.mod === f.mod)[0]; if (!g) groups.push(g = { mod: f.mod, fs: [] }); g.fs.push(f); });
  const sure = r.fields.filter(f => f.ok).length, doubt = r.fields.length - sure;
  const rows = []; groups.forEach(g => { rows.push(h('div', { class: 'rd-g', text: RD_MOD[g.mod] || g.mod }));
    g.fs.forEach(f => { const id = uid('rd');
      rows.push(h('div', { class: 'rd-row', 'data-read-row': f.key, 'data-read-ok': String(f.ok), title: f.src ? 'Read from: ' + f.src : null }, [
        h('input', { type: 'checkbox', checked: !RD.off[f.key], 'data-read-on': f.key, 'aria-label': 'Use ' + f.label, onchange: (e) => { RD.off[f.key] = !e.target.checked; } }),
        h('label', { for: id, text: f.label }),
        f.kind === 'sel' ? h('span', { class: 'rd-v', id: id, 'data-read-val': f.key, text: f.id === 'sex' ? (f.value === 'M' ? 'Male' : 'Female') : 'Yes' }) : h('input', { type: 'text', class: 'num rd-in', id: id, inputmode: 'decimal', autocomplete: 'off', 'data-read-val': f.key, value: RD.edits[f.key] !== undefined ? RD.edits[f.key] : f.value, oninput: (e) => { RD.edits[f.key] = e.target.value; } }),
        h('span', { class: 'rd-ok ' + (f.ok ? 'y' : 'n'), text: f.ok ? 'agrees' : 'check' })])); }); });
  return h('div', { class: 'rd-review', 'data-read-review': String(r.fields.length) }, [
    h('p', { class: 'rd-sum', 'data-read-sum': '1', text: r.fields.length + (r.fields.length === 1 ? ' number' : ' numbers') + ' found. ' + (doubt ? sure + ' agree with the column headings or the arithmetic (value ÷ predicted = % predicted); ' + doubt + ' could not be confirmed and ' + (doubt === 1 ? 'is' : 'are') + ' marked “check”.' : 'All agree with the column headings or the arithmetic (value ÷ predicted = % predicted).') + ' Read by machine: compare each with the report, correct or untick as needed, then fill the form.' }),
    h('div', { class: 'rd-cols' }, [h('div', { class: 'rd-list' }, rows), RD.img ? h('img', { class: 'rd-img', 'data-read-img': '1', src: RD.img, alt: 'The picture that was read' }) : null]),
    h('div', { class: 'rd-acts' }, [h('button', { type: 'button', class: 'btn primary', 'data-read-apply': '1', text: 'Fill the form', onclick: rdApply }), h('button', { type: 'button', class: 'btn quiet', 'data-read-cancel': '1', text: 'Discard', onclick: () => { rdReset(); rdPaint(); } })])
  ]);
}
function readStrip() {
  const pic = readPicAvail(), open = (k) => () => { if (RD.busy) return; const was = RD.open; rdReset(); RD.open = was === k ? '' : k; rdPaint(); if (RD.open === 'pic') rdProbe().then(there => { if (!there && RD.open === 'pic') { RD.err = RD_WHY.start; rdPaint(); } }); const f = document.querySelector(k === 'text' ? '#rd-text' : '[data-read-drop]'); if (f && RD.open) f.focus(); };
  const head = h('div', { class: 'rd-head' }, [h('span', { class: 'rd-t', text: 'Fill from a report' }),
    h('button', { type: 'button', class: 'btn sm' + (RD.open === 'text' ? ' on' : ''), 'data-read-open': 'text', 'aria-expanded': String(RD.open === 'text'), text: 'Paste its text', onclick: open('text') }),
    pic ? h('button', { type: 'button', class: 'btn sm' + (RD.open === 'pic' ? ' on' : ''), 'data-read-open': 'pic', 'aria-expanded': String(RD.open === 'pic'), text: 'Read a picture', onclick: open('pic') }) : null,
    h('span', { class: 'fine', text: 'Read on this device. Nothing is sent.' })]);
  let body = null;
  if (RD.open === 'text' && !RD.res) {
    const ta = h('textarea', { id: 'rd-text', class: 'rd-text', rows: '6', spellcheck: 'false', autocomplete: 'off', 'aria-label': 'The text of the report', placeholder: 'Paste the results table here, as copied from the report or the chart. Only the numbers the form has a place for are kept.' }); ta.value = RD.text; ta.addEventListener('input', () => { RD.text = ta.value; });
    body = h('div', { class: 'rd-body', 'data-read-body': 'text' }, [ta, h('div', { class: 'rd-acts' }, [h('button', { type: 'button', class: 'btn primary', 'data-read-parse': '1', text: 'Find the numbers', onclick: () => { if (RD.text.trim()) rdParse(RD.text, 'text'); } })])]);
  } else if (RD.open === 'pic' && !RD.res && RD_ENGINE === false) { body = null;
  } else if (RD.open === 'pic' && !RD.res) {
    const file = h('input', { type: 'file', id: 'rd-file', accept: 'image/*', class: 'rd-file', 'data-read-file': '1', onchange: (e) => { const f = e.target.files && e.target.files[0]; e.target.value = ''; rdPicture(f); } });
    const drop = h('div', { class: 'rd-drop', tabindex: '0', 'data-read-drop': '1', role: 'group', 'aria-label': 'Choose, drop or paste a picture of the report',
      onpaste: (e) => { const it = Array.prototype.slice.call((e.clipboardData && e.clipboardData.items) || []).filter(x => x.kind === 'file' && /^image\//.test(x.type))[0]; if (it) { e.preventDefault(); rdPicture(it.getAsFile()); } },
      ondragover: (e) => { e.preventDefault(); }, ondrop: (e) => { e.preventDefault(); const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]; if (f) rdPicture(f); } },
      RD.busy ? [h('p', { class: 'rd-state', 'data-read-state': '1', 'aria-live': 'polite', text: RD.state }), h('progress', { class: 'rd-prog', 'data-read-prog': '1', max: '100', value: RD.prog })]
        : [h('label', { class: 'btn primary', for: 'rd-file', text: 'Take or choose a picture' }), file, h('p', { class: 'fine', text: 'A photo or a screenshot of the results table. On a computer you can also drop it here, or click here and paste. Straight, sharp and filling the frame reads best. The picture stays in this page.' })]);
    body = h('div', { class: 'rd-body', 'data-read-body': 'pic' }, [drop]);
  } else if (RD.res) body = h('div', { class: 'rd-body', 'data-read-body': 'review' }, [rdReview()]);
  return h('div', { class: 'rd' + (RD.open ? ' open' : ''), 'data-read': RD.open || 'closed', 'data-read-pic': String(pic) }, [head, body, RD.err ? h('p', { class: 'rd-err', role: 'alert', 'data-read-err': '1', text: RD.err }) : null]);
}
