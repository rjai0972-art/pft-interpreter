// v8.29 in the browser: the scope view over the real airway shows, where a node lies against the wall, a dark see-through
// patch and the node's EBUS picture beside it; the vessels behind the wall are the ones laid out on this airway.
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const path = require('path');
const FILE = process.env.PFT_URL || ('file://' + path.join(__dirname, '..', 'dist', 'PulmCritDaddy_standalone.html'));
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const page = await (await browser.newContext({ viewport: { width: 1360, height: 900 } })).newPage();
  const errs = []; page.on('pageerror', e => errs.push(String(e)));
  await page.goto(FILE); await page.waitForSelector('[data-home]');
  // the data: every vessel laid out, none through the airway's own path points
  const d = await page.evaluate(() => { const AN = window.PFT_ANAT, M = AN.MEDIASTINUM, R = AN.REAL; return { real: !!R, nv: M.vessels.length, laid: M.vessels.filter(v => R && R.vessels && R.vessels[v.id] && v.pts === R.vessels[v.id].p).length, aao: M.vessels.filter(v => v.id === 'aao')[0].r, drawn: M.DRAWN.vessels.filter(v => v.id === 'aao')[0].r, la: M.blobs[0].c.join(), nodes: M.nodes.length }; });
  ok(d.real && d.nv === 19 && d.laid === 19 && d.aao === 16.5 && d.drawn === 13 && d.nodes === 21, 'the 19 vessels of the mediastinum are the ones laid out on the real airway; the drawn ones are kept beside them');
  await page.evaluate(() => window.__pft.setMode('learn', { topic: 'tree' })); await page.waitForSelector('.an-tree'); await page.waitForSelector('.an-ebus-thumb', { state: 'attached' });
  const thumb = () => page.evaluate(() => { const t = document.querySelector('.an-ebus-thumb'); return { hidden: t.hidden, id: t.getAttribute('data-ebus-thumb'), svg: !!t.querySelector('svg.an-sono'), label: t.textContent, inWrap: !!t.closest('.an-3d-wrap.scope'), cards: document.querySelectorAll('.an-3d-wrap.scope [data-sono]').length }; });
  const shown = async (want, ms) => { try { await page.waitForFunction((w) => { const t = document.querySelector('.an-ebus-thumb'); return t && !t.hidden && (!w || w.indexOf(t.getAttribute('data-ebus-thumb')) >= 0); }, want || null, { timeout: ms || 20000 }); return true; } catch (x) { return false; } };
  const seen = {};
  for (let i = 0; i < 19; i++) { await page.locator('[data-3d-fwd]').click(); if (i % 3 === 2) { await page.waitForTimeout(900); const t = await thumb(); if (!t.hidden) seen[t.id] = 1; } }
  ok(await shown(['7', '4R', '4L', '10R', '10L']), 'near the carina the EBUS picture of a node on that wall is shown');
  const t1 = await thumb(); seen[t1.id] = 1;
  ok(t1.svg && t1.inWrap && /EBUS/.test(t1.label) && t1.label.indexOf(t1.id) >= 0 && t1.cards === 0, 'it is the schematic EBUS drawing of that node, small, inside the scope view, named');
  ok(Object.keys(seen).length >= 3 && Object.keys(seen).every(k => ['2R', '2L', '3p', '4R', '4L', '7', '10R', '10L'].indexOf(k) >= 0), 'down the trachea the picture follows the nodes passed (' + Object.keys(seen).join(', ') + ')');
  const box = await page.locator('.an-ebus-thumb').boundingBox(), wrap = await page.locator('.an-3d-wrap.scope').boundingBox();
  ok(box && wrap && box.x >= wrap.x - 1 && box.x + box.width <= wrap.x + wrap.width + 1 && box.y >= wrap.y - 1 && box.y + box.height <= wrap.y + wrap.height + 1 && box.width < wrap.width * 0.4, 'the picture stays inside the view and takes under two fifths of its width');
  await page.locator('.an-ebus-thumb').click(); await page.waitForSelector('[data-ebus-pop]');
  const st = await page.locator('[data-ebus-pop]').getAttribute('data-ebus-pop');
  ok(st && (st === t1.id || t1.id.indexOf(st) === 0 || st.indexOf(t1.id.replace(/[si]$/, '')) === 0), 'a tap on the picture opens that station\'s EBUS card (' + t1.id + ' → ' + st + ')');
  await page.locator('[data-pop-close]').click(); await page.waitForTimeout(150);
  await page.locator('[data-3d-overlay]').uncheck(); await page.waitForFunction(() => document.querySelector('.an-ebus-thumb').hidden, null, { timeout: 15000 }).catch(() => {});
  ok((await thumb()).hidden, 'with the overlay off the picture is gone with the patches');
  await page.locator('[data-3d-overlay]').check();
  ok(await shown(null), 'and back with the overlay on');
  // into the right main bronchus: the interlobar node
  await page.locator('.an-scope [data-open="rmb"]').click(); await page.waitForSelector('.an-tree[data-at="rmb"]');
  for (let i = 0; i < 3; i++) await page.locator('[data-3d-fwd]').click();
  ok(await shown(['11Rs', '10R', '7', '12R', '4R']), 'in the right main bronchus the picture belongs to a node of that wall');
  // the mediastinum view draws the laid-out vessels
  await page.locator('[data-3d-mode="med"]').click(); await page.waitForTimeout(1200);
  ok(await page.locator('[data-3d-mode="med"]').getAttribute('aria-checked') === 'true', 'the mediastinum view opens over the laid-out vessels');
  ok(errs.length === 0, 'no page errors: ' + errs.slice(0, 2).join(' | '));
  console.log('e2e30: ' + pass + ' passed, ' + fail + ' failed');
  await browser.close(); process.exit(fail ? 1 : 0);
})();
