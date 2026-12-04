/* ========================================================================== Learn: rapid sequence intubation
   The interface for src/rsi.js and rsi2.js: twelve small tools, one or two to a page. The sequence as a timeline, the MACOCHA
   score, the four physiological checks, a curve of desaturation during apnoea, pickers for the induction agents and paralytics,
   a timing chart of sleep against paralysis, a dose table by weight, the four laryngoscopic views, capnography traces, a stepper
   through the failed-airway plan, a chooser of special situations and the trials with their results as bars.
   Choices live in memory for the session; nothing typed here is stored. */
const RK = window.PFT_RSI;
const RS = { step: 'decide', mac: {}, phys: { spo2: '', sbp: '', hr: '', ph: '', pf: false, pressor: false, rv: false }, desat: Object.assign({ preset: 'ill' }, RK.DESAT_PRESETS[1]),
  agent: { ind: 'eto', nmb: 'roc' }, kin: { ind: 'eto', nmb: 'roc' }, dose: { kg: '', cm: '', sex: 'm', shock: false, ketConc: 50 }, capno: 'trachea', plan: { at: 'A', n: 0, done: false }, sit: 'shock', trial: 'all' };
const rsFig = (attr, kids, cls) => h('figure', { class: 'an-fig pr-fig rs-fig' + (cls ? ' ' + cls : ''), [attr]: '1' }, kids);
const rsList = (a, tag) => h(tag || 'ul', {}, a.map(x => h('li', { text: x })));
const rsSub = (title, a, cls) => (a && a.length ? h('div', { class: 'pr-sub ' + (cls || '') }, [h('h5', { text: title }), rsList(a)]) : null);
function rsSeg(label, attr, opts, cur, pick) {   // a one-of-many control: opts is [[id, text], …]
  return h('div', { class: 'seg rs-seg', role: 'radiogroup', 'aria-label': label }, opts.map(o => h('button', { type: 'button', class: 'ch', role: 'radio', 'aria-checked': String(o[0] === cur), [attr]: String(o[0]), text: o[1],
    onclick: (e) => { e.currentTarget.parentNode.querySelectorAll('.ch').forEach(b => b.setAttribute('aria-checked', String(b === e.currentTarget))); pick(o[0]); } })));
}
function rsInput(label, attr, val, unit, ph, onin) { const id = uid('rs');
  return h('div', { class: 'pr-lido-in rs-in' }, [h('label', { for: id, text: label }), h('input', { type: 'text', inputmode: 'decimal', id: id, value: val, placeholder: ph || '', [attr]: '1', autocomplete: 'off', oninput: (e) => onin(e.target.value) }), unit ? h('span', { text: unit }) : null]); }
const rsEl = (p, tag, attrs, text) => { const e = sv(tag, attrs || {}); if (text !== undefined) e.textContent = text; p.appendChild(e); return e; };
const rsMin = (s) => (s === null ? 'over 10 min' : s < 60 ? s + ' s' : Math.floor(s / 60) + ' min' + (s % 60 ? ' ' + (s % 60) + ' s' : ''));

/* -------------------------------------------------------------------- the sequence */
function rsiTimeFig() {
  const L = RK.TIMELINE, panel = h('div', { class: 'rs-panel', 'data-rs-panel': '1', 'aria-live': 'polite' }), track = h('div', { class: 'rs-track', role: 'tablist', 'aria-label': 'The sequence' });
  const draw = () => { const i = Math.max(0, L.findIndex(x => x.id === RS.step)), s = L[i];
    track.querySelectorAll('.rs-stop').forEach((b, j) => { b.setAttribute('aria-selected', String(j === i)); b.classList.toggle('past', j < i); });
    const cur = track.querySelector('.rs-stop[aria-selected="true"]'); if (cur && track.scrollWidth > track.clientWidth) track.scrollLeft = cur.offsetLeft - (track.clientWidth - cur.offsetWidth) / 2;   // keep the chosen stop in the middle
    panel.setAttribute('data-rs-step', s.id);
    evFill(panel, [h('div', { class: 'rs-panel-h' }, [h('span', { class: 'rs-at', text: s.at }), h('h4', { text: s.name }), h('span', { class: 'rs-count', text: (i + 1) + ' of ' + L.length })]),
      h('p', { class: 'rs-aim', text: s.aim }), rsList(s.todo), h('p', { class: 'rs-trap' }, [h('b', { text: 'The trap. ' }), s.trap]),
      h('div', { class: 'rs-nav' }, [h('button', { type: 'button', class: 'btn sm quiet', 'data-rs-prev': '1', disabled: i === 0 ? '' : null, text: '‹ Back', onclick: () => { RS.step = L[i - 1].id; draw(); } }),
        h('button', { type: 'button', class: 'btn sm', 'data-rs-next': '1', disabled: i === L.length - 1 ? '' : null, text: 'Next ›', onclick: () => { RS.step = L[i + 1].id; draw(); } })])]); };
  L.forEach(s => track.appendChild(h('button', { type: 'button', class: 'rs-stop', role: 'tab', 'data-rs-stop': s.id, onclick: () => { RS.step = s.id; draw(); } }, [h('i', {}), h('span', { class: 'rs-at', text: s.at }), h('span', { class: 'rs-nm', text: s.name })])));
  draw(); requestAnimationFrame(draw);   // once more when laid out, so the track can centre the chosen stop
  return rsFig('data-rs-time', [track, panel]);
}

/* -------------------------------------------------------------------- MACOCHA */
function rsiMacFig() {
  const out = h('div', { class: 'rs-out', 'data-rs-mac-out': '1', 'aria-live': 'polite' }), groups = ['Patient', 'Illness', 'Operator'];
  const draw = () => { const m = RK.macocha(RS.mac); out.setAttribute('data-score', String(m.score));
    evFill(out, [h('div', { class: 'rs-score' }, [h('b', { text: String(m.score) }), h('span', { text: 'of 12' })]),
      cmVerdict(m.hard ? 'v2' : 'v0', m.hard ? 'Expect a difficult intubation' : 'No anatomical warning', m.hard ? 'Three or more. Most experienced operator, video laryngoscope and bougie in hand, supraglottic airway and scalpel open, and consider keeping the patient breathing.' : 'Under three. The score looks only at the view; check the physiology below before you relax.', 'data-rs-mac-verdict')]); };
  const body = groups.map(g => h('div', { class: 'rs-tg-row' }, [h('span', { class: 'rs-tg-h', text: g })].concat(RK.MACOCHA.filter(m => m.group === g).map(m => cmToggle('data-rs-mac', m.id, m.label + '  +' + m.pts, RS.mac[m.id], (on) => { RS.mac[m.id] = on; draw(); })))));
  const clear = h('button', { type: 'button', class: 'btn sm quiet', 'data-rs-mac-clear': '1', text: 'Clear', onclick: (e) => { RS.mac = {}; e.currentTarget.closest('figure').querySelectorAll('[data-rs-mac]').forEach(b => b.setAttribute('aria-pressed', 'false')); draw(); } });
  draw();
  return rsFig('data-rs-mac-fig', [h('div', { class: 'rs-tg' }, body), h('div', { class: 'rs-row' }, [out, clear])]);
}

/* -------------------------------------------------------------------- the physiologically difficult airway */
function rsiPhysFig() {
  const P = RS.phys, out = h('div', { class: 'rs-phys', 'data-rs-phys-out': '1', 'aria-live': 'polite' });
  const draw = () => { const r = RK.phys(P); out.setAttribute('data-flags', r.flags.join(','));
    const si = isFinite(r.si) ? h('p', { class: 'rs-si' + (r.siHigh ? ' hi' : ''), 'data-rs-si': r.si.toFixed(2) }, [h('b', { text: 'Shock index ' + r.si.toFixed(2) + '. ' }), r.siArrest ? 'Above 0.9: the range linked to arrest around intubation.' : r.siHigh ? 'Above 0.8: expect hypotension after induction.' : 'Not raised.']) : null;
    evFill(out, [si].concat(RK.PHYS.map(x => { const on = r.flags.indexOf(x.id) >= 0;
      return h('section', { class: 'pr-card rs-ph' + (on ? ' on' : ''), 'data-rs-pcard': x.id, 'data-on': String(on) }, [h('h4', {}, [h('span', { text: x.name }), h('span', { class: 'rs-flag', text: on ? 'applies' : 'not flagged' })]), h('p', { class: 'rs-test', text: x.test }), on ? h('p', { text: x.why }) : null, on ? rsList(x.act) : null]); }))); };
  const inp = (label, key, unit, ph) => rsInput(label, 'data-rs-' + key, P[key], unit, ph, (v) => { P[key] = v; draw(); });
  const tg = (key, label) => cmToggle('data-rs-ptg', key, label, P[key], (on) => { P[key] = on; draw(); });
  const fig = rsFig('data-rs-phys-fig', [h('div', { class: 'rs-ins' }, [inp('Saturation', 'spo2', '%', '91'), inp('Systolic', 'sbp', 'mm Hg', '95'), inp('Heart rate', 'hr', '/min', '118'), inp('pH', 'ph', '', '7.25')]),
    h('div', { class: 'rs-tg-row' }, [tg('pf', 'PaO2/FiO2 under 150'), tg('pressor', 'Vasopressor running'), tg('rv', 'Right ventricle failing')]),
    h('div', { class: 'rs-row' }, [h('button', { type: 'button', class: 'btn sm quiet', 'data-rs-phys-ex': '1', text: 'Example: septic shock with pneumonia', onclick: () => { Object.assign(P, { spo2: '89', sbp: '86', hr: '124', ph: '7.18', pf: true, pressor: true, rv: false }); sync(); } }),
      h('button', { type: 'button', class: 'btn sm quiet', 'data-rs-phys-clear': '1', text: 'Clear', onclick: () => { Object.assign(P, { spo2: '', sbp: '', hr: '', ph: '', pf: false, pressor: false, rv: false }); sync(); } })]), out]);
  const sync = () => { ['spo2', 'sbp', 'hr', 'ph'].forEach(k => { fig.querySelector('[data-rs-' + k + ']').value = P[k]; }); fig.querySelectorAll('[data-rs-ptg]').forEach(b => b.setAttribute('aria-pressed', String(!!P[b.getAttribute('data-rs-ptg')]))); draw(); };
  draw(); return fig;
}

/* -------------------------------------------------------------------- desaturation during apnoea */
function rsiDesatFig() {
  const D = RS.desat, W = 340, H = 196, x0 = 34, x1 = 330, y0 = 12, y1 = 164, X = (t) => x0 + (x1 - x0) * t / 600, Y = (s) => y1 - (y1 - y0) * (Math.max(50, Math.min(100, s)) - 50) / 50;
  const svg = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'rs-svg', role: 'img', 'aria-label': 'Arterial saturation against minutes of apnoea' }), tiles = h('div', { class: 'pr-nums rs-tiles', 'data-rs-desat-out': '1' }), sl = h('div', { class: 'rs-sliders' });
  const path = (pts) => pts.filter(p => p.sa >= 49).map((p, i) => (i ? 'L' : 'M') + X(p.t).toFixed(1) + ' ' + Y(p.sa).toFixed(1)).join(' ');
  let res = null;
  const draw = () => { res = RK.desat(D); const air = RK.desat(Object.assign({}, D, { eto2: 14 })); svg.textContent = '';
    [100, 90, 80, 70, 60, 50].forEach(v => { rsEl(svg, 'line', { x1: x0, y1: Y(v), x2: x1, y2: Y(v), class: v === 90 ? 'rs-thr' : 'cm-grid' }); rsEl(svg, 'text', { x: x0 - 5, y: Y(v) + 3, class: 'cm-ax', 'text-anchor': 'end' }, v + '%'); });
    [0, 2, 4, 6, 8, 10].forEach(m => rsEl(svg, 'text', { x: X(m * 60), y: y1 + 13, class: 'cm-ax', 'text-anchor': 'middle' }, String(m)));
    rsEl(svg, 'text', { x: (x0 + x1) / 2, y: H - 4, class: 'cm-ax', 'text-anchor': 'middle' }, 'minutes after breathing stops');
    rsEl(svg, 'path', { d: path(air.pts), class: 'rs-line air', 'data-rs-air': '1' }); rsEl(svg, 'path', { d: path(res.pts), class: 'rs-line', 'data-rs-curve': '1' });
    const airEnd = air.pts.filter(p => p.sa >= 62).pop(), end = res.pts.filter(p => p.sa >= 74).pop();
    if (airEnd) rsEl(svg, 'text', { x: Math.min(x1 - 2, X(airEnd.t) + 5), y: Y(62) + 12, class: 'cm-tx', 'text-anchor': X(airEnd.t) > 230 ? 'end' : 'start' }, 'room air');
    if (end && Math.abs(D.eto2 - 14) > 3) rsEl(svg, 'text', { x: Math.min(x1 - 2, X(end.t) + 6), y: Y(76), class: 'cm-tx b', 'text-anchor': X(end.t) > 230 ? 'end' : 'start' }, 'preoxygenated');
    if (res.t90 !== null && res.t90 > 0) { rsEl(svg, 'line', { x1: X(res.t90), y1: Y(90), x2: X(res.t90), y2: y1, class: 'rs-drop' }); rsEl(svg, 'circle', { cx: X(res.t90), cy: Y(90), r: 4, class: 'rs-dot' }); }
    const cross = rsEl(svg, 'g', { class: 'rs-cross', 'data-rs-cross': '1', visibility: 'hidden' }), cl = rsEl(cross, 'line', { y1: y0, y2: y1 }), cd = rsEl(cross, 'circle', { r: 3.5 }), ct = rsEl(cross, 'text', { y: y0 + 9, class: 'cm-tx b' });
    svg.onpointermove = (e) => { const b = svg.getBoundingClientRect(), t = Math.max(0, Math.min(600, ((e.clientX - b.left) / b.width * W - x0) / (x1 - x0) * 600)), p = res.pts[Math.round(t / 5)];
      cross.setAttribute('visibility', 'visible'); cl.setAttribute('x1', X(p.t)); cl.setAttribute('x2', X(p.t)); cd.setAttribute('cx', X(p.t)); cd.setAttribute('cy', Y(p.sa)); ct.setAttribute('x', X(p.t) > 220 ? X(p.t) - 6 : X(p.t) + 6); ct.setAttribute('text-anchor', X(p.t) > 220 ? 'end' : 'start'); ct.textContent = rsMin(p.t) + ': ' + (p.sa < 50 ? 'under 50' : p.sa.toFixed(0)) + '%'; };
    svg.onpointerleave = () => cross.setAttribute('visibility', 'hidden');
    const tile = (k, v, a) => h('span', { class: 'pr-num', [a]: v }, [h('i', { text: k }), h('b', { text: v })]);
    tiles.setAttribute('data-t90', String(res.t90)); tiles.setAttribute('data-air', String(air.t90));
    evFill(tiles, [tile('Safe apnoea time, to 90%', res.t90 === 0 ? 'none: under 90% at the start' : rsMin(res.t90), 'data-rs-t90'), tile('Then 90% to 70% in', res.cliff === null ? 'beyond the chart' : rsMin(res.cliff), 'data-rs-cliff'),
      tile('Without preoxygenation', air.t90 === 0 ? 'none' : rsMin(air.t90), 'data-rs-airt'), tile('Oxygen in the lung at induction', (res.store / 1000).toFixed(1) + ' L', 'data-rs-store')]); };
  const mk = () => { evFill(sl, [cmSlider('End-tidal oxygen after preoxygenation', 'data-rs-eto2', 14, 95, 1, D.eto2, v => (v <= 15 ? 'room air' : v + '%'), v => { D.eto2 = v; D.preset = ''; draw(); }),
    cmSlider('Lung volume at the end of a breath (FRC)', 'data-rs-frc', 0.8, 3, 0.05, D.frc, v => v.toFixed(2) + ' L', v => { D.frc = v; D.preset = ''; draw(); }),
    cmSlider('Oxygen consumption', 'data-rs-vo2', 180, 450, 5, D.vo2, v => v + ' mL/min', v => { D.vo2 = v; D.preset = ''; draw(); }),
    cmSlider('Shunt', 'data-rs-shunt', 0, 50, 1, D.shunt, v => v + '%', v => { D.shunt = v; D.preset = ''; draw(); })]); };
  const seg = rsSeg('Patient', 'data-rs-preset', RK.DESAT_PRESETS.map(p => [p.id, p.name]), D.preset, (id) => { Object.assign(D, RK.DESAT_PRESETS.filter(p => p.id === id)[0], { preset: id }); mk(); draw(); });
  mk(); draw();
  return rsFig('data-rs-desat', [seg, h('div', { class: 'pr-two' }, [h('div', { class: 'rs-chart' }, [svg]), sl]), tiles,
    h('p', { class: 'pr-cap', text: 'A teaching model: one bag of oxygen, a fixed rate of use, a fixed shunt. It reproduces the textbook figures (about eight minutes for a healthy adult, five when moderately ill, three in obesity) but it is not a prediction for a patient.' })]);
}

/* -------------------------------------------------------------------- induction agents and paralytics */
function rsiAgentFig(mode) {
  const list = RK.AGENTS[mode] || [], out = h('div', { class: 'pr-ap-out rs-agent', 'data-rs-agent-out': mode, 'aria-live': 'polite' });
  const draw = () => { const a = list.filter(x => x.id === RS.agent[mode])[0] || list[0], d = RK.drug(a.id); out.setAttribute('data-rs-agent-on', a.id);
    evFill(out, [h('h4', { text: a.name }), h('div', { class: 'pr-nums' }, [h('span', { class: 'pr-num' }, [h('i', { text: 'Dose' }), h('b', { text: a.dose })]), h('span', { class: 'pr-num' }, [h('i', { text: 'Works in' }), h('b', { text: d.onset[0] + '–' + d.onset[1] + ' s' })]),
      h('span', { class: 'pr-num' }, [h('i', { text: 'Lasts' }), h('b', { text: d.dur[0] + '–' + d.dur[1] + ' min' })]), h('span', { class: 'pr-num' }, [h('i', { text: 'Blood pressure' }), h('b', { text: a.pressure })])]),
      h('p', { class: 'pr-where' }, [h('b', { text: 'Choose it for: ' }), a.pick]), rsSub('How it works', a.how), h('div', { class: 'pr-pc' }, [rsSub('For', a.good, 'good'), rsSub('Against', a.bad, 'bad')]), h('p', { class: 'rs-note', text: a.note })]); };
  draw();
  return rsFig('data-rs-agent', [rsSeg(mode === 'ind' ? 'Induction agent' : 'Paralytic', 'data-rs-agent-btn', list.map(a => [a.id, a.name]), RS.agent[mode], (id) => { RS.agent[mode] = id; draw(); }), out]);
}

/* -------------------------------------------------------------------- asleep against paralysed */
function rsiKinFig() {
  const W = 340, H = 132, x0 = 74, x1 = 330, X = (m) => x0 + (x1 - x0) * m / 75, svg = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'rs-svg', role: 'img', 'aria-label': 'How long the induction agent and the paralytic each last' }), out = h('div', { 'data-rs-kin-out': '1', 'aria-live': 'polite' });
  const draw = () => { const a = RK.drug(RS.kin.ind), b = RK.drug(RS.kin.nmb), g = RK.gap(a.id, b.id); svg.textContent = '';
    [0, 15, 30, 45, 60, 75].forEach(m => { rsEl(svg, 'line', { x1: X(m), y1: 14, x2: X(m), y2: 100, class: 'cm-grid' }); rsEl(svg, 'text', { x: X(m), y: 113, class: 'cm-ax', 'text-anchor': 'middle' }, String(m)); });
    rsEl(svg, 'text', { x: (x0 + x1) / 2, y: 127, class: 'cm-ax', 'text-anchor': 'middle' }, 'minutes after the drugs');
    if (g.exposed) rsEl(svg, 'rect', { x: X(g.from), y: 14, width: X(g.to) - X(g.from), height: 86, class: 'rs-gap', 'data-rs-gap': String(g.gap) });
    const bar = (y, d, cls, label) => { rsEl(svg, 'rect', { x: X(0), y: y, width: X(d.dur[1]) - X(0), height: 18, rx: 4, class: 'rs-bar soft ' + cls }); rsEl(svg, 'rect', { x: X(0), y: y, width: X(d.dur[0]) - X(0), height: 18, rx: 4, class: 'rs-bar ' + cls });
      rsEl(svg, 'text', { x: x0 - 6, y: y + 8, class: 'cm-tx b', 'text-anchor': 'end' }, label); rsEl(svg, 'text', { x: x0 - 6, y: y + 19, class: 'cm-ax', 'text-anchor': 'end' }, d.name.toLowerCase()); const far = X(d.dur[1]) > 250; rsEl(svg, 'text', { x: far ? X(d.dur[1]) : X(d.dur[1]) + 5, y: far ? y - 4 : y + 13, class: 'cm-tx', 'text-anchor': far ? 'end' : 'start' }, d.dur[0] + '–' + d.dur[1] + ' min'); };
    bar(26, a, 'sleep', 'Asleep'); bar(64, b, 'block', 'Paralysed');
    evFill(out, [cmVerdict(g.exposed ? 'v1' : 'v0', g.exposed ? 'Up to ' + g.gap + ' minutes paralysed after the sleep has worn off' : 'The paralysis is gone before the sleep is', g.exposed ? 'From about ' + g.from + ' minutes the induction agent may have gone while ' + b.name.toLowerCase() + ' has up to ' + (g.to - g.from) + ' more to run. Start an analgesic and a sedative as soon as the tube is secured.' : 'Succinylcholine wears off in ten minutes. The patient will move, cough and bite when it does, so sedation is still needed at once.', 'data-rs-kin-verdict')]); };
  draw();
  return rsFig('data-rs-kin', [h('div', { class: 'rs-row' }, [rsSeg('Induction agent', 'data-rs-kin-ind', RK.AGENTS.ind.map(a => [a.id, a.name]), RS.kin.ind, (id) => { RS.kin.ind = id; draw(); }), rsSeg('Paralytic', 'data-rs-kin-nmb', RK.AGENTS.nmb.map(a => [a.id, a.name]), RS.kin.nmb, (id) => { RS.kin.nmb = id; draw(); })]), h('div', { class: 'rs-chart wide' }, [svg]), out]);
}

/* -------------------------------------------------------------------- doses by weight */
function rsiDoseFig() {
  const D = RS.dose, out = h('div', { class: 'rs-dose-out', 'data-rs-dose-out': '1', 'aria-live': 'polite' });
  const draw = () => {
    if (String(D.kg).trim() === '' || String(D.cm).trim() === '') { out.setAttribute('data-state', 'empty'); evFill(out, [h('p', { class: 'fine', text: 'Type a weight and a height for the doses.' })]); return; }
    const W = RK.weights(D.kg, D.cm, D.sex);
    if (W.error) { out.setAttribute('data-state', 'error'); evFill(out, [h('p', { class: 'pr-err', 'data-rs-dose-err': '1', text: W.error })]); return; }
    const rows = RK.doses(W, { shock: D.shock, ketConc: D.ketConc }), t = RK.tube(W), kind = { ind: 'Induction: one of', nmb: 'Paralytic: one of', rev: 'Within reach', adj: 'Optional' }; let last = '';
    const fmt = (d) => (d.lo === d.hi ? d.lo : d.lo + '–' + d.hi) + ' ' + d.unit, ml = (d) => (d.mlLo === d.mlHi ? d.mlLo : d.mlLo + '–' + d.mlHi) + ' mL';
    out.setAttribute('data-state', 'ok');
    evFill(out, [h('p', { class: 'rs-wts', 'data-rs-wts': W.ibw.toFixed(1) }, ['Actual ', h('b', { text: W.tbw + ' kg' }), ' · ideal ', h('b', { text: W.ibw.toFixed(0) + ' kg' }), ' · adjusted ', h('b', { text: W.adj.toFixed(0) + ' kg' }), ' · BMI ', h('b', { text: W.bmi.toFixed(0) }), D.shock ? ' · doses for shock' : '']),
      h('div', { class: 'rs-drugs', role: 'table', 'aria-label': 'Doses for this patient' }, rows.reduce((acc, d) => { const k = RK.drug(d.id).kind; if (k !== last) { acc.push(h('div', { class: 'rs-kind', role: 'row', text: kind[k] })); last = k; }
        acc.push(h('div', { class: 'rs-drow', role: 'row', 'data-rs-drug': d.id, 'data-lo': String(d.lo), 'data-hi': String(d.hi), 'data-ml': String(d.mlHi), 'data-basis': d.basis }, [
          h('span', { class: 'rs-d-n', role: 'cell' }, [h('span', { text: d.name }), h('small', { text: (d.perKg[0] === d.perKg[1] ? d.perKg[0] : d.perKg[0] + '–' + d.perKg[1]) + ' ' + d.unit + '/kg · ' + d.basis + ' weight, ' + d.kg.toFixed(0) + ' kg' })]),
          h('b', { class: 'rs-d-mg', role: 'cell', text: fmt(d) }), h('span', { class: 'rs-d-ml', role: 'cell' }, [h('span', { text: ml(d) }), h('small', { text: 'of ' + d.conc + ' ' + d.unit + '/mL' })])])); return acc; }, [])),
      h('div', { class: 'pr-nums' }, [h('span', { class: 'pr-num', 'data-rs-tube': t.size }, [h('i', { text: 'Tube' }), h('b', { text: t.size + ', and a size smaller' })]), h('span', { class: 'pr-num' }, [h('i', { text: 'Depth at the teeth' }), h('b', { text: 'about ' + t.depth + ' cm' })]),
        h('span', { class: 'pr-num', 'data-rs-vt': t.vtLo + '-' + t.vtHi }, [h('i', { text: 'First tidal volume, 6–8 mL/kg predicted' }), h('b', { text: t.vtLo + '–' + t.vtHi + ' mL' })]), h('span', { class: 'pr-num' }, [h('i', { text: 'Push-dose pressor' }), h('b', { text: 'phenylephrine 50–200 mcg' })])]),
      D.shock ? h('p', { class: 'fine', text: 'In shock the induction doses shown are about half the usual: common practice, not trial evidence. The paralytic is given in full, and takes longer to work.' }) : null]);
  };
  draw();
  return rsFig('data-rs-dose', [h('div', { class: 'rs-ins' }, [rsInput('Weight', 'data-rs-kg', D.kg, 'kg', '80', v => { D.kg = v; draw(); }), rsInput('Height', 'data-rs-cm', D.cm, 'cm', '175', v => { D.cm = v; draw(); })]),
    h('div', { class: 'rs-row' }, [rsSeg('Sex, for ideal weight', 'data-rs-sex', [['m', 'Male'], ['f', 'Female']], D.sex, (v) => { D.sex = v; draw(); }), cmToggle('data-rs-shock', '1', 'In shock', D.shock, (on) => { D.shock = on; draw(); }),
      h('span', { class: 'rs-lab', text: 'Ketamine vial' }), rsSeg('Ketamine vial strength', 'data-rs-ket', [[10, '10 mg/mL'], [50, '50 mg/mL'], [100, '100 mg/mL']], D.ketConc, (v) => { D.ketConc = v; draw(); })]), out]);
}

/* -------------------------------------------------------------------- the view at laryngoscopy */
function rsiGradesFig() {
  const view = (g) => { const s = sv('svg', { viewBox: '0 0 100 100', class: 'rs-view', role: 'img', 'aria-label': 'Grade ' + g.g + ': ' + g.name });
    rsEl(s, 'circle', { cx: 50, cy: 50, r: 46, class: 'rs-v-bg' });
    if (g.g === '4') { rsEl(s, 'path', { d: 'M10 62 C 30 44 70 44 90 62 L 90 90 L 10 90 Z', class: 'rs-v-tongue' }); }
    else { if (g.g === '1') { rsEl(s, 'path', { d: 'M50 30 L37 68 L63 68 Z', class: 'rs-v-glottis' }); rsEl(s, 'path', { d: 'M50 30 L37 68 M50 30 L63 68', class: 'rs-v-cord' }); }
      if (g.g === '1' || g.g === '2') { if (g.g === '2') rsEl(s, 'path', { d: 'M44 56 L38 68 L62 68 L56 56 Z', class: 'rs-v-glottis' }); rsEl(s, 'ellipse', { cx: 40, cy: 72, rx: 7, ry: 5, class: 'rs-v-ary' }); rsEl(s, 'ellipse', { cx: 60, cy: 72, rx: 7, ry: 5, class: 'rs-v-ary' }); }
      rsEl(s, 'path', { d: g.g === '1' ? 'M22 30 C 36 14 64 14 78 30 C 64 26 36 26 22 30 Z' : g.g === '2' ? 'M20 56 C 34 30 66 30 80 56 C 64 48 36 48 20 56 Z' : 'M16 74 C 30 34 70 34 84 74 C 66 62 34 62 16 74 Z', class: 'rs-v-epi' }); }
    return s; };
  return rsFig('data-rs-grades', [h('div', { class: 'rs-grades' }, RK.GRADES.map(g => h('section', { class: 'pr-card rs-grade', 'data-rs-grade': g.g }, [view(g), h('h4', { text: 'Grade ' + g.g }), h('p', { class: 'rs-g-n', text: g.name }), h('p', { class: 'rs-test', text: g.seen }), h('p', { text: g.act })]))),
    h('p', { class: 'pr-cap', text: 'The view down the blade, graded as Cormack and Lehane did. Say the grade aloud: it tells the room what you need next, and it goes in the note.' })]);
}

/* -------------------------------------------------------------------- capnography after the tube */
function rsiCapnoFig() {
  const W = 340, H = 140, x0 = 30, x1 = 334, y0 = 10, y1 = 112, Y = (v) => y1 - (y1 - y0) * v / 45, svg = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'rs-svg', role: 'img', 'aria-label': 'Capnography over the first eight breaths' }), out = h('div', { class: 'rs-out', 'data-rs-capno-out': '1', 'aria-live': 'polite' });
  const draw = () => { const c = RK.CAPNO.filter(x => x.id === RS.capno)[0], s = RK.sustained(c.amp), bw = (x1 - x0) / c.amp.length; svg.textContent = '';
    [0, 15, 30, 45].forEach(v => { rsEl(svg, 'line', { x1: x0, y1: Y(v), x2: x1, y2: Y(v), class: 'cm-grid' }); rsEl(svg, 'text', { x: x0 - 5, y: Y(v) + 3, class: 'cm-ax', 'text-anchor': 'end' }, String(v)); });
    rsEl(svg, 'line', { x1: x0, y1: Y(7.5), x2: x1, y2: Y(7.5), class: 'rs-thr' }); rsEl(svg, 'text', { x: x1 - 2, y: Y(7.5) - 3, class: 'cm-ax', 'text-anchor': 'end' }, '7.5 mm Hg');
    let d = 'M' + x0 + ' ' + Y(0); c.amp.forEach((a, i) => { const x = x0 + i * bw; d += ' L' + (x + bw * 0.12).toFixed(1) + ' ' + Y(0) + ' L' + (x + bw * 0.24).toFixed(1) + ' ' + Y(a * 0.92).toFixed(1) + ' L' + (x + bw * 0.62).toFixed(1) + ' ' + Y(a).toFixed(1) + ' L' + (x + bw * 0.7).toFixed(1) + ' ' + Y(0) + ' L' + (x + bw).toFixed(1) + ' ' + Y(0);
      rsEl(svg, 'text', { x: x + bw * 0.45, y: y1 + 13, class: 'cm-ax', 'text-anchor': 'middle' }, String(i + 1)); });
    rsEl(svg, 'path', { d: d, class: 'rs-line capno', 'data-rs-trace': c.id }); rsEl(svg, 'text', { x: (x0 + x1) / 2, y: H - 3, class: 'cm-ax', 'text-anchor': 'middle' }, 'breath after the tube');
    const tick = (ok, text) => h('li', { class: ok ? 'ok' : 'no', text: (ok ? '✓ ' : '✗ ') + text });
    out.setAttribute('data-ok', String(s.ok));
    evFill(out, [cmVerdict(c.verdict, c.head, c.text, 'data-rs-capno-verdict'), h('ul', { class: 'rs-ticks' }, [tick(s.rises, 'Rises and falls with every breath'), tick(s.steady, 'As tall at the seventh breath as the first'), tick(s.tall, 'More than 7.5 mm Hg above the baseline')])]); };
  draw();
  return rsFig('data-rs-capno', [rsSeg('Trace', 'data-rs-capno-btn', RK.CAPNO.map(c => [c.id, c.name]), RS.capno, (id) => { RS.capno = id; draw(); }), h('div', { class: 'rs-chart wide' }, [svg]), out]);
}

/* -------------------------------------------------------------------- the failed airway, step by step */
function rsiPlanFig() {
  const P = RS.plan, body = h('div', { class: 'rs-plan', 'data-rs-plan-out': '1', 'aria-live': 'polite' }), strip = h('div', { class: 'rs-strip' });
  const btn = (text, attr, fn, quiet) => h('button', { type: 'button', class: 'btn sm' + (quiet ? ' quiet' : ''), [attr]: '1', text: text, onclick: fn });
  const go = (at) => { P.at = at; P.n = 0; P.done = false; draw(); };
  const draw = () => { const cur = RK.PLANS.filter(x => x.id === P.at)[0]; body.setAttribute('data-rs-at', P.done ? 'done' : P.at); body.setAttribute('data-rs-n', String(P.n));
    evFill(strip, [['A', 'Laryngoscopy'], ['B', 'Rescue oxygenation'], ['D', 'Front of neck']].map(x => h('span', { class: 'rs-chip' + ((P.at === x[0] || (P.at === 'S' && x[0] === 'B')) && !P.done ? ' on' : ''), text: x[1] })));
    if (P.done) { evFill(body, [cmVerdict('v0', 'Tube in, carbon dioxide sustained', 'After ' + P.n + (P.n === 1 ? ' attempt' : ' attempts') + '. Secure it, start sedation, and write down what worked.', 'data-rs-plan-verdict'), h('div', { class: 'rs-nav' }, [btn('Start again', 'data-rs-plan-reset', () => go('A'), true)])]); return; }
    const over = cur.limit && P.n >= cur.limit, acts = [];
    if (P.at === 'A') { if (!over) acts.push(btn('Attempt failed', 'data-rs-plan-fail', () => { P.n++; draw(); })); acts.push(btn('Tube in, carbon dioxide sustained', 'data-rs-plan-ok', () => { P.n++; P.done = true; draw(); }, true)); if (P.n >= 1) acts.push(btn(over ? 'Declare it: go to rescue oxygenation' : 'Stop trying: rescue oxygenation', 'data-rs-plan-rescue', () => go('B'), !over)); }
    if (P.at === 'B') { acts.push(btn('Saturation recovering', 'data-rs-plan-oxy', () => go('S'))); acts.push(btn('Cannot oxygenate', 'data-rs-plan-cico', () => go('D'))); }
    if (P.at === 'S') { acts.push(btn('Losing the airway again', 'data-rs-plan-cico', () => go('D'))); acts.push(btn('Start again', 'data-rs-plan-reset', () => go('A'), true)); }
    if (P.at === 'D') acts.push(btn('Start again', 'data-rs-plan-reset', () => go('A'), true));
    evFill(body, [h('div', { class: 'rs-panel-h' }, [h('h4', { text: cur.name }), cur.limit && P.at === 'A' ? h('span', { class: 'rs-count', 'data-rs-tries': String(P.n), text: P.n + ' of ' + cur.limit + ' attempts used' }) : null]), h('p', { class: 'rs-aim', text: cur.aim }), rsList(cur.todo),
      over && cur.fail ? h('p', { class: 'rs-trap', 'data-rs-plan-say': '1' }, [h('b', { text: 'Three attempts. ' }), cur.fail]) : P.at === 'B' ? h('p', { class: 'rs-trap' }, [h('b', { text: 'If it fails. ' }), cur.fail]) : null, h('div', { class: 'rs-nav' }, acts)]); };
  draw();
  return rsFig('data-rs-plan', [strip, body]);
}

/* -------------------------------------------------------------------- special situations */
function rsiSitFig() {
  const out = h('div', { class: 'pr-ap-out rs-sit', 'data-rs-sit-out': '1', 'aria-live': 'polite' });
  const draw = () => { const s = RK.SITS.filter(x => x.id === RS.sit)[0] || RK.SITS[0]; out.setAttribute('data-rs-sit-on', s.id);
    evFill(out, [h('h4', { text: s.name }), h('dl', { class: 'rs-dl' }, s.rows.reduce((a, r) => a.concat([h('dt', { text: r[0] }), h('dd', { text: r[1] })]), [])), h('p', { class: 'rs-trap' }, [h('b', { text: 'The trap. ' }), s.trap])]); };
  draw();
  return rsFig('data-rs-sit', [rsSeg('Situation', 'data-rs-sit-btn', RK.SITS.map(s => [s.id, s.name]), RS.sit, (id) => { RS.sit = id; draw(); }), out]);
}

/* -------------------------------------------------------------------- the trials */
function rsiTrialsFig() {
  const list = h('div', { class: 'rs-trials', 'data-rs-trials-out': '1', 'aria-live': 'polite' });
  const draw = () => { const rows = RK.trials(RS.trial); list.setAttribute('data-n', String(rows.length));
    evFill(list, rows.map(t => { const max = t.a ? (Math.max(t.a[1], t.b[1]) > 50 ? 100 : Math.max(t.a[1], t.b[1]) * 1.5) : 0;
      const bar = (x, cls) => { const fill = h('i', { class: cls }); fill.style.width = (x[1] / max * 100).toFixed(1) + '%'; return h('div', { class: 'rs-b', 'data-v': String(x[1]) }, [h('span', { class: 'rs-b-l', text: x[0] }), h('span', { class: 'rs-b-t' }, [fill]), h('b', { text: x[1] + '%' })]); };
      return h('section', { class: 'pr-card rs-trial', 'data-rs-trial': t.id }, [h('h4', {}, [h('span', { text: t.name + ', ' + t.year }), h('span', { class: 'rs-flag', text: t.n.toLocaleString('en-US') + ' patients' })]), h('p', { class: 'rs-test', text: t.where }), h('p', { class: 'rs-q', text: t.q }),
        t.a ? h('div', { class: 'rs-bars', title: t.out }, [h('span', { class: 'rs-b-out', text: t.out + (t.low ? ' (lower is better)' : '') }), bar(t.a, 'a'), bar(t.b, 'b')]) : h('p', { class: 'rs-b-out', text: t.out }), h('p', { text: t.take })]); })); };
  draw();
  return rsFig('data-rs-trials', [rsSeg('Step', 'data-rs-step', RK.STEPS, RS.trial, (id) => { RS.trial = id; draw(); }), list]);
}

function rsiWidget(kind) {
  if (typeof kind !== 'string' || kind.indexOf('rsi') !== 0) return null;
  if (kind === 'rsitime') return rsiTimeFig();
  if (kind === 'rsimacocha') return rsiMacFig();
  if (kind === 'rsiphys') return rsiPhysFig();
  if (kind === 'rsidesat') return rsiDesatFig();
  if (kind === 'rsiagent:ind') return rsiAgentFig('ind');
  if (kind === 'rsiagent:nmb') return rsiAgentFig('nmb');
  if (kind === 'rsikin') return rsiKinFig();
  if (kind === 'rsidose') return rsiDoseFig();
  if (kind === 'rsigrades') return rsiGradesFig();
  if (kind === 'rsicapno') return rsiCapnoFig();
  if (kind === 'rsiplan') return rsiPlanFig();
  if (kind === 'rsisit') return rsiSitFig();
  if (kind === 'rsitrials') return rsiTrialsFig();
  return null;
}
