/* ------------------------------------------------------------------ v8.16: the intubation buddy, and the Procedures tree
   rsibuddy        patient in, plan out: briefing, drugs, tube and blade, ventilator, the first hour; saves as a one-page sheet
   prochub:<key>   a group's page: each procedure as a card, with its sites as chips that open the page on that site
   proccats        the groups as rows, on Before you start
   What is typed lives in BS for the session and nowhere else. */
const BS = { sex: 'm', cm: '', kg: '', hu: 'cm', wu: 'kg', age: '', spo2: '', sbp: '', hr: '', ph: '', hco3: '', scen: 'std', shock: false, diff: false, bronch: false, nosux: false, ind: 'auto', nmb: 'roc', ketConc: 50, ex: '' };
const BS0 = Object.assign({}, BS);
function buddyWidget(kind) {
  if (kind === 'rsibuddy') return buddyFig();
  if (kind === 'proccats') return procCatsFig();
  if (typeof kind === 'string' && kind.indexOf('prochub:') === 0) return procHubFig(kind.slice(8));
  return null;
}
/* the engine works in cm and kg; the boxes may be in inches and pounds */
const bsIn = () => { const n = (v) => parseFloat(String(v).replace(',', '.')), blank = (v) => String(v).trim() === '';
  return Object.assign({}, BS, { cm: blank(BS.cm) ? '' : (BS.hu === 'in' ? n(BS.cm) * 2.54 : BS.cm), kg: blank(BS.kg) ? '' : (BS.wu === 'lb' ? n(BS.kg) / 2.2046 : BS.kg) }); };
function buddyFig() {
  const fig = h('figure', { class: 'an-fig pr-fig bd-fig', 'data-bd': '1' }), out = h('div', { class: 'bd-out', 'data-bd-out': '1', 'aria-live': 'polite' });
  const again = () => fig.replaceWith(buddyFig());
  const amt = (d) => (d.lo === d.hi ? d.lo : d.lo + '–' + d.hi) + ' ' + d.unit, ml = (d) => (d.mlLo === d.mlHi ? d.mlLo : d.mlLo + '–' + d.mlHi) + ' mL';
  const drow = (d, tag, on) => h('div', { class: 'rs-drow bd-drow' + (on ? ' on' : ''), role: 'row', 'data-bd-drug': d.id, 'data-lo': String(d.lo), 'data-hi': String(d.hi), 'data-ml': String(d.mlHi), 'data-on': on ? '1' : '0' }, [
    h('span', { class: 'rs-d-n', role: 'cell' }, [h('span', {}, [d.name, tag ? h('i', { class: 'bd-tag', text: tag }) : null]), h('small', { text: (d.perKg[0] === d.perKg[1] ? d.perKg[0] : d.perKg[0] + '–' + d.perKg[1]) + ' ' + d.unit + '/kg · ' + d.basis + ' weight, ' + d.kg.toFixed(0) + ' kg' })]),
    h('b', { class: 'rs-d-mg', role: 'cell', text: amt(d) }), h('span', { class: 'rs-d-ml', role: 'cell' }, [h('span', { text: ml(d) }), h('small', { text: 'of ' + d.conc + ' ' + d.unit + '/mL' })])]);
  const tile = (label, big, small, attr) => h('span', { class: 'pr-num bd-tile', [attr || 'data-bd-t']: String(big) }, [h('i', { text: label }), h('b', { text: String(big) }), small ? h('small', { text: small }) : null]);
  const card = (key, title, kids) => h('section', { class: 'bd-card', 'data-bd-card': key }, [h('h4', { text: title })].concat(kids));
  const paint = () => {
    const b = RK.buddy(bsIn()); ['data-vt', 'data-rr', 'data-tube', 'data-depth', 'data-ind', 'data-nmb', 'data-shock', 'data-peep', 'data-pbw'].forEach(a => out.removeAttribute(a));
    if (b.need) { out.setAttribute('data-state', 'need'); evFill(out, [h('p', { class: 'ck-need', text: 'Enter a height and a weight to build the plan, or pick an example.' })]); return; }
    if (b.error) { out.setAttribute('data-state', 'error'); evFill(out, [h('p', { class: 'pr-err', text: b.error + '.' })]); return; }
    const W = b.W, v = b.vent, pick = (rows, id) => rows.filter(x => x.id === id)[0];
    out.setAttribute('data-state', 'ok'); out.setAttribute('data-vt', String(v.vt)); out.setAttribute('data-rr', String(v.rr)); out.setAttribute('data-peep', v.peepTxt); out.setAttribute('data-tube', b.tube.size); out.setAttribute('data-depth', String(b.tube.depth));
    out.setAttribute('data-ind', b.ind.pick); out.setAttribute('data-nmb', b.nmb.pick); out.setAttribute('data-shock', b.shock ? '1' : b.risk ? 'risk' : '0'); out.setAttribute('data-pbw', W.ibw.toFixed(1));
    const indRows = [pick(b.ind.rows, b.ind.pick)].concat(b.ind.rows.filter(x => x.id !== b.ind.pick)), nmbRows = [pick(b.nmb.rows, b.nmb.pick)].concat(b.nmb.rows.filter(x => x.id !== b.nmb.pick && !(x.id === 'sux' && b.nmb.nosux)));
    evFill(out, [
      h('p', { class: 'rs-wts bd-wts', 'data-bd-wts': '1' }, ['Actual ', h('b', { text: Math.round(W.tbw) + ' kg' }), ' · predicted ', h('b', { text: W.ibw.toFixed(0) + ' kg' }), ' · adjusted ', h('b', { text: W.adj.toFixed(0) + ' kg' }), ' · BMI ', h('b', { text: W.bmi.toFixed(0) }), ' · ', RK.scen(b.scen).name, b.shock ? ' · doses for shock' : '']),
      b.alerts.length ? h('div', { class: 'bd-alerts', 'data-bd-alerts': String(b.alerts.length) }, b.alerts.map(a => h('div', { class: 'bd-alert', 'data-bd-alert': a.id }, [h('b', { text: a.title }), h('span', { text: a.text })]))) : null,
      h('section', { class: 'bd-brief', 'data-bd-brief': '1' }, [h('div', { class: 'bd-bh' }, [h('h4', { text: 'The plan, said aloud before the drugs' }), h('button', { type: 'button', class: 'btn sm', 'data-bd-save': '1', text: 'Save the plan', onclick: () => saveFile('intubation-plan.html', RK.sheet(bsIn()), 'text/html') })]),
        h('dl', {}, b.brief.reduce((a, x) => a.concat([h('dt', { text: x[0] }), h('dd', { 'data-bd-line': x[0], text: x[1] })]), []))]),
      h('div', { class: 'bd-cards' }, [
        card('drugs', 'Drugs', [h('div', { class: 'rs-drugs', role: 'table', 'aria-label': 'Doses for this patient' }, [].concat(
            b.pre ? [h('div', { class: 'rs-kind', role: 'row', text: 'Three minutes ahead, if the pressure surge matters' }), drow(b.pre, '', false)] : [],
            [h('div', { class: 'rs-kind', role: 'row', text: 'Induction' })], indRows.map((d, i) => drow(d, i ? 'or' : (b.ind.pick === b.ind.auto ? 'suggested' : 'chosen'), !i)),
            [h('div', { class: 'rs-kind', role: 'row', text: 'Paralytic' })], nmbRows.map((d, i) => drow(d, i ? 'or' : '', !i)),
            b.rev ? [h('div', { class: 'rs-kind', role: 'row', text: 'Within reach' }), drow(b.rev, '', false)] : [])),
          h('p', { class: 'fine', 'data-bd-why': 'ind', text: b.ind.why + ' ' + b.nmb.why }), b.ind.warn ? h('p', { class: 'pr-err', 'data-bd-warn': 'pro', text: 'Propofol in shock: choose etomidate or ketamine unless there is a reason not to.' }) : null, b.nmb.warn ? h('p', { class: 'pr-err', 'data-bd-warn': 'sux', text: b.nmb.warn }) : null,
          h('div', { class: 'pr-nums' }, b.push.map(p => h('span', { class: 'pr-num bd-tile', 'data-bd-push': p.name }, [h('i', { text: p.name + ', push dose · ' + p.conc }), h('b', { text: p.dose }), h('small', { text: p.mix })])))]),
        card('tube', 'Tube, blade, rescue', [h('div', { class: 'pr-nums' }, [
            tile('Tube', b.tube.size, 'a ' + b.tube.ready + ' ready', 'data-bd-tube'), tile('Depth at the teeth', b.tube.depth + ' cm', 'by height; the 21/23 rule says ' + b.tube.rule, 'data-bd-depth'),
            tile('Blade', b.blade.first, 'Tube ' + b.blade.with, 'data-bd-blade'), tile('Also open', b.blade.ready, b.blade.dl, 'data-bd-ready'),
            tile('Plan B', b.rescue.sga, b.rescue.band + (b.rescue.note ? '; ' + b.rescue.note : ''), 'data-bd-sga'), tile('Plan C', 'Front of neck', b.rescue.fona, 'data-bd-fona')]),
          h('p', { class: 'fine', text: b.tube.why + ' ' + b.blade.why + (b.tube.far ? ' This height puts the depth well away from the 21/23 rule: trust the height.' : '') })]),
        card('vent', 'First ventilator settings', [h('div', { class: 'pr-nums' }, [
            tile('Mode', v.mode, '', 'data-bd-mode'), tile('Tidal volume', v.vt + ' mL', v.perKg + ' mL/kg predicted · range ' + v.vtLo + '–' + v.vtHi, 'data-bd-vt'), tile('Rate', String(v.rr), v.rrLo + '–' + v.rrHi + ' · ' + v.mv + ' L/min', 'data-bd-rr'),
            tile('PEEP', v.peepTxt, 'cm H₂O', 'data-bd-peep'), tile('FiO₂', v.fio2, 'then down to ' + v.sat, 'data-bd-fio2'), tile('I:E', v.ie, '', 'data-bd-ie')]),
          h('ul', { class: 'bd-notes' }, v.notes.concat(v.goals).map(t => h('li', { text: t })))]),
        card('after', 'The first hour', [h('div', { class: 'rs-drugs', role: 'table', 'aria-label': 'Infusions after the tube' }, b.after.map((a, i) => h('div', { class: 'rs-drow bd-drow' + (i < 2 ? ' on' : ''), role: 'row', 'data-bd-inf': a.id }, [
            h('span', { class: 'rs-d-n', role: 'cell' }, [h('span', {}, [a.name, i === 2 ? h('i', { class: 'bd-tag', text: 'or' }) : null]), h('small', { text: a.dose + '. ' + a.note })]), h('b', { class: 'rs-d-mg', role: 'cell', 'data-bd-rate': a.rate, text: a.rate }), h('span', { class: 'rs-d-ml', role: 'cell' }, [h('small', { text: 'of ' + a.bag })])]))),
          h('p', { class: 'fine', text: b.afterNote })])])]);
  };
  const inp = (key, label, unit, ph) => { const id = uid('bd'); return h('div', { class: 'ck-f' }, [h('label', { for: id, text: label }), h('span', { class: 'ck-in' }, [h('input', { type: 'text', inputmode: 'decimal', id: id, value: String(BS[key]), placeholder: ph || '', 'data-bd-in': key, autocomplete: 'off', oninput: (e) => { BS[key] = e.target.value; paint(); } }), unit ? h('span', { class: 'ck-u', text: unit }) : null])]); };
  const segf = (label, attr, opts, cur, pick, cls) => h('div', { class: 'ck-f bd-segf ' + (cls || '') }, [h('span', { class: 'ck-lab', text: label }), rsSeg(label, attr, opts, cur, pick)]);
  const conv = (key, unitKey, to, f) => { const x = parseFloat(String(BS[key]).replace(',', '.')); if (BS[unitKey] !== to && isFinite(x)) BS[key] = String(Math.round(f(x))); BS[unitKey] = to; again(); };
  const unit = (key, unitKey, a, b, f, g) => h('div', { class: 'seg rs-seg bd-unit', role: 'radiogroup', 'aria-label': 'Unit' }, [[a, f], [b, g]].map(o => h('button', { type: 'button', class: 'ch', role: 'radio', 'aria-checked': String(BS[unitKey] === o[0]), ['data-bd-' + unitKey]: o[0], text: o[0], onclick: () => conv(key, unitKey, o[0], o[1]) })));
  const meas = (key, label, ph, unitKey, a, b, f, g) => { const id = uid('bd'); return h('div', { class: 'ck-f bd-meas' }, [h('label', { for: id, text: label }), h('span', { class: 'bd-mrow' }, [h('span', { class: 'ck-in' }, [h('input', { type: 'text', inputmode: 'decimal', id: id, value: String(BS[key]), placeholder: ph, 'data-bd-in': key, autocomplete: 'off', oninput: (e) => { BS[key] = e.target.value; paint(); } })]), unit(key, unitKey, a, b, f, g)])]); };
  const tg = (key, label) => cmToggle('data-bd-tg', key, label, BS[key], (on) => { BS[key] = on; paint(); });
  evFill(fig, [
    h('div', { class: 'ab-ex bd-ex' }, [h('span', { class: 'ck-lab', text: 'Examples' })].concat(RK.EXAMPLES.map(x => h('button', { type: 'button', class: 'ch', 'aria-pressed': String(BS.ex === x.id), 'data-bd-ex': x.id, text: x.label, onclick: () => { Object.assign(BS, BS0, x.v, { ex: x.id }); again(); } })),
      [h('button', { type: 'button', class: 'btn sm quiet', 'data-bd-clear': '1', text: 'Clear', onclick: () => { Object.assign(BS, BS0); again(); } })])),
    h('div', { class: 'ab-groups bd-groups' }, [
      h('fieldset', { class: 'ab-g', 'data-bd-g': 'pt' }, [h('legend', { text: 'Patient' }), h('div', { class: 'bd-row' }, [segf('Sex', 'data-bd-sex', [['m', 'Male'], ['f', 'Female']], BS.sex, (x) => { BS.sex = x; paint(); }),
        meas('cm', 'Height', BS.hu === 'in' ? '69' : '175', 'hu', 'cm', 'in', (x) => x * 2.54, (x) => x / 2.54), meas('kg', 'Weight', BS.wu === 'lb' ? '176' : '80', 'wu', 'kg', 'lb', (x) => x / 2.2046, (x) => x * 2.2046), inp('age', 'Age', 'y', '')]),
        h('p', { class: 'ab-hint', text: 'Height sets the tube depth, the tidal volume and the rocuronium; weight sets the rest.' })]),
      h('fieldset', { class: 'ab-g', 'data-bd-g': 'now' }, [h('legend', { text: 'Right now' }), h('div', { class: 'ck-grid' }, [inp('spo2', 'SpO₂', '%', ''), inp('sbp', 'Systolic', 'mm Hg', ''), inp('hr', 'Heart rate', '/min', ''), inp('ph', 'pH', '', ''), inp('hco3', 'Bicarbonate', 'mEq/L', '')]),
        h('p', { class: 'ab-hint', text: 'All optional. They set the warnings, and a systolic under 90 switches to shock doses.' })]),
      h('fieldset', { class: 'ab-g', 'data-bd-g': 'sit' }, [h('legend', { text: 'Situation' }), rsSeg('Situation', 'data-bd-scen', RK.SCEN.map(s => [s.id, s.name]), BS.scen, (x) => { BS.scen = x; if (BS.ind !== 'auto') { BS.ind = 'auto'; again(); } else paint(); }),
        h('div', { class: 'bd-tgs' }, [tg('shock', 'In shock or on a pressor'), tg('diff', 'Difficult anatomy expected'), tg('bronch', 'Bronchoscopy likely'), tg('nosux', 'No succinylcholine')]),
        h('p', { class: 'ab-hint', text: 'The situation sets the ventilator and the suggested induction agent.' })]),
      h('fieldset', { class: 'ab-g', 'data-bd-g': 'choice' }, [h('legend', { text: 'Your choices' }), h('div', { class: 'bd-row' }, [
        segf('Induction', 'data-bd-ind', [['auto', 'Suggest'], ['eto', 'Etomidate'], ['ket', 'Ketamine'], ['pro', 'Propofol']], BS.ind, (x) => { BS.ind = x; paint(); }, 'wide'),
        segf('Paralytic', 'data-bd-nmb', [['roc', 'Rocuronium'], ['sux', 'Succinylcholine']], BS.nmb, (x) => { BS.nmb = x; paint(); }, 'wide'),
        segf('Ketamine vial, mg/mL', 'data-bd-ket', [[10, '10'], [50, '50'], [100, '100']], BS.ketConc, (x) => { BS.ketConc = x; paint(); })])])]),
    out]);
  paint();
  return fig;
}

/* -------------------------------------------------------------------- a group's page */
const HUB_SECS = [['sec-assess', 'Assess'], ['sec-preox', 'Preoxygenate'], ['sec-induct', 'Drugs'], ['sec-tube', 'The tube'], ['sec-fail', 'Failed airway'], ['sec-check', 'Checklist']];
function procHubFig(key) {
  const hb = (PK.HUBS || []).filter(x => x.key === key)[0]; if (!hb) return null;
  const go = (id, term) => () => { learnTerm = ''; setMode('learn', { topic: id, term: term || '' }); };
  return h('figure', { class: 'an-fig pr-fig ph-fig', 'data-ph-hub': key }, hb.ids.map(id => { const t = PK.learnTopics[id], r = PK.P[id];
    const secs = id === 'proc_rsi' ? HUB_SECS : (PK.hubSecs || {})[id];
    const chips = secs ? secs.map(s => h('button', { type: 'button', class: 'ch', 'data-ph-sec': s[0], text: s[1], onclick: go(id, s[0]) }))
      : r && r.aps && r.aps.length ? r.aps.map(a => h('button', { type: 'button', class: 'ch', 'data-ph-ap': id + ':' + a.id, text: a.name, onclick: () => { PRS.ap[id] = a.id; go(id, 'ap-' + id)(); } })) : [];
    return h('article', { class: 'ph-card', 'data-ph': id }, [
      h('button', { type: 'button', class: 'ph-go', 'data-ph-go': id, onclick: go(id) }, [h('span', { class: 'ph-tx' }, [h('b', { text: t.title }), h('span', { text: t.kicker || '' })])]),
      chips.length ? h('div', { class: 'ph-sites' }, [h('i', { text: secs ? 'Jump to' : r.apLabel })].concat(chips)) : null]); }));
}
function procCatsFig() {
  return h('figure', { class: 'an-fig pr-fig ph-cats', 'data-pc': String((PK.HUBS || []).length) }, [h('div', { class: 'ix-list' }, (PK.HUBS || []).map(hb =>
    h('button', { type: 'button', class: 'ix-row', 'data-pc-go': hb.id, onclick: () => { learnTerm = ''; setMode('learn', { topic: hb.id }); } }, [h('span', { class: 'ix-tx' }, [h('span', { class: 'ix-t', text: hb.title }), h('span', { class: 'ix-s', text: hb.ids.map(PK.short).join(' · ') })]), h('span', { class: 'ln-n', text: String(hb.ids.length) })])))]);
}
