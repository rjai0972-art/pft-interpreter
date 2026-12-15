#!/usr/bin/env python3
"""build_real.py - v6: bronchial tree built on a real, public CT airway segmentation (NIfTI mask).

Stages (each is a function; build() runs them all):
  load_mask      mask -> largest connected airway, affine to RAS mm
  native_stage   signed distance on the CT grid, first tree, carina position
  lumen_stage    isotropic working grid (RAS mm, carina = origin): smoothed real lumen + centreline tubes
                 that keep the thin peripheral bronchi open and connected
  name_lobes     trachea / main / intermedius / lobar names from the tree
  wall_stage     wall by calibre, faint cartilage ribbing on trachea and main bronchi only,
                 open tracheal inlet and open tips, final solid
Frame: +x patient right, +y anterior, +z superior (the scanner's own axes, from the NIfTI affine).
"""
import os, sys, gzip, json, time
import numpy as np
from scipy import ndimage as ndi
from scipy.spatial import cKDTree

HERE = os.path.dirname(os.path.abspath(__file__))
for p in (HERE, os.path.dirname(HERE)):
    if p not in sys.path:
        sys.path.insert(0, p)
import ingest as ing

T0 = time.time()
CFG = dict(h=0.45, sigma=0.65, sigma_big=1.15, rmin=0.6, tube_below=3.0, wall=(0.45, 0.25, 0.8, 2.4),
           ring_out=0.35, ring_in=0.15, trachea_len=105.0, open_half=np.radians(46.0), soft=np.radians(15.0),
           pitch_tr=(4.3, 1.4), pitch_mb=(3.3, 1.2), inlet_trim=1.5, tip_open=True)


def tick(msg):
    print("[%6.1fs] %s" % (time.time() - T0, msg), flush=True)


def sstep(x):
    x = np.clip(x, 0.0, 1.0)
    return x * x * (3 - 2 * x)


def wall_t(r):
    a, b, lo, hi = CFG["wall"]
    return np.clip(a + b * r, lo, hi)


# ------------------------------------------------------------------ 1. mask
def load_mask(path):
    arr, A, _ = ing.read_nifti(gzip.decompress(open(path, "rb").read()))
    m = arr != 0
    idx = np.argwhere(m)
    lo = idx.min(0)
    hi = idx.max(0) + 1
    edge = {"inlet_at_top_slice": bool(hi[2] >= m.shape[2] - 1), "touches_bottom_slice": bool(lo[2] <= 0)}
    sp0 = np.linalg.norm(A[:3, :3], axis=0)
    pw = np.ceil(5.0 / sp0).astype(int)                      # 5 mm of empty margin on every side
    m = np.pad(m[lo[0]:hi[0], lo[1]:hi[1], lo[2]:hi[2]], [(int(q), int(q)) for q in pw])
    lo = lo - pw
    lab, n = ndi.label(m, structure=np.ones((3, 3, 3)))
    sz = np.bincount(lab.ravel())
    sz[0] = 0
    m = ndi.binary_fill_holes(lab == sz.argmax())
    Ac = A.copy()
    Ac[:3, 3] = A[:3, :3] @ lo + A[:3, 3]
    sp = np.linalg.norm(A[:3, :3], axis=0)
    info = dict(ct_shape=list(arr.shape), voxel_mm=[round(float(s), 3) for s in sp], islands_dropped=int(n) - 1,
                voxels_dropped=int(sz.sum() - sz.max()), mask_volume_ml=round(float(m.sum() * sp.prod()) / 1000, 2), **edge)
    return m, Ac, sp, info


# ------------------------------------------------------------------ 2. CT-grid distance + carina
def native_stage(m, Ac, sp):
    from skimage.morphology import skeletonize
    s = float(np.mean(np.sort(sp)[:2]))
    din = ndi.distance_transform_edt(m, sampling=sp).astype(np.float32)
    dout = ndi.distance_transform_edt(~m, sampling=sp).astype(np.float32)
    Dn = np.where(m, -(din - 0.5 * s), dout - 0.5 * s).astype(np.float32)
    edges = ing.simplify(ing.trace_graph(skeletonize(m), din, np.zeros(3), sp))
    Br, root, _ = ing.root_tree(edges)
    an = ing.anatomy(Br, root)
    world = lambda P: (np.atleast_2d(P) / sp) @ Ac[:3, :3].T + Ac[:3, 3]
    car = world(Br[an["trachea"][-1]]["P"][-1])[0]
    top = world(Br[an["trachea"][0]]["P"][0])[0]
    xr = world(Br[an["right"]["chain"][-1]]["P"][-1])[0][0]
    xl = world(Br[an["left"]["chain"][-1]]["P"][-1])[0][0]
    chk = dict(trachea_runs_superior=bool(top[2] > car[2]), first_branching_main_is_on_scanner_right=bool(xr > xl))
    return Dn, car, chk


def to_grid(vol, Ac, car, lo, shape, h, order, cval):
    Ainv = np.linalg.inv(Ac[:3, :3])
    return ndi.affine_transform(vol, Ainv * h, offset=Ainv @ (lo + car - Ac[:3, 3]), output_shape=shape,
                                order=order, mode="constant", cval=cval, output=np.float32)


# ------------------------------------------------------------------ 3. working-grid lumen + tree
def stamp(T, lo, h, P, r, step=None):
    """T = min(T, distance to the union of balls swept along polyline P with radii r)."""
    seg = np.linalg.norm(np.diff(P, axis=0), axis=1)
    s = np.concatenate([[0], np.cumsum(seg)])
    if s[-1] <= 0:
        return
    st = step or max(0.2, 0.3 * float(np.min(r)))
    t = np.arange(0, s[-1] + st, st).clip(max=s[-1])
    C = np.stack([np.interp(t, s, P[:, i]) for i in range(3)], 1)
    R = np.interp(t, s, r)
    sh = np.array(T.shape)
    for c, rr in zip(C, R):
        a = np.maximum(np.floor((c - rr - 1.6 - lo) / h).astype(int), 0)
        z = np.minimum(np.ceil((c + rr + 1.6 - lo) / h).astype(int) + 1, sh)
        if (z <= a).any():
            continue
        gx = lo[0] + np.arange(a[0], z[0]) * h - c[0]
        gy = lo[1] + np.arange(a[1], z[1]) * h - c[1]
        gz = lo[2] + np.arange(a[2], z[2]) * h - c[2]
        d = np.sqrt(gx[:, None, None] ** 2 + gy[None, :, None] ** 2 + gz[None, None, :] ** 2) - rr
        sl = (slice(a[0], z[0]), slice(a[1], z[1]), slice(a[2], z[2]))
        np.minimum(T[sl], d.astype(np.float32), out=T[sl])


def arc(P):
    return np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])


def order_bfs(Br, root):
    out, q = [], [root]
    while q:
        k = q.pop(0)
        out.append(k)
        q.extend(Br[k]["children"])
    return out


def radius_profiles(Br, root, occ, lo, h):
    ids = order_bfs(Br, root)
    n = [len(Br[k]["P"]) for k in ids]
    st = np.concatenate([[0], np.cumsum(n)])
    allP = np.concatenate([Br[k]["P"] for k in ids])
    _, ix = cKDTree(allP).query(lo + np.argwhere(occ) * h, workers=2)
    vol = np.bincount(ix, minlength=len(allP)) * h ** 3
    for i, k in enumerate(ids):
        b = Br[k]
        s = arc(b["P"])
        seg = np.diff(s)
        ds = np.concatenate([[seg[0]], 0.5 * (seg[1:] + seg[:-1]), [seg[-1]]]) if len(s) > 2 else np.full(len(s), max(float(seg.mean()), 1e-3))
        sig = 1.5 / max(float(np.median(seg)), 1e-3)
        A = ndi.gaussian_filter1d(vol[st[i]:st[i + 1]], sig, mode="nearest") / np.maximum(ndi.gaussian_filter1d(ds, sig, mode="nearest"), 1e-6)
        ra = np.sqrt(np.maximum(A, 0) / np.pi)
        ri = ndi.gaussian_filter1d(np.asarray(b["r"], float), sig, mode="nearest")
        par = b["parent"]
        if par is not None:                               # first stretch lies inside the parent lumen
            rp = float(Br[par]["rl"][-1])
            j = int(np.searchsorted(s, min(rp + 0.5, 0.6 * s[-1])))
            ra[:j] = ra[min(j, len(ra) - 1)]
            ri[:j] = np.minimum(ri[:j], max(float(ri[min(j, len(ri) - 1)]), 0.3))
        w = sstep((ra - 1.6) / 1.0)
        rt = (1 - w) * np.maximum(ri, 0.95 * ra) + w * ri
        rl = np.maximum(ri, 0.9 * ra)
        if par is not None:
            cap = float(Br[par]["rl"][-1])
            rt, rl = np.minimum(rt, cap), np.minimum(rl, cap)
        b["s"], b["ra"], b["ri"] = s, ra, ri
        b["rt"], b["rl"] = np.maximum(rt, CFG["rmin"]), np.maximum(rl, CFG["rmin"])


def lumen_stage(m, Dn, Ac, sp, car, h):
    from skimage.morphology import skeletonize
    cor = np.array([[i, j, k] for i in (0, m.shape[0] - 1) for j in (0, m.shape[1] - 1) for k in (0, m.shape[2] - 1)], float)
    W = cor @ Ac[:3, :3].T + Ac[:3, 3] - car
    lo = np.floor(W.min(0) / h) * h - 1.0
    shape = tuple((np.ceil((W.max(0) + 1.0 - lo) / h) + 1).astype(int))
    tick("working grid %s at %.2f mm (%.0f M voxels)" % (shape, h, np.prod(shape) / 1e6))
    occ = to_grid(m.astype(np.float32), Ac, car, lo, shape, h, 0, 0.0) > 0.5
    lab, n = ndi.label(occ, structure=np.ones((3, 3, 3)))
    if n > 1:
        sz = np.bincount(lab.ravel())
        sz[0] = 0
        occ = lab == sz.argmax()
    del lab
    Dt = to_grid(Dn, Ac, car, lo, shape, h, 1, 8.0)
    tick("resampled")
    sk = skeletonize(occ)
    edges = ing.simplify(ing.trace_graph(sk, np.maximum(-Dt, 0.3 * h), lo, h))
    del sk
    Br, root, loops = ing.root_tree(edges)
    for b in Br.values():
        b["P"] = ing.smooth_line(b["P"], 1.3 / h)
    an = ing.anatomy(Br, root)
    tick("tree: %d branches, %d tips, %d loops cut" % (len(Br), sum(1 for b in Br.values() if not b["children"]), loops))
    radius_profiles(Br, root, occ, lo, h)
    D = ndi.gaussian_filter(Dt, CFG["sigma"] / h)
    Dbig = ndi.gaussian_filter(Dt, CFG["sigma_big"] / h)
    del Dt
    cal = ndi.gaussian_filter(np.maximum(-D, 0.0), 3.0 / h)   # rough local calibre: ~1+ beside the trachea, ~0.05 beside a twig
    wbig = sstep((cal - 0.25) / 0.6)
    D = (wbig * Dbig + (1 - wbig) * D).astype(np.float32)
    del Dbig, cal, wbig
    T = np.full(shape, 9.0, np.float32)
    for b in Br.values():
        if float(np.min(b["rt"])) < CFG["tube_below"]:
            small = b["rt"] < CFG["tube_below"] + 0.5
            if small.all():
                stamp(T, lo, h, b["P"], b["rt"])
            else:                                         # only the narrow stretches of a tapering branch
                idx = np.flatnonzero(small)
                for run in np.split(idx, np.flatnonzero(np.diff(idx) > 1) + 1):
                    if len(run) > 1:
                        stamp(T, lo, h, b["P"][run], b["rt"][run])
    k = 0.5
    hmix = np.clip(0.5 + 0.5 * (T - D) / k, 0, 1)
    D = (T * (1 - hmix) + D * hmix - k * hmix * (1 - hmix)).astype(np.float32)
    del T, hmix
    tick("lumen field ready")
    return dict(D=D, lo=lo, h=h, shape=shape, Br=Br, root=root, an=an, occ_volume_ml=float(occ.sum()) * h ** 3 / 1000, loops=loops)


def shift_to_ridge(L):
    """move the origin from the centreline split to the carinal ridge (first wall met going down the tracheal axis)."""
    Br, an, D, lo, h = L["Br"], L["an"], L["D"], L["lo"], L["h"]
    Pt = np.concatenate([Br[k]["P"] for k in an["trachea"]])
    J = Pt[-1]
    seg = Pt[np.linalg.norm(Pt - J, axis=1) < 30.0]
    d = ing.unit(seg[-1] - seg[0])
    t = np.arange(0.0, 40.0, 0.1)
    X = J + t[:, None] * d
    val = ndi.map_coordinates(D, ((X - lo) / h).T, order=1, mode="nearest")
    hit = np.flatnonzero(val > 0)
    dist = float(t[hit[0]]) if len(hit) else 0.0
    ridge = J + dist * d
    L["lo"] = lo - ridge
    for b in Br.values():
        b["P"] = b["P"] - ridge
    L["junction_above_ridge"] = dist
    L["tracheal_axis_down"] = d.tolist()
    return dist


# ------------------------------------------------------------------ 4. names
def desc(Br, k):
    out, q = [], [k]
    while q:
        j = q.pop()
        out.append(j)
        q.extend(Br[j]["children"])
    return out


def centroid(Br, k):
    return np.concatenate([Br[j]["P"] for j in desc(Br, k)]).mean(0)


def name_lobes(Br, an):
    lobe, central = {}, {}
    for k in an["trachea"]:
        central[k] = "Trachea"
    for side, mb in (("right", "Right main bronchus"), ("left", "Left main bronchus")):
        for k in an[side]["chain"]:
            central[k] = mb
    note = []
    # right: upper lobe = the major child whose territory lies highest; the other trunk = bronchus intermedius
    kids = sorted(an["right"]["next"], key=lambda c: -centroid(Br, c)[2])
    if len(kids) >= 2:
        for j in desc(Br, kids[0]):
            lobe[j] = "RUL"
        bi = max(kids[1:], key=lambda c: ing.subtree_len(Br, c))
        for c in kids[1:]:
            for j in desc(Br, c):
                lobe[j] = "RLL"
        # walk the trunk; the middle lobe bronchus is the side branch that heads most anteriorly
        trunk, cand, k, run = [bi], [], bi, 0.0
        while Br[k]["children"] and run < 70.0:
            run += ing.plen(Br[k]["P"])
            ch = [c for c in Br[k]["children"] if ing.subtree_len(Br, c) >= 12.0]
            if not ch:
                break
            nxt = max(ch, key=lambda c: ing.subtree_len(Br, c))
            o = Br[k]["P"][-1]
            for c in ch:
                v = centroid(Br, c) - o
                cand.append((float(v[1] / (np.linalg.norm(v) + 1e-9)), run, c, c == nxt))
            trunk.append(nxt)
            k = nxt
        ok = [c for c in cand if c[0] > 0.35 and c[1] < 55.0]
        if ok:
            rml = max(ok, key=lambda c: c[0])
            for j in desc(Br, rml[2]):
                lobe[j] = "RML"
            for t in trunk:
                if t == rml[2] or lobe.get(t) == "RML":
                    break
                par_of_rml = Br[rml[2]]["parent"]
                central[t] = "Bronchus intermedius"
                if t == par_of_rml:
                    break
            note.append("RML found %.0f mm below the upper-lobe origin (anterior score %.2f)" % (rml[1], rml[0]))
        else:
            note.append("no middle-lobe bronchus identified")
    else:
        note.append("right main bronchus has no clear upper-lobe division")
    kids = sorted(an["left"]["next"], key=lambda c: -centroid(Br, c)[2])
    if len(kids) >= 2:
        for j in desc(Br, kids[0]):
            lobe[j] = "LUL"
        for c in kids[1:]:
            for j in desc(Br, c):
                lobe[j] = "LLL"
    else:
        note.append("left main bronchus has no clear lobar division")
    for k in list(Br):                                    # twigs off the central airways: take the side's upper lobe
        if k not in lobe and k not in central:
            p = k
            while p is not None and p not in central:
                p = Br[p]["parent"]
            for j in desc(Br, k):
                lobe.setdefault(j, "RUL" if p is not None and central.get(p, "").startswith("Right") else
                                ("LUL" if p is not None and central.get(p, "").startswith("Left") else "RLL"))
    for k in central:
        lobe.pop(k, None)
    return central, lobe, note


# ------------------------------------------------------------------ 5. wall, cartilage, solid
def make_rings(L, ring, gap, rng, s0=1.5):
    out, s = [], s0 + rng.uniform(0, 1.5)
    while s + ring * 0.6 < L:
        w = ring * rng.uniform(0.82, 1.18)
        out.append(dict(sc=s + w / 2, w=w, amp=rng.uniform(0.7, 1.0), tilt=rng.normal(0, 0.06), phi=rng.uniform(0, 2 * np.pi),
                        wob=rng.uniform(0.15, 0.6), phi2=rng.uniform(0, 2 * np.pi),
                        open=CFG["open_half"] + rng.normal(0, np.radians(6.0))))
        s += w + gap * rng.uniform(0.7, 1.35)
    return out


def chain_line(Br, chain):
    P = np.concatenate([Br[k]["P"] if i == 0 else Br[k]["P"][1:] for i, k in enumerate(chain)])
    r = np.concatenate([Br[k]["rl"] if i == 0 else Br[k]["rl"][1:] for i, k in enumerate(chain)])
    return P, r, arc(P)


def wall_stage(L, central, seed=7):
    D, lo, h, Br, an = L["D"], L["lo"], L["h"], L["Br"], L["an"]
    rng = np.random.default_rng(seed)
    band = np.argwhere((D > -1.5) & (D < 4.0))
    X = lo + band * h
    ids = list(Br)
    allP = np.concatenate([Br[k]["P"] for k in ids])
    allr = np.concatenate([Br[k]["rl"] for k in ids])
    own = np.concatenate([np.full(len(Br[k]["P"]), i) for i, k in enumerate(ids)])
    _, ix = cKDTree(allP).query(X, workers=2)
    bi = (band[:, 0], band[:, 1], band[:, 2])
    num = np.zeros(D.shape, np.float32)
    den = np.zeros(D.shape, np.float32)
    num[bi] = wall_t(allr[ix])
    den[bi] = 1.0
    sg = 1.2 / h
    tw = ndi.gaussian_filter(num, sg)
    den = ndi.gaussian_filter(den, sg)
    tw = np.where(den > 1e-3, tw / np.maximum(den, 1e-3), CFG["wall"][2]).astype(np.float32)
    del num, den
    tick("wall thickness field")

    # faint cartilage: trachea and the two main bronchi only
    C = np.zeros(D.shape, np.float32)
    idmap = {k: i for i, k in enumerate(ids)}
    post = np.array([0.0, -1.0, 0.0])
    rings_meta = {}
    for name, chain, (ring, gap), fade in (("trachea", an["trachea"], CFG["pitch_tr"], 0.0),
                                           ("right main", an["right"]["chain"], CFG["pitch_mb"], 4.0),
                                           ("left main", an["left"]["chain"], CFG["pitch_mb"], 4.0)):
        P, r, s = chain_line(Br, chain)
        sel = np.isin(own[ix], [idmap[k] for k in chain])
        if not sel.any():
            continue
        Xs = X[sel]
        _, j = cKDTree(P).query(Xs, workers=2)
        tng = np.gradient(P, axis=0)
        tng /= np.linalg.norm(tng, axis=1, keepdims=True) + 1e-9
        t = tng[j]
        v = Xs - P[j]
        along = np.einsum("ij,ij->i", v, t)
        vp = v - along[:, None] * t
        ep = post - (t @ post)[:, None] * t
        ep /= np.linalg.norm(ep, axis=1, keepdims=True) + 1e-9
        el = np.cross(t, ep)
        th = np.arctan2(np.einsum("ij,ij->i", vp, el), np.einsum("ij,ij->i", vp, ep))
        rho = np.linalg.norm(vp, axis=1)
        sv = s[j] + along
        rr = make_rings(s[-1], ring, gap, rng, s0=1.5 if name == "trachea" else max(2.0, float(r[0]) * 0.9))
        rings_meta[name] = dict(rings=len(rr), length_mm=round(float(s[-1]), 1), centres=[round(float(g["sc"]), 1) for g in rr],
                                heights=[round(float(g["w"]), 2) for g in rr])
        c = np.zeros(len(Xs), np.float32)
        for g in rr:
            se = sv - g["tilt"] * rho * np.cos(th - g["phi"]) - g["wob"] * np.sin(2 * th + g["phi2"])
            u = np.abs(se - g["sc"]) / (g["w"] / 2)
            near = u < 1.0
            if not near.any():
                continue
            prof = 1 - sstep((u[near] - 0.55) / 0.45)
            ang = sstep((np.abs(th[near]) - g["open"]) / CFG["soft"])
            c[near] = np.maximum(c[near], (g["amp"] * prof * ang).astype(np.float32))
        if fade > 0:
            c *= sstep((s[-1] - sv) / fade).astype(np.float32)
        bs = band[sel]
        C[bs[:, 0], bs[:, 1], bs[:, 2]] = c
    C = ndi.gaussian_filter(C, 0.45 / h)
    tick("cartilage: %s" % json.dumps({k: (q["rings"], q["length_mm"]) for k, q in rings_meta.items()}))

    Do = D - tw - CFG["ring_out"] * C
    Din = D + CFG["ring_in"] * C
    del tw
    # open tips so nothing is trapped when printing, and so the look matches a cut specimen
    openings = 0
    if CFG["tip_open"]:
        To = np.full(D.shape, 9.0, np.float32)
        for b in Br.values():
            if b["children"] or len(b["P"]) < 3:
                continue
            e = b["P"][-1]
            back = b["P"][max(0, len(b["P"]) - 1 - int(3.0 / h))]
            tg = ing.unit(e - back)
            rr = float(b["rt"][-1])
            ext = float(wall_t(rr)) + rr + 1.2
            stamp(To, lo, h, np.stack([e - tg * 0.5, e + tg * ext]), np.array([0.9 * rr, 0.9 * rr]))
            openings += 1
        Din = np.minimum(Din, To)
        del To
    # open inlet: flat cut square to the tracheal axis at CFG["trachea_len"] above the carinal ridge
    Pt, _, st_ = chain_line(Br, an["trachea"])
    keep = CFG["trachea_len"] - L.get("junction_above_ridge", 0.0)
    s_cut = st_[-1] - keep
    if s_cut < 3.0:                                          # file holds less trachea than that: trim just below its top
        s_cut = 3.0
    at = lambda sv: np.array([np.interp(sv, st_, Pt[:, i]) for i in range(3)])
    p0 = at(s_cut)
    n = ing.unit(at(max(s_cut - 8.0, 0.0)) - at(min(s_cut + 8.0, st_[-1])))
    F = np.maximum(Do, -Din)
    zc = np.arange(D.shape[2]) * h + lo[2] - p0[2]
    yc = np.arange(D.shape[1]) * h + lo[1] - p0[1]
    xc = np.arange(D.shape[0]) * h + lo[0] - p0[0]
    for i in range(D.shape[0]):                             # slab-wise to keep memory flat
        a = xc[i] * n[0] + yc[:, None] * n[1] + zc[None, :] * n[2]
        if a.max() < -6.0:
            continue
        rho2 = (xc[i] - a * n[0]) ** 2 + (yc[:, None] - a * n[1]) ** 2 + (zc[None, :] - a * n[2]) ** 2
        np.maximum(F[i], np.where(rho2 < 32.0 ** 2, a, -9.0).astype(np.float32), out=F[i])
    cut = st_[-1] - s_cut
    tick("solid field (inlet cut %.1f mm of centreline above the tracheal split, %d open tips)" % (cut, openings))
    return dict(F=F, C=C, Do=Do, Din=Din, inlet=dict(point=p0.round(2).tolist(), normal=n.round(4).tolist(), s_cut=float(s_cut)),
                rings=rings_meta, open_tips=openings)


def mesh_of(F, lo, h):
    from skimage import measure
    v, f, _, _ = measure.marching_cubes(F, level=0.0, spacing=(h, h, h))
    v = v + lo
    f = f[:, ::-1].astype(np.int64)
    st, comp = ing.mesh_stats(v, f)
    if st["components"] > 1:                                # drop loose specks
        fc = np.bincount(comp[f[:, 0]])
        v, f = ing.compact(v, f[comp[f[:, 0]] == fc.argmax()])
        st2, _ = ing.mesh_stats(v, f)
        st2["specks_removed"] = st["components"] - 1
        st = st2
    if st["signed_volume"] < 0:
        f = f[:, ::-1].copy()
        st["signed_volume"] *= -1
    return v, f, st


def write_stl(path, v, f):
    tri = v[f].astype("<f4")
    nrm = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])
    nrm /= np.linalg.norm(nrm, axis=1, keepdims=True) + 1e-20
    rec = np.zeros(len(f), dtype=[("n", "<f4", 3), ("v", "<f4", (3, 3)), ("a", "<u2")])
    rec["n"], rec["v"] = nrm, tri
    with open(path, "wb") as fh:
        fh.write(b"real airway v6 (mm, RAS, carina at origin)".ljust(80, b" "))
        fh.write(np.uint32(len(f)).tobytes())
        fh.write(rec.tobytes())


def cluster(v, f, cell, cols=()):
    key = np.floor(v / cell).astype(np.int64)
    _, inv = np.unique(key, axis=0, return_inverse=True)
    inv = inv.ravel()
    n = int(inv.max()) + 1
    cnt = np.bincount(inv, minlength=n).astype(float)
    vv = np.stack([np.bincount(inv, v[:, i], n) / cnt for i in range(3)], 1)
    cc = [np.stack([np.bincount(inv, c[:, i].astype(float), n) / cnt for i in range(3)], 1) for c in cols]
    ff = inv[f]
    ff = ff[(ff[:, 0] != ff[:, 1]) & (ff[:, 1] != ff[:, 2]) & (ff[:, 0] != ff[:, 2])]
    _, ui = np.unique(np.sort(ff, axis=1), axis=0, return_index=True)
    return vv, ff[np.sort(ui)], cc


def build(path, h=None, seed=7):
    h = h or CFG["h"]
    m, Ac, sp, info = load_mask(path)
    tick("mask: %s" % json.dumps(info))
    Dn, car, chk = native_stage(m, Ac, sp)
    tick("carina at scanner %s; %s" % (np.round(car, 1).tolist(), json.dumps(chk)))
    L = lumen_stage(m, Dn, Ac, sp, car, h)
    del Dn
    tick("carinal ridge %.1f mm below the centreline split; origin moved there" % shift_to_ridge(L))
    central, lobe, note = name_lobes(L["Br"], L["an"])
    L.update(central=central, lobe=lobe, lobe_notes=note, info=info, checks=chk, carina_scanner_mm=car.tolist())
    tick("names: %s" % "; ".join(note))
    return L
