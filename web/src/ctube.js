/* ------------------------------------------------------------------ the chest tube lab (v8.42)
   One drain followed from the decision to place it to the day it comes out: which drain, where it goes in, connecting the
   drainage unit, reading it, suction, water seal, the clamp and removal. Four patients, each a walk of steps. A step is a
   choice (every option answers back) or a job done on the unit itself (fill the seal, connect the tube, attach and set
   the suction, take it off for transport, close the clamp).

   The unit is a three-chamber drain with dry suction and a water seal, drawn after the kind in common use and not a copy
   of any maker's panel. unit() is what the reader controls; scene() is the patient and the tubing; read() turns the two
   into what the unit shows: the float, the swing and the level in the water seal, the column the bubbling reaches, what
   is in the collection chamber, and a warning where a setting endangers the patient. It is a teaching model: the
   directions are right and the numbers are illustrative.

   Pure functions and data; nothing here touches the page and nothing is stored. How the unit is run follows a maker's
   setup and troubleshooting guides; the clinical statements follow the sources listed on the page, each read as an extract
   in January 2027. These are study aids: the hospital's policy and the supervising physician govern what is done. */
(function (root) {
  'use strict';

  const DIAL = [10, 15, 20, 30, 40];                 // cm H2O: the stops of a dry suction dial
  const WALL = ['Off', 'Low', 'Medium', 'High'];      // the wall regulator, as the flow it delivers

  function unit(o) { return Object.assign({ water: false, tube: false, suction: false, wall: 0, dial: 20, clamp: false }, o || {}); }
  function scene(o) { return Object.assign({ leak: 0, mode: 'spont', blocked: false, up: false, ml: 0, fluid: 'serous', sys: false }, o || {}); }

  /* what the unit shows, and what it means */
  function read(u, s) {
    const need = s.leak >= 5 || s.sys ? 3 : 2;                                  // a large leak uses up flow: the source has to deliver more before the float shows
    const float = u.suction && u.wall >= need, applied = float ? u.dial : 0;
    const path = u.tube && !u.clamp && !s.blocked;                              // air and fluid can travel from the chest to the unit
    const portShut = u.suction && u.wall === 0;                                 // tubing on a wall outlet that is off: the unit is closed to air
    let meter = 0;
    if (u.water && u.tube) meter = s.sys ? 7 : (path && s.leak > 0 ? Math.min(7, s.leak + (applied >= 20 && s.leak < 7 ? 1 : 0)) : 0);
    const pattern = meter === 0 ? 'none' : s.sys ? 'steady' : (s.mode === 'ppv' || s.leak >= 4 ? 'continuous' : s.leak <= 1 ? 'cough' : 'expiratory');
    const swing = u.water && path && !s.up ? (s.mode === 'ppv' ? 3 : 4) : 0;   // cm of travel in the small arm
    const level = !u.water ? 0 : !path ? 0 : applied ? 3 : s.up ? 2 : 6;        // cm H2O of negativity read on the water-seal scale
    const danger = [];
    if (u.tube && !u.water) danger.push('noseal');
    if (u.tube && s.leak > 0 && (u.clamp || portShut)) danger.push('tension');
    if (u.tube && s.leak > 0 && s.blocked && !u.clamp) danger.push('blocked');
    const says = [];
    says.push(['Water seal', !u.water ? 'Empty. There is no one-way valve: air can travel up the tube into the chest.' : 'Filled to the 2 cm line.']);
    says.push(['Patient tube', !u.tube ? 'Not connected.' : u.clamp ? 'Connected and clamped: nothing can leave the chest.' : 'Connected and open.']);
    if (u.tube && u.water) {
      says.push(['Swing', swing ? (s.mode === 'ppv' ? 'The water falls as the ventilator gives the breath and rises as he breathes out. The tube is open and in the pleural space; positive pressure reverses the direction.'
        : 'The water rises on breathing in and falls on breathing out. The tube is open and in the pleural space.')
        : u.clamp ? 'None: the tube is clamped.' : 'None. Either the lung is up against the tube, or the tube is blocked or kinked. The patient and the film tell which.']);
      says.push(['Air leak', meter === 0 ? (u.clamp ? 'No bubbling: the clamp is holding the air in the chest, not stopping the leak.' : 'No bubbling.')
        : pattern === 'steady' ? 'Bubbling hard in all seven columns, steadily, not in time with the breath.'
        : 'Bubbling to column ' + meter + ' of 7, ' + (pattern === 'continuous' ? 'through inspiration and expiration.' : pattern === 'cough' ? 'only with a cough.' : 'with each breath out.')]);
    }
    says.push(['Suction', !u.suction ? 'Off. The port is open to air: the unit is on water seal.'
      : portShut ? 'The tubing is on the port but the wall suction is off. The port is closed to air, and nothing is pulling.'
      : !float ? 'The wall suction is on but the float is not in the window: the source is not delivering enough flow for the setting.'
      : 'The float is in the window: −' + u.dial + ' cm H2O, as dialled.']);
    if (u.tube && u.water && path) says.push(['In the chest', 'About −' + (applied + level) + ' cm H2O' + (applied ? ' (the dial plus the reading on the water-seal scale).' : ' (the reading on the water-seal scale).')]);
    if (s.ml > 0) says.push(['Collected', s.ml.toLocaleString('en-US') + ' mL' + (s.fluid === 'blood' ? ' of blood.' : '.')]);
    return { need: need, float: float, applied: applied, path: path, portShut: portShut, meter: meter, pattern: pattern, swing: swing, level: level, negativity: path && u.water ? applied + level : 0, danger: danger, says: says };
  }
  const DANGER = {
    noseal: 'The patient is connected to a unit with no water in the seal. Air can pass back up the tube.',
    tension: 'The lung is leaking and the air has no way out of the chest. This is how a tension pneumothorax is made.',
    blocked: 'The lung is leaking and the tube is not draining. Find the kink or the blockage now.' };

  /* ================================================================== the patients ==================================================================
     A step: id, phase (the stage of the walk), story, ask, and either
       kind 'choose' (or 'site', a choice made on a drawing of the chest): opts [{ t, v: best | ok | no, say, at }]
       kind 'do': goal(u, r) is true when the job is done; hint(u, r) answers a state that is not yet right ({ t, bad }); done is said when it is
     unit and scene are what the unit and the patient are at the start of the step (unit: null before a unit is in use);
     after is laid over the scene once the step is answered, for the drawing. learn is the point to take away; src names
     where it comes from, by the short names of SRC. */
  const B = 'best', OK = 'ok', NO = 'no';
  const U_SEAL = { water: true, tube: true }, U_SUCTION = { water: true, tube: true, suction: true, wall: 2, dial: 20 };
  const PULL = { t: 'The patient bears down (a Valsalva); one steady pull; the wound covered at once and the suture tied', v: B,
    say: 'Yes. With the patient bearing down, it made no difference in the trauma trial whether the tube came out at the end of a breath in or of a breath out: recurrent pneumothorax after 8% and 6% of removals.' };
  const SLOW = { t: 'Slowly, a few centimetres at a time, during normal breathing', v: NO, say: 'No. Each breath in can draw air down the track while the side holes are passing through the chest wall. One steady, continuous movement, with the pressure in the chest held up.' };
  const connect = (leak) => ({ goal: (u) => u.water && u.tube && !u.suction && !u.clamp,
    hint: (u) => (u.tube && !u.water ? { t: 'The tube is on a unit with no water in it. Without the water seal there is no one-way valve. Fill it to the 2 cm line.', bad: true }
      : u.suction ? { t: 'No suction yet. Suction soon after insertion is avoided: a lung that has been down can flood when it is pulled up quickly.', bad: true }
      : u.clamp && u.tube ? { t: leak ? 'Take the clamp off. The lung is leaking air, and a clamped tube gives it nowhere to go.' : 'Take the clamp off: nothing drains through a closed tube.', bad: !!leak }
      : u.water ? { t: 'The seal is filled. Now connect the patient tube.' } : { t: 'Start with the water seal.' }) });

  const CASES = [
    { id: 'ssp', title: 'A pneumothorax on a bad lung', who: '68, COPD, breathing for himself',
      story: 'A 68-year-old man with COPD is suddenly short of breath. The film shows a large right pneumothorax. He is on 4 L of oxygen, speaking in short sentences, with a steady blood pressure.',
      steps: [
        { id: 'drain', phase: 'Choose the drain', kind: 'choose', unit: null, ask: 'He needs a drain. Which one?', opts: [
          { t: 'A 12 F drain over a wire', v: B, say: 'Yes. Drains under 14 F manage a spontaneous pneumothorax, and a drain over a wire of up to 12 F suits most indications. Less pain for the same job.' },
          { t: 'A 28 F tube by blunt dissection', v: OK, say: 'It will work, and some operators prefer a larger drain for a secondary pneumothorax with a big leak. It hurts more, so most start small and go up only if the small drain cannot keep up.' },
          { t: 'A drain pushed in on a trocar', v: NO, say: 'No. The trocar technique is avoided: it is behind many of the serious organ injuries.' }],
          learn: 'Size follows the job. Small for air and for most fluid; large for blood and for a leak that a small drain cannot keep up with. No trocars.', src: ['bts23'] },
        { id: 'site', phase: 'Place it', kind: 'site', unit: null, story: 'He sits semi-recumbent with his right arm behind his head.', ask: 'Where does the drain go in?', opts: [
          { t: 'Fourth or fifth interspace, just in front of the mid-axillary line, over the top of the rib', at: 'a', v: B, say: 'Yes: the triangle of safety. In front of latissimus dorsi, behind pectoralis major, above the level of the nipple, below the axilla. Over the top of the rib, to stay away from the vessels and the nerve.' },
          { t: 'At the back, below the tip of the scapula', at: 'b', v: NO, say: 'No. A posterior approach is avoided, and he would lie on the drain.' },
          { t: 'Low in the anterior axillary line, eighth interspace', at: 'c', v: NO, say: 'No. Below the triangle the diaphragm, the liver and the spleen are in the way. Entry below the triangle and the trocar are the two causes of organ injury.' }],
          learn: 'Before anything larger goes in, air is aspirated with the small needle. If no air comes, stop. The dilator goes through the chest wall only.', src: ['bts23', 'bts10'] },
        Object.assign({ id: 'connect', phase: 'Connect the unit', kind: 'do', unit: {}, scene: { leak: 3 }, story: 'The drain is in and held closed. No suction is prescribed.', ask: 'Get the unit ready and connect him to it.',
          done: 'Water seal filled to the 2 cm line, patient tube connected, the port open to air. Air can leave the chest and cannot come back.',
          learn: 'The water seal is the one-way valve. It is filled before the patient is connected. The unit stays upright and below the chest, with no loops of tubing hanging below it.', src: ['maker', 'bts23'] }, connect(3)),
        { id: 'read', phase: 'Read the unit', kind: 'choose', unit: U_SEAL, scene: { leak: 3 }, story: 'Ten minutes later. The water in the seal rises as he breathes in and falls as he breathes out. Bubbles run through columns 1 to 3 of the meter each time he breathes out.', ask: 'What is the unit telling you?', opts: [
          { t: 'The drain is open and in the pleural space, and the lung is still leaking air', v: B, say: 'Yes. The swing says the tube is open and in the pleural space. The bubbling says air is leaving the chest, and bubbling that comes and goes with the breath is coming from the pleural space.' },
          { t: 'There is a leak in the tubing', v: NO, say: 'A loose connection bubbles steadily and does not keep time with the breath. This bubbling comes with each breath out.' },
          { t: 'The drain is blocked', v: NO, say: 'A blocked or kinked drain stops swinging. This one swings.' }],
          learn: 'Swing: the tube is open and in the pleural space. Bubbling: air is leaving, and the column it reaches, from 1 (low) to 7 (high), is the size of the leak. Both are charted with the volume.', src: ['maker', 'bts10', 'zisis'] },
        { id: 'stuck', phase: 'Suction or not', kind: 'choose', unit: U_SEAL, scene: { leak: 3 }, story: 'Day 2. He is comfortable on 2 L. The film shows the lung two-thirds up. The meter still bubbles to column 3 with each breath out.', ask: 'The lung has not come up and the leak goes on. What now?', opts: [
          { t: 'Add suction through the unit, −10 to −20 cm H2O, raised gradually', v: B, say: 'Reasonable, and common practice for a pneumothorax that is not resolving, though the evidence for it is thin. It is high-volume, low-pressure suction, and it goes through the unit.' },
          { t: 'Stay on water seal for another day', v: OK, say: 'Defensible: routine suction is not advised and its benefit is unproven. But the lung is not up on day 2, which is what suction is for.' },
          { t: 'Clamp the drain and repeat the film', v: NO, say: 'Never clamp a bubbling drain. The leak goes on behind the clamp and the air has nowhere to go.' },
          { t: 'Connect the drain straight to the wall suction', v: NO, say: 'No. Wall suction reaches the chest only through the unit or a thoracic suction regulator, never directly.' }],
          learn: 'Suction is not started soon after insertion, because of re-expansion oedema, and is not routine. A leak that lasts more than 5 to 7 days is called a persistent air leak.', src: ['bts23x', 'bts10', 'dugan'] },
        { id: 'suction', phase: 'Apply suction', kind: 'do', unit: U_SEAL, scene: { leak: 3 }, story: 'The order is written: −20 cm H2O.', ask: 'Put him on suction and make sure it is working.',
          goal: (u, r) => u.water && u.tube && r.float && u.dial === 20 && !u.clamp,
          hint: (u, r) => (!u.tube ? { t: 'The patient tube has come off the unit. Connect it again first.' }
            : u.clamp ? { t: 'Take the clamp off. He is leaking air.', bad: true }
            : r.portShut ? { t: 'The tubing is on the port but the wall suction is off. Now the port is closed to air and nothing is pulling. Turn the suction on.', bad: true }
            : u.suction && !r.float ? { t: 'The float is not in the window: the source is not yet delivering enough flow. Turn the wall suction up until the float appears.' }
            : r.float ? { t: 'Suction is working, at −' + u.dial + '. The order is −20: turn the dial.' } : { t: 'Attach the suction tubing to the port, then turn the wall suction on.' }),
          done: 'The float is in the window. The unit is delivering the −20 on the dial.',
          learn: 'The dial sets the suction, not the wall. Once the float shows, turning the wall up further moves more air but does not pull harder on the patient. The pressure in the chest is the dial plus the reading on the water-seal scale.', src: ['maker'] },
        { id: 'travel', phase: 'Transport', kind: 'do', unit: U_SUCTION, scene: { leak: 3 }, story: 'That afternoon he needs a CT. The porter is at the door. The meter still bubbles.', ask: 'Get the drain ready to travel.',
          goal: (u) => u.water && u.tube && !u.suction && !u.clamp,
          hint: (u, r) => (!u.tube ? { t: 'He travels with his drain. Connect the patient tube again.' }
            : u.clamp ? { t: 'Not the clamp. He is still leaking air, and with the tube clamped it collects in his chest. On the move the water seal protects him and the tube stays open.', bad: true }
            : r.portShut ? { t: 'Turning the wall off is not enough. With the tubing still on the port the unit is closed to air, and a leaking lung has nowhere to vent. Take the tubing off the port.', bad: true }
            : { t: 'He cannot take the wall with him. Take him off suction.' }),
          done: 'Suction tubing off, port open to air, tube unclamped, unit upright and below his chest. He travels on water seal.',
          learn: 'To come off suction, disconnect it. Tubing left on an outlet that is switched off closes the port, and with a leak that risks a tension pneumothorax. A drain is not clamped for transport.', src: ['bts23x', 'maker'] },
        { id: 'seal', phase: 'Water seal', kind: 'choose', unit: U_SUCTION, scene: { leak: 0, up: true }, story: 'Day 4, back on −20 since the scan. No bubbling for 24 hours, even when he coughs. The film shows the lung fully up.', ask: 'What is the next step?', opts: [
          { t: 'Take the suction off and watch him on water seal', v: B, say: 'Yes. A spell on water seal before removal lets a hidden leak declare itself. In trauma patients it probably reduces recurrence, and it is common practice in medical patients.' },
          { t: 'Pull the drain now, straight from suction', v: OK, say: 'Some do. In a trial of 205 trauma patients, tubes pulled straight from suction had to be replaced more often than tubes pulled after a spell on water seal: seven against one.' },
          { t: 'Clamp it overnight', v: NO, say: 'Not before he has held the lung up on water seal, and never unobserved.' }],
          learn: 'Suction first, then water seal, then the decision about removal. Each step is a test the lung has to pass.', src: ['bts10', 'ormc'] },
        { id: 'clamp', phase: 'The clamp', kind: 'choose', unit: U_SEAL, scene: { leak: 0, up: true }, story: 'Day 5. Twelve hours on water seal with no bubbling, and the morning film is unchanged.', ask: 'Some teams clamp a drain before they remove it. Do you?', opts: [
          { t: 'No clamp. The bubbling has stopped, the tube is open and the film shows the lung up: take it out', v: B, say: 'This is the British Thoracic Society’s position: clamping before removal is generally unnecessary.' },
          { t: 'Clamp for a few hours with a nurse watching, repeat the film, then remove', v: OK, say: 'Also defensible, and many teams do it when they are not sure the leak has sealed. Guidelines disagree: on one consensus panel 47% would clamp and 53% never would.' },
          { t: 'Clamp it and let him walk off the ward', v: NO, say: 'A clamped drain is watched. If the leak has not sealed, the air collects where nobody can open the clamp.' }],
          learn: 'If a drain is clamped before removal: only after a spell on water seal with no leak, with the clamp in plain view, and it comes off at once for breathlessness or a falling blood pressure, before any film. In 499 trauma patients who were not randomised, 2 of 214 clamp trials failed, none ended in tension, and fewer needed another drainage procedure (6% against 12%).', src: ['bts10', 'psnet', 'ajs20'] },
        { id: 'out', phase: 'Removal', kind: 'choose', unit: U_SEAL, scene: { leak: 0, up: true }, ask: 'How is it taken out?', opts: [PULL, SLOW,
          { t: 'During a deep breath in, without asking him to hold it or bear down', v: NO, say: 'A deep breath in is when the pressure in the chest is most negative. The trials that found the timing did not matter had the patient bear down.' }],
          learn: 'After lung resection one randomised trial did find a difference: pneumothorax after 16% of removals at full expiration against 32% at full inspiration, both with a Valsalva. A film afterwards is considered, to look for air or fluid coming back.', src: ['bts23', 'bell', 'french'] }] },

    { id: 'effusion', title: 'A large effusion', who: '71, breast cancer, on apixaban',
      story: 'A 71-year-old woman with metastatic breast cancer is breathless at rest. Ultrasound shows a large, free-flowing right effusion. She takes apixaban for a pulmonary embolus last year. She is stable on 2 L of oxygen.',
      steps: [
        { id: 'doac', phase: 'Before you start', kind: 'choose', unit: null, ask: 'The drain is not an emergency. What about the apixaban?', opts: [
          { t: 'Hold it for 24 to 48 hours, then place the drain', v: B, say: 'This is the advice for a direct oral anticoagulant before a planned pleural procedure. It restarts the day after a low-risk procedure, two to three days after a high-risk one.' },
          { t: 'Place the drain now', v: NO, say: 'In an emergency, yes: the bleeding risk is corrected as far as is practical and the drain goes in. She is stable, so there is time to make it safer.' },
          { t: 'Wait seven days', v: NO, say: 'Too long for apixaban. Seven days is ticagrelor. Five is clopidogrel or prasugrel, and warfarin with an INR of 1.5 or less.' }],
          learn: 'Aspirin and prophylactic heparin can continue. Clotting tests are not needed without a history of coagulopathy or an anticoagulant.', src: ['bts23'] },
        { id: 'drain', phase: 'Choose the drain', kind: 'choose', unit: null, ask: 'Which drain, and how is the site chosen?', opts: [
          { t: 'A 12 F drain over a wire, at a site found with ultrasound at the bedside', v: B, say: 'Yes. Ultrasound is mandatory before a procedure for fluid, except in an emergency. If talc pleurodesis is planned the drain is at least 12 F.' },
          { t: 'A 28 F tube by blunt dissection', v: NO, say: 'Larger than she needs. Small drains suit most indications; large tubes are for blood and big air leaks.' },
          { t: 'A 12 F drain by landmarks, without ultrasound', v: NO, say: 'Not for fluid. Ultrasound is what shows the safe pocket.' }],
          learn: 'For fluid the probe chooses the site, in the position the puncture will be made. The triangle of safety is the default for air.', src: ['bts23'] },
        Object.assign({ id: 'connect', phase: 'Connect the unit', kind: 'do', unit: {}, scene: {}, story: 'The drain is in and held closed.', ask: 'Get the unit ready and connect her to it. She drains by gravity.',
          done: 'Filled, connected and open to air: she is on water seal and the fluid runs by gravity.',
          learn: 'The order for the first hour is written before the drain is opened: how fast, how much, and when to clamp.', src: ['bts23', 'maker'] }, connect(0)),
        { id: 'cough', phase: 'The clamp', kind: 'choose', unit: U_SEAL, scene: { ml: 1200 }, after: { unit: { clamp: true } }, story: 'Forty minutes in. 1,200 mL of straw-coloured fluid is in the chamber. She starts to cough and says her chest feels tight.', ask: 'What do you do, now?', opts: [
          { t: 'Clamp the drain', v: B, say: 'Yes, promptly. Repeated coughing or chest pain stops the drainage whatever the volume. This is the clamp’s proper job.' },
          { t: 'Let it run to 1.5 L, then clamp', v: NO, say: 'The 1.5 L ceiling is for the patient with no symptoms. She has told you to stop at 1.2.' },
          { t: 'Add suction to finish sooner', v: NO, say: 'No. Pulling the lung up faster is how re-expansion oedema is made.' },
          { t: 'Give analgesia and let it drain', v: NO, say: 'The cough and the tightness are the warning, not a symptom to cover.' }],
          learn: 'No more than 1.5 L in the first hour, then the rest slowly. Cough or chest pain stops it sooner. Re-expansion oedema is uncommon, and its quoted mortality is as high as 20%.', src: ['bts23', 'bts10'] },
        { id: 'stopped', phase: 'Trouble', kind: 'choose', unit: U_SEAL, scene: { ml: 1800, blocked: true }, after: { scene: { blocked: false } }, story: 'Next morning. The clamp came off last night and another 600 mL drained. Now there is no swing and nothing has drained for six hours. Ultrasound still shows fluid.', ask: 'Why has it stopped, and what do you do?', opts: [
          { t: 'It is blocked or kinked: check the length of the tubing, then flush the drain with saline', v: B, say: 'A drain that stops swinging is usually blocked, and a saline flush often clears it. A small drain has 30 mL flushes prescribed every 6 to 8 hours, so that it does not depend on memory.' },
          { t: 'Push the drain in a few centimetres', v: NO, say: 'Never. A drain can be drawn back but is not pushed in. If it has come too far out, a new drain goes in at a new site.' },
          { t: 'Turn on suction at −40', v: NO, say: 'Suction does not clear a blocked tube.' },
          { t: 'The effusion has gone: remove the drain', v: NO, say: 'The ultrasound says otherwise. No swing with fluid still there is a blocked drain, not an empty chest.' }],
          learn: 'No swing has two meanings: the lung has come up against the tube, or the tube is blocked, kinked or out. The patient and the imaging tell them apart.', src: ['bts23', 'zisis'] },
        { id: 'out', phase: 'Removal', kind: 'choose', unit: U_SEAL, scene: { ml: 2100, up: true }, story: 'Day 3. 120 mL in the last 24 hours, and the film shows the lung against the chest wall.', ask: 'Is it time?', opts: [
          { t: 'Yes: under 200 mL a day and the lung is up', v: B, say: 'That is the British Thoracic Society’s figure for fluid. Thresholds differ: a surgical guideline uses 2 mL/kg a day, and after lobectomy tubes have come out safely at far higher outputs.' },
          { t: 'No: wait until it stops completely', v: NO, say: 'Waiting for none keeps the drain in for days, and the risk of infection rises with every day it stays.' },
          { t: 'No: clamp it for 24 hours first', v: NO, say: 'A clamp trial looks for an air leak. She has never had one.' }],
          learn: 'It comes out like any drain: she bears down, one steady pull, the wound covered at once.', src: ['bts10', 'ormc', 'french'] }] },

    { id: 'vent', title: 'A pneumothorax on the ventilator', who: '54, ARDS, volume control',
      story: 'A 54-year-old man on day 6 of ARDS. His peak pressure climbs and his saturation falls. Ultrasound shows no lung sliding on the left and the film confirms a pneumothorax. His blood pressure is holding.',
      steps: [
        { id: 'drain', phase: 'Choose the drain', kind: 'choose', unit: null, ask: 'What does he need?', opts: [
          { t: 'A drain now; a larger tube by blunt dissection is reasonable', v: B, say: 'Any pneumothorax on positive pressure is drained. Ventilated patients may do better with a larger drain.' },
          { t: 'A drain now; 12 F over a wire', v: OK, say: 'It may be enough. But small drains block and kink, and a big leak can outrun one: be ready to change it for a larger tube.' },
          { t: 'Repeat the film in six hours', v: NO, say: 'Not on a ventilator. Positive pressure feeds the pneumothorax with every breath.' }],
          learn: 'The site and the technique are the same as for anyone else. What changes on a ventilator is the urgency and the size of the leak.', src: ['bts23'] },
        { id: 'read', phase: 'Read the unit', kind: 'choose', unit: U_SEAL, scene: { leak: 5, mode: 'ppv' }, story: 'The tube is in, on water seal. The water falls as the ventilator delivers each breath and rises as he breathes out. Bubbles run through columns 1 to 5 without a pause.', ask: 'The swing is the wrong way round. Is something wrong?', opts: [
          { t: 'No. Positive pressure reverses the swing. The tube is open, and the leak is large and continuous', v: B, say: 'Breathing for himself, the pressure in his chest falls as he breathes in and the water rises. The ventilator raises it in inspiration, so the water falls. The meaning is the same.' },
          { t: 'Yes: the tubing is connected the wrong way round', v: NO, say: 'The direction of the swing only says which way the pressure in the chest moves with the breath.' },
          { t: 'Yes: the drain is not in the pleural space', v: NO, say: 'A drain outside the pleural space does not swing and does not bubble with the breath. This one does both.' }],
          learn: 'Leaks are graded by when they bubble: only with a cough, with expiration, with inspiration, or continuously. Continuous leaks are the largest and are the ones seen on positive pressure.', src: ['zisis', 'dugan'] },
        { id: 'suction', phase: 'Apply suction', kind: 'do', unit: U_SEAL, scene: { leak: 5, mode: 'ppv' }, story: 'An hour later the lung is only half up. The team orders −20 cm H2O.', ask: 'Apply the suction and make sure it is working.',
          goal: (u, r) => u.water && u.tube && r.float && u.dial === 20 && !u.clamp,
          hint: (u, r) => (!u.tube ? { t: 'The patient tube has come off the unit. Connect it again first.' }
            : u.clamp ? { t: 'Take the clamp off, now. On a ventilator a clamped tube with a leak this size is a tension pneumothorax in minutes.', bad: true }
            : r.portShut ? { t: 'The tubing is on the port but the wall suction is off: the port is closed to air. Turn the suction on.', bad: true }
            : u.suction && !r.float ? { t: 'The float has not appeared. A large leak uses up the flow: the source has to carry the leak as well. Turn the wall suction up.' }
            : r.float ? { t: 'Suction is working, at −' + u.dial + '. The order is −20: turn the dial.' } : { t: 'Attach the suction tubing to the port, then turn the wall suction on.' }),
          done: 'The float is in the window at −20.',
          learn: 'The source has to deliver flow, not only pressure: at least 16 L/min for this kind of unit. If the float later drops out of the window, turn the wall up until it returns. It will not pull harder than the dial.', src: ['maker'] },
        { id: 'fault', phase: 'Trouble', kind: 'choose', unit: { water: true, tube: true, suction: true, wall: 3, dial: 20 }, scene: { leak: 5, mode: 'ppv', sys: true }, after: { scene: { sys: false } },
          story: 'At 03:00 the nurse calls. The meter is suddenly bubbling hard in all seven columns, steadily, not in time with the ventilator. He looks the same: the same pressures, the same saturation.', ask: 'Where is the air coming from, and how do you find out?', opts: [
          { t: 'Work from the patient to the unit: the site, every connection, then pinch the tube briefly near the chest and watch the meter', v: B, say: 'If the bubbling stops when the tube is pinched at the chest, the air is coming from the patient or the skin site. If it goes on, it is getting in below your fingers. Here it goes on: the connector above the unit has worked loose. Pushed home and taped, the meter falls back to where it was.' },
          { t: 'Turn the suction up to −40', v: NO, say: 'More suction pulls more room air through the same gap.' },
          { t: 'Clamp the tube and leave it until morning', v: NO, say: 'He has a real leak as well. A brief pinch to find a fault is a test. A clamp left on a leaking lung on a ventilator is a tension pneumothorax.' },
          { t: 'Put in a second chest tube', v: NO, say: 'Not for bubbling that did not change the patient. Find where the air is getting in first.' }],
          learn: 'Steady bubbling that ignores the breath is a leak in the system until shown otherwise. Tighten the connections, then occlude the tubing for a moment at a time, from the chest downwards. A leak in the unit itself means a new unit.', src: ['maker'] },
        { id: 'seal', phase: 'Water seal', kind: 'choose', unit: { water: true, tube: true, suction: true, wall: 3, dial: 20 }, scene: { leak: 0, mode: 'ppv', up: true }, story: 'Day 5. On −20 the bubbling stopped two days ago and the film shows the lung up. He is still ventilated, on pressure support.', ask: 'What is the order of events from here?', opts: [
          { t: 'Suction off to water seal, watch for bubbling, repeat the film, then decide', v: B, say: 'Yes. A spell on water seal is how a hidden leak shows itself while the tube is still there to deal with it.' },
          { t: 'Remove it today, straight from suction', v: OK, say: 'Possible, and tubes have been removed from suction. But he is still on positive pressure, and a day on water seal costs little.' },
          { t: 'Clamp it now for the night', v: NO, say: 'Water seal comes before any clamp, and a clamped drain is watched, not left for the night.' }],
          learn: 'Some advise a supervised clamp trial when there is doubt that the leak has sealed, or when the patient is still on positive pressure. Guidelines do not agree.', src: ['bts10', 'psnet'] },
        { id: 'film', phase: 'Removal', kind: 'choose', unit: U_SEAL, scene: { leak: 0, mode: 'ppv', up: true }, story: 'Day 6. A day on water seal without a bubble, and the tube has just come out. He is still ventilated.', ask: 'When do you image him?', opts: [
          { t: 'A film one to three hours after removal', v: B, say: 'In 75 ventilated patients, 9 had a pneumothorax after the tube came out, every one of them visible on the film at one hour. Two needed a new tube.' },
          { t: 'Tomorrow, with the morning film', v: NO, say: 'Later than it needs to be: in the study of ventilated patients every recurrence was on the one-hour film.' },
          { t: 'Only if he deteriorates', v: NO, say: 'On a ventilator the guideline is a film at one to three hours.' }],
          learn: 'A daily film only because a chest tube is in place is not indicated. The films that matter are after insertion, after a change, and after removal.', src: ['ormc'] }] },

    { id: 'htx', title: 'Blood in the chest', who: '38, rib fractures, stable',
      story: 'A 38-year-old cyclist hit by a car. Right rib fractures and a moderate haemothorax on CT. Heart rate 96, blood pressure 124/78, saturation 96% on 2 L.',
      steps: [
        { id: 'drain', phase: 'Choose the drain', kind: 'choose', unit: null, ask: 'What goes in?', opts: [
          { t: 'A 28 to 32 F tube by blunt dissection', v: B, say: 'The conventional choice for blood, and the choice when the patient is unstable. Nothing larger than 32 F is likely to be needed.' },
          { t: 'A 14 F pigtail catheter over a wire', v: B, say: 'A good answer for a stable patient. In a randomised trial 14 F catheters did as well as 28 to 32 F tubes, and the trauma guideline conditionally recommends them when the patient is haemodynamically stable.' },
          { t: 'Nothing: the blood will reabsorb', v: NO, say: 'Trauma guidance is to consider drainage for a haemothorax of any size.' }],
          learn: 'Unstable, or an emergency: a large tube by blunt dissection. Stable: a small catheter is a reasonable first drain.', src: ['bts23', 'east11', 'east21', 'pigtail'] },
        { id: 'chamber', phase: 'Read the unit', kind: 'choose', unit: U_SEAL, scene: { ml: 830, fluid: 'blood', leak: 1 }, story: 'The tube is in, on water seal. 700 mL of blood came at once. A few bubbles appear in column 1 when he coughs. Over the next three hours the chamber gains 60, 40 and 30 mL.', ask: 'What are you watching for in the collection chamber?', opts: [
          { t: 'The trend: a large first volume, or an output that keeps running hour after hour, is a call to the surgeon', v: B, say: 'Surgical exploration is considered at 1,500 mL in 24 hours. The usual teaching is more than 1,500 mL at insertion, or more than 200 mL an hour for two to four hours. The patient’s physiology leads, not the number. His output is falling.' },
          { t: 'Nothing yet: the chamber holds 2,500 mL', v: NO, say: 'The size of the chamber is not a threshold. The rate is what matters.' },
          { t: 'Whether it stops: a sudden stop means the bleeding is over', v: NO, say: 'A sudden stop may be a clotted tube with blood still collecting in the chest. A sudden stop, a sudden rise and a change of colour are each reported at once.' }],
          learn: 'Mark the level and the time on the chamber each hour. Stripping or milking the tube to clear it is discouraged: it can generate very high negative pressures.', src: ['east11', 'merck', 'maker', 'zisis'] },
        { id: 'suction', phase: 'Suction or not', kind: 'choose', unit: U_SEAL, scene: { ml: 830, fluid: 'blood', leak: 1 }, story: 'The team asks whether he should be on suction.', ask: 'What do you tell them?', opts: [
          { t: '−20 cm H2O is the usual order, and it is a convention more than a finding', v: B, say: '−20 is commonly recommended, with no research behind the number. In trauma and after surgery, suction has not shortened the time to resolution or the days with a drain. Either order is defensible; it is written down, and the unit is checked against it.' },
          { t: 'Always: blood does not drain without suction', v: NO, say: 'It drains by gravity and with each breath out. Suction has not been shown to speed it.' },
          { t: 'Never: suction is harmful', v: NO, say: 'Too strong. The evidence shows no clear benefit and hints at harm in some patients, but it is not a rule.' }],
          learn: 'Whatever is ordered, read it off the unit: the dial, the float, and the water-seal scale.', src: ['zisis', 'bts10'] },
        { id: 'out', phase: 'Removal', kind: 'choose', unit: U_SEAL, scene: { ml: 1240, fluid: 'serous', leak: 0, up: true }, story: 'Day 3. He weighs 70 kg. 110 mL of serous fluid in the last 24 hours, no bubbling since day 1, and the lung is up on the film. He has been on water seal since yesterday.', ask: 'Can it come out?', opts: [
          { t: 'Yes', v: B, say: 'Under 2 mL/kg a day (140 mL for him), no air leak, lung up. In a randomised trial, removing tubes at up to 200 mL a day did no worse than waiting for 100 or 150.' },
          { t: 'Not yet: clamp it for six hours first', v: OK, say: 'Not required: there has been no leak for two days, one of them on water seal. Teams that clamp do it to unmask a leak they are unsure about.' },
          { t: 'Not yet: wait until it is under 50 mL a day', v: NO, say: 'Waiting buys more days of tube, with nothing gained in the trials.' }],
          learn: 'It comes out the same way as any drain: he bears down, one steady pull, the wound covered at once.', src: ['ormc', 'bell'] }] }
  ];

  /* the short names of the sources, as shown under a learning point */
  const SRC = { bts23: 'BTS 2023', bts23x: 'BTS 2023, appendix 10', bts10: 'BTS 2010', maker: 'Maker’s guide', zisis: 'Zisis 2015', dugan: 'Dugan 2017', french: 'French 2016', bell: 'Bell 2001', psnet: 'PSNet 2017', ajs20: 'Am J Surg 2020',
    ormc: 'ORMC 2016', east11: 'EAST 2011', east21: 'EAST 2021', pigtail: 'Bauman 2021', merck: 'Merck Manual 2026' };

  /* ================================================================== the page ================================================================== */
  const PK = root.PFT_PROC, BTSPROC = PK && PK.S && PK.S.btsproc ? PK.S.btsproc : 'Asciak R, Bedawi EO, Bhatnagar R, et al. British Thoracic Society clinical statement on pleural procedures. Thorax 2023;78(Suppl 3):s43–68.';
  const TOPIC = { title: 'Chest tube lab: from placement to removal', short: 'Chest tube lab', kicker: 'Choose the drain, place it, connect the unit and read it; then suction, water seal, the clamp and removal, one decision at a time', blocks: [
    { p: 'Four patients, each followed from the decision to drain to the day the tube comes out. Every step is a choice that answers back or a job to do on the drainage unit itself. Nothing is scored against you; the count is of steps answered right the first time.' },
    { widget: 'ctube_lab', cls: 'full' },
    { h: 'The unit on its own' },
    { p: 'Set the patient and the tubing, then work the unit and read what it says. The drawing is a three-chamber drain with dry suction and a water seal.' },
    { widget: 'ctube_unit', cls: 'full' },
    { h: 'Three chambers' },
    { ul: ['Collection: what has drained, read from the graduated columns. The trend matters more than the total.',
      'Water seal: 2 cm of water that lets air out of the chest and not back. It is filled before the patient is connected. Its scale shows the negative pressure in the chest; its meter shows the size of an air leak, from column 1 (low) to 7 (high).',
      'Suction control: a dial, preset at −20 cm H2O with stops at −10, −15, −20, −30 and −40, and a float that appears in a window when the source delivers enough flow for the setting. Turning the wall up further does not pull harder than the dial.',
      'With suction on, the pressure in the chest is the dial plus the reading on the water-seal scale: −20 on the dial and −10 on the scale is −30 cm H2O.',
      'Upright, below the chest, with no loops of tubing hanging below the unit. A unit that is knocked over with the suction off is replaced.'] },
    { h: 'Reading the water seal' },
    { table: { head: ['You see', 'It means', 'Do'], rows: [
      ['The water moves with the breath', 'The tube is open and in the pleural space. On positive pressure the direction reverses.', 'Chart it.'],
      ['No movement', 'The lung is up against the tube, or the tube is blocked, kinked or out.', 'Look at the patient and the film; check the tubing for kinks; flush a small drain with saline.'],
      ['Bubbling with the breath or a cough', 'Air is leaving the chest: a leak from the lung.', 'Chart the column it reaches. Never clamp.'],
      ['Steady bubbling that ignores the breath', 'A leak in the tubing, a connection or the unit, until shown otherwise.', 'Tighten connections; occlude the tubing for a moment at a time from the chest downwards.'],
      ['The float has left the window', 'The source is not delivering enough flow: the leak has grown or the wall has fallen.', 'Turn the wall suction up until the float returns.']] } },
    { h: 'Suction or water seal' },
    { ul: ['Suction is not routine and is not started soon after the drain goes in: a lung that has been down can flood when it is pulled up quickly.',
      'It is used when the lung fails to come up or a leak does not settle: high-volume, low-pressure suction at −10 to −20 cm H2O, raised gradually, and only through the unit or a thoracic suction regulator.',
      'To come off suction, disconnect the tubing so that the port is open to air. Tubing left on an outlet that is switched off closes the unit, and with a leak that risks a tension pneumothorax.',
      'After lung resection, small leaks sealed sooner on water seal than on suction, and large leaks (column 4 or more) were the ones that developed a pneumothorax on water seal.'] },
    { h: 'The clamp' },
    { ul: ['Never on a bubbling drain, and not for transport: on the move the water seal protects the patient.',
      'Its proper jobs: stopping a large effusion that is draining too fast (cough, chest pain, or 1.5 L in the first hour), a moment’s occlusion to find a leak in the tubing, and changing the unit.',
      'Before removal, a supervised clamp trial is used by some teams and not by others. If it is done, it follows a spell on water seal with no leak, the clamp is in plain view, and it comes off at once for breathlessness or a falling blood pressure.'] },
    { h: 'Taking it out' },
    { ul: ['For air: the bubbling has stopped, the tube is still open, and the film shows the lung up.',
      'For fluid: the drainage is small. The figures in use run from under 200 mL a day, or 2 mL/kg a day, to 450 mL a day after lobectomy.',
      'The patient bears down, the drain comes out in one steady pull, the wound is covered at once and the suture is tied.',
      'A film afterwards is considered; on a ventilator it is taken one to three hours after removal.'] },
    { h: 'What the trials found' },
    { table: { head: ['Question', 'Study', 'Found'], rows: [
      ['Suction or water seal for a leak after lung resection', 'Cerfolio 2001, randomised on day 2; 33 of 140 patients had a leak', 'By the next morning 12 of 18 leaks on water seal had sealed and 1 of 15 on suction. Of 32 patients placed on water seal, 7 developed a pneumothorax; 6 of them had a leak of 4 out of 7 or more.'],
      ['The same question, later trials and meta-analyses', 'Marshall 2002; Brunelli 2004; Alphonso 2005; Coughlin 2012; Lang 2015 (as summarised by French 2016)', 'Marshall: leaks lasted 1.5 days on water seal and 3.27 on suction. Brunelli and Alphonso: no difference in prolonged leaks. Pooled: fewer pneumothoraces on suction, shorter leaks and fewer days of tube on water seal. No strong evidence for either.'],
      ['Suction for pneumothorax in medical patients', 'Reed 2007, 29 patients: water seal, −10 or −20', 'No difference, in a trial too small to conclude from.'],
      ['Water seal before removal', 'Martino 1999, 205 trauma patients', 'After a spell on water seal, more small pneumothoraces were seen (13 against 9) and fewer tubes were replaced (1 against 7).'],
      ['End of inspiration or end of expiration', 'Bell 2001, 102 tubes in 69 trauma patients', 'Recurrent pneumothorax after 8% and 6% of removals: no difference.'],
      ['The same, after lung resection', 'Cerfolio 2013, randomised (as summarised by French 2016)', 'Pneumothorax after 32% of removals at full inspiration and 16% at full expiration.'],
      ['How little drainage before removal', 'Younes 2002, randomised: 100, 150 or 200 mL a day. Cerfolio 2008, 2,077 patients after resection: 450 mL a day', 'No disadvantage to the higher threshold in the trial; 0.55% readmitted for an effusion in the cohort.'],
      ['Clamping before removal', 'A cohort of 499 trauma patients, 2009 to 2015, not randomised', '2 of 214 clamp trials failed and none ended in tension. Another drainage procedure was needed in 6% after a clamp trial and 12% without.'],
      ['Imaging after removal on a ventilator', 'Pizano 2002, 75 patients', 'Pneumothorax in 9, all seen on the film at one hour; 2 needed a new tube.']] } },
    { note: 'A teaching model: the directions are right and the numbers on the unit are illustrative. Thresholds differ between hospitals and between surgeons; the local policy and the supervising physician govern what is done. The figures for Marshall 2002, Younes 2002, Cerfolio 2008, Cerfolio 2013, Martino 1999 and Pizano 2002 are taken from the reviews that cite them (French 2016 and the Orlando guideline), not from the papers themselves.' },
    { go: [['proc_ctube', 'Chest tube', 'the sites, the steps and the checklist'], ['proc_decomp', 'Tension pneumothorax', 'the minute before the drain'], ['proc_lytic', 'Intrapleural tPA and DNase', 'when an infected space will not drain']] },
    { src: [BTSPROC,
      'British Thoracic Society clinical statement on pleural procedures, online appendix 10: suction and digital chest drain devices. 2023.',
      'Havelock T, Teoh R, Laws D, Gleeson F. Pleural procedures and thoracic ultrasound: British Thoracic Society pleural disease guideline 2010. Thorax 2010;65(Suppl 2):ii61–76.',
      'Teleflex. Pleur-evac Cactus series (A-6000) chest drainage system, dry suction, wet seal: setup guide, and pocket guide of nursing considerations and troubleshooting (the maker’s guide; read January 2027).',
      'Zisis C, Tsirgogianni K, Lazaridis G, et al. Chest drainage systems in use. Ann Transl Med 2015;3:43.',
      'Cerfolio RJ, Bass C, Katholi CR. Prospective randomized trial compares suction versus water seal for air leaks. Ann Thorac Surg 2001;71:1613–7.',
      'Dugan KC, Laxmanan B, Murgu S, Hogarth DK. Management of persistent air leaks. Chest 2017;152:417–23.',
      'French DG, Dilena M, LaPlante S, et al. Optimizing postoperative care protocols in thoracic surgery: best evidence and new technology. J Thorac Dis 2016;8(Suppl 1):S3–11.',
      'Bell RL, et al. Chest tube removal: end-inspiration or end-expiration? J Trauma 2001;50:674–7.',
      'Nagsuk P; Cheatham ML, editor. Chest tube management. Surgical Critical Care Evidence-Based Medicine Guidelines Committee, Orlando Regional Medical Center; revised 28 September 2016.',
      'Santhosh L, Broaddus VC. Chest tube complications. AHRQ PSNet WebM&M, 1 June 2017.',
      'Clamping trials prior to thoracostomy tube removal and the need for subsequent invasive pleural drainage. Am J Surg 2020 (PMID 31948700; abstract).',
      'Mowery NT, Gunter OL, Collier BR, et al. Practice management guidelines for management of hemothorax and occult pneumothorax. J Trauma 2011;70:510–8.',
      'Patel NJ, Dultz L, Ladhani HA, et al. Management of simple and retained hemothorax: a practice management guideline from the Eastern Association for the Surgery of Trauma. Am J Surg 2021.',
      'Bauman ZM, et al. Randomized clinical trial of 14-French (14F) pigtail catheters versus 28–32F chest tubes in the management of patients with traumatic hemothorax and hemopneumothorax. World J Surg 2021 (abstract).',
      'Merck Manual Professional Version. Hemothorax (reviewed May 2026).'] },
    { find: 'chest tube lab chest drain drainage unit water seal underwater seal suction dry suction dial float air leak meter tidaling swing bubbling clamp clamping trial removal pull Valsalva pigtail haemothorax hemothorax effusion pneumothorax ventilator re-expansion oedema edema' }] };

  /* join the procedures area, after the chest tube page */
  if (PK && PK.learnTopics && PK.learnGroups && !PK.learnTopics.ctube_lab) {
    PK.learnTopics.ctube_lab = TOPIC;
    const put = (ids) => { if (ids && ids.indexOf('ctube_lab') < 0) ids.splice(ids.indexOf('proc_ctube') + 1, 0, 'ctube_lab'); };
    put((PK.learnGroups.filter(g => g.key === 'pleura')[0] || {}).ids); put(((PK.HUBS || []).filter(x => x.key === 'pleura')[0] || {}).ids);
    PK.learnCount = Object.keys(PK.learnTopics).length;
    const short0 = PK.short; PK.short = (id) => (id === 'ctube_lab' ? TOPIC.short : short0 ? short0(id) : id);
    /* the chest tube page points here first; its list of links is the one its page was built with */
    const rec = PK.P && PK.P.proc_ctube; if (rec && rec.links && !rec.links.some(l => l[0] === 'ctube_lab')) rec.links.unshift(['ctube_lab', 'Chest tube lab', 'from the decision to the day it comes out']);
  }

  root.PFT_CTUBE = { DIAL: DIAL, WALL: WALL, unit: unit, scene: scene, read: read, DANGER: DANGER, CASES: CASES, SRC: SRC, topic: TOPIC };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.PFT_CTUBE;
})(typeof window !== 'undefined' ? window : globalThis);
