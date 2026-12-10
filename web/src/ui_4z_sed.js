/* ------------------------------------------------------------------ v8.17: procedural sedation
   seddose    a weight in, the reference doses out (mg and mL/h)
   sedclock   when a dose can be judged: one strip per drug
   sedrec     the sedation recorder: assessment, time-stamped vitals, doses, infusions, events and recovery; the chart; the note
   The record lives in SD and, so that a reload or a locked phone does not lose it mid-procedure, in this browser's storage
   (pcd.sedrec.v1) until it is cleared. It holds no name, date of birth or record number, and nothing here asks for one.
   v8.19: the recorder asks for a reassessment when each dose is expected to peak (PFT_SED.checks): a panel under the clock, a sound
   and a buzz when a look falls due and again when it is overdue, a one-tap depth to answer it, and a bar on every other page of
   the guide while a record is running. */
const SK = window.PFT_SED;
const SR_KEY = 'pcd.sedrec.v1';
const SD = { rec: null, kept: true, tab: 'drug', drug: 'midaz', inf: 'propinf', more: false, at: '', vit: { hr: '', sbp: '', dbp: '', spo2: '', rr: '', co2: '', depth: '' }, amt: '', xname: '', xunit: 'mg', rate: '', evnote: '',
  ald: { act: 2, resp: 2, circ: 2, cons: 2, sat: 2 }, del: -1, clr: false, err: '', kg: '', old: false, timer: 0,
  snd: null, ac: null, rang: {}, rings: [], beepAt: 0, gw: 0, wake: null, nowake: false };
function sedWidget(kind) { return kind === 'seddose' ? sedDoseFig() : kind === 'sedclock' ? sedClockFig() : kind === 'sedrec' ? sedRecFig() : null; }
function srLoad() { if (SD.rec) return SD.rec; let r = null; try { r = JSON.parse(window.localStorage.getItem(SR_KEY) || 'null'); } catch (e) { r = null; }
  SD.rec = r && r.v === 1 && Array.isArray(r.log) && r.pre ? r : SK.newRecord(); if (!SD.rec.pre.mon) SD.rec.pre.mon = {}; return SD.rec; }
function srSave() { try { window.localStorage.setItem(SR_KEY, JSON.stringify(SD.rec)); SD.kept = true; } catch (e) { SD.kept = false; } return SD.kept; }
const srClock = () => (typeof window.__pftNow === 'function' ? window.__pftNow() : Date.now());
/* the time an entry is stamped with: now, or the clock time typed into "Time" (today; yesterday if that would be in the future) */
function srStamp() { const now = srClock(), m = /^(\d{1,2}):(\d{2})$/.exec(SD.at || ''); if (!m) return now; const d = new Date(now); d.setHours(+m[1], +m[2], 0, 0); let t = d.getTime(); if (t > now + 5 * 60000) t -= 86400000; return t; }
const srNum = (x) => String(Math.round(x * 100) / 100);

/* -------------------------------------------------------------------- v8.19: prompts
   A sound and a buzz when a reassessment falls due, again when it is 2 min overdue, and every 30 s after that until it is answered. */
const SR_SND = 'pcd.sedsound.v1';
function srSoundOn() { if (SD.snd === null) { let v = null; try { v = window.localStorage.getItem(SR_SND); } catch (e) { v = null; } SD.snd = v !== '0'; } return SD.snd; }
function srSoundSet(on) { SD.snd = !!on; try { window.localStorage.setItem(SR_SND, on ? '1' : '0'); } catch (e) { /* kept for this visit only */ } if (on) { srPrime(); srBeep('due'); } }
/* a browser lets a page make sound only after a tap, so every tap in the recorder readies it */
function srPrime() { try { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; if (!SD.ac) SD.ac = new AC(); if (SD.ac.state === 'suspended' && SD.ac.resume) SD.ac.resume(); } catch (e) { SD.ac = null; } }
function srBeep(level) { if (!srSoundOn()) return false;
  try { if (navigator.vibrate) navigator.vibrate(level === 'over' ? [220, 90, 220, 90, 220] : [220, 90, 220]); } catch (e) { /* no buzz on this device */ }
  try { const ac = SD.ac; if (!ac || ac.state !== 'running') return false; const t0 = ac.currentTime + 0.02;
    (level === 'over' ? [880, 660, 880, 660] : [660, 880]).forEach((f, i) => { const o = ac.createOscillator(), g = ac.createGain(), t = t0 + i * 0.24; o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.3, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2); o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + 0.22); });
    return true; } catch (e) { return false; } }
/* what is due, ringing once for each change. Called every second by the recorder, or by the watcher while another page is open. */
function srAlert(rec, now) { const k = SK.checks(rec, now), live = k.stale ? [] : k.due, seen = {}; let ring = '';
  live.forEach(c => { seen[c.id] = c.state; const was = SD.rang[c.id]; if (c.state === 'over' && was !== 'over') ring = 'over'; else if (c.state === 'due' && !was && ring !== 'over') ring = 'due'; });
  SD.rang = seen;
  if (!ring && k.alert === 'over' && now - SD.beepAt >= 30000) ring = 'over';
  if (ring) { SD.beepAt = now; SD.rings.push(ring); if (SD.rings.length > 200) SD.rings.shift(); srBeep(ring); }
  return k; }
/* keep the screen awake while a record is running and the recorder is in view; the browser may refuse, and that is fine */
function srWake(on) { if (SD.nowake) return;
  try { if (on) { if (!SD.wake && navigator.wakeLock && document.visibilityState === 'visible') { SD.wake = 1;
        navigator.wakeLock.request('screen').then((w) => { SD.wake = w; w.addEventListener('release', () => { if (SD.wake === w) SD.wake = null; }); }, () => { SD.wake = null; SD.nowake = true; }); } }
    else if (SD.wake && SD.wake.release) { const w = SD.wake; SD.wake = null; w.release().catch(() => { /* already gone */ }); } } catch (e) { SD.wake = null; SD.nowake = true; } }
const srCheckName = (c) => (c.kind === 'routine' ? 'Vital signs' : c.kind === 'flag' ? 'Recheck' : c.name);
/* when another page of the guide is open the record still asks: a bar at the foot of the screen that leads back to the recorder */
function sedWatchTick() { const rec = SD.rec, bar = document.getElementById('sed-alert'), stop = () => { if (bar) bar.hidden = true; clearInterval(SD.gw); SD.gw = 0; };
  if (!rec || !rec.log.length) { stop(); return; }
  if (document.querySelector('[data-sr]')) { if (bar) bar.hidden = true; return; }
  const k = srAlert(rec, srClock()); if (!k.open.length || k.stale) { stop(); return; }
  if (!k.alert) { if (bar) bar.hidden = true; return; }
  let b = bar; if (!b) { b = h('div', { id: 'sed-alert', class: 'sed-alert', role: 'alert' }, [h('span', { class: 'sa-t', 'data-sa-text': '1' }),
    h('button', { type: 'button', class: 'btn sm', 'data-sa-open': '1', text: 'Open the recorder', onclick: () => { srPrime(); b.hidden = true; setMode('learn', { topic: 'sed_record' }); } })]); document.body.appendChild(b); }
  b.hidden = false; b.setAttribute('data-sed-alert', k.alert);
  b.querySelector('[data-sa-text]').textContent = (k.alert === 'over' ? 'Sedation record: reassessment overdue. ' : 'Sedation record: reassess now. ') + k.due.map(c => srCheckName(c)).filter((n, i, a) => a.indexOf(n) === i).join(', ');
}
function sedWatchStart() { if (!SD.gw) SD.gw = setInterval(sedWatchTick, 1000); }
/* at start-up: a record left running by a reload or a locked phone goes on asking */
function sedWatchInit() { try { if (srLoad().log.length) sedWatchStart(); } catch (e) { /* nothing stored */ } }

/* -------------------------------------------------------------------- reference doses by weight */
function sedDoseFig() {
  const out = h('div', { class: 'sr-doses', 'data-sd-out': '1', 'aria-live': 'polite' }), id = uid('sd');
  const paint = () => { const r = SK.blank(SD.kg) ? { need: 1 } : SK.doses(SD.kg, SD.old); out.setAttribute('data-state', r.need ? 'need' : r.error ? 'error' : 'ok');
    evFill(out, r.need ? [h('p', { class: 'fine', text: 'Enter a weight to see each dose in mg and each infusion in mL/h.' })] : r.error ? [h('p', { class: 'fine sr-err', text: r.error })] : [eduTable({ head: ['Drug', 'Use', 'Dose', 'Note'], rows: r.rows })]); };
  const fig = h('figure', { class: 'an-fig pr-fig sr-fig sr-dosefig', 'data-sd': '1' }, [
    h('div', { class: 'bd-row' }, [h('div', { class: 'ck-f sr-w' }, [h('label', { for: id, text: 'Weight' }), h('span', { class: 'ck-in' }, [h('input', { type: 'text', inputmode: 'decimal', id: id, value: SD.kg, placeholder: '70', 'data-sd-kg': '1', autocomplete: 'off', oninput: (e) => { SD.kg = e.target.value; paint(); } }), h('span', { class: 'ck-u', text: 'kg' })])]),
      cmToggle('data-sd-old', 'old', 'Age 60 or over, frail, or ASA III–IV', SD.old, (on) => { SD.old = on; paint(); })]), out]);
  paint(); return fig;
}

/* -------------------------------------------------------------------- when a dose can be judged */
const SR_CLOCK = [['Midazolam', 2, 4, 'Push over 2 min; judge from 4 min, later if frail', null], ['Fentanyl', 1.5, 3, 'Reassess at 3–5 min', [5, 15]], ['Propofol', 0.5, 2, 'Slow increment; judge at about 2 min', null],
  ['Remimazolam', 1, 3, 'Over 1 min; at least 2 more. Peak 3–3.5 min', null], ['Dexmedetomidine load', 10, 10, 'Over 10 min, if given at all', null]];
function sedClockFig() {
  const W = 720, X0 = 150, X1 = W - 34, RH = 34, T0 = 26, H = T0 + SR_CLOCK.length * RH + 6, x = (m) => X0 + m / 15 * (X1 - X0);
  const svg = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'sr-clock', role: 'img', 'aria-label': 'Minutes from the start of a dose to the earliest time it can be judged, for five sedatives' });
  for (let m = 0; m <= 15; m++) { rsEl(svg, 'line', { x1: x(m), x2: x(m), y1: T0 - 4, y2: H - 4, class: 'sr-grid' + (m % 5 === 0 ? ' maj' : '') }); if (m % 5 === 0 || m === 2) rsEl(svg, 'text', { x: x(m), y: 12, 'text-anchor': 'middle', class: 'sr-ax' }, m + (m === 15 ? ' min' : '')); }
  SR_CLOCK.forEach((r, i) => { const y = T0 + i * RH;
    rsEl(svg, 'text', { x: X0 - 10, y: y + 14, 'text-anchor': 'end', class: 'sr-tx sr-name' }, r[0]);
    if (r[4]) rsEl(svg, 'rect', { x: x(r[4][0]), y: y + 2, width: x(r[4][1]) - x(r[4][0]), height: 14, rx: 3, class: 'sr-c-peak', 'data-sc-peak': r[0] });
    rsEl(svg, 'rect', { x: x(0), y: y + 2, width: Math.max(2, x(r[1]) - x(0) - 2), height: 14, rx: 3, class: 'sr-c-give' });
    if (r[2] > r[1]) rsEl(svg, 'rect', { x: x(r[1]), y: y + 2, width: x(r[2]) - x(r[1]) - 2, height: 14, rx: 3, class: 'sr-c-wait' });
    rsEl(svg, 'path', { d: 'M' + x(r[2]) + ' ' + (y - 1) + 'V' + (y + 19), class: 'sr-c-at', 'data-sc-at': String(r[2]) });
    rsEl(svg, 'text', { x: X0 + 2, y: y + 29, class: 'sr-ax' }, r[3] + (r[4] ? '. Breathing most depressed at 5–15 min' : '')); });
  return h('figure', { class: 'an-fig pr-fig sr-fig sr-clockfig', 'data-sc': String(SR_CLOCK.length) }, [h('div', { class: 'sr-chart-wrap' }, [svg]),
    h('p', { class: 'sr-legend' }, [h('span', {}, [h('i', { class: 'sw give' }), 'giving the dose']), h('span', {}, [h('i', { class: 'sw wait' }), 'waiting: give nothing']), h('span', {}, [h('i', { class: 'sw at' }), 'earliest time to judge it']), h('span', {}, [h('i', { class: 'sw peak' }), 'respiratory depression peaks'])]),
    h('p', { class: 'pr-cap', text: 'The earliest time a dose can be judged is not a time to repeat it. Poor circulation, frailty and other sedatives all move the line to the right.' })]);
}

/* -------------------------------------------------------------------- the chart: an anaesthesia record's grid */
const SR_EV = { timeout: 'T', start: 'S', end: 'E', pause: 'P', recov: 'R', handoff: 'H', fluid: 'F', note: 'N' };
function srChart(rec) {
  const L = rec.log; if (!L.length) return h('p', { class: 'fine sr-empty', text: 'The chart draws itself from the first entry: pressure as arrowheads, heart rate as dots, saturation above, drugs along the bottom.' });
  const sum = SK.summary(rec), vit = L.filter(e => e.k === 'vit'), MIN = 60000, t0 = Math.floor(rec.t0 / (5 * MIN)) * 5 * MIN, last = L[L.length - 1].t;
  const t1 = Math.max(t0 + 30 * MIN, Math.ceil((last + MIN) / (5 * MIN)) * 5 * MIN), span = (t1 - t0) / MIN, step = span <= 60 ? 5 : span <= 120 ? 10 : span <= 240 ? 15 : 30, lab = span <= 30 ? 5 : span <= 60 ? 10 : span <= 120 ? 20 : span <= 240 ? 30 : 60;
  const infIds = sum.rates.map(e => e.id).filter((id, i, a) => a.indexOf(id) === i), lanes = sum.totals.map(d => ({ k: 'drug', id: d.id, name: d.name.replace(', topical', ''), unit: d.unit })).concat(infIds.map(id => ({ k: 'inf', id: id, name: SK.inf(id).name.replace('Dexmedetomidine', 'Dexmed.').replace(' infusion', ' inf.'), unit: SK.inf(id).unit })));
  const W = 760, X0 = 96, X1 = W - 14, x = (t) => X0 + 10 + (t - t0) / (t1 - t0) * (X1 - X0 - 10), SPT = 26, SPH = 44, MT = SPT + SPH + 16, MH = 150, RT = MT + MH + 30, RH = 15, LT = RT + 3 * RH + 8, H = LT + lanes.length * 17 + 8;
  const ys = (v) => SPT + SPH - (Math.max(80, Math.min(100, v)) - 80) / 20 * SPH, ym = (v) => MT + MH - (Math.max(20, Math.min(220, v)) - 20) / 200 * MH;
  const svg = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'sr-chart', role: 'img', 'data-sr-chart': String(vit.length), 'aria-label': 'Sedation record chart: ' + vit.length + ' sets of vital signs and ' + sum.totals.reduce((n, d) => n + d.n, 0) + ' doses over ' + Math.round((last - rec.t0) / MIN) + ' minutes. The log below lists every entry.' });
  const el = (tag, a, text) => rsEl(svg, tag, a, text), tip = (node, text) => { const t = sv('title', {}); t.textContent = text; node.appendChild(t); return node; };
  if (sum.procStart !== null) el('rect', { x: x(sum.procStart), y: SPT, width: Math.max(1, x(sum.procEnd !== null ? sum.procEnd : last) - x(sum.procStart)), height: MT + MH - SPT, class: 'sr-proc' });
  for (let t = t0; t <= t1; t += step * MIN) { const maj = ((t - t0) / MIN) % lab === 0; el('line', { x1: x(t), x2: x(t), y1: SPT, y2: MT + MH, class: 'sr-grid' + (maj ? ' maj' : '') }); if (maj) el('text', { x: x(t), y: MT + MH + 13, 'text-anchor': 'middle', class: 'sr-ax' }, SK.clock(t)); }
  [80, 90, 100].forEach(v => { el('line', { x1: X0, x2: X1, y1: ys(v), y2: ys(v), class: 'sr-grid' + (v === 90 ? ' maj' : '') }); el('text', { x: X0 - 6, y: ys(v) + 3, 'text-anchor': 'end', class: 'sr-ax' }, String(v)); });
  [40, 80, 120, 160, 200].forEach(v => { el('line', { x1: X0, x2: X1, y1: ym(v), y2: ym(v), class: 'sr-grid' }); el('text', { x: X0 - 6, y: ym(v) + 3, 'text-anchor': 'end', class: 'sr-ax' }, String(v)); });
  el('text', { x: 4, y: SPT + SPH / 2 + 3, class: 'sr-tx sr-name' }, 'SpO₂ %'); el('text', { x: 4, y: MT + MH / 2 - 4, class: 'sr-tx sr-name' }, 'Pressure'); el('text', { x: 4, y: MT + MH / 2 + 9, class: 'sr-tx sr-name' }, 'Heart rate');
  ['Resp rate', 'EtCO₂', 'Depth'].forEach((s, i) => el('text', { x: 4, y: RT + i * RH + 4, class: 'sr-tx sr-name' }, s));
  sum.flagged.forEach(f => el('rect', { x: x(f.t) - 6, y: SPT, width: 12, height: MT + MH - SPT, rx: 3, class: 'sr-flag', 'data-sr-flag': f.flags.join('; ') }));
  let ex = -99; L.filter(e => e.k === 'ev').forEach(e => { const X = x(e.t), TX = Math.max(X, ex + 9); ex = TX; el('line', { x1: X, x2: X, y1: 16, y2: MT + MH, class: 'sr-evl' }); tip(el('text', { x: TX, y: 11, 'text-anchor': 'middle', class: 'sr-tx sr-evt ' + e.cls, 'data-sr-evm': e.id }, SR_EV[e.id] || (e.cls === 'airway' ? 'A' : '!')), SK.clock(e.t) + ' ' + SK.line(e)); });
  const line = (pts, cls) => { if (pts.length > 1) el('path', { d: pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(''), class: cls }); };
  line(vit.filter(e => e.spo2 !== undefined).map(e => [x(e.t), ys(e.spo2)]), 'sr-spl'); line(vit.filter(e => e.hr !== undefined).map(e => [x(e.t), ym(e.hr)]), 'sr-hrl');
  let lx = [-99, -99, -99, -99];
  const txt = (row, X, s, cls) => { if (X - lx[row] < 17) return; lx[row] = X; el('text', { x: X, y: row === 3 ? ys(100) - 5 : RT + row * RH + 4, 'text-anchor': 'middle', class: cls || 'sr-tx sr-val' }, s); };
  vit.forEach(e => { const X = x(e.t);
    if (e.sbp !== undefined && e.dbp !== undefined) el('line', { x1: X, x2: X, y1: ym(e.sbp), y2: ym(e.dbp), class: 'sr-bpl' });
    if (e.sbp !== undefined) el('path', { d: 'M' + (X - 4.5) + ' ' + (ym(e.sbp) - 5.5) + 'L' + X + ' ' + ym(e.sbp) + 'L' + (X + 4.5) + ' ' + (ym(e.sbp) - 5.5), class: 'sr-bp', 'data-sr-pt': 'sbp', 'data-v': String(e.sbp) });
    if (e.dbp !== undefined) el('path', { d: 'M' + (X - 4.5) + ' ' + (ym(e.dbp) + 5.5) + 'L' + X + ' ' + ym(e.dbp) + 'L' + (X + 4.5) + ' ' + (ym(e.dbp) + 5.5), class: 'sr-bp', 'data-sr-pt': 'dbp', 'data-v': String(e.dbp) });
    if (e.hr !== undefined) el('circle', { cx: X, cy: ym(e.hr), r: 3.2, class: 'sr-hr', 'data-sr-pt': 'hr', 'data-v': String(e.hr) });
    if (e.spo2 !== undefined) { el('circle', { cx: X, cy: ys(e.spo2), r: 3, class: 'sr-sp', 'data-sr-pt': 'spo2', 'data-v': String(e.spo2) }); if (e.spo2 < 80) txt(3, X, String(e.spo2)); }
    if (e.rr !== undefined) txt(0, X, String(e.rr)); if (e.co2 !== undefined) txt(1, X, String(e.co2)); if (e.depth) txt(2, X, { awake: 'aw', min: 'min', mod: 'mod', deep: 'deep', ga: 'GA' }[e.depth]);
    tip(el('rect', { x: X - 7, y: SPT, width: 14, height: RT + 3 * RH - SPT, class: 'sr-hit' }), SK.clock(e.t) + '  ' + SK.vitLine(e)); });
  lanes.forEach((ln, i) => { const y = LT + i * 17; el('line', { x1: X0, x2: X1, y1: y + 12, y2: y + 12, class: 'sr-grid' }); el('text', { x: 4, y: y + 10, class: 'sr-tx sr-name' }, ln.name + (ln.k === 'drug' ? ' ' + ln.unit : ''));
    if (ln.k === 'drug') { let px = -99; L.filter(e => e.k === 'drug' && e.id === ln.id).forEach(e => { const X = x(e.t); tip(el('path', { d: 'M' + (X - 3.5) + ' ' + (y + 12) + 'L' + X + ' ' + (y + 5) + 'L' + (X + 3.5) + ' ' + (y + 12) + 'Z', class: 'sr-dose', 'data-sr-mark': ln.id }), SK.clock(e.t) + ' ' + SK.line(e)); if (X - px >= 20) { px = X; el('text', { x: X + 5, y: y + 10, class: 'sr-tx sr-val' }, srNum(e.dose)); } }); }
    else { const rs = sum.rates.filter(e => e.id === ln.id); rs.forEach((e, j) => { if (!(e.rate > 0)) return; const xa = x(e.t), xb = x(rs[j + 1] ? rs[j + 1].t : last); tip(el('rect', { x: xa, y: y + 5, width: Math.max(3, xb - xa), height: 7, rx: 2, class: 'sr-infbar', 'data-sr-mark': ln.id }), SK.clock(e.t) + ' ' + SK.line(e)); el('text', { x: xa + 3, y: y + 3, class: 'sr-tx sr-val' }, srNum(e.rate)); }); } });
  return h('div', { class: 'sr-chartbox' }, [h('div', { class: 'sr-chart-wrap' }, [svg]),
    h('p', { class: 'sr-legend' }, [h('span', {}, [h('b', { class: 'm bp', text: '∨' }), 'systolic']), h('span', {}, [h('b', { class: 'm bp', text: '∧' }), 'diastolic']), h('span', {}, [h('b', { class: 'm hr', text: '●' }), 'heart rate']), h('span', {}, [h('b', { class: 'm sp', text: '○' }), 'SpO₂']), h('span', {}, [h('b', { class: 'm bp', text: '▲' }), 'dose']),
      h('span', {}, [h('i', { class: 'sw flag' }), 'crossed a threshold']), h('span', { text: 'S scope in · E scope out · A airway · ! adverse event' })])]);
}

/* -------------------------------------------------------------------- the recorder */
const SR_KIND = { vit: 'Vitals', drug: 'Dose', inf: 'Infusion', ald: 'Recovery' };
function sedRecFig() {
  const rec = srLoad(); clearInterval(SD.timer);
  const strip = h('div', { class: 'sr-strip', 'data-sr-strip': '1', role: 'status' }), entry = h('div', { class: 'sr-entry' }), vitBox = h('fieldset', { class: 'ab-g sr-vit', 'data-sr-g': 'vit' }), out = h('div', { class: 'sr-out', 'data-sr-out': '1', 'aria-live': 'polite' }), pre = h('details', { class: 'sr-pre', 'data-sr-g': 'pre' });
  const dueBox = h('div', { class: 'sr-due', 'data-sr-due': '1', role: 'region', 'aria-label': 'Reassessment prompts' }), hold = h('p', { class: 'fine sr-hold', 'data-sr-hold': '', role: 'status', hidden: '' });
  const fig = h('figure', { class: 'an-fig pr-fig sr-fig sr-rec', 'data-sr': '1' });
  let shiftAt = 0;
  const commit = (e, live) => { srPrime(); if (!e || e.error) { SD.err = e ? e.error : ''; paint(); return false; }
    if ((e.k === 'drug' || e.k === 'inf') && Date.now() - shiftAt < 300) { toast('The screen moved as you tapped. Nothing was recorded: tap again.'); return false; }
    /* an answer tapped on a prompt is stamped now, whatever time is waiting in the Time box for the next entry */
    const t = live ? srClock() : srStamp(); SK.add(rec, e, t); sedWatchStart(); SD.err = ''; if (!live) SD.at = ''; SD.del = -1; SD.clr = false; srSave(); buildEntry(); paint(); toast(SK.clock(t) + '  ' + SK.line(e)); return true; };
  const field = (label, unit, attr, key, val, ph, onin, cls) => { const id = uid('sr'); return h('div', { class: 'ck-f ' + (cls || '') }, [h('label', { for: id, text: label }), h('span', { class: 'ck-in' }, [h('input', { type: 'text', inputmode: 'decimal', id: id, value: val, placeholder: ph || '', [attr]: key, autocomplete: 'off', oninput: (e) => onin(e.target.value), onkeydown: (e) => { if (e.key === 'Enter' && attr === 'data-sr-in') { e.preventDefault(); addVit(); } } }), unit ? h('span', { class: 'ck-u', text: unit }) : null])]); };
  const pick = (label, attr, key, opts, cur, onpick, cls) => { const id = uid('sr'); return h('div', { class: 'ck-f ' + (cls || '') }, [h('label', { for: id, text: label }), h('select', { id: id, class: 'sr-sel', [attr]: key, onchange: (e) => onpick(e.target.value) }, opts.map(o => h('option', { value: o[0], selected: String(o[0]) === String(cur), text: o[1] })))]); };

  /* ---- before the first dose ---- */
  const P = rec.pre, setP = (k) => (v) => { P[k] = v; srSave(); paintOut(); };
  const buildPre = () => { evFill(pre, [h('summary', {}, [h('b', { text: 'Before the first dose' }), h('span', { class: 'fine', 'data-sr-presum': '1' })]),
    h('div', { class: 'sr-prebody' }, [
      h('div', { class: 'ck-grid' }, [pick('Procedure', 'data-sr-pre', 'proc', SK.PROCS.map(x => [x, x]), P.proc, setP('proc')), field('Weight', 'kg', 'data-sr-pre', 'kg', P.kg, '', setP('kg')), field('Age', 'y', 'data-sr-pre', 'age', P.age, '', setP('age')),
        pick('ASA class', 'data-sr-pre', 'asa', [['', 'Not set'], ['I', 'I'], ['II', 'II'], ['III', 'III'], ['IV', 'IV'], ['V', 'V']], P.asa, setP('asa')), pick('Mallampati', 'data-sr-pre', 'mall', [['', 'Not seen'], ['I', 'I'], ['II', 'II'], ['III', 'III'], ['IV', 'IV']], P.mall, setP('mall')),
        field('Last solids', 'h ago', 'data-sr-pre', 'solids', P.solids, '', setP('solids')), field('Clear liquids', 'h ago', 'data-sr-pre', 'clears', P.clears, '', setP('clears')),
        pick('Planned depth', 'data-sr-pre', 'plan', SK.DEPTH.slice(1, 4).map(d => [d.id, d.name]), P.plan, setP('plan')), pick('Oxygen', 'data-sr-pre', 'o2', SK.O2.map(x => [x, x]), P.o2, setP('o2')), field('Flow or FiO₂', '', 'data-sr-pre', 'flow', P.flow, '2 L/min', setP('flow'))]),
      (() => { const id = uid('sr'); return h('div', { class: 'ck-f sr-ind' }, [h('label', { for: id, text: 'Indication (no names or record numbers)' }), h('span', { class: 'ck-in' }, [h('input', { type: 'text', id: id, value: P.ind, maxlength: '120', 'data-sr-pre': 'ind', autocomplete: 'off', oninput: (e) => setP('ind')(e.target.value) })])]); })(),
      h('div', { class: 'bd-tgs' }, [cmToggle('data-sr-tg', 'urgent', 'Not fasted: urgent', P.urgent, setP('urgent')), cmToggle('data-sr-tg', 'consent', 'Consent obtained', P.consent, setP('consent')), cmToggle('data-sr-tg', 'allergy', 'Allergies and medications reviewed', P.allergy, setP('allergy'))]),
      h('span', { class: 'ck-lab', text: 'Monitoring and equipment checked' }),
      h('div', { class: 'bd-tgs', 'data-sr-mons': '1' }, SK.MONITORS.map(m => cmToggle('data-sr-mon', m[0], m[1], !!P.mon[m[0]], (on) => { P.mon[m[0]] = on; srSave(); paintOut(); })))])]); };

  /* ---- vital signs ---- */
  const addVit = () => { if (commit(SK.vitals(SD.vit))) { Object.keys(SD.vit).forEach(k => { SD.vit[k] = ''; }); buildVit(); } };
  const buildVit = () => { const lastV = rec.log.filter(e => e.k === 'vit').slice(-1)[0] || {};
    evFill(vitBox, [h('legend', { text: 'Vital signs' }),
      h('div', { class: 'ck-grid' }, SK.VIT.map(f => field(f[1], f[2], 'data-sr-in', f[0], SD.vit[f[0]], lastV[f[0]] !== undefined ? String(lastV[f[0]]) : '', (v) => { SD.vit[f[0]] = v; }))),
      h('div', { class: 'ck-f' }, [h('span', { class: 'ck-lab', text: 'Depth' }), rsSeg('Depth of sedation', 'data-sr-depth', SK.DEPTH.map(d => [d.id, d.id === 'ga' ? 'Unrousable' : d.name]), SD.vit.depth, (id) => { SD.vit.depth = id; })]),
      h('div', { class: 'sr-act' }, [h('button', { type: 'button', class: 'btn', 'data-sr-vit-add': '1', text: 'Record vital signs', onclick: addVit }), h('span', { class: 'fine', text: 'Grey figures are the last set. Fill in what you have.' })])]); };

  /* ---- doses, infusions, events, recovery ---- */
  const tabs = [['drug', 'Drug given'], ['inf', 'Infusion'], ['ev', 'Event'], ['rec', 'Recovery']];
  const buildEntry = () => { const kg = SK.num(P.kg), kids = [h('div', { class: 'sr-tabs' }, [rsSeg('Entry type', 'data-sr-tab', tabs, SD.tab, (id) => { SD.tab = id; buildEntry(); }),
      h('label', { class: 'sr-at' }, [h('span', { text: 'Time' }), h('input', { type: 'time', 'data-sr-at': '1', value: SD.at, 'aria-label': 'Time of the next entry; leave empty for now', onchange: (e) => { SD.at = e.target.value; }, oninput: (e) => { SD.at = e.target.value; } }), h('span', { class: 'fine', text: 'empty = now' })])])];
    if (SD.tab === 'drug') { const main = SK.DRUGS.slice(0, 6), rest = SK.DRUGS.slice(6), d = SK.drug(SD.drug), show = SD.more || rest.some(x => x.id === SD.drug) || SD.drug === 'other';
      const chip = (id, name) => h('button', { type: 'button', class: 'ch', role: 'radio', 'aria-checked': String(SD.drug === id), 'data-sr-drug': id, text: name, onclick: () => { SD.drug = id; SD.amt = ''; buildEntry(); } });
      const tot = d ? SK.summary(rec).totals.filter(x => x.id === d.id)[0] : null;
      kids.push(h('div', { class: 'seg sr-drugs', role: 'radiogroup', 'aria-label': 'Drug' }, main.map(x => chip(x.id, x.name)).concat(show ? rest.map(x => chip(x.id, x.name)).concat([chip('other', 'Other')]) : [h('button', { type: 'button', class: 'ch sr-more', 'data-sr-more': '1', text: 'More…', onclick: () => { SD.more = true; buildEntry(); } })])));
      if (d) kids.push(h('div', { class: 'sr-amts' }, d.steps.map(a => h('button', { type: 'button', class: 'btn sr-amt', 'data-sr-amt': String(a), text: srNum(a) + ' ' + d.unit, onclick: () => commit(SK.dose(d.id, a)) })).concat([
          h('span', { class: 'ck-in sr-own' }, [h('input', { type: 'text', inputmode: 'decimal', value: SD.amt, placeholder: 'other', 'data-sr-dose-in': '1', 'aria-label': 'Another dose of ' + d.name + ' in ' + d.unit, autocomplete: 'off', oninput: (e) => { SD.amt = e.target.value; }, onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); if (commit(SK.dose(d.id, SD.amt))) { SD.amt = ''; buildEntry(); } } } }), h('span', { class: 'ck-u', text: d.unit })]),
          h('button', { type: 'button', class: 'btn sm', 'data-sr-dose-add': '1', text: 'Give', onclick: () => { if (commit(SK.dose(d.id, SD.amt))) { SD.amt = ''; buildEntry(); } } })])),
        h('p', { class: 'fine sr-after', 'data-sr-after': d.id, text: (tot ? 'So far ' + srNum(tot.total) + ' ' + d.unit + ' in ' + tot.n + (tot.n === 1 ? ' dose' : ' doses') + (tot.perKg !== null ? ' (' + srNum(tot.perKg) + ' ' + d.unit + '/kg)' : '') + '. ' : '') + d.after + ' The buttons chart what was given; they are not suggested doses.' }));
      else kids.push(h('div', { class: 'sr-amts' }, [h('span', { class: 'ck-in sr-xname' }, [h('input', { type: 'text', value: SD.xname, placeholder: 'drug', maxlength: '40', 'data-sr-xname': '1', 'aria-label': 'Drug name', autocomplete: 'off', oninput: (e) => { SD.xname = e.target.value; } })]),
          h('span', { class: 'ck-in sr-own' }, [h('input', { type: 'text', inputmode: 'decimal', value: SD.amt, placeholder: 'dose', 'data-sr-dose-in': '1', 'aria-label': 'Dose', autocomplete: 'off', oninput: (e) => { SD.amt = e.target.value; } })]),
          h('span', { class: 'ck-in sr-xunit' }, [h('input', { type: 'text', value: SD.xunit, maxlength: '12', 'data-sr-xunit': '1', 'aria-label': 'Unit', autocomplete: 'off', oninput: (e) => { SD.xunit = e.target.value; } })]),
          h('button', { type: 'button', class: 'btn sm', 'data-sr-dose-add': '1', text: 'Give', onclick: () => { if (commit(SK.dose('other', SD.amt, SD.xname, SD.xunit))) { SD.amt = ''; buildEntry(); } } })])); }
    if (SD.tab === 'inf') { const d = SK.inf(SD.inf), run = rec.log.filter(e => e.k === 'inf' && e.id === d.id).slice(-1)[0], ml = (r) => (isFinite(SK.mlh(d.id, r, P.kg)) ? ' = ' + SK.mlh(d.id, r, P.kg) + ' mL/h' : '');
      kids.push(rsSeg('Infusion', 'data-sr-inf', SK.INF.map(x => [x.id, x.name.replace(' infusion', '')]), SD.inf, (id) => { SD.inf = id; SD.rate = ''; buildEntry(); }),
        h('div', { class: 'sr-amts' }, d.steps.map(a => h('button', { type: 'button', class: 'btn sr-amt', 'data-sr-rate': String(a), text: srNum(a), onclick: () => commit(SK.rate(d.id, a)) })).concat([
          h('span', { class: 'ck-in sr-own' }, [h('input', { type: 'text', inputmode: 'decimal', value: SD.rate, placeholder: 'other', 'data-sr-rate-in': '1', 'aria-label': 'Another rate in ' + d.unit, autocomplete: 'off', oninput: (e) => { SD.rate = e.target.value; } }), h('span', { class: 'ck-u', text: d.unit })]),
          h('button', { type: 'button', class: 'btn sm', 'data-sr-rate-add': '1', text: 'Set', onclick: () => { if (!SK.blank(SD.rate) && commit(SK.rate(d.id, SD.rate))) { SD.rate = ''; buildEntry(); } } }),
          h('button', { type: 'button', class: 'btn sm quiet', 'data-sr-rate': '0', text: 'Stopped', onclick: () => { commit(SK.rate(d.id, 0)); buildEntry(); } })])),
        h('p', { class: 'fine sr-after', text: 'Rates are in ' + d.unit + ' at ' + d.strength + '. ' + (run && run.rate > 0 ? 'Running at ' + srNum(run.rate) + ' ' + d.unit + ml(run.rate) + ' since ' + SK.clock(run.t) + '.' : isFinite(kg) ? 'For ' + kg + ' kg, ' + d.steps[0] + ' ' + d.unit + ml(d.steps[0]) + '.' : 'Enter the weight above to see mL/h.') + (d.id === 'dexinf' ? ' Per hour, where propofol is per minute.' : '') })); }
    if (SD.tab === 'ev') { const grp = (cls, label) => h('div', { class: 'sr-evg' }, [h('span', { class: 'ck-lab', text: label })].concat(SK.EVENTS.filter(e => e.cls === cls).map(e => h('button', { type: 'button', class: 'btn sm sr-ev ' + cls, 'data-sr-ev': e.id, text: e.label, onclick: () => { if (e.id === 'note' && SK.blank(SD.evnote)) { SD.err = 'Type the note first'; paint(); return; } const note = SD.evnote; SD.evnote = ''; if (!commit(SK.ev(e.id, note))) SD.evnote = note; } }))));
      kids.push(h('span', { class: 'ck-in sr-evnote' }, [h('input', { type: 'text', value: SD.evnote, maxlength: '200', placeholder: 'Optional detail for the next event (no names)', 'data-sr-evnote': '1', 'aria-label': 'Detail for the next event', autocomplete: 'off', oninput: (e) => { SD.evnote = e.target.value; } })]),
        grp('proc', 'Procedure'), grp('airway', 'Airway'), grp('adverse', 'Adverse'), grp('other', 'Other')); }
    if (SD.tab === 'rec') { const score = h('b', { class: 'sr-score', 'data-sr-ald-score': '1', text: SK.aldrete(SD.ald) + ' / 10' });
      kids.push(h('div', { class: 'sr-ald' }, SK.ALDRETE.map(it => h('div', { class: 'ck-f', 'data-sr-ald': it.id }, [h('span', { class: 'ck-lab', text: it.name }), rsSeg(it.name, 'data-v', [2, 1, 0].map(v => [v, v + ' · ' + it.opts[v]]), SD.ald[it.id], (v) => { SD.ald[it.id] = +v; score.textContent = SK.aldrete(SD.ald) + ' / 10'; })]))),
        h('div', { class: 'sr-act' }, [h('span', { class: 'ck-lab', text: 'Aldrete score' }), score, h('button', { type: 'button', class: 'btn', 'data-sr-ald-add': '1', text: 'Record score', onclick: () => commit(SK.ald(SD.ald)) }), h('span', { class: 'fine', text: '9 or 10, or back to this patient’s baseline, before monitoring stops.' })])); }
    evFill(entry, kids); };

  /* ---- reassessment: what is due, what is coming, and a one-tap answer ---- */
  let dueSig = null;
  const quick = (id) => { commit(SK.vitals({ depth: id }), true); };
  const toVit = (fields) => { const f = SK.VIT.map(v => v[0]).filter(x => fields.indexOf(x) >= 0)[0], el = vitBox.querySelector(f ? '[data-sr-in="' + f + '"]' : '[data-sr-depth]');
    if (!el) return; try { el.scrollIntoView({ block: 'center' }); } catch (e) { el.scrollIntoView(); } try { el.focus({ preventScroll: true }); } catch (e) { /* not focusable */ } };
  const paintDue = (k, now, timed) => {
    const live = k.stale ? [] : k.due, waits = k.stale ? [] : k.open.filter(c => c.state === 'wait'), shown = waits.slice(0, 3), st = k.stats, needs = {}, by = {};
    live.forEach(c => c.fields.forEach(f => { needs[f] = 1; })); k.open.forEach(c => { by[c.id] = c; });
    const sig = [k.alert, k.stale ? 1 : 0, srSoundOn() ? 1 : 0, live.map(c => c.id + c.state).join(), shown.map(c => c.id).join(), waits.length, k.watch ? k.watch.until + (k.watch.on ? 'on' : 'off') : '', st.n, st.done, st.late, st.missed, rec.log.length ? 1 : 0].join('|');
    dueBox.setAttribute('data-alert', k.alert); dueBox.setAttribute('data-due', String(live.length)); dueBox.setAttribute('data-wait', String(waits.length)); dueBox.setAttribute('data-stale', String(!!k.stale)); fig.setAttribute('data-alert', k.alert);
    if (sig !== dueSig) { const first = dueSig === null, h0 = dueBox.offsetHeight; dueSig = sig; const kids = [];
      if (live.length) kids.push(h('div', { class: 'sr-alert ' + k.alert, 'data-sr-alert': k.alert, role: 'alert' }, [
        h('div', { class: 'sr-al-h' }, [h('b', { text: k.alert === 'over' ? 'Reassessment overdue' : 'Reassess now' }), h('span', { class: 'fine', text: live.length === 1 ? 'one prompt' : live.length + ' prompts' })]),
        h('ul', { class: 'sr-al-list' }, live.map(c => h('li', { 'data-sr-item': c.id, 'data-state': c.state, 'data-kind': c.kind }, [h('span', { class: 'sr-al-l' }, [h('b', { text: srCheckName(c) }), ' ' + c.title]), h('time', { 'data-sr-cd': c.id }), h('em', { text: c.look })]))),
        h('div', { class: 'sr-al-act' }, (needs.depth ? [h('span', { class: 'ck-lab', text: 'Depth now' }), h('div', { class: 'seg sr-qd', role: 'group', 'aria-label': 'Record the depth now' }, SK.DEPTH.map(d => h('button', { type: 'button', class: 'ch', 'data-sr-qd': d.id, text: d.id === 'ga' ? 'Unrousable' : d.name, onclick: () => quick(d.id) })))] : []).concat([
          h('button', { type: 'button', class: 'btn sm', 'data-sr-full': '1', text: needs.depth ? 'Enter a full set' : 'Enter vital signs', onclick: () => { srPrime(); toVit(Object.keys(needs)); } })]))]));
      if (shown.length) kids.push(h('ul', { class: 'sr-next', 'data-sr-next': String(waits.length) }, shown.map(c => h('li', { 'data-sr-item': c.id, 'data-state': 'wait', 'data-kind': c.kind }, [h('span', { class: 'sr-nx-n', text: srCheckName(c) }), h('span', { class: 'sr-nx-w', text: c.short }), h('b', { 'data-sr-cd': c.id }), h('i', { class: 'sr-bar' }, [h('i', { 'data-sr-bar': c.id })])]))
        .concat(waits.length > shown.length ? [h('li', { class: 'sr-nx-more', text: '+ ' + (waits.length - shown.length) + ' more' })] : [])));
      if (k.watch && k.watch.on) kids.push(h('p', { class: 'sr-watch', 'data-sr-watch': '1', text: 'Reversal watch: ' + k.watch.names.join(' and ') + ', last dose ' + SK.clock(k.watch.t) + '. Observe for resedation until ' + SK.clock(k.watch.until) + ', and say so at handover.' }));
      if (k.stale) kids.push(h('p', { class: 'sr-stale', 'data-sr-stale': '1', text: 'No entry for ' + Math.round(k.idle / 60) + ' min, so the prompts have paused. Record a set of vital signs to resume them, or log the handover.' }));
      kids.push(h('div', { class: 'sr-due-foot' }, [h('span', { class: 'fine', 'data-sr-tally': '1', text: st.n ? st.done + ' of ' + st.n + (st.n === 1 ? ' check' : ' checks') + ' on time' + (st.late ? ', ' + st.late + ' late' : '') + (st.missed ? ', ' + st.missed + ' not recorded' : '') + '.' : 'Each dose sets a timer to its expected peak. A sound marks the time; one tap on the depth answers it.' }),
        h('button', { type: 'button', class: 'ch sr-snd', 'data-sr-snd': '1', 'aria-pressed': String(srSoundOn()), text: srSoundOn() ? 'Sound on' : 'Sound off', onclick: () => { srSoundSet(!srSoundOn()); tick(); } })]));
      evFill(dueBox, kids); if (timed && !first && Math.abs(dueBox.offsetHeight - h0) > 4) shiftAt = Date.now(); }
    dueBox.querySelectorAll('[data-sr-cd]').forEach(el => { const c = by[el.getAttribute('data-sr-cd')]; if (!c) return; const sec = Math.round((c.due - now) / 1000);
      el.textContent = c.state === 'wait' ? 'in ' + SK.mmss(Math.max(0, sec)) : c.state === 'over' ? 'overdue ' + SK.mmss(-sec) : sec >= 0 ? 'now' : 'due ' + SK.mmss(-sec) + ' ago'; });
    dueBox.querySelectorAll('[data-sr-bar]').forEach(el => { const c = by[el.getAttribute('data-sr-bar')]; if (c) el.style.width = Math.max(0, Math.min(100, (now - c.t) / Math.max(1, c.due - c.t) * 100)).toFixed(1) + '%'; });
    vitBox.querySelectorAll('[data-sr-in]').forEach(inp => { const w = inp.closest('.ck-in'); if (w) w.classList.toggle('need', !!needs[inp.getAttribute('data-sr-in')]); });
    /* above the dose buttons: whether the last sedative can be judged yet */
    const sed = (k.stale ? [] : k.open).filter(c => (c.kind === 'drug' || c.kind === 'inf') && (c.cls === 'sed' || c.cls === 'analg')), dn = sed.filter(c => c.state !== 'wait')[0], wt = sed.filter(c => c.state === 'wait' && c.first)[0], lt = sed.filter(c => c.state === 'wait' && !c.first)[0];
    const msg = dn ? 'Reassess before another dose: ' + dn.name + ' is due a look.' : wt ? 'Too early to judge ' + wt.name + ': ' + SK.mmss(Math.max(0, Math.round((wt.due - now) / 1000))) + ' to go.' : lt ? lt.name + ': ' + lt.title.replace(' now', '') + '. Given ' + SK.mmss(Math.round((now - lt.t) / 1000)) + ' ago.' : '';
    const line = msg || (rec.log.length ? 'No dose is waiting on a check.' : '');
    hold.hidden = !line; hold.setAttribute('data-sr-hold', dn ? 'due' : wt ? 'wait' : lt ? 'late' : ''); if (hold.textContent !== line) hold.textContent = line; };
  const tick = (timed) => { const now = srClock(), k = srAlert(rec, now); paintStrip(now, k); paintDue(k, now, timed === true); srWake(!!k.open.length && !k.stale); return k; };
  strip.addEventListener('click', () => { if (fig.getAttribute('data-alert')) { try { dueBox.scrollIntoView({ block: 'center' }); } catch (e) { dueBox.scrollIntoView(); } } });

  /* ---- what the record says ---- */
  const paintStrip = (now, k) => { const s = SK.since(rec, now), d = new Date(now), p2 = (n) => (n < 10 ? '0' : '') + n, nx = (k.stale ? [] : k.open).filter(c => c.kind !== 'routine')[0] || null;
    strip.setAttribute('data-vit-due', String(!!s.vitDue)); strip.setAttribute('data-dose-ready', s.drug ? String(s.drug.ready) : ''); strip.setAttribute('data-alert', k.alert);
    evFill(strip, [h('span', { class: 'sr-now', 'data-sr-clock': '1', text: p2(d.getHours()) + ':' + p2(d.getMinutes()) + ':' + p2(d.getSeconds()) }),
      h('span', { class: 'sr-cell' }, [h('i', { text: 'Record' }), h('b', { text: s.elapsed === null ? 'not started' : SK.mmss(s.elapsed) })]),
      h('span', { class: 'sr-cell' + (s.vitDue ? ' due' : ''), 'data-sr-vitcell': '1' }, [h('i', { text: 'Vital signs' }), h('b', { text: s.vit === null ? (s.vitDue ? 'due now' : 'none yet') : SK.mmss(s.vit) + ' ago' + (s.vitDue ? ' · due' : '') })]),
      nx ? h('span', { class: 'sr-cell' + (nx.state !== 'wait' ? ' due' : ''), 'data-sr-nextcell': nx.state }, [h('i', { text: nx.state !== 'wait' ? 'Reassess' : 'Next check' }),
        h('b', { text: (nx.kind === 'flag' ? 'Recheck' : nx.kind === 'ev' ? 'Scope out' : nx.name.split(' ')[0]) + ' · ' + (nx.state === 'over' ? 'overdue' : nx.state === 'due' ? 'now' : SK.mmss(Math.round((nx.due - now) / 1000))) })]) : null,
      h('span', { class: 'sr-cell wide' + (s.drug && !s.drug.ready ? ' wait' : ''), 'data-sr-dosecell': '1' }, [h('i', { text: 'Last dose' }), h('b', { text: s.drug ? s.drug.name + ' ' + srNum(s.drug.dose) + ' ' + s.drug.unit + ' · ' + SK.mmss(s.drug.sec) + ' ago' : 'none yet' }),
        s.drug ? h('em', { text: s.drug.ready ? 'Past the earliest time to judge it' + (s.drug.late ? '. ' + s.drug.late : '') : 'Wait: judge it from ' + SK.mmss(s.drug.wait) }) : null])]); };
  const paintOut = () => { const s = SK.summary(rec), now = srClock(), note = SK.note(rec), ps = pre.querySelector('[data-sr-presum]'), ck = SK.checks(rec, now), cs = ck.stats;
    if (ps) ps.textContent = [P.proc, SK.blank(P.kg) ? '' : P.kg + ' kg', SK.blank(P.asa) ? '' : 'ASA ' + P.asa, (SK.depth(P.plan) || {}).short + ' planned', Object.keys(P.mon).filter(k => P.mon[k]).length + ' of ' + SK.MONITORS.length + ' checks'].filter(Boolean).join(' · ');
    out.setAttribute('data-n', String(s.n)); out.setAttribute('data-vit', String(s.vitN)); out.setAttribute('data-sed-min', s.sedMin === null ? '' : String(s.sedMin)); out.setAttribute('data-low-spo2', s.low.spo2 === null ? '' : String(s.low.spo2)); out.setAttribute('data-flags', String(s.flagged.length));
    out.setAttribute('data-checks', String(cs.n)); out.setAttribute('data-checks-done', String(cs.done)); out.setAttribute('data-checks-late', String(cs.late)); out.setAttribute('data-checks-missed', String(cs.missed));
    const tile = (k, v, sub) => h('div', { class: 'pr-num' }, [h('i', { text: k }), h('b', { text: v }), sub ? h('span', { class: 'fine', text: sub }) : null]);
    const run = s.sedStart === null ? 'not started' : s.sedMin !== null ? s.sedMin + ' min' : Math.max(0, Math.round((now - s.sedStart) / 60000)) + ' min, running';
    const kids = [SD.err ? h('p', { class: 'sr-err', 'data-sr-err': '1', role: 'alert', text: SD.err }) : null,
      !SD.kept ? h('p', { class: 'sr-err', text: 'This browser is not keeping the record. Copy the note before you close the page.' }) : null];
    if (!s.n) kids.push(h('div', { class: 'sr-start' }, [h('p', { class: 'fine', text: 'Nothing recorded yet. Record a baseline set of vital signs before the first dose; every entry is stamped with the time you tap it.' }),
      h('button', { type: 'button', class: 'btn sm quiet', 'data-sr-ex': '1', text: 'Show an example record', onclick: () => { SD.rec = SK.example(srClock()); SD.rang = {}; srSave(); again(); } })]));
    else {
      kids.push(h('div', { class: 'pr-nums sr-tiles' }, [tile('Sedation time', run, s.sedStart === null ? 'starts at the first sedative' : 'from ' + SK.clock(s.sedStart) + (s.sedEndBy === 'handoff' ? ' to handover' : s.sedEndBy === 'end' ? ' to end of procedure' : '')),
        tile('Vital signs', s.setN + (s.setN === 1 ? ' set' : ' sets'), [s.gapMin !== null ? 'longest gap ' + s.gapMin + ' min' : '', s.lookN ? s.lookN + (s.lookN === 1 ? ' depth check' : ' depth checks') : ''].filter(Boolean).join(' · ')), tile('Lowest SpO₂', s.low.spo2 === null ? '–' : s.low.spo2 + '%', s.high.co2 !== null ? 'highest EtCO₂ ' + s.high.co2 : ''),
        tile('Lowest pressure', s.low.sbp === null ? '–' : 'systolic ' + s.low.sbp, s.low.map !== null ? 'mean ' + s.low.map : ''), tile('Deepest level', s.deepest ? SK.depth(s.deepest).name : '–', 'planned ' + (SK.depth(P.plan) || SK.depth('mod')).short),
        tile('Timed checks', cs.n ? cs.done + ' of ' + cs.n + ' on time' : cs.open ? cs.open + ' pending' : '–', [cs.late ? cs.late + ' late' : '', cs.missed ? cs.missed + ' not recorded' : '', cs.n && cs.open ? cs.open + ' pending' : ''].filter(Boolean).join(' · ') || 'a look at each expected peak')]));
      if (s.totals.length || s.rates.length) kids.push(h('div', { class: 'sr-tots' }, s.totals.map(x => h('div', { class: 'sr-tot', 'data-sr-tot': x.id, 'data-total': String(x.total) }, [h('b', { text: x.name }), h('span', { class: 'sr-big', text: srNum(x.total) + ' ' + x.unit }),
        h('span', { class: 'fine', text: (x.perKg !== null ? srNum(x.perKg) + ' ' + x.unit + '/kg · ' : '') + x.n + (x.n === 1 ? ' dose' : ' doses') + ' · last ' + SK.clock(x.last) })])).concat(
        s.rates.filter((e, i, a) => a.map(y => y.id).lastIndexOf(e.id) === i).map(e => h('div', { class: 'sr-tot', 'data-sr-tot': e.id, 'data-total': String(e.rate) }, [h('b', { text: e.name }), h('span', { class: 'sr-big', text: e.rate > 0 ? srNum(e.rate) + ' ' + e.unit : 'stopped' }),
          h('span', { class: 'fine', text: (e.rate > 0 && isFinite(SK.mlh(e.id, e.rate, P.kg)) ? SK.mlh(e.id, e.rate, P.kg) + ' mL/h · ' : '') + 'since ' + SK.clock(e.t) })])))));
      if (s.flagged.length) kids.push(h('div', { class: 'sr-flags', 'data-sr-flags': String(s.flagged.length) }, [h('b', { text: 'Stop and reassess was prompted ' + (s.flagged.length === 1 ? 'once' : s.flagged.length + ' times') })].concat(s.flagged.map(f => h('span', { text: SK.clock(f.t) + '  ' + f.flags.join(', ') })))));
      kids.push(srChart(rec));
      const N = rec.log.length;
      kids.push(h('h4', { class: 'sr-h', text: 'Log, newest first' }), h('ol', { class: 'sr-log', 'data-sr-log': String(N), reversed: '' }, rec.log.map((e, i) => ({ e: e, i: i })).reverse().map(r => { const e = r.e, fl = SK.flags(e, s.base), kind = e.k === 'ev' ? (e.cls === 'adverse' ? 'Adverse' : e.cls === 'airway' ? 'Airway' : 'Event') : SR_KIND[e.k];
        const up = (x) => x.replace(/^./, c => c.toUpperCase()), tags = (ck.bySrc[r.i] || []).map(c => (c.state === 'done' ? ['ok', up(c.short) + ' ' + SK.clock(c.doneAt) + ' ✓'] : c.state === 'late' ? ['warn', up(c.short) + ' due ' + SK.clock(c.due) + ', recorded ' + SK.clock(c.doneAt)]
          : c.state === 'missed' ? ['bad', up(c.short) + ' due ' + SK.clock(c.due) + ': none recorded'] : c.state === 'redosed' ? ['', up(c.short) + ' passed to the next ' + (c.kind === 'inf' ? 'rate' : 'dose')] : c.state === 'closed' ? ['', up(c.short) + ' not due before handover'] : ['', up(c.short) + ' at ' + SK.clock(c.due)]));
        return h('li', { class: 'sr-row' + (fl.length ? ' flagged' : ''), 'data-sr-row': String(r.i), 'data-k': e.k, 'data-checks': tags.map(t => t[0] || 'open').join(' ') }, [h('time', { text: SK.clock(e.t) }), h('span', { class: 'sr-min', text: '+' + Math.round((e.t - rec.t0) / 60000) }), h('span', { class: 'sr-k ' + (e.k === 'ev' ? e.cls : e.k), text: kind }),
          h('span', { class: 'sr-txt' }, [SK.line(e).replace(/SpO2/g, 'SpO₂').replace(/EtCO2/g, 'EtCO₂'), fl.length ? h('em', { text: fl.join(', ') }) : null].concat(tags.map(t => h('small', { class: 'sr-ck ' + t[0], text: t[1] })))),
          h('button', { type: 'button', class: 'sr-del' + (SD.del === r.i ? ' sure' : ''), 'data-sr-del': String(r.i), 'aria-label': (SD.del === r.i ? 'Confirm removing the ' : 'Remove the ') + SK.clock(e.t) + ' entry', text: SD.del === r.i ? 'Remove?' : '×', onclick: () => { if (SD.del === r.i) { SK.remove(rec, r.i); SD.del = -1; srSave(); buildVit(); buildEntry(); paint(); } else { SD.del = r.i; paintOut(); } } })]); })));
      kids.push(h('h4', { class: 'sr-h', text: 'The note' }), h('pre', { class: 'sr-note', 'data-sr-note': '1', tabindex: '0', text: note }),
        h('div', { class: 'sr-act sr-save' }, [h('button', { type: 'button', class: 'btn', 'data-sr-copy': '1', text: 'Copy the note', onclick: () => copyText(note, 'Note copied') }),
          h('button', { type: 'button', class: 'btn sm', 'data-sr-save': 'txt', text: 'Save as text', onclick: () => saveFile('sedation-record-' + SK.date(s.start) + '.txt', note, 'text/plain') }),
          h('button', { type: 'button', class: 'btn sm', 'data-sr-save': 'html', text: 'Save with the chart', onclick: () => { const g = out.querySelector('svg.sr-chart'); saveFile('sedation-record-' + SK.date(s.start) + '.html', SK.sheet(rec, g ? g.outerHTML : ''), 'text/html'); } }),
          h('button', { type: 'button', class: 'btn sm', 'data-sr-save': 'csv', text: 'Save the log as CSV', onclick: () => saveFile('sedation-record-' + SK.date(s.start) + '.csv', SK.csv(rec), 'text/csv') }),
          h('button', { type: 'button', class: 'btn sm quiet sr-clear' + (SD.clr ? ' sure' : ''), 'data-sr-clear': '1', text: SD.clr ? 'Clear everything? Tap again' : 'Clear the record', onclick: () => { if (SD.clr) { SD.rec = SK.newRecord(); SD.clr = false; SD.del = -1; srSave(); again(); } else { SD.clr = true; paintOut(); } } })]));
    }
    evFill(out, kids); const cw = out.querySelector('.sr-chart-wrap'); if (cw) { cw.scrollLeft = cw.scrollWidth; requestAnimationFrame(() => { cw.scrollLeft = cw.scrollWidth; }); } };
  const paint = () => { tick(); paintOut(); };
  const again = () => { const neu = sedRecFig(); if (fig.parentNode) fig.parentNode.replaceChild(neu, fig); };
  buildPre(); buildVit(); buildEntry();
  if (!rec.log.length) pre.setAttribute('open', '');
  evFill(fig, [strip, dueBox, pre, h('div', { class: 'sr-in' }, [vitBox, h('fieldset', { class: 'ab-g sr-add', 'data-sr-g': 'add' }, [h('legend', { text: 'Drugs and events' }), hold, entry])]), out]);
  paint();
  SD.timer = setInterval(() => { if (!document.body.contains(fig)) { clearInterval(SD.timer); srWake(false); return; } tick(true); }, 1000);
  if (rec.log.length) sedWatchStart();
  return fig;
}
