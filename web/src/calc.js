/* ------------------------------------------------------------------ scores and calculators, part 1: the engine and the first eighteen
   PFT_CALC holds each calculator as data: its fields, a calc(v) that returns the result, how it is scored, how to read it, pearls
   and sources. run(id, values) validates and computes; topic(id) turns a definition into a Learn page. No DOM; node-testable.
   Field types: n (a number with unit and range), b (a yes/no item worth p points), s (one of several options [value, label, points]).
   US units throughout: mg/dL for creatinine, bilirubin, urea nitrogen, glucose and cholesterol; g/dL for albumin and haemoglobin. */
(function (root) {
  'use strict';
  const C = {}, DEF = {}, ORDER = [];
  const num = (v) => { if (typeof v === 'number') return v; const x = parseFloat(String(v === undefined || v === null ? '' : v).trim().replace(',', '.')); return isFinite(x) ? x : NaN; };
  const ln = Math.log, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), r1 = (x) => Math.round(x * 10) / 10, r2 = (x) => Math.round(x * 100) / 100;
  const opt = (f, v) => { const cur = v[f.id] === undefined || v[f.id] === '' ? f.o[f.d || 0][0] : v[f.id]; return f.o.filter(o => String(o[0]) === String(cur))[0] || f.o[f.d || 0]; };
  /* points from every yes/no item and every option that carries points */
  const pts = (def, v) => def.fields.reduce((n, f) => n + (f.t === 'b' ? (v[f.id] ? (f.p || 0) : 0) : f.t === 's' && f.o[0].length > 2 ? opt(f, v)[2] : 0), 0);
  const sel = (def, v, id) => opt(def.fields.filter(f => f.id === id)[0], v)[0];
  /* a step function: the points of the last threshold the value has reached */
  const cut = (x, steps, base) => steps.reduce((p, s) => (x >= s[0] ? s[1] : p), base || 0);
  const R = (val, band, cls, text, extra, unit) => ({ val: val, band: band, cls: cls, text: text, extra: extra || [], unit: unit || '' });
  const add = (id, def) => { def.id = id; DEF[id] = def; ORDER.push(id); };
  C.num = num; C.cut = cut; C.pts = pts; C.DEF = DEF; C.ORDER = ORDER; C.add = add; C.R = R; C.opt = opt; C.sel = sel;
  C.GROUPS = [['liver', 'Liver and gut'], ['heart', 'Heart'], ['clot', 'Clots and bleeding'], ['lung', 'Lung'], ['icu', 'ICU and brain'], ['kidney', 'Kidney and electrolytes']];

  /* run a calculator: { need: [labels] } while numbers are missing, { error } when one is out of range, otherwise its result */
  C.run = function (id, raw) {
    const def = DEF[id]; if (!def) return null; const v = Object.assign({}, raw || {}), need = [];
    for (const f of def.fields) { if (f.t !== 'n') continue; const blank = v[f.id] === undefined || String(v[f.id]).trim() === '', x = num(v[f.id]);
      if (blank) { if (!f.opt) need.push(f.l); v[f.id] = NaN; continue; }
      if (!isFinite(x)) return { error: f.l + ': a number is needed' };
      if ((f.min !== undefined && x < f.min) || (f.max !== undefined && x > f.max)) return { error: f.l + ' between ' + f.min + ' and ' + f.max + (f.u ? ' ' + f.u : '') };
      v[f.id] = x; }
    if (need.length) return { need: need };
    return def.calc(v, def);
  };
  C.max = (id) => { const d = DEF[id]; return d.fields.reduce((n, f) => n + (f.t === 'b' ? Math.max(0, f.p || 0) : f.t === 's' && f.o[0].length > 2 ? Math.max.apply(null, f.o.map(o => o[2])) : 0), 0); };

  const B = (id, l, p) => ({ id: id, t: 'b', l: l, p: p });
  const Nf = (id, l, u, min, max, ph, optional) => ({ id: id, t: 'n', l: l, u: u, min: min, max: max, ph: ph, opt: !!optional });
  const Sf = (id, l, o, d) => ({ id: id, t: 's', l: l, o: o, d: d || 0 });
  const SEX = Sf('sex', 'Sex', [['m', 'Male'], ['f', 'Female']]);
  C.B = B; C.Nf = Nf; C.Sf = Sf; C.SEX = SEX;

  /* ================================================================== liver and gut */
  C.meld = function (v) {
    const b = Math.max(1, v.bili), i = Math.max(1, v.inr), c = v.dial ? 4 : clamp(v.cr, 1, 4), na = clamp(v.na, 125, 137);
    const meld = clamp(Math.round(10 * r1(0.957 * ln(c) + 0.378 * ln(b) + 1.120 * ln(i) + 0.643)), 6, 40);   /* OPTN: round to a tenth, then × 10 */
    const meldna = meld > 11 ? clamp(Math.round(meld + 1.32 * (137 - na) - 0.033 * meld * (137 - na)), 6, 40) : meld;
    let m3 = null;
    if (isFinite(v.alb)) { const c3 = v.dial ? 3 : clamp(v.cr, 1, 3), a = clamp(v.alb, 1.5, 3.5);
      m3 = clamp(Math.round((v.sex === 'f' ? 1.33 : 0) + 4.56 * ln(b) + 0.82 * (137 - na) - 0.24 * (137 - na) * ln(b) + 9.09 * ln(i) + 11.14 * ln(c3) + 1.85 * (3.5 - a) - 1.83 * (3.5 - a) * ln(c3) + 6), 6, 40); }
    return { meld: meld, meldna: meldna, meld3: m3 };
  };
  add('meld', { g: 'liver', title: 'MELD, MELD-Na and MELD 3.0', short: 'MELD-Na', kicker: 'Three-month mortality in cirrhosis, and the number that orders the transplant list',
    lead: 'The Model for End-stage Liver Disease turns bilirubin, INR and creatinine into a score from 6 to 40. MELD-Na added sodium in 2016. MELD 3.0, which US allocation has used since 2023, adds albumin and sex and lowers the ceiling on creatinine.',
    fields: [Nf('bili', 'Bilirubin', 'mg/dL', 0.1, 60, '3.2'), Nf('inr', 'INR', '', 0.5, 15, '1.8'), Nf('cr', 'Creatinine', 'mg/dL', 0.1, 20, '1.4'), Nf('na', 'Sodium', 'mEq/L', 100, 170, '131'), Nf('alb', 'Albumin, for MELD 3.0', 'g/dL', 0.5, 6, '2.8', true), SEX, B('dial', 'Dialysis twice, or 24 h of CVVHD, in the past week', 0)],
    ex: { bili: '3.2', inr: '1.8', cr: '1.4', na: '131', alb: '2.8', sex: 'f' },
    calc: (v) => { const m = C.meld(Object.assign({}, v, { sex: v.sex || 'm' })), s = m.meldna, mort = s >= 40 ? '71%' : s >= 30 ? '53%' : s >= 20 ? '20%' : s >= 10 ? '6%' : '2%';
      return R(s, s >= 30 ? 'Very high' : s >= 20 ? 'High' : s >= 15 ? 'Transplant benefit begins' : 'Lower', s >= 20 ? 'v2' : s >= 15 ? 'v1' : 'v0', 'MELD-Na ' + s + '. Three-month mortality without a transplant is about ' + mort + ' at this level. Survival benefit from transplantation starts at around 15.', [['MELD', String(m.meld)], ['MELD-Na', String(s)], ['MELD 3.0', m.meld3 === null ? 'needs albumin' : String(m.meld3)]]); },
    how: [['MELD', '10 × (0.957 ln creatinine + 0.378 ln bilirubin + 1.120 ln INR + 0.643)'], ['Bounds', 'Values under 1.0 are set to 1.0; creatinine is capped at 4.0, and set to 4.0 on dialysis; the score runs from 6 to 40'], ['MELD-Na', 'MELD + 1.32 (137 − Na) − 0.033 × MELD × (137 − Na), with sodium held between 125 and 137; applied when MELD is above 11'],
      ['MELD 3.0', '1.33 if female + 4.56 ln bilirubin + 0.82 (137 − Na) − 0.24 (137 − Na) ln bilirubin + 9.09 ln INR + 11.14 ln creatinine + 1.85 (3.5 − albumin) − 1.83 (3.5 − albumin) ln creatinine + 6; creatinine capped at 3.0, albumin held between 1.5 and 3.5']],
    read: [['Under 10', 'Three-month mortality about 2%'], ['10–19', 'About 6%'], ['20–29', 'About 20%'], ['30–39', 'About 53%'], ['40', 'About 71%']],
    pearls: ['Warfarin raises the INR and so the score, without the liver being worse.', 'A low sodium adds most when the MELD is low: at a MELD of 12, a sodium of 125 adds about eleven points.', 'MELD 3.0 gives women 1.33 points to offset the lower creatinine that a smaller muscle mass produces.', 'Above 20, elective surgery carries a prohibitive risk; above 15, think about a transplant referral.'],
    src: ['Kamath PS, Wiesner RH, Malinchoc M, et al. A model to predict survival in patients with end-stage liver disease. Hepatology 2001;33:464–70.', 'Wiesner R, Edwards E, Freeman R, et al. Model for end-stage liver disease (MELD) and allocation of donor livers. Gastroenterology 2003;124:91–6.', 'Kim WR, Biggins SW, Kremers WK, et al. Hyponatremia and mortality among patients on the liver-transplant waiting list. N Engl J Med 2008;359:1018–26.', 'Kim WR, Mannalithara A, Heimbach JK, et al. MELD 3.0: the Model for End-stage Liver Disease updated for the modern era. Gastroenterology 2021;161:1887–95.'] });

  add('child', { g: 'liver', title: 'Child-Pugh class', short: 'Child-Pugh', kicker: 'Five items, three classes: the older score, still the one that decides surgery and drug doses',
    lead: 'Child-Pugh grades cirrhosis from two bedside findings and three blood tests. It is cruder than MELD but it is the language of hepatology drug labels, of surgical risk and of the Barcelona staging for liver cancer.',
    fields: [Nf('bili', 'Bilirubin', 'mg/dL', 0.1, 60, '2.4'), Nf('alb', 'Albumin', 'g/dL', 0.5, 6, '3.0'), Nf('inr', 'INR', '', 0.5, 15, '1.9'), Sf('asc', 'Ascites', [['1', 'None', 1], ['2', 'Slight, or controlled by diuretics', 2], ['3', 'Moderate to severe, or refractory', 3]]), Sf('enc', 'Encephalopathy', [['1', 'None', 1], ['2', 'Grade 1–2', 2], ['3', 'Grade 3–4', 3]])],
    ex: { bili: '2.4', alb: '3.0', inr: '1.9', asc: '2', enc: '1' },
    calc: (v, d) => { const s = pts(d, v) + (v.bili > 3 ? 3 : v.bili >= 2 ? 2 : 1) + (v.alb < 2.8 ? 3 : v.alb <= 3.5 ? 2 : 1) + (v.inr > 2.3 ? 3 : v.inr >= 1.7 ? 2 : 1), k = s >= 10 ? 'C' : s >= 7 ? 'B' : 'A';
      return R(s, 'Class ' + k, k === 'C' ? 'v2' : k === 'B' ? 'v1' : 'v0', k === 'A' ? 'Well-compensated. One-year survival near 100%, two-year about 85%. Abdominal surgery carries a mortality of about 10%.' : k === 'B' ? 'Significant functional compromise. One-year survival about 80%, two-year about 60%. Operative mortality about 30%.' : 'Decompensated. One-year survival about 45%, two-year about 35%. Operative mortality 70% or more; this is transplant territory.', [['Points', s + ' of 15'], ['Class', k]]); },
    how: [['Bilirubin', 'Under 2 mg/dL: 1 · 2–3: 2 · over 3: 3'], ['Albumin', 'Over 3.5 g/dL: 1 · 2.8–3.5: 2 · under 2.8: 3'], ['INR', 'Under 1.7: 1 · 1.7–2.3: 2 · over 2.3: 3'], ['Ascites', 'None: 1 · slight: 2 · moderate or worse: 3'], ['Encephalopathy', 'None: 1 · grade 1–2: 2 · grade 3–4: 3']],
    read: [['5–6', 'Class A'], ['7–9', 'Class B'], ['10–15', 'Class C']],
    pearls: ['Two of the five items are judgements, so two doctors can disagree by a class.', 'In primary biliary cholangitis and sclerosing cholangitis the bilirubin cut-offs are higher: 4 and 10 mg/dL.', 'Many drug labels dose by Child-Pugh class, not MELD.'],
    src: ['Pugh RNH, Murray-Lyon IM, Dawson JL, Pietroni MC, Williams R. Transection of the oesophagus for bleeding oesophageal varices. Br J Surg 1973;60:646–9.', 'Mansour A, Watson W, Shayani V, Pickleman J. Abdominal operations in patients with cirrhosis: still a major surgical challenge. Surgery 1997;122:730–5.'] });

  add('maddrey', { g: 'liver', title: 'Maddrey discriminant function', short: 'Maddrey', kicker: 'Alcohol-associated hepatitis: is this severe enough for steroids?',
    lead: 'The discriminant function picks out the patients with alcohol-associated hepatitis whose short-term mortality is high enough to justify prednisolone. It needs the prothrombin time in seconds and the laboratory’s control value, not the INR.',
    fields: [Nf('pt', 'Prothrombin time', 's', 8, 120, '21'), Nf('ptc', 'Control prothrombin time', 's', 8, 20, '12'), Nf('bili', 'Bilirubin', 'mg/dL', 0.1, 60, '14')], ex: { pt: '21', ptc: '12', bili: '14' },
    calc: (v) => { const s = r1(4.6 * (v.pt - v.ptc) + v.bili); return R(s, s >= 32 ? 'Severe' : 'Not severe', s >= 32 ? 'v2' : 'v0', s >= 32 ? '32 or more: one-month mortality of 30–50% without treatment. Consider prednisolone 40 mg daily if there is no uncontrolled infection or bleeding, and check the response at day 7 with the Lille score.' : 'Under 32: short-term survival above 90% with supportive care; steroids are not indicated.'); },
    how: [['Formula', '4.6 × (prothrombin time − control, in seconds) + bilirubin in mg/dL']], read: [['Under 32', 'Not severe'], ['32 or more', 'Severe: consider steroids']],
    pearls: ['A MELD above 20 identifies much the same patients and is easier to calculate.', 'Steroids improve survival at one month, not at six months or a year.', 'Stop steroids at day 7 if the Lille score is above 0.45: the patient is not responding.'],
    src: ['Maddrey WC, Boitnott JK, Bedine MS, et al. Corticosteroid therapy of alcoholic hepatitis. Gastroenterology 1978;75:193–9.', 'Crabb DW, Im GY, Szabo G, Mellinger JL, Lucey MR. Diagnosis and treatment of alcohol-associated liver diseases: 2019 practice guidance from the AASLD. Hepatology 2020;71:306–33.'] });

  add('gbs', { g: 'liver', title: 'Glasgow-Blatchford score', short: 'Glasgow-Blatchford', kicker: 'Upper gastrointestinal bleeding: who needs an intervention, and who can go home',
    lead: 'The Blatchford score uses only what is known before endoscopy. Its strength is at the bottom: a score of 0 or 1 identifies patients who can safely be managed without admission.',
    fields: [Nf('bun', 'Urea nitrogen', 'mg/dL', 1, 300, '34'), Nf('hb', 'Haemoglobin', 'g/dL', 2, 22, '10.8'), SEX, Nf('sbp', 'Systolic pressure', 'mm Hg', 30, 300, '98'), Nf('hr', 'Heart rate', '/min', 20, 250, '108'), B('mel', 'Melaena', 1), B('syn', 'Syncope', 2), B('liv', 'Liver disease', 2), B('hf', 'Heart failure', 2)],
    ex: { bun: '34', hb: '10.8', sex: 'm', sbp: '98', hr: '108', mel: true },
    calc: (v, d) => { const f = (v.sex || 'm') === 'f', s = pts(d, v) + cut(v.bun, [[18.2, 2], [22.4, 3], [28, 4], [70, 6]]) + (f ? (v.hb < 10 ? 6 : v.hb < 12 ? 1 : 0) : (v.hb < 10 ? 6 : v.hb < 12 ? 3 : v.hb < 13 ? 1 : 0)) + (v.sbp < 90 ? 3 : v.sbp < 100 ? 2 : v.sbp < 110 ? 1 : 0) + (v.hr >= 100 ? 1 : 0);
      return R(s, s <= 1 ? 'Very low risk' : s >= 6 ? 'High risk' : 'Intermediate', s <= 1 ? 'v0' : s >= 6 ? 'v2' : 'v1', s <= 1 ? '0 or 1: outpatient management is reasonable, with early endoscopy arranged.' : s >= 6 ? '6 or more: over half of such patients needed a transfusion, endoscopic treatment or surgery. Admit and scope within 24 hours; sooner if unstable.' : 'Admit; endoscopy within 24 hours.', [['Score', s + ' of 23']]); },
    how: [['Urea nitrogen', '18.2–22.3: 2 · 22.4–27.9: 3 · 28–69: 4 · 70 or more: 6'], ['Haemoglobin, men', '12–12.9: 1 · 10–11.9: 3 · under 10: 6'], ['Haemoglobin, women', '10–11.9: 1 · under 10: 6'], ['Systolic pressure', '100–109: 1 · 90–99: 2 · under 90: 3'], ['Other', 'Pulse 100 or more: 1 · melaena: 1 · syncope: 2 · liver disease: 2 · heart failure: 2']],
    read: [['0–1', 'Can be managed as an outpatient'], ['2–5', 'Admit'], ['6 or more', 'More than half need an intervention']],
    pearls: ['It predicts the need for intervention, not death. The Rockall and AIMS65 scores do that.', 'A raised urea with a normal creatinine is itself a clue to an upper source.', 'Do not let a low score overrule a patient who looks unwell.'],
    src: ['Blatchford O, Murray WR, Blatchford M. A risk score to predict need for treatment for upper-gastrointestinal haemorrhage. Lancet 2000;356:1318–21.', 'Stanley AJ, Laine L, Dalton HR, et al. Comparison of risk scoring systems for patients presenting with upper gastrointestinal bleeding. BMJ 2017;356:i6432.'] });

  /* ================================================================== heart */
  /* 2013 pooled cohort equations: coefficients by sex and race, the cohort mean of the linear predictor, and ten-year baseline survival */
  C.PCE = { wf: { a: -29.799, a2: 4.884, tc: 13.540, atc: -3.114, hdl: -13.578, ahdl: 3.149, ts: 2.019, ats: 0, us: 1.957, aus: 0, sm: 7.574, asm: -1.665, dm: 0.661, mean: -29.18, s0: 0.9665 },
    bf: { a: 17.114, a2: 0, tc: 0.940, atc: 0, hdl: -18.920, ahdl: 4.475, ts: 29.291, ats: -6.432, us: 27.820, aus: -6.087, sm: 0.691, asm: 0, dm: 0.874, mean: 86.61, s0: 0.9533 },
    wm: { a: 12.344, a2: 0, tc: 11.853, atc: -2.664, hdl: -7.990, ahdl: 1.769, ts: 1.797, ats: 0, us: 1.764, aus: 0, sm: 7.837, asm: -1.795, dm: 0.658, mean: 61.18, s0: 0.9144 },
    bm: { a: 2.469, a2: 0, tc: 0.302, atc: 0, hdl: -0.307, ahdl: 0, ts: 1.916, ats: 0, us: 1.809, aus: 0, sm: 0.549, asm: 0, dm: 0.645, mean: 19.54, s0: 0.8954 } };
  C.pce = function (o) { const k = C.PCE[(o.race === 'b' ? 'b' : 'w') + (o.sex === 'f' ? 'f' : 'm')], A = ln(o.age), T = ln(o.tc), H = ln(o.hdl), Sb = ln(o.sbp);
    const x = k.a * A + k.a2 * A * A + k.tc * T + k.atc * A * T + k.hdl * H + k.ahdl * A * H + (o.bptx ? k.ts * Sb + k.ats * A * Sb : k.us * Sb + k.aus * A * Sb) + (o.smoke ? k.sm + k.asm * A : 0) + (o.dm ? k.dm : 0);
    return 100 * (1 - Math.pow(k.s0, Math.exp(x - k.mean))); };
  add('ascvd', { g: 'heart', title: 'ASCVD ten-year risk', short: 'ASCVD risk', kicker: 'The pooled cohort equations: heart attack or stroke in the next ten years',
    lead: 'The 2013 ACC/AHA equations estimate the ten-year risk of a first heart attack, coronary death or stroke in adults aged 40 to 79 who have no cardiovascular disease. The number starts the conversation about a statin; it does not end it.',
    fields: [Nf('age', 'Age', 'years', 40, 79, '58'), SEX, Sf('race', 'Race', [['w', 'White or other'], ['b', 'African American']]), Nf('tc', 'Total cholesterol', 'mg/dL', 130, 320, '212'), Nf('hdl', 'HDL cholesterol', 'mg/dL', 20, 100, '44'), Nf('sbp', 'Systolic pressure', 'mm Hg', 90, 200, '138'), B('bptx', 'On treatment for blood pressure', 0), B('dm', 'Diabetes', 0), B('smoke', 'Current smoker', 0)],
    ex: { age: '58', sex: 'm', race: 'w', tc: '212', hdl: '44', sbp: '138', bptx: true },
    calc: (v) => { const p = C.pce({ age: v.age, sex: v.sex || 'm', race: v.race || 'w', tc: v.tc, hdl: v.hdl, sbp: v.sbp, bptx: v.bptx, dm: v.dm, smoke: v.smoke }), s = r1(p);
      return R(s, s >= 20 ? 'High' : s >= 7.5 ? 'Intermediate' : s >= 5 ? 'Borderline' : 'Low', s >= 20 ? 'v2' : s >= 7.5 ? 'v1' : 'v0', s >= 20 ? '20% or more: a high-intensity statin is recommended.' : s >= 7.5 ? '7.5% to under 20%: a moderate-intensity statin is reasonable. If the decision is uncertain, a coronary calcium score of zero supports holding off.' : s >= 5 ? '5% to under 7.5%: discuss a statin if risk enhancers are present (family history, LDL 160 or more, chronic kidney disease, inflammatory disease).' : 'Under 5%: lifestyle; no statin on risk alone.', [], '%'); },
    how: [['Model', 'A Cox equation for each of four groups (white or African American, women or men), using the natural logs of age, total and HDL cholesterol and systolic pressure, with terms for treatment, smoking and diabetes'], ['Risk', '1 − S₀ ^ exp(sum − group mean), where S₀ is ten-year baseline survival: 0.9665, 0.9533, 0.9144 and 0.8954']],
    read: [['Under 5%', 'Low'], ['5% to under 7.5%', 'Borderline'], ['7.5% to under 20%', 'Intermediate'], ['20% or more', 'High']],
    pearls: ['It does not apply to anyone who already has cardiovascular disease, an LDL of 190 or more, or (for the statin decision) diabetes: they are treated regardless.', 'It overestimates in many modern cohorts and underestimates in South Asian and some other groups.', 'The AHA’s PREVENT equations (2023) drop race and add kidney function; they give lower numbers and are not interchangeable with these thresholds.', 'Age drives the result: almost every man over 65 crosses 7.5% on age alone.'],
    src: ['Goff DC, Lloyd-Jones DM, Bennett G, et al. 2013 ACC/AHA guideline on the assessment of cardiovascular risk. Circulation 2014;129(suppl 2):S49–73.', 'Arnett DK, Blumenthal RS, Albert MA, et al. 2019 ACC/AHA guideline on the primary prevention of cardiovascular disease. Circulation 2019;140:e596–646.'] });

  add('chads', { g: 'heart', title: 'CHA₂DS₂-VASc', short: 'CHA2DS2-VASc', kicker: 'Stroke risk in atrial fibrillation, and who should be anticoagulated',
    lead: 'The score counts the risk factors for stroke in non-valvular atrial fibrillation. It is at its best at the low end, where it identifies the few patients who do not need an anticoagulant.',
    fields: [Sf('age', 'Age', [['0', 'Under 65', 0], ['1', '65–74', 1], ['2', '75 or over', 2]]), Sf('sex', 'Sex', [['m', 'Male', 0], ['f', 'Female', 1]]), B('chf', 'Heart failure or reduced ejection fraction', 1), B('htn', 'Hypertension', 1), B('str', 'Previous stroke, TIA or embolism', 2), B('vasc', 'Vascular disease: infarct, peripheral arterial disease, aortic plaque', 1), B('dm', 'Diabetes', 1)],
    ex: { age: '1', sex: 'f', htn: true, dm: true },
    calc: (v, d) => { const s = pts(d, v), f = sel(d, v, 'sex') === 'f', nonsex = s - (f ? 1 : 0), risk = [0.2, 0.6, 2.2, 3.2, 4.8, 7.2, 9.7, 11.2, 10.8, 12.2][s];
      return R(s, nonsex >= 2 ? 'Anticoagulate' : nonsex === 1 ? 'Consider anticoagulation' : 'Low risk', nonsex >= 2 ? 'v2' : nonsex === 1 ? 'v1' : 'v0', (nonsex >= 2 ? 'Two or more risk factors other than female sex: oral anticoagulation is recommended, a direct oral anticoagulant in preference to warfarin.' : nonsex === 1 ? 'One risk factor other than female sex: anticoagulation is reasonable; weigh it with the patient.' : 'No risk factor other than sex: no anticoagulant is needed.') + ' Stroke rate about ' + risk + '% a year without treatment.', [['Score', s + ' of 9']]); },
    how: [['C', 'Congestive heart failure: 1'], ['H', 'Hypertension: 1'], ['A₂', 'Age 75 or over: 2'], ['D', 'Diabetes: 1'], ['S₂', 'Stroke, TIA or embolism: 2'], ['V', 'Vascular disease: 1'], ['A', 'Age 65–74: 1'], ['Sc', 'Female sex: 1']],
    read: [['0 in men, 1 in women', 'No anticoagulant'], ['1 in men, 2 in women', 'Consider'], ['2 or more in men, 3 or more in women', 'Anticoagulate']],
    pearls: ['Female sex is a risk modifier, not a risk factor: on its own it does not justify treatment.', 'It does not apply to mechanical valves or moderate to severe mitral stenosis, where warfarin is used regardless.', 'A high bleeding score is a list of things to fix, rarely a reason to withhold anticoagulation.'],
    src: ['Lip GYH, Nieuwlaat R, Pisters R, Lane DA, Crijns HJGM. Refining clinical risk stratification for predicting stroke and thromboembolism in atrial fibrillation using a novel risk factor-based approach. Chest 2010;137:263–72.', 'Joglar JA, Chung MK, Armbruster AL, et al. 2023 ACC/AHA/ACCP/HRS guideline for the diagnosis and management of atrial fibrillation. Circulation 2024;149:e1–156.', 'Friberg L, Rosenqvist M, Lip GYH. Evaluation of risk stratification schemes for ischaemic stroke and bleeding in 182 678 patients with atrial fibrillation. Eur Heart J 2012;33:1500–10.'] });

  add('hasbled', { g: 'heart', title: 'HAS-BLED', short: 'HAS-BLED', kicker: 'Bleeding risk on an anticoagulant: a list of things to correct',
    lead: 'HAS-BLED estimates the yearly risk of major bleeding in patients anticoagulated for atrial fibrillation. Most of its items can be changed, which is the point of calculating it.',
    fields: [B('htn', 'Uncontrolled hypertension, systolic over 160', 1), B('ren', 'Renal disease: dialysis, transplant or creatinine over 2.26 mg/dL', 1), B('liv', 'Liver disease: cirrhosis, or bilirubin over twice and enzymes over three times normal', 1), B('str', 'Previous stroke', 1), B('bld', 'Previous major bleeding, or a predisposition', 1), B('inr', 'Labile INR on warfarin', 1), B('age', 'Age over 65', 1), B('drug', 'Antiplatelet drug or NSAID', 1), B('alc', 'Alcohol, eight or more drinks a week', 1)],
    ex: { htn: true, age: true, drug: true },
    calc: (v, d) => { const s = pts(d, v), risk = [1.1, 1.0, 1.9, 3.7, 8.7, 12.5][Math.min(5, s)]; return R(s, s >= 3 ? 'High' : s === 2 ? 'Moderate' : 'Low', s >= 3 ? 'v2' : s === 2 ? 'v1' : 'v0', 'Major bleeding about ' + risk + '% a year. ' + (s >= 3 ? 'Three or more: review more often, and correct what can be corrected: the pressure, the aspirin, the alcohol.' : 'Anticoagulation is usually still the right decision.'), [['Score', s + ' of 9']]); },
    how: [['H', 'Hypertension, uncontrolled: 1'], ['A', 'Abnormal renal or liver function: 1 each'], ['S', 'Stroke: 1'], ['B', 'Bleeding: 1'], ['L', 'Labile INR: 1'], ['E', 'Elderly, over 65: 1'], ['D', 'Drugs or alcohol: 1 each']],
    read: [['0–1', 'Low: about 1% a year'], ['2', 'Moderate: about 2%'], ['3 or more', 'High: 4% and upward']],
    pearls: ['Stroke risk and bleeding risk rise together; the net benefit of anticoagulation is usually greatest in the patients with the highest scores.', 'The labile-INR item only applies to warfarin.'],
    src: ['Pisters R, Lane DA, Nieuwlaat R, de Vos CB, Crijns HJGM, Lip GYH. A novel user-friendly score (HAS-BLED) to assess 1-year risk of major bleeding in patients with atrial fibrillation. Chest 2010;138:1093–100.'] });

  add('heart', { g: 'heart', title: 'HEART score', short: 'HEART', kicker: 'Chest pain in the emergency department: six-week risk of a major cardiac event',
    lead: 'History, ECG, Age, Risk factors and Troponin, each scored 0 to 2. A low score with a normal troponin supports early discharge.',
    fields: [Sf('hx', 'History', [['0', 'Slightly suspicious', 0], ['1', 'Moderately suspicious', 1], ['2', 'Highly suspicious', 2]]), Sf('ecg', 'ECG', [['0', 'Normal', 0], ['1', 'Non-specific repolarisation change, bundle branch block, paced', 1], ['2', 'Significant ST deviation', 2]]), Sf('age', 'Age', [['0', 'Under 45', 0], ['1', '45–64', 1], ['2', '65 or over', 2]]),
      Sf('rf', 'Risk factors', [['0', 'None', 0], ['1', 'One or two', 1], ['2', 'Three or more, or known atherosclerosis', 2]]), Sf('tn', 'Troponin', [['0', 'Normal', 0], ['1', 'One to three times the limit', 1], ['2', 'More than three times', 2]])],
    ex: { hx: '1', ecg: '0', age: '1', rf: '1', tn: '0' },
    calc: (v, d) => { const s = pts(d, v); return R(s, s >= 7 ? 'High' : s >= 4 ? 'Moderate' : 'Low', s >= 7 ? 'v2' : s >= 4 ? 'v1' : 'v0', s >= 7 ? '7–10: a major cardiac event within six weeks in half or more. Admit; early invasive strategy.' : s >= 4 ? '4–6: events in 12–17%. Admit for observation, serial troponin and non-invasive testing.' : '0–3: events in under 2%. Discharge is reasonable if a repeat troponin is normal.', [['Score', s + ' of 10']]); },
    how: [['Each of five items', '0, 1 or 2 points'], ['Risk factors', 'Hypertension, cholesterol, diabetes, obesity (BMI over 30), smoking within three months, family history of premature coronary disease']],
    read: [['0–3', 'Low: under 2%'], ['4–6', 'Moderate: 12–17%'], ['7–10', 'High: 50–65%']],
    pearls: ['The history item is subjective and is where two clinicians differ.', 'A positive troponin puts the patient outside the low-risk pathway whatever the total.', 'The HEART pathway adds a second troponin at three hours to the low-risk group.'],
    src: ['Six AJ, Backus BE, Kelder JC. Chest pain in the emergency room: value of the HEART score. Neth Heart J 2008;16:191–6.', 'Backus BE, Six AJ, Kelder JC, et al. A prospective validation of the HEART score for chest pain patients at the emergency department. Int J Cardiol 2013;168:2153–8.'] });

  add('rcri', { g: 'heart', title: 'Revised cardiac risk index', short: 'RCRI', kicker: 'Cardiac complications of non-cardiac surgery, from six yes-or-no questions',
    lead: 'The index of Lee and colleagues estimates the risk of infarction, cardiac arrest or cardiac death around major non-cardiac surgery. It is the screening step in most pre-operative pathways.',
    fields: [B('surg', 'High-risk surgery: intraperitoneal, intrathoracic or suprainguinal vascular', 1), B('ihd', 'Ischaemic heart disease', 1), B('hf', 'Heart failure', 1), B('cva', 'Stroke or TIA', 1), B('ins', 'Diabetes treated with insulin', 1), B('cr', 'Creatinine over 2 mg/dL', 1)], ex: { surg: true, ins: true },
    calc: (v, d) => { const s = pts(d, v), risk = ['3.9', '6.0', '10.1', '15'][Math.min(3, s)]; return R(s, s >= 2 ? 'Elevated' : s === 1 ? 'Intermediate' : 'Low', s >= 2 ? 'v2' : s === 1 ? 'v1' : 'v0', 'Major cardiac event within 30 days in about ' + risk + '% (pooled modern cohorts). ' + (s >= 1 ? 'With one or more, measure a natriuretic peptide before surgery and a troponin for two to three days afterwards.' : 'No further cardiac testing on the score alone.'), [['Score', s + ' of 6']]); },
    how: [['Each of six items', '1 point']], read: [['0', 'About 4%'], ['1', 'About 6%'], ['2', 'About 10%'], ['3 or more', 'About 15%']],
    pearls: ['The original 1999 rates (0.4%, 0.9%, 6.6%, 11%) predate routine troponin measurement and are too low.', 'It underestimates in vascular surgery.', 'It says nothing about pulmonary complications: use ARISCAT for those.'],
    src: ['Lee TH, Marcantonio ER, Mangione CM, et al. Derivation and prospective validation of a simple index for prediction of cardiac risk of major noncardiac surgery. Circulation 1999;100:1043–9.', 'Duceppe E, Parlow J, MacDonald P, et al. Canadian Cardiovascular Society guidelines on perioperative cardiac risk assessment and management for patients who undergo noncardiac surgery. Can J Cardiol 2017;33:17–32.'] });

  add('qtc', { g: 'heart', title: 'Corrected QT interval', short: 'QTc', kicker: 'Bazett, Fridericia, Framingham and Hodges from one measurement',
    lead: 'The QT shortens as the heart speeds up, so it is corrected to a rate of 60. Bazett’s formula is the one the ECG machine prints and it overcorrects at fast rates, which is when the question usually comes up in the ICU.',
    fields: [Nf('qt', 'QT interval', 'ms', 200, 800, '400'), Nf('hr', 'Heart rate', '/min', 30, 220, '104')], ex: { qt: '400', hr: '104' },
    calc: (v) => { const rr = 60 / v.hr, baz = v.qt / Math.sqrt(rr), fri = v.qt / Math.cbrt(rr), fra = v.qt + 154 * (1 - rr), hod = v.qt + 1.75 * (v.hr - 60), s = Math.round(fri);
      return R(s, s > 500 ? 'Markedly prolonged' : s > 460 ? 'Prolonged' : 'Normal', s > 500 ? 'v2' : s > 460 ? 'v1' : 'v0', (s > 500 ? 'Over 500 ms: the risk of torsades de pointes rises steeply. Stop offending drugs, correct potassium and magnesium, monitor.' : s > 460 ? 'Prolonged (normal up to about 450 in men and 460 in women). Review the drug chart and the electrolytes.' : 'Within the normal range.') + ' Fridericia is shown; at this rate Bazett gives ' + Math.round(baz) + '.', [['Fridericia', Math.round(fri) + ' ms'], ['Bazett', Math.round(baz) + ' ms'], ['Framingham', Math.round(fra) + ' ms'], ['Hodges', Math.round(hod) + ' ms']], 'ms'); },
    how: [['Bazett', 'QT ÷ √RR'], ['Fridericia', 'QT ÷ ∛RR'], ['Framingham', 'QT + 154 × (1 − RR)'], ['Hodges', 'QT + 1.75 × (rate − 60)'], ['RR', '60 ÷ heart rate, in seconds']],
    read: [['Up to 450 (men), 460 (women)', 'Normal'], ['To 500', 'Prolonged'], ['Over 500, or a rise of 60', 'High risk of torsades']],
    pearls: ['Above 100 a minute Bazett overcorrects by 20–60 ms. Use Fridericia.', 'Measure in lead II or V5, from the start of the QRS to where the tangent of the T wave’s downslope meets the baseline.', 'With a wide QRS, subtract the excess over 100 ms, or follow the JT interval.', 'Magnesium treats torsades whatever the level.'],
    src: ['Rautaharju PM, Surawicz B, Gettes LS. AHA/ACCF/HRS recommendations for the standardization and interpretation of the electrocardiogram: part IV. Circulation 2009;119:e241–50.', 'Vandenberk B, Vandael E, Robyns T, et al. Which QT correction formulae to use for QT monitoring? J Am Heart Assoc 2016;5:e003264.'] });

  /* ================================================================== clots and bleeding */
  add('wellspe', { g: 'clot', title: 'Wells score for pulmonary embolism', short: 'Wells PE', kicker: 'Pre-test probability, and so D-dimer or scan',
    lead: 'Seven items give the probability of pulmonary embolism before any test. The two-tier reading decides between a D-dimer and going straight to imaging.',
    fields: [B('dvt', 'Clinical signs of deep vein thrombosis', 3), B('alt', 'Pulmonary embolism is the most likely diagnosis', 3), B('hr', 'Heart rate over 100', 1.5), B('imm', 'Immobilised for three days, or surgery within four weeks', 1.5), B('prev', 'Previous thrombosis or embolism', 1.5), B('haem', 'Haemoptysis', 1), B('ca', 'Cancer, treated within six months or palliative', 1)],
    ex: { hr: true, imm: true, alt: true },
    calc: (v, d) => { const s = pts(d, v); return R(s, s > 4 ? 'PE likely' : 'PE unlikely', s > 4 ? 'v2' : s >= 2 ? 'v1' : 'v0', (s > 4 ? 'Over 4: go to CT pulmonary angiography; a D-dimer cannot exclude it.' : '4 or less: a negative D-dimer excludes pulmonary embolism. If it is positive, image.') + ' On the three-tier scale this is ' + (s > 6 ? 'high (about 38%)' : s >= 2 ? 'moderate (about 16%)' : 'low (about 1%)') + '.', [['Score', s + ' of 12.5']]); },
    how: [['Signs of DVT', '3'], ['PE the most likely diagnosis', '3'], ['Heart rate over 100', '1.5'], ['Immobilisation or recent surgery', '1.5'], ['Previous DVT or PE', '1.5'], ['Haemoptysis', '1'], ['Malignancy', '1']],
    read: [['4 or less', 'Unlikely: D-dimer'], ['Over 4', 'Likely: imaging'], ['Under 2 · 2–6 · over 6', 'Low · moderate · high']],
    pearls: ['The heaviest item is a judgement: whether another diagnosis is less likely than embolism.', 'In a low-probability patient, PERC can spare even the D-dimer.', 'An age-adjusted D-dimer cut-off (age × 10 ng/mL over 50) is valid with a score of 4 or less.'],
    src: ['Wells PS, Anderson DR, Rodger M, et al. Derivation of a simple clinical model to categorize patients’ probability of pulmonary embolism. Thromb Haemost 2000;83:416–20.', 'van Belle A, Büller HR, Huisman MV, et al. Effectiveness of managing suspected pulmonary embolism using an algorithm combining clinical probability, D-dimer testing, and computed tomography. JAMA 2006;295:172–9.'] });

  add('perc', { g: 'clot', title: 'PERC rule', short: 'PERC', kicker: 'Eight findings whose absence lets you stop looking for an embolism',
    lead: 'The pulmonary embolism rule-out criteria are for the patient you already think is at low risk (under 15%). If none of the eight is present, the chance of embolism is under 2% and no test is needed, not even a D-dimer.',
    fields: [B('age', 'Age 50 or over', 1), B('hr', 'Heart rate 100 or over', 1), B('sat', 'Saturation under 95% on room air', 1), B('leg', 'Unilateral leg swelling', 1), B('haem', 'Haemoptysis', 1), B('surg', 'Surgery or trauma within four weeks', 1), B('prev', 'Previous thrombosis or embolism', 1), B('oest', 'Oestrogen use', 1)], ex: {},
    calc: (v, d) => { const s = pts(d, v); return R(s, s === 0 ? 'PERC negative' : 'PERC positive', s === 0 ? 'v0' : 'v1', s === 0 ? 'None present: in a patient whose clinical probability is low, no further testing for pulmonary embolism is needed.' : s + ' present: the rule cannot be used. Go on to a D-dimer or imaging according to the Wells score.', [['Criteria present', s + ' of 8']]); },
    how: [['Each of eight criteria', 'Present or absent; any one makes the rule positive']], read: [['None', 'Stop, if the pre-test probability is low'], ['One or more', 'Test']],
    pearls: ['It only works downstream of a low gestalt probability. Applied to everyone, it misses embolisms.', 'Its purpose is to avoid the false-positive D-dimer and the scan that follows.'],
    src: ['Kline JA, Mitchell AM, Kabrhel C, Richman PB, Courtney DM. Clinical criteria to prevent unnecessary diagnostic testing in emergency department patients with suspected pulmonary embolism. J Thromb Haemost 2004;2:1247–55.', 'Freund Y, Cachanado M, Aubry A, et al. Effect of the pulmonary embolism rule-out criteria on subsequent thromboembolic events among low-risk emergency department patients (PROPER). JAMA 2018;319:559–66.'] });

  add('geneva', { g: 'clot', title: 'Revised Geneva score', short: 'Geneva', kicker: 'Pre-test probability of embolism without the judgement call',
    lead: 'The revised Geneva score does the same job as Wells using only objective items, which makes it reproducible between clinicians.',
    fields: [B('age', 'Age over 65', 1), B('prev', 'Previous thrombosis or embolism', 3), B('surg', 'Surgery or leg fracture within a month', 2), B('ca', 'Active cancer', 2), B('pain', 'Pain in one leg', 3), B('haem', 'Haemoptysis', 2), Sf('hr', 'Heart rate', [['0', 'Under 75', 0], ['3', '75–94', 3], ['5', '95 or over', 5]]), B('palp', 'Pain on deep palpation of a leg with oedema of that leg', 4)],
    ex: { age: true, hr: '5' },
    calc: (v, d) => { const s = pts(d, v); return R(s, s >= 11 ? 'High' : s >= 4 ? 'Intermediate' : 'Low', s >= 11 ? 'v2' : s >= 4 ? 'v1' : 'v0', s >= 11 ? '11 or more: embolism in about three-quarters. Image.' : s >= 4 ? '4–10: embolism in about 28%. D-dimer, then imaging if positive.' : '0–3: embolism in about 8%. A negative D-dimer excludes it.', [['Score', s + ' of 22']]); },
    how: [['Age over 65', '1'], ['Previous DVT or PE', '3'], ['Surgery or fracture within a month', '2'], ['Active malignancy', '2'], ['Unilateral leg pain', '3'], ['Haemoptysis', '2'], ['Heart rate 75–94', '3'], ['Heart rate 95 or over', '5'], ['Leg tenderness with oedema', '4']],
    read: [['0–3', 'Low: about 8%'], ['4–10', 'Intermediate: about 28%'], ['11 or more', 'High: about 74%']],
    pearls: ['Wells and Geneva perform alike; pick one and use it consistently.', 'A heart rate under 75 on a beta-blocker makes this score falsely reassuring.'],
    src: ['Le Gal G, Righini M, Roy PM, et al. Prediction of pulmonary embolism in the emergency department: the revised Geneva score. Ann Intern Med 2006;144:165–71.'] });

  add('pesi', { g: 'clot', title: 'PESI and simplified PESI', short: 'PESI', kicker: 'A confirmed embolism: thirty-day mortality, and who can be treated at home',
    lead: 'The pulmonary embolism severity index is used after the diagnosis. Classes I and II, or a simplified score of zero, identify patients whose risk of death is low enough for early discharge.',
    fields: [Nf('age', 'Age', 'years', 18, 110, '72'), Sf('sex', 'Sex', [['m', 'Male', 10], ['f', 'Female', 0]]), B('ca', 'Cancer', 30), B('hf', 'Heart failure', 10), B('lung', 'Chronic lung disease', 10), B('hr', 'Heart rate 110 or over', 20), B('sbp', 'Systolic pressure under 100', 30), B('rr', 'Respiratory rate 30 or over', 20), B('temp', 'Temperature under 36 °C', 20), B('ams', 'Altered mental state', 60), B('sat', 'Saturation under 90%', 20)],
    ex: { age: '72', sex: 'm', hr: true },
    calc: (v, d) => { const s = pts(d, v) + Math.round(v.age), k = s > 125 ? 'V' : s > 105 ? 'IV' : s > 85 ? 'III' : s > 65 ? 'II' : 'I', sp = (v.age > 80 ? 1 : 0) + (v.ca ? 1 : 0) + (v.hf || v.lung ? 1 : 0) + (v.hr ? 1 : 0) + (v.sbp ? 1 : 0) + (v.sat ? 1 : 0), mort = { I: '0–1.6%', II: '1.7–3.5%', III: '3.2–7.1%', IV: '4.0–11.4%', V: '10–24.5%' }[k];
      return R(s, 'Class ' + k, k === 'I' || k === 'II' ? 'v0' : k === 'III' ? 'v1' : 'v2', 'Thirty-day mortality ' + mort + '. ' + (k === 'I' || k === 'II' ? 'Low risk: outpatient or early-discharge treatment is reasonable if the right ventricle and the home circumstances allow.' : 'Not low risk: admit, and look at the right ventricle and the troponin to separate intermediate-low from intermediate-high.') + ' Simplified PESI ' + sp + (sp === 0 ? ' (low risk: mortality about 1%).' : ' (not low risk: about 11%).'), [['PESI', s + ' points, class ' + k], ['Simplified PESI', String(sp)]]); },
    how: [['Age', 'In years'], ['Male sex', '10'], ['Cancer', '30'], ['Heart failure · chronic lung disease', '10 each'], ['Heart rate 110 or over', '20'], ['Systolic under 100', '30'], ['Respiratory rate 30 or over · temperature under 36 °C · saturation under 90%', '20 each'], ['Altered mental state', '60'], ['Simplified', 'One point each for age over 80, cancer, cardiopulmonary disease, heart rate, pressure and saturation']],
    read: [['65 or less', 'Class I'], ['66–85', 'Class II'], ['86–105', 'Class III'], ['106–125', 'Class IV'], ['Over 125', 'Class V']],
    pearls: ['A systolic pressure under 90 makes the embolism high-risk whatever the score.', 'PESI finds the patients who can go home; right-ventricular strain and troponin find the ones who may deteriorate.'],
    src: ['Aujesky D, Obrosky DS, Stone RA, et al. Derivation and validation of a prognostic model for pulmonary embolism. Am J Respir Crit Care Med 2005;172:1041–6.', 'Jiménez D, Aujesky D, Moores L, et al. Simplification of the pulmonary embolism severity index for prognostication in patients with acute symptomatic pulmonary embolism. Arch Intern Med 2010;170:1383–9.', 'Konstantinides SV, Meyer G, Becattini C, et al. 2019 ESC guidelines for the diagnosis and management of acute pulmonary embolism. Eur Heart J 2020;41:543–603.'] });

  add('wellsdvt', { g: 'clot', title: 'Wells score for deep vein thrombosis', short: 'Wells DVT', kicker: 'A swollen leg: D-dimer or ultrasound',
    lead: 'Nine findings add a point each and an alternative diagnosis takes two away. The result decides whether a negative D-dimer is enough to stop.',
    fields: [B('ca', 'Active cancer', 1), B('par', 'Paralysis, paresis or a recent plaster cast of the leg', 1), B('bed', 'Bedridden for three days, or major surgery within twelve weeks', 1), B('tend', 'Tenderness along the deep veins', 1), B('leg', 'Entire leg swollen', 1), B('calf', 'Calf more than 3 cm larger than the other side', 1), B('pit', 'Pitting oedema, confined to that leg', 1), B('coll', 'Collateral superficial veins, not varicose', 1), B('prev', 'Previous deep vein thrombosis', 1), B('alt', 'Another diagnosis at least as likely', -2)],
    ex: { calf: true, pit: true, bed: true },
    calc: (v, d) => { const s = pts(d, v); return R(s, s >= 2 ? 'DVT likely' : 'DVT unlikely', s >= 2 ? 'v2' : 'v0', s >= 2 ? '2 or more: go to compression ultrasound. If it is negative, a D-dimer decides whether to repeat it in a week.' : 'Under 2: a negative D-dimer excludes thrombosis. If positive, ultrasound.', [['Score', String(s)]]); },
    how: [['Each of nine findings', '1'], ['An alternative diagnosis as likely or more', '−2']], read: [['Under 2', 'Unlikely'], ['2 or more', 'Likely']],
    pearls: ['In an inpatient the D-dimer is almost always raised: scan on suspicion.', 'Cellulitis, a ruptured Baker’s cyst and a calf haematoma are the usual alternatives.'],
    src: ['Wells PS, Anderson DR, Rodger M, et al. Evaluation of D-dimer in the diagnosis of suspected deep-vein thrombosis. N Engl J Med 2003;349:1227–35.'] });

  add('fourt', { g: 'clot', title: '4Ts score for heparin-induced thrombocytopenia', short: '4Ts (HIT)', kicker: 'A falling platelet count on heparin: how likely is HIT?',
    lead: 'The 4Ts score is the gate to testing. A low score makes heparin-induced thrombocytopenia so unlikely that the antibody should not be sent, which matters because the antibody is often positive without the disease.',
    fields: [Sf('t1', 'Thrombocytopenia', [['2', 'Fall of more than 50% with a nadir of 20 or more', 2], ['1', 'Fall of 30–50%, or a nadir of 10–19', 1], ['0', 'Fall under 30%, or a nadir under 10', 0]], 2), Sf('t2', 'Timing of the fall', [['2', 'Days 5–10, or within a day after heparin in the past 30 days', 2], ['1', 'Consistent but unclear, after day 10, or within a day after heparin 30–100 days ago', 1], ['0', 'Within four days and no recent heparin', 0]], 2),
      Sf('t3', 'Thrombosis or other sequelae', [['2', 'New thrombosis, skin necrosis, or a systemic reaction to a bolus', 2], ['1', 'Progressive or recurrent thrombosis, red skin lesions, or suspected', 1], ['0', 'None', 0]], 2), Sf('t4', 'Other causes of thrombocytopenia', [['2', 'None apparent', 2], ['1', 'Possible', 1], ['0', 'Definite', 0]], 2)],
    ex: { t1: '2', t2: '2', t3: '0', t4: '1' },
    calc: (v, d) => { const s = pts(d, v); return R(s, s >= 6 ? 'High' : s >= 4 ? 'Intermediate' : 'Low', s >= 6 ? 'v2' : s >= 4 ? 'v1' : 'v0', s >= 6 ? '6–8: HIT in about two-thirds. Stop all heparin, start a non-heparin anticoagulant now, and send the tests.' : s >= 4 ? '4–5: HIT in about 14%. Stop heparin, use an alternative anticoagulant, and send the immunoassay.' : '0–3: HIT in under 1%. Do not test; look for another cause and continue heparin if it is needed.', [['Score', s + ' of 8']]); },
    how: [['Each of four items', '0, 1 or 2 points']], read: [['0–3', 'Low: under 1%'], ['4–5', 'Intermediate: about 14%'], ['6–8', 'High: about 64%']],
    pearls: ['In the ICU sepsis, drugs and devices nearly always count as a possible other cause.', 'Do not give platelets, and do not start warfarin until the count has recovered.', 'Flushes and heparin-coated lines count as heparin.'],
    src: ['Lo GK, Juhl D, Warkentin TE, Sigouin CS, Eichler P, Greinacher A. Evaluation of pretest clinical score (4 T’s) for the diagnosis of heparin-induced thrombocytopenia in two clinical settings. J Thromb Haemost 2006;4:759–65.', 'Cuker A, Gimotty PA, Crowther MA, Warkentin TE. Predictive value of the 4Ts scoring system for heparin-induced thrombocytopenia: a systematic review and meta-analysis. Blood 2012;120:4160–7.'] });

  add('padua', { g: 'clot', title: 'Padua prediction score', short: 'Padua', kicker: 'A medical inpatient: does this patient need thromboprophylaxis?',
    lead: 'Padua sorts hospitalised medical patients into those whose risk of venous thromboembolism justifies pharmacological prophylaxis and those in whom it does not.',
    fields: [B('ca', 'Active cancer', 3), B('prev', 'Previous venous thromboembolism', 3), B('mob', 'Reduced mobility for three days or more', 3), B('thr', 'Known thrombophilia', 3), B('surg', 'Trauma or surgery within a month', 2), B('age', 'Age 70 or over', 1), B('hf', 'Heart or respiratory failure', 1), B('mi', 'Acute myocardial infarction or ischaemic stroke', 1), B('inf', 'Acute infection or rheumatological disorder', 1), B('bmi', 'BMI 30 or over', 1), B('horm', 'Hormonal treatment', 1)],
    ex: { mob: true, hf: true, inf: true },
    calc: (v, d) => { const s = pts(d, v); return R(s, s >= 4 ? 'High risk' : 'Low risk', s >= 4 ? 'v2' : 'v0', s >= 4 ? '4 or more: thromboembolism in 11% without prophylaxis. Give pharmacological prophylaxis unless the bleeding risk forbids it.' : 'Under 4: thromboembolism in 0.3%. Pharmacological prophylaxis is not needed.', [['Score', s + ' of 20']]); },
    how: [['Cancer · previous VTE · reduced mobility · thrombophilia', '3 each'], ['Recent trauma or surgery', '2'], ['Age 70 or over · heart or respiratory failure · infarct or stroke · infection or rheumatological disease · obesity · hormones', '1 each']],
    read: [['Under 4', 'Low: 0.3%'], ['4 or more', 'High: 11% without prophylaxis']],
    pearls: ['Almost every ICU patient scores 4 or more.', 'Weigh it against bleeding: active ulcer, platelets under 50, recent bleeding.'],
    src: ['Barbar S, Noventa F, Rossetto V, et al. A risk assessment model for the identification of hospitalized medical patients at risk for venous thromboembolism: the Padua Prediction Score. J Thromb Haemost 2010;8:2450–7.'] });

  add('dic', { g: 'clot', title: 'ISTH score for overt DIC', short: 'DIC score', kicker: 'Four routine tests, in a patient with a cause',
    lead: 'The International Society on Thrombosis and Haemostasis score applies only when there is an underlying disorder known to cause disseminated intravascular coagulation: sepsis, trauma, malignancy, an obstetric catastrophe.',
    fields: [Sf('plt', 'Platelets', [['0', 'Over 100', 0], ['1', '50–100', 1], ['2', 'Under 50', 2]]), Sf('dd', 'D-dimer or fibrin degradation products', [['0', 'Not raised', 0], ['2', 'Moderately raised', 2], ['3', 'Strongly raised', 3]]), Sf('pt', 'Prothrombin time prolonged by', [['0', 'Under 3 s', 0], ['1', '3–6 s', 1], ['2', 'Over 6 s', 2]]), Sf('fib', 'Fibrinogen', [['0', 'Over 100 mg/dL', 0], ['1', 'Under 100 mg/dL', 1]])],
    ex: { plt: '1', dd: '3', pt: '1', fib: '0' },
    calc: (v, d) => { const s = pts(d, v); return R(s, s >= 5 ? 'Overt DIC' : 'Not overt DIC', s >= 5 ? 'v2' : 'v0', s >= 5 ? '5 or more: compatible with overt DIC. Treat the cause; transfuse for bleeding or before procedures, not for numbers. Repeat daily.' : 'Under 5: suggestive at most. Repeat in one to two days, since the trend is more useful than one value.', [['Score', s + ' of 8']]); },
    how: [['Platelets (× 10⁹/L)', 'Over 100: 0 · 50–100: 1 · under 50: 2'], ['D-dimer', 'Normal: 0 · moderate rise: 2 · strong rise: 3'], ['Prothrombin time', 'Prolonged under 3 s: 0 · 3–6 s: 1 · over 6 s: 2'], ['Fibrinogen', 'Over 100 mg/dL: 0 · under: 1']],
    read: [['Under 5', 'Not overt; repeat'], ['5 or more', 'Overt DIC']],
    pearls: ['Fibrinogen is an acute-phase protein and is often normal in septic DIC; a falling value matters more than a low one.', 'Liver failure produces the same numbers. A normal factor VIII points to the liver.'],
    src: ['Taylor FB, Toh CH, Hoots WK, Wada H, Levi M. Towards definition, clinical and laboratory criteria, and a scoring system for disseminated intravascular coagulation. Thromb Haemost 2001;86:1327–30.'] });

  root.PFT_CALC = C;
  if (typeof module !== 'undefined' && module.exports) module.exports = C;
})(typeof window !== 'undefined' ? window : globalThis);
