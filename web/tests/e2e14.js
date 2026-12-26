// v8.11: floating the Swan in three dimensions, in the browser — where the page lives, the two views and the swap between
// them, the call-outs, a whole float by hand with every rule of it, the balloon and the wedge, the other access sites, the
// patient behind the trace, the keyboard, the automatic float, the page without WebGL, phone width. Only failures print.
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const path = require('path');
const FILE = 'file://' + path.resolve(__dirname, '..', 'dist', 'PulmCritDaddy_standalone.html');
let fails = 0, passes = 0;
const ok = (c, m) => { if (c) passes++; else { fails++; console.log('FAIL:', m); } };
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const ctx = await browser.newContext({ viewport: { width: 1380, height: 1000 } });
  const page = await ctx.newPage();
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  const txt = async (sel) => page.$eval(sel, e => e.textContent);
  const count = (sel) => page.locator(sel).count();
  const A = (name) => page.getAttribute('[data-sw]', 'data-sw-' + name);
  const depth = async () => Number(await A('depth'));
  const slide = async (sel, v) => { await page.locator(sel).evaluate((el, val) => { el.value = String(val); el.dispatchEvent(new Event('input', { bubbles: true })); }, v); await page.waitForTimeout(60); };
  const flags = () => page.$$eval('[data-sw-flag]', a => a.map(e => e.className + ':' + e.getAttribute('data-sw-flag')).join());
  const msg = async () => (await page.locator('[data-sw-msg]').isHidden()) ? '' : await txt('[data-sw-msg]');
  const snap = () => page.evaluate(() => window.__swan.snap());
  const st = () => page.evaluate(() => { const s = window.__swan.state; return { th: s.orbit.th, ph: s.orbit.ph, d: s.orbit.d, yaw: s.look.yaw, view: s.view, layers: Object.assign({}, s.layers) }; });
  await page.goto(FILE); await page.waitForSelector('[data-home]');
  const keys0 = await page.evaluate(() => { try { return Object.keys(localStorage); } catch (e) { return []; } });

  // ================================================================ where it lives
  const labN = await page.evaluate(() => { window.__pft.setMode('labs'); const n = document.querySelectorAll('[data-lib-row="lab:hemo_float"]').length; window.__pft.setMode('home'); return n; }); await page.evaluate(() => window.__pft.setMode('side', { side: 'cc' })); await page.waitForSelector('.side[data-side="cc"]'); 
  ok(await count('[data-home-tile="hemo"] [data-home-link="hemo_float"]') === 1 && (await txt('[data-home-link="hemo_float"]')) === 'Float the Swan in 3D' && labN === 1, 'the haemodynamics tile on the critical care side and the labs list at home both lead to the float');
  await page.evaluate(() => window.__pft.setMode('home')); await page.waitForSelector('[data-home]'); 
  await page.evaluate(() => window.__pft.setMode('labs')); await page.click('[data-lib-row="lab:hemo_float"]'); await page.waitForSelector('[data-sw]'); await page.waitForTimeout(500);
  ok(await page.getAttribute('.learn-body', 'data-topic') === 'hemo_float' && await page.locator('#learn-cat').inputValue() === 'hemo' && await count('.ln-btn[data-topic]') === 13 && await page.$$eval('.ln-btn[data-topic]', a => a.map(x => x.getAttribute('data-topic')).indexOf('hemo_float') === a.map(x => x.getAttribute('data-topic')).indexOf('hemo_swan') + 1), 'it opens in the haemodynamics area, thirteen pages now, straight after the catheter page');
  ok(/Floating the Swan in three dimensions/.test(await txt('.learn-body')) && await count('.learn-body > details.edu-fold') === 3 && await count('.learn-body > details.edu-fold[open]') === 0 && await count('[data-go-topic="hemo_swan"]') === 1 && await count('[data-go-topic="ln_pa_patterns"]') === 1 && await count('[data-go-topic="hemo_lab"]') === 1, 'a short lead, the model, three folds, three ways on');

  // ================================================================ the picture
  let s0 = await snap();
  ok(await count('canvas.sw-canvas') === 1 && await A('zone') === 'sub' && await A('pos') === 'ra' && await depth() === 0 && await A('ml') === '0' && await page.getAttribute('[data-sw]', 'data-sw') === 'out' && s0 && s0.tris > 20000 && s0.size[0] > 500, 'it opens on the overview with the catheter at the skin (' + (s0 ? s0.tris + ' triangles, built in ' + s0.buildMs + ' ms' : 'no picture') + ')');
  ok(s0.main.lit > 0.2 * s0.main.n && s0.main.blue > 60 && s0.main.yellow === 0 && s0.inset.lit > 0.2 * s0.inset.n, 'the veins and the right heart are drawn in blue, with the other view in the inset');
  ok((await txt('[data-sw-where]')) === 'Skin and introducer' && /RA 3 mm Hg/.test(await txt('[data-sw-read]')) && /Skin and introducer · 0 cm/i.test(await txt('[data-sw-hud]')) && await count('[data-sw-wave="ra"]') === 1, 'beside it: where the tip is and what it reads');
  /* the strip sweeps: wait for enough of the trace to be drawn, however fast the machine is, before judging its colour */
  ok(await page.waitForFunction(() => { const cv = document.querySelector('canvas[data-sw-mon]'); if (!cv) return false; const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let n = 0; for (let i = 0; i < d.length; i += 16) if (d[i + 2] > 200 && d[i] < 160) n++; return n > 20; }, null, { timeout: 8000, polling: 200 }).then(() => true, () => false), 'and the strip from the distal lumen, an atrial trace in blue');
  /* call-outs */
  await page.waitForTimeout(200);
  const vis = () => page.$$eval('[data-sw-lab]', a => a.filter(e => !e.hidden).map(e => e.getAttribute('data-sw-lab')));
  let v1 = await vis();
  ok(v1.length >= 6 && v1.length <= 8 && v1.indexOf('svc') >= 0 && v1.indexOf('tv') >= 0 && v1.indexOf('mpa') >= 0 && v1.indexOf('ao') < 0 && await page.$$eval('[data-sw-line]', a => a.filter(l => l.style.display !== 'none' && Number(l.getAttribute('x2')) > 0).length) === v1.length, 'the main structures are named, each with a line to it (' + v1.join(' ') + ')');
  ok(await page.$$eval('[data-sw-lab]', a => { const r = a.filter(e => !e.hidden).map(e => e.getBoundingClientRect()); for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) if (r[i].left < r[j].right && r[j].left < r[i].right && r[i].top < r[j].bottom - 1 && r[j].top < r[i].bottom - 1) return false; return true; }), 'no two names overlap');
  await page.check('[data-sw-layer="all"]'); await page.waitForTimeout(250); const v2 = await vis();
  ok(v2.length > v1.length + 4 && v2.indexOf('ao') >= 0 && v2.indexOf('clav') >= 0 && v2.indexOf('lbcv') >= 0, '"All names" adds the rest: the aorta, the clavicle, the left brachiocephalic vein (' + v2.length + ')');
  await page.check('[data-sw-layer="sizes"]'); await page.waitForSelector('[data-sw-lab="svc"] em'); await page.waitForTimeout(200);
  ok((await txt('[data-sw-lab="svc"] em')) === '7 × 2 cm' && (await txt('[data-sw-lab="mpa"] em')) === '5 cm × 25 mm' && (await txt('[data-sw-lab="tv"] em')) === '28 ± 5 mm' && (await txt('[data-sw-lab="ijv"] em')) === '13.5 mm', '"Sizes" writes the dimension beside each name');
  await page.uncheck('[data-sw-layer="left"]'); await page.waitForTimeout(200);
  ok((await vis()).indexOf('ao') < 0 && (await st()).layers.left === false, 'hiding the left heart takes its names with it');
  await page.uncheck('[data-sw-layer="labels"]'); await page.waitForTimeout(200);
  ok((await vis()).length === 0, 'and the names can all be turned off');
  await page.check('[data-sw-layer="labels"]'); await page.uncheck('[data-sw-layer="all"]'); await page.uncheck('[data-sw-layer="sizes"]'); await page.check('[data-sw-layer="left"]'); await page.waitForTimeout(200);
  /* turning it */
  const o0 = await st(); await page.click('[data-sw-cam="right"]'); const o1 = await st(); await page.click('[data-sw-cam="head"]'); const o2 = await st(); await page.click('[data-sw-cam="front"]'); const o3 = await st();
  ok(Math.abs(o1.th + 1.45) < 0.01 && o2.ph < 0.5 && o3.th === 0 && Math.abs(o3.ph - 1.5) < 0.01 && o0.th !== o1.th, 'three set views: front, right side, from the head');
  const box = await page.locator('canvas.sw-canvas').boundingBox();
  await page.mouse.move(box.x + 200, box.y + 200); await page.mouse.down(); await page.mouse.move(box.x + 320, box.y + 230, { steps: 4 }); await page.mouse.up(); const o4 = await st();
  await page.mouse.move(box.x + 200, box.y + 200); await page.mouse.wheel(0, -300); await page.waitForTimeout(100); const o5 = await st();
  ok(o4.th < o3.th - 0.5 && o4.ph < o3.ph && o5.d < o4.d, 'dragging turns it and the wheel zooms');
  await page.click('[data-sw-cam="front"]');

  // ================================================================ a float by hand
  for (let i = 0; i < 5; i++) await page.click('[data-sw-fwd]');
  ok(await depth() === 5 && await A('zone') === 'ijv' && (await txt('[data-sw-hub]')) === '5 cm' && (await txt('[data-sw-where]')) === 'Right internal jugular vein' && /info:veins/.test(await flags()) && (await page.inputValue('[data-sw-depth-in]')) === '5', 'five presses of Advance: 5 cm in, in the jugular vein');
  await page.click('[data-sw-inflate]');
  ok(await A('ml') === '1.5' && /danger:sheath/.test(await flags()) && /1\.50 mL · 13 mm across/.test(await txt('[data-sw-ml-out]')), 'inflating there is flagged: the balloon is still in the introducer');
  await page.click('[data-sw-deflate]'); await slide('[data-sw-depth-in]', 19);
  ok(await depth() === 19 && await A('zone') === 'ra' && /info:inflate/.test(await flags()) && (await txt('[data-sw-ml-out]')) === 'down' && /15–20 cm/.test(await txt('[data-sw-facts]')) && /4\.6 cm long, 3\.7 cm across/.test(await txt('[data-sw-facts]')), 'at 19 cm the tip is in the right atrium, inside the published 15–20 cm, and the balloon is asked for');
  await slide('[data-sw-depth-in]', 30);
  ok(await depth() < 22.5 && await depth() >= 21 && await A('zone') === 'ra' && /Inflate the balloon first/.test(await msg()) && Number(await page.inputValue('[data-sw-depth-in]')) === await depth(), 'with the balloon down it will not cross the tricuspid valve, and says why');
  await page.click('[data-sw-inflate]');
  ok(/info:go/.test(await flags()) && (await msg()) === '', 'balloon up: go');
  s0 = await snap();
  ok(s0.main.yellow >= 1, 'the catheter is drawn inside the veins, where there was none before (' + s0.main.yellow + ' samples)');
  await slide('[data-sw-depth-in]', 27);
  ok(await depth() === 27 && await A('zone') === 'rv' && await A('pos') === 'rv' && /RV 25\/3 mm Hg/.test(await txt('[data-sw-read]')) && /info:ectopy/.test(await flags()) && await count('[data-sw-wave="rv"]') === 1 && /25–30 cm/.test(await txt('[data-sw-facts]')), 'at 27 cm a ventricular trace, 25/3, and a reminder not to linger');
  await page.click('[data-sw-back]');
  ok(await depth() === 27 && /Deflate before you withdraw/.test(await msg()), 'it will not come back with the balloon up');
  await slide('[data-sw-depth-in]', 36);
  ok(await A('zone') === 'mpa' && await A('pos') === 'pa' && /PA 23\/10 \(14\) mm Hg/.test(await txt('[data-sw-read]')) && /info:seek/.test(await flags()) && /Right internal jugular vein \(30 cm back\)/.test(await txt('[data-sw-facts]')), 'at 36 cm the pulmonary trunk: 23/10, the diastolic stepped up; the proximal port is still in the neck');
  await slide('[data-sw-depth-in]', 55);
  ok(await depth() === 48 && await A('zone') === 'il' && await A('pos') === 'paop' && /PAOP 8 mm Hg/.test(await txt('[data-sw-read]')) && /ok:wedged/.test(await flags()) && /Right atrium \(30 cm back\)/.test(await txt('[data-sw-facts]')) && /13 mm at the tip/.test(await txt('[data-sw-facts]')) && (await txt('[data-sw-hub]')) === '48 cm: 8 cm past the 40 cm mark', 'pushed on, the full balloon stops where it fits: 48 cm, the interlobar artery, a wedge of 8 with the proximal port in the right atrium');
  ok(await page.getAttribute('[data-sw-wz]', 'data-sw-wz') === '48' && await page.$eval('canvas[data-sw-mon]', cv => { const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let n = 0; for (let i = 0; i < d.length; i += 16) if (d[i] > 180 && d[i + 1] > 140 && d[i + 2] > 230) n++; return n; }) > 5, 'the band under the slider marks the same place, and the strip has turned to the wedge trace');
  await page.click('[data-sw-fwd]');
  ok(await depth() === 48 && /Never advance a wedged balloon/.test(await msg()), 'a wedged balloon is not advanced');
  await page.click('[data-sw-deflate]');
  ok(await A('pos') === 'pa' && /info:rest/.test(await flags()) && /takes 1\.50 mL to wedge/.test(await txt('[data-sw-flags]')) && /Would wedge with/.test(await txt('[data-sw-facts]')), 'balloon down: the arterial trace returns, and this is a good resting place');
  await slide('[data-sw-ml-in]', 0.75); await slide('[data-sw-depth-in]', 55);
  ok(await depth() > 50 && await depth() < 52 && await A('pos') === 'paop' && /warn:distal/.test(await flags()) && /Wedged with only 0\.75 mL/.test(await txt('[data-sw-flags]')), 'with half the air it wedges 3 cm further out, and is told it is too distal');
  await page.click('[data-sw-inflate]');
  ok(/danger:rupture/.test(await flags()) && /how it ruptures/.test(await txt('[data-sw-flags]')), 'a full 1.5 mL out there is flagged as the way an artery ruptures');
  await page.click('[data-sw-deflate]'); await slide('[data-sw-depth-in]', 55);
  ok(await depth() === 55 && await A('zone') === 'seg' && await A('pos') === 'paop' && /danger:spont/.test(await flags()) && /That is as far/.test(await (async () => { await page.click('[data-sw-fwd]'); return msg(); })()), 'at the end of the artery the trace wedges with the balloon down: a migrated tip');
  await page.click('[data-sw-reset]'); await page.waitForTimeout(250);
  ok(await depth() === 0 && await A('ml') === '0' && await A('zone') === 'sub', 'Start again');

  // ================================================================ inside the vessel
  await slide('[data-sw-depth-in]', 19); await page.click('[data-sw-inflate]');
  await page.click('[data-sw-view="in"]'); await page.waitForSelector('[data-sw="in"]'); await page.waitForTimeout(300);
  s0 = await snap();
  ok(s0.view === 'in' && s0.main.warm > 0.6 * s0.main.n && s0.inset.blue > 30 && await page.getAttribute('[data-sw-wrap]', 'data-sw-wrap') === 'in' && (await txt('[data-sw-swap]')) === 'Overview' && await count('[data-sw-cam]') === 0, 'inside the vessel: the wall fills the screen and the overview moves to the inset (' + s0.main.warm + ' of ' + s0.main.n + ' samples wall)');
  ok(await page.locator('[data-sw-ahead="tv"]').isVisible() && (await vis()).length === 0 && /behind the catheter tip/.test(await page.getAttribute('canvas.sw-canvas', 'aria-label')), 'from the atrium the tricuspid valve is named ahead');
  const b2 = await page.locator('canvas.sw-canvas').boundingBox();
  await page.mouse.move(b2.x + 200, b2.y + 200); await page.mouse.down(); await page.mouse.move(b2.x + 290, b2.y + 200, { steps: 3 }); await page.mouse.up();
  ok(Math.abs((await st()).yaw) > 0.3, 'dragging looks around');
  await page.dblclick('canvas.sw-canvas', { position: { x: 150, y: 150 } });
  ok((await st()).yaw === 0, 'a double click looks ahead again');
  await slide('[data-sw-depth-in]', 31); await page.waitForTimeout(300);
  ok(await A('zone') === 'rvot' && await page.locator('[data-sw-ahead="pv"]').isVisible() && await page.locator('[data-sw-ahead="tv"]').isHidden(), 'in the outflow tract the pulmonic valve is ahead and the tricuspid behind');
  await slide('[data-sw-depth-in]', 37); await page.waitForTimeout(300);
  ok(await page.locator('[data-sw-ahead="lpa1"]').isVisible() || await page.locator('[data-sw-ahead="ta1"]').isVisible(), 'at the bifurcation the branches are named');
  await page.click('[data-sw-swap]'); await page.waitForSelector('[data-sw="out"]');
  ok((await txt('[data-sw-swap]')) === 'Inside' && await count('[data-sw-cam]') === 3 && await depth() === 37, 'a tap on the inset swaps the views and keeps the place');
  /* the keyboard */
  await page.focus('canvas.sw-canvas'); await page.keyboard.press('ArrowUp'); await page.keyboard.press('ArrowUp'); const d1 = await depth(); await page.keyboard.press('b'); const m1 = await A('ml'); await page.keyboard.press('ArrowDown'); const d2 = await depth(); await page.keyboard.press('v'); await page.waitForSelector('[data-sw="in"]'); await page.keyboard.press('v'); await page.waitForSelector('[data-sw="out"]');
  ok(d1 === 39 && m1 === '0' && d2 === 38, 'on the keyboard: arrows move it, B works the balloon, V swaps the view');

  // ================================================================ the other sites, another patient
  await page.selectOption('[data-sw-route]', 'lsc'); await page.waitForSelector('[data-sw-route-id="lsc"]'); await page.waitForTimeout(250);
  ok(await depth() === 0 && (await page.getAttribute('[data-sw-depth-in]', 'max')) === '58' && /L BCV/.test(await txt('.sw-track')) && await page.getAttribute('[data-sw-wz]', 'data-sw-wz') === '51', 'left subclavian: back to the skin, 58 cm of route, the wedge at 51');
  await slide('[data-sw-depth-in]', 9);
  ok(await A('zone') === 'lbcv' && (await txt('[data-sw-where]')) === 'Left brachiocephalic vein' && /6 cm long/.test(await txt('[data-sw-facts]')), 'at 9 cm the tip is crossing in the left brachiocephalic vein');
  await page.selectOption('[data-sw-route]', 'fem'); await page.waitForSelector('[data-sw-route-id="fem"]'); await page.waitForTimeout(250);
  ok((await txt('[data-sw-where]')) === 'Femoral and iliac veins, lower IVC' && (await page.getAttribute('[data-sw-depth-in]', 'max')) === '77');
  await slide('[data-sw-depth-in]', 32);
  ok(await A('zone') === 'ivc' && (await snap()).main.yellow >= 1, 'femoral: the first 26 cm lie below the model; at 32 cm the catheter is coming up the IVC');
  await page.selectOption('[data-sw-route]', 'rij'); await page.waitForSelector('[data-sw-route-id="rij"]');
  await page.selectOption('[data-sw-preset]', 'pah'); await page.waitForTimeout(250); await slide('[data-sw-depth-in]', 19); await page.click('[data-sw-inflate]'); await slide('[data-sw-depth-in]', 27);
  const rvS = Number(((await txt('[data-sw-read]')).match(/RV (\d+)\//) || [])[1]);
  ok(rvS > 60 && await A('pos') === 'rv', 'the patient can be changed: in decompensated PAH the ventricle reads ' + rvS + ' systolic');
  await page.selectOption('[data-sw-preset]', 'normal'); await page.waitForTimeout(200);

  // ================================================================ the automatic float
  await page.click('[data-sw-auto]');
  ok((await txt('[data-sw-auto]')) === 'Stop' && await depth() < 30 && await A('ml') === '0', 'Float it for me starts again from the skin, balloon down');
  const mid = await page.evaluate(() => window.__swan.tick(5)); const end = await page.evaluate(() => window.__swan.tick(40));
  ok(mid.depth > 16 && mid.depth < 40 && mid.auto && end.auto === false && Math.abs(end.depth - 48) <= 0.5 && end.ml === 0 && await A('pos') === 'pa' && /Balloon down: the pulmonary artery trace is back/.test(await msg()) && (await txt('[data-sw-auto]')) === 'Float it for me', 'it goes in, inflates in the atrium, floats to the wedge at 48 cm, reads it, deflates, and stops on a PA trace');

  // ================================================================ the folds
  await page.click('.learn-body > details.edu-fold >> nth=0 >> summary'); await page.click('.learn-body > details.edu-fold >> nth=1 >> summary'); await page.waitForTimeout(100);
  ok(await page.locator('.learn-body > details.edu-fold >> nth=0 >> tbody tr').count() === 14 && /25\.1 ± 2\.8 mm/.test(await txt('.learn-body > details.edu-fold >> nth=0')) && await page.locator('.learn-body > details.edu-fold >> nth=1 >> tbody tr').count() === 4 && /17 cm/.test(await txt('.learn-body > details.edu-fold >> nth=1')), 'the dimensions the model is built from, and its depths beside the published ones');
  const keys1 = await page.evaluate(() => { try { return Object.keys(localStorage); } catch (e) { return []; } });
  ok(keys1.filter(k => keys0.indexOf(k) < 0).every(k => k === 'pft.last.v1' || k === 'pft.recent.v1'), 'nothing about the float is stored: only which pages were open last');
  ok(errs.length === 0, 'no page errors' + (errs.length ? ' — ' + errs.slice(0, 2).join(' | ') : ''));

  // ================================================================ phone width
  const phone = await browser.newContext({ viewport: { width: 390, height: 800 }, deviceScaleFactor: 2 }); const pp = await phone.newPage(); const perr = []; pp.on('pageerror', e => perr.push(e.message));
  await pp.goto(FILE); await pp.waitForSelector('[data-home]'); await pp.evaluate(() => window.__pft.setMode('learn', { topic: 'hemo_float' })); await pp.waitForSelector('[data-sw]'); await pp.waitForTimeout(600);
  await pp.locator('[data-sw-depth-in]').evaluate((el) => { el.value = '19'; el.dispatchEvent(new Event('input', { bubbles: true })); }); await pp.click('[data-sw-inflate]'); await pp.locator('[data-sw-depth-in]').evaluate((el) => { el.value = '55'; el.dispatchEvent(new Event('input', { bubbles: true })); }); await pp.waitForTimeout(300);
  const ps = await pp.evaluate(() => window.__swan.snap());
  ok(await pp.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1) && ps.size[0] <= 390 && ps.size[1] >= 280 && ps.main.blue > 40 && await pp.getAttribute('[data-sw]', 'data-sw-pos') === 'paop', 'phone: the page fits, the picture is drawn, the float works');
  ok(await pp.$$eval('[data-sw-lab]', a => a.filter(e => !e.hidden).length) <= 8 && await pp.evaluate(() => { const w = document.querySelector('.sw-wrap').getBoundingClientRect(), d = document.querySelector('.sw-drive').getBoundingClientRect(), s = document.querySelector('.sw-side').getBoundingClientRect(); return d.top >= w.bottom - 1 && s.top >= d.bottom - 1; }) && await pp.$$eval('.sw-z i', a => a.every(i => i.style.visibility === 'hidden' || i.scrollWidth <= i.parentElement.clientWidth)), 'phone: the controls sit under the picture, the panel under them, and the band shows only the names that fit');
  ok(perr.length === 0, 'phone: no page errors' + (perr.length ? ' — ' + perr[0] : ''));
  await phone.close();

  // ================================================================ without WebGL
  const plain = await browser.newContext({ viewport: { width: 1100, height: 900 } }); const np = await plain.newPage(); const nerr = []; np.on('pageerror', e => nerr.push(e.message));
  await np.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t) { return /webgl/i.test(String(t)) ? null : g.apply(this, arguments); }; });
  await np.goto(FILE); await np.waitForSelector('[data-home]'); await np.evaluate(() => window.__pft.setMode('learn', { topic: 'hemo_float' })); await np.waitForSelector('[data-sw]'); await np.waitForTimeout(300);
  await np.locator('[data-sw-depth-in]').evaluate((el) => { el.value = '19'; el.dispatchEvent(new Event('input', { bubbles: true })); }); await np.click('[data-sw-inflate]'); await np.locator('[data-sw-depth-in]').evaluate((el) => { el.value = '27'; el.dispatchEvent(new Event('input', { bubbles: true })); }); await np.waitForTimeout(200);
  ok(await np.locator('[data-sw-none]').count() === 1 && await np.locator('canvas.sw-canvas').count() === 0 && await np.getAttribute('[data-sw]', 'data-sw-pos') === 'rv' && /RV 25\/3/.test(await np.$eval('[data-sw-read]', e => e.textContent)) && nerr.length === 0, 'without WebGL the page says so, and the depth, the balloon and the reading still work');
  await plain.close();

  console.log((fails ? 'FAILED' : 'ok') + ' — e2e14: ' + passes + ' passed, ' + fails + ' failed');
  await browser.close(); process.exit(fails ? 1 : 0);
})();
