/* ========================================================================== Rounds inside the guide (v8.25)
   Rounds is a reference of its own, a whole page with its own code, look and navigation, and it is being rewritten. So it is
   not ported: when its page is among this page's files (rounds/index.html, which only the owner's private page is built to
   look for) it runs in a frame that fills the guide under the header. The frame is made once and kept while other sections
   are shown, so Rounds stays where it was left. Three things cross the boundary, each only if the inner page still has the
   hook for it: the guide's light or dark choice, the runtime that answers Rounds' Ask, and nothing else. Where the page is
   not there, the entries fall back to the link that opens Rounds on its own. */
const ROUNDS = { src: String((window.__PCD_ROUNDS || {}).embed || ''), ok: null, host: null, frame: null };
const roundsLink = () => (window.__PCD_LINKS || {}).rounds || '';
const roundsOn = () => !ED && !!ROUNDS.src && ROUNDS.ok === true;
/* is the inner page among this page's files? Only the head of the answer is read. */
function roundsProbe() {
  if (ED || !ROUNDS.src || typeof fetch !== 'function' || !/^https?:$/.test(location.protocol)) { ROUNDS.ok = false; return; }
  fetch(ROUNDS.src).then(r => { const ok = !!r.ok; try { if (r.body && r.body.cancel) r.body.cancel(); } catch (e) { /* the body is not needed */ } return ok; }).catch(() => false)
    .then(ok => { ROUNDS.ok = ok; roundsViews(); if (ok && (mode === 'home' || mode === 'lib' || mode === 'rounds')) render(); });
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
/* the guide's light or dark choice leads; Rounds keeps its own under rounds2.theme */
function roundsTheme() {
  const t = document.documentElement.getAttribute('data-theme'), want = JSON.stringify(t === 'dark' || t === 'light' ? t : 'auto');
  try { if (localStorage.getItem('rounds2.theme') !== want) localStorage.setItem('rounds2.theme', want); } catch (e) { return; }
  try { const w = ROUNDS.frame && ROUNDS.frame.contentWindow; if (w && typeof w.applyTheme === 'function') w.applyTheme(); } catch (e) { /* the inner page has no such hook any more */ }
}
function roundsFit() {
  if (!ROUNDS.host) return; const hd = document.querySelector('header.top'), shown = hd && getComputedStyle(hd).display !== 'none';
  ROUNDS.host.style.setProperty('--rounds-top', (shown ? Math.max(0, Math.round(hd.getBoundingClientRect().bottom)) : 0) + 'px');
}
function roundsHost() {
  if (ROUNDS.host) return ROUNDS.host;
  roundsTheme();
  const frame = h('iframe', { class: 'rounds-frame', 'data-rounds-frame': '1', title: 'Rounds', name: 'pcd-rounds', src: ROUNDS.src });
  frame.addEventListener('load', () => { try { const w = frame.contentWindow; if (w && !w.claude && window.claude) w.claude = window.claude; } catch (e) { /* not ours to reach */ } roundsTheme(); frame.setAttribute('data-rounds-loaded', '1'); });
  const link = roundsLink();
  const strip = h('div', { class: 'rounds-strip', 'data-rounds-strip': '1' }, [
    h('button', { type: 'button', class: 'rounds-back', 'data-rounds-back': '1', onclick: roundsBack }, [h('span', { 'aria-hidden': 'true', text: '‹' }), ' PulmCrit Daddy']),
    h('span', { class: 'rounds-name', text: 'Rounds' }),
    link ? h('a', { class: 'rounds-own', 'data-rounds-own': '1', href: link, target: '_blank', rel: 'noopener noreferrer', text: 'On its own ↗' }) : h('span', { class: 'rounds-own' })]);
  ROUNDS.frame = frame; ROUNDS.host = h('div', { class: 'rounds-host', id: 'rounds-host', 'data-rounds-host': '1', role: 'region', 'aria-label': 'Rounds' }, [strip, frame]);
  document.body.appendChild(ROUNDS.host);
  window.addEventListener('resize', roundsFit);
  try { new MutationObserver(roundsTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); } catch (e) { /* the theme then follows on the next visit */ }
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
  const host = roundsHost(); host.hidden = false; roundsFit(); requestAnimationFrame(roundsFit);
}
