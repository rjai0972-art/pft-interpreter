
/* ------------------------------------------------------------------------- boot */
wirePop();
applyEdition();   // before the header is wired: an edition rewrites its views
wireHeader();
wirePreview();
render();
sedWatchInit();
window.__pft = { get sed() { return SD; }, get edition() { return ED ? { id: ED.id, name: ED.name, topics: Object.keys(ED.topics), steps: ED.steps.map(st => ({ key: st.key, ids: st.ids.slice() })) } : null; }, nav: { back: () => navGo(-1), forward: () => navGo(1), get list() { return NAV.stack.map(e => e.key); }, get ys() { return NAV.stack.map(e => Math.round(e.y || 0)); }, get at() { return NAV.idx; }, get history() { return NAV.hist; } }, get side() { return sideNow(); }, get state() { return S; }, get result() { return R; }, goto: goto, setMode: setMode, openLearn: openLearn, bank: bankLoad, signature: signature, load: loadState, t3CtZ: () => T3.ctZ, t3Aim: () => ({ yaw: T3.yaw, pitch: T3.pitch, steps: (T3.stick && T3.stick.steps) || 0, ebusNear: T3.ebusNear || null, ebusShown: T3.ebusShown || null }), anatHl: () => anatHl, ctShapes: () => CT.shapes, get EHR() { return EHR; } };
})();
