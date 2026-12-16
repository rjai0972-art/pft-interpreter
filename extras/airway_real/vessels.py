"""Textbook mediastinal vessels laid out on a real airway (bronchoscopy phantom project).

The vessels are NOT segmented from a scan. Their centrelines are written as anatomical rules on the real airway's own
landmarks (carina, tracheal axis, the paths of the main, intermediate and lobar bronchi), given round calibres, and then
relaxed until they are clear of the airway wall, of the lymph node spheres and of each other. The same centrelines and
calibres go to the app's navigator (airway_real.js) and to the printable vessel parts (vessel_parts.py).

Frame: RAS mm, origin at the carinal ridge, +x patient right, +y anterior, +z superior.

Use, in a notebook cell after build_real:
    L = br.build(mask); W = br.wall_stage(L, L["central"])
    lay = vessels.layout(L, W, paths, nodes_json)        # paths: app_paths.json (RAS), nodes_json: real_tree_lymph_nodes.json
    vessels.report(lay); out = vessels.export(lay)
"""
import numpy as np
from scipy import ndimage as ndi
from scipy.spatial.distance import cdist

# calibres (radius, mm). Sources: ascending and descending thoracic aorta, Framingham CT means (Rogers 2013: 34.1/31.9 and
# 25.8/23.1 mm, men/women); main pulmonary artery 25.1 mm (Truong 2012); pulmonary vein ostia (Kim 2005: RS 11.4-12.4,
# LS 9.6-10.5, RI 12.3-13.1, LI 9.0-9.9 mm); azygos about 6-9 mm. The arch is set between the two aortic values. The
# others are the navigator's drawn values, not checked against a paper.
R = dict(svc=8.0, rbcv=6.0, lbcv=6.5, azy=4.0, aao=16.5, arch=14.0, dao=12.2, bca=5.5, lcc=4.5, lsc=4.5, mpa=12.5,
         rpa=10.0, lpa=9.0, rspv=6.0, ripv=6.3, lspv=5.0, lipv=4.75, eso=7.0, spine=15.0)
GROUP = dict(svc="veins", rbcv="veins", lbcv="veins", azy="veins", aao="aorta", arch="aorta", dao="aorta", bca="aorta",
             lcc="aorta", lsc="aorta", mpa="pa", rpa="pa", lpa="pa", rspv="la", ripv="la", lspv="la", lipv="la", la="la",
             eso="eso", spine="spine")
KIND = dict(svc="v", rbcv="v", lbcv="v", azy="v", aao="a", arch="a", dao="a", bca="a", lcc="a", lsc="a", mpa="pa", rpa="pa",
            lpa="pa", rspv="pv", ripv="pv", lspv="pv", lipv="pv", eso="e", spine="o")
# joints: (vessel, its end, the vessel it meets, that vessel's end or None for "somewhere along it")
JOINTS = [("svc", 0, "rbcv", -1), ("svc", 0, "lbcv", -1), ("azy", -1, "svc", None), ("aao", -1, "arch", 0),
          ("arch", -1, "dao", 0), ("bca", 0, "arch", None), ("lcc", 0, "arch", None), ("lsc", 0, "arch", None),
          ("mpa", -1, "rpa", 0), ("mpa", -1, "lpa", 0), ("rspv", -1, "la", None), ("ripv", -1, "la", None),
          ("lspv", -1, "la", None), ("lipv", -1, "la", None)]
ENDS = [[("svc", 0), ("rbcv", -1), ("lbcv", -1)], [("aao", -1), ("arch", 0)], [("arch", -1), ("dao", 0)],
        [("mpa", -1), ("rpa", 0), ("lpa", 0)]]
LA_S = np.array([32.0, 16.0, 22.0])          # left atrium, semi-axes (x, y, z); 32 mm front to back
LA_C = np.array([-4.0, 8.0, -52.0])
HEART_C, HEART_S = np.array([-10.0, 42.0, -94.0]), np.array([50.0, 40.0, 54.0])     # on-screen ghost only
FREE_NODES = {"3a": [8, 56, 34], "5": [-37, 12, 9], "6": [-27, 34, 35], "8": [3, -15, -46], "9R": [30, -6, -80],
              "9L": [-30, -4, -80]}          # nodes that touch no airway: placed by rule beside the vessels that define them
NODE_R, GAP_V, GAP_N = 4.0, 0.8, 0.5
FIXED = {"spine"}


def unit(v):
    v = np.asarray(v, float)
    return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)


def frame(u):
    ref = np.where(np.abs(u[..., 1:2]) > 0.9, np.array([0, 0, 1.0]), np.array([0, 1.0, 0]))
    v = unit(ref - (ref * u).sum(-1, keepdims=True) * u)
    return v, np.cross(u, v)


def catmull(pts, n):
    """three.js CatmullRomCurve3 ('catmullrom', tension 0.5): the curve the app draws through the control points."""
    p = np.asarray(pts, float)
    l = len(p)
    ext = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    t = np.linspace(0, 1, n) * (l - 1)
    i = np.minimum(t.astype(int), l - 2)
    w = (t - i)[:, None]
    x0, x1, x2, x3 = ext[i], ext[i + 1], ext[i + 2], ext[i + 3]
    t0, t1 = 0.5 * (x2 - x0), 0.5 * (x3 - x1)
    return x1 + t0 * w + (-3 * x1 + 3 * x2 - 2 * t0 - t1) * w ** 2 + (2 * x1 - 2 * x2 + t0 + t1) * w ** 3


def resample(X, step):
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(X, axis=0), axis=1))]
    n = max(4, int(round(s[-1] / step)) + 1)
    q = np.linspace(0, s[-1], n)
    return np.stack([np.interp(q, s, X[:, j]) for j in range(3)], -1)


def resample_n(X, n):
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(X, axis=0), axis=1))]
    q = np.linspace(0, s[-1], n)
    return np.stack([np.interp(q, s, X[:, j]) for j in range(3)], -1)


def wall(r):
    return np.clip(0.45 + 0.25 * r, 0.8, 2.4)


def pen(r):
    """depth a vessel may sit into the airway wall: it becomes the seat of the printed part"""
    return min(0.2 * r, 2.0)


def fib(n):
    i = np.arange(n) + 0.5
    ph = np.arccos(1 - 2 * i / n)
    th = np.pi * (1 + 5 ** 0.5) * i
    return np.c_[np.cos(th) * np.sin(ph), np.sin(th) * np.sin(ph), np.cos(ph)]


class Ctx:
    """the real airway: outer-wall distance field, centreline paths, node positions"""

    def __init__(self, L, W, paths, nodes_json):
        self.h = float(L["h"])
        self.lo = np.array(L["lo"], float)
        self.Do = W["Do"]
        self.RP = {}
        for k, q in paths.items():
            if k == "larynx" or q.get("absent"):
                continue
            X = np.array(q["P"], float)
            s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(X, axis=0), axis=1))]
            self.RP[k] = dict(X=X, s=s, len=float(s[-1]), r=float(q["r"]))
        self.nid = [n["id"] for n in nodes_json["nodes"]]
        self.nx0 = np.array([n["centre"] for n in nodes_json["nodes"]], float)
        self.nfree = np.array([n["placement"].startswith("free") for n in nodes_json["nodes"]])
        for i, k in enumerate(self.nid):
            if k in FREE_NODES:
                self.nx0[i] = FREE_NODES[k]
        self.trx = self.RP["trachea"]["X"]

    def samp(self, X):
        X = np.atleast_2d(np.asarray(X, float))
        return ndi.map_coordinates(self.Do, ((X - self.lo) / self.h).T, order=1, mode="nearest")

    def grad(self, X):
        e = np.eye(3) * self.h
        return unit(np.stack([self.samp(X + d) - self.samp(X - d) for d in e], -1))

    def at(self, k, s):
        """point and tangent of airway k at s mm along its path"""
        Rk = self.RP[k]
        f = lambda q: np.array([np.interp(np.clip(q, 0, Rk["len"]), Rk["s"], Rk["X"][:, j]) for j in range(3)])
        return f(s), unit(f(s + 3) - f(s - 3))

    def rout(self, k):
        return self.RP[k]["r"] + wall(self.RP[k]["r"])

    def tz(self, z):
        o = np.argsort(self.trx[:, 2])
        return np.array([np.interp(z, self.trx[o, 2], self.trx[o, 0]), np.interp(z, self.trx[o, 2], self.trx[o, 1]), z])

    def beside(self, k, s, d, r, gap=1.0):
        """a vessel of radius r lying against airway k at s mm, on the side d (made square to the airway)"""
        p, u = self.at(k, s)
        d = np.array(d, float)
        d = unit(d - (d @ u) * u)
        return list(p + d * (self.rout(k) + gap + r))

    def post(self, z, back, dx=0.0):
        t = self.tz(z)
        return [t[0] + dx, t[1] - self.rout("trachea") - back, z]


def rules(c):
    """control points of every vessel: absolute where the structure follows the carina, 'beside' where it follows a bronchus"""
    b, p = c.beside, c.post
    return dict(
        aao=[[2, 46, -48], [9, 46, -28], [11, 44, -8], [9, 40, 12]],
        arch=[[9, 40, 12], [3, 35, 24], [-10, 28, 30], [-22, 15, 28], [-29, 0, 20], [-30, -12, 8]],
        dao=[[-30, -12, 8], [-30, -20, -15], [-28, -25, -45], [-25, -28, -80], [-22, -30, -112]],
        bca=[[2, 34, 27], [8, 29, 46], [14, 26, 66], [20, 25, 90]],
        lcc=[[-9, 28, 31], [-12, 24, 50], [-14, 22, 70], [-17, 24, 94]],
        lsc=[[-20, 16, 29], [-24, 12, 48], [-30, 10, 68], [-40, 12, 88]],
        svc=[[26, 26, 50], [27, 24, 30], [28, 24, 12], [28, 25, 2]],      # ends below the azygos arch: lower down, this airway's anterior
        # upper-lobe bronchus runs forward through the place a textbook SVC would take
        rbcv=[[30, 30, 80], [28, 28, 64], [26, 26, 50]],
        lbcv=[[-38, 32, 82], [-22, 38, 66], [-2, 41, 56], [16, 36, 52], [26, 26, 50]],
        azy=[[14, -27, -85], [14, -26, -30], [14, -23, -4], [15, -13, 6], [19, -1, 8], [24, 11, 9], [27, 18, 10]],
        mpa=[[-20, 62, -48], [-20, 50, -32], [-19, 36, -18]],
        rpa=[[-19, 36, -18], [-6, 24, -17], [10, 18, -18], [26, 14, -20], b("bi", 12, [1, 0.5, 0], 10.0),
             b("bi", 34, [1, 0.2, 0], 9.0), b("rll", 14, [1, -0.5, 0], 8.0)],
        lpa=[[-19, 36, -18], [-28, 24, -10], b("lmb", 40, [0, 0.35, 1], 9.0, gap=0.5),
             b("lmb", 52, [-0.2, -0.5, 1], 9.0, gap=0.5), b("lll", 8, [-0.7, -0.7, 0.2], 9.0),
             b("lll", 26, [-0.8, -0.6, 0], 8.0), b("lll", 44, [-0.8, -0.6, 0], 8.0)],
        rspv=[b("bi", 22, [0.6, 1, 0], 6.0, gap=12.0), [28, 16, -44], [18, 14, -48]],
        ripv=[b("rll", 22, [0.2, 0.3, -1], 6.3, gap=3.0), [28, 0, -62], [18, 6, -58]],
        lspv=[b("lmb", 54, [-0.3, 1, -0.4], 5.0, gap=5.0), [-34, 16, -42], [-24, 14, -47]],
        lipv=[b("lll", 30, [0.5, 0.5, -0.8], 4.75, gap=3.0), [-34, 0, -60], [-26, 6, -57]],
        eso=[p(104, 10, -1), p(60, 14, -7), p(20, 14, -7), [-6, -18, 0], [-8, -21, -30], [-12, -19, -70], [-16, -11, -112]],
        spine=[p(104, 36, 6), p(40, 38), [0, -44, 0], [0, -46, -60], [0, -42, -120]])


_ANG = np.linspace(0, 2 * np.pi, 12, endpoint=False)


def ring(X, r):
    t = unit(np.gradient(X, axis=0))
    v, w = frame(t)
    return X[:, None, :] + r * (np.cos(_ANG)[None, :, None] * v[:, None, :] + np.sin(_ANG)[None, :, None] * w[:, None, :])


_DISK = [(0.15, 6), (0.45, 8), (0.75, 12), (1.0, 12)]


def disk(X, r):
    """samples over the whole cross-section of a tube (not only its rim: a thin bronchus can run through a wide vessel);
    returns the points (n, m, 3) and each sample's distance from the axis (m)"""
    t = unit(np.gradient(X, axis=0))
    v, w = frame(t)
    P, rho = [], []
    for fr, k in _DISK:
        ang = np.linspace(0, 2 * np.pi, k, endpoint=False) + fr
        P.append(X[:, None, :] + fr * r * (np.cos(ang)[None, :, None] * v[:, None, :] + np.sin(ang)[None, :, None] * w[:, None, :]))
        rho += [fr * r] * k
    return np.concatenate(P, axis=1), np.array(rho)


def la_ray(x, c):
    """distance from x to the left atrium's surface along the ray from its centre (negative inside), and the ray"""
    d = x - c
    q = np.linalg.norm(d / LA_S, axis=1)
    return np.linalg.norm(d, axis=1) * (1 - 1 / np.maximum(q, 1e-6)), unit(d)


def layout(L, W, paths, nodes_json, nit=600, log=print):
    c = Ctx(L, W, paths, nodes_json)
    rule = rules(c)
    VS = {a: dict(r=R[a], X0=resample(catmull(np.array(rule[a], float), 400), 2.0)) for a in rule}
    for a in VS:
        VS[a]["X"] = VS[a]["X0"].copy()
        VS[a]["A"] = VS[a]["X0"]                                  # the rule, as the anchor of the relaxation
    att = {}
    for a, e, b, e2 in JOINTS:
        if b != "la" and e2 is None:
            att[(a, e)] = (b, int(np.linalg.norm(VS[b]["X"] - VS[a]["X"][e], axis=1).argmin()) / (len(VS[b]["X"]) - 1))
    laq = {a: (VS[a]["X"][-1] - LA_C) / LA_S for a in ("rspv", "ripv", "lspv", "lipv")}
    names = list(VS)
    la_c, NX, nfree, FIB = LA_C.copy(), c.nx0.copy(), c.nfree, fib(400)
    hist = []

    def step(soft):
        nonlocal la_c, NX
        push = {a: np.zeros_like(VS[a]["X"]) for a in VS}
        la_push, npush = np.zeros(3), np.zeros_like(NX)
        for a in VS:
            X, r = VS[a]["X"], VS[a]["r"]
            if a not in FIXED:                                   # the airway wall
                re = r - pen(r)                                  # every sample of the cross-section that lies in the airway
                Rg, rho = disk(X, re)                            # pushes the vessel away from it, by what it takes to clear it
                d = c.samp(Rg.reshape(-1, 3)).reshape(len(X), -1)
                m = d < 0
                if m.any():
                    mag = (re - rho)[None, :] - d
                    pv = np.where(m[..., None], unit(X[:, None, :] - Rg) * mag[..., None], 0.0)
                    push[a] += pv.sum(1) / np.maximum(m.sum(1), 1)[:, None]
            dn = cdist(X, NX)                                    # the nodes (free ones give way, wall ones do not)
            i, j = np.where(dn < r + NODE_R + GAP_N)
            if len(i):
                df = (r + NODE_R + GAP_N - dn[i, j])[:, None] * unit(X[i] - NX[j])
                wn = np.where(nfree[j], 0.7, 0.0)[:, None]
                if a not in FIXED:
                    np.add.at(push[a], i, 0.7 * (1 - wn) * df)
                np.add.at(npush, j, -0.7 * wn * df)
            if GROUP[a] != "la" and a not in FIXED:              # the left atrium
                rd, dirs = la_ray(X, la_c)
                m = rd < r + GAP_V
                if m.any():
                    push[a][m] += 0.6 * (r + GAP_V - rd[m])[:, None] * dirs[m]
                    la_push -= 0.2 * ((r + GAP_V - rd[m])[:, None] * dirs[m]).mean(0)
        for ia, a in enumerate(names):                           # vessels of different groups keep apart
            for b in names[ia + 1:]:
                if GROUP[a] == GROUP[b]:
                    continue
                dd = cdist(VS[a]["X"], VS[b]["X"])
                lim = VS[a]["r"] + VS[b]["r"] + GAP_V
                i, j = np.where(dd < lim)
                if len(i) == 0:
                    continue
                wa = 0.0 if a in FIXED else (1.0 if b in FIXED else VS[b]["r"] / (VS[a]["r"] + VS[b]["r"]))
                wb = 0.0 if b in FIXED else (1.0 if a in FIXED else 1 - wa)
                n = unit(VS[a]["X"][i] - VS[b]["X"][j])
                df = (lim - dd[i, j])[:, None]
                np.add.at(push[a], i, 0.5 * wa * df * n)
                np.add.at(push[b], j, -0.5 * wb * df * n)
        S = la_c + LA_S * FIB
        d = c.samp(S)
        m = d < -1.0
        if m.any():
            la_push += 0.5 * (-(d[m, None] + 1.0) * c.grad(S[m])).mean(0)
        rdn, dirn = la_ray(NX, la_c)
        m = rdn < NODE_R + GAP_N
        if m.any():
            df = (NODE_R + GAP_N - rdn[m])[:, None] * dirn[m]
            npush[m] += 0.7 * df * nfree[m][:, None]
            la_push -= 0.5 * (df * (~nfree[m])[:, None]).sum(0) / max(1, m.sum())
        dnn = cdist(NX, NX) + np.eye(len(NX)) * 99
        i, j = np.where(dnn < 2 * NODE_R + 0.5)
        if len(i):
            np.add.at(npush, i, 0.5 * (2 * NODE_R + 0.5 - dnn[i, j])[:, None] * unit(NX[i] - NX[j]) * nfree[i][:, None])
        dw = c.samp(NX)
        m = (dw < NODE_R - 0.5) & nfree
        if m.any():
            npush[m] += (NODE_R - 0.5 - dw[m])[:, None] * c.grad(NX[m])
        tot = 0.0
        for a in VS:
            if a in FIXED:
                continue
            X = VS[a]["X"]
            tot = max(tot, np.linalg.norm(push[a], axis=1).max())
            X = X + np.clip(push[a], -1.2, 1.2)
            if soft:                                             # keep the curve smooth and near its rule
                X[1:-1] += 0.18 * (0.5 * (X[:-2] + X[2:]) - X[1:-1])
                X += 0.006 * (VS[a]["A"] - X)
            VS[a]["X"] = X
        la_c = la_c + np.clip(la_push, -1, 1) + (0.006 * (LA_C - la_c) if soft else 0)
        NX = NX + np.clip(npush, -1.2, 1.2) + (0.006 * (c.nx0 - NX) * nfree[:, None] if soft else 0)
        for a, e, b, e2 in JOINTS:
            if b == "la":
                VS[a]["X"][e] = la_c + laq[a] * LA_S * 0.8
            elif e2 is None:
                bb, t = att[(a, e)]
                VS[a]["X"][e] = VS[bb]["X"][int(round(t * (len(VS[bb]["X"]) - 1)))]
        for g in ENDS:
            mid = np.mean([VS[a]["X"][e] for a, e in g], axis=0)
            for a, e in g:
                VS[a]["X"][e] = mid
        hist.append(tot)

    def reduce():
        """few control points, and from here on the app's own curve through them (so screen and print are the same curve)"""
        for a in VS:
            Xd = VS[a]["X"]
            ln = float(np.linalg.norm(np.diff(Xd, axis=0), axis=1).sum())
            k = int(np.clip(round(ln / 8.0) + 1, 4, 18))
            cp = resample(Xd, ln / (k - 1))
            cp[0], cp[-1] = Xd[0], Xd[-1]
            VS[a]["cp"] = np.round(cp, 1)
            VS[a]["X"] = resample(catmull(VS[a]["cp"], 800), 2.0)
            VS[a]["A"] = resample_n(VS[a]["X0"], len(VS[a]["X"]))

    for stage in range(5):
        for it in range(nit if stage == 0 else nit // 5):
            step(True)
        for it in range(30):                                     # then the constraints alone
            step(False)
        reduce()
    log("relaxed: largest push per round %.1f mm at first, %.2f mm at the end" % (hist[0], hist[-1]))
    out = {}
    for a in VS:
        out[a] = dict(r=VS[a]["r"], cp=VS[a]["cp"], X=resample(catmull(VS[a]["cp"], 800), 1.0), X0=VS[a]["X0"],
                      len=float(np.linalg.norm(np.diff(VS[a]["X"], axis=0), axis=1).sum()))
    return dict(c=c, V=out, la_c=np.round(la_c, 1), nodes={k: np.round(NX[i], 2) for i, k in enumerate(c.nid)}, nfree=nfree,
                rule=rule)


def conflicts(lay):
    c, V, la_c = lay["c"], lay["V"], lay["la_c"]
    NX = np.array(list(lay["nodes"].values()))
    nid = list(lay["nodes"])
    seat, near, pairs, reach = {}, {}, {}, {}
    for a in V:
        if a in FIXED:
            continue
        X, r = V[a]["X"], V[a]["r"]
        d = -c.samp(ring(X, r).reshape(-1, 3)).min()
        if d > 0.05:
            seat[a] = round(float(d), 1)
        Rg, rho = disk(X, r)                                     # how far an airway reaches into the vessel's cross-section
        ins = c.samp(Rg.reshape(-1, 3)).reshape(len(X), -1) < 0
        if ins.any():
            reach[a] = round(float(((r - rho)[None, :] * ins).max()), 1)
        g = cdist(X, NX) - r - NODE_R
        if g.min() < GAP_N - 0.2:
            near[a + "/" + nid[int(g.min(0).argmin())]] = round(float(g.min()), 1)
        if GROUP[a] != "la":
            rd, _ = la_ray(X, la_c)
            if (rd - r).min() < GAP_V - 0.2:
                pairs["la/" + a] = round(float((rd - r).min()), 1)
    names = [a for a in V]
    for ia, a in enumerate(names):
        for b in names[ia + 1:]:
            if GROUP[a] == GROUP[b]:
                continue
            g = (cdist(V[a]["X"], V[b]["X"]) - V[a]["r"] - V[b]["r"]).min()
            if g < GAP_V - 0.2:
                pairs[a + "/" + b] = round(float(g), 1)
    return dict(seat_depth_mm=seat, airway_reaches_into_vessel_mm=reach, closer_to_node_than_gap=near, pairs_closer_than_gap=pairs)


def relations(lay):
    """the anatomical relations the layout must show; each returns (holds, number)"""
    c, V, la_c = lay["c"], lay["V"], lay["la_c"]

    def over(vs, ids, ax=2, tol=6.0):
        best = None
        o = [j for j in range(3) if j != ax]
        for k in ids:
            Pk = c.RP[k]["X"][::3]
            for a in vs:
                X = V[a]["X"]
                i, j = np.where(cdist(X[:, o], Pk[:, o]) < tol)
                if len(i):
                    g = (X[i, ax] - V[a]["r"]) - (Pk[j, ax] + c.rout(k))
                    m = X[i, ax] > Pk[j, ax]
                    if m.any():
                        best = g[m].min() if best is None else min(best, g[m].min())
        return best

    out = {}
    for name, v in (("aorta passes over the left main bronchus", over(["arch", "dao"], ["lmb"])),
                    ("azygos arch passes over the right main or upper lobe bronchus", over(["azy"], ["rmb", "rul"])),
                    ("left pulmonary artery passes over the left main bronchus", over(["lpa"], ["lmb"])),
                    ("right pulmonary artery passes in front of the right main bronchus or intermedius", over(["rpa"], ["rmb", "bi"], ax=1))):
        out[name] = (v is not None, None if v is None else round(float(v), 1))
    sv = V["svc"]["X"][np.abs(V["svc"]["X"][:, 2] - 15).argmin()]
    t = c.tz(15)
    out["SVC right of and in front of the trachea at 15 mm above the carina"] = (bool(sv[0] > t[0] and sv[1] > t[1]), [round(float(sv[0] - t[0])), round(float(sv[1] - t[1]))])
    ar = V["arch"]["X"]
    i = np.abs(ar[:, 1] - c.tz(25)[1]).argmin()
    out["aortic arch to the left of the trachea"] = (bool(ar[i, 0] < c.tz(ar[i, 2])[0]), round(float(c.tz(ar[i, 2])[0] - ar[i, 0])))
    da = V["dao"]["X"][np.abs(V["dao"]["X"][:, 2] + 30).argmin()]
    out["descending aorta left and behind at 30 mm below the carina"] = (bool(da[0] < 0 and da[1] < 0), [round(float(da[0])), round(float(da[1]))])
    es = V["eso"]["X"]
    e40 = es[np.abs(es[:, 2] - 40).argmin()]
    out["oesophagus behind the trachea"] = (bool(e40[1] < c.tz(40)[1]), round(float(c.tz(40)[1] - c.rout("trachea") - e40[1] - R["eso"]), 1))
    out["oesophagus behind the left atrium"] = (bool(es[np.abs(es[:, 2] + 50).argmin(), 1] < la_c[1]), round(float(la_ray(es[[np.abs(es[:, 2] + 50).argmin()]], la_c)[0][0] - R["eso"]), 1))
    out["left atrium below the carina, station 7 between"] = (bool(la_c[2] + LA_S[2] < lay["nodes"]["7"][2] - NODE_R), round(float(-(la_c[2] + LA_S[2]))))
    out["aortic arch top above the carina (mm)"] = (bool(ar[:, 2].max() > 15), round(float(ar[:, 2].max() + R["arch"])))
    return out


def export(lay):
    """plain data: control points and calibres in RAS, for the app module and the print parts"""
    V = lay["V"]
    return dict(frame="RAS mm; origin = carinal ridge; +x patient right, +y anterior, +z superior",
                note="Textbook vessels laid out by rule on this airway's landmarks; not segmented from the scan.",
                vessels={a: dict(r=V[a]["r"], kind=KIND[a], group=GROUP[a], pts=np.asarray(V[a]["cp"]).tolist()) for a in V},
                left_atrium=dict(c=np.asarray(lay["la_c"]).tolist(), s=LA_S.tolist()),
                heart=dict(c=HEART_C.tolist(), s=HEART_S.tolist()),
                nodes={k: np.asarray(v).tolist() for k, v in lay["nodes"].items()},
                nodes_moved_by_rule=sorted(FREE_NODES))
