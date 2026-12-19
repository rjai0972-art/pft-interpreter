// v8.29 and v8.32 in the browser: the scope view over the real airway. The vessels behind the wall are the ones laid out
// on this airway (v8.29). Where a node lies against the wall the EBUS button lights; pressed, the node's ultrasound picture
// comes up over the view, and it goes down when the scope moves on (v8.32: the picture no longer sits in the view by itself).
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const path = require('path');
const FILE = process.env.PFT_URL || ('file://' + path.join(__dirname, '..', 'dist', 'PulmCritDaddy_standalone.html'));
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const page = await (await browser.newContext({ viewport: { width: 1000, height: 760 } })).newPage(); page.setDefaultTimeout(120000);
  const errs = []; page.on('pageerror', e => errs.push(String(e)));
  await page.goto(FILE); await page.waitForSelector('[data-home]');
  // the data: every vessel laid out, none through the airway's own path points
  const d = await page.evaluate(() => { const AN = window.PFT_ANAT, M = AN.MEDIASTINUM, R = AN.REAL; return { real: !!R, nv: M.vessels.length, laid: M.vessels.filter(v => R && R.vessels && R.vessels[v.id] && v.pts === R.vessels[v.id].p).length, aao: M.vessels.filter(v => v.id === 'aao')[0].r, drawn: M.DRAWN.vessels.filter(v => v.id === 'aao')[0].r, la: M.blobs[0].c.join(), nodes: M.nodes.length }; });
  ok(d.real && d.nv === 19 && d.laid === 19 && d.aao === 16.5 && d.drawn === 13 && d.nodes === 21, 'the 19 vessels of the mediastinum are the ones laid out on the real airway; the drawn ones are kept beside them');
  await page.evaluate(() => window.__pft.setMode('learn', { topic: 'tree' })); await page.waitForSelector('.an-tree'); await page.waitForSelector('[data-ebus-screen]', { state: 'attached' });
  // the page draws slowly here, so waits count the frames drawn, and the buttons are pressed from inside the page
  await page.evaluate(() => { window.__fr = 0; const t = () => { window.__fr++; requestAnimationFrame(t); }; requestAnimationFrame(t); });
  const frames = async (n) => { const f0 = await page.evaluate(() => window.__fr); await page.waitForFunction((a) => window.__fr >= a, f0 + (n || 2), { timeout: 90000 }); };
  const press = async (sel) => { await page.evaluate((s) => { const el = document.querySelector(s); el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window })); }, sel); await frames(2); };
  const st = () => page.evaluate(() => { const b = document.querySelector('[data-3d-ebus]'), sc = document.querySelector('[data-ebus-screen]'), a = window.__pft.t3Aim(); return { btn: b.textContent, dis: b.disabled, lit: b.classList.contains('lit'), pressed: b.getAttribute('aria-pressed'), near: a.ebusNear, up: sc.hidden ? null : sc.getAttribute('data-ebus-screen'), svg: !!sc.querySelector('svg.an-sono'), label: sc.textContent, inWrap: !!sc.closest('.an-3d-wrap.scope'), cards: document.querySelectorAll('.an-3d-wrap.scope [data-sono]').length, thumbs: document.querySelectorAll('.an-ebus-thumb').length, depth: parseFloat((/([\d.]+) cm into/.exec(document.querySelector('[data-3d-depth]').textContent) || [])[1]) }; });
  await press('[data-3d-restart]');
  const s0 = await st();
  ok(s0.dis && !s0.lit && s0.near === null && s0.up === null && s0.btn === 'EBUS' && s0.thumbs === 0, 'at the top of the trachea no node is in reach: the EBUS button is off and no ultrasound picture is in the view');
  // down the trachea: the button lights at the nodes and is off between them; the picture never comes up by itself
  const walk = []; let first = null;
  for (let i = 0; i < 19; i++) { await press('[data-3d-fwd]'); const s = await st(); walk.push(s); if (!first && s.lit) first = s; if (s.near === '7') break; }
  const seen = [...new Set(walk.filter(s => s.near).map(s => s.near))], off = walk.filter(s => !s.near).length;
  ok(first && walk.every(s => s.up === null && (s.lit === !!s.near) && (s.dis === !s.near)), 'on the way down the button lights where a node lies against the wall, and no picture comes up unasked');
  ok(seen.length >= 4 && seen.every(k => ['2R', '2L', '3p', '4R', '4L', '7', '10R', '10L'].indexOf(k) >= 0) && off >= 3, 'it answers for the nodes passed, one at a time, and is off between them (' + walk.map(s => s.near || '·').join(' ') + ')');
  const s1 = await st();
  ok(s1.near === '7' && s1.lit, 'at the carina it is lit for the subcarinal node');
  // pressed: the ultrasound picture comes up
  await press('[data-3d-ebus]');
  const s2 = await st();
  ok(s2.up === '7' && s2.svg && s2.inWrap && /EBUS · station 7/.test(s2.label) && s2.cards === 0, 'pressed, the ultrasound picture of that node comes up inside the scope view, named');
  ok(s2.btn === 'Hide EBUS' && s2.pressed === 'true' && !s2.lit && !s2.dis, 'and the button now takes it down again');
  const box = await page.locator('[data-ebus-screen]').boundingBox(), wrap = await page.locator('.an-3d-wrap.scope').boundingBox();
  ok(box && wrap && box.x >= wrap.x - 1 && box.x + box.width <= wrap.x + wrap.width + 1 && box.y >= wrap.y - 1 && box.y + box.height <= wrap.y + wrap.height + 1 && box.width <= wrap.width * 0.5 && box.y + box.height / 2 > wrap.y + wrap.height / 2, 'the picture stays inside the view, in a lower corner, and takes at most half its width');
  await press('[data-ebus-card]'); await page.waitForSelector('[data-ebus-pop]');
  const card = await page.locator('[data-ebus-pop]').getAttribute('data-ebus-pop');
  ok(card === '7', 'a tap on the picture opens that station\'s EBUS card (' + card + ')');
  await press('[data-pop-close]');
  await press('[data-3d-ebus]'); const s3 = await st();
  ok(s3.up === null && s3.btn === 'EBUS' && s3.lit && s3.pressed === 'false', 'pressed again, the picture goes down and the button is lit as before');
  await press('[data-3d-ebus]'); await press('[data-ebus-hide]'); const s4 = await st();
  ok(s4.up === null && s4.lit, 'the ✕ on the picture takes it down too');
  // it goes down by itself when the scope has moved on from the node
  await press('[data-3d-ebus]'); ok((await st()).up === '7', 'up again at the carina');
  let gone = null; for (let i = 0; i < 12 && !gone; i++) { await press('[data-3d-back]'); const s = await st(); if (s.up === null) gone = s; }
  ok(gone && gone.near !== '7' && gone.pressed === 'false' && gone.btn === 'EBUS', 'withdrawn from the node, the picture goes down by itself (' + (gone ? gone.depth + ' cm, ' + (gone.near || 'no node') : 'still up') + ')');
  // not tied to the overlay: with the patches hidden the button still finds the node
  for (let i = 0; i < 12 && (await st()).near !== '7'; i++) await press('[data-3d-fwd]');
  await press('[data-3d-overlay]'); const s5 = await st();
  ok(!(await page.locator('[data-3d-overlay]').isChecked()) && s5.near === '7' && s5.lit && s5.up === null, 'with the overlay off the button still lights at the node');
  await press('[data-3d-ebus]'); ok((await st()).up === '7', 'and still brings its picture up');
  await press('[data-3d-ebus]'); await press('[data-3d-overlay]');
  // into the right main bronchus: a node of that wall
  await press('.an-scope [data-open="rmb"]'); await page.waitForSelector('.an-tree[data-at="rmb"]'); await frames(2);
  let r = null; for (let i = 0; i < 6 && !r; i++) { const s = await st(); if (s.near) r = s; else await press('[data-3d-fwd]'); }
  ok(r && ['11Rs', '10R', '7', '12R', '4R'].indexOf(r.near) >= 0 && r.up === null, 'in the right main bronchus the button answers for a node of that wall (' + (r ? r.near : 'none') + ')');
  await press('[data-3d-ebus]'); const s6 = await st();
  ok(r && s6.up === r.near && s6.svg, 'and brings up that node\'s picture');
  // the mediastinum view draws the laid-out vessels
  await press('[data-3d-mode="med"]'); await frames(2);
  ok(await page.locator('[data-3d-mode="med"]').getAttribute('aria-checked') === 'true', 'the mediastinum view opens over the laid-out vessels');
  ok(errs.length === 0, 'no page errors: ' + errs.slice(0, 2).join(' | '));
  console.log('e2e30: ' + pass + ' passed, ' + fail + ' failed');
  await browser.close(); process.exit(fail ? 1 : 0);
})();
