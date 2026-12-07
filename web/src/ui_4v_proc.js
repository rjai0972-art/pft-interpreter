/* ========================================================================== Learn: procedures
   The interface for src/proc.js and its two companions. Each record becomes a page with the same four tools: indications and
   contraindications at a glance, the approaches with a landmark drawing, a checklist that can be ticked through, and a
   one-page sheet that can be previewed and saved. The first page of the area adds a directory and a lidocaine calculator.
   Ticks and choices live in memory for the session; nothing is stored. */
const PK = window.PFT_PROC;
const PRS = { ap: {}, ticks: {}, wt: '', open: {} };

/* -------------------------------------------------------------------- drawing helpers */
function pfEl(parent, tag, attrs, text) { const e = sv(tag, attrs || {}); if (text !== undefined) e.textContent = text; parent.appendChild(e); return e; }
function pfT(parent, x, y, text, anchor, cls) { return pfEl(parent, 'text', { x: x, y: y, class: cls || 'pf-t', 'text-anchor': anchor || 'start' }, text); }
/* a needle from its hub to its tip, with a ring where it enters the skin; `on` picks the highlight */
function pfNeedle(parent, hx, hy, tx, ty, on, sx, sy) {
  const g = pfEl(parent, 'g', { class: 'pf-needle' + (on ? ' on' : ''), 'data-pf-needle': on ? '1' : '0' });
  const a = Math.atan2(ty - hy, tx - hx), s = 6, c = Math.cos(a), n = Math.sin(a);
  pfEl(g, 'line', { x1: hx, y1: hy, x2: tx, y2: ty });
  pfEl(g, 'polygon', { points: [tx, ty, tx - s * c + s * 0.5 * n, ty - s * n - s * 0.5 * c, tx - s * c - s * 0.5 * n, ty - s * n + s * 0.5 * c].map(v => v.toFixed(1)).join(' ') });
  if (sx !== undefined) pfEl(g, 'circle', { cx: sx, cy: sy, r: 5.5, class: 'pf-ring' });
  return g;
}
function pfSpot(parent, x, y, on, label, lx, ly, anchor) {
  const g = pfEl(parent, 'g', { class: 'pf-spot' + (on ? ' on' : ''), 'data-pf-spot': on ? '1' : '0' });
  pfEl(g, 'circle', { cx: x, cy: y, r: on ? 6.5 : 4.5 });
  if (label) pfT(g, lx === undefined ? x + 9 : lx, ly === undefined ? y + 3 : ly, label, anchor);
  return g;
}
function pfFrame(w, h, label) { return sv('svg', { viewBox: '0 0 ' + w + ' ' + h, class: 'pf-svg', role: 'img', 'aria-label': label }); }

/* -------------------------------------------------------------------- the three veins: neck, clavicle, groin.
   Each is the patient's right side seen from the front, so the midline is at the right edge of the drawing.
   A drawing carries its one-line caption as svg.__cap; the approach widget prints it underneath as text. */
function pfNeck(svg, left) {
  pfEl(svg, 'path', { d: 'M30 198 C 110 192 200 188 290 180', class: 'pf-bone thick' });                            // clavicle
  pfEl(svg, 'path', { d: 'M92 30 L204 118 L270 176 M204 118 L196 186', class: 'pf-muscle' });                       // sternocleidomastoid and its two heads
  pfEl(svg, 'path', { d: 'M232 44 C 232 100 236 150 244 192', class: 'pf-art' });
  pfEl(svg, 'path', { d: 'M202 44 C 202 100 204 150 210 194', class: 'pf-vein' });
  pfEl(svg, 'circle', { cx: 302, cy: 180, r: 3.5, class: 'pf-mark' });
  pfT(svg, 84, 24, 'mastoid', 'middle'); pfT(svg, 128, 92, 'sternocleidomastoid', 'end'); pfT(svg, 242, 60, 'carotid artery'); pfT(svg, 192, 60, 'internal jugular vein', 'end');
  pfT(svg, 40, 216, 'clavicle'); pfT(svg, 334, 200, 'sternal notch', 'end'); pfT(svg, 334, 150, 'sternal head', 'end'); pfT(svg, 186, 166, 'clavicular head', 'end');
  pfEl(svg, 'line', { x1: 150, y1: 122, x2: 196, y2: 119, class: 'pf-lead' }); pfT(svg, 146, 125, 'apex of the triangle', 'end', 'pf-c');
  pfNeedle(svg, 213, 74, 200, 148, true, 205.3, 118);
  svg.__cap = left ? 'The left side is the mirror image, with a longer and more curved path to the heart and the thoracic duct nearby.' : 'Enter at the apex of the triangle, 30–45° to the skin, aiming at the nipple on the same side. The carotid is medial.';
}
function pfClav(svg) {
  pfEl(svg, 'path', { d: 'M150 150 C 190 176 250 176 300 150', class: 'pf-lig' }); pfT(svg, 232, 190, 'pleura', 'middle');
  pfEl(svg, 'path', { d: 'M300 128 C 262 122 232 132 214 152', class: 'pf-bone' });                                 // first rib
  pfEl(svg, 'path', { d: 'M30 150 C 90 150 150 128 200 118 C 240 110 270 112 304 116', class: 'pf-art dim' });
  pfEl(svg, 'path', { d: 'M30 170 C 96 166 156 140 204 126 C 244 116 272 118 304 124', class: 'pf-vein' });
  pfEl(svg, 'path', { d: 'M20 84 C 70 76 110 104 160 98 C 210 92 250 86 300 100', class: 'pf-bone thick' });        // clavicle
  pfEl(svg, 'line', { x1: 113, y1: 80, x2: 113, y2: 114, class: 'pf-tick' }); pfEl(svg, 'line', { x1: 207, y1: 78, x2: 207, y2: 108, class: 'pf-tick' });
  pfEl(svg, 'circle', { cx: 316, cy: 96, r: 3.5, class: 'pf-mark' });
  pfT(svg, 66, 62, 'lateral third', 'middle'); pfT(svg, 160, 62, 'middle third', 'middle'); pfT(svg, 254, 62, 'medial third', 'middle'); pfT(svg, 24, 108, 'clavicle'); pfT(svg, 334, 84, 'sternal notch', 'end');
  pfT(svg, 34, 190, 'subclavian vein'); pfT(svg, 34, 140, 'artery, behind'); pfT(svg, 306, 146, 'first rib', 'end');
  pfNeedle(svg, 140, 172, 262, 122, true, 190, 152);
  svg.__cap = 'Enter 1–2 cm below the clavicle where its medial and middle thirds meet. Aim at the sternal notch with the needle almost flat.';
}
function pfGroin(svg, artery) {
  pfEl(svg, 'line', { x1: 44, y1: 52, x2: 296, y2: 132, class: 'pf-lig' });
  pfEl(svg, 'line', { x1: 110, y1: 36, x2: 110, y2: 198, class: 'pf-nerve' });
  pfEl(svg, 'line', { x1: 140, y1: 36, x2: 140, y2: 198, class: 'pf-art' });
  pfEl(svg, 'line', { x1: 170, y1: 36, x2: 170, y2: 198, class: 'pf-vein' });
  pfEl(svg, 'circle', { cx: 44, cy: 52, r: 4, class: 'pf-mark' }); pfEl(svg, 'circle', { cx: 296, cy: 132, r: 4, class: 'pf-mark' });
  pfT(svg, 110, 214, 'nerve', 'middle', 'pf-k n'); pfT(svg, 140, 214, 'artery', 'middle', 'pf-k a'); pfT(svg, 170, 214, 'vein', 'middle', 'pf-k v');
  pfT(svg, 8, 40, 'iliac spine (ASIS)'); pfT(svg, 334, 152, 'pubic tubercle', 'end'); pfT(svg, 236, 100, 'inguinal ligament', 'start'); pfT(svg, 334, 24, 'midline →', 'end');
  const x = artery ? 140 : 170, top = 52 + (x - 44) * 80 / 252; pfNeedle(svg, x, top + 80, x, top + 12, true, x, top + 26);
  pfT(svg, 184, top + 50, '1–2 cm below', 'start', 'pf-c'); pfT(svg, 184, top + 62, 'the ligament', 'start', 'pf-c');
  svg.__cap = artery ? 'Feel the pulse midway along the ligament and puncture below it, over the femoral head, never above the ligament.' : 'From the side inwards: nerve, artery, vein. The vein lies a finger’s breadth inside the pulse.';
}
function pfVeins(sel) {
  const which = sel === 'sc' || sel === 'lsc' ? 'clavicle' : sel === 'fem' ? 'groin' : 'neck';
  const svg = pfFrame(340, 230, which === 'neck' ? 'Landmarks for the internal jugular vein in the neck' : which === 'clavicle' ? 'Landmarks for the subclavian vein below the clavicle' : 'Landmarks for the femoral vein in the groin');
  svg.setAttribute('data-pf-panel', which);
  if (which === 'neck') pfNeck(svg, sel === 'lij'); else if (which === 'clavicle') pfClav(svg); else pfGroin(svg, false);
  return svg;
}

/* -------------------------------------------------------------------- the wrist (right hand, palm up, fingers to the right) */
function pfWrist(sel) {
  if (sel === 'femoral') { const g = pfFrame(340, 230, 'The femoral artery below the inguinal ligament'); g.setAttribute('data-pf-panel', 'groin'); pfGroin(g, true); return g; }
  if (sel !== 'radial') return null;
  const svg = pfFrame(340, 230, 'The radial artery at the wrist'); svg.setAttribute('data-pf-panel', 'wrist');
  pfEl(svg, 'path', { d: 'M8 62 L226 56 C 250 44 268 30 282 22 C 292 18 298 28 290 38 C 280 50 268 62 262 74 L262 82 C 290 78 318 84 330 104 C 338 124 330 150 312 164 C 290 176 250 172 226 172 L8 164 Z', class: 'pf-skin' });
  pfEl(svg, 'line', { x1: 226, y1: 60, x2: 226, y2: 170, class: 'pf-lig' });
  pfEl(svg, 'path', { d: 'M12 86 L226 82 C 244 80 256 70 264 58', class: 'pf-art' });
  pfEl(svg, 'path', { d: 'M12 146 L226 150 C 262 152 290 140 296 122 C 298 104 282 94 262 82', class: 'pf-art dim' });
  pfEl(svg, 'path', { d: 'M12 102 L236 100', class: 'pf-tendon' });
  pfEl(svg, 'circle', { cx: 214, cy: 64, r: 4, class: 'pf-mark' });
  pfT(svg, 16, 78, 'radial artery'); pfT(svg, 16, 116, 'flexor carpi radialis tendon'); pfT(svg, 16, 140, 'ulnar artery'); pfT(svg, 206, 48, 'radial styloid', 'end'); pfT(svg, 226, 188, 'wrist crease', 'middle'); pfT(svg, 286, 132, 'palmar arch', 'end');
  pfNeedle(svg, 246, 62, 200, 82, true, 200, 83);
  svg.__cap = 'One to two centimetres above the wrist crease, between the radial styloid and the tendon, at 30–45° and then flatter.';
  return svg;
}

/* -------------------------------------------------------------------- the lumbar spine from the side (back to the left) */
function pfSpine(sel) {
  const svg = pfFrame(340, 230, 'The lumbar spine from the side, with the needle at L3–4'); svg.setAttribute('data-pf-panel', 'spine');
  pfEl(svg, 'rect', { x: 186, y: 6, width: 18, height: 196, rx: 6, class: 'pf-fluid' });                // the dural sac
  pfEl(svg, 'path', { d: 'M192 6 L192 30 L195 46 L198 30 L198 6 Z', class: 'pf-cordf' });
  ['L2', 'L3', 'L4', 'L5'].forEach((n, i) => { const y = 20 + i * 34;
    pfEl(svg, 'rect', { x: 210, y: y, width: 52, height: 26, rx: 5, class: 'pf-bonef' }); pfT(svg, 236, y + 12, n, 'middle', 'pf-k');
    pfEl(svg, 'polygon', { points: [184, y + 4, 184, y + 18, 128, y + 28, 122, y + 18].join(' '), class: 'pf-bonef' }); });
  pfEl(svg, 'path', { d: 'M210 156 L262 160 L256 204 L214 196 Z', class: 'pf-bonef' }); pfT(svg, 236, 184, 'S1', 'middle', 'pf-k');
  pfEl(svg, 'line', { x1: 92, y1: 6, x2: 92, y2: 214, class: 'pf-skinl' }); pfT(svg, 86, 16, 'skin', 'end');
  pfEl(svg, 'line', { x1: 118, y1: 30, x2: 118, y2: 150, class: 'pf-ligl' }); pfEl(svg, 'line', { x1: 185, y1: 20, x2: 185, y2: 152, class: 'pf-flav' });
  pfEl(svg, 'line', { x1: 100, y1: 109, x2: 274, y2: 109, class: 'pf-lig' }); pfT(svg, 278, 106, 'top of the'); pfT(svg, 278, 117, 'iliac crests');
  pfT(svg, 208, 14, 'cord ends at L1–2', 'start'); pfT(svg, 118, 166, 'ligaments', 'middle'); pfT(svg, 180, 180, 'ligamentum flavum,', 'middle'); pfT(svg, 180, 191, 'then dura', 'middle');
  const para = sel === 'para';
  pfNeedle(svg, 30, para ? 122 : 106, 195, para ? 82 : 86, true, 92, para ? 107 : 98.5);
  pfT(svg, 84, 88, 'L3–4', 'end', 'pf-c');
  pfEl(svg, 'circle', { cx: 92, cy: 134, r: 4, class: 'pf-alt' }); pfT(svg, 84, 138, 'L4–5', 'end');
  if (sel === 'us') { pfEl(svg, 'rect', { x: 64, y: 42, width: 24, height: 34, rx: 5, class: 'pf-probe' }); pfT(svg, 58, 60, 'probe', 'end'); pfEl(svg, 'path', { d: 'M92 210 L186 210 M92 204 L92 216 M186 204 L186 216', class: 'pf-tick' }); pfT(svg, 139, 224, 'depth, measured before the needle', 'middle', 'pf-c'); }
  svg.__cap = para ? 'Paramedian: enter a centimetre beside the midline and aim slightly inwards and upwards, missing the midline ligaments.' : sel === 'us' ? 'Ultrasound marks the midline and the space, and measures the depth to the dura before you start.' : sel === 'fluoro' ? 'Under fluoroscopy the same space is found by image, with the patient prone.' : 'In the midline between two spinous processes, aiming at the umbilicus. A line across the iliac crests marks L4.';
  return svg;
}

/* -------------------------------------------------------------------- the pleura: the rib and its bundle, and the side of the chest */
function pfPleura(sel, id) {
  const svg = pfFrame(340, 230, 'A needle over the top of the rib, and where on the chest to enter'); svg.setAttribute('data-pf-panel', 'pleura');
  const a = pfEl(svg, 'g', {}); pfT(a, 76, 14, 'Chest wall, in section', 'middle', 'pf-h');
  pfEl(a, 'rect', { x: 106, y: 24, width: 40, height: 186, class: 'pf-fluid' }); pfEl(a, 'line', { x1: 106, y1: 24, x2: 106, y2: 210, class: 'pf-flav' }); pfEl(a, 'line', { x1: 26, y1: 24, x2: 26, y2: 210, class: 'pf-skinl' });
  [66, 152].forEach(y => { pfEl(a, 'ellipse', { cx: 68, cy: y, rx: 15, ry: 22, class: 'pf-bonef' }); pfT(a, 68, y + 3, 'rib', 'middle', 'pf-k');
    [['v', 60, 26, 'V'], ['a', 68, 29, 'A'], ['n', 76, 31, 'N']].forEach(d => { pfEl(a, 'circle', { cx: d[1], cy: y + d[2], r: 3.4, class: 'pf-dot ' + d[0] }); pfT(a, d[1] + (d[0] === 'v' ? -2 : d[0] === 'n' ? 2 : 0), y + 44, d[3], 'middle', 'pf-k ' + d[0]); }); });
  pfT(a, 126, 40, 'fluid', 'middle'); pfT(a, 30, 224, 'skin'); pfT(a, 102, 224, 'pleura', 'end');
  pfNeedle(a, 4, 126, 120, 126, true, 26, 126);
  pfEl(svg, 'line', { x1: 158, y1: 10, x2: 158, y2: 220, class: 'pf-div' });
  const b = pfEl(svg, 'g', {}); pfT(b, 252, 14, 'Right side of the chest', 'middle', 'pf-h');
  pfEl(b, 'path', { d: 'M196 36 C 186 80 184 140 192 206 M312 36 C 322 90 322 150 314 206', class: 'pf-skinl' });
  [70, 96, 122, 148, 174].forEach(y => pfEl(b, 'path', { d: 'M190 ' + y + ' C 230 ' + (y + 14) + ' 280 ' + (y + 14) + ' 318 ' + (y - 2), class: 'pf-ribl' }));
  pfEl(b, 'polygon', { points: '252,42 212,120 292,120', class: 'pf-safe' }); pfEl(b, 'line', { x1: 252, y1: 124, x2: 252, y2: 204, class: 'pf-lig' });
  pfT(b, 178, 30, 'front', 'start'); pfT(b, 334, 30, 'back', 'end'); pfT(b, 252, 218, 'mid-axillary line', 'middle'); pfT(b, 252, 76, 'triangle', 'middle'); pfT(b, 252, 87, 'of safety', 'middle');
  const tri = ['seldinger', 'blunt', 'finger', 'needlelat', 'ipc', 'talc'].indexOf(sel) >= 0, ant = sel === 'needleant', post = ['usmark', 'usreal', 'landmark'].indexOf(sel) >= 0, sup = sel === 'supine';
  if (id === 'proc_thora') { pfSpot(b, 300, 160, post, 'posterior, sitting', 294, 184, 'end'); pfSpot(b, 266, 140, sup, 'lateral, supine', 258, 143, 'end'); }
  else { pfSpot(b, 242, 108, tri, '4th–5th space', 251, 111, 'start'); if (id === 'proc_decomp') pfSpot(b, 200, 60, ant, '2nd space', 208, 58, 'start'); }
  svg.__cap = 'The vein, artery and nerve run under each rib, so the needle goes over the top of the rib below. ' + (ant ? 'In front: the second space in the mid-clavicular line, which fails in thick chest walls.' : post ? 'Sitting: a space or two below the top of the fluid on ultrasound, well out from the spine and not below the ninth rib.' : sup ? 'Supine: the mid to posterior axillary line, with the pocket chosen by ultrasound.' : 'The fourth or fifth space just in front of the mid-axillary line, inside the triangle of safety.');
  return svg;
}

/* -------------------------------------------------------------------- the abdomen from the front */
function pfAbdomen(sel) {
  const svg = pfFrame(340, 230, 'Sites for paracentesis on the abdomen'); svg.setAttribute('data-pf-panel', 'abdomen');
  pfEl(svg, 'path', { d: 'M70 20 C 110 44 150 50 170 36 C 190 50 230 44 270 20 C 284 80 286 150 262 204 L78 204 C 54 150 56 80 70 20 Z', class: 'pf-skin' });
  pfEl(svg, 'path', { d: 'M142 46 L140 202 M198 46 L200 202', class: 'pf-muscle' }); pfEl(svg, 'path', { d: 'M152 202 C 150 170 150 140 152 116 M188 202 C 190 170 190 140 188 116', class: 'pf-art' });
  pfEl(svg, 'path', { d: 'M78 34 C 110 60 150 62 168 52 L160 78 C 120 86 90 76 74 60 Z', class: 'pf-organ' }); pfEl(svg, 'path', { d: 'M266 40 C 250 60 236 70 224 70 C 240 86 262 84 270 66 Z', class: 'pf-organ' });
  pfEl(svg, 'ellipse', { cx: 170, cy: 190, rx: 16, ry: 10, class: 'pf-organ dash' });
  pfEl(svg, 'circle', { cx: 170, cy: 110, r: 3.5, class: 'pf-mark' }); pfEl(svg, 'circle', { cx: 92, cy: 166, r: 4, class: 'pf-mark' }); pfEl(svg, 'circle', { cx: 248, cy: 166, r: 4, class: 'pf-mark' });
  pfT(svg, 170, 102, 'umbilicus', 'middle'); pfT(svg, 92, 182, 'ASIS', 'middle'); pfT(svg, 248, 182, 'ASIS', 'middle'); pfT(svg, 112, 62, 'liver', 'middle', 'pf-k'); pfT(svg, 250, 62, 'spleen', 'middle', 'pf-k'); pfT(svg, 170, 193, 'bladder', 'middle', 'pf-k');
  pfT(svg, 170, 86, 'rectus', 'middle'); pfEl(svg, 'path', { d: 'M150 212 L152 204 M190 212 L188 204', class: 'pf-lead' }); pfT(svg, 170, 222, 'inferior epigastric arteries, inside the rectus', 'middle');
  pfT(svg, 8, 16, 'patient’s right', 'start'); pfT(svg, 332, 16, 'patient’s left', 'end');
  const llq = sel === 'llq' || sel === 'us';
  pfSpot(svg, 232, 144, llq, 'left lower quadrant', 240, 138, 'start'); pfSpot(svg, 108, 144, sel === 'rlq', 'right lower quadrant', 100, 138, 'end'); pfSpot(svg, 170, 128, sel === 'midline', 'midline', 178, 132, 'start');
  if (sel === 'us') pfEl(svg, 'rect', { x: 218, y: 152, width: 28, height: 16, rx: 5, class: 'pf-probe' });
  svg.__cap = sel === 'midline' ? 'Two centimetres below the umbilicus, through the linea alba, with the bladder empty.' : sel === 'us' ? 'With ultrasound: the deepest pocket with no bowel in the path and no vessel in the wall.' : 'Three centimetres up and three centimetres in from the iliac spine, outside the rectus and so outside the artery.';
  return svg;
}

/* -------------------------------------------------------------------- the front of the neck */
function pfLarynx(sel) {
  const svg = pfFrame(340, 230, 'The front of the neck: thyroid cartilage, cricothyroid membrane, cricoid and tracheal rings'); svg.setAttribute('data-pf-panel', 'larynx');
  pfEl(svg, 'rect', { x: 140, y: 16, width: 60, height: 8, rx: 4, class: 'pf-bonef' });
  pfEl(svg, 'path', { d: 'M132 34 L162 34 L170 46 L178 34 L208 34 L204 90 L136 90 Z', class: 'pf-cart' });
  pfEl(svg, 'rect', { x: 142, y: 90, width: 56, height: 13, class: 'pf-memb' });
  pfEl(svg, 'rect', { x: 138, y: 103, width: 64, height: 15, rx: 6, class: 'pf-cart' });
  [0, 1, 2, 3].forEach(i => pfEl(svg, 'rect', { x: 142, y: 126 + i * 18, width: 56, height: 10, rx: 5, class: 'pf-cart ring' }));
  pfEl(svg, 'ellipse', { cx: 170, cy: 158, rx: 40, ry: 12, class: 'pf-organ', opacity: 0.7 });
  pfEl(svg, 'path', { d: 'M120 216 C 150 208 190 208 220 216', class: 'pf-bone' });
  [['hyoid', 20], ['thyroid cartilage', 62], ['cricothyroid membrane', 96.5], ['cricoid', 110.5], ['ring 1', 131], ['ring 2', 149], ['ring 3', 167], ['sternal notch', 213]].forEach(L => { pfT(svg, 110, L[1] + 3, L[0], 'end'); pfEl(svg, 'line', { x1: 114, y1: L[1], x2: 132, y2: L[1], class: 'pf-lead' }); });
  pfT(svg, 216, 174, 'thyroid isthmus', 'start');
  const cric = sel === 'cric' || sel === 'cricv';
  if (sel === 'cricv') pfEl(svg, 'line', { x1: 170, y1: 40, x2: 170, y2: 200, class: 'pf-cut' });
  pfSpot(svg, 170, 96.5, cric, cric ? 'stab here' : 'emergency airway', 216, 99.5, 'start');
  pfSpot(svg, 170, 140, !cric, 'tracheostomy', 216, 143, 'start');
  svg.__cap = sel === 'cricv' ? 'When the neck cannot be felt: a long vertical incision in the midline first, then find the membrane with a finger.' : sel === 'cric' ? 'A transverse stab through skin and cricothyroid membrane, between the thyroid cartilage and the cricoid.' : 'Tracheostomy: the midline between the first and second or second and third rings, never through the cricoid or the first ring. The thyroid isthmus lies over rings two to four.';
  return svg;
}

/* -------------------------------------------------------------------- the front of the chest for the pericardium */
function pfHeart(sel) {
  const svg = pfFrame(340, 230, 'Approaches to the pericardium: apical, subxiphoid and parasternal'); svg.setAttribute('data-pf-panel', 'heart');
  pfEl(svg, 'path', { d: 'M140 62 C 160 34 232 44 256 104 C 264 142 220 170 180 158 C 150 150 130 108 140 62 Z', class: 'pf-fluid' });
  pfEl(svg, 'path', { d: 'M152 72 C 168 52 222 60 240 106 C 246 134 214 154 184 146 C 162 140 146 106 152 72 Z', class: 'pf-heart' });
  pfEl(svg, 'rect', { x: 158, y: 14, width: 22, height: 134, rx: 8, class: 'pf-bonef' }); pfEl(svg, 'polygon', { points: '160,148 178,148 169,170', class: 'pf-bonef' });
  pfEl(svg, 'path', { d: 'M176 154 C 210 172 250 190 284 214 M162 154 C 128 172 88 190 54 214', class: 'pf-bone' });
  [52, 78, 104, 130].forEach(y => pfEl(svg, 'path', { d: 'M180 ' + y + ' C 220 ' + (y - 6) + ' 262 ' + (y + 6) + ' 290 ' + (y + 26), class: 'pf-ribl', opacity: 0.55 }));
  pfEl(svg, 'line', { x1: 194, y1: 20, x2: 194, y2: 146, class: 'pf-art dash' });
  pfT(svg, 150, 30, 'sternum', 'end'); pfT(svg, 150, 164, 'xiphoid', 'end'); pfT(svg, 200, 28, 'internal mammary artery', 'start'); pfT(svg, 268, 92, 'effusion', 'start'); pfT(svg, 8, 16, 'patient’s right', 'start'); pfT(svg, 332, 16, 'patient’s left', 'end'); pfT(svg, 110, 204, 'costal margin', 'end');
  pfNeedle(svg, 180, 206, 198, 150, sel === 'sub', 185.1, 190); pfT(svg, 196, 212, 'subxiphoid', 'start', sel === 'sub' ? 'pf-c' : 'pf-t');
  pfNeedle(svg, 296, 168, 244, 130, sel === 'apical', 268, 147.5); pfT(svg, 300, 180, 'apical', 'start', sel === 'apical' ? 'pf-c' : 'pf-t');
  pfSpot(svg, 186, 118, sel === 'para', 'parasternal', 150, 121, 'end');
  svg.__cap = sel === 'sub' ? 'Subxiphoid: between the xiphoid and the left costal margin, 30–45° to the skin, towards the left shoulder.' : sel === 'apical' ? 'Apical: over the top of the rib at the point echo shows the fluid closest, towards the right shoulder.' : 'Parasternal: the fifth space hard against the sternum, inside the internal mammary artery.';
  return svg;
}
function procFigure(fig, sel, id) {
  if (fig === 'cvc') return pfVeins(sel);
  if (fig === 'wrist') return pfWrist(sel);
  if (fig === 'lp') return pfSpine(sel);
  if (fig === 'pleura') return pfPleura(sel, id);
  if (fig === 'para') return pfAbdomen(sel);
  if (fig === 'neck') return pfLarynx(sel);
  if (fig === 'peri') return pfHeart(sel);
  return null;
}

/* -------------------------------------------------------------------- at a glance */
function procGlanceFig(id) {
  const r = PK.P[id], list = (a, cls) => h('ul', { class: cls || '' }, a.map(x => h('li', { text: x })));
  return h('figure', { class: 'an-fig pr-fig', 'data-pr-glance': id }, [
    h('div', { class: 'pr-two' }, [
      h('section', { class: 'pr-card ind' }, [h('h4', { text: 'Indications' }), list(r.ind)]),
      h('section', { class: 'pr-card con' }, [h('h4', { text: 'Contraindications' }),
        r.contra.abs.length ? h('h5', { text: 'Do not' }) : null, r.contra.abs.length ? list(r.contra.abs, 'pr-abs') : null,
        r.contra.rel.length ? h('h5', { text: 'Think twice' }) : null, r.contra.rel.length ? list(r.contra.rel, 'pr-rel') : null])]),
    r.nums && r.nums.length ? h('div', { class: 'pr-nums', 'data-pr-nums': String(r.nums.length) }, r.nums.map(x => h('span', { class: 'pr-num' }, [h('i', { text: x[0] }), h('b', { text: x[1] })]))) : null]);
}

/* -------------------------------------------------------------------- the approaches */
function procApFig(id) {
  const r = PK.P[id]; if (!PRS.ap[id]) PRS.ap[id] = r.aps[0].id;
  const pic = h('div', { class: 'pr-pic', 'data-pr-pic': r.fig || '' }), out = h('div', { class: 'pr-ap-out', 'data-pr-ap-out': '1', 'aria-live': 'polite' }), two = h('div', { class: 'pr-two' }, [pic, out]);
  const sub = (title, a, cls) => (a && a.length ? h('div', { class: 'pr-sub ' + (cls || '') }, [h('h5', { text: title }), h('ul', {}, a.map(x => h('li', { text: x })))]) : null);
  const draw = () => {
    const a = r.aps.filter(x => x.id === PRS.ap[id])[0] || r.aps[0];
    pic.textContent = ''; const f = r.fig ? procFigure(r.fig, a.id, id) : null;
    if (f) { pic.appendChild(f); if (f.__cap) pic.appendChild(h('p', { class: 'pr-cap', 'data-pr-cap': '1', text: f.__cap })); }
    pic.hidden = !f; two.classList.toggle('one', !f); out.setAttribute('data-pr-ap-on', a.id);
    evFill(out, [h('h4', { text: a.name }), a.where ? h('p', { class: 'pr-where', text: a.where }) : null, sub('Landmarks', a.marks), sub('Technique', a.how),
      h('div', { class: 'pr-pc' }, [sub('For', a.good, 'good'), sub('Against', a.bad, 'bad')]),
      a.steps ? h('div', { class: 'pr-sub' }, [h('h5', { text: 'In order' }), h('ol', {}, a.steps.map(x => h('li', { text: x })))]) : null]);
  };
  const seg = h('div', { class: 'seg pr-seg', role: 'radiogroup', 'aria-label': r.apLabel || 'Approach' }, r.aps.map(a => h('button', { type: 'button', class: 'ch', role: 'radio', 'aria-checked': String(a.id === PRS.ap[id]), 'data-pr-ap-btn': a.id, text: a.name,
    onclick: (e) => { PRS.ap[id] = a.id; e.currentTarget.parentNode.querySelectorAll('.ch').forEach(b => b.setAttribute('aria-checked', String(b === e.currentTarget))); draw(); } })));
  const cmp = PK.compare(id);
  draw();
  return h('figure', { class: 'an-fig pr-fig', 'data-pr-ap': id }, [seg, two,
    h('details', { class: 'pr-more', 'data-pr-cmp': id }, [h('summary', { text: 'All ' + r.aps.length + ' side by side' }), h('div', { class: 'pr-scroll' }, [eduTable(cmp)])])]);
}

/* -------------------------------------------------------------------- the checklist */
function procCheckFig(id) {
  const phases = PK.checklist(id), total = PK.countChecks(id), keys = []; phases.forEach(ph => ph.items.forEach(it => keys.push(it.key)));
  const count = h('b', { 'data-pr-done': '0' }), bar = h('i', {}), root = h('figure', { class: 'an-fig pr-fig pr-check', 'data-pr-check': id, 'data-pr-total': String(total) });
  const sync = () => { const n = keys.filter(k => PRS.ticks[k]).length; count.textContent = n + ' of ' + total; count.setAttribute('data-pr-done', String(n)); bar.style.width = (total ? n / total * 100 : 0).toFixed(1) + '%'; root.classList.toggle('done', n === total && total > 0);
    root.querySelectorAll('[data-pr-phase]').forEach(el => { const i = +el.getAttribute('data-pr-phase'), ph = phases[i], d = ph.items.filter(it => PRS.ticks[it.key]).length; el.classList.toggle('done', d === ph.items.length); const c = el.querySelector('.pr-phase-n'); if (c) c.textContent = d + '/' + ph.items.length; }); };
  const head = h('div', { class: 'pr-check-head' }, [h('span', { class: 'pr-check-n' }, [count, ' ticked']), h('span', { class: 'pr-bar' }, [bar]),
    h('button', { type: 'button', class: 'btn sm quiet', 'data-pr-reset': id, text: 'Clear', onclick: () => { keys.forEach(k => { delete PRS.ticks[k]; }); root.querySelectorAll('input[type=checkbox]').forEach(c => { c.checked = false; }); sync(); } })]);
  const sections = phases.map((ph, i) => h('section', { class: 'pr-phase', 'data-pr-phase': String(i) }, [h('h4', {}, [h('span', { text: ph.phase }), h('span', { class: 'pr-phase-n' })]),
    h('ul', {}, ph.items.map(it => { const cid = uid('pr'); return h('li', {}, [h('input', { type: 'checkbox', id: cid, checked: !!PRS.ticks[it.key], 'data-pr-item': it.key, onchange: (e) => { if (e.target.checked) PRS.ticks[it.key] = true; else delete PRS.ticks[it.key]; sync(); } }), h('label', { for: cid, text: it.text })]); }))]));
  evFill(root, [head].concat(sections, [h('figcaption', { class: 'fine', text: 'Ticks last until the app is closed. Nothing is stored or sent.' })]));
  sync();
  return root;
}

/* -------------------------------------------------------------------- the one-pager */
function procOneFig(id) {
  const r = PK.P[id], stage = h('div', { class: 'pr-one-stage' }), holder = h('div', { class: 'pr-one-hold' });
  /* the sheet lives in a shadow tree so that the page's own styles cannot reach it: what is previewed is what is saved.
     The markup is built from this app's own records, with every string escaped in proc.js. */
  const shade = holder.attachShadow ? holder.attachShadow({ mode: 'open' }) : holder;
  shade.innerHTML = '<style>' + PK.OP_CSS + '</style>' + PK.onePagerBody(id);
  stage.appendChild(holder);
  const fit = () => { const sheet = shade.querySelector('.op-sheet'); if (!sheet || !stage.clientWidth) return;
    let f = 12, n = 0; sheet.style.minHeight = '0'; sheet.style.fontSize = f + 'px';   // the same fit the saved sheet runs
    while (sheet.offsetHeight > 1046 && f > 6.2 && n < 80) { f -= 0.1; sheet.style.fontSize = f.toFixed(2) + 'px'; n++; } sheet.style.minHeight = '';
    const k = Math.min(1, stage.clientWidth / 816); holder.style.transform = 'scale(' + k.toFixed(4) + ')'; stage.style.height = Math.ceil(sheet.offsetHeight * k) + 'px'; stage.setAttribute('data-pr-k', k.toFixed(3)); stage.setAttribute('data-pr-h', String(sheet.offsetHeight)); };
  const prev = h('details', { class: 'pr-more pr-one-prev', 'data-pr-prev': id, open: PRS.open[id] ? '' : null, ontoggle: (e) => { PRS.open[id] = e.currentTarget.open; if (e.currentTarget.open) requestAnimationFrame(fit); } }, [h('summary', { text: 'Preview the sheet' }), stage]);
  if (PRS.open[id]) requestAnimationFrame(fit);
  window.addEventListener('resize', () => { if (stage.isConnected && prev.open) fit(); });
  return h('figure', { class: 'an-fig pr-fig', 'data-pr-one': id }, [
    h('div', { class: 'pr-one-bar' }, [
      h('button', { type: 'button', class: 'btn', 'data-pr-save': id, text: 'Save the one-pager', onclick: () => saveFile(PK.fileName(id), PK.onePager(id), 'text/html') }),
      h('span', { class: 'fine', text: r.title + ' on one letter-size page: indications, contraindications, the approaches, steps, checklist, monitoring, complications and numbers. It saves as a web page; open it and print, or save as PDF from the browser.' })]),
    prev]);
}

/* -------------------------------------------------------------------- the directory */
function procDirFig() {
  return h('figure', { class: 'an-fig pr-fig pr-dir', 'data-pr-dir': String(PK.count - 1) }, PK.groups.filter(g => g.ids.indexOf('proc_start') < 0).map(g => h('section', { class: 'pr-dir-g' }, [h('h4', { text: g.title }),
    h('div', { class: 'ix-list' }, g.ids.map(id => { const t = PK.P[id]; return h('button', { type: 'button', class: 'ix-row', 'data-pr-go': id, onclick: () => setMode('learn', { topic: id }) }, [h('span', { class: 'ix-tx' }, [h('span', { class: 'ix-t', text: t.title }), h('span', { class: 'ix-s', text: t.kicker })])]); }))])));
}

/* -------------------------------------------------------------------- lidocaine */
function procLidoFig() {
  const out = h('div', { class: 'pr-lido-out', 'data-pr-lido-out': '1', 'aria-live': 'polite' }), id = uid('pr');
  const names = ['1% plain', '2% plain', '1% with adrenaline', '2% with adrenaline'];
  const draw = () => {
    if (String(PRS.wt).trim() === '') { evFill(out, [h('p', { class: 'fine', text: 'Type a weight for the most you can give.' })]); return; }
    const rows = PK.lidoTable(PRS.wt);
    if (rows[0].error) { evFill(out, [h('p', { class: 'pr-err', 'data-pr-lido-err': '1', text: rows[0].error })]); return; }
    evFill(out, [h('div', { class: 'pr-lido-grid' }, rows.map((x, i) => h('div', { class: 'pr-lido', 'data-pr-lido': String(i), 'data-mg': x.mg.toFixed(0), 'data-ml': String(Math.floor(x.ml * 10 + 1e-9) / 10) }, [h('span', { text: names[i] }), h('b', { text: String(Math.floor(x.ml * 10 + 1e-9) / 10) + ' mL' }), h('i', { text: x.mg.toFixed(0) + ' mg' + (x.capped ? ' (the ceiling)' : '') })]))),
      h('p', { class: 'fine', text: 'US labelling: 4.5 mg/kg and never above 300 mg plain; 7 mg/kg and never above 500 mg with adrenaline. British pleural guidance uses a more cautious 3 mg/kg: ' + (3 * rows[0].wt).toFixed(0) + ' mg here. Use less in the frail, in liver failure and in heart failure.' })]);
  };
  draw();
  return h('figure', { class: 'an-fig pr-fig', 'data-pr-lido-fig': '1' }, [
    h('div', { class: 'pr-lido-in' }, [h('label', { for: id, text: 'Weight' }), h('input', { type: 'text', inputmode: 'decimal', id: id, value: PRS.wt, placeholder: '70', 'data-pr-wt': '1', autocomplete: 'off', oninput: (e) => { PRS.wt = e.target.value; draw(); } }), h('span', { text: 'kg' })]), out]);
}

function procWidget(kind) {
  if (typeof kind !== 'string' || kind.indexOf('proc') !== 0) return null;
  const i = kind.indexOf(':'), k = i < 0 ? kind : kind.slice(0, i), id = i < 0 ? '' : kind.slice(i + 1);
  if (k === 'procdir') return procDirFig();
  if (k === 'proclido') return procLidoFig();
  if (!PK.P[id]) return null;
  if (k === 'procglance') return procGlanceFig(id);
  if (k === 'procap') { const f = procApFig(id); f.id = 'term-ap-' + id; return f; }   // a hub page can land on the picker with a site chosen
  if (k === 'proccheck') return procCheckFig(id);
  if (k === 'procone') return procOneFig(id);
  return null;
}
