/* v8.35: reading a lung function report. Text in (pasted, or the words a picture was read into), numbers out, ready for the form.
   Nothing here touches the network or the page. It keeps only what the form has a field for: the rows of the results table, and
   age, sex, height, weight and haemoglobin. Names and dates of birth are never looked for; a record number only by findMrn, which
   runs when the reader scans one on purpose.
   Two checks decide which number in a row is which: the column headings where there are any, and arithmetic (a row's
   percent of predicted must equal its value over its predicted). A number that passes neither is marked for checking. */
(function (root) {
  'use strict';
  const clean = (s) => String(s || '').replace(/[\u2212\u2013\u2014\u2012]/g, '-').replace(/[\u00a0\t]/g, ' ').replace(/(\d),(\d)/g, '$1.$2').replace(/\b[Oo]\.(\d)/g, '0.$1').replace(/(^|[\s(])[lI|]\.(\d)/g, '$11.$2').replace(/(\d)\s*%/g, '$1 %');
  const nums = (s) => { const out = []; const re = /(^|[^A-Za-z0-9.])([-+]?\d+(?:\.\d+)?)(?![0-9]|\.\d)/g; let m; while ((m = re.exec(s))) out.push(parseFloat(m[2])); return out; };

  /* the rows the form has fields for; the first rule that starts earliest in a line names the line */
  const ROWS = [
    { id: 'ratio', label: 'FEV1/FVC', re: /\bFEV\s?[1Il|]\s*(?:\/|%|\s|[Il|])\s*(?:F\s?VC|VC\s?max|S?VC)\b|\bFEV[1Il|]\s*%\s*F?VC|\bFEV[\w\/%|]{1,3}FVC\b/i },
    { id: 'rvtlc', label: 'RV/TLC', re: /\bRV\s*[\/%Il|]\s*TLC\b/i },
    { id: 'frctlc', label: 'FRC/TLC', re: /\bFRC\s*[\/%Il|]\s*TLC\b/i, skip: true },
    { id: 'kco', label: 'DLCO/VA (KCO)', re: /\b(?:DLCO|TLCO|DL)\s*[\/Il|]\s*VA\b|\bKCO\b/i },
    { id: 'dlco_adj', label: 'DLCO adjusted for haemoglobin', re: /\b(?:DLCO|TLCO)\s*[-_ ]?\s*[\[(]?\s*(?:adj|corr?|Hb)|\bDLCO\s?c\b|\bDLadj\b/i },
    { id: 'dlco', label: 'DLCO', re: /\b(?:DLCO|TLCO|DsbHb|DLco)(?:\s*[-_ ]?(?:SB|unc|sb))?\b/i },
    { id: 'va', label: 'VA', re: /\bVA\b|\bAlveolar volume\b/i },
    { id: 'fev1', label: 'FEV1', re: /\bFEV\s?[1Il|](?:\.0)?(?![\w.])(?!\s*[\/%]\s*[FVS])/i },
    { id: 'fef', label: 'FEF25-75%', re: /\bFEF\s?25\s*[-_ ]?\s*75\s*%?|\bMMEF\b|\bMEF\s?25\s*[-_ ]?\s*75/i },
    { id: 'fvc', label: 'FVC', re: /\bFVC\b/i },
    { id: 'tlc', label: 'TLC', re: /\bTLC\b/i },
    { id: 'rv', label: 'RV', re: /\bRV\b/i },
    { id: 'frc', label: 'FRC', re: /\bFRC(?:\s?(?:pleth|N2|He|pl))?\b|\bI?TGV\b|\bVTG\b/i },
    { id: 'erv', label: 'ERV', re: /\bERV\b/i },
    { id: 'ic', label: 'IC', re: /\bIC\b/ },
    { id: 'svc', label: 'Slow VC', re: /\bSVC\b|\bVC\s?max\b|\bVC\s?IN\b|\bVC\b/i }
  ];
  /* where each row's numbers go in the form: [module, field, what] */
  const TO = {
    fev1: { val: ['spiro', 'fev1_abs'], pct: ['spiro', 'fev1_pct'], z: ['spiro', 'fev1'], post: ['bd', 'fev1_post'], pred: ['bd', 'fev1_pred'] },
    fvc: { val: ['spiro', 'fvc_abs'], pct: ['spiro', 'fvc_pct'], z: ['spiro', 'fvc'], post: ['bd', 'fvc_post'], pred: ['bd', 'fvc_pred'] },
    ratio: { val: ['spiro', 'ratio_abs'], z: ['spiro', 'ratio'], post: ['bd', 'post_ratio_abs'] },
    fef: { z: ['spiro', 'fef'] },
    tlc: { val: ['vol', 'tlc_abs'], pct: ['vol', 'tlc_pct'], z: ['vol', 'tlc'] },
    rv: { val: ['vol', 'rv_abs'], pct: ['vol', 'rv_pct'], z: ['vol', 'rv'] },
    rvtlc: { val: ['vol', 'rvtlc_pct'], z: ['vol', 'rvtlc'] },
    frc: { val: ['vol', 'frc_abs'], z: ['vol', 'frc'] },
    svc: { val: ['vol', 'svc_abs'], z: ['vol', 'svc'] },
    erv: { z: ['vol', 'erv'] }, ic: { z: ['vol', 'ic'] },
    dlco: { val: ['dlco', 'dlco_abs'], pct: ['dlco', 'dlco_pct'], z: ['dlco', 'dlco'] },
    dlco_adj: { z: ['dlco', 'dlco_adj'] },
    va: { val: ['dlco', 'va_abs'], z: ['dlco', 'va'] },
    kco: { z: ['dlco', 'kco'] }
  };
  const VOL = { fev1: 1, fvc: 1, tlc: 1, rv: 1, frc: 1, svc: 1, va: 1 };
  const WHAT = { val: 'value', pct: '% predicted', z: 'z-score', post: 'after bronchodilator', pred: 'predicted' };

  /* the column headings, left to right */
  const HEAD = /(post\s*-?\s*%\s*(?:pred|ref|prd))|(pre\s*-?\s*%\s*(?:pred|ref|prd))|(%\s*ch\w*|\bchange\b)|(%\s*(?:of\s*)?(?:pred\w*|ref\w*|prd|norm\w*))|(z\s*-?\s*score|\bSR\b|\bz\b)|(\bLLN\b|lower\s+limit)|(\bULN\b|upper\s+limit)|(\bpred\w*|\bref\b|\breference\b)|(\bpost\b)|(\bpre\b|\bactual\b|\bmeas\w*|\bbest\b|\bresult\b|\bobserved\b)/ig;
  const HROLE = ['postpct', 'pct', 'chg', 'pct', 'z', 'lln', 'uln', 'pred', 'post', 'pre'];
  function headRoles(line) {
    const out = []; let m; HEAD.lastIndex = 0;
    while ((m = HEAD.exec(line))) { for (let i = 1; i <= 10; i++) if (m[i]) { out.push(HROLE[i - 1]); break; } }
    let seenPre = false, post = false;
    return out.map(r => { if (r === 'post') { post = true; return r; } if (r === 'pre') { if (seenPre) { post = true; return 'post'; } seenPre = true; return r; } if (r === 'pct' && post) return 'postpct'; return r; });
  }
  const isHead = (line, roles) => roles.length >= 2 && roles.indexOf('pred') + roles.indexOf('pct') + roles.indexOf('pre') > -3 && nums(line).length <= 1 && !rowOf(line);
  function rowOf(line) { let best = null; ROWS.forEach(r => { const m = r.re.exec(line); if (m && (!best || m.index < best.at)) best = { rule: r, at: m.index, end: m.index + m[0].length }; }); return best && best.at <= 14 ? best : null; }

  /* what follows the row's name, without the unit in brackets (a picture reader can turn "(L)" into "(1)") */
  const rest = (line, r) => line.slice(r.end).replace(/^\s*[\[(][^\])]{0,18}[\])]/, ' ');
  const near = (a, b, tol) => Math.abs(a - b) <= tol;
  /* value, predicted and percent that agree with each other: percent = 100 x value / predicted */
  function triple(n, hint) {
    let best = null;
    for (let i = 0; i < n.length; i++) for (let j = 0; j < n.length; j++) for (let k = 0; k < n.length; k++) {
      if (i === j || j === k || i === k || n[j] <= 0 || n[i] <= 0 || n[k] < 5 || n[k] > 400) continue;
      const want = 100 * n[i] / n[j], tol = Math.max(1.2, want * 0.012 + 60 * 0.006 / n[j]);
      if (!near(want, n[k], tol)) continue;
      let cost = Math.abs(want - n[k]) + (k < i ? 3 : 0) + (k < j ? 1 : 0) + 0.6 * i;   /* the first value that fits is the one before the bronchodilator */
      if (hint && hint.pre === i && hint.pred === j && hint.pct === k) cost -= 10;
      if (!best || cost < best.cost) best = { pre: i, pred: j, pct: k, cost: cost };
    }
    return best;
  }
  function readRow(n, roles) {
    const o = { how: 'guess' }, used = {};
    const byHead = {}; if (roles && roles.length === n.length) roles.forEach((r, i) => { if (byHead[r] === undefined) byHead[r] = i; });
    const t = triple(n, byHead);
    /* fewer numbers than headings (blank cells): the percent, z and change columns are the ones left blank, so try the main ones in order, and say to check */
    if (!t && roles && byHead.pre === undefined) { const core = roles.filter(r => r === 'pred' || r === 'pre' || r === 'post'); if (core.length === n.length) { core.forEach((r, i) => { byHead[r] = i; }); o.loose = true; } }
    if (t) { o.val = n[t.pre]; o.pred = n[t.pred]; o.pct = n[t.pct]; o.how = 'sum'; used[t.pre] = used[t.pred] = used[t.pct] = 1; }
    else if (byHead.pre !== undefined) { o.val = n[byHead.pre]; used[byHead.pre] = 1; o.how = o.loose ? 'guess' : 'cols'; if (byHead.pct !== undefined) { o.pct = n[byHead.pct]; used[byHead.pct] = 1; } if (byHead.pred !== undefined) { o.pred = n[byHead.pred]; used[byHead.pred] = 1; }
      /* the headings say which is which, but value over predicted is not the percent: one of the three was misread */
      if (!o.loose && o.pred > 0 && o.pct !== undefined) o.how = 'bad'; }
    else if (n.length) { o.val = n[0]; used[0] = 1; if (n.length === 2 && n[1] >= 20 && n[1] <= 250 && n[1] === Math.round(n[1])) { o.pct = n[1]; used[1] = 1; } }
    if (byHead.z !== undefined && !used[byHead.z] && Math.abs(n[byHead.z]) <= 10) { o.z = n[byHead.z]; used[byHead.z] = 1; }
    /* a z-score can be checked where the row gives the lower limit: z is about -1.645 x (predicted - value) / (predicted - LLN) */
    if (o.z !== undefined && byHead.lln !== undefined && o.pred !== undefined && o.val !== undefined && o.pred > n[byHead.lln]) { const est = -1.645 * (o.pred - o.val) / (o.pred - n[byHead.lln]); if (Math.abs(est - o.z) > 0.8 + 0.25 * Math.abs(est)) o.zDoubt = true; }
    /* after the bronchodilator: the heading says where, and the arithmetic confirms it against the same predicted */
    if (o.pred) for (let i = 0; i < n.length; i++) for (let k = 0; k < n.length; k++) {
      if (o.post !== undefined || used[i] || used[k] || i === k || n[i] <= 0) continue;
      if (near(100 * n[i] / o.pred, n[k], Math.max(1.2, 60 * 0.006 / o.pred + 1)) && (byHead.post === undefined || byHead.post === i) && (o.val === undefined || Math.abs(n[i] - o.val) / o.val < 0.6)) { o.post = n[i]; o.postpct = n[k]; used[i] = used[k] = 1; }
    }
    if (o.post === undefined && byHead.post !== undefined && !used[byHead.post]) { o.post = n[byHead.post]; o.postHow = 'cols'; }
    if (o.z === undefined && !roles) { const c = n.filter((x, i) => !used[i] && x < 0 && Math.abs(x) <= 8 && x !== Math.round(x)); if (c.length === 1 && o.post === undefined) { o.z = c[0]; o.zGuess = true; } }
    return o;
  }

  function parse(text) {
    const lines = clean(text).split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    const out = { fields: [], rows: [], units: {}, lines: lines.length };
    let roles = null, postSection = false; const seen = {};
    const add = (mod, id, kind, value, label, ok, src) => { if (value === undefined || value === null || value === '' || (typeof value === 'number' && !isFinite(value))) return; const key = mod + '.' + id; if (out.fields.some(f => f.key === key)) return; out.fields.push({ key: key, mod: mod, id: id, kind: kind, value: String(value), label: label, ok: !!ok, src: src || '' }); };
    const all = lines.join('\n');
    /* who: only what the form asks for */
    let m;
    if ((m = /\bAge\b[^0-9\n]{0,12}(\d{1,3})(?!\s*[\/.-]\s*\d)/i.exec(all)) && +m[1] >= 3 && +m[1] <= 110) add('ctx', 'age', 'num', +m[1], 'Age', true, m[0]);
    if ((m = /\b(?:Sex|Gender)\b\W{0,6}(M(?:ale)?|F(?:emale)?)\b/i.exec(all))) add('ctx', 'sex', 'sel', /^m/i.test(m[1]) ? 'M' : 'F', 'Sex', true, m[0]);
    if ((m = /\b(?:Height|Ht)\b[^0-9\n]{0,12}(\d{2,3}(?:\.\d+)?)\s*(?:cm|in(?:ch(?:es)?)?\b|")?/i.exec(all))) { const v = +m[1], said = /cm/i.test(m[0]) ? 'cm' : (/\bin\b|inch|"/i.test(m[0]) ? 'in' : ''), u = said || (v >= 100 ? 'cm' : (v >= 40 && v <= 90 ? 'in' : '')); if ((u === 'cm' && v >= 90 && v <= 230) || (u === 'in' && v >= 36 && v <= 90)) { out.units.len = u; add('ctx', 'ht', 'num', v, 'Height (' + u + ')', !!said, m[0]); } }
    if ((m = /\b(?:Weight|Wt)\b[^0-9\n]{0,12}(\d{2,3}(?:\.\d+)?)\s*(?:kg|lbs?\b|pounds)?/i.exec(all))) { const v = +m[1], said = /kg/i.test(m[0]) ? 'kg' : (/lb|pound/i.test(m[0]) ? 'lb' : ''), u = said || 'kg'; if (v >= 20 && v <= 700) { out.units.wt = u; add('ctx', 'wt', 'num', v, 'Weight (' + u + ')', !!said, m[0]); } }
    if ((m = /\bH(?:b|gb|emoglobin)\b[^0-9\n]{0,14}(\d{1,2}(?:\.\d)?)(?!\d)/i.exec(all)) && +m[1] >= 3 && +m[1] <= 25) add('dlco', 'hb', 'num', +m[1], 'Haemoglobin (g/dL)', true, m[0]);
    if (/mmol\s*\/\s*(?:min|\(min)|\/\s*kPa/i.test(all)) out.units.dlco = 'si';

    lines.forEach((line, li) => {
      const hr = headRoles(line);
      if (isHead(line, hr)) {
        /* a heading in two lines ("Pre-Bronch  Post-Bronch" over "Actual Pred %Pred Actual %Pred %Chng"): the lower line names the columns */
        roles = hr; postSection = false; return;
      }
      if (/^\s*post\s*-?\s*(?:bronch|BD|dilator)/i.test(line) && nums(line).length === 0) { postSection = true; return; }
      if (/^\s*pre\s*-?\s*(?:bronch|BD|dilator)/i.test(line) && nums(line).length === 0) { postSection = false; return; }
      const r = rowOf(line); if (!r || r.rule.skip) return;
      const n = nums(' ' + rest(line, r)); if (!n.length) return;
      const id = r.rule.id, v = readRow(n, roles), to = TO[id] || {}, src = line.length > 90 ? line.slice(0, 90) + '…' : line;
      if (postSection && (id === 'fev1' || id === 'fvc' || id === 'ratio')) { if (!seen['post.' + id] && v.val !== undefined) { seen['post.' + id] = 1; add(to.post[0], to.post[1], 'num', v.val, r.rule.label + ', ' + WHAT.post, v.how === 'sum' || v.how === 'cols', src); } return; }
      if (seen[id]) return; seen[id] = 1;
      out.rows.push({ id: id, line: src, how: v.how });
      /* a volume in litres that no lung holds (a lost decimal point: 227 for 2.27) is never passed as read */
      const odd = VOL[id] && v.val !== undefined && (v.val > 15 || v.val < 0.1);
      const sure = (v.how === 'sum' || v.how === 'cols') && !odd;
      let val = v.val; if (id === 'rvtlc' && val !== undefined && val <= 1.5) val = Math.round(val * 1000) / 10;
      if (to.val) add(to.val[0], to.val[1], 'num', val, r.rule.label, sure, src);
      if (to.pct) add(to.pct[0], to.pct[1], 'num', v.pct, r.rule.label + ', ' + WHAT.pct, sure, src);
      if (to.z) add(to.z[0], to.z[1], 'z', v.z, r.rule.label + ', ' + WHAT.z, v.z !== undefined && !v.zGuess && !v.zDoubt, src);
      if (to.post && v.post !== undefined) { add(to.post[0], to.post[1], 'num', v.post, r.rule.label + ', ' + WHAT.post, v.postHow !== 'cols', src); if (to.pred) add(to.pred[0], to.pred[1], 'num', v.pred, r.rule.label + ', ' + WHAT.pred, v.how === 'sum', src); }
    });
    /* a report that gives only the haemoglobin-adjusted DLCO: it is the DLCO, and the form is told which */
    if (!seen.dlco && seen.dlco_adj) { const row = out.rows.filter(x => x.id === 'dlco_adj')[0]; const li = lines.filter(l => { const r = rowOf(l); return r && r.rule.id === 'dlco_adj'; })[0]; const r = rowOf(li), v = readRow(nums(' ' + rest(li, r)), roles);
      out.fields = out.fields.filter(f => f.key !== 'dlco.dlco_adj'); const good = v.how === 'sum' || v.how === 'cols'; add('dlco', 'dlco_abs', 'num', v.val, 'DLCO (adjusted for haemoglobin)', good, row.line); add('dlco', 'dlco_pct', 'num', v.pct, 'DLCO, % predicted', good, row.line); add('dlco', 'dlco', 'z', v.z, 'DLCO, z-score', v.z !== undefined && !v.zGuess, row.line); add('dlco', 'basis', 'sel', 'adj', 'DLCO is the adjusted value', true, row.line); }
    out.tests = {}; out.fields.forEach(f => { if (f.mod !== 'ctx') out.tests[f.mod] = true; });
    return out;
  }

  /* the words a picture was read into (the engine's table of words and boxes), put back into the lines of the page */
  function words(tsv) { const W = []; String(tsv || '').split('\n').forEach(r => { const c = r.split('\t'); if (c[0] !== '5' || c.length < 12) return; const t = c.slice(11).join(' ').trim(); if (!t) return; W.push({ x: +c[6], y: +c[7], w: +c[8], h: +c[9], t: t, line: c[2] + '.' + c[3] + '.' + c[4] }); }); return W; }
  const median = (a) => { if (!a.length) return 0; const b = a.slice().sort((x, y) => x - y); return b[Math.floor(b.length / 2)]; };
  const wordHeight = (tsv) => median(words(tsv).filter(w => /[A-Za-z0-9]/.test(w.t)).map(w => w.h));
  function linesFromTsv(tsv) {
    const W = words(tsv); if (!W.length) return '';
    const med = median(W.map(w => w.h)) || 10, cx = (w) => w.x + w.w / 2, cy = (w) => w.y + w.h / 2;
    const by = {}; W.forEach(w => { (by[w.line] = by[w.line] || []).push(w); });
    const L = Object.keys(by).map(k => by[k].sort((a, b) => a.x - b.x));
    /* a photo is rarely square to the page: the tilt is read off the engine's own lines, and taken out before rows are matched up */
    const slopes = []; L.forEach(ws => { for (let i = 1; i < ws.length; i++) { const dx = cx(ws[i]) - cx(ws[i - 1]); if (dx > 2 * med) slopes.push((cy(ws[i]) - cy(ws[i - 1])) / dx); } });
    const tilt = slopes.length >= 3 ? median(slopes) : 0;
    const lines = L.map(ws => ({ ws: ws, cy: ws.reduce((a, w) => a + cy(w) - tilt * cx(w), 0) / ws.length })).sort((a, b) => a.cy - b.cy);
    const rows = []; lines.forEach(l => { const r = rows[rows.length - 1]; if (r && Math.abs(l.cy - r.cy) < 0.55 * med) { r.cy = (r.cy * r.ws.length + l.cy * l.ws.length) / (r.ws.length + l.ws.length); r.ws = r.ws.concat(l.ws); } else rows.push({ cy: l.cy, ws: l.ws.slice() }); });
    return rows.map(r => r.ws.sort((a, b) => a.x - b.x).map(w => w.t).join(' ')).join('\n');
  }

  /* Used only when the reader asks to scan a record number for a saved read (never by the report reader above): the numbers in
     the text that are named as one (MRN, MR#, Med Rec, Patient ID), then any other run of 6 to 10 digits that is not part of a
     date or a telephone number. Letters and dashes inside a named number are dropped. */
  function findMrn(text) {
    const t = String(text || '').replace(/[\u2212\u2013\u2014]/g, '-'), out = [], add = (m) => { m = m.replace(/[^0-9]/g, ''); if (m.length >= 5 && m.length <= 12 && out.indexOf(m) < 0) out.push(m); };
    const named = /\b(?:MRN|MR\s?#|MR\s?No\.?|Med(?:ical)?\.?\s?Rec(?:ord)?\.?(?:\s?(?:No\.?|Number|#))?|Patient\s?ID|Pt\.?\s?ID|PID)(?![A-Za-z])\W{0,4}((?:\d[\d -]{3,13})?\d)/gi; let m;
    while ((m = named.exec(t))) add(m[1]);
    const plain = /(^|[^0-9\/.\-(])(\d{6,10})(?![0-9\/\-])/g;
    while ((m = plain.exec(t))) { const before = t.slice(Math.max(0, m.index - 12), m.index + 1); if (!/(DOB|born|Birth|Phone|Tel|Fax|Acct|Account|SSN)\W{0,4}$/i.test(before)) add(m[2]); }
    return out;
  }

  const api = { parse: parse, linesFromTsv: linesFromTsv, wordHeight: wordHeight, findMrn: findMrn, ROWS: ROWS, headRoles: headRoles, nums: nums, clean: clean };
  root.PFT_READ = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
