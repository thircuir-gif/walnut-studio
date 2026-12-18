#!/usr/bin/env python3
"""Walnut maze - production build.

Rebuilds a walnut designed in the Walnut maze generator (web tool) at full resolution,
makes it mold-safe for its 4- or 6-piece plaster mold with the complete checks, and writes:
  <name>_SMOOTH.stl            smooth print master (mm, Z up, resting on Z=0)
  <name>_mold_pieces.obj/.mtl  colour-coded mold pieces (one group per piece)
  piece_*.stl                  one surface patch per mold piece
  <name>_parting_lines.obj     parting lines as line segments
  <name>_mold_guide.png        each piece seen along its pull + key numbers
  <name>_preview.png           porcelain preview

Usage:   python walnut_maze_production.py walnut_maze_design.json [--out folder] [--res 200]
Needs:   pip install numpy scipy trimesh rtree pillow
Time:    about 10-15 minutes; memory about 3-4 GB.
"""
import argparse, json, os, sys, time, gc
import numpy as np
import trimesh
from scipy import sparse
from scipy.spatial import cKDTree

T0 = time.time()
def log(*a):
    print(f"[{time.time()-T0:6.0f}s]", *a, flush=True)

# ------------------------------------------------------------------ input
ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument('design'); ap.add_argument('--out'); ap.add_argument('--res', type=int, default=200)
ap.add_argument('--no-subdivide', action='store_true', help='skip the smoothing subdivision (faster, coarser STL)')
args = ap.parse_args()
D = json.load(open(args.design))
assert D.get('format') == 'walnut-maze-design', 'not a walnut maze design file'
P = D['params']; R0 = D['R0']; TARGET = D['target']; S = 1 - P['shrink'] / 100
name = f"walnut_maze_seed{P['seed']}_{P['style']}_{P['parts']}pc_{int(P['fired'])}mm"
OUT = args.out or name
os.makedirs(OUT, exist_ok=True)
PULL = np.array(D['pulls'], float); NP = len(PULL)
SIN_D = np.sin(np.radians(P.get('draft', 3.0)))
log(f"design: seed {P['seed']}, {P['style']}, {P['parts']} pieces, {P['fired']} mm fired at {P['shrink']}% -> master {TARGET:.1f} mm")

# ------------------------------------------------------------------ cube-sphere (dense rows + exact crest row at the rim)
N = args.res
axes6 = np.array([[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]], float)
a_uni = np.tan(np.linspace(-1, 1, N + 1) * np.pi / 4)
rim_half = D['rim']['half']
dz_t = max(0.02, (rim_half + 0.9) / R0 * 1.45)                       # dense rows cover just the rim and its foot
dense = np.linspace(-dz_t, dz_t, 2 * int(round(dz_t / 0.0035)) + 1)  # odd count -> includes 0; ~0.1 mm rows
a_side = np.unique(np.round(np.concatenate([a_uni[np.abs(a_uni) > dz_t], dense]), 12))
verts, faces = [], []
for k, d in enumerate(axes6):
    if abs(d[2]) < 0.5:
        t1 = np.array([0, 0, -1.]); t2 = np.array([-d[1], d[0], 0.]); ua, va = a_side, a_uni
    else:
        t1 = np.array([1, 0, 0.]); t2 = np.array([0, d[2], 0.]); ua, va = a_uni, a_uni
    U, Vv = np.meshgrid(ua, va, indexing='ij')
    Pt = d + U[..., None] * t1 + Vv[..., None] * t2
    Pt /= np.linalg.norm(Pt, axis=-1, keepdims=True)
    base = sum(len(v) for v in verts); verts.append(Pt.reshape(-1, 3))
    idx = np.arange(len(ua) * len(va)).reshape(len(ua), len(va)) + base
    q = np.stack([idx[:-1, :-1], idx[1:, :-1], idx[1:, 1:], idx[:-1, 1:]], -1).reshape(-1, 4)
    faces.append(np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]))
m = trimesh.Trimesh(np.concatenate(verts), np.concatenate(faces), process=False)
m.merge_vertices(digits_vertex=9); m.fix_normals()
W = m.vertices / np.linalg.norm(m.vertices, axis=1, keepdims=True)
F = m.faces; nv = len(W); x, y, z = W.T
log(f"surface mesh: {len(F):,} triangles")

# ------------------------------------------------------------------ body (from the design grid) + shoulders
B = D['body']; G = np.array(B['r'], float).reshape(B['nlat'], B['nlon'])
lat = np.degrees(np.arcsin(np.clip(z, -1, 1))); lon = np.degrees(np.arctan2(y, x))
fi = (lat - B['lat0']) / B['step']; fj = (lon - B['lon0']) / B['step']
i0 = np.clip(np.floor(fi).astype(int), 0, B['nlat'] - 2); ti = np.clip(fi - i0, 0, 1)
j0 = np.floor(fj).astype(int) % B['nlon']; j1 = (j0 + 1) % B['nlon']; tj = fj - np.floor(fj)
body = (G[i0, j0] * (1 - ti) * (1 - tj) + G[i0, j1] * (1 - ti) * tj + G[i0 + 1, j0] * ti * (1 - tj) + G[i0 + 1, j1] * ti * tj)
roof = D.get('roof', [0, 0])
if roof[1]:
    an = y * y / (x * x + y * y + 1e-9); az = np.abs(z)
    body += -R0 * (roof[0] + roof[1] * an) * az * np.clip(1 - az / 0.8, 0, None)

# ------------------------------------------------------------------ rim profile (same formula as the web tool)
zmm = np.arcsin(np.clip(z, -1, 1)) * R0
def rim_profile(W2, H, crease):
    n = 2401; du = 12 / (n - 1); u = np.abs((np.arange(2 * n - 1) - (n - 1)) * du)
    base = H * np.sqrt(np.clip(1 - (u / W2) ** 2, 0, None)) if W2 > 0 else np.zeros_like(u)
    sig = 0.2 / du; kr = int(np.ceil(sig * 4)); ker = np.exp(-0.5 * (np.arange(-kr, kr + 1) / sig) ** 2); ker /= ker.sum()
    prof = np.convolve(base, ker, mode='same')[n - 1:]
    if crease: prof = prof - 0.16 * np.minimum(np.arange(n) * du, 1.2)
    prof -= prof[-1]
    return np.arange(n) * du, prof
us, prof = rim_profile(rim_half, D['rim']['height'], D['rim']['crease'])
band = np.interp(np.abs(zmm), us, prof)

# ------------------------------------------------------------------ grooves: distance to the maze centrelines, disc-blurred
g = D['groove']; CD, PR = g['CD'], g['PR']
pts = np.array(g['points'], float).reshape(-1, 3); wid = np.array(g['widths'], float)
tree = cKDTree(pts)
ref = np.where(np.abs(W[:, 2:3]) < 0.9, np.array([[0, 0, 1.]]), np.array([[1., 0, 0]]))
T1 = np.cross(W, ref); T1 /= np.linalg.norm(T1, axis=1, keepdims=True); T2 = np.cross(W, T1)
groove = np.zeros(nv); wsum = 0
for ang, rad, wt in [(0, 0, 2.0)] + [(k * np.pi / 4, 1.0, 1.0) for k in range(8)]:
    Wv = W + (0.22 / R0) * rad * (np.cos(ang) * T1 + np.sin(ang) * T2); Wv /= np.linalg.norm(Wv, axis=1, keepdims=True)
    dq, iq = tree.query(Wv, k=1, workers=-1)
    dmm = dq * R0 / (PR * wid[iq])
    groove += wt * (-CD * 0.5 * (1 + np.cos(np.pi * np.clip(dmm, 0, 1)))); wsum += wt
groove /= wsum
if P['rim']:
    gk = np.clip((np.abs(zmm) - rim_half) / 0.35, 0, 1); groove *= gk * gk * (3 - 2 * gk)
log("geometry fields ready")

# ------------------------------------------------------------------ mold-safe softening
e = m.edges_unique
A = sparse.coo_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), shape=(nv, nv)).tocsr()
deg = np.asarray(A.sum(1)).ravel()
def vsmooth(v, it):
    for _ in range(it): v = 0.5 * v + 0.5 * (A @ v) / deg
    return v
fadj = m.face_adjacency
FA = sparse.coo_matrix((np.ones(len(fadj) * 2), (np.r_[fadj[:, 0], fadj[:, 1]], np.r_[fadj[:, 1], fadj[:, 0]])), shape=(len(F),) * 2).tocsr()
fdeg = np.asarray(FA.sum(1)).ravel()

def islands_to_majority(lab, fset=None):
    """keep the largest connected region of each piece; return faces that moved"""
    moved = []
    for k in range(NP):
        sel = np.where(lab == k)[0]
        if not len(sel): continue
        sub = fadj[(lab[fadj[:, 0]] == k) & (lab[fadj[:, 1]] == k)]
        comps = sorted(trimesh.graph.connected_components(sub, nodes=sel, min_len=1), key=len, reverse=True)
        for cc in comps[1:]:
            nb = FA[cc].indices; nb = nb[lab[nb] != k]
            if len(nb): lab[cc] = np.bincount(lab[nb], minlength=NP).argmax(); moved.extend(cc)
    return np.array(moved, int)

scale = np.ones(nv); lab_frozen = None; it_final = False
for it in range(160):
    r = body + band + scale * groove
    V = W * r[:, None]; tri = V[F]
    n = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]); n /= np.linalg.norm(n, axis=1, keepdims=True)
    c = tri.mean(1); c /= np.linalg.norm(c, axis=1, keepdims=True)
    if it <= 25 or lab_frozen is None:
        Sc = 0.6 * (n @ PULL.T) + 3.0 * (c @ PULL.T)
        for _ in range(120): Sc = 0.5 * Sc + 0.5 * (FA @ Sc) / fdeg[:, None]
        lab = Sc.argmax(1)
        for _ in range(4):
            oh = np.eye(NP)[lab]
            for __ in range(3): oh = 0.5 * oh + 0.5 * (FA @ oh) / fdeg[:, None]
            lab = oh.argmax(1)
        lab_frozen = lab.copy()
    else:
        lab = lab_frozen.copy()
    ND = n @ PULL.T
    for _ in range(60):   # a face that can't release joins a neighbouring piece it faces
        dot = ND[np.arange(len(F)), lab]; bf = np.where(dot < SIN_D + 0.01)[0]
        if not len(bf): break
        ch = 0
        for f in bf:
            nb = FA.indices[FA.indptr[f]:FA.indptr[f + 1]]; cand = np.unique(lab[nb]); cand = cand[ND[f, cand] >= SIN_D + 0.01]
            if len(cand): lab[f] = cand[ND[f, cand].argmax()]; ch += 1
        if not ch: break
    islands_to_majority(lab)
    dot = ND[np.arange(len(F)), lab]; bad = dot < SIN_D + 0.01
    n_occ = 0
    if not bad.any() or it % 3 == 0:   # undercut test near the parting lines (all faces in the final pass)
        edge = np.zeros(len(F)); dl = lab[fadj[:, 0]] != lab[fadj[:, 1]]; edge[fadj[dl].ravel()] = 1
        for _ in range(25): edge = np.maximum(edge, (FA @ edge > 0))
        cand = np.where(edge > 0)[0]
        tm = trimesh.Trimesh(V, F, process=False)
        o = c[cand] * 0 + tri.mean(1)[cand] + PULL[lab[cand]] * 0.03
        hit = np.concatenate([tm.ray.intersects_any(o[i:i + 60000], PULL[lab[cand[i:i + 60000]]]) for i in range(0, len(cand), 60000)]) if len(cand) else np.zeros(0, bool)
        bad[cand[hit]] = True; n_occ = int(hit.sum()); del tm; gc.collect()
    if it % 5 == 0 or not bad.any():
        log(f"softening round {it}: {int(bad.sum())} faces to fix ({n_occ} shadowed), min draft {np.degrees(np.arcsin(np.clip(dot.min(), -1, 1))):.2f} deg")
    if not bad.any():
        if it_final: break
        it_final = True; continue
    it_final = False
    bv = np.zeros(nv); bv[np.unique(F[bad])] = 1
    bv = vsmooth(bv, 8); bv = np.clip(bv / max(bv.max(), 1e-9) * 4, 0, 1)
    scale *= 1 - (0.25 if it < 60 else 0.4) * bv
    scale = np.minimum(scale, vsmooth(scale, 4))
else:
    log("WARNING: softening did not fully converge - check the verification below")
kept = float((scale * -groove).sum() / max((-groove).sum(), 1e-9))
log(f"groove depth kept: {kept*100:.0f}%")

# ------------------------------------------------------------------ scale, smooth, relabel
k = TARGET / np.ptp(V, axis=0).max()
coarse = trimesh.Trimesh(V * k, F, process=False); coarse.fix_normals()
lab_c = lab.copy()
if args.no_subdivide:
    smooth, lab_s = coarse, lab_c.copy()
else:
    v2, f2 = trimesh.remesh.subdivide_loop(coarse.vertices, coarse.faces, iterations=1)
    smooth = trimesh.Trimesh(v2, f2, process=False); smooth.fix_normals()
    _, pi = cKDTree(coarse.triangles_center).query(smooth.triangles_center, workers=-1); lab_s = lab_c[pi]
    fa2 = smooth.face_adjacency
    FA2 = sparse.coo_matrix((np.ones(len(fa2) * 2), (np.r_[fa2[:, 0], fa2[:, 1]], np.r_[fa2[:, 1], fa2[:, 0]])), shape=(len(smooth.faces),) * 2).tocsr()
    ND2 = smooth.face_normals @ PULL.T; lim = np.sin(np.radians(P.get('draft', 3.0)))
    for _ in range(10):
        dd = ND2[np.arange(len(lab_s)), lab_s]; bf = np.where(dd < lim)[0]
        if not len(bf): break
        for f in bf:
            nb = FA2.indices[FA2.indptr[f]:FA2.indptr[f + 1]]; cand = np.unique(lab_s[nb]); cand = cand[ND2[f, cand] >= lim]
            if len(cand): lab_s[f] = cand[ND2[f, cand].argmax()]
    for kk in range(NP):
        sel = np.where(lab_s == kk)[0]
        if not len(sel): continue
        sub = fa2[(lab_s[fa2[:, 0]] == kk) & (lab_s[fa2[:, 1]] == kk)]
        for cc in sorted(trimesh.graph.connected_components(sub, nodes=sel, min_len=1), key=len, reverse=True)[1:]:
            nb = FA2[cc].indices; nb = nb[lab_s[nb] != kk]; lab_s[cc] = np.bincount(lab_s[nb], minlength=NP).argmax()
off = np.array([*smooth.bounds.mean(0)[:2], smooth.bounds[0][2]])
smooth.vertices = smooth.vertices - off; coarse.vertices = coarse.vertices - off
log(f"master {np.round(smooth.extents, 1)} mm -> fired about {np.round(smooth.extents * S, 1)} mm; {len(smooth.faces):,} triangles")

# ------------------------------------------------------------------ verification
NAMES = {6: ['A_pull_plusX', 'B_pull_minusX', 'C_pull_plusY', 'D_pull_minusY', 'E_pull_up_top', 'F_pull_down_bottom'],
         4: ['A_top_half_pull_up', 'B_bottom_half_pull_down', 'C_side_pull_plusX', 'D_side_pull_minusX']}[NP]
dd = np.einsum('ij,ij->i', smooth.face_normals, PULL[lab_s]); min_draft = float(np.degrees(np.arcsin(np.clip(dd.min(), -1, 1))))
fa2 = smooth.face_adjacency; pieces_ok = True
for kk in range(NP):
    sel = np.where(lab_s == kk)[0]; sub = fa2[(lab_s[fa2[:, 0]] == kk) & (lab_s[fa2[:, 1]] == kk)]
    ncc = len(trimesh.graph.connected_components(sub, nodes=sel, min_len=1)) if len(sel) else 0
    pieces_ok &= ncc == 1
rng = np.random.default_rng(0); sidx = rng.choice(len(smooth.faces), min(200000, len(smooth.faces)), replace=False)
cs = smooth.triangles_center[sidx]; ds = PULL[lab_s[sidx]]; orig = cs + ds * 80
blocked = 0
for i in range(0, len(sidx), 40000):
    locs, ri, _ = smooth.ray.intersects_location(orig[i:i + 40000], -ds[i:i + 40000], multiple_hits=False)
    dist = np.einsum('ij,ij->i', locs - orig[i:i + 40000][ri], -ds[i:i + 40000][ri])
    blocked += int((dist < 80 - 1e-3).sum())
log(f"verify: min draft {min_draft:.2f} deg | each piece one region: {pieces_ok} | rays blocked {blocked} of {len(sidx):,}")

# ------------------------------------------------------------------ exports
smooth.export(os.path.join(OUT, name + '_SMOOTH.stl'))
Vc, Fc = coarse.vertices, coarse.faces
cols = [(214,120,96),(110,160,210),(130,190,120),(220,190,90),(170,130,200),(90,190,190)]
with open(os.path.join(OUT, name + '_mold_pieces.mtl'), 'w') as f:
    for nm, cc in zip(NAMES, cols): f.write(f'newmtl {nm}\nKd {cc[0]/255:.3f} {cc[1]/255:.3f} {cc[2]/255:.3f}\nKa 0 0 0\nKs 0 0 0\nd 1\nillum 1\n\n')
with open(os.path.join(OUT, name + '_mold_pieces.obj'), 'w') as f:
    f.write(f"# Walnut maze master, mm, Z up, resting on Z=0. {P['parts']} plaster pieces, one group each, named by pull direction.\nmtllib {name}_mold_pieces.mtl\n")
    f.write(''.join(f'v {a:.4f} {b:.4f} {cc:.4f}\n' for a, b, cc in Vc))
    for kk, nm in enumerate(NAMES):
        f.write(f'g {nm}\nusemtl {nm}\n' + ''.join(f'f {a+1} {b+1} {cc+1}\n' for a, b, cc in Fc[lab_c == kk]))
for kk, nm in enumerate(NAMES):
    sub = trimesh.Trimesh(Vc, Fc[lab_c == kk], process=False); sub.remove_unreferenced_vertices()
    sub.export(os.path.join(OUT, f'piece_{nm}.stl'))
fa = coarse.face_adjacency; ed = coarse.face_adjacency_edges; pe = ed[lab_c[fa[:, 0]] != lab_c[fa[:, 1]]]
used = np.unique(pe); ix = {v: i + 1 for i, v in enumerate(used)}
with open(os.path.join(OUT, name + '_parting_lines.obj'), 'w') as f:
    f.write('# Parting lines between mold pieces, same coordinates as the master\n')
    f.write(''.join(f'v {Vc[v,0]:.4f} {Vc[v,1]:.4f} {Vc[v,2]:.4f}\n' for v in used)); f.write(''.join(f'l {ix[a]} {ix[b]}\n' for a, b in pe))

# ------------------------------------------------------------------ guide sheet (software renderer)
from PIL import Image, ImageDraw, ImageFont
pal = np.array(cols + [(219, 219, 214)]) / 255
Vr = Vc - coarse.bounds.mean(0); VN = coarse.vertex_normals
def render(R, size, color=None):
    Pq = Vr @ R.T; Nq = VN @ R.T; s = size * 0.44 / np.abs(Pq[:, :2]).max()
    px = Pq[:, 0] * s + size / 2; py = -Pq[:, 1] * s + size / 2; pz = Pq[:, 2]
    Tt = Fc; xx = px[Tt]; yy = py[Tt]; zz0 = pz[Tt]
    front = ((xx[:, 1] - xx[:, 0]) * (yy[:, 2] - yy[:, 0]) - (xx[:, 2] - xx[:, 0]) * (yy[:, 1] - yy[:, 0])) < 0
    fidx = np.where(front)[0]; xx, yy, zz0 = xx[front], yy[front], zz0[front]
    zb = np.full(size * size, -1e9); fid = np.full(size * size, -1); bw = np.zeros((size * size, 3))
    x0 = np.floor(xx.min(1)).astype(int); y0 = np.floor(yy.min(1)).astype(int)
    K = int(np.ceil(max((xx.max(1) - x0).max(), (yy.max(1) - y0).max()))) + 1
    dd_ = (yy[:, 1] - yy[:, 2]) * (xx[:, 0] - xx[:, 2]) + (xx[:, 2] - xx[:, 1]) * (yy[:, 0] - yy[:, 2])
    for i in range(K):
        for j in range(K):
            cx = x0 + i + 0.5; cy = y0 + j + 0.5
            a = ((yy[:, 1] - yy[:, 2]) * (cx - xx[:, 2]) + (xx[:, 2] - xx[:, 1]) * (cy - yy[:, 2])) / dd_
            b = ((yy[:, 2] - yy[:, 0]) * (cx - xx[:, 2]) + (xx[:, 0] - xx[:, 2]) * (cy - yy[:, 2])) / dd_
            cc = 1 - a - b; ok = (a >= -1e-6) & (b >= -1e-6) & (cc >= -1e-6) & (cx >= 0) & (cx < size) & (cy >= 0) & (cy < size)
            idx = cy[ok].astype(int) * size + cx[ok].astype(int); zz = a[ok] * zz0[ok, 0] + b[ok] * zz0[ok, 1] + cc[ok] * zz0[ok, 2]
            o = np.argsort(zz); idx = idx[o]; zz = zz[o]; upd = zz > zb[idx]
            zb[idx[upd]] = zz[upd]; fid[idx[upd]] = np.where(ok)[0][o][upd]
            bw[idx[upd]] = np.stack([a[ok][o][upd], b[ok][o][upd], cc[ok][o][upd]], 1)
    img = np.ones((size * size, 3)) * np.array([0.95, 0.95, 0.94]); hit = fid >= 0; f = fid[hit]; tt = Tt[fidx[f]]
    nn = (Nq[tt] * bw[hit][:, :, None]).sum(1); nn /= np.linalg.norm(nn, axis=1, keepdims=True)
    L1 = np.array([-0.5, 0.6, 0.65]); L1 /= np.linalg.norm(L1); L2 = np.array([0.7, 0.1, 0.5]); L2 /= np.linalg.norm(L2)
    diff = 0.62 * np.clip(nn @ L1, 0, 1) + 0.22 * np.clip(nn @ L2, 0, 1) + 0.22
    base = np.array([0.95, 0.94, 0.91])[None] if color is None else pal[color[fidx[f]]] * 1.1
    img[hit] = np.clip(base * diff[:, None], 0, 1)
    return Image.fromarray((img.reshape(size, size, 3) * 255).astype(np.uint8))
def view_R(d):
    d = np.asarray(d, float); R = trimesh.geometry.align_vectors(d, [0, 0, 1.])[:3, :3]
    if abs(d[2]) < 0.5:
        up = R @ np.array([0, 0, 1.]); a = np.arctan2(up[0], up[1]); R = trimesh.transformations.rotation_matrix(a, [0, 0, 1])[:3, :3] @ R
    return R
def font(sz):
    for p in ['/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', '/Library/Fonts/Arial.ttf', '/System/Library/Fonts/Supplemental/Arial.ttf', 'C:/Windows/Fonts/arial.ttf']:
        try: return ImageFont.truetype(p, sz)
        except Exception: pass
    return ImageFont.load_default()
Sz = 640; panels = []
labels_txt = {6: ['A  pull +X', 'B  pull -X', 'C  pull +Y', 'D  pull -Y', 'E  pull UP (top)', 'F  pull DOWN (bottom)'],
              4: ['A  top half, pull UP', 'B  bottom half, pull DOWN', 'C  side, pull +X', 'D  side, pull -X']}[NP]
for kk in range(NP):
    im = render(view_R(PULL[kk]), Sz, np.where(lab_c == kk, kk, 6)); ImageDraw.Draw(im).text((18, 14), labels_txt[kk], fill=(40, 40, 40), font=font(30)); panels.append(im)
R34 = trimesh.transformations.rotation_matrix(np.radians(-62), [1, 0, 0])[:3, :3] @ trimesh.transformations.rotation_matrix(np.radians(35), [0, 0, 1])[:3, :3]
fin = render(R34, Sz); ImageDraw.Draw(fin).text((18, 14), 'Finished form', fill=(40, 40, 40), font=font(30)); panels.append(fin)
notes = Image.new('RGB', (Sz, Sz), (246, 246, 243)); dr = ImageDraw.Draw(notes)
mk = D.get('marks', {}); az = lambda v: f"{np.degrees(np.arctan2(v[1], v[0])):.0f} deg"
lines = ['WALNUT MAZE', f"seed {P['seed']}, {P['style']}, {P['parts']}-part slip mold", '',
         f"Shrinkage {P['shrink']}%", f"Print {' x '.join(f'{v:.1f}' for v in smooth.extents)} mm",
         f"Fired ~{' x '.join(f'{v:.1f}' for v in smooth.extents * S)} mm",
         f"Min. draft {min_draft:.1f} deg, groove depth kept {kept*100:.0f}%", '']
if 'entry' in mk: lines += [f"Entry (top) at {az(mk['entry'])}", f"Tunnel under the rim at {az(mk['tunnel'])}", '  carve by hand at leather-hard', f"Exit (bottom) at {az(mk['exit'])}"]
else: lines += ['Two mazes, entry and exit of each at the rim']
lines += ['(angle from +X toward +Y)', '', 'Spare (pour hole): add in the mold.']
for i, l in enumerate(lines): dr.text((26, 26 + i * 36), l, fill=(30, 30, 30), font=font(30 if i == 0 else 22))
panels.append(notes)
cols_n = 4; rows = (len(panels) + cols_n - 1) // cols_n
sheet = Image.new('RGB', (Sz * cols_n, Sz * rows), (236, 236, 234))
for i, im in enumerate(panels): sheet.paste(im, ((i % cols_n) * Sz, (i // cols_n) * Sz))
sheet.save(os.path.join(OUT, name + '_mold_guide.png'))
prev = Image.new('RGB', (Sz * 3, Sz), (236, 236, 234))
for i, R in enumerate([view_R([0, -1, 0]), R34, view_R([0, 0, 1])]): prev.paste(render(R, Sz), (i * Sz, 0))
prev.save(os.path.join(OUT, name + '_preview.png'))
log(f"done -> {OUT}/")
