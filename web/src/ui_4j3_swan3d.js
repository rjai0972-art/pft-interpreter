/* ========================================================================== Learn: floating the Swan in three dimensions
   One scene, two cameras. The outside view is the whole route seen through glass: the veins, the right heart and the
   pulmonary arteries meshed from PFT_SWAN.field(), the catheter inside them, and the bones, lungs, left heart and aorta
   faint around them, named with call-outs. The inside view rides just behind the tip, down the lumen, with the valves
   opening and closing ahead. Whichever is not on the main screen is the inset; a tap swaps them. Depth at the hub, the
   balloon and the pressure at the tip come from the model; nothing is stored. */
const SW = window.PFT_SWAN;
const SWS = { route: 'rij', depth: 0, ml: 0, view: 'out', preset: 'normal', layers: { labels: true, all: false, sizes: false, bones: true, lungs: true, left: true },
  orbit: { th: 0.3, ph: 1.44, d: 47 }, look: { yaw: 0, pitch: 0 }, R: null, raf: 0, size: [0, 0], drag: null, hist: [], t0: 0, last: 0, auto: null, msg: '', msgT: 0, dirty: true, out: null, outFor: '' };
const SW_COL = { vein: 0x3f74dd, ra: 0x2f5cc6, rv: 0x5a5ccc, pa: 0x2f9fc4 }, SW_WALL = { vein: 0xcf948e, ra: 0xbd746d, rv: 0xa9524e, pa: 0xdcae98 };
const SW_TRACE = { ra: '#6fb7ff', rv: '#ff9d6b', pa: '#f2c14e', paop: '#c9a7ff' }, SW_POSNAME = { ra: 'RA', rv: 'RV', pa: 'PA', paop: 'PAOP' };
const SW_VIEWS = { front: { th: 0, ph: 1.5, d: 47 }, right: { th: -1.45, ph: 1.45, d: 47 }, head: { th: 0, ph: 0.32, d: 52 }, oblique: { th: 0.3, ph: 1.44, d: 47 } };
const swV = (p) => new THREE.Vector3(p[0], p[2], p[1]);          // body (left, anterior, up) → scene (x, y up, z toward the viewer)
const swC = (hex) => new THREE.Color(hex).convertSRGBToLinear();
function swOut() { if (SWS.outFor !== SWS.preset || !SWS.out) { SWS.out = HM.run(HM.preset(SWS.preset).p); SWS.outFor = SWS.preset; } return SWS.out; }
function swTip() { return SW.tip(SWS.route, SWS.depth, SWS.ml); }
function swSay(text) { SWS.msg = text; SWS.msgT = performance.now(); const el = document.querySelector('[data-sw-msg]'); if (el) { el.textContent = text; el.hidden = !text; } }

/* ---- the scene, built once ---- */
function swValve(v) {
  const g = new THREE.Group(); g.position.copy(swV(v.c)); g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), swV(v.n).normalize());
  g.add(new THREE.Mesh(new THREE.TorusGeometry(v.r, 0.07, 8, 44), new THREE.MeshStandardMaterial({ color: swC(0xf4ead8), roughness: 0.5 })));
  const mat = new THREE.MeshStandardMaterial({ color: swC(0xf1e0cc), roughness: 0.55, side: THREE.DoubleSide, transparent: true, opacity: 0.94 }), leaves = [];
  for (let k = 0; k < 3; k++) {
    const a0 = k * 2 * Math.PI / 3 + 0.05, a1 = (k + 1) * 2 * Math.PI / 3 - 0.05, am = (a0 + a1) / 2, M = [v.r * Math.cos(am), v.r * Math.sin(am)], pos = [-0.93 * M[0], -0.93 * M[1], 0], idx = [], n = 10;
    for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; pos.push(v.r * Math.cos(a) - M[0], v.r * Math.sin(a) - M[1], 0); if (i) idx.push(0, i, i + 1); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    const pivot = new THREE.Group(); pivot.position.set(M[0], M[1], 0); pivot.add(new THREE.Mesh(geo, mat)); g.add(pivot);
    leaves.push({ pivot: pivot, axis: new THREE.Vector3(-Math.sin(am), Math.cos(am), 0) });
  }
  return { group: g, leaves: leaves };
}
function swBuild() {
  const scene = new THREE.Scene(), G = SW.GHOST, B = SW.BOX, lay = (o, n) => { o.traverse(x => x.layers.set(n)); return o; };
  /* the lumen: one surface for the veins, the right heart and the pulmonary arteries */
  const geo = h3March((x, yp, z) => SW.field(x, -yp, z), [B.lo[0], -B.hi[1], B.lo[2]], [B.hi[0], -B.lo[1], B.hi[2]], 0.2);
  const P = geo.getAttribute('position'), cOut = new Float32Array(P.count * 3), cIn = new Float32Array(P.count * 3), co = {}, ci = {};
  Object.keys(SW_COL).forEach(k => { co[k] = swC(SW_COL[k]); ci[k] = swC(SW_WALL[k]); });
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getZ(i), z = P.getY(i), zn = SW.zoneAt(x, y, z), a = co[zn], b = ci[zn];
    const mot = 0.9 + 0.1 * Math.sin(1.9 * x + 1.3 * Math.sin(1.1 * z)) * Math.sin(2.3 * y + 0.7), st = Math.abs(Math.sin(2.2 * (0.6 * x + 0.5 * y + 0.4 * z) + 1.7 * Math.sin(0.5 * z))) > 0.95 ? 0.86 : 1;
    cOut[i * 3] = a.r; cOut[i * 3 + 1] = a.g; cOut[i * 3 + 2] = a.b; cIn[i * 3] = b.r * mot; cIn[i * 3 + 1] = b.g * mot * st; cIn[i * 3 + 2] = b.b * mot * st;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cOut, 3));
  const geoIn = new THREE.BufferGeometry(); geoIn.setAttribute('position', P); geoIn.setAttribute('normal', geo.getAttribute('normal')); geoIn.setIndex(geo.getIndex()); geoIn.setAttribute('color', new THREE.BufferAttribute(cIn, 3));
  const glass = (side, op, order) => { const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: op, roughness: 0.3, metalness: 0.05, side: side, depthWrite: false })); m.renderOrder = order; return lay(m, 1); };
  scene.add(glass(THREE.BackSide, 0.4, 1)); scene.add(glass(THREE.FrontSide, 0.46, 3));
  scene.add(lay(new THREE.Mesh(geoIn, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, side: THREE.DoubleSide })), 2));
  /* what lies around it, faint */
  const ghost = (color, op) => new THREE.MeshStandardMaterial({ color: swC(color), transparent: true, opacity: op, roughness: 0.6, depthWrite: false, side: THREE.DoubleSide });
  const tube = (path, r0, r1, mat, rad) => new THREE.Mesh(h3Tube(path.map(swV), r0, r1, rad || 10, true), mat);
  const ell = (c, r, mat) => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 18), mat); m.position.copy(swV(c)); m.scale.set(r[0], r[2], r[1]); return m; };
  const groups = { left: new THREE.Group(), bones: new THREE.Group(), lungs: new THREE.Group() };
  const red = ghost(0xd0584a, 0.17), bone = ghost(0xefe6d2, 0.12), air = ghost(0xcfd8dc, 0.1), lung = ghost(0xe79aa0, 0.06);
  groups.left.add(tube(G.aorta.path, G.aorta.r[0], G.aorta.r[G.aorta.r.length - 1], red, 14));
  { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 18), red); m.position.copy(swV(G.lv.c)); m.scale.set(G.lv.B, G.lv.A, G.lv.B); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), swV(G.lv.u).normalize()); groups.left.add(m); }
  groups.left.add(ell(G.la.c, G.la.r, red));
  G.sternum.forEach(b => { const m = new THREE.Mesh(new THREE.BoxGeometry(b.s[0], b.s[2], b.s[1]), bone); m.position.copy(swV(b.c)); groups.bones.add(m); });
  G.clavicles.forEach(c => groups.bones.add(tube(c, 0.62, 0.55, bone, 8))); G.ribs.forEach(r => groups.bones.add(tube(r.path, 0.3, 0.3, bone, 6))); groups.bones.add(tube(G.spine.path, G.spine.r, G.spine.r, bone, 10));
  G.lungs.forEach(l => groups.lungs.add(ell(l.c, l.r, lung))); [G.trachea, G.rmb, G.lmb].forEach(t => groups.lungs.add(tube(t.path, t.r, t.r, air, 10)));
  Object.keys(groups).forEach(k => scene.add(lay(groups[k], 1)));
  /* the valves, the catheter, the balloon, the markers */
  const valves = { tv: swValve(SW.VALVES.tv), pv: swValve(SW.VALVES.pv) }; scene.add(valves.tv.group); scene.add(valves.pv.group);
  const yellow = new THREE.MeshStandardMaterial({ color: swC(0xf2c230), emissive: swC(0x6a4a00), roughness: 0.4 });
  const cath = lay(new THREE.Mesh(new THREE.BufferGeometry(), yellow), 1), tipSeg = lay(new THREE.Mesh(new THREE.BufferGeometry(), yellow), 2); cath.renderOrder = 2; scene.add(cath); scene.add(tipSeg);
  const balloon = new THREE.Mesh(new THREE.SphereGeometry(1, 22, 16), new THREE.MeshStandardMaterial({ color: swC(0xf6edcf), roughness: 0.25, transparent: true, opacity: 0.9 })); balloon.renderOrder = 2; scene.add(balloon);
  const dot = (hex, px) => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d'), g = c.createRadialGradient(32, 32, 2, 32, 32, 30); g.addColorStop(0, hex); g.addColorStop(0.35, hex); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthTest: false, depthWrite: false })); sp.scale.set(px, px, 1); sp.renderOrder = 9; return lay(sp, 1); };
  const glow = dot('rgba(255,214,84,0.95)', 2.2), port = dot('rgba(110,190,255,0.95)', 1.5); scene.add(glow); scene.add(port);
  const sheath = lay(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 3.2, 12), new THREE.MeshStandardMaterial({ color: swC(0xdfe9f2), roughness: 0.4 })), 1); scene.add(sheath);
  /* light: a key and a rim outside, a lamp at the camera inside */
  [new THREE.AmbientLight(0xffffff, 0.62), (() => { const d = new THREE.DirectionalLight(0xffffff, 1.25); d.position.set(-8, 16, 22); return d; })(), (() => { const d = new THREE.DirectionalLight(0x9db8ff, 0.6); d.position.set(12, 4, -16); return d; })()].forEach(l => { l.layers.set(1); scene.add(l); });
  const camOut = new THREE.PerspectiveCamera(34, 1, 1, 400), camIn = new THREE.PerspectiveCamera(80, 1, 0.04, 80); camOut.layers.enable(1); camIn.layers.enable(2);
  const lamp = new THREE.PointLight(0xfff0e4, 0.72, 24, 1.5); lamp.layers.set(2); camIn.add(lamp); const ambIn = new THREE.AmbientLight(0xffe2da, 0.16); ambIn.layers.set(2); scene.add(ambIn); scene.add(camIn);
  return { scene: scene, camOut: camOut, camIn: camIn, groups: groups, valves: valves, cath: cath, tipSeg: tipSeg, balloon: balloon, glow: glow, port: port, sheath: sheath, up: new THREE.Vector3(0, 0, 1),
    bgOut: swC(0x0c1722), bgIn: swC(0x1c0c0d), fog: new THREE.Fog(swC(0x1c0c0d), 1.2, 17), tris: geo.getIndex().count / 3 };
}
function swEnsure() {
  if (SWS.R) return true;
  if (typeof t3Available !== 'function' || !t3Available() || typeof h3March !== 'function') return false;
  const cv = document.createElement('canvas'); cv.className = 'an-3d sw-canvas'; cv.tabIndex = 0; cv.setAttribute('role', 'img');
  let r; try { r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: false }); } catch (e) { return false; }
  r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); r.outputEncoding = THREE.sRGBEncoding; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.0; r.autoClear = false;
  const tb = performance.now(); SWS.R = swBuild(); SWS.R.buildMs = Math.round(performance.now() - tb); SWS.R.renderer = r; SWS.R.canvas = cv; SWS.t0 = performance.now();
  swWire(cv);
  return true;
}
/* the catheter up to the tip, the short length the inside camera sees, the balloon and the markers */
function swCath() {
  const R = SWS.R; if (!R) return; SWS.dirty = false;
  const P = SW.path(SWS.route), a = SW.at(SWS.route, SWS.depth), T = swTip(), pts = [], fem = P.offset > 0;
  const t0 = swV(SW.at(SWS.route, P.offset).tan).normalize(), p0 = swV(P.pts[0]);
  if (a.inModel && SWS.depth > P.offset) { if (!fem) pts.push(p0.clone().addScaledVector(t0, -3.5)); for (let i = 0; i <= a.i; i++) pts.push(swV(P.pts[i])); pts.push(swV(a.p)); }
  const tubeOf = (list, r) => (list.length > 1 ? new THREE.TubeGeometry(new THREE.CatmullRomCurve3(list), Math.max(6, list.length * 2), r, 7, false) : new THREE.BufferGeometry());
  R.cath.geometry.dispose(); R.cath.geometry = tubeOf(pts, 0.16); R.cath.visible = pts.length > 1;
  const back = SW.at(SWS.route, Math.max(P.offset, SWS.depth - 1.6)), seg = []; if (a.inModel && SWS.depth > P.offset) { for (let i = back.i + 1; i <= a.i; i++) seg.push(swV(P.pts[i])); seg.unshift(swV(back.p)); seg.push(swV(a.p)); }
  R.tipSeg.geometry.dispose(); R.tipSeg.geometry = tubeOf(seg.length > 1 && seg[0].distanceTo(seg[seg.length - 1]) > 0.05 ? seg : [], 0.125); R.tipSeg.visible = seg.length > 1;
  const tipV = swV(a.p), tan = swV(a.tan).normalize(), br = SW.balloonD(SWS.ml) / 2;
  R.balloon.visible = br > 0 && a.inModel; if (br > 0) { R.balloon.scale.set(br, br, br); R.balloon.position.copy(tipV).addScaledVector(tan, -0.12); }
  R.glow.visible = a.inModel && SWS.depth > P.offset; R.glow.position.copy(tipV);
  const pr = SW.ports(SWS.route, SWS.depth).proximal; R.port.visible = !!pr.p && pr.depth > P.offset; if (pr.p) R.port.position.copy(swV(pr.p));
  R.sheath.visible = !fem; if (!fem) { R.sheath.position.copy(p0).addScaledVector(t0, 0.3); R.sheath.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), t0); }
  R.tipInfo = T;
}
/* ---- moving it ---- */
function swGo(target) {
  let d = SWS.depth, blocked = null; const dir = target > d ? 1 : -1;
  for (let guard = 0; guard < 400 && Math.abs(target - d) > 1e-6; guard++) { const step = dir * Math.min(0.5, Math.abs(target - d)), r = SW.move(SWS.route, d, SWS.ml, step); if (r.blocked) { blocked = r.blocked; break; } if (r.depth === d) break; const short = Math.abs(r.depth - (d + step)) > 1e-6; d = r.depth; if (short) break; }
  SWS.depth = d; SWS.dirty = true; swSay(blocked ? blocked.text : ''); swSync();
  return !blocked;
}
function swSetMl(v) { SWS.ml = Math.max(0, Math.min(SW.CATH.max, v)); SWS.dirty = true; swSay(''); swSync(); }
function swAuto(dt) {
  const A = SWS.auto; if (!A) return; const T = swTip(), P = SW.path(SWS.route);
  const stop = (text) => { SWS.auto = null; swSay(text || ''); swSync(); };
  if (A.step === 'in') { if (SWS.depth >= P.offset + (P.marks.caj - P.offset) + 1.5) { A.step = 'up'; A.wait = 0.7; } else { SWS.depth = Math.min(P.max, SWS.depth + 7 * dt); SWS.dirty = true; } }
  else if (A.step === 'up') { A.wait -= dt; if (A.wait <= 0) { SWS.ml = SW.CATH.max; SWS.dirty = true; A.step = 'float'; swSync(); } }
  else if (A.step === 'float') { const r = SW.move(SWS.route, SWS.depth, SWS.ml, 3.6 * dt); if (r.blocked || T.occluded) { A.step = 'wedge'; A.wait = 3.2; swSync(); } else { SWS.depth = r.depth; SWS.dirty = true; } }
  else if (A.step === 'wedge') { A.wait -= dt; if (A.wait <= 0) { SWS.ml = 0; SWS.dirty = true; stop('Balloon down: the pulmonary artery trace is back. This is where it rests.'); return; } }
  const now = swTip(), key = now.zone + now.pos + (now.flags[0] ? now.flags[0].id : '');
  if (key !== A.key) { A.key = key; A.acc = 0; swSync(); } else { A.acc = (A.acc || 0) + dt; if (A.acc > 0.12) { A.acc = 0; swSync(true); } }
}
function swWire(cv) {
  cv.addEventListener('pointerdown', (e) => { if (!SWS.drag) SWS.drag = { x: e.clientX, y: e.clientY, pts: {} }; SWS.drag.pts[e.pointerId] = [e.clientX, e.clientY]; try { cv.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ } });
  cv.addEventListener('pointermove', (e) => {
    const d = SWS.drag; if (!d) return; if (d.pts[e.pointerId]) d.pts[e.pointerId] = [e.clientX, e.clientY];
    const ids = Object.keys(d.pts);
    if (ids.length >= 2) { const a = d.pts[ids[0]], b = d.pts[ids[1]], dist = Math.hypot(a[0] - b[0], a[1] - b[1]); if (d.pinch && SWS.view === 'out') SWS.orbit.d = Math.max(14, Math.min(110, SWS.orbit.d * d.pinch / dist)); d.pinch = dist; return; }
    const dx = e.clientX - d.x, dy = e.clientY - d.y; d.x = e.clientX; d.y = e.clientY;
    if (SWS.view === 'out') { SWS.orbit.th -= dx * 0.008; SWS.orbit.ph = Math.max(0.12, Math.min(3.0, SWS.orbit.ph - dy * 0.008)); }
    else { SWS.look.yaw = Math.max(-1.3, Math.min(1.3, SWS.look.yaw - dx * 0.006)); SWS.look.pitch = Math.max(-1.1, Math.min(1.1, SWS.look.pitch - dy * 0.006)); }
  });
  const end = (e) => { const d = SWS.drag; if (!d) return; delete d.pts[e.pointerId]; if (!Object.keys(d.pts).length) SWS.drag = null; };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', () => { SWS.drag = null; });
  cv.addEventListener('wheel', (e) => { if (SWS.view !== 'out') return; e.preventDefault(); SWS.orbit.d = Math.max(14, Math.min(110, SWS.orbit.d * (1 + Math.sign(e.deltaY) * 0.08))); }, { passive: false });
  cv.addEventListener('dblclick', () => { SWS.look.yaw = 0; SWS.look.pitch = 0; });
  cv.addEventListener('keydown', (e) => {
    const k = e.key; let hit = true;
    if (k === 'ArrowUp' || k === 'w' || k === 'W') { SWS.auto = null; swGo(SWS.depth + (e.shiftKey ? 5 : 1)); } else if (k === 'ArrowDown' || k === 's' || k === 'S') { SWS.auto = null; swGo(SWS.depth - (e.shiftKey ? 5 : 1)); }
    else if (k === 'b' || k === 'B') swSetMl(SWS.ml > 0 ? 0 : SW.CATH.max); else if (k === 'v' || k === 'V') { SWS.view = SWS.view === 'out' ? 'in' : 'out'; SWS.refocus = true; render(); } else hit = false;
    if (hit) e.preventDefault();
  });
}
/* ---- every frame ---- */
function swInset(W, H) { const w = Math.round(Math.max(104, Math.min(230, W * 0.3))), hh = Math.round(w * 0.75); return { x: W - w - 10, y: 10, w: w, h: hh }; }
function swPose(R) {
  const o = SWS.orbit, tg = new THREE.Vector3(-0.6, 3.2, -0.4);
  R.camOut.position.set(tg.x + o.d * Math.sin(o.ph) * Math.sin(o.th), tg.y + o.d * Math.cos(o.ph), tg.z + o.d * Math.sin(o.ph) * Math.cos(o.th)); R.camOut.up.set(0, 1, 0); R.camOut.lookAt(tg);
  const P = SW.path(SWS.route), dep = Math.max(P.offset + 2.6, SWS.depth), a = SW.at(SWS.route, dep), back = Math.max(0.8, Math.min(1.8, 0.6 + 1.1 * a.r));   // before the tip is in a vein, wait just inside it
  const e = SW.at(SWS.route, Math.max(P.offset, dep - back)), f = SW.at(SWS.route, Math.min(P.max, dep + 2.6));
  const eye = swV(e.p), tipV = swV(a.p), ahead = swV(f.p); if (eye.distanceTo(tipV) < 0.3) eye.copy(tipV).addScaledVector(swV(a.tan).normalize(), -back);
  if (ahead.distanceTo(tipV) < 0.6) ahead.copy(tipV).addScaledVector(swV(a.tan).normalize(), 2.6);
  const dir = ahead.clone().sub(eye).normalize(); R.up.addScaledVector(dir, -R.up.dot(dir)); if (R.up.lengthSq() < 1e-4) R.up.set(0, 1, 0).addScaledVector(dir, -dir.y); R.up.normalize();
  const right = dir.clone().cross(R.up).normalize(), look = dir.clone().applyAxisAngle(R.up, SWS.look.yaw).applyAxisAngle(right, SWS.look.pitch);
  R.camIn.position.copy(eye); R.camIn.up.copy(R.up); R.camIn.lookAt(eye.clone().add(look)); R.eye = eye; R.dir = look;
}
function swFrame(now) {
  SWS.raf = 0; const R = SWS.R; if (!R || !R.canvas.isConnected) return;
  const dt = Math.min(0.25, (now - (SWS.last || now)) / 1000); SWS.last = now;
  const wrap = R.canvas.parentElement, W = Math.max(220, Math.floor(wrap.getBoundingClientRect().width)), H = Math.round(Math.max(300, Math.min(580, W * 0.74)));
  if (SWS.size[0] !== W || SWS.size[1] !== H) { SWS.size = [W, H]; R.renderer.setSize(W, H, false); R.canvas.style.width = '100%'; R.canvas.style.height = H + 'px'; }
  swAuto(dt); if (SWS.dirty) swCath();
  const o = swOut(), T = 60 / o.hr, ph = (((now - SWS.t0) / 1000) % T) / T, tm = (window.PFT_WAVES && PFT_WAVES.timing) ? PFT_WAVES.timing(o.hr) : null;
  ['tv', 'pv'].forEach(k => { const op = SW.valveOpen(k, ph, tm), ang = -0.12 + 1.34 * op; R.valves[k].leaves.forEach(l => l.pivot.quaternion.setFromAxisAngle(l.axis, ang)); });
  R.groups.left.visible = SWS.layers.left; R.groups.bones.visible = SWS.layers.bones; R.groups.lungs.visible = SWS.layers.lungs;
  swPose(R);
  const rr = R.renderer, ins = swInset(W, H), main = SWS.view, other = main === 'out' ? 'in' : 'out';
  const draw = (which, x, y, w, hh) => { const cam = which === 'out' ? R.camOut : R.camIn; cam.aspect = w / hh; cam.updateProjectionMatrix(); R.scene.background = which === 'out' ? R.bgOut : R.bgIn; R.scene.fog = which === 'out' ? null : R.fog; rr.setViewport(x, y, w, hh); rr.setScissor(x, y, w, hh); rr.setScissorTest(true); rr.clear(); rr.render(R.scene, cam); };
  draw(main, 0, 0, W, H); draw(other, ins.x, ins.y, ins.w, ins.h);
  swLabels(R, W, H); swMonitor(now);
  if (SWS.msg && now - SWS.msgT > 6500) swSay('');
  SWS.raf = requestAnimationFrame(swFrame);
}
/* call-outs: each name sits in a column at the edge with a line to its structure (outside), or over what lies ahead (inside) */
const SW_AHEAD = [['Tricuspid valve', 'tv'], ['Pulmonic valve', 'pv'], ['IVC', 'ivc0'], ['Coronary sinus', 'cs0'], ['Appendage', 'raa'], ['RV apex', 'rvApex'], ['To the left lung', 'lpa1'], ['Upper-lobe branch', 'ta1'], ['Middle-lobe branch', 'ml1'], ['Lower lobe', 'll1']];
function swLabels(R, W, H) {
  const box = document.querySelector('[data-sw-labels]'), svg = document.querySelector('[data-sw-lines]'); if (!box || !svg) return;
  const on = SWS.layers.labels, narrow = W < 520, v = new THREE.Vector3();
  box.querySelectorAll('[data-sw-lab]').forEach(el => {
    const id = el.getAttribute('data-sw-lab'), L = SW.LABELS.filter(q => q.id === id)[0], ln = svg.querySelector('[data-sw-line="' + id + '"]'), dotEl = svg.querySelector('[data-sw-dot="' + id + '"]');
    let show = on && SWS.view === 'out' && (L.layer === 'core' || SWS.layers[L.layer]) && (L.pri === 1 || (SWS.layers.all && !narrow));
    if (show) { v.copy(swV(L.p)).project(R.camOut); show = v.z < 1 && Math.abs(v.x) < 0.98 && Math.abs(v.y) < 0.96; }
    el.hidden = !show; if (ln) ln.style.display = show ? '' : 'none'; if (dotEl) dotEl.style.display = show ? '' : 'none';
    if (show) { el._ax = (v.x + 1) / 2 * W; el._ay = (1 - v.y) / 2 * H; }
  });
  /* the left half of the names, by where their structures lie, go to the left edge and the rest to the right */
  const vis = Array.from(box.querySelectorAll('[data-sw-lab]')).filter(el => !el.hidden).sort((a, b) => a._ax - b._ax), ins = swInset(W, H);
  vis.forEach((el, i) => { el._side = i < Math.ceil(vis.length / 2) ? 'L' : 'R'; });
  ['L', 'R'].forEach(side => {
    const list = vis.filter(el => el._side === side).sort((a, b) => a._ay - b._ay), gap = 23, top = 36, bot = side === 'R' ? H - ins.h - 26 : H - 36;
    let y = top; list.forEach(el => { el._y = Math.max(y, el._ay); y = el._y + gap; });
    for (let i = list.length - 1, lim = bot; i >= 0; i--) { if (list[i]._y > lim) list[i]._y = lim; lim = list[i]._y - gap; }
    list.forEach(el => {
      const id = el.getAttribute('data-sw-lab'), w = el.offsetWidth || 90, x = side === 'L' ? 8 : W - 8 - w; el.style.transform = 'translate(' + x + 'px,' + Math.round(el._y - 10) + 'px)';
      const ln = svg.querySelector('[data-sw-line="' + id + '"]'), dotEl = svg.querySelector('[data-sw-dot="' + id + '"]');
      if (ln) { ln.setAttribute('x1', side === 'L' ? x + w : x); ln.setAttribute('y1', el._y); ln.setAttribute('x2', el._ax); ln.setAttribute('y2', el._ay); } if (dotEl) { dotEl.setAttribute('cx', el._ax); dotEl.setAttribute('cy', el._ay); }
    });
  });
  box.querySelectorAll('[data-sw-ahead]').forEach(el => {
    const p = swV(SW.J[el.getAttribute('data-sw-ahead')]), rel = p.clone().sub(R.eye), dist = rel.length(); let show = on && SWS.view === 'in' && dist > 0.9 && dist < 9.5 && rel.normalize().dot(R.dir) > 0.3;
    if (show) { v.copy(p).project(R.camIn); show = v.z < 1 && Math.abs(v.x) < 0.92 && Math.abs(v.y) < 0.9; }
    if (show) { const px = (v.x + 1) / 2 * W, py = (1 - v.y) / 2 * H; if (px > ins.x - 50 && py > H - ins.h - 34) show = false; }   // not over the inset
    el.hidden = !show; if (show) el.style.transform = 'translate(' + Math.round((v.x + 1) / 2 * W) + 'px,' + Math.round((1 - v.y) / 2 * H) + 'px) translate(-50%,-150%)';
  });
}
/* the strip the transducer on the distal lumen writes: it changes as the tip moves, so the float reads left to right */
function swMonitor(now) {
  const cv = document.querySelector('canvas[data-sw-mon]'); if (!cv || !cv.isConnected) return;
  const o = swOut(), pos = (SWS.R && SWS.R.tipInfo ? SWS.R.tipInfo : swTip()).pos, t = (now - SWS.t0) / 1000, hist = SWS.hist;
  if (!hist.length || hist[hist.length - 1].pos !== pos) hist.push({ t: t, pos: pos }); while (hist.length > 2 && hist[1].t < t - 16) hist.shift();
  const dpr = Math.min(2, window.devicePixelRatio || 1), W = Math.max(200, cv.clientWidth || 420), H = 150;
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  const ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = '#0b1620'; ctx.fillRect(0, 0, W, H);
  const win = 8, left = 30, right = W - 6, T = 60 / o.hr, bT = 60 / (o.p.vent === 'ppv' ? 16 : 18), top = Math.max(40, Math.ceil((Math.max(o.pas, o.rvsys) + 8) / 10) * 10), y0 = 8, hh = H - 22;
  const Y = (v) => y0 + hh - (Math.max(-4, Math.min(top, v)) + 4) / (top + 4) * hh, cur = t % win, cx = left + (right - left) * cur / win, step = top > 60 ? 20 : 10;
  ctx.font = '10px system-ui, sans-serif'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.lineWidth = 1;
  for (let v = 0; v <= top; v += step) { ctx.strokeStyle = '#1e3140'; ctx.beginPath(); ctx.moveTo(left, Y(v)); ctx.lineTo(right, Y(v)); ctx.stroke(); ctx.fillStyle = '#8fa7b8'; ctx.fillText(String(v), left - 4, Y(v)); }
  const posAt = (ta) => { let p = hist[0].pos; for (let i = 0; i < hist.length; i++) { if (hist[i].t <= ta) p = hist[i].pos; else break; } return p; };
  let prev = null, started = false; const names = []; ctx.lineWidth = 1.8; ctx.textAlign = 'left';
  for (let x = left; x <= right; x += 0.5) {
    const tw = (x - left) / (right - left) * win, ta = tw <= cur ? t - (cur - tw) : t - (cur - tw) - win; if (ta < 0 || (tw > cur && tw < cur + win * 0.04)) { if (started) { ctx.stroke(); started = false; } prev = null; continue; }
    const p = posAt(ta), val = HM.trace(o, p, (ta % T) / T) + HM.breath(o.p, (ta % bT) / bT);
    if (p !== prev) { if (started) ctx.stroke(); ctx.beginPath(); ctx.strokeStyle = SW_TRACE[p]; ctx.globalAlpha = tw <= cur ? 1 : 0.4; ctx.moveTo(x, Y(val)); started = true; names.push([x, p, tw <= cur]); prev = p; } else ctx.lineTo(x, Y(val));
  }
  if (started) ctx.stroke(); ctx.font = '600 10px system-ui, sans-serif';
  names.forEach((nm, i) => { const nx = names[i + 1]; if (nx && nx[0] - nm[0] < 34) return; ctx.globalAlpha = nm[2] ? 1 : 0.5; ctx.fillStyle = SW_TRACE[nm[1]]; ctx.fillText(SW_POSNAME[nm[1]], Math.min(right - 30, nm[0] + 3), y0 + 6); });   // a name where a trace lasts long enough to carry one
  ctx.globalAlpha = 1; ctx.fillStyle = '#f6efd6'; ctx.fillRect(cx, 4, 1.5, H - 18);
  ctx.fillStyle = '#8fa7b8'; ctx.font = '10px system-ui, sans-serif'; ctx.textAlign = 'right'; ctx.fillText('distal lumen · mm Hg · ' + win + ' s', right, H - 7);
}
/* ---- the panel beside the picture: where the tip is, what it reads, what to do ---- */
function swSync(light) {
  const root = document.querySelector('[data-sw]'); if (!root) return;
  const T = swTip(), o = swOut(), P = SW.path(SWS.route), pr = SW.ports(SWS.route, SWS.depth), b = SW.book(SWS.route)[T.pos];
  root.setAttribute('data-sw-zone', T.zone); root.setAttribute('data-sw-pos', T.pos); root.setAttribute('data-sw-depth', String(Math.round(SWS.depth * 2) / 2)); root.setAttribute('data-sw-ml', String(SWS.ml));
  const set = (sel, text) => { const el = root.querySelector(sel); if (el && el.textContent !== text) el.textContent = text; };
  set('[data-sw-where]', T.name); set('[data-sw-hud]', T.name + ' · ' + (Math.round(SWS.depth * 2) / 2) + ' cm'); set('[data-sw-hub]', SW.hubText(SWS.depth));
  set('[data-sw-read]', SW_POSNAME[T.pos] + ' ' + hmPosLabel(o, T.pos) + ' mm Hg');
  const dep = root.querySelector('[data-sw-depth-in]'); if (dep && document.activeElement !== dep) dep.value = String(Math.round(SWS.depth * 2) / 2);
  const ml = root.querySelector('[data-sw-ml-in]'); if (ml) ml.value = String(SWS.ml); set('[data-sw-ml-out]', SWS.ml > 0 ? SWS.ml.toFixed(2) + ' mL · ' + T.balloonMm + ' mm across' : 'down');
  const rd = root.querySelector('[data-sw-read]'); if (rd) rd.style.color = SW_TRACE[T.pos];
  if (light) return;
  const facts = [];
  if (T.size) facts.push(['Here', T.size + (T.zone === 'il' || T.zone === 'll' || T.zone === 'seg' ? ' (' + T.lumenMm + ' mm at the tip)' : '')]);
  if (b && SWS.depth > 0) facts.push(['Published depth', b.join('–') + ' cm for this trace by this route; the model is at ' + (Math.round(SWS.depth * 2) / 2) + ' cm']);
  facts.push(['Proximal port', pr.proximal.depth > 0 ? pr.proximal.where + ' (30 cm back)' : 'not in yet']);
  if (T.need !== null && !T.occluded && SWS.ml === 0) facts.push(['Would wedge with', T.need.toFixed(2) + ' mL']);
  const fx = root.querySelector('[data-sw-facts]'); if (fx) evFill(fx, facts.map(f => h('div', { class: 'sw-fact' }, [h('span', { text: f[0] }), h('b', { text: f[1] })])));
  const fl = root.querySelector('[data-sw-flags]'); if (fl) evFill(fl, [h('li', { class: 'wave', 'data-sw-wave': T.pos, text: T.wave })].concat(T.flags.map(f => h('li', { class: f.level, 'data-sw-flag': f.id, text: f.text }))));
  const au = root.querySelector('[data-sw-auto]'); if (au) au.textContent = SWS.auto ? 'Stop' : 'Float it for me';
  root.querySelectorAll('.sw-z i').forEach(i => { i.style.visibility = i.scrollWidth > i.parentElement.clientWidth - 3 ? 'hidden' : ''; });   // a name only where its stretch has room for it
}
window.__swan = { state: SWS, tick: (sec) => { for (let t = 0; t < sec && SWS.auto; t += 0.1) swAuto(0.1); if (SWS.dirty) swCath(); swSync(); return { depth: SWS.depth, ml: SWS.ml, auto: !!SWS.auto }; } };   // for the tests: run the automatic float without waiting for frames
/* also for the tests: draw a frame now and say what colours are on the main screen and in the inset */
window.__swan.snap = () => {
  const R = SWS.R; if (!R || !R.canvas.isConnected) return null; cancelAnimationFrame(SWS.raf); swFrame(performance.now());
  const gl = R.renderer.getContext(), bw = gl.drawingBufferWidth, bh = gl.drawingBufferHeight, k = bw / SWS.size[0], ins = swInset(SWS.size[0], SWS.size[1]), px = new Uint8Array(4);
  const scan = (x0, y0, w, hh) => { const st = { n: 0, lit: 0, yellow: 0, blue: 0, warm: 0 }; for (let j = 0; j < 36; j++) for (let i = 0; i < 54; i++) { gl.readPixels(Math.floor((x0 + (i + 0.5) / 54 * w) * k), Math.floor((y0 + (j + 0.5) / 36 * hh) * k), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    st.n++; if (Math.max(px[0], px[1], px[2]) > 44) st.lit++; if (px[0] > 150 && px[1] > 140 && px[2] < px[1] - 25) st.yellow++; if (px[2] > px[0] + 28 && px[2] > 85) st.blue++; if (px[0] > px[2] + 36 && px[0] > 90) st.warm++; } return st; };
  return { main: scan(0, SWS.size[1] * 0.02, SWS.size[0] * 0.66, SWS.size[1] * 0.96), inset: scan(ins.x + 4, ins.y + 4, ins.w - 8, ins.h - 8), size: SWS.size.slice(), buildMs: R.buildMs, tris: R.tris, view: SWS.view };
};
function swanFloatFig() {
  const ok3d = swEnsure(), P = SW.path(SWS.route), st = SW.stations(SWS.route), T = swTip();
  if (SWS.depth > P.max) SWS.depth = P.max;
  const reset = () => { SWS.auto = null; SWS.depth = 0; SWS.ml = 0; SWS.hist = []; SWS.dirty = true; SWS.look = { yaw: 0, pitch: 0 }; if (SWS.R) SWS.R.up.set(0, 0, 1); };
  const seg = (label, attr, list, cur, pick) => h('div', { class: 'seg sw-seg', role: 'radiogroup', 'aria-label': label }, list.map(x => h('button', { type: 'button', class: 'ch', role: 'radio', 'aria-checked': String(x[0] === cur), [attr]: x[0], title: x[2] || null, text: x[1], onclick: () => pick(x[0]) })));
  const chk = (key, text) => { const id = uid('sw'); return h('label', { class: 'chk-inline', for: id }, [h('input', { type: 'checkbox', id: id, checked: !!SWS.layers[key], 'data-sw-layer': key, onchange: (e) => { SWS.layers[key] = e.target.checked; if (key === 'sizes') render(); } }), text]); };
  const rId = uid('sw'), pId = uid('sw'), dId = uid('sw'), mId = uid('sw');
  const top = h('div', { class: 'sw-top' }, [
    seg('View', 'data-sw-view', [['out', 'Overview'], ['in', 'Inside the vessel']], SWS.view, (k) => { SWS.view = k; render(); }),
    h('label', { class: 'sw-pick', for: rId }, [h('span', { text: 'Access' }), h('select', { id: rId, 'data-sw-route': '1', onchange: (e) => { SWS.route = e.target.value; reset(); render(); } }, SW.ROUTE_ORDER.map(k => h('option', { value: k, selected: k === SWS.route, text: SW.ROUTES[k].name })))]),
    h('label', { class: 'sw-pick', for: pId }, [h('span', { text: 'Patient' }), h('select', { id: pId, 'data-sw-preset': '1', onchange: (e) => { SWS.preset = e.target.value; SWS.hist = []; render(); } }, HM.PRESETS.map(p => h('option', { value: p.id, selected: p.id === SWS.preset, text: p.title })))])]);
  /* the picture */
  let wrap;
  if (ok3d) {
    const R = SWS.R; R.canvas.setAttribute('aria-label', (SWS.view === 'out' ? 'The route of the catheter from outside' : 'The view from inside the vessel, behind the catheter tip') + '. Tip in the ' + T.name.toLowerCase() + ' at ' + SWS.depth + ' cm.');
    const lines = sv('svg', { class: 'sw-lines', 'data-sw-lines': '1', 'aria-hidden': 'true' });
    const labs = h('div', { class: 'sw-labels', 'data-sw-labels': '1' }, SW.LABELS.map(L => { lines.appendChild(sv('line', { 'data-sw-line': L.id, class: 'sw-line' })); lines.appendChild(sv('circle', { 'data-sw-dot': L.id, r: 2.6, class: 'sw-dotc ' + L.col }));
      return h('span', { class: 'sw-lab', 'data-sw-lab': L.id, hidden: true }, [h('i', { class: 'sw-dot ' + L.col }), L.text, SWS.layers.sizes && L.size ? h('em', { text: L.size }) : null]); })
      .concat(SW_AHEAD.map(a => h('span', { class: 'sw-ahead', 'data-sw-ahead': a[1], hidden: true, text: a[0] }))));
    wrap = h('div', { class: 'an-3d-wrap sw-wrap', 'data-sw-wrap': SWS.view }, [R.canvas, lines, labs,
      h('div', { class: 'an-hud sw-hud' }, [h('span', { class: 'an-hud-name', 'data-sw-hud': '1', text: '' }), h('span', { class: 'an-hud-hint', 'data-sw-msg': '1', hidden: !SWS.msg, text: SWS.msg })]),
      h('button', { type: 'button', class: 'sw-inset', 'data-sw-swap': '1', title: 'Swap the two views', 'aria-label': 'Swap to the ' + (SWS.view === 'out' ? 'inside' : 'overview') + ' view', onclick: () => { SWS.view = SWS.view === 'out' ? 'in' : 'out'; render(); } }, [h('span', { text: SWS.view === 'out' ? 'Inside' : 'Overview' })])]);
    if (SWS.view === 'out') wrap.appendChild(h('div', { class: 'sw-presets' }, [['front', 'Front'], ['right', 'Right side'], ['head', 'From the head']].map(v => h('button', { type: 'button', class: 'lnk', 'data-sw-cam': v[0], text: v[1], onclick: () => { SWS.orbit = Object.assign({}, SW_VIEWS[v[0]]); } }))));
    SWS.dirty = true; if (!SWS.raf) SWS.raf = requestAnimationFrame(swFrame);
    if (SWS.refocus) { SWS.refocus = false; setTimeout(() => { try { R.canvas.focus({ preventScroll: true }); } catch (x) { /* ignore */ } }, 0); }
  } else wrap = h('div', { class: 'an-3d-none', 'data-sw-none': '1', text: 'The 3D views need WebGL, which this browser or view does not provide. The depth, the balloon and the trace below still work.' });
  /* the controls */
  const span = P.max, track = h('div', { class: 'sw-track', 'aria-hidden': 'true' }, st.map(q => h('span', { class: 'sw-z p-' + q.pos, style: 'left:' + (q.from / span * 100).toFixed(2) + '%;width:' + ((Math.min(span, q.to) - q.from) / span * 100).toFixed(2) + '%', title: q.name + ' ' + Math.round(q.from) + '–' + Math.round(q.to) + ' cm' }, [h('i', { text: q.short })])));
  const wd = SW.wedgeDepth(SWS.route, SW.CATH.max); if (wd !== null) track.appendChild(h('span', { class: 'sw-z p-paop', 'data-sw-wz': String(Math.ceil(wd * 2 - 1e-6) / 2), style: 'left:' + (wd / span * 100).toFixed(2) + '%;width:' + ((span - wd) / span * 100).toFixed(2) + '%', title: 'A full balloon wedges from ' + Math.round(wd) + ' cm' }, [h('i', { text: 'Wedge' })]));
  const ticks = h('div', { class: 'sw-ticks', 'aria-hidden': 'true' }, Array.from({ length: Math.floor(span / 10) + 1 }, (_, i) => h('span', { class: i * 10 === 50 ? 'thick' : '', style: 'left:' + (i * 10 / span * 100).toFixed(2) + '%', text: String(i * 10) })));
  const hold = (dir) => { let iv = 0; const go = () => { SWS.auto = null; swGo(SWS.depth + dir); }; return { onclick: (e) => { if (e.detail === 0) go(); }, onpointerdown: () => { go(); clearInterval(iv); iv = setInterval(go, 170); const up = () => { clearInterval(iv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); }; window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up); } }; };
  const drive = h('div', { class: 'sw-drive' }, [
    h('div', { class: 'sw-depth' }, [h('label', { class: 'sw-lbl', for: dId }, ['Catheter in at the hub ', h('b', { 'data-sw-hub': '1', text: '' })]),
      h('div', { class: 'sw-slider' }, [track, h('input', { type: 'range', id: dId, min: '0', max: String(span), step: '0.5', value: String(SWS.depth), 'data-sw-depth-in': '1', oninput: (e) => { SWS.auto = null; const ok = swGo(Number(e.target.value)); if (!ok) e.target.value = String(SWS.depth); } }), ticks])]),
    h('div', { class: 'sw-buttons' }, [
      h('button', Object.assign({ type: 'button', class: 'btn sm', 'data-sw-fwd': '1', title: 'Advance 1 cm (↑ or W; hold to glide)', text: '▲ Advance' }, hold(1))),
      h('button', Object.assign({ type: 'button', class: 'btn sm quiet', 'data-sw-back': '1', title: 'Withdraw 1 cm (↓ or S; hold to glide)', text: '▼ Withdraw' }, hold(-1))),
      h('button', { type: 'button', class: 'btn sm quiet', 'data-sw-auto': '1', title: 'Watch a whole float: in to the atrium, balloon up, through to the wedge, balloon down', text: SWS.auto ? 'Stop' : 'Float it for me', onclick: () => { if (SWS.auto) { SWS.auto = null; swSync(); return; } reset(); SWS.auto = { step: 'in' }; swSay(''); swSync(); } }),
      h('button', { type: 'button', class: 'lnk', 'data-sw-reset': '1', text: 'Start again', onclick: () => { reset(); swSay(''); render(); } })]),
    h('div', { class: 'sw-balloon' }, [h('label', { class: 'sw-lbl', for: mId }, ['Balloon ', h('b', { 'data-sw-ml-out': '1', text: '' })]), h('div', { class: 'sw-buttons' }, [
      h('button', { type: 'button', class: 'btn sm', 'data-sw-inflate': '1', title: 'Inflate with 1.5 mL (B)', text: 'Inflate', onclick: () => { SWS.auto = null; swSetMl(SW.CATH.max); } }),
      h('button', { type: 'button', class: 'btn sm quiet', 'data-sw-deflate': '1', title: 'Let the balloon down (B)', text: 'Deflate', onclick: () => { SWS.auto = null; swSetMl(0); } }),
      h('input', { type: 'range', id: mId, min: '0', max: String(SW.CATH.max), step: '0.25', value: String(SWS.ml), 'data-sw-ml-in': '1', oninput: (e) => { SWS.auto = null; swSetMl(Number(e.target.value)); } })])])]);
  const side = h('div', { class: 'sw-side' }, [
    h('div', { class: 'sw-where' }, [h('span', { class: 'ev-lbl', text: 'The tip is in the' }), h('b', { 'data-sw-where': '1', text: T.name }), h('span', { class: 'sw-read', 'data-sw-read': '1', text: '' })]),
    h('div', { class: 'vent-screen sw-screen' }, [h('canvas', { class: 'sw-mon', 'data-sw-mon': '1', width: 420, height: 150, role: 'img', 'aria-label': 'The pressure at the catheter tip over the last eight seconds' })]),
    h('div', { class: 'sw-facts', 'data-sw-facts': '1' }, []),
    h('ul', { class: 'hc-checks sw-flags', 'data-sw-flags': '1', 'aria-live': 'polite' }, [])]);
  const layers = h('div', { class: 'an-3d-modes sw-layers' }, ok3d ? [chk('labels', 'Labels'), chk('all', 'All names'), chk('sizes', 'Sizes'), chk('bones', 'Bones'), chk('lungs', 'Lungs and airway'), chk('left', 'Left heart and aorta')] : []);
  const fig = h('figure', { class: 'an-fig an-fig-3d sw-fig', 'data-sw': SWS.view, 'data-sw-route-id': SWS.route }, [top, h('div', { class: 'sw-stage' }, [h('div', { class: 'sw-pic' }, [wrap, drive, layers]), side]),
    h('figcaption', { text: (SWS.view === 'out' ? 'Overview: drag to turn, wheel or pinch to zoom. The yellow dot is the tip, the blue dot the proximal port.' : 'Inside: the camera rides just behind the tip. Drag to look around, double-click to look ahead again.') + ' Advance with ▲ or the slider; with the picture selected, ↑ and ↓ move the catheter, B works the balloon and V swaps the views. The band under the slider is the route by depth, coloured by the trace each stretch gives. Built from average adult dimensions, not from a patient; the catheter is drawn down the middle of the lumen, and real blood is opaque.' })]);
  setTimeout(() => swSync(), 0);
  return fig;
}
