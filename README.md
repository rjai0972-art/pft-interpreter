# PulmCrit Daddy: desktop app for Windows and Mac

An approach to pulmonary and critical care medicine, in four parts, in its own window. Two are sides to read: **Pulmonary**
(introduction, anatomy, physiology, then lung function, the nodule, bronchoscopy and the pleura) and **Critical care**
(introduction, anatomy, physiology, then airway, breathing, circulation, drugs, ECMO, lines and procedures). Two are for
doing: **Calculators** (fifty, to search, filter by purpose and star) and the **Lab** (cases and simulators in twelve domains,
from the ventilator and the ECMO circuit to echo and the PFT interpreter). It runs fully
offline and never contacts the internet. Your case bank stays on the computer it was saved on.

Added by the desktop version: **File > Print** and **File > Save as PDF** print the report alone on white paper
(Learn pages print without the navigation), and **Help > Where is my data kept?** shows the storage folder.

## Use it in a browser instead (no install)

Once this repository is **public** and GitHub Pages is switched on, the app is a normal web page, the same app as the desktop one:
**https://rjai0972-art.github.io/pft-interpreter/**

One-time setup, three clicks in the repository on github.com:
1. **Settings** (top row of tabs) > scroll to the bottom, **Danger Zone** > **Change visibility** > **Make public**.
2. **Settings > Pages** > under **Build and deployment**, set **Source** to **GitHub Actions**.
3. **Actions** tab > **Publish web app** > **Run workflow**. About a minute later the address above works. After that every update to `app/index.html` republishes it by itself.

The page runs entirely in the visitor's browser. It stores nothing on GitHub and sends nothing anywhere; cases saved in the case bank stay in that browser on that device (use Case bank > Export and Import to move them). Anyone with the address can open it and read the code.

## Step 1. Get the installers (pick one way)

**A. Let GitHub build both, with nothing to install on your computer (recommended)**

1. Make a free GitHub account and a new **private** repository.
2. Upload everything in this folder to it. The easiest way is to drag the folder's contents onto the repository page
   ("uploading an existing file"). The folder named `.github` is hidden in Finder and File Explorer. If the **Actions** tab shows no
   "Build desktop apps" workflow afterward, use **Add file > Create new file**, type `.github/workflows/build-desktop.yml` as the name,
   paste in the contents of `build-on-github.yml` from this folder, and commit.
3. Open the **Actions** tab, choose **Build desktop apps**, then **Run workflow**.
4. After about 10 minutes the run turns green and the repository's front page shows a new entry under **Releases** (right-hand side).
   Open it and download the files you need, for example `PulmCrit-Daddy-3.0.0-mac-arm64.dmg` and `PulmCrit-Daddy-Setup-3.0.0-win-x64.exe`.
   The release notes also hold the build machines' self-test of each app (it launches the built app, checks it loads, stores data and
   blocks network access, and prints a PDF).

**B. Build on your own computer** (needs Node.js, a free one-time install from https://nodejs.org, choose "LTS")

- Mac: double-click `build-mac.command`. If macOS refuses, open Terminal in this folder and run
  `chmod +x build-mac.command`, or run the three commands at the end of this list.
- Windows: double-click `build-windows.bat`.
- Either one, from a terminal in this folder: `npm install`, then `npm test`, then `npm run dist:mac` (on a Mac) or `npm run dist:win` (on Windows).

The Mac app has to be built on a Mac (or on GitHub), and the Windows app on Windows (or on GitHub). The finished files land in the `dist` folder.

**C. Just try it** with `npm install` then `npm start`.

## Step 2. Install

**Windows.** Two files come out. Use whichever suits the computer.
- `PulmCrit-Daddy-Setup-...exe` installs for your own user account only, so it does not need administrator rights. It adds Start menu and desktop shortcuts.
- `PulmCrit-Daddy-Portable-...exe` is a single file you can run from anywhere, including a USB drive. Nothing is installed.

The first time, Windows SmartScreen may say "Windows protected your PC" because the app is not code-signed. Choose **More info**, then **Run anyway**.

**Mac.** Open the `.dmg` and drag **PulmCrit Daddy** into **Applications**.
- Choose `...-mac-arm64.dmg` for Macs with Apple silicon (M1 or later) and `...-mac-x64.dmg` for Intel Macs. Apple menu > About This Mac shows which you have.
- The app is not notarized by Apple (that needs a paid Apple developer account), so the first launch is blocked. Fix it once.
  On macOS 15 (Sequoia) and later: double-click the app, click **Done** on the warning, then open **System Settings > Privacy & Security**,
  scroll down and click **Open Anyway** next to PulmCrit Daddy, and confirm. On macOS 14 and earlier: right-click the app, choose **Open**, then **Open** again.
- If macOS says the app "is damaged", run this once in Terminal and open it again:
  `xattr -cr "/Applications/PulmCrit Daddy.app"`

Hospital or other managed computers may block unsigned installers. In that case the portable Windows file may still run,
and the single-file browser version (`PulmCritDaddy_standalone.html`) always works.

## Your data

- The case bank, reviews, heads-up ratings and window size are stored on this computer in the app's data folder
  (Mac: `~/Library/Application Support/PulmCrit Daddy`, Windows: `%APPDATA%\PulmCrit Daddy`).
- Uninstalling does not delete it. Installing a newer version over the old one keeps it.
- It is separate from the browser version: cases saved in the browser are not visible here. In the browser use Case bank > Export, then here use Case bank > Import.
- Back up with Case bank > Export now and then. Do not type patient identifiers into free-text fields.

## For whoever maintains this

- `app/index.html` is the whole application (one self-contained page). To update it, replace that file with the newest standalone
  build and delete its two Google Fonts `<link>` lines. The desktop copy uses the system fonts and makes no network requests.
- `main.js` is the shell: one window, a fixed `pft://app` address so stored data never moves, a Content-Security-Policy that blocks all network access,
  a locked-down renderer (sandbox, context isolation, no Node), links opening in the normal browser, and the menu and print commands.
- `npm test` checks the shell's logic without needing a screen.
- Code signing is optional and not set up. For Windows add a signing certificate to the build; for Mac add an Apple Developer ID and notarization.
  Until then the first-launch steps above are needed.

## How the reading is built (version 8.46)

The rules layer computes every measurement state before any wording is chosen (ERS/ATS 2022 z-scores and the LLN;
a reviewed adult phrase catalog anchored to the ERS/ATS 2022, ATS/ERS 2019, ERS/ATS 2023, ERS/ATS 2017, ERS 2019 and
ERS 2017 standards sits underneath for the optional wording, the detailed level and the Learn section). Unknown never
counts as normal; a component that failed quality criteria drives no pattern or severity statement; a low FVC is
"restriction unconfirmed" until TLC is known; a preserved KCO never cancels a low DLCO; the hemoglobin basis is
stated, not assumed.

The report follows the reading room's standard language and format (the attendings' PFT reading template), every
heading with a colon, and says each thing once. Three wording levels, chosen in the settings and remembered:

- **Minimal** (the default) — findings only, one or two sentences a section, no numbers line (the lab report has the
  numbers), the bronchodilator verdict and the change since the prior study inside the section of the index they belong
  to, and an interpretation of a sentence or two: "SPIROMETRY: FEV1/FVC below the LLN with moderate reduction in FEV1
  and FVC. Significant bronchodilator response in FEV1 (+38% of predicted; ERS/ATS 2022). Since the prior study (Jul
  2026), significant increase in FEV1 (+30%) and FVC (+33%)." / "LUNG VOLUMES: Hyperinflation (TLC above the ULN)
  with air trapping (RV/TLC above the ULN)." / "DIFFUSING CAPACITY: Moderately reduced (not corrected for
  hemoglobin)." / "INTERPRETATION: Moderate obstructive defect with hyperinflation and air trapping and a significant
  bronchodilator response. Diffusing capacity moderately impaired, which can be seen in emphysema, pulmonary vascular
  disease, anemia, or smoking before the study." The causes listed after a reduced DLCO follow the pattern (emphysema
  first with obstruction, interstitial disease first with restriction, the template's list when spirometry and volumes
  are normal); anemia appears only when the value is not corrected for hemoglobin.
- **Standard** — the numbers line, then the findings; the bronchodilator numbers in one sentence ("After
  bronchodilator: FEV1 1.55 to 1.95 L (+400 mL, +12.4% of predicted); FVC 3.10 to 3.30 L (+200 mL, +5.5% of
  predicted)."); PAST TESTING COMPARISON as its own section with one sentence per prior study; the fuller
  interpretation ("There is a moderate obstructive ventilatory defect with hyperinflation and a moderately reduced
  diffusing capacity, consistent with emphysema. …").
- **Detailed** — adds the header (date, demographics, BMI, reference set), the INTERPRETABILITY section and the
  catalog's caveats.

Grades come from z-scores rather than the template's percent cut-offs; the bronchodilator criterion is the ERS/ATS 2022
one (the 2005 result is quoted when the two disagree); the "significant change" margin on past testing is a setting
(ERS/ATS or the reading-room template). Tapped suggestions become "Suggest …" sentences; the attestation line, "no
prior studies" and the clinical-response caveat after a negative bronchodilator test are offered as taps. Changes are
written "1.85 to 1.55 L", never with arrows.

The interface is one page, kept compact so that a whole test fits on a tablet screen. At the top: one row with the
study date, age, sex, smoking, height and weight (BMI), then the tests. Spirometry, lung volumes and DLCO are on the
page from the start; the other tests live in an "Additional studies" list, where each has a tick to put it on the
page and a second tick to make it a default (remembered on the device). Then two slim lines for the indications and
the settings. Each test is a collapsible section beneath, in test order, with the test-quality grading as a link on
the title line, the (i) at the side, and the "Bronchodilator", "Prior study" and "Values" toggles on the group
header. By default an index is one line: its label and its category chips — one chip size, in aligned columns (WNL,
Near LLN, Mild or Low, Moderate, Severe, High) so the rows of a section line up; no value boxes. The boxes appear as one
comparison table when a toggle asks for them — a row per index, a column group per study: this study (z-score, value,
% predicted), post-bronchodilator (value and change), and one column per prior study with the study's date in the
column header ("+ older" adds another); a typed z-score sets the category, and a typed value sets it where a threshold
exists. Every box can be typed in the unit on the report (tap the unit); the choice is remembered. When a pattern
makes one more value useful, the section asks for it, and a prompt for a number opens the table at that box. The
report builds on the right as values are entered (below the form on narrower screens), with the copy buttons, the
optional wording, differentials, prompts and the heads-up list beneath it. Two themes, linen and charcoal, in neutral
tones.

The app opens on a home page: a tile for each area (Interpret, the case bank, and every Learn area) with its topics and the labs as chips, a resume link to the page last visited, and the version. Learn has ten areas, chosen from a dropdown above the topic list. "PFT interpretation" is the reading-room curriculum
(the logic, each test, reference equations, change over time, the phrase catalog and worked examples). "Anatomy,
physiology & bronchoscopy" runs like a course and opens with a start page that maps it. Anatomy first: the lungs
(lobes, fissures, the hilum and RALS, the pleura and where a needle is safe, the diaphragm and its openings, the two
circulations, lymphatics and nerves, development in a paragraph); then the airway wall level by level — an
interactive ladder from the trachea to the alveoli that draws each generation's tube (cartilage rings, plates, muscle,
alveoli) and its epithelium (ciliated columnar, goblet, basal, club, cuboidal, squamous, type I and II, macrophage) with
the cells and their jobs on tap, labels that hide and a find-the-level quiz, and a cell table with the pearls
(Kartagener, the Reid index, club cells and P-450, surfactant, the barrier); then lungs, lobes and segments with a lobe
map and the Boyden numbering; a bronchial-tree navigator: an
anterior-view map with the great vessels and the nodal stations as layers that switch on and off and the scope tip as
a yellow dot moving along the airway, and beside it the scope simulator (three.js, inlined, MIT) — the endoscopic
picture (vignetted, the mucosa mottled with vessels), a steering pad and keys to aim, advance and withdraw along
airways of real length (trachea 11 cm, right main 2.4 cm, left main 4.6 cm, bronchus intermedius 2.8 cm, upper lobe
bronchus 1.2 cm, middle lobe 2 cm …), the openings labeled on the picture, the scope entering whichever opening it is
aimed at and bumping into a carina when driven straight, a see-through overlay of the vessels, the esophagus and the
nodal stations against the wall being crossed, translucent and labeled, fading with distance, in the clock positions
of an EBUS atlas, and a readout of the depth, the distance to the next carina and the distance from the vocal cords;
beneath them the atlas ring of what lies against the airway at that level (arteries, veins, the esophagus and the
nodal stations in their usual clock positions, two levels for the trachea, following the scope's depth), the
landmarks, the pitfalls and the EBUS stations on that wall, and a drill that hides the labels and asks for a segment
from the carina. Tapping a nodal station anywhere — in the simulator's overlay, on the ring, on the tree map, on the
CT — opens its EBUS card: the schematic EBUS picture laid out as on the Olympus/IASLC teaching poster (the transducer
at the top, the node under the wall, the vessels where they appear on the screen; 11s and 11i each with their own
picture), gray scale by default with a color-Doppler switch that shows why a vessel and a node must be told apart
before the needle, a small ring with the probe on the wall (the yellow dot, as on an endoscopic inset) seen from the
airway it is sampled from, the probe position, three or four pearls per station (boundaries, Doppler, the sampling
order, pitfalls), a button that takes the simulator there and one that opens the station on the IASLC map. Below the
navigator a second model: orbit the whole tree, or the mediastinum — the great vessels, the esophagus, the spine, the
heart and the nodal stations around the tree, with a ring marking where the scope is — and download the tree as a
binary STL (a hollow wall 1.5 mm each side of the lumen, in millimeters) for printing a model to drive a real scope
through; a procedural model from standard dimensions, not a patient's CT, plus links to CT-derived models and a
virtual-bronchoscopy simulator on their own sites. CT anatomy of the chest: axial sections through the same procedural
thorax, drawn in Hounsfield units and shown through the lung, mediastinal or bone window — chest wall, ribs sloping
through the slice, sternum, clavicles and scapulae, the vertebra with its canal and the discs, the lungs with their
vessels and the oblique fissures (the lobes labeled on each side of them), the great vessels filled with contrast,
the heart with its chambers, the airways as true cylinder sections, the esophagus, the thyroid at the inlet, the
liver, spleen and stomach under the domes — scrolled with a slider, presets (inlet, arch, aortopulmonary window,
carina, pulmonary arteries, left atrium, ventricles, domes, bases), the wheel or the keys while the blue plane moves on
the 3D mediastinum beside it; labels in the margins with leader lines the way an atlas prints them (numbered markers
on a phone), switchable layers for the nodal stations and the segmental bronchi, hover or tap to name a structure and
light it on the model, labels that hide, and a find-the-structure quiz; the IASLC nodal-station map (borders,
N category, which of EBUS, EUS and mediastinoscopy reaches each station, where to put the transducer, the schematic
EBUS picture and a tap-the-station quiz; a photo of your own can be pinned to any airway view or station and stays in
that browser, since published atlas photographs are copyrighted and none are built in). Physiology next, in the order
the gas travels and following West, Levitzky, the Physeo workbook and First Aid's respiratory chapter as the outline:
mechanics (the pressures of a breath drawn as four traces, compliance, surface tension and surfactant, the work of
breathing), airflow and resistance (laminar and turbulent flow, where the resistance lives, the equal pressure point
and the flow–volume loop, time constants and auto-PEEP), ventilation and dead space (an interactive spirogram of the
volumes and capacities, the equations, an alveolar-gas and A–a gradient calculator that reads the result), diffusion
(perfusion- and diffusion-limited gases, the DLCO and KCO), ventilation and perfusion (the existing sandbox and West's
zones), oxygen and carbon dioxide in the blood (a dissociation-curve lab with sliders for pH, temperature, CO2,
2,3-DPG, carbon monoxide, hemoglobin and the arterial and venous points, with P50, saturations, contents and delivery
read out; CO2 transport; the systematic approach to hypoxemia; altitude and exercise), control of breathing (the
generators, the sensors, the responses and the patterns), and the heart–lung lab: the Campbell diagram (lung and
chest wall curves, FRC, the loop of a breath, elastic and resistive work as shaded areas, the muscle pressure or the
plateau and the respiratory-system curve on a ventilator) joined to the Guyton diagram (venous return from the mean
systemic pressure to the collapse plateau, the cardiac function curve starting at the pleural pressure, the operating
point and the transmural pressure) — animated breath by breath with a strip of cardiac output and pleural pressure,
sliders for lung and chest wall compliance, chest wall load, airway resistance, tidal volume, rate, PEEP or CPAP, mean
systemic pressure, contractility and pulmonary vascular tone, a spontaneous or ventilator breath, and presets (COPD
exacerbation with auto-PEEP, asthma, cardiogenic edema, ARDS on PEEP, obesity and ascites, hypovolemia,
pulmonary hypertension, a ventilated normal lung), after Kenny's open-access An Approach to Mechanical Heart-Lung
Interaction; then (a one-alveolus sandbox along the V/Q line on air or 100% oxygen, West's zones, the
causes of hypoxemia); and the bronchoscopy essentials distilled from the BTS 2013 guideline, the ACCP 2011 sedation
statement, the 2017 antithrombotic review, the ATS 2012 BAL guideline and the local BAL protocol (indications and
risk, the pre-procedure checklist, sedation and topical anesthesia with a lidocaine running total, antiplatelets and
anticoagulants, BAL technique and cell counts, biopsy numbers and bleeding management, infection and ICU bronchoscopy,
EBUS-TBNA). "Cardiac conduction & ECG" is a lab: a heart drawn with its conduction system whose regions light up as
the wavefront passes, the twelve leads written by the same wavefront (a dipole model of seven ventricular regions
projected onto the lead directions), a frontal-plane dial with the QRS loop and the moving vector, and a scrubber with
play; pick a scenario — normal, right or left bundle branch block, either fascicular block, pre-excitation, first-,
second- (Wenckebach, Mobitz II) and third-degree AV block — and drag the degree of block from a conduction delay to a
complete block to watch the complexes widen, the axis swing and the T waves turn, with the mechanism and the ECG
criteria beside it. A teaching model for the shapes and the reasons, not a reader of real tracings. "Lung nodules &
cancer screening" is three guideline pages: lung nodules (description and measurement, growth and doubling time, the
probability models — Mayo, VA, Herder, Brock, PKUPH, TREAT, BIMC — with working Mayo, VA and Brock calculators, the
Fleischner 2017 tables for incidental solid and subsolid nodules with the CHEST 2013 and BTS 2015 differences, the
Lung-RADS v2022 table, an advisor that returns the guideline's step for a given nodule in either setting, the three
roads for a solid nodule over 8 mm, biopsy choice, referral and communication); lung cancer screening (NLST, NELSON,
the USPSTF 2021, CMS, ACS 2023, NCCN and CHEST 2021 criteria side by side, running a program and the VHA
demonstration project); and other abnormalities on chest CT (interstitial lung abnormalities per Fleischner 2020,
emphysema, airway and pleural findings, cysts, nodes, coronary calcification and the ACR incidental-findings guidance).
Source code and tests: `web/`; the catalog and its rule specification: `web/catalog/`. "Mechanical ventilation" is the fifth area: how a ventilator breathes (the equation of
motion; trigger, target and cycle; volume against pressure; a first setting after intubation; protective ventilation
in one list) with a trigger/target/cycle matrix of nine modes; the settings one by one — a searchable glossary of
two dozen settings and measurements with their aliases, typical values and what moves when each is turned up or
down, from tidal volume and PEEP to cycle-off, rise time, auto-PEEP, driving pressure, IPAP/EPAP and high-flow;
non-invasive support (who, how, when it is failing: CPAP, bilevel, high-flow, the ROX and HACOR scores, the ERS/ATS
guideline); waveforms and asynchrony — a viewer that draws pressure, flow and volume against time from the equation
of motion for fourteen patterns (volume and pressure control, pressure support, high resistance, low compliance,
auto-PEEP, the stress index, flow starvation, double and ineffective triggering, delayed and premature cycling, leak,
secretions) with what you see and what to do; and a simulator of eight patients in respiratory failure (COPD
exacerbation, ARDS, near-fatal asthma, DKA with aspiration, cardiogenic edema, opioid overdose, brain injury, obesity
hypoventilation): read the presentation and the gases, triage the level of support (oxygen, high-flow, NIV, the tube)
and get the verdict with its reasoning, set the mask or the ventilator (mode, volume, rate, flow or Ti, PEEP, FiO2,
inspiratory pressure or support, sedation) and read the arterial and venous gases an hour later and a day later
(alveolar ventilation and dead space set the PaCO2, the bicarbonate and the kidney the pH, shunt and V/Q and PEEP the
PaO2, time constants the auto-PEEP, the pressure in the chest the cardiac output), with an acid–base reading in words,
the mechanics and the circulation, the case's own targets grading the plan with advice, and a chart of the gases you
record as the plan changes. Everything updates live as a setting is changed, on a ventilator screen beside the
settings: the pressure, flow and volume of the current breaths sweep across it from the equation of motion (a square
flow with its peak-to-plateau gap in volume control, a square pressure with a decelerating flow in pressure modes, the
expiratory flow that never reaches zero when gas is trapped), with the numbers a ventilator shows (peak, plateau, set
and auto-PEEP, mean pressure, expired volume and minute volume, total and spontaneous rate, I:E, FiO2, SpO2, EtCO2,
static compliance) and its alarms (high pressure, plateau over 30, auto-PEEP, low minute volume, apnea, desaturation,
hypotension); on oxygen or high-flow the screen is a bedside monitor with the patient's own effort instead of an airway
pressure. Below it a pair of lungs breathes with the traces — the diaphragm descends, the bases fill, the color follows
the saturation — and wears the disease: hatching as the compliance falls, airless patches for the shunt (fewer as PEEP
recruits), thick spastic bronchi for the resistance, a hyperinflated chest in emphysema, a tube, a mask or a cannula at
the top; a pressure–volume panel shows where the breath sits on the respiratory system's sigmoid curve (the breath from
PEEP to the plateau, red past the upper inflection); and a patient panel with sliders for the lungs themselves —
compliance, resistance, shunt, recruitability, alveolar dead space, bicarbonate, drive, a stiff chest wall — so the
disease can be changed under the same settings and the screen, the lungs and the gases followed (stiffen the lung and
the plateau climbs; narrow the airway and the time constant lengthens; add shunt and the PaO2 falls whatever the FiO2). "ECMO" is the sixth area: what extracorporeal support is and is not (the history, the vocabulary, VV against VA,
the trials — CESAR, EOLIA, PRONECMO, REST, ECLS-SHOCK, ARREST/INCEPTION, LEVOECMO, RATE — and the ELSO, ESICM and ATS
guidance); the circuit part by part, drawn on a patient with the blood colored by its saturation and the flow moving
through the tubing, with the pressures (drainage, pre- and post-membrane, ΔP) and the oxygenator check; the cannulation
configurations (femoro-jugular, dual-lumen, femoro-femoral, peripheral VA with the distal perfusion catheter, axillary and
central return, V-AV, V-PA) with sizes, flows and tip positions; VV physiology (the flow-to-output ratio, recirculation
and its signs, the hypoxemia algorithm, sweep and CO2, lung rest, targets); VA physiology (afterload, pulse pressure, LV
distension and venting, the mixing zone and Harlequin syndrome, the first hour, targets); selection (EOLIA/ELSO criteria,
contraindications, RESP and SAVE, cardiogenic shock, ECPR and accidental hypothermia); daily management (anticoagulation
targets and monitoring, product thresholds, the labs and what they mean, the rest of the patient, the rounds checklist);
complications and the rehearsed emergencies (air, pump failure, decannulation, suck-down, oxygenator failure, tamponade,
limb ischemia, ICH); liberation (the VV sweep-off trial and the VA flow-down trial with the Aissaoui echo criteria, and
the two mistakes); a circuit lab — a model of an adult on VV or VA ECMO in which the pump speed earns a flow against what
the drainage gives, the membrane sets the post-oxygenator gas, the ratio of circuit flow to cardiac output and the
recirculation set the arterial saturation, the sweep sets the PaCO2, and on VA the retrograde flow meets the native
ejection in the aorta so the right radial and the femoral gases differ and the ventricle pays for the afterload (sliders
for the circuit and the patient, a console with the pressures and alarms, gas panels at the drainage, after the membrane
and in the patient, twelve presets); and fourteen bedside troubleshooting scenarios (chatter, recirculation, high-output
hypoxemia, a failing membrane, air in the line, Harlequin, LV distension, the cold leg, VA and VV weaning, bleeding, a
stopped pump, hemolysis, referral) with four options each, a verdict with the physiology, the sequence the team would
follow, and a button that loads the problem and then the fix into the lab. Inside the lab, ten guided scenarios go the
other way round: a patient's presentation, the gases the lab computes from that state, and the question of the next best
step (recirculation, chatter, a hyperdynamic patient, a failing membrane, a CO2 problem, Harlequin, LV distension, the
cold leg, VA and VV weaning), several steps deep; the move chosen actually turns the dials — the circuit, the console
and the gas panels answer, a before/after table marks what moved, and a wrong turn can be undone and the best move
applied instead. "Hemodynamics & the right heart" is the seventh area: pressure, flow and resistance (Guyton's venous
return, Ohm's law for the two circulations), the pulmonary artery catheter (ports, the route, each chamber's waveform and
what the wedge really measures, the waves and their diseases, thermodilution and Fick, the evidence), preload,
afterload, contractility and rate (the pressure–volume loop, Ees/Ea coupling), the derived numbers with their thresholds
(CI, SVR, PVR, TPG, DPG, PAPi, CPO, RAP:PAOP, SvO2, DO2/VO2), the pulmonary circulation and the ESC/ERS 2022 PH
classes, shock by the numbers (the signatures of each type, Forrester, SCAI), the right ventricle (RV–PA coupling,
TAPSE, TAPSE/PASP, RV:LV, RV infarct, massive PE, the vasoactive drugs table), echo as the hemodynamic monitor; a
Swan–Ganz lab — a model of the whole circulation (venous return, two ventricles with end-diastolic and end-systolic
relations, the pericardium, the valves, the two vascular beds, the devices) drawn as a heart with the catheter threaded
from the jugular through the right heart into a branch of the pulmonary artery, with pressure tags on every chamber, a
bedside monitor that plays the selected port's waveform with the ECG and the respiratory swing, sliders for the heart,
the circulation, the valves, the blood and the ventilator, treatment buttons that apply what each drug or device does,
fifteen presets, and a panel that computes everything the sheet would and names the signature; and eleven bedside shock
scenarios (name the shock, see the catheter numbers, choose the first move, and watch the model recompute the numbers
after your move and after the best one). "ICU infusions: pressors, sedation, paralysis" is the eighth area: the
receptors and the rules of titration (units, the arithmetic, the norepinephrine-equivalent dose, access and
extravasation, the order of questions at the bedside); then a reference card for every drip — vasopressors
(norepinephrine, epinephrine, vasopressin, phenylephrine, dopamine, angiotensin II, methylene blue), inotropes
(dobutamine, milrinone, isoproterenol, levosimendan), vasodilators and antiarrhythmics (nitroglycerin, nitroprusside,
nicardipine, clevidipine, esmolol, labetalol, amiodarone), sedatives (propofol, dexmedetomidine, midazolam, ketamine,
lorazepam), analgesics (fentanyl, hydromorphone, morphine, remifentanil), neuromuscular blockers (cisatracurium,
rocuronium, vecuronium, succinylcholine) and the other drips (insulin, heparin, bicarbonate, tranexamic acid) — each
with its receptors, start / titration / usual / maximum dose and ceiling, bolus, onset and half-life, concentrations,
indications, monitoring, contraindications, limitations and the landmark trials (SOAP II, VASST, VANISH, ATHOS-3,
SEPSISPAM, the 65 trial, CENSER, CLOVERS/CLASSIC, ANDROMEDA-SHOCK-2, OptimaCC, DOREMI, LeoPARDS, SPICE III, MENDS2,
MIDEX/PRODEX, SEDCOM, DahLIA, A2B, ABC, NONSEDA, ACURASYS, ROSE, NICE-SUGAR, BICAR-ICU, CRASH-2, HALT-IT, STRESS-L …)
and the guidelines (SSC 2026, PADIS 2018, SCCM NMB 2016); a drip calculator (dose ↔ rate with the arithmetic shown, a
drawn infusion pump, the titration ladder, a norepinephrine-equivalent dose panel); and eleven bedside scenarios. "Echo
& POCUS" is the ninth: the machine and the probe, the windows and the eleven standard views (PLAX, PSAX at the aortic,
mitral and papillary levels, A4C/A5C/A2C/A3C, subcostal four-chamber and IVC, suprasternal) each with how to obtain it,
what is in it, what to measure and the pitfalls, the anatomy on the screen, the assessments (LV, RV, pericardium, IVC,
valves) with their numbers, echo in shock (RUSH), lung ultrasound (BLUE); a scanning lab — a three-dimensional model of
the heart, great vessels, pericardium, liver and caval veins in a curved chest, scanned by a probe you slide, rotate,
tilt and rock from four windows, painted as a B-mode sector with speckle and the beating cycle, with labels for every
structure, eight hearts (normal, dilated LV, dilated RV, effusion, tamponade, hypovolemia, LVH, pleural effusion), a
target view with a score and movement hints; a views atlas rendered from the same model with a slot on each card for
your own de-identified image (kept in the browser only); and a quiz that draws new pictures every round (which view,
which structure, what is wrong). Version 8.2 adds the real thing beside the drawn: under each apical and
short-axis atlas card runs a loop cut from a real three-dimensional transthoracic acquisition (the SlicerHeart
"Mitral" sample volume, nine phases of the cycle, resliced in the browser along any plane), with labels; the scanning
lab gains a real-volume mode (rotate the marker through the four-, two- and three-chamber planes, tilt into the
five-chamber, or cut across the beam at any depth for the short axes, with the same scoring and hints); and the CT
anatomy topic gains a stack of real anonymized slices — the 3D Slicer CT-chest (non-contrast, 59 axial slices from
the lung bases to the thoracic inlet) and CTA-cardio (contrast, 28 slices) sample data sets plus coronal and sagittal
reformats — windowed in the browser from the real pixels (lung, mediastinal, bone), scrollable, with hand-placed
labels on key levels, hover-to-name and a find-the-structure quiz. Version 8.3 makes the real loops sharp — the
volume is stored at the acquisition's full resolution (224 × 176 × 208 voxels, WebP mosaics) and the plane goes
through the scanner's display processing (an unsharp mask, a noise floor, a little gain; a "Processed" switch shows
the raw interpolation) — and adds the heart in three dimensions: the model's chambers, walls, valves, great vessels,
caval veins, liver and any effusion meshed by marching cubes for twelve phases of the cycle, beating, with the probe
on the chest, the beam's outline, the echo picture painted onto the scan plane and the half of the heart between you
and the plane cut away (solid cut faces), so the cross-section you are looking at is the one on the screen; drag to
turn, wheel to zoom, "Screen up" to hold the picture the way the screen does or head-up for the patient's frame. In
the views atlas the panel stays at the top and its plane follows the card you scroll to (or "Show in 3-D" on any
card); in the scanning lab it follows the sliders and the live picture; in the real-volume lab the real picture is
painted on the plane you have cut through the model heart. Each atlas card now links to The POCUS Atlas
(thepocusatlas.com, CC BY-NC 4.0) and its "Add your own image or clip" slot takes a GIF, MP4 or WebM as well as a
still, with a credit line — so a clip saved from the Atlas (or your own de-identified loop) sits under the view it
shows, kept on the device only. Version 8.4 reframes the front door as a fellow's guide through PCCM
fellowship — the areas grouped by where the fellow stands (clinic, bronchoscopy suite, ICU, the probe, the record),
a "where you are" strip with the resume link, the case bank, the echo logbook's counters against the 150 TTE / 50
TEE targets and the next NBE CCEeXAM date, and a boards-and-certificates tile — and adds two labs. The conduction
bench (Cardiac conduction & ECG → "The conduction system, element by element") makes every element of the system a
dial — sinus node and rhythm (sinus, AF, flutter, arrest), the atria and Bachmann's bundle, the AV node and its four
behaviors, the His bundle, the right bundle, the left bundle and its two fascicles (open, delayed, blocked), the
Purkinje speed, an accessory pathway with three insertion sites, an ectopic focus (PVCs, pacing, VT) at four sites,
the escape pacemakers, the QT and the potassium — and every wall of the ventricles a mass (infarct to hypertrophy),
an ischemia and an injury; the activation is computed from what still conducts (a wall whose path is blocked is
reached muscle to muscle from its neighbors, late and slow, with the wavefront pointing from there), the twelve leads
are written from that sequence, a panel draws every region's contribution to any lead and their sum, and the
reading at the bottom — rhythm, PR, QRS width and bundle-branch morphology from V1 and V6, axis and the fascicular
blocks, ST shifts and Q waves by territory, voltage criteria, T waves, QT, hyperkalemia — is made from the traces,
not the settings; twenty-nine presets start it. The ECMO circuit lab gains vasoactive drips with titration —
norepinephrine, vasopressin, epinephrine, phenylephrine, dopamine, dobutamine, milrinone, angiotensin II, inhaled
nitric oxide, nitroprusside — each acting through a dose–response on the systemic resistance, the contractility, the
heart rate, the venous tone and the pulmonary resistance before the circuit runs, with the norepinephrine-equivalent
dose, the heart rate, the MAP (now on VV too) and the right ventricle's load against the PVR on the console, and six
new presets (the pressor that shuts the valve, the inodilator that opens it, vasoplegia and vasopressin, dobutamine
on VV, RV failure and its rescue with iNO and milrinone). The echo area also gets a case logbook for the
boards: each study with a random case code (no identifiers), the date, the setting and the clinical question, your
role (performed, interpreted, supervised), a practice flag that excludes it from the counts, the views obtained and
the components not obtainable, twenty-one measurements with stroke volume, cardiac output and index, RVSP, E/A, E/e′,
the IVC indices and the passive-leg-raise change computed as you type, findings, limitations, diagnosis and clinical
integration, the reviewer and the feedback, a linked repeat study, and de-identified images (resized, stored in
IndexedDB); a dashboard (all scans, this month, TTE candidates / 150, TEE / 50); a searchable, filterable review log
with edit and soft delete; and exports — CSV, the NBE candidate lists, a JSON backup that restores by merging, and a
printable packet with signature fields. "Bedside monitoring" is the tenth area: what a number is worth; the arterial
line (set-up, zero and level, the fast-flush test, natural frequency and damping, the waveform, PPV/SPV and the
tidal-volume challenge, the vasoconstriction trap, troubleshooting) with a lab that passes a true pressure through
a modeled catheter–tubing–transducer system (seven states of the line, the fast flush, a build-your-own ζ and fn, a
diagnose-the-line quiz); CVP and its waves (a, c, v, x, y against the ECG; TR, cannon waves, tamponade, constriction,
Kussmaul) with a waveform lab and quiz; the pulmonary artery catheter's pitfalls; esophageal, bladder and airway
pressures; ICP (EVD and microtransducers, the P1/P2/P3 waveform, Lundberg waves, the open drain) with a lab and a
30-minute trend; pulse-contour devices (FloTrac/Vigileo and the HemoSphere with HPI, PiCCO and transpulmonary
thermodilution, LiDCO, the finger cuff, bioreactance, esophageal Doppler — set-up, every number on the screen,
when each lies, troubleshooting) with a hemodynamic-screen lab of seven scenarios (early sepsis, AF, spontaneous
breathing, low tidal volume, RV failure, a pressor change, the resuscitated patient) that lets you run a passive leg
raise, a bolus or a tidal-volume challenge before choosing; venous oximetry, lactate and the CO2 gap; pulse oximetry
(the physics, the dyshemoglobins, skin pigmentation, the plethysmogram); NIRS; capnography (the phases, the shapes —
shark fin, curare cleft, rebreathing, cardiogenic oscillations, esophageal intubation, loss of output, ROSC — CPR,
the gradient) with a lab of twelve patterns and a quiz; and processed EEG and train-of-four. Version 8.5 works
on three things. The real echo loop goes through five revisions in a row — full-resolution sampling at the screen's
size, depth-gain normalization with a bilateral speckle smoothing that keeps the walls' edges, single acquired frames
with light persistence instead of blends, a clinical display (an S-curve gray map, gain and dynamic-range sliders,
the sector's outline, centimeter ticks, a phase bar with the cycle's trace and cursor, click-to-zoom that re-samples
the volume at twice the scale) and, in the scanning lab, a "turn the probe" strip of live reslices showing what the
picture becomes after each maneuver from where you are (marker toward the hip or the shoulder, tail down or up, the
plane shallower or deeper, across the beam) that you click to make the move, with the slider ends named in the hand's
words and the 3-D heart beside the loop on wide screens — and the canvas is finally isotropic (the earlier aspect
squashed the heart). The ECG area gets "Where the leads go": a torso with the ten electrodes (the ribs, the angle of
Louis, the mid-clavicular and axillary lines, a strip round the back for V7–V9), each draggable; click one for where
it goes and which leads it feeds (lit on the paper), let it fall off, or swap its cable with another; eighteen
ready-made mishaps — every limb-cable swap, electrodes off (the right leg, which hums on all twelve), V1/V2 swapped,
the chest cables reversed, V1–V2 too high, V4–V6 too low, Mason–Likar torso placement, right-sided and posterior
leads on purpose, dextrocardia as the look-alike; the twelve leads are built from the electrodes' potentials (I = LA −
RA, the Wilson terminal for the chest leads, so a limb electrode off spoils the chest leads too), the source heart is
any of the conduction bench's presets, a reading made from the traces names the clue (a positive P in aVR, a flat
lead II, a P taller in I than in II, a backward step in the R progression…) and a lead-by-lead comparison against
the correct placement shows what changed. The nodule area gets real nodules: six crops cut from the real chest CT at
full resolution (four true nodules of 4–10 mm and two vessels that pass for one on a single slice), each a 17-slice
stack to scroll, window and probe, with calipers for the long and short axis, the call (nodule or vessel), the
attenuation and the risk, the Fleischner plan from your numbers and a check against the voxel-measured reference;
then a hunt for the same four on the whole axial series. Version 8.6 adds a learning area built on Jon-Émile
Kenny's free book *An Approach to Mechanical Heart-Lung Interaction* (2020, Creative Commons) and his 2023
geometrical framework paper and 2025 letter: fourteen topics in six groups (the approach; the thorax; the
circulation; together; at the bedside; updates and the framework) with thirteen diagrams you can move, driven by one
model (`web/src/heartlung.js`) — the bag, the box and the tube with the equation of motion read live and the pleural,
alveolar and mouth pressures, flow and volume breathing beside it (spontaneous, ventilator, ventilator + PEEP); the
Campbell diagram (fourteen presets from emphysema and asthma to edema, fibrosis, obesity, ascites, rapid shallow
breathing, the ventilator with and without PEEP, ARDS, extrapulmonary, COPD on the ventilator, pressure support with
effort) with the elastic, resistive, threshold and expiratory work shaded and measured, FRC and the trapped volume,
auto-PEEP, plateau and peak, the Rahn view for a passive breath, and a transmission bar showing how much of a plateau
pressure reaches the pleura for a given lung and chest wall; the Guyton diagram with twelve presets, a ghost of the
normal and sliders for stressed volume, resistance to venous return, the collapse pressure, contractility, RV
afterload and the pressure around the heart; the union — the Guyton diagram standing in the page with the Campbell
diagram laid into its depth, animated through a breath for twenty scenarios (quiet and deep breathing, Müller,
Valsalva, IPPV, PEEP in the normal, the empty and the overfilled patient, COPD and asthma breathing and ventilated,
cardiogenic edema spontaneous and on positive pressure, pulmonary and extrapulmonary ARDS, cirrhosis with ascites,
a failed weaning trial and pressure support), with the pleural pressure, the right atrial and transmural pressures
and the right-heart output traced and the mean output and its swing read; the U-shaped PVR–volume curve; and, for the
bedside chapters, the same CVP from three different crossings, the PVR illusion on the pulmonary pressure–flow curve
(Valsalva, an embolus, norepinephrine, lysis — the calculated resistance against the load the right ventricle really
lifts), the two stresses on one diagram (a mechanical breath, a spontaneous breath, an occlusion and a leg raise in a
responder, a patient on the plateau and an afterload-sensitive right ventricle), strain and stress with stress
raisers, and the 2023 framework's two right triangles (unlimited, cardiac-limited, venous-limited and dual-limited
regimes, with a prone toggle) and the 2025 letter's right-atrial-pressure-against-Pms curve. Each topic cites the
chapter and links the author's lectures at heart-lung.org/lectures. The older compact heart–lung lab stays in the
physiology area. Version 8.7 is a pass over the whole site rather than a new area. The home page is one even grid:
twelve tiles of one size, each with a two-line summary and up to four direct links, then the record (case bank, echo
logbook, boards) and the labs. Words carry their definitions: 122 terms (FdO2, sweep, recirculation, wedge, SVR,
TAPSE, transpulmonary pressure and the rest) are marked at their first mention in each ICU topic and define
themselves on hover, on keyboard focus and on a tap, with a way to the topic that teaches them; every dial, button
and tile summary explains itself the same way, and long captions and leading paragraphs are held to a line or two
until asked for. The labs share one layout — a bar, the picture beside its numbers, the dials in even columns
beneath — which brings the ECMO lab from about four screens to one and the echo atlas from eleven cards down the
page to a picker with one view on show. The ECMO lab gains gas rounds: ten cases (seven VV, three VA) in which the
gases arrive, you write orders on the dials (pump speed, sweep, FdO2, transfusion, sedation and cooling, the
ventilator, volume, the drips) or choose a bedside action (reposition the cannulas, change the membrane lung, walk
the circuit for a kink), send the gases again, and read a flowsheet in which each set of gases is a column, what
moved is marked and what is out of range is flagged. Targets are checked after every set; pace and safety hazards
are called (a PaCO2 that falls more than 20 mm Hg between two gases, an alkalosis made by the sweep, hyperoxia on
VA, a sweep turned off on VA, suction beyond −100 mm Hg, speed against a chattering line, transfusion past 10 g/dL);
and an expert's orders can be played out step by step with the reason for each. The echo pictures were reviewed
view by view: the simulated B-mode now has speckle that follows the beam, brighter interfaces, lateral drop-out and
an edge fade; the model heart gained the arch vessels and the branch pulmonary arteries and is closed under the
chest wall; and the 3-D heart has leaflets that open and close with the cycle, coronary arteries in their grooves,
the appendages, the pulmonary veins, a glass chest with sternum, ribs and clavicles, a transducer, and — on a real
GPU — physically based tissue with a fiber direction, a lining and a studio environment (software renderers get a
lighter material so it still runs). The real-volume lab follows the same layout, its 3-D heart the same size as the
picture. Two corrections came out of the review: the mitral and tricuspid leaflets had been drawn open in systole
and shut in diastole (they now follow the E wave, diastasis and the A wave), and the membrane lung's post-membrane
PO2 fell too far at a low FdO2. Version 8.8 goes back into invasive monitoring: reading the waveforms, finding and
fixing what is wrong with a line, and putting the lines in. One waveform engine now draws every pressure trace in
the app — arterial, central venous, right ventricular, pulmonary artery, wedge — with each landmark placed in
milliseconds from the R wave (pre-ejection 90 ms, ejection time from Weissler's regression, the pulse 45 ms later at
the femoral artery, 85 ms at the radial and 150 ms at the foot, the a wave 100 ms after the P wave, the wedge 140 ms
behind the right atrium), so systole keeps its length when the rate changes. It was held against real recordings
from open intensive-care databases — a radial trace, a pulmonary artery trace with its systemic artery and ECG — and
three things in the earlier drawings were corrected because of it: an upstroke twice as fast as any real pulse, a
notch tied to a fraction of the cycle, and Swan–Ganz traces that fell to the diastolic pressure at the end of systole
and jumped back. The real strips are in the app with the model's beat laid over them, beside a real line being
zeroed and fast-flushed, a trace falling to zero while the ECG carries on, and a finger-cuff pressure calibrating
itself. Sixteen arterial patterns (the five sites from aortic root to foot, stiff and vasodilated vessels, low
stroke volume, aortic stenosis and regurgitation, spike-and-dome, alternans, paradoxus, respiratory variation,
fibrillation, ectopics, the balloon pump with its four timing errors, under- and overdamping), twelve venous
patterns (cannon waves from a P wave that really lands in systole, tricuspid regurgitation, tamponade, constriction
with Kussmaul's sign) and the insertion strip of a pulmonary artery catheter with five wedge patterns each carry
what to look for, why, and what to do; a cursor on every strip reads the time after the R wave. A troubleshooting
lab gives nine monitors that do not fit their patients — a bubble, a resonant line, a transducer left low, a lost
zero, a soft pressure bag, a kinking wrist, a faithful radial line under-reading on high-dose norepinephrine, a
venous pressure read off a forced expiration, a balloon left wedged — to be worked from the patient outwards. Two
protocols cover an arterial line (radial, femoral, axillary) and a central line (internal jugular,
subclavian–axillary, femoral) step by step, with site choice, landmarks, the wire check before dilating, depth, tip
position, what to do when it goes wrong, and removal. For ultrasound there are five real scans of a neck artery
(short axis, long axis, color) with numbered labels, a drawn scanner for the groin, the chest wall below the
clavicle, the neck and the wrist (slide along the vessel, press, color, change the limb's position, and read what
the level means for the needle), and a needle demonstration of why the dot on the screen may be the shaft. No
openly licensed scans of the femoral or axillary vessels could be fetched into the build, so those sites are drawn,
each with a slot for a scan of your own. Version 8.9 adds a hemos calculator to the hemodynamics area, built
around a unit's own chart. The chart's ten inputs go in, in the chart's order (weight, height, hemoglobin, arterial
and venous saturation, CVP, MAP, PA systolic and diastolic, wedge), and its seven results come out by its own
formulas, so the sheet and the page agree: an estimated Fick output on 3.5 mL/kg/min, Mosteller's body surface
area, the index, SVR × 80, PAPi, cardiac power as MAP × CO / 451, and PVR in Wood units from (systolic + 2 ×
diastolic) / 3. Nineteen further numbers follow from the same inputs and a few optional ones (heart rate, a blood
pressure, a measured mean PA pressure, a PaO2, a measured VO2, a thermodilution output): the Fick's ingredients,
stroke volume and the work indices, the gradients across the lung, PA compliance, the right-to-left ratio, the
power index and the form with right atrial pressure subtracted, proportional pulse pressure and the aortic
pulsatility index. Every number has a bar against its normal range, one line on what it cannot tell you, and,
opened, its arithmetic with the patient's numbers, the full list of limits, and what those limits mean for the
numbers just typed: how far the answer moves if the assumed oxygen consumption is 25% out (a band on every
flow-based result), if the central venous saturation runs 5 points above the mixed venous one, if the wedge is 3
or the CVP 2 mm Hg out, or what the dissolved oxygen left out of the formula is worth at this PaO2. Entries are
checked before anything is divided: hemoglobin in g/L, a height in meters or inches, a fraction typed for a
percentage, a weight and height that do not fit each other; a venous saturation at or above the arterial, a CVP of
zero under a PAPi and a wedge above the mean PA pressure are named for what they are instead of producing an
error or a negative resistance. The oxygen consumption can be taken four ways (per kilogram, per square meter,
LaFarge, or measured, which makes the Fick direct), the venous sample marked as central or mixed, and eight
circumstances ticked (vasoactive drugs, PEEP, a high FiO2, an irregular rhythm, severe tricuspid regurgitation, a
shunt, an Impella or LVAD, VA ECMO), each adding what it does to the numbers it affects. A reading states the
quadrant, the side of the congestion and the pulmonary hypertension class, and says so when the estimate cannot
place the index on either side of 2.2. An earlier set can be held to show what moved, a line copied for the note,
and ten example patients loaded from the Swan–Ganz lab, where the model knows the true output: the sedated,
paralyzed patient whose sheet reads 45% high and warm when the truth is cold, the central-line sample, the
129-kg patient, the febrile patient whose sheet under-reads. A reading page gathers the limits of all twenty-six
numbers in one place. Nothing typed on the sheet is stored, and there is nowhere on it to type a name. Version 8.10 shortens the echo
introduction and adds the full study to the echo area. The introduction is now six question cards (is the LV
failing, is the RV dilated, is there an effusion, full or empty, is the stroke volume adequate, wet or dry lungs),
each with its views, the eyeball sign and the number that backs it, and four drawn probe movements; the set-up and
the Doppler modes are folded underneath. At rest it shows under 300 words where it had nearly 700, and no table.
Four pages follow under "The full study", built from a fellow's reference workbook of guideline tables and
re-expressed as the app's own tables, calculators and drawings. Chamber sizes: fourteen measurements are placed
against the 2015 ASE ranges for the patient's sex as they are typed (normal, mildly, moderately or severely
abnormal for the left ventricle and left atrium; a normal range for the right heart; mean and two standard
deviations for the aortic root), with the LV mass by the linear formula shown with its arithmetic, the relative
wall thickness, and the ventricle placed in the four-cell geometry grid. Diastolic function: the 2025 ASE
algorithm from e′, E/e′ and the TR velocity, its second tier (pulmonary vein S/D, LA reservoir strain, LA volume
index, IVRT), the age-specific lower limits of e′, and the separate routes for atrial fibrillation and mitral
annular calcification; the sheet shows each step it took, gives both answers when a missing TR velocity would
change the result, and says when the pressure cannot be determined. The valves: for aortic stenosis, aortic,
mitral, tricuspid and pulmonary regurgitation, and mitral and tricuspid stenosis, the grading table, the
specific criteria that settle mild or severe, and the calculators (continuity, PISA, regurgitant volume and
fraction, 220 ÷ half-time, the energy-loss area, the Wilkins score, the PR index), each with its arithmetic, a
step-by-step reading (the low-gradient aortic stenosis pathway to the dobutamine echo or the CT calcium score
among them) and the cautions that go with the number. When the three regurgitation measures land in different
grades the sheet says so and does not let the worst one set the grade. Pulmonary and hepatic vein Doppler:
thirteen patterns drawn as spectral strips under an ECG (normal, the young, impaired relaxation, a raised atrial
pressure, severe mitral or tricuspid regurgitation, atrial fibrillation, constriction and restriction with the
breath drawn above them, a stiff right ventricle), each with its S, D, S/D, systolic fraction and atrial reversal.
Entries outside a plausible span (a diameter in millimeters where centimeters are asked for) are queried, not
graded. Nothing typed is stored and no page asks who the patient is. Version 8.11 adds "Floating the Swan in
three dimensions" to the hemodynamics area: the route of a pulmonary artery catheter built from published adult
averages (a 13.5 mm internal jugular vein, a right brachiocephalic vein of 2.5 cm and a left of 6, a superior vena
cava 7 cm long and 2 cm wide, a right atrium of 4.6 by 3.7 cm, a tricuspid annulus of 28 ± 5 mm, a right ventricle
7 cm from annulus to apex, a pulmonary trunk 5 cm long and 25 mm wide, a right pulmonary artery of 19 mm and an
interlobar artery under 16 mm; each with its source on the page). The check on the model is that the textbook
depths fall out of it: from the right internal jugular the cavo-atrial junction comes at 17 cm, the tricuspid
valve at 22, the pulmonic valve at 33 and the wedge at 48 with a full balloon; the left subclavian, right
subclavian and femoral routes are there too. There are two views with a toggle, and whichever is not on the main
screen is the inset. The overview shows the veins, the right heart and the pulmonary arteries as glass with the
catheter inside them and the bones, lungs, left heart and aorta faint around them, named by call-outs with their
sizes, and turns under the finger. The inside view rides just behind the tip down the lumen, with the tricuspid
and pulmonic valves opening and closing ahead and the branches named as they come. Advancing the catheter moves
three things together: the tip, the mark at the hub, and the strip from the distal lumen, which changes from an
atrial to a ventricular to a pulmonary artery to a wedge trace for whichever of the Swan–Ganz lab's fifteen
patients is chosen. The rules of the float are enforced and explained: the balloon goes up in the atrium, the tip
will not cross a valve without it nor come back with it inflated, an inflated balloon stops where the artery is
13 mm wide and is not advanced once wedged, a wedge that needs less than 1.25 mL is called too distal, a full
balloon in a small artery is flagged as the way arteries rupture, and a wedge trace with the balloon down as a
migrated tip. The proximal port, 30 cm back, is shown where it lies. It is a model from average dimensions, not a
patient: the catheter is drawn down the middle of the lumen, and blood is not transparent. Version 8.12 changes
the layout and adds four pages. The home page is now a wordmark, a search field over every topic (titles first,
then headings, then the text), a Continue bar for the last page opened, and the areas as compact cards in two
tints that show a name and a topic count; on a wide screen each card keeps its description and four quick links.
A card opens its area as a list of rows grouped as before, and a page has a chevron back to that list. On a phone
the header's sections become a floating tab bar (Home, Interpret, Learn, Saved) and the header keeps a search and
a theme button. The dark theme is a warm near-black with a sage accent; the light theme takes the same accent.
The monitoring area gains a group, "Cardiac output without a Swan", in front of the existing pulse-contour page
and scenario lab. A chooser grades seven monitors (echo, the finger cuff, bioreactance, the esophageal Doppler,
the FloTrac or Acumen IQ sensor, PiCCO or VolumeView, the Swan) as fits, with care or not this one for a patient
and a question, with the reason for each. "FloTrac, Vigileo and the HemoSphere" shows the arithmetic the sensor
does (stroke volume = the standard deviation of the arterial pressure × a factor for vascular tone) on a wave
whose tone can be moved while the true stroke volume stays put, a checklist for whether an SVV or PPV can be
believed with the test to do instead, a map from what is plugged into a HemoSphere to what its screen can show,
and what is known about the Hypotension Prediction Index. "ClearSight and the no-needle monitors" draws the
volume clamp on a finger in cross-section, with the Physiocal interval and the hydrostatic correction.
"PiCCO and VolumeView" draws the transpulmonary thermodilution curve for a patient set by three sliders and
writes out how the output and two times give the blood in the heart and the water in the lungs. Each page has
pearls, folded detail and its sources. The tidal-volume challenge in the older scenario lab now uses 2.5 points
for SVV (3.5 is the mark for PPV). Version 8.13 adds a twelfth area, Procedures, and a new color scheme.
The area holds twenty-three procedures a pulmonary and critical care fellow is expected to do or supervise:
central venous, dialysis, arterial and pulmonary artery catheters, intraosseous access; intubation, percutaneous
tracheostomy and the emergency front-of-neck airway; thoracentesis, chest tube, decompression of a tension
pneumothorax, the indwelling pleural catheter and intrapleural tPA with DNase; bronchoscopy with lavage,
bronchoscopic biopsy and EBUS-TBNA; paracentesis and lumbar puncture; pericardiocentesis, cardioversion with
transcutaneous pacing and the transvenous wire; prone positioning and the apnea test. Every page is built the
same way. Indications and contraindications are at the top, the absolute apart from the relative, with the
numbers worth knowing. The approaches (internal jugular, subclavian or femoral; landmarks or ultrasound for a
lumbar puncture) are a control: choosing one shows its landmarks on a drawing with the site marked, the
technique, and the case for and against, and a folded table sets them side by side. Then come the steps, a
checklist in phases that can be ticked through at the bedside and cleared for the next patient, what to watch
during and after, complications with what to do, pearls, and a one-pager: the whole procedure on a single
US letter sheet, previewed on the page and saved as a web page that prints on one side (its type steps down
until it fits, so a different typeface on another machine cannot push it to a second page). A first page
carries a directory, the checklist every procedure shares, the lidocaine ceiling by weight (rounded down),
and bleeding risk in one table. The search on the home page reads the approaches and checklists as well as
the text. Ticks are kept until the app is closed and nothing is stored. The colors are now burnt orange
(#BF5700) and charcoal (#333F48) on a limestone ground, with Libre Franklin for the interface and Charis SIL
for titles; the dark theme is the charcoal with a lighter orange for text. The interpreter is a solid orange
banner above the twelve area cards. The severity colors of a reading are unchanged. Only colors and
typefaces were taken: no institution's name, seal or logo appears, and the home page says the app is a
fellow's own study aid. Version 8.14 adds rapid sequence intubation in depth: a group of twelve pages in
Procedures, after the airway procedures, with the existing intubation page kept as the bedside checklist and
one-pager. The sequence is a timeline of nine stops from the decision to the first ten minutes on the
ventilator, each with its aim, what to do and the trap. Assessment has the MACOCHA score and four checks for
a physiologically difficult airway (hypoxemia, hypotension with the shock index, severe acidosis, the right
ventricle), each with what to do before induction. Preoxygenation has a curve of saturation against minutes
of apnea from a one-compartment model (lung volume, oxygen consumption, shunt, end-tidal oxygen) set beside
the same patient on room air. Then blood pressure with the push-dose syringes; the four induction agents and
the two paralytics as pickers with dose, onset, duration and the case for and against; a chart of how long
the paralytic outlasts the sleep; every drug by weight in milligrams and milliliters, with settings for
shock and for the ketamine vial, induction doses rounded down and paralytic doses up, and the tube, depth
and first tidal volume; laryngoscopy with the four views; capnography traces judged by the four tests for
sustained exhaled carbon dioxide; the failed airway as a stepper through plans A to D with the attempts
counted; twelve special situations read the same way (before, oxygen, drugs, after, the trap); and
seventeen trials filtered by the step they changed, with the two results of each drawn as bars to scale.
The figures were checked against the 2023 SCCM guideline, the DAS and PUMA guidelines and the trials
themselves; each page lists its sources.

Version 8.15 adds **Scores & calculators**, a second tool beside the interpreter (a charcoal banner under
the orange one on the home page, and a thirteenth area in Learn). It holds 41 pages. The first is an
**acid-base analyzer**: enter a pH and a PaCO2, and as much of the chemistry as is to hand, and it works the
gas through the physiological method one numbered step at a time. It checks that the three numbers can go
together (Henderson-Hasselbalch), names the primary disorder, and tests the compensation: Winters' formula
for a metabolic acidosis, 0.7 x bicarbonate + 20 for a metabolic alkalosis, and for a respiratory disorder
the bicarbonate and the pH expected if it is acute and if it is chronic, with the measured pH drawn on a
scale between the two and the bedside shortcut (0.08 and 0.03 per 10 mm Hg) shown beside them. It then opens
the anion gap and corrects it for albumin, runs the delta-delta (ratio, delta gap and corrected bicarbonate),
the osmolar gap, the urine anion gap or urine chloride, and the A-a gradient when the inputs are there. The
reading names every disorder present, a map plots the gas against the band each simple disorder should
occupy, and the causes are listed for each disorder with the ones the other numbers point to (a lactate, a
glucose, an osmolar gap, a urine chloride) marked and moved to the top. Nine worked gases are one tap away.
The other 39 pages are single calculators in six groups (liver and gut, heart, clots and bleeding, lung, ICU
and brain, kidney and electrolytes): MELD with MELD-Na and MELD 3.0, Child-Pugh, Maddrey, Glasgow-Blatchford,
the pooled cohort equations for ASCVD risk, CHA2DS2-VASc, HAS-BLED, HEART, RCRI, QTc, Wells and Geneva for
embolism, PERC, PESI, Wells for DVT, the 4Ts, Padua, the ISTH DIC score, A-a gradient and P/F, ROX, RSBI,
predicted body weight and tidal volume, Light's criteria, CURB-65, BODE, GAP, STOP-BANG, RAPID, SOFA, qSOFA,
the Glasgow coma scale, the ICH score, eGFR by CKD-EPI 2021 with Cockcroft-Gault, FENa and FEUrea, sodium
corrected for glucose, free water deficit, the Adrogue-Madias infusate formula, corrected calcium and the
osmolar gap. Each page has the inputs, a live result with its band, how it is scored, how to read it, what is
worth knowing and the source papers. Units are those of US laboratories. Nothing typed is stored: values last
for the session and go nowhere. The formulas were checked against their sources, the pooled cohort equations
against the guideline's worked example.

Version 8.16 reshapes **Procedures** from one long list into a tree. The area opens on eight rows: **Before you
start** (the shared introduction: time-out, checklist, local anesthetic, bleeding risk) and seven groups, each
saying what it holds: Lines and access, Airway, Pleura, Bronchoscopy, Abdomen and spine, Heart, At the bedside.
A group opens its own page, where every procedure is a card with its sites as chips (internal jugular, subclavian
or femoral for a central line; radial, femoral, axillary or dorsalis pedis for an arterial line), and a chip opens
the procedure with that site already chosen. Lines and access adds two tables: which line for the job, and the
three central veins side by side. The side rail opens only the group you are in, every page carries a breadcrumb
(Procedures > Lines and access), and the back arrow goes up one level.
**Intubation is now one page.** The twelve RSI pages became fifteen numbered steps of *Tracheal intubation* that
open in place, in the order the procedure runs: assess, preoxygenate, blood pressure, the plan and kit, induction
agent, paralytic, doses, laryngoscopy, confirmation, the failed airway, special situations, the trials, the
checklist and the one-page sheet, under the nine-stop timeline. Every tool from the old pages is in its step.
Old links, search hits and remembered visits open the right step.
The **Intubation buddy** takes sex, height and weight (cm or inches, kg or pounds), optional vital signs, the
situation (no lung disease, ARDS, asthma or COPD, metabolic acidosis, brain injury) and four switches (in shock,
difficult anatomy expected, bronchoscopy likely, no succinylcholine). It returns one plan: a seven-line briefing
to read aloud; induction agent and paralytic in mg and mL on the weight each drug follows, halved for induction
in shock; sugammadex and the two push-dose pressors; tube size and a size smaller; depth at the teeth by height
(height in cm / 10 + 4) with the 21/23 rule beside it; blade (standard video blade size 3, size 4 from 185 cm,
hyperangulated when difficult anatomy is expected); rescue device (i-gel by the maker's weight bands) and
front-of-neck kit; first ventilator settings from predicted body weight (tidal volume, rate, minute ventilation,
PEEP, FiO2, I:E, with the goals and what to watch for in that situation); and fentanyl, propofol and ketamine for
the first hour as pump rates. Warnings appear for hypoxemia, a shock index above 0.8, a pH under 7.2, a BMI of
35 or more, and a hypertensive brain injury. The plan saves as a one-page sheet with no patient identifiers, and
nothing typed is stored.

Version 8.17 adds **Procedural sedation** to Procedures, as a ninth row between Airway and Pleura, with two pages.
*Sedation: plan, drugs and evidence* is built from a fellow's evidence-based guide to upper endoscopy in the medical
ICU and runs in fifteen numbered steps in the order the decisions are made: airway and depth first, the assessment
before the first dose, monitoring, choosing the agent, propofol, midazolam and fentanyl, remimazolam and
dexmedetomidine, ketamine and etomidate, the redosing decision (five checks and one deliberate loop), four worked
examples, rescue and reversal, special populations, whether to intubate before endoscopy for upper GI bleeding, the
evidence in one table, and recovery and handoff. A weight gives every reference dose in mg and every infusion in mL/h,
and a strip chart shows how long each drug must be given before it can be judged. Behind each recommendation sit the
trials and meta-analyses with their numbers (propofol against a benzodiazepine with an opioid, the volunteer study of
midazolam with fentanyl, remimazolam, capnography, high-flow oxygen, prophylactic intubation in bleeding, adverse-event
rates), and for every one a line on what it does not establish. The starting doses are small bedside adaptations for
ICU patients, not an order set.
The **Sedation recorder** keeps the record the way an anesthetist does. A pre-procedure block takes the procedure,
weight, ASA class, Mallampati view, fasting, planned depth, oxygen, consent and the equipment checks. After that one
tap stamps the time: a set of vital signs with the depth of sedation, a dose (the usual amounts are buttons), an
infusion rate (shown in mL/h), an event (time-out, scope in and out, airway maneuvers, adverse events, handover) or a
recovery score. A strip at the top shows the clock, how long ago the last vital signs were taken (it turns red at five
minutes, through recovery) and how long ago the last sedative was given, with the earliest time that dose can be
judged. The record draws itself as an anesthesia chart (pressure as arrowheads, heart rate as dots, saturation above,
respiratory rate, end-tidal carbon dioxide and depth as rows, drugs along the bottom, a band on any set that crossed
a threshold) and writes the note: times, sedation time from the first sedative to handover, every drug with its total,
mg/kg and dose times, the vital signs and their extremes, airway interventions, adverse events, reversal and recovery.
The note copies, or saves as text, as one page with the chart, or as a CSV of the log. An entry can be back-timed or
removed. The record is kept in the browser's storage on that device, so a reload or a locked phone does not lose it
mid-procedure, until it is cleared; it has no field for a name, a date of birth or a record number, and the page says
plainly that the hospital record is the legal one.

Version 8.18 reorganizes the whole guide as **an approach to pulmonary and critical care, in two sides**, and adds a way
back. The home page welcomes whoever arrives (fellows, and anyone visiting: residents, students, nurses, respiratory
therapists, pharmacists, colleagues from other services), says what the guide is, and shows two doors. **Pulmonary** is
seven numbered steps in the order of a work-up: physiology, function (the PFT interpreter and how a study is read),
anatomy and CT, the nodule, bronchoscopy (the practice, then the procedures step by step), the pleura, and numbers.
**Critical care** is seven in the order of a resuscitation: airway (intubation, the buddy, procedural sedation),
breathing (ventilation, heart–lung interaction), circulation (hemodynamics, monitoring, echo, the ECG), drugs (the
infusions), support (ECMO), lines and procedures, and numbers. Each step on a door lists its areas, one tap away, with
how much is behind each. Each side also has its own page, where every step carries its areas and tools as tiles with a
line on what is inside and four doors, joined by a numbered path down the margin, with that side's labs at the foot and
a way to the other side. The header (and the tab bar on a phone) is now Home, Pulmonary, Critical care: the PFT
interpreter is no longer a header section but the first tool on the pulmonary side, with a bar of its own that switches
between interpreting and the case bank. Every Learn page says where it sits (Critical care › Mechanical ventilation)
and ends with a foot showing its step on the side and the stops before and after it, so a side can be walked from its
first page to its last; the area picker is grouped by side; the list of an area goes back up to its side. Procedures
split by group (bronchoscopy and the pleura are pulmonary, the rest critical care); the calculators and the procedure
basics serve both sides and follow whichever the reader came from.
Back: every place visited (home, a side, a list, a page, the interpreter, the bank) is kept in order for the visit.
A Back button in the header, and a Back tab on a phone, name where they lead; the browser's own Back and Forward, an
edge swipe on a phone and a two-finger swipe on a trackpad walk the same list, because each place is also a browser
history entry; and on a touch screen a swipe to the right anywhere on a page goes back, with a chevron that follows the
finger and turns orange when letting go will do it. The swipe is not taken from inside anything that scrolls or drags
sideways (a table, a chart, a 3D model, a field) or from the very edge of the screen, which belongs to the browser.
Coming back restores the scroll position. In the desktop app, which has no browser around it, Alt+Left and Alt+Right
(Cmd+[ and Cmd+] on a Mac), the mouse's back and forward buttons and a two-finger trackpad swipe do the same.
Nothing about the visit is stored: a reload starts again at home.

Version 8.19 makes the sedation recorder **ask for a reassessment when each dose is expected to peak**. Every dose starts
its own timer: midazolam at 4 minutes; fentanyl at 3 minutes for the analgesia and again at 8 for the breathing, inside the
5 to 15 minute window where the label puts the peak of respiratory depression; propofol at 2; remimazolam at 3; ketamine
at 2; etomidate at 1; naloxone at 2; flumazenil at 1 and at its 6 to 10 minute peak; phenylephrine at 2; a propofol
infusion 5 minutes after a start or an increase; dexmedetomidine at 10 and 20. Scope out asks for depth and breathing at
once, and a set of vital signs that crosses a threshold asks for those values again within 2 minutes. When a look falls due
a panel under the clock turns amber and names the dose and what to look at, the device sounds and buzzes, and the same
happens in red, every 30 seconds, once it is 2 minutes overdue. One tap on the depth, or a set of vital signs, answers it
and is written into the record. The 5-minute set of vital signs is asked for the same way. A line above the dose buttons
says whether the last sedative can be judged yet. After a reversal agent the panel keeps a 2-hour resedation watch. On any
other page of the guide a bar at the foot of the screen says a reassessment is due and leads back to the recorder. The
note gains one sentence on how many timed checks were recorded on time, late or not at all, and the page lists where each
time comes from. The prompts pause after 30 minutes without an entry, and a locked phone does not ring.

Version 8.20 adds a **shared edition**: the same guide cut down to lung anatomy, respiratory physiology and the bronchial
tree navigator, at its own link, to send to peers for comment. It has its own welcome and front page (three tiles, every
page one tap away), a header and a phone tab bar that name its three parts, a search that looks only inside it, and a bar
at the foot of each page that walks the parts in order. The fourteen pages are the ones in the full guide, word for word
and figure for figure, in the same colors. Nothing else can be reached from it: the two sides, the PFT interpreter, the
case bank and every other page are refused, and glossary terms keep their definitions but no longer link to pages it does
not hold. On the web it lives at `/shared/` beside the full guide (a small page that opens the full page as the shared
edition, `?edition=shared`), so the two cannot drift apart; the copy published as its own page leaves out the pictures of
sections it does not hold and is a little over half the size. `web/src/ui_8b_edition.js` lists what the edition holds: to
add a page, add its id there.

Version 8.21 rebuilds the **ECMO** area for use at the bedside. Guide tables no longer run off the edge of a phone: below
640 px every table in the guide becomes a stack of cards, one per row, each cell labeled by its column head. The
equations on the VV page are set as mathematics (fractions, subscripts, a legend and a line on how to read each), ten of
them, including the sweep adjustment and the membrane's resistance. Three pages are new, in a group called At the
bedside. **Bedside check**: enter whatever is to hand (flow, speed, the three pressures, sweep and FdO2, the arterial
and membrane gases, hemoglobin, MAP, lactate, the circuit labs); it works out ΔP and ΔP ÷ flow, flow per kg, oxygen
content and delivery, DO2 : VO2, the membrane's oxygen transfer and a sweep to aim for, then lists what is outside the
usual range, most urgent first, each with what to check and what to do. Several membrane signs together are reported as
one finding. Nothing typed is stored. **The console, value by value**: a teaching console of the guide's own design (it
copies no manufacturer's screen) with a button on every value for what it is, its usual range, what a rise or a fall
means and the first move; a selector for Cardiohelp, Rotaflow, CentriMag, Novalung, Bio-Console 560 and LifeSparc puts
each console's own labels on the values and shows which it measures itself, and six scenarios move the numbers. **Labs
to trend**: nineteen labs as cards (why each is sent, its range, what confounds it, what to consider when it rises or
falls, what then) and a table of patterns that point at the pump head, the membrane, DIC, HIT or the patient.

Version 8.22 is about finding things. A **Library** (in the header, and a tab on a phone) lists everything in one place:
a search box, the pages you saved, the pages you read last, then every area as a row with its number of pages, by side,
and the tools. An area row opens the area's list and a row there opens the page, the same three levels every time. On a
page, **every heading folds**, and a row of tools under the title gives Back and Forward, **Contents** (the page's
headings and the other pages of its area, also on a button that floats in reach), **Find** on the page, **Fold all** (the
choice is remembered, so pages can open as a list of headings) and **Save**. Saved and recent pages are kept on the device
only. A second set of **colors** (blue, with a green and a yellow, on cool grays) sits beside the burnt orange one, each
in light and dark; the two-dot button in the header switches, and the Library has the same choice under Appearance.

Version 8.23 redraws the **ECMO circuit** and rebuilds the screens of the two simulators. The tubing is drawn as tubing:
a clear wall, blood in the color of its saturation (dark venous red to bright arterial red), a line of light, and
streaks that travel at a pace set by the flow and stop when it stops. The pump head is a clear housing full of blood
whose rotor turns with the speed and blurs as it rises; the membrane lung takes blood in dark at the bottom and gives it
back bright at the top through a mat of fibers, with gas moving in and out while the sweep is on; the heart beats at the
patient's rate (a ventricle behind a closed aortic valve does not), the lungs move, and a chattering drainage line shakes
as a whole. Reduced-motion settings stop all of it. The **lab's monitor is a pump console**: flow and speed as the large
numbers with − and + keys that turn the speed, the pressures in the order of the blood path with their limits, then the
venous sensor and the blender, then what is worked out. A Labels menu puts Cardiohelp, Rotaflow, CentriMag, Novalung,
Bio-Console 560 or LifeSparc names on the values and marks what that console does not measure itself; the choice is
shared with the console page. The **ventilator simulator's screen** gains the row of settings along its foot (each a
key that goes to its control) and a Names menu that shows its modes as Puritan Bennett, Servo, Dräger, Hamilton or GE
name them; the settings page has the names side by side. Both screens are this guide's own layouts, not copies of any
maker's.

Version 8.24 lays the **home page out in rows** and adds two places. Each of the two doors is now its seven steps as
small numbered headings, and under each heading a row for every area, tool and group of procedures on that step, with a
line on what is in it and how many pages it holds; the chips are gone. Under the search are three ways in: Library,
**Labs** and **Calculators**. Labs lists every interactive page of the guide by area (the bronchial tree and CT, the
ventilator and ECMO simulators, the Swan, the monitors, the echo tools, the buddy and the recorder, and the rest), each
with a line on what it does. Calculators lists the calculators of the unit first (acid-base, drips, hemos, the ECMO
bedside check, safe apnea time, the valves, diastology, the nodule advisor, the PFT interpreter) and then every score by
organ system. Both have a box that narrows the list as you type. On a phone the tabs at the foot of the screen are Home,
Library, Labs, Calculators and Back; the two sides open from their doors on the home page. A page lights the tab it
belongs to: a lab lights Labs, a score Calculators, anything else Library.

Version 8.25 makes room for **Rounds as a section**. Rounds is a separate reference with its own code and navigation, so
it is not rewritten into the guide: where its page is published among the guide's own files (the owner's private page
only), it runs in a frame under the header, with Rounds as a fourth way in on the home page, a view in the header and a
row in the Library. On a phone it takes the whole screen under a one-line strip that leads back. The frame is kept while
other sections are open, so Rounds stays where it was left; it follows the guide's light or dark choice. The public
website, the desktop builds and the shared edition do not look for it and are unchanged.

Version 8.26 puts a **real airway in the bronchial tree navigator**. The drawn tubes give way to one airway from a public
CT scan (the AeroPath dataset, case 7: "AeroPath: An airway segmentation benchmark dataset with challenging pathology",
arxiv.org/abs/2311.01138, license CC BY 4.0), the same model that is printed as the bronchoscopy phantom. The outside
view draws its wall, the scope view is its lumen, and the scope moves along its real centerline, so the lengths and
calibers in the readout are that airway's own (its trachea is 10.5 cm). A side branch is entered where it really leaves:
the superior segment of the right lower lobe comes off the wall of the lower-lobe bronchus two millimeters in, and is
reached by turning the scope toward it and advancing. The segment names were assigned by fitting the real divisions to
the drawn tree and have still to be checked by a clinician; in this airway the right B7 and B8 leave by a short common
trunk. The nodes are the same 21, moved onto the real wall. The vessels and the heart are still the textbook shapes,
fitted around the real airway; they are not that patient's. The CT sections page keeps the drawn thorax. The STL
download is now this airway as a hollow model. The page is one megabyte larger.

Version 8.27 adds **Acute or chronic?** to the acid-base analyzer, as a subsection with its own inputs. It takes one gas,
arterial or venous, a bicarbonate if there is one, and the patient's usual bicarbonate if it is known. For a high or a low
PCO₂ it shows the pH and bicarbonate that PCO₂ would give if the change were acute and if it were chronic, beside the
patient's own, and says which they fit: acute, chronic, acute on chronic, or a metabolic disorder as well. Where the pH is
on the far side of 7.40 it says the PCO₂ is compensation and gives the value the bicarbonate calls for. A venous gas is
read as an arterial estimate (the mean differences from paired-sample studies) with a caution on how far one venous PCO₂
can be off. Up to a PCO₂ of 70 the chronic values are a range, from the classic rule (3.5 per 10 mm Hg) to what a
prospective study of stable outpatients found (5 per 10). The tool uses the analyzer's own rules, so the two never
disagree; the Calculators list has a row that opens the page at the subsection.

Version 8.28 gives Rounds and the guide **one color scheme**. Where Rounds runs inside the guide it now wears the guide's
colors: the same ground, surfaces, ink, rules, accent and tints, in both palettes and in light and dark, changing the
moment the guide's palette or theme button is used. It works the other way too: light, dark or a matching palette chosen
in Rounds' own Appearance sheet becomes the guide's; a palette the guide does not have snaps back. The build also writes
a second copy of the Claude page under its own title, with none of the owner's private links, for a link that can be made
public.

Version 8.29 lays the **vessels of the mediastinum on the real airway** and marks **where each node lies on the wall**.
The 19 vessels of the navigator (aorta and its arch branches, caval veins, azygos, pulmonary arteries and veins,
esophagus, spine) and the left atrium are no longer the drawn ones fitted around the airway: each is written as a rule
on this airway's own landmarks, given a round caliber (published CT means for the aorta, the main pulmonary artery and
the pulmonary veins), and moved until it clears the airway wall, the nodes and the other vessels. They are textbook
vessels, not this patient's: nothing is taken from the scan. The SVC ends just below the azygos arch, because this
airway's anterior upper-lobe bronchus runs through the place a textbook SVC would take. Six nodes that touch no airway
(3a, 5, 6, 8, 9R, 9L) were placed again beside these vessels. In the scope view, with the overlay on, the wall is
darkened over each node that lies against the airway, and the schematic EBUS picture of the nearest such node sits beside
it; a tap on the node, the patch or the picture opens the EBUS card. The same centerlines and calibers were used for a
set of printable vessel parts that fit around the printed airway (`extras/airway_real/vessel_parts.py`; not part of the
app). Neither the vessel layout nor the node positions have been checked by a clinician.

Version 8.30 **revisits the ECMO section** from a reader's page-by-page notes. The first group is called Introduction, and
Physiology is read before At the bedside. A two-column table once more fills its width on a wide screen (a class it shared
with an old layout rule had pushed its body to the right of its head, in every area of the guide), and the sources of
every page start folded. **Where the evidence stands** is a list of nine trials: each name opens the paper, and pointing
at a row (or tapping it on a phone) gives who was studied, the arms, the entry and exclusion criteria, the result, a
caveat and the bottom line. **Cannulation**: the eight configurations are drawn on the body with the vessels, the pump
and the membrane, in two even rows; a new page, *Cannulating, step by step*, walks through nine steps with what goes
wrong at each, and has the cannula arithmetic (a flow to aim for from the weight and height, the width of each cannula,
what a drainage cannula can give, what a measured vessel will take). **The bedside check** has smaller fields and takes
three gases as one grid (before the membrane, after it, the patient's), with the base excess typed either as an excess or
as a deficit. It works out the oxygen uptake across the membrane and, where the cardiac output is known, the body's
uptake by Fick; it reads a base deficit that the sweep is hiding; it lists what a full read still needs; it says where
the patient stands on the wean (VV: FdO2, then sweep, then a sweep-off trial; VA: readiness, then a flow-down trial read
at minimal flow), with the next step and what to optimize first; and it sets the numbers out in the order they are
presented on rounds. **The consoles** take each console's own order of tiles and a line on how it is driven, and the
reader can keep a photograph of their own unit's console beside them, on the device only. The makers' screens are not
redrawn. **The circuit lab opens on its cases**: thirty-four of them under seven themes (the ten gas rounds, the ten
step-by-step cases and the fourteen calls, which now play inside the lab with the fix shown on the circuit). A control
exists only once it has been chosen: interventions are picked from four groups and appear in a tray, the pump and the
membrane in the drawing can be tapped, and the rule of the model that a case runs on is given when the case is done. The
open circuit, with every dial, is still there for free play. Not reviewed by a clinician.

Version 8.31 puts **Rounds on the website**. Rounds is the owner's second reference (a library of topic pages with its own
tools, flashcards and search), written in a separate project and placed here whole as `app/rounds/index.html`. The page
that GitHub Pages serves (`app/index.html`) now looks for that file beside it, as the owner's Claude pages already did, and
when it is there the website gains the Rounds section: a tile on the home page, a view in the header, and the page itself
in a frame that follows the guide's colors. Take the file away and the page looks once and nothing changes. The desktop
app does not show Rounds and is packed without it (`!app/rounds/**`). Rounds' own *Ask* needs Claude's runtime and says so
itself on the website, where there is none. Rounds' pages were written by an AI system from guidelines, trials and drug
labels and have not yet had clinician or pharmacy review. The copy here was refreshed on 23 December 2026 to Rounds
release 91: all 211 pages have now had a full source check by an independent AI checker and none is marked Draft.

Version 8.32 gives the scope view of the bronchial tree navigator a **drive joystick** and an **EBUS button**. The Advance
and Withdraw buttons are a joystick now, beside the steering pad: push and hold it to glide (up advances, down withdraws;
the further it is pushed, the faster), and tilt it to a side to aim the tip there for as long as it is held, so
up-and-right goes into the opening on the right; let go and it springs back and the view straightens. The two arrows on
it give single steps when tapped, as the buttons did. "Invert drive" swaps the joystick's up and down; "Invert steering"
makes the pad work like the lever of a bronchoscope (down looks up); both are remembered on the device. The ultrasound
picture of a node no longer sits in the view by itself: where a node lies against the wall within about 2.5 cm of the tip
and in view, the EBUS button lights; pressed, that node's picture comes up over a lower corner of the view (tap it for
the card), and it goes down when the button is pressed again or the scope moves on. The button does not depend on the
overlay, so with the overlay off it is the only sign that a node is there. Where the button lights has not been reviewed
by a clinician.

Version 8.33 makes the guide **four parts**. The home page is a welcome, a search box and four doors of equal weight: the
pulmonary side, the critical care side, the calculators and the lab (and Rounds, where a copy carries it). Each side now
opens with an *Introduction* (a new page), then *Anatomy* and *Physiology*, and only then its clinical chapters; critical
care's anatomy is five existing pages drawn from four areas (the heart on echo, the conduction system, the leads, the right
heart from inside, the vessels under the probe) and its physiology is the circulation as a circuit and heart-lung
interaction. The **PFT interpreter** is one tile on the lung-function chapter, one row in the lab and one calculator; it is
no longer a banner or a stop on the walk through the pulmonary side. The **Lab** is laid out by domain (ventilation, ECMO,
heart-lung interaction, shock, infusions, monitoring, rhythm, echo, airway, gas exchange, the lung), with the pages that
hold cases first and how many they hold: 148 cases in all. **Calculators** can be filtered by what a calculator is for
(diagnose, rule out, prognosis and risk, formula, dose and settings) and starred; starred and recently used ones are listed
first, on the device only. Where a copy carries Rounds, every chapter of a side, every page and every calculator shows
**tags** to the Rounds topics on the same subject, and a tag opens Rounds at that topic. On a phone the tabs are Home, the
four parts and Back.

Version 8.34 adds **Ask**: a quick question to an AI engine from inside the guide (a row on the home page and a speech
bubble in the header). Inside Claude the page asks Claude itself and needs no key. Anywhere else the reader chooses the
engine and uses their own key: Anthropic, OpenAI, Google, OpenRouter, any other service that accepts the OpenAI chat
format, or an engine running on their own computer (nothing then leaves it). The key is held in the page for the visit and
is kept on the device only if the reader ticks the box; it travels only in a request header, to the address shown. A
question that looks as if it identifies a patient (a long number, a date, "MRN", "DOB") is held back until the reader
edits it or says it identifies no one. Answers are drawn as plain text, marked as unchecked, and followed by the pages of
the guide on the same words. The desktop app, which never contacts the internet, has no Ask; nor has the shared edition.
Ask has been tested against local stand-ins for the three request forms, not against the real services.

Version 8.35 fills the PFT form **from a report**. At the top of the form, "Fill from a report" takes either the report's
pasted text or a picture of it (a photo or a screenshot). A picture is read into text inside the page by the open-source
Tesseract engine, kept in `app/ocr/` (see the note there for where each file came from); the picture and the text are
never sent anywhere, and are dropped once the form is filled. The reader keeps only what the form has a field for: the rows
of the results table (value, percent of predicted, z-score, and the values after a bronchodilator), and age, sex, height,
weight and hemoglobin. It does not look for names, record numbers or dates of birth. Which number in a row is which is
decided by the column headings and by arithmetic (value divided by predicted must equal the percent of predicted); every
number is shown for checking first, can be corrected or left out, and is marked "check" when neither test confirms it.
The picture reader works on the website. The desktop app has the pasted-text reader only: its security policy allows
neither a worker nor WebAssembly, and the engine is left out of its package.

Version 8.36 brings the owner's own redesign of the home page, made inside the Claude page, into the source so that every
copy carries it. Each part of the guide is now one card of the same size: a heading, a paragraph and one button. A side's
card names its chapters in a sentence; the lab's card names its domains; the library is a card of its own. The numbered
chapter lists and the rows of chips are gone from the home page: each side's own page still lists its chapters and what
each holds, and starred calculators are on the calculators page.

Version 8.37 is the PFT form on a phone. A row's grades (WNL, Near, Mild, Mod, Sev, High, Low) share one line in six fixed
columns, so a whole section's choices are in view at once; the short words are drawn by the stylesheet and each button
keeps its full name for screen readers. The report is docked at the foot of the screen, above the tab bar, with the
interpretation first: it stays in view while the form is scrolled and tapped, and folds down to one line (the first
sentence of the interpretation) with the arrow beside it. Wide screens are unchanged. The report reader also marks a
volume no lung holds (227 L for 2.27) as "check".

Version 8.38 makes the PFT form smaller still. A date (the study's and a prior study's) is a small box of numbers
(12/27/2026; 122726 and 2026-12-27 are taken too) with the device's calendar behind a button. On a phone the details
(date, age, sex, smoking, height, weight) fit two short rows; the value boxes are narrow enough that this study and a
prior study fit the card side by side; row names and choices that wrapped have short forms (Hb, KCO, Uncorrected,
Hb-corrected and the like, through the additional studies too), with the full words kept for screen readers; and a
section's "remove" is a cross.

Version 8.39 lets a saved PFT read be filed under an **MRN**, typed or scanned with the camera. The owner chose to keep the
numbers locked, so each MRN is encrypted in the browser under a passcode (AES-GCM; the key from PBKDF2-SHA-256, 310,000
rounds, over the passcode and a random salt) in a store of its own. The passcode is never stored: the vault is opened once
per visit, locks when the page closes, and a forgotten passcode cannot be recovered (Reset erases the MRNs and keeps the
reads). The case bank's records, its JSON export, the review log and case codes never contain an MRN. On the bank page an
unlocked vault shows each read's MRN and finds reads by typing or scanning one; a locked vault shows only that a read has
one. A scan reads a picture of a wristband or label inside the page (the report reader's engine, plus the device's own
barcode reader where it has one), offers the numbers it found, and keeps nothing else of the picture. Scanning needs the
website; typing works wherever the browser offers its cryptography. This makes the saved reads patient-identifiable on
that device: whether that is allowed is for the owner's institution to say.

Version 8.40 is a check that **the words of a PFT report match what was entered**. It began with one wrong sentence: a TLC
above the ULN with a normal RV and a normal RV/TLC was reported as "RV/TLC not entered". Every combination of grades in
spirometry, lung volumes and diffusion was then interpreted in each wording, alone and together (about 2,100 combinations
one section at a time, and 810,000 with the three together), and each report was read back against its inputs. What that
changed:

- **Lung volumes.** An entered RV/TLC is named as graded (normal, low or elevated) and is never "not entered". An increased
  TLC with an RV/TLC that is not elevated reads as large lungs, with FRC named as the missing piece; an increased TLC with an
  increased FRC is hyperinflation. "Normal lung volumes" needs every entered index normal; an increased FRC, a low RV/TLC
  or a reduced SVC is said instead. An elevated RV/TLC without a TLC is air trapping, never "no air trapping". Volumes are
  "reduced" or "increased", ratios "low" or "elevated", throughout.
- **Spirometry.** A ratio above the ULN is never called normal, an FVC above the ULN is never "a normal FVC", and a value
  that was not entered is never called normal. FEV1 and FVC each keep their own grade ("mild reduction in FEV1 and severe
  reduction in FVC"). A grade near the LLN is named. FEF25-75% is reported in every wording and on its own.
- **Diffusion.** An increased VA is not "a normal VA"; a normal DLCO has an impression; VA/TLC, a single maneuver, the
  hemoglobin-corrected value without the uncorrected one, and a normal carboxyhemoglobin are all said.
- **Together.** After a spirometric finding the lung-volume phrase follows the grades ("with an increased TLC", never "with
  normal lung volumes" over one). Lung volumes reach the impression when the ratio is missing or the TLC was not entered.
  "Normal pulmonary function" needs VA, KCO and FEF25-75% normal too.
- **Other studies.** Sentences that assumed something not entered were fixed ("with a normal FEV1/FVC" over a curvilinear
  loop or a complex restriction, "despite preserved peak VO2" on an exercise test). Choices that changed nothing now do:
  the post-bronchodilator grades, the agent and the maneuver quality in the short wording; FEV1/PEF at or below 8; the
  baseline FEV1, withheld medications and completed protocol of a challenge; the exercise-challenge grade when the
  two-time-points box is also ticked; an early-stopped walk; a maximal effort on an exercise test; hypoxemia on oxygen.

On a phone the number boxes are smaller again, and a section's title stays on one line (its quality link reads "Quality").

Version 8.41 adds the **note writer**: a page to gather a chart review on and copy out as a plain-text note. It is a row
on the home page (above Ask) and a page icon in the header. The form has seven parts, each of which folds: the story (chief
complaint and history of present illness), the review of systems (tap a symptom once for "reports", twice for "denies", a
third time to clear; "denies the rest" answers what is left in a system), the history (past history, medications,
allergies, social, family), vital signs and examination, laboratory values (chemistry, CBC, liver, coagulation, blood gas
and others, with a box for anything else and one for microbiology), imaging and studies, and the assessment and plan (by
numbered problem, or by organ system). A second kind of note, the progress note, replaces the story with interval events
and leaves the first-note history out. Beside the form (under it on a phone) is the note as plain text, with **Copy note**
and **Clear**. A part with nothing in it is left out of the note, heading and all.

- **Nothing is kept.** What is typed lives in the page's memory only. It is never written to the device's storage, never
  sent anywhere and never passed to Ask. Reloading or closing the page clears it; so does Clear (which asks once). Going to
  another page of the guide and coming back does not, so a calculator can be used half way through. A phone that puts the
  page to sleep may clear it too.
- **No identifiers.** There is no box for a name, a date of birth or a record number.
- **Nothing is written for the reader.** An empty box is left out. A normal examination line is written only for the
  system where Normal is tapped, and can then be edited; there is no button that fills a whole normal examination. A
  system heading added by "Plan by system" is printed only once it has a plan.
- **The boxes are quiet.** Each is marked so that the browser does not offer to remember what was typed and so that an
  online spelling service or a writing assistant in the browser is not sent it (so there are no red underlines). Copying
  puts the note on the device's clipboard, as copying from any page does.
- It is in the desktop app as well (it needs no internet), and not in the shared edition.

Whether details of a patient may be typed into a page outside the medical record, even one that keeps nothing, is for the
owner's institution to say. The note writer is a scratch pad, not a medical record: the note is to be read against the
chart before it is signed.

Version 8.42 adds the **chest tube lab**: one drain followed from the decision to place it to the day it comes out. It is
in the Lab under a new domain, "Pleura and chest drains", in the Procedures area after the chest tube page (which now
points to it), and in the pleura hub. Four patients are walked step by step: a pneumothorax on a COPD lung (ten steps), a
large malignant effusion on apixaban (six), a pneumothorax on a ventilator (six) and a traumatic hemothorax (four).
The stages are: choose the drain, place it (a drawing of the chest with three marked sites), connect the unit, read the
unit, suction or not, apply suction, transport, water seal, the clamp, trouble, and removal.

- A step is a **choice** or a **job on the unit**. Every option of a choice answers back: right, defensible (accepted, with
  the first choice named) or no (with the reason; the step stays open). A job is done on the drainage unit's own buttons:
  fill the water seal, connect the patient tube, clamp, attach or take off the suction tubing, the wall suction (off, low,
  medium, high) and the dial (−10, −15, −20, −30, −40). Each step ends on a take-away and the short names of its sources.
- **The unit** is drawn as a generic three-chamber drain with dry suction and a water seal: the dial and the float in its
  window, the water-seal scale with water that swings with the breath, the air-leak meter with columns 1 to 7 that bubble,
  and a four-column collection chamber. It carries no maker's name. Under it, a read-out says in words what it shows.
- **What the model teaches by doing.** Connecting a patient before the seal is filled, clamping a leaking lung (also for
  transport), and leaving the suction tubing on a wall outlet that is switched off each raise a warning. The float needs
  enough flow from the wall, and more for a large leak; once it shows, more wall suction does not pull harder than the
  dial. On a ventilator the swing reverses. A loose connector bubbles in all seven columns, steadily.
- **The unit on its own** is a second figure: set the leak, the breathing, the tube, the lung and a connector, and work
  the same buttons.
- Below the two figures the page has the three chambers, how to read the water seal, suction or water seal, the clamp,
  taking it out, a table of what the trials found, and sixteen sources.
- Nothing of a walk is kept: it lasts for the visit. The tally is of steps answered right the first time.

The unit's numbers are illustrative; the directions are right. The clinical statements follow the British Thoracic Society
statement and guideline, a maker's setup and troubleshooting guides for how such a unit is run, and the trials and reviews
listed on the page. They were read as extracts in January 2027, and six trials are quoted from the reviews that cite them
(the page says which). The owner reviews the clinical content.

Version 8.43 adds the **ACLS buddy**: one page for a code, with a toggle between four pathways (cardiac arrest,
tachycardia, bradycardia, after ROSC) that never stops the arrest clock. It is the first row of the home page, under the
search box; it is in the Lab under "Airway, sedation and procedures", and first in the heart group of the Procedures area.
It is built from the American Heart Association's 2025 guidelines in this guide's own words and layout. It is not a product
of the Association, and it copies neither its app nor its algorithm charts.

- **Cardiac arrest.** Start the clock with the first compression. A card says what the team is doing now. Three buttons
  record a rhythm check: Shock given, No shock, ROSC. Each of the first two starts two minutes of CPR with a count-down;
  at two minutes the card calls the rhythm check and the change of compressor. The card names the job of each cycle. After
  a shock: access, then epinephrine and the airway, then amiodarone or lidocaine, and so on in turn. After no shock:
  epinephrine and access, then the reversible causes, in turn. A rhythm that changes sides joins the other side.
- **The drugs.** One tap logs epinephrine 1 mg; its count and the time since the last dose run beside the count-down. It can
  be repeated from three minutes and is marked due at five. Amiodarone is offered as 300 mg, then 150 mg; lidocaine as
  1 to 1.5 mg/kg, then 0.5 to 0.75 mg/kg, in milligrams once a weight is entered. Access and the airway are logged the same
  way. A double tap counts once, and Undo takes back the last entry.
- **Sound.** Alerts (a buzz and tones at the rhythm check, and when epinephrine can be repeated) start on; a metronome at
  110 a minute can be switched on. The screen is asked to stay awake while compressions go on.
- **The record.** Every event, with its time into the arrest and its time on the clock, newest first. Copy gives it as plain
  text. End closes the code; Clear empties the record; both ask first. The record holds times and events and no name. It is
  kept on this device until it is cleared, so that a reload or a sleeping phone does not lose the clock.
- **Tachycardia.** Three questions (stable or not, narrow or wide, regular or not) lead to one card: cardioversion and its
  energy; vagal maneuvers and adenosine; rate control; procainamide or amiodarone by the numbers; what not to give.
- **Bradycardia.** One question (compromised or not), then atropine 1 mg with a counter to 3 mg and a three-minute wait,
  then pacing or an infusion of dopamine or epinephrine.
- **After ROSC.** Fourteen things to tick in four groups, with their targets: oxygen and carbon dioxide, blood pressure,
  the ECG and the catheter laboratory, temperature, the EEG, and when to judge the outlook.
- Under each pathway are folded lists: CPR quality, shock energy, the drugs, the airway, the reversible causes, the signs
  that the pulse is back, and what to think about when it is not working.
- The shared edition does not have it.

The doses, times and targets follow Part 9 (adult advanced life support) and Part 11 (post–cardiac arrest care) of the 2025
guidelines and the four adult algorithms. They were read as extracts in January 2027, not in full text. Three things are
this guide's own and not the guideline's: which job the card names in which cycle, the "due at five minutes" mark on
epinephrine, and the metronome's 110 a minute (the guideline gives 100 to 120). The owner reviews the clinical content.
It is a bedside aid and a study aid; the hospital's own policy and the team leader govern the code.

Version 8.44 adds three things to the ACLS buddy's arrest pathway.

- **The algorithm as a tree.** A drawing of the arrest algorithm: the rhythm check at the top, the shockable side on the
  left (shock and CPR with access; then epinephrine and the airway; then amiodarone or lidocaine and the causes, the last
  two in turn), the non-shockable side on the right (epinephrine, access and the airway; then the causes, in turn), and
  ROSC at the foot. The step the code is at is lit and carries the count-down; steps already passed are ticked, or counted
  when passed more than once. On a wide screen the tree stands beside the card; on a phone it is off until "Tree on" is
  tapped, and then sits under the card and the three rhythm buttons. The drawing, its words and its arrangement are this
  guide's own; it is not the Association's chart.
- **A to-do list.** Five things that are done once: oxygen and bag-mask ventilation, monitor and pads, IV or IO access,
  waveform capnography, an advanced airway. A tap and the item is gone and written in the record with its time; "Set
  aside" closes one that is not needed. The pads close by themselves once a rhythm has been read, and access once a drug
  has been given. An item left open is marked overdue (with the alert sound), and every rhythm-check card names what is
  still to do until it is dealt with. "Dealt with" lists what was closed and can put an item back.
- **Your own items.** Up to twelve short items of the reader's own (for example "family updated") can be added. They are
  kept on the device, join the list of every code, and are called from five minutes if still open.
- **The reversible causes as a list.** The ten causes, each with a line of where to look. A tap ticks one off; ticked
  causes are listed and can be put back; when all ten are ticked the list says so with the time, and "Check again" opens
  them once more. From four minutes the causes still open are named in the rhythm-check card with the rest.

Two things here are this guide's own and not the guideline's: the times from which an item counts as overdue (one minute
for oxygen and the pads, two for access, four for capnography, the airway and the causes, five for the reader's own
items), and the line of where to look under each cause, which is a prompt and not a treatment. The owner reviews both.

Version 8.45 adds the numbers and the words to the ACLS buddy's arrest pathway.

- **Shock energy.** The guideline gives no single number for a biphasic shock: it is the dose the defibrillator's maker
  recommends (for example 120 to 200 J), the maximum if that is not known, the same or higher for later shocks, and 360 J
  for a monophasic shock. The rhythm-check card and the tree show that range. A field, "Defibrillator energies, J", takes
  the energies the defibrillator in use is set for: one number, or a list such as 200, 300, 360. From then on the card,
  the Shock button, the tree and the words name the energy of the next shock, and the last number of the list stays for
  the shocks after it. Numbers outside 50 to 360 J are not taken, and a list is used in rising order. The energies are
  kept on the device; the record does not state an energy, because the page does not know what was delivered.
- **Doses.** The drug buttons carry dose and route (epinephrine 1 mg IV or IO; amiodarone 300 mg, then 150 mg, as an IV or
  IO bolus; lidocaine 1 to 1.5 mg/kg, then 0.5 to 0.75 mg/kg, in milligrams once a weight is entered). The tree's
  antiarrhythmic step shows the dose that is next.
- **What to say.** Under the rhythm buttons, suggested words for the team leader at that moment. Before the start: who
  leads, the five jobs (compressions, airway, monitor and defibrillator, access and drugs, timer and recorder), room for
  the team, orders repeated back and reported done. At a rhythm check: the words for a shock, with the energy, and for no
  shock; the new compressor; and a recap made from the record (minutes, shocks, epinephrine and when, antiarrhythmics,
  access, airway). During CPR: the order for that cycle with its dose and route, and when the next epinephrine can be
  given. Thirty seconds before a rhythm check the next compressor is called, with the alert sound. From twenty minutes
  the rhythm check adds a question for the room before any decision to stop. At ROSC: the time for the recorder and the
  first orders. The strip can be folded away, and stays folded.
- **Clear** now empties the weight as well: the next patient is someone else. The energies stay, as they are the
  defibrillator's.

The words are this guide's own suggestions. They follow the team teaching that goes with the guideline (a named leader,
named jobs, closed-loop orders, a summary said aloud), and one of them, compressing while the defibrillator charges, is
the long-taught method rather than a sentence read in the 2025 text. The owner reviews them.

Version 8.46 changes the spelling of the whole guide to American: hemoglobin, edema, esophagus, hypoxemia, anesthesia,
center, liter, color, tumor, labeled, randomized, analyze, and so on, in every page, label, calculator, report phrase
and search word. A few words changed with it because the American word is a different one: operating room (for
theatre), epinephrine (for the few places that said adrenaline), acetaminophen, flashlight, cart, percent.

- The titles of papers and the names of journals in the references are left exactly as published ("Br J Anaesth",
  "Randomised trial of ..."), as are proper names.
- The glossary still recognizes the British spelling of a term, so a search for "oesophageal pressure" finds it.
- Nothing else changed: no number, dose or rule was touched, and the page addresses are the same.
