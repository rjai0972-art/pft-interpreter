/* ========================================================================== The four parts of the guide (v8.33)
   The guide is four parts: a pulmonary side, a critical care side, the calculators and the lab. This file holds what the
   parts are made of and nothing that draws them:
     - the two introductions, one to each side (pages like any other);
     - the tags that join a chapter or a page here to the topics of Rounds on the same subject;
     - the domains of the lab, with the case sets and the simulators of each;
     - what each calculator is for (to diagnose, to rule out, to give a prognosis, a formula, a dose).
   Rounds is a separate reference written elsewhere. Its topic ids and titles are copied here for the tags only, and a test
   checks them against the Rounds page that is published with the site. */
(function (root) {
  'use strict';
  const T = {};
  const BUILT = 'Each chapter has pages to read and, where one exists, a model to handle. Read the page first: the model is there to test what the page said.';
  const TAGS = 'Where this copy of the guide carries Rounds, a chapter and its pages show tags to the Rounds topics on the same subject: the anatomy and physiology here, the management there.';

  T.intro_pulm = { title: 'The pulmonary side: start here', short: 'Introduction', kicker: 'What is on this side, and the order to read it in', blocks: [
    { p: 'This side runs from structure to function to the patient. It opens with the anatomy of the chest and the physiology of breathing, because every test and every procedure that follows is a way of looking at one or the other.' },
    { h: 'The order' },
    { ol: [
      'Anatomy. The lobes and segments, the wall of the airway level by level, the bronchial tree in three dimensions, the chest on CT, and the nodal stations of the mediastinum.',
      'Physiology. Mechanics, airflow, ventilation and dead space, diffusion, the matching of ventilation to perfusion, how oxygen and carbon dioxide are carried, and the control of breathing.',
      'Lung function. How each of those is measured, how a study is read, and an interpreter that reads one for you.',
      'The nodule. Found by accident or by screening: who is followed and who is sampled.',
      'Bronchoscopy. Deciding on it, preparing for it, and sampling through it.',
      'The pleura. Fluid and air: the needle, the drain and the emergency.'] },
    { h: 'How a chapter is built' },
    { p: BUILT + ' On this side the models are a tree to walk, a scan to scroll, a curve to bend and a study to enter.' },
    { h: 'Tags to Rounds' },
    { p: TAGS },
    { h: 'Calculators and the lab' },
    { p: 'The scores of chest medicine (Wells, PERC, PESI, Light’s criteria, BODE, GAP, STOP-BANG) are with the Calculators, where they can be searched, filtered by what they are for, and starred. The simulators and the worked cases are in the Lab, by domain.' },
    { go: [['lunganat', 'Begin with the anatomy'], ['mechanics', 'Begin with the physiology']] },
    { note: 'A fellow’s own study aid. Teaching models throughout: the directions are right, the numbers are illustrative, the local protocol governs care.' }] };

  T.intro_cc = { title: 'The critical care side: start here', short: 'Introduction', kicker: 'What is on this side, and the order to read it in', blocks: [
    { p: 'Critical care is physiology under time pressure. This side opens with the anatomy the unit works on and the physiology that joins the ventilator to the circulation; then it follows the order of a resuscitation: airway, breathing, circulation, and what holds the patient there.' },
    { h: 'The order' },
    { ol: [
      'Anatomy. The heart as echo cuts it, the conduction system and where the leads sit, the right heart as a catheter passes through it, and the vessels that lines go into.',
      'Physiology. Pressure, flow and resistance; preload, afterload and contractility; and heart–lung interaction, where one pressure axis carries both the work of breathing and the return of blood to the heart.',
      'Airway. The decision, the preparation and the tube; sedation for procedures.',
      'Breathing. The ventilator: how it breathes, every setting, the waveforms, and patients to set it for.',
      'Circulation. Haemodynamics, bedside monitoring, echo and the ECG.',
      'Drugs. What runs through the pumps: pressors, inotropes, sedation, paralysis.',
      'Support. ECMO, when the lungs or the heart need a circuit.',
      'Lines and procedures. Access, drains and the bedside procedures of the unit.'] },
    { h: 'How a chapter is built' },
    { p: BUILT + ' On this side the models are a ventilator to set, a circuit to run, a catheter to float and a monitor to read.' },
    { h: 'Tags to Rounds' },
    { p: TAGS },
    { h: 'Calculators and the lab' },
    { p: 'SOFA, the acid-base analyser, the drip calculator and the hemos calculator are with the Calculators. The cases (the ventilator’s patients, the emergencies of the ECMO circuit, shock at the bedside, the infusions, the faults on a line) are in the Lab, by domain.' },
    { go: [['echo_anatomy', 'Begin with the anatomy'], ['hemo_intro', 'Begin with the physiology']] },
    { note: 'A fellow’s own study aid. Teaching models throughout: the directions are right, the numbers are illustrative, the local protocol governs care.' }] };

  const GROUPS = [{ title: 'Introductions', ids: ['intro_pulm', 'intro_cc'] }];

  /* ---------------------------------------------------------------- tags to Rounds
     Keys are the tiles of the two sides (an area, a part of an area as a:<area>:<group>, a group of procedures as g:<key>, a
     single page as p:<page>). A page takes the tags of every tile it belongs to. */
  const ROUNDS_TOPICS = {
    'imaging': 'Interpretation of Chest Imaging', 'hypox': 'Hypoxemia & Hypercapnia', 'distress': 'Respiratory Distress', 'acid-base-disorders': 'Acid-Base Disorders',
    'pft-asthma': 'PFTs & Asthma', 'copd': 'COPD', 'ild': 'Interstitial Lung Disease', 'nodules': 'Nodules', 'bronch-hemoptysis': 'Bronchiectasis & Hemoptysis',
    'anticoagulation-management': 'Anticoagulation Management', 'thoracentesis': 'Thoracentesis', 'fluid-analysis': 'Fluid Analysis', 'tube-management': 'Tube Management',
    'echocardiography': 'Echocardiography', 'ekg-interpretation': 'EKG Interpretation', 'telemetry-and-physical-exam': 'Telemetry and Physical Exam',
    'pulmonary-artery-catheterization': 'Pulmonary Artery Catheterization', 'ultrasound-basics': 'Ultrasound Basics', 'central-line': 'Central Line', 'shock': 'Shock',
    'vent': 'Mechanical Ventilation', 'right-ventricular-failure': 'Right Ventricular Failure', 'sedation': 'Sedation', 'pain-management': 'Pain Management', 'agitation': 'Agitation',
    'niv': 'Noninvasive Oxygenation/Ventilation', 'ards': 'ARDS', 'sepsis': 'Sepsis', 'ph': 'Pulmonary Hypertension', 'heart-failure': 'Heart Failure', 'arterial-line': 'Arterial Line',
    'pericardial-disease': 'Pericardial Disease', 'valvular-heart-disease': 'Valvular Heart Disease', 'narrow-complex-tachycardia': 'Narrow Complex Tachycardia',
    'wide-complex-tachycardia': 'Wide Complex Tachycardia', 'acls-bradycardia': 'ACLS: Bradycardia', 'acls-tachycardia': 'ACLS: Tachycardia', 'pressors': 'Vasopressors',
    'ecmo': 'ECMO', 'mechanical-circulatory-support': 'Mechanical Circulatory Support', 'acls-cardiac-arrest-ttm': 'ACLS: Cardiac Arrest & TTM', 'intraosseous-line': 'Intraosseous Line',
    'ultrasound-guided-peripheral-iv': 'Ultrasound-Guided Peripheral IV', 'paracentesis': 'Paracentesis', 'lumbar-puncture': 'Lumbar Puncture', 'pericardial-drain': 'Pericardial Drain',
    'acls-defibrillation-cardioversion-pacing': 'ACLS: Defibrillation/Cardioversion/Pacing', 'neuroprognostication': 'Neuroprognostication',
    'community-acquired-pneumonia': 'Community Acquired Pneumonia', 'vte-dx': 'VTE Diagnostics', 'vte-mgmt': 'VTE Management', 'esld-overview': 'ESLD: Overview',
    'alcohol-related-liver-disease': 'Alcohol-Related Liver Disease', 'upper-gi-bleeding': 'Upper GI Bleeding', 'atrial-fibrillation-flutter': 'Atrial Fibrillation & Flutter',
    'chest-pain': 'Chest Pain', 'qtc-prolongation': 'QTc Prolongation', 'sleep-medicine': 'Sleep Medicine', 'altered-mental-status': 'Altered Mental Status', 'cns-emergencies': 'CNS Emergencies',
    'chronic-kidney-disease': 'Chronic Kidney Disease', 'acute-kidney-injury': 'Acute Kidney Injury', 'sodium-disorders': 'Sodium Disorders', 'calcium-disorders': 'Calcium Disorders',
    'thrombocytopenia': 'Thrombocytopenia', 'coagulation-disorders': 'Coagulation Disorders', 'perioperative-medicine': 'Perioperative Medicine', 'outpatient-cv-health': 'Outpatient CV Health',
    'monitoring-dvt-ppx-peri-procedural-ac': 'Monitoring, DVT PPX, & Peri-Procedural AC' };
  const ROUNDS_TAGS = {
    /* the pulmonary side */
    'a:airway:Anatomy': ['imaging'],
    'a:airway:Physiology': ['hypox', 'distress', 'acid-base-disorders'],
    'pft': ['pft-asthma', 'copd', 'ild'],
    'interpret': ['pft-asthma', 'copd', 'ild'],
    'cancer': ['nodules', 'imaging'],
    'a:airway:Bronchoscopy': ['bronch-hemoptysis', 'ild', 'anticoagulation-management'],
    'g:bronch': ['bronch-hemoptysis', 'sedation'],
    'g:pleura': ['thoracentesis', 'fluid-analysis', 'tube-management'],
    /* the critical care side */
    'p:echo_anatomy': ['echocardiography'],
    'p:conduction': ['ekg-interpretation'],
    'p:leads': ['telemetry-and-physical-exam'],
    'p:hemo_float': ['pulmonary-artery-catheterization'],
    'p:ln_us': ['ultrasound-basics', 'central-line'],
    'a:hemo:Start': ['shock', 'pulmonary-artery-catheterization'],
    'hl': ['vent', 'right-ventricular-failure', 'shock'],
    'g:airway': ['distress', 'tube-management', 'sedation'],
    'g:sed': ['sedation', 'pain-management', 'agitation'],
    'vent': ['vent', 'niv', 'ards', 'hypox'],
    'hemo': ['shock', 'sepsis', 'right-ventricular-failure', 'ph', 'heart-failure'],
    'monitor': ['arterial-line', 'central-line', 'pulmonary-artery-catheterization'],
    'echo': ['echocardiography', 'ultrasound-basics', 'pericardial-disease', 'valvular-heart-disease'],
    'ecg': ['ekg-interpretation', 'narrow-complex-tachycardia', 'wide-complex-tachycardia', 'acls-bradycardia', 'acls-tachycardia'],
    'drips': ['pressors', 'sedation', 'sepsis', 'shock'],
    'ecmo': ['ecmo', 'ards', 'mechanical-circulatory-support', 'acls-cardiac-arrest-ttm'],
    'g:lines': ['central-line', 'arterial-line', 'intraosseous-line', 'ultrasound-guided-peripheral-iv'],
    'g:abdo': ['paracentesis', 'lumbar-puncture', 'fluid-analysis'],
    'g:heart': ['pericardial-drain', 'acls-defibrillation-cardioversion-pacing'],
    'g:bedside': ['ards', 'neuroprognostication'],
    /* the calculators, each to the topic where its number is used */
    'p:calc_acid': ['acid-base-disorders'], 'p:calc_aagrad': ['hypox'], 'p:calc_rox': ['niv'], 'p:calc_rsbi': ['vent'], 'p:calc_pbw': ['vent', 'ards'],
    'p:calc_lights': ['fluid-analysis', 'thoracentesis'], 'p:calc_rapid': ['fluid-analysis'], 'p:calc_curb': ['community-acquired-pneumonia'], 'p:calc_bode': ['copd'],
    'p:calc_gap': ['ild'], 'p:calc_stopbang': ['sleep-medicine'], 'p:calc_wellspe': ['vte-dx'], 'p:calc_perc': ['vte-dx'], 'p:calc_geneva': ['vte-dx'], 'p:calc_pesi': ['vte-mgmt'],
    'p:calc_wellsdvt': ['vte-dx'], 'p:calc_padua': ['monitoring-dvt-ppx-peri-procedural-ac'], 'p:calc_fourt': ['thrombocytopenia'], 'p:calc_dic': ['coagulation-disorders'],
    'p:calc_sofa': ['sepsis'], 'p:calc_qsofa': ['sepsis'], 'p:calc_gcs': ['altered-mental-status'], 'p:calc_ich': ['cns-emergencies'],
    'p:calc_meld': ['esld-overview'], 'p:calc_child': ['esld-overview'], 'p:calc_maddrey': ['alcohol-related-liver-disease'], 'p:calc_gbs': ['upper-gi-bleeding'],
    'p:calc_chads': ['atrial-fibrillation-flutter'], 'p:calc_hasbled': ['atrial-fibrillation-flutter', 'anticoagulation-management'], 'p:calc_heart': ['chest-pain'],
    'p:calc_qtc': ['qtc-prolongation'], 'p:calc_rcri': ['perioperative-medicine'], 'p:calc_ascvd': ['outpatient-cv-health'],
    'p:calc_egfr': ['chronic-kidney-disease', 'acute-kidney-injury'], 'p:calc_fena': ['acute-kidney-injury'], 'p:calc_nagluc': ['sodium-disorders'], 'p:calc_fwd': ['sodium-disorders'],
    'p:calc_nainf': ['sodium-disorders'], 'p:calc_cacorr': ['calcium-disorders'], 'p:calc_osmgap': ['acid-base-disorders'] };

  /* ---------------------------------------------------------------- the lab, by domain
     Each row is a page of the guide: [page, how many cases it holds (a function, or nothing), what its cases are called].
     Only patients, scenarios, faults and worked examples are counted as cases; the presets of a model are not.
     A row with cases is listed first in its domain. Every interactive page of the guide is in exactly one domain. */
  const len = (mod, key) => () => { const m = root[mod], v = m && m[key]; return Array.isArray(v) ? v.length : 0; };
  const LAB_DOMAINS = [
    { id: 'vent', title: 'Ventilation', line: 'Set the machine for a patient, then read what the screen says back.', area: 'vent',
      rows: [['vent_sim', len('PFT_VENT', 'CASES'), 'patients'], ['vent_waves']] },
    { id: 'ecmo', title: 'ECMO', line: 'Run the circuit: rounds, guided problems and the calls that come at night.', area: 'ecmo',
      rows: [['ecmo_lab', len('PFT_ECMO', 'CASES'), 'cases'], ['ecmo_cases'], ['ecmo_check'], ['ecmo_console']] },
    { id: 'hl', title: 'Heart–lung interaction', line: 'A breath moves the heart: one pressure axis, in health and in sickness.', area: 'hl',
      rows: [['hl_union', len('PFT_HL', 'SCENARIOS'), 'scenarios'], ['heartlung']] },
    { id: 'shock', title: 'Shock and haemodynamics', line: 'Name the shock from the numbers, choose the first move, and see what follows.', area: 'hemo',
      rows: [['hemo_cases', len('PFT_HEMO', 'SCENARIOS'), 'patients'], ['hemo_calc', len('PFT_HEMOCALC', 'EXAMPLES'), 'examples'], ['hemo_lab'], ['hemo_float']] },
    { id: 'drips', title: 'Infusions', line: 'Which drug, what dose, and what to do when it is not enough.', area: 'drips',
      rows: [['drips_cases', len('PFT_DRIPS', 'SCENARIOS'), 'patients'], ['drips_calc']] },
    { id: 'monitor', title: 'Monitoring and lines', line: 'A number that does not fit the patient: find the fault before anyone treats the screen.', area: 'monitor',
      rows: [['ln_fix', len('PFT_LINES', 'CASES'), 'faults'], ['mon_screen', len('PFT_MONITOR', 'PC_SCENARIOS'), 'scenarios'], ['mon_art'], ['mon_co'], ['mon_flotrac'], ['mon_tptd'], ['ln_us'], ['mon_capno']] },
    { id: 'rhythm', title: 'Rhythm and conduction', line: 'A lesion in the wiring, and what it writes on the twelve leads.', area: 'ecg',
      rows: [['ecglab', len('PFT_ECG', 'SCENARIOS'), 'lesions'], ['conduction'], ['leads']] },
    { id: 'echo', title: 'Echo', line: 'Find the window, name the view, measure the study.', area: 'echo',
      rows: [['echo_quiz'], ['echo_lab'], ['echo_values'], ['echo_diastology'], ['echo_valves'], ['echo_veins'], ['echo_log']] },
    { id: 'airway', title: 'Airway, sedation and procedures', line: 'The plan for one patient, the time you have, and the record of what was given.', area: 'proc',
      rows: [['acls_buddy'], ['rsi_buddy', len('PFT_RSI', 'EXAMPLES'), 'examples'], ['rsi_preox'], ['sed_record'], ['proc_start']] },
    { id: 'pleura', title: 'Pleura and chest drains', line: 'Place the drain, read the unit, and decide about suction, the clamp and the day it comes out.', area: 'proc',
      rows: [['ctube_lab', len('PFT_CTUBE', 'CASES'), 'patients']] },
    { id: 'gas', title: 'Gas exchange and acid-base', line: 'A gas worked through to its causes; the curve and the alveolar equation to play with.', area: 'calc',
      rows: [['calc_acid', len('PFT_ACID', 'EXAMPLES'), 'examples'], ['transport'], ['ventilation']] },
    { id: 'lung', title: 'Lung: anatomy, function and nodules', line: 'Walk the airway, scroll the scan, read a study, follow a nodule.', area: 'airway',
      rows: [['interpret', len('PFT_EXAMPLES', 'EXAMPLES'), 'worked examples'], ['nodules', len('PFT_NODREAL', 'cases'), 'real nodules'], ['tree'], ['ct'], ['stations'], ['histo']] }
  ];

  /* ---------------------------------------------------------------- what a calculator is for */
  const PURPOSES = [['dx', 'Diagnose'], ['out', 'Rule out'], ['prog', 'Prognosis and risk'], ['form', 'Formula'], ['dose', 'Dose and settings']];
  const CALC_PURPOSE = {
    calc_meld: ['prog'], calc_child: ['prog'], calc_maddrey: ['prog'], calc_gbs: ['prog', 'out'],
    calc_ascvd: ['prog'], calc_chads: ['prog'], calc_hasbled: ['prog'], calc_heart: ['prog', 'out'], calc_rcri: ['prog'], calc_qtc: ['form'],
    calc_wellspe: ['dx'], calc_perc: ['out'], calc_geneva: ['dx'], calc_pesi: ['prog'], calc_wellsdvt: ['dx'], calc_fourt: ['dx'], calc_padua: ['prog'], calc_dic: ['dx'],
    calc_aagrad: ['form'], calc_rox: ['prog'], calc_rsbi: ['prog'], calc_pbw: ['dose'], calc_lights: ['dx'], calc_curb: ['prog'], calc_bode: ['prog'], calc_gap: ['prog'], calc_stopbang: ['dx'], calc_rapid: ['prog'],
    calc_sofa: ['prog'], calc_qsofa: ['prog'], calc_gcs: ['form'], calc_ich: ['prog'],
    calc_egfr: ['form'], calc_fena: ['dx'], calc_nagluc: ['form'], calc_fwd: ['dose'], calc_nainf: ['dose'], calc_cacorr: ['form'], calc_osmgap: ['dx'],
    calc_acid: ['dx'], acidtime: ['dx'], drips_calc: ['dose'], hemo_calc: ['form'], ecmo_check: ['form'], rsi_preox: ['form'], rsi_buddy: ['dose'], echo_valves: ['form'], echo_diastology: ['dx'], nodules: ['prog'], interpret: ['dx'] };
  /* the calculators each side reaches for first */
  const SIDE_CALCS = {
    pulm: ['calc_acid', 'calc_aagrad', 'calc_wellspe', 'calc_perc', 'calc_pesi', 'calc_lights', 'calc_rapid', 'calc_curb', 'calc_bode', 'calc_gap', 'calc_stopbang', 'nodules'],
    cc: ['calc_acid', 'calc_sofa', 'calc_qsofa', 'calc_pbw', 'calc_rox', 'calc_rsbi', 'drips_calc', 'hemo_calc', 'ecmo_check', 'calc_gcs', 'calc_nagluc', 'calc_fwd'] };

  root.PFT_PARTS = { topics: T, groups: GROUPS, ROUNDS_TOPICS: ROUNDS_TOPICS, ROUNDS_TAGS: ROUNDS_TAGS, LAB_DOMAINS: LAB_DOMAINS, PURPOSES: PURPOSES, CALC_PURPOSE: CALC_PURPOSE, SIDE_CALCS: SIDE_CALCS };
})(typeof window !== 'undefined' ? window : globalThis);
