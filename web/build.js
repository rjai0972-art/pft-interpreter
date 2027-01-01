// Builds dist/engine.js, the page fragment (for Artifact) and a standalone HTML document.
const fs = require('fs'), path = require('path');
require('./build_engine.js');
require('./build_ui.js');
const rd = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8');
const safe = (js) => js.replace(/<\/script/gi, '<\\/script');
const tpl = rd('src/template.html');
// v8.20: an edition may leave out a module that only holds pictures for pages it does not have (the page asks for them when drawn,
// never at start-up), so the file sent to its readers is smaller. The full page leaves nothing out.
const GONE = (name) => '/* ' + name + ': pictures for pages this edition does not hold */';
const pageOf = (omit) => tpl
  .replace('/*CSS*/', () => rd('src/style.css'))
  .replace('/*ENGINE*/', () => safe(rd('dist/engine.js')))
  .replace('/*GLOSSARY*/', () => safe(rd('src/glossary.js')))
  .replace('/*TERMS*/', () => safe(rd('src/terms.js')))
  .replace('/*EDUCATION*/', () => safe(rd('src/education.js')))
  .replace('/*ANATOMY*/', () => safe(rd('src/anatomy.js')))
  .replace('/*AIRWAYREAL*/', () => safe(rd('src/airway_real.js')))
  .replace('/*ECG*/', () => safe(rd('src/ecg.js')))
  .replace('/*NODULES*/', () => safe(rd('src/nodules.js')))
  .replace('/*PHYSIO*/', () => safe(rd('src/physio.js')))
  .replace('/*HEARTLUNGLAB*/', () => safe(rd('src/heartlung_lab.js')))
  .replace('/*HEARTLUNG*/', () => safe(rd('src/heartlung.js')))
  .replace('/*VENT*/', () => safe(rd('src/vent.js')))
  .replace('/*ECMO*/', () => safe(rd('src/ecmo.js')) + '\n' + safe(rd('src/ecmo2.js')) + '\n' + safe(rd('src/ecmo3.js')))
  .replace('/*WAVES*/', () => safe(rd('src/waves.js')))
  .replace('/*HEMO*/', () => safe(rd('src/hemo.js')))
  .replace('/*HEMOCALC*/', () => safe(rd('src/hemocalc.js')) + '\n' + safe(rd('src/note.js')))
  .replace('/*SWAN*/', () => safe(rd('src/swan.js')))
  .replace('/*DRIPS*/', () => safe(rd('src/drips.js')))
  .replace('/*ECHO*/', () => safe(rd('src/echo.js')))
  .replace('/*CTREAL*/', () => safe(rd('src/ct_real.js')))
  .replace('/*ECHOREAL*/', () => (omit.indexOf('ECHOREAL') >= 0 ? GONE('ECHOREAL') : safe(rd('src/echo_real.js'))))
  .replace('/*ECHOVALS*/', () => safe(rd('src/echovals.js')))
  .replace('/*MONITOR*/', () => safe(rd('src/monitor.js')))
  .replace('/*CMON*/', () => safe(rd('src/cmon.js')))
  .replace('/*LINES*/', () => safe(rd('src/lines.js')))
  .replace('/*PROC*/', () => safe(rd('src/proc.js') + '\n' + rd('src/proc2.js') + '\n' + rd('src/proc3.js') + '\n' + rd('src/rsi.js') + '\n' + rd('src/rsi2.js') + '\n' + rd('src/rsi3.js') + '\n' + rd('src/sed.js') + '\n' + rd('src/sed2.js') + '\n' + rd('src/ctube.js') + '\n' + rd('src/acls.js') + '\n' + rd('src/acid.js') + '\n' + rd('src/calc.js') + '\n' + rd('src/calc2.js')))
  .replace('/*WAVEREAL*/', () => safe(rd('src/wave_real.js')))
  .replace('/*USREAL*/', () => (omit.indexOf('USREAL') >= 0 ? GONE('USREAL') : safe(rd('src/us_real.js'))))
  .replace('/*CONDUCTION*/', () => safe(rd('src/conduction.js')))
  .replace('/*LEADS*/', () => safe(rd('src/leads.js')))
  .replace('/*NODREAL*/', () => (omit.indexOf('NODREAL') >= 0 ? GONE('NODREAL') : safe(rd('src/nod_real.js'))))
  .replace('/*EXAMPLES*/', () => safe(rd('src/examples.js') + '\n' + rd('src/parts.js') + '\n' + rd('src/pftread.js')))
  .replace('/*THREE*/', () => '/* three.js r147 — MIT License, (c) 2010-2022 three.js authors (vendor/three.LICENSE) */\n' + safe(rd('vendor/three.min.js')))
  .replace('/*UI*/', () => safe(rd('dist/ui.js')));
const frag = pageOf([]);
fs.mkdirSync(path.join(__dirname, 'dist'), { recursive: true });
fs.writeFileSync(path.join(__dirname, 'dist/pft_interpreter.page.html'), frag);
const standalone = '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n' +
  '<meta name="color-scheme" content="light dark">\n' + frag.replace(/^<title>/, '<title>') + '\n</head>\n<body>\n</body>\n</html>\n';
// The fragment starts with <title>, <meta>, <link>, <style> (valid in head) followed by body content. Split for a proper document.
const docOf = (fr) => { const i = fr.indexOf('</style>') + '</style>'.length, headPart = fr.slice(0, i), bodyPart = fr.slice(i);
  return '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n<meta name="color-scheme" content="light dark">\n' +
    headPart + '\n</head>\n<body>\n' + bodyPart + '\n</body>\n</html>\n'; };
const doc = docOf(frag);
fs.writeFileSync(path.join(__dirname, 'dist/PulmCritDaddy_standalone.html'), doc);
// The published page (claude.ai artifact): the same document, with the root padded by the phone's safe-area insets, which the page's
// viewport-fit=cover asks for (the publishing tool used to add this in its own skeleton; it now takes a whole document).
const SAFE = '<style>:root{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}</style>\n';
const artifactOf = (d) => d.replace('<meta name="color-scheme" content="light dark">\n', '<meta name="color-scheme" content="light dark">\n' + SAFE);
// v8.22: links to the owner's other private pages (web/local.json, which is not in the repository) go into the owner's Claude page
// only: the public web and desktop builds and the shared edition do not carry them.
let LOCAL = {}; try { LOCAL = JSON.parse(rd('local.json')); } catch (e) { LOCAL = {}; }
const withLinks = (html) => { const links = LOCAL.links && typeof LOCAL.links === 'object' ? LOCAL.links : null, a = '<div class="app">';
  if (!links || !Object.keys(links).every(k => /^https:\/\/claude\.ai\/[A-Za-z0-9/_-]+$/.test(links[k]))) return html;
  const emb = LOCAL.rounds && /^[a-z0-9_-]+(\/[a-z0-9_.-]+)*\.html$/.test(String(LOCAL.rounds.embed || '')) ? { embed: LOCAL.rounds.embed } : null;   // v8.25: a page among the artifact's own files to show as the Rounds section
  return html.replace(a, '<script>window.__PCD_LINKS=' + JSON.stringify(links) + ';' + (emb ? 'window.__PCD_ROUNDS=' + JSON.stringify(emb) + ';' : '') + '</script>\n' + a); };
fs.writeFileSync(path.join(__dirname, 'dist/pft_interpreter.artifact.html'), withLinks(artifactOf(doc)));
// v8.28: a second copy of the Claude page, for a link the owner can make public: the same document under its own title, with none
// of the owner's private links. It looks for Rounds among its files only if local.json says the public copy carries it
// ("public": { "rounds": true }); without that it is the public page and nothing more.
const publicOf = (html) => { const t = '<title>PulmCrit Daddy</title>', a = '<div class="app">'; if (html.indexOf(t) < 0 || html.indexOf(a) < 0) throw new Error('the page no longer has the marks the public copy is cut at');
  const emb = LOCAL.public && LOCAL.public.rounds && LOCAL.rounds && /^[a-z0-9_-]+(\/[a-z0-9_.-]+)*\.html$/.test(String(LOCAL.rounds.embed || '')) ? { embed: LOCAL.rounds.embed } : null;
  return html.replace(t, '<title>PulmCrit Daddy Public</title>').replace(a, (emb ? '<script>window.__PCD_ROUNDS=' + JSON.stringify(emb) + ';</script>\n' : '') + a); };
fs.writeFileSync(path.join(__dirname, 'dist/pcd_public.artifact.html'), publicOf(artifactOf(doc)));
// v8.20: an edition is the same document with its id set before the app starts, its own title in the tab and its own description
// (src/ui_8b_edition.js says what an edition holds). The shared edition is published at its own link without the pictures of the
// echo, nodule and vascular ultrasound pages, which it does not have; the full page also takes ?edition=shared.
const edition = (html, id, title, about) => { const t = '<title>PulmCrit Daddy</title>', a = '<div class="app">', m = /<meta name="claude:search" content="[^"]*">/;
  if (html.indexOf(t) < 0 || html.indexOf(a) < html.indexOf('</style>') || !m.test(html) || /"/.test(about)) throw new Error('the page no longer has the marks an edition is cut at');
  return html.replace(t, '<title>' + title + '</title>').replace(m, '<meta name="claude:search" content="' + about + '">').replace(a, '<script>window.__PCD_EDITION=' + JSON.stringify(id) + ';</script>\n' + a); };
const SHARED_ABOUT = 'The shared edition of PulmCrit Daddy, a study guide: lung anatomy, respiratory physiology and a bronchial tree navigator. A reader works through fourteen pages with figures to handle: a scope to drive through the airways, the tree in three dimensions, CT sections, the nodal stations, an oxygen dissociation lab and a heart and lung lab. Paper-coloured pages with slate ink and an orange accent, light or dark. A teaching reference, like an anatomy atlas with simulators.';
const sharedDoc = edition(docOf(pageOf(['ECHOREAL', 'NODREAL', 'USREAL'])), 'shared', 'PulmCrit Daddy Shared', SHARED_ABOUT);
fs.writeFileSync(path.join(__dirname, 'dist/PulmCritDaddy_shared.html'), sharedDoc);
fs.writeFileSync(path.join(__dirname, 'dist/pcd_shared.artifact.html'), artifactOf(sharedDoc));
console.log('fragment', frag.length, 'standalone', doc.length, 'shared edition', sharedDoc.length);
