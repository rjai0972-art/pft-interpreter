/* ========================================================================== the chest tube lab (v8.42)
   Two figures for the page in src/ctube.js. ctubeLabFig() is the walk: a patient, the steps of their drain from the
   decision to the day it comes out, and beside each step the drainage unit as it stands. A step is answered by choosing
   (every option answers back; a wrong one can be tried again) or by working the unit's own controls until the job is done.
   ctubeUnitFig() is the unit on its own: set the patient and the tubing, work the controls, read what it says.

   The unit is drawn here from what PFT_CTUBE.read() returns: the float in its window, the water in the seal and how far
   it swings, the columns of the air-leak meter that bubble, the level in the collection chamber, the tubing and the clamp.
   It is a generic three-chamber drain and carries no maker's name. What is picked lasts for the visit and is not kept. */
const CTB = window.PFT_CTUBE;
const CTS = { c: CTB.CASES[0].id, i: 0, u: null, sc: null, picks: {}, done: {}, first: {}, hint: null, results: {},
  free: { u: CTB.unit({ water: true, tube: true }), sc: CTB.scene({ leak: 2, ml: 350 }) } };
const ctCase = () => CTB.CASES.filter(x => x.id === CTS.c)[0] || CTB.CASES[0];
function ctEnter() { const st = ctCase().steps[CTS.i]; CTS.u = st.unit ? CTB.unit(st.unit) : null; CTS.sc = CTB.scene(st.scene); CTS.hint = null;
  if (CTS.done[st.id] && st.after) ctAfter(st); }
function ctLoad(id) { CTS.c = id; CTS.i = 0; CTS.picks = {}; CTS.done = {}; CTS.first = {}; ctEnter(); }
function ctAfter(st) { if (!st.after) return; if (st.after.unit && CTS.u) CTS.u = Object.assign({}, CTS.u, st.after.unit); if (st.after.scene) CTS.sc = Object.assign({}, CTS.sc, st.after.scene); }
function ctTally() { const c = ctCase(); return { right: c.steps.filter(s => CTS.first[s.id] === 'best').length, of: c.steps.length }; }

/* ---------------------------------------------------------------- the unit, drawn */
function ctUnitSvg(u, sc, r) {
  const svg = sv('svg', { viewBox: '0 0 560 400', class: 'ct-svg', role: 'img', 'aria-label': 'The drainage unit. ' + r.says.map(x => x[0] + ': ' + x[1]).join(' ') });
  const add = (tag, at, cls) => { const e = sv(tag, Object.assign({}, at, cls ? { class: cls } : {})); svg.appendChild(e); return e; };
  const text = (x, y, s, cls, anchor) => svg.appendChild(svt(x, y, s, { class: 'ct-t' + (cls ? ' ' + cls : ''), 'text-anchor': anchor || 'middle' }));
  add('path', { d: 'M232 40 V24 a10 10 0 0 1 10-10 H318 a10 10 0 0 1 10 10 V40' }, 'ct-handle');
  add('rect', { x: 8, y: 40, width: 544, height: 352, rx: 14 }, 'ct-body');
  /* suction: the port and its tubing, the dial, the float in its window */
  add('rect', { x: 70, y: 30, width: 28, height: 12, rx: 3 }, 'ct-port');
  if (u.suction) add('path', { d: 'M84 30 C84 2 40 22 12 6' }, 'ct-hose');
  text(106, 28, u.suction ? 'wall: ' + CTB.WALL[u.wall].toLowerCase() : 'port open to air', 'sm' + (r.portShut ? ' warn' : ''), 'start');
  text(84, 62, 'SUCTION', 'hd');
  add('circle', { cx: 78, cy: 124, r: 36 }, 'ct-dial');
  const ang = { 40: -165, 30: -128, 20: -90, 15: -55, 10: -22 };
  CTB.DIAL.forEach(v => { const a = ang[v] * Math.PI / 180; add('line', { x1: 78 + 36 * Math.cos(a), y1: 124 + 36 * Math.sin(a), x2: 78 + 42 * Math.cos(a), y2: 124 + 42 * Math.sin(a) }, 'ct-tick');
    text(78 + 53 * Math.cos(a), 124 + 53 * Math.sin(a) + 4, String(v), 'sm' + (v === u.dial ? ' on' : '')); });
  const pa = ang[u.dial] * Math.PI / 180; add('line', { x1: 78, y1: 124, x2: 78 + 30 * Math.cos(pa), y2: 124 + 30 * Math.sin(pa) }, 'ct-pointer'); add('circle', { cx: 78, cy: 124, r: 5 }, 'ct-hub');
  text(78, 178, 'dial, −cm H2O', 'sm');
  add('rect', { x: 134, y: 106, width: 32, height: 36, rx: 7 }, 'ct-win'); if (r.float) add('circle', { cx: 150, cy: 124, r: 10, 'data-ct-float': '1' }, 'ct-float');
  text(150, 158, 'float', 'sm');
  /* the air-leak meter: column 1 beside the water seal, column 7 furthest from it */
  text(110, 292, 'AIR LEAK', 'hd');
  for (let n = 1; n <= 7; n++) { const x = 181 - n * 21, lit = n <= r.meter;
    add('rect', { x: x, y: 302, width: 15, height: 56, rx: 3, 'data-ct-col': String(n), 'data-on': String(lit) }, 'ct-mcol' + (u.water ? ' wet' : '') + (lit ? ' on' : ''));
    text(x + 7.5, 374, String(n), 'sm' + (lit ? ' on' : ''));
    if (lit) [0, 1].forEach(k => { const b = add('circle', { cx: x + 7.5, cy: 350, r: 3 }, 'ct-bub' + (r.pattern === 'steady' || r.pattern === 'continuous' ? '' : ' gap')); b.style.animationDelay = (-(n * 0.23 + k * 0.6)).toFixed(2) + 's'; }); }
  /* the water seal: its scale reads the negative pressure in the chest; the water swings with the breath */
  text(210, 62, 'WATER SEAL', 'hd');
  add('rect', { x: 196, y: 70, width: 28, height: 284, rx: 5 }, 'ct-col');
  const frac = (cm) => Math.max(0.02, Math.min(1, (14 + cm * 12.5) / 270));
  if (u.water) { const w = add('rect', { x: 198, y: 82, width: 24, height: 270, 'data-ct-water': String(r.level), 'data-ct-swing': String(r.swing) }, 'ct-water' + (r.swing ? ' swing' : ''));
    const up = sc.mode === 'ppv' ? -1 : 1;   // spontaneous: up on inspiration; positive pressure: down on inspiration
    w.style.setProperty('--ct-mid', String(frac(r.level))); w.style.setProperty('--ct-a', String(frac(r.level + up * r.swing / 2))); w.style.setProperty('--ct-b', String(frac(r.level - up * r.swing / 2))); }
  [0, 5, 10, 15, 20].forEach(cm => { const y = 338 - cm * 12.5; add('line', { x1: 224, y1: y, x2: 231, y2: y }, 'ct-tick'); text(235, y + 4, cm ? '−' + cm : '0', 'sm', 'start'); });
  text(210, 370, u.water ? '2 cm fill' : 'empty', 'sm' + (u.water ? '' : ' warn'));
  /* the collection chamber: four columns that fill from the right */
  text(405, 62, 'COLLECTION', 'hd');
  [[200, 0], [640, 200], [1600, 640], [2500, 1600]].forEach((c, k) => { const x = 478 - k * 70, f = Math.max(0, Math.min(1, (sc.ml - c[1]) / (c[0] - c[1])));
    add('rect', { x: x, y: 84, width: 60, height: 288, rx: 5 }, 'ct-col');
    if (f > 0 && u.tube) add('rect', { x: x + 2, y: 370 - f * 284, width: 56, height: f * 284, 'data-ct-fluid': sc.fluid }, 'ct-fluid ' + sc.fluid);
    for (let g = 1; g < 4; g++) add('line', { x1: x, y1: 372 - g * 72, x2: x + 12, y2: 372 - g * 72 }, 'ct-tick');
    text(x + 30, 78, String(c[0]), 'sm'); });
  /* the patient tube and its clamp */
  add('rect', { x: 500, y: 30, width: 28, height: 12, rx: 3 }, 'ct-port');
  if (u.tube) { add('path', { d: 'M514 30 C514 0 540 24 556 4' }, 'ct-hose pt'); text(494, 28, u.clamp ? 'CLAMPED' : 'to the patient', 'sm' + (u.clamp ? ' warn' : ''), 'end');
    if (u.clamp) add('rect', { x: 504, y: 12, width: 20, height: 7, rx: 2, 'data-ct-clamp': '1' }, 'ct-clamp'); }
  else text(494, 28, 'patient tube not connected', 'sm', 'end');
  return svg;
}
/* what the unit says, in words, with any warning first */
function ctSays(r) {
  return h('div', { class: 'ct-says', 'data-ct-says': '1' }, [
    r.danger.length ? h('p', { class: 'ct-danger', role: 'alert', 'data-ct-danger': r.danger.join(' ') }, [h('b', { text: 'Danger. ' }), r.danger.map(d => CTB.DANGER[d]).join(' ')]) : null,
    h('dl', { class: 'ct-dl' }, r.says.reduce((a, x) => a.concat([h('dt', { text: x[0] }), h('dd', { 'data-ct-say': x[0], text: x[1] })]), []))]);
}
/* the unit's controls; live is false while a step is a choice and the unit is set by the story */
function ctControls(u, live, set) {
  const btn = (key, label, patch, attr) => h('button', Object.assign({ type: 'button', class: 'btn sm', 'data-ct-do': key, disabled: live ? null : true, text: label, onclick: () => set(Object.assign({}, u, patch)) }, attr || {}));
  const seg = (name, key, items, cur, val) => h('div', { class: 'ct-ctl' }, [h('span', { class: 'nod-l', text: name }), h('div', { class: 'seg', role: 'radiogroup', 'aria-label': name }, items.map((it, k) =>
    h('button', { type: 'button', class: 'ch', role: 'radio', 'aria-checked': String(val(k) === cur), 'data-ct-do': key + ':' + val(k), disabled: live ? null : true, text: it, onclick: () => set(Object.assign({}, u, { [key]: val(k) })) })))]);
  return h('div', { class: 'ct-controls', 'data-ct-controls': live ? 'live' : 'set' }, [
    h('div', { class: 'ct-row' }, [
      btn('water', u.water ? 'Water seal filled' : 'Fill the water seal', { water: true }, u.water ? { disabled: true, 'data-on': 'true' } : null),
      btn('tube', u.tube ? 'Disconnect the patient tube' : 'Connect the patient tube', { tube: !u.tube, clamp: u.tube ? false : u.clamp }),
      btn('clamp', u.clamp ? 'Take the clamp off' : 'Clamp the tube', { clamp: !u.clamp }, u.tube ? null : { disabled: true }),
      btn('suction', u.suction ? 'Take the suction tubing off' : 'Attach the suction tubing', { suction: !u.suction })]),
    seg('Wall suction', 'wall', CTB.WALL, u.wall, (k) => k), seg('Dial', 'dial', CTB.DIAL.map(v => '−' + v), u.dial, (k) => CTB.DIAL[k])]);
}

/* ---------------------------------------------------------------- where the drain goes in: a drawing of the side of the chest */
function ctSiteSvg(st, picked, solved) {
  const svg = sv('svg', { viewBox: '0 0 360 300', class: 'ct-svg ct-site', role: 'img', 'aria-label': 'The right side of the chest with the arm raised. Three marked sites: A in the triangle of safety, B at the back below the scapula, C low in the anterior axillary line.' });
  const add = (tag, at, cls) => { const e = sv(tag, Object.assign({}, at, cls ? { class: cls } : {})); svg.appendChild(e); return e; };
  const text = (x, y, s, cls, anchor) => svg.appendChild(svt(x, y, s, { class: 'ct-t' + (cls ? ' ' + cls : ''), 'text-anchor': anchor || 'middle' }));
  add('path', { d: 'M96 52 C70 84 60 150 66 214 C70 252 84 280 96 296 H268 C282 270 292 236 294 196 C296 140 282 84 250 52 C226 34 188 30 168 44 C150 30 116 34 96 52 Z' }, 'ct-torso');
  add('path', { d: 'M168 44 C160 20 166 8 186 2 M250 52 C262 30 258 12 240 2' }, 'ct-arm');
  [96, 128, 160, 192, 224, 256].forEach((y, k) => add('path', { d: 'M' + (74 - k) + ' ' + y + ' C130 ' + (y + 16) + ' 220 ' + (y + 16) + ' ' + (288 - k) + ' ' + y }, 'ct-rib'));
  add('path', { d: 'M150 70 L118 168 L208 168 Z' }, 'ct-tri');
  add('path', { d: 'M150 58 C134 96 122 136 116 176' }, 'ct-muscle'); add('path', { d: 'M158 58 C186 96 204 136 212 176' }, 'ct-muscle');
  add('line', { x1: 70, y1: 168, x2: 292, y2: 168 }, 'ct-nipple');
  text(76, 184, 'nipple level', 'sm', 'start'); text(92, 110, 'pectoralis', 'sm'); text(92, 124, 'major', 'sm'); text(246, 110, 'latissimus', 'sm'); text(246, 124, 'dorsi', 'sm'); text(206, 62, 'axilla', 'sm', 'start');
  text(40, 290, 'front', 'sm', 'start'); text(320, 290, 'back', 'sm', 'end');
  const at = { a: [162, 140], b: [262, 186], c: [120, 236] };
  st.opts.forEach((o, k) => { const p = at[o.at], was = picked.indexOf(k) >= 0;
    add('circle', { cx: p[0], cy: p[1], r: 13, 'data-ct-mark': o.at, 'data-v': was ? o.v : '' }, 'ct-mark' + (was ? ' ' + o.v : '')); text(p[0], p[1] + 5, o.at.toUpperCase(), 'mk' + (was ? ' on' : '')); });
  return svg;
}

/* ---------------------------------------------------------------- the walk */
function ctPick(k) {
  const st = ctCase().steps[CTS.i], o = st.opts[k], list = CTS.picks[st.id] = CTS.picks[st.id] || [];
  if (CTS.done[st.id] || list.indexOf(k) >= 0) return;
  list.push(k); if (CTS.first[st.id] === undefined) CTS.first[st.id] = o.v;
  if (o.v !== 'no') { CTS.done[st.id] = o.v; ctAfter(st); }
  render();
}
function ctSet(u) {
  const st = ctCase().steps[CTS.i]; if (CTS.done[st.id]) return;
  CTS.u = u; const r = CTB.read(u, CTS.sc);
  if (st.goal(u, r)) { CTS.done[st.id] = 'best'; if (CTS.first[st.id] === undefined) CTS.first[st.id] = 'best'; CTS.hint = null; }
  else { CTS.hint = st.hint(u, r); if (CTS.hint && CTS.hint.bad && CTS.first[st.id] === undefined) CTS.first[st.id] = 'no'; }
  render();
}
function ctNext() { const c = ctCase(); if (CTS.i < c.steps.length - 1) { CTS.i++; ctEnter(); } else { CTS.results[c.id] = ctTally(); CTS.i = c.steps.length; } render(); }
function ctubeLabFig() {
  const c = ctCase(); if (CTS.i < c.steps.length && CTS.u === null && CTS.sc === null) ctEnter();
  const nDone = Object.keys(CTS.results).length, ended = CTS.i >= c.steps.length;
  const pick = h('select', { 'data-ct-case': '1', 'aria-label': 'Patient', onchange: (e) => { ctLoad(e.target.value); render(); } }, CTB.CASES.map(x => h('option', { value: x.id, text: (CTS.results[x.id] ? '✓ ' : '') + x.title, selected: x.id === c.id })));
  const bar = h('div', { class: 'ec-bar ct-bar' }, [h('label', { class: 'nod-f' }, [h('span', { class: 'nod-l', text: 'Patient' }), pick]),
    h('button', { type: 'button', class: 'btn sm', 'data-ct-restart': '1', text: 'Start again', onclick: () => { ctLoad(c.id); render(); } }),
    h('span', { class: 'ec-score', 'data-ct-score': String(nDone), text: nDone + ' of ' + CTB.CASES.length + ' patients walked' })]);
  const trail = h('ol', { class: 'ct-trail', 'data-ct-trail': String(CTS.i), 'aria-label': 'The steps of this patient’s drain' }, c.steps.map((s, k) =>
    h('li', { class: k < CTS.i || CTS.done[s.id] ? 'done' : k === CTS.i ? 'now' : '', 'aria-current': k === CTS.i ? 'step' : null, text: s.phase })));
  if (ended) { const t = CTS.results[c.id], nx = CTB.CASES[(CTB.CASES.indexOf(c) + 1) % CTB.CASES.length];
    return h('figure', { class: 'an-fig ec-fig ec-lab ct-fig', 'data-ct-lab': c.id, 'data-ct-ended': '1' }, [bar, trail,
      h('div', { class: 'ln-done ct-end', 'data-ct-end': t.right + '/' + t.of }, [h('p', {}, [h('b', { text: 'The drain is out. ' }), t.right + ' of ' + t.of + ' steps right the first time.']),
        h('ul', { class: 'ct-points' }, c.steps.map(s => h('li', {}, [h('b', { text: s.phase + '. ' }), s.learn]))),
        h('div', { class: 'ct-row' }, [h('button', { type: 'button', class: 'btn sm primary', 'data-ct-nextcase': nx.id, text: 'Next patient: ' + nx.title + ' →', onclick: () => { ctLoad(nx.id); render(); } }),
          h('button', { type: 'button', class: 'btn sm', 'data-ct-again': '1', text: 'Walk this one again', onclick: () => { ctLoad(c.id); render(); } })])])]); }
  const st = c.steps[CTS.i], solved = CTS.done[st.id], picked = CTS.picks[st.id] || [], r = CTS.u ? CTB.read(CTS.u, CTS.sc) : null, last = CTS.i === c.steps.length - 1;
  const left = st.kind === 'site' ? h('div', { class: 'ct-left' }, [ctSiteSvg(st, picked, solved)])
    : CTS.u ? h('div', { class: 'ct-left' }, [ctUnitSvg(CTS.u, CTS.sc, r), ctControls(CTS.u, st.kind === 'do' && !solved, ctSet),
        st.kind === 'do' ? null : h('p', { class: 'fine', text: 'On this step the unit is as the story left it.' }), ctSays(r)]) : null;
  const mark = { best: '✓', ok: '≈', no: '✗' }, word = { best: 'Right', ok: 'Defensible', no: 'No' };
  const say = (t) => { const s = t.replace(/^(Yes|No|Never)[.:,]\s*/, ''); return s.charAt(0).toUpperCase() + s.slice(1); };   // the mark has already said yes or no
  const opts = st.opts ? h('div', { class: 'ct-opts', 'data-ct-opts': '1', role: 'group', 'aria-label': st.ask }, st.opts.map((o, k) => { const was = picked.indexOf(k) >= 0;
    return h('div', { class: 'ct-opt' + (was ? ' ' + o.v : ''), 'data-ct-opt': String(k), 'data-v': was ? o.v : '' }, [
      h('button', { type: 'button', class: 'btn ct-pick', 'data-ct-pick': String(k), disabled: was || solved ? true : null, onclick: () => ctPick(k) }, [
        st.kind === 'site' ? h('b', { class: 'ct-let', text: o.at.toUpperCase() }) : null, h('span', { text: o.t })]),
      was ? h('p', { class: 'ct-say', 'data-ct-fb': o.v }, [h('b', { text: mark[o.v] + ' ' + word[o.v] + '. ' }), say(o.say)]) : null]); })) : null;
  const best = st.opts && solved === 'ok' ? st.opts.filter(o => o.v === 'best')[0] : null;
  const card = h('div', { class: 'ct-card', 'data-ct-step': st.id, 'data-ct-kind': st.kind, 'data-ct-solved': solved || '' }, [
    h('p', { class: 'ct-phase' }, [h('span', { class: 'chip-mini', text: 'Step ' + (CTS.i + 1) + ' of ' + c.steps.length }), ' ', st.phase]),
    CTS.i === 0 ? h('p', { class: 'ln-story', 'data-ct-story': '1', text: c.story }) : null,
    st.story ? h('p', { class: 'ln-story', text: st.story }) : null,
    h('h5', { class: 'ct-ask', text: st.ask }), opts]);
  const result = h('div', { class: 'ct-card ct-result', 'data-ct-result': solved || '' }, [
    st.kind === 'do' && !solved ? h('p', { class: 'ct-hint' + (CTS.hint && CTS.hint.bad ? ' bad' : ''), 'data-ct-hint': CTS.hint && CTS.hint.bad ? 'bad' : '', 'aria-live': 'polite', text: CTS.hint ? CTS.hint.t : 'Work the unit with the buttons under the drawing.' }) : null,
    st.kind === 'do' && solved ? h('p', { class: 'ct-say', 'data-ct-fb': 'best' }, [h('b', { text: '✓ Done. ' }), st.done]) : null,
    best ? h('p', { class: 'fine', 'data-ct-first': '1', text: 'The first choice here: ' + best.t.charAt(0).toLowerCase() + best.t.slice(1) + '.' }) : null,
    solved ? h('div', { class: 'ln-done ct-learn', 'data-ct-learn': '1' }, [h('p', {}, [h('b', { text: 'Take away. ' }), st.learn]),
      h('p', { class: 'fine', text: 'From: ' + st.src.map(k => CTB.SRC[k]).join('; ') + '.' }),
      h('button', { type: 'button', class: 'btn sm primary', 'data-ct-next': '1', text: last ? 'Finish →' : 'Next step →', onclick: ctNext })]) : null]);
  return h('figure', { class: 'an-fig ec-fig ec-lab ct-fig', 'data-ct-lab': c.id, 'data-ct-i': String(CTS.i) }, [bar, trail,
    h('div', { class: 'ct-main' + (left ? '' : ' solo') + (st.kind === 'do' ? ' do' : '') }, [card, left, result]),
    h('figcaption', { text: 'A teaching model of a three-chamber drain with dry suction and a water seal. The directions are right; the numbers on the unit are illustrative.' })]);
}

/* ---------------------------------------------------------------- the unit on its own */
function ctubeUnitFig() {
  const F = CTS.free, r = CTB.read(F.u, F.sc), setSc = (patch) => () => { F.sc = Object.assign({}, F.sc, patch); render(); };
  const seg = (name, key, items) => h('div', { class: 'ct-ctl' }, [h('span', { class: 'nod-l', text: name }), h('div', { class: 'seg', role: 'radiogroup', 'aria-label': name }, items.map(it =>
    h('button', { type: 'button', class: 'ch', role: 'radio', 'aria-checked': String(F.sc[key] === it[0]), 'data-ct-sc': key + ':' + it[0], text: it[1], onclick: setSc({ [key]: it[0] }) })))]);
  return h('figure', { class: 'an-fig ec-fig ec-lab ct-fig ct-free', 'data-ct-free': '1' }, [
    h('div', { class: 'ct-main' }, [
      h('div', { class: 'ct-left' }, [ctUnitSvg(F.u, F.sc, r), ctControls(F.u, true, (u) => { F.u = u; render(); })]),
      h('div', { class: 'ct-card' }, [h('h5', { class: 'ct-ask', text: 'The patient and the tubing' }),
        seg('Air leak from the lung', 'leak', [[0, 'None'], [2, 'Small'], [4, 'Moderate'], [6, 'Large']]), seg('Breathing', 'mode', [['spont', 'For themselves'], ['ppv', 'On a ventilator']]),
        seg('The tube', 'blocked', [[false, 'Open'], [true, 'Blocked']]), seg('The lung', 'up', [[false, 'Not yet up'], [true, 'Fully up']]), seg('A connector', 'sys', [[false, 'Tight'], [true, 'Loose']]),
        h('h5', { class: 'ct-ask', text: 'What the unit says' }), ctSays(r)])]),
    h('figcaption', { text: 'Try: clamp the tube with a leak; attach the suction tubing and leave the wall off; make the leak large and see what the float needs; put the patient on a ventilator and watch the swing.' })]);
}
function ctubeWidget(kind) { if (!CTB) return null; if (kind === 'ctube_lab') return ctubeLabFig(); if (kind === 'ctube_unit') return ctubeUnitFig(); return null; }
