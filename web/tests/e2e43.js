// v8.44 in the browser: the ACLS buddy's tree and checklists. The algorithm drawn as a tree beside the card, with the step
// the code is at lit and counting down, through a code that crosses from one side to the other. The to-do list: items
// that go when tapped, fall overdue, are named in the rhythm-check card, are set aside and put back; the reader's own
// items, kept for the next code. The ten reversible causes ticked off, put back, finished and begun again. Then a phone
// (the card first, the buttons before the tree), and both themes' contrast in the drawing and the lists.
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const path = require('path');
const URL = 'file://' + path.resolve(__dirname, '..', 'dist', 'PulmCritDaddy_standalone.html');
let fails = 0, passes = 0; const ok = (c, m) => { if (c) passes++; else { fails++; console.log('FAIL:', m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ' — got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b));
const INIT = () => { const d = new Date(); d.setHours(14, 2, 10, 0); const t0 = d.getTime(); const off = () => { try { return +(localStorage.getItem('__off') || 0); } catch (e) { return 0; } };
  window.__pftNow = () => t0 + off(); window.__osc = 0; window.__vib = 0;
  class FakeAC { constructor() { this.state = 'running'; this.destination = {}; } get currentTime() { return performance.now() / 1000; } resume() { return Promise.resolve(); }
    createOscillator() { window.__osc++; return { type: '', frequency: { value: 0 }, connect() { }, start() { }, stop() { } }; } createGain() { return { gain: { setValueAtTime() { }, exponentialRampToValueAtTime() { } }, connect() { } }; } }
  window.AudioContext = FakeAC; try { Object.defineProperty(navigator, 'vibrate', { value: () => { window.__vib++; return true; }, configurable: true }); } catch (e) { /* no buzz to count */ } };
(async () => {
  const b = await chromium.launch(); const errs = [];
  const open = async (w, h) => { const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: w < 500, permissions: ['clipboard-read', 'clipboard-write'] }), pg = await ctx.newPage();
    await pg.addInitScript(INIT); pg.on('pageerror', e => errs.push(e.message.slice(0, 160))); await pg.goto(URL); await pg.waitForSelector('[data-home]'); await pg.waitForTimeout(150);
    await pg.evaluate(() => window.__pft.setMode('learn', { topic: 'acls_buddy' })); await pg.waitForSelector('[data-acls]'); return pg; };
  const tap = async (pg, sel) => { await pg.$eval(sel, e => e.click()); await pg.waitForTimeout(40); };
  const act = (pg, k) => tap(pg, '[data-acls] [data-ac-do="' + k + '"]');
  const adv = async (pg, s) => { await pg.evaluate((s) => localStorage.setItem('__off', String(+(localStorage.getItem('__off') || 0) + s * 1000)), s); await pg.waitForTimeout(1150); };
  /* the tree and the lists, read off the page */
  const tree = (pg) => pg.$eval('[data-acls]', f => { const t = f.querySelector('[data-ac-tree]'), q = (s) => f.querySelector(s); if (!t) return null;
    return { at: t.getAttribute('data-ac-tree'), cur: Array.from(t.querySelectorAll('.ac-node.cur')).map(n => n.getAttribute('data-ac-node')).join(), left: q('#ac-tree-left') ? q('#ac-tree-left').textContent : null,
      seen: Array.from(t.querySelectorAll('.ac-node[data-seen]')).filter(n => n.getAttribute('data-ac-node') !== 'check' && +n.getAttribute('data-seen') > 0).map(n => n.getAttribute('data-ac-node') + ':' + n.getAttribute('data-seen')).join(),
      side: Array.from(t.querySelectorAll('.ac-side.on')).map(x => x.getAttribute('data-ac-side')).join(), nodes: t.querySelectorAll('.ac-node').length, label: t.getAttribute('aria-label') }; });
  const list = (pg) => pg.$eval('[data-acls]', f => { const q = (s) => f.querySelector(s), all = (s) => Array.from(f.querySelectorAll(s));
    return { open: all('[data-ac-item]').map(x => x.getAttribute('data-ac-item') + (x.getAttribute('data-over') === '1' ? '!' : '')).join(), count: q('[data-ac-todo-count]') ? q('[data-ac-todo-count]').textContent : null,
      closed: q('[data-ac-closed]') ? +q('[data-ac-closed]').getAttribute('data-ac-closed') : 0, still: q('[data-ac-still]') ? q('[data-ac-still]').textContent : null,
      causes: q('[data-ac-causes]') ? +q('[data-ac-causes]').getAttribute('data-ac-causes') : null, ccount: q('[data-ac-causes-count]') ? q('[data-ac-causes-count]').textContent : null, cover: !!q('.ac-causes.over'),
      checked: all('[data-ac-cause-back]').map(x => x.getAttribute('data-ac-cause-back')).join(), log: q('[data-ac-log]') ? +q('[data-ac-log]').getAttribute('data-ac-log') : 0, first: q('[data-ac-log] li') ? q('[data-ac-log] li span:last-child').textContent : null }; });
  try {
    /* ---------------------------------------------------------------- the tree beside the card */
    const pg = await open(1280, 900); let t = await tree(pg), l;
    ok(t && t.at === 'start' && t.cur === 'start' && t.nodes === 8 && /The code is at: before the start\.$/.test(t.label) && await pg.getAttribute('.ac-main', 'data-ac-view') === 'tree', 'on a wide screen the tree is shown: eight steps, the start lit');
    const lay = await pg.evaluate(() => { const r = (s) => document.querySelector(s).getBoundingClientRect(), c = r('.ac-now'), x = r('.ac-treebox'); return { beside: x.left >= c.right && Math.abs(x.top - c.top) < 4, w: Math.round(x.width), svg: Math.round(r('.ac-tree').width) }; });
    ok(lay.beside && lay.w >= 300 && lay.w <= 352 && lay.svg >= 280, 'it stands beside the card (' + JSON.stringify(lay) + ')');
    ok(await pg.$eval('.ac-tree', s => !/AHA|©|American Heart/.test(s.textContent) && /is a rhythm check: the rhythm picks the side/.test(s.textContent)), 'and carries its own key and no mark of the Association');
    ok(!(await pg.$('[data-ac-todo]')) && !(await pg.$('[data-ac-causes]')), 'before the start there are no lists');
    await act(pg, 'start'); t = await tree(pg); l = await list(pg);
    ok(t.at === 'check' && t.cur === 'check' && t.left === null, 'start: the rhythm check is lit');
    ok(l.open === 'o2,pads,access,capno,airway' && l.count === '5 open. Tap when done.' && l.closed === 0 && l.causes === 10 && l.ccount === '10 to check' && await pg.$eval('.ac-causes', d => d.open), 'the to-do list has five open items; the ten causes are open to tick');
    await adv(pg, 20); await act(pg, 'shock'); t = await tree(pg); l = await list(pg);
    ok(t.at === 's1' && t.cur === 's1' && t.left === '02:00' && t.side === 'shock' && t.seen === 's1:1', 'shock 1: the access step is lit on the shock side, counting down');
    ok(l.open === 'o2,access,capno,airway' && l.closed === 1, 'the pads close by themselves once a rhythm has been read');
    await adv(pg, 35); ok((await tree(pg)).left === '01:25' && await pg.$eval('#ac-left', e => e.textContent) === '01:25' && (await list(pg)).open === 'o2,access,capno,airway', 'the tree counts down with the card; at 55 seconds nothing is overdue');
    const v0 = await pg.evaluate(() => window.__vib); await adv(pg, 25); l = await list(pg);
    ok(l.open === 'o2!,access,capno,airway' && /4 open, 1 overdue/.test(l.count) && await pg.$eval('[data-ac-item="o2"]', e => /still open/i.test(e.textContent)) && await pg.evaluate((v) => window.__vib > v, v0), 'past one minute oxygen is marked overdue, with an alert');
    await tap(pg, '[data-ac-done="o2"]'); l = await list(pg); ok(l.open === 'access,capno,airway' && l.first === 'Done: Oxygen and bag-mask ventilation' && l.closed === 2, 'a tap and it is gone, and in the record');
    await adv(pg, 60); l = await list(pg); t = await tree(pg);
    ok(t.at === 'check' && t.cur === 'check' && t.side === 'shock' && l.open === 'access!,capno,airway' && /^Still to do: IV or IO access$/.test(l.still), 'at the two-minute call the card names what is still to do');
    await act(pg, 'access'); l = await list(pg); ok(l.open === 'capno,airway' && l.still === null && l.first === 'IV or IO access', 'access ticked: gone from the list and from the card');
    await act(pg, 'shock'); t = await tree(pg); ok(t.at === 's2' && t.seen === 's1:1,s2:1' && await pg.$eval('[data-ac-node="s1"] .ac-ns', e => /✓/.test(e.textContent)), 'shock 2: the epinephrine step is lit and the first is ticked');
    await tap(pg, '[data-ac-skip="airway"]'); l = await list(pg); ok(l.open === 'capno' && l.first === 'Set aside: Advanced airway placed' && l.closed === 4, 'an item can be set aside');
    await tap(pg, '[data-ac-closed] summary');
    eq(await pg.$$eval('[data-ac-closed-item]', a => a.map(x => x.getAttribute('data-ac-closed-item') + (x.querySelector('[data-ac-back]') ? '+' : '') + ':' + x.textContent.replace(/Put back$/, '').replace(/^.*\. (?=[A-Z])/, ''))),
      ['o2+:Done.', 'pads:Closed by the record.', 'access+:Done.', 'airway+:Set aside.'], 'Dealt with lists the four, and how each was closed');
    const n0 = (await list(pg)).log; await tap(pg, '[data-ac-back="airway"]'); l = await list(pg); ok(l.open === 'capno,airway' && l.log === n0 - 1 && await pg.$eval('[data-ac-closed]', d => d.open), 'Put back returns it to the list and takes its line out of the record');

    /* ---------------------------------------------------------------- the reader's own items */
    await tap(pg, '[data-ac-own] summary'); await pg.fill('#ac-own', '  Family   updated '); await tap(pg, '[data-ac-own-add]'); l = await list(pg);
    ok(l.open === 'capno,airway,own:Family updated' && await pg.$eval('[data-ac-own]', d => d.open && d.getAttribute('data-ac-own') === '1'), 'an item of the reader’s own joins the list');
    eq(await pg.evaluate(() => JSON.parse(localStorage.getItem('pcd.aclslist.v1'))), ['Family updated'], 'and is kept on the device, tidied');
    await pg.fill('#ac-own', 'Family updated'); await tap(pg, '[data-ac-own-add]'); await pg.fill('#ac-own', 'Labs sent'); await pg.press('#ac-own', 'Enter'); await pg.waitForTimeout(60);
    eq(await pg.evaluate(() => JSON.parse(localStorage.getItem('pcd.aclslist.v1'))), ['Family updated', 'Labs sent'], 'the same item is not added twice; Enter adds too');
    await tap(pg, '[data-ac-own-del="Labs sent"]'); ok((await list(pg)).open === 'capno,airway,own:Family updated', 'Remove takes one off');
    await tap(pg, '[data-ac-done="own:Family updated"]'); l = await list(pg); ok(l.open === 'capno,airway' && l.first === 'Done: Family updated', 'an own item is ticked like the others');

    /* ---------------------------------------------------------------- the reversible causes */
    eq(await pg.$$eval('[data-ac-cause]', a => a.map(x => x.querySelector('b').textContent)), ['Hypovolaemia', 'Hypoxia', 'Hydrogen ion (acidosis)', 'Hypokalaemia or hyperkalaemia', 'Hypothermia', 'Tension pneumothorax', 'Tamponade', 'Toxins', 'Thrombosis in the lung', 'Thrombosis in a coronary artery'], 'the ten causes, each a button');
    ok(await pg.$$eval('[data-ac-cause] .ac-fine', a => a.length === 10 && a.every(x => x.textContent.length > 10)) && await pg.$eval('.ac-causes', e => /prompt of where to look, not a treatment/.test(e.textContent)), 'each with a line of where to look, said to be this guide’s own');
    await tap(pg, '[data-ac-cause="hypoxia"]'); await tap(pg, '[data-ac-cause="tension"]'); l = await list(pg);
    ok(l.causes === 8 && l.ccount === '8 to check' && l.checked === 'hypoxia,tension' && l.first === 'Reversible cause checked: Tension pneumothorax' && !(await pg.$('[data-ac-cause="hypoxia"]')), 'a ticked cause leaves the list, is named under Checked and in the record');
    await tap(pg, '[data-ac-cause-back="hypoxia"]'); l = await list(pg); ok(l.causes === 9 && l.checked === 'tension' && !!(await pg.$('[data-ac-cause="hypoxia"]')), 'and can be put back');
    await adv(pg, 120); l = await list(pg);   // 02:20 + 2:00 = 04:20: the two minutes are up and the four-minute items are due
    ok(l.cover && /9 to check, still open/.test(l.ccount) && l.open === 'capno!,airway!' && l.still === 'Still to do: Waveform capnography connected · Advanced airway placed · Reversible causes (9 left)', 'at four minutes the open causes are called with the rest, in the card');
    for (const c of ['hypovol', 'hypoxia', 'acid', 'potassium', 'cold', 'tamponade', 'toxins', 'pe']) await tap(pg, '[data-ac-cause="' + c + '"]');
    l = await list(pg); ok(l.causes === 1 && /Reversible causes \(1 left\)$/.test(l.still), 'the card keeps count as they go');
    await adv(pg, 3); await tap(pg, '[data-ac-cause="mi"]'); l = await list(pg);
    ok(l.causes === 0 && l.ccount === 'all ten checked' && !l.cover && await pg.$eval('[data-ac-causes-all]', e => /All ten checked by 04:23\./.test(e.textContent)) && !/Reversible causes/.test(l.still || ''), 'all ten ticked: the list says so, with the time, and the card stops naming them');
    await tap(pg, '[data-ac-causes-again]'); l = await list(pg); ok(l.causes === 10 && l.first === 'Reversible causes: checking again', 'Check again opens all ten once more');

    /* ---------------------------------------------------------------- across to the other side, ROSC, the record */
    await act(pg, 'noshock'); t = await tree(pg); ok(t.at === 'n1' && t.side === 'noshock' && t.seen === 's1:1,s2:1,n1:1' && t.left === '02:00', 'no shock: the tree crosses to the other side, at epinephrine');
    await adv(pg, 120); await act(pg, 'noshock'); ok((await tree(pg)).at === 'n2', 'then the reversible causes');
    await adv(pg, 120); await act(pg, 'shock'); t = await tree(pg); ok(t.at === 's2' && t.seen === 's1:1,s2:2,n1:1,n2:1' && /×2/.test(await pg.$eval('[data-ac-node="s2"]', e => e.getAttribute('data-seen') === '2' ? '×2' : '')), 'a shockable rhythm again: back to the shock side at its epinephrine step, which has now been passed twice');
    await adv(pg, 5); await tap(pg, '[data-ac-copy]'); await pg.waitForTimeout(150); const clip = await pg.evaluate(() => navigator.clipboard.readText());
    ok(/\n01:20 {2}14:03:30 {2}Done: Oxygen and bag-mask ventilation\n/.test(clip) && /\n02:20 {2}14:04:30 {2}Done: Family updated\n/.test(clip) && /Reversible cause checked: Thrombosis in a coronary artery\n/.test(clip) && /Reversible causes: checking again\n/.test(clip) && !/Set aside/.test(clip), 'the copied record carries the ticks, with their times (and not the line that was put back)');
    await act(pg, 'rosc'); t = await tree(pg); ok(t.at === 'rosc' && t.cur === 'rosc' && !(await pg.$('[data-ac-todo]')) && !(await pg.$('[data-ac-causes]')), 'ROSC: its step is lit, and the lists rest');
    await act(pg, 'rearrest'); l = await list(pg); ok((await tree(pg)).at === 'check' && l.open === 'capno!,airway!' && l.causes === 10, 'a second arrest: the lists come back as they were');

    /* ---------------------------------------------------------------- the switch, and what a new code keeps */
    await tap(pg, '[data-ac-sound="tree"]'); ok(!(await pg.$('[data-ac-tree]')) && await pg.getAttribute('.ac-main', 'data-ac-view') === 'card' && await pg.$eval('[data-ac-sound="tree"]', e => e.textContent === 'Tree off' && e.getAttribute('aria-checked') === 'false'), 'Tree off: the card alone');
    ok(await pg.evaluate(() => JSON.parse(localStorage.getItem('pcd.aclssound.v1')).tree) === false, 'and the choice is remembered');
    await tap(pg, '[data-ac-sound="tree"]'); ok(!!(await pg.$('[data-ac-tree]')), 'Tree on: it is back');
    await tap(pg, '[data-ac-clear]'); await tap(pg, '[data-ac-clear]'); await pg.reload(); await pg.waitForSelector('[data-home]'); await pg.evaluate(() => { localStorage.setItem('__off', '0'); window.__pft.setMode('learn', { topic: 'acls_buddy' }); }); await pg.waitForSelector('[data-acls]');
    await act(pg, 'start'); l = await list(pg); ok(l.open === 'o2,pads,access,capno,airway,own:Family updated' && l.causes === 10, 'a new code, after a reload: the five items, the reader’s own, and all ten causes');
    await tap(pg, '[data-ac-own] summary'); await tap(pg, '[data-ac-own-del="Family updated"]'); await tap(pg, '[data-ac-clear]'); await tap(pg, '[data-ac-clear]');

    /* ---------------------------------------------------------------- a phone */
    const ph = await open(393, 852);
    ok(!(await ph.$('[data-ac-tree]')) && await ph.$eval('[data-ac-sound="tree"]', e => e.textContent === 'Tree off'), 'phone: the card alone until the tree is asked for');
    await act(ph, 'start'); await act(ph, 'shock'); await adv(ph, 70);
    ok(await ph.$eval('.ac-causes', d => !d.open) && (await list(ph)).open === 'o2!,access,capno,airway', 'phone: the causes are folded until opened; the to-do list is open');
    let m = await ph.evaluate(() => ({ over: document.documentElement.scrollWidth - window.innerWidth, small: Array.from(document.querySelectorAll('.ac-itemgo, .ac-skip, .ac-causes > summary')).filter(x => x.getBoundingClientRect().height < 44).length }));
    ok(m.over <= 0 && m.small === 0, 'phone: the list does not spill sideways and its buttons are at least 44 px tall ' + JSON.stringify(m));
    await tap(ph, '.ac-causes summary'); m = await ph.evaluate(() => ({ over: document.documentElement.scrollWidth - window.innerWidth, n: document.querySelectorAll('[data-ac-cause]').length, small: Array.from(document.querySelectorAll('.ac-cause')).filter(x => x.getBoundingClientRect().height < 44).length }));
    ok(m.over <= 0 && m.n === 10 && m.small === 0, 'phone: the ten causes open, each at least 44 px tall');
    await tap(ph, '[data-ac-sound="tree"]'); await ph.evaluate(() => document.querySelector('[data-acls]').scrollIntoView({ block: 'start' })); await ph.waitForTimeout(120);
    m = await ph.evaluate(() => { const r = (s) => document.querySelector(s).getBoundingClientRect(); return { card: r('.ac-now').top, rhythm: r('.ac-rhythm').top, rb: r('.ac-rhythm').bottom, tree: r('.ac-treebox').top, drugs: r('.ac-drugs').top, tiles: r('.ac-tiles').top, w: Math.round(r('.ac-tree').width), over: document.documentElement.scrollWidth - window.innerWidth,
      tasks: getComputedStyle(document.querySelector('.ac-tasks') || document.body).display, fs: parseFloat(getComputedStyle(document.querySelector('.ac-nt')).fontSize) * r('.ac-tree').width / 340 }; });
    ok(m.card < m.rhythm && m.rhythm < m.tree && m.tree < m.drugs && m.drugs < m.tiles && m.rb < 480 && m.tree < 520 && m.w >= 300 && m.over <= 0, 'phone, tree on: the card, then the three buttons, then the tree (all starting on the first screen), then the drugs ' + JSON.stringify(m));
    ok(m.fs >= 11.5, 'phone: the tree’s titles are drawn at ' + m.fs.toFixed(1) + ' px');
    ok((await tree(ph)).at === 's1' && (await tree(ph)).left === '00:50', 'phone: the lit step counts down');
    await tap(ph, '[data-ac-sound="tree"]'); await tap(ph, '[data-ac-clear]'); await tap(ph, '[data-ac-clear]');

    /* ---------------------------------------------------------------- both themes */
    const lum = (c) => { const v = c.match(/\d+(\.\d+)?/g).map(Number).slice(0, 3).map(x => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
    const con = (p) => { const x = lum(p[0]), y = lum(p[1]); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
    for (const theme of ['light', 'dark']) {
      const dk = await open(1280, 900); await dk.evaluate((th) => { localStorage.setItem('__off', '0'); document.documentElement.setAttribute('data-theme', th); }, theme); await act(dk, 'start'); await act(dk, 'shock'); await adv(dk, 125);
      /* words in the drawing against the shape they sit in (or the drawing's ground); words in the lists against their own ground */
      const inTree = () => dk.$$eval('.ac-tree text', a => a.map(e => { const g = e.closest('.ac-node'), shape = g ? g.querySelector('rect, path') : null; return [getComputedStyle(e).fill, shape ? getComputedStyle(shape).fill : getComputedStyle(e.closest('svg')).backgroundColor, e.textContent.slice(0, 18)]; }));
      const inList = (sel) => dk.$$eval(sel, a => a.map(e => { let bg = e; while (bg && /rgba\(0, 0, 0, 0\)|transparent/.test(getComputedStyle(bg).backgroundColor)) bg = bg.parentElement; return [getComputedStyle(e).color, getComputedStyle(bg || document.body).backgroundColor, e.textContent.slice(0, 18)]; }));
      let cs = await inTree(); await act(dk, 'shock'); await adv(dk, 2); cs = cs.concat(await inTree());
      cs = cs.concat(await inList('.ac-itemtx b, .ac-fine, .ac-late, .ac-skip, .ac-todo h5, .ac-todo .fine, .ac-causes summary b, .ac-cause b, .ac-closed summary, .ac-own summary, .ac-treehead h5, .ac-treehead .fine'));
      await tap(dk, '[data-ac-cause="cold"]'); await adv(dk, 240); cs = cs.concat(await inList('.ac-still, .ac-chk, .ac-checked b, .ac-causes .fine'));
      const low = cs.filter(p => con(p) < 4.5);
      ok(cs.length >= 90 && low.length === 0, theme + ' theme: the words of the tree and of the lists are readable (lowest ' + Math.min.apply(null, cs.map(con)).toFixed(1) + ' of ' + cs.length + '; low: ' + low.slice(0, 6).map(p => con(p).toFixed(1) + ' ' + p[2]).join(' | ') + ')');
      await tap(dk, '[data-ac-clear]'); await tap(dk, '[data-ac-clear]'); }
    ok(errs.length === 0, 'no console errors: ' + errs.slice(0, 3).join(' | '));
  } catch (e) { fails++; console.error(e); }
  await b.close(); console.log('e2e43: ' + passes + ' passed, ' + fails + ' failed'); process.exit(fails ? 1 : 0);
})();
