#!/usr/bin/env python3
"""ingest.py - read a real airway file and put it into the trainer's working frame.

Input : STL (binary/ASCII), X3D (XML), NIfTI-1 mask (.nii / .nii.gz), or a .zip holding one of these.
Output: lumen signed-distance field (negative inside) on an isotropic grid, RAS mm, carina at the origin
        (+x patient right, +y anterior, +z superior), the centreline tree, a JSON report, first-look renders.

Run   : python3 -I ingest.py <file> --out <dir> [--h 0.5] [--label N] [--member NAME]
The input is untrusted data: it is only parsed, never executed; keep it in its own directory.
"""
import sys, os, re, gzip, json, struct, zipfile, argparse, time
import numpy as np
from scipy import ndimage as ndi
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components

T0 = time.time()
MESH_EXT = re.compile(r"\.(stl|x3d|x3d\.xml|nii|nii\.gz)$", re.I)


def tick(msg):
    print("[%6.1fs] %s" % (time.time() - T0, msg), flush=True)


def unit(v):
    v = np.asarray(v, float)
    return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)


# ---------------------------------------------------------------- readers
def weld(tri):
    P = np.ascontiguousarray(tri.reshape(-1, 3), dtype=np.float32) + np.float32(0)
    key = P.view(np.dtype((np.void, 12))).ravel()
    _, idx, inv = np.unique(key, return_index=True, return_inverse=True)
    return compact(P[idx].astype(np.float64), inv.reshape(-1, 3).astype(np.int64))


def compact(V, F):
    F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]
    used = np.zeros(len(V), bool)
    used[F] = True
    remap = np.cumsum(used) - 1
    return V[used], remap[F]


def read_stl(data):
    if len(data) >= 84:
        n = struct.unpack("<I", data[80:84])[0]
        looks_ascii = data[:5].lower() == b"solid" and b"facet" in data[:2000]
        if n > 0 and 84 + 50 * n <= len(data) and not looks_ascii:
            rec = np.frombuffer(data, dtype=np.dtype([("n", "<f4", 3), ("v", "<f4", (3, 3)), ("a", "<u2")]),
                                offset=84, count=n)
            return weld(rec["v"])
    txt = data.decode("ascii", "ignore")
    nums = re.findall(r"vertex\s+(\S+)\s+(\S+)\s+(\S+)", txt)
    if not nums:
        raise ValueError("not a readable STL")
    return weld(np.array(nums, dtype=np.float32).reshape(-1, 3, 3))


def _floats(s):
    return np.fromstring(s.replace(",", " "), sep=" ")


def _xform(el):
    g = lambda k, d: _floats(el.get(k)) if el.get(k) else np.array(d, float)
    t, c, s, r = g("translation", (0, 0, 0)), g("center", (0, 0, 0)), g("scale", (1, 1, 1)), g("rotation", (0, 0, 1, 0))
    M = np.eye(4)
    ax, ang = unit(r[:3]), r[3]
    K = np.array([[0, -ax[2], ax[1]], [ax[2], 0, -ax[0]], [-ax[1], ax[0], 0]])
    R = np.eye(3) + np.sin(ang) * K + (1 - np.cos(ang)) * K @ K
    M[:3, :3] = R @ np.diag(s)
    M[:3, 3] = t + c - M[:3, :3] @ c
    return M


def read_x3d(path):
    with open(path, "rb") as fh:
        if b"<!ENTITY" in fh.read(1 << 20):
            raise ValueError("X3D file declares XML entities; refusing to parse")
    import xml.etree.ElementTree as ET
    Vs, Fs, off, stack, defs = [], [], 0, [np.eye(4)], {}
    for ev, el in ET.iterparse(path, events=("start", "end")):
        tag = el.tag.split("}")[-1]
        if tag == "Transform":
            if ev == "start":
                stack.append(stack[-1] @ _xform(el))
            else:
                stack.pop()
            continue
        if ev == "end" and tag == "Coordinate" and el.get("DEF") and el.get("point"):
            defs[el.get("DEF")] = _floats(el.get("point")).reshape(-1, 3)
        if ev == "end" and tag in ("IndexedFaceSet", "IndexedTriangleSet"):
            co = next((c for c in el if c.tag.split("}")[-1] == "Coordinate"), None)
            if co is None:
                continue
            pts = defs[co.get("USE")] if co.get("USE") else _floats(co.get("point")).reshape(-1, 3)
            if tag == "IndexedTriangleSet":
                tris = _floats(el.get("index")).astype(np.int64).reshape(-1, 3)
            else:
                idx = _floats(el.get("coordIndex")).astype(np.int64)
                if len(idx) % 4 == 0 and (idx[3::4] == -1).all():
                    tris = idx.reshape(-1, 4)[:, :3]
                else:                                        # general polygons -> fans
                    cut = np.flatnonzero(idx == -1)
                    start = np.concatenate([[0], cut[:-1] + 1]) if len(cut) else np.array([0])
                    out = []
                    for s0, s1 in zip(start, cut if len(cut) else [len(idx)]):
                        p = idx[s0:s1]
                        for k in range(1, len(p) - 1):
                            out.append((p[0], p[k], p[k + 1]))
                    tris = np.array(out, np.int64).reshape(-1, 3)
            M = stack[-1]
            Vs.append(pts @ M[:3, :3].T + M[:3, 3])
            Fs.append(tris + off)
            off += len(pts)
            el.clear()
    if not Vs:
        raise ValueError("no IndexedFaceSet / IndexedTriangleSet found in X3D")
    return compact(np.concatenate(Vs), np.concatenate(Fs))


NIFTI_DT = {2: "u1", 4: "i2", 8: "i4", 16: "f4", 64: "f8", 256: "i1", 512: "u2", 768: "u4", 1024: "i8", 1280: "u8"}


def read_nifti(raw):
    if struct.unpack("<i", raw[:4])[0] == 348:
        e = "<"
    elif struct.unpack(">i", raw[:4])[0] == 348:
        e = ">"
    else:
        raise ValueError("not NIfTI-1 (NIfTI-2 and Analyze are not supported)")
    dim = struct.unpack(e + "8h", raw[40:56])
    datatype = struct.unpack(e + "h", raw[70:72])[0]
    pixdim = struct.unpack(e + "8f", raw[76:108])
    vox_offset = int(struct.unpack(e + "f", raw[108:112])[0])
    slope, inter = struct.unpack(e + "ff", raw[112:120])
    qcode, scode = struct.unpack(e + "hh", raw[252:256])
    qb, qc, qd, qx, qy, qz = struct.unpack(e + "6f", raw[256:280])
    srow = np.array(struct.unpack(e + "12f", raw[280:328])).reshape(3, 4)
    nx, ny, nz = dim[1:4]
    arr = np.frombuffer(raw, dtype=e + NIFTI_DT[datatype], count=nx * ny * nz, offset=vox_offset)
    arr = arr.reshape((nx, ny, nz), order="F")
    A = np.eye(4)
    if scode > 0:
        A[:3] = srow
    elif qcode > 0:
        a = np.sqrt(max(0.0, 1 - qb * qb - qc * qc - qd * qd))
        R = np.array([[a * a + qb * qb - qc * qc - qd * qd, 2 * (qb * qc - a * qd), 2 * (qb * qd + a * qc)],
                      [2 * (qb * qc + a * qd), a * a + qc * qc - qb * qb - qd * qd, 2 * (qc * qd - a * qb)],
                      [2 * (qb * qd - a * qc), 2 * (qc * qd + a * qb), a * a + qd * qd - qb * qb - qc * qc]])
        R[:, 2] *= -1.0 if pixdim[0] == -1.0 else 1.0
        A[:3, :3] = R * np.array(pixdim[1:4])
        A[:3, 3] = (qx, qy, qz)
    else:
        A[:3, :3] = np.diag(pixdim[1:4])
    return arr, A, (slope, inter)


def mask_to_mesh(arr, A, label=None):
    vals, cnt = np.unique(arr[::2, ::2, ::2], return_counts=True)
    info = {"shape": list(arr.shape), "voxel_mm": [round(float(np.linalg.norm(A[:3, i])), 3) for i in range(3)]}
    if len(vals) > 64:
        info["kind"] = "intensity volume (CT?)"
        info["range"] = [float(vals.min()), float(vals.max())]
        raise ValueError("this NIfTI is an image volume, not a segmentation mask: %s" % json.dumps(info))
    info["labels"] = {str(int(v)): int(c) * 8 for v, c in zip(vals, cnt) if v != 0}
    m = (arr == label) if label is not None else (arr != 0)
    idx = np.argwhere(m)
    lo, hi = np.maximum(idx.min(0) - 3, 0), np.minimum(idx.max(0) + 4, m.shape)
    sub = np.pad(m[lo[0]:hi[0], lo[1]:hi[1], lo[2]:hi[2]], 2)
    f = ndi.gaussian_filter(sub.astype(np.float32), 0.6)
    from skimage import measure
    v, fc, _, _ = measure.marching_cubes(f, level=0.5)
    v = v + lo - 2
    V = v @ A[:3, :3].T + A[:3, 3]
    F = fc.astype(np.int64)
    return V, F, info


def unpack(path, workdir, member=None):
    """returns (kind, payload-path-or-bytes, note).  Zip members are written into workdir (new, empty)."""
    with open(path, "rb") as fh:
        head = fh.read(4)
    note = {}
    if head[:2] == b"PK":
        with zipfile.ZipFile(path) as z:
            cands = [i for i in z.infolist() if not i.is_dir() and MESH_EXT.search(i.filename)]
            note["zip_members"] = [(i.filename, i.file_size) for i in cands][:40]
            if member:
                cands = [i for i in cands if member in i.filename]
            if not cands:
                raise ValueError("zip holds no STL / X3D / NIfTI file: %s" % [i.filename for i in z.infolist()][:20])
            pref = [i for i in cands if re.search(r"airway|bronch|trache", i.filename, re.I)] or cands
            it = max(pref, key=lambda i: i.file_size)
            if it.file_size > 3 << 30:
                raise ValueError("zip member too large")
            os.makedirs(workdir, exist_ok=True)
            safe = re.sub(r"[^A-Za-z0-9._-]", "_", os.path.basename(it.filename))
            path = os.path.join(workdir, safe)
            with z.open(it) as src, open(path, "wb") as dst:
                while True:
                    buf = src.read(1 << 22)
                    if not buf:
                        break
                    dst.write(buf)
            note["zip_member_used"] = it.filename
    with open(path, "rb") as fh:
        data = fh.read()
    if len(data) == 0:
        raise ValueError("file is empty (0 bytes)")
    if data[:2] == b"\x1f\x8b":
        data = gzip.decompress(data)
    if len(data) > 348 and data[344:347] in (b"n+1", b"ni1"):
        return "nifti", data, note
    if data.lstrip()[:1] == b"<":
        return "x3d", path, note
    return "stl", data, note


# ---------------------------------------------------------------- mesh -> field
def mesh_stats(V, F):
    e = np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), axis=1)
    _, cnt = np.unique(e[:, 0] * len(V) + e[:, 1], return_counts=True)
    g = coo_matrix((np.ones(len(e), bool), (e[:, 0], e[:, 1])), shape=(len(V), len(V)))
    nc, lab = connected_components(g, directed=False)
    fc = np.bincount(lab[F[:, 0]], minlength=nc)
    vol = float(np.einsum("ij,ij->i", V[F[:, 0]], np.cross(V[F[:, 1]], V[F[:, 2]])).sum() / 6.0)
    return {"vertices": int(len(V)), "triangles": int(len(F)), "boundary_edges": int((cnt == 1).sum()),
            "nonmanifold_edges": int((cnt > 2).sum()), "components": int(nc),
            "largest_components_tris": sorted(fc.tolist(), reverse=True)[:5], "signed_volume": vol,
            "bbox_min": V.min(0).round(3).tolist(), "bbox_max": V.max(0).round(3).tolist()}, lab


def sample_surface(V, F, step):
    A, B, C = (V[F[:, i]].astype(np.float32) for i in range(3))
    e = np.maximum.reduce([np.linalg.norm(B - A, axis=1), np.linalg.norm(C - B, axis=1), np.linalg.norm(A - C, axis=1)])
    n = np.clip(np.ceil(e / step).astype(int), 1, 400)
    N = unit(np.cross(B - A, C - A)).astype(np.float32)
    pts, nrm = [], []
    for k in np.unique(n):
        m = np.flatnonzero(n == k)
        i, j = np.meshgrid(np.arange(k + 1), np.arange(k + 1), indexing="ij")
        ok = (i + j) <= k
        u = (i[ok] / k).astype(np.float32)[None, :, None]
        v = (j[ok] / k).astype(np.float32)[None, :, None]
        for c0 in range(0, len(m), 100000):
            mm = m[c0:c0 + 100000]
            P = A[mm][:, None] * (1 - u - v) + B[mm][:, None] * u + C[mm][:, None] * v
            pts.append(P.reshape(-1, 3))
            nrm.append(np.repeat(N[mm], int(ok.sum()), axis=0))
    return np.concatenate(pts), np.concatenate(nrm)


def mesh_to_sdf(V, F, h, band=4.0, pad=6, vol_ref=None):
    """signed distance (negative inside the closed surface) on nodes lo + ijk*h."""
    P, N = sample_surface(V, F, 0.4 * h)
    lo = V.min(0) - pad * h
    shape = tuple((np.ceil((V.max(0) - lo) / h) + pad + 1).astype(int))
    sub = np.floor((P - lo) / (h / 3.0)).astype(np.int64)
    key = (sub[:, 0] * (3 * shape[1] + 3) + sub[:, 1]) * (3 * shape[2] + 3) + sub[:, 2]
    _, ui = np.unique(key, return_index=True)
    P, N = P[ui], N[ui]
    ijk = np.rint((P - lo) / h).astype(np.int64)
    S = np.zeros(shape, bool)
    S[ijk[:, 0], ijk[:, 1], ijk[:, 2]] = True
    lab, _ = ndi.label(~S)
    outside = lab == lab[0, 0, 0]
    del lab
    inside = ~S & ~outside
    d = ndi.distance_transform_edt(~S).astype(np.float32) * h
    D = np.where(inside, -d, d)
    near = d <= band
    q = np.argwhere(near)
    kd = cKDTree(P)
    dist, ix = kd.query(lo + q * h, workers=2)
    side = np.einsum("ij,ij->i", (lo + q * h) - P[ix], N[ix])
    insd = inside[near]
    sgn = np.where(S[near], np.where(side < 0, -1.0, 1.0), np.where(insd, -1.0, 1.0))
    D[near] = (sgn * dist).astype(np.float32)
    vol = float((D < 0).sum()) * h ** 3
    chk = {"grid": [int(n) for n in shape], "h": h, "lumen_volume_mm3": round(vol, 1)}
    if vol_ref:
        chk["volume_vs_mesh"] = round(vol / vol_ref, 4)
    return D, lo, chk, kd


# ---------------------------------------------------------------- centreline tree
def trace_graph(sk, R, lo, h):
    pts = np.argwhere(sk)
    n = len(pts)
    pairs = cKDTree(pts).query_pairs(1.8, output_type="ndarray")
    adj = [[] for _ in range(n)]
    for a, b in pairs.tolist():
        adj[a].append(b)
        adj[b].append(a)
    deg = np.fromiter((len(a) for a in adj), int, n)
    isj = deg >= 3
    node = -np.ones(n, int)
    jidx = np.flatnonzero(isj)
    remap = -np.ones(n, int)
    remap[jidx] = np.arange(len(jidx))
    m = isj[pairs[:, 0]] & isj[pairs[:, 1]]
    g = coo_matrix((np.ones(int(m.sum()), bool), (remap[pairs[m, 0]], remap[pairs[m, 1]])), shape=(len(jidx),) * 2)
    nc, lab = connected_components(g, directed=False)
    node[jidx] = lab
    ends = np.flatnonzero(deg == 1)
    node[ends] = nc + np.arange(len(ends))
    nn = nc + len(ends)
    sel = node >= 0
    npos = np.zeros((nn, 3))
    cnt = np.zeros(nn)
    np.add.at(npos, node[sel], pts[sel])
    np.add.at(cnt, node[sel], 1)
    npos /= cnt[:, None]
    rad = R[pts[:, 0], pts[:, 1], pts[:, 2]]
    edges, seen, direct = {}, np.zeros(n, bool), set()

    def add(a, b, path):
        Pm = lo + pts[path].astype(float) * h
        Pm[0], Pm[-1] = lo + npos[a] * h, lo + npos[b] * h
        edges[len(edges)] = {"a": int(a), "b": int(b), "P": Pm, "r": rad[path].astype(float)}

    for v in np.flatnonzero(sel).tolist():
        for w in adj[v]:
            if node[w] >= 0:
                if node[w] != node[v]:
                    key = (min(node[v], node[w]), max(node[v], node[w]))
                    if key not in direct:
                        direct.add(key)
                        add(node[v], node[w], [v, w])
                continue
            if seen[w]:
                continue
            path, prev, cur = [v, w], v, w
            while node[cur] < 0:
                seen[cur] = True
                nx = [x for x in adj[cur] if x != prev]
                if not nx:
                    break
                prev, cur = cur, nx[0]
                path.append(cur)
            if node[cur] >= 0 and node[cur] != node[v]:
                add(node[v], node[cur], path)
    return edges


def plen(P):
    return float(np.linalg.norm(np.diff(P, axis=0), axis=1).sum())


def simplify(edges, fac=1.15, extra=2.0):
    """remove skeleton spurs (leaf edges that never leave the parent lumen) and merge degree-2 nodes."""
    while True:
        deg = {}
        for e in edges.values():
            deg[e["a"]] = deg.get(e["a"], 0) + 1
            deg[e["b"]] = deg.get(e["b"], 0) + 1
        spurs = []
        for k, e in edges.items():
            for end, jr in ((e["a"], e["r"][-1]), (e["b"], e["r"][0])):
                other = e["b"] if end == e["a"] else e["a"]
                if deg[end] == 1 and deg[other] >= 3 and plen(e["P"]) < fac * jr + extra:
                    spurs.append((plen(e["P"]), k))
        if spurs:
            del edges[min(spurs)[1]]
            continue
        inc = {}
        for k, e in edges.items():
            inc.setdefault(e["a"], []).append(k)
            inc.setdefault(e["b"], []).append(k)
        two = [nd for nd, ks in inc.items() if len(ks) == 2 and ks[0] != ks[1]]
        if not two:
            return edges
        nd = two[0]
        k1, k2 = inc[nd]
        e1, e2 = edges.pop(k1), edges.pop(k2)
        if e1["b"] != nd:
            e1 = {"a": e1["b"], "b": e1["a"], "P": e1["P"][::-1], "r": e1["r"][::-1]}
        if e2["a"] != nd:
            e2 = {"a": e2["b"], "b": e2["a"], "P": e2["P"][::-1], "r": e2["r"][::-1]}
        edges[k1] = {"a": e1["a"], "b": e2["b"], "P": np.concatenate([e1["P"], e2["P"][1:]]),
                     "r": np.concatenate([e1["r"], e2["r"][1:]])}


def root_tree(edges):
    """orient every edge away from the tracheal inlet; returns (branches dict, root id, loops removed)."""
    inc = {}
    for k, e in edges.items():
        inc.setdefault(e["a"], []).append(k)
        inc.setdefault(e["b"], []).append(k)
    leaf = [k for k, e in edges.items() if len(inc[e["a"]]) == 1 or len(inc[e["b"]]) == 1]
    score = lambda k: np.median(edges[k]["r"]) * min(plen(edges[k]["P"]), 60.0)
    k0 = max(leaf, key=score)
    e0 = edges[k0]
    start = e0["a"] if len(inc[e0["a"]]) == 1 else e0["b"]
    Br, seen_n, seen_e, loops = {}, {start}, set(), 0
    queue = [(start, None)]
    while queue:
        nd, par = queue.pop(0)
        for k in inc[nd]:
            if k in seen_e:
                continue
            seen_e.add(k)
            e = edges[k]
            other = e["b"] if e["a"] == nd else e["a"]
            if other in seen_n:
                loops += 1
                continue
            seen_n.add(other)
            P, r = (e["P"], e["r"]) if e["a"] == nd else (e["P"][::-1], e["r"][::-1])
            Br[k] = {"parent": par, "children": [], "P": P, "r": r, "end": other}
            if par is not None:
                Br[par]["children"].append(k)
            queue.append((other, k))
    return Br, k0, loops


def smooth_line(P, sig):
    if len(P) < 5:
        return P
    Q = ndi.gaussian_filter1d(P, sig, axis=0, mode="nearest")
    Q[0], Q[-1] = P[0], P[-1]
    return Q


def subtree_len(Br, k):
    return plen(Br[k]["P"]) + sum(subtree_len(Br, c) for c in Br[k]["children"])


def mid_r(b):
    n = len(b["r"])
    return float(np.median(b["r"][n // 5: max(n // 5 + 1, n - n // 5)]))


def follow(Br, k, rmin, lmin):
    """walk down from branch k through minor side twigs until a major bifurcation; returns (chain, majors)."""
    chain = [k]
    while True:
        ch = [c for c in Br[chain[-1]]["children"] if mid_r(Br[c]) >= rmin and subtree_len(Br, c) >= lmin]
        if len(ch) >= 2 or not ch:
            return chain, ch
        chain.append(ch[0])


def anatomy(Br, root):
    rt = mid_r(Br[root])
    tr_chain, mains = follow(Br, root, 0.35 * rt, 40.0)
    if len(mains) < 2:
        raise ValueError("no carina found (the tree never splits into two large bronchi)")
    mains = sorted(mains, key=lambda c: -mid_r(Br[c]))[:2]
    info = []
    for mb in mains:
        chain, ch = follow(Br, mb, 0.30 * mid_r(Br[mb]), 15.0)
        info.append({"first": mb, "chain": chain, "len": sum(plen(Br[c]["P"]) for c in chain), "next": ch})
    info.sort(key=lambda d: d["len"])
    return {"trachea": tr_chain, "right": info[0], "left": info[1], "trachea_r": rt}


def frame_from(Br, an):
    car = Br[an["trachea"][-1]]["P"][-1]
    Pt = np.concatenate([Br[c]["P"] for c in an["trachea"]])
    seg = Pt[np.linalg.norm(Pt - car, axis=1) < 60.0]
    z = unit(seg[0] - seg[-1])
    pr = Br[an["right"]["chain"][0]]["P"]
    pl = Br[an["left"]["chain"][0]]["P"]
    at = lambda P: P[min(len(P) - 1, int(np.searchsorted(np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1)), 12.0)))]
    x0 = at(pr) - at(pl)
    x = unit(x0 - (x0 @ z) * z)
    y = np.cross(z, x)
    Rm = np.stack([x, y, z])
    snapped = None
    ax = np.abs(Rm).argmax(1)                      # scanner-derived meshes are already aligned to patient axes
    if len(set(ax.tolist())) == 3 and (np.abs(Rm)[np.arange(3), ax] > 0.85).all():
        Q = np.zeros((3, 3))
        Q[np.arange(3), ax] = np.sign(Rm[np.arange(3), ax])
        if np.linalg.det(Q) > 0:
            names = ["right", "anterior", "superior"]
            snapped = {"XYZ"[ax[i]] + ("+" if Q[i, ax[i]] > 0 else "-"): names[i] for i in range(3)}
            Rm = Q
    M = np.eye(4)
    M[:3, :3] = Rm
    M[:3, 3] = -Rm @ car
    return M, snapped


def build_tree(D, lo, h, kd=None, kd_scale=1.0):
    from skimage.morphology import skeletonize
    lum = D < 0
    lab, n = ndi.label(lum)
    if n > 1:
        sz = np.bincount(lab.ravel())
        sz[0] = 0
        lum = lab == sz.argmax()
    sk = skeletonize(lum)
    edges = simplify(trace_graph(sk, -D, lo, h))
    Br, root, loops = root_tree(edges)
    for b in Br.values():
        b["P"] = smooth_line(b["P"], 1.2 / h)
        if kd is not None:                       # exact wall distance instead of the grid estimate
            b["r"] = kd.query(b["P"] / kd_scale, workers=2)[0] * kd_scale
    return Br, root, loops, int(n)


def measures(Br, an):
    ang = lambda a, b: float(np.degrees(np.arccos(np.clip(unit(a) @ unit(b), -1, 1))))
    tp = np.concatenate([Br[c]["P"] for c in an["trachea"]])
    car = tp[-1]
    seg = tp[np.linalg.norm(tp - car, axis=1) < 60.0]
    down = unit(seg[-1] - seg[0])
    out = {"trachea_len_in_file_mm": round(sum(plen(Br[c]["P"]) for c in an["trachea"]), 1),
           "trachea_diam_mm": round(2 * an["trachea_r"], 1)}
    for side in ("right", "left"):
        ch = an[side]["chain"]
        P = np.concatenate([Br[c]["P"] for c in ch])
        r = np.concatenate([Br[c]["r"] for c in ch])
        s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])
        core = (s > an["trachea_r"]) & (s < s[-1] - 0.5 * np.median(r))
        out[side + "_main_len_to_first_branch_mm"] = round(float(s[-1]), 1)
        out[side + "_main_diam_mm"] = round(2 * float(np.median(r[core])) if core.any() else 2 * float(np.median(r)), 1)
        i = min(len(P) - 1, int(np.searchsorted(s, min(25.0, s[-1]))))
        out[side + "_main_angle_from_trachea_deg"] = round(ang(P[i] - P[0], down), 1)
    out["tips"] = sum(1 for b in Br.values() if not b["children"])
    out["branches"] = len(Br)
    return out


def side_labels(Br, an, V):
    """0 trachea, 1 right tree, 2 left tree, per mesh vertex (nearest centreline point)."""
    pts, lab = [], []

    def walk(k, v):
        pts.append(Br[k]["P"])
        lab.append(np.full(len(Br[k]["P"]), v))
        for c in Br[k]["children"]:
            walk(c, v)
    for c in an["trachea"]:
        pts.append(Br[c]["P"])
        lab.append(np.zeros(len(Br[c]["P"]), int))
    walk(an["right"]["first"], 1)
    walk(an["left"]["first"], 2)
    P, L = np.concatenate(pts), np.concatenate(lab)
    return L[cKDTree(P).query(V, workers=2)[1]]


def ingest(path, out, h=0.5, label=None, member=None, render=True):
    os.makedirs(out, exist_ok=True)
    rep = {"file": os.path.basename(path), "bytes": os.path.getsize(path)}
    kind, payload, note = unpack(path, os.path.join(out, "unzipped"), member)
    rep.update(note, format=kind)
    if kind == "stl":
        V, F = read_stl(payload)
    elif kind == "x3d":
        V, F = read_x3d(payload)
    else:
        arr, A, _ = read_nifti(payload)
        V, F, rep["nifti"] = mask_to_mesh(arr, A, label)
    del payload
    st, comp = mesh_stats(V, F)
    if st["signed_volume"] < 0:
        F = F[:, ::-1].copy()
        st["signed_volume"] *= -1
        st["flipped_winding"] = True
    rep["mesh_in_file"] = st
    tick("read %s: %d triangles, %d shell(s), %d open edges" % (kind, len(F), st["components"], st["boundary_edges"]))

    # pass 1 (coarse, file frame): units, tree, orientation
    ext = float(np.ptp(V, axis=0).max())
    h1 = ext / 260.0
    D1, lo1, _, kd1 = mesh_to_sdf(V, F, h1, band=2.5 * h1)
    d_tr = 2.0 * float(-D1.min())
    scale = next((s for s in (1.0, 10.0, 25.4, 1000.0) if 9.0 <= d_tr * s <= 30.0), None)
    if kind == "nifti":
        scale = 1.0
    if scale is None:
        raise ValueError("cannot tell the units: largest airway width is %.4g file units" % d_tr)
    rep["units"] = {1.0: "mm", 10.0: "cm", 25.4: "inch", 1000.0: "m"}[scale]
    Br1, root1, _, _ = build_tree(D1 * scale, lo1 * scale, h1 * scale, kd1, scale)
    an1 = anatomy(Br1, root1)
    M, snapped = frame_from(Br1, an1)
    rep["frame"] = {"kept_file_axes": snapped} if snapped else {"from": "trachea axis and main bronchi"}
    del D1, kd1
    tick("pass 1: units %s, carina found, frame set" % rep["units"])

    # pass 2 (working frame, fine grid)
    Vc = (V * scale) @ M[:3, :3].T + M[:3, 3]
    D, lo, chk, kd = mesh_to_sdf(Vc, F, h, vol_ref=st["signed_volume"] * scale ** 3)
    rep["field"] = chk
    Br, root, loops, ncomp = build_tree(D, lo, h, kd)
    an = anatomy(Br, root)
    car = Br[an["trachea"][-1]]["P"][-1]
    rep["carina_offset_after_pass2_mm"] = np.round(car, 2).tolist()
    rep["lumen_islands_ignored"] = ncomp - 1
    rep["skeleton_loops_removed"] = loops
    rep["measures"] = measures(Br, an)
    rep["file_to_working_frame"] = {"scale": scale, "matrix": np.round(M, 6).tolist(),
                                    "note": "assumes the file is not mirrored; right = side whose main bronchus branches first"}
    tick("pass 2: %s" % json.dumps(rep["measures"]))

    np.savez_compressed(os.path.join(out, "lumen_field.npz"), D=D.astype(np.float32), lo=lo, h=h)
    tree = {str(k): {"parent": b["parent"], "children": b["children"], "P": np.round(b["P"], 3).tolist(),
                     "r": np.round(b["r"], 3).tolist()} for k, b in Br.items()}
    json.dump({"root": int(root), "trachea": an["trachea"], "right_main": an["right"]["chain"],
               "left_main": an["left"]["chain"], "branches": tree}, open(os.path.join(out, "tree.json"), "w"))
    json.dump(rep, open(os.path.join(out, "ingest_report.json"), "w"), indent=1,
              default=lambda o: o.item() if hasattr(o, "item") else str(o))

    if render:
        sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
        import render_anatomy as ra
        from PIL import Image
        L = side_labels(Br, an, Vc)
        rgb = np.array([(222, 196, 178), (224, 150, 120), (140, 170, 214)], np.uint8)[L]
        for nm, az in (("anterior", 0.0), ("posterior", 180.0), ("right_oblique", 55.0)):
            img, _ = ra.render(Vc.astype(np.float32), F.astype(np.int32), rgb, ra.view_basis(az, 8.0), s=4.0)
            Image.fromarray(img).save(os.path.join(out, "first_look_%s.png" % nm))
        tick("renders written")
    return rep


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("file")
    ap.add_argument("--out", required=True)
    ap.add_argument("--h", type=float, default=0.5)
    ap.add_argument("--label", type=int, default=None)
    ap.add_argument("--member", default=None)
    ap.add_argument("--no-render", action="store_true")
    a = ap.parse_args()
    r = ingest(a.file, a.out, a.h, a.label, a.member, not a.no_render)
    print(json.dumps({k: r[k] for k in ("format", "units", "field", "measures")}, indent=1))
