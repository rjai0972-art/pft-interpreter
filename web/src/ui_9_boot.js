
/* ------------------------------------------------------------------------- boot */
wirePop();
wireHeader();
wirePreview();
render();
sedWatchInit();
window.__pft = { get sed() { return SD; }, nav: { back: () => navGo(-1), forward: () => navGo(1), get list() { return NAV.stack.map(e => e.key); }, get ys() { return NAV.stack.map(e => Math.round(e.y || 0)); }, get at() { return NAV.idx; }, get history() { return NAV.hist; } }, get side() { return sideNow(); }, get state() { return S; }, get result() { return R; }, goto: goto, setMode: setMode, openLearn: openLearn, bank: bankLoad, signature: signature, load: loadState, t3CtZ: () => T3.ctZ, anatHl: () => anatHl, ctShapes: () => CT.shapes, get EHR() { return EHR; } };
})();
