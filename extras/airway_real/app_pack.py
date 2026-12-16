#!/usr/bin/env python3
"""app_pack.py - put the real airway (build_real.py) into the PulmCrit Daddy navigator's own terms.

1. map_tree: give every real branch one of the navigator's airway ids (trachea ... rb10, lb10), using the navigator's
   drawn tree (anatomy.js TREE3D) as the template for which opening is which.
2. paths: one centreline path per id (the route the scope takes), its calibre, and where it leaves its parent's path.
3. pack: the hollow model as one mesh with a triangle range per id, plus paths, nodes and a landmark fit for the vessels,
   written as web/src/airway_real.js.
App frame: mm, carina at the origin, x toward the patient's LEFT, y anterior, z up (this project's x has the other sign).
"""
import base64, json
import numpy as np
from scipy import ndimage as ndi
from scipy.spatial import cKDTree
from scipy.optimize import linear_sum_assignment
import ingest as ing
import build_real as br

KIDS = {"trachea": ["rmb", "lmb"], "rmb": ["rul", "bi"], "rul": ["rb1", "rb2", "rb3"], "bi": ["rml", "rll"], "rml": ["rb4", "rb5"],
        "rll": ["rb6", "rb7", "rb8", "rb9", "rb10"], "lmb": ["lul", "lll"], "lul": ["lud", "ling"], "lud": ["lb12", "lb3"],
        "ling": ["lb4", "lb5"], "lll": ["lb6", "lb78", "lb9", "lb10"]}
ORDER = ["larynx", "trachea", "rmb", "rul", "rb1", "rb2", "rb3", "bi", "rml", "rb4", "rb5", "rll", "rb6", "rb7", "rb8", "rb9", "rb10",
         "lmb", "lul", "lud", "lb12", "lb3", "ling", "lb4", "lb5", "lll", "lb6", "lb78", "lb9", "lb10"]
B_APP = {"trachea": [0, 0, 0], "rmb": [-12, -3, -21], "rul": [-23, -6, -18], "rb1": [-42, -6, 6], "rb2": [-54, -24, -14], "rb3": [-54, 10, -26],
         "bi": [-18, -6, -48], "rml": [-25, 8, -60], "rb4": [-50, 22, -80], "rb5": [-28, 30, -86], "rll": [-22, -12, -62], "rb6": [-32, -34, -62],
         "rb7": [-14, -6, -94], "rb8": [-36, 14, -100], "rb9": [-54, -6, -98], "rb10": [-30, -30, -102], "lmb": [34, -6, -30], "lul": [46, 4, -26],
         "lud": [50, 2, -12], "lb12": [54, -12, 12], "lb3": [62, 20, -16], "ling": [54, 16, -46], "lb4": [66, 26, -56], "lb5": [58, 26, -72],
         "lll": [38, -10, -43], "lb6": [50, -38, -54], "lb78": [40, 10, -98], "lb9": [66, -6, -96], "lb10": [48, -34, -102]}
FLIP = np.array([-1.0, 1.0, 1.0])
unit = ing.unit


def bapp(k):
    return np.array(B_APP[k], float) * FLIP


def map_tree(L, min_len=10.0, log=print):
    Br, an = L["Br"], L["an"]
    major = lambda b: [c for c in Br[b]["children"] if ing.subtree_len(Br, c) >= min_len]
    M = {}

    def score(cands, kids, X, pref):
        D = np.array([unit(br.centroid(Br, c) - pref) for c in cands])
        T = np.array([unit(bapp(k) - bapp(X)) for k in kids])
        Dc, Tc = D - D.mean(0), T - T.mean(0)
        Dc /= np.linalg.norm(Dc, axis=1, keepdims=True) + 1e-9
        Tc /= np.linalg.norm(Tc, axis=1, keepdims=True) + 1e-9
        return D @ T.T + Dc @ Tc.T

    def match(cands, kids, X, pref):
        S = score(cands, kids, X, pref)
        r, c = linear_sum_assignment(-S)
        return S, dict(zip(r.tolist(), c.tolist())), float(S[r, c].mean())

    def split(X, pieces, route):
        kids = KIDS.get(X, [])
        e = pieces[-1]
        M[X] = dict(own=list(pieces), route=list(route), kids={}, twigs=[], absent=False)
        if not kids:                                           # a segmental bronchus: follow the main line while a scope could
            cur, total = e, sum(ing.plen(Br[p]["P"]) for p in pieces)
            while Br[cur]["children"] and total < 45.0:
                nxt = max(Br[cur]["children"], key=lambda c: ing.subtree_len(Br, c))
                if float(np.median(Br[nxt]["rl"])) < 1.0:
                    break
                M[X]["own"].append(nxt)
                total += ing.plen(Br[nxt]["P"])
                cur = nxt
            return
        pref = Br[e]["P"][-1]
        cands, par, was_split = major(e), {}, []
        for c in cands:
            par[c] = e
        slen = lambda c: ing.subtree_len(Br, c)
        twig_guard = 0
        while True:
            if len(cands) >= len(kids):
                # a small branch may be a real small segment (right B7) or an extra twig (a subsuperior bronchus): take it
                # for a twig only if dropping it and splitting a big unsplit trunk instead fits the drawing clearly better
                big = max(slen(c) for c in cands)
                cur_fit = match(cands, kids, X, pref)[2]
                alt = None
                if len(cands) == len(kids) and twig_guard < 3:
                    for t in [c for c in cands if slen(c) < 0.15 * big]:
                        for c in [c for c in cands if c != t and len(major(c)) >= 2 and slen(c) >= 0.5 * big]:
                            trial = [x for x in cands if x not in (t, c)] + major(c)
                            if len(trial) < len(kids):
                                continue
                            sc = match(trial, kids, X, pref)[2]
                            if alt is None or sc > alt[0]:
                                alt = (sc, t, c)
                if alt is not None and alt[0] > cur_fit + 0.08:
                    _, t, c = alt
                    twig_guard += 1
                    ch = major(c)
                    cands = [x for x in cands if x not in (t, c)] + ch
                    M[X]["twigs"].append(t)
                    was_split.append(c)
                    for x in ch:
                        par[x] = c
                    continue
                break
            best = None
            mean_len = float(np.mean([slen(x) for x in cands])) if cands else 0.0
            allowed = [c for c in cands if len(major(c)) >= 2 and slen(c) >= 0.5 * mean_len] or [c for c in cands if len(major(c)) >= 2]
            for c in allowed:                                   # try each possible split, keep the one that fits the drawing best
                ch = major(c)
                trial = [x for x in cands if x != c] + ch
                sc = match(trial, kids, X, pref)[2]
                if best is None or sc > best[0]:
                    best = (sc, c, ch)
            if best is None:
                break
            _, c, ch = best
            cands = [x for x in cands if x != c] + ch
            was_split.append(c)
            for x in ch:
                par[x] = c
        if not cands:
            for k in kids:
                M[k] = dict(own=[], route=[], kids={}, twigs=[], absent=True)
                M[X]["kids"][k] = None
            return
        S, pairs, mean = match(cands, kids, X, pref)
        got = {kids[j]: [cands[i]] for i, j in pairs.items()}
        for i, c in enumerate(cands):
            if i not in pairs:
                got.setdefault(kids[int(S[i].argmax())], []).append(c)
        # main trunk = the split pieces strung from e; anything split off it is an off-path trunk
        cur = e
        while True:
            nxt = [t for t in was_split if par[t] == cur]
            if not nxt:
                break
            cur = max(nxt, key=lambda t: ing.subtree_len(Br, t))
            M[X]["own"].append(cur)
        own = M[X]["own"]
        M[X]["fit"] = round(mean, 2)
        for k in kids:
            if k not in got:
                M[k] = dict(own=[], route=[], kids={}, twigs=[], absent=True)
                M[X]["kids"][k] = None
                log("  %s: no real branch for %s" % (X, k))
                continue
            root = got[k][0]
            rt, p = [], par[root]
            while p not in own:
                rt.insert(0, p)
                p = par[p]
            M[X]["kids"][k] = dict(root=root, takeoff=p, extra=got[k][1:])
            split(k, rt + [root], rt)
        return

    M["trachea"] = dict(own=list(an["trachea"]), route=[], kids={}, twigs=[], absent=False, fit=None)
    for side, k in (("right", "rmb"), ("left", "lmb")):
        ch = an[side]["chain"]
        M["trachea"]["kids"][k] = dict(root=ch[0], takeoff=an["trachea"][-1], extra=[])
        split(k, list(ch), [])
    # territory: every real branch gets the deepest id whose subtree holds it (off-path trunk pieces stay with the parent)
    terr = {b: "trachea" for b in Br}

    def claim(b, k):
        for j in br.desc(Br, b):
            terr[j] = k

    def walk(X):
        for k, info in M[X]["kids"].items():
            if info is None:
                continue
            for b in [info["root"]] + info["extra"]:
                claim(b, k)
            walk(k)
    walk("trachea")
    return M, terr


def make_paths(L, W, M, step=1.5):
    """centreline path per id in RAS (origin at the carinal ridge), calibre, and take-off depth on the parent's path."""
    Br, D, lo, h = L["Br"], L["D"], L["lo"], L["h"]
    out = {}

    def poly(pieces):
        P = np.concatenate([Br[p]["P"] if i == 0 else Br[p]["P"][1:] for i, p in enumerate(pieces)])
        r = np.concatenate([Br[p]["rl"] if i == 0 else Br[p]["rl"][1:] for i, p in enumerate(pieces)])
        return P, r

    def ridge(P):
        t = unit(P[-1] - P[max(0, len(P) - 8)])
        s = np.arange(0.5, 12.0, 0.25)
        val = ndi.map_coordinates(D, ((P[-1] + s[:, None] * t - lo) / h).T, order=1, mode="nearest")
        hit = np.flatnonzero(val > 0)
        return P[-1] + (float(s[hit[0]]) if len(hit) else 3.0) * t

    def resample(P):
        s = br.arc(P)
        n = max(2, int(np.ceil(s[-1] / step)) + 1)
        sv = np.linspace(0, s[-1], n)
        return np.stack([np.interp(sv, s, P[:, i]) for i in range(3)], 1)

    for X in ORDER:
        if X == "larynx" or X not in M:
            continue
        m = M[X]
        if m["absent"]:
            out[X] = dict(absent=True)
            continue
        P, r = poly(m["own"])
        junc = {}                                              # depth of the end of each own piece
        acc = 0.0
        for p in m["own"]:
            acc += ing.plen(Br[p]["P"])
            junc[p] = acc
        if X == "trachea":
            Pt, _, st = br.chain_line(Br, m["own"])
            i = int(np.searchsorted(st, W["inlet"]["s_cut"]))
            cut = float(st[i])
            P, r = P[i:], r[i:]
            junc = {p: v - cut for p, v in junc.items()}
        J = P[-1].copy()
        if KIDS.get(X):
            P = np.vstack([P, ridge(P)])
            r = np.concatenate([r, [r[-1]]])
        s = br.arc(P)
        core = (s > min(4.0, 0.3 * s[-1])) & (s < s[-1] - min(4.0, 0.2 * s[-1]))
        out[X] = dict(P=resample(P), r=float(np.median(r[core] if core.any() else r)), len=float(s[-1]), junc=junc, absent=False,
                      pieces=len(m["own"]), J=J)
    for X in ORDER:
        if X in out and not out[X].get("absent"):
            out[X]["off"] = 0.0
    for X, m in M.items():
        for k, info in m["kids"].items():
            if info is None or out.get(k, {}).get("absent"):
                continue
            out[k]["off"] = float(out[X]["junc"].get(info["takeoff"], out[X]["len"]))
    n = np.array(W["inlet"]["normal"])
    p0 = np.array(W["inlet"]["point"])
    out["larynx"] = dict(P=resample(np.stack([p0 + 16.0 * n, p0])), r=float(out["trachea"]["r"]) * 0.85, len=16.0, off=0.0, absent=False, pieces=0, junc={}, J=p0)
    out["trachea"]["off"] = 16.0
    return out


def pack_mesh(v, f, inner, L, terr, cells=(0.7, 1.0), labels_from=None):
    """thin the hollow mesh (inner wall finer than outer), order triangles by navigator id."""
    Br = L["Br"] if L is not None else None
    cell = np.where(inner, cells[0], cells[1])
    key = np.c_[np.floor(v / cell[:, None]).astype(np.int64), inner.astype(np.int64)]
    _, inv = np.unique(key, axis=0, return_inverse=True)
    inv = inv.ravel()
    n = int(inv.max()) + 1
    cnt = np.bincount(inv, minlength=n).astype(float)
    vv = np.stack([np.bincount(inv, v[:, i], n) / cnt for i in range(3)], 1)
    ff = inv[f]
    ff = ff[(ff[:, 0] != ff[:, 1]) & (ff[:, 1] != ff[:, 2]) & (ff[:, 0] != ff[:, 2])]
    _, ui = np.unique(np.sort(ff, axis=1), axis=0, return_index=True)
    ff = ff[np.sort(ui)]
    if labels_from is not None:                                 # labels carried over from an earlier pack of the same model
        lab = labels_from[1][cKDTree(labels_from[0]).query(vv, workers=2)[1]]
    else:
        ids = list(Br)
        P = np.concatenate([Br[k]["P"] for k in ids])
        own = np.concatenate([np.full(len(Br[k]["P"]), i) for i, k in enumerate(ids)])
        lab = np.array([ORDER.index(terr[k]) for k in ids])[own[cKDTree(P).query(vv, workers=2)[1]]]
    tl = lab[ff[:, 0]]
    order = np.argsort(tl, kind="stable")
    ff, tl = ff[order], tl[order]
    groups = []
    for i, name in enumerate(ORDER):
        idx = np.flatnonzero(tl == i)
        if len(idx):
            groups.append([name, int(idx[0]), int(len(idx))])
    return vv, ff, groups, lab


def landmark_affine(paths):
    """least-squares affine, navigator's drawn frame -> real airway, both in the app frame (x left)."""
    src, dst = [], []
    for k, q in paths.items():
        if k in ("trachea", "rmb", "rul", "bi", "rml", "rll", "lmb", "lul", "lll") and not q.get("absent"):
            src.append(B_APP[k])
            dst.append((q["P"][-1] if k == "trachea" else q["J"]) * FLIP)
    src.append([0, 0, 110])
    dst.append(paths["trachea"]["P"][0] * FLIP)
    src, dst = np.array(src, float), np.array(dst, float)
    A, *_ = np.linalg.lstsq(np.c_[src, np.ones(len(src))], dst, rcond=None)
    res = np.linalg.norm(np.c_[src, np.ones(len(src))] @ A - dst, axis=1)
    return A.T, float(res.mean()), float(res.max()), len(src)     # 3 x 4


def b64(a):
    return base64.b64encode(a.tobytes()).decode()


def write_js(path, vv, ff, groups, paths, nodes, aff, meta, layout=None):
    va = vv * FLIP                                               # app frame
    lo_app = va.min(0)
    size = va.max(0) - lo_app
    q = np.round((va - lo_app) / size * 65535).astype("<u2")
    fa = ff.astype(np.uint32)                                    # winding as in the right-handed project frame: the app's scene
                                                                 # mapping (x left, z, y) is a pure rotation of it, so it stays outward
    flat = fa.ravel()
    ib = 2 if len(vv) <= 65535 else 3                              # bytes per index
    idx = np.zeros((fa.size, ib), np.uint8)
    for j in range(ib):
        idx[:, j] = (flat >> (8 * j)) & 255
    P = {}
    for k in ORDER:
        q_ = paths.get(k)
        if q_ is None:
            continue
        if q_.get("absent"):
            P[k] = {"absent": True}
            continue
        P[k] = {"p": np.round(q_["P"] * FLIP, 2).tolist(), "r": round(q_["r"], 2), "off": round(q_["off"], 1)}
    R = dict(meta, nv=int(len(vv)), nt=int(len(ff)), ib=ib, lo=[round(float(x), 3) for x in lo_app], size=[round(float(x), 3) for x in size],
             groups=groups, paths=P, nodes={k: [round(float(x), 2) for x in np.array(c) * FLIP] for k, c in nodes.items()},
             fit=[[round(float(x), 5) for x in row] for row in aff])
    if layout is not None:
        put_layout(R, layout)
    body = json.dumps(R, separators=(",", ":"))
    js = ("/* PulmCrit Daddy - the airway of the 3D navigator, built on a real CT airway.\n"
          "   GENERATED FILE (extras/airway_real/app_pack.py; the bronchoscopy phantom project); do not edit by hand.\n"
          "   Source: AeroPath dataset, case 7, airway segmentation (CC BY 4.0). \"AeroPath: An airway segmentation benchmark dataset\n"
          "   with challenging pathology\", https://arxiv.org/abs/2311.01138 . Changes: smoothed, wall and cartilage relief added,\n"
          "   trachea cut 105 mm above the carina, mesh thinned. The same model as the printed phantom (STL), at lower resolution.\n"
          "   Frame: mm; carina at the origin; x toward the patient's left, y anterior, z up (as TREE3D).\n"
          "   It replaces the drawn tubes of anatomy.js: TREE3D gets each airway's real start, end, calibre, centreline path and the\n"
          "   depth at which it leaves its parent's path; MEDIASTINUM gets the node positions and the textbook vessels laid out on\n"
          "   this airway's landmarks (extras/airway_real/vessels.py): the same centrelines and calibres as the printed vessel parts. */\n"
          "(function (root) {\n'use strict';\nconst AN = root.PFT_ANAT; if (!AN) return;\n"
          "const R = " + body + ";\n"
          "R.pos = '" + b64(q) + "';\n"
          "R.idx = '" + b64(idx) + "';\n"
          + JS_APPLY +
          "})(typeof globalThis !== 'undefined' ? globalThis : (typeof self !== 'undefined' ? self : this));\n")
    open(path, "w").write(js)
    return len(js)


def put_layout(R, layout):
    """the vessel layout of vessels.py (RAS) into the module's data (app frame: x toward the patient's left)"""
    fx = lambda p: [round(-float(p[0]), 1), round(float(p[1]), 1), round(float(p[2]), 1)]
    R["vessels"] = {k: {"r": v["r"], "p": [fx(p) for p in v["pts"]]} for k, v in layout["vessels"].items()}
    R["blobs"] = {"la": {"c": fx(layout["left_atrium"]["c"]), "s": layout["left_atrium"]["s"]},
                  "heart": {"c": fx(layout["heart"]["c"]), "s": layout["heart"]["s"]}}
    R["nodes"] = {k: [round(-float(c[0]), 2), round(float(c[1]), 2), round(float(c[2]), 2)] for k, c in layout["nodes"].items()}
    R.pop("fit", None)
    return R


def revise_js(src, dst, layout):
    """rewrite an existing airway_real.js with a vessel layout and this file's load-time code; the mesh (R.pos, R.idx),
    the airway paths and the triangle ranges are carried over byte for byte"""
    t = open(src).read()
    i0 = t.index("const R = ") + len("const R = ")
    i1 = t.index(";\nR.pos = '")
    i2 = t.index("\n/* drawn airway kept for reference")
    R = put_layout(json.loads(t[i0:i1]), layout)
    head = t[:i0 - len("const R = ")]
    c0, c1 = head.index("/*"), head.index("*/") + 2
    new_head = ("/* PulmCrit Daddy - the airway of the 3D navigator, built on a real CT airway.\n"
                "   GENERATED FILE (extras/airway_real/app_pack.py; the bronchoscopy phantom project); do not edit by hand.\n"
                "   Source: AeroPath dataset, case 7, airway segmentation (CC BY 4.0). \"AeroPath: An airway segmentation benchmark dataset\n"
                "   with challenging pathology\", https://arxiv.org/abs/2311.01138 . Changes: smoothed, wall and cartilage relief added,\n"
                "   trachea cut 105 mm above the carina, mesh thinned. The same model as the printed phantom (STL), at lower resolution.\n"
                "   Frame: mm; carina at the origin; x toward the patient's left, y anterior, z up (as TREE3D).\n"
                "   It replaces the drawn tubes of anatomy.js: TREE3D gets each airway's real start, end, calibre, centreline path and the\n"
                "   depth at which it leaves its parent's path; MEDIASTINUM gets the node positions and the textbook vessels laid out on\n"
                "   this airway's landmarks (extras/airway_real/vessels.py): the same centrelines and calibres as the printed vessel parts.\n"
                "   The vessels are not taken from the scan. */")
    out = head[:c0] + new_head + head[c1:] + "const R = " + json.dumps(R, separators=(",", ":")) + t[i1:i2] + JS_APPLY + t[t.rindex("})(typeof globalThis"):]
    open(dst, "w").write(out)
    return len(out), t[i1:i2] == out[out.index(";\nR.pos = '"):out.index("\n/* drawn airway kept for reference")]


JS_APPLY = r"""
/* drawn airway kept for reference (the CT page and tests can still read it) */
AN.TREE3D_DRAWN = JSON.parse(JSON.stringify(AN.TREE3D));
Object.keys(R.paths).forEach(function (k) {
  const q = R.paths[k], n = AN.TREE3D[k]; if (!n) return;
  if (q.absent) { n.absent = true; const par = AN.TREE3D[AN.TREE[k].parent]; n.a = par.b; n.b = par.b; n.path = [par.b, par.b]; n.off = 0; return; }
  n.a = q.p[0]; n.b = q.p[q.p.length - 1]; n.r = q.r; n.path = q.p; n.off = q.off;
});
/* points along every real airway with its calibre: what the vessels must stay clear of */
const air = [];
Object.keys(R.paths).forEach(function (k) { const q = R.paths[k]; if (q.absent || k === 'larynx') return; q.p.forEach(function (p, i) { if (i % 2 === 0) air.push([p[0], p[1], p[2], q.r]); }); });
function refit(p) { const A = R.fit; return [A[0][0] * p[0] + A[0][1] * p[1] + A[0][2] * p[2] + A[0][3], A[1][0] * p[0] + A[1][1] * p[1] + A[1][2] * p[2] + A[1][3], A[2][0] * p[0] + A[2][1] * p[1] + A[2][2] * p[2] + A[2][3]]; }
function clear(p, rad) {
  for (let it = 0; it < 6; it++) {
    let best = null, bd = Infinity;
    for (let i = 0; i < air.length; i++) { const a = air[i], d = Math.hypot(p[0] - a[0], p[1] - a[1], p[2] - a[2]) - a[3]; if (d < bd) { bd = d; best = a; } }
    const need = rad + 2.5;
    if (bd >= need || !best) break;
    const dx = p[0] - best[0], dy = p[1] - best[1], dz = p[2] - best[2], l = Math.hypot(dx, dy, dz) || 1, mv = need - bd;
    p = [p[0] + dx / l * mv, p[1] + dy / l * mv, p[2] + dz / l * mv];
  }
  return p;
}
const M = AN.MEDIASTINUM;
if (M) {
  M.DRAWN = JSON.parse(JSON.stringify({ vessels: M.vessels, blobs: M.blobs, nodes: M.nodes }));
  /* the textbook vessels laid out on this airway: same centrelines and calibres as the printed vessel parts */
  (M.vessels || []).forEach(function (v) {
    const q = R.vessels && R.vessels[v.id];
    if (q) { v.lp = Math.round((v.lp || 0) / Math.max(1, v.pts.length - 1) * (q.p.length - 1)); v.pts = q.p; v.r = q.r; return; }
    if (R.fit) v.pts = v.pts.map(function (p) { const w = refit(p); return v.k === 'o' ? w : clear(w, v.r).map(function (x) { return Math.round(x * 10) / 10; }); });
  });
  (M.blobs || []).forEach(function (b) {
    const q = R.blobs && R.blobs[b.id];
    if (q) { b.c = q.c; b.s = q.s; return; }
    if (R.fit) b.c = refit(b.c).map(function (x) { return Math.round(x * 10) / 10; });
  });
  (M.nodes || []).forEach(function (nd) { if (R.nodes[nd.id]) nd.p = R.nodes[nd.id]; });
}
/* the mesh, decoded once on first use: positions (uint16 over the bounding box) and triangles (R.ib bytes an index), in the app frame */
R.mesh = function () {
  if (R._mesh) return R._mesh;
  const bin = function (s) { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
  const pb = bin(R.pos), ib = bin(R.idx), pos = new Float32Array(R.nv * 3), idx = new Uint32Array(R.nt * 3);
  for (let i = 0; i < R.nv * 3; i++) pos[i] = R.lo[i % 3] + (pb[2 * i] | (pb[2 * i + 1] << 8)) / 65535 * R.size[i % 3];
  const w = R.ib || 3;
  for (let i = 0; i < R.nt * 3; i++) idx[i] = w === 2 ? (ib[2 * i] | (ib[2 * i + 1] << 8)) : (ib[3 * i] | (ib[3 * i + 1] << 8) | (ib[3 * i + 2] << 16));
  R._mesh = { pos: pos, idx: idx };
  return R._mesh;
};
AN.REAL = R;
"""
