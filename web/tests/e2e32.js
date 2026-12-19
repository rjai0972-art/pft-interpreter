// v8.32 in the browser: the drive joystick of the navigator's scope view, in place of the Advance and Withdraw buttons.
// Push and hold to glide (up advances, down withdraws); tilted to a side it aims the tip there for as long as it is held,
// so up-and-right goes into the opening on the right; the glide goes on through the page's redraw at a new airway; the
// arrows on it give one step when tapped, however slowly, and a slide from an arrow takes the joystick; "Invert drive"
// swaps the joystick's up and down, "Invert steering" swaps the pad's, and both are kept.
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const path = require('path');
const FILE = process.env.PFT_URL || ('file://' + path.join(__dirname, '..', 'dist', 'PulmCritDaddy_standalone.html'));
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  // the page draws slowly here, so waits count the frames drawn and speeds are read per frame; switches are pressed from
  // inside the page; the joystick and its arrows get real pointer input
  const record = (page) => page.evaluate(() => { window.__fr = 0; window.__seq = []; window.__log = []; const t = () => { window.__fr++; const tr = document.querySelector('.an-tree'), a = tr && tr.getAttribute('data-at'); if (a && window.__seq[window.__seq.length - 1] !== a) window.__seq.push(a);
    const dq = document.querySelector('[data-3d-depth]'), m = dq && /([\d.]+) cm into/.exec(dq.textContent), sk = document.querySelector('[data-3d-stick]'); window.__log.push([a, m ? parseFloat(m[1]) : null, !!(sk && sk.classList.contains('on'))]); if (window.__log.length > 4000) window.__log.shift(); requestAnimationFrame(t); }; requestAnimationFrame(t); });
  const open = async (opts) => { const ctx = await browser.newContext(opts); const page = await ctx.newPage(); page.setDefaultTimeout(120000); page.errs = []; page.on('pageerror', e => page.errs.push(String(e)));
    await page.goto(FILE); await page.waitForSelector('[data-home]'); await page.evaluate(() => window.__pft.setMode('learn', { topic: 'tree' })); await page.waitForSelector('[data-3d-stick]'); await record(page);
    return page; };
  const kit = (page) => {
    const K = {};
    K.frames = async (n) => { const f0 = await page.evaluate(() => window.__fr); await page.waitForFunction((a) => window.__fr >= a, f0 + (n || 2), { timeout: 90000 }); };
    K.press = async (sel) => { await page.evaluate((s) => document.querySelector(s).dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window })), sel); await K.frames(2); };
    K.at = () => page.locator('.an-tree').getAttribute('data-at');
    K.depth = async () => { const t = await page.locator('[data-3d-depth]').textContent(); const m = /([\d.]+) cm into/.exec(t); return m ? parseFloat(m[1]) : NaN; };
    K.centre = async (sel) => { const b = await page.locator(sel || '[data-3d-stick]').boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2, b.width]; };
    K.knob = () => page.evaluate(() => { const k = document.querySelector('.an-stick-knob'); return [parseFloat(k.style.left), parseFloat(k.style.top), document.querySelector('[data-3d-stick]').classList.contains('on')]; });
    K.aim = () => page.evaluate(() => window.__pft.t3Aim());
    K.seq = () => page.evaluate(() => window.__seq.slice());
    K.mark = () => page.evaluate(() => { window.__log = []; });
    // cm per frame drawn while the joystick was held, over the frames since the mark, within one airway
    K.rate = () => page.evaluate(() => { const L = window.__log.filter(r => r[2] && r[1] !== null); if (L.length < 3 || L.some(r => r[0] !== L[0][0])) return { n: L.length, rate: NaN, at: L.length ? L[L.length - 1][0] : null }; return { n: L.length, rate: (L[L.length - 1][1] - L[0][1]) / (L.length - 1), at: L[0][0], from: L[0][1], to: L[L.length - 1][1] }; });
    K.hold = async (dx, dy, n) => { const [cx, cy] = await K.centre(); await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx + dx, cy + dy, { steps: 4 }); if (n) await K.frames(n); };
    K.push = async (dx, dy, n) => { await K.mark(); await K.hold(dx, dy, n); const r = await K.rate(); await page.mouse.up(); await K.frames(2); return r; };
    K.until = async (fn, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await fn()) return true; await page.waitForTimeout(250); } return false; };
    K.restart = async () => { await K.press('[data-3d-restart]'); await page.waitForSelector('.an-tree[data-at="trachea"]'); await page.evaluate(() => { window.__seq = ['trachea']; }); await K.frames(2); };
    return K;
  };
  const page = await open({ viewport: { width: 1000, height: 760 } }), K = kit(page);
  await K.restart();

  // ---- what is there
  const ui = await page.evaluate(() => ({ stick: document.querySelectorAll('[data-3d-stick]').length, fwd: document.querySelectorAll('[data-3d-fwd]').length, back: document.querySelectorAll('[data-3d-back]').length, fwdUp: !!document.querySelector('.an-stick-nub.up[data-3d-fwd]'), backDown: !!document.querySelector('.an-stick-nub.down[data-3d-back]'), old: [...document.querySelectorAll('.an-sim button')].filter(b => /Advance|Withdraw/.test(b.textContent)).length, inv: document.querySelector('[data-3d-invert]').checked, invS: document.querySelector('[data-3d-invert-steer]').checked, pad: !!document.querySelector('[data-3d-pad]'), labels: [...document.querySelectorAll('.an-ctl-t')].map(e => e.textContent).join(), tips: document.querySelectorAll('[data-3d-stick][title], [data-3d-stick] [title], [data-3d-stick][data-tip], [data-3d-stick] [data-tip]').length }));
  ok(ui.stick === 1 && ui.pad && ui.labels === 'Steer,Drive' && ui.old === 0, 'a drive joystick stands beside the steering pad, in place of the Advance and Withdraw buttons');
  ok(ui.fwd === 1 && ui.back === 1 && ui.fwdUp && ui.backDown && !ui.inv && !ui.invS, 'its upper arrow advances and its lower arrow withdraws; both invert switches start off');
  ok(ui.tips === 0, 'nothing on the joystick opens a hover note over it');
  // ---- a tap on an arrow is one step, however slow the tap
  const tap = async (sel, ms) => { const [x, y] = await K.centre(sel); await page.mouse.move(x, y); await page.mouse.down(); if (ms) await page.waitForTimeout(ms); await page.mouse.up(); await K.frames(2); };
  const n0 = (await K.aim()).steps, d0 = await K.depth(); await tap('[data-3d-fwd]'); const d1 = await K.depth(); await tap('[data-3d-fwd]', 1500); const d2 = await K.depth(); await tap('[data-3d-back]'); await tap('[data-3d-back]'); const d3 = await K.depth();
  ok(Math.abs(d1 - d0 - 0.5) < 0.06 && Math.abs(d2 - d1 - 0.5) < 0.06 && Math.abs(d3 - d0) < 0.06 && (await K.aim()).steps === n0 + 4, 'a tap on an arrow is one step of half a centimetre, and a slow tap is still one step and no glide (' + [d0, d1, d2, d3].join(' → ') + ')');
  // ---- a slide that starts on an arrow takes the joystick, and its end adds no step
  { const [ax, ay] = await K.centre('[data-3d-fwd]'); const dq = await K.depth(); await page.mouse.move(ax, ay); await page.mouse.down(); await page.mouse.move(ax + 12, ay + 2, { steps: 3 }); await page.mouse.move(ax, ay, { steps: 3 }); await K.frames(4); const on = (await K.knob())[2], dh = await K.depth(); await page.mouse.up(); await K.frames(3); const a = await K.aim();
    ok(on && dh > dq + 0.8 && a.steps === n0 + 4, 'a slide from an arrow takes the joystick and glides; letting go on the arrow adds no step (' + dq + ' → ' + dh + ', steps ' + (a.steps - n0) + ')'); }
  await K.restart();
  // ---- push and hold: it glides, faster when pushed further, and stops when let go
  await K.mark(); await K.hold(0, -12, 3); const k1 = await K.knob(), slow = await K.rate(); await page.mouse.up(); await K.frames(2);
  await K.mark(); await K.hold(0, -30, 3); const k2 = await K.knob(), fast = await K.rate(); await page.mouse.up(); await K.frames(2);
  const d4 = await K.depth(); await K.frames(3); const d5 = await K.depth(); const k3 = await K.knob();
  ok(slow.rate > 0.05 && fast.rate > slow.rate * 1.5, 'held up it advances, and faster the further it is pushed (' + slow.rate.toFixed(2) + ' against ' + fast.rate.toFixed(2) + ' cm a frame)');
  ok(k1[2] && k1[1] < 50 && k2[1] < k1[1] && !k3[2] && Math.abs(k3[0] - 50) < 1 && Math.abs(k3[1] - 50) < 1, 'the knob follows the hand and springs back to the middle');
  ok(Math.abs(d5 - d4) < 0.06, 'let go, the scope stays where it is');
  const back = await K.push(0, 15, 2);
  ok(back.rate < -0.05 && back.at === 'trachea', 'held down it withdraws (' + back.from + ' → ' + back.to + ')');
  ok(Math.abs((await K.aim()).yaw) < 1e-6, 'pushed straight up and down, it does not turn the view');
  // ---- to the carina; held straight it waits for an opening; tilted to the right it aims there and enters the right main bronchus
  await K.hold(0, -30, 0);
  ok(await K.until(async () => /Steer into an opening/.test(await page.locator('[data-3d-hint]').textContent()) && !(await page.locator('[data-3d-hint]').isHidden()), 60000), 'at the carina, held straight, it stops and asks for an opening');
  ok(await K.at() === 'trachea', 'and stays in the trachea');
  await page.evaluate(() => { window.__seq = ['trachea']; });
  { const [cx, cy] = await K.centre(); await page.mouse.move(cx + 22, cy - 22, { steps: 3 }); }
  ok(await K.until(async () => (await K.seq()).length > 1, 40000), 'tilted up and to the right it aims the tip and enters an opening');
  const k4 = await K.knob();
  ok((await K.seq())[1] === 'rmb', 'the right main bronchus: right on the joystick is right on the screen (' + (await K.seq()).join(' → ') + ')');
  ok(k4[2] && (await page.locator('[data-3d-stick]').count()) === 1, 'the joystick is still held after the page was redrawn for the new airway');
  ok(await K.until(async () => (await K.seq()).length > 2 || ((await K.at()) === 'rmb' && (await K.depth()) > 0.8), 30000), 'and the glide goes on in the new airway without letting go (' + (await K.seq()).join(' → ') + ')');
  ok((await K.aim()).yaw > 0.3, 'while it is held to the right the view stays turned to the right');
  await page.mouse.up();
  ok(await K.until(async () => Math.abs((await K.aim()).yaw) < 1e-6 && !(await K.knob())[2], 30000), 'let go, the view straightens again');
  // ---- held up and to the left all the way from the top, it goes into the left main bronchus
  await K.restart(); await K.hold(-22, -22, 0);
  ok(await K.until(async () => (await K.seq()).length > 1, 90000), 'held up and to the left from the top of the trachea, it reaches the carina and goes in');
  ok((await K.seq())[1] === 'lmb', 'the left main bronchus (' + (await K.seq()).join(' → ') + ')');
  await page.mouse.up(); await K.frames(2);
  // ---- back out the same way
  await page.evaluate(() => { window.__seq = [document.querySelector('.an-tree').getAttribute('data-at')]; });
  await K.hold(0, 30, 0); ok(await K.until(async () => (await K.seq()).indexOf('trachea') > 0, 120000), 'held down it backs out into the trachea (' + (await K.seq()).join(' → ') + ')'); await page.mouse.up(); await K.frames(2);
  // ---- invert the drive: down advances, up withdraws; the arrows swap; it is kept
  await K.restart();
  await K.press('[data-3d-invert]');
  const iv = await page.evaluate(() => ({ attr: document.querySelector('[data-3d-stick]').getAttribute('data-inverted'), fwdDown: !!document.querySelector('.an-stick-nub.down[data-3d-fwd]'), backUp: !!document.querySelector('.an-stick-nub.up[data-3d-back]'), n: document.querySelectorAll('[data-3d-fwd]').length, pref: window.localStorage.getItem('pft.nav.stickInvert') }));
  ok(iv.attr === '1' && iv.fwdDown && iv.backUp && iv.n === 1 && iv.pref === 'true', 'with "Invert drive" on, the lower arrow is the one that advances, and the choice is stored');
  for (let i = 0; i < 7; i++) await K.press('[data-3d-fwd]');   // to the middle of the trachea, with room both ways
  const e1 = await K.push(0, 15, 2), e2 = await K.push(0, -15, 2);
  ok(e1.rate > 0.05 && e2.rate < -0.05 && e2.at === 'trachea', 'inverted: down advances and up withdraws (' + e1.from + ' → ' + e1.to + ', then ' + e2.from + ' → ' + e2.to + ')');
  const f0 = await K.depth(); await tap('[data-3d-fwd]'); ok(Math.abs((await K.depth()) - f0 - 0.5) < 0.06, 'the arrow that advances still advances by one step');
  await page.evaluate(() => document.querySelector('.an-3d-wrap.scope canvas').focus()); const g0 = await K.depth(); await page.keyboard.press('ArrowUp'); await K.frames(2); ok((await K.depth()) > g0, 'the ↑ key still advances');
  // ---- invert the steering: the pad's knob goes down to look up
  { const [px, py, pw] = await K.centre('[data-3d-pad]'); const dragPad = async (dy) => { await page.mouse.move(px, py); await page.mouse.down(); await page.mouse.move(px, py + dy, { steps: 3 }); await page.mouse.up(); await K.frames(1); return (await K.aim()).pitch; };
    const padTop = () => page.evaluate(() => parseFloat(document.querySelector('.an-pad-knob').style.top));
    const pUp = await dragPad(-pw * 0.25), pDown = await dragPad(pw * 0.25), top0 = await padTop();
    await K.press('[data-3d-invert-steer]');
    const top1 = await padTop(), same = (await K.aim()).pitch, qDown = await dragPad(pw * 0.25), top2 = await padTop(), qUp = await dragPad(-pw * 0.25);
    ok(pUp > 0.3 && pDown < -0.3 && top0 > 55, 'the steering pad as it was: the knob up looks up, down looks down (' + pUp.toFixed(2) + ', ' + pDown.toFixed(2) + ')');
    ok(Math.abs(same - pDown) < 1e-6 && top1 < 45, 'switching "Invert steering" on leaves the view where it is and moves the knob to where that aim now sits');
    ok(qDown > 0.3 && qUp < -0.3 && top2 > 55, 'with it on, the knob down looks up and up looks down, and the knob stays under the hand (' + qDown.toFixed(2) + ', ' + qUp.toFixed(2) + ')');
    ok(await page.evaluate(() => window.localStorage.getItem('pft.nav.padInvert')) === 'true' && (await page.locator('[data-3d-pad]').getAttribute('data-inverted')) === '1', 'and that choice is stored too'); }
  await page.reload(); await page.waitForSelector('[data-home]'); await page.evaluate(() => window.__pft.setMode('learn', { topic: 'tree' })); await page.waitForSelector('[data-3d-stick]'); await record(page);
  ok(await page.locator('[data-3d-invert]').isChecked() && (await page.locator('[data-3d-stick]').getAttribute('data-inverted')) === '1' && await page.locator('[data-3d-invert-steer]').isChecked() && (await page.locator('[data-3d-pad]').getAttribute('data-inverted')) === '1', 'both inversions are still on after the page is opened again');
  await K.press('[data-3d-invert]'); await K.press('[data-3d-invert-steer]');
  ok(await page.evaluate(() => !!document.querySelector('.an-stick-nub.up[data-3d-fwd]') && document.querySelector('[data-3d-pad]').getAttribute('data-inverted') === '0' && window.localStorage.getItem('pft.nav.stickInvert') === 'false' && window.localStorage.getItem('pft.nav.padInvert') === 'false'), 'and off again when the switches are cleared');
  ok(page.errs.length === 0, 'no page errors: ' + page.errs.slice(0, 2).join(' | '));
  await page.context().close();

  // ---- a phone: by touch, and the controls fit the width
  const ph = await open({ viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }), P = kit(ph);
  await P.restart();
  await ph.evaluate(() => document.querySelector('[data-3d-stick]').scrollIntoView({ block: 'center' })); await P.frames(2);
  const fit = await ph.evaluate(() => { const r = document.querySelector('[data-3d-stick]').getBoundingClientRect(), p = document.querySelector('[data-3d-pad]').getBoundingClientRect(), e = document.querySelector('[data-3d-ebus]').getBoundingClientRect(); return { over: document.documentElement.scrollWidth - window.innerWidth, w: r.width, in: r.left >= 0 && r.right <= window.innerWidth && e.left >= 0 && e.right <= window.innerWidth, apart: r.left >= p.right || p.left >= r.right || r.top >= p.bottom }; });
  ok(fit.over <= 1 && fit.in && fit.w >= 72 && fit.apart, 'on a phone the joystick is whole, beside the pad, with the EBUS button, and the page does not scroll sideways');
  const cdp = await ph.context().newCDPSession(ph); const [tx, ty] = await P.centre(); const h0 = await P.depth(); const y0 = await ph.evaluate(() => window.scrollY);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: tx, y: ty }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: tx, y: ty - 14 }] }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: tx, y: ty - 30 }] });
  await P.frames(3); const h1 = await P.depth(); const held = (await P.knob())[2];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await P.frames(2);
  const after = await ph.evaluate(() => ({ on: document.querySelector('[data-3d-stick]').classList.contains('on'), y: window.scrollY }));
  ok(held && h1 > h0 + 0.5, 'a finger held up on the joystick advances the scope (' + h0 + ' → ' + h1 + ')');
  ok(!after.on && Math.abs(after.y - y0) < 2, 'lifting the finger stops it, and the page did not scroll under the finger');
  { const b = await ph.locator('[data-3d-fwd]').boundingBox(); const t0d = await P.depth(); await ph.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); await P.frames(2); const t1d = await P.depth();
    ok(Math.abs(t1d - t0d - 0.5) < 0.06, 'a finger tap on an arrow is one step (' + t0d + ' → ' + t1d + ')'); }
  ok(ph.errs.length === 0, 'no page errors on the phone: ' + ph.errs.slice(0, 2).join(' | '));
  console.log('e2e32: ' + pass + ' passed, ' + fail + ' failed');
  await browser.close(); process.exit(fail ? 1 : 0);
})();
