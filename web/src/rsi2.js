/* ------------------------------------------------------------------ rapid sequence intubation, part 2: the pages
   Twelve Learn pages built on PFT_RSI, filed as one group in the Procedures area after the airway procedures. The widgets named
   here are drawn by src/ui_4w_rsi.js. A block { find } draws nothing: it lets the home search read what a widget shows. */
(function (root) {
  'use strict';
  const R = root.PFT_RSI, K = root.PFT_PROC, S = R.SRC, T = {};
  const NOTE = { note: 'A study aid for a fellow in training. Doses and thresholds differ between hospitals; the local protocol and the supervising physician govern what is done.' };
  const flat = (a) => a.reduce((x, y) => x.concat(y), []).join(' ');

  T.rsi_start = { title: 'Rapid sequence intubation', short: 'RSI: the sequence', kicker: 'Nine steps, from the decision to the first ten minutes on the ventilator', blocks: [
    { p: 'Rapid sequence intubation is an induction agent and a paralytic given back to back to a patient who has been preoxygenated, so that the tube goes in during one short, planned apnoea. In the critically ill the view is rarely what goes wrong. In a study of 2,964 emergency intubations in 29 countries, 45.2% of patients had a major complication: the circulation became unstable in 42.6%, the saturation fell below 80% in 9.3%, and 3.1% had a cardiac arrest. Most of the sequence exists to prevent those three things.' },
    { widget: 'rsitime', cls: 'full' },
    { h: 'What “rapid sequence” means now', ul: [
      'Both drugs, one straight after the other, each at a full dose. That part has not changed.',
      'No mask ventilation during the apnoea used to be part of the definition. In the critically ill, gentle ventilation between induction and laryngoscopy halves severe hypoxaemia without more aspiration.',
      'Cricoid pressure used to be part of it too. In a trial of 3,472 patients aspiration was no more frequent without it (0.5% against 0.6%), and it worsened the view.',
      'It is not the only technique. Keep the patient breathing when the anatomy is the danger. Give ketamine first when the patient will not accept oxygen. Give no drugs at all in cardiac arrest.'] },
    { h: 'What the guideline says', table: { head: ['Question', 'Society of Critical Care Medicine, 2023', 'Strength'], rows: [
      ['Position', 'Head and torso inclined (semi-Fowler)', 'Suggestion; very low-quality evidence'],
      ['Preoxygenation', 'High-flow nasal oxygen when laryngoscopy is expected to be hard; non-invasive ventilation when PaO2/FiO2 is under 150', 'Suggestions; low'],
      ['The agitated patient', 'Medication-assisted preoxygenation when a mask is not tolerated', 'Suggestion; very low'],
      ['The stomach', 'Decompress by tube when regurgitation is likely and the benefit outweighs the risk', 'Best practice'],
      ['Fluid or vasopressor for hypotension', 'Not enough evidence to prefer one', 'No recommendation'],
      ['Induction agent', 'Give one whenever a paralytic is given', 'Best practice'],
      ['Etomidate or another agent', 'No difference in mortality or hypotension', 'Suggestion; moderate'],
      ['Steroids after etomidate', 'Do not give them for that reason', 'Suggestion; low'],
      ['Paralytic', 'Give one whenever an induction agent is given', 'Recommendation; low'],
      ['Which paralytic', 'Rocuronium or succinylcholine when succinylcholine is not contraindicated', 'Suggestion; low']] } },
    { h: 'Pearls', ul: [
      'The patient who needs the tube most tolerates the attempt least. Resuscitation comes before induction.',
      'First-attempt success matters because complications rise with every further attempt.',
      'Say the plan aloud, including what you will do when it fails.',
      'One person watches the monitor and the clock and does nothing else.',
      'The tube is the start of the next ten minutes, when most of the hypotension happens.'] },
    { go: [['proc_rsi', 'Tracheal intubation: checklist and one-pager', 'the page to have open at the bedside'], ['rsi_assess', 'How hard will this be', 'anatomy and physiology'], ['rsi_preox', 'Preoxygenation', 'and the safe apnoea time'], ['rsi_dose', 'Drug doses by weight', 'the calculator'], ['rsi_fail', 'When the tube does not go in', 'plans A to D']] },
    NOTE, { src: [S.sccm, S.rev, S.intube, S.prevent, S.iris, S.das18] },
    { find: flat(R.TIMELINE.map(x => [x.name, x.aim, x.trap].concat(x.todo))) }] };

  T.rsi_assess = { title: 'How hard will this be', short: 'Assessing the airway', kicker: 'Two questions: will the view be difficult, and will the patient survive the attempt', blocks: [
    { p: 'An airway can be difficult because of its shape or because of the patient’s physiology. The first makes the tube hard to pass. The second means that even an easy tube can end in an arrest. Ask both questions before any drug is drawn up, because the answers change the drugs, the people in the room and sometimes the whole plan.' },
    { h: 'Anatomy: the MACOCHA score', p: 'Seven items, scored at the bedside of an ICU patient. In the cohort that produced it intubation was difficult in 11.3%, and a score of 3 or more picked those patients out.' },
    { widget: 'rsimacocha', cls: 'full' },
    { h: 'Ten more seconds of looking', ul: [
      'Mouth: three of the patient’s fingers between the teeth, three from chin to hyoid, two from hyoid to thyroid notch.',
      'Face: a beard, no teeth, a large tongue, facial injury. These make the mask hard as well as the blade.',
      'Neck: a collar, a short thick neck, radiotherapy, a previous tracheostomy scar, a haematoma. Feel for the cricothyroid membrane now.',
      'Obstruction: a hoarse or muffled voice, stridor, drooling. Do not paralyse this patient without a plan to keep them breathing.',
      'History: a chart or an alert bracelet that says “difficult intubation” outranks every score.'] },
    { h: 'Physiology: four ways the patient can arrest', p: 'Type what you have. Each problem that applies comes with what to do about it before induction.' },
    { widget: 'rsiphys', cls: 'full' },
    { h: 'When both are difficult', ul: [
      'A difficult view in a patient with no reserve is the case for the most experienced operator and a second pair of hands, not for a trainee’s first attempt.',
      'Keeping the patient breathing (an awake technique with topical anaesthesia) avoids both the apnoea and the loss of tone.',
      'Mark the neck and open the scalpel before you start.'] },
    { h: 'Pearls', ul: ['Most of MACOCHA is Mallampati: if the patient cannot open the mouth for you to look, assume the worst.', 'A shock index above 0.8 predicts hypotension after the tube; above 0.9 it has been linked to arrest.', 'A saturation in the low 90s on full support is not a starting point, it is the edge.'] },
    { go: [['rsi_special', 'Special situations', 'what to change for each'], ['rsi_haemo', 'Blood pressure', 'resuscitate before you intubate'], ['proc_cric', 'Front-of-neck airway', 'find the membrane first']] },
    NOTE, { src: [S.macocha, S.sam, S.mosier, S.heffner12, S.heffner13, S.das18] },
    { find: flat(R.PHYS.map(x => [x.name, x.test, x.why].concat(x.act))) + ' ' + R.MACOCHA.map(m => m.label).join(' ') }] };

  T.rsi_preox = { title: 'Preoxygenation and the safe apnoea time', short: 'Preoxygenation', kicker: 'The oxygen in the lung at induction is all the patient has until the tube is in', blocks: [
    { p: 'When breathing stops, the body goes on taking about 250 mL of oxygen a minute out of the gas left in the lungs. How long the saturation holds depends on how much oxygen was put there first, how big the lung is, how fast it is being used, and how much blood bypasses the lung altogether. Move the sliders to see each one.' },
    { widget: 'rsidesat', cls: 'full' },
    { h: 'How to fill the lung', table: { head: ['Method', 'What it gives', 'When'], rows: [
      ['Non-invasive ventilation, FiO2 1.0, PEEP 5–10', 'The most oxygen, and it opens collapsed lung', 'First choice in the hypoxaemic patient: hypoxaemia during intubation 9.1% against 18.5% with a mask. Not during vomiting, or on a face that will not seal.'],
      ['High-flow nasal oxygen, 60 L/min', 'A little PEEP; stays on during laryngoscopy', 'When a mask is not tolerated, or the laryngoscopy is expected to be long.'],
      ['Bag and mask with a PEEP valve, tight seal', 'Close to 100% if nothing leaks', 'When there is no ventilator to hand; lets you assist each breath.'],
      ['Non-rebreather with the flow turned to flush', 'Approaches a bag and mask', 'The calm, breathing patient.'],
      ['Non-rebreather at 15 L/min', 'About 60–70%', 'Not enough.']] } },
    { h: 'Between the drugs and the blade', p: 'Once the patient is apnoeic, give gentle breaths through a mask with a PEEP valve until the paralytic has worked. In the trial that tested it, severe hypoxaemia fell from 22.8% to 10.9% and aspiration was no more frequent (2.5% against 4.0%). Hold off only when the patient is vomiting or bleeding into the airway.' },
    { h: 'Oxygen during laryngoscopy', p: 'A nasal cannula at 15 L/min left on during laryngoscopy did not change the lowest saturation in two trials of 356 patients. It costs nothing and does no harm, but it does not replace positive pressure in a lung with shunt.' },
    { h: 'Position', ul: ['Head and chest up: the lung holds more and the stomach stays down.', 'Raising the bed alone is not the position. In a trial of 260 patients a 25° ramp did not improve the saturation and gave a worse view (first-attempt success 76.2% against 85.4%).', 'What matters for the view is the head: raise it until the ear is level with the sternal notch and the face is parallel to the ceiling.'] },
    { h: 'The patient who will not keep the mask on', p: 'Agitation and delirium defeat preoxygenation. Ketamine 1 mg/kg given slowly, with 0.5 mg/kg more if needed, leaves the patient dissociated but breathing; then apply the mask or non-invasive ventilation for three minutes, then paralyse. In 62 such patients the saturation rose from 89.9% to 98.8%. It has not been tested in a trial.' },
    { h: 'How you know it has worked', ul: ['End-tidal oxygen of 85–90% or more, if your monitor shows it.', 'Three minutes of tidal breathing with no leak: the bag moves, the mask mists, the capnograph shows a square wave.', 'The saturation is a poor guide: it reads 100% long before the lung is full, and with shunt it never will.'] },
    { h: 'Pearls', ul: ['After the saturation passes 90% it falls faster with every second: the steep part of the dissociation curve.', 'The pulse oximeter on a finger runs half a minute or more behind the lung.', 'Succinylcholine wearing off will not save a patient who cannot be oxygenated: critical desaturation comes first.', 'In severe shunt, preoxygenation buys seconds. Positive pressure before and during the apnoea buys the rest.'] },
    { go: [['rsi_special', 'Special situations', 'severe hypoxaemia'], ['rsi_trials', 'The trials in one table', 'PREOXI, PreVent and the rest'], ['vent_settings', 'The settings, one by one', 'PEEP and FiO2 afterwards']] },
    NOTE, { src: [S.preoxi, S.florali2, S.prevent, S.fellow, S.endao, S.ramp, S.dsi, S.benumof, S.sccm, S.rev] }] };

  T.rsi_haemo = { title: 'Blood pressure: resuscitate before you intubate', short: 'Blood pressure', kicker: 'Cardiovascular collapse is the commonest complication, and most of it can be seen coming', blocks: [
    { p: 'More patients are harmed during emergency intubation by a fall in blood pressure than by a difficult view. Four things happen within a minute: the induction drug dilates the vessels and depresses the heart, the distress that was holding the pressure up is switched off, positive pressure replaces negative and cuts venous return, and carbon dioxide rises. A patient who was just compensating stops compensating.' },
    { h: 'Who will fall', ul: ['A shock index (heart rate ÷ systolic pressure) above 0.8 before induction.', 'A systolic pressure under 90 mm Hg or a vasopressor already running.', 'Sepsis, bleeding, dehydration: anything with an empty circulation.', 'Right-ventricular failure, tamponade, a large pulmonary embolism.', 'Severe asthma or COPD: the chest will trap gas as soon as you ventilate.', 'Severe acidosis.'] },
    { h: 'What has been tested', table: { head: ['Measure', 'Evidence', 'In practice'], rows: [
      ['A 500 mL fluid bolus before induction', 'Two trials, 337 and 1,065 patients, neither showing a benefit. In the larger, cardiovascular collapse was 21.0% with the bolus and 18.2% without', 'Not as a routine. Give fluid to the patient who is short of it.'],
      ['A vasopressor started before induction', 'No completed trial in the emergency department or ICU; the guideline makes no recommendation', 'Reasonable when the shock index is high: a norepinephrine infusion at a low rate through a good line, turned up as you induce.'],
      ['Push-dose vasopressor', 'No trial', 'Drawn up, labelled and in someone’s hand for every sick patient.'],
      ['The induction agent', 'Ketamine against etomidate in 2,365 patients: collapse 22.1% against 17.0%', 'Etomidate when the pressure is the worry. Less of whichever you use.']] } },
    { h: 'Two syringes to know how to make', table: { head: ['Drug', 'Mix', 'Strength', 'Dose', 'Note'], rows: R.PUSH.map(x => [x.name, x.mix, x.conc, x.dose, x.note]) } },
    { h: 'The pressure falls after the tube', ol: [
      'Look at the capnograph: is the tube still in the trachea, and is there any output?',
      'Asthma or COPD: disconnect the circuit and let the chest empty. If the pressure returns, it was trapped gas; slow the rate.',
      'Give the push-dose pressor and turn up the infusion. Halve the sedation you just started.',
      'Lower the tidal volume and PEEP while you find the cause.',
      'Ultrasound: sliding lung on both sides, the size of the right ventricle, fluid round the heart, an empty left ventricle.',
      'No pulse: start compressions. Do not wait for a pressure.'] },
    { h: 'Pearls', ul: ['The lowest pressure usually comes two to ten minutes after induction, when the room has relaxed.', 'A pressor running through a peripheral line for an hour is safer than a pressure of 60.', 'Half the usual induction dose is common practice in shock; it comes from physiology and experience, not from a trial.', 'The paralytic takes longer to work when the circulation is slow. Wait for it.'] },
    { go: [['rsi_induct', 'Induction agents', 'which one, and how much'], ['rsi_dose', 'Drug doses by weight', 'with a setting for shock'], ['drips_vaso', 'Vasopressors', 'rates and mixes']] },
    NOTE, { src: [S.intube, S.prepare, S.prepare2, S.heffner12, S.heffner13, S.rsi, S.pdp, S.sccm, S.rev] }] };

  T.rsi_induct = { title: 'Induction agents', short: 'Induction agents', kicker: 'Etomidate, ketamine, propofol, midazolam: which, how much, and what the trials found', blocks: [
    { p: 'The induction agent puts the patient to sleep for the few minutes of laryngoscopy. In a critically ill patient the choice is mostly about what each drug does to the blood pressure, because all of them work well enough on the brain.' },
    { widget: 'rsiagent:ind', cls: 'full' },
    { h: 'Ketamine or etomidate: three trials', table: { head: ['Trial', 'Patients', 'Result'], rows: [
      ['KETASED, 2009', '469, French emergency services', 'No difference in organ failure over three days. More adrenal suppression after etomidate.'],
      ['EvK, 2022', '801, one centre', 'More patients alive at day 7 after ketamine (85.1% against 77.3%); no difference by day 28.'],
      ['RSI, 2025', '2,365, 14 emergency departments and ICUs', 'Death in hospital by day 28: ketamine 28.1%, etomidate 29.1%. Cardiovascular collapse during intubation: 22.1% against 17.0%.']] } },
    { p: 'The largest trial settled the old argument in an unexpected direction: etomidate’s effect on the adrenal gland did not cost lives, and ketamine was the drug with more collapse. Either remains reasonable. Neither makes an unresuscitated patient safe.' },
    { h: 'How much', ul: ['The full dose for a patient with a normal pressure: an underdosed patient is paralysed and aware.', 'About half for a patient in shock. Less drug reaches a smaller circulation more slowly and does more.', 'By actual weight unless the patient is very obese; the calculator shows which weight it has used.'] },
    { h: 'Things added to the syringe', ul: ['Fentanyl 1–3 mcg/kg three minutes beforehand blunts the surge in pressure at laryngoscopy. Worth it for a ruptured aneurysm, a dissection or a tight head; a liability in shock.', 'Lidocaine before induction has no evidence behind it.', 'Hydrocortisone to cover etomidate: the guideline suggests against.'] },
    { h: 'Pearls', ul: ['Propofol is the best anaesthetic of the four and the worst choice for most ICU intubations.', 'Ketamine raises the pressure by releasing the patient’s own catecholamines. When there are none left, what remains is a myocardial depressant.', 'Whatever you choose wears off in minutes. Have the infusion ready before you start.'] },
    { go: [['rsi_dose', 'Drug doses by weight', 'the calculator'], ['rsi_nmb', 'Paralytics', 'the other syringe'], ['drips_sed', 'Sedation', 'what to run afterwards']] },
    NOTE, { src: [S.rsi, S.evk, S.ketased, S.sccm, S.rev, S.ingrande] },
    { find: flat(R.AGENTS.ind.map(a => [a.name, a.dose, a.pressure, a.pick, a.note].concat(a.how, a.good, a.bad))) }] };

  T.rsi_nmb = { title: 'Paralytics', short: 'Paralytics', kicker: 'Rocuronium or succinylcholine, at a full dose, every time an induction agent is given', blocks: [
    { p: 'A paralysed patient has an open jaw, still cords and no cough or vomit, and is intubated at the first attempt more often. The guideline’s one firm recommendation is to give a paralytic whenever an induction agent is given. The choice between the two drugs matters less than giving enough and waiting for it.' },
    { widget: 'rsiagent:nmb', cls: 'full' },
    { h: 'When not to give succinylcholine', ul: R.SUX_NO },
    { h: 'Asleep for ten minutes, paralysed for an hour', p: 'Pick the pair you gave. The shaded stretch is the time the paralytic outlasts the induction agent: unless a sedative is running, the patient is awake in it and cannot show you.' },
    { widget: 'rsikin', cls: 'full' },
    { h: 'Sugammadex', ul: ['16 mg/kg, given about three minutes after rocuronium 1.2 mg/kg, brings muscle power back within a further two minutes or so.', 'For an 80 kg patient that is 1,280 mg: seven 200 mg vials, or three of 500 mg. Know where they are kept before you need them.', 'It returns muscle power. It does not wake the patient, and it does not open an airway that is swollen or full of blood.'] },
    { h: 'What the comparisons show', ul: ['Out of hospital, 1,248 patients: first-attempt success 74.6% with rocuronium 1.2 mg/kg and 79.4% with succinylcholine 1 mg/kg; rocuronium was not shown to be as good.', 'In emergency departments, more than 4,000 intubations in a registry: 87.5% against 87.0%.', 'No trial has compared them in the ICU.'] },
    { h: 'Pearls', ul: ['Rocuronium 0.6 mg/kg is an operating-theatre dose. For a rapid sequence it is 1.0–1.2.', 'Succinylcholine is dosed on actual weight, and underdosing is the usual error in the obese.', 'Write the time the paralytic went in on the chart: the next examination depends on it.', 'A patient who is paralysed cannot seize visibly. After status epilepticus, ask for an EEG.'] },
    { go: [['rsi_dose', 'Drug doses by weight', 'the calculator'], ['drips_nmb', 'Neuromuscular blockade', 'infusions and monitoring'], ['rsi_confirm', 'The first ten minutes', 'sedation before it wears off']] },
    NOTE, { src: [S.sccm, S.curasmur, S.near, S.sug, S.benumof, S.rev] },
    { find: flat(R.AGENTS.nmb.map(a => [a.name, a.dose, a.pick, a.note].concat(a.how, a.good, a.bad))) }] };

  T.rsi_dose = { title: 'Drug doses by weight', short: 'Dose calculator', kicker: 'Every syringe in the sequence for this patient, in milligrams and millilitres', blocks: [
    { p: 'Enter the weight, height and sex. The table gives each drug as a range in milligrams and as a volume of the usual vial strength, says which weight it used, and adds the tube, its depth and the first tidal volume. Induction doses are rounded down and paralytic doses up, because too much of the first and too little of the second are the errors that matter.' },
    { widget: 'rsidose', cls: 'full' },
    { h: 'Which weight, and why', table: { head: ['Drug', 'Weight used here', 'Reason'], rows: [
      ['Succinylcholine', 'Actual', 'The enzyme that clears it and the fluid it spreads through both increase with body weight.'],
      ['Rocuronium', 'Ideal', 'It stays in lean tissue. One recent comparison could not show ideal-weight dosing to be as good as actual, so some units use actual.'],
      ['Etomidate, ketamine, midazolam, fentanyl', 'Actual; adjusted from a BMI of 40', 'Fat-soluble drugs, but a single dose acts before it reaches fat. Evidence is thin.'],
      ['Propofol', 'Actual; adjusted from a BMI of 30', 'Induction doses follow lean mass.'],
      ['Sugammadex', 'Actual', 'As labelled.'],
      ['Tidal volume', 'Predicted from height and sex', 'Lungs do not grow with weight.']] } },
    { note: 'Check the strength printed on the vial before drawing up: ketamine in particular is stocked at 10, 50 and 100 mg/mL. Adult doses only. Hospital protocols differ, and yours governs.' },
    { go: [['rsi_induct', 'Induction agents', 'which one'], ['rsi_nmb', 'Paralytics', 'which one'], ['rsi_haemo', 'Blood pressure', 'the push-dose syringes']] },
    { src: [S.ingrande, S.sccm, S.sug] }] };

  T.rsi_tube = { title: 'Laryngoscopy and passing the tube', short: 'Laryngoscopy', kicker: 'A video blade, a shaped tube, the right position, and no more than three tries', blocks: [
    { p: 'Everything before this was to buy a minute or two of safe apnoea. Use it on one good attempt. The trials of the last decade have changed what a good attempt looks like: a camera on the blade, something inside the tube, and a head that has been positioned and not just a bed that has been tilted.' },
    { widget: 'rsigrades', cls: 'full' },
    { h: 'The blade', table: { head: ['Blade', 'How it works', 'Use it'], rows: [
      ['Video, standard shape', 'A Macintosh curve with a camera. You can look down the blade or at the screen, and the tube follows the usual path.', 'The default. First-attempt success 85.1% against 70.8% with a direct laryngoscope in 1,417 patients.'],
      ['Video, hyperangulated', 'A sharper curve that sees round the tongue without lifting it. The tube needs a rigid stylet bent to match, and a fine view can still be a hard pass.', 'A stiff neck, a small mouth, a larynx that sits high. Not yet compared with the standard shape in the critically ill.'],
      ['Direct', 'A straight line of sight from your eye to the cords.', 'When blood or vomit keeps covering the camera, and when there is no camera.']] } },
    { h: 'Tube, stylet, bougie', ul: ['Never the tube alone: a stylet raised first-attempt success from 71.5% to 78.2% in 999 patients.', 'Stylet or bougie: no difference across fifteen units (83.0% against 80.4%), after one department that used the bougie daily had found 98% against 87%.', 'Reach for the bougie when you can see the epiglottis but not the cords.', 'Shape the stylet straight with a bend of about 30° just behind the cuff. For a hyperangulated blade, copy the blade.', '7.0–7.5 for most women and 7.5–8.0 for most men; a size smaller ready. Larger if a bronchoscope will be needed.'] },
    { h: 'Position', ul: ['Ear level with the sternal notch, face parallel to the ceiling. In the obese this takes a ramp of blankets under the shoulders and head.', 'Bed height: the patient’s head at the bottom of your sternum.', 'Tilting the whole bed head-up helps the lungs. It does not replace positioning the head.', 'A collar: front off, a second person holding the head still.'] },
    { h: 'The attempt, in order', ol: ['Open the mouth wide with the right hand. Suction.', 'Blade in the midline (video) or from the right, sweeping the tongue left (direct).', 'Advance step by step: tongue, uvula, epiglottis. Do not go deep and pull back.', 'Tip into the vallecula; lift along the line of the handle. Never lever on the teeth.', 'Poor view: press on the thyroid cartilage with your own right hand until it improves, then have the assistant hold it there.', 'Tube in from the right corner of the mouth. Watch the tip, then the cuff, pass between the cords.', 'Stop when the cuff is just through. Hold the tube. Stylet out. Cuff up.'] },
    { h: 'Cricoid pressure', p: 'In 3,472 patients at risk of aspiration, it occurred in 0.6% with cricoid pressure and 0.5% with a sham. The trial was too small to prove the two equal, but the view was worse and intubation took longer with pressure applied. It is not part of a routine sequence in the ICU. If someone is applying it and the view is poor, ask them to let go.' },
    { h: 'Counting attempts', p: 'An attempt is a blade past the teeth. Three is the limit, and each must differ from the last: a better position, a different blade, a bougie, pressure on the larynx, another operator. Between attempts the saturation goes back above 95% by mask. A fourth belongs only to someone more expert.' },
    { h: 'Pearls', ul: ['The commonest reason for a poor view is a head that was never positioned.', 'With a hyperangulated blade, a view that is too good puts the larynx too far from the tube. Back the blade out a little.', 'If you did not see the tube pass through the cords, say so.', 'Abandon an attempt as the saturation falls through 93%. From there it falls fast.'] },
    { go: [['rsi_confirm', 'Confirming the tube', 'seven breaths of carbon dioxide'], ['rsi_fail', 'When the tube does not go in', 'plans A to D'], ['tree', 'The bronchial tree', 'what is beyond the cords']] },
    NOTE, { src: [S.device, S.styleto, S.bougie, S.beam, S.ramp, S.iris, S.das18, S.rev] },
    { find: flat(R.GRADES.map(g => ['grade ' + g.g, g.name, g.seen, g.act])) + ' Cormack Lehane' }] };

  T.rsi_confirm = { title: 'Confirming the tube, and the first ten minutes', short: 'Confirm, and after', kicker: 'Seven breaths of carbon dioxide; then sedation, pressure and the ventilator', blocks: [
    { p: 'Unrecognised oesophageal intubation still kills patients, in experienced hands as well as inexperienced ones. One test excludes it: carbon dioxide coming back with every breath, and going on coming back. Pick a trace.' },
    { widget: 'rsicapno', cls: 'full' },
    { h: 'Sustained exhaled carbon dioxide: the four tests', ol: ['The trace rises during exhalation and falls during inspiration.', 'Its height is the same or increasing over at least seven breaths.', 'The peak is more than 7.5 mm Hg (1 kPa) above the baseline.', 'The reading makes sense for this patient.'] },
    { p: 'The operator and the assistant each say aloud whether the four are met. If they are not, the default is to take the tube out and oxygenate by mask or supraglottic airway. The same rule applies during cardiac arrest: a flat trace is not explained by the arrest.' },
    { h: 'What does not confirm it', ul: ['Seeing the tube go through the cords: valuable, but people are sure and wrong.', 'Breath sounds, chest movement, misting of the tube.', 'A colour-change detector on its own: gastric gas can turn it for a few breaths.', 'The saturation: it can stay up for minutes after a well-preoxygenated oesophageal intubation.', 'A chest film: it shows how deep the tube is, not which tube it is in.'] },
    { h: 'Then, where in the trachea', ul: ['About 21 cm at the teeth in women and 23 cm in men.', 'Breath sounds on both sides; the right main bronchus is the usual wrong turn.', 'On the film the tip sits about 5 cm above the carina with the head in a neutral position.', 'Cuff pressure 20–30 cm H2O, measured.'] },
    { h: 'Hypotension after the tube', table: { head: ['Cause', 'Clue', 'Act'], rows: [
      ['The induction drug and loss of drive', 'Within minutes, in a patient who was only just coping', 'Pressor push, then infusion; ease the sedation'],
      ['Positive pressure', 'Worse with each rise in PEEP; empty ventricle on echo', 'Lower PEEP and tidal volume; fluid if truly empty'],
      ['Trapped gas', 'Asthma or COPD; flow has not returned to zero before the next breath', 'Disconnect the circuit; then a slow rate and long expiry'],
      ['Tension pneumothorax', 'High airway pressure, no sliding on one side', 'Decompress'],
      ['Right heart', 'Dilated right ventricle', 'Norepinephrine; lower airway pressures; treat hypoxaemia and hypercapnia'],
      ['Acidosis', 'The patient’s own minute ventilation was far higher than the ventilator’s', 'Raise the rate; blood gas']] } },
    { h: 'Hypoxaemia after the tube', ul: ['Displaced: out, or down the right side. Check the depth and the capnograph.', 'Obstructed: a kink, a bite, a plug. Pass a suction catheter.', 'Pneumothorax.', 'Equipment: oxygen not connected, a ventilator set wrong. Take the patient off and bag.', 'Lung that collapsed during the apnoea: recruit, and set PEEP.'] },
    { h: 'Sedation before the paralytic wears off', p: 'The induction agent lasts minutes and rocuronium lasts an hour. Awareness while paralysed is reported after emergency intubation, more often when rocuronium was the paralytic. Start an analgesic and a sedative as soon as the tube is tied, and do not wait for the patient to move.' },
    { h: 'First ventilator settings', table: { head: ['Setting', 'Start with', 'Then'], rows: [
      ['Tidal volume', '6–8 mL/kg of predicted body weight', 'Plateau pressure 30 cm H2O or less'],
      ['Rate', '16–20; as high as 30 in severe acidosis; 10–12 in asthma', 'Blood gas at 15–30 minutes'],
      ['PEEP', '5; 8–10 if hypoxaemic or obese and the pressure allows', 'By oxygenation and blood pressure'],
      ['FiO2', '1.0', 'Down to a saturation of 92–96% within the hour']] } },
    { h: 'Pearls', ul: ['No trace, wrong place.', 'Low and regular is tracheal. Fading is oesophageal.', 'Write down the view, the blade, the number of attempts and the depth: the next person to intubate this patient will need them.', 'Gastric tube, head up 30°, a film, and tell the family.'] },
    { go: [['vent_settings', 'The settings, one by one', 'after the first hour'], ['drips_sed', 'Sedation', 'what to run'], ['proc_decomp', 'Decompressing a tension pneumothorax', 'if that is the cause']] },
    NOTE, { src: [S.puma, S.das18, S.sccm, S.rev] },
    { find: flat(R.CAPNO.map(c => [c.name, c.head, c.text])) }] };

  T.rsi_fail = { title: 'When the tube does not go in', short: 'The failed airway', kicker: 'A plan with numbers in it, said aloud before the drugs are given', blocks: [
    { p: 'Patients do not die because they were not intubated. They die because they were not oxygenated while someone kept trying. The plan below has limits written into it so that the decision to stop is made in advance, by the whole team, and not in the moment by the person holding the blade. Step through it.' },
    { widget: 'rsiplan', cls: 'full' },
    { h: 'The order of priorities', ol: ['Oxygen before the tube. A patient who is being oxygenated by mask or supraglottic airway is safe for now.', 'Help early. Call when the first attempt fails, not the third.', 'A fixed number of attempts, counted aloud by someone other than the operator.', 'Failure declared in words everyone has agreed: “failed intubation”, then “cannot intubate, cannot oxygenate”.', 'The neck, without delay, once the second is said.'] },
    { h: 'Why teams get this wrong', ul: ['Fixation: the operator narrows on the cords and stops hearing the monitor.', 'Nobody is counting, so the fifth attempt feels like the third.', 'The junior who has noticed does not feel able to say so. Give that job to a named person before you start.', 'The scalpel is in a cupboard down the corridor.'] },
    { h: 'What must be in the room', ul: ['A second-generation supraglottic airway in the right size.', 'Oral and nasal airways, and a second person for the mask.', 'A scalpel with a broad blade, a bougie, a 6.0 cuffed tube.', 'A bronchoscope within reach if you might intubate through a supraglottic airway.', 'Sugammadex, if rocuronium was given and breathing is worth having back.'] },
    { h: 'Pearls', ul: ['Feel for the cricothyroid membrane before induction in every patient. It takes five seconds.', 'A supraglottic airway that is oxygenating is a success. Stop and think before you touch it.', 'More paralytic, not less, for the front-of-neck airway.', 'Afterwards: an airway alert in the notes, and tell the patient.'] },
    { go: [['proc_cric', 'Front-of-neck airway', 'scalpel, bougie, tube'], ['rsi_assess', 'How hard will this be', 'seeing it coming'], ['proc_pdt', 'Percutaneous tracheostomy', 'the planned version']] },
    NOTE, { src: [S.das18, S.das25, S.puma] },
    { find: flat(R.PLANS.map(x => [x.name, x.aim, x.fail].concat(x.todo))) }] };

  T.rsi_special = { title: 'Special situations', short: 'Special situations', kicker: 'Twelve patients in whom the standard sequence needs changing', blocks: [
    { p: 'The standard sequence assumes a patient with some reserve and ordinary anatomy. Each of these breaks one of those assumptions. Pick the one in front of you.' },
    { widget: 'rsisit', cls: 'full' },
    { h: 'The pattern behind them', ul: ['Find the one thing most likely to kill this patient in the next five minutes and build the plan around it.', 'If apnoea is the danger (acidosis, obstruction, severe hypoxaemia), keep the patient breathing.', 'If the circulation is the danger (shock, right heart, tamponade), fix or support it first and use less drug.', 'If the airway is soiled, bring more suction than you think you need.', 'When two apply, call for the most senior help in the building.'] },
    { go: [['rsi_assess', 'How hard will this be', 'the four physiological problems'], ['rsi_dose', 'Drug doses by weight', 'obesity and shock'], ['proc_peri', 'Pericardiocentesis', 'drain a tamponade first']] },
    NOTE, { src: [S.sam, S.mosier, S.sccm, S.das18, S.puma] },
    { find: flat(R.SITS.map(x => [x.name, x.trap].concat(x.rows.map(r => r.join(' '))))) }] };

  T.rsi_trials = { title: 'The trials in one table', short: 'The evidence', kicker: 'The studies behind the sequence, sorted by the step they changed', blocks: [
    { p: 'Emergency intubation is unusual in critical care: most of its steps have now been tested in randomised trials, many of them run in emergency departments and ICUs where residents and fellows did the intubating. Filter by step. Where a trial compared two things, the bars show the two results.' },
    { widget: 'rsitrials', cls: 'full' },
    { h: 'Still being tested', ul: R.ONGOING },
    { h: 'Reading them', ul: ['First-attempt success and lowest saturation are stand-ins for what matters. Only the ketamine and etomidate trial was sized for mortality.', 'None could be blinded.', 'A single-centre result that a multicentre trial then fails to repeat (the bougie) is the usual story, not an exception.', 'The operators were mostly trainees. These results apply to you.'] },
    NOTE, { src: [S.preoxi, S.florali2, S.prevent, S.fellow, S.endao, S.ramp, S.dsi, S.prepare, S.prepare2, S.rsi, S.evk, S.ketased, S.curasmur, S.near, S.device, S.styleto, S.bougie, S.beam, S.iris, S.intube, S.rev] },
    { find: flat(R.TRIALS.map(t => [t.name, String(t.year), t.q, t.out, t.take])) }] };

  R.ORDER = ['rsi_start', 'rsi_assess', 'rsi_preox', 'rsi_haemo', 'rsi_induct', 'rsi_nmb', 'rsi_dose', 'rsi_tube', 'rsi_confirm', 'rsi_fail', 'rsi_special', 'rsi_trials'];
  R.topics = T; R.group = { title: 'Rapid sequence intubation', ids: R.ORDER.slice() };

  /* file the group in the Procedures area, after the airway procedures, and point the intubation page at it */
  if (K && K.topics && K.groups) {
    const rec = K.P.proc_rsi;
    if (rec && !rec.links.some(l => l[0] === 'rsi_start')) { rec.links.unshift(['rsi_start', 'Rapid sequence intubation, in depth', 'twelve pages on every step']); K.topics.proc_rsi = K.topic('proc_rsi'); }
    K.learnTopics = Object.assign({}, K.topics, T);
    K.learnGroups = []; K.groups.forEach(g => { K.learnGroups.push(g); if (g.title === 'Airway') K.learnGroups.push(R.group); });
    K.learnCount = Object.keys(K.learnTopics).length;
  }
})(typeof window !== 'undefined' ? window : globalThis);
