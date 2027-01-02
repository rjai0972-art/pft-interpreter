/* ------------------------------------------------------------------ cardiac output without a Swan
   Four pages for the monitoring area and the small models behind their tools, as pure functions:
   - the monitors as a table (what goes into the patient, how the stroke volume is found, what is calibrated, what each
     gives and what breaks it) and a chooser that grades each one against a patient and a question;
   - the pulse contour in the FloTrac form (stroke volume = the standard deviation of the arterial pressure × a factor
     for vascular tone): a wave, its standard deviation over 2,000 samples, and what is printed when the tone has moved
     further than the factor has followed;
   - the conditions under which stroke-volume and pulse-pressure variation can be believed, as a checklist with the test
     to do instead;
   - the HemoSphere as a map from what is plugged in to what the screen can show;
   - the finger cuff: the hydrostatic correction and the Physiocal interval;
   - transpulmonary thermodilution: the volumes from the output and two times of the curve, and back again.
   The numbers are teaching values. Nothing here stores or sends anything. */
(function (root) {
  'use strict';
  const MON = root.PFT_MONITOR;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const fx = (v, dp) => (v === null || v === undefined || !isFinite(v) ? '—' : v.toFixed(dp === undefined ? 0 : dp));

  /* ================================================================== the monitors ================================================================== */
  const TIERS = [
    { id: 'non', name: 'Nothing goes in', sub: 'a probe, a cuff or four pads on the skin' },
    { id: 'mini', name: 'A line or a probe already in place', sub: 'the wave is read; nothing is calibrated' },
    { id: 'cal', name: 'An arterial and a central line', sub: 'an indicator is injected and the contour is calibrated to it' },
    { id: 'pac', name: 'A catheter through the heart', sub: 'the reference' }];
  const DEVICES = [
    { id: 'echo', tier: 'non', name: 'Echo (LVOT VTI)', also: 'any ultrasound machine', needs: 'A probe and a trained hand',
      how: 'Doppler velocity–time integral in the outflow tract × its area', cal: 'None needed: it is a direct measurement',
      gives: 'Stroke volume and output as a snapshot; the change with a leg raise; and the reason (LV, RV, valves, pericardium)',
      miss: 'Not continuous; depends on the window and the operator',
      base: 'A measurement each time the probe goes on, and the check on every other number here.' },
    { id: 'cuff', tier: 'non', name: 'Finger cuff (ClearSight, Acumen IQ cuff)', also: 'Nexfin was its predecessor; CNAP is the other maker’s', needs: 'A finger with a pulse',
      how: 'Volume clamp: the cuff holds the finger artery at a fixed size, so cuff pressure equals arterial pressure; a contour algorithm then reads the wave', cal: 'Physiocal resets the clamp every 10–70 beats; a heart reference sensor corrects for hand height',
      gives: 'Continuous BP, SV, CO, SVV, PPV, SVR; with the Acumen IQ cuff also HPI, Ea dyn and dP/dt',
      miss: 'Pooled against invasive references: MAP limits of agreement −14 to +22 mm Hg, output error about 43%',
      base: 'Pressure and output with nothing inserted.' },
    { id: 'bio', tier: 'non', name: 'Bioreactance (Starling, formerly NICOM)', also: '', needs: 'Four double electrode pads on the chest',
      how: 'The phase shift of a small alternating current across the thorax follows the blood volume in the aorta', cal: 'Self-calibrating',
      gives: 'SV, CO and their change with a passive leg raise',
      miss: 'No pressure wave, so no SVV you can inspect; absolute values less certain than the change',
      base: 'Four pads; at its best for the change in stroke volume with a leg raise.' },
    { id: 'dopp', tier: 'mini', name: 'Esophageal Doppler (CardioQ)', also: '', needs: 'A probe in the esophagus of a sedated, intubated patient',
      how: 'Velocity of blood in the descending aorta × an aortic area from a nomogram', cal: 'A nomogram from age, height and weight',
      gives: 'SV, CO, corrected flow time (FTc 330–360 ms), peak velocity',
      miss: 'Assumes a fixed share of the output goes down the descending aorta; the probe needs refocusing after every move',
      base: 'Beat-by-beat aortic flow; mostly an operating-room monitor.' },
    { id: 'flotrac', tier: 'mini', name: 'FloTrac or Acumen IQ sensor', also: 'on a Vigileo, EV1000 or HemoSphere; LiDCOrapid and ProAQT are the same idea', needs: 'Any arterial line',
      how: 'SV = the standard deviation of the arterial pressure over 20 s × a factor (χ) for vascular tone', cal: 'None by the user: χ is re-estimated from the wave and from age, sex, height and weight',
      gives: 'CO, SV, SVV, PPV, SVR; the Acumen IQ sensor adds HPI, Ea dyn and dP/dt',
      miss: 'About 40% error against thermodilution in pooled contour studies; 47% in one septic shock series',
      base: 'Clips onto the arterial line that is already there.' },
    { id: 'tptd', tier: 'cal', name: 'PiCCO or VolumeView', also: 'VolumeView runs on the EV1000', needs: 'A central line and a thermistor-tipped arterial catheter (femoral; axillary or brachial also)',
      how: 'Cold saline into the central vein, the temperature curve read in the artery: output from its area, volumes from its timing', cal: 'Three cold boluses; the contour is rescaled each time',
      gives: 'CO, GEDV (preload volume), EVLW (lung water), PVPI, CFI and GEF; then continuous contour CO, SVV and PPV',
      miss: 'No PA pressure, no wedge; intermittent unless recalibrated; least significant change 12% with three boluses',
      base: 'The one bedside monitor that measures lung water.' },
    { id: 'lidco', tier: 'cal', name: 'LiDCOplus', also: '', needs: 'Any venous line and any arterial line',
      how: 'A small lithium bolus; a sensor on the arterial line reads its dilution curve', cal: 'A lithium bolus, repeated after changes',
      gives: 'CO by dilution, then continuous pulse-power CO, SVV and PPV',
      miss: 'Not during non-depolarizing relaxant infusions or lithium therapy; reads wrong with hyponatremia',
      base: 'Calibrated output without a central line.' },
    { id: 'pac', tier: 'pac', name: 'Swan–Ganz (continuous output)', also: 'on a HemoSphere or Vigilance', needs: 'An introducer and a catheter through the right heart',
      how: 'Thermodilution in the pulmonary artery, by bolus or by a heating filament', cal: 'It is the reference',
      gives: 'CO, RA, PA and wedge pressures, SvO2, PVR; RVEF and RV volumes with a volumetric catheter',
      miss: 'Continuous output is an average over the previous minutes; errors with severe tricuspid regurgitation and shunts',
      base: 'Flow, the pressures on both sides and mixed venous saturation.' }];
  const DEV = {}; DEVICES.forEach(d => { DEV[d.id] = d; });

  /* the patient and the question, for the chooser */
  const CTX = [
    { k: 'noart', label: 'No arterial line' },
    { k: 'awake', label: 'Awake, not intubated' },
    { k: 'af', label: 'AF or frequent ectopy' },
    { k: 'tone', label: 'Pressor dose changing, sepsis or cirrhosis' },
    { k: 'cold', label: 'Cold, clamped-down hands' },
    { k: 'ar', label: 'Severe aortic regurgitation' },
    { k: 'iabp', label: 'Balloon pump' },
    { k: 'ecmo', label: 'VA-ECMO' },
    { k: 'wet', label: 'Large effusions or wet lungs' }];
  const QUESTIONS = [
    { id: 'flow', label: 'Is the output enough, and will fluid raise it?' },
    { id: 'pa', label: 'The right heart: PA pressure, wedge, SvO2' },
    { id: 'lung', label: 'Lung water: how much, and leak or pressure?' }];
  const CONTOUR_NO = { ar: 'Regurgitation distorts the pulse that the contour is built on.', iabp: 'The balloon reshapes the arterial wave; contour numbers are not valid.', ecmo: 'There is little pulse to analyze, and the pump adds flow the contour cannot see.' };
  /* each rule: [context key or 'q:<question>', level (2 fits, 1 with care, 0 no), the reason] */
  const RULES = {
    echo: [
      ['af', 1, 'Average five to ten beats.'],
      ['ar', 1, 'Outflow-tract flow includes the regurgitant volume, so it overstates the systemic output.'],
      ['ecmo', 1, 'It measures what the native ventricle ejects, which is what a weaning trial needs. It is not the total flow.'],
      ['q:pa', 1, 'Estimates PA systolic pressure from the tricuspid jet and sizes the right ventricle; no wedge, no SvO2.'],
      ['q:lung', 1, 'B-lines show that the lung is wet and whether it is clearing. They do not measure a volume.']],
    cuff: [
      ['cold', 0, 'The clamp needs an open finger artery. Cold hands, high-dose vasopressors, Raynaud’s and swollen fingers stop it measuring.'],
      ['af', 1, 'Pressure is still beat to beat, but SVV and PPV mean nothing in an irregular rhythm.'],
      ['tone', 1, 'The contour assumes how stiff the arteries are. While tone is changing the absolute output drifts; read the change over a few minutes around a test.'],
      ['ar', 0, CONTOUR_NO.ar], ['iabp', 0, CONTOUR_NO.iabp], ['ecmo', 0, CONTOUR_NO.ecmo],
      ['q:pa', 0, 'No right-sided pressures and no venous saturation.'], ['q:lung', 0, 'It cannot measure lung water.']],
    bio: [
      ['wet', 1, 'Large effusions and pulmonary edema alter the thoracic signal. Trust the direction of a change more than its size.'],
      ['tone', 1, 'Validation in shock is limited. Use it for the change with a leg raise, and check it against echo.'],
      ['ar', 1, 'Not validated with severe regurgitation; check it against echo.'],
      ['iabp', 1, 'Little validation with mechanical support; check it against echo.'], ['ecmo', 1, 'Little validation with mechanical support; check it against echo.'],
      ['q:pa', 0, 'No pressures and no venous saturation.'], ['q:lung', 0, 'It cannot measure lung water.']],
    dopp: [
      ['awake', 0, 'An esophageal probe needs a sedated, intubated patient.'],
      ['ar', 1, 'Diastolic flow reverses in the descending aorta; read the trend only.'],
      ['iabp', 0, 'The balloon sits in the descending aorta, exactly where the probe measures.'],
      ['ecmo', 0, 'Femoral return flows backwards up the descending aorta.'],
      ['q:pa', 0, 'No pressures and no venous saturation.'], ['q:lung', 0, 'It cannot measure lung water.']],
    flotrac: [
      ['noart', 0, 'It needs an arterial line.'],
      ['tone', 1, 'The tone factor is re-estimated every 20 seconds but under- or over-corrects when tone moves a lot. In one septic shock series the error against thermodilution was 47%. Read trends, and recheck after each pressor change.'],
      ['af', 1, 'The output is a 20-second average and survives; SVV and PPV do not.'],
      ['ar', 0, CONTOUR_NO.ar], ['iabp', 0, CONTOUR_NO.iabp], ['ecmo', 0, CONTOUR_NO.ecmo],
      ['q:pa', 0, 'No right-sided pressures and no venous saturation.'], ['q:lung', 0, 'It cannot measure lung water.']],
    tptd: [
      ['noart', 1, 'Two lines to place: a central line and its own thermistor-tipped arterial catheter.'],
      ['tone', 2, 'Recalibrate with a cold bolus after each change in tone; between boluses the contour drifts like any other.'],
      ['af', 2, 'The bolus measurement does not depend on the rhythm. SVV and PPV still do.'],
      ['ar', 1, 'The bolus measurement stands. The contour between boluses does not.'],
      ['iabp', 1, 'The bolus measurement stands. The contour between boluses is not valid while the balloon runs.'],
      ['ecmo', 0, 'The cold indicator is lost into the circuit; the method cannot be used.'],
      ['q:pa', 0, 'No PA pressure and no wedge.'],
      ['q:lung', 2, 'The only bedside monitor that measures lung water (EVLW) and its permeability index (PVPI).']],
    pac: [
      ['ecmo', 1, 'Thermodilution is unreliable because the venous cannula takes the indicator. The pressures and the SvO2 still count.'],
      ['q:pa', 2, 'This is the question it was built for.'],
      ['q:lung', 1, 'The wedge says whether the pressure is high. It does not measure lung water.']] };
  const LEVELS = ['Not this one', 'With care', 'Fits'];
  function fit(id, ctx) {
    ctx = ctx || {}; const q = ctx.q || 'flow', why = []; let level = 2;
    (RULES[id] || []).forEach(r => {
      const on = r[0].indexOf('q:') === 0 ? r[0].slice(2) === q : !!ctx[r[0]];
      if (on) { why.push({ level: r[1], text: r[2] }); if (r[1] < level) level = r[1]; }
    });
    why.sort((a, b) => a.level - b.level);
    return { id: id, level: level, label: LEVELS[level], why: why };
  }
  const CHOOSER = ['echo', 'cuff', 'bio', 'dopp', 'flotrac', 'tptd', 'pac'];
  function choose(ctx) {
    ctx = ctx || {};
    const rows = CHOOSER.map(id => fit(id, ctx)), by = {}; rows.forEach(r => { by[r.id] = r; });
    /* least invasive continuous ICU monitor first; an arterial line already in place comes before a cuff */
    const order = ctx.noart ? ['cuff', 'bio', 'flotrac', 'tptd', 'pac'] : ['flotrac', 'cuff', 'bio', 'tptd', 'pac'];
    let pick = order.filter(id => by[id].level === 2)[0] || null, care = false;
    if (!pick) { pick = order.filter(id => by[id].level === 1)[0] || null; care = !!pick; }
    let text;
    if (!pick) text = 'No continuous monitor here fits this patient. Measure with echo, and repeat it.';
    else if (care) text = 'Nothing fits cleanly. The least invasive that can be used with care is ' + DEV[pick].name + '. Check it against an echo VTI.';
    else text = 'The least invasive monitor that fits: ' + DEV[pick].name + '. ' + (pick === 'pac' ? 'This question needs the catheter.' : 'Check it once against an echo VTI.');
    return { rows: rows, pick: pick, care: care, text: text };
  }

  /* ================================================================== the contour ================================================================== */
  /* one beat of radial pressure, 0–1: upstroke to a peak at 12% of the cycle, the notch at 36%, a dicrotic wave and the run-off */
  function artShape(ph) {
    ph = ((ph % 1) + 1) % 1; const ts = 0.12, tn = 0.36;
    if (ph < ts) { const x = ph / ts; return x * x * (3 - 2 * x); }
    if (ph < tn) { const x = (ph - ts) / (tn - ts); return 1 - 0.58 * x * x * (3 - 2 * x); }
    const x = (ph - tn) / (1 - tn);
    return 0.42 * Math.exp(-2.7 * x) * (1 - x) + 0.07 * Math.exp(-((x - 0.13) * (x - 0.13)) / 0.005) * (1 - x);
  }
  const SHAPE_SD = (() => { let s = 0, s2 = 0; const n = 2000; for (let i = 0; i < n; i++) { const v = artShape(i / n); s += v; s2 += v * v; } const m = s / n; return Math.sqrt(s2 / n - m * m); })();
  const SHAPE_MEAN = (() => { let s = 0; const n = 2000; for (let i = 0; i < n; i++) s += artShape(i / n); return s / n; })();
  const C0 = 1.5;                       // arterial compliance at ordinary tone, mL per mm Hg: 75 mL makes a pulse pressure of 50
  const TRACK = { auto: 0.6, cal: 1, stale: 0 };   // how much of a change in tone the factor has followed
  const MODES = [
    { id: 'auto', label: 'Uncalibrated (FloTrac)', note: 'The factor χ is re-estimated from the shape of the wave every 20 seconds. In this model it follows 60% of a change in tone.' },
    { id: 'cal', label: 'Calibrated just now', note: 'A cold bolus has just reset the factor to the patient. The contour is right until tone moves again.' },
    { id: 'stale', label: 'Calibrated before tone changed', note: 'The factor still belongs to the patient of an hour ago.' }];
  function contour(p) {
    p = p || {}; const sv = clamp(+p.sv || 75, 20, 160), hr = clamp(+p.hr || 80, 40, 160), tone = clamp(+p.tone || 1, 0.5, 1.5), mode = TRACK[p.mode] === undefined ? 'auto' : p.mode;
    const co = sv * hr / 1000, pp = sv * tone / C0;
    const map = clamp(8 + co * 12.8 * tone, 30, 160), dbp = map - pp * SHAPE_MEAN, sbp = dbp + pp;
    const sd = pp * SHAPE_SD;                                  // what 2,000 samples over 20 s would give
    const chiTrue = sv / sd, believed = Math.pow(tone, TRACK[mode]), chiUsed = C0 / (SHAPE_SD * believed);
    const shownSv = sd * chiUsed, err = (shownSv - sv) / sv * 100, a = Math.abs(err);
    const dir = tone < 0.95 ? 'dilated' : tone > 1.05 ? 'constricted' : 'usual';
    let text;
    if (a < 5) text = mode === 'cal' ? 'Just calibrated: the factor matches the vessels, and the printed stroke volume is the true one.' : 'Tone is where the factor expects it. The printed stroke volume is close to the true one.';
    else if (err < 0) text = 'The vessels are more compliant than the factor allows for, so the same stroke volume makes a smaller pulse. The monitor reads ' + fx(a) + '% low: the pattern reported in sepsis and cirrhosis.';
    else text = 'The vessels are stiffer than the factor allows for, so the same stroke volume makes a bigger pulse. The monitor reads ' + fx(a) + '% high: what a vasoconstrictor bolus does.';
    return { sv: sv, hr: hr, tone: tone, mode: mode, dir: dir, co: co, pp: pp, map: map, sbp: sbp, dbp: dbp, sd: sd, chiTrue: chiTrue, chiUsed: chiUsed, shownSv: shownSv, shownCo: shownSv * hr / 1000, err: err,
      cls: a < 10 ? 'v0' : a < 25 ? 'v1' : 'v2', text: text };
  }
  function contourWave(o, t) { return o.dbp + o.pp * artShape(t * o.hr / 60); }

  /* ================================================================== can the SVV be believed? ================================================================== */
  const SVV_FIELDS = [
    { k: 'svv', label: 'SVV or PPV', unit: '%', hard: [0, 60], eg: 15 },
    { k: 'vt', label: 'Tidal volume', unit: 'mL/kg PBW', hard: [2, 15], eg: 6 },
    { k: 'hr', label: 'Heart rate', unit: '/min', hard: [25, 220], eg: 96 },
    { k: 'rr', label: 'Respiratory rate', unit: '/min', hard: [5, 60], eg: 22 }];
  const SVV_FLAGS = [
    { k: 'irregular', label: 'AF or frequent ectopy' },
    { k: 'effort', label: 'Breathing efforts (not fully passive)' },
    { k: 'open', label: 'Open chest' },
    { k: 'rv', label: 'RV failure or pulmonary hypertension' },
    { k: 'iah', label: 'Raised abdominal pressure' },
    { k: 'stiff', label: 'Compliance under 30 mL/cm H2O' }];
  const TESTS = {
    plr: 'Passive leg raise with stroke volume watched in real time: a rise of 10% or more within a minute means preload-responsive.',
    vtc: 'Tidal-volume challenge: raise the tidal volume from 6 to 8 mL/kg PBW for one minute. A rise of 3.5 points in PPV, or 2.5 in SVV, predicts a response to fluid.',
    eeo: 'End-expiratory occlusion for 15 seconds: a rise in cardiac index of 5% or more predicts a response. It needs an intubated patient who can tolerate the hold.',
    echo: 'Look at the heart before giving fluid: the right ventricle, the septum and the pericardium.' };
  function svvCheck(q) {
    q = q || {}; const bad = {}, num = {};
    SVV_FIELDS.forEach(F => { const raw = q[F.k]; if (raw === undefined || raw === null || String(raw).trim() === '') return; const v = Number(String(raw).replace(',', '.')); if (!isFinite(v)) bad[F.k] = 'Not a number.'; else if (v < F.hard[0] || v > F.hard[1]) bad[F.k] = 'Outside ' + F.hard[0] + '–' + F.hard[1] + '.'; else num[F.k] = v; });
    const fails = [], add = (id, text, effect, instead) => fails.push({ id: id, text: text, effect: effect, instead: instead });
    if (q.irregular) add('irregular', 'Irregular rhythm', 'The stroke volume varies with every RR interval, whatever the preload. The number is void.', 'plr');
    if (q.effort) add('effort', 'Breathing efforts', 'The swing in pleural pressure is no longer the ventilator’s. High or low, the number cannot be read.', 'plr');
    if (num.vt !== undefined && num.vt < 8) add('vt', 'Tidal volume ' + fx(num.vt, num.vt % 1 ? 1 : 0) + ' mL/kg, under 8', 'Too small a swing in pleural pressure: a low value does not rule out a response. A high value still counts.', 'vtc');
    const ratio = num.hr !== undefined && num.rr !== undefined ? num.hr / num.rr : null;
    if (ratio !== null && ratio < 3.6) add('ratio', 'HR/RR ' + fx(ratio, 1) + ', under 3.6', 'Too few beats in each breath to sample the swing: falsely low values.', 'plr');
    if (q.open) add('open', 'Open chest', 'The ventilator no longer squeezes the heart and great veins in the same way.', 'plr');
    if (q.rv) add('rv', 'Right-ventricular failure', 'A high value here can come from the right ventricle failing against inspiration, and fluid makes that worse.', 'echo');
    if (q.iah) add('iah', 'Raised abdominal pressure', 'The thresholds rise, and a leg raise is unreliable too.', 'eeo');
    if (q.stiff) add('stiff', 'Very stiff lungs', 'Airway pressure is poorly transmitted to the pleura: falsely low values.', 'vtc');
    const blocking = fails.filter(f => f.id !== 'vt' && f.id !== 'stiff' && f.id !== 'ratio');     // these make the number unreadable either way
    const lowOnly = fails.length > 0 && blocking.length === 0;                                   // these only make a low number unreliable
    const svv = num.svv; let read;
    if (svv === undefined) read = { cls: 'vn', head: 'Type the number to read it', text: fails.length ? 'The conditions are already listed.' : 'Tick what applies and fill in the ventilator and the rates.' };
    else if (blocking.length) read = { cls: 'v2', head: 'Do not read ' + fx(svv, svv % 1 ? 1 : 0) + '% as fluid responsiveness', text: blocking.length === 1 ? blocking[0].effect : blocking.length + ' conditions are not met. Use a test that does not depend on them.' };
    else if (lowOnly && svv >= 13) read = { cls: 'v0', head: fx(svv, svv % 1 ? 1 : 0) + '%: likely to respond to fluid', text: 'The conditions that are not met only push the number down, so a high value still counts.' };
    else if (lowOnly) read = { cls: 'v1', head: fx(svv, svv % 1 ? 1 : 0) + '% does not rule out a response', text: 'The conditions that are not met push the number down. Do the test listed.' };
    else if (svv >= 13) read = { cls: 'v0', head: fx(svv, svv % 1 ? 1 : 0) + '%: likely to respond to fluid', text: 'Above 13% with every condition met. Whether fluid is wanted is a separate question.' };
    else if (svv < 9) read = { cls: 'vi', head: fx(svv, svv % 1 ? 1 : 0) + '%: unlikely to respond', text: 'Below 9% with every condition met. Look for another way to raise the output or the pressure.' };
    else read = { cls: 'v1', head: fx(svv, svv % 1 ? 1 : 0) + '%: the gray zone', text: 'Between 9 and 13% the number does not decide. Do a passive leg raise.' };
    const tests = [], decided = svv !== undefined && !blocking.length && (svv >= 13 || (!fails.length && svv < 9));     // a decisive reading needs no further test
    if (!decided) fails.forEach(f => { if (tests.indexOf(f.instead) < 0) tests.push(f.instead); });
    if (!fails.length && svv !== undefined && svv >= 9 && svv < 13) tests.push('plr');
    return { bad: bad, num: num, ratio: ratio, fails: fails, valid: fails.length === 0, lowOnly: lowOnly, read: read, tests: tests.map(id => ({ id: id, text: TESTS[id] })) };
  }

  /* ================================================================== the HemoSphere ================================================================== */
  const SENSORS = [
    { id: 'cuff', name: 'ClearSight cuff', port: 'ClearSight module', tier: 'non', what: 'A finger cuff, a pressure controller on the wrist and a heart reference sensor.' },
    { id: 'cuffiq', name: 'Acumen IQ cuff', port: 'ClearSight module', tier: 'non', what: 'The same cuff with the Acumen software unlocked.' },
    { id: 'flotrac', name: 'FloTrac sensor', port: 'Pressure cable', tier: 'mini', what: 'Replaces the transducer on an arterial line.' },
    { id: 'iq', name: 'Acumen IQ sensor', port: 'Pressure cable', tier: 'mini', what: 'A FloTrac sensor with the Acumen software unlocked.' },
    { id: 'dpt', name: 'TruWave transducer', port: 'Pressure cable', tier: 'mini', what: 'An ordinary transducer on a central line or on the PA port of a Swan.' },
    { id: 'swan', name: 'Swan–Ganz catheter', port: 'Swan–Ganz module', tier: 'pac', what: 'Continuous or bolus thermodilution; a volumetric catheter adds the RV numbers.' },
    { id: 'oxi', name: 'Oximetry cable', port: 'Oximetry port', tier: 'mini', what: 'Fiber-optic saturation from an oximetry central line or an oximetry Swan.' },
    { id: 'tissue', name: 'ForeSight sensor', port: 'Technology module', tier: 'non', what: 'Near-infrared pads on the forehead or over muscle.' }];
  const FLOW = ['cuff', 'cuffiq', 'flotrac', 'iq', 'swan'], WAVE = ['cuff', 'cuffiq', 'flotrac', 'iq'];
  const PARAMS = [
    { id: 'co', name: 'CO / CI', group: 'Flow', any: FLOW },
    { id: 'sv', name: 'SV / SVI', group: 'Flow', any: FLOW },
    { id: 'svv', name: 'SVV', group: 'Fluid', any: WAVE },
    { id: 'ppv', name: 'PPV', group: 'Fluid', any: WAVE },
    { id: 'bp', name: 'SYS / DIA / MAP', group: 'Pressure', any: WAVE },
    { id: 'cvp', name: 'CVP', group: 'Pressure', any: ['dpt'] },
    { id: 'pap', name: 'PA pressures', group: 'Pressure', all: ['swan', 'dpt'] },
    { id: 'svr', name: 'SVR / SVRI', group: 'Afterload', any: FLOW, hint: 'needs a CVP, transduced or typed in' },
    { id: 'pvr', name: 'PVR / PVRI', group: 'Afterload', all: ['swan', 'dpt'], hint: 'and a wedge' },
    { id: 'eadyn', name: 'Ea dyn', group: 'Afterload', any: ['cuffiq', 'iq'] },
    { id: 'dpdt', name: 'dP/dt', group: 'Contractility', any: ['cuffiq', 'iq'] },
    { id: 'rvef', name: 'RVEF / EDV', group: 'Contractility', any: ['swan'], hint: 'volumetric catheter' },
    { id: 'hpi', name: 'HPI', group: 'Prediction', any: ['cuffiq', 'iq'] },
    { id: 'svo2', name: 'SvO2 / ScvO2', group: 'Oxygen', any: ['oxi'] },
    { id: 'sto2', name: 'StO2', group: 'Oxygen', any: ['tissue'] }];
  function unlocked(sel) {
    const has = {}; (sel || []).forEach(id => { has[id] = true; });
    return PARAMS.map(P => {
      const on = P.all ? P.all.every(id => has[id]) : P.any.some(id => has[id]);
      const via = (P.all || P.any).filter(id => has[id]).map(id => SENSORS.filter(s => s.id === id)[0].name);
      const need = P.all ? P.all.filter(id => !has[id]).map(id => SENSORS.filter(s => s.id === id)[0].name) : [];
      return { id: P.id, name: P.name, group: P.group, on: on, via: via, need: need, hint: P.hint || '' };
    });
  }
  const KITS = [
    { id: 'none', label: 'Nothing yet', sel: [] },
    { id: 'ward', label: 'No lines: finger cuff', sel: ['cuffiq'] },
    { id: 'aline', label: 'Arterial line: FloTrac', sel: ['flotrac'] },
    { id: 'or', label: 'Operating room: Acumen IQ + CVP + ForeSight', sel: ['iq', 'dpt', 'tissue'] },
    { id: 'shock', label: 'Cardiogenic shock: Swan + oximetry', sel: ['swan', 'dpt', 'oxi'] }];

  /* ================================================================== the finger cuff ================================================================== */
  const HYDRO = 0.78;                   // mm Hg per cm of blood
  /* cm: how far the cuffed finger is below (+) or above (−) the heart; hrs: is the heart reference sensor on and zeroed */
  function cuffHeight(cm, hrs) { const off = HYDRO * (+cm || 0); return { offset: off, shownError: hrs ? 0 : off, text: !cm ? 'Finger at heart level: nothing to correct.' : hrs ? 'The reference sensor measures the ' + fx(Math.abs(cm)) + ' cm and removes ' + fx(Math.abs(off)) + ' mm Hg.' : 'Without the reference sensor every pressure reads ' + fx(Math.abs(off)) + ' mm Hg ' + (cm > 0 ? 'high' : 'low') + '.' }; }
  const PERFUSION = [
    { id: 'warm', label: 'Warm finger', interval: 70, cls: 'v0', text: 'The clamp point holds. Physiocal has stretched out to every 70 beats; from 30 beats up the values are taken as reliable.' },
    { id: 'cool', label: 'Cool finger', interval: 30, cls: 'v1', text: 'Tone in the finger artery keeps shifting, so the clamp point is rechecked more often. Warm the hand.' },
    { id: 'cold', label: 'Cold, on high-dose pressor', interval: 10, cls: 'v2', text: 'Physiocal is recalibrating every few beats and never settles. Pressure and output from this finger cannot be trusted; try another finger or the other hand, or place an arterial line.' }];

  /* ================================================================== transpulmonary thermodilution ================================================================== */
  const NORMS = { ci: [3, 5], svi: [40, 60], gedi: [680, 800], itbi: [850, 1000], elwi: [3, 7], pvpi: [1, 3], cfi: [4.5, 6.5], gef: [25, 35] };
  const pbw = (sex, ht) => (sex === 'f' ? 45.5 : 50) + 0.91 * (ht - 152.4);
  const bsa = (ht, wt) => Math.sqrt(ht * wt / 3600);
  const BODY = { sex: 'm', ht: 175, wt: 80 };
  /* from the output and the two times of the curve to the volumes */
  function tptd(m) {
    m = Object.assign({}, BODY, m || {}); const co = +m.co, mtt = +m.mtt, dst = +m.dst, hr = +m.hr || 80;
    if (!(co > 0) || !(mtt > 0) || !(dst > 0)) return { error: 'The output and both times are needed.' };
    if (dst >= mtt) return { error: 'The downslope time cannot be as long as the mean transit time.' };
    const flow = co * 1000 / 60, ittv = flow * mtt, ptv = flow * dst, gedv = ittv - ptv, itbv = 1.25 * gedv, evlw = ittv - itbv, pbv = itbv - gedv;
    if (evlw <= 0) return { error: 'These two times leave no room for lung water: the downslope time is too short for this transit time.' };
    const B = bsa(m.ht, m.wt), W = pbw(m.sex, m.ht), sv = co * 1000 / hr;
    return { co: co, mtt: mtt, dst: dst, hr: hr, ittv: ittv, ptv: ptv, gedv: gedv, itbv: itbv, evlw: evlw, pbv: pbv, pvpi: evlw / pbv, cfi: co * 1000 / gedv, gef: 4 * sv / gedv * 100, sv: sv,
      bsa: B, pbw: W, ci: co / B, svi: sv / B, gedi: gedv / B, itbi: itbv / B, elwi: evlw / W };
  }
  /* and back: a patient described by index values gives the two times the curve will show */
  function tptdFrom(s) {
    s = Object.assign({}, BODY, s || {}); const B = bsa(s.ht, s.wt), W = pbw(s.sex, s.ht), co = s.ci * B, gedv = s.gedi * B, evlw = s.elwi * W, flow = co * 1000 / 60;
    const ittv = 1.25 * gedv + evlw, ptv = ittv - gedv;
    return { co: co, mtt: ittv / flow, dst: ptv / flow, hr: s.hr || 80, sex: s.sex, ht: s.ht, wt: s.wt };
  }
  /* the curve: a short delay, a gamma-shaped passage (four equal small chambers) through the heart, and the largest mixing chamber (the lungs) as an exponential
     with time constant dst; its mean transit time is mtt and its area follows Stewart–Hamilton for 15 mL at 4 °C into blood at 37 °C */
  function tdCurve(co, mtt, dst, opts) {
    opts = opts || {}; const dt = opts.dt || 0.1, dur = opts.dur || Math.max(40, mtt * 4.5), n = Math.round(dur / dt), at = 0.25 * (mtt - dst), th = (mtt - dst - at) / 4;
    const g = new Float64Array(n), out = new Float64Array(n);
    for (let i = 0; i < n; i++) { const t = i * dt - at; g[i] = t > 0 ? (t * t * t / (6 * th * th * th * th)) * Math.exp(-t / th) : 0; }
    let y = 0; const a = Math.exp(-dt / dst);                                             // one-pole filter = convolution with exp(−t/dst)/dst
    for (let i = 0; i < n; i++) { y = a * y + (1 - a) * g[i]; out[i] = y; }
    let area = 0; for (let i = 0; i < n; i++) area += out[i] * dt;
    const want = 15 * 33 / (co * 1000 / 60), k = want / area, pts = [];
    let peak = 0, tpeak = 0, m1 = 0;
    for (let i = 0; i < n; i++) { const v = out[i] * k; pts.push([i * dt, v]); if (v > peak) { peak = v; tpeak = i * dt; } m1 += i * dt * v * dt; }
    return { pts: pts, dt: dt, dur: dur, at: at, peak: peak, tpeak: tpeak, area: want, mttOf: m1 / want };
  }
  const TD_STATES = [
    { id: 'normal', label: 'Normal', s: { ci: 3.8, gedi: 740, elwi: 6, hr: 72 } },
    { id: 'dry', label: 'Hypovolemia', s: { ci: 3.0, gedi: 540, elwi: 5, hr: 115 } },
    { id: 'pump', label: 'Cardiogenic edema', s: { ci: 2.2, gedi: 950, elwi: 16, hr: 95 } },
    { id: 'ards', label: 'ARDS', s: { ci: 4.4, gedi: 720, elwi: 18, hr: 96 } },
    { id: 'sepsis', label: 'Sepsis after fluid', s: { ci: 5.2, gedi: 800, elwi: 9, hr: 100 } }];
  function tptdRead(o) {
    if (!o || o.error) return [];
    const out = [], say = (id, cls, head, text) => out.push({ id: id, cls: cls, head: head, text: text });
    if (o.gedi < NORMS.gedi[0]) say('preload', 'v1', 'Preload volume low', 'GEDI ' + fx(o.gedi) + ' mL/m², under 680. A static number: it says the heart is small, not that fluid will help. Test for responsiveness.');
    else if (o.gedi > NORMS.gedi[1]) say('preload', 'v1', 'Preload volume high', 'GEDI ' + fx(o.gedi) + ' mL/m², over 800. More fluid is unlikely to help and has further to go wrong.');
    else say('preload', 'v0', 'Preload volume in range', 'GEDI ' + fx(o.gedi) + ' mL/m² (680–800).');
    if (o.elwi > 10) say('lung', 'v2', 'Pulmonary edema', 'ELWI ' + fx(o.elwi, 1) + ' mL/kg, over 10. ' + (o.pvpi >= 3 ? 'PVPI ' + fx(o.pvpi, 1) + ', at or above 3: a leak (the ARDS pattern).' : 'PVPI ' + fx(o.pvpi, 1) + ', under 3: hydrostatic (a pressure problem).'));
    else if (o.elwi > NORMS.elwi[1]) say('lung', 'v1', 'Lung water above normal', 'ELWI ' + fx(o.elwi, 1) + ' mL/kg (normal 3–7, edema over 10). PVPI ' + fx(o.pvpi, 1) + '.');
    else say('lung', 'v0', 'Lungs dry', 'ELWI ' + fx(o.elwi, 1) + ' mL/kg (3–7). PVPI ' + fx(o.pvpi, 1) + '.');
    if (o.cfi < NORMS.cfi[0]) say('pump', 'v1', 'Systolic function low', 'CFI ' + fx(o.cfi, 1) + ' /min, under 4.5 (GEF ' + fx(o.gef) + '%): the output is low for the volume in the heart. Confirm with echo.');
    else say('pump', 'v0', 'Output fits the volume', 'CFI ' + fx(o.cfi, 1) + ' /min (4.5–6.5); GEF ' + fx(o.gef) + '%.');
    return out;
  }

  /* ================================================================== the pages ================================================================== */
  const SRC = {
    vincent: 'Vincent JL, Rhodes A, Perel A, et al. Clinical review: update on hemodynamic monitoring — a consensus of 16. Crit Care 2011;15:229.',
    maker: 'Edwards Lifesciences / BD Advanced Patient Monitoring. The FloTrac algorithm (white paper); HemoSphere monitor technical sheet and operator’s manual; ClearSight technology overview; Acumen IQ and ClearSight finger cuff instructions for use.',
    slagt: 'Slagt C, Malagon I, Groeneveld ABJ. Systematic review of uncalibrated arterial pressure waveform analysis to determine cardiac output and stroke volume variation. Br J Anaesth 2014;112:626–37.',
    schlog: 'Schlöglhofer T, Gilly H, Schima H. Semi-invasive measurement of cardiac output based on pulse contour: a review and analysis. Can J Anesth 2014;61:452–79.',
    debacker: 'De Backer D, Marx G, Tan A, et al. Arterial pressure-based cardiac output monitoring: a multicenter validation of the third-generation software in septic patients. Intensive Care Med 2011;37:233–40.',
    g4: 'Comparison of the accuracy and trending ability of cardiac index measured by the fourth-generation FloTrac with the PiCCO device in septic shock patients. Turk J Med Sci 2020;50 (PubMed Central PMC7379425).',
    camporota: 'Camporota L, Beale R. Pitfalls in haemodynamic monitoring based on the arterial pressure waveform. Crit Care 2010;14:124.',
    messina: 'Messina A, et al. Reliability of pulse pressure and stroke volume variation in assessing fluid responsiveness in the operating room: a metanalysis and a metaregression. Crit Care 2023;27:431.',
    myatra: 'Myatra SN, Prabu NR, Divatia JV, et al. The changes in pulse pressure variation or stroke volume variation after a “tidal volume challenge” reliably predict fluid responsiveness during low tidal volume ventilation. Crit Care Med 2017;45:415–21.',
    monnet: 'Monnet X, Teboul JL. Transpulmonary thermodilution: advantages and limits. Crit Care 2017;21:147.',
    getinge: 'Getinge. PiCCO hemodynamic normal values and decision tree.',
    saugel: 'Saugel B, Hoppe P, Nicklas JY, et al. Continuous noninvasive pulse wave analysis using finger cuff technologies for arterial blood pressure and cardiac output monitoring in perioperative and intensive care medicine: a systematic review and meta-analysis. Br J Anaesth 2020;125:25–37.',
    as: 'ClearSight against thermodilution cardiac output in severe aortic stenosis during transcatheter valve replacement (PubMed Central PMC8980286).',
    enevoldsen: 'Enevoldsen J, Vistisen ST. Performance of the Hypotension Prediction Index may be overestimated due to selection bias. Anesthesiology 2022;137:283–9.',
    ripolles: 'Ripollés-Melchor J, Tomé-Roca JL, Zorrilla-Vaca A, et al. Hemodynamic management guided by the Hypotension Prediction Index in abdominal surgery: a multicenter randomized clinical trial. Anesthesiology 2025;142:639–54.' };
  const srcs = (ids) => ids.map(id => SRC[id]);
  const SOURCES = Object.keys(SRC).map(id => SRC[id]);
  const devRows = (ids) => ids.map(id => { const d = DEV[id]; return [d.name, d.needs, d.how, d.gives, d.miss]; });
  const T = {};
  T.mon_co = { title: 'Cardiac output without a Swan', short: 'Without a Swan', kicker: 'A finger cuff, the arterial line, cold saline: which monitor answers which question', blocks: [
    { p: 'Every monitor on this page estimates the same thing, the stroke volume, and each pays for being less invasive with an assumption. The finger cuff and the FloTrac assume how stiff the arteries are. Bioreactance assumes the chest is an ordinary conductor. Transpulmonary thermodilution measures the output properly but only when you inject. Pick by the question you are asking and by what would break the assumption in this patient.' },
    { widget: 'cmonpick', cls: 'full' },
    { h: 'Pearls', ul: [
      'Use the trend, not the number. An uncalibrated monitor that reads 4.1 L/min may be a liter out, but a rise of 12% during a leg raise is real if nothing else changed in that minute.',
      'One echo VTI at the start tells you how far to trust the monitor in this patient. Repeat it when the monitor and the patient disagree.',
      'A contour monitor is only as good as its arterial trace. Do the fast-flush test before believing any derived number.',
      'Recheck after every change in pressor dose. That is when the contour drifts, and when you most want the number.',
      'No monitor has improved outcome by being attached. What changes outcome is the decision it supports.'] },
    { go: [['mon_flotrac', 'FloTrac and the HemoSphere', 'from the arterial wave to the numbers on the screen'], ['mon_cuff', 'ClearSight and the no-needle monitors', 'the finger cuff, bioreactance, the esophageal Doppler'], ['mon_tptd', 'PiCCO and VolumeView', 'output, preload volume and lung water from one cold bolus'], ['mon_screen', 'The scenario lab', 'a HemoSphere-style screen on a modeled patient']] },
    { fold: 'The monitors side by side', blocks: [
      { table: { head: ['Monitor', 'What goes in', 'How it finds stroke volume', 'What it gives', 'Its limit'], rows: devRows(['echo', 'cuff', 'bio', 'dopp', 'flotrac', 'tptd', 'lidco', 'pac']) } }] },
    { fold: 'How wrong is “wrong”?', blocks: [
      { p: 'Two monitors are called interchangeable when the percentage error between them is under 30%. Against thermodilution, a pooled analysis of pulse-contour devices found about 40% overall and 45% in unstable patients; the fourth-generation FloTrac read 47% in one septic shock series; finger cuffs pool at 43%. None of them meets the 30% mark for the absolute value. Their ability to follow a change over minutes is better than that, which is why the leg raise and the fluid challenge are the right uses.' }] },
    { note: 'The chooser applies general rules about each method. It does not know your patient, your unit’s equipment or its software versions.' },
    { src: srcs(['vincent', 'schlog', 'slagt', 'g4', 'saugel', 'monnet']) }
  ] };
  T.mon_flotrac = { title: 'FloTrac, Vigileo and the HemoSphere', short: 'FloTrac & HemoSphere', kicker: 'From the arterial wave to a stroke volume, and what the screen shows with each sensor', blocks: [
    { p: 'The FloTrac sensor is a transducer that replaces the one on an arterial line. It has plugged into three generations of monitor (the Vigileo from 2005, then the EV1000, now the HemoSphere, sold by BD since it bought Edwards’ critical care business in 2024), and the arithmetic has stayed the same: stroke volume equals the standard deviation of the arterial pressure, taken from 2,000 samples over 20 seconds, multiplied by a factor χ that stands for vascular tone. The whole question is whether χ is right.' },
    { widget: 'cmoncontour', cls: 'full' },
    { h: 'Pearls', ul: [
      'χ comes from age, sex, height and weight and from the shape of the wave (its skew and kurtosis). Enter the demographics correctly; they are part of the measurement.',
      'Low resistance makes it read low. The error grows as SVR falls, and low SVR is the septic or cirrhotic patient it is most often attached to. Later software generations narrowed this without closing it.',
      'A vasoconstrictor bolus can make it read high: the pulse pressure rises and the monitor may report a rise in output that did not happen. The fourth-generation software was written to reduce this.',
      'Not valid with a balloon pump, severe aortic regurgitation or VA-ECMO, and SVV is void in atrial fibrillation.',
      'It needs a CVP to print an SVR. A typed-in CVP from yesterday gives yesterday’s resistance.'] },
    { h: 'Can this SVV be believed?', p: 'Stroke-volume variation and pulse-pressure variation predict a response to fluid only when the ventilator is the sole cause of the variation and its swing is large enough. Most ICU patients fail at least one condition. Check before reading the number.' },
    { widget: 'cmonsvv', cls: 'full' },
    { h: 'One monitor, eight things to plug in', p: 'The HemoSphere is a screen with module slots and cable ports. What it can display depends entirely on what is connected. Tap the sensors to see which numbers appear.' },
    { widget: 'cmonsphere', cls: 'full' },
    { fold: 'The Hypotension Prediction Index (HPI)', blocks: [
      { ul: [
        'What it is: a score from 0 to 100, computed from features of the arterial wave, for the likelihood of a hypotensive event, defined as a MAP under 65 mm Hg for at least one minute. It needs an Acumen IQ sensor or cuff. The alarm is set at 85.',
        'The second screen sorts the cause into preload (SVV, PPV), contractility (dP/dt) and afterload (Ea dyn, the ratio of PPV to SVV). That sorting is the useful part: it turns an alarm into a question.',
        'What the trials show: in pooled randomized trials, guided protocols reduce the time spent under 65 mm Hg in the operating room. A 2025 randomized trial in 917 patients having major abdominal surgery found no reduction in moderate-to-severe acute kidney injury, and meta-analyses to 2026 find less hypotension without a difference in kidney injury, complications or mortality.',
        'The criticism to know: because of how the training data were selected, the index may largely reflect the current MAP, and its published accuracy may be overstated.',
        'In the ICU the evidence is observational, and in some countries the label covers surgical patients only. Treat an alarm as a prompt to look at the patient.'] }] },
    { fold: 'Setting it up, and troubleshooting', blocks: [
      { p: 'The set-up steps, the meaning of each number on the screen and the troubleshooting list are on the pulse-contour page.' },
      { go: [['mon_pulse', 'Pulse-contour cardiac output', 'set-up, each number, what makes it wrong'], ['mon_art', 'The arterial line', 'the fast-flush test and damping']] }] },
    { go: [['mon_screen', 'Try it on a patient', 'the scenario lab'], ['mon_co', 'Back to the chooser', 'which monitor for which question']] },
    { note: 'The contour tool is a teaching model: a fixed wave shape, a compliance that scales with tone, and a factor that follows a set share of the change. It shows the direction and rough size of the error, not a device’s behavior.' },
    { src: srcs(['maker', 'slagt', 'debacker', 'g4', 'camporota', 'messina', 'myatra', 'enevoldsen', 'ripolles']) }
  ] };
  T.mon_cuff = { title: 'ClearSight and the no-needle monitors', short: 'ClearSight & non-invasive', kicker: 'The finger cuff, bioreactance and the esophageal Doppler', blocks: [
    { p: 'The ClearSight cuff measures arterial pressure continuously without a needle. An inflatable bladder around the middle phalanx is driven 1,000 times a second to keep the finger artery at a constant size, which a light source and detector in the cuff confirm. When the artery neither swells nor shrinks, the pressure in the cuff equals the pressure in the artery. The resulting wave is reshaped to a brachial pressure and passed to a contour algorithm for stroke volume.' },
    { widget: 'cmoncuff', cls: 'full' },
    { h: 'Pearls', ul: [
      'Cuff on the middle phalanx of the index, middle or ring finger, sized with the sizing aid. The wrong size or position gives the wrong pressure.',
      'Zero and place the heart reference sensor. Each centimeter between finger and heart is worth about 0.8 mm Hg.',
      'Eight hours on one finger, then change finger. Two cuffs alternate automatically, for up to 72 hours.',
      'It fails when the fingers are shut down: cold, high-dose vasopressors, Raynaud’s, severe peripheral vascular disease, swollen fingers.',
      'Against an arterial line the mean pressure agrees to within about −14 to +22 mm Hg, and the output error is about 43%. Good for a trend and for a patient who would otherwise have no continuous pressure. Not a replacement for an arterial line in shock.',
      'In severe aortic stenosis the output has not been acceptable (error 43% in one series).'] },
    { h: 'The others without a needle', table: { head: ['Monitor', 'What goes on', 'How it finds stroke volume', 'What it gives', 'Its limit'], rows: devRows(['bio', 'dopp', 'echo']) } },
    { fold: 'Bioreactance and the Doppler in more detail', blocks: [
      { ul: [
        'Bioreactance (Starling): the delay, or phase shift, of a high-frequency current across the chest changes as the aorta fills and empties. Reading the phase rather than the size of the signal was meant to make it steadier than the older bioimpedance. Use it for the change with a leg raise: 10% or more is a positive test.',
        'Esophageal Doppler: stroke distance in the descending aorta. A corrected flow time under 330 ms suggests an underfilled or over-afterloaded ventricle; peak velocity follows contractility. Its outcome evidence comes from goal-directed fluid trials in surgery, and an awake patient rarely tolerates the probe.',
        'Echo is the bedside reference. The VTI in the outflow tract and its change with a leg raise work when the rhythm, the ventilator and the chest rule out SVV.'] },
      { go: [['hemo_echo', 'Echo as the hemodynamic monitor', 'VTI, the leg raise, the right heart']] }] },
    { go: [['mon_co', 'Back to the chooser', 'which monitor for which question'], ['mon_flotrac', 'FloTrac and the HemoSphere', 'the same contour on an arterial line']] },
    { src: srcs(['maker', 'saugel', 'as', 'vincent']) }
  ] };
  T.mon_tptd = { title: 'PiCCO and VolumeView: cold saline through the lungs', short: 'PiCCO & VolumeView', kicker: 'Transpulmonary thermodilution: output, preload volume and lung water from one curve', blocks: [
    { p: 'Inject 15 mL of cold saline into a central vein and record the temperature in a femoral artery. The cold crosses the right heart, the lungs and the left heart on the way, so the curve is longer and flatter than a pulmonary artery one. Its area gives the output. Its timing gives two volumes: everything the cold passed through, and the largest single mixing chamber on the way, which is the lungs. Subtracting one from the other leaves the blood in the four heart chambers. Add a quarter for the blood in the lungs, and what remains of the total is lung water.' },
    { widget: 'cmontptd', cls: 'full' },
    { h: 'Pearls', ul: [
      'Three boluses, averaged. With three, a change of 12% or more in output, GEDV or lung water is real.',
      'Lung water is indexed to predicted body weight, not actual weight. Above 10 mL/kg is pulmonary edema.',
      'PVPI separates the two edemas: 3 or more is a leak, under 3 is pressure.',
      'GEDV is a volume, so it is not fooled by airway or abdominal pressure the way CVP is. It is still static: a low value does not promise a response to fluid.',
      'Recalibrate when you need the number: after a change in pressor dose, a fluid load, or an hour without a bolus.',
      'It cannot be used on ECMO. Continuous hemofiltration does not disturb the output or the lung water.'] },
    { fold: 'Normal values', blocks: [
      { table: { head: ['Number', 'What it is', 'Normal'], rows: [
        ['CI', 'Cardiac index', '3.0–5.0 L/min/m²'], ['SVI', 'Stroke volume index', '40–60 mL/m²'],
        ['GEDI', 'Global end-diastolic volume index: the blood in all four chambers', '680–800 mL/m²'], ['ITBI', 'Intrathoracic blood volume index (1.25 × GEDV)', '850–1000 mL/m²'],
        ['ELWI', 'Extravascular lung water index, per kg predicted body weight', '3–7 mL/kg; edema above 10'], ['PVPI', 'Lung water ÷ pulmonary blood volume', '1–3'],
        ['CFI', 'Cardiac function index: output ÷ GEDV', '4.5–6.5 /min'], ['GEF', 'Global ejection fraction: 4 × stroke volume ÷ GEDV', '25–35%'], ['SVV, PPV', 'From the contour between boluses', 'under 10%']] } }] },
    { fold: 'What makes it wrong', blocks: [
      { ul: [
        'A femoral venous injection: the output is unaffected if the venous and arterial catheters are on opposite sides, but GEDV reads high.',
        'Large pleural effusions can overstate lung water. Pulmonary embolism understates it, because unperfused lung is not sampled. After a lung resection the value is harder to interpret.',
        'An output under about 2 L/min may give no reading.',
        'Intracardiac shunts recirculate the indicator early and distort the curve.',
        'The contour between calibrations has the limits of any contour: balloon pump, aortic regurgitation, arrhythmia, a damped line.',
        'PiCCO and VolumeView calculate GEDV differently (downslope time against the geometry of the curve) and agree closely.'] }] },
    { go: [['mon_co', 'Back to the chooser', 'which monitor for which question'], ['mon_pulse', 'Pulse-contour cardiac output', 'the catheter, the injection and the recalibration in detail']] },
    { note: 'The curve is synthetic: a delay, a passage through the heart and one exponential mixing chamber, scaled so that its area matches a 15 mL bolus at 4 °C. The arithmetic from the two times to the volumes is the published one.' },
    { src: srcs(['monnet', 'getinge', 'vincent']) }
  ] };

  if (MON) {
    Object.keys(T).forEach(id => { MON.topics[id] = T[id]; });
    const g = MON.groups.filter(q => q.ids.indexOf('mon_pulse') >= 0)[0];
    if (g && g.ids.indexOf('mon_co') < 0) {
      const rest = g.ids.filter(id => id !== 'mon_pulse' && id !== 'mon_screen'), at = MON.groups.indexOf(g);
      MON.groups.splice(at, 1, { title: 'Cardiac output without a Swan', ids: ['mon_co', 'mon_flotrac', 'mon_cuff', 'mon_tptd', 'mon_pulse', 'mon_screen'] }, { title: 'Oxygen', ids: rest });
    }
  }

  root.PFT_CMON = { TIERS: TIERS, DEVICES: DEVICES, DEV: DEV, CTX: CTX, QUESTIONS: QUESTIONS, RULES: RULES, LEVELS: LEVELS, CHOOSER: CHOOSER, fit: fit, choose: choose,
    artShape: artShape, SHAPE_SD: SHAPE_SD, SHAPE_MEAN: SHAPE_MEAN, C0: C0, MODES: MODES, TRACK: TRACK, contour: contour, contourWave: contourWave,
    SVV_FIELDS: SVV_FIELDS, SVV_FLAGS: SVV_FLAGS, TESTS: TESTS, svvCheck: svvCheck,
    SENSORS: SENSORS, PARAMS: PARAMS, KITS: KITS, unlocked: unlocked,
    HYDRO: HYDRO, cuffHeight: cuffHeight, PERFUSION: PERFUSION,
    NORMS: NORMS, BODY: BODY, pbw: pbw, bsa: bsa, tptd: tptd, tptdFrom: tptdFrom, tdCurve: tdCurve, TD_STATES: TD_STATES, tptdRead: tptdRead,
    SOURCES: SOURCES, topics: T, fx: fx };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.PFT_CMON;
})(typeof window !== 'undefined' ? window : globalThis);
