// v8.13: procedures — twenty-three records in one shape (indications, contraindications, approaches with landmarks, steps,
// a checklist, monitoring, complications, pearls, numbers, sources), the pages built from them, the checklists, the
// side-by-side table, the lidocaine ceiling, and the one-page sheet that is saved and printed.
// Only failures print.
global.window = global;
const K = require('../src/proc.js');
require('../src/proc2.js');
require('../src/proc3.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const near = (a, b, t) => Math.abs(a - b) <= (t === undefined ? 1e-9 : t);
const P = K.P, ids = K.ORDER, recs = ids.filter(id => !P[id].blocks);

// ---------------------------------------------------------------- the area
ok(ids.length === 24 && K.count === 24 && recs.length === 23 && P.proc_start && P.proc_start.blocks, 'twenty-three procedures and a first page');
ok(K.groups.length === 8 && K.groups.map(g => g.title).join('|') === 'Start|Lines and access|Airway|Pleura|Bronchoscopy|Abdomen and spine|Heart|At the bedside', 'eight groups in the order a fellow meets them');
ok(K.groups.reduce((n, g) => n + g.ids.length, 0) === 24 && new Set(K.groups.reduce((a, g) => a.concat(g.ids), [])).size === 24 && K.groups.every(g => g.ids.every(id => K.topics[id])), 'every page is in exactly one group');
ok(['proc_cvc', 'proc_hd', 'proc_art', 'proc_pac', 'proc_io', 'proc_rsi', 'proc_pdt', 'proc_cric', 'proc_thora', 'proc_ctube', 'proc_decomp', 'proc_ipc', 'proc_lytic', 'proc_bronch', 'proc_bx', 'proc_ebus', 'proc_para', 'proc_lp', 'proc_peri', 'proc_cv', 'proc_tvp', 'proc_prone', 'proc_apnea'].every(id => P[id]), 'the list a pulmonary and critical care fellow is expected to cover');

// ---------------------------------------------------------------- every record has every part
recs.forEach(id => {
  const r = P[id], tag = id + ': ';
  ok(r.title && r.short && r.kicker && r.lead && r.lead.length > 80 && r.short.length <= 24, tag + 'a title, a short name, a line under it and a lead paragraph');
  ok(Array.isArray(r.ind) && r.ind.length >= 1 && r.contra && Array.isArray(r.contra.abs) && Array.isArray(r.contra.rel) && r.contra.abs.length + r.contra.rel.length >= 2, tag + 'indications and contraindications, the absolute apart from the relative');
  ok(r.apLabel && r.aps.length >= 2 && r.aps.length <= 4 && new Set(r.aps.map(a => a.id)).size === r.aps.length && r.aps.every(a => a.name && a.where && a.marks.length && a.how.length && a.good.length && a.bad.length), tag + 'two to four approaches, each with landmarks, technique, and a case for and against');
  ok((r.steps && r.steps.length >= 6) || r.aps.every(a => a.steps && a.steps.length >= 5), tag + 'the steps in order, for the page or for each approach');
  ok(r.equip.length >= 2 && r.monitor.length >= 2 && r.pearls.length >= 4 && r.nums.length >= 3 && r.nums.every(x => x.length === 2 && x[0] && x[1]), tag + 'equipment, monitoring, pearls and the numbers');
  ok(r.comps.length >= 4 && r.comps.every(c => c.length === 2 && c[0] && c[1]), tag + 'complications, each with what to do or why');
  ok(r.check.length >= 3 && r.check.length <= 5 && r.check.every(ph => ph.phase && ph.items.length >= 2) && K.countChecks(id) >= 10 && K.countChecks(id) <= 26, tag + 'a checklist in three to five phases, ten to twenty-six items');
  ok(r.src.length >= 1 && r.src.every(x => /(19|20)\d\d/.test(x) && x.length > 40), tag + 'sources with their year');
  ok((r.links || []).every(l => l.length === 3 && l[1] && (l[0].indexOf('proc_') !== 0 || P[l[0]])), tag + 'links name a page, and the ones inside this area exist');
});
ok(P.proc_cric.contra.abs.length === 0 && P.proc_cric.contra.rel.length >= 2 && P.proc_decomp.contra.abs.length === 0, 'the emergency airway has no absolute contraindication');
ok(!P.proc_ctube.steps && P.proc_ctube.aps.every(a => a.steps.length >= 6), 'the chest tube keeps its steps with each technique');
ok(recs.filter(id => P[id].fig).length === 12 && recs.every(id => !P[id].fig || ['cvc', 'wrist', 'lp', 'pleura', 'para', 'neck', 'peri'].indexOf(P[id].fig) >= 0), 'twelve pages carry one of the seven landmark drawings');

// ---------------------------------------------------------------- the pages
recs.forEach(id => {
  const t = K.topic(id), w = t.blocks.filter(b => b.widget).map(b => b.widget);
  ok(t.title === P[id].title && t.short === P[id].short && t.kicker === P[id].kicker && t.blocks[0].p === P[id].lead, id + ': the page opens on the lead');
  ok(w.join() === ['procglance:' + id, 'procap:' + id, 'proccheck:' + id, 'procone:' + id].join(), id + ': at a glance, the approaches, the checklist, the one-pager, in that order');
  ok(t.blocks.some(b => b.h === 'Complications' && b.table && b.table.rows.length === P[id].comps.length) && t.blocks.some(b => b.h === 'Pearls' && b.ul.length === P[id].pearls.length) && t.blocks.some(b => b.h === 'Monitoring, during and after') && t.blocks.some(b => b.src && b.src.length === P[id].src.length), id + ': monitoring, complications, pearls and sources are on the page');
  ok(!!P[id].steps === t.blocks.some(b => b.h === 'The procedure, in order' && b.ol) && t.blocks.some(b => b.note && /study aid/i.test(b.note)), id + ': the steps are listed when the page has one sequence, and the page says what it is');
});
const start = K.topic('proc_start'), sw = start.blocks.filter(b => b.widget).map(b => b.widget);
ok(sw.join() === 'procdir,proccheck:proc_start,proclido' && start.blocks.some(b => b.table && b.table.rows.length === 5 && /Bleeding risk/.test(b.h)), 'the first page: the directory, the shared checklist, the lidocaine ceiling and bleeding risk in one table');

// ---------------------------------------------------------------- checklists
const keys = []; ids.forEach(id => K.checklist(id).forEach(ph => ph.items.forEach(it => keys.push(it.key))));
ok(new Set(keys).size === keys.length && keys.length === ids.reduce((n, id) => n + K.countChecks(id), 0) && keys.length > 350, 'every tick box has its own key (' + keys.length + ' in all)');
ok(K.checklist('proc_start').map(ph => ph.items.length).join() === '6,4,5' && K.countChecks('proc_start') === 15, 'the shared checklist: before you start, the time-out aloud, before you leave');
ok(K.checklist('proc_cvc').map(ph => ph.phase).join('|') === 'Before|Time-out|Sterile field|During|After' && /hand on the wire/i.test(JSON.stringify(K.checklist('proc_cvc'))), 'the central line checklist has the sterile field as its own phase and a hand on the wire');
ok(['proc_cvc', 'proc_hd', 'proc_art', 'proc_pac', 'proc_pdt', 'proc_thora', 'proc_ctube', 'proc_ipc', 'proc_bronch', 'proc_bx', 'proc_ebus', 'proc_para', 'proc_lp', 'proc_peri', 'proc_cv', 'proc_tvp'].every(id => K.checklist(id).some(ph => /^time-out/i.test(ph.phase))), 'every planned procedure has a time-out as its own phase');
ok(recs.every(id => /after|back|leave/i.test(P[id].check[P[id].check.length - 1].phase)), 'every checklist ends with what is done afterward');
ok(K.checklist('nope').length === 0 && K.countChecks('nope') === 0, 'an unknown page has no checklist');

// ---------------------------------------------------------------- side by side
recs.forEach(id => { const c = K.compare(id); ok(c.head.join('|') === P[id].apLabel + '|Landmarks|For|Against' && c.rows.length === P[id].aps.length && c.rows.every(r => r.length === 4 && r.every(x => x)) && P[id].aps.every((a, i) => c.rows[i][0] === a.name), id + ': the approaches side by side, a row each with landmarks and the case for and against'); });

// ---------------------------------------------------------------- the lidocaine ceiling
const L = K.lido;
ok(near(L(50, 1, false).mg, 225) && near(L(50, 1, false).ml, 22.5) && !L(50, 1, false).capped, '50 kg, 1% plain: 225 mg is 22.5 mL');
ok(near(L(70, 1, false).mg, 300) && L(70, 1, false).capped && near(L(70, 1, false).ml, 30) && near(L(70, 2, false).ml, 15), '70 kg plain reaches the 300 mg ceiling: 30 mL of 1%, 15 mL of 2%');
ok(near(L(70, 1, true).mg, 490) && near(L(70, 1, true).ml, 49) && near(L(70, 2, true).ml, 24.5) && !L(70, 1, true).capped, 'with epinephrine 7 mg/kg: 490 mg at 70 kg');
ok(near(L(80, 1, true).mg, 500) && L(80, 1, true).capped && near(L(120, 2, false).ml, 15), 'the ceilings hold however heavy the patient: 500 mg with epinephrine, 300 mg without');
ok(near(L('62,5', 1, false).mg, 281.25) && L('', 1).error && L('abc', 1).error && L(10, 1).error && L(400, 1).error && L(-70, 1).error, 'a comma is a decimal point; nonsense and weights outside 20–300 kg are refused');
ok(K.lidoTable(70).length === 4 && K.lidoTable(70).map(x => x.pct + (x.epi ? 'e' : 'p')).join() === '1p,2p,1e,2e' && K.lidoTable('x').every(x => x.error), 'four rows: 1% and 2%, plain and with epinephrine');
ok(K.LIDO.plain.perKg === 4.5 && K.LIDO.plain.cap === 300 && K.LIDO.epi.perKg === 7 && K.LIDO.epi.cap === 500, 'the limits are the labeled ones');

// ---------------------------------------------------------------- the one-pager
const count = (s, re) => (s.match(re) || []).length;
recs.forEach(id => {
  const b = K.onePagerBody(id), d = K.onePager(id), r = P[id];
  ok(/^<article class="op-sheet s[0-4]" data-op="/.test(b) && /<\/article>$/.test(b) && b.indexOf('<h1>' + K.esc(r.title) + '</h1>') > 0, id + ': the sheet is one article headed by the title');
  ok(['Indications', 'Contraindications', 'Steps', 'Checklist', 'Monitoring', 'Complications', 'Pearls', 'Numbers'].every(hd => b.indexOf('<h2>' + hd + '</h2>') > 0) && b.indexOf('<h2>' + K.esc(r.apLabel) + '</h2>') > 0, id + ': the sheet has all nine sections');
  ok(count(b, /<ul class="op-check">/g) === r.check.length && r.check.every(ph => ph.items.every(it => b.indexOf('<li>' + K.esc(it) + '</li>') > 0)), id + ': every checklist item is on the sheet with a box to tick');
  ok(count(b, /<tr><td>/g) === r.aps.length && r.aps.every(a => b.indexOf('<td>' + K.esc(a.name) + '</td>') > 0), id + ': every approach is a row of the table');
  ok(!/undefined|NaN|\[object/.test(b) && !/<script/i.test(b) && count(b, /<section/g) === count(b, /<\/section>/g) && count(b, /<div/g) === count(b, /<\/div>/g), id + ': the markup is whole and nothing leaked into it');
  ok(/^<!doctype html>/.test(d) && d.indexOf('<title>' + K.esc(r.title)) > 0 && d.indexOf(b) > 0 && d.indexOf(K.OP_CSS) > 0 && d.indexOf(K.OP_FIT) > 0 && /<\/html>\n$/.test(d), id + ': the saved file is a whole page with its own style and its fit');
  ok(/^[a-z0-9-]+-one-pager\.html$/.test(K.fileName(id)) && K.opScale(id) >= 0 && K.opScale(id) <= 4 && K.opSize(id) > 2500 && K.opSize(id) < 8000, id + ': a plain file name and a size the page can hold');
});
ok(new Set(recs.map(K.fileName)).size === recs.length && K.fileName('proc_lp') === 'lumbar-puncture-one-pager.html' && K.fileName('nope') === '', 'each sheet has its own file name');
ok(K.onePagerBody('proc_start') === '' && K.onePager('proc_start') === '' && K.onePagerBody('nope') === '', 'the first page and unknown pages have no sheet');
ok(/size:letter/.test(K.OP_CSS) && /width:816px/.test(K.OP_CSS) && /min-height:1056px/.test(K.OP_CSS) && /#bf5700/i.test(K.OP_CSS) && /column-count:2/.test(K.OP_CSS), 'a US letter sheet in two columns with the burnt-orange rule');
ok(/offsetHeight>1046/.test(K.OP_FIT) && /fonts\.ready/.test(K.OP_FIT) && /padding:0 !important/.test(K.OP_CSS), 'the sheet steps its type down until it is one page, again once the typeface has loaded');
ok(K.esc('<b>&"') === '&lt;b&gt;&amp;&quot;' && K.onePagerBody('proc_bronch').indexOf('<td>') > 0 && !/<li>[^<]*<(?!\/li>|b>)/.test(K.onePagerBody('proc_bronch')), 'text is escaped on its way into the sheet');
ok(/Steps<\/h2><div class="op-ph"><h3>Small-bore/.test(K.onePagerBody('proc_ctube')) && count(K.onePagerBody('proc_ctube'), /<ol>/g) === 2, 'the chest tube sheet gives the steps of both techniques');

// ---------------------------------------------------------------- the content says what the sources say
const all = (id) => JSON.stringify(P[id]);
ok(/1\.5/.test(all('proc_cvc')) && /3\.6/.test(all('proc_cvc')) && /4\.6/.test(all('proc_cvc')) && /3SITES/.test(all('proc_cvc')) && /20 cm/.test(all('proc_cvc')), 'central line: the 3SITES rates by site, and the wire no deeper than 20 cm');
ok(/85%/.test(all('proc_rsi')) && /71%/.test(all('proc_rsi')) && /9\.1%/.test(all('proc_rsi')) && /18\.5%/.test(all('proc_rsi')) && /capnograph/i.test(all('proc_rsi')), 'intubation: DEVICE and PREOXI, and capnography as the confirmation');
ok(/1\.5 L/.test(all('proc_thora')) && /over the top of the rib|upper border/i.test(all('proc_thora')) && /ultrasound/i.test(all('proc_thora')), 'thoracentesis: ultrasound, over the rib, a liter and a half');
ok(/250/.test(all('proc_para')) && /1\.1 g\/dL/.test(all('proc_para')) && /6–8 g/.test(all('proc_para')) && /5 L/.test(all('proc_para')) && /Z-track/.test(all('proc_para')), 'paracentesis: 250 neutrophils, a gradient of 1.1, albumin above five liters, the Z-track');
ok(/L3–4 or L4–5/.test(all('proc_lp')) && /atraumatic/i.test(all('proc_lp')) && /12 hours since prophylactic LMWH, 24 hours/.test(all('proc_lp')) && /4%/.test(all('proc_lp')) && /11%/.test(all('proc_lp')) && /not delayed/.test(all('proc_lp')), 'lumbar puncture: the space, the needle, the anticoagulant intervals, and antibiotics first');
ok(/500 mL/.test(all('proc_peri')) && /30 mL/.test(all('proc_peri')) && /dissection/i.test(all('proc_peri')) && /agitated saline/i.test(all('proc_peri')), 'pericardiocentesis: echo guidance, a first 500 mL, the drain out under 30 mL a day');
ok(/200 J/.test(all('proc_cv')) && /SYNC/.test(all('proc_cv')) && /60–80/.test(all('proc_cv')) && /pulse/.test(all('proc_cv')), 'cardioversion and pacing: 200 J for atrial fibrillation, sync every time, capture felt as a pulse');
ok(/left bundle branch block/.test(all('proc_tvp')) && /two to three times/.test(all('proc_tvp')) && /half that value/.test(all('proc_tvp')), 'pacing wire: a left-bundle paced beat, output at two to three times threshold, sensitivity at half');
ok(/16 hours/.test(all('proc_prone')) && /under 150/.test(all('proc_prone')) && /16%/.test(all('proc_prone')) && /32\.8%/.test(all('proc_prone')), 'proning: PROSEVA’s threshold, its hours and its result');
ok(/36 °C/.test(all('proc_apnea')) && /pH under 7\.30/.test(all('proc_apnea')) && /60 mm Hg or more/.test(all('proc_apnea')) && /20 mm Hg above/.test(all('proc_apnea')) && /85%/.test(all('proc_apnea')) && !/\bEEG\b/.test(all('proc_apnea')), 'apnea test: the 2023 prerequisites, targets and reasons to stop');
ok(/number 10|No\. ?10|size 10/i.test(all('proc_cric')) && /bougie/i.test(all('proc_cric')) && /6\.0/.test(all('proc_cric')), 'front-of-neck airway: scalpel, bougie, a 6.0 tube');
ok(/tPA|alteplase/i.test(all('proc_lytic')) && /DNase/.test(all('proc_lytic')) && /twice a day/i.test(all('proc_lytic')), 'intrapleural treatment: the two drugs together, twice a day');

// ---------------------------------------------------------------- the writing
const run = []; const walk = (v, key) => { if (key === 'src') return; if (typeof v === 'string') run.push(v); else if (Array.isArray(v)) v.forEach(x => walk(x)); else if (v && typeof v === 'object') Object.keys(v).forEach(k => walk(v[k], k)); };
ids.forEach(id => walk(P[id])); walk(K.UNIVERSAL); const text = run.join('\n');
ok(run.length > 2500 && text.length > 100000, 'the area is ' + run.length + ' lines of text');
ok(!/—/.test(text) && !/ {2,}/.test(text) && !/\?\?|TODO|TBD|lorem/i.test(text), 'no em dashes, double spaces or placeholders in the running text');
ok(!/\b(anaesthe\w*|haemorrhag\w*|haemodynam\w*|oedema|oesophag\w*|haematoma\w*|hypoxaemi\w*|ischaemi\w*|fibreoptic|centre|litre|tumour|tunnelled|apnoea|manoeuvr\w*|adrenaline|(?!improvisation\b)\w+isation|(?!(?:raised|advised|revised|supervised|unsupervised|compromised|immunocompromised|exercised|excised|incised|promised|surprised|comprised|devised|disguised|improvised|bruised|poised|praised|premised)\b)\w+ised)\b/i.test(text), 'American spelling throughout (v8.46)');
ok(!/\b(UT|Dell|Longhorns?|Texas|Austin|Seton)\b/.test(text + K.OP_CSS + ids.map(K.onePagerBody).join('')), 'no institution is named anywhere in the area or on the sheets');
ok(!/\b(MRN|bed \d|date of birth)/i.test(text), 'nothing that identifies anyone');
ok(recs.every(id => /study aid/i.test(K.onePagerBody(id))), 'every sheet says it is a study aid, not a protocol');

console.log('proc ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
