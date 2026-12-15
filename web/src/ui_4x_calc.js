/* ------------------------------------------------------------------ scores and calculators: the widgets
   calc:<id>  one calculator (fields, live result, Example and Clear)     calcdir  the directory, with a filter
   acid       the acid-base analyser: inputs, the reading, a PaCO2–bicarbonate map, the steps, the causes.
   acidtime   acute or chronic? One gas (arterial or venous), the pH and bicarbonate each would give, and where this one sits.
   Everything typed lives in CKS for the session and nowhere else. */
const CK = window.PFT_CALC, AB = window.PFT_ACID;
const CKS = { v: {}, ab: {}, at: { sample: 'art' } };

function calcWidget(kind) {
  if (kind === 'calcdir') return calcDirFig();
  if (kind === 'acid') return acidFig();
  if (kind === 'acidtime') return acidTimeFig();
  if (kind.indexOf('calc:') === 0 && CK.DEF[kind.slice(5)]) return calcFig(kind.slice(5));
  return null;
}
/* "Bilirubin", "INR" → "bilirubin, INR": lower-case a label unless it opens with an abbreviation */
const ckWord = (s) => { s = s.replace(/, (optional|for .*|if .*)$/, ''); return /^[A-Z][a-z]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s; };
const ckJoin = (a) => { a = a.map(ckWord); return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; };
const ckRows = (rows, cls) => h('dl', { class: cls || 'ck-rows' }, rows.reduce((a, x) => a.concat([h('dt', { text: x[0] }), h('dd', { text: x[1] })]), []));

/* -------------------------------------------------------------------- one calculator */
function calcFig(id) {
  const def = CK.DEF[id], st = CKS.v[id] || (CKS.v[id] = {});
  const out = h('div', { class: 'ck-out', 'data-ck-out': id, 'aria-live': 'polite' });
  const paint = () => { const r = CK.run(id, st); out.removeAttribute('data-val'); out.removeAttribute('data-cls');
    if (r.need) { out.setAttribute('data-state', 'need'); evFill(out, [h('p', { class: 'ck-need', text: 'Enter ' + ckJoin(r.need) + '.' })]); return; }
    if (r.error) { out.setAttribute('data-state', 'error'); evFill(out, [h('p', { class: 'pr-err', text: r.error + '.' })]); return; }
    out.setAttribute('data-state', 'ok'); out.setAttribute('data-val', String(r.val)); out.setAttribute('data-cls', r.cls);
    evFill(out, [h('div', { class: 'ck-res' }, [h('div', { class: 'ck-val' }, [h('b', { text: String(r.val) }), r.unit ? h('span', { text: r.unit }) : null]), h('span', { class: 'ck-band ' + r.cls, 'data-ck-band': r.cls, text: r.band })]),
      h('p', { class: 'ck-text', text: r.text }), r.extra.length ? ckRows(r.extra) : null]); };
  const field = (f) => {
    if (f.t === 'n') { const iid = uid('ck');
      return h('div', { class: 'ck-f' }, [h('label', { for: iid, text: f.l }), h('span', { class: 'ck-in' }, [h('input', { type: 'text', inputmode: 'decimal', id: iid, value: st[f.id] === undefined ? '' : String(st[f.id]), placeholder: f.ph || '', 'data-ck-in': f.id, autocomplete: 'off', oninput: (e) => { st[f.id] = e.target.value; paint(); } }), f.u ? h('span', { class: 'ck-u', text: f.u }) : null])]); }
    if (f.t === 'b') return h('button', { type: 'button', class: 'ck-b', 'aria-pressed': String(!!st[f.id]), 'data-ck-b': f.id, onclick: (e) => { st[f.id] = !st[f.id]; e.currentTarget.setAttribute('aria-pressed', String(st[f.id])); paint(); } },
      [h('span', { class: 'ck-box', 'aria-hidden': 'true' }), h('span', { class: 'ck-bl', text: f.l }), f.p ? h('span', { class: 'ck-p', text: (f.p > 0 ? '+' : '−') + Math.abs(f.p) }) : null]);
    const cur = String(CK.opt(f, st)[0]);
    if (f.o.length <= 3 && f.o.every(o => o[1].length <= 14)) return h('div', { class: 'ck-f ck-segf', 'data-ck-seg': f.id }, [h('span', { class: 'ck-lab', text: f.l }), rsSeg(f.l, 'data-ck-o', f.o.map(o => [String(o[0]), o[1]]), cur, (x) => { st[f.id] = x; paint(); })]);
    const sid = uid('ck'), sel = h('select', { id: sid, 'data-ck-s': f.id, onchange: (e) => { st[f.id] = e.target.value; paint(); } }, f.o.map(o => h('option', { value: String(o[0]), text: o[1] }))); sel.value = cur;
    return h('div', { class: 'ck-f ck-self' }, [h('label', { for: sid, text: f.l }), sel]);
  };
  const nums = def.fields.filter(f => f.t !== 'b'), ticks = def.fields.filter(f => f.t === 'b');
  const fig = h('figure', { class: 'an-fig pr-fig ck-fig', 'data-ck': id });
  const again = (vals) => { CKS.v[id] = vals; fig.replaceWith(calcFig(id)); };
  evFill(fig, [nums.length ? h('div', { class: 'ck-grid' }, nums.map(field)) : null, ticks.length ? h('div', { class: 'ck-list' + (ticks.length > 5 ? ' two' : '') }, ticks.map(field)) : null, out,
    h('div', { class: 'ck-acts' }, [Object.keys(def.ex).length ? h('button', { type: 'button', class: 'btn sm', 'data-ck-ex': id, text: 'Example', onclick: () => again(Object.assign({}, def.ex)) }) : null, h('button', { type: 'button', class: 'btn sm quiet', 'data-ck-clear': id, text: 'Clear', onclick: () => again({}) })])]);
  paint();
  return fig;
}

/* -------------------------------------------------------------------- the directory */
function calcDirFig() {
  const fig = h('figure', { class: 'an-fig pr-fig pr-dir ck-dir', 'data-ck-dir': String(CK.ORDER.length) });
  const row = (tid, title, sub, words) => h('button', { type: 'button', class: 'ix-row', 'data-ck-go': tid, 'data-ck-text': (title + ' ' + sub + ' ' + (words || '')).toLowerCase(), onclick: () => setMode('learn', { topic: tid }) }, [h('span', { class: 'ix-tx' }, [h('span', { class: 'ix-t', text: title }), h('span', { class: 'ix-s', text: sub })])]);
  const sec = (title, rows) => h('section', { class: 'pr-dir-g' }, [h('h4', { text: title }), h('div', { class: 'ix-list' }, rows)]);
  const secs = [sec('Acid-base', [row('calc_acid', 'Acid-base analyser', 'A gas and a chemistry panel, worked step by step to the likely causes', 'abg anion gap delta winters compensation ph')])]
    .concat(CK.GROUPS.map(g => sec(g[1], CK.ORDER.filter(id => CK.DEF[id].g === g[0]).map(id => row(CK.tid(id), CK.DEF[id].title, CK.DEF[id].kicker, CK.DEF[id].short + ' ' + g[1] + ' ' + CK.DEF[id].lead)))));
  const none = h('p', { class: 'ck-none', text: 'Nothing matches. Try another word.' }); none.hidden = true;
  const filter = (q) => { q = q.trim().toLowerCase(); let n = 0;
    secs.forEach(s => { let m = 0; s.querySelectorAll('.ix-row').forEach(r => { const ok = !q || q.split(/\s+/).every(w => r.getAttribute('data-ck-text').indexOf(w) >= 0); r.hidden = !ok; if (ok) m++; }); s.hidden = !m; n += m; });
    none.hidden = n > 0; fig.setAttribute('data-ck-shown', String(n)); };
  const qid = uid('ck');
  evFill(fig, [h('div', { class: 'ck-find' }, [h('label', { for: qid, text: 'Find a calculator' }), h('input', { type: 'search', id: qid, 'data-ck-q': '1', placeholder: 'MELD, embolism, sodium…', autocomplete: 'off', oninput: (e) => filter(e.target.value) })])].concat(secs, [none]));
  fig.setAttribute('data-ck-shown', String(CK.ORDER.length + 1));
  return fig;
}

/* -------------------------------------------------------------------- the acid-base analyser */
/* PaCO2 against bicarbonate: lines of equal pH fan out from the origin; each band is where one simple disorder should sit */
function acidMap(o) {
  const W = 360, H = 272, L = 36, R = 26, T = 20, B = 30, kx = (W - L - R) / 90, ky = (H - T - B) / 50, x = (p) => L + (Math.min(100, Math.max(10, p)) - 10) * kx, y = (b) => H - B - Math.min(50, Math.max(0, b)) * ky;
  const svg = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'ab-map', role: 'img', 'aria-label': 'PaCO2 ' + Math.round(o.v.pco2) + ' and bicarbonate ' + Math.round(o.hco3) + ' plotted against the bands expected for each simple acid-base disorder' });
  const el = (tag, attrs, text) => rsEl(svg, tag, attrs, text), pt = (p, b) => x(p).toFixed(1) + ',' + y(b).toFixed(1);
  [10, 20, 30, 40, 50].forEach(b => { el('line', { x1: L, x2: W - R, y1: y(b), y2: y(b), class: 'cm-grid' }); el('text', { x: L - 5, y: y(b) + 3.5, class: 'cm-ax', 'text-anchor': 'end' }, String(b)); });
  [20, 40, 60, 80, 100].forEach(p => { el('line', { x1: x(p), x2: x(p), y1: T, y2: H - B, class: 'cm-grid' }); el('text', { x: x(p), y: H - B + 13, class: 'cm-ax', 'text-anchor': 'middle' }, String(p)); });
  el('text', { x: (L + W - R) / 2, y: H - 3, class: 'cm-ax', 'text-anchor': 'middle' }, 'PaCO₂, mm Hg');
  el('text', { x: 10, y: (T + H - B) / 2, class: 'cm-ax', 'text-anchor': 'middle', transform: 'rotate(-90 10 ' + (T + H - B) / 2 + ')' }, 'Bicarbonate, mEq/L');
  /* lines of equal pH, labelled in the margin where each leaves the plot */
  [7.0, 7.2, 7.4, 7.6].forEach(ph => { const k = 0.03 * Math.pow(10, ph - 6.1), pe = Math.min(100, 50 / k), top = pe < 100; el('line', { x1: x(10), y1: y(10 * k), x2: x(pe), y2: y(pe * k), class: 'ab-iso' + (ph === 7.4 ? ' mid' : '') });
    el('text', { x: top ? x(pe) : W - R + 3, y: top ? T - 6 : y(100 * k) + 3.5, class: 'cm-ax ab-isot', 'text-anchor': top ? 'middle' : 'start' }, (top ? 'pH ' : '') + ph.toFixed(1)); });
  const band = (cls, pts, title) => { const g = el('polygon', { points: pts.map(q => pt(q[0], q[1])).join(' '), class: 'ab-band ' + cls }); rsEl(g, 'title', {}, title); };
  band('met', [[1.5 * 4 + 6, 4], [1.5 * 22 + 6, 22], [1.5 * 22 + 10, 22], [1.5 * 4 + 10, 4]], 'Metabolic acidosis: PaCO2 = 1.5 × bicarbonate + 8, ± 2');
  band('met', [[0.7 * 26 + 15, 26], [0.7 * 48 + 15, 48], [0.7 * 48 + 25, 48], [0.7 * 26 + 25, 26]], 'Metabolic alkalosis: PaCO2 = 0.7 × bicarbonate + 20, ± 5');
  band('resp acute', [[45, 22.5], [100, 28], [100, 32], [45, 26.5]], 'Acute respiratory acidosis: bicarbonate rises 1 per 10 mm Hg');
  band('resp', [[45, 22.75], [100, 42], [100, 48], [45, 28.75]], 'Chronic respiratory acidosis: bicarbonate rises 3.5 per 10 mm Hg');
  band('resp acute', [[35, 21], [12, 16.4], [12, 20.4], [35, 25]], 'Acute respiratory alkalosis: bicarbonate falls 2 per 10 mm Hg');
  band('resp', [[35, 19], [12, 9.8], [12, 15.8], [35, 25]], 'Chronic respiratory alkalosis: bicarbonate falls 4 per 10 mm Hg');
  const box = el('rect', { x: x(35), y: y(26), width: x(45) - x(35), height: y(22) - y(26), class: 'ab-norm' }); rsEl(box, 'title', {}, 'Normal: PaCO2 35–45, bicarbonate 22–26');
  /* labels: along the two hypercapnia bands, beside the others */
  const along = (text, p, b, slope) => { const cx = x(p), cy = y(b) + 3.5; el('text', { x: cx, y: cy, class: 'cm-tx ab-lab', 'text-anchor': 'middle', transform: 'rotate(' + (-Math.atan(slope * ky / kx) * 180 / Math.PI).toFixed(1) + ' ' + cx.toFixed(1) + ' ' + y(b).toFixed(1) + ')' }, text); };
  along('Chronic respiratory acidosis', 74, 35.9, 0.35); along('Acute respiratory acidosis', 76, 27.6, 0.1);
  [['Metabolic alkalosis', 41, 40, 'end'], ['Metabolic acidosis', 25, 2.2, 'start'], ['Respiratory', 11, 31, 'start'], ['alkalosis', 11, 28.2, 'start']].forEach(t => el('text', { x: x(t[1]), y: y(t[2]), class: 'cm-tx ab-lab', 'text-anchor': t[3] }, t[0]));
  const g = el('circle', { cx: x(o.v.pco2), cy: y(o.hco3), r: 5.5, class: 'ab-pt', 'data-ab-pt': Math.round(o.v.pco2) + ',' + Math.round(o.hco3) }); rsEl(g, 'title', {}, 'This gas: PaCO2 ' + o.v.pco2 + ', bicarbonate ' + o.hco3 + ', pH ' + o.v.ph);
  return svg;
}
/* the measured pH between the values an acute and a chronic respiratory disorder would give */
function acidScale(o) {
  const c = o.comp, ph = o.v.ph; if (!c || !(c.kind === 'racid' || c.kind === 'ralk') || Math.abs(c.phA - c.phC) < 0.04) return null;
  const c2 = isFinite(c.phC2) && Math.abs(c.phC2 - c.phC) >= 0.005 ? c.phC2 : null;   // v8.27: the far end of the chronic range, where there is one
  const lo0 = Math.min(c.phA, c.phC, ph, c2 === null ? ph : c2), hi0 = Math.max(c.phA, c.phC, ph, c2 === null ? ph : c2), pad = (hi0 - lo0) * 0.12 + 0.02, lo = lo0 - pad, hi = hi0 + pad, W = 360, x = (p) => 14 + (p - lo) / (hi - lo) * (W - 28);
  const svg = sv('svg', { viewBox: '0 0 ' + W + ' 74', class: 'ab-scale', role: 'img', 'data-ab-scale': ph.toFixed(2), 'aria-label': 'Measured pH ' + ph.toFixed(2) + '; expected ' + c.phA.toFixed(2) + ' if acute and ' + c.phC.toFixed(2) + (c2 === null ? '' : ' to ' + c2.toFixed(2)) + ' if chronic' });
  const el = (tag, attrs, text) => rsEl(svg, tag, attrs, text), left = c.phA < c.phC;
  el('line', { x1: x(lo), x2: x(hi), y1: 38, y2: 38, class: 'ab-rail' }); el('line', { x1: x(c.phA), x2: x(c.phC), y1: 38, y2: 38, class: 'ab-span' });
  if (c2 !== null) { el('line', { x1: x(c.phC), x2: x(c2), y1: 38, y2: 38, class: 'ab-span chron' }); el('line', { x1: x(c2), x2: x(c2), y1: 31, y2: 45, class: 'ab-tick' }); }
  [[c.phA, 'If acute ', left, ''], [c.phC, 'If chronic ', !left, c2 === null ? '' : ' to ' + c2.toFixed(2)]].forEach(t => { el('line', { x1: x(t[0]), x2: x(t[0]), y1: 31, y2: 45, class: 'ab-tick' }); el('text', { x: x(t[0]) + (t[2] ? 3 : -3), y: 62, class: 'cm-tx', 'text-anchor': t[2] ? 'end' : 'start' }, t[1] + t[0].toFixed(2) + t[3]); });
  el('circle', { cx: x(ph), cy: 38, r: 6, class: 'ab-pt' });
  const mx = x(ph); el('text', { x: Math.min(W - 6, Math.max(6, mx)), y: 20, class: 'cm-tx ab-meas', 'text-anchor': mx < 70 ? 'start' : mx > W - 70 ? 'end' : 'middle' }, 'Measured ' + ph.toFixed(2));
  return svg;
}
function acidFig() {
  const st = CKS.ab, fig = h('figure', { class: 'an-fig pr-fig ab-fig', 'data-ab': '1' }), out = h('div', { class: 'ab-out', 'data-ab-out': '1', 'aria-live': 'polite' });
  const paint = () => { const o = AB.analyse(st); ['data-ab-sum', 'data-ab-ids'].forEach(a => out.removeAttribute(a));
    if (o.need) { out.setAttribute('data-state', 'need'); evFill(out, [h('p', { class: 'ck-need', text: 'Enter a pH and a PaCO₂ to begin, or pick an example.' })]); return; }
    if (o.error) { out.setAttribute('data-state', 'error'); evFill(out, [h('p', { class: 'pr-err', text: o.error + '.' })]); return; }
    out.setAttribute('data-state', 'ok'); out.setAttribute('data-ab-sum', o.summary); out.setAttribute('data-ab-ids', o.disorders.map(d => d.id).join(','));
    const steps = o.steps.map((s, i) => h('li', { class: 'ab-step ' + s.cls, 'data-ab-step': s.k, 'data-ab-big': s.big }, [h('div', { class: 'ab-sh' }, [h('span', { class: 'ab-n', text: String(i + 1) }), h('h5', { text: s.title }), h('span', { class: 'ck-band ' + s.cls, text: s.big })]),
      h('p', { text: s.text }), s.k === 'comp' ? acidScale(o) : null, s.rows.length ? ckRows(s.rows, 'ck-rows ab-rows') : null]));
    const causes = o.causes.map(c => h('section', { class: 'ab-cause', 'data-ab-cause': c.id }, [h('h5', { text: c.title }), h('p', { class: 'ab-lead', text: c.lead }),
      h('ul', { class: 'ab-items' }, c.items.map(it => h('li', { class: 'ab-item' + (it.hit ? ' hit' : ''), 'data-ab-hit': it.hit ? '1' : '0' }, [h('b', { text: it.t }), it.hit ? h('span', { class: 'ab-why', text: it.why }) : null, h('span', { class: 'ab-d', text: it.d })])))]));
    evFill(out, [h('div', { class: 'ab-sum ' + (o.disorders.length ? (o.disorders.length > 1 ? 'v2' : 'v1') : 'v0') }, [h('i', { text: o.disorders.length > 1 ? 'Reading · ' + o.disorders.length + ' disorders' : 'Reading' }), h('b', { text: o.summary }), o.pattern ? h('span', { text: o.pattern }) : null]),
      h('div', { class: 'ab-two' }, [h('div', { class: 'ab-mapbox' }, [acidMap(o), h('p', { class: 'pr-cap', text: 'The dot is this gas. Inside one band it fits that disorder alone; between bands or outside them, more than one is at work. Blue bands are metabolic, orange respiratory (dashed when acute, solid when chronic); the green box is normal. The fine lines are equal pH.' })]), h('ol', { class: 'ab-steps' }, steps)]),
      causes.length ? h('h4', { class: 'ab-h', text: 'Possible causes' }) : null, causes.length ? h('p', { class: 'ab-note', text: 'Causes your other numbers point to are marked and listed first.' }) : null, causes.length ? h('div', { class: 'ab-causes' }, causes) : null,
      o.hints.length ? h('div', { class: 'ab-hints', 'data-ab-hints': String(o.hints.length) }, [h('i', { text: 'To take it further' }), h('ul', {}, o.hints.map(t => h('li', { text: t })))]) : null]); };
  const again = (vals, ex) => { Object.keys(st).forEach(k => delete st[k]); Object.assign(st, vals); st.__ex = ex || ''; fig.replaceWith(acidFig()); };
  const input = (f) => { const iid = uid('ab'); return h('div', { class: 'ck-f' }, [h('label', { for: iid, text: f[1] }), h('span', { class: 'ck-in' }, [h('input', { type: 'text', inputmode: 'decimal', id: iid, value: st[f[0]] === undefined ? '' : String(st[f[0]]), placeholder: f[5] || '', 'data-ab-in': f[0], autocomplete: 'off', oninput: (e) => { st[f[0]] = e.target.value; paint(); } }), f[2] ? h('span', { class: 'ck-u', text: f[2] }) : null])]); };
  evFill(fig, [h('div', { class: 'ab-ex' }, [h('span', { class: 'ck-lab', text: 'Examples' })].concat(AB.EXAMPLES.map(x => h('button', { type: 'button', class: 'ch', 'aria-pressed': String(st.__ex === x.id), 'data-ab-ex': x.id, text: x.label, onclick: () => again(Object.assign({}, x.v), x.id) })), [h('button', { type: 'button', class: 'btn sm quiet', 'data-ab-clear': '1', text: 'Clear', onclick: () => again({}) })])),
    h('div', { class: 'ab-groups' }, AB.FIELDS.map(g => h('fieldset', { class: 'ab-g', 'data-ab-g': g.g }, [h('legend', { text: g.title }), h('div', { class: 'ck-grid' }, g.f.map(input)), h('p', { class: 'ab-hint', text: g.hint })]))), out]);
  paint();
  return fig;
}

/* -------------------------------------------------------------------- acute or chronic? (v8.27)
   One gas, arterial or venous, with a bicarbonate and the patient's usual bicarbonate if they are known. The answer is a
   verdict, a small table of the pH and bicarbonate an acute and a chronic disorder would give at this PCO2 beside the
   patient's own, the same scale the analyser draws, and the working. */
function acidTimeFig() {
  const st = CKS.at, fig = h('figure', { class: 'an-fig pr-fig ab-fig at-fig', 'data-at': '1' }), out = h('div', { class: 'ab-out at-out', 'data-at-out': '1', 'aria-live': 'polite' });
  const n1 = (x) => (Math.round(x * 10) / 10).toFixed(1).replace(/\.0$/, ''), n2 = (x) => x.toFixed(2);
  const paint = () => { const o = AB.timing(st); ['data-at-verdict', 'data-at-kind', 'data-at-pct'].forEach(a => out.removeAttribute(a));
    if (o.need) { out.setAttribute('data-state', 'need'); evFill(out, [h('p', { class: 'ck-need', text: 'Enter a pH and a PCO₂, or pick an example.' })]); return; }
    if (o.error) { out.setAttribute('data-state', 'error'); evFill(out, [h('p', { class: 'pr-err', text: o.error + '.' })]); return; }
    out.setAttribute('data-state', 'ok'); out.setAttribute('data-at-verdict', o.verdict.id); out.setAttribute('data-at-kind', o.kind); if (o.pct !== null) out.setAttribute('data-at-pct', String(o.pct));
    const resp = o.kind === 'racid' || o.kind === 'ralk', word = o.kind === 'racid' ? 'Respiratory acidosis' : o.kind === 'ralk' ? 'Respiratory alkalosis' : 'Reading';
    const cell = (a, b, f) => (a === null || a === undefined ? '' : b !== undefined && Math.abs(b - a) >= (f === n2 ? 0.005 : 0.05) ? f(Math.min(a, b)) + '–' + f(Math.max(a, b)) : f(a));
    const table = resp ? h('table', { class: 'at-table', 'data-at-table': '1' }, [h('thead', {}, [h('tr', {}, [h('th', { scope: 'col', text: 'At PCO₂ ' + Math.round(o.pco2) }), h('th', { scope: 'col', text: 'pH' }), h('th', { scope: 'col', text: 'Bicarbonate' })])]),
      h('tbody', {}, o.rows.map(r => h('tr', { class: 'at-r ' + r.k, 'data-at-row': r.k }, [h('th', { scope: 'row', text: r.label }), h('td', { 'data-at-ph': '1', text: cell(r.ph, r.ph2, n2) }), h('td', { 'data-at-h': '1', text: cell(r.hco3, r.hco32, n1) })])))]) : null;
    const scale = resp ? acidScale({ comp: { kind: o.kind, phA: o.r.phA, phC: o.r.phC, phC2: o.steady ? o.steady.ph : NaN }, v: { ph: o.ph } }) : null;
    const extra = [];
    if (o.meta) extra.push(['PCO₂ this bicarbonate calls for', o.rows[0].text + ' mm Hg, by ' + o.meta.rule]);
    if (resp) { extra.push(['Bicarbonate, acute to chronic', o.pct + '% of the way']);
      if (o.usual) extra.push([o.usual.from === 'base' ? 'Usual PCO₂, from the usual bicarbonate' : 'Usual PCO₂, if this is acute on chronic', 'near ' + Math.round(o.usual.pco2) + ' mm Hg' + (o.usual.from === 'rules' ? ' (an estimate from the two rules, with nothing metabolic added)' : '')]);
      extra.push(['By the 0.08 and 0.03 per 10 mm Hg shortcut', 'pH ' + n2(o.short.a) + ' acute, ' + n2(o.short.c) + ' chronic']);
      if (o.steady) extra.push(['Chronic range', 'the lower figure is the classic rule (3.5 per 10 mm Hg); the higher is what stable outpatients show (5 per 10, give or take 2, measured up to a PCO₂ of 70)']); }
    extra.push(['Bicarbonate used', n1(o.hco3) + ' mEq/L' + (o.fromGas ? ', worked out from the pH and PCO₂' : ', as entered')]);
    evFill(out, [h('div', { class: 'ab-sum at-sum ' + o.verdict.cls }, [h('i', { text: word }), h('b', { 'data-at-big': '1', text: o.verdict.big }), h('span', { text: o.verdict.text })]),
      resp ? h('p', { class: 'at-expect', 'data-at-expect': '1', text: o.expect }) : null, table, scale, ckRows(extra, 'ck-rows ab-rows at-rows'),
      o.notes.length ? h('div', { class: 'ab-hints at-notes', 'data-at-notes': String(o.notes.length) }, [h('i', { text: o.venous ? 'A venous gas' : 'Check' }), h('ul', {}, o.notes.map(t => h('li', { text: t })))]) : null]); };
  const again = (vals, ex) => { Object.keys(st).forEach(k => delete st[k]); Object.assign(st, { sample: 'art' }, vals); st.__ex = ex || ''; fig.replaceWith(acidTimeFig()); };
  const input = (f) => { const iid = uid('at'); return h('div', { class: 'ck-f' }, [h('label', { for: iid, text: f[1] }), h('span', { class: 'ck-in' }, [h('input', { type: 'text', inputmode: 'decimal', id: iid, value: st[f[0]] === undefined ? '' : String(st[f[0]]), placeholder: f[5] || '', 'data-at-in': f[0], autocomplete: 'off', oninput: (e) => { st[f[0]] = e.target.value; paint(); } }), f[2] ? h('span', { class: 'ck-u', text: f[2] }) : null])]); };
  const fromAbove = () => { const a = CKS.ab || {}; if (String(a.ph || '').trim() && String(a.pco2 || '').trim()) { again({ sample: 'art', ph: a.ph, pco2: a.pco2, hco3: a.hco3 === undefined ? '' : a.hco3 }); return; }
    out.setAttribute('data-state', 'need'); evFill(out, [h('p', { class: 'ck-need', 'data-at-none': '1', text: 'There is no gas in the analyser above yet. Enter one there, or type it here.' })]); };
  evFill(fig, [h('div', { class: 'ab-ex' }, [h('span', { class: 'ck-lab', text: 'Examples' })].concat(AB.TEX.map(x => h('button', { type: 'button', class: 'ch', 'aria-pressed': String(st.__ex === x.id), 'data-at-ex': x.id, text: x.label, onclick: () => again(Object.assign({}, x.v), x.id) })),
      [h('button', { type: 'button', class: 'btn sm quiet', 'data-at-above': '1', text: 'Use the gas above', onclick: fromAbove }), h('button', { type: 'button', class: 'btn sm quiet', 'data-at-clear': '1', text: 'Clear', onclick: () => again({}) })])),
    h('fieldset', { class: 'ab-g at-g' }, [h('legend', { text: 'The gas' }),
      h('div', { class: 'ck-f ck-segf at-seg', 'data-at-seg': '1' }, [h('span', { class: 'ck-lab', text: 'Sample' }), rsSeg('Sample', 'data-at-sample', AB.SAMPLES, st.sample || 'art', (x) => { st.sample = x; paint(); })]),
      h('div', { class: 'ck-grid' }, AB.TFIELDS.map(input)),
      h('p', { class: 'ab-hint', text: 'Leave the bicarbonate blank to use the one the gas implies. The usual bicarbonate is the patient’s value when well, from an old chemistry panel; it settles whether a change is new.' })]), out]);
  paint();
  return fig;
}
