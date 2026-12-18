/* ------------------------------------------------------------------ ECMO at the bedside: the check, the labs, the console (see ecmo2.js)
   Nothing typed into the check is stored: it lives in this object and goes when the page closes. */
const ECX = { check: { mode: 'vv' }, fopen: {}, open: { circuit: true, gas: true, patient: true, labs: false, wean: false }, lab: 'all', cons: { dev: 'generic', scen: 'stable', sel: 'flow' } };
const ecxSevWord = ['Note', 'Look at', 'Act now'];
const ecxTopic = (id) => (LEARN_CATS.filter(c => c.topics[id])[0] || { topics: {} }).topics[id] || null;

/* ---------------------------------------------------------------- the bedside check */
function ecmoCheckFig() {
  const st = ECX.check, vv = st.mode !== 'va';
  const fig = h('figure', { class: 'an-fig ecx-fig ecx-check', 'data-ecx': 'check', 'data-ecx-mode-now': st.mode });
  const out = h('div', { class: 'ecx-out', 'data-ecx-out': '1', 'aria-live': 'polite' });
  const again = (vals) => { ECX.check = vals; ECX.fopen = {}; fig.replaceWith(ecmoCheckFig()); };
  const inputOf = () => Object.assign({ pvenAbs: true }, st);
  const counts = {};
  const paintCounts = () => { EC.CHECK_GROUPS.forEach(g => { const n = EC.CHECK_FIELDS.filter(f => f.g === g[0] && (!f.only || f.only === st.mode) && st[f.id] !== undefined && String(st[f.id]).trim() !== '').length;
    if (counts[g[0]]) counts[g[0]].textContent = n ? n + ' entered' : ''; }); };
  const paint = () => {
    paintCounts();
    const r = EC.bedside3(inputOf());
    out.setAttribute('data-ecx-n', String(r.n)); out.setAttribute('data-ecx-finds', r.findings.map(f => f.id).join(' ')); out.setAttribute('data-ecx-top', r.findings.length ? String(r.findings[0].sev) : '');
    if (!r.n && !r.bad.length) { out.setAttribute('data-state', 'need'); evFill(out, [h('p', { class: 'ck-need', text: 'Enter what you have. Every field is optional, and the reading sharpens with each one.' })]); return; }
    out.setAttribute('data-state', 'ok');
    const n2 = r.findings.filter(f => f.sev === 2).length, n1 = r.findings.filter(f => f.sev === 1).length;
    const sum = h('div', { class: 'ecx-sum' }, [
      h('span', { class: 'ecx-pill s2' + (n2 ? '' : ' zero'), 'data-ecx-count': 'act', text: n2 + ' to act on' }), h('span', { class: 'ecx-pill s1' + (n1 ? '' : ' zero'), 'data-ecx-count': 'look', text: n1 + ' to look at' }),
      h('span', { class: 'ecx-pill ok', 'data-ecx-count': 'fine', text: r.fine.length + ' in range' })]);
    const derived = r.derived.length ? h('div', { class: 'ecx-derived', 'data-ecx-derived': String(r.derived.length) }, r.derived.map(d => h('div', { class: 'ecx-d' + (d.cls ? ' ' + d.cls : ''), 'data-ecx-d': d.id }, [
      h('span', { class: 'ecx-dk', text: d.l }), h('span', { class: 'ecx-dv' }, [h('b', { text: d.v }), d.u ? h('span', { text: d.u }) : null]), d.note ? h('span', { class: 'ecx-dn', text: d.note }) : null]))) : null;
    /* each finding folds: the ones to act on start open, and a finding the reader opened or closed stays that way while they type */
    const finds = r.findings.map(f => { const more = f.check.length || f.act.length || (f.read && ecxTopic(f.read)), open = ECX.fopen[f.id] === undefined ? f.sev === 2 : ECX.fopen[f.id];
      return h(more ? 'details' : 'div', { class: 'ecx-find s' + f.sev + (more ? '' : ' flat'), 'data-ecx-find': f.id, 'data-sev': String(f.sev), open: more && open ? true : null, ontoggle: more ? (e) => { ECX.fopen[f.id] = e.currentTarget.open; } : null }, [
      h(more ? 'summary' : 'div', { class: 'ecx-fh' }, [h('span', { class: 'ecx-fhh' }, [h('span', { class: 'ecx-badge s' + f.sev, text: ecxSevWord[f.sev] }), h('span', { class: 'ecx-ft', role: 'heading', 'aria-level': '4', text: f.t })]), h('span', { class: 'ecx-why', text: f.why })]),
      more ? h('div', { class: 'ecx-fb' }, [(f.check.length || f.act.length) ? h('div', { class: 'ecx-cols' }, [
        f.check.length ? h('div', {}, [h('h5', { text: 'Check' }), h('ul', {}, f.check.map(x => h('li', { text: x })))]) : null,
        f.act.length ? h('div', {}, [h('h5', { text: 'Do' }), h('ul', {}, f.act.map(x => h('li', { text: x })))]) : null]) : null,
      f.read && ecxTopic(f.read) ? h('button', { type: 'button', class: 'btn sm quiet ecx-read', 'data-ecx-read': f.read, text: 'Read: ' + ecxTopic(f.read).title + ' →', onclick: () => setMode('learn', { topic: f.read }) }) : null]) : null]); });
    const needEl = h('p', { class: 'ecx-need' + (r.need.length ? '' : ' ok'), 'data-ecx-need': String(r.need.length) }, r.need.length ? [h('b', { text: 'Still needed for a full read: ' }), r.need.join(', ') + '.'] : ['Every value a full read needs is in.']);
    evFill(out, [sum, needEl, derived,
      r.findings.length ? h('div', { class: 'ecx-finds' }, finds) : h('p', { class: 'ecx-clear', 'data-ecx-clear': '1', text: 'Nothing outside the usual ranges in what you entered.' }),
      r.fine.length ? h('p', { class: 'ecx-fine', 'data-ecx-fine': '1' }, [h('b', { text: 'In range: ' }), r.fine.join(', ') + '.']) : null,
      r.bad.length ? h('p', { class: 'pr-err', 'data-ecx-bad': '1', text: 'Not read, check the entry: ' + r.bad.join(', ') + '.' }) : null,
      r.wean ? ecWeanCard(r.wean) : null, r.say.length ? ecSayCard(r.say, () => copyText(EC.bedsideText3(inputOf()), 'Reading copied')) : null]);
  };
  const field = (f) => {
    if (f.only && f.only !== st.mode) return null;
    const iid = uid('ecx'), neg = f.id === 'pven';
    return h('div', { class: 'ck-f' }, [h('label', { for: iid, text: (!vv && f.lva) || f.l }), h('span', { class: 'ck-in' }, [neg ? h('span', { class: 'ecx-minus', 'aria-hidden': 'true', text: '−' }) : null,
      h('input', { type: 'text', inputmode: 'decimal', id: iid, value: st[f.id] === undefined ? '' : String(st[f.id]).replace(/^[-−]/, neg ? '' : '-'), 'data-ecx-in': f.id, autocomplete: 'off', 'aria-label': neg ? f.l + ', as a positive number: the minus sign is added' : null,
        oninput: (e) => { st[f.id] = e.target.value; paint(); } }), f.u ? h('span', { class: 'ck-u', text: f.u }) : null])]);
  };
  /* v8.30: the gases as a grid, one row per value and one column per sample; a base deficit can be typed as it is charted */
  const gasCell = (c, row) => { const id = (EC.GAS_ID[c[0]] || {})[row[0]]; if (!id) return h('span', { class: 'gg-x', 'aria-hidden': 'true' });
    const isBe = row[0] === 'be';
    return h('input', { type: 'text', inputmode: isBe && !st.beAsDeficit ? null : 'decimal', class: 'gg-in', value: st[id] === undefined ? '' : String(st[id]), 'data-ecx-in': id, autocomplete: 'off',
      'aria-label': (c[0] === 'art' && !vv ? 'Patient, right arm' : c[1]) + ' ' + (isBe && st.beAsDeficit ? 'base deficit' : row[1]), oninput: (e) => { st[id] = e.target.value; paint(); } }); };
  const gasGrid = () => h('div', { class: 'gg-wrap' }, [
    h('div', { class: 'gg', 'data-ecx-gg': '1', role: 'group', 'aria-label': 'Blood gases: pre-membrane, post-membrane and the patient' }, [
      h('div', { class: 'gg-r gg-h', 'aria-hidden': 'true' }, [h('span')].concat(EC.GAS_COLS.map(c => h('span', { class: 'gg-c', text: c[0] === 'art' && !vv ? 'Patient (right arm)' : c[1] }))))]
      .concat(EC.GAS_ROWS.map(row => h('div', { class: 'gg-r', 'data-ecx-gr': row[0] }, [h('span', { class: 'gg-l' }, [row[0] === 'be' && st.beAsDeficit ? 'Base deficit' : row[1], row[2] ? h('small', { text: row[2] }) : null])].concat(EC.GAS_COLS.map(c => gasCell(c, row))))))),
    h('div', { class: 'gg-be' }, [h('span', { class: 'rs-lab', text: 'Typed as' }), rsSeg('Base excess or deficit', 'data-ecx-be', [['be', 'Base excess'], ['bd', 'Base deficit']], st.beAsDeficit ? 'bd' : 'be', (x) => { st.beAsDeficit = x === 'bd'; again(st); }),
      h('span', { class: 'fine', text: 'A deficit of 6 is an excess of −6.' })])]);
  const group = (g) => { const cnt = counts[g[0]] = h('span', { class: 'ecx-cnt', 'data-ecx-cnt': g[0] });
    return h('details', { class: 'ecx-grp', 'data-ecx-grp': g[0], open: ECX.open[g[0]] ? true : null, ontoggle: (e) => { ECX.open[g[0]] = e.currentTarget.open; } }, [
      h('summary', {}, [h('span', { class: 'ecx-gt', text: g[1] }), cnt]), g[0] === 'gas' ? gasGrid() : h('div', { class: 'ck-grid' }, EC.CHECK_FIELDS.filter(f => f.g === g[0]).map(field))]); };
  const tickB = (t) => h('button', { type: 'button', class: 'ck-b', 'aria-pressed': String(!!st[t[0]]), 'data-ecx-tick': t[0], onclick: (e) => { st[t[0]] = !st[t[0]]; e.currentTarget.setAttribute('aria-pressed', String(st[t[0]])); paint(); } },
    [h('span', { class: 'ck-box', 'aria-hidden': 'true' }), h('span', { class: 'ck-bl', text: t[1] })]);
  evFill(fig, [
    h('div', { class: 'ecx-top' }, [h('span', { class: 'rs-lab', text: 'Support' }), rsSeg('Support', 'data-ecx-mode', [['vv', 'VV'], ['va', 'VA']], st.mode, (x) => { st.mode = x; again(st); })]),
    h('div', { class: 'ecx-grps' }, EC.CHECK_GROUPS.map(group)),
    h('div', { class: 'ck-list' }, EC.CHECK_TICKS.map(tickB)),
    h('div', { class: 'ck-acts' }, [
      h('button', { type: 'button', class: 'btn sm', 'data-ecx-ex': '1', text: 'Example', onclick: () => { ECX.open = { circuit: true, gas: true, patient: true, labs: true, wean: true }; again(Object.assign({}, EC.CHECK_EX[st.mode])); } }),
      h('button', { type: 'button', class: 'btn sm quiet', 'data-ecx-clearall': '1', text: 'Clear', onclick: () => again({ mode: st.mode }) }),
      h('button', { type: 'button', class: 'btn sm quiet', 'data-ecx-copy': '1', text: 'Copy the reading', onclick: () => copyText(EC.bedsideText3(inputOf()), 'Reading copied') })]),
    out]);
  paint();
  return fig;
}

/* ---------------------------------------------------------------- the labs */
function ecmoLabsFig() {
  const fig = h('figure', { class: 'an-fig ecx-fig ecx-labs', 'data-ecx': 'labs' });
  const gName = (g) => (EC.LAB_GROUPS.filter(x => x[0] === g)[0] || [])[1];
  const sec = (label, items, cls) => (items && items.length ? h('div', { class: 'ecx-ls' + (cls ? ' ' + cls : '') }, [h('h5', { text: label }), h('ul', {}, items.map(x => h('li', { text: x })))]) : null);
  const card = (L) => h('details', { class: 'ecx-lab', 'data-ecx-lab': L.id, 'data-g': L.g }, [
    h('summary', {}, [h('span', { class: 'ecx-ln', text: L.name }), h('span', { class: 'ecx-lg', text: gName(L.g) }), h('span', { class: 'ecx-lo', text: L.often })]),
    h('div', { class: 'ecx-lb' }, [
      h('p', { class: 'ecx-lr' }, [h('b', { text: 'Range. ' }), L.range]),
      h('p', {}, [h('b', { text: 'Why it is trended. ' }), L.why]),
      h('div', { class: 'ecx-l3' }, [sec('Confounders', L.conf, 'conf'), sec('When it is rising, consider', L.up, 'up'), sec('When it is falling, consider', L.down, 'down')]),
      h('p', { class: 'ecx-lt' }, [h('b', { text: 'Then. ' }), L.then])])]);
  const list = h('div', { class: 'ecx-ll', 'data-ecx-list': '1' });
  const draw = () => { const shown = EC.LABS.filter(L => ECX.lab === 'all' || L.g === ECX.lab); list.setAttribute('data-ecx-shown', String(shown.length)); evFill(list, shown.map(card)); };
  const all = (open) => list.querySelectorAll('details').forEach(d => { d.open = open; });
  evFill(fig, [
    h('div', { class: 'ecx-top' }, [rsSeg('Group', 'data-ecx-labg', [['all', 'All']].concat(EC.LAB_GROUPS.map(g => [g[0], g[1]])), ECX.lab, (x) => { ECX.lab = x; draw(); })]),
    h('div', { class: 'ck-acts' }, [h('button', { type: 'button', class: 'btn sm quiet', 'data-ecx-laball': 'open', text: 'Open all', onclick: () => all(true) }), h('button', { type: 'button', class: 'btn sm quiet', 'data-ecx-laball': 'close', text: 'Close all', onclick: () => all(false) })]),
    list]);
  draw();
  return fig;
}

/* ---------------------------------------------------------------- the console: a teaching layout of this guide's own */
function ecmoConsoleFig() {
  const C = ECX.cons;
  const fig = h('figure', { class: 'an-fig ecx-fig ecx-cons', 'data-ecx': 'console' });
  const SITE = { pven: 'before the pump', pint: 'pump to membrane', part: 'after the membrane', dp: 'across the membrane', svo2: 'drainage line', hb: 'drainage line', tven: 'from the patient', tart: 'to the patient', flow: 'on the tubing', rpm: 'you set this' };
  const STATE = { own: '', opt: 'Optional channel', ext: 'From another monitor', unk: 'Not confirmed' };
  const EXT = { pven: 'Read it from a separate pressure transducer, if your unit places one.', pint: 'Read it from a separate pressure transducer, if your unit places one.', part: 'Read it from a separate pressure transducer, if your unit places one.', dp: 'Work it out from two pressures either side of the membrane, if your unit monitors them.',
    svo2: 'Take it from a pre-membrane blood gas or a separate in-line monitor.', hb: 'Take it from the laboratory or a blood gas.', tven: 'Use the patient’s core temperature.', tart: 'Read it on the heater-cooler.' };
  const fmt = (k, x) => (k === 'flow' || k === 'hb' || k === 'tven' || k === 'tart' || k === 'sweep' ? x.toFixed(1) : (k === 'fdo2' ? x.toFixed(2) : String(Math.round(x)).replace('-', '−')));
  const body = h('div', { class: 'ecx-cbody' });
  const draw = () => {
    const dev = EC.consoleOf(C.dev), sc = EC.CSCEN.filter(s => s.id === C.scen)[0] || EC.CSCEN[0];
    fig.setAttribute('data-ecx-dev', dev.id); fig.setAttribute('data-ecx-scen', sc.id); fig.setAttribute('data-ecx-sel', C.sel);
    const tile = (k, gas) => { const cv = EC.CVALS[k], hs = gas ? ['own', cv.l] : (dev.has[k] || ['ext', '']), stt = hs[0], lab = hs[1] || cv.l, hot = sc.hot.indexOf(k) >= 0;
      return h('button', { type: 'button', class: 'ecx-tile' + (stt !== 'own' ? ' off' : '') + (hot ? ' hot' : '') + (C.sel === k ? ' sel' : ''), 'data-ecx-tile': k, 'data-ecx-state': stt, 'data-ecx-label': lab, 'aria-pressed': String(C.sel === k),
        'aria-label': lab + ': ' + fmt(k, sc.v[k]) + (cv.u ? ' ' + cv.u : '') + '. What this value means', onclick: () => { C.sel = k; draw(); const inf = fig.querySelector('.ecx-info'); if (inf && inf.scrollIntoView && window.matchMedia && window.matchMedia('(max-width: 700px)').matches) inf.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } }, [
        h('span', { class: 'ecx-tk' }, [h('span', { text: lab }), h('span', { class: 'ecx-i', 'aria-hidden': 'true', text: 'i' })]),
        h('span', { class: 'ecx-tv' }, [h('b', { text: fmt(k, sc.v[k]) }), cv.u ? h('span', { text: cv.u }) : null]),
        h('span', { class: 'ecx-ts', text: stt !== 'own' ? STATE[stt] : (gas ? 'on the blender' : SITE[k]) })]); };
    /* v8.30: the tiles in the order this console gives them, then the ones it leaves to other monitors */
    const order = (dev.order || EC.CTILES).concat(EC.CTILES.filter(k => (dev.order || EC.CTILES).indexOf(k) < 0));
    const cv = EC.CVALS[C.sel], gasSel = C.sel === 'sweep' || C.sel === 'fdo2', hs = gasSel ? ['own', cv.l] : (dev.has[C.sel] || ['ext', '']);
    const onThis = gasSel ? 'Set on the gas blender and flowmeter beside the pump, whatever the console.'
      : (dev.id === 'generic' ? null : hs[0] === 'own' ? 'On the ' + dev.name + ': shown as “' + hs[1] + '”.' : hs[0] === 'opt' ? 'On the ' + dev.name + ': an optional channel (' + hs[1] + '). Ask where your unit places it.'
        : hs[0] === 'ext' ? 'On the ' + dev.name + ': not on the console. ' + (EXT[C.sel] || 'Read it from a separate monitor.') : 'On the ' + dev.name + ': not confirmed for this guide. Check your console.');
    const row = (k, t) => h('div', { class: 'ecx-ir' }, [h('dt', { text: k }), h('dd', { text: t })]);
    evFill(body, [
      h('p', { class: 'ecx-devline', 'data-ecx-devline': dev.id }, [h('b', { text: dev.name + (dev.maker ? ' · ' + dev.maker : '') + '. ' }), dev.line]),
      dev.face ? h('p', { class: 'ecx-face', 'data-ecx-face': dev.id }, [h('b', { text: dev.id === 'generic' ? 'Start here. ' : 'How it is driven. ' }), dev.face]) : null,
      dev.id !== 'generic' ? ecConsPhoto(dev, draw) : null,
      h('div', { class: 'ecx-panel', 'data-ecx-panel': '1' }, [
        h('div', { class: 'ecx-bar' + (sc.alarm ? ' on' : ''), 'data-ecx-alarm': sc.alarm ? '1' : '0' }, [h('span', { class: 'ecx-al', text: sc.alarm ? '⚠ ' + sc.alarm : 'No alarms' }), h('span', { class: 'ecx-st', text: 'Mains · battery full · bubble sensor on' })]),
        h('div', { class: 'ecx-tiles', 'data-ecx-cols': dev.cols ? String(dev.cols) : null, 'data-ecx-order': order.join(' ') }, order.map(k => tile(k, false))),
        h('div', { class: 'ecx-gasrow' }, [h('span', { class: 'ecx-gl', text: 'Gas blender, beside the pump' }), h('div', { class: 'ecx-tiles two' }, [tile('sweep', true), tile('fdo2', true)])])]),
      h('p', { class: 'ecx-say', 'data-ecx-say': sc.id }, [h('b', { text: sc.name + '. ' }), sc.say]),
      h('section', { class: 'ecx-info', 'data-ecx-info': C.sel, 'aria-live': 'polite' }, [
        h('h4', {}, [cv.l + (hs[1] && hs[1] !== cv.l ? ' ' : ''), hs[1] && hs[1] !== cv.l ? h('span', { class: 'ecx-aka', text: '(' + hs[1] + ')' }) : null]),
        h('dl', {}, [row('What it is', cv.what), row('Usual', cv.usual), row('If it rises', cv.up), row('If it falls', cv.down), row('First move', cv.first)]),
        onThis ? h('p', { class: 'ecx-on', 'data-ecx-on': hs[0], text: onThis }) : null])]);
  };
  evFill(fig, [
    h('div', { class: 'ecx-top' }, [h('span', { class: 'rs-lab', text: 'Console' }), rsSeg('Console', 'data-ecx-devb', EC.CONSOLES.map(c => [c.id, c.name]), C.dev, (x) => { C.dev = x; draw(); })]),
    h('div', { class: 'ecx-top' }, [h('span', { class: 'rs-lab', text: 'Show' }), rsSeg('Scenario', 'data-ecx-scenb', EC.CSCEN.map(s => [s.id, s.name]), C.scen, (x) => { C.scen = x; const s = EC.CSCEN.filter(q => q.id === x)[0]; if (s && s.hot.length) C.sel = s.hot[0]; draw(); })]),
    body,
    h('figcaption', { class: 'fine', text: 'A teaching layout with illustrative numbers. It is not a picture of any manufacturer’s screen: labels and availability follow each maker’s published documents, and your unit’s set-up decides what is connected.' })]);
  draw();
  return fig;
}

function ecmoWidget2(kind) {
  if (kind === 'ecmocheck') return ecmoCheckFig();
  if (kind === 'ecmolabs') return ecmoLabsFig();
  if (kind === 'ecmoconsole') return ecmoConsoleFig();
  return null;
}
