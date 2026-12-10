/* ------------------------------------------------------------------ v8.17: procedural sedation, part 1: the record (PFT_SED)
   v8.19 adds reassessment: each dose starts a clock to its expected peak, and S.checks says what is due, overdue, done or missed.
   The engine behind the sedation recorder, modelled on the anaesthesia record: a pre-procedure assessment, then a time-stamped log
   of vital signs, drug doses, infusion changes, events and recovery scores, from which the totals, the chart, the warnings and the
   finished note are all derived. No DOM; node-testable. Times are epoch milliseconds, supplied by the caller.
   A record holds no name, date of birth or record number, and nothing here asks for one. */
(function (root) {
  'use strict';
  const S = {};
  const num = (v) => { if (typeof v === 'number') return v; const x = parseFloat(String(v === undefined || v === null ? '' : v).trim().replace(',', '.')); return isFinite(x) ? x : NaN; };
  const blank = (v) => v === undefined || v === null || String(v).trim() === '';
  const r1 = (x) => Math.round(x * 10) / 10, r2 = (x) => Math.round(x * 100) / 100, p2 = (n) => (n < 10 ? '0' : '') + n;
  const trim = (x) => String(r2(x));
  S.num = num; S.blank = blank;

  /* the ASA continuum of depth, as recorded at each set of vital signs */
  S.DEPTH = [
    { id: 'awake', n: 0, name: 'Awake', short: 'awake', def: 'Baseline: alert, or as before the first dose' },
    { id: 'min', n: 1, name: 'Minimal', short: 'minimal', def: 'Responds normally to voice; breathing and circulation unaffected' },
    { id: 'mod', n: 2, name: 'Moderate', short: 'moderate', def: 'Purposeful response to voice or light touch; no airway help needed; breathing adequate' },
    { id: 'deep', n: 3, name: 'Deep', short: 'deep', def: 'Purposeful response only after repeated or painful stimulation; the airway may need help' },
    { id: 'ga', n: 4, name: 'General anaesthesia', short: 'unrousable', def: 'Not rousable even by pain; breathing is often inadequate' }];
  S.depth = (id) => S.DEPTH.filter(d => d.id === id)[0] || null;

  /* drugs given as doses: [id, name, unit, quick amounts, class, what to do after a dose, seconds before judging it] */
  S.DRUGS = [
    ['midaz', 'Midazolam', 'mg', [0.5, 1, 2], 'sed', 'Give over at least 2 min, then wait at least 2 more before judging it; longer if frail or poorly perfused.', 240],
    ['fent', 'Fentanyl', 'mcg', [12.5, 25, 50], 'analg', 'Reassess at 3–5 min. Breathing is most depressed 5–15 min after the dose.', 180, 'Breathing is most depressed at 5–15 min', 900],
    ['prop', 'Propofol', 'mg', [10, 20, 30, 50], 'sed', 'Give slowly and assess over about 2 min before another increment.', 120],
    ['remi', 'Remimazolam', 'mg', [1.25, 2.5, 5], 'sed', 'Wait at least 2 min after the injection ends. Peak about 3 min.', 180],
    ['ket', 'Ketamine', 'mg', [10, 20, 50], 'sed', 'Onset about a minute. Watch for secretions and laryngospasm.', 120],
    ['etom', 'Etomidate', 'mg', [4, 6, 10], 'sed', 'Onset under a minute; hypnosis lasts 3–5 min. Myoclonus is not light sedation.', 60],
    ['lido', 'Lidocaine, topical', 'mg', [20, 50, 100], 'other', 'Counts toward the total local anaesthetic dose.', 0],
    ['nalox', 'Naloxone', 'mg', [0.04, 0.1, 0.2, 0.4], 'rev', 'Repeat every 2–3 min until breathing is adequate. It can wear off before the opioid does.', 120],
    ['flum', 'Flumazenil', 'mg', [0.2], 'rev', '0.2 mg over 15 s; again after 45 s, then every 60 s, to 1 mg in all. Resedation is possible.', 60],
    ['phen', 'Phenylephrine', 'mcg', [50, 100, 200], 'press', '', 0],
    ['ondan', 'Ondansetron', 'mg', [4], 'other', '', 0],
    ['glyco', 'Glycopyrrolate', 'mg', [0.2], 'other', '', 0]
  ].map(d => ({ id: d[0], name: d[1], unit: d[2], steps: d[3], cls: d[4], after: d[5], wait: d[6], late: d[7] || '', lateEnd: d[8] || 0 }));
  S.drug = (id) => S.DRUGS.filter(d => d.id === id)[0] || null;
  /* infusions: rate in the unit shown, converted to mL/h at the usual strength */
  S.INF = [{ id: 'propinf', name: 'Propofol infusion', unit: 'mcg/kg/min', steps: [5, 10, 25, 50], perMl: 10000, perHour: 60, strength: '10 mg/mL' },
    { id: 'dexinf', name: 'Dexmedetomidine infusion', unit: 'mcg/kg/h', steps: [0.2, 0.4, 0.6, 1], perMl: 4, perHour: 1, strength: '4 mcg/mL' }];
  S.inf = (id) => S.INF.filter(d => d.id === id)[0] || null;
  S.mlh = (id, rate, kg) => { const d = S.inf(id), w = num(kg), r = num(rate); return d && isFinite(w) && isFinite(r) ? r1(r * w * d.perHour / d.perMl) : NaN; };

  /* events: [id, label, class]. Airway and adverse events are counted in the summary. */
  S.EVENTS = [['timeout', 'Time-out done', 'proc'], ['start', 'Procedure start (scope in)', 'proc'], ['end', 'Procedure end (scope out)', 'proc'], ['pause', 'Procedure paused', 'proc'],
    ['jaw', 'Jaw thrust or chin lift', 'airway'], ['adjunct', 'Oral or nasal airway', 'airway'], ['suction', 'Suction', 'airway'], ['o2up', 'Oxygen increased', 'airway'], ['bvm', 'Bag-mask ventilation', 'airway'], ['ett', 'Intubated', 'airway'],
    ['apnoea', 'Apnoea or obstruction', 'adverse'], ['desat', 'Desaturation', 'adverse'], ['hypot', 'Hypotension treated', 'adverse'], ['brady', 'Bradycardia', 'adverse'], ['emesis', 'Vomiting or regurgitation', 'adverse'], ['spasm', 'Laryngospasm', 'adverse'], ['agit', 'Paradoxical agitation', 'adverse'],
    ['fluid', 'Fluid bolus', 'other'], ['recov', 'Recovery criteria met', 'proc'], ['handoff', 'Handed over to the nurse', 'proc'], ['note', 'Note', 'other']
  ].map(e => ({ id: e[0], label: e[1], cls: e[2] }));
  S.event = (id) => S.EVENTS.filter(e => e.id === id)[0] || null;

  /* Aldrete recovery score: five items, 0 to 2 each; 9 or 10 to leave monitored recovery */
  S.ALDRETE = [['act', 'Activity', ['Moves no limb', 'Moves two limbs on command', 'Moves all four limbs on command']], ['resp', 'Breathing', ['Apnoeic', 'Shallow or laboured', 'Breathes deeply and coughs']],
    ['circ', 'Circulation', ['Pressure 50% or more from baseline', 'Pressure 20–49% from baseline', 'Pressure within 20% of baseline']], ['cons', 'Consciousness', ['Not responding', 'Rousable on calling', 'Fully awake']],
    ['sat', 'Oxygen', ['Under 90% even on oxygen', 'Needs oxygen to stay above 90%', 'Above 92% on room air (or at baseline)']]].map(a => ({ id: a[0], name: a[1], opts: a[2] }));
  S.aldrete = (a) => S.ALDRETE.reduce((n, it) => n + (isFinite(num((a || {})[it.id])) ? Math.max(0, Math.min(2, num(a[it.id]))) : 0), 0);

  S.PROCS = ['EGD', 'Bronchoscopy', 'Transoesophageal echo', 'Cardioversion', 'Chest drain', 'Central line', 'Colonoscopy', 'Other'];
  S.O2 = ['Room air', 'Nasal cannula', 'Face mask', 'High-flow nasal oxygen', 'Non-invasive ventilation', 'Tracheal tube'];
  S.MONITORS = [['ecg', 'ECG'], ['spo2', 'Pulse oximetry'], ['nibp', 'Blood pressure every 5 min'], ['co2', 'Capnography'], ['suction', 'Suction tested'], ['bvm', 'Bag-mask and airways at hand'], ['iv', 'IV runs freely'], ['rev', 'Naloxone and flumazenil at hand']];
  S.VIT = [['hr', 'Heart rate', '/min', 20, 250], ['sbp', 'Systolic', 'mm Hg', 40, 300], ['dbp', 'Diastolic', 'mm Hg', 20, 200], ['spo2', 'SpO₂', '%', 40, 100], ['rr', 'Resp rate', '/min', 0, 60], ['co2', 'EtCO₂', 'mm Hg', 0, 120]];

  S.newRecord = () => ({ v: 1, t0: null, pre: { proc: 'EGD', ind: '', kg: '', age: '', asa: '', mall: '', solids: '', clears: '', urgent: false, plan: 'mod', o2: 'Nasal cannula', flow: '', consent: false, allergy: false, mon: {} }, log: [] });
  S.map = (s, d) => (isFinite(num(s)) && isFinite(num(d)) ? Math.round((num(s) + 2 * num(d)) / 3) : NaN);

  /* check and normalise a set of vital signs: at least one number; each within a plausible range */
  S.vitals = function (o) { const out = { k: 'vit' }; let n = 0;
    for (const f of S.VIT) { if (blank(o[f[0]])) continue; const x = num(o[f[0]]); if (!isFinite(x) || x < f[3] || x > f[4]) return { error: f[1] + ' between ' + f[3] + ' and ' + f[4] }; out[f[0]] = x; n++; }
    if (out.sbp !== undefined && out.dbp !== undefined && out.dbp >= out.sbp) return { error: 'Diastolic must be below systolic' };
    if (!n && !o.depth) return { error: 'Enter at least one value' };
    if (o.depth && S.depth(o.depth)) out.depth = o.depth; if (!blank(o.o2)) out.o2 = String(o.o2).slice(0, 40);
    return out; };
  /* example action thresholds from the guide: reasons to stop dosing and reassess, not validated stop rules */
  /* each crossing as [the value to look at again, what the log says] */
  S.flagList = function (e, base) { const f = []; if (!e || e.k !== 'vit') return f;
    if (e.spo2 !== undefined && e.spo2 < 90) f.push(['spo2', 'SpO₂ under 90%']); if (e.rr !== undefined && e.rr < 8) f.push(['rr', 'Respiratory rate under 8']);
    if (e.sbp !== undefined && e.sbp < 90) f.push(['sbp', 'Systolic under 90']); const m = S.map(e.sbp, e.dbp); if (isFinite(m) && m < 65) f.push(['sbp', 'MAP under 65']);
    if (e.hr !== undefined && e.hr < 50) f.push(['hr', 'Heart rate under 50']);
    if (e.co2 !== undefined && (e.co2 > 50 || (base && base.co2 !== undefined && Math.abs(e.co2 - base.co2) >= 10))) f.push(['co2', e.co2 > 50 ? 'EtCO₂ over 50' : 'EtCO₂ 10 or more from baseline']);
    if (e.depth && S.depth(e.depth).n >= 4) f.push(['depth', 'Unrousable']);
    return f; };
  S.flags = (e, base) => S.flagList(e, base).map(x => x[1]);

  /* the log stays in time order; add returns the entry's new index */
  S.add = function (rec, e, t) { e = Object.assign({}, e, { t: t }); if (rec.t0 === null || t < rec.t0) rec.t0 = rec.t0 === null ? t : Math.min(rec.t0, t);
    let i = rec.log.length; while (i > 0 && rec.log[i - 1].t > t) i--; rec.log.splice(i, 0, e); return i; };
  S.remove = (rec, i) => { rec.log.splice(i, 1); if (!rec.log.length) rec.t0 = null; };
  S.dose = (id, amount, name, unit) => { const d = S.drug(id), a = num(amount); if (!isFinite(a) || a <= 0 || a > 100000) return { error: 'Dose: a number above zero' };
    return d ? { k: 'drug', id: d.id, name: d.name, unit: d.unit, dose: a } : blank(name) ? { error: 'Name the drug' } : { k: 'drug', id: 'x:' + String(name).trim().toLowerCase(), name: String(name).trim().slice(0, 40), unit: String(unit || 'mg').slice(0, 12), dose: a }; };
  S.rate = (id, rate) => { const d = S.inf(id), a = num(rate); return !d ? { error: 'Unknown infusion' } : !isFinite(a) || a < 0 || a > 1000 ? { error: 'Rate: zero or more' } : { k: 'inf', id: d.id, name: d.name, unit: d.unit, rate: a }; };
  S.ev = (id, note) => { const d = S.event(id); return d ? { k: 'ev', id: d.id, label: d.label, cls: d.cls, note: blank(note) ? '' : String(note).trim().slice(0, 200) } : { error: 'Unknown event' }; };
  S.ald = (a) => ({ k: 'ald', a: Object.assign({}, a), score: S.aldrete(a) });

  const SED = { sed: 1, analg: 1 };
  /* everything the summary panel, the note and the chart need */
  S.summary = function (rec) {
    const L = rec.log, vit = L.filter(e => e.k === 'vit'), drugs = L.filter(e => e.k === 'drug'), evs = L.filter(e => e.k === 'ev'), sets = vit.filter(e => S.hasNum(e)), o = { n: L.length, vitN: vit.length, setN: sets.length, lookN: vit.length - sets.length };
    o.start = rec.t0; o.last = L.length ? L[L.length - 1].t : null;
    const firstSed = L.filter(e => (e.k === 'drug' && S.drug(e.id) && SED[S.drug(e.id).cls]) || (e.k === 'inf' && e.rate > 0))[0];
    const ps = evs.filter(e => e.id === 'start')[0], pe = evs.filter(e => e.id === 'end').slice(-1)[0];
    o.sedStart = firstSed ? firstSed.t : null; o.procStart = ps ? ps.t : null; o.procEnd = pe ? pe.t : null;
    /* sedation time runs from the first sedative to the handover (the end of continuous attendance), or to the end of the procedure if no handover is logged */
    const ho = evs.filter(e => e.id === 'handoff').slice(-1)[0]; o.handoff = ho ? ho.t : null; o.sedEnd = o.handoff !== null ? o.handoff : o.procEnd; o.sedEndBy = o.handoff !== null ? 'handoff' : o.procEnd !== null ? 'end' : null;
    o.sedMin = o.sedStart !== null && o.sedEnd !== null && o.sedEnd >= o.sedStart ? Math.round((o.sedEnd - o.sedStart) / 60000) : null;
    o.procMin = o.procStart !== null && o.procEnd !== null && o.procEnd >= o.procStart ? Math.round((o.procEnd - o.procStart) / 60000) : null;
    const kg = num(rec.pre.kg), tot = {}, order = [];
    drugs.forEach(e => { if (!tot[e.id]) { tot[e.id] = { id: e.id, name: e.name, unit: e.unit, total: 0, n: 0, first: e.t, last: e.t, doses: [] }; order.push(e.id); } const x = tot[e.id]; x.total = r2(x.total + e.dose); x.n++; x.last = e.t; x.doses.push([e.t, e.dose]); });
    o.totals = order.map(id => Object.assign(tot[id], { perKg: isFinite(kg) && kg > 0 ? r2(tot[id].total / kg) : null }));
    o.rates = L.filter(e => e.k === 'inf');
    const lo = (k) => vit.reduce((m, e) => (e[k] !== undefined && (m === null || e[k] < m) ? e[k] : m), null), hi = (k) => vit.reduce((m, e) => (e[k] !== undefined && (m === null || e[k] > m) ? e[k] : m), null);
    o.low = { spo2: lo('spo2'), sbp: lo('sbp'), hr: lo('hr'), rr: lo('rr'), map: vit.reduce((m, e) => { const x = S.map(e.sbp, e.dbp); return isFinite(x) && (m === null || x < m) ? x : m; }, null) };
    o.high = { co2: hi('co2'), hr: hi('hr'), sbp: hi('sbp') };
    o.base = vit[0] || null;
    o.deepest = vit.reduce((m, e) => (e.depth && (m === null || S.depth(e.depth).n > S.depth(m).n) ? e.depth : m), null);
    o.airway = evs.filter(e => e.cls === 'airway'); o.adverse = evs.filter(e => e.cls === 'adverse');
    o.reversal = drugs.filter(e => S.drug(e.id) && S.drug(e.id).cls === 'rev');
    /* the longest stretch without recorded vital signs between the first sedative and the end of sedation time (or the last entry) */
    o.gapMin = null; if (o.sedStart !== null) { const end = o.sedEnd !== null && o.sedEnd > o.sedStart ? o.sedEnd : o.last, pts = [o.sedStart].concat(sets.filter(e => e.t > o.sedStart && e.t < end).map(e => e.t), [end]); let g = 0; for (let i = 1; i < pts.length; i++) g = Math.max(g, pts[i] - pts[i - 1]); o.gapMin = r1(g / 60000); }
    o.flagged = vit.map(e => ({ t: e.t, flags: S.flags(e, o.base) })).filter(x => x.flags.length);
    const al = L.filter(e => e.k === 'ald').slice(-1)[0]; o.aldrete = al ? { t: al.t, score: al.score } : null;
    return o;
  };
  /* ---- v8.19: reassessment ----
     Each dose starts its own clock to the time its effect is expected to show, and the recorder asks for a look at that time; where a
     second effect peaks later (breathing after fentanyl, the full reversal after flumazenil) it asks again. A look is a set of vital
     signs, or the depth alone (the fentanyl breathing check wants a breathing value), recorded from shortly before the time asked.
     Times are seconds after the dose was logged.
     [due, key, short name, what is happening, what to look at, which recorded values count as the look, earliest second a look counts] */
  const F_SED = ['depth', 'rr', 'co2', 'spo2'], F_RESP = ['rr', 'co2', 'spo2'], F_SBP = F_SED.concat(['sbp']), F_BP = ['sbp', 'hr'], F_DEX = ['hr', 'sbp', 'depth'], F_NUM = ['hr', 'sbp', 'spo2', 'rr', 'co2'];
  const CK = (rows) => rows.map(r => ({ at: r[0], key: r[1], short: r[2], title: r[3], look: r[4], fields: r[5], from: r[6] === undefined ? Math.max(0, r[0] - 30) : r[6] }));
  S.CHECKS = {
    midaz: CK([[240, 'peak', 'peak check', 'can be judged now (sedation is reached at 3–5 min)', 'Depth, airway, breathing. Later if frail or the circulation is slow.', F_SED]]),
    fent: CK([[180, 'peak', 'peak check', 'analgesia at its peak (3–5 min)', 'Comfort and breathing.', F_SED],
      [480, 'resp', 'breathing check', 'breathing is most depressed now (5–15 min after the dose)', 'Respiratory rate, capnogram or saturation: a number, not the depth alone.', F_RESP, 300]]),
    prop: CK([[120, 'peak', 'peak check', 'at its expected peak (about 2 min)', 'Airway, breathing, pressure, depth.', F_SBP]]),
    remi: CK([[180, 'peak', 'peak check', 'at its expected peak (3–3.5 min)', 'Depth, airway, breathing.', F_SED]]),
    ket: CK([[120, 'peak', 'peak check', 'can be judged now (it works within a minute)', 'Depth, airway, secretions, breathing.', F_SED]]),
    etom: CK([[60, 'peak', 'peak check', 'can be judged now (onset within a minute; hypnosis lasts 3–5 min)', 'Depth, airway, breathing. Myoclonus is not light sedation.', F_SED]]),
    nalox: CK([[120, 'resp', 'response check', 'should be working (onset within 2 min)', 'Breathing and rousability. Repeat every 2–3 min if not adequate.', F_SED]]),
    flum: CK([[60, 'resp', 'response check', 'should be starting to work (onset 1–2 min)', 'Rousable? If not, the next 0.2 mg, to 1 mg in all.', F_SED],
      [360, 'peak', 'peak check', 'at its peak (6–10 min)', 'Depth and breathing. Resedation is possible as it wears off.', F_SED, 300]]),
    phen: CK([[120, 'bp', 'pressure check', 'pressure response due', 'Pressure and heart rate.', F_BP, 60]])
  };
  /* infusions: asked after a start or an increase */
  S.INFCHECKS = {
    propinf: CK([[300, 'peak', 'rate check', 'new rate at its effect (allow 3–5 min)', 'Depth, breathing, pressure before another change.', F_SBP, 180]]),
    dexinf: CK([[600, 'onset', 'onset check', 'starting to work (onset 5–10 min)', 'Heart rate, pressure, depth.', F_DEX, 300],
      [1200, 'peak', 'peak check', 'near its peak (15–30 min)', 'Heart rate, pressure, depth.', F_DEX, 900]])
  };
  const CK_END = CK([[0, 'end', 'scope-out check', 'the stimulus is gone', 'Depth and breathing: the same drug sedates more deeply once the stimulus stops.', F_SED, 0]])[0];
  const CK_FLAG = CK([[120, 'flag', 'recheck', '', 'Record it again once you have acted.', [], 30]])[0];
  /* seconds: a look more than LATE after it was asked for is late; prompts pause after STALE without an entry;
     resedation is watched for WATCH after the last reversal dose; a set of vital signs is asked for every ROUTINE */
  S.LATE = 120; S.STALE = 1800; S.WATCH = 7200; S.ROUTINE = 300;
  S.hasNum = (e) => !!e && e.k === 'vit' && F_NUM.some(f => e[f] !== undefined);
  const hasAny = (e, fields) => fields.some(f => e[f] !== undefined && e[f] !== '');

  /* what the clock strip shows: seconds since the last set of vital signs and the last dose, and whether that dose can be judged yet.
     A depth tapped on its own is a look, not a set: the 5-minute clock runs on entries that hold a number. */
  S.since = function (rec, now) { const L = rec.log, v = L.filter(S.hasNum).slice(-1)[0], d = L.filter(e => e.k === 'drug' && S.drug(e.id) && SED[S.drug(e.id).cls]).slice(-1)[0], s = S.summary(rec);
    /* vital signs stay due through recovery: the stimulus ending is when respiratory depression shows */
    const active = s.sedStart !== null && !L.some(e => e.k === 'ev' && (e.id === 'recov' || e.id === 'handoff'));
    const out = { elapsed: rec.t0 === null ? null : Math.max(0, Math.round((now - rec.t0) / 1000)), vit: v ? Math.max(0, Math.round((now - v.t) / 1000)) : null, active: active };
    /* due 5 min after the last set, but never sooner than a minute after the first sedative */
    out.vitAt = !active ? null : v ? Math.max(v.t + S.ROUTINE * 1000, s.sedStart + 60000) : s.sedStart + 60000;
    out.vitDue = active && now >= out.vitAt;
    if (d) { const dd = S.drug(d.id), sec = Math.max(0, Math.round((now - d.t) / 1000)); out.drug = { id: d.id, name: d.name, dose: d.dose, unit: d.unit, sec: sec, wait: dd.wait, ready: sec >= dd.wait, after: dd.after, late: dd.late && sec >= dd.wait && sec < dd.lateEnd ? dd.late : '' }; } else out.drug = null;
    return out; };

  /* every reassessment the record calls for, and what became of it:
     wait (not yet time) · due · over (more than 2 min past) · done · late · missed (the next dose or the handover came first) ·
     redosed (the same drug was given again before the check fell due) · closed (handed over before it fell due) */
  S.checks = function (rec, now) {
    const L = rec.log, out = { list: [], open: [], due: [], next: null, alert: '', routine: null, watch: null, stale: false, idle: null, byVit: {}, bySrc: {}, stats: { n: 0, done: 0, late: 0, missed: 0, open: 0, redosed: 0, closed: 0 } };
    if (!L.length) return out;
    const sum = S.summary(rec), close = L.filter(e => e.k === 'ev' && (e.id === 'recov' || e.id === 'handoff'))[0] || null, items = [];
    const mk = (kind, i, e, name, c, cls, n) => ({ id: kind + ':' + e.t + ':' + (e.id || '') + ':' + c.key + c.at, kind: kind, i: i, t: e.t, name: name, cls: cls || '', first: !n, key: c.key, short: c.short, title: c.title, look: c.look, fields: c.fields, at: c.at, due: e.t + c.at * 1000, from: e.t + c.from * 1000, state: '', doneAt: null, by: -1, lag: null, endAt: null });
    L.forEach((e, i) => {
      if (e.k === 'drug' && S.CHECKS[e.id]) S.CHECKS[e.id].forEach((c, n) => items.push(mk('drug', i, e, e.name + ' ' + trim(e.dose) + ' ' + e.unit, c, S.drug(e.id).cls, n)));
      else if (e.k === 'inf' && S.INFCHECKS[e.id] && e.rate > 0) { let prev = null; for (let j = i - 1; j >= 0 && !prev; j--) if (L[j].k === 'inf' && L[j].id === e.id) prev = L[j];
        if (!prev || e.rate > prev.rate) S.INFCHECKS[e.id].forEach((c, n) => items.push(mk('inf', i, e, e.name + ' ' + trim(e.rate) + ' ' + e.unit, c, 'sed', n))); }
      else if (e.k === 'ev' && e.id === 'end' && sum.sedStart !== null && sum.sedStart <= e.t) items.push(mk('ev', i, e, 'Scope out', CK_END));
      else if (e.k === 'vit' && sum.sedStart !== null && e.t >= sum.sedStart) { const fl = S.flagList(e, sum.base);
        if (fl.length) items.push(mk('flag', i, e, 'Threshold crossed', Object.assign({}, CK_FLAG, { title: fl.map(x => x[1]).join(', '), fields: fl.map(x => x[0]).filter((f, k, a) => a.indexOf(f) === k) }))); }
    });
    /* two doses back-timed to the same minute would share an id: number the later ones */
    const dup = {}; items.forEach(c => { dup[c.id] = (dup[c.id] || 0) + 1; if (dup[c.id] > 1) c.id += '#' + dup[c.id]; });
    items.forEach(c => { let v = null, vi = -1, e2 = null; const same = c.kind === 'drug' || c.kind === 'inf';
      for (let j = c.i + 1; j < L.length && !(v && (e2 || !same)); j++) { const e = L[j];
        if (!v && e.k === 'vit' && e.t >= c.from && hasAny(e, c.fields)) { v = e; vi = j; }
        if (!e2 && same && e.k === c.kind && e.id === L[c.i].id) e2 = e; }
      const tv = v ? v.t : Infinity, t2 = e2 ? e2.t : Infinity, tc = close && close.t >= c.t ? close.t : Infinity;
      if (v && tv <= t2 && tv <= tc) { c.doneAt = tv; c.by = vi; c.lag = Math.round((tv - c.due) / 1000); c.state = tv - c.due > S.LATE * 1000 ? 'late' : 'done'; (out.byVit[vi] = out.byVit[vi] || []).push(c); }
      else if (e2 && t2 <= tc) { c.state = c.cls === 'rev' || t2 < c.due ? 'redosed' : 'missed'; c.endAt = t2; }
      else if (tc < Infinity) { c.state = c.due <= tc ? 'missed' : 'closed'; c.endAt = tc; }
      else c.state = now < c.due ? 'wait' : now - c.due < S.LATE * 1000 ? 'due' : 'over';
      (out.bySrc[c.i] = out.bySrc[c.i] || []).push(c); });
    items.sort((a, b) => a.due - b.due || a.i - b.i);
    const st = out.stats; items.forEach(c => { if (st[c.state] !== undefined) st[c.state]++; else st.open++; }); st.n = st.done + st.late + st.missed; out.list = items;
    /* the standing request: a set of vital signs every 5 min from the first sedative to recovery or handover */
    if (sum.sedStart !== null && !close) { const lv = L.filter(S.hasNum).slice(-1)[0] || null, due = lv ? Math.max(lv.t + S.ROUTINE * 1000, sum.sedStart + 60000) : sum.sedStart + 60000;
      out.routine = { id: 'routine:' + due, kind: 'routine', i: -1, t: lv ? lv.t : sum.sedStart, name: 'Vital signs', cls: '', key: 'routine', short: 'next set', title: lv ? '5 min since the last set' : 'none recorded since the first sedative',
        look: 'Pressure, heart rate, saturation, breathing, depth.', fields: F_NUM, at: S.ROUTINE, due: due, from: due, state: now < due ? 'wait' : now - due < S.LATE * 1000 ? 'due' : 'over', doneAt: null, by: -1, lag: null, endAt: null }; }
    out.open = items.filter(c => c.state === 'wait' || c.state === 'due' || c.state === 'over').concat(out.routine ? [out.routine] : []).sort((a, b) => a.due - b.due);
    out.idle = Math.max(0, Math.round((now - L[L.length - 1].t) / 1000)); out.stale = out.open.length > 0 && out.idle > S.STALE;
    out.due = out.open.filter(c => c.state !== 'wait'); out.next = out.open.filter(c => c.state === 'wait')[0] || null;
    out.alert = out.stale ? '' : out.due.some(c => c.state === 'over') ? 'over' : out.due.length ? 'due' : '';
    const rv = sum.reversal.slice(-1)[0]; if (rv) out.watch = { t: rv.t, until: rv.t + S.WATCH * 1000, on: now < rv.t + S.WATCH * 1000, names: sum.reversal.map(e => e.name.toLowerCase()).filter((n, k, a) => a.indexOf(n) === k) };
    return out;
  };
  S.checkWhat = (c) => (c.kind === 'flag' ? 'threshold crossing at ' + S.clock(c.t) : c.kind === 'ev' ? 'scope out at ' + S.clock(c.t) : c.name.toLowerCase() + ' given ' + S.clock(c.t));
  /* one sentence for the note, as things stood at the last entry */
  S.checkNote = function (rec) { if (!rec.log.length) return ''; const k = S.checks(rec, rec.log[rec.log.length - 1].t), C = S.clock;
    const late = k.list.filter(c => c.state === 'late'), miss = k.list.filter(c => c.state === 'missed' || c.state === 'over'), done = k.stats.done, n = done + late.length + miss.length; if (!n) return '';
    return 'Reassessment: ' + n + ' timed ' + (n === 1 ? 'check' : 'checks') + ' (dose peaks, rate changes, threshold crossings, scope out); ' + done + ' recorded within 2 min' +
      (late.length ? '; ' + late.length + ' later (' + late.map(c => S.checkWhat(c) + ', recorded ' + C(c.doneAt)).join('; ') + ')' : '') +
      (miss.length ? '; ' + miss.length + ' not recorded (' + miss.map(c => S.checkWhat(c) + ', ' + c.short + ' due ' + C(c.due)).join('; ') + ')' : '') + '.'; };
  /* the reference table on the recorder's page is built from the same numbers the prompts use */
  S.checkRows = function () { const row = (name, cs) => [name, cs.map(c => S.mmss(c.at)).join(' and '), cs.map(c => c.title.replace(/^./, x => x.toUpperCase()) + '. ' + c.look).join(' ')];
    return S.DRUGS.filter(d => S.CHECKS[d.id]).map(d => row(d.name, S.CHECKS[d.id])).concat(S.INF.filter(d => S.INFCHECKS[d.id]).map(d => row(d.name + ', started or raised', S.INFCHECKS[d.id]))); };

  /* ---- text ---- */
  S.clock = (t) => { const d = new Date(t); return p2(d.getHours()) + ':' + p2(d.getMinutes()); };
  S.date = (t) => { const d = new Date(t); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); };
  S.mmss = (sec) => (sec === null || !isFinite(sec) ? '–' : Math.floor(sec / 60) + ':' + p2(Math.floor(sec % 60)));
  S.vitLine = (e) => [e.hr !== undefined ? 'HR ' + e.hr : '', e.sbp !== undefined ? 'BP ' + e.sbp + (e.dbp !== undefined ? '/' + e.dbp + ' (' + S.map(e.sbp, e.dbp) + ')' : '') : '', e.spo2 !== undefined ? 'SpO2 ' + e.spo2 + '%' : '', e.rr !== undefined ? 'RR ' + e.rr : '', e.co2 !== undefined ? 'EtCO2 ' + e.co2 : '', e.depth ? S.depth(e.depth).short : '', e.o2 || ''].filter(Boolean).join('  ');
  S.line = (e) => (e.k === 'vit' ? S.vitLine(e) : e.k === 'drug' ? e.name + ' ' + trim(e.dose) + ' ' + e.unit : e.k === 'inf' ? e.name + (e.rate > 0 ? ' ' + trim(e.rate) + ' ' + e.unit : ' stopped') : e.k === 'ald' ? 'Aldrete score ' + e.score + '/10' : e.label + (e.note ? ': ' + e.note : ''));
  S.note = function (rec) {
    const s = S.summary(rec), p = rec.pre, C = S.clock, out = [], L = rec.log; if (!L.length) return '';
    out.push('PROCEDURAL SEDATION RECORD');
    out.push('Procedure: ' + (p.proc || 'not stated') + (blank(p.ind) ? '' : '. Indication: ' + String(p.ind).trim()) + '.');
    out.push('Date ' + S.date(s.start) + '. Record ' + C(s.start) + '–' + C(s.last) + (s.sedStart !== null ? '. First sedative ' + C(s.sedStart) : '') + (s.procStart !== null ? '. Procedure ' + C(s.procStart) + (s.procEnd !== null ? '–' + C(s.procEnd) : ' (end not recorded)') : '') + (s.sedMin !== null ? '. Sedation time ' + s.sedMin + ' min (first sedative to ' + (s.sedEndBy === 'handoff' ? 'handover at ' + C(s.sedEnd) : 'end of procedure; handover not recorded') + ')' : '') + '.');
    const mon = S.MONITORS.filter(m => p.mon && p.mon[m[0]]).map(m => m[1]);
    out.push('Before: ' + [blank(p.kg) ? '' : 'weight ' + p.kg + ' kg', blank(p.age) ? '' : 'age ' + p.age, blank(p.asa) ? '' : 'ASA class ' + p.asa, blank(p.mall) ? '' : 'Mallampati ' + p.mall,
      p.urgent ? 'not fasted (urgent)' : (blank(p.solids) && blank(p.clears) ? '' : 'last solids ' + (blank(p.solids) ? '?' : p.solids) + ' h, clear liquids ' + (blank(p.clears) ? '?' : p.clears) + ' h'),
      p.consent ? 'consent obtained' : '', p.allergy ? 'allergies and medications reviewed' : '', 'planned depth ' + (S.depth(p.plan) || S.depth('mod')).short, 'oxygen: ' + p.o2 + (blank(p.flow) ? '' : ' ' + p.flow)].filter(Boolean).join('; ') + '.');
    if (mon.length) out.push('Monitoring and equipment: ' + mon.join(', ') + '.');
    out.push(''); out.push('Medications:');
    if (!s.totals.length && !s.rates.length) out.push('  none recorded');
    s.totals.forEach(x => out.push('  ' + x.name + ' ' + trim(x.total) + ' ' + x.unit + ' total' + (x.perKg !== null ? ' (' + trim(x.perKg) + ' ' + x.unit + '/kg)' : '') + ': ' + x.doses.map(d => trim(d[1]) + ' at ' + C(d[0])).join(', ')));
    s.rates.forEach(e => out.push('  ' + C(e.t) + ' ' + S.line(e) + (e.rate > 0 && isFinite(S.mlh(e.id, e.rate, p.kg)) ? ' (' + S.mlh(e.id, e.rate, p.kg) + ' mL/h)' : '')));
    out.push(''); out.push('Vital signs (' + s.setN + (s.setN === 1 ? ' set' : ' sets') + (s.lookN ? ' and ' + s.lookN + (s.lookN === 1 ? ' depth check' : ' depth checks') : '') + (s.gapMin !== null ? '; longest interval while sedated ' + s.gapMin + ' min' : '') + '):');
    L.filter(e => e.k === 'vit').forEach(e => out.push('  ' + C(e.t) + '  ' + S.vitLine(e)));
    const ext = [s.low.spo2 !== null ? 'lowest SpO2 ' + s.low.spo2 + '%' : '', s.low.sbp !== null ? 'lowest systolic ' + s.low.sbp : '', s.low.map !== null ? 'lowest MAP ' + s.low.map : '', s.high.co2 !== null ? 'highest EtCO2 ' + s.high.co2 : '', s.deepest ? 'deepest level ' + S.depth(s.deepest).short : ''].filter(Boolean);
    if (ext.length) out.push('  ' + ext.join('; ').replace(/^./, c => c.toUpperCase()) + '.');
    const evs = L.filter(e => e.k === 'ev' || e.k === 'ald');
    if (evs.length) { out.push(''); out.push('Events:'); evs.forEach(e => out.push('  ' + C(e.t) + '  ' + S.line(e))); }
    out.push('');
    const ckn = S.checkNote(rec), ckw = S.checks(rec, s.last).watch; if (ckn) out.push(ckn);
    out.push('Airway interventions: ' + (s.airway.length ? s.airway.map(e => e.label.toLowerCase()).join(', ') : 'none recorded') + '.');
    out.push('Adverse events: ' + (s.adverse.length ? s.adverse.map(e => e.label.toLowerCase()).join(', ') : 'none recorded') + '.' + (s.reversal.length ? ' Reversal given: ' + s.reversal.map(e => e.name.toLowerCase() + ' ' + trim(e.dose) + ' ' + e.unit).join(', ') + '.' : ''));
    if (ckw) out.push('Reversal watch: observe for resedation until ' + C(ckw.until) + ', 2 h after the last reversal dose at ' + C(ckw.t) + '.');
    out.push('Recovery: ' + (s.aldrete ? 'Aldrete ' + s.aldrete.score + '/10 at ' + C(s.aldrete.t) : 'score not recorded') + '.');
    return out.join('\n');
  };
  S.csv = function (rec) { const q = (x) => '"' + String(x === undefined || x === null ? '' : x).replace(/"/g, '""') + '"', rows = [['time', 'minutes', 'type', 'entry', 'hr', 'sbp', 'dbp', 'map', 'spo2', 'rr', 'etco2', 'depth', 'drug', 'dose', 'unit', 'reassessment']], by = rec.log.length ? S.checks(rec, rec.log[rec.log.length - 1].t).byVit : {};
    rec.log.forEach((e, i) => rows.push([S.clock(e.t), r1((e.t - rec.t0) / 60000), e.k, S.line(e), e.hr, e.sbp, e.dbp, e.k === 'vit' && isFinite(S.map(e.sbp, e.dbp)) ? S.map(e.sbp, e.dbp) : '', e.spo2, e.rr, e.co2, e.depth || '', e.k === 'drug' || e.k === 'inf' ? e.name : '', e.k === 'drug' ? e.dose : e.k === 'inf' ? e.rate : '', e.k === 'drug' || e.k === 'inf' ? e.unit : '',
      (by[i] || []).map(c => (c.kind === 'flag' ? 'threshold recheck' : c.kind === 'ev' ? 'scope out' : c.name) + ' +' + S.mmss(Math.max(0, Math.round((c.doneAt - c.t) / 1000)))).join('; ')]));
    return rows.map(r => r.map(q).join(',')).join('\n'); };
  /* the record as a page to print: the note, and the chart if the caller passes its SVG */
  S.sheet = function (rec, svg) { const e = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'), n = S.note(rec); if (!n) return '';
    return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Procedural sedation record</title><style>body{font:13px/1.5 system-ui,sans-serif;color:#222;max-width:820px;margin:24px auto;padding:0 16px}pre{font:12px/1.5 ui-monospace,Menlo,Consolas,monospace;white-space:pre-wrap}svg{width:100%;height:auto;border:1px solid #ccc;font:10px system-ui,sans-serif}.sr-grid{stroke:#ddd;stroke-width:1}.sr-grid.maj{stroke:#bbb}.sr-ax{fill:#555}.sr-bp{stroke:#222;stroke-width:1.6;fill:none}.sr-bpl{stroke:#222;stroke-width:1;opacity:.35}.sr-hr{fill:#BF5700}.sr-hrl{stroke:#BF5700;stroke-width:1.4;fill:none}.sr-sp{fill:#fff;stroke:#3D6C98;stroke-width:1.6}.sr-spl{stroke:#3D6C98;stroke-width:1.4;fill:none}.sr-dose{fill:#222}.sr-infbar{fill:#222;opacity:.35}.sr-evl{stroke:#777;stroke-dasharray:3 3}.sr-flag{fill:#B35F5C;opacity:.18}.sr-proc{fill:#000;opacity:.05}.sr-hit{fill:transparent}.sr-tx{fill:#222}.s{color:#555;font-size:11.5px}@media print{body{margin:0}}</style></head><body>' +
      (svg ? svg : '') + '<pre>' + e(n) + '</pre><p class="s">Made with a study and documentation aid. Times are from the device clock. The hospital record is the legal record: check this against it before filing.</p></body></html>'; };

  /* a made-up record that ends now: moderate sedation with one desaturation, treated. For the Example button and the tests. */
  S.example = function (now) { const r = S.newRecord(), A = (e, min) => S.add(r, e, now - Math.round((27 - min) * 60000));
    Object.assign(r.pre, { proc: 'EGD', ind: 'Melaena, haemoglobin falling', kg: '78', age: '67', asa: 'III', mall: 'II', solids: '9', clears: '4', plan: 'mod', o2: 'Nasal cannula', flow: '3 L/min', consent: true, allergy: true,
      mon: { ecg: true, spo2: true, nibp: true, co2: true, suction: true, bvm: true, iv: true, rev: true } });
    A(S.vitals({ hr: 92, sbp: 128, dbp: 72, spo2: 97, rr: 18, co2: 36, depth: 'awake' }), 0); A(S.ev('timeout'), 1);
    A(S.dose('fent', 25), 2); A(S.vitals({ hr: 90, sbp: 124, dbp: 70, spo2: 97, rr: 16, co2: 37, depth: 'min' }), 5);
    A(S.dose('midaz', 0.5), 6); A(S.vitals({ hr: 86, sbp: 116, dbp: 66, spo2: 96, rr: 14, co2: 39, depth: 'mod' }), 10); A(S.ev('start'), 10.5);
    A(S.dose('midaz', 0.5), 12); A(S.vitals({ hr: 84, sbp: 108, dbp: 60, spo2: 93, rr: 11, co2: 44, depth: 'mod' }), 15);
    A(S.vitals({ hr: 78, sbp: 98, dbp: 54, spo2: 88, rr: 7, co2: 51, depth: 'deep' }), 17.5); A(S.ev('desat'), 17.6); A(S.ev('jaw'), 17.8); A(S.ev('o2up', '6 L/min'), 18);
    A(S.vitals({ hr: 82, sbp: 104, dbp: 58, spo2: 95, rr: 12, co2: 45, depth: 'mod' }), 20); A(S.ev('end'), 21);
    A(S.vitals({ hr: 84, sbp: 112, dbp: 64, spo2: 96, rr: 14, co2: 41, depth: 'min' }), 25); A(S.ald({ act: 2, resp: 2, circ: 2, cons: 1, sat: 1 }), 26); A(S.ev('handoff'), 26.5);
    return r; };

  /* ---- weight-based reference doses, from the guide's label frameworks and trial regimens ---- */
  S.doses = function (kgIn, old) { const kg = num(kgIn); if (!isFinite(kg) || kg < 30 || kg > 300) return { error: 'Weight between 30 and 300 kg' };
    const mlh = (lo, hi, perMl) => r1(lo / perMl) + '–' + r1(hi / perMl) + ' mL/h';
    return { kg: kg, rows: [
      ['Propofol', 'Cautious bedside start', '10 mg slowly, then about 2 min', 'A conservative adaptation for a selected stable ICU adult, not a label dose'],
      ['Propofol', 'Label: sedation initiation', Math.round(0.5 * kg) + ' mg over 3–5 min (0.5 mg/kg)', 'A reference, not a loading dose for a critically ill patient'],
      ['Propofol', 'Label: sedation maintenance', '25–75 mcg/kg/min = ' + mlh(25 * kg * 60 / 1000, 75 * kg * 60 / 1000, 10), 'At 10 mg/mL. Increments of 10–20 mg; an infusion is preferred to repeated boluses'],
      ['Propofol', 'Already intubated, ICU', '5–50 mcg/kg/min = ' + mlh(5 * kg * 60 / 1000, 50 * kg * 60 / 1000, 10), 'Change by 5–10 mcg/kg/min, at least 5 min apart'],
      ['Midazolam', 'Start', '0.5 mg over at least 2 min', old ? 'Age 60 or over, or debilitated: no more than 1.5 mg at first; more than 3.5 mg in total is rarely needed' : '0.5–1 mg in a patient with better reserve; titrate no faster than 1 mg over 2 min'],
      ['Fentanyl', 'For discomfort', '12.5–25 mcg slowly', 'Reassess at 3–5 min; not an automatic repeat'],
      ['Remimazolam', 'Label', old ? '2.5–5 mg over 1 min (ASA III–IV)' : '5 mg over 1 min', (old ? '1.25–2.5 mg' : '2.5 mg') + ' supplements over 15 s, at least 2 min after the last injection ends'],
      ['Dexmedetomidine', 'Label load', Math.round((old ? 0.5 : 1) * kg) + ' mcg over 10 min (' + (old ? '0.5' : '1') + ' mcg/kg)', 'Often omitted in the ICU when hypotension or bradycardia is a concern'],
      ['Dexmedetomidine', 'Infusion', '0.2–1 mcg/kg/h = ' + mlh(0.2 * kg, 1 * kg, 4), 'At 4 mcg/mL. Per hour, where propofol is per minute'],
      ['Ketamine', 'Adjunct before propofol', r1(0.15 * kg) + ' mg once (0.15 mg/kg)', 'One trial regimen; not a dissociative dose'],
      ['Etomidate', 'Trial regimen', r1(0.1 * kg) + ' mg, then ' + r1(0.05 * kg) + ' mg increments', 'Off label for sedation; avoid repeated dosing in sepsis'],
      ['Naloxone', 'Reversal', '0.1–0.2 mg every 2–3 min', '0.04 mg steps in an opioid-dependent patient who can be supported'],
      ['Flumazenil', 'Reversal', '0.2 mg over 15 s; again after 45 s, then every 60 s', 'To 1 mg in all. Seizure risk with long-term benzodiazepines']] }; };

  root.PFT_SED = S;
  if (typeof module !== 'undefined' && module.exports) module.exports = S;
})(typeof window !== 'undefined' ? window : globalThis);
