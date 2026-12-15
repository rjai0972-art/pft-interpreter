/* ------------------------------------------------------------------ acid-base analysis (PFT_ACID). No DOM; node-testable.
   analyse(values) works a blood gas and a chemistry panel through the physiological method: internal consistency, the primary
   disorder, expected compensation (with the bicarbonate and pH an acute and a chronic respiratory disorder should give), the anion
   gap corrected for albumin, the delta-delta, the osmolar and urine gaps, the A–a gradient, and the causes each finding points to.
   Reference values: pH 7.40, PaCO2 40 mm Hg, bicarbonate 24 mEq/L, anion gap 12 mEq/L at an albumin of 4 g/dL. */
(function (root) {
  'use strict';
  const A = {};
  const num = (v) => { if (typeof v === 'number') return v; const x = parseFloat(String(v === undefined || v === null ? '' : v).trim().replace(',', '.')); return isFinite(x) ? x : NaN; };
  const f1 = (x) => (Math.round(x * 10) / 10).toFixed(1).replace(/\.0$/, ''), f2 = (x) => (Math.round(x * 100) / 100).toFixed(2), r1 = (x) => Math.round(x * 10) / 10;
  const HH = (hco3, pco2) => 6.1 + Math.log10(hco3 / (0.03 * pco2));
  const bicarb = (ph, pco2) => 0.03 * pco2 * Math.pow(10, ph - 6.1);
  A.HH = HH; A.bicarb = bicarb; A.num = num;
  A.N = { ph: 7.40, pco2: 40, hco3: 24, ag: 12, alb: 4 };

  /* [id, label, unit, min, max, placeholder, required] */
  A.FIELDS = [
    { g: 'gas', title: 'Blood gas', f: [['ph', 'pH', '', 6.5, 8, '7.31', 1], ['pco2', 'PaCO₂', 'mm Hg', 5, 200, '29', 1], ['hco3', 'Bicarbonate', 'mEq/L', 1, 60, '14']], hint: 'Leave the bicarbonate blank to use the one the gas implies.' },
    { g: 'chem', title: 'Chemistry', f: [['na', 'Sodium', 'mEq/L', 100, 190, '138'], ['cl', 'Chloride', 'mEq/L', 60, 150, '88'], ['alb', 'Albumin', 'g/dL', 0.5, 6, '4.0']], hint: 'Sodium and chloride open the anion gap; albumin corrects it.' },
    { g: 'clue', title: 'Clues to the cause', f: [['lac', 'Lactate', 'mmol/L', 0, 40, '1.8'], ['glu', 'Glucose', 'mg/dL', 20, 2000, '520'], ['bun', 'Urea nitrogen', 'mg/dL', 1, 300, '24'], ['mosm', 'Measured osmolality', 'mOsm/kg', 200, 500, ''], ['etoh', 'Ethanol', 'mg/dL', 0, 800, '']], hint: 'All optional. Each one moves a cause up or down the list.' },
    { g: 'urine', title: 'Urine', f: [['una', 'Sodium', 'mEq/L', 1, 300, ''], ['uk', 'Potassium', 'mEq/L', 1, 200, ''], ['ucl', 'Chloride', 'mEq/L', 1, 300, '']], hint: 'For a normal-gap acidosis (all three) or a metabolic alkalosis (chloride).' },
    { g: 'oxy', title: 'Oxygen', f: [['pao2', 'PaO₂', 'mm Hg', 20, 700, ''], ['fio2', 'FiO₂', '%', 21, 100, ''], ['age', 'Age', 'years', 16, 110, '']], hint: 'For the A–a gradient in a respiratory disorder.' }];

  A.NAMES = { hagma: 'High anion gap metabolic acidosis', nagma: 'Normal anion gap metabolic acidosis', macid: 'Metabolic acidosis', malk: 'Metabolic alkalosis', racid: 'Respiratory acidosis', ralk: 'Respiratory alkalosis' };

  /* expected bicarbonate and pH in a respiratory disorder, acute and chronic, and where the measured bicarbonate falls between them */
  A.resp = function (pco2, hco3) {
    const up = pco2 > 40, d = Math.abs(pco2 - 40), eA = up ? 24 + 0.1 * d : 24 - 0.2 * d, eC = up ? 24 + 0.35 * d : Math.max(12, 24 - 0.4 * d);
    const span = Math.abs(eC - eA), frac = span > 0 ? (up ? (hco3 - eA) / span : (eA - hco3) / span) : 0;
    const out = { up: up, d: d, hA: eA, hC: eC, phA: HH(eA, pco2), phC: HH(eC, pco2), sA: up ? 7.40 - 0.008 * d : 7.40 + 0.008 * d, sC: up ? 7.40 - 0.003 * d : 7.40 + 0.003 * d, span: span, frac: frac };
    /* beyond full chronic compensation, or short of even the acute response: a metabolic disorder as well */
    const over = up ? hco3 > eC + 3 : hco3 < eC - 3, under = up ? hco3 < eA - 2 : hco3 > eA + 2;
    out.add = over ? (up ? 'malk' : 'macid') : under ? (up ? 'macid' : 'malk') : null;
    out.time = out.add ? null : span < 3 ? 'either' : frac < 0.33 ? 'acute' : frac > 0.67 ? 'chronic' : 'between';
    return out;
  };

  A.analyse = function (raw) {
    const v = {}, need = []; raw = raw || {};
    for (const grp of A.FIELDS) for (const f of grp.f) { const s = raw[f[0]], blank = s === undefined || s === null || String(s).trim() === '', x = num(s);
      if (blank) { v[f[0]] = NaN; if (f[6]) need.push(f[1]); continue; }
      if (!isFinite(x)) return { error: f[1] + ': a number is needed' };
      if (x < f[3] || x > f[4]) return { error: f[1] + ' between ' + f[3] + ' and ' + f[4] + (f[2] ? ' ' + f[2] : '') };
      v[f[0]] = x; }
    if (need.length) return { need: need };
    const has = (k) => isFinite(v[k]), ph = v.ph, pc = v.pco2, hGas = bicarb(ph, pc), h = has('hco3') ? v.hco3 : r1(hGas);
    const o = { v: v, hco3: h, hco3gas: r1(hGas), steps: [], disorders: [], hints: [], causes: [] };
    const D = (id, role, from, name) => { if (!o.disorders.some(x => x.id === id)) o.disorders.push({ id: id, role: role, from: from, name: name || A.NAMES[id] }); };
    const drop = (id) => { o.disorders = o.disorders.filter(x => x.id !== id); };
    const hasD = (id) => o.disorders.some(x => x.id === id);
    const step = (k, title, big, cls, text, rows) => { const s = { k: k, title: title, big: big, cls: cls, text: text, rows: rows || [] }; o.steps.push(s); return s; };

    /* 1 · do the three numbers agree? */
    if (has('hco3')) { const phx = HH(h, pc), off = Math.abs(h - hGas) > 4 || Math.abs(phx - ph) > 0.07; o.consistent = !off;
      step('check', 'Do the numbers agree?', off ? 'No' : 'Yes', off ? 'v1' : 'v0', off ? 'With this PaCO₂ and bicarbonate the pH should be ' + f2(phx) + ', not ' + f2(ph) + '. The gas implies a bicarbonate of ' + f1(hGas) + '. Check that the two samples were drawn together and that nothing was mistyped; the analysis below uses the bicarbonate you entered.' : 'The Henderson-Hasselbalch equation gives a pH of ' + f2(phx) + ' from this PaCO₂ and bicarbonate, which matches.', [['Bicarbonate implied by the gas', f1(hGas) + ' mEq/L'], ['Bicarbonate entered', f1(h) + ' mEq/L']]); }
    else { o.consistent = true; step('check', 'Bicarbonate', f1(h), 'v0', 'No bicarbonate was entered, so the one implied by the pH and PaCO₂ is used.', [['From the gas', f1(h) + ' mEq/L']]); }

    /* 2 · the primary disorder */
    const side = ph < 7.38 ? 'acid' : ph > 7.42 ? 'alk' : 'norm', loH = h < 22, hiH = h > 26, hiC = pc > 45, loC = pc < 35;
    const relH = Math.abs(h - 24) / 24, relC = Math.abs(pc - 40) / 40;
    let prim = 'none', ptxt = '';
    if (side === 'acid') prim = loH && hiC ? 'both-acid' : loH ? 'macid' : hiC ? 'racid' : (h < 24 && relH >= relC ? 'macid' : pc > 40 ? 'racid' : h < 24 ? 'macid' : 'none');
    else if (side === 'alk') prim = hiH && loC ? 'both-alk' : hiH ? 'malk' : loC ? 'ralk' : (h > 24 && relH >= relC ? 'malk' : pc < 40 ? 'ralk' : h > 24 ? 'malk' : 'none');
    else prim = loH && loC ? 'norm-low' : hiH && hiC ? 'norm-high' : 'none';
    o.side = side; o.primary = prim;
    const state = side === 'acid' ? 'Acidaemia' : side === 'alk' ? 'Alkalaemia' : 'Normal pH';
    if (prim === 'macid') { D('macid', 'primary', 'gas'); ptxt = 'The pH is low and the bicarbonate is low: a metabolic acidosis is the primary disorder.'; }
    else if (prim === 'racid') { D('racid', 'primary', 'gas'); ptxt = 'The pH is low and the PaCO₂ is high: a respiratory acidosis is the primary disorder.'; }
    else if (prim === 'malk') { D('malk', 'primary', 'gas'); ptxt = 'The pH is high and the bicarbonate is high: a metabolic alkalosis is the primary disorder.'; }
    else if (prim === 'ralk') { D('ralk', 'primary', 'gas'); ptxt = 'The pH is high and the PaCO₂ is low: a respiratory alkalosis is the primary disorder.'; }
    else if (prim === 'both-acid') { D('macid', 'primary', 'gas'); D('racid', 'primary', 'gas'); ptxt = 'The bicarbonate is low and the PaCO₂ is high. Both push the pH down, so neither is compensating for the other: two primary acidoses.'; }
    else if (prim === 'both-alk') { D('malk', 'primary', 'gas'); D('ralk', 'primary', 'gas'); ptxt = 'The bicarbonate is high and the PaCO₂ is low. Both push the pH up: two primary alkaloses.'; }
    else if (prim === 'norm-low') { D('macid', 'primary', 'gas'); D('ralk', 'primary', 'gas'); ptxt = 'The pH is normal but the PaCO₂ and the bicarbonate are both low. Compensation does not bring the pH all the way back, so this is two disorders that cancel: a metabolic acidosis and a respiratory alkalosis. (A long-standing respiratory alkalosis is the one single disorder that can look like this.)'; }
    else if (prim === 'norm-high') { D('racid', 'primary', 'gas'); D('malk', 'primary', 'gas'); ptxt = 'The pH is normal but the PaCO₂ and the bicarbonate are both high: a respiratory acidosis and a metabolic alkalosis that cancel.'; }
    else ptxt = side === 'norm' ? 'pH, PaCO₂ and bicarbonate are all close to normal. The anion gap can still uncover a hidden disorder.' : 'The pH is off, but neither the PaCO₂ nor the bicarbonate is far enough from normal to name a disorder. Repeat the gas if the patient is unwell.';
    step('primary', 'Primary disorder', state, side === 'norm' ? (prim === 'none' ? 'v0' : 'v1') : 'v2', ptxt, [['pH', f2(ph) + ' (7.38–7.42)'], ['PaCO₂', f1(pc) + ' mm Hg (35–45)'], ['Bicarbonate', f1(h) + ' mEq/L (22–26)']]);

    /* 3 · is the compensation what this disorder should produce? */
    if (prim === 'macid') { const e = 1.5 * h + 8, hi = pc > e + 2, lo = pc < e - 2; if (hi) D('racid', 'second', 'compensation'); if (lo) D('ralk', 'second', 'compensation');
      o.comp = { kind: 'macid', exp: e, lo: e - 2, hi: e + 2 };
      step('comp', 'Is the compensation right?', hi ? 'PaCO₂ too high' : lo ? 'PaCO₂ too low' : 'Appropriate', hi || lo ? 'v2' : 'v0', (hi ? 'The lungs should have brought the PaCO₂ down to about ' + Math.round(e) + '. It is higher, so there is a respiratory acidosis as well: the patient is tiring, sedated or obstructed. This is the dangerous combination.' : lo ? 'The PaCO₂ is lower than the acidosis alone would drive it: a respiratory alkalosis as well. Think of sepsis, salicylates, liver failure, pain or the ventilator.' : 'The PaCO₂ is where Winters’ formula puts it. Respiratory compensation is appropriate.') + (e < 12 ? ' A PaCO₂ of about 10–12 is as low as the lungs can go.' : ''), [['Expected PaCO₂', '1.5 × ' + f1(h) + ' + 8 = ' + f1(e) + ' ± 2'], ['Measured PaCO₂', f1(pc) + ' mm Hg']]); }
    else if (prim === 'malk') { const e = 0.7 * h + 20, hi = pc > e + 5, lo = pc < e - 5; if (hi) D('racid', 'second', 'compensation'); if (lo) D('ralk', 'second', 'compensation');
      o.comp = { kind: 'malk', exp: e, lo: e - 5, hi: e + 5 };
      step('comp', 'Is the compensation right?', hi ? 'PaCO₂ too high' : lo ? 'PaCO₂ too low' : 'Appropriate', hi || lo ? 'v2' : 'v0', (hi ? 'The PaCO₂ is higher than hypoventilation in response to the alkalosis explains: a respiratory acidosis as well.' : lo ? 'The PaCO₂ should have risen and has not: a respiratory alkalosis as well.' : 'The PaCO₂ has risen about as far as expected.') + ' Compensation for a metabolic alkalosis is the least predictable of the four and rarely takes the PaCO₂ above 55.', [['Expected PaCO₂', '0.7 × ' + f1(h) + ' + 20 = ' + f1(e) + ' ± 5'], ['Measured PaCO₂', f1(pc) + ' mm Hg']]); }
    else if (prim === 'racid' || prim === 'ralk') { const r = A.resp(pc, h), acid = prim === 'racid', word = acid ? 'acidosis' : 'alkalosis'; o.comp = Object.assign({ kind: prim }, r);
      const dis = o.disorders.filter(x => x.id === prim)[0];
      let big, cls = 'v1', txt;
      if (r.add) { D(r.add, 'second', 'compensation'); big = A.NAMES[r.add] + ' as well'; cls = 'v2';
        txt = (r.add === 'macid') === acid ? 'The bicarbonate is ' + (acid ? 'lower' : 'higher') + ' than even an acute respiratory ' + word + ' would leave it, so a metabolic ' + (acid ? 'acidosis' : 'alkalosis') + ' is present too.' : 'The bicarbonate has moved further than full chronic compensation would take it, so a metabolic ' + (acid ? 'alkalosis' : 'acidosis') + ' is present too.' + (acid && pc <= 70 && h <= 24 + 0.5 * (pc - 40) + 2 ? ' One caution: stable outpatients compensate further than the classic rule, up to about ' + f1(24 + 0.5 * (pc - 40) + 2) + ' at this PaCO₂, so well-compensated chronic retention alone can look like this.' : ''); }
      else if (r.time === 'acute') { big = 'Acute'; dis.name = 'Acute respiratory ' + word; dis.time = 'acute'; cls = 'v2'; txt = 'The bicarbonate has barely moved: this is acute, minutes to hours old, and the kidneys have not yet responded.'; }
      else if (r.time === 'chronic') { big = 'Chronic'; dis.name = 'Chronic respiratory ' + word; dis.time = 'chronic'; cls = 'v0'; txt = 'The bicarbonate has ' + (acid ? 'risen' : 'fallen') + ' as far as renal compensation takes it: this has been present for days or longer.'; }
      else if (r.time === 'between') { big = 'Between acute and chronic'; dis.name = 'Acute-on-chronic respiratory ' + word; dis.time = 'between';
        txt = 'The bicarbonate lies between the acute and the chronic values. Three readings fit: an acute change on top of a chronic one, a chronic disorder with a metabolic ' + (acid ? 'acidosis' : 'alkalosis') + ', or an acute one with a metabolic ' + (acid ? 'alkalosis' : 'acidosis') + '. An old bicarbonate and the history decide.'; }
      else { big = 'Acute or chronic'; cls = 'v1'; txt = 'The PaCO₂ is only ' + f1(r.d) + ' mm Hg from normal, so the acute and chronic values are ' + f1(r.span) + ' mEq/L apart, less than the measurements can resolve. The bicarbonate fits either.'; }
      step('comp', 'Acute or chronic, and is the compensation right?', big, cls, txt, [['If acute', 'bicarbonate ' + f1(r.hA) + ', pH ' + f2(r.phA)], ['If chronic', 'bicarbonate ' + f1(r.hC) + ', pH ' + f2(r.phC)], ['Measured', 'bicarbonate ' + f1(h) + ', pH ' + f2(ph)], ['By the 0.08 and 0.03 per 10 mm Hg shortcut', 'pH ' + f2(r.sA) + ' acute, ' + f2(r.sC) + ' chronic']]); }
    else if (prim.indexOf('both') === 0 || prim.indexOf('norm-') === 0) step('comp', 'Is the compensation right?', 'Not compensation', 'v2', prim.indexOf('both') === 0 ? 'When the PaCO₂ and the bicarbonate move in opposite directions, each makes the pH worse. There is nothing to test: both are primary.' : 'A pH this close to 7.40 with both values this far from normal is beyond what compensation does. Treat them as two disorders and find a cause for each.', []);

    /* 4 · the anion gap, corrected for albumin */
    const gasAcid = hasD('macid');
    if (has('na') && has('cl')) { const ag = v.na - v.cl - h, agc = has('alb') ? ag + 2.5 * (4 - v.alb) : ag, dAG = agc - 12, raised = agc > 12, hidden = !gasAcid && agc >= 17, gap = raised && (gasAcid || hidden);
      o.ag = { raw: ag, corr: agc, raised: raised, counts: gap, low: agc < 3 };
      const rows = [['Sodium − chloride − bicarbonate', f1(v.na) + ' − ' + f1(v.cl) + ' − ' + f1(h) + ' = ' + f1(ag)]]; if (has('alb')) rows.push(['Corrected for albumin ' + f1(v.alb), f1(ag) + ' + 2.5 × (4 − ' + f1(v.alb) + ') = ' + f1(agc)]);
      let atxt = gap ? (gasAcid ? 'The gap is raised: unmeasured anions account for the acidosis, or for part of it.' : 'The gap is ' + f1(agc) + ' although the gas shows no metabolic acidosis. A gap this wide means an organic acid is present; something else is holding the bicarbonate up.') : raised ? 'Slightly above 12, with no metabolic acidosis on the gas. This is within the error of four measurements, and alkalaemia itself adds two or three. Repeat it, and check a lactate and ketones if the picture fits.' : agc < 3 ? 'A low gap. After correcting for albumin, think of a paraprotein, lithium, bromide, or a laboratory error.' : gasAcid ? 'The gap is normal: chloride has replaced the lost bicarbonate.' : 'Normal.';
      if (!has('alb')) atxt += ' Add the albumin: each 1 g/dL below 4 hides 2.5 mEq/L of gap.';
      step('ag', 'Anion gap', f1(agc), gap ? 'v2' : raised || agc < 3 ? 'v1' : 'v0', atxt, rows);
      if (gasAcid) { drop('macid'); const role = o.primary === 'macid' || o.primary === 'both-acid' || o.primary === 'norm-low' ? 'primary' : 'second';
        if (gap) o.disorders.unshift({ id: 'hagma', role: role, from: 'gap', name: A.NAMES.hagma }); else o.disorders.unshift({ id: 'nagma', role: role, from: 'gap', name: A.NAMES.nagma }); }
      else if (gap) D('hagma', 'second', 'gap');

      /* 5 · delta-delta */
      if (gap) { const dH = 24 - h, ratio = dH >= 1 ? dAG / dH : null, dgap = dAG - dH, corr = h + dAG, chronicCO2 = hasD('racid');
        let verdict, dcls = 'v0', dtxt;
        if (ratio !== null && ratio < 0.4) { verdict = 'Mostly a normal-gap acidosis'; dcls = 'v1'; drop('hagma'); const rl = gasAcid && (o.primary === 'macid' || o.primary === 'both-acid' || o.primary === 'norm-low') ? 'primary' : 'second'; o.disorders.unshift({ id: 'nagma', role: rl, from: 'delta', name: A.NAMES.nagma }); o.ag.counts = false;
          dtxt = 'The bicarbonate has fallen far more than the gap has risen. The small rise in gap is within error: read this as a normal anion gap acidosis.'; }
        else if (ratio !== null && ratio < 0.8) { verdict = 'Gap and normal-gap acidosis together'; dcls = 'v2'; D('nagma', 'second', 'delta'); dtxt = 'The bicarbonate has fallen further than the extra anions explain, so a normal anion gap acidosis is present as well. Common pairings: ketoacidosis after litres of saline, diarrhoea with lactic acidosis, and renal failure, which does both.'; }
        else if (ratio !== null && ratio <= 2) { verdict = 'A gap acidosis alone'; dtxt = 'The rise in gap and the fall in bicarbonate match (ketoacidosis runs near 1, lactic acidosis near 1.6). No second metabolic disorder is needed to explain the numbers.' + (corr > 28 && ratio > 1 ? ' The simpler one-for-one method puts the starting bicarbonate at ' + f1(corr) + ', which would suggest an alkalosis; the ratio allows for the buffering that method ignores, so it is not counted here.' : ''); }
        else { verdict = chronicCO2 ? 'Gap acidosis on a high bicarbonate' : 'Gap acidosis with a metabolic alkalosis'; dcls = 'v2'; if (!chronicCO2) D('malk', 'second', 'delta');
          dtxt = 'The gap has risen more than the bicarbonate has fallen, so the bicarbonate started high: about ' + f1(corr) + ' before the acid arrived. ' + (chronicCO2 ? 'With a respiratory acidosis present, that is most likely the renal compensation for chronic hypercapnia; a metabolic alkalosis would look the same.' : 'A metabolic alkalosis is present as well: vomiting, gastric suction or diuretics are the usual reasons.'); }
        o.dd = { dAG: dAG, dH: dH, ratio: ratio, gap: dgap, corr: corr, verdict: verdict };
        step('dd', 'Delta-delta', ratio === null ? 'Δ gap ' + (dgap > 0 ? '+' : '') + f1(dgap) : f2(ratio), dcls, dtxt, [['Rise in anion gap', f1(agc) + ' − 12 = ' + f1(dAG)], ['Fall in bicarbonate', '24 − ' + f1(h) + ' = ' + f1(dH)], ['Delta ratio', ratio === null ? 'not defined: the bicarbonate has not fallen' : f1(dAG) + ' ÷ ' + f1(dH) + ' = ' + f2(ratio)], ['Delta gap', (dgap > 0 ? '+' : '') + f1(dgap) + ' (−6 to +6 is unremarkable)'], ['Corrected bicarbonate', f1(h) + ' + ' + f1(dAG) + ' = ' + f1(corr) + ' (22–28)']]); }
    } else if (gasAcid || side !== 'norm' || prim !== 'none') o.hints.push('Add the sodium and chloride to open the anion gap' + (gasAcid ? ': it splits this acidosis into its two families.' : ': it can uncover a hidden acidosis.'));

    /* 6 · osmolar gap */
    if (has('mosm') && has('na') && has('glu') && has('bun')) { const calc = 2 * v.na + v.glu / 18 + v.bun / 2.8 + (has('etoh') ? v.etoh / 3.7 : 0), og = v.mosm - calc; o.osm = { calc: calc, gap: og, raised: og > 10 };
      step('osm', 'Osmolar gap', (og > 0 ? '+' : '') + Math.round(og), og > 20 ? 'v2' : og > 10 ? 'v1' : 'v0', og > 10 ? 'An unmeasured osmole is present. With a gap acidosis that means methanol or ethylene glycol until a level says otherwise; propylene glycol if the patient is on a lorazepam or other glycol-based infusion. Ketoacidosis, lactic acidosis and renal failure raise it by less, usually under 20.' : 'Normal. A toxic alcohol taken many hours ago is not excluded: the osmolar gap closes as the anion gap opens.', [['Calculated', '2 × ' + f1(v.na) + ' + ' + f1(v.glu) + ' ÷ 18 + ' + f1(v.bun) + ' ÷ 2.8' + (has('etoh') ? ' + ' + f1(v.etoh) + ' ÷ 3.7' : '') + ' = ' + Math.round(calc)], ['Measured − calculated', Math.round(v.mosm) + ' − ' + Math.round(calc) + ' = ' + Math.round(og)]]); }
    else if (hasD('hagma') && !has('mosm')) o.hints.push('A measured osmolality, with the glucose and urea nitrogen, screens for methanol and ethylene glycol.');

    /* 7 · urine: anion gap for a normal-gap acidosis, chloride for a metabolic alkalosis */
    if (hasD('nagma')) { if (has('una') && has('uk') && has('ucl')) { const u = v.una + v.uk - v.ucl; o.uag = { val: u, neg: u < 0, weak: v.una < 25 };
        step('uag', 'Urine anion gap', (u > 0 ? '+' : '') + Math.round(u), u < 0 ? 'v0' : 'v1', (u < 0 ? 'Negative: the kidney is excreting ammonium with chloride, as it should in an acidosis. The bicarbonate is being lost elsewhere: diarrhoea or another gut loss, or it was diluted by saline.' : 'Positive: the kidney is not excreting ammonium. That points to a renal tubular acidosis (type 1 or 4) or reduced renal function.') + (v.una < 25 ? ' The urine sodium is under 25, which limits acid excretion whatever the cause and makes this test unreliable.' : ''), [['Sodium + potassium − chloride', f1(v.una) + ' + ' + f1(v.uk) + ' − ' + f1(v.ucl) + ' = ' + Math.round(u)]]); }
      else o.hints.push('Urine sodium, potassium and chloride give the urine anion gap, which separates a gut loss from a renal one.'); }
    if (hasD('malk')) { if (has('ucl')) { const low = v.ucl < 20, high = v.ucl > 40; o.ucl = { val: v.ucl, low: low, high: high };
        step('ucl', 'Urine chloride', f1(v.ucl), low ? 'v0' : 'v1', low ? 'Under 20: chloride-responsive. The kidney is holding chloride because volume and chloride are depleted; saline and potassium will correct it.' : high ? 'Over 40: chloride-resistant. Mineralocorticoid excess, a diuretic still acting, or severe potassium depletion; saline will not correct it.' : 'Between 20 and 40: indeterminate. A recent diuretic dose is the usual reason.', []); }
      else o.hints.push('A urine chloride sorts a metabolic alkalosis into saline-responsive and saline-resistant.'); }

    /* 8 · A–a gradient */
    if (has('pao2') && has('fio2')) { const fi = v.fio2 / 100, PA = fi * 713 - pc / 0.8, aa = PA - v.pao2, exp = has('age') ? v.age / 4 + 4 : 15, wide = aa > exp + (fi > 0.3 ? 10 : 0); o.aa = { PA: PA, val: aa, exp: exp, wide: wide };
      step('aa', 'A–a gradient', String(Math.round(aa)), wide ? 'v1' : 'v0', (wide ? 'Wider than expected: the lung itself is involved (ventilation-perfusion mismatch or shunt).' : 'Not widened: the lungs are exchanging gas normally, which in a hypercapnic patient points to the drive, the nerves, the muscles or the chest wall.') + (fi > 0.3 ? ' On supplemental oxygen the normal gradient is wider and less well defined.' : ''), [['Alveolar PO₂', f2(fi) + ' × 713 − ' + f1(pc) + ' ÷ 0.8 = ' + Math.round(PA)], ['Gradient', Math.round(PA) + ' − ' + f1(v.pao2) + ' = ' + Math.round(aa) + ' (expected up to ' + Math.round(exp) + ')']]); }
    else if (hasD('racid') || hasD('ralk')) o.hints.push('A PaO₂ and FiO₂ give the A–a gradient, which separates lung disease from a problem with the drive to breathe.');

    /* order: primary disorders first */
    o.disorders.sort((a, b) => (a.role === b.role ? 0 : a.role === 'primary' ? -1 : 1));
    o.causes = A.causes(o);
    o.pattern = A.pattern(o);
    o.summary = o.disorders.length ? o.disorders.map((d, i) => (i ? d.name.charAt(0).toLowerCase() + d.name.slice(1) : d.name)).join(' with ').replace(/ with (?=.* with )/g, ', ') : 'No acid-base disorder identified';
    return o;
  };

  /* causes for each disorder; an item is a "hit" when another number points to it */
  A.causes = function (o) { const v = o.v, has = (k) => isFinite(v[k]), out = [], ids = o.disorders.map(d => d.id), any = (id) => ids.indexOf(id) >= 0;
    const grp = (id, lead, items) => { items.sort((a, b) => (b.hit ? 1 : 0) - (a.hit ? 1 : 0)); out.push({ id: id, title: o.disorders.filter(d => d.id === id)[0].name, lead: lead, items: items }); };
    const I = (t, d, hit, why) => ({ t: t, d: d, hit: !!hit, why: hit ? why : '' });
    o.disorders.forEach(d => {
      if (d.id === 'hagma') { const dAG = o.ag ? o.ag.corr - 12 : NaN, rest = has('lac') && isFinite(dAG) ? dAG - v.lac : NaN;
        grp('hagma', 'GOLDMARK: glycols, oxoproline, L-lactate, D-lactate, methanol, aspirin, renal failure, ketoacidosis.' + (has('lac') && v.lac >= 2 && rest >= 5 ? ' Lactate accounts for about ' + f1(v.lac) + ' of the ' + f1(dAG) + ' extra mEq/L of gap, so another anion is there as well.' : ''), [
          I('Lactic acidosis', 'Shock, sepsis, hypoxaemia, gut ischaemia, seizures; metformin, liver failure, thiamine deficiency, epinephrine and beta-agonists, linezolid, propofol, cyanide, carbon monoxide', has('lac') && v.lac >= 2, 'lactate ' + f1(v.lac)),
          I('Ketoacidosis', 'Diabetic (with a near-normal glucose on an SGLT2 inhibitor), alcoholic, starvation. Measure beta-hydroxybutyrate', has('glu') && v.glu >= 250, 'glucose ' + Math.round(v.glu)),
          I('Toxic alcohols', 'Methanol, ethylene glycol; propylene glycol from lorazepam and other infusions. Give fomepizole on suspicion', o.osm && o.osm.raised, 'osmolar gap ' + (o.osm ? Math.round(o.osm.gap) : '')),
          I('Renal failure', 'Retained sulphate, phosphate and urate. Usually a filtration rate under 15–20, and a gap under 25', has('bun') && v.bun >= 60, 'urea nitrogen ' + Math.round(v.bun)),
          I('Salicylate', 'A gap acidosis with a respiratory alkalosis is its signature. Send a level', any('ralk'), 'a respiratory alkalosis is present'),
          I('Less common', '5-oxoproline (regular paracetamol in a malnourished or septic patient), D-lactate (short bowel), toluene, iron, isoniazid', false, '')]); }
      else if (d.id === 'nagma') grp('nagma', 'Bicarbonate has been lost from the gut or the kidney, or diluted, and chloride has taken its place.', [
          I('Loss from the gut', 'Diarrhoea, pancreatic or biliary fistula, ileal conduit, ureterosigmoidostomy', o.uag && o.uag.neg, 'urine anion gap negative'),
          I('Chloride-rich fluid', 'Litres of 0.9% saline; parenteral nutrition rich in chloride', false, ''),
          I('Renal tubular acidosis', 'Type 1, distal: low potassium, urine pH over 5.5, stones. Type 2, proximal: Fanconi syndrome, tenofovir, myeloma. Type 4: high potassium, with diabetes, ACE inhibitors, heparin, trimethoprim or adrenal insufficiency', o.uag && !o.uag.neg, 'urine anion gap positive'),
          I('Reduced renal function', 'Before the gap opens, kidney disease gives a normal-gap acidosis', has('bun') && v.bun >= 40 && !(o.uag && o.uag.neg), 'urea nitrogen ' + Math.round(v.bun)),
          I('Drugs', 'Acetazolamide, topiramate', false, ''),
          I('Recovering ketoacidosis', 'Ketones lost in the urine cannot be turned back into bicarbonate', has('glu') && v.glu >= 250, 'glucose ' + Math.round(v.glu))]);
      else if (d.id === 'macid') grp('macid', 'Without a sodium and chloride the acidosis cannot be placed in either family.', [I('High anion gap', 'Lactate, ketones, toxins, renal failure', has('lac') && v.lac >= 2, 'lactate ' + f1(v.lac)), I('Normal anion gap', 'Diarrhoea, saline, renal tubular acidosis', false, '')]);
      else if (d.id === 'malk') grp('malk', 'Something generated the alkalosis and something is stopping the kidney from excreting the bicarbonate: volume, chloride or potassium depletion, or mineralocorticoid.', [
          I('Chloride-responsive', 'Vomiting or gastric suction, diuretics taken earlier, volume contraction, the days after chronic hypercapnia is corrected, cystic fibrosis', o.ucl && o.ucl.low, 'urine chloride ' + (o.ucl ? f1(o.ucl.val) : '')),
          I('Chloride-resistant, with hypertension', 'Primary hyperaldosteronism, Cushing syndrome, renal artery stenosis, liquorice', o.ucl && o.ucl.high, 'urine chloride ' + (o.ucl ? f1(o.ucl.val) : '')),
          I('Chloride-resistant, without hypertension', 'A diuretic still acting, Bartter and Gitelman syndromes, severe potassium or magnesium depletion', o.ucl && o.ucl.high, 'urine chloride ' + (o.ucl ? f1(o.ucl.val) : '')),
          I('Alkali given', 'Bicarbonate, citrate from transfusion or regional anticoagulation, acetate in parenteral nutrition, milk-alkali', false, '')]);
      else if (d.id === 'racid') { const w = o.aa ? o.aa.wide : null;
        grp('racid', d.time === 'chronic' ? 'Long-standing: the kidney has had days to respond.' : d.time === 'acute' ? 'New: find the cause now, because the pH is unprotected.' : 'Either the patient will not breathe, cannot breathe, or cannot clear the carbon dioxide being made.', [
          I('Will not breathe: the drive', 'Opioids, benzodiazepines, anaesthesia; brainstem stroke; obesity hypoventilation; oxygen given to a chronic retainer', w === false, 'the A–a gradient is normal'),
          I('Cannot breathe: nerve, muscle, chest wall', 'High cord injury, Guillain-Barré, myasthenia, motor neurone disease, phrenic palsy, kyphoscoliosis, flail chest', w === false, 'the A–a gradient is normal'),
          I('Airway and lung', 'COPD or asthma exacerbation, upper airway obstruction, severe pneumonia or pulmonary oedema with fatigue', w === true, 'the A–a gradient is wide'),
          I('On a ventilator', 'Minute volume too low, dead space rising (overdistension, embolism, low output), permissive hypercapnia by intent; extra carbon dioxide from fever, overfeeding or bicarbonate', false, '')]); }
      else if (d.id === 'ralk') { const w = o.aa ? o.aa.wide : null;
        grp('ralk', d.time === 'chronic' ? 'Long-standing: pregnancy, altitude, liver disease and chronic lung disease are the usual reasons.' : 'Something is driving ventilation: low oxygen, the brainstem, or a machine.', [
          I('Hypoxaemia', 'Pulmonary embolism, pneumonia, pulmonary oedema, interstitial disease, early asthma, altitude', w === true, 'the A–a gradient is wide'),
          I('Central drive', 'Sepsis, salicylates, liver failure, pregnancy, pain, anxiety, fever, stroke, meningitis', any('hagma') || (isFinite(v.lac) && v.lac >= 2), any('hagma') ? 'a gap acidosis is present: sepsis or salicylate' : 'lactate ' + f1(v.lac)),
          I('On a ventilator', 'Minute volume set too high, or triggering from pain, agitation or a leak', false, '')]); }
    });
    return out; };

  /* a line for the combinations that have a classic cause */
  A.pattern = function (o) { const ids = o.disorders.map(d => d.id), any = (id) => ids.indexOf(id) >= 0, acid = any('hagma') || any('nagma') || any('macid');
    if (any('hagma') && any('malk') && (any('ralk') || any('racid'))) return 'A triple disorder. Classic settings: alcoholic ketoacidosis with vomiting and withdrawal; salicylate poisoning with vomiting; a septic patient on diuretics.';
    if (any('hagma') && any('ralk')) return 'A gap acidosis with a respiratory alkalosis: salicylate poisoning, sepsis, or liver failure with a raised lactate.';
    if (any('hagma') && any('malk')) return 'A gap acidosis with a metabolic alkalosis: ketoacidosis or uraemia with vomiting, or lactic acidosis in a patient on diuretics.';
    if (acid && any('racid')) return 'A metabolic and a respiratory acidosis together: cardiac arrest, shock with ventilatory failure, a tiring patient with ketoacidosis or asthma, or a poisoning that also sedates. The pH has no defence; support ventilation.';
    if (any('malk') && any('racid')) return 'A respiratory acidosis with a metabolic alkalosis: COPD on diuretics or steroids, or a chronic retainer ventilated quickly to a normal PaCO₂.';
    if (any('malk') && any('ralk')) return 'Two alkaloses: cirrhosis on diuretics, pregnancy with vomiting, a ventilated patient on gastric suction, massive transfusion. A pH above 7.55 causes arrhythmia and seizures.';
    if (any('nagma') && any('ralk')) return 'A normal-gap acidosis with a respiratory alkalosis: check whether this is really a chronic respiratory alkalosis, whose renal compensation looks the same.';
    return ''; };

  /* ---------------------------------------------------------------- acute or chronic? (v8.27)
     timing(values) takes one gas (arterial, or venous read as arterial), a bicarbonate if there is one and the patient's usual
     bicarbonate if it is known, and says whether a respiratory disorder is acute, chronic or between the two, with the pH and
     bicarbonate each would give at this PCO2. It uses resp() above, so it never disagrees with the analyser. Venous offsets are
     the mean differences of the two studies named in TSRC; the limits of agreement go into the caution, not the arithmetic. */
  A.SAMPLES = [['art', 'Arterial'], ['cv', 'Central venous'], ['pv', 'Peripheral venous']];
  A.VEN = { cv: { dph: 0.027, dpc: 3.8, below: 5, above: 12, who: 'central venous' }, pv: { dph: 0.033, dpc: 4.4, below: 20, above: 26, who: 'peripheral venous' } };
  /* [id, label, unit, min, max, placeholder, required] */
  A.TFIELDS = [['ph', 'pH', '', 6.5, 8, '7.25', 1], ['pco2', 'PCO₂', 'mm Hg', 5, 200, '78', 1], ['hco3', 'Bicarbonate', 'mEq/L', 1, 60, '33', 0], ['base', 'Usual bicarbonate', 'mEq/L', 8, 55, 'if known', 0]];
  A.timing = function (raw) {
    raw = raw || {}; const v = {}, need = [];
    for (const f of A.TFIELDS) { const s = raw[f[0]], blank = s === undefined || s === null || String(s).trim() === '', x = num(s);
      if (blank) { v[f[0]] = NaN; if (f[6]) need.push(f[1]); continue; }
      if (!isFinite(x)) return { error: f[1] + ': a number is needed' };
      if (x < f[3] || x > f[4]) return { error: f[1] + ' between ' + f[3] + ' and ' + f[4] + (f[2] ? ' ' + f[2] : '') };
      v[f[0]] = x; }
    if (need.length) return { need: need };
    const sample = A.VEN[raw.sample] ? raw.sample : 'art', ven = A.VEN[sample] || null;
    const ph = ven ? v.ph + ven.dph : v.ph, pc = ven ? v.pco2 - ven.dpc : v.pco2;
    const hGas = bicarb(ph, pc), hasH = isFinite(v.hco3), h = hasH ? v.hco3 : r1(hGas), hasB = isFinite(v.base);
    const o = { sample: sample, venous: !!ven, v: v, ph: ph, pco2: pc, hco3: h, hco3gas: r1(hGas), fromGas: !hasH, kind: 'none', r: null, rows: [], notes: [], pct: null, usual: null, steady: null, base: null, meta: null, expect: '' };
    const V = (id, big, cls, text) => { o.verdict = { id: id, big: big, cls: cls, text: text }; };
    const P0 = Math.round(pc);
    if (ven) o.notes.push('Read as an arterial pH of ' + f2(ph) + ' and a PCO₂ of ' + P0 + ': on average a ' + ven.who + ' sample runs ' + f2(ven.dph).replace(/^0/, '0') + ' lower in pH and ' + f1(ven.dpc) + ' mm Hg higher in PCO₂. For one patient the venous PCO₂ can sit anywhere from ' + ven.below + ' below to ' + ven.above + ' above the arterial value, and further off in shock. Treat the verdict as a guide; a high venous PCO₂ that matters needs an arterial sample.');
    if (hasH && Math.abs(h - hGas) > 4) o.notes.push('The pH and PCO₂ imply a bicarbonate of ' + f1(hGas) + ', not ' + f1(h) + '. Check that the samples were drawn together; the bicarbonate you entered is used.');
    if (pc >= 35 && pc <= 45) { V('normal', 'No respiratory change', 'v0', 'The ' + (ven ? 'arterial estimate of the ' : '') + 'PCO₂ is ' + P0 + ', inside 35 to 45. There is no respiratory disorder to time.' + (ven ? (v.pco2 <= 45 ? ' A venous gas is a fair screen: a normal venous PCO₂ makes arterial hypercapnia unlikely.' : ' The venous value itself is above 45, and for one patient the estimate can be off by more than the difference; if hypercapnia would change what you do, take an arterial sample.') : '') + (ph < 7.38 || ph > 7.42 ? ' The pH is off for another reason; the analyser above works it through.' : '')); return o; }
    const up = pc > 45, word = up ? 'acidosis' : 'alkalosis', r = A.resp(pc, h); o.r = r;
    /* the pH on the far side of 7.40: the PCO2 is answering a metabolic disorder, or sits beside one */
    if (up ? ph > 7.42 : ph < 7.38) { const e = up ? 0.7 * h + 20 : 1.5 * h + 8, tol = up ? 5 : 2, beyond = up ? pc > e + tol : pc < e - tol; o.kind = 'meta'; o.meta = { exp: e, lo: e - tol, hi: e + tol, beyond: beyond, rule: up ? '0.7 × bicarbonate + 20' : '1.5 × bicarbonate + 8' };
      o.rows.push({ k: 'meta', label: 'PCO₂ this bicarbonate calls for', ph: null, hco3: null, text: Math.round(e) + ' (' + Math.round(e - tol) + ' to ' + Math.round(e + tol) + ')' });
      if (!beyond) V('compensation', up ? 'Compensation, not a respiratory acidosis' : 'Compensation, not a respiratory alkalosis', 'v1', 'The pH is ' + (up ? 'alkaline' : 'acid') + ', and compensation never carries the pH past 7.40. The ' + (up ? 'high' : 'low') + ' PCO₂ is the lungs’ answer to a metabolic ' + (up ? 'alkalosis' : 'acidosis') + ': a bicarbonate of ' + f1(h) + ' calls for a PCO₂ of about ' + Math.round(e) + ', and ' + P0 + ' is within ' + tol + ' of that. There is no respiratory change to time.');
      else V(up ? 'plus-malk' : 'plus-macid', 'Two disorders', 'v2', 'The pH is ' + (up ? 'alkaline' : 'acid') + ', so a metabolic ' + (up ? 'alkalosis' : 'acidosis') + ' leads. But a bicarbonate of ' + f1(h) + ' calls for a PCO₂ of about ' + Math.round(e) + ', and ' + P0 + ' is ' + (up ? 'higher' : 'lower') + ': a respiratory ' + word + ' is present as well. With a metabolic disorder moving the bicarbonate, the bicarbonate cannot say whether the respiratory part is acute or chronic.');
      return o; }
    o.kind = up ? 'racid' : 'ralk';
    /* what stable outpatients with chronic hypercapnia actually show, over the range that study measured: the top of the chronic range */
    if (up && pc <= 70) { const hS = 24 + 0.5 * (pc - 40); o.steady = { hco3: hS, lo: hS - 2, hi: hS + 2, ph: HH(hS, pc), within: h >= hS - 2 && h <= hS + 2 }; }
    const cRow = { k: 'chronic', label: 'If chronic', ph: r.phC, hco3: r.hC }; if (o.steady) { cRow.ph2 = o.steady.ph; cRow.hco32 = o.steady.hco3; }
    o.rows.push({ k: 'acute', label: 'If acute', ph: r.phA, hco3: r.hA }, cRow);
    o.short = { a: r.sA, c: r.sC };
    o.pct = Math.max(0, Math.min(100, Math.round(r.frac * 100)));
    o.expect = 'At a PCO₂ of ' + P0 + ': if acute, a bicarbonate near ' + f1(r.hA) + ' and a pH near ' + f2(r.phA) + '; if chronic, a bicarbonate ' + (o.steady ? 'of ' + f1(r.hC) + ' to ' + f1(o.steady.hco3) + ' and a pH of ' + f2(r.phC) + ' to ' + f2(o.steady.ph) : 'near ' + f1(r.hC) + ' and a pH near ' + f2(r.phC)) + '.';
    const moved = up ? 'risen' : 'fallen', met = (id) => (id === 'macid' ? 'metabolic acidosis' : 'metabolic alkalosis');
    if (r.add) { const hides = (r.add === 'macid') === up;   // on the acute side of the acute value: the timing is hidden
      if (hides) V('plus-' + r.add, cap(met(r.add)) + ' as well', 'v2', 'The bicarbonate is ' + (up ? 'lower' : 'higher') + ' than even an acute respiratory ' + word + ' would leave it (' + f1(r.hA) + '). A ' + met(r.add) + ' is present too, and it hides the timing: the respiratory part could be acute or chronic.');
      else V('plus-' + r.add, 'Chronic, with a ' + met(r.add), 'v1', 'The bicarbonate has ' + moved + ' further than chronic compensation takes it (' + f1(r.hC) + ', give or take 3). The usual reading is a chronic respiratory ' + word + ' with a ' + met(r.add) + ' added' + (up ? ': diuretics, steroids, vomiting, or a retainer ventilated down quickly.' : '.') + (o.steady && o.steady.within ? ' One caution: stable outpatients compensate further than the classic rule, and at this PCO₂ their range runs up to ' + f1(o.steady.hi) + '. Well-compensated chronic retention alone can look like this.' : '')); }
    else if (r.time === 'acute') V('acute', 'Acute', 'v2', 'The bicarbonate sits at the acute value (' + f1(r.hA) + '); days at this PCO₂ would have ' + (up ? 'lifted' : 'lowered') + ' it to about ' + f1(r.hC) + '. This is minutes to hours old' + (up ? ', and the pH is unprotected.' : '.'));
    else if (r.time === 'chronic') V('chronic', 'Chronic', 'v0', 'The bicarbonate has ' + moved + ' as far as renal compensation takes it. The PCO₂ has been at about this level for days or longer.');
    else if (r.time === 'between') V('between', up ? 'Acute on chronic' : 'Between acute and chronic', 'v1', 'The bicarbonate is ' + o.pct + '% of the way from the acute value to the chronic one. ' + (up ? 'The usual reading is an acute rise on top of chronic retention.' : 'The usual reading is a respiratory alkalosis two or three days old, or an acute fall on top of a chronic one.') + ' The same numbers come from a chronic disorder with a metabolic ' + (up ? 'acidosis' : 'alkalosis') + ', an acute one with a metabolic ' + (up ? 'alkalosis' : 'acidosis') + (up ? ', or a rise two or three days old that the kidney is still answering' : '') + '. An old bicarbonate and the history decide.');
    else V('either', 'Too close to call', 'v1', 'The PCO₂ is only ' + f1(r.d) + ' mm Hg from 40, so the acute and chronic bicarbonates are ' + f1(r.span) + ' mEq/L apart, less than the measurements can resolve. This gas fits either.');
    /* between, in an acidosis, with nothing known of the baseline: the usual PCO2 the two rules imply */
    if (up && !hasB && o.verdict.id === 'between') { const Pc = (h - 10 - 0.1 * pc) / 0.25; if (Pc >= 45 && Pc <= pc - 4) o.usual = { pco2: Pc, from: 'rules' }; }
    /* a usual bicarbonate settles it: the PCO2 it implies, and what an acute change from there would give now */
    if (hasB) { const b = v.base, Pb = up ? (b > 25.5 ? Math.min(pc, 40 + (b - 24) / 0.35) : 40) : (b < 22.5 ? Math.max(pc, 40 - (24 - b) / 0.4) : 40);
      const Hx = up ? b + 0.1 * Math.max(0, pc - Pb) : b - 0.2 * Math.max(0, Pb - pc), d = h - Hx, chronicBase = up ? Pb > 45 : Pb < 35, step = Math.abs(pc - Pb);
      o.base = { hco3: b, pco2: Pb, now: Hx, ph: HH(Hx, pc), chronic: chronicBase, diff: d };
      o.rows.push({ k: 'base', label: 'Acute change from the usual ' + f1(b), ph: o.base.ph, hco3: Hx });
      if (chronicBase) o.usual = { pco2: Pb, from: 'base' };
      const lead = 'A usual bicarbonate of ' + f1(b) + (chronicBase ? ' fits a usual PCO₂ near ' + Math.round(Pb) + '. ' : ' means no chronic respiratory disorder at baseline. ');
      if (Math.abs(d) <= 2) { if (step <= 5) V(chronicBase ? 'baseline' : 'either', chronicBase ? 'Chronic, at the usual level' : 'Too close to call', chronicBase ? 'v0' : 'v1', lead + 'The PCO₂ and the bicarbonate are both where they usually are.');
        else V(chronicBase ? 'between' : 'acute', chronicBase ? 'Acute on chronic' : 'Acute', 'v2', lead + 'An acute ' + (up ? 'rise' : 'fall') + ' from there to ' + P0 + ' would leave the bicarbonate at ' + f1(Hx) + ', and it is ' + f1(h) + ': ' + (chronicBase ? 'an acute change on top of the chronic one.' : 'the whole change is new.')); }
      else if (up ? d < -2 : d > 2) V(up ? 'plus-macid' : 'plus-malk', cap(met(up ? 'macid' : 'malk')) + ' as well', 'v2', lead + 'An acute ' + (up ? 'rise' : 'fall') + ' to ' + P0 + ' would leave the bicarbonate at ' + f1(Hx) + '. It is ' + f1(h) + ', ' + (up ? 'lower' : 'higher') + ' than that: a ' + met(up ? 'macid' : 'malk') + ' has been added.');
      else V('days', up ? 'Days old, or an alkalosis added' : 'Days old, or an acidosis added', 'v1', lead + 'An acute ' + (up ? 'rise' : 'fall') + ' to ' + P0 + ' would leave the bicarbonate at ' + f1(Hx) + '. It is ' + f1(h) + ', further along than that: the PCO₂ has been ' + (up ? 'up' : 'down') + ' long enough for the kidney to follow' + (r.time === 'chronic' ? ' (it matches the chronic value)' : '') + ', or a metabolic ' + (up ? 'alkalosis' : 'acidosis') + ' has been added.'); }
    o.rows.push({ k: 'now', label: ven ? 'This gas, as arterial' : 'This gas', ph: ph, hco3: h });
    return o;
  };
  const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  A.TEX = [
    { id: 'copd', label: 'COPD exacerbation', v: { sample: 'art', ph: '7.25', pco2: '78', hco3: '33' } },
    { id: 'opioid', label: 'Opioid overdose', v: { sample: 'art', ph: '7.21', pco2: '70', hco3: '27' } },
    { id: 'stable', label: 'Stable retainer', v: { sample: 'art', ph: '7.36', pco2: '62', hco3: '34' } },
    { id: 'vbg', label: 'Venous gas, drowsy on oxygen', v: { sample: 'pv', ph: '7.24', pco2: '83', hco3: '33' } },
    { id: 'known', label: 'Known retainer, usual bicarbonate 32', v: { sample: 'art', ph: '7.20', pco2: '90', hco3: '34', base: '32' } },
    { id: 'panic', label: 'Panic attack', v: { sample: 'art', ph: '7.58', pco2: '22', hco3: '20' } },
    { id: 'liver', label: 'Liver disease', v: { sample: 'art', ph: '7.47', pco2: '22', hco3: '15.5' } }];
  A.TSRC = ['Brackett NC, Cohen JJ, Schwartz WB. Carbon dioxide titration curve of normal man: effect of increasing degrees of acute hypercapnia on acid-base equilibrium. N Engl J Med 1965;272:6–12.',
    'Brackett NC, Wingo CF, Muren O, Solano JT. Acid-base response to chronic hypercapnia in man. N Engl J Med 1969;280:124–30.',
    'Arbus GS, Hebert LA, Levesque PR, Etsten BE, Schwartz WB. Characterization and clinical application of the “significance band” for acute respiratory alkalosis. N Engl J Med 1969;280:117–23.',
    'Krapf R, Beeler I, Hertner D, Hulter HN. Chronic respiratory alkalosis: the effect of sustained hyperventilation on renal regulation of acid-base equilibrium. N Engl J Med 1991;324:1394–401.',
    'González SB, Menga G, Raimondi GA, Tighiouart H, Adrogué HJ, Madias NE. Secondary response to chronic respiratory acidosis in humans: a prospective study. Kidney Int Rep 2018;3:1163–70.',
    'Berend K, de Vries APJ, Gans ROB. Physiological approach to assessment of acid-base disturbances. N Engl J Med 2014;371:1434–45.',
    'Bloom BM, Grundlingh J, Bestwick JP, Harris T. The role of venous blood gas in the emergency department: a systematic review and meta-analysis. Eur J Emerg Med 2014;21:81–8.',
    'Treger R, Pirouz S, Kamangar N, Corry D. Agreement between central venous and arterial blood gas measurements in the intensive care unit. Clin J Am Soc Nephrol 2010;5:390–4.',
    'Byrne AL, Bennett M, Chatterji R, Symons R, Pace NL, Thomas PS. Peripheral venous and arterial blood gas analysis in adults: are they comparable? A systematic review and meta-analysis. Respirology 2014;19:168–75.',
    'Kelly AM. Review article: can venous blood gas analysis replace arterial in emergency medical care. Emerg Med Australas 2010;22:493–8.'];

  A.RULES = [['Metabolic acidosis', 'PaCO₂ = 1.5 × bicarbonate + 8, ± 2 (Winters)'], ['Metabolic alkalosis', 'PaCO₂ = 0.7 × bicarbonate + 20, ± 5'], ['Respiratory acidosis, acute', 'Bicarbonate rises 1 for each 10 mm Hg of PaCO₂ above 40'], ['Respiratory acidosis, chronic', 'Bicarbonate rises 3.5 for each 10 mm Hg'], ['Respiratory alkalosis, acute', 'Bicarbonate falls 2 for each 10 mm Hg of PaCO₂ below 40'], ['Respiratory alkalosis, chronic', 'Bicarbonate falls 4 for each 10 mm Hg, to a floor of about 12']];
  A.CAUSETABLE = [['High anion gap acidosis', 'Lactate, ketoacids, methanol and ethylene glycol, salicylate, renal failure, 5-oxoproline'], ['Normal anion gap acidosis', 'Diarrhoea, saline, renal tubular acidosis, early kidney disease, acetazolamide'], ['Metabolic alkalosis', 'Vomiting, diuretics, volume contraction, mineralocorticoid excess, alkali'], ['Respiratory acidosis', 'Sedatives, neuromuscular weakness, COPD, obesity hypoventilation, ventilator settings'], ['Respiratory alkalosis', 'Hypoxaemia, sepsis, salicylate, liver failure, pregnancy, pain, ventilator settings']];
  A.SRC = ['Berend K, de Vries APJ, Gans ROB. Physiological approach to assessment of acid-base disturbances. N Engl J Med 2014;371:1434–45.', 'Albert MS, Dell RB, Winters RW. Quantitative displacement of acid-base equilibrium in metabolic acidosis. Ann Intern Med 1967;66:312–22.', 'Brackett NC, Cohen JJ, Schwartz WB. Carbon dioxide titration curve of normal man: effect of increasing degrees of acute hypercapnia on acid-base equilibrium. N Engl J Med 1965;272:6–12.', 'Krapf R, Beeler I, Hertner D, Hulter HN. Chronic respiratory alkalosis: the effect of sustained hyperventilation on renal regulation of acid-base equilibrium. N Engl J Med 1991;324:1394–401.', 'Figge J, Jabor A, Kazda A, Fencl V. Anion gap and hypoalbuminemia. Crit Care Med 1998;26:1807–10.', 'Wrenn K. The delta (Δ) gap: an approach to mixed acid-base disorders. Ann Emerg Med 1990;19:1310–3.', 'Rastegar A. Use of the ΔAG/ΔHCO₃⁻ ratio in the diagnosis of mixed acid-base disorders. J Am Soc Nephrol 2007;18:2429–31.', 'Kraut JA, Madias NE. Serum anion gap: its uses and limitations in clinical medicine. Clin J Am Soc Nephrol 2007;2:162–74.', 'Batlle DC, Hizon M, Cohen E, Gutterman C, Gupta R. The use of the urinary anion gap in the diagnosis of hyperchloremic metabolic acidosis. N Engl J Med 1988;318:594–9.', 'Mehta AN, Emmett JB, Emmett M. GOLD MARK: an anion gap mnemonic for the 21st century. Lancet 2008;372:892.'];

  A.EXAMPLES = [
    { id: 'dka', label: 'Ketoacidosis with vomiting', v: { ph: '7.31', pco2: '29', hco3: '14', na: '138', cl: '88', alb: '4.2', lac: '1.8', glu: '520', bun: '28' } },
    { id: 'sepsis', label: 'Septic shock', v: { ph: '7.28', pco2: '24', hco3: '11', na: '137', cl: '104', alb: '2.2', lac: '9.5', glu: '132', bun: '34' } },
    { id: 'copd', label: 'COPD exacerbation', v: { ph: '7.25', pco2: '78', hco3: '33', na: '139', cl: '96', alb: '3.8', pao2: '58', fio2: '28', age: '68' } },
    { id: 'opioid', label: 'Opioid overdose', v: { ph: '7.21', pco2: '70', hco3: '27', na: '140', cl: '103', pao2: '62', fio2: '21', age: '31' } },
    { id: 'asa', label: 'Salicylate', v: { ph: '7.45', pco2: '18', hco3: '12', na: '141', cl: '105', alb: '4.0', lac: '2.6', glu: '96' } },
    { id: 'diarrhoea', label: 'Diarrhoea', v: { ph: '7.29', pco2: '30', hco3: '14', na: '138', cl: '114', alb: '3.9', una: '30', uk: '25', ucl: '85' } },
    { id: 'vomit', label: 'Vomiting', v: { ph: '7.52', pco2: '48', hco3: '38', na: '136', cl: '86', alb: '4.0', ucl: '8' } },
    { id: 'methanol', label: 'Methanol', v: { ph: '7.12', pco2: '18', hco3: '6', na: '140', cl: '100', alb: '4.1', lac: '2.4', glu: '100', bun: '14', mosm: '345' } },
    { id: 'arrest', label: 'After a cardiac arrest', v: { ph: '6.98', pco2: '62', hco3: '14', na: '141', cl: '102', alb: '3.4', lac: '11' } }];

  root.PFT_ACID = A;
  if (typeof module !== 'undefined' && module.exports) module.exports = A;
})(typeof window !== 'undefined' ? window : globalThis);
