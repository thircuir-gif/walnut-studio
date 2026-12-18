{
const $ = id => document.getElementById(id);
const NUM = ['spacing','width','depth','wobble','roundness','lopsided','tilt','rimWidth','rimHeight'];
const fmt = { spacing: v => v.toFixed(2) + ' mm', width: v => Math.round(v * 100) + '% of spacing', depth: v => v.toFixed(2) + ' mm', wobble: v => v.toFixed(2) + ' mm',
  roundness: v => Math.round(v * 100) + '%', lopsided: v => Math.round(v * 100) + '%', tilt: v => Math.round(v * 100) + '%', rimWidth: v => v.toFixed(1) + ' mm', rimHeight: v => v.toFixed(2) + ' mm' };
const PRESETS = [
  ['Brain coral', { style: 'organic', spacing: 2.5, width: 0.48, depth: 1.1, wobble: 0.18, roundness: 0.6, lopsided: 0.5 }],
  ['Clean lattice', { style: 'lattice', spacing: 2.6, width: 0.46, depth: 1.1, wobble: 0.05, roundness: 0.7, lopsided: 0.3 }],
  ['Tiger plump', { style: 'organic', spacing: 3.2, width: 0.5, depth: 1.5, wobble: 0.25, roundness: 0.95, lopsided: 1.1, tilt: 0.2 }],
  ['Fine and tight', { style: 'organic', spacing: 1.9, width: 0.44, depth: 0.8, wobble: 0.1 }],
  ['Two mazes, no rim', { route: 'two', rim: false }],
];
const read = () => ({
  seed: Math.max(1, parseInt($('seed').value) || 1), style: $('style').value, route: $('route').value, rim: $('rim').checked,
  fired: +$('fired').value || 45, shrink: +$('shrink').value || 0, parts: +$('parts').value, draft: +$('draft').value || 3, res: +$('res').value,
  ...Object.fromEntries(NUM.map(k => [k, +$(k).value])) });
const write = p => { for (const [k, v] of Object.entries(p)) { const e = $(k); if (!e) continue; if (e.type === 'checkbox') e.checked = v; else e.value = v; } syncOut(); };
const syncOut = () => { NUM.forEach(k => $('o_' + k).textContent = fmt[k](+$(k).value)); $('rimWidth').disabled = $('rimHeight').disabled = !$('rim').checked; };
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
let mesh = null, result = null, view = 'porc', fitted = false, paths = [];
const PAL = [[214,120,96],[110,160,210],[130,190,120],[220,190,90],[170,130,200],[90,190,190]];
const PORC = [232, 228, 218], COB = [38, 74, 190];
const lin = c => c.map(v => (v / 255) ** 2.2);
function paint() {
  if (!mesh || !result) return;
  const col = mesh.geometry.getAttribute('color').array, F = result.indices, m = result.solMask, P0 = lin(PORC), C0 = lin(COB);
  if (view === 'parts') {
    for (let f = 0; f < F.length / 3; f++) { const c = lin(PAL[result.labels[f]]); for (let k = 0; k < 3; k++) col.set(c, F[f * 3 + k] * 3); }
  } else for (let i = 0; i < col.length / 3; i++) { const t = view === 'sol' ? m[i] : 0; col[i * 3] = P0[0] + (C0[0] - P0[0]) * t; col[i * 3 + 1] = P0[1] + (C0[1] - P0[1]) * t; col[i * 3 + 2] = P0[2] + (C0[2] - P0[2]) * t; }
  mesh.geometry.getAttribute('color').needsUpdate = true;
  paths.forEach(p => p.group.visible = view === 'sol');
  for (const [id, v] of [['vPorc', 'porc'], ['vSol', 'sol'], ['vParts', 'parts']]) $(id).setAttribute('aria-pressed', view === v);
}
function show(r) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(r.positions, 3)); g.setIndex(new THREE.BufferAttribute(r.indices, 1));
  g.computeVertexNormals(); g.computeBoundingBox(); const c = new THREE.Vector3(); g.boundingBox.getCenter(c); g.translate(-c.x, -c.y, -c.z);
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(r.positions.length), 3));
  const rot = mesh ? mesh.rotation.clone() : null;
  if (mesh) { scene.remove(mesh); mesh.geometry.dispose(); paths.forEach(p => p.tube.geometry.dispose()); }
  mesh = new THREE.Mesh(g, mat); mesh.rotation.x = -Math.PI / 2; scene.add(mesh);
  // solution paths: a tube that grows along the route, with a bead at its head
  paths = r.solution.map(a => {
    const pts = []; for (let i = 0; i < a.length; i += 9) pts.push(new THREE.Vector3(a[i] - c.x, a[i + 1] - c.y, a[i + 2] - c.z));
    pts.push(new THREE.Vector3(a[a.length - 3] - c.x, a[a.length - 2] - c.y, a[a.length - 1] - c.z));
    const curve = new THREE.CatmullRomCurve3(pts), segs = Math.max(20, pts.length * 2), radial = 6;
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, segs, 0.32, radial, false), tubeMat);
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.9, 16, 12), beadMat);
    const group = new THREE.Group(); group.add(tube, bead); mesh.add(group);
    return { curve, tube, bead, group, segs, radial };
  });
  result = r; paint();
  if (!fitted) { camera.position.setLength(Math.max(...r.stats.print) * 3.4); fitted = true; }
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
    const r = await WM.generate({ ...p, fast, res: fast ? 48 : p.res, signal: my }, fast ? () => {} : prog);
    if (my !== token) return;
    show(r); stats(r.stats, p);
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
for (const id of ['seed', 'style', 'route', 'rim', 'fired', 'shrink', 'parts', 'draft', 'res']) $(id).addEventListener('change', () => { syncOut(); live(); });
$('presets').innerHTML = PRESETS.map((p, i) => `<button data-i="${i}">${p[0]}</button>`).join('');
$('presets').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; write(PRESETS[+b.dataset.i][1]); live(); });
$('gen').onclick = full;
$('newMaze').onclick = () => { $('seed').value = 1 + Math.floor(Math.random() * 99999); live(); };
function stats(s, p) {
  const safe = !s.fast && s.badFaces === 0;
  const steps = s.marks.steps ?? ((s.marks.top?.steps || 0) + ' + ' + (s.marks.bottom?.steps || 0));
  const items = [
    [s.fired.map(v => v.toFixed(1)).join(' × '), 'mm fired', ''],
    [s.fast ? '…' : Math.round(s.reliefKept * 100) + '%', 'groove depth kept', ''],
    [s.fast ? '…' : s.minDraft.toFixed(1) + '°', 'min. draft', ''],
    [s.fast ? 'Preview' : safe ? 'Mold-safe' : s.badFaces + ' faces', p.parts + ' pieces', s.fast ? '' : safe ? 'good' : 'bad'],
    [String(steps), 'route steps', ''],
  ];
  $('stats').innerHTML = items.map(([b, t, c]) => `<div class="stat ${c}"><b>${b}</b><span>${t}</span></div>`).join('');
}

// ---------- saving ----------
// Inside Claude the page saves through the downloads capability; elsewhere (GitHub Pages, a local file) through a normal browser download.
const browserSave = { save: async ({ filename, data }) => { const blob = data instanceof Blob ? data : new Blob([data]); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 10000); return { status: 'saved' }; } };
let dl = window.claude?.use ? null : browserSave;
(async () => { if (window.claude?.use) { try { dl = await window.claude.use('downloads'); } catch (e) { dl = null; } }
  if (result && !result.stats.fast) $('saveDesign').disabled = $('saveStl').disabled = !dl;
  if (!dl) $('msg').textContent = 'Saving files is not available in this view.'; })();
const tag = () => { const p = result.design.params; return `seed${p.seed}_${p.style}_${p.parts}pc_${p.fired}mm`; };
async function save(name, data) {
  if (!dl || !result) return; $('msg').textContent = 'Saving ' + name + '…';
  try { await dl.save({ filename: name, data }); $('msg').textContent = 'Saved ' + name + '.'; }
  catch (e) { $('msg').textContent = e.code === 'declined' ? 'Save cancelled.' : 'Could not save (' + (e.code || 'error') + ').'; }
}
$('saveDesign').onclick = () => save(`walnut_maze_design_${tag()}.json`, JSON.stringify(result.design));
$('saveStl').onclick = () => save(`walnut_maze_preview_${tag()}.stl`, new Blob([WM.toSTL(result.positions, result.indices)]));
build(true).then(full);
}
