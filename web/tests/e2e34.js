// v8.34 in the browser: Ask. A question goes to an AI engine of the reader's choosing: inside Claude through the page's own
// access to Claude, elsewhere with the reader's own key to Anthropic, OpenAI, Google, any OpenAI-compatible service or an
// engine on the reader's computer. This test stands in for those services with a local stub that speaks the three request
// forms and records what it is sent, so it can check that a key travels only in a header, to the address shown, and is kept
// on the device only when asked; that an answer is drawn as text; and that a question that looks like it names a patient is
// held back. The key used here is a made-up test value. No real service is contacted.
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const path = require('path'), fs = require('fs'), http = require('http');
const DIST = path.resolve(__dirname, '..', 'dist');
let fails = 0, passes = 0;
const ok = (c, m) => { if (c) passes++; else { fails++; console.log('FAIL:', m); } };
const full = fs.readFileSync(path.join(DIST, 'PulmCritDaddy_standalone.html'), 'utf8'), shared = fs.readFileSync(path.join(DIST, 'PulmCritDaddy_shared.html'), 'utf8');
const inject = (html, js) => { const a = '<div class="app">'; if (html.indexOf(a) < 0) throw new Error('no app mark'); return html.replace(a, '<script>' + js + '</script>\n' + a); };
const TESTKEY = 'test-key-not-real', ANSWER = 'Short answer first.\n\n- **Transudate** if none of the three is met\n- Exudate if any one is\n\n<img src=x onerror="window.__xss=1"> <script>window.__xss=2</script>';
/* a page as it is inside Claude: the page is handed a way to ask Claude, and needs no key */
const CLAUDE = 'window.__asked=[];window.claude={use:function(n){return Promise.resolve(n==="sample"?function(input,o){window.__asked.push(input);if(o&&o.onText)o.onText({text:"Par",delta:"Par"});return Promise.resolve({text:"Claude answers here.",truncated:false});}:null);}};';
const PAGES = { '/': full, '/claude.html': inject(full, CLAUDE), '/shared.html': shared };
const site = http.createServer((q, r) => { const p = q.url.split('?')[0]; if (PAGES[p]) { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end(PAGES[p]); } else { r.writeHead(404); r.end('no'); } });
/* the stand-in services */
const seen = [];
const api = http.createServer((q, r) => {
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,POST,OPTIONS' };
  if (q.method === 'OPTIONS') { r.writeHead(204, cors); r.end(); return; }
  let body = ''; q.on('data', d => { body += d; }); q.on('end', () => {
    let j = null; try { j = JSON.parse(body); } catch (e) { /* none */ } seen.push({ method: q.method, url: q.url, headers: q.headers, body: j });
    const send = (code, obj, wait) => setTimeout(() => { r.writeHead(code, Object.assign({ 'content-type': 'application/json' }, cors)); r.end(JSON.stringify(obj)); }, wait || 0);
    const u = q.url.split('?')[0];
    if (u === '/openai/models') return send(200, { data: [{ id: 'stub-1' }, { id: 'stub-2' }] });
    if (u === '/openai/chat/completions') { if (q.headers.authorization !== 'Bearer ' + TESTKEY) return send(401, { error: { message: 'Incorrect API key provided.' } }); if (j && j.model === 'limit') return send(429, { error: { message: 'Rate limit reached.' } });
      return send(200, { choices: [{ message: { role: 'assistant', content: j && j.messages.length > 2 ? 'A second answer.' : ANSWER } }] }, j && j.model === 'slow' ? 2500 : 0); }
    if (u === '/anthropic/messages') return send(200, { content: [{ type: 'text', text: 'From the Anthropic form.' }] });
    if (u === '/gemini/models') return send(200, { models: [{ name: 'models/gem-1', supportedGenerationMethods: ['generateContent'] }, { name: 'models/embed-1', supportedGenerationMethods: ['embedContent'] }] });
    if (u === '/gemini/models/gem-1:generateContent') return send(200, { candidates: [{ content: { role: 'model', parts: [{ text: 'From the Gemini form.' }] } }] });
    send(404, { error: { message: 'No such path.' } }); });
});

(async () => {
  await new Promise(res => site.listen(0, res)); await new Promise(res => api.listen(0, res));
  const base = 'http://127.0.0.1:' + site.address().port, API = 'http://127.0.0.1:' + api.address().port;
  const b = await chromium.launch(); const errs = [];
  const open = async (url, w, h, scheme) => { const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: w < 500, colorScheme: scheme || 'light' }), pg = await ctx.newPage();
    pg.on('pageerror', e => errs.push(e.message.slice(0, 160))); await pg.goto(base + url); await pg.waitForSelector('[data-home]'); await pg.waitForTimeout(250);
    return { pg, ctx, attr: (s, a) => pg.$eval(s, (e, a) => e.getAttribute(a), a).catch(() => null), count: (s) => pg.$$eval(s, a => a.length), mode: () => pg.evaluate(() => document.documentElement.getAttribute('data-mode')),
      text: (s) => pg.$eval(s, e => e.innerText.replace(/\s+/g, ' ').trim()).catch(() => ''), over: () => pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
      click: (s) => pg.click(s).then(() => pg.waitForTimeout(200)), store: () => pg.evaluate(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); o[k] = localStorage.getItem(k); } return JSON.stringify(o); }),
      ask: async (q) => { await pg.fill('#ask-q', q); await pg.click('[data-ask-send]'); }, done: () => pg.waitForFunction(() => !document.querySelector('[data-ask-stop]') && !document.querySelector('[data-ask-wait]'), null, { timeout: 8000 }).then(() => pg.waitForTimeout(100)) }; };
  const use = async (A, engine, addr, model, key) => { if (!(await A.count('[data-ask-settings]'))) await A.click('[data-ask-change]'); await A.pg.selectOption('#ask-engine', engine); await A.pg.waitForTimeout(150);
    if (addr != null) await A.pg.fill('#ask-base', addr); if (model != null) await A.pg.fill('#ask-model', model); if (key != null) await A.pg.fill('#ask-key', key); await A.pg.waitForTimeout(100); };
  try {
    /* ---------------------------------------------------------------- the way in, and the page before anything is set */
    const A = await open('/', 1280, 900);
    ok(await A.count('[data-home-ask]') === 1 && await A.pg.$eval('#ask', e => !e.hidden && e.getAttribute('aria-label')) === 'Ask an AI engine a question' && /except a question you choose to send from Ask/.test(await A.text('.home-foot')), 'home: a row for Ask beside the library, a button in the header, and the foot says what Ask sends');
    ok(await A.pg.$$eval('header.top .vw', a => a.map(e => e.getAttribute('data-view')).join()) === 'home,pulm,cc,calcs,labs,lib' && await A.attr('[data-home-parts]', 'data-home-parts') === '4', 'the four parts and the header are as they were');
    await A.click('[data-home-ask]');
    ok(await A.mode() === 'ask' && await A.count('[data-ask-warn] li') === 3 && /leaves this device/.test(await A.text('[data-ask-warn]')) && /No patients/i.test(await A.text('[data-ask-warn]')) && /Unchecked/i.test(await A.text('[data-ask-warn]')), 'Ask opens with three plain warnings: where the question goes, no patients, unchecked');
    ok(await A.attr('.ask-engine', 'data-ask-ready') === 'false' && await A.count('[data-ask-settings]') === 1 && await A.pg.$$eval('#ask-engine option', a => a.map(o => o.value).join()) === 'anthropic,openai,gemini,openrouter,local,other', 'with nothing set up the settings are open: six engines, from Anthropic to any OpenAI-compatible service');
    ok(await A.attr('#ask-key', 'type') === 'password' && await A.attr('#ask-key', 'autocomplete') === 'off' && await A.pg.$eval('[data-ask-set="remember"]', e => e.checked) === false && await A.pg.$eval('#ask-base', e => e.value) === 'https://api.anthropic.com/v1' && await A.pg.$eval('#ask-model', e => e.value) === 'claude-sonnet-5-5', 'the key box hides what is typed and is not offered to the browser to save; keeping the key is off to begin with');
    const before = seen.length; await A.ask('What are Light’s criteria?');
    ok(seen.length === before && await A.count('[data-ask-turn]') === 0 && /Choose an engine first/.test(await A.text('[data-ask-note]')) && await A.pg.$eval('#ask-q', e => e.value) === 'What are Light’s criteria?', 'asking with no engine sends nothing, says why, and keeps the question');

    /* ---------------------------------------------------------------- an OpenAI-compatible service */
    await use(A, 'other', API + '/openai', 'stub-1', TESTKEY);
    ok(await A.attr('.ask-engine', 'data-ask-ready') === 'true' && /held for this visit only/.test(await A.text('[data-ask-summary]')) && (await A.store()).indexOf(TESTKEY) < 0, 'once an address, a name and a key are given it is ready; the key is in the page only, not in the device’s storage');
    await A.click('[data-ask-list]'); await A.pg.waitForFunction(() => document.querySelectorAll('#ask-models option').length === 2, null, { timeout: 5000 });
    ok(seen[seen.length - 1].url === '/openai/models' && seen[seen.length - 1].headers.authorization === 'Bearer ' + TESTKEY && /2 engines listed/.test(await A.text('[data-ask-note]')), 'the service can be asked for its list of engines');
    await A.click('[data-ask-done]'); await A.ask('What are Light’s criteria for a pleural effusion?'); await A.done();
    const r1 = seen[seen.length - 1];
    ok(r1.method === 'POST' && r1.url === '/openai/chat/completions' && r1.headers.authorization === 'Bearer ' + TESTKEY && r1.url.indexOf(TESTKEY) < 0 && r1.body.model === 'stub-1' && r1.body.messages.length === 2 && r1.body.messages[0].role === 'system' && /clinician/.test(r1.body.messages[0].content) && /never invent a citation/.test(r1.body.messages[0].content) && r1.body.messages[1].content === 'What are Light’s criteria for a pleural effusion?', 'the question goes as a chat request to the address given, the key in a header and never in the address, with the house rules ahead of it');
    ok(await A.count('[data-ask-turn]') === 1 && /Short answer first/.test(await A.text('[data-ask-a="0"]')) && await A.count('[data-ask-a="0"] ul li') === 2 && await A.text('[data-ask-a="0"] li b') === 'Transudate', 'the answer is drawn: paragraphs, a list, a word in bold');
    ok(await A.count('[data-ask-a="0"] img, [data-ask-a="0"] script') === 0 && /<img src=x/.test(await A.text('[data-ask-a="0"]')) && await A.pg.evaluate(() => window.__xss) === undefined, 'markup in an answer is shown as the text it is and never runs');
    ok(/Nobody has checked it/.test(await A.text('.ask-under')) && /Another service · stub-1/i.test(await A.text('[data-ask-a="0"] .ask-by')) && await A.count('[data-ask-copy]') === 1, 'every answer says which engine wrote it and that nobody has checked it');
    const hits = await A.pg.$$eval('[data-ask-hit]', a => a.map(e => e.getAttribute('data-ask-hit')));
    ok(hits.length >= 1 && hits.length <= 3 && hits.indexOf('calc_lights') >= 0, 'under it, the pages of the guide on the same words (' + hits.join() + ')');
    await A.ask('And if the protein ratio is borderline?'); await A.done();
    const r2 = seen[seen.length - 1];
    ok(r2.body.messages.length === 4 && r2.body.messages[1].role === 'user' && r2.body.messages[2].role === 'assistant' && /Short answer first/.test(r2.body.messages[2].content) && r2.body.messages[3].content === 'And if the protein ratio is borderline?' && /A second answer/.test(await A.text('[data-ask-a="1"]')), 'a second question carries the first exchange with it');
    await A.click('[data-ask-hit="calc_lights"]');
    ok(await A.mode() === 'learn' && await A.count('.learn-body[data-topic="calc_lights"]') === 1, 'a page under an answer opens');
    await A.pg.click('#ask'); await A.pg.waitForTimeout(200);
    ok(await A.mode() === 'ask' && await A.count('[data-ask-turn]') === 2, 'coming back, the conversation is still there for the visit');

    /* ---------------------------------------------------------------- a question that may name a patient is held back */
    const n0 = seen.length; await A.ask('Dose for MRN 12345678 with a creatinine of 3?');
    ok(seen.length === n0 && await A.count('[data-ask-phi]') === 1 && await A.count('[data-ask-turn]') === 2 && await A.pg.$eval('#ask-q', e => e.value) === 'Dose for MRN 12345678 with a creatinine of 3?', 'a question with a record number in it is not sent: the page says why and keeps it for editing');
    await A.click('[data-ask-edit]'); ok(await A.count('[data-ask-phi]') === 0 && seen.length === n0, 'Edit puts the reader back in the box');
    await A.ask('Born 03/14/1961, what is the predicted FEV1?'); ok(await A.count('[data-ask-phi]') === 1 && seen.length === n0, 'a date of birth is caught too');
    await A.click('[data-ask-sure]'); await A.done(); ok(seen.length === n0 + 1 && await A.count('[data-ask-turn]') === 3, 'the reader can say it identifies no one and send it');

    /* ---------------------------------------------------------------- when the service says no */
    await use(A, 'other', null, null, 'wrong-test-key'); await A.click('[data-ask-done]'); await A.ask('Is this key right?'); await A.done();
    ok(/refused the key/.test(await A.text('[data-ask-turn="3"] [data-ask-err]')) && /Incorrect API key/.test(await A.text('[data-ask-turn="3"] [data-ask-err]')) && await A.count('[data-ask-turn="3"] [data-ask-copy]') === 0, 'a refused key is said plainly, with the service’s own words');
    await use(A, 'other', null, 'limit', TESTKEY); await A.click('[data-ask-done]'); await A.ask('Too many?'); await A.done();
    ok(/reached its limit/.test(await A.text('[data-ask-turn="4"] [data-ask-err]')), 'so is a limit');
    await use(A, 'other', 'http://127.0.0.1:9/v1', 'stub-1', TESTKEY); await A.click('[data-ask-done]'); await A.ask('Anyone there?'); await A.done();
    ok(/did not reach the service/.test(await A.text('[data-ask-turn="5"] [data-ask-err]')), 'and an address that does not answer');
    await use(A, 'other', API + '/openai', 'slow', TESTKEY); await A.click('[data-ask-done]'); await A.pg.fill('#ask-q', 'Take your time.'); await A.pg.click('[data-ask-send]'); await A.pg.waitForSelector('[data-ask-stop]');
    ok(await A.count('[data-ask-wait]') === 1 && await A.count('[data-ask-send]') === 0, 'while an engine is thinking the button is Stop');
    await A.click('[data-ask-stop]'); await A.done();
    ok(/Stopped/.test(await A.text('[data-ask-turn="6"] [data-ask-err]')) && await A.count('[data-ask-send]') === 1, 'Stop stops it');
    await A.click('[data-ask-clear]'); ok(await A.count('[data-ask-turn]') === 0 && await A.count('[data-ask-example]') === 4, 'Clear empties the conversation and the examples return');
    await A.click('[data-ask-example]'); ok((await A.pg.$eval('#ask-q', e => e.value)).length > 20 && seen[seen.length - 1].body.messages[seen[seen.length - 1].body.messages.length - 1].content === 'Take your time.', 'an example fills the box and sends nothing by itself');

    /* ---------------------------------------------------------------- the other two forms */
    await use(A, 'anthropic', API + '/anthropic', 'claude-test', TESTKEY); await A.click('[data-ask-done]'); await A.ask('In the Anthropic form?'); await A.done();
    const ra = seen[seen.length - 1];
    ok(ra.url === '/anthropic/messages' && ra.headers['x-api-key'] === TESTKEY && ra.headers['anthropic-version'] === '2023-06-01' && ra.headers['anthropic-dangerous-direct-browser-access'] === 'true' && !ra.headers.authorization && ra.body.model === 'claude-test' && ra.body.max_tokens > 0 && /clinician/.test(ra.body.system) && ra.body.messages[ra.body.messages.length - 1].role === 'user' && /From the Anthropic form/.test(await A.text('[data-ask-a="0"]')), 'Anthropic: the Messages form, the key and the browser header as its documentation asks');
    await use(A, 'gemini', API + '/gemini', '', TESTKEY); await A.click('[data-ask-list]'); await A.pg.waitForFunction(() => document.querySelector('#ask-model').value === 'gem-1', null, { timeout: 5000 });
    ok(await A.pg.$$eval('#ask-models option', a => a.map(o => o.value).join()) === 'gem-1', 'Google: the list keeps only engines that can answer, and fills an empty name with the first');
    await A.click('[data-ask-done]'); await A.ask('In the Gemini form?'); await A.done();
    const rg = seen[seen.length - 1];
    ok(rg.url === '/gemini/models/gem-1:generateContent' && rg.headers['x-goog-api-key'] === TESTKEY && rg.url.indexOf('key=') < 0 && /clinician/.test(rg.body.system_instruction.parts[0].text) && rg.body.contents.map(c => c.role).join() === 'user,model,user' && /From the Gemini form/.test(await A.text('[data-ask-a="1"]')), 'Google: generateContent, the key in a header and not in the address, the turns as user and model');
    ok(seen.every(x => x.url.indexOf(TESTKEY) < 0), 'no request ever carried the key in its address');

    /* ---------------------------------------------------------------- what the device keeps */
    const st = JSON.parse(JSON.parse(await A.store())['pft.ask.v1']);
    ok(st.engine === 'gemini' && st.models.gemini === 'gem-1' && st.bases.other === API + '/openai' && st.keys === undefined && (await A.store()).indexOf(TESTKEY) < 0, 'the device keeps the engine, its address and its name; not the key');
    await A.pg.reload(); await A.pg.waitForSelector('[data-home]'); await A.pg.click('#ask'); await A.pg.waitForTimeout(250);
    ok(await A.pg.$eval('#ask-engine', e => e.value) === 'gemini' && await A.pg.$eval('#ask-key', e => e.value) === '' && await A.attr('.ask-engine', 'data-ask-ready') === 'false' && await A.count('[data-ask-turn]') === 0, 'after closing the page the key and the conversation are gone; the choice of engine is remembered');
    await A.pg.fill('#ask-key', TESTKEY); await A.pg.check('[data-ask-set="remember"]'); await A.pg.waitForTimeout(100);
    ok((await A.store()).indexOf(TESTKEY) >= 0 && /kept on this device/.test(await A.text('[data-ask-summary]')), 'asked to, the device keeps the key, and the page says so');
    await A.pg.reload(); await A.pg.waitForSelector('[data-home]'); await A.pg.click('#ask'); await A.pg.waitForTimeout(250);
    ok(await A.attr('.ask-engine', 'data-ask-ready') === 'true' && await A.count('[data-ask-settings]') === 0, 'and it is ready on the next visit');
    await A.click('[data-ask-change]'); await A.click('[data-ask-forget]');
    ok((await A.store()).indexOf(TESTKEY) < 0 && await A.attr('.ask-engine', 'data-ask-ready') === 'false', 'Forget the key takes it off the device at once');
    await use(A, 'local', null, 'llama-test', null);
    ok(await A.count('#ask-key') === 0 && await A.attr('.ask-engine', 'data-ask-ready') === 'true' && /runs on this computer/.test(await A.text('[data-ask-summary]')) && await A.pg.$eval('#ask-base', e => e.value) === 'http://localhost:11434/v1', 'an engine on the reader’s own computer needs no key');
    await A.ctx.close();

    /* ---------------------------------------------------------------- inside Claude */
    const C = await open('/claude.html', 1280, 900);
    await C.pg.click('#ask'); await C.pg.waitForFunction(() => document.querySelector('[data-ask]') && document.querySelector('[data-ask]').getAttribute('data-ask-engine') === 'claude', null, { timeout: 5000 });
    ok(await C.attr('.ask-engine', 'data-ask-ready') === 'true' && await C.count('[data-ask-settings]') === 0 && /Claude, through this page. No key is needed/.test(await C.text('[data-ask-summary]')), 'inside Claude the page asks Claude itself: ready at once, no key');
    const nApi = seen.length; await C.ask('How is driving pressure measured?'); await C.done();
    const asked = await C.pg.evaluate(() => window.__asked);
    ok(seen.length === nApi && asked.length === 1 && asked[0].length === 1 && asked[0][0].role === 'user' && /clinician/.test(asked[0][0].content) && /How is driving pressure measured\?$/.test(asked[0][0].content) && /Claude answers here/.test(await C.text('[data-ask-a="0"]')) && /^Claude/i.test(await C.text('[data-ask-a="0"] .ask-by')), 'the question goes through the page to Claude with the same rules, and no outside service is called');
    await C.click('[data-ask-change]'); ok(await C.pg.$$eval('#ask-engine option', a => a.map(o => o.value).join()) === 'claude,anthropic,openai,gemini,openrouter,local,other' && await C.count('#ask-key') === 0, 'Claude through the page heads the list there');
    await C.ctx.close();

    /* ---------------------------------------------------------------- on a phone, in the dark, and in the shared edition */
    const P = await open('/', 390, 844, 'dark');
    await P.click('[data-home-ask]'); const o1 = await P.over();
    await use(P, 'other', API + '/openai', 'stub-1', TESTKEY); await P.click('[data-ask-done]'); await P.ask('What are Light’s criteria for a pleural effusion?'); await P.done();
    ok(o1 <= 0 && await P.over() <= 0 && await P.pg.$eval('.tb[aria-current="page"]', e => e.getAttribute('data-tab')) === 'home' && await P.pg.$eval('[data-ask-a="0"] p', e => { const c = getComputedStyle(e).color.match(/\d+/g).map(Number); return (c[0] + c[1] + c[2]) / 3 > 150; }), 'phone, dark: nothing is wider than the screen, Home stays lit, the answer is light on dark');
    await P.ctx.close();
    const S = await open('/shared.html', 1280, 900);
    ok(await S.pg.$eval('#ask', e => e.hidden) === true && await S.count('[data-home-ask]') === 0, 'the shared edition has no Ask');
    await S.ctx.close();
    ok(errs.length === 0, 'no console errors: ' + errs.slice(0, 3).join(' | '));
  } catch (e) { fails++; console.error(e); }
  await b.close(); site.close(); api.close();
  console.log('e2e34: ' + passes + ' passed, ' + fails + ' failed');
  process.exit(fails ? 1 : 0);
})();
