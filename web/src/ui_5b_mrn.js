/* v8.39: an MRN for a saved PFT read. The reader asked to file reads under the record number, typed or scanned by the camera,
   and chose to keep the numbers locked: each MRN is encrypted in this browser under a passcode the reader sets (AES-GCM, the key
   from PBKDF2-SHA-256 over the passcode and a random salt), in a store of its own beside the case bank. The bank's records,
   its exports, the review log and case codes never hold an MRN. The key lives in memory for the visit, until Lock or the page
   closes; the passcode is never stored, so a forgotten one cannot be recovered: the MRNs are then reset, the reads kept.
   A scan reads a picture of a wristband or label in this page (the same engine as the report reader, and the device's barcode
   reader where it has one), offers the numbers it found, and keeps nothing else of the picture. */
const MRN_KEY = 'pft.mrn.v1', MRN_ITER = 310000, MRN_CHECK = 'pulmcrit-mrn';
const MRN = { key: null, open: {}, busy: false };
const mrnOK = () => !!(window.crypto && window.crypto.subtle && window.TextEncoder);
const b64 = (buf) => { const a = new Uint8Array(buf); let s = ''; for (let i = 0; i < a.length; i++) s += String.fromCharCode(a[i]); return btoa(s); };
const unb64 = (s) => { const t = atob(s), a = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) a[i] = t.charCodeAt(i); return a; };
function mrnStore() { const v = lsGet(MRN_KEY); return v && v.v === 1 && v.salt && v.check && v.items ? v : null; }
const mrnSetUp = () => !!mrnStore(), mrnUnlocked = () => !!MRN.key, mrnHas = (id) => { const st = mrnStore(); return !!(st && st.items[id]); };
const mrnClean = (t) => String(t || '').replace(/[^0-9A-Za-z]/g, '').toUpperCase().slice(0, 16);
async function mrnDerive(pass, salt, iter) {
  const raw = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: salt, iterations: iter, hash: 'SHA-256' }, raw, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function mrnSeal(key, text) { const iv = crypto.getRandomValues(new Uint8Array(12)); return { iv: b64(iv), ct: b64(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, new TextEncoder().encode(text))) }; }
async function mrnOpen(key, box) { return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(box.iv) }, key, unb64(box.ct))); }
/* set the passcode (first time) or try it (after): true when the vault is open */
async function mrnUnlock(pass) {
  if (!mrnOK()) return false;
  let st = mrnStore();
  if (!st) { const salt = crypto.getRandomValues(new Uint8Array(16)), key = await mrnDerive(pass, salt, MRN_ITER); st = { v: 1, salt: b64(salt), iter: MRN_ITER, check: await mrnSeal(key, MRN_CHECK), items: {} }; if (!lsSet(MRN_KEY, st)) return false; MRN.key = key; MRN.open = {}; return true; }
  try { const key = await mrnDerive(pass, unb64(st.salt), st.iter || MRN_ITER); if (await mrnOpen(key, st.check) !== MRN_CHECK) return false;
    MRN.key = key; MRN.open = {}; const ids = Object.keys(st.items); for (let i = 0; i < ids.length; i++) { try { MRN.open[ids[i]] = await mrnOpen(key, st.items[ids[i]]); } catch (e) { /* one damaged entry does not lock the rest */ } }
    return true; } catch (e) { return false; }
}
function mrnLock() { MRN.key = null; MRN.open = {}; }
async function mrnPut(id, mrn) { const st = mrnStore(); if (!st || !MRN.key) return false; mrn = mrnClean(mrn); if (!mrn) return false; st.items[id] = await mrnSeal(MRN.key, mrn); MRN.open[id] = mrn; return lsSet(MRN_KEY, st); }
function mrnDrop(id) { const st = mrnStore(); if (st && st.items[id]) { delete st.items[id]; lsSet(MRN_KEY, st); } delete MRN.open[id]; }
function mrnReset() { try { window.localStorage.removeItem(MRN_KEY); } catch (e) { /* nothing kept */ } mrnLock(); }
const mrnCount = () => { const st = mrnStore(); return st ? Object.keys(st.items).length : 0; };

/* the passcode box: to set one (twice) or to give it. `done` is called once the vault is open. */
function mrnPassBox(done, why) {
  const fresh = !mrnSetUp(), p1 = h('input', { type: 'password', class: 'mrn-pass', autocomplete: fresh ? 'new-password' : 'current-password', 'aria-label': fresh ? 'Choose a passcode' : 'Passcode', placeholder: fresh ? 'New passcode (6+)' : 'Passcode', 'data-mrn-pass': '1' });
  const p2 = fresh ? h('input', { type: 'password', class: 'mrn-pass', autocomplete: 'new-password', 'aria-label': 'The passcode again', placeholder: 'The passcode again', 'data-mrn-pass2': '1' }) : null;
  const note = h('p', { class: 'mrn-err', role: 'alert', 'data-mrn-err': '1', hidden: true });
  const say = (t) => { note.textContent = t; note.hidden = !t; };
  const go = async () => { if (MRN.busy) return; const a = p1.value;
    if (fresh && a.length < 6) { say('Use 6 characters or more.'); return; } if (fresh && a !== p2.value) { say('The two do not match.'); return; } if (!a) { say('Type the passcode.'); return; }
    MRN.busy = true; btn.disabled = true; say(''); let ok = false; try { ok = await mrnUnlock(a); } catch (e) { ok = false; } MRN.busy = false; btn.disabled = false; p1.value = ''; if (p2) p2.value = '';
    if (!ok) { say(fresh ? 'The passcode could not be set here: this browser will not keep it.' : 'That is not the passcode.'); return; } done(); };
  const btn = h('button', { type: 'button', class: 'btn sm primary', 'data-mrn-unlock': '1', text: fresh ? 'Set the passcode' : 'Unlock', onclick: go });
  [p1, p2].forEach(x => { if (x) x.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); go(); } }); });
  return h('div', { class: 'mrn-box', 'data-mrn-box': fresh ? 'new' : 'locked' }, [
    h('p', { class: 'fine', text: why || (fresh ? 'MRNs are kept encrypted in this browser under a passcode you choose. It is not stored anywhere: if it is forgotten the MRNs cannot be read again (the saved reads stay).' : 'The MRNs are locked. Give the passcode to see them, search them or add one.') }),
    h('div', { class: 'mrn-row' }, [p1, p2, btn]), note]);
}
/* a camera or picture button that offers the numbers it reads; `pick` gets the one chosen */
function mrnScanBtn(pick) {
  if (typeof readPicAvail !== 'function' || !readPicAvail()) return null;
  const out = h('span', { class: 'mrn-found', 'data-mrn-found': '0', 'aria-live': 'polite' });
  const file = h('input', { type: 'file', accept: 'image/*', capture: 'environment', class: 'rd-file', 'data-mrn-file': '1', 'aria-label': 'Scan an MRN with the camera',
    onchange: async (e) => { const f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f) return; out.textContent = 'Reading…'; out.setAttribute('data-mrn-found', '0');
      let found = []; try { found = await mrnScan(f); } catch (err) { out.textContent = typeof rdWhy === 'function' ? rdWhy(err) : 'The picture could not be read.'; return; }
      out.textContent = ''; out.setAttribute('data-mrn-found', String(found.length));
      if (!found.length) { out.textContent = 'No record number was found. Try closer and straighter, or type it.'; return; }
      if (found.length === 1) { pick(found[0]); out.textContent = 'Read ' + found[0] + '. Check it against the band.'; return; }
      out.appendChild(h('span', { class: 'fine', text: 'Which one?' })); found.slice(0, 4).forEach(m => out.appendChild(h('button', { type: 'button', class: 'ch', 'data-mrn-pick': m, text: m, onclick: () => { pick(m); out.textContent = 'Check it against the band.'; } }))); } });
  const id = uid('ms'); file.id = id;
  return h('span', { class: 'mrn-scan' }, [h('label', { class: 'btn sm', for: id, 'data-mrn-scan': '1', text: 'Scan' }), file, out]);
}
async function mrnScan(file) {
  const found = [];
  /* a barcode first, where the device reads them itself */
  try { if (window.BarcodeDetector) { const bmp0 = await createImageBitmap(file), codes = await new window.BarcodeDetector().detect(bmp0); codes.forEach(c => { const m = mrnClean(c.rawValue); if (/^\d{5,12}$/.test(m) && found.indexOf(m) < 0) found.push(m); }); } } catch (e) { /* no barcode reader here */ }
  if (typeof rdProbe === 'function' && !(await rdProbe())) { if (found.length) return found; throw new Error('start'); }
  const bmp = await rdBitmap(file), sc = rdScale(bmp), long = Math.max(bmp.width, bmp.height);
  let tsv = await rdOcr(await rdRender(bmp, sc));
  const mh = PFT_READ.wordHeight(tsv), up = mh > 0 && mh < 22 ? Math.min(sc * 32 / mh, Math.max(sc, Math.min(3, 3600 / long))) : sc;
  if (up > sc * 1.25 && !PFT_READ.findMrn(PFT_READ.linesFromTsv(tsv)).length) tsv = await rdOcr(await rdRender(bmp, up));
  if (bmp.close) bmp.close();
  PFT_READ.findMrn(PFT_READ.linesFromTsv(tsv)).forEach(m => { if (found.indexOf(m) < 0) found.push(m); });
  return found;
}
/* in the save panel: an MRN box (typed or scanned) and, when one is given, the passcode */
function mrnSaveRow() {
  if (!mrnOK()) return { el: null, value: () => '', ready: async () => true, clear: () => {} };
  const inp = h('input', { type: 'text', id: 'bank-mrn', class: 'mrn-in', inputmode: 'numeric', autocomplete: 'off', maxlength: '16', placeholder: 'Optional', 'aria-label': 'MRN', 'data-mrn-in': '1' });
  const slot = h('div', { class: 'mrn-slot', 'data-mrn-slot': '1' });
  const el = h('div', { class: 'mrn-save', 'data-mrn-save': '1' }, [h('div', { class: 'mrn-row' }, [h('label', { for: 'bank-mrn', class: 'mrn-l', text: 'MRN' }), inp, mrnScanBtn((m) => { inp.value = m; })]),
    h('p', { class: 'fine', text: 'Optional. Kept encrypted in this browser under your passcode; never in the bank’s exports, never sent.' }), slot]);
  return { el: el, value: () => mrnClean(inp.value), clear: () => { inp.value = ''; slot.textContent = ''; },
    /* resolves once the vault is open (asking for the passcode in the panel if it is not); never resolves false, the reader cancels instead */
    ready: () => new Promise((res) => { if (!mrnClean(inp.value) || mrnUnlocked()) { res(true); return; } slot.textContent = ''; const box = mrnPassBox(() => { slot.textContent = ''; res(true); }); slot.appendChild(box); const f = box.querySelector('input'); if (f) f.focus(); }) };
}
/* on the bank page: lock state, a search by MRN, and Reset */
let mrnQuery = '';
function mrnBankBar(repaint) {
  if (!mrnOK() || (!mrnSetUp() && !mrnCount())) return null;
  const n = mrnCount();
  if (!mrnUnlocked()) return h('div', { class: 'mrn-bar', 'data-mrn-bar': 'locked' }, [h('b', { text: 'MRNs' }), h('span', { class: 'fine', text: n + (n === 1 ? ' read has' : ' reads have') + ' an MRN, locked.' }), mrnPassBox(repaint, 'Give the passcode to see and search them.'), mrnResetBtn(repaint)]);
  const q = h('input', { type: 'text', class: 'mrn-in', inputmode: 'numeric', autocomplete: 'off', placeholder: 'Find by MRN', 'aria-label': 'Find saved reads by MRN', 'data-mrn-find': '1', value: mrnQuery, oninput: (e) => { mrnQuery = mrnClean(e.target.value); repaint(true); } });
  return h('div', { class: 'mrn-bar', 'data-mrn-bar': 'open' }, [h('b', { text: 'MRNs' }), h('span', { class: 'fine', text: 'Unlocked for this visit. MRNs are never in the exports below.' }),
    h('div', { class: 'mrn-row' }, [q, mrnScanBtn((m) => { q.value = m; mrnQuery = m; repaint(true); }), h('button', { type: 'button', class: 'btn sm', 'data-mrn-lock': '1', text: 'Lock', onclick: () => { mrnLock(); mrnQuery = ''; repaint(); } })])]);
}
function mrnResetBtn(repaint) { let armed = false; const b = h('button', { type: 'button', class: 'lnk mrn-reset', 'data-mrn-reset': '1', text: 'Forgot the passcode? Reset the MRNs', onclick: () => { if (!armed) { armed = true; b.textContent = 'Tap again to erase every stored MRN (the reads stay)'; setTimeout(() => { armed = false; b.textContent = 'Forgot the passcode? Reset the MRNs'; }, 4000); return; } mrnReset(); toast('The stored MRNs were erased'); repaint(); } }); return b; }
const mrnMatch = (c) => !mrnQuery || (mrnUnlocked() && (MRN.open[c.id] || '').indexOf(mrnQuery) >= 0);
/* on a saved case: its MRN (or that it has one, locked), and a way to add or change it while unlocked */
function mrnCaseTag(c, repaint) {
  if (!mrnOK()) return null;
  if (!mrnUnlocked()) return mrnHas(c.id) ? h('span', { class: 'mrn-tag locked', 'data-mrn-tag': 'locked', text: 'MRN locked' }) : null;
  const cur = MRN.open[c.id] || '';
  const edit = h('button', { type: 'button', class: 'lnk mrn-edit', 'data-mrn-edit': c.id, text: cur ? 'change' : 'Add an MRN', onclick: () => {
    const inp = h('input', { type: 'text', class: 'mrn-in', inputmode: 'numeric', autocomplete: 'off', maxlength: '16', 'aria-label': 'MRN for this read', value: cur, 'data-mrn-in': c.id });
    const save = h('button', { type: 'button', class: 'btn sm primary', 'data-mrn-set': c.id, text: 'Keep', onclick: async () => { const v = mrnClean(inp.value); if (v) await mrnPut(c.id, v); else mrnDrop(c.id); repaint(); } });
    wrap.textContent = ''; wrap.appendChild(h('span', { class: 'mrn-row' }, [inp, mrnScanBtn((m) => { inp.value = m; }), save])); inp.focus(); } });
  const wrap = h('span', { class: 'mrn-tag', 'data-mrn-tag': cur ? 'open' : 'none' }, [cur ? h('span', { class: 'mrn-v', 'data-mrn-v': '1', text: 'MRN ' + cur }) : null, edit]);
  return wrap;
}
