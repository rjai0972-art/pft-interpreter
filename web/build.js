// Builds dist/engine.js, the page fragment (for Artifact) and a standalone HTML document.
const fs = require('fs'), path = require('path');
require('./build_engine.js');
require('./build_ui.js');
const rd = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8');
const safe = (js) => js.replace(/<\/script/gi, '<\\/script');
const tpl = rd('src/template.html');
const frag = tpl
  .replace('/*CSS*/', () => rd('src/style.css'))
  .replace('/*ENGINE*/', () => safe(rd('dist/engine.js')))
  .replace('/*GLOSSARY*/', () => safe(rd('src/glossary.js')))
  .replace('/*TERMS*/', () => safe(rd('src/terms.js')))
  .replace('/*EDUCATION*/', () => safe(rd('src/education.js')))
  .replace('/*ANATOMY*/', () => safe(rd('src/anatomy.js')))
  .replace('/*ECG*/', () => safe(rd('src/ecg.js')))
  .replace('/*NODULES*/', () => safe(rd('src/nodules.js')))
  .replace('/*PHYSIO*/', () => safe(rd('src/physio.js')))
  .replace('/*HEARTLUNGLAB*/', () => safe(rd('src/heartlung_lab.js')))
  .replace('/*HEARTLUNG*/', () => safe(rd('src/heartlung.js')))
  .replace('/*VENT*/', () => safe(rd('src/vent.js')))
  .replace('/*ECMO*/', () => safe(rd('src/ecmo.js')))
  .replace('/*WAVES*/', () => safe(rd('src/waves.js')))
  .replace('/*HEMO*/', () => safe(rd('src/hemo.js')))
  .replace('/*HEMOCALC*/', () => safe(rd('src/hemocalc.js')))
  .replace('/*SWAN*/', () => safe(rd('src/swan.js')))
  .replace('/*DRIPS*/', () => safe(rd('src/drips.js')))
  .replace('/*ECHO*/', () => safe(rd('src/echo.js')))
  .replace('/*CTREAL*/', () => safe(rd('src/ct_real.js')))
  .replace('/*ECHOREAL*/', () => safe(rd('src/echo_real.js')))
  .replace('/*ECHOVALS*/', () => safe(rd('src/echovals.js')))
  .replace('/*MONITOR*/', () => safe(rd('src/monitor.js')))
  .replace('/*CMON*/', () => safe(rd('src/cmon.js')))
  .replace('/*LINES*/', () => safe(rd('src/lines.js')))
  .replace('/*PROC*/', () => safe(rd('src/proc.js') + '\n' + rd('src/proc2.js') + '\n' + rd('src/proc3.js') + '\n' + rd('src/rsi.js') + '\n' + rd('src/rsi2.js') + '\n' + rd('src/rsi3.js') + '\n' + rd('src/sed.js') + '\n' + rd('src/sed2.js') + '\n' + rd('src/acid.js') + '\n' + rd('src/calc.js') + '\n' + rd('src/calc2.js')))
  .replace('/*WAVEREAL*/', () => safe(rd('src/wave_real.js')))
  .replace('/*USREAL*/', () => safe(rd('src/us_real.js')))
  .replace('/*CONDUCTION*/', () => safe(rd('src/conduction.js')))
  .replace('/*LEADS*/', () => safe(rd('src/leads.js')))
  .replace('/*NODREAL*/', () => safe(rd('src/nod_real.js')))
  .replace('/*EXAMPLES*/', () => safe(rd('src/examples.js')))
  .replace('/*THREE*/', () => '/* three.js r147 — MIT License, (c) 2010-2022 three.js authors (vendor/three.LICENSE) */\n' + safe(rd('vendor/three.min.js')))
  .replace('/*UI*/', () => safe(rd('dist/ui.js')));
fs.mkdirSync(path.join(__dirname, 'dist'), { recursive: true });
fs.writeFileSync(path.join(__dirname, 'dist/pft_interpreter.page.html'), frag);
const standalone = '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n' +
  '<meta name="color-scheme" content="light dark">\n' + frag.replace(/^<title>/, '<title>') + '\n</head>\n<body>\n</body>\n</html>\n';
// The fragment starts with <title>, <link>, <style> (valid in head) followed by body content. Split for a proper document.
const i = frag.indexOf('</style>') + '</style>'.length;
const headPart = frag.slice(0, i), bodyPart = frag.slice(i);
const doc = '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n<meta name="color-scheme" content="light dark">\n' +
  headPart + '\n</head>\n<body>\n' + bodyPart + '\n</body>\n</html>\n';
fs.writeFileSync(path.join(__dirname, 'dist/PulmCritDaddy_standalone.html'), doc);
// The published page (claude.ai artifact): the same document, with the root padded by the phone's safe-area insets, which the page's
// viewport-fit=cover asks for (the publishing tool used to add this in its own skeleton; it now takes a whole document).
const SAFE = '<style>:root{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}</style>\n';
fs.writeFileSync(path.join(__dirname, 'dist/pft_interpreter.artifact.html'), doc.replace('<meta name="color-scheme" content="light dark">\n', '<meta name="color-scheme" content="light dark">\n' + SAFE));
console.log('fragment', frag.length, 'standalone', doc.length);
