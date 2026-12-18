{
const $ = id => document.getElementById(id);
const NUM = ['spacing','width','depth','wobble','roundness','lopsided','tilt','rimWidth','rimHeight','wrinkle','foldSize'];
const fmt = { spacing: v => v.toFixed(2) + ' mm', width: v => Math.round(v * 100) + '% of spacing', depth: v => v.toFixed(2) + ' mm', wobble: v => v.toFixed(2) + ' mm',
  roundness: v => Math.round(v * 100) + '%', lopsided: v => Math.round(v * 100) + '%', tilt: v => Math.round(v * 100) + '%', rimWidth: v => v.toFixed(1) + ' mm', rimHeight: v => v.toFixed(2) + ' mm', wrinkle: v => v.toFixed(2) + ' mm', foldSize: v => Math.round(v * 100) + '%' };
const SHAPE_NAME = { round: 'Round', lion: '狮子头 Lion head', tiger: '虎头 Tiger head', hat: '官帽 Official\'s hat', heart: '鸡心 Heart', lantern: '灯笼 Lantern' };
const CLASSIC = { fired: 42, rimWidth: 2.2, rimHeight: 1.3, texture: 'natural' };
const PRESETS = [
  ['狮子头 pair', { shape: 'lion', texture: 'natural', pair: true, ...{ fired: 42, rimWidth: 2.2, rimHeight: 1.3 }, wrinkle: 2.5, foldSize: 1, lopsided: 0.5, tilt: 0.3 }],
  ['虎头, sharp folds', { shape: 'tiger', texture: 'natural', pair: false, fired: 42, rimWidth: 2.0, rimHeight: 1.2, wrinkle: 2.8, foldSize: 0.85 }],
  ['灯笼 maze', { shape: 'lantern', texture: 'maze', pair: false, fired: 42, rimWidth: 2.2, rimHeight: 1.3, spacing: 2.4, depth: 1.1 }],
  ['Brain coral', { style: 'organic', spacing: 2.5, width: 0.48, depth: 1.1, wobble: 0.18, roundness: 0.6, lopsided: 0.5 }],
  ['Clean lattice', { style: 'lattice', spacing: 2.6, width: 0.46, depth: 1.1, wobble: 0.05, roundness: 0.7, lopsided: 0.3 }],
  ['Tiger plump', { style: 'organic', spacing: 3.2, width: 0.5, depth: 1.5, wobble: 0.25, roundness: 0.95, lopsided: 1.1, tilt: 0.2 }],
  ['Fine and tight', { style: 'organic', spacing: 1.9, width: 0.44, depth: 0.8, wobble: 0.1 }],
  ['Two mazes, no rim', { route: 'two', rim: false }],
];
const read = () => ({
  seed: Math.max(1, parseInt($('seed').value) || 1), style: $('style').value, route: $('route').value, rim: $('rim').checked,
  shape: $('shape').value, texture: $('texture').value, pair: $('pair').checked,
  fired: +$('fired').value || 45, shrink: +$('shrink').value || 0, parts: +$('parts').value, draft: +$('draft').value || 3, res: +$('res').value,
  ...Object.fromEntries(NUM.map(k => [k, +$(k).value])) });
const write = p => { for (const [k, v] of Object.entries(p)) { const e = $(k); if (!e) continue; if (e.type === 'checkbox') e.checked = v; else e.value = v; } syncOut(); };
const syncOut = () => { NUM.forEach(k => $('o_' + k).textContent = fmt[k](+$(k).value)); $('rimWidth').disabled = $('rimHeight').disabled = !$('rim').checked;
  const nat = $('texture').value === 'natural'; $('fsWrinkle').hidden = !nat; $('fsMaze').hidden = nat; $('routeL').hidden = nat;
  $('roundness').closest('.row').hidden = $('shape').value !== 'round'; };
try { const saved = JSON.parse(localStorage.getItem('wm-params') || 'null'); if (saved) write(saved); } catch (e) {}
syncOut();

// ---------- three.js stage ----------
const canvas = $('view'), stage = $('vp');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio)); renderer.outputEncoding = THREE.sRGBEncoding; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.9;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x101416);
const camera = new THREE.PerspectiveCamera(28, 1, 1, 2000); camera.position.set(0, 40, 175);
const controls = new THREE.OrbitControls(camera, canvas); controls.enableDamping = true;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
controls.autoRotate = !still; controls.autoRotateSpeed = 0.6;
canvas.addEventListener('pointerdown', () => controls.autoRotate = false);
scene.add(new THREE.HemisphereLight(0xfff6ea, 0x1d252b, 0.4));
const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(-70, 110, 50); scene.add(key);
const back = new THREE.DirectionalLight(0x9db4ff, 0.35); back.position.set(80, -20, -60); scene.add(back);
const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, metalness: 0, vertexColors: true });
const tubeMat = new THREE.MeshBasicMaterial({ color: 0xffb020, toneMapped: false });
const beadMat = new THREE.MeshBasicMaterial({ color: 0xff5a2a, toneMapped: false });
let meshes = [], results = [], result = null, view = 'porc', fittedFor = 0, paths = [];
const PAL = [[214,120,96],[110,160,210],[130,190,120],[220,190,90],[170,130,200],[90,190,190]];
const PORC = [232, 228, 218], COB = [38, 74, 190];
const lin = c => c.map(v => (v / 255) ** 2.2);
function paint() {
  if (!meshes.length) return;
  meshes.forEach((mesh, j) => { const r = results[j];
    const col = mesh.geometry.getAttribute('color').array, F = r.indices, m = r.solMask, P0 = lin(PORC), C0 = lin(COB);
    if (view === 'parts') {
      for (let f = 0; f < F.length / 3; f++) { const c = lin(PAL[r.labels[f]]); for (let k = 0; k < 3; k++) col.set(c, F[f * 3 + k] * 3); }
    } else for (let i = 0; i < col.length / 3; i++) { const t = view === 'sol' ? m[i] : 0; col[i * 3] = P0[0] + (C0[0] - P0[0]) * t; col[i * 3 + 1] = P0[1] + (C0[1] - P0[1]) * t; col[i * 3 + 2] = P0[2] + (C0[2] - P0[2]) * t; }
    mesh.geometry.getAttribute('color').needsUpdate = true; });
  paths.forEach(p => p.group.visible = view === 'sol');
  for (const [id, v] of [['vPorc', 'porc'], ['vSol', 'sol'], ['vParts', 'parts']]) $(id).setAttribute('aria-pressed', view === v);
}
function show(rs) {
  meshes.forEach(m => { scene.remove(m); m.geometry.dispose(); }); paths.forEach(p => p.tube.geometry.dispose()); paths = [];
  const gap = Math.max(...rs[0].stats.print) * 1.12;
  meshes = rs.map((r, j) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(r.positions, 3)); g.setIndex(new THREE.BufferAttribute(r.indices, 1));
    g.computeVertexNormals(); g.computeBoundingBox(); const c = new THREE.Vector3(); g.boundingBox.getCenter(c); g.translate(-c.x, -c.y, -c.z);
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(r.positions.length), 3));
    const mesh = new THREE.Mesh(g, mat); if (r.design.params.shape === 'round') mesh.rotation.x = -Math.PI / 2; else mesh.rotation.y = Math.PI / 2; /* classic walnuts: tip up, seam facing you */ mesh.position.x = (j - (rs.length - 1) / 2) * gap; scene.add(mesh);
    // solution paths: a tube that grows along the route, with a bead at its head
    r.solution.forEach(a => {
      const pts = []; for (let i = 0; i < a.length; i += 9) pts.push(new THREE.Vector3(a[i] - c.x, a[i + 1] - c.y, a[i + 2] - c.z));
      pts.push(new THREE.Vector3(a[a.length - 3] - c.x, a[a.length - 2] - c.y, a[a.length - 1] - c.z));
      const curve = new THREE.CatmullRomCurve3(pts), segs = Math.max(20, pts.length * 2), radial = 6;
      const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, segs, 0.32, radial, false), tubeMat);
      const bead = new THREE.Mesh(new THREE.SphereGeometry(0.9, 16, 12), beadMat);
      const group = new THREE.Group(); group.add(tube, bead); mesh.add(group);
      paths.push({ curve, tube, bead, group, segs, radial }); });
    return mesh; });
  results = rs; result = rs[0];
  const hasSol = rs.some(r => r.solution.length); $('vSol').disabled = !hasSol; if (!hasSol && view === 'sol') view = 'porc';
  paint();
  if (fittedFor !== rs.length) { camera.position.setLength(Math.max(...rs[0].stats.print) * (rs.length > 1 ? 4.6 : 3.4)); fittedFor = rs.length; }
}
$('vPorc').onclick = () => { view = 'porc'; paint(); };
$('vSol').onclick = () => { view = 'sol'; t0 = performance.now(); paint(); };
$('vParts').onclick = () => { view = 'parts'; paint(); };
const resize = () => { const w = stage.clientWidth, h = stage.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
const ro = new ResizeObserver(resize); ro.observe(stage); resize();
let t0 = performance.now();
(function loop(now) {
  controls.update();
  if (view === 'sol' && paths.length) {
    const dur = 9000, u = still ? 1 : Math.min(1, Math.max(0, (now - t0) % (dur + 1500)) / dur);
    for (const p of paths) { p.tube.geometry.setDrawRange(0, Math.ceil(u * p.segs) * p.radial * 6); p.bead.position.copy(p.curve.getPointAt(Math.min(0.9999, u))); }
  }
  renderer.render(scene, camera); requestAnimationFrame(loop);
})(performance.now());

// ---------- live generation: quick preview while dragging, full mold-safe build when you let go ----------
let token = null, running = false, pendingFast = false, fullTimer = 0;
const prog = (m, f) => { $('chip').textContent = m; $('prog').classList.add('on'); $('busyBar').style.width = Math.round(f * 100) + '%'; };
async function build(fast) {
  if (token) token.cancelled = true;
  const my = token = { cancelled: false }; running = true;
  const p = read(); if (!fast) { try { localStorage.setItem('wm-params', JSON.stringify(p)); } catch (e) {} }
  try {
    const n = p.pair ? 2 : 1, rs = [];
    for (let j = 0; j < n; j++) rs.push(await WM.generate({ ...p, twin: j, fast, res: fast ? (n > 1 ? 40 : 48) : p.res, signal: my },
      fast ? () => {} : (m, f) => prog((n > 1 ? `Walnut ${'AB'[j]}: ` : '') + m, (j + f) / n)));
    if (my !== token) return;
    show(rs); stats(rs.map(r => r.stats), p);
    $('saveDesign').disabled = $('saveStl').disabled = fast || !dl;
    $('chip').textContent = fast ? 'Live preview, mold check when you let go' : '';
  } catch (e) { if (e.message !== 'cancelled') $('msg').textContent = 'Could not build this walnut: ' + e.message; }
  finally { if (my === token) { running = false; $('prog').classList.remove('on'); if (pendingFast) { pendingFast = false; build(true); } } }
}
function live() {                      // while a control moves
  clearTimeout(fullTimer);
  if (running && token && !token.full) pendingFast = true; else build(true);
  fullTimer = setTimeout(full, 700);
}
function full() { clearTimeout(fullTimer); pendingFast = false; build(false).then(() => {}); if (token) token.full = true; }
NUM.forEach(k => { $(k).addEventListener('input', () => { syncOut(); live(); }); $(k).addEventListener('change', () => { clearTimeout(fullTimer); fullTimer = setTimeout(full, 250); }); });
for (const id of ['seed', 'style', 'route', 'rim', 'fired', 'shrink', 'parts', 'draft', 'res', 'texture', 'pair']) $(id).addEventListener('change', () => { syncOut(); live(); });
$('shape').addEventListener('change', () => { const sh = $('shape').value, was = $('shape').dataset.was || 'round';
  if (sh !== 'round' && was === 'round') write(CLASSIC);                       // classic shapes start as natural walnuts at 42 mm
  if (sh === 'round' && was !== 'round') write({ fired: 45, rimWidth: 2.0, rimHeight: 0.8, texture: 'maze' });
  $('shape').dataset.was = sh; syncOut(); live(); });
$('presets').innerHTML = PRESETS.map((p, i) => `<button data-i="${i}">${p[0]}</button>`).join('');
$('presets').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const pr = PRESETS[+b.dataset.i][1]; write({ shape: 'round', texture: 'maze', pair: false, fired: 45, rimWidth: 2.0, rimHeight: 0.8, ...pr }); $('shape').dataset.was = $('shape').value; live(); });
$('gen').onclick = full;
$('newMaze').onclick = () => { $('seed').value = 1 + Math.floor(Math.random() * 99999); live(); };
$('shape').dataset.was = $('shape').value; syncOut();
function stats(ss, p) {
  const s = ss[0], fast = s.fast, bad = ss.reduce((t, x) => t + x.badFaces, 0), safe = !fast && bad === 0;
  const route = s.marks.steps ?? (s.marks.top ? (s.marks.top.steps + ' + ' + s.marks.bottom.steps) : null);
  const items = [
    [s.fired.map(v => v.toFixed(1)).join(' × '), 'mm fired' + (ss.length > 1 ? ', walnut A' : ''), ''],
    [fast ? '…' : Math.round(Math.min(...ss.map(x => x.reliefKept)) * 100) + '%', (p.texture === 'natural' ? 'wrinkle' : 'groove') + ' depth kept', ''],
    [fast ? '…' : Math.min(...ss.map(x => x.minDraft)).toFixed(1) + '°', 'min. draft', ''],
    [fast ? 'Preview' : safe ? 'Mold-safe' : bad + ' faces', p.parts + ' pieces' + (ss.length > 1 ? ', both' : ''), fast ? '' : safe ? 'good' : 'bad'],
    route != null ? [String(route) + (ss.length > 1 ? ' / ' + (ss[1].marks.steps ?? '') : ''), 'route steps', ''] : [SHAPE_NAME[p.shape].split(' ')[0], ss.length > 1 ? 'matched pair' : 'shape', ''],
  ];
  $('stats').innerHTML = items.map(([b, t, c]) => `<div class="stat ${c}"><b>${b}</b><span>${t}</span></div>`).join('');
}

// ---------- saving ----------
// Inside Claude the page saves through the downloads capability; elsewhere (GitHub Pages, a local file) through a normal browser download.
const browserSave = { save: async ({ filename, data }) => { const blob = data instanceof Blob ? data : new Blob([data]); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 10000); return { status: 'saved' }; } };
let dl = window.claude?.use ? null : browserSave;
(async () => { if (window.claude?.use) { try { dl = await window.claude.use('downloads'); } catch (e) { dl = null; } }
  if (result && !result.stats.fast) $('saveDesign').disabled = $('saveStl').disabled = !dl;
  if (!dl) $('msg').textContent = 'Saving files is not available in this view.'; setTimeout(setHdLabel, 0); })();
const tag = () => { const p = result.design.params; return (p.shape === 'round' ? '' : p.shape + '_') + (p.texture === 'natural' ? 'natural' : p.style) + `_seed${p.seed}_${p.parts}pc_${p.fired}mm` + (results.length > 1 ? '_pair' : ''); };
async function save(name, data) {
  if (!dl || !result) return; $('msg').textContent = 'Saving ' + name + '…';
  try { await dl.save({ filename: name, data }); $('msg').textContent = 'Saved ' + name + '.'; }
  catch (e) { $('msg').textContent = e.code === 'declined' ? 'Save cancelled.' : 'Could not save (' + (e.code || 'error') + ').'; }
}
$('saveDesign').onclick = () => save(`walnut_design_${tag()}.json`, JSON.stringify(results.length > 1 ? { format: 'walnut-pair', walnuts: results.map(r => r.design) } : result.design));
$('saveStl').onclick = () => { let P = result.positions, F = result.indices;
  if (results.length > 1) { const b = results[1], off = Math.max(...result.stats.print) * 1.15, n0 = P.length / 3;
    P = new Float32Array([...P, ...Array.from(b.positions, (v, i) => i % 3 === 0 ? v + off : v)]); F = new Uint32Array([...F, ...Array.from(b.indices, v => v + n0)]); }
  save(`walnut_preview_${tag()}.stl`, new Blob([WM.toSTL(P, F)])); };

// ---------- HD build: smooth print master + mold kit + guide sheet, in one zip ----------
WMHD.WM = WM;
let hdToken = null, hdZip = null, hdKey = '';
const hdBtn = $('buildHD'), hdOut = $('hdOut');
const lockPanel = on => document.querySelectorAll('.panel input, .panel select, .panel button').forEach(e => { if (e !== hdBtn) e.disabled = on; });
function guideImages(H) {
  const S = 640, { P, F, lab, solMask, solution } = H.coarse, nf = F.length / 3;
  const gl = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  gl.setPixelRatio(1); gl.setSize(S, S, false); gl.outputEncoding = THREE.sRGBEncoding;
  const gi = new THREE.BufferGeometry(); gi.setAttribute('position', new THREE.BufferAttribute(P, 3)); gi.setIndex(new THREE.BufferAttribute(F, 1)); gi.computeVertexNormals();
  const g = gi.toNonIndexed(); gi.dispose(); g.computeBoundingBox(); const c = new THREE.Vector3(); g.boundingBox.getCenter(c);
  const col = new Float32Array(nf * 9); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xf2f2f0);
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true })); m.position.copy(c).negate(); scene.add(m);
  const ext = new THREE.Vector3(); g.boundingBox.getSize(ext); const h = Math.max(ext.x, ext.y, ext.z) * 0.6;
  const cam = new THREE.OrthographicCamera(-h, h, h, -h, 1, 1000); scene.add(cam);
  scene.add(new THREE.AmbientLight(0xffffff, 0.42));
  const l1 = new THREE.DirectionalLight(0xffffff, 0.75); l1.position.set(-0.5, 0.6, 0.65); cam.add(l1);
  const l2 = new THREE.DirectionalLight(0xffffff, 0.25); l2.position.set(0.7, 0.1, 0.5); cam.add(l2);
  const tubes = new THREE.Group(); m.add(tubes); tubes.visible = false;
  for (const a of solution) { const pts = []; for (let i = 0; i < a.length; i += 9) pts.push(new THREE.Vector3(a[i], a[i + 1], a[i + 2]));
    pts.push(new THREE.Vector3(a[a.length - 3], a[a.length - 2], a[a.length - 1]));
    tubes.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 2, 0.3, 6, false), new THREE.MeshBasicMaterial({ color: 0xff9a10 }))); }
  const lin = v => (v / 255) ** 2.2, PC = [232, 228, 218].map(lin), CB = [38, 74, 190].map(lin), GR = [219, 219, 214].map(lin);
  const paintWith = fn => { for (let f = 0; f < nf; f++) for (let q = 0; q < 3; q++) col.set(fn(f, F[f * 3 + q]), (f * 3 + q) * 3); g.attributes.color.needsUpdate = true; };
  const shot = (d, up = [0, 0, 1]) => { const v = new THREE.Vector3(...d).normalize(); cam.position.copy(v.multiplyScalar(300)); cam.up.set(...up); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(); gl.render(scene, cam);
    const cv = document.createElement('canvas'); cv.width = cv.height = S; cv.getContext('2d').drawImage(gl.domElement, 0, 0); return cv; };
  const upFor = d => Math.abs(d[2]) > 0.5 ? [0, 1, 0] : [0, 0, 1];
  const panels = [];
  const label = (cv, t, sub) => { const x = cv.getContext('2d'); x.fillStyle = '#282828'; x.font = '600 28px Figtree, system-ui, sans-serif'; x.fillText(t, 18, 40); if (sub) { x.font = '20px Figtree, system-ui, sans-serif'; x.fillStyle = '#555'; x.fillText(sub, 18, 68); } return cv; };
  H.labels.forEach((t, k) => { const cc = H.cols[k].map(lin).map(v => Math.min(1, v * 1.15)); paintWith(f => lab[f] === k ? cc : GR); panels.push(label(shot(H.pullDirs[k], upFor(H.pullDirs[k])), t, 'seen from the pull direction')); });
  const D34 = [0.55, -0.72, 0.42];
  paintWith(() => PC); panels.push(label(shot(D34), 'Finished form')); const preview = [shot([0, -1, 0.0001]), shot(D34), shot([0, 0, 1], [0, 1, 0])];
  if (solution.length) {
    paintWith((f, v) => { const t = solMask[v]; return [0, 1, 2].map(i => PC[i] + (CB[i] - PC[i]) * t); }); tubes.visible = true;
    panels.push(label(shot([0.35, -0.6, 0.75]), 'Solution, top half', 'blue groove, orange route'));
    panels.push(label(shot([-0.35, 0.6, -0.75], [0, 0, 1]), 'Solution, bottom half', 'blue groove, orange route'));
  } else {
    panels.push(label(shot([0, 0, 1], [0, 1, 0]), 'Face', 'seam all round, tip up'));
    panels.push(label(shot([1, 0, 0.0001], [0, 1, 0]), 'Side', 'seam edge-on'));
  }
  // notes
  const notes = document.createElement('canvas'); notes.width = notes.height = S; const x = notes.getContext('2d');
  x.fillStyle = '#f6f6f3'; x.fillRect(0, 0, S, S); x.fillStyle = '#1e1e1e';
  const p = H.design.params, st = H.stats, mk = H.marks, az = v => Math.round(Math.atan2(v[1], v[0]) * 180 / Math.PI) + '°';
  const title = (p.shape && p.shape !== 'round' ? SHAPE_NAME[p.shape].toUpperCase() : 'WALNUT') + (p.texture === 'natural' ? '' : ' MAZE') + (H.pairTag ? '  ' + H.pairTag : '');
  const L = [title, `seed ${p.seed}, ${p.texture === 'natural' ? 'natural wrinkles' : p.style + ' maze'}, ${p.parts}-part slip mold`, '', `Shrinkage ${p.shrink}%`,
    `Print ${st.print.map(v => v.toFixed(1)).join(' × ')} mm`, `Fired ≈ ${st.fired.map(v => v.toFixed(1)).join(' × ')} mm`,
    `Min. draft ${st.minDraft.toFixed(1)}°, groove depth kept ${Math.round(st.kept * 100)}%`,
    `${(st.triangles / 1e6).toFixed(2)}M triangles; ${st.blocked} of ${(st.tested / 1e6).toFixed(2)}M pull paths blocked`, ''];
  if (mk.entry) L.push(`Entry (top) at ${az(mk.entry)}`, `Tunnel under the rim at ${az(mk.tunnel)}`, '   carve by hand at leather-hard', `Exit (bottom) at ${az(mk.exit)}`);
  else if (mk.top) L.push('Two mazes, entry and exit of each at the rim');
  else L.push(`Tip (尖) toward +Y, seam in the XY plane`, `Wrinkle depth ${p.wrinkle} mm fired`);
  L.push('(angle from +X toward +Y)', '', 'Spare (pour hole): add in the mold.');
  L.forEach((t, i) => { x.font = i === 0 ? '700 28px Figtree, system-ui, sans-serif' : '21px Figtree, system-ui, sans-serif'; x.fillText(t, 26, 48 + i * 34); });
  panels.push(notes);
  const cols = Math.ceil(panels.length / 2), sheet = document.createElement('canvas'); sheet.width = S * cols; sheet.height = S * 2;
  const sx = sheet.getContext('2d'); sx.fillStyle = '#ececea'; sx.fillRect(0, 0, sheet.width, sheet.height);
  panels.forEach((cv, i) => sx.drawImage(cv, (i % cols) * S, Math.floor(i / cols) * S));
  const pv = document.createElement('canvas'); pv.width = S * 3; pv.height = S; preview.forEach((cv, i) => pv.getContext('2d').drawImage(cv, i * S, 0));
  g.dispose(); tubes.children.forEach(t => t.geometry.dispose()); gl.dispose(); gl.forceContextLoss();
  return [sheet, pv];
}
const pngOf = cv => new Promise(res => cv.toBlob(b => b.arrayBuffer().then(a => res(new Uint8Array(a))), 'image/png'));
async function saveHD() {
  if (!hdZip) return;
  try { await dl.save({ filename: hdZip.name, data: hdZip.blob }); hdOut.textContent = 'Saved ' + hdZip.name + '. ' + hdZip.summary; }
  catch (e) { hdOut.textContent = (e.code === 'declined' ? 'Save cancelled. ' : 'Could not save (' + (e.code || 'error') + '). ') + 'Press the button to try again.'; }
}
hdBtn.onclick = async () => {
  if (hdToken) { hdToken.cancelled = true; return; }
  const p = read(), key = JSON.stringify(p);
  if (hdZip && hdKey === key) return saveHD();
  if (token) token.cancelled = true; clearTimeout(fullTimer);
  hdToken = { cancelled: false }; const my = hdToken; hdZip = null; lockPanel(true);
  hdBtn.textContent = 'Cancel HD build'; hdBtn.classList.remove('primary');
  const t0 = performance.now();
  try {
    const n = p.pair ? 2 : 1, entries = {}, sums = []; let allSafe = true, zipName = '';
    for (let j = 0; j < n; j++) {
      const who = n > 1 ? `Walnut ${'AB'[j]}: ` : '', f0 = j / n;
      const H = await WMHD.build({ ...p, twin: j }, (m, f) => { const t = who + m.replace(/^HD: /, ''); prog('HD ' + t, f0 + f * 0.9 / n); hdOut.textContent = t + '…'; }, my);
      H.pullDirs = H.NP === 6 ? [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]] : [[0,0,1],[0,0,-1],[1,0,0],[-1,0,0]];
      H.pairTag = n > 1 ? 'walnut ' + 'AB'[j] + ' of the pair' : '';
      prog('HD ' + who + 'drawing the guide sheet', f0 + 0.9 / n); await new Promise(r => setTimeout(r, 30));
      const [sheet, pv] = guideImages(H);
      H.files.push([H.name + '_mold_guide.png', await pngOf(sheet)], [H.name + '_preview.png', await pngOf(pv)]);
      const st = H.stats; allSafe = allSafe && st.safe;
      const readme = [(n > 1 ? `WALNUT ${'AB'[j]} OF A MATCHED PAIR, HD build` : 'WALNUT, HD build'),
        `${SHAPE_NAME[p.shape]}, ${p.texture === 'natural' ? 'natural wrinkles' : p.style + ' maze'}, seed ${p.seed}, ${p.parts}-part slip mold, ${p.fired} mm fired, ${p.shrink}% shrinkage`, '',
        `${H.name}_SMOOTH.stl          smooth print master (mm, Z up, resting on Z=0), ${(st.triangles / 1e6).toFixed(2)}M triangles`,
        `${H.name}_mold_pieces.obj/.mtl colour-coded mold pieces, one group per piece, named by pull direction`,
        `piece_*.stl                    one surface patch per mold piece`,
        `${H.name}_parting_lines.obj   parting lines as line segments`,
        `${H.name}_mold_guide.png      guide sheet for the mold maker` + (p.texture === 'natural' ? '' : ', with the solution route'),
        `${H.name}_preview.png         three views of the finished form`,
        `${H.name}_design.json         the design file`, '',
        `Checks on the smooth master: min. draft ${st.minDraft.toFixed(2)}°, each piece one region: ${st.piecesOk ? 'yes' : 'NO'},`,
        `pull paths blocked: ${st.blocked} of ${st.tested.toLocaleString('en')} (every face tested). Relief depth kept ${Math.round(st.kept * 100)}%.`,
        `Print ${st.print.map(v => v.toFixed(1)).join(' x ')} mm, fired about ${st.fired.map(v => v.toFixed(1)).join(' x ')} mm.`].join('\n');
      H.files.push(['README.txt', new TextEncoder().encode(readme)]);
      const dir = n > 1 ? H.name.replace(/_[AB]$/, '') + '_pair_HD/' + 'walnut_' + 'AB'[j] + '/' : H.name + '_HD/';
      for (const [nm, d] of H.files) entries[dir + nm] = [d, { level: /\.png$/.test(nm) ? 0 : 1 }];
      zipName = n > 1 ? H.name.replace(/_[AB]$/, '') + '_pair_HD.zip' : H.name + '_HD.zip';
      sums.push(`${n > 1 ? 'AB'[j] + ': ' : ''}min. draft ${st.minDraft.toFixed(1)}°, ${st.blocked} of ${(st.tested / 1e6).toFixed(2)}M pull paths blocked, pieces whole: ${st.piecesOk ? 'yes' : 'no'}`);
      H.files.length = 0;
    }
    const safe = allSafe;
    prog('HD: packing the zip', 0.94); hdOut.textContent = 'Packing the zip…'; await new Promise(r => setTimeout(r, 30));
    const zipped = fflate.zipSync(entries);
    const secs = Math.round((performance.now() - t0) / 1000);
    const summary = sums.join('; ') + `. Built in ${Math.floor(secs / 60)} min ${secs % 60} s.`;
    hdZip = { name: zipName, blob: new Blob([zipped], { type: 'application/zip' }), summary }; hdKey = key;
    hdOut.textContent = (safe ? 'HD kit ready, mold-safe. ' : 'HD kit ready, but NOT fully mold-safe, check the README. ') + summary;
    hdOut.className = safe ? 'good' : 'bad';
    await saveHD();
  } catch (e) { hdOut.className = ''; hdOut.textContent = e.message === 'cancelled' ? 'HD build cancelled.' : 'HD build failed: ' + e.message; }
  finally { hdToken = null; lockPanel(false); syncOut(); $('saveDesign').disabled = $('saveStl').disabled = !dl || !result || result.stats.fast; $('prog').classList.remove('on'); $('chip').textContent = ''; setHdLabel(); }
};
function setHdLabel() { const fresh = hdZip && hdKey === JSON.stringify(read()); hdBtn.textContent = fresh ? 'Save HD kit again' : 'Build HD (print + mold kit)'; hdBtn.classList.add('primary'); hdBtn.disabled = !dl; }
document.querySelector('.panel').addEventListener('input', () => { if (!hdToken) setHdLabel(); });
document.querySelector('.panel').addEventListener('change', () => { if (!hdToken) setHdLabel(); });

build(true).then(full);
}
