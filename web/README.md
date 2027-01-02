# PulmCrit Daddy — web source

The app is one self-contained HTML page (`vendor/three.min.js`, three.js r147 under the MIT license, is inlined for the 3D airway model in Learn). `src/` holds the engine (four parts plus the generated phrase catalog), the
interface, the glossary, the Learn text (`education.js` for the PFT area, `anatomy.js` for the anatomy and bronchoscopy area with the bronchial tree, its 3D skeleton, the nodal stations and the segment table behind `ui_4b_anatomy.js` and `ui_4c_tree3d.js`, `ecg.js` for the conduction model and its scenarios behind `ui_4d_ecg.js`, `nodules.js` for the nodule guidelines, the probability models and the advisor behind `ui_4e_nodules.js`) and the worked examples; `build.js` assembles `dist/PulmCritDaddy_standalone.html`
and `build_desktop.js` copies it to `../app/index.html`, which GitHub Pages serves and the desktop app loads.

```
node build_catalog.js   # catalog/pft_phrases.json -> src/engine_1a_catalog.js (run after changing the catalog)
node build.js           # dist/engine.js, dist/ui.js, dist/PulmCritDaddy_standalone.html
node build_desktop.js   # ../app/index.html
node tests/engine.test.js && node tests/catalog.test.js      # engine rules, handoff fixtures
node tests/physio.test.js; node tests/vent.test.js; node tests/ecmo.test.js; node tests/ecmo2.test.js; node tests/drips.test.js; node tests/echo.test.js; node tests/monitor.test.js; node tests/real.test.js   # the Learn models (hemo.test.js needs physio.js required first)
node tests/e2e6.js; node tests/e2e7.js; node tests/e2e2.js; node tests/e2e3.js; node tests/e2e4.js; node tests/e2e_fuzz.js   # browser (Playwright)
```

## How the interpretation is built

1. **Measurement states first.** Every index is read with its documented reliability (separate FEV1/FVC grades,
   documented limitations, per-domain quality) and classified against its own reference: LLN at z = −1.645, ULN at
   +1.645, three-level impairment grade (mild −1.645 to −2.5, moderate below −2.5 to −4.0, severe below −4.0) applied
   to FEV1, FVC and DLCO. Unknown never becomes normal; an invalid component drives no pattern.
2. **Patterns from reliable states only** (`src/engine_2_facts.js`): obstruction, obstruction with preserved FEV1,
   low FVC with restriction unconfirmed, nonspecific (needs a normal TLC), restriction (TLC), simple/complex/mixed,
   air trapping vs hyperinflation vs large lungs, DLCO with VA/KCO and the hemoglobin basis, muscle, posture,
   challenge states (positive / negative / incomplete / indeterminate / diluent response), FeNO, serial comparability.
3. **The findings map `F`** uses the exact fact keys of the phrase catalog; the catalog is matched by strict equality.
4. **Sections** report facts at the chosen level (concise / standard / detailed) in the reading physician's voice
   (`valuesLine`, `findingSentences`, `metricBlock` in `engine_3_sections.js`): the numbers line first, then one
   sentence that groups the indices by state with the defining index leading when abnormal ("FEV1/FVC is reduced,
   with a moderately reduced FEV1 and a normal FVC"); invalid indices keep their own sentence; the detailed level
   appends the catalog's caveats. Prior studies are compared inside their own section (`priorLines`, `serialVerdict`)
   with the percent change and a significance verdict; `priorImpression` writes the serial sentences of the
   interpretation. The interpretation is a paragraph, not a numbered list.
   At the minimal wording level (`engine_3b_minimal.js`, the interface's default) the spirometry, lung-volume, DLCO
   and 6MWT sections are rewritten as one or two sentences each without the numbers line, the bronchodilator verdict
   and the change since the prior study are folded into the section of their index, and there is no past-testing or
   quality section; `minimalImpression` writes the one- or two-sentence interpretation.
5. **The Interpretation** is one synthesis: ventilatory pattern, lung volumes and gas transfer in one statement, then
   the gas-transfer mechanism, bronchodilator response, adjunct tests, serial change, and what would clarify the picture.
   Review-only wording (disease context, differentials, follow-up) is offered as *suggested additions* and included
   only when tapped.
6. **Differentials and additional studies** (`engine_1c_differentials.js`): each verified finding has a group with
   the physiologic causes that produce it and the studies that sort them out. Groups are offered on the Report step
   and stored by id in `state.review` (`dx.<group>.<item>`, `study.<id>`); tapped differentials become one
   Interpretation sentence per finding, tapped studies one deduplicated "Additional studies to consider" line. A
   generic catalog phrase that says the same thing (for example `followup.hb` once `study.hb` is chosen) is withheld
   so nothing is stated twice.

The 6MWT facts include the Enright & Sherrill 1998 predicted distance (`enrightSherrill` in `engine_2_facts.js`,
the MDCalc calculator): used when no predicted value was reported, LLN derived when the reported equation is Enright &
Sherrill, never overriding a reported value; `six.predUse`, `six.llnUse`, `six.predSrc` and `six.llnSrc` say which.

Interface notes (`src/ui_1_core.js`): spirometry, lung volumes and DLCO are the default tests (`pft.defaults.v1`,
editable from the "Additional studies" list); the value boxes of a grid section are hidden until "Bronchodilator",
"Prior study" or "Values" is on, when `compareTable` draws one table per section (this study's z / value / % predicted,
the post-bronchodilator value and change, one column per prior study with the date in its header); `revealField` opens
that table when a prompt asks for a number. The anatomy area (`src/ui_4b_anatomy.js`, data in `src/anatomy.js`):
`LANDMARKS` lists the structures around each airway level by clock position (anterior 12, patient's right 3; the
trachea has `trachea_upper` and `trachea`) and `landRing` draws them around the scope view, growing the picture to fit
every label; `MEDIASTINUM` lists the vessels (tubes through points), blobs and stations around the tree for the 3D mediastinum view
and `NEXT_BRANCH` names the next carina for the depth readout; `SONO` describes the EBUS picture of each reachable
station and `sonoFig` draws it; `picsBlock` keeps the
user's own photos per view or station in `localStorage` (`pft.anat.pics.v1`, scaled to about 900 px) — nothing is
uploaded and no published atlas image is bundled. The 3D module (`src/ui_4c_tree3d.js`) maps the model frame (x toward
the patient's left, y anterior, z superior) to the scene as (x, z, y) — a right-handed mapping; negating an axis would
mirror the anatomy — and keeps the scope's depth along the current airway (`T3.depth`, millimeters; `t3Move`,
`t3Enter`, `t3DepthText`), held a centimeter back from any carina so both openings stay in view.

The ECG lab (`src/ecg.js`, testable in node): `normalSegments()` lists the atrial and ventricular regions with their
activation time, duration, mean wavefront direction (x left, y inferior, z anterior) and weight; a scenario's
`apply(S, degree, R)` delays, slows, redirects or adds regions and sets the PR; `sequence()` returns the adjusted
regions with the QRS duration and the frontal axis; `beats()` lays the P and QRS onsets over the strip (Wenckebach,
Mobitz II and complete block live here); `voltageAt(lead, seq, beats, t)` sums the regions' dipoles projected onto
the lead, with repolarization concordant for muscle activated on time and discordant for muscle activated late;
`stateAt()` tells the drawing which regions and paths are active. `ui_4d_ecg.js` draws the paper (25 mm/s,
10 mm/mV), the heart with its paths and block marks, the vector dial and the player.

The scope simulator (`src/ui_4c_tree3d.js`, inside mode): `t3MedParts()` builds the mediastinal geometries once for the
mediastinum view and for the see-through overlay (`t3Overlay`: opacity by distance from the scope tip to each part's
sample points, labels as sprites); `t3Advance` drives along the airway and, at a carina, into the opening the scope is
aimed at (`t3AimedKid`: within 0.6 rad of an opening, but a look within 0.12 rad of the axis bumps into the keel);
`t3Pad` is the steering pad, `t3ViewLabels` projects the openings' names onto the picture; keys W/S or ↑/↓ drive,
← →/A D and Q E aim, R F roll when "Keep anterior up" is off, 1–9 pick an opening, Backspace backs out, Home restarts.
The simulator now sits beside the tree map in the navigator (`simFig`, its own renderer and canvas `an-3d-scope`;
`t3Frame` draws both canvases in one loop) with the atlas ring folded beneath it; `mapTip` moves the scope-tip dot along
the current airway of the map without redrawing the page. `ebusPop(stationId)` (`src/ui_4b_anatomy.js`) is the EBUS
card: `SONO[station]` gives the poster layout (`near` positions L/R/D/DL/DR/DDL/DDR/SL/SR, `views` for 11Rs/11Ri, `at`
the ring it is sampled from, `pearls`), `sonoFig` draws it (gray scale, `sonoDoppler` toggles the color), `probeRing`
draws the small ring with the probe dot from `LANDMARKS`; `closeEbus` closes it (Escape, the backdrop, the button).
`t3ExportSTL` runs marching cubes over the capsule union at 1 mm with the surface at |d| − 1.5 (a hollow wall) and
writes a binary STL in the model frame. The CT lab (`src/ui_4f_ct.js`): `ctDraw` paints one axial section in
Hounsfield units at `CT.z` (mm from the carina, +up) through `ctGray` (the window), from `ctBody` (the chest wall
ellipse by level), `ctLungF` (the lung ellipsoids), `ctLungDots` (seeded vessel spheres), the `MEDIASTINUM` vessels
and blobs (`ctTube` samples each tube and draws a disc where the slice cuts it), the `TREE3D` airways (true cylinder
sections), the nodes, and the bones (ribs sloping through the slice, sternum, clavicles, scapulae, the vertebra and
its disc spaces); every structure registers a hit ellipse in `CT.shapes` (with `med`, `station` or `tree` ids for
the 3D highlight and the EBUS card) and `ctLabels` prints the margins with leader lines (`names`) or numbered markers
(`numbers`, below 430 px, with the picture zoomed); `ctSetZ` moves the slider, the plane on the mediastinum model
(`T3.ctZ`) and the quiz. The foundations (`src/physio.js`, testable in node): the topics of the anatomy → physiology →
bronchoscopy area in course order (`groups`), `LEVELS` (the airway wall level by level), `p50`/`sat`/`o2content`
(a Severinghaus-style dissociation curve with the P50 moved by pH, temperature, PCO2 and 2,3-DPG), `pao2`/`aaNormal`.
The heart–lung model (`src/heartlung.js`, testable in node): `ptpOf` (the lung's static curve, V = 100·(1 − e^(−Ptp/τ)),
τ = 11.6/compliance), `cwPpl` (the passive chest wall, zero at 60% VC), `rsPaw` (Rahn: their sum), `frcOf` (the
crossing), `breath` (a half-sine inspiration and an exponential expiration cut by the next breath — the end-expiratory
volume above FRC is dynamic hyperinflation and its pressure auto-PEEP; the pleural pressure follows the lung curve
minus the resistive pressure on a spontaneous breath, with post-inspiratory braking on expiration, and the chest wall
curve on a passive ventilator breath; elastic and resistive work from the areas), `circ` (venous return from the mean
systemic pressure to the collapse plateau, a cardiac function curve starting at the pleural pressure with its slope set
by the pulmonary vascular tone and the lung volume's distance from FRC, the operating point by bisection) and `run`
(the whole cycle); `PRESETS` are the clinical scenes. `ui_4g_physio.js` draws the syllabus, the ladder (`ladderFig`),
the breath cycle, the spirogram, the A–a calculator, the dissociation-curve lab (`odcLab`) and the heart–lung lab
(`hlLab`: the Campbell and Guyton SVGs redrawn each animation frame from `HLS.run`). Mechanical ventilation
(`src/vent.js`, testable in node): `SETTINGS` (the glossary), `MODES` (trigger/target/cycle), `WAVES` and `wave(id)`
(pressure, flow and volume traces from the equation of motion for each pattern, with a schedule of breath starts so that
double triggering stacks), `CASES` (each with the patient's mechanics and gas-exchange parameters, the triage options with
verdicts, the starting NIV and ventilator settings, and the targets with advice — a fifth element scopes a target to the
ventilator or to any supported mode), `mech` (pressures, auto-PEEP, delivered volume for pressure-driven breaths), `gas`
(a fixed-point iteration of the patient's drive, the delivered breaths, dead space, PaCO2, pH with the bicarbonate now or
after a day, oxygenation from a recruitable shunt plus a V/Q admixture, the venous gas, the circulation under PEEP),
`acidBase` (the reading in words), `grade`/`verdict`, `traces(p, s, out)` (one cycle of pressure, flow, volume and muscle
pressure for the screen, from the equation of motion with the model's rate, auto-PEEP and effort) and `pvCurve(p)` (the
respiratory system's sigmoid static curve with the compliance as its mid-slope and inflections near 8 and 28 cm H2O).
`ui_4h_vent.js` draws the mode matrix, the glossary, the waveform viewer and the simulator (`VS` holds the case, the plan,
the settings, the patient overrides `pOver` from the sliders, the model output and the chart; `vsRefresh` recomputes the
gases, the tiles, the lungs and the P–V panel on any change without rebuilding the inputs; `vsDrawScreen` paints the
canvas each animation frame at the displayed size — the cycle repeated across an 8 s window behind a sweeping cursor —
and `vsAnimateLungs` scales the lung pair about the apices by the volume above FRC and drops the diaphragm with it; the
frame loop stops when the screen leaves the document). ECMO (`src/ecmo.js`, testable in node, loads after physio.js): the topics and groups, `CONFIGS`,
`DRAIN`/`RETURN` (cannula capacities), `pump(p, s)` (the flow a speed earns against the drainage, suck-down and chatter,
the three pressures and ΔP), `membrane(p, s, preO2, preCO2)` (post-membrane PO2 and PCO2 from the FdO2, the sweep-to-flow
ratio and the membrane's condition, with a transfer cap), `runVV` (recirculation, the effective-flow mix into the
pulmonary artery, the native lung's shunt, a Fick iteration for the venous content, a CO2 balance between the membrane
and the native alveolar ventilation), `runVA` (native ejection against the afterload of the circuit's pressure, MAP from
the SVR, LVEDP and distension, a branch-by-branch mixing zone along the aorta so each territory has its own gas, limb
risk), `alarms`, `PRESETS`/`preset(id)` and `SCENARIOS`. `ui_4i_ecmo.js` draws the circuit on a patient (`ecSvg`: blood
colored by saturation, CSS-animated flow and impeller, chatter, clots, the mixing zone, the devices), the configurations
gallery, the lab (`ECS` state; `ecRefresh` redraws the drawing, the console and the gas panels on any change) and the
scenarios (`ECS.answers`). `extras/build_ecmo_anki.py` writes the Anki deck straight into the collection.anki2 schema;
`extras/build_ecmo_reference.js` renders chosen blocks of `ecmo.js` to a PDF with Playwright. `LABCASES` in `ecmo.js` are
the guided lab scenarios: each has a starting patient and circuit (`p`, `s` over `PATIENT`/`SETTINGS`), the presentation,
a `look` line, `steps` of four options `[id, label, verdict, reason, do(p, s)]` where `do` mutates the lab state, and a
closing line; `ecGuide()` in `ui_4i_ecmo.js` renders them above the lab grid (`ECS.guide` holds the case, the step, the
moves taken with their before/after tables, a snapshot to undo a non-best move, and the per-case results). Hemodynamics
(`src/hemo.js`, testable in node after physio.js): `PATIENT` (Pms, venous resistance, each ventricle's contractility and
stiffness, SVR, PVR, MR/TR grades, pericardial pressure, constriction, Hb, VO2, SaO2, BSA, ventilation and PEEP, the
devices), `run(p)` (an outer bisection on RAP so that venous return (Pms − RAP)/Rv equals what the right heart and a
circuit carry, an inner bisection on LVEDP so that the left heart passes what the right heart sends, and inside `loop`
a bisection on MAP against the SVR and on PA systolic against the pulmonary compliance; the ventricles use an
exponential EDPVR and a linear ESPVR with Ees, dilating as they fail; the pericardium subtracts from the transmural
filling pressure; MR's regurgitant fraction grows with the pressure the ventricle ejects against; PEEP is read in part
by the catheter and taken in part from the venous return; Fick for the SvO2) returning pressures, flows, SVR/PVR, TPG,
DPG, PAPi, CPO, the ratios, the echo surrogates (TAPSE, RV:LV, TAPSE/PASP, LVOT VTI, Ea/Ees), `flags`, `signature`
(the shock type), `forrester` and the PH class; `trace(o, pos, t)` synthesizes the ECG, RA, RV, PA, wedge and arterial
waveforms for a phase of the cycle (a, c, v waves, x and y descents, lost y in tamponade, dip-and-plateau in
constriction, big v waves in MR/TR, IABP augmentation) and `breath(p, phase)` the respiratory swing; `INTERVENTIONS`
(`[id, label, fn, note]`) and `apply(p, id)`; `PRESETS`/`preset(id)`; `SCENARIOS` (preset, story, the diagnosis
question and the first-move question with verdicts). `ui_4j_hemo.js`: `hmHeartSvg` (the heart with the catheter path
dashed to the selected port, pressure tags, the devices, chambers scaled by their volumes), `hmDrawMonitor` (a canvas
sweep of the ECG and the selected port with the breath, pulsus paradoxus on the arterial trace in tamponade),
`hmControls`/`hmNumbers`, `hemoSwanFig` (the static catheter page with four labeled traces), `hemoLabFig` (`HMS`
state; `hmRefresh` redraws the heart, the monitor and the numbers) and `hemoCasesFig` (`HMS.cases`). ICU infusions
(`src/drips.js`, standalone, testable in node): `DRUGS` (id, name, cls, rec, unit, wb, conc [[label, units/mL]],
dose {start, step, interval, usual, max, ceiling, bolus}, onset, ind, mon, contra, limits, trials [[name, year,
message]]), `CLASSES`, `drug(id)`, `rateFor(dose, unit, kg, concPerMl)` / `doseFor(rate, …)` / `unitInfo(unit)`,
`nee(doses)` (the norepinephrine-equivalent dose), `SCENARIOS`; `ui_4l_drips.js`: `dripRefFig(cls)` (expandable cards;
`DRS.open`), `dripCalcFig` (`DRS.calc`: drug, bag, custom concentration, weight, dose ↔ rate, the pump, the ladder;
`DRS.vis` for the NEE panel) and `dripCasesFig` (`DRS.cases`). Echo (`src/echo.js`, standalone, testable in node):
`build(pathologyId | overrides)` makes the model (the heart frame a/n1/n2 from an apex and a base in body coordinates
x = left, y = depth, z = superior; the LV as cavity + epicardial ellipsoids with an annulus; the RV as an in-plane-rotated
ellipsoid minus the LV epicardium — a crescent from the outflow to the inflow; the atria; funnel-shaped mitral and
tricuspid leaflets that open with the cycle; the aortic root with its three cusps, the ascending aorta, arch and
descending aorta as a tube path; the pulmonary artery, IVC with a hepatic vein, SVC; the pericardium as a band around
the epicardial union, with an effusion; a liver ellipsoid with a diaphragm band; a curved chest wall `skinY(x)`);
`classify(m, x, y, z, t)` returns the structure at a point for a phase of the cycle (`cycle(t)`); `probe(params)` turns
{win, dx, dz, rot, tilt, rock} into a position and a beam/lateral/normal frame (rot about the beam from a tangent basis
toward the patient's left, tilt about the lateral axis, rock about the plane normal); `sector(W, H, depth)` caches the
per-pixel polar grid; `render(params, W, H, t)` paints intensities with hashed speckle and depth attenuation into typed
arrays and returns the ids; `regions(res, W, H)` gives each structure's pixel count and centroid; `VIEWS` holds the
eleven canonical probe parameters with tolerances and the teaching text; `score(params, viewId)` returns a 0–100
closeness with movement hints. `ui_4k_echo.js`: `ehPaint` (upscales a render into a canvas, draws labels at centroids
and an outline around one structure), `ehTorso` (the chest with the windows, the probe and its marker), `echoAtlasFig`
(a card per view with a render, the torso, the text and an own-image slot in localStorage `pcd.echo.own.<view>`),
`echoLabFig` (`EHS` state; a frame loop at ~10 fps while beating; `ehRefresh` redraws the torso and the score) and
`echoQuizFig` (`EHQ`: a random view ± a few degrees, a random heart, three questions). v8.2: `src/echo_real.js` is
generated (scratch script `echo_build.py`) from the SlicerHeart "Mitral" 4-D volume — nine phases (v8.3: at the
acquisition's full 224 × 176 × 208 resolution, each a WebP mosaic of its 208 depth slices; v8.2 stored them
downsampled 1.5× as JPEG), with the volume dimensions, spacing, apex position, period and `views`
(plane parameters φ/τ for the long axes, a depth `c` for the C-plane short axes, labels in plane millimeters);
`ui_4k_echo.js` decodes the mosaics into `Uint8Array` volumes (`ehrLoad`), reslices any plane with trilinear
sampling and phase blending (`ehrPlane`), paints it with labels and chrome (`ehrPaint`), runs a loop with play/scrub
(`ehrLoop`; v8.3: planes are sampled at 300 × 360 (C-planes 260²), `ehrEnhance` applies an unsharp mask, a noise
floor, gain and gamma through a cached LUT, toggled by `EHR.sharpen` / `[data-ehr-sharp]`, and `ehrPlane` returns
the pyramid mask as `out.mask`), adds a real slot to the atlas cards (`ehrAtlasSlot`, `EHR_MAP` from model view ids to
real view ids) and the real lab (`echoRealLabFig`, state `EHRL`, scoring `ehrScore`). v8.3, the heart in 3-D:
`PFT_ECHO.fields(model, t, opts)` writes the same geometry as `classify()` as implicit fields (negative inside), one
part per structure (`lv` wall with papillary muscles, `rv` free wall, `la`, `ra`, `ao` with the descending aorta,
`pa`, `cavae` with the hepatic vein and SVC, `eff` when there is an effusion, the static `liver`), each with its
bounding box, plus the three valve rings (`mv`, `tv`, `av`: center, axis, radius, opening); thin walls are thickened
to `opts.minWall` (0.42 cm) so a mesh can hold them, and nothing is inside the chest wall. `ui_4o_heart3d.js`:
`h3March` (marching cubes with shared edge vertices → an indexed `BufferGeometry` in scene coordinates, x right, y up,
z toward the viewer = body x, z, −y), `h3Build` (a phase cache per heart, `H3.K` = 12 phases built in the background
coarse-first, `H3.cell` 0.24 cm), `h3Create` (renderer with stencil, lights, the chest sheet and orientation labels,
the probe with its marker, the beam outline, the picture plane as a `CanvasTexture` rebuilt when its size changes),
`h3SetModel`, `h3SetProbe(inst, params, animate, aim)` (the plane from `PFT_ECHO.probe`; the canvas rectangle maps
linearly onto the plane: pixel (i, j) ↔ P + ((j − 6)/scale)·d + ((i − W/2)/scale)·l), `h3SetPlaneSpec` (a plane given
directly: P, d, l, rect, fan or a square), `h3SetImage(inst, gray, W, H, mask)`, `h3Aim` (camera on the +n side with
up = −d when "Screen up", else the anterior side head-up), `h3Place` (the cut: a clipping plane that removes the half
on the camera's side with hysteresis; stencil caps `h3StencilGroup`/`h3Cap` paint the cut faces of the solid parts;
ghost mode when the cut is off), `h3Frame` (phase = nearest built, tweens for the plane and the aim, own picture at ~9
fps when `ownImage`), `heart3dPanel(opts)` (the figure; `.inst` on the element). Hooks: the atlas (`EHS.atlas3d`,
`ehAtlasShow`, `ehAtlasWatch` with an IntersectionObserver band in the middle of the viewport, `[data-h3-atlas]`
`[data-h3-current]` `[data-eh-3d]`), the lab (`EHS.inst3d`; `ehRenderLive` hands over `res.img` + the sector mask
and the phase as `inst.extT`; `ehRefresh` sets the probe), the real lab (`EHRL.inst3d`; `ehrSync3d` maps φ → the
model's marker angle through the shared views (0→0, 100→60, 135→120, 180→180) and τ by the A5C pair; `ehrLoop`'s
`onFrame`). Selectors `[data-h3] [data-h3-title] [data-h3-status] [data-h3-opt=screen|cut|image|beating|labels|spin]
[data-eh-3d] [data-ehr-3d]`. The own-image slot (`ehOwnSlot`) now takes stills and clips (GIF, MP4, WebM ≤ 14 MB)
with a credit, stored through the logbook's IndexedDB helpers under `atlas:<view>` (legacy localStorage still read),
and links to The POCUS Atlas (`[data-eh-file] [data-eh-credit] [data-eh-creditline] [data-eh-clear] [data-eh-atlaslink]`).

v8.4, the conduction bench: `src/conduction.js` (`PFT_COND`, node-testable; `tests/cond.test.js`) holds the general
model — `REGIONS` (seven ventricular walls with a center, a Purkinje direction, delivery time, duration, weight and the
path that delivers them: `TREE`), `ATRIA`, directed spread `EDGES` (`muscle` crossings and the left `network` between
the fascicle territories, with `SPREAD` factors for duration, magnitude and how much of the wavefront follows the
spread direction), `INJ` (the ST vector of each wall), `FOCI`, `AP_SITES`; `defaults()` (every dial), `preset(id)`
(29 presets as settings), `activate(cfg, origin)` (Purkinje delivery through the open elements with `ELEMENT_DELAY`
60 ms per fully delayed element, blocked at ≥ 0.95; then relaxation over the edges, each region keeping its earliest
route; the accessory pathway's `pre` region; the result in the shape ecg.js uses — `S.vent/atria` with t0, dur, dir,
mag, via, from, late, isch, injury, mass — plus qrs, axis, pr, pre), `dipole(S, t, cfg, parts)` (activation, the ST
plateau from injury/ischemia, the T with lateness, ischemia and strain), `strip(cfg, secs)` (the beats: sinus / AF /
flutter / arrest, the AV modes, PVCs with a compensatory pause, pacing and VT taking over, escapes with overdrive
suppression; each beat carries its own `seq`), `voltageAt(lead, st, T, parts)`, `stateAt(st, T)`, `measureLead` (Q
by first deflection or a deep early negativity with a small R, R, S, terminal 40 ms, ST at J+60, T peak),
`interpret(st)` (the reading lines and the per-lead measurements) and `elementStates(cfg)`. `ui_4q_conduct.js`:
`CDS` state, `cdPanel(sel)` (the dials of the selected element; `[data-cd-panel=id] [data-cd-row=…]
[data-cd-samode] [data-cd-avmode] [data-cd-focusmode] [data-cd-ap]`), `cdHeart` (the ECG lab's `heartFig` made
clickable: `[data-cd-pick=element]`, with `.blocked .delayed .picked .infarct .injured .isch` states), `cdParts(st,
lead)` (the stacked contributions, `[data-cd-part=id] [data-cd-sum=lead]`), `cdReading`, `cdReads`, `cdRefresh`
(rAF-throttled recompute; `cdApply` swaps the paper, dial, reads, parts and reading in place), `conductionLab()`
(`[data-condlab] [data-cd-presetsel] [data-cd-el] [data-cd-lead] [data-cd-reset] [data-cd-note] [data-cd-line=…]`).
`ecgPaper(seq, bts, vfn)` and `ecgFrame` (`view.stateAt`, `view.vecAt`, `view.keepAv`) took optional callbacks so the
ECG lab's paper, dial and animation serve both labs. The ECG Learn area merges `PFT_ECG` and `PFT_COND` topics.

v8.4, drips on the circuit: `ecmo.js` `DRIPS` (ten agents: dose range, step, receptors and `fx` as `[Emax, ED50,
Hill]` per effect — `svr`, `dil`, `contr`, `hr`, `ven`, `pvr` — plus lactate, arrhythmia and NEE weights),
`vasoactive(drugs)` (the combined multipliers: constrictors multiply the SVR, dilators divide it; inotropy saturates
through tanh; chronotropy adds; NEE = norepinephrine-equivalent), `applyDrugs(p, s)` (the patient the circuit sees:
svr, contr ≤ 1.3, hr, cvp, pvr, and on VV the native output `coEff` = co × rate × contractility × afterload × an RV
factor against the PVR). `runVV`/`runVA` take the raw patient and apply the drips first; outputs gain `hr`, `map`
(VV too), `svr`, `pvr`, `cvp`, `coSet`, `fx`. `PATIENT` has `hr` 95 and `pvr` 1; VV presets start at `svr` 11; settings
carry `drugs: {}`; six presets with drips; `alarms` read the heart rate, the arrhythmia risk, the VV MAP and the NEE.
`ui_4i_ecmo.js`: `ecDripSlider`, `ecDoseFmt`, `ecDripReadout` (`[data-ec-drips] [data-ec-drip=id] [data-ec-dose=id]
[data-ec-dripread] [data-ec-dripsoff]`), patient sliders `hr`, `pvr` (VV) and `svr` in both modes, MAP and HR tiles,
MAP / heart rate / cardiac output / CVP cells on the VV patient panel.

v8.4, the home: `HOME_SECTIONS` (clinic, bronch, icu, probe, record; `[data-home-section=id]`), `homeProgress`
(`[data-home-progress] [data-home-prog=bank|log|nbe]` — the logbook counters through `ELOG.counters(elLoad())`),
tiles `interpret`, `bank`, `log`, `boards` (`[data-home-tile=…]`), single-tile sections get `.home-grid.one`. `src/ct_real.js` is generated (`ct_build.py`) from
the 3D Slicer CT-chest and CTA-cardio NRRDs: HU encoded piecewise into 8 bits (−1000…−200 → 0…60, −200…300 →
60…235, 300…1500 → 235…255), each slice a JPEG data URL with its level from the carina and hand-placed labels
`[name, x, y, r]` in picture pixels; `ui_4f_ct.js` decodes a slice into gray values once (`crPixels`), windows it
through a 256-entry LUT per draw (`crLut`, `crDecode`), draws leader-line labels in side margins or numbers on
narrow screens, and runs the quiz (`CR` state; selectors `[data-ctreal] [data-cr-series] [data-cr-win] [data-cr-z]
[data-cr-preset] [data-cr-item] [data-cr-hover] [data-crq-start]`). The logbook logic lives in `src/echo.js` as
`PFT_ECHO.LOG` (`derive`, `qualifies`, `counters`, `csv`, `candidateCsv`, `packetHtml`, `merge`, `search`, `blank`,
`CERT`), tested in node; `ui_4n_echolog.js` keeps records in localStorage `pcd.echolog.v1` and images in IndexedDB
`pcd-echolog` (store `images`, localStorage fallback `pcd.echolog.img.v1`), state `ELS`, selectors `[data-echolog]
[data-el-tab] [data-el-form] [data-el=…] [data-el-m=…] [data-el-der=…] [data-el-qual] [data-el-save] [data-el-table]
[data-el-row] [data-el-open] [data-el-edit] [data-el-delete] [data-el-restore] [data-el-count] [data-el-csv]
[data-el-nbe] [data-el-packet] [data-el-backup]`. Bedside monitoring (`src/monitor.js`, standalone, testable in
node): thirteen topics in four groups; the models — `artTrue` (a radial waveform from SBP/DBP/HR with a PPV
modulation), `artMeasured` (a second-order oscillator with natural frequency `fn` and damping `zeta`, semi-implicit
Euler at 1 ms, an optional fast flush to 300 mmHg), `artStats`, `ART_FAULTS`, `artVerdict`, `flushAnalysis`; `capno`
with `CAPNO_SHAPES` (twelve patterns); `cvp` with `CVP_SHAPES` and `ecgAt`; `icp`, `icpTrend` with `ICP_SHAPES`;
and the pulse-contour screen (`PC_SCENARIOS`, `pcModel` — a Starling curve, an SVV that depends on the tidal volume
and the rhythm, a device bias after a tone change — `pcTest` for PLR/bolus/tidal-volume challenge, `pcValidity`).
`ui_4m_monitor.js`: `monTrace` (a sweeping monitor trace from value functions), the five labs (`monArtFig`,
`monCapnoFig`, `monCvpFig`, `monIcpFig`, `monScreenFig`; state `MNS`; selectors `[data-monart] [data-ma-fault]
[data-ma-flush] [data-ma-reveal] [data-ma-verdict] [data-ma-quiz] [data-ma-ans] [data-moncapno] [data-mc-shape]
[data-mc-quiz] [data-mc-opt] [data-moncvp] [data-mv-shape] [data-mv-vent] [data-monicp] [data-mi-shape] [data-mi-map]
[data-monscreen] [data-ms-case] [data-ms-test] [data-ms-result] [data-ms-opt] [data-ms-verdict] [data-ms-tile]
[data-ms-cond]`). The nodule module (`src/nodules.js`, testable in node): `mayo`, `va`, `brock` are the published equations; `vdt` the
doubling time; `fleischner(q)` and `lungRads(q)` return the guideline's step for a nodule described by setting, type,
mean diameter, solid component, status (baseline / new / growing / stable), multiplicity and patient risk.

`catalog/` holds the handoff package: the phrase catalog (source of truth), its schema, the rules specification, the
human-readable reference and the test vectors. `PFT_Rules_and_Integration.txt` is the rule specification the engine
implements; the decisions that go beyond it are documented in comments where they are made (restriction severity by
TLC z-score is the Annals ATS 2025 convention and is named as such in the report; an FRC above its ULN is accepted as
an elevated resting volume alongside FRC/TLC).

v8.5, the echo revisions: `ehrSize` samples a square grid (160 × 160 mm sector, 150 mm C-plane) at the canvas's
device pixels (320–560), `ehrPlane` takes the nearest acquired frame when the volume is dense (≥ 12 phases) and
honors `view.zoom` through `ehrWindow` (a true re-sampling of a 2× window); `ehrPaint` runs `ehrTgc` (depth-gain
normalization, 0.8–1.35), `ehrSmooth` (3 × 3 bilateral), `ehrEnhance` (unsharp passes; `EHR.gain`, `EHR.dr`), 25 %
persistence keyed by loop (`opts.key`, off when still), `ehrMap` (clinical S-curve / linear / sepia), then the chrome
(sector outline, cm ticks, readout, title) and a 22 px phase bar (`opts.frame`, `opts.fr`); `.ehr-canvas` has
`aspect-ratio: auto`. `ehrLoop` adds click-to-zoom (`st.zoom`, `wrap.ehr.frame()`) and a folded display row
(`[data-ehr-more] [data-ehr-moretoggle] [data-ehr-gain] [data-ehr-dr] [data-ehr-map] [data-ehr-smooth]
[data-ehr-tgc] [data-ehr-persist]`). The real lab: `ehrMoves` / `ehrMoveView` / `ehrMovesRender` paint the
"turn the probe" strip (`[data-ehr-moves] .ehr-move[data-ehr-move=phi-|phi+|tau-|tau+|c-|c+|mode]`, 112 px
reslices at the loop's frame), `ehrLabRefresh` hides the slider rows that do not apply (`[data-ehr-row]`), the
sliders carry `.ehr-ends`, and `.ehr-grid3` lays out loop | 3-D | controls at ≥ 1180 px (3-D under the controls at
820–1180). `echo_real.js` carries 18 phases.

v8.5, where the leads go: `src/leads.js` (`PFT_LEADS`, node-testable; `tests/leads.test.js`) — `ELECTRODES` (id,
color, `where`, canonical `vec`, drawing `torso` position), `LEAD_USES`, the torso geometry (`GEO`, `surface`:
the chest unrolled, 90° at the silhouette's edge and on round the back; `fromHeart`; `vecAt` turns the canonical
direction by the angle moved as seen from the heart and scales by distance — 2.0 power for chest electrodes, 1.0
for limbs), a set-up (`setup`, `clone`, `swap`, `cables`, `pos`, `off`, `mirror`), `potentials` → `leadsFrom`
(I = LA − RA, Goldberger augmented from Einthoven's triangle, chest = electrode − Wilson terminal), `dipoleAt` (the
bench's strip as a vector), `tracesAt` / `voltageFn`, `noiseAt` for an electrode off, `MISHAPS` (18, each with
`apply` and `teach`), `measure` / `read` (flags from the traces: `hum_all`, `off_limb`, `off_chest`, `flat_ii`,
`flat_iii`, `p_avr`, `p_i_ii`, `p_inv`, `v_rev`, `v1v2`, `v3`, `v12_high`, `v456_low`, `v456_right`, `none`),
`compare` / `axisOf` (lead by lead against the standard set-up). `ui_4r_leads.js`: `LDS` state, the dipole cached
at 2 ms (`ldCache`) so the paper redraws during a drag, `ldTorso` (SVG, pointer drag in viewBox units, click to
select, Enter/Space), `ldElPanel` (`[data-ld-elpanel] [data-ld-uses] [data-ld-off] [data-ld-swap] [data-ld-home]`),
`ldPaper` (ecgPaper with the leads of the selected electrode `.ld-hi`), `ldReading` (`[data-ld-flag=id]`,
`[data-ld-axis]`, chips `[data-ld-chip=lead]` same/chg/inv/flat/noise); selectors `[data-leadslab]
[data-ld-state=mishap|custom] [data-ld-mishap] [data-ld-src] [data-ld-reset] [data-ld-el=id]`. Topic `leads` in the
ECG area; the home links it.

v8.5, real nodules: `src/nod_real.js` (`PFT_NODREAL`, generated by `nod_build.py` from the Slicer CT-chest volume)
— six cases (`kind` nodule | vessel, `name`, 96 px crops at 0.7617 mm/px, 17 slices at 2.5 mm, PNG lossless with the
CT area's HU LUT, `measure` {long, short, hu, solidHu, solidFrac} from the voxels, `hunt` {x, y, z, mm} in the chest
series' pixels); `ct_real.js` carries the extra slices through the nodules (z 51, 71, 97). `ui_4s_nodreal.js`: `NR`
state, `nrDraw` (LUT per window, calipers with labels, HU probe, the reference ring once checked), drag to measure
(long then short; `nrMean`), `nrRefresh` (plan from `NOD.fleischner` with the user's size/type/risk), `nrVerdict`
(the truth, the reference measurement within 1.5 mm, the density class `nrClass`, the multiple-nodule plan), and the
hunt `nhLab` on the chest series (`nhClick` within 14 px and ±2 slices; `[data-nodhunt] [data-nh-i] [data-nh-win]
[data-nh-status] [data-nh-hint] [data-nh-reset]`); selectors `[data-nodreal] [data-nr-case=i] [data-nr-k]
[data-nr-win] [data-nr-zoom] [data-nr-what] [data-nr-size] [data-nr-type] [data-nr-risk] [data-nr-plan]
[data-nr-checkbtn] [data-nr-clear] [data-nr-check] [data-nr-score] [data-nr-measure]`. Tests: `tests/nodreal.test.js`,
`tests/e2e8.js` (the three features end to end).

v8.6, heart–lung interaction (Kenny): `src/heartlung.js` (`PFT_HL`, node-testable; `tests/heartlung.test.js`) is the
model. The thorax: `lungP(v, p)`, `cwP(v, p)`, `rsP` (exponential lung, cubic chest wall, both scaled by `cl`/`ccw`
and the wall shifted by `shift`), `frc(p, peep)`, `compliances(p, v)`, `transmission(pplat, peep, cl, ccw)`;
`breath(p)` integrates one cycle of `RESP_DEFAULT`-shaped parameters (`mode` spont | passive | assist | hold, `ri`,
`re`, `vt`, `rr`, `tiFrac`, `peep`, `ps`, `pmusMax`, `pexp`) into traces `t v flow ppl palv paw pmus ptp` and the
measures `m` (FRC, Vee, trapped, autoPEEP, pplEE/EI/Min/Max, ptpEI, pplat, ppeak, drivingP, crsMeasured, `comp`,
`wob` {elastic, resistive, threshold, expiratory, total, perMin, perL}, `who`). The circulation: `CV_DEFAULT`
(`pms rvr pcrit pmax k p0 contr aft`), `venousReturn`, `cardiacFn`, `operate(c)` → {pra, co, ptm, collapsed},
`cvCurves`. The union: `couple(b, cv, hl)` runs the breath through the circulation (`HL_DEFAULT`: `zone` for the
abdominal/pleural share, `kPab`, `strain`, `kPms`, `kRvr`, `kPcrit`, `aftSens`, `ppc`) → series and the mean and
swing; `SCENARIOS` (20, `scenario(id)`, `runScenario(id)` → {s, b, c}). The framework (Kenny 2023, Kenny & Werner
Moller 2025): `GEOM_DEFAULT`, `geom(g)` → {q, pra, ppc, regime, qU, qC, qV, ptm}, `praVsPmsf`, `praCurve`; the
bedside: `fitContr(cv, praTarget)`, `pqPressure(q, pc)` / `pqFlow(p, pc)` (ΔP = r·Qⁿ above a closing pressure),
`strainStress(vt, baby, raiser)`. `topics` (14) and `groups` (6) feed the learn index (`LEARN_CATS` id `hl`).
`src/ui_4t_heartlung.js` draws them (`hk` prefix; `hkChart` kit, `hkSlider` with `[data-hk-sl=key]`, `hkSeg`,
`hkLoop` for the animations): `hkBagFig` `[data-hkbag]` (`[data-hk-bagmode]`, `[data-hk-eq]`, `[data-hk-bagread]`,
`[data-hk-play]`), `hkCampbellFig` `[data-hkcampbell]` (`[data-hk-campreset]`, `[data-hk-cammode]`,
`[data-hk-camview]`, `[data-hk-camread]`, `HK_CAM_PRESETS`), `hkPtransFig` `[data-hkptrans]` (`[data-hk-tpre]`,
`[data-hk-tbar]`, `[data-hk-tread]`), `hkGuytonFig` `[data-hkguyton]` (`[data-hk-guypreset]`, `[data-hk-ghost]`,
`[data-hk-guyread]`, `HK_GUY_PRESETS`), `hkUnionFig({key, start, groups})` `[data-hkunion=key]` (the oblique
three-axis drawing `[data-hk-union]`, `[data-hk-uniscen]`, `[data-hk-uniplay]`, `[data-hk-unispeed]`,
`[data-hk-uninote]`, `[data-hk-uniread]`, the knobs; `fig.hk.frame(f)`), `hkPvrFig` `[data-hkpvr]`, `hkCvp3Fig`
`[data-hkcvp3]` (`[data-hk-cvp3]`), `hkPvrIllusionFig` `[data-hkpq]` (`[data-hk-pq]`, `[data-hk-pqread]`),
`hkTwoStressFig` `[data-hktwostress]` (`[data-hk-tspat]`, `[data-hk-tsstress]`, `[data-hk-tsread]`), `hkStrainFig`
`[data-hkstrain]` (`[data-hk-strainread]`), `hkGeomFig` `[data-hkgeom]` (`[data-hk-geompat]`, `[data-hk-prone]`,
`[data-hk-geomread]`, `[data-hk-geom2]`); `hkWidget(kind)` maps the topics' widget ids. Presets mutate the state
object in place so the sliders bound to it keep working. The earlier compact lab moved to `src/heartlung_lab.js`
(`PFT_HLL`; the physiology area's `heartlung` topic, `ui_4g_physio.js`). Build placeholders `/*HEARTLUNGLAB*/` and
`/*HEARTLUNG*/`. Styles: the `.hk-*` block at the end of `style.css`. Tests: `tests/heartlung.test.js` (111),
`tests/e2e9.js` (every diagram, the index, the home tile, phone width). The lecture list at heart-lung.org could not
be fetched from the build environment, so topics link the lectures page as a whole.

v8.7, the unifying pass (layout, hover definitions, ECMO gas rounds, the echo review, the 3-D renderer).
*Hover definitions.* `src/terms.js` (`PFT_TERMS = { terms, ICU }`, build placeholder `/*TERMS*/`): 122 entries
`{ n, f, w, t (topic id), m: [spellings], c?: [LEARN_CATS ids] }`; a spelling with a capital matches exactly, a
lower-case one any case; without `c` a term applies in the `ICU` areas. `ui_2_info.js` merges them into the glossary
as `t.<key>` and adds `term(key, text)` (a `span.gt[data-gloss]`), `tip(el, text, title)` (`data-tip`,
`data-tip-title`), `tipI(text, title)` (an (i) button), `annotateTerms(root, catId)` (first mention of each term in
`p, li, td, dd`, never inside figures, headings or controls) and `compactCaptions(root)` (`figure > figcaption` of 150
characters or more → `.cap-clamp`, one line, the whole of it in its tip). The one pop-up (`#pop`; class `tip` for free
text, `pinned` after a click or Enter) serves `[data-gloss]` and `[data-tip]`; a native `title` inside `#main` is
adopted as a tip on first hover; labels, buttons and controls with tips preview on hover and focus without swallowing
the click. `ui_4_learn.js`: `eduLead(id, text)` clamps a lead paragraph of 240 characters or more before the first
widget to two lines (`.edu-lead.clamp`, `.open`, `[data-lead-more]`).
*Home.* `ui_8_home.js`: `HOME_ORDER` (twelve tiles, `[data-home-grid] > [data-home-tile][data-home-setting]`, links
`[data-home-link]`), `[data-home-record]` (bank, log, boards), `[data-home-cta]`, `[data-home-prog]`,
`[data-home-lab]`; `[data-home-section]` is gone.
*The lab pattern* (style.css, “v8.7: the unifying pass”): `.ec-bar` (toolbar), `.ec-main` (two equal columns from
980 px), `.ec-deck.deck` with `.ec-col` sections; inside `.deck`, `.odc-sl` puts the name and the value on one line
with the track beneath. Used by the ECMO lab, the hemodynamics lab (`.hm-controls.deck`), the echo lab and the
real-volume lab (`.ehr-bar`, `.ehr-main`, `.ehr-deck`). Tokens `--s1…--s5`, `--r`, `--r-sm`, `--shadow`.
*ECMO.* `ecmo.js`: the membrane's capacity factor is `0.8 + 0.2·FdO2` (post-membrane PO2 ≈ FdO2 × 485). Gas rounds:
`R_ORDERS` ([key, label, unit, why] for rpm, sweep, fdo2, hb, vo2, fio2, va, cvp), `R_ACTIONS` (reposition,
membrane, kink: `modes, tip, why, nothing, applies(p, s), apply(p, s)`), `ROUNDS` (ten: `{ id, mode, level, title,
who, p, s, par, pace?, targets: [[label, test(o, p, s, hist), now()]], expert: [[say, fn(p, s), why]], teach }`),
`round(id)`, `roundStart(id)`, `roundDraw(p, s)` → `{ p, s, out }`, `roundCheck(c, hist)`, `roundOrders(a, b)`,
`roundHazards(c, prev, cur)`, `roundRows(mode)`, `roundExpert(id)`. `ui_4i_ecmo.js`: `ECS.rounds = { id, hist, fb,
results, revealed }`; one scenario list `[data-ec-scenario]` (also `[data-ec-preset] [data-ec-guide]
[data-ec-round]`; optgroups gas rounds / next best step / presets), `[data-ec-mode]`, `[data-ec-reset]`, the free-play
hint `[data-ec-guide-panel="free"][data-ec-gscore][data-ec-rscore]`; the deck `[data-ec-deck]` (`.orders` in
rounds, sliders `[data-ec=key]` in `[data-ec-row=key]`, `[data-ec-action=id]`); gases by site
`[data-ec-gas=pre|post|pt|fem] [data-ec-cell]`; the round `[data-ec-round-panel=id]`, `[data-ec-targets="n/m"]`,
`[data-ec-target]`, `[data-ec-fb=n]` (every step when revealed), `[data-ec-hazard]`, `[data-ec-broken]`,
`[data-ec-solved=n|revealed]`, `[data-ec-pending=n]`, `[data-ec-order=key]`, `[data-ec-send]`, `[data-ec-undo]`,
`[data-ec-rrestart] [data-ec-rreveal] [data-ec-rnext]`, the flowsheet `[data-ec-sheet-table=columns]
td[data-ec-sheet=row]`. In rounds the dials write orders only; nothing is recomputed until the gases are sent.
*Echo.* `echo.js`: `avOpen(t)` (mitral and tricuspid opening through the cycle; the leaflets had been inverted),
`m.archBranches`, `m.paBranches`, the closure under the chest wall in `classify` and `fields`, `render()` with the
polish pass (`opts.polish === false` skips it), `fields()` also returns `decor` (tubes `{ id, name, kind, r, taper?,
path }`: coronaries, arch vessels, branch PAs, pulmonary veins, appendages), `valves3d(m, t)` (leaflet grids `mv`,
`tv`, `av0–2`). `ui_4k_echo.js`: the picture is `EH_W × EH_H` = 320 × 260; the atlas is a picker
(`figure[data-echoatlas]`, `[data-eh-pick=id][data-eh-3d=id]`, one `article.eh-card[data-eh-view]`, `[data-eh-text]`,
`details.eh-more[data-eh-more]` holding the real loop and the own-image slot, `[data-eh-prev] [data-eh-open]
[data-eh-next]`; state `EHS.atlasView`, `EHS.atlasMore`); the lab is `.eh-toolbar`, `.eh-main` (screen | 3-D),
`.eh-deck`. `ui_4o_heart3d.js` (same API): quality `lite` when the WebGL renderer is software (SwiftShader,
llvmpipe), else `full` (`window.__h3Quality = 'full'` forces it); a time-budgeted build, rendering on demand, sRGB and
ACES; `inst.valves`, `inst.decor`, `inst.chest`; options `cut image screen chest beating labels spin`
(`[data-h3-opt]`); `inst.matchEl` makes the panel take a neighbor's height; with the cut off the whole heart is
opaque and the picture shows through it.
Tests: `tests/v87.test.js` (129: every gas round unsolved on arrival and solved by its expert without hazards, pace,
actions, the FdO2 model, the terms, the echo additions), `tests/e2e10.js` (81: the home grid, hover definitions,
clamps, the ECMO layout and the gas rounds end to end, the atlas picker painting all eleven views, the echo lab, the
3-D parts, phone width, dark theme); `e2e7.js` and `e2e8.js` follow the new DOM.

v8.8, lines and waveforms (the waveform engine, real recordings, the galleries, the troubleshooting lab, ultrasound and the insertion
protocols).
*The engine.* `src/waves.js` (`PFT_WAVES`, node-testable, build placeholder `/*WAVES*/` before hemo.js and monitor.js): `timing(hr)` (T,
pep 90 ms, lvet = 413 − 1.7·HR ms, rvet, qt, pr), `SITES` (aorta, axillary, femoral, radial, dp: delay, upstroke, pulse-pressure ratio,
notch lag and height, dicrotic wave), `SHAPES` (normal, stiff, vasodilated, lowsv, as, ar, hocm: systolic control points as fractions of
foot→notch, notch and run-off factors), `artCtx(cfg)` / `artBeat(c, tau, amp, foot0)` (a monotone cubic through the systolic points, then an
exponential run-off toward an asymptote with a Gaussian notch; a beat starts where the last one ended), `siteNumbers(cfg)` (one mean, the
pulse pressure scaled by site), `beats(cfg, dur)` (sinus, af, pvc, bigeminy, chb, junctional; pulse size from the preceding interval,
post-ectopic potentiation, `brock`, `alternans`), `respAt(t, rr)`, `CVP` (12) and `WEDGE` (5) pattern tables (`base, a, c, x, v, y`, a
negative `x` is a systolic regurgitant wave), `atrial(B, tm, t, pattern, lag)` (a P wave whose atrial systole falls between the R wave and
the end of ejection is a cannon wave), `rvBeat`, `paCtx`, `series(cfg, dur, fs)` → `{ t, ecg, art, cvp, rv, pa, paop, resp, beats, tm,
marks, nums }` (cfg: `hr, rhythm, pr, sbp, dbp, site, refSite, shape, rr, vent, ppv, paradox, alternans, cvp, wedge, pas, pad, rvedp,
iabp: { ratio, inflate, deflate, aug }, swing, paV`), `artAt(t, cfg)` (regular rhythm, point by point), `measure(x, fs, { fn, zeta, offset,
flushAt, flushDur, kink, kinkMean })` (the tubing as a second-order system), `stats`, `flushRead(fn, zeta)`, `verdict`, `zetaFromRatio`,
`features(y, fs)` / `featureSummary` (foot, upstroke, notch time and height, form factor per beat — used on the model and on the real
strips alike), `ecgAt`. `monitor.js`: `artTrue` and the CVP screen (`cvpStrip(shape, vent)`) draw from it; `ART_FAULTS.whip` and
`.longtube` have lower natural frequencies so that the smoother, real-shaped beat still overshoots. `hemo.js`: `trace(o, pos, phase)` is
rebuilt on it (`traceCtx`), the atrial and wedge traces re-centered on the reported means.
*Real data.* `src/wave_real.js` (`PFT_WAVEREAL.strip(id)`: `flush, radial, zero, pa, finger`; int16 base64 at 125 Hz) from the sample
records of the WFDB Python package (MIT license; MIMIC Database record 041, MIMIC-III matched subset s00001/3975656, PRCP 12726).
`src/us_real.js` (`PFT_USREAL`: five 520-pixel JPEG frames of a neck artery with `marks: [x, y, label]`) from the sample data of
github.com/kostelansky17/carotids (MIT license), cropped to the image area. The export scripts are not in the repository; the modules
are checked in as generated.
*Content and cases.* `src/lines.js` (`PFT_LINES`; joins `PFT_MONITOR.topics` and inserts two groups): `ART` (16 patterns: `cfg`, `look,
means, act`, optional `sites`, `sys`, `variants`, `alt`), `CVPTXT`, `WEDGETXT`, `ACTIONS` ([id, label, how]), `CASES` (9: `ch` art | cvp |
pa, `truth`, `fault`, `central?`, `cuff`, `fix: [action ids, all needed]`, `acts: { id: finding }`, `teach`; the stories' numbers are
tested against what the model displays), `SCENES` (femoral, axillary, neck, radial: `build(s, opt)` → `{ st: [layer | fascia | band |
vessel | nerve | tendon | gland | bone | air | pleura], zone, ok }`), `needleOOP({ angle, entry, adv, depth, r })` → `{ state: short | tip
| shaft, crossY, tipX, tipY, say }`, and the topics `ln_art_patterns, ln_cvp_patterns, ln_pa_patterns, ln_real, ln_fix, ln_us,
ln_artline, ln_cvc`.
*Interface.* `src/ui_4u_lines.js`: `lnStrip(canvas, lanes, { dur, spans, notes, vlines, rTimes })` (a still strip on a monitor ground with
a reading cursor: `canvas.lnRead(t)`, `data-ln-read`), widgets `ln_art` (`[data-ln-art=id]`, `[data-ln-artsel]`, `[data-ln-var]`,
`[data-ln-alt]`, `[data-ln-sites]`, tiles `[data-ln-tile=name]`), `ln_cvp` (`[data-ln-cvpsel]`, `[data-ln-vent]`), `ln_pa`
(`[data-ln-pos]`, `[data-ln-wedgesel]`), `ln_real` (`[data-ln-realsel]`, `[data-ln-cmp]`, `[data-ln-cmptable]`, `[data-ln-beatcv]`),
`ln_fix` (`[data-ln-fix=id]`, `[data-ln-fixsel]`, `[data-ln-act=id]`, `[data-ln-found=id]`, `[data-ln-solved]`, `[data-ln-fixscore]`,
`[data-ln-fixnext]`, `[data-ln-fixrestart]`), `ln_usreal` (`[data-ln-uspick]`, `[data-ln-usimg]`, `[data-ln-uslabels]`), `ln_ussim`
(`[data-ln-scene]`, `[data-ln-sim=s|c]`, `[data-ln-simcolour] [data-ln-simlabels] [data-ln-simopt]`, `[data-ln-simcv][data-ln-ok]`,
`[data-ln-zone]`, `[data-ln-own=scene]` reusing the echo atlas's own-image slot under the key `line_<scene>`), `ln_needle`
(`[data-ln-nd=adv|probe|angle]`, `[data-ln-ndcv][data-ln-ndstate]`, `[data-ln-ndsay]`, `[data-ln-ndwalk]`). The scanner paints a 300 × 250
B-mode (speckle, layers, vessels with walls, enhancement and edge shadows, bone and air shadows, pleura, nerves, color) and scales it
onto a 600 × 500 canvas under its labels.
Tests: `tests/waves.test.js` (87: timing; the model's radial and pulmonary artery beats against the real ones; the delays after the R
wave; sites; shapes; rhythms; the breath; every venous pattern against the ECG; RV, PA and wedge; the tubing; the balloon pump; the cases'
stories against the model; the scenes; the needle; the images), `tests/e2e11.js` (the galleries, the cursor, the real strips, the nine
cases, the real frames, the scanner, the needle, the protocols, the older labs, phone width, dark theme); `hemo.test.js` and
`monitor.test.js` follow the corrected shapes.

v8.9, the hemos calculator (a unit's chart as a page: its ten inputs, its seven results, the fuller set, and the limits of each).
*The engine.* `src/hemocalc.js` (`PFT_HEMOCALC`, node-testable, build placeholder `/*HEMOCALC*/` after hemo.js; adds the topics
`hemo_calc` and `hemo_limits` to `PFT_HEMO.topics` beside `hemo_numbers`): `FIELDS` (ten `set: 'chart'` in the chart's order — `wt, ht,
hb, sao2, svo2, cvp, map, pas, pad, pcwp` — and eight `set: 'more'` — `hr, sbp, dbp, mpapm, pao2, age, vo2m, tdco`; each with `hard`
(rejected outside) and `soft` (queried outside) spans, `eg`, `unlocks`), `check(k, raw)` → `{ state: empty | ok | warn | bad, v, msg }`
with `hint` (g/L for g/dL, meters or inches for centimeters, a fraction for a percentage, pounds), `DEF` (26 numbers: `group, name,
abbr, unit, dp, formula, normal, gauge: [axis from, normal from, normal to, axis to], read(value as displayed, x) → [state, severity,
words]`), `LIM` (per number: `head`, the one line shown under the result, and `list`), `GROUPS` (chart, fick, beat, lung, balance),
`ORDER`, `ON_CO` (numbers that contain the output: +1 rises with it, −1 falls), `VO2_METHODS` (kg, bsa, lafarge, measured), `CONTEXT`
(pressor, ppv, hifio2, af, tr, shunt, mcs, ecmo), `normalFull(id)` (the range with its unit), `compute(raw, { vo2, sex, venous: cv | mv,
co: fick | td, ctx })` → `{ fields, x, checks: [{ level: bad | warn | note, k, fields, t }], rows, by, read: { perf, cong, forrester, ph,
lines: [{ k, sev, t }], method, complete, filled }, vo2s, coFick, useTd, assumed, mapCalc, bmi }`; a row is `{ id, value | null, text,
st: ok | low | high | na | info | none, sev, say, need: [labels], err, hint, formula, worked, sub, normal, normalFull, gauge, range: { lo,
hi, text, basis } | null, here: [what the limits mean for these numbers], alts: [{ label, text }], limit, limits }`. The first seven rows
are the chart's formulas unchanged: `CO = 3.5·wt / (1.34·Hb·10·(SaO2 − SvO2)/100)`, `BSA = √(ht·wt/3600)`, `CI = CO/BSA`, `SVR = (MAP −
CVP)/CO·80`, `PAPi = (PAs − PAd)/CVP`, `CPO = MAP·CO/451`, `PVR = ((PAs + 2·PAd)/3 − PCWP)/CO`. Cross-checks (`checks[].k`): `pa-order,
bp-order, map-cvp, map-pcwp, no-gap, narrow-gap, mpap-order, bmi, bmi-high, bmi-low, map-fit, map-calc, co-range, co-edge, fick-td,
mpap-fit, wedge-high, dpg-neg, cvp-mpap`, and `entry-<field>`. Thresholds are read from the value as displayed, so a result shown as 2.2 is never called below
2.2. `note(res)` (the line for the note, in the chart's order, with the method), `diff(prev, now)` (per row `{ from, to, pct, noise,
same }`; a change under 15% in a number that contains the output is marked as noise), `fromLab(o)` (a Swan–Ganz lab state as the sheet
would be filled in, with `truth: { co, vo2, pump }`), `EXAMPLES` (10) and `example(id)` (lab presets, some with the VO2, the body size or
the venous sample changed so that the sheet's assumptions do not hold), `po2At(sat)` (Severinghaus, for the dissolved oxygen on the
venous side), `SOURCES`.
*Interface.* `src/ui_4j2_hemocalc.js` (widget `hemocalc`, dispatched from `hemoWidget`): state `HCS` (in memory only: `raw, opt, prev,
open, all, more, ex`); `[data-hemocalc][data-hc-filled=n]`; the bar (`[data-hc-example]`, `[data-hc-copy]`, `[data-hc-keep]`,
`[data-hc-drop]`, `[data-hc-all]`, `[data-hc-clear]`); the inputs (`[data-hc-in]`, `[data-hc-f=k][data-state]`, `[data-hc=k]` — text
inputs with `inputmode=decimal` so a decimal comma and a non-number can be reported — `[data-hc-msg=k]`, `[data-hc-venous]`,
`[data-hc-vo2]`, `[data-hc-more]`, `[data-hc-sex]`, `[data-hc-co]`, `[data-hc-ctx=id]`); the results (`[data-hc-out]`, redrawn on every
keystroke by `hcRefresh()` while the inputs and the caret are left alone): `[data-hc-top]` (`[data-hc-truth=id]` with
`[data-hc-off=percent]`, `[data-hc-empty]`, `[data-hc-checks]` / `[data-hc-check=k]`), `[data-hc-group=id]`, `[data-hc-row=id][data-st]
[data-sev]` with `[data-hc-toggle=id]`, `[data-hc-v=id]`, `[data-hc-chip=id]`, `[data-hc-sub=id]`, `[data-hc-range=id]`,
`[data-hc-gauge=id]` (`.hc-band` normal, `.hc-rng` / `[data-hc-rng=id]` the VO2 band, `.hc-mark`, `.hc-tick`), `[data-hc-was=id]`,
`[data-hc-need=id]`, `[data-hc-err=id]`, `[data-hc-hint=id]`, `[data-hc-limit=id]`, and when open `[data-hc-detail=id]`
(`[data-hc-worked]`, `[data-hc-here]`, `[data-hc-alts]`, `[data-hc-always]`); `[data-hc-read]` (`[data-hc-line=k]`, `[data-hc-method]`)
sits after the chart's seven. `hcFromLab()` and the lab's `[data-hm-tocalc]` button send the lab's current patient to the sheet. A new
block kind in the Learn renderer, `go: [[topic, label, note]]` (`[data-go-topic]`), links pages to each other. The derived-numbers page
quotes the same normal ranges as the calculator (SVI 33–47, RVSWI 5–10).
Tests: `tests/hemocalc.test.js` (106: the seven chart formulas against independent arithmetic over 6,000 values; entries and hints; the
guards; 1,500 random and junk-filled sheets with no NaN, Infinity, negative output or resistance; progressive filling; the four VO2
methods; the bands and the per-patient limits; circumstances; thermodilution; thresholds; the reading; the limits and pages; the note;
two sets; the examples against the model's truth), `tests/e2e12.js` (99: the sheet in the browser end to end, the caret, bars, rows,
options, the note, an earlier set, nothing in storage, the examples, the lab's way in, the reading pages, phone width, dark theme);
`e2e7.js` counts twelve topics in the area.

v8.10, the echo introduction made short and the full study by the numbers.
*The engine.* `src/echovals.js` (`PFT_ECHOVALS`, node-testable, build placeholder `/*ECHOVALS*/` after echo_real.js; registers the topics
`echo_values`, `echo_diastology`, `echo_valves` and `echo_veins` into `PFT_ECHO.topics` and inserts the group "The full study" after the
one holding `echo_assess`, so `echo.test.js`, which loads echo.js alone, keeps its counts). Chambers: `GRADED[id] = { m, f: [normalLo,
normalHi, mildHi, modHi], dp }` (LV diameters and their indexed forms, wall thickness, LV mass and index, LA volume index, LA area),
`RANGES` (LA diameter, RA area, the RV dimensions and areas), `MEANSD` (aortic root, RA); `grade(id, sex, v)`, `inRange`, `zOf`,
`lvMass` (0.8 × 1.04 × [(LVIDd + IVSd + PWd)³ − LVIDd³] + 0.6), `geometry(rwt, lvmi, sex)` (0.42; 95 or 115 g/m²), and
`chambers(raw, sex)` → `{ rows, checks, bad, bsa, mass, lvmi, rwt, fs, geometry }`. Values are graded as displayed (rounded to the
table's precision). Diastology: `diast(raw, { mode: 'sinus' | 'af' | 'mac', age })` → `{ vars, sec, lap: 'normal' | 'increased' |
'indeterminate' | null, grade, label, via, depends: { low, high } | null, need, path, notes }`; sinus rhythm follows the 2025 ASE
algorithm (e′ reduced at septal ≤ 6, lateral ≤ 7 or average ≤ 6.5 cm/s, or the age table `E_PRIME_AGE`; E/e′ increased at septal ≥ 15,
lateral ≥ 13 or average ≥ 14; TR ≥ 2.8 m/s or PASP ≥ 35; second tier PV S/D ≤ 0.67, LARS ≤ 18%, LAVi > 34, IVRT ≤ 70), computing both
branches when the TR velocity is missing; AF uses E ≥ 100, septal E/e′ > 11, TR > 2.8, DT ≤ 160 and then LARS < 18%, S/D < 1, BMI > 30;
MAC uses E/A (0.8, 1.8) and the IVRT at 80 ms. Valves: `VALVES[id] = { title, short, table, fields, mild?, severe?, mech?, wilkins?,
caveats }` for `as, ar, ms, mr, tr, pr`; `valve(id, raw, { mild, severe, wilkins })` → `{ out: [{ k, name, value, text, unit, grade?,
word?, worked?, hit? }], steps, notes, verdict, sev, need, vals, checks, bad, cls?, split?, wilkins?, ts? }`. For AR and MR the overall
grade is the one two of three measures agree on; with no majority, or a spread of two grades, the verdict reports the span (`split`).
Mitral stenosis is graded from the first available area (half-time, continuity, PISA) with a note when the methods disagree. Veins:
`PV` (6) and `HV` (7) patterns and `veinSeries(kind, id, { hr, dur })` → `{ t, v (toward the heart positive), ecg, resp, marks, beats,
peaks: { S, D, A, sd, sff, sReversed, sRev, dRev, drRatio }, hasResp, af }`, timed with `PFT_WAVES.timing`. `START` and `MOVES` hold the
introduction's six cards and four movements; `SOURCES` the eleven references.
*Interface.* `src/ui_4k2_echovals.js` (after `ui_4k_echo.js`; widgets `echostart`, `echochambers`, `echodiast`, `echovalves`, `echoveins`
dispatched from `echoWidget`). State `EVS` (in memory only). Entries are `[data-ev=key]` inside `[data-ev-f]` (with `data-state` and
`[data-ev-msg]`); typing redraws only the results (`evFill` into `[data-ev-chout]`, `[data-ev-dout]`, `[data-ev-vout]`) and `evSync`
updates the field states, so the caret stays. Hooks: `[data-ev-start]`, `[data-ev-q]`, `[data-ev-move]`; `[data-ev-chambers=sex]`,
`[data-ev-sex]`, `[data-ev-row=id][data-grade]`, `[data-ev-geo]`, `[data-ev-geo-c]`, `[data-ev-facts]`, `[data-ev-empty]`;
`[data-ev-diast=mode]`, `[data-ev-mode]`, `[data-ev-age]`, `[data-ev-verdict]`, `[data-ev-var=k][data-abn]`, `[data-ev-sec]`,
`[data-ev-path]`; `[data-ev-valves=id]`, `[data-ev-valve]`, `[data-ev-vtitle]`, `[data-ev-out=k]`, `[data-ev-steps]`, `[data-ev-notes]`,
`[data-ev-ticks]`, `[data-ev-tick]`, `[data-ev-wil]`; `[data-ev-veins=kind:id]`, `[data-ev-vein]`, `[data-ev-pat]`,
`canvas[data-ev-veincv]`, `[data-ev-tile]`; `[data-ev-ex]`, `[data-ev-clear]`, `[data-ev-checks]`. The vein strip is sized from its
container when drawn (3.6 s on a narrow screen, 6 s otherwise, at the device pixel ratio); hepatic vein flow is plotted with forward
flow below the baseline. A new block kind in the Learn renderer, `fold: 'title', blocks: [...]` (`details.edu-fold[data-fold]`,
`eduFold(key, title, kids, defOpen)`, open state kept in `FOLD_OPEN` for the session), holds detail without showing it.
`T.echo_intro` in echo.js is now a lead, the `echostart` widget, three `go` buttons, two folds and the sources; `echo_anatomy` quotes the
2015 LV diameters; `echo_assess` links on to the valves, diastology and chamber pages. The home tile links The views, Scanning lab,
Valves and Diastology, and the four tools are among the lab chips.
Tests: `tests/echovals.test.js` (99: every partition and boundary, graded as displayed; LV mass and geometry; each diastolic branch,
cut-off and route; each valve's calculators, tables, criteria and stepwise reading, including measures that disagree; 400 junk-filled
sheets per tool with no NaN; every venous pattern; the pages and the introduction), `tests/e2e13.js` (101: the home links, the
introduction at rest and its folds, the four tools end to end, nothing stored beyond the last page opened, phone width, dark theme);
`e2e7.js` counts thirteen topics in the echo area.

v8.11, floating the Swan in three dimensions.
*The engine.* `src/swan.js` (`PFT_SWAN`, node-testable, build placeholder `/*SWAN*/` after hemocalc.js; registers the topic `hemo_float`
into `PFT_HEMO.topics` after `hemo_swan`). Body coordinates in centimeters: x toward the patient's left, y anterior, z superior.
`J` holds the landmarks; `VEINS`, `RVC` and `PAS` are lists of round cones `{ zone, a, b, ra, rb }`, joined with the two atrial ellipsoids
by a smooth minimum in `field(x, y, z)` (negative inside the blood; the right ventricle has the septum, `LV`, carved out and coarse
trabeculation below the infundibulum); `zoneAt` says vein, ra, rv or pa; `BOX` bounds it. `GHOST` is the anatomy drawn faint (aorta, LV,
LA, trachea and bronchi, sternum, clavicles, seven ribs a side, spine, lungs); `VALVES` the tricuspid and pulmonic annuli with
`valveOpen(id, phase, timing)`. `ROUTES` (`rij`, `lsc`, `rsc`, `fem`; the femoral route has `offset: 26`, the catheter below the model)
are node lists `{ p, zone, r, rIn, mark }` that `path(id)` samples every 2 mm by Catmull–Rom into `{ pts, zone, rad, s, length, max, marks }`.
`at(id, depth)` places a length of catheter; `stations(id)` gives the stretches with their published depths; `tip(id, depth, ml)` →
`{ zone, name, cls, size, p, tan, r, lumenMm, balloonMm, occluded, spontaneous, pos: 'ra' | 'rv' | 'pa' | 'paop', wave, need, flags }`
(the balloon is 13 mm at 1.5 mL and scales by the cube root; it occludes where the lumen is no wider; `need` is the smallest volume that
would); `ports`, `wedgeDepth`, `move(id, depth, ml, delta)` (blocked ids `balloon`, `inflated`, `wedged`, `end`; an inflated balloon stops
at its wedge depth), `hubText`, `depthTable`. `ANAT` (14 rows: published figure, value used, source), `SOURCES` (12), `LABELS`, `RULES`.
*Interface.* `src/ui_4j3_swan3d.js` (after `ui_4o_heart3d.js`; widget `swan3d` from `hemoWidget`). One three.js scene and renderer kept in
`SWS.R`: the lumen meshed once by `h3March` at 2 mm (about half a second) with two colourings, glass on layer 1 and wall on layer 2; the
ghosts, catheter, glow, port marker and sheath on layer 1; the tip segment on layer 2; valves and balloon on layer 0. `camOut` (orbit:
`SWS.orbit`, presets `SW_VIEWS`) sees layers 0 and 1, `camIn` (chase camera behind the tip, `SWS.look` for looking round) layers 0 and 2;
each frame draws the chosen view full size and the other into `swInset`. Call-outs are HTML: `[data-sw-lab=id]` pills laid out in two
edge columns with SVG leader lines (`[data-sw-line]`, `[data-sw-dot]`) in the overview, `[data-sw-ahead=landmark]` over what lies ahead
inside. `swGo(target)` moves in half-centimeter steps through `SW.move`; `swSetMl`; `swAuto` runs the automatic float; `swMonitor`
draws the distal-lumen strip from `HM.trace` with a history of positions, so a float reads left to right. Hooks: `[data-sw]` (the view)
with `data-sw-zone`, `-pos`, `-depth`, `-ml`, `-route-id`; `[data-sw-view]`, `[data-sw-route]`, `[data-sw-preset]`, `[data-sw-swap]`,
`[data-sw-cam]`, `[data-sw-layer]`, `[data-sw-depth-in]`, `[data-sw-ml-in]`, `[data-sw-fwd]`, `[data-sw-back]`, `[data-sw-inflate]`,
`[data-sw-deflate]`, `[data-sw-auto]`, `[data-sw-reset]`, `[data-sw-where]`, `[data-sw-read]`, `[data-sw-hub]`, `[data-sw-facts]`,
`[data-sw-flag=id]`, `[data-sw-wave]`, `[data-sw-msg]`, `[data-sw-wz]`, `canvas[data-sw-mon]`, `[data-sw-none]` (no WebGL: the controls
and the trace still work). `window.__swan` is for the tests: `state`, `tick(seconds)` (the automatic float without frames) and `snap()`
(draws a frame and counts colors on the main screen and in the inset). Nothing is stored.
Tests: `tests/swan.test.js` (50: each dimension against its published figure, the depths against the textbooks for four sites, every
route inside the lumen, the valves' timing, the tip by depth and volume, every rule, 3,000 random states), `tests/e2e14.js` (54: both
views and the swap, call-outs, a float by hand with every rule, the other sites, another patient, the keyboard, the automatic float, no
WebGL, phone width); `e2e7.js` and `e2e12.js` count thirteen topics in the hemodynamics area.

v8.12, a new layout and cardiac output without a Swan.
*Layout.* `src/template.html` gains a search button (`#find`) in the header and `nav#tabbar.tabbar` with four `button.tb[data-tab]`
(home, case, learn, bank); a tab clicks the matching `.vw[data-view]`, so there is one code path. `renderViews()` sets `aria-current`
on both and writes the mode to `html[data-mode]`, which the CSS uses (the brand is hidden on the home page; `#new-case` shows on a phone
only in case and bank modes). Under 760 px the header's `.views` is hidden and the tab bar is fixed at the foot; rules that restyle the
header there are scoped to `header.top`, because the case sheet's first card is also `.top`.
Home (`src/ui_8_home.js`): `section.home-top` = `h2.home-word`, `p.home-tag`, `div.home-search > input#home-search[data-home-search]`,
`div[data-home-results]` of `button.ix-row[data-home-hit=topic]`, `button.home-continue[data-home-resume=topic]` (replaces the Resume
chip), and the progress chips. `homeSearch(q)` indexes every topic once (`HOME_IX`): all words in the title or short title, else also in
the kicker, area name and headings, else also in the text of the blocks (`where: 'in the text'`); at least two characters; 40 results.
While results show, `.home.searching` hides everything else. The tiles keep their hooks (`[data-home-tile]`, `[data-home-link]`,
`.ht-badge` now `.ht-tag` + `.ht-n`); under 760 px the icon, description, links and setting are hidden, so a card is a name and a count.
The two tints are `--tint-a` and `--tint-b`, laid out as a chequerboard for two, three and four columns. A tile now opens its area as a
list: `setMode('learn', { topic, index: true })` sets `learnIndex`, and `stepLearn()` then draws `div.learn-index[data-learn-index=cat]`
(`button.ix-back[data-ix-home]`, the area select, `h2.ix-title`, `p.ix-count[data-ix-count]`, and the same `nav#learn-nav` styled as
rows); an index view does not change the last page remembered. A topic page has `button.ix-back[data-learn-back=cat]` before the select.
A hint inside an element with `role="link"` no longer pins on click (`passive()` in `ui_2_info.js`), so clicking a card's description
opens the card. Tokens: dark `--bg #1B1715`, `--surface #272120`, `--accent #9DB59A`; light `--accent #557A5E`.
*The engine.* `src/cmon.js` (`PFT_CMON`, node-testable, build placeholder `/*CMON*/` after monitor.js; registers `mon_co`, `mon_flotrac`,
`mon_cuff`, `mon_tptd` into `PFT_MONITOR.topics` and replaces the group that held `mon_pulse` with "Cardiac output without a Swan"
(the four, then `mon_pulse`, `mon_screen`) and "Oxygen"). `DEVICES` (8) on `TIERS` (4); `CTX` (9 conditions), `QUESTIONS` (3), `RULES`
(`[condition or 'q:<question>', level 0–2, reason]`), `fit(id, ctx)` → `{ level, label, why }`, `choose(ctx)` → `{ rows, pick, care,
text }` (the least invasive continuous monitor that fits, an arterial line in place counting before a cuff). `artShape(phase)`,
`contour({ sv, hr, tone, mode })` → pressures, `sd` (the shape's standard deviation × pulse pressure), `chiTrue`, `chiUsed`, `shownSv`,
`err`, `cls`, `text`; pulse pressure = SV × tone / 1.5, and the factor follows a share of the tone change (`TRACK`: auto 0.6, cal 1,
stale 0), so printed SV = SV × tone^(1 − share). `svvCheck(q)` → `{ bad, num, ratio, fails, valid, lowOnly, read, tests }` (irregular
rhythm, effort, open chest, RV failure and raised abdominal pressure void the number; tidal volume under 8 mL/kg, HR/RR under 3.6 and
compliance under 30 only make a low value unreliable; 13% and 9% bound the gray zone). `SENSORS` (8), `PARAMS` (15, `any` or `all` of
the sensors), `unlocked(selection)`, `KITS`. `cuffHeight(cm, hrs)` (0.78 mm Hg/cm), `PERFUSION`. `tptd({ co, mtt, dst, hr })` → ITTV,
PTV, GEDV, ITBV (1.25 × GEDV), EVLW, PBV, PVPI, CFI, GEF and the indices (BSA by Mosteller, lung water per kg predicted body weight);
`tptdFrom({ ci, gedi, elwi, hr })` is its inverse; `tdCurve(co, mtt, dst)` is a delay, four small chambers and one exponential with
time constant `dst`, scaled by Stewart–Hamilton for 15 mL at 4 °C; `TD_STATES` (5), `tptdRead`, `NORMS`. `SRC` holds the sources by key.
*Interface.* `src/ui_4m2_cmon.js` (after `ui_4m_monitor.js`; `monWidget` passes any `cmon*` widget to `cmonWidget`). Six figures, each
built once and updated in place: `cmonpick` (`[data-cm-pick]`, `[data-cm-q]`, `[data-cm-ctx]`, `[data-cm-pick-out]`, `[data-cm-tier]`,
`[data-cm-row=id][data-level]`, `details[data-cm-more=id]`), `cmoncontour` (`[data-cc]`, `[data-cc-tone|sv|hr]`, `[data-cc-mode]`,
`[data-cc-out=sd|chi|shown]`, `[data-cc-true]`, `[data-cc-shown]`, `[data-cc-err]`, `[data-cc-note]`), `cmonsvv` (`[data-sv]`, the
`evField` inputs, `[data-sv-flag]`, `[data-sv-read]`, `[data-sv-ratio]`, `[data-sv-fail=id]`, `[data-sv-test=id]`), `cmonsphere`
(`[data-cs]`, `[data-cs-kit]`, `[data-cs-sensor]`, `[data-cs-param=id][data-on]`, `[data-cs-count]`), `cmoncuff` (`[data-cf]`,
`[data-cf-clamp]`, `[data-cf-perf]`, `[data-cf-height]`, `[data-cf-hrs]`, `[data-cf-verdict]`, `[data-cf-height-out]`; animated unless
reduced motion is asked for; `window.__cmon.tick(seconds)` shows one moment and holds it), `cmontptd` (`[data-ct]`, `[data-ct-state]`,
`[data-ct-ci|gedi|elwi]`, `[data-ct-sum=k]`, `[data-ct-out=k][data-v]`, `[data-ct-say]`). Nothing is stored.
`src/monitor.js`: `pcTest(sc, 'vtc')` now reads a rise in SVV of 2.5 points as positive (3.5 is the mark for PPV).
Tests: `tests/cmon.test.js` (104: the monitors and every rule, the chooser for a dozen patients, the contour against a sampled wave, each
SVV condition and edge, the sensor map, the cuff, thermodilution there and back for five patients with the curve's transit time and
tail, the pages), `tests/e2e15.js` (111: the home page wide and on a phone, search, Continue, every area as a list, the tab bar, both
themes, the six tools end to end, nothing stored); `e2e7.js` and `e2e11.js` count twenty-five topics in the monitoring area.

v8.13, procedures and the burnt-orange theme.
*The records.* `src/proc.js`, `proc2.js`, `proc3.js` (one build placeholder, `/*PROC*/`, after `/*LINES*/`; `PFT_PROC`, node-testable).
A record is `{ title, short, kicker, lead, ind[], contra{abs[],rel[]}, apLabel, aps[{id,name,where,marks[],how[],good[],bad[],steps?[]}],
fig?, equip[], steps?[], check[{phase,items[]}], monitor[], comps[[name,text]], pearls[], nums[[label,value]], links[[topic,label,note]],
src[] }`; `add(id, rec)` files it and `GROUPS` orders the 24 ids in eight groups. A record with `blocks` is used as written
(`proc_start`). `topic(id)` turns a record into Learn blocks with four widgets (`procglance:<id>`, `procap:<id>`, `proccheck:<id>`,
`procone:<id>`) and a last block `{ find }` that draws nothing and lets the home search read what the widgets draw. `checklist(id)`
gives phases of `{ key, text }` (keys are `id:phase:item`), `countChecks(id)`, `compare(id)` a table with a row per approach.
`lido(wt, pct, epi)` → `{ mg, ml, capped }` or `{ error }` from `LIDO` (4.5 mg/kg to 300 mg plain, 7 mg/kg to 500 mg with epinephrine;
20–300 kg; a comma is a decimal point), `lidoTable(wt)`. The sheet: `OP_CSS` (scoped to `.op-sheet`, 816 × 1056 px, two balanced
columns with the approaches table across both, print rules for a letter page with no margin), `onePagerBody(id)` (one `<article>`),
`onePager(id)` (a whole document with `OP_FIT`, a few lines that start the type at 12 px and step it down until the sheet is no taller
than a page, run again when the typeface has loaded), `fileName(id)`, `opSize`/`opScale` (the type size used if scripts are off).
`P.topics`, `P.groups`, `P.count` are built at the end of `proc3.js`.
*Interface.* `src/ui_4v_proc.js` (after `ui_4u_lines.js`; `procWidget` is last in the widget chain of `eduBlocks`). `procGlanceFig`
(`[data-pr-glance=id]`, `.pr-card.ind`, `ul.pr-abs`, `ul.pr-rel`, `.pr-num`), `procApFig` (`[data-pr-ap=id]`, `[data-pr-ap-btn=ap]`,
`[data-pr-ap-out][data-pr-ap-on]`, `.pr-pic` hidden when the approach has no drawing, `[data-pr-cap]`, `details[data-pr-cmp=id]`),
`procCheckFig` (`[data-pr-check=id][data-pr-total]`, `[data-pr-item=key]`, `[data-pr-done]`, `[data-pr-phase=n]`, `[data-pr-reset=id]`),
`procOneFig` (`[data-pr-one=id]`, `[data-pr-save=id]` → `saveFile(name, html, 'text/html')`, `details[data-pr-prev=id]`,
`.pr-one-stage[data-pr-k][data-pr-h]`; the sheet is in a shadow tree on `.pr-one-hold`, so page styles cannot reach it), `procDirFig`
(`[data-pr-dir]`, `[data-pr-go=id]`), `procLidoFig` (`[data-pr-wt]`, `[data-pr-lido=0..3][data-mg][data-ml]`, `[data-pr-lido-err]`).
State is `PRS` (the approach chosen per page, ticks by key, the weight, which previews are open) and lives in memory only.
The drawings are SVG in a 340 × 230 frame, one function per region, the patient's right seen from the front: `pfNeck`, `pfClav`,
`pfGroin` (vein or artery), `pfWrist`, `pfSpine`, `pfPleura` (a section through the chest wall and the side of the chest), `pfAbdomen`,
`pfLarynx`, `pfHeart`. `procFigure(fig, approach, id)` picks one and marks the chosen site (`.pf-needle.on`, `.pf-spot.on`); the
caption is `svg.__cap`, printed under the drawing. Labels carry a halo so they stay legible over lines; a test keeps every label
inside the frame. Colors of vessels and bone are `--pf-*` tokens with a dark set.
*Theme.* Tokens in `style.css`: light `--bg #F5F3EE`, `--ink #333F48`, `--accent #BF5700`, `--tint-a #E3DFD3`, `--tint-b #DDE3E7`;
dark `--bg #1E262C`, `--surface #283239`, `--accent #E67A2E`; `--brand #BF5700` with `--brand-ink #FFFFFF` in both, used solid only
(the dot, the Continue bar, the active tab, the interpreter banner). `--font-ui` Libre Franklin, `--font-doc` Charis SIL (Google Fonts;
the desktop build drops the links and falls back to system faces). The interpreter tile is `.home-grid > .ht.tool`, a banner across the
grid, so the checker of two tones counts from the second child. `saveFile` now tells the reader when a file type cannot be saved in the
current view instead of falling through. Home: `HOME_AREAS` gains `proc` (icon `needle`, setting `bedside`).
Tests: `tests/proc.test.js` (528: every record has every part, the pages, the checklists and their keys, the lidocaine arithmetic,
every sheet's markup, the figures the text quotes against their sources, the writing), `tests/e2e16.js` (224: both themes, the banner
and the grid, search, all 23 pages with each approach clicked and each drawing's labels measured, the checklist through a session and
a reload, the preview isolated from page styles, Save, every sheet as its own page at one letter page on screen and as a one-page PDF,
a wider typeface, a phone); `e2e15.js`, `e2e10.js`, `e2e6.js` and `e2e7.js` follow the new colors, thirteen tiles and twelve areas.

v8.14, rapid sequence intubation in depth.
*Data.* `src/rsi.js` (`PFT_RSI`, node-testable, no DOM) and `src/rsi2.js` (the pages), appended to the `/*PROC*/` placeholder after
`proc3.js`. `ibw(sex, cm)` (Devine), `weights(kg, cm, sex)` → `{ tbw, ibw, adj, bmi, obese, severe }` or `{ error }`; `DRUGS` (per-kg
range, the range used in shock, vial strengths, which weight when obese: `tbw`, `ibw`, `adj40`, `adj30`, onset and duration);
`dose(id, W, { shock, conc })` → `{ lo, hi, unit, kg, basis, conc, mlLo, mlHi }` (induction doses rounded down, paralytic and
sugammadex up, to a syringe-sized step), `doses(W, { shock, ketConc })`, `tube(W)`, `PUSH`. `MACOCHA` and `macocha(on)` (hard at 3
or more); `PHYS`, `shockIndex`, `phys({ spo2, sbp, hr, ph, pf, pressor, rv })` → `{ flags, si, siHigh, siArrest }`. `sat(po2)`
(Severinghaus) and `desat({ frc, vo2, shunt, eto2 })` → 121 points at 5 s, `start`, `t90`, `t70`, `cliff`, `store`: the lung is one
bag of oxygen emptied at `vo2`, end-capillary blood equilibrates with it, a shunted fraction mixes in at an arterio-venous difference
of 5 mL/dL; `DESAT_PRESETS` reproduce about 8, 5 and 3 minutes. `TIMELINE` (nine steps), `AGENTS.ind` / `AGENTS.nmb`, `SUX_NO`,
`gap(ind, nmb)`, `PLANS` (A, B, S, D), `SITS` (twelve, four rows and a trap each), `GRADES`, `CAPNO` and `sustained(amp)`, `STEPS`,
`TRIALS` (seventeen, `a`/`b` as `[label, percent]` where two arms are compared, `low` when lower is better), `trials(step)`,
`ONGOING`, `SRC`. `rsi2.js` builds `topics`, `ORDER`, `group`, then `PFT_PROC.learnTopics`, `learnGroups` (the group goes in after
Airway) and `learnCount`; `LEARN_CATS` reads those. `PFT_PROC.topics`/`groups` stay the 24 record pages, so the directory and the
one-pagers are untouched. The intubation record gains a first link to `rsi_start`.
*Interface.* `src/ui_4w_rsi.js` (after `ui_4v_proc.js`; `rsiWidget` is last in the chain). Widgets and hooks: `rsitime`
(`[data-rs-time]`, `.rs-track [data-rs-stop=id]`, `[data-rs-panel][data-rs-step]`, `[data-rs-prev]`, `[data-rs-next]`), `rsimacocha`
(`[data-rs-mac=id]`, `[data-rs-mac-out][data-score]`, `[data-rs-mac-verdict]`, `[data-rs-mac-clear]`), `rsiphys` (`[data-rs-spo2|sbp|hr|ph]`,
`[data-rs-ptg=pf|pressor|rv]`, `[data-rs-phys-out][data-flags]`, `[data-rs-pcard=id].on`, `[data-rs-si]`, `[data-rs-phys-ex]`,
`[data-rs-phys-clear]`), `rsidesat` (`[data-rs-preset=id]`, sliders `[data-rs-eto2|frc|vo2|shunt]`, `[data-rs-curve]`, `[data-rs-air]`,
`[data-rs-desat-out][data-t90][data-air]`, `[data-rs-cross]` on hover), `rsiagent:ind|nmb` (`[data-rs-agent-btn=id]`,
`[data-rs-agent-out][data-rs-agent-on]`), `rsikin` (`[data-rs-kin-ind]`, `[data-rs-kin-nmb]`, `[data-rs-gap]`, `[data-rs-kin-verdict]`),
`rsidose` (`[data-rs-kg]`, `[data-rs-cm]`, `[data-rs-sex=m|f]`, `[data-rs-shock]`, `[data-rs-ket=10|50|100]`,
`[data-rs-dose-out][data-state=empty|error|ok]`, `.rs-drow[data-rs-drug][data-lo][data-hi][data-ml][data-basis]`, `[data-rs-tube]`,
`[data-rs-vt]`), `rsigrades` (`[data-rs-grade=1..4]`), `rsicapno` (`[data-rs-capno-btn=id]`, `[data-rs-trace]`,
`[data-rs-capno-out][data-ok]`, `[data-rs-capno-verdict]`), `rsiplan` (`[data-rs-plan-out][data-rs-at=A|B|S|D|done]`, `[data-rs-tries]`,
`[data-rs-plan-fail|ok|rescue|oxy|cico|reset]`), `rsisit` (`[data-rs-sit-btn=id]`, `[data-rs-sit-out]`), `rsitrials`
(`[data-rs-step=id]`, `[data-rs-trials-out][data-n]`, `[data-rs-trial=id] .rs-b-t > i`). State is `RS`, in memory only. Styles are
the `.rs-*` block; the tools reuse `.pr-card`, `.pr-sub`, `.pr-pc`, `.pr-nums`, `.seg`, `cmSlider`, `cmToggle`, `cmVerdict`.
Home: the Procedures card's second door is `rsi_start`; labs gain `rsi_dose` and `rsi_preox`.
Tests: `tests/rsi.test.js` (81: weights and every dose, MACOCHA, the checks, the model against the textbook times and its
monotonicity, each table, each trial's figures, the twelve pages and their links, the writing), `tests/e2e17.js` (73: where the
group lives, search, all twelve pages, every tool exercised, storage untouched, a phone in the dark theme); `e2e16.js` follows
36 topics and nine groups.

v8.15, scores, calculators and the acid-base analyzer.
Three data files and one UI file. `src/acid.js` (`PFT_ACID`, node-testable): `FIELDS` (five groups of `[id, label, unit, min,
max, placeholder, required]`), `HH`, `bicarb`, `resp(pco2, hco3)` (expected bicarbonate and pH if acute and if chronic, the
shortcut values, `time` = acute | chronic | between | either, `add` = macid | malk), `analyze(values)` -> `{ need }` |
`{ error }` | `{ v, hco3, hco3gas, consistent, side, primary, comp, ag, dd, osm, uag, ucl, aa, steps: [{ k, title, big, cls,
text, rows }], disorders: [{ id, role, from, name, time }], causes: [{ id, title, lead, items: [{ t, d, hit, why }] }],
pattern, summary, hints }`, plus `causes`, `pattern`, `RULES`, `CAUSETABLE`, `SRC`, `EXAMPLES`. Disorder ids are hagma, nagma,
macid (no sodium or chloride given), malk, racid, ralk. A raised gap counts as an acidosis when the gas already shows a
metabolic acidosis, or on its own at a corrected gap of 17 or more; the delta ratio decides between gap alone (0.8 to 2), gap
with normal-gap (0.4 to 0.8), normal-gap read alone (under 0.4) and gap with alkalosis (over 2, unless a respiratory acidosis
explains the high starting bicarbonate). Expected pH is Henderson-Hasselbalch on the expected bicarbonate, not the linear
shortcut, which overstates acute hypercapnia above a PaCO2 of about 60.
`src/calc.js` and `src/calc2.js` (`PFT_CALC`): `add(id, def)` with `def = { g, title, short, kicker, lead, fields, ex, calc(v,
def), how, read, pearls, src }`; field builders `Nf` (number with unit and range), `B` (tick worth p points), `Sf` (options
`[value, label, points]`); `run(id, values)` -> `{ need: [labels] }` | `{ error }` | `{ val, band, cls, text, extra, unit }`;
helpers `pts`, `cut`, `sel`, `opt`; formulas kept callable for tests: `meld`, `PCE`/`pce`, `ckdepi`, `osm`. `topic(id)` builds
a page (lead, `calc:<id>`, two tables, pearls, note, sources, a `find` block of field labels); `topics`, `groups` (Start,
Acid-base, then the six groups), `count` (41).
`src/ui_4x_calc.js`: `calcWidget(kind)` for `calc:<id>` (`[data-ck=id]`, `[data-ck-in|b|s=field]`, `[data-ck-seg=field]
[data-ck-o=value]`, `[data-ck-out][data-state][data-val][data-cls]`, `[data-ck-ex]`, `[data-ck-clear]`; pickers with up to
three short options are segmented, the rest are selects), `calcdir` (`[data-ck-dir][data-ck-shown]`, `[data-ck-q]`,
`[data-ck-go=topic]`) and `acid` (`[data-ab]`, `[data-ab-ex=id]`, `[data-ab-clear]`, `[data-ab-g=group]`, `[data-ab-in=field]`,
`[data-ab-out][data-state][data-ab-ids][data-ab-sum]`, `[data-ab-step=k][data-ab-big]`, `svg.ab-map [data-ab-pt]`,
`[data-ab-scale]`, `[data-ab-cause=id] .ab-item.hit .ab-why`, `[data-ab-hints]`). State is `CKS`, in memory only. Styles are
the `.ck-*` and `.ab-*` blocks. Home: `HOME_ORDER` gains `['calc', 'bedside']` as a second `.ht.tool` banner (`.calc`, ink
on paper, inverted in the dark theme), so the area tiles start at the third child and the tint patterns move by one; the labs
gain `calc_acid`.
Tests: `tests/calc.test.js` (1383: every definition, example and range; MELD bounds; the pooled cohort equations against the
guideline's 55-year-old; each score's cut-offs; the acid-base rules, the delta-delta thresholds, the nine examples, the
pages), `tests/e2e18.js` (68: the banner, search, the directory filter, all 39 pages with their examples, MELD typed by hand,
ticks and pickers, the analyzer's examples, map, scale, causes, typed values and errors, the dark theme, a phone); `e2e16.js`,
`e2e15.js` and `e2e7.js` follow fourteen home tiles and thirteen areas.

v8.16, Procedures as a tree, intubation on one page, the intubation buddy.
`src/rsi3.js` (loads after `rsi2.js`; node-testable) does three things. (1) `R.buddy(o)` with `o = { sex, cm, kg, age, spo2,
sbp, hr, ph, hco3, scen, shock, diff, bronch, nosux, ind, nmb, ketConc }` -> `{ need }` | `{ error }` | `{ W, pbw, scen,
shock, risk, si, alerts: [{ id, title, text }], ind: { pick, auto, why, warn, rows }, nmb: { pick, why, warn, nosux, rows },
rev, pre, push, tube: { size, ready, range, depth, rule, far, why }, blade: { first, with, ready, dl, why }, rescue: { sga,
band, note, mask, fona }, vent: { mode, perKg, vt, vtLo, vtHi, rr, rrLo, rrHi, mv, peep, peepTxt, fio2, ie, sat, notes,
goals }, after: [{ id, name, dose, rate, bag, note }], afterNote, brief: [[label, text] x 7] }`; helpers `SCEN`, `scen`,
`depth` (cm / 10 + 4, to the half), `depthRule`, `igel`, `EXAMPLES`, `sheet(o)` (the plan as plain HTML). Shock is a systolic
under 90 or the switch; a shock index above 0.8 alone sets `risk` and warns without changing a dose. Dose rows come from
`R.dose`, so the buddy and the old calculator cannot disagree; infusion rates use the same ranges and bag strengths as
`drips.js`. (2) The one page: `R.UNI` replaces `learnTopics.proc_rsi`; its blocks are a lead, a link to the buddy, `rsitime`,
`procglance:proc_rsi`, `{ secctl }`, then `{ sec, title, sub, alt, blocks }` sections (`R.SECS`, fifteen ids) built from the
blocks of the twelve `R.topics` pages and of `K.topic('proc_rsi')`, minus their cross-links and the shared note.
`K.alias = { oldId: [topic, term] }` maps the twelve old ids (and `rsi_plan`, `rsi_check`, `rsi_sheet`) to `proc_rsi` and a
section; `rsi_dose` maps to `rsi_buddy`. (3) The tree: `K.HUBS`, hub topics `proc_g_<key>` (lead, `prochub:<key>`, extras for
lines), `K.learnGroups = [{ title, ids }, { title, key, hub, ids: [hub, ...] } x 7]`, `K.tree`, `K.learnCount` (32),
`K.short`. `learnTopics.proc_start` is retitled Before you start and swaps `procdir` for `proccats`.
Renderer (`ui_4_learn.js`): a `{ sec }` block draws `details.edu-sec#term-sec-<id>` (numbered, open state kept in
`FOLD_OPEN`, eager content, a resize event on open so the one-pager preview fits); `{ secctl }` draws Open all / Close all;
`eduBlocks(id, topic, { noLead })`. An area with `tree: true` draws each group with a hub as `.ln-group.tree[data-ln-group]`:
a `.ln-btn.ln-head` (title, `.ln-sub` contents shown only in the area list, `.ln-n` count) over a `ul` that is hidden unless
the current page is in the group; the area list shows group rows only; `nav.crumbs [data-crumb=area|group]`;
`[data-learn-back][data-back-to]` goes to the hub from a page and to the list from a hub. `setMode` resolves `K.alias` and
passes the section as `term`, which the existing term code opens, scrolls to and flashes. `procap` figures get
`id="term-ap-<proc>"` so a hub chip can land on the picker. Home search indexes each section under its alias id (title, old
page title as `alt`, text) and reads `topic.alt`; the labs accept alias ids.
`src/ui_4y_buddy.js`: `buddyWidget(kind)` for `rsibuddy` (`[data-bd]`, `[data-bd-in=cm|kg|age|spo2|sbp|hr|ph|hco3]`,
`[data-bd-sex|hu|wu|scen|ind|nmb|ket=value]`, `[data-bd-tg=shock|diff|bronch|nosux]`, `[data-bd-ex=id]`, `[data-bd-clear]`,
`[data-bd-out][data-state][data-pbw][data-tube][data-depth][data-vt][data-rr][data-peep][data-ind][data-nmb][data-shock]`,
`[data-bd-alert=id]`, `[data-bd-line=label]`, `[data-bd-drug=id][data-lo][data-hi][data-ml][data-on]`, `[data-bd-card]`,
`[data-bd-inf=id] [data-bd-rate]`, `[data-bd-save]`), `prochub:<key>` (`[data-ph-hub]`, `[data-ph=id]`, `[data-ph-go]`,
`[data-ph-ap="proc:site"]`, `[data-ph-sec]`) and `proccats` (`[data-pc]`, `[data-pc-go=hub]`). State is `BS`, in memory.
Styles: the v8.16 block (`.ln-head`, `.crumbs`, `.edu-sec`, `.sec-*`, `.ph-*`, `.bd-*`).
Tests: `tests/buddy.test.js` (128: the buddy's rules and arithmetic, the infusion rates against `drips.js`, the sheet, the
fifteen sections against the twelve pages they came from, aliases, hubs and groups), `tests/e2e19.js` (89: the area list,
hubs, site chips, breadcrumbs and back, the rail, sections, open-all, aliases, search by section, the buddy typed and by
example, units, switches, the saved sheet, dark theme, a phone); `e2e16.js` and `e2e17.js` follow the new layout (old RSI ids
through aliases; the dose-calculator checks now drive the buddy).

v8.17, procedural sedation: the reference page and the sedation recorder.
`src/sed.js` (`PFT_SED`; no DOM, node-testable) is the record. `newRecord()` -> `{ v: 1, t0, pre: { proc, ind, kg, age, asa,
mall, solids, clears, urgent, plan, o2, flow, consent, allergy, mon: {} }, log: [] }`. Entries are made by `vitals(o)`
(`{ k: 'vit', hr, sbp, dbp, spo2, rr, co2, depth }`, each number range-checked, blanks left out), `dose(id, amount, name,
unit)` (`{ k: 'drug', id, name, unit, dose }`; an unlisted drug gets id `x:<name>`), `rate(id, rate)` (`{ k: 'inf' }`, zero
means stopped), `ev(id, note)` (`{ k: 'ev', id, label, cls: proc|airway|adverse|other, note }`) and `ald(a)` (`{ k: 'ald', a,
score }`); each returns `{ error }` instead when the input is wrong. `add(rec, entry, t)` files by time (so a back-timed
entry lands where it belongs) and `remove(rec, i)` deletes. `summary(rec)` derives everything shown: `sedStart` (first
sedative, analgesic or running infusion), `procStart`, `procEnd`, `sedEnd` and `sedEndBy` (handover if logged, else the end
of the procedure), `sedMin`, `totals` (per drug: total, n, perKg, first, last, doses), `rates`, `low`, `high`, `deepest`,
`gapMin` (longest stretch without vital signs while sedated), `flagged`, `airway`, `adverse`, `reversal`, `aldrete`.
`flags(entry, base)` applies the example thresholds (SpO2 < 90, RR < 8, systolic < 90, MAP < 65, HR < 50, EtCO2 > 50 or 10
from the first reading, unrousable). `since(rec, now)` feeds the clock strip: `elapsed`, `vit`, `vitDue` (5 min after the
last set while sedated, until recovery criteria or handover), `drug: { sec, wait, ready, after }`. `note(rec)`, `csv(rec)`
and `sheet(rec, svg)` are the three outputs; `doses(kg, old)` is the reference table; `mlh(id, rate, kg)` converts an
infusion; `example(now)` builds the demonstration record. Tables: `DRUGS` (12, each with quick amounts, class and the
seconds before a dose can be judged), `INF` (2), `EVENTS` (21), `DEPTH` (5), `ALDRETE` (5), `MONITORS` (8), `VIT` (6).
`src/sed2.js` holds the pages: `S.GUIDE` (`sed_guide`, fifteen `{ sec }` blocks with ids `sd-<name>` under five headings,
widgets `seddose` and `sedclock`), `S.RECORD` (`sed_record`, widget `sedrec`), the hub `proc_g_sed`, and the wiring into
`PFT_PROC`: a group and a hub spliced in after Airway, `learnCount` 35, fifteen aliases `sed_<name>` -> `['sed_guide',
'sec-sd-<name>']`, `K.short` extended, `K.hubSecs = { sed_guide: [[term, label] x 6] }` (jump chips on a hub card; the
intubation card keeps its own list).
`src/ui_4z_sed.js`: `sedWidget(kind)`. `seddose` (`[data-sd]`, `[data-sd-kg]`, `[data-sd-old]`, `[data-sd-out][data-state]`);
`sedclock` (`[data-sc]`, `[data-sc-at=min]`, `[data-sc-peak]`); `sedrec` (`[data-sr]`; `[data-sr-strip][data-vit-due]
[data-dose-ready]`, `[data-sr-clock]`, `[data-sr-vitcell]`, `[data-sr-dosecell]`; `[data-sr-g=pre|vit|add]`,
`[data-sr-pre=field]`, `[data-sr-tg]`, `[data-sr-mon]`, `[data-sr-presum]`; `[data-sr-in=hr|sbp|dbp|spo2|rr|co2]`,
`[data-sr-depth=id]`, `[data-sr-vit-add]`; `[data-sr-tab=drug|inf|ev|rec]`, `[data-sr-at]` (a time for the next entry),
`[data-sr-drug=id]`, `[data-sr-more]`, `[data-sr-amt=value]`, `[data-sr-dose-in]`, `[data-sr-dose-add]`, `[data-sr-xname]`,
`[data-sr-xunit]`, `[data-sr-after]`; `[data-sr-inf=id]`, `[data-sr-rate=value]`, `[data-sr-rate-in]`, `[data-sr-rate-add]`;
`[data-sr-evnote]`, `[data-sr-ev=id]`; `[data-sr-ald=item] [data-v]`, `[data-sr-ald-score]`, `[data-sr-ald-add]`;
`[data-sr-out][data-n][data-vit][data-sed-min][data-low-spo2][data-flags]`, `[data-sr-err]`, `[data-sr-tot=id][data-total]`,
`[data-sr-flags]`; `svg.sr-chart[data-sr-chart]` with `[data-sr-pt=hr|sbp|dbp|spo2][data-v]`, `[data-sr-mark=id]`,
`[data-sr-evm=id]`, `[data-sr-flag]`; `[data-sr-log] [data-sr-row][data-k]`, `[data-sr-del]` (two taps);
`[data-sr-note]`, `[data-sr-copy]`, `[data-sr-save=txt|html|csv]`, `[data-sr-clear]` (two taps), `[data-sr-ex]`).
State is `SD`; the record is also written to `localStorage['pcd.sedrec.v1']` on every change and read back on load. The
strip repaints each second from a timer that stops when the figure leaves the page. `window.__pftNow`, when a test defines
it, replaces the clock.
Styles: the v8.17 block (`.sr-*`). Home: the Procedures tile links the recorder and the tools list has a chip for it.
Tests: `tests/sed.test.js` (131: entry checks, ordering, totals and times worked by hand, the thresholds, the clock strip,
the note, CSV and sheet, mL/h, the reference doses, the example, the pages, sections, aliases, sources and figures),
`tests/e2e20.js` (93: home, list, hub and jumps, the reference page, search, the dose table and dose clock, a whole
procedure recorded against a clock the test owns, the chart, the note, the three saves, storage across a reload, clearing,
the example, dark theme, a phone); `e2e16.js`, `e2e17.js` and `e2e19.js` follow nine rows and 35 topics.

v8.18, two sides and a way back.
Modes are now `home | side | case | learn | bank`; `sideId` says which side page is shown, `lastSide` which side the reader
was last demonstrably on. `SIDES` (`src/ui_8_home.js`) is the whole structure: `{ pulm, cc }`, each `{ id, title, word, icon,
kicker, lead, steps: [{ key, title, line, tiles }] }`. A tile is a Learn area id (`vent`), `a:<area>:<group title>` for one
group of an area shown as a stop of its own (`a:airway:Physiology`; titles, icons, blurbs and links in `SIDE_PARTS`),
`interpret`, `calc`, or `g:<key>` for a group of procedures. `sideOfTopic(id)` -> `'pulm' | 'cc' | null` (null: Procedures'
start page and the calculators, which serve both); `sideNow()` adds the interpreter and bank (pulmonary) and falls back to
`lastSide`; `catsOfSide(sid)`; `sideStops(sid)` flattens a side to its stops (`{ stop, title, topic, n, go, step, stepN }`);
`sideFlow()` gives `{ side, at, prev, next, pos, of }` for the page being read. `stepHome()` draws the welcome
(`[data-home-hello]`, `.home-word`, `.home-tag`, `[data-home-lead]`, `[data-home-more]` on phones), the search, Continue, the
doors (`[data-home-sides] [data-door=pulm|cc]`, `[data-door-open]`, `[data-door-step=key]`, `[data-door-link=<tile or topic>]`
with `.dl-n`, `[data-door-go]`), `[data-home-how]`, the record (`[data-home-progress]`, `[data-home-record]`) and the labs by
side (`[data-home-labs=pulm|cc|both] [data-home-lab]`). `stepSide()` draws a side's page: `.home.side[data-side]`,
`[data-side-jump=key]`, `[data-side-step=key]` each with a `[data-home-grid=key]` of `[data-home-tile]` (the old tile
component: `.ht-n`, `[data-home-link]`, `data-home-setting` = the step key), `[data-side-more]`, `[data-side-lab]`,
`[data-side-home]`, `[data-side-other]`. The home page itself no longer has area tiles.
Header and tab bar (`src/template.html`): `.vw[data-view=home|pulm|cc]`, `#back[data-nav-back]`, `.tb[data-tab=home|pulm|cc|back]`;
`html[data-side]` and `aria-current` follow `sideNow()`. `#new-case` shows only in the interpreter and the bank, which open
with `toolBar()` (`[data-toolbar]`: crumbs with `[data-crumb-side=pulm]`, `.vw[data-view=case|bank]`, `#bank-n`).
Learn (`src/ui_4_learn.js`): crumbs on every page (`[data-crumb-side]`, then `[data-crumb=area]`, then `[data-crumb=group]` in a
tree); `#learn-cat` in three `optgroup`s; an area's list has `[data-ix-up=pulm|cc|home]` and `[data-ix-kicker]`; the foot of a
page and of a list is `nav.flow[data-flow=side]` with `[data-flow-go=prev|next|side|other]` and `[data-flow-at=step]`.
History (`src/ui_1_core.js`): `NAV = { stack, idx, n, moves, sid, hist }`. `navSync()` runs at the end of every `render()`: a
new key (`home`, `side:cc`, `case`, `bank`, `learn:<topic>[:index]`) becomes an entry and a `history.pushState({ pcd, s })`.
`popstate` finds the entry and `navApply(i)` shows it and restores its scroll. `navGo(±1)` goes through `history.go` when the
browser is keeping step and walks the list itself if nothing has moved 400 ms later. `wireNav()` wires `[data-nav-back]`, the
swipe (touchstart/move/end with `swipeBlocked(target)`, an 84 px threshold, a 900 ms limit on the event clock, `#swipe-back`
with classes `on` and `go`), and, when the user agent says Electron, Alt+Arrow / Cmd+[ ], mouse buttons 3 and 4 and a
horizontal wheel swipe. `window.__pft.nav` exposes `back()`, `forward()`, `list`, `ys`, `at`, `history`; `window.__pft.side`.
Styles: the v8.18 block (`.home-hello`, `.home-lead`, `.door*`, `.ds-*`, `.home-how`, `.home-labrow`, `.side-*`, `.ss-*`,
`.flow*`, `.toolbar`, `.swipe-back`, `.nav-back`).
Tests: `tests/e2e21.js` (106: the welcome, the doors and where each link leads, both side pages, crumbs and the flow bar walked
end to end on both sides, pages that serve both sides, the area picker, the interpreter's bar, the list of places with Back,
the browser's Back and Forward and scroll restored, the desktop keys, mouse buttons and trackpad, dark theme, and on a phone the
tab bar and the swipe with everything that must not trigger it). Older suites now reach tiles through a side's page.

v8.19, the sedation recorder asks for reassessment.
`PFT_SED.CHECKS` and `INFCHECKS` (`src/sed.js`) hold, per drug and infusion, the checks a dose starts: `{ at, key, short, title,
look, fields, from }` in seconds after the dose (`from` is the earliest second a recorded look counts; default `at - 30`).
`PFT_SED.checks(rec, now)` derives everything from the log, with no stored state: `list` (every check with `state` of `wait |
due | over | done | late | missed | redosed | closed`, `due`, `doneAt`, `lag`, `first`), `open`, `due`, `next`, `alert`
(`'' | due | over`), `routine` (the 5-minute set, run on entries that hold a number: `hasNum`), `watch` (2 h after the last
reversal dose), `stale` (no entry for `STALE` = 1800 s: prompts pause), `byVit`, `bySrc` and `stats`. A look is the first later
`vit` entry at or after `from` that holds one of the check's `fields`; a later dose of the same drug closes an unanswered check
as `redosed` (before it fell due, or any reversal agent) or `missed`; a recovery or handover event closes the rest. Scope out
(`end`) and a flagged set of vital signs (`flagList`) start checks too. `checkNote` is the note's sentence, `checkRows` the
page's table, and the CSV has a `reassessment` column. `summary` now counts `setN` and `lookN` apart and measures the longest
gap between sets that hold a number.
In `src/ui_4z_sed.js`: `srAlert(rec, now)` calls `checks` and rings once per change (`SD.rang`, `SD.rings`), again every 30 s
while anything is overdue; `srBeep` (Web Audio, primed by any tap, plus `navigator.vibrate`), `srSoundOn/Set`
(`pcd.sedsound.v1`), `srWake` (screen wake lock while a record runs and the recorder is in view). The recorder gains
`[data-sr-due]` (alert card `[data-sr-alert]` with `[data-sr-item]`, quick depth `[data-sr-qd]`, `[data-sr-full]`; the coming
checks `[data-sr-next]` with live `[data-sr-cd]` countdowns and `[data-sr-bar]`; `[data-sr-watch]`, `[data-sr-stale]`,
`[data-sr-tally]`, `[data-sr-snd]`), `[data-sr-hold]` above the dose buttons, `[data-sr-nextcell]` in the strip, `.need` on the
fields a live prompt wants, check outcomes on log rows (`small.sr-ck`), a Timed checks tile and `data-checks*` on
`[data-sr-out]`. The panel is rebuilt only when its signature changes, so a button is never replaced under a finger; a dose
tapped within 300 ms of the panel changing height on a timer tick is refused with a toast. `sedWatchInit/Start/Tick` run the
same alerts while another page is open and show `#sed-alert`. `window.__pft.sed` exposes the widget's state for tests.
Styles: the v8.19 block (`.sr-due`, `.sr-alert`, `.sr-al-*`, `.sr-qd`, `.sr-next`, `.sr-bar`, `.sr-watch`, `.sr-stale`,
`.sr-hold`, `.sr-ck`, `.sed-alert`).
Tests: `tests/sed.test.js` (180: the table, one dose followed through, fentanyl's two checks, repeated doses, infusions, scope out,
threshold rechecks, handover, the 5-minute set, a record left idle, the note, the CSV and the page) and `tests/e2e22.js` (61: the panel
waiting, due and overdue; the sound and the buzz counted through a stand-in; the tapped depth and the full set as answers; sound off
and on; a repeated dose; a threshold recheck; scope out; a reversal watch; handover; the bar on other pages and at start-up; the
pause after 30 idle minutes; a dose tapped as the panel moves; print; dark theme; a phone).

v8.20, editions: part of the guide at its own link.
`src/ui_8b_edition.js` holds `EDITIONS` (today one, `shared`: a name, a tab title, a tag line, a welcome, the Learn area it is cut
from, and `steps`, each with a key, titles, an icon, a line, a description and the topic ids it holds) and `applyEdition()`, which
`ui_9_boot.js` calls once before the header is wired. The edition is chosen by `window.__PCD_EDITION` (set in the published file)
or by `?edition=<id>` on the full page; with neither, nothing runs. `applyEdition` cuts `LEARN_CATS` in place to the one area with
the edition's steps as its groups and only the listed topics, replaces the two sides by one path (`SIDES.pulm`, `SIDE_ORDER`,
`SIDE_PARTS`), sets `html[data-edition]`, the document title and the line under the brand, and rewrites the header's views and the
phone's tabs (`data-view` / `data-tab` = `home` or `ed:<step key>`). Everything else follows from those structures: the rail, the
area list, the search index, the labs, the crumbs and the flow bar. `setMode` turns any mode but `learn` into `home` and refuses a
topic the edition does not hold (with a toast); `render` repeats the first rule. `edHas(topic)` guards the glossary's Learn more
button and the lab chips. `stepHomeEdition()` draws the front page (`[data-ed-home]`, `[data-ed-tag]`, `[data-ed-grid]` of
`[data-home-tile="ed:<key>"]` tiles with every page as a `[data-home-link]`, the labs, `[data-ed-foot]`); `homeTile` takes
`all: true` to list every link. In `ui_4_learn.js` one area shows its name (`b#learn-cat`) where the picker was, crumbs say Home,
and the flow bar says Part N of M with `[data-flow-go="home"]` at the end. `window.__pft.edition` reports the edition for tests.
Build: `build.js` also writes `dist/PulmCritDaddy_shared.html` and `dist/pcd_shared.artifact.html`: the same document with the
edition set before the app starts, its own `<title>` and `claude:search` description, and without `echo_real.js`, `nod_real.js`
and `us_real.js` (`pageOf(omit)`: pictures for pages the edition does not hold, which the app only asks for when such a page is
drawn), which takes it from 13 MB to 7.6. `build_desktop.js` writes `app/shared/index.html`, a small page that sends the visitor
to `../index.html?edition=shared`, so GitHub Pages serves the shared edition at `/shared/` without a second copy. The text of the
other sections is switched off in an edition, not removed from the file.
To add a page to the shared edition: add its id to a step's `ids` (and a short label to `short`); to add a part, add a step.
Tests: `tests/e2e23.js` (52: the front page, header and tabs; all fourteen pages compared word for word and figure for figure with
the full guide, and every color token in both themes; crumbs, rail, flow bar and the walk through the parts; sixteen outside pages,
the interpreter, the case bank and the sides refused; search; the glossary; `?edition=shared`; the redirect page; the published
file; a phone; dark theme).

v8.21, ECMO at the bedside, phone tables and typeset equations.
`eduTable` (ui_4_learn.js) now writes `table.edu-tbl.stk[data-cols]` in `.tbl-wrap.stk-wrap` with `data-label` (the column
head) on every `td`; below 640 px the stylesheet turns each row into a card (`display: grid`), hides the head row from sight
only, and prints the label before each cell (`td::before { content: attr(data-label) }`; none on a two-column table). It
applies to every table built by `eduTable`, in both editions. Equations: a block `{ eqs: [id | {…}] }` renders `eqCard`s
through `eqNodes(src, top)`, a small parser of a formula written as text (`x_2`, `x_{post}` subscripts; `{a}/{b}` fractions;
`"words"` upright; one letter italic, longer names upright; at the top level it starts a new `.eq-term` before `= ≈ + −` so a
long line breaks there). Each card: `.eq-name` + `.eq-unit`, `.eq-line[role=math][aria-label]`, `dl.eq-where`, `p.eq-read`.
The ten ECMO equations are `PFT_ECMO.EQS` (ecmo2.js) and the VV page lists them by id.
`src/ecmo2.js` (after ecmo.js, same placeholder in the template; testable in node after physio.js and ecmo.js) adds three
topics (`ecmo_check`, `ecmo_console`, `ecmo_labs`) in a group At the bedside, and:
`bedside(input)` → `{ mode, given, bad, derived[{id,l,v,u,note,cls}], findings[{sev 0–2,id,t,why,check[],act[],read}], fine[], n }`
from `CHECK_FIELDS` (30 optional fields with a believable range each, `only: 'vv'|'va'`, `pct` for values that may be typed as
fractions; `pvenAbs: true` reads the drainage field as a magnitude because a phone keypad has no minus) and `CHECK_TICKS`
(chatter, flowdrop, bleed). Findings: noflow, drain, pvenpos, return, dpneg, dp, pre, flowdrop, lowflow, postfd, post, co2x,
hypox, recirc, diff, hyperox, svo2, co2hi, co2lo, metab, lact, map, maphi, pp, hb, pfhb, ldh, dd, fib, plt, axa, aptt, and
`membrane` when two or more membrane signs coincide; sorted by severity, then noflow and membrane first. `bedsideText(input)`
is the same reading as plain text. `CHECK_EX.vv/.va` are the worked examples. `LABS` (19: id, g, name, often, range, why,
conf[], up[], down[], then), `LAB_GROUPS`, `LAB_PATTERNS`. `CVALS` (flow, rpm, pven, pint, part, dp, svo2, hb, tven, tart,
sweep, fdo2: what, usual, up, down, first), `CTILES`, `CONSOLES` (generic + six; `has[key] = [own|opt|ext|unk, label]`),
`CSCEN` (six scenarios: values, `hot` keys, alarm text, a sentence), `consoleOf(id)`.
`src/ui_4i2_ecmo.js`: `ecmoCheckFig` (`[data-ecx="check"]`, `[data-ecx-mode]`, `details[data-ecx-grp]`, `[data-ecx-in=id]`,
`[data-ecx-tick]`, `[data-ecx-ex]`, `[data-ecx-clearall]`, `[data-ecx-copy]`, `[data-ecx-out][data-ecx-finds][data-ecx-top]`,
`[data-ecx-d=id]`, `details[data-ecx-find=id][data-sev]`, `[data-ecx-read]`; state in `ECX.check`, in memory only, with the
open state of groups and findings), `ecmoLabsFig` (`[data-ecx-labg]`, `details[data-ecx-lab=id]`, `[data-ecx-laball]`),
`ecmoConsoleFig` (`[data-ecx-devb]`, `[data-ecx-scenb]`, `button[data-ecx-tile=key][data-ecx-state][data-ecx-label]`,
`[data-ecx-info=key]`, `[data-ecx-on]`, `.ecx-bar[data-ecx-alarm]`), `ecmoWidget2(kind)`. The console panel is this guide's
own layout: no manufacturer's screen, logo or wordmark is drawn, and device statements are limited to what the makers'
published documents confirm (`unk` where they do not).
Tests: `tests/ecmo2.test.js` (105) and `tests/e2e24.js` (75: the check typed into, both examples, both modes, a finding that
stays folded, bad entries, Clear; the labs and their chips; the console's tiles, consoles and scenarios; the equations; eight
ECMO pages and four others at 390 px with every table inside the screen; dark theme; the shared edition).

v8.22, the library, pages that fold, a second palette.
`src/ui_8c_library.js`: mode `lib` (`stepLibrary`, `[data-lib]`; header view and phone tab `lib`, absent in an edition, where
`setMode` turns it into home). Rows are `.lib-row[data-lib-row="area:<cat>|saved:<topic>|recent:<topic>|tool:<id>|ext:rounds"]`
in sections `[data-lib-sec="saved|recent|pulm|cc|both|tools|rounds|look"]`; `libSearchBox` (`#lib-search`, `[data-lib-hit]`) uses
`homeSearch`. An area row opens the area's existing index (`learnIndex`). `savedList/isSaved/toggleSaved`, `recentList/noteRecent`
(called by `rememberVisit`) keep topic ids under `pft.saved.v1` and `pft.recent.v1`, mirrored in memory (`LIB_MEM`) so they work
for the visit where storage is refused. Home gains `homeQuick` (`[data-home-lib]`, `[data-home-recent-go]`). The header's
magnifier (`#find`) opens the library with `#lib-search` focused (home search in an edition).
Colors: `PALETTES` (`orange`, the default with no attribute, and `blue`), `applyPalette/setPalette/wirePalette`, `#palette` in the
header, `html[data-palette="blue"]`, key `pft.palette.v1`; the tokens are in the v8.22 block of style.css (`--brand-2`, `--brand-3`
and `--hit` are new and fall back to the brand color in the orange palette, which is unchanged). `appearanceBox` in the library
sets palette and theme (`[data-look-palette]`, `[data-look-theme=light|dark|auto]`).
`src/ui_8d_reader.js`: `readerSetup(article, topic)` is called by `stepLearn` once the article is built. Each direct-child `h3`
becomes `.pg-h[data-pg-sec][data-pg-open]` with a `button.pg-chev[aria-expanded]`; folding adds `.pg-folded` to the siblings up to
the next heading (nothing is moved). `.pg-tools[data-pg-tools=<n headings>]` holds `[data-pg="back|fwd|contents|find|fold|save"]`;
`readerFab()` is the floating Contents button (`.pg-fab`). `pgOpenSheet` builds `.pg-sheet > .pg-panel[role=dialog]` with
`[data-pg-list="page"] [data-pg-jump]` and `[data-pg-list="area"] [data-pg-page]`; `pgOpenFind` builds `.pg-find` and marks matches
as `mark.pg-hit` (`.cur` for the current one), opening whatever hides a match (`pgReveal`); closing unwraps every mark. Fold all /
Open all is remembered (`pft.fold.v1`). `render()` calls `readerLeave()` first.
Private links: `web/local.json` (git-ignored; `{ "links": { "rounds": "https://claude.ai/artifact/…" } }`) is read by build.js
and written as `window.__PCD_LINKS` into `dist/pft_interpreter.artifact.html` only. With it, home shows `[data-home-rounds]` and
the library a Rounds section; the standalone, shared, public web (`app/index.html`) and desktop builds never carry it.
Tests: `tests/e2e25.js` (69).

v8.23, the ECMO circuit redrawn, a pump console in the lab, the ventilator screen's settings and names.
`ecSvg` (ui_4i_ecmo.js): `tube()` now builds `g.ec-tubeg` (with `.ec-chatter` on the group when the drainage chatters) holding
`.ec-tube-wall`, `.ec-tube` (the blood; keeps `data-drain` / `data-return`), `.ec-flow.dark` and `.ec-flow` (streaks; duration from
the flow, paused under 0.2 L/min) and `.ec-tube-shine`. The pump is `.ec-drive`, `.ec-pumpbody`, `.ec-pumpblood` (the color of the
blood reaching it), `.ec-impeller` (duration from the speed), `.ec-blur` (stroke-opacity from the speed), `.ec-hub`, `.ec-glint`.
The membrane has a `linearGradient` (ids `ecg<n>`) from the arriving color to the leaving color on `.ec-oxyblood`, 17 `.ec-fiber`
lines and `.ec-gasflow` dashes while the sweep is on. `--ec-beat` on the svg is 60 / heart rate; `.ec-silent` (VA with a closed
aortic valve) stops the left ventricle. `ecBlood` runs from a dark red to a bright red.
`ecConsole` is the pump console: `.ec-console.pc[data-ec-console][data-pc-devnow]`, tiles keep `data-tile` (the lab's names),
`.vsc-v` and `.alarm`, and add `data-pc-label` (the label of the chosen console), `data-pc-state` (own, opt, ext, unk), limits
(`.pc-lim`) and, on Speed, `[data-pc-nudge="-50|50"]`, which move the lab's own rpm slider (`ecNudge`). `[data-pc-dev]` chooses
the console (`ECX.cons.dev`, shared with the console page); `[data-pc-info]` opens that page.
Ventilator (ui_4h_vent.js): `VENT_MAKES` and `vsMake()` name the simulator's three modes per maker (`VS.make`, `[data-vs-make]`,
`[data-vs-screen][data-vs-makenow]`; Generic keeps VC-AC, PC-AC, PSV); `vsScreenSets()` draws `.vsc-sets[data-vs-sets=<n>]` with
`button.vsc-key[data-vs-key]`, each focusing `[data-vs=<key>]`; `vsRefresh` repaints it in `[data-vs-setslot]`. The lungs'
animation no longer reads a frame before the screen's clock starts. vent.js: the settings page gains One mode, six names.
Reader: on screens of 900 px and wider, Contents and Find sit at the head of the side rail (`.pg-rail`) and nothing floats;
below that the floating button shows only while the page's own tools are off screen (`html[data-pg-top]`).
Tests: `tests/e2e26.js` (40); e2e25 is 71.

v8.24, the home page in rows; Labs and Calculators as places; the phone's tabs.
Modes gain `labs` and `calcs` (`render`, `navTitle`, `sideNow` null). Both pages live in ui_8c_library.js: `stepLabs`
(`.labs[data-labs=<n>]`, sections `lab:<area>` from `labsGroups()`, which reads `homeLabs()` and resolves aliases; rows
`[data-lib-row="lab:<id>"]`, plus `lab:interpret`; `[data-labs-area]` opens the area) and `stepCalcs` (`.calcs[data-calcs=<n>]`,
section `calc:bedside` from `CALC_ELSEWHERE` plus the interpreter, then one section per group of the calc area; rows
`[data-lib-row="calc:<id>"]`). `fRow` adds `data-f` (the words a row answers to) and `libFilterBox(root, placeholder, key)`
gives `[data-lib-filter=<key>]`, which hides rows and empty sections and shows `[data-lib-none]`.
Home (ui_8_home.js): `homeQuick` is three tiles (`[data-home-ways] [data-home-way="lib|labs|calcs"]`; the library one keeps
`data-home-lib`). `homeDoor` builds `.door.rows`: `.door-grps` of `section.door-grp[data-door-step]` (heading `.door-grp-h`
with `.ds-n` and the step's name) over `.lib-rows.door-rows` of `button.lib-row[data-door-link]`; the count is `.lr-n > .dl-n`;
sub-lines come from `STOP_LINE` or the procedure hub's kicker. The Numbers step is two rows: `calc_acid` and `calc` (opens
`calcs`). The chips of labs stay on screens of 760 px and wider (`.home-labs-wide`, with `[data-home-alllabs]`).
Header views: home, pulm, cc, lib, labs, calcs. Phone tabs: home, lib, labs, calcs, back; `tabNow()` decides which is lit
(side → home; a calc-area page → calcs; a page in `HOME_LABS`, the interpreter and the case bank → labs; otherwise lib).
The library's tools section links to both (`tool:labs`, `tool:calc`). An edition has neither.
Tests: `tests/e2e27.js` (73); e2e15, e2e21, e2e23, e2e25 and e2e2 follow the new tabs.

v8.25, Rounds as a section (ui_8e_rounds.js).
`web/local.json` (git-ignored) may hold `"rounds": { "embed": "rounds/index.html" }`; build.js then sets
`window.__PCD_ROUNDS` in `dist/pft_interpreter.artifact.html` only. At boot `roundsProbe()` fetches that path (http and https
only; the body is canceled) and sets `ROUNDS.ok`; `roundsOn()` is true only then, and never in an edition. While on:
`html[data-rounds]`, a header view `.vw[data-view="rounds"]` (`roundsViews`), the home tile `[data-home-way="rounds"]`
(`data-home-rounds="in"`; `[data-home-ways]` is then "4") and the library row `rounds:open`. Mode `rounds` (`stepRounds`)
shows `#rounds-host` (fixed under the header; `--rounds-top` from `roundsFit`) holding `.rounds-strip` (phones only:
`[data-rounds-back]`, `.rounds-name`, `[data-rounds-own]`) and `iframe.rounds-frame[name="pcd-rounds"]`, created once and
hidden by `roundsLeave()` on every other render. On a phone the header and the tab bar are hidden in this mode. Entering
sets `NAV.hist = false`, because the frame's own moves share the browser's history. Across the boundary, each guarded:
`roundsTheme()` writes the guide's choice to `rounds2.theme` and calls the inner `applyTheme` if it exists; on load the
inner window is given `window.claude` if it has none. Where the page is absent the entries are the link in
`__PCD_LINKS.rounds`, or nothing, and `[data-rounds-off]` says Rounds is not in this copy.
Tests: `tests/e2e28.js` (33), over a local server with a stand-in inner page.

v8.26, a real airway in the navigator (airway_real.js).
`src/airway_real.js` is generated (`extras/airway_real/`, from the AeroPath case 7 airway mask, CC BY 4.0) and is read
after anatomy.js (`/*AIRWAYREAL*/`). It holds the phantom's hollow model thinned to about 85,000 triangles (`R.pos`
uint16 over the bounding box, `R.idx` at `R.ib` bytes an index, `R.groups` = a triangle range for each airway id), a
centerline path for each id with its caliber and `off`, the depth at which it leaves its parent's path, the 21 node
positions and `R.fit`, a landmark fit from the drawn frame to the real one. On load it writes into `TREE3D` (`a`, `b`,
`r`, `path`, `off`, `absent`) and `MEDIASTINUM` (node positions; vessels and blobs through `R.fit`, vessels then pushed
clear of the airway) and keeps the drawn values as `TREE3D_DRAWN` and `MEDIASTINUM.DRAWN`; `AN.REAL.mesh()` decodes
the mesh once. Frame as before: mm, carina at the origin, x toward the patient's left, y anterior, z up.
In ui_4c_tree3d.js lengths and positions go along the path: `t3Path`, `t3At(id, mm)` (point and smoothed direction),
`t3Len`, `t3Off(k)`, `t3KidAt(k, extra)` (a point just inside a kid's own lumen, for labels, aiming and taps),
`t3BackDepth(k)` (pulling back lands just above the opening left), `t3Absent`. `t3RealGeo()` builds one geometry with a
group per id; the outside view is one mesh with three materials (`t3OutMats`), painted by `materialIndex` in
`t3PaintOut`, and a tap finds its id with `t3FaceId(faceIndex)`. The scope view uses the same geometry with the mucosa
colors and no marching cubes. `t3SideKid()` lets `t3Advance` enter a kid that leaves beside the scope (within 9 mm of
its `off`, not within 12 mm of the path's end) when the view is turned toward it. `t3ExportSTL` writes the real mesh,
x toward the patient's right so that the print is not mirrored. With no `AN.REAL` every one of these falls back to the
drawn tubes. ui_4f_ct.js reads `TREE3D_DRAWN` and `MEDIASTINUM.DRAWN`: the CT sections are still the drawn thorax, so
the 3D inset beside them (real airway) and the sections differ slightly.
Tests: `tests/airway.test.js` (the module in node); `tests/e2e7.js` follows the real lengths (seven readouts).

v8.27, acute or chronic? (acid.js `A.timing`, ui_4x_calc.js `acidTimeFig`, widget `acidtime`).
`A.timing({sample, ph, pco2, hco3?, base?})` returns `{need}` or `{error}`, else `{sample, venous, ph, pco2 (arterial or
arterial estimate), hco3, fromGas, kind: racid|ralk|meta|none, r (A.resp), rows, pct, short, expect, steady, usual, base,
meta, notes, verdict: {id, big, cls, text}}`. Venous offsets are in `A.VEN` (pv: pH +0.033, PCO2 −4.4; cv: +0.027, −3.8).
Verdict ids: acute, chronic, between, either, plus-macid, plus-malk, days, baseline (with a usual bicarbonate),
compensation (pH on the far side of 7.40 and the PCO2 within the metabolic rule), normal. Rows: acute, chronic (with `ph2`
and `hco32`, the outpatient figures, when the PCO2 is 45 to 70), base, now; or one `meta` row. `usual` is the PCO2 the usual
bicarbonate implies, or, between the two with no baseline, `(HCO3 − 10 − 0.1 × PCO2) / 0.25` from the two rules.
`A.TEX` are the examples and `A.TSRC` the sources. Screen: `figure[data-at]`, `[data-at-ex]`, `[data-at-above]`,
`[data-at-clear]`, `[data-at-sample]`, `[data-at-in]`, `[data-at-out][data-at-verdict][data-at-kind][data-at-pct]`,
`[data-at-big]`, `[data-at-expect]`, `table[data-at-table]` with `[data-at-row]`, the analyzer's scale (`acidScale` takes an
optional `phC2`), `.at-rows`, `[data-at-notes]`. State lives in `CKS.at`. The analyzer's own compensation step carries the
outpatient caution too. `goSection(topic, title)` in ui_8c_library.js opens a page at a heading; the Calculators row
`calc:acidtime` uses it. Tests: calc.test.js (now 1415), `tests/e2e29.js` (40); e2e27 follows the eleventh bedside row.

v8.28, one color scheme with Rounds; a public copy of the Claude page.
ui_8e_rounds.js: `roundsWant()` is the guide's choice as Rounds spells it (`theme` auto|light|dark; `pal` from `ROUNDS_PAL`:
orange → ut, blue → ohsu). `roundsTheme()` writes it to `rounds2.theme` and `rounds2.pal`, sets `data-theme` on the inner
root itself (Rounds' own `applyTheme` is inside a closure; it is still called if a build exposes it) and calls
`roundsSkin()`, which writes `<style id="pcd-skin">` into the inner head: `:root{…!important}` pinning `ROUNDS_PIN` (Rounds'
variable ← the guide's token: bg, surface, surface2 ← surface-2, ink, mut ← ink-2, rule ← line-strong, rule2 ← line, acc ←
accent, acc-ink, acc-soft, t0 ← tint-a, t1 ← tint-b, t2 ← surface-2, t3 ← accent-soft) and `ROUNDS_PAIR` (sage and tan: the
guide's brand-2 and brand-3 in blue; two constants in orange). `!important` in a stylesheet outranks the inline values
Rounds writes on its root at every route. It runs on load, on a short timer from the frame's creation (so the colors are
in before the first paint where possible), when the guide's `data-theme` or `data-palette` changes and when the system
scheme changes; the frame carries `data-rounds-skin="<palette>:<theme>"`. `roundsHeard()` (a MutationObserver on the inner
root) notices when Rounds' own sheet changed the keys: a mode becomes the guide's theme (`prefSet(THEME_KEY)`,
`applyTheme`), ut or ohsu becomes the guide's palette (`setPalette`), anything else is overwritten by `roundsTheme()`.
build.js: `dist/pcd_public.artifact.html` is the Claude page titled "PulmCrit Daddy Public" with no `__PCD_LINKS`; it gets
`__PCD_ROUNDS` only if `local.json` has `"public": { "rounds": true }`.
Tests: `tests/e2e28.js` (41); its stand-in now keeps colors the way Rounds does.

v8.29, the vessels laid out on the real airway; node patches and EBUS pictures in the scope view.
`airway_real.js` (regenerated by `extras/airway_real/app_pack.py: revise_js`, mesh bytes unchanged) now carries `R.vessels`
(id -> caliber `r` and control points `p`, 192 points in all), `R.blobs` (left atrium, heart) and the node positions; the
landmark fit `R.fit` is gone. On load it writes them into `MEDIASTINUM.vessels` (`pts`, `r`, `lp` rescaled), `.blobs` and
`.nodes`; the drawn ones stay in `MEDIASTINUM.DRAWN` (the CT sections page still reads those). The layout is made by
`extras/airway_real/vessels.py` (rules on the airway's landmarks, then a relaxation against the airway's wall field, the
node spheres and the other vessels; the curve is three.js's own Catmull-Rom through the control points).
ui_4c_tree3d.js: `t3NodePatches()` builds, once, for every node within 5.2 mm of the mesh, the triangles of the real mesh
within reach of it as a small geometry with an alpha on each vertex (darkest over the node, nothing 3.2 mm out);
`t3BuildIn` draws them in the overlay group with a polygon offset, so they follow the overlay switch; `t3NodeAt` also
answers for a patch, but only where the ray meets the wall there first. `t3SonoThumb(id)` takes the svg of `sonoFig` for
the node's station; `t3ViewLabels` shows it (`.an-ebus-thumb`, `data-ebus-thumb="<node>"`) for the nearest patch of this
airway, its parent or a branch that is within 38 mm and in view, beside the node's outline on the side that covers no
opening's label; a click calls `ebusPop`.
Tests: `tests/airway.test.js` (30, seven of them on the layout), `tests/e2e30.js` (11).

v8.30, ECMO revisited: trials with cards, three gases and a weaning read, cannulation drawn and stepped, consoles in their own order, the lab as cases.
`src/ecmo3.js` (loaded after `ecmo2.js`; `build.js`) and `src/ui_4i3_ecmo.js` (after `ui_4i2_ecmo.js`; `build_ui.js`) are new.
Structure: `E.groups` is Introduction (with the new `ecmo_cannulate`), Physiology, At the bedside, The patient, Practice. The table class
`two` became `c2` (`eduTable`): the 2023 utility `.two { display: grid }` had been catching `table.edu-tbl.stk.two`. A page's Sources
heading carries `data-pg-closed`, and `readerSetup` folds any such heading.
Trials: `E.TRIALS` (nine; `id, name, year, n, tag, cite, url, tested, found, pop, arms, incl, excl, primary, caveat, line`), `E.trial(id)`,
widget `ecmotrials` → `figure[data-ecx="trials"]`: rows `[data-tr]` with links `[data-tr-a]`, a pane `[data-tr-pane]` at 1000 px and up
(hover or focus shows, a click chooses), and on narrower screens `[data-tr-more]` opening `[data-tr-card][data-tr-where="inline"]`.
Bedside check: new fields (`phpre popre bepre phpost sopost bepost hco3 be`, and group `wean`: `vfio2 peep pplat vt rr` on VV,
`ne ef vti tdsa cvp` on VA); `E.GAS_COLS/GAS_ROWS/GAS_ID` describe the grid; `E.bedside3(inp)` wraps `E.bedside` and adds the membrane
V′O2 (`xfer`, from typed saturations where given), `vo2body` (Fick), the base excess (`inp.beAsDeficit` flips the sign; worked out by
`E.sbe` when not typed) with findings `bd`, `bex`, `bespread`, then `need`, `wean` (`E.weanRead`: `stage, cls, big, items, next, opt,
need`) and `say`; `E.bedsideText3` is the text that is copied. Screen: `.gg` grid with `.gg-in[data-ecx-in]`, `[data-ecx-be]`,
`[data-ecx-need]`, `section[data-ecx-wean][data-wn-cls]` with `[data-wn-ok]`, `section[data-ecx-say]`.
Cannulation: `ecCfgSvg2`/`ecmoConfigsFig2` (`figure[data-ecmoconfigs="2"]`, `.ec-cfg-grid.v2`, shapes in `EC_CF_SHAPES`);
`E.cannula(inp)` and widget `ecmocannula` (`[data-cn-in]`, `[data-cn-drain]`, `[data-cn-ret]`, `[data-cn-out]`, `[data-cn-d]`).
Consoles: each entry of `E.CONSOLES` may carry `order`, `cols` and `face`; VitalFlow is the eighth. `ecConsPhoto` keeps a picture chosen
from the device in `localStorage` under `pcd.console.photo.<id>` (scaled to 1,100 px, JPEG).
Lab: `E.CASES` (34: `id, src: round|guide|call, ref, mode, title, theme, rules`), `E.THEMES`, `E.LABRULES`, `E.caseOf`. `ecmoLabFig2`
shows `ecShelf` (`[data-ec-view="shelf"]`, cards `[data-ec-pick]`) or the play view (`[data-ec-view="play"][data-ec-kind]`): `ecPlayBar`
(back, the case select `[data-ec-scenario]`, VV/VA in the open circuit), the story (`ecRoundPanel`, `ecGuide` or the new `ecCallPanel`),
the drawing with tappable pump and membrane (`ecDrawNow`, `[data-ec-hot]`), the console and gases, and `ecTray` (`[data-ec-deck]`
`[data-ec-tray]`): chips `[data-ec-add]` and `[data-ec-action]`, controls `[data-ec-ctlk]` with `[data-ec-remove]`. `ecTrayFollow` puts
a dial that a guided move turned into the tray. `ecRules` shows a finished case's rules. `ecToolbar`, `ecDeck`, `ecmoLabFig`,
`ecmoCasesFig`, `ecCfgSvg` and `ecmoConfigsFig` are gone; `ecmo_cases` is an index (`ecmoCasesFig2`).
Glossary: `flowdown`, `baseexcess`, `freehb`, `ratedflow`, `duallumen`.
Tests: `tests/ecmo3.test.js` (71) and `tests/e2e31.js` are new; `ecmo2.test.js` and `v87.test.js` load the three ECMO files.

v8.31, Rounds on the website. `build_desktop.js` writes `window.__PCD_ROUNDS={"embed":"rounds/index.html"}` into `app/index.html` (and
refuses to write a page that carries `__PCD_LINKS` or a claude.ai artifact link). `roundsProbe` then finds `app/rounds/index.html` (http and
https only, so the desktop app is unchanged; `package.json` also leaves `app/rounds/**` out of the desktop package). The standalone file in
`dist` is as before. `app/rounds/index.html` is not built here: it is the finished page of the separate Rounds project, copied in whole
(one self-contained file, no pictures, fonts from Google Fonts), and it is replaced whole when Rounds changes. Do not edit it in place.
`e2e28.js` serves `app/index.html` with and without a stand-in Rounds beside it, and checks the real file for private links.

v8.32, a drive joystick in place of the Advance and Withdraw buttons; the EBUS picture behind a button.
ui_4c_tree3d.js, the joystick: `t3Stick()` makes one element (`.an-stick[data-3d-stick]`: two arrow buttons and a knob) that is
kept in `T3.stickEl` and moved into each redrawn page, as the canvas is; its state is `T3.stick`, the drag is followed on
the window, so a glide goes on through the redraw at a new airway. `t3StickTick(now)`, called from `t3Frame`, moves the
scope through `t3Advance(mm)` / `t3Move(-mm)` (36 mm/s at a full push, dead zone 0.2, the step capped at a quarter second
of travel, a 0.55 s pause after entering an airway) and, once the joystick has been off its vertical, brings `T3.yaw` to
`x` × 1.0 rad at 2.4 rad/s and back to 0 when it is let go. The arrows are buttons: a click is one step (`T3_STEP`); a
press on an arrow that moves more than 8 px becomes a push of the joystick (`t3StickPre`), and the click that may follow
is dropped. Tap or slide is told by movement, not by time, so slow frames cannot turn a tap into a push. The arrow that
advances carries `data-3d-fwd`, the other `data-3d-back` (they swap with "Invert drive", `T3.stickInv`, stored as
`pft.nav.stickInvert`). No `title` on the joystick: the page turns titles into hover notes, which opened over it.
`t3Pad`: `T3.padInv` ("Invert steering", `pft.nav.padInvert`) flips the pad's vertical axis, both ways (drag and knob).
The EBUS button: `t3ViewLabels` finds once a frame the nearest node whose place on the wall is in view and within
`T3_EBUS_REACH` (24 mm; 29 mm for the one in hand) of the tip, in this airway, its parent or a branch, whatever the overlay
switch says: `T3.ebusNear`. `T3.ebusBtn` (`[data-3d-ebus]`, class `lit` when a node is in reach) toggles `T3.ebusShown`;
`t3EbusSync` shows `T3.sono` (`.an-ebus-screen[data-ebus-screen="<node>"]`, the svg of `sonoFig`, a ✕, and a button to
`ebusPop`) in the lower corner away from the node, and `T3.ebusShown` is cleared when that node is no longer the one in
reach. `.an-ebus-thumb` and `t3SonoThumb` are gone.
`window.__pft.t3Aim()` gives yaw, pitch, the arrows' step count and the two EBUS ids, for the tests.
The browser tests of the scope view wait by frames drawn, not by seconds: the test browser has no graphics chip and draws
this page at one to three frames a second.
Tests: `tests/e2e30.js` (rewritten for the button), `tests/e2e32.js` (new: the joystick and the two inversions, mouse and touch).

v8.33, four parts. `src/parts.js` (new, `window.PFT_PARTS`) holds the data: the two introductions (`intro_pulm`, `intro_cc`, a Learn area
`intro`), `ROUNDS_TAGS` and `ROUNDS_TOPICS` (tile or page -> Rounds topic ids and titles), `LAB_DOMAINS` (eleven domains; a row is
`[page, count function, unit]`; presets are not counted as cases), `PURPOSES`, `CALC_PURPOSE` and `SIDE_CALCS`. `SIDES` in `ui_8_home.js`
is re-ordered (intro, anatomy, physiology, then the clinical steps) and gains a tile kind `p:<page>` for a single page; `sideStops` skips
the interpreter, `sideFlow` puts an area's list on the area's own step, and `sideNow` is null on a calculator's page. The home page is
`homeDoor` (a side: its steps, each with links `data-door-link` and counts), `homeCalcDoor`, `homeLabDoor`, `homeRoundsDoor`. `stepLabs`
and `stepCalcs` in `ui_8c_library.js` are rewritten (`labDomains`, `calcItems`, `calcApply`, stars under `pft.calcstar.v1`). Rounds tags:
`roundsGo`, `roundsChips`, `pgRoundsTags` in `ui_8e_rounds.js`; Rounds routes by `#a_<topic>`, and `e2e33.js` checks every tagged id and
title against `app/rounds/index.html`. When Rounds renames a topic, that test fails and `ROUNDS_TOPICS` needs the new title.

v8.34, Ask. `src/ui_8g_ask.js` (new): `ASK_ENGINES` (kinds `anthropic`, `openai`, `gemini`; every engine's address can be changed),
`askRequest` and `askListModels` (the three request forms), `askSend` (holds back a question matching `ASK_PHI`), `askText` (an answer as
text nodes only), `askHits` (pages of the guide on the same words), `stepAsk`, `homeAskRow`. Inside Claude `askSample` takes the page's
`sample` capability and Ask needs no key. Settings are under `pft.ask.v1`; a key is written there only when `remember` is on. Mode `ask`
is drawn by `render`; `#ask` in the header opens it. `askAvail()` is false in an edition and under the desktop app's `pft:` scheme.
`e2e34.js` runs a stub service on a second port and checks headers, addresses, storage, the patient-identifier hold and that markup in an
answer never runs.

v8.35, the report reader. `src/pftread.js` (new; pure, bundled after `parts.js`): `PFT_READ.parse(text)` gives `{ fields, rows, units, tests }`,
each field `{ key: 'spiro.fev1_abs', kind: 'num'|'z'|'sel', value, label, ok, src }`; `headRoles` reads a heading line into column roles;
`triple` finds value, predicted and percent that agree; `linesFromTsv` turns the engine's words and boxes back into lines.
`src/ui_1b_read.js` (new): `readStrip()` at the top of `topCard()`, state `RD`, `rdImageBytes` (gray, stretched, inverted when dark, scaled),
`rdOcr` (a worker from `ocr/worker.js`, beside the page), `rdReview`, `rdApply` (z-scores graded with `P.res`, units set, tests turned on).
`app/ocr/` holds the engine (Tesseract.js core 7.0.0, SIMD and plain builds), the English data and `worker.js`; it is committed, not built,
and excluded from the desktop package. `pftread.test.js` and `e2e35.js` (which draws a made-up report as a picture and reads it with the
real engine).

v8.36, the home page as cards. `homeDoor`, `homeCalcDoor`, `homeLabDoor` and `homeRoundsDoor` each give `partHead`, a `.door-lead` and one
`.door-go` button (`[data-door-go]`); `homeLibDoor(nSaved)` is new (`[data-door="lib"]`, still carrying `[data-home-way="lib"][data-home-lib]`);
a side's lead carries `[data-door-inside]` = its number of chapters. `[data-door-step]`, `[data-door-link]`, `[data-part-chips]`,
`[data-home-calc]` and `[data-home-domain]` no longer exist; tests that used a door's links now use the side page's tiles
(`[data-side-step] [data-home-tile]`). `[data-home-quick]` holds the Ask row alone. `.home-parts { grid-auto-rows: 1fr }`.

v8.37, the form on a phone. `indexRow` gives each `.sg` a `data-s` (from `PHONE_OPT`); at 560px and under `.tsec .ix-seg` is six fixed
columns, `.sg[data-s]` has `font-size: 0` and its `::after` draws `attr(data-s)`, and the row's `.ib` sits at its right edge. At 899px and
under `#pv` is `position: fixed` (above `.tabbar` at 759px and under), `.pv-doc .interp` has `order: -1`; `pvMin` (pref `pft.pvmin.v1`),
`pvToggle`, `pvDock` add `[data-pv-min]` and `[data-pv-gist]` to `.pv-head` and class `min` to `#pv`. `e2e36.js`.

v8.38. `dateParse`, `dateBox(get, set, aria, natAttrs)` (a text box `[data-date-text]` plus the native `input[type=date]` laid invisibly over
a calendar icon; tests fill the native one) for the study date and the prior dates. `PHONE_CH` (choices) and `PHONE_LAB` (row names) give
`data-s`, drawn at 560px and under like the grades. There `--cw` is 44px, `table.ct` is tightened, `.tsec-x` shows a cross. `e2e37.js`.

v8.39, an MRN for a saved read. `src/ui_5b_mrn.js` (new): the vault under `pft.mrn.v1` (`{ v, salt, iter, check, items: { caseId: { iv, ct } } }`),
`mrnUnlock(pass)` (sets the passcode the first time), `mrnPut`, `mrnDrop`, `mrnLock`, `mrnReset`; `MRN.key` and `MRN.open` live in memory only.
`mrnSaveRow()` in `bankSavePanel` (the save waits on `ready()` when an MRN is given and the vault is shut), `mrnBankBar`, `mrnCaseTag`,
`mrnMatch` in `stepBank`/`bankCaseEl`; `mrnScan` (BarcodeDetector where present, then the OCR worker) with `PFT_READ.findMrn`. `e2e38.js`.

v8.40, the words match the inputs. `tests/phrases.test.js` (new, in the unit list) sweeps every grade combination of `spiro`, `vol` and `dlco` in
`std`, `min` and `full`, and the three together, and checks the report with `check(vals, txt)`: nothing entered called "not entered"; no index called
normal, low or high against its grade; a stated severity is the entered one and every graded reduction has one; "normal lung volumes", "normal
spirometry", "normal pulmonary function", "no air trapping", "a normal TLC" only when the indices agree; no choice (and no near-LLN grade) leaves the
report unchanged. It then sets the other inputs one at a time in the setting where each applies. New helpers, all in the engine's shared scope:
`ratioAs`, `ratioFvcAs`, `ratioFvcTlc`, `fevFvcAlso`, `nearNames`, `vaAs`, `hiWord`/`loWord`/`stateWord` (volumes reduced or increased, ratios low or
elevated), `volWith(f, short)` (the lung-volume phrase after a spirometric lead), `nonspecificCause`, `orNames` (facts); `redOne`, `redPair`, `redPairN`,
`bdPost` (sections); `minVolLead` (minimal). The volume pattern gains `kind` `largeNoFrc`, `highTlcHighFrc` and `frcHigh`, and `rvtlcWord`, `restName`,
`restWord`, `restHigh`, `restKnown`, `fracPhrase`, `off`/`offIs` (every other entered index that is not normal). `spiroPattern` returns `noratio` when
only FEF25-75% or liters were entered; `sp.any` counts FEF25-75%. `integrated.all_normal` and `patterns.isolated_low_dlco` use the strict volume test.
Phone CSS: the "v8.40" block (`--cw: 38px`, 22px number boxes, a one-line section title with `.tsec-ql[data-s]`). `e2e39.js`.

v8.41, the note writer. `src/note.js` (new; `PFT_NOTE`, in the page beside `hemocalc.js`): the lists (`TYPES`, `ROS`, `EXAM` with each system's normal
line, `VITALS`, `LABS`, `STUDIES`, `HISTORY`, `SYSTEMS`, `CLOSING`), `blank(type)`, `isEmpty(n)`, `filled(n)` and `text(n)`, the note as plain text. It
has no storage, no request and no clock. `src/ui_8h_note.js` (new, after `ui_8g_ask.js`): `NOTE = { n, open }` is the only place the note lives;
`stepNote()` draws the page for the mode `note`; `ntArea`/`ntInput` write each keystroke into `NOTE.n` and call `noteRefresh()`, which repaints the
`<pre id="nt-pre">`, the line count, the Copy buttons and the filled dots without redrawing the form (so the cursor stays where it is);
`ntProblemsDraw()` redraws only the problem list; `noteType()` and `noteClear()` redraw the page. `NT_QUIET` is the set of marks on every box
(`autocomplete="off"`, `spellcheck="false"`, the writing assistants' opt-outs). `noteCopy()` tries the clipboard, then `legacyCopy`, then selects the
note. `ntTwoStep()` makes a button ask once (Clear; Remove on a problem that holds something). A `beforeunload` question is asked when the note is not
empty, except in the desktop app, where the same answer would keep its window from closing. Registered in `render()`, `navTitle()` (which now names Ask
too), `sideNow()`, `tabNow()`, the header (`#note` in `template.html`) and `stepHome()` (`homeNoteRow()`; the list under the doors is now
`[data-home-quick]` with the count of its rows). An edition has none (`noteAvail()`). CSS: the "v8.41" block (`.nt-*`; two columns from 1080px with the
note sticky; 16px boxes under 760px). `tests/note.test.js` (new, in the unit list) checks the text of a full H&P and a progress note line by line, the
single parts, the plan by system, and reads `note.js` and `ui_8h_note.js` for any word of storage or of a request (`localStorage`, `prefSet`, `fetch(`,
`claude.use` and the rest) and fails if one appears. `e2e40.js` writes a note in the browser, reads it back, copies it, and
checks that nothing typed is in the device's storage, a cookie, the address or the history entry and that no request was made.

v8.42, the chest tube lab. `src/ctube.js` (new; `PFT_CTUBE`, in the page after `sed2.js`): `unit(o)` (what the reader controls: `water`, `tube`, `suction`, `wall` 0 to 3, `dial`, `clamp`), `scene(o)`
(the patient and the tubing: `leak` 0 to 7, `mode` spont or ppv, `blocked`, `up`, `ml`, `fluid`, `sys`), and `read(u, s)`, which returns `float`, `applied`, `meter`, `pattern`, `swing`, `level`,
`negativity`, `portShut`, `danger` (`noseal`, `tension`, `blocked`) and `says` (the read-out, as pairs). `CASES` are the four patients; a step has `phase`, `ask`, `learn`, `src` and either `opts`
(`v`: best, ok or no) or, for a job, `goal(u, r)`, `hint(u, r)` and `done`; `unit: null` means no unit is in use yet; `after` is laid over the unit or the scene once the step is answered. `SRC` is
the short name of each source. The page (`topic`) joins `PFT_PROC.learnTopics`, the pleura group and the pleura hub after `proc_ctube`, and is put first in that page's links. `src/ui_4v2_ctube.js`
(new, after `ui_4v_proc.js`): `CTS` holds the walk for the visit; `ctubeLabFig()` is the walk, `ctubeUnitFig()` the unit on its own, `ctUnitSvg()` the drawing (the water's level and swing are CSS
custom properties `--ct-mid`, `--ct-a`, `--ct-b` on the water, set through the style object; bubbles and swing stop under reduced motion), `ctSiteSvg()` the chest, `ctControls()` the buttons,
`ctSays()` the read-out and warnings; `ctubeWidget()` is in the widget chain of `ui_4_learn.js`. The lab is in `HOME_LABS` and in a new domain of `LAB_DOMAINS` (`parts.js`). CSS: the "v8.42" block
(`.ct-*`); on a narrow screen a choice reads question, options, answer, unit, and a job reads question, unit, buttons, answer, read-out (`display: contents` on `.ct-left`, with `order`).
`tests/ctube.test.js` (new, in the unit list; 264) checks the model over its settings and, for every job, all 320 settings of the unit: the job can be done, is not done at the start, is never done
by a dangerous setting, and every unfinished setting gets an answer. `e2e41.js` (51) walks the first patient to the end in the browser, then the ventilated patient, the unit on its own, a phone,
reduced motion, dark theme and the shared edition. Older suites that count the guide were brought up to date: twelve lab domains, 46 lab pages, 152 cases, 224 library pages, 27 procedure pages
(e2e16, 17, 19, 20, 21, 27, 33), and the shared edition's size guard moved from 8.8 to 8.9 MB (e2e23), because the edition carries the guide's code.

v8.43, the ACLS buddy. `src/acls.js` (new; `PFT_ACLS`, in the page after `ctube.js`): the arrest is a record of timed events (`{t, k, x}`; `k` is start, shock, noshock, rosc, rearrest, epi, amio, lido,
access, airway, note or end) and `state(rec, now)` reads it: `elapsed`, `cycleLeft` and `checkDue` (two minutes, `CYCLE_S`), `path` (shock or noshock), `step` (access, epi, anti or causes: what this
cycle is for), the counts, and `epiStatus` (later, now, wait, window from `EPI_LO_S` 180 s, due from `EPI_HI_S` 300 s). `prompt(rec, now)` words the "now" card (`phase` ready, check, cpr, rosc or
ended; `tasks`); access is asked for until it is logged or a drug has been given. `rows(rec)` and `text(rec, now)` are the record; `lido`, `dopa` and `procMax` work a dose out from a weight;
`tachy(sel, wt)` and `brady(sel, wt)` return the card for the answers so far (`ask` names the next question); `atropine(rec, now)` counts to `ATRO_MAX`. `REF` holds the folded lists, `ROSC` the ticks.
The page (`topic`) joins `PFT_PROC.learnTopics` and is first in the heart group and hub. `src/ui_4w2_acls.js` (new, after `ui_4z_sed.js`, whose `srClock`, `srPrime`, `srWake` and `SD.ac` it uses):
`ACS` holds the pathway shown and the answers; the record is in `localStorage` (`pcd.acls.v1`: `ev`, `atro`, `tick`, `wt`), the two sound choices in `pcd.aclssound.v1`. `aclsFig()` draws the toggle
and one panel (`acArrest`, `acTachy`, `acBrady`, `acRosc`); a one-second tick moves the clocks in place and redraws only when `acSig()` changes (the phase, the tasks, epinephrine's or atropine's
status), which is also when `acBeep()` sounds. `acMetro()` schedules clicks on the audio clock and is started after the figure is on the page (a call made during a redraw finds no figure and would
stop it). `acDo()` drops a second event of the same kind within 1.5 s. `homeAclsRow()` is in the home page's top section, after the search box; it says when a code is running. CSS: the "v8.43"
block (`.ac-*`); secondary text is `--ink-2`, not `--muted`, so that it passes 4.5:1 on the tinted cards in both themes; on a phone the toggle shows short names and the card, the rhythm buttons
and the drugs fit one screen. `tests/acls.test.js` (new; 86) runs scripted codes through `state` and `prompt` second by second and checks every number of the lists against the 2025 algorithms.
`e2e42.js` (87) runs a code in the browser against a clock the test owns: both sides of the algorithm, the two-minute call, epinephrine's window, a double tap, the other pathways with the clock
running, a reload in the middle, ROSC and a second arrest, Copy, End and Clear, what is kept and that nothing is sent, the metronome and alerts (a stand-in audio context counts the tones), a
phone, both themes' contrast, and the shared edition. Older suites that count the guide were brought up to date: 47 lab pages, 225 library pages, 28 procedure pages, five entries in the heart
group, 37 labs on the critical care side (e2e16, 17, 19, 20, 21, 33).

v8.44, the ACLS buddy's tree and checklists. `src/acls.js`: `TODO` (five items done once: `id`, `label`, `due` in seconds of the arrest, and `ev` for the two that are the record's own events, access and
airway) and `todo(rec, now, own)`, which returns `open`, `closed` and `overdue`; an item is closed by a `task` event (`x` is its id, or `own:<text>` for the reader's own), by a `skip` event, by its
own event, or by the record itself (`auto`: the pads once a shock or no-shock is logged, access once a drug is). `CAUSES` (id, name, where to look) and `causes(rec, now)`: ticked by `cause` events since
the last `causes0`; `due` from `CAUSE_DUE_S`. `still(rec, now, own)` names what is overdue, and `prompt()` carries it as `still` while the code runs. `TREE` holds the words of the drawing and
`tree(rec, now)` says where the code is (`at`: start, check, s1 to s3, n1, n2, rosc or end), how often each step has been passed (`seen`) and the count-down. `ownItems()` tidies the reader's list
(twelve at most, forty letters each). `src/ui_4w2_acls.js`: `acTreeSvg()` draws the tree in a 340 by 496 box (lines first, then the steps; the lit step holds `#ac-tree-left`, which the tick moves);
`acTodo()` and `acCauses()` are the lists; `acBack()` takes an entry out of the record to put an item back; the reader's own items are in `localStorage` (`pcd.aclslist.v1`) and the tree switch is
`tree` in `pcd.aclssound.v1` (unset: shown from 760px). `acSig()` now includes what is overdue, so the page redraws and sounds when an item falls due. `acDo()` compares `x` as well as `k` before it
drops a double tap. Access and the airway left the drug buttons for the to-do list and keep `data-ac-do`. CSS: the "v8.44" block (`.ac-main`, `.ac-tree`, `.ac-node`, `.ac-todo`, `.ac-causes`); from
1100px the tree is a second column; below that `.ac-left` is `display: contents` and the order is card, rhythm buttons, tree; under 760px the card's task list is hidden while the tree is on.
`tests/acls.test.js` (now 125) adds the list, the causes, `still` and the tree over scripted codes. `e2e43.js` (new; 50) runs them in the browser: the tree through a code that changes sides, the
overdue alert and the card's "Still to do", set aside and put back, own items across a reload, the ten causes, a phone, and the contrast of every word of the drawing and the lists in both themes.
`e2e42.js` was brought up to date (87), and the shared edition's size guard moved from 8.9 to 9.0 MB (e2e23).

v8.45, the ACLS buddy's energies and words. `src/acls.js`: `joules(v)` reads a typed list (50 to 360 J, each once, rising, six at most) and `energy(v, n)` returns the energy of shock `n` (`set`,
`j`, `text`, `short` for the tree, `fine` for the card), or the guideline's range when nothing is entered. `calls(rec, now, own, jv)` returns the words for the moment (`lines`) and `pre`, true in the
last `PRE_S` seconds before a rhythm check; `recap(rec, now)` is the summary sentence; after `STOP_ASK_S` the rhythm check adds the question for the room. An order is not repeated for an item set
aside on the to-do list. `tree()` now also returns `lines.s3`, the antiarrhythmic step with the dose that is next. `src/ui_4w2_acls.js`: `acJoules()` is the field (its value is `j` in
`pcd.aclssound.v1`); `acSay()` the strip, a `details` whose fold is `say` in the same place (stored only when the reader changes it); `acTreeSvg(T, E)` is 340 by 524 with the energy under the shock
side's name and a four-line third step. `acSig()` carries `pre` and the words, so the page redraws when they change and sounds once at thirty seconds. `acClear()` no longer keeps the weight. The
left column is now card, rhythm buttons, words, drugs, counters; under 760px the drugs come before the words, and with the tree on below 1100px the order is card, buttons, tree, drugs, words,
counters. CSS: the "v8.45" block. `tests/acls.test.js` (now 156) adds the energies, every set of words over scripted codes, the recap and the tree's doses. `e2e44.js` (new; 39) enters energies,
runs a code and reads the card, the button, the tree and the words at each step, the thirty-second call and its alert, the fold, Clear, a reload, twenty minutes, a phone and both themes.
`e2e42.js` was brought up to date for the drug buttons' routes and the cleared weight.

v8.46, American spelling. One pass over `src/` (JavaScript, the template and the style sheet), the tests, the phrase catalog (`catalog/`, from which `build_catalog.js` reproduces `engine_1a_catalog.js`
byte for byte), the build scripts, both READMEs and `extras/airway_real/`: about 2,880 words changed, by a word map of some 290 entries applied to whole words only, so that program names and data keys
change everywhere together (`A.analyze`, `.center`, `caliber`, `centerline` in `airway_real.js` and the scripts that make it). Left alone: string literals that are references (a DOI, a PMID, a
URL, or a journal's year;volume), so titles stay as published; data blobs; camelCase program names; short internal keys (`haemo`, `oesoph`, `haem`, `rsi_haemo`, `sec-haemo`); the trial name OPTIMISE;
and `vendor/`. Topic ids did not change. `terms.js` keeps the British spelling of a term as a second spelling to recognize. Six tests that used to forbid American spelling in the running text now
forbid British spelling (`rsi`, `sed`, `calc`, `proc`, `buddy`, `ecmo2`; they are marked "American spelling (v8.46)"), and `sed.test.js` still forbids British drug names. New text is written in
American spelling.
