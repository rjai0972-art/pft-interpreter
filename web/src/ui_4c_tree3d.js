
/* ========================================================================== Learn: the 3D airway
   A navigable three-dimensional model of the same tree (three.js, inlined; MIT). Two views share one WebGL canvas:
   "outside" — the whole tree, orbit with a drag, zoom with the wheel or a pinch, tap a branch to go there;
   "inside" — the bronchoscopist's view from the current airway, built on the fly by marching cubes over the union of
   the airway capsules around that node, so the openings ahead are real holes in the wall; drag to look around,
   tap an opening to advance.
   Since v8.26 the airway is a real one (airway_real.js: a public CT, AeroPath case 7, CC BY 4.0, the same model as the
   printed phantom): the outside view draws its wall, the inside view is its lumen, and the scope moves along its real
   centreline, entering a side branch where it really leaves. Without that module the drawn tubes of anatomy.js are used. */
const MC_EDGE = [0,265,515,778,1030,1295,1541,1804,2060,2309,2575,2822,3082,3331,3593,3840,400,153,915,666,1430,1183,1941,1692,2460,2197,2975,2710,3482,3219,3993,3728,560,825,51,314,1590,1855,1077,1340,2620,2869,2111,2358,3642,3891,3129,3376,928,681,419,170,1958,1711,1445,1196,2988,2725,2479,2214,4010,3747,3497,3232,1120,1385,1635,1898,102,367,613,876,3180,3429,3695,3942,2154,2403,2665,2912,1520,1273,2035,1786,502,255,1013,764,3580,3317,4095,3830,2554,2291,3065,2800,1616,1881,1107,1370,598,863,85,348,3676,3925,3167,3414,2650,2899,2137,2384,1984,1737,1475,1226,966,719,453,204,4044,3781,3535,3270,3018,2755,2505,2240,2240,2505,2755,3018,3270,3535,3781,4044,204,453,719,966,1226,1475,1737,1984,2384,2137,2899,2650,3414,3167,3925,3676,348,85,863,598,1370,1107,1881,1616,2800,3065,2291,2554,3830,4095,3317,3580,764,1013,255,502,1786,2035,1273,1520,2912,2665,2403,2154,3942,3695,3429,3180,876,613,367,102,1898,1635,1385,1120,3232,3497,3747,4010,2214,2479,2725,2988,1196,1445,1711,1958,170,419,681,928,3376,3129,3891,3642,2358,2111,2869,2620,1340,1077,1855,1590,314,51,825,560,3728,3993,3219,3482,2710,2975,2197,2460,1692,1941,1183,1430,666,915,153,400,3840,3593,3331,3082,2822,2575,2309,2060,1804,1541,1295,1030,778,515,265,0];
const MC_TRI = [[],[0,8,3],[0,1,9],[1,8,3,9,8,1],[1,2,10],[0,8,3,1,2,10],[9,2,10,0,2,9],[2,8,3,2,10,8,10,9,8],[3,11,2],[0,11,2,8,11,0],[1,9,0,2,3,11],[1,11,2,1,9,11,9,8,11],[3,10,1,11,10,3],[0,10,1,0,8,10,8,11,10],[3,9,0,3,11,9,11,10,9],[9,8,10,10,8,11],[4,7,8],[4,3,0,7,3,4],[0,1,9,8,4,7],[4,1,9,4,7,1,7,3,1],[1,2,10,8,4,7],[3,4,7,3,0,4,1,2,10],[9,2,10,9,0,2,8,4,7],[2,10,9,2,9,7,2,7,3,7,9,4],[8,4,7,3,11,2],[11,4,7,11,2,4,2,0,4],[9,0,1,8,4,7,2,3,11],[4,7,11,9,4,11,9,11,2,9,2,1],[3,10,1,3,11,10,7,8,4],[1,11,10,1,4,11,1,0,4,7,11,4],[4,7,8,9,0,11,9,11,10,11,0,3],[4,7,11,4,11,9,9,11,10],[9,5,4],[9,5,4,0,8,3],[0,5,4,1,5,0],[8,5,4,8,3,5,3,1,5],[1,2,10,9,5,4],[3,0,8,1,2,10,4,9,5],[5,2,10,5,4,2,4,0,2],[2,10,5,3,2,5,3,5,4,3,4,8],[9,5,4,2,3,11],[0,11,2,0,8,11,4,9,5],[0,5,4,0,1,5,2,3,11],[2,1,5,2,5,8,2,8,11,4,8,5],[10,3,11,10,1,3,9,5,4],[4,9,5,0,8,1,8,10,1,8,11,10],[5,4,0,5,0,11,5,11,10,11,0,3],[5,4,8,5,8,10,10,8,11],[9,7,8,5,7,9],[9,3,0,9,5,3,5,7,3],[0,7,8,0,1,7,1,5,7],[1,5,3,3,5,7],[9,7,8,9,5,7,10,1,2],[10,1,2,9,5,0,5,3,0,5,7,3],[8,0,2,8,2,5,8,5,7,10,5,2],[2,10,5,2,5,3,3,5,7],[7,9,5,7,8,9,3,11,2],[9,5,7,9,7,2,9,2,0,2,7,11],[2,3,11,0,1,8,1,7,8,1,5,7],[11,2,1,11,1,7,7,1,5],[9,5,8,8,5,7,10,1,3,10,3,11],[5,7,0,5,0,9,7,11,0,1,0,10,11,10,0],[11,10,0,11,0,3,10,5,0,8,0,7,5,7,0],[11,10,5,7,11,5],[10,6,5],[0,8,3,5,10,6],[9,0,1,5,10,6],[1,8,3,1,9,8,5,10,6],[1,6,5,2,6,1],[1,6,5,1,2,6,3,0,8],[9,6,5,9,0,6,0,2,6],[5,9,8,5,8,2,5,2,6,3,2,8],[2,3,11,10,6,5],[11,0,8,11,2,0,10,6,5],[0,1,9,2,3,11,5,10,6],[5,10,6,1,9,2,9,11,2,9,8,11],[6,3,11,6,5,3,5,1,3],[0,8,11,0,11,5,0,5,1,5,11,6],[3,11,6,0,3,6,0,6,5,0,5,9],[6,5,9,6,9,11,11,9,8],[5,10,6,4,7,8],[4,3,0,4,7,3,6,5,10],[1,9,0,5,10,6,8,4,7],[10,6,5,1,9,7,1,7,3,7,9,4],[6,1,2,6,5,1,4,7,8],[1,2,5,5,2,6,3,0,4,3,4,7],[8,4,7,9,0,5,0,6,5,0,2,6],[7,3,9,7,9,4,3,2,9,5,9,6,2,6,9],[3,11,2,7,8,4,10,6,5],[5,10,6,4,7,2,4,2,0,2,7,11],[0,1,9,4,7,8,2,3,11,5,10,6],[9,2,1,9,11,2,9,4,11,7,11,4,5,10,6],[8,4,7,3,11,5,3,5,1,5,11,6],[5,1,11,5,11,6,1,0,11,7,11,4,0,4,11],[0,5,9,0,6,5,0,3,6,11,6,3,8,4,7],[6,5,9,6,9,11,4,7,9,7,11,9],[10,4,9,6,4,10],[4,10,6,4,9,10,0,8,3],[10,0,1,10,6,0,6,4,0],[8,3,1,8,1,6,8,6,4,6,1,10],[1,4,9,1,2,4,2,6,4],[3,0,8,1,2,9,2,4,9,2,6,4],[0,2,4,4,2,6],[8,3,2,8,2,4,4,2,6],[10,4,9,10,6,4,11,2,3],[0,8,2,2,8,11,4,9,10,4,10,6],[3,11,2,0,1,6,0,6,4,6,1,10],[6,4,1,6,1,10,4,8,1,2,1,11,8,11,1],[9,6,4,9,3,6,9,1,3,11,6,3],[8,11,1,8,1,0,11,6,1,9,1,4,6,4,1],[3,11,6,3,6,0,0,6,4],[6,4,8,11,6,8],[7,10,6,7,8,10,8,9,10],[0,7,3,0,10,7,0,9,10,6,7,10],[10,6,7,1,10,7,1,7,8,1,8,0],[10,6,7,10,7,1,1,7,3],[1,2,6,1,6,8,1,8,9,8,6,7],[2,6,9,2,9,1,6,7,9,0,9,3,7,3,9],[7,8,0,7,0,6,6,0,2],[7,3,2,6,7,2],[2,3,11,10,6,8,10,8,9,8,6,7],[2,0,7,2,7,11,0,9,7,6,7,10,9,10,7],[1,8,0,1,7,8,1,10,7,6,7,10,2,3,11],[11,2,1,11,1,7,10,6,1,6,7,1],[8,9,6,8,6,7,9,1,6,11,6,3,1,3,6],[0,9,1,11,6,7],[7,8,0,7,0,6,3,11,0,11,6,0],[7,11,6],[7,6,11],[3,0,8,11,7,6],[0,1,9,11,7,6],[8,1,9,8,3,1,11,7,6],[10,1,2,6,11,7],[1,2,10,3,0,8,6,11,7],[2,9,0,2,10,9,6,11,7],[6,11,7,2,10,3,10,8,3,10,9,8],[7,2,3,6,2,7],[7,0,8,7,6,0,6,2,0],[2,7,6,2,3,7,0,1,9],[1,6,2,1,8,6,1,9,8,8,7,6],[10,7,6,10,1,7,1,3,7],[10,7,6,1,7,10,1,8,7,1,0,8],[0,3,7,0,7,10,0,10,9,6,10,7],[7,6,10,7,10,8,8,10,9],[6,8,4,11,8,6],[3,6,11,3,0,6,0,4,6],[8,6,11,8,4,6,9,0,1],[9,4,6,9,6,3,9,3,1,11,3,6],[6,8,4,6,11,8,2,10,1],[1,2,10,3,0,11,0,6,11,0,4,6],[4,11,8,4,6,11,0,2,9,2,10,9],[10,9,3,10,3,2,9,4,3,11,3,6,4,6,3],[8,2,3,8,4,2,4,6,2],[0,4,2,4,6,2],[1,9,0,2,3,4,2,4,6,4,3,8],[1,9,4,1,4,2,2,4,6],[8,1,3,8,6,1,8,4,6,6,10,1],[10,1,0,10,0,6,6,0,4],[4,6,3,4,3,8,6,10,3,0,3,9,10,9,3],[10,9,4,6,10,4],[4,9,5,7,6,11],[0,8,3,4,9,5,11,7,6],[5,0,1,5,4,0,7,6,11],[11,7,6,8,3,4,3,5,4,3,1,5],[9,5,4,10,1,2,7,6,11],[6,11,7,1,2,10,0,8,3,4,9,5],[7,6,11,5,4,10,4,2,10,4,0,2],[3,4,8,3,5,4,3,2,5,10,5,2,11,7,6],[7,2,3,7,6,2,5,4,9],[9,5,4,0,8,6,0,6,2,6,8,7],[3,6,2,3,7,6,1,5,0,5,4,0],[6,2,8,6,8,7,2,1,8,4,8,5,1,5,8],[9,5,4,10,1,6,1,7,6,1,3,7],[1,6,10,1,7,6,1,0,7,8,7,0,9,5,4],[4,0,10,4,10,5,0,3,10,6,10,7,3,7,10],[7,6,10,7,10,8,5,4,10,4,8,10],[6,9,5,6,11,9,11,8,9],[3,6,11,0,6,3,0,5,6,0,9,5],[0,11,8,0,5,11,0,1,5,5,6,11],[6,11,3,6,3,5,5,3,1],[1,2,10,9,5,11,9,11,8,11,5,6],[0,11,3,0,6,11,0,9,6,5,6,9,1,2,10],[11,8,5,11,5,6,8,0,5,10,5,2,0,2,5],[6,11,3,6,3,5,2,10,3,10,5,3],[5,8,9,5,2,8,5,6,2,3,8,2],[9,5,6,9,6,0,0,6,2],[1,5,8,1,8,0,5,6,8,3,8,2,6,2,8],[1,5,6,2,1,6],[1,3,6,1,6,10,3,8,6,5,6,9,8,9,6],[10,1,0,10,0,6,9,5,0,5,6,0],[0,3,8,5,6,10],[10,5,6],[11,5,10,7,5,11],[11,5,10,11,7,5,8,3,0],[5,11,7,5,10,11,1,9,0],[10,7,5,10,11,7,9,8,1,8,3,1],[11,1,2,11,7,1,7,5,1],[0,8,3,1,2,7,1,7,5,7,2,11],[9,7,5,9,2,7,9,0,2,2,11,7],[7,5,2,7,2,11,5,9,2,3,2,8,9,8,2],[2,5,10,2,3,5,3,7,5],[8,2,0,8,5,2,8,7,5,10,2,5],[9,0,1,5,10,3,5,3,7,3,10,2],[9,8,2,9,2,1,8,7,2,10,2,5,7,5,2],[1,3,5,3,7,5],[0,8,7,0,7,1,1,7,5],[9,0,3,9,3,5,5,3,7],[9,8,7,5,9,7],[5,8,4,5,10,8,10,11,8],[5,0,4,5,11,0,5,10,11,11,3,0],[0,1,9,8,4,10,8,10,11,10,4,5],[10,11,4,10,4,5,11,3,4,9,4,1,3,1,4],[2,5,1,2,8,5,2,11,8,4,5,8],[0,4,11,0,11,3,4,5,11,2,11,1,5,1,11],[0,2,5,0,5,9,2,11,5,4,5,8,11,8,5],[9,4,5,2,11,3],[2,5,10,3,5,2,3,4,5,3,8,4],[5,10,2,5,2,4,4,2,0],[3,10,2,3,5,10,3,8,5,4,5,8,0,1,9],[5,10,2,5,2,4,1,9,2,9,4,2],[8,4,5,8,5,3,3,5,1],[0,4,5,1,0,5],[8,4,5,8,5,3,9,0,5,0,3,5],[9,4,5],[4,11,7,4,9,11,9,10,11],[0,8,3,4,9,7,9,11,7,9,10,11],[1,10,11,1,11,4,1,4,0,7,4,11],[3,1,4,3,4,8,1,10,4,7,4,11,10,11,4],[4,11,7,9,11,4,9,2,11,9,1,2],[9,7,4,9,11,7,9,1,11,2,11,1,0,8,3],[11,7,4,11,4,2,2,4,0],[11,7,4,11,4,2,8,3,4,3,2,4],[2,9,10,2,7,9,2,3,7,7,4,9],[9,10,7,9,7,4,10,2,7,8,7,0,2,0,7],[3,7,10,3,10,2,7,4,10,1,10,0,4,0,10],[1,10,2,8,7,4],[4,9,1,4,1,7,7,1,3],[4,9,1,4,1,7,0,8,1,8,7,1],[4,0,3,7,4,3],[4,8,7],[9,10,8,10,11,8],[3,0,9,3,9,11,11,9,10],[0,1,10,0,10,8,8,10,11],[3,1,10,11,3,10],[1,2,11,1,11,9,9,11,8],[3,0,9,3,9,11,1,2,9,2,11,9],[0,2,11,8,0,11],[3,2,11],[2,3,8,2,8,10,10,8,9],[9,10,2,0,9,2],[2,3,8,2,8,10,0,1,8,1,10,8],[1,10,2],[1,3,8,9,1,8],[0,9,1],[0,3,8],[]];
const T3 = { mode: 'out', renderer: null, canvas: null, rendererIn: null, canvasIn: null, out: null, med: null, inn: null, innFor: '', raf: 0, size: [0, 0], sizeIn: [0, 0], drag: null, dragIn: null, ctZ: 20, yaw: 0, pitch: 0, orbit: { th: 0.5, ph: 1.25, d: 330 }, orbitMed: { th: 0.4, ph: 1.35, d: 430 }, tween: null, depth: 6, depthFor: '', labels: true, overlay: true, level: true, roll: 0, vlabels: true, hint: '' };
function t3Orbit() { return T3.mode === 'out' ? T3.orbit : T3.orbitMed; }
/* ---- position along the current airway, in millimetres from its start (real lengths: trachea 11 cm, RMB 2.4 cm, LMB 4.6 cm …) */
/* each airway has a centreline path (the real one from airway_real.js, or the straight a→b of the drawn tree): lengths and
   positions are measured along it */
function t3Path(id) {
  const n = AN.TREE3D[id]; if (n._p) return n._p;
  const pts = (n.path && n.path.length > 1 ? n.path : [n.a, n.b]).map(toScene), cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + pts[i].distanceTo(pts[i - 1]));
  n._p = { pts: pts, cum: cum, len: cum[cum.length - 1] };
  return n._p;
}
function t3At(id, mm) {
  const p = t3Path(id), d = Math.max(0, Math.min(p.len, mm)); let i = 1; while (i < p.cum.length - 1 && p.cum[i] < d) i++;
  const a = p.pts[i - 1], b = p.pts[i], t = (d - p.cum[i - 1]) / ((p.cum[i] - p.cum[i - 1]) || 1);
  const j0 = Math.max(0, i - 4), j1 = Math.min(p.pts.length - 1, i + 3), dir = p.pts[j1].clone().sub(p.pts[j0]);   // smoothed over about a centimetre
  if (dir.lengthSq() < 1e-9) dir.set(0, -1, 0);
  return { p: a.clone().lerp(b, t), dir: dir.normalize() };
}
function t3Len(id) { return t3Path(id).len; }
/* where an airway leaves its parent's path, in millimetres from the parent's start (the parent's end in the drawn tree) */
function t3Off(k) { const n = AN.TREE3D[k], par = AN.TREE[k].parent; if (!par) return 0; return Math.min(t3Len(par), (n && typeof n.off === 'number' && n.path) ? n.off : t3Len(par)); }
/* a point a little way into a kid's own lumen: past the stretch of its real path that still runs inside the parent */
function t3KidAt(k, extra) { const par = AN.TREE[k].parent, lead = par ? Math.min(12, Math.max(0, t3Len(par) - t3Off(k))) : 0; return t3At(k, Math.min(t3Len(k) * (lead ? 0.8 : 0.5), lead + extra)).p; }
function t3Absent(k) { return !!(AN.TREE3D[k] && AN.TREE3D[k].absent); }
/* pulling back out of an airway puts the scope in the parent just above the opening it came from */
function t3BackDepth(k) { const par = AN.TREE[k].parent; return Math.max(0, Math.min(t3MaxDepth(par), t3Off(k)) - 4); }
function t3Depth() { if (T3.depthFor !== treeAt) { T3.depthFor = treeAt; T3.depth = Math.min(4, t3Len(treeAt) * 0.4); } return T3.depth; }
function t3MaxDepth(id) { const len = t3Len(id); return AN.TREE[id].kids.length > 1 ? Math.max(0, len - 10) : len; }   // the tip is held a centimetre back from a carina to see both openings
function t3SetDepth(mm) {
  T3.depthFor = treeAt; T3.depth = Math.max(0, Math.min(t3MaxDepth(treeAt), mm));
  if (treeAt === 'trachea') treeLevel = T3.depth < 60 ? 'upper' : 'lower';   // the scope view's ring follows the level
  if (T3.inn && T3.inn.id === treeAt) T3.tween = { from: T3.inn.camera.position.clone(), t0: performance.now(), dur: 280 };   // glide, don't jump
}
const T3_STEP = 5;   // millimetres per press: small steps read as a smooth advance
/* advance or pull back by `mm`; past the end the openings must be chosen, before the start the scope is back in the parent */
function t3Move(mm) {
  const T = AN.TREE, n = T[treeAt], d = t3Depth();
  if (mm < 0 && d <= T3_STEP && n.parent) { T3.refocus = true; t3Enter(n.parent, t3BackDepth(treeAt)); return; }   // from the mouth of a bronchus, back out to the parent
  if (mm > 0 && d >= t3MaxDepth(treeAt) - 0.5 && n.kids.length === 1) { T3.refocus = true; t3Enter(n.kids[0], 4); return; }
  const level = treeLevel;
  t3SetDepth(d + mm);
  if (treeAt === 'trachea' && treeLevel !== level) { render(); return; }   // the ring changes level: redraw the page
  t3UpdateNav();
}
/* the readout and the corner map follow the scope without redrawing the page */
function t3UpdateNav() {
  const el = document.querySelector('[data-3d-depth]'); if (el) el.textContent = t3DepthText();
  if (typeof mapTip === 'function') mapTip();
}
/* go to another airway with the scope at a given depth in it (the depth is set before the page re-renders) */
function t3Enter(id, mm) {
  T3.depthFor = id; T3.depth = Math.max(0, Math.min(t3MaxDepth(id), mm));
  if (id === 'trachea') treeLevel = T3.depth < 60 ? 'upper' : 'lower';
  treeGo(id, true);
}
/* the distance readout: into this airway, to the next branching, and from the vocal cords along the whole path */
function t3DepthText() {
  const T = AN.TREE, n = T[treeAt], d = t3Depth(), len = t3Len(treeAt), path = treePath(treeAt);
  if (treeAt === 'larynx') return 'At the larynx: the vocal cords are the start of the measured path.';
  let fromCords = 0; path.forEach(k => { if (k !== 'larynx' && k !== treeAt) fromCords += t3Len(k); }); fromCords += d;
  const cm = (v) => (v / 10).toFixed(1) + ' cm';
  const next = AN.NEXT_BRANCH[treeAt] || (n.kids.length ? 'the next branching' : 'the end of the navigable airway');
  const rest = len - d, atEnd = d >= t3MaxDepth(treeAt) - 0.5;
  return cm(d) + ' into the ' + n.name.toLowerCase().replace(/ \(.*\)$/, '') + ' (' + cm(len) + ' long) · ' + (atEnd ? (n.kids.length > 1 ? cm(rest) + ' to ' + next + ', tip held back to see it: choose an opening' : (n.kids.length ? 'at ' + next : 'end of the navigable airway')) : cm(rest) + ' to ' + next) + ' · ' + cm(fromCords) + ' from the vocal cords';
}
function t3Available() { return typeof THREE !== 'undefined' && (function () { try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl') || c.getContext('experimental-webgl'))); } catch (e) { return false; } })(); }
const V3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);
/* three.js is y-up and right-handed; the model is z-up with x toward the patient's left and y anterior: map (x, y, z) model →
   (x, z, y) scene, so the scene's +z is anterior (facing the default camera) and the patient's left is the viewer's right,
   the anterior view of a chest film. (Negating any one axis would mirror the anatomy.) */
const toScene = (a) => new THREE.Vector3(a[0], a[2], a[1]);
function t3Seg(id) { const n = AN.TREE3D[id]; return { a: toScene(n.a), b: toScene(n.b), r: n.r, rings: !!n.rings }; }
/* a text label that always faces the camera (a sprite drawn on a small canvas), sized in millimetres */
function t3Label(text, opts) {
  opts = opts || {};
  const px = 28, cv = document.createElement('canvas'), c0 = cv.getContext('2d');
  c0.font = '600 ' + px + 'px system-ui, sans-serif';
  const w = Math.ceil(c0.measureText(text).width) + 20, hh = px + 16;
  cv.width = w; cv.height = hh;
  const c = cv.getContext('2d');
  c.font = '600 ' + px + 'px system-ui, sans-serif'; c.textBaseline = 'middle'; c.textAlign = 'center';
  c.lineJoin = 'round'; c.lineWidth = 7; c.strokeStyle = opts.halo || 'rgba(255,255,255,0.92)'; c.strokeText(text, w / 2, hh / 2);
  c.fillStyle = opts.color || '#2b2520'; c.fillText(text, w / 2, hh / 2);
  const tex = new THREE.CanvasTexture(cv); tex.minFilter = THREE.LinearFilter;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false }));
  const hmm = opts.h || 7; sp.scale.set(hmm * w / hh, hmm, 1); sp.renderOrder = 10;
  return sp;
}
/* ---- the outside scene: a capsule per airway */
function t3BuildOut() {
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xfff4ec, 0x5a4a44, 0.9));
  const sun = new THREE.DirectionalLight(0xffffff, 0.7); sun.position.set(120, 200, 160); scene.add(sun);
  const meshes = {}, group = new THREE.Group(), real = t3RealGeo();
  let realMesh = null;
  if (real) { realMesh = new THREE.Mesh(real, t3OutMats()); realMesh.userData.real = true; group.add(realMesh); }   // the real airway: one mesh, a triangle range per airway
  else Object.keys(AN.TREE3D).forEach(id => {
    const s = t3Seg(id), dir = s.b.clone().sub(s.a), len = dir.length();
    const geo = new THREE.CylinderGeometry(s.r, s.r * (AN.TREE[id].kids.length ? 1 : 0.85), len, 20, 1, true);
    const mat = new THREE.MeshStandardMaterial({ color: 0xd9a49c, roughness: 0.55, metalness: 0.02 });
    const m = new THREE.Mesh(geo, mat);
    m.position.copy(s.a).add(dir.clone().multiplyScalar(0.5));
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    m.userData.id = id; group.add(m); meshes[id] = m;
    const j = new THREE.Mesh(new THREE.SphereGeometry(s.r, 16, 12), mat); j.position.copy(s.b); j.userData.id = id; group.add(j); meshes[id + '.j'] = j;
  });
  scene.add(group);
  const cam = new THREE.PerspectiveCamera(38, 1, 1, 2000);
  return { scene: scene, camera: cam, meshes: meshes, group: group, real: realMesh };
}
/* the real airway as one geometry in the scene's frame, with a group (triangle range) per airway id */
function t3RealGeo() {
  if (T3.realGeo !== undefined) return T3.realGeo;
  T3.realGeo = null;
  const R = AN.REAL; if (!R || typeof R.mesh !== 'function') return null;
  let m; try { m = R.mesh(); } catch (e) { return null; }
  const pos = new Float32Array(m.pos.length);
  for (let i = 0; i < m.pos.length; i += 3) { pos[i] = m.pos[i]; pos[i + 1] = m.pos[i + 2]; pos[i + 2] = m.pos[i + 1]; }   // model (x, y, z) → scene (x, z, y), as toScene
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setIndex(new THREE.BufferAttribute(m.idx, 1)); geo.computeVertexNormals();
  R.groups.forEach(g => geo.addGroup(g[1] * 3, g[2] * 3, 0));
  T3.realIds = R.groups.map(g => g[0]);
  T3.realGeo = geo;
  return geo;
}
function t3FaceId(fi) { const R = AN.REAL; if (!R) return null; for (let i = 0; i < R.groups.length; i++) { const g = R.groups[i]; if (fi >= g[1] && fi < g[1] + g[2]) return g[0]; } return null; }
/* v8.29: where a node lies against an airway, the wall over it. The triangles of the real mesh within reach of the node
   are drawn dark and see-through in the scope view (where the needle would go), and can be tapped for the EBUS card.
   Darkest right over the node, fading to nothing about 3 mm out (an alpha on each vertex). Built once. */
function t3NodePatches() {
  if (T3.patches !== undefined) return T3.patches;
  T3.patches = [];
  const geo = t3RealGeo(), R = AN.REAL, M = AN.MEDIASTINUM; if (!geo || !R || !M) return T3.patches;
  const pos = geo.getAttribute('position').array, idx = geo.getIndex().array, nv = pos.length / 3;
  const vg = new Int16Array(nv).fill(-1);   // the airway each vertex belongs to
  R.groups.forEach((g, gi) => { for (let i = g[1] * 3, e = (g[1] + g[2]) * 3; i < e; i++) vg[idx[i]] = gi; });
  const d2 = new Float32Array(nv);
  (M.nodes || []).forEach(nd => {
    const c = toScene(nd.p); let best = Infinity, v0 = -1;
    for (let i = 0; i < nv; i++) { const dx = pos[3 * i] - c.x, dy = pos[3 * i + 1] - c.y, dz = pos[3 * i + 2] - c.z, d = dx * dx + dy * dy + dz * dz; d2[i] = d; if (d < best) { best = d; v0 = i; } }
    const d0 = Math.sqrt(best); if (v0 < 0 || d0 > 5.2 || vg[v0] < 0) return;   // not against a wall
    const host = R.groups[vg[v0]][0], wall = Math.max(0.8, Math.min(2.4, 0.45 + 0.25 * AN.TREE3D[host].r));
    const lim = d0 + wall + 3.2, lim2 = lim * lim, full = d0 + wall + 0.6, map = new Map(), P = [], C = [], tri = [];
    const at = (i) => {
      let j = map.get(i);
      if (j === undefined) { j = P.length / 3; map.set(i, j); P.push(pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]); const a = Math.max(0, Math.min(1, (lim - Math.sqrt(d2[i])) / (lim - full))); C.push(0.07, 0.03, 0.04, 0.5 * a * a * (3 - 2 * a)); }
      return j;
    };
    for (let t = 0; t < idx.length; t += 3) if (d2[idx[t]] <= lim2 || d2[idx[t + 1]] <= lim2 || d2[idx[t + 2]] <= lim2) tri.push(at(idx[t]), at(idx[t + 1]), at(idx[t + 2]));
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); g.setIndex(tri);
    T3.patches.push({ id: nd.id, host: host, c: c, at: new THREE.Vector3(pos[3 * v0], pos[3 * v0 + 1], pos[3 * v0 + 2]), geo: g });
  });
  return T3.patches;
}
/* v8.32: the EBUS screen of the scope view. The ultrasound picture no longer sits in the view by itself: where a node lies
   against the wall in view, the EBUS button beside the joystick lights; pressed, the picture comes up over a lower corner
   of the view (the drawing of the node's EBUS card without the card: tap it for the card), and it goes down when the
   button is pressed again, when it is closed, or when the scope has moved on from that node.
   T3.ebusNear: the node in reach (found once a frame in t3ViewLabels); T3.ebusShown: the node whose picture is up. */
const T3_EBUS_REACH = 24;   // mm from the scope's tip to the node's place on the wall
function t3SonoScreen(id) {
  let svg = null, st = null;
  try { st = typeof stationOf === 'function' ? stationOf(id) : null; const fig = st && typeof sonoFig === 'function' ? sonoFig(st, id) : null; svg = fig && fig.querySelector ? fig.querySelector('svg.an-sono') : null; } catch (x) { svg = null; }
  return [
    h('div', { class: 'an-ebus-screen-h' }, [h('b', { text: (svg ? 'EBUS · station ' : 'Station ') + id }),
      h('button', { type: 'button', class: 'an-ebus-screen-x', 'data-ebus-hide': '1', 'aria-label': 'Hide the ultrasound picture', text: '✕', onclick: () => { T3.ebusShown = null; t3EbusSync(); } })]),
    h('button', { type: 'button', class: 'an-ebus-screen-pic', 'data-ebus-card': id, 'aria-label': 'Station ' + id + (st ? ', ' + st.name : '') + ': open its card', onclick: () => { if (typeof ebusPop === 'function') ebusPop(id); } },
      [svg, h('span', { class: 'an-ebus-screen-t', text: (st ? st.name + ' · ' : '') + 'tap for the card' })])];
}
function t3EbusSync() {
  const near = T3.ebusNear || null, shown = T3.ebusShown || null, b = T3.ebusBtn, sc = T3.sono;
  if (b && b.isConnected) {
    const key = (near || '') + '|' + (shown || '');
    if (b.getAttribute('data-ebus-state') !== key) {
      b.setAttribute('data-ebus-state', key); b.setAttribute('data-3d-ebus', near || '');
      b.disabled = !near && !shown; b.classList.toggle('lit', !!near && !shown); b.setAttribute('aria-pressed', shown ? 'true' : 'false');
      b.textContent = shown ? 'Hide EBUS' : 'EBUS';
      b.setAttribute('aria-label', shown ? 'Hide the ultrasound picture' : near ? 'A node lies against the wall here: show its ultrasound picture' : 'EBUS: lights where a node lies against the wall');
    }
  }
  if (sc && sc.isConnected) {
    if (!shown) { if (!sc.hidden) sc.hidden = true; if (sc.getAttribute('data-ebus-screen')) { sc.setAttribute('data-ebus-screen', ''); sc.replaceChildren(); } }
    else {
      if (sc.getAttribute('data-ebus-screen') !== shown) { sc.setAttribute('data-ebus-screen', shown); sc.replaceChildren.apply(sc, t3SonoScreen(shown)); }
      sc.classList.toggle('left', T3.ebusSide === 'left'); sc.hidden = false;
    }
  }
}
function t3EbusToggle() {
  if (T3.ebusShown) T3.ebusShown = null; else if (T3.ebusNear) T3.ebusShown = T3.ebusNear;
  t3EbusSync();
}
function t3OutMats() {
  if (!T3.mats) T3.mats = { n: new THREE.MeshStandardMaterial({ color: 0xd9a49c, roughness: 0.55, side: THREE.DoubleSide }), on: new THREE.MeshStandardMaterial({ color: 0xa7c1d6, roughness: 0.55, side: THREE.DoubleSide }), cur: new THREE.MeshStandardMaterial({ color: 0x6f93b3, roughness: 0.5, emissive: 0x203040, side: THREE.DoubleSide }) };
  return [T3.mats.n, T3.mats.on, T3.mats.cur];
}
/* ---- the mediastinum: the same tree with the vessels, the oesophagus, the spine, the heart and the nodal stations around it.
   The parts (geometries, sample points, labels) are built once and shared by the mediastinum view and the see-through
   overlay of the scope view. */
const MED_COL = { a: 0xd3534a, v: 0x4b78cc, e: 0xb9b0a4, o: 0xd9d2c6, n: 0x8ea33e, h: 0xe0a0a0 };
function t3MedParts() {
  if (T3.parts) return T3.parts;
  const M = AN.MEDIASTINUM, parts = [];
  (M.vessels || []).forEach(x => {
    const pts = x.pts.map(toScene), curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.5);
    parts.push({ id: x.id, k: x.k, l: x.l, sl: x.sl || x.l, nl: !!x.nl, r: x.r, geo: new THREE.TubeGeometry(curve, Math.max(12, pts.length * 10), x.r, 14, false), caps: [pts[0], pts[pts.length - 1]], samples: curve.getPoints(24), lp: pts[Math.min(pts.length - 1, x.lp || 0)] });
  });
  (M.blobs || []).forEach(b => {
    const c = toScene(b.c);
    parts.push({ id: b.id, k: b.k, l: b.l, sl: b.l, nl: false, r: Math.min(b.s[0], b.s[1], b.s[2]), geo: new THREE.SphereGeometry(1, 28, 20), pos: c, scale: [b.s[0], b.s[2], b.s[1]], samples: [c], lp: c, ghost: b.k === 'h' });
  });
  (M.nodes || []).forEach(nd => {
    const c = toScene(nd.p);
    parts.push({ id: nd.id, k: 'n', l: 'station ' + nd.id, sl: nd.id, nl: false, r: 4, geo: new THREE.SphereGeometry(4, 14, 10), pos: c, samples: [c], lp: c, station: nd.id });
  });
  T3.parts = parts;
  return parts;
}
function t3BuildMed() {
  const v = t3BuildOut(), grp = new THREE.Group(), labels = new THREE.Group();
  const mat = (k, extra) => new THREE.MeshStandardMaterial(Object.assign({ color: MED_COL[k], roughness: 0.55, metalness: 0.02 }, extra || {}));
  t3MedParts().forEach(x => {
    const m = x.ghost ? mat('h', { transparent: true, opacity: 0.13, depthWrite: false }) : (x.k === 'o' ? mat('o', { transparent: true, opacity: 0.55 }) : (x.k === 'e' ? mat('e', { transparent: true, opacity: 0.92 }) : (x.pos && x.k === 'v' ? mat('v', { transparent: true, opacity: 0.85 }) : mat(x.k, x.k === 'n' ? { roughness: 0.6 } : {}))));
    const mesh = new THREE.Mesh(x.geo, m);
    if (x.pos) { mesh.position.copy(x.pos); if (x.scale) mesh.scale.set(x.scale[0], x.scale[1], x.scale[2]); }
    mesh.userData.lm = x.l; mesh.userData.mid = x.id; mesh.userData.k = x.k; if (x.station) mesh.userData.station = x.station; if (x.ghost) mesh.renderOrder = -1;
    grp.add(mesh);
    (x.caps || []).forEach(p => { const cap = new THREE.Mesh(new THREE.SphereGeometry(x.r, 12, 10), m); cap.position.copy(p); cap.userData.lm = x.l; cap.userData.mid = x.id; cap.userData.k = x.k; grp.add(cap); });
    if (!x.nl) {
      const lab = x.k === 'n' ? t3Label(x.sl, { h: 6.5, color: '#2f3a0e', halo: 'rgba(240,244,220,0.95)' }) : t3Label(x.sl, { h: 9 });
      lab.position.copy(x.lp).add(x.k === 'n' ? new THREE.Vector3(0, 6.5, 3) : (x.pos ? new THREE.Vector3(0, x.ghost ? -x.scale[1] - 8 : 0, (x.scale ? x.scale[2] : x.r) + 2) : new THREE.Vector3(0, x.r + 6, x.r + 2)));
      labels.add(lab);
    }
  });
  v.scene.add(grp); v.scene.add(labels); v.med = grp; v.labels = labels;
  // the cross-section marker: a ring around the airway at the scope's position with a tick at 12 o'clock (anterior)
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.11, 10, 48), new THREE.MeshStandardMaterial({ color: 0x2f6fbf, emissive: 0x1a4a8a, roughness: 0.35 }));
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1, 48), new THREE.MeshBasicMaterial({ color: 0x5f8fd0, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }));
  const tick = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), new THREE.MeshStandardMaterial({ color: 0xf2c14e, emissive: 0x8a5a00 }));
  const mk = new THREE.Group(); mk.add(ring); mk.add(disc); mk.add(tick); v.scene.add(mk); v.marker = mk; v.tick = tick;
  return v;
}
/* the structure hovered in a 2D picture glows in the 3D one (a warm emissive copy of its material; nodes grow) */
function t3Highlight(v) {
  const hl = T3.hl || {}, want = {}; if (hl.station) want[hl.station] = 1; if (hl.vessel) want[hl.vessel] = 1;
  v.med.children.forEach(m => {
    const on = !!(m.userData.mid && want[m.userData.mid]);
    if (on === !!m.userData.on) return;
    m.userData.on = on;
    if (on) { if (!m.userData.base) m.userData.base = m.material; const hm = m.material.clone(); hm.emissive = new THREE.Color(0xd08a2a); hm.emissiveIntensity = 0.75; hm.opacity = 1; hm.transparent = m.material.transparent; m.material = hm; if (m.userData.k === 'n') m.scale.setScalar(1.7); }
    else { if (m.userData.base) m.material = m.userData.base; if (m.userData.k === 'n') m.scale.setScalar(1); }
  });
}
function t3Marker(v) {
  t3Highlight(v);
  const s = t3Seg(treeAt), at = t3At(treeAt, t3Depth()), dir = at.dir, p = at.p, R = s.r * 2.4;
  v.marker.position.copy(p); v.marker.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir); v.marker.scale.set(R, R, R);
  // the anterior tick: the scene's +z projected onto the section plane
  const ant = new THREE.Vector3(0, 0, 1).sub(dir.clone().multiplyScalar(dir.z)).normalize();
  const local = ant.clone().applyQuaternion(v.marker.quaternion.clone().invert());
  v.tick.position.copy(local.multiplyScalar(1));
  v.labels.visible = !!T3.labels;
}
function t3PaintOut(view) {
  const o = view || T3.out, path = treePath(treeAt);
  t3OutMats();
  if (o.real) { const g = o.real.geometry.groups, ids = T3.realIds; for (let i = 0; i < g.length; i++) g[i].materialIndex = ids[i] === treeAt ? 2 : (path.indexOf(ids[i]) >= 0 ? 1 : 0); }
  Object.keys(o.meshes).forEach(k => {
    const id = k.replace(/\.j$/, ''), m = id === treeAt ? T3.mats.cur : (path.indexOf(id) >= 0 ? T3.mats.on : T3.mats.n);
    if (o.meshes[k].material !== m) o.meshes[k].material = m;
  });
  const ob = o === T3.med ? T3.orbitMed : T3.orbit, c = o.camera, target = new THREE.Vector3(0, o === T3.med ? 2 : -5, 0);
  c.position.set(target.x + ob.d * Math.sin(ob.ph) * Math.sin(ob.th), target.y + ob.d * Math.cos(ob.ph), target.z + ob.d * Math.sin(ob.ph) * Math.cos(ob.th));
  c.lookAt(target);
}
/* ---- the inside scene: marching cubes over the capsules around the current node */
/* signed distance from (x, y, z) to a capsule, scalar arithmetic (called a few hundred thousand times per build) */
function capPrep(s) {
  const dx = s.b.x - s.a.x, dy = s.b.y - s.a.y, dz = s.b.z - s.a.z, len2 = dx * dx + dy * dy + dz * dz;
  return { ax: s.a.x, ay: s.a.y, az: s.a.z, dx: dx, dy: dy, dz: dz, len2: len2, len: Math.sqrt(len2), r: s.r, rings: s.rings };
}
function capSdf(x, y, z, c) {
  let t = ((x - c.ax) * c.dx + (y - c.ay) * c.dy + (z - c.az) * c.dz) / c.len2; t = t < 0 ? 0 : (t > 1 ? 1 : t);
  const qx = c.ax + c.dx * t, qy = c.ay + c.dy * t, qz = c.az + c.dz * t;
  const rx = x - qx, ry = y - qy, rz = z - qz, dist = Math.sqrt(rx * rx + ry * ry + rz * rz);
  let r = c.r;
  if (c.rings) { // cartilage rings every 4.5 mm in front and at the sides, a flatter membrane behind (the scene's +z is anterior)
    const ant = rz / (dist || 1);
    if (ant > -0.45) r -= 0.8 * (0.5 + 0.5 * Math.cos(t * c.len / 5 * Math.PI * 2));
    else r -= 0.9 * Math.min(1, (-0.45 - ant) / 0.55);
  }
  return dist - r;
}
function t3Capsules(id) {
  const T = AN.TREE, ids = [id];
  if (T[id].parent) ids.push(T[id].parent);
  T[id].kids.forEach(k => { ids.push(k); T[k].kids.forEach(g => ids.push(g)); });
  if (T[id].parent) T[T[id].parent].kids.forEach(sib => { if (ids.indexOf(sib) < 0) ids.push(sib); });
  return ids.map(k => Object.assign({ id: k }, t3Seg(k)));
}
function marchingCubes(fn, lo, hi, n) {
  const nx = n[0], ny = n[1], nz = n[2], hx = (hi.x - lo.x) / nx, hy = (hi.y - lo.y) / ny, hz = (hi.z - lo.z) / nz;
  const vals = new Float32Array((nx + 1) * (ny + 1) * (nz + 1));
  const at = (i, j, k) => i + (nx + 1) * (j + (ny + 1) * k);
  for (let k = 0; k <= nz; k++) for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) vals[at(i, j, k)] = fn(lo.x + i * hx, lo.y + j * hy, lo.z + k * hz);
  const pos = [];
  const cornerOff = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]];
  const edges = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];
  const cv = new Array(8), cp = new Array(8), ev = new Array(12);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    let idx = 0;
    for (let c = 0; c < 8; c++) { const o = cornerOff[c]; cv[c] = vals[at(i + o[0], j + o[1], k + o[2])]; cp[c] = [lo.x + (i + o[0]) * hx, lo.y + (j + o[1]) * hy, lo.z + (k + o[2]) * hz]; if (cv[c] < 0) idx |= 1 << c; }
    const em = MC_EDGE[idx]; if (!em) continue;
    for (let e = 0; e < 12; e++) if (em & (1 << e)) {
      const a = edges[e][0], b = edges[e][1], va = cv[a], vb = cv[b], t = (vb - va) !== 0 ? va / (va - vb) : 0.5;
      ev[e] = [cp[a][0] + (cp[b][0] - cp[a][0]) * t, cp[a][1] + (cp[b][1] - cp[a][1]) * t, cp[a][2] + (cp[b][2] - cp[a][2]) * t];
    }
    const tri = MC_TRI[idx];
    for (let t = 0; t < tri.length; t += 3) { const p0 = ev[tri[t]], p1 = ev[tri[t + 1]], p2 = ev[tri[t + 2]]; pos.push(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], p2[0], p2[1], p2[2]); }
  }
  // weld coincident vertices so the normals are smooth
  const key = {}, index = [], uniq = [];
  for (let v = 0; v < pos.length; v += 3) {
    const kk = Math.round(pos[v] * 50) + '_' + Math.round(pos[v + 1] * 50) + '_' + Math.round(pos[v + 2] * 50);
    let ix = key[kk]; if (ix === undefined) { ix = uniq.length / 3; key[kk] = ix; uniq.push(pos[v], pos[v + 1], pos[v + 2]); }
    index.push(ix);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(uniq, 3)); geo.setIndex(index); geo.computeVertexNormals();
  return geo;
}
function t3BuildIn(id) {
  const caps = t3Capsules(id), cur = caps[0];
  let geo = t3RealGeo();   // the real lumen: the inner wall of the same mesh; otherwise marching cubes over the drawn tubes
  if (!geo) {
  const lo = new THREE.Vector3(Infinity, Infinity, Infinity), hi = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
  caps.forEach(s => { [s.a, s.b].forEach(p => { lo.min(p.clone().subScalar(s.r + 3)); hi.max(p.clone().addScalar(s.r + 3)); }); });
  // keep the volume to the neighbourhood: clip the box to 70 mm around the current airway's midpoint along each axis
  const mid = cur.a.clone().add(cur.b).multiplyScalar(0.5), reach = Math.max(40, cur.a.distanceTo(cur.b) * 0.9 + 30);
  lo.max(mid.clone().subScalar(reach)); hi.min(mid.clone().addScalar(reach));
  const ext = hi.clone().sub(lo), cell = Math.max(1.2, Math.max(ext.x, ext.y, ext.z) / 128);
  const n = [Math.ceil(ext.x / cell), Math.ceil(ext.y / cell), Math.ceil(ext.z / cell)];
  const pre = caps.map(capPrep);
  geo = marchingCubes((x, y, z) => { let d = Infinity; for (let i = 0; i < pre.length; i++) { const v = capSdf(x, y, z, pre[i]); if (v < d) d = v; } return d; }, lo, hi, n);
  }
  // the mucosa: a wet pink with a faint mottle and vessel-like streaks, written into the vertex colours
  if (!geo.getAttribute('color')) {
  const pa = geo.getAttribute('position'), col = new Float32Array(pa.count * 3);
  for (let i = 0; i < pa.count; i++) {
    const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i);
    const n1 = 0.5 + 0.5 * Math.sin(0.33 * x + 1.7 * Math.sin(0.19 * z + 0.4)) * Math.sin(0.41 * y + 1.1 * Math.sin(0.23 * x));
    const st = Math.abs(Math.sin(0.9 * (0.7 * x + 0.5 * y + 0.3 * z) + 2.2 * Math.sin(0.13 * z + 0.11 * y)));
    const streak = st > 0.93 ? (st - 0.93) / 0.07 : 0;
    const base = [0.85, 0.64, 0.61], red = [0.76, 0.42, 0.42], k = 0.92 + 0.08 * n1;
    col[i * 3] = (base[0] * (1 - 0.6 * streak) + red[0] * 0.6 * streak) * k; col[i * 3 + 1] = (base[1] * (1 - 0.6 * streak) + red[1] * 0.6 * streak) * k; col[i * 3 + 2] = (base[2] * (1 - 0.6 * streak) + red[2] * 0.6 * streak) * k;
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  }
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x2a1210, 30, 170);
  scene.add(new THREE.AmbientLight(0xffe4dc, 0.35));
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.32, metalness: 0.0, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geo, mat); scene.add(mesh);
  const cam = new THREE.PerspectiveCamera(80, 1, 0.5, 400);
  const lamp = new THREE.PointLight(0xfff1e6, 0.75, 220, 1.1); lamp.position.set(0, 0, -4); cam.add(lamp); scene.add(cam);
  // the see-through overlay: the vessels, the oesophagus, the left atrium and the nodal stations drawn over the wall,
  // translucent, fading with distance, labelled — the atlas picture of what lies against the airway being crossed
  const ov = new THREE.Group(), ovParts = [];
  t3MedParts().forEach(x => {
    if (x.k === 'o' || x.ghost) return;
    const m = new THREE.MeshStandardMaterial({ color: MED_COL[x.k], emissive: MED_COL[x.k], emissiveIntensity: 0.35, transparent: true, opacity: 0, depthTest: false, depthWrite: false, roughness: 0.6 });
    const mesh = new THREE.Mesh(x.geo, m);
    if (x.pos) { mesh.position.copy(x.pos); if (x.scale) mesh.scale.set(x.scale[0], x.scale[1], x.scale[2]); }
    mesh.renderOrder = 5; mesh.visible = false; ov.add(mesh);
    const lab = x.k === 'n' ? t3Label(x.sl, { h: 3.2, color: '#2f3a0e', halo: 'rgba(240,244,220,0.95)' }) : t3Label(x.sl, { h: 3.6, color: '#ffffff', halo: 'rgba(0,0,0,0.55)' });
    lab.visible = false; lab.renderOrder = 11; ov.add(lab);
    ovParts.push({ part: x, mesh: mesh, lab: lab, mat: m });
  });
  // v8.29: the wall over each node that lies against the airway, dark and see-through (it follows the overlay switch)
  const patches = [];
  t3NodePatches().forEach(p => {
    const m = new THREE.Mesh(p.geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
    m.renderOrder = 3; m.userData.station = p.id; ov.add(m);
    patches.push({ p: p, mesh: m });
  });
  scene.add(ov);
  return { scene: scene, camera: cam, mesh: mesh, caps: caps, id: id, ov: ov, ovParts: ovParts, patches: patches };
}
/* the overlay fades in as the scope approaches a structure: full within 20 mm of its surface, gone beyond 55 mm */
function t3Overlay(inn, eye, look) {
  const on = !!T3.overlay;
  inn.ov.visible = on; if (!on) return;
  const maxOp = { a: 0.34, v: 0.34, e: 0.26, n: 0.55 };
  inn.ovParts.forEach(o => {
    let best = Infinity, bp = null;
    o.part.samples.forEach(sp => { const rel = sp.clone().sub(eye); if (rel.dot(look) < -8) return; const d = rel.length() - o.part.r; if (d < best) { best = d; bp = sp; } });
    const k = best === Infinity ? 0 : Math.max(0, Math.min(1, (46 - best) / 30));
    const op = (maxOp[o.part.k] || 0.4) * k;
    o.mat.opacity = op; o.mesh.visible = op > 0.02;
    o.lab.visible = op > 0.12 && !!T3.vlabels; if (o.lab.visible) o.lab.position.copy(bp);
  });
}
/* the camera sits on the axis of the current airway at the scope's depth, looking down the axis; anterior up */
function t3PoseIn(id) {
  const q = t3At(id, Math.max(0.5, Math.min(t3Len(id) - 0.5, t3Depth())));
  return { eye: q.p, dir: q.dir };
}
function t3LookIn(inn, pose) {
  const c = inn.camera, dir = pose.dir.clone();
  const up0 = new THREE.Vector3(0, 0, 1);   // anterior
  const right = dir.clone().cross(up0).normalize(); if (right.lengthSq() < 1e-6) right.set(1, 0, 0);
  let up = right.clone().cross(dir).normalize();
  const look = dir.clone().multiplyScalar(Math.cos(T3.pitch)).add(up.clone().multiplyScalar(Math.sin(T3.pitch)));
  const q = new THREE.Quaternion().setFromAxisAngle(up, -T3.yaw); look.applyQuaternion(q);
  if (!T3.level && T3.roll) up = up.clone().applyQuaternion(new THREE.Quaternion().setFromAxisAngle(look.clone().normalize(), T3.roll));   // the scope turned on its axis: the picture rolls
  c.position.copy(pose.eye); c.up.copy(up); c.lookAt(pose.eye.clone().add(look));
  inn.look = look.clone().normalize(); inn.eye = pose.eye.clone();
}
/* the direction the scope is looking, and the opening it is aimed at (within 40°) when it sits at a carina */
function t3AimedKid() {
  const inn = T3.inn; if (!inn || !inn.look) return null;
  const kids = AN.TREE[treeAt].kids; let best = null;
  const axis = t3At(treeAt, t3Depth()).dir;
  // driving straight at a carina bumps into the keel: the scope has to be turned toward one side first
  if (kids.length > 1 && Math.acos(Math.max(-1, Math.min(1, axis.dot(inn.look)))) < 0.12) return null;
  kids.forEach(k => {
    if (t3Absent(k)) return;
    const p = t3KidAt(k, 10);
    const v = p.sub(inn.eye).normalize(), ang = Math.acos(Math.max(-1, Math.min(1, v.dot(inn.look))));
    if (ang < 0.6 && (!best || ang < best.ang)) best = { id: k, ang: ang };
  });
  return best ? best.id : null;
}
/* a side branch that leaves the path beside the scope (the real tree: B6 off the lower-lobe bronchus, say), when the scope is turned toward it */
function t3SideKid() {
  const inn = T3.inn; if (!inn || !inn.look) return null;
  const d = t3Depth(), end = t3Len(treeAt); let best = null;
  AN.TREE[treeAt].kids.forEach(k => {
    if (t3Absent(k)) return;
    const off = t3Off(k); if (off > end - 12 || Math.abs(d - off) > 9) return;
    const v = t3KidAt(k, 6).sub(inn.eye).normalize(), ang = Math.acos(Math.max(-1, Math.min(1, v.dot(inn.look))));
    if (ang < 0.6 && (!best || ang < best.ang)) best = { id: k, ang: ang };
  });
  return best ? best.id : null;
}
/* drive: along the airway, and into whichever opening the scope is aimed at when it reaches a carina */
function t3Advance(mm) {
  const n = AN.TREE[treeAt], d = t3Depth();
  const side = t3SideKid(); if (side) { T3.refocus = true; T3.yaw *= 0.3; T3.pitch *= 0.3; t3Enter(side, 4); return; }
  if (d >= t3MaxDepth(treeAt) - 0.5) {
    if (!n.kids.length) { t3Hint('End of the navigable airway — pull back.'); return; }
    const k = n.kids.length === 1 ? n.kids[0] : t3AimedKid();
    if (k) { T3.refocus = true; T3.yaw *= 0.3; T3.pitch *= 0.3; t3Enter(k, 4); return; }
    t3Hint('Steer into an opening (tilt the joystick to its side, ← → or the pad), then advance.'); return;
  }
  t3Move(mm || T3_STEP);
}
function t3Hint(text) { T3.hint = text; const el = document.querySelector('[data-3d-hint]'); if (el) { el.textContent = text; el.hidden = !text; } clearTimeout(T3.hintTimer); T3.hintTimer = setTimeout(() => { T3.hint = ''; const e2 = document.querySelector('[data-3d-hint]'); if (e2) e2.hidden = true; }, 2200); }
/* ---- the canvas, shared by both views */
/* Two canvases: the scope simulator has its own renderer (it sits beside the tree map), the orbit model (outside /
   mediastinum / CT plane) another. Both are drawn by one animation loop while they are on the page. */
function t3Renderer(cv) {
  let r; try { r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: false }); } catch (e) { return null; }
  r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.95; r.setClearColor(0xefe9e1);
  return r;
}
function t3Ensure() {
  if (T3.renderer) return true;
  if (!t3Available()) return false;
  T3.canvas = document.createElement('canvas'); T3.canvas.className = 'an-3d'; T3.canvas.setAttribute('aria-label', '3D airway model'); T3.canvas.tabIndex = 0;
  T3.renderer = t3Renderer(T3.canvas); if (!T3.renderer) return false;
  T3.out = t3BuildOut();
  t3WireOrbit(T3.canvas);
  return true;
}
function t3EnsureIn() {
  if (T3.rendererIn) return true;
  if (!t3Available()) return false;
  T3.canvasIn = document.createElement('canvas'); T3.canvasIn.className = 'an-3d an-3d-scope'; T3.canvasIn.setAttribute('aria-label', 'Bronchoscope view'); T3.canvasIn.tabIndex = 0;
  T3.rendererIn = t3Renderer(T3.canvasIn); if (!T3.rendererIn) return false;
  T3.rendererIn.setClearColor(0x2a1210);
  t3WireScope(T3.canvasIn);
  return true;
}
/* the orbit canvas: drag to orbit, wheel or pinch to zoom, tap a branch to go there */
function t3WireOrbit(cv) {
  cv.addEventListener('pointerdown', (e) => { if (!T3.drag) T3.drag = { x: e.clientX, y: e.clientY, moved: false, id: e.pointerId, pts: {} }; T3.drag.pts[e.pointerId] = [e.clientX, e.clientY]; try { cv.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ } });
  cv.addEventListener('pointermove', (e) => {
    const d = T3.drag; if (!d) return;
    if (d.pts[e.pointerId]) d.pts[e.pointerId] = [e.clientX, e.clientY];
    const ids = Object.keys(d.pts);
    if (ids.length >= 2) { const p0 = d.pts[ids[0]], p1 = d.pts[ids[1]], dist = Math.hypot(p0[0] - p1[0], p0[1] - p1[1]); if (d.pinch) t3Orbit().d = Math.max(80, Math.min(900, t3Orbit().d * d.pinch / dist)); d.pinch = dist; d.moved = true; return; }
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (Math.abs(dx) + Math.abs(dy) > 3) d.moved = true;
    const ob = t3Orbit(); ob.th -= dx * 0.008; ob.ph = Math.max(0.15, Math.min(3.0, ob.ph - dy * 0.008));
    d.x = e.clientX; d.y = e.clientY;
  });
  const end = (e) => { const d = T3.drag; if (!d) return; delete d.pts[e.pointerId]; if (Object.keys(d.pts).length) return; T3.drag = null; if (!d.moved) t3PickOrbit(e); };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', () => { T3.drag = null; });
  cv.addEventListener('wheel', (e) => { e.preventDefault(); const ob = t3Orbit(); ob.d = Math.max(80, Math.min(900, ob.d * (1 + Math.sign(e.deltaY) * 0.08))); }, { passive: false });
}
/* the scope canvas: drag to look, tap an opening to enter it or a node to open its EBUS card, keys to drive */
function t3WireScope(cv) {
  cv.addEventListener('pointerdown', (e) => { T3.dragIn = { x: e.clientX, y: e.clientY, moved: false }; try { cv.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ } });
  cv.addEventListener('pointermove', (e) => {
    const d = T3.dragIn; if (!d) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (Math.abs(dx) + Math.abs(dy) > 3) d.moved = true;
    T3.yaw = Math.max(-1.3, Math.min(1.3, T3.yaw - dx * 0.006)); T3.pitch = Math.max(-1.0, Math.min(1.0, T3.pitch + dy * 0.006)); t3PadSync();
    d.x = e.clientX; d.y = e.clientY;
  });
  const end = (e) => { const d = T3.dragIn; if (!d) return; T3.dragIn = null; if (!d.moved) t3PickScope(e); };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', () => { T3.dragIn = null; });
  cv.addEventListener('pointermove', (e) => { if (T3.dragIn) return; cv.style.cursor = t3NodeAt(e) ? 'pointer' : ''; });
  cv.addEventListener('keydown', (e) => {
    const T = AN.TREE, n = T[treeAt];
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (key === 'ArrowUp' || key === 'w') { e.preventDefault(); T3.refocus = true; t3Advance(); }
    else if (key === 'ArrowDown' || key === 's') { e.preventDefault(); T3.refocus = true; t3Move(-T3_STEP); }
    else if (key === 'Backspace') { e.preventDefault(); if (n.parent) { T3.refocus = true; t3Enter(n.parent, t3BackDepth(treeAt)); } }
    else if (/^[1-9]$/.test(key)) { const k = n.kids[+key - 1]; if (k) { e.preventDefault(); T3.refocus = true; t3Enter(k, 4); } }
    else if (key === 'ArrowLeft' || key === 'a') { e.preventDefault(); T3.yaw = Math.max(-1.3, T3.yaw - 0.12); t3PadSync(); }   // yaw > 0 looks to the screen's right (the patient's right)
    else if (key === 'ArrowRight' || key === 'd') { e.preventDefault(); T3.yaw = Math.min(1.3, T3.yaw + 0.12); t3PadSync(); }
    else if (key === 'q') { T3.pitch = Math.min(1.0, T3.pitch + 0.12); t3PadSync(); } else if (key === 'e') { T3.pitch = Math.max(-1.0, T3.pitch - 0.12); t3PadSync(); }
    else if (key === 'r') { T3.roll += 0.15; } else if (key === 'f') { T3.roll -= 0.15; }
    else if (key === 'Home') { e.preventDefault(); T3.refocus = true; T3.yaw = 0; T3.pitch = 0; T3.roll = 0; t3Enter('trachea', 4); }
    else if (key === 'c') { T3.yaw = 0; T3.pitch = 0; T3.roll = 0; t3PadSync(); }
    else if (key === 'Escape') { if (typeof closeEbus === 'function') closeEbus(); }
  });
}
/* a tap on the orbit model: the branch under the pointer, or the name of a structure */
function t3PickOrbit(e) {
  const rect = T3.canvas.getBoundingClientRect(), x = ((e.clientX - rect.left) / rect.width) * 2 - 1, y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  const rc = new THREE.Raycaster(), v = T3.mode === 'out' ? T3.out : T3.med; if (!v) return;
  rc.setFromCamera(new THREE.Vector2(x, y), v.camera);
  const hits = rc.intersectObjects(v.group.children.concat(v.med ? v.med.children : []), false);
  const hit = hits.filter(hh => hh.object.userData.id || hh.object.userData.lm || hh.object.userData.real)[0];
  if (!hit) return;
  const hid = hit.object.userData.real ? t3FaceId(hit.faceIndex) : hit.object.userData.id;
  if (hit.object.userData.real && !hid) return;
  if (hid) treeGo(hid, true);
  else if (hit.object.userData.station) { if (typeof ebusPop === 'function') ebusPop(hit.object.userData.station); else toast('Station ' + hit.object.userData.station); }
  else toast(hit.object.userData.lm);
}
/* the overlay node under the pointer in the scope view (visible ones only) */
function t3NodeAt(e) {
  const inn = T3.inn; if (!inn || !T3.overlay) return null;
  const rect = T3.canvasIn.getBoundingClientRect(), x = ((e.clientX - rect.left) / rect.width) * 2 - 1, y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  const rc = new THREE.Raycaster(); rc.setFromCamera(new THREE.Vector2(x, y), inn.camera);
  const nodes = inn.ovParts.filter(o => o.part.k === 'n' && o.mesh.visible).map(o => o.mesh);
  const hit = rc.intersectObjects(nodes, false)[0];
  if (hit) return inn.ovParts.filter(o => o.mesh === hit.object)[0].part.station;
  // the dark patch on the wall over a node: only where the ray meets the wall there first (not through another wall)
  const ph = rc.intersectObjects((inn.patches || []).map(q => q.mesh), false)[0];
  if (ph) { const wall = rc.intersectObject(inn.mesh, false)[0]; if (!wall || ph.distance <= wall.distance + 0.6) return ph.object.userData.station; }
  return null;
}
/* a tap in the scope view: a node opens its EBUS card; otherwise the opening whose airway the ray enters */
function t3PickScope(e) {
  const st = t3NodeAt(e);
  if (st) { if (typeof ebusPop === 'function') ebusPop(st); return; }
  if (!T3.inn) return;
  const rect = T3.canvasIn.getBoundingClientRect(), x = ((e.clientX - rect.left) / rect.width) * 2 - 1, y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  const rc = new THREE.Raycaster(); rc.setFromCamera(new THREE.Vector2(x, y), T3.inn.camera);
  const ray = rc.ray, kids = AN.TREE[treeAt].kids;
  let best = null;
  kids.forEach(k => {
    if (t3Absent(k)) return;
    const s = t3Seg(k), steps = 24, reach = Math.min(t3Len(k), 40);
    for (let i = 0; i <= steps; i++) { const p = t3At(k, reach * i / steps).p; const d = ray.distanceToPoint(p); const along = p.clone().sub(ray.origin).dot(ray.direction); if (d < s.r * 1.5 && along > 2 && (!best || d / s.r < best.score)) best = { id: k, along: along, score: d / s.r }; }
  });
  if (best) { T3.refocus = true; t3Enter(best.id, 4); }
}
function t3Resize(r, cv, views, size, hgtOf) {
  const w = Math.max(200, Math.floor(cv.parentElement.getBoundingClientRect().width)), hgt = hgtOf(w);
  if (size[0] === w && size[1] === hgt) return;
  size[0] = w; size[1] = hgt; r.setSize(w, hgt, false); cv.style.width = '100%'; cv.style.height = hgt + 'px';
  views.forEach(v => { if (v) { v.camera.aspect = w / hgt; v.camera.updateProjectionMatrix(); } });
}
function t3Frame() {
  T3.raf = 0;
  let any = false;
  if (T3.canvas && T3.canvas.isConnected) {
    any = true;
    t3Resize(T3.renderer, T3.canvas, [T3.out, T3.med], T3.size, (w) => Math.round(Math.max(240, Math.min(440, w * 0.78))));
    const mode = T3.mode === 'in' ? 'out' : T3.mode;
    if (mode === 'out') { t3PaintOut(T3.out); T3.renderer.render(T3.out.scene, T3.out.camera); }
    else if ((mode === 'med' || mode === 'ct') && T3.med) { t3PaintOut(T3.med); t3Marker(T3.med); if (T3.med.plane) T3.med.plane.visible = mode === 'ct'; T3.renderer.render(T3.med.scene, T3.med.camera); }
  }
  if (T3.canvasIn && T3.canvasIn.isConnected && T3.inn) {
    any = true;
    t3Resize(T3.rendererIn, T3.canvasIn, [T3.inn], T3.sizeIn, (w) => Math.round(Math.max(220, Math.min(420, w * 0.82))));
    t3StickTick(performance.now());
    const pose = t3PoseIn(treeAt);
    if (T3.tween) { const k = Math.min(1, (performance.now() - T3.tween.t0) / (T3.tween.dur || 650)); const e = k * k * (3 - 2 * k); pose.eye = T3.tween.from.clone().lerp(pose.eye, e); if (k >= 1) T3.tween = null; }
    t3LookIn(T3.inn, pose); t3Overlay(T3.inn, pose.eye, T3.inn.look); T3.rendererIn.render(T3.inn.scene, T3.inn.camera); t3ViewLabels();
  }
  if (any) T3.raf = requestAnimationFrame(t3Frame);
}
/* ---- the airway as a file for a printer: a hollow wall 1.5 mm each side of the lumen surface, as ASCII STL */
function t3ExportSTL() {
  if (AN.REAL && typeof AN.REAL.mesh === 'function') {   // the real airway: the same hollow model as the printed phantom, thinned; right-handed frame so it prints unmirrored
    const m = AN.REAL.mesh(), nf = m.idx.length / 3, buf = new ArrayBuffer(84 + nf * 50), dv = new DataView(buf);
    const head = 'Real airway (AeroPath case 7, CC BY 4.0), hollow, mm, x right y anterior z up'; for (let i = 0; i < 80; i++) dv.setUint8(i, i < head.length ? head.charCodeAt(i) : 32);
    dv.setUint32(80, nf, true);
    const vx = (i) => [-m.pos[3 * i], m.pos[3 * i + 1], m.pos[3 * i + 2]];
    let o = 84;
    for (let t = 0; t < nf * 3; t += 3) {
      const a = vx(m.idx[t]), b = vx(m.idx[t + 1]), c = vx(m.idx[t + 2]);
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2];
      let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
      [nx, ny, nz, a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]].forEach(f => { dv.setFloat32(o, f, true); o += 4; });
      dv.setUint16(o, 0, true); o += 2;
    }
    saveFile('airway_real_hollow.stl', buf, 'model/stl'); return;
  }
  const caps = Object.keys(AN.TREE3D).map(k => Object.assign({ id: k }, t3Seg(k))).filter(c => c.id !== 'larynx');
  const lo = new THREE.Vector3(Infinity, Infinity, Infinity), hi = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
  caps.forEach(s => { [s.a, s.b].forEach(p => { lo.min(p.clone().subScalar(s.r + 4)); hi.max(p.clone().addScalar(s.r + 4)); }); });
  const ext = hi.clone().sub(lo), cell = 1.0, n = [Math.ceil(ext.x / cell), Math.ceil(ext.y / cell), Math.ceil(ext.z / cell)];
  const pre = caps.map(c => { const q = capPrep(c); q.rings = false; return q; });
  const wall = 1.5;
  const geo = marchingCubes((x, y, z) => { let d = Infinity; for (let i = 0; i < pre.length; i++) { const v = capSdf(x, y, z, pre[i]); if (v < d) d = v; } return Math.abs(d) - wall; }, lo, hi, n);
  const pos = geo.getAttribute('position'), idx = geo.getIndex();
  // binary STL (80-byte header, facet count, 50 bytes a facet), in millimetres, the model frame (x left, y anterior, z up)
  const nf = Math.floor(idx.count / 3), buf = new ArrayBuffer(84 + nf * 50), dv = new DataView(buf);
  const head = 'PFT airway tree, hollow wall 1.5 mm, mm, x left y anterior z up'; for (let i = 0; i < 80; i++) dv.setUint8(i, i < head.length ? head.charCodeAt(i) : 32);
  dv.setUint32(80, nf, true);
  const v = (i) => [pos.getX(i), pos.getZ(i), pos.getY(i)];   // scene (x, y up, z anterior) back to the model frame
  let o = 84;
  for (let t = 0; t < nf * 3; t += 3) {
    const a = v(idx.getX(t)), b = v(idx.getX(t + 1)), c = v(idx.getX(t + 2));
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2];
    let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
    [nx, ny, nz, a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]].forEach(f => { dv.setFloat32(o, f, true); o += 4; });
    dv.setUint16(o, 0, true); o += 2;
  }
  saveFile('airway_tree_hollow_1p5mm.stl', buf, 'model/stl');
}
/* labels on the picture: the name of each opening ahead, placed where it projects on the screen */
function t3ViewLabels() {
  const box = T3.labelBox; if (!box || !T3.inn || !box.isConnected) return;
  const cam = T3.inn.camera, W = box.clientWidth, H = box.clientHeight;
  box.querySelectorAll('.an-vlabel').forEach(el => {
    const k = el.getAttribute('data-open');
    const p = t3KidAt(k, 8).project(cam);
    const vis = !t3Absent(k) && T3.vlabels && p.z < 1 && Math.abs(p.x) < 1.1 && Math.abs(p.y) < 1.1;
    el.hidden = !vis;
    if (vis) { el.style.left = ((p.x + 1) / 2 * W).toFixed(0) + 'px'; el.style.top = ((1 - p.y) / 2 * H).toFixed(0) + 'px'; }
  });
  // the nearest node whose place on the wall is in view (this airway's, its parent's or a branch's): the one the EBUS button
  // answers for. Not tied to the overlay: with the overlay off the button is the only sign of the node.
  let best = null; const cur = T3.ebusShown || T3.ebusNear;
  (T3.inn.patches || []).forEach(q => {
    const host = q.p.host, near = host === treeAt || AN.TREE[treeAt].parent === host || AN.TREE[host].parent === treeAt; if (!near) return;
    const d = q.p.at.distanceTo(cam.position); if (d > (cur === q.p.id ? T3_EBUS_REACH + 5 : T3_EBUS_REACH) || d < 2) return;   // at the node, not from far up the airway
    const pr = q.p.at.clone().project(cam); if (pr.z >= 1 || Math.abs(pr.x) > 0.9 || Math.abs(pr.y) > 0.9) return;
    const score = d + 18 * (Math.abs(pr.x) + Math.abs(pr.y)) - (cur === q.p.id ? 6 : 0);   // the one in hand stays unless another is clearly nearer
    if (!best || score < best.score) best = { score: score, pr: pr, id: q.p.id };
  });
  T3.ebusNear = best ? best.id : null;
  if (T3.ebusShown && T3.ebusShown !== T3.ebusNear) T3.ebusShown = null;   // moved on: the picture goes down
  if (best && !T3.ebusShown) T3.ebusSide = best.pr.x > 0 ? 'left' : 'right';   // it will come up in the lower corner away from the node, and stay there
  t3EbusSync();
}
function t3PadSync() { const pd = document.querySelector('[data-3d-pad]'); if (pd && pd.sync) pd.sync(); }
/* the steering pad: drag the knob to aim the scope (left/right and up/down); it stays where it is left */
function t3Pad() {
  const pad = h('div', { class: 'an-pad', 'data-3d-pad': '1', title: 'Steer: drag the knob' }), knob = h('div', { class: 'an-pad-knob' });
  pad.appendChild(knob);
  const up = () => T3.padInv ? -1 : 1;   // v8.32: "Invert steering": the knob goes down to look up, as the lever of a bronchoscope does
  const place = () => { knob.style.left = (50 + T3.yaw / 1.3 * 42) + '%'; knob.style.top = (50 - up() * T3.pitch / 1.0 * 42) + '%'; pad.setAttribute('data-inverted', T3.padInv ? '1' : '0'); };
  place();
  const move = (e) => { const r = pad.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5; T3.yaw = Math.max(-1.3, Math.min(1.3, x / 0.42 * 1.3)); T3.pitch = Math.max(-1, Math.min(1, -up() * y / 0.42)); place(); };
  pad.addEventListener('pointerdown', (e) => { e.preventDefault(); pad.setPointerCapture(e.pointerId); pad.classList.add('on'); move(e); });
  pad.addEventListener('pointermove', (e) => { if (pad.classList.contains('on')) move(e); });
  const end = () => pad.classList.remove('on');
  pad.addEventListener('pointerup', end); pad.addEventListener('pointercancel', end);
  pad.sync = place;
  return pad;
}
/* v8.32: the drive joystick, in place of the Advance and Withdraw buttons. Push and hold it to glide: up advances, down
   withdraws (the other way round with "Invert drive"); the further it is pushed, the faster. Sideways aims the tip to that
   side for as long as it is held there, and the view straightens when it is let go: push up and to the right and the
   scope goes into the opening on the right. It springs back when let go. The two arrows on it give one step each when
   tapped, as the buttons did; a finger that lands on an arrow and slides takes the joystick from there. (Tap or slide is
   told by movement, not by time, so a slow machine cannot turn a tap into a push.)
   Entering another airway redraws the page, so the element is kept and moved into each new page (as the canvas is), the
   drag is followed on the window, and its state lives in T3.stick: the glide goes on through the redraw. */
const T3_STICK_KEY = 'pft.nav.stickInvert', T3_PAD_KEY = 'pft.nav.padInvert';
function t3StickState() { return T3.stick || (T3.stick = { x: 0, y: 0, on: false, cx: 0, cy: 0, r: 30, id: null, wait: 0, t: 0, steer: false, back: false, pre: null, slid: false, held: 0, steps: 0 }); }
function t3StickPlace() {
  const S = t3StickState(), el = T3.stickEl; if (!el) return;
  const knob = el.querySelector('.an-stick-knob'); knob.style.left = (50 + S.x * 34) + '%'; knob.style.top = (50 - S.y * 34) + '%';
  el.classList.toggle('on', S.on);
  // which arrow advances follows the invert switch
  const inv = !!T3.stickInv, up = el.querySelector('.an-stick-nub.up'), dn = el.querySelector('.an-stick-nub.down');
  const set = (b, fwd) => { b.toggleAttribute('data-3d-fwd', fwd); b.toggleAttribute('data-3d-back', !fwd); b.setAttribute('aria-label', fwd ? 'Advance one step (↑ or W)' : 'Withdraw one step (↓ or S)'); };   // no title: the page turns a title into a hover note, which would open over the joystick
  set(up, !inv); set(dn, inv);
  el.setAttribute('data-inverted', inv ? '1' : '0');
  el.setAttribute('aria-label', 'Drive joystick: push and hold. ' + (inv ? 'Down advances, up withdraws' : 'Up advances, down withdraws') + '; sideways aims the tip. Tap an arrow for a single step.');
}
function t3StickAt(e) {
  const S = t3StickState(); let x = (e.clientX - S.cx) / S.r, y = -(e.clientY - S.cy) / S.r; const m = Math.hypot(x, y);
  if (m > 1) { x /= m; y /= m; }
  S.x = x; S.y = y; t3StickPlace();
}
function t3StickMove(e) {
  const S = t3StickState(); if (!S.on || e.pointerId !== S.id) return;
  if (e.pointerType === 'mouse' && e.buttons === 0) { t3StickEnd(e); return; }   // the button was let go outside the window
  if (e.cancelable) e.preventDefault();
  t3StickAt(e);
}
function t3StickEnd(e) {
  const S = t3StickState(); if (e && e.pointerId !== undefined && S.id !== null && e.pointerId !== S.id) return;
  if (S.slid) { S.held = performance.now(); S.slid = false; }   // the push began on an arrow: the click that may follow there is not a step
  S.on = false; S.x = 0; S.y = 0; S.id = null; S.t = 0; S.back = !!S.steer; t3StickPlace();
  window.removeEventListener('pointermove', t3StickMove); window.removeEventListener('pointerup', t3StickEnd); window.removeEventListener('pointercancel', t3StickEnd); window.removeEventListener('blur', t3StickEnd);
}
function t3StickBegin(e) {
  const S = t3StickState(), r = T3.stickEl.getBoundingClientRect();
  S.on = true; S.id = e.pointerId; S.cx = r.left + r.width / 2; S.cy = r.top + r.height / 2; S.r = Math.max(16, r.width * 0.34); S.t = 0; S.wait = 0;
  S.steer = !!S.back; S.back = false;   // a view still on its way back to straight keeps going there
  t3StickAt(e);
  window.addEventListener('pointermove', t3StickMove, { passive: false }); window.addEventListener('pointerup', t3StickEnd); window.addEventListener('pointercancel', t3StickEnd); window.addEventListener('blur', t3StickEnd);
}
/* a press that began on an arrow: nothing until it either ends (the arrow's click is one step) or slides (the joystick) */
function t3StickPreEnd() {
  t3StickState().pre = null;
  window.removeEventListener('pointermove', t3StickPre); window.removeEventListener('pointerup', t3StickPreEnd); window.removeEventListener('pointercancel', t3StickPreEnd); window.removeEventListener('blur', t3StickPreEnd);
}
function t3StickPre(e) {
  const S = t3StickState(), q = S.pre; if (!q || e.pointerId !== q.id) return;
  if (e.pointerType === 'mouse' && e.buttons === 0) { t3StickPreEnd(); return; }
  if (Math.hypot(e.clientX - q.x, e.clientY - q.y) <= 8) return;
  t3StickPreEnd(); if (e.cancelable) e.preventDefault(); S.slid = true; t3StickBegin(e);
}
function t3Stick() {
  if (T3.stickInv === undefined) T3.stickInv = !!prefGet(T3_STICK_KEY);
  if (!T3.stickEl) {
    const step = (top) => () => { const S = t3StickState(); if (S.held && performance.now() - S.held < 500) { S.held = 0; return; } const fwd = top !== !!T3.stickInv; S.steps = (S.steps || 0) + 1; if (fwd) t3Advance(); else t3Move(-T3_STEP); };
    const el = h('div', { class: 'an-stick', 'data-3d-stick': '1', role: 'group' }, [
      h('button', { type: 'button', class: 'an-stick-nub up', text: '▲', onclick: step(true) }),
      h('div', { class: 'an-stick-knob' }),
      h('button', { type: 'button', class: 'an-stick-nub down', text: '▼', onclick: step(false) })]);
    el.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const S = t3StickState(); if (S.on || S.pre) return;   // a second finger
      if (e.target.closest && e.target.closest('.an-stick-nub')) {
        S.pre = { id: e.pointerId, x: e.clientX, y: e.clientY };
        window.addEventListener('pointermove', t3StickPre, { passive: false }); window.addEventListener('pointerup', t3StickPreEnd); window.addEventListener('pointercancel', t3StickPreEnd); window.addEventListener('blur', t3StickPreEnd);
        return;
      }
      e.preventDefault(); t3StickBegin(e);
    });
    T3.stickEl = el;
  }
  t3StickPlace();
  return T3.stickEl;
}
/* once a frame while the joystick is held: aim, and glide along the airway (through t3Advance and t3Move, so openings,
   side branches and backing out into the parent work as with the keys) */
function t3StickTick(now) {
  const S = T3.stick; if (!S || (!S.on && !S.back)) return;
  const dt = Math.min(0.25, S.t ? (now - S.t) / 1000 : 0.016); S.t = now;
  const dead = 0.2, f = (v) => Math.abs(v) <= dead ? 0 : Math.sign(v) * (Math.abs(v) - dead) / (1 - dead);
  const aim = S.on ? f(S.x) : 0;
  if (aim) S.steer = true;
  if (S.steer) {   // the tip follows the joystick to the side (a full push is about 57 degrees) and comes back with it
    const to = aim * 1.0, d = to - T3.yaw, lim = 2.4 * dt;
    T3.yaw = Math.max(-1.3, Math.min(1.3, Math.abs(d) <= lim ? to : T3.yaw + Math.sign(d) * lim)); t3PadSync();
    if (!S.on && T3.yaw === 0) { S.steer = false; S.back = false; S.t = 0; }
  }
  if (!S.on) return;
  const go = f(T3.stickInv ? -S.y : S.y);
  if (!go || now < S.wait) return;
  const here = treeAt, mm = Math.max(0.3, Math.abs(go) * 36 * dt);
  if (go > 0) t3Advance(mm); else t3Move(-mm);
  if (treeAt !== here) S.wait = now + 550;   // another airway: let the picture settle before going on
}
/* the scope simulator: beside the tree map on the navigator */
function simFig() {
  if (!t3EnsureIn()) return h('figure', { class: 'an-fig' }, [h('div', { class: 'an-3d-none', text: 'The scope simulator needs WebGL, which this browser or view does not provide.' }), h('figcaption', { text: 'Bronchoscope view' })]);
  const ovId = uid('ov'), lvId = uid('lv'), vlId = uid('vl');
  if (T3.stickInv === undefined) T3.stickInv = !!prefGet(T3_STICK_KEY);   // before the switches are drawn
  if (T3.padInv === undefined) T3.padInv = !!prefGet(T3_PAD_KEY);
  const chk = (id, key, text, attr, title) => h('label', { class: 'chk-inline', for: id, title: title || null }, [h('input', { type: 'checkbox', id: id, checked: !!T3[key], [attr]: '1', onchange: (e) => { T3[key] = e.target.checked; if (key === 'level') { T3.roll = 0; } if (key === 'stickInv') { prefSet(T3_STICK_KEY, !!T3.stickInv); t3StickPlace(); } if (key === 'padInv') { prefSet(T3_PAD_KEY, !!T3.padInv); t3PadSync(); } } }), text]);
  if (!T3.inn || T3.inn.id !== treeAt) {
    const prevEye = T3.inn ? T3.inn.camera.position.clone() : null;
    T3.inn = t3BuildIn(treeAt);
    if (prevEye) T3.tween = { from: prevEye, t0: performance.now() };
    T3.inn.camera.aspect = T3.sizeIn[0] / (T3.sizeIn[1] || 1); T3.inn.camera.updateProjectionMatrix();
  }
  const n = AN.TREE[treeAt];
  const SHORT3D = { rmb: 'R main', lmb: 'L main', bi: 'B. intermedius', rul: 'RUL', rml: 'RML', rll: 'RLL', lul: 'LUL', lud: 'Upper division', ling: 'Lingula', lll: 'LLL', trachea: 'Trachea' };
  const labelBox = h('div', { class: 'an-vlabels' }, n.kids.map(k => h('span', { class: 'an-vlabel', 'data-open': k, hidden: true, text: AN.TREE[k].b || SHORT3D[k] || AN.TREE[k].name, onclick: () => { T3.refocus = true; t3Enter(k, 4); } })));
  T3.sono = h('div', { class: 'an-ebus-screen', 'data-ebus-screen': '', hidden: true });   // the EBUS screen: up only while the EBUS button is pressed at a node
  labelBox.appendChild(T3.sono);
  T3.ebusBtn = h('button', { type: 'button', class: 'btn sm an-ebus-btn', 'data-3d-ebus': '', disabled: true, 'aria-pressed': 'false', text: 'EBUS', onclick: t3EbusToggle });
  T3.labelBox = labelBox;
  const hud = h('div', { class: 'an-hud' }, [h('span', { class: 'an-hud-name', text: n.name }), h('span', { class: 'an-hud-hint', 'data-3d-hint': '1', hidden: !T3.hint, text: T3.hint || '' })]);
  const wrap = h('div', { class: 'an-3d-wrap scope' }, [T3.canvasIn, labelBox, hud]);
  const opts = h('div', { class: 'an-3d-modes' }, [
    chk(ovId, 'overlay', 'Overlay vessels & nodes', 'data-3d-overlay', 'See the structures against the wall through it, as in an EBUS atlas; tap a node for its EBUS card'),
    chk(vlId, 'vlabels', 'Labels', 'data-3d-vlabels'),
    chk(lvId, 'level', 'Keep anterior up', 'data-3d-level', 'Off: R and F turn the scope on its axis and the picture rolls, as on a real monitor'),
    chk(uid('ji'), 'stickInv', 'Invert drive', 'data-3d-invert', 'On: pull the drive joystick down to advance and push it up to withdraw. Kept for next time.'),
    chk(uid('pi'), 'padInv', 'Invert steering', 'data-3d-invert-steer', 'On: move the steering knob down to look up and up to look down, as the lever of a bronchoscope works. Kept for next time.'),
    h('button', { type: 'button', class: 'lnk', text: 'Centre the view', onclick: () => { T3.yaw = 0; T3.pitch = 0; T3.roll = 0; t3PadSync(); } })]);
  const nav = h('div', { class: 'an-3d-nav' }, [
    h('div', { class: 'an-ctl' }, [t3Pad(), h('span', { class: 'an-ctl-t', text: 'Steer' })]),
    h('div', { class: 'an-ctl' }, [t3Stick(), h('span', { class: 'an-ctl-t', text: 'Drive' })]),
    h('div', { class: 'an-drive' }, [
      T3.ebusBtn,
      h('button', { type: 'button', class: 'btn sm quiet', 'data-3d-restart': '1', title: 'Home', text: 'Restart at the trachea', onclick: () => { T3.yaw = 0; T3.pitch = 0; T3.roll = 0; T3.refocus = true; t3Enter('trachea', 4); } })
    ]),
    h('span', { class: 'an-3d-depth', 'data-3d-depth': '1', text: t3DepthText() })
  ]);
  const fig = h('figure', { class: 'an-fig an-fig-3d an-sim', 'data-sim': '1' }, [opts, wrap, nav,
    h('figcaption', { text: 'Bronchoscope view from the ' + n.name.toLowerCase() + '. Steer with the pad, ← → (or A D) and Q E. Drive with the joystick: push and hold it to glide (up advances, down withdraws; tilted to a side it aims the tip there until let go), or tap its arrows, W S or ↑ ↓ for single steps. “Invert drive” swaps its up and down; “Invert steering” makes the pad work like the lever of a bronchoscope (down looks up). At a carina the scope enters the opening it is aimed at — driven straight it meets the keel; tap a label or press 1–' + Math.max(1, n.kids.length) + ' to pick one; Backspace backs out; Home restarts. The overlay shows the vessels and nodes against the wall as you pass them; where a node lies against the wall the wall is darkened over it and the EBUS button lights: press it and the ultrasound picture of that node comes up over the view (tap the picture, the node or the patch for the card and its pearls); it goes down again when you move on.' + (AN.REAL ? ' The airway is a real one, from a public CT (AeroPath case 7, CC BY 4.0): the same model as the printed phantom.' : ' Rings in front, the flat membrane behind. Lengths and calibres from standard adult dimensions.') })]);
  if (!T3.raf) T3.raf = requestAnimationFrame(t3Frame);
  if (T3.refocus) { T3.refocus = false; setTimeout(() => { try { T3.canvasIn.focus({ preventScroll: true }); } catch (x) { /* ignore */ } }, 0); }
  return fig;
}
/* the orbit model under the navigator: the whole tree, or the mediastinum around it (the CT page adds a slice plane) */
function tree3dFig(ct) {
  if (!t3Ensure()) return h('figure', { class: 'an-fig' }, [h('div', { class: 'an-3d-none', text: '3D view needs WebGL, which this browser or view does not provide.' }), h('figcaption', { text: '3D airway model' })]);
  if (ct) T3.mode = 'ct'; else if (T3.mode === 'in' || T3.mode === 'ct') T3.mode = 'out';
  const labId = uid('l3');
  const modes = h('div', { class: 'an-3d-modes' }, [ct ? null : [['out', 'Outside'], ['med', 'Mediastinum']].map(m => h('button', { type: 'button', class: 'ch', role: 'radio', 'aria-checked': String(T3.mode === m[0]), 'data-3d-mode': m[0], text: m[1], onclick: () => { T3.mode = m[0]; render(); } })),
    T3.mode !== 'out' ? h('label', { class: 'chk-inline', for: labId }, [h('input', { type: 'checkbox', id: labId, checked: T3.labels, 'data-3d-labels': '1', onchange: (e) => { T3.labels = e.target.checked; } }), 'Labels']) : null,
    h('button', { type: 'button', class: 'lnk', text: 'Reset view', onclick: () => { T3.orbit = { th: 0.5, ph: 1.25, d: 330 }; T3.orbitMed = { th: 0.4, ph: 1.35, d: 430 }; } }),
    T3.mode === 'out' ? h('button', { type: 'button', class: 'lnk', 'data-3d-stl': '1', title: AN.REAL ? 'The real airway as a hollow model in STL (a thinned copy of the print file), for a printer or a CAD program' : 'The airway as a hollow wall (1.5 mm each side of the lumen) in STL, for a printer or a CAD program', text: 'Download STL for printing', onclick: () => { toast('Building the model (a few seconds)…'); setTimeout(t3ExportSTL, 30); } }) : null]);
  if (T3.mode !== 'out' && !T3.med) { T3.med = t3BuildMed(); T3.med.camera.aspect = T3.size[0] / (T3.size[1] || 1); T3.med.camera.updateProjectionMatrix(); }
  if (ct && T3.med && !T3.med.plane) {
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(230, 190), new THREE.MeshBasicMaterial({ color: 0x3f8fd0, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }));
    pl.rotation.x = -Math.PI / 2; const edge = new THREE.LineSegments(new THREE.EdgesGeometry(pl.geometry), new THREE.LineBasicMaterial({ color: 0x2f6fbf })); edge.rotation.x = -Math.PI / 2;
    const g = new THREE.Group(); g.add(pl); g.add(edge); T3.med.scene.add(g); T3.med.plane = g;
  }
  if (T3.med && T3.med.plane) T3.med.plane.position.set(0, T3.ctZ, 0);
  const wrap = h('div', { class: 'an-3d-wrap' }, [T3.canvas]);
  const cap = ct ? 'The mediastinum with the slice: drag to orbit, wheel or pinch to zoom; the blue plane is the level of the CT section on the left.'
    : (T3.mode === 'out' ? 'Outside: drag to orbit, wheel or pinch to zoom, tap a branch to go there (the current path is blue). The STL is the same tree as a hollow wall, for printing a model to drive a real scope through.'
    : 'Mediastinum: the tree with the great vessels, the oesophagus, the spine behind, the heart (faint) and the nodal stations (olive). The blue ring is where the scope is, its yellow dot at 12 o’clock (anterior). Drag to orbit, tap a branch to go there, tap a structure for its name, tap a station for its EBUS card.');
  const fig = h('figure', { class: 'an-fig an-fig-3d' }, [modes, wrap, h('figcaption', { text: cap + (AN.REAL ? ' The airway is built on a public CT (AeroPath case 7, CC BY 4.0), the same model as the printed phantom; the vessels and nodes are textbook positions fitted around it.' : ' Procedural model from standard dimensions, not a patient.') })]);
  if (!T3.raf) T3.raf = requestAnimationFrame(t3Frame);
  return fig;
}
