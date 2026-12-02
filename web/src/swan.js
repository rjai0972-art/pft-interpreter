/* ------------------------------------------------------------------ floating the Swan: the route in three dimensions
   The path a pulmonary artery catheter takes, as geometry: the neck and arm veins, the venae cavae, the right atrium, the
   tricuspid valve, the right ventricle and its outflow tract, the pulmonic valve, the pulmonary trunk, the right pulmonary
   artery and the lower-lobe artery where the balloon wedges. Every length and calibre is a published adult average (ANAT
   lists each with its source). The check on the model is that the textbook insertion depths fall out of it: from the right
   internal jugular the cavo-atrial junction comes at about 17 cm, the tricuspid valve at 22, the pulmonic valve at 33 and
   the wedge at 47–48 with a full balloon.
   Pure functions, no drawing: the lumen as an implicit field (negative inside) for the mesher, the routes by access site,
   where the tip is for a depth at the hub, what the balloon does there, which pressure the tip records, and the rules of
   the float (inflate in the atrium, advance with the balloon up, withdraw with it down, never advance or over-inflate a
   wedged balloon). Body coordinates in centimetres: x toward the patient's left, y anterior, z superior; the midline is
   x = 0 and the centre of the right atrium is near z = 0. */
(function (root) {
  'use strict';
  const HEMO = root.PFT_HEMO;
  const clamp = (v, lo, hi) => (v < lo ? lo : (v > hi ? hi : v));
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a) => Math.sqrt(dot(a, a)), unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const mirror = (p) => [-p[0], p[1], p[2]];

  /* ---------------- the landmarks ---------------- */
  const J = {
    rSkin: [-4.9, 4.8, 18.0], rIj0: [-4.3, 3.6, 17.2], rIj1: [-3.9, 3.2, 14.4], angR: [-3.3, 3.0, 11.8],
    rScSkin: [-8.2, 5.4, 11.2], rSc0: [-6.4, 3.5, 11.7], rSc1: [-8.4, 3.4, 11.4], rAx: [-10.8, 2.6, 10.6],
    lBc1: [0.4, 2.7, 10.7], conf: [-2.7, 2.4, 9.4], svc1: [-2.9, 1.2, 6.0], caj: [-3.3, 0.0, 2.5],
    raC: [-3.9, 0.2, 0.2], ra1: [-3.8, 0.1, 0.4], ra2: [-3.2, 0.7, -0.6], raa: [-2.6, 1.9, 1.7],
    tv: [-1.8, 1.3, -0.9], rv1: [0.3, 2.1, -1.9], rv2: [2.0, 3.0, -2.4], rv3: [2.9, 3.5, -1.3], rvApex: [4.4, 2.8, -3.6],
    rvot1: [2.9, 3.6, 0.6], rvot2: [2.6, 3.4, 2.2], pv: [2.2, 2.9, 3.6],
    mpa1: [2.3, 1.2, 5.2], bif: [1.9, -0.9, 6.3], rpa1: [0.2, -2.0, 6.2], rpa2: [-2.0, -2.6, 5.9], hil: [-4.0, -2.8, 5.4],
    il1: [-5.2, -3.2, 3.6], il2: [-5.9, -3.8, 1.6], ll1: [-6.6, -4.6, -0.4], ll2: [-7.4, -5.6, -2.4], seg: [-8.0, -6.2, -4.0],
    ta1: [-5.2, -2.4, 7.4], ta2: [-6.4, -2.2, 9.2], ml1: [-6.8, -1.8, 2.6], bas2: [-5.6, -5.7, -2.6],
    lpa1: [3.9, -2.9, 7.0], lpa2: [5.6, -4.2, 5.6], lpa3: [6.4, -5.0, 2.8],
    ivc0: [-3.7, -0.6, -1.8], ivc1: [-3.6, -1.2, -5.0], ivc2: [-3.2, -1.6, -14.0],
    cs0: [-2.7, -0.5, -1.3], cs1: [-1.0, -1.8, -1.2], cs2: [0.8, -2.6, -0.9]
  };
  [['angR', 'angL'], ['rIj0', 'lIj0'], ['rIj1', 'lIj1'], ['rScSkin', 'lScSkin'], ['rSc0', 'lSc0'], ['rSc1', 'lSc1'], ['rAx', 'lAx']].forEach(q => { J[q[1]] = mirror(J[q[0]]); });
  const RA_R = [1.85, 1.9, 2.3], RAA_R = [1.0, 0.8, 0.9];
  /* the left ventricle with the septum, as the solid the right ventricle wraps round */
  const LV = { base: [0.6, -2.6, 0.4], apex: [8.0, 1.0, -4.8], c: [4.4, -1.1, -2.3], A: 5.0, B: 2.9 };
  LV.u = unit(sub(LV.apex, LV.base));

  /* ---------------- the lumen, as a field ----------------
     Round cones (a capsule whose radius runs from ra to rb) and two ellipsoids, joined with a smooth minimum so that the
     junctions are fillets, not creases. The right ventricle is the union of an inflow cone and the outflow tract with the
     septum carved out of it, and coarse trabeculation below the infundibulum. */
  const cone = (zone, a, b, ra, rb) => ({ zone: zone, a: J[a] || a, b: J[b] || b, ra: ra, rb: rb });
  const VEINS = [
    cone('vein', 'rIj0', 'rIj1', 0.66, 0.68), cone('vein', 'rIj1', 'angR', 0.68, 0.7), cone('vein', 'rAx', 'rSc1', 0.5, 0.55), cone('vein', 'rSc1', 'rSc0', 0.55, 0.56), cone('vein', 'rSc0', 'angR', 0.56, 0.62),
    cone('vein', 'angR', 'conf', 0.7, 0.75),
    cone('vein', 'lIj0', 'lIj1', 0.6, 0.62), cone('vein', 'lIj1', 'angL', 0.62, 0.66), cone('vein', 'lAx', 'lSc1', 0.5, 0.55), cone('vein', 'lSc1', 'lSc0', 0.55, 0.56), cone('vein', 'lSc0', 'angL', 0.56, 0.62),
    cone('vein', 'angL', 'lBc1', 0.68, 0.7), cone('vein', 'lBc1', 'conf', 0.7, 0.75),
    cone('vein', 'conf', 'svc1', 1.0, 1.0), cone('vein', 'svc1', 'caj', 1.0, 1.05),
    cone('vein', 'ivc0', 'ivc1', 1.05, 1.0), cone('vein', 'ivc1', 'ivc2', 1.0, 0.95),
    cone('vein', 'cs0', 'cs1', 0.6, 0.5), cone('vein', 'cs1', 'cs2', 0.5, 0.4)
  ];
  const RVC = [cone('rv', 'tv', 'rvApex', 1.55, 0.85), cone('rv', [2.2, 3.1, -2.2], 'rvot1', 1.45, 1.3), cone('rv', 'rvot1', 'pv', 1.3, 1.12)];
  const PAS = [
    cone('pa', 'pv', 'mpa1', 1.2, 1.25), cone('pa', 'mpa1', 'bif', 1.25, 1.22),
    cone('pa', 'bif', 'rpa1', 1.0, 0.94), cone('pa', 'rpa1', 'rpa2', 0.94, 0.92), cone('pa', 'rpa2', 'hil', 0.92, 0.9),
    cone('pa', 'hil', 'ta1', 0.55, 0.5), cone('pa', 'ta1', 'ta2', 0.5, 0.36),
    cone('pa', 'hil', 'il1', 0.74, 0.7), cone('pa', 'il1', 'il2', 0.7, 0.6), cone('pa', 'il1', 'ml1', 0.42, 0.3),
    cone('pa', 'il2', 'll1', 0.6, 0.5), cone('pa', 'll1', 'll2', 0.5, 0.42), cone('pa', 'll2', 'seg', 0.42, 0.2), cone('pa', 'll1', 'bas2', 0.4, 0.26),
    cone('pa', 'bif', 'lpa1', 1.05, 1.0), cone('pa', 'lpa1', 'lpa2', 1.0, 0.8), cone('pa', 'lpa2', 'lpa3', 0.8, 0.55)
  ];
  const prep = (c) => { const d = sub(c.b, c.a); return { zone: c.zone, ax: c.a[0], ay: c.a[1], az: c.a[2], dx: d[0], dy: d[1], dz: d[2], l2: dot(d, d) || 1e-9, ra: c.ra, dr: c.rb - c.ra, rmax: Math.max(c.ra, c.rb) }; };
  const PV_ = VEINS.map(prep), PR_ = RVC.map(prep), PP_ = PAS.map(prep);
  function coneD(x, y, z, c) {
    const px = x - c.ax, py = y - c.ay, pz = z - c.az;
    let t = (px * c.dx + py * c.dy + pz * c.dz) / c.l2; t = t < 0 ? 0 : (t > 1 ? 1 : t);
    const qx = px - c.dx * t, qy = py - c.dy * t, qz = pz - c.dz * t;
    return Math.sqrt(qx * qx + qy * qy + qz * qz) - (c.ra + c.dr * t);
  }
  const ellD = (x, y, z, c, r) => { const u = (x - c[0]) / r[0], v = (y - c[1]) / r[1], w = (z - c[2]) / r[2]; return (Math.sqrt(u * u + v * v + w * w) - 1) * Math.min(r[0], r[1], r[2]); };
  const smin = (a, b, k) => { const h = k - Math.abs(a - b); return h > 0 ? Math.min(a, b) - h * h / (4 * k) : Math.min(a, b); };
  function lvD(x, y, z) { const px = x - LV.c[0], py = y - LV.c[1], pz = z - LV.c[2], s = px * LV.u[0] + py * LV.u[1] + pz * LV.u[2], r2 = Math.max(0, px * px + py * py + pz * pz - s * s); return (Math.sqrt(s * s / (LV.A * LV.A) + r2 / (LV.B * LV.B)) - 1) * LV.B; }
  const group = (list, x, y, z, k) => { let d = 1e9; for (let i = 0; i < list.length; i++) d = smin(d, coneD(x, y, z, list[i]), k); return d; };
  const veinD = (x, y, z) => group(PV_, x, y, z, 0.35);
  const raD = (x, y, z) => smin(ellD(x, y, z, J.raC, RA_R), ellD(x, y, z, J.raa, RAA_R), 0.5);
  function rvD(x, y, z) {
    let d = group(PR_, x, y, z, 0.7);
    if (d < 1.2) {
      const w = clamp((1.2 - z) / 2.2, 0, 1);           // trabeculated below the infundibulum, smooth above it
      d += 0.11 * w * Math.sin(2.7 * x + 0.5) * Math.sin(3.1 * y + 1.1) * Math.sin(2.4 * z + 2.0);
      d = Math.max(d, -lvD(x, y, z));                   // the septum bulges into it
    }
    return d;
  }
  const paD = (x, y, z) => group(PP_, x, y, z, 0.3);
  /* negative inside the blood; the four parts joined with fillets */
  function field(x, y, z) { return smin(smin(veinD(x, y, z), raD(x, y, z), 0.45), smin(rvD(x, y, z), paD(x, y, z), 0.3), 0.45); }
  function zoneAt(x, y, z) { const d = [veinD(x, y, z), raD(x, y, z), rvD(x, y, z), paD(x, y, z)]; let b = 0; for (let i = 1; i < 4; i++) if (d[i] < d[b]) b = i; return ['vein', 'ra', 'rv', 'pa'][b]; }
  const BOX = { lo: [-12.4, -7.4, -15.2], hi: [12.4, 6.0, 18.6] };

  /* ---------------- the anatomy around it (drawn faint, for orientation) ---------------- */
  const ribs = [];
  [[10.4, 15.0, 6.0], [7.4, 13.4, 9.0], [4.0, 11.2, 11.0], [1.0, 8.8, 12.2], [-1.6, 6.2, 12.8], [-3.8, 3.6, 13.2], [-5.6, 1.0, 13.4]].forEach((R, n) => {
    [-1, 1].forEach(side => { const pts = []; for (let i = 0; i <= 14; i++) { const t = i / 14, th = Math.PI * t, k = t * t * (3 - 2 * t); pts.push([side * (2.0 + (R[2] - 2.0) * Math.sin(th) + 0.4 * (1 - t)), -2.4 - 7.6 * Math.cos(th), R[1] + (R[0] - R[1]) * k]); } ribs.push({ n: n + 1, side: side < 0 ? 'R' : 'L', path: pts }); });
  });
  const GHOST = {
    aorta: { path: [[0.9, 0.9, 1.8], [-0.4, 1.0, 4.8], [-0.3, 0.2, 7.8], [0.8, -1.6, 9.4], [2.6, -4.2, 8.4], [3.0, -5.8, 4.5], [2.4, -6.3, -5.0], [1.6, -6.5, -14.0]], r: [1.6, 1.5, 1.45, 1.4, 1.3, 1.25, 1.2, 1.1] },
    lv: LV, la: { c: [0.9, -3.9, 1.6], r: [2.5, 1.7, 2.2] },
    trachea: { path: [[0, -2.2, 18.5], [0, -3.0, 12.0], [0, -3.6, 7.6]], r: 0.95 },
    rmb: { path: [[0, -3.6, 7.6], [-2.2, -3.9, 6.4], [-4.2, -4.2, 5.0]], r: 0.7 }, lmb: { path: [[0, -3.6, 7.6], [2.4, -4.2, 6.2], [4.8, -4.6, 4.6]], r: 0.62 },
    sternum: [{ c: [0, 5.9, 10.0], s: [5.6, 1.2, 4.8] }, { c: [0, 6.2, 1.5], s: [3.6, 1.0, 12.2] }],
    clavicles: [-1, 1].map(s => [[s * 2.4, 5.6, 12.4], [s * 6.5, 6.0, 12.9], [s * 11.0, 4.2, 13.6], [s * 15.5, 2.4, 14.4]]),
    ribs: ribs, spine: { path: [[0, -9.6, 18.5], [0, -10.2, 4.0], [0, -9.6, -14.0]], r: 1.7 },
    lungs: [{ side: 'R', c: [-8.2, -1.7, 3.0], r: [5.0, 6.9, 11.8] }, { side: 'L', c: [8.6, -2.1, 3.4], r: [4.6, 6.7, 11.4] }]
  };
  /* the two valves the balloon crosses: centre, the direction of flow, the annular radius */
  const VALVES = {
    tv: { name: 'Tricuspid valve', c: J.tv, n: unit(sub(J.rv1, J.ra2)), r: 1.45, opens: 'diastole' },
    pv: { name: 'Pulmonic valve', c: J.pv, n: unit(sub(J.mpa1, J.rvot2)), r: 1.1, opens: 'systole' }
  };
  /* how far open (0–1) at a phase of the beat (0 at the R wave); tm from PFT_WAVES.timing, or the 75/min defaults */
  function valveOpen(id, phase, tm) {
    tm = tm || { T: 0.8, pep: 0.09, rvet: 0.335 };
    const t = (((phase % 1) + 1) % 1) * tm.T, s0 = tm.pep, s1 = tm.pep + tm.rvet, ramp = 0.045;
    const sys = clamp((t - s0) / ramp, 0, 1) * clamp((s1 - t) / ramp, 0, 1);
    if (id === 'pv') return sys;
    const dia = t < s0 ? clamp((s0 - 0.03 - t) / ramp, 0, 1) : clamp((t - (s1 + 0.06)) / ramp, 0, 1);   // shut through isovolumic contraction and relaxation
    return dia;
  }

  /* ---------------- the zones along the route ---------------- */
  const ZONES = {
    sub: { name: 'Skin and introducer', short: 'Sheath', cls: 'vein', pos: 'ra' },
    ijv: { name: 'Right internal jugular vein', short: 'R IJ', cls: 'vein', pos: 'ra', size: '13.5 mm wide supine, 15.5 mm head-down' },
    lscv: { name: 'Left subclavian vein', short: 'L SCV', cls: 'vein', pos: 'ra' },
    rscv: { name: 'Right subclavian vein', short: 'R SCV', cls: 'vein', pos: 'ra' },
    rbcv: { name: 'Right brachiocephalic vein', short: 'R BCV', cls: 'vein', pos: 'ra', size: '2.5 cm long' },
    lbcv: { name: 'Left brachiocephalic vein', short: 'L BCV', cls: 'vein', pos: 'ra', size: '6 cm long' },
    svc: { name: 'Superior vena cava', short: 'SVC', cls: 'vein', pos: 'ra', size: '7 cm long, 2 cm wide' },
    below: { name: 'Femoral and iliac veins, lower IVC', short: 'Below', cls: 'vein', pos: 'ra' },
    ivc: { name: 'Inferior vena cava', short: 'IVC', cls: 'vein', pos: 'ra', size: 'up to 2.1 cm wide' },
    ra: { name: 'Right atrium', short: 'RA', cls: 'ra', pos: 'ra', size: '4.6 cm long, 3.7 cm across' },
    rv: { name: 'Right ventricle', short: 'RV', cls: 'rv', pos: 'rv', size: '7 cm base to apex, 3.1 cm at the base' },
    rvot: { name: 'RV outflow tract', short: 'RVOT', cls: 'rv', pos: 'rv', size: '26 mm narrowing to 22 mm' },
    mpa: { name: 'Main pulmonary artery', short: 'Main PA', cls: 'pa', pos: 'pa', size: '5 cm long, 25 mm wide' },
    rpa: { name: 'Right pulmonary artery', short: 'R PA', cls: 'pa', pos: 'pa', size: '19 mm wide' },
    il: { name: 'Right interlobar artery', short: 'Interlobar', cls: 'pa', pos: 'pa', size: 'up to 16 mm wide' },
    ll: { name: 'Right lower-lobe artery', short: 'Lower lobe', cls: 'pa', pos: 'pa', size: 'about 10 mm wide in this model' },
    seg: { name: 'Segmental artery', short: 'Segmental', cls: 'pa', pos: 'pa', size: 'about 5 mm wide in this model' }
  };
  /* r is the radius of the lumen from this point on; rIn, where it differs, the radius of the stretch that ends here */
  const node = (p, zone, r, mark, rIn) => ({ p: J[p] || p, zone: zone, r: r, mark: mark || null, rIn: rIn === undefined ? r : rIn });
  /* from the cavo-atrial junction on, every route from above is the same */
  const HEART = [node('ra1', 'ra', 1.85), node('ra2', 'ra', 1.6), node('tv', 'rv', 1.5, 'tv'), node('rv1', 'rv', 1.4), node('rv2', 'rv', 1.3), node('rv3', 'rvot', 1.3),
    node('rvot1', 'rvot', 1.3), node('rvot2', 'rvot', 1.2), node('pv', 'mpa', 1.2, 'pv', 1.1), node('mpa1', 'mpa', 1.25), node('bif', 'rpa', 0.98, 'bif', 1.22), node('rpa1', 'rpa', 0.94), node('rpa2', 'rpa', 0.92),
    node('hil', 'il', 0.74, 'hilum', 0.9), node('il1', 'il', 0.7), node('il2', 'll', 0.6), node('ll1', 'll', 0.5), node('ll2', 'seg', 0.42), node('seg', 'seg', 0.2)];
  const CAVA = [node('conf', 'svc', 1.0, 'conf'), node('svc1', 'svc', 1.0), node('caj', 'ra', 1.0, 'caj')];
  const ROUTES = {
    rij: { name: 'Right internal jugular', short: 'Right IJ', why: 'The straightest line to the tricuspid valve: the usual first choice.', offset: 0, bookRa: [15, 20], bookNote: 'Bootsma 2022: RA about 20, RV 30–35, PA 40–45, wedge 50 cm. Add 5 cm from the left internal jugular.',
      nodes: [node('rSkin', 'sub', 0.2, 'skin'), node('rIj0', 'ijv', 0.66), node('rIj1', 'ijv', 0.68), node('angR', 'rbcv', 0.7, 'angle')].concat(CAVA, HEART) },
    lsc: { name: 'Left subclavian', short: 'Left SC', why: 'The catheter’s own curve follows the long left brachiocephalic vein into the cava: the second choice.', offset: 0, bookRa: [10, 20], bookNote: 'Published as 10–15 cm for a subclavian approach and about 20 cm in another series; the left side is the longer.',
      nodes: [node('lScSkin', 'sub', 0.2, 'skin'), node('lSc0', 'lscv', 0.56), node('angL', 'lbcv', 0.68, 'angle'), node('lBc1', 'lbcv', 0.7)].concat(CAVA, HEART) },
    rsc: { name: 'Right subclavian', short: 'Right SC', why: 'Short, but the catheter must turn a sharp corner into the cava and kinks there more often.', offset: 0, bookRa: [10, 15], bookNote: 'Published as 10–15 cm to the right atrium.',
      nodes: [node('rScSkin', 'sub', 0.2, 'skin'), node('rSc0', 'rscv', 0.56), node('angR', 'rbcv', 0.7, 'angle')].concat(CAVA, HEART) },
    fem: { name: 'Right femoral', short: 'Femoral', why: 'From below the tip points at the atrial roof, not the valve: it often needs a loop in the atrium, and fluoroscopy.', offset: 26, bookRa: [30, 40], bookNote: 'Published as 30–40 cm to the right atrium. The model starts in the IVC; the first 26 cm of catheter lie below it.',
      nodes: [node('ivc2', 'ivc', 0.95, 'skin'), node('ivc1', 'ivc', 1.0), node('ivc0', 'ra', 1.05, 'caj'), node([-3.9, 0.0, 0.7], 'ra', 1.85), node([-3.2, 0.8, 0.1], 'ra', 1.6)].concat(HEART.slice(2)) }
  };
  const ROUTE_ORDER = ['rij', 'lsc', 'rsc', 'fem'];
  /* a smooth, densely sampled path through the nodes (Catmull–Rom), with the length run so far at every sample */
  const STEP = 0.2, built = {};
  function path(id) {
    if (built[id]) return built[id];
    const R = ROUTES[id] || ROUTES.rij, N = R.nodes, pts = [], zone = [], rad = [], s = [], marks = {};
    const cr = (p0, p1, p2, p3, t) => { const t2 = t * t, t3 = t2 * t; return [0, 1, 2].map(k => 0.5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3)); };
    let run = 0;
    for (let i = 0; i < N.length - 1; i++) {
      const p0 = N[Math.max(0, i - 1)].p, p1 = N[i].p, p2 = N[i + 1].p, p3 = N[Math.min(N.length - 1, i + 2)].p, n = Math.max(2, Math.ceil(len(sub(p2, p1)) / STEP));
      if (N[i].mark) marks[N[i].mark] = run;
      for (let k = 0; k < n; k++) { const t = k / n, q = cr(p0, p1, p2, p3, t); if (pts.length) run += len(sub(q, pts[pts.length - 1])); pts.push(q); zone.push(N[i].zone); rad.push(N[i].r + (N[i + 1].rIn - N[i].r) * t); s.push(run); }
    }
    const last = N[N.length - 1]; run += len(sub(last.p, pts[pts.length - 1])); pts.push(last.p.slice()); zone.push(N[N.length - 2].zone); rad.push(last.r); s.push(run);
    if (last.mark) marks[last.mark] = run;
    Object.keys(marks).forEach(k => { marks[k] += R.offset; });
    built[id] = { id: id, pts: pts, zone: zone, rad: rad, s: s, length: run, max: Math.floor((run + R.offset) * 2) / 2, offset: R.offset, marks: marks };
    return built[id];
  }
  /* where a given length of catheter puts something: depth is centimetres at the skin (the mark at the hub) */
  function at(id, depth) {
    const P = path(id), d = clamp(depth - P.offset, 0, P.length);
    if (depth < P.offset) return { depth: depth, inModel: false, zone: 'below', name: ZONES.below.name, p: P.pts[0].slice(), tan: unit(sub(P.pts[1], P.pts[0])), r: P.rad[0], i: 0 };
    let lo = 0, hi = P.s.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (P.s[m] <= d) lo = m; else hi = m; }
    const span = P.s[hi] - P.s[lo] || 1, t = clamp((d - P.s[lo]) / span, 0, 1);
    return { depth: depth, inModel: true, zone: P.zone[lo], name: ZONES[P.zone[lo]].name, p: lerp3(P.pts[lo], P.pts[hi], t), tan: unit(sub(P.pts[hi], P.pts[lo])), r: P.rad[lo] + (P.rad[hi] - P.rad[lo]) * t, i: lo };
  }
  /* the stretches of the route, as depths at the hub, with the published range where there is one */
  function stations(id) {
    const P = path(id), R = ROUTES[id] || ROUTES.rij, out = [];
    for (let i = 0; i < P.zone.length; i++) { const z = P.zone[i], dd = P.s[i] + P.offset; if (!out.length || out[out.length - 1].zone !== z) out.push({ zone: z, name: ZONES[z].name, short: ZONES[z].short, cls: ZONES[z].cls, pos: ZONES[z].pos, from: dd, to: dd }); out[out.length - 1].to = dd; }
    if (P.offset) out.unshift({ zone: 'below', name: ZONES.below.name, short: ZONES.below.short, cls: 'vein', pos: 'ra', from: 0, to: P.offset });
    for (let i = 0; i < out.length - 1; i++) out[i].to = out[i + 1].from;
    const b = R.bookRa, book = { ra: b, rv: [b[0] + 10, b[1] + 10], rvot: [b[0] + 10, b[1] + 10], mpa: [b[0] + 20, b[1] + 20], rpa: [b[0] + 20, b[1] + 20], il: [b[0] + 30, b[1] + 30], ll: [b[0] + 30, b[1] + 30] };
    out.forEach(q => { q.book = book[q.zone] || null; });
    return out;
  }
  /* the textbook figure for a pressure, by site: the atrium, then about 10 cm for each step after it */
  function book(id) { const b = (ROUTES[id] || ROUTES.rij).bookRa; return { ra: b, rv: [b[0] + 10, b[1] + 10], pa: [b[0] + 20, b[1] + 20], paop: [b[0] + 30, b[1] + 30] }; }

  /* ---------------- the catheter ---------------- */
  const CATH = { length: 110, fr: 7.5, od: 0.25, mark: 10, thick: 50, balloonMl: 1.5, balloonD: 1.3, proximal: 30, thermistor: 4, sheath: 15, max: 1.5 };
  const balloonD = (ml) => (ml > 0 ? CATH.balloonD * Math.cbrt(clamp(ml, 0, CATH.max) / CATH.balloonMl) : 0);   // centimetres across
  const isPa = (zone) => ZONES[zone].cls === 'pa';
  const WAVE = {
    ra: 'An atrial trace: a, c and v waves on a low mean. The veins, the cava and the atrium all read the same.',
    rv: 'Right ventricle: the systolic pressure jumps, and diastole falls to near zero, then climbs as the chamber fills.',
    pa: 'Pulmonary artery: the same systolic, but the diastolic steps up and a dicrotic notch appears on the downstroke.',
    paop: 'Wedge: the arterial swing is gone and an atrial trace is back, a and v waves with a mean at or below the PA diastolic.'
  };
  /* everything about the tip for a depth and a balloon volume */
  function tip(id, depth, ml) {
    ml = clamp(Number(ml) || 0, 0, CATH.max);
    const a = at(id, depth), bd = balloonD(ml), lumen = 2 * a.r, pa = a.inModel && isPa(a.zone);
    const occluded = pa && ml > 0 && bd >= lumen - 1e-6, spontaneous = pa && ml === 0 && lumen <= 0.56;      // the 2.5 mm catheter all but fills an artery of 5 mm
    const pos = occluded || spontaneous ? 'paop' : ZONES[a.zone].pos, flags = [];
    const f = (level, fid, text) => flags.push({ level: level, id: fid, text: text });
    let need = null;                                          // the smallest volume that would occlude here
    if (pa) { for (let v = 0.25; v <= CATH.max + 1e-9; v += 0.25) if (balloonD(v) >= lumen - 1e-6) { need = v; break; } }
    const inSheath = depth < CATH.sheath;
    if (ml > 0 && inSheath) f('danger', 'sheath', 'The balloon is up inside the introducer or the neck vein. Deflate it; inflate once the tip is past ' + CATH.sheath + '–20 cm, in the cava or the atrium.');
    else if (inSheath && depth > 0) f('info', 'veins', 'Advance with the balloon down until the tip is out of the introducer, 15–20 cm in.');
    if (a.zone === 'ra' || a.zone === 'svc' || a.zone === 'ivc') {
      if (ml === 0 && !inSheath) f('info', 'inflate', 'Inflate the balloon now (1.5 mL). It carries the tip through the tricuspid valve with the flow, and it cushions the tip.');
      else if (ml > 0 && ml < CATH.max && !inSheath) f('info', 'full', 'Use the full 1.5 mL to float: a part-filled balloon leaves the tip exposed.');
      else if (ml > 0 && !inSheath) f('info', 'go', 'Balloon up: advance steadily. The trace turns ventricular at the tricuspid valve, at about ' + Math.round(path(id).marks.tv) + ' cm.');
    }
    if (ZONES[a.zone].cls === 'rv') { f(ml > 0 ? 'info' : 'warn', 'ectopy', ml > 0 ? 'Keep moving: the ventricle is where ectopy and right bundle branch block happen. Do not park here.' : 'Balloon down in the ventricle: the bare tip irritates the wall. Withdraw to the atrium and re-inflate.'); }
    if (pa && !occluded && !spontaneous) f('info', ml > 0 ? 'seek' : 'rest', ml > 0 ? 'A pulmonary artery trace. Advance slowly until it flattens into a wedge.' : (need !== null && need >= 1.25 ? 'A good resting place: balloon down, a PA trace, and it takes ' + need.toFixed(2) + ' mL to wedge.' : 'Balloon down with a PA trace. Inflate slowly to see what volume wedges here.'));
    const over = occluded && need !== null && ml - need >= 0.5;
    if (over) f('danger', 'rupture', 'That is ' + ml.toFixed(2) + ' mL in an artery ' + Math.round(lumen * 10) + ' mm wide, which ' + need.toFixed(2) + ' mL already fills. Over-inflation in a small artery is how it ruptures: stop as soon as the trace wedges, deflate and pull back.');
    else if (occluded && need < 1.25) f('warn', 'distal', 'Wedged with only ' + need.toFixed(2) + ' mL: the tip is too far out. Deflate and pull back 2–3 cm until it takes 1.25–1.5 mL.');
    else if (occluded) f('ok', 'wedged', 'Wedged with ' + need.toFixed(2) + ' mL. Read the mean at end-expiration, then deflate and see the PA trace return. Do not leave it wedged.');
    if (spontaneous) f('danger', 'spont', 'A wedge trace with the balloon down: the tip has migrated into an artery barely wider than the catheter. Pull back until the PA trace returns, or the lung beyond it infarcts.');
    return { depth: depth, ml: ml, zone: a.zone, name: a.name, cls: ZONES[a.zone].cls, size: ZONES[a.zone].size || '', p: a.p, tan: a.tan, r: a.r, lumenMm: Math.round(lumen * 10), balloonMm: Math.round(bd * 10), inModel: a.inModel,
      occluded: occluded, spontaneous: spontaneous, pos: pos, wave: WAVE[pos], need: need, flags: flags, inSheath: inSheath };
  }
  /* where the side ports lie when the tip is at this depth */
  function ports(id, depth) {
    const one = (back, name) => { const d = depth - back; if (d <= 0) return { name: name, depth: d, where: 'outside the patient', zone: null, p: null }; const a = at(id, d); return { name: name, depth: d, where: a.name, zone: a.zone, p: a.p }; };
    return { proximal: one(CATH.proximal, 'Proximal (injectate) port'), thermistor: one(CATH.thermistor, 'Thermistor') };
  }
  /* the depth at which a balloon of this volume first occludes */
  function wedgeDepth(id, ml) { const P = path(id), bd = balloonD(ml); for (let i = 0; i < P.pts.length; i++) if (isPa(P.zone[i]) && 2 * P.rad[i] <= bd) return P.s[i] + P.offset; return null; }
  /* a move of the catheter by delta centimetres, with the rules of the float applied */
  function move(id, depth, ml, delta) {
    const P = path(id); depth = clamp(depth, 0, P.max);
    const cur = tip(id, depth, ml), target = clamp(depth + delta, 0, P.max);
    const stop = (bid, text) => ({ depth: depth, blocked: { id: bid, text: text } });
    if (target === depth) return { depth: depth, blocked: delta > 0 ? { id: 'end', text: 'That is as far as this artery goes.' } : null };
    if (delta < 0 && ml > 0 && !cur.inSheath) return stop('inflated', 'Deflate before you withdraw. An inflated balloon pulled back through the pulmonic or tricuspid valve tears the leaflets.');
    if (delta > 0 && cur.occluded) return stop('wedged', 'It is wedged. Never advance a wedged balloon: deflate, then reposition.');
    if (delta > 0 && ml === 0) {
      const nxt = at(id, target);
      if (ZONES[nxt.zone].cls === 'rv') return stop('balloon', 'Inflate the balloon first. Without it the tip will not follow the flow across the valve, and it meets the ventricular wall bare.');
    }
    let d = target;
    if (delta > 0 && ml > 0) { const w = wedgeDepth(id, ml); if (w !== null && depth < w && target > w) d = Math.round(w * 2) / 2 >= w ? Math.round(w * 2) / 2 : Math.ceil(w * 2) / 2; }   // an inflated balloon stops where it fits
    return { depth: d, blocked: null };
  }
  /* what the marks at the hub look like: a thin band every 10 cm, a thick one at 50 */
  function hubText(depth) { const d = Math.round(depth * 2) / 2, m = Math.floor(d / 10) * 10, over = d - m; return d + ' cm' + (d < 10 ? '' : ': ' + (over === 0 ? 'on' : (over + ' cm past')) + ' the ' + m + ' cm ' + (m === 50 ? 'thick band' : 'mark')); }

  /* ---------------- the measurements the model is built from ---------------- */
  const SOURCES = [
    'Bootsma IT, Boerma EC, de Lange F, Scheeren TWL. The contemporary pulmonary artery catheter. Part 1: placement and waveform analysis. J Clin Monit Comput 2022;36:5–15.',
    'Nickson C. Pulmonary artery catheter; Troubleshooting PAC insertion. Life in the Fast Lane, Critical Care Compendium (litfl.com).',
    'Truong QA, et al. Reference values for normal pulmonary artery dimensions by noncontrast cardiac computed tomography: the Framingham Heart Study. Circ Cardiovasc Imaging 2012;5:147–54.',
    'Kuriyama K, et al. CT-determined pulmonary artery diameters in predicting pulmonary hypertension. Invest Radiol 1984;19:16–22.',
    'Lang RM, et al. Recommendations for cardiac chamber quantification by echocardiography in adults. J Am Soc Echocardiogr 2015;28:1–39.',
    'Lancellotti P, et al. European Association of Echocardiography recommendations for the assessment of valvular regurgitation. Part 2: mitral and tricuspid regurgitation. Eur J Echocardiogr 2010;11:307–32.',
    'Kucybała I, Ciuk K, Klimek-Piotrowska W. Clinical anatomy of human heart atria and interatrial septum. Part 1: right atrium and interatrial septum. Kardiol Pol 2018;76:499–509.',
    'Anatomy, Thorax, Superior Vena Cava; Brachiocephalic (Innominate) Veins. StatPearls Publishing.',
    'Pulmonary trunk. Radiopaedia.org (length of the trunk; the right interlobar artery on the chest film).',
    'Relationship between Trendelenburg tilt and internal jugular vein diameter. Emerg Med J 2005;22:867–8.',
    'Swan-Ganz thermodilution catheters: specifications and instructions for use. Edwards Lifesciences / BD Advanced Patient Monitoring.',
    'Yartsev A. Anatomy of the pulmonary artery catheter. Deranged Physiology (derangedphysiology.com).'
  ];
  const ANAT = [
    ['Right internal jugular vein', '13.5 mm wide supine at the cricoid; 15.5 mm with 10° of head-down tilt', '13.5 mm; 5.5 cm from the puncture to the venous angle', 10],
    ['Right brachiocephalic vein', '2.5 cm long (2–3 cm)', '2.5 cm long, 14 mm wide', 8],
    ['Left brachiocephalic vein', 'about 6 cm long, more than twice the right', '6.5 cm long, 14 mm wide', 8],
    ['Superior vena cava', '7 cm long, about 2 cm wide', '7.3 cm long, 2 cm wide', 8],
    ['Inferior vena cava', 'up to 2.1 cm wide', '2 cm wide', 5],
    ['Right atrium', 'long axis 3.4–5.3 cm, short axis 2.6–4.4 cm (four-chamber view)', '4.6 cm long, 3.7 cm across', 7],
    ['Tricuspid annulus', '28 ± 5 mm in the four-chamber view; dilated above 40 mm or 21 mm/m²', '29 mm', 6],
    ['Right ventricle', 'base 25–41 mm, mid-cavity 19–35 mm, base to apex 59–83 mm', '31 mm at the base, 7 cm base to apex', 5],
    ['RV outflow tract', 'proximal 21–35 mm, distal (at the pulmonic annulus) 17–27 mm', '26 mm narrowing to 22 mm', 5],
    ['Main pulmonary artery', '25.1 ± 2.8 mm wide (upper limit 29 mm in men, 27 mm in women); about 5 cm long', '25 mm wide, 4.7 cm long', 3],
    ['Right pulmonary artery', 'proximal 18.7 ± 2.8 mm', '19 mm at its origin, 18 mm at the hilum', 4],
    ['Right interlobar artery', 'up to 16 mm in men and 15 mm in women', '14.8 mm narrowing to 12 mm', 9],
    ['The catheter', '110 cm, 7.5 French (2.5 mm), a mark every 10 cm; proximal port 30 cm and thermistor 4 cm from the tip', 'the same', 11],
    ['The balloon', '1.5 mL of air, about 13 mm across when full', '13 mm at 1.5 mL, scaled by the cube root of the volume', 12]
  ].map(r => ({ name: r[0], published: r[1], model: r[2], src: r[3] }));
  /* the model's depths beside the published ones, for each site */
  function depthTable() {
    return ROUTE_ORDER.map(id => { const P = path(id), R = ROUTES[id], b = book(id), f = (v) => Math.round(v); return { id: id, name: R.name, caj: f(P.marks.caj), tv: f(P.marks.tv), pv: f(P.marks.pv), wedge: f(wedgeDepth(id, CATH.max)), book: b, note: R.bookNote }; });
  }
  /* what to name in the outside view: [id, text, size, point, colour class, priority, layer] */
  const mid = (a, b, t) => lerp3(J[a], J[b], t === undefined ? 0.5 : t);
  const LABELS = [
    ['ijv', 'R internal jugular v.', '13.5 mm', mid('rIj0', 'rIj1'), 'v', 1, 'core'], ['rbcv', 'R brachiocephalic v.', '2.5 cm long', mid('angR', 'conf'), 'v', 2, 'core'],
    ['lbcv', 'L brachiocephalic v.', '6 cm long', J.lBc1, 'v', 2, 'core'], ['rscv', 'R subclavian v.', '', J.rSc1, 'v', 2, 'core'],
    ['svc', 'Superior vena cava', '7 × 2 cm', J.svc1, 'v', 1, 'core'], ['ra', 'Right atrium', '4.6 × 3.7 cm', [-4.6, 0.6, 0.3], 'v', 1, 'core'], ['ivc', 'Inferior vena cava', '≤ 2.1 cm', J.ivc1, 'v', 2, 'core'],
    ['tv', 'Tricuspid valve', '28 ± 5 mm', J.tv, 'w', 1, 'core'], ['rv', 'Right ventricle', '7 cm long', [2.6, 3.2, -3.0], 'v', 1, 'core'], ['pv', 'Pulmonic valve', '≈ 22 mm', J.pv, 'w', 1, 'core'],
    ['mpa', 'Main pulmonary a.', '5 cm × 25 mm', J.mpa1, 'p', 1, 'core'], ['rpa', 'Right pulmonary a.', '19 mm', J.rpa2, 'p', 1, 'core'], ['lpa', 'Left pulmonary a.', '', J.lpa2, 'p', 2, 'core'],
    ['il', 'Interlobar a.', '≤ 16 mm', J.il1, 'p', 2, 'core'],
    ['ao', 'Aorta', '', [-0.3, 0.6, 6.6], 'a', 2, 'left'], ['lv', 'Left ventricle', '', [6.2, 0.6, -3.6], 'a', 2, 'left'], ['la', 'Left atrium', '', [1.4, -3.9, 1.0], 'a', 2, 'left'],
    ['clav', 'Clavicle', '', [-9.0, 5.2, 13.2], 'b', 2, 'bones'], ['rib1', '1st rib', '', [-5.6, 2.6, 13.6], 'b', 2, 'bones'], ['stern', 'Sternum', '', [0.6, 6.6, 3.0], 'b', 2, 'bones'],
    ['lung', 'Right lung', '', [-11.5, -1.0, 8.5], 'l', 2, 'lungs']
  ].map(r => ({ id: r[0], text: r[1], size: r[2], p: r[3], col: r[4], pri: r[5], layer: r[6] }));
  const RULES = [
    'Check the balloon and flush the lumens before it goes in; connect the distal lumen to the transducer so the tip is read all the way.',
    'Balloon down through the introducer. Inflate with the full 1.5 mL once the tip is in the cava or the atrium, at 15–20 cm.',
    'Advance only with the balloon up; withdraw only with it down.',
    'Expect each change about 10 cm after the last. If there is no ventricular trace by 40–45 cm, or no pulmonary artery trace by 50–55 cm, the catheter is coiling: deflate, withdraw to 20 cm and start again.',
    'Do not linger in the ventricle. In a patient with left bundle branch block, have pacing to hand: a right bundle branch block from the catheter makes complete heart block.',
    'The wedge should take 1.25–1.5 mL. If less wedges it, the tip is too distal: deflate and pull back.',
    'Never inflate against resistance, never flush a wedged catheter, never leave the balloon up. Pulmonary artery rupture is the complication that kills.',
    'At rest the trace is a pulmonary artery trace with the balloon down, and the proximal port, 30 cm back, lies in the right atrium.',
    'On the film the tip sits no more than 2 cm beyond the hilum, usually on the right, below the level of the left atrium (West zone 3).'
  ];

  const topics = {};
  topics.hemo_float = { title: 'Floating the Swan in three dimensions', kicker: 'The route by its real dimensions, from outside and from inside the vessel', blocks: [
    { p: 'The catheter goes where the blood carries the balloon. Advance it and watch three things change together: where the tip is, how much catheter is in, and what the trace shows.' },
    { widget: 'swan3d' },
    { go: [['hemo_swan', 'The catheter itself', 'ports, balloon, what the wedge measures'], ['ln_pa_patterns', 'Knowing where the tip is', 'the four traces side by side'], ['hemo_lab', 'The Swan–Ganz lab', 'change the patient, read every port']] },
    { fold: 'The dimensions the model is built from', blocks: [
      { table: { head: ['Structure', 'Published adult average', 'In the model', 'Source'], rows: ANAT.map(a => [a.name, a.published, a.model, String(a.src)]) } },
      { p: 'An average adult of about 170 cm. Taller patients and dilated right hearts take more catheter; the published ranges are wide for that reason. The source numbers refer to the list at the foot of the page.' }] },
    { fold: 'Depths by access site: the model beside the textbooks', blocks: [
      { table: { head: ['Site', 'Cavo-atrial junction', 'Tricuspid valve', 'Pulmonic valve', 'Wedge (1.5 mL)', 'Published: RA · RV · PA · wedge'], rows: depthTable().map(d => [d.name, d.caj + ' cm', d.tv + ' cm', d.pv + ' cm', d.wedge + ' cm', d.book.ra.join('–') + ' · ' + d.book.rv.join('–') + ' · ' + d.book.pa.join('–') + ' · ' + d.book.paop.join('–') + ' cm']) } },
      { ul: ROUTE_ORDER.map(id => ROUTES[id].name + ': ' + ROUTES[id].why + ' ' + ROUTES[id].bookNote) }] },
    { fold: 'The rules of the float', blocks: [{ ul: RULES }] },
    { src: SOURCES }
  ] };
  if (HEMO) {
    HEMO.topics.hemo_float = topics.hemo_float;
    const g = HEMO.groups.filter(q => q.ids.indexOf('hemo_swan') >= 0)[0];
    if (g && g.ids.indexOf('hemo_float') < 0) g.ids.splice(g.ids.indexOf('hemo_swan') + 1, 0, 'hemo_float');
  }

  root.PFT_SWAN = { J: J, RA_R: RA_R, LV: LV, VEINS: VEINS, RVC: RVC, PAS: PAS, BOX: BOX, GHOST: GHOST, VALVES: VALVES, ZONES: ZONES, ROUTES: ROUTES, ROUTE_ORDER: ROUTE_ORDER, CATH: CATH, WAVE: WAVE, ANAT: ANAT, SOURCES: SOURCES, LABELS: LABELS, RULES: RULES, topics: topics,
    field: field, zoneAt: zoneAt, valveOpen: valveOpen, path: path, at: at, stations: stations, book: book, balloonD: balloonD, tip: tip, ports: ports, wedgeDepth: wedgeDepth, move: move, hubText: hubText, depthTable: depthTable };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.PFT_SWAN;
})(typeof window !== 'undefined' ? window : globalThis);
