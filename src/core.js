// Walnut maze generator core: maze on a sphere, walnut body, rim, 4/6-part mold-safe softening.
// Units: mm at master (print) scale. Shared by the web tool; design export feeds the production script.
const WM = (() => {
const TAU = Math.PI * 2;
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const tick = () => new Promise(r => setTimeout(r, 0));
const sstep = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };

// ---------- seeded gradient noise ----------
function makeNoise(rnd) {
  const p = new Uint8Array(512), perm = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]]; }
  for (let i = 0; i < 512; i++) p[i] = perm[i & 255];
  const G = [[1,1,0],[-1,1,0],[1,-1,0],[-1,-1,0],[1,0,1],[-1,0,1],[1,0,-1],[-1,0,-1],[0,1,1],[0,-1,1],[0,1,-1],[0,-1,-1]];
  const fade = t => t * t * t * (t * (t * 6 - 15) + 10), lerp = (a, b, t) => a + t * (b - a);
  function n3(x, y, z) {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); x -= X; y -= Y; z -= Z;
    const xi = X & 255, yi = Y & 255, zi = Z & 255, u = fade(x), v = fade(y), w = fade(z);
    const g = (i, j, k, dx, dy, dz) => { const h = G[p[p[p[xi + i] + yi + j] + zi + k] % 12]; return h[0] * dx + h[1] * dy + h[2] * dz; };
    return lerp(lerp(lerp(g(0,0,0,x,y,z), g(1,0,0,x-1,y,z), u), lerp(g(0,1,0,x,y-1,z), g(1,1,0,x-1,y-1,z), u), v),
                lerp(lerp(g(0,0,1,x,y,z-1), g(1,0,1,x-1,y,z-1), u), lerp(g(0,1,1,x,y-1,z-1), g(1,1,1,x-1,y-1,z-1), u), v), w);
  }
  return (x, y, z, oct = 2) => { let s = 0, a = 1, f = 1; for (let i = 0; i < oct; i++) { s += a * n3(x * f + i * 17.3, y * f + i * 9.1, z * f + i * 3.7); a *= 0.5; f *= 2; } return s; };
}

// ---------- defaults ----------
const DEFAULTS = {
  seed: 7, fired: 45, shrink: 18,                 // mm fired, % shrinkage
  style: 'organic', spacing: 2.5, width: 0.46, depth: 1.1, wobble: 0.15,   // mm master spacing; width = groove radius / spacing; depth mm fired
  roundness: 0.6, lopsided: 0.5, tilt: 0.3,      // body
  rim: true, rimWidth: 2.0, rimHeight: 0.8,       // mm fired
  rimStyle: 'flat', bead: 0.15, shoulder: 2.5,    // 'flat' | 'round' | 'ridge' (thin, a little crooked, as a real walnut's seam); flat rim: framing bead height and shoulder length, mm fired
  route: 'tunnel',                                 // 'tunnel' | 'two'
  parts: 6, draft: 3.0, res: 110,
  shape: 'round',                                  // 'round' | 'lion' | 'tiger' | 'hat' | 'heart' | 'lantern'
  // forms and skins; these values mean "as it was before", so older designs open unchanged
  mixShape: 'none', mix: 0, vary: 0, fTall: 1, fWide: 1, fThick: 1, fTip: 0, fHook: 0, fBelly: 0, fWing: 0, fSquare: 0, fFlat: 0, fRib: 0, fRibN: 5, fTwist: 0,
  pattern: 'classic', sRidge: 0.62, sFold: 0.6, sNod: 0, sPit: 0.1, sFlow: 0.45, sBroken: 0.2, sWidth: 0.62, sSharp: 0.25, sFine: 0.45, sUneven: 0.45, sLong: 0, touches: [],
  texture: 'maze', wrinkle: 2.5, foldSize: 1, twin: 0, similar: 0.35, mirror: false, startSize: 4, endSize: 4, stops: 0, stopSize: 3, oracleLayout: 'fuxi', roadStops: 0, oracleLinks: 'none', finish: 2,          // texture 'maze' | 'natural'; wrinkle depth mm fired; twin 0/1 = walnut A/B of a pair
};
// lunar height map (8-bit equirectangular, centred on 180° longitude), set once by the page
// Solar system bodies. pole: which axis is north ('y' = the walnut's tip axis; 'z' = the seam is the equator,
// so the rim becomes the equator, or Saturn's ring). flat = polar flattening. kind: rock (height map or
// imagined craters), gas (cloud bands), pluto (rules: New Horizons saw only one face).
const BODIES = {
  moon:    { pole: 'y', flat: 0,     kind: 'rock', map: true },
  mercury: { pole: 'z', flat: 0,     kind: 'rock', map: true },
  venus:   { pole: 'z', flat: 0,     kind: 'rock', map: true },
  earth:   { pole: 'z', flat: 0,     kind: 'rock', map: true },
  mars:    { pole: 'z', flat: 0,     kind: 'rock', map: true },
  jupiter: { pole: 'z', flat: 0.065, kind: 'gas' },
  saturn:  { pole: 'z', flat: 0.098, kind: 'gas', rings: true },
  uranus:  { pole: 'z', flat: 0.023, kind: 'gas' },
  neptune: { pole: 'z', flat: 0.017, kind: 'gas' },
  pluto:   { pole: 'z', flat: 0,     kind: 'pluto' },
  europa:  { pole: 'z', flat: 0,     kind: 'world' },
  io:      { pole: 'z', flat: 0,     kind: 'world' },
  phobos:  { pole: 'z', flat: 0,     kind: 'world', axes: [1, 0.85, 0.72] },
  unknown: { pole: 'z', flat: 0,     kind: 'world' },
};
// classic Chinese walnut shapes. Frame: seam (rim) in the plane z = 0, tip (尖) towards +Y, base towards -Y.
// a = half-axes [width x, height y, thickness z]; p = squareness (2 = ellipsoid, >2 flatter ends);
// tip = point at +Y (size, sharpness); taper = narrowing toward the tip; ears = bulge at the seam ends (+/-X);
// fold = wrinkle scale and softness of the crests
const SHAPES = {
  lion:    { a: [1.00, 0.93, 0.98], p: 2.0, tip: [0.022, 0.035], taper: 0.00, base: 0.06, ears: 0.00, fold: [1.75, 0.080] },
  tiger:   { a: [0.95, 1.05, 0.94], p: 2.0, tip: [0.055, 0.030], taper: 0.10, base: 0.02, ears: 0.00, fold: [1.95, 0.050] },
  hat:     { a: [1.07, 0.90, 0.88], p: 2.3, tip: [0.020, 0.040], taper: 0.00, base: 0.03, ears: 0.06, fold: [1.80, 0.070] },
  heart:   { a: [0.92, 1.06, 0.94], p: 2.0, tip: [0.075, 0.025], taper: 0.22, base: 0.05, ears: 0.00, fold: [1.85, 0.065] },
  lantern: { a: [0.88, 1.13, 0.90], p: 3.0, tip: [0.025, 0.030], taper: 0.00, base: 0.00, ears: 0.00, fold: [1.90, 0.070] },
  // newer varieties (see FORM0 below for the extra terms)
  prince:  { a: [1.10, 0.84, 0.86], p: 2.2, tip: [0.035, 0.030], taper: 0.04, base: 0.05, ears: 0.02, fold: [1.80, 0.070], wing: 0.13, wingY: -0.12, flat: 0.08, cheek: 0.05, grown: true },
  mute:    { a: [1.02, 0.86, 1.00], p: 2.2, tip: [0.035, 0.018], taper: 0.00, base: 0.05, ears: 0.00, fold: [1.75, 0.080], blunt: 0.10, flat: 0.08, grown: true },
  mill:    { a: [1.10, 0.68, 1.06], p: 2.5, tip: [0.020, 0.020], taper: 0.00, base: 0.00, ears: 0.02, fold: [1.80, 0.070], blunt: 0.06, dimple: 0.07, flat: 0.04, grown: true },
  arhat:   { a: [0.96, 1.02, 0.96], p: 2.3, tip: [0.012, 0.050], taper: -0.08, base: 0.00, ears: 0.00, fold: [1.70, 0.090], belly: -0.45, flat: 0.06, cheek: 0.03, grown: true },
  buddha:  { a: [0.98, 0.98, 0.98], p: 2.0, tip: [0.055, 0.035], taper: 0.16, base: 0.00, ears: 0.00, fold: [1.70, 0.090], belly: 0.75, flat: 0.12, dimple: 0.03, grown: true },
  eagle:   { a: [0.93, 1.02, 0.90], p: 2.0, tip: [0.130, 0.035], taper: 0.14, base: 0.02, ears: 0.00, fold: [1.85, 0.060], hook: 0.45, belly: 0.25, flat: 0.06, grown: true },
  three:   { a: [0.98, 0.98, 0.98], p: 2.0, tip: [0.060, 0.030], taper: 0.06, base: 0.03, ears: 0.00, fold: [1.80, 0.070], rib: 0.20, ribN: 3, grown: true },
  four:    { a: [0.98, 0.94, 0.98], p: 2.1, tip: [0.050, 0.030], taper: 0.05, base: 0.03, ears: 0.00, fold: [1.80, 0.070], rib: 0.17, ribN: 4, grown: true },
  twins:   { a: [1.00, 0.88, 0.86], p: 2.0, tip: [0.000, 0.030], taper: 0.05, base: 0.02, ears: 0.00, fold: [1.90, 0.070], two: 0.42, grown: true },
  persian: { a: [0.92, 1.10, 0.92], p: 2.1, tip: [0.050, 0.030], taper: 0.05, base: 0.00, ears: 0.00, fold: [1.80, 0.070], cheek: 0.06, belly: 0.10, grown: true },
  black:   { a: [1.02, 0.96, 1.00], p: 2.0, tip: [0.030, 0.022], taper: 0.00, base: 0.00, ears: 0.00, fold: [1.80, 0.070], dimple: 0.03, grown: true },
  butter:  { a: [0.72, 1.32, 0.72], p: 1.9, tip: [0.140, 0.030], taper: 0.16, base: -0.05, ears: 0.00, fold: [1.80, 0.070], belly: 0.20, grown: true },
  manchu:  { a: [0.80, 1.22, 0.80], p: 1.95, tip: [0.110, 0.028], taper: 0.12, base: 0.00, ears: 0.00, fold: [1.80, 0.070], rib: 0.10, ribN: 8, grown: true },
  heartnut:{ a: [1.06, 1.04, 0.70], p: 2.0, tip: [0.110, 0.040], taper: 0.30, base: 0.00, ears: 0.00, fold: [1.80, 0.070], dimple: 0.10, wing: 0.04, wingY: -0.3, grown: true },
  peach:   { a: [0.90, 1.18, 0.74], p: 2.0, tip: [0.120, 0.035], taper: 0.12, base: 0.00, ears: 0.00, fold: [1.80, 0.070], hook: 0.12, wing: 0.05, grown: true },
};

// ---------- cube-sphere mesh ----------
function cubeSphere(N) {
  const axes = [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
  const key = new Map(), pos = [], idx = [];
  const tan = []; for (let i = 0; i <= N; i++) tan.push(Math.tan((-1 + 2 * i / N) * Math.PI / 4));
  for (const d of axes) {
    // tangents: vertical tangent = -z for side faces (keeps rows consistent), any for caps
    let t1, t2;
    if (Math.abs(d[2]) < 0.5) { t1 = [0, 0, -1]; t2 = [d[1] * -1, d[0], 0]; t2 = [-(d[1]), d[0], 0]; }
    else { t1 = [1, 0, 0]; t2 = [0, d[2], 0]; }
    const ids = [];
    for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) {
      let x = d[0] + tan[i] * t1[0] + tan[j] * t2[0], y = d[1] + tan[i] * t1[1] + tan[j] * t2[1], z = d[2] + tan[i] * t1[2] + tan[j] * t2[2];
      const l = Math.hypot(x, y, z); x /= l; y /= l; z /= l;
      const k = Math.round(x * 1e7) + ',' + Math.round(y * 1e7) + ',' + Math.round(z * 1e7);
      let id = key.get(k); if (id === undefined) { id = pos.length / 3; key.set(k, id); pos.push(x, y, z); }
      ids.push(id);
    }
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const a = ids[i * (N + 1) + j], b = ids[(i + 1) * (N + 1) + j], c = ids[(i + 1) * (N + 1) + j + 1], e = ids[i * (N + 1) + j + 1];
      idx.push(a, b, c, a, c, e);
    }
  }
  const W = new Float64Array(pos), F = new Uint32Array(idx);
  // orient faces outward
  for (let f = 0; f < F.length; f += 3) {
    const a = F[f] * 3, b = F[f + 1] * 3, c = F[f + 2] * 3;
    const ux = W[b] - W[a], uy = W[b + 1] - W[a + 1], uz = W[b + 2] - W[a + 2], vx = W[c] - W[a], vy = W[c + 1] - W[a + 1], vz = W[c + 2] - W[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (nx * (W[a] + W[b] + W[c]) + ny * (W[a + 1] + W[b + 1] + W[c + 1]) + nz * (W[a + 2] + W[b + 2] + W[c + 2]) < 0) { const t = F[f + 1]; F[f + 1] = F[f + 2]; F[f + 2] = t; }
  }
  return { W, F, nv: W.length / 3, nf: F.length / 3 };
}

function adjacency(F, nv) {
  const nf = F.length / 3, edge = new Map(), fadj = [];
  const vdeg = new Uint32Array(nv); const vn = Array.from({ length: nv }, () => []);
  for (let f = 0; f < nf; f++) for (let k = 0; k < 3; k++) {
    const a = F[f * 3 + k], b = F[f * 3 + (k + 1) % 3]; const lo = Math.min(a, b), hi = Math.max(a, b), key = lo * 4194304 + hi;
    const o = edge.get(key); if (o === undefined) { edge.set(key, f); vn[a].push(b); vn[b].push(a); } else { fadj.push(o, f); }
  }
  const fn = Array.from({ length: nf }, () => []);
  for (let i = 0; i < fadj.length; i += 2) { fn[fadj[i]].push(fadj[i + 1]); fn[fadj[i + 1]].push(fadj[i]); }
  // CSR
  const toCSR = L => { const ptr = new Uint32Array(L.length + 1); for (let i = 0; i < L.length; i++) ptr[i + 1] = ptr[i] + L[i].length; const ind = new Uint32Array(ptr[L.length]); for (let i = 0; i < L.length; i++) ind.set(L[i], ptr[i]); return { ptr, ind }; };
  return { V: toCSR(vn), Fa: toCSR(fn) };
}

// ---------- maze graph: geodesic lattice (optionally jittered) ----------
function geodesic(NF, rnd, jitter) {
  const t = (1 + Math.sqrt(5)) / 2;
  const iv = [[-1,t,0],[1,t,0],[-1,-t,0],[1,-t,0],[0,-1,t],[0,1,t],[0,-1,-t],[0,1,-t],[t,0,-1],[t,0,1],[-t,0,-1],[-t,0,1]].map(v => { const l = Math.hypot(...v); return v.map(c => c / l); });
  const ifc = [[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]];
  const key = new Map(), P = [], E = new Set();
  const id = v => { const l = Math.hypot(...v); const u = v.map(c => c / l); const k = u.map(c => Math.round(c * 1e6)).join(','); let i = key.get(k); if (i === undefined) { i = P.length; key.set(k, i); P.push(u); } return i; };
  for (const [a, b, c] of ifc) {
    const A = iv[a], B = iv[b], C = iv[c], grid = [];
    for (let i = 0; i <= NF; i++) { grid.push([]); for (let j = 0; j <= NF - i; j++) { const k = NF - i - j; grid[i].push(id([0, 1, 2].map(m => (A[m] * i + B[m] * j + C[m] * k) / NF))); } }
    const add = (p, q) => E.add(Math.min(p, q) * 100000 + Math.max(p, q));
    for (let i = 0; i <= NF; i++) for (let j = 0; j <= NF - i; j++) {
      if (j + 1 <= NF - i) add(grid[i][j], grid[i][j + 1]);
      if (i + 1 <= NF && j <= NF - i - 1) add(grid[i][j], grid[i + 1][j]);
      if (i + 1 <= NF && j >= 1) add(grid[i][j], grid[i + 1][j - 1]);
    }
  }
  // random rotation
  const q = [rnd() - .5, rnd() - .5, rnd() - .5, rnd() - .5], ql = Math.hypot(...q); const [w, x, y, z] = q.map(c => c / ql);
  const R = [[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]];
  const out = P.map(p => {
    let v = R.map(r => r[0] * p[0] + r[1] * p[1] + r[2] * p[2]);
    if (jitter > 0) { // jitter in the tangent plane
      const a = rnd() * TAU, m = jitter * Math.sqrt(rnd());
      const r0 = Math.abs(v[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]; const t1 = norm(cross(v, r0)), t2 = cross(v, t1);
      v = norm(v.map((c, i) => c + m * (Math.cos(a) * t1[i] + Math.sin(a) * t2[i])));
    }
    return v;
  });
  return { P: out, E: [...E].map(e => [Math.floor(e / 100000), e % 100000]) };
}
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => { const l = Math.hypot(a[0], a[1], a[2]); return [a[0] / l, a[1] / l, a[2] / l]; };

// flat rim: a flat band framed by a tiny bead along each edge; past the bead the walnut surface rolls
// away in a soft convex shoulder (no hard corner). With 4 pieces the halves split on the band, so the
// band gets a 4° crown and the bead becomes a crisp little drop at the edge (a bead's inner side would lock).
// Returns { f(u), half, start } with u = |arc distance from rim centre| in mm (master); half = total half-width,
// start = where the shoulder has mostly blended into the walnut (wrinkles may begin fading in)
function flatRimProfile(W2, H, bead, L, crease, lines = 0) {
  const bh = Math.max(0, bead), bw = Math.max(0.35, bh * 10 / 3), half = W2 + bw / 2 + L;
  const n = 3001, du = (half + 2) / (n - 1), raw = new Float64Array(2 * n - 1);
  const crown = u => crease ? 0.075 * u : 0;     // keeps every bit of band and shoulder sloping toward its half
  const h = u => { u = Math.abs(u); let v;
    if (u <= W2) v = H;
    else { const t = Math.min(1, (u - W2) / (L + bw / 2)); v = H * (1 - t * t) ** 2; }       // soft convex shoulder
    v -= crown(u);
    if (bh > 0) {
      if (!crease) { const x = (u - W2) / (bw / 2); if (Math.abs(x) < 1) v += bh * Math.cos(Math.PI * x / 2) ** 2; }   // framing bead
      else { const x = Math.min(1, Math.max(0, (u - W2 + bw / 2) / bw)); v += bh * (1 - x * x * (3 - 2 * x)); }       // crisp edge drop
    }
    if (lines && u < W2) for (const f of [0.42, 0.78]) v -= lines * 0.12 * Math.exp(-(((u - f * W2) / (lines * 0.16)) ** 2));   // ring divisions (Saturn)
    return v; };
  for (let i = 0; i < 2 * n - 1; i++) raw[i] = h((i - (n - 1)) * du);
  const sig = 0.035 / du, kr = Math.ceil(sig * 4), ker = []; let ks = 0;
  for (let i = -kr; i <= kr; i++) { const q = Math.exp(-0.5 * (i / sig) ** 2); ker.push(q); ks += q; }
  const prof = new Float64Array(n);
  for (let i = 0; i < n; i++) { let a = 0, wsum = 0; for (let k = -kr; k <= kr; k++) { const j = i + n - 1 + k; if (j >= 0 && j < 2 * n - 1) { a += raw[j] * ker[k + kr]; wsum += ker[k + kr]; } } prof[i] = a / wsum; }
  const end = prof[n - 1]; for (let i = 0; i < n; i++) prof[i] -= end;
  return { f: u => { const x = Math.min(u / du, n - 1.001), i = Math.floor(x), fr = x - i; return prof[i] * (1 - fr) + prof[i + 1] * fr; }, half, start: W2 + bw / 2 + L * 0.45 };
}

// rounded band/rim profile (u = |arc distance from rim centre| in mm)
function rimProfile(W2, H, crease) {
  const n = 2401, du = 12 / (n - 1), base = new Float64Array(2 * n - 1);
  for (let i = 0; i < 2 * n - 1; i++) { const u = Math.abs((i - (n - 1)) * du); base[i] = W2 > 0 ? H * Math.sqrt(Math.max(0, 1 - (u / W2) ** 2)) : 0; }
  const sig = 0.2 / du, kr = Math.ceil(sig * 4), ker = []; let ks = 0; for (let i = -kr; i <= kr; i++) { const g = Math.exp(-0.5 * (i / sig) ** 2); ker.push(g); ks += g; }
  const prof = new Float64Array(n);
  for (let i = 0; i < n; i++) { let s = 0; for (let k = -kr; k <= kr; k++) { const j = i + n - 1 + k; if (j >= 0 && j < 2 * n - 1) s += base[j] * ker[k + kr]; } prof[i] = s / ks - (crease ? 0.16 * Math.min(i * du, 1.2) : 0); }
  const end = prof[n - 1]; for (let i = 0; i < n; i++) prof[i] -= end;
  return u => { const x = Math.min(u / du, n - 1.001), i = Math.floor(x), f = x - i; return prof[i] * (1 - f) + prof[i + 1] * f; };
}

// cloud bands of the giants: belts sit lower, zones higher, edges stirred by the wind
const DEG = Math.PI / 180;
function gasAt(name, lat, lon, noise) {
  const L = lat / DEG, cl = Math.cos(lat), px = cl * Math.cos(lon), py = cl * Math.sin(lon), pz = Math.sin(lat);
  const wob = noise(px * 3 + 1, py * 3, pz * 9, 3), fine = noise(px * 9, py * 9, pz * 22, 2);
  const band = (c, w, a) => a * Math.exp(-(((L + wob * 2.2 - c) / w) ** 2));
  const oval = (c0, l0, a0, b0, amp, spin) => { let dl = lon - l0; dl = Math.atan2(Math.sin(dl), Math.cos(dl));
    const u = dl * Math.cos(c0 * DEG) / (a0 * DEG), v = (lat - c0 * DEG) / (b0 * DEG), rr = Math.hypot(u, v);
    if (rr > 2.2) return 0; const th = Math.atan2(v, u); return amp * (Math.exp(-rr * rr * 1.6) + 0.18 * Math.cos(3 * (th - spin * rr * 4)) * Math.exp(-((rr - 0.8) ** 2) * 6) - 0.25 * Math.exp(-(((rr - 1.15) / 0.18) ** 2))); };
  let h = 0;
  if (name === 'jupiter') {
    h = 0.35 * band(0, 6, 1) - band(14, 5.5, 1) - band(-14, 5.5, 1) + 0.5 * band(22, 3.5, 1) + 0.5 * band(-21, 3.5, 1) - 0.7 * band(29, 3, 1) - 0.7 * band(-28, 3, 1)
      - 0.5 * band(37, 2.6, 1) - 0.5 * band(-38, 2.6, 1) - 0.35 * band(45, 2.2, 1) - 0.35 * band(-46, 2.2, 1);
    h += 0.22 * fine * Math.min(1, Math.abs(L) / 50) ** 2 + 0.08 * fine;                       // mottled poles, festooned belts
    h += oval(-22, 0, 13, 7, 1.6, 1) + oval(-33, 70 * DEG, 3, 2, 0.6, 0) + oval(-33, -95 * DEG, 3, 2, 0.6, 0) + oval(-41, 150 * DEG, 2.5, 1.8, 0.5, 0);
  } else if (name === 'saturn') {
    h = 0.4 * band(0, 9, 1) - 0.6 * band(20, 4, 1) - 0.6 * band(-20, 4, 1) - 0.4 * band(34, 3, 1) - 0.4 * band(-34, 3, 1) - 0.3 * band(48, 2.5, 1) - 0.3 * band(-48, 2.5, 1)
      - 0.25 * band(60, 2.5, 1) - 0.25 * band(-60, 2.5, 1) + 0.05 * fine;
    if (L > 70) { const r = 90 - L, hexR = 14 / Math.cos(((((lon + Math.PI / 6) % (Math.PI / 3)) + Math.PI / 3) % (Math.PI / 3)) - Math.PI / 6);   // the north polar hexagon
      h += 0.9 * Math.exp(-(((r - hexR) / 1.2) ** 2)) - 0.4 * Math.exp(-((r / 4) ** 2)); }
  } else if (name === 'uranus') {
    h = 0.25 * band(-45, 8, 1) - 0.2 * band(-25, 6, 1) + 0.15 * band(30, 6, 1) + 0.03 * fine;
  } else {     // neptune
    h = -0.35 * band(-20, 5, 1) + 0.25 * band(-45, 4, 1) - 0.2 * band(25, 5, 1) + 0.05 * fine + oval(-22, 0, 9, 5, -1.2, 1) + oval(-42, 60 * DEG, 2.5, 1.5, 0.6, 0) + oval(-55, -40 * DEG, 3.5, 2, -0.6, 0);
  }
  return h;
}
// Pluto by rules: cratered highlands, the smooth heart of Sputnik Planitia (lowered plain with
// faint convection cells), facing the viewer as New Horizons saw it
function plutoAt(lat, lon, noise, o) {
  const cl = Math.cos(lat), px = cl * Math.cos(lon), py = cl * Math.sin(lon), pz = Math.sin(lat);
  let h = 0.18 * noise(px * 3, py * 3, pz * 3, 3) + 0.08 * noise(px * 10, py * 10, pz * 10, 2);
  // heart: two lobes around 20°N, longitude 0; Sputnik is the western (left) lobe
  const d = (la, lo) => { let dl = lon - lo; dl = Math.atan2(Math.sin(dl), Math.cos(dl)); return Math.hypot(dl * Math.cos(la), lat - la); };
  const west = d(22 * DEG, -14 * DEG) / (17 * DEG), east = d(18 * DEG, 14 * DEG) / (16 * DEG), tip = d(-2 * DEG, 0) / (12 * DEG);
  const heart = Math.min(west, east, tip);
  const sp = 1 - Math.min(1, Math.max(0, (west - 0.75) / 0.35));           // Sputnik Planitia: low and smooth
  if (sp > 0) { const cells = Math.abs(noise(px * 14, py * 14, pz * 14, 1)); h = h * (1 - sp) + sp * (-0.9 + 0.12 * Math.min(1, cells * 6)); }
  const tr = 1 - Math.min(1, Math.max(0, (Math.min(east, tip) - 0.8) / 0.3));   // eastern lobe: smooth bright uplands
  h = h * (1 - 0.6 * tr) + 0.15 * tr;
  if (heart > 1.05) { // a sprinkle of craters outside the heart
    const c = noise(px * 7 + 4, py * 7, pz * 7, 1); h -= 0.35 * Math.max(0, c - 0.35) * 4; }
  return h;
}

// paint colours: the five-element palette (wood green, fire red, earth yellow, metal white, water black)
const PAINT = { wood: '#3d7a66', fire: '#b8352c', earth: '#c99a2e', metal: '#ece7db', water: '#232326', plain: '#f6f3ec', free: '#c9c2b5', rahu: '#4b4a72', ketu: '#7a5a3c' };
const TRI = { qian: ['乾', 'metal'], dui: ['兑', 'metal'], li: ['离', 'fire'], zhen: ['震', 'wood'], xun: ['巽', 'wood'], kan: ['坎', 'water'], gen: ['艮', 'earth'], kun: ['坤', 'earth'] };

function placeOracle({ o, C, ok, top, nLat, S, rS, rE, discs }) {
      // 太极 → 两仪 → 四象 → 八卦: start near the top pole, yin and yang on the top half, the four images and the
      // eight trigrams on the bottom half, the trigrams in the Fu Xi circle (乾 opposite 坤, 离 opposite 坎)
      const th0 = -Math.PI / 2, rP = (o.stopSize ?? 3) / S / 2, used = new Set();
      const near = (az, z, half) => { const t = [Math.sqrt(1 - z * z) * Math.cos(az), Math.sqrt(1 - z * z) * Math.sin(az), z]; let b = -1, bd = -2;
        for (let i = 0; i < nLat; i++) if (ok[i] && top[i] === half && !used.has(i)) { const d = C[i][0] * t[0] + C[i][1] * t[1] + C[i][2] * t[2]; if (d > bd) { bd = d; b = i; } }
        used.add(b); return b; };
      const deg = a => th0 + a * Math.PI / 180;
      const lay = o.oracleLayout === 'kingwen' ? 'kingwen' : o.oracleLayout === 'wuxing' ? 'wuxing' : 'fuxi';
      discs.push({ node: near(deg(160), 0.86, true), r: rS, kind: 'start', name: '太极', key: 'taiji', paint: 'plain' });
      if (lay === 'wuxing') {
        // 河图: earth in the centre at the bottom pole, wood east, fire south, metal west, water north
        discs.push({ node: near(deg(0), -0.97, false), r: rP, kind: 'stop', name: '土', key: 'tu', paint: 'earth' });
        for (const [a, nm, k, c] of [[90, '木', 'mu', 'wood'], [0, '火', 'huo', 'fire'], [270, '金', 'jin', 'metal'], [180, '水', 'shui', 'water']]) discs.push({ node: near(deg(a), -0.55, false), r: rE, kind: 'end', name: nm, key: k, paint: c });
      } else {
        // Fu Xi (先天) or King Wen (后天) order around the bottom; the stops sit between the trigrams they lead to
        const ang = lay === 'fuxi' ? { qian: 0, dui: 45, li: 90, zhen: 135, kun: 180, gen: 225, kan: 270, xun: 315 } : { li: 0, xun: 45, zhen: 90, gen: 135, kan: 180, qian: 225, dui: 270, kun: 315 };
        const mid = (a, b) => { const x = Math.cos(a * Math.PI / 180) + Math.cos(b * Math.PI / 180), y = Math.sin(a * Math.PI / 180) + Math.sin(b * Math.PI / 180); return Math.hypot(x, y) < 1e-6 ? a + 90 : Math.atan2(y, x) * 180 / Math.PI; };
        const IM = [['taiyang', '太阳', 'fire', 'qian', 'dui'], ['shaoyin', '少阴', 'metal', 'li', 'zhen'], ['shaoyang', '少阳', 'wood', 'xun', 'kan'], ['taiyin', '太阴', 'water', 'gen', 'kun']];
        const imA = IM.map(q => mid(ang[q[3]], ang[q[4]]));
        // 后天 (King Wen) is one road through the year in the order of the Shuo Gua: 帝出乎震 … 成言乎艮; no yin-yang or image stops
        if (lay === 'fuxi') { discs.push({ node: near(deg(mid(imA[0], imA[1])), 0.42, true), r: rP, kind: 'stop', name: '阳', key: 'yang', paint: 'metal' }, { node: near(deg(mid(imA[2], imA[3])), 0.42, true), r: rP, kind: 'stop', name: '阴', key: 'yin', paint: 'water' });
          IM.forEach((q, i) => discs.push({ node: near(deg(imA[i]), -0.4, false), r: rP, kind: 'stop', name: q[1], key: q[0], paint: q[2] })); }
        for (const k of ['qian', 'dui', 'li', 'zhen', 'xun', 'kan', 'gen', 'kun']) discs.push({ node: near(deg(ang[k]), -0.8, false), r: rE, kind: 'end', name: TRI[k][0], key: k, paint: TRI[k][1], ang: ang[k] });
        if (o.oracleLinks === 'hub' || o.oracleLinks === 'both') discs.push({ node: near(deg(0), -0.99, false), r: rP, kind: 'stop', name: '中', key: 'zhong', paint: 'earth' });
      }
    }
function oracleTree({ o, discs, C, nbr, rnd, rt, rb, azOf, footAt, PR, rimEdge, edges, stubs }) {
  let solSeqs = [], marks = {}, oracleFailed = false, oracleLegs = 0, linksMade = 0, linksAsked = 0;
    const D = Object.fromEntries(discs.map(d => [d.key, d.node])), discSet = new Set(discs.map(d => d.node));
    const azT = th => rt.reduce((b, c) => (Math.cos(azOf(C[c]) - th) > Math.cos(azOf(C[b]) - th) ? c : b), rt[0]);
    const azB = th => rb.reduce((b, c) => (Math.cos(azOf(C[c]) - th) > Math.cos(azOf(C[b]) - th) ? c : b), rb[0]);
    const wx = 'tu' in D, kw = !wx && !('yang' in D), one = wx || kw;
    const thY = wx ? -Math.PI / 2 + Math.PI / 4 : kw ? Math.atan2(C[D.zhen][1], C[D.zhen][0]) : Math.atan2(C[D.yang][1], C[D.yang][0]), thN = one ? thY + Math.PI : Math.atan2(C[D.yin][1], C[D.yin][0]);
    const TY = azT(thY), TN = azT(thN), BY = azB(thY), BN = azB(thN);
    const YEAR = ['zhen', 'xun', 'li', 'kun', 'dui', 'qian', 'kan', 'gen'];
    const legsDef = wx ? [['taiji', TY], [BY, 'tu'], ['tu', 'mu'], ['tu', 'huo'], ['tu', 'jin'], ['tu', 'shui']]
      : kw ? [['taiji', TY], [BY, 'zhen'], ...YEAR.slice(1).map((k, i) => [YEAR[i], k])]
      : [['taiji', 'yang'], ['taiji', 'yin'], ['yang', TY], ['yin', TN], [BY, 'taiyang'], [BY, 'shaoyin'], [BN, 'shaoyang'], [BN, 'taiyin'],
      ['taiyang', 'qian'], ['taiyang', 'dui'], ['shaoyin', 'li'], ['shaoyin', 'zhen'], ['shaoyang', 'xun'], ['shaoyang', 'kan'], ['taiyin', 'gen'], ['taiyin', 'kun']];
    const nTree = legsDef.length;
    // links between endings: the circle joins neighbours (the 先天 or 后天 ring, or the 五行 生 cycle), the hub joins each trigram to the centre
    const ends = discs.filter(d => d.kind === 'end'); if (!wx) ends.sort((a, b) => a.ang - b.ang);
    if (kw && (o.oracleLinks === 'circle' || o.oracleLinks === 'both')) legsDef.push(['gen', 'zhen', true]);   // the year closes: 艮 back to 震
    const L0 = o.oracleLinks || 'none';
    if (!wx && (L0 === 'hub' || L0 === 'both') && D.zhong != null) for (const d of ends) legsDef.push([d.key, 'zhong', true]);
    if (!kw && (L0 === 'circle' || L0 === 'both')) { const ring = wx ? ['mu', 'huo', 'jin', 'shui'].map(k => discs.find(d => d.key === k)) : ends; ring.forEach((d, i) => legsDef.push([d.key, ring[(i + 1) % ring.length].key, true])); }
    const nd = k => typeof k === 'number' ? k : D[k];
    let legs = null;
    for (let attempt = 0; attempt < 24 && !legs; attempt++) {
      const wt = new Map(), w = (a, b) => { const k = a < b ? a * 65536 + b : b * 65536 + a; if (!wt.has(k)) wt.set(k, 1 + 5 * rnd() ** 2); return wt.get(k); };
      const busy = new Set(one ? [TY, BY] : [TY, TN, BY, BN]), out = [];
      for (const [ka, kb, optional] of legsDef) {
        const a = nd(ka), b = nd(kb), dist = new Map([[a, 0]]), prev = new Map(), done = new Set(); let found = false;
        const pq = [[0, a]];
        while (pq.length) { let bi = 0; for (let i = 1; i < pq.length; i++) if (pq[i][0] < pq[bi][0]) bi = i; const [du, u] = pq.splice(bi, 1)[0];
          if (done.has(u)) continue; done.add(u); if (u === b) { found = true; break; }
          for (const v of nbr[u]) { if (v !== b && (busy.has(v) || discSet.has(v))) continue; const dv = du + w(u, v); if (dv < (dist.get(v) ?? 1e9)) { dist.set(v, dv); prev.set(v, u); pq.push([dv, v]); } } }
        if (!found) { if (optional) { out.push(null); continue; } break; }
        const path = [b]; while (path[path.length - 1] !== a) path.push(prev.get(path[path.length - 1])); path.reverse();
        for (const v of path) if (!discSet.has(v)) busy.add(v);
        out.push(path);
      }
      if (out.length === legsDef.length) legs = out;
    }
    if (legs) {
      const links = legs.slice(nTree).filter(Boolean); linksMade = links.length; linksAsked = legsDef.length - nTree; legs = legs.slice(0, nTree);
      const inTree = new Set(); for (const L of [...legs, ...links]) for (let i = 0; i < L.length; i++) { inTree.add(L[i]); if (i) edges.push([L[i - 1], L[i]]); }
      // the rest of the maze grows as dead ends off the roads, never off a disc
      const roots = [...inTree].filter(v => !discSet.has(v)); for (let i = roots.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [roots[i], roots[j]] = [roots[j], roots[i]]; }
      for (const r0 of roots) { const stack = [r0]; while (stack.length) { const u = stack[stack.length - 1]; const nx = nbr[u].filter(v => !inTree.has(v) && !discSet.has(v)); if (!nx.length) { stack.pop(); continue; } const v = nx[Math.floor(rnd() * nx.length)]; inTree.add(v); edges.push([u, v]); stack.push(v); } }
      const reach = o.rim ? PR : -rimEdge - 0.15;
      stubs.push([TY, footAt(azOf(C[TY]), 1, reach), 1], [BY, footAt(azOf(C[TY]), -1, reach), 1], [TN, footAt(azOf(C[TN]), 1, reach), 1], [BN, footAt(azOf(C[TN]), -1, reach), 1]);
      const L = legs;
      if (one) { stubs.splice(2, 2); solSeqs = [[...L[0], footAt(azOf(C[TY]), 1, reach), 'under', footAt(azOf(C[TY]), -1, reach), BY], ...L.slice(1), ...links]; }
      else solSeqs = [L[0], L[1], [...L[2], footAt(azOf(C[TY]), 1, reach), 'under', footAt(azOf(C[TY]), -1, reach), BY], [...L[3], footAt(azOf(C[TN]), 1, reach), 'under', footAt(azOf(C[TN]), -1, reach), BN], ...L.slice(4), ...links];
      oracleLegs = solSeqs.length - links.length;
      marks = { oracle: [], tunnels: one ? [footAt(azOf(C[TY]), 1, 0)] : [footAt(azOf(C[TY]), 1, 0), footAt(azOf(C[TN]), 1, 0)], steps: L.reduce((t, q) => t + q.length - 1, 0), layout: wx ? 'wuxing' : kw ? 'kingwen' : 'fuxi' };
    } else { o.route = 'tunnel'; discs.splice(1, discs.length - 2); oracleFailed = true; }
    return { solSeqs, marks, oracleFailed, oracleLegs, linksMade, linksAsked };
}

// ---------- grown forms, skins and handwork (December 2026) ----------
// Everything here only runs for the newer shapes, patterns and touches; designs saved before keep their old geometry exactly.
const clamp01 = t => Math.min(1, Math.max(0, t));
// extra form terms a shape may carry: belly (>0 low, <0 high), wing = flange along the seam ends at height wingY, flat = level base,
// dimple = hollow base, blunt = hollow around the tip, hook = bent tip, cheek = halves swelling away from the seam,
// two = conjoined twins (distance of the centres), rib = lobes, ribN of them, twist = lobes turning on the way up
const FORM0 = { belly: 0, wing: 0, wingY: 0, flat: 0, dimple: 0, blunt: 0, hook: 0, cheek: 0, two: 0, rib: 0, ribN: 0, twist: 0 };
const mixNum = (a, b, t) => Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * t) : a + (b - a) * t;
function resolveShape(o) {
  const A = SHAPES[o.shape]; if (!A) return null;
  const B = o.mixShape && o.mixShape !== 'none' && o.mixShape !== o.shape && o.mix > 0 ? SHAPES[o.mixShape] : null;
  const s = { ...FORM0, ...A }, b = B ? { ...FORM0, ...B } : null;
  if (b) { const t = clamp01(o.mix); for (const k of ['a', 'p', 'tip', 'taper', 'base', 'ears', 'belly', 'wing', 'wingY', 'flat', 'dimple', 'blunt', 'hook', 'cheek', 'two', 'rib', 'twist']) s[k] = mixNum(s[k], b[k], t); s.ribN = (t < 0.5 ? s.ribN || b.ribN : b.ribN || s.ribN); }
  const r = mulberry32(o.seed * 5381 + 77), v = () => (r() + r() - 1) * (o.vary || 0), used = B || A.grown || o.vary > 0;
  s.a = [s.a[0] * o.fWide * (1 + 0.10 * v()), s.a[1] * o.fTall * (1 + 0.13 * v()), s.a[2] * o.fThick * (1 + 0.09 * v())];
  s.tip = [Math.max(0, s.tip[0] * (1 + 0.7 * v()) + 0.10 * o.fTip), s.tip[1]];
  s.taper = Math.max(-0.1, s.taper + 0.09 * v()); s.belly += 0.45 * v() + o.fBelly; s.p = Math.max(1.7, s.p + 0.3 * v() + 1.6 * o.fSquare);
  s.wing = Math.max(0, s.wing * (1 + 0.5 * v()) + 0.16 * o.fWing); s.hook += 0.25 * v() + o.fHook; s.cheek += 0.03 * v();
  if (o.fRib > 0) { s.rib = 0.13 * o.fRib; s.ribN = Math.round(o.fRibN); } s.twist += o.fTwist; s.flat = clamp01(s.flat + 0.22 * o.fFlat); s.dimple += 0.10 * o.fFlat;
  const moved = o.fWide !== 1 || o.fTall !== 1 || o.fThick !== 1 || o.fTip || o.fBelly || o.fWing || o.fHook || o.fRib || o.fTwist || o.fFlat || o.fSquare;
  s.on = !!(used || moved); return s;
}
function grownRadius(s, x, y, z) {
  const [a, b, c] = s.a, q = s.p, ay = Math.abs(y), yy = y * (1 + s.base * Math.max(0, -y));
  const tp = 1 - s.taper * Math.max(0, y) ** 2 - 0.36 * s.belly * y * (1 - y * y);
  let e; const xr = x / (a * tp), zr = z / (c * tp), yr = yy / b;
  if (s.two > 0.01) {                                   // two walnuts grown together, seen from their common middle
    const w = 1 - 0.30 * Math.min(1, s.two / 0.5), A = xr * xr / (w * w) + yr * yr + zr * zr, C = s.two * s.two / (w * w) - 1, B = xr / w * s.two / w, D = Math.sqrt(Math.max(0, B * B - A * C));
    const t1 = (B + D) / A, t2 = (-B + D) / A, k = 0.035; e = Math.max(t1, t2) + k * Math.log(1 + Math.exp(-Math.abs(t1 - t2) / k));
  } else e = Math.pow(Math.pow(xr * xr + zr * zr, q / 2) + Math.pow(Math.abs(yr), q), -1 / q);
  if (s.flat > 0 && y < -0.05) { const lv = b * (1 - s.flat) / -y, k = 0.05; e -= k * Math.log(1 + Math.exp(Math.min(40, (e - lv) / k))); }   // soft level cut
  const td = norm([0.08 + 0.55 * s.hook, 1, -0.05]), ca = Math.min(1, x * td[0] + y * td[1] + z * td[2]);
  e += s.tip[0] * Math.exp(-(1 - ca) / s.tip[1]);
  if (s.blunt) e -= s.blunt * Math.exp(-((Math.acos(Math.min(1, ca)) / 0.42) ** 2));
  if (s.dimple) e -= s.dimple * Math.exp(-((Math.acos(Math.min(1, -y * 1 < -1 ? 1 : -y)) / 0.36) ** 2));
  e += s.ears * Math.pow(Math.abs(x), 6);
  if (s.wing) e += s.wing * Math.pow(Math.abs(x), 2.5) * Math.exp(-((z / 0.30) ** 2)) * Math.exp(-(((y - s.wingY) / 0.55) ** 2));
  if (s.cheek) e += s.cheek * (sstep(Math.abs(z) / 0.55) - 0.5);
  if (s.rib && s.ribN) { const ph = Math.atan2(z, x) + s.twist * 1.6 * y; e += s.rib * (Math.sqrt(0.5 + 0.5 * Math.cos(s.ribN * ph) + 0.02) - 0.62) * Math.pow(Math.max(0, 1 - ay * ay), 0.6); }
  return e;
}
// ---------- skins ----------
// every pattern is a place in the same space, so the sliders can walk from any one to any other:
// ridge = network of ridges, fold = meandering folds, nod = raised grains, pit = hollows; flow = running from base to tip,
// broken = ridges that stop and start, rw = ridge width, sharp = crest, fine = small veins and wood grain, uneven = strong and calm places
const SKINS = {
  shell:   { ridge: 0,   fold: .10, nod: 0,   pit: 0,   flow: .90, broken: .30, rw: .45, sharp: .45, fine: .30, uneven: .45, long: 1 },
  gorge:   { ridge: .62, fold: .60, nod: 0,   pit: .10, flow: .45, broken: .20, rw: .62, sharp: .25, fine: .45, uneven: .45, long: .70 },
  dragon:  { ridge: .85, fold: .30, nod: 0,   pit: 0,   flow: .92, broken: .28, rw: .50, sharp: .40, fine: .50, uneven: .35, long: .72 },
  net:     { ridge: 1.0, fold: 0,   nod: 0,   pit: .15, flow: .25, broken: .06, rw: .42, sharp: .45, fine: .35, uneven: .20, long: .40 },
  stars:   { ridge: .10, fold: .12, nod: 1.0, pit: 0,   flow: .12, broken: .10, rw: .50, sharp: .30, fine: .35, uneven: .30, long: .30 },
  sinew:   { ridge: .55, fold: .85, nod: 0,   pit: 0,   flow: .80, broken: .10, rw: .80, sharp: .12, fine: .30, uneven: .55, long: .75 },
  thorn:   { ridge: .95, fold: .20, nod: .12, pit: 0,   flow: .88, broken: .55, rw: .38, sharp: .80, fine: .60, uneven: .30, long: .70 },
  veins:   { ridge: .60, fold: .12, nod: 0,   pit: .35, flow: .55, broken: .25, rw: .22, sharp: .60, fine: .40, uneven: .30, long: .85 },
  black:   { ridge: .70, fold: .55, nod: .20, pit: 0,   flow: .70, broken: .48, rw: .70, sharp: .55, fine: .75, uneven: .40, long: .70 },
  pits:    { ridge: .10, fold: .22, nod: 0,   pit: 1.0, flow: .40, broken: .10, rw: .50, sharp: .30, fine: .30, uneven: .30, long: .45 },
  calm:    { ridge: .12, fold: .35, nod: 0,   pit: .12, flow: .85, broken: .30, rw: .60, sharp: .10, fine: .22, uneven: .60, long: .80 },
};
const SKIN_KEYS = { ridge: 'sRidge', fold: 'sFold', nod: 'sNod', pit: 'sPit', flow: 'sFlow', broken: 'sBroken', rw: 'sWidth', sharp: 'sSharp', fine: 'sFine', uneven: 'sUneven', long: 'sLong' };
const SKIN_DEPTH = { shell: 1.5, gorge: 2.8, dragon: 2.5, net: 2.0, stars: 1.7, sinew: 2.7, thorn: 2.3, veins: 1.3, black: 2.3, pits: 2.0, calm: 0.9 };
// cells scattered in space: returns [distance to the nearest wall, distance to the nearest centre, id], both in cell units
function makeCells(seed) {
  const s0 = Math.imul(seed | 0, 0x9E3779B1);
  const h = (i, j, k) => { let t = Math.imul(i, 0x8da6b343) ^ Math.imul(j, 0xd8163841) ^ Math.imul(k, 0xcb1ab31f) ^ s0; t = Math.imul(t ^ t >>> 15, 0x2c1b3c6d); t = Math.imul(t ^ t >>> 12, 0x297a2d39); return (t ^ t >>> 15) >>> 0; };
  const cx = new Float64Array(27), cy = new Float64Array(27), cz = new Float64Array(27), cd = new Float64Array(27), out = [0, 0, 0];
  return (x, y, z) => {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); let n = 0, b = 0, bd = 1e9, id = 0;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) {
      const q = h(X + i, Y + j, Z + k), px = X + i + 0.1 + 0.8 * (q & 1023) / 1023, py = Y + j + 0.1 + 0.8 * ((q >>> 10) & 1023) / 1023, pz = Z + k + 0.1 + 0.8 * ((q >>> 20) & 1023) / 1023;
      const d = (px - x) ** 2 + (py - y) ** 2 + (pz - z) ** 2; cx[n] = px; cy[n] = py; cz[n] = pz; cd[n] = d; if (d < bd) { bd = d; b = n; id = q; } n++; }
    let w = 1e9; for (let i = 0; i < 27; i++) { if (i === b) continue; const l = Math.sqrt((cx[i] - cx[b]) ** 2 + (cy[i] - cy[b]) ** 2 + (cz[i] - cz[b]) ** 2), e = (cd[i] - bd) / (2 * l || 1); if (e < w) w = e; }
    out[0] = w; out[1] = Math.sqrt(bd); out[2] = id; return out; };
}
// relief of a grown skin at unit direction (x, y, z), roughly -1..1; AX = axis from base to tip
function makeSkin(o, noise, tw, AX) {
  const K = {}; for (const k in SKIN_KEYS) K[k] = clamp01(o[SKIN_KEYS[k]] ?? (k === 'long' ? 0 : SKINS.gorge[k]));
  let sk = 0; for (const c of o.shape || '') sk = (sk * 33 + c.charCodeAt(0)) % 9973; const tseed = o.seed * 31 + 5 + sk * 17, cA = makeCells(tseed), cB = makeCells(tseed + 911), cC = makeCells(tseed + 4242 + 97 * (o.twin || 0));
  const sim = tw ? clamp01(o.similar ?? 0.35) : 1, shift = tw ? (1 - sim) * 0.55 : 0;      // twin B: the same skin, pushed about; the less alike, the further
  const f = 4.1 / (o.foldSize || 1), st = (1 - 0.80 * K.flow) * (1 - 0.45 * K.long), HP = Math.PI / 2, w1 = 0.10 + 0.34 * K.rw, crest = 0.7 + 1.5 * K.sharp;
  const ridgeOf = (d, w) => { const u = Math.min(1, d / w), soft = 1 - u * u * (3 - 2 * u), sharp = (1 - u) ** crest; return soft + (sharp - soft) * K.sharp; };
  // long furrows: they run from the tip to the base, wander a little, meet, and send out finer ones.
  // The space is a ring around the axis, squeezed along it; the ring narrows toward the ends, so lines join there.
  const cD = makeCells(tseed + 7007), F1 = 0.80 * f, wide = 0.75 + 0.7 * K.rw, cut = (d, w) => { const u = Math.min(1, d / w); return (1 - u * u) ** 2; };
  const lines = (x, y, z, soft) => {
    const h = Math.max(-1, Math.min(1, x * AX[0] + y * AX[1] + z * AX[2])), lat = Math.asin(h), ex = x - h * AX[0], ey = y - h * AX[1], ez = z - h * AX[2], el = Math.hypot(ex, ey, ez) || 1e-6;
    const ro = Math.pow(el, 0.5) / el, b1 = 0.15, b2 = 0.012, s1 = shift ? shift * 0.5 : 0;
    let wx = b1 * noise(x * 1.7 + 51, y * 1.7, z * 1.7, 2) + b2 * noise(x * 8 + 13, y * 8, z * 8, 2), wz = b1 * noise(x * 1.7, y * 1.7 + 37, z * 1.7, 2) + b2 * noise(x * 8, y * 8 + 17, z * 8, 2);
    if (s1) { wx += s1 * tw(x * 1.7 + 5, y * 1.7, z * 1.7, 2); wz += s1 * tw(x * 1.7, y * 1.7 + 5, z * 1.7, 2); }
    const qx = ex * ro + wx, qy = ey * ro, qz = ez * ro + wz, at = (c, F, st, k) => { const a = lat * st * F + k; return c(qx * F + AX[0] * a, qy * F + AX[1] * a, qz * F + AX[2] * a)[0]; };
    const n1 = noise(x * 2.3 + 71, y * 2.3, z * 2.3, 2), n2 = noise(x * 3.1 + 5, y * 3.1 + 91, z * 3.1, 2);
    const v1 = cut(at(cD, F1, 0.15, 0), 0.17 * wide * (soft ? 1.5 : 1)) * (0.40 + 0.60 * sstep((n1 + 0.75 - 0.6 * K.broken) / 0.4));
    const v2 = cut(at(cD, F1 * 1.75, 0.22, 31), 0.17 * wide * (soft ? 1.5 : 1)) * sstep((n2 + 0.45 - 0.4 * K.broken) / 0.4);
    const end = 1 - 0.75 * sstep((Math.abs(h) - 0.86) / 0.12);      // calm where they meet
    if (soft) return -(v1 + 0.45 * v2) * end;
    const v3 = cut(at(cD, F1 * 3.0, 0.30, 67), 0.20) * sstep((noise(x * 4.7, y * 4.7, z * 4.7 + 23, 1) + 0.25) / 0.5);
    return (0.30 - v1 - 0.50 * v2 * (1 - 0.5 * v1) - (0.10 + 0.22 * K.fine) * v3 * (1 - 0.7 * Math.max(v1, v2)) + 0.06 * noise(x * 3.3 + 9, y * 3.3, z * 3.3 + 40, 2)) * end; };
  const skin = (x, y, z) => {
    const h = Math.max(-1, Math.min(1, x * AX[0] + y * AX[1] + z * AX[2])), lat = Math.asin(h), al = Math.abs(lat) / HP;
    const lat2 = Math.sign(lat) * HP * (st * al + (1 - st) * Math.pow(al, 5));
    const ex = x - h * AX[0], ey = y - h * AX[1], ez = z - h * AX[2], el = Math.hypot(ex, ey, ez) || 1, cl = Math.cos(lat2) / el, sl = Math.sin(lat2);
    let mx = ex * cl + sl * AX[0], my = ey * cl + sl * AX[1], mz = ez * cl + sl * AX[2];
    if (shift) { mx += shift * tw(x * 1.7, y * 1.7, z * 1.7, 2); my += shift * tw(x * 1.7 + 9, y * 1.7, z * 1.7, 2); mz += shift * tw(x * 1.7, y * 1.7 + 9, z * 1.7, 2); }
    // wander: large slow bends, then small nervous ones
    const a1 = 0.16, a2 = 0.030;
    const wx = a1 * noise(x * 1.9 + 1.7, y * 1.9, z * 1.9, 2) + a2 * noise(x * 7 + 3, y * 7, z * 7, 2), wy = a1 * noise(x * 1.9, y * 1.9 + 8.3, z * 1.9, 2) + a2 * noise(x * 7, y * 7 + 3, z * 7, 2), wz = a1 * noise(x * 1.9, y * 1.9, z * 1.9 + 4.4, 2) + a2 * noise(x * 7, y * 7, z * 7 + 3, 2);
    const px = (mx + wx) * f, py = (my + wy) * f, pz = (mz + wz) * f;
    const place = noise(x * 1.5 + 21, y * 1.5, z * 1.5, 2), force = 1 + K.uneven * 0.75 * Math.max(-1, Math.min(1, place * 1.6));
    let r = 0, body = 0;
    if (K.ridge > 0) { const c = cA(px, py, pz); let g = ridgeOf(c[0], w1);
      const gap = noise(px * 0.8 + 40, py * 0.8, pz * 0.8, 2) * 1.5 + 0.55 - K.broken * 1.15; g *= 0.18 + 0.82 * sstep(gap / 0.35 + 0.5);      // ridges fade out and start again
      g *= 0.78 + 0.30 * noise(px * 0.45 + 11, py * 0.45, pz * 0.45, 1); body = g; r += K.ridge * (g - 0.42); }
    if (K.fold > 0) { const v = noise(px * 0.42 + 3.1, py * 0.42, pz * 0.42, 1) * 1.9, v2 = noise(px * 0.88 + 31, py * 0.88, pz * 0.88, 1) * 1.9, n1 = Math.max(0, 1 - Math.sqrt(v * v + 0.018 + 0.05 * (1 - K.sharp))) ** (1.0 + 0.6 * K.sharp), n2 = Math.max(0, 1 - Math.sqrt(v2 * v2 + 0.03)) ** 1.2;
      const g = 0.74 * n1 + 0.36 * n2 * (0.35 + 0.65 * n1); body = Math.max(body, g); r += K.fold * 1.05 * (g - 0.55); }
    if (K.nod > 0) { const c = cB(px * 1.45 + 7, py * 1.45, pz * 1.45), big = 0.62 + 0.38 * ((c[2] >>> 7 & 255) / 255), u = Math.min(1, c[1] / (0.62 * big)), g = Math.pow(Math.max(0, 1 - u * u), 0.9 - 0.3 * K.sharp + 0.5) * big; body = Math.max(body, g * 0.9); r += K.nod * 1.15 * (g - 0.35); }
    if (K.pit > 0) { const c = cC(px * 1.35 + 19, py * 1.35, pz * 1.35), big = 0.35 + 0.65 * ((c[2] >>> 9 & 255) / 255), u = Math.min(1, c[1] / (0.56 * big + 0.08)), g = (1 - u * u) ** 1.5 * big; r -= K.pit * 1.25 * (g - 0.18); body -= 0.4 * K.pit * g; }
    if (K.fine > 0) {      // small veins crossing the valleys, then grain running with the flow, quiet on the worn crests
      const c = cC(px * 2.7 + 3, py * 2.7, pz * 2.7), low = 1 - 0.65 * clamp01(body), g = ridgeOf(c[0], 0.20) * (0.35 + 0.65 * sstep(noise(px * 1.3 + 60, py * 1.3, pz * 1.3, 1) * 2 + 0.5));
      const grain = noise(mx * f * 6.5 + 9, my * f * 6.5, mz * f * 6.5, 2), c2 = cB(px * 5.2 + 50, py * 5.2, pz * 5.2), hole = Math.max(0, 1 - (c2[1] / 0.34) ** 2);
      r += K.fine * (0.34 * low * (g - 0.22) + 0.075 * grain - 0.13 * low * hole * hole); }
    if (K.long > 0) r = r * (1 - 0.72 * K.long) * (1 - 0.7 * K.long * sstep((Math.abs(h) - 0.86) / 0.12)) + 1.25 * K.long * lines(x, y, z);
    // folds gather toward the base, the tip is drawn out and calmer
    return r * force * (1 + 0.20 * Math.max(0, -h)) * (1 - 0.35 * sstep((h - 0.80) / 0.18)); };
  skin.lines = lines; skin.long = K.long; return skin;
}
// ---------- worlds made by rules ----------
function makeCraters(seed, n, r0, pw, rmax, extra = []) {
  const rr = mulberry32(seed), cr = extra.slice();
  for (let k = 0; k < n; k++) { const zz = rr() * 2 - 1, ph = rr() * TAU, q = Math.sqrt(1 - zz * zz), r = r0 * Math.pow(1 - rr(), -pw); if (r > rmax) continue; cr.push([q * Math.cos(ph), q * Math.sin(ph), zz, r, rr()]); }
  cr.sort((a, b) => b[3] - a[3]);
  return (x, y, z, h, amp = 1) => { for (let k = 0; k < cr.length; k++) { const c = cr[k], r = c[3], ct = x * c[0] + y * c[1] + z * c[2]; if (ct < 1 - 2.42 * r * r) continue;
      const d = Math.acos(Math.min(1, ct)) / r, dep = amp * 0.55 * Math.pow(r / 0.1, 0.55); if (d > 2.2) continue;
      if (d < 1) { let bowl = -dep * (1 - d * d); if (r > 0.12) bowl = Math.max(bowl, -dep * 0.62); if (r > 0.07 && r < 0.2) bowl += dep * 0.35 * Math.exp(-((d / 0.18) ** 2)); h = h * (0.35 + 0.65 * d * d) + bowl; }
      h += dep * 0.32 * Math.exp(-(((d - 1) / 0.16) ** 2)) + (d > 1 ? dep * 0.08 * Math.exp(-(d - 1) * 2.2) * (0.6 + 0.4 * c[4]) : 0); }
    return h; };
}
function makeWorld(o, noise) {
  const rr = mulberry32(o.seed * 7001 + 13), size = o.foldSize || 1, rdir = () => { const z = rr() * 2 - 1, p = rr() * TAU, q = Math.sqrt(1 - z * z); return [q * Math.cos(p), q * Math.sin(p), z]; };
  if (o.shape === 'europa') {        // ice: long double ridges along great and small circles, over a faint jumble of plates
    const L = []; for (let k = 0; k < Math.round(34 / size); k++) L.push([...rdir(), (rr() - 0.5) * 0.7, (0.017 + 0.024 * rr() ** 2) * size, 0.35 + 0.65 * rr(), rr() * 40, rdir(), 0.2 + 1.1 * rr()]);
    const cells = makeCells(o.seed + 5), cr = makeCraters(o.seed * 31 + 3, 14, 0.03, 0.3, 0.09);
    return (x, y, z) => { const wa = 0.05 * noise(x * 3 + 2, y * 3, z * 3, 3), wb = 0.05 * noise(x * 3, y * 3 + 7, z * 3, 3); let h = 0.10 * noise(x * 5, y * 5, z * 5, 3);
      const ch = sstep(noise(x * 1.4 + 5, y * 1.4, z * 1.4, 2) * 2.2 - 0.25); if (ch > 0) { const c = cells(x * 11 + wa * 20, y * 11, z * 11), up = ((c[2] >>> 5 & 255) / 255 - 0.5); h += ch * (0.55 * up * sstep(c[0] / 0.12) - 0.35 * (1 - sstep(c[0] / 0.12))); }
      for (const l of L) { const s = x * l[0] + y * l[1] + z * l[2] - l[3] + wa + wb * 0.6, u = s / l[4]; if (u > 5 || u < -5) continue; const e = sstep((x * l[7][0] + y * l[7][1] + z * l[7][2] + l[8]) / 0.3); h += e * l[5] * (0.95 * (Math.exp(-((u - 1.15) ** 2) * 1.6) + Math.exp(-((u + 1.15) ** 2) * 1.6)) - 0.75 * Math.exp(-u * u * 2.2)); }
      return cr(x, y, z, h, 0.5); }; }
  if (o.shape === 'io') {            // fire: flat-floored volcanic hollows with lava lobes around them, lone block mountains, no impact craters
    const V = [], M = []; for (let k = 0; k < Math.round(70 / size); k++) V.push([...rdir(), (0.045 + 0.15 * rr() ** 2.5) * size, rr() * 50, 0.5 + 0.5 * rr()]); for (let k = 0; k < 16; k++) M.push([...rdir(), 0.05 + 0.08 * rr(), rr() * 50]);
    return (x, y, z) => { let h = 0.26 * noise(x * 2.4, y * 2.4, z * 2.4, 4) + 0.10 * noise(x * 9, y * 9, z * 9, 3), t = noise(x * 1.7 + 9, y * 1.7, z * 1.7, 3) * 5; h += 0.10 * (Math.round(t) + Math.max(-0.5, Math.min(0.5, (t - Math.round(t)) * 1)) ** 3 * 4);
      for (const m of M) { const c = x * m[0] + y * m[1] + z * m[2]; if (c < 0.93) continue; const d = Math.acos(Math.min(1, c)) / m[3] * (1 + 0.55 * noise(x * 9 + m[4], y * 9, z * 9, 2)); if (d < 1) h += 1.15 * (1 - d) ** 0.8 * (0.8 + 0.5 * noise(x * 16, y * 16, z * 16, 2)); }
      for (const v of V) { const c = x * v[0] + y * v[1] + z * v[2]; if (c < 0.7) continue; const an = Math.acos(Math.min(1, c)) / v[3], w = 0.32 * noise(x * 6 + v[4], y * 6, z * 6, 2), d = an * (1 + w), lob = an * (0.42 + 0.35 * noise(x * 8 + v[4] + 3, y * 8, z * 8, 3)); h += 0.42 * v[5] * (1 - sstep((lob - 0.72) / 0.10)); if (d < 1.25) h -= v[5] * 1.0 * (1 - sstep((d - 0.78) / 0.24)) - 0.18 * Math.exp(-(((d - 1.08) / 0.1) ** 2)); }
      return h; }; }
  if (o.shape === 'phobos') {        // a small worn body: one huge crater facing you, beaded grooves sweeping away from it
    const S0 = norm([0.62, -0.78, 0.05]), cr = makeCraters(o.seed * 31 + 9, Math.round(300 / size), 0.028, 0.55, 0.24, [[...S0, 0.36, 0.5]]), e1 = norm(cross(S0, [0, 0, 1])), e2 = cross(S0, e1);
    return (x, y, z) => { const c = x * S0[0] + y * S0[1] + z * S0[2], an = Math.acos(Math.max(-1, Math.min(1, c))), u = x * e1[0] + y * e1[1] + z * e1[2] + 0.03 * noise(x * 3, y * 3, z * 3, 2), v = x * e2[0] + y * e2[1] + z * e2[2];
      const s = v / 0.105 + 0.6 * noise(x * 1.1 + 8, y * 1.1, z * 1.1, 1) + 0.25 * noise(x * 2, y * 2, z * 2, 1), k = Math.round(s), on = sstep((an - 0.42) / 0.12) * sstep((2.5 - an) / 0.4) * sstep(noise(k * 7.37 + 0.4, u * 1.3, 2, 1) * 3 + 0.25), bead = 0.65 + 0.35 * Math.cos(u * 62 + k * 2.1);
      return cr(x, y, z, 0.35 * noise(x * 1.8, y * 1.8, z * 1.8, 4) - 0.42 * on * bead * Math.exp(-(((s - k) / 0.17) ** 2)), 0.9); }; }
  // an unknown world: every seed draws its own geology
  const w = () => Math.max(0, rr() * 1.5 - 0.35), G = { mt: w(), can: w(), cr: w(), dune: w() * 0.8, cap: w() * 0.8, plate: w() }; let top = Object.keys(G).reduce((a, b) => G[b] > G[a] ? b : a); G[top] = Math.max(G[top], 0.9);
  const cr = makeCraters(o.seed * 31 + 21, Math.round(260 * G.cr / size), 0.026, 0.6, 0.34), cells = makeCells(o.seed + 88), wind = rdir(), f = 1 / size, sea = -0.1 + 0.5 * (rr() - 0.5);
  return (x, y, z) => { const wx = 0.35 * noise(x * 1.6 + 4, y * 1.6, z * 1.6, 3), wy = 0.35 * noise(x * 1.6, y * 1.6 + 4, z * 1.6, 3), land = noise(x * 1.2 * f + wx, y * 1.2 * f + wy, z * 1.2 * f + 30, 4), up = sstep((land - sea) / 0.35); let h = 0.55 * up + 0.25 * land;
    if (G.mt > 0) { let s = 0, a = 1, q = 3 * f, pv = 1; for (let i = 0; i < 4; i++) { const n = (1 - Math.min(1, Math.abs(noise(x * q + wx * 2 + i * 9, y * q + wy * 2, z * q, 1)) * 1.9)) ** 2; s += a * n * pv; pv = n; a *= 0.52; q *= 2.05; } h += G.mt * 0.85 * s * (0.15 + 0.85 * up); }
    if (G.can > 0) { const v = Math.abs(noise(x * 1.9 * f + wx * 1.5 + 50, y * 1.9 * f + wy * 1.5, z * 1.9 * f, 4)), v2 = Math.abs(noise(x * 4 * f + wx * 2, y * 4 * f + wy * 2 + 50, z * 4 * f, 3)); h -= G.can * (0.95 * (1 - sstep(v / 0.10)) + 0.4 * (1 - sstep(v2 / 0.09)) * (1 - sstep(v / 0.5))); }
    if (G.dune > 0) { const s = (x * wind[0] + y * wind[1] + z * wind[2]) * 23 * f + 5 * noise(x * 2.5, y * 2.5, z * 2.5, 3), u = s - Math.floor(s); h += G.dune * 0.34 * (u < 0.72 ? sstep(u / 0.72) : 1 - sstep((u - 0.72) / 0.28)) * (1 - up) * sstep(noise(x * 1.4 + 70, y * 1.4, z * 1.4, 2) * 2 + 0.7); }
    if (G.plate > 0) { const c = cells(x * 3.1 * f + wx * 1.4, y * 3.1 * f + wy * 1.4, z * 3.1 * f); h += G.plate * (0.45 * ((c[2] >>> 6 & 255) / 255 - 0.5) + 0.55 * Math.exp(-((c[0] / 0.07) ** 2))); }
    if (G.cap > 0) { const t = (Math.abs(z) - 0.74 + 0.06 * noise(x * 4, y * 4, z * 4, 3)) / 0.05; if (t > 0) h = h * 0.4 + G.cap * 0.16 * (Math.floor(t) + sstep((t - Math.floor(t)) / 0.3)); }
    return G.cr > 0 ? cr(x, y, z, h, 0.8) : h; };
}
// ---------- work by hand ----------
// a touch: { t, pts: [[x, y, z], ...] unit directions from the heart of the walnut, r and m in fired mm, a in degrees, w = walnut A (0) or B (1) }
const TOUCH = { press: 1, pull: 1, pinch: 1, flat: 1, knife: 1, crater: 1, deepen: 1, rub: 1 };
function applyTouches(list, W, nv, R0, S, groove, base, mask) {
  const hump = u => u >= 1 ? 0 : (1 - u * u) ** 2;
  for (const t of list.slice(0, 80)) {
    if (!t || !TOUCH[t.t] || !Array.isArray(t.pts) || !t.pts.length || !(t.r > 0)) continue;
    const r = t.r / S, m = t.m / S, A = t.pts.map(q => norm(q)), n = A[0], ref = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], e1 = norm(cross(ref, n)), e2 = cross(n, e1), an = (t.a || 0) * Math.PI / 180;
    const T = [0, 1, 2].map(i => e1[i] * Math.cos(an) + e2[i] * Math.sin(an)), B = cross(n, T);
    let line = A; if (t.t === 'knife' && A.length === 1) { line = []; for (let i = -4; i <= 4; i++) { const s = i / 4 * 2.4 * r / R0; line.push(norm([0, 1, 2].map(k => n[k] + T[k] * s))); } }
    const len = [0]; for (let i = 1; i < line.length; i++) len.push(len[i - 1] + Math.hypot(...[0, 1, 2].map(k => line[i][k] - line[i - 1][k])) * R0); const Lt = len[len.length - 1];
    const reach = r * (t.t === 'crater' ? 2.2 : t.t === 'press' || t.t === 'flat' ? 1.6 : t.t === 'knife' ? 1.6 : 1.05);
    let level = 0; if (t.t === 'flat') { let s = 0, w = 0; for (let i = 0; i < nv; i++) { const d = Math.hypot(W[i * 3] - n[0], W[i * 3 + 1] - n[1], W[i * 3 + 2] - n[2]) * R0; if (d < r * 0.5) { s += base[i] + groove[i]; w++; } } if (!w) continue; level = s / w - m; }
    for (let i = 0; i < nv; i++) { if (!mask[i]) continue; const x = W[i * 3], y = W[i * 3 + 1], z = W[i * 3 + 2]; let d = 1e9, s = 0;
      if (line.length === 1) { d = Math.hypot(x - n[0], y - n[1], z - n[2]) * R0; }
      else for (let k = 0; k + 1 < line.length; k++) { const a = line[k], b = line[k + 1], ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], l2 = ux * ux + uy * uy + uz * uz || 1e-12, f = clamp01(((x - a[0]) * ux + (y - a[1]) * uy + (z - a[2]) * uz) / l2), q = Math.hypot(x - a[0] - ux * f, y - a[1] - uy * f, z - a[2] - uz * f) * R0; if (q < d) { d = q; s = len[k] + (len[k + 1] - len[k]) * f; } }
      if (d > reach) continue; const u = d / r, w = mask[i]; let g = 0;
      if (t.t === 'press') g = -m * hump(u) + 0.13 * m * Math.exp(-(((u - 1.06) / 0.18) ** 2));
      else if (t.t === 'pull') g = m * Math.pow(hump(u), 1.25);
      else if (t.t === 'pinch') { const q = Math.abs(x * B[0] + y * B[1] + z * B[2]) * R0 / r; g = (m * Math.exp(-((q / 0.22) ** 2)) - 0.4 * m * Math.exp(-(((q - 0.58) / 0.24) ** 2))) * hump(u); }
      else if (t.t === 'knife') { const e = Lt > 0 ? sstep(Math.min(s, Lt - s) / Math.min(Lt * 0.3, r * 2.5) + 0.03) : 1, q = d / (0.5 * r); g = (-m * Math.pow(Math.max(0, 1 - q), 0.85) + 0.18 * m * Math.exp(-(((q - 1.4) / 0.55) ** 2))) * e; }
      else if (t.t === 'crater') g = (u < 1 ? Math.max(-m * (1 - u * u), -0.7 * m) + (t.r > 3 ? 0.25 * m * Math.exp(-((u / 0.17) ** 2)) : 0) : 0) + 0.30 * m * Math.exp(-(((u - 1) / 0.17) ** 2)) + (u > 1 ? 0.07 * m * Math.exp(-(u - 1) * 2.2) : 0);
      else if (t.t === 'rub') { groove[i] *= 1 - w * Math.min(1, 1.5 * hump(u * 0.95)) * clamp01(m * S / 2); continue; }
      else if (t.t === 'deepen') { groove[i] *= 1 + w * hump(u * 0.95) * 0.6 * m * S; continue; }
      else if (t.t === 'flat') { const c = x * n[0] + y * n[1] + z * n[2]; if (c <= 0.2) continue; const R = base[i] + groove[i], P = level / c + 3 * r * Math.max(0, u - 1) ** 2, k = 0.18 / S, e = R - P; g = e < -8 * k ? 0 : -k * Math.log(1 + Math.exp(Math.min(40, e / k))); }
      groove[i] += g * w; }
  }
}

async function generate(opts, onProgress = () => {}) {
  const o = { ...DEFAULTS, ...opts }; const signal = o.signal; delete o.signal; const BMAP = o.bodyMap || null; delete o.bodyMap; delete o.moonMap; const wantHd = !!o.hd; delete o.hd;
  const chk = async () => { await tick(); if (signal && signal.cancelled) throw new Error('cancelled'); };
  let rnd = mulberry32(o.seed * 9973 + 17); const noise = makeNoise(rnd);
  if (o.twin) rnd = mulberry32(o.seed * 6007 + 331 * o.twin);   // twin B: same body, its own maze
  const S = 1 - o.shrink / 100, target = o.fired / S;
  const R0 = target / 2 * 0.93;
  const CD = o.depth / S, PR = o.width * o.spacing;
  const flatRim = o.rim && o.rimStyle === 'flat';
  const crease = o.rim && o.parts === 4;
  const FR = flatRim ? flatRimProfile(o.rimWidth / S / 2, o.rimHeight / S, Math.max(0, o.bead ?? 0.15) / S, Math.max(0.05, o.shoulder ?? 2.5) / S, crease, o.shape === 'saturn' ? 1 / S : 0) : null;
  const ridge = !!o.rim && o.rimStyle === 'ridge', ridgeW = ridge ? Math.max(0.35, o.rimWidth / S / 2) : 0;
  const rimHalf = !o.rim ? 0 : flatRim ? FR.half : o.rimWidth / S / 2, rimH = o.rim ? o.rimHeight / S : 0;
  const rimF = flatRim ? FR.f : rimProfile(rimHalf, rimH, crease);
  const rimEdge = flatRim ? FR.start : rimHalf;     // where grooves and wrinkles may begin
  onProgress('Building surface', 0.05); await chk();
  const mesh = cubeSphere(o.res), { W, F, nv, nf } = mesh;

  // ---- body ----
  const rr = 1 - o.roundness;
  const ax = [1, 1 - 0.05 * rr, 1 - 0.14 * rr];
  const tiltV = norm([0.25 * o.tilt, -0.15 * o.tilt, 1]);
  const SH = SHAPES[o.shape] ? resolveShape(o) : null;
  const tw = o.twin ? makeNoise(mulberry32(o.seed * 7919 + 101 * o.twin)) : null;
  const tipD = norm([0.08, 1, -0.05]);
  const classicAt = (x, y, z) => {
    if (SH.on) { let lump = o.lopsided * (0.032 * noise(x * 1.2 + 5, y * 1.2, z * 1.2, 2) + 0.012 * noise(x * 2.6 + 9, y * 2.6, z * 2.6, 2));
      if (tw) lump += o.lopsided * 0.012 * (1 - (o.similar ?? 0.35)) * tw(x * 1.4, y * 1.4, z * 1.4, 2);
      return R0 * (grownRadius(SH, x, y, z) + lump + 0.03 * o.tilt * (x * tiltV[0] + y * tiltV[1] + z * tiltV[2]) ** 2 + 0.03); }
    const [a, b, c] = SH.a, q = SH.p;
    const yy = y * (1 + SH.base * Math.max(0, -y));                     // broader base
    const tp = 1 - SH.taper * Math.max(0, y) ** 2;                       // narrower toward the tip
    const xr = x / (a * tp), zr = z / (c * tp), yr = yy / b;
    const e = Math.pow(Math.pow(xr * xr + zr * zr, q / 2) + Math.pow(Math.abs(yr), q), -1 / q);
    const tip = SH.tip[0] * Math.exp(-(1 - (x * tipD[0] + y * tipD[1] + z * tipD[2])) / SH.tip[1]);
    const ears = SH.ears * Math.pow(Math.abs(x), 6);
    let lump = o.lopsided * (0.03 * noise(x * 1.2 + 5, y * 1.2, z * 1.2, 2) + 0.012 * noise(x * 2.6 + 9, y * 2.6, z * 2.6, 2));
    if (tw) lump += o.lopsided * 0.008 * (1 - (o.similar ?? 0.35)) * tw(x * 1.4, y * 1.4, z * 1.4, 2);   // twins: same shape, a breath apart
    const lean = 0.03 * o.tilt * (x * tiltV[0] + y * tiltV[1] + z * tiltV[2]) ** 2;
    return R0 * (e + tip + ears + lump + lean + 0.03);
  };
  const BODY = BODIES[o.shape] || null, isMoon = !!BODY;
  const bodyAt = (x, y, z) => {
    if (BODY && BODY.axes) { const a = BODY.axes; return R0 * 1.03 * (1 / Math.hypot(x / a[0], y / a[1], z / a[2]) + 0.045 * noise(x * 1.6 + 5, y * 1.6, z * 1.6, 3)); }
    if (BODY) { const c = BODY.pole === 'z' ? z : y; return R0 * 1.03 * (1 - BODY.flat * c * c); }   // a true (or gently flattened) sphere
    if (SH) return classicAt(x, y, z);
    const e = 1 / Math.sqrt((x / ax[0]) ** 2 + (y / ax[1]) ** 2 + (z / ax[2]) ** 2);
    const lump = o.lopsided * (0.045 * noise(x * 1.3 + 5, y * 1.3, z * 1.3, 2) + 0.018 * noise(x * 2.9 + 9, y * 2.9, z * 2.9, 2));
    const lean = 0.03 * o.tilt * (x * tiltV[0] + y * tiltV[1] + z * tiltV[2]) ** 2;
    return R0 * (e + lump + lean);
  };
  const roofA = o.parts === 4 ? [0.06, 0.26] : [0, 0];
  const roofOff = flatRim ? (o.rimWidth / S / 2) / R0 : 0;   // a flat band keeps its own 4° crown; the roof starts at its edge
  const roofAt = (x, y, z) => { if (!roofA[1]) return 0; const an = y * y / (x * x + y * y + 1e-9), az = Math.max(0, Math.abs(z) - roofOff); return -R0 * (roofA[0] + roofA[1] * an) * az * Math.max(0, 1 - az / 0.8); };
  const body = new Float64Array(nv), zmm = new Float64Array(nv);
  // under a flat band the body is made mirror-symmetric across the seam, so the band itself sits level
  const symZ = flatRim ? (o.rimWidth / S / 2 + (o.shoulder ?? 2.5) / S * 0.6) : 0;
  for (let i = 0; i < nv; i++) { const x = W[i * 3], y = W[i * 3 + 1], z = W[i * 3 + 2]; zmm[i] = Math.asin(Math.max(-1, Math.min(1, z))) * R0;
    let b = bodyAt(x, y, z);
    if (symZ) { const w = 1 - sstep((Math.abs(zmm[i]) - symZ * 0.5) / (symZ * 0.8)); if (w > 0) b = b * (1 - 0.5 * w) + bodyAt(x, y, -z) * 0.5 * w; }
    body[i] = b + roofAt(x, y, z); }
  // a plain ellipsoid under each grown form: if a form term itself would lock in the mold, it gives way toward this, only there
  let plain = null, full = null, formS = null;
  if (SH && SH.on || BODY && BODY.axes) { const a = SH ? SH.a : BODY.axes; full = body.slice(); plain = new Float64Array(nv); formS = new Float64Array(nv).fill(1);
    for (let i = 0; i < nv; i++) plain[i] = R0 * (1 / Math.hypot(W[i * 3] / a[0], W[i * 3 + 1] / a[1], W[i * 3 + 2] / a[2]) + 0.03); }

  // ---- maze ----
  let jiuqu = false;
  if (o.route === 'oracle' && o.oracleLayout === 'jiuqu') { o.route = 'tunnel'; o.stops = 9; jiuqu = true; }
  onProgress('Growing the maze', 0.15); await chk();
  const NF = Math.max(4, Math.round(1.1071 * R0 / o.spacing));
  const jit = o.style === 'organic' ? 0.30 * o.spacing / R0 : 0;
  const geo = geodesic(NF, rnd, jit);
  const ringZ = (o.rim ? rimEdge : 0) + 0.45 + PR;          // ring corridor centre: thin ~0.45 mm wall to the rim
  const CLR = ringZ + 0.65 * o.spacing;                      // lattice cleared inside this
  const C = geo.P.slice(), ok = C.map(c => Math.abs(Math.asin(c[2]) * R0) > CLR), top = C.map(c => c[2] > 0);
  const nLat = C.length, ringIdx = { true: [], false: [] };
  for (const s of [1, -1]) {
    const la = s * ringZ / R0, cr = Math.cos(la), nR = Math.max(8, Math.round(TAU * R0 * cr / o.spacing)), ph = rnd() * TAU;
    for (let k = 0; k < nR; k++) { const a = ph + TAU * (k + (o.style === 'organic' ? 0.18 * (rnd() - 0.5) : 0)) / nR; C.push([cr * Math.cos(a), cr * Math.sin(a), Math.sin(la)]); ok.push(true); top.push(s > 0); ringIdx[s > 0].push(C.length - 1); }
  }
  // start and end: raised flat discs, well away from the rim; the lattice under each disc is cleared
  const discs = [];       // { node, r (mm), kind: 'start'|'end' }
  if (o.discs !== false) {
    const hi = half => { const L = []; for (let i = 0; i < nLat; i++) if (ok[i] && top[i] === half && Math.abs(C[i][2]) > 0.58 && Math.abs(C[i][2]) < 0.9) L.push(i); return L.length ? L : C.map((c, i) => i).filter(i => i < nLat && ok[i] && top[i] === half); };
    const pick = (L, far) => { if (far == null) return L[Math.floor(rnd() * L.length)];
      const sc = L.map(i => [C[i][0] * C[far][0] + C[i][1] * C[far][1] + C[i][2] * C[far][2], i]).sort((a, b) => a[0] - b[0]); return sc[Math.floor(rnd() * Math.max(1, sc.length / 6))][1]; };
    const rS = (o.startSize ?? 4) / S / 2, rE = (o.endSize ?? 4) / S / 2;
    if (o.route === 'oracle') placeOracle({ o, C, ok, top, nLat, S, rS, rE, discs });
    else if (o.route === 'tunnel') { discs.push({ node: pick(hi(true)), r: rS, kind: 'start' }, { node: pick(hi(false)), r: rE, kind: 'end' }); }
    else for (const half of [true, false]) { const a = pick(hi(half)); discs.push({ node: a, r: rS, kind: 'start' }, { node: pick(hi(half).filter(i => i !== a), a), r: rE, kind: 'end' }); }
    for (const d of discs) for (let i = 0; i < nLat; i++) if (i !== d.node && Math.hypot(C[i][0] - C[d.node][0], C[i][1] - C[d.node][1], C[i][2] - C[d.node][2]) * R0 < d.r + 0.55 * o.spacing) ok[i] = false;
    for (const d of discs) ok[d.node] = true;
  }
  const nbr = C.map(() => []);
  const link = (a, b) => { nbr[a].push(b); nbr[b].push(a); };
  for (const [a, b] of geo.E) if (ok[a] && ok[b] && top[a] === top[b]) link(a, b);
  for (const d of discs) {   // the path leaves each disc toward the nearest open cells
    const c = d.node, near = [];
    for (let i = 0; i < nLat; i++) if (i !== c && ok[i] && top[i] === top[c] && !nbr[c].includes(i)) { const dd = Math.hypot(C[i][0] - C[c][0], C[i][1] - C[c][1], C[i][2] - C[c][2]) * R0; if (dd < d.r + 1.7 * o.spacing) near.push([dd, i]); }
    near.sort((p, q) => p[0] - q[0]).slice(0, Math.max(0, (o.route === 'oracle' ? 5 : 2) - nbr[c].length)).forEach(([, i]) => link(c, i));
  }
  for (const half of [true, false]) {
    const R = ringIdx[half];
    R.forEach((a, i) => link(a, R[(i + 1) % R.length]));
    for (const a of R) {   // join the ring to the nearest lattice cells of its half
      const near = [];
      for (let i = 0; i < nLat; i++) if (ok[i] && top[i] === half) { const d = Math.hypot(C[i][0] - C[a][0], C[i][1] - C[a][1], C[i][2] - C[a][2]) * R0; if (d < 1.55 * o.spacing) near.push([d, i]); }
      near.sort((p, q) => p[0] - q[0]).slice(0, 2).forEach(([, i]) => link(a, i));
    }
  }
  const dfs = start => { const seen = new Set([start]), stack = [start], edges = [], par = new Map([[start, -1]]); while (stack.length) { const u = stack[stack.length - 1]; const opts2 = nbr[u].filter(v => !seen.has(v)); if (!opts2.length) { stack.pop(); continue; } const v = opts2[Math.floor(rnd() * opts2.length)]; seen.add(v); par.set(v, u); edges.push([u, v]); stack.push(v); } return { edges, seen, par }; };
  const pathTo = (par, v) => { const p = []; while (v !== undefined && v !== -1) { p.push(v); v = par.get(v); } return p.reverse(); };
  const treeDist = (edges, a) => { const adj = new Map(); for (const [u, v] of edges) { (adj.get(u) || adj.set(u, []).get(u)).push(v); (adj.get(v) || adj.set(v, []).get(v)).push(u); } const d = new Map([[a, 0]]), q = [a]; while (q.length) { const u = q.pop(); for (const w of adj.get(u) || []) if (!d.has(w)) { d.set(w, d.get(u) + 1); q.push(w); } } return d; };
  const ring = half => ringIdx[half];
  const azOf = c => Math.atan2(c[1], c[0]);
  const rt = ring(true), rb = ring(false);
  const footAt = (az, sgn, extra) => { const zz = Math.sin((sgn * (rimEdge + 0.15 + extra)) / R0), r = Math.sqrt(1 - zz * zz); return [r * Math.cos(az), r * Math.sin(az), zz]; };
  let edges = [], stubs = [], marks = {}, solSeqs = [], oracleFailed = false, oracleLegs = 0, linksMade = 0, linksAsked = 0;
  const pickFar = (list, d) => list.filter(c => d.has(c)).reduce((b, c) => (d.get(c) > d.get(b) ? c : b), list.find(c => d.has(c)));
  if (o.route === 'oracle' && discs.length >= 6) { const R = oracleTree({ o, discs, C, nbr, rnd, rt, rb, azOf, footAt, PR, rimEdge, edges, stubs });
    solSeqs = R.solSeqs; marks = R.marks; oracleFailed = R.oracleFailed; oracleLegs = R.oracleLegs; linksMade = R.linksMade; linksAsked = R.linksAsked; }
  if (o.route === 'oracle') {}
  else if (o.route === 'tunnel') {
    const entry = discs.length ? discs[0].node : rt[Math.floor(rnd() * rt.length)]; const T = dfs(entry); const dT = treeDist(T.edges, entry);
    const tunT = pickFar(rt, dT);
    const azT = azOf(C[tunT]); const tunB = rb.reduce((b, c) => (Math.abs(Math.sin((azOf(C[c]) - azT) / 2)) < Math.abs(Math.sin((azOf(C[b]) - azT) / 2)) ? c : b), rb[0]);
    const B = dfs(tunB); const dB = treeDist(B.edges, tunB); const exit = discs.length && dB.has(discs[1].node) ? discs[1].node : pickFar(rb, dB);
    edges = T.edges.concat(B.edges);
    const azm = Math.atan2(Math.sin(azOf(C[tunT])) + Math.sin(azOf(C[tunB])), Math.cos(azOf(C[tunT])) + Math.cos(azOf(C[tunB])));
    const reach = o.rim ? PR : -rimEdge - 0.15;   // no rim: the two stubs meet across the equator strip
    stubs.push([tunT, footAt(azm, 1, reach), 1], [tunB, footAt(azm, -1, reach), 1]);
    if (!discs.length) stubs.push([entry, footAt(azOf(C[entry]), 1, PR * 1.35), 1.35], [exit, footAt(azOf(C[exit]), -1, PR * 1.35), 1.35]);
    marks = { entry: C[entry], exit: C[exit], tunnel: footAt(azm, 1, 0), steps: dT.get(tunT) + dB.get(exit) };
    solSeqs = [[...(discs.length ? [] : [footAt(azOf(C[entry]), 1, PR * 1.35)]), ...pathTo(T.par, tunT), footAt(azm, 1, reach), 'under', footAt(azm, -1, reach), ...pathTo(B.par, exit).length ? pathTo(B.par, exit) : [], ...(discs.length ? [] : [footAt(azOf(C[exit]), -1, PR * 1.35)])]];
  } else {
    for (const [half, list] of [[true, rt], [false, rb]]) {
      const dd = discs.filter(q => top[q.node] === half);
      const en = dd.length ? dd[0].node : list[Math.floor(rnd() * list.length)]; const T = dfs(en); const d = treeDist(T.edges, en); const ex = dd.length && d.has(dd[1].node) ? dd[1].node : pickFar(list, d);
      edges = edges.concat(T.edges); const s = half ? 1 : -1;
      if (!dd.length) stubs.push([en, footAt(azOf(C[en]), s, PR * 1.35), 1.35], [ex, footAt(azOf(C[ex]), s, PR * 1.35), 1.35]);
      marks[half ? 'top' : 'bottom'] = { entry: C[en], exit: C[ex], steps: d.get(ex) };
      solSeqs.push(dd.length ? pathTo(T.par, ex) : [footAt(azOf(C[en]), s, PR * 1.35), ...pathTo(T.par, ex), footAt(azOf(C[ex]), s, PR * 1.35)]);
    }
  }
  // stops: extra discs on the solution path, at even steps between start and end, for telling a story along the way
  const nStops = o.route === 'oracle' ? Math.max(0, Math.min(3, Math.round(o.roadStops || 0))) : Math.max(0, Math.min(12, Math.round(o.stops || 0)));
  if (nStops && discs.length) {
    const rStop = (o.stopSize ?? 3) / S / 2, latMin = ringZ + 2 * PR + 0.45;
    const route = []; solSeqs.forEach((q, k) => q.forEach(v => { if (typeof v === 'number' && v < nLat) route.push([v, k]); }));
    const posOf = new Map(); route.forEach(([v], i) => { if (!posOf.has(v)) posOf.set(v, i); });
    const dmm = (a, b) => Math.hypot(C[a][0] - C[b][0], C[a][1] - C[b][1], C[a][2] - C[b][2]) * R0;
    const treeNodes = new Set(); for (const [u, v] of edges) { treeNodes.add(u); treeNodes.add(v); }
    const fits = i => { const [v, k] = route[i];
      if (Math.abs(Math.asin(Math.max(-1, Math.min(1, C[v][2])))) * R0 < latMin + rStop) return false;
      for (const d of discs) if (dmm(v, d.node) < d.r + rStop + 2 * PR + 0.5 * o.spacing) return false;
      // the only path cells near the stop are the ones just before and after it, so the basin never joins two parts of the route
      for (const [w, j] of posOf) if (dmm(v, w) < rStop + 0.55 * o.spacing + PR) { if (route[j][1] !== k) return false; let lo = Math.min(i, j), hi = Math.max(i, j); for (let t = lo; t <= hi; t++) if (dmm(v, route[t][0]) >= rStop + 0.55 * o.spacing + PR) return false; }
      return true; };
    const used = [];
    // a tunnel route spreads its stops over the whole route; an oracle puts the same number on every road
    const spans = o.route === 'oracle' ? solSeqs.slice(0, oracleLegs).map((q, k) => { const ix = []; route.forEach(([, kk], i) => { if (kk === k) ix.push(i); }); return ix; }).filter(ix => ix.length > 4) : [route.map((_, i) => i)];
    let order = 0;
    for (const ix of spans) for (let s2 = 1; s2 <= nStops; s2++) {
      const target = ix[Math.round((ix.length - 1) * s2 / (nStops + 1))], lo = ix[1], hi = ix[ix.length - 2];
      for (let off = 0; off < Math.max(2, ix.length / (2 * (nStops + 1))); off++) {
        const cand = [target + off, target - off].find(i => i >= lo && i <= hi && !used.includes(i) && fits(i));
        if (cand != null) { used.push(cand); order++; discs.push({ node: route[cand][0], r: rStop, kind: o.route === 'oracle' ? 'way' : 'stop', order }); break; }
      }
    }
    if (o.route === 'oracle') for (const d of discs) if (d.kind === 'way') { d.name = '·'; d.key = 'way' + d.order; d.paint = 'free'; }
    if (jiuqu) { const NS = [['日', 'fire'], ['月', 'metal'], ['火', 'fire'], ['水', 'water'], ['木', 'wood'], ['金', 'metal'], ['土', 'earth'], ['罗睺', 'rahu'], ['计都', 'ketu']];
      discs.filter(d => d.kind === 'stop').sort((a, b) => a.order - b.order).forEach((d, i) => { if (NS[i]) { d.name = NS[i][0]; d.paint = NS[i][1]; d.key = 'star' + i; } });
      discs[0].name = '阵门'; discs[0].paint = 'plain'; discs[0].key = 'gate'; discs[1].name = '出阵'; discs[1].paint = 'plain'; discs[1].key = 'exit'; }
    // clear the cells under each stop that are not on the route, then reattach whatever that cut off
    const gone = new Set();
    for (const d of discs) if (d.kind === 'stop' || d.kind === 'way') for (const v of treeNodes) if (!posOf.has(v) && v < nLat && dmm(v, d.node) < d.r + 0.55 * o.spacing) gone.add(v);
    if (gone.size) {
      edges = edges.filter(([u, v]) => !gone.has(u) && !gone.has(v));
      const par = new Map(); const fd = x => { while (par.get(x) !== x) { par.set(x, par.get(par.get(x))); x = par.get(x); } return x; };
      for (const v of treeNodes) if (!gone.has(v)) par.set(v, v);
      const un = (a, b) => par.set(fd(a), fd(b));
      for (const [u, v] of edges) un(u, v);
      const main = () => new Set(route.map(([v]) => fd(v)));
      const near = v => discs.some(d => (d.kind === 'stop' || d.kind === 'way') && d.order != null && dmm(v, d.node) < d.r + 0.55 * o.spacing);
      let grew = true;
      while (grew) { grew = false; const M = main(); const cand = [];
        for (const v of par.keys()) if (!M.has(fd(v))) for (const w of nbr[v]) if (par.has(w) && M.has(fd(w)) && !near(w)) cand.push([v, w]);
        for (let i = cand.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [cand[i], cand[j]] = [cand[j], cand[i]]; }
        for (const [v, w] of cand) if (fd(v) !== fd(w)) { const MM = main(); if (MM.has(fd(w)) && !MM.has(fd(v))) { edges.push([v, w]); un(v, w); grew = true; } } }
      const M = main(); edges = edges.filter(([u]) => M.has(fd(u)));   // anything still cut off is left plain
    }
  }
  marks.stops = discs.filter(d => d.kind === 'stop' && d.order != null).sort((p, q) => p.order - q.order).map(d => C[d.node]);
  // every disc that carries paint: name, colour, where, how big (floor radius in model units)
  if (marks.oracle || jiuqu) { marks.oracle = discs.map(d => ({ name: d.name, key: d.key, kind: d.kind, paint: d.paint || 'free', color: PAINT[d.paint || 'free'], dir: C[d.node], r: d.r })); if (jiuqu) marks.layout = 'jiuqu'; }
  // ---- corridor centrelines ----
  const Pn = C.slice(), adj = new Map(); const addE = (u, v) => { (adj.get(u) || adj.set(u, []).get(u)).push(v); (adj.get(v) || adj.set(v, []).get(v)).push(u); };
  for (const [u, v] of edges) addE(u, v);
  const footW = new Map();
  for (const [cell, pt, wd] of stubs) { Pn.push(pt); const k = Pn.length - 1; footW.set(k, wd); addE(cell, k); }
  const pts = [], wids = [], step = 0.12 / R0;
  const push = (v, w) => { pts.push(v[0], v[1], v[2]); wids.push(w); };
  const seg = (a, b, wa, wb) => { const n = Math.max(2, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / step)); for (let i = 0; i <= n; i++) { const t = i / n; push(norm([a[0] * (1 - t) + b[0] * t, a[1] * (1 - t) + b[1] * t, a[2] * (1 - t) + b[2] * t]), wa + (wb - wa) * t * t); } };
  const bez = (a, c, b) => { const n = Math.max(3, Math.ceil((Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]) + Math.hypot(b[0] - c[0], b[1] - c[1], b[2] - c[2])) / step)); for (let i = 0; i <= n; i++) { const t = i / n, s = 1 - t; push(norm([0, 1, 2].map(m => s * s * a[m] + 2 * s * t * c[m] + t * t * b[m])), 1); } };
  for (const [u, nb] of adj) {
    if (u >= C.length) continue;
    const pu = Pn[u];
    const mids = nb.map(v => v >= C.length ? Pn[v] : norm([pu[0] + Pn[v][0], pu[1] + Pn[v][1], pu[2] + Pn[v][2]]));
    const wOf = nb.map(v => footW.get(v) || 1);
    if (nb.length === 1) { seg(pu, mids[0], 1, wOf[0]); continue; }
    if (o.style === 'organic') {
      for (let i = 0; i < nb.length; i++) for (let j = i + 1; j < nb.length; j++) bez(mids[i], pu, mids[j]);
      nb.forEach((v, i) => { if (v >= C.length) seg(pu, mids[i], 1, wOf[i]); });
    } else {
      const dirs = mids.map(m => norm([m[0] - pu[0], m[1] - pu[1], m[2] - pu[2]]));
      let best = [0, 1], bd = 2; for (let i = 0; i < nb.length; i++) for (let j = i + 1; j < nb.length; j++) { const d = dot(dirs[i], dirs[j]); if (d < bd) { bd = d; best = [i, j]; } }
      bez(mids[best[0]], pu, mids[best[1]]);
      nb.forEach((v, i) => { if (i !== best[0] && i !== best[1]) seg(pu, mids[i], 1, wOf[i]); else if (v >= C.length) seg(pu, mids[i], 1, wOf[i]); });
    }
  }
  // gentle hand-drawn waver: displace centreline points along the surface
  const wob = v => { if (!(o.wobble > 0)) return v; const a = o.wobble / R0;
    const d = [noise(v[0] * 6 + 2.1, v[1] * 6, v[2] * 6, 1), noise(v[0] * 6, v[1] * 6 + 5.7, v[2] * 6, 1), noise(v[0] * 6, v[1] * 6, v[2] * 6 + 9.9, 1)];
    const k = dot(d, v); return norm([v[0] + a * (d[0] - k * v[0]), v[1] + a * (d[1] - k * v[1]), v[2] + a * (d[2] - k * v[2])]); };
  for (let i = 0; i < pts.length; i += 3) { const n2 = wob([pts[i], pts[i + 1], pts[i + 2]]); pts[i] = n2[0]; pts[i + 1] = n2[1]; pts[i + 2] = n2[2]; }
  // ---- solution centrelines (ordered), following the same curves as the corridors ----
  let solPaths = solSeqs.map(seq => {
    const out = [], under = [];
    const P3 = q => (typeof q === 'number' ? C[q] : q);
    const isCell = q => typeof q === 'number';
    const add = (v, u) => { out.push(wob(v)); under.push(u); };
    for (let i = 0; i < seq.length; i++) {
      const q = seq[i]; if (q === 'under') continue;
      if (!isCell(q)) { if (seq[i - 1] === 'under') { const a = P3(seq[i - 2]), b = P3(q); for (let t = 0; t <= 12; t++) add(norm([0, 1, 2].map(m => a[m] * (1 - t / 12) + b[m] * t / 12)), 1); } continue; }
      const pu = C[q], prv = seq[i - 1], nxt = seq[i + 1];
      const a = prv === undefined ? pu : isCell(prv) ? norm([0, 1, 2].map(m => pu[m] + C[prv][m])) : P3(prv);   // a path may now start or end at a disc centre
      const b = nxt === undefined ? pu : isCell(nxt) ? norm([0, 1, 2].map(m => pu[m] + C[nxt][m])) : P3(nxt);
      const n = Math.max(4, Math.ceil((Math.hypot(...[0, 1, 2].map(m => pu[m] - a[m])) + Math.hypot(...[0, 1, 2].map(m => b[m] - pu[m]))) / step));
      for (let t = 0; t <= n; t++) { const u = t / n, w = 1 - u; add(norm([0, 1, 2].map(m => w * w * a[m] + 2 * w * u * pu[m] + u * u * b[m])), 0); }
    }
    return { pts: out, under };
  });
  const moonSurf = isMoon && o.texture !== 'maze';
  const natural = o.texture === 'natural' && !isMoon;
  if (natural || moonSurf) { solPaths = []; marks = {}; }
  // ---- groove depth field (spatial hash) ----
  onProgress('Carving the grooves', 0.3); await chk();
  const maxW = Math.max(...wids), reachU = PR * maxW / R0, cs = reachU, hash = new Map();
  const hk = (i, j, k) => (i + 512) * 1048576 + (j + 512) * 1024 + (k + 512);
  const np = pts.length / 3;
  for (let p = 0; p < np; p++) { const k = hk(Math.floor(pts[p * 3] / cs), Math.floor(pts[p * 3 + 1] / cs), Math.floor(pts[p * 3 + 2] / cs)); (hash.get(k) || hash.set(k, []).get(k)).push(p); }
  const groove = new Float64Array(nv);
  for (let i = 0; i < nv; i++) {
    const x = W[i * 3], y = W[i * 3 + 1], z = W[i * 3 + 2]; const ci = Math.floor(x / cs), cj = Math.floor(y / cs), ck = Math.floor(z / cs);
    let best = 1e9;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
      const L = hash.get(hk(ci + a, cj + b, ck + c)); if (!L) continue;
      for (const p of L) { const dx = pts[p * 3] - x, dy = pts[p * 3 + 1] - y, dz = pts[p * 3 + 2] - z; const d = Math.sqrt(dx * dx + dy * dy + dz * dz) * R0 / (PR * wids[p]); if (d < best) best = d; }
    }
    const g = -CD * 0.5 * (1 + Math.cos(Math.PI * Math.min(best, 1)));
    const gk = o.rim ? sstep((Math.abs(zmm[i]) - rimEdge) / 0.35) : 1;
    groove[i] = g * gk;
  }
  if (moonSurf) {                   // the moon: real lunar heights (LRO/LROC GLD100) or an imagined cratered surface
    const RF = o.wrinkle / S, rel = new Float64Array(nv);
    const M = BMAP && BODY.map ? BMAP : null;
    // latitude / longitude of a unit direction; longitude 0 faces the viewer, east to the right
    const LL = BODY.pole === 'z' ? (x, y, z) => [Math.asin(Math.max(-1, Math.min(1, z))), Math.atan2(x, -y)] : (x, y, z) => [Math.asin(Math.max(-1, Math.min(1, y))), Math.atan2(x, z)];
    if (BODY.kind === 'world') { const at = makeWorld(o, noise);
      for (let i = 0; i < nv; i++) { rel[i] = at(W[i * 3], W[i * 3 + 1], W[i * 3 + 2]); if ((i & 16383) === 0) await chk(); }
    } else if (BODY.kind === 'gas' || BODY.kind === 'pluto') {
      for (let i = 0; i < nv; i++) { const [lat, lon] = LL(W[i * 3], W[i * 3 + 1], W[i * 3 + 2]); rel[i] = o.shape === 'pluto' ? plutoAt(lat, lon, noise, o) : gasAt(o.shape, lat, lon, noise); if ((i & 32767) === 0) await chk(); }
    } else if (o.texture === 'real' && M) {
      // height map: equirectangular, 8-bit, column 0 = longitude 0
      const sample = (u, v) => { u = ((u % 1) + 1) % 1 * M.w; v = Math.min(M.h - 1.001, Math.max(0, v * M.h - 0.5));
        const x0 = Math.floor(u - 0.5), fx = u - 0.5 - x0, y0 = Math.floor(v), fy = v - y0, X = i => ((i % M.w) + M.w) % M.w, d = M.data;
        const a = d[y0 * M.w + X(x0)], b = d[y0 * M.w + X(x0 + 1)], c = d[(y0 + 1) * M.w + X(x0)], e = d[(y0 + 1) * M.w + X(x0 + 1)];
        return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + e * fx) * fy; };
      const blur = Math.max(0.5, 0.18 / S / R0 / (2 * Math.PI) * M.w);   // ~0.18 mm, smooths the 8-bit steps
      for (let i = 0; i < nv; i++) {
        const [lat, lon] = LL(W[i * 3], W[i * 3 + 1], W[i * 3 + 2]);
        const u = (lon - Math.PI) / (2 * Math.PI) + 0.5, v = 0.5 - lat / Math.PI, du = blur / M.w / Math.max(0.15, Math.cos(lat)), dv = blur / M.h;
        rel[i] = (4 * sample(u, v) + sample(u + du, v) + sample(u - du, v) + sample(u, v + dv) + sample(u, v - dv)) / 8;
        if ((i & 65535) === 0) await chk();
      }
    } else {
      // imagined moon: maria (smooth low plains) and craters of every size, from the seed
      const cr = [], rr = mulberry32(o.seed * 4409 + 7 + 97 * (o.twin || 0));
      const nC = Math.round(420 * (o.foldSize ? 1 / o.foldSize : 1));
      for (let k = 0; k < nC; k++) { const zz = rr() * 2 - 1, ph = rr() * Math.PI * 2, q = Math.sqrt(1 - zz * zz);
        const r = 0.025 * Math.pow(1 - rr(), -0.62); if (r > 0.42) continue; cr.push([q * Math.cos(ph), zz, q * Math.sin(ph), r, rr()]); }
      cr.sort((a, b) => b[3] - a[3]);
      for (let i = 0; i < nv; i++) {
        const x = W[i * 3], y = W[i * 3 + 1], z = W[i * 3 + 2];
        const mare = noise(x * 1.1 + 3.3, y * 1.1, z * 1.1, 3), lowland = sstep((mare - 0.0) / 0.45);
        let h = -0.4 * lowland + 0.12 * noise(x * 4, y * 4, z * 4, 3) * (1 - 0.7 * lowland);
        for (const [cx, cy, cz, r, t] of cr) { const d = Math.acos(Math.max(-1, Math.min(1, x * cx + y * cy + z * cz))) / r; if (d > 2.2) continue;
          const dep = 0.55 * Math.pow(r / 0.1, 0.55);
          if (d < 1) { let bowl = -dep * (1 - d * d); if (r > 0.12) bowl = Math.max(bowl, -dep * 0.62); if (r > 0.07 && r < 0.2) bowl += dep * 0.35 * Math.exp(-((d / 0.18) ** 2));
            h = h * (0.35 + 0.65 * d * d) + bowl; }
          h += dep * 0.32 * Math.exp(-(((d - 1) / 0.16) ** 2)) + (d > 1 ? dep * 0.08 * Math.exp(-(d - 1) * 2.2) * (0.6 + 0.4 * t) : 0); }
        rel[i] = h; if ((i & 16383) === 0) await chk();
      }
    }
    const sorted = Float64Array.from(rel).sort(), q = t => sorted[Math.floor(t * (nv - 1))], med = q(0.5), span = q(0.998) - q(0.002) || 1;
    for (let i = 0; i < nv; i++) {
      const ua = Math.abs(zmm[i]), em = o.rim ? sstep((ua - (rimEdge + 0.05)) / (flatRim ? Math.max(0.3, rimHalf - rimEdge) : 0.30)) : 1;
      groove[i] = RF * Math.max(-0.62, Math.min(0.62, (rel[i] - med) / span)) * em;
    }
  }
  // a real seam: a thin raised line, never quite straight, thicker here and thinner there. Mazes keep it straight, their corridors run along it
  const wander = ridge && natural && o.parts !== 4;
  const seamAt = i => { const x = W[i * 3], y = W[i * 3 + 1], l = Math.hypot(x, y) || 1, a = x / l, b = y / l; return [wander ? (0.80 * noise(a * 1.6 + 3, b * 1.6, 77, 2) + 0.20 * noise(a * 7, b * 7 + 3, 78, 2)) / S : 0, wander ? 1 + 0.55 * noise(a * 2.6 + 8, b * 2.6, 79, 2) : 1, wander ? 1 + 0.35 * noise(a * 3.4, b * 3.4 + 6, 80, 2) : 1]; };
  const seamU = i => Math.abs(zmm[i] - (Math.abs(zmm[i]) < 6 / S ? seamAt(i)[0] : 0));
  let skinAt = null;
  const grownSkin = natural && o.pattern && o.pattern !== 'classic';
  if (grownSkin) {                  // the grown skins: ridges, folds, grains and hollows
    const at = makeSkin(o, noise, tw, tipD); skinAt = at; const rel = new Float64Array(nv), RF = o.wrinkle / S;
    for (let i = 0; i < nv; i++) { rel[i] = at(W[i * 3], W[i * 3 + 1], W[i * 3 + 2]); if ((i & 16383) === 0) await chk(); }
    const sorted = Float64Array.from(rel).sort(), q = t => sorted[Math.floor(t * (nv - 1))], med = q(0.5), span = q(0.99) - q(0.01) || 1;
    for (let i = 0; i < nv; i++) { let r = (rel[i] - med) / span; r = r > 0.6 ? 0.6 + 0.25 * Math.tanh((r - 0.6) * 4) : r < -0.62 ? -0.62 + 0.25 * Math.tanh((r + 0.62) * 4) : r; const ua = Math.abs(zmm[i]);
      if (ridge) { const u = seamU(i); groove[i] = RF * r * (1 - 0.80 * Math.exp(-((u / (ridgeW * 0.8)) ** 2))) * (1 - 0.60 * Math.exp(-((u / (ridgeW + 1.5 / S)) ** 2))); continue; }     // the wrinkles climb the flanks of the ridge
      const em = o.rim ? sstep((ua - (rimEdge + 0.05)) / (flatRim ? Math.max(0.3, rimHalf - rimEdge) : 0.30)) : 1;
      if (o.rim && r > 0) { const pk = clamp01((ua - rimEdge) / 2); r *= 0.45 + 0.55 * pk * pk * (3 - 2 * pk); }
      groove[i] = RF * r * em; }
  } else if (natural) {             // the first version's folds
    const fold0 = SH ? SH.fold : [1.75, 0.08], fold = [fold0[0] / (o.foldSize || 1), fold0[1]], RF = o.wrinkle / S;
    // twin B blends its own field with A's: similarity 1 = same wrinkles, 0 = only the same family
    const sim = tw ? Math.min(1, Math.max(0, o.similar ?? 0.35)) : 1, sn = Math.hypot(sim, 1 - sim) || 1;
    const nz = tw ? (x, y, z, oc) => (sim * noise(x, y, z, oc) + (1 - sim) * tw(x, y, z, oc)) / sn : noise;
    const AX = tipD;
    const ridgedSoft = (x, y, z) => { let s = 0, a = 1, f = 1, ws = 0, prev = 1;
      for (let i = 0; i < 2; i++) { const v = nz(x * f + i * 31.7, y * f, z * f, 1) * 1.7; let n = Math.max(0, 1 - Math.sqrt(v * v + fold[1])) ** 1.25; n *= 0.5 + 0.5 * prev; prev = n; s += a * n; ws += a; a *= 0.28; f *= 2.05; }
      return s / ws; };
    const rel = new Float64Array(nv);
    const ang = [0, 1, 2, 3, 4, 5].map(k => k * Math.PI / 3), bl = 0.25 / R0;
    for (let i = 0; i < nv; i++) {
      const x = W[i * 3], y = W[i * 3 + 1], z = W[i * 3 + 2];
      const prox = 1 - Math.min(1, Math.abs(z) / 0.6) ** 2, comp = 1 - 0.35 * prox;     // folds run out from the seam
      // away from the seam the folds run from the base up toward the tip: squeeze latitude so ridges stretch along meridians
      { const L = Math.hypot(x, y, z) || 1, h = (x * AX[0] + y * AX[1] + z * AX[2]) / L, lat = Math.asin(Math.max(-1, Math.min(1, h)));
        const st = 1 / (1 + 0.9 * (1 - prox) * (0.6 + 0.4 * Math.max(0, -h))), lat2 = lat * st;
        const ex = x / L - h * AX[0], ey = y / L - h * AX[1], ez = z / L - h * AX[2], el = Math.hypot(ex, ey, ez) || 1, k = Math.cos(lat2) / el;
        var mx = (ex * k + Math.sin(lat2) * AX[0]) * L, my = (ey * k + Math.sin(lat2) * AX[1]) * L, mz = (ez * k + Math.sin(lat2) * AX[2]) * L; }
      const wx = noise(x * 2 + 1.7, y * 2, z * comp * 2, 3), wy = noise(x * 2, y * 2 + 8.3, z * comp * 2, 3), wz = noise(x * 2, y * 2, z * comp * 2 + 4.4, 3);
      const r1 = Math.abs(z) < 0.9 ? [0, 0, 1] : [1, 0, 0]; const t1 = norm([y * r1[2] - z * r1[1], z * r1[0] - x * r1[2], x * r1[1] - y * r1[0]]), t2 = [y * t1[2] - z * t1[1], z * t1[0] - x * t1[2], x * t1[1] - y * t1[0]];
      let acc = 2 * ridgedSoft((mx + 0.38 * wx) * fold[0], (my + 0.38 * wy) * fold[0], (mz * comp + 0.38 * wz) * fold[0]), ws = 2;
      for (const a of ang) { const ox = mx + bl * (Math.cos(a) * t1[0] + Math.sin(a) * t2[0]), oy = my + bl * (Math.cos(a) * t1[1] + Math.sin(a) * t2[1]), oz = mz + bl * (Math.cos(a) * t1[2] + Math.sin(a) * t2[2]);
        acc += ridgedSoft((ox + 0.38 * wx) * fold[0], (oy + 0.38 * wy) * fold[0], (oz * comp + 0.38 * wz) * fold[0]); ws++; }
      rel[i] = acc / ws;
      if ((i & 32767) === 0) await chk();
    }
    const sorted = Float64Array.from(rel).sort(), q = t => sorted[Math.floor(t * (nv - 1))], med = q(0.5), span = q(0.995) - q(0.005) || 1;
    for (let i = 0; i < nv; i++) {
      let r = (rel[i] - med) / span; const ua = Math.abs(zmm[i]);
      const em = o.rim ? sstep((ua - (rimEdge + 0.05)) / (flatRim ? Math.max(0.3, rimHalf - rimEdge) : 0.30)) : 1;          // nothing on the rim
      if (o.rim && r > 0) { const pk = Math.min(1, Math.max(0, (ua - rimEdge) / 2)); r *= 0.45 + 0.55 * pk * pk * (3 - 2 * pk); }
      // deeper toward the base (底), calmer toward the tip (尖)
      const hh = W[i * 3] * AX[0] + W[i * 3 + 1] * AX[1] + W[i * 3 + 2] * AX[2];
      const zone = (1 + 0.28 * Math.max(0, -hh)) * (1 - 0.4 * sstep((hh - 0.72) / 0.22));
      groove[i] = RF * r * em * zone;
    }
  }
  // solution mask: vertices inside the solution corridor
  const solMask = new Float32Array(nv);
  { const sh = new Map(), sp = []; solPaths.forEach(p => p.pts.forEach((v, i) => { if (!p.under[i]) sp.push(v); }));
    sp.forEach((v, i) => { const k = hk(Math.floor(v[0] / cs), Math.floor(v[1] / cs), Math.floor(v[2] / cs)); (sh.get(k) || sh.set(k, []).get(k)).push(i); });
    for (let i = 0; i < nv; i++) { const x = W[i * 3], y = W[i * 3 + 1], z = W[i * 3 + 2]; const ci = Math.floor(x / cs), cj = Math.floor(y / cs), ck = Math.floor(z / cs); let best = 1e9;
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) { const L = sh.get(hk(ci + a, cj + b, ck + c)); if (!L) continue; for (const p of L) { const v = sp[p]; const d = Math.hypot(v[0] - x, v[1] - y, v[2] - z); if (d < best) best = d; } }
      solMask[i] = 1 - sstep((best * R0 / PR - 0.5) / 0.35); } }
  // light smoothing of the groove field (rounds wall crests)
  const { V: VA, Fa } = adjacency(F, nv);
  const vsmooth = (arr, it) => { let a = arr; for (let t = 0; t < it; t++) { const b = new Float64Array(nv); for (let i = 0; i < nv; i++) { let s = 0; for (let k = VA.ptr[i]; k < VA.ptr[i + 1]; k++) s += a[VA.ind[k]]; b[i] = 0.5 * a[i] + 0.5 * s / (VA.ptr[i + 1] - VA.ptr[i]); } a = b; } return a; };
  if (discs.length && !natural && !moonSurf) {      // start and end: flat round basins at the floor of the maze; the path runs straight into them
    for (const d of discs) { const c = C[d.node];
      for (let i = 0; i < nv; i++) { const dot = W[i * 3] * c[0] + W[i * 3 + 1] * c[1] + W[i * 3 + 2] * c[2]; if (dot < 0.5) continue;
        const dm = Math.acos(Math.min(1, dot)) * R0; if (dm > d.r + PR + 0.1) continue;
        const t = Math.min(1, Math.max(0, dm - d.r) / PR), gb = -CD * 0.5 * (1 + Math.cos(Math.PI * t));
        if (gb < groove[i]) groove[i] = gb; } }
  }
  const grooveS = vsmooth(groove, grownSkin || BODY && BODY.kind === 'world' ? 1 : 2);
  const band = new Float64Array(nv); for (let i = 0; i < nv; i++) band[i] = rimF(Math.abs(zmm[i]));
  if (ridge && !crease) for (let i = 0; i < nv; i++) { band[i] = 0; if (Math.abs(zmm[i]) > 3 * ridgeW + 1.5 / S) continue; const [c, hi, wi] = seamAt(i), u = Math.abs(zmm[i] - c) / (ridgeW * wi); band[i] = rimH * hi * (0.72 * Math.exp(-((u / 0.62) ** 2)) + 0.28 * Math.exp(-((u / 1.25) ** 2))) - 0.22 * rimH * Math.exp(-(((u - 1.9) / 0.7) ** 2)); }
  if (o.touches && o.touches.length) {   // work by hand, laid over the finished surface; the rim stays true
    const mask = new Float64Array(nv), under = new Float64Array(nv); for (let i = 0; i < nv; i++) { mask[i] = ridge ? 1 - 0.7 * Math.exp(-((seamU(i) / ridgeW) ** 2)) : o.rim ? sstep((Math.abs(zmm[i]) - rimEdge) / Math.max(1, 1.2 / S)) : 1; under[i] = body[i] + band[i]; }
    applyTouches(o.touches, W, nv, R0, S, grooveS, under, mask); }

  // ---- mold-safe softening ----
  const PULL = o.parts === 6 ? [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]] : [[0,0,1],[0,0,-1],[1,0,0],[-1,0,0]];
  const NP = PULL.length, sinD = Math.sin(o.draft * Math.PI / 180) + 0.01;
  const scale = new Float64Array(nv).fill(1);
  const Vp = new Float64Array(nv * 3), fn = new Float64Array(nf * 3), fc = new Float64Array(nf * 3);
  let lab = new Uint8Array(nf), frozen = null, it = 0, nbad = 0, minDraft = 0;
  // the start and end basins stay clean: one depth across each basin, so the floor is flat for decoration
  const basinV = discs.length && !natural && !moonSurf ? discs.map(d => { const c = C[d.node], L = [];
    for (let i = 0; i < nv; i++) { const dot = W[i * 3] * c[0] + W[i * 3 + 1] * c[1] + W[i * 3 + 2] * c[2]; if (dot > 0.5 && Math.acos(Math.min(1, dot)) * R0 <= d.r + PR) L.push(i); }
    return L; }) : [];
  const evenBasins = (sa = scale) => { for (const L of basinV) { let m = 1; for (const i of L) m = Math.min(m, sa[i]); for (const i of L) sa[i] = m; } };
  // smooth finish: wherever the relief had to be lowered, lower it over a soft, wide patch instead of vertex by vertex.
  // erode then blur over the same radius, so the finished field never rises above the softened one (it only lowers relief)
  let eLen = 0; for (let f = 0; f < Math.min(nf, 4000); f++) { const a = F[f * 3], b = F[f * 3 + 1]; eLen += Math.hypot(W[a * 3] - W[b * 3], W[a * 3 + 1] - W[b * 3 + 1], W[a * 3 + 2] - W[b * 3 + 2]) * R0; } eLen /= Math.min(nf, 4000);
  const finRings = Math.max(0, Math.round((o.finish ?? 2) * 0.5 / Math.max(eLen, 1e-3)));
  let sF = scale, formLow = false;
  // where the deep relief has to give way near a mold edge, shallow lines take its place: low and wide enough to slide out
  let faint = null, faintS = null;
  if (grownSkin && skinAt.long > 0) { faint = new Float64Array(nv); faintS = new Float64Array(nv).fill(1); const am = Math.min(0.42, 0.24 * o.wrinkle) * Math.min(1, 0.5 + skinAt.long) / S;
    for (let i = 0; i < nv; i++) faint[i] = am * (0.35 + skinAt.lines(W[i * 3], W[i * 3 + 1], W[i * 3 + 2], true)) * (ridge ? 1 - 0.8 * Math.exp(-((seamU(i) / ridgeW) ** 2)) : o.rim ? sstep((Math.abs(zmm[i]) - rimEdge - 0.05) / Math.max(0.3, rimHalf - rimEdge)) : 1);
    faint = vsmooth(faint, 2); }
  const relief = i => faint ? sF[i] * grooveS[i] + (1 - sF[i]) * faintS[i] * faint[i] : sF[i] * grooveS[i];
  const softenFaint = (w, k) => { if (!faint) return; let ch = false; for (let i = 0; i < nv; i++) if (w[i] > 0 && scale[i] < 0.4) { faintS[i] *= 1 - k * w[i]; ch = true; } if (ch) { const a = vsmooth(faintS, 2); for (let i = 0; i < nv; i++) faintS[i] = Math.min(faintS[i], a[i]); } };
  // where the relief has already given way and a face still locks, the form gives way too
  const softenForm = (w, k) => { if (!formS) return; let ch = false; for (let i = 0; i < nv; i++) if (w[i] > 0 && scale[i] < 0.35) { formS[i] *= 1 - k * w[i]; ch = true; }
    if (ch) { formLow = true; const a = vsmooth(formS, 8); for (let i = 0; i < nv; i++) formS[i] = Math.min(formS[i], a[i]); const b = vsmooth(formS, 3); for (let i = 0; i < nv; i++) formS[i] = b[i]; } };
  const finish = () => {
    if (!finRings) { sF = scale; return; }
    let low = false; for (let i = 0; i < nv && !low; i++) if (scale[i] < 0.999) low = true;
    if (!low) { sF = scale; return; }
    let a = Float64Array.from(scale);
    for (let t = 0; t < finRings; t++) { const b = new Float64Array(nv); for (let i = 0; i < nv; i++) { let m = a[i]; for (let k = VA.ptr[i]; k < VA.ptr[i + 1]; k++) m = Math.min(m, a[VA.ind[k]]); b[i] = m; } a = b; }
    a = vsmooth(a, finRings); for (let i = 0; i < nv; i++) a[i] = Math.min(a[i], scale[i]);
    evenBasins(a); sF = a; };
  const build = () => { evenBasins(); finish();
    if (formS && formLow) for (let i = 0; i < nv; i++) body[i] = plain[i] + (full[i] - plain[i]) * formS[i];
    for (let i = 0; i < nv; i++) { const r = body[i] + band[i] + relief(i); Vp[i * 3] = W[i * 3] * r; Vp[i * 3 + 1] = W[i * 3 + 1] * r; Vp[i * 3 + 2] = W[i * 3 + 2] * r; }
    for (let f = 0; f < nf; f++) {
      const a = F[f * 3] * 3, b = F[f * 3 + 1] * 3, c = F[f * 3 + 2] * 3;
      const ux = Vp[b] - Vp[a], uy = Vp[b + 1] - Vp[a + 1], uz = Vp[b + 2] - Vp[a + 2], vx = Vp[c] - Vp[a], vy = Vp[c + 1] - Vp[a + 1], vz = Vp[c + 2] - Vp[a + 2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1;
      fn[f * 3] = nx / l; fn[f * 3 + 1] = ny / l; fn[f * 3 + 2] = nz / l;
      let cx = W[a] + W[b] + W[c], cy = W[a + 1] + W[b + 1] + W[c + 1], cz = W[a + 2] + W[b + 2] + W[c + 2]; const cl = Math.hypot(cx, cy, cz);
      fc[f * 3] = cx / cl; fc[f * 3 + 1] = cy / cl; fc[f * 3 + 2] = cz / cl;
    }
  };
  const pd = (f, k) => fn[f * 3] * PULL[k][0] + fn[f * 3 + 1] * PULL[k][1] + fn[f * 3 + 2] * PULL[k][2];
  // pull test: from every face, slide straight out along its piece's pull; flag faces that would hit the walnut
  const occluded = async () => {
    const out = []; const cs = 0.6 * R0 / 20;
    for (let k = 0; k < NP; k++) {
      const d = PULL[k], ax = d[0] ? 0 : d[1] ? 1 : 2, e1 = (ax + 1) % 3, e2 = (ax + 2) % 3, grid = new Map();
      for (let g = 0; g < nf; g++) { const A = F[g * 3] * 3, B = F[g * 3 + 1] * 3, C = F[g * 3 + 2] * 3;
        const x0 = Math.floor(Math.min(Vp[A + e1], Vp[B + e1], Vp[C + e1]) / cs), x1 = Math.floor(Math.max(Vp[A + e1], Vp[B + e1], Vp[C + e1]) / cs);
        const y0 = Math.floor(Math.min(Vp[A + e2], Vp[B + e2], Vp[C + e2]) / cs), y1 = Math.floor(Math.max(Vp[A + e2], Vp[B + e2], Vp[C + e2]) / cs);
        for (let i = x0; i <= x1; i++) for (let j = y0; j <= y1; j++) { const kk = (i + 4096) * 8192 + j + 4096; let L = grid.get(kk); if (!L) grid.set(kk, L = []); L.push(g); } }
      for (let f = 0; f < nf; f++) { if (lab[f] !== k) continue;
        const a = F[f * 3] * 3, b = F[f * 3 + 1] * 3, c = F[f * 3 + 2] * 3, ox = (Vp[a] + Vp[b] + Vp[c]) / 3, oy = (Vp[a + 1] + Vp[b + 1] + Vp[c + 1]) / 3, oz = (Vp[a + 2] + Vp[b + 2] + Vp[c + 2]) / 3, o3 = [ox, oy, oz];
        const L = grid.get((Math.floor(o3[e1] / cs) + 4096) * 8192 + Math.floor(o3[e2] / cs) + 4096); if (!L) continue;
        for (const g of L) { if (g === f) continue;
          const A = F[g * 3] * 3, B = F[g * 3 + 1] * 3, C = F[g * 3 + 2] * 3;
          const ex = Vp[B] - Vp[A], ey = Vp[B + 1] - Vp[A + 1], ez = Vp[B + 2] - Vp[A + 2], gx = Vp[C] - Vp[A], gy = Vp[C + 1] - Vp[A + 1], gz = Vp[C + 2] - Vp[A + 2];
          const px = d[1] * gz - d[2] * gy, py = d[2] * gx - d[0] * gz, pz = d[0] * gy - d[1] * gx, det = ex * px + ey * py + ez * pz;
          if (Math.abs(det) < 1e-12) continue; const inv = 1 / det, tx = ox - Vp[A], ty = oy - Vp[A + 1], tz = oz - Vp[A + 2];
          const u = (tx * px + ty * py + tz * pz) * inv; if (u < 0 || u > 1) continue;
          const qx = ty * ez - tz * ey, qy = tz * ex - tx * ez, qz = tx * ey - ty * ex, v = (d[0] * qx + d[1] * qy + d[2] * qz) * inv; if (v < 0 || u + v > 1) continue;
          if ((gx * qx + gy * qy + gz * qz) * inv > 1e-3) { out.push(f, g); break; } } }
      await chk();
    }
    return out;
  };
  let blocked = 0;
  const MAXIT = o.fast ? 0 : 160;
  for (it = 0; it < MAXIT; it++) {
    build();
    if (it < 6 || !frozen) {
      let Sc = new Float32Array(nf * NP);
      for (let f = 0; f < nf; f++) for (let k = 0; k < NP; k++) Sc[f * NP + k] = 0.6 * pd(f, k) + 3.0 * (fc[f * 3] * PULL[k][0] + fc[f * 3 + 1] * PULL[k][1] + fc[f * 3 + 2] * PULL[k][2]);
      for (let t = 0; t < 30; t++) { const T = new Float32Array(nf * NP); for (let f = 0; f < nf; f++) { const p0 = Fa.ptr[f], p1 = Fa.ptr[f + 1], n = p1 - p0; for (let k = 0; k < NP; k++) { let s = 0; for (let q = p0; q < p1; q++) s += Sc[Fa.ind[q] * NP + k]; T[f * NP + k] = 0.5 * Sc[f * NP + k] + 0.5 * s / n; } } Sc = T; }
      for (let f = 0; f < nf; f++) { let b = 0; for (let k = 1; k < NP; k++) if (Sc[f * NP + k] > Sc[f * NP + b]) b = k; lab[f] = b; }
      for (let t = 0; t < 3; t++) { const L2 = new Uint8Array(nf); for (let f = 0; f < nf; f++) { const cnt = new Uint8Array(NP); cnt[lab[f]] += 2; for (let q = Fa.ptr[f]; q < Fa.ptr[f + 1]; q++) cnt[lab[Fa.ind[q]]]++; let b = lab[f]; for (let k = 0; k < NP; k++) if (cnt[k] > cnt[b]) b = k; L2[f] = b; } lab = L2; }
      if (flatRim && NP === 4) {      // the flat band: the side pieces take it near their ears, the halves elsewhere (never the crest by chance)
        const bz = o.rimWidth / S / 2 + Math.max(0.35, (o.bead ?? 0.15) * 10 / 3 / S) / 2 + 0.2;
        for (let f = 0; f < nf; f++) { const zf = (zmm[F[f * 3]] + zmm[F[f * 3 + 1]] + zmm[F[f * 3 + 2]]) / 3; if (Math.abs(zf) > bz) continue;
          const cx = fc[f * 3], cy = fc[f * 3 + 1], ca = Math.abs(cx) / (Math.hypot(cx, cy) || 1);
          lab[f] = ca > 0.55 ? (cx > 0 ? 2 : 3) : (zf >= 0 ? 0 : 1); }
      }
      if (it >= 5) frozen = lab.slice();
      onProgress('Planning the mold pieces', 0.45 + 0.05 * it / 6); await chk();
    } else lab = frozen.slice();
    // local fix-up: a bad face joins a neighbouring piece it faces
    for (let pass = 0; pass < 20; pass++) { let ch = 0; for (let f = 0; f < nf; f++) { if (pd(f, lab[f]) >= sinD) continue; let best = -1, bv = sinD; for (let q = Fa.ptr[f]; q < Fa.ptr[f + 1]; q++) { const k = lab[Fa.ind[q]]; const d = pd(f, k); if (d >= bv) { bv = d; best = k; } } if (best >= 0) { lab[f] = best; ch++; } } if (!ch) break; }
    // islands: keep the biggest connected region of each piece
    const comp = new Int32Array(nf).fill(-1), compSize = [], compLab = []; let nc = 0;
    for (let f = 0; f < nf; f++) if (comp[f] < 0) { const st = [f]; comp[f] = nc; let sz = 0; while (st.length) { const g = st.pop(); sz++; for (let q = Fa.ptr[g]; q < Fa.ptr[g + 1]; q++) { const h = Fa.ind[q]; if (comp[h] < 0 && lab[h] === lab[f]) { comp[h] = nc; st.push(h); } } } compSize.push(sz); compLab.push(lab[f]); nc++; }
    const bigOf = new Int32Array(NP).fill(-1); for (let c = 0; c < nc; c++) { const k = compLab[c]; if (bigOf[k] < 0 || compSize[c] > compSize[bigOf[k]]) bigOf[k] = c; }
    // stray regions are absorbed from their edges inward by the main regions around them
    for (let pass = 0, ch = 1; ch && pass < 400; pass++) { ch = 0; const cnt = new Uint8Array(NP);
      for (let f = 0; f < nf; f++) { if (comp[f] === bigOf[lab[f]]) continue; cnt.fill(0); let any = 0;
        for (let q = Fa.ptr[f]; q < Fa.ptr[f + 1]; q++) { const h = Fa.ind[q]; if (comp[h] === bigOf[lab[h]]) { cnt[lab[h]]++; any = 1; } }
        if (!any) continue; let b = 0; for (let k = 1; k < NP; k++) if (cnt[k] > cnt[b]) b = k; lab[f] = b; comp[f] = bigOf[b]; ch = 1; } }
    const bad = new Uint8Array(nf); nbad = 0; minDraft = 1;
    for (let f = 0; f < nf; f++) {
      const d = pd(f, lab[f]); if (d < minDraft) minDraft = d; if (d < sinD) bad[f] = 1;
      if (bad[f]) nbad++;
    }
    if (!nbad && !o.fast) { const occ = await occluded(); blocked = occ.length / 2; for (const f of occ) if (!bad[f]) { bad[f] = 1; nbad++; } }
    if (!nbad) break;
    let bv = new Float64Array(nv); for (let f = 0; f < nf; f++) if (bad[f]) { bv[F[f * 3]] = 1; bv[F[f * 3 + 1]] = 1; bv[F[f * 3 + 2]] = 1; }
    bv = vsmooth(bv, 5); let mx = 0; for (let i = 0; i < nv; i++) mx = Math.max(mx, bv[i]);
    for (let i = 0; i < nv; i++) scale[i] *= 1 - (it > 120 ? 1 : it > 60 ? 0.4 : 0.25) * Math.min(1, bv[i] / mx * 4);
    const sm = vsmooth(scale, 3); for (let i = 0; i < nv; i++) scale[i] = Math.min(scale[i], sm[i]);
    if (formS || faint) { const w = bv.map(v => Math.min(1, v / mx * 4)); softenFaint(w, 0.3); softenForm(w, 0.2); }
    if (it % 3 === 0) { onProgress(`Making it mold-safe (${nbad} faces left)`, 0.5 + 0.45 * Math.min(1, it / 40)); await chk(); }
  }
  // last resort for a few stubborn faces: flatten the relief smoothly over a wider patch around them
  for (let tries = 0; nbad > 0 && !o.fast && tries < 10; tries++) {
    build(); const bad = []; for (let f = 0; f < nf; f++) if (pd(f, lab[f]) < sinD) bad.push(f);
    if (!bad.length) { const occ = await occluded(); blocked = occ.length / 2; for (const f of occ) bad.push(f); }
    nbad = bad.length; if (!nbad) break;
    let bv = new Float64Array(nv); for (const f of bad) for (let q = 0; q < 3; q++) bv[F[f * 3 + q]] = 1;
    bv = vsmooth(bv, 6 + 4 * tries); let mx = 0; for (let i = 0; i < nv; i++) mx = Math.max(mx, bv[i]);
    for (let i = 0; i < nv; i++) { const w = Math.min(1, bv[i] / mx * 20); scale[i] *= 1 - w * w * (3 - 2 * w); }
    softenFaint(bv.map(v => Math.min(1, v / mx * 20)), 0.6);
    if (formS) softenForm(bv.map(v => Math.min(1, v / mx * 10)), 0.35);
    { const sm = vsmooth(scale, 2); for (let i = 0; i < nv; i++) scale[i] = Math.min(scale[i], sm[i]); }
    await chk();
  }
  if (!o.fast) { build(); minDraft = 1; let nb = 0; const sin0 = Math.sin(o.draft * Math.PI / 180); for (let f = 0; f < nf; f++) { const d = pd(f, lab[f]); if (d < minDraft) minDraft = d; if (d < sin0) nb++; } nbad = nb; }  // the spec itself; the loop aims a little above it
  build();
  // final scale to the target size (widest extent)
  let mn = [1e9, 1e9, 1e9], mxx = [-1e9, -1e9, -1e9]; for (let i = 0; i < nv; i++) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], Vp[i * 3 + k]); mxx[k] = Math.max(mxx[k], Vp[i * 3 + k]); }
  const ext = mxx.map((m, k) => m - mn[k]), ks = target / Math.max(...ext);
  const pos = new Float32Array(nv * 3); for (let i = 0; i < nv * 3; i++) pos[i] = Vp[i] * ks;
  const vh = new Map(); const cv = 0.02;
  for (let i = 0; i < nv; i++) { const k = hk(Math.floor(W[i * 3] / cv), Math.floor(W[i * 3 + 1] / cv), Math.floor(W[i * 3 + 2] / cv)); (vh.get(k) || vh.set(k, []).get(k)).push(i); }
  const radAt = v => { const ci = Math.floor(v[0] / cv), cj = Math.floor(v[1] / cv), ck = Math.floor(v[2] / cv); let best = 1e9, bi = 0;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) { const L = vh.get(hk(ci + a, cj + b, ck + c)); if (!L) continue; for (const i of L) { const d = (W[i * 3] - v[0]) ** 2 + (W[i * 3 + 1] - v[1]) ** 2 + (W[i * 3 + 2] - v[2]) ** 2; if (d < best) { best = d; bi = i; } } }
    return Math.hypot(Vp[bi * 3], Vp[bi * 3 + 1], Vp[bi * 3 + 2]); };
  const solution = solPaths.map(p => { const a = new Float32Array(p.pts.length * 3);
    let r0 = 0; p.pts.forEach((v, i) => { const r = p.under[i] ? r0 : radAt(v); r0 = r; const rr = (r + 0.25) * ks; a[i * 3] = v[0] * rr; a[i * 3 + 1] = v[1] * rr; a[i * 3 + 2] = v[2] * rr; }); return a; });
  let kept = 0, wsum = 0; for (let i = 0; i < nv; i++) { const g = Math.abs(grooveS[i]); kept += g * sF[i]; wsum += g; }
  const stats = { oracle: o.route === 'oracle', oracleFailed, links: linksMade, linksAsked, roadStops: discs.filter(d => d.kind === 'way').length, stops: discs.filter(d => d.kind === 'stop').length, stopsAsked: Math.max(0, Math.min(12, Math.round(o.stops || 0))), fast: !!o.fast, reliefKept: wsum > 0 ? kept / wsum : 1, minDraft: Math.asin(Math.max(-1, Math.min(1, minDraft))) * 180 / Math.PI, badFaces: nbad, blocked, iterations: it,
    print: ext.map(e => e * ks), fired: ext.map(e => e * ks * S), cells: C.length, marks, faces: nf };
  // design file for the production script
  const grid = []; for (let la = -90; la <= 90; la += 2) for (let lo = -180; lo < 180; lo += 2) { const a = la * Math.PI / 180, b = lo * Math.PI / 180; grid.push(+bodyAt(Math.cos(a) * Math.cos(b), Math.cos(a) * Math.sin(b), Math.sin(a)).toFixed(4)); }
  const design = { format: 'walnut-maze-design', version: 1, params: o, R0, target, groove: { CD, PR, points: Array.from(pts, v => +v.toFixed(6)), widths: wids.map(w => +w.toFixed(3)) },
    rim: { half: rimHalf, height: rimH, crease, style: flatRim ? 'flat' : 'round', flatHalf: flatRim ? o.rimWidth / S / 2 : null, bead: flatRim ? o.bead / S : null, shoulder: flatRim ? o.shoulder / S : null }, roof: roofA, body: { lat0: -90, lon0: -180, step: 2, nlat: 91, nlon: 180, r: grid }, pulls: PULL, marks };
  // shade in the hollows, for the preview only
  const cav = new Float32Array(nv);
  { const h = new Float64Array(nv); for (let i = 0; i < nv; i++) h[i] = body[i] - R0 + band[i] + relief(i); const q = o.res / 110, near = vsmooth(h, Math.max(2, Math.round(9 * q * q))), wide = vsmooth(near, Math.max(6, Math.round((o.fast ? 60 : 90) * q * q)));
    for (let i = 0; i < nv; i++) cav[i] = Math.max(-1, Math.min(1, ((h[i] - near[i]) * 1.6 + (h[i] - wide[i]) * 0.7) * S)); }
  let hd = null;
  if (wantHd) { const base = new Float32Array(nv * 3), grv = new Float32Array(nv * 3);
    for (let i = 0; i < nv; i++) { const rb = (body[i] + band[i]) * ks, rg = relief(i) * ks;
      for (let k = 0; k < 3; k++) { base[i * 3 + k] = W[i * 3 + k] * rb; grv[i * 3 + k] = W[i * 3 + k] * rg; } }
    hd = { base, grv, basins: discs.length && !natural && !moonSurf ? discs.map(d => ({ dir: C[d.node], r: (d.r + PR) / R0 })) : [] }; }
  // paint chips: which disc floor each vertex belongs to (-1 none)
  let chips = null;
  if (marks.oracle && !natural && !moonSurf) { chips = new Int16Array(nv).fill(-1);
    marks.oracle.forEach((d, k) => { const cr = Math.cos(d.r / R0); for (let i = 0; i < nv; i++) if (W[i * 3] * d.dir[0] + W[i * 3 + 1] * d.dir[1] + W[i * 3 + 2] * d.dir[2] >= cr) chips[i] = k; }); }
  if (o.mirror) {               // mirror twin: reflect across the YZ plane; the +X and -X pieces swap
    const flipX = a => { for (let i = 0; i < a.length; i += 3) a[i] = -a[i]; };
    flipX(pos); solution.forEach(flipX); if (hd) { flipX(hd.base); flipX(hd.grv); hd.basins.forEach(b => { b.dir = [-b.dir[0], b.dir[1], b.dir[2]]; }); }
    if (marks.oracle) marks.oracle.forEach(d => { d.dir = [-d.dir[0], d.dir[1], d.dir[2]]; }); if (marks.tunnels) marks.tunnels = marks.tunnels.map(v => [-v[0], v[1], v[2]]);
    for (let f = 0; f < nf; f++) { const t = F[f * 3 + 1]; F[f * 3 + 1] = F[f * 3 + 2]; F[f * 3 + 2] = t; }
    const [ia, ib] = NP === 6 ? [0, 1] : [2, 3]; for (let f = 0; f < nf; f++) lab[f] = lab[f] === ia ? ib : lab[f] === ib ? ia : lab[f];
    for (const k in marks) if (Array.isArray(marks[k]) && marks[k].length === 3 && typeof marks[k][0] === 'number') marks[k] = [-marks[k][0], marks[k][1], marks[k][2]];
    for (const k of ['top', 'bottom']) if (marks[k]) for (const j in marks[k]) if (Array.isArray(marks[k][j]) && marks[k][j].length === 3) marks[k][j] = [-marks[k][j][0], marks[k][j][1], marks[k][j][2]];
  }
  onProgress('Done', 1);
  return { positions: pos, indices: F, labels: lab, stats, design, pulls: PULL, solMask, solution, hd, chips, cav };
}

function toSTL(positions, indices) {
  const nf = indices.length / 3, buf = new ArrayBuffer(84 + nf * 50), dv = new DataView(buf);
  dv.setUint32(80, nf, true); let o = 84;
  for (let f = 0; f < nf; f++) {
    const a = indices[f * 3] * 3, b = indices[f * 3 + 1] * 3, c = indices[f * 3 + 2] * 3;
    const ux = positions[b] - positions[a], uy = positions[b + 1] - positions[a + 1], uz = positions[b + 2] - positions[a + 2], vx = positions[c] - positions[a], vy = positions[c + 1] - positions[a + 1], vz = positions[c + 2] - positions[a + 2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1;
    dv.setFloat32(o, nx / l, true); dv.setFloat32(o + 4, ny / l, true); dv.setFloat32(o + 8, nz / l, true); o += 12;
    for (const v of [a, b, c]) { dv.setFloat32(o, positions[v], true); dv.setFloat32(o + 4, positions[v + 1], true); dv.setFloat32(o + 8, positions[v + 2] - 0, true); o += 12; }
    o += 2;
  }
  return buf;
}
// ---------- spare (pour funnel) and natches ----------
// Lathe mesh around axis d from point c: profile = [[distance along d, radius], ...], capped at both ends
function lathe(c, d, prof, seg = 48) {
  const u = Math.abs(d[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
  let e1 = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]]; const l = Math.hypot(...e1); e1 = e1.map(v => v / l);
  const e2 = [d[1] * e1[2] - d[2] * e1[1], d[2] * e1[0] - d[0] * e1[2], d[0] * e1[1] - d[1] * e1[0]];
  const P = [], I = [], n = prof.length;
  for (const [t, r] of prof) for (let k = 0; k < seg; k++) { const a = k / seg * Math.PI * 2, ca = Math.cos(a) * r, sa = Math.sin(a) * r;
    P.push(c[0] + d[0] * t + e1[0] * ca + e2[0] * sa, c[1] + d[1] * t + e1[1] * ca + e2[1] * sa, c[2] + d[2] * t + e1[2] * ca + e2[2] * sa); }
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < seg; k++) { const a = i * seg + k, b = i * seg + (k + 1) % seg, c2 = a + seg, d2 = b + seg; I.push(a, b, d2, a, d2, c2); }
  const c0 = P.length / 3; P.push(c[0] + d[0] * prof[0][0], c[1] + d[1] * prof[0][0], c[2] + d[2] * prof[0][0]);
  const c1 = P.length / 3; P.push(c[0] + d[0] * prof[n - 1][0], c[1] + d[1] * prof[n - 1][0], c[2] + d[2] * prof[n - 1][0]);
  for (let k = 0; k < seg; k++) { I.push(c0, (k + 1) % seg, k); I.push(c1, (n - 1) * seg + k, (n - 1) * seg + (k + 1) % seg); }
  return { positions: new Float32Array(P), indices: new Uint32Array(I) };
}
const SPARE_SPOTS = { px: [1, 0, 0], nx: [-1, 0, 0], py: [0, 1, 0], ny: [0, -1, 0] };
// Funnel on the seam, along the pull of the piece that faces it, so its walls always have draft.
// opts: spot ('px'|'nx'|'py'|'ny'), dia (fired mm, where it meets the walnut), top (fired mm, funnel mouth), len (fired mm)
function spare(r, opts) {
  const p = r.design.params, k = 1 / (1 - p.shrink / 100), d = SPARE_SPOTS[opts.spot] || [0, -1, 0];
  const piece = r.pulls.findIndex(q => q[0] === d[0] && q[1] === d[1] && q[2] === d[2]);
  if (piece < 0) return { error: 'No mold piece pulls that way with ' + p.parts + ' pieces.' };
  const P = r.positions, R = opts.dia * k / 2, Rt = Math.max(opts.top, opts.dia + 1) * k / 2, L = opts.len * k;
  // where the walnut surface is along this axis (outermost point inside the funnel footprint), and who owns the footprint
  let reach = 0, foreign = 0; const F = r.indices, own = new Uint8Array(P.length / 3).fill(255);
  for (let f = 0; f < F.length / 3; f++) for (let q = 0; q < 3; q++) own[F[f * 3 + q]] = r.labels[f];
  for (let i = 0; i < P.length / 3; i++) { const t = P[i * 3] * d[0] + P[i * 3 + 1] * d[1] + P[i * 3 + 2] * d[2]; if (t <= 0) continue;
    const ox = P[i * 3] - d[0] * t, oy = P[i * 3 + 1] - d[1] * t, oz = P[i * 3 + 2] - d[2] * t; if (Math.hypot(ox, oy, oz) > R * 1.05) continue;
    if (t > reach) reach = t; if (own[i] !== piece) foreign++; }
  const t0 = reach - 3 * k, slope = Math.tan(5 * Math.PI / 180);
  // straight-ish neck (5° draft) through the walnut and a little beyond, then the funnel
  const neckEnd = reach + Math.min(L * 0.35, 4 * k);
  const m = lathe([0, 0, 0], d, [[t0, Math.max(0.5, R - (reach - t0) * slope)], [reach, R], [neckEnd, R + (neckEnd - reach) * slope], [reach + L, Math.max(Rt, R + (L) * slope)]]);
  return { ...m, piece, axis: d, reach, foreign };
}
// natch positions: two per parting face, off-centre so the pieces only go together one way
function natches(r, opts = {}) {
  const P = r.positions, F = r.indices, lab = r.labels, nf = F.length / 3, nv = P.length / 3, k = 1 / (1 - r.design.params.shrink / 100);
  const off = (opts.offset ?? 12) * k, emap = new Map(), byPair = new Map();
  for (let f = 0; f < nf; f++) for (let q = 0; q < 3; q++) { const a = F[f * 3 + q], b = F[f * 3 + (q + 1) % 3], key = a < b ? a * nv + b : b * nv + a, g = emap.get(key);
    if (g === undefined) emap.set(key, f); else { emap.delete(key); if (lab[g] !== lab[f]) { const pk = Math.min(lab[g], lab[f]) * 8 + Math.max(lab[g], lab[f]);
      let L = byPair.get(pk); if (!L) byPair.set(pk, L = []); L.push((P[a * 3] + P[b * 3]) / 2, (P[a * 3 + 1] + P[b * 3 + 1]) / 2, (P[a * 3 + 2] + P[b * 3 + 2]) / 2); } } }
  const out = [];
  for (const [pk, L] of byPair) {
    const n = L.length / 3; if (n < 6) continue;
    let cx = 0, cy = 0, cz = 0; for (let i = 0; i < n; i++) { cx += L[i * 3]; cy += L[i * 3 + 1]; cz += L[i * 3 + 2]; } cx /= n; cy /= n; cz /= n;
    // main direction of the parting line (power iteration on its covariance)
    let v = [1, 0.3, 0.2]; for (let it = 0; it < 20; it++) { const w = [0, 0, 0];
      for (let i = 0; i < n; i++) { const x = L[i * 3] - cx, y = L[i * 3 + 1] - cy, z = L[i * 3 + 2] - cz, dt = x * v[0] + y * v[1] + z * v[2]; w[0] += x * dt; w[1] += y * dt; w[2] += z * dt; }
      const l = Math.hypot(...w) || 1; v = w.map(c => c / l); }
    const pr = []; for (let i = 0; i < n; i++) pr.push([(L[i * 3] - cx) * v[0] + (L[i * 3 + 1] - cy) * v[1] + (L[i * 3 + 2] - cz) * v[2], i]); pr.sort((a, b) => a[0] - b[0]);
    for (const qt of [0.22, 0.68]) {
      const i = pr[Math.floor(qt * (n - 1))][1], x = L[i * 3], y = L[i * 3 + 1], z = L[i * 3 + 2], rr = Math.hypot(x, y, z) || 1;
      const pos = [x + x / rr * off, y + y / rr * off, z + z / rr * off];
      if (opts.avoid && Math.hypot(pos[0] - opts.avoid[0], pos[1] - opts.avoid[1], pos[2] - opts.avoid[2]) < opts.avoidR) continue;
      out.push({ pieces: [Math.floor(pk / 8), pk % 8], pos, onLine: [x, y, z] });
    }
  }
  return out;
}
// printable natch knob: a dome that stands proud of the first piece's parting face, with an undercut anchor that stays in the plaster
function natchKnob() {
  return lathe([0, 0, 0], [0, 0, 1], [[-7, 0.01], [-7, 7.5], [-4.5, 7.5], [-4, 5.5], [0, 5.5], [0, 6], [2.5, 5.6], [4.2, 4.2], [5.2, 2.6], [5.6, 0.01]], 64);
}
return { generate, toSTL, DEFAULTS, SHAPES, BODIES, SKINS, SKIN_KEYS, SKIN_DEPTH, TOUCH, spare, natches, natchKnob, lathe, SPARE_SPOTS };
})();
if (typeof module !== 'undefined') module.exports = WM;
