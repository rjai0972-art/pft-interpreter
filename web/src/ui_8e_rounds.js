/* ========================================================================== Rounds inside the guide (v8.25)
   Rounds is a reference of its own, a whole page with its own code, look and navigation, and it is being rewritten. So it is
   not ported: when its page is among this page's files (rounds/index.html, which the owner's Claude pages and, from v8.31, the
   website's page are built to look for) it runs in a frame that fills the guide under the header. The frame is made once and kept while other sections
   are shown, so Rounds stays where it was left. Two things cross the boundary, each only if the inner page still has the
   hook for it: the guide's colours (below) and the runtime that answers Rounds' Ask. Where the page is
   not there, the entries fall back to the link that opens Rounds on its own. */
const ROUNDS = { src: String((window.__PCD_ROUNDS || {}).embed || ''), ok: null, host: null, frame: null, sent: null, want: '' };
const roundsLink = () => (window.__PCD_LINKS || {}).rounds || '';
const roundsOn = () => !ED && !!ROUNDS.src && ROUNDS.ok === true;
/* is the inner page among this page's files? Only the head of the answer is read. */
function roundsProbe() {
  if (ED || !ROUNDS.src || typeof fetch !== 'function' || !/^https?:$/.test(location.protocol)) { ROUNDS.ok = false; return; }
  fetch(ROUNDS.src).then(r => { const ok = !!r.ok; try { if (r.body && r.body.cancel) r.body.cancel(); } catch (e) { /* the body is not needed */ } return ok; }).catch(() => false)
    .then(ok => { ROUNDS.ok = ok; roundsViews(); if (ok && (mode === 'home' || mode === 'lib' || mode === 'rounds' || mode === 'side')) render(); else if (ok && mode === 'learn') pgRoundsTags(); });
}
/* the header's view, present only while Rounds is */
function roundsViews() {
  const views = document.querySelector('header.top .views'), have = views && views.querySelector('.vw[data-view="rounds"]');
  document.documentElement.toggleAttribute('data-rounds', roundsOn());
  if (!views) return;
  if (roundsOn() && !have) views.appendChild(h('button', { type: 'button', class: 'vw', 'data-view': 'rounds', text: 'Rounds', onclick: () => setMode('rounds') }));
  if (!roundsOn() && have) have.remove();
}
function roundsBack() { const i = NAV.idx - 1; if (i >= 0) navApply(i); else setMode('home'); }
/* One colour scheme (v8.28). Rounds keeps its theme under rounds2.theme and its palette under rounds2.pal, and two of its
   palettes are the guide's two families (ut for orange, ohsu for blue). So the guide writes its own choice to both keys and
   sets Rounds' mode; then it pins every colour a palette decides (ground, surfaces, ink, rules, accent, tints) to the guide's
   own values, in a stylesheet whose !important outranks what Rounds sets on its root at every route. Rounds' own Appearance sheet
   works the other way: a mode or a matching palette chosen there becomes the guide's; any other palette snaps back. Every
   step is skipped quietly if the inner page no longer has the hook for it. */
const ROUNDS_PAL = { orange: 'ut', blue: 'ohsu' };
const ROUNDS_PIN = [['--bg', '--bg'], ['--surface', '--surface'], ['--surface2', '--surface-2'], ['--ink', '--ink'], ['--mut', '--ink-2'], ['--rule', '--line-strong'], ['--rule2', '--line'], ['--acc', '--accent'], ['--acc-ink', '--accent-ink'], ['--acc-soft', '--accent-soft'],
  ['--t0', '--tint-a'], ['--t1', '--tint-b'], ['--t2', '--surface-2'], ['--t3', '--accent-soft']];
/* the second and third colours: the guide's own in the blue family; in the orange family, which has none, the pair Rounds' matching palette uses */
const ROUNDS_PAIR = { blue: [['--sage', '--brand-2'], ['--tan', '--brand-3']], orange: [['--sage', '', '#F8971F'], ['--tan', '', '#9CADB7']] };
const roundsRead = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
function roundsWant() { const t = document.documentElement.getAttribute('data-theme'); return { theme: t === 'dark' || t === 'light' ? t : 'auto', pal: ROUNDS_PAL[paletteNow()] || 'ut' }; }
function roundsSkin() {
  const f = ROUNDS.frame; let d = null; try { d = f && f.contentDocument; } catch (e) { return false; }
  if (!d || !d.head || String(d.URL).indexOf(ROUNDS.src.split('#')[0]) < 0) return false;
  const cs = getComputedStyle(document.documentElement), get = (k) => cs.getPropertyValue(k).trim();
  const pins = ROUNDS_PIN.map(p => [p[0], get(p[1])]).filter(p => p[1]);
  (ROUNDS_PAIR[paletteNow()] || []).forEach(p => { const v = (p[1] && get(p[1])) || p[2] || ''; if (v) pins.push([p[0], v]); });
  let st = d.getElementById('pcd-skin'); if (!st) { st = d.createElement('style'); st.id = 'pcd-skin'; d.head.appendChild(st); }
  const css = ':root{' + pins.map(p => p[0] + ':' + p[1] + '!important').join(';') + '}'; if (st.textContent !== css) st.textContent = css;
  f.setAttribute('data-rounds-skin', paletteNow() + ':' + (ROUNDS.sent ? ROUNDS.sent.theme : ''));
  return true;
}
function roundsTheme() {
  const want = roundsWant(); ROUNDS.sent = want;
  try { [['rounds2.theme', want.theme], ['rounds2.pal', want.pal]].forEach(p => { const v = JSON.stringify(p[1]); if (localStorage.getItem(p[0]) !== v) localStorage.setItem(p[0], v); }); } catch (e) { return; }
  /* Rounds applies its mode by an attribute on its root. Its own function for that is private to it, so the guide sets the
     attribute itself; everything a palette would change is pinned below, so nothing waits for Rounds' next route. */
  try { const d = ROUNDS.frame && ROUNDS.frame.contentDocument, r = d && String(d.URL).indexOf(ROUNDS.src.split('#')[0]) >= 0 ? d.documentElement : null;
    if (r) { if (want.theme === 'auto') { if (r.hasAttribute('data-theme')) r.removeAttribute('data-theme'); } else if (r.getAttribute('data-theme') !== want.theme) r.setAttribute('data-theme', want.theme); }
    const w = ROUNDS.frame && ROUNDS.frame.contentWindow; if (w && typeof w.applyTheme === 'function') w.applyTheme(); } catch (e) { /* not ours to reach */ }
  roundsSkin();
}
/* Rounds' own Appearance sheet was used: take what maps onto the guide, then say the guide's choice back */
function roundsHeard() {
  const sent = ROUNDS.sent; if (!sent || mode !== 'rounds') return; const t = roundsRead('rounds2.theme'), p = roundsRead('rounds2.pal');
  if (t === sent.theme && p === sent.pal) return;
  if (t !== sent.theme && (t === 'light' || t === 'dark' || t === 'auto')) { const v = t === 'auto' ? '' : t; prefSet(THEME_KEY, v); applyTheme(v); }
  if (p !== sent.pal) { const id = Object.keys(ROUNDS_PAL).filter(k => ROUNDS_PAL[k] === p)[0]; if (id) setPalette(id); }
  roundsTheme();
}
function roundsFit() {
  if (!ROUNDS.host) return; const hd = document.querySelector('header.top'), shown = hd && getComputedStyle(hd).display !== 'none';
  ROUNDS.host.style.setProperty('--rounds-top', (shown ? Math.max(0, Math.round(hd.getBoundingClientRect().bottom)) : 0) + 'px');
}
function roundsHost() {
  if (ROUNDS.host) return ROUNDS.host;
  roundsTheme();
  const frame = h('iframe', { class: 'rounds-frame', 'data-rounds-frame': '1', title: 'Rounds', name: 'pcd-rounds', src: ROUNDS.src + ROUNDS.want }); ROUNDS.want = '';   // a tag opens Rounds at its topic
  frame.addEventListener('load', () => { try { const w = frame.contentWindow; if (w && !w.claude && window.claude) w.claude = window.claude; } catch (e) { /* not ours to reach */ }
    roundsTheme();
    try { new MutationObserver(roundsHeard).observe(frame.contentDocument.documentElement, { attributes: true, attributeFilter: ['data-theme', 'style'] }); } catch (e) { /* then only the guide's own buttons change the colours */ }
    frame.setAttribute('data-rounds-loaded', '1'); });
  /* the colours go in as soon as the inner page has a head, before its first paint where the browser allows */
  let tries = 0; const early = setInterval(() => { if (roundsSkin() || ++tries > 60) clearInterval(early); }, 50);
  const link = roundsLink();
  const strip = h('div', { class: 'rounds-strip', 'data-rounds-strip': '1' }, [
    h('button', { type: 'button', class: 'rounds-back', 'data-rounds-back': '1', onclick: roundsBack }, [h('span', { 'aria-hidden': 'true', text: '‹' }), ' PulmCrit Daddy']),
    h('span', { class: 'rounds-name', text: 'Rounds' }),
    link ? h('a', { class: 'rounds-own', 'data-rounds-own': '1', href: link, target: '_blank', rel: 'noopener noreferrer', text: 'On its own ↗' }) : h('span', { class: 'rounds-own' })]);
  ROUNDS.frame = frame; ROUNDS.host = h('div', { class: 'rounds-host', id: 'rounds-host', 'data-rounds-host': '1', role: 'region', 'aria-label': 'Rounds' }, [strip, frame]);
  document.body.appendChild(ROUNDS.host);
  window.addEventListener('resize', roundsFit);
  try { new MutationObserver(roundsTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-palette'] }); } catch (e) { /* the colours then follow on the next visit */ }
  try { window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => setTimeout(roundsTheme, 0)); } catch (e) { /* no such signal here */ }
  return ROUNDS.host;
}
function roundsLeave() { if (ROUNDS.host) ROUNDS.host.hidden = true; }
function stepRounds() {
  if (!roundsOn()) { const link = roundsLink();
    $('main').appendChild(h('div', { class: 'home lib', 'data-rounds-off': '1' }, [h('section', { class: 'home-top lib-top' }, [h('p', { class: 'home-hello', text: 'Reference' }), h('h2', { class: 'home-word lib-word' }, ['Rounds', h('i', { 'aria-hidden': 'true' })]),
      h('p', { class: 'home-tag', text: ROUNDS.ok === null && ROUNDS.src ? 'Looking for Rounds.' : 'Rounds is not part of this copy of the guide.' }),
      link ? h('a', { class: 'btn', href: link, target: '_blank', rel: 'noopener noreferrer', text: 'Open Rounds on its own page ↗' }) : null])]));
    return; }
  NAV.hist = false;   // the frame's own moves share the browser's history from here on, so the guide walks its own list
  const host = roundsHost(); host.hidden = false; roundsFit(); requestAnimationFrame(roundsFit); roundsAim();
}
/* ---------------------------------------------------------------- tags (v8.33)
   A chapter of a side, and a page, can carry tags to the Rounds topics on the same subject. A tag opens Rounds at that topic:
   Rounds routes by the fragment of its address (#a_<topic>), so the guide sets the fragment and Rounds does the rest. Tags
   are shown only where Rounds is part of this copy; the list of what is tagged is in parts.js. */
function roundsAim() {
  const f = ROUNDS.frame, want = ROUNDS.want; if (!f || !want) return;
  const aim = () => { try { const w = f.contentWindow; if (w && String(w.location.href).indexOf(ROUNDS.src.split('#')[0]) >= 0) { if (w.location.hash !== want) w.location.hash = want; ROUNDS.want = ''; } } catch (e) { /* not ours to reach */ } };
  if (f.hasAttribute('data-rounds-loaded')) aim(); else f.addEventListener('load', aim, { once: true });
}
function roundsGo(id) { ROUNDS.want = '#a_' + id; setMode('rounds'); }
function roundsTagIds(keys) { const P = window.PFT_PARTS || {}, tags = P.ROUNDS_TAGS || {}, names = P.ROUNDS_TOPICS || {}, out = []; (keys || []).forEach(k => (tags[k] || []).forEach(id => { if (names[id] && out.indexOf(id) < 0) out.push(id); })); return out; }
function roundsChips(keys, max) {
  if (!roundsOn()) return null; const ids = roundsTagIds(keys).slice(0, max || 6), names = (window.PFT_PARTS || {}).ROUNDS_TOPICS || {}; if (!ids.length) return null;
  return h('div', { class: 'rtags', 'data-rtags': ids.join(' '), role: 'group', 'aria-label': 'Related topics in Rounds' }, [h('span', { class: 'rtags-k', text: 'In Rounds' })].concat(
    ids.map(id => h('button', { type: 'button', class: 'rtag', 'data-rtag': id, title: 'Open “' + names[id] + '” in Rounds', text: names[id], onclick: (e) => { e.stopPropagation(); roundsGo(id); } }))));
}
/* the tiles a page belongs to: itself, its group of its area (or its group of procedures), its area */
function roundsKeysOfTopic(id) { const c = learnCatOf(id), g = c.groups.filter(x => x.ids.indexOf(id) >= 0)[0], keys = ['p:' + id]; if (c.id === 'proc') { if (g && g.key) keys.push('g:' + g.key); } else { if (g) keys.push('a:' + c.id + ':' + g.title); keys.push(c.id); } return keys; }
/* the tags of the page being read, under its tool bar; safe to call again */
function pgRoundsTags(bar) {
  if (mode !== 'learn' || learnIndex) return; const tools = bar || document.querySelector('.pg-tools'); if (!tools || !tools.parentNode) return;
  const old = tools.parentNode.querySelector(':scope > .rtags'); if (old) old.remove();
  const row = roundsChips(roundsKeysOfTopic(learnTopic), 5); if (row) { row.classList.add('pg-rtags'); tools.parentNode.insertBefore(row, tools.nextSibling); }
}
