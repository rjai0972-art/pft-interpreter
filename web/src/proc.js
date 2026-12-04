/* ------------------------------------------------------------------ procedures
   One record per procedure, all in the same shape, and the functions that turn a record into a page, a checklist and a
   one-page sheet:
     title, short, kicker, lead         what it is, in a paragraph
     ind[], contra{abs[], rel[]}        when to do it and when not to
     apLabel, aps[]                     the approaches side by side: { id, name, where, marks[], how[], good[], bad[], steps[] }
     fig                                which landmark drawing goes with it (drawn in the interface)
     equip[], steps[]                   what to have, and the procedure in order
     check[]                            the checklist: { phase, items[] }
     monitor[]                          what to watch during and after
     comps[]                            complications: [name, how it shows and what to do]
     pearls[], nums[], links[], src[]
   The records for the pleura and bronchoscopy are in proc2.js, and for the abdomen, the heart and the bedside in proc3.js.
   Pure functions; nothing here touches the page and nothing is stored. These are study aids: the hospital's policy and the
   supervising physician govern what is done. */
(function (root) {
  'use strict';
  const P = {}, ORDER = [];
  const esc = (s) => String(s === null || s === undefined ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  function add(id, rec) { rec.id = id; P[id] = rec; ORDER.push(id); return rec; }

  const GROUPS = [
    { title: 'Start', ids: ['proc_start'] },
    { title: 'Lines and access', ids: ['proc_cvc', 'proc_hd', 'proc_art', 'proc_pac', 'proc_io'] },
    { title: 'Airway', ids: ['proc_rsi', 'proc_pdt', 'proc_cric'] },
    { title: 'Pleura', ids: ['proc_thora', 'proc_ctube', 'proc_decomp', 'proc_ipc', 'proc_lytic'] },
    { title: 'Bronchoscopy', ids: ['proc_bronch', 'proc_bx', 'proc_ebus'] },
    { title: 'Abdomen and spine', ids: ['proc_para', 'proc_lp'] },
    { title: 'Heart', ids: ['proc_peri', 'proc_cv', 'proc_tvp'] },
    { title: 'At the bedside', ids: ['proc_prone', 'proc_apnea'] }];

  /* ================================================================== the checklist every procedure shares ================================================================== */
  const UNIVERSAL = [
    { phase: 'Before you start', items: ['The indication still stands, and a less invasive option will not do', 'Consent, or the emergency, is documented', 'Allergies, anticoagulants, platelets and INR have been looked at for this procedure', 'The imaging has been seen by the person holding the needle', 'Monitoring is on and someone other than the operator is watching it', 'Help is in the room or knows it may be called'] },
    { phase: 'Time-out, aloud', items: ['Patient named by two identifiers', 'Procedure, side and site said aloud and the site marked', 'Everyone introduced; anyone may stop the procedure', 'Equipment and the rescue plan are in the room'] },
    { phase: 'Before you leave', items: ['Wires, needles and sharps counted and disposed of', 'Specimens labelled at the bedside', 'Confirmation of position or effect ordered and looked at', 'Note written: indication, site, attempts, findings, complications', 'Orders and a plan for the next hours handed over'] }];

  /* ================================================================== local anaesthetic ================================================================== */
  const LIDO = { plain: { perKg: 4.5, cap: 300 }, epi: { perKg: 7, cap: 500 } };     // lidocaine, mg/kg and the absolute ceiling in mg
  /* wt in kg; pct 1 or 2 (10 or 20 mg/mL); epi true when mixed with adrenaline */
  function lido(wt, pct, epi) {
    const w = Number(String(wt === undefined || wt === null ? '' : wt).replace(',', '.')), c = Number(pct) === 2 ? 2 : 1, L = epi ? LIDO.epi : LIDO.plain;
    if (!isFinite(w) || w <= 0) return { error: 'Enter a weight.' };
    if (w < 20 || w > 300) return { error: 'Weight outside 20–300 kg.' };
    const mg = Math.min(L.cap, L.perKg * w);
    return { wt: w, pct: c, epi: !!epi, mg: mg, capped: L.perKg * w > L.cap, ml: mg / (c * 10) };
  }
  function lidoTable(wt) { return [[1, false], [2, false], [1, true], [2, true]].map(x => lido(wt, x[0], x[1])); }

  /* ================================================================== from a record to a page ================================================================== */
  function topic(id) {
    const r = P[id]; if (!r) return null; if (r.blocks) return { title: r.title, short: r.short, kicker: r.kicker, blocks: r.blocks };
    const B = [{ p: r.lead }, { widget: 'procglance:' + id, cls: 'full' }];
    if (r.aps && r.aps.length) { B.push({ h: r.apLabel || 'Approaches' }); B.push({ widget: 'procap:' + id, cls: 'full' }); }
    if (r.equip && r.equip.length) B.push({ fold: 'What to have at the bedside', blocks: [{ ul: r.equip }] });
    if (r.steps && r.steps.length) B.push({ h: 'The procedure, in order', ol: r.steps });
    B.push({ h: 'Checklist' }); B.push({ widget: 'proccheck:' + id, cls: 'full' });
    if (r.monitor && r.monitor.length) B.push({ h: 'Monitoring, during and after', ul: r.monitor });
    if (r.comps && r.comps.length) B.push({ h: 'Complications', table: { head: ['What', 'How it shows, and what to do'], rows: r.comps } });
    if (r.pearls && r.pearls.length) B.push({ h: 'Pearls', ul: r.pearls });
    B.push({ h: 'One-pager' }); B.push({ widget: 'procone:' + id, cls: 'full' });
    if (r.links && r.links.length) B.push({ go: r.links });
    B.push({ note: 'A study aid. Thresholds differ between hospitals; the local policy and the supervising physician govern what is done.' });
    B.push({ src: r.src });
    /* the indications, approaches and checklist are drawn by widgets; this block draws nothing and lets the search read them */
    B.push({ find: [].concat(r.ind, r.contra.abs, r.contra.rel, (r.aps || []).reduce((a, x) => a.concat([x.name, x.where], x.marks, x.how, x.good, x.bad, x.steps || []), []), (r.check || []).reduce((a, ph) => a.concat([ph.phase], ph.items), []), (r.nums || []).map(x => x.join(' '))).join(' ') });
    return { title: r.title, short: r.short, kicker: r.kicker, blocks: B };
  }
  function checklist(id) {
    const r = P[id]; if (!r || !r.check) return [];
    return r.check.map((ph, i) => ({ phase: ph.phase, items: ph.items.map((t, j) => ({ key: id + ':' + i + ':' + j, text: t })) }));
  }
  function countChecks(id) { return checklist(id).reduce((n, ph) => n + ph.items.length, 0); }
  function compare(id) {
    const r = P[id]; if (!r || !r.aps) return null;
    return { head: [r.apLabel || 'Approach', 'Landmarks', 'For', 'Against'], rows: r.aps.map(a => [a.name, (a.marks || []).join(' '), (a.good || []).join('; '), (a.bad || []).join('; ')]) };
  }

  /* ================================================================== the one-pager ================================================================== */
  const OP_CSS = [
    '.op-sheet{box-sizing:border-box;width:816px;min-height:1056px;padding:34px 38px 26px;background:#fff;color:#333f48;font-family:"Libre Franklin",Arial,Helvetica,sans-serif;font-size:10.4px;line-height:1.34}',
    '.op-sheet *{box-sizing:border-box;margin:0}',
    '.op-sheet.s1{font-size:9.9px}.op-sheet.s2{font-size:9.4px}.op-sheet.s3{font-size:8.9px;line-height:1.31}.op-sheet.s4{font-size:8.5px;line-height:1.29}',
    '.op-head{display:flex;justify-content:space-between;align-items:flex-end;gap:16px;border-bottom:3px solid #bf5700;padding-bottom:6px;margin-bottom:8px}',
    '.op-head h1{font-family:"Charis SIL",Georgia,serif;font-size:2.15em;line-height:1.05;font-weight:700;color:#333f48}',
    '.op-head p{font-size:1.02em;color:#5b6770;margin-top:2px}.op-tag{font-size:.86em;letter-spacing:.12em;text-transform:uppercase;color:#bf5700;font-weight:700;white-space:nowrap}',
    '.op-cols{column-count:2;column-gap:20px}.op-sec{break-inside:avoid;margin-bottom:.8em}.op-wide{column-span:all}.op-flow{break-inside:auto}.op-ph{break-inside:avoid}',
    '.op-sec h2{font-size:.9em;letter-spacing:.1em;text-transform:uppercase;color:#bf5700;font-weight:700;margin-bottom:2px;border-bottom:1px solid #d6d2c4;padding-bottom:1px}',
    '.op-sec ul,.op-sec ol{padding-left:1.25em}.op-sec li{margin:0 0 1px}.op-sec li b{font-weight:600}',
    '.op-sec h3{font-size:.95em;font-weight:700;margin:3px 0 1px}',
    '.op-sec table{width:100%;border-collapse:collapse}.op-sec th,.op-sec td{text-align:left;vertical-align:top;padding:2px 6px 2px 0;border-bottom:1px solid #e6e2d6}.op-sec th{font-weight:700;font-size:.94em;color:#5b6770}',
    '.op-sec td:first-child{font-weight:600;width:17%}',
    '.op-check{list-style:none;padding-left:0 !important}.op-check li{padding-left:1.35em;position:relative}.op-check li::before{content:"";position:absolute;left:0;top:.2em;width:.78em;height:.78em;border:1px solid #333f48;border-radius:2px}',
    '.op-nums{display:flex;flex-wrap:wrap;gap:4px 14px}.op-nums span{white-space:normal}.op-nums b{font-weight:700}',
    '.op-foot{margin-top:8px;padding-top:5px;border-top:1px solid #d6d2c4;font-size:.88em;color:#6b767e;display:flex;justify-content:space-between;gap:16px}',
    '.op-foot span:first-child{flex:1}',
    '@media print{@page{size:letter;margin:0}html,body{margin:0 !important;padding:0 !important;background:#fff !important;display:block !important}.op-sheet{box-shadow:none !important;min-height:0 !important}}'].join('\n');
  const li = (a) => a.map(x => '<li>' + esc(x) + '</li>').join('');
  const sec = (title, inner, wide) => '<section class="op-sec' + (wide ? ' op-wide' : '') + '"><h2>' + esc(title) + '</h2>' + inner + '</section>';
  /* how much text the sheet has to hold decides its type size, so that every procedure fits one page */
  function opSize(id) {
    const r = P[id]; if (!r) return 0;
    const n = (a) => (a || []).reduce((s, x) => s + (Array.isArray(x) ? x.join(' ').length : String(x).length) + 14, 0);
    let c = n(r.ind) + n(r.contra && r.contra.abs) + n(r.contra && r.contra.rel) + n(r.steps) + n(r.monitor) + n(r.comps) + n(r.pearls) + n(r.nums);
    (r.aps || []).forEach(a => { c += a.name.length + n(a.marks) + n(a.good) + n(a.bad) + 30; if (!(r.steps && r.steps.length)) c += n(a.steps); });
    (r.check || []).forEach(ph => { c += ph.phase.length + n(ph.items) + 20; });
    return c;
  }
  function opScale(id) { const c = opSize(id); return c > 6900 ? 4 : c > 6100 ? 3 : c > 5300 ? 2 : c > 4500 ? 1 : 0; }
  function onePagerBody(id) {
    const r = P[id]; if (!r || r.blocks) return '';
    const s = opScale(id), out = [];
    out.push('<header class="op-head"><div><h1>' + esc(r.title) + '</h1><p>' + esc(r.kicker) + '</p></div><span class="op-tag">Procedure one-pager</span></header>');
    out.push('<div class="op-cols">');
    out.push(sec('Indications', '<ul>' + li(r.ind) + '</ul>'));
    out.push(sec('Contraindications', (r.contra.abs && r.contra.abs.length ? '<h3>Do not</h3><ul>' + li(r.contra.abs) + '</ul>' : '') + (r.contra.rel && r.contra.rel.length ? '<h3>Think twice</h3><ul>' + li(r.contra.rel) + '</ul>' : '')));
    out.push('</div>');
    if (r.aps && r.aps.length) out.push(sec(r.apLabel || 'Approaches', '<table><thead><tr><th></th><th>Landmarks</th><th>For</th><th>Against</th></tr></thead><tbody>' +
      r.aps.map(a => '<tr><td>' + esc(a.name) + '</td><td>' + esc((a.marks || []).join(' ')) + '</td><td>' + esc((a.good || []).join('; ')) + '</td><td>' + esc((a.bad || []).join('; ')) + '</td></tr>').join('') + '</tbody></table>', true));
    out.push('<div class="op-cols">');
    if (r.steps && r.steps.length) out.push(sec('Steps', '<ol>' + li(r.steps) + '</ol>'));
    else if (r.aps && r.aps.some(a => a.steps && a.steps.length)) out.push(sec('Steps', r.aps.filter(a => a.steps && a.steps.length).map(a => '<div class="op-ph"><h3>' + esc(a.name) + '</h3><ol>' + li(a.steps) + '</ol></div>').join('')).replace('class="op-sec"', 'class="op-sec op-flow"'));
    out.push(sec('Checklist', (r.check || []).map(ph => '<div class="op-ph"><h3>' + esc(ph.phase) + '</h3><ul class="op-check">' + li(ph.items) + '</ul></div>').join('')).replace('class="op-sec"', 'class="op-sec op-flow"'));
    if (r.monitor && r.monitor.length) out.push(sec('Monitoring', '<ul>' + li(r.monitor) + '</ul>'));
    if (r.comps && r.comps.length) out.push(sec('Complications', '<ul>' + r.comps.map(c => '<li><b>' + esc(c[0]) + (c[1] ? ':</b> ' + esc(c[1]) : '</b>') + '</li>').join('') + '</ul>'));
    if (r.pearls && r.pearls.length) out.push(sec('Pearls', '<ul>' + li(r.pearls) + '</ul>'));
    if (r.nums && r.nums.length) out.push(sec('Numbers', '<div class="op-nums">' + r.nums.map(x => '<span><b>' + esc(x[0]) + ':</b> ' + esc(x[1]) + '</span>').join('') + '</div>'));
    out.push('</div>');
    out.push('<footer class="op-foot"><span>' + esc((r.src || []).map(x => x.split('. ')[0] + (/(\d{4})/.test(x) ? ' ' + x.match(/(19|20)\d{2}/)[0] : '')).join(' · ')) + '</span><span>PulmCrit Daddy · a study aid, not a protocol</span></footer>');
    return '<article class="op-sheet s' + s + '" data-op="' + esc(id) + '">' + out.join('') + '</article>';
  }
  /* the sheet is one letter page whatever typeface the reader's machine ends up using: this steps the type down until it fits */
  const OP_FIT = '(function(){var s=document.querySelector(".op-sheet");if(!s)return;function fit(){var f=12,n=0;s.style.minHeight="0";s.style.fontSize=f+"px";while(s.offsetHeight>1046&&f>6.2&&n<80){f-=0.1;s.style.fontSize=f.toFixed(2)+"px";n++;}s.style.minHeight="";}fit();if(document.fonts&&document.fonts.ready){document.fonts.ready.then(fit);}window.addEventListener("load",fit);})();';
  function onePager(id) {
    const r = P[id]; if (!r || r.blocks) return '';
    return '<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + esc(r.title) + ' · one-pager</title>' +
      '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Charis+SIL:wght@700&family=Libre+Franklin:wght@400;600;700&display=swap">' +
      '<style>body{margin:0;background:#e9e6de;display:flex;justify-content:center;padding:18px}.op-sheet{box-shadow:0 2px 14px rgba(0,0,0,.18)}\n' + OP_CSS + '</style></head><body>' + onePagerBody(id) + '<script>' + OP_FIT + '</' + 'script></body></html>\n';
  }
  function fileName(id) { const r = P[id]; return r ? r.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-one-pager.html' : ''; }

  /* ================================================================== sources used by several records ================================================================== */
  const S = {
    sir: 'Patel IJ, Rahim S, Davidson JC, et al. Society of Interventional Radiology consensus guidelines for the periprocedural management of thrombotic and bleeding risk in patients undergoing percutaneous image-guided interventions, part II. J Vasc Interv Radiol 2019;30:1168–84.',
    sites: 'Parienti JJ, Mongardon N, Mégarbane B, et al. Intravascular complications of central venous catheterization by insertion site (3SITES). N Engl J Med 2015;373:1220–9.',
    asa: 'American Society of Anesthesiologists Task Force on Central Venous Access. Practice guidelines for central venous access 2020. Anesthesiology 2020;132:8–43.',
    shea: 'Buetti N, Marschall J, Drees M, et al. Strategies to prevent central line-associated bloodstream infections in acute-care hospitals: 2022 update. Infect Control Hosp Epidemiol 2022;43:553–69.',
    kdigo: 'KDIGO Acute Kidney Injury Work Group. KDIGO clinical practice guideline for acute kidney injury. Kidney Int Suppl 2012;2:1–138.',
    das: 'Ahmad I, El-Boghdadly K, Iliff H, et al. Difficult Airway Society 2025 guidelines for management of unanticipated difficult tracheal intubation in adults. Br J Anaesth 2025;136:283–307.',
    bts: 'Roberts ME, Rahman NM, Maskell NA, et al. British Thoracic Society guideline for pleural disease. Thorax 2023;78(Suppl 3):s1–42.',
    btsproc: 'Asciak R, Bedawi EO, Bhatnagar R, et al. British Thoracic Society clinical statement on pleural procedures. Thorax 2023;78(Suppl 3):s43–68.',
    btsbronch: 'Du Rand IA, Blaikley J, Booton R, et al. British Thoracic Society guideline for diagnostic flexible bronchoscopy in adults. Thorax 2013;68(Suppl 1):i1–44.' };

  /* ================================================================== lines and access ================================================================== */
  add('proc_cvc', { title: 'Central venous catheter', short: 'Central line', kicker: 'Internal jugular, subclavian or femoral: which vein, and how', fig: 'cvc',
    lead: 'A central line is placed for a reason that a peripheral line cannot meet. The vein is chosen by what could go wrong in this patient: the lung, the clotting, the neck, the groin. Real-time ultrasound and a full sterile field are the two things that change the complication rate most.',
    ind: ['Vasopressors or other vesicants that should not run peripherally for long', 'No adequate peripheral access', 'Central venous pressure or central venous saturation', 'A route for a pulmonary artery catheter, pacing wire or dialysis catheter', 'Large-volume resuscitation through an introducer sheath', 'Parenteral nutrition when a PICC is unsuitable'],
    contra: { abs: ['Infection or a burn over the site: use another site', 'Thrombosis or stenosis of that vein (look with ultrasound first)', 'A device or fistula on that side: pacemaker leads, dialysis access in that arm'],
      rel: ['Coagulopathy or low platelets: prefer a compressible site, jugular or femoral, over the subclavian', 'A pneumothorax or the only good lung on the other side: do not risk the subclavian on the good side', 'Raised intracranial pressure: head-down positioning and neck lines are less attractive', 'Possible future dialysis: avoid the subclavian', 'A patient who cannot keep still'] },
    apLabel: 'Which vein', aps: [
      { id: 'ij', name: 'Internal jugular', where: 'Right side first: a straight run to the right atrium and no thoracic duct.',
        marks: ['The triangle between the sternal and clavicular heads of sternocleidomastoid and the clavicle.', 'The carotid pulse is medial; the vein is lateral and in front of it.', 'By landmarks: enter at the apex of the triangle at 30–45° to the skin, aiming at the nipple on the same side.'],
        how: ['Head down 10–15°, head turned only slightly: over-rotation brings the vein on top of the artery.', 'Ultrasound in short axis: the vein is the compressible one; follow the needle tip in real time.', 'The vein is rarely more than 2 cm deep. If nothing by 3 cm, stop and look again.'],
        good: ['Compressible if it bleeds', 'Few pneumothoraces', 'On the right, the straight path for a Swan, a pacing wire or a dialysis catheter'], bad: ['Carotid puncture', 'Harder to dress; hair and secretions nearby', 'More infection and thrombosis than the subclavian in 3SITES'] },
      { id: 'sc', name: 'Subclavian or axillary', where: 'The cleanest site and the most comfortable; the one that punishes a wrong angle.',
        marks: ['Find where the medial and middle thirds of the clavicle meet; enter 1–2 cm below and lateral to that point.', 'Aim at the sternal notch with the needle almost parallel to the floor, sliding under the clavicle.', 'The vein lies in front of the artery; the pleura lies behind both.'],
        how: ['Head down; arm at the side with gentle traction towards the feet.', 'Once in the vein turn the bevel towards the feet, to steer the wire down rather than up the neck.', 'With ultrasound the axillary vein is punctured more laterally, in plane, over the second rib.'],
        good: ['Fewest bloodstream infections and symptomatic thromboses (3SITES)', 'Comfortable; landmarks survive a collar and obesity'], bad: ['Most pneumothoraces', 'Cannot be compressed: avoid in coagulopathy', 'Stenosis later: avoid if dialysis access may be needed', 'The wire can turn up into the neck'] },
      { id: 'fem', name: 'Femoral', where: 'Fast, and out of the way of the airway and of chest compressions.',
        marks: ['The inguinal ligament runs from the anterior superior iliac spine to the pubic tubercle.', 'From lateral to medial: nerve, artery, vein.', 'Enter 1–2 cm below the ligament, just medial to the pulse.'],
        how: ['Leg slightly abducted and turned out; head-up tilt fills the vein.', 'Stay below the ligament: above it a bleed runs into the retroperitoneum, where it cannot be compressed.', 'With ultrasound the vein is medial and compresses; lower in the thigh the artery lies over it.'],
        good: ['Quick in an arrest', 'Compressible', 'No pneumothorax'], bad: ['Most infection and thrombosis in 3SITES: not for a long stay', 'Stops the patient sitting out and walking'] }],
    equip: ['Ultrasound with a linear probe, sterile cover and gel', 'Central line kit: needle, wire, dilator, catheter, scalpel, suture', 'Chlorhexidine–alcohol, full-body drape, gown, gloves, cap and mask', 'Lidocaine 1%, saline flushes, caps, chlorhexidine dressing', 'A pressure transducer or a blood gas syringe if the vessel is in doubt'],
    steps: ['Scan first: a patent, compressible vein and its relation to the artery.', 'Position; wide chlorhexidine prep, left to dry; full-body drape; flush every lumen.', 'Local anaesthetic. Puncture under real-time ultrasound, aspirating all the way.', 'Dark, non-pulsatile blood: steady the needle, remove the syringe, pass the wire without force to no more than 20 cm. Watch the monitor for ectopy.', 'See the wire in the vein with ultrasound, in two planes, before anything larger goes in.', 'Nick the skin. Dilate only through skin and subcutaneous tissue. Never let go of the wire.', 'Catheter over the wire, wire out, aspirate and flush every lumen, cap.', 'Suture or a sutureless device; chlorhexidine dressing, dated.', 'For a neck or chest line: film or ultrasound for the tip and for pneumothorax before it is used.'],
    check: [
      { phase: 'Before', items: ['A peripheral line, midline or PICC will not do', 'Consent or documented emergency', 'Platelets, INR and anticoagulants reviewed, and the site chosen with them in mind', 'Ultrasound survey of the vein done', 'ECG, SpO2 and blood pressure on'] },
      { phase: 'Time-out', items: ['Patient, side and site said aloud', 'Allergies: chlorhexidine, lidocaine, latex', 'The assistant is asked to stop the procedure for any break in sterility'] },
      { phase: 'Sterile field', items: ['Hand hygiene', 'Cap, mask, sterile gown and gloves; cap and mask for everyone in the room', 'Chlorhexidine–alcohol scrub, dry before draping', 'Full-body drape', 'Sterile probe cover and gel'] },
      { phase: 'During', items: ['Wire seen in the vein before the dilator', 'A hand on the wire at all times', 'Every lumen aspirated and flushed'] },
      { phase: 'After', items: ['Wire out and counted', 'Dressing on and dated', 'Tip position and no pneumothorax confirmed', 'Note: site, attempts, depth at the skin, complications', 'Each day: is this line still needed?'] }],
    monitor: ['During: ECG for ectopy from the wire, SpO2, blood pressure.', 'After: a chest film, or lung and cardiac ultrasound. If arterial placement is possible, transduce the line or send a paired gas before using it.', 'The tip belongs in the lower superior vena cava, at or just above the cavo-atrial junction, parallel to the wall.', 'Look at the site every day. Take the line out the day it is no longer needed.'],
    comps: [['Arterial puncture', 'Bright, pulsatile blood or an arterial trace. Needle only: remove it and press for 5–10 minutes. If a dilator or catheter is in the artery, leave it where it is and call vascular surgery.'],
      ['Pneumothorax', 'Air in the syringe, new hypoxaemia, loss of lung sliding. Commoner with the subclavian.'],
      ['Air embolism', 'Sudden hypoxia and hypotension with an open hub. Left side down, head down, 100% oxygen, aspirate from the line.'],
      ['Arrhythmia', 'The wire or catheter is in the right heart: pull back.'],
      ['Malposition', 'Up the neck, across the midline or in the azygos vein: reposition before use.'],
      ['Infection and thrombosis', 'Least with the subclavian, most with the femoral. Full barrier precautions and early removal matter more than the site.'],
      ['Lost wire', 'Never let go of it. If it is lost, do not pull the catheter blindly: interventional radiology.']],
    pearls: ['If the blood might be arterial, do not dilate. Transduce it or send a gas.', 'The dilator causes the serious injuries. It goes only as deep as the vein.', 'Use the vessel you can see best: a good ultrasound view beats a preferred site.', 'Three attempts, then change the operator or the site.', 'Ultrasound was used in under a third of the 3SITES insertions and in 5% of the subclavian ones, so its pneumothorax rate overstates the risk with ultrasound.'],
    nums: [['Head-down tilt', '10–15°'], ['Wire', 'no deeper than 20 cm'], ['Depth at the skin', 'right 13–16 cm, left 17–20 cm'], ['Tip', 'lower SVC to cavo-atrial junction'], ['3SITES, infection or thrombosis per 1,000 catheter-days', 'subclavian 1.5, jugular 3.6, femoral 4.6']],
    links: [['ln_cvc', 'Putting in a central line', 'the longer walk-through, vein by vein'], ['ln_us', 'Ultrasound for vascular access', 'artery or vein, and following the needle'], ['proc_hd', 'Dialysis catheter', 'what changes when the line is for dialysis']],
    src: [S.sites, S.asa, S.shea, 'Graham AS, Ozment C, Tegtmeyer K, et al. Central venous catheterization. N Engl J Med 2007;356:e21.'] });

  add('proc_hd', { title: 'Dialysis catheter', short: 'Dialysis catheter', kicker: 'A non-tunnelled line for renal replacement: the site and the length decide whether it flows', fig: 'cvc',
    lead: 'A dialysis catheter is a central line with two wide lumens and a job that depends on flow. Put the tip where blood is plentiful, choose a length that reaches it, and keep away from the veins a future fistula will need.',
    ind: ['Renal replacement therapy in acute kidney injury', 'Plasma exchange and other extracorporeal treatments (check the catheter type with the team running the machine)'],
    contra: { abs: ['Infection over the site', 'Thrombosis or stenosis of the vein', 'The arm that carries a fistula or graft, or will: stay off that side'],
      rel: ['The subclavian vein: last choice, because a stenosis there ruins the arm for dialysis access', 'Coagulopathy: the dilators are large; use a compressible site and ultrasound', 'Femoral site in a patient who should be sitting out or walking'] },
    apLabel: 'Which vein, and how long', aps: [
      { id: 'ij', name: 'Right internal jugular', where: 'First choice (KDIGO).', marks: ['As for a central line: lateral to the carotid, at the apex of the sternocleidomastoid triangle, with ultrasound.', 'Catheter 12–15 cm.', 'Tip at the cavo-atrial junction or just inside the right atrium.'],
        how: ['Two dilators in sequence; each only as deep as the vein.', 'A film before first use.'], good: ['Straight path, best flow, least recirculation'], bad: ['Neck discomfort', 'More colonisation than the femoral in thin patients'] },
      { id: 'fem', name: 'Femoral', where: 'Second choice.', marks: ['Below the inguinal ligament, medial to the pulse, with ultrasound.', 'Catheter 19–24 cm: shorter than this and the tip sits in the iliac vein.', 'Tip in the inferior vena cava.'],
        how: ['Keep the hip straight during treatment; flexion stops the flow.'], good: ['Quick, no film needed, no pneumothorax'], bad: ['Flow falls when the patient sits or bends the hip', 'More colonisation with a high body-mass index'] },
      { id: 'lij', name: 'Left internal jugular', where: 'Third choice.', marks: ['Mirror image of the right, with ultrasound.', 'Catheter 15–20 cm, to get round two bends to the atrium.'], how: ['Expect more position-dependent flow.'], good: ['Spares the groin and the subclavian'], bad: ['Two bends: more malfunction', 'The tip can abut the wall of the superior vena cava'] },
      { id: 'sc', name: 'Subclavian', where: 'Last choice, on the dominant side.', marks: ['As for a central line.'], how: ['Only when nothing else is possible.'], good: ['Available when the neck and groins are not'], bad: ['Stenosis of the vein afterwards', 'Not compressible'] }],
    equip: ['As for a central line, with the dialysis catheter kit and its two dilators', 'Ultrasound', 'The lock solution your unit uses (heparin or citrate), labelled'],
    steps: ['Choose the side and site with the kidney team’s future access in mind.', 'Ultrasound, sterile field and puncture exactly as for a central line.', 'Wire in and seen in the vein in two planes.', 'A generous skin nick: the tract must take a 12–13 F catheter.', 'First dilator, then the second, each with a twisting motion and only to the depth of the vein. Wire free to move at every step.', 'Catheter over the wire to its hub; wire out.', 'Both lumens must aspirate and flush briskly, with no resistance. If one does not, rotate or reposition before suturing.', 'Lock both lumens as your unit does, clamp, cap, suture, dress.', 'Neck or chest: a film before first use.'],
    check: [
      { phase: 'Before', items: ['Side agreed with future dialysis access in mind', 'Catheter length chosen for this site', 'Platelets, INR, anticoagulants reviewed', 'Ultrasound survey done', 'Monitoring on'] },
      { phase: 'Time-out', items: ['Patient, side and site aloud', 'Allergies', 'Stop for any break in sterility'] },
      { phase: 'Sterile field', items: ['Hand hygiene, cap, mask, gown, gloves', 'Chlorhexidine–alcohol, dry', 'Full-body drape, sterile probe cover'] },
      { phase: 'During', items: ['Wire seen in the vein before dilating', 'Hand on the wire throughout', 'Both lumens aspirate and flush briskly'] },
      { phase: 'After', items: ['Both lumens locked, clamped and capped', 'Film seen before first use (neck or chest)', 'Dressing dated; “dialysis only” label on the line', 'Note written', 'Each day: is it still needed?'] }],
    monitor: ['During: ECG, SpO2, blood pressure.', 'A chest film before the first treatment for jugular and subclavian catheters (KDIGO).', 'On the machine: arterial and venous pressures. High negative arterial pressure means the tip is against a wall or the catheter is kinked.', 'Daily: site, need, and whether a tunnelled catheter should replace it if dialysis will go on beyond a week or two.'],
    comps: [['Poor flow', 'Kink, tip against the wall, wrong length, clot. Reposition the patient, swap the lumens, then image.'], ['Arterial puncture or dilation', 'As for any central line, but the hole is bigger: do not remove a catheter from an artery without surgical help.'], ['Bleeding at the site', 'Large tract and uraemic platelets: pressure, and a suture if needed.'], ['Infection', 'Use it for dialysis only; no blood draws or infusions.'], ['Vein stenosis', 'Subclavian above all: the reason it is the last choice.'], ['Pneumothorax, air embolism', 'As for a central line.']],
    pearls: ['Right jugular, then femoral, then left jugular, then subclavian.', 'Length matters as much as site: 12–15 cm right jugular, 15–20 cm left jugular, 19–24 cm femoral.', 'The dilators are long and stiff. Seat them only to the vein.', 'If a lumen will not aspirate at the bedside it will not run on the machine.', 'Do not put a dialysis catheter in the subclavian of a patient who may need a fistula.'],
    nums: [['Right jugular', '12–15 cm'], ['Left jugular', '15–20 cm'], ['Femoral', '19–24 cm'], ['Order of sites', 'R jugular, femoral, L jugular, subclavian']],
    links: [['proc_cvc', 'Central venous catheter', 'the technique in full'], ['ln_cvc', 'Putting in a central line', 'vein by vein']],
    src: [S.kdigo, S.asa, 'Parienti JJ, Thirion M, Mégarbane B, et al. Femoral vs jugular venous catheterization and risk of nosocomial events in adults requiring acute renal replacement therapy. JAMA 2008;299:2413–22.'] });

  add('proc_art', { title: 'Arterial line', short: 'Arterial line', kicker: 'Radial first, femoral when the wrist will not do', fig: 'wrist',
    lead: 'An arterial line gives a pressure with every beat and blood without a needle. The radial artery is first choice because the hand has a second supply. In deep shock on high-dose vasopressors the wrist can read lower than the aorta, and a femoral line settles it.',
    ind: ['Shock, or any vasoactive infusion being titrated', 'Frequent blood gases or sampling', 'Pulse-contour cardiac output', 'A cuff that cannot be trusted or cannot be used'],
    contra: { abs: ['No pulse or no collateral flow in that limb', 'Infection or a full-thickness burn at the site', 'A dialysis fistula in that arm'],
      rel: ['Coagulopathy: choose a superficial, compressible artery', 'Raynaud’s disease or severe peripheral arterial disease', 'A vascular graft at the site (femoral)', 'An arm that may be needed for a fistula'] },
    apLabel: 'Which artery', aps: [
      { id: 'radial', name: 'Radial', where: 'First choice.', marks: ['Between the radial styloid and the tendon of flexor carpi radialis.', 'Puncture 1–2 cm proximal to the wrist crease.'],
        how: ['Wrist extended 30–45° over a roll and taped.', 'Needle at 30–45°; after the flash, flatten it and advance a millimetre before sliding the catheter or the wire.', 'Ultrasound, out of plane, following the tip: more first-pass success.'], good: ['Superficial, compressible, dual supply to the hand'], bad: ['Small and spasm-prone', 'Can under-read the central pressure on high-dose vasopressors'] },
      { id: 'femoral', name: 'Femoral', where: 'When the wrists fail, or the radial number does not fit the patient.', marks: ['Below the inguinal ligament, over the femoral head, at the pulse.', 'The vein is medial, the nerve lateral.'],
        how: ['Seldinger kit with a longer catheter.', 'Ultrasound to find the common femoral artery above its bifurcation.', 'Stay below the ligament.'], good: ['Large, easy in shock', 'Closest to aortic pressure'], bad: ['Groin: dressing and mobility', 'A bleed above the ligament is hidden'] },
      { id: 'axillary', name: 'Axillary or brachial', where: 'Third choice.', marks: ['Axillary: high in the axilla with the arm abducted, by ultrasound.', 'Brachial: medial to the biceps tendon at the elbow.'],
        how: ['Ultrasound and a wire.', 'Flush gently: a retrograde flush from here can reach the cerebral circulation.'], good: ['Axillary has good collaterals and a central waveform'], bad: ['Brachial is an end artery', 'Next to the nerves of the arm'] },
      { id: 'dp', name: 'Dorsalis pedis', where: 'Occasionally.', marks: ['On the dorsum of the foot, lateral to the tendon of extensor hallucis longus.'], how: ['Check the posterior tibial pulse first.'], good: ['Away from everything else'], bad: ['Systolic reads high this far out', 'Often absent or diseased'] }],
    equip: ['Arterial catheter (20 G for the radial) or a Seldinger kit', 'Ultrasound with a linear probe', 'Pressure tubing, transducer and bag at 300 mm Hg, primed without bubbles', 'Wrist roll and tape, chlorhexidine, sterile gloves and drape, lidocaine'],
    steps: ['Prime and zero the transducer before you start.', 'Position and secure the limb. Feel or scan the artery.', 'Chlorhexidine, drape, a small wheal of lidocaine beside the artery, not over it.', 'Puncture at 30–45°. At the flash, flatten and advance slightly so the catheter tip is inside the lumen.', 'Slide the catheter or pass the wire without force. If it will not go, you are not in the lumen.', 'Connect, look at the trace, do a fast-flush test.', 'Suture or a securing device; clear dressing; label the line as arterial.'],
    check: [
      { phase: 'Before', items: ['Indication; the site agreed', 'Collateral flow considered; no fistula in that arm', 'Clotting reviewed', 'Transducer primed, bubble-free and zeroed'] },
      { phase: 'Time-out', items: ['Patient and site aloud', 'Allergies'] },
      { phase: 'During', items: ['Chlorhexidine and sterile gloves; full barriers for the femoral', 'Catheter advanced only with free flow'] },
      { phase: 'After', items: ['Waveform seen and fast-flush test done', 'Line labelled “arterial”; no drug ports on it', 'Hand or foot warm with capillary refill', 'Alarms set', 'Note written'] }],
    monitor: ['The limb beyond the line: colour, warmth and capillary refill each shift. A white or painful hand means take it out.', 'The trace: a flat, slurred wave is overdamped; a spiky one with overshoot is underdamped. Do the fast-flush test.', 'Transducer at the level of the right atrium, re-zeroed each shift and after moving the patient.', 'Remove it when the reason has gone.'],
    comps: [['Occlusion', 'Common and usually silent and temporary at the wrist.'], ['Ischaemia', 'Rare. Remove the line; vascular surgery if it does not recover.'], ['Bleeding, haematoma, pseudoaneurysm', 'Press for at least five minutes on removal, longer in coagulopathy and at the groin.'], ['Disconnection', 'A patient can exsanguinate through an open arterial line: Luer locks and alarms on.'], ['Intra-arterial drug injection', 'Label the line and keep ports off it.'], ['Infection', 'Lower than with venous lines but not zero, especially femoral.']],
    pearls: ['The Allen test does not reliably predict hand ischaemia; do not let a normal one reassure you or an abnormal one alone stop you.', 'After the flash, flatten and advance a little: the needle is in but the catheter is not yet.', 'If the wire meets resistance, stop. Forcing it dissects the artery.', 'When the patient looks better than the radial number, measure a femoral or a cuff pressure before adding a pressor.', 'Two failed passes at the wrist: get the ultrasound.'],
    nums: [['Radial puncture', '1–2 cm above the wrist crease'], ['Angle', '30–45°, then flatten'], ['Bag pressure', '300 mm Hg'], ['Radial catheter', '20 G']],
    links: [['ln_artline', 'Putting in an arterial line', 'radial, femoral and axillary in detail'], ['mon_art', 'The arterial line', 'damping, the fast-flush test and what the wave means'], ['ln_fix', 'Fix the line', 'a troubleshooting lab']],
    src: ['Tegtmeyer K, Brady G, Lai S, Hodo R, Braner D. Placement of an arterial line. N Engl J Med 2006;354:e13.', 'Scheer BV, Perel A, Pfeiffer UJ. Clinical review: complications and risk factors of peripheral arterial catheters used for haemodynamic monitoring in anaesthesia and intensive care medicine. Crit Care 2002;6:199–204.', S.asa] });

  add('proc_pac', { title: 'Pulmonary artery catheter', short: 'Swan–Ganz', kicker: 'Floating it: the checklist, and what to do when it will not go',
    lead: 'The catheter is carried through the right heart by its balloon while you read the pressure at its tip. The rule that prevents most harm is simple: the balloon is up whenever the catheter moves forward and down whenever it moves back.',
    ind: ['Shock that echo and the bedside have not explained', 'Cardiogenic shock: staging it, and guiding mechanical support', 'Pulmonary hypertension: diagnosis and response to treatment', 'Right-ventricular failure', 'Assessment for transplant or a ventricular assist device'],
    contra: { abs: ['Right-sided endocarditis, tumour or thrombus', 'A mechanical tricuspid or pulmonic valve'],
      rel: ['Left bundle branch block: the catheter can cause right bundle branch block and so complete block; have pacing ready', 'Severe coagulopathy', 'Newly placed pacemaker or defibrillator leads', 'Severe pulmonary hypertension: more risk of rupture; smaller balloon volumes'] },
    apLabel: 'Which route', aps: [
      { id: 'rij', name: 'Right internal jugular', where: 'The catheter’s own curve follows this path.', marks: ['Introducer in the right internal jugular vein.', 'Rough depths: right atrium 20 cm, right ventricle 30 cm, pulmonary artery 40 cm, wedge 50 cm.'], how: ['Curve pointing towards the patient’s left as it enters.'], good: ['Shortest, straightest'], bad: ['Carotid puncture when the sheath is placed'] },
      { id: 'lsc', name: 'Left subclavian', where: 'Also follows the curve.', marks: ['Add about 5 cm to the right jugular depths.'], how: ['As above.'], good: ['Comfortable for a long stay'], bad: ['Pneumothorax; kinks under the clavicle'] },
      { id: 'fem', name: 'Femoral', where: 'Hardest to float.', marks: ['Add about 15 cm; fluoroscopy helps.'], how: ['The catheter must turn up through the tricuspid valve and then back on itself.'], good: ['Available when the neck is not'], bad: ['Coiling in the right atrium', 'Infection, immobility'] }],
    equip: ['Introducer sheath one size larger than the catheter, with a sterile sleeve', 'Pulmonary artery catheter, 1.5 mL balloon syringe', 'Transducers for the distal and proximal ports, zeroed', 'Defibrillator with pacing in the room'],
    steps: ['Place the introducer as a central line. Thread the sterile sleeve onto the catheter before anything else.', 'Flush all lumens, connect the distal port, zero. Test the balloon with 1.5 mL of air: symmetrical, no leak.', 'Advance to 15–20 cm, past the end of the sheath, until a right atrial trace appears. Inflate the balloon.', 'Advance steadily. Right ventricle: the systolic pressure jumps and the diastolic falls to near zero. Do not linger here.', 'Pulmonary artery: the diastolic steps up and a notch appears.', 'Wedge: the trace flattens to an atrial shape. Stop. Note the depth.', 'Deflate. The pulmonary artery trace must return. Pull back a centimetre or two if it stays wedged.', 'Lock the sleeve, dress, order a film.'],
    check: [
      { phase: 'Before', items: ['The question the catheter will answer is written down', 'ECG looked at for left bundle branch block', 'Echo: no right-sided mass; tricuspid valve seen', 'Pacing available'] },
      { phase: 'Time-out', items: ['Patient and site said aloud; allergies', 'Full barrier precautions, as for any central line', 'Sleeve on before the catheter is inserted', 'Lumens flushed, transducer zeroed at the right atrium', 'Balloon tested'] },
      { phase: 'During', items: ['Balloon up to advance, down to withdraw', 'Trace watched continuously and named aloud at each chamber', 'No more than 15 cm advanced without a change in the trace'] },
      { phase: 'After', items: ['Balloon down and the syringe left unlocked', 'Pulmonary artery trace present, not wedged', 'Depth at the hub recorded', 'Film seen: tip in a main or proximal lobar pulmonary artery, not out in the lung', 'Each day: is it still answering a question?'] }],
    monitor: ['A continuous pulmonary artery trace on the monitor. A trace that wedges on its own means the tip has migrated: pull back at once.', 'Wedge for no more than two or three breaths, at end-expiration, with the smallest volume that wedges.', 'Never flush with the balloon wedged.', 'Daily film; remove within days, when the question is answered.'],
    comps: [['Ventricular ectopy or tachycardia', 'In the right ventricle. Move on to the pulmonary artery or pull back to the atrium.'], ['Right bundle branch block', 'Matters when the left bundle is already blocked: complete heart block.'], ['Pulmonary artery rupture', 'Haemoptysis after wedging. Affected side down, reverse anticoagulation, selective intubation, theatre or radiology.'], ['Knotting or coiling', 'More than 15 cm advanced with no change in the trace. Do not pull against resistance: film.'], ['Pulmonary infarction', 'A catheter left wedged or migrated distally.'], ['Infection, thrombosis', 'Rises with every day in place.']],
    pearls: ['Inflate to advance, deflate to withdraw.', 'If it will not pass the tricuspid valve, try a deep breath in, or a little head-up and left-side-down positioning.', 'If the balloon wedges with less than 1 mL, the tip is too far out: pull back.', 'Read the wedge at end-expiration from the trace, not from the number on the monitor.', 'In severe tricuspid regurgitation or a large right ventricle it may only go with fluoroscopy.'],
    nums: [['Balloon', '1.5 mL of air'], ['From the right jugular', 'RA 20, RV 30, PA 40, wedge 50 cm'], ['Limit', '15 cm without a new trace'], ['Wedge time', 'two or three breaths']],
    links: [['hemo_float', 'Floating the Swan in three dimensions', 'the route, the depths and the traces together'], ['hemo_swan', 'The pulmonary artery catheter', 'what it measures'], ['ln_pa_patterns', 'Knowing where the tip is', 'the traces']],
    src: ['Kelly CR, Rabbani LE. Pulmonary-artery catheterization. N Engl J Med 2013;369:e35.', 'Chatterjee K. The Swan–Ganz catheters: past, present, and future. Circulation 2009;119:147–52.'] });

  add('proc_io', { title: 'Intraosseous access', short: 'Intraosseous', kicker: 'A line into the marrow when a vein will not come',
    lead: 'In an arrest or deep shock, a needle drilled into the marrow gives working access in under a minute. Anything that can go into a vein can go into it. It is a bridge of hours, and the limb must be watched for as long as it is in.',
    ind: ['Cardiac arrest or shock when a peripheral line has failed after two attempts or about 90 seconds', 'Any emergency in which drugs or fluid are being delayed by access'],
    contra: { abs: ['A fracture in that bone', 'An intraosseous attempt in the same bone in the last 48 hours', 'A prosthesis or orthopaedic hardware at the site', 'Infection or a burn over the site', 'No landmarks'],
      rel: ['Osteogenesis imperfecta or severe osteoporosis', 'An injured inferior vena cava: use a site that drains to the superior vena cava'] },
    apLabel: 'Which bone', aps: [
      { id: 'humerus', name: 'Proximal humerus', where: 'Closest to the heart and the best flow.', marks: ['Hand on the abdomen, elbow against the side.', 'Greater tubercle, 1–2 cm above the surgical neck.', 'Aim 45° to the front of the body, towards the opposite hip.'],
        how: ['45 mm needle in adults.', 'Secure the arm: lifting it over the head pulls the needle out.'], good: ['Fastest flow; drugs reach the heart quickly'], bad: ['Dislodges when the arm is abducted', 'Landmark is harder in the obese'] },
      { id: 'tibia', name: 'Proximal tibia', where: 'The easiest landmark.', marks: ['The flat medial surface of the tibia.', 'About 2 cm medial to the tibial tuberosity, roughly 3 cm below the patella.'],
        how: ['Needle at 90° to the bone.', '25 mm needle; 45 mm when the tissue over the bone is thick.'], good: ['Out of the way of the airway and of compressions'], bad: ['Slower flow than the humerus'] },
      { id: 'dtibia', name: 'Distal tibia', where: 'An alternative when the knee cannot be used.', marks: ['About 3 cm above the most prominent part of the medial malleolus, on the flat of the bone.'], how: ['Needle at 90° to the bone.'], good: ['Thin cover even in the obese'], bad: ['Slowest flow'] }],
    equip: ['Powered driver and needle sets: 25 mm and 45 mm', 'Chlorhexidine, extension set primed with saline, 10 mL flush', 'Lidocaine 2% without preservative for a conscious patient', 'Pressure bag, stabiliser dressing, wristband for the time'],
    steps: ['Find the landmark. Clean the skin.', 'Push the needle through the skin until it touches bone. At least one 5 mm mark must still be visible above the skin; if not, the needle is too short.', 'Drill with gentle pressure until it gives. Stop.', 'Remove the stylet. The needle should stand firm in the bone.', 'Attach the primed extension set. Marrow may or may not aspirate.', 'Conscious patient: lidocaine 2% slowly into the marrow before the flush, as the device instructions give it (40 mg for an adult).', 'Flush hard with 5–10 mL of saline. No flush, no flow.', 'Infuse under a pressure bag. Dress, and write the time on the limb.'],
    check: [
      { phase: 'Before', items: ['Bone chosen: no fracture, hardware, infection or recent attempt', 'Needle length chosen for the tissue over the bone'] },
      { phase: 'During', items: ['A 5 mm mark visible with the tip on bone', 'Needle firm in the bone after drilling', 'Flushed with 5–10 mL'] },
      { phase: 'After', items: ['Limb checked for swelling at once', 'Pressure bag on', 'Time written on a band or the dressing', 'Limb re-checked with every drug and every 15 minutes at first', 'Plan for a definitive line; out within 24 hours'] }],
    monitor: ['The limb, repeatedly: a swelling, tense calf or arm means the fluid is going into the tissue. Stop and remove the needle.', 'Flow slows without pressure: a bag at 300 mm Hg.', 'Remove within 24 hours.'],
    comps: [['Extravasation and compartment syndrome', 'The complication that matters. Through-and-through placement, a second hole in the same bone, or a dislodged needle.'], ['Dislodgement', 'Especially at the humerus when the arm is moved.'], ['Pain on infusion', 'Marrow pressure. Lidocaine first in a conscious patient.'], ['Osteomyelitis', 'Rare; rises with time in place.'], ['Fracture', 'Rare; brittle bone.']],
    pearls: ['Pressors, blood and contrast can all go through it.', 'No flush, no flow.', 'Tell the laboratory if blood from it is sent.', 'A swelling limb is a compartment syndrome in the making, not a nuisance.', 'It buys time for a proper line. Use the time.'],
    nums: [['Needle', '25 mm tibia, 45 mm humerus or thick tissue'], ['Flush', '5–10 mL'], ['Pressure bag', '300 mm Hg'], ['Dwell', 'no more than 24 hours']],
    links: [['proc_cvc', 'Central venous catheter', 'the definitive line']],
    src: ['Petitpas F, Guenezan J, Vendeuvre T, et al. Use of intra-osseous access in adults: a systematic review. Crit Care 2016;20:102.', 'Dev SP, Stefan RA, Saun T, Lee S. Insertion of an intraosseous needle in adults. N Engl J Med 2014;370:e35.'] });

  /* ================================================================== airway ================================================================== */
  add('proc_rsi', { title: 'Tracheal intubation', short: 'Intubation', kicker: 'Rapid sequence induction in the ICU: the physiology is harder than the anatomy',
    lead: 'In the ICU the dangerous part of intubation is rarely the view. It is the fall in oxygen and blood pressure around induction. Resuscitate first, preoxygenate properly, say the plan aloud, and make the first attempt the best one.',
    ind: ['Oxygenation or ventilation failing despite non-invasive support', 'An airway that is not protected: coma, bulbar failure, massive haematemesis', 'The course ahead: the patient will tire, swell, or need transfer or a procedure', 'Upper airway obstruction'],
    contra: { abs: ['A valid decision not to intubate'],
      rel: ['Difficult anatomy with time to prepare: call for help and consider an awake technique', 'Partial upper airway obstruction: paralysis can turn a narrow airway into none', 'Succinylcholine: high potassium, burns or crush injury more than a day old, denervation or long immobility, malignant hyperthermia', 'Severe metabolic acidosis: apnoea removes the compensation', 'Right-ventricular failure, tamponade or other obstructive shock: induction and positive pressure can arrest the patient'] },
    apLabel: 'The plan', aps: [
      { id: 'vl', name: 'Video laryngoscope', where: 'First choice in the critically ill.', marks: ['Standard-shaped blade: used like a Macintosh, with the screen as a better view.', 'Hyperangulated blade: for the anterior larynx; the tube needs a stylet bent to match the blade.'],
        how: ['Suction first; keep the lens clear.', 'Look at the screen, deliver the tube, then watch it pass on the screen.'], good: ['First-attempt success 85% against 71% with a direct laryngoscope (DEVICE)'], bad: ['Blood, vomit and fog on the lens', 'A good view does not guarantee the tube will pass'] },
      { id: 'dl', name: 'Direct laryngoscope', where: 'When the camera is soiled or absent.', marks: ['Ear level with the sternal notch, face parallel to the ceiling.', 'Sweep the tongue left; tip in the vallecula; lift along the handle.'],
        how: ['Never lever on the teeth.', 'Bougie for a grade 3 view.'], good: ['Works through blood and vomit'], bad: ['Lower first-attempt success in the ICU'] },
      { id: 'awake', name: 'Awake, breathing', where: 'When the anatomy is the problem.', marks: ['Topical anaesthesia to the mouth, pharynx and cords.', 'Flexible scope or video laryngoscope, patient breathing.'],
        how: ['Light sedation only; no paralytic until the tube is through the cords.', 'Oxygen by nasal cannula throughout.'], good: ['The patient keeps their own airway until the tube is in'], bad: ['Needs time, cooperation and practice'] },
      { id: 'rescue', name: 'Rescue', where: 'Plans B, C and D.', marks: ['B: supraglottic airway.', 'C: two-person face mask with airways.', 'D: scalpel, bougie, tube through the cricothyroid membrane.'],
        how: ['Three attempts at intubation at most, plus one by someone more experienced.', 'Say “failed intubation” aloud and move down the plan.'], good: ['Oxygen, not the tube, is the goal'], bad: ['Delay in moving on is the usual error'] }],
    equip: ['Monitor with audible SpO2, ECG, blood pressure cycling every 2 minutes or an arterial line', 'Waveform capnography, connected and tested', 'Suction on, under the pillow', 'Bag-valve-mask with a PEEP valve; oral and nasal airways', 'Video laryngoscope switched on, and a second blade', 'Tubes: the chosen size and one smaller, cuffs tested; stylet and bougie', 'Supraglottic airway, out of its packet', 'Scalpel, bougie and a 6.0 tube in the room', 'Induction drug, paralytic, a vasopressor running or drawn up, sedation for afterwards', 'Ventilator set up'],
    steps: ['Resuscitate before you intubate: fluid if it will help, a vasopressor attached to a running line, the worst of the acidosis and hypoxaemia treated.', 'Position: ramped until the ear is level with the sternal notch; bed at the height of your xiphoid.', 'Preoxygenate for at least 3 minutes: non-invasive ventilation if hypoxaemic, otherwise a tight mask at flush-rate oxygen. Nasal cannula at 15 L/min stays on throughout.', 'Run the checklist and say the plan and the roles aloud.', 'Induction drug, then the paralytic straight after it. Wait a full 45–60 seconds.', 'Laryngoscopy. Bougie or styletted tube through the cords. Cuff up.', 'Confirm with a capnography waveform over several breaths. Then listen, and note the depth at the teeth.', 'Secure the tube. Start sedation and analgesia before the paralytic wears off. Set the ventilator. Order a film.'],
    check: [
      { phase: 'Patient', items: ['Intubation is the right thing, now; code status known', 'Blood pressure optimised: fluid, a vasopressor on a running line, a bolus dose drawn up', 'Two working lines', 'Airway examined and the difficulty said aloud', 'Preoxygenating; nasal cannula on', 'Position: ear to sternal notch'] },
      { phase: 'Equipment', items: ['SpO2 tone audible, ECG, blood pressure cycling', 'Capnography connected and tested', 'Suction working', 'Bag-valve-mask with PEEP valve, airways', 'Video laryngoscope on; second blade', 'Two tube sizes, cuffs tested; stylet or bougie', 'Supraglottic airway open', 'Scalpel, bougie, 6.0 tube in the room'] },
      { phase: 'Team', items: ['Roles: operator, drugs, assistant, runner, someone watching the monitor', 'Drugs and doses said aloud', 'Plans A to D said aloud', 'The saturation at which the attempt stops is agreed'] },
      { phase: 'After', items: ['Capnography waveform seen', 'Depth recorded; tube secured', 'Blood pressure checked now and every 2–3 minutes for 15', 'Sedation and analgesia running', 'Ventilator set, plateau pressure checked', 'Film ordered; family told; note written'] }],
    monitor: ['SpO2 with the tone on, ECG, and blood pressure every 2 minutes at least, from preoxygenation onwards.', 'Capnography is the confirmation. No waveform means the tube is not in the trachea until proved otherwise.', 'The fifteen minutes after the tube are when the pressure falls. Stay at the bedside.', 'First gas at 20–30 minutes; adjust the ventilator to it.'],
    comps: [['Hypoxaemia', 'Stop the attempt at the agreed saturation; mask ventilate with PEEP; change something before the next attempt.'], ['Hypotension and arrest', 'Commonest in the minutes after induction. Vasopressor bolus, fluid, reduce the ventilator pressures; look for tension pneumothorax and gas trapping.'], ['Oesophageal intubation', 'No sustained capnography waveform. Take it out.'], ['Aspiration', 'Suction ready; head up during preoxygenation.'], ['Right main bronchus', 'Unequal chest movement, high pressures: pull back to 21–23 cm at the teeth.'], ['Dental and airway injury', 'Lift, never lever.']],
    pearls: ['Video laryngoscope first: 85% first-attempt success against 71%.', 'Preoxygenate with non-invasive ventilation when you can: hypoxaemia during intubation fell from 18.5% to 9.1% in PREOXI.', 'Ketamine or etomidate: no difference in 28-day mortality in the 2,365-patient RSI trial, and more cardiovascular collapse with ketamine (22% against 17%). Neither rescues a patient who has not been resuscitated.', 'Give the full dose of paralytic. A half-paralysed patient is harder to intubate and is still not breathing.', 'Three attempts at most. Change something each time: position, blade, operator.', 'No capnography trace, no tube.'],
    nums: [['Ketamine', '1–2 mg/kg'], ['Etomidate', '0.2–0.3 mg/kg'], ['Propofol', '1–2 mg/kg, less in shock'], ['Rocuronium', '1.0–1.2 mg/kg'], ['Succinylcholine', '1.0–1.5 mg/kg'], ['Tube', '7.0–7.5 women, 7.5–8.0 men'], ['Depth at the teeth', 'about 21 cm women, 23 cm men']],
    links: [['proc_cric', 'Front-of-neck airway', 'when you cannot intubate and cannot oxygenate'], ['drips_sed', 'Sedation', 'what to run afterwards'], ['drips_nmb', 'Neuromuscular blockade', 'the paralytics'], ['vent_settings', 'The settings, one by one', 'the first ventilator settings']],
    src: ['Prekker ME, Driver BE, Trent SA, et al. Video versus direct laryngoscopy for tracheal intubation of critically ill adults (DEVICE). N Engl J Med 2023;389:418–29.', 'Gibbs KW, Semler MW, Driver BE, et al. Noninvasive ventilation for preoxygenation during emergency intubation (PREOXI). N Engl J Med 2024;390:2165–77.', 'RSI Investigators and the Pragmatic Critical Care Research Group. Ketamine or etomidate for tracheal intubation of critically ill adults. N Engl J Med 2025 (doi:10.1056/NEJMoa2511420).', 'Acquisto NM, Mosier JM, Bittner EA, et al. Society of Critical Care Medicine clinical practice guidelines for rapid sequence intubation in the critically ill adult patient. Crit Care Med 2023;51:1411–30.', S.das] });

  add('proc_pdt', { title: 'Percutaneous tracheostomy', short: 'Tracheostomy', kicker: 'A wire, a dilator and a bronchoscope watching from inside', fig: 'neck',
    lead: 'A percutaneous tracheostomy is a Seldinger procedure on the trachea, done at the bedside by two operators: one at the neck and one holding the bronchoscope and the airway. The view from inside is what keeps the needle in the midline and off the back wall.',
    ind: ['Ventilation expected to be prolonged', 'Failed extubation or slow weaning', 'Airway protection or secretion clearance after neurological injury', 'To reduce sedation and allow mobilisation and speech'],
    contra: { abs: ['An emergency airway: that is a cricothyrotomy', 'Infection over the site', 'An unstable cervical spine'],
      rel: ['Difficult anatomy: no palpable cricoid, a short or thick neck, goitre, previous neck surgery or radiation, a vessel across the path on ultrasound', 'High ventilator needs, for example FiO2 above 0.6 or PEEP above 10 cm H2O: the lung derecruits during the procedure', 'Uncorrected coagulopathy; commonly used limits are platelets under 50,000 and INR over 1.5', 'Haemodynamic instability', 'Raised intracranial pressure'] },
    apLabel: 'How it is guided', aps: [
      { id: 'pdt', name: 'Bronchoscope', where: 'Standard.', marks: ['Feel the thyroid notch, the cricoid and the sternal notch.', 'Puncture in the midline between the second and third tracheal rings; between the first and second is the alternative.', 'Never through the cricoid or the first ring.'],
        how: ['The scope sits in the tube and shows the needle entering at 12 o’clock.', 'It keeps the wire in the trachea and the dilator off the posterior wall.'], good: ['Midline entry confirmed', 'Posterior wall protected'], bad: ['Narrows the tube: carbon dioxide rises', 'The needle can damage the scope'] },
      { id: 'us', name: 'Ultrasound', where: 'Before, or instead of, the scope.', marks: ['Scan from the cricoid to the sternal notch.', 'Look for the thyroid isthmus, anterior jugular veins and a high innominate artery in the path.', 'Mark the ring space.'],
        how: ['Used with the bronchoscope by most; real-time guidance is possible.'], good: ['Finds vessels in the path', 'Helps in the obese neck'], bad: ['Does not show the posterior wall'] },
      { id: 'open', name: 'Surgical, in theatre', where: 'When the bedside is not safe.', marks: ['Difficult anatomy, coagulopathy that cannot be corrected, a previous tracheostomy scar.'], how: ['Refer early instead of persisting.'], good: ['Direct vision and control of bleeding'], bad: ['Transfer, theatre time'] }],
    equip: ['Percutaneous tracheostomy kit; tubes of the chosen size and one smaller', 'Bronchoscope with a swivel connector; ultrasound', 'Intubation equipment and a smaller oral tube', 'Sedation, analgesia and a paralytic; lidocaine with adrenaline', 'Capnography; suction'],
    steps: ['Two operators. FiO2 1.0. Sedation, analgesia, paralysis. Feed stopped and the stomach aspirated.', 'Roll under the shoulders, neck extended. Ultrasound for vessels. Mark.', 'Bronchoscope into the tube. Withdraw the tube under vision until its tip is just below the cords and the light shines through the mark.', 'Lidocaine with adrenaline. A 1.5–2 cm incision. Blunt dissect down to the trachea.', 'Needle in the midline between the rings, seen entering at 12 o’clock. Wire towards the carina.', 'Short dilator, then the tapered dilator to its mark, following the curve of the wire.', 'Tracheostomy tube on its loading dilator over the wire. Wire and dilator out; inner cannula in; cuff up.', 'Scope through the tracheostomy: carina seen. Capnography waveform. Only then remove the oral tube.', 'Suture and tie. Film if it was difficult or the ventilation changes.'],
    check: [
      { phase: 'Before', items: ['Indication agreed; consent', 'Feed stopped; stomach aspirated', 'Anticoagulants held; platelets and INR checked', 'Neck examined and scanned', 'FiO2 and PEEP low enough to tolerate the procedure'] },
      { phase: 'Time-out', items: ['Two operators named: neck and airway', 'Reintubation kit and a smaller tube open', 'Capnography on', 'What will be done if the airway is lost, said aloud'] },
      { phase: 'During', items: ['Tube cuff seen at the cords before the needle', 'Needle entry seen in the midline', 'Wire seen in the trachea at every step', 'Carina seen through the new tube and capnography confirmed before the oral tube comes out'] },
      { phase: 'After', items: ['Tube sutured and tied; cuff pressure 20–30 cm H2O', 'Bedside sign: date, size, percutaneous, how to manage a displaced tube', 'Spare tube, a size smaller, and the obturator at the bedside', 'First tube change not before day 7', 'Note written'] }],
    monitor: ['Capnography, SpO2 and exhaled tidal volume throughout: the scope and the leak both reduce ventilation.', 'Afterwards: bleeding at the stoma, surgical emphysema, airway pressures, cuff pressure.', 'Humidification from the first hour; inner cannula cleaned each shift.'],
    comps: [['Loss of the airway during the procedure', 'The oral tube has come back too far or its cuff is punctured. Advance it under vision or reintubate.'], ['Bleeding', 'Early: anterior jugular veins or thyroid; pressure, and the tube tamponades it. A bleed days or weeks later is an innominate artery fistula until proved otherwise: overinflate the cuff, press the artery forward against the sternum with a finger in the stoma, theatre.'], ['False passage', 'No capnography, high pressures, emphysema. Take it out and ventilate from above.'], ['Posterior wall injury', 'Prevented by watching with the scope.'], ['Pneumothorax, pneumomediastinum', 'Film if ventilation changes.'], ['Displacement in the first week', 'The tract has not formed. Do not push a tube back blindly: oxygenate and intubate from the mouth.']],
    pearls: ['The bronchoscopist is the airway operator. If the view is lost, everything stops.', 'Most resistance is skin and fascia. A slightly longer incision is safer than force.', 'If the tube comes out in the first seven days, go back to the mouth.', 'A small bright bleed days later is a warning of an innominate fistula.', 'Hold the scope back from the needle: it punctures working channels.'],
    nums: [['Level', 'between rings 2 and 3 (or 1 and 2)'], ['Incision', '1.5–2 cm'], ['Cuff pressure', '20–30 cm H2O'], ['First change', 'not before day 7']],
    links: [['proc_cric', 'Front-of-neck airway', 'the emergency version'], ['proc_bronch', 'Bronchoscopy', 'the scope on a ventilator']],
    src: ['Danish national guideline for percutaneous dilatational tracheostomy in the intensive care unit. Dan Med J 2015 (PubMed 25748872).', 'Percutaneous tracheostomy at the bedside: 13 tips for improving safety and success. J Intensive Care Med 2014 (PubMed 23753248).', 'Rajajee V, Williamson CA, West BT. Impact of real-time ultrasound guidance on complications of percutaneous dilatational tracheostomy. Crit Care 2015;19:198.'] });

  add('proc_cric', { title: 'Emergency front-of-neck airway', short: 'Front-of-neck airway', kicker: 'Cannot intubate, cannot oxygenate: scalpel, bougie, tube', fig: 'neck',
    lead: 'The tube has failed, the supraglottic airway has failed, the mask has failed and the saturation is falling. The decision to cut is the hard part. The technique takes under a minute and uses three things that are on every airway trolley.',
    ind: ['Cannot intubate and cannot oxygenate, after a best attempt at intubation, a supraglottic airway and a two-person face mask, with full paralysis'],
    contra: { abs: [], rel: ['Small children: a different technique', 'A fractured larynx or a transected trachea: tracheostomy below the injury'] },
    apLabel: 'Can you feel the membrane?', aps: [
      { id: 'cric', name: 'Membrane palpable', where: 'A single transverse stab.', marks: ['Laryngeal handshake: thumb and middle finger on the thyroid cartilage, index finger sliding down the midline.', 'The cricothyroid membrane is the dip between the thyroid cartilage and the cricoid ring.'],
        how: ['Stabilise the larynx with the non-dominant hand throughout.', 'Transverse stab through skin and membrane.'], good: ['Fastest'], bad: ['Needs landmarks that can be felt'] },
      { id: 'cricv', name: 'Membrane not palpable', where: 'Obesity, swelling, a collar.', marks: ['A vertical midline incision of 8–10 cm from the sternal notch upwards.', 'Separate the tissue with two fingers until the larynx is felt.'],
        how: ['Then stab the membrane as before.'], good: ['Finds the midline when the surface does not show it'], bad: ['More bleeding; slower'] }],
    equip: ['Scalpel with a number 10 blade', 'Bougie', 'Size 6.0 cuffed tracheal tube, lubricated', 'Syringe, bag and capnography'],
    steps: ['Say it aloud: “cannot intubate, cannot oxygenate”. Keep giving oxygen from above. Full paralysis. Neck extended.', 'Stand on the patient’s left if right-handed. Laryngeal handshake with the left hand; do not let go.', 'Transverse stab through skin and membrane, sharp edge towards you.', 'Turn the blade 90° so the sharp edge points to the feet. Pull it gently towards you to open the hole.', 'Slide the angled tip of the bougie down the far side of the blade into the trachea, 10–15 cm.', 'Blade out. Railroad the 6.0 tube over the bougie, rotating it. Stop when the cuff is just inside.', 'Cuff up. Ventilate. Capnography. Secure.'],
    check: [
      { phase: 'Before every intubation', items: ['Scalpel, bougie and 6.0 tube are in the room', 'The membrane has been felt and, if there is time, marked', 'The person who will do it is named'] },
      { phase: 'At the moment', items: ['Emergency declared aloud', 'Full paralysis given', 'Oxygen continued from above', 'Neck extended'] },
      { phase: 'After', items: ['Capnography waveform seen', 'Tube secured at a depth that keeps the cuff just inside', 'Chest film', 'Surgery or ENT called for a definitive airway', 'Note and debrief'] }],
    monitor: ['Capnography and SpO2.', 'Bleeding, surgical emphysema and airway pressures in the first hour.', 'This is a temporary airway: plan its replacement the same day.'],
    comps: [['Bleeding', 'Usually venous; the tube and pressure control it.'], ['False passage', 'In front of the trachea: no capnography, emphysema. Start again in the midline.'], ['Posterior wall or oesophageal injury', 'Blade too deep.'], ['Laryngeal fracture, later stenosis', 'The price of a life-saving airway.']],
    pearls: ['The commonest error is waiting.', 'Find the membrane before you paralyse, not after.', 'Keep hold of the larynx. The midline is lost the moment the hand moves.', 'A 6.0 tube: anything larger may not pass the membrane.', 'Rehearse it. The steps are short enough to say in one breath.'],
    nums: [['Blade', 'number 10'], ['Tube', '6.0 cuffed'], ['Bougie depth', '10–15 cm'], ['Intubation attempts first', 'three, plus one by a senior']],
    links: [['proc_rsi', 'Tracheal intubation', 'plans A to D'], ['proc_pdt', 'Percutaneous tracheostomy', 'the elective procedure']],
    src: [S.das, 'Frerk C, Mitchell VS, McNarry AF, et al. Difficult Airway Society 2015 guidelines for management of unanticipated difficult intubation in adults. Br J Anaesth 2015;115:827–48.'] });

  root.PFT_PROC = { P: P, ORDER: ORDER, GROUPS: GROUPS, S: S, UNIVERSAL: UNIVERSAL, LIDO: LIDO, add: add, esc: esc, lido: lido, lidoTable: lidoTable,
    topic: topic, checklist: checklist, countChecks: countChecks, compare: compare, OP_CSS: OP_CSS, OP_FIT: OP_FIT, opSize: opSize, opScale: opScale, onePagerBody: onePagerBody, onePager: onePager, fileName: fileName };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.PFT_PROC;
})(typeof window !== 'undefined' ? window : globalThis);
