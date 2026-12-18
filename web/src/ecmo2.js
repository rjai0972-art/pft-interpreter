/* ------------------------------------------------------------------ ECMO at the bedside: the check, the labs, the console
   Three additions to the ECMO area, all of them reference material in a form that can be used standing at the pump:
   a bedside check (the patient's and the circuit's numbers in, the derived numbers and a ranked list of what to look at
   out), the labs that are trended on a run (why, what confounds each, what to think of when it climbs) and a teaching
   console (the values every pump console shows in one form or another, what each means, and which of them each of the
   common consoles measures itself). The console is a layout of this guide's own; it copies no manufacturer's screen.
   Thresholds are the ones the rest of the ECMO pages teach (ELSO guidelines and Red Book, the Internet Book of Critical
   Care) and every unit has its own: the output says so. Pure functions and data: usable in node for the tests. */
(function (root) {
  'use strict';
  const E = root.PFT_ECMO, T = E.topics, PH = root.PFT_PHYS;
  const P50 = 26.8;
  const satOf = (po2) => PH.sat(Math.max(0, po2), P50);
  const po2Of = (s) => { s = Math.max(0.0005, Math.min(0.9995, s)); return P50 * Math.pow(s / (1 - s), 1 / 2.7); };
  const r1 = (x) => Math.round(x * 10) / 10, r0 = (x) => Math.round(x);

  /* ================================================================== the bedside check ================================================================== */
  /* every field is optional; g = the group it is shown in, only = the mode it belongs to, lo/hi = what an entry must lie between to be believed */
  const CHECK_GROUPS = [['circuit', 'The circuit'], ['gas', 'The gases'], ['patient', 'The patient'], ['labs', 'Circuit labs']];
  const CHECK_FIELDS = [
    { g: 'circuit', id: 'flow', l: 'Blood flow', u: 'L/min', lo: 0, hi: 10 },
    { g: 'circuit', id: 'rpm', l: 'Pump speed', u: 'rpm', lo: 0, hi: 8000 },
    { g: 'circuit', id: 'pven', l: 'Drainage (P ven, P1)', u: 'mm Hg', lo: -400, hi: 150 },
    { g: 'circuit', id: 'pint', l: 'Pre-membrane (P int, P2)', u: 'mm Hg', lo: -50, hi: 900 },
    { g: 'circuit', id: 'part', l: 'Post-membrane (P art, P3)', u: 'mm Hg', lo: -50, hi: 900 },
    { g: 'circuit', id: 'dp', l: 'ΔP, if shown', u: 'mm Hg', lo: -200, hi: 600 },
    { g: 'circuit', id: 'sweep', l: 'Sweep gas', u: 'L/min', lo: 0, hi: 20 },
    { g: 'circuit', id: 'fdo2', l: 'FdO2', u: '%', lo: 21, hi: 100, pct: true },
    { g: 'gas', id: 'ph', l: 'Arterial pH', u: '', lo: 6.5, hi: 8 },
    { g: 'gas', id: 'paco2', l: 'PaCO2', u: 'mm Hg', lo: 5, hi: 200 },
    { g: 'gas', id: 'pao2', l: 'PaO2', u: 'mm Hg', lo: 10, hi: 700 },
    { g: 'gas', id: 'sao2', l: 'SaO2', lva: 'SaO2, right arm', u: '%', lo: 20, hi: 100, pct: true },
    { g: 'gas', id: 'spre', l: 'SvO2 (pre-membrane)', u: '%', lo: 10, hi: 100, pct: true },
    { g: 'gas', id: 'popost', l: 'Post-membrane PO2', u: 'mm Hg', lo: 20, hi: 760 },
    { g: 'gas', id: 'pcpre', l: 'Pre-membrane PCO2', u: 'mm Hg', lo: 5, hi: 200 },
    { g: 'gas', id: 'pcpost', l: 'Post-membrane PCO2', u: 'mm Hg', lo: 5, hi: 200 },
    { g: 'patient', id: 'wt', l: 'Weight', u: 'kg', lo: 20, hi: 300 },
    { g: 'patient', id: 'hb', l: 'Haemoglobin', u: 'g/dL', lo: 2, hi: 25 },
    { g: 'patient', id: 'co', l: 'Cardiac output, if known', u: 'L/min', lo: 0.5, hi: 20, only: 'vv' },
    { g: 'patient', id: 'map', l: 'MAP', u: 'mm Hg', lo: 10, hi: 200 },
    { g: 'patient', id: 'pp', l: 'Pulse pressure', u: 'mm Hg', lo: 0, hi: 150, only: 'va' },
    { g: 'patient', id: 'lact', l: 'Lactate', u: 'mmol/L', lo: 0, hi: 40 },
    { g: 'patient', id: 'lact0', l: 'Lactate, previous', u: 'mmol/L', lo: 0, hi: 40 },
    { g: 'labs', id: 'pfhb', l: 'Plasma free Hb', u: 'mg/dL', lo: 0, hi: 3000 },
    { g: 'labs', id: 'ldh', l: 'LDH', u: 'U/L', lo: 0, hi: 100000 },
    { g: 'labs', id: 'dd', l: 'D-dimer', u: 'your unit', lo: 0, hi: 1000000 },
    { g: 'labs', id: 'dd0', l: 'D-dimer, previous', u: 'same unit', lo: 0, hi: 1000000 },
    { g: 'labs', id: 'fib', l: 'Fibrinogen', u: 'mg/dL', lo: 10, hi: 2000 },
    { g: 'labs', id: 'plt', l: 'Platelets', u: '×10⁹/L', lo: 0, hi: 2000 },
    { g: 'labs', id: 'axa', l: 'Anti-Xa (heparin)', u: 'IU/mL', lo: 0, hi: 3 },
    { g: 'labs', id: 'aptt', l: 'aPTT', u: 's', lo: 15, hi: 300 }
  ];
  const CHECK_TICKS = [['chatter', 'Lines chattering or the flow swinging'], ['flowdrop', 'Flow has fallen at the same pump speed'], ['bleed', 'Bleeding now']];
  const CHECK_EX = {
    vv: { mode: 'vv', flow: '4.6', rpm: '3600', pven: '-118', pint: '236', part: '208', sweep: '4', fdo2: '100', ph: '7.31', paco2: '54', pao2: '49', sao2: '82', spre: '79', popost: '410', pcpre: '58', pcpost: '36',
      wt: '82', hb: '8.4', co: '8.5', map: '71', lact: '2.9', lact0: '1.8', pfhb: '62', ldh: '1450', dd: '6.1', dd0: '5.8', fib: '310', plt: '118', axa: '0.24', chatter: true },
    va: { mode: 'va', flow: '3.9', rpm: '3300', pven: '-52', pint: '268', part: '164', sweep: '5.5', fdo2: '80', ph: '7.37', paco2: '44', pao2: '58', sao2: '86', spre: '71', popost: '158', pcpre: '46', pcpost: '39',
      wt: '90', hb: '9.1', map: '84', pp: '34', lact: '1.6', lact0: '2.4', pfhb: '18', ldh: '880', dd: '14', dd0: '7.5', fib: '170', plt: '74', axa: '0.41' }
  };

  const fmtP = (x) => (x < 0 ? '−' + Math.abs(x) : String(x));
  function bedside(inp) {
    inp = inp || {};
    const vv = inp.mode !== 'va', v = {}, bad = [], given = [];
    CHECK_FIELDS.forEach(f => {
      const raw = inp[f.id]; v[f.id] = null;
      if (raw === undefined || raw === null || String(raw).trim() === '') return;
      if (f.only && f.only !== (vv ? 'vv' : 'va')) return;
      let x = parseFloat(String(raw).replace(',', '.').replace('−', '-'));
      if (!isFinite(x)) { bad.push(f.l); return; }
      if (f.pct && x > 0 && x <= 1) x = x * 100;                       // a saturation or an FdO2 typed as a fraction
      if (f.id === 'pven' && inp.pvenAbs) x = -Math.abs(x);                // the form shows the minus sign itself: a phone's number pad has none
      if (x < f.lo || x > f.hi) { bad.push(f.l); return; }
      v[f.id] = x; given.push(f.id);
    });
    const tick = (k) => !!inp[k];
    const has = (k) => v[k] !== null;
    const F = [], D = [], fine = [];
    const add = (sev, id, t, why, check, act, read) => { F.push({ sev: sev, id: id, t: t, why: why, check: check || [], act: act || [], read: read || null }); };
    const dP = has('dp') ? v.dp : (has('pint') && has('part') ? v.pint - v.part : null);
    const fd = has('fdo2') ? v.fdo2 / 100 : null;

    /* ---- derived numbers ---- */
    if (dP !== null && !has('dp')) D.push({ id: 'dp', l: 'ΔP', v: fmtP(r0(dP)), u: 'mm Hg', note: 'pre-membrane − post-membrane', cls: dP > 100 ? 'bad' : (dP > 60 || dP < 0 ? 'warn' : '') });
    if (dP !== null && has('flow') && v.flow > 0) D.push({ id: 'res', l: 'ΔP ÷ flow', v: String(r1(dP / v.flow)), u: 'mm Hg per L/min', note: 'the membrane’s resistance: follow the trend at any flow', cls: '' });
    if (has('flow') && has('wt')) { const k = v.flow * 1000 / v.wt; D.push({ id: 'perkg', l: 'Flow per kg', v: String(r0(k)), u: 'mL/kg/min', note: vv ? 'VV usually 60–80' : 'VA is set by body surface: 2.2–2.4 L/min/m²', cls: '' }); }
    let ratio = null;
    if (vv && has('flow') && has('co')) { ratio = v.flow / v.co; D.push({ id: 'ratio', l: 'Flow ÷ cardiac output', v: r0(ratio * 100) + '%', u: '', note: '60% or more usually gives an SaO2 near 90%', cls: ratio < 0.6 ? 'warn' : '' }); }
    let cao2 = null;
    if (has('hb') && has('sao2')) { cao2 = 1.34 * v.hb * v.sao2 / 100 + (has('pao2') ? 0.003 * v.pao2 : 0); D.push({ id: 'cao2', l: 'CaO2', v: String(r1(cao2)), u: 'mL/dL', note: 'arterial oxygen content', cls: '' }); }
    if (cao2 !== null && vv && has('co')) D.push({ id: 'do2', l: 'DO2', v: String(r0(v.co * cao2 * 10)), u: 'mL/min', note: 'cardiac output × content × 10', cls: '' });
    let dv = null;
    if (has('sao2') && has('spre') && v.sao2 > v.spre) { dv = v.sao2 / (v.sao2 - v.spre);
      if (vv && v.spre >= 75) { dv = null; D.push({ id: 'dv', l: 'DO2 : VO2', v: 'not readable', u: '', note: 'the drainage saturation is raised by recirculation', cls: 'mute' }); }
      else D.push({ id: 'dv', l: 'DO2 : VO2', v: r1(dv) + ' : 1', u: '', note: 'from the two saturations; extraction ' + r0((v.sao2 - v.spre) / v.sao2 * 100) + '%' + (vv ? '. Recirculation makes it look better than it is' : ''), cls: dv < 2 ? 'bad' : (dv < 3 ? 'warn' : '') }); }
    let xfer = null;
    if (has('flow') && has('hb') && has('spre') && has('popost') && v.flow > 0) { const sPost = satOf(v.popost), sPre = v.spre / 100;
      xfer = v.flow * 10 * (1.34 * v.hb * (sPost - sPre) + 0.003 * (v.popost - po2Of(sPre)));
      D.push({ id: 'xfer', l: 'Membrane O2 transfer', v: String(r0(Math.max(0, xfer))), u: 'mL/min', note: 'flow × (post − pre content) × 10', cls: '' }); }
    let sweepNew = null;
    if (has('sweep') && has('paco2') && v.sweep > 0 && (v.paco2 > 45 || v.paco2 < 35)) { sweepNew = v.sweep * v.paco2 / 40;
      D.push({ id: 'sweep', l: 'Sweep for a PaCO2 of 40', v: String(r1(sweepNew)), u: 'L/min', note: 'sweep × PaCO2 ÷ 40: a direction, reached in steps', cls: '' }); }

    /* ---- the circuit: flow and the three pressures ---- */
    const drainBad = has('pven') && v.pven < -100, drainNear = has('pven') && v.pven < -80 && !drainBad;
    const postHigh = has('part') && v.part > 250, preHigh = has('pint') && v.pint > 250, memHigh = dP !== null && dP > 60;
    if (has('flow') && v.flow === 0) add(2, 'noflow', 'No flow', 'Flow 0 L/min' + (has('rpm') ? ' at ' + r0(v.rpm) + ' rpm' : '') + '.',
      ['Is the pump turning? Power, battery, the pump head seated in its drive', 'Air in the pump head, a clamp left on, a line pulled out'],
      ['Clamp the return line: on VA, blood runs backwards through a stopped centrifugal pump', 'Ventilate and support the patient as if off ECMO; call the ECMO team', 'Hand crank if the drive has failed; never restart a pump that holds air'], 'ecmo_complications');
    if (drainBad || tick('chatter')) add(2, 'drain', drainBad ? 'Drainage pressure is past −100 mm Hg' : 'Chatter: the pump is asking for more than the vein gives',
      (has('pven') ? 'P ven ' + fmtP(r0(v.pven)) + ' mm Hg' : 'Chatter reported') + (drainBad && tick('chatter') ? ', with chatter' : '') + '. Past −100 the red cells shear and the vein collapses on the cannula.',
      ['The patient: bleeding, vasodilation, a cough or a turn, pneumothorax, tamponade, abdominal pressure, a high PEEP', 'The cannula and tubing: a kink, the position on X-ray or echo, clot', 'A pump speed above what the drainage can supply'],
      ['Turn the speed down in small steps until the flow steadies; more speed gives more suction, not more flow', 'Then find the cause; test for fluid responsiveness before giving volume', 'If it recurs in a full patient with a well-placed cannula, a second drainage cannula is the team’s next step'], 'ecmo_circuit');
    else if (drainNear) add(1, 'drain', 'Drainage pressure is close to the limit', 'P ven ' + fmtP(r0(v.pven)) + ' mm Hg; keep it less negative than −100.',
      ['Volume status, cannula position, cough and agitation', 'Whether the last change in speed bought any flow'], ['Avoid more speed until the cause is known'], 'ecmo_circuit');
    else if (has('pven') && v.pven > 0) add(1, 'pvenpos', 'A positive drainage pressure: check the transducer', 'P ven ' + r0(v.pven) + ' mm Hg. The limb before a running pump is under suction.',
      ['Zero and level of the transducer, and which side of the pump it sits on', 'Whether the pump is running'], [], 'ecmo_circuit');
    else if (has('pven')) fine.push('drainage pressure');

    if (postHigh) add(v.part > 300 ? 2 : 1, 'return', 'Return pressure is high', 'P art ' + r0(v.part) + ' mm Hg' + (dP !== null ? ', ΔP ' + r0(dP) : '') + '. The resistance is beyond the membrane.' + (v.part > 300 ? ' Above 300 the red cells shear.' : ''),
      ['The return limb from the membrane to the skin: a kink, a clamp, the patient lying on it', 'The return cannula: clot, position, a size too small for this flow',
        vv ? 'Pressure in the chest: a tension pneumothorax or tamponade raises it' : 'The arterial pressure: on VA a high MAP is the pump’s afterload' + (has('map') ? ' (MAP ' + r0(v.map) + ')' : '')],
      ['Free the line; ' + (vv ? 'image if nothing is found at the bedside' : 'treat hypertension and pain'), 'Lower the speed while the pressure stays above 300'], 'ecmo_circuit');
    else if (has('part')) fine.push('return pressure');

    if (dP !== null && dP < 0) add(1, 'dpneg', 'ΔP is negative: check the transducers', 'Pre-membrane ' + (has('pint') ? r0(v.pint) : '?') + ', post-membrane ' + (has('part') ? r0(v.part) : '?') + ' mm Hg. Pressure cannot rise across a membrane.',
      ['The two transducers swapped, or one not zeroed', 'A reading taken during a flush'], [], 'ecmo_circuit');
    else if (memHigh) add(dP > 100 ? 2 : 1, 'dp', dP > 100 ? 'ΔP above 100 mm Hg: the membrane is obstructed' : 'ΔP is high for a membrane',
      'ΔP ' + r0(dP) + ' mm Hg' + (has('flow') && v.flow > 0 ? ' at ' + r1(v.flow) + ' L/min (' + r1(dP / v.flow) + ' mm Hg per L/min)' : '') + '. Usually below 40–50; above 60 or climbing without more flow suggests clot in the fibres.',
      ['Yesterday’s ΔP at this flow: the quotient ΔP ÷ flow is the trend to follow', 'The inlet face of the membrane, with a torch, for clot', 'Post-membrane gas on FdO2 1.0, D-dimer, fibrinogen, platelets, plasma free Hb'],
      ['Tell the ECMO specialist or perfusionist now: a planned exchange is safer than an emergency one', 'Above 100, or with failing gas transfer, have the exchange ready'], 'ecmo_circuit');
    else if (dP !== null) fine.push('ΔP');

    if (preHigh && !postHigh && !memHigh) add(v.pint > 300 ? 2 : 1, 'pre', 'Pre-membrane pressure is high',
      'P int ' + r0(v.pint) + ' mm Hg, the highest pressure in the circuit; keep it below 300 (red cells can shear above 250).' + (dP === null ? ' Enter the post-membrane pressure to tell the membrane from the return limb.' : ' ΔP ' + r0(dP) + ' is acceptable, so look downstream and at the flow.'),
      ['Post-membrane pressure and ΔP', 'The return limb and cannula; on VA the arterial pressure', 'A flow higher than the cannulae were sized for'], ['Lower the speed while it stays above 300'], 'ecmo_circuit');
    else if (has('pint') && !preHigh) fine.push('pre-membrane pressure');

    if (tick('flowdrop')) {
      const site = (drainBad || drainNear || tick('chatter')) ? 'before the pump: the drainage side' : (memHigh ? 'in the membrane' : (postHigh ? 'after the membrane: the return limb' + (vv ? '' : ' or the arterial pressure') : null));
      const noP = !has('pven') && dP === null && !has('part');
      add(1, 'flowdrop', 'Flow has fallen at the same speed', noP ? 'A centrifugal pump gives less flow when it has less to pull on or more to push against. The three pressures say which.'
        : (site ? 'The pressures put the resistance ' + site + '.' : 'The pressures entered do not point at a site.'),
      noP ? ['A more negative P ven: the drainage side', 'A higher ΔP: the membrane', 'A higher P art: the return limb, or on VA the blood pressure']
        : (site ? ['See the finding for that site'] : ['The flow probe: seated on the tubing, coupled, pointing the right way', 'The pump head: a new noise, vibration or visible clot', 'Air in the circuit']), [], 'ecmo_circuit');
    }
    if (has('flow') && v.flow > 0 && v.flow < 2) add(1, 'lowflow', 'Circuit flow is below 2 L/min', 'Flow ' + r1(v.flow) + ' L/min. Slow blood clots in a membrane sooner.',
      ['Is this intended (a weaning step, a trial off)?', 'Anticoagulation for this flow'], ['If not intended, find why: drainage, return or pump', 'In a trial, keep to the unit’s minimum flow and time limit'], 'ecmo_wean');

    /* ---- the membrane: oxygen and carbon dioxide transfer ---- */
    let memO2 = false, memCO2 = false;
    if (has('popost')) {
      if (v.popost < 300 && fd !== null && fd < 0.95) add(v.popost < 200 ? 1 : 0, 'postfd', 'Post-membrane PO2 cannot be judged at this FdO2', 'PO2 ' + r0(v.popost) + ' mm Hg on an FdO2 of ' + r0(fd * 100) + '%. The test of a membrane is the gas on FdO2 1.0.',
        ['Repeat the post-membrane sample after a few minutes on FdO2 1.0'], [], 'ecmo_circuit');
      else if (v.popost < 200) { memO2 = true; add(2, 'post', 'Post-membrane PO2 below 200: oxygen transfer is failing', 'PO2 ' + r0(v.popost) + ' mm Hg' + (fd === null ? ' (taken as on FdO2 1.0)' : ' on FdO2 1.0') + '. A healthy membrane gives more than 300.',
        ['First the gas: oxygen hose in the wall, blender at 1.0, sweep flowing, the line on the membrane', 'Then the membrane: ΔP trend, clot, water or plasma at the gas outlet'],
        ['Fix the gas supply if that is it: it takes seconds', 'Otherwise plan the exchange with the ECMO team'], 'ecmo_circuit'); }
      else if (v.popost < 300) { add(1, 'post', 'Post-membrane PO2 is lower than a healthy membrane gives', 'PO2 ' + r0(v.popost) + ' mm Hg' + (fd === null ? ' (taken as on FdO2 1.0)' : ' on FdO2 1.0') + '; expected above 300.',
        ['The gas line and blender', 'The trend over the last days, with ΔP and the clotting labs'], ['Repeat on FdO2 1.0; trend daily'], 'ecmo_circuit'); }
      else fine.push('post-membrane PO2');
    }
    if (has('pcpre') && has('pcpost')) {
      const dc = v.pcpre - v.pcpost;
      if (dc < 10 && !(has('sweep') && v.sweep < 1)) { memCO2 = true; add(1, 'co2x', 'The membrane is clearing little CO2', 'PCO2 falls only ' + r0(dc) + ' mm Hg across the membrane (' + r0(v.pcpre) + ' to ' + r0(v.pcpost) + '). Expect 10 or more with an adequate sweep.',
        ['The sweep: line attached, flowmeter reading, gas actually leaving the outlet', 'Water in the gas phase: a brief rise in sweep clears it, per the unit’s protocol', 'Then clot: ΔP and the labs'], ['If the sweep is already high and the difference stays small, the membrane is failing'], 'ecmo_circuit'); }
      else if (dc < 10) add(0, 'co2x', 'A small CO2 difference at a low sweep', 'PCO2 ' + r0(v.pcpre) + ' to ' + r0(v.pcpost) + ' mm Hg with a sweep of ' + r1(v.sweep) + ' L/min: expected when the sweep is nearly off.', [], [], 'ecmo_wean');
      else fine.push('CO2 transfer');
    }

    /* ---- oxygenation ---- */
    const recirc = vv && has('spre') && v.spre >= 75;
    if (vv && has('sao2') && v.sao2 < 85) {
      const why = ['SaO2 ' + r0(v.sao2) + '%.'], likely = [];
      if (memO2) likely.push('the membrane is not oxygenating (post-membrane PO2 ' + r0(v.popost) + ')');
      if (recirc) likely.push('recirculation: the drainage blood is ' + r0(v.spre) + '% saturated, ' + r0(v.sao2 - v.spre) + ' points from the patient’s');
      if (ratio !== null && ratio < 0.6) likely.push('the circuit takes only ' + r0(ratio * 100) + '% of a cardiac output of ' + r1(v.co) + ' L/min');
      if (has('spre') && v.spre < 60) likely.push('demand outruns delivery: venous saturation ' + r0(v.spre) + '%');
      if (has('hb') && v.hb < 8) likely.push('little haemoglobin to carry it (Hb ' + r1(v.hb) + ')');
      why.push(likely.length ? 'From your numbers: ' + likely.join('; ') + '.' : 'Add the drainage saturation, the cardiac output and the post-membrane PO2 to rank the causes.');
      add(v.sao2 < 80 ? 2 : 1, 'hypox', 'Hypoxaemia on VV', why.join(' '),
        ['Is it real: co-oximetry on an arterial sample', 'The gas: oxygen supply, blender, sweep line, FdO2 1.0', 'The membrane: post-membrane PO2, ΔP, clot', 'The flow against the cardiac output; can it rise without chatter?', 'Recirculation: drainage saturation, cannula positions, the response to a small cut in flow', 'The patient: fever, shivering, agitation, anaemia, a new pneumothorax or plug'],
        ['Treat demand first: temperature, sedation, pain', 'More flow if the drainage allows; reposition or add a cannula for recirculation', 'An SaO2 of 85–88% is accepted when the lactate and the organs are fine'], 'ecmo_vv');
    } else if (vv && has('sao2')) fine.push('arterial saturation');
    if (recirc && !(has('sao2') && v.sao2 < 85)) add(v.spre >= 80 ? 1 : 0, 'recirc', 'A bright drainage line', 'Pre-membrane saturation ' + r0(v.spre) + '%' + (has('sao2') ? ' against an arterial ' + r0(v.sao2) + '%' : '') + '. Above 75–80% on VV means recirculation, or a patient who is extracting little.',
      ['Cannula positions on X-ray or echo', 'Whether the SpO2 rises when the flow is turned down a little'], ['No action if the patient is well oxygenated: it costs efficiency, not safety'], 'ecmo_vv');
    if (!vv && has('sao2') && v.sao2 < 90) add(2, 'diff', 'Low saturation in the right arm on VA', 'SaO2 ' + r0(v.sao2) + '%' + (has('popost') ? ' with a post-membrane PO2 of ' + r0(v.popost) : '') + '. A recovering heart is ejecting blood that failing lungs did not oxygenate: the brain and the coronaries get it first.',
      ['The sample is from the right radial (or a right-hand oximeter)', 'Pulse pressure: the more the heart ejects, the further down the aorta the mixing point', 'The ventilator: FiO2, PEEP, a plug or a pneumothorax'],
      ['Raise the ventilator FiO2 and PEEP; treat the lungs', 'More circuit flow moves the mixing point back toward the heart', 'If it persists: a return limb to the venous side (V-AV) is the team’s decision'], 'ecmo_va');
    if (!vv && has('pao2') && v.pao2 > 300) add(1, 'hyperox', 'Hyperoxia', 'PaO2 ' + r0(v.pao2) + ' mm Hg. Keep the arterial PO2 below 300 on VA and after an arrest.', [], ['Wean the FdO2 on the blender'], 'ecmo_va');
    const svLow = has('spre') && v.spre < (vv ? 60 : 65);
    if (svLow || (dv !== null && dv < 2)) add((has('spre') && v.spre < 50) || (dv !== null && dv < 2) ? 2 : 1, 'svo2', 'Venous saturation is low: delivery is not meeting demand',
      'Pre-membrane saturation ' + r0(v.spre) + '%' + (dv !== null ? ', DO2 : VO2 about ' + r1(dv) + ' : 1' : '') + '. Aim above ' + (vv ? '60' : '65–70') + '% and a ratio of 3 or more; below 2 the tissues are supply-dependent.',
      ['Haemoglobin and arterial saturation', vv ? 'Cardiac output: VV does not add any' : 'Circuit flow and the native output', 'Demand: fever, shivering, agitation, seizures'],
      [vv ? 'Treat as hypoxaemia and shock in any patient; an echo for the right ventricle' : 'More flow if the drainage allows', 'Lower the demand; transfuse if the haemoglobin is the short term'], vv ? 'ecmo_vv' : 'ecmo_va');
    else if (has('spre') && !recirc) fine.push('venous saturation');

    /* ---- ventilation by the sweep ---- */
    if (has('paco2')) {
      const acid = !has('ph') || v.ph < 7.35, alk = !has('ph') || v.ph > 7.45;
      if (v.paco2 > 50 && acid) add(has('ph') && v.ph < 7.2 ? 2 : 1, 'co2hi', 'Respiratory acidosis: the sweep is the dial', 'PaCO2 ' + r0(v.paco2) + (has('ph') ? ', pH ' + v.ph.toFixed(2) : '') + '.' + (sweepNew !== null ? ' Sweep × PaCO2 ÷ 40 gives ' + r1(sweepNew) + ' L/min as a direction.' : ''),
        [memCO2 ? 'The membrane’s CO2 transfer is poor: see that finding first' : 'Sweep line and flowmeter before the number', 'Pre- and post-membrane PCO2 if the sweep is already high'],
        ['Raise the sweep 0.5–1 L/min at a time; gas in 30–60 min', 'Bring a long-standing high PaCO2 down slowly: a fast fall in the first day is linked to brain injury'], 'ecmo_vv');
      else if (v.paco2 < 35 && alk) add(1, 'co2lo', 'Over-ventilated by the circuit', 'PaCO2 ' + r0(v.paco2) + (has('ph') ? ', pH ' + v.ph.toFixed(2) : '') + '.' + (sweepNew !== null ? ' Sweep × PaCO2 ÷ 40 gives ' + r1(sweepNew) + ' L/min.' : ''),
        [], ['Lower the sweep 0.5–1 L/min at a time; gas in 30–60 min'], 'ecmo_vv');
      else if (v.paco2 >= 35 && v.paco2 <= 45) fine.push('PaCO2');
    }
    if (has('ph') && v.ph < 7.25 && !(has('paco2') && v.paco2 > 50)) add(1, 'metab', 'Acidaemia that the sweep will not fix', 'pH ' + v.ph.toFixed(2) + (has('paco2') ? ' with a PaCO2 of ' + r0(v.paco2) : '') + ': the cause is metabolic.',
      ['Lactate and perfusion', 'Kidneys, ketones, chloride'], [], 'calc_acid');

    /* ---- perfusion ---- */
    if (has('lact')) {
      const up = has('lact0') && v.lact > v.lact0 + 0.4, down = has('lact0') && v.lact < v.lact0 - 0.4;
      if (v.lact > 2) add(v.lact > 4 || up ? 2 : 1, 'lact', 'Lactate is raised' + (up ? ' and rising' : (down ? ' but falling' : '')), 'Lactate ' + r1(v.lact) + ' mmol/L' + (has('lact0') ? ' (was ' + r1(v.lact0) + ')' : '') + '.',
        vv ? ['Shock of any cause: VV supports gas exchange only', 'The right ventricle on echo', 'Oxygen delivery: saturation, haemoglobin, output']
          : ['Flow and MAP against the perfusion; the venous saturation', 'The cannulated leg: colour, Doppler, the distal perfusion line, the compartments', 'The gut; sepsis'],
        ['It can rise without ischaemia: epinephrine, liver failure, metformin, linezolid, seizures', vv ? 'A failing heart on VV is a question for the ECMO team (VA or V-AV)' : 'More flow if the drainage allows'], vv ? 'ecmo_vv' : 'ecmo_va');
      else fine.push('lactate');
    }
    if (has('map')) {
      if (v.map < 65) add(v.map < 55 ? 2 : 1, 'map', 'MAP below 65', 'MAP ' + r0(v.map) + ' mm Hg.',
        vv ? ['Bleeding, sepsis, sedation, tamponade, tension pneumothorax', 'The right ventricle'] : ['Bleeding and tamponade first', 'Flow: is the drainage limiting it?', 'Vasoplegia: the pump makes flow, not tone'],
        vv ? ['Treat as shock in any patient: VV adds no circulatory support'] : ['More flow if the drainage allows; a vasopressor for vasoplegia, and no more than needed'], vv ? 'ecmo_vv' : 'ecmo_va');
      else if (!vv && v.map > 90) add(1, 'maphi', 'A high MAP is afterload on VA', 'MAP ' + r0(v.map) + ' mm Hg; the usual target is 65–80. The left ventricle ejects against the pump’s column, and the pump gives less flow for its speed.',
        ['Pain, agitation, vasopressor dose', 'Pulse pressure and the aortic valve on echo'], ['Wean the vasopressor; vasodilate if it persists'], 'ecmo_va');
      else fine.push('MAP');
    }
    if (!vv && has('pp')) {
      if (v.pp < 10) add(2, 'pp', 'Pulse pressure below 10: the ventricle is silent', 'Pulse pressure ' + r0(v.pp) + ' mm Hg. The aortic valve may not be opening: the ventricle is either distended behind it or empty.',
        ['Echo now: valve opening, ventricular size, spontaneous contrast', 'Chest X-ray and secretions for pulmonary oedema'],
        ['If distended: the lowest flow that perfuses, less afterload, an inotrope, and a vent arranged by the team', 'If empty: the right ventricle, the volume, tamponade'], 'ecmo_va');
      else fine.push('pulse pressure');
    }
    if (has('hb')) { if (v.hb < 7) add(1, 'hb', 'Haemoglobin below 7 g/dL', 'Hb ' + r1(v.hb) + ' g/dL. Seven is the transfusion threshold for most patients; some units go higher for refractory hypoxaemia or active ischaemia.',
      ['Bleeding: cannula sites, chest, abdomen, retroperitoneum, gut, head', 'Haemolysis: plasma free Hb, the pressures'], [], 'ecmo_complications'); else fine.push('haemoglobin'); }

    /* ---- circuit labs ---- */
    const hemP = []; if (drainBad) hemP.push('drainage pressure ' + fmtP(r0(v.pven))); if (has('pint') && v.pint > 250) hemP.push('pre-membrane pressure ' + r0(v.pint)); if (postHigh) hemP.push('return pressure ' + r0(v.part));
    if (has('pfhb')) {
      if (v.pfhb > 50) add(v.pfhb > 100 ? 2 : 1, 'pfhb', v.pfhb > 100 ? 'Severe haemolysis' : 'Moderate haemolysis', 'Plasma free Hb ' + r0(v.pfhb) + ' mg/dL (normal below 10).' + (hemP.length ? ' A pressure that can cause it is on your list: ' + hemP.join(', ') + '.' : (has('pven') || has('pint') || has('part') ? ' The pressures entered are in range: think of clot in the pump head.' : '')),
        ['Drainage pressure past −100 and chatter; pre- or post-membrane pressure above 250–300', 'A speed that is high for the flow', 'The pump head: a new noise, vibration, visible clot', 'Other sources: another device, a transfusion, a difficult draw'],
        ['Lower the speed if the patient allows; fix the pressure', 'Repeat on a clean sample', 'Above 100 with no other cause: changing the pump head or circuit is the team’s call', 'The anti-Xa reads low while the free Hb is above 50'], 'ecmo_labs');
      else if (v.pfhb > 10) add(0, 'pfhb', 'Plasma free Hb above normal', 'Plasma free Hb ' + r0(v.pfhb) + ' mg/dL: above 10, below the 50 that calls for a search. Trend it.', [], [], 'ecmo_labs');
      else fine.push('plasma free Hb');
    }
    if (has('ldh') && v.ldh > 2000) add(1, 'ldh', 'LDH above 2,000 U/L', 'LDH ' + r0(v.ldh) + ' U/L. It suggests haemolysis but follows the free Hb poorly, and liver, muscle, gut and lung raise it too.', ['Plasma free Hb', 'Liver enzymes, CK, the cannulated leg, the gut'], [], 'ecmo_labs');
    if (has('dd') && has('dd0') && v.dd0 > 0 && v.dd > v.dd0 * 1.25) add(1, 'dd', 'D-dimer is climbing', 'D-dimer ' + v.dd + ' (was ' + v.dd0 + '). A steady climb with no other cause is clot forming in the membrane or the pump, and it tends to rise in the days before a membrane needs changing.',
      ['ΔP ÷ flow, the post-membrane gas, clot on the membrane', 'Fibrinogen and platelets: both falling means consumption', 'Other sources: a clot at a cannula, surgery, bleeding into tissue, sepsis with DIC'], ['Trend daily; tell the ECMO team when it rises with any membrane sign'], 'ecmo_labs');
    if (has('fib')) { const b = tick('bleed');
      if (v.fib < 100 || (b && v.fib < 150)) add(b ? 2 : 1, 'fib', 'Fibrinogen is low' + (b ? ' in a bleeding patient' : ''), 'Fibrinogen ' + r0(v.fib) + ' mg/dL. Keep above about 100, and above 150 with bleeding.',
        ['Consumption in the circuit or DIC (D-dimer, platelets)', 'Dilution, liver failure', 'A direct thrombin inhibitor can make the assay read low'], ['Replace per protocol (cryoprecipitate or concentrate)'], 'ecmo_labs'); else fine.push('fibrinogen'); }
    if (has('plt')) { const b = tick('bleed');
      if (v.plt < 50) add(b || v.plt < 20 ? 2 : 1, 'plt', 'Platelets below 50', 'Platelets ' + r0(v.plt) + ' ×10⁹/L. Fifty is the usual threshold when bleeding; without bleeding units differ.',
        ['Consumption by the circuit, sepsis, drugs', 'HIT if the count has halved 5–10 days into heparin, or with new clot'], [b ? 'Transfuse' : 'Follow the unit’s threshold; the platelets that remain work poorly on a circuit'], 'ecmo_labs'); else fine.push('platelets'); }
    if (has('axa')) {
      if (v.axa > 0.7) add(1, 'axa', 'Anti-Xa above the usual range', 'Anti-Xa ' + v.axa + ' IU/mL; the usual heparin range is 0.3–0.7 and many units aim lower.', ['The sample was not drawn through a heparinised line'], ['Reduce per protocol; look for bleeding'], 'ecmo_daily');
      else if (v.axa < 0.3) add(has('pfhb') && v.pfhb > 50 ? 0 : 1, 'axa', has('pfhb') && v.pfhb > 50 ? 'Anti-Xa is low, and may be reading low' : 'Anti-Xa below the usual range', 'Anti-Xa ' + v.axa + ' IU/mL; the usual heparin range is 0.3–0.7' + (has('pfhb') && v.pfhb > 50 ? '. Free Hb above 50 mg/dL lowers the result, as do a high bilirubin or triglycerides' : '. Your unit’s target may be lower by design') + '.',
        ['Haemolysis, bilirubin, triglycerides (all lower the result)', 'A climbing heparin dose with a low level: antithrombin'], [], 'ecmo_daily');
      else fine.push('anti-Xa');
    }
    if (has('aptt') && v.aptt > 75) add(1, 'aptt', 'aPTT above 75 s', 'aPTT ' + r0(v.aptt) + ' s: the range where bleeding becomes more likely.' + (has('axa') && v.axa <= 0.7 ? ' The anti-Xa is not high, so something besides heparin is prolonging it.' : ''),
      ['Factor deficiency: liver, DIC, dilution', 'A lupus anticoagulant; a contaminated sample'], ['Follow the unit’s protocol; do not chase it with heparin alone'], 'ecmo_daily');

    /* ---- when several things say the same ---- */
    const mem = []; if (memHigh) mem.push('ΔP ' + r0(dP)); if (memO2) mem.push('post-membrane PO2 ' + r0(v.popost)); if (memCO2) mem.push('little CO2 cleared');
    if (has('dd') && has('dd0') && v.dd0 > 0 && v.dd > v.dd0 * 1.25) mem.push('D-dimer climbing'); if (xfer !== null && xfer < 100 && v.flow >= 3 && v.spre < 75) mem.push('oxygen transfer ' + r0(Math.max(0, xfer)) + ' mL/min');
    if (mem.length >= 2) add(2, 'membrane', 'Several signs point at the membrane lung', mem.join(', ') + '. Any one of these has other causes; together they are a membrane that is clotting or failing.',
      ['Look at the membrane with a torch', 'Fibrinogen, platelets, plasma free Hb'], ['Call the ECMO specialist or perfusionist now and plan the exchange'], 'ecmo_complications');

    const RANK = { noflow: 0, membrane: 1, drain: 2, diff: 2, pp: 2 }; F.forEach((f, i) => { f.k = i; });
    F.sort((a, b) => (b.sev - a.sev) || ((RANK[a.id] === undefined ? 5 : RANK[a.id]) - (RANK[b.id] === undefined ? 5 : RANK[b.id])) || (a.k - b.k));
    return { mode: vv ? 'vv' : 'va', given: given, bad: bad, derived: D, findings: F, fine: fine, n: given.length + CHECK_TICKS.filter(t => tick(t[0])).length };
  }
  /* the same reading as plain text, for a note or a message to the team */
  function bedsideText(inp) {
    const r = bedside(inp), L = ['ECMO bedside check (' + (r.mode === 'vv' ? 'VV' : 'VA') + ')'];
    if (r.derived.length) L.push('Derived: ' + r.derived.map(d => d.l + ' ' + d.v + (d.u ? ' ' + d.u : '')).join('; '));
    r.findings.forEach(f => { L.push((f.sev === 2 ? 'ACT ON: ' : (f.sev === 1 ? 'Look at: ' : 'Note: ')) + f.t + '. ' + f.why); if (f.act.length) L.push('  Do: ' + f.act.join('; ')); });
    if (!r.findings.length && r.n) L.push('Nothing outside the usual ranges in what was entered.');
    if (r.fine.length) L.push('In range: ' + r.fine.join(', ') + '.');
    L.push('A teaching aid; thresholds vary by unit.');
    return L.join('\n');
  }

  /* ================================================================== the labs that are trended ================================================================== */
  const LAB_GROUPS = [['hem', 'Haemolysis'], ['clot', 'Clotting and anticoagulation'], ['mem', 'The membrane'], ['perf', 'Perfusion'], ['other', 'The rest']];
  const LABS = [
    { id: 'pfhb', g: 'hem', name: 'Plasma free haemoglobin', often: 'Daily, and when haemolysis is suspected',
      range: 'Below 10 mg/dL. 50–100 is moderate haemolysis and needs a cause; above 100 is severe and needs action.',
      why: 'The most direct measure of red cells breaking in the circuit. Free haemoglobin injures the kidney, scavenges nitric oxide and is itself a sign that something in the circuit is shearing blood.',
      conf: ['A difficult or slow blood draw: red cells break in the tube', 'A recent transfusion of stored blood; surgery', 'Another device in the circulation (a percutaneous ventricular assist device, a dialysis circuit)', 'Some laboratories report a haemolysis index instead, which tracks it but runs higher'],
      up: ['Drainage pressure past −100 mm Hg, chatter', 'Pre- or post-membrane pressure above 250–300: a kink, a small or clotted return cannula', 'A pump speed that is high for the flow', 'Clot in the pump head: often sudden, with a new noise or vibration and normal pressures', 'A clotting membrane', 'Haemolysis outside the circuit: transfusion reaction, drugs, sepsis'],
      down: null, then: 'Read the three pressures, listen to the pump, look for clot, lower the speed if the patient allows and repeat on a clean sample. Remember that the anti-Xa reads falsely low while the free haemoglobin is above 50 mg/dL.' },
    { id: 'ldh', g: 'hem', name: 'LDH', often: 'Daily',
      range: 'No ECMO-specific cut-off. Above about 2,000 U/L suggests haemolysis, but it follows the free haemoglobin poorly.',
      why: 'Cheap, always available and released by breaking red cells, so it is trended beside the free haemoglobin. A rising pair of free haemoglobin and LDH with normal pressures is the picture of clot in the pump head.',
      conf: ['Any injured tissue: liver, muscle, heart, bowel, lung (ARDS itself raises it)', 'Lymphoma and other tumours', 'A haemolysed sample'],
      up: ['Haemolysis in the circuit', 'Limb ischaemia below an arterial cannula; an ischaemic gut', 'Hepatic congestion or shock liver'],
      down: null, then: 'Pair it with the free haemoglobin: LDH up with free haemoglobin flat points away from the circuit.' },
    { id: 'hapto', g: 'hem', name: 'Haptoglobin', often: 'With the haemolysis screen, not daily in most units',
      range: 'Falls toward zero as it binds free haemoglobin.',
      why: 'It disappears before the free haemoglobin climbs, so a measurable haptoglobin makes important haemolysis unlikely.',
      conf: ['It is an acute-phase protein: inflammation raises it and can hide mild haemolysis', 'Liver failure and large transfusions lower it without haemolysis'],
      up: null, down: ['Intravascular haemolysis', 'Liver synthetic failure', 'Massive transfusion'], then: 'Useful when it is normal. A low value needs the free haemoglobin to mean anything.' },
    { id: 'bili', g: 'hem', name: 'Bilirubin', often: 'Daily with the liver panel',
      range: 'The unconjugated fraction rises with haemolysis.',
      why: 'A slow marker of red-cell breakdown and a fast one of the liver. Above about 6 mg/dL it also makes the anti-Xa read low.',
      conf: ['Hepatic congestion (right heart failure, high venous pressures), shock liver', 'Cholestasis of sepsis, parenteral nutrition, drugs', 'Resorbing haematoma'],
      up: ['Haemolysis (indirect bilirubin, with free haemoglobin and LDH)', 'Liver injury or congestion (direct bilirubin, with enzymes)'], down: null, then: 'Fractionate it, and check what it is doing to the anti-Xa.' },
    { id: 'cohb', g: 'hem', name: 'Carboxyhaemoglobin', often: 'Free on every co-oximetry gas',
      range: 'Trend it; there is no agreed ECMO cut-off.',
      why: 'Breaking down haem makes carbon monoxide, so a carboxyhaemoglobin that creeps up on serial gases is a clue to haemolysis that costs nothing. It also takes haemoglobin out of service: trust the co-oximeter’s saturation over the pulse oximeter when it is raised.',
      conf: ['Smoke or carbon monoxide exposure before admission; heavy smoking', 'Methaemoglobin is a separate reading: inhaled nitric oxide and some drugs raise that one'],
      up: ['Haemolysis in the circuit', 'Ongoing breakdown of a large haematoma'], down: null, then: 'Send the free haemoglobin.' },
    { id: 'dd', g: 'clot', name: 'D-dimer', often: 'Daily',
      range: 'Always raised on a circuit. The trend is the test, in one laboratory and one unit of measurement.',
      why: 'Fibrin is laid down and broken up inside the membrane lung. A steady climb with no other explanation is an early sign of a clotting membrane: it rises in the days before a membrane needs changing, and falls afterwards if the membrane was the source.',
      conf: ['Clot elsewhere: a thrombus at a cannula site, a pulmonary embolus', 'Recent surgery or trauma; blood in the chest or tissues being broken down', 'DIC with sepsis; liver disease', 'Kidney failure, cancer, pregnancy', 'Units differ between laboratories (FEU or DDU, mg/L or ng/mL)'],
      up: ['Clot burden in the membrane lung: check ΔP ÷ flow, the post-membrane gas, visible clot', 'Clot in the pump head', 'DIC or a new venous thrombosis', 'Bleeding into a closed space'],
      down: null, then: 'Read it with fibrinogen and platelets. All three moving together (D-dimer up, the other two down) is consumption; the circuit is the first suspect and sepsis the second.' },
    { id: 'fib', g: 'clot', name: 'Fibrinogen', often: 'Daily; more often when bleeding',
      range: 'Keep above about 100 mg/dL; above 150 with bleeding and above 200 with severe haemorrhage.',
      why: 'The substrate of every clot. It is consumed by a clotting circuit and by DIC, and a low level turns oozing into bleeding.',
      conf: ['It is an acute-phase protein: inflammation raises it, so a normal level in a septic patient may already be a fall', 'High levels shorten the aPTT and make heparin look less effective', 'Direct thrombin inhibitors can make the usual assay read falsely low'],
      up: ['Inflammation'], down: ['Consumption in the membrane or pump', 'DIC', 'Dilution and massive transfusion', 'Liver failure', 'Fibrinolysis'], then: 'A fall beside a rising D-dimer points at the circuit. Replace when bleeding or below the unit’s threshold.' },
    { id: 'plt', g: 'clot', name: 'Platelets', often: 'Every 6–24 hours; more often when bleeding',
      range: 'Transfuse below 50 ×10⁹/L when bleeding. Without bleeding the threshold varies by unit (often 50, sometimes lower).',
      why: 'The circuit consumes platelets and damages the ones that stay: shear strips their receptors and breaks up von Willebrand factor, so a patient can bleed with a normal count.',
      conf: ['Sepsis; DIC', 'Drugs: linezolid, beta-lactams, valproate, heparin', 'Dilution; another device in the circulation', 'A new circuit: the count falls over the first days and then settles'],
      up: null, down: ['Consumption by the circuit, faster with a clotting membrane', 'Heparin-induced thrombocytopenia: a fall of more than half, typically 5–10 days into heparin, or new clot in the circuit or the patient', 'Sepsis, drugs, bleeding'],
      then: 'For suspected HIT: stop every source of heparin, switch to a direct thrombin inhibitor, send the antibody test and avoid platelets unless bleeding.' },
    { id: 'axa', g: 'clot', name: 'Anti-Xa (heparin level)', often: 'Every 6 hours until stable, then once or twice a day',
      range: '0.3–0.7 IU/mL is the usual range for heparin. Many centres use 0.3–0.5 on VV, and low-dose protocols go lower still.',
      why: 'It measures heparin’s effect directly, without the other things that move the aPTT, and it follows the dose best.',
      conf: ['Reads falsely LOW with haemolysis (free haemoglobin above 50 mg/dL), bilirubin above about 6 mg/dL and triglycerides above about 500 mg/dL', 'Assays that add antithrombin report a heparin effect the patient may not have', 'A sample drawn through a heparinised line reads high', 'A recent oral anti-Xa drug or enoxaparin reads as heparin'],
      up: ['Dose too high for the patient’s clearance', 'Contaminated sample'], down: ['Interference (above)', 'Heparin resistance: low antithrombin, or acute-phase proteins binding the heparin'],
      then: 'When it disagrees with the aPTT, a high aPTT with an in-range anti-Xa is a coagulopathy on top of heparin, not a reason for less heparin alone.' },
    { id: 'aptt', g: 'clot', name: 'aPTT', often: 'With the anti-Xa, or instead of it',
      range: 'Unit-specific: commonly 1.5–2.5 times baseline, about 60–80 s; 40–55 s in the low-dose VV protocols. Above about 75 s bleeding becomes more likely.',
      why: 'It reflects the whole intrinsic pathway, so it tracks the bleeding risk better than the heparin dose.',
      conf: ['Prolonged without heparin by factor deficiency (liver, DIC, dilution), a lupus anticoagulant and factor XII deficiency', 'Shortened by the high factor VIII and fibrinogen of inflammation, which hides heparin’s effect', 'Reagents and analysers differ: ranges do not transfer between hospitals', 'It is also the monitor for bivalirudin and argatroban'],
      up: ['More heparin effect', 'Consumption or dilution of factors', 'Liver failure'], down: ['Inflammation', 'Heparin resistance'], then: 'Read it beside the anti-Xa and the fibrinogen.' },
    { id: 'act', g: 'clot', name: 'ACT', often: 'At the bedside at cannulation and when the laboratory is slow',
      range: 'About 180–220 s on ECMO, device-specific.',
      why: 'A whole-blood clotting time in minutes at the bedside. It was built for the heparin doses of bypass and follows the lower doses of ECMO poorly.',
      conf: ['Platelet count and function, fibrinogen', 'Haemodilution and hypothermia', 'The device and cartridge used'],
      up: ['Heparin', 'Thrombocytopenia, low fibrinogen, cold, dilution'], down: null, then: 'Good for a quick check; set the infusion by the anti-Xa or aPTT.' },
    { id: 'at', g: 'clot', name: 'Antithrombin', often: 'When the heparin dose keeps climbing with a low anti-Xa',
      range: 'Reference about 80–120% activity; often lower on ECMO.',
      why: 'Heparin works only through antithrombin. A low level is one cause of heparin resistance.',
      conf: ['Consumed by the circuit and by heparin itself', 'Liver dysfunction, dilution, protein loss'],
      up: null, down: ['Consumption, liver failure, dilution'], then: 'Replacing it is debated and its benefit is unproven. Follow the unit’s policy, or change to a direct thrombin inhibitor.' },
    { id: 'gas', g: 'mem', name: 'Pre- and post-membrane gases', often: 'Daily, and whenever oxygenation or CO2 clearance changes',
      range: 'On FdO2 1.0 the post-membrane PO2 should exceed 300 mm Hg; below 200 the membrane is failing. PCO2 should fall by 10 mm Hg or more across it.',
      why: 'The only direct test of the membrane’s gas transfer. With the flow and the haemoglobin they give the oxygen transfer in mL/min.',
      conf: ['A sample taken on an FdO2 below 1.0 cannot be compared', 'A disconnected or kinked gas line looks exactly like a dead membrane', 'Water condensing in the gas phase cuts CO2 clearance and clears with a brief rise in sweep', 'A low sweep gives a small CO2 difference by design'],
      up: null, down: ['Clot covering the fibres', 'Plasma leak or water in the gas phase', 'A gas supply problem'], then: 'Set FdO2 1.0 for a few minutes before the sample. Read the result with ΔP ÷ flow and the D-dimer.' },
    { id: 'lact', g: 'perf', name: 'Lactate', often: 'Every 2–6 hours at first, then daily',
      range: 'Below 2 mmol/L and falling.',
      why: 'The summary of whether delivery meets demand. On VA, a lactate that does not clear over the first day is a poor sign.',
      conf: ['Epinephrine and other beta-agonists raise it without ischaemia', 'Liver failure slows its clearance', 'Metformin, linezolid, propofol infusion syndrome, thiamine deficiency', 'Seizures and shivering', 'One ischaemic region (a leg, the gut) raises it with a normal global delivery'],
      up: ['VA: flow or pressure too low for the patient; a low venous saturation agrees', 'The cannulated leg, the gut', 'Upper-body hypoxaemia on peripheral VA', 'VV: shock of any cause, right ventricular failure, severe hypoxaemia with anaemia', 'Sepsis'],
      down: null, then: 'Look at the leg and the belly before turning the pump up.' },
    { id: 'svo2', g: 'perf', name: 'Venous (pre-membrane) saturation', often: 'Continuous on consoles with a venous sensor; otherwise with each gas',
      range: 'VV above 60%; VA above 65–70%.',
      why: 'On VA it is the mixed venous saturation: the balance of delivery and consumption. On VV it does a second job as the recirculation alarm.',
      conf: ['VV recirculation makes it read high: above 75–80% with a falling arterial saturation', 'An in-line sensor drifts: calibrate it against a co-oximetry sample', 'Sepsis and a patient who cannot extract give a high value with poor perfusion', 'Where the drainage holes sit decides whose blood it is'],
      up: ['Recirculation (VV)', 'Low extraction: sepsis, deep sedation, cooling', 'Recovery'], down: ['Low delivery: output or flow, haemoglobin, arterial saturation', 'High demand: fever, shivering, agitation, seizures'], then: 'With the arterial saturation it gives DO2 : VO2 at the bedside: SaO2 ÷ (SaO2 − SvO2).' },
    { id: 'hb', g: 'perf', name: 'Haemoglobin', often: 'Every 6–12 hours early, then daily; again with any bleeding',
      range: 'Transfuse below 7 g/dL in most patients; 8 with active myocardial ischaemia.',
      why: 'Content is haemoglobin times saturation: on VV with a fixed flow it is one of the few ways to raise delivery. It is also the bleeding alarm.',
      conf: ['Dilution after fluid or a circuit change', 'In-line sensors estimate it and need calibrating'],
      up: null, down: ['Bleeding: cannula sites, chest, retroperitoneum, gut, airway, head', 'Haemolysis', 'Blood sampling and circuit changes'], then: 'A falling haemoglobin with no visible bleeding earns imaging, not only a transfusion.' },
    { id: 'tg', g: 'other', name: 'Triglycerides', often: 'Every few days on propofol or intravenous lipid',
      range: 'Above about 500 mg/dL the anti-Xa is unreliable; many units change the sedative at that level.',
      why: 'Lipid can deposit in the membrane lung, and lipaemia makes the anti-Xa read low.',
      conf: ['Propofol dose, parenteral lipid', 'Pancreatitis, sepsis'], up: ['Propofol or lipid load'], down: null, then: 'Change the sedative or the lipid before it costs a membrane.' },
    { id: 'renal', g: 'other', name: 'Creatinine, potassium and the urine', often: 'Daily; the urine every hour',
      range: 'Trend.',
      why: 'Kidney injury is common on ECMO, and pigment from haemolysis is one of its causes: dark or pink urine that is positive for blood with no red cells on microscopy is haemoglobinuria.',
      conf: ['Shock, nephrotoxic drugs, contrast', 'Potassium also rises with haemolysis in the tube'], up: ['Low perfusion', 'Haemolysis', 'Drugs'], down: null, then: 'Check the free haemoglobin when the urine changes colour.' },
    { id: 'infl', g: 'other', name: 'Cultures and inflammatory markers', often: 'Low threshold',
      range: 'CRP and procalcitonin are raised by the circuit itself and are not specific.',
      why: 'The heat exchanger sets the blood temperature, so fever is hidden. Infection shows as rising vasopressor needs, a changing white count, new secretions or a falling platelet count.',
      conf: ['The circuit and recent surgery raise the markers', 'Steroids blunt them'], up: ['Infection', 'The circuit'], down: null, then: 'Culture on suspicion, not on temperature.' },
    { id: 'drug', g: 'other', name: 'Drug levels', often: 'Whenever a level is available',
      range: 'As for the drug.',
      why: 'The circuit adsorbs fat-soluble and protein-bound drugs and adds volume, so sedatives and some antimicrobials run low early in a run and the doses that work are larger than usual.',
      conf: ['A new circuit adsorbs again', 'Kidney and liver function change during the run'], up: null, down: ['Sequestration in a new circuit', 'A larger volume of distribution'], then: 'Dose to effect or to a level, and expect a change after a circuit exchange.' }
  ];
  /* which combination points where: the row is read across */
  const LAB_PATTERNS = { head: ['Pattern', 'Think of', 'Look at'], rows: [
    ['Free haemoglobin and LDH rising, pressures normal', 'Clot in the pump head', 'The pump: noise, vibration, visible clot'],
    ['Free haemoglobin rising with a drainage pressure past −100', 'Suction: the pump is outrunning the vein', 'Volume, cannula position, speed'],
    ['D-dimer rising, fibrinogen and platelets falling, ΔP ÷ flow rising', 'A clotting membrane lung', 'Post-membrane gas on FdO2 1.0; the membrane with a torch'],
    ['D-dimer rising, fibrinogen and platelets falling, circuit unchanged', 'DIC, usually sepsis', 'Cultures, the PT, the patient'],
    ['Platelets halved 5–10 days into heparin, with or without new clot', 'Heparin-induced thrombocytopenia', 'Stop heparin, antibody test, a direct thrombin inhibitor'],
    ['Heparin dose climbing, anti-Xa stays low', 'Interference (haemolysis, bilirubin, lipid) or low antithrombin', 'Free haemoglobin, bilirubin, triglycerides, antithrombin'],
    ['aPTT long, anti-Xa in range', 'A coagulopathy on top of heparin', 'Fibrinogen, PT, liver, a lupus anticoagulant'],
    ['Lactate rising on VA with good flow and venous saturation', 'One ischaemic region', 'The cannulated leg, the gut']] };

  /* ================================================================== the console ================================================================== */
  /* the values a pump console shows in one form or another: what, where, usual, what a change means, what to do first */
  const CVALS = {
    flow: { l: 'Flow', u: 'L/min', what: 'Blood moving through the circuit, measured by an ultrasonic sensor clipped on the tubing. On a centrifugal pump you do not set it: it is what the speed produces against what the drainage gives and the return resists.',
      usual: 'Adults: VV about 3–6 L/min (60–80 mL/kg/min), VA about 3–5.', up: 'At the same speed: less resistance. Volume given, vasodilation on VA, a kink released.', down: 'At the same speed: less to pull on (drainage) or more to push against (membrane, return limb, blood pressure on VA). Rarely the pump or the sensor.',
      first: 'Read the three pressures: they say which side the problem is on.' },
    rpm: { l: 'Speed', u: 'rpm', what: 'How fast the impeller turns. It is the one number here that you set.',
      usual: 'It depends on the pump and the cannulae: often 2,500–4,000 rpm in an adult on the common consoles.', up: 'More speed gives more flow only while the drainage keeps up. Past that point it gives more suction, chatter and haemolysis.', down: 'Turned down on purpose, or by the console holding a pressure or flow limit. Zero is a stopped pump.',
      first: 'If the flow did not follow the last increase, take the increase back.' },
    pven: { l: 'P ven', u: 'mm Hg', what: 'Pressure in the drainage line before the pump. It is negative: the pump is pulling.',
      usual: '−20 to −80 mm Hg. Keep it less negative than −100.', up: 'Less negative with a fall in flow: the pump is pulling less. Look downstream, or at the pump.', down: 'More negative: the pump wants more than the vein gives. Low volume, a cough or a turn, a kinked or displaced cannula, pressure in the chest or abdomen, too much speed.',
      first: 'Turn the speed down until the flow steadies, then look for the cause.' },
    pint: { l: 'P int', u: 'mm Hg', what: 'Pressure between the pump and the membrane: the highest pressure in the circuit.',
      usual: '100–250 mm Hg. Keep it below 300.', up: 'More flow, or more resistance after the pump: the membrane (ΔP rises too) or the return limb (P art rises with it).', down: 'Less flow.',
      first: 'Look at ΔP and P art to see which it is.' },
    part: { l: 'P art', u: 'mm Hg', what: 'Pressure after the membrane, in the line going back to the patient. It is the resistance of the return cannula plus the pressure in the vessel it sits in.',
      usual: 'Below 300 mm Hg; haemolysis becomes a risk above about 250.', up: 'A kinked, clotted, displaced or undersized return cannula. On VA, a high blood pressure. On VV, a tension pneumothorax or tamponade.', down: 'Less flow; a membrane that is taking the pressure instead (ΔP up).',
      first: 'Walk the return line from the membrane to the skin.' },
    dp: { l: 'ΔP', u: 'mm Hg', what: 'P int minus P art: the pressure lost across the membrane lung, which is to say its resistance to blood.',
      usual: '10–40 mm Hg at 4–5 L/min. It rises with flow, so compare at the same flow or follow ΔP ÷ flow.', up: 'Clot in the fibres. Above 60 or climbing at the same flow is a warning; above 100 the membrane is obstructed.', down: 'Less flow. A negative value is a transducer problem.',
      first: 'Compare with yesterday at this flow, look at the membrane with a torch, send the post-membrane gas.' },
    svo2: { l: 'SvO2', u: '%', what: 'Oxygen saturation of the blood in the drainage line, read through the tubing by an optical sensor.',
      usual: 'VV above 60%. VA above 65–70%.', up: 'VV: recirculation if the patient’s saturation is falling at the same time (above 75–80% is the flag). Either mode: a patient who is extracting less.', down: 'Delivery is short of demand: flow or output, haemoglobin, arterial saturation, or fever, shivering and agitation.',
      first: 'Compare with the arterial saturation; calibrate the sensor against a co-oximetry sample when it surprises you.' },
    hb: { l: 'Hb', u: 'g/dL', what: 'Haemoglobin (and haematocrit) estimated optically by the same sensor as the venous saturation.',
      usual: 'Above 7 g/dL in most patients.', up: 'Transfusion, fluid removal.', down: 'Bleeding, haemolysis, dilution.', first: 'It is a trend monitor: confirm any change with a laboratory value.' },
    tven: { l: 'T ven', u: '°C', what: 'Temperature of the blood leaving the patient.',
      usual: 'The patient’s core temperature.', up: 'A fever that the heater-cooler is partly hiding.', down: 'Heat loss from the circuit, or active cooling.', first: 'Look for infection without waiting for a fever.' },
    tart: { l: 'T art', u: '°C', what: 'Temperature of the blood returning to the patient, after the heat exchanger in the membrane housing.',
      usual: 'What the heater-cooler is set to, usually 36–37 °C.', up: 'Heater set high or faulty.', down: 'Heater off, disconnected or its water low.', first: 'Check the heater-cooler’s setting and hoses.' },
    sweep: { l: 'Sweep', u: 'L/min', what: 'Gas flowing through the fibres of the membrane. It is set on the gas blender and flowmeter beside the pump, not on the pump console. It is the carbon dioxide dial.',
      usual: '1–9 L/min; often started near half the blood flow.', up: 'Turned up for a high PaCO2.', down: 'Turned down for a low PaCO2, or during weaning. Zero is a sweep-off trial.', first: 'New sweep ≈ sweep × PaCO2 ÷ target PaCO2, reached in steps with a gas after each.' },
    fdo2: { l: 'FdO2', u: '', what: 'Fraction of oxygen in the sweep gas, set on the blender. It decides the post-membrane PO2.',
      usual: '1.0 on VV. Weaned on VA to keep the arterial PO2 below 300.', up: 'Raised for hypoxaemia.', down: 'Weaned as the lungs recover.', first: 'A sudden desaturation: check the oxygen hose, the blender and the gas line before the membrane.' }
  };
  const CTILES = ['flow', 'rpm', 'pven', 'pint', 'part', 'dp', 'svo2', 'hb', 'tven', 'tart'];
  /* what each console shows: own = measured by the console or its disposable, opt = an optional or user-placed channel, ext = read somewhere else, unk = not confirmed for this guide */
  const CONSOLES = [
    { id: 'generic', name: 'Generic', maker: '', line: 'The anatomical names. Use these when you write a note: the labels change from console to console and the sites do not.',
      has: { flow: ['own', 'Flow'], rpm: ['own', 'Speed'], pven: ['own', 'Drainage (P ven)'], pint: ['own', 'Pre-membrane (P int)'], part: ['own', 'Post-membrane (P art)'], dp: ['own', 'ΔP'], svo2: ['own', 'SvO2'], hb: ['own', 'Hb'], tven: ['own', 'T ven'], tart: ['own', 'T art'] } },
    { id: 'cardiohelp', name: 'Cardiohelp', maker: 'Getinge (Maquet)', line: 'Pump, membrane and sensors in one disposable. With the HLS Set Advanced, sensors built into the set supply the pressures, the temperatures and the venous saturation, haemoglobin and haematocrit, so the console shows every tile here without extra transducers. Battery at least 90 minutes.',
      has: { flow: ['own', 'Flow (lpm)'], rpm: ['own', 'rpm'], pven: ['own', 'pVen'], pint: ['own', 'pInt'], part: ['own', 'pArt'], dp: ['own', 'Δp'], svo2: ['own', 'SvO2'], hb: ['own', 'Hb / Hct'], tven: ['own', 'TVen'], tart: ['own', 'TArt'] } },
    { id: 'rotaflow', name: 'Rotaflow', maker: 'Getinge (Maquet)', line: 'A pump console: speed and flow, with a combined flow and bubble sensor on the line. Pressures, saturations and temperatures come from separate transducers and monitors chosen by the unit. A newer Rotaflow II has a different interface: check which one you have.',
      has: { flow: ['own', 'LPM'], rpm: ['own', 'RPM'], pven: ['ext', ''], pint: ['ext', ''], part: ['ext', ''], dp: ['ext', ''], svo2: ['ext', ''], hb: ['ext', ''], tven: ['ext', ''], tart: ['ext', ''] } },
    { id: 'centrimag', name: 'CentriMag', maker: 'Abbott', line: 'A magnetically levitated pump with flow from an ultrasonic probe and the speed. Two pressure channels, P1 and P2, are optional and switched off until the unit turns them on; where each transducer sits is the unit’s choice, so ask which site P1 and P2 are here. ΔP appears only if the two straddle the membrane.',
      has: { flow: ['own', 'Flow (LPM)'], rpm: ['own', 'Speed (RPM)'], pven: ['opt', 'P1 or P2'], pint: ['opt', 'P1 or P2'], part: ['opt', 'P1 or P2'], dp: ['ext', ''], svo2: ['ext', ''], hb: ['ext', ''], tven: ['ext', ''], tart: ['ext', ''] } },
    { id: 'novalung', name: 'Novalung', maker: 'Fresenius (Xenios)', line: 'Numbers its pressures along the blood path: p1 before the pump, p2 before the membrane, p3 after it, with ΔP between p2 and p3. The pressure sensors are built into the kit. The console can hold back the speed to respect a p1 limit.',
      has: { flow: ['own', 'Flow'], rpm: ['own', 'Speed'], pven: ['own', 'p1'], pint: ['own', 'p2'], part: ['own', 'p3'], dp: ['own', 'Δp'], svo2: ['unk', ''], hb: ['unk', ''], tven: ['unk', ''], tart: ['unk', ''] } },
    { id: 'bioconsole', name: 'Bio-Console 560', maker: 'Medtronic', line: 'A speed controller with flow from a clip-on transducer and two pressure channels (Pressure 1 and Pressure 2) with their own alarm limits, placed where the unit chooses. Medtronic’s newer ECMO system reads sensors built into its oxygenator instead; this entry is the 560.',
      has: { flow: ['own', 'Flow (L/min)'], rpm: ['own', 'RPM'], pven: ['opt', 'Pressure 1 or 2'], pint: ['opt', 'Pressure 1 or 2'], part: ['opt', 'Pressure 1 or 2'], dp: ['ext', ''], svo2: ['ext', ''], hb: ['ext', ''], tven: ['ext', ''], tart: ['ext', ''] } },
    { id: 'lifesparc', name: 'LifeSparc', maker: 'LivaNova', line: 'A compact controller: speed (2,000–7,500 rpm) and flow from an ultrasonic sensor that needs gel on the tubing, with alarms for low flow, a stopped pump and the batteries. No pressure display was found for it in the sources used here: expect pressures and saturations from separate monitors, and check your unit’s set-up.',
      has: { flow: ['own', 'Flow (LPM)'], rpm: ['own', 'RPM'], pven: ['unk', ''], pint: ['unk', ''], part: ['unk', ''], dp: ['unk', ''], svo2: ['ext', ''], hb: ['ext', ''], tven: ['ext', ''], tart: ['ext', ''] } }
  ];
  /* what the tiles do in the common troubles: illustrative numbers, one mechanism each */
  const CSCEN = [
    { id: 'stable', name: 'A quiet run', alarm: '', v: { flow: 4.2, rpm: 3100, pven: -55, pint: 205, part: 180, dp: 25, svo2: 68, hb: 9.4, tven: 36.8, tart: 37.0, sweep: 3.5, fdo2: 1.0 }, hot: [],
      say: 'Every value in its usual range. This is the picture to hold in mind: suction before the pump, the highest pressure just after it, a small loss across the membrane.' },
    { id: 'drain', name: 'Drainage insufficiency', alarm: 'Venous pressure low', v: { flow: 2.9, rpm: 3100, pven: -128, pint: 148, part: 131, dp: 17, svo2: 61, hb: 9.4, tven: 36.8, tart: 37.0, sweep: 3.5, fdo2: 1.0 }, hot: ['pven', 'flow'],
      say: 'Same speed, less flow, and the drainage pressure has gone past −100: the pump is pulling on a vein that has nothing more to give. The lines shake. Turn the speed down, then find out why: volume, position, a cough, the chest, the abdomen.' },
    { id: 'membrane', name: 'A clotting membrane', alarm: 'ΔP high', v: { flow: 3.7, rpm: 3100, pven: -48, pint: 262, part: 168, dp: 94, svo2: 66, hb: 9.2, tven: 36.8, tart: 37.0, sweep: 5.5, fdo2: 1.0 }, hot: ['dp', 'pint', 'flow'],
      say: 'The pre-membrane pressure is up and the post-membrane pressure is not: the resistance is between them. ΔP has gone from 25 to 94 at a lower flow, and the sweep has been creeping up to hold the PaCO2. Post-membrane gas, D-dimer, and a call to the ECMO team.' },
    { id: 'return', name: 'A kinked return', alarm: 'Arterial pressure high', v: { flow: 3.1, rpm: 3100, pven: -41, pint: 338, part: 316, dp: 22, svo2: 64, hb: 9.4, tven: 36.8, tart: 37.0, sweep: 3.5, fdo2: 1.0 }, hot: ['part', 'pint', 'flow'],
      say: 'Both pressures after the pump are high and ΔP is normal: the membrane is fine and the obstruction is beyond it. Walk the return line to the skin. On VA the same picture comes from a high blood pressure.' },
    { id: 'recirc', name: 'Recirculation (VV)', alarm: '', v: { flow: 4.9, rpm: 3500, pven: -72, pint: 246, part: 214, dp: 32, svo2: 87, hb: 9.4, tven: 36.8, tart: 37.0, sweep: 3.5, fdo2: 1.0 }, hot: ['svo2'],
      say: 'No alarm. The venous saturation reads 87% while the patient’s SpO2 is 82%: oxygenated blood from the return cannula is being drawn straight back into the drainage cannula. More flow makes it worse. Check the cannula positions.' },
    { id: 'stop', name: 'Pump stopped', alarm: 'Pump stopped. Low flow', v: { flow: 0, rpm: 0, pven: 4, pint: 12, part: 14, dp: -2, svo2: 55, hb: 9.4, tven: 36.5, tart: 36.2, sweep: 3.5, fdo2: 1.0 }, hot: ['flow', 'rpm'],
      say: 'No speed and no flow. Clamp the return line (on VA blood runs backwards through a stopped centrifugal pump), ventilate and support the patient as if off ECMO, call for help and use the hand crank. Never restart a pump that has air in it.' }
  ];
  function consoleOf(id) { return CONSOLES.filter(c => c.id === id)[0] || CONSOLES[0]; }

  /* ================================================================== the equations, written once ================================================================== */
  const EQS = [
    { id: 'cao2', name: 'Oxygen content of arterial blood', f: 'CaO_2 = (1.34 × Hb × SaO_2) + (0.003 × PaO_2)', unit: 'mL O2 per dL',
      where: [['Hb', 'haemoglobin, g/dL'], ['SaO_2', 'arterial saturation, as a fraction'], ['PaO_2', 'arterial PO2, mm Hg']],
      read: 'Nearly all of it is the haemoglobin term. At Hb 10 and a saturation of 0.90 the content is about 12 mL/dL, of which the dissolved oxygen is 0.2. Going from Hb 7 to 10 adds three times what going from 88% to 100% saturation does.' },
    { id: 'do2', name: 'Oxygen delivery', f: 'DO_2 = CO × CaO_2 × 10', unit: 'mL/min',
      where: [['CO', 'cardiac output, L/min'], ['CaO_2', 'arterial content, mL/dL']],
      read: 'About 1,000 mL/min in health. On VV the circuit raises the content and leaves the output alone; on VA it supplies the flow as well.' },
    { id: 'vo2', name: 'Oxygen consumption', f: 'VO_2 = CO × (CaO_2 − CvO_2) × 10', unit: 'mL/min',
      where: [['CvO_2', 'mixed venous content, from the venous saturation']],
      read: 'About 200–250 mL/min at rest (3–4 mL/kg/min). Fever, shivering, agitation and seizures raise it; sedation, paralysis and cooling lower it.' },
    { id: 'ratio', name: 'Delivery against consumption', f: '{DO_2}/{VO_2} ≈ {SaO_2}/{SaO_2 − SvO_2}', unit: 'a ratio',
      where: [['SvO_2', 'venous saturation; on a circuit, the pre-membrane saturation']],
      read: 'The bedside version needs only two saturations. Aim for 3 or more. Below 2 the tissues are supply-dependent and the lactate rises. On VV, recirculation raises the measured SvO2 and flatters the ratio.' },
    { id: 'xfer', name: 'Oxygen transfer by the membrane', f: 'V_{O2} = Q × (C_{post} − C_{pre}) × 10 ≈ 13.4 × Q × Hb × (S_{post} − S_{pre})', unit: 'mL/min',
      where: [['Q', 'circuit blood flow, L/min'], ['C_{post}, C_{pre}', 'oxygen content after and before the membrane'], ['S_{post}, S_{pre}', 'saturations after and before, as fractions']],
      read: 'At 4 L/min, Hb 10 and saturations of 1.00 and 0.70 the haemoglobin carries away about 160 mL/min, and the oxygen dissolved at a post-membrane PO2 of 400 adds some 40 more. Transfer is largest when the drainage blood is dark: a pre-membrane saturation of 85% means recirculation, or a patient who is extracting little. Below 100–150 mL/min at full flow the membrane is failing.' },
    { id: 'qeff', name: 'Effective flow', f: 'Q_{eff} = Q × (1 − R)', unit: 'L/min',
      where: [['R', 'recirculation fraction, 0 to 1']],
      read: 'Only the blood that reaches the patient counts. A flow of 5 L/min with 30% recirculation supports the patient like 3.5.' },
    { id: 'recirc', name: 'Recirculation fraction', f: 'R ≈ {S_{pre} − S_v}/{S_{post} − S_v}', unit: 'a fraction',
      where: [['S_v', 'the true mixed venous saturation, away from the cannulae']],
      read: 'The true venous saturation is rarely to hand. In practice: a drainage saturation above 75–80% with a falling SpO2, bright blood in the drainage line, and an SpO2 that rises when the flow is turned down.' },
    { id: 'sao2', name: 'Arterial saturation on VV', f: 'SaO_2 ≈ {(Q_{eff} × S_{post}) + ((CO − Q_{eff}) × S_v)}/{CO}', unit: 'a fraction',
      where: [['CO − Q_{eff}', 'the venous return that bypassed the circuit']],
      read: 'A weighted average, before whatever the native lung adds. It falls when the cardiac output rises with the circuit unchanged, which is why sepsis and agitation desaturate a patient on VV.' },
    { id: 'sweep', name: 'Changing the sweep', f: '"new sweep" ≈ "sweep" × {PaCO_2}/{"target" PaCO_2}', unit: 'L/min',
      where: [['PaCO_2', 'the current arterial value, mm Hg']],
      read: 'A direction, not a setting: move 0.5–1 L/min at a time and repeat the gas in 30–60 minutes. Bring a long-standing high PaCO2 down slowly.' },
    { id: 'res', name: 'Resistance of the membrane', f: '"resistance" = {ΔP}/{Q} = {P_{pre} − P_{post}}/{Q}', unit: 'mm Hg per L/min',
      where: [['P_{pre}, P_{post}', 'pressures before and after the membrane, mm Hg']],
      read: 'ΔP rises and falls with the flow; the quotient does not. A quotient that climbs from one day to the next is clot in the fibres, whatever the flow.' }
  ];

  /* ================================================================== the pages ================================================================== */
  T.ecmo_check = { title: 'Bedside check: your numbers, read back', kicker: 'Enter what you have; get the derived values and what to look at first', blocks: [
    { p: 'Standing at the pump with a console full of numbers and a gas in your hand, the question is which of them matters. Enter whatever you have, in any order. The check works out the values the console does not show (ΔP and its quotient, flow per kilogram, oxygen content, DO2 : VO2, the membrane’s oxygen transfer, a sweep to aim for) and lists what is outside the usual range, most urgent first, with what to check and what to do.' },
    { widget: 'ecmocheck' },
    { h: 'How it reads the numbers', ul: [
      'The three pressures localise a problem. A more negative drainage pressure is before the pump; a higher ΔP is the membrane; a higher post-membrane pressure with a normal ΔP is the return limb or, on VA, the blood pressure.',
      'The membrane is judged on FdO2 1.0: a post-membrane PO2 above 300 mm Hg is healthy, below 200 is failing, and a PCO2 that falls less than 10 mm Hg across it is poor CO2 transfer.',
      'Oxygenation on VV is ranked by cause: the membrane, recirculation (a drainage saturation of 75% or more), a circuit flow below 60% of the cardiac output, demand, haemoglobin.',
      'Two or more membrane signs together (ΔP, post-membrane gas, CO2 transfer, a climbing D-dimer, a low oxygen transfer) are reported as one finding at the top.',
      'Nothing typed here is stored or sent anywhere: it is gone when the page is closed.'] },
    { note: 'A teaching aid. Thresholds are those taught on the other ECMO pages and differ between units; it does not replace the ECMO specialist, the perfusionist or your unit’s protocol.' },
    { go: [['ecmo_console', 'The console, value by value'], ['ecmo_labs', 'Labs to trend'], ['ecmo_circuit', 'The circuit']] },
    { src: ['ELSO Red Book, 6th ed. (2022), and Tonna JE, et al. ELSO adult VV guideline. ASAIO J 2021;67:601–10.', 'Lorusso R, et al. ELSO interim guidelines for VA ECMO in adult cardiac patients. ASAIO J 2021;67:827–44.', 'Gajkowski EF, et al. ELSO guidelines for adult and pediatric ECMO circuits. ASAIO J 2022;68:133–52.', 'Farkas J. ECMO. The Internet Book of Critical Care (EMCrit), 2025.'] }
  ] };
  T.ecmo_labs = { title: 'Labs to trend, and what moves them', kicker: 'Why each is sent, what confounds it, what to think of when it climbs', blocks: [
    { p: 'A circuit is a foreign surface, a source of shear and a place for clot to form, and each of those leaves a trace in the blood before it shows on the console. The labs below are sent on a schedule for that reason. None of them is specific to the circuit: each has confounders in the patient, and the reading comes from the trend and from two or three of them moving together.' },
    { widget: 'ecmolabs' },
    { h: 'Reading them together', table: LAB_PATTERNS },
    { h: 'Three habits', ul: [
      'Trend in one laboratory and one unit. A D-dimer reported in FEU is about twice the same sample in DDU.',
      'Draw carefully. A haemolysed sample raises the free haemoglobin, the LDH and the potassium at once, and a sample through a heparinised line raises the anti-Xa.',
      'Read the labs with the console: ΔP ÷ flow for the membrane, the drainage pressure for haemolysis, the venous saturation for the lactate.'] },
    { note: 'Schedules and thresholds differ between units. The ranges here are those of the ELSO Red Book and guidelines as taught on the other ECMO pages.' },
    { go: [['ecmo_check', 'Bedside check'], ['ecmo_daily', 'Daily management'], ['ecmo_complications', 'Complications']] },
    { src: ['McMichael ABV, et al. 2021 ELSO adult and pediatric anticoagulation guidelines. ASAIO J 2022;68:303–10.', 'Lubnow M, et al. Technical complications during veno-venous ECMO and their relevance predicting a system-exchange. PLoS One 2014;9:e112316.', 'Lubnow M, et al. D-dimers as an early marker for oxygenator exchange in ECMO. J Crit Care 2014;29:473.e1–5.', 'Basken R, et al. Predictors of oxygenator exchange in patients receiving ECMO. J Extra Corpor Technol 2019;51:61–6.', 'Omar HR, et al. Plasma free hemoglobin is an independent predictor of mortality among patients on ECMO support. PLoS One 2015;10:e0124034.', 'Chlebowski MM, et al. Clinical controversies in anticoagulation monitoring and antithrombin supplementation for ECMO. Crit Care 2020;24:19.', 'Farkas J. ECMO. The Internet Book of Critical Care (EMCrit), 2025.'] }
  ] };
  T.ecmo_console = { title: 'The console, value by value', kicker: 'Tap any number for what it is, its range, and what a change means', blocks: [
    { p: 'Every ECMO console answers the same questions: how fast is the pump turning, how much blood is moving, and what are the pressures before the pump, before the membrane and after it. The consoles differ in what they call those numbers and in how many of them they measure themselves. The panel below is a teaching layout, not a picture of any one machine: tap a value for its meaning, pick your console to see its own labels and which values it shows, and pick a trouble to watch the numbers move.' },
    { widget: 'ecmoconsole' },
    { h: 'The same site, three names', table: { head: ['Site', 'Also called', 'Sign and usual range'], rows: [
      ['Before the pump', 'P ven, P1, drainage, inlet, venous', 'Negative: −20 to −80 mm Hg; keep less negative than −100'],
      ['Between pump and membrane', 'P int, P2, pre-membrane, pre-oxygenator, internal', 'Positive: 100–250 mm Hg; below 300'],
      ['After the membrane', 'P art, P3, post-membrane, return, arterial', 'Positive: below 300 mm Hg'],
      ['Across the membrane', 'ΔP, delta P, transmembrane pressure', '10–40 mm Hg at 4–5 L/min; follow ΔP ÷ flow']] } },
    { h: 'Before you trust a number', ul: [
      'Pressures need a zero and a level like any transducer, and the name on the screen says nothing about where someone placed it. On consoles with user-placed channels, find out which site each one is.',
      'Flow sensors read through the tubing wall: a sensor that has slipped or lost its coupling reads low or not at all while the patient is unchanged.',
      'In-line saturation and haemoglobin are estimates. Calibrate them against a co-oximetry sample at the start of a shift and whenever they surprise you.',
      'Sweep and FdO2 are not on the pump console. They are set on the blender and flowmeter, and a gas line that has come off gives no console alarm.',
      'Know three things on your own console before you need them: where the battery level is, how to silence and read an alarm, and where the hand crank lives.'] },
    { note: 'Console descriptions come from the manufacturers’ published instructions and brochures and say only what could be confirmed there; your unit’s set-up decides what is actually connected. This guide is not affiliated with any manufacturer.' },
    { go: [['ecmo_check', 'Bedside check'], ['ecmo_lab', 'Circuit lab'], ['ecmo_circuit', 'The circuit']] },
    { src: ['Getinge. Cardiohelp system and HLS Set Advanced: instructions for use and product information.', 'Getinge. Rotaflow and Rotaflow II: product information.', 'Abbott. CentriMag acute circulatory support system, 2nd generation primary console: operating manual.', 'Fresenius Medical Care (Xenios). Novalung system: product information.', 'Medtronic. Bio-Console 560 extracorporeal blood pumping console: operator and reference manual.', 'LivaNova. LifeSparc system: brochure and alarm guide.', 'Gajkowski EF, et al. ELSO guidelines for adult and pediatric ECMO circuits. ASAIO J 2022;68:133–52.', 'Farkas J. ECMO. The Internet Book of Critical Care (EMCrit), 2025.'] }
  ] };

  /* the area gains a group for the bedside, straight after the start */
  /* v8.30: the physiology is read before the bedside pages, so the group goes in after it */
  E.groups.splice(2, 0, { title: 'At the bedside', ids: ['ecmo_check', 'ecmo_console', 'ecmo_labs'] });
  const addGo = (id, links) => { const b = T[id].blocks, i = b.findIndex(x => x.src); b.splice(i < 0 ? b.length : i, 0, { go: links }); };
  addGo('ecmo_circuit', [['ecmo_console', 'The console, value by value'], ['ecmo_check', 'Bedside check']]);
  addGo('ecmo_daily', [['ecmo_labs', 'Labs to trend, and what moves them'], ['ecmo_check', 'Bedside check']]);

  E.bedside = bedside; E.bedsideText = bedsideText; E.CHECK_FIELDS = CHECK_FIELDS; E.CHECK_GROUPS = CHECK_GROUPS; E.CHECK_TICKS = CHECK_TICKS; E.CHECK_EX = CHECK_EX;
  E.LABS = LABS; E.LAB_GROUPS = LAB_GROUPS; E.LAB_PATTERNS = LAB_PATTERNS;
  E.CVALS = CVALS; E.CTILES = CTILES; E.CONSOLES = CONSOLES; E.CSCEN = CSCEN; E.consoleOf = consoleOf; E.EQS = EQS;
})(typeof window !== 'undefined' ? window : globalThis);
