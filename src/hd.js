// HD build: the same pipeline as walnut_maze_production.py, run in the browser.
// Fine mold-safe mesh -> Loop subdivision -> per-face piece fix-up -> checks -> files.
const WMHD = (() => {
const tick = () => new Promise(r => setTimeout(r, 0));
const NAMES = {
  6: ['A_pull_plusX', 'B_pull_minusX', 'C_pull_plusY', 'D_pull_minusY', 'E_pull_up_top', 'F_pull_down_bottom'],
  4: ['A_top_half_pull_up', 'B_bottom_half_pull_down', 'C_side_pull_plusX', 'D_side_pull_minusX'] };
const LABELS = {
  6: ['A  pull +X', 'B  pull -X', 'C  pull +Y', 'D  pull -Y', 'E  pull UP (top)', 'F  pull DOWN (bottom)'],
  4: ['A  top half, pull UP', 'B  bottom half, pull DOWN', 'C  side, pull +X', 'D  side, pull -X'] };
const COLS = [[214,120,96],[110,160,210],[130,190,120],[220,190,90],[170,130,200],[90,190,190]];

// face adjacency (CSR) of a closed triangle mesh
function faceAdj(F, nv) {
  const nf = F.length / 3, emap = new Map(), ptr = new Uint32Array(nf + 1), nb = new Int32Array(nf * 3).fill(-1);
  for (let f = 0; f < nf; f++) for (let k = 0; k < 3; k++) {
    const a = F[f * 3 + k], b = F[f * 3 + (k + 1) % 3], key = a < b ? a * nv + b : b * nv + a, g = emap.get(key);
    if (g === undefined) emap.set(key, f * 3 + k); else { nb[f * 3 + k] = Math.floor(g / 3); nb[g] = f; emap.delete(key); }
  }
  return nb;   // nb[f*3+k] = face across edge k
}

// one level of Loop subdivision; child faces f*4..f*4+3 come from parent f
async function loop(P, F, prog) {
  const nv = P.length / 3, nf = F.length / 3;
  const emap = new Map(), E = [];               // edge -> new vertex id
  const opp = [];                                 // per edge: a,b,c,d
  const fe = new Uint32Array(nf * 3);
  for (let f = 0; f < nf; f++) {
    for (let k = 0; k < 3; k++) {
      const a = F[f * 3 + k], b = F[f * 3 + (k + 1) % 3], c = F[f * 3 + (k + 2) % 3], key = a < b ? a * nv + b : b * nv + a;
      let e = emap.get(key);
      if (e === undefined) { e = E.length / 2; emap.set(key, e); E.push(a, b); opp.push(c, -1); } else opp[e * 2 + 1] = c;
      fe[f * 3 + k] = e;
    }
    if (f % 100000 === 0) { prog(f / nf * 0.4); await tick(); }
  }
  emap.clear();
  const ne = E.length / 2, Q = new Float32Array((nv + ne) * 3);
  // vertex neighbour sums and valence
  const sum = new Float64Array(nv * 3), val = new Uint16Array(nv);
  for (let e = 0; e < ne; e++) { const a = E[e * 2], b = E[e * 2 + 1];
    for (let k = 0; k < 3; k++) { sum[a * 3 + k] += P[b * 3 + k]; sum[b * 3 + k] += P[a * 3 + k]; } val[a]++; val[b]++; }
  for (let v = 0; v < nv; v++) { const n = val[v], be = n === 3 ? 3 / 16 : 3 / (8 * n);
    for (let k = 0; k < 3; k++) Q[v * 3 + k] = (1 - n * be) * P[v * 3 + k] + be * sum[v * 3 + k]; }
  for (let e = 0; e < ne; e++) { const a = E[e * 2], b = E[e * 2 + 1], c = opp[e * 2], d = opp[e * 2 + 1];
    for (let k = 0; k < 3; k++) Q[(nv + e) * 3 + k] = d < 0 ? 0.5 * (P[a * 3 + k] + P[b * 3 + k]) : 0.375 * (P[a * 3 + k] + P[b * 3 + k]) + 0.125 * (P[c * 3 + k] + P[d * 3 + k]); }
  prog(0.6); await tick();
  const G = new Uint32Array(nf * 12);
  for (let f = 0; f < nf; f++) {
    const a = F[f * 3], b = F[f * 3 + 1], c = F[f * 3 + 2], ab = nv + fe[f * 3], bc = nv + fe[f * 3 + 1], ca = nv + fe[f * 3 + 2], o = f * 12;
    G[o] = a; G[o + 1] = ab; G[o + 2] = ca; G[o + 3] = b; G[o + 4] = bc; G[o + 5] = ab;
    G[o + 6] = c; G[o + 7] = ca; G[o + 8] = bc; G[o + 9] = ab; G[o + 10] = bc; G[o + 11] = ca;
  }
  return { P: Q, F: G };
}

function faceNormals(P, F) {
  const nf = F.length / 3, N = new Float32Array(nf * 3);
  for (let f = 0; f < nf; f++) {
    const a = F[f * 3] * 3, b = F[f * 3 + 1] * 3, c = F[f * 3 + 2] * 3;
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z) || 1;
    N[f * 3] = x / l; N[f * 3 + 1] = y / l; N[f * 3 + 2] = z / l;
  }
  return N;
}

// keep the biggest connected region of each piece; strays join the neighbouring piece they touch most
function mergeIslands(lab, nb, NP) {
  const nf = lab.length, comp = new Int32Array(nf).fill(-1), size = [], cl = []; let nc = 0; const st = [];
  for (let f = 0; f < nf; f++) if (comp[f] < 0) { comp[f] = nc; st.push(f); let s = 0;
    while (st.length) { const g = st.pop(); s++; for (let k = 0; k < 3; k++) { const h = nb[g * 3 + k]; if (h >= 0 && comp[h] < 0 && lab[h] === lab[f]) { comp[h] = nc; st.push(h); } } }
    size.push(s); cl.push(lab[f]); nc++; }
  const big = new Int32Array(NP).fill(-1); for (let c = 0; c < nc; c++) if (big[cl[c]] < 0 || size[c] > size[big[cl[c]]]) big[cl[c]] = c;
  let moved = 0;
  for (let pass = 0; pass < 50; pass++) { let ch = 0;
    for (let f = 0; f < nf; f++) { if (comp[f] === big[lab[f]]) continue;
      const cnt = new Uint8Array(NP); let any = false;
      for (let k = 0; k < 3; k++) { const h = nb[f * 3 + k]; if (h >= 0 && comp[h] === big[lab[h]]) { cnt[lab[h]]++; any = true; } }
      if (!any) continue; let b = 0; for (let k = 1; k < NP; k++) if (cnt[k] > cnt[b]) b = k;
      lab[f] = b; comp[f] = big[b]; ch++; moved++; }
    if (!ch) break; }
  // pieces after merging
  const seen = new Int32Array(nf).fill(-1); let regions = 0;
  for (let f = 0; f < nf; f++) if (seen[f] < 0) { regions++; seen[f] = f; st.push(f);
    while (st.length) { const g = st.pop(); for (let k = 0; k < 3; k++) { const h = nb[g * 3 + k]; if (h >= 0 && seen[h] < 0 && lab[h] === lab[f]) { seen[h] = f; st.push(h); } } } }
  return { moved, regions };
}

// ray check: from each sampled face, pull straight out of its piece; nothing may be in the way
async function rayCheck(P, F, lab, PULL, step = 1) {
  const nf = F.length / 3; let blocked = 0, tested = 0; const hits = [];
  for (let k = 0; k < PULL.length; k++) {
    const d = PULL[k]; const u = Math.abs(d[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
    const e1 = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]], l1 = Math.hypot(...e1); e1[0] /= l1; e1[1] /= l1; e1[2] /= l1;
    const e2 = [d[1] * e1[2] - d[2] * e1[1], d[2] * e1[0] - d[0] * e1[2], d[0] * e1[1] - d[1] * e1[0]];
    const cs = 0.6, grid = new Map(), key = (i, j) => (i + 4096) * 8192 + (j + 4096);
    for (let f = 0; f < nf; f++) { if ((f & 524287) === 0) await tick();          // only faces that can sit in front (projected 2D bins)
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (let q = 0; q < 3; q++) { const v = F[f * 3 + q] * 3, x = P[v] * e1[0] + P[v + 1] * e1[1] + P[v + 2] * e1[2], y = P[v] * e2[0] + P[v + 1] * e2[1] + P[v + 2] * e2[2];
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      for (let i = Math.floor(x0 / cs); i <= Math.floor(x1 / cs); i++) for (let j = Math.floor(y0 / cs); j <= Math.floor(y1 / cs); j++) { const kk = key(i, j); let L = grid.get(kk); if (!L) grid.set(kk, L = []); L.push(f); }
    }
    for (let f = 0; f < nf; f += step) { if ((f & 262143) === 0) await tick(); if (lab[f] !== k) continue; tested++;
      const a = F[f * 3] * 3, b = F[f * 3 + 1] * 3, c = F[f * 3 + 2] * 3;
      const o = [(P[a] + P[b] + P[c]) / 3, (P[a + 1] + P[b + 1] + P[c + 1]) / 3, (P[a + 2] + P[b + 2] + P[c + 2]) / 3];
      const L = grid.get(key(Math.floor((o[0] * e1[0] + o[1] * e1[1] + o[2] * e1[2]) / cs), Math.floor((o[0] * e2[0] + o[1] * e2[1] + o[2] * e2[2]) / cs))) || [];
      for (const g of L) { if (g === f) continue;      // Moller-Trumbore
        const A = F[g * 3] * 3, B = F[g * 3 + 1] * 3, C = F[g * 3 + 2] * 3;
        const ex = P[B] - P[A], ey = P[B + 1] - P[A + 1], ez = P[B + 2] - P[A + 2], fx = P[C] - P[A], fy = P[C + 1] - P[A + 1], fz = P[C + 2] - P[A + 2];
        const px = d[1] * fz - d[2] * fy, py = d[2] * fx - d[0] * fz, pz = d[0] * fy - d[1] * fx, det = ex * px + ey * py + ez * pz;
        if (Math.abs(det) < 1e-12) continue; const inv = 1 / det;
        const tx = o[0] - P[A], ty = o[1] - P[A + 1], tz = o[2] - P[A + 2], uu = (tx * px + ty * py + tz * pz) * inv; if (uu < 0 || uu > 1) continue;
        const qx = ty * ez - tz * ey, qy = tz * ex - tx * ez, qz = tx * ey - ty * ex, vv = (d[0] * qx + d[1] * qy + d[2] * qz) * inv; if (vv < 0 || uu + vv > 1) continue;
        const t = (fx * qx + fy * qy + fz * qz) * inv; if (t > 1e-3) { blocked++; hits.push(f, g); break; } }
    }
    await tick();
  }
  return { blocked, tested, hits };
}

function stlOf(P, F, faces) {               // faces: optional list of face ids
  const n = faces ? faces.length : F.length / 3, buf = new ArrayBuffer(84 + n * 50), dv = new DataView(buf);
  dv.setUint32(80, n, true); let o = 84;
  for (let i = 0; i < n; i++) { const f = faces ? faces[i] : i;
    const a = F[f * 3] * 3, b = F[f * 3 + 1] * 3, c = F[f * 3 + 2] * 3;
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1;
    dv.setFloat32(o, nx / l, true); dv.setFloat32(o + 4, ny / l, true); dv.setFloat32(o + 8, nz / l, true); o += 12;
    for (const v of [a, b, c]) { dv.setFloat32(o, P[v], true); dv.setFloat32(o + 4, P[v + 1], true); dv.setFloat32(o + 8, P[v + 2], true); o += 12; }
    o += 2; }
  return new Uint8Array(buf);
}
const enc = s => new TextEncoder().encode(s);
function merge(a, b) {            // two meshes in one (separate shells)
  if (!b) return a; const n = a.P.length / 3, P = new Float32Array(a.P.length + b.P.length), F = new Uint32Array(a.F.length + b.F.length);
  P.set(a.P); P.set(b.P, a.P.length); F.set(a.F); for (let i = 0; i < b.F.length; i++) F[a.F.length + i] = b.F[i] + n; return { P, F };
}
const f4 = x => x.toFixed(4);

async function build(params, onProgress = () => {}, signal) {
  const chk = async () => { await tick(); if (signal && signal.cancelled) throw new Error('cancelled'); };
  const t0 = Date.now(), log = [];
  // 1. fine mold-safe body (also gives its body and groove layers separately)
  const r = await WMHD.WM.generate({ ...params, res: params.hdRes || 200, hd: true, signal },
    (m, f) => onProgress('HD: ' + m.toLowerCase(), f * 0.5));
  const NP = r.pulls.length, PULL = r.pulls, Fc = r.indices, labC = r.labels, ncf = Fc.length / 3;
  // 2. smooth master: Loop subdivision is linear, so body and grooves are subdivided separately
  //    and the grooves can still be softened locally on the smooth surface
  onProgress('HD: smoothing the surface', 0.52); await chk();
  const SB = await loop(r.hd.base, Fc, f => onProgress('HD: smoothing the surface', 0.52 + 0.05 * f)); await chk();
  const SG = await loop(r.hd.grv, Fc, f => onProgress('HD: smoothing the surface', 0.57 + 0.05 * f)); await chk();
  const SF = SB.F, nsf = SF.length / 3, nvs = SB.P.length / 3, SP = new Float32Array(nvs * 3), sc = new Float32Array(nvs).fill(1);
  const nbS = faceAdj(SF, nvs); await chk();
  // vertex neighbours (CSR) for softening
  const deg = new Uint32Array(nvs + 1); for (let i = 0; i < SF.length; i++) deg[SF[i] + 1] += 2;
  for (let i = 0; i < nvs; i++) deg[i + 1] += deg[i];
  const vin = new Uint32Array(deg[nvs]), fill = deg.slice(0, nvs);
  for (let f = 0; f < nsf; f++) for (let q = 0; q < 3; q++) { const a = SF[f * 3 + q], b = SF[f * 3 + (q + 1) % 3]; vin[fill[a]++] = b; vin[fill[b]++] = a; }
  const basinS = (r.hd.basins || []).map(b => { const L = [], cr = Math.cos(b.r);
    for (let v = 0; v < nvs; v++) { const x = SB.P[v * 3], y = SB.P[v * 3 + 1], z = SB.P[v * 3 + 2], l = Math.hypot(x, y, z) || 1; if ((x * b.dir[0] + y * b.dir[1] + z * b.dir[2]) / l >= cr) L.push(v); }
    return L; });
  const lim = Math.sin((params.draft || 3) * Math.PI / 180);
  let N, labS, minD = 1, ray = { blocked: 0, tested: 0 }, round = 0, nbadS = 0, isl = { regions: 0 };
  const pd = (f, k) => N[f * 3] * PULL[k][0] + N[f * 3 + 1] * PULL[k][1] + N[f * 3 + 2] * PULL[k][2];
  // smooth finish on the fine master too: erode then blur the softening over the same radius, never above it
  let eS = 0; for (let f = 0; f < Math.min(nsf, 4000); f++) { const a = SF[f * 3], b = SF[f * 3 + 1]; eS += Math.hypot(SB.P[a * 3] - SB.P[b * 3], SB.P[a * 3 + 1] - SB.P[b * 3 + 1], SB.P[a * 3 + 2] - SB.P[b * 3 + 2]); } eS /= Math.min(nsf, 4000);
  const finR = Math.max(0, Math.min(24, Math.round((params.finish ?? 2) * 0.5 / Math.max(eS, 1e-3)))), scF = new Float32Array(nvs);
  const finishS = () => { scF.set(sc); if (!finR || sc.every(v => v >= 0.999)) return;
    let a = Float32Array.from(sc), b = new Float32Array(nvs);
    for (let t = 0; t < finR; t++) { for (let v = 0; v < nvs; v++) { let m = a[v]; for (let j = deg[v]; j < deg[v + 1]; j++) m = Math.min(m, a[vin[j]]); b[v] = m; } [a, b] = [b, a]; }
    for (let t = 0; t < finR; t++) { for (let v = 0; v < nvs; v++) { let s = 0; for (let j = deg[v]; j < deg[v + 1]; j++) s += a[vin[j]]; b[v] = 0.5 * a[v] + 0.5 * s / (deg[v + 1] - deg[v]); } [a, b] = [b, a]; }
    for (let v = 0; v < nvs; v++) scF[v] = Math.min(a[v], sc[v]); };
  for (round = 0; round < 14; round++) {
    for (const L of basinS) { let mn = 1; for (const v of L) mn = Math.min(mn, sc[v]); for (const v of L) sc[v] = mn; }   // basins stay one even depth
    finishS(); for (const L of basinS) { let mn = 1; for (const v of L) mn = Math.min(mn, scF[v]); for (const v of L) scF[v] = mn; }
    for (let i = 0; i < nvs * 3; i++) SP[i] = SB.P[i] + scF[(i / 3) | 0] * SG.P[i];
    N = faceNormals(SP, SF); labS = new Uint8Array(nsf); for (let f = 0; f < nsf; f++) labS[f] = labC[f >> 2];
    for (let pass = 0; pass < 10; pass++) { let ch = 0;       // a face on a parting line may join the piece next to it
      for (let f = 0; f < nsf; f++) { if (pd(f, labS[f]) >= lim) continue; let best = -1, bv = lim;
        for (let q = 0; q < 3; q++) { const h = nbS[f * 3 + q]; if (h < 0) continue; const k = labS[h], d = pd(f, k); if (d >= bv) { bv = d; best = k; } }
        if (best >= 0) { labS[f] = best; ch++; } }
      if (!ch) break; }
    isl = mergeIslands(labS, nbS, NP);
    const bad = []; minD = 1;
    for (let f = 0; f < nsf; f++) { const d = pd(f, labS[f]); if (d < minD) minD = d; if (d < lim) bad.push(f); }
    onProgress(`HD: checking every pull path on the smooth master (round ${round + 1})`, 0.63 + 0.015 * round); await chk();
    ray = await rayCheck(SP, SF, labS, PULL, 1); await chk();
    nbadS = bad.length + ray.blocked; if (typeof process !== "undefined" && process.env.HDLOG) console.log("round", round, "draft", bad.length, "blocked", ray.blocked, "minD", (Math.asin(minD) * 57.3).toFixed(2));
    if (!bad.length && !ray.blocked) break;
    // soften the grooves a little around every problem face, then try again
    let m = new Float32Array(nvs);
    for (const f of bad.concat(ray.hits)) for (let q = 0; q < 3; q++) m[SF[f * 3 + q]] = 1;
    for (let t = 0; t < 10; t++) { const m2 = new Float32Array(nvs); for (let v = 0; v < nvs; v++) { let s = m[v]; for (let j = deg[v]; j < deg[v + 1]; j++) s = Math.max(s, m[vin[j]] * 0.88); m2[v] = s; } m = m2; }
    for (let v = 0; v < nvs; v++) if (m[v] > 0) sc[v] *= 1 - 0.35 * m[v] * m[v] * (3 - 2 * m[v]);
    for (let t = 0; t < 6; t++) { const s2 = sc.slice(); for (let v = 0; v < nvs; v++) { if (m[v] <= 0.05) continue; let s = 0; for (let j = deg[v]; j < deg[v + 1]; j++) s += sc[vin[j]]; s2[v] = Math.min(sc[v], 0.5 * sc[v] + 0.5 * s / (deg[v + 1] - deg[v])); } sc.set(s2); }
  }
  // 3. place on the table: centred in XY, resting on Z = 0
  let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
  for (let i = 0; i < SP.length; i += 3) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], SP[i + k]); mx[k] = Math.max(mx[k], SP[i + k]); }
  const off = [(mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, mn[2]];
  for (let i = 0; i < SP.length; i += 3) for (let k = 0; k < 3; k++) SP[i + k] -= off[k];
  const Pc = r.positions, Vc = new Float32Array(Pc); for (let i = 0; i < Vc.length; i += 3) for (let k = 0; k < 3; k++) Vc[i + k] -= off[k];
  const ext = mx.map((m, k) => m - mn[k]), shrinkF = 1 - (params.shrink || 0) / 100;
  // 4. verification numbers (from the last round)
  const minDraft = Math.asin(Math.max(-1, Math.min(1, minD))) * 180 / Math.PI;
  let gk = 0, gw = 0; for (let v = 0; v < nvs; v++) { const g = Math.hypot(SG.P[v * 3], SG.P[v * 3 + 1], SG.P[v * 3 + 2]); gk += g * scF[v]; gw += g; }
  const stats = { minDraft, piecesOk: isl.regions === NP, blocked: ray.blocked, tested: ray.tested, triangles: nsf, print: ext, fired: ext.map(e => e * shrinkF),
    kept: r.stats.reliefKept * (gw ? gk / gw : 1), safe: nbadS === 0 && isl.regions === NP, rounds: round + 1 };
  const S = { P: SP, F: SF };
  // 5. files
  onProgress('HD: writing the files', 0.82); await chk();
  const p = r.design.params, name = (WMHD.WM && WMHD.WM.BODIES && WMHD.WM.BODIES[p.shape] ? p.shape + '_' + p.texture : (p.shape && p.shape !== 'round' ? `walnut_${p.shape}_` : 'walnut_') + (p.texture === 'natural' ? 'natural' : 'maze_' + p.style)) + `_seed${p.seed}_${p.parts}pc_${p.fired}mm` + (params.pair ? '_' + 'AB'[params.pairTwin || 0] : '');
  const files = [], WM = WMHD.WM;
  // spare (pour funnel) on the seam, owned by the piece that pulls along its axis
  let sp = null, spWarn = '';
  if (params.spare && params.spare.on) {
    const q = WM.spare(r, params.spare);
    if (q.error) spWarn = q.error; else {
      const Ps = new Float32Array(q.positions); for (let i = 0; i < Ps.length; i += 3) for (let k = 0; k < 3; k++) Ps[i + k] -= off[k];
      sp = { P: Ps, F: q.indices, piece: q.piece, axis: q.axis, tip: [q.axis[0] * (q.reach + params.spare.len * 1.2 / (1 - p.shrink / 100)) - off[0], q.axis[1] * (q.reach + params.spare.len * 1.2 / (1 - p.shrink / 100)) - off[1], q.axis[2] * (q.reach + params.spare.len * 1.2 / (1 - p.shrink / 100)) - off[2]] };
      if (q.foreign) spWarn = 'The funnel footprint touches a neighbouring piece; consider a smaller diameter.';
      files.push([name + '_spare.stl', stlOf(sp.P, sp.F)]);
    }
  }
  const master = merge(S, sp);
  files.push([name + '_SMOOTH.stl', stlOf(master.P, master.F)]); await chk();
  const names = NAMES[NP];
  files.push([name + '_mold_pieces.mtl', enc(names.map((nm, k) => `newmtl ${nm}\nKd ${(COLS[k][0] / 255).toFixed(3)} ${(COLS[k][1] / 255).toFixed(3)} ${(COLS[k][2] / 255).toFixed(3)}\nKa 0 0 0\nKs 0 0 0\nd 1\nillum 1\n`).join('\n'))]);
  { const parts = [`# Walnut maze master, mm, Z up, resting on Z=0. ${NP} plaster pieces, one group each, named by pull direction.\nmtllib ${name}_mold_pieces.mtl\n`];
    let s = []; for (let i = 0; i < Vc.length; i += 3) { s.push(`v ${f4(Vc[i])} ${f4(Vc[i + 1])} ${f4(Vc[i + 2])}\n`); if (s.length > 20000) { parts.push(s.join('')); s = []; } }
    parts.push(s.join('')); s = [];
    for (let k = 0; k < NP; k++) { parts.push(`g ${names[k]}\nusemtl ${names[k]}\n`);
      for (let f = 0; f < ncf; f++) if (labC[f] === k) { s.push(`f ${Fc[f * 3] + 1} ${Fc[f * 3 + 1] + 1} ${Fc[f * 3 + 2] + 1}\n`); if (s.length > 20000) { parts.push(s.join('')); s = []; } }
      parts.push(s.join('')); s = [];
      if (sp && sp.piece === k) { const base = Vc.length / 3 + 1; parts.push(`# spare (pour funnel)\n`);
        for (let i = 0; i < sp.P.length; i += 3) parts.push(`v ${f4(sp.P[i])} ${f4(sp.P[i + 1])} ${f4(sp.P[i + 2])}\n`);
        for (let i = 0; i < sp.F.length; i += 3) parts.push(`f ${sp.F[i] + base} ${sp.F[i + 1] + base} ${sp.F[i + 2] + base}\n`); } }
    files.push([name + '_mold_pieces.obj', enc(parts.join(''))]); }
  await chk();
  for (let k = 0; k < NP; k++) { const sel = []; for (let f = 0; f < ncf; f++) if (labC[f] === k) sel.push(f); const pc = { P: Vc, F: new Uint32Array(sel.flatMap(f => [Fc[f * 3], Fc[f * 3 + 1], Fc[f * 3 + 2]])) };
    const m = sp && sp.piece === k ? merge(pc, sp) : pc; files.push([`piece_${names[k]}.stl`, stlOf(m.P, m.F)]); }
  // natches: two per parting face, 12 mm (fired) outside the parting line, kept clear of the spare
  const natch = WM.natches(r, { offset: 12, avoid: sp ? sp.tip.map((v, k) => v + off[k]) : null, avoidR: 16 / (1 - p.shrink / 100) })
    .map((n, i) => ({ id: 'N' + (i + 1), pieces: n.pieces, pos: n.pos.map((v, k) => v - off[k]) }));
  files.push([name + '_natches.csv', enc('id,between,x_mm,y_mm,z_mm\n' + natch.map(n => `${n.id},${names[n.pieces[0]][0]}+${names[n.pieces[1]][0]},${n.pos.map(f4).join(',')}`).join('\n') + '\n')]);
  { const kb = WM.natchKnob(); files.push(['natch_knob.stl', stlOf(kb.positions, kb.indices)]); }
  { const nbC = faceAdj(Fc, Vc.length / 3), used = new Map(), V = [], L = [];
    const id = v => { let i = used.get(v); if (i === undefined) { i = used.size + 1; used.set(v, i); V.push(`v ${f4(Vc[v * 3])} ${f4(Vc[v * 3 + 1])} ${f4(Vc[v * 3 + 2])}\n`); } return i; };
    for (let f = 0; f < ncf; f++) for (let q = 0; q < 3; q++) { const h = nbC[f * 3 + q]; if (h > f && labC[h] !== labC[f]) L.push(`l ${id(Fc[f * 3 + q])} ${id(Fc[f * 3 + (q + 1) % 3])}\n`); }
    files.push([name + '_parting_lines.obj', enc('# Parting lines between mold pieces, same coordinates as the master\n' + V.join('') + L.join(''))]); }
  files.push([name + '_design.json', enc(JSON.stringify(r.design))]);
  const secs = Math.round((Date.now() - t0) / 1000);
  return { name, files, stats, spare: sp, spWarn, natch, NP, names, labels: LABELS[NP], cols: COLS, coarse: { P: Vc, F: Fc, lab: labC, solMask: r.solMask, chips: r.chips, solution: r.solution.map(a => { const b = new Float32Array(a); for (let i = 0; i < b.length; i += 3) for (let k = 0; k < 3; k++) b[i + k] -= off[k]; return b; }) },
    design: r.design, marks: r.stats.marks, secs, isl };
}

return { build, loop, faceAdj, NAMES, LABELS, COLS, WM: null };
})();
if (typeof module !== 'undefined') module.exports = WMHD;
