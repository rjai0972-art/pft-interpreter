/* ========================================================================== Learn: cardiac output without a Swan
   Six tools for the four pages of src/cmon.js: the chooser, the contour, the SVV checklist, the HemoSphere map, the finger
   cuff and the thermodilution curve. Each is built once and updated in place, so a slider keeps its thumb and a field its
   caret. Nothing typed is stored. */
const CM = window.PFT_CMON;
const CMS = { pick: { q: 'flow', ctx: {}, open: {} }, con: { sv: 75, hr: 80, tone: 1, mode: 'auto' }, svv: { raw: {}, flags: {} }, sph: { sel: ['flotrac'] }, cuff: { clamp: true, perf: 'warm', cm: 0, hrs: true, t: 0, raf: 0 }, td: { id: 'normal', s: null } };

function cmSvgText(x, y, text, cls, anchor) { const t = sv('text', { x: x, y: y, class: cls || 'cm-tx', 'text-anchor': anchor || 'start' }); t.textContent = text; return t; }
function cmSlider(label, attr, min, max, step, val, fmt, onin) {
  const id = uid('cm'), out = h('output', { class: 'cm-sl-v', for: id, text: fmt(val) });
  const inp = h('input', { type: 'range', id: id, min: String(min), max: String(max), step: String(step), value: String(val), [attr]: '1', oninput: (e) => { out.textContent = fmt(+e.target.value); onin(+e.target.value); } });
  return h('div', { class: 'cm-sl' }, [h('label', { for: id, class: 'cm-sl-l', text: label }), out, inp]);
}
function cmToggle(attr, key, label, on, flip) {
  return h('button', { type: 'button', class: 'ch cm-tg', 'aria-pressed': String(!!on), [attr]: key, text: label, onclick: (e) => { const now = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', String(now)); flip(now); } });
}
function cmVerdict(cls, head, text, attr) { return h('div', { class: 'ev-verdict ' + cls, [attr || 'data-cm-verdict']: cls }, [h('b', { text: head }), text ? h('span', { text: text }) : null]); }

/* -------------------------------------------------------------------- which monitor? */
function cmonPickFig() {
  const st = CMS.pick, out = h('div', { class: 'cm-out', 'data-cm-out': '1', 'aria-live': 'polite' });
  const chipOf = (lv) => evChip(lv === 2 ? 'g0' : lv === 1 ? 'g1' : 'g3', CM.LEVELS[lv]);
  const draw = () => {
    const r = CM.choose(Object.assign({ q: st.q }, st.ctx));
    evFill(out, [cmVerdict(r.pick ? (r.care ? 'v1' : 'vi') : 'v2', r.pick ? CM.DEV[r.pick].name : 'Echo, repeated', r.text, 'data-cm-pick-out')].concat(CM.TIERS.map(T => {
      const rows = r.rows.filter(x => CM.DEV[x.id].tier === T.id); if (!rows.length) return null;
      return h('div', { class: 'cm-tier', 'data-cm-tier': T.id }, [h('div', { class: 'cm-tier-h' }, [h('b', { text: T.name }), h('span', { text: T.sub })])].concat(rows.map(x => { const d = CM.DEV[x.id];
        return h('div', { class: 'cm-dev lv' + x.level + (x.id === r.pick ? ' pick' : ''), 'data-cm-row': x.id, 'data-level': String(x.level) }, [
          h('div', { class: 'cm-dev-h' }, [h('span', { class: 'cm-dev-n', text: d.name }), chipOf(x.level)]),
          h('p', { class: 'cm-dev-b', text: d.base }),
          x.why.length ? h('ul', { class: 'cm-why' }, x.why.map(w => h('li', { class: 'w' + w.level, text: w.text }))) : null,
          h('details', { class: 'cm-more', 'data-cm-more': x.id, open: st.open[x.id] ? '' : null, ontoggle: (e) => { st.open[x.id] = e.currentTarget.open; } }, [h('summary', { text: 'How it works, and its limit' }),
            h('dl', { class: 'cm-dl' }, [['Needs', d.needs], ['How', d.how], ['Calibration', d.cal], ['Gives', d.gives], ['Limit', d.miss]].reduce((a, kv) => a.concat([h('dt', { text: kv[0] }), h('dd', { text: kv[1] })]), []))])]); })));
    })));
  };
  const q = h('div', { class: 'seg stack cm-q', role: 'radiogroup', 'aria-label': 'The question' }, CM.QUESTIONS.map(x => h('button', { type: 'button', class: 'ch', role: 'radio', 'aria-checked': String(x.id === st.q), 'data-cm-q': x.id, text: x.label,
    onclick: (e) => { st.q = x.id; e.currentTarget.parentNode.querySelectorAll('.ch').forEach(b => b.setAttribute('aria-checked', String(b === e.currentTarget))); draw(); } })));
  const ctx = h('div', { class: 'seg cm-ctx', role: 'group', 'aria-label': 'The patient' }, CM.CTX.map(c => cmToggle('data-cm-ctx', c.k, c.label, st.ctx[c.k], (on) => { st.ctx[c.k] = on; draw(); })));
  draw();
  return h('figure', { class: 'an-fig cm-fig', 'data-cm-pick': '1' }, [
    h('div', { class: 'cm-in' }, [h('p', { class: 'cm-lab', text: 'The question' }), q, h('p', { class: 'cm-lab', text: 'The patient (tap what applies)' }), ctx]), out,
    h('figcaption', { class: 'fine', text: 'Fits, with care, or not this one: general rules about each method, not about your patient.' })]);
}

/* -------------------------------------------------------------------- the contour: SV = σAP × χ */
function cmonContourFig() {
  const st = CMS.con, W = 360, H = 190, x0 = 34, x1 = 352, y0 = 12, y1 = 168, lo = 20, hi = 190, win = 3;
  const Y = (p) => y1 - (Math.max(lo, Math.min(hi, p)) - lo) / (hi - lo) * (y1 - y0), X = (t) => x0 + t / win * (x1 - x0);
  const svg = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'cm-svg', role: 'img', 'aria-label': 'An arterial pressure wave with its standard deviation shaded' });
  const band = sv('rect', { class: 'cm-band', x: x0, width: x1 - x0 }), mapL = sv('line', { class: 'cm-map', x1: x0, x2: x1 }), path = sv('path', { class: 'cm-wave' });
  [40, 80, 120, 160].forEach(p => { svg.appendChild(sv('line', { class: 'cm-grid', x1: x0, x2: x1, y1: Y(p), y2: Y(p) })); svg.appendChild(cmSvgText(x0 - 5, Y(p) + 3.5, String(p), 'cm-ax', 'end')); });
  svg.appendChild(cmSvgText(x0, H - 6, 'mm Hg · 3 seconds of the 20 the monitor averages', 'cm-ax'));
  const bandT = cmSvgText(x1 - 4, y0 + 10, '', 'cm-tx b', 'end'), bpT = cmSvgText(x0 + 4, y0 + 10, '', 'cm-tx');
  [band, mapL, path, bandT, bpT].forEach(el => svg.appendChild(el));
  const eq = h('p', { class: 'cm-eq', 'data-cc-eq': '1' }), bars = h('div', { class: 'cm-bars' }), verdict = h('div', { 'data-cc-verdict': '1', 'aria-live': 'polite' }), note = h('p', { class: 'fine', 'data-cc-note': '1' });
  const bar = (label, v, cls, attr) => h('div', { class: 'cm-bar' }, [h('span', { class: 'cm-bar-l', text: label }), h('span', { class: 'cm-bar-t' }, [h('i', { class: cls, style: 'width:' + Math.min(100, v / 160 * 100).toFixed(1) + '%' })]), h('b', { [attr]: v.toFixed(0), text: v.toFixed(0) + ' mL' })]);
  const draw = () => {
    const o = CM.contour(st); let d = '';
    for (let i = 0; i <= 240; i++) { const t = i / 240 * win; d += (i ? 'L' : 'M') + X(t).toFixed(1) + ' ' + Y(CM.contourWave(o, t)).toFixed(1); }
    path.setAttribute('d', d);
    const top = Y(o.map + o.sd), bot = Y(o.map - o.sd);
    band.setAttribute('y', top); band.setAttribute('height', Math.max(1, bot - top)); mapL.setAttribute('y1', Y(o.map)); mapL.setAttribute('y2', Y(o.map));
    bandT.textContent = 'shaded: mean ± σAP (' + o.sd.toFixed(1) + ' mm Hg)';
    bpT.textContent = o.sbp.toFixed(0) + '/' + o.dbp.toFixed(0) + ' (' + o.map.toFixed(0) + ')';
    evFill(eq, [h('span', { text: 'Printed SV = σAP × χ = ' }), h('b', { 'data-cc-out': 'sd', text: o.sd.toFixed(1) }), h('span', { text: ' × ' }), h('b', { 'data-cc-out': 'chi', text: o.chiUsed.toFixed(2) }), h('span', { text: ' = ' }), h('b', { 'data-cc-out': 'shown', text: o.shownSv.toFixed(0) + ' mL' }),
      h('span', { class: 'cm-eq-s', text: '  (the χ that would be right: ' + o.chiTrue.toFixed(2) + ')' })]);
    evFill(bars, [bar('True stroke volume', o.sv, 'tr', 'data-cc-true'), bar('Printed by the monitor', o.shownSv, o.cls, 'data-cc-shown')]);
    evFill(verdict, [cmVerdict(o.cls, (Math.abs(o.err) < 0.5 ? 'No error' : (o.err > 0 ? '+' : '−') + Math.abs(o.err).toFixed(0) + '%') + ' · CO printed ' + o.shownCo.toFixed(1) + ', true ' + o.co.toFixed(1) + ' L/min', o.text, 'data-cc-err')]);
    note.textContent = CM.MODES.filter(m => m.id === st.mode)[0].note;
  };
  const toneWord = (v) => (v < 0.7 ? 'vasoplegic' : v < 0.95 ? 'dilated' : v <= 1.05 ? 'usual' : v <= 1.3 ? 'constricted' : 'clamped') + ' · ×' + v.toFixed(2);
  const controls = h('div', { class: 'cm-ctl' }, [
    cmSlider('Vascular tone', 'data-cc-tone', 0.5, 1.5, 0.05, st.tone, toneWord, (v) => { st.tone = v; draw(); }),
    cmSlider('True stroke volume', 'data-cc-sv', 40, 120, 1, st.sv, (v) => v + ' mL', (v) => { st.sv = v; draw(); }),
    cmSlider('Heart rate', 'data-cc-hr', 50, 130, 1, st.hr, (v) => v + ' /min', (v) => { st.hr = v; draw(); })]);
  const modes = h('div', { class: 'seg cm-modes', role: 'radiogroup', 'aria-label': 'How the factor is set' }, CM.MODES.map(m => h('button', { type: 'button', class: 'ch', role: 'radio', 'aria-checked': String(m.id === st.mode), 'data-cc-mode': m.id, text: m.label,
    onclick: (e) => { st.mode = m.id; e.currentTarget.parentNode.querySelectorAll('.ch').forEach(b => b.setAttribute('aria-checked', String(b === e.currentTarget))); draw(); } })));
  draw();
  return h('figure', { class: 'an-fig cm-fig', 'data-cc': '1' }, [h('div', { class: 'cm-two' }, [h('div', { class: 'cm-col' }, [svg, eq]), h('div', { class: 'cm-col' }, [modes, note, controls, bars, verdict])]),
    h('figcaption', { class: 'fine', text: 'Move the tone and watch the pulse pressure change while the true stroke volume stays put. The monitor only sees the wave.' })]);
}

/* -------------------------------------------------------------------- can this SVV be believed? */
function cmonSvvFig() {
  const st = CMS.svv, out = h('div', { class: 'cm-out', 'data-sv-out': '1', 'aria-live': 'polite' });
  let root;
  const draw = () => {
    const r = CM.svvCheck(Object.assign({}, st.raw, st.flags)); if (root) evSync(root, r.bad);
    evFill(out, [cmVerdict(r.read.cls, r.read.head, r.read.text, 'data-sv-read'),
      r.ratio !== null ? h('p', { class: 'fine', 'data-sv-ratio': r.ratio.toFixed(1), text: 'HR/RR = ' + r.ratio.toFixed(1) + (r.ratio < 3.6 ? ' (under 3.6)' : ' (3.6 or more: enough beats in each breath)') }) : null,
      r.fails.length ? h('ul', { class: 'cm-why', 'data-sv-fails': String(r.fails.length) }, r.fails.map(f => h('li', { class: f.id === 'vt' || f.id === 'stiff' || f.id === 'ratio' ? 'w1' : 'w0', 'data-sv-fail': f.id }, [h('b', { text: f.text + '. ' }), f.effect]))) : (Object.keys(r.num).length ? h('p', { class: 'cm-ok', 'data-sv-fails': '0', text: 'No condition fails on what has been entered. Confirm sinus rhythm, a passive patient and a closed chest at the bedside.' }) : null),
      r.tests.length ? h('div', { class: 'cm-tests' }, [h('p', { class: 'cm-lab', text: 'Do this instead' }), h('ul', {}, r.tests.map(t => h('li', { 'data-sv-test': t.id, text: t.text })))]) : null]);
  };
  const bad0 = CM.svvCheck(Object.assign({}, st.raw, st.flags)).bad;
  const fields = h('div', { class: 'cm-fields' }, CM.SVV_FIELDS.map(F => evField(F, st.raw, bad0, draw)));
  const flags = h('div', { class: 'seg cm-ctx', role: 'group', 'aria-label': 'Conditions' }, CM.SVV_FLAGS.map(c => cmToggle('data-sv-flag', c.k, c.label, st.flags[c.k], (on) => { st.flags[c.k] = on; draw(); })));
  const tools = evTools(() => { st.raw = { svv: '8', vt: '6', hr: '96', rr: '22' }; st.flags = {}; render(); }, () => { st.raw = {}; st.flags = {}; render(); });
  root = h('figure', { class: 'an-fig cm-fig', 'data-sv': '1' }, [h('div', { class: 'cm-two' }, [h('div', { class: 'cm-col' }, [fields, h('p', { class: 'cm-lab', text: 'Tick what applies' }), flags, tools]), out])]);
  draw();
  return root;
}

/* -------------------------------------------------------------------- the HemoSphere: what is plugged in, what appears */
function cmonSphereFig() {
  const st = CMS.sph, screen = h('div', { class: 'cm-screen', 'data-cs-screen': '1', 'aria-live': 'polite' }), count = h('p', { class: 'fine', 'data-cs-count': '0' });
  const chips = {};
  const draw = () => {
    const ps = CM.unlocked(st.sel), groups = []; ps.forEach(p => { if (groups.indexOf(p.group) < 0) groups.push(p.group); });
    evFill(screen, groups.map(g => h('div', { class: 'cm-sg' }, [h('span', { class: 'cm-sg-h', text: g })].concat(ps.filter(p => p.group === g).map(p => h('div', { class: 'cm-par' + (p.on ? ' on' : ''), 'data-cs-param': p.id, 'data-on': String(p.on) }, [
      h('b', { text: p.name }), p.on || p.need.length ? h('span', { text: p.on ? (p.via.join(' + ') + (p.hint ? ' · ' + p.hint : '')) : 'also needs ' + p.need.join(' + ') }) : null]))))));
    const n = ps.filter(p => p.on).length; count.setAttribute('data-cs-count', String(n));
    count.textContent = n + ' of ' + ps.length + ' numbers available. The monitor runs one flow technology at a time; newer software can show an Acumen IQ sensor’s SVV, PPV, Ea dyn, dP/dt and HPI beside a Swan.';
    Object.keys(chips).forEach(id => chips[id].setAttribute('aria-pressed', String(st.sel.indexOf(id) >= 0)));
  };
  const ports = []; CM.SENSORS.forEach(s => { if (ports.indexOf(s.port) < 0) ports.push(s.port); });
  const sensors = h('div', { class: 'cm-ports' }, ports.map(port => h('div', { class: 'cm-port' }, [h('span', { class: 'cm-port-h', text: port })].concat(CM.SENSORS.filter(s => s.port === port).map(s => {
    const b = tip(h('button', { type: 'button', class: 'ch cm-tg', 'aria-pressed': String(st.sel.indexOf(s.id) >= 0), 'data-cs-sensor': s.id, text: s.name, onclick: () => { const i = st.sel.indexOf(s.id); if (i >= 0) st.sel.splice(i, 1); else st.sel.push(s.id); draw(); } }), s.what, s.name);
    chips[s.id] = b; return b; })))));
  const kits = h('div', { class: 'seg cm-kits', role: 'group', 'aria-label': 'Common set-ups' }, CM.KITS.map(k => h('button', { type: 'button', class: 'ch cm-kit', 'data-cs-kit': k.id, text: k.label, onclick: () => { st.sel = k.sel.slice(); draw(); } })));
  draw();
  return h('figure', { class: 'an-fig cm-fig', 'data-cs': '1' }, [h('p', { class: 'cm-lab', text: 'Common set-ups' }), kits, h('p', { class: 'cm-lab', text: 'Plugged in' }), sensors, h('p', { class: 'cm-lab', text: 'On the screen' }), screen, count]);
}

/* -------------------------------------------------------------------- the finger cuff */
function cmonCuffFig() {
  const st = CMS.cuff, W = 360, H = 200, cx = 92, cy = 100, o = CM.contour({ sv: 70, hr: 72, tone: 1 });
  const svg = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'cm-svg', role: 'img', 'aria-label': 'A finger in cross-section inside the cuff, and the cuff pressure over time' });
  const bladder = sv('circle', { class: 'cm-bladder', cx: cx, cy: cy, r: 74 }), shell = sv('circle', { class: 'cm-shell', cx: cx, cy: cy, r: 84 }), finger = sv('circle', { class: 'cm-finger', cx: cx, cy: cy, r: 60 });
  const bone = sv('ellipse', { class: 'cm-bone', cx: cx, cy: cy - 8, rx: 22, ry: 18 }), a1 = sv('circle', { class: 'cm-art', cx: cx - 30, cy: cy + 26, r: 6 }), a2 = sv('circle', { class: 'cm-art', cx: cx + 30, cy: cy + 26, r: 6 });
  const beam = sv('line', { class: 'cm-beam', x1: cx - 62, y1: cy + 26, x2: cx + 62, y2: cy + 26 }), led = sv('rect', { class: 'cm-led', x: cx - 72, y: cy + 20, width: 10, height: 12, rx: 2 }), det = sv('rect', { class: 'cm-det', x: cx + 62, y: cy + 20, width: 10, height: 12, rx: 2 });
  [shell, bladder, finger, bone, beam, a1, a2, led, det].forEach(el => svg.appendChild(el));
  svg.appendChild(cmSvgText(cx - 78, cy + 48, 'light', 'cm-ax', 'middle')); svg.appendChild(cmSvgText(cx + 78, cy + 48, 'detector', 'cm-ax', 'middle')); svg.appendChild(cmSvgText(cx, cy - 4, 'bone', 'cm-ax', 'middle')); svg.appendChild(cmSvgText(cx, 12, 'cuff bladder', 'cm-ax', 'middle'));
  const sx0 = 196, sx1 = 352, sy0 = 24, sy1 = 150, Y = (p) => sy1 - (Math.max(30, Math.min(160, p)) - 30) / 130 * (sy1 - sy0);
  svg.appendChild(sv('rect', { class: 'cm-strip', x: sx0, y: sy0 - 8, width: sx1 - sx0, height: sy1 - sy0 + 16, rx: 6 }));
  [60, 100, 140].forEach(p => { svg.appendChild(sv('line', { class: 'cm-grid', x1: sx0, x2: sx1, y1: Y(p), y2: Y(p) })); svg.appendChild(cmSvgText(sx0 - 4, Y(p) + 3.5, String(p), 'cm-ax', 'end')); });
  const trace = sv('path', { class: 'cm-wave' }), pleth = sv('path', { class: 'cm-pleth' }), stripT = cmSvgText(sx0 + 4, sy0 + 4, '', 'cm-tx'), plT = cmSvgText(sx0 + 4, H - 6, '', 'cm-ax');
  [trace, pleth, stripT, plT].forEach(el => svg.appendChild(el));
  const read = h('div', { 'data-cf-read': '1', 'aria-live': 'polite' }), hv = h('p', { class: 'cm-eq', 'data-cf-height-out': '0' });
  const frame = (t) => {
    const P = CM.PERFUSION.filter(x => x.id === st.perf)[0], amp = st.perf === 'cold' ? 0.35 : st.perf === 'cool' ? 0.7 : 1;
    const art = (tt) => o.dbp + o.pp * amp * CM.artShape(tt * o.hr / 60) + (1 - amp) * o.pp * 0.3;
    /* Physiocal: every `interval` beats the cuff steps through a short staircase to find the unloaded size again */
    const beat = t * o.hr / 60, per = P.interval + 4, inCal = st.clamp && (beat % per) > P.interval;
    const cuffP = (tt) => { if (!st.clamp) return 60; const b = tt * o.hr / 60; return (b % per) > P.interval ? 70 + 12 * Math.floor(((b % per) - P.interval) * 1.2) : art(tt); };
    const pulse = (CM.artShape(beat) - 0.3) * amp, rArt = st.clamp && !inCal ? 6 : 6 + 2.4 * pulse;
    a1.setAttribute('r', rArt.toFixed(2)); a2.setAttribute('r', rArt.toFixed(2));
    bladder.setAttribute('r', (60 + 14 * (cuffP(t) - 30) / 130 + 4).toFixed(2));
    let d = '', d2 = ''; const win = 4;
    for (let i = 0; i <= 160; i++) { const tt = t - win + i / 160 * win, x = sx0 + i / 160 * (sx1 - sx0); d += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + Y(cuffP(tt)).toFixed(1);
      const b = tt * o.hr / 60, cal = st.clamp && (b % per) > P.interval, pl = st.clamp && !cal ? 0 : (CM.artShape(b) - 0.3) * amp; d2 += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + (sy1 + 26 - pl * 14).toFixed(1); }
    trace.setAttribute('d', d); pleth.setAttribute('d', d2);
    stripT.textContent = 'Cuff pressure ' + cuffP(t).toFixed(0) + ' mm Hg' + (inCal ? ' · Physiocal' : '');
    plT.textContent = st.clamp ? (inCal ? 'Artery size: being re-measured' : 'Artery size: held constant') : 'Artery size: pulsing (cuff fixed at 60)';
  };
  const sync = () => {
    const P = CM.PERFUSION.filter(x => x.id === st.perf)[0], hgt = CM.cuffHeight(st.cm, st.hrs);
    evFill(read, [cmVerdict(st.clamp ? P.cls : 'vn', st.clamp ? 'Physiocal every ' + P.interval + ' beats' : 'Clamp off', st.clamp ? P.text : 'With the cuff at a fixed pressure the artery swells with each beat and the detector sees a pulse: an ordinary plethysmograph. Turn the clamp on and the cuff chases that pulse until it disappears.', 'data-cf-verdict')]);
    hv.setAttribute('data-cf-height-out', hgt.shownError.toFixed(1)); hv.textContent = (st.cm === 0 ? '' : 'Finger ' + Math.abs(st.cm) + ' cm ' + (st.cm > 0 ? 'below' : 'above') + ' the heart: ' + (hgt.offset > 0 ? '+' : '−') + Math.abs(hgt.offset).toFixed(0) + ' mm Hg of column. ') + hgt.text;
    frame(st.t);
  };
  const still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  st.hold = false;
  const loop = (now) => { if (!svg.isConnected || st.hold) { st.raf = 0; return; } st.t = now / 1000; frame(st.t); st.raf = requestAnimationFrame(loop); };
  window.__cmon = { tick: (t) => { st.hold = true; st.t = t; frame(t); }, state: st };   // tick: show one moment and stay there (tests)
  const seg = (label, attr, list, cur, pick) => h('div', { class: 'seg', role: 'radiogroup', 'aria-label': label }, list.map(x => h('button', { type: 'button', class: 'ch', role: 'radio', 'aria-checked': String(x[0] === cur()), [attr]: String(x[0]), text: x[1], onclick: (e) => { pick(x[0]); e.currentTarget.parentNode.querySelectorAll('.ch').forEach(b => b.setAttribute('aria-checked', String(b === e.currentTarget))); sync(); } })));
  const controls = h('div', { class: 'cm-col' }, [
    h('p', { class: 'cm-lab', text: 'The clamp' }), seg('The clamp', 'data-cf-clamp', [[true, 'On: artery held'], [false, 'Off: cuff fixed']], () => st.clamp, (v) => { st.clamp = v; }),
    h('p', { class: 'cm-lab', text: 'The finger' }), seg('The finger', 'data-cf-perf', CM.PERFUSION.map(p => [p.id, p.label]), () => st.perf, (v) => { st.perf = v; }), read,
    h('p', { class: 'cm-lab', text: 'Hand height' }), cmSlider('Finger relative to the heart', 'data-cf-height', -40, 40, 5, st.cm, (v) => (v === 0 ? 'level' : Math.abs(v) + ' cm ' + (v > 0 ? 'below' : 'above')), (v) => { st.cm = v; sync(); }),
    h('span', { class: 'chk-inline' }, [(() => { const id = uid('cm'); const c = h('input', { type: 'checkbox', id: id, checked: st.hrs, 'data-cf-hrs': '1', onchange: (e) => { st.hrs = e.target.checked; sync(); } }); return h('span', { class: 'chk-inline' }, [c, h('label', { for: id, text: 'Heart reference sensor on' })]); })()]), hv]);
  sync();
  if (!still) requestAnimationFrame((now) => { if (svg.isConnected && !st.raf) st.raf = requestAnimationFrame(loop); });
  return h('figure', { class: 'an-fig cm-fig', 'data-cf': '1' }, [h('div', { class: 'cm-two' }, [h('div', { class: 'cm-col' }, [svg]), controls]),
    h('figcaption', { class: 'fine', text: 'A drawing of the principle. The staircase is the Physiocal calibration: the cuff lets go for a few beats, finds the unloaded size of the artery again, and resumes.' })]);
}

/* -------------------------------------------------------------------- transpulmonary thermodilution */
function cmonTptdFig() {
  const st = CMS.td; if (!st.s) st.s = Object.assign({}, CM.TD_STATES[0].s);
  const W = 360, H = 200, x0 = 38, x1 = 352, y0 = 14, y1 = 164;
  const svg = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'cm-svg', role: 'img', 'aria-label': 'The thermodilution curve recorded in the femoral artery' });
  const axis = sv('g', {}), curve = sv('path', { class: 'cm-td' }), fill = sv('path', { class: 'cm-td-fill' }), mttL = sv('line', { class: 'cm-mark' }), dstL = sv('line', { class: 'cm-mark2' });
  const mttT = cmSvgText(0, 0, '', 'cm-tx b', 'middle'), dstT = cmSvgText(0, 0, '', 'cm-tx b');
  [axis, fill, curve, mttL, dstL, mttT, dstT].forEach(el => svg.appendChild(el));
  const sums = h('div', { class: 'cm-sums', 'data-ct-sums': '1' }), table = h('div', { class: 'cm-tdt', 'data-ct-table': '1' }), read = h('div', { class: 'cm-out', 'data-ct-read': '1', 'aria-live': 'polite' });
  const sliders = h('div', { class: 'cm-ctl' });
  const draw = () => {
    const m = CM.tptdFrom(st.s), o = CM.tptd(m), tmax = Math.max(60, Math.ceil(m.mtt * 2.4 / 30) * 30), c = CM.tdCurve(m.co, m.mtt, m.dst, { dur: tmax }), ymax = 0.36;
    const X = (t) => x0 + t / tmax * (x1 - x0), Y = (v) => y1 - Math.min(ymax, v) / ymax * (y1 - y0);
    axis.textContent = '';
    for (let t = 0; t <= tmax; t += tmax > 120 ? 60 : 30) { axis.appendChild(sv('line', { class: 'cm-grid', x1: X(t), x2: X(t), y1: y0, y2: y1 })); axis.appendChild(cmSvgText(X(t), y1 + 13, t + ' s', 'cm-ax', t >= tmax ? 'end' : t === 0 ? 'start' : 'middle')); }
    [0.1, 0.2, 0.3].forEach(v => { axis.appendChild(sv('line', { class: 'cm-grid', x1: x0, x2: x1, y1: Y(v), y2: Y(v) })); axis.appendChild(cmSvgText(x0 - 4, Y(v) + 3.5, v.toFixed(1), 'cm-ax', 'end')); });
    axis.appendChild(cmSvgText(x0, H - 6, 'Fall in arterial blood temperature, °C, after 15 mL of cold saline', 'cm-ax'));
    let d = ''; c.pts.forEach((p, i) => { if (i % 3 === 0) d += (d ? 'L' : 'M') + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1); });
    curve.setAttribute('d', d); fill.setAttribute('d', d + 'L' + X(tmax).toFixed(1) + ' ' + y1 + 'L' + x0 + ' ' + y1 + 'Z');
    mttL.setAttribute('x1', X(m.mtt)); mttL.setAttribute('x2', X(m.mtt)); mttL.setAttribute('y1', y0 + 12); mttL.setAttribute('y2', y1);
    mttT.setAttribute('x', Math.min(x1 - 40, Math.max(x0 + 40, X(m.mtt)))); mttT.setAttribute('y', y0 + 8); mttT.textContent = 'mean transit ' + m.mtt.toFixed(1) + ' s';
    /* the downslope time, drawn as the stretch over which the curve falls from 85% to 85%/e of its peak */
    const tA = c.pts.filter(p => p[0] > c.tpeak && p[1] <= c.peak * 0.85)[0], tB = tA ? tA[0] + m.dst : 0;
    if (tA) { const yA = Y(c.peak * 0.85), yB = Y(c.peak * 0.85 / Math.E); dstL.setAttribute('x1', X(tA[0])); dstL.setAttribute('y1', yA); dstL.setAttribute('x2', X(Math.min(tmax, tB))); dstL.setAttribute('y2', yB);
      dstT.setAttribute('x', Math.min(x1 - 96, X(Math.min(tmax, tB)) + 5)); dstT.setAttribute('y', Math.min(y1 - 6, (yA + yB) / 2 + 12)); dstT.textContent = 'downslope ' + m.dst.toFixed(1) + ' s'; }
    const f0 = (v) => v.toFixed(0), line = (k, a, b) => h('p', { 'data-ct-sum': k }, [h('b', { text: a }), ' ' + b]);
    evFill(sums, [
      line('co', 'Output', '= bolus ÷ area under the curve = ' + o.co.toFixed(1) + ' L/min'),
      line('ittv', 'Everything the cold passed through', '= output × mean transit = ' + f0(o.ittv) + ' mL'),
      line('ptv', 'The lungs (blood + water)', '= output × downslope = ' + f0(o.ptv) + ' mL'),
      line('gedv', 'The four chambers (GEDV)', '= ' + f0(o.ittv) + ' − ' + f0(o.ptv) + ' = ' + f0(o.gedv) + ' mL'),
      line('evlw', 'Lung water (EVLW)', '= ' + f0(o.ittv) + ' − 1.25 × ' + f0(o.gedv) + ' = ' + f0(o.evlw) + ' mL')]);
    const N = CM.NORMS, row = (k, name, v, dp, unit) => { const r = N[k], lo = v < r[0], hi = v > r[1]; return h('div', { class: 'cm-tdr' + (lo || hi ? ' off' : ''), 'data-ct-out': k, 'data-v': v.toFixed(dp) }, [h('span', { text: name }), h('b', { text: v.toFixed(dp) + (lo ? ' ↓' : hi ? ' ↑' : '') }), h('i', { text: r[0] + '–' + r[1] + ' ' + unit })]); };
    evFill(table, [row('ci', 'CI', o.ci, 1, 'L/min/m²'), row('gedi', 'GEDI', o.gedi, 0, 'mL/m²'), row('elwi', 'ELWI', o.elwi, 1, 'mL/kg'), row('pvpi', 'PVPI', o.pvpi, 1, ''), row('cfi', 'CFI', o.cfi, 1, '/min'), row('gef', 'GEF', o.gef, 0, '%')]);
    evFill(read, CM.tptdRead(o).map(r => cmVerdict(r.cls, r.head, r.text, 'data-ct-say')));
  };
  const build = () => { evFill(sliders, [
    cmSlider('Cardiac index', 'data-ct-ci', 1.5, 6, 0.1, st.s.ci, (v) => v.toFixed(1) + ' L/min/m²', (v) => { st.s.ci = v; draw(); }),
    cmSlider('Blood in the heart (GEDI)', 'data-ct-gedi', 450, 1100, 10, st.s.gedi, (v) => v + ' mL/m²', (v) => { st.s.gedi = v; draw(); }),
    cmSlider('Lung water (ELWI)', 'data-ct-elwi', 3, 25, 0.5, st.s.elwi, (v) => v.toFixed(1) + ' mL/kg', (v) => { st.s.elwi = v; draw(); })]); };
  const states = h('div', { class: 'seg', role: 'radiogroup', 'aria-label': 'The patient' }, CM.TD_STATES.map(S => h('button', { type: 'button', class: 'ch', role: 'radio', 'aria-checked': String(S.id === st.id), 'data-ct-state': S.id, text: S.label,
    onclick: (e) => { st.id = S.id; st.s = Object.assign({}, S.s); e.currentTarget.parentNode.querySelectorAll('.ch').forEach(b => b.setAttribute('aria-checked', String(b === e.currentTarget))); build(); draw(); } })));
  build(); draw();
  return h('figure', { class: 'an-fig cm-fig', 'data-ct': '1' }, [h('p', { class: 'cm-lab', text: 'The patient' }), states,
    h('div', { class: 'cm-two' }, [h('div', { class: 'cm-col' }, [svg, sliders]), h('div', { class: 'cm-col' }, [sums, table, read])]),
    h('figcaption', { class: 'fine', text: 'An 80 kg, 175 cm man. Wet lungs stretch the downslope; a full heart stretches the transit; a high output shortens both and flattens the curve.' })]);
}

function cmonWidget(kind) {
  if (kind === 'cmonpick') return cmonPickFig();
  if (kind === 'cmoncontour') return cmonContourFig();
  if (kind === 'cmonsvv') return cmonSvvFig();
  if (kind === 'cmonsphere') return cmonSphereFig();
  if (kind === 'cmoncuff') return cmonCuffFig();
  if (kind === 'cmontptd') return cmonTptdFig();
  return null;
}
