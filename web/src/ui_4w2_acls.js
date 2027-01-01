/* ========================================================================== the ACLS buddy (v8.43)
   One figure for the page in src/acls.js: a toggle between four pathways (cardiac arrest, a fast rhythm, a slow rhythm,
   after ROSC) that never stops the arrest clock.

   The arrest pathway is a record of timed events (PFT_ACLS.state reads it). The page shows the time since the start, a
   card saying what the team is doing now and what this cycle is for, the count-down to the next rhythm check, and three
   large buttons for the outcome of a rhythm check (shock given, no shock, ROSC). Drugs, access and the airway are logged
   with one tap each; the time since the last epinephrine runs beside its count. Under them are the record, newest first,
   with Undo, Copy and End. A tick each second moves the clocks; when something becomes due (a rhythm check, epinephrine,
   atropine) the card is redrawn and, if alerts are on, the device sounds and buzzes. A metronome can click at 110 a minute
   while compressions are going.

   The record holds times and events and no name. It is kept on this device (AC_KEY) so that a reload or a sleeping phone
   does not lose the clock, until Clear empties it. The sound uses the recorder's audio (srPrime), the clock its test hook
   (srClock), and the screen is asked to stay awake while compressions are going (srWake). */
const ACL = window.PFT_ACLS;
const AC_KEY = 'pcd.acls.v1', AC_SND = 'pcd.aclssound.v1';
const ACS = { rec: null, mode: 'arrest', tachy: {}, brady: {}, snd: null, timer: 0, sig: '', metro: 0, next: 0, open: {}, kept: true };
function acLoad() { if (ACS.rec) return ACS.rec; let r = null; try { r = JSON.parse(window.localStorage.getItem(AC_KEY) || 'null'); } catch (e) { r = null; }
  ACS.rec = r && Array.isArray(r.ev) ? Object.assign(ACL.blank(), r) : ACL.blank(); return ACS.rec; }
function acSave() { try { window.localStorage.setItem(AC_KEY, JSON.stringify(ACS.rec)); ACS.kept = true; } catch (e) { ACS.kept = false; } }
function acSound() { if (!ACS.snd) { let v = null; try { v = JSON.parse(window.localStorage.getItem(AC_SND) || 'null'); } catch (e) { v = null; } ACS.snd = Object.assign({ alert: true, metro: false }, v || {}); } return ACS.snd; }
function acSoundSet(k, on) { acSound()[k] = !!on; try { window.localStorage.setItem(AC_SND, JSON.stringify(ACS.snd)); } catch (e) { /* for this visit only */ } srPrime(); if (k === 'alert' && on) acBeep('soft'); acMetro(); render(); }
/* a signature of everything that is not a moving clock: when it changes, the page is redrawn */
function acSig(rec, now) { const s = ACL.state(rec, now), p = ACL.prompt(rec, now), a = ACL.atropine(rec, now); return [p.phase, p.tasks.join('|'), s.epiStatus, a.status, rec.ev.length, (rec.atro || []).length].join('~'); }
function acBeep(kind) { if (!acSound().alert) return false;
  try { if (navigator.vibrate) navigator.vibrate(kind === 'check' ? [260, 90, 260, 90, 260] : [200, 80, 200]); } catch (e) { /* no buzz on this device */ }
  try { const ac = SD.ac; if (!ac || ac.state !== 'running') return false; const t0 = ac.currentTime + 0.02;
    (kind === 'check' ? [880, 660, 880, 660, 880] : kind === 'due' ? [660, 880, 660] : [660, 880]).forEach((f, i) => { const o = ac.createOscillator(), g = ac.createGain(), t = t0 + i * 0.22; o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.32, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18); o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + 0.2); });
    return true; } catch (e) { return false; } }
/* the metronome: clicks scheduled a little ahead on the audio clock, while compressions are going and the figure is on the page */
function acMetro() {
  const want = () => acSound().metro && ACL.state(acLoad(), srClock()).running && !!document.querySelector('[data-acls]');
  if (!want()) { clearInterval(ACS.metro); ACS.metro = 0; return; } if (ACS.metro) return; srPrime(); ACS.next = 0;
  ACS.metro = setInterval(() => { if (!want()) { clearInterval(ACS.metro); ACS.metro = 0; return; } const ac = SD.ac; if (!ac || ac.state !== 'running') return;
    if (ACS.next < ac.currentTime) ACS.next = ac.currentTime + 0.05;
    while (ACS.next < ac.currentTime + 0.3) { try { const o = ac.createOscillator(), g = ac.createGain(), t = ACS.next; o.type = 'square'; o.frequency.value = 1000; g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
      o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + 0.05); } catch (e) { /* skip this click */ } ACS.next += 60 / ACL.RATE; } }, 100);
}
/* one event into the record */
function acDo(k, x) { const rec = acLoad(), last = rec.ev[rec.ev.length - 1]; srPrime(); if (last && last.k === k && k !== 'note' && srClock() - last.t < 1500) return;   // a double tap is one event
  rec.ev.push(x ? { t: srClock(), k: k, x: x } : { t: srClock(), k: k }); acSave(); ACS.sig = acSig(rec, srClock()); acMetro(); render(); }
function acUndo() { const rec = acLoad(); if (!rec.ev.length) return; rec.ev.pop(); acSave(); ACS.sig = acSig(rec, srClock()); acMetro(); render(); }
function acClear() { const keepWt = acLoad().wt; ACS.rec = ACL.blank(); ACS.rec.wt = keepWt; ACS.tachy = {}; ACS.brady = {}; acSave(); ACS.sig = ''; acMetro(); render(); toast('Record cleared'); }
function acCopy(btn) {
  const t = ACL.text(acLoad(), srClock()); if (!t) return;
  const done = () => { toast('Record copied'); if (btn) { btn.textContent = 'Copied'; setTimeout(() => { btn.textContent = 'Copy the record'; }, 1800); } };
  const pick = () => { const pre = $('ac-text'); if (!pre) return; pre.hidden = false; pre.textContent = t; const r = document.createRange(); r.selectNodeContents(pre); const s = window.getSelection(); s.removeAllRanges(); s.addRange(r); toast('Copying is blocked here. The record is selected: press Ctrl or ⌘ with C.'); };
  const second = () => { if (legacyCopy(t)) done(); else pick(); };
  try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done, second); else second(); } catch (e) { second(); }
}
const acBig = (key, title, sub, cls, fn, attr) => h('button', Object.assign({ type: 'button', class: 'ac-big' + (cls ? ' ' + cls : ''), 'data-ac-do': key, onclick: fn }, attr || {}), [h('b', { text: title }), sub ? h('span', { text: sub }) : null]);
const acSeg = (name, key, items, cur, set) => h('div', { class: 'ac-q' }, [h('span', { class: 'nod-l', text: name }), h('div', { class: 'seg ac-seg', role: 'radiogroup', 'aria-label': name }, items.map(it =>
  h('button', { type: 'button', class: 'ch', role: 'radio', 'aria-checked': String(cur === it[0]), 'data-ac-pick': key + ':' + it[0], text: it[1], onclick: () => set(it[0]) })))]);
function acWeight() { const rec = acLoad();
  return h('label', { class: 'ac-wt' }, [h('span', { class: 'nod-l', text: 'Weight, kg (optional)' }), h('input', { type: 'text', inputmode: 'decimal', class: 'ac-in', 'data-ac-wt': '1', autocomplete: 'off', value: rec.wt || '', 'aria-label': 'Weight in kilograms, to work out doses',
    onchange: (e) => { rec.wt = e.target.value.trim(); acSave(); render(); } })]); }
function acRefs(kind) { return h('div', { class: 'ac-refs', 'data-ac-refs': kind }, ACL.REF[kind].map(r => { const id = kind + ':' + r[0];
  return h('details', { class: 'ac-ref', open: ACS.open[id] ? true : null, 'data-ac-ref': r[0], ontoggle: (e) => { ACS.open[id] = e.target.open; } }, [h('summary', { text: r[0] }), h('ul', {}, r[1].map(x => h('li', { text: x })))]); })); }
function acCard(c, extra) { return h('div', { class: 'ac-card' + (c.tone ? ' ' + c.tone : '') + (c.ask ? ' ask' : ''), 'data-ac-card': c.ask || c.head }, [h('h4', { text: c.head }),
  c.list ? h('ul', { class: 'ac-signs' }, c.list.map(x => h('li', { text: x }))) : null, c.lines ? h('ul', {}, c.lines.map(x => h('li', { text: x }))) : null,
  c.warn ? h('p', { class: 'ac-warn', 'data-ac-warn': '1' }, [h('b', { text: 'Do not. ' }), c.warn]) : null, extra || null,
  c.after ? h('div', { class: 'ac-after' }, [h('h5', { text: c.after.head }), h('ul', {}, c.after.lines.map(x => h('li', { text: x })))]) : null]); }

/* ---------------------------------------------------------------- the four panels */
function acArrest(rec, now, s, p) {
  const L = ACL.lido(rec.wt), R = ACL.rows(rec), lastRow = R[R.length - 1], epiHot = s.epiStatus === 'now' || s.epiStatus === 'window' || s.epiStatus === 'due';
  const epiText = !s.epi ? (s.epiStatus === 'now' ? 'give now' : 'none yet') : s.epiStatus === 'wait' ? 'next in ' + ACL.clock(s.epiIn) : s.epiStatus === 'window' ? 'can be repeated' : s.epiStatus === 'due' ? 'due' : '';
  const tile = (key, label, n, sub, hot) => h('div', { class: 'ac-tile' + (hot ? ' hot' : ''), 'data-ac-tile': key, 'data-n': String(n) }, [h('span', { class: 'nod-l', text: label }), h('b', { text: String(n) }), sub]);
  const nowCard = h('div', { class: 'ac-now', 'data-ac-now': p.phase, role: 'status', 'aria-live': 'polite' }, [h('h4', { text: p.head }),
    h('p', { class: 'ac-sub' }, p.phase === 'cpr' ? ['Rhythm check in ', h('b', { id: 'ac-left', class: 'ac-mono', text: ACL.clock(s.cycleLeft) })] : [p.sub]),
    p.phase === 'cpr' || (p.phase === 'check' && !s.first) ? h('span', { class: 'sr-bar ac-bar' }, [h('i', { id: 'ac-bar', style: 'width: ' + Math.round(100 * (ACL.CYCLE_S - s.cycleLeft) / ACL.CYCLE_S) + '%' })]) : null,
    p.tasks.length ? h('ul', { class: 'ac-tasks', 'data-ac-tasks': String(p.tasks.length) }, p.tasks.map(x => h('li', { text: x }))) : null]);
  const rhythm = !s.started ? h('div', { class: 'ac-rhythm one' }, [acBig('start', 'Start the clock', 'with the first compression', 'go', () => acDo('start'))])
    : s.ended ? null
    : s.rosc ? h('div', { class: 'ac-rhythm two' }, [acBig('torosc', 'Open After ROSC', 'airway, oxygen, pressure, ECG', 'go', () => { ACS.mode = 'rosc'; render(); }), acBig('rearrest', 'Pulse lost', 'restart CPR', 'warn', () => acDo('rearrest'))])
    : h('div', { class: 'ac-rhythm', 'data-ac-rhythm': s.checkDue ? 'due' : 'early' }, [acBig('shock', 'Shock given', 'VF or pulseless VT', 'shock', () => acDo('shock')), acBig('noshock', 'No shock', 'asystole or PEA', '', () => acDo('noshock')), acBig('rosc', 'ROSC', 'the pulse is back', 'go', () => acDo('rosc'))]);
  const drugs = s.running ? h('div', { class: 'ac-drugs' }, [
    acBig('epi', 'Epinephrine 1 mg', s.epi ? 'dose ' + (s.epi + 1) : 'first dose', epiHot ? 'hot' : '', () => acDo('epi')),
    acBig('amio', 'Amiodarone ' + (s.anti === 0 ? '300' : '150') + ' mg', s.anti === 0 ? 'first dose' : 'second dose', '', () => acDo('amio'), s.anti >= 2 ? { disabled: true } : null),
    acBig('lido', 'Lidocaine', s.anti === 0 ? L.first : L.second, '', () => acDo('lido'), s.anti >= 2 ? { disabled: true } : null),
    acBig('access', 'IV or IO access', s.access ? 'logged' : 'log it', '', () => acDo('access'), s.access ? { disabled: true } : null),
    acBig('airway', 'Advanced airway', s.airway ? 'logged' : 'log it', '', () => acDo('airway'), s.airway ? { disabled: true } : null)]) : null;
  const note = s.started && !s.ended ? h('div', { class: 'ac-note' }, [h('input', { type: 'text', class: 'ac-in', id: 'ac-note', autocomplete: 'off', spellcheck: 'false', maxlength: '120', placeholder: 'A note for the record (no names)', 'aria-label': 'A note for the record' }),
    h('button', { type: 'button', class: 'btn sm', 'data-ac-do': 'note', text: 'Add note', onclick: () => { const v = ($('ac-note').value || '').trim(); if (v) acDo('note', v); } })]) : null;
  const snd = acSound(), tog = (k, on, off) => h('button', { type: 'button', class: 'btn sm ac-tog', role: 'switch', 'aria-checked': String(!!snd[k]), 'data-ac-sound': k, text: snd[k] ? on : off, onclick: () => acSoundSet(k, !snd[k]) });
  const log = R.length ? h('ol', { class: 'ac-log', 'data-ac-log': String(R.length), reversed: true }, R.slice().reverse().map(r => h('li', { 'data-ac-ev': r.k }, [h('time', { class: 'ac-mono', text: r.at }), h('span', { class: 'ac-wall ac-mono', text: r.wall }), h('span', { text: r.text })]))) : null;
  return h('div', { class: 'ac-panel', 'data-ac-panel': 'arrest' }, [
    h('div', { class: 'ac-top' }, [h('div', { class: 'ac-total' }, [h('span', { class: 'nod-l', text: s.rosc ? 'Time to ROSC' : s.ended ? 'Length of the code' : 'Arrest clock' }), h('b', { id: 'ac-total', class: 'ac-mono', 'data-ac-total': String(s.elapsed), text: ACL.clock(s.elapsed) })]),
      h('div', { class: 'ac-sound' }, [tog('metro', 'Metronome on', 'Metronome off'), tog('alert', 'Alerts on', 'Alerts off')])]),
    nowCard, rhythm,
    s.started ? h('div', { class: 'ac-tiles' }, [tile('shocks', 'Shocks', s.shocks, null), tile('epi', 'Epinephrine', s.epi, h('span', { class: 'ac-num', id: 'ac-epi', text: (s.epi && s.running ? ACL.clock(s.epiSince) + ' ago · ' : '') + epiText }), s.running && epiHot),
      tile('anti', 'Antiarrhythmic', s.anti, s.anti ? h('span', { text: [s.amio ? 'amiodarone ' + s.amio : '', s.lido ? 'lidocaine ' + s.lido : ''].filter(Boolean).join(', ') }) : null), tile('cycle', 'Rhythm checks', s.cycle, null)]) : null,
    drugs, s.running ? acWeight() : null, note,
    log ? h('div', { class: 'ac-record' }, [h('div', { class: 'ac-row' }, [h('h5', { text: 'The record' }), !ACS.kept ? h('span', { class: 'fine', text: 'This device would not store it: it will not survive a reload.' }) : null]), log,
      h('pre', { class: 'ac-text', id: 'ac-text', hidden: true }),
      h('div', { class: 'ac-row' }, [
        h('button', { type: 'button', class: 'btn sm', 'data-ac-undo': lastRow.k, text: 'Undo: ' + lastRow.text.split('.')[0].slice(0, 40), onclick: acUndo }),
        (() => { const b = h('button', { type: 'button', class: 'btn sm primary', 'data-ac-copy': '1', text: 'Copy the record' }); b.addEventListener('click', () => acCopy(b)); return b; })(),
        s.ended ? null : ntTwoStep(h('button', { type: 'button', class: 'btn sm quiet', 'data-ac-end': '1', text: 'End the code' }), 'End the code?', () => true, () => acDo('end')),
        ntTwoStep(h('button', { type: 'button', class: 'btn sm quiet', 'data-ac-clear': '1', text: 'Clear' }), 'Clear the record?', () => true, acClear)])]) : null,
    acRefs('arrest')]);
}
function acTachy(rec) {
  const sel = ACS.tachy, set = (k) => (v) => { const order = ['stable', 'wide', 'regular'], i = order.indexOf(k); order.slice(i + 1).forEach(x => { delete sel[x]; }); sel[k] = v; render(); }, c = ACL.tachy(sel, rec.wt);
  return h('div', { class: 'ac-panel', 'data-ac-panel': 'tachy' }, [
    acSeg('The patient', 'stable', [[true, 'Stable'], [false, 'Unstable']], sel.stable, set('stable')),
    sel.stable === true ? acSeg('The QRS', 'wide', [[false, 'Narrow'], [true, 'Wide, 0.12 s or more']], sel.wide, set('wide')) : null,
    sel.stable === true && sel.wide != null ? acSeg('The rhythm', 'regular', sel.wide ? [[true, 'Regular and monomorphic'], [false, 'Irregular or polymorphic']] : [[true, 'Regular'], [false, 'Irregular']], sel.regular, set('regular')) : null,
    acCard(c), sel.stable === true && sel.wide === true && sel.regular === true ? acWeight() : null,
    sel.stable != null ? h('button', { type: 'button', class: 'lnk', 'data-ac-reset': 'tachy', text: 'Start again', onclick: () => { ACS.tachy = {}; render(); } }) : null, acRefs('tachy')]);
}
function acBrady(rec, now) {
  const sel = ACS.brady, c = ACL.brady(sel, rec.wt), a = ACL.atropine(rec, now);
  const atro = sel.compromise === true ? h('div', { class: 'ac-atro', 'data-ac-atro': a.status, 'data-n': String(a.n) }, [
    acBig('atro', 'Atropine 1 mg given', a.status === 'max' ? '3 mg in all: no more' : 'dose ' + (a.n + 1) + ' of 3', a.status === 'now' || a.status === 'window' ? 'hot' : '', () => { srPrime(); rec.atro = (rec.atro || []).concat([srClock()]); acSave(); ACS.sig = acSig(rec, srClock()); render(); }, a.status === 'max' ? { disabled: true } : null),
    h('p', { class: 'ac-sub' }, [h('b', { text: a.mg + ' mg given. ' }), h('span', { class: 'ac-num', id: 'ac-atro', text: a.status === 'wait' ? 'Can be repeated in ' + ACL.clock(a.wait) : a.status === 'window' ? 'Can be repeated now.' : a.status === 'max' ? 'Go on to pacing or an infusion.' : '' })]),
    a.n ? h('button', { type: 'button', class: 'lnk', 'data-ac-atro-undo': '1', text: 'Undo the last dose', onclick: () => { rec.atro.pop(); acSave(); ACS.sig = acSig(rec, srClock()); render(); } }) : null]) : null;
  return h('div', { class: 'ac-panel', 'data-ac-panel': 'brady' }, [
    acSeg('The patient', 'compromise', [[false, 'No compromise'], [true, 'Compromised']], sel.compromise, (v) => { sel.compromise = v; render(); }),
    acCard(c, atro), sel.compromise === true ? acWeight() : null,
    sel.compromise != null ? h('button', { type: 'button', class: 'lnk', 'data-ac-reset': 'brady', text: 'Start again', onclick: () => { ACS.brady = {}; render(); } }) : null, acRefs('brady')]);
}
function acRosc(rec, now, s) {
  const tick = rec.tick || (rec.tick = {});
  return h('div', { class: 'ac-panel', 'data-ac-panel': 'rosc' }, [
    s.rosc ? h('p', { class: 'ac-sub', 'data-ac-roscat': '1' }, [h('b', { text: 'ROSC at ' + ACL.wall(s.roscAt) + ', ' }), ACL.clock(s.elapsed) + ' into the arrest.']) : h('p', { class: 'ac-sub', text: 'Resuscitation goes on after the pulse returns, and most of this happens at once.' })]
    .concat(ACL.ROSC.map(g => h('div', { class: 'ac-group', 'data-ac-group': g[0] }, [h('h5', { text: g[0] })].concat(g[1].map(it => h('button', { type: 'button', class: 'ac-tick', role: 'checkbox', 'aria-checked': String(!!tick[it[0]]), 'data-ac-tick': it[0],
      onclick: () => { tick[it[0]] = !tick[it[0]]; acSave(); render(); } }, [h('span', { class: 'ac-box', 'aria-hidden': 'true', text: tick[it[0]] ? '✓' : '' }), h('span', {}, [h('b', { text: it[1] + '. ' }), it[2]])]))))))
    .concat([Object.keys(tick).some(k => tick[k]) ? h('button', { type: 'button', class: 'lnk', 'data-ac-reset': 'rosc', text: 'Untick all', onclick: () => { rec.tick = {}; acSave(); render(); } }) : null]));
}

/* ---------------------------------------------------------------- the figure, and the tick that moves its clocks */
function aclsFig() {
  const rec = acLoad(), now = srClock(), s = ACL.state(rec, now), p = ACL.prompt(rec, now);
  clearInterval(ACS.timer); ACS.sig = acSig(rec, now); srWake(s.running);
  const modes = [['arrest', 'Cardiac arrest', 'Arrest'], ['tachy', 'Tachycardia', 'Tachy'], ['brady', 'Bradycardia', 'Brady'], ['rosc', 'After ROSC', 'After ROSC']];
  const tabs = h('div', { class: 'ac-tabs', role: 'tablist', 'aria-label': 'Pathway' }, modes.map(m => h('button', { type: 'button', class: 'ac-tab', role: 'tab', 'aria-selected': String(ACS.mode === m[0]), 'aria-label': m[1], 'data-ac-mode': m[0], onclick: () => { ACS.mode = m[0]; render(); } }, [
    h('span', { class: 'ac-tl', text: m[1] }), h('span', { class: 'ac-ts', 'aria-hidden': 'true', text: m[2] }), m[0] === 'arrest' && s.started ? h('span', { class: 'ac-tabclock ac-mono' + (s.running ? ' live' : ''), id: 'ac-tabclock', text: ACL.clock(s.elapsed) }) : null])));
  const due = s.running && s.checkDue && ACS.mode !== 'arrest' ? h('button', { type: 'button', class: 'ac-call', 'data-ac-call': '1', text: 'Rhythm check is due: back to the arrest', onclick: () => { ACS.mode = 'arrest'; render(); } }) : null;
  const panel = ACS.mode === 'tachy' ? acTachy(rec) : ACS.mode === 'brady' ? acBrady(rec, now) : ACS.mode === 'rosc' ? acRosc(rec, now, s) : acArrest(rec, now, s, p);
  const fig = h('figure', { class: 'an-fig ec-fig ec-lab ac-fig', 'data-acls': ACS.mode, 'data-ac-phase': p.phase }, [tabs, due, panel]);
  const put = (id, t) => { const e = document.getElementById(id); if (e && e.textContent !== t) e.textContent = t; };
  ACS.timer = setInterval(() => { if (!document.body.contains(fig)) { clearInterval(ACS.timer); srWake(false); acMetro(); return; }
    const t = srClock(), was = ACS.sig.split('~'), sig = acSig(rec, t);
    if (sig !== ACS.sig) { const is = sig.split('~'); ACS.sig = sig;
      if (is[0] === 'check' && was[0] === 'cpr') acBeep('check'); else if (is[2] !== was[2] && (is[2] === 'window' || is[2] === 'due')) acBeep(is[2] === 'due' ? 'due' : 'soft'); else if (is[3] === 'window' && was[3] === 'wait') acBeep('soft');
      render(); return; }
    const st = ACL.state(rec, t); put('ac-total', ACL.clock(st.elapsed)); put('ac-tabclock', ACL.clock(st.elapsed)); put('ac-left', ACL.clock(st.cycleLeft));
    const bar = document.getElementById('ac-bar'); if (bar) bar.style.width = Math.round(100 * (ACL.CYCLE_S - st.cycleLeft) / ACL.CYCLE_S) + '%';
    if (st.epi && st.running) { const e = document.getElementById('ac-epi'); if (e) { const tail = e.textContent.split(' · ')[1] || ''; put('ac-epi', ACL.clock(st.epiSince) + ' ago · ' + (st.epiStatus === 'wait' ? 'next in ' + ACL.clock(st.epiIn) : tail)); } }
    const a = ACL.atropine(rec, t); if (a.status === 'wait') put('ac-atro', 'Can be repeated in ' + ACL.clock(a.wait)); }, 1000);
  setTimeout(acMetro, 0);   // once the figure is on the page
  return fig;
}
function aclsWidget(kind) { return ACL && kind === 'acls' ? aclsFig() : null; }
/* the screen lock is let go when the page is hidden: ask again when it is back and a code is still running */
document.addEventListener('visibilitychange', () => { if (ACL && document.visibilityState === 'visible' && document.querySelector('[data-acls]')) srWake(ACL.state(acLoad(), srClock()).running); });
/* the way in from the home page: the first of the quick rows */
function aclsIcon() { const svg = sv('svg', { viewBox: '0 0 64 48', class: 'ht-icon', 'aria-hidden': 'true' });
  svg.appendChild(sv('path', { d: 'M32 42 C14 30 8 22 8 14 a10 10 0 0 1 24-4 a10 10 0 0 1 24 4 C56 22 50 30 32 42 Z', class: 'hi-fill' }));
  svg.appendChild(sv('path', { d: 'M12 24 H24 L28 14 L34 32 L38 24 H52', class: 'hi-line' })); return svg; }
function homeAclsRow() {
  if (ED || !ACL) return null; const s = ACL.state(acLoad(), srClock());
  return h('button', { type: 'button', class: 'lib-row home-lib home-acls', 'data-home-acls': s.running ? 'running' : '1', onclick: () => setMode('learn', { topic: 'acls_buddy' }) }, [aclsIcon(),
    h('span', { class: 'lr-tx' }, [h('b', { text: 'ACLS buddy' }), h('span', { text: s.running ? 'A code is running: ' + ACL.clock(s.elapsed) : 'Arrest clock and the four pathways' })]), h('span', { class: 'lr-go', 'aria-hidden': 'true', text: '›' })]);
}
