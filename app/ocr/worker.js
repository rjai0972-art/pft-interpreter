/* PulmCrit Daddy: reads the text of a picture, in this page, with the Tesseract engine (Apache-2.0; see README.md beside this file).
   It fetches only the engine's own files from this folder. The picture and the text never leave the device. */
'use strict';
let ready = null, api = null, M = null;
const simd = () => { try { return WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11])); } catch (e) { return false; } };
const get = async (f) => { const r = await fetch(f); if (!r.ok) throw new Error('missing ' + f); return r; };
const gunzip = async (r) => { if (typeof DecompressionStream === 'undefined') throw new Error('old-browser'); return new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); };
function start() {
  if (ready) return ready;
  ready = (async () => {
    const name = simd() ? 'tesseract-core-simd-lstm' : 'tesseract-core-lstm';
    importScripts(name + '.js');
    const got = await Promise.all([get(name + '.wasm').then(r => r.arrayBuffer()), get('eng.traineddata.gz').then(gunzip)]);
    M = await self.TesseractCore({ wasmBinary: got[0], TesseractProgress: (p) => postMessage({ type: 'progress', p: p }) });
    M.FS.writeFile('eng.traineddata', got[1]);
    api = new M.TessBaseAPI();
    if (api.Init(null, 'eng', 1) === -1) throw new Error('init');   // 1: the LSTM engine alone
  })();
  ready.catch(() => { ready = null; });
  return ready;
}
onmessage = async (e) => {
  const m = e.data || {};
  if (m.type !== 'read') return;
  try {
    await start();
    postMessage({ type: 'state', s: 'reading' });
    M.FS.writeFile('/input', m.image);
    if (api.SetImageFile(1, 0) === 1) throw new Error('image');
    api.SetVariable('tessedit_pageseg_mode', String(m.psm || 6));   // 6: one block of text, which keeps a table's rows as lines
    api.Recognize(null);
    const tsv = api.GetTSVText();
    try { M.FS.unlink('/input'); } catch (err) { /* nothing to remove */ }
    postMessage({ type: 'done', tsv: tsv });
  } catch (err) { postMessage({ type: 'error', why: String((err && err.message) || err) }); }
};
