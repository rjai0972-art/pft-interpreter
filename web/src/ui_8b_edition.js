/* ========================================================================== Editions (v8.20)
   An edition is the same guide cut down to part of itself and published at its own link: the same pages, figures and colours,
   with a front page, a header and a search that know only what the edition holds. The shared edition is the one sent to peers
   for comment: lung anatomy, respiratory physiology and the bronchial tree navigator.

   How it is chosen: the published file for an edition carries window.__PCD_EDITION (web/build.js writes it), and the full
   page takes ?edition=<id> in its address, which is what app/shared/index.html sends a visitor to. With neither, nothing here
   runs and the guide is whole.

   What applyEdition does, once, before the first page is drawn:
   - Learn keeps one area, its groups the edition's steps, its topics only the pages listed (LEARN_CATS is cut in place, so the
     rail, the area list, the search and the labs follow without knowing about editions);
   - the two sides become one path (SIDES.pulm), so the crumbs and the flow bar at the foot of each page walk the edition;
   - the header and the phone's tab bar name the edition's steps;
   - setMode refuses everything else: the interpreter, the case bank, a side's page, and any page not listed.
   To add a page to the shared edition, add its id to a step below (or add a step); nothing else needs to change. */
const EDITIONS = {
  shared: {
    name: 'Shared edition', title: 'PulmCrit Daddy Shared', tag: 'Lung anatomy, physiology and the bronchoscopy navigator',
    area: 'airway', areaTitle: 'Lung anatomy, physiology & the navigator',
    lead: 'Come in. This is the part of the guide that is out for comment: the anatomy of the lung, how it moves gas, and a bronchial tree you can drive a scope through. Start with the first part and keep going, or search for the one figure you need. If something is wrong, unclear or missing, tell whoever sent you the link.',
    steps: [
      { key: 'anatomy', title: 'Anatomy', tab: 'Anatomy', icon: 'lungs', name: 'Lung anatomy', line: 'Lobes, segments, the wall of the airway and the nodes: on the model and on CT.',
        sub: 'The lungs from the lobes to the wall of the airway, level by level; the segments; CT anatomy of the chest, drawn and on real scans; and the mediastinal nodal stations',
        ids: ['lunganat', 'histo', 'airway', 'ct', 'stations'] },
      { key: 'physiology', title: 'Physiology', tab: 'Physiology', icon: 'hl', name: 'Respiratory physiology', line: 'How the lung moves air and gas, in the order the gas travels.',
        sub: 'Mechanics, airflow, ventilation and dead space, diffusion, V/Q, gas transport and the control of breathing, with the heart–lung lab, the oxygen dissociation lab and a spirometer you can breathe',
        ids: ['mechanics', 'airflow', 'ventilation', 'diffusion', 'vq', 'transport', 'control', 'heartlung'] },
      { key: 'navigator', title: 'Bronchoscopy navigator', tab: 'Navigator', icon: 'tree', name: 'Bronchial tree navigator', line: 'Walk the airway and name what you see.',
        sub: 'Drive a scope from the larynx into any segment: a map of where you are, the view from the tip, what lies against the wall at each level, a drill that asks you to find a segment, and the same tree in three dimensions',
        ids: ['tree'] }],
    short: { lunganat: 'Gross anatomy', histo: 'Airway wall', airway: 'Lobes and segments', ct: 'CT anatomy', stations: 'Nodal stations', mechanics: 'Mechanics', airflow: 'Airflow', ventilation: 'Ventilation',
      diffusion: 'Diffusion', vq: 'V/Q', transport: 'Gas transport', control: 'Control of breathing', heartlung: 'Heart–lung lab', tree: 'Open the navigator' }
  }
};
let ED = null;
const edHas = (topic) => !ED || !!ED.topics[topic];
const edStepOf = (topic) => (ED ? ED.steps.filter(st => st.ids.indexOf(topic) >= 0)[0] || null : null);
function edWanted() { if (typeof window.__PCD_EDITION === 'string') return window.__PCD_EDITION; try { return new URLSearchParams(window.location.search).get('edition') || ''; } catch (e) { return ''; } }
/* the phone's tab icons for the steps: the lungs, a curve on two axes, and a branching airway */
const ED_TAB_ICON = {
  anatomy: 'M12 3v8M12 11l-2.5 2M12 11l2.5 2M9.5 8.5C6.5 9 4.5 13 4.5 17.5 4.5 19 5.3 20 6.5 20h2c1.3 0 2-.8 2-2V9.5c0-.6-.4-1-1-1zM14.5 8.5c3 .5 5 4.5 5 9 0 1.5-.8 2.5-2 2.5h-2c-1.3 0-2-.8-2-2V9.5c0-.6.4-1 1-1z',
  physiology: 'M5 4v15h15M8 16c4-.5 7-3.5 9-10',
  navigator: 'M12 3v7M12 10l-5 5v5M12 10l5 5v5M7 15l-3 2M17 15l3 2'
};
function applyEdition() {
  const id = edWanted(), e = EDITIONS[id]; if (!e) return false;
  const cat = LEARN_CATS.filter(c => c.id === e.area)[0]; if (!cat) return false;
  const topics = {}; e.steps.forEach(st => st.ids.forEach(t => { if (cat.topics[t]) topics[t] = cat.topics[t]; }));
  const steps = e.steps.map(st => Object.assign({}, st, { ids: st.ids.filter(t => topics[t]) })).filter(st => st.ids.length);
  ED = Object.assign({}, e, { id: id, topics: topics, steps: steps });
  /* Learn: one area, its groups the edition's steps */
  cat.topics = topics; cat.title = e.areaTitle; cat.groups = steps.map(st => ({ title: st.title, ids: st.ids.slice() }));
  LEARN_CATS.splice(0, LEARN_CATS.length, cat);
  /* one path where there were two sides */
  const part = (st) => 'a:' + e.area + ':' + st.title;
  SIDES.pulm = { id: 'pulm', title: e.name, word: 'the contents', icon: 'lungs', kicker: '', lead: e.lead, steps: steps.map(st => ({ key: st.key, title: st.title, line: st.line, tiles: [part(st)] })) };
  delete SIDES.cc; SIDE_ORDER.splice(0, SIDE_ORDER.length, 'pulm');
  steps.forEach(st => { SIDE_PARTS[part(st)] = { title: st.name, icon: st.icon, sub: st.sub, links: st.ids.map(t => [t, e.short[t] || topics[t].title]) }; });
  HOME_IX = null; learnTopic = steps[0].ids[0];
  /* the page around it: the tab's title, the line under the name, the header's views and the phone's tabs */
  document.documentElement.setAttribute('data-edition', id); document.title = e.title;
  const tagEl = document.querySelector('.brand p'); if (tagEl) tagEl.textContent = e.name + ' · ' + e.tag.toLowerCase();
  const views = document.querySelector('header.top .views');
  if (views) { views.setAttribute('aria-label', 'The parts of this edition');
    evFill(views, [h('button', { type: 'button', class: 'vw', 'data-view': 'home', 'aria-current': 'page', text: 'Home' })].concat(steps.map(st => h('button', { type: 'button', class: 'vw', 'data-view': 'ed:' + st.key, text: st.tab || st.title })))); }
  const bar = document.getElementById('tabbar');
  if (bar) { bar.setAttribute('aria-label', 'The parts of this edition'); const back = bar.querySelector('[data-nav-back]');
    bar.querySelectorAll('.tb[data-tab="lib"], .tb[data-tab="labs"], .tb[data-tab="calcs"], .tb[data-tab="pulm"], .tb[data-tab="cc"]').forEach(x => x.remove());
    steps.forEach(st => { const svg = sv('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false' }); svg.appendChild(sv('path', { d: ED_TAB_ICON[st.key] || ED_TAB_ICON.anatomy }));
      bar.insertBefore(h('button', { type: 'button', class: 'tb', 'data-tab': 'ed:' + st.key }, [svg, h('span', { text: st.tab || st.title })]), back); }); }
  return true;
}
/* the header's views and the phone's tabs: open a step at its first page */
function edOpen(key) { const st = ED && ED.steps.filter(x => x.key === key)[0]; if (!st) return; learnTerm = ''; setMode('learn', { topic: st.ids[0] }); }
/* one part of the edition as a tile: its icon and name, what is inside, and every page one tap away */
function edTile(st, i) { const go = goLearnTopic, n = st.ids.length;
  return homeTile({ id: 'ed:' + st.key, setting: st.key, tag: 'Part ' + (i + 1), kind: 'learn', icon: st.icon, title: st.name, badge: n + (n === 1 ? ' page' : ' pages'), sub: st.sub, all: true, go: go(st.ids[0]),
    links: st.ids.map(t => [t, ED.short[t] || ED.topics[t].title, go(t)]) }); }
/* the edition's front page: the welcome, the search, its parts as tiles, the labs it holds */
function stepHomeEdition() {
  const e = ED, goLearn = goLearnTopic, last = lastVisited(), lastOk = last && e.topics[last.topic], total = e.steps.reduce((a, st) => a + st.ids.length, 0);
  const lead = h('p', { class: 'home-lead', id: 'home-lead', 'data-home-lead': '1', text: e.lead });
  const more = h('button', { type: 'button', class: 'lnk home-more', 'data-home-more': '1', 'aria-expanded': 'false', 'aria-controls': 'home-lead', text: 'Read the welcome', onclick: () => { const o = lead.classList.toggle('open'); more.setAttribute('aria-expanded', String(o)); more.textContent = o ? 'Show less' : 'Read the welcome'; } });
  const hero = h('section', { class: 'home-top' }, [
    h('p', { class: 'home-hello', 'data-home-hello': '1', text: 'Welcome' }),
    h('h2', { class: 'home-word' }, ['PulmCrit Daddy', h('i', { 'aria-hidden': 'true' })]),
    h('p', { class: 'home-tag', 'data-ed-tag': e.id, text: e.name + ': ' + e.tag.toLowerCase() + '.' }),
    lead, more
  ].concat(homeSearchBox(goLearn), [
    lastOk ? h('button', { type: 'button', class: 'home-continue', 'data-home-resume': last.topic, onclick: goLearn(last.topic) }, [h('span', { class: 'k', text: 'Continue' }), h('b', { text: last.title })]) : null]));
  const parts = h('section', { class: 'home-grid ed-grid', 'data-ed-grid': String(e.steps.length), 'aria-label': 'The parts of this edition' }, e.steps.map(edTile));
  const labs = homeLabs(), labRow = labs.length ? h('section', { class: 'home-labs' }, [h('h3', { text: 'Straight to a figure or a lab' }), h('div', { class: 'home-chips', 'data-home-labs': 'ed' }, labs.map(x => h('button', { type: 'button', class: 'ch home-chip', 'data-home-lab': x.id, text: x.label, onclick: goLearn(x.id) })))]) : null;
  const how = h('ul', { class: 'home-how', 'data-home-how': '1', 'aria-label': 'Getting around' }, [
    h('li', {}, [h('b', { text: e.steps.length + ' parts, ' + total + ' pages.' }), ' Each page ends with the one before it and the one after.']),
    h('li', {}, [h('b', { text: 'Search.' }), ' It finds any page, figure or term in this edition.']),
    h('li', {}, [h('b', { text: 'Back.' }), ' Swipe right on a touch screen, or press Back, to return to where you were.'])]);
  $('main').appendChild(h('div', { class: 'home ed-home', 'data-home': '1', 'data-ed-home': e.id }, [hero, parts, how, labRow,
    h('p', { class: 'fine home-foot', 'data-ed-foot': e.id, text: 'The shared edition of PulmCrit Daddy ' + P.version + ': part of a larger guide to pulmonary and critical care, sent out for comment. Everything runs on this device; nothing is sent anywhere. Teaching models throughout: the directions are right, the numbers are illustrative, the local protocol governs care. A fellow’s own study aid, not a publication of any hospital or university.' })]));
}
