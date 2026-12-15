// The real airway of the navigator (airway_real.js) laid over the drawn tree of anatomy.js, in node
const fs = require('fs'), path = require('path');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const g = {}; const read = (f) => fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8');
const load = (f) => { new Function('globalThis', read(f))(g); };
load('anatomy.js');
const drawn = JSON.parse(JSON.stringify(g.PFT_ANAT.TREE3D)), drawnNodes = JSON.parse(JSON.stringify(g.PFT_ANAT.MEDIASTINUM.nodes));
load('airway_real.js');
const AN = g.PFT_ANAT, R = AN.REAL, T = AN.TREE, T3 = AN.TREE3D, ids = Object.keys(T);
const fin = (p) => p.length === 3 && p.every(x => typeof x === 'number' && isFinite(x));
const plen = (p) => { let s = 0; for (let i = 1; i < p.length; i++) s += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1], p[i][2] - p[i - 1][2]); return s; };
// ---- the module and its credit
ok(R && /AeroPath/.test(R.source) && /CC BY 4\.0/.test(R.source) && /arxiv\.org\/abs\/2311\.01138/.test(R.source), 'the module names its source and licence');
ok(read('airway_real.js').length < 1.2e6, 'the module is under 1.2 MB');
// ---- every airway of the tree has a real path
ok(ids.length === 30 && ids.every(k => T3[k] && Array.isArray(T3[k].path) && T3[k].path.length >= 2 && T3[k].path.every(fin)), 'all thirty airways have a centreline path of finite points');
ok(ids.every(k => !T3[k].absent), 'no airway of the drawn tree is missing in this airway');
ok(ids.every(k => T3[k].a === T3[k].path[0] && T3[k].b === T3[k].path[T3[k].path.length - 1] && T3[k].r > 0.5 && T3[k].r < 12), 'a and b are the ends of the path and the calibre is plausible');
const L = {}; ids.forEach(k => { L[k] = plen(T3[k].path); });
ok(L.trachea > 100 && L.trachea < 110 && L.rmb > 18 && L.rmb < 32 && L.lmb > 48 && L.lmb < 66 && L.lmb > 1.8 * L.rmb, 'trachea about 10.5 cm; the left main bronchus about twice the right: ' + [L.trachea, L.rmb, L.lmb].map(x => x.toFixed(1)).join(', '));
ok(ids.filter(k => T[k].parent).every(k => T3[k].off >= 0 && T3[k].off <= L[T[k].parent] + 0.05), 'every airway leaves its parent somewhere along the parent\'s path');
ok(L.trachea - T3.rmb.off > 5 && L.trachea - T3.rmb.off < 15 && T3.rmb.off === T3.lmb.off, 'the main bronchi leave the tracheal path about a centimetre above the carinal ridge');
ok(T3.rb6.off < 6 && T3.rb9.off > T3.rb6.off + 8 && T3.rb10.off === T3.rb9.off, 'the right B6 leaves the lower-lobe bronchus first, as a side branch; B9 and B10 part at its end');
ok(Math.hypot.apply(null, T3.trachea.b) < 1.5, 'the tracheal path ends at the carina, the origin');
ok(T3.rmb.b[0] < 0 && T3.lmb.b[0] > 0 && T3.rul.b[0] < T3.rmb.b[0] && T3.lll.b[2] < T3.lul.b[2], 'x is toward the patient\'s left: the right lung on the negative side; the lower lobe below the upper');
ok(T3.rb6.b[1] < T3.rb6.a[1] && T3.lb6.b[1] < T3.lb6.a[1] && T3.rml.b[1] > T3.rml.a[1], 'the superior segments run posteriorly, the middle lobe anteriorly');
// ---- the mesh
const m = R.mesh();
ok(m === R.mesh() && m.pos.length === R.nv * 3 && m.idx.length === R.nt * 3 && R.nv < 65536 && R.ib === 2, 'the mesh decodes once: ' + R.nv + ' vertices, ' + R.nt + ' triangles, two bytes an index');
let inBox = true, maxI = 0; for (let i = 0; i < m.pos.length; i++) { const c = i % 3; if (!(m.pos[i] >= R.lo[c] - 1e-3 && m.pos[i] <= R.lo[c] + R.size[c] + 1e-3)) inBox = false; }
for (let i = 0; i < m.idx.length; i++) if (m.idx[i] > maxI) maxI = m.idx[i];
ok(inBox && maxI === R.nv - 1, 'every vertex lies in the bounding box and every index names a vertex');
ok(R.size[0] > 150 && R.size[0] < 200 && R.size[2] > 200 && R.size[2] < 240, 'the model is about 18 cm wide and 22 cm tall');
let next = 0, cover = true; R.groups.forEach(q => { if (q[1] !== next || q[2] <= 0 || !T[q[0]]) cover = false; next = q[1] + q[2]; });
ok(cover && next === R.nt && R.groups.length === 29 && !R.groups.some(q => q[0] === 'larynx'), 'the triangle ranges of the 29 airways cover the mesh once, in order');
let vol = 0; for (let t = 0; t < m.idx.length; t += 3) { const a = m.idx[t] * 3, b = m.idx[t + 1] * 3, c = m.idx[t + 2] * 3, P = m.pos;
  vol += (-P[a]) * (P[b + 1] * P[c + 2] - P[b + 2] * P[c + 1]) - P[a + 1] * ((-P[b]) * P[c + 2] - P[b + 2] * (-P[c])) + P[a + 2] * ((-P[b]) * P[c + 1] - P[b + 1] * (-P[c])); }
ok(vol / 6 > 30000 && vol / 6 < 60000, 'with x turned to the patient\'s right the triangles face outward: the wall holds ' + (vol / 6000).toFixed(1) + ' ml');
// ---- nodes and vessels
const N = AN.MEDIASTINUM.nodes;
ok(N.length === 21 && N.every(n => fin(n.p)) && N.filter((n, i) => n.p.join() !== drawnNodes[i].p.join()).length === 21, 'the 21 nodes are moved onto the real airway');
const n7 = N.filter(n => n.id === '7')[0].p;
ok(Math.abs(n7[0]) < 8 && n7[2] < 0 && n7[2] > -25, 'station 7 sits under the carina, between the main bronchi');
const air = []; ids.forEach(k => { if (k !== 'larynx') T3[k].path.forEach(p => air.push([p[0], p[1], p[2], T3[k].r])); });
const gap = (p) => { let d = Infinity; for (let i = 0; i < air.length; i++) { const a = air[i], v = Math.hypot(p[0] - a[0], p[1] - a[1], p[2] - a[2]) - a[3]; if (v < d) d = v; } return d; };
ok(N.every(n => gap(n.p) > 1), 'no node\'s centre lies in or against a lumen, taking each airway as a tube of its own calibre (the exact check against the real lumen is made when the module is generated)');
ok(AN.MEDIASTINUM.vessels.every(v => v.pts.every(fin)) && AN.MEDIASTINUM.vessels.filter(v => v.k !== 'o').every(v => v.pts.every(p => gap(p) > 0)), 'no vessel\'s control point lies inside an airway');
// ---- the drawn tree is kept
ok(AN.TREE3D_DRAWN && AN.TREE3D_DRAWN.trachea.a.join() === drawn.trachea.a.join() && AN.TREE3D_DRAWN.lmb.b.join() === drawn.lmb.b.join() && !AN.TREE3D_DRAWN.trachea.path, 'the drawn tubes are kept as TREE3D_DRAWN');
ok(AN.MEDIASTINUM.DRAWN && AN.MEDIASTINUM.DRAWN.nodes.length === 21 && AN.MEDIASTINUM.DRAWN.nodes[0].p.join() === drawnNodes[0].p.join() && AN.MEDIASTINUM.DRAWN.vessels.length === AN.MEDIASTINUM.vessels.length, 'and the drawn mediastinum as MEDIASTINUM.DRAWN');
console.log('airway ' + pass + ' passed, ' + fail + ' failed');
