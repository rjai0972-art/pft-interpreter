/* ------------------------------------------------------------------ ECMO, v8.30 (see ecmo3.js): the trials with their cards, the cannulation
   drawings and the cannula arithmetic, the weaning read of the bedside check, the console families. */
const EC3 = { tr: { sel: 'eolia', open: {} }, cn: { mode: 'vv', wt: '80', ht: '175', drain: 25, ret: 21, vessel: '' }, step: {} };

/* ---------------------------------------------------------------- where the evidence stands */
function ecTrialCard(t, where) {
  const list = (xs) => h('ul', {}, xs.map(x => h('li', { text: x })));
  return h('div', { class: 'tr-card', 'data-tr-card': t.id, 'data-tr-where': where }, [
    h('div', { class: 'tr-ch' }, [h('b', { text: t.name + ' ' + t.year }), h('span', { class: 'tr-tag', text: t.tag + ' · n = ' + t.n })]),
    h('p', { class: 'tr-cite' }, [t.cite + '. ', h('a', { href: t.url, target: '_blank', rel: 'noopener noreferrer', 'data-tr-link': t.id, text: 'Open the paper' })]),
    h('dl', { class: 'tr-dl' }, [
      h('dt', { text: 'Who' }), h('dd', { text: t.pop }),
      h('dt', { text: 'Arms' }), h('dd', {}, [list(t.arms)]),
      h('dt', { text: 'Entry' }), h('dd', {}, [list(t.incl)]),
      h('dt', { text: 'Excluded' }), h('dd', {}, [list(t.excl)]),
      h('dt', { text: 'Result' }), h('dd', { text: t.primary }),
      h('dt', { text: 'Caveat' }), h('dd', { text: t.caveat })]),
    h('p', { class: 'tr-line' }, [h('b', { text: 'Bottom line. ' }), t.line])]);
}
function ecmoTrialsFig() {
  const st = EC3.tr, fig = h('figure', { class: 'an-fig tr-fig', 'data-ecx': 'trials', 'data-noterms': '1' });
  const pane = h('aside', { class: 'tr-pane', 'data-tr-pane': st.sel, 'aria-live': 'polite' });
  const show = (id) => { const t = EC.trial(id); if (!t) return; pane.setAttribute('data-tr-pane', id); evFill(pane, [ecTrialCard(t, 'pane')]); fig.querySelectorAll('[data-tr]').forEach(r => r.classList.toggle('on', r.getAttribute('data-tr') === id)); };
  const rows = EC.TRIALS.map(t => {
    const inline = h('div', { class: 'tr-inline', hidden: !st.open[t.id] }, [ecTrialCard(t, 'inline')]);
    const more = h('button', { type: 'button', class: 'tr-more', 'aria-expanded': String(!!st.open[t.id]), 'data-tr-more': t.id, 'aria-label': 'Details of ' + t.name, text: 'Details' });
    const pick = () => { st.sel = t.id; st.open[t.id] = !st.open[t.id]; inline.hidden = !st.open[t.id]; more.setAttribute('aria-expanded', String(!!st.open[t.id])); show(t.id); };
    more.addEventListener('click', (e) => { e.stopPropagation(); pick(); });
    const row = h('div', { class: 'tr-row' + (t.id === st.sel ? ' on' : ''), 'data-tr': t.id, tabindex: '0', onmouseenter: () => show(t.id), onfocus: () => show(t.id), onmouseleave: () => show(st.sel),
      onclick: (e) => { if (e.target.closest('a')) return; pick(); }, onkeydown: (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget) { e.preventDefault(); pick(); } } }, [
      h('div', { class: 'tr-top' }, [h('a', { class: 'tr-name', href: t.url, target: '_blank', rel: 'noopener noreferrer', 'data-tr-a': t.id, title: t.cite, text: t.name + ' ' + t.year }), h('span', { class: 'tr-tag', text: t.tag + ' · n = ' + t.n }), more]),
      h('p', { class: 'tr-tested', text: t.tested }), h('p', { class: 'tr-found', text: t.found })]);
    return h('li', {}, [row, inline]);
  });
  evFill(fig, [h('div', { class: 'tr-wrap' }, [h('ul', { class: 'tr-list' }, rows), pane]),
    h('figcaption', { text: 'Each trial name opens the paper or its record in a new tab. Numbers are those of the published reports; read the paper before quoting one.' })]);
  show(st.sel);
  return fig;
}

/* ---------------------------------------------------------------- the bedside check: the weaning read, and the numbers in the order they are said */
function ecWeanCard(w) {
  const MARK = { y: '✓', n: '✕', u: '?' }, WORD = { go: 'Go', step: 'Next step', hold: 'Hold', need: 'More needed' };
  const item = (x) => { const k = x.ok === null ? 'u' : (x.ok ? 'y' : 'n'); return h('li', { class: 'wn-i ' + k, 'data-wn-ok': k }, [h('span', { class: 'wn-m', 'aria-hidden': 'true', text: MARK[k] }), h('span', { class: 'wn-t' }, [x.t, x.d ? h('small', { text: x.d }) : null]),
    h('span', { class: 'visually-hidden', text: k === 'y' ? ' met' : (k === 'n' ? ' not met' : ' not entered') })]); };
  return h('section', { class: 'wn ' + w.cls, 'data-ecx-wean': w.stage, 'data-wn-cls': w.cls, 'aria-label': 'Weaning' }, [
    h('div', { class: 'wn-h' }, [h('span', { class: 'wn-k', text: (w.mode === 'vv' ? 'Weaning VV' : 'Weaning VA') + ' · ' + WORD[w.cls] }), h('b', { class: 'wn-big', 'data-wn-big': '1', role: 'heading', 'aria-level': '4', text: w.big })]),
    w.items.length ? h('ul', { class: 'wn-items', 'data-wn-items': String(w.items.length) }, w.items.map(item)) : null,
    (w.next.length || w.opt.length) ? h('div', { class: 'wn-cols' }, [
      w.next.length ? h('div', { 'data-wn-next': String(w.next.length) }, [h('h5', { text: 'Next step' }), h('ul', {}, w.next.map(x => h('li', { text: x })))]) : null,
      w.opt.length ? h('div', { 'data-wn-opt': String(w.opt.length) }, [h('h5', { text: 'To optimise first' }), h('ul', {}, w.opt.map(x => h('li', { text: x })))]) : null]) : null,
    w.need.length ? h('p', { class: 'wn-need', 'data-wn-need': String(w.need.length) }, [h('b', { text: 'To sharpen this, enter: ' }), w.need.join(', ') + '.']) : null,
    h('div', { class: 'wn-foot' }, [h('button', { type: 'button', class: 'btn sm quiet', 'data-ecx-read': 'ecmo_wean', text: 'Read: Liberation →', onclick: () => setMode('learn', { topic: 'ecmo_wean' }) }),
      h('span', { class: 'fine', text: 'Criteria are those of the Liberation page (ELSO; Aissaoui 2011). The decision is the ECMO team’s.' })])]);
}
function ecSayCard(lines, copy) {
  return h('section', { class: 'say', 'data-ecx-say': String(lines.length), 'aria-label': 'How to present these numbers' }, [
    h('div', { class: 'say-h' }, [h('b', { role: 'heading', 'aria-level': '4', text: 'Said on rounds, in this order' }), h('button', { type: 'button', class: 'btn sm quiet', 'data-ecx-saycopy': '1', text: 'Copy', onclick: copy })]),
    h('dl', { class: 'say-dl' }, lines.reduce((a, x) => a.concat([h('dt', { text: x[0] }), h('dd', { text: x[1] })]), []))]);
}

/* ---------------------------------------------------------------- cannulation: each configuration drawn on the body, with its pump and membrane */
const EC_CF = { V: '#2c4a9a', A: '#c1272d', D: '#5b3f99' };
const EC_CF_SHAPES = {
  /* [kind, path]: v = drainage cannula, a = return cannula, d = dual-lumen body, j = a jet or a small catheter (dashed), tv/ta = tubing outside the body, o = an open chest */
  fj: { pump: [26, 206], mem: [26, 160], p: [['v', 'M92 226 L98 186 Q106 168 106 152 L105 112'], ['a', 'M102 36 L102 62 Q102 74 103 84'], ['tv', 'M92 228 C86 258 40 258 28 215'], ['tv', 'M26 197 L26 171'], ['ta', 'M26 149 C22 70 70 12 102 34']] },
  dl: { pump: [26, 206], mem: [26, 160], p: [['d', 'M102 36 L102 62 Q102 80 104 96 L105 124'], ['j', 'M104 93 L113 97'], ['tv', 'M100 33 C60 4 6 60 10 150 C10 182 16 196 22 199'], ['tv', 'M26 197 L26 171'], ['ta', 'M26 149 C26 76 72 22 104 33']] },
  ff: { pump: [26, 206], mem: [188, 214], p: [['v', 'M92 226 L98 186 Q106 168 106 152 L106 140'], ['a', 'M126 226 L120 190 Q112 174 109 158 L107 102'], ['tv', 'M92 228 C86 252 44 250 30 214'], ['tv', 'M26 215 C34 266 164 268 184 224'], ['ta', 'M179 212 C160 204 142 242 126 228']] },
  pf: { pump: [26, 206], mem: [188, 214], p: [['v', 'M92 226 L98 186 Q106 168 106 152 L104 100'], ['a', 'M138 226 L136 198 Q134 186 128 176'], ['j', 'M139 228 L143 250'], ['tv', 'M92 228 C86 252 44 250 30 214'], ['tv', 'M26 215 C34 266 164 268 184 224'], ['ta', 'M179 212 C166 204 152 240 138 228']] },
  ax: { pump: [26, 206], mem: [26, 160], p: [['v', 'M92 226 L98 186 Q106 168 106 152 L104 100'], ['a', 'M66 64 L88 58 Q104 54 118 63'], ['tv', 'M92 228 C86 258 40 258 28 215'], ['tv', 'M26 197 L26 171'], ['ta', 'M26 149 C24 104 40 74 66 64']] },
  ce: { pump: [26, 206], mem: [26, 160], p: [['o', 'M110 56 L110 124'], ['v', 'M76 112 L101 96'], ['a', 'M148 60 L124 71'], ['tv', 'M76 112 C50 122 30 162 27 197'], ['tv', 'M26 197 L26 171'], ['ta', 'M26 149 C30 26 152 16 148 60']] },
  vav: { pump: [26, 206], mem: [26, 160], p: [['v', 'M92 226 L98 186 Q106 168 106 152 L104 100'], ['a', 'M82 226 L86 198 Q98 182 116 173'], ['a', 'M102 36 L102 62 Q102 74 103 84'], ['tv', 'M92 228 C88 262 40 262 28 215'], ['tv', 'M26 197 L26 171'], ['ta', 'M26 149 C22 70 70 12 102 34'], ['ta', 'M33 160 C54 164 62 236 82 228']] },
  vpa: { pump: [26, 206], mem: [26, 160], p: [['v', 'M102 36 L102 62 Q102 78 104 94'], ['j', 'M104 94 Q108 106 114 99 Q119 90 117 75'], ['tv', 'M100 33 C60 4 6 60 10 150 C10 182 16 196 22 199'], ['tv', 'M26 197 L26 171'], ['ta', 'M26 149 C26 76 72 22 104 33']] }
};
function ecCfgSvg2(id) {
  const c = EC_CF_SHAPES[id], svg = sv('svg', { viewBox: '0 0 220 270', class: 'ec-cfg cf2', role: 'img', 'aria-hidden': 'true' });
  const add = (tag, a) => svg.appendChild(sv(tag, a));
  add('circle', { cx: 110, cy: 20, r: 14, class: 'ec-skin' });
  add('path', { d: 'M98 32 L98 44 Q98 50 88 52 L64 58 Q50 62 48 78 L44 128 L58 130 L62 94 L66 150 Q66 176 70 198 L68 252 L104 252 L108 206 L112 206 L116 252 L152 252 L150 198 Q154 176 154 150 L158 94 L162 130 L176 128 L172 78 Q170 62 156 58 L132 52 Q122 50 122 44 L122 32 Z', class: 'ec-skin' });
  /* the native vessels, pale: the caval veins and the femoral veins; the aorta, its arch branch to the right arm and the femoral arteries */
  ['M102 38 L102 62 Q102 76 104 86', 'M104 100 L106 152 Q106 168 98 186 L92 226', 'M106 160 Q112 176 120 190 L126 226'].forEach(d => add('path', { d: d, class: 'cf-nv' }));
  ['M116 86 C116 58 136 60 134 84 L130 150 Q128 164 124 168', 'M124 168 Q100 178 86 198 L82 226', 'M124 168 Q134 180 136 198 L138 226', 'M122 63 Q106 54 88 58 L66 64'].forEach(d => add('path', { d: d, class: 'cf-na' }));
  if (id === 'vpa') add('path', { d: 'M112 98 Q119 88 117 73', class: 'cf-nv' });
  add('path', { d: 'M108 112 C88 100 92 78 104 80 C108 80 110 84 111 87 C112 82 118 78 124 82 C133 90 122 104 108 112 Z', class: 'ec-heartmini' });
  const COL = { v: EC_CF.V, a: EC_CF.A, d: EC_CF.D, j: EC_CF.A, tv: EC_CF.V, ta: EC_CF.A };
  c.p.forEach(s => { const k = s[0];
    if (k === 'o') { add('path', { d: s[1], class: 'cf-open' }); return; }
    if (k === 'tv' || k === 'ta') add('path', { d: s[1], class: 'cf-case' });
    add('path', { d: s[1], stroke: COL[k], class: 'cf-' + (k === 'tv' || k === 'ta' ? 'tube' : (k === 'j' ? 'jet' : 'can')) });
    if (k === 'v' || k === 'a' || k === 'd') { const m = /([\d.]+) ([\d.]+)$/.exec(s[1]); if (m) add('circle', { cx: +m[1], cy: +m[2], r: 2.6, fill: COL[k], class: 'cf-tip' }); } });
  /* the membrane lung (a diamond) and the pump (a disc with its impeller) */
  const m = c.mem, p = c.pump;
  add('path', { d: 'M' + m[0] + ' ' + (m[1] - 12) + ' L' + (m[0] + 11) + ' ' + m[1] + ' L' + m[0] + ' ' + (m[1] + 12) + ' L' + (m[0] - 11) + ' ' + m[1] + ' Z', class: 'cf-mem' });
  add('path', { d: 'M' + (m[0] - 6) + ' ' + (m[1] - 2) + ' L' + (m[0] + 6) + ' ' + (m[1] - 2) + ' M' + (m[0] - 6) + ' ' + (m[1] + 3) + ' L' + (m[0] + 6) + ' ' + (m[1] + 3), class: 'cf-memline' });
  add('circle', { cx: p[0], cy: p[1], r: 10, class: 'cf-pump' });
  add('path', { d: 'M' + p[0] + ' ' + (p[1] - 6) + ' L' + (p[0] + 5) + ' ' + (p[1] + 4) + ' L' + (p[0] - 5) + ' ' + (p[1] + 4) + ' Z', class: 'cf-imp' });
  return svg;
}
function ecmoConfigsFig2() {
  const items = [['fj', 'V-V femoro-jugular', 'Drains the IVC, returns to the right atrium', 'VV'], ['dl', 'V-V dual-lumen', 'One jugular cannula; the jet faces the tricuspid valve', 'VV'], ['ff', 'V-V femoro-femoral', 'Drains the IVC, returns to the right atrium from the other groin', 'VV'], ['vpa', 'V-PA (oxy-RVAD)', 'Right atrium to pulmonary artery', 'RV'],
    ['pf', 'V-A peripheral', 'Drains the right atrium, returns up the femoral artery; a catheter feeds the leg', 'VA'], ['ax', 'V-A axillary return', 'Antegrade into the arch through a graft', 'VA'], ['ce', 'V-A central', 'Right atrium to ascending aorta, chest open', 'VA'], ['vav', 'V-AV hybrid', 'Returns to an artery and to a vein', 'VA']];
  return h('figure', { class: 'an-fig ec-fig', 'data-ecmoconfigs': '2' }, [
    h('div', { class: 'ec-cfg-grid v2' }, items.map(it => h('div', { class: 'ec-cfg-item', 'data-cfg': it[0] }, [ecCfgSvg2(it[0]), h('span', { class: 'cf-tag', text: it[3] }), h('b', { text: it[1] }), h('span', { class: 'fine', text: it[2] })]))),
    h('div', { class: 'cf-key', 'aria-hidden': 'true' }, [['cf-k v', 'Drainage'], ['cf-k a', 'Return, oxygenated'], ['cf-k d', 'Dual-lumen cannula'], ['cf-k m', 'Membrane lung'], ['cf-k p', 'Pump']].map(k => h('span', { class: 'cf-ki' }, [h('i', { class: k[0] }), k[1]]))),
    h('figcaption', { text: 'Drawn from the front: the patient’s right is on the left. Blue is drainage, red is the oxygenated return; the diamond is the membrane lung and the disc the pump. Dashed red is a return jet or the catheter that feeds the leg.' })
  ]);
}

/* ---------------------------------------------------------------- the cannula arithmetic */
function ecmoCannulaFig() {
  const st = EC3.cn, fig = h('figure', { class: 'an-fig ecx-fig cn-fig', 'data-ecx': 'cannula' });
  const out = h('div', { class: 'cn-out', 'data-cn-out': '1', 'aria-live': 'polite' });
  const again = () => fig.replaceWith(ecmoCannulaFig());
  const paint = () => { const r = EC.cannula(st);
    out.setAttribute('data-cn-rows', r.rows.map(x => x.id).join(' ')); out.setAttribute('data-cn-target', r.target ? r1x(r.target[0]) + '-' + r1x(r.target[1]) : '');
    evFill(out, [h('div', { class: 'ecx-derived' }, r.rows.map(d => h('div', { class: 'ecx-d' + (d.cls ? ' ' + d.cls : ''), 'data-cn-d': d.id }, [h('span', { class: 'ecx-dk', text: d.l }), h('span', { class: 'ecx-dv' }, [h('b', { text: d.v }), h('span', { text: d.u })]), h('span', { class: 'ecx-dn', text: d.note })]))),
      r.notes.length ? h('ul', { class: 'cn-notes', 'data-cn-notes': String(r.notes.length) }, r.notes.map(x => h('li', { text: x }))) : null,
      !r.target ? h('p', { class: 'ck-need', text: st.mode === 'va' ? 'Enter the weight and the height for a flow to aim for.' : 'Enter the weight for a flow to aim for.' }) : null]); };
  const r1x = (x) => (Math.round(x * 10) / 10).toFixed(1);
  const num = (id, label, unit) => { const iid = uid('cn'); return h('div', { class: 'ck-f' }, [h('label', { for: iid, text: label }), h('span', { class: 'ck-in' }, [h('input', { type: 'text', inputmode: 'decimal', id: iid, value: st[id] || '', 'data-cn-in': id, autocomplete: 'off', oninput: (e) => { st[id] = e.target.value; paint(); } }), h('span', { class: 'ck-u', text: unit })])]); };
  const sizes = (key, list, label) => h('div', { class: 'cn-sz' }, [h('span', { class: 'rs-lab', text: label }), rsSeg(label, 'data-cn-' + key, list.map(x => [x, x + ' Fr']), st[key], (x) => { st[key] = +x; paint(); })]);
  const vv = st.mode !== 'va', retList = vv ? [19, 21, 23] : [15, 17, 19, 21];
  if (retList.indexOf(st.ret) < 0) st.ret = vv ? 21 : 17;
  evFill(fig, [
    h('div', { class: 'ecx-top' }, [h('span', { class: 'rs-lab', text: 'Support' }), rsSeg('Support', 'data-cn-mode', [['vv', 'VV'], ['va', 'VA']], st.mode, (x) => { st.mode = x; again(); })]),
    h('div', { class: 'ck-grid cn-grid' }, [num('wt', 'Weight', 'kg'), num('ht', 'Height', 'cm'), num('vessel', 'Vessel diameter, if measured', 'mm')]),
    sizes('drain', Object.keys(EC.DRAIN).map(Number), 'Drainage cannula'), sizes('ret', retList, vv ? 'Return cannula' : 'Arterial cannula'),
    out,
    h('figcaption', { text: 'Teaching figures: the drainage ceilings are those the circuit lab uses. The pressure–flow chart of the cannula in your hand, and the vessel on the ultrasound screen, decide.' })]);
  paint();
  return fig;
}

/* ---------------------------------------------------------------- the consoles: a photograph of the reader's own console, kept on the device */
const EC_PHOTO_KEY = 'pcd.console.photo.';
function ecConsPhoto(dev, redraw) {
  const key = EC_PHOTO_KEY + dev.id, src = prefGet(key), iid = uid('cph');
  const pick = (file) => { if (!file || !/^image\//.test(file.type)) { toast('Choose a picture file'); return; }
    const rd = new FileReader(); rd.onload = () => { const img = new Image(); img.onload = () => { try {
      const k = Math.min(1, 1100 / Math.max(img.width, img.height)), cv = document.createElement('canvas'); cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); prefSet(key, cv.toDataURL('image/jpeg', 0.82));
      if (prefGet(key)) { toast('Photo kept on this device'); redraw(); } else toast('This browser would not keep the photo');
    } catch (e) { toast('That picture could not be read'); } }; img.onerror = () => toast('That picture could not be read'); img.src = rd.result; }; rd.readAsDataURL(file); };
  if (src && typeof src === 'string' && src.indexOf('data:image/') === 0) return h('div', { class: 'ecx-photo has', 'data-ecx-photo': '1' }, [
    h('img', { src: src, alt: 'Your photograph of the ' + dev.name + ' console' }),
    h('div', { class: 'ecx-photo-b' }, [h('span', { class: 'fine', text: 'Your photo of this console. It is kept on this device only.' }),
      h('button', { type: 'button', class: 'btn sm quiet', 'data-ecx-photo-del': dev.id, text: 'Remove', onclick: () => { try { window.localStorage.removeItem(key); } catch (e) { /* nothing to remove */ } redraw(); } })])]);
  return h('div', { class: 'ecx-photo', 'data-ecx-photo': '0' }, [
    h('label', { class: 'btn sm quiet', for: iid, text: 'Add a photo of your unit’s ' + dev.name }),
    h('input', { type: 'file', id: iid, accept: 'image/*', class: 'visually-hidden', 'data-ecx-photo-in': dev.id, onchange: (e) => pick(e.target.files && e.target.files[0]) }),
    h('span', { class: 'fine', text: 'It stays on this device, beside the tiles, so the real screen and the meanings sit together.' })]);
}

/* ---------------------------------------------------------------- the circuit lab, v8.30: cases first, and interventions chosen one at a time
   The model, the drawing, the console, the gas panels, the guided steps and the gas rounds are those of ui_4i_ecmo.js. What is new is the way in:
   the lab opens on its cases; a case is played beside a live circuit; and a control exists only once it has been chosen. */
Object.assign(ECS, { view: 'shelf', kind: '', caseId: '', tray: [], filter: 'all', call: { id: '', table: null, fixed: false }, base: null });
const EC_KIND = { round: 'You write the orders', guide: 'Step by step', call: 'One decision' };
function ecCaseDone(c) {
  if (c.src === 'round') return ECS.rounds.results[c.ref.id] && ECS.rounds.results[c.ref.id].solved ? 'best' : '';
  if (c.src === 'guide') return ECS.guide.results[c.ref.id] || '';
  const a = ECS.answers[c.ref.id]; if (!a) return ''; return c.ref.options.filter(o => o[0] === a)[0][2] === 'best' ? 'best' : 'done';
}
function ecSnapBase() { ECS.base = { p: Object.assign({}, ECS.p), s: Object.assign({}, ECS.s, { drugs: Object.assign({}, ECS.s.drugs || {}) }) }; }
function ecPick(id) {
  ECS.tray = []; ECS.call = { id: '', table: null, fixed: false };
  if (id === 'sandbox') { ecInit(ECS.s && ECS.kind === 'sandbox' ? ECS.s.mode : 'vv'); ECS.kind = 'sandbox'; ECS.caseId = 'sandbox'; ECS.tray = ['rpm', 'sweep', 'fdo2']; }
  else if (EC.preset(id)) { ecLoad(id); ECS.kind = 'sandbox'; ECS.caseId = 'sandbox'; ECS.tray = ['rpm', 'sweep', 'fdo2']; }
  else { const c = EC.caseOf(id); if (!c) return false; ECS.kind = c.src; ECS.caseId = c.id;
    if (c.src === 'round') ecRoundLoad(c.ref.id);
    else if (c.src === 'guide') { ecRoundClear(); ecGuideLoad(c.ref.id); }
    else { if (c.ref.before) ecLoad(c.ref.before); else ecInit(c.mode); ECS.call = { id: c.ref.id, table: null, fixed: false }; ECS.title = c.title;
      ECS.note = c.ref.before ? '' : 'This call is decided at the bedside, not on a dial: the circuit below is a quiet run, for reference.'; } }
  /* what is already running when the case opens has its control in the tray from the start */
  Object.keys(ECS.s.drugs || {}).forEach(k => { if (ECS.s.drugs[k] > 0 && ECS.tray.indexOf('drip:' + k) < 0) ECS.tray.push('drip:' + k); });
  if (ECS.s.mode === 'va' && ECS.s.unload && ECS.s.unload !== 'none') ECS.tray.push('unload');
  ecCompute(); ecSnapBase(); ECS.view = 'play'; return true;
}
/* leaving a case for the open circuit keeps the circuit as the case left it */
function ecFree() {
  ecGuideClear(); ecRoundClear(); ECS.kind = 'sandbox'; ECS.caseId = 'sandbox'; ECS.call = { id: '', table: null, fixed: false }; ECS.note = ''; ECS.title = '';
  ecCompute(); ['rpm', 'sweep', 'fdo2'].forEach(k => { if (ECS.tray.indexOf(k) < 0) ECS.tray.push(k); }); ecTrayFollow(); ecSnapBase(); ECS.view = 'play';
}
function ecToShelf() { ecGuideClear(); ecRoundClear(); ECS.view = 'shelf'; ECS.kind = ''; ECS.caseId = ''; ECS.tray = []; ECS.call = { id: '', table: null, fixed: false }; }

/* the cases, grouped by what they teach; only = one kind of case (the index page lists them all) */
function ecShelf(here) {
  const f = ECS.filter, all = EC.CASES, list = all.filter(c => f === 'all' || c.mode === f), done = all.filter(c => ecCaseDone(c)).length;
  const open = (id) => { ecPick(id); if (here) render(); else setMode('learn', { topic: 'ecmo_lab' }); };
  const card = (c) => { const d = ecCaseDone(c);
    return h('button', { type: 'button', class: 'ec-card' + (d ? ' done ' + d : ''), 'data-ec-pick': c.id, 'data-ec-kind': c.src, 'data-ec-done': d || null, onclick: () => open(c.id) }, [
      h('span', { class: 'ec-card-t', text: c.title }),
      h('span', { class: 'ec-card-m' }, [h('span', { class: 'ec-card-mode', text: c.mode.toUpperCase() }), h('span', { text: EC_KIND[c.src] }), d ? h('span', { class: 'ec-card-ok', text: d === 'best' ? '✓ done' : '• worked' }) : null])]); };
  const themes = EC.THEMES.map(t => { const cs = list.filter(c => c.theme === t[0]); if (!cs.length) return null;
    return h('section', { class: 'ec-theme', 'data-ec-theme': t[0] }, [h('h5', { text: t[1] }), h('p', { class: 'fine', text: t[2] }), h('div', { class: 'ec-cards' }, cs.map(card))]); });
  return h('div', { class: 'ec-shelf', 'data-ec-shelf': String(list.length) }, [
    h('div', { class: 'ec-shelf-h' }, [rsSeg('Show cases for', 'data-ec-filter', [['all', 'All'], ['vv', 'VV'], ['va', 'VA']], f, (x) => { ECS.filter = x; render(); }),
      h('span', { class: 'ec-score', 'data-ec-progress': done + '/' + all.length, text: done ? done + ' of ' + all.length + ' worked' : all.length + ' cases' }),
      h('button', { type: 'button', class: 'btn sm quiet', 'data-ec-pick': 'sandbox', text: 'Open the circuit with no case →', onclick: () => open('sandbox') })])]
    .concat(themes));
}

/* what can be done, in this mode and this kind of case. t: sl = a slider of the model, drip, act = done at once, and the selects and boxes of the circuit */
function ecTools() {
  const s = ECS.s, vv = s.mode === 'vv', sandbox = ECS.kind === 'sandbox', sl = (grp, k, l) => ({ k: k, l: l, t: 'sl', grp: grp });
  const g = [['Circuit', [sl('circuit', 'rpm', 'Pump speed'), sl('circuit', 'sweep', 'Sweep gas'), sl('circuit', 'fdo2', 'FdO2')]],
    ['At the bedside', EC.R_ACTIONS.filter(a => a.modes.indexOf(s.mode) >= 0).map(a => ({ k: 'act:' + a.id, l: a.label, t: 'act', a: a })).concat(vv ? [] : [{ k: 'unload', l: 'Unload the left ventricle', t: 'unload' }, { k: 'dpc', l: 'Distal perfusion catheter', t: 'dpc' }])],
    ['Patient and ventilator', [sl('patient', 'cvp', 'Give or remove volume'), sl('patient', 'hb', 'Transfuse'), sl('patient', 'vo2', 'Lower the oxygen demand'), sl('patient', 'fio2', 'Ventilator FiO2'), sl('patient', 'va', 'Ventilator: ventilation')]],
    ['Drips', EC.DRIPS.map(D => ({ k: 'drip:' + D.id, l: D.name, t: 'drip', D: D }))]];
  if (sandbox) g.push(['Set up a problem', [sl('circuit', 'oxy', 'Membrane condition')].concat(vv ? [sl('circuit', 'recirc', 'Recirculation')] : [], [{ k: 'kink', l: 'Kink the drainage', t: 'kink' }, { k: 'cfg', l: 'Configuration', t: 'cfg' }, { k: 'drain', l: 'Drainage cannula', t: 'drain' }, { k: 'ret', l: (vv ? 'Return' : 'Arterial') + ' cannula', t: 'ret' },
    vv ? sl('patient', 'co', 'Cardiac output') : sl('patient', 'contr', 'LV contractility'), sl('patient', 'shunt', 'Lung shunt'), sl('patient', 'hco3', 'Bicarbonate'), sl('patient', 'svr', 'Vascular resistance'), sl('patient', 'hr', 'Heart rate')], vv ? [sl('patient', 'pvr', 'Pulmonary resistance')] : [])]);
  return g;
}
function ecToolAll() { return [].concat.apply([], ecTools().map(g => g[1])); }
function ecToolAdd(k) { if (ECS.tray.indexOf(k) < 0 && ecToolAll().some(t => t.k === k && t.t !== 'act')) { ECS.tray.push(k); return true; } return false; }
/* choosing a control again takes the intervention back: its value returns to where the case (or the last set of gases) had it */
function ecToolToggle(t) {
  const i = ECS.tray.indexOf(t.k);
  if (i < 0) { ECS.tray.push(t.k); render(); return; }
  ECS.tray.splice(i, 1);
  const R = ECS.rounds, b = R.id && R.hist.length ? R.hist[R.hist.length - 1] : ECS.base;
  if (b) {
    if (t.t === 'sl') (t.grp === 'circuit' ? ECS.s : ECS.p)[t.k] = (t.grp === 'circuit' ? b.s : b.p)[t.k];
    else if (t.t === 'drip') { const d = Object.assign({}, ECS.s.drugs || {}), v0 = (b.s.drugs || {})[t.D.id] || 0; if (v0) d[t.D.id] = v0; else delete d[t.D.id]; ECS.s.drugs = d; }
    else if (t.t === 'unload') ECS.s.unload = b.s.unload; else if (t.t === 'dpc') ECS.s.dpc = b.s.dpc; else if (t.t === 'kink') ECS.s.kink = b.s.kink;
    else if (t.t === 'cfg') ECS.s.config = b.s.config; else if (t.t === 'drain') ECS.s.drain = b.s.drain; else if (t.t === 'ret') ECS.s.ret = b.s.ret;
  }
  ecCompute(); render();
}
/* what a guided move or a fix changed is put in the tray, so the dial that was turned can be seen and turned further */
function ecTrayFollow() {
  const b = ECS.base; if (!b || ECS.rounds.id) return;
  ecToolAll().forEach(t => { let ch = false;
    if (t.t === 'sl') ch = (t.grp === 'circuit' ? ECS.s : ECS.p)[t.k] !== (t.grp === 'circuit' ? b.s : b.p)[t.k];
    else if (t.t === 'drip') ch = ((ECS.s.drugs || {})[t.D.id] || 0) !== ((b.s.drugs || {})[t.D.id] || 0);
    else if (t.t === 'unload') ch = ECS.s.unload !== b.s.unload; else if (t.t === 'dpc') ch = !!ECS.s.dpc !== !!b.s.dpc;
    if (ch && ECS.tray.indexOf(t.k) < 0) ECS.tray.push(t.k); });
}
function ecToolCtl(t) {
  const s = ECS.s, vv = s.mode === 'vv'; let el = null;
  const sel = (attr, label, opts, cur, set) => { const id = uid('ec'); return h('label', { class: 'nod-f', for: id }, [h('span', { class: 'nod-l', text: label }), h('select', { id: id, [attr]: '1', onchange: (e) => { set(e.target.value); } }, opts.map(o => h('option', { value: o[0], selected: String(o[0]) === String(cur), text: o[1] })))]); };
  const box = (attr, label, cur, set) => { const id = uid('ec'); return h('label', { class: 'chk-inline', for: id }, [h('input', { type: 'checkbox', id: id, checked: !!cur, [attr]: '1', onchange: (e) => { set(e.target.checked); ecRefresh(); } }), label]); };
  if (t.t === 'sl') { const d = EC_SLIDERS[t.grp].filter(x => x[0] === t.k)[0]; el = d ? ecSlider(t.grp, d) : null; }
  else if (t.t === 'drip') el = ecDripSlider(t.D);
  else if (t.t === 'unload') el = sel('data-ec-unload', 'LV unloading', [['none', 'None'], ['iabp', 'IABP'], ['impella', 'Impella (ECPELLA)'], ['septostomy', 'Atrial septostomy / LA vent']], s.unload, (v) => { s.unload = v; ecRefresh(); });
  else if (t.t === 'dpc') el = box('data-ec-dpc', 'Distal perfusion catheter in place', s.dpc, (v) => { s.dpc = v; });
  else if (t.t === 'kink') el = box('data-ec-kink', 'Drainage kinked or tip malpositioned', s.kink, (v) => { s.kink = v; });
  else if (t.t === 'cfg') el = sel('data-ec-config', 'Configuration', EC.CONFIGS[s.mode].map(c => [c[0], c[1]]), s.config, (v) => { s.config = v; if (!vv) s.ret = s.config === 'pf' ? 17 : 21; if (vv && s.config === 'dl') s.recirc = Math.min(s.recirc, 0.1); ecCompute(); render(); });
  else if (t.t === 'drain') el = sel('data-ec-drain', 'Drainage cannula', Object.keys(EC.DRAIN).map(k => [k, k + ' Fr (about ' + EC.DRAIN[k] + ' L/min)']), s.drain, (v) => { s.drain = +v; ecRefresh(); });
  else if (t.t === 'ret') el = sel('data-ec-ret', (vv ? 'Return' : 'Arterial') + ' cannula', (vv ? [19, 21, 23] : [15, 17, 19, 21]).map(k => [k, k + ' Fr']), s.ret, (v) => { s.ret = +v; ecRefresh(); });
  if (!el) return null;
  return h('div', { class: 'ec-ctl', 'data-ec-ctlk': t.k }, [el, h('button', { type: 'button', class: 'ec-ctl-x', 'data-ec-remove': t.k, 'aria-label': 'Take back: ' + t.l, title: 'Take it back', text: '×', onclick: () => ecToolToggle(t) })]);
}
function ecTray() {
  const rounds = !!ECS.rounds.id, groups = ecTools(), all = [].concat.apply([], groups.map(g => g[1]));
  ECS.tray = ECS.tray.filter(k => all.some(t => t.k === k && t.t !== 'act'));
  const on = ECS.tray, drips = Object.keys(ECS.s.drugs || {}).some(k => ECS.s.drugs[k] > 0) || on.some(k => k.indexOf('drip:') === 0);
  const chip = (t) => t.t === 'act'
    ? tip(h('button', { type: 'button', class: 'ec-chip act', 'data-ec-action': t.a.id, text: t.l, onclick: () => { if (t.a.applies(ECS.p, ECS.s)) { t.a.apply(ECS.p, ECS.s); ecCompute(); render(); toast(t.a.why); } else toast(t.a.nothing); } }), t.a.tip, t.l)
    : h('button', { type: 'button', class: 'ec-chip', 'data-ec-add': t.k, 'aria-pressed': String(on.indexOf(t.k) >= 0), text: t.l, onclick: () => ecToolToggle(t) });
  const ctl = on.map(k => ecToolCtl(all.filter(t => t.k === k)[0])).filter(Boolean);
  return h('div', { class: 'ec-tray' + (rounds ? ' orders' : ''), 'data-ec-deck': '1', 'data-ec-tray': String(ctl.length) }, [
    h('div', { class: 'ec-tray-h' }, [h('h5', { text: rounds ? 'Your orders' : 'What will you do?' }), h('span', { class: 'fine', text: 'Choose an intervention: its control appears below. Choose it again, or press ×, to take it back.' })]),
    h('div', { class: 'ec-picker' }, groups.map(g => h('div', { class: 'ec-pg', 'data-ec-pg': g[0] }, [h('span', { class: 'ec-pg-l', text: g[0] }), h('div', { class: 'ec-chips' }, g[1].map(chip))]))),
    ctl.length ? h('div', { class: 'ec-tray-ctl', 'data-ec-ctl': String(ctl.length) }, ctl) : h('p', { class: 'fine ec-tray-empty', 'data-ec-ctl': '0', text: 'Nothing chosen yet.' }),
    drips ? h('div', { class: 'ec-tray-drips' }, [h('div', { 'data-ec-dripslot': '1' }, [ecDripReadout()]), h('button', { type: 'button', class: 'lnk', 'data-ec-dripsoff': '1', text: 'All drips off', onclick: () => { ECS.s.drugs = {}; ECS.tray = ECS.tray.filter(k => k.indexOf('drip:') !== 0); ecCompute(); render(); } })]) : null]);
}
/* the drawing: the pump and the membrane can be tapped, which brings their controls into the tray */
function ecDrawNow() {
  const sh = ecShown(), svg = ecSvg(sh.out, sh.s, sh.p);
  const hot = (el, label, keys) => { if (!el) return; el.classList.add('ec-hot'); el.setAttribute('tabindex', '0'); el.setAttribute('role', 'button'); el.setAttribute('aria-label', label); el.setAttribute('data-ec-hot', keys.join(' '));
    const go = () => { let n = 0; keys.forEach(k => { if (ecToolAdd(k)) n++; }); if (n) render(); else toast(label.split(':')[0] + ': its controls are already below'); };
    el.addEventListener('click', go); el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
    const tt = sv('title', {}); tt.textContent = label; el.appendChild(tt); };
  const pb = svg.querySelector('.ec-pumpbody');
  hot(pb ? pb.parentNode : null, 'Pump: bring the speed control into your interventions', ['rpm']);
  hot(svg.querySelector('.ec-oxy'), 'Membrane lung: bring the sweep and the FdO2 into your interventions', ['sweep', 'fdo2']);
  return svg;
}
/* one decision: the call, the choice, the verdict, the sequence, and then the fix shown on the circuit */
function ecCallPanel() {
  const c = EC.caseOf(ECS.caseId); if (!c || c.src !== 'call') return null;
  const sc = c.ref, list = EC.SCENARIOS, chosen = ECS.answers[sc.id], VERD = { best: 'Best', reasonable: 'Reasonable', poor: 'Poor', wrong: 'Wrong' };
  const rot = list.indexOf(sc) % sc.options.length, opts = sc.options.slice(rot).concat(sc.options.slice(0, rot));
  const optionsEl = h('div', { class: 'ec-options' }, opts.map(op => h('button', { type: 'button', class: 'ec-opt' + (chosen ? (op[0] === chosen ? ' chosen ' + op[2] : (op[2] === 'best' ? ' isbest' : ' dim')) : ''), 'data-ec-opt': op[0], 'data-verdict': chosen ? op[2] : null, disabled: !!chosen,
    onclick: () => { ECS.answers[sc.id] = op[0]; render(); } }, [h('span', { class: 'ec-opt-t', text: op[1] }), chosen ? h('span', { class: 'ec-opt-v', text: VERD[op[2]] }) : null])));
  const kids = [h('p', { class: 'ec-who' }, [h('b', { text: sc.title + '. ' }), sc.who]), h('p', { class: 'ec-q', text: sc.q }), optionsEl];
  if (!chosen) kids.push(h('p', { class: 'fine', text: 'Choose one. The circuit below is this patient: look at the console and the gases first.' }));
  else { const op = sc.options.filter(x => x[0] === chosen)[0];
    kids.push(h('div', { class: 'vs-verdict ' + op[2], 'data-ec-verdict': op[2] }, [h('b', { text: VERD[op[2]] + '. ' }), op[3], op[2] !== 'best' ? h('p', { class: 'ec-best' }, [h('b', { text: 'The best move: ' }), sc.options.filter(x => x[2] === 'best')[0][3]]) : null]));
    kids.push(h('div', { class: 'ec-fix' }, [h('h5', { text: 'The sequence' }), h('ol', { class: 'edu-ol' }, sc.fix.map(x => h('li', { text: x })))]));
    const btns = [];
    if (sc.after && !ECS.call.fixed) btns.push(h('button', { type: 'button', class: 'btn sm primary', 'data-ec-showlab': sc.after, text: 'Show the fix on the circuit →', onclick: () => {
      const before = ecSnap(), keys = ecGuideKeys(sc.mode === 'vv'); ecLoad(sc.after); ECS.title = c.title; ECS.note = ''; ecCompute(); const after = ECS.out;
      ECS.call.table = h('div', { class: 'tbl-wrap' }, [h('table', { class: 'edu-tbl hm-after', 'data-ec-gafter': 'fix' }, [h('thead', {}, [h('tr', {}, [h('th', { text: '' }), h('th', { text: 'The problem' }), h('th', { text: 'After the fix' })])]),
        h('tbody', {}, keys.map(k => { const a = k[1](before.out), b = k[1](after); return h('tr', {}, [h('th', { scope: 'row', text: k[0] }), h('td', { text: a }), h('td', { class: a !== b ? 'hm-moved' : '', text: b })]); }))])]);
      ECS.call.fixed = true; render(); } }));
    btns.push(h('button', { type: 'button', class: 'lnk', 'data-ec-again': '1', text: 'Answer it again', onclick: () => { delete ECS.answers[sc.id]; ecPick(c.id); render(); } }));
    const i = EC.CASES.indexOf(c), nx = EC.CASES[(i + 1) % EC.CASES.length];
    btns.push(h('button', { type: 'button', class: 'lnk', 'data-ec-next': nx.id, text: 'Next case →', onclick: () => { ecPick(nx.id); render(); } }));
    kids.push(h('div', { class: 'ec-labbtns' }, btns.concat(sc.afterNote && ECS.call.fixed ? [h('span', { class: 'fine', text: sc.afterNote })] : [])));
    if (ECS.call.table) kids.push(ECS.call.table);
  }
  return h('div', { class: 'ec-case ec-call', 'data-ec-open': sc.id, 'data-ec-call': chosen ? 'answered' : 'open' }, kids);
}
function ecRules(c, open) {
  if (!c || !c.rules || !c.rules.length) return null;
  return h('div', { class: 'ec-rules', 'data-ec-rules': c.rules.join(' ') }, [h('span', { class: 'lbl', text: c.rules.length > 1 ? 'The rules this case runs on' : 'The rule this case runs on' })]
    .concat(c.rules.map(id => h('p', { class: 'ec-rule', 'data-ec-rule': id }, [h('b', { text: EC.LABRULES[id][0] + '. ' }), EC.LABRULES[id][1]]))));
}
function ecPlayBar() {
  const s = ECS.s, c = EC.caseOf(ECS.caseId), sandbox = ECS.kind === 'sandbox', selId = uid('ec');
  const md = (x) => (x.mode === 'vv' ? 'VV · ' : 'VA · '), tick = (x) => { const d = ecCaseDone(x); return d ? (d === 'best' ? '✓ ' : '• ') : ''; };
  const cur = sandbox ? ((EC.PRESETS.filter(pr => pr.title === ECS.title)[0] || {}).id || 'sandbox') : (c ? (c.src === 'call' ? c.id : c.ref.id) : '');
  const grp = (label, src) => h('optgroup', { label: label }, EC.CASES.filter(x => x.src === src).map(x => h('option', { value: src === 'call' ? x.id : x.ref.id, selected: (src === 'call' ? x.id : x.ref.id) === cur, text: tick(x) + md(x) + x.title })));
  const sel = h('select', { id: selId, 'data-ec-scenario': '1', 'data-ec-preset': '1', 'data-ec-guide': '1', 'data-ec-round': '1', onchange: (e) => { const v = e.target.value; if (v) ecPick(v); else if (ECS.kind === 'sandbox') ecPick('sandbox'); else ecFree(); render(); } }, [
    h('option', { value: '', selected: cur === 'sandbox', text: 'No case: the open circuit' }),
    grp('Gas rounds: read the gases, write the orders, send them again', 'round'), grp('Step by step: choose the move, the lab makes it', 'guide'), grp('One decision: the calls', 'call'),
    h('optgroup', { label: 'Situations for the open circuit' }, EC.PRESETS.map(pr => h('option', { value: pr.id, selected: pr.id === cur, text: pr.title })))]);
  return h('div', { class: 'ec-bar play' }, [
    h('button', { type: 'button', class: 'btn sm quiet', 'data-ec-back': '1', text: '← All cases', onclick: () => { ecToShelf(); render(); } }),
    sandbox ? h('div', { class: 'seg', role: 'radiogroup', 'aria-label': 'Mode' }, [['vv', 'VV'], ['va', 'VA']].map(m => h('button', { type: 'button', class: 'ch', role: 'radio', 'data-ec-mode': m[0], 'aria-checked': String(s.mode === m[0]), text: m[1], onclick: () => { ecInit(m[0]); ECS.kind = 'sandbox'; ECS.caseId = 'sandbox'; ECS.tray = ['rpm', 'sweep', 'fdo2']; ecCompute(); ecSnapBase(); render(); } }))) : null,
    h('label', { class: 'nod-f ec-scen', for: selId }, [h('span', { class: 'nod-l', text: 'Case' }), sel]),
    ECS.rounds.id ? null : h('button', { type: 'button', class: 'lnk', 'data-ec-reset': '1', text: sandbox ? 'Reset' : 'Start again', onclick: () => { if (sandbox) { const m = s.mode; ecInit(m); ECS.tray = ['rpm', 'sweep', 'fdo2']; ecCompute(); ecSnapBase(); } else ecPick(ECS.caseId); render(); } }),
    tipI('Blood is coloured by its saturation; the dashes move with the flow and the impeller with the speed; a shaking drainage line is chatter; clots appear in the membrane as it fails; on VA the mixing zone is marked on the aorta and the ventricle swells with its filling pressure. Tap the pump or the membrane to bring their controls up. Pressures and gases in mm Hg.', 'Reading the drawing')]);
}
function ecmoLabFig2() {
  if (ECS.view !== 'play' || !ECS.s) {
    if (!ECS.s) { ecInit('vv'); ecCompute(); }
    return h('figure', { class: 'an-fig ec-fig ec-lab shelf', 'data-ecmolab': '1', 'data-ec-view': 'shelf' }, [ecShelf(true)]);
  }
  ecCompute();
  const rounds = !!ECS.rounds.id, c = EC.caseOf(ECS.caseId), kind = ECS.kind;
  if (kind === 'guide' || kind === 'call') ecTrayFollow();   // a move the case made; in the open circuit the reader's own choices stand
  const story = rounds ? ecRoundPanel() : (kind === 'guide' ? ecGuide() : (kind === 'call' ? ecCallPanel() : null));
  const note = ECS.note && (kind === 'sandbox' || kind === 'call') ? h('p', { class: 'fine ec-note', 'data-ec-note': '1', text: ECS.note }) : (kind === 'guide' ? h('p', { class: 'fine ec-note', 'data-ec-note': '1', hidden: true, text: ECS.note }) : null);
  const finished = c && (rounds ? (ecRoundSolved() || ECS.rounds.revealed) : (kind === 'guide' ? ECS.guide.done : !!ECS.answers[c.ref.id]));
  const model = kind === 'sandbox' ? h('details', { class: 'ec-model', 'data-ec-model': '1' }, [h('summary', { text: 'How the model behaves' }), h('div', { class: 'ec-rules' }, Object.keys(EC.LABRULES).map(id => h('p', { class: 'ec-rule', 'data-ec-rule': id }, [h('b', { text: EC.LABRULES[id][0] + '. ' }), EC.LABRULES[id][1]])))]) : null;
  return h('figure', { class: 'an-fig ec-fig ec-lab' + (rounds ? ' rounds' : ''), 'data-ecmolab': '1', 'data-ec-view': 'play', 'data-ec-kind': kind, 'data-ec-case': ECS.caseId, 'data-ec-config-now': ECS.s.config }, [
    ecPlayBar(), story, note,
    finished ? ecRules(c) : null,
    rounds ? h('div', { class: 'ec-main' }, [
      h('div', { class: 'ec-right' }, [h('div', { 'data-ec-conslot': '1' }, [ecConsole()]), h('div', { class: 'ec-draw', 'data-ec-draw': '1' }, [ecDrawNow()])]),
      h('div', { class: 'ec-right' }, [ecRoundSheet(), h('div', { 'data-ec-pendslot': '1' }, [ecRoundPending()]), ecTray()])
    ]) : h('div', { class: 'ec-main' }, [
      h('div', { class: 'ec-right ec-left' }, [h('div', { class: 'ec-draw', 'data-ec-draw': '1' }, [ecDrawNow()]), ecTray()]),
      h('div', { class: 'ec-right' }, [h('div', { 'data-ec-conslot': '1' }, [ecConsole()]), h('div', { 'data-ec-gasslot': '1' }, [ecGases()])])
    ]),
    model
  ]);
}
/* the index page: every case, opening in the lab */
function ecmoCasesFig2() {
  if (!ECS.s) { ecInit('vv'); ecCompute(); }
  return h('figure', { class: 'an-fig ec-fig ec-lab shelf', 'data-ecmocases': '1' }, [ecShelf(false)]);
}

function ecmoWidget3(kind) {
  if (kind === 'ecmotrials') return ecmoTrialsFig();
  if (kind === 'ecmocannula') return ecmoCannulaFig();
  return null;
}
