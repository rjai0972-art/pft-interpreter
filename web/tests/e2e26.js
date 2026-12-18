// v8.23 in the browser: the ECMO circuit drawn closer to the thing (tubing with moving blood, a pump head full of blood, a
// membrane that brightens it, a heart that beats), the lab's monitor as a pump console with each console's labels, and the
// ventilator's screen with its settings along the foot and the makers' names for its modes. Only failures print.
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const path = require('path');
const FULL = 'file://' + path.resolve(__dirname, '..', 'dist', 'PulmCritDaddy_standalone.html');
let fails = 0, passes = 0;
const ok = (c, m) => { if (c) passes++; else { fails++; console.log('FAIL:', m); } };
const mk = (pg) => ({ txt: (sel) => pg.$eval(sel, e => e.textContent), count: (sel) => pg.locator(sel).count(), attr: (sel, a) => pg.getAttribute(sel, a),
  over: () => pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
  /* v8.30: the lab opens on its cases; these checks are of the drawing and the console, so they start from the open circuit */
  go: async (t) => { await pg.evaluate((x) => window.__pft.setMode('learn', { topic: x }), t); await pg.waitForSelector('.learn-body[data-topic="' + t + '"]'); if (t === 'ecmo_lab' && await pg.locator('[data-ecmolab][data-ec-view="shelf"]').count()) { await pg.locator('[data-ec-pick="sandbox"]').first().click(); await pg.waitForSelector('[data-ecmolab][data-ec-view="play"]'); } await pg.waitForTimeout(200); },
  click: async (sel) => { await pg.click(sel); await pg.waitForTimeout(140); },
  tile: (n) => pg.evaluate((n) => { const t = document.querySelector('[data-ecmolab] [data-tile="' + n + '"]'); return t ? { v: parseFloat(t.querySelector('.vsc-v').textContent.replace('−', '-')), label: t.getAttribute('data-pc-label'), k: t.querySelector('.vsc-k').textContent, state: t.getAttribute('data-pc-state'), alarm: t.classList.contains('alarm'), off: t.classList.contains('off'), text: t.textContent } : null; }, n),
  dur: (sel) => pg.$eval(sel, e => parseFloat(getComputedStyle(e).animationDuration)),
  load: async (id) => { await pg.selectOption('[data-ec-preset]', id); await pg.waitForTimeout(300); } });
const lum = (c) => { const m = c.match(/[\d.]+/g).map(Number); return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]; };

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const errs = [];
  const open = async (w, h, extra) => { const ctx = await browser.newContext(Object.assign({ viewport: { width: w, height: h } }, extra || {})), pg = await ctx.newPage();
    pg.on('pageerror', e => errs.push(String(e))); pg.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errs.push(m.text()); });
    await pg.goto(FULL); await pg.waitForSelector('[data-home]'); return Object.assign({ pg: pg, ctx: ctx }, mk(pg)); };

  /* ---------------------------------------------------------------- the circuit drawing */
  const D = await open(1280, 900), page = D.pg;
  await D.go('ecmo_lab');
  const L = '[data-ecmolab] .ec-svg ';
  ok(await D.count(L + '.ec-tubeg') >= 3 && await page.$$eval(L + '.ec-tubeg', a => a.every(g => g.querySelectorAll('.ec-tube-wall').length === 1 && g.querySelectorAll('.ec-tube').length === 1 && g.querySelectorAll('.ec-flow').length === 2 && g.querySelectorAll('.ec-flow.dark').length === 1 && g.querySelectorAll('.ec-tube-shine').length === 1)), 'each length of tubing is a wall, the blood, two layers of moving streaks and a line of light');
  const cols = await page.evaluate(() => ({ drain: getComputedStyle(document.querySelector('[data-ecmolab] .ec-tube[data-drain]')).stroke, ret: getComputedStyle(document.querySelector('[data-ecmolab] .ec-tube[data-return]')).stroke, pump: getComputedStyle(document.querySelector('[data-ecmolab] .ec-pumpblood')).fill }));
  const rgbOf = (c) => c.match(/[\d.]+/g).map(Number);
  ok(lum(cols.drain) < lum(cols.ret) - 15 && rgbOf(cols.drain)[0] > rgbOf(cols.drain)[2] && rgbOf(cols.ret)[0] > 200 && cols.pump === cols.drain, 'venous blood is a dark red and arterial a bright one; the pump head is full of the blood that reaches it (' + cols.drain + ' / ' + cols.ret + ')');
  const g0 = await page.evaluate(() => { const svg = document.querySelector('[data-ecmolab] .ec-svg'), gr = svg.querySelector('linearGradient'), st = Array.from(gr.querySelectorAll('stop')).map(s => s.getAttribute('stop-color')), ob = svg.querySelector('.ec-oxyblood');
    return { id: gr.id, first: st[0], last: st[st.length - 1], fill: ob.getAttribute('fill'), fibres: svg.querySelectorAll('.ec-fibre').length, gas: svg.querySelectorAll('.ec-gasflow').length, drain: svg.querySelector('.ec-tube[data-drain]').getAttribute('stroke'), ret: svg.querySelector('.ec-tube[data-return]').getAttribute('stroke') }; });
  ok(g0.fill === 'url(#' + g0.id + ')' && g0.first === g0.drain && g0.last === g0.ret && g0.fibres === 17 && g0.gas === 2, 'the membrane: blood runs from the colour it arrives to the colour it leaves, through a mat of fibres, with gas moving in and out');
  ok((await page.$eval(L + '.ec-lv', e => getComputedStyle(e).animationName)) === 'ec-beat' && Math.abs(await D.dur(L + '.ec-lv') - 60 / parseFloat(await page.$eval('[data-ec-cell="Heart rate"] b', e => e.textContent))) < 0.02 && (await page.$eval(L + '.ec-lung', e => getComputedStyle(e).animationName)) === 'ec-breathe', 'the heart beats at the patient’s rate and the lungs move');
  const f0 = await D.tile('Flow'), d0 = await D.dur(L + '.ec-flow'), i0 = await D.dur(L + '.ec-impeller'), b0 = parseFloat(await D.attr(L + '.ec-blur', 'stroke-opacity'));
  await page.$eval('[data-ecmolab] input[data-ec="rpm"]', e => { e.value = '2200'; e.dispatchEvent(new Event('input', { bubbles: true })); }); await page.waitForTimeout(200);
  const f1 = await D.tile('Flow'), d1 = await D.dur(L + '.ec-flow'), i1 = await D.dur(L + '.ec-impeller'), b1 = parseFloat(await D.attr(L + '.ec-blur', 'stroke-opacity'));
  ok(f1.v < f0.v && d1 > d0 && i1 > i0 && b1 < b0, 'a slower pump: less flow, slower streaks, a slower and sharper rotor (flow ' + f0.v + ' → ' + f1.v + ', streaks ' + d0 + ' s → ' + d1 + ' s)');
  await page.$eval('[data-ecmolab] input[data-ec="sweep"]', e => { e.value = '0'; e.dispatchEvent(new Event('input', { bubbles: true })); }); await page.waitForTimeout(200);
  ok(await D.count(L + '.ec-gasflow') === 0, 'with the sweep off no gas moves');
  await page.reload(); await page.waitForSelector('[data-home]'); await D.go('ecmo_lab');

  /* ---------------------------------------------------------------- the lab's monitor: a pump console */
  ok(await D.count('[data-ec-console].pc') === 1 && await D.count('[data-ecmolab] [data-tile]') === 12 && await D.count('[data-ecmolab] .vsc-tile.big') === 2 && await D.count('[data-ecmolab] .pc-row') === 4 && await D.count('[data-ecmolab] .pc-cap') === 3, 'the monitor is a console: flow and speed large, then the pressures, the sensor and blender, and what is worked out');
  ok(/limit −100/.test((await D.tile('P drain')).text) && /limit 300/.test((await D.tile('P pre')).text) && /limit 300/.test((await D.tile('P post')).text) && /watch above 60/.test((await D.tile('ΔP')).text) && await D.count('[data-tile="Flow"] .pc-bar i') === 1, 'each pressure carries its limit and the flow a bar');
  const s0 = (await D.tile('Speed')).v;
  await D.click('[data-pc-nudge="50"]');
  ok((await D.tile('Speed')).v === s0 + 50 && +(await page.$eval('[data-ecmolab] input[data-ec="rpm"]', e => e.value)) === s0 + 50 && await page.evaluate(() => document.activeElement && document.activeElement.getAttribute('data-pc-nudge')) === '50', 'the + key turns the speed up 50 rpm, the slider follows and the key keeps the focus');
  await D.click('[data-pc-nudge="-50"]'); await D.click('[data-pc-nudge="-50"]');
  ok((await D.tile('Speed')).v === s0 - 50, 'the − key turns it down');
  ok((await D.tile('P drain')).label === 'P drain' && (await D.tile('P drain')).state === 'own' && await D.attr('[data-ec-console]', 'data-pc-devnow') === 'generic' && await D.count('[data-pc-dev] option') === 8, 'the labels start generic, with eight consoles to choose from');
  await page.selectOption('[data-pc-dev]', 'cardiohelp'); await page.waitForTimeout(150);
  let t = await D.tile('P drain');
  ok(t.label === 'pVen' && t.k === 'pVen' && (await D.tile('P pre')).k === 'pInt' && (await D.tile('P post')).k === 'pArt' && (await D.tile('Flow')).k === 'Flow (lpm)' && await D.count('[data-ecmolab] .vsc-tile.off') === 0 && await page.$eval('[data-pc-dev]', e => e.value) === 'cardiohelp' && /teaching layout, not the maker’s screen/.test(await D.txt('.pc-foot')), 'Cardiohelp: its labels in its own case, every value its own, and the foot says what this is');
  await page.selectOption('[data-pc-dev]', 'rotaflow'); await page.waitForTimeout(150);
  t = await D.tile('P drain');
  ok(t.off && t.state === 'ext' && /from another monitor/.test(t.text) && !(await D.tile('Flow')).off && await D.count('[data-ecmolab] .vsc-tile.off') === 5 && isFinite(t.v), 'Rotaflow: the pressures and the saturation are marked as coming from another monitor, their numbers still shown');
  await page.selectOption('[data-pc-dev]', 'novalung'); await page.waitForTimeout(150);
  ok((await D.tile('P drain')).k === 'p1' && (await D.tile('P pre')).k === 'p2' && (await D.tile('P post')).k === 'p3' && (await D.tile('SvO2 (drainage)')).state === 'unk', 'Novalung: p1, p2, p3');
  await D.click('[data-pc-info]');
  ok(await page.evaluate(() => document.querySelector('.learn-body').getAttribute('data-topic')) === 'ecmo_console' && await D.attr('[data-ecx-devb][aria-checked="true"]', 'data-ecx-devb') === 'novalung', 'Each value explained opens the console page, on the same console');
  await D.click('[data-ecx-devb="generic"]'); await D.go('ecmo_lab');
  ok(await D.attr('[data-ec-console]', 'data-pc-devnow') === 'generic', 'and the choice made there comes back to the lab');
  /* the troubles still read on it */
  await D.load('vv_chatter');
  ok(await D.count('[data-ecmolab] .ec-chatter') === 1 && await D.count('[data-ecmolab] g.ec-tubeg.ec-chatter .ec-tube[data-drain]') === 1 && (await D.tile('Flow')).alarm && +(await D.attr('[data-ec-alarms]', 'data-ec-alarms')) >= 1, 'a chattering line: the whole drainage tube shakes and the console alarms');
  await D.load('vv_oxyfail');
  ok(await D.count('[data-ecmolab] .ec-clot') >= 3 && (await D.tile('ΔP')).alarm, 'a failing membrane: clot in the fibres and ΔP alarming on the console');
  ok(await D.over() <= 0, 'nothing overflows');
  await D.ctx.close();

  /* VA: a ventricle that does not eject does not beat */
  const V = await open(1280, 900), vp = V.pg;
  await V.go('ecmo_lab'); await V.load('va_distension');
  ok(/closed/.test(await V.txt('[data-ec-cell="Aortic valve"] b')) && await vp.$eval('[data-ecmolab] .ec-svg', e => e.classList.contains('ec-silent')) && (await vp.$eval('[data-ecmolab] .ec-lv', e => getComputedStyle(e).animationName)) === 'none' && (await vp.$eval('[data-ecmolab] .ec-ra', e => getComputedStyle(e).animationName)) === 'ec-beat', 'VA with a closed aortic valve: the left ventricle is still while the right heart beats');
  await V.load('va_shock');
  ok(!(await vp.$eval('[data-ecmolab] .ec-svg', e => e.classList.contains('ec-silent'))) || /closed/.test(await V.txt('[data-ec-cell="Aortic valve"] b')), 'and it beats again when the valve opens');
  await V.ctx.close();

  /* reduced motion */
  const R = await open(1100, 850, { reducedMotion: 'reduce' }), rp = R.pg;
  await R.go('ecmo_lab');
  ok((await rp.$$eval('[data-ecmolab] .ec-flow, [data-ecmolab] .ec-impeller, [data-ecmolab] .ec-lv, [data-ecmolab] .ec-lung, [data-ecmolab] .ec-gasflow', a => a.every(e => getComputedStyle(e).animationName === 'none'))), 'with reduced motion asked for, nothing in the drawing moves');
  await R.ctx.close();

  /* a phone */
  const P = await open(390, 800, { hasTouch: true }), pp = P.pg;
  await P.go('ecmo_lab');
  const pc = await pp.evaluate(() => { const vw = document.documentElement.clientWidth, c = document.querySelector('[data-ec-console]'); return { over: document.documentElement.scrollWidth - vw, wide: Array.from(c.querySelectorAll('*')).filter(e => e.getBoundingClientRect().right > vw + 0.5).length, cols: getComputedStyle(c.querySelector('.pc-four')).gridTemplateColumns.split(' ').length, key: (() => { const r = c.querySelector('.pc-key').getBoundingClientRect(); return [r.width, r.height]; })(), sel: parseFloat(getComputedStyle(c.querySelector('[data-pc-dev]')).fontSize) }; });
  ok(pc.over <= 0 && pc.wide === 0 && pc.cols === 2 && pc.key[0] >= 44 && pc.key[1] >= 34, 'phone: the console fits, pressures two to a row, speed keys a full target');
  await pp.tap('[data-pc-nudge="50"]'); await pp.waitForTimeout(150); ok(/3450|3[0-9]50/.test(String((await P.tile('Speed')).v)), 'phone: a tap on + turns the speed');

  /* ---------------------------------------------------------------- the ventilator's screen */
  await P.ctx.close();
  const W = await open(1280, 900), wp = W.pg;
  await W.go('vent_sim'); await W.click('[data-plan="tube"]');
  const keys = () => wp.$$eval('[data-vs-sets] [data-vs-key]', a => a.map(b => b.getAttribute('data-vs-key') + '=' + b.querySelector('b').textContent));
  const inputs = (ks) => wp.evaluate((ks) => ks.map(k => { const e = document.querySelector('[data-ventsim] [data-vs="' + k + '"]'); return k + '=' + (k === 'fio2' ? (+e.value).toFixed(2) : String(+e.value)); }), ks);
  ok((await keys()).join() === (await inputs(['vt', 'rr', 'flow', 'peep', 'fio2'])).join() && await W.attr('[data-vs-sets]', 'data-vs-sets') === '5' && await wp.locator('[data-ventsim] [data-tile]').count() === 12, 'the screen’s foot shows what is set: VT, rate, flow, PEEP, FiO2, the same numbers as the controls');
  await wp.fill('[data-ventsim] [data-vs="vt"]', '420'); await wp.waitForTimeout(150);
  ok((await keys())[0] === 'vt=420' && /VT 420/.test(await W.txt('[data-vs-screenmode]')), 'changing the tidal volume changes its key');
  await W.click('[data-vs-key="peep"]');
  ok(await wp.evaluate(() => document.activeElement && document.activeElement.getAttribute('data-vs')) === 'peep', 'a key takes you to its control');
  ok(/^VC-AC /.test(await W.txt('[data-vs-screenmode]')) && await W.count('[data-vs-make] option') === 6 && await W.attr('[data-vs-screen]', 'data-vs-makenow') === 'generic', 'the mode is named generically at first, with six sets of names to choose from');
  await wp.selectOption('[data-vs-make]', 'pb'); await wp.waitForTimeout(100);
  ok(/^AC-VC VT 420/.test(await W.txt('[data-vs-screenmode]')) && await W.attr('[data-vs-screen]', 'data-vs-makenow') === 'pb', 'Puritan Bennett: AC-VC');
  await wp.selectOption('[data-vs-make]', 'hamilton'); await wp.waitForTimeout(100); ok(/^\(S\)CMV /.test(await W.txt('[data-vs-screenmode]')), 'Hamilton: (S)CMV');
  await wp.selectOption('[data-ventsim] [data-vs="mode"]', 'pcac'); await wp.waitForTimeout(250);
  ok(/^P-CMV Pinsp/.test(await W.txt('[data-vs-screenmode]')) && (await keys()).map(k => k.split('=')[0]).join() === 'pinsp,rr,ti,peep,fio2' && await wp.$eval('[data-vs-make]', e => e.value) === 'hamilton', 'pressure control under Hamilton’s name, with its own keys; the choice of names holds');
  await wp.selectOption('[data-vs-make]', 'drager'); await wp.selectOption('[data-ventsim] [data-vs="mode"]', 'psv'); await wp.waitForTimeout(250);
  ok(/^SPN-CPAP\/PS PS/.test(await W.txt('[data-vs-screenmode]')) && (await keys())[0].indexOf('ps=') === 0, 'pressure support under Dräger’s name');
  await wp.selectOption('[data-vs-make]', 'generic'); await wp.waitForTimeout(100); ok(/^PSV PS/.test(await W.txt('[data-vs-screenmode]')), 'and generic again');
  await W.click('[data-plan="niv"]');
  ok(await W.count('[data-vs-make]') === 0 && /BiPAP/.test(await W.txt('[data-vs-screenmode]')) && (await keys()).map(k => k.split('=')[0]).join() === 'ipap,epap,rr,ti,fio2', 'NIV keeps its own name and shows its own five settings');
  await W.click('[data-plan="hfnc"]'); ok(await W.attr('[data-vs-sets]', 'data-vs-sets') === '2', 'high flow: flow and FiO2');
  await W.click('[data-plan="o2"]'); ok(await wp.$eval('[data-vs-sets]', e => e.hidden), 'plain oxygen has no settings row');
  await W.go('vent_settings');
  const tb = await wp.evaluate(() => { const hd = Array.from(document.querySelectorAll('.learn-body > h3')).filter(h => /One mode, six names/.test(h.textContent))[0]; let el = hd; while (el && !el.matches('.tbl-wrap')) el = el.nextElementSibling; const t = el.querySelector('table'); return { cols: t.getAttribute('data-cols'), rows: t.querySelectorAll('tbody tr').length, text: t.textContent }; });
  ok(tb.cols === '6' && tb.rows === 7 && /APVcmv/.test(tb.text) && /PRVC/.test(tb.text) && /SPN-CPAP\/PS/.test(tb.text) && /AC-VC\+/.test(tb.text) && /PC-APRV/.test(tb.text) && /DuoPAP/.test(tb.text), 'the settings page has the names side by side: seven modes, five makers');
  ok(/set above PEEP on most ventilators and as a total pressure on some/.test(await W.txt('.learn-body')), 'with the warning about how an inspiratory pressure is counted');
  await W.ctx.close();
  const M = await open(390, 800, { hasTouch: true }), mp = M.pg;
  await M.go('vent_sim'); await mp.tap('[data-plan="tube"]'); await mp.waitForTimeout(250);
  const vs = await mp.evaluate(() => { const vw = document.documentElement.clientWidth, s = document.querySelector('[data-vs-screen]'), m = s.querySelector('.vsc-mode'), k = Array.from(s.querySelectorAll('.vsc-key')).map(b => b.getBoundingClientRect()); return { over: document.documentElement.scrollWidth - vw, wide: Array.from(s.querySelectorAll('*')).filter(e => e.getBoundingClientRect().right > vw + 0.5).length, clipped: m.scrollWidth > m.clientWidth + 1, oneRow: k.every(r => Math.abs(r.top - k[0].top) < 1), n: k.length, h: Math.min.apply(null, k.map(r => r.height)) }; });
  ok(vs.over <= 0 && vs.wide === 0 && !vs.clipped && vs.oneRow && vs.n === 5 && vs.h >= 44, 'phone: the screen fits, the mode line is whole, five keys in a row, each a full target');
  await M.ctx.close();

  ok(errs.length === 0, 'no page errors: ' + errs.slice(0, 3).join(' | '));
  console.log('e2e26 ' + passes + ' passed, ' + fails + ' failed');
  await browser.close(); process.exit(fails ? 1 : 0);
})();
