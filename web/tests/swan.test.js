// v8.11: floating the Swan — the route as geometry. The lengths and calibres against their published averages, the insertion
// depths that fall out of them, the lumen as a field with the path inside it, where the tip is and what it records for a depth
// and a balloon volume, the rules of the float, and the page. Only failures print.
global.window = global;
require('../src/physio.js');
require('../src/waves.js');
const H = require('../src/hemo.js');
const S = require('../src/swan.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const near = (a, b, t) => Math.abs(a - b) <= (t === undefined ? 1e-9 : t);
const J = S.J, dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), run = (ks) => ks.slice(1).reduce((s, k, i) => s + dist(J[ks[i]], J[k]), 0);
const F = (p) => S.field(p[0], p[1], p[2]);

/* ---------------- the dimensions ---------------- */
ok(near(run(['rIj0', 'rIj1', 'angR']), 5.5, 0.3) && near(run(['angR', 'conf']), 2.5, 0.2) && run(['angL', 'lBc1', 'conf']) > 5.8 && run(['angL', 'lBc1', 'conf']) < 6.8 && run(['angL', 'lBc1', 'conf']) > 2 * run(['angR', 'conf']), 'neck and chest veins: 5.5 cm of jugular below the puncture, a right brachiocephalic of 2.5 cm and a left of 6, more than twice as long');
ok(near(run(['conf', 'svc1', 'caj']), 7.1, 0.4) && S.VEINS.filter(c => c.a === J.conf || c.b === J.caj).every(c => near(2 * c.ra, 2.0, 0.11)), 'the superior vena cava: 7 cm long and 2 cm wide');
ok(near(2 * S.RA_R[2], 4.6, 0.01) && 2 * S.RA_R[0] >= 2.6 && 2 * S.RA_R[0] <= 4.4 && 2 * S.RA_R[2] >= 3.4 && 2 * S.RA_R[2] <= 5.3, 'the right atrium: 4.6 by 3.7 cm, inside the published axes');
ok(near(2 * S.VALVES.tv.r, 2.9, 0.01) && 2 * S.VALVES.tv.r >= 2.3 && 2 * S.VALVES.tv.r <= 3.3 && near(2 * S.VALVES.pv.r, 2.2, 0.01), 'a tricuspid annulus of 29 mm (28 ± 5) and a pulmonic annulus of 22 mm');
ok(dist(J.tv, J.rvApex) >= 5.9 && dist(J.tv, J.rvApex) <= 8.3 && near(dist(J.tv, J.rvApex), 6.9, 0.2), 'the right ventricle: 7 cm from the annulus to the apex (59–83 mm)');
ok(near(run(['pv', 'mpa1', 'bif']), 4.9, 0.3) && S.PAS.slice(0, 2).every(c => near(2 * c.rb, 2.5, 0.07)), 'the pulmonary trunk: 5 cm long, 25 mm wide');
{ const rpa = S.PAS[2], il = S.PAS.filter(c => c.a === J.hil && c.b === J.il1)[0];
  ok(2 * rpa.rb >= 18.7 / 10 - 0.28 && 2 * rpa.rb <= 18.7 / 10 + 0.28 && 2 * il.ra <= 1.6 && 2 * il.ra > 1.2, 'the right pulmonary artery 19 mm (18.7 ± 2.8), the interlobar artery under its 16 mm limit'); }
ok(S.CATH.length === 110 && S.CATH.fr === 7.5 && S.CATH.od === 0.25 && S.CATH.mark === 10 && S.CATH.thick === 50 && S.CATH.balloonMl === 1.5 && S.CATH.balloonD === 1.3 && S.CATH.proximal === 30 && S.CATH.thermistor === 4, 'the catheter: 110 cm, 7.5 Fr, a mark every 10 cm, a 1.5 mL balloon 13 mm across, the proximal port 30 cm and the thermistor 4 cm back');
ok(S.ANAT.length === 14 && S.ANAT.every(a => a.name && a.published.length > 8 && a.model.length > 3 && a.src >= 1 && a.src <= S.SOURCES.length) && S.SOURCES.length === 12 && /Bootsma/.test(S.SOURCES[0]) && /Framingham/.test(S.SOURCES[2]) && /Kuriyama/.test(S.SOURCES[3]) && /Lang RM/.test(S.SOURCES[4]), 'fourteen measurements, each with its published figure, the value used and a source');

/* ---------------- the depths that fall out ---------------- */
{ const P = S.path('rij'), m = P.marks, w = S.wedgeDepth('rij', 1.5);
  ok(m.skin === 0 && m.caj >= 15 && m.caj <= 20 && near(m.caj, 17, 0.6) && near(m.tv, 22, 0.6) && near(m.pv, 33, 0.8) && near(m.bif, 38, 0.8) && near(w, 48, 0.8), 'right internal jugular: the cavo-atrial junction at 17 cm, the tricuspid valve at 22, the pulmonic valve at 33, the wedge at 48');
  const b = S.book('rij');
  ok(b.ra.join() === '15,20' && b.rv.join() === '25,30' && b.pa.join() === '35,40' && b.paop.join() === '45,50' && m.caj >= b.ra[0] && m.caj <= b.ra[1] && w >= b.paop[0] && w <= b.paop[1] && m.tv < b.rv[0] && m.pv > b.rv[1] && m.pv < b.pa[0] && m.bif > b.pa[0], 'which is the textbook: atrium at 15–20, then about 10 cm a step — the ventricle spans its range, the artery begins before its own, the wedge falls inside it');
  ok(m.tv >= 20 && m.tv <= 35 && m.pv - m.tv > 9 && m.pv - m.tv < 13 && w >= 45 && w <= 55, 'and the other series: the ventricle by 30–35 cm, the wedge near 50'); }
{ const T = S.depthTable(), by = {}; T.forEach(t => { by[t.id] = t; });
  ok(T.map(t => t.id).join() === 'rij,lsc,rsc,fem' && by.rsc.caj < by.rij.caj && by.rij.caj < by.lsc.caj && by.lsc.caj - by.rsc.caj >= 3 && by.fem.caj >= 30 && by.fem.caj <= 40 && by.fem.wedge >= 60 && by.fem.wedge <= 72, 'four sites: the right subclavian is the shortest way to the atrium, the left subclavian 4 cm longer, the femoral 30–40 cm');
  ok(T.every(t => t.tv - t.caj >= 4 && t.tv - t.caj <= 7 && near(t.pv - t.tv, 11, 1) && near(t.wedge - t.pv, 15, 1)) && S.ROUTE_ORDER.every(id => S.ROUTES[id].why.length > 40 && S.ROUTES[id].bookNote.length > 20), 'from the atrium on, every site has the same 11 cm of ventricle and 15 cm of artery'); }
ok(S.path('fem').offset === 26 && S.at('fem', 10).inModel === false && S.at('fem', 10).zone === 'below' && S.at('fem', 30).zone === 'ivc' && S.tip('fem', 10, 0).pos === 'ra', 'the femoral route begins 26 cm below the model, in the lower cava');

/* ---------------- the lumen ---------------- */
ok(F(J.raC) < -1.5 && F(J.svc1) < -0.8 && F(J.mpa1) < -1 && F(J.rpa2) < -0.7 && F(J.il2) < -0.4 && F(J.seg) < -0.1 && F(J.ivc1) < -0.8 && F([0, 0, 20]) > 1 && F([10, 0, 0]) > 1 && F([-12, 5, -10]) > 1, 'the field is negative in the blood and positive outside it');
ok(S.zoneAt.apply(null, J.svc1) === 'vein' && S.zoneAt.apply(null, J.raC) === 'ra' && S.zoneAt.apply(null, J.rv2) === 'rv' && S.zoneAt.apply(null, J.rvot1) === 'rv' && S.zoneAt.apply(null, J.mpa1) === 'pa' && S.zoneAt.apply(null, J.ll1) === 'pa' && S.zoneAt.apply(null, J.lBc1) === 'vein', 'and each part knows what it is');
S.ROUTE_ORDER.forEach(id => { const P = S.path(id); let bad = 0, back = 0; for (let i = 0; i < P.pts.length; i++) { if (P.zone[i] !== 'sub' && F(P.pts[i]) > -Math.min(0.3, P.rad[i] - 0.08)) bad++; if (i && P.s[i] <= P.s[i - 1]) back++; }
  ok(bad === 0 && back === 0 && P.pts.length > 200 && near(P.s[P.s.length - 1], P.length), id + ': every point of the route lies inside the lumen, clear of the wall, and the length only grows'); });
{ const lv = S.LV.c; ok(F(lv) > 1 && F([3.4, 1.2, -2.6]) > 0 && F([2.0, 3.0, -2.4]) < -0.5, 'the septum is carved out of the right ventricle: the cavity lies in front of it'); }
{ const mid = [(J.svc1[0] + J.rpa2[0]) / 2, (J.svc1[1] + J.rpa2[1]) / 2 - 0.35, (J.svc1[2] + J.rpa2[2]) / 2];
  ok(F(mid) > 0.05 && J.rpa2[1] < J.svc1[1] - 2.5 && F([-1.0, 0.0, 4.0]) > 0.3, 'the right pulmonary artery passes behind the cava without joining it'); }
{ const G = S.GHOST, ao = G.aorta.path;
  ok(ao[1][0] > J.svc1[0] + 2 && J.rpa1[1] < ao[1][1] - 2 && J.rpa1[2] < ao[3][2] - 2.5 && G.ribs.length === 14 && G.ribs.filter(r => r.side === 'R').length === 7 && G.clavicles.length === 2 && G.lungs.length === 2 && G.sternum.length === 2, 'around it: the cava to the right of the ascending aorta, the right pulmonary artery behind it and under the arch; seven ribs a side');
  const inLung = (p, l) => Math.pow((p[0] - l.c[0]) / l.r[0], 2) + Math.pow((p[1] - l.c[1]) / l.r[1], 2) + Math.pow((p[2] - l.c[2]) / l.r[2], 2) < 1;
  ok(inLung(J.ll2, G.lungs[0]) && inLung(J.seg, G.lungs[0]) && !inLung(J.mpa1, G.lungs[0]) && J.seg[2] < G.la.c[2] && J.il2[2] <= G.la.c[2] + 0.1, 'the wedge position is in the right lower lobe, at or below the level of the left atrium'); }
{ let t0 = Date.now(), n = 0; const B = S.BOX; for (let z = B.lo[2]; z <= B.hi[2]; z += 0.4) for (let y = B.lo[1]; y <= B.hi[1]; y += 0.4) for (let x = B.lo[0]; x <= B.hi[0]; x += 0.4) { const f = S.field(x, y, z); if (!isFinite(f)) n = -1e9; n++; }
  let edge = 0; for (let z = B.lo[2]; z <= B.hi[2]; z += 0.5) for (let y = B.lo[1]; y <= B.hi[1]; y += 0.5) { if (S.field(B.lo[0], y, z) < 0.05 || S.field(B.hi[0], y, z) < 0.05) edge++; }
  for (let y = B.lo[1]; y <= B.hi[1]; y += 0.5) for (let x = B.lo[0]; x <= B.hi[0]; x += 0.5) { if (S.field(x, y, B.lo[2]) < 0.05 || S.field(x, y, B.hi[2]) < 0.05) edge++; }
  for (let z = B.lo[2]; z <= B.hi[2]; z += 0.5) for (let x = B.lo[0]; x <= B.hi[0]; x += 0.5) { if (S.field(x, B.lo[1], z) < 0.05 || S.field(x, B.hi[1], z) < 0.05) edge++; }
  ok(n > 100000 && edge === 0 && Date.now() - t0 < 4000, 'the field is finite everywhere in its box, and no vessel reaches the edge of it'); }

/* ---------------- the valves ---------------- */
{ const tm = window.PFT_WAVES.timing(75); let both = 0, pvOpen = 0, tvOpen = 0; for (let i = 0; i < 200; i++) { const a = S.valveOpen('pv', i / 200, tm), b = S.valveOpen('tv', i / 200, tm); if (a > 0.5 && b > 0.5) both++; if (a > 0.5) pvOpen++; if (b > 0.5) tvOpen++; if (a < 0 || a > 1 || b < 0 || b > 1) both = 99; }
  ok(both === 0 && S.valveOpen('pv', 0.3, tm) === 1 && S.valveOpen('pv', 0.75, tm) === 0 && S.valveOpen('tv', 0.75, tm) === 1 && S.valveOpen('tv', 0.3, tm) === 0 && S.valveOpen('pv', 0, tm) === 0 && near(pvOpen / 200, tm.rvet / tm.T, 0.07) && tvOpen > pvOpen, 'the pulmonic valve opens through ejection and the tricuspid through filling, never both, the tricuspid for longer');
  ok(S.VALVES.tv.opens === 'diastole' && S.VALVES.pv.opens === 'systole' && near(Math.hypot.apply(null, S.VALVES.tv.n), 1, 1e-9) && S.VALVES.tv.n[0] > 0.5 && S.VALVES.pv.n[2] > 0.5 && S.valveOpen('pv', 0.3) === 1, 'flow crosses the tricuspid valve leftward and the pulmonic valve upward'); }

/* ---------------- the tip ---------------- */
ok(S.balloonD(0) === 0 && near(S.balloonD(1.5), 1.3) && near(S.balloonD(0.75), 1.3 * Math.cbrt(0.5)) && S.balloonD(1) < S.balloonD(1.25) && near(S.balloonD(9), 1.3), 'the balloon: 13 mm at 1.5 mL, by the cube root below that, never more');
{ const z = (d) => S.tip('rij', d, 0).zone, p = (d, ml) => S.tip('rij', d, ml).pos;
  ok(z(0) === 'sub' && z(4) === 'ijv' && z(8) === 'rbcv' && z(13) === 'svc' && z(19) === 'ra' && z(25) === 'rv' && z(31) === 'rvot' && z(35) === 'mpa' && z(41) === 'rpa' && z(46) === 'il' && z(51) === 'll' && z(54.5) === 'seg', 'the tip by depth: jugular, brachiocephalic, cava, atrium, ventricle, outflow tract, trunk, right pulmonary artery, interlobar, lower lobe, segment');
  ok(p(4, 0) === 'ra' && p(13, 0) === 'ra' && p(19, 1.5) === 'ra' && p(25, 1.5) === 'rv' && p(31, 1.5) === 'rv' && p(35, 1.5) === 'pa' && p(44, 1.5) === 'pa' && p(48, 1.5) === 'paop' && p(48, 0) === 'pa' && p(55, 0) === 'paop', 'and what it records: an atrial trace to 22 cm, ventricular to 33, arterial after that, a wedge where the balloon fills the artery');
  ok(S.stations('rij').map(q => q.zone).join() === 'sub,ijv,rbcv,svc,ra,rv,rvot,mpa,rpa,il,ll,seg' && S.stations('rij').every((q, i, a) => q.to > q.from && (!i || near(q.from, a[i - 1].to))) && S.stations('fem')[0].zone === 'below' && S.stations('lsc').map(q => q.zone).slice(0, 4).join() === 'sub,lscv,lbcv,svc' && S.stations('rij').filter(q => q.zone === 'rv')[0].book.join() === '25,30', 'the stretches of each route join end to end and carry the published depth'); }
{ const id = (d, ml) => S.tip('rij', d, ml).flags.map(f => f.level + ':' + f.id).join();
  ok(id(8, 1.5) === 'danger:sheath' && id(8, 0) === 'info:veins' && id(19, 0) === 'info:inflate' && id(19, 1) === 'info:full' && id(19, 1.5) === 'info:go' && id(27, 1.5) === 'info:ectopy' && id(27, 0) === 'warn:ectopy' && id(40, 1.5) === 'info:seek', 'what to do next: balloon down in the sheath, up in the atrium, keep moving in the ventricle, seek the wedge in the artery');
  const w = S.tip('rij', 48, 1.5), far = S.tip('rij', 50, 1.5), small = S.tip('rij', 52, 0.75), burst = S.tip('rij', 54, 1.5), spont = S.tip('rij', 55, 0), rest = S.tip('rij', 46, 0);
  ok(w.occluded && w.need === 1.5 && w.flags[0].level === 'ok' && w.lumenMm === 13 && w.balloonMm === 13 && /Wedged with 1\.50 mL/.test(w.flags[0].text), 'a wedge that takes the full 1.5 mL in a 13 mm artery is the right one');
  ok(far.occluded && far.need === 1 && far.flags[0].id === 'rupture' && /which 1\.00 mL already fills/.test(far.flags[0].text) && small.occluded && small.need === 0.75 && small.flags[0].id === 'distal' && /pull back 2–3 cm/.test(small.flags[0].text), 'one that needs less is too distal; a full balloon where 1 mL is enough is flagged as the way arteries rupture');
  ok(burst.flags[0].level === 'danger' && burst.need <= 0.5 && spont.spontaneous && spont.pos === 'paop' && spont.flags[0].id === 'spont' && /infarcts/.test(spont.flags[0].text) && rest.flags[0].id === 'rest' && rest.need === null && S.tip('rij', 47.5, 0).flags[0].id === 'rest', 'a wedge trace with the balloon down is a migrated tip');
  ok(S.tip('rij', 48.5, 0).need === 1.5 && /takes 1\.50 mL to wedge/.test(S.tip('rij', 48.5, 0).flags[0].text) && S.tip('rij', 48, 1.25).occluded === false && S.tip('rij', 49, 1.25).occluded, 'at rest the tip is where 1.25–1.5 mL will wedge it'); }
ok([1.5, 1.25, 1, 0.75, 0.5, 0.25].map(v => S.wedgeDepth('rij', v)).every((d, i, a) => d !== null && (!i || d > a[i - 1])) && S.wedgeDepth('rij', 0) === null, 'the less air, the further out it wedges');
{ const pr = S.ports('rij', 48), early = S.ports('rij', 20);
  ok(pr.proximal.depth === 18 && pr.proximal.zone === 'ra' && pr.thermistor.zone === 'rpa' && early.proximal.where === 'outside the patient' && early.proximal.p === null && S.ports('rij', 40).proximal.zone === 'svc', 'wedged at 48 cm the proximal port, 30 cm back, lies in the right atrium, and the thermistor in the right pulmonary artery'); }

/* ---------------- the rules ---------------- */
{ const mv = (d, ml, by) => S.move('rij', d, ml, by);
  ok(mv(5, 0, 1).depth === 6 && mv(5, 0, 1).blocked === null && mv(21.5, 0, 1).blocked.id === 'balloon' && mv(21.5, 0, 1).depth === 21.5 && mv(21.5, 1.5, 1).depth === 22.5 && mv(27, 0, 1).blocked.id === 'balloon' && mv(27, 0, -1).depth === 26, 'the balloon must be up to cross the tricuspid valve or to go on through the ventricle; coming back needs none');
  ok(mv(40, 1.5, -1).blocked.id === 'inflated' && /tears the leaflets/.test(mv(40, 1.5, -1).blocked.text) && mv(40, 0, -1).depth === 39 && mv(10, 1.5, -1).blocked === null, 'no withdrawing with the balloon up');
  ok(mv(47, 1.5, 3).depth === 48 && mv(47, 1.5, 3).blocked === null && mv(48, 1.5, 1).blocked.id === 'wedged' && mv(48, 0, 1).depth === 49 && mv(49, 1, 5).depth === 50, 'an inflated balloon stops where it fits, and a wedged one is never advanced');
  ok(mv(55, 0, 1).blocked.id === 'end' && mv(0, 0, -1).blocked === null && mv(0, 0, -1).depth === 0 && S.path('rij').max === 55, 'the ends of the route'); }
ok(S.hubText(7) === '7 cm' && S.hubText(30) === '30 cm: on the 30 cm mark' && S.hubText(47) === '47 cm: 7 cm past the 40 cm mark' && S.hubText(50) === '50 cm: on the 50 cm thick band' && S.hubText(52.5) === '52.5 cm: 2.5 cm past the 50 cm thick band', 'the marks at the hub');
{ let seed = 5, bad = 0; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 3000; i++) { const id = S.ROUTE_ORDER[i % 4], d = rnd() * 90 - 5, ml = [0, 0.25, 0.5, 1, 1.5, 7, -1, NaN][i % 8], t = S.tip(id, d, ml), m = S.move(id, Math.max(0, d), t.ml, rnd() * 8 - 4), pr = S.ports(id, d);
    if (!t.p.every(isFinite) || !t.tan.every(isFinite) || !isFinite(t.r) || !S.WAVE[t.pos] || !isFinite(m.depth) || m.depth < 0 || m.depth > S.path(id).max || /NaN|undefined/.test(JSON.stringify(t.flags) + pr.proximal.where)) bad++; }
  ok(bad === 0, 'three thousand random depths and volumes: a finite tip, a known trace and a legal move every time (' + bad + ')'); }

/* ---------------- the page ---------------- */
{ const T = H.topics.hemo_float, g = H.groups.filter(q => q.ids.indexOf('hemo_swan') >= 0)[0];
  ok(T && T === S.topics.hemo_float && g.ids.indexOf('hemo_float') === g.ids.indexOf('hemo_swan') + 1 && T.blocks.filter(b => b.widget === 'swan3d').length === 1 && T.blocks[0].p.length < 200 && T.blocks.filter(b => b.fold).length === 3 && T.blocks.some(b => b.go && b.go.length === 3) && T.blocks[T.blocks.length - 1].src === S.SOURCES, 'the page joins the haemodynamics area after the catheter: a short lead, the model, three folds, three ways on');
  const dims = T.blocks.filter(b => b.fold && /dimensions/.test(b.fold))[0].blocks[0].table, deps = T.blocks.filter(b => b.fold && /Depths/.test(b.fold))[0].blocks[0].table;
  ok(dims.rows.length === 14 && dims.rows.every(r => r.length === 4) && /25\.1 ± 2\.8 mm/.test(dims.rows[9][1]) && deps.rows.length === 4 && deps.rows[0].slice(0, 5).join('|') === 'Right internal jugular|17 cm|22 cm|33 cm|48 cm' && /15–20 · 25–30 · 35–40 · 45–50 cm/.test(deps.rows[0][5]), 'the dimension table and the depth table are written from the model');
  ok(S.RULES.length === 9 && /withdraw only with it down/.test(S.RULES[2]) && /40–45 cm/.test(S.RULES[3]) && /1\.25–1\.5 mL/.test(S.RULES[5]) && /zone 3/.test(S.RULES[8]), 'nine rules of the float'); }
{ const ids = S.LABELS.map(l => l.id), B = S.BOX;
  ok(new Set(ids).size === ids.length && S.LABELS.filter(l => l.pri === 1).length === 8 && S.LABELS.every(l => l.text && l.p.every((v, k) => v > B.lo[k] - 4 && v < B.hi[k] + 4) && ['core', 'left', 'bones', 'lungs'].indexOf(l.layer) >= 0) && S.LABELS.filter(l => l.layer === 'core' && l.pri === 1).every(l => F(l.p) < 0.2) && S.LABELS.filter(l => l.size).length >= 11, 'the call-outs: unique, eight always shown, each anchored on its structure, eleven with a size'); }
ok(Object.keys(S.ZONES).every(k => S.ZONES[k].name && S.ZONES[k].short && ['ra', 'rv', 'pa'].indexOf(S.ZONES[k].pos) >= 0) && Object.keys(S.WAVE).join() === 'ra,rv,pa,paop' && !/\bMRN\b|patient name/i.test(require('fs').readFileSync(require('path').join(__dirname, '..', 'src', 'swan.js'), 'utf8')), 'every zone has a name and a trace; nothing here holds a patient');

console.log('swan ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
