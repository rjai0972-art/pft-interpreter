// Copies the finished standalone page into ../app/index.html: the file GitHub Pages serves and the desktop app loads.
// The copy never touches the network: the Google Fonts links are removed and the page uses the system font stack.
const fs = require('fs'), path = require('path');
const root = __dirname, dst = path.join(root, '..', 'app');
fs.mkdirSync(dst, { recursive: true });
let html = fs.readFileSync(path.join(root, 'dist', 'PulmCritDaddy_standalone.html'), 'utf8');
const before = html.length;
html = html.replace(/<link\b[^>]*fonts\.(googleapis|gstatic)\.com[^>]*>\s*/g, '');
html = html.replace('<title>PulmCrit Daddy</title>', '<title>PulmCrit Daddy</title>\n<link rel="icon" type="image/png" href="icon.png">');
if (/fonts\.(googleapis|gstatic)\.com/.test(html)) throw new Error('a Google Fonts reference is still in the page');
// v8.31: Rounds on the website. The page is told to look for rounds/index.html beside it (app/rounds/index.html in the repository, which the
// chat that writes Rounds puts there). Where that file is absent, and in the desktop app (which opens this page from a file), nothing changes.
// No link to anyone's private page is written here.
{ const mark = '<div class="app">'; if (html.indexOf(mark) < 0) throw new Error('the page no longer has the mark the Rounds setting goes before');
  html = html.replace(mark, '<script>window.__PCD_ROUNDS={"embed":"rounds/index.html"};</script>\n' + mark); }
if (/__PCD_LINKS\s*=|claude\.ai\/artifact\//.test(html)) throw new Error('a private link is in the public page');
fs.writeFileSync(path.join(dst, 'index.html'), html);
console.log('app/index.html', html.length, 'bytes (removed ' + (before - html.length) + ' bytes of font links)');
// v8.20: the shared edition's own address. It is the same page told which edition to be, so this file only sends the visitor on:
// <site>/shared/ opens <site>/index.html?edition=shared. Nothing is copied, and the two can never drift apart.
const shared = '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<meta name="robots" content="noindex">\n' +
  '<title>PulmCrit Daddy Shared</title>\n<link rel="icon" type="image/png" href="../icon.png">\n<script>location.replace(\'../index.html?edition=shared\' + location.hash);</script>\n</head>\n' +
  '<body>\n<p><a href="../index.html?edition=shared">Open the shared edition of PulmCrit Daddy</a></p>\n</body>\n</html>\n';
fs.mkdirSync(path.join(dst, 'shared'), { recursive: true });
fs.writeFileSync(path.join(dst, 'shared', 'index.html'), shared);
console.log('app/shared/index.html', shared.length, 'bytes');
