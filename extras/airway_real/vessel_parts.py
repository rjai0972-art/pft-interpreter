"""Printable vessel parts that fit around the printed real airway (bronchoscopy phantom project, v6 airway).

Input: the layout of vessels.py (centrelines and calibres, RAS mm) and the airway's outer-wall field of build_real.py.
Each part is the union of its vessels as round tubes, cut flat at its free ends, with
  - a seat where it meets the airway (the airway's outer surface, grown by a clearance, is removed from the part);
  - everything removed that would collide with the airway, or with a part placed before it, while the part is pushed
    straight into place along its insertion direction (so every part can be put on and taken off in one straight move);
  - room left for the lymph node spheres;
  - sockets for loose dowels (3 mm) that run along the insertion direction into a part placed before it.
Nothing here is test-printed.
"""
import numpy as np
from scipy import ndimage as ndi
from scipy.spatial import cKDTree
from skimage import measure

import vessels as vz

H = 0.6                      # grid of the parts, mm
ZLIM = (-80.0, 80.0)         # vessels are cut flat at these heights
CLR_AIR, CLR_PART, CLR_NODE = 0.30, 0.40, 0.50
AX = {"+x": (0, 1), "-x": (0, -1), "+y": (1, 1), "-y": (1, -1), "+z": (2, 1), "-z": (2, -1)}
FREE_ENDS = [("aao", 0), ("dao", -1), ("bca", -1), ("lcc", -1), ("lsc", -1), ("svc", -1), ("rbcv", 0), ("lbcv", 0), ("azy", 0),
             ("mpa", 0), ("rpa", -1), ("lpa", -1), ("rspv", 0), ("ripv", 0), ("lspv", 0), ("lipv", 0), ("eso", 0), ("eso", -1)]


class Grid:
    def __init__(self, lay, h=H, pad=4.0):
        lo = np.array([1e9] * 3)
        hi = -lo
        for a, v in lay["V"].items():
            if a == "spine":
                continue
            lo = np.minimum(lo, v["X"].min(0) - v["r"] - pad)
            hi = np.maximum(hi, v["X"].max(0) + v["r"] + pad)
        lo = np.minimum(lo, lay["la_c"] - vz.LA_S - pad)
        hi = np.maximum(hi, lay["la_c"] + vz.LA_S + pad)
        lo[2], hi[2] = max(lo[2], ZLIM[0] - pad), min(hi[2], ZLIM[1] + pad)
        self.h, self.lo = h, lo
        self.n = np.ceil((hi - lo) / h).astype(int) + 1
        self.ax = [lo[j] + h * np.arange(self.n[j]) for j in range(3)]

    def pts(self, sl=None):
        sl = sl or (slice(None),) * 3
        return np.stack(np.meshgrid(self.ax[0][sl[0]], self.ax[1][sl[1]], self.ax[2][sl[2]], indexing="ij"), -1)

    def box(self, lo, hi):
        i0 = np.clip(np.floor((np.asarray(lo) - self.lo) / self.h).astype(int), 0, self.n - 1)
        i1 = np.clip(np.ceil((np.asarray(hi) - self.lo) / self.h).astype(int) + 1, 1, self.n)
        return tuple(slice(a, b) for a, b in zip(i0, i1))


def tube_sdf(G, X, r, F=None, reach=6.0):
    """signed distance to a round tube (exact to the sampled centreline), written into F by minimum"""
    if F is None:
        F = np.full(tuple(G.n), 50.0, np.float32)
    Xd = vz.resample(X, 0.4)
    sl = G.box(X.min(0) - r - reach, X.max(0) + r + reach)
    Q = G.pts(sl)
    d, _ = cKDTree(Xd).query(Q.reshape(-1, 3), distance_upper_bound=r + reach)
    d = np.minimum(d, r + reach).reshape(Q.shape[:3]).astype(np.float32) - r
    F[sl] = np.minimum(F[sl], d)
    return F


def flat_end(G, F, e, t, r):
    """cut the tube flat at its free end e (outward tangent t)"""
    sl = G.box(e - 2.2 * r - 2, e + 2.2 * r + 2)
    Q = G.pts(sl)
    near = np.linalg.norm(Q - e, axis=-1) < 2.2 * r + 1
    hs = ((Q - e) @ t).astype(np.float32)
    F[sl] = np.where(near, np.maximum(F[sl], hs), F[sl])
    return F


def ellipsoid_sdf(G, c, s, F):
    sl = G.box(c - s - 6, c + s + 6)
    Q = G.pts(sl) - c
    q = np.linalg.norm(Q / s, axis=-1)
    d = (np.linalg.norm(Q, axis=-1) * (1 - 1 / np.maximum(q, 1e-6))).astype(np.float32)
    F[sl] = np.minimum(F[sl], d)
    return F


def group_fields(lay, G):
    """one field per printed part, before any cutting"""
    V = lay["V"]
    out = {}
    for g in ("aorta", "veins", "pa", "la", "eso"):
        F = np.full(tuple(G.n), 50.0, np.float32)
        for a in V:
            if vz.GROUP[a] != g:
                continue
            f1 = tube_sdf(G, V[a]["X"], V[a]["r"])
            for (b, e) in FREE_ENDS:
                if b == a:
                    X = V[a]["X"]
                    t = vz.unit(X[0] - X[3]) if e == 0 else vz.unit(X[-1] - X[-4])
                    f1 = flat_end(G, f1, X[e], t, V[a]["r"])
            F = np.minimum(F, f1)
        if g == "la":
            F = ellipsoid_sdf(G, np.asarray(lay["la_c"], float), vz.LA_S, F)
        Z = G.ax[2][None, None, :]
        F = np.maximum(F, np.maximum(Z - ZLIM[1], ZLIM[0] - Z).astype(np.float32))
        out[g] = F
    return out


def airway_field(lay, G):
    """the airway's outer-wall field on the parts' grid (beyond the stored band it is just 'far')"""
    c = lay["c"]
    Q = G.pts().reshape(-1, 3)
    idx = ((Q - c.lo) / c.h).T
    inside = np.all((idx >= 0) & (idx <= (np.array(c.Do.shape) - 1)[:, None]), axis=0)
    A = np.full(len(Q), 8.0, np.float32)
    A[inside] = ndi.map_coordinates(c.Do, idx[:, inside], order=1, mode="nearest")
    return A.reshape(tuple(G.n))


def nodes_field(lay, G):
    F = np.full(tuple(G.n), 50.0, np.float32)
    for k, cpos in lay["nodes"].items():
        cpos = np.asarray(cpos, float)
        sl = G.box(cpos - vz.NODE_R - 4, cpos + vz.NODE_R + 4)
        if any(s.stop <= s.start for s in sl):
            continue
        Q = G.pts(sl)
        F[sl] = np.minimum(F[sl], (np.linalg.norm(Q - cpos, axis=-1) - vz.NODE_R).astype(np.float32))
    return F


def sweep(F, d):
    """the field of an obstacle swept along the insertion direction d: what a part pushed in along d must stay out of"""
    ax, sg = AX[d]
    if sg > 0:                                     # motion toward +axis: forbidden are points with the obstacle behind them (lower index)
        return np.minimum.accumulate(F, axis=ax)
    return np.flip(np.minimum.accumulate(np.flip(F, axis=ax), axis=ax), axis=ax)


def mesh(F, G, level=0.0):
    v, f, _, _ = measure.marching_cubes(F, level, spacing=(G.h,) * 3)
    return clean(v + G.lo, f)


def clean(v, f, tol=1e-3):
    """weld vertices that fall on the same place (the surface passing through a grid node leaves several there) and
    drop the triangles that collapse, so that the file read back is a closed surface: every edge shared by two triangles"""
    uq, inv = np.unique(np.round(v / tol).astype(np.int64), axis=0, return_inverse=True)
    f = inv.reshape(-1)[f]
    f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])]
    _, first = np.unique(np.sort(f, axis=1), axis=0, return_index=True)
    f = f[np.sort(first)]
    return uq.astype(np.float64) * tol, f


def components(F):
    lab, n = ndi.label(F < 0)
    sizes = ndi.sum(F < 0, lab, range(1, n + 1)) if n else []
    return lab, np.asarray(sizes)


def keep_largest(F, min_frac=0.02):
    """drop loose crumbs left by the cuts; returns the field and the volumes (ml) of what was dropped"""
    lab, sizes = components(F)
    if len(sizes) <= 1:
        return F, []
    big = sizes.argmax() + 1
    dropped = [float(s) for i, s in enumerate(sizes) if i + 1 != big]
    return np.where((lab == big) | (F >= 0), F, 0.5).astype(np.float32), dropped


def open_field(F, G, t=0.9):
    """remove fins and slivers thinner than about 2 t (left where a cut grazes a tube); nothing is added"""
    inside = F < 0
    core = ndi.distance_transform_edt(inside, sampling=G.h) >= t
    back = ndi.gaussian_filter(ndi.distance_transform_edt(~core, sampling=G.h).astype(np.float32) - t, 0.7)
    return np.where(back > F + 0.5, back, F)                    # only where something thin really goes; elsewhere the smooth field stays


def cylinder(G, F, p0, p1, r, sign):
    """add (sign -1) or remove (sign +1) a cylinder from p0 to p1"""
    p0, p1 = np.asarray(p0, float), np.asarray(p1, float)
    u = vz.unit(p1 - p0)
    ln = np.linalg.norm(p1 - p0)
    sl = G.box(np.minimum(p0, p1) - r - 1.5, np.maximum(p0, p1) + r + 1.5)
    Q = G.pts(sl) - p0
    t = Q @ u
    rad = np.linalg.norm(Q - t[..., None] * u, axis=-1)
    cyl = np.maximum(rad - r, np.maximum(-t, t - ln)).astype(np.float32)
    F[sl] = np.maximum(F[sl], -cyl) if sign > 0 else np.minimum(F[sl], cyl)
    return F


def stats(v, f):
    a, b, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]
    vol = float(np.einsum("ij,ij->i", a, np.cross(b, c)).sum() / 6.0)
    e = np.sort(np.vstack([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]), axis=1)
    _, cnt = np.unique(e, axis=0, return_counts=True)
    return dict(triangles=int(len(f)), volume_ml=round(vol / 1000.0, 1), watertight=bool((cnt == 2).all()),
                size_mm=[round(float(x), 1) for x in (v.max(0) - v.min(0))])


def write_stl(path, v, f):
    v = np.asarray(v, np.float32)
    n = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    n /= (np.linalg.norm(n, axis=1, keepdims=True) + 1e-12)
    rec = np.zeros(len(f), dtype=[("n", "<f4", 3), ("v", "<f4", (3, 3)), ("a", "<u2")])
    rec["n"], rec["v"] = n, v[f]
    with open(path, "wb") as fh:
        fh.write(b"vessel part, mm, RAS (x patient right, y anterior, z up), origin at the carina".ljust(80)[:80])
        fh.write(np.uint32(len(f)).tobytes())
        fh.write(rec.tobytes())


# ---------------------------------------------------------------------------------------------- the kit
# Order of assembly, with the straight move that puts each part on (the direction the part travels).
# Everything goes on from the front or from behind, so loose dowels that run front-to-back clamp the front
# parts and the back parts together around the airway.
PLAN = [("oesophagus", ["eso"], "+y"),
        ("descending_aorta", ["dao"], "+y"),
        ("left_atrium", ["la", "rspv", "ripv", "lspv", "lipv"], "-y"),
        ("right_pulmonary_artery", ["rpa"], "-y"),
        ("azygos", ["azy"], "+y"),
        ("aortic_arch", ["aao", "arch", "bca", "lcc", "lsc"], "-y"),
        ("pulmonary_trunk", ["mpa", "lpa"], "-y"),
        ("caval_veins", ["svc", "rbcv", "lbcv"], "-y")]
COLOUR = dict(oesophagus="tan", descending_aorta="red", left_atrium="light red", right_pulmonary_artery="blue-violet",
              azygos="blue", aortic_arch="red", pulmonary_trunk="blue-violet", caval_veins="blue")
FREE = {a: e for a, e in FREE_ENDS if a != "eso"}        # the end of each vessel that runs out into the lung or off the model
DOWEL_R, SOCKET_R, SOCKET_D = 1.5, 1.7, 5.5
TRIM = dict(svc=0.35)      # share of a cross-section that may be in the way before a vessel is shortened (the SVC is kept past the azygos)


def shadow_along(G, X, r, mask):
    """for each point of a centreline, the share of its cross-section that lies in a forbidden region"""
    t = vz.unit(np.gradient(X, axis=0))
    v, w = vz.frame(t)
    ang = np.linspace(0, 2 * np.pi, 12, endpoint=False)
    out = np.zeros(len(X))
    n = 0
    for rr in (0.0, 0.5, 0.9):
        Q = X[:, None, :] + rr * r * (np.cos(ang)[None, :, None] * v[:, None, :] + np.sin(ang)[None, :, None] * w[:, None, :])
        idx = np.clip(np.round((Q - G.lo) / G.h).astype(int), 0, G.n - 1)
        out += mask[idx[..., 0], idx[..., 1], idx[..., 2]].mean(1)
        n += 1
    return out / n


def trim(G, X, r, end, mask, limit=0.12, log=print, name=""):
    """shorten a vessel from its free end until its cross-section is mostly clear of the forbidden region"""
    X = vz.resample(X, 1.0)
    inz = (X[:, 2] > ZLIM[0]) & (X[:, 2] < ZLIM[1])
    sh = shadow_along(G, X, r, mask)
    order = range(len(X)) if end == 0 else range(len(X) - 1, -1, -1)
    cut = 0
    for k, i in enumerate(order):
        if inz[i] and sh[i] <= limit and sh[max(0, min(len(X) - 1, i + (3 if end == 0 else -3)))] <= limit:
            cut = k
            break
    else:
        return None
    Y = X[cut:] if end == 0 else X[:len(X) - cut]
    return Y if len(Y) * 1.0 >= max(8.0, 1.2 * r) else None


def part_field(lay, G, vessels, mask, log=print):
    V = lay["V"]
    F = np.full(tuple(G.n), 50.0, np.float32)
    kept = {}
    for a in vessels:
        if a == "la":
            F = ellipsoid_sdf(G, np.asarray(lay["la_c"], float), vz.LA_S, F)
            continue
        X, r = V[a]["X"], V[a]["r"]
        ends = [e for b, e in FREE_ENDS if b == a]
        for e in ends:
            X = trim(G, X, r, e, mask, limit=TRIM.get(a, 0.12), name=a)
            if X is None:
                break
        if X is None:
            log("   %s: left out (it lies among the bronchi and cannot be put on in one move)" % a)
            continue
        kept[a] = round(float(np.linalg.norm(np.diff(X, axis=0), axis=1).sum()))
        f1 = tube_sdf(G, X, r)
        for e in ends:
            t = vz.unit(X[0] - X[3]) if e == 0 else vz.unit(X[-1] - X[-4])
            f1 = flat_end(G, f1, X[e], t, r)
        F = np.minimum(F, f1)
    Z = G.ax[2][None, None, :]
    F = np.maximum(F, np.maximum(Z - ZLIM[1], ZLIM[0] - Z).astype(np.float32))
    return F, kept


def find_dowels(G, Fa, Fb, d, max_gap=9.0, want=2, apart=10.0, socket_r=None):
    """places for loose dowels between an earlier part (Fa) and a later one (Fb) that travels along d (a y direction):
    grid columns along y where both parts are solid for a socket's depth, facing each other across a small gap"""
    ax, sg = AX[d]
    assert ax == 1
    socket_r = socket_r or SOCKET_R
    er = int(np.ceil((socket_r + 1.0) / G.h))
    st = np.zeros((2 * er + 1, 1, 2 * er + 1), bool)
    ii, kk = np.ogrid[-er:er + 1, -er:er + 1]
    st[:, 0, :] = (ii ** 2 + kk ** 2) <= er ** 2
    A = ndi.binary_erosion(Fa < -0.2, structure=st)
    B = ndi.binary_erosion(Fb < -0.2, structure=st)
    y = G.ax[1]
    need = int(np.ceil((SOCKET_D + 1.2) / G.h))
    cands = []
    cols = np.argwhere(A.any(1) & B.any(1))
    for ix, iz in cols:
        a, b = A[ix, :, iz], B[ix, :, iz]
        # the later part b sits on the side it came from: in front (higher y) when it travels toward -y
        if sg < 0:
            ia = np.where(a)[0]; ib = np.where(b)[0]
            if not len(ia) or not len(ib): continue
            top_a = ia.max(); jb = ib[ib > top_a]
            if not len(jb): continue
            bot_b = jb.min(); gap = (bot_b - top_a - 1) * G.h
            da = 0
            while top_a - da >= 0 and a[top_a - da]: da += 1
            db = 0
            while bot_b + db < len(b) and b[bot_b + db]: db += 1
            if gap <= max_gap and da >= need and db >= need:
                cands.append((gap, ix, iz, y[top_a], y[bot_b]))
        else:
            ia = np.where(a)[0]; ib = np.where(b)[0]
            if not len(ia) or not len(ib): continue
            bot_a = ia.min(); jb = ib[ib < bot_a]
            if not len(jb): continue
            top_b = jb.max(); gap = (bot_a - top_b - 1) * G.h
            da = 0
            while bot_a + da < len(a) and a[bot_a + da]: da += 1
            db = 0
            while top_b - db >= 0 and b[top_b - db]: db += 1
            if gap <= max_gap and da >= need and db >= need:
                cands.append((gap, ix, iz, y[bot_a], y[top_b]))
    if not cands:
        return []
    cands.sort()
    best = [c for c in cands if c[0] <= cands[0][0] + 4.0]
    P = np.array([[G.ax[0][c[1]], G.ax[2][c[2]]] for c in best])
    ctr = P.mean(0)
    first = int(np.linalg.norm(P - ctr, axis=1).argmin())
    chosen = [best[first]]
    if want > 1:
        dist = np.linalg.norm(P - P[first], axis=1)
        if dist.max() >= apart:
            chosen.append(best[int(dist.argmax())])
    return [dict(x=float(G.ax[0][c[1]]), z=float(G.ax[2][c[2]]), ya=float(c[3]), yb=float(c[4]), gap=round(float(c[0]), 1)) for c in chosen]


def build(lay, log=print, plan=PLAN):
    G = Grid(lay)
    A = airway_field(lay, G)
    NF = nodes_field(lay, G)
    placed, parts, dowels = [], {}, []
    for name, vessels, d in plan:
        ax, sg = AX[d]
        forb = sweep(A, d) < CLR_AIR
        for pn, pF, pd in placed:
            forb |= sweep(pF, d) < CLR_PART
        F, kept = part_field(lay, G, vessels, forb, log=log)
        v0 = float((F < 0).sum())
        obstacle = np.minimum(sweep(A, d) - CLR_AIR, NF - CLR_NODE)
        for pn, pF, pd in placed:
            obstacle = np.minimum(obstacle, sweep(pF, d) - CLR_PART)
        F = np.maximum(F, -obstacle)
        F = open_field(F, G)
        F, dropped = keep_largest(F)
        lost = 1 - float((F < 0).sum()) / max(v0, 1)
        seat = float(((F < 0.6) & (F > -0.6) & (np.abs(A - CLR_AIR) < 0.6)).sum()) * G.h ** 2 / 100.0       # cm2 of the part that faces the airway closely
        info = dict(vessels=kept, move=d, cut_away_pct=round(100 * lost, 1), crumbs_dropped=len(dropped), seat_cm2=round(seat, 1), dowels=[])
        for pn, pF, pd in placed:                                # dowels into parts already in place, along this part's move
            found = find_dowels(G, pF, F, d)
            size = 3.0
            if not found:                                        # a thin vessel: a 2 mm pin
                found = find_dowels(G, pF, F, d, socket_r=1.15)
                size = 2.0
            for dw in found:
                dw.update(a=pn, b=name, diameter_mm=size)
                dowels.append(dw)
        placed.append((name, F, d))
        parts[name] = dict(F=F, info=info)
        log("%-24s move %s; vessels %s; cut away %.1f%%; faces the airway over %.1f cm2" % (name, d, kept, 100 * lost, seat))
    # keep at most two dowels a pair and three pairs a part, nearest pairs first; then drill the sockets
    dowels.sort(key=lambda q: q["gap"])
    used, final = {}, []
    for dw in dowels:
        if used.get(dw["a"], 0) >= 5 or used.get(dw["b"], 0) >= 5:
            continue
        final.append(dw)
        used[dw["a"]] = used.get(dw["a"], 0) + 1
        used[dw["b"]] = used.get(dw["b"], 0) + 1
    for dw in final:
        sg = 1 if dw["yb"] > dw["ya"] else -1                    # from a's face toward b's face
        Fa, Fb = parts[dw["a"]]["F"], parts[dw["b"]]["F"]
        sr = SOCKET_R if dw["diameter_mm"] == 3.0 else 1.15
        p0, p1 = [dw["x"], dw["ya"] - sg * SOCKET_D, dw["z"]], [dw["x"], dw["yb"] + sg * SOCKET_D, dw["z"]]
        cylinder(G, Fa, p0, p1, sr, +1)                          # one bore from socket floor to socket floor, so both mouths are open
        cylinder(G, Fb, p0, p1, sr, +1)
        dw["length_mm"] = int(np.ceil(abs(dw["yb"] - dw["ya"]) + 2 * SOCKET_D - 1.0))
        parts[dw["a"]]["info"]["dowels"].append(dw["b"])
        parts[dw["b"]]["info"]["dowels"].append(dw["a"])
    for name in parts:
        v, f = mesh(parts[name]["F"], G)
        parts[name].update(v=v, f=f, stats=stats(v, f))
    return dict(G=G, A=A, NF=NF, parts=parts, dowels=final, plan=plan)


def verify(kit):
    """checks on the finished fields: one piece each, gaps to the airway, the nodes and the other parts, and that each
    part's straight move on and off is free of the airway and of every part placed before it"""
    G, A, NF, out = kit["G"], kit["A"], kit["NF"], {}
    names = [p[0] for p in kit["plan"]]
    move = {p[0]: p[2] for p in kit["plan"]}
    for i, n in enumerate(names):
        F = kit["parts"][n]["F"]
        M = F < 0
        skin = M & ~ndi.binary_erosion(M)
        lab, cnt = ndi.label(M)
        blocked = int((M & (sweep(A, move[n]) < 0)).sum())
        gaps = {}
        for m in names:
            if m == n:
                continue
            g = float(kit["parts"][m]["F"][skin].min())
            if g < 3.0:
                gaps[m] = round(g, 2)
        for m in names[:i]:
            blocked += int((M & (sweep(kit["parts"][m]["F"], move[n]) < 0)).sum())
        thin = 1.0 - float((ndi.distance_transform_edt(M, sampling=G.h) >= 0.6).sum() and ndi.binary_dilation(ndi.distance_transform_edt(M, sampling=G.h) >= 0.75, iterations=2).__and__(M).sum()) / max(1, int(M.sum()))
        out[n] = dict(pieces=int(cnt), gap_to_airway_mm=round(float(A[skin].min()), 2), gap_to_nodes_mm=round(float(NF[skin].min()), 2),
                      nearest_parts_mm=gaps, voxels_blocking_its_move=blocked, share_thinner_than_1p5mm=round(max(0.0, thin), 3))
    return out


def dowel_mesh(length, r=DOWEL_R, n=24):
    ang = np.linspace(0, 2 * np.pi, n, endpoint=False)
    ring = np.c_[r * np.cos(ang), r * np.sin(ang)]
    v = np.vstack([np.c_[ring, np.zeros(n)], np.c_[ring, np.full(n, float(length))], [[0, 0, 0]], [[0, 0, float(length)]]])
    k = np.arange(n)
    k1 = (k + 1) % n
    f = np.vstack([np.c_[k, k1, k + n], np.c_[k1, k1 + n, k + n], np.c_[np.full(n, 2 * n), k1, k], np.c_[np.full(n, 2 * n + 1), k + n, k1 + n]])
    return v, f
