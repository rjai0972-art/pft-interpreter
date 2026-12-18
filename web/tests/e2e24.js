// v8.21 in the browser: ECMO at the bedside. The check (numbers in, a ranked reading out), the labs that are trended, the
// teaching console with a button on every value, the equations set as mathematics, and guide tables that become cards on a
// phone so nothing is cut off. Desktop and phone, light and dark. Only failures print.
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const path = require('path');
const DIST = path.resolve(__dirname, '..', 'dist'), FULL = 'file://' + path.join(DIST, 'PulmCritDaddy_standalone.html'), SHARED = 'file://' + path.join(DIST, 'PulmCritDaddy_shared.html');
let fails = 0, passes = 0;
const ok = (c, m) => { if (c) passes++; else { fails++; console.log('FAIL:', m); } };
const mk = (pg) => ({ txt: (sel) => pg.$eval(sel, e => e.textContent), count: (sel) => pg.locator(sel).count(), attr: (sel, a) => pg.getAttribute(sel, a),
  over: () => pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
  go: async (t) => { await pg.evaluate((x) => window.__pft.setMode('learn', { topic: x }), t); await pg.waitForSelector('.learn-body[data-topic="' + t + '"]'); await pg.waitForTimeout(160); },
  click: async (sel) => { await pg.click(sel); await pg.waitForTimeout(90); },
  type: async (id, v) => { await pg.fill('[data-ecx-in="' + id + '"]', v); await pg.waitForTimeout(40); },
  finds: async () => ((await pg.getAttribute('[data-ecx-out]', 'data-ecx-finds')) || '').split(' ').filter(Boolean),
  topic: () => pg.evaluate(() => { const a = document.querySelector('.learn-body'); return a ? a.getAttribute('data-topic') : '?'; }) });

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const errs = [];
  const open = async (url, w, h, scheme) => { const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: scheme || 'light' }), pg = await ctx.newPage();
    pg.on('pageerror', e => errs.push(String(e))); pg.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errs.push(m.text()); });
    await pg.goto(url); await pg.waitForSelector('[data-home]'); return Object.assign({ pg: pg, ctx: ctx }, mk(pg)); };

  /* ---------------------------------------------------------------- desktop */
  const D = await open(FULL, 1280, 900), page = D.pg;
  await D.go('ecmo_intro');
  ok(await D.count('.ln-btn[data-topic]') === 15 && await D.count('.ln-btn[data-topic="ecmo_check"]') === 1 && await D.count('.ln-btn[data-topic="ecmo_console"]') === 1 && await D.count('.ln-btn[data-topic="ecmo_labs"]') === 1, 'the ECMO area lists fifteen pages, the three bedside ones among them');
  ok(/At the bedside/.test(await D.txt('.learn-nav, nav.ln, .ln')), 'the list has an At the bedside group');

  // ---- the check
  await D.go('ecmo_check');
  ok(await D.count('[data-ecx="check"]') === 1 && await D.attr('[data-ecx-out]', 'data-state') === 'need' && /Every field is optional/.test(await D.txt('[data-ecx-out]')), 'the check opens empty and says every field is optional');
  ok(await D.count('[data-ecx-grp]') === 5 && await D.count('[data-ecx-grp][open]') === 3 && await D.count('[data-ecx-in]') === 43 && await D.count('[data-ecx-tick]') === 3, 'five groups (the labs and the weaning fields folded), forty-three fields on VV, three ticks');
  ok(await D.count('[data-ecx-in="co"]') === 1 && await D.count('[data-ecx-in="pp"]') === 0 && await D.count('.ecx-minus') === 1, 'VV shows cardiac output, not pulse pressure; the drainage field carries its minus sign');
  await D.type('pven', '118');
  ok((await D.finds()).join() === 'drain' && await D.attr('[data-ecx-out]', 'data-ecx-top') === '2' && /−118/.test(await D.txt('[data-ecx-find="drain"]')) && /1 to act on/.test(await D.txt('.ecx-sum')), 'typing 118 in the drainage field is read as −118 and acted on');
  ok(await page.$eval('[data-ecx-find="drain"]', e => e.tagName === 'DETAILS' && e.open) && await D.count('[data-ecx-find="drain"] .ecx-cols ul') === 2 && /Turn the speed down/.test(await D.txt('[data-ecx-find="drain"]')), 'a finding to act on starts open, with what to check and what to do');
  await D.type('pven', '55'); await D.type('pint', '205'); await D.type('part', '180'); await D.type('flow', '4.2');
  ok((await D.finds()).length === 0 && await D.count('[data-ecx-clear]') === 1 && /In range: drainage pressure, return pressure, ΔP, pre-membrane pressure/.test(await D.txt('[data-ecx-fine]')), 'a quiet set of pressures: nothing to find, and the list of what is in range');
  ok(await D.txt('[data-ecx-d="dp"] b') === '25' && await D.txt('[data-ecx-d="res"] b') === '6' && /4 entered/.test(await D.txt('[data-ecx-cnt="circuit"]')), 'ΔP 25 and 6 mm Hg per L/min are worked out; the group counts its entries');
  await D.type('part', '90');
  ok((await D.finds()).join() === 'dp' && await D.attr('[data-ecx-find="dp"]', 'data-sev') === '2' && await page.$eval('[data-ecx-d="dp"]', e => e.classList.contains('bad')), 'dropping the post-membrane pressure makes ΔP 115: the membrane finding, and the tile turns');
  await D.click('[data-ecx-find="dp"] summary');
  await D.type('flow', '4.0');
  ok(await page.$eval('[data-ecx-find="dp"]', e => !e.open) && /28\.8 mm Hg per L\/min/.test(await D.txt('[data-ecx-find="dp"]')), 'a finding the reader closed stays closed while they type, and its numbers follow');
  await D.type('flow', 'x');
  ok(await D.count('[data-ecx-bad]') === 1 && /Blood flow/.test(await D.txt('[data-ecx-bad]')), 'an entry that is not a number is named, not guessed');
  await D.click('[data-ecx-ex]');
  let f = await D.finds();
  ok(f[0] === 'drain' && f.indexOf('hypox') > 0 && f.indexOf('lact') > 0 && f.indexOf('co2hi') > 0 && f.indexOf('pfhb') > 0 && /2 to act on/.test(await D.txt('.ecx-sum')) && /3 to look at/.test(await D.txt('.ecx-sum')), 'the VV example: drainage first, then lactate, hypoxaemia, the sweep and haemolysis');
  ok(await D.count('[data-ecx-derived] .ecx-d') === 9 && /not readable/.test(await D.txt('[data-ecx-d="dv"]')) && await D.txt('[data-ecx-d="sweep"] b') === '5.4' && await D.count('[data-ecx-grp][open]') === 5, 'nine derived values; DO2:VO2 is withheld under recirculation; the labs and weaning groups open with the example');
  ok(await D.count('.ecx-find.s2[open]') === 2 && await D.count('.ecx-find.s1[open]') === 0 && await D.count('.ecx-badge') === f.length, 'the two to act on are open, the rest folded; every finding says its urgency in words');
  ok(await page.$eval('[data-ecx-in="pven"]', e => e.value) === '118', 'the example fills the drainage field without a second minus');
  await D.click('[data-ecx-tick="chatter"]');
  ok(!/with chatter/.test(await D.txt('[data-ecx-find="drain"]')) && await D.attr('[data-ecx-tick="chatter"]', 'aria-pressed') === 'false', 'unticking chatter rewrites the finding');
  await D.click('[data-ecx-mode="va"]');
  ok(await D.attr('[data-ecx="check"]', 'data-ecx-mode-now') === 'va' && await D.count('[data-ecx-in="pp"]') === 1 && await D.count('[data-ecx-in="co"]') === 0 && /right arm/.test(await D.txt('[data-ecx-grp="gas"]')), 'VA: pulse pressure replaces cardiac output and the saturation is the right arm’s');
  await D.click('[data-ecx-ex]');
  f = await D.finds();
  ok(f[0] === 'membrane' && f.indexOf('diff') >= 0 && f.indexOf('dp') >= 0 && /Several signs point at the membrane lung/.test(await D.txt('[data-ecx-find="membrane"]')), 'the VA example: the membrane cluster leads, with differential hypoxaemia');
  await D.click('[data-ecx-find="membrane"] [data-ecx-read]');
  ok(await D.topic() === 'ecmo_complications', 'a finding’s Read button opens the page it cites');
  await D.go('ecmo_check');
  ok(await D.attr('[data-ecx="check"]', 'data-ecx-mode-now') === 'va' && (await D.finds())[0] === 'membrane', 'coming back, the numbers are still there (kept in memory for the visit)');
  await D.click('[data-ecx-clearall]');
  ok(await D.attr('[data-ecx-out]', 'data-state') === 'need' && await page.$$eval('[data-ecx-in]', a => a.every(e => e.value === '')), 'Clear empties every field');
  ok(await D.count('[data-ecx-copy]') === 1 && await D.over() <= 0, 'a button copies the reading; nothing overflows');

  // ---- the labs
  await D.go('ecmo_labs');
  const nLabs = await page.evaluate(() => window.PFT_ECMO.LABS.length);
  ok(await D.count('[data-ecx-lab]') === nLabs && nLabs >= 19 && await D.count('[data-ecx-lab][open]') === 0 && await D.count('[data-ecx-labg]') === 6, nLabs + ' labs as folded cards, with a chip for all and each of five groups');
  await D.click('[data-ecx-lab="dd"] summary');
  ok(/Why it is trended/.test(await D.txt('[data-ecx-lab="dd"]')) && await D.count('[data-ecx-lab="dd"] .ecx-ls.conf li') >= 4 && await D.count('[data-ecx-lab="dd"] .ecx-ls.up li') >= 3 && /Then\./.test(await D.txt('[data-ecx-lab="dd"]')), 'D-dimer opens to its range, why, confounders, what to consider when rising, and what then');
  await D.click('[data-ecx-labg="hem"]');
  ok(await D.count('[data-ecx-lab]') === 5 && await D.attr('[data-ecx-list]', 'data-ecx-shown') === '5' && await D.count('[data-ecx-lab="pfhb"]') === 1 && await D.count('[data-ecx-lab="dd"]') === 0, 'the Haemolysis chip leaves its five');
  await D.click('[data-ecx-laball="open"]');
  ok(await D.count('[data-ecx-lab][open]') === 5 && await D.count('[data-ecx-lab="hapto"] .ecx-ls.down li') >= 2, 'Open all opens them; haptoglobin lists what to consider when it falls');
  await D.click('[data-ecx-labg="all"]');
  ok(await D.count('[data-ecx-lab]') === nLabs && await D.count('.edu-tbl.stk') === 1 && await D.count('.edu-tbl.stk tbody tr') === 8, 'back to all; the patterns table has its eight rows');

  // ---- the console
  await D.go('ecmo_console');
  ok(await D.count('[data-ecx="console"]') === 1 && await D.count('.ecx-tiles:not(.two) [data-ecx-tile]') === 10 && await D.count('.ecx-tiles.two [data-ecx-tile]') === 2 && await D.count('[data-ecx-devb]') === 8 && await D.count('[data-ecx-scenb]') === 6, 'the console: ten tiles and two gas settings, eight consoles, six scenarios');
  ok(await D.count('[data-ecx-tile] .ecx-i') === 12 && await page.$$eval('[data-ecx-tile]', a => a.every(e => e.tagName === 'BUTTON' && /What this value means/.test(e.getAttribute('aria-label')))), 'every value is a button with an info mark and a spoken label');
  ok(await D.attr('[data-ecx-info]', 'data-ecx-info') === 'flow' && await D.count('[data-ecx-info] .ecx-ir') === 5 && /ultrasonic sensor/.test(await D.txt('[data-ecx-info]')), 'it opens on flow: what it is, usual, if it rises, if it falls, first move');
  await D.click('[data-ecx-tile="pven"]');
  ok(await D.attr('[data-ecx-info]', 'data-ecx-info') === 'pven' && /less negative than −100/.test(await D.txt('[data-ecx-info]')) && await D.attr('[data-ecx-tile="pven"]', 'aria-pressed') === 'true' && await D.count('[data-ecx-tile][aria-pressed="true"]') === 1, 'tapping the drainage pressure explains it and marks the tile');
  await D.click('[data-ecx-devb="cardiohelp"]');
  ok(await D.attr('[data-ecx-tile="pven"]', 'data-ecx-label') === 'pVen' && await D.attr('[data-ecx-tile="pint"]', 'data-ecx-label') === 'pInt' && await D.attr('[data-ecx-tile="part"]', 'data-ecx-label') === 'pArt' && await D.count('[data-ecx-tile].off') === 0 && /shown as “pVen”/.test(await D.txt('[data-ecx-on]')) && /HLS Set Advanced/.test(await D.txt('[data-ecx-devline]')), 'Cardiohelp: its own labels on every tile, none dimmed');
  await D.click('[data-ecx-devb="novalung"]');
  ok(await D.attr('[data-ecx-tile="pven"]', 'data-ecx-label') === 'p1' && await D.attr('[data-ecx-tile="part"]', 'data-ecx-label') === 'p3' && await D.attr('[data-ecx-tile="svo2"]', 'data-ecx-state') === 'unk' && /Not confirmed/.test(await D.txt('[data-ecx-tile="svo2"]')), 'Novalung: p1, p2, p3; what could not be confirmed says so');
  await D.click('[data-ecx-devb="rotaflow"]');
  ok(await D.count('.ecx-tiles:not(.two) [data-ecx-tile].off') === 8 && await D.attr('[data-ecx-on]', 'data-ecx-on') === 'ext' && /separate pressure transducer/.test(await D.txt('[data-ecx-on]')) && await D.count('.ecx-tiles.two [data-ecx-tile].off') === 0, 'Rotaflow: speed and flow only; eight values come from elsewhere, the gas settings are untouched');
  await D.click('[data-ecx-devb="centrimag"]');
  ok(await D.attr('[data-ecx-tile="pven"]', 'data-ecx-state') === 'opt' && /Optional channel/.test(await D.txt('[data-ecx-tile="pven"]')) && /Ask where your unit places it/.test(await D.txt('[data-ecx-on]')), 'CentriMag: the pressure channels are optional and placed by the unit');
  await D.click('[data-ecx-scenb="membrane"]');
  ok(await D.attr('[data-ecx="console"]', 'data-ecx-scen') === 'membrane' && await D.attr('.ecx-bar', 'data-ecx-alarm') === '1' && /ΔP high/.test(await D.txt('.ecx-bar')) && await D.count('[data-ecx-tile].hot') === 3 && await D.attr('[data-ecx-info]', 'data-ecx-info') === 'dp' && await D.txt('[data-ecx-tile="dp"] b') === '94', 'a clotting membrane: the alarm bar, three changed tiles, ΔP 94 selected and explained');
  ok(/resistance is between them/.test(await D.txt('[data-ecx-say]')) && await D.attr('[data-ecx="console"]', 'data-ecx-dev') === 'centrimag', 'the scenario is explained in a sentence and the chosen console is kept');
  await D.click('[data-ecx-scenb="stop"]');
  ok(await D.txt('[data-ecx-tile="flow"] b') === '0.0' && await D.txt('[data-ecx-tile="rpm"] b') === '0' && /Clamp the return line/.test(await D.txt('[data-ecx-say]')), 'pump stopped: zero flow, and the first move is the clamp');
  await D.click('[data-ecx-scenb="stable"]'); await D.click('[data-ecx-tile="sweep"]');
  ok(/carbon dioxide dial/.test(await D.txt('[data-ecx-info]')) && /gas blender/.test(await D.txt('[data-ecx-on]')) && await D.attr('.ecx-bar', 'data-ecx-alarm') === '0', 'sweep is explained as a blender setting whatever the console');
  ok(/not a picture of any manufacturer’s screen/.test(await D.txt('[data-ecx="console"] figcaption')) && await D.count('[data-ecx="console"] img') === 0 && await D.over() <= 0, 'the caption says it is a teaching layout; no images; nothing overflows');
  ok(await D.count('.edu-tbl.stk') === 1 && /P ven, P1, drainage, inlet, venous/.test(await D.txt('.edu-tbl.stk')), 'one site, three names: the table of labels');

  // ---- the equations
  await D.go('ecmo_vv');
  ok(await D.count('.eq-card') === 10 && await D.attr('.eq-list', 'data-eqs') === '10' && await D.count('.eq-card .eq-frac') >= 6 && await D.count('.eq-line[role="math"][aria-label]') === 10, 'the VV page: ten equation cards, the ratios set as fractions, each readable by a screen reader');
  ok(await D.attr('[data-eq="cao2"] .eq-line', 'aria-label') === 'CaO2 = (1.34 × Hb × SaO2) + (0.003 × PaO2)' && await D.count('[data-eq="cao2"] .eq-line sub') === 3 && await D.count('[data-eq="cao2"] .eq-where > div') === 3 && /haemoglobin term/.test(await D.txt('[data-eq="cao2"] .eq-read')), 'oxygen content: subscripts, a legend of three, and how to read it');
  ok(await page.$eval('[data-eq="recirc"] .eq-v', e => getComputedStyle(e).fontStyle === 'italic') && await page.$eval('[data-eq="cao2"] .eq-w', e => getComputedStyle(e).fontStyle === 'normal') && await page.$eval('[data-eq="ratio"] .eq-num', e => parseFloat(getComputedStyle(e).borderBottomWidth) >= 1), 'single letters are italic, names upright, and a fraction has its bar');
  ok(!(await D.txt('.learn-body')).includes('CaO2 = 1.34 × Hb × SaO2 + 0.003 × PaO2 (mL/dL); DO2 =') && await D.over() <= 0, 'the old one-line list is gone');
  const tblDesk = await page.evaluate(() => { const t = document.querySelector('.edu-tbl.stk'); return t ? { d: getComputedStyle(t).display, th: getComputedStyle(t.querySelector('thead')).position, lab: getComputedStyle(t.querySelector('td'), '::before').content } : null; });
  ok(tblDesk && tblDesk.d === 'table' && tblDesk.th !== 'absolute' && (tblDesk.lab === 'none' || tblDesk.lab === 'normal'), 'on a wide screen a table is still a table');

  // ---- ways in
  await page.evaluate(() => window.__pft.setMode('side', { side: 'cc' })); await page.waitForTimeout(200);
  const links = await page.$$eval('[data-home-tile="ecmo"] [data-home-link]', a => a.map(e => e.getAttribute('data-home-link')));
  ok(links.indexOf('ecmo_check') >= 0 && links.indexOf('ecmo_console') >= 0 && links.indexOf('ecmo_labs') >= 0, 'the ECMO tile links to the check, the console and the labs: ' + links.join(','));
  await D.go('ecmo_circuit');
  ok(await D.count('[data-go-topic="ecmo_console"]') === 1 && await D.count('[data-go-topic="ecmo_check"]') === 1, 'the circuit page points on to the console and the check');
  await D.ctx.close();

  /* ---------------------------------------------------------------- a phone */
  const P = await open(FULL, 390, 800), pp = P.pg;
  for (const t of ['ecmo_intro', 'ecmo_circuit', 'ecmo_vv', 'ecmo_daily', 'ecmo_console', 'ecmo_labs', 'ecmo_complications', 'ecmo_select']) {
    await P.go(t);
    const r = await pp.evaluate(() => { const vw = document.documentElement.clientWidth; const out = { over: document.documentElement.scrollWidth - vw, n: 0, wide: 0, scroll: 0, block: 0 };
      document.querySelectorAll('.learn-body .edu-tbl.stk').forEach(tb => { out.n++; const b = tb.getBoundingClientRect(); if (b.right > vw + 0.5 || b.left < -0.5) out.wide++; const w = tb.closest('.tbl-wrap'); if (w && w.scrollWidth > w.clientWidth + 1) out.scroll++; if (getComputedStyle(tb).display === 'block') out.block++;
        tb.querySelectorAll('td, tbody th').forEach(c => { const cb = c.getBoundingClientRect(); if (cb.right > vw + 0.5) out.wide++; }); }); return out; });
    ok(r.over <= 0 && r.wide === 0 && r.scroll === 0 && r.block === r.n, t + ' on a phone: ' + r.n + ' tables, none wider than the screen, none scrolling sideways');
  }
  await P.go('ecmo_circuit');
  const stk = await pp.evaluate(() => { const t = document.querySelectorAll('.learn-body .edu-tbl.stk')[1], tr = t.querySelector('tbody tr'), td = tr.querySelectorAll('td');
    return { cols: t.getAttribute('data-cols'), rowDisp: getComputedStyle(tr).display, lab: getComputedStyle(td[0], '::before').content, lab2: getComputedStyle(td[1], '::before').content, attr: td[0].getAttribute('data-label'), headGone: getComputedStyle(t.querySelector('thead')).position === 'absolute', border: parseFloat(getComputedStyle(tr).borderTopWidth), thW: parseFloat(getComputedStyle(tr.querySelector('th')).fontWeight) }; });
  ok(stk.cols === '4' && stk.rowDisp === 'grid' && stk.lab === '"Where"' && stk.lab2 === '"Typical"' && stk.attr === 'Where' && stk.headGone && stk.border >= 1 && stk.thW >= 600, 'the pressures table on a phone: each row a card, its cells labelled Where, Typical…, the header row kept for screen readers only');
  await P.go('ecmo_intro');
  const two = await pp.evaluate(() => { const t = Array.from(document.querySelectorAll('.learn-body .edu-tbl.stk')).filter(x => x.getAttribute('data-cols') === '2')[0]; return t ? getComputedStyle(t.querySelector('td'), '::before').content : 'none-found'; });
  ok(two === 'none' || two === 'normal', 'a two-column table needs no labels: the term, then its meaning');
  for (const t of ['vent_settings', 'drips_vaso', 'hemo_shock', 'basics']) { const okT = await pp.evaluate((x) => { try { window.__pft.setMode('learn', { topic: x }); return true; } catch (e) { return false; } }, t); await pp.waitForTimeout(220);
    const r = await pp.evaluate(() => ({ over: document.documentElement.scrollWidth - document.documentElement.clientWidth, n: document.querySelectorAll('.learn-body .edu-tbl.stk').length, scroll: Array.from(document.querySelectorAll('.learn-body .tbl-wrap.stk-wrap')).filter(w => w.scrollWidth > w.clientWidth + 1).length }));
    ok(okT && r.over <= 0 && r.scroll === 0, 'tables elsewhere in the guide stack too (' + t + ': ' + r.n + ')'); }
  await P.go('ecmo_vv');
  const eq = await pp.evaluate(() => { const vw = document.documentElement.clientWidth; let wide = 0, scroll = 0; document.querySelectorAll('.eq-card').forEach(c => { if (c.getBoundingClientRect().right > vw + 0.5) wide++; const s = c.querySelector('.eq-scroll'); if (s.scrollWidth > s.clientWidth + 1) scroll++; }); return { wide: wide, scroll: scroll, n: document.querySelectorAll('.eq-card').length, terms: document.querySelectorAll('[data-eq="sao2"] .eq-term').length }; });
  ok(eq.n === 10 && eq.wide === 0 && eq.scroll === 0 && eq.terms >= 2, 'ten equations fit a phone without scrolling: long ones break before = or +');
  await P.go('ecmo_check'); await P.click('[data-ecx-ex]');
  const chk = await pp.evaluate(() => { const vw = document.documentElement.clientWidth; const g = document.querySelector('[data-ecx-grp="circuit"] .ck-grid'); const cols = getComputedStyle(g).gridTemplateColumns.split(' ').length;
    return { over: document.documentElement.scrollWidth - vw, cols: cols, wide: Array.from(document.querySelectorAll('.ecx-check *')).filter(e => e.getBoundingClientRect().right > vw + 0.5).length, font: parseFloat(getComputedStyle(document.querySelector('[data-ecx-in="flow"]')).fontSize), mode: document.querySelector('[data-ecx-in="flow"]').getAttribute('inputmode') }; });
  ok(chk.over <= 0 && chk.wide === 0 && chk.cols === 3 && chk.font >= 16 && chk.mode === 'decimal', 'the check on a phone: three compact fields to a row (v8.30), a number pad, 16 px type so the page does not zoom, nothing off the edge');
  ok(await P.count('.ecx-find') >= 5 && await P.count('.ecx-derived .ecx-d') === 9, 'the example reads the same on a phone');
  await P.go('ecmo_console');
  const con = await pp.evaluate(() => { const vw = document.documentElement.clientWidth; const g = document.querySelector('.ecx-tiles:not(.two)'); return { over: document.documentElement.scrollWidth - vw, cols: getComputedStyle(g).gridTemplateColumns.split(' ').length, wide: Array.from(document.querySelectorAll('.ecx-cons *')).filter(e => e.getBoundingClientRect().right > vw + 0.5).length, h: Math.min.apply(null, Array.from(g.querySelectorAll('.ecx-tile')).map(e => e.getBoundingClientRect().height)) }; });
  ok(con.over <= 0 && con.wide === 0 && con.cols === 2 && con.h >= 44, 'the console on a phone: two tiles to a row, each a comfortable target');
  await P.click('[data-ecx-devb="cardiohelp"]'); await P.click('[data-ecx-tile="svo2"]');
  ok(await P.attr('[data-ecx-info]', 'data-ecx-info') === 'svo2' && /recirculation/.test(await P.txt('[data-ecx-info]')) && await P.over() <= 0, 'a tap on SvO2 explains it');
  await P.go('ecmo_labs'); await P.click('[data-ecx-lab="pfhb"] summary');
  ok(await P.over() <= 0 && await pp.evaluate(() => Array.from(document.querySelectorAll('.ecx-labs *')).filter(e => e.getBoundingClientRect().right > document.documentElement.clientWidth + 0.5).length) === 0, 'the labs on a phone: nothing off the edge');
  await P.ctx.close();

  /* ---------------------------------------------------------------- dark */
  const K = await open(FULL, 1100, 850, 'dark'), kp = K.pg;
  await K.go('ecmo_check'); await K.click('[data-ecx-ex]');
  const dk = await kp.evaluate(() => { const lum = (c) => { const m = c.match(/[\d.]+/g).map(Number); return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]; }; const f = document.querySelector('.ecx-find'), t = f.querySelector('.ecx-ft');
    return { bg: lum(getComputedStyle(f).backgroundColor), ink: lum(getComputedStyle(t).color), out: lum(getComputedStyle(document.querySelector('.ecx-out')).backgroundColor) }; });
  ok(dk.bg < 90 && dk.ink > 180 && dk.out < 90, 'dark theme: the reading is light on dark');
  await K.go('ecmo_vv');
  const dq = await kp.evaluate(() => { const lum = (c) => { const m = c.match(/[\d.]+/g).map(Number); return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]; }; const c = document.querySelector('.eq-card'); return { bg: lum(getComputedStyle(c).backgroundColor), ink: lum(getComputedStyle(c.querySelector('.eq-line')).color) }; });
  ok(dq.bg < 90 && dq.ink > 180, 'dark theme: the equations too');
  await K.go('ecmo_console');
  const pn = await kp.evaluate(() => getComputedStyle(document.querySelector('.ecx-panel')).backgroundColor);
  ok(/13, 26, 36/.test(pn), 'the console panel keeps its own dark face in either theme');
  await K.ctx.close();

  /* ---------------------------------------------------------------- the shared edition is unchanged in scope, and gains the phone tables */
  const S = await open(SHARED, 390, 800), sp = S.pg;
  await sp.evaluate(() => window.__pft.setMode('learn', { topic: 'ecmo_check' })); await sp.waitForTimeout(200);
  ok(await S.count('[data-ecx]') === 0 && await S.count('.learn-body[data-topic="ecmo_check"]') === 0, 'the shared edition does not hold the ECMO pages');
  await S.go('ventilation');
  const sh = await sp.evaluate(() => ({ over: document.documentElement.scrollWidth - document.documentElement.clientWidth, n: document.querySelectorAll('.learn-body .edu-tbl.stk').length, block: Array.from(document.querySelectorAll('.learn-body .edu-tbl.stk')).filter(t => getComputedStyle(t).display === 'block').length }));
  ok(sh.over <= 0 && sh.n === sh.block, 'its tables stack on a phone as well (' + sh.n + ' on the ventilation page)');
  await S.ctx.close();

  ok(errs.length === 0, 'no page errors: ' + errs.slice(0, 3).join(' | '));
  console.log('e2e24 ' + passes + ' passed, ' + fails + ' failed');
  await browser.close(); process.exit(fails ? 1 : 0);
})();
